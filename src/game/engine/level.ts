import { GROUND_ROW, ROWS, T } from './constants.ts';

export type ZoneId = 'intro' | 'web' | 'soft' | 'ai' | 'sec' | 'finish';
export type Skin = 'web' | 'soft' | 'ai' | 'sec';
export type BadgeZone = 'web' | 'soft' | 'ai' | 'sec';

export interface Zone { id: ZoneId; x0: number; x1: number }
export interface Coin { x: number; y: number }
export interface EnemySpawn { kind: 'bug' | 'bot'; x: number; y: number; range: number }
export interface BadgeSpawn { zone: BadgeZone; x: number; y: number }
export interface Checkpoint { x: number }
export interface Decor { name: string; x: number; y: number }
export interface Gate { zone: BadgeZone; x: number; label: string }

export interface Level {
  w: number;
  h: number;
  tiles: Uint8Array;
  zones: Zone[];
  spawn: { x: number; y: number };
  coins: Coin[];
  enemies: EnemySpawn[];
  badges: BadgeSpawn[];
  checkpoints: Checkpoint[];
  decor: Decor[];
  gates: Gate[];
  goal: { x: number; y: number };
  house: { x: number; y: number };
}

class Builder {
  readonly tiles: Uint8Array;
  readonly coins: Coin[] = [];
  readonly enemies: EnemySpawn[] = [];
  readonly badges: BadgeSpawn[] = [];
  readonly checkpoints: Checkpoint[] = [];
  readonly decor: Decor[] = [];
  readonly gates: Gate[] = [];
  readonly w: number;

  constructor(w: number) {
    this.w = w;
    this.tiles = new Uint8Array(w * ROWS);
  }

  set(x: number, y: number, tile: number) {
    if (x >= 0 && x < this.w && y >= 0 && y < ROWS) this.tiles[y * this.w + x] = tile;
  }

  /** Ground whose surface is at `top`; everything below is fill. */
  ground(x0: number, x1: number, top = GROUND_ROW) {
    for (let x = x0; x < x1; x++) {
      for (let y = 0; y < ROWS; y++) this.set(x, y, y < top ? T.EMPTY : y === top ? T.TOP : T.FILL);
    }
  }
  pit(x0: number, x1: number) {
    for (let x = x0; x < x1; x++) for (let y = 0; y < ROWS; y++) this.set(x, y, T.EMPTY);
  }
  hill(x0: number, x1: number, h: number) { this.ground(x0, x1, GROUND_ROW - h); }
  /** A stack of rack tiles standing on the ground row. */
  rack(x: number, h: number) { for (let i = 1; i <= h; i++) this.set(x, GROUND_ROW - i, T.RACK); }
  block(x: number, y: number, n = 1) { for (let i = 0; i < n; i++) this.set(x + i, y, T.BLOCK); }
  term(x: number, y: number) { this.set(x, y, T.TERM); }
  plat(x: number, y: number, n = 1) { for (let i = 0; i < n; i++) this.set(x + i, y, T.PLATFORM); }
  spikes(x: number, n = 1, y = GROUND_ROW - 1) { for (let i = 0; i < n; i++) this.set(x + i, y, T.SPIKE); }

  coin(x: number, y: number) { this.coins.push({ x, y }); }
  coinRow(x: number, y: number, n: number) { for (let i = 0; i < n; i++) this.coin(x + i, y); }
  /** Coins on an arc: n coins from x, base row y, rising by `peak` rows at the middle. */
  coinArc(x: number, y: number, n: number, peak: number) {
    for (let i = 0; i < n; i++) this.coin(x + i, y - Math.round(Math.sin((Math.PI * i) / Math.max(1, n - 1)) * peak));
  }
  bug(x: number) { this.enemies.push({ kind: 'bug', x, y: GROUND_ROW, range: 0 }); }
  bot(x: number, y: number, range: number) { this.enemies.push({ kind: 'bot', x, y, range }); }
  badge(zone: BadgeZone, x: number, y = GROUND_ROW - 1) { this.badges.push({ zone, x, y }); }
  checkpoint(x: number) { this.checkpoints.push({ x }); }
  scenery(name: string, x: number, y = GROUND_ROW) { this.decor.push({ name, x, y }); }
  gate(zone: BadgeZone, x: number, label: string) { this.gates.push({ zone, x, label }); }
}

export const ZONE_SPANS = {
  intro: [0, 20],
  web: [20, 86],
  soft: [86, 156],
  ai: [156, 226],
  sec: [226, 296],
  finish: [296, 320],
} as const;

export function buildLevel(): Level {
  const W = 320;
  const b = new Builder(W);
  b.ground(0, W);

  // ------------------------------------------------------------------ intro: learn to move
  b.scenery('d_arrow', 6);
  b.coinRow(9, 6, 3);
  b.block(13, 5); b.term(14, 5); b.block(15, 5);
  b.coinRow(18, 7, 2);

  // ------------------------------------------------------------------ web: sunrise
  {
    const Z = 20;
    b.gate('web', Z + 1, 'WEB');
    b.scenery('d_web_sign', Z + 6);
    b.scenery('d_web_bush', Z + 11);
    b.bug(Z + 9);
    b.coinArc(Z + 11, 6, 5, 2);
    b.block(Z + 15, 5); b.term(Z + 16, 5); b.block(Z + 17, 5);
    b.pit(Z + 21, Z + 23);
    b.coinArc(Z + 20, 6, 5, 2);
    b.hill(Z + 26, Z + 28, 1); b.hill(Z + 28, Z + 30, 2); b.hill(Z + 30, Z + 32, 3);
    b.hill(Z + 32, Z + 34, 2); b.hill(Z + 34, Z + 36, 1);
    b.coinRow(Z + 30, 4, 2);
    b.scenery('d_web_bush', Z + 37);
    b.bug(Z + 40);
    b.checkpoint(Z + 43);
    b.plat(Z + 46, 5, 4);
    b.coinRow(Z + 46, 4, 4);
    b.bug(Z + 52); b.bug(Z + 55);
    b.pit(Z + 58, Z + 61);
    b.coinArc(Z + 57, 6, 5, 2);
    b.badge('web', Z + 63);
  }

  // ------------------------------------------------------------------ software: afternoon
  {
    const Z = 86;
    b.gate('soft', Z + 1, 'SOFTWARE');
    b.scenery('d_soft_monitor', Z + 6);
    b.bug(Z + 10);
    b.spikes(Z + 14, 2);
    b.coinArc(Z + 13, 6, 4, 2);
    b.rack(Z + 20, 2);
    b.coinRow(Z + 19, 5, 3);
    b.block(Z + 24, 5); b.term(Z + 25, 5); b.block(Z + 26, 5); b.term(Z + 27, 5); b.block(Z + 28, 5);
    b.coinRow(Z + 24, 4, 5);
    b.pit(Z + 31, Z + 34);
    b.coinArc(Z + 30, 6, 5, 2);
    b.scenery('d_soft_plant', Z + 36);
    b.bug(Z + 38); b.bug(Z + 41);
    b.checkpoint(Z + 44);
    b.rack(Z + 47, 1); b.rack(Z + 48, 2); b.rack(Z + 49, 3); b.rack(Z + 50, 3); b.rack(Z + 51, 2); b.rack(Z + 52, 1);
    b.coinRow(Z + 49, 4, 2);
    b.pit(Z + 57, Z + 62);
    b.plat(Z + 59, 7, 1);
    b.coinArc(Z + 56, 6, 7, 2);
    b.spikes(Z + 65, 2);
    b.bug(Z + 68);
    b.badge('soft', Z + 72 - 3);
  }

  // ------------------------------------------------------------------ IA: dusk
  {
    const Z = 156;
    b.gate('ai', Z + 1, 'IA');
    b.scenery('d_ai_chip', Z + 6);
    b.bot(Z + 10, 6, 3);
    b.coinRow(Z + 8, 7, 3);
    b.pit(Z + 15, Z + 33);
    b.plat(Z + 16, 7, 2); b.plat(Z + 20, 6, 2); b.plat(Z + 24, 7, 2); b.plat(Z + 28, 6, 2);
    b.coinRow(Z + 16, 6, 2); b.coinRow(Z + 20, 5, 2); b.coinRow(Z + 24, 6, 2); b.coinRow(Z + 28, 5, 2);
    b.coinArc(Z + 18, 5, 2, 1); b.coinArc(Z + 22, 4, 2, 1); b.coinArc(Z + 26, 5, 2, 1);
    b.bug(Z + 37); b.bot(Z + 39, 6, 2);
    b.scenery('d_ai_orb', Z + 41, 5);
    b.term(Z + 42, 4); b.block(Z + 43, 4); b.term(Z + 44, 4);
    b.checkpoint(Z + 47);
    b.hill(Z + 51, Z + 52, 1); b.hill(Z + 52, Z + 53, 2); b.hill(Z + 53, Z + 58, 3);
    b.coinRow(Z + 54, 4, 3);
    b.spikes(Z + 61, 3);
    b.coinArc(Z + 60, 6, 5, 2);
    b.bot(Z + 65, 5, 2);
    b.bot(Z + 68, 7, 1);
    b.badge('ai', Z + 70 - 2);
  }

  // ------------------------------------------------------------------ seguridad: night
  {
    const Z = 226;
    b.gate('sec', Z + 1, 'SEGURIDAD');
    b.scenery('d_sec_lock', Z + 6);
    b.rack(Z + 10, 3);
    b.coinRow(Z + 9, 4, 3);
    b.spikes(Z + 14, 2);
    b.pit(Z + 18, Z + 20);
    b.coinArc(Z + 13, 6, 8, 2);
    b.bug(Z + 23); b.bot(Z + 26, 6, 3);
    b.scenery('d_sec_camera', Z + 29);
    b.plat(Z + 31, 6, 2); b.plat(Z + 34, 5, 1);
    b.coinRow(Z + 31, 5, 2); b.coin(Z + 34, 4);
    b.rack(Z + 36, 4); b.rack(Z + 37, 4);
    b.coinRow(Z + 36, 3, 2);
    b.bug(Z + 41);
    b.checkpoint(Z + 44);
    b.pit(Z + 48, Z + 51);
    b.coinArc(Z + 47, 6, 5, 2);
    b.spikes(Z + 54, 2);
    b.bug(Z + 58); b.bot(Z + 60, 6, 3);
    b.term(Z + 62, 5); b.term(Z + 63, 5); b.term(Z + 64, 5);
    b.badge('sec', Z + 70 - 3);
  }

  // ------------------------------------------------------------------ finish: a new day
  {
    const Z = 296;
    b.coinRow(Z + 2, 6, 4);
    b.hill(Z + 6, Z + 7, 1); b.hill(Z + 7, Z + 8, 2); b.hill(Z + 8, Z + 9, 3); b.hill(Z + 9, Z + 10, 2); b.hill(Z + 10, Z + 11, 1);
    b.coinRow(Z + 7, 4, 2);
  }

  const spans = ZONE_SPANS;
  const zones: Zone[] = (Object.keys(spans) as ZoneId[]).map(id => ({ id, x0: spans[id][0], x1: spans[id][1] }));
  const goal = { x: 296 + 14, y: GROUND_ROW };
  const house = { x: 296 + 19, y: GROUND_ROW };
  // The studio is a solid wall at the end of the level so nobody walks past it.
  b.ground(W - 1, W, 0);

  return {
    w: W, h: ROWS, tiles: b.tiles, zones,
    spawn: { x: 3, y: GROUND_ROW },
    coins: b.coins, enemies: b.enemies, badges: b.badges, checkpoints: b.checkpoints, decor: b.decor, gates: b.gates,
    goal, house,
  };
}

/** Tile columns -> zone id. */
export function zoneAt(level: Level, col: number): ZoneId {
  for (const z of level.zones) if (col >= z.x0 && col < z.x1) return z.id;
  return 'finish';
}

/** Which tile art set a column uses. */
export function skinAt(id: ZoneId): Skin {
  return id === 'intro' || id === 'finish' ? 'web' : id;
}

export function totalBits(level: Level): number {
  let terms = 0;
  for (let i = 0; i < level.tiles.length; i++) if (level.tiles[i] === T.TERM) terms++;
  return level.coins.length + terms;
}
