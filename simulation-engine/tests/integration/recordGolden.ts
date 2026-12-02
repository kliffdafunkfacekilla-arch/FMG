import { spawnSync } from "node:child_process";
import path from "node:path";
import { getTestDatabaseUrl } from "../helpers/dbHarness.js";

const noteArg = process.argv.find((a) => a.startsWith("--note=")) || "--note=re-recorded";
const env = { ...process.env, DATABASE_URL: getTestDatabaseUrl(), SIM_SEED: "ostraka" };

const r = spawnSync("node", [path.join("dist-test", "tests", "legacy", "testGoldenDay.js"), "--record", noteArg], {
  cwd: process.cwd(),
  stdio: "inherit",
  env,
  timeout: 120000,
});
process.exit(r.status ?? 1);
