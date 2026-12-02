/**
 * Gathering by hand and with buildings (docs/ECONOMY_AND_LAND_DESIGN.md §4). Pure, no database.
 *
 * 1. Each good draws on its own stock: crops and timber on plants, hunting on prey, fishing on the sea.
 * 2. By hand the yield follows the wild; a building doubles it whatever the wild holds.
 * 3. Hand gathering wears on its stock; a building does a fifth of the damage.
 * 4. Each biome gives hand gatherers its own wild goods.
 * 5. Farms give what the wild cannot: milk, oil, wax.
 * 6. In production, a hunted-out town brings in less game, and the drain reaches the right cells.
 */
import {
  BIOME_WILD_SHARE,
  BUILDING_DAMAGE_SHARE,
  gather,
  HAND_DRAIN_PER_WORKER,
  stockFor,
  wildYieldFactor,
} from "../../src/engine/macro/burgOperations/gathering.js";
import { runPrimaryProduction } from "../../src/engine/macro/burgOperations/production.js";
import type { WorkingBurg } from "../../src/engine/macro/burgOperations/types.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const rich = { plants: 50, prey: 50, seaPrey: 50 };

function main() {
  console.log("=== Testing gathering ===");

  // 1. Stocks.
  check(stockFor("grain") === "PLANTS" && stockFor("wood") === "PLANTS" && stockFor("cattle") === "PLANTS", "crops, timber and grazing draw on plants");
  check(stockFor("game") === "PREY" && stockFor("furs") === "PREY", "hunting draws on prey");
  check(stockFor("fish") === "SEA" && stockFor("iron") === "GROUND" && stockFor("stone") === "GROUND", "fish from the sea, ore and stone from the ground");
  console.log("1. Each good draws on its own stock... PASSED");

  // 2. Yields.
  const hand = (prey: number) => gather({ goodKey: "game", covered: 0, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey }, biome: 0, isFarm: false }).yieldAmt;
  check(hand(50) === 10, `ten hunters in average wild bring in 10, got ${hand(50)}`);
  check(hand(5) === 2, `in hunted-out wild they bring in a fifth, got ${hand(5)}`);
  check(hand(100) === 12, `in thick wild a little more, got ${hand(100)}`);
  const camp = (prey: number) => gather({ goodKey: "game", covered: 10, uncovered: 0, perWorker: 1, stocks: { plants: 50, prey }, biome: 0, isFarm: false }).yieldAmt;
  check(camp(5) === 20 && camp(100) === 20, "a hunting camp brings in double, whatever the wild holds");
  check(gather({ goodKey: "iron", covered: 0, uncovered: 10, perWorker: 1, stocks: { plants: 0, prey: 0 }, biome: 0, isFarm: false }).yieldAmt === 10, "ore does not depend on the wild");
  check(wildYieldFactor(NaN) === 1, "an unknown wild counts as average");
  console.log("2. By hand the yield follows the wild; a building doubles it regardless... PASSED");

  // 3. Wear.
  const byHand = gather({ goodKey: "grain", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
  const onFarm = gather({ goodKey: "grain", covered: 100, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
  check(Math.abs(byHand.drain.plants - 100 * HAND_DRAIN_PER_WORKER) < 1e-9, `100 harvesters drain plants by ${100 * HAND_DRAIN_PER_WORKER} a day`);
  check(Math.abs(onFarm.drain.plants - byHand.drain.plants * BUILDING_DAMAGE_SHARE) < 1e-9, "a farm does a fifth of the damage");
  check(onFarm.yieldAmt === byHand.yieldAmt * 2, "and yields twice as much");
  const fishers = gather({ goodKey: "fish", covered: 0, uncovered: 20, perWorker: 1, stocks: { plants: 50, prey: 90, seaPrey: 10 }, biome: 0, isFarm: false });
  check(fishers.drain.sea > 0 && fishers.drain.prey === 0 && fishers.yieldAmt === 4, `fishers fish the sea's stock (10), not the land's: ${fishers.yieldAmt}`);
  console.log("3. Hand gathering wears its stock; a building a fifth as much... PASSED");

  // 4. Biome wild goods.
  const taiga = gather({ goodKey: "game", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 9, isFarm: false });
  check(taiga.extras.some((e) => e.good === "furs" && e.amount === Math.floor(100 * BIOME_WILD_SHARE)), `taiga hunters bring furs: ${JSON.stringify(taiga.extras)}`);
  const desert = gather({ goodKey: "grain", covered: 0, uncovered: 100, perWorker: 1, stocks: rich, biome: 1, isFarm: true });
  check(desert.extras.some((e) => e.good === "dates"), "desert harvesters find dates");
  const farmOnly = gather({ goodKey: "grain", covered: 100, uncovered: 0, perWorker: 1, stocks: rich, biome: 1, isFarm: true });
  check(!farmOnly.extras.some((e) => e.good === "dates"), "farm workers do not forage");
  console.log("4. Each biome gives hand gatherers its own wild goods... PASSED");

  // 5. Farm products.
  const dairy = gather({ goodKey: "cattle", covered: 10, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
  check(dairy.foodBonus > 0.39, `a cattle farm adds milk: food bonus ${dairy.foodBonus}`);
  const wildCattle = gather({ goodKey: "cattle", covered: 0, uncovered: 10, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
  check(wildCattle.foodBonus === 0, "herding without a farm gives no milk");
  const olives = gather({ goodKey: "olives", covered: 10, uncovered: 0, perWorker: 1, stocks: rich, biome: 0, isFarm: true });
  check(olives.extras.some((e) => e.good === "oil" && e.amount === 4), `an olive farm presses oil: ${JSON.stringify(olives.extras)}`);
  console.log("5. Farms give milk, oil and wax that the wild cannot... PASSED");

  // 6. In production.
  const burg = (prey: number) => ({ burgId: 1, cellId: 10, urbanTier: 1, currentTemp: 15, cellFlux: 10, riverId: 0, riverDischarge: 0, food: 0, unrest: 0, health: 100 } as unknown as WorkingBurg);
  const run = (prey: number) => {
    const inventory: Record<string, number> = {};
    const res = runPrimaryProduction({
      burg: burg(prey),
      profMap: new Map([["Hunter & Trapper", { records: 40, people: 480 }]]),
      bInfra: new Map(),
      primarySlots: [{ goodId: 12, key: "game", share: 1 }],
      workEfficiency: 1, currentSeason: "Greenspan", winterResilience: 0, isFlooded: false, isDrought: false,
      wCivil: 0, wSec: 0, craftedCount: 0, inventory,
      stocks: { plants: 50, prey }, biome: 4,
    });
    return { res, inventory };
  };
  const thick = run(60), thin = run(8);
  check((thin.inventory.game || 0) < (thick.inventory.game || 0) / 3, `a hunted-out town brings in far less game: ${thin.inventory.game} vs ${thick.inventory.game}`);
  check(thick.res.foodProduced > thin.res.foodProduced, "and less food");
  check(Math.abs(thick.res.wildDrain.prey - 40 * HAND_DRAIN_PER_WORKER) < 1e-9 && thick.res.wildDrain.plants === 0, "forty hand hunters drain prey only");
  check((thick.inventory.game || 0) > 0 && thick.res.requiredInfraBuilds.get("CAMP") === 40, "and the town wants hunting camps for them");
  console.log("6. A hunted-out town brings in less, and the drain lands on prey... PASSED");

  console.log("\nALL GATHERING TESTS PASSED");
}

main();
