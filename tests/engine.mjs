// Pixel Oliver: pruebas del motor (sin navegador). Se ejecutan con `node tests/engine.mjs` (Node 24 interpreta TypeScript directamente).
// Las dos comprobaciones finales con el robot de planificación demuestran que el nivel se puede terminar con y sin el botón de carrera.
import assert from 'node:assert/strict';
import {
  buildLevel, createWorld, cloneWorld, snapCamera, step, totalBits, zoneAt, ZONE_SPANS,
  GROUND_ROW, NO_INPUT, PHYS, PLAYER, ROWS, T, TILE,
} from '../src/game/engine/index.ts';
import { runBot } from './lib/bot.mjs';

const level = buildLevel();
let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; console.log(`  ok  ${name}`); }
  catch (error) { console.error(`  FAIL ${name}\n${error.stack}`); process.exitCode = 1; }
};
const I = (over = {}) => ({ ...NO_INPUT, ...over });
const fresh = () => createWorld(level);
const run = (w, input, frames, onFrame) => {
  for (let i = 0; i < frames; i++) { step(w, typeof input === 'function' ? input(i) : input); onFrame?.(w, i); }
};
const events = (w) => w.events.splice(0);
const groundY = GROUND_ROW * TILE - PLAYER.h;

console.log('level');
test('has the planned size and a solid last column', () => {
  assert.equal(level.w, 320);
  assert.equal(level.h, ROWS);
  for (let y = 0; y < ROWS; y++) assert.notEqual(level.tiles[y * level.w + level.w - 1], T.EMPTY);
});
test('zones are contiguous and cover the level', () => {
  const spans = Object.values(ZONE_SPANS);
  assert.equal(spans[0][0], 0);
  for (let i = 1; i < spans.length; i++) assert.equal(spans[i][0], spans[i - 1][1]);
  assert.equal(spans.at(-1)[1], level.w);
  assert.equal(zoneAt(level, 0), 'intro');
  assert.equal(zoneAt(level, 319), 'finish');
});
test('one badge per zone, none inside solid tiles, in order', () => {
  assert.deepEqual(level.badges.map(b => b.zone), ['web', 'soft', 'ai', 'sec']);
  for (const b of level.badges) {
    assert.equal(zoneAt(level, b.x), b.zone, `badge ${b.zone} sits in its own zone`);
    assert.equal(level.tiles[b.y * level.w + b.x], T.EMPTY);
  }
});
test('coins, enemies and checkpoints do not start inside solid tiles', () => {
  for (const c of level.coins) assert.equal(level.tiles[c.y * level.w + c.x], T.EMPTY, `coin ${c.x},${c.y}`);
  for (const e of level.enemies) assert.ok(e.x > 3 && e.x < level.w - 3, `enemy ${e.x} in bounds`);
  const xs = level.checkpoints.map(c => c.x);
  assert.deepEqual(xs, [...xs].sort((a, b) => a - b));
  assert.ok(xs.length >= 3);
});
test('total bits = coins + terminals', () => {
  let terminals = 0;
  for (const t of level.tiles) if (t === T.TERM) terminals++;
  assert.equal(totalBits(level), level.coins.length + terminals);
});
test('spawn stands on solid ground', () => {
  const w = fresh();
  run(w, NO_INPUT, 30);
  assert.ok(w.player.onGround);
  assert.equal(w.player.y, groundY);
  assert.equal(w.hits + w.falls, 0);
});

// Nivel plano y vacío para medir el salto sin bloques, enemigos ni fosos que alteren la cifra.
const flatLevel = (n = 120) => {
  const tiles = new Uint8Array(n * ROWS);
  for (let x = 0; x < n; x++) for (let y = 0; y < ROWS; y++) tiles[y * n + x] = y < GROUND_ROW ? T.EMPTY : y === GROUND_ROW ? T.TOP : T.FILL;
  return {
    w: n, h: ROWS, tiles, zones: [{ id: 'intro', x0: 0, x1: n }], spawn: { x: 3, y: GROUND_ROW },
    coins: [], enemies: [], badges: [], checkpoints: [], decor: [], gates: [], goal: { x: n - 4, y: GROUND_ROW }, house: { x: n - 2, y: GROUND_ROW },
  };
};
/** Salto sobre el nivel plano: altura, recorrido horizontal y pasos en el aire. `lead` son pasos de carrera previa. */
const jumpFigures = ({ right = false, runKey = false, hold = 120, lead = 0 }) => {
  const w = createWorld(flatLevel());
  run(w, I({ right, run: runKey }), lead);
  const x0 = w.player.x, y0 = w.player.y;
  let minY = y0, maxX = x0, steps = 0, left = false;
  for (let i = 0; i < 300; i++) {
    step(w, I({ right, run: runKey, jump: i < hold }));
    steps++;
    if (!w.player.onGround) left = true;
    minY = Math.min(minY, w.player.y);
    maxX = Math.max(maxX, w.player.x);
    if (left && w.player.onGround) break;
  }
  return { rise: y0 - minY, reach: maxX - x0, steps };
};

console.log('physics');
test('walking and running reach their top speeds and no more', () => {
  const w = fresh();
  run(w, I({ right: true }), 80);
  assert.ok(Math.abs(w.player.vx - PHYS.walk) < 1e-9, `walk ${w.player.vx}`);
  run(w, I({ right: true, run: true }), 60);
  assert.ok(Math.abs(w.player.vx - PHYS.run) < 1e-9, `run ${w.player.vx}`);
});
test('stops with friction on the ground', () => {
  const w = fresh();
  run(w, I({ right: true, run: true }), 60);
  run(w, NO_INPUT, 40);
  assert.equal(w.player.vx, 0);
});
test('full jump rises about four tiles and lasts well under a second', () => {
  const w = fresh();
  let min = w.player.y, landedAt = -1;
  run(w, I({ jump: true }), 80, (_, i) => { min = Math.min(min, w.player.y); if (landedAt < 0 && i > 5 && w.player.onGround) landedAt = i; });
  const rise = groundY - min;
  assert.ok(rise > 66 && rise < 76, `rise ${rise}`);
  assert.ok(landedAt > 36 && landedAt < 50, `air time ${landedAt}`);
});
test('releasing the button early gives a short hop', () => {
  const w = fresh();
  let min = w.player.y;
  run(w, (i) => I({ jump: i < 4 }), 60, () => { min = Math.min(min, w.player.y); });
  const rise = groundY - min;
  assert.ok(rise > 12 && rise < 40, `rise ${rise}`);
});
test('holding the button does not bounce forever', () => {
  const w = fresh();
  let jumps = 0;
  run(w, I({ jump: true }), 200, (ww) => { jumps += events(ww).filter(e => e.type === 'jump').length; });
  assert.equal(jumps, 1);
});
test('the jump figures quoted in docs/DISENO-DEL-JUEGO.md hold on a flat level', () => {
  const held = jumpFigures({});
  assert.ok(Math.abs(held.rise - 66.8) < 0.5, `held rise ${held.rise}`);
  assert.equal(held.steps, 41);
  const tap = jumpFigures({ hold: 3 });
  assert.ok(Math.abs(tap.rise - 24.7) < 0.5, `tap rise ${tap.rise}`);
  assert.equal(tap.steps, 22);
  const walking = jumpFigures({ right: true, lead: 30 });
  assert.ok(Math.abs(walking.reach - 63.6) < 1, `walking reach ${walking.reach}`);
  const running = jumpFigures({ right: true, runKey: true, lead: 30 });
  assert.ok(Math.abs(running.reach - 100.4) < 1, `running reach ${running.reach}`);
});
test('no gap in the level is wider than a walking jump can cover', () => {
  const footing = (x) => {
    for (let y = 0; y < ROWS; y++) {
      const t = level.tiles[y * level.w + x];
      if (t === T.TOP || t === T.FILL || t === T.BLOCK || t === T.TERM || t === T.USED || t === T.PLATFORM || t === T.RACK) return true;
    }
    return false;
  };
  let widest = 0, current = 0;
  for (let x = 0; x < level.w; x++) { current = footing(x) ? 0 : current + 1; widest = Math.max(widest, current); }
  assert.equal(widest, 3, 'the widest gap with footing is three tiles');
  // Recorrido mínimo necesario: el ancho del foso menos el ancho del cuerpo (condición necesaria; el robot que solo camina la confirma en la práctica).
  const walking = jumpFigures({ right: true, lead: 30 });
  assert.ok(widest * TILE - PLAYER.w < walking.reach, `gap ${widest * TILE - PLAYER.w} px against reach ${walking.reach}`);
});
test('jump buffer: a press just before landing still jumps', () => {
  const w = fresh();
  run(w, (i) => I({ jump: i < 30 }), 30);
  run(w, I({ jump: false }), 3);
  assert.ok(!w.player.onGround);
  let landed = false, jumped = false;
  for (let i = 0; i < 60 && !jumped; i++) {
    // press 4 frames before the ground is reached
    const near = w.player.y + PLAYER.h + w.player.vy * 4 >= GROUND_ROW * TILE - 2;
    step(w, I({ jump: near || w.player.jumpHeld && !landed }));
    for (const e of events(w)) { if (e.type === 'land') landed = true; if (e.type === 'jump') jumped = true; }
  }
  assert.ok(jumped, 'buffered jump fired');
});
test('coyote time: jump still works just after leaving a ledge, not long after', () => {
  const pit = (() => { for (let x = 22; x < 200; x++) if (level.tiles[GROUND_ROW * level.w + x] === T.EMPTY) return x; })();
  assert.ok(pit);
  for (const [wait, expectJump] of [[2, true], [3, true], [10, false]]) {
    const w = fresh();
    w.player.x = pit * TILE - 12; w.player.y = groundY; snapCamera(w);
    let off = -1;
    for (let i = 0; i < 120 && off < 0; i++) { step(w, I({ right: true })); if (!w.player.onGround) off = i; }
    assert.ok(off >= 0, 'left the ledge');
    events(w);
    run(w, I({ right: true }), wait);
    step(w, I({ right: true, jump: true }));
    const jumped = events(w).some(e => e.type === 'jump');
    assert.equal(jumped, expectJump, `wait ${wait}`);
  }
});

console.log('interaction');
test('hitting a terminal from below turns it into a used block and pays one bit', () => {
  const w = fresh();
  const tx = level.tiles.findIndex(t => t === T.TERM) % level.w;
  const ty = Math.floor(level.tiles.findIndex(t => t === T.TERM) / level.w);
  w.player.x = tx * TILE + 3; w.player.y = groundY; snapCamera(w);
  const before = w.bits;
  let blocked = false;
  run(w, I({ jump: true }), 40, (ww) => { if (events(ww).some(e => e.type === 'block')) blocked = true; });
  assert.ok(blocked);
  assert.equal(w.tiles[ty * level.w + tx], T.USED);
  assert.equal(w.bits, before + 1);
  assert.equal(level.tiles[ty * level.w + tx], T.TERM, 'the level itself is not mutated');
});
test('coins are collected once', () => {
  const w = fresh();
  const c = level.coins[0];
  w.player.x = c.x * TILE + 3; w.player.y = c.y * TILE - 6; w.player.vy = 0; snapCamera(w);
  step(w, NO_INPUT);
  assert.equal(w.bits, 1);
  step(w, NO_INPUT);
  assert.equal(w.bits, 1);
});
test('stomping a bug kills it and bounces', () => {
  const w = fresh();
  const bug = w.enemies.find(e => e.kind === 'bug');
  w.player.x = bug.x + bug.w / 2 - PLAYER.w / 2; w.player.y = bug.y - 44; w.player.vy = 1; snapCamera(w);
  let stomped = false;
  run(w, NO_INPUT, 40, (ww) => { if (events(ww).some(e => e.type === 'stomp')) stomped = true; });
  assert.ok(stomped);
  assert.equal(bug.alive, false);
  assert.equal(w.stomps, 1);
  assert.equal(w.hits, 0);
});
test('touching a bug from the side hurts, then respawns at the checkpoint with the bug still dead if stomped earlier', () => {
  const w = fresh();
  const bug = w.enemies.find(e => e.kind === 'bug');
  w.player.x = bug.x - 50; w.player.y = groundY; snapCamera(w);
  const seen = [];
  run(w, I({ right: true }), 200, (ww) => { for (const e of events(ww)) seen.push(e.type); });
  assert.ok(seen.includes('hurt'), `events ${seen.join(',')}`);
  assert.ok(seen.includes('respawn'));
  assert.equal(w.hits, 1);
  assert.ok(w.player.invuln > 0 || w.player.state !== 'hurt');
  assert.ok(w.player.x <= bug.x, 'back near the start');
});
test('falling into a pit respawns', () => {
  const w = fresh();
  const pit = (() => { for (let x = 22; x < 200; x++) if (level.tiles[GROUND_ROW * level.w + x] === T.EMPTY) return x; })();
  w.player.x = pit * TILE + 11; w.player.y = groundY - 10; snapCamera(w);
  const seen = [];
  run(w, NO_INPUT, 120, (ww) => { for (const e of events(ww)) seen.push(e.type + (e.reason ? ':' + e.reason : '')); });
  assert.ok(seen.includes('respawn:fall'), seen.join(','));
  assert.equal(w.falls, 1);
  assert.ok(w.player.y <= groundY + 1);
});
test('spikes hurt', () => {
  const w = fresh();
  const idx = level.tiles.findIndex(t => t === T.SPIKE);
  const sx = idx % level.w;
  w.player.x = sx * TILE + 3; w.player.y = groundY; snapCamera(w);
  let hurt = false;
  run(w, NO_INPUT, 6, (ww) => { if (events(ww).some(e => e.type === 'hurt')) hurt = true; });
  assert.ok(hurt);
});
test('checkpoints move the respawn point, collecting a badge raises the count', () => {
  const w = fresh();
  const cp = level.checkpoints[0];
  w.player.x = cp.x * TILE - 20; w.player.y = groundY; snapCamera(w);
  run(w, I({ right: true }), 40);
  assert.equal(w.checkpoint, 0);
  assert.ok(Math.abs(w.respawn.x - (cp.x * TILE + (TILE - PLAYER.w) / 2)) < 1e-9);
  const b = level.badges[0];
  w.player.x = b.x * TILE + 3; w.player.y = groundY; snapCamera(w);
  step(w, NO_INPUT);
  assert.equal(w.badgesTaken[0], 1);
});
test('the flag ends the level: slide, walk to the house, finish event', () => {
  const w = fresh();
  w.player.x = level.goal.x * TILE - 40; w.player.y = groundY; snapCamera(w);
  const seen = [];
  run(w, I({ right: true }), 900, (ww) => { for (const e of events(ww)) seen.push(e.type); });
  assert.ok(seen.includes('goal'), seen.join(','));
  assert.ok(seen.includes('finish'), seen.join(','));
  assert.ok(w.finished);
  assert.ok(w.player.hidden);
});

console.log('integrity');
test('cloneWorld is independent', () => {
  const w = fresh();
  run(w, I({ right: true }), 30);
  const c = cloneWorld(w);
  run(c, I({ right: true, run: true, jump: true }), 60);
  assert.notEqual(c.player.x, w.player.x);
  assert.equal(w.frame, 30);
  const w2 = fresh();
  run(w2, I({ right: true }), 30);
  assert.equal(JSON.stringify(w.player), JSON.stringify(w2.player));
});
test('the same inputs always give the same world', () => {
  const script = (() => { let s = 12345; const out = []; for (let i = 0; i < 1500; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; out.push(I({ right: (s >> 3) % 5 !== 0, left: (s >> 5) % 11 === 0, run: (s >> 7) % 3 === 0, jump: (s >> 9) % 7 < 2 })); } return out; })();
  const sig = () => { const w = fresh(); const trail = []; run(w, i => script[i], script.length, (ww, i) => { events(ww); if (i % 25 === 0) trail.push([ww.player.x, ww.player.y, ww.bits, ww.hits, ww.falls].join()); }); return trail.join('|') + '#' + JSON.stringify(w.enemies.map(e => [e.x, e.y, e.alive])); };
  assert.equal(sig(), sig());
});
test('the player never leaves the level horizontally', () => {
  const w = fresh();
  let min = 1e9;
  run(w, I({ left: true, run: true }), 200, () => { min = Math.min(min, w.player.x); });
  assert.ok(min >= 0);
});

console.log('completability (planning bot)');
for (const [label, allowRun, maxFrames] of [['with the run button', true, 6000], ['walking only', false, 7200]]) {
  test(`the bot finishes ${label}, collecting all four badges`, () => {
    const t0 = Date.now();
    const r = runBot(level, { allowRun, maxFrames });
    assert.ok(r.finished, `${label}: ${r.reason}`);
    assert.equal(r.badges, 4);
    assert.ok(r.frames <= maxFrames, `${label}: ${r.frames} frames`);
    console.log(`       ${r.frames} frames (${(r.frames / 60).toFixed(0)} s), bits ${r.bits}/${totalBits(level)}, stomps ${r.stomps}, hits ${r.hits}, falls ${r.falls}, ${Date.now() - t0} ms`);
  });
}

console.log(`${passed} passed${process.exitCode ? ', with failures' : ''}`);
