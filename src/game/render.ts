import { GROUND_ROW, PLAYER, ROWS, T, TILE, VIEW_H, VIEW_W } from './engine/constants.ts';
import type { BadgeZone, Level, Skin } from './engine/level.ts';
import { skinAt, zoneAt } from './engine/level.ts';
import type { World } from './engine/world.ts';
import { drawText, textWidth } from './font.ts';

export interface Frame { x: number; y: number; w: number; h: number }
export interface Assets { atlas: CanvasImageSource; frames: Record<string, Frame> }
export interface RenderOptions { reducedMotion: boolean; gateLabels: Record<BadgeZone, string>; bitsTotal: number; hud: boolean }

const GROUND_Y = GROUND_ROW * TILE;
const INK = '#1b1417';

// ------------------------------------------------------------------ colour helpers

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const toHex = (c: [number, number, number]) => `#${c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: string, b: string, t: number): string => {
  const x = rgb(a), y = rgb(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
/** Deterministic noise in [0, 1) so backgrounds never depend on Math.random. */
const noise = (n: number, salt = 0): number => {
  let h = Math.imul(n + 1013 * salt + 0x9e3779b1, 2246822519) ^ Math.imul(salt + 7, 3266489917);
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const SKY: Record<Skin, [string, string, string]> = {
  web: ['#e8a07a', '#f5c698', '#fdebcb'],
  soft: ['#5a98d8', '#9ac6ec', '#dbedf8'],
  ai: ['#25325f', '#a9527b', '#f4a86c'],
  sec: ['#060c19', '#0f1f39', '#1c3a58'],
};
const ZONE_COLOR: Record<BadgeZone, string> = { web: '#e0405a', soft: '#5aa0f0', ai: '#f07ca6', sec: '#3ed9a4' };
const ANCHORS: Array<[number, Skin]> = [[0, 'web'], [53, 'web'], [121, 'soft'], [191, 'ai'], [261, 'sec'], [308, 'web']];

/** Which backdrop themes are visible at a camera position, with their weights (they always sum to 1). */
export function themeWeights(centerTile: number): Array<[Skin, number]> {
  if (centerTile <= ANCHORS[0][0]) return [[ANCHORS[0][1], 1]];
  for (let i = 1; i < ANCHORS.length; i++) {
    const [x1, s1] = ANCHORS[i];
    if (centerTile <= x1) {
      const [x0, s0] = ANCHORS[i - 1];
      const t = smooth((centerTile - x0) / (x1 - x0));
      return s0 === s1 ? [[s0, 1]] : [[s0, 1 - t], [s1, t]];
    }
  }
  return [[ANCHORS[ANCHORS.length - 1][1], 1]];
}

// ------------------------------------------------------------------ renderer

export function createRenderer(ctx: CanvasRenderingContext2D, assets: Assets, level: Level, options: RenderOptions) {
  const { atlas, frames } = assets;
  const calm = options.reducedMotion;
  let hudOn = options.hud;
  const skinOfColumn = Array.from({ length: level.w }, (_, x) => skinAt(zoneAt(level, x)));
  ctx.imageSmoothingEnabled = false;

  const rect = (x: number, y: number, w: number, h: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const sprite = (name: string, x: number, y: number, flip = false) => {
    const f = frames[name];
    if (!f) return;
    if (flip) {
      ctx.save(); ctx.translate(Math.round(x) + f.w, Math.round(y)); ctx.scale(-1, 1);
      ctx.drawImage(atlas, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); ctx.restore();
    } else ctx.drawImage(atlas, f.x, f.y, f.w, f.h, Math.round(x), Math.round(y), f.w, f.h);
  };
  const disc = (cx: number, cy: number, r: number, color: string) => {
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) { const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.4)); ctx.fillRect(Math.round(cx) - half, Math.round(cy) + y, half * 2 + 1, 1); }
  };

  // ---------------------------------------------------------------- backdrop

  const sky = (centerTile: number) => {
    const weights = themeWeights(centerTile);
    const band = 12, h = Math.ceil(VIEW_H / band);
    for (let i = 0; i < band; i++) {
      const t = i / (band - 1);
      let top = '#000000', cols = [0, 0, 0] as [number, number, number], first = true;
      for (const [skin, w] of weights) {
        const [a, b, c] = SKY[skin];
        const col = rgb(t < 0.5 ? mix(a, b, t * 2) : mix(b, c, (t - 0.5) * 2));
        if (first) { cols = [col[0] * w, col[1] * w, col[2] * w]; first = false; } else cols = [cols[0] + col[0] * w, cols[1] + col[1] * w, cols[2] + col[2] * w];
      }
      top = toHex(cols);
      rect(0, i * h, VIEW_W, h + 1, top);
    }
  };

  const par = (camX: number, factor: number) => (calm ? 0 : camX * factor);

  const clouds = (camX: number, time: number, color: string, factor = 0.08) => {
    const period = 420, drift = calm ? 0 : time * 0.03;
    const off = par(camX, factor) + drift;
    for (let i = -1; i < 4; i++) {
      for (let k = 0; k < 3; k++) {
        const base = k * 140 + i * period;
        const n = noise(k + 11);
        const x = Math.round(((base + n * 90 - off) % (period * 3)) + (period * 3) * 2) % (period * 3) - period;
        if (x < -50 || x > VIEW_W) continue;
        const y = 14 + noise(k + 3) * 46, w = 26 + noise(k + 5) * 18;
        rect(x + 4, y, w - 8, 3, color); rect(x, y + 3, w, 4, color); rect(x + 7, y + 7, w - 14, 2, color);
      }
    }
  };

  const hills = (camX: number, factor: number, base: number, a1: number, a2: number, color: string, seed: number) => {
    const off = par(camX, factor);
    ctx.fillStyle = color;
    for (let sx = 0; sx < VIEW_W; sx += 2) {
      const x = sx + off;
      const h = base + a1 * Math.sin(x / 37 + seed) + a2 * Math.sin(x / 13 + seed * 2.3);
      const top = Math.round(GROUND_Y - h);
      ctx.fillRect(sx, top, 2, VIEW_H - top);
    }
  };

  const skyline = (camX: number, factor: number, body: string, windowColor: string, minH: number, spanH: number, minW: number, spanW: number, seed: number) => {
    const off = par(camX, factor);
    let x = -((off % 400) + 400) % 400;
    let i = Math.floor(off / 400) * 12;
    while (x < VIEW_W + 40) {
      const w = Math.round(minW + noise(i, seed) * spanW), h = Math.round(minH + noise(i, seed + 9) * spanH);
      if (x + w > 0) {
        rect(x, GROUND_Y - h, w, VIEW_H - (GROUND_Y - h), body);
        if (noise(i, seed + 4) > 0.55) rect(x + Math.floor(w / 2), GROUND_Y - h - 6, 1, 6, body);
        for (let wy = GROUND_Y - h + 4; wy < GROUND_Y - 6; wy += 6) for (let wx = x + 3; wx < x + w - 3; wx += 5) {
          if (noise(i * 31 + wx + wy, seed + 2) > 0.42) rect(wx, wy, 2, 2, windowColor);
        }
      }
      x += w + 2 + Math.round(noise(i, seed + 7) * 3); i++;
    }
  };

  const network = (camX: number, time: number) => {
    const off = par(camX, 0.22), cw = 58, ch = 44;
    const first = Math.floor(off / cw) - 1;
    const pos = (i: number, j: number): [number, number, boolean] => [i * cw - off + noise(i * 7 + j, 1) * 30, 10 + j * ch + noise(i * 5 + j, 2) * 20, noise(i * 3 + j * 17, 3) > 0.28];
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      ctx.fillStyle = 'rgba(255,170,150,0.32)';
      for (let s = 0; s <= steps; s += 2) ctx.fillRect(Math.round(x0 + ((x1 - x0) * s) / steps), Math.round(y0 + ((y1 - y0) * s) / steps), 1, 1);
    };
    for (let i = first; i < first + Math.ceil(VIEW_W / cw) + 3; i++) {
      for (let j = 0; j < 3; j++) {
        const [x, y, on] = pos(i, j);
        if (!on) continue;
        const [rx, ry, ron] = pos(i + 1, j), [dx, dy, don] = pos(i, j + 1);
        if (ron && noise(i * 13 + j, 4) > 0.35) line(x, y, rx, ry);
        if (j < 2 && don && noise(i * 11 + j, 5) > 0.45) line(x, y, dx, dy);
      }
    }
    for (let i = first; i < first + Math.ceil(VIEW_W / cw) + 3; i++) {
      for (let j = 0; j < 3; j++) {
        const [x, y, on] = pos(i, j);
        if (!on) continue;
        const pulse = !calm && (Math.floor(time / 24) + i * 3 + j) % 7 === 0;
        rect(x - 1, y - 1, 3, 3, pulse ? '#fff0d8' : '#ffc9a8');
        if (pulse) { rect(x - 3, y, 7, 1, 'rgba(255,230,200,0.45)'); rect(x, y - 3, 1, 7, 'rgba(255,230,200,0.45)'); }
      }
    }
  };

  const stars = (camX: number, time: number) => {
    const off = par(camX, 0.04), span = 640;
    for (let i = 0; i < 80; i++) {
      const x = ((Math.round(noise(i, 21) * span - off) % span) + span) % span;
      if (x > VIEW_W) continue;
      const y = 4 + noise(i, 22) * 96;
      const tw = calm ? 1 : (Math.floor(time / 18) + i) % 5 === 0 ? 2 : 1;
      rect(x, y, 1, 1, tw === 2 ? '#ffffff' : i % 3 === 0 ? '#9fb8e6' : '#cfe0ff');
      if (i % 11 === 0 && tw === 2) { rect(x - 1, y, 3, 1, '#ffffff'); rect(x, y - 1, 1, 3, '#ffffff'); }
    }
  };

  const racks = (camX: number, factor: number, body: string, time: number, seed: number, led: boolean) => {
    const off = par(camX, factor);
    let x = -((off % 480) + 480) % 480, i = Math.floor(off / 480) * 20;
    while (x < VIEW_W + 30) {
      const w = 18 + Math.round(noise(i, seed) * 8), h = 36 + Math.round(noise(i, seed + 3) * 40);
      rect(x, GROUND_Y - h, w, VIEW_H - (GROUND_Y - h), body);
      if (led) {
        for (let ry = GROUND_Y - h + 5; ry < GROUND_Y - 4; ry += 6) {
          const k = noise(i * 19 + ry + (calm ? 0 : Math.floor(time / 22)), seed + 8);
          rect(x + 3, ry, 2, 1, k > 0.66 ? '#3ee28f' : k > 0.33 ? '#f0b84a' : '#ff5d6c');
          rect(x + 7, ry, w - 11, 1, 'rgba(120,170,220,0.18)');
        }
      }
      x += w + 5; i++;
    }
  };

  const backdrop = (w: World, time: number) => {
    const camX = Math.round(w.camX);
    const centerTile = (camX + VIEW_W / 2) / TILE;
    sky(centerTile);
    for (const [skin, weight] of themeWeights(centerTile)) {
      ctx.globalAlpha = weight;
      if (skin === 'web') {
        disc(252, 44, 11, '#ffd98c'); disc(252, 44, 8, '#fff2c8');
        clouds(camX, time, 'rgba(255,255,255,0.9)');
        hills(camX, 0.14, 46, 12, 7, '#e7a98e', 1);
        hills(camX, 0.3, 30, 9, 5, '#cf7c6c', 4);
      } else if (skin === 'soft') {
        clouds(camX, time, 'rgba(255,255,255,0.92)');
        skyline(camX, 0.18, '#93b4d8', '#c9ddf0', 34, 40, 14, 14, 2);
        skyline(camX, 0.38, '#6a90bb', '#a7c4e2', 22, 42, 18, 16, 6);
      } else if (skin === 'ai') {
        hills(camX, 0.12, 50, 14, 8, '#3a4678', 7);
        network(camX, time);
        hills(camX, 0.3, 26, 8, 4, '#26305a', 3);
      } else {
        stars(camX, time);
        disc(64, 36, 10, '#e8f0ff'); disc(60, 33, 2, '#c6d4f0'); disc(67, 40, 1, '#c6d4f0');
        racks(camX, 0.18, '#0d1a2e', time, 11, false);
        racks(camX, 0.36, '#08111f', time, 5, true);
      }
    }
    ctx.globalAlpha = 1;
  };

  // ---------------------------------------------------------------- foreground

  const tileName = (id: number, col: number, row: number, frame: number): string | null => {
    const skin = skinOfColumn[Math.min(level.w - 1, Math.max(0, col))];
    switch (id) {
      case T.TOP: return `t_${skin}_top_${col & 1}`;
      case T.FILL: return `t_${skin}_fill_${(col * 7 + row * 3) % 3}`;
      case T.BLOCK: return `t_${skin}_block`;
      case T.TERM: return `t_${skin}_term_${(frame >> 5) & 1}`;
      case T.USED: return 't_used';
      case T.PLATFORM: return `t_${skin}_platform`;
      case T.SPIKE: return 't_spikes';
      case T.RACK: return `t_${skin}_rack`;
      default: return null;
    }
  };

  const gate = (g: { zone: BadgeZone; x: number }, camX: number) => {
    const x = g.x * TILE - camX;
    if (x < -90 || x > VIEW_W + 10) return;
    sprite(`post_${g.zone}`, x, GROUND_Y - 48);
    sprite(`post_${g.zone}`, x + 64, GROUND_Y - 48);
    const color = ZONE_COLOR[g.zone], label = options.gateLabels[g.zone];
    rect(x + 14, GROUND_Y - 44, 52, 15, INK); rect(x + 14, GROUND_Y - 44, 52, 1, color); rect(x + 14, GROUND_Y - 30, 52, 1, color);
    rect(x + 15, GROUND_Y - 43, 1, 13, color); rect(x + 64, GROUND_Y - 43, 1, 13, color);
    drawText(ctx, label, x + 40 - textWidth(label) / 2, GROUND_Y - 40, '#ffffff');
    rect(x + 15, GROUND_Y - 31, 50, 1, 'rgba(0,0,0,0.35)');
  };

  const draw = (w: World): void => {
    const camX = Math.round(w.camX);
    const frame = w.frame;
    ctx.imageSmoothingEnabled = false;
    backdrop(w, frame);

    // tiles
    const c0 = Math.max(0, Math.floor(camX / TILE)), c1 = Math.min(level.w - 1, Math.floor((camX + VIEW_W) / TILE));
    for (let row = 0; row <= ROWS; row++) {
      for (let col = c0; col <= c1; col++) {
        const id = w.tiles[Math.min(row, ROWS - 1) * level.w + col];
        if (row === ROWS && id !== T.FILL && id !== T.TOP) continue;
        const name = tileName(row === ROWS ? T.FILL : id, col, row, frame);
        if (!name) continue;
        let lift = 0;
        for (const b of w.bumps) if (b.tx === col && b.ty === row) lift = Math.round(Math.sin((b.t / 10) * Math.PI) * 5);
        sprite(name, col * TILE - camX, row * TILE - lift);
      }
    }

    // scenery, gates, checkpoints, goal
    for (const d of level.decor) {
      const f = frames[d.name];
      if (!f) continue;
      const x = d.x * TILE + 8 - f.w / 2 - camX;
      if (x < -f.w || x > VIEW_W) continue;
      sprite(d.name, x, d.y * TILE - f.h);
    }
    for (const g of level.gates) gate(g, camX);
    level.checkpoints.forEach((c, i) => {
      const x = c.x * TILE - camX;
      if (x < -16 || x > VIEW_W) return;
      const reached = w.checkpoint >= i;
      sprite(reached ? `cp_${1 + (calm ? 0 : (frame >> 4) & 1)}` : 'cp_0', x, GROUND_Y - 32);
    });
    {
      const gx = level.goal.x * TILE - camX;
      if (gx > -64 && gx < VIEW_W + 64) {
        for (let r = 3; r <= 7; r++) sprite('goal_pole', gx, r * TILE);
        sprite('goal_top', gx, 2 * TILE);
        sprite(`goal_flag_${calm ? 0 : (frame >> 4) & 1}`, gx + 8, 2 * TILE + 8 + w.flagY);
        sprite('d_house', level.house.x * TILE - camX, GROUND_Y - 52);
      }
    }

    // pickups
    level.coins.forEach((c, i) => {
      if (w.coinsTaken[i]) return;
      const x = c.x * TILE - camX;
      if (x < -16 || x > VIEW_W) return;
      sprite(`coin_${calm ? 0 : ((frame >> 3) + c.x) & 3}`, x, c.y * TILE + (calm ? 0 : Math.round(Math.sin((frame + c.x * 9) / 14) * 1.5)));
    });
    level.badges.forEach((b, i) => {
      if (w.badgesTaken[i]) return;
      const x = b.x * TILE - camX - 2;
      if (x < -24 || x > VIEW_W) return;
      const bob = calm ? 0 : Math.round(Math.sin(frame / 16) * 2);
      sprite(`badge_${b.zone}`, x, b.y * TILE - 6 + bob);
      for (let k = 0; k < 4; k++) {
        if (!calm && (Math.floor(frame / 9) + k) % 4 !== 0) continue;
        const ang = (k / 4) * Math.PI * 2 + (calm ? 0 : frame / 40);
        const sx = x + 10 + Math.cos(ang) * 15, sy = b.y * TILE - 6 + bob + 10 + Math.sin(ang) * 15;
        rect(sx - 1, sy, 3, 1, '#fff6d0'); rect(sx, sy - 1, 1, 3, '#fff6d0');
      }
    });

    // enemies
    for (const e of w.enemies) {
      const x = e.x - camX;
      if (x < -20 || x > VIEW_W + 4) continue;
      if (!e.alive) {
        if (e.dead <= 0) continue;
        if (e.kind === 'bug') sprite('bug_2', x - 2, e.y + e.h - 16, e.dir > 0);
        else if (!calm || e.dead > 4) sprite('bot_2', x - 2, e.y + e.h - 16);
        continue;
      }
      if (e.kind === 'bug') sprite(`bug_${(e.phase >> 3) & 1}`, x - 2, e.y + e.h - 16, e.dir > 0);
      else sprite(`bot_${calm ? 0 : (e.phase >> 2) & 1}`, x - 2, e.y + e.h - 16, e.dir > 0);
    }

    // player
    const p = w.player;
    if (!p.hidden && !(p.invuln > 0 && !calm && (frame >> 2) & 1)) {
      let name: string;
      if (p.state === 'hurt') name = 'oli_hurt';
      else if (p.state === 'win') name = `oli_win_${calm ? 0 : (frame >> 3) & 1}`;
      else if (p.state === 'jump') name = 'oli_jump';
      else if (p.state === 'fall') name = 'oli_fall';
      else if (p.state === 'run') name = `oli_run_${Math.floor(p.anim / 5) % 6}`;
      else {
        const blinkPhase = frame % 170;
        name = !calm && blinkPhase > 163 ? 'oli_blink' : `oli_idle_${calm ? 0 : Math.floor(frame / 40) & 1}`;
      }
      sprite(name, p.x - PLAYER.spriteX - camX, p.y - PLAYER.spriteY, p.facing < 0);
    }

    // particles and popups
    for (const q of w.particles) {
      const a = 1 - q.t / q.life;
      ctx.globalAlpha = Math.max(0, a);
      rect(q.x - camX, q.y, 2, 2, q.color === 1 ? '#c3283d' : q.color === 2 ? '#e8e8e8' : '#f3e9d2');
    }
    ctx.globalAlpha = 1;
    for (const q of w.popups) drawText(ctx, q.text, q.x - camX - textWidth(q.text) / 2, q.y - q.t * 0.45, '#ffe38a', INK);
    if (hudOn) hud(w);
  };

  /** Bits and badges drawn on the screen itself, for small landscape screens where the page scoreboard has scrolled out of view. */
  const HUD_ZONES: BadgeZone[] = ['web', 'soft', 'ai', 'sec'];
  const hud = (w: World): void => {
    const bits = `${w.bits}/${options.bitsTotal}`;
    ctx.globalAlpha = 0.68;
    rect(4, 4, textWidth(bits) + 8, 11, '#120f13');
    const slot = 22, x0 = 4 + textWidth(bits) + 8 + 4;
    rect(x0, 4, slot * HUD_ZONES.length + 2, 24, '#120f13');
    ctx.globalAlpha = 1;
    drawText(ctx, bits, 8, 7, '#ffffff');
    HUD_ZONES.forEach((zone, i) => {
      const got = level.badges.some((badge, k) => badge.zone === zone && w.badgesTaken[k] === 1);
      ctx.globalAlpha = got ? 1 : 0.32;
      sprite(`badge_${zone}`, x0 + 2 + i * slot, 6);
    });
    ctx.globalAlpha = 1;
  };

  return { draw, setHud: (value: boolean) => { hudOn = value; } };
}

export type Renderer = ReturnType<typeof createRenderer>;
