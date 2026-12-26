import type { BadgeZone } from './engine/level.ts';

const KEY = 'pixel-oliver:v2';
const ZONES: BadgeZone[] = ['web', 'soft', 'ai', 'sec'];

export interface Progress {
  badges: Record<BadgeZone, boolean>;
  bestBits: number;
  bestSeconds: number | null;
  finished: boolean;
}

export const emptyProgress = (): Progress => ({
  badges: { web: false, soft: false, ai: false, sec: false }, bestBits: 0, bestSeconds: null, finished: false,
});

/** Progress lives only in this browser. Storage can be blocked (private mode, policies), so every access is guarded. */
export function loadProgress(): Progress {
  const base = emptyProgress();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<Progress> & { v?: number };
    if (data.v !== 2 || typeof data !== 'object') return base;
    for (const zone of ZONES) base.badges[zone] = data.badges?.[zone] === true;
    base.bestBits = Number.isFinite(data.bestBits) ? Math.max(0, Math.floor(data.bestBits as number)) : 0;
    base.bestSeconds = typeof data.bestSeconds === 'number' && Number.isFinite(data.bestSeconds) && data.bestSeconds > 0 ? data.bestSeconds : null;
    base.finished = data.finished === true;
    return base;
  } catch { return base; }
}

export function saveProgress(progress: Progress): boolean {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 2, ...progress })); return true; } catch { return false; }
}

export function clearProgress(): boolean {
  try { localStorage.removeItem(KEY); return true; } catch { return false; }
}
