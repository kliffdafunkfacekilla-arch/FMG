import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CANON_SPECIES } from "../../src/engine/canon/types.js";
import { createDirtyTracker, reduce } from "../../src/engine/core/reduce.js";
import { createSeededRng, executeRules, type NamedSimRule } from "../../src/engine/core/rules.js";
import type { Delta } from "../../src/engine/deltas/types.js";
import { assertWorldInvariants } from "../helpers/invariants.js";
import { TestWorld } from "../helpers/worldBuilder.js";

const FUZZ_RULES: NamedSimRule[] = [
  {
    id: "fuzz_economy_and_ecology",
    run: (state, rng) => {
      const deltas: Delta[] = [];
      for (const [bid, b] of state.mutable.burgs) {
        const foodDelta = Math.round((rng() - 0.5) * 120);
        const wealthDelta = Math.round((rng() - 0.45) * 80);
        const unrestDelta = Math.round((rng() - 0.5) * 30);
        const healthDelta = Math.round((rng() - 0.5) * 20);
        deltas.push({
          kind: "burg.adjust",
          burgId: bid,
          food: foodDelta,
          wealth: wealthDelta,
          unrest: unrestDelta,
          health: healthDelta,
        });
      }
      for (const cid of state.static.cellIds) {
        deltas.push({
          kind: "cell.adjust",
          cellId: cid,
          ecoPlants: (rng() - 0.5) * 15,
          ecoHealth: (rng() - 0.5) * 10,
          ecoBlight: (rng() - 0.5) * 8,
        });
      }
      return deltas;
    },
  },
  {
    id: "fuzz_citizen_tags",
    run: (state, rng) => {
      const deltas: Delta[] = [];
      for (const [cid] of state.mutable.citizens) {
        if (rng() < 0.35) {
          deltas.push({
            kind: "tags.add",
            target: { kind: "citizen", citizenId: cid },
            tags: ["#Brawling", `@exp:#Brawling:${state.mutable.calendar.tick + 2}`],
          });
        } else if (rng() < 0.5) {
          deltas.push({
            kind: "tags.remove",
            target: { kind: "citizen", citizenId: cid },
            tags: ["#Brawling"],
          });
        }
      }
      return deltas;
    },
  },
];

describe("Property Fuzzing: 100 Randomized Multi-Day Seeds", () => {
  it("preserves all world invariants and determinism across 100 randomized seeds (5 days each)", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const rngInit = createSeededRng(seed * 7919);
      const builder = new TestWorld();
      const numBurgs = 2 + Math.floor(rngInit() * 4);
      for (let b = 1; b <= numBurgs; b++) {
        builder.withCell(b, { baseTemp: 5 + rngInit() * 25 });
        builder.withBurg(b, b, {
          food: Math.floor(rngInit() * 800),
          wealth: Math.floor(rngInit() * 800),
          unrest: Math.floor(rngInit() * 100),
          health: Math.floor(rngInit() * 100),
          popNull: 50 + Math.floor(rngInit() * 200),
          popAttuned: 50 + Math.floor(rngInit() * 200),
        });
        const sp = CANON_SPECIES[Math.floor(rngInit() * CANON_SPECIES.length)]!;
        builder.withCitizen(b * 10 + 1, b, b, { species: sp, unitSize: 1 + Math.floor(rngInit() * 12) });
      }

      const wA = builder.build();
      const wB = builder.build();
      const dirtyA = createDirtyTracker(wA);
      const rngA = createSeededRng(seed);
      const rngB = createSeededRng(seed);

      for (let day = 1; day <= 5; day++) {
        wA.mutable.calendar.tick = day;
        wB.mutable.calendar.tick = day;
        executeRules(wA, FUZZ_RULES, rngA, dirtyA);
        executeRules(wB, FUZZ_RULES, rngB);
        assertWorldInvariants(wA);
      }

      // Determinism check: identical seeds produce identical final burg states
      for (const [bid, bA] of wA.mutable.burgs) {
        const bB = wB.mutable.burgs.get(bid)!;
        assert.equal(bA.food, bB.food, `seed=${seed} burg=${bid} food diverged`);
        assert.equal(bA.wealth, bB.wealth, `seed=${seed} burg=${bid} wealth diverged`);
        assert.equal(bA.unrest, bB.unrest, `seed=${seed} burg=${bid} unrest diverged`);
      }
    }
  });
});
