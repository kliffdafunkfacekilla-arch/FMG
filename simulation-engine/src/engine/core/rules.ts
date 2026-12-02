/**
 * Standardized Simulation Rules & Kernel Tick Pipeline (Phase 5).
 * Every simulation rule is a pure function `(state: WorldState, rng: SeededRng) => Delta[]`.
 */

import type { Db, Delta } from "../deltas/types.js";
import { flushDirtyState, loadFullWorld } from "./dbSync.js";
import { createDirtyTracker, reduce, type DirtyTracker, type WorldState } from "./reduce.js";

export type SeededRng = () => number;

export type SimRule = (state: WorldState, rng: SeededRng) => Delta[];

export interface NamedSimRule {
  id: string;
  run: SimRule;
}

/** Deterministic Mulberry32 PRNG for reproducible simulation & fuzzing. */
export function createSeededRng(seed: number): SeededRng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Executes an ordered list of pure `SimRule`s against `state`, reducing each rule's
 * emitted `Delta[]` immediately so subsequent rules observe the updated state.
 */
export function executeRules(
  state: WorldState,
  rules: readonly NamedSimRule[],
  rng: SeededRng,
  dirty?: DirtyTracker
): {
  allDeltas: Delta[];
  stepDeltas: Record<string, Delta[]>;
  counts: Record<string, number>;
} {
  const allDeltas: Delta[] = [];
  const stepDeltas: Record<string, Delta[]> = {};
  const counts: Record<string, number> = {};

  for (const rule of rules) {
    const emitted = rule.run(state, rng);
    stepDeltas[rule.id] = emitted;
    if (emitted.length > 0) {
      allDeltas.push(...emitted);
      const stepCounts = reduce(state, emitted, dirty);
      for (const [k, v] of Object.entries(stepCounts)) {
        counts[k] = (counts[k] || 0) + v;
      }
    }
  }

  return { allDeltas, stepDeltas, counts };
}

/**
 * Standard kernel master-tick runner:
 * `loadFullWorld(db) -> executeRules(state, rules, rng, dirty) -> flushDirtyState(db, state, dirty)`.
 */
export async function executeMasterTick(
  db: Db,
  rules: readonly NamedSimRule[],
  seed: number
): Promise<{
  state: WorldState;
  dirty: DirtyTracker;
  allDeltas: Delta[];
  stepDeltas: Record<string, Delta[]>;
  counts: Record<string, number>;
}> {
  const state = await loadFullWorld(db);
  const dirty = createDirtyTracker(state);
  const rng = createSeededRng(seed);
  const { allDeltas, stepDeltas, counts } = executeRules(state, rules, rng, dirty);
  await flushDirtyState(db, state, dirty, "master_tick", state.mutable.calendar.tick);
  return { state, dirty, allDeltas, stepDeltas, counts };
}
