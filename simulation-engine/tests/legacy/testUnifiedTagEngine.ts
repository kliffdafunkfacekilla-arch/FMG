/**
 * Unified Tag-Collision Simulation & Guardrails Verification Suite (G1–G4).
 *
 * Verifies:
 *   1. G1: Inline `@exp:` TTL decay, marker refresh, aftermath conversion, `visibleTags`, and 550-tick bounded tag counts.
 *   2. G2: Startup rule linter (`validateTagMeetingRules`), consuming state transitions (marry once), and `@cd:` pair cooldowns.
 *   3. G3: Saliency anchor filter, per-(ruleId, cellId) cooldown, and hard cap of 2 proposals / cell / tick.
 *   4. G4: PostgreSQL (`flushStepDeltas` / `apply.ts`) vs In-Memory (`applyDeltasInMemory`) citizen & cell tag add/refresh/remove parity.
 *   5. Multi-scale deterministic replay (`stepTagCollisions` across citizen + global scales).
 */

import assert from "node:assert/strict";
import pool from "../../src/db/pool.js";
import { migrate } from "../../src/db/migrate.js";
import { flushStepDeltas } from "../../src/engine/deltas/index.js";
import type { Delta } from "../../src/engine/deltas/types.js";
import { applyDeltasInMemory } from "../../src/engine/macro/inMemoryDay/applyMemory.js";
import { loadWorldSnapshot } from "../../src/engine/macro/inMemoryDay/loadWorld.js";
import { projectTagCollisionsSnapshot } from "../../src/engine/macro/inMemoryDay/projectors.js";
import { loadTagCollisions } from "../../src/engine/macro/tagCollisions/load.js";
import { stepTagCollisions } from "../../src/engine/macro/tagCollisions/step.js";
import { hashSeed, mulberry32 } from "../../src/engine/rng.js";
import {
  MAX_PROPOSALS_PER_CELL_PER_TICK,
  TAG_MEETING_RULES,
  applyInlineTagDelta,
  decayTags,
  formatExpiryMarker,
  parsePairCooldowns,
  parseTagExpiries,
  resolveTagMeetings,
  validateTagMeetingRules,
  visibleTags,
  withTagLifecycle,
  type RelationKind,
  type TagEnvironment,
  type TagMeetingCandidate,
  type TagMeetingRule,
  type TagParticipant,
} from "../../src/engine/tags/tagInteractionEngine.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";

async function main() {
  console.log("=== Testing Unified Tag-Collision Engine & Guardrails (G1–G4) ===");
  await migrate(pool);

  // --------------------------------------------------------------------------
  // 1. G1: TTL Decay, Inline Marker Refresh, Aftermath & 550-Tick Stability
  // --------------------------------------------------------------------------
  {
    let raw = ["#InDebt", "#Stoic", ...withTagLifecycle(["#Brawling", "#Celebrating"], 100)];
    assert.deepEqual(visibleTags(raw), ["#InDebt", "#Stoic", "#Brawling", "#Celebrating"]);
    assert.equal(parseTagExpiries(raw).get("#Brawling"), 102);

    // Refresh #Brawling at tick 101 -> replaces @exp:#Brawling:102 with @exp:#Brawling:103 (no duplicate marker)
    raw = applyInlineTagDelta(raw, [], withTagLifecycle(["#Brawling"], 101));
    const brawlMarkers = raw.filter((t) => t.startsWith("@exp:#Brawling:"));
    assert.equal(brawlMarkers.length, 1, `Expected single refreshed @exp:#Brawling marker, got ${JSON.stringify(brawlMarkers)}`);
    assert.equal(parseTagExpiries(raw).get("#Brawling"), 103);

    // Tick 102: #Celebrating expires, #Brawling still active until 103
    const d102 = decayTags(raw, 102);
    raw = applyInlineTagDelta(raw, d102.remove, d102.add);
    assert.ok(!visibleTags(raw).includes("#Celebrating"), "#Celebrating should expire at tick 102");
    assert.ok(visibleTags(raw).includes("#Brawling"), "#Brawling refreshed to 103 should remain at 102");

    // Tick 103: #Brawling expires and converts to durable #Bruised aftermath
    const d103 = decayTags(raw, 103);
    raw = applyInlineTagDelta(raw, d103.remove, d103.add);
    assert.ok(!visibleTags(raw).includes("#Brawling"), "#Brawling should expire at tick 103");
    assert.ok(visibleTags(raw).includes("#Bruised"), "#Brawling expiry must convert into durable #Bruised aftermath");

    // Run 550 simulated ticks with periodic ephemeral bursts: durable tags survive and array stays bounded
    const rng = mulberry32(hashSeed("g1_550_ticks"));
    for (let t = 104; t <= 654; t++) {
      const dec = decayTags(raw, t);
      raw = applyInlineTagDelta(raw, dec.remove, dec.add);
      if (rng() < 0.25) {
        raw = applyInlineTagDelta(raw, [], withTagLifecycle(["#RumorCarrier", "#Drunk"], t));
      }
    }
    assert.ok(visibleTags(raw).includes("#InDebt"), "Durable #InDebt must survive 550+ ticks untouched");
    assert.ok(visibleTags(raw).includes("#Stoic"), "Legacy #Stoic must survive 550+ ticks untouched");
    assert.ok(visibleTags(raw).includes("#Bruised"), "Durable #Bruised must survive 550+ ticks untouched");
    assert.ok(raw.length <= 10, `Tag array must remain strictly bounded over 550 ticks; got length=${raw.length} (${JSON.stringify(raw)})`);
    console.log("1. G1 TTL decay, refresh semantics, aftermath conversion & 550-tick stability... PASSED");
  }

  // --------------------------------------------------------------------------
  // 2. G2: Fail-Fast Rule Linter, Consuming Transitions & Pair Cooldowns
  // --------------------------------------------------------------------------
  {
    validateTagMeetingRules(TAG_MEETING_RULES);

    const brokenMarriageRule: TagMeetingRule = {
      id: "BROKEN_LOOPING_MARRIAGE",
      name: "Broken Marriage Without Consumption",
      scale: "citizen",
      isStateTransition: true,
      actorA: { requiresAll: ["#Courting"] },
      actorB: { requiresAll: ["#Courting"] },
      baseChance: 1,
      cooldownTicks: 1,
      mutations: {
        // Intentionally missing removeTagsA: ["#Courting"]!
        addTagsA: ["#Married"],
        removeTagsB: ["#Courting"],
        addTagsB: ["#Married"],
      },
      event: { type: "TEST", tier: "MINOR", summary: () => "test" },
    };
    assert.throws(
      () => validateTagMeetingRules([brokenMarriageRule]),
      /without consuming '#Courting'/,
      "Linter must reject state transitions that fail to consume trigger tags"
    );

    const brokenCooldownRule: TagMeetingRule = {
      id: "BROKEN_ZERO_COOLDOWN",
      name: "Broken Repeatable Without Cooldown",
      scale: "citizen",
      actorA: { requiresAll: ["#Drunk"] },
      actorB: { requiresAll: ["#Drunk"] },
      baseChance: 1,
      cooldownTicks: 0,
      mutations: { addTagsA: ["#Brawling"] },
      event: { type: "TEST", tier: "MINOR", summary: () => "test" },
    };
    assert.throws(
      () => validateTagMeetingRules([brokenCooldownRule]),
      /cooldownTicks >= 1/,
      "Linter must reject repeatable rules with cooldownTicks < 1"
    );

    // Courting pair marries once and never re-marries across 10 subsequent ticks
    const relA = new Map<string, RelationKind>([["citizen:2", "friend"]]);
    const relB = new Map<string, RelationKind>([["citizen:1", "friend"]]);
    const bride: TagParticipant = { id: "citizen:1", kind: "citizen", numericId: 1, name: "Ayla", role: "Baker", rawTags: ["#Courting"], relations: relA };
    const groom: TagParticipant = { id: "citizen:2", kind: "citizen", numericId: 2, name: "Bram", role: "Miller", rawTags: ["#Courting"], relations: relB };

    let weddingsCount = 0;
    for (let tick = 10; tick < 20; tick++) {
      const env: TagEnvironment = { tick, loreDate: `Day ${tick}`, cellId: 30627, burgId: 1, burgName: "Excelsis", rawCellTags: [] };
      const res = resolveTagMeetings([{ actorA: bride, actorB: groom, scale: "citizen" }], env, () => 0.01);
      for (const o of res.outcomes) {
        if (o.ruleId === "CIT_WEDDING_CELEBRATION") {
          weddingsCount++;
          relA.set("citizen:2", "spouse");
          relB.set("citizen:1", "spouse");
        }
      }
    }
    assert.equal(weddingsCount, 1, `Expected courting pair to marry exactly once, got ${weddingsCount}`);
    assert.ok(visibleTags(bride.rawTags).includes("#Married") && !visibleTags(bride.rawTags).includes("#Courting"));

    // Pair cooldown stops repeat brawls on consecutive ticks
    const brawler1: TagParticipant = { id: "citizen:10", kind: "citizen", numericId: 10, name: "Hobb", role: "Dockworker", rawTags: ["#Vengeful"] };
    const brawler2: TagParticipant = { id: "citizen:11", kind: "citizen", numericId: 11, name: "Grim", role: "Mason", rawTags: ["#Vengeful"] };
    const rTick1 = resolveTagMeetings(
      [{ actorA: brawler1, actorB: brawler2, scale: "citizen" }],
      { tick: 50, loreDate: "Day 50", cellId: 30627, rawCellTags: [] },
      () => 0.01
    );
    assert.equal(rTick1.outcomes.length, 1);
    assert.equal(rTick1.outcomes[0]!.ruleId, "CIT_TAVERN_BARFIGHT");
    assert.ok(parsePairCooldowns(brawler1.rawTags).get("CIT_TAVERN_BARFIGHT:citizen:11")! > 50);

    // Strip #Brawling manually to verify @cd: alone blocks immediate re-brawl at tick 52
    brawler1.rawTags = applyInlineTagDelta(brawler1.rawTags, ["#Brawling"], []);
    brawler2.rawTags = applyInlineTagDelta(brawler2.rawTags, ["#Brawling"], []);
    const rTick2 = resolveTagMeetings(
      [{ actorA: brawler1, actorB: brawler2, scale: "citizen" }],
      { tick: 52, loreDate: "Day 52", cellId: 30627, rawCellTags: [] },
      () => 0.01
    );
    assert.equal(rTick2.outcomes.filter((o) => o.ruleId === "CIT_TAVERN_BARFIGHT").length, 0, "Pair cooldown must prevent repeat brawl at tick 52");
    console.log("2. G2 startup linter, consuming transitions & inline pair cooldowns... PASSED");
  }

  // --------------------------------------------------------------------------
  // 3. G3: Saliency Filter, Per-(ruleId, cellId) Cooldown & Hard Cap of 2
  // --------------------------------------------------------------------------
  {
    // Ordinary non-notable citizens in a calm town -> mutates tags, 0 Story Desk proposals
    const ordA: TagParticipant = { id: "citizen:21", kind: "citizen", numericId: 21, name: "Pip", role: "Thief", rawTags: ["#Thief"], isNotable: false, tieCount: 0 };
    const ordB: TagParticipant = { id: "citizen:22", kind: "citizen", numericId: 22, name: "Mab", role: "Merchant", rawTags: ["#Merchant"], isNotable: false, tieCount: 0 };
    const calmRes = resolveTagMeetings(
      [{ actorA: ordA, actorB: ordB, scale: "citizen" }],
      { tick: 70, loreDate: "Day 70", cellId: 1001, rawCellTags: [] },
      () => 0.01
    );
    assert.equal(calmRes.outcomes.length, 1);
    assert.equal(calmRes.proposals.length, 0, "Non-salient background collision must not flood Story Desk");

    // Busy port with 5 distinct salient rule collisions in one tick -> capped strictly at MAX_PROPOSALS_PER_CELL_PER_TICK (2)
    const busyMeetings: TagMeetingCandidate[] = [
      {
        scale: "citizen",
        actorA: { id: "citizen:300", kind: "citizen", numericId: 300, name: "Brawler A", role: "Dockworker", rawTags: ["#Vengeful"], isParagon: true },
        actorB: { id: "citizen:301", kind: "citizen", numericId: 301, name: "Brawler B", role: "Sailor", rawTags: ["#Vengeful"], isParagon: true },
      },
      {
        scale: "citizen",
        actorA: { id: "citizen:302", kind: "citizen", numericId: 302, name: "Cutpurse", role: "Thief", rawTags: ["#Thief"], isParagon: true },
        actorB: { id: "citizen:303", kind: "citizen", numericId: 303, name: "Purveyor", role: "Merchant", rawTags: ["#Merchant"], isParagon: true },
      },
      {
        scale: "citizen",
        actorA: { id: "citizen:304", kind: "citizen", numericId: 304, name: "Grifter", role: "Smuggler", rawTags: ["#Smuggler"], isParagon: true },
        actorB: { id: "citizen:305", kind: "citizen", numericId: 305, name: "Mark", role: "Farmer", rawTags: ["#Prosperous"], isParagon: true },
      },
      {
        scale: "citizen",
        actorA: { id: "citizen:306", kind: "citizen", numericId: 306, name: "Captor", role: "Cultist", rawTags: ["#Cultist"], isParagon: true },
        actorB: { id: "citizen:307", kind: "citizen", numericId: 307, name: "Hostage", role: "Scholar", rawTags: ["#Scholarly"], isParagon: true },
      },
      {
        scale: "citizen",
        actorA: { id: "citizen:308", kind: "citizen", numericId: 308, name: "Captain", role: "Watchman", rawTags: ["#Watchman"], isParagon: true },
        actorB: { id: "citizen:309", kind: "citizen", numericId: 309, name: "Fugitive", role: "Bandit", rawTags: ["#Wanted"], isParagon: true },
      },
    ];
    const busyRes = resolveTagMeetings(
      busyMeetings,
      { tick: 80, loreDate: "Day 80", cellId: 2002, burgId: 1, burgName: "Busy Port", rawCellTags: ["#TheBleed"] },
      () => 0.01
    );
    assert.equal(busyRes.outcomes.length, 5, "All 5 distinct collisions must still mutate tags and log events");
    assert.equal(busyRes.proposals.length, MAX_PROPOSALS_PER_CELL_PER_TICK, `Proposals must be capped at ${MAX_PROPOSALS_PER_CELL_PER_TICK}`);
    assert.ok(busyRes.outcomes.some((o) => o.proposalSuppressedByCap), "Overflow salient collisions must mark proposalSuppressedByCap");

    // Next tick on same cell with updatedCellRawTags -> per-(ruleId, cellId) cooldown suppresses repeat rule proposal
    const firstRuleId = busyRes.proposals[0]!.ruleId; // CIT_TAVERN_BARFIGHT
    const nextTickRes = resolveTagMeetings(
      [
        {
          scale: "citizen",
          actorA: { id: "citizen:900", kind: "citizen", numericId: 900, name: "New Brawler A", role: "Dockworker", rawTags: ["#Vengeful"], isParagon: true },
          actorB: { id: "citizen:901", kind: "citizen", numericId: 901, name: "New Brawler B", role: "Mason", rawTags: ["#Vengeful"], isParagon: true },
        },
      ],
      { tick: 81, loreDate: "Day 81", cellId: 2002, burgId: 1, burgName: "Busy Port", rawCellTags: busyRes.updatedCellRawTags },
      () => 0.01
    );
    assert.equal(
      nextTickRes.proposals.filter((p) => p.ruleId === firstRuleId).length,
      0,
      `Cell cooldown must block ${firstRuleId} from re-proposing at tick 81`
    );
    console.log("3. G3 saliency filter, per-(ruleId, cellId) cooldown & hard cap of 2... PASSED");
  }

  // --------------------------------------------------------------------------
  // 4. G4: PostgreSQL (`apply.ts`) vs In-Memory (`applyMemory.ts`) Tag Parity
  // --------------------------------------------------------------------------
  {
    const citRow = (
      await pool.query(
        `SELECT p.citizen_id, p.settlement_id, COALESCE(p.home_cell_id, 30627)::int AS cell_id
         FROM population_demographics p
         JOIN sim_burg_economy b ON b.burg_id = p.settlement_id
         WHERE p.allegiance_status = 'CIVILIAN'
           AND COALESCE(NULLIF(p.life_stage, ''), 'ADULT') = 'ADULT'
           AND COALESCE(b.pop_null, 0) + COALESCE(b.pop_attuned, 0) > 0
         ORDER BY p.settlement_id ASC, p.citizen_id ASC LIMIT 1`
      )
    ).rows[0];
    assert.ok(citRow, "Expected at least one civilian in population_demographics");
    const cid = Number(citRow.citizen_id);
    const cellId = Number(citRow.cell_id) || 30627;

    const worldSnap = await loadWorldSnapshot(pool);

    const step1Deltas: Delta[] = [
      { kind: "tags.add", target: { kind: "citizen", citizenId: cid }, tags: ["#InDebt", "#Brawling", formatExpiryMarker("#Brawling", 10)] },
      { kind: "tags.add", target: { kind: "cell", cellId }, tags: ["#BanditPlagued", "#FestivalActive", formatExpiryMarker("#FestivalActive", 10)] },
    ];
    const step2Deltas: Delta[] = [
      // Refresh #Brawling to 15 and remove #InDebt
      { kind: "tags.remove", target: { kind: "citizen", citizenId: cid }, tags: ["#InDebt"] },
      { kind: "tags.add", target: { kind: "citizen", citizenId: cid }, tags: ["#Brawling", formatExpiryMarker("#Brawling", 15), "#TradePartner"] },
      // Remove #FestivalActive on cell (must also strip @exp:#FestivalActive:10)
      { kind: "tags.remove", target: { kind: "cell", cellId }, tags: ["#FestivalActive"] },
    ];

    await flushStepDeltas(pool, "test:g4_step1", 8, step1Deltas);
    await flushStepDeltas(pool, "test:g4_step2", 9, step2Deltas);

    applyDeltasInMemory(worldSnap, step1Deltas);
    applyDeltasInMemory(worldSnap, step2Deltas);

    const dbCitTraits: string[] = (
      await pool.query(`SELECT traits FROM population_demographics WHERE citizen_id = $1`, [cid])
    ).rows[0].traits;
    const memCitTraits = [...(worldSnap.mutable.citizens.get(cid)?.traits || [])];

    assert.deepEqual(
      [...dbCitTraits].sort(),
      [...memCitTraits].sort(),
      `Postgres vs In-Memory citizen traits diverged:\n  DB:  ${JSON.stringify(dbCitTraits)}\n  Mem: ${JSON.stringify(memCitTraits)}`
    );
    assert.ok(!dbCitTraits.includes("#InDebt"), "Removed #InDebt must be absent");
    assert.ok(dbCitTraits.includes(formatExpiryMarker("#Brawling", 15)), "Refreshed @exp:#Brawling:15 must be present");
    assert.ok(!dbCitTraits.includes(formatExpiryMarker("#Brawling", 10)), "Superseded @exp:#Brawling:10 must be stripped");

    const dbCellTags: string[] = (
      await pool.query(`SELECT tags FROM sim_cell_tags WHERE cell_id = $1 AND z_layer = 0`, [cellId])
    ).rows[0]?.tags || [];
    const memCellTags = Array.from(worldSnap.mutable.cellTags.get(cellId) || []);
    assert.deepEqual(
      [...dbCellTags].sort(),
      [...memCellTags].sort(),
      `Postgres vs In-Memory cell tags diverged:\n  DB:  ${JSON.stringify(dbCellTags)}\n  Mem: ${JSON.stringify(memCellTags)}`
    );
    assert.ok(!dbCellTags.some((t) => t.includes("FestivalActive")), "Removed cell tag and its @exp: marker must both be stripped");

    // Verify loadTagCollisions(pool) and projectTagCollisionsSnapshot(worldSnap) produce identical step outputs!
    const pgSnap = await loadTagCollisions(pool, 12, "Day 12", "The Halo", false);
    const memProjSnap = projectTagCollisionsSnapshot(worldSnap, 12, "Day 12");
    const pgOut = stepTagCollisions(pgSnap, { random: mulberry32(hashSeed("parity:12")) });
    const memOut = stepTagCollisions(memProjSnap, { random: mulberry32(hashSeed("parity:12")) });
    assert.deepEqual(pgOut.deltas, memOut.deltas, "SQL-loaded vs In-Memory-projected stepTagCollisions deltas must match identically");
    console.log("4. G4 PostgreSQL vs In-Memory delta & snapshot projection parity... PASSED");
  }

  console.log("\nALL UNIFIED TAG-COLLISION ENGINE & GUARDRAIL TESTS PASSED");
}

isolateTest()
  .then((done) => main().then(done, async (e: unknown) => { await done(); throw e; }))
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("UNIFIED TAG ENGINE TEST FAILED:", err);
    process.exit(1);
  });
