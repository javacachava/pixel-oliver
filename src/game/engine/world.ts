import { ENEMY, GROUND_ROW, PHYS, PLAYER, ROWS, T, TILE, VIEW_W, isSolid } from './constants.ts';
import type { BadgeZone, Level, ZoneId } from './level.ts';
import { totalBits, zoneAt } from './level.ts';

export interface Input { left: boolean; right: boolean; run: boolean; jump: boolean }
export type PlayerState = 'idle' | 'run' | 'jump' | 'fall' | 'hurt' | 'win';

export interface Player {
  x: number; y: number; vx: number; vy: number;
  onGround: boolean; facing: 1 | -1;
  coyote: number; buffer: number; jumpHeld: boolean;
  state: PlayerState; hurt: number; invuln: number; anim: number;
  hidden: boolean;
}

export interface Enemy {
  kind: 'bug' | 'bot';
  x: number; y: number; w: number; h: number; vx: number; vy: number;
  dir: 1 | -1; alive: boolean; dead: number;
  baseY: number; originX: number; range: number; phase: number; active: boolean;
}

export type GameEvent =
  | { type: 'jump' }
  | { type: 'land'; hard: boolean }
  | { type: 'coin'; x: number; y: number }
  | { type: 'stomp'; x: number; y: number; kind: 'bug' | 'bot' }
  | { type: 'hurt' }
  | { type: 'block'; tx: number; ty: number }
  | { type: 'badge'; zone: BadgeZone }
  | { type: 'checkpoint'; index: number }
  | { type: 'respawn'; reason: 'fall' | 'hit' }
  | { type: 'goal' }
  | { type: 'finish' }
  | { type: 'zone'; zone: ZoneId };

export interface Bump { tx: number; ty: number; t: number }
export interface Popup { x: number; y: number; t: number; text: string }
export interface Particle { x: number; y: number; vx: number; vy: number; t: number; life: number; color: number }

export interface Cutscene { phase: 'slide' | 'walk' | 'done'; t: number }

export interface World {
  level: Level;
  tiles: Uint8Array;
  player: Player;
  enemies: Enemy[];
  coinsTaken: Uint8Array;
  badgesTaken: Uint8Array;
  checkpoint: number;
  respawn: { x: number; y: number };
  camX: number;
  frame: number;
  events: GameEvent[];
  bumps: Bump[];
  popups: Popup[];
  particles: Particle[];
  bits: number;
  stomps: number;
  falls: number;
  hits: number;
  zone: ZoneId;
  cutscene: Cutscene | null;
  flagY: number;
  finished: boolean;
}

export const NO_INPUT: Input = { left: false, right: false, run: false, jump: false };

const tileAt = (w: World, tx: number, ty: number): number => {
  if (tx < 0 || tx >= w.level.w) return T.BLOCK;
  if (ty < 0 || ty >= ROWS) return T.EMPTY;
  return w.tiles[ty * w.level.w + tx];
};

function makeEnemy(spawn: Level['enemies'][number]): Enemy {
  const spec = ENEMY[spawn.kind];
  const x = spawn.x * TILE + (TILE - spec.w) / 2;
  const y = spawn.kind === 'bug' ? spawn.y * TILE - spec.h : spawn.y * TILE + 3;
  return {
    kind: spawn.kind, x, y, w: spec.w, h: spec.h, vx: 0, vy: 0, dir: -1, alive: true, dead: 0,
    baseY: y, originX: x, range: spawn.range * TILE, phase: 0, active: false,
  };
}

export function createWorld(level: Level): World {
  const spawnX = level.spawn.x * TILE + (TILE - PLAYER.w) / 2;
  const spawnY = level.spawn.y * TILE - PLAYER.h;
  const world: World = {
    level,
    tiles: level.tiles.slice(),
    player: {
      x: spawnX, y: spawnY, vx: 0, vy: 0, onGround: true, facing: 1, coyote: 0, buffer: 0, jumpHeld: false,
      state: 'idle', hurt: 0, invuln: 0, anim: 0, hidden: false,
    },
    enemies: level.enemies.map(makeEnemy),
    coinsTaken: new Uint8Array(level.coins.length),
    badgesTaken: new Uint8Array(level.badges.length),
    checkpoint: -1,
    respawn: { x: spawnX, y: spawnY },
    camX: 0,
    frame: 0,
    events: [],
    bumps: [], popups: [], particles: [],
    bits: 0, stomps: 0, falls: 0, hits: 0,
    zone: 'intro',
    cutscene: null,
    flagY: 0,
    finished: false,
  };
  snapCamera(world);
  return world;
}

export function cloneWorld(w: World): World {
  return {
    ...w,
    tiles: w.tiles.slice(),
    player: { ...w.player },
    enemies: w.enemies.map(e => ({ ...e })),
    coinsTaken: w.coinsTaken.slice(),
    badgesTaken: w.badgesTaken.slice(),
    respawn: { ...w.respawn },
    events: [],
    bumps: w.bumps.map(b => ({ ...b })),
    popups: [],
    particles: [],
    cutscene: w.cutscene ? { ...w.cutscene } : null,
  };
}

// ---------------------------------------------------------------------------- camera

function cameraTarget(w: World): number {
  const p = w.player;
  const raw = p.x + PLAYER.w / 2 - VIEW_W / 2 + p.facing * 22;
  return Math.max(0, Math.min(w.level.w * TILE - VIEW_W, raw));
}
export function snapCamera(w: World) { w.camX = cameraTarget(w); }
function followCamera(w: World) { w.camX += (cameraTarget(w) - w.camX) * 0.1; }

// ---------------------------------------------------------------------------- helpers

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function puff(w: World, x: number, y: number, n: number, color: number, spread = 1.2) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI;
    w.particles.push({ x, y, vx: Math.cos(a) * spread * (i % 2 ? 1 : -1) * 0.6, vy: -Math.sin(a) * spread * 0.8 - 0.3, t: 0, life: 18, color });
  }
}

export function hurtPlayer(w: World) {
  const p = w.player;
  if (p.invuln > 0 || p.state === 'hurt' || w.cutscene) return;
  p.state = 'hurt';
  p.hurt = PHYS.hurtFrames;
  p.vy = -3.4;
  p.vx = -p.facing * 1.2;
  p.onGround = false;
  w.hits++;
  w.events.push({ type: 'hurt' });
}

function respawn(w: World, reason: 'fall' | 'hit') {
  const p = w.player;
  p.x = w.respawn.x; p.y = w.respawn.y; p.vx = 0; p.vy = 0;
  p.state = 'idle'; p.hurt = 0; p.invuln = PHYS.invulnFrames; p.onGround = false; p.buffer = 0; p.coyote = 0; p.jumpHeld = true;
  if (reason === 'fall') w.falls++;
  w.events.push({ type: 'respawn', reason });
  snapCamera(w);
}

// ---------------------------------------------------------------------------- collisions

function moveX(w: World, dx: number) {
  const p = w.player;
  p.x += dx;
  const top = Math.floor(p.y / TILE);
  const bottom = Math.floor((p.y + PLAYER.h - 1) / TILE);
  if (dx > 0) {
    const col = Math.floor((p.x + PLAYER.w - 1) / TILE);
    for (let r = top; r <= bottom; r++) if (isSolid(tileAt(w, col, r))) { p.x = col * TILE - PLAYER.w; p.vx = 0; break; }
  } else if (dx < 0) {
    const col = Math.floor(p.x / TILE);
    for (let r = top; r <= bottom; r++) if (isSolid(tileAt(w, col, r))) { p.x = (col + 1) * TILE; p.vx = 0; break; }
  }
}

function hitBlock(w: World, tx: number, ty: number) {
  const tile = tileAt(w, tx, ty);
  w.bumps.push({ tx, ty, t: 0 });
  if (tile === T.TERM) {
    w.tiles[ty * w.level.w + tx] = T.USED;
    w.bits++;
    w.popups.push({ x: tx * TILE + 8, y: ty * TILE - 2, t: 0, text: '+1' });
    w.events.push({ type: 'coin', x: tx * TILE + 8, y: ty * TILE });
  }
  w.events.push({ type: 'block', tx, ty });
}

function moveY(w: World, dy: number) {
  const p = w.player;
  const prevBottom = p.y + PLAYER.h;
  p.y += dy;
  const was = p.onGround;
  p.onGround = false;
  const left = Math.floor(p.x / TILE);
  const right = Math.floor((p.x + PLAYER.w - 1) / TILE);
  if (dy >= 0) {
    const bottom = p.y + PLAYER.h;
    const row = Math.floor((bottom - 0.001) / TILE);
    for (let c = left; c <= right; c++) {
      const tile = tileAt(w, c, row);
      const solid = isSolid(tile);
      const oneWay = tile === T.PLATFORM;
      if ((solid || oneWay) && prevBottom <= row * TILE + 0.001) {
        p.y = row * TILE - PLAYER.h;
        if (p.vy > 3.2) w.events.push({ type: 'land', hard: true });
        else if (!was && p.vy > 1) w.events.push({ type: 'land', hard: false });
        p.vy = 0;
        p.onGround = true;
        break;
      }
    }
  } else {
    const row = Math.floor(p.y / TILE);
    let best = -1; let bestOverlap = 0; let hasNeighbour = false;
    for (let c = left; c <= right; c++) {
      if (isSolid(tileAt(w, c, row))) {
        const ov = Math.min(p.x + PLAYER.w, (c + 1) * TILE) - Math.max(p.x, c * TILE);
        if (ov > bestOverlap) { bestOverlap = ov; best = c; }
      } else hasNeighbour = true;
    }
    if (best >= 0) {
      // Corner correction: a graze of three pixels or less slides past the block.
      if (bestOverlap <= 3 && hasNeighbour) {
        p.x += best === left ? bestOverlap : -bestOverlap;
      } else {
        p.y = (row + 1) * TILE;
        p.vy = 0.5;
        hitBlock(w, best, row);
      }
    }
  }
}

// ---------------------------------------------------------------------------- enemies

function updateEnemies(w: World) {
  const left = w.camX - 64;
  const right = w.camX + VIEW_W + 64;
  for (const e of w.enemies) {
    if (!e.alive) { if (e.dead > 0) e.dead--; continue; }
    e.active = e.x + e.w > left && e.x < right;
    if (!e.active) continue;
    e.phase++;
    if (e.kind === 'bug') {
      e.vx = e.dir * ENEMY.bug.speed;
      e.vy = Math.min(PHYS.maxFall, e.vy + PHYS.gravity);
      // horizontal
      const nx = e.x + e.vx;
      const frontCol = Math.floor((e.dir > 0 ? nx + e.w : nx) / TILE);
      const rowTop = Math.floor(e.y / TILE);
      const rowBottom = Math.floor((e.y + e.h - 1) / TILE);
      let blocked = false;
      for (let r = rowTop; r <= rowBottom; r++) if (isSolid(tileAt(w, frontCol, r))) blocked = true;
      const footRow = Math.floor((e.y + e.h + 1) / TILE);
      const ledge = !isSolid(tileAt(w, frontCol, footRow)) && tileAt(w, frontCol, footRow) !== T.PLATFORM;
      const grounded = isSolid(tileAt(w, Math.floor((e.x + e.w / 2) / TILE), footRow));
      if (blocked || (grounded && ledge)) e.dir = (e.dir * -1) as 1 | -1; else e.x = nx;
      // vertical
      e.y += e.vy;
      const row = Math.floor((e.y + e.h - 0.001) / TILE);
      const c0 = Math.floor(e.x / TILE), c1 = Math.floor((e.x + e.w - 1) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (isSolid(tileAt(w, c, row)) && e.vy >= 0) { e.y = row * TILE - e.h; e.vy = 0; break; }
      }
      if (e.y > ROWS * TILE + 32) e.alive = false;
    } else {
      // bot: patrols horizontally and bobs vertically
      e.x += e.dir * ENEMY.bot.speed;
      if (e.range > 0 && Math.abs(e.x - e.originX) > e.range) e.dir = (e.dir * -1) as 1 | -1;
      e.y = e.baseY + Math.sin(e.phase * 0.06) * 6;
    }
  }
}

function enemyContacts(w: World, prevBottom: number) {
  const p = w.player;
  if (p.state === 'hurt' || w.cutscene) return;
  for (const e of w.enemies) {
    if (!e.alive || !e.active) continue;
    if (!overlap(p.x, p.y, PLAYER.w, PLAYER.h, e.x, e.y, e.w, e.h)) continue;
    const falling = p.vy > 0;
    if (falling && prevBottom <= e.y + 7) {
      e.alive = false; e.dead = e.kind === 'bug' ? 26 : 10;
      p.vy = w.player.jumpHeld ? PHYS.stompHeld : PHYS.stomp;
      p.onGround = false;
      w.stomps++;
      puff(w, e.x + e.w / 2, e.y + e.h, 6, e.kind === 'bug' ? 1 : 2);
      w.events.push({ type: 'stomp', x: e.x + e.w / 2, y: e.y, kind: e.kind });
    } else if (p.invuln === 0) {
      hurtPlayer(w);
    }
  }
}

// ---------------------------------------------------------------------------- pickups

function pickups(w: World) {
  const p = w.player;
  const lv = w.level;
  const cx = p.x + PLAYER.w / 2, cy = p.y + PLAYER.h / 2;
  for (let i = 0; i < lv.coins.length; i++) {
    if (w.coinsTaken[i]) continue;
    const c = lv.coins[i];
    const px = c.x * TILE + 8, py = c.y * TILE + 8;
    if (Math.abs(px - cx) < 5 + 6 && Math.abs(py - cy) < 11 + 7) {
      w.coinsTaken[i] = 1; w.bits++;
      w.popups.push({ x: px, y: py - 6, t: 0, text: '+1' });
      w.events.push({ type: 'coin', x: px, y: py });
    }
  }
  for (let i = 0; i < lv.badges.length; i++) {
    if (w.badgesTaken[i]) continue;
    const b = lv.badges[i];
    const px = b.x * TILE + 8, py = b.y * TILE + 8;
    if (Math.abs(px - cx) < 5 + 9 && Math.abs(py - cy) < 11 + 9) {
      w.badgesTaken[i] = 1;
      w.events.push({ type: 'badge', zone: b.zone });
    }
  }
  for (let i = 0; i < lv.checkpoints.length; i++) {
    if (i <= w.checkpoint) continue;
    const c = lv.checkpoints[i];
    if (cx >= c.x * TILE + 8) {
      w.checkpoint = i;
      w.respawn = { x: c.x * TILE + (TILE - PLAYER.w) / 2, y: GROUND_ROW * TILE - PLAYER.h };
      w.events.push({ type: 'checkpoint', index: i });
    }
  }
  // goal pole
  const gx = lv.goal.x * TILE + 4;
  if (!w.cutscene && overlap(p.x, p.y, PLAYER.w, PLAYER.h, gx, (lv.goal.y - 6) * TILE, 8, 6 * TILE)) {
    w.cutscene = { phase: 'slide', t: 0 };
    p.state = 'win'; p.vx = 0; p.vy = 0; p.x = gx - PLAYER.w + 1; p.facing = 1;
    w.flagY = 0;
    w.events.push({ type: 'goal' });
  }
}

function spikes(w: World) {
  const p = w.player;
  if (p.invuln > 0 || p.state === 'hurt') return;
  const c0 = Math.floor(p.x / TILE), c1 = Math.floor((p.x + PLAYER.w - 1) / TILE);
  const r0 = Math.floor(p.y / TILE), r1 = Math.floor((p.y + PLAYER.h - 1) / TILE);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (tileAt(w, c, r) === T.SPIKE && overlap(p.x, p.y, PLAYER.w, PLAYER.h, c * TILE + 2, r * TILE + 8, 12, 8)) { hurtPlayer(w); return; }
  }
}

// ---------------------------------------------------------------------------- cutscene

function stepCutscene(w: World) {
  const cs = w.cutscene!;
  const p = w.player;
  cs.t++;
  if (cs.phase === 'slide') {
    p.vy = 1.6;
    const before = p.y;
    moveY(w, p.vy);
    if (p.onGround) p.vy = 0;
    if (w.flagY < 64) w.flagY += 1.4;
    if ((p.onGround && w.flagY >= 60) || cs.t > 140) { cs.phase = 'walk'; cs.t = 0; p.state = 'run'; p.facing = 1; }
    void before;
  } else if (cs.phase === 'walk') {
    p.vx = 1.4;
    p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity);
    moveX(w, p.vx);
    moveY(w, p.vy);
    p.anim++;
    const door = w.level.house.x * TILE + 24 - PLAYER.w / 2;
    if (p.x >= door) { p.hidden = true; cs.phase = 'done'; cs.t = 0; }
    if (cs.t > 400) { p.hidden = true; cs.phase = 'done'; cs.t = 0; }
  } else if (!w.finished && cs.t > 24) {
    w.finished = true;
    w.events.push({ type: 'finish' });
  }
}

// ---------------------------------------------------------------------------- step

export function step(w: World, input: Input) {
  w.frame++;
  const p = w.player;
  for (const b of w.bumps) b.t++;
  w.bumps = w.bumps.filter(b => b.t < 10);
  for (const q of w.popups) q.t++;
  w.popups = w.popups.filter(q => q.t < 34);
  for (const q of w.particles) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += 0.12; }
  w.particles = w.particles.filter(q => q.t < q.life);

  if (w.cutscene) { stepCutscene(w); followCamera(w); return; }

  const prevBottom = p.y + PLAYER.h;

  if (p.state === 'hurt') {
    p.hurt--;
    p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity);
    p.x += p.vx;
    p.y += p.vy;
    updateEnemies(w);
    if (p.hurt <= 0 || p.y > (ROWS + 2) * TILE) respawn(w, 'hit');
    followCamera(w);
    return;
  }

  // timers
  if (p.invuln > 0) p.invuln--;
  if (p.onGround) p.coyote = PHYS.coyote; else if (p.coyote > 0) p.coyote--;
  if (input.jump && !p.jumpHeld) p.buffer = PHYS.buffer; else if (p.buffer > 0) p.buffer--;

  // horizontal
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const top = input.run ? PHYS.run : PHYS.walk;
  const accel = p.onGround ? PHYS.accelGround : PHYS.accelAir;
  if (dir !== 0) {
    p.facing = dir as 1 | -1;
    const target = dir * top;
    if (p.vx < target) p.vx = Math.min(target, p.vx + accel * (p.vx < 0 ? 2 : 1));
    else if (p.vx > target) p.vx = Math.max(target, p.vx - accel * (p.vx > 0 && dir < 0 ? 2 : 1));
  } else if (p.onGround) {
    p.vx = p.vx > 0 ? Math.max(0, p.vx - PHYS.friction) : Math.min(0, p.vx + PHYS.friction);
  } else {
    p.vx = p.vx > 0 ? Math.max(0, p.vx - PHYS.airDrag) : Math.min(0, p.vx + PHYS.airDrag);
  }

  // jump
  if (p.buffer > 0 && (p.onGround || p.coyote > 0)) {
    p.vy = PHYS.jump; p.buffer = 0; p.coyote = 0; p.onGround = false;
    w.events.push({ type: 'jump' });
    puff(w, p.x + PLAYER.w / 2, p.y + PLAYER.h, 3, 0, 0.8);
  }
  if (!input.jump && p.vy < PHYS.jumpCut) p.vy = PHYS.jumpCut;
  p.jumpHeld = input.jump;

  p.vy = Math.min(PHYS.maxFall, p.vy + PHYS.gravity);
  moveX(w, p.vx);
  if (p.x < 0) { p.x = 0; p.vx = 0; }
  moveY(w, p.vy);

  spikes(w);
  pickups(w);
  updateEnemies(w);
  enemyContacts(w, prevBottom);

  if (p.y > (ROWS + 1) * TILE + 8 && (p.state as PlayerState) !== 'hurt') respawn(w, 'fall');

  // animation state
  if ((p.state as PlayerState) !== 'hurt' && !w.cutscene) {
    if (!p.onGround) p.state = p.vy < 0 ? 'jump' : 'fall';
    else p.state = Math.abs(p.vx) > 0.15 ? 'run' : 'idle';
  }
  p.anim += p.state === 'run' ? Math.max(0.5, Math.abs(p.vx) / PHYS.run) : 1;

  const zone = zoneAt(w.level, Math.floor((p.x + PLAYER.w / 2) / TILE));
  if (zone !== w.zone) { w.zone = zone; w.events.push({ type: 'zone', zone }); }
  followCamera(w);
}

export const bitsTotal = (w: World): number => totalBits(w.level);
export const badgesCount = (w: World): number => w.badgesTaken.reduce((n, v) => n + v, 0);
