/**
 * Prints the town ledger reconciliation (engine/entities/ledgerReport.ts): headcount, trade groups and citizen
 * records per town, and the towns where they differ by more than one worker. Read-only.
 *   node dist/scripts/ledgerReport.js [worstTowns=5] [--json]
 * Uses DATABASE_URL (point it at a copy to check a trial world).
 */
import pool from "../db/pool.js";
import { formatLedgerReport, reconcileTownLedgers } from "../engine/entities/ledgerReport.js";

async function main() {
  const rep = await reconcileTownLedgers(pool);
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify({ totals: rep.totals, headcountOff: rep.headcountOff.length, groupsOff: rep.groupsOff.length, townsWithoutRecords: rep.townsWithoutRecords }));
  } else {
    const worst = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 5);
    const db = (await pool.query(`SELECT current_database() AS d, COALESCE((SELECT MAX(tick) FROM sim_calendar), 0)::int AS t`)).rows[0];
    console.log(`Ledger reconciliation on "${db.d}" at tick ${db.t}`);
    console.log(formatLedgerReport(rep, worst));
  }
  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
