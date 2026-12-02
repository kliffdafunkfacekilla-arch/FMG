import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CANON_POWERS, CANON_SPECIES, isCanonPower, isCanonSpecies, isValidNamespaceTag } from "../../src/engine/canon/types.js";
import { createDirtyTracker, reduce } from "../../src/engine/core/reduce.js";
import { createSeededRng, executeRules, MACRO_SIM_RULES, type NamedSimRule } from "../../src/engine/core/rules.js";
import { assertWorldInvariants } from "../helpers/invariants.js";
import { TestWorld } from "../helpers/worldBuilder.js";

describe("Core Kernel & Canon Types (Unit)", () => {
  it("CANON_POWERS has 12 powers and CANON_SPECIES rejects humans", () => {
    assert.equal(CANON_POWERS.length, 12);
    assert.ok(isCanonPower("Ratio"));
    assert.ok(!isCanonPower("MadeUpPower"));
    assert.ok(CANON_SPECIES.length > 50);
    assert.ok(isCanonSpecies("Wolf-Kin"));
    assert.ok(!isCanonSpecies("Human"));
  });

  it("isValidNamespaceTag validates static, dynamic, and internal markers", () => {
    assert.ok(isValidNamespaceTag("#Famine"));
    assert.ok(isValidNamespaceTag("#Grudge:player_1"));
    assert.ok(isValidNamespaceTag("@exp:#Brawling:10"));
    assert.ok(!isValidNamespaceTag("unprefixed"));
    assert.ok(!isValidNamespaceTag("#lowercase"));
  });

  it("reduce() mutates WorldState and records exact DirtyTracker keys", () => {
    const world = new TestWorld()
      .withCell(10)
      .withBurg(1, 10, { food: 100, wealth: 200, unrest: 10 })
      .withCitizen(5, 1, 10)
      .build();
    const dirty = createDirtyTracker(world);

    reduce(
      world,
      [
        { kind: "burg.adjust", burgId: 1, food: -30, unrest: 15 },
        { kind: "cell.adjust", cellId: 10, ecoPlants: -5 },
        { kind: "tags.add", target: { kind: "citizen", citizenId: 5 }, tags: ["#Brawling"] },
        { kind: "tags.add", target: { kind: "cell", cellId: 10 }, tags: ["#BarrenHarvest"] },
      ],
      dirty
    );

    assert.equal(world.mutable.burgs.get(1)!.food, 70);
    assert.equal(world.mutable.burgs.get(1)!.unrest, 25);
    assert.ok(dirty.burgs.has(1));
    assert.ok(dirty.cells.has(10));
    assert.ok(dirty.citizens.has(5));
    assert.ok(dirty.cellTags.has(10));
    assertWorldInvariants(world);
  });

  it("executeRules() runs ordered SimRules deterministically", () => {
    const rules: NamedSimRule[] = [
      {
        id: "consume",
        run: (s) => {
          const b = s.mutable.burgs.get(1)!;
          return [{ kind: "burg.adjust", burgId: 1, food: -Math.min(b.food, 25) }];
        },
      },
      {
        id: "unrest_if_low",
        run: (s, rng) => {
          const b = s.mutable.burgs.get(1)!;
          return b.food < 100 ? [{ kind: "burg.adjust", burgId: 1, unrest: Math.round(rng() * 10) }] : [];
        },
      },
    ];

    const w1 = new TestWorld().withCell(1).withBurg(1, 1, { food: 110, unrest: 5 }).build();
    const w2 = new TestWorld().withCell(1).withBurg(1, 1, { food: 110, unrest: 5 }).build();

    executeRules(w1, rules, createSeededRng(42));
    executeRules(w2, rules, createSeededRng(42));

    assert.equal(w1.mutable.burgs.get(1)!.food, 85);
    assert.equal(w1.mutable.burgs.get(1)!.unrest, w2.mutable.burgs.get(1)!.unrest);
    assertWorldInvariants(w1);
  });

  it("MACRO_SIM_RULES executes all 7 promoted macro rules purely in memory", () => {
    const world = new TestWorld()
      .withCell(1)
      .withBurg(1, 1, { food: 400, wealth: 600, unrest: 20 })
      .withCitizen(1, 1, 1)
      .withCitizen(2, 1, 1, { traits: ["#Courting"] })
      .withCitizen(3, 1, 1, { traits: ["#Courting"] })
      .build();

    assert.equal(MACRO_SIM_RULES.length, 7);
    const out = executeRules(world, MACRO_SIM_RULES, createSeededRng(77));
    assert.ok(Object.keys(out.stepDeltas).length === 7);
    assertWorldInvariants(world);
  });
});
