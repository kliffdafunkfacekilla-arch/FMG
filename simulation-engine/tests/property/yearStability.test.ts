import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CANON_SPECIES } from "../../src/engine/canon/types.js";
import { createDirtyTracker } from "../../src/engine/core/reduce.js";
import { createSeededRng, executeRules, MACRO_SIM_RULES } from "../../src/engine/core/rules.js";
import { assertWorldInvariants } from "../helpers/invariants.js";
import { TestWorld } from "../helpers/worldBuilder.js";

describe("Multi-Year Stability Invariants (365 Ticks)", () => {
  it("runs 365 ticks on MACRO_SIM_RULES without extinction, tag bloat, or invariant drift", () => {
    const builder = new TestWorld();
    const numBurgs = 6;
    for (let b = 1; b <= numBurgs; b++) {
      builder.withCell(b, { baseTemp: 12 + b * 2, elevation: 40 + b * 10 });
      builder.withBurg(b, b, {
        food: 1200 + b * 200,
        wealth: 800 + b * 150,
        unrest: 10,
        health: 90,
        popNull: 120 + b * 20,
        popAttuned: 120 + b * 20,
      });
      for (let c = 1; c <= 4; c++) {
        const cid = b * 100 + c;
        const sp = CANON_SPECIES[(b * 7 + c) % CANON_SPECIES.length]!;
        builder.withCitizen(cid, b, b, {
          species: sp,
          unitSize: 12,
          traits: c % 2 === 0 ? ["#Courting"] : ["#Stoic"],
        });
      }
    }

    const state = builder.build();
    const dirty = createDirtyTracker(state);
    const rng = createSeededRng(2026);

    const checkpoints = new Set([30, 90, 180, 365]);
    for (let day = 1; day <= 365; day++) {
      state.mutable.calendar.tick = day;
      state.mutable.calendar.dayOfYear = ((day - 1) % 365) + 1;
      executeRules(state, MACRO_SIM_RULES, rng, dirty);

      if (checkpoints.has(day)) {
        assertWorldInvariants(state);

        // 1. No burg extinction
        let livingBurgs = 0;
        for (const b of state.mutable.burgs.values()) {
          if (b.popNull + b.popAttuned > 0) livingBurgs++;
          assert.ok(b.food >= 0 && b.food < 1e8, `Day ${day}: burg ${b.burgId} food out of bounds: ${b.food}`);
          assert.ok(b.wealth >= 0 && b.wealth < 1e8, `Day ${day}: burg ${b.burgId} wealth out of bounds: ${b.wealth}`);
        }
        assert.equal(livingBurgs, numBurgs, `Day ${day}: expected all ${numBurgs} burgs alive`);

        // 2. Flat tag memory footprint per citizen (G1 TTL decay prevents unbounded growth)
        let totalTraits = 0;
        for (const c of state.mutable.citizens.values()) {
          totalTraits += c.traits.length;
          assert.ok(c.traits.length <= 16, `Day ${day}: citizen ${c.citizenId} tag bloat (${c.traits.length})`);
        }
        const avgTraits = totalTraits / Math.max(1, state.mutable.citizens.size);
        assert.ok(avgTraits <= 8, `Day ${day}: average citizen traits too high (${avgTraits.toFixed(2)})`);
      }
    }
  });
});
