import { before, describe, it } from "node:test";
import { ensureTestWorldReady, runLegacySuite } from "../helpers/runLegacySuite.js";

const SUITES = [
  "testTickReplay",
  "testGoldenDay",
  "testMigrations",
  "testDeltas",
  "testMacroAgentsUnit",
  "testWorker",
  "testInMemoryDay",
  "testUnifiedTagEngine",
] as const;

describe("Macro Kernel, Replay & Tag Engine (Integration)", () => {
  before(() => ensureTestWorldReady());
  for (const suite of SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
