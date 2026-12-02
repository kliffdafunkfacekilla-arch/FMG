import assert from "node:assert/strict";
import { isWorldSpecies } from "../../src/engine/canon/species.js";
import type { WorldState } from "../../src/engine/core/reduce.js";

/**
 * Verifies core mathematical, economic, demographic, and canon invariants
 * across an entire `WorldState` snapshot.
 */
export function assertWorldInvariants(state: WorldState): void {
  const m = state.mutable;

  // 1. Cell arrays: no NaN / Infinity
  for (let i = 0; i < state.static.cellIds.length; i++) {
    assert.ok(Number.isFinite(m.ecoHealth[i]!), `ecoHealth[${i}] must be finite`);
    assert.ok(m.ecoHealth[i]! >= 0, `ecoHealth[${i}] must be >= 0`);
    assert.ok(Number.isFinite(m.ecoPlants[i]!), `ecoPlants[${i}] must be finite`);
    assert.ok(m.ecoPlants[i]! >= 0, `ecoPlants[${i}] must be >= 0`);
    assert.ok(Number.isFinite(m.ecoBlight[i]!), `ecoBlight[${i}] must be finite`);
    assert.ok(m.ecoBlight[i]! >= 0 && m.ecoBlight[i]! <= 100, `ecoBlight[${i}] out of [0,100]`);
  }

  // 2. Burgs: non-negative economy & bounded unrest/health
  for (const [bid, b] of m.burgs) {
    assert.ok(Number.isFinite(b.food) && b.food >= 0, `burg ${bid} food invalid: ${b.food}`);
    assert.ok(Number.isFinite(b.wealth) && b.wealth >= 0, `burg ${bid} wealth invalid: ${b.wealth}`);
    assert.ok(Number.isFinite(b.unrest) && b.unrest >= 0 && b.unrest <= 100, `burg ${bid} unrest out of [0,100]: ${b.unrest}`);
    assert.ok(Number.isFinite(b.health) && b.health >= 0 && b.health <= 100, `burg ${bid} health out of [0,100]: ${b.health}`);
    assert.ok(Number.isFinite(b.popNull) && b.popNull >= 0, `burg ${bid} popNull < 0: ${b.popNull}`);
    assert.ok(Number.isFinite(b.popAttuned) && b.popAttuned >= 0, `burg ${bid} popAttuned < 0: ${b.popAttuned}`);
  }

  // 3. Citizens: zero humans, positive unitSize
  for (const [cid, c] of m.citizens) {
    assert.ok(isWorldSpecies(c.species), `citizen ${cid} has non-world species "${c.species}"`);
    assert.ok(c.unitSize >= 1, `citizen ${cid} unitSize < 1: ${c.unitSize}`);
  }

  // 4. Cohorts: zero humans, non-negative counts
  for (const [key, coh] of m.cohorts) {
    assert.ok(isWorldSpecies(coh.species), `cohort ${key} has non-world species "${coh.species}"`);
    assert.ok(Number.isFinite(coh.count) && coh.count >= 0, `cohort ${key} count invalid: ${coh.count}`);
  }
}
