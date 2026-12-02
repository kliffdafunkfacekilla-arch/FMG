import { before, describe, it } from "node:test";
import { ensureTestWorldReady, runLegacySuite } from "../helpers/runLegacySuite.js";

const SUITES = [
  "testCohorts",
  "testLodRoundTrip",
  "testPopulationLedger",
  "testPopulationBalance",
  "testHousing",
  "testSettlement",
  "testNotableLives",
  "testCitizenLedger",
  "testEntityRegistry",
] as const;

describe("Population, Cohorts & Citizen LOD (Integration)", () => {
  before(() => ensureTestWorldReady());
  for (const suite of SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
