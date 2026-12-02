import { before, describe, it } from "node:test";
import { ensureTestWorldReady, runLegacySuite } from "../helpers/runLegacySuite.js";

const SUITES = [
  "testCitizenEconomy",
  "testCitizenLogistics",
  "testFactionFinances",
  "testWeatherHealth",
  "testRiversAndClimate",
  "testCultureReligion",
  "testMarine",
  "testGathering",
  "testBuildings",
  "testSoldiers",
  "testKnowledge",
  "testAquatic",
  "testLabour",
  "testArmy",
  "testRegionalPlots",
  "testSimHealth",
] as const;

describe("Economy, Trade, Ecology & Factions (Integration)", () => {
  before(() => ensureTestWorldReady());
  for (const suite of SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
