import { before, describe, it } from "node:test";
import { ensureTestWorldReady, runLegacySuite } from "../helpers/runLegacySuite.js";

const SUITES = [
  "testCanonMandates",
  "testBrutalGMVisual",
  "testTacticalInteractions",
  "testMesoCalibration",
  "testMesoReplay",
  "testMicroObjectsAndClock",
  "testMicroWriteBack",
  "testStrictPartyLlm",
  "testOstrakaMapParser",
  "testObserverApi",
  "testCivicFlags",
] as const;

describe("Tactical GM, Meso & Observer API (Integration)", () => {
  before(() => ensureTestWorldReady());
  for (const suite of SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
