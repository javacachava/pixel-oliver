import type { Input } from './engine/index.ts';

const KEYS = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW', 'KeyZ'],
  run: ['ShiftLeft', 'ShiftRight', 'KeyX'],
} as const;

/** Keys the game takes over while it is running, so the page does not scroll under the player. */
export const GAME_KEYS: ReadonlySet<string> = new Set([...KEYS.left, ...KEYS.right, ...KEYS.jump, ...KEYS.run, 'ArrowDown', 'KeyP', 'Escape', 'KeyM']);

export type TouchKey = keyof Input;

export function createInput() {
  const held = new Set<string>();
  const touch: Input = { left: false, right: false, run: false, jump: false };
  let padStart = false;

  const any = (codes: readonly string[]) => codes.some(code => held.has(code));

  const gamepad = (): Input & { start: boolean } => {
    const out = { left: false, right: false, run: false, jump: false, start: false };
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const b = (i: number) => pad.buttons[i]?.pressed === true;
      const x = pad.axes[0] ?? 0;
      out.left ||= x < -0.45 || b(14);
      out.right ||= x > 0.45 || b(15);
      out.jump ||= b(0) || b(2) || b(12);
      out.run ||= b(1) || b(3) || b(6) || b(7);
      out.start ||= b(9);
    }
    return out;
  };

  return {
    keydown(code: string) { held.add(code); },
    keyup(code: string) { held.delete(code); },
    /** Touch buttons write here through press(); they never leave a stuck direction behind. */
    press(key: TouchKey, down: boolean) { touch[key] = down; },
    clear() { held.clear(); touch.left = touch.right = touch.run = touch.jump = false; },
    read(): Input {
      const pad = gamepad();
      return {
        left: any(KEYS.left) || touch.left || pad.left,
        right: any(KEYS.right) || touch.right || pad.right,
        jump: any(KEYS.jump) || touch.jump || pad.jump,
        run: any(KEYS.run) || touch.run || pad.run,
      };
    },
    /** True once each time the gamepad Start button goes down. */
    padPause(): boolean {
      const down = gamepad().start;
      const fired = down && !padStart;
      padStart = down;
      return fired;
    },
  };
}

export type InputState = ReturnType<typeof createInput>;
