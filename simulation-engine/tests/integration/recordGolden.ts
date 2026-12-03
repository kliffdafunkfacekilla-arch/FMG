import { ensureTestWorldReady } from "../helpers/dbHarness.js";
import fs from "node:fs";
import path from "node:path";
import pool from "../../src/db/pool.js";
import { migrate } from "../../src/db/migrate.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";
import { worldFingerprint } from "../../src/scripts/tickFingerprint.js";

async function main() {
  const note =
    process.argv.find((a) => a.startsWith("--note="))?.slice("--note=".length) ||
    "daily cadence + 6-pillar governance";
  process.env.SIM_SEED = process.env.SIM_SEED || "ostraka";

  await ensureTestWorldReady();
  const done = await isolateTest();
  try {
    await migrate(pool);
    const startTick = Number((await pool.query(`SELECT COALESCE(MAX(tick), 0) AS t FROM sim_calendar`)).rows[0]?.t ?? 0);
    const baseCitizenId = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0) AS m FROM population_demographics`)).rows[0].m);
    const baseAgentId = Number((await pool.query(`SELECT COALESCE(MAX(id), 0) AS m FROM sim_agents`)).rows[0].m);

    await pool.query("SAVEPOINT golden_run");
    const r = await executeMasterTick();
    if (r.status !== "success") {
      throw new Error(`Golden tick ${r.currentTick} failed: ${JSON.stringify(r.failedAgents)}`);
    }
    const fingerprint = await worldFingerprint(r.currentTick, baseCitizenId, baseAgentId);
    await pool.query("ROLLBACK TO SAVEPOINT golden_run");

    const goldenPath = path.resolve(process.cwd(), "tests/fixtures/goldenDay.json");
    const record = {
      seed: process.env.SIM_SEED,
      startTick,
      targetTick: r.currentTick,
      note,
      recordedAt: new Date().toISOString(),
      fingerprint,
    };
    fs.writeFileSync(goldenPath, JSON.stringify(record, null, 2) + "\n", "utf8");
    console.log(`Recorded goldenDay.json (tick ${startTick} -> ${r.currentTick})`);
  } finally {
    await done();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
