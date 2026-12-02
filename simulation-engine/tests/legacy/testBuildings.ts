/**
 * Building projects, civic buildings and tiers (docs/ECONOMY_AND_LAND_DESIGN.md §5, §11). Pure, no database.
 *
 * 1. Recipes are paid in A/B/C when a project starts; timber stands in for missing stone, metal never.
 * 2. Builders work projects off over days; finished work frees builders for the next.
 * 3. The planner starts the most pressing project the town can pay for: homes, then workings, then civic.
 * 4. Civic buildings: granaries hold food, churches and theatres calm the town, churches feed beggars,
 *    schools sharpen every trade.
 * 5. Tiers come from civic buildings; towns start with what their tier implies.
 */
import {
  BASE_STORE_DAYS,
  buildCapacity,
  canAfford,
  civicEffects,
  coverage,
  pay,
  planProject,
  progressProjects,
  RECIPES,
  startingCivic,
  storeDays,
  tierFromBuildings,
  TIMBER_PER_STONE,
  type Project,
} from "../../src/engine/macro/burgOperations/buildings.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function main() {
  console.log("=== Testing building ===");

  // 1. Paying.
  const inv: Record<string, number> = { wood: 100, stone: 10, iron: 5 };
  check(canAfford(inv, RECIPES.HOUSE, 2), "two houses cost 20 wood, 16 stone, 2 metal: affordable with timber for the missing stone");
  pay(inv, RECIPES.HOUSE, 2);
  check(inv.stone === 0 && inv.wood === 100 - 20 - 6 * TIMBER_PER_STONE && inv.iron === 3, `stone first, then timber for the rest: ${JSON.stringify(inv)}`);
  check(!canAfford({ wood: 999, stone: 999 }, RECIPES.CHURCH), "a church needs metal, and nothing stands in for it");
  check(canAfford({ wood: 10 }, RECIPES.CAMP) && !canAfford({ wood: 9 }, RECIPES.CAMP) && canAfford({ wood: 12 }, RECIPES.FARM), "camps and farms need no metal, and timber covers their stone");
  console.log("1. Recipes paid in A/B/C; timber stands in for stone, nothing for metal... PASSED");

  // 2. Progress.
  const projects: Project[] = [
    { id: 1, building: "FARM", count: 1, workRemaining: 3 },
    { id: 2, building: "CHURCH", count: 1, workRemaining: 60 },
  ];
  const day = progressProjects(projects, buildCapacity(9));
  check(day[0]!.done && day[0]!.workRemaining <= 0, "a nearly finished farm is finished");
  check(Math.abs(day[1]!.workRemaining - (60 - 7)) < 1e-9, `the work the farm did not need goes to the church: ${day[1]!.workRemaining}`);
  check(buildCapacity(0) === 1, "a town with no builders still puts in a worker-day");
  console.log("2. Builders work projects off; spare work goes to the next... PASSED");

  // 3. Planning.
  // A village too small for a school (engine/canon/scale.ts scales the workers each civic building waits for).
  const base = { workers: 150, urbanTier: 2, infra: new Map([["GRANARY", 2], ["CHURCH", 1], ["MARKET", 1]]), projects: [] as Project[], unrest: 10 };
  const rich = () => ({ wood: 500, stone: 500, iron: 50 });
  const homes = planProject({ ...base, inventory: rich(), homeShortfall: 15, workNeeds: new Map([["FARM", 30]]) });
  check(homes?.building === "HOUSE" && homes.count === 8, `homes come first: a village builds 8 houses for 15 workers, got ${JSON.stringify(homes)}`);
  const farm = planProject({ ...base, inventory: rich(), homeShortfall: 0, workNeeds: new Map([["FARM", 30], ["CAMP", 5]]) });
  check(farm?.building === "FARM", `then the farms its hand-gatherers need (a deficit of 10 or more), got ${JSON.stringify(farm)}`);
  const civic = planProject({ ...base, inventory: rich(), homeShortfall: 0, workNeeds: new Map() });
  check(civic === null, "a village of 150 with granaries, a church and a market for all has nothing to build");
  const grown = planProject({ ...base, workers: 800, inventory: rich(), homeShortfall: 0, workNeeds: new Map() });
  check(grown?.building === "GRANARY", `at 800 workers its two granaries fall short first, got ${JSON.stringify(grown)}`);
  const full = planProject({ ...base, inventory: rich(), homeShortfall: 15, workNeeds: new Map(),
    projects: [1, 2, 3].map((id) => ({ id, building: "HUT" as const, count: 1, workRemaining: 4 })) });
  check(full === null, "three projects at once is the most");
  const poor = planProject({ ...base, inventory: { wood: 3 }, homeShortfall: 15, workNeeds: new Map([["FARM", 30]]) });
  check(poor === null, "a town that can pay for nothing starts nothing");
  console.log("3. The planner starts homes, then workings, then civic buildings it can pay for... PASSED");

  // 4. Civic effects.
  check(storeDays(0) === BASE_STORE_DAYS && storeDays(1) === 100, "granaries take stores from 40 days to 100");
  check(coverage(new Map([["GRANARY", 1]]), "GRANARY", 400) === 0.5, "one granary serves 200 workers");
  const calm = civicEffects(new Map([["CHURCH", 1], ["THEATRE", 1]]), 400, 40);
  check(calm.unrestDelta === -2, `a church and a theatre each calm an unsettled town by 1 a day, got ${calm.unrestDelta}`);
  check(civicEffects(new Map([["CHURCH", 1]]), 400, 5).unrestDelta === 0, "a calm town is not calmed further");
  check(calm.charity === 0.75 && civicEffects(new Map(), 400, 40).charity === 0, "a church's charity covers three beggars in four");
  check(Math.abs(civicEffects(new Map([["SCHOOL", 1]]), 400, 0).skill - 1.05) < 1e-9, "schools for all make every trade 5% better");
  console.log("4. Granaries store, churches and theatres calm, churches feed beggars, schools teach... PASSED");

  // 5. Tiers.
  check(tierFromBuildings(new Map()) === 1, "no civic buildings: a hamlet");
  check(tierFromBuildings(new Map([["CHURCH", 1]])) === 2, "a church: a village");
  check(tierFromBuildings(new Map([["CHURCH", 1], ["GRANARY", 1], ["SCHOOL", 1]])) === 3, "church, granary and school: a town");
  check(tierFromBuildings(new Map([["CHURCH", 1], ["GRANARY", 1], ["SCHOOL", 1], ["THEATRE", 1]])) === 4, "and a theatre: a city");
  for (const tier of [1, 2, 3, 4]) {
    const start = new Map(Object.entries(startingCivic(tier, 3000)).map(([k, v]) => [k, v || 0]));
    check(tierFromBuildings(start) === tier, `a tier-${tier} town keeps its tier on the first day`);
    check(coverage(start, "GRANARY", 3000) === 1, "and starts with granaries for everyone");
  }
  console.log("5. Tiers come from civic buildings; every town keeps its tier on day one... PASSED");

  console.log("\nALL BUILDING TESTS PASSED");
}

main();
