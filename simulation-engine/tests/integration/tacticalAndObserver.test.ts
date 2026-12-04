import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, describe, it } from "node:test";
import { ensureTestWorldReady } from "../helpers/dbHarness.js";
import pool from "../../src/db/pool.js";
import { parseAzgaarMap } from "../../src/db/parseAzgaarMap.js";
import observerRouter, { resolveBorderWarPair, summarizeTickHealth } from "../../src/api/observerRouter.js";
import { diagnosticsRouter } from "../../src/api/diagnosticsRouter.js";
import { regionalRouter } from "../../src/api/regionalRouter.js";
import { loadSpatialSlice } from "../../src/engine/core/dbSync.js";
import express from "express";
import { initSpatialCache, stepTowardCell } from "../../src/engine/agents/agentMovementHelper.js";
import { DAYS_PER_DRAGON_MONTH, DAYS_PER_YEAR, DRAGON_MONTHS, SHADOWFALL_DAYS } from "../../src/engine/agents/calendarAgent.js";
import { DAYS_PER_WEEK } from "../../src/engine/canon/calendar.js";
import { CORAL_CROWN_COORD, VERGE_COORD } from "../../src/engine/canon/dragonPrisons.js";
import { advanceSessionMinutes, readWorldClock, setClockMode } from "../../src/engine/clock/clock.js";
import { ALARM_ROUND_INTERVAL, REINFORCEMENT_ROUND_INTERVAL, advanceEncounterRound } from "../../src/engine/clock/encounterClock.js";
import { fireDueScheduledEvents } from "../../src/engine/clock/scheduler.js";
import { resolveCombat } from "../../src/engine/combatEngine.js";
import { flushStepDeltas } from "../../src/engine/deltas/index.js";
import type { Delta } from "../../src/engine/deltas/types.js";
import { runInterFactionTradeEngine } from "../../src/engine/economy/interFactionTradeEngine.js";
import { getBurgCohortWorkforce } from "../../src/engine/entities/population.js";
import { ensureEntity, getEntityByRef } from "../../src/engine/entities/registry.js";
import { LlmError, ollamaGenerateStrict } from "../../src/engine/llm.js";
import { promoteFromCohort } from "../../src/engine/lod/promote.js";
import { stepEcology } from "../../src/engine/macro/ecology/step.js";
import { generateBurgSectorLayers } from "../../src/engine/maps/SectorMapGenerator.js";
import { TILE, type RegionalNeighborhood } from "../../src/engine/maps/TacticalTerrain.js";
import { generateWardDistrictMap } from "../../src/engine/maps/WardDistrict.js";
import { computeSiegeDefenseMultiplier, extractBurgCivicFlags } from "../../src/engine/maps/civicFlags.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { stepMesoDay } from "../../src/engine/meso/mesoStep.js";
import {
  MAX_ACTIVE_REGIONS,
  MAX_CELLS_PER_REGION,
  buildRegion,
  focusRegion,
  getFocusedCellIds,
  rebuildFocusedRegions,
  stitchRegionBorders,
  unfocusRegion,
} from "../../src/engine/meso/region.js";
import { runFocusedMesoDay } from "../../src/engine/meso/runMesoDay.js";
import { resyncMapCast } from "../../src/engine/micro/mapCast.js";
import { applyMapOverlays, loadTileOverlays } from "../../src/engine/micro/overlays.js";
import { isNotableEconomicProp, makeObjectEntityRef } from "../../src/engine/micro/propEconomy.js";
import { writeBackNpcDeath, writeBackPropChange } from "../../src/engine/micro/writeBack.js";
import { resolveThreadByParty } from "../../src/engine/questChainEngine.js";
import { runSeeded, tickSeed } from "../../src/engine/rng.js";
import { BrutalGameMaster } from "../../src/engine/rpg/BrutalGM.js";
import { TagMatrixEngine, type TaggedObject } from "../../src/engine/rpg/TagMatrixEngine.js";
import { getAvailableActionsForTarget } from "../../src/engine/rpg/TagRegistry.js";
import { validateDirectorMutations, type DirectorInputPayload, type DirectorOutputBlueprint } from "../../src/engine/rpg/directorBridge.js";
import { createThread, ensureThreadTable, validateActorIds } from "../../src/engine/threads/threadEngine.js";
import { ensureFixtureLayer, isolateTest } from "../../src/scripts/testIsolation.js";
import { worldFingerprint } from "../../src/scripts/tickFingerprint.js";

function countTiles(grid: Uint8Array, tileId: number): number {
  let c = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === tileId) c++;
  return c;
}

describe("Tactical GM, Meso & Observer API (Integration)", () => {
  before(() => ensureTestWorldReady());

  describe("Canon Mandates", () => {
    it("ensures no phantom water exists in sim_cells", async () => {
      const missingFeatureRes = await pool.query(`
        SELECT COUNT(*)::int AS c
        FROM sim_cells
        WHERE elevation < 20
          AND COALESCE(feature_id, 0) <= 0
          AND COALESCE(river_id, 0) <= 0
      `);
      const badBiomeRes = await pool.query(`
        SELECT COUNT(*)::int AS c
        FROM sim_cells
        WHERE elevation < 20
          AND biome <> '0'
      `);
      const landNegCellTypeRes = await pool.query(`
        SELECT COUNT(*)::int AS c
        FROM sim_cells
        WHERE cell_type < 0
          AND elevation >= 20
      `);

      const missingFeature = Number(missingFeatureRes.rows[0]?.c || 0);
      const badBiome = Number(badBiomeRes.rows[0]?.c || 0);
      const landNeg = Number(landNegCellTypeRes.rows[0]?.c || 0);
      assert.equal(missingFeature, 0, `Water integrity violation: missingFeature=${missingFeature}`);
      assert.equal(badBiome, 0, `Water integrity violation: badBiome=${badBiome}`);
      assert.equal(landNeg, 0, `Water integrity violation: landNegCellType=${landNeg}`);
    });

    it("enforces discrete tick movement bounds and valid agent cells", async () => {
      const invalidAgentCells = await pool.query(`
        SELECT count(*) as invalid_count
        FROM sim_agents
        WHERE location_cell_id IS NOT NULL
          AND location_cell_id NOT IN (SELECT id FROM sim_cells)
      `);
      const invalidCount = Number(invalidAgentCells.rows[0]?.invalid_count || 0);
      assert.equal(invalidCount, 0, `Found ${invalidCount} agents located outside valid map cells!`);

      await initSpatialCache(pool);
      const startCellId = 30627; // Excelsis Citadel
      const distantTargetCellId = 1; // North edge of map
      const maxTickStep = 65; // Canonical 1-tick overland march limit
      const stepResult = await stepTowardCell(pool, startCellId, distantTargetCellId, maxTickStep);

      const coordsRes = await pool.query(
        `SELECT id, center_x, center_y FROM sim_cells WHERE id IN ($1, $2)`,
        [startCellId, stepResult.nextCellId]
      );

      const startCell = coordsRes.rows.find((r: any) => r.id === startCellId);
      const nextCell = coordsRes.rows.find((r: any) => r.id === stepResult.nextCellId);

      if (startCell && nextCell) {
        const dist = Math.hypot(
          parseFloat(nextCell.center_x) - parseFloat(startCell.center_x),
          parseFloat(nextCell.center_y) - parseFloat(startCell.center_y)
        );
        assert.ok(
          dist <= maxTickStep + 25,
          `Agent moved ${dist.toFixed(1)} units in single tick, exceeding limit of ${maxTickStep + 25}!`
        );
      }

      const idleResult = await stepTowardCell(pool, startCellId, startCellId, maxTickStep);
      assert.equal(idleResult.nextCellId, startCellId, "Agent moved when already at target cell!");
      assert.equal(idleResult.arrived, true, "Agent should report arrived when already at target cell!");
    });

    it("rejects hallucinated entity IDs in director mutations and validates sim_threads actors", async () => {
      const mockPayload: DirectorInputPayload = {
        simulation_state: {
          cell_id: 30627,
          sector_coords: { rx: 50, ry: 50 },
          economic_indicators: { active_tags: ["#Stable"], grain_reserve_percentage: 50, local_inflation_index: 1 },
          faction_dynamics: { active_tags: ["#Peace"], controlling_faction: "Provincial Sovereignty", garrison_strength: "LOW", unrest_index: 10 },
        },
        player_profile_context: { legal_name: "Harrow Grist", backstory_hooks: [], inventory_notable: [] },
        available_sector_assets: {
          eligible_npcs: [{ id: "real_npc_01", name: "Citizen Torin", tags: ["civilian"] }],
          eligible_props: [{ id: "real_prop_01", type: "container", lx: 10, ly: 10, tags: ["crate"] }],
        },
      };

      const mockHallucinatedBlueprint: DirectorOutputBlueprint = {
        story_arc_framework: {
          arc_id: "arc_test",
          inciting_incident: "Test incident",
          active_phase: 1,
          beats: [{ phase: 1, objective: "Test objective", discovery_method: "Test" }],
        },
        database_mutations: {
          npc_alterations: [
            { target_id: "real_npc_01", append_tags: ["#Contact"] },
            { target_id: "fake_npc_hallucinated_999", append_tags: ["#Invader"] },
          ],
          prop_alterations: [
            { target_id: "real_prop_01", append_tags: ["#Loot"] },
            { target_id: "fake_prop_hallucinated_888", append_tags: ["#Rubble"] },
          ],
        },
      };

      const validation = validateDirectorMutations(mockPayload, mockHallucinatedBlueprint);
      assert.equal(validation.valid, false, "Validation guard passed invalid blueprint containing fake IDs!");
      assert.ok(validation.rejectedNpcIds.includes("fake_npc_hallucinated_999"), "Validation guard failed to reject fake NPC ID!");
      assert.ok(validation.rejectedPropIds.includes("fake_prop_hallucinated_888"), "Validation guard failed to reject fake Prop ID!");

      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);
        const threadsRes = await pool.query(`SELECT id, actor_ids FROM sim_threads`);
        for (const t of threadsRes.rows) {
          const check = await validateActorIds(pool, t.actor_ids);
          assert.ok(check.valid, `sim_threads ID ${t.id} contains invalid actor IDs: ${check.invalidIds.join(", ")}`);
        }
      } finally {
        await done();
      }
    });

    it("spawns zero generic humanoids in BrutalGameMaster.loadSector", async () => {
      const cohortCountRes = await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts`);
      const citizenCountRes = await pool.query(`SELECT count(*)::int as c FROM population_demographics`);
      const paragonCountRes = await pool.query(`SELECT count(*)::int as p FROM sim_paragons`);
      const burgCountRes = await pool.query(`SELECT count(*)::int as b FROM sim_burg_economy`);
      const cohortPeople = Number(cohortCountRes.rows[0]?.c || 0);
      const citizens = Number(citizenCountRes.rows[0]?.c || 0);
      const paragons = Number(paragonCountRes.rows[0]?.p || 0);
      const burgs = Number(burgCountRes.rows[0]?.b || 0);

      assert.ok(
        cohortPeople >= 100000 && citizens >= 20 && paragons >= burgs * 2,
        `Insufficient ground truth demographics: ${cohortPeople} cohort people, ${citizens} notables, ${paragons} paragons (expected >= ${burgs * 2} for ${burgs} burgs)`
      );

      const txClient = await pool.connect();
      try {
        await txClient.query("BEGIN");
        const txPoolWrapper = { query: (...args: any[]) => (txClient as any).query(...args) } as any;
        const gm = new BrutalGameMaster(txPoolWrapper, "");
        const injected = await gm.loadSector({
          cellId: 30627,
          rx: 50,
          ry: 50,
          biomeName: "Temperate Forest",
          isWarzone: true,
          isFamine: true,
          chaosRadiation: 0.9,
          infrastructureMask: 64,
        });
        const loadedNpcs = injected.npcs || [];

        const syntheticIdRe = /^npc_(emergent|vanguard|famine_raider|blood_cultist)_/;
        const forbiddenNames = ["Vaelen Thorne", "Cassian Stone", "Lucian Cooper", "Vanguard Line Outrider", "Starving Bread-Rioter"];
        for (const npc of loadedNpcs) {
          const id = String(npc.id || "");
          assert.ok(!syntheticIdRe.test(id), `BrutalGM.loadSector injected synthetic humanoid ID: ${id}`);
          assert.ok(
            !forbiddenNames.some((fn) => String(npc.name || "").includes(fn)),
            `BrutalGM.loadSector injected forbidden fallback name: ${npc.name}`
          );
          const tags = Array.isArray(npc.tags) ? npc.tags.map((t: string) => t.toLowerCase()) : [];
          if (tags.includes("beast") || tags.includes("creature")) continue;

          let backed = false;
          const citMatch = /^npc_(?:citizen|ward|demographic)_(\d+)$/.exec(id);
          const parMatch = /^npc_paragon_(\d+)$/.exec(id);
          const wildMatch = /^npc_wild_(\d+)$/.exec(id);
          const squadMatch = /^npc_mil_squad_(\d+)_/.exec(id);
          if (citMatch) {
            const r = await txClient.query(`SELECT 1 FROM population_demographics WHERE citizen_id = $1`, [Number(citMatch[1])]);
            backed = (r.rowCount ?? 0) > 0;
          } else if (parMatch) {
            const r = await txClient.query(`SELECT 1 FROM sim_paragons WHERE id = $1`, [Number(parMatch[1])]);
            backed = (r.rowCount ?? 0) > 0;
          } else if (wildMatch) {
            const r = await txClient.query(`SELECT 1 FROM sim_agents WHERE id = $1`, [Number(wildMatch[1])]);
            backed = (r.rowCount ?? 0) > 0;
          } else if (squadMatch) {
            const r = await txClient.query(`SELECT 1 FROM sim_faction_units WHERE burg_id = $1 LIMIT 1`, [Number(squadMatch[1])]);
            backed = (r.rowCount ?? 0) > 0;
          } else {
            const r = await txClient.query(`SELECT 1 FROM sim_npc_instances WHERE id = $1`, [id]);
            backed = (r.rowCount ?? 0) > 0;
          }
          assert.ok(backed, `Spawned humanoid NPC '${npc.name}' (${id}) does not trace to demographics, military, paragons, or agents!`);
        }
      } finally {
        await txClient.query("ROLLBACK").catch(() => {});
        txClient.release();
      }
    });

    it("enforces pure simulation boundary (no UI/observer imports in src/engine)", () => {
      const simDir = path.resolve(__dirname, "..", "..", "..", "src", "engine");
      const files: string[] = [];
      const walk = (d: string) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const p = path.join(d, e.name);
          if (e.isDirectory()) walk(p);
          else if (e.name.endsWith(".ts")) files.push(p);
        }
      };
      walk(simDir);
      assert.ok(files.length >= 20, `only ${files.length} engine modules found under ${simDir}`);

      const forbiddenImports = ["react", "react-dom", "vite", "canvas", "window", "document"];
      for (const file of files) {
        const content = fs.readFileSync(file, "utf8");
        for (const forbidden of forbiddenImports) {
          assert.ok(
            !content.includes(`from '${forbidden}'`) && !content.includes(`from "${forbidden}"`),
            `Simulation module ${path.relative(simDir, file)} imports forbidden UI package '${forbidden}'!`
          );
        }
        assert.ok(
          !/from ['"][^'"]*\/observer\//.test(content),
          `Simulation module ${path.relative(simDir, file)} imports dashboard (observer) code!`
        );
      }
    });

    it("matches B.R.U.T.A.L. v5.0 Guard and Active Defense worked examples", () => {
      const brutalGM = new BrutalGameMaster(pool, "");

      // 1. Minor Injury vs Guard
      const minorRes = brutalGM.resolveContestedAttack(
        { attackerStat: 4, weaponValue: 1, fixedRoll: 7 },
        { defenseStat: 7, armorValue: 2, useGuard: true }
      );
      assert.equal(minorRes.outcome, "ATTACKER_SUCCESS");
      assert.equal(minorRes.margin, 3);
      assert.equal(minorRes.tier, "MINOR");
      assert.equal(minorRes.capacityLost, 4);
      assert.equal(minorRes.energyShredded, 2);

      // 2. The Clash (Net Margin exactly 0)
      const clashRes = brutalGM.resolveContestedAttack(
        { attackerStat: 4, weaponValue: 0, fixedRoll: 6 },
        { defenseStat: 3, armorValue: 0, fixedRoll: 7, useGuard: false }
      );
      assert.equal(clashRes.outcome, "CLASH_TIED");
      assert.equal(clashRes.margin, 0);
      assert.equal(clashRes.tier, "NONE");

      // 3. Graze (Margin = 1)
      const grazeRes = brutalGM.resolveContestedAttack(
        { attackerStat: 5, weaponValue: 1, fixedRoll: 5 },
        { defenseStat: 8, armorValue: 2, useGuard: true }
      );
      assert.equal(grazeRes.outcome, "ATTACKER_SUCCESS");
      assert.equal(grazeRes.margin, 1);
      assert.equal(grazeRes.tier, "GRAZE");
      assert.equal(grazeRes.capacityLost, 0);
      assert.equal(grazeRes.energyShredded, 1);

      // 4. Major Injury (Margin 6-9)
      const majorRes = brutalGM.resolveContestedAttack(
        { attackerStat: 6, weaponValue: 2, fixedRoll: 9 },
        { defenseStat: 8, armorValue: 2, useGuard: true }
      );
      assert.equal(majorRes.outcome, "ATTACKER_SUCCESS");
      assert.equal(majorRes.margin, 7);
      assert.equal(majorRes.tier, "MAJOR");
      assert.equal(majorRes.capacityLost, 8);
      assert.equal(majorRes.energyShredded, 4);

      // 5. Critical Injury (Margin 10+)
      const critRes = brutalGM.resolveContestedAttack(
        { attackerStat: 6, weaponValue: 3, fixedRoll: 12 },
        { defenseStat: 8, armorValue: 2, useGuard: true }
      );
      assert.equal(critRes.outcome, "ATTACKER_SUCCESS");
      assert.equal(critRes.margin, 11);
      assert.equal(critRes.tier, "CRITICAL");
      assert.equal(critRes.capacityLost, 12);
      assert.equal(critRes.energyShredded, 6);

      // 6. Defender Victory (Margin < 0)
      const defRes = brutalGM.resolveContestedAttack(
        { attackerStat: 3, weaponValue: 1, fixedRoll: 4 },
        { defenseStat: 8, armorValue: 2, useGuard: true }
      );
      assert.equal(defRes.outcome, "DEFENDER_SUCCESS");
      assert.equal(defRes.margin, -2);
      assert.equal(defRes.tier, "NONE");
      assert.equal(defRes.capacityLost, 0);
      assert.equal(defRes.energyShredded, 0);
    });

    it("matches Canon/04 calendar constants and Canon/06 12 Dragon Sacred Groves", async () => {
      assert.equal(DAYS_PER_YEAR, 589);
      assert.equal(DAYS_PER_DRAGON_MONTH, 48);
      assert.equal(SHADOWFALL_DAYS, 13);

      const canonicalMonthNames = [
        "Nexar", "Massis", "Motom", "Fluxen", "Vitan", "Lexis",
        "Ration", "Ordis", "Luxen", "Omin", "Aurum", "Anum",
      ];
      for (let i = 0; i < 12; i++) {
        const month = DRAGON_MONTHS[i];
        assert.equal(month?.name, canonicalMonthNames[i], `Month #${i + 1} name mismatch`);
      }

      const grovesRes = await pool.query(`SELECT dragon_name, power_domain FROM sim_sacred_groves ORDER BY id ASC`);
      const expectedDragons = [
        { name: "Eldra", domain: "Ratio" },
        { name: "Vecelo", domain: "Motus" },
        { name: "Lophex", domain: "Lux" },
        { name: "Sevrath", domain: "Omen" },
        { name: "Grolak", domain: "Anumis" },
        { name: "Gavusrix", domain: "Vita" },
        { name: "Stagus", domain: "Ordo" },
        { name: "Carulkem", domain: "Nexus" },
        { name: "Virantor", domain: "Aura" },
        { name: "Ulex", domain: "Flux" },
        { name: "Vahn", domain: "Lex" },
        { name: "Tiraton", domain: "Mass" },
      ];

      for (const exp of expectedDragons) {
        const match = grovesRes.rows.find((r: any) => r.dragon_name === exp.name && r.power_domain === exp.domain);
        assert.ok(match, `Missing or misaligned Sacred Grove for ${exp.name} (${exp.domain})`);
      }
    });
  });

  describe("BrutalGM Visual Grounding", () => {
    it("generates tactical visual context grounded in terrain, props, and NPCs", () => {
      const gm = new BrutalGameMaster(pool);

      gm.activeProps.set("prop_gate", {
        id: "prop_gate",
        name: "Reinforced Iron Gate Checkpoint",
        pos: [128, 128],
        type: "PROP",
        isDestroyed: false,
        tags: new Set(["iron", "gate", "locked"]),
        hp: 120,
        maxHp: 120,
        description: "Heavy iron portcullis",
      });

      gm.activeNPCs.set("npc_fletcher", {
        id: "npc_fletcher",
        name: "Watch Captain Kenneth Fletcher",
        role: "Garrison Watch Captain",
        faction: "Avian Empire Municipal Guard",
        pos: [128, 126],
        tags: ["Guard", "Officer"],
        hp: 40,
        maxHp: 40,
        disposition: -1,
        alive: true,
        equippedWeapon: "Garrison Halberd",
        equippedArmor: "Riveted Mail",
        memoryNotes: ["Refuses uninspected transit"],
      });

      const dummyGrid = new Uint8Array(256 * 256);
      dummyGrid.fill(4);
      for (let x = 120; x <= 135; x++) {
        dummyGrid[120 * 256 + x] = 5;
      }

      const visualSummary = gm.generateTacticalVisualContext([128, 134], dummyGrid, 0);
      assert.ok(visualSummary.includes("cobblestone pavement"), "Visual context failed to identify cobblestone pavement");
      assert.ok(visualSummary.includes("Reinforced Iron Gate Checkpoint"), "Visual context failed to include Reinforced Iron Gate Checkpoint");
      assert.ok(visualSummary.includes("Watch Captain Kenneth Fletcher"), "Visual context failed to include Watch Captain Kenneth Fletcher");
    });

    it("loads live sim_cell_tags and open storylines into worldTagContext during loadSector", async () => {
      const done = await isolateTest();
      try {
        const burgRes = await pool.query(`SELECT burg_id, cell_id, name FROM sim_burg_economy LIMIT 1`);
        assert.ok(burgRes.rows.length > 0, "Expected at least one burg in sim_burg_economy");
        const { cell_id: cellId, name: burgName } = burgRes.rows[0] as { burg_id: number; cell_id: number; name: string };

        await pool.query(
          `INSERT INTO sim_cell_tags (cell_id, z_layer, tags)
           VALUES ($1, 0, $2::jsonb)
           ON CONFLICT (cell_id, z_layer) DO UPDATE SET tags = EXCLUDED.tags`,
          [cellId, JSON.stringify(["#BlackMarketGrain", "@exp:#BlackMarketGrain:999", "#BorderSkirmish"])]
        );

        await pool.query(
          `INSERT INTO storylines (scale, scope_cells, cell_id, question, stakes, state, rule_id, hook)
           VALUES ('thread', ARRAY[$1::int], $1, 'Who runs the illicit grain barge?', 'Burg starvation or watch crackdown', 'open', 'CIT_BLACK_MARKET_GRAIN', $2::jsonb)`,
          [cellId, JSON.stringify({ title: `Black-Market Grain Ring in ${burgName}`, tags: ["#BlackMarketGrain", "#Smuggler"] })]
        );

        const gm = new BrutalGameMaster(pool);
        const context: any = {
          cellId,
          biomeName: "Temperate",
          isWarzone: false,
          isFamine: true,
          chaosRadiation: 0.1,
          infrastructureMask: 1,
        };
        const injected = await gm.loadSector(context, 42);

        assert.ok(injected.worldTagContext, "Expected worldTagContext on InjectedWorldState");
        assert.ok(context.worldTagContext, "Expected worldTagContext on SectorContext");
        assert.ok(injected.worldTagContext.activeEnvironmentTags.includes("#BlackMarketGrain"));
        assert.ok(injected.worldTagContext.activeEnvironmentTags.includes("#BorderSkirmish"));
        assert.ok(!injected.worldTagContext.activeEnvironmentTags.some((t) => t.startsWith("@exp:")));
        assert.ok(injected.worldTagContext.activeStoryHooks.some((h) => h.includes("Black-Market Grain Ring")));
        assert.ok(injected.worldTagContext.promptSummary.includes("Contraband grain sacks"));
        assert.ok(injected.props.some((p) => p.id === "prop_contraband_grain"), "Expected contraband grain prop when #BlackMarketGrain is active");
      } finally {
        await done();
      }
    });
  });

  describe("Tactical Environmental Affordances & Aftermath Reasoning", () => {
    it("discovers tactical affordances and resolves physical cascades via TagMatrixEngine", () => {
      const oakTable = { name: "Heavy Oak Dining Table", tags: ["table", "wood", "heavy"] };
      const chandelier = { name: "Iron Chandelier", tags: ["chandelier", "iron", "hanging"] };
      const beerBarrel = { name: "Stout Ale Barrel", tags: ["barrel", "wood", "heavy"] };
      const clayMug = { name: "Earthenware Tavern Mug", tags: ["mug", "ceramic", "fragile"] };
      const wallTorch = { name: "Pitch Wall Torch", tags: ["torch", "fire", "illuminated"] };
      const oakDoor = { name: "Reinforced Cell Door", tags: ["door", "wood", "iron"] };

      assert.ok(getAvailableActionsForTarget(oakTable).some((a) => a.verb === "FLIP_TABLE"));
      assert.ok(getAvailableActionsForTarget(chandelier).some((a) => a.verb === "SWING_CHANDELIER"));
      assert.ok(getAvailableActionsForTarget(beerBarrel).some((a) => a.verb === "PUSH_OBJECT"));
      assert.ok(getAvailableActionsForTarget(clayMug).some((a) => a.verb === "THROW_IMPROVISED"));
      assert.ok(getAvailableActionsForTarget(wallTorch).some((a) => a.verb === "SNUFF_FLAME" || a.verb === "SNUFF"));
      assert.ok(getAvailableActionsForTarget(oakDoor).some((a) => a.verb === "BARRICADE_WAY"));

      // Flip table
      const tableObj: TaggedObject = {
        id: "prop_table_01",
        name: "Tavern Table",
        type: "PROP",
        tags: new Set(["table", "flippable", "standing", "wood"]),
        pos: [10, 10],
        hp: 20,
        maxHp: 20,
        isDestroyed: false,
      };
      const flipResult = TagMatrixEngine.resolveInteraction("Patrick", "FLIP_TABLE", tableObj, ["might"]);
      assert.equal(flipResult.status, "SUCCESS");
      assert.ok(tableObj.tags.has("cover_half"));
      assert.ok(tableObj.tags.has("overturned"));
      assert.ok(!tableObj.tags.has("standing"));

      // Swing chandelier
      const chandelierObj: TaggedObject = {
        id: "prop_chandelier_01",
        name: "Grand Chandelier",
        type: "PROP",
        tags: new Set(["chandelier", "swingable", "iron"]),
        pos: [15, 15],
        hp: 15,
        maxHp: 15,
        isDestroyed: false,
      };
      const enemyGuard: TaggedObject = {
        id: "npc_guard_01",
        name: "Garrison Sentry",
        type: "NPC",
        tags: new Set(["hostile", "standing"]),
        pos: [16, 15],
        hp: 12,
        maxHp: 12,
        isDestroyed: false,
      };
      const swingResult = TagMatrixEngine.resolveInteraction(
        "Patrick",
        "SWING_CHANDELIER",
        chandelierObj,
        ["reflex", "acrobatics"],
        [enemyGuard]
      );
      assert.equal(swingResult.status, "SUCCESS");
      assert.ok(enemyGuard.tags.has("prone"), "Nearby enemy sentry was not knocked prone by swinging dropkick.");
      assert.ok(
        swingResult.cascades.some((c) => c.targetId === "npc_guard_01" && (c.damage || 0) > 0),
        "No momentum damage applied to enemy guard in cascade."
      );

      // Push rolling hazard
      const barrelObj: TaggedObject = {
        id: "prop_barrel_01",
        name: "Heavy Ironwood Barrel",
        type: "PROP",
        tags: new Set(["barrel", "pushable", "wood"]),
        pos: [20, 20],
        hp: 25,
        maxHp: 25,
        isDestroyed: false,
      };
      const thug: TaggedObject = {
        id: "npc_thug_01",
        name: "Dockside Thug",
        type: "NPC",
        tags: new Set(["hostile", "standing"]),
        pos: [22, 20],
        hp: 10,
        maxHp: 10,
        isDestroyed: false,
      };
      const pushResult = TagMatrixEngine.resolveInteraction("Patrick", "PUSH_OBJECT", barrelObj, ["might", "force"], [thug]);
      assert.equal(pushResult.status, "SUCCESS");
      assert.ok(thug.tags.has("prone"), "Dockside thug was not knocked prone by rolling barrel.");

      // Snuff flame
      const torchObj: TaggedObject = {
        id: "prop_torch_01",
        name: "Iron Wall Torch",
        type: "PROP",
        tags: new Set(["torch", "snuffable", "burning", "illuminated"]),
        pos: [30, 30],
        hp: 5,
        maxHp: 5,
        isDestroyed: false,
      };
      const playerInRoom: TaggedObject = {
        id: "player_patrick",
        name: "Patrick",
        type: "PLAYER",
        tags: new Set(["standing"]),
        pos: [32, 30],
        hp: 20,
        maxHp: 20,
        isDestroyed: false,
      };
      const snuffResult = TagMatrixEngine.resolveInteraction(
        "Patrick",
        "SNUFF_FLAME",
        torchObj,
        ["snuff", "douse"],
        [playerInRoom]
      );
      assert.equal(snuffResult.status, "SUCCESS");
      assert.ok(!torchObj.tags.has("burning"));
      assert.ok(torchObj.tags.has("snuffed"));
      assert.ok(playerInRoom.tags.has("concealed_in_shadow"), "Nearby actor was not concealed in shadow after torch snuffed.");
    });

    it("generates AI Director aftermath forensic tags, loot, and Rule 7 follow-up threads", async () => {
      const done = await isolateTest();
      try {
        await ensureThreadTable(pool);

        const realAgentRes = await pool.query(`SELECT id, name FROM sim_agents LIMIT 1`);
        const realAgentId = String(realAgentRes.rows[0].id);

        const testCellId = 30627;
        const testRx = 50;
        const testRy = 50;

        await pool.query(`DELETE FROM sim_threads WHERE cell_id = $1 AND rx = $2 AND ry = $3`, [testCellId, testRx, testRy]);
        await ensureFixtureLayer(testCellId, testRx, testRy);

        await pool.query(
          `UPDATE sim_sector_layers
           SET npcs = $1, props = $2
           WHERE cell_id = $3 AND rx = $4 AND ry = $5 AND z_layer = 0`,
          [
            JSON.stringify([
              {
                id: realAgentId,
                name: "Doran Iron-Bender",
                role: "Blacksmith",
                alive: true,
                tags: ["civilian", "artisan", "#InCustody"],
              },
            ]),
            JSON.stringify([
              {
                id: realAgentId,
                name: "Holding Cell Cage",
                tags: ["iron", "cage"],
              },
            ]),
            testCellId,
            testRx,
            testRy,
          ]
        );

        const seededThread = await createThread(pool, {
          question: "Will the captive blacksmith withstand martial interrogation?",
          stakes: "Under martial law, the artisan will be executed unless liberated.",
          actor_ids: [realAgentId],
          cell_id: testCellId,
          rx: testRx,
          ry: testRy,
          clock: 3,
          clock_max: 6,
          created_tick: 1,
          origin: "reaction",
        });

        const resolutionResult = await resolveThreadByParty(pool, {
          threadId: seededThread.id,
          playerOutcome: "SUCCESS",
          resolutionNarrative: "The party breached the lock, disarmed the guards, and escorted Doran to safety.",
          currentTick: 2,
        });

        assert.ok(resolutionResult.aftermath, "Expected aftermath in resolution result, but received undefined.");
        assert.ok(
          resolutionResult.aftermath.forensicTags && resolutionResult.aftermath.forensicTags.length > 0,
          "No forensic tags generated in aftermath."
        );
        assert.ok(
          resolutionResult.aftermath.lootRewards && resolutionResult.aftermath.lootRewards.length > 0,
          "No loot/rewards generated in aftermath."
        );

        const followUpThreadsRes = await pool.query(
          `SELECT * FROM sim_threads WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND state = 'open' AND id != $4`,
          [testCellId, testRx, testRy, seededThread.id]
        );
        assert.ok(followUpThreadsRes.rows.length > 0, "Expected an emergent follow-up thread to be created in sim_threads.");

        const followUpThread = followUpThreadsRes.rows[0];
        assert.ok(followUpThread.actor_ids && followUpThread.actor_ids.length > 0, "Emergent thread has no actor_ids.");
        assert.equal(
          followUpThread.actor_ids[0],
          realAgentId,
          `Emergent thread actor_id ${followUpThread.actor_ids[0]} does not match real database ID ${realAgentId} (Rule 7 violation).`
        );

        const updatedLayerRes = await pool.query(
          `SELECT props FROM sim_sector_layers WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0`,
          [testCellId, testRx, testRy]
        );
        const updatedProps = updatedLayerRes.rows[0]?.props || [];
        const primaryProp = updatedProps[0];
        const hasForensicTag = primaryProp?.tags?.some((t: string) => resolutionResult.aftermath?.forensicTags.includes(t));
        assert.ok(hasForensicTag, "Forensic aftermath tags were not persisted to sector props.");
      } finally {
        await done();
      }
    });
  });

  describe("Meso Layer Calibration, Borders & Ambush Loop", () => {
    it("verifies border stitching, focus cap, quiet ecology calibration, and convoy ambush loop", async () => {
      const done = await isolateTest();
      try {
        const landCellsRes = await pool.query(
          `SELECT c.id, c.center_x, c.center_y, b.burg_id, b.name AS burg_name, b.wealth
           FROM sim_cells c
           JOIN sim_burg_economy b ON b.cell_id = c.id
           WHERE c.elevation >= 20
           ORDER BY b.burg_id ASC
           LIMIT 5`
        );
        assert.ok(landCellsRes.rows.length >= 4, "Expected >= 4 land burg cells");
        const focusCellId = Number(landCellsRes.rows[0].id);
        const burgId = Number(landCellsRes.rows[0].burg_id);

        // 1. Border stitching + 7-cell region cap
        const dummyA = {
          cellId: 101,
          centerX: 100,
          centerY: 100,
          mapData: new Uint8Array(10000),
          infraMap: new Uint8Array(10000),
          neighbors: {} as any,
        };
        const dummyB = {
          cellId: 102,
          centerX: 130,
          centerY: 100,
          mapData: new Uint8Array(10000),
          infraMap: new Uint8Array(10000),
          neighbors: {} as any,
        };
        dummyA.mapData[42 * 100 + 99] = 2;
        dummyA.infraMap[42 * 100 + 99] = 1;
        dummyB.mapData[55 * 100 + 0] = 3;
        const pairs = stitchRegionBorders([dummyA, dummyB]);
        assert.ok(pairs.some((p) => p.kind === "road"), "Expected stitched road crossing");
        assert.ok(pairs.some((p) => p.kind === "river"), "Expected stitched river crossing");
        const joinedRoad = pairs.find((p) => p.kind === "road")!;
        assert.equal(dummyA.mapData[joinedRoad.coord * 100 + 99], 2);
        assert.equal(dummyB.mapData[joinedRoad.coord * 100 + 0], 2);

        const built = await buildRegion(pool, focusCellId);
        assert.ok(built.cellIds.length >= 2 && built.cellIds.length <= MAX_CELLS_PER_REGION, `Ring size=${built.cellIds.length}`);

        // 2. Focus persistence, entity-backed agents, rebuild & active cap
        const focused = await focusRegion(pool, focusCellId);
        assert.ok(focused.agentsCount >= 1, "Expected entity-backed meso agents loaded");
        const mesoEntities = await pool.query(
          `SELECT COUNT(*)::int AS c FROM entities WHERE cell_id = ANY($1::int[]) AND lod = 'meso'`,
          [focused.record.cell_ids]
        );
        assert.ok(Number(mesoEntities.rows[0].c) >= 1, "Focused region must update entity LOD to 'meso'");

        const rebuilt = await rebuildFocusedRegions(pool);
        assert.equal(rebuilt.length, 1);
        assert.deepEqual(rebuilt[0]!.cellIds, focused.record.cell_ids, "Rebuild from DB must match focused ring");

        await focusRegion(pool, Number(landCellsRes.rows[1].id));
        await focusRegion(pool, Number(landCellsRes.rows[2].id));
        let capBlocked = false;
        try {
          await focusRegion(pool, Number(landCellsRes.rows[3].id));
        } catch (e: any) {
          if (String(e.message).includes("Max active focused regions")) capBlocked = true;
        }
        assert.equal(capBlocked, true, `Expected MAX_ACTIVE_REGIONS=${MAX_ACTIVE_REGIONS} cap enforcement`);
        await unfocusRegion(pool, Number(landCellsRes.rows[1].id));
        await unfocusRegion(pool, Number(landCellsRes.rows[2].id));

        // 3. Quiet ecology calibration within +/-5% against macro formula + no double-counting
        const calCells = [
          { id: 9001, center_x: 500, center_y: 500, eco_plants: 50, eco_prey: 45, eco_predators: 15, eco_apex: 5, eco_blight: 0, eco_max: 100 },
        ];
        const macroDeltas = stepEcology(
          {
            active: true,
            tick: DAYS_PER_WEEK,
            season: "Greenspan",
            loreDate: "Test",
            dragonDomain: "Ordo",
            dragonName: "Thalor",
            moonPhase: "The Halo",
            isPeakChaos: false,
            cells: calCells,
            burgs: [],
            chaosZones: [],
            groves: [],
          },
          { random: () => 0.5 }
        );
        const bulk = macroDeltas.find((d) => d.kind === "ecology.setCells") as any;
        assert.ok(bulk && bulk.cellIds.includes(9001), "Expected macro ecology to update cell 9001");
        const k = bulk.cellIds.indexOf(9001);
        const macroSet = { fields: { eco_plants: bulk.plants[k], eco_prey: bulk.prey[k], eco_predators: bulk.predators[k] } };

        const mesoState = {
          tick: 1,
          season: "Greenspan",
          loreDate: "Test",
          cells: [{ cellId: 9001, ecoPlants: 50, ecoPrey: 45, ecoPredators: 15, ecoApex: 5, ecoBlight: 0, ecoMax: 100 }],
          burgs: [],
          agents: [],
        };
        for (let d = 1; d <= DAYS_PER_WEEK; d++) {
          const out = stepMesoDay(mesoState, { seed: "calib", tick: d });
          mesoState.cells = out.finalCells;
        }
        const mc = mesoState.cells[0]!;
        const relErr = (a: number, b: number) => Math.abs(a - b) / Math.max(1, Math.abs(b));
        assert.ok(relErr(mc.ecoPlants, macroSet.fields.eco_plants) <= 0.05, `Plants drift: meso=${mc.ecoPlants} macro=${macroSet.fields.eco_plants}`);
        assert.ok(relErr(mc.ecoPrey, macroSet.fields.eco_prey) <= 0.05, `Prey drift: meso=${mc.ecoPrey} macro=${macroSet.fields.eco_prey}`);
        assert.ok(relErr(mc.ecoPredators, macroSet.fields.eco_predators) <= 0.05, `Pred drift: meso=${mc.ecoPredators} macro=${macroSet.fields.eco_predators}`);

        const directSkip = stepEcology(
          {
            active: true,
            tick: DAYS_PER_WEEK,
            season: "Greenspan",
            loreDate: "Test",
            dragonDomain: "Ordo",
            dragonName: "Thalor",
            moonPhase: "The Halo",
            isPeakChaos: false,
            cells: calCells,
            burgs: [],
            chaosZones: [],
            groves: [],
          },
          { random: () => 0.5, skipCellIds: new Set([9001]) }
        );
        assert.equal(directSkip.filter((d: any) => d.kind === "ecology.setCells" && d.cellIds.includes(9001)).length, 0, "stepEcology must skip focused cell");

        const ecoOf = async () => {
          const r = (await pool.query(`SELECT eco_plants, eco_prey FROM sim_cells WHERE id = $1`, [focusCellId])).rows[0];
          return `${Number(r.eco_plants)}/${Number(r.eco_prey)}`;
        };
        const cellBeforeTick = await ecoOf();
        const tickRes = await executeMasterTick();
        assert.equal(tickRes.status, "success");
        assert.ok(typeof tickRes.timings.mesoRegions === "number", "Expected mesoRegions step in focused master tick");
        const cellAfterTick = await ecoOf();
        assert.notEqual(cellAfterTick, cellBeforeTick, "Focused meso cell should update hourly over the day");

        // 4. Convoy ambush inside focused region
        const startWealth = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].wealth);
        await pool.query(`UPDATE sim_burg_economy SET wealth = GREATEST(wealth, 1000), food = GREATEST(food, 500) WHERE burg_id = $1`, [burgId]);
        const wealthBase = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].wealth);

        let citRow = (await pool.query(`SELECT citizen_id FROM population_demographics WHERE settlement_id = $1 AND life_stage = 'ADULT' ORDER BY citizen_id ASC LIMIT 1`, [burgId])).rows[0];
        if (!citRow) {
          const prom = await promoteFromCohort(pool, burgId, { ageBand: "ADULT", allegiance: "CIVILIAN" }, "meso_cal_merchant", 1);
          if (prom) citRow = { citizen_id: prom.citizenId };
        }
        const goodRow = (await pool.query(`SELECT id FROM sim_goods ORDER BY id ASC LIMIT 1`)).rows[0];
        const merchantId = Number(citRow?.citizen_id || 1);
        const goodId = Number(goodRow?.id || 1);
        const goodKey = "grain";
        const goodName = "Sack Grain";

        await pool.query(
          `INSERT INTO sim_agents (name, role, sub_role, faction_id, home_burg_id, location_cell_id, state)
           VALUES ('Durn the Highwayman', 'Outlaw', 'Bandit Raider', NULL, $1, $2, 'ROAMING')`,
          [burgId, focusCellId]
        );
        await pool.query(
          `INSERT INTO sim_trade_shipments (
             source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
             transport_mode, good_id, good_key, good_name, quantity, unit_price,
             total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
             crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
             status, dispatched_tick, eta_ticks
           ) VALUES ($1, $1, 1, 1, 'LAND', $2, $3, $4, 20, 5, 100, 10, 10.0, $5, '[]'::jsonb, 1, $6::jsonb, 0, $7, 'IN_TRANSIT', 1, 5)`,
          [burgId, goodId, goodKey, goodName, merchantId, JSON.stringify([focusCellId]), focusCellId]
        );

        const ambushTick = await executeMasterTick();
        assert.equal(ambushTick.status, "success");
        const wealthAfterAmbush = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].wealth);
        const evAmbush = await pool.query(
          `SELECT COUNT(*)::int AS c FROM sim_events WHERE tick = $1 AND type = 'MESO_CONVOY_AMBUSH' AND cell_id = $2`,
          [ambushTick.currentTick, focusCellId]
        );
        const deskAmbush = await pool.query(
          `SELECT COUNT(*)::int AS c FROM storylines WHERE state = 'proposed' AND rule_id LIKE $1`,
          [`MESO_AMBUSH_${focusCellId}_${ambushTick.currentTick}_%`]
        );
        assert.ok(Number(evAmbush.rows[0].c) >= 1, "Expected MESO_CONVOY_AMBUSH logged in sim_events");
        assert.ok(Number(deskAmbush.rows[0].c) >= 1, "Expected ambush proposal placed on Story Desk");
        assert.ok(wealthAfterAmbush < wealthBase + 50, `Expected ambush cargo impact vs baseline ${wealthBase}, got ${wealthAfterAmbush} (start ${startWealth})`);

        await unfocusRegion(pool, focusCellId, ambushTick.currentTick);
        const wealthAfterUnfocus = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].wealth);
        assert.equal(wealthAfterUnfocus, wealthAfterAmbush, "Macro state must preserve meso cargo loss after unfocusing");
      } finally {
        await done();
      }
    });
  });

  describe("Focused Meso Replay & Multi-Focus Shared Borders", () => {
    it("replays single-focus and overlapping multi-focus regions deterministically with shared-border deduplication", async () => {
      const done = await isolateTest();
      try {
        const pairRes = await pool.query(
          `SELECT a.id AS a_id, b.id AS b_id
           FROM sim_cells a
           JOIN sim_cells b ON b.id > a.id
           WHERE a.elevation >= 20 AND b.elevation >= 20
             AND ((a.center_x - b.center_x)^2 + (a.center_y - b.center_y)^2) BETWEEN 10 AND 900
           ORDER BY a.id ASC, b.id ASC
           LIMIT 1`
        );
        assert.ok(pairRes.rows.length > 0, "Expected two nearby land cells for overlapping multi-focus test");
        const cellA = Number(pairRes.rows[0].a_id);
        const cellB = Number(pairRes.rows[0].b_id);

        const baseCit = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0)::int AS m FROM population_demographics`)).rows[0].m);
        const baseAg = Number((await pool.query(`SELECT COALESCE(MAX(id), 0)::int AS m FROM sim_agents`)).rows[0].m);

        // 1. Single-region focus replay determinism
        const focusA = await focusRegion(pool, cellA);
        const fpA: Record<string, string>[] = [];
        let runTickA = 0;

        for (let i = 0; i < 2; i++) {
          await pool.query("SAVEPOINT meso_replay_single");
          const r = await executeMasterTick();
          runTickA = r.currentTick;
          assert.equal(r.status, "success");
          fpA.push(await worldFingerprint(runTickA, baseCit, baseAg));
          await pool.query("ROLLBACK TO SAVEPOINT meso_replay_single");
        }
        const diffsA = Object.keys(fpA[0]!).filter((k) => fpA[0]![k] !== fpA[1]![k]);
        assert.equal(diffsA.length, 0, `Single focused meso replay differed in: ${diffsA.join(", ")}`);

        // 2. Concurrent multi-focus with overlapping shared borders
        const focusB = await focusRegion(pool, cellB);
        const shared = focusA.record.cell_ids.filter((id) => focusB.record.cell_ids.includes(id));
        assert.ok(shared.length >= 1, "Expected overlapping border cells between adjacent focused rings");
        const sharedCellId = shared[0]!;
        const unionCount = new Set([...focusA.record.cell_ids, ...focusB.record.cell_ids]).size;

        const emittedMulti: Delta[] = [];
        const multiSummary = await runFocusedMesoDay(pool, 99, "Greenspan", "Year 1", (d) => emittedMulti.push(d));
        assert.equal(multiSummary.regionsRun, 2, "Expected 2 active focused regions");
        assert.equal(multiSummary.cellsStepped, unionCount, `Expected union=${unionCount} deduplicated cells, got ${multiSummary.cellsStepped}`);
        const sharedCellSets = emittedMulti.filter((d) => d.kind === "cell.set" && d.cellId === sharedCellId);
        assert.equal(sharedCellSets.length, 1, `Shared border cell ${sharedCellId} must step once, got ${sharedCellSets.length} cell.set deltas`);

        const fpM: Record<string, string>[] = [];
        let runTickM = 0;
        for (let i = 0; i < 2; i++) {
          await pool.query("SAVEPOINT meso_replay_multi");
          const r = await executeMasterTick();
          runTickM = r.currentTick;
          assert.equal(r.status, "success");
          fpM.push(await worldFingerprint(runTickM, baseCit, baseAg));
          await pool.query("ROLLBACK TO SAVEPOINT meso_replay_multi");
        }
        const diffsM = Object.keys(fpM[0]!).filter((k) => fpM[0]![k] !== fpM[1]![k]);
        assert.equal(diffsM.length, 0, `Multi-focus replay differed in: ${diffsM.join(", ")}`);

        await unfocusRegion(pool, cellA);
        const remaining = await getFocusedCellIds(pool);
        assert.equal(remaining.has(sharedCellId), true, "Shared border cell must stay focused while region B remains active");
        await unfocusRegion(pool, cellB);
        assert.equal((await getFocusedCellIds(pool)).size, 0, "All focused cells cleared after unfocusing both regions");
      } finally {
        await done();
      }
    });
  });

  describe("Notable Object Entities & Encounter Round Clock", () => {
    it("separates notable economic/story objects from decorative props", () => {
      assert.equal(isNotableEconomicProp("Royal Granary", ["storage"]), true);
      assert.equal(isNotableEconomicProp("City Treasury Vault", ["locked"]), true);
      assert.equal(isNotableEconomicProp("North Iron Gate", ["gate"]), true);
      assert.equal(isNotableEconomicProp("Blood Altar", ["altar"]), true);
      assert.equal(isNotableEconomicProp("Iron Prisoner Cage", ["cage"]), true);
      assert.equal(isNotableEconomicProp("Wooden Bench", ["wood", "furniture"]), false);
      assert.equal(isNotableEconomicProp("Cobblestone Pavement", ["stone", "floor"]), false);
    });

    it("persists notable object registry/writeback and advances encounter round clock + scheduled events", async () => {
      const done = await isolateTest();
      try {
        const bRes = await pool.query(`SELECT burg_id, cell_id, food FROM sim_burg_economy ORDER BY burg_id ASC LIMIT 1`);
        assert.ok(bRes.rows.length > 0);
        const burgId = Number(bRes.rows[0].burg_id);
        const cellId = Number(bRes.rows[0].cell_id);
        const rx = 51;
        const ry = 51;
        const z = 0;

        await pool.query(`UPDATE sim_burg_economy SET food = GREATEST(food, 1000) WHERE burg_id = $1`, [burgId]);
        const baseFood = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].food);

        // resyncMapCast upserts notable objects into entities and leaves decorative props out
        const granaryId = "prop_test_notable_granary";
        const benchId = "prop_test_decorative_bench";
        const granaryRef = makeObjectEntityRef(cellId, rx, ry, z, granaryId);
        const benchRef = makeObjectEntityRef(cellId, rx, ry, z, benchId);

        const synced = await resyncMapCast(pool, {
          cellId,
          rx,
          ry,
          z,
          burgId,
          npcs: [],
          props: [
            { id: granaryId, name: "Town Granary Store", pos: [110, 120], tags: ["granary", "wood", "flammable"], hp: 80 },
            { id: benchId, name: "Oak Park Bench", pos: [90, 95], tags: ["wood", "furniture"], hp: 20 },
          ],
        });
        const granaryEnt = await pool.query(`SELECT kind, alive FROM entities WHERE ref = $1`, [granaryRef]);
        const benchEnt = await pool.query(`SELECT 1 FROM entities WHERE ref = $1`, [benchRef]);
        assert.equal(granaryEnt.rows[0]?.kind, "object");
        assert.equal(granaryEnt.rows[0]?.alive, true);
        assert.equal(benchEnt.rows.length, 0, "Decorative prop must NOT pollute entities table");
        assert.equal(synced.props[0].entity_ref, granaryRef);

        // writeBackPropChange on notable granary marks entity dead, writes overlay, and docks burg food once
        const burn1 = await writeBackPropChange(pool, {
          prop: { id: granaryId, entity_ref: granaryRef, name: "Town Granary Store", pos: [110, 120], tags: ["granary", "flammable"] },
          change: "burnt",
          cellId,
          rx,
          ry,
          z,
          burgId,
          tick: 5,
          minute: 600,
        });
        assert.equal(burn1.applied, true);
        const burn2 = await writeBackPropChange(pool, {
          prop: { id: granaryId, entity_ref: granaryRef, name: "Town Granary Store", pos: [110, 120], tags: ["granary", "flammable"] },
          change: "burnt",
          cellId,
          rx,
          ry,
          z,
          burgId,
          tick: 5,
          minute: 606,
        });
        assert.equal(burn2.applied, false, "Duplicate burn overlay must be idempotent");

        const granaryDead = await pool.query(`SELECT alive FROM entities WHERE ref = $1`, [granaryRef]);
        const foodAfter = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].food);
        assert.equal(granaryDead.rows[0]?.alive, false, "Burnt notable object entity must be marked alive=false");
        assert.equal(baseFood - foodAfter, 250, "Burnt granary must reduce burg food by 250 once");

        // Encounter round clock (6s/round)
        await pool.query(
          `INSERT INTO sim_agents (name, role, sub_role, faction_id, home_burg_id, location_cell_id, state)
           VALUES ('Watch Patrol #99', 'Patrol', 'Town Watch', 1, $1, $2, 'ACTIVE')`,
          [burgId, cellId]
        );

        const startClock = await readWorldClock(pool);
        const startMin = startClock.minute_of_day;
        let sec = 0;
        let sawAlarm = false;
        let sawReinforce = false;

        for (let round = 1; round <= 10; round++) {
          const step = await advanceEncounterRound(pool, {
            round,
            accumulatedSeconds: sec,
            cellId,
            rx,
            ry,
            z,
            combatLoud: true,
          });
          sec = step.accumulatedSeconds;
          if (round % ALARM_ROUND_INTERVAL === 0 && step.scheduledCount > 0) sawAlarm = true;
          if (round % REINFORCEMENT_ROUND_INTERVAL === 0 && step.scheduledCount > 0) sawReinforce = true;
        }

        assert.equal(sawAlarm, true, `Expected ENCOUNTER_ALARM scheduled on round ${ALARM_ROUND_INTERVAL}`);
        assert.equal(sawReinforce, true, `Expected MESO_REINFORCEMENTS scheduled on round ${REINFORCEMENT_ROUND_INTERVAL}`);
        assert.equal(sec, 0, "10 rounds x 6s = 60s exact minute remainder");

        const endClock = await readWorldClock(pool);
        assert.equal(
          endClock.minute_of_day,
          (startMin + 1) % 1440,
          `Expected minute_of_day=${(startMin + 1) % 1440} after 10 rounds (60s), got ${endClock.minute_of_day}`
        );

        const due = await fireDueScheduledEvents(pool, endClock.tick, 1440);
        assert.ok(
          due.deltas.some((d) => d.kind === "event.log" && d.type === "ENCOUNTER_ALARM"),
          "Scheduled ENCOUNTER_ALARM must convert to event.log delta when due"
        );
        assert.ok(
          due.deltas.some((d) => d.kind === "event.log" && d.type === "MESO_REINFORCEMENTS"),
          "Scheduled MESO_REINFORCEMENTS must convert to event.log delta when due"
        );
        await flushStepDeltas(pool, "test_encounter_clock", endClock.tick, due.deltas, endClock.minute_of_day);
      } finally {
        await done();
      }
    });
  });

  describe("Micro-to-Macro Loop Closure", () => {
    it("writes back NPC/squad/paragon deaths, prop overlays, map cast resync, and session clock ticks", async () => {
      const done = await isolateTest();
      try {
        const calRes = await pool.query(`SELECT MAX(tick)::int AS t FROM sim_calendar`);
        const baseTick = Number(calRes.rows[0]?.t || 1);

        const burgRes = await pool.query(
          `SELECT b.burg_id, b.cell_id, b.food, b.wealth, b.raw_materials, b.pop_null, b.pop_attuned
           FROM sim_burg_economy b
           WHERE EXISTS (SELECT 1 FROM sim_paragons p WHERE p.burg_id = b.burg_id)
             AND (
               (SELECT COUNT(*) FROM population_demographics c WHERE c.settlement_id = b.burg_id AND c.allegiance_status = 'CIVILIAN') >= 3
               OR (SELECT COALESCE(SUM(pc.count), 0) FROM population_cohorts pc WHERE pc.burg_id = b.burg_id AND pc.age_band = 'ADULT' AND pc.allegiance = 'CIVILIAN') >= 10
             )
           ORDER BY b.burg_id ASC
           LIMIT 1`
        );
        const burg = burgRes.rows[0];
        assert.ok(burg, "Need a burg with paragons and citizens for micro write-back test");
        const burgId = Number(burg.burg_id);
        const cellId = Number(burg.cell_id);

        let citRes = await pool.query(
          `SELECT citizen_id, name, profession, is_null, unit_size
           FROM population_demographics
           WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN'
           ORDER BY citizen_id ASC
           LIMIT 3`,
          [burgId]
        );
        for (let i = citRes.rows.length; i < 3; i++) {
          await promoteFromCohort(pool, burgId, { ageBand: "ADULT", allegiance: "CIVILIAN" }, `wb_test:${i}`, baseTick);
        }
        citRes = await pool.query(
          `SELECT citizen_id, name, profession, is_null, unit_size
           FROM population_demographics
           WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN'
           ORDER BY citizen_id ASC
           LIMIT 3`,
          [burgId]
        );
        assert.equal(citRes.rows.length, 3);
        const citMulti = citRes.rows[0];
        const citSingle = citRes.rows[1];
        const citFamine = citRes.rows[2];

        await pool.query(`UPDATE population_demographics SET unit_size = 4 WHERE citizen_id = $1`, [citMulti.citizen_id]);
        await pool.query(`UPDATE population_demographics SET unit_size = 1 WHERE citizen_id = $1`, [citSingle.citizen_id]);
        await pool.query(
          `UPDATE sim_burg_economy
           SET food = 1000, wealth = 2000, pop_null = GREATEST(pop_null, 20), pop_attuned = GREATEST(pop_attuned, 20),
               military_forces = '{"INFANTRY": 3}'
           WHERE burg_id = $1`,
          [burgId]
        );
        const bBefore = (await pool.query(`SELECT food, wealth, pop_null, pop_attuned FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];

        // 1a. Killing a citizen with unit_size > 1
        const multiKill = await writeBackNpcDeath(pool, {
          npc: { id: `npc_citizen_${citMulti.citizen_id}`, name: citMulti.name, pos: [120, 120] },
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          tick: baseTick,
          minute: 15,
          cause: "Test alley ambush",
        });
        assert.equal(multiKill.applied, true);
        const multiRow = (await pool.query(`SELECT unit_size, allegiance_status FROM population_demographics WHERE citizen_id = $1`, [citMulti.citizen_id])).rows[0];
        assert.equal(Number(multiRow.unit_size), 3);
        assert.equal(multiRow.allegiance_status, "CIVILIAN");

        const bAfterMulti = (await pool.query(`SELECT pop_null, pop_attuned FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        if (citMulti.is_null) {
          assert.equal(Number(bAfterMulti.pop_null), Number(bBefore.pop_null) - 1);
        } else {
          assert.equal(Number(bAfterMulti.pop_attuned), Number(bBefore.pop_attuned) - 1);
        }

        const multiRetry = await writeBackNpcDeath(pool, {
          npc: { id: `npc_citizen_${citMulti.citizen_id}`, name: citMulti.name, pos: [120, 120] },
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          tick: baseTick,
          minute: 16,
        });
        assert.equal(multiRetry.applied, false);
        const multiRowRetry = (await pool.query(`SELECT unit_size FROM population_demographics WHERE citizen_id = $1`, [citMulti.citizen_id])).rows[0];
        assert.equal(Number(multiRowRetry.unit_size), 3);

        // 1b. Killing a citizen with unit_size = 1
        const singleKill = await writeBackNpcDeath(pool, {
          npc: { id: `npc_citizen_${citSingle.citizen_id}`, name: citSingle.name, pos: [122, 122] },
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          tick: baseTick,
          minute: 20,
          cause: "Cut down in tavern brawl",
        });
        assert.equal(singleKill.applied, true);
        const singleRow = (await pool.query(`SELECT allegiance_status, cause_of_death FROM population_demographics WHERE citizen_id = $1`, [citSingle.citizen_id])).rows[0];
        assert.equal(singleRow.allegiance_status, "DECEASED");
        assert.equal(singleRow.cause_of_death, "Cut down in tavern brawl");
        const singleEnt = await getEntityByRef(pool, `citizen:${citSingle.citizen_id}`);
        assert.equal(singleEnt?.alive, false);

        // 2. Killing a paragon
        const pRow = (await pool.query(`SELECT id, name FROM sim_paragons WHERE burg_id = $1 ORDER BY id ASC LIMIT 1`, [burgId])).rows[0];
        assert.ok(pRow);
        await ensureEntity(pool, `paragon:${pRow.id}`);
        const pKill = await writeBackNpcDeath(pool, {
          npc: { id: `npc_paragon_${pRow.id}`, name: pRow.name, pos: [128, 128] },
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          tick: baseTick,
          minute: 25,
        });
        assert.equal(pKill.applied, true);
        const pStill = await pool.query(`SELECT 1 FROM sim_paragons WHERE id = $1`, [pRow.id]);
        assert.equal(pStill.rows.length, 0);
        const pEnt = await getEntityByRef(pool, `paragon:${pRow.id}`);
        assert.equal(pEnt?.alive, false);
        assert.equal(
          (await writeBackNpcDeath(pool, {
            npc: { id: `npc_paragon_${pRow.id}`, name: pRow.name, pos: [128, 128] },
            cellId,
            rx: 50,
            ry: 50,
            z: 0,
            tick: baseTick,
          })).applied,
          false
        );

        // 3. Killing a squad member
        const sqKill = await writeBackNpcDeath(pool, {
          npc: { id: `npc_mil_squad_${burgId}_INFANTRY_0`, name: "Watch Infantry Squad #1", pos: [110, 110] },
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          tick: baseTick,
          minute: 30,
        });
        assert.equal(sqKill.applied, true);
        const mfAfter = JSON.parse((await pool.query(`SELECT military_forces FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].military_forces);
        assert.equal(Number(mfAfter.INFANTRY), 2);
        const sqEnt = await getEntityByRef(pool, `squad:${burgId}:INFANTRY:0`);
        assert.equal(sqEnt?.alive, false);

        // 4. Burning granary & looting treasury
        const granary = { id: "prop_granary_main", name: "Burg Main Granary", pos: [90, 90] as [number, number], tags: ["wood", "granary", "structure"], hp: 40, maxHp: 40 };
        const treasury = { id: "prop_treasury_vault", name: "Guild Treasury Vault", pos: [95, 95] as [number, number], tags: ["stone", "treasury", "container", "lootable"], hp: 60, maxHp: 60, inventory: ["Gold Ledger"] };

        const burnOut = await writeBackPropChange(pool, { prop: granary, change: "burnt", cellId, rx: 50, ry: 50, z: 0, tick: baseTick, minute: 35 });
        assert.equal(burnOut.applied, true);
        const burnRetry = await writeBackPropChange(pool, { prop: granary, change: "burnt", cellId, rx: 50, ry: 50, z: 0, tick: baseTick, minute: 36 });
        assert.equal(burnRetry.applied, false);

        const lootOut = await writeBackPropChange(pool, { prop: treasury, change: "looted", cellId, rx: 50, ry: 50, z: 0, tick: baseTick, minute: 40 });
        assert.equal(lootOut.applied, true);

        const bAfterProps = (await pool.query(`SELECT food, wealth FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        assert.equal(Number(bAfterProps.food), Number(bBefore.food) - 250);
        assert.equal(Number(bAfterProps.wealth), Number(bBefore.wealth) - 500);

        const overlays = await loadTileOverlays(pool, cellId, 50, 50, 0);
        const regenerated = applyMapOverlays([granary, treasury], overlays);
        const regenGranary = regenerated.find((p) => p.id === granary.id);
        const regenTreasury = regenerated.find((p) => p.id === treasury.id);
        assert.equal(regenGranary?.isDestroyed, true);
        assert.ok(regenGranary?.tags.includes("burnt"));
        assert.ok(regenTreasury?.tags.includes("looted"));
        assert.ok(!regenTreasury?.tags.includes("lootable"));
        assert.ok(regenerated.some((p) => p.id === `prop_corpse_npc_paragon_${pRow.id}`), "Corpse overlay should be present");

        // 5. Macro tick preserves battle-map deaths
        await executeMasterTick();
        const pRevived = await pool.query(`SELECT 1 FROM sim_paragons WHERE id = $1`, [pRow.id]);
        assert.equal(pRevived.rows.length, 0);
        const sRevived = await pool.query(`SELECT allegiance_status FROM population_demographics WHERE citizen_id = $1`, [citSingle.citizen_id]);
        assert.equal(sRevived.rows[0]?.allegiance_status, "DECEASED");
        assert.equal((await getEntityByRef(pool, `paragon:${pRow.id}`))?.alive, false);
        assert.equal((await getEntityByRef(pool, `citizen:${citSingle.citizen_id}`))?.alive, false);

        // 6. resyncMapCast removes macro-deceased citizen while respecting encounterActive lock
        await pool.query(`UPDATE population_demographics SET allegiance_status = 'DECEASED', cause_of_death = 'Famine' WHERE citizen_id = $1`, [citFamine.citizen_id]);
        const cachedCast = [
          { id: `npc_citizen_${citFamine.citizen_id}`, entity_ref: `citizen:${citFamine.citizen_id}`, name: citFamine.name, alive: true, pos: [100, 100] },
          { id: `npc_citizen_${citMulti.citizen_id}`, entity_ref: `citizen:${citMulti.citizen_id}`, name: citMulti.name, alive: true, pos: [102, 102], memoryNotes: ["Helped party previously"] },
        ];
        const skipped = await resyncMapCast(pool, {
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          npcs: cachedCast,
          props: [granary],
          burgId,
          encounterActive: true,
        });
        assert.equal(skipped.changed, false);
        assert.equal(skipped.npcs.length, 2);

        const synced = await resyncMapCast(pool, {
          cellId,
          rx: 50,
          ry: 50,
          z: 0,
          npcs: cachedCast,
          props: [granary],
          burgId,
          encounterActive: false,
        });
        assert.ok(synced.removedRefs.includes(`citizen:${citFamine.citizen_id}`));
        assert.ok(synced.npcs.some((n) => n.entity_ref === `citizen:${citMulti.citizen_id}`), "Living NPC with party history stays in cast");
        assert.ok(!synced.npcs.some((n) => n.entity_ref === `citizen:${citFamine.citizen_id}`), "Deceased resident vanishes from reopened cast");
        assert.equal(synced.props[0]?.isDestroyed, true);

        // 7. Session time policy: 8 hours = 0 macro ticks, 24 hours = 1 macro tick
        await setClockMode(pool, "session");
        await pool.query(`UPDATE world_clock SET minute_of_day = 0 WHERE id = 1`);
        let tickCalls = 0;
        const clk8 = await advanceSessionMinutes(pool, 480, async () => { tickCalls++; });
        assert.equal(clk8.minute_of_day, 480);
        assert.equal(tickCalls, 0);

        const clk24 = await advanceSessionMinutes(pool, 960, async () => {
          tickCalls++;
          return { currentTick: clk8.tick + 1 };
        });
        assert.equal(clk24.minute_of_day, 0);
        assert.equal(clk24.ticksTriggered, 1);
        assert.equal(tickCalls, 1);
      } finally {
        await done();
      }
    });
  });

  describe("Strict AI Party LLM Error Handling", () => {
    it("throws LlmError in strict mode when disabled or unreachable and preserves offline fallback", async () => {
      const prevStoryLlm = process.env.STORY_LLM;
      const prevOllamaUrl = process.env.OLLAMA_URL;
      const done = await isolateTest();

      try {
        // 1. ollamaGenerateStrict throws LlmError when STORY_LLM=off
        process.env.STORY_LLM = "off";
        await assert.rejects(
          () => ollamaGenerateStrict("Say hi", { stage: "party_intent" }),
          (err: any) => {
            assert.ok(err instanceof LlmError, `Expected LlmError, got ${err}`);
            assert.equal(err.stage, "party_intent");
            assert.match(err.message, /STORY_LLM=off/);
            return true;
          }
        );

        // 2. ollamaGenerateStrict throws LlmError with unreachable URL reason when enabled
        process.env.STORY_LLM = "";
        process.env.OLLAMA_URL = "http://127.0.0.1:1";
        await assert.rejects(
          () => ollamaGenerateStrict("Say hi", { stage: "party_intent", timeoutMs: 2000 }),
          (err: any) => {
            assert.ok(err instanceof LlmError, `Expected LlmError, got ${err}`);
            assert.equal(err.stage, "party_intent");
            assert.match(err.message, /127\.0\.0\.1:1/);
            return true;
          }
        );

        // 3. BrutalGameMaster.executeTurn({ strictLlm: true }) throws LlmError at stage 'intent_parse'
        const gm = new BrutalGameMaster(pool);
        const prop: TaggedObject = {
          id: "prop_test_crate",
          name: "Test Supply Crate",
          type: "PROP",
          pos: [128, 128],
          tags: new Set(["wood", "crate"]),
          hp: 20,
          maxHp: 20,
          isDestroyed: false,
          description: "Wooden crate",
        };
        gm.activeProps.set(prop.id, prop);

        await assert.rejects(
          () =>
            gm.executeTurn({
              actionText: "I inspect the Test Supply Crate",
              playerId: 101,
              playerName: "Harrow Grist",
              playerPos: [128, 128],
              strictLlm: true,
            }),
          (err: any) => {
            assert.ok(err instanceof LlmError, `Expected LlmError, got ${err}`);
            assert.equal(err.stage, "intent_parse");
            return true;
          }
        );

        // 4. Non-strict offline mode still works for automated deterministic tests (STORY_LLM=off)
        process.env.STORY_LLM = "off";
        const nonStrictOut = await gm.executeTurn({
          actionText: "I inspect the Test Supply Crate",
          playerId: 101,
          playerName: "Harrow Grist",
          playerPos: [128, 128],
          strictLlm: false,
        });
        assert.ok(nonStrictOut && typeof nonStrictOut.narrativeResponse === "string", "Non-strict offline mode should still return narrativeResponse");
      } finally {
        if (prevStoryLlm === undefined) delete process.env.STORY_LLM;
        else process.env.STORY_LLM = prevStoryLlm;
        if (prevOllamaUrl === undefined) delete process.env.OLLAMA_URL;
        else process.env.OLLAMA_URL = prevOllamaUrl;
        await done();
      }
    });
  });

  describe("Ostraka Map Parser & Seeded DB Datasets", () => {
    it("parses Ostraka_full.map geometry, entities, and markers accurately", () => {
      const parsed = parseAzgaarMap();
      assert.equal(parsed.width, 6125, `Expected width 6125, got ${parsed.width}`);
      assert.equal(parsed.height, 2496, `Expected height 2496, got ${parsed.height}`);
      assert.equal(parsed.cells.length, 58091, `Expected 58091 cells, got ${parsed.cells.length}`);
      assert.equal(parsed.states.length, 27, `Expected 27 active states, got ${parsed.states.length}`);
      assert.equal(parsed.burgs.length, 189, `Expected 189 burgs, got ${parsed.burgs.length}`);
      assert.equal(parsed.cultures.length, 75, `Expected 75 cultures, got ${parsed.cultures.length}`);
      assert.equal(parsed.religions.length, 42, `Expected 42 religions, got ${parsed.religions.length}`);
      assert.equal(parsed.goods.length, 71, `Expected 71 goods, got ${parsed.goods.length}`);
      assert.equal(parsed.markets.length, 31, `Expected 31 markets, got ${parsed.markets.length}`);
      assert.equal(parsed.deals.length, 3837, `Expected 3837 deals, got ${parsed.deals.length}`);
      assert.equal(parsed.rivers.length, 1625, `Expected 1625 rivers, got ${parsed.rivers.length}`);
      assert.equal(parsed.routes.length, 1685, `Expected 1685 routes, got ${parsed.routes.length}`);
      assert.ok(parsed.markers.length >= 15, `Expected >= 15 markers, got ${parsed.markers.length}`);

      const excelsis = parsed.burgs.find((b) => Number(b.i) === 1);
      assert.ok(excelsis, "Burg #1 (Excelsis Citadel) missing from parsed burgs");
      assert.equal(excelsis.name, "Excelsis Citadel");
      assert.equal(Number(excelsis.cell), 30627);
      assert.equal(Number(excelsis.state), 29);

      const vergeMarker = parsed.markers.find((m) => Number(m.cell) === VERGE_COORD.cell);
      assert.ok(vergeMarker, `Verge marker missing at cell ${VERGE_COORD.cell}`);

      const sevenFallsMarker = parsed.markers.find((m) => Number(m.cell) === 30987);
      assert.ok(sevenFallsMarker, "Seven Falls marker missing at cell 30987");

      const coralCell = parsed.cells[CORAL_CROWN_COORD.cell];
      assert.ok(coralCell && coralCell.geometry, `Coral Crown cell ${CORAL_CROWN_COORD.cell} missing`);

      const cell30627 = parsed.cells[30627];
      assert.ok(cell30627 && cell30627.geometry, "Cell 30627 missing reconstructed Voronoi geometry");
      const poly = JSON.parse(cell30627.geometry);
      assert.equal(poly.type, "Polygon");
      assert.ok(Array.isArray(poly.coordinates?.[0]) && poly.coordinates[0].length >= 4);
    });

    it("matches seeded PostgreSQL Ostraka datasets and Excelsis Citadel slice", async () => {
      const countOf = async (table: string) => {
        const res = await pool.query(`SELECT COUNT(*)::int AS cnt FROM ${table}`);
        return Number(res.rows[0].cnt);
      };

      const mapCells = Number((await pool.query(`SELECT COUNT(*)::int AS cnt FROM sim_cells WHERE id < 58091`)).rows[0].cnt);
      assert.equal(mapCells, 58091, "sim_cells row count mismatch");
      assert.equal(await countOf("sim_burg_economy"), 189, "sim_burg_economy row count mismatch");
      assert.equal(await countOf("sim_cultures"), 75, "sim_cultures row count mismatch");
      assert.equal(await countOf("sim_religions"), 42, "sim_religions row count mismatch");
      assert.equal(await countOf("sim_goods"), 71, "sim_goods row count mismatch");
      assert.equal(await countOf("sim_markets"), 31, "sim_markets row count mismatch");
      assert.equal(await countOf("sim_trade_deals"), 3837, "sim_trade_deals row count mismatch");
      assert.equal(await countOf("sim_rivers"), 1625, "sim_rivers row count mismatch");
      assert.equal(await countOf("sim_roads"), 1685, "sim_roads row count mismatch");
      assert.equal(await countOf("sim_route_graph"), 14984, "sim_route_graph row count mismatch");
      assert.equal(await countOf("sim_faction_units"), 144, "sim_faction_units row count mismatch");
      assert.equal(await countOf("sim_sacred_groves"), 12, "sim_sacred_groves row count mismatch");
      assert.equal(await countOf("sim_chaos_flows"), 12, "sim_chaos_flows row count mismatch");
      assert.ok((await countOf("sim_world_landmarks")) >= 15, "sim_world_landmarks count < 15");

      const dbExcelsisRes = await pool.query(
        `SELECT b.burg_id, b.name, b.cell_id, b.pop_null, b.pop_attuned, f.name AS faction_name
         FROM sim_burg_economy b
         LEFT JOIN sim_cells c ON c.id = b.cell_id
         LEFT JOIN sim_factions f ON f.id = c.faction_id
         WHERE b.burg_id = 1`
      );
      assert.equal(dbExcelsisRes.rows.length, 1, "DB missing Excelsis Citadel (burg_id = 1)");
      const dbExcelsis = dbExcelsisRes.rows[0];
      assert.equal(dbExcelsis.name, "Excelsis Citadel");
      assert.equal(Number(dbExcelsis.cell_id), 30627);
      assert.equal(dbExcelsis.faction_name, "Avian Empire");

      const minPopRes = await pool.query(
        `SELECT MIN(pop_null)::int AS min_null, MIN(pop_attuned)::int AS min_attuned FROM sim_burg_economy`
      );
      assert.ok(Number(minPopRes.rows[0].min_null) >= 24, `Expected pop_null floor >= 24, got ${minPopRes.rows[0].min_null}`);
      assert.ok(Number(minPopRes.rows[0].min_attuned) >= 24, `Expected pop_attuned floor >= 24, got ${minPopRes.rows[0].min_attuned}`);

      const seqRes = await pool.query(`SELECT last_value::int AS lv FROM sim_factions_id_seq`);
      assert.ok(Number(seqRes.rows[0].lv) >= 54, `Expected sim_factions_id_seq >= 54, got ${seqRes.rows[0].lv}`);
    });
  });

  describe("Observer Dashboard API Parity & Hygiene", () => {
    it("verifies Observer UI source hygiene and Ostraka defaults", () => {
      const observerDir = path.resolve(__dirname, "..", "..", "..", "src", "observer");
      const dashSrc = fs.readFileSync(path.join(observerDir, "Dashboard.tsx"), "utf8");
      const modalSrc = fs.readFileSync(path.join(observerDir, "TacticalSandboxModal.tsx"), "utf8");

      assert.ok(!dashSrc.includes("useState<number | null>(19861)"), "Dashboard still defaults to ocean cell 19861");
      assert.ok(dashSrc.includes("useState<number | null>(30627)"), "Dashboard should default focus to Excelsis Citadel (30627)");
      assert.ok(!dashSrc.includes("Sovereign Scute"), "Dashboard still contains stale 'Sovereign Scute' fallback");
      assert.ok(dashSrc.includes("/api/observer/shipments") && dashSrc.includes("/api/observer/threads"), "Dashboard missing shipments or threads endpoint wiring");
      assert.ok(!modalSrc.includes("Osmium"), "TacticalSandboxModal still references retired 'Osmium'");
      assert.ok(dashSrc.includes("lastTickHealth"), "Dashboard missing lastTickHealth state wiring");
      assert.ok(dashSrc.includes('status === "partial"'), "Dashboard missing amber partial-day indicator");
    });

    it("verifies BORDER_WAR sovereign pairing, sectors parity, markets, convoy overlay, and tick health", async () => {
      const done = await isolateTest();
      try {
        // BORDER_WAR crisis resolver uses authentic Ostraka sovereign factions (>= 29)
        const excPair = await resolveBorderWarPair(pool, 30627);
        assert.ok(excPair.myFactionId >= 29 && excPair.enemyFactionId >= 29, `Expected Ostraka faction IDs >= 29, got ${JSON.stringify(excPair)}`);
        assert.notEqual(excPair.myFactionId, excPair.enemyFactionId, "BORDER_WAR paired a faction against itself");

        const neutralCellRes = await pool.query(`SELECT id FROM sim_cells WHERE faction_id IS NULL ORDER BY id ASC LIMIT 1`);
        const neutralCellId = Number(neutralCellRes.rows[0]?.id || 1);
        const neutralPair = await resolveBorderWarPair(pool, neutralCellId);
        assert.ok(neutralPair.myFactionId >= 29 && neutralPair.enemyFactionId >= 29, `Neutral cell fell back outside Ostraka IDs: ${JSON.stringify(neutralPair)}`);
        assert.notEqual(neutralPair.myFactionId, neutralPair.enemyFactionId, "Neutral BORDER_WAR paired same faction");

        // Sectors parity
        const excPopRes = await pool.query(`
          SELECT pop_null, COALESCE(pop_attuned, 0)::int AS pop_attuned,
                 (COALESCE(pop_null, 0) + COALESCE(pop_attuned, 0))::int AS total_pop
          FROM sim_burg_economy WHERE burg_id = 1
        `);
        const ep = excPopRes.rows[0];
        assert.ok(ep && Number(ep.pop_attuned) > 0 && Number(ep.total_pop) > Number(ep.pop_null), "Excelsis total_pop must include pop_attuned");

        const grovesRes = await pool.query(`
          SELECT g.id, g.dragon_name,
                 COALESCE((SELECT COUNT(*)::int FROM sim_agents a WHERE a.role = 'Warden' AND a.target_grove_id = g.id), 0) AS warden_count,
                 COALESCE((SELECT COUNT(*)::int FROM sim_agents a WHERE a.role = 'Cultist' AND a.target_grove_id = g.id), 0) AS cultist_count
          FROM sim_sacred_groves g ORDER BY g.id ASC
        `);
        assert.equal(grovesRes.rows.length, 12, `Expected 12 Dragon Prisons, got ${grovesRes.rows.length}`);
        const totalWardens = grovesRes.rows.reduce((s: number, g: any) => s + Number(g.warden_count), 0);
        assert.ok(totalWardens > 0, "Expected at least some Wardens stationed across Dragon Prisons");

        // Burg stockpile, workforce & 31 regional markets parity
        const excWfMap = await getBurgCohortWorkforce(pool, [1]);
        const excWf = excWfMap.get(1) || {};
        assert.ok((excWf["Merchant Factor"]?.people || 0) > 0 && (excWf["Caravan Drover"]?.people || 0) > 0, "Excelsis workforce missing logistics roles");

        const marketsRes = await pool.query(`SELECT id, center_burg_id, goods FROM sim_markets ORDER BY id`);
        assert.equal(marketsRes.rows.length, 31, `Expected 31 regional markets, got ${marketsRes.rows.length}`);

        // Active convoys overlay & ON_CARAVAN workforce reflection inside rolled-back savepoint
        const tickRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS t FROM sim_calendar`);
        const baseTick = Number(tickRes.rows[0].t) || 1;
        await pool.query("SAVEPOINT observer_convoy_probe");
        await pool.query(`DELETE FROM sim_trade_shipments`);
        const tradeOut = await runSeeded(tickSeed(baseTick + 1), () =>
          runInterFactionTradeEngine(pool, baseTick + 1, "Observer Probe")
        );
        assert.ok(tradeOut.shipmentsDispatched > 0, "Expected at least 1 active convoy dispatched for overlay test");

        const overlayRes = await pool.query(`
          SELECT s.id, s.source_burg_id, s.transport_mode, s.good_name, s.quantity,
                 s.current_cell_id, s.path_cells, p.name AS merchant_name
          FROM sim_trade_shipments s
          LEFT JOIN population_demographics p ON p.citizen_id = s.merchant_citizen_id
          WHERE s.status = 'IN_TRANSIT'
          ORDER BY s.id ASC
        `);
        assert.ok(overlayRes.rows.length > 0, "Shipments overlay query returned 0 IN_TRANSIT convoys");
        const sample = overlayRes.rows[0];
        assert.ok(typeof sample.merchant_name === "string" && sample.merchant_name.length > 0, "Overlay missing real merchant_name");
        assert.ok(Array.isArray(sample.path_cells) && sample.path_cells.length > 1, "Overlay missing route path_cells");

        const onCaravanRes = await pool.query(
          `SELECT COUNT(*) FILTER (WHERE allegiance_status = 'ON_CARAVAN')::int AS away
           FROM population_demographics
           WHERE settlement_id = $1 AND life_stage = 'ADULT'`,
          [sample.source_burg_id]
        );
        assert.ok(Number(onCaravanRes.rows[0].away) >= 2, "Source burg workforce failed to show ON_CARAVAN crew");
        await pool.query("ROLLBACK TO SAVEPOINT observer_convoy_probe");

        // Tick health summary
        const partialHealth = summarizeTickHealth(
          {
            status: "partial",
            currentTick: 12,
            failedAgents: [{ agent: "cartels", error: "deadlock detected" }],
            timings: { calendar: 2.1, weather: 14.4, burgOperations: 87.2, trade: 57.6, chaosFlows: 26.3 },
            queries: { calendar: 2, weather: 5, burgOperations: 46, trade: 29, chaosFlows: 72 },
            totalMs: 412.6,
          },
          "2026-11-24T00:00:00.000Z"
        );
        assert.equal(partialHealth.tick, 12);
        assert.equal(partialHealth.totalMs, 413);
        assert.equal(partialHealth.status, "partial");
        assert.equal(partialHealth.failedAgents.length, 1);
        assert.deepEqual(
          partialHealth.slowestSteps,
          [
            { step: "burgOperations", ms: 87, queries: 46 },
            { step: "trade", ms: 58, queries: 29 },
            { step: "chaosFlows", ms: 26, queries: 72 },
          ],
          "Expected top 3 slowest steps sorted descending with query counts"
        );

        const cleanHealth = summarizeTickHealth({
          status: "success",
          currentTick: 13,
          failedAgents: [],
          timings: { weather: 12, calendar: 1 },
          queries: { weather: 4, calendar: 2 },
          totalMs: 288.2,
        });
        assert.equal(cleanHealth.status, "success");
        assert.equal(cleanHealth.failedAgents.length, 0);
        assert.equal(cleanHealth.slowestSteps.length, 2);
      } finally {
        await done();
      }
    });
  });

  describe("Civic Flags in Tactical Map Gen & Sieges", () => {
    const baseBurg = {
      burg_id: 901,
      name: "Bannerwatch",
      urban_tier: 1,
      wealth: 500,
      unrest: 10,
      pop_null: 800,
      architecture_type: "ASHLAR_STONE",
    };
    const fortifiedBurg = { ...baseBurg, port: true, citadel: true, walls: true, plaza: true, temple: true, shanty: true, is_capital: true };
    const bareBurg = { ...baseBurg, port: false, citadel: false, walls: false, plaza: false, temple: false, shanty: false, is_capital: false };

    it("drives SectorMapGenerator and WardDistrict structures from civic flags", () => {
      const fortMap = generateBurgSectorLayers(fortifiedBurg, "Avian Empire", 30627);
      const bareMap = generateBurgSectorLayers(bareBurg, "Avian Empire", 30627);

      const fortIds = new Set(fortMap.layer0.props.map((p) => p.id));
      const bareIds = new Set(bareMap.layer0.props.map((p) => p.id));

      for (const key of ["walls", "citadel", "plaza", "temple", "port_wharf", "shanty", "capital_seat"]) {
        assert.ok(fortIds.has(`prop_civic_${key}_901`), `Missing fortified prop_civic_${key}_901`);
        assert.ok(!bareIds.has(`prop_civic_${key}_901`), `Unexpected bare prop_civic_${key}_901`);
      }
      assert.ok(countTiles(fortMap.layer0.grid, 2) > countTiles(bareMap.layer0.grid, 2), "Port flag should generate waterfront water tiles");
      assert.deepEqual(fortMap.layer0.features.civicFlags, extractBurgCivicFlags(fortifiedBurg, 1));

      const zero3x3 = () => [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
      const countrysideHood: RegionalNeighborhood = {
        terrain: [
          [1, 1, 1],
          [1, 4, 5],
          [1, 4, 4],
        ],
        infra: [
          [0, 0, 0],
          [0, 1, 2],
          [0, 1, 1],
        ],
        biome: [
          [4, 4, 4],
          [4, 4, 4],
          [4, 4, 4],
        ],
        elevation: [
          [35, 35, 35],
          [35, 35, 35],
          [35, 35, 35],
        ],
        vegetation: zero3x3(),
        chaos: zero3x3(),
      };

      const fortCitadelWard = generateWardDistrictMap({ burg: fortifiedBurg, factionName: "Avian Empire", cellId: 30627, rx: 49, ry: 49, ward: "CITADEL", biomeId: 4, hood: countrysideHood });
      const bareCitadelWard = generateWardDistrictMap({ burg: bareBurg, factionName: "Avian Empire", cellId: 30627, rx: 49, ry: 49, ward: "CITADEL", biomeId: 4, hood: countrysideHood });
      assert.ok(countTiles(fortCitadelWard.grid, TILE.ROCK) > countTiles(bareCitadelWard.grid, TILE.ROCK), "Walls + citadel flags must generate perimeter walls & stone keep");
      assert.ok(fortCitadelWard.props.some((p) => p.id.startsWith("prop_civic_citadel_")), "Expected prop_civic_citadel in fortified CITADEL ward");
      assert.ok(fortCitadelWard.props.some((p) => p.id.startsWith("prop_gate_")), "Expected perimeter wall gate when walls=true");
      assert.ok(!bareCitadelWard.props.some((p) => p.id.startsWith("prop_gate_")), "Expected no perimeter wall gate when walls=false");

      const shantyWard = generateWardDistrictMap({ burg: fortifiedBurg, factionName: "Avian Empire", cellId: 30627, rx: 48, ry: 50, ward: "RESIDENTIAL", biomeId: 4, hood: countrysideHood });
      assert.ok(shantyWard.props.some((p) => p.id.startsWith("prop_civic_shanty_")), "Expected prop_civic_shanty in RESIDENTIAL ward");
      assert.ok(shantyWard.props.some((p) => p.id.startsWith("prop_civic_temple_")), "Expected prop_civic_temple");
      assert.ok(shantyWard.props.some((p) => p.id.startsWith("prop_civic_port_")), "Expected prop_civic_port");
    });

    it("drives live Excelsis #1 vs Whider-Track #153 generation from DB civic flags", async () => {
      const excRow = (await pool.query(`SELECT * FROM sim_burg_economy WHERE burg_id = 1`)).rows[0];
      const whiRow = (await pool.query(`SELECT * FROM sim_burg_economy WHERE burg_id = 153`)).rows[0];
      assert.ok(excRow && whiRow, "Missing Excelsis #1 or Whider-Track #153 in sim_burg_economy");

      const excMap = generateBurgSectorLayers(excRow, "Avian Empire", Number(excRow.cell_id));
      const whiMap = generateBurgSectorLayers(whiRow, "Neutral", Number(whiRow.cell_id));
      const excProps = new Set(excMap.layer0.props.map((p) => p.id));
      const whiProps = new Set(whiMap.layer0.props.map((p) => p.id));
      assert.ok(excProps.has("prop_civic_citadel_1") && excProps.has("prop_civic_walls_1") && excProps.has("prop_civic_capital_seat_1"));
      assert.ok(!whiProps.has("prop_civic_citadel_153") && !whiProps.has("prop_civic_walls_153") && !whiProps.has("prop_civic_capital_seat_153"));
    });

    it("applies siege defense multiplier in resolveCombat", async () => {
      const fortMult = computeSiegeDefenseMultiplier({ walls: true, citadel: true, isCapital: true });
      const bareMult = computeSiegeDefenseMultiplier({ walls: false, citadel: false, isCapital: false });
      assert.equal(fortMult, 1.75);
      assert.equal(bareMult, 1.0);

      const fortRes = await runSeeded(12345, async () =>
        resolveCombat(
          { infantry: 28 },
          { infantry: 20 },
          { defenderFortifications: { walls: true, citadel: true, isCapital: true } }
        )
      );
      const bareRes = await runSeeded(12345, async () =>
        resolveCombat(
          { infantry: 28 },
          { infantry: 20 },
          { defenderFortifications: { walls: false, citadel: false, isCapital: false } }
        )
      );
      assert.ok(fortRes.defenderTotal > bareRes.defenderTotal * 1.6, `Fortified defender score (${fortRes.defenderTotal}) should exceed unfortified (${bareRes.defenderTotal})`);
      assert.equal(bareRes.winner, "ATTACKER", `Unfortified outnumbered defenders should lose under equal tech, got ${bareRes.winner}`);
      assert.equal(fortRes.winner, "DEFENDER", `Fortified defenders behind walls & citadel should hold, got ${fortRes.winner}`);
      assert.ok(Number(fortRes.defenderForces.infantry) > Number(bareRes.defenderForces.infantry), "Fortified defenders should preserve more troops");
    });
  });

  describe("Diagnostics Snapshot API", () => {
    it("GET /api/diagnostics/snapshot returns valid vitals, anomalies, tagCascades, and history JSON", async () => {
      const app = express();
      app.use("/api/diagnostics", diagnosticsRouter);
      const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
      });
      try {
        const addr = server.address();
        assert.ok(addr && typeof addr === "object", "Expected bound server port");
        const res = await fetch(`http://127.0.0.1:${addr.port}/api/diagnostics/snapshot`);
        assert.equal(res.status, 200);
        const body: any = await res.json();

        assert.ok(body.vitals && typeof body.vitals.tick === "number", "Expected vitals.tick");
        assert.ok(typeof body.vitals.loreDate === "string", "Expected vitals.loreDate");
        assert.ok(typeof body.vitals.totalPop === "number", "Expected vitals.totalPop");
        assert.ok(typeof body.vitals.burgCount === "number" && body.vitals.burgCount > 0, "Expected vitals.burgCount > 0");
        assert.ok(body.anomalies && Array.isArray(body.anomalies.burgs) && Array.isArray(body.anomalies.factions), "Expected anomalies arrays");
        assert.ok(body.tagCascades && Array.isArray(body.tagCascades.tags) && Array.isArray(body.tagCascades.recentEvents), "Expected tagCascades arrays");
        assert.ok(Array.isArray(body.history) && body.history.length >= 1, "Expected history array");

        const badStep = await fetch(`http://127.0.0.1:${addr.port}/api/diagnostics/step`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticks: 99 }),
        });
        assert.equal(badStep.status, 400, "Invalid ticks should return 400");

        const burgDetailRes = await fetch(`http://127.0.0.1:${addr.port}/api/diagnostics/burg/1`);
        assert.equal(burgDetailRes.status, 200, "GET /api/diagnostics/burg/1 should return 200");
        const burgDetail: any = await burgDetailRes.json();
        assert.equal(burgDetail.burgId, 1);
        assert.ok(burgDetail.laborTiers && typeof burgDetail.laborTiers.food === "number", "Expected laborTiers breakdown");
        assert.ok(typeof burgDetail.localGrainPrice === "number", "Expected localGrainPrice");
        assert.ok(Array.isArray(burgDetail.activeCooldowns) && Array.isArray(burgDetail.paragons), "Expected activeCooldowns and paragons arrays");
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }

      const appObs = express();
      appObs.use(express.json());
      appObs.use("/api/observer", observerRouter);
      const obsServer = await new Promise<ReturnType<typeof appObs.listen>>((resolve) => {
        const s = appObs.listen(0, "127.0.0.1", () => resolve(s));
      });
      try {
        const addr = obsServer.address();
        assert.ok(addr && typeof addr === "object");
        const badBatch = await fetch(`http://127.0.0.1:${addr.port}/api/observer/batch_ticks`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ count: "abc" }),
        });
        assert.equal(badBatch.status, 400, "Non-numeric batch_ticks count should return 400");
      } finally {
        await new Promise<void>((resolve) => obsServer.close(() => resolve()));
      }

      const slice = await loadSpatialSlice(pool, 30627);
      const tags = slice.mutable.cellTags.get(30627);
      if (tags) {
        assert.ok(!tags.has("undefined"), "loadSpatialSlice must never load 'undefined' into cellTags");
      }
    });

    it("GET /api/regional/scene/:cell_id and POST /api/regional/move return 3-Ring LOD scene and strip hidden corruptionScore", async () => {
      const appReg = express();
      appReg.use(express.json());
      appReg.use("/api/regional", regionalRouter);
      const regServer = await new Promise<ReturnType<typeof appReg.listen>>((resolve) => {
        const s = appReg.listen(0, "127.0.0.1", () => resolve(s));
      });
      try {
        const addr = regServer.address();
        assert.ok(addr && typeof addr === "object");

        const sceneRes = await fetch(`http://127.0.0.1:${addr.port}/api/regional/scene/30627?rx=50&ry=50`);
        assert.equal(sceneRes.status, 200);
        const scene: any = await sceneRes.json();
        assert.equal(scene.cellId, 30627);
        assert.equal(scene.terrain?.width, 100);
        assert.equal(scene.terrain?.height, 100);
        assert.equal(scene.terrain?.mapData?.length, 10000);
        assert.ok(scene.atmosphere && typeof scene.atmosphere.loreDate === "string");
        assert.ok(scene.entities && Array.isArray(scene.entities.paragons));
        for (const p of scene.entities.paragons) {
          assert.equal(p.corruptionScore, undefined, "Hidden paragon corruptionScore must be stripped unless exposed");
        }
        assert.ok(scene.entities.cohortSummary && typeof scene.entities.cohortSummary.food === "number");
        assert.ok(Array.isArray(scene.neighbors) && scene.neighbors.length === 8, "Expected 8-way neighbor portals");
        assert.ok(scene.neighbors[0]?.edgeStrip?.ground?.length > 0, "Expected 12-tile edgeStrip on Ring-1 neighbors");
        assert.ok(Array.isArray(scene.rumors) && scene.rumors.length <= 5);

        const moveRes = await fetch(`http://127.0.0.1:${addr.port}/api/regional/move`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cellId: 30627, rx: 100, ry: 42 }),
        });
        assert.equal(moveRes.status, 200);
        const moved: any = await moveRes.json();
        assert.equal(moved.moved, true);
        assert.equal(moved.dir, "E");
        assert.equal(moved.rx, 0);
        assert.equal(moved.ry, 42);
        assert.notEqual(moved.cellId, 30627);
        assert.equal(moved.scene?.cellId, moved.cellId);
      } finally {
        await new Promise<void>((resolve) => regServer.close(() => resolve()));
      }
    });
  });
});
