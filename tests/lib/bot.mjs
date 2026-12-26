// Planning bot for the Pixel Oliver platformer. It only uses the pure engine:
// every few frames it clones the world, simulates a set of candidate input
// plans a short way ahead and executes the best one. If it can finish the
// level, the level is completable with these physics (it is a proof of
// existence, not a model of a human player).
import { cloneWorld, createWorld, step, TILE } from '../../src/game/engine/index.ts';

export function candidatePlans(allowRun) {
  // A plan drives the inputs for `len` frames and then brakes (no input) for the rest of the
  // horizon. Ending every plan standing still keeps the bot from "seeing" hazards that only a
  // later jump of its own could clear, which would otherwise make it postpone every jump.
  const plans = [];
  const runs = allowRun ? [true, false] : [false];
  const delays = [-1, 0, 2, 4, 7, 10, 14, 19, 25, 32, 40];
  const holds = [8, 16, 30, 90];
  for (const run of runs) {
    for (const len of [18, 34, 50]) {
      for (const d of delays) {
        if (d >= len) continue;
        if (d < 0) { plans.push({ dir: 1, run, len, d, hold: 0 }); continue; }
        for (const hold of holds) plans.push({ dir: 1, run, len, d, hold });
      }
    }
  }
  // wait in place / step back (lets an enemy pass or a platform come around)
  plans.push({ dir: 0, run: false, len: 20, d: -1, hold: 0 });
  for (const d of [0, 3, 8]) for (const hold of [12, 40]) plans.push({ dir: 0, run: false, len: 50, d, hold });
  plans.push({ dir: -1, run: false, len: 18, d: -1, hold: 0 });
  for (const d of [0, 3]) for (const hold of [12, 40]) plans.push({ dir: -1, run: false, len: 34, d, hold });
  return plans;
}

export const inputAt = (plan, t) => ({
  left: t < plan.len && plan.dir < 0,
  right: t < plan.len && plan.dir > 0,
  run: t < plan.len && plan.run,
  jump: plan.d >= 0 && t >= plan.d && t < plan.d + plan.hold,
});

export function evaluate(world, plan, horizon) {
  const w = cloneWorld(world);
  const baseBits = w.bits, baseStomps = w.stomps;
  const baseBadges = w.badgesTaken.reduce((n, v) => n + v, 0);
  const snaps = [];
  let hazardAt = -1;
  let finished = false;
  for (let t = 0; t < horizon; t++) {
    step(w, inputAt(plan, t));
    snaps.push({ x: w.player.x, bits: w.bits, stomps: w.stomps, badges: w.badgesTaken.reduce((n, v) => n + v, 0), air: !w.player.onGround, cut: !!w.cutscene });
    for (const e of w.events) {
      if (e.type === 'hurt' || e.type === 'respawn') hazardAt = hazardAt < 0 ? t : hazardAt;
      else if (e.type === 'finish' || e.type === 'goal') finished = true;
    }
    w.events.length = 0;
    if (hazardAt >= 0 || finished) break;
  }
  // A plan that ends in a hazard only gets credit up to a little before it: the bot will
  // re-plan before reaching it, and a later plan that clears it will score higher.
  const idx = hazardAt >= 0 ? Math.max(0, hazardAt - 12) : snaps.length - 1;
  const sn = snaps[idx];
  let score = sn.x + (sn.bits - baseBits) * 6 + (sn.badges - baseBadges) * 400 + (sn.stomps - baseStomps) * 30;
  if (hazardAt >= 0) score -= 300 + (hazardAt < 14 ? 3000 : 0);
  if (sn.cut || finished) score += 100000;
  if (sn.air) score -= 1;
  return score;
}

export function runBot(level, { allowRun = true, maxFrames = 12000, horizon = 84, decide = 5, stuckFrames = 1500, trace = false } = {}) {
  const world = createWorld(level);
  const plans = candidatePlans(allowRun);
  const log = [];
  const stats = { finished: false, frames: 0, reason: '', maxX: 0 };
  let bestX = 0, lastProgress = 0;
  while (world.frame < maxFrames) {
    let best = plans[0], bestScore = -Infinity;
    for (const plan of plans) {
      const s = evaluate(world, plan, horizon);
      if (s > bestScore) { bestScore = s; best = plan; }
    }
    // A plan that waits before jumping must be carried through the take-off,
    // otherwise every re-plan postpones the jump again and the bot never leaves the ground.
    const commit = best.d >= decide ? best.d + 1 : decide;
    for (let t = 0; t < commit; t++) {
      step(world, inputAt(best, t));
      for (const e of world.events) {
        if (e.type === 'respawn' || e.type === 'hurt' || e.type === 'checkpoint' || e.type === 'badge' || e.type === 'finish' || e.type === 'goal') {
          log.push(`${world.frame} ${e.type}${e.zone ? ':' + e.zone : ''}${e.reason ? ':' + e.reason : ''} x=${Math.round(world.player.x)} y=${Math.round(world.player.y)}`);
        }
        if (e.type === 'finish') stats.finished = true;
      }
      world.events.length = 0;
      if (stats.finished) break;
    }
    if (stats.finished) break;
    if (world.player.x > bestX + 2) { bestX = world.player.x; lastProgress = world.frame; }
    if (world.frame - lastProgress > stuckFrames) { stats.reason = `stuck at x=${Math.round(world.player.x)} (tile ${Math.floor(world.player.x / TILE)}) y=${Math.round(world.player.y)}`; break; }
  }
  if (!stats.finished && !stats.reason) stats.reason = `time out at x=${Math.round(world.player.x)}`;
  stats.frames = world.frame;
  stats.maxX = Math.round(bestX);
  stats.bits = world.bits;
  stats.badges = world.badgesTaken.reduce((n, v) => n + v, 0);
  stats.stomps = world.stomps;
  stats.falls = world.falls;
  stats.hits = world.hits;
  stats.world = world;
  if (trace) stats.log = log;
  return stats;
}
