import { describe, it } from "node:test";
import { runLegacySuite } from "../helpers/runLegacySuite.js";

const UNIT_SUITES = [
  "testCalendar",
  "testChaosFlows",
  "testTagRegistry",
  "testTTRPGRules",
  "testNaming",
  "testTagMatrixFull",
] as const;

describe("Canon, Rules & Tag Registry (Unit)", () => {
  for (const suite of UNIT_SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
