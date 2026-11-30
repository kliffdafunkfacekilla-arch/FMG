/**
 * The citizen ledger (docs/CITIZEN_LEDGER_PLAN.md): every world keeps one citizen record per worker, and the
 * town ledger reconciliation (engine/entities/ledgerReport.ts) sets the three counts of a town's people side by side.
 * Read-only on the frozen test world.
 */
import assert from "node:assert/strict";
import pool from "../db/pool.js";
import { migrate } from "../db/migrate.js";
import {
  formatLedgerReport,
  groupsGap,
  headcountGap,
  LEDGER_TOLERANCE,
  reconcileTownLedgers,
  type TownLedger,
} from "../engine/entities/ledgerReport.js";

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

  console.log("\nAll citizen ledger tests passed.");
  await pool.end();
}

main().catch(async (e) => {
  console.error(e);
  await pool.end().catch(() => {});
  process.exit(1);
});
