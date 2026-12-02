/**
 * The citizen ledger (docs/CITIZEN_LEDGER_PLAN.md): every world keeps one citizen record per worker, and the
 * town ledger reconciliation (engine/entities/ledgerReport.ts) sets the three counts of a town's people side by side.
 * Read-only on the frozen test world.
 */
import assert from "node:assert/strict";
import pool from "../../src/db/pool.js";
import { migrate } from "../../src/db/migrate.js";
import {
  formatLedgerReport,
  groupsGap,
  headcountGap,
  LEDGER_TOLERANCE,
  reconcileTownLedgers,
  type TownLedger,
} from "../../src/engine/entities/ledgerReport.js";
import { chooseCitizens, type Candidate } from "../../src/engine/entities/citizens.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";

async function main() {
  console.log("=== Testing the citizen ledger: complete records and the town reconciliation ===");
  await migrate(pool);

  // 1. The town step's lookups by place and standing, and by place and trade, have their indexes.
  const idx = await pool.query(
    `SELECT indexname FROM pg_indexes WHERE tablename = 'population_demographics' AND indexname = ANY($1::text[])`,
    [["idx_pop_burg_allegiance", "idx_pop_burg_profession"]]
  );
  assert.equal(idx.rows.length, 2, `missing citizen indexes: ${JSON.stringify(idx.rows)}`);
  console.log("1. Citizen indexes by (town, standing) and (town, trade)... PASSED");

  // 2. The gap helpers read the comparisons the report is built on.
  const t: TownLedger = { burgId: 1, name: "T", headcount: 130, pools: 5, growthPool: 3, groupsWorking: 120, groupsChildren: 24, recordsWorking: 120, recordsChildren: 36, records: 13 };
  assert.equal(headcountGap(t), 5, "headcount is compared with records plus pools");
  assert.deepEqual(groupsGap(t), { working: 0, children: -12 });
  assert.equal(LEDGER_TOLERANCE, 12, "the tolerance is one worker");
  console.log("2. Headcount and group gaps... PASSED");

  // 3. Every world keeps one record per worker: no peopled town is without citizens, and the records hold
  //    (nearly) everyone the headcount and the groups count.
  const rep = await reconcileTownLedgers(pool);
  console.log(formatLedgerReport(rep, 3));
  const T = rep.totals;
  assert.ok(rep.towns.length > 50, `too few towns: ${rep.towns.length}`);
  assert.equal(rep.townsWithoutRecords, 0, `${rep.townsWithoutRecords} peopled towns have no citizen records`);
  assert.ok(T.records > 20000, `the test world has only ${T.records} citizen records: is it still folded into cohorts?`);
  const within = (a: number, b: number, share: number) => Math.abs(a - b) <= share * Math.max(a, b);
  assert.ok(within(T.headcount, T.recordsWorking + T.pools, 0.02), `headcount ${T.headcount} vs records ${T.recordsWorking}`);
  assert.ok(within(T.groupsWorking, T.recordsWorking, 0.02), `groups ${T.groupsWorking} vs records ${T.recordsWorking}`);
  assert.ok(within(T.groupsChildren, T.recordsChildren, 0.02), `child groups ${T.groupsChildren} vs records ${T.recordsChildren}`);
  console.log(`3. ${T.records} citizens in ${rep.towns.length} towns hold the headcount and the groups within 2%... PASSED`);

  // 4. A single town's report matches its row in the world report.
  const one = rep.towns.find((x) => x.records > 0)!;
  const single = await reconcileTownLedgers(pool, [one.burgId]);
  assert.equal(single.towns.length, 1);
  assert.deepEqual(single.towns[0], one, "a town's own report differs from the world report");
  console.log("4. A town's own reconciliation matches the world's... PASSED");

  // 5. Who goes: the old die first, the poor in a famine, the restless leave, the young fighters are drafted,
  //    never one citizen twice, and as many whole workers as the people asked.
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
  console.log("5. Deaths, famine, drafts and departures choose the fitting citizens, whole workers at a time... PASSED");

  // 6. A whole day: births, deaths, departures, soldiers, recruits and retraining move the records with the groups
  //    and the headcount, so no town's three counts drift apart by more than a worker.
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
    console.log(`6. A day moved ${moved} working-age people of records and no town's headcount, groups and records drifted apart... PASSED`);
  } finally {
    await done();
  }

  console.log("\nAll citizen ledger tests passed.");
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
