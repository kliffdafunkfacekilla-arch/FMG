import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { before, describe, it } from "node:test";
import { getTestDatabaseUrl } from "../helpers/dbHarness.js";

const SUITES = [
  "testCalendar", "testCanonMandates", "testTagMatrixFull", "testBrutalGMVisual", "testChaosFlows",
  "testThreadActors", "testThreadReactions", "testThreadClocks", "testQuestChainResolution", "testSystemicOutcomes",
  "testTacticalInteractions", "testStoryPipeline", "testStoryContext", "testStorylines", "testActionsAndStanding",
  "testMesoCalibration", "testMesoReplay", "testMicroObjectsAndClock", "testStoryMetricsAndSaves", "testSettlement",
  "testTickReplay", "testGoldenDay", "testMigrations", "testDeltas", "testMacroAgentsUnit", "testWorker",
  "testEntityRegistry", "testMicroWriteBack", "testTagRegistry", "testCohorts", "testLodRoundTrip",
  "testPopulationLedger", "testPopulationBalance", "testHousing", "testRegionalPlots", "testMarine",
  "testGathering", "testBuildings", "testSoldiers", "testKnowledge", "testAquatic", "testLabour", "testArmy",
  "testSimHealth", "testStoryCooldowns", "testTTRPGRules", "testVerticalSlice", "testAutonomousDrama",
  "testStrictPartyLlm", "testOstrakaMapParser", "testCitizenEconomy", "testCitizenLogistics", "testObserverApi",
  "testWeatherHealth", "testFactionFinances", "testCivicFlags", "testRiversAndClimate", "testCultureReligion",
  "testInMemoryDay", "testNotableLives", "testNaming", "testCitizenLedger", "testUnifiedTagEngine",
] as const;

const ROOT = process.cwd();
const SUITE_ENV = { ...process.env, DATABASE_URL: getTestDatabaseUrl(), SIM_SEED: "ostraka" };

describe("Integration Suites (fmg_test)", () => {
  before(() => {
    const check = spawnSync("node", [path.join("dist", "scripts", "buildTestWorld.js"), "--check"], {
      cwd: ROOT,
      stdio: "inherit",
      env: SUITE_ENV,
      timeout: 60000,
    });
    assert.equal(check.status, 0, "Test world check failed (run npm run test:world first)");
  });

  for (const suite of SUITES) {
    it(suite, () => {
      const r = spawnSync("node", [path.join("dist", "scripts", `${suite}.js`)], {
        cwd: ROOT,
        stdio: "pipe",
        env: SUITE_ENV,
        timeout: 300000,
      });
      if (r.status !== 0) {
        const out = [r.stdout?.toString("utf8"), r.stderr?.toString("utf8")].filter(Boolean).join("\n");
        assert.fail(`${suite} exited with ${r.status ?? r.signal}:\n${out}`);
      }
    });
  }
});
