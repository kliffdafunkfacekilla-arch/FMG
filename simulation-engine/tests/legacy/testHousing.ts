/**
 * Homes and beggars (docs/ECONOMY_AND_LAND_DESIGN.md §3, §11). Pure functions, no database.
 *
 * 1. Every 12 people are one worker; the record unit is 12 in every town.
 * 2. Homes and farms house workers; the rest are beggars.
 * 3. A town with no homes yet starts with room for its workers.
 * 4. Beggars hold no job and push crime and unrest up.
 * 5. A town short of homes builds them from A/B/C materials, at a pace its builders allow.
 */
import {
  assessHousing,
  beggarPressure,
  employedWorkforce,
  HOMES,
  planHomeBuilds,
  startingHomes,
  WORKER_SIZE,
  workersIn,
} from "../../src/engine/macro/burgOperations/housing.js";
import { ledgerForBurg, recordLedger } from "../../src/engine/macro/burgOperations/populationLedger.js";
import type { WorkingBurg } from "../../src/engine/macro/burgOperations/types.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const trades = (entries: Array<[string, number]>) =>
  new Map(entries.map(([p, r]) => [p, { records: r, people: r * WORKER_SIZE }]));

function main() {
  console.log("=== Testing homes and beggars ===");

  // 1. The worker unit.
  check(WORKER_SIZE === 12, "a worker is 12 people");
  check(workersIn(120) === 10 && workersIn(121) === 11 && workersIn(0) === 0, "every 12 people (rounded up) are one worker");
  check(recordLedger(100000, 0, 50).unit === 12, "a big city's record is still 12 people");
  check(ledgerForBurg({ popNull: 50, popAttuned: 0, recordUnit: 40 } as unknown as WorkingBurg).unit === 12, "a stored unit other than 12 is ignored");
  console.log("1. Every 12 people are one worker, in every town... PASSED");

  // 2. Homes and farms house workers.
  const farmers = trades([["Farmer", 25], ["Weaver", 10]]);
  const infra = new Map([["HUT", 10], ["HOUSE", 5], ["FARM", 2]]); // 10 + 10 + 20 farm workers
  const h = assessHousing({ totalPop: 60 * 12, infra, profMap: farmers });
  check(h.workers === 60 && h.capacity === 40 && h.housed === 40 && h.beggars === 20, `60 workers, 40 housed, 20 beggars; got ${JSON.stringify(h)}`);
  const fewFarmers = assessHousing({ totalPop: 60 * 12, infra, profMap: trades([["Farmer", 5]]) });
  check(fewFarmers.capacity === 25, `a farm houses only the farm workers it has (5), got capacity ${fewFarmers.capacity}`);
  console.log("2. Homes and farms house workers; the rest are beggars... PASSED");

  // 3. Starting homes.
  const village = startingHomes({ totalPop: 1200, urbanTier: 2, profMap: trades([["Farmer", 20]]), farmLevel: 1 });
  check(village.type === "HOUSE", "a village starts in houses");
  check(village.count * HOMES.HOUSE.workers + 10 >= 100, `100 workers (10 on the farm) need housing, got ${village.count} houses`);
  check(startingHomes({ totalPop: 50000, urbanTier: 4, profMap: new Map(), farmLevel: 0 }).type === "TENEMENT", "a city starts in tenements");
  const hamlet = startingHomes({ totalPop: 30, urbanTier: 1, profMap: new Map(), farmLevel: 0 });
  check(hamlet.type === "HUT" && hamlet.count === 3, `a hamlet of 3 workers starts with 3 huts, got ${hamlet.count} ${hamlet.type}`);
  const settled = assessHousing({ totalPop: 1200, infra: new Map([["FARM", 1], [village.type, village.count]]), profMap: trades([["Farmer", 20]]) });
  check(settled.beggars === 0, "a town given its starting homes has no beggars");
  console.log("3. A town with no homes yet starts with room for its workers... PASSED");

  // 4. Beggars.
  const none = beggarPressure(0.02);
  check(none.crimeDelta === 0 && none.unrestDelta === 0, "a few beggars are absorbed");
  const many = beggarPressure(0.5);
  check(many.crimeDelta === 2 && many.unrestDelta === 2, "half the town begging raises crime and unrest by 2 a day");
  const working = employedWorkforce(farmers, 0.5);
  check(working.get("Farmer")!.records === 13 && working.get("Weaver")!.records === 5, "with half the town begging, each trade works at half strength");
  check(employedWorkforce(farmers, 1) === farmers, "a fully housed town works with its whole workforce");
  console.log("4. Beggars hold no job and push crime and unrest up... PASSED");

  // 5. Building homes.
  const short = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 90]]), profMap: new Map() });
  const stores: Record<string, number> = { wood: 100, stone: 100, iron: 10 };
  const built = planHomeBuilds({ housing: short, urbanTier: 2, builders: 10, inventory: stores });
  check((built.get("HOUSE") || 0) === 3, `a village with 10 builders builds 3 houses a day, built ${JSON.stringify([...built])}`);
  check(stores.wood === 70 && stores.stone === 76 && stores.iron === 7, `three houses cost 30 A, 24 B and 3 C, stores now ${JSON.stringify(stores)}`);
  const poor: Record<string, number> = { wood: 20, stone: 5 };
  const huts = planHomeBuilds({ housing: short, urbanTier: 3, builders: 10, inventory: poor });
  check((huts.get("HUT") || 0) === 2 && !huts.has("TENEMENT"), `without metal or much stone a town falls back to huts, built ${JSON.stringify([...huts])}`);
  const broke = planHomeBuilds({ housing: short, urbanTier: 1, builders: 50, inventory: { wood: 5 } });
  check(broke.get("HUT") === 1 && broke.rough === 1, "a town with beggars and no materials roughs it: one hut a day from its own land");
  const spareOnly = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 100]]), profMap: new Map() });
  check(planHomeBuilds({ housing: spareOnly, urbanTier: 1, builders: 50, inventory: {} }).size === 0, "with no beggars a town does not rough it just for spare homes");
  const full = assessHousing({ totalPop: 100 * 12, infra: new Map([["HUT", 110]]), profMap: new Map() });
  check(planHomeBuilds({ housing: full, urbanTier: 1, builders: 50, inventory: { wood: 999, stone: 999 } }).size === 0, "a town with spare homes builds no more");
  console.log("5. A town short of homes builds them from A/B/C materials, or roughs it... PASSED");

  console.log("\nALL HOUSING TESTS PASSED");
}

main();
