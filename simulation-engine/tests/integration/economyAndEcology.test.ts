import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { ensureTestWorldReady } from "../helpers/dbHarness.js";
import pool from "../../src/db/pool.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";
import { getFactionSpecialty } from "../../src/engine/economy/factionSpecialties.js";
import { runBurgOperationsAgent, computeClimateHarvestModifier } from "../../src/engine/agents/burgOperationsAgent.js";
import { updateRegionalMarkets } from "../../src/engine/economy/marketAgent.js";
import { getBurgCohortWorkforce, planRetrainOps, takeProportional } from "../../src/engine/entities/population.js";
import {
  findTradeRoute,
  advanceAlongPath,
  distBetweenCells,
  MAX_CONVOY_STEP_UNITS,
  computeRiverTollForPath,
  ensureRouteGraphCache,
} from "../../src/engine/economy/routeGraphRouter.js";
import { runInterFactionTradeEngine } from "../../src/engine/economy/interFactionTradeEngine.js";
import { openWorldEventThreads } from "../../src/engine/threads/worldThreads.js";
import { validateActorIds } from "../../src/engine/threads/threadEngine.js";
import { runSeeded, tickSeed } from "../../src/engine/rng.js";
import { addCellTags } from "../../src/engine/cellTags.js";
import { promoteFromCohort } from "../../src/engine/lod/promote.js";
import { runFactionPlanningAgent } from "../../src/engine/agents/factionPlanningAgent.js";
import { runWeatherAgent } from "../../src/engine/agents/weatherAgent.js";
import { runCultureReligionAgent } from "../../src/engine/agents/cultureReligionAgent.js";
import {
  buildAdjacency,
  computeMarineGeography,
  MARINE_ZONE_CODES,
  marinePlantCap,
  marinePreyCap,
  marineZone,
  settleNutrients,
  stepNutrients,
  windAt,
  type MarineCellIn,
} from "../../src/engine/marine/geography.js";
import { stepEcology } from "../../src/engine/macro/ecology/step.js";
import type { EcologyCellRow, EcologySnapshot } from "../../src/engine/macro/ecology/load.js";
import { DAYS_PER_WEEK } from "../../src/engine/canon/calendar.js";
import { parseAzgaarMap } from "../../src/db/parseAzgaarMap.js";
import {
  BIOME_WILD_SHARE,
  BUILDING_DAMAGE_SHARE,
  gather,
  HAND_DRAIN_PER_WORKER,
  stockFor,
  wildYieldFactor,
} from "../../src/engine/macro/burgOperations/gathering.js";
import { runPrimaryProduction } from "../../src/engine/macro/burgOperations/production.js";
import type { WorkingBurg } from "../../src/engine/macro/burgOperations/types.js";
import { econPop } from "../../src/engine/macro/burgOperations/types.js";
import {
  BASE_STORE_DAYS,
  buildCapacity,
  canAfford,
  civicEffects,
  coverage,
  pay,
  planProject,
  progressProjects,
  RECIPES,
  staffing,
  startingCivic,
  storeDays,
  tierFromBuildings,
  TIMBER_PER_STONE,
  type Project,
} from "../../src/engine/macro/burgOperations/buildings.js";
import {
  disbandKind,
  footKey,
  garrisonDay,
  garrisonTarget,
  PAY_PER_SOLDIER,
  soldierCount,
  soldiersNeedingHomes,
  SOLDIERS_PER_BARRACKS,
  startingBarracks,
  TRAIN_ARMS,
  TRAIN_WEALTH,
  trainedKind,
} from "../../src/engine/macro/burgOperations/soldiers.js";
import { stepFactionPlanning } from "../../src/engine/macro/factions/step.js";
import {
  boonsFor,
  combatPower,
  conquestPoints,
  CONQUEST_CAP,
  knowledgeLevel,
  LEVEL_POINTS,
  signatureStacks,
  SIGNATURES,
  steadyFactor,
  techTier,
  tierPoints,
} from "../../src/engine/macro/knowledge/rules.js";
import { ARMS_MATERIALS, armedTier, armsUpkeep, keepArms } from "../../src/engine/macro/knowledge/arms.js";
import { knowledgeRoll, stepKnowledge, type KnowledgeSnapshot } from "../../src/engine/macro/knowledge/step.js";
import { resolveCombat } from "../../src/engine/combatEngine.js";
import { scaled } from "../../src/engine/canon/scale.js";
import { aquaticZoneCodes, underseaName, underseaProfile } from "../../src/engine/macro/aquatic/peoples.js";
import { stepBurgExpansion, type BurgExpansionSnapshot } from "../../src/engine/macro/burgExpansion/step.js";
import { placePlots, DISTRICT_WORKERS, OUTPOST_RADIUS, suitability, type Plot } from "../../src/engine/macro/regionalPlots/place.js";
import { needsPlots, plotsWanted, stepRegionalPlots } from "../../src/engine/macro/regionalPlots/step.js";
import { generateRegionTerrain, GROUND, type RegionTerrainInput } from "../../src/engine/maps/regionTerrain.js";
import { MATERIAL_A } from "../../src/engine/macro/burgOperations/housing.js";
import { getProfessionForGood } from "../../src/engine/economy/goodCatalog.js";
import { LAND_GATHERER_TRADES, pickSeaCell, seaProfileFrom, townsKeptOnLand } from "../../src/engine/macro/aquatic/relocate.js";
import { assessLabour, FARM_CREW_MIN, planRecruits, RECRUIT_BOUNTY, spareForRecruits } from "../../src/engine/macro/burgOperations/labour.js";
import {
  ARMS_COIN,
  bestCompany,
  COMPANY_BY_KIND,
  COMPANY_SIZE,
  eligibleCompanies,
  garrisonFor,
  orderSlots,
  PEACE_ARMY_SHARE,
  PEOPLE_PER_ORDER,
  raiseCost,
  reviewArmy,
  splitDisband,
  WAR_ARMY_SHARE,
} from "../../src/engine/macro/military/army.js";
import { RegionalInstance } from "../../src/regional/RegionalInstance.js";
import { stepBurgPopulationLedger, ledgerForBurg } from "../../src/engine/macro/burgOperations/populationLedger.js";
import { scaleBuckets } from "../../src/scripts/reconcileCohorts.js";
import { recruitSplit } from "../../src/engine/macro/cartels/types.js";
import { applyFoodAndTributeFlows, GRAIN_PER_WEALTH, SUBSISTENCE_BASE, SUBSISTENCE_PER_FARM } from "../../src/engine/macro/burgOperations/food.js";
import { evaluateCivicAndCrisisEvents } from "../../src/engine/macro/burgOperations/health.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

describe("Economy, Trade, Ecology & Factions (Integration)", () => {
  before(() => ensureTestWorldReady());

  it("testCitizenEconomy", async () => {
    const done = await isolateTest();
    try {
      async function getStockpile(burgId: number): Promise<Record<string, number>> {
        const res = await pool.query(`SELECT complex_inventory FROM sim_industrial_stockpiles WHERE burg_id = $1`, [burgId]);
        const raw = res.rows[0]?.complex_inventory;
        if (!raw) return {};
        return typeof raw === "string" ? JSON.parse(raw) : raw;
      }

      async function setExcelsisStockpile(inv: Record<string, number>) {
        await pool.query(
          `INSERT INTO sim_industrial_stockpiles (burg_id, complex_inventory)
           VALUES (1, $1::jsonb)
           ON CONFLICT (burg_id) DO UPDATE SET complex_inventory = EXCLUDED.complex_inventory`,
          [JSON.stringify(inv)]
        );
      }

      const tickRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS tick FROM sim_calendar`);
      const baseTick = Number(tickRes.rows[0].tick) || 1;

      // 1. All 26 active sovereign states resolve to their own Ostraka specialty
      const facRes = await pool.query(`SELECT id, name FROM sim_factions WHERE id > 0 ORDER BY id`);
      assert.equal(facRes.rows.length, 26, `Expected 26 sovereign factions, got ${facRes.rows.length}`);
      for (const f of facRes.rows) {
        const spec = getFactionSpecialty(Number(f.id));
        assert.equal(spec.factionId, Number(f.id), `Faction ${f.id} (${f.name}) fell back to specialty ${spec.factionId}`);
        assert.ok(spec.uniqueGoodKey.length > 0);
      }

      // 2. Excelsis Citadel has real profile, map-driven professions, logistics crew, 0 Fishermen, and no fake fallback goods
      const dealColCheck = await pool.query(`SELECT to_market_id FROM sim_trade_deals LIMIT 1`);
      assert.equal(dealColCheck.rows.length, 1, "sim_trade_deals.to_market_id missing or empty");

      const excBurgRes = await pool.query(`SELECT resource_profile FROM sim_burg_economy WHERE burg_id = 1`);
      const profile = typeof excBurgRes.rows[0].resource_profile === "string"
        ? JSON.parse(excBurgRes.rows[0].resource_profile)
        : excBurgRes.rows[0].resource_profile;
      assert.ok(Array.isArray(profile?.primary) && profile.primary.length > 0, "Excelsis missing primary resource_profile");
      assert.ok(
        Array.isArray(profile?.crafted) && profile.crafted.some((c: any) => Number(c.goodId) === 59 && c.key === "arms"),
        "Excelsis resource_profile missing crafted Arms (#59)"
      );

      const wfMap = await getBurgCohortWorkforce(pool, [1]);
      const excWf = wfMap.get(1) || {};
      const missingWpRes = await pool.query(
        `SELECT COUNT(*) FILTER (WHERE life_stage = 'ADULT' AND workplace_type IS NULL)::int AS missing_wp
         FROM population_demographics WHERE settlement_id = 1 AND allegiance_status = 'CIVILIAN'`
      );
      assert.equal(excWf["Fisherman"]?.people || 0, 0, `Landlocked Excelsis should have 0 Fishermen, got ${excWf["Fisherman"]?.people || 0}`);
      assert.ok((excWf["Armorer"]?.people || 0) > 0, "Excelsis missing Armorer adults");
      assert.ok((excWf["Tanner"]?.people || 0) > 0, "Excelsis missing Tanner adults");
      assert.ok((excWf["Woodcutter"]?.people || 0) > 0, "Excelsis missing Woodcutter adults");
      assert.ok(
        (excWf["Merchant Factor"]?.people || 0) > 0 && (excWf["Caravan Drover"]?.people || 0) > 0 && (excWf["Aether-Crew"]?.people || 0) > 0,
        "Excelsis missing logistics crew"
      );
      assert.equal(Number(missingWpRes.rows[0].missing_wp), 0, "Excelsis adults missing workplace_type");

      await pool.query("SAVEPOINT eco_clean_check");
      await runBurgOperationsAgent(pool, baseTick + 1, "CitizenEco Check");
      const excAfterTick = await getStockpile(1);
      assert.ok(!("foraged_food" in excAfterTick), "foraged_food should not be produced");
      assert.ok(!("scrap" in excAfterTick), "scrap should not be produced");
      assert.ok(!("trinkets" in excAfterTick), "trinkets should not be produced");
      assert.ok((excAfterTick.wood || 0) > 0, "Excelsis should hold real wood stock");
      await pool.query("ROLLBACK TO SAVEPOINT eco_clean_check");

      // 3. No worker = no resource (Woodcutters -> wood)
      await pool.query("SAVEPOINT eco_wood_base");
      await setExcelsisStockpile({ wood: 10, iron: 50, coal: 50, leather: 50, grain: 50 });
      await runBurgOperationsAgent(pool, baseTick + 1, "WoodBase");
      const woodBaseInv = await getStockpile(1);
      const woodBaseGain = (woodBaseInv.wood || 0) - 10;
      assert.ok(woodBaseGain > 0, `Expected positive wood gain with living Woodcutters, got ${woodBaseGain}`);
      await pool.query("ROLLBACK TO SAVEPOINT eco_wood_base");

      await pool.query("SAVEPOINT eco_no_woodcutters");
      await setExcelsisStockpile({ wood: 10, iron: 50, coal: 50, leather: 50, grain: 50 });
      await pool.query(`UPDATE population_cohorts SET count = 0 WHERE burg_id = 1 AND age_band = 'ADULT' AND profession = 'Woodcutter'`);
      await pool.query(
        `UPDATE population_demographics SET allegiance_status = 'DECEASED'
         WHERE settlement_id = 1 AND life_stage = 'ADULT' AND profession = 'Woodcutter'`
      );
      await pool.query(`UPDATE sim_burg_economy SET workforce = NULL WHERE burg_id = 1`);
      await runBurgOperationsAgent(pool, baseTick + 1, "NoWoodcutters");
      const noWoodInv = await getStockpile(1);
      assert.ok((noWoodInv.wood || 0) <= 10, `Expected no wood gain when Woodcutters absent, got ${(noWoodInv.wood || 0) - 10}`);
      const recountCheck = await pool.query(`SELECT workforce FROM sim_burg_economy WHERE burg_id = 1`);
      const recountedWf = typeof recountCheck.rows[0].workforce === "string"
        ? JSON.parse(recountCheck.rows[0].workforce)
        : recountCheck.rows[0].workforce;
      const liveWf = (await getBurgCohortWorkforce(pool, [1])).get(1) || {};
      assert.ok(
        (recountedWf === null || (typeof recountedWf === "object" && Number(recountedWf.Woodcutter?.records || 0) === 0)) &&
          Number(liveWf.Woodcutter?.records || 0) === 0,
        `Expected workforce recounted cleanly after invalidation: stored ${JSON.stringify(recountedWf?.Woodcutter)}, cohorts ${JSON.stringify(liveWf.Woodcutter)}`
      );
      await pool.query("ROLLBACK TO SAVEPOINT eco_no_woodcutters");

      // 4. Recipe crafting requires BOTH inputs and living crafters (Armorers -> Arms)
      await pool.query("SAVEPOINT eco_arms_ok");
      await setExcelsisStockpile({ wood: 20, iron: 50, coal: 50, leather: 50, arms: 0 });
      await runBurgOperationsAgent(pool, baseTick + 1, "ArmsOk");
      const armsOkInv = await getStockpile(1);
      assert.ok((armsOkInv.arms || 0) > 0, `Expected Arms crafted when inputs & Armorers present, got ${armsOkInv.arms}`);
      assert.ok((armsOkInv.iron || 0) < 50 && (armsOkInv.coal || 0) < 50, "Expected Iron & Coal consumed for Arms");
      await pool.query("ROLLBACK TO SAVEPOINT eco_arms_ok");

      await pool.query("SAVEPOINT eco_arms_no_iron");
      await setExcelsisStockpile({ wood: 20, iron: 0, bronze: 0, coal: 50, leather: 50, arms: 0 });
      await runBurgOperationsAgent(pool, baseTick + 1, "ArmsNoIron");
      const armsNoIronInv = await getStockpile(1);
      assert.equal(armsNoIronInv.arms || 0, 0, `Expected 0 Arms crafted with 0 Iron/Bronze, got ${armsNoIronInv.arms}`);
      await pool.query("ROLLBACK TO SAVEPOINT eco_arms_no_iron");

      await pool.query("SAVEPOINT eco_arms_no_crafters");
      await setExcelsisStockpile({ wood: 20, iron: 50, coal: 50, leather: 50, arms: 0 });
      await pool.query(`UPDATE population_cohorts SET count = 0 WHERE burg_id = 1 AND age_band = 'ADULT' AND profession = 'Armorer'`);
      await pool.query(
        `UPDATE population_demographics SET allegiance_status = 'DECEASED'
         WHERE settlement_id = 1 AND life_stage = 'ADULT' AND profession = 'Armorer'`
      );
      await pool.query(`UPDATE sim_burg_economy SET workforce = NULL WHERE burg_id = 1`);
      await runBurgOperationsAgent(pool, baseTick + 1, "ArmsNoCrafters");
      const armsNoCraftInv = await getStockpile(1);
      assert.equal(armsNoCraftInv.arms || 0, 0, `Expected 0 Arms crafted when all Armorers absent, got ${armsNoCraftInv.arms}`);
      await pool.query("ROLLBACK TO SAVEPOINT eco_arms_no_crafters");

      // 5. High unrest / hindrance reduces worker output proportionally
      await pool.query("SAVEPOINT eco_unrest");
      await pool.query(`UPDATE sim_burg_economy SET unrest = 85 WHERE burg_id = 1`);
      await setExcelsisStockpile({ wood: 10, iron: 50, coal: 50, leather: 50, grain: 50 });
      await runBurgOperationsAgent(pool, baseTick + 1, "RiotHindrance");
      const riotInv = await getStockpile(1);
      const riotWoodGain = (riotInv.wood || 0) - 10;
      assert.ok(riotWoodGain > 0 && riotWoodGain < woodBaseGain, `Expected hindered wood gain < ${woodBaseGain}, got ${riotWoodGain}`);
      await pool.query("ROLLBACK TO SAVEPOINT eco_unrest");

      // 6. All 31 regional markets update prices from real stock + sync sim_commodity_prices
      await pool.query("SAVEPOINT eco_markets");
      const mktOut = await updateRegionalMarkets(pool, baseTick + 7);
      assert.equal(mktOut.marketsUpdated, 31, `Expected 31 markets updated, got ${mktOut.marketsUpdated}`);
      assert.ok(mktOut.commoditiesUpdated > 0, "Expected sim_commodity_prices updated");
      const m1Res = await pool.query(`SELECT goods FROM sim_markets WHERE id = 1`);
      const m1Goods = typeof m1Res.rows[0].goods === "string" ? JSON.parse(m1Res.rows[0].goods) : m1Res.rows[0].goods;
      assert.ok(Number(m1Goods["1"]?.stock) > 0 && Number(m1Goods["1"]?.price) > 0, "Market #1 Wood stock/price missing");
      const cpRes = await pool.query(`SELECT commodity, global_supply FROM sim_commodity_prices WHERE commodity IN ('wood', 'grain')`);
      for (const row of cpRes.rows) {
        assert.ok(Number(row.global_supply) > 0, `sim_commodity_prices global_supply=0 for ${row.commodity}`);
      }
      await pool.query("ROLLBACK TO SAVEPOINT eco_markets");
    } finally {
      await done();
    }
  });

  it("testCitizenLogistics", async () => {
    const done = await isolateTest();
    try {
      async function getInv(burgId: number): Promise<Record<string, number>> {
        const r = await pool.query(`SELECT complex_inventory FROM sim_industrial_stockpiles WHERE burg_id = $1`, [burgId]);
        const raw = r.rows[0]?.complex_inventory;
        if (!raw) return {};
        return typeof raw === "string" ? JSON.parse(raw) : raw;
      }

      async function pickCrew(burgId: number, modeProf: "Caravan Drover" | "Sailor" | "Aether-Crew") {
        let m = await pool.query(
          `SELECT citizen_id FROM population_demographics
           WHERE settlement_id = $1 AND life_stage = 'ADULT' AND allegiance_status = 'CIVILIAN'
             AND profession IN ('Merchant Factor', 'Merchant Trader')
           ORDER BY citizen_id ASC LIMIT 1`,
          [burgId]
        );
        if (!m.rows[0]) {
          const pm =
            (await promoteFromCohort(pool, burgId, { profession: "Merchant Factor", ageBand: "ADULT", allegiance: "CIVILIAN" }, `testlog:m:${burgId}:${modeProf}`, 1)) ||
            (await promoteFromCohort(pool, burgId, { profession: "Merchant Trader", ageBand: "ADULT", allegiance: "CIVILIAN" }, `testlog:mt:${burgId}:${modeProf}`, 1));
          if (pm) m = { rows: [{ citizen_id: pm.citizenId }] } as any;
        }
        let c = await pool.query(
          `SELECT citizen_id FROM population_demographics
           WHERE settlement_id = $1 AND life_stage = 'ADULT' AND allegiance_status = 'CIVILIAN'
             AND profession = $2
           ORDER BY citizen_id ASC LIMIT 1`,
          [burgId, modeProf]
        );
        if (!c.rows[0]) {
          const pc = await promoteFromCohort(pool, burgId, { profession: modeProf, ageBand: "ADULT", allegiance: "CIVILIAN" }, `testlog:c:${burgId}:${modeProf}`, 1);
          if (pc) c = { rows: [{ citizen_id: pc.citizenId }] } as any;
        }
        if (!m.rows[0] || !c.rows[0]) return null;
        return { merchantId: Number(m.rows[0].citizen_id), crewId: Number(c.rows[0].citizen_id) };
      }

      const calRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS tick FROM sim_calendar`);
      const baseTick = Number(calRes.rows[0].tick) || 1;

      // 1. Route-graph LAND, SEA, AIR paths + discrete single-tick step <= 65 units
      const landPlan = await findTradeRoute(pool, {
        fromCellId: 30627,
        toCellId: 28002,
        allowedModes: ["LAND"],
      });
      assert.ok(landPlan && landPlan.pathCells.length > 5, "Expected LAND route from Excelsis to Peculiurus Spire");

      const airPlan = await findTradeRoute(pool, {
        fromCellId: 30627,
        toCellId: 1192,
        allowedModes: ["AIR"],
      });
      assert.ok(airPlan && airPlan.mode === "AIR" && airPlan.pathCells.length > 5, "Expected AIR route to The Flotilla");

      const portRes = await pool.query(
        `SELECT burg_id, cell_id FROM sim_burg_economy WHERE port = true ORDER BY burg_id LIMIT 12`
      );
      let seaPlan: Awaited<ReturnType<typeof findTradeRoute>> = null;
      for (let i = 0; i < portRes.rows.length && !seaPlan; i++) {
        for (let j = i + 1; j < portRes.rows.length && !seaPlan; j++) {
          const candidate = await findTradeRoute(pool, {
            fromCellId: Number(portRes.rows[i].cell_id),
            toCellId: Number(portRes.rows[j].cell_id),
            allowedModes: ["SEA"],
          });
          if (candidate && candidate.usesSea && candidate.pathCells.length >= 4) {
            seaPlan = candidate;
          }
        }
      }
      assert.ok(seaPlan && seaPlan.usesSea, "Expected a valid SEA route between coastal ports");

      for (const plan of [landPlan, airPlan, seaPlan]) {
        let idx = 0;
        let ticks = 0;
        while (idx < plan.pathCells.length - 1) {
          const step = advanceAlongPath(plan.pathCells, idx, plan.mode);
          assert.ok(step.nextIndex > idx, `${plan.mode} convoy stalled at index ${idx}`);
          const disp = distBetweenCells(plan.pathCells[idx]!, step.nextCellId);
          if (step.visitedCells.length > 1) {
            assert.ok(
              disp <= MAX_CONVOY_STEP_UNITS + 0.01,
              `${plan.mode} multi-hop step moved ${disp.toFixed(2)} > ${MAX_CONVOY_STEP_UNITS}`
            );
          }
          idx = step.nextIndex;
          ticks++;
          assert.ok(ticks < 500, `${plan.mode} convoy exceeded max test ticks`);
        }
        assert.ok(Math.abs(ticks - plan.etaTicks) <= Math.max(3, Math.ceil(plan.etaTicks * 0.45)), "ETA out of range");
      }

      // 2. Zero instant teleport on dispatch + crew status transition (CIVILIAN -> ON_CARAVAN)
      await pool.query("SAVEPOINT logistics_dispatch");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      const preInvRes = await pool.query(`SELECT burg_id, complex_inventory FROM sim_industrial_stockpiles`);
      const preInvMap = new Map<number, Record<string, number>>();
      for (const r of preInvRes.rows) {
        const parsed = typeof r.complex_inventory === "string" ? JSON.parse(r.complex_inventory) : (r.complex_inventory || {});
        preInvMap.set(Number(r.burg_id), parsed);
      }
      const beforeShipRes = await runSeeded(tickSeed(baseTick + 1), () =>
        runInterFactionTradeEngine(pool, baseTick + 1, "Dispatch Check")
      );
      assert.ok(beforeShipRes.shipmentsDispatched > 0, "Expected at least 1 convoy dispatched");

      const activeShips = await pool.query(`SELECT * FROM sim_trade_shipments WHERE status = 'IN_TRANSIT' ORDER BY id ASC`);
      assert.ok(activeShips.rows.length > 0, "Expected IN_TRANSIT rows in sim_trade_shipments");

      const firstShip = activeShips.rows[0];
      const sKey = String(firstShip.good_key);
      const srcId = Number(firstShip.source_burg_id);
      const dstId = Number(firstShip.dest_burg_id);
      const qty = Number(firstShip.quantity);
      const srcInvAfter = await getInv(srcId);
      const dstInvAfter = await getInv(dstId);
      assert.ok(
        (srcInvAfter[sKey] || 0) <= (preInvMap.get(srcId)?.[sKey] || 0) - qty,
        `Source burg ${srcId} failed to escrow ${qty} ${sKey} onto departing caravan`
      );
      assert.equal(
        dstInvAfter[sKey] || 0,
        preInvMap.get(dstId)?.[sKey] || 0,
        `Teleport bug: destination burg ${dstId} received ${sKey} while shipment is still IN_TRANSIT`
      );
      assert.equal(Number(firstShip.current_cell_id), Number(firstShip.path_cells[0]), "Dispatched shipment should start at origin cell");
      const crewIds = [Number(firstShip.merchant_citizen_id), ...(Array.isArray(firstShip.crew_citizen_ids) ? firstShip.crew_citizen_ids.map(Number) : [])];
      assert.ok(crewIds.length >= 2, "Expected merchant + at least 1 crew citizen assigned to shipment");
      const crewCheck = await pool.query(
        `SELECT citizen_id, allegiance_status FROM population_demographics WHERE citizen_id = ANY($1::int[])`,
        [crewIds]
      );
      assert.equal(crewCheck.rows.length, crewIds.length, "Rule 7 violation: non-existent citizen assigned to caravan");
      assert.ok(
        crewCheck.rows.every((r: any) => r.allegiance_status === "ON_CARAVAN"),
        "Assigned caravan crew must transition from CIVILIAN to ON_CARAVAN"
      );
      await pool.query("ROLLBACK TO SAVEPOINT logistics_dispatch");

      // 3. Strict living-crew gating (no Merchant/Drover/Aether/Sailor -> zero dispatch)
      await pool.query("SAVEPOINT logistics_no_crew");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`UPDATE sim_industrial_stockpiles SET complex_inventory = '{"wood": 500, "coal": 0, "iron": 0, "leather": 0}' WHERE burg_id != 24`);
      await pool.query(`UPDATE sim_industrial_stockpiles SET complex_inventory = '{"coal": 900}' WHERE burg_id = 24`);
      await pool.query(
        `UPDATE population_cohorts SET count = 0
         WHERE burg_id = 24 AND profession IN ('Merchant Factor', 'Merchant Trader', 'Caravan Drover', 'Sailor', 'Aether-Crew')`
      );
      await pool.query(
        `UPDATE population_demographics SET allegiance_status = 'DEPARTED'
         WHERE settlement_id = 24 AND profession IN ('Merchant Factor', 'Merchant Trader', 'Caravan Drover', 'Sailor', 'Aether-Crew')`
      );
      await runSeeded(tickSeed(baseTick + 2), () => runInterFactionTradeEngine(pool, baseTick + 2, "NoCrewCheck"));
      const noCrewShips = await pool.query(`SELECT COUNT(*)::int AS c FROM sim_trade_shipments WHERE source_burg_id = 24`);
      assert.equal(Number(noCrewShips.rows[0].c), 0, "Burg 24 dispatched cargo without any living logistics crew!");
      await pool.query("ROLLBACK TO SAVEPOINT logistics_no_crew");

      // 4. Physical arrival delivers cargo, settles wealth & faction tariffs, releases crew
      await pool.query("SAVEPOINT logistics_arrival");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`DELETE FROM sim_fringe_lairs`);
      const foreignRes = await pool.query(
        `SELECT b.burg_id, b.cell_id, b.wealth, COALESCE(c.faction_id, 0)::int AS faction_id
         FROM sim_burg_economy b
         JOIN sim_cells c ON c.id = b.cell_id
         WHERE b.burg_id != 1 AND COALESCE(c.faction_id, 0) > 0 AND c.faction_id != 29
         ORDER BY b.burg_id ASC LIMIT 10`
      );
      let arrivalSource: any = null;
      let arrivalRoute: Awaited<ReturnType<typeof findTradeRoute>> = null;
      let arrivalCrew: { merchantId: number; crewId: number } | null = null;
      for (const cand of foreignRes.rows) {
        const r = await findTradeRoute(pool, { fromCellId: Number(cand.cell_id), toCellId: 30627, allowedModes: ["LAND", "SEA", "AIR"] });
        const prof = r?.mode === "SEA" ? "Sailor" : r?.mode === "AIR" ? "Aether-Crew" : "Caravan Drover";
        const cr = r ? await pickCrew(Number(cand.burg_id), prof) : null;
        if (r && r.pathCells.length >= 2 && cr) {
          arrivalSource = cand;
          arrivalRoute = r;
          arrivalCrew = cr;
          break;
        }
      }
      assert.ok(arrivalSource && arrivalRoute && arrivalCrew, "Failed to find foreign supplier & crew for arrival test");

      await pool.query(`UPDATE sim_burg_economy SET wealth = 500 WHERE burg_id = 1`);
      await pool.query(`UPDATE population_demographics SET allegiance_status = 'ON_CARAVAN' WHERE citizen_id IN ($1, $2)`, [arrivalCrew.merchantId, arrivalCrew.crewId]);
      const excInvBefore = await getInv(1);
      const srcWealthBefore = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [arrivalSource.burg_id])).rows[0].wealth);
      const treasuryBefore = Number((await pool.query(`SELECT treasury FROM sim_factions WHERE id = 29`)).rows[0].treasury);
      const oneHopIdx = arrivalRoute.pathCells.length - 2;
      const shipIns = await pool.query(
        `INSERT INTO sim_trade_shipments (
           source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
           transport_mode, good_id, good_key, good_name, quantity, unit_price,
           total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
           crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
           status, dispatched_tick, eta_ticks
         ) VALUES ($1, 1, $2, 29, $3, 34, 'coal', 'Coal', 12, 8, 100, 12, 7.2, $4, $5::jsonb, 1, $6::jsonb, $7, $8, 'IN_TRANSIT', $9, 1)
         RETURNING id`,
        [
          arrivalSource.burg_id,
          arrivalSource.faction_id,
          arrivalRoute.mode,
          arrivalCrew.merchantId,
          JSON.stringify([arrivalCrew.crewId]),
          JSON.stringify(arrivalRoute.pathCells),
          oneHopIdx,
          arrivalRoute.pathCells[oneHopIdx],
          baseTick,
        ]
      );
      const arrivalShipId = Number(shipIns.rows[0].id);

      await runSeeded(tickSeed(baseTick + 1), () => runInterFactionTradeEngine(pool, baseTick + 1, "Arrival Check"));

      const deliveredRow = (await pool.query(`SELECT status, resolved_tick FROM sim_trade_shipments WHERE id = $1`, [arrivalShipId])).rows[0];
      assert.equal(deliveredRow.status, "DELIVERED", `Expected DELIVERED status, got ${deliveredRow.status}`);
      const excInvAfter = await getInv(1);
      assert.equal((excInvAfter.coal || 0) - (excInvBefore.coal || 0), 12, "Excelsis stockpile did not receive exact delivered coal");
      const srcWealthAfter = Number((await pool.query(`SELECT wealth FROM sim_burg_economy WHERE burg_id = $1`, [arrivalSource.burg_id])).rows[0].wealth);
      const treasuryAfter = Number((await pool.query(`SELECT treasury FROM sim_factions WHERE id = 29`)).rows[0].treasury);
      assert.ok(srcWealthAfter - srcWealthBefore >= 88, "Seller did not receive net gold proceeds on delivery");
      assert.ok(treasuryAfter - treasuryBefore >= 12, "Avian Empire treasury did not receive customs tariff on arrival");
      const relCrew = await pool.query(`SELECT allegiance_status FROM population_demographics WHERE citizen_id IN ($1, $2)`, [arrivalCrew.merchantId, arrivalCrew.crewId]);
      assert.ok(relCrew.rows.every((r: any) => r.allegiance_status === "CIVILIAN"), "Delivered crew did not return to CIVILIAN");
      await pool.query("ROLLBACK TO SAVEPOINT logistics_arrival");

      // 5. Wartime embargo aborts transit & opens valid WORLD_TRADE_CHOKEPOINT thread
      await pool.query("SAVEPOINT logistics_war");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`DELETE FROM sim_threads`);
      await pool.query(`DELETE FROM sim_events WHERE tick = $1`, [baseTick + 1]);
      await pool.query(`UPDATE population_demographics SET allegiance_status = 'ON_CARAVAN' WHERE citizen_id IN ($1, $2)`, [arrivalCrew.merchantId, arrivalCrew.crewId]);

      const fMin = Math.min(29, arrivalSource.faction_id);
      const fMax = Math.max(29, arrivalSource.faction_id);
      await pool.query(
        `DELETE FROM sim_diplomacy WHERE (faction_a_id = $1 AND faction_b_id = $2) OR (faction_a_id = $2 AND faction_b_id = $1)`,
        [fMin, fMax]
      );
      await pool.query(`INSERT INTO sim_diplomacy (faction_a_id, faction_b_id, status, tension) VALUES ($1, $2, 'WAR', 100)`, [fMin, fMax]);

      const warShip = await pool.query(
        `INSERT INTO sim_trade_shipments (
           source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
           transport_mode, good_id, good_key, good_name, quantity, unit_price,
           total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
           crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
           status, dispatched_tick, eta_ticks
         ) VALUES ($1, 1, $2, 29, $3, 34, 'coal', 'Coal', 10, 8, 80, 4, 6.0, $4, $5::jsonb, 0, $6::jsonb, 0, $7, 'IN_TRANSIT', $8, $9)
         RETURNING id`,
        [
          arrivalSource.burg_id,
          arrivalSource.faction_id,
          arrivalRoute.mode,
          arrivalCrew.merchantId,
          JSON.stringify([arrivalCrew.crewId]),
          JSON.stringify(arrivalRoute.pathCells),
          arrivalRoute.pathCells[0],
          baseTick,
          arrivalRoute.etaTicks,
        ]
      );
      const warShipId = Number(warShip.rows[0].id);

      await runSeeded(tickSeed(baseTick + 1), () => runInterFactionTradeEngine(pool, baseTick + 1, "War Embargo Check"));

      const abortedRow = (await pool.query(`SELECT status FROM sim_trade_shipments WHERE id = $1`, [warShipId])).rows[0];
      assert.equal(abortedRow.status, "ABORTED", `Expected WAR to ABORT shipment, got ${abortedRow.status}`);
      await openWorldEventThreads(pool, baseTick + 1);
      const chokeThread = await pool.query(
        `SELECT rule_id, actor_ids FROM sim_threads WHERE cell_id = 30627 AND rule_id = 'WORLD_TRADE_CHOKEPOINT'`
      );
      assert.equal(chokeThread.rows.length, 1, "Expected WORLD_TRADE_CHOKEPOINT thread after wartime embargo");
      const chokeCheck = await validateActorIds(pool, chokeThread.rows[0].actor_ids);
      assert.ok(chokeCheck.valid, `WORLD_TRADE_CHOKEPOINT failed Rule 7 actor check: ${JSON.stringify(chokeCheck)}`);
      await pool.query("ROLLBACK TO SAVEPOINT logistics_war");

      // 6. Syndicate lair interception raids convoy & opens WORLD_CARAVAN_RAID thread
      await pool.query("SAVEPOINT logistics_raid");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`DELETE FROM sim_threads`);
      await pool.query(`DELETE FROM sim_events WHERE tick = $1`, [baseTick + 1]);
      await pool.query(`UPDATE population_demographics SET allegiance_status = 'ON_CARAVAN' WHERE citizen_id IN ($1, $2)`, [arrivalCrew.merchantId, arrivalCrew.crewId]);

      const ambushCell = Number(arrivalRoute.pathCells[1] || arrivalRoute.pathCells[0]);
      const lairIns = await pool.query(
        `INSERT INTO sim_fringe_lairs (faction_id, cell_id, burg_id, lair_type, manpower, heat, inventory)
         VALUES (1, $1, $2, 'TOLL_BLOCKADE', 500, 10, '{}'::jsonb) RETURNING id`,
        [ambushCell, arrivalSource.burg_id]
      );
      const lairId = Number(lairIns.rows[0].id);

      const raidShip = await pool.query(
        `INSERT INTO sim_trade_shipments (
           source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
           transport_mode, good_id, good_key, good_name, quantity, unit_price,
           total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
           crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
           status, dispatched_tick, eta_ticks
         ) VALUES ($1, 1, $2, 29, $3, 4, 'iron', 'Iron', 14, 5, 70, 4, 9.8, $4, $5::jsonb, 0, $6::jsonb, 0, $7, 'IN_TRANSIT', $8, $9)
         RETURNING id`,
        [
          arrivalSource.burg_id,
          arrivalSource.faction_id,
          arrivalRoute.mode,
          arrivalCrew.merchantId,
          JSON.stringify([arrivalCrew.crewId]),
          JSON.stringify(arrivalRoute.pathCells),
          arrivalRoute.pathCells[0],
          baseTick,
          arrivalRoute.etaTicks,
        ]
      );
      const raidShipId = Number(raidShip.rows[0].id);

      await runSeeded(tickSeed(baseTick + 1), () => runInterFactionTradeEngine(pool, baseTick + 1, "Syndicate Raid Check"));

      const raidedRow = (await pool.query(`SELECT status FROM sim_trade_shipments WHERE id = $1`, [raidShipId])).rows[0];
      assert.equal(raidedRow.status, "INTERCEPTED", `Expected INTERCEPTED status after ambush, got ${raidedRow.status}`);
      const lairInvRow = (await pool.query(`SELECT inventory FROM sim_fringe_lairs WHERE id = $1`, [lairId])).rows[0];
      const lairInv = typeof lairInvRow.inventory === "string" ? JSON.parse(lairInvRow.inventory) : lairInvRow.inventory;
      assert.equal(Number(lairInv.iron || 0), 14, "Syndicate lair did not receive plundered Iron");

      await openWorldEventThreads(pool, baseTick + 1);
      const raidThread = await pool.query(
        `SELECT rule_id, actor_ids FROM sim_threads WHERE cell_id = 30627 AND rule_id = 'WORLD_CARAVAN_RAID'`
      );
      assert.equal(raidThread.rows.length, 1, "Expected WORLD_CARAVAN_RAID thread after convoy interception");
      const raidActorCheck = await validateActorIds(pool, raidThread.rows[0].actor_ids);
      assert.ok(raidActorCheck.valid, `WORLD_CARAVAN_RAID failed Rule 7 actor check: ${JSON.stringify(raidActorCheck)}`);
      await pool.query("ROLLBACK TO SAVEPOINT logistics_raid");

      // 7. Intermediate blockade closes graph edge & reroutes convoy along bypass
      await pool.query("SAVEPOINT logistics_reroute");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`DELETE FROM sim_fringe_lairs`);
      await pool.query(`DELETE FROM sim_events WHERE tick = $1`, [baseTick + 1]);

      let rerouteSrc: any = null;
      let rerouteBase: Awaited<ReturnType<typeof findTradeRoute>> = null;
      let blockCellId = 0;
      let blockCellIdx = -1;
      let rerouteCrew: { merchantId: number; crewId: number } | null = null;

      const rerouteCands = await pool.query(
        `SELECT b.burg_id, b.cell_id, COALESCE(c.faction_id, 0)::int AS faction_id
         FROM sim_burg_economy b
         JOIN sim_cells c ON c.id = b.cell_id
         WHERE b.burg_id != 1 AND COALESCE(c.faction_id, 0) > 0 AND c.faction_id != 29
         ORDER BY b.burg_id ASC LIMIT 25`
      );
      for (const cand of rerouteCands.rows) {
        const cr = await pickCrew(Number(cand.burg_id), "Caravan Drover");
        if (!cr) continue;
        const base = await findTradeRoute(pool, { fromCellId: Number(cand.cell_id), toCellId: 30627, allowedModes: ["LAND"] });
        if (!base || base.pathCells.length < 5) continue;
        for (let bi = 1; bi < base.pathCells.length - 1; bi++) {
          const candidateBlock = base.pathCells[bi]!;
          const curCell = base.pathCells[bi - 1]!;
          const alt = await findTradeRoute(pool, {
            fromCellId: curCell,
            toCellId: 30627,
            allowedModes: ["LAND"],
            blockedCells: new Set([candidateBlock]),
          });
          if (alt && alt.pathCells.length > 1 && !alt.pathCells.includes(candidateBlock)) {
            rerouteSrc = cand;
            rerouteBase = base;
            blockCellId = candidateBlock;
            blockCellIdx = bi;
            rerouteCrew = cr;
            break;
          }
        }
        if (rerouteSrc) break;
      }
      assert.ok(rerouteSrc && rerouteBase && blockCellId > 0 && rerouteCrew, "Failed to find a LAND corridor with a clean bypass edge");

      await addCellTags(pool, blockCellId, ["#TradeBlockade"]);
      await pool.query(`UPDATE population_demographics SET allegiance_status = 'ON_CARAVAN' WHERE citizen_id IN ($1, $2)`, [rerouteCrew.merchantId, rerouteCrew.crewId]);
      const preIdx = blockCellIdx - 1;
      const rerouteIns = await pool.query(
        `INSERT INTO sim_trade_shipments (
           source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
           transport_mode, good_id, good_key, good_name, quantity, unit_price,
           total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
           crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
           status, dispatched_tick, eta_ticks
         ) VALUES ($1, 1, $2, 29, 'LAND', 34, 'coal', 'Coal', 8, 8, 68, 4, 4.8, $3, $4::jsonb, 1, $5::jsonb, $6, $7, 'IN_TRANSIT', $8, $9)
         RETURNING id`,
        [
          rerouteSrc.burg_id,
          rerouteSrc.faction_id,
          rerouteCrew.merchantId,
          JSON.stringify([rerouteCrew.crewId]),
          JSON.stringify(rerouteBase.pathCells),
          preIdx,
          rerouteBase.pathCells[preIdx],
          baseTick,
          rerouteBase.etaTicks,
        ]
      );
      const rerouteShipId = Number(rerouteIns.rows[0].id);

      await runSeeded(tickSeed(baseTick + 1), () => runInterFactionTradeEngine(pool, baseTick + 1, "Blockade Reroute"));

      const reroutedRow = (await pool.query(`SELECT status, path_cells, current_cell_id FROM sim_trade_shipments WHERE id = $1`, [rerouteShipId])).rows[0];
      assert.ok(
        reroutedRow.status === "IN_TRANSIT" || reroutedRow.status === "DELIVERED",
        `Expected convoy to reroute around blockaded cell ${blockCellId}, got status ${reroutedRow.status}`
      );
      const storedPath: number[] = Array.isArray(reroutedRow.path_cells) ? reroutedRow.path_cells.map(Number) : [];
      assert.ok(!storedPath.includes(blockCellId), `Rerouted path still includes blockaded cell ${blockCellId}`);
      const rerouteEv = await pool.query(
        `SELECT COUNT(*)::int AS c FROM sim_events WHERE tick = $1 AND type = 'TRADE_ROUTE_REROUTED' AND burg_id = 1`,
        [baseTick + 1]
      );
      assert.ok(Number(rerouteEv.rows[0].c) >= 1, "Expected TRADE_ROUTE_REROUTED event on blockade bypass");
      await pool.query("ROLLBACK TO SAVEPOINT logistics_reroute");

      // 8. Destination blockade closes routes, blocks new dispatches, and aborts inbound
      await pool.query("SAVEPOINT logistics_dest_blockade");
      await pool.query(`DELETE FROM sim_trade_shipments`);
      await pool.query(`DELETE FROM sim_events WHERE tick = $1`, [baseTick + 1]);
      await addCellTags(pool, 30627, ["#CompassEmbargo"]);

      const closedRoute = await findTradeRoute(pool, {
        fromCellId: Number(rerouteSrc.cell_id),
        toCellId: 30627,
        allowedModes: ["LAND", "SEA"],
        blockedCells: new Set([30627]),
      });
      assert.equal(closedRoute, null, "Expected destination blockade on 30627 to close LAND/SEA route graph");

      await pool.query(`UPDATE population_demographics SET allegiance_status = 'ON_CARAVAN' WHERE citizen_id IN ($1, $2)`, [rerouteCrew.merchantId, rerouteCrew.crewId]);
      const inboundBlocked = await pool.query(
        `INSERT INTO sim_trade_shipments (
           source_burg_id, dest_burg_id, source_faction_id, dest_faction_id,
           transport_mode, good_id, good_key, good_name, quantity, unit_price,
           total_gold, tariff_gold, carriage_weight, merchant_citizen_id,
           crew_citizen_ids, guard_count, path_cells, path_index, current_cell_id,
           status, dispatched_tick, eta_ticks
         ) VALUES ($1, 1, $2, 29, 'LAND', 34, 'coal', 'Coal', 8, 8, 68, 4, 4.8, $3, $4::jsonb, 0, $5::jsonb, 0, $6, 'IN_TRANSIT', $7, $8)
         RETURNING id`,
        [
          rerouteSrc.burg_id,
          rerouteSrc.faction_id,
          rerouteCrew.merchantId,
          JSON.stringify([rerouteCrew.crewId]),
          JSON.stringify(rerouteBase.pathCells),
          rerouteBase.pathCells[0],
          baseTick,
          rerouteBase.etaTicks,
        ]
      );
      const blockedShipId = Number(inboundBlocked.rows[0].id);

      await runSeeded(tickSeed(baseTick + 1), () => runInterFactionTradeEngine(pool, baseTick + 1, "Dest Blockade"));

      const blockedStatus = (await pool.query(`SELECT status FROM sim_trade_shipments WHERE id = $1`, [blockedShipId])).rows[0].status;
      assert.equal(blockedStatus, "ABORTED", `Expected destination #CompassEmbargo to ABORT inbound convoy, got ${blockedStatus}`);
      const dispatchedToExcelsis = (await pool.query(
        `SELECT COUNT(*)::int AS c FROM sim_trade_shipments WHERE dest_burg_id = 1 AND status = 'IN_TRANSIT'`
      )).rows[0].c;
      assert.equal(Number(dispatchedToExcelsis), 0, "Expected zero new convoys dispatched into blockaded Excelsis");
      const embargoEv = await pool.query(
        `SELECT COUNT(*)::int AS c FROM sim_events WHERE tick = $1 AND type = 'TRADE_EMBARGO_CHOKEPOINT' AND burg_id = 1`,
        [baseTick + 1]
      );
      assert.ok(Number(embargoEv.rows[0].c) >= 1, "Expected TRADE_EMBARGO_CHOKEPOINT event on closed destination");
      await pool.query("ROLLBACK TO SAVEPOINT logistics_dest_blockade");
    } finally {
      await done();
    }
  });

  it("testFactionFinances", async () => {
    const done = await isolateTest();
    try {
      let probeTick = 2;
      while (
        probeTick % 7 === 0 ||
        (probeTick + 29 * 7) % 48 === 0 ||
        (probeTick + 30 * 7) % 48 === 0
      ) {
        probeTick++;
      }

      // 1. Treasury insolvency causes unpaid `sim_faction_units` desertion & disbandment
      await pool.query("SAVEPOINT finance_insolvency");
      const initialTroops = Number(
        (await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS s FROM sim_faction_units WHERE faction_id = 29 AND status != 'DISBANDED'`)).rows[0].s
      );
      assert.ok(initialTroops > 100, "Expected Avian Empire (29) to hold active military units");

      const tinyUnitRes = await pool.query(
        `INSERT INTO sim_faction_units (faction_id, unit_type, count, status, location_cell_id, experience)
         VALUES (29, 'INFANTRY', 12, 'ACTIVE', 30627, 0) RETURNING id`
      );
      const tinyUnitId = Number(tinyUnitRes.rows[0].id);

      await pool.query(
        `UPDATE sim_factions
         SET treasury = 0,
             fiscal_economy = jsonb_set(
               jsonb_set(
                 jsonb_set(COALESCE(fiscal_economy, '{}'::jsonb), '{pollTax}', '0'::jsonb),
                 '{salesTax}', '0'::jsonb
               ),
               '{collected}', '0'::jsonb
             )
         WHERE id = 29`
      );

      await runSeeded(tickSeed(probeTick), () => runFactionPlanningAgent(pool, probeTick, "Insolvency Probe"));

      const afterTroops = Number(
        (await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS s FROM sim_faction_units WHERE faction_id = 29 AND status != 'DISBANDED'`)).rows[0].s
      );
      assert.ok(afterTroops < initialTroops, `Expected troop desertion on insolvency (${afterTroops} vs ${initialTroops})`);
      const tinyStatus = (await pool.query(`SELECT count, status FROM sim_faction_units WHERE id = $1`, [tinyUnitId])).rows[0];
      assert.equal(tinyStatus.status, "DISBANDED", `Expected understrength 12-man unit to disband, got ${JSON.stringify(tinyStatus)}`);
      const desertEv = (
        await pool.query(`SELECT COUNT(*)::int AS c FROM sim_events WHERE tick = $1 AND faction_id = 29 AND type = 'FACTION_TROOP_DESERTION'`, [probeTick])
      ).rows[0].c;
      assert.equal(Number(desertEv), 1, "Expected FACTION_TROOP_DESERTION event on insolvency");
      await pool.query("ROLLBACK TO SAVEPOINT finance_insolvency");

      // Contrast: wealthy solvent treasury keeps troops intact with zero desertions
      await pool.query("SAVEPOINT finance_solvent");
      await pool.query(`UPDATE sim_factions SET treasury = 50000 WHERE id = 29`);
      await runSeeded(tickSeed(probeTick), () => runFactionPlanningAgent(pool, probeTick, "Solvency Probe"));
      const solventTroops = Number(
        (await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS s FROM sim_faction_units WHERE faction_id = 29 AND status != 'DISBANDED'`)).rows[0].s
      );
      assert.equal(solventTroops, initialTroops, "Solvent treasury should keep active military headcount intact");
      await pool.query("ROLLBACK TO SAVEPOINT finance_solvent");

      // 2. High fiscal corruption feeds burg unrest & crime while skimming revenue
      await pool.query("SAVEPOINT finance_corruption");
      await pool.query(`UPDATE sim_paragons SET corruption_score = 0 WHERE faction_id IN (29, 30)`);
      await pool.query(
        `UPDATE sim_factions
         SET treasury = 20000,
             fiscal_economy = jsonb_set(COALESCE(fiscal_economy, '{}'::jsonb), '{budget,corruption}', '55'::jsonb)
         WHERE id = 29`
      );
      await pool.query(
        `UPDATE sim_factions
         SET treasury = 20000,
             fiscal_economy = jsonb_set(COALESCE(fiscal_economy, '{}'::jsonb), '{budget,corruption}', '10'::jsonb)
         WHERE id = 30`
      );

      const b29Before = (
        await pool.query(
          `SELECT b.burg_id, b.unrest, COALESCE(b.crime_rate, 0)::real AS crime_rate
           FROM sim_burg_economy b JOIN sim_cells c ON b.cell_id = c.id
           WHERE c.faction_id = 29 ORDER BY b.burg_id ASC LIMIT 1`
        )
      ).rows[0];
      const b30Before = (
        await pool.query(
          `SELECT b.burg_id, b.unrest, COALESCE(b.crime_rate, 0)::real AS crime_rate
           FROM sim_burg_economy b JOIN sim_cells c ON b.cell_id = c.id
           WHERE c.faction_id = 30 ORDER BY b.burg_id ASC LIMIT 1`
        )
      ).rows[0];

      await runSeeded(tickSeed(probeTick), () => runFactionPlanningAgent(pool, probeTick, "Corruption Probe"));

      const b29After = (
        await pool.query(`SELECT unrest, COALESCE(crime_rate, 0)::real AS crime_rate FROM sim_burg_economy WHERE burg_id = $1`, [b29Before.burg_id])
      ).rows[0];
      const b30After = (
        await pool.query(`SELECT unrest, COALESCE(crime_rate, 0)::real AS crime_rate FROM sim_burg_economy WHERE burg_id = $1`, [b30Before.burg_id])
      ).rows[0];

      assert.ok(Number(b29After.unrest) > Number(b29Before.unrest), "High corruption faction should raise burg unrest");
      assert.ok(Number(b29After.crime_rate) > Number(b29Before.crime_rate), "High corruption faction should raise burg crime_rate");
      assert.equal(Number(b30After.unrest), Number(b30Before.unrest), "Low corruption faction should not suffer graft unrest");
      assert.equal(Number(b30After.crime_rate), Number(b30Before.crime_rate), "Low corruption faction should not suffer graft crime");

      const pocket29 = Number((await pool.query(`SELECT (fiscal_economy->>'pocketed')::numeric AS p FROM sim_factions WHERE id = 29`)).rows[0].p);
      const pocket30 = Number((await pool.query(`SELECT (fiscal_economy->>'pocketed')::numeric AS p FROM sim_factions WHERE id = 30`)).rows[0].p);
      assert.ok(pocket29 > pocket30, `Expected high-corruption pocketed revenue (${pocket29}) > low-corruption (${pocket30})`);

      await pool.query("ROLLBACK TO SAVEPOINT finance_corruption");
    } finally {
      await done();
    }
  });

  it("testWeatherHealth", async () => {
    const done = await isolateTest();
    try {
      const cellsRes = await pool.query(`SELECT id FROM sim_cells ORDER BY id ASC LIMIT 2`);
      assert.equal(cellsRes.rows.length, 2, "Need at least 2 cells in sim_cells");
      const fullCellId = Number(cellsRes.rows[0].id);
      const damagedCellId = Number(cellsRes.rows[1].id);

      // 1. MERCY phase: skips full-health cell (xmin unchanged) and heals damaged cell by +3
      await pool.query("SAVEPOINT weather_mercy");
      await pool.query(`UPDATE sim_cells SET eco_health = 100, eco_max = 100 WHERE id = $1`, [fullCellId]);
      await pool.query(`UPDATE sim_cells SET eco_health = 70, eco_max = 100 WHERE id = $1`, [damagedCellId]);
      const fullBefore = await pool.query(`SELECT xmin::text AS xmin, eco_health FROM sim_cells WHERE id = $1`, [fullCellId]);
      const fullXminBefore = String(fullBefore.rows[0].xmin);

      await runWeatherAgent(pool, 2, "Shadowburn", 2, "Mercy Test", false);

      const fullAfter = await pool.query(`SELECT xmin::text AS xmin, eco_health FROM sim_cells WHERE id = $1`, [fullCellId]);
      const damagedAfter = await pool.query(`SELECT eco_health FROM sim_cells WHERE id = $1`, [damagedCellId]);
      assert.equal(String(fullAfter.rows[0].xmin), fullXminBefore, "MERCY rewrote full-health cell row (xmin changed)");
      assert.equal(Number(fullAfter.rows[0].eco_health), 100);
      assert.equal(Number(damagedAfter.rows[0].eco_health), 73, "MERCY did not heal damaged cell by +3");
      await pool.query("ROLLBACK TO SAVEPOINT weather_mercy");

      // 2. VOID_DRAIN phase (Dryspell, dayOfMonth % 12 === 5): skips full-health cell and heals damaged cell by +2
      await pool.query("SAVEPOINT weather_void_drain");
      await pool.query(`UPDATE sim_cells SET eco_health = 100, eco_max = 100 WHERE id = $1`, [fullCellId]);
      await pool.query(`UPDATE sim_cells SET eco_health = 70, eco_max = 100 WHERE id = $1`, [damagedCellId]);
      const fullVoidBefore = await pool.query(`SELECT xmin::text AS xmin FROM sim_cells WHERE id = $1`, [fullCellId]);
      const fullVoidXminBefore = String(fullVoidBefore.rows[0].xmin);

      await runWeatherAgent(pool, 5, "Dryspell", 5, "VoidDrain Test", false);

      const fullVoidAfter = await pool.query(`SELECT xmin::text AS xmin, eco_health FROM sim_cells WHERE id = $1`, [fullCellId]);
      const damagedVoidAfter = await pool.query(`SELECT eco_health FROM sim_cells WHERE id = $1`, [damagedCellId]);
      assert.equal(String(fullVoidAfter.rows[0].xmin), fullVoidXminBefore, "VOID_DRAIN rewrote full-health cell row (xmin changed)");
      assert.equal(Number(fullVoidAfter.rows[0].eco_health), 100);
      assert.equal(Number(damagedVoidAfter.rows[0].eco_health), 72, "VOID_DRAIN did not heal damaged cell by +2");
      await pool.query("ROLLBACK TO SAVEPOINT weather_void_drain");

      // 3. B1 Geographic front targeting: a front over a known burg hits it and leaves a far-away burg untouched
      await pool.query("SAVEPOINT weather_geo_front");
      const boundsRow = (await pool.query(
        `SELECT MIN(center_x) AS min_x, MAX(center_x) AS max_x, MIN(center_y) AS min_y, MAX(center_y) AS max_y FROM sim_cells`
      )).rows[0];
      const minX = Number(boundsRow.min_x) || 0;
      const maxX = Number(boundsRow.max_x) || 6120;
      const minY = Number(boundsRow.min_y) || 0;
      const maxY = Number(boundsRow.max_y) || 2496;

      const westBurg = (await pool.query(`
        SELECT b.burg_id, b.name, c.center_x, c.center_y
        FROM sim_burg_economy b JOIN sim_cells c ON b.cell_id = c.id
        WHERE b.pop_null > 20
        ORDER BY c.center_x ASC, b.burg_id ASC LIMIT 1
      `)).rows[0];
      const eastBurg = (await pool.query(`
        SELECT b.burg_id, b.name, c.center_x, c.center_y
        FROM sim_burg_economy b JOIN sim_cells c ON b.cell_id = c.id
        WHERE b.pop_null > 20
        ORDER BY c.center_x DESC, b.burg_id DESC LIMIT 1
      `)).rows[0];
      assert.ok(westBurg && eastBurg && Number(westBurg.burg_id) !== Number(eastBurg.burg_id), "Need two separated burgs");

      await pool.query(`UPDATE sim_burg_economy SET food = 5000, unrest = 20, health = 80 WHERE burg_id = ANY($1::int[])`, [
        [Number(westBurg.burg_id), Number(eastBurg.burg_id)],
      ]);
      await pool.query(`DELETE FROM sim_weather_fronts`);
      const xPct = ((Number(westBurg.center_x) - minX) / Math.max(1, maxX - minX)) * 100;
      const yPct = ((Number(westBurg.center_y) - minY) / Math.max(1, maxY - minY)) * 100;
      await pool.query(
        `INSERT INTO sim_weather_fronts (type, x, y, dx, dy, radius, lifetime) VALUES ('DROUGHT', $1::float8 - 10, $2, 10, 0, 4, 5)`,
        [xPct, yPct]
      );

      await runSeeded(42, () => runWeatherAgent(pool, 3, "Frostin", 3, "Geo Front Test", false));

      const afterRes = await pool.query(`SELECT burg_id, food, unrest FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [
        [Number(westBurg.burg_id), Number(eastBurg.burg_id)],
      ]);
      const byId = new Map<number, any>(afterRes.rows.map((r: any) => [Number(r.burg_id), r]));
      const westAfter = byId.get(Number(westBurg.burg_id));
      const eastAfter = byId.get(Number(eastBurg.burg_id));
      assert.ok(Number(westAfter.food) < 5000 && Number(westAfter.unrest) > 20, `Front over ${westBurg.name} did not hit it: ${JSON.stringify(westAfter)}`);
      assert.equal(Number(eastAfter.food), 5000, `Distant burg ${eastBurg.name} should be untouched (food)`);
      assert.equal(Number(eastAfter.unrest), 20, `Distant burg ${eastBurg.name} should be untouched (unrest)`);
      await pool.query("ROLLBACK TO SAVEPOINT weather_geo_front");
    } finally {
      await done();
    }
  });

  it("testRiversAndClimate", async () => {
    const done = await isolateTest();
    try {
      const calRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS t FROM sim_calendar`);
      const baseTick = Number(calRes.rows[0].t) || 1;
      const probeTick = (baseTick % 7 === 6) ? baseTick + 2 : baseTick + 1;

      // 1. Harvest variance from `current_temp`, `river_id`, `flux`, and #RiverFlooding
      const alluvialMod = computeClimateHarvestModifier({ currentTemp: 18, cellFlux: 45, riverId: 10, riverDischarge: 600, isFlooded: false, isDrought: false });
      const temperateMod = computeClimateHarvestModifier({ currentTemp: 18, cellFlux: 8, riverId: 0, riverDischarge: 0, isFlooded: false, isDrought: false });
      const frozenAridMod = computeClimateHarvestModifier({ currentTemp: -10, cellFlux: 0, riverId: 0, riverDischarge: 0, isFlooded: false, isDrought: true });
      const floodedMod = computeClimateHarvestModifier({ currentTemp: 18, cellFlux: 50, riverId: 10, riverDischarge: 600, isFlooded: true, isDrought: false });
      assert.ok(alluvialMod > temperateMod && temperateMod > floodedMod && floodedMod > frozenAridMod, "Expected alluvial > temperate > flooded > frozenArid");

      const farmBurgRes = await pool.query(`
        SELECT b.burg_id, b.cell_id
        FROM sim_burg_economy b
        JOIN population_cohorts pc ON pc.burg_id = b.burg_id
        WHERE pc.age_band = 'ADULT' AND pc.allegiance = 'CIVILIAN'
          AND pc.profession IN ('Grain Farmer', 'Livestock Herder', 'Fisherman', 'Fruit Grower')
          AND b.pop_null > 50
        GROUP BY b.burg_id, b.cell_id
        ORDER BY SUM(pc.count) DESC, b.burg_id ASC
        LIMIT 1
      `);
      const farmBurg = farmBurgRes.rows[0];
      assert.ok(farmBurg, "Expected a farming burg in live DB");
      const realRiver = (await pool.query(`SELECT id, name, discharge FROM sim_rivers WHERE discharge >= 500 ORDER BY id ASC LIMIT 1`)).rows[0];
      assert.ok(realRiver, "Expected a high-discharge river in sim_rivers");

      await pool.query("SAVEPOINT river_harvest_warm");
      await pool.query(`UPDATE sim_burg_economy SET food = 500000, unrest = 0, health = 100 WHERE burg_id = $1`, [farmBurg.burg_id]);
      await pool.query(`UPDATE sim_cells SET current_temp = 18, flux = 50, river_id = $2 WHERE id = $1`, [farmBurg.cell_id, realRiver.id]);
      await runSeeded(tickSeed(probeTick), () => runBurgOperationsAgent(pool, probeTick, "Warm Alluvial"));
      const warmFood = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [farmBurg.burg_id])).rows[0].food);
      await pool.query("ROLLBACK TO SAVEPOINT river_harvest_warm");

      await pool.query("SAVEPOINT river_harvest_cold");
      await pool.query(`UPDATE sim_burg_economy SET food = 500000, unrest = 0, health = 100 WHERE burg_id = $1`, [farmBurg.burg_id]);
      await pool.query(`UPDATE sim_cells SET current_temp = -12, flux = 0, river_id = 0 WHERE id = $1`, [farmBurg.cell_id]);
      await addCellTags(pool, Number(farmBurg.cell_id), ["#DroughtStricken"]);
      await runSeeded(tickSeed(probeTick), () => runBurgOperationsAgent(pool, probeTick, "Frozen Arid"));
      const coldFood = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [farmBurg.burg_id])).rows[0].food);
      await pool.query("ROLLBACK TO SAVEPOINT river_harvest_cold");

      await pool.query("SAVEPOINT river_harvest_flood");
      await pool.query(`UPDATE sim_burg_economy SET food = 500000, unrest = 0, health = 100 WHERE burg_id = $1`, [farmBurg.burg_id]);
      await pool.query(`UPDATE sim_cells SET current_temp = 18, flux = 50, river_id = $2 WHERE id = $1`, [farmBurg.cell_id, realRiver.id]);
      await addCellTags(pool, Number(farmBurg.cell_id), ["#RiverFlooding"]);
      await runSeeded(tickSeed(probeTick), () => runBurgOperationsAgent(pool, probeTick, "River Flooded"));
      const floodFood = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [farmBurg.burg_id])).rows[0].food);
      await pool.query("ROLLBACK TO SAVEPOINT river_harvest_flood");

      assert.ok(warmFood > floodFood && warmFood > coldFood, `Expected warm alluvial food (${warmFood}) > flooded (${floodFood}) and frozen arid (${coldFood})`);

      // 2. River flooding under HURRICANE & drought buffering vs arid burg
      const riverBurg = (await pool.query(`
        SELECT b.burg_id, b.name, c.id AS cell_id, c.center_x, c.center_y, r.name AS river_name
        FROM sim_burg_economy b
        JOIN sim_cells c ON b.cell_id = c.id
        JOIN sim_rivers r ON r.id = c.river_id
        WHERE (b.pop_null > 0 OR COALESCE(b.pop_attuned, 0) > 0) AND r.discharge >= 150
        ORDER BY r.discharge DESC, b.burg_id ASC LIMIT 1
      `)).rows[0];
      const aridBurg = (await pool.query(`
        SELECT b.burg_id, b.name, c.id AS cell_id, c.center_x, c.center_y
        FROM sim_burg_economy b
        JOIN sim_cells c ON b.cell_id = c.id
        WHERE (b.pop_null > 0 OR COALESCE(b.pop_attuned, 0) > 0) AND COALESCE(c.river_id, 0) = 0 AND COALESCE(c.flux, 0) <= 3
        ORDER BY b.burg_id ASC LIMIT 1
      `)).rows[0];
      assert.ok(riverBurg && aridBurg, "Expected both a high-discharge river burg and an arid burg");

      const bounds = (await pool.query(`
        SELECT MIN(center_x) min_x, MAX(center_x) max_x, MIN(center_y) min_y, MAX(center_y) max_y FROM sim_cells
      `)).rows[0];
      const toFrontXY = (cx: number, cy: number) => ({
        fx: ((cx - Number(bounds.min_x)) / Math.max(1, Number(bounds.max_x) - Number(bounds.min_x))) * 100,
        fy: ((cy - Number(bounds.min_y)) / Math.max(1, Number(bounds.max_y) - Number(bounds.min_y))) * 100,
      });

      await pool.query("SAVEPOINT river_flood_front");
      await pool.query(`DELETE FROM sim_weather_fronts`);
      await pool.query(`DELETE FROM sim_events WHERE tick = $1`, [probeTick]);
      const rCoord = toFrontXY(Number(riverBurg.center_x), Number(riverBurg.center_y));
      await pool.query(
        `INSERT INTO sim_weather_fronts (type, x, y, dx, dy, radius, lifetime) VALUES ('HURRICANE', $1::float8 - 4, $2, 4, 0, 1.5, 5)`,
        [rCoord.fx, rCoord.fy]
      );
      await runSeeded(tickSeed(probeTick), () => runWeatherAgent(pool, probeTick, "Dimburn", 10, "Flood Probe", false));
      const floodEv = await pool.query(
        `SELECT message FROM sim_events WHERE tick = $1 AND burg_id = $2 AND type = 'HURRICANE' ORDER BY id DESC LIMIT 1`,
        [probeTick, riverBurg.burg_id]
      );
      assert.ok(floodEv.rows[0] && String(floodEv.rows[0].message).includes(String(riverBurg.river_name)), `Expected HURRICANE flood event naming ${riverBurg.river_name}`);
      await pool.query("ROLLBACK TO SAVEPOINT river_flood_front");

      await pool.query("SAVEPOINT river_drought_compare");
      await pool.query(`DELETE FROM sim_weather_fronts`);
      await pool.query(`UPDATE sim_burg_economy SET pop_null = 500, food = 2000, unrest = 0 WHERE burg_id IN ($1, $2)`, [riverBurg.burg_id, aridBurg.burg_id]);
      const aCoord = toFrontXY(Number(aridBurg.center_x), Number(aridBurg.center_y));
      await pool.query(
        `INSERT INTO sim_weather_fronts (type, x, y, dx, dy, radius, lifetime) VALUES ('DROUGHT', $1::float8 - 4, $2, 4, 0, 1.5, 5), ('DROUGHT', $3::float8 - 4, $4, 4, 0, 1.5, 5)`,
        [rCoord.fx, rCoord.fy, aCoord.fx, aCoord.fy]
      );
      await runSeeded(tickSeed(probeTick), () => runWeatherAgent(pool, probeTick, "Dryspell", 10, "Drought Probe", false));
      const riverFoodAfter = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [riverBurg.burg_id])).rows[0].food);
      const aridFoodAfter = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [aridBurg.burg_id])).rows[0].food);
      assert.ok(riverFoodAfter > aridFoodAfter, `Expected river-irrigated burg (${riverFoodAfter}) to lose less food to DROUGHT than arid (${aridFoodAfter})`);
      await pool.query("ROLLBACK TO SAVEPOINT river_drought_compare");

      // 3. River crossing tolls on `sim_route_graph`
      await ensureRouteGraphCache(pool);
      const burgCells = (await pool.query(`SELECT burg_id, cell_id FROM sim_burg_economy ORDER BY burg_id ASC LIMIT 25`)).rows;
      let tollSample: { crossings: number; riverTollGold: number } | null = null;
      let samplePath: number[] = [];
      for (let i = 0; i < burgCells.length && !tollSample; i++) {
        for (let j = i + 1; j < burgCells.length && !tollSample; j++) {
          const plan = await findTradeRoute(pool, {
            fromCellId: Number(burgCells[i].cell_id),
            toCellId: Number(burgCells[j].cell_id),
            allowedModes: ["LAND"],
          });
          if (!plan) continue;
          const toll = computeRiverTollForPath(plan.pathCells, "LAND");
          if (toll.crossings > 0) {
            tollSample = toll;
            samplePath = plan.pathCells;
          }
        }
      }
      assert.ok(tollSample && tollSample.riverTollGold > 0, "Expected at least one overland LAND route crossing a major river with positive toll");
      assert.equal(computeRiverTollForPath(samplePath, "AIR").riverTollGold, 0, "AIR convoys must pay 0 river crossing tolls");
    } finally {
      await done();
    }
  });

  it("testCultureReligion", async () => {
    const done = await isolateTest();
    try {
      const calRes = await pool.query(`SELECT COALESCE(MAX(tick), 1)::int AS t FROM sim_calendar`);
      const probeTick = Number(calRes.rows[0].t) + 1;

      // 1. Cell-to-cell cultural conversion along sovereign borders (land-only)
      await pool.query("SAVEPOINT culture_spread");
      const pairRes = await pool.query(`
        SELECT c.id AS target_id, COALESCE(c.culture_id, 0)::int AS old_culture,
               f.id AS faction_id, f.culture_id::int AS target_culture,
               n.id AS neighbor_id
        FROM sim_cells c
        JOIN sim_factions f ON f.id = c.faction_id
        CROSS JOIN LATERAL (
          SELECT c2.id FROM sim_cells c2
          WHERE c2.id <> c.id AND c2.elevation >= 20
            AND point(c2.center_x, c2.center_y) <@ box(
              point(c.center_x::float8 - 22.0, c.center_y::float8 - 22.0),
              point(c.center_x::float8 + 22.0, c.center_y::float8 + 22.0)
            )
          ORDER BY c2.id ASC LIMIT 1
        ) n
        WHERE c.elevation >= 20 AND f.culture_id > 0 AND COALESCE(c.culture_id, 0) <> f.culture_id
        ORDER BY c.id ASC LIMIT 1
      `);
      const p1 = pairRes.rows[0];
      assert.ok(p1, "Expected a sovereign mismatched land cell pair");

      await pool.query(`UPDATE sim_cells SET culture_id = $1 WHERE id = $2`, [p1.target_culture, p1.neighbor_id]);
      await pool.query(`UPDATE sim_cells SET faction_id = NULL WHERE id <> $1 AND faction_id IS NOT NULL`, [p1.target_id]);

      const oceanCell = (await pool.query(`SELECT id, COALESCE(culture_id, 0)::int AS c FROM sim_cells WHERE elevation < 20 ORDER BY id ASC LIMIT 1`)).rows[0];
      const oldCultCount = Number((await pool.query(`SELECT cells FROM sim_cultures WHERE id = $1`, [p1.target_culture])).rows[0].cells);

      let assimilated = false;
      for (let attempt = 0; attempt < 6 && !assimilated; attempt++) {
        const res = await runSeeded(tickSeed(probeTick + attempt), () =>
          runCultureReligionAgent(pool, probeTick + attempt, "Culture Probe")
        );
        const updated = Number((await pool.query(`SELECT culture_id FROM sim_cells WHERE id = $1`, [p1.target_id])).rows[0].culture_id);
        if (updated === Number(p1.target_culture) && res.cultureConversions > 0) assimilated = true;
      }
      assert.ok(assimilated, `Expected cell #${p1.target_id} to assimilate to culture #${p1.target_culture}`);
      const newCultCount = Number((await pool.query(`SELECT cells FROM sim_cultures WHERE id = $1`, [p1.target_culture])).rows[0].cells);
      assert.ok(newCultCount > oldCultCount, "Expected sim_cultures.cells count to increment upon conversion");
      if (oceanCell) {
        const oceanAfter = Number((await pool.query(`SELECT COALESCE(culture_id, 0)::int AS c FROM sim_cells WHERE id = $1`, [oceanCell.id])).rows[0].c);
        assert.equal(oceanAfter, Number(oceanCell.c), "Ocean cells must never culturally convert");
      }
      await pool.query("ROLLBACK TO SAVEPOINT culture_spread");

      // 2. Heresy & Cult spread from Cult / Chaos Zone cell to adjacent non-temple cell
      await pool.query("SAVEPOINT heresy_spread");
      const cultSect = (await pool.query(`SELECT id, name, cells FROM sim_religions WHERE type = 'Cult' ORDER BY id ASC LIMIT 1`)).rows[0];
      const orgRel = (await pool.query(`SELECT id, name FROM sim_religions WHERE type = 'Organized' ORDER BY id ASC LIMIT 1`)).rows[0];
      assert.ok(cultSect && orgRel, "Expected Cult and Organized religions in DB");

      const heresyPair = (await pool.query(`
        SELECT c1.id AS src_id, c2.id AS target_id
        FROM sim_cells c1
        JOIN sim_cells c2 ON c2.id <> c1.id AND c2.elevation >= 20
          AND point(c2.center_x, c2.center_y) <@ box(
            point(c1.center_x::float8 - 22.0, c1.center_y::float8 - 22.0),
            point(c1.center_x::float8 + 22.0, c1.center_y::float8 + 22.0)
          )
        WHERE c1.elevation >= 20
          AND NOT EXISTS (
            SELECT 1 FROM sim_burg_economy b JOIN sim_cells bc ON bc.id = b.cell_id
            WHERE b.temple = true
              AND ((c2.center_x - bc.center_x)^2 + (c2.center_y - bc.center_y)^2) <= 900
          )
        ORDER BY c1.id ASC, c2.id ASC LIMIT 1
      `)).rows[0];
      assert.ok(heresyPair, "Expected non-temple adjacent land cell pair for heresy diffusion");

      await pool.query(`UPDATE sim_cells SET religion_id = $1 WHERE id <> $2`, [orgRel.id, heresyPair.src_id]);
      await pool.query(`DELETE FROM sim_chaos_zones`);
      await pool.query(`UPDATE sim_cells SET religion_id = $1 WHERE id = $2`, [cultSect.id, heresyPair.src_id]);
      await pool.query(`INSERT INTO sim_chaos_zones (cell_id, intensity, type) VALUES ($1, 80, 'VOID_RIFT') ON CONFLICT DO NOTHING`, [heresyPair.src_id]);

      let spread = false;
      for (let attempt = 0; attempt < 6 && !spread; attempt++) {
        await runSeeded(tickSeed(probeTick + attempt), () =>
          runCultureReligionAgent(pool, probeTick + attempt, "Heresy Probe")
        );
        const nbRel = Number((await pool.query(`SELECT religion_id FROM sim_cells WHERE id = $1`, [heresyPair.target_id])).rows[0].religion_id);
        if (nbRel === Number(cultSect.id)) spread = true;
      }
      assert.ok(spread, `Expected heresy ${cultSect.name} (#${cultSect.id}) to spread from #${heresyPair.src_id} to #${heresyPair.target_id}`);
      const cultCountAfter = Number((await pool.query(`SELECT cells FROM sim_religions WHERE id = $1`, [cultSect.id])).rows[0].cells);
      assert.ok(cultCountAfter > Number(cultSect.cells), "Expected sim_religions.cells to increment after heresy spread");
      await pool.query("ROLLBACK TO SAVEPOINT heresy_spread");

      // 3. `temple = true` burg shields neighborhood and reconverts nearby Cult cells
      await pool.query("SAVEPOINT temple_reconvert");
      const templeSite = (await pool.query(`
        SELECT b.burg_id, b.name, bc.id AS temple_cell_id, nb.id AS cult_neighbor_id
        FROM sim_burg_economy b
        JOIN sim_cells bc ON bc.id = b.cell_id
        JOIN sim_cells nb ON nb.id <> bc.id AND nb.elevation >= 20
          AND point(nb.center_x, nb.center_y) <@ box(
            point(bc.center_x::float8 - 30.0, bc.center_y::float8 - 30.0),
            point(bc.center_x::float8 + 30.0, bc.center_y::float8 + 30.0)
          )
          AND ((nb.center_x - bc.center_x)^2 + (nb.center_y - bc.center_y)^2) <= 900.0
        WHERE b.temple = true AND (b.pop_null > 0 OR COALESCE(b.pop_attuned, 0) > 0)
        ORDER BY b.burg_id ASC, nb.id ASC LIMIT 1
      `)).rows[0];
      assert.ok(templeSite, "Expected a temple = true burg with an adjacent land cell");

      await pool.query(`UPDATE sim_cells SET religion_id = $1 WHERE id = $2`, [orgRel.id, templeSite.temple_cell_id]);
      await pool.query(`UPDATE sim_cells SET religion_id = $1 WHERE id = $2`, [cultSect.id, templeSite.cult_neighbor_id]);

      const res = await runSeeded(tickSeed(probeTick), () =>
        runCultureReligionAgent(pool, probeTick, "Temple Pushback")
      );
      assert.ok(res.templeReconversions >= 1, "Expected at least 1 temple reconversion");
      const cleansedRel = Number((await pool.query(`SELECT religion_id FROM sim_cells WHERE id = $1`, [templeSite.cult_neighbor_id])).rows[0].religion_id);
      assert.equal(cleansedRel, Number(orgRel.id), `Expected temple burg ${templeSite.name} to reconvert #${templeSite.cult_neighbor_id} to ${orgRel.name}`);
      await pool.query("ROLLBACK TO SAVEPOINT temple_reconvert");
    } finally {
      await done();
    }
  });

  it("testMarine", () => {
    const W = 12, H = 6;
    const cells: MarineCellIn[] = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const land = x <= 1;
        const elevation = land ? 40 : Math.max(0, Math.round(19 - (x - 2) * 2.2));
        cells.push({ id: y * W + x, x: x * 10 + (y % 2) * 5, y: y * 10, elevation, temp: 20, riverId: land && x === 1 && y === 2 ? 7 : 0, flux: land && x === 1 && y === 2 ? 300 : 0 });
      }
    const at = (x: number, y: number) => y * W + x;

    const adj = buildAdjacency(cells);
    const winds = [90, 90, 90, 90, 90, 90];
    const geo = computeMarineGeography(cells, adj, { mapHeight: H * 10, winds });

    // 1. Currents.
    const [wx, wy] = windAt(30, 60, winds);
    check(Math.abs(wx - 1) < 1e-6 && Math.abs(wy) < 1e-6, `a bearing of 90 blows east, got (${wx}, ${wy})`);
    const open = at(6, 2);
    check(geo.currentX[open]! > 0.9, `out at sea the current runs with the wind, got ${geo.currentX[open]}`);
    check(cells.every((c, i) => c.elevation >= 20 || Math.hypot(geo.currentX[i]!, geo.currentY[i]!) > 0.99 || Math.hypot(geo.currentX[i]!, geo.currentY[i]!) < 1e-6), "currents are unit vectors");

    // 2. Upwelling.
    const trench = at(11, 2), shelf = at(2, 2);
    check(cells[trench]!.elevation === 0, "the far column is a trench");
    const shelfMax = Math.max(...Array.from({ length: H }, (_, y) => geo.upwelling[at(2, y)]!));
    check(shelfMax > 15, `upwelling from the trench gathers on the shelf: the richest shelf cell has ${shelfMax}`);
    check(geo.upwelling[trench]! === 15, `a trench is a spring of upwelling, got ${geo.upwelling[trench]}`);

    // 3. Nutrients.
    const nut = settleNutrients(cells, adj, geo);
    check(nut[at(2, 2)]! > nut[at(8, 2)]!, `richer by the river mouth than out at sea: ${nut[at(2, 2)]} vs ${nut[at(8, 2)]}`);
    check(nut[at(2, 2)]! > nut[at(2, 5)]!, `richer at the river mouth than along a bare shore: ${nut[at(2, 2)]} vs ${nut[at(2, 5)]}`);
    check(nut[at(4, 2)]! > nut[at(2, 0)]! * 0.5, "the current carries nutrients out from the mouth");
    check(cells.every((c, i) => c.elevation < 20 || nut[i] === 0), "land holds no sea nutrients");
    const again = stepNutrients(cells, adj, geo, nut);
    const drift = cells.reduce((m, _, i) => Math.max(m, Math.abs(again[i]! - nut[i]!)), 0);
    check(drift < 0.5, `a settled sea stays settled (largest weekly change ${drift.toFixed(2)})`);

    // 4. Zones.
    check(marineZone({ ...cells[shelf]!, temp: 22 }, 30) === "REEF", "a warm, rich shelf is a reef");
    check(marineZone({ ...cells[shelf]!, temp: 10 }, 30) === "KELP", "a cool, rich shelf is kelp forest");
    check(marineZone(cells[shelf]!, 2) === "SHELF", "a poor shelf is plain shelf");
    check(marineZone(cells[trench]!, 2) === "TRENCH", "the deepest water is a trench");
    check(marineZone({ ...cells[open]!, temp: -5 }, 50) === "FROZEN", "frozen water is frozen whatever its depth");

    // 5. Marine life.
    check(marinePlantCap(20, MARINE_ZONE_CODES.REEF) > marinePlantCap(20, MARINE_ZONE_CODES.SHELF), "a reef carries more than plain shelf");
    check(marinePlantCap(2, MARINE_ZONE_CODES.ABYSSAL) < marinePlantCap(30, MARINE_ZONE_CODES.SHELF), "the poor deep carries less than a rich shelf");
    const row = (c: MarineCellIn, i: number): EcologyCellRow => ({
      id: c.id, center_x: c.x, center_y: c.y, eco_plants: 90, eco_prey: 50, eco_predators: 10, eco_apex: 5, eco_blight: 0, eco_max: 100,
      elevation: c.elevation, base_temp: c.temp, river_id: c.riverId, flux: c.flux,
      marine_zone: c.elevation < 20 ? MARINE_ZONE_CODES[marineZone(c, nut[i]!)] : null, eco_nutrients: nut[i]!,
    });
    const snap: EcologySnapshot = {
      active: true, tick: DAYS_PER_WEEK * 10, season: "Greenspan", loreDate: "", dragonDomain: "Flux", dragonName: "Ulex", moonPhase: "The Halo",
      isPeakChaos: false, cells: cells.map(row), burgs: [], chaosZones: [], groves: [],
    };
    const out = stepEcology(snap, { random: () => 0.5 });
    const eco = out.find((d: any) => d.kind === "ecology.setCells") as any;
    check(eco, "the ecology step writes its cells in one bulk update");
    const plantsAt = (i: number) => eco.plants[eco.cellIds.indexOf(i)] ?? 90;
    check(plantsAt(at(9, 2)) < 40,
      `the poor open sea cannot keep 90 plant life, kept ${plantsAt(at(9, 2))}`);
    check(plantsAt(at(0, 0)) === 100 || plantsAt(at(0, 0)) >= 90, "land plants still grow toward their own cap");
    const offWeek = stepEcology({ ...snap, tick: DAYS_PER_WEEK * 10 + 1 }, { random: () => 0.5 });
    check(!offWeek.some((d: any) => d.kind === "marine.setNutrients"), "nutrients move only once a week");

    // 6. The open ocean.
    const map = parseAzgaarMap();
    check(map.openOcean.length > 20000, `the map's open ocean is back: ${map.openOcean.length} cells`);
    check(map.openOcean.every((c, k) => c.i === map.cells.length + k && c.elevation < 20 && c.geometry), "open-ocean cells take the ids after the pack's, are water, and have a shape");
    check(map.winds.length === 6, "the map's six wind bands are read");
  });

  it("testGathering", () => {
    const rich = { plants: 50, prey: 50, seaPrey: 50 };

    // 1. Stocks.
    check(stockFor("grain") === "PLANTS" && stockFor("wood") === "PLANTS" && stockFor("cattle") === "PLANTS", "crops, timber and grazing draw on plants");
    check(stockFor("game") === "PREY" && stockFor("furs") === "PREY", "hunting draws on prey");
    check(stockFor("fish") === "SEA" && stockFor("iron") === "GROUND" && stockFor("stone") === "GROUND", "fish from the sea, ore and stone from the ground");

    // 2. Yields.
    const hand = (prey: number) => gather({ goodKey: "game", covered: 0, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey }, biome: 0, isFarm: false }).yieldAmt;
    check(hand(50) === 10, `ten hunters in average wild bring in 10, got ${hand(50)}`);
    check(hand(5) === 2, `in hunted-out wild they bring in a fifth, got ${hand(5)}`);
    check(hand(100) === 12, `in thick wild a little more, got ${hand(100)}`);
    const camp = (prey: number) => gather({ goodKey: "game", covered: 10, uncovered: 0, perWorker: 1, stocks: { plants: 50, prey }, biome: 0, isFarm: false }).yieldAmt;
    check(camp(5) === 20 && camp(100) === 20, "a hunting camp brings in double, whatever the wild holds");
    check(gather({ goodKey: "iron", covered: 0, uncovered: 10, perWorker: 1, stocks: { plants: 0, prey: 0 }, biome: 0, isFarm: false }).yieldAmt === 10, "ore does not depend on the wild");
    check(wildYieldFactor(NaN) === 1, "an unknown wild counts as average");

    // 3. Wear.
    const byHand = gather({ goodKey: "grain", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
    const onFarm = gather({ goodKey: "grain", covered: 100, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
    check(Math.abs(byHand.drain.plants - 100 * HAND_DRAIN_PER_WORKER) < 1e-9, `100 harvesters drain plants by ${100 * HAND_DRAIN_PER_WORKER} a day`);
    check(Math.abs(onFarm.drain.plants - byHand.drain.plants * BUILDING_DAMAGE_SHARE) < 1e-9, "a farm does a fifth of the damage");
    check(onFarm.yieldAmt === byHand.yieldAmt * 2, "and yields twice as much");
    const fishers = gather({ goodKey: "fish", covered: 0, uncovered: 20, perWorker: 1, stocks: { plants: 50, prey: 90, seaPrey: 10 }, biome: 0, isFarm: false });
    check(fishers.drain.sea > 0 && fishers.drain.prey === 0 && fishers.yieldAmt === 4, `fishers fish the sea's stock (10), not the land's: ${fishers.yieldAmt}`);

    // 4. Biome wild goods.
    const taiga = gather({ goodKey: "game", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 9, isFarm: false });
    check(taiga.extras.some((e) => e.good === "furs" && e.amount === Math.floor(100 * BIOME_WILD_SHARE)), `taiga hunters bring furs: ${JSON.stringify(taiga.extras)}`);
    const desert = gather({ goodKey: "grain", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 1, isFarm: true });
    check(desert.extras.some((e) => e.good === "dates"), "desert harvesters find dates");
    const farmOnly = gather({ goodKey: "grain", covered: 100, uncovered: 0, perWorker: 1, stocks: rich, biome: 1, isFarm: true });
    check(!farmOnly.extras.some((e) => e.good === "dates"), "farm workers do not forage");

    // 5. Farm products.
    const dairy = gather({ goodKey: "cattle", covered: 10, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
    check(dairy.foodBonus > 0.39, `a cattle farm adds milk: food bonus ${dairy.foodBonus}`);
    const wildCattle = gather({ goodKey: "cattle", covered: 0, uncovered: 10, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
    check(wildCattle.foodBonus === 0, "herding without a farm gives no milk");
    const olives = gather({ goodKey: "olives", covered: 10, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
    check(olives.extras.some((e) => e.good === "oil" && e.amount === 4), `an olive farm presses oil: ${JSON.stringify(olives.extras)}`);

    // 6. In production.
    const burg = (prey: number) => ({ burgId: 1, cellId: 10, urbanTier: 1, currentTemp: 15, cellFlux: 10, riverId: 0, riverDischarge: 0, food: 0, unrest: 0, health: 100 } as unknown as WorkingBurg);
    const run = (prey: number) => {
      const inventory: Record<string, number> = {};
      const res = runPrimaryProduction({
        burg: burg(prey),
        profMap: new Map([["Hunter & Trapper", { records: 40, people: 480 }]]),
        bInfra: new Map(),
        primarySlots: [{ goodId: 12, key: "game", share: 1 }],
        workEfficiency: 1, currentSeason: "Greenspan", winterResilience: 0, isFlooded: false, isDrought: false,
        wCivil: 0, wSec: 0, craftedCount: 0, inventory,
        stocks: { plants: 50, prey }, biome: 4,
      });
      return { res, inventory };
    };
    const thick = run(60), thin = run(8);
    check((thin.inventory.game || 0) < (thick.inventory.game || 0) / 3, `a hunted-out town brings in far less game: ${thin.inventory.game} vs ${thick.inventory.game}`);
    check(thick.res.foodProduced > thin.res.foodProduced, "and less food");
    check(Math.abs(thick.res.wildDrain.prey - 40 * HAND_DRAIN_PER_WORKER) < 1e-9 && thick.res.wildDrain.plants === 0, "forty hand hunters drain prey only");
    check((thick.inventory.game || 0) > 0 && thick.res.requiredInfraBuilds.get("CAMP") === 40, "and the town wants hunting camps for them");
  });

  it("testBuildings", () => {
    // 1. Paying with 2-to-4 interchangeable building materials (highest-stock first).
    const inv: Record<string, number> = { wood: 100, stone: 10, iron: 5 };
    check(canAfford(inv, RECIPES.HOUSE, 2), "two houses cost 38 total material units: affordable with 2+ distinct building materials");
    pay(inv, RECIPES.HOUSE, 2);
    check(inv.wood === 62 && inv.stone === 10 && inv.iron === 5, `highest-stock materials paid first: ${JSON.stringify(inv)}`);
    check(canAfford({ wood: 999, stone: 999 }, RECIPES.CHURCH), "a church can be built with any 2-4 distinct building materials");
    check(!canAfford({ wood: 999 }, RECIPES.CHURCH), "a multi-tier project requires at least 2 distinct building materials");
    check(canAfford({ wood: 9 }, RECIPES.CAMP) && !canAfford({ wood: 8 }, RECIPES.CAMP) && canAfford({ wood: 10, reeds: 2 }, RECIPES.FARM), "camps accept 1+ material and farms accept 2+ distinct materials");

    // 2. Progress.
    const projects: Project[] = [
      { id: 1, building: "FARM", count: 1, workRemaining: 3 },
      { id: 2, building: "CHURCH", count: 1, workRemaining: 60 },
    ];
    const day = progressProjects(projects, buildCapacity(9));
    check(day[0]!.done && day[0]!.workRemaining <= 0, "a nearly finished farm is finished");
    check(Math.abs(day[1]!.workRemaining - (60 - 7)) < 1e-9, `the work the farm did not need goes to the church: ${day[1]!.workRemaining}`);
    check(buildCapacity(0) === 1, "a town with no builders still puts in a worker-day");

    // 3. Planning.
    const base = { workers: 150, urbanTier: 2, infra: new Map([["GRANARY", 2], ["CHURCH", 1], ["MARKET", 1]]), projects: [] as Project[], unrest: 10 };
    const rich = () => ({ wood: 500, stone: 500, iron: 50 });
    const homes = planProject({ ...base, inventory: rich(), homeShortfall: 15, workNeeds: new Map([["FARM", 30]]) });
    check(homes?.building === "HOUSE" && homes.count === 8, `homes come first: a village builds 8 houses for 15 workers, got ${JSON.stringify(homes)}`);
    const farm = planProject({ ...base, inventory: rich(), homeShortfall: 0, workNeeds: new Map([["FARM", 30], ["CAMP", 5]]) });
    check(farm?.building === "FARM", `then the farms its hand-gatherers need (a deficit of 10 or more), got ${JSON.stringify(farm)}`);
    const civic = planProject({ ...base, inventory: rich(), homeShortfall: 0, workNeeds: new Map() });
    check(civic === null, "a village of 150 with granaries, a church and a market for all has nothing to build");
    const grown = planProject({ ...base, workers: 800, inventory: rich(), homeShortfall: 0, workNeeds: new Map() });
    check(grown?.building === "GRANARY", `at 800 workers its two granaries fall short first, got ${JSON.stringify(grown)}`);
    const full = planProject({ ...base, inventory: rich(), homeShortfall: 15, workNeeds: new Map(),
      projects: [1, 2, 3].map((id) => ({ id, building: "HUT" as const, count: 1, workRemaining: 4 })) });
    check(full === null, "three projects at once is the most");
    const poor = planProject({ ...base, inventory: { wood: 3 }, homeShortfall: 15, workNeeds: new Map([["FARM", 30]]) });
    check(poor === null, "a town that can pay for nothing starts nothing");

    // 4. Civic effects.
    check(storeDays(0) === BASE_STORE_DAYS && storeDays(1) === 100, "granaries take stores from 40 days to 100");
    check(coverage(new Map([["GRANARY", 1]]), "GRANARY", 400) === 0.5, "one granary serves 200 workers");
    const calm = civicEffects(new Map([["CHURCH", 1], ["THEATRE", 1]]), 400, 40);
    check(calm.unrestDelta === -2, `a church and a theatre each calm an unsettled town by 1 a day, got ${calm.unrestDelta}`);
    check(civicEffects(new Map([["CHURCH", 1]]), 400, 5).unrestDelta === 0, "a calm town is not calmed further");
    check(calm.charity === 0.75 && civicEffects(new Map(), 400, 40).charity === 0, "a church's charity covers three beggars in four");
    check(Math.abs(civicEffects(new Map([["SCHOOL", 1]]), 400, 0).skill - 1.05) < 1e-9, "schools for all make every trade 5% better");

    // 5. Tiers.
    check(tierFromBuildings(new Map()) === 1, "no civic buildings: a hamlet");
    check(tierFromBuildings(new Map([["CHURCH", 1]])) === 2, "a church: a village");
    check(tierFromBuildings(new Map([["CHURCH", 1], ["GRANARY", 1], ["SCHOOL", 1]])) === 3, "church, granary and school: a town");
    check(tierFromBuildings(new Map([["CHURCH", 1], ["GRANARY", 1], ["SCHOOL", 1], ["THEATRE", 1]])) === 4, "and a theatre: a city");
    for (const tier of [1, 2, 3, 4]) {
      const start = new Map(Object.entries(startingCivic(tier, 3000)).map(([k, v]) => [k, v || 0]));
      check(tierFromBuildings(start) === tier, `a tier-${tier} town keeps its tier on the first day`);
      check(coverage(start, "GRANARY", 3000) === 1, "and starts with granaries for everyone");
    }
  });

  it("testSoldiers", () => {
    const trades = (entries: Array<[string, number]>) => new Map(entries.map(([p, r]) => [p, { records: r, people: r * 12 }]));

    // 1. Targets.
    check(garrisonTarget({ people: 12000, urbanTier: 3, atWar: false, isSatellite: false }) === 96, "a town keeps one garrison of 96 (eight workers, four watches of two)");
    check(garrisonTarget({ people: 60000, urbanTier: 4, atWar: true, isSatellite: false }) === 96, "war does not swell it: armies are raised by the faction");
    check(garrisonTarget({ people: 900, urbanTier: 2, atWar: false, isSatellite: false }) === 96, "a village keeps one too");
    check(garrisonTarget({ people: 200, urbanTier: 1, atWar: false, isSatellite: false }) === 0, "a hamlet keeps none");
    check(garrisonTarget({ people: 50000, urbanTier: 3, atWar: true, isSatellite: true }) === 0, "an outpost keeps none");

    // 2. Training and disbanding.
    const base = { atWar: false, people: 12000, food: 100, arms: 10, wealth: 100 };
    const armed = garrisonDay({ ...base, soldiers: 100, target: 240 });
    check(armed.trained === 12 && armed.armsUsed === TRAIN_ARMS && armed.wealthUsed === 0, "a short town trains 12 a day with its own arms");
    const bought = garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0 });
    check(bought.trained === 12 && bought.wealthUsed === TRAIN_WEALTH, "without arms it buys them");
    check(garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0, wealth: 5 }).trained === 0, "a poor town without arms trains no one");
    check(garrisonDay({ ...base, soldiers: 100, target: 240, food: 0 }).trained === 0, "a hungry town trains no one");
    check(garrisonDay({ ...base, soldiers: 100, target: 240, food: 500, dailyNeed: 100 }).trained === 0, "nor a town with under 10 days of food");
    check(garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0, wealth: 70 }).trained === 0, "nor one that would spend its last coin on arms");
    check(garrisonDay({ ...base, soldiers: 600, target: 240 }).disbanded === 360, "soldiers above the garrison go home at once");
    check(garrisonDay({ ...base, soldiers: 600, target: 240, atWar: true }).disbanded === 360, "at war too: armies are the faction's, not the garrison's");
    check(garrisonDay({ ...base, soldiers: 250, target: 240 }).disbanded === 0, "fewer than a worker over is kept");
    check(garrisonDay({ ...base, soldiers: 240, target: 240 }).trained === 0, "a town at its target trains no one");

    // 3. Barracks and pay.
    check(soldiersNeedingHomes(300, 1) === 5, `300 soldiers and one barracks (${SOLDIERS_PER_BARRACKS}): 60 soldiers, 5 workers, need homes`);
    check(soldiersNeedingHomes(100, 1) === 0 && startingBarracks(500) === 3 && startingBarracks(0) === 0, "barracks house 240; towns start with enough");
    check(Math.abs(garrisonDay({ ...base, soldiers: 240, target: 240 }).pay - 240 * PAY_PER_SOLDIER) < 1e-9, "the town pays its soldiers every day");
    const barracks = planProject({ workers: 500, urbanTier: 3, infra: new Map([["GRANARY", 3], ["CHURCH", 2], ["MARKET", 1]]), projects: [],
      inventory: { wood: 500, stone: 500, iron: 50 }, homeShortfall: 0, workNeeds: new Map(), unrest: 0, soldiersHomeless: 5 });
    check(barracks?.building === "BARRACKS", `a town whose soldiers take homes builds barracks, got ${JSON.stringify(barracks)}`);
    check(soldierCount({ footmen: 6, archers: 3, cavalry: 2 }) === 11 && footKey({ footmen: 6 }) === "footmen" && footKey({}) === "infantry", "garrisons count every unit; foot soldiers keep the town's own name");

    // 4. Staffing.
    const church = new Map([["CHURCH", 2]]);
    check(staffing(church, "CHURCH", trades([["Temple Acolyte", 4]])) === 1, "two churches with four priests are fully staffed");
    check(staffing(church, "CHURCH", trades([["Temple Acolyte", 1]])) === 0.25, "with one priest, a quarter staffed");
    check(staffing(new Map([["THEATRE", 1]]), "THEATRE", trades([["Laborer", 3]])) === 1, "labourers stand in as players");
    const unstaffed = civicEffects(new Map([["CHURCH", 1]]), 400, 40, trades([]));
    check(unstaffed.unrestDelta === 0 && unstaffed.charity === 0, "a church without priests calms no one and feeds no one");
    const market = civicEffects(new Map([["MARKET", 1]]), 500, 0, trades([["Merchant Trader", 2]]));
    check(market.marketWealth === 10, `a staffed market serving 500 workers brings in 10 coin a day, got ${market.marketWealth}`);

    // 5. The army (macro/military/army.ts)
    const snap: any = {
      tick: 24, loreDate: "",
      factions: [{ id: 1, name: "Iron Pact", treasury: 50000, fiscal_economy: {} }, { id: 2, name: "Foe", treasury: 50000, fiscal_economy: {} }],
      burgs: [
        { burg_id: 10, faction_id: 1, pop_null: 20000, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 9000, health: 100, wealth: 500, military_forces: JSON.stringify({ footmen: 96 }), cell_id: 100, urban_tier: 3 },
        { burg_id: 11, faction_id: 1, pop_null: 500, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 900, health: 100, wealth: 50, military_forces: JSON.stringify({ infantry: 96 }), cell_id: 101, urban_tier: 2 },
      ],
      units: [{ id: 7, faction_id: 1, unit_type: "1st Regiment", count: 400, status: "ACTIVE", location_cell_id: 100 }],
      paragons: [], diplomacy: [{ factionAId: 1, factionBId: 2, status: "WAR", tension: 100 }], borders: [], cellTagsByCell: {},
    };
    let out: any[] = [];
    try {
      out = stepFactionPlanning(snap, { random: () => 0.5 }) as any[];
    } catch (e: any) {
      throw new Error(`the faction step must run on this small world: ${e.message}`);
    }
    check(!out.some((d) => d.kind === "burg.militaryAdjust"), "garrisons are never levied: they are the towns' own");
    const raise = out.filter((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE");
    check(raise.length === 2 && raise[0].burgId === 10 && raise[1].burgId === 11 && raise.every((r) => r.people === 96),
      `3% of 20,500 is 615; with 400 under arms, two companies are ordered, the largest town first: ${JSON.stringify(raise.map((r) => r.burgId))}`);
    const busy = stepFactionPlanning({ ...snap, openRaiseOrders: { 10: 1, 11: 1 } }, { random: () => 0.5 }) as any[];
    check(!busy.some((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE"), "companies already in training count toward the army");
    const peace = stepFactionPlanning({ ...snap, diplomacy: [] }, { random: () => 0.5 }) as any[];
    check(!peace.some((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE"), "in peace nothing is raised");
    const down = peace.find((d) => d.kind === "armyOrder.create" && d.orderKind === "DISBAND");
    const unitAfter = peace.find((d) => d.kind === "factionUnit.update" && d.unitId === 7);
    check(down?.people === 36 && down.cellId === 100 && unitAfter?.count === 364,
      `in peace a tenth of an army above 1% stands down where it is (36 of 400) and becomes people again: ${JSON.stringify(down)} ${unitAfter?.count}`);
    const offDay = stepFactionPlanning({ ...snap, tick: 25 }, { random: () => 0.5 }) as any[];
    check(!offDay.some((d) => d.kind === "armyOrder.create"), "the army is reviewed once every 12 days");
  });

  it("testKnowledge", () => {
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

    // 1. Levels and tiers.
    check(knowledgeLevel(0) === 0 && knowledgeLevel(9.9) === 0 && knowledgeLevel(10) === 1, "10 points make level 1");
    check(knowledgeLevel(LEVEL_POINTS[10]) === 10 && knowledgeLevel(99999) === 10, "level 10 is the top");
    check(techTier(0) === 0 && techTier(3) === 1 && techTier(4) === 2 && techTier(6) === 2 && techTier(7) === 3 && techTier(10) === 3,
      "levels 1–3 are Charms, 4–6 Instruments, 7–10 Cores");

    // 2. Boons.
    const none = boonsFor(0, 30);
    check(none.combat === 0 && none.units.length === 0 && none.armsTier === 0, "no knowledge, no boons");
    const l3 = boonsFor(3, 30);
    check(near(l3.combat, 0.03) && l3.armsTier === 1 && l3.units.join() === "ranged", `level 3: drilled, knows charm-shot, archers: ${JSON.stringify(l3)}`);
    check(near(l3.stores, 0.1), "and the Heartland's signature granaries at level 3");
    check(signatureStacks(2) === 0 && signatureStacks(3) === 1 && signatureStacks(6) === 2 && signatureStacks(10) === 3, "signatures grow at 3, 6, 9");
    check(near(boonsFor(9, 30).stores, 0.15 + 0.3), "the Heartland's granaries triple by level 9, on top of the common jitter-rig stores");
    const top = boonsFor(10, 0);
    check(near(top.combat, 0.03) && top.armsTier === 3 && top.units.join() === "ranged,mounted,mage,airship", `level 10, all common boons: ${JSON.stringify(top)}`);
    check(boonsFor(1, 53).units.includes("mounted") && !boonsFor(1, 30).units.includes("mounted"), "the Dust-Husk ride from the first");
    check(boonsFor(5, 29).units.includes("airship") && !boonsFor(5, 30).units.includes("airship"), "Avian aerowrights fly skiffs early");
    for (let id = 29; id <= 54; id++) check(SIGNATURES[id], `every faction of the map has a signature boon (missing ${id})`);

    // 3. Milestones.
    const base: KnowledgeSnapshot = {
      tick: 24, loreDate: "",
      factions: [{ id: 1, name: "Alpha", points: 0, log: {} }, { id: 2, name: "Beta", points: 200, log: { seeded: true, peak: 3, tiers: {}, wars: ["1:2"] } }],
      burgs: [
        { burgId: 10, factionId: 1, people: scaled(30000), urbanTier: 4, schools: 0 },
        { burgId: 11, factionId: 1, people: scaled(800), urbanTier: 2, schools: 0 },
        { burgId: 20, factionId: 2, people: scaled(60000), urbanTier: 3, schools: 3 },
      ],
      disasterBurgIds: [], trade: [], diplomacy: [],
    };
    const first = stepKnowledge(base);
    const a1 = first.earned.get(1)!;
    check(a1.growth === 15, `30,000 people passed 5k, 10k and 25k: 15 points, got ${a1.growth}`);
    check(a1.towns === 11, `a city (1+3+6) and a village (1) the faction already had: 11 points, got ${a1.towns}`);
    const log1 = first.deltas.find((d: any) => d.kind === "faction.knowledge" && d.factionId === 1) as any;
    check(log1 && log1.points === 26 && log1.log.seeded === true && log1.log.tiers["10"] === 4, `faction 1 gets 26 points and a log: ${JSON.stringify(log1)}`);
    const b1 = first.earned.get(2)!;
    check(b1.wars === 8, "Beta came through its war (in its log, now over): 8 points");
    check(first.deltas.some((d: any) => d.kind === "event.log" && d.type === "FACTION_KNOWLEDGE" && /level 1 \(Charms\)/.test(d.message)), "reaching a level is announced");
    const again = stepKnowledge({ ...base, tick: 36, factions: [{ id: 1, name: "Alpha", points: 26, log: log1.log }, base.factions[1]!] });
    check(!again.earned.get(1)!.growth && !again.earned.get(1)!.towns, "milestones pay only once");
    const later = stepKnowledge({
      ...base, tick: 36, factions: [{ id: 1, name: "Alpha", points: 26, log: log1.log }, base.factions[1]!],
      burgs: [...base.burgs, { burgId: 30, factionId: 1, people: scaled(9000), urbanTier: 4, schools: 0 }, { ...base.burgs[1]!, urbanTier: 3 }].filter((_b, i) => i !== 1),
    });
    check(later.earned.get(1)!.towns === 3, `a conquered city pays nothing; the village becoming a town pays 3, got ${later.earned.get(1)!.towns}`);
    check(tierPoints(1, 4) === 10 && tierPoints(3, 4) === 6 && tierPoints(4, 4) === 0, "tier points add up from where a town stood");
    check(knowledgeRoll(5, 1, 2) === knowledgeRoll(5, 1, 2) && knowledgeRoll(5, 1, 2) !== knowledgeRoll(6, 1, 2), "rolls are stable for a day");
    check(stepKnowledge({ ...base, tick: 25 }).deltas.length === 0, "the reckoning comes every 12 days");

    // 4. Steady lessons.
    const steadySnap: KnowledgeSnapshot = {
      ...base,
      factions: [{ id: 1, name: "Alpha", points: 0, log: { seeded: true, peak: 9, tiers: { 10: 4, 11: 2 }, wars: [] } }, { id: 2, name: "Beta", points: 400, log: { seeded: true, peak: 9, tiers: { 20: 3 }, wars: [] } }],
      disasterBurgIds: [10, 11, 10, 99],
      trade: [{ sourceFactionId: 2, destFactionId: 1, deliveries: 5 }],
      diplomacy: [],
    };
    const s1 = stepKnowledge(steadySnap).earned;
    check(near(s1.get(1)!.disasters!, 0.5), `two towns that lived through disasters: 0.5, got ${s1.get(1)!.disasters}`);
    check(near(s1.get(1)!.trade!, 0.5), `trading with a far wiser faction: capped at 0.5 a partner, got ${s1.get(1)!.trade}`);
    check(!s1.get(2)!.trade, "the wiser faction learns nothing from the trade");
    check(near(s1.get(2)!.schools!, 0.3 * steadyFactor(knowledgeLevel(400))), "three schools: 0.3, slowed at Beta's level");
    check(steadyFactor(0) === 1 && steadyFactor(8) < 0.34, "steady lessons slow as a faction climbs");
    let day = 12, stolen = 0;
    for (; day < 12 * 400 && !stolen; day += 12) {
      stolen = stepKnowledge({ ...steadySnap, tick: day, diplomacy: [{ factionAId: 1, factionBId: 2, status: "WAR" }] }).earned.get(1)!.theft || 0;
    }
    check(near(stolen, 10), `a theft copies 5% of the gap, capped at 10: got ${stolen}`);
    check(conquestPoints(0, 1000) === CONQUEST_CAP && conquestPoints(100, 150) === 5 && conquestPoints(200, 100) === 0, "conquest pays a share of the gap, capped");

    // 5. Battles.
    const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]!; };
    const even = resolveCombat({ infantry: 50 }, { infantry: 50 }, { random: seq([0.7, 0.5, 0.3]) });
    const drilled = resolveCombat({ infantry: 50 }, { infantry: 50 }, { random: seq([0.7, 0.5, 0.3]), attackerPower: 1.15 });
    check(drilled.attackerTotal > even.attackerTotal * 1.14 && drilled.defenderTotal === even.defenderTotal, "knowledge raises a side's battle strength");
    const lost = resolveCombat({ infantry: 50 }, { infantry: 55 }, { random: () => 0.5 });
    const shelled = resolveCombat({ infantry: 50 }, { infantry: 55 }, { random: () => 0.5, attackerCasualtyCut: 0.3 });
    check(Number(shelled.attackerForces.infantry) > Number(lost.attackerForces.infantry), "a casualty cut saves soldiers when losing");

    // 6. Towns.
    const g0 = gather({ goodKey: "wood", covered: 10, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey: 50 }, biome: 6, isFarm: false });
    const g1 = gather({ goodKey: "wood", covered: 10, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey: 50 }, biome: 6, isFarm: false, toolBoost: 0.1, worksBoost: 0.1 });
    check(g1.yieldAmt > g0.yieldAmt, `tools and works raise yields: ${g0.yieldAmt} → ${g1.yieldAmt}`);
    const units = boonsFor(10, 0).units;
    check(trainedKind({ military: { footmen: 100 }, units: [], inventory: {}, urbanTier: 3, hasSchool: false }) === "footmen", "without knowledge, foot soldiers");
    check(trainedKind({ military: { footmen: 100 }, units, inventory: { wood: 500 }, urbanTier: 3, hasSchool: false }) === "ranged", "archers when the town has their supplies");
    check(trainedKind({ military: { footmen: 100 }, units, inventory: {}, urbanTier: 3, hasSchool: true }) === "footmen", "no supplies, no archers");
    check(trainedKind({ military: { footmen: 70, ranged: 30 }, units, inventory: { wood: 500, tack: 500 }, urbanTier: 3, hasSchool: false }) === "mounted", "riders once the archers have their share");
    check(trainedKind({ military: { footmen: 70, ranged: 30, mounted: 20 }, units, inventory: { wood: 900, tack: 900, sails: 900, candles: 900 }, urbanTier: 3, hasSchool: false }) === "footmen",
      "mages need a school and airships a city");
    check(disbandKind({ footmen: 10, ranged: 40 }) === "ranged", "a town disbands from its largest unit");
    check(trainedKind({ military: { footmen: 100, archers: 10 }, units, inventory: { wood: 500 }, urbanTier: 3, hasSchool: false }) === "archers",
      "a town that already has archers trains more under their own name");
    check(trainedKind({ military: { footmen: 70, archers: 30 }, units, inventory: { wood: 900, tack: 900 }, urbanTier: 3, hasSchool: false }) === "mounted",
      "and counts them toward the archers' share");

    // 7. Arms from rarer materials.
    check(near(combatPower(top), 1.15) && near(combatPower(top, 0), 1.03) && near(combatPower(top, 1), 1.06) && near(combatPower(top, 2), 1.1),
      `core arms give the full edge, lesser arms less: ${combatPower(top)} ${combatPower(top, 0)}`);
    check(near(combatPower(l3, 3), 1.06), "a garrison cannot carry arms its faction has not learned to make");
    const soldiers = 240;
    check(near(armsUpkeep(soldiers), 2), "twenty workers of soldiers spend two units of arms material a day");
    check(armedTier(3, {}, soldiers) === 0, "no materials, crude arms");
    check(armedTier(3, { ink: 50 }, soldiers) === 1, "ink makes charm-shot");
    check(armedTier(3, { ink: 50, silver: 50 }, soldiers) === 2, "silver makes resonant arms");
    check(armedTier(3, { ink: 50, silver: 50, aether_clear: 9 }, soldiers) === 2, "too little aether to keep core arms");
    check(armedTier(3, { aether_clear: 10 }, soldiers) === 3, "aether makes core arms, even without lesser materials");
    check(armedTier(1, { aether_clear: 99, silver: 99 }, soldiers) === 0, "knowing only charm-shot, aether and silver are no use");
    check(ARMS_MATERIALS[3].includes("dragonstone") && ARMS_MATERIALS[1].includes("amber"), "dragonstone for cores, amber for charms");
    const inv: Record<string, number> = { silver: 30, copper: 5 };
    const kept = keepArms(3, inv, soldiers);
    check(kept.tier === 2 && near(inv.silver!, 28) && inv.copper === 5, `the garrison spends its silver keeping resonant arms: ${JSON.stringify(inv)}`);
    check(keepArms(3, {}, soldiers).tier === 0 && Object.keys(keepArms(2, { ink: 99 }, 0).spent).length === 0, "nothing to keep, nothing spent");
  });

  it("testAquatic", () => {
    const Z = MARINE_ZONE_CODES;

    // 1. Who lives where.
    check(aquaticZoneCodes(41).includes(Z.TRENCH) && aquaticZoneCodes(41).includes(Z.ABYSSAL), "the Theocracy's whale-lords live in the trenches");
    check(aquaticZoneCodes(42).includes(Z.REEF) && !aquaticZoneCodes(42).includes(Z.PELAGIC), "the Meridian Chain keeps to the reefs and shallows");
    check(aquaticZoneCodes(35).join() === String(Z.SHELF) && aquaticZoneCodes(47).join() === String(Z.SHELF), "toads and hippos take only the shallows");
    check(aquaticZoneCodes(30).length === 0 && aquaticZoneCodes(33).length === 0 && aquaticZoneCodes(null).length === 0,
      "land peoples, and the freshwater River Folk, found no towns in the sea");
    check(!aquaticZoneCodes(41).includes(Z.FROZEN), "nobody settles under the ice");

    // 2. Founding.
    const parent = (factionId: number, cells: BurgExpansionSnapshot["candidates"][number]["neighborCandidates"]) => ({
      burgId: 7, name: "Coral Throne", cellId: 100, wealth: 5000, food: 5000, unrest: 0, popNull: 4000, popAttuned: 0,
      factionId, existingSatellites: 0, neighborCandidates: cells,
    });
    const land = { id: 101, biome: 6, elevation: 30 };
    const reef = { id: 102, biome: 0, elevation: 10, marineZone: Z.REEF };
    const snap = (p: ReturnType<typeof parent>): BurgExpansionSnapshot => ({ tick: 20, loreDate: "", maxBurgId: 1400, takenNames: [], candidates: [p] });
    const theo = stepBurgExpansion(snap(parent(41, [land, reef])), { random: () => 0.1 });
    check(theo.founded.length === 1 && theo.founded[0]!.type === "UNDERSEA" && theo.founded[0]!.cellId === 102, `the Theocracy settles the reef first: ${JSON.stringify(theo.founded)}`);
    const sat = theo.deltas.find((d: any) => d.kind === "burg.createSatellite") as any;
    check(sat.settlementType === "UNDERSEA" && sat.name === "Coral Reef" && sat.resourceProfile.primary.some((s: any) => s.key === "pearls"),
      `it gathers the reef's pearls: ${JSON.stringify(sat)}`);
    check(theo.deltas.some((d: any) => d.kind === "event.log" && /beneath the waves/.test(d.message)), "the founding is told as a town beneath the waves");
    const mer = stepBurgExpansion(snap(parent(42, [land, reef])), { random: () => 0.1 });
    check(mer.founded[0]!.type !== "UNDERSEA" && mer.founded[0]!.cellId === 101, "the Meridian Chain takes the nearest site, here the land");
    const merSea = stepBurgExpansion(snap(parent(42, [reef])), { random: () => 0.1 });
    check(merSea.founded[0]!.type === "UNDERSEA", "and the reef when it is what lies nearest");
    const shelf = { id: 103, biome: 0, elevation: 15, marineZone: Z.SHELF };
    const rich = stepBurgExpansion(snap(parent(41, [shelf, land, reef])), { random: () => 0.1 });
    check(rich.founded[0]!.cellId === 102, "sea-folk settle the richest water in reach: the reef before the nearer bare shelf");

    // 3. What they gather.
    const keys = (z: number) => underseaProfile(z).primary.map((s) => s.key);
    check(keys(Z.REEF).includes("pearls") && keys(Z.PELAGIC).includes("blubber") && keys(Z.SHELF).includes("salt") && keys(Z.TRENCH).includes("stone"),
      "reefs give pearls, the open sea blubber, the shelf salt, the trench sea-floor stone");
    for (const z of [Z.SHELF, Z.REEF, Z.KELP, Z.PELAGIC, Z.ABYSSAL, Z.TRENCH]) {
      const total = underseaProfile(z).primary.reduce((s, p) => s + p.share, 0);
      check(Math.abs(total - 1) < 1e-9, `zone ${z}'s gatherers add up to everyone (${total})`);
    }
    check(stockFor("fish") === "SEA" && stockFor("pearls") === "SEA" && stockFor("blubber") === "SEA", "fish, pearls and blubber all come from the sea's life");
    check(underseaName("Abyssal Trench", Z.TRENCH) === "Abyssal Trench" && underseaName("Gull Rest", Z.KELP) === "Gull Kelpwood", "towns are named for their waters");
    check(marinePreyCap(Z.SHELF) === 100 && marinePreyCap(Z.PELAGIC) === 70 && marinePreyCap(Z.ABYSSAL) === 35 && marinePreyCap(Z.TRENCH) === 25,
      "the open and deep sea carry fewer fish than the shelf");

    // 4. Building on the sea floor.
    const terrain = generateRegionTerrain({ cellId: 102, elevation: 10, biome: 0, neighbors: [], hasRiver: false });
    check(terrain.isWaterRegion, "a sea cell's region is water");
    const want = { DISTRICT: 2, FARM: 2, QUARRY: 1 };
    const under = placePlots({ terrain, existing: [], want, underwater: true });
    check(under.filter((p) => p.kind === "DISTRICT").length === 2 && under.filter((p) => p.kind === "FARM").length === 2 && under.some((p) => p.kind === "QUARRY"),
      `an underwater town builds its districts, kelp beds and quarry on the sea floor: ${JSON.stringify(under.map((p) => p.kind))}`);
    check(placePlots({ terrain, existing: [], want }).length === 0, "a land town builds nothing in open water");
    const plan = (underwater: boolean) => planProject({
      workers: 10, urbanTier: 1, infra: new Map([["HUT", 10], ["GRANARY", 1]]), projects: [], inventory: { stone: 200 },
      homeShortfall: 0, workNeeds: new Map([["CAMP", 6]]), unrest: 0, underwater,
    });
    check(plan(true)?.building === "CAMP", `with only sea-floor stone, an underwater town builds a sea farm for its fishers: ${JSON.stringify(plan(true))}`);
    check(plan(false) === null, "a land town cannot build with stone alone");

    // 5. Coral.
    check(keys(Z.REEF).includes("coral") && keys(Z.KELP).includes("coral") && !keys(Z.PELAGIC).includes("coral"), "reefs and kelp-beds give coral, the open sea none");
    check(stockFor("coral") === "SEA" && MATERIAL_A.includes("coral") && getProfessionForGood(72).profession === "Quarryman", "coral is cut by quarrymen from the reef's life and builds as timber does");
    const coralPlan = planProject({
      workers: 10, urbanTier: 1, infra: new Map([["HUT", 10], ["GRANARY", 1]]), projects: [], inventory: { coral: 200, stone: 40 },
      homeShortfall: 0, workNeeds: new Map([["CAMP", 12]]), unrest: 0, underwater: false,
    });
    check(coralPlan?.building === "CAMP", `coral builds as timber, even for a town on land that trades for it: ${JSON.stringify(coralPlan)}`);

    // 6. The Theocracy under the sea.
    const town = (burgId: number, o: Partial<Parameters<typeof townsKeptOnLand>[0][number]> = {}) => ({ burgId, name: `T${burgId}`, port: false, isCapital: false, foreignNeighbours: 0, people: 1000, ...o });
    const kept = townsKeptOnLand([town(1, { isCapital: true, port: true }), town(2, { foreignNeighbours: 40 }), town(3, { port: true }), town(4, { foreignNeighbours: 10 }), town(5)], 2);
    check(kept.has(3) && kept.has(2) && !kept.has(1) && kept.size === 2, `ports, then frontier towns, stay on land to trade; never the capital: ${[...kept]}`);
    const cells = [{ id: 1, zone: Z.SHELF, dist: 10, x: 0, y: 0 }, { id: 2, zone: Z.REEF, dist: 14, x: 0, y: 0 }, { id: 3, zone: Z.KELP, dist: 30, x: 0, y: 0 }];
    check(pickSeaCell(cells, new Set())!.id === 2, "a moved town settles the richest water close by: the reef");
    check(pickSeaCell(cells, new Set([2]))!.id === 1 && pickSeaCell(cells, new Set([1, 2, 3])) === null, "not a taken cell; the far kelp is too far");
    const pyrite = seaProfileFrom({ marketId: 54, primary: [
      { goodId: 4, key: "iron", share: 0.6 }, { goodId: 9, key: "grain", share: 0.3 }, { goodId: 1, key: "wood", share: 0.1 },
    ], crafted: [{ goodId: 54, key: "boots", targetOutput: 1 }] } as any, Z.REEF);
    const share = (k: string) => pyrite.primary.find((p) => p.key === k)?.share || 0;
    check(Math.abs(share("iron") - 0.6) < 1e-9 && !share("grain") && !share("wood") && share("fish") > 0.2 && share("pearls") > 0 && share("coral") > 0,
      `it keeps its mines and trades fields and forests for the sea: ${JSON.stringify(pyrite.primary)}`);
    check(Math.abs(pyrite.primary.reduce((t, p) => t + p.share, 0) - 1) < 0.001 && (pyrite as any).marketId === 54 && Array.isArray((pyrite as any).crafted),
      "its gatherers still add up to everyone, and its market and workshops are kept");
    check(LAND_GATHERER_TRADES.includes("Farmer") && LAND_GATHERER_TRADES.includes("Woodcutter") && LAND_GATHERER_TRADES.includes("Hunter & Trapper")
      && !LAND_GATHERER_TRADES.includes("Miner") && !LAND_GATHERER_TRADES.includes("Fisherman") && !LAND_GATHERER_TRADES.includes("Quarryman"),
      `farmers, herders, woodcutters and hunters take up the nets; miners and quarrymen keep their trade: ${LAND_GATHERER_TRADES}`);
  });

  it("testLabour", () => {
    const wf = (o: Record<string, number>) => new Map(Object.entries(o).map(([k, v]) => [k, { records: v }]));
    const GRAIN = { goodId: 9, share: 0.6 };
    const IRON = { goodId: 4, share: 0.4 };
    const FISH = { goodId: 11, share: 0.8 };

    // 1. Farm crews.
    const crewed = assessLabour({
      workforce: wf({ Farmer: 1, Blacksmith: 5, "Disenfranchised Laborer": 3 }), infra: new Map([["FARM", 2]]),
      primarySlots: [GRAIN, IRON], foodProduced: 500, foodNeed: 100, foodStored: 5000,
    });
    check(crewed.vacancies === FARM_CREW_MIN * 2 - 1 && crewed.neededTrade === "Farmer" && !crewed.hungry, `two farms want four farmers, one is left: ${JSON.stringify(crewed)}`);
    check(crewed.retrain.length === 1 && crewed.retrain[0]!.from === "Disenfranchised Laborer" && crewed.retrain[0]!.workers === 1,
      `a labourer takes up the empty farm first (one a day in a small town): ${JSON.stringify(crewed.retrain)}`);
    const full = assessLabour({ workforce: wf({ Farmer: 4, Blacksmith: 5 }), infra: new Map([["FARM", 2]]), primarySlots: [GRAIN], foodProduced: 500, foodNeed: 100, foodStored: 0 });
    check(full.neededTrade === null && full.retrain.length === 0, "a crewed, fed town changes nothing");
    const sea = assessLabour({ workforce: wf({ Fisherman: 0, Quarryman: 4 }), infra: new Map([["CAMP", 1]]), primarySlots: [FISH, { goodId: 2, share: 0.2 }], foodProduced: 500, foodNeed: 100, foodStored: 9999, underwater: true });
    check(sea.vacancies === 2 && sea.neededTrade === "Fisherman" && sea.retrain[0]?.from === "Quarryman", `a sea farm is crewed by fishers: ${JSON.stringify(sea)}`);

    // 2. Hunger.
    const big = wf({ Farmer: 20, "Disenfranchised Laborer": 2, Weaver: 40, Potter: 30, "City Watchman": 50, "Sanctuary Healer": 30, Miner: 10 });
    const hungry = assessLabour({ workforce: big, infra: new Map([["FARM", 2]]), primarySlots: [GRAIN, IRON], foodProduced: 900, foodNeed: 1000, foodStored: 0 });
    const moved = hungry.retrain.reduce((s, r) => s + r.workers, 0);
    check(hungry.hungry && hungry.neededTrade === "Farmer" && moved === Math.max(2, Math.ceil(182 * 0.03)), `a hungry town of 182 workers retrains 3% (6) a day: ${JSON.stringify(hungry.retrain)}`);
    check(hungry.retrain[0]!.from === "Disenfranchised Laborer" && hungry.retrain[0]!.workers === 1, "labourers first, keeping one");
    check(!hungry.retrain.some((r) => r.from === "City Watchman" || r.from === "Sanctuary Healer" || r.from === "Farmer"), "never its guards, healers or food workers");
    check(hungry.retrain.filter((r) => r.from !== "Disenfranchised Laborer").every((r) => r.workers >= 1), "other trades give workers proportionally in acute food crisis");
    const lone = assessLabour({ workforce: wf({ Farmer: 1, Weaver: 1, "City Watchman": 3 }), infra: new Map(), primarySlots: [GRAIN], foodProduced: 1, foodNeed: 100, foodStored: 0 });
    check(lone.retrain.length === 0, "a trade is never emptied");

    // 3. Not hungry.
    const stores = assessLabour({ workforce: big, infra: new Map([["FARM", 1]]), primarySlots: [GRAIN], foodProduced: 900, foodNeed: 1000, foodStored: 1000 * 31 });
    check(!stores.hungry && stores.retrain.length === 0, "a town eating from a month of stores waits");
    const mine = assessLabour({ workforce: big, infra: new Map(), primarySlots: [IRON], foodProduced: 0, foodNeed: 1000, foodStored: 0 });
    check(mine.neededTrade === null, "a mining town with no food goods cannot farm (it trades for bread)");

    // 4. Recruiting.
    const offer = { burgId: 1, factionId: 30, trade: "Farmer", workers: 2, wealth: 100, x: 0, y: 0 };
    const donors = [
      { burgId: 2, factionId: 30, spare: 3, x: 300, y: 0 },
      { burgId: 3, factionId: 30, spare: 3, x: 50, y: 0 },
      { burgId: 4, factionId: 31, spare: 9, x: 1, y: 0 },
      { burgId: 5, factionId: 30, spare: 9, x: 5000, y: 0 },
    ];
    const hired = planRecruits([offer], donors, new Map());
    check(hired.length === 1 && hired[0]!.fromBurgId === 3 && hired[0]!.people === 12 && !hired[0]!.paidByFaction,
      `one crew a day, from the nearest town of the same faction, paid by the town: ${JSON.stringify(hired)}`);
    const broke = planRecruits([{ ...offer, wealth: 2 }], donors, new Map([[30, 100]]));
    check(broke.length === 1 && broke[0]!.paidByFaction && broke[0]!.bounty === RECRUIT_BOUNTY, "a broke town's faction pays the bounty");
    check(planRecruits([{ ...offer, wealth: 2 }], donors, new Map()).length === 0, "nobody pays, nobody comes");
    check(planRecruits([{ ...offer, burgId: 9, x: 9000 }], donors, new Map()).length === 0, "nobody travels from too far away");
    check(spareForRecruits(wf({ "Disenfranchised Laborer": 4, Laborer: 1, Weaver: 9 })) === 3, "a town spares its labourers beyond one, not its craftsmen");

    // 5. Fair shares.
    const t = takeProportional([100, 50, 10, 10, 10, 10, 10, 10], 12);
    check(t.reduce((s, v) => s + v, 0) === 12 && t[0] === 6 && t[1] === 3, `12 people from groups of 100, 50 and six tens: ${t}`);
    const many = takeProportional(Array(30).fill(5).concat([60]), 12);
    check(many[30] === 4 && many.reduce((s, v) => s + v, 0) === 12, `the big group gives its share (4 of 12), not the remainder too: ${many}`);
    check(takeProportional([3, 2], 99).join() === "3,2" && takeProportional([], 5).length === 0, "never more than there is");
    const rows = [
      { burgId: 1, species: "a", profession: "Weaver", ageBand: "ADULT", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 18 },
      { burgId: 1, species: "b", profession: "Weaver", ageBand: "ADULT", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 6 },
      { burgId: 1, species: "a", profession: "Weaver", ageBand: "CHILD", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 50 },
    ];
    const ops = planRetrainOps(rows, [{ burgId: 1, from: "Weaver", to: "Farmer", people: 12 }]);
    const net = (prof: string, sp: string) => ops.filter((o) => o.profession === prof && o.species === sp).reduce((s, o) => s + o.delta, 0);
    check(net("Weaver", "a") === -9 && net("Farmer", "a") === 9 && net("Weaver", "b") === -3 && net("Farmer", "b") === 3,
      `retraining keeps each species' share, adults only: ${JSON.stringify(ops)}`);
  });

  it("testArmy", () => {
    // 1. Which company.
    check(bestCompany({ urbanTier: 1, known: ["ranged", "mounted"], hasSchool: false }).kind === "infantry", "a small town raises foot soldiers");
    check(bestCompany({ urbanTier: 3, known: [], hasSchool: true }).kind === "infantry", "without knowledge, foot soldiers even in a city");
    check(bestCompany({ urbanTier: 3, known: ["ranged", "mounted", "mage"], hasSchool: false }).kind === "mounted", "a town raises riders; mages need a school");
    check(bestCompany({ urbanTier: 3, known: ["ranged", "mounted", "mage"], hasSchool: true }).kind === "mage", "with a school, battle-mages");
    check(bestCompany({ urbanTier: 4, known: ["ranged", "mounted", "mage", "airship"], hasSchool: true }).kind === "airship", "the great cities fly airships");
    check(eligibleCompanies({ urbanTier: 3, known: ["ranged", "mounted"], hasSchool: false }).map((c) => c.kind).join() === "mounted,ranged,infantry",
      "it falls back to lesser companies, down to foot");
    check(garrisonFor(2, false) === 96 && garrisonFor(1, false) === 0 && garrisonFor(4, true) === 0, "garrisons in villages and up, not hamlets or outposts");

    // 2. Orders and stand-downs.
    check(orderSlots(PEOPLE_PER_ORDER * 4.6, 3, false) === 4 && orderSlots(200, 2, false) === 1 && orderSlots(200, 1, false) === 0 && orderSlots(90000, 4, true) === 0,
      "one company per PEOPLE_PER_ORDER people; hamlets and outposts raise none");
    const towns = [
      { burgId: 1, people: PEOPLE_PER_ORDER * 6, urbanTier: 3, isSatellite: false, openOrders: 0 },
      { burgId: 2, people: PEOPLE_PER_ORDER * 1.6, urbanTier: 3, isSatellite: false, openOrders: 0 },
      { burgId: 3, people: PEOPLE_PER_ORDER * 0.4, urbanTier: 2, isSatellite: false, openOrders: 0 },
    ];
    const people = 41600;
    const war = reviewArmy({ atWar: true, people, army: 0, towns });
    check(Math.round((people * WAR_ARMY_SHARE) / COMPANY_SIZE) === 13 && war.orders.length === 8 && war.orders.slice(0, 3).join() === "1,2,3",
      `at war, 3% of 40,000 wants 13 companies; these towns have room for 8 (6 + 1 + 1), the largest first: ${war.orders}`);
    check(war.orders.filter((b) => b === 3).length === 1 && war.orders.filter((b) => b === 1).length === 6, "no town is asked for more than its share");
    const ordered = reviewArmy({ atWar: true, people, army: 0, towns: towns.map((t) => ({ ...t, openOrders: t.burgId === 1 ? 5 : 0 })) });
    check(ordered.orders.join() === "1,2,3", `a town busy with orders takes only what room it has left: ${ordered.orders}`);
    const nearly = reviewArmy({ atWar: true, people, army: 1150, towns });
    check(nearly.orders.length === 1, `companies are ordered only for what the army still lacks (98 more: one company): ${nearly.orders}`);
    const full = reviewArmy({ atWar: true, people, army: 1248, towns });
    check(full.orders.length === 0, "an army at strength orders nothing");
    const peace = reviewArmy({ atWar: false, people, army: 2000, towns });
    check(peace.orders.length === 0 && peace.standDown === 192, `in peace a tenth stands down, whole workers: ${peace.standDown}`);
    check(reviewArmy({ atWar: false, people, army: Math.floor(people * PEACE_ARMY_SHARE), towns }).standDown === 0, "the standing army stays");

    // 3. Costs.
    const foot = COMPANY_BY_KIND.get("infantry")!;
    check(raiseCost(foot, { arms: 8 }, 0)?.coin === 0, "finished arms");
    check(raiseCost(foot, { iron: 5, bronze: 3 }, 0)?.coin === 0, "or the metal to forge them");
    check(raiseCost(foot, { iron: 5 }, 100)?.coin === 3 * ARMS_COIN, "or coin for what is missing");
    check(raiseCost(foot, {}, 5) === null, "a poor town with no metal waits");
    const riders = COMPANY_BY_KIND.get("mounted")!;
    check(raiseCost(riders, { iron: 99, tack: 99 }, 999) === null, "no horses, no riders: coin buys only arms");

    // 4. Standing down.
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const d = splitDisband(960, rnd);
    check(d.home + d.abroad + d.bandit === 960, `every soldier is accounted for: ${JSON.stringify(d)}`);
    check(d.home > d.abroad && d.home > d.bandit && d.home % 12 === 0, "most go home, in whole workers");
    const odd = splitDisband(100, rnd);
    check(odd.home + odd.abroad + odd.bandit === 100, "odd numbers too");
  });

  it("testRegionalPlots", () => {
    const neighbors = [0, 1, 2, 3, 4, 5].map((i) => ({
      biome: [6, 6, 4, 9, 3, 6][i]!, elevation: [40, 65, 30, 80, 35, 45][i]!, angle: i * 1.05 - 3,
    }));
    const input: RegionTerrainInput = { cellId: 101, elevation: 42, biome: 6, neighbors, hasRiver: true };
    const want = { DISTRICT: 15, FARM: 66, CAMP: 85, QUARRY: 58, MINE: 71 };

    // 1. Same land.
    const t = generateRegionTerrain(input);
    const view = new RegionalInstance(101, { cellId: 101, terrain: { elevation: 42, biome: 6 }, burg: null, features: { routes: ["River Ostra"] }, neighbors, citizens: [] });
    let same = true;
    for (let i = 0; i < 10000; i++) if (view.elevationMap[i] !== t.elevation[i] || view.biomeMap[i] !== t.biome[i]) same = false;
    check(same, "the map view and the sim must generate the same elevation and biomes");

    // 2. Plots.
    const plots = placePlots({ terrain: t, existing: [], want });
    const count = (k: string) => plots.filter((p) => p.kind === k).length;
    for (const [k, v] of Object.entries(want)) check(count(k) === v, `${k}: wanted ${v}, placed ${count(k)}`);
    const first = plots.find((p) => p.kind === "DISTRICT")!;
    check(Math.hypot(first.rx - 50, first.ry - 50) <= 2, `the first district is at the centre, got (${first.rx}, ${first.ry})`);
    const keys = new Set(plots.map((p) => `${p.rx},${p.ry}`));
    check(keys.size === plots.length, "two plots share a cell");
    check(plots.every((p) => t.ground[p.ry * 100 + p.rx] !== GROUND.WATER), "a plot stands on water");
    const districts = plots.filter((p) => p.kind === "DISTRICT");
    check(districts.every((d, i) => i === 0 || districts.slice(0, i).some((e) => Math.max(Math.abs(e.rx - d.rx), Math.abs(e.ry - d.ry)) === 1)),
      "each new district touches one already built");

    // 3. Ground.
    const hillsExist = Array.from({ length: 10000 }, (_, i) => suitability(t, i, "MINE", false, true)).some((s) => s !== Infinity);
    check(hillsExist, "the sample region has hills");
    check(plots.filter((p) => p.kind === "MINE").every((p) => { const i = p.ry * 100 + p.rx; return t.ground[i] === GROUND.CRAGS || t.elevation[i]! > 55; }),
      "every mine stands in the hills or crags");
    check(plots.filter((p) => p.kind === "FARM").every((p) => t.ground[p.ry * 100 + p.rx] !== GROUND.CRAGS), "no farm on the crags");

    // 4. Outposts.
    const hubs = plots.filter((p) => p.kind === "DISTRICT" || p.kind === "OUTPOST");
    const far = plots.filter((p) => p.kind !== "DISTRICT" && p.kind !== "OUTPOST")
      .filter((p) => Math.min(...hubs.map((h) => Math.hypot(h.rx - p.rx, h.ry - p.ry))) > OUTPOST_RADIUS);
    check(far.length === 0, `${far.length} work plots stand farther than ${OUTPOST_RADIUS} from any hub`);
    check(count("OUTPOST") >= 1, "the hills are far enough off that the mines need an outpost");

    // 5. Stability.
    const half: Plot[] = placePlots({ terrain: t, existing: [], want: { DISTRICT: 5, FARM: 20, CAMP: 20 } });
    const more = placePlots({ terrain: t, existing: half, want });
    const all = [...half, ...more];
    check(new Set(all.map((p) => `${p.rx},${p.ry}`)).size === all.length, "new plots never land on standing ones");
    check(more.filter((p) => p.kind === "FARM").length === 46 && more.filter((p) => p.kind === "DISTRICT").length === 10, "only the missing plots are added");
    const sea = generateRegionTerrain({ cellId: 7, elevation: 10, biome: 0, neighbors: [], hasRiver: false });
    check(placePlots({ terrain: sea, existing: [], want }).length === 0, "a region at sea gets no land plots");
    const out = stepRegionalPlots({ tick: 9, towns: [{ burgId: 3, cellId: 101, want: { DISTRICT: 1, FARM: 2 }, existing: [], terrain: input }] });
    check(out.placed === 3 && out.deltas.every((d: any) => d.kind === "regionalPlot.create" && d.cellId === 101 && d.burgId === 3 && d.tick === 9), "the step emits one create per plot");

    // 6. Wants.
    const w = plotsWanted(new Map([["HUT", 30], ["HOUSE", 40], ["TENEMENT", 10], ["FARM", 4], ["MINE", 2]]));
    check(w.DISTRICT === Math.ceil(150 / DISTRICT_WORKERS) && w.FARM === 4 && w.MINE === 2 && w.CAMP === 0, `wants ${JSON.stringify(w)}`);
    check(plotsWanted(new Map()).DISTRICT === 1, "every town has at least its centre");
    check(needsPlots(w, { DISTRICT: 2, FARM: 4, MINE: 1 }) && !needsPlots(w, { DISTRICT: 2, FARM: 4, MINE: 2 }), "needsPlots compares each kind");
  });

  it("testSimHealth", () => {
    function burg(popNull: number, popAttuned: number, extra: Record<string, unknown> = {}): any {
      return {
        burgId: 1,
        name: "Testford",
        popNull,
        origPopNull: popNull,
        popAttuned,
        popGrowthPool: 0,
        popDeparturePool: 0,
        speciesDemographics: '{"Wolf-Kin":1}',
        recordUnit: 10,
        ...extra,
      };
    }

    function runLedger(b: any, o: { popNullDelta?: number; health?: number; unrest?: number; food?: number }) {
      const ledger = ledgerForBurg(b);
      const cohortGrowthOps: any[] = [];
      const cohortRetireReqs: any[] = [];
      const res = stepBurgPopulationLedger({
        burg: b,
        ledger,
        totalPop: b.origPopNull + b.popAttuned,
        newFood: o.food ?? 100000,
        newHealth: o.health ?? 90,
        newUnrest: o.unrest ?? 10,
        starvationDeaths: 0,
        popNullDelta: o.popNullDelta ?? 0,
        popAttunedDelta: 0,
        departedDead: 0,
        departedLeft: 0,
        cohortGrowthOps,
        cohortRetireReqs,
        emptiedFamineBurgs: [],
        emptiedRuinedBurgs: [],
        workforceDirtyBurgs: new Set<number>(),
        random: () => 0.5,
      });
      return { res, cohortGrowthOps, cohortRetireReqs };
    }

    // 1. Shared losses
    {
      const { res } = runLedger(burg(1000, 3000), { popNullDelta: -400 });
      assert.equal(res.newPopNull, 900, `Nulls should lose a quarter of 400, got ${1000 - res.newPopNull}`);
      assert.equal(res.newPopAttuned, 2700, `Attuned should lose three quarters of 400, got ${3000 - res.newPopAttuned}`);
    }

    // 2. Births without Nulls
    {
      const { res } = runLedger(burg(0, 36000), {});
      assert.ok(res.growthPool > 0, `A healthy, calm town of 36,000 attuned should grow, pool ${res.growthPool}`);
    }

    // 3. Natural deaths
    {
      const { res } = runLedger(burg(5000, 5000), { health: 30, unrest: 90 });
      assert.ok(res.growthPool < 0, `A sick, rioting town (no births) should lose people to natural deaths, pool ${res.growthPool}`);
      const healthy = runLedger(burg(5000, 5000), { health: 90, unrest: 10 }).res;
      assert.ok(healthy.growthPool > 0, "A healthy town should still grow overall");
    }

    // 4. Economic headcount
    {
      assert.equal(econPop({ popNull: 36000, popAttuned: 36000 }), 36000, "Matches pop_null at world start");
      assert.equal(econPop({ popNull: 0, popAttuned: 36000 }), 18000, "A town without Nulls still eats");
      assert.equal(econPop({ popNull: -5, popAttuned: null }), 0);
    }

    // 5. Cohort reconciliation
    {
      const scaledBuckets = scaleBuckets([{ id: 0, count: 6000 }, { id: 1, count: 3000 }, { id: 2, count: 1001 }], 5000);
      const total = Array.from(scaledBuckets.values()).reduce((a, b) => a + b, 0);
      assert.equal(total, 5000, `Rescaled buckets must sum exactly to the target, got ${total}`);
      assert.equal(scaledBuckets.get(0), 3000);
      assert.equal(scaledBuckets.get(1), 1500);
      assert.equal(scaledBuckets.get(2), 500);
    }

    // 6. Cartel recruits
    {
      assert.deepEqual(recruitSplit({ popNull: 100, popAttuned: 300 }, 12), { popNull: -3, popAttuned: -9 });
      assert.deepEqual(recruitSplit({ popNull: 0, popAttuned: 300 }, 12), { popAttuned: -12 });
      assert.deepEqual(recruitSplit({ popNull: 0, popAttuned: 0 }, 12), {});
    }

    // 7. Grain market across factions
    {
      const city = burg(5000, 5000, { burgId: 1, food: 0, wealth: 2000, factionId: 1 });
      const farmTown = burg(1000, 1000, { burgId: 2, food: 100000, wealth: 0, factionId: 2 });
      const r = applyFoodAndTributeFlows({
        burg: city, workingBurgs: [city, farmTown], factionId: 1, isTradeBlockaded: false,
        incomingTributes: new Map(), foodProduced: 0, wealthDelta: 0, military: {},
      });
      assert.ok(r.marketBought > 0, "The city should buy grain from the other faction's granary");
      assert.equal(farmTown.food, 100000 - r.marketBought, "Bought grain must leave the seller's granary");
      assert.equal(farmTown.wealth, Math.ceil(r.marketBought / GRAIN_PER_WEALTH), "The seller must be paid");
      assert.ok(r.wealthDelta < 0, "The buyer must pay");
    }

    // 8. Subsistence farming
    {
      const broke = burg(20000, 20000, { burgId: 3, food: 0, wealth: 0, factionId: 9 });
      const r = applyFoodAndTributeFlows({
        burg: broke, workingBurgs: [broke], factionId: 9, isTradeBlockaded: false,
        incomingTributes: new Map(), foodProduced: 0, wealthDelta: 0, military: {}, farmLevel: 10,
      });
      const cap = SUBSISTENCE_BASE + 10 * SUBSISTENCE_PER_FARM;
      assert.equal(r.subsistence, cap, `A broke town eating 20,000 should raise its full subsistence cap ${cap}`);
      assert.equal(r.foodDelta, cap - 20000, "Subsistence offsets part of what the town eats");
      const small = burg(1000, 1000, { burgId: 4, food: 0, wealth: 0, factionId: 9 });
      const rs = applyFoodAndTributeFlows({
        burg: small, workingBurgs: [small], factionId: 9, isTradeBlockaded: false,
        incomingTributes: new Map(), foodProduced: 0, wealthDelta: 0, military: {},
      });
      assert.equal(rs.foodDelta, 0, "A small town can feed itself entirely from subsistence");
    }

    // 9. Capitals are not abandoned to chaos in one stroke
    {
      const crisis = (isCapital: boolean) => {
        const b = burg(30000, 30000, { burgId: 1, isCapital, urbanTier: 4 });
        const events: any[] = [];
        const r = evaluateCivicAndCrisisEvents({
          burg: b, tick: 33, chaosIntensity: 100, foodDelta: -20000, newFood: 0, newHealth: 20, newUnrest: 90,
          starvationDeaths: 0, banditDefectors: 0, receivedTribute: undefined, popNullDelta: 0, departedLeft: 0,
          workingOutlaws: [], outlawManpowerDeltas: new Map(), events, tags: [], random: () => 0.5,
        });
        return { r, ruined: events.some((e) => e.type === "BURG_ABANDONED_TO_CHAOS"), name: b.name };
      };
      const town = crisis(false);
      assert.ok(town.ruined && town.r.departedLeft > 0, "An ordinary town in chaos, famine and riot is abandoned");
      const capital = crisis(true);
      assert.ok(!capital.ruined && capital.r.departedLeft === 0 && !capital.name.startsWith("[Ruin]"), "A capital is not abandoned in one stroke");
    }
  });
});
