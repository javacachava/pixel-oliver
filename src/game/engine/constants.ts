/** Shared numbers for the Pixel Oliver platformer. Units are logical pixels at 60 steps per second. */
export const TILE = 16;
export const VIEW_W = 320;
export const VIEW_H = 180;
export const ROWS = 11;
export const GROUND_ROW = 8;
export const STEPS_PER_SECOND = 60;
export const STEP_MS = 1000 / STEPS_PER_SECOND;

/** Tile ids stored in the level grid. */
export const T = {
  EMPTY: 0,
  TOP: 1,
  FILL: 2,
  BLOCK: 3,
  TERM: 4,
  USED: 5,
  PLATFORM: 6,
  SPIKE: 7,
  RACK: 8,
} as const;

export const isSolid = (tile: number): boolean =>
  tile === T.TOP || tile === T.FILL || tile === T.BLOCK || tile === T.TERM || tile === T.USED || tile === T.RACK;

/** Player hitbox. The 16x24 sprite is drawn at (x - 3, y - 2). */
export const PLAYER = { w: 10, h: 22, spriteX: 3, spriteY: 2 } as const;

export const PHYS = {
  walk: 1.55,
  run: 2.45,
  accelGround: 0.13,
  accelAir: 0.09,
  friction: 0.16,
  airDrag: 0.015,
  gravity: 0.32,
  maxFall: 7.5,
  jump: -6.7,
  jumpCut: -2.2,
  coyote: 6,
  buffer: 7,
  stomp: -4.4,
  stompHeld: -6.4,
  hurtFrames: 46,
  invulnFrames: 80,
} as const;

export const ENEMY = {
  bug: { w: 12, h: 10, speed: 0.5 },
  bot: { w: 12, h: 10, speed: 0.55 },
} as const;
