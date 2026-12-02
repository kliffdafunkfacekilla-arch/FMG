import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { ensureTestWorldReady } from "../helpers/dbHarness.js";

import pool from "../../src/db/pool.js";
import { settleSatellite } from "../../src/engine/agents/burgExpansionAgent.js";
import { recordLedger, splitByShare } from "../../src/engine/agents/burgOperationsAgent.js";
import { DAYS_PER_YEAR } from "../../src/engine/canon/calendar.js";
import { flushStepDeltas } from "../../src/engine/deltas/index.js";
import { chooseCitizens, type Candidate } from "../../src/engine/entities/citizens.js";
import {
  formatLedgerReport,
  groupsGap,
  headcountGap,
  LEDGER_TOLERANCE,
  reconcileTownLedgers,
  type TownLedger,
} from "../../src/engine/entities/ledgerReport.js";
import { attachLivesToNpcs, citizenIdOfNpc, getLifeStories } from "../../src/engine/entities/lifeStory.js";
import {
  backfillPopulationCohorts,
  checkCohortConservation,
  findNotableCitizenIds,
  getBurgCohortWorkforce,
  getBurgLivingTotals,
} from "../../src/engine/entities/population.js";
import { mapNpcIdToEntityRef, npcMatchesRef } from "../../src/engine/entities/refs.js";
import { backfillEntities, ensureEntity, getEntityByRef, markEntityDead } from "../../src/engine/entities/registry.js";
import { unfocusArea } from "../../src/engine/lod/demote.js";
import { focusArea } from "../../src/engine/lod/focus.js";
import { promoteFromCohort } from "../../src/engine/lod/promote.js";
import {
  applyFoodAndTributeFlows,
  applyGranaryAndCirculationCaps,
  FEEDER_HAUL_SHARE,
  GRANARY_DAYS,
} from "../../src/engine/macro/burgOperations/food.js";
import {
  assessHousing,
  beggarPressure,
  employedWorkforce,
  HOMES,
  planHomeBuilds,
  startingHomes,
  WORKER_SIZE,
  workersIn,
} from "../../src/engine/macro/burgOperations/housing.js";
import { ledgerForBurg } from "../../src/engine/macro/burgOperations/populationLedger.js";
import { MIGRANT_FOOD_DAYS, settleMigrants } from "../../src/engine/macro/burgOperations/step.js";
import type { BurgUpdateRecord, WorkingBurg } from "../../src/engine/macro/burgOperations/types.js";
import { applyLives } from "../../src/engine/macro/lives/apply.js";
import { loadLives } from "../../src/engine/macro/lives/load.js";
import {
  RATES,
  stepLives,
  type LifeNotable,
  type LivesPlan,
  type LivesSnapshot,
} from "../../src/engine/macro/lives/step.js";
import {
  EMBARGO_SETTLED_CORRUPTION,
  stepParagons,
  type ParagonsSnapshot,
} from "../../src/engine/macro/paragons/step.js";
import { generateBurgSectorLayers } from "../../src/engine/maps/SectorMapGenerator.js";
import { generateWardDistrictMap } from "../../src/engine/maps/WardDistrict.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { writeBackNpcDeath } from "../../src/engine/micro/writeBack.js";
import {
  cultureFor,
  familyName,
  loadTownNameBooks,
  NameBook,
  nameSpace,
  stripRole,
} from "../../src/engine/names/names.js";
import { PEOPLES, peopleFor } from "../../src/engine/names/peoples.js";
import { mulberry32 } from "../../src/engine/rng.js";
import { validateActorIds } from "../../src/engine/threads/threadEngine.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";
import { worldFingerprint } from "../../src/scripts/tickFingerprint.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

describe("Population, Cohorts & Citizen LOD (Integration)", () => {
  before(() => ensureTestWorldReady());

  describe("Cohorts & Deterministic Promotion", () => {
    it("backfills cohorts with exact conservation, matches workforce, promotes deterministically, and protects event notables", async () => {
      const done = await isolateTest();
      try {
        // 1. Backfill cohorts inside isolated test transaction and verify exact conservation across EVERY burg
        const bf = await backfillPopulationCohorts(pool, { force: true, tick: 1 });
        assert.ok(bf.cohorts > 100 && bf.cohortPeople > 100000, `Unexpected cohort backfill summary: ${JSON.stringify(bf)}`);
        assert.ok(bf.notablesRegistered < 5000, `Unexpected notable homonym fanout: ${bf.notablesRegistered}`);
        const report = await checkCohortConservation(pool);
        assert.equal(report.mismatches.length, 0, `Conservation mismatches found: ${JSON.stringify(report.mismatches.slice(0, 5))}`);

        // 2. Cohort workforce adapter matches exact truth (cohorts + living adult notable entities) on Burg 1 (Excelsis)
        const expectedWf = await pool.query(
          `SELECT prof, SUM(people)::int AS people
           FROM (
             SELECT COALESCE(profession, '') AS prof, SUM(count)::int AS people
             FROM population_cohorts
             WHERE burg_id = 1 AND age_band = 'ADULT' AND allegiance = 'CIVILIAN' AND count > 0
             GROUP BY 1
             UNION ALL
             SELECT COALESCE(p.profession, '') AS prof, SUM(COALESCE(p.unit_size, 1))::int AS people
             FROM population_demographics p
             WHERE p.settlement_id = 1 AND p.life_stage = 'ADULT' AND p.allegiance_status = 'CIVILIAN' AND p.sim_lod = 'ACTIVE'
             GROUP BY 1
           ) sub
           GROUP BY 1
           ORDER BY 1`
        );
        const cohWfMap = await getBurgCohortWorkforce(pool, [1]);
        const cohWf = cohWfMap.get(1) || {};
        for (const r of expectedWf.rows) {
          assert.equal(cohWf[String(r.prof)]?.people || 0, Number(r.people), `Workforce mismatch for profession "${r.prof}"`);
        }
        assert.ok((cohWf["Merchant Factor"]?.people || 0) > 0 && (cohWf["Caravan Drover"]?.people || 0) > 0, "Excelsis missing cohort logistics crew");
        assert.ok((cohWf["Woodcutter"]?.people || 0) > 0 && (cohWf["Armorer"]?.people || 0) > 0, "Excelsis missing Woodcutter/Armorer workforce");
        assert.equal(cohWf["Fisherman"]?.people || 0, 0, "Landlocked Excelsis must have 0 Fishermen");

        // 3. Deterministic promoteFromCohort (same slotKey -> same citizen, no double decrement; new slotKey -> new citizen)
        const sumBefore = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        const first = await promoteFromCohort(pool, 1, { ageBand: "ADULT", allegiance: "CIVILIAN" }, "guard_gate_a", 1);
        assert.ok(first && !first.alreadyExisted, "First promote must create a new promoted person");
        assert.ok(first.name.includes(" "), "Promoted person must receive a seeded First Last name");
        const ent1 = await getEntityByRef(pool, first.entityRef);
        assert.ok(ent1 && ent1.lod === "micro", "Promoted person must register in entities at micro LOD");
        const sumAfter1 = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(sumAfter1, sumBefore - 1, "Cohort count must decrement by 1 on first promote");

        const repeat = await promoteFromCohort(pool, 1, { ageBand: "ADULT", allegiance: "CIVILIAN" }, "guard_gate_a", 1);
        assert.ok(repeat && repeat.alreadyExisted && repeat.citizenId === first.citizenId, "Same slotKey must return the exact same citizen");
        const sumRepeat = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(sumRepeat, sumAfter1, "Repeating same slotKey must not decrement cohort count again");

        const second = await promoteFromCohort(pool, 1, { ageBand: "ADULT", allegiance: "CIVILIAN" }, "guard_gate_b", 1);
        assert.ok(second && !second.alreadyExisted && second.citizenId !== first.citizenId, "New slotKey must promote a different person");
        const sumAfter2 = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(sumAfter2, sumBefore - 2, "New slotKey must decrement cohort count by 1 more");

        const reportAfterPromote = await checkCohortConservation(pool, [1]);
        assert.equal(reportAfterPromote.mismatches.length, 0, "Conservation must still hold after promotion");

        // 4. Citizens named in chronicle events are preserved as notables (scoped cleanly without homonym bloat)
        const uniqueName = "Vaelor Floodgatekeeper";
        const insEvCit = await pool.query(
          `INSERT INTO population_demographics (
             settlement_id, home_cell_id, name, profession, species, is_null, spark_tier,
             allegiance_status, unit_size, life_stage, age, want, flaw, line_wont_cross
           ) VALUES (1, 30627, $1, 'Miller', 'Wolf-Kin', true, 'NULL', 'CIVILIAN', 1, 'ADULT', 32, 'w', 'f', 'l')
           RETURNING citizen_id`,
          [uniqueName]
        );
        const testCid = Number(insEvCit.rows[0].citizen_id);
        await pool.query(
          `INSERT INTO sim_events (tick, burg_id, type, message, tier) VALUES (99, 1, 'TEST_NAME_PRESERVE', $1, 'MINOR')`,
          [`Courier reported that ${uniqueName} unlocked the eastern floodgate.`]
        );
        const notables = await findNotableCitizenIds(pool);
        assert.ok(notables.has(testCid), `Citizen named in sim_events (${uniqueName}) must be kept as a notable`);
      } finally {
        await done();
      }
    });
  });

  describe("LOD Focus/Unfocus Round Trip", () => {
    it("leaves worldFingerprint identical on zero-activity round trip and retains DECEASED notable on kill", async () => {
      const done = await isolateTest();
      try {
        await backfillPopulationCohorts(pool, { force: true, tick: 1 });
        const maxCitBefore = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0)::int AS m FROM population_demographics`)).rows[0].m);
        const maxAgentBefore = Number((await pool.query(`SELECT COALESCE(MAX(id), 0)::int AS m FROM sim_agents`)).rows[0].m);
        const fpBefore = await worldFingerprint(1, maxCitBefore, maxAgentBefore);

        const cohBefore = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);

        // 1. Focus Excelsis (cell 30627, burg 1) -> promote 3 faces -> Unfocus with zero activity
        const foc1 = await focusArea(pool, { cellIds: [30627], burgId: 1, lod: "micro", desiredFaces: 3, tick: 1 });
        assert.equal(foc1.promoted.length, 3, "Focus must promote 3 faces out of Excelsis cohorts");
        const cohDuring = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(cohDuring, cohBefore - 3);

        const unfoc1 = await unfocusArea(pool, { cellIds: [30627], burgId: 1, sinceTick: 1 });
        assert.equal(unfoc1.demotedCount, 3, "Zero-activity unfocus must demote all 3 temporary faces back to cohorts");
        assert.equal(unfoc1.keptRefs.length, 0);
        const cohRestored = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(cohRestored, cohBefore, "Cohort count must return to exact pre-focus value");

        const fpAfter = await worldFingerprint(1, maxCitBefore, maxAgentBefore);
        for (const key of Object.keys(fpBefore)) {
          assert.equal(fpAfter[key], fpBefore[key], `worldFingerprint mismatch on "${key}" after zero-activity focus/unfocus round trip`);
        }

        // 2. Focus -> kill 1 promoted face -> Unfocus leaves 2 demoted, keeps victim deceased notable, lowers pop by 1
        const consBefore = await checkCohortConservation(pool, [1]);
        const livingBefore = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);

        const foc2 = await focusArea(pool, { cellIds: [30627], burgId: 1, lod: "micro", desiredFaces: 3, tick: 2 });
        assert.equal(foc2.promoted.length, 3);
        const victim = foc2.promoted[0]!;

        const killOut = await writeBackNpcDeath(pool, {
          npc: { id: `npc_citizen_${victim.citizenId}`, entity_ref: victim.entityRef, name: victim.name, pos: [128, 128] },
          cellId: 30627,
          rx: 50,
          ry: 50,
          z: 0,
          tick: 2,
          minute: 10,
          cause: "Slain during LOD test skirmish",
        });
        assert.equal(killOut.applied, true);

        const unfoc2 = await unfocusArea(pool, { cellIds: [30627], burgId: 1, sinceTick: 2 });
        assert.equal(unfoc2.demotedCount, 2, "Only the 2 untouched faces return to cohorts");
        assert.ok(unfoc2.keptRefs.includes(victim.entityRef), "Killed promoted citizen must remain a permanent notable");

        const victimEnt = await getEntityByRef(pool, victim.entityRef);
        assert.equal(victimEnt?.alive, false, "Killed face entity must remain alive=false");
        const victimCit = (await pool.query(`SELECT allegiance_status FROM population_demographics WHERE citizen_id = $1`, [victim.citizenId])).rows[0];
        assert.equal(victimCit?.allegiance_status, "DECEASED");

        const livingAfterCohorts = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts WHERE burg_id = 1`)).rows[0].c);
        assert.equal(livingAfterCohorts, livingBefore - 1, `Cohort people must drop by 1 after killing 1 face (${consBefore.exactMatches}/1)`);
      } finally {
        await done();
      }
    });
  });

  describe("Population Ledger", () => {
    it("uses 12 people per worker record in every town", () => {
      const l = recordLedger(6786, 7774, 1594);
      check(l.unit === 12, `a record is always 12 people, got ${l.unit}`);
      check(Math.abs(l.attunedShare - 7774 / 14560) < 1e-9, "attuned share is not the burg's real mix");
      check(recordLedger(90, 18, 0).unit === 12, "a burg without records is 12 per record");
      check(recordLedger(100000, 0, 10).unit === 12 && recordLedger(5, 0, 100).unit === 12, "big and tiny towns are 12 per record too");
    });

    it("splits a whole growth unit by the burg's real null/attuned mix", () => {
      for (const [unit, share] of [[9, 0.534], [12, 0.5], [3, 0.9], [40, 0.01]] as const) {
        const s = splitByShare(unit, share);
        check(s.nulls + s.attuned === unit && s.nulls >= 0 && s.attuned >= 0, `split of ${unit} at ${share} is ${JSON.stringify(s)}`);
      }
      check(splitByShare(9, 0.534).attuned === 5, "9 people at 53% attuned should give 5 attuned");
    });

    it("retires citizen records when departure pool reaches whole units", async () => {
      const done = await isolateTest();
      try {
        const burg = (await pool.query(`
          SELECT b.burg_id, b.pop_null, COALESCE(b.pop_attuned, 0) AS pop_attuned, COALESCE(b.record_unit, 12)::int AS unit,
                 (
                   COALESCE((SELECT SUM(count)::int FROM population_cohorts pc WHERE pc.burg_id = b.burg_id AND pc.allegiance = 'CIVILIAN'), 0) +
                   COALESCE((SELECT SUM(COALESCE(d.unit_size, 1))::int FROM population_demographics d WHERE d.settlement_id = b.burg_id AND d.allegiance_status = 'CIVILIAN'), 0)
                 ) AS living_people
          FROM sim_burg_economy b WHERE b.parent_burg_id IS NULL AND b.pop_null > 1000 ORDER BY b.burg_id LIMIT 1`)).rows[0];
        check(burg && Number(burg.living_people) > 500, "no burg with living population to test with");
        const unit = 12;
        await pool.query(`UPDATE sim_burg_economy SET pop_departure_pool = $1 WHERE burg_id = $2`, [unit * 3 + 1, burg.burg_id]);
        const cohBefore = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int n FROM population_cohorts WHERE burg_id = $1 AND allegiance = 'CIVILIAN'`, [burg.burg_id])).rows[0].n);
        const demoBefore = Number((await pool.query(`SELECT COALESCE(SUM(COALESCE(unit_size, 1)), 0)::int n FROM population_demographics WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN'`, [burg.burg_id])).rows[0].n);
        const day = await executeMasterTick();
        check(day.status === "success", `the day did not fully commit: ${JSON.stringify(day.failedAgents)}`);
        const cohAfter = Number((await pool.query(`SELECT COALESCE(SUM(count), 0)::int n FROM population_cohorts WHERE burg_id = $1 AND allegiance = 'CIVILIAN'`, [burg.burg_id])).rows[0].n);
        const demoAfter = Number((await pool.query(`SELECT COALESCE(SUM(COALESCE(unit_size, 1)), 0)::int n FROM population_demographics WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN'`, [burg.burg_id])).rows[0].n);
        const retiredPeople = (cohBefore + demoBefore) - (cohAfter + demoAfter);
        const pool2 = Number((await pool.query(`SELECT pop_departure_pool p FROM sim_burg_economy WHERE burg_id = $1`, [burg.burg_id])).rows[0].p);
        check(retiredPeople >= 3 * unit, `expected at least ${3 * unit} people to retire, ${retiredPeople} did`);
        check(pool2 < unit, `the departure pool kept ${pool2}, a full unit (${unit}) or more`);
      } finally {
        await done();
      }
    });

    it("empties famine-struck burgs to 0 and leaves them as stripped [Ruin]s", async () => {
      const done = await isolateTest();
      try {
        const targetRes = await pool.query(`
          SELECT b.burg_id, b.name
          FROM sim_burg_economy b
          WHERE b.burg_id > 1
            AND (b.pop_null + COALESCE(b.pop_attuned, 0)) > 0
            AND EXISTS (SELECT 1 FROM sim_paragons p WHERE p.burg_id = b.burg_id)
            AND EXISTS (SELECT 1 FROM sim_industrial_stockpiles s WHERE s.burg_id = b.burg_id)
          ORDER BY b.burg_id ASC
          LIMIT 1
        `);
        const targetBurg = targetRes.rows[0];
        check(targetBurg, "no burg with paragon and stockpile found for ruin test");
        const tid = Number(targetBurg.burg_id);
        await pool.query(
          `UPDATE sim_burg_economy
           SET pop_null = 3, pop_attuned = 2, food = 0, pop_growth_pool = -6, urban_tier = 1, workforce = '{}'::jsonb
           WHERE burg_id = $1`,
          [tid]
        );
        await pool.query(`UPDATE sim_industrial_stockpiles SET complex_inventory = '{}'::jsonb WHERE burg_id = $1`, [tid]);

        const ruinTick = await executeMasterTick();
        check(ruinTick.status === "success", `ruin tick did not commit: ${JSON.stringify(ruinTick.failedAgents)}`);

        const ruinBurgRes = await pool.query(
          `SELECT burg_id, name, pop_null, pop_attuned, urban_tier, occupier_faction_id FROM sim_burg_economy WHERE burg_id = $1`,
          [tid]
        );
        check(ruinBurgRes.rows.length === 1, "ruined burg row was deleted instead of staying on the map");
        const rb = ruinBurgRes.rows[0];
        check(Number(rb.pop_null) === 0 && Number(rb.pop_attuned) === 0, `expected burg ${tid} at 0 pop, got null=${rb.pop_null}, attuned=${rb.pop_attuned}`);
        check(Number(rb.urban_tier) === 0 && rb.occupier_faction_id === null, `expected urban_tier 0 and neutral occupier, got tier=${rb.urban_tier}, occ=${rb.occupier_faction_id}`);
        check(String(rb.name).startsWith("[Ruin] "), `expected [Ruin] prefix on ${rb.name}`);

        for (const tbl of ["sim_paragons", "sim_infrastructure", "sim_fringe_lairs", "sim_industrial_stockpiles"]) {
          const cntRes = await pool.query(`SELECT COUNT(*)::int AS n FROM ${tbl} WHERE burg_id = $1`, [tid]);
          check(Number(cntRes.rows[0].n) === 0, `reaper left ${cntRes.rows[0].n} rows in ${tbl} for ruin burg ${tid}`);
        }
        const remCivs = await pool.query(`SELECT COUNT(*)::int AS n FROM population_demographics WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN'`, [tid]);
        check(Number(remCivs.rows[0].n) === 0, `expected 0 living civilians left in ruined burg ${tid}, got ${remCivs.rows[0].n}`);
        const remCoh = await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS n FROM population_cohorts WHERE burg_id = $1 AND allegiance = 'CIVILIAN'`, [tid]);
        check(Number(remCoh.rows[0].n) === 0, `expected 0 cohort civilians left in ruined burg ${tid}, got ${remCoh.rows[0].n}`);
      } finally {
        await done();
      }
    });
  });

  describe("Population Balance (Pure)", () => {
    const town = (over: Partial<WorkingBurg>): WorkingBurg =>
      ({
        burgId: 0, name: "Town", cellId: 0, factionId: 1, occupierFactionId: null, parentBurgId: null, upstreamBurgId: null,
        food: 0, origFood: 0, wealth: 0, health: 100, unrest: 0, crimeRate: 0, urbanTier: 1, popNull: 0, origPopNull: 0,
        popAttuned: 0, popGrowthPool: 0, popDeparturePool: 0, ...over,
      }) as unknown as WorkingBurg;

    const update = (burgId: number, popNull: number, food: number, name?: string): BurgUpdateRecord => ({
      burgId, food, wealth: 0, health: 100, unrest: 0, crimeRate: 0, urbanTier: 1, architectureType: "", popNull,
      popAttuned: 0, popGrowthPool: 0, popDeparturePool: 0, demographics: "{}", includeOccupation: false,
      clearWorkforce: false, ...(name ? { name } : {}),
    });

    it("draws feeder stores for a short city unless trade-blockaded", () => {
      const feed = (blockaded: boolean) => {
        const city = town({ burgId: 1, name: "City", popNull: 2000, origPopNull: 2000, food: 0 });
        const feeder = town({ burgId: 2, name: "Feeder", factionId: 2, upstreamBurgId: 1, popNull: 200, origPopNull: 200, food: 5000 });
        const res = applyFoodAndTributeFlows({
          burg: city, workingBurgs: [city, feeder], factionId: 1, isTradeBlockaded: blockaded,
          incomingTributes: new Map(), foodProduced: 0, wealthDelta: 0, military: {},
        });
        return { res, feeder };
      };
      const open = feed(false);
      const expected = Math.floor((5000 - 100 * 8) * FEEDER_HAUL_SHARE);
      check(open.res.feederHauled === expected, `the city should draw ${expected} from its feeder, drew ${open.res.feederHauled}`);
      check(open.feeder.food === 5000 - expected, `the feeder should lose what it sent (food now ${open.feeder.food})`);
      const shut = feed(true);
      check(shut.res.feederHauled === 0 && shut.feeder.food === 5000, "an embargoed city must get nothing from its feeders");
    });

    it("settles migrants in nearest towns with food, spills over, skips ruins, and counts losses", () => {
      const roomFor = (people: number, popNull: number) => popNull / 2 * 8 + people * MIGRANT_FOOD_DAYS * 0.5;
      const byId = new Map<number, WorkingBurg>([
        [1, town({ burgId: 1, name: "Hungry", x: 0, y: 0 })],
        [2, town({ burgId: 2, name: "Near", x: 10, y: 0 })],
        [3, town({ burgId: 3, name: "Far", x: 50, y: 0 })],
        [4, town({ burgId: 4, name: "[Ruin] Nearest", x: 1, y: 0 })],
      ]);
      const ups = [update(1, 1000, 0), update(2, 200, roomFor(60, 200)), update(3, 200, roomFor(1000, 200)), update(4, 200, 999999, "[Ruin] Nearest")];
      const out = settleMigrants([{ fromBurgId: 1, people: 100 }], ups, byId);
      check(ups[1]!.popGrowthPool === 60 && ups[2]!.popGrowthPool === 40, `nearest town fills first, then the next: got ${ups[1]!.popGrowthPool} + ${ups[2]!.popGrowthPool}`);
      check(ups[3]!.popGrowthPool === 0, "migrants never settle in a ruin");
      check(ups[0]!.popGrowthPool === 0, "migrants never settle back in the town they fled");
      check(out.settled + out.lostOnRoad === 100 && out.lostOnRoad === 0, `100 people left, ${out.settled} settled and ${out.lostOnRoad} lost`);
      check(out.events.some((e) => e.type === "FAMINE_MIGRATION" && e.burgId === 2), "a large arrival is told as a FAMINE_MIGRATION event");
      const full = [update(1, 1000, 0), update(2, 200, 800)];
      const none = settleMigrants([{ fromBurgId: 1, people: 30 }], full, byId);
      check(none.settled === 0 && none.lostOnRoad === 30, "with no room anywhere the migrants are lost on the road, and counted");
    });

    it("resolves Compass embargoes by mayor decision or revolt", () => {
      const snap = (over: { unrest: number; food: number; traits: string[]; corruption: number; tags: string[]; mayor?: boolean }): ParagonsSnapshot => ({
        tick: 14, loreDate: "",
        burgs: [{ burgId: 9, name: "Embargoed", cellId: 900, popNull: 20000, popAttuned: 0, food: over.food, health: 30, unrest: over.unrest, wealth: 400, crimeRate: 0, port: false }],
        paragons: over.mayor === false ? [] : [{ id: 14, burgId: 9, outlawId: null, domain: "Civil", title: "Mayor", name: "Tamsin", traits: over.traits, corruptionScore: over.corruption }],
        cellTagsByCell: { 900: over.tags },
      });
      const events = (d: ReturnType<typeof stepParagons>) => d.filter((x: any) => x.kind === "event.log").map((x: any) => x.type);
      const removes = (d: ReturnType<typeof stepParagons>, tag: string) => d.some((x: any) => x.kind === "tags.remove" && x.tags.includes(tag));
      const adds = (d: ReturnType<typeof stepParagons>, tag: string) => d.some((x: any) => x.kind === "tags.add" && x.tags.includes(tag));
      const quiet = () => 0.5;

      const gaveIn = stepParagons(snap({ unrest: 60, food: 0, traits: ["COMPASSIONATE"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] }), { random: quiet });
      check(events(gaveIn).includes("COMPASS_EMBARGO_LIFTED"), `a starving, angry town's compassionate mayor should give in; events: ${events(gaveIn).join(", ")}`);
      check(removes(gaveIn, "#CompassEmbargo"), "giving in removes the embargo");
      check(gaveIn.some((x: any) => x.kind === "paragon.setCorruption" && x.corruptionScore === EMBARGO_SETTLED_CORRUPTION), "the mayor who settles is left at the settled corruption");
      const ring = snap({ unrest: 60, food: 0, traits: ["COMPASSIONATE"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] });
      ring.paragons.push({ id: 15, burgId: 9, outlawId: null, domain: "Security", title: "Commander", name: "Brask", traits: ["GREEDY"], corruptionScore: 90 });
      const ringOut = stepParagons(ring, { random: quiet });
      check(ringOut.some((x: any) => x.kind === "paragon.setCorruption" && x.paragonId === 15 && x.corruptionScore === EMBARGO_SETTLED_CORRUPTION),
        "settling breaks the whole town's kickback ring: a corrupt commander is reset too, or they re-trigger the embargo");

      const heldOut = stepParagons(snap({ unrest: 5, food: 9000000, traits: ["GREEDY"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] }), { random: quiet });
      check(!events(heldOut).includes("COMPASS_EMBARGO_LIFTED") && !removes(heldOut, "#CompassEmbargo"), "a greedy mayor of a fed, calm town holds out");

      const revolt = stepParagons(snap({ unrest: 95, food: 0, traits: [], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"], mayor: false }), { random: () => 0 });
      check(events(revolt).includes("COMPASS_EMBARGO_BROKEN") && removes(revolt, "#CompassEmbargo") && adds(revolt, "#CompassExpelled"), "a town in revolt drives the Compass out");

      const stillAngry = stepParagons(snap({ unrest: 50, food: 0, traits: ["GREEDY"], corruption: 99, tags: ["#CompassExpelled"] }), { random: quiet });
      check(!events(stillAngry).includes("COMPASS_TRADE_EMBARGO"), "the Compass does not return while the town that expelled it is still restless");
      const calm = stepParagons(snap({ unrest: 10, food: 0, traits: ["GREEDY"], corruption: 99, tags: ["#CompassExpelled"] }), { random: quiet });
      check(removes(calm, "#CompassExpelled"), "once the town is calm the Compass may return");
    });

    it("holds GRANARY_DAYS of food and rots only the excess", () => {
      check(GRANARY_DAYS >= 96, `a granary must outlast the 96-day Dimfreeze, holds ${GRANARY_DAYS} days`);
      const eats = 1000;
      const kept = applyGranaryAndCirculationCaps(eats * GRANARY_DAYS, 0, eats).newFood;
      check(kept === eats * GRANARY_DAYS, `a full granary (${eats * GRANARY_DAYS}) should not rot, kept ${kept}`);
      const over = applyGranaryAndCirculationCaps(eats * GRANARY_DAYS + 1000, 0, eats).newFood;
      check(over === eats * GRANARY_DAYS + 900, `only the excess above the cap rots (10% of it a day), kept ${over}`);
    });
  });

  describe("Housing & Beggars (Pure)", () => {
    const trades = (entries: Array<[string, number]>) =>
      new Map(entries.map(([p, r]) => [p, { records: r, people: r * WORKER_SIZE }]));

    it("uses 12 people per worker across every town", () => {
      check(WORKER_SIZE === 12, "a worker is 12 people");
      check(workersIn(120) === 10 && workersIn(121) === 11 && workersIn(0) === 0, "every 12 people (rounded up) are one worker");
      check(recordLedger(100000, 0, 50).unit === 12, "a big city's record is still 12 people");
      check(ledgerForBurg({ popNull: 50, popAttuned: 0, recordUnit: 40 } as unknown as WorkingBurg).unit === 12, "a stored unit other than 12 is ignored");
    });

    it("houses workers in homes and farms and treats the rest as beggars", () => {
      const farmers = trades([["Farmer", 25], ["Weaver", 10]]);
      const infra = new Map([["HUT", 10], ["HOUSE", 5], ["FARM", 2]]);
      const h = assessHousing({ totalPop: 60 * 12, infra, profMap: farmers });
      check(h.workers === 60 && h.capacity === 40 && h.housed === 40 && h.beggars === 20, `60 workers, 40 housed, 20 beggars; got ${JSON.stringify(h)}`);
      const fewFarmers = assessHousing({ totalPop: 60 * 12, infra, profMap: trades([["Farmer", 5]]) });
      check(fewFarmers.capacity === 25, `a farm houses only the farm workers it has (5), got capacity ${fewFarmers.capacity}`);
    });

    it("gives towns with no homes starting housing for their workers", () => {
      const village = startingHomes({ totalPop: 1200, urbanTier: 2, profMap: trades([["Farmer", 20]]), farmLevel: 1 });
      check(village.type === "HOUSE", "a village starts in houses");
      check(village.count * HOMES.HOUSE.workers + 10 >= 100, `100 workers (10 on the farm) need housing, got ${village.count} houses`);
      check(startingHomes({ totalPop: 50000, urbanTier: 4, profMap: new Map(), farmLevel: 0 }).type === "TENEMENT", "a city starts in tenements");
      const hamlet = startingHomes({ totalPop: 30, urbanTier: 1, profMap: new Map(), farmLevel: 0 });
      check(hamlet.type === "HUT" && hamlet.count === 3, `a hamlet of 3 workers starts with 3 huts, got ${hamlet.count} ${hamlet.type}`);
      const settled = assessHousing({ totalPop: 1200, infra: new Map([["FARM", 1], [village.type, village.count]]), profMap: trades([["Farmer", 20]]) });
      check(settled.beggars === 0, "a town given its starting homes has no beggars");
    });

    it("applies beggar crime/unrest pressure and scales employed workforce", () => {
      const farmers = trades([["Farmer", 25], ["Weaver", 10]]);
      const none = beggarPressure(0.02);
      check(none.crimeDelta === 0 && none.unrestDelta === 0, "a few beggars are absorbed");
      const many = beggarPressure(0.5);
      check(many.crimeDelta === 2 && many.unrestDelta === 2, "half the town begging raises crime and unrest by 2 a day");
      const working = employedWorkforce(farmers, 0.5);
      check(working.get("Farmer")!.records === 13 && working.get("Weaver")!.records === 5, "with half the town begging, each trade works at half strength");
      check(employedWorkforce(farmers, 1) === farmers, "a fully housed town works with its whole workforce");
    });

    it("builds homes from A/B/C materials or roughs huts when short", () => {
      const short = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 90]]), profMap: new Map() });
      const stores: Record<string, number> = { wood: 100, stone: 100, iron: 10 };
      const built = planHomeBuilds({ housing: short, urbanTier: 2, builders: 10, inventory: stores });
      check((built.get("HOUSE") || 0) === 3, `a village with 10 builders builds 3 houses a day, built ${JSON.stringify([...built])}`);
      check(stores.wood === 70 && stores.stone === 76 && stores.iron === 7, `three houses cost 30 A, 24 B and 3 C, stores now ${JSON.stringify(stores)}`);
      const poor: Record<string, number> = { wood: 20, stone: 5 };
      const huts = planHomeBuilds({ housing: short, urbanTier: 3, builders: 10, inventory: poor });
      check((huts.get("HUT") || 0) === 2 && !huts.has("TENEMENT"), `without metal or much stone a town falls back to huts, built ${JSON.stringify([...huts])}`);
      const broke = planHomeBuilds({ housing: short, urbanTier: 1, builders: 50, inventory: { wood: 5 } });
      check(broke.get("HUT") === 1 && broke.rough === 1, "a town with beggars and no materials roughs it: one hut a day from its own land");
      const spareOnly = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 100]]), profMap: new Map() });
      check(planHomeBuilds({ housing: spareOnly, urbanTier: 1, builders: 50, inventory: {} }).size === 0, "with no beggars a town does not rough it just for spare homes");
      const full = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 110]]), profMap: new Map() });
      check(planHomeBuilds({ housing: full, urbanTier: 1, builders: 50, inventory: { wood: 999, stone: 999 } }).size === 0, "a town with spare homes builds no more");
    });
  });

  describe("Satellite Settlement", () => {
    const WATCH_TRADES = ["City Watchman", "Gate Sentry", "Armorer", "Bowyer", "Blacksmith"];

    it("moves living parent civilians and watch trades into a new satellite with exact conservation", async () => {
      const done = await isolateTest();
      try {
        const parentRes = await pool.query(`
          SELECT b.burg_id, b.name FROM sim_burg_economy b
          WHERE b.parent_burg_id IS NULL
            AND (SELECT COALESCE(SUM(pc.count), 0)::int FROM population_cohorts pc WHERE pc.burg_id = b.burg_id AND pc.allegiance = 'CIVILIAN' AND pc.age_band = 'ADULT') >= 300
          ORDER BY b.burg_id LIMIT 1`);
        const parent = parentRes.rows[0];
        check(parent, "no burg with 300 living cohort adults to test with");
        const cellRes = await pool.query(`SELECT id FROM sim_cells WHERE id NOT IN (SELECT cell_id FROM sim_burg_economy) ORDER BY id LIMIT 1`);
        const cellId = Number(cellRes.rows[0].id);
        const newId = Number((await pool.query(`SELECT MAX(burg_id) + 1 AS id FROM sim_burg_economy`)).rows[0].id);
        const name = "Test Sentinel Redoubt";
        await pool.query(
          `INSERT INTO sim_burg_economy (burg_id, cell_id, name, parent_burg_id, settlement_type, pop_null, pop_attuned)
           VALUES ($1, $2, $3, $4, 'WATCHTOWER', 48, 12)`, [newId, cellId, name, parent.burg_id]);
        const beforePeople = (await getBurgLivingTotals(pool, [parent.burg_id])).get(Number(parent.burg_id))?.people || 0;
        const parentHasWatch =
          Number((await pool.query(
            `SELECT COALESCE(SUM(count), 0)::int c FROM population_cohorts WHERE burg_id = $1 AND allegiance = 'CIVILIAN' AND age_band = 'ADULT' AND profession = ANY($2)`,
            [parent.burg_id, WATCH_TRADES])).rows[0].c) +
          Number((await pool.query(
            `SELECT count(*)::int c FROM population_demographics WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN' AND life_stage = 'ADULT' AND profession = ANY($2)`,
            [parent.burg_id, WATCH_TRADES])).rows[0].c);

        const moved = await settleSatellite(pool, parent, { burg_id: newId, cell_id: cellId, name, type: "WATCHTOWER", pioneers: 60 });
        check(moved >= 3 && moved <= 16, `expected 3-16 settler records, got ${moved}`);

        const settlers = (await pool.query(
          `SELECT name, profession, life_stage, allegiance_status, home_cell_id, workplace_name, motivation FROM population_demographics WHERE settlement_id = $1`,
          [newId])).rows;
        check(settlers.length === moved, `${settlers.length} records live in the satellite, ${moved} reported`);
        check(settlers.every(s => s.allegiance_status === "CIVILIAN"), "a non-civilian (dead, cultist, zealot) was moved");
        check(settlers.every(s => Number(s.home_cell_id) === cellId), "a settler's home cell is not the satellite's cell");
        const adults = settlers.filter(s => s.life_stage === "ADULT");
        check(adults.length >= 2, "fewer than two adult founders");
        check(adults.every(s => String(s.workplace_name).startsWith(name) && String(s.motivation).includes(name)), "a founder still works in or wants the old town");

        if (parentHasWatch > 0) check(adults.some(s => WATCH_TRADES.includes(s.profession)), "no watch trade among founders though the parent has some");

        const afterTotals = await getBurgLivingTotals(pool, [parent.burg_id, newId]);
        const afterPeople = afterTotals.get(Number(parent.burg_id))?.people || 0;
        const satPeople = afterTotals.get(newId)?.people || 0;
        check(beforePeople - afterPeople === 60 && satPeople === 60, `parent lost ${beforePeople - afterPeople} people, satellite holds ${satPeople}`);
      } finally {
        await done();
      }
    });
  });

  describe("Notable Lives", () => {
    function person(id: number, over: Partial<LifeNotable> = {}): LifeNotable {
      return {
        citizenId: id, burgId: 1, homeCellId: 100, name: `Test${id} Stone`, profession: "Miller", species: "Wolf-Kin",
        isNull: true, sparkTier: "NONE", unitSize: 1, lifeStage: "ADULT", age: 30, temper: "STOIC", status: "CIVILIAN",
        links: [], legacyLinks: [], ...over,
      };
    }

    function snapshot(notables: LifeNotable[], over: Partial<LivesSnapshot> = {}): LivesSnapshot {
      return {
        tick: 50, notables, burgNames: new Map([[1, "Testford"]]), famineBurgs: new Set(), battleBurgs: new Set(),
        murderBurgs: new Set(), witchHuntBurgs: new Set(), stormBurgs: new Set(), raids: [],
        childCohorts: new Map([["1:Wolf-Kin", { burgId: 1, species: "Wolf-Kin", profession: "Farm Hand", sparkTier: "NONE", isNull: true, count: 5 }]]),
        nameBooks: new Map(), ...over,
      };
    }

    function seq(...vals: number[]): () => number {
      let i = 0;
      return () => vals[Math.min(i++, vals.length - 1)]!;
    }

    it("leaves every life unchanged on a calm day", () => {
      const calm = stepLives(snapshot([person(1), person(2), person(3)]), () => 0.999);
      assert.equal(calm.deaths.length + calm.births.length + calm.lifeEvents.length, 0, "a calm day changed someone's life");
    });

    it("handles raided caravans with death, survival, widow grief, and town event", () => {
      const spouseLink = (id: number, name: string) => ({ targetNpcId: `citizen:${id}`, citizenId: id, name, relation: "spouse", relationship: "spouse", trust: 0.9, since: 1 });
      const crew = person(10, { profession: "Caravan Guard", status: "ON_CARAVAN", links: [spouseLink(11, "Test11 Stone")] });
      const wife = person(11, { links: [spouseLink(10, "Test10 Stone")] });
      const survivor = person(12, { status: "ON_CARAVAN" });
      const raidPlan = stepLives(
        snapshot([crew, wife, survivor], { raids: [{ shipmentId: 7, citizenIds: [10, 12], destName: "Ashford" }] }),
        seq(0.05, 0.9, 0.999)
      );
      assert.equal(raidPlan.deaths.length, 1, "exactly the unlucky crewman should die");
      assert.match(raidPlan.deaths[0]!.cause, /bandits .*Ashford/, "cause should name the raid and destination");
      assert.ok(raidPlan.lifeEvents.some((e) => e.citizenId === 12 && e.kind === "survived_raid"), "survivor should remember the raid");
      assert.ok(raidPlan.lifeEvents.some((e) => e.citizenId === 11 && e.kind === "grief" && /Widowed/.test(e.text)), "spouse should be widowed");
      assert.ok(raidPlan.townEvents.some((e) => e.type === "NOTABLE_DEATH" && e.message.includes("Test10 Stone")), "the town should record the named death");
    });

    it("kills notables in famine at most once each", () => {
      const famine = stepLives(snapshot([person(20), person(21, { age: 80 })], { famineBurgs: new Set([1]) }), () => 0.001);
      assert.equal(famine.deaths.length, 2, "both should die on a roll of 0.001");
      assert.equal(new Set(famine.deaths.map((d) => d.notable.citizenId)).size, 2, "someone died twice");
      assert.ok(famine.deaths.every((d) => /starved/.test(d.cause)), "famine should be the cause");
    });

    it("creates mutual spouse links, wedding events, and a named child on birth", () => {
      const a = person(30, { age: 25 });
      const b = person(31, { age: 27 });
      const wed = stepLives(snapshot([a, b]), seq(0.9, 0.9, 0.9, 0.0001, 0.0, 0.9, 0.0, 0.0, 0.2));
      const aLinks = wed.links.get(30) as any[];
      const bLinks = wed.links.get(31) as any[];
      assert.ok(aLinks?.some((l) => l.relation === "spouse" && l.citizenId === 31), "a should be married to b");
      assert.ok(bLinks?.some((l) => l.relation === "spouse" && l.citizenId === 30), "b should be married to a");
      assert.ok(wed.townEvents.some((e) => e.type === "NOTABLE_WEDDING"), "the town should record the wedding");
      assert.equal(wed.births.length, 1, "the new couple should have a child on a low roll");
      assert.deepEqual(wed.births[0]!.parentIds, [30, 31]);
      assert.match(wed.births[0]!.name, / Stone$/, "the child takes the family name");
      assert.ok(!["Test30 Stone", "Test31 Stone"].includes(wed.births[0]!.name), "the child gets a name of their own");
    });

    it("brings children of age at 16", () => {
      const kid = stepLives(snapshot([person(40, { lifeStage: "CHILD", age: 16 }), person(41, { lifeStage: "CHILD", age: 12 })]), () => 0.999);
      assert.deepEqual(kid.comingOfAge, [40], "only the 16-year-old comes of age");
    });

    it("provides large species name spaces, unique town names, bynames when crowded, and canon daysPerYear", () => {
      for (const sp of ["Avian", "Wolf-Kin", "Felid", "Bear-Folk", "Saurian", "Plant-Folk", "Penguin", "Rat", "Demon-Kin"]) {
        assert.ok(nameSpace(sp) >= 3000, `${sp} has only ${nameSpace(sp)} possible names`);
      }
      assert.notEqual(cultureFor("Penguin"), cultureFor("Wolf-Kin"), "Penguins should have sky names, not borrowed canid ones");
      const book = new NameBook(["Skye Feather-Bound (Baker)"]);
      const rng = mulberry32(7);
      const town = Array.from({ length: 400 }, () => book.make("Avian", rng));
      assert.equal(new Set(town.map((n) => n.toLowerCase())).size, 400, "400 Avians in one town should all have different names");
      assert.ok(!town.includes("Skye Feather-Bound"), "an existing name (written with its role) must not be reused");
      const crowded = new NameBook();
      const tiny = () => 0;
      const same = [crowded.make("Wolf-Kin", tiny), crowded.make("Wolf-Kin", tiny), crowded.make("Wolf-Kin", tiny)];
      assert.equal(new Set(same).size, 3, `a crowded town should tell people apart: ${same.join(" / ")}`);
      assert.match(same[1]!, / the (Younger|Elder)$/);
      assert.equal(familyName("Mara Ashwood the Younger"), "Ashwood");
      assert.equal(stripRole("Skye Feather-Bound (Baker)"), "Skye Feather-Bound");
      assert.equal(RATES.daysPerYear, DAYS_PER_YEAR, "RATES.daysPerYear must match canon DAYS_PER_YEAR");
    });

    it("persists deaths, births, family links, life stories, and balanced ledger in a DB round trip", async () => {
      const done = await isolateTest();
      try {
        const snap = await loadLives(pool, 2);
        assert.ok(snap.notables.length > 50, `expected the test world's notables, got ${snap.notables.length}`);
        const registered = new Set<number>((await pool.query(
          `SELECT citizen_id AS id FROM population_demographics WHERE sim_lod = 'ACTIVE' AND allegiance_status <> 'DECEASED'`
        )).rows.map((r: any) => Number(r.id)));
        const byBurg = new Map<number, LifeNotable[]>();
        for (const n of snap.notables) {
          if (n.lifeStage === "ADULT" && registered.has(n.citizenId)) {
            (byBurg.get(n.burgId) || byBurg.set(n.burgId, []).get(n.burgId)!).push(n);
          }
        }
        const [burgId, people] = Array.from(byBurg.entries()).find(([bid, list]) =>
          list.length >= 3 && snap.childCohorts.has(`${bid}:${list[1]!.species}`))!;
        assert.ok(people, "need a town with three adult notables and a child cohort");
        const [victim, p1, p2] = people as [LifeNotable, LifeNotable, LifeNotable];
        const before = (await getBurgLivingTotals(pool, [burgId])).get(burgId)!.people;
        const popBefore = Number((await pool.query(`SELECT pop_null + COALESCE(pop_attuned, 0) AS p FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].p);
        const cohort = snap.childCohorts.get(`${burgId}:${p1.species}`)!;
        const plan: LivesPlan = {
          deaths: [{ notable: victim, cause: "test: died in the round trip." }],
          births: [{ burgId, homeCellId: p1.homeCellId, name: "Roundtrip Child", species: p1.species, cohort: { ...cohort }, parentIds: [p1.citizenId, p2.citizenId] }],
          comingOfAge: [],
          links: new Map(),
          lifeEvents: [{ citizenId: victim.citizenId, kind: "death", text: "test death", otherCitizenId: null, burgId }],
          townEvents: [{ burgId, cellId: victim.homeCellId, type: "NOTABLE_DEATH", message: "test" }],
        };
        await applyLives(pool, plan, 2, "test date", () => 0.5);

        const v = (await pool.query(`SELECT allegiance_status, cause_of_death FROM population_demographics WHERE citizen_id = $1`, [victim.citizenId])).rows[0];
        assert.equal(v.allegiance_status, "DECEASED");
        assert.equal(v.cause_of_death, "test: died in the round trip.");
        const ent = await getEntityByRef(pool, `citizen:${victim.citizenId}`);
        assert.ok(ent && !ent.alive && ent.died_tick === 2, "the victim's entity should be dead at tick 2");
        const child = (await pool.query(`SELECT citizen_id, life_stage, age, social_links FROM population_demographics WHERE name = 'Roundtrip Child' AND settlement_id = $1`, [burgId])).rows[0];
        assert.ok(child && child.life_stage === "CHILD" && Number(child.age) === 0, "the newborn should be a 0-year-old CHILD record");
        assert.deepEqual(child.social_links.map((l: any) => l.citizenId).sort(), [p1.citizenId, p2.citizenId].sort(), "the newborn should link to both parents");
        const parentLinks = (await pool.query(`SELECT social_links FROM population_demographics WHERE citizen_id = $1`, [p1.citizenId])).rows[0].social_links;
        assert.ok(parentLinks.some((l: any) => l.relation === "child" && l.citizenId === Number(child.citizen_id)), "the parent should link to the child");
        assert.ok((await getEntityByRef(pool, `citizen:${child.citizen_id}`))?.alive, "the newborn should be registered alive");
        const logged = Number((await pool.query(`SELECT COUNT(*)::int n FROM sim_life_events WHERE citizen_id = ANY($1::int[]) AND tick = 2`, [[victim.citizenId, Number(child.citizen_id)]])).rows[0].n);
        assert.equal(logged, 2, "the death and the birth should both be in the life log");
        const popAfter = Number((await pool.query(`SELECT pop_null + COALESCE(pop_attuned, 0) AS p FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].p);
        assert.equal(popAfter, popBefore - 1, "one death takes exactly one person off the town's counter; a birth from the child cohort adds none");
        const after = (await getBurgLivingTotals(pool, [burgId])).get(burgId)!.people;
        assert.equal(after - before, popAfter - popBefore, `groups + notables moved ${after - before}, the counter ${popAfter - popBefore}`);

        // 7. Player view: life summaries, the dead leave the map, beasts pass through
        const stories = await getLifeStories(pool, [p1.citizenId, victim.citizenId]);
        const p1Story = stories.get(p1.citizenId)!;
        assert.ok(p1Story.alive && p1Story.summary.some((l) => l.includes("Roundtrip Child")), `parent summary should name the child: ${JSON.stringify(p1Story.summary)}`);
        assert.ok(!stories.get(victim.citizenId)!.alive && stories.get(victim.citizenId)!.summary[0]!.startsWith("Dead:"), "the victim's story should open with their death");
        assert.equal(citizenIdOfNpc({ id: `npc_citizen_${p1.citizenId}` }), p1.citizenId);
        assert.equal(citizenIdOfNpc({ id: "npc_wild_beast_7" }), null, "a beast has no life");
        const shown = await attachLivesToNpcs(pool, [
          { id: `npc_citizen_${victim.citizenId}` },
          { id: `npc_citizen_${p1.citizenId}` },
          { id: "npc_wild_beast_7" },
        ] as Array<{ id: string; citizenId?: number; lifeStory?: string[] }>);
        assert.deepEqual(shown.map((n) => n.id), [`npc_citizen_${p1.citizenId}`, "npc_wild_beast_7"], "the dead should leave the map, others stay");
        assert.equal(shown[0]!.citizenId, p1.citizenId);
        assert.ok(shown[0]!.lifeStory?.some((l) => l.includes("Roundtrip Child")), "the NPC should carry its life into the scene");
      } finally {
        await done();
      }
    });
  });

  describe("Citizen Ledger Reconciliation", () => {
    it("has required demographic indexes by town/standing and town/trade", async () => {
      const idx = await pool.query(
        `SELECT indexname FROM pg_indexes WHERE tablename = 'population_demographics' AND indexname = ANY($1::text[])`,
        [["idx_pop_burg_allegiance", "idx_pop_burg_profession"]]
      );
      assert.equal(idx.rows.length, 2, `missing citizen indexes: ${JSON.stringify(idx.rows)}`);
    });

    it("computes headcount and group gaps with 12-person tolerance", () => {
      const t: TownLedger = { burgId: 1, name: "T", headcount: 130, pools: 5, growthPool: 3, groupsWorking: 120, groupsChildren: 24, recordsWorking: 120, recordsChildren: 36, records: 13 };
      assert.equal(headcountGap(t), 5, "headcount is compared with records plus pools");
      assert.deepEqual(groupsGap(t), { working: 0, children: -12 });
      assert.equal(LEDGER_TOLERANCE, 12, "the tolerance is one worker");
    });

    it("reconciles test world ledgers within 2% and matches single-town reports", async () => {
      const rep = await reconcileTownLedgers(pool);
      assert.ok(typeof formatLedgerReport(rep, 3) === "string");
      const T = rep.totals;
      assert.ok(rep.towns.length > 50, `too few towns: ${rep.towns.length}`);
      assert.equal(rep.townsWithoutRecords, 0, `${rep.townsWithoutRecords} peopled towns have no citizen records`);
      assert.ok(T.records > 20000, `the test world has only ${T.records} citizen records: is it still folded into cohorts?`);
      const within = (a: number, b: number, share: number) => Math.abs(a - b) <= share * Math.max(a, b);
      assert.ok(within(T.headcount, T.recordsWorking + T.pools, 0.02), `headcount ${T.headcount} vs records ${T.recordsWorking}`);
      assert.ok(within(T.groupsWorking, T.recordsWorking, 0.02), `groups ${T.groupsWorking} vs records ${T.recordsWorking}`);
      assert.ok(within(T.groupsChildren, T.recordsChildren, 0.02), `child groups ${T.groupsChildren} vs records ${T.recordsChildren}`);

      const one = rep.towns.find((x) => x.records > 0)!;
      const single = await reconcileTownLedgers(pool, [one.burgId]);
      assert.equal(single.towns.length, 1);
      assert.deepEqual(single.towns[0], one, "a town's own report differs from the world report");
    });

    it("chooses fitting citizens by reason in whole-worker units", () => {
      const c = (id: number, o: Partial<Candidate>): Candidate => ({
        citizenId: id, burgId: 7, species: "Avian", profession: "Weaver", lifeStage: "ADULT", sparkTier: "NULL", isNull: true,
        unitSize: 12, age: 30, temper: "STOIC", instinct: "WARY", notable: false, ...o,
      });
      const town = new Map([[7, [
        c(1, { age: 70, lifeStage: "ELDER" }), c(2, { age: 22, profession: "City Watchman", instinct: "AGGRESSIVE" }),
        c(3, { profession: "Disenfranchised Laborer" }), c(4, { temper: "DESPERATE", instinct: "FEARFUL" }), c(5, { age: 45 }),
      ]]]);
      const picks = chooseCitizens(town, [
        { burgId: 7, people: 12, reason: "death" }, { burgId: 7, people: 12, reason: "soldier" },
        { burgId: 7, people: 12, reason: "famine" }, { burgId: 7, people: 12, reason: "departure" }, { burgId: 7, people: 30, reason: "departure" },
      ], 5);
      assert.deepEqual(picks.map((p) => p.chosen.map((x) => x.citizenId)), [[1], [2], [3], [4], [5]],
        `wrong citizens chosen: ${JSON.stringify(picks.map((p) => p.chosen.map((x) => x.citizenId)))}`);
      assert.equal(chooseCitizens(town, [{ burgId: 7, people: 5, reason: "death" }], 5)[0]!.chosen.length, 0, "5 people is less than half a worker");
      assert.equal(chooseCitizens(town, [{ burgId: 7, people: 30, reason: "death" }], 5)[0]!.chosen.length, 2, "30 people is two and a half workers: two go");
    });

    it("keeps headcount, groups, and citizen records synchronized across a full master tick", async () => {
      const done = await isolateTest();
      try {
        const before = await reconcileTownLedgers(pool);
        const day = await executeMasterTick();
        assert.equal(day.status, "success", `the day did not fully commit: ${JSON.stringify(day.failedAgents)}`);
        const after = await reconcileTownLedgers(pool);
        const prev = new Map(before.towns.map((x) => [x.burgId, x]));
        const drift: string[] = [];
        let moved = 0;
        for (const t of after.towns) {
          const b = prev.get(t.burgId) || { ...t, headcount: 0, pools: 0, groupsWorking: 0, groupsChildren: 0, recordsWorking: 0, recordsChildren: 0 };
          moved += Math.abs(t.recordsWorking - b.recordsWorking);
          const dh = headcountGap(t) - headcountGap(b);
          const g1 = groupsGap(t), g0 = groupsGap(b);
          if (Math.abs(dh) > LEDGER_TOLERANCE || Math.abs(g1.working - g0.working) > LEDGER_TOLERANCE || Math.abs(g1.children - g0.children) > LEDGER_TOLERANCE) {
            drift.push(`${t.name || t.burgId}: headcount gap ${headcountGap(b)} -> ${headcountGap(t)}, groups ${JSON.stringify(g0)} -> ${JSON.stringify(g1)}`);
          }
        }
        assert.ok(moved > 0, "nothing moved the records in a whole day");
        assert.equal(drift.length, 0, `the counts drifted apart in ${drift.length} towns:\n  ${drift.slice(0, 8).join("\n  ")}`);
      } finally {
        await done();
      }
    });
  });

  describe("Unified Entity Registry & Map References", () => {
    it("backfills idempotently, resolves thread/map actor refs, and handles entity death & on-demand ensureEntity", async () => {
      const done = await isolateTest();
      try {
        // 1. Backfill populates entities idempotently without bulk-inserting all ~320k civilians
        const { totalEntities } = await backfillEntities(pool, 1);
        assert.ok(totalEntities > 0 && totalEntities < 50000, `Unexpected backfill count: ${totalEntities}`);
        const afterSecond = await backfillEntities(pool, 1);
        assert.equal(afterSecond.totalEntities, totalEntities, "backfillEntities must be idempotent");

        // 2. Every actor_id in sim_threads resolves via the registry (and fake IDs fail Rule 7)
        const threadsRes = await pool.query(`SELECT id, actor_ids FROM sim_threads ORDER BY id ASC`);
        for (const row of threadsRes.rows) {
          const checkRes = await validateActorIds(pool, row.actor_ids || []);
          assert.equal(checkRes.valid, true, `Thread #${row.id} failed entity validation: ${JSON.stringify(checkRes.invalidIds)}`);
          for (const rawAid of row.actor_ids || []) {
            const ref = rawAid.startsWith("npc_") ? mapNpcIdToEntityRef(rawAid) : rawAid;
            if (/^(paragon|citizen|agent|faction|player):/.test(ref)) {
              const ent = await getEntityByRef(pool, ref);
              assert.ok(ent, `Thread #${row.id} actor "${rawAid}" missing from entities registry`);
            }
          }
        }
        const fakeCheck = await validateActorIds(pool, ["paragon:99999999", "citizen:99999999", "hallucinated_bob"]);
        assert.equal(fakeCheck.valid, false);
        assert.equal(fakeCheck.invalidIds.length, 3);

        // 3. Cached map NPCs carry entity_ref and resolve in entities
        const layersRes = await pool.query(
          `SELECT cell_id, rx, ry, npcs FROM sim_sector_layers WHERE jsonb_array_length(COALESCE(npcs, '[]'::jsonb)) > 0`
        );
        assert.ok(layersRes.rows.length > 0, "Need at least 1 cached sector layer with NPCs");
        for (const row of layersRes.rows) {
          for (const npc of row.npcs) {
            assert.ok(npc.entity_ref, `Cached NPC ${npc.id} at cell ${row.cell_id} missing entity_ref`);
            const ent = await getEntityByRef(pool, npc.entity_ref);
            assert.ok(ent, `Cached NPC entity_ref ${npc.entity_ref} missing from entities table`);
          }
        }

        // 4. SectorMapGenerator & WardDistrict stamp entity_ref while preserving legacy npc_* ids
        const sampleMap = generateBurgSectorLayers(
          { burg_id: 1, name: "Excelsis", urban_tier: 2, pop_null: 200, wealth: 500, unrest: 10, walls: true, citadel: true },
          "Avian Empire",
          30627,
          [{ citizen_id: 42, name: "Kaelen Test", profession: "Smith", species: "Wolf-Kin", spark_tier: "NONE" }],
          [],
          [{ id: 7, name: "Lord Vance", title: "Mayor", corruption_score: 0 }]
        );
        assert.ok(sampleMap.layer0.npcs.length > 0);
        for (const n of [...sampleMap.layer0.npcs, ...sampleMap.layerMinus1.npcs, ...sampleMap.layerPlus1.npcs]) {
          assert.ok(n.id.startsWith("npc_"), `Legacy id must stay npc_*: ${n.id}`);
          assert.ok(n.entity_ref, `Generated NPC ${n.id} missing entity_ref`);
        }
        assert.ok(npcMatchesRef({ id: "npc_paragon_7", entity_ref: "paragon:7" }, ["paragon:7"]));

        const wardMap = generateWardDistrictMap({
          burg: { burg_id: 1, name: "Excelsis", urban_tier: 2, walls: true, citadel: true },
          factionName: "Avian Empire",
          cellId: 30627,
          rx: 49,
          ry: 50,
          ward: "CITADEL",
          biomeId: 4,
          citizens: [{ citizen_id: 42, name: "Kaelen Test", profession: "Guard", species: "Wolf-Kin" }],
          paragons: [{ id: 8, name: "Captain Brandt", title: "Watch Commander" }],
        });
        for (const n of wardMap.npcs) {
          assert.ok(n.entity_ref, `Ward NPC ${n.id} missing entity_ref`);
        }

        // 5. Deleting/killing a paragon marks its entity dead; ensureEntity promotes ordinary citizens on demand
        const paragonRow = (await pool.query(`SELECT id FROM sim_paragons ORDER BY id ASC LIMIT 1`)).rows[0];
        assert.ok(paragonRow);
        const pRef = `paragon:${paragonRow.id}`;
        await pool.query("SAVEPOINT entity_death_test");
        await flushStepDeltas(pool, "test:entity", 55, [{ kind: "entity.die", ref: pRef, diedTick: 55 }]);
        const deadEnt = await getEntityByRef(pool, pRef);
        assert.equal(deadEnt?.alive, false, "entity.die delta must mark entity alive = false");
        assert.equal(deadEnt?.died_tick, 55);
        await pool.query("ROLLBACK TO SAVEPOINT entity_death_test");

        await pool.query("SAVEPOINT entity_mark_test");
        await markEntityDead(pool, pRef, 77);
        const deadDirect = await getEntityByRef(pool, pRef);
        assert.equal(deadDirect?.alive, false);
        assert.equal(deadDirect?.died_tick, 77);
        const anyCit = (await pool.query(`SELECT citizen_id FROM population_demographics ORDER BY citizen_id DESC LIMIT 1`)).rows[0];
        const promoted = await ensureEntity(pool, `citizen:${anyCit.citizen_id}`);
        assert.ok(promoted && promoted.ref === `citizen:${anyCit.citizen_id}`, "ensureEntity must register valid citizen on demand");
        assert.equal(await ensureEntity(pool, "citizen:999999999"), null, "ensureEntity must reject non-existent IDs");
        await pool.query("ROLLBACK TO SAVEPOINT entity_mark_test");
      } finally {
        await done();
      }
    });
  });

  describe("World Species Tags & Town NameBooks (DB)", () => {
    it("maps every species tag in the test world to a real people and loads town books with town context", async () => {
      const tags = await pool.query(
        `SELECT DISTINCT k AS species FROM sim_burg_economy, jsonb_each_text(species_demographics::jsonb) AS j(k, v)`
      );
      const fallback = PEOPLES["seahorse"];
      const unnamed = tags.rows.map((r) => String(r.species)).filter((sp) => sp !== "Seahorse" && peopleFor(sp) === fallback);
      assert.deepEqual(unnamed, [], `species with no people of their own: ${unnamed.join(", ")}`);
      const towns = await pool.query(`SELECT burg_id FROM sim_burg_economy ORDER BY burg_id LIMIT 5`);
      const books = await loadTownNameBooks(pool, towns.rows.map((r) => Number(r.burg_id)));
      assert.ok([...books.values()].every((b) => typeof b.ctx.town === "string" && b.ctx.town.length > 0), "town books know their town");
    });
  });
});
