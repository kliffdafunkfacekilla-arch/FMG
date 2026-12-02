/**
 * Population ledger tests (rule 9). Runs inside a rolled-back transaction (testIsolation.ts): the live
 * world is unchanged afterwards.
 *
 * Burg counters (pop_null, pop_attuned) and citizen records move together:
 * 1. A record stands for the burg's own people-per-record density, not a fixed 12.
 * 2. Growth splits null and attuned by the burg's real mix and always adds a whole unit.
 * 3. People who left the counters outside births and deaths retire records once a full unit has left.
 */
import pool from "../../src/db/pool.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";
import { recordLedger, splitByShare } from "../../src/engine/agents/burgOperationsAgent.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { migrate } from "../../src/db/migrate.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  await migrate(pool);
  // One record is one worker: always 12 people, whatever the town's size (docs/ECONOMY_AND_LAND_DESIGN.md §3.1).
  const l = recordLedger(6786, 7774, 1594);
  check(l.unit === 12, `a record is always 12 people, got ${l.unit}`);
  check(Math.abs(l.attunedShare - 7774 / 14560) < 1e-9, "attuned share is not the burg's real mix");
  check(recordLedger(90, 18, 0).unit === 12, "a burg without records is 12 per record");
  check(recordLedger(100000, 0, 10).unit === 12 && recordLedger(5, 0, 100).unit === 12, "big and tiny towns are 12 per record too");
  console.log("1. A record is one worker of 12 people in every town... PASSED");

  for (const [unit, share] of [[9, 0.534], [12, 0.5], [3, 0.9], [40, 0.01]] as const) {
    const s = splitByShare(unit, share);
    check(s.nulls + s.attuned === unit && s.nulls >= 0 && s.attuned >= 0, `split of ${unit} at ${share} is ${JSON.stringify(s)}`);
  }
  check(splitByShare(9, 0.534).attuned === 5, "9 people at 53% attuned should give 5 attuned");
  console.log("2. Growth splits a whole unit by the burg's real null/attuned mix... PASSED");

  // A burg that has lost three units' worth of people outside births and deaths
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
  console.log(`3. ${unit * 3 + 1} people gone at ${unit} per unit retired ${retiredPeople} people from cohorts, ${pool2} left in the pool... PASSED`);

  // 4. Famine-struck burgs can empty to 0 and stay on the map as ruins stripped by the Reaper.
  //    The pool starts at -6 for 5 people: grain relief can now feed the town and allow a 0.1 birth,
  //    so -5 sat exactly on the wipe-out line.
  await pool.query("SAVEPOINT ruin_reaper_test");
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
  await pool.query("ROLLBACK TO SAVEPOINT ruin_reaper_test");
  console.log(`4. Famine-emptied burg ${tid} (${targetBurg.name}) drops to 0 and becomes a stripped [Ruin]... PASSED`);

  console.log("\nALL POPULATION LEDGER TESTS PASSED");
}

isolateTest()
  .then(done => main().then(done, async (e: unknown) => { await done(); throw e; }))
  .then(() => process.exit(0))
  .catch(err => {
    console.error("POPULATION LEDGER TEST FAILED - COMMIT BLOCKED:", err.message || err);
    process.exit(1);
  });
