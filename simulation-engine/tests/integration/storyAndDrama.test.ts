import { before, describe, it } from "node:test";
import { ensureTestWorldReady, runLegacySuite } from "../helpers/runLegacySuite.js";

const SUITES = [
  "testThreadActors",
  "testThreadReactions",
  "testThreadClocks",
  "testQuestChainResolution",
  "testSystemicOutcomes",
  "testStoryPipeline",
  "testStoryContext",
  "testStorylines",
  "testActionsAndStanding",
  "testStoryMetricsAndSaves",
  "testStoryCooldowns",
  "testAutonomousDrama",
  "testVerticalSlice",
] as const;

describe("Story, Threads & Autonomous Drama (Integration)", () => {
  before(() => ensureTestWorldReady());
  for (const suite of SUITES) {
    it(suite, () => runLegacySuite(suite));
  }
});
