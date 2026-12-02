import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { getTestDatabaseUrl } from "./dbHarness.js";

const ROOT = process.cwd();
const SUITE_ENV = { ...process.env, DATABASE_URL: getTestDatabaseUrl(), SIM_SEED: "ostraka" };

export function ensureTestWorldReady(): void {
  const check = spawnSync("node", [path.join("dist", "scripts", "buildTestWorld.js"), "--check"], {
    cwd: ROOT,
    stdio: "inherit",
    env: SUITE_ENV,
    timeout: 60000,
  });
  assert.equal(check.status, 0, "Test world check failed (run npm run test:world first)");
}

export function runLegacySuite(suite: string): void {
  const r = spawnSync("node", [path.join("dist-test", "tests", "legacy", `${suite}.js`)], {
    cwd: ROOT,
    stdio: "pipe",
    env: SUITE_ENV,
    timeout: 300000,
  });
  if (r.status !== 0) {
    const out = [r.stdout?.toString("utf8"), r.stderr?.toString("utf8")].filter(Boolean).join("\n");
    assert.fail(`${suite} exited with ${r.status ?? r.signal}:\n${out}`);
  }
}
