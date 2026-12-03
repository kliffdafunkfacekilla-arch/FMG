import assert from "node:assert/strict";
import { isWorldSpecies } from "../canon/species.js";
import type { WorldState } from "../core/reduce.js";

/**
 * Collects all invariant violations across a `WorldState` snapshot without throwing.
 * Used by both the test suite (`assertWorldInvariants`) and `POST /api/diagnostics/step`.
 */
export function collectWorldInvariantErrors(state: WorldState): string[] {
  const errors: string[] = [];
  const m = state.mutable;

  // 1. Cell arrays: no NaN / Infinity
  for (let i = 0; i < state.static.cellIds.length; i++) {
    if (!Number.isFinite(m.ecoHealth[i]!)) errors.push(`ecoHealth[${i}] must be finite`);
    else if (m.ecoHealth[i]! < 0) errors.push(`ecoHealth[${i}] must be >= 0`);
    if (!Number.isFinite(m.ecoPlants[i]!)) errors.push(`ecoPlants[${i}] must be finite`);
    else if (m.ecoPlants[i]! < 0) errors.push(`ecoPlants[${i}] must be >= 0`);
    if (!Number.isFinite(m.ecoBlight[i]!)) errors.push(`ecoBlight[${i}] must be finite`);
    else if (m.ecoBlight[i]! < 0 || m.ecoBlight[i]! > 100) errors.push(`ecoBlight[${i}] out of [0,100]`);
  }

  // 2. Burgs: non-negative economy & bounded unrest/health
  for (const [bid, b] of m.burgs) {
    if (!Number.isFinite(b.food) || b.food < 0) errors.push(`burg ${bid} food invalid: ${b.food}`);
    if (!Number.isFinite(b.wealth) || b.wealth < 0) errors.push(`burg ${bid} wealth invalid: ${b.wealth}`);
    if (!Number.isFinite(b.unrest) || b.unrest < 0 || b.unrest > 100) errors.push(`burg ${bid} unrest out of [0,100]: ${b.unrest}`);
    if (!Number.isFinite(b.health) || b.health < 0 || b.health > 100) errors.push(`burg ${bid} health out of [0,100]: ${b.health}`);
    if (!Number.isFinite(b.popNull) || b.popNull < 0) errors.push(`burg ${bid} popNull < 0: ${b.popNull}`);
    if (!Number.isFinite(b.popAttuned) || b.popAttuned < 0) errors.push(`burg ${bid} popAttuned < 0: ${b.popAttuned}`);
  }

  // 3. Citizens: zero humans, positive unitSize
  for (const [cid, c] of m.citizens) {
    if (!isWorldSpecies(c.species)) errors.push(`citizen ${cid} has non-world species "${c.species}"`);
    if (c.unitSize < 1) errors.push(`citizen ${cid} unitSize < 1: ${c.unitSize}`);
  }

  // 4. Cohorts: zero humans, non-negative counts
  for (const [key, coh] of m.cohorts) {
    if (!isWorldSpecies(coh.species)) errors.push(`cohort ${key} has non-world species "${coh.species}"`);
    if (!Number.isFinite(coh.count) || coh.count < 0) errors.push(`cohort ${key} count invalid: ${coh.count}`);
  }

  return errors;
}

/**
 * Verifies core mathematical, economic, demographic, and canon invariants
 * across an entire `WorldState` snapshot.
 */
export function assertWorldInvariants(state: WorldState): void {
  const errors = collectWorldInvariantErrors(state);
  assert.equal(errors.length, 0, errors[0] ?? "World invariant failed");
}
