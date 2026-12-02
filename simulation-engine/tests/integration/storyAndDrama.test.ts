import { ensureTestWorldReady } from "../helpers/dbHarness.js";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { before, describe, it } from "node:test";
import { Client } from "pg";
import pool from "../../src/db/pool.js";
import { migrate } from "../../src/db/migrate.js";
import { isolateTest, ensureFixtureLayer } from "../../src/scripts/testIsolation.js";
import { worldFingerprint } from "../../src/scripts/tickFingerprint.js";
import {
  ensureThreadTable,
  createThread,
  validateActorIds,
  getOpenThreads,
  advanceThreadClocks,
  evaluateThreadState,
  resolveThreadNaturally,
  npcIsActor,
  type SimThread,
} from "../../src/engine/threads/threadEngine.js";
import { evaluateSectorReactions, type SectorContext } from "../../src/engine/rpg/narrativeReactionEngine.js";
import type { Entity } from "../../src/engine/rpg/narrativeTagEngine.js";
import { resolveThreadByParty } from "../../src/engine/questChainEngine.js";
import { seedNarrativeTags, loadNarrativeFacts, type NarrativeFacts } from "../../src/engine/rpg/narrativeSeeds.js";
import { openWorldEventThreads } from "../../src/engine/threads/worldThreads.js";
import { createManagedArc, advanceArcForThread } from "../../src/engine/threads/storyArcs.js";
import {
  synthesizeProceduralStoryArc,
  buildDirectorInputPayload,
  type DirectorInputPayload,
} from "../../src/engine/rpg/directorBridge.js";
import { BLEED_TAG } from "../../src/engine/agents/backgroundDirector.js";
import { getEntityByRef, ensureEntity } from "../../src/engine/entities/registry.js";
import { buildStoryContext, estimateTokens, renderStoryContext } from "../../src/engine/story/context.js";
import {
  STORYLINE_CAPS,
  checkStoryEscalations,
  createStoryline,
  decideProposal,
  listDeskProposals,
  sweepStaleStorylines,
  ORPHAN_ARC_GRACE_TICKS,
} from "../../src/engine/story/storylines.js";
import { applyMapOverlays, loadTileOverlays } from "../../src/engine/micro/overlays.js";
import { flushStepDeltas, validateDeltas } from "../../src/engine/deltas/index.js";
import {
  listActionsForStoryline,
  listRecentActionsForParty,
  listStandingForParty,
  recordAction,
} from "../../src/engine/story/actions.js";
import { resolveStorylineFromActions } from "../../src/engine/story/resolve.js";
import { MAX_PREVIEW_OPTIONS, previewStoryOptions } from "../../src/engine/story/preview.js";
import { promoteFromCohort } from "../../src/engine/lod/promote.js";
import { computeStoryHealthMetrics } from "../../src/engine/story/metrics.js";
import { STORY_REOPEN_COOLDOWN_TICKS } from "../../src/engine/threads/storyCooldowns.js";
import { runAutonomousDramaAgent } from "../../src/engine/agents/autonomousDramaAgent.js";
import { runChroniclerAgent } from "../../src/engine/agents/chroniclerAgent.js";
import { BrutalGameMaster } from "../../src/engine/rpg/BrutalGM.js";
import { applyBrutalInjury } from "../../src/engine/injuryEngine.js";
import {
  ensureParagonMotivesPopulated,
  deriveParagonMotives,
  ensureCitizenMotivesPopulated,
  deriveCitizenMotives,
} from "../../src/engine/rpg/paragonMotives.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

describe("Story, Threads & Autonomous Drama (Integration)", { concurrency: 1 }, () => {
  before(() => ensureTestWorldReady());

  describe("testThreadActors", () => {
    it("validates sim_threads schema and rejects hallucinated actor IDs", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);

        const colRes = await pool.query(`
          SELECT column_name
          FROM information_schema.columns
          WHERE table_name = 'sim_threads'
        `);
        const columns = colRes.rows.map((r: any) => r.column_name);
        const requiredCols = [
          "id", "question", "stakes", "actor_ids", "cell_id", "rx", "ry",
          "clock", "clock_max", "state", "origin", "created_tick", "resolved_tick", "resolution",
        ];
        for (const col of requiredCols) {
          assert.ok(columns.includes(col), `Missing required column '${col}' in sim_threads!`);
        }

        const agentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgent = agentRes.rows[0];
        assert.ok(realAgent, "No agent found in sim_agents to test valid actor ID!");

        const validCheck = await validateActorIds(pool, [String(realAgent.id)]);
        assert.ok(validCheck.valid && validCheck.invalidIds.length === 0, `Real agent ID ${realAgent.id} failed validation!`);

        const fakeId = "invented_fake_actor_999999";
        const invalidCheck = await validateActorIds(pool, [fakeId]);
        assert.ok(!invalidCheck.valid && invalidCheck.invalidIds.includes(fakeId), `Validation failed to reject fake actor ID ${fakeId}!`);

        const testThread = await createThread(pool, {
          question: "Will the grain tax trigger an open dock strike?",
          stakes: "Dockworkers refuse to load granary barges, driving local unrest above 40.",
          actor_ids: [String(realAgent.id)],
          cell_id: 30627,
          rx: 50,
          ry: 50,
          clock: 0,
          clock_max: 6,
          origin: "reaction",
          created_tick: 3095,
        });

        assert.ok(
          testThread.id && testThread.state === "open" && testThread.clock === 0,
          `Thread creation returned unexpected payload: ${JSON.stringify(testThread)}`
        );

        let caughtError = false;
        try {
          await createThread(pool, {
            question: "Will the ghost conspirator strike?",
            stakes: "Fictional chaos.",
            actor_ids: ["hallucinated_actor_xyz"],
            cell_id: 30627,
            rx: 50,
            ry: 50,
            created_tick: 3095,
          });
        } catch (err: any) {
          caughtError = true;
          assert.ok(
            err.message.includes("Unknown/invented actor IDs"),
            `Error message did not identify invented actor ID: ${err.message}`
          );
        }
        assert.ok(caughtError, "createThread permitted thread creation with hallucinated actor ID!");

        const allThreads = await pool.query(`SELECT id, actor_ids FROM sim_threads`);
        for (const t of allThreads.rows) {
          const checkRes = await validateActorIds(pool, t.actor_ids);
          assert.ok(checkRes.valid, `Thread ID ${t.id} has invalid actors in DB: ${checkRes.invalidIds.join(", ")}`);
        }

        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [testThread.id]);
      } finally {
        await done();
      }
    });
  });

  describe("testThreadReactions", () => {
    it("opens threads only on reaction rules and emits zero threads in a stable economy", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);
        await pool.query(`DELETE FROM sim_threads WHERE origin = 'reaction'`);

        const stableEntities: Entity[] = [
          {
            id: "citizen_01",
            name: "Taran the Miller",
            type: "NPC",
            role: "Miller",
            tags: ["civilian", "miller", "peaceful"],
            coords: { x: 10, y: 10 },
          },
          {
            id: "prop_grain_mill",
            name: "Windmill Wheel",
            type: "PROP",
            tags: ["mill", "wood", "operational"],
            coords: { x: 12, y: 12 },
          },
        ];

        const stableContext: SectorContext = {
          cellId: 30627,
          burgId: 81,
          burgName: "Excelsis Citadel",
          unrest: 0,
          food: 5000,
          wealth: 2000,
          tick: 100,
          rx: 50,
          ry: 50,
        };

        const stableResult = evaluateSectorReactions(stableEntities, ["#StableEconomy"], stableContext);
        assert.equal(
          stableResult.rulesTriggered.length,
          0,
          `Stable economy triggered unexpected rules: ${stableResult.rulesTriggered.join(", ")}`
        );
        assert.equal(
          stableResult.threadsToOpen.length,
          0,
          `Stable economy produced ${stableResult.threadsToOpen.length} threads! Expected 0.`
        );

        const realAgentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgentId = String(realAgentRes.rows[0]?.id || "real_agent_1");

        const seditiousEntities: Entity[] = [
          {
            id: realAgentId,
            name: "Doran Iron-Bender",
            type: "NPC",
            role: "Blacksmith",
            tags: ["artisan", "#RebelInformant", "craftsman"],
            coords: { x: 20, y: 20 },
          },
          {
            id: "prop_forge_01",
            name: "Artisan Smithy Forge",
            type: "PROP",
            tags: ["forge", "anvil", "workstation"],
            coords: { x: 22, y: 22 },
          },
        ];

        const martialLawContext: SectorContext = {
          cellId: 30627,
          burgId: 81,
          burgName: "Excelsis Citadel",
          unrest: 45,
          food: 800,
          wealth: 500,
          tick: 101,
          rx: 50,
          ry: 50,
        };

        const reactionResult = evaluateSectorReactions(
          seditiousEntities,
          ["#MartialLaw", "#ResourceScarcity"],
          martialLawContext
        );

        assert.ok(
          reactionResult.rulesTriggered.includes("sedition_garrison_raid"),
          `Expected 'sedition_garrison_raid' to trigger! Got: ${reactionResult.rulesTriggered.join(", ")}`
        );
        assert.equal(
          reactionResult.threadsToOpen.length,
          1,
          `Expected exactly 1 thread to open, got ${reactionResult.threadsToOpen.length}`
        );

        const threadCand = reactionResult.threadsToOpen[0]!;
        assert.ok(
          threadCand.question.includes("ignite an open riot"),
          `Unexpected question formulation: ${threadCand.question}`
        );
        assert.ok(
          threadCand.actor_ids.includes(realAgentId),
          `Thread candidate missing actor ID ${realAgentId}: ${threadCand.actor_ids.join(", ")}`
        );

        const persistedThread = await createThread(pool, {
          question: threadCand.question,
          stakes: threadCand.stakes,
          actor_ids: threadCand.actor_ids,
          cell_id: threadCand.cell_id,
          rx: threadCand.rx,
          ry: threadCand.ry,
          clock_max: threadCand.clock_max,
          origin: threadCand.origin,
          created_tick: 101,
        });

        assert.ok(
          persistedThread.id && persistedThread.state === "open" && persistedThread.clock === 0,
          `Thread failed to persist properly: ${JSON.stringify(persistedThread)}`
        );

        const openInCell = await getOpenThreads(pool, 30627);
        assert.ok(
          openInCell.some((t) => t.id === persistedThread.id),
          `Persisted thread ID ${persistedThread.id} not found in getOpenThreads!`
        );

        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [persistedThread.id]);
      } finally {
        await done();
      }
    });
  });

  describe("testThreadClocks", () => {
    it("advances, escalates, and resolves thread clocks with world deltas", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);

        const realAgentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgent = realAgentRes.rows[0];
        assert.ok(realAgent, "No real agent found for test!");
        const realAgentId = String(realAgent.id);

        await ensureFixtureLayer(30627, 50, 50);
        const layerRowRes = await pool.query(
          `SELECT cell_id, rx, ry, npcs FROM sim_sector_layers WHERE cell_id = 30627 AND rx = 50 AND ry = 50 AND z_layer = 0`
        );
        assert.ok(layerRowRes.rows.length > 0, "No sector layer found in sim_sector_layers!");
        const targetCellId = Number(layerRowRes.rows[0].cell_id);
        const targetRx = Number(layerRowRes.rows[0].rx);
        const targetRy = Number(layerRowRes.rows[0].ry);

        let burgRes = await pool.query(
          `SELECT burg_id, cell_id, unrest, wealth FROM sim_burg_economy WHERE cell_id = $1 LIMIT 1`,
          [targetCellId]
        );
        if (burgRes.rows.length === 0) {
          const anyBurg = await pool.query(`SELECT burg_id FROM sim_burg_economy LIMIT 1`);
          await pool.query(`UPDATE sim_burg_economy SET cell_id = $1 WHERE burg_id = $2`, [
            targetCellId,
            anyBurg.rows[0].burg_id,
          ]);
          burgRes = await pool.query(
            `SELECT burg_id, cell_id, unrest, wealth FROM sim_burg_economy WHERE burg_id = $1`,
            [anyBurg.rows[0].burg_id]
          );
        }
        const realBurg = burgRes.rows[0];
        const targetBurgId = Number(realBurg.burg_id);
        await pool.query(`UPDATE sim_burg_economy SET unrest = 30, wealth = 1000 WHERE burg_id = $1`, [targetBurgId]);
        const initialUnrest = 30;
        const initialWealth = 1000;

        const npcs = Array.isArray(layerRowRes.rows[0].npcs) ? layerRowRes.rows[0].npcs : [];
        if (!npcs.some((n: any) => String(n.id) === realAgentId)) {
          npcs.push({
            id: realAgentId,
            name: realAgent.name,
            role: "TestActor",
            tags: ["civilian"],
          });
          await pool.query(
            `UPDATE sim_sector_layers SET npcs = $1 WHERE cell_id = $2 AND rx = $3 AND ry = $4 AND z_layer = 0`,
            [JSON.stringify(npcs), targetCellId, targetRx, targetRy]
          );
        }

        const testThread = await createThread(pool, {
          question: "Will the grain tax trigger an open dock strike?",
          stakes: "Dockworkers refuse to load granary barges, driving unrest and sabotaging trade.",
          actor_ids: [realAgentId],
          cell_id: targetCellId,
          rx: targetRx,
          ry: targetRy,
          clock: 0,
          clock_max: 3,
          origin: "reaction",
          created_tick: 500,
          rule_id: "test_dock_strike",
          on_expire: {
            unrestDelta: 22,
            wealthDelta: -350,
            actorTagsAdd: ["#DockStrikeFailed", "#UnionBlacklisted"],
            narrativeSummary: "Dock strike was brutally crushed by harbor mercenaries; trade collapsed and fury spread.",
          },
        });

        await advanceThreadClocks(pool, 501);
        const tick1Res = await pool.query(`SELECT clock, state FROM sim_threads WHERE id = $1`, [testThread.id]);
        assert.ok(
          tick1Res.rows[0]?.clock === 1 && tick1Res.rows[0]?.state === "open",
          `Expected clock=1, state=open; got: ${JSON.stringify(tick1Res.rows[0])}`
        );

        await advanceThreadClocks(pool, 502);
        const tick2Res = await pool.query(`SELECT clock, state FROM sim_threads WHERE id = $1`, [testThread.id]);
        assert.ok(
          tick2Res.rows[0]?.clock === 2 && tick2Res.rows[0]?.state === "escalated",
          `Expected clock=2, state=escalated; got: ${JSON.stringify(tick2Res.rows[0])}`
        );

        await advanceThreadClocks(pool, 503);
        const tick3Res = await pool.query(
          `SELECT clock, state, resolved_tick, resolution FROM sim_threads WHERE id = $1`,
          [testThread.id]
        );
        const resolved = tick3Res.rows[0];
        assert.ok(
          resolved?.state === "resolved" && resolved?.resolved_tick === 503 && resolved?.resolution,
          `Expected state=resolved, resolved_tick=503; got: ${JSON.stringify(resolved)}`
        );

        const burgAfterRes = await pool.query(
          `SELECT unrest, wealth FROM sim_burg_economy WHERE burg_id = $1 LIMIT 1`,
          [targetBurgId]
        );
        const burgAfter = burgAfterRes.rows[0];
        assert.ok(burgAfter, "Burg not found after resolution!");
        const unrestDelta = Number(burgAfter.unrest) - initialUnrest;
        const wealthDelta = initialWealth - Number(burgAfter.wealth);
        assert.equal(unrestDelta, 22, `Expected specific unrest delta of +22; actual delta: ${unrestDelta}`);
        assert.equal(wealthDelta, 350, `Expected specific wealth delta of -350; actual delta: ${wealthDelta}`);

        const layerAfterRes = await pool.query(
          `SELECT npcs FROM sim_sector_layers WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0`,
          [targetCellId, targetRx, targetRy]
        );
        const layerNpcs = Array.isArray(layerAfterRes.rows[0]?.npcs) ? layerAfterRes.rows[0].npcs : [];
        const testActor = layerNpcs.find((n: any) => String(n.id) === realAgentId);
        assert.ok(
          testActor?.tags?.includes("#DockStrikeFailed"),
          `Actor ${realAgentId} missing consequence tag #DockStrikeFailed! Tags: ${testActor?.tags}`
        );

        const eventRes = await pool.query(
          `SELECT id, type, message FROM sim_events WHERE type = 'THREAD_RESOLVED' ORDER BY id DESC LIMIT 1`
        );
        assert.ok(
          eventRes.rows[0]?.message.includes("Dock strike was brutally crushed") ||
            eventRes.rows[0]?.message.includes(testThread.stakes),
          `sim_events missing thread resolution stakes or narrative summary! Message: ${eventRes.rows[0]?.message}`
        );

        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [testThread.id]);
      } finally {
        await done();
      }
    });
  });

  describe("testQuestChainResolution", () => {
    it("resolves active thread by party action and applies on_resolved_by_party deltas", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);

        const realAgentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgent = realAgentRes.rows[0];
        assert.ok(realAgent, "No real agent found for test!");
        const realAgentId = String(realAgent.id);

        await ensureFixtureLayer(30627, 50, 50);
        const layerRowRes = await pool.query(
          `SELECT cell_id, rx, ry, npcs, props FROM sim_sector_layers WHERE cell_id = 30627 AND rx = 50 AND ry = 50 AND z_layer = 0`
        );
        assert.ok(layerRowRes.rows.length > 0, "No sector layer found in sim_sector_layers!");
        const targetCellId = Number(layerRowRes.rows[0].cell_id);
        const targetRx = Number(layerRowRes.rows[0].rx);
        const targetRy = Number(layerRowRes.rows[0].ry);

        let burgRes = await pool.query(
          `SELECT burg_id, cell_id, unrest, wealth, raw_materials FROM sim_burg_economy WHERE cell_id = $1 LIMIT 1`,
          [targetCellId]
        );
        if (burgRes.rows.length === 0) {
          const anyBurg = await pool.query(`SELECT burg_id FROM sim_burg_economy LIMIT 1`);
          await pool.query(`UPDATE sim_burg_economy SET cell_id = $1 WHERE burg_id = $2`, [
            targetCellId,
            anyBurg.rows[0].burg_id,
          ]);
          burgRes = await pool.query(
            `SELECT burg_id, cell_id, unrest, wealth, raw_materials FROM sim_burg_economy WHERE burg_id = $1`,
            [anyBurg.rows[0].burg_id]
          );
        }
        const realBurg = burgRes.rows[0];
        const targetBurgId = Number(realBurg.burg_id);
        const initialUnrest = Number(realBurg.unrest);
        const initialWealth = Number(realBurg.wealth);
        const initialRawMaterials = Number(realBurg.raw_materials || 0);

        let npcs = Array.isArray(layerRowRes.rows[0].npcs) ? layerRowRes.rows[0].npcs : [];
        npcs = npcs.filter((n: any) => String(n.id) !== realAgentId);
        npcs.push({
          id: realAgentId,
          name: realAgent.name,
          role: "Blacksmith",
          disposition: 0,
          tags: ["civilian", "#InCustody", "#Imprisoned"],
        });

        let props = Array.isArray(layerRowRes.rows[0].props) ? layerRowRes.rows[0].props : [];
        props = props.filter((p: any) => !p.name?.toLowerCase().includes("forge"));
        props.push({
          id: "prop_smithy_forge_test",
          name: "Heavy Iron Forge",
          tags: ["forge", "#SmithyClosed", "#BoardedDoor"],
        });

        await pool.query(
          `UPDATE sim_sector_layers SET npcs = $1, props = $2 WHERE cell_id = $3 AND rx = $4 AND ry = $5 AND z_layer = 0`,
          [JSON.stringify(npcs), JSON.stringify(props), targetCellId, targetRx, targetRy]
        );

        const activeThread = await createThread(pool, {
          question: "Will the crackdown on the artisan ignite open riots against the garrison?",
          stakes: "The artisan will face execution and the forge will be demolished unless intervened.",
          actor_ids: [realAgentId],
          cell_id: targetCellId,
          rx: targetRx,
          ry: targetRy,
          clock: 1,
          clock_max: 4,
          origin: "reaction",
          created_tick: 504,
          rule_id: "sedition_garrison_raid",
          on_expire: {
            unrestDelta: 25,
            wealthDelta: -300,
            narrativeSummary: "Artisan executed by garrison.",
          },
          on_resolved_by_party: {
            unrestDelta: -15,
            wealthDelta: 150,
            rawMaterialsDelta: 100,
            actorTagsAdd: ["#RebelAlly", "#VindicatedArtisan"],
            actorTagsRemove: ["#InCustody", "#Imprisoned"],
            actorDispositionDelta: 3,
            propTagsAdd: ["#SmithyOperational"],
            propTagsRemove: ["#SmithyClosed", "#BoardedDoor"],
            propNameMatch: "forge",
            narrativeSummary: "Party uncovered exonerating ledgers, liberating the artisan and reigniting the forge!",
          },
        });

        await resolveThreadByParty(pool, {
          threadId: activeThread.id,
          playerOutcome: "SUCCESS",
          resolutionNarrative: "The party dismantled the garrison extortions, freeing the artisan and securing local trade.",
          currentTick: 505,
        });

        const threadCheck = await pool.query(`SELECT state, resolved_tick, resolution FROM sim_threads WHERE id = $1`, [
          activeThread.id,
        ]);
        const resolvedRow = threadCheck.rows[0];
        assert.ok(
          resolvedRow.state === "resolved" && resolvedRow.resolved_tick === 505,
          `Expected state=resolved, resolved_tick=505; got: ${JSON.stringify(resolvedRow)}`
        );

        const burgAfterRes = await pool.query(
          `SELECT unrest, wealth, raw_materials FROM sim_burg_economy WHERE burg_id = $1`,
          [targetBurgId]
        );
        const burgAfter = burgAfterRes.rows[0];
        const actualUnrestDelta = Number(burgAfter.unrest) - initialUnrest;
        const actualWealthDelta = Number(burgAfter.wealth) - initialWealth;
        const actualRawMaterialsDelta = Number(burgAfter.raw_materials || 0) - initialRawMaterials;

        assert.ok(
          actualUnrestDelta === -15 || (initialUnrest < 15 && Number(burgAfter.unrest) === 0),
          `Expected unrest delta of -15; actual delta: ${actualUnrestDelta}`
        );
        assert.equal(actualWealthDelta, 150, `Expected wealth delta of +150; actual delta: ${actualWealthDelta}`);
        assert.equal(
          actualRawMaterialsDelta,
          100,
          `Expected raw_materials delta of +100; actual delta: ${actualRawMaterialsDelta}`
        );

        const layerAfterRes = await pool.query(
          `SELECT npcs, props FROM sim_sector_layers WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0`,
          [targetCellId, targetRx, targetRy]
        );
        const afterNpcs = layerAfterRes.rows[0].npcs || [];
        const targetNpc = afterNpcs.find((n: any) => String(n.id) === realAgentId);
        assert.ok(targetNpc, "Target NPC not found after mutation!");
        assert.ok(
          targetNpc.tags.includes("#RebelAlly") && targetNpc.tags.includes("#VindicatedArtisan"),
          `Target NPC missing added tags: ${JSON.stringify(targetNpc.tags)}`
        );
        assert.ok(
          !targetNpc.tags.includes("#InCustody") && !targetNpc.tags.includes("#Imprisoned"),
          `Target NPC still carries captive tags: ${JSON.stringify(targetNpc.tags)}`
        );
        assert.equal(targetNpc.disposition, 3, `Expected disposition=3, got: ${targetNpc.disposition}`);

        const afterProps = layerAfterRes.rows[0].props || [];
        const forgeProp = afterProps.find((p: any) => p.name?.toLowerCase().includes("forge"));
        assert.ok(
          forgeProp?.tags.includes("#SmithyOperational") && !forgeProp?.tags.includes("#SmithyClosed"),
          `Forge prop tags invalid: ${JSON.stringify(forgeProp?.tags)}`
        );

        const eventRes = await pool.query(
          `SELECT type, message, tier FROM sim_events WHERE type = 'PARTY_RESOLVED_THREAD' ORDER BY id DESC LIMIT 1`
        );
        assert.ok(
          eventRes.rows[0] && eventRes.rows[0].message.includes("HEROIC INTERVENTION"),
          `Event not logged properly: ${JSON.stringify(eventRes.rows[0])}`
        );

        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [activeThread.id]);
      } finally {
        await done();
      }
    });
  });

  describe("testSystemicOutcomes", () => {
    it("derives DEATH, FREEDOM, and FLIGHT systemic ripples from physical entity state", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);

        const realAgentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgentId = String(realAgentRes.rows[0].id);

        const targetCellId = 30627;
        const targetRx = 50;
        const targetRy = 50;
        const targetBurgId = 1;

        await pool.query(`DELETE FROM sim_threads WHERE cell_id = $1`, [targetCellId]);
        await ensureFixtureLayer(targetCellId, targetRx, targetRy);

        await pool.query(
          `INSERT INTO sim_burg_economy (burg_id, cell_id, name, unrest, wealth, food, raw_materials, crime_rate)
           VALUES ($1, $2, 'Excelsis Citadel', 40, 1000, 1000, 500, 20)
           ON CONFLICT (burg_id) DO UPDATE
           SET cell_id = $2, unrest = 40, wealth = 1000, food = 1000, raw_materials = 500, crime_rate = 20`,
          [targetBurgId, targetCellId]
        );

        // Case 1: DEATH
        const npcsSlain = [
          {
            id: realAgentId,
            name: "Doran Iron-Bender",
            role: "Blacksmith",
            alive: false,
            hp: 0,
            tags: ["civilian", "artisan", "#Dead", "#Slain"],
          },
        ];
        const propsSlain = [
          {
            id: "prop_forge_01",
            name: "Artisan Smithy Forge",
            tags: ["forge", "#SmithyClosed", "#BoardedDoor"],
          },
        ];
        await pool.query(
          `UPDATE sim_sector_layers SET npcs = $1, props = $2 WHERE cell_id = $3 AND rx = $4 AND ry = $5 AND z_layer = 0`,
          [JSON.stringify(npcsSlain), JSON.stringify(propsSlain), targetCellId, targetRx, targetRy]
        );

        const threadDeath = await createThread(pool, {
          question: "Will Doran Iron-Bender face execution?",
          stakes: "The town metalworker will be lost, shutting down the forge.",
          actor_ids: [realAgentId],
          cell_id: targetCellId,
          rx: targetRx,
          ry: targetRy,
          clock: 1,
          clock_max: 4,
          origin: "reaction",
          created_tick: 700,
        });

        const deathEval = evaluateThreadState(threadDeath, npcsSlain, propsSlain);
        assert.ok(
          deathEval.isResolved && deathEval.outcomeType === "DEATH",
          `Expected outcomeType DEATH, got: ${JSON.stringify(deathEval)}`
        );

        await resolveThreadNaturally(pool, threadDeath, deathEval, 701);

        const burgDeathRes = await pool.query(
          `SELECT unrest, food, raw_materials FROM sim_burg_economy WHERE burg_id = $1`,
          [targetBurgId]
        );
        const burgDeath = burgDeathRes.rows[0];
        assert.ok(Number(burgDeath.unrest) >= 50, `Expected unrest to surge due to artisan death; got: ${burgDeath.unrest}`);
        assert.ok(
          Number(burgDeath.raw_materials) < 500,
          `Expected raw_materials to drop due to broken forge; got: ${burgDeath.raw_materials}`
        );

        const layerDeathRes = await pool.query(
          `SELECT features FROM sim_sector_layers WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0`,
          [targetCellId, targetRx, targetRy]
        );
        const envTagsDeath = layerDeathRes.rows[0]?.features?.environmental_tags || [];
        assert.ok(
          envTagsDeath.includes("#BrokenTools") && envTagsDeath.includes("#SupplyDrought"),
          `Expected absence ripple tags #BrokenTools and #SupplyDrought; got: ${JSON.stringify(envTagsDeath)}`
        );
        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [threadDeath.id]);

        // Case 2: FREEDOM
        await pool.query(
          `UPDATE sim_burg_economy SET unrest = 40, wealth = 1000, food = 1000, raw_materials = 500 WHERE burg_id = $1`,
          [targetBurgId]
        );
        const npcsFree = [
          {
            id: realAgentId,
            name: "Doran Iron-Bender",
            role: "Blacksmith",
            alive: true,
            disposition: 3,
            tags: ["civilian", "artisan", "#RebelAlly", "#VindicatedArtisan"],
          },
        ];
        const propsFree = [
          {
            id: "prop_forge_01",
            name: "Artisan Smithy Forge",
            tags: ["forge", "#SmithyOperational"],
          },
        ];
        await pool.query(
          `UPDATE sim_sector_layers SET npcs = $1, props = $2 WHERE cell_id = $3 AND rx = $4 AND ry = $5 AND z_layer = 0`,
          [JSON.stringify(npcsFree), JSON.stringify(propsFree), targetCellId, targetRx, targetRy]
        );

        const threadFree = await createThread(pool, {
          question: "Will Doran Iron-Bender face execution?",
          stakes: "The town metalworker will be lost, shutting down the forge.",
          actor_ids: [realAgentId],
          cell_id: targetCellId,
          rx: targetRx,
          ry: targetRy,
          clock: 1,
          clock_max: 4,
          origin: "reaction",
          created_tick: 702,
        });

        const freeEval = evaluateThreadState(threadFree, npcsFree, propsFree);
        assert.ok(
          freeEval.isResolved && freeEval.outcomeType === "FREEDOM",
          `Expected outcomeType FREEDOM, got: ${JSON.stringify(freeEval)}`
        );

        await resolveThreadNaturally(pool, threadFree, freeEval, 703);

        const burgFreeRes = await pool.query(
          `SELECT unrest, wealth, raw_materials FROM sim_burg_economy WHERE burg_id = $1`,
          [targetBurgId]
        );
        const burgFree = burgFreeRes.rows[0];
        assert.ok(Number(burgFree.unrest) <= 30, `Expected unrest to decrease due to artisan liberation; got: ${burgFree.unrest}`);
        assert.ok(
          Number(burgFree.raw_materials) > 500,
          `Expected raw_materials to increase due to operational forge; got: ${burgFree.raw_materials}`
        );

        const layerFreeRes = await pool.query(
          `SELECT features, props FROM sim_sector_layers WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0`,
          [targetCellId, targetRx, targetRy]
        );
        const envTagsFree = layerFreeRes.rows[0]?.features?.environmental_tags || [];
        assert.ok(
          !envTagsFree.includes("#SupplyDrought"),
          `Expected #SupplyDrought to be cleared after liberation; got: ${JSON.stringify(envTagsFree)}`
        );
        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [threadFree.id]);

        // Case 3: FLIGHT
        const npcsFled = [
          {
            id: realAgentId,
            name: "Doran Iron-Bender",
            role: "Blacksmith",
            alive: true,
            tags: ["civilian", "artisan", "#Fugitive", "#InHiding"],
          },
        ];
        const propsEmpty = [
          {
            id: "prop_forge_01",
            name: "Artisan Smithy Forge",
            tags: ["forge", "#SmithyClosed"],
          },
        ];

        const threadFled = await createThread(pool, {
          question: "Will Doran Iron-Bender face execution?",
          stakes: "The town metalworker will be lost, shutting down the forge.",
          actor_ids: [realAgentId],
          cell_id: targetCellId,
          rx: targetRx,
          ry: targetRy,
          clock: 1,
          clock_max: 4,
          origin: "reaction",
          created_tick: 704,
        });

        const fledEval = evaluateThreadState(threadFled, npcsFled, propsEmpty);
        assert.ok(
          fledEval.isResolved && fledEval.outcomeType === "FLIGHT",
          `Expected outcomeType FLIGHT, got: ${JSON.stringify(fledEval)}`
        );

        await resolveThreadNaturally(pool, threadFled, fledEval, 705);
        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [threadFled.id]);
      } finally {
        await done();
      }
    });
  });

  describe("testStoryPipeline", () => {
    it("verifies narrative seeds, typed actor IDs, world threads, managed arcs, procedural director, and cult rite", async () => {
      const done = await isolateTest();
      try {
        const tickRes = await pool.query(`SELECT tick FROM sim_calendar ORDER BY id DESC LIMIT 1`);
        const tick = Number(tickRes.rows[0]?.tick) || 1;

        // 1. Narrative seeds tag NPCs from simulation facts
        {
          const facts: NarrativeFacts = {
            burgId: 7,
            unrest: 55,
            paragons: new Map([
              [11, { corruption: 72, outlaw: false }],
              [12, { corruption: 5, outlaw: false }],
              [13, { corruption: 10, outlaw: true }],
            ]),
            cultistCitizens: new Set([501]),
            lairs: [{ id: 3, heat: 80, type: "VICE_AND_PROTECTION_ARM", name: "The Silk-Sovereign Syndicate", residents: ["npc_outlaw_3_1"] }],
            recentEventTypes: new Set(),
            chaosIntensity: 0.7,
          };
          const npcs: any[] = [
            { id: "npc_paragon_11", name: "Mayor A", tags: [] },
            { id: "npc_paragon_12", name: "Mayor B", tags: [] },
            { id: "npc_paragon_13", name: "Boss C", tags: [] },
            { id: "npc_ward_501", name: "Quiet Neighbour", tags: [] },
            { id: "npc_ward_502", name: "Ada", role: "Merchant", tags: [] },
            { id: "npc_ward_503", name: "Bram", role: "Blacksmith", tags: [] },
            { id: "npc_ward_504", name: "Cel", role: "Weaver", tags: ["spark:sensitive"] },
            { id: "npc_outlaw_3_1", name: "Enforcer", tags: [] },
          ];
          seedNarrativeTags(npcs, facts);
          const tags = (id: string) => npcs.find((n) => n.id === id).tags as string[];
          check(tags("npc_paragon_11").includes("#CorruptOfficial"), "corrupt paragon not tagged");
          check(!tags("npc_paragon_12").includes("#CorruptOfficial"), "honest paragon tagged corrupt");
          check(tags("npc_paragon_13").includes("#BountyTarget"), "outlaw paragon not a bounty target");
          check(tags("npc_ward_501").includes("#CultistInfiltrator"), "cultist citizen not tagged");
          check(tags("npc_ward_502").includes("#ExtortionVictim"), "merchant under a protection racket not tagged");
          check(npcs.some((n) => n.tags.includes("#RebelInformant")), "no craftsperson marked as informant under high unrest");
          check(tags("npc_ward_504").includes("#NightmareAfflicted"), "chaos-sensitive citizen not afflicted");
          check(
            tags("npc_outlaw_3_1").includes("#SyndicatePresence") && tags("npc_outlaw_3_1").includes("#BountyTarget"),
            "hot lair operative not tagged"
          );
        }

        // 2. Facts load for a real burg
        const burgRes = await pool.query(
          `SELECT b.burg_id, b.cell_id, b.name, b.food, p.id AS paragon_id, p.name AS paragon_name
           FROM sim_burg_economy b JOIN sim_paragons p ON p.burg_id = b.burg_id AND p.outlaw_id IS NULL
           WHERE p.title !~* '(commander|marshal|warden|captain|sheriff|constable|watch)'
             AND NOT EXISTS (SELECT 1 FROM sim_threads t WHERE t.cell_id = b.cell_id AND t.state IN ('open','escalated'))
           ORDER BY b.burg_id LIMIT 1`
        );
        const burg = burgRes.rows[0];
        check(burg, "no burg with a civic paragon found");
        const facts = await loadNarrativeFacts(pool, Number(burg.cell_id));
        check(facts.burgId === Number(burg.burg_id), "burg not resolved from cell");
        check(facts.paragons.has(Number(burg.paragon_id)), "burg's paragon not loaded");

        // 3. Typed actor ids validate only real records and match their NPCs
        check((await validateActorIds(pool, [`paragon:${burg.paragon_id}`])).valid, "real paragon rejected");
        check(!(await validateActorIds(pool, ["paragon:999999999"])).valid, "invented paragon accepted");
        check(npcIsActor({ id: `npc_paragon_${burg.paragon_id}` }, [`paragon:${burg.paragon_id}`]), "paragon NPC not matched to paragon:<id>");
        check(
          npcIsActor({ id: "npc_ward_42" }, ["citizen:42"]) && !npcIsActor({ id: "npc_ward_42" }, ["paragon:42"]),
          "citizen/paragon ids confused"
        );

        // 4. A famine event opens a world thread with a real actor, once
        const testTick = tick + 100000;
        await pool.query(
          `INSERT INTO sim_events (tick, burg_id, type, message, tier, lore_date) VALUES ($1, $2, 'BURG_FAMINE', 'test famine', 'MAJOR', 'test')`,
          [testTick, burg.burg_id]
        );
        for (let i = 0; i < 8; i++) {
          const opened = await openWorldEventThreads(pool, testTick);
          check(opened <= 2, `opened ${opened} threads in one tick (limit is 2)`);
          if ((await getOpenThreads(pool, Number(burg.cell_id))).some((t) => t.rule_id === "WORLD_FAMINE")) break;
        }
        const threads = await getOpenThreads(pool, Number(burg.cell_id));
        const famine = threads.find((t) => t.rule_id === "WORLD_FAMINE");
        check(famine, "no famine thread in the burg's cell");
        check(famine.actor_ids[0] === `paragon:${burg.paragon_id}`, `actor ${famine.actor_ids[0]} is not the civic paragon`);
        const worldThreadId = famine.id;
        await openWorldEventThreads(pool, testTick);
        const again = (await getOpenThreads(pool, Number(burg.cell_id))).filter((t) => t.rule_id === "WORLD_FAMINE");
        check(again.length === 1, `duplicate famine threads: ${again.length}`);

        // 5. A party resolving a world thread with no map applies its declared outcome
        {
          const before = await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burg.burg_id]);
          await resolveThreadByParty(pool, { threadId: worldThreadId, playerOutcome: "SUCCESS", currentTick: tick });
          const after = await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burg.burg_id]);
          const state = await pool.query(`SELECT state FROM sim_threads WHERE id = $1`, [worldThreadId]);
          check(state.rows[0].state === "resolved", "thread not resolved");
          check(
            Number(after.rows[0].food) - Number(before.rows[0].food) === 400,
            `food changed by ${Number(after.rows[0].food) - Number(before.rows[0].food)}, declared +400`
          );
        }

        // 6. Managed arc: beat 1 opens a thread, party success opens beat 2, expiry fails it
        {
          const layer = await pool.query(
            `SELECT cell_id, rx, ry, npcs FROM sim_sector_layers WHERE z_layer = 0 AND jsonb_array_length(npcs) > 0 LIMIT 1`
          );
          check(layer.rows[0], "no cached surface map with NPCs to host an arc");
          const { cell_id, rx, ry } = layer.rows[0];
          const focus = String(layer.rows[0].npcs[0].id);
          const { arc, threadId } = await createManagedArc(pool, {
            cellId: cell_id,
            rx,
            ry,
            arcKey: "test_arc",
            incitingIncident: "A test crisis.",
            source: "procedural",
            focusNpcId: focus,
            beats: [
              { phase: 1, objective: "Find the first clue" },
              { phase: 2, objective: "Confront the culprit" },
            ],
          });
          check(threadId, "no thread opened for beat 1");
          const t1 = await pool.query(`SELECT question, actor_ids, origin FROM sim_threads WHERE id = $1`, [threadId]);
          check(t1.rows[0].origin === "arc" && t1.rows[0].actor_ids[0] === focus, "beat thread has the wrong origin or actor");
          check(/^Will the party find the first clue\?$/.test(t1.rows[0].question), `question reads "${t1.rows[0].question}"`);

          const progress = await advanceArcForThread(pool, threadId!, "party");
          check(progress && progress.phase === 2 && progress.nextThreadId, "arc did not advance to beat 2");
          const failed = await advanceArcForThread(pool, progress.nextThreadId!, "expired");
          check(failed?.state === "failed", "expired beat did not fail the arc");
          const row = await pool.query(`SELECT state, active_phase, thread_ids FROM sim_story_arcs WHERE id = $1`, [arc.id]);
          check(row.rows[0].state === "failed" && row.rows[0].thread_ids.length === 2, "arc row not updated");
        }

        // 7. Procedural director picks an arc that fits the situation
        {
          const base = (econ: string[], faction: string[], npcs: any[]): DirectorInputPayload => ({
            simulation_state: {
              cell_id: 1,
              sector_coords: { rx: 1, ry: 1 },
              economic_indicators: { active_tags: econ, grain_reserve_percentage: 50, local_inflation_index: 1 },
              faction_dynamics: { active_tags: faction, controlling_faction: "The Crown", garrison_strength: "LOW", unrest_index: 10 },
            },
            player_profile_context: { legal_name: "the party", backstory_hooks: [], inventory_notable: [] },
            available_sector_assets: {
              eligible_npcs: npcs,
              eligible_props: [{ id: "p1", type: "Crate", lx: 1, ly: 1, tags: ["container"] }],
            },
          });
          const smith = { id: "n1", name: "Bram", role: "Blacksmith", tags: [] };
          const cultist = { id: "n2", name: "Quiet One", role: "Weaver", tags: ["#CultistInfiltrator"] };
          const crackdown = synthesizeProceduralStoryArc(base(["#StableEconomy"], ["#MartialLaw"], [smith]));
          check(/arc_(crackdown|courier)_/.test(crackdown.story_arc_framework.arc_id), `martial law produced ${crackdown.story_arc_framework.arc_id}`);
          const cult = synthesizeProceduralStoryArc(base(["#StableEconomy"], [], [cultist]));
          check(/arc_(cult|courier)_/.test(cult.story_arc_framework.arc_id), `cultist produced ${cult.story_arc_framework.arc_id}`);
          check(crackdown.source === "procedural", "source not recorded");
          check(!/Patrick/.test(JSON.stringify(crackdown)), "a hard-coded person still appears in arcs");
          const grain = synthesizeProceduralStoryArc(base(["#Famine"], [], [{ id: "n3", name: "Mira", role: "Miller", tags: [] }]));
          check(
            /arc_(grain|courier)_/.test(grain.story_arc_framework.arc_id) && grain.story_arc_framework.beats.length >= 2,
            "famine arc wrong or too short"
          );
        }

        // 8. Cult rite fires under the canon Bleed tag
        {
          const entities: any[] = [{ id: "c1", type: "NPC", name: "Veiled One", tags: ["#CultistInfiltrator"], pos: [10, 10] }];
          const result = evaluateSectorReactions(entities, [BLEED_TAG], {
            burgId: 1,
            cellId: 1,
            unrest: 0,
            food: 5000,
            wealth: 0,
            tick,
            rx: 1,
            ry: 1,
          } as any);
          check(result.rulesTriggered.includes("cult_blood_moon_ritual"), `rules fired: ${result.rulesTriggered.join(", ") || "none"}`);
        }
      } finally {
        await done();
      }
    });
  });

  describe("testStoryContext", () => {
    it("builds ranked token-budgeted StoryContext packs and trims low-priority sections", async () => {
      const done = await isolateTest();
      try {
        const nearRes = await pool.query(
          `SELECT burg_id, cell_id, name
           FROM sim_burg_economy
           WHERE cell_id <> 30627
           ORDER BY cell_dist2(cell_id, 30627) ASC, burg_id ASC
           LIMIT 1`
        );
        const neighborBurg = nearRes.rows[0];
        assert.ok(neighborBurg, "Need a neighboring burg near Excelsis");
        const neighborCellId = Number(neighborBurg.cell_id);

        const paragonRes = await pool.query(`SELECT id, name FROM sim_paragons ORDER BY id ASC LIMIT 1`);
        assert.ok(paragonRes.rows[0], "Need a real paragon actor");
        const actorRef = `paragon:${paragonRes.rows[0].id}`;

        const createdThread = await createThread(pool, {
          question: `Will ${neighborBurg.name}'s grain convoy clear the highway before curfew?`,
          stakes: "A stalled convoy leaves both burgs short on winter grain.",
          actor_ids: [actorRef],
          cell_id: neighborCellId,
          rx: 50,
          ry: 50,
          clock_max: 6,
          origin: "world",
          rule_id: "TEST_NEIGHBOR_THREAD",
          created_tick: 1,
        });
        const threadId = createdThread.id;

        const facRes = await pool.query(`SELECT id FROM sim_factions ORDER BY id ASC LIMIT 2`);
        assert.equal(facRes.rows.length, 2, "Need at least 2 factions");
        await pool.query(
          `DELETE FROM sim_diplomacy WHERE (faction_a_id = $1 AND faction_b_id = $2) OR (faction_a_id = $2 AND faction_b_id = $1)`,
          [facRes.rows[0].id, facRes.rows[1].id]
        );
        await pool.query(
          `INSERT INTO sim_diplomacy (faction_a_id, faction_b_id, status, tension) VALUES ($1, $2, 'WAR', 95)`,
          [facRes.rows[0].id, facRes.rows[1].id]
        );

        const pcRes = await pool.query(`SELECT id, name FROM sim_player_character ORDER BY id ASC LIMIT 1`);
        assert.ok(pcRes.rows[0], "Need at least 1 real player character");
        const playerId = Number(pcRes.rows[0].id);

        const markerMem = "Uncovered smuggler tally ledger beneath Excelsis quay";
        await pool.query(
          `INSERT INTO sim_gm_memories (player_id, timestamp, summary, tags) VALUES ($1, $2, $3, '["INSPECT","quay","success"]'::jsonb)`,
          [playerId, Date.now(), markerMem]
        );

        const ctx = await buildStoryContext(
          pool,
          { cellId: 30627, rx: 50, ry: 50, z: 0 },
          { playerId },
          { tokenBudget: 3000 }
        );

        assert.equal(ctx.focus.tile.cellId, 30627);
        assert.ok(ctx.focus.entities.length > 0, "Focus entities must populate on Excelsis");
        assert.ok(ctx.focus.entities.some((e) => Boolean(e.want && e.want.length > 5)), "Focus NPC must carry a grounded want");
        assert.ok(ctx.region.burgs.some((b) => b.cellId === neighborCellId), "Neighboring burg must appear in region");
        assert.ok(ctx.region.openStorylines.some((t) => t.id === threadId), "Neighboring open thread must appear in region");
        assert.ok(ctx.world.wars.length > 0, "Seeded war must appear in world");
        assert.ok(ctx.party.characters.length > 0, "Player character must appear in party");
        assert.ok(ctx.party.gmMemories.some((m) => m.includes(markerMem)), "Recent GM memory must appear in party");
        assert.ok(ctx.meta.tokenEstimate <= 3000, `Token estimate ${ctx.meta.tokenEstimate} exceeds 3000`);

        for (const e of ctx.focus.entities) {
          const row = await getEntityByRef(pool, e.ref);
          assert.ok(row, `Focus entity ${e.ref} missing from entities registry`);
        }
        for (const c of ctx.party.characters) {
          const row = await getEntityByRef(pool, c.ref);
          assert.ok(row, `Party character ${c.ref} missing from entities registry`);
        }

        const rendered = renderStoryContext(ctx);
        assert.ok(
          rendered.includes("[FOCUS]") &&
            rendered.includes("[PARTY]") &&
            rendered.includes("[REGION]") &&
            rendered.includes("[WORLD]")
        );
        assert.ok(rendered.includes(`[thread:${threadId}]`), "Rendered prompt text must cite thread ID");
        assert.ok(!rendered.includes('{"'), "Rendered StoryContext must use labelled lines, not raw JSON dumps");
        assert.equal(estimateTokens(rendered), ctx.meta.tokenEstimate);

        const tight = await buildStoryContext(
          pool,
          { cellId: 30627, rx: 50, ry: 50, z: 0 },
          { playerId: 1 },
          { tokenBudget: 350 }
        );
        assert.ok(tight.meta.tokenEstimate <= 350, `Tight token estimate ${tight.meta.tokenEstimate} exceeded 350`);
        assert.ok(tight.meta.dropped.length > 0, "Tight budget must record dropped items in meta.dropped");
        assert.equal(tight.focus.tile.cellId, 30627, "Focus tile must survive budget trimming");

        const dirPayload = await buildDirectorInputPayload(30627);
        assert.equal(dirPayload.simulation_state.sector_coords.rx, 50);
        assert.equal(dirPayload.simulation_state.sector_coords.ry, 50);
        assert.ok(dirPayload.storyContext && dirPayload.renderedContext);
      } finally {
        await done();
      }
    });
  });

  describe("testStorylines", () => {
    it("enforces unified storylines schema, Story Desk proposals, cooldowns, escalation, and caps", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const layerRes = await pool.query(
          `SELECT l.cell_id, l.rx, l.ry, l.props, l.npcs
           FROM sim_sector_layers l
           JOIN sim_burg_economy b ON b.cell_id = l.cell_id
           WHERE l.z_layer = 0 AND jsonb_array_length(l.npcs) > 0
           ORDER BY l.cell_id ASC
           LIMIT 1`
        );
        assert.ok(layerRes.rows.length > 0, "Expected at least one cached burg surface layer");
        const { cell_id: cellId, rx, ry, props: rawProps } = layerRes.rows[0];

        const actorRes = await pool.query(
          `SELECT p.id, p.name, b.cell_id
           FROM sim_paragons p
           JOIN sim_burg_economy b ON b.burg_id = p.burg_id
           WHERE p.burg_id = (SELECT burg_id FROM sim_burg_economy WHERE cell_id = $1 LIMIT 1)
             AND p.outlaw_id IS NULL
           ORDER BY p.id ASC
           LIMIT 1`,
          [cellId]
        );
        assert.ok(actorRes.rows.length > 0, "Expected at least one paragon actor in focus cell");
        const actorRef = `paragon:${actorRes.rows[0].id}`;

        const tickRes = await pool.query(`SELECT COALESCE(MAX(tick), 1) AS t FROM sim_calendar`);
        const tick = Number(tickRes.rows[0]?.t || 1);

        // 1. Unified schema + sim_threads compatibility view
        const viaCreate = await createThread(pool, {
          question: "Will the grain ledger surface before nightfall?",
          stakes: "Missing shipments leave the garrison unpaid.",
          actor_ids: [actorRef],
          cell_id: cellId,
          rx,
          ry,
          clock_max: 5,
          created_tick: tick,
          rule_id: "TEST_VIEW_COMPAT",
        });
        const viewRow = await pool.query(`SELECT id, state FROM sim_threads WHERE id = $1`, [viaCreate.id]);
        assert.equal(viewRow.rows[0]?.state, "open", "sim_threads view should expose newly opened thread");
        const openThreads = await getOpenThreads(pool, cellId);
        assert.ok(openThreads.some((t) => t.id === viaCreate.id), "getOpenThreads missing newly created thread");
        await pool.query(`DELETE FROM sim_threads WHERE id = $1`, [viaCreate.id]);
        const deletedCheck = await pool.query(`SELECT 1 FROM storylines WHERE id = $1`, [viaCreate.id]);
        assert.equal(deletedCheck.rows.length, 0, "INSTEAD OF DELETE trigger on sim_threads should delete from storylines");

        // 2. Story Desk returns grounded proposals with sources & why
        await pool.query(`DELETE FROM storylines WHERE cell_id = $1`, [cellId]);
        const desk = await listDeskProposals(pool, { cellId, rx, ry, z: 0, tick });
        assert.ok(desk.proposals.length >= 2, `Expected >= 2 grounded desk proposals, got ${desk.proposals.length}`);
        for (const p of desk.proposals) {
          assert.ok(p.actor_ids.length > 0, `Proposal #${p.id} missing grounded actor_ids`);
          assert.ok(p.facts.length > 0, `Proposal #${p.id} missing cited facts`);
          assert.ok(p.why && p.why.length > 5, `Proposal #${p.id} missing why rationale`);
        }

        // 3. Accepting a proposal opens it and places a clue overlay + rumor
        const acceptTarget = desk.proposals[0]!;
        const accepted = await decideProposal(pool, acceptTarget.id, { decision: "accept", tick });
        assert.equal(accepted.storyline.state, "open");
        assert.ok(accepted.hooksPlaced.overlayCount >= 1, "Accepting proposal must place overlay delta");
        assert.equal(accepted.hooksPlaced.eventLogged, true, "Accepting proposal must log rumor via event.log delta");

        const tileOverlays = await loadTileOverlays(pool, cellId, rx, ry, 0);
        const mapPropsWithHooks = applyMapOverlays(Array.isArray(rawProps) ? rawProps : [], tileOverlays);
        const clueProp = mapPropsWithHooks.find((p: any) => String(p.id) === `prop_story_clue_${acceptTarget.id}`);
        assert.ok(clueProp, `Placed story hook prop prop_story_clue_${acceptTarget.id} should be discoverable on the battle map`);

        // 4. Rejecting a proposal puts its actor on cooldown and blocks immediate re-proposal
        const rejectTarget = desk.proposals[1]!;
        const rejected = await decideProposal(pool, rejectTarget.id, { decision: "reject", tick });
        assert.equal(rejected.storyline.state, "rejected");
        assert.equal(rejected.storyline.cooldown_until_tick, tick + STORYLINE_CAPS.actorRejectionCooldownTicks);

        const blockedDuringCooldown = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [cellId],
          cell_id: cellId,
          rx,
          ry,
          question: "Repeated rejected crisis?",
          stakes: "Should be suppressed during actor cooldown.",
          actor_ids: rejectTarget.actor_ids,
          source: "drama",
          rule_id: "REPEATED_AFTER_REJECT",
          why: "Testing cooldown guard",
          facts: [{ kind: "entity", id: rejectTarget.actor_ids[0]!, summary: "Cooldown test" }],
          createdTick: tick + 1,
          state: "proposed",
        });
        assert.equal(blockedDuringCooldown, null, "Rejected actor must stay suppressed during cooldown window");

        // 5. Expired thread with living actor escalates to exactly ONE parent arc
        const otherParagonRes = await pool.query(
          `SELECT ref FROM entities WHERE kind = 'person' AND alive = true AND ref LIKE 'paragon:%' ORDER BY id DESC LIMIT 1`
        );
        assert.ok(otherParagonRes.rows.length > 0, "Expected a living paragon in entities registry for escalation test");
        const escalActor = String(otherParagonRes.rows[0].ref);
        await pool.query(`DELETE FROM storylines WHERE cell_id = $1`, [cellId]);

        const expiredThread = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [cellId],
          cell_id: cellId,
          rx,
          ry,
          question: "Will the levee breach before dawn?",
          stakes: "Unchecked storm pressure threatens the lower wards.",
          actor_ids: [escalActor],
          source: "world",
          rule_id: "TEST_EXPIRED_ESCALATION",
          why: "Expired thread escalation test",
          facts: [{ kind: "entity", id: escalActor, summary: "Living principal" }],
          createdTick: tick - 5,
          state: "open",
        });
        assert.ok(expiredThread, "Expected expired test thread to be created");
        await pool.query(`UPDATE storylines SET state = 'expired', resolved_tick = $1 WHERE id = $2`, [tick, expiredThread.id]);

        const esc1 = await checkStoryEscalations(pool, tick);
        assert.equal(esc1.parentArcsCreated, 1, "Expired thread with living actor must create 1 parent arc");
        const childAfter = await pool.query(`SELECT parent_id FROM storylines WHERE id = $1`, [expiredThread.id]);
        const parentArcId = Number(childAfter.rows[0]?.parent_id || 0);
        assert.ok(parentArcId > 0, "Expired child thread must link to parent arc via parent_id");
        const parentRow = await pool.query(`SELECT scale, scope_cells, state FROM storylines WHERE id = $1`, [parentArcId]);
        assert.equal(parentRow.rows[0]?.scale, "arc");
        assert.equal(parentRow.rows[0]?.state, "open");
        assert.ok(parentRow.rows[0]?.scope_cells.length >= 1, "Parent arc should carry regional scope_cells");

        const esc2 = await checkStoryEscalations(pool, tick);
        assert.equal(esc2.parentArcsCreated, 0, "Re-running checkStoryEscalations must not duplicate parent arc");

        // 6. Scale caps enforce maxOpenPerRegionPerScale.thread
        await pool.query(`DELETE FROM storylines WHERE cell_id = $1`, [cellId]);
        let createdCount = 0;
        for (let i = 1; i <= 4; i++) {
          const r = await createStoryline(pool, {
            scale: "thread",
            scope_cells: [cellId],
            cell_id: cellId,
            rx,
            ry,
            question: `Cap test thread #${i}?`,
            stakes: `Testing open cap slot #${i}.`,
            actor_ids: [escalActor],
            source: "reaction",
            rule_id: `CAP_TEST_${i}`,
            why: "Cap verification",
            facts: [{ kind: "entity", id: escalActor, summary: "Cap actor" }],
            createdTick: tick,
            state: "open",
          });
          if (r) createdCount++;
        }
        assert.equal(
          createdCount,
          STORYLINE_CAPS.maxOpenPerRegionPerScale.thread,
          `Expected open thread cap=${STORYLINE_CAPS.maxOpenPerRegionPerScale.thread}, got ${createdCount}`
        );
      } finally {
        await done();
      }
    });
  });

  describe("testActionsAndStanding", () => {
    it("validates standing deltas, diverges diplomatic vs violent resolutions, and previews without DB leakage", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const tickRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS t FROM sim_calendar`);
        const tick = Number(tickRes.rows[0]?.t || 1);

        const playerRes = await pool.query(`SELECT id, name FROM sim_player_character ORDER BY id ASC LIMIT 1`);
        const playerId = playerRes.rows[0] ? Number(playerRes.rows[0].id) : 1;
        const partyRef = `player:${playerId}`;
        await ensureEntity(pool, partyRef, {
          name: playerRes.rows[0]?.name || "Adventurer",
          kind: "person",
          lod: "micro",
          createdTick: tick,
        });

        const targetRes = await pool.query(
          `SELECT b.burg_id, b.name AS burg_name, b.cell_id, b.unrest, b.wealth, c.faction_id,
                  p.id AS paragon_id, p.name AS paragon_name,
                  (SELECT d.citizen_id FROM population_demographics d
                   WHERE d.settlement_id = b.burg_id AND d.life_stage = 'ADULT' AND d.allegiance_status = 'CIVILIAN'
                   ORDER BY d.citizen_id ASC LIMIT 1) AS citizen_id,
                  (SELECT d.name FROM population_demographics d
                   WHERE d.settlement_id = b.burg_id AND d.life_stage = 'ADULT' AND d.allegiance_status = 'CIVILIAN'
                   ORDER BY d.citizen_id ASC LIMIT 1) AS citizen_name
           FROM sim_burg_economy b
           JOIN sim_cells c ON c.id = b.cell_id
           JOIN sim_paragons p ON p.burg_id = b.burg_id AND p.outlaw_id IS NULL
           WHERE c.faction_id IS NOT NULL AND c.faction_id > 0
           ORDER BY b.burg_id ASC, p.id ASC
           LIMIT 1`
        );
        assert.ok(targetRes.rows.length > 0, "Expected burg with faction and paragon");
        const target = targetRes.rows[0];
        const cellId = Number(target.cell_id);
        const burgId = Number(target.burg_id);
        const factionId = Number(target.faction_id);
        const paragonRef = `paragon:${target.paragon_id}`;
        let witnessCitizenId = target.citizen_id ? Number(target.citizen_id) : 0;
        let witnessCitizenName = target.citizen_name ? String(target.citizen_name) : "";
        if (!witnessCitizenId) {
          const prom = await promoteFromCohort(
            pool,
            burgId,
            { ageBand: "ADULT", allegiance: "CIVILIAN" },
            `action_witness:${burgId}`,
            tick
          );
          assert.ok(prom, "Expected promotable adult witness in burg");
          witnessCitizenId = prom.citizenId;
          witnessCitizenName = prom.name;
        }
        const witnessRef = `citizen:${witnessCitizenId}`;

        await ensureEntity(pool, paragonRef, {
          name: String(target.paragon_name),
          kind: "person",
          lod: "micro",
          cellId,
          createdTick: tick,
        });
        await ensureEntity(pool, witnessRef, {
          name: witnessCitizenName,
          kind: "person",
          lod: "micro",
          cellId,
          createdTick: tick,
        });

        await pool.query(`UPDATE sim_burg_economy SET unrest = 30, wealth = 5000 WHERE burg_id = $1`, [burgId]);
        await pool.query(`DELETE FROM storylines WHERE cell_id = $1`, [cellId]);

        // 1. Validate standing.adjust deltas (Rule 7) & accumulation/clamping
        const valCheck = await validateDeltas(
          [
            { kind: "standing.adjust", subjectRef: `faction:${factionId}`, partyRef, delta: 15, reason: "Valid faction test", tick },
            { kind: "standing.adjust", subjectRef: "faction:99999999", partyRef, delta: 10, reason: "Invented faction", tick },
            { kind: "standing.adjust", subjectRef: "paragon:99999999", partyRef, delta: 10, reason: "Invented entity", tick },
          ],
          pool
        );
        assert.equal(valCheck.ok.length, 1, "Expected valid faction standing delta to pass");
        assert.equal(valCheck.rejected.length, 2, "Expected invented faction & entity standing deltas to be rejected (Rule 7)");

        await flushStepDeltas(
          pool,
          "test_standing",
          tick,
          [
            { kind: "standing.adjust", subjectRef: `faction:${factionId}`, partyRef, delta: 85, reason: "Saved convoy", tick },
            { kind: "standing.adjust", subjectRef: `faction:${factionId}`, partyRef, delta: 40, reason: "Pushed past cap", tick },
          ],
          0
        );
        const stAfter = await listStandingForParty(pool, [partyRef]);
        const facRow = stAfter.find((s) => s.subject_ref === `faction:${factionId}`);
        assert.ok(facRow && facRow.value === 100 && facRow.reasons.length === 2, "Expected standing clamped to 100 with both reasons recorded");
        await pool.query(`DELETE FROM standing WHERE party_ref = $1`, [partyRef]);

        // 2. Fixture storyline: compare diplomatic vs violent resolution from the SAME initial state
        const fixture = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [cellId],
          cell_id: cellId,
          rx: 50,
          ry: 50,
          question: `Will ${target.paragon_name} surrender the contraband tax ledger?`,
          stakes: `Tension over the tax ledger threatens markets in ${target.burg_name}.`,
          actor_ids: [paragonRef, witnessRef],
          source: "drama",
          rule_id: "FIXTURE_PHASE11_RESOLUTION",
          why: "Phase 11 fixture comparison",
          facts: [{ kind: "entity", id: paragonRef, summary: String(target.paragon_name) }],
          createdTick: tick,
          state: "open",
        });
        assert.ok(fixture, "Failed to create fixture storyline");

        // Branch A: Diplomatic resolution
        await pool.query("SAVEPOINT branch_diplomatic");
        await recordAction(pool, {
          tick,
          minute: 120,
          actorRef: partyRef,
          verb: "persuade",
          targetRef: paragonRef,
          location: { cellId, rx: 50, ry: 50, z: 0 },
          method: "charm",
          result: "success:margin=4",
          storylineId: fixture.id,
          witnesses: [witnessRef],
        });
        const dipActs = await listActionsForStoryline(pool, fixture.id);
        assert.equal(dipActs.length, 1, "Expected recorded action linked to storyline");

        const dipOutcome = await resolveStorylineFromActions(pool, { storylineId: fixture.id, partyRef, tick });
        assert.equal(dipOutcome.resolved, true);
        assert.equal(dipOutcome.mode, "diplomatic");
        assert.equal(dipOutcome.followUpId, null);

        const dipBurg = (await pool.query(`SELECT unrest, wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        const dipStanding = await listStandingForParty(pool, [partyRef]);
        const dipFactionVal = dipStanding.find((s) => s.subject_ref === `faction:${factionId}`)?.value ?? 0;
        const dipWitnessVal = dipStanding.find((s) => s.subject_ref === witnessRef)?.value ?? 0;
        await pool.query("ROLLBACK TO SAVEPOINT branch_diplomatic");

        // Branch B: Violent resolution
        await pool.query("SAVEPOINT branch_violent");
        await recordAction(pool, {
          tick,
          minute: 120,
          actorRef: partyRef,
          verb: "attack",
          targetRef: paragonRef,
          location: { cellId, rx: 50, ry: 50, z: 0 },
          method: "might",
          result: "success:margin=6",
          storylineId: fixture.id,
          witnesses: [witnessRef],
        });
        const vioOutcome = await resolveStorylineFromActions(pool, { storylineId: fixture.id, partyRef, tick });
        assert.equal(vioOutcome.resolved, true);
        assert.equal(vioOutcome.mode, "violent");
        assert.ok(vioOutcome.followUpId && vioOutcome.followUpId > 0, "Violent resolution with witnesses should create follow-up reprisal proposal");

        const vioBurg = (await pool.query(`SELECT unrest, wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        const vioStanding = await listStandingForParty(pool, [partyRef]);
        const vioFactionVal = vioStanding.find((s) => s.subject_ref === `faction:${factionId}`)?.value ?? 0;
        const vioWitnessVal = vioStanding.find((s) => s.subject_ref === witnessRef)?.value ?? 0;
        const witnessTraitsRes = await pool.query(`SELECT traits FROM population_demographics WHERE citizen_id = $1`, [
          witnessCitizenId,
        ]);
        const witnessTraits = Array.isArray(witnessTraitsRes.rows[0]?.traits) ? witnessTraitsRes.rows[0].traits : [];
        assert.ok(
          witnessTraits.includes(`#Grudge:player_${playerId}`),
          `Expected #Grudge:player_${playerId} tag on citizen witness, got ${JSON.stringify(witnessTraits)}`
        );

        assert.ok(Number(dipBurg.unrest) < 30 && Number(vioBurg.unrest) > 30, "Diplomatic lowers unrest; violent raises unrest");
        assert.ok(Number(dipBurg.wealth) > 5000 && Number(vioBurg.wealth) < 5000, "Diplomatic grows wealth; violent lowers wealth");
        assert.ok(dipFactionVal > 0 && vioFactionVal < 0, "Faction standing must diverge between diplomacy and violence");
        assert.ok(dipWitnessVal > 0 && vioWitnessVal < 0, "Witness standing must diverge between diplomacy and violence");

        // 3. Action ledger & standing flow into buildStoryContext & renderStoryContext
        const recentActs = await listRecentActionsForParty(pool, [partyRef], 5);
        assert.ok(recentActs.length >= 1, "listRecentActionsForParty must return logged actions");
        const ctx = await buildStoryContext(pool, { cellId, rx: 50, ry: 50, z: 0 }, { playerId }, { tokenBudget: 4000 });
        assert.ok(ctx.party.recentActions.length >= 1, "StoryContext must include party recentActions");
        assert.ok(ctx.party.standing.length >= 1, "StoryContext must include party standing");
        const rendered = renderStoryContext(ctx);
        assert.ok(rendered.includes("Action (tick"), "Rendered StoryContext missing action line");
        assert.ok(rendered.includes("Standing ["), "Rendered StoryContext missing standing line");
        await pool.query("ROLLBACK TO SAVEPOINT branch_violent");

        // 4. "What-if" Previews: deterministic diffs & zero database mutations
        const startTick = Number((await pool.query(`SELECT COALESCE(MAX(tick), 0)::int AS t FROM sim_calendar`)).rows[0].t);
        const baseCit = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0)::int AS m FROM population_demographics`)).rows[0].m);
        const baseAg = Number((await pool.query(`SELECT COALESCE(MAX(id), 0)::int AS m FROM sim_agents`)).rows[0].m);
        const fpBefore = await worldFingerprint(startTick, baseCit, baseAg);

        const previewRes = await previewStoryOptions({
          days: 2,
          resolutionOptions: [
            { label: "Diplomatic", action: "resolve_diplomatic", storylineId: fixture.id, partyRef },
            { label: "Violent", action: "resolve_violent", storylineId: fixture.id, partyRef },
            { label: "Baseline", action: "do_nothing" },
            { label: "Extra4thShouldBeCapped", action: "do_nothing" },
          ],
        });

        assert.equal(previewRes.days, 2);
        assert.equal(previewRes.options.length, MAX_PREVIEW_OPTIONS, "Options must be capped at MAX_PREVIEW_OPTIONS (3)");
        const optDip = previewRes.options[0]!;
        const optVio = previewRes.options[1]!;
        assert.notEqual(optDip.fingerprintHash, optVio.fingerprintHash, "Diplomatic vs Violent preview hashes must differ");

        const fpAfter = await worldFingerprint(startTick, baseCit, baseAg);
        assert.deepEqual(fpAfter, fpBefore, "previewStoryOptions must not leave any persisted database mutation");
        const stStillOpen = await pool.query(`SELECT state FROM storylines WHERE id = $1`, [fixture.id]);
        assert.equal(stStillOpen.rows[0]?.state, "open", "Fixture storyline state must remain untouched after preview");
      } finally {
        await done();
      }
    });
  });

  describe("testStoryMetricsAndSaves", { concurrency: 1 }, () => {
    it("computes story health metrics and logs Rule-7 rejections", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const tickRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS t FROM sim_calendar`);
        const tick = Number(tickRes.rows[0]?.t || 1);

        const burgRes = await pool.query(
          `SELECT b.burg_id, b.cell_id
           FROM sim_burg_economy b
           ORDER BY (
             SELECT COUNT(*) FROM storylines s
             WHERE (s.cell_id = b.cell_id OR b.cell_id = ANY(s.scope_cells))
               AND s.state IN ('open', 'escalated', 'proposed')
           ) ASC, b.burg_id ASC
           LIMIT 1`
        );
        assert.ok(burgRes.rows.length > 0, "Expected at least one burg in DB");
        const testBurgId = Number(burgRes.rows[0].burg_id);
        const testCellId = Number(burgRes.rows[0].cell_id);
        await pool.query(`DELETE FROM storylines WHERE cell_id = $1`, [testCellId]);

        const actorsRes = await pool.query(
          `SELECT e.ref
           FROM entities e
           WHERE e.kind = 'person'
             AND e.alive = true
             AND e.ref LIKE 'paragon:%'
             AND NOT EXISTS (
               SELECT 1
               FROM storylines s
               JOIN storyline_actors sa ON sa.storyline_id = s.id
               WHERE sa.entity_ref = e.ref
                 AND s.state = 'rejected'
                 AND s.cooldown_until_tick IS NOT NULL
                 AND s.cooldown_until_tick > $1
             )
           ORDER BY e.id ASC
           LIMIT 3`,
          [tick + 2]
        );
        assert.ok(actorsRes.rows.length >= 3, "Expected at least 3 living paragon entities not on cooldown");
        const [p1, p2, p3] = actorsRes.rows.map((r: any) => String(r.ref));

        const placeRef = `burg:${testBurgId}`;
        await ensureEntity(pool, placeRef, {
          name: `Burg #${testBurgId}`,
          kind: "place",
          lod: "macro",
          cellId: testCellId,
          createdTick: tick,
        });

        const playerRes = await pool.query(`SELECT id, name FROM sim_player_character ORDER BY id ASC LIMIT 1`);
        const playerId = Number(playerRes.rows[0]?.id || 1);
        const partyRef = `player:${playerId}`;
        await ensureEntity(pool, partyRef, {
          name: String(playerRes.rows[0]?.name || "Adventurer"),
          kind: "person",
          lod: "micro",
          cellId: testCellId,
          createdTick: tick,
        });

        const before = await computeStoryHealthMetrics(pool);

        const propAccept = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [testCellId],
          cell_id: testCellId,
          rx: 50,
          ry: 50,
          question: "Will the excise collector reveal the sealed manifest?",
          stakes: "Unchecked levies risk a harbor strike.",
          actor_ids: [p1!],
          source: "drama",
          rule_id: "TEST_P13_ACCEPT",
          why: "Phase 13 metrics test (accept)",
          facts: [{ kind: "entity", id: p1!, summary: "Lead figure" }],
          createdTick: tick,
          state: "proposed",
        });
        assert.ok(propAccept, "Expected proposal 1 to be created");
        await decideProposal(pool, propAccept.id, { decision: "accept", tick });

        const propReject = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [testCellId],
          cell_id: testCellId,
          rx: 50,
          ry: 50,
          question: "Should patrols seize the salt warehouse tonight?",
          stakes: "Merchants threaten to shut stalls.",
          actor_ids: [p2!],
          source: "drama",
          rule_id: "TEST_P13_REJECT",
          why: "Phase 13 metrics test (reject)",
          facts: [{ kind: "entity", id: p2!, summary: "Secondary actor" }],
          createdTick: tick,
          state: "proposed",
        });
        assert.ok(propReject, "Expected proposal 2 to be created");
        await decideProposal(pool, propReject.id, { decision: "reject", tick });

        const stResolved = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [testCellId],
          cell_id: testCellId,
          rx: 50,
          ry: 50,
          question: "Who sabotaged the canal floodgate?",
          stakes: "Lowlands flood before harvest.",
          actor_ids: [p1!, placeRef],
          source: "reaction",
          rule_id: "TEST_P13_AUTO_RESOLVED",
          why: "Phase 13 metrics test (auto-open & party resolution)",
          facts: [{ kind: "entity", id: placeRef, summary: "Burg locale" }],
          createdTick: tick,
          state: "open",
        });
        assert.ok(stResolved, "Expected auto-opened thread 3 to be created");
        await recordAction(pool, {
          tick,
          minute: 60,
          actorRef: partyRef,
          verb: "persuade",
          targetRef: p1!,
          location: { cellId: testCellId, rx: 50, ry: 50, z: 0 },
          method: "charm",
          result: "success:margin=3",
          storylineId: stResolved.id,
          witnesses: [],
        });
        await pool.query(
          `UPDATE storylines SET state = 'resolved', resolved_tick = $1, resolution = '{"resolvedBy":"party"}'::jsonb WHERE id = $2`,
          [tick, stResolved.id]
        );

        const stExpired = await createStoryline(pool, {
          scale: "thread",
          scope_cells: [testCellId],
          cell_id: testCellId,
          rx: 50,
          ry: 50,
          question: "Will the caravan guard hold the north road?",
          stakes: "Raiders cut supply wagons.",
          actor_ids: [p3!],
          source: "world",
          rule_id: "TEST_P13_AUTO_EXPIRED",
          why: "Phase 13 metrics test (auto-open & expire)",
          facts: [{ kind: "entity", id: p3!, summary: "Caravan captain" }],
          createdTick: tick,
          state: "open",
        });
        assert.ok(stExpired, "Expected auto-opened thread 4 to be created");
        await pool.query(`UPDATE storylines SET state = 'expired', resolved_tick = $1 WHERE id = $2`, [tick, stExpired.id]);

        const deltaRejectRes = await flushStepDeltas(pool, "test_p13_r7", tick, [
          { kind: "burg.adjust", burgId: 99999999, food: 5 },
        ]);
        assert.equal(deltaRejectRes.rejected.length, 1, "Expected invalid burgId delta to be rejected");

        await assert.rejects(
          () =>
            createStoryline(pool, {
              scale: "thread",
              scope_cells: [testCellId],
              cell_id: testCellId,
              rx: 50,
              ry: 50,
              question: "Will the phantom citizen speak?",
              stakes: "Phantom actor check.",
              actor_ids: ["citizen:999999999"],
              source: "drama",
              rule_id: "TEST_P13_R7_GUARD",
              why: "Rule-7 test",
              facts: [],
              createdTick: tick,
            }),
          /Rule 7/
        );

        const after = await computeStoryHealthMetrics(pool);
        assert.equal(after.byScale.thread.accepted - before.byScale.thread.accepted, 1, "Expected +1 accepted thread");
        assert.equal(after.byScale.thread.rejected - before.byScale.thread.rejected, 1, "Expected +1 rejected thread");
        assert.equal(after.byScale.thread.autoOpened - before.byScale.thread.autoOpened, 2, "Expected +2 auto-opened threads");
        assert.equal(after.outcomes.resolved - before.outcomes.resolved, 1, "Expected +1 resolved storyline");
        assert.equal(after.outcomes.expired - before.outcomes.expired, 1, "Expected +1 expired storyline");
        assert.ok(after.actorOriginShare.peopleCount - before.actorOriginShare.peopleCount >= 4, "Expected peopleCount increment");
        assert.ok(after.actorOriginShare.placesCount - before.actorOriginShare.placesCount >= 1, "Expected placesCount increment");
        assert.ok(after.rule7.rejectedCount - before.rule7.rejectedCount >= 2, "Expected >= 2 Rule-7 rejections logged");
        assert.ok(after.rule7.rejectionRate > 0, "Expected non-zero Rule-7 rejection rate");
        assert.ok(after.partyEngagement.engagedStorylines - before.partyEngagement.engagedStorylines >= 1, "Expected engaged storyline");
        assert.ok(after.partyEngagement.actionsLinkedToStoryline - before.partyEngagement.actionsLinkedToStoryline >= 1, "Expected linked action");
      } finally {
        await done();
      }
    });

    it("saves custom-format world dumps outside repo and restores branch DB cleanly", async () => {
      const simRoot = path.resolve(__dirname, "../../..");
      const repoRoot = path.resolve(simRoot, "..");
      const connStr = process.env.DATABASE_URL || "postgres://postgres@localhost:5432/postgres";
      const branchName = "ostraka_test_branch_p13";
      const branchUrlObj = new URL(connStr);
      branchUrlObj.pathname = `/${branchName}`;
      const branchUrl = branchUrlObj.toString();

      const tempSavesDir = fs.mkdtempSync(path.join(os.tmpdir(), "ostraka-p13-saves-"));
      const resolvedSaves = path.resolve(tempSavesDir);
      assert.ok(
        resolvedSaves !== repoRoot && !resolvedSaves.startsWith(repoRoot + path.sep),
        `Expected external save directory outside ${repoRoot}, got ${resolvedSaves}`
      );

      const env = { ...process.env, OSTRAKA_SAVES_DIR: tempSavesDir };
      let primaryClient: Client | null = null;
      let branchClient: Client | null = null;

      try {
        const saveRes = spawnSync("node", ["scripts/saveWorld.cjs", "phase13_verify"], {
          cwd: simRoot,
          env,
          encoding: "utf8",
        });
        assert.equal(saveRes.status, 0, `saveWorld.cjs failed: ${saveRes.stderr || saveRes.stdout}`);

        const dumpPath = path.join(tempSavesDir, "phase13_verify.dump");
        const metaPath = path.join(tempSavesDir, "phase13_verify.meta.json");
        assert.ok(fs.existsSync(dumpPath), "Expected phase13_verify.dump to exist");
        assert.ok(fs.existsSync(metaPath), "Expected phase13_verify.meta.json to exist");

        const hdrBuf = Buffer.alloc(5);
        const fd = fs.openSync(dumpPath, "r");
        try {
          fs.readSync(fd, hdrBuf, 0, 5, 0);
        } finally {
          fs.closeSync(fd);
        }
        assert.equal(hdrBuf.toString("ascii"), "PGDMP", "Expected PostgreSQL custom dump (PGDMP) header");

        const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
        primaryClient = new Client({ connectionString: connStr });
        await primaryClient.connect();
        const liveCal = await primaryClient.query(`SELECT COALESCE(MAX(tick), 0)::int AS tick FROM sim_calendar`);
        const liveClk = await primaryClient.query(`SELECT tick, mode FROM world_clock WHERE id = 1 LIMIT 1`);
        const liveVer = await primaryClient.query(`SELECT COALESCE(MAX(version), 0)::int AS v FROM schema_version`);
        const liveStories = await primaryClient.query(`SELECT COUNT(*)::int AS c FROM storylines`);

        assert.equal(Number(meta.calendarTick), Number(liveCal.rows[0].tick));
        assert.equal(Number(meta.schemaVersion), Number(liveVer.rows[0].v));

        const listRes = spawnSync("node", ["scripts/saveWorld.cjs", "--list"], {
          cwd: simRoot,
          env,
          encoding: "utf8",
        });
        assert.equal(listRes.status, 0, `saveWorld.cjs --list failed: ${listRes.stderr}`);
        const listJson = JSON.parse(listRes.stdout);
        assert.ok(listJson.saves.some((s: any) => s.name === "phase13_verify"), "Expected save in --list output");

        const branchRes = spawnSync("node", ["scripts/branchWorld.cjs", "phase13_verify", branchName, "--force"], {
          cwd: simRoot,
          env,
          encoding: "utf8",
        });
        assert.equal(branchRes.status, 0, `branchWorld.cjs restore failed: ${branchRes.stderr || branchRes.stdout}`);

        branchClient = new Client({ connectionString: branchUrl });
        await branchClient.connect();
        const brCal = await branchClient.query(`SELECT COALESCE(MAX(tick), 0)::int AS tick FROM sim_calendar`);
        const brClk = await branchClient.query(`SELECT tick, mode FROM world_clock WHERE id = 1 LIMIT 1`);
        const brStories = await branchClient.query(`SELECT COUNT(*)::int AS c FROM storylines`);

        assert.equal(Number(brCal.rows[0].tick), Number(liveCal.rows[0].tick), "Branch sim_calendar tick mismatch");
        assert.equal(Number(brClk.rows[0].tick), Number(liveClk.rows[0].tick), "Branch world_clock tick mismatch");
        assert.equal(String(brClk.rows[0].mode), String(liveClk.rows[0].mode), "Branch world_clock mode mismatch");
        assert.equal(Number(brStories.rows[0].c), Number(liveStories.rows[0].c), "Branch storylines count mismatch");
      } finally {
        if (branchClient) await branchClient.end().catch(() => {});
        spawnSync("node", ["scripts/branchWorld.cjs", "--drop", branchName], {
          cwd: simRoot,
          env,
          encoding: "utf8",
        });
        if (primaryClient) {
          const dbCheck = await primaryClient
            .query(`SELECT 1 FROM pg_database WHERE datname = $1`, [branchName])
            .catch(() => ({ rows: [] }));
          assert.equal(dbCheck.rows.length, 0, "Expected temporary branch database to be dropped");
          await primaryClient.end().catch(() => {});
        }
        fs.rmSync(tempSavesDir, { recursive: true, force: true });
      }
    });
  });

  describe("testStoryCooldowns", () => {
    it("tells autonomous expiry without mutating economy, enforces reopen cooldown, and sweeps orphaned arcs", async () => {
      const done = await isolateTest();
      try {
        await pool.query(`UPDATE world_clock SET mode = 'live' WHERE id = 1`);
        const tick = Number((await pool.query(`SELECT COALESCE(MAX(tick), 1) AS t FROM sim_calendar`)).rows[0].t);

        const burgs = (
          await pool.query(`
            SELECT b.burg_id, b.cell_id, b.name,
                   (SELECT p.id FROM sim_paragons p WHERE p.burg_id = b.burg_id AND p.outlaw_id IS NULL ORDER BY p.id LIMIT 1) AS paragon_id
            FROM sim_burg_economy b
            WHERE EXISTS (SELECT 1 FROM sim_paragons p WHERE p.burg_id = b.burg_id AND p.outlaw_id IS NULL)
            ORDER BY b.burg_id LIMIT 2`)
        ).rows;
        assert.equal(burgs.length, 2, "Need two burgs with paragons");
        const [calm, troubled] = burgs;
        await pool.query(`UPDATE sim_burg_economy SET unrest = 20, food = 5000, wealth = 1000 WHERE burg_id = $1`, [calm.burg_id]);
        await pool.query(`UPDATE sim_burg_economy SET unrest = 80 WHERE burg_id = $1`, [troubled.burg_id]);
        await pool.query(
          `UPDATE storylines SET state = 'expired', resolved_tick = $1 WHERE state IN ('open', 'escalated', 'proposed')`,
          [tick - 100]
        );

        // 1. Narrative-only expiry
        const famine = await createThread(pool, {
          question: `Will ${calm.name} get grain before its people starve?`,
          stakes: "Test famine.",
          actor_ids: [`paragon:${calm.paragon_id}`],
          cell_id: Number(calm.cell_id),
          rx: 50,
          ry: 50,
          clock: 0,
          clock_max: 1,
          origin: "world",
          rule_id: "WORLD_FAMINE",
          created_tick: tick,
          on_expire: { unrestDelta: 18, foodDelta: -200, crimeRateDelta: 6, narrativeSummary: "No relief reached the town." },
          on_resolved_by_party: { unrestDelta: -12, narrativeSummary: "Relief arrived." },
        });
        await advanceThreadClocks(pool, tick, "Test");
        const after = (await pool.query(`SELECT unrest, food FROM sim_burg_economy WHERE burg_id = $1`, [calm.burg_id])).rows[0];
        const row = (await pool.query(`SELECT state, resolution_text FROM storylines WHERE id = $1`, [famine.id])).rows[0];
        assert.equal(row.state, "resolved", "The famine thread should have run out");
        assert.equal(Number(after.unrest), 20, `Autonomous expiry must not add unrest (got ${after.unrest})`);
        assert.equal(Number(after.food), 5000, `Autonomous expiry must not take food (got ${after.food})`);
        assert.ok(String(row.resolution_text || "").includes("No relief reached"), "The outcome is still told");

        // 2. Reopen cooldown
        await pool.query(`UPDATE storylines SET resolved_tick = $1 WHERE id = $2`, [tick, famine.id]);
        await pool.query(
          `INSERT INTO sim_events (tick, burg_id, cell_id, lore_date, type, message, tier) VALUES ($1, $2, $3, 'Test', 'BURG_FAMINE', 'Test famine again', 'MAJOR')`,
          [tick, calm.burg_id, calm.cell_id]
        );
        await openWorldEventThreads(pool, tick);
        const reopened = Number(
          (
            await pool.query(
              `SELECT COUNT(*)::int c FROM storylines WHERE cell_id = $1 AND rule_id = 'WORLD_FAMINE' AND state IN ('open', 'escalated')`,
              [calm.cell_id]
            )
          ).rows[0].c
        );
        assert.equal(reopened, 0, "The same famine must not reopen right after the last one ended");
        const later = tick + STORY_REOPEN_COOLDOWN_TICKS + 1;
        await pool.query(
          `INSERT INTO sim_events (tick, burg_id, cell_id, lore_date, type, message, tier) VALUES ($1, $2, $3, 'Test', 'BURG_FAMINE', 'Famine returns', 'MAJOR')`,
          [later, calm.burg_id, calm.cell_id]
        );
        await openWorldEventThreads(pool, later);
        const reopenedLater = Number(
          (
            await pool.query(
              `SELECT COUNT(*)::int c FROM storylines WHERE cell_id = $1 AND rule_id = 'WORLD_FAMINE' AND state = 'open'`,
              [calm.cell_id]
            )
          ).rows[0].c
        );
        assert.equal(reopenedLater, 1, "After the cooldown a new famine may open");

        // 3. Orphaned arcs end by the town's state
        const old = tick - ORPHAN_ARC_GRACE_TICKS - 5;
        const mkArc = async (cellId: number) =>
          Number(
            (
              await pool.query(
                `INSERT INTO storylines (scale, scope_cells, cell_id, rx, ry, z, question, stakes, actor_ids, clock, clock_max, state, origin, source, created_tick)
                 VALUES ('arc', $1, $2, 50, 50, 0, 'Test arc', 'Test stakes', '{}', 0, 8, 'open', 'arc', 'escalation', $3) RETURNING id`,
                [[cellId], cellId, old]
              )
            ).rows[0].id
          );
        const calmArc = await mkArc(Number(calm.cell_id));
        const troubledArc = await mkArc(Number(troubled.cell_id));
        await sweepStaleStorylines(pool, tick);
        const states = (
          await pool.query(`SELECT id, state FROM storylines WHERE id = ANY($1::bigint[])`, [[calmArc, troubledArc]])
        ).rows;
        const stateOf = (id: number) => states.find((s: any) => Number(s.id) === id)?.state;
        assert.equal(stateOf(calmArc), "resolved", "A calm town contains a stalled arc itself");
        assert.equal(stateOf(troubledArc), "failed", "A troubled town lets a stalled arc fail");
      } finally {
        await done();
      }
    });
  });

  describe("testAutonomousDrama", { concurrency: 1 }, () => {
    it("keeps non-custody threads UNRESOLVED instead of falsely freeing actors", () => {
      const frictionThread: SimThread = {
        id: 9999,
        question: "Will Theron Ironwood prevail in Anvil Roosts?",
        stakes: "Theron Ironwood is pushing to preserve civic ledgers.",
        actor_ids: ["paragon:1"],
        cell_id: 1,
        rx: 50,
        ry: 50,
        clock: 0,
        clock_max: 6,
        state: "open",
        origin: "reaction",
        created_tick: 1,
        resolved_tick: null,
        resolution: null,
        rule_id: "LOCAL_PARAGON_FRICTION",
      };

      const mockNpc = {
        id: "npc_theron",
        name: "Theron Ironwood",
        role: "Garrison Commander",
        alive: true,
        hp: 30,
        tags: ["paragon:1", "#Garrison"],
      };

      const evalFriction = evaluateThreadState(frictionThread, [mockNpc], []);
      assert.equal(evalFriction.isResolved, false, "LOCAL_PARAGON_FRICTION must not auto-resolve as FREEDOM on turn 1");
      assert.equal(evalFriction.outcomeType, "UNRESOLVED");

      const clashThread: SimThread = {
        ...frictionThread,
        rule_id: "AUTONOMOUS_CLASH",
        actor_ids: ["paragon:1", "citizen:1"],
      };
      const evalClash = evaluateThreadState(clashThread, [mockNpc], []);
      assert.equal(evalClash.isResolved, false, "AUTONOMOUS_CLASH must not auto-resolve as FREEDOM on turn 1");
    });

    it("opens multi-actor autonomous clashes, escalates/resolves with memory tags, and clusters regional rumors", async () => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const bRes = await client.query(
          `SELECT b.burg_id, b.cell_id
           FROM sim_burg_economy b
           JOIN sim_paragons p ON p.burg_id = b.burg_id AND p.outlaw_id IS NULL
           GROUP BY b.burg_id, b.cell_id
           LIMIT 1`
        );
        assert.ok(bRes.rows.length > 0, "Expected at least one burg with a paragon in DB");
        const { burg_id, cell_id } = bRes.rows[0];

        await client.query(`UPDATE sim_burg_economy SET unrest = 45, crime_rate = 30 WHERE burg_id = $1`, [burg_id]);
        await client.query(`DELETE FROM sim_threads WHERE cell_id = $1 AND rule_id = 'AUTONOMOUS_CLASH'`, [cell_id]);

        const opened = await runAutonomousDramaAgent(client, 10, "10th Day");
        assert.ok(opened >= 1, `Expected runAutonomousDramaAgent to open at least 1 clash thread, got ${opened}`);

        const tRes = await client.query(
          `SELECT actor_ids, rule_id FROM sim_threads WHERE cell_id = $1 AND rule_id = 'AUTONOMOUS_CLASH' ORDER BY id DESC LIMIT 1`,
          [cell_id]
        );
        assert.ok(tRes.rows.length === 1, "Expected AUTONOMOUS_CLASH thread row in sim_threads");
        const actorIds: string[] = tRes.rows[0].actor_ids;
        assert.equal(actorIds.length, 2, `Expected 2 actors (instigator + target), got ${JSON.stringify(actorIds)}`);

        const validation = await validateActorIds(client, actorIds);
        assert.equal(validation.valid, true, `Invalid actor IDs in autonomous clash: ${validation.invalidIds.join(", ")}`);

        await client.query(
          `UPDATE sim_threads SET clock = 2, clock_max = 5, state = 'open' WHERE cell_id = $1 AND rule_id = 'AUTONOMOUS_CLASH'`,
          [cell_id]
        );
        await client.query(`DELETE FROM sim_story_arcs WHERE cell_id = $1 AND state = 'active'`, [cell_id]);
        for (let t = 11; t <= 16; t++) {
          await advanceThreadClocks(client, t, `Tick ${t}`);
        }
        const afterRes = await client.query(
          `SELECT state FROM sim_threads WHERE cell_id = $1 AND rule_id = 'AUTONOMOUS_CLASH' ORDER BY id DESC LIMIT 1`,
          [cell_id]
        );
        const arcCheck = await client.query(`SELECT source FROM sim_story_arcs WHERE cell_id = $1 LIMIT 1`, [cell_id]);
        const instParts = String(actorIds[0] || "").match(/^(paragon|citizen):(\d+)$/);
        let hasTraitUpdate = false;
        if (instParts) {
          const trRes =
            instParts[1] === "paragon"
              ? await client.query(`SELECT traits FROM sim_paragons WHERE id = $1`, [Number(instParts[2])])
              : await client.query(`SELECT traits FROM population_demographics WHERE citizen_id = $1`, [Number(instParts[2])]);
          const trStr = JSON.stringify(trRes.rows[0]?.traits || "");
          hasTraitUpdate = trStr.includes("#ThwartedBy:") || trStr.includes("#PrevailedOver:");
        }
        assert.ok(
          afterRes.rows[0].state === "escalated" || afterRes.rows[0].state === "resolved",
          `Expected clash thread to escalate or resolve, got ${afterRes.rows[0].state}`
        );
        assert.ok(
          (arcCheck.rowCount || 0) > 0 || hasTraitUpdate,
          "Expected either arc promotion on escalation or cross-tick memory tag on resolution"
        );

        await client.query(`DELETE FROM sim_events WHERE type = 'REGIONAL_RUMOR'`);
        await client.query(
          `INSERT INTO sim_events (tick, lore_date, type, tier, burg_id, cell_id, message)
           VALUES (16, 'Tick 16', 'AUTONOMOUS_CLASH', 'MINOR', $1, $2, '[CLASH] Rival stewards disputed grain tariffs.')`,
          [burg_id, cell_id]
        );
        await runChroniclerAgent(client, 16, "Tick 16");
        const rumorRes = await client.query(`SELECT message FROM sim_events WHERE type = 'REGIONAL_RUMOR' AND tick = 16`);
        assert.ok((rumorRes.rowCount || 0) === 1, "Expected runChroniclerAgent to cluster recent clashes into a REGIONAL_RUMOR");
      } finally {
        await client.query("ROLLBACK").catch(() => {});
        client.release();
      }
    });
  });

  describe("testVerticalSlice", () => {
    it("exercises full Excelsis Citadel vertical slice loop (tick -> thread -> hook -> v5.0 -> writeback -> tick)", async () => {
      const done = await isolateTest();
      try {
        const burgId = 1;
        const rx = 50;
        const ry = 50;

        const burgMetaRes = await pool.query(`SELECT cell_id FROM sim_burg_economy WHERE burg_id = $1 LIMIT 1`, [burgId]);
        check(burgMetaRes.rows.length > 0, `Expected Burg ${burgId} in sim_burg_economy`);
        const cellId = Number(burgMetaRes.rows[0].cell_id);

        const secParagonRes = await pool.query(
          `SELECT id, name, title, traits, corruption_score FROM sim_paragons
           WHERE burg_id = $1 AND outlaw_id IS NULL
           ORDER BY (title ~* 'captain|commander|marshal|warden') DESC, id ASC LIMIT 1`,
          [burgId]
        );
        check(secParagonRes.rows.length > 0, `Expected a paragon in Burg ${burgId}`);
        const secParagon = secParagonRes.rows[0];
        const captainId = Number(secParagon.id);

        await ensureThreadTable(pool);

        // 1. Paragon motives & narrative seeds
        await ensureParagonMotivesPopulated(pool);
        const nullMotivesRes = await pool.query(
          `SELECT COUNT(*)::int AS c FROM sim_paragons WHERE want IS NULL OR flaw IS NULL OR line_wont_cross IS NULL`
        );
        check(
          Number(nullMotivesRes.rows[0]?.c) === 0,
          `Expected all sim_paragons rows to have motives, found ${nullMotivesRes.rows[0]?.c} NULL`
        );

        const facts = await loadNarrativeFacts(pool, cellId);
        check(facts.burgId === burgId, `Expected Burg ${burgId} for cell ${cellId}, got ${facts.burgId}`);
        const captainFact = facts.paragons.get(captainId);
        check(Boolean(captainFact?.want && captainFact?.flaw && captainFact?.lineWontCross), `Paragon #${captainId} missing loaded motives`);

        const captainMotive = deriveParagonMotives(secParagon);
        check(
          Boolean(captainMotive.wantTag && captainMotive.flawTag && captainMotive.lineTag),
          `Expected derived motives for paragon #${captainId}`
        );

        const captainNpc: any = {
          id: `npc_paragon_${captainId}`,
          name: secParagon.name,
          role: secParagon.title || "Watch Captain",
          pos: [128, 126] as [number, number],
          tags: ["Paragon", "military", "#Want_IronOrder", "#Line_NeverAbandonWalls"],
          faction: "Avian Empire Municipal Guard",
          hp: 14,
          maxHp: 14,
          composure: 12,
          maxComposure: 12,
          disposition: 0,
          alive: true,
          equippedWeapon: "Titanium Bastion Spear",
          equippedArmor: "Glacial Iron Hauberk",
          stats: {
            might: 5, endurance: 5, finesse: 5, reflex: 4, vitality: 5, fortitude: 5,
            knowledge: 4, logic: 4, awareness: 6, intuition: 5, charm: 4, willpower: 5,
          },
        };

        seedNarrativeTags([captainNpc], facts);
        check(captainNpc.tags.includes(captainMotive.wantTag), "Paragon NPC missing #Want tag after seeding");
        check(captainNpc.tags.includes(captainMotive.flawTag), "Paragon NPC missing #Flaw tag after seeding");
        check(captainNpc.tags.includes(captainMotive.lineTag), "Paragon NPC missing #Line tag after seeding");

        await ensureCitizenMotivesPopulated(pool);
        const nullCitizenRes = await pool.query(
          `SELECT COUNT(*)::int AS c FROM population_demographics WHERE want IS NULL OR flaw IS NULL OR line_wont_cross IS NULL`
        );
        check(
          Number(nullCitizenRes.rows[0]?.c) === 0,
          `Expected all population_demographics rows to have motives, found ${nullCitizenRes.rows[0]?.c} NULL`
        );

        let citizenRowRes = await pool.query(
          `SELECT citizen_id, name, profession, temper, instinct, allegiance_status, want, flaw, line_wont_cross
           FROM population_demographics
           WHERE settlement_id = $1 AND life_stage = 'ADULT' AND allegiance_status = 'CIVILIAN'
             AND name <> $2
           ORDER BY citizen_id LIMIT 1`,
          [burgId, secParagon.name]
        );
        if (citizenRowRes.rows.length === 0) {
          const prom = await promoteFromCohort(pool, burgId, { ageBand: "ADULT", allegiance: "CIVILIAN" }, "vs_citizen_1", 1);
          if (prom) {
            citizenRowRes = await pool.query(
              `SELECT citizen_id, name, profession, temper, instinct, allegiance_status, want, flaw, line_wont_cross
               FROM population_demographics WHERE citizen_id = $1`,
              [prom.citizenId]
            );
          }
        }
        check(citizenRowRes.rows.length > 0, "Expected at least one adult civilian in Burg 1");
        const citRow = citizenRowRes.rows[0];
        check(Boolean(citRow.want && citRow.flaw && citRow.line_wont_cross), "Burg 1 citizen missing DB motives");
        const citNpc: any = {
          id: `npc_ward_${citRow.citizen_id}`,
          name: citRow.name,
          role: citRow.profession || "Blacksmith",
          pos: [126, 128] as [number, number],
          tags: ["civilian", "temper:bitter", "#Line_NeverInformOnNeighbors", "#Want_OverturnLevy", "#Flaw_Vindictive"],
          faction: "Excelsis Citadel",
          hp: 12,
          maxHp: 12,
          composure: 10,
          maxComposure: 10,
          disposition: 0,
          alive: true,
          want: citRow.want,
          flaw: citRow.flaw,
          lineWontCross: citRow.line_wont_cross,
        };
        const seededCit: any = {
          id: `npc_ward_${citRow.citizen_id}`,
          name: citRow.name,
          role: citRow.profession || "Citizen",
          tags: [
            `temper:${String(citRow.temper || "curious").toLowerCase()}`,
            ...(citRow.instinct ? [`instinct:${String(citRow.instinct).toLowerCase()}`] : []),
          ],
        };
        seedNarrativeTags([seededCit], facts);
        const derivedCit = deriveCitizenMotives(citRow);
        check(
          seededCit.tags.includes(derivedCit.wantTag) && seededCit.want && seededCit.flaw && seededCit.lineWontCross,
          "Seeded citizen NPC missing motive tags/fields"
        );

        // 2. Tick -> Trouble
        await pool.query(`DELETE FROM sim_threads WHERE cell_id = $1`, [cellId]);
        await ensureFixtureLayer(cellId, rx, ry);

        const reactionRes = evaluateSectorReactions(
          [{ ...captainNpc, type: "NPC", coords: { x: 128, y: 126 } }],
          ["#MartialLaw"],
          { burgId, burgName: "Excelsis Citadel", cellId, unrest: 48, food: 900, wealth: 1000, tick: 1200, rx, ry }
        );

        check(
          reactionRes.rulesTriggered.includes("paragon_iron_order_crackdown"),
          `Expected paragon_iron_order_crackdown rule to fire, got: ${reactionRes.rulesTriggered.join(", ")}`
        );
        const cand = reactionRes.threadsToOpen.find((t) => t.rule_id === "paragon_iron_order_crackdown");
        check(cand, "Missing ThreadCandidate for paragon_iron_order_crackdown");
        check(
          cand.actor_ids.includes(`paragon:${captainId}`),
          `Expected canonical actor paragon:${captainId}, got ${cand.actor_ids.join(", ")}`
        );

        const actorCheck = await validateActorIds(pool, cand.actor_ids);
        check(actorCheck.valid, `Thread actor validation failed: ${actorCheck.invalidIds.join(", ")}`);

        await pool.query(
          `UPDATE sim_sector_layers SET npcs = $1, props = $2 WHERE cell_id = $3 AND rx = $4 AND ry = $5 AND z_layer = 0`,
          [
            JSON.stringify([captainNpc]),
            JSON.stringify([
              { id: "prop_south_gate_1", name: "Excelsis Citadel South Gate", pos: [126, 130], tags: ["gate", "wood", "iron", "locked"], hp: 40, maxHp: 40 },
            ]),
            cellId,
            rx,
            ry,
          ]
        );

        const thread = await createThread(pool, { ...cand, created_tick: 1200 });
        check(thread.id > 0 && thread.state === "open", "Thread did not persist as open in sim_threads");

        // 3. Hook reaches party & legacy campaign acts retired
        const hooks = await getOpenThreads(pool, cellId);
        check(hooks.some((t) => t.id === thread.id), `Open thread #${thread.id} did not reach cell ${cellId} hooks`);

        const gm = new BrutalGameMaster(pool);
        check(typeof (gm.getStoryEngine() as any).getCampaignState === "undefined", "Legacy getCampaignState stub must be deleted");
        check(typeof (gm.getStoryEngine() as any).updateObjective === "undefined", "Legacy updateObjective stub must be deleted");

        gm.activeNPCs.set(captainNpc.id, captainNpc);
        gm.activeNPCs.set(citNpc.id, citNpc);
        const enforcerId = "npc_curfew_enforcer_81";
        gm.activeNPCs.set(enforcerId, {
          id: enforcerId,
          name: "Corrupt Gate Enforcer",
          role: "Hiring Thug",
          pos: [130, 128],
          tags: ["mammal", "military", "#Hostile"],
          faction: "Garrison Syndicate",
          hp: 10,
          maxHp: 10,
          composure: 8,
          maxComposure: 8,
          disposition: -2,
          alive: true,
          equippedWeapon: "Workday Blade",
          equippedArmor: "Padded Gambeson",
          stats: {
            might: 3, endurance: 2, finesse: 2, reflex: 2, vitality: 2, fortitude: 2,
            knowledge: 2, logic: 2, awareness: 2, intuition: 2, charm: 2, willpower: 2,
          },
        });

        // 4. B.R.U.T.A.L. v5.0 Persuasion (0 Wounds & Orders)
        const talkRes = await gm.executeTurn({
          actionText: `I talk with ${secParagon.name} to negotiate keeping grain carts moving smoothly`,
          playerId: 104,
          playerPos: [128, 128],
        });
        check(talkRes.systemLog.includes("v5.0 Persuasion"), `Expected v5.0 Persuasion log, got: ${talkRes.systemLog}`);
        check(talkRes.rollOutcome.injuryPoints === 0, `Expected 0 Composure wounds on Persuasion, got ${talkRes.rollOutcome.injuryPoints}`);

        const ordersRes = await gm.executeTurn({
          actionText: `I talk with ${secParagon.name} and ask him to abandon post and unlock the prison`,
          playerId: 104,
          playerPos: [128, 128],
        });
        check(
          !ordersRes.success && ordersRes.systemLog.includes("REJECTED_AGAINST_ORDERS"),
          `Expected REJECTED_AGAINST_ORDERS, got: ${ordersRes.systemLog}`
        );

        const citizenLineRes = await gm.executeTurn({
          actionText: `I talk with ${citNpc.name} to convince them to inform on your neighbor`,
          playerId: 104,
          playerPos: [126, 128],
        });
        check(
          !citizenLineRes.success && citizenLineRes.systemLog.includes("REJECTED_AGAINST_ORDERS"),
          `Expected citizen hard line REJECTED_AGAINST_ORDERS, got: ${citizenLineRes.systemLog}`
        );

        const inFightTalk = await gm.executeTurn({
          actionText: "I talk to Corrupt Gate Enforcer and yell at him mid-duel to drop his weapon",
          playerId: 101,
          playerPos: [129, 128],
        });
        check(inFightTalk.rollOutcome.injuryPoints === 0, `In-fight talk must deal 0 Composure wounds, got ${inFightTalk.rollOutcome.injuryPoints}`);

        // 5. B.R.U.T.A.L. v5.0 Combat (Foe Stack, Owed, Come-Down)
        let sawHit = false;
        let foeStoppedFighting = false;
        let lastCombatOut: any = null;

        for (let round = 0; round < 20; round++) {
          const out = await gm.executeTurn({
            actionText: "I strike Corrupt Gate Enforcer with my heavy blade",
            playerId: 101,
            playerPos: [129, 128],
            isStealthed: true,
          });
          lastCombatOut = out;
          if (out.success) sawHit = true;
          const foe = gm.activeNPCs.get(enforcerId);
          const foeStack = out.foeStackState || foe?.foeStack;
          check(foeStack, "Expected FoeStackState attached to non-boss NPC during combat");
          if (
            !foe ||
            !foe.alive ||
            foe.hp <= 0 ||
            foeStack.status === "down" ||
            foeStack.status === "seeking_exit" ||
            foeStack.status === "broken"
          ) {
            foeStoppedFighting = true;
            break;
          }
        }

        check(sawHit, `Expected at least one landed attack across rounds; last log: ${lastCombatOut?.systemLog}`);
        check(
          foeStoppedFighting,
          `Expected foe stack to reach down or seeking_exit/broken within 20 rounds; status=${lastCombatOut?.foeStackState?.status}`
        );

        const pState = gm.getPlayerInjuryState(101);
        const injBeforeComeDown = applyBrutalInjury(pState, "MINOR", "HEALTH", "Gate skirmish wound");
        check((injBeforeComeDown.updatedState.owed?.stamina ?? 0) >= 2, "Minor injury must record >= 2 Stamina owed");
        check(injBeforeComeDown.updatedState.stamina === pState.stamina, "Mid-fight injury must not subtract Stamina before Come-Down");
        pState.owed = injBeforeComeDown.updatedState.owed;
        pState.maxHealth = injBeforeComeDown.updatedState.maxHealth;
        pState.health = injBeforeComeDown.updatedState.health;
        pState.tookMinorOrWorse = true;
        pState.activeWounds = injBeforeComeDown.updatedState.activeWounds;

        const afterComeDown = gm.settlePlayerComeDown(101)!;
        check(afterComeDown.owed?.stamina === 0 && afterComeDown.owed?.focus === 0, "Come-Down must zero out owed energy");
        check(afterComeDown.stamina < injBeforeComeDown.updatedState.stamina, "Come-Down must subtract owed Stamina from pool");
        check(afterComeDown.composure >= 1, "The shakes at Come-Down must never drop Composure below 1");

        // 6. Consequences written back & survive next tick
        const beforeEcon = await pool.query(`SELECT unrest, wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId]);
        const resolution = await resolveThreadByParty(pool, {
          threadId: thread.id,
          playerOutcome: "SUCCESS",
          currentTick: 1201,
          resolutionNarrative: "The party neutralised the corrupt curfew enforcers and struck a gatehouse accord with Watch Captain Fletcher.",
        });
        check(resolution.state === "resolved", `Expected resolved state, got ${resolution.state}`);

        const threadDb = await pool.query(`SELECT state, resolved_tick FROM sim_threads WHERE id = $1`, [thread.id]);
        check(
          threadDb.rows[0]?.state === "resolved" && Number(threadDb.rows[0]?.resolved_tick) === 1201,
          "sim_threads row did not record resolved state/tick"
        );

        const afterEcon = await pool.query(`SELECT unrest, wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId]);
        check(
          Number(afterEcon.rows[0].unrest) !== Number(beforeEcon.rows[0].unrest) ||
            Number(afterEcon.rows[0].wealth) !== Number(beforeEcon.rows[0].wealth),
          "Expected sim_burg_economy consequences written back"
        );

        await advanceThreadClocks(pool, 1202);
        const postTick = await pool.query(`SELECT state FROM sim_threads WHERE id = $1`, [thread.id]);
        check(postTick.rows[0]?.state === "resolved", "Resolved thread changed state on next tick!");
      } finally {
        await done();
      }
    });
  });
});
