/**
 * Soldiers, barracks, staffing and the war levy (docs/ECONOMY_AND_LAND_DESIGN.md §3, §11.5). Pure, no database.
 *
 * 1. A town wants 2% of its people under arms in peace, 5% at war; outposts keep none.
 * 2. It trains a worker's worth (12) a day from its people, arming them or buying arms; it disbands surplus.
 * 3. Soldiers live in barracks or take homes; the town pays them.
 * 4. Civic buildings need staff: priests, players, scribes, merchants. Markets bring in coin.
 * 5. At war, the faction levies half of each garrison above its last 12 into its regiments.
 */
import {
  footKey,
  garrisonDay,
  garrisonTarget,
  PAY_PER_SOLDIER,
  soldierCount,
  soldiersNeedingHomes,
  SOLDIERS_PER_BARRACKS,
  startingBarracks,
  TRAIN_ARMS,
  TRAIN_WEALTH,
} from "../engine/macro/burgOperations/soldiers.js";
import { civicEffects, planProject, staffing } from "../engine/macro/burgOperations/buildings.js";
import { stepFactionPlanning } from "../engine/macro/factions/step.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const trades = (entries: Array<[string, number]>) => new Map(entries.map(([p, r]) => [p, { records: r, people: r * 12 }]));

function main() {
  console.log("=== Testing soldiers ===");

  // 1. Targets.
  check(garrisonTarget({ people: 12000, urbanTier: 3, atWar: false, isSatellite: false }) === 120, "a town of 12,000 keeps 120 soldiers in peace (1%)");
  check(garrisonTarget({ people: 12000, urbanTier: 3, atWar: true, isSatellite: false }) === 360, "and 360 at war (3%)");
  check(garrisonTarget({ people: 200, urbanTier: 2, atWar: false, isSatellite: false }) === 12, "a village keeps at least one worker of soldiers");
  check(garrisonTarget({ people: 200, urbanTier: 1, atWar: false, isSatellite: false }) === 0, "a hamlet keeps none");
  check(garrisonTarget({ people: 50000, urbanTier: 3, atWar: true, isSatellite: true }) === 0, "an outpost keeps none");
  console.log("1. 1% under arms in peace, 3% at war, none in outposts... PASSED");

  // 2. Training and disbanding.
  const base = { atWar: false, people: 12000, food: 100, arms: 10, wealth: 100 };
  const armed = garrisonDay({ ...base, soldiers: 100, target: 240 });
  check(armed.trained === 12 && armed.armsUsed === TRAIN_ARMS && armed.wealthUsed === 0, "a short town trains 12 a day with its own arms");
  const bought = garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0 });
  check(bought.trained === 12 && bought.wealthUsed === TRAIN_WEALTH, "without arms it buys them");
  check(garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0, wealth: 5 }).trained === 0, "a poor town without arms trains no one");
  check(garrisonDay({ ...base, soldiers: 100, target: 240, food: 0 }).trained === 0, "a hungry town trains no one");
  check(garrisonDay({ ...base, soldiers: 100, target: 240, food: 500, dailyNeed: 100 }).trained === 0, "nor a town with under 10 days of food");
  check(garrisonDay({ ...base, soldiers: 100, target: 240, arms: 0, wealth: 70 }).trained === 0, "nor one that would spend its last coin on arms");
  check(garrisonDay({ ...base, soldiers: 600, target: 240 }).disbanded === 12, "a town with over twice its need disbands 12 a day");
  check(garrisonDay({ ...base, soldiers: 600, target: 240, atWar: true }).disbanded === 0, "but not while at war");
  check(garrisonDay({ ...base, soldiers: 240, target: 240 }).trained === 0, "a town at its target trains no one");
  console.log("2. Trains 12 a day from its people, arms or coin; disbands surplus in peace... PASSED");

  // 3. Barracks and pay.
  check(soldiersNeedingHomes(300, 1) === 5, `300 soldiers and one barracks (${SOLDIERS_PER_BARRACKS}): 60 soldiers, 5 workers, need homes`);
  check(soldiersNeedingHomes(100, 1) === 0 && startingBarracks(500) === 3 && startingBarracks(0) === 0, "barracks house 240; towns start with enough");
  check(Math.abs(garrisonDay({ ...base, soldiers: 240, target: 240 }).pay - 240 * PAY_PER_SOLDIER) < 1e-9, "the town pays its soldiers every day");
  const barracks = planProject({ workers: 500, urbanTier: 3, infra: new Map([["GRANARY", 3], ["CHURCH", 2], ["MARKET", 1]]), projects: [],
    inventory: { wood: 500, stone: 500, iron: 50 }, homeShortfall: 0, workNeeds: new Map(), unrest: 0, soldiersHomeless: 5 });
  check(barracks?.building === "BARRACKS", `a town whose soldiers take homes builds barracks, got ${JSON.stringify(barracks)}`);
  check(soldierCount({ footmen: 6, archers: 3, cavalry: 2 }) === 11 && footKey({ footmen: 6 }) === "footmen" && footKey({}) === "infantry", "garrisons count every unit; foot soldiers keep the town's own name");
  console.log("3. Soldiers live in barracks or take homes; the town pays them... PASSED");

  // 4. Staffing.
  const church = new Map([["CHURCH", 2]]);
  check(staffing(church, "CHURCH", trades([["Temple Acolyte", 4]])) === 1, "two churches with four priests are fully staffed");
  check(staffing(church, "CHURCH", trades([["Temple Acolyte", 1]])) === 0.25, "with one priest, a quarter staffed");
  check(staffing(new Map([["THEATRE", 1]]), "THEATRE", trades([["Laborer", 3]])) === 1, "labourers stand in as players");
  const unstaffed = civicEffects(new Map([["CHURCH", 1]]), 400, 40, trades([]));
  check(unstaffed.unrestDelta === 0 && unstaffed.charity === 0, "a church without priests calms no one and feeds no one");
  const market = civicEffects(new Map([["MARKET", 1]]), 500, 0, trades([["Merchant Trader", 2]]));
  check(market.marketWealth === 10, `a staffed market serving 500 workers brings in 10 coin a day, got ${market.marketWealth}`);
  console.log("4. Civic buildings need priests, players, scribes, merchants; markets bring coin... PASSED");

  // 5. The levy.
  const snap: any = {
    tick: 24, loreDate: "",
    factions: [{ id: 1, name: "Iron Pact", treasury: 50000, fiscal_economy: {} }, { id: 2, name: "Foe", treasury: 50000, fiscal_economy: {} }],
    burgs: [
      { burg_id: 10, faction_id: 1, pop_null: 20000, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 9000, health: 100, wealth: 500, military_forces: JSON.stringify({ footmen: 300 }), cell_id: 100 },
      { burg_id: 11, faction_id: 1, pop_null: 500, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 900, health: 100, wealth: 50, military_forces: JSON.stringify({ infantry: 24 }), cell_id: 101 },
    ],
    units: [{ id: 7, faction_id: 1, unit_type: "1st Regiment", count: 400, status: "ACTIVE", location_cell_id: 100 }],
    paragons: [], diplomacy: [{ factionAId: 1, factionBId: 2, status: "WAR", tension: 100 }], borders: [], cellTagsByCell: {},
  };
  let out: any[] = [];
  try {
    out = stepFactionPlanning(snap, { random: () => 0.5 }) as any[];
  } catch (e: any) {
    throw new Error(`the faction step must run on this small world: ${e.message}`);
  }
  const levy = out.filter((d) => d.kind === "burg.militaryAdjust");
  check(levy.length === 1 && levy[0].burgId === 10 && levy[0].unitType === "footmen" && levy[0].delta === -144,
    `half of 300 above the last 12, in twelves (144), is levied from the big town only: ${JSON.stringify(levy)}`);
  const reg = out.find((d) => d.kind === "factionUnit.update" && d.unitId === 7);
  check(reg && reg.count === 544 && reg.status === "ACTIVE", `the regiment grows by the levy: ${JSON.stringify(reg)}`);
  const capped = stepFactionPlanning({ ...snap, units: [{ ...snap.units[0], count: 600 }] }, { random: () => 0.5 }) as any[];
  const cappedLevy = capped.filter((d) => d.kind === "burg.militaryAdjust").reduce((s, d) => s + -d.delta, 0);
  check(cappedLevy === 12, `the levy stops at 3% of the faction's people (615 of 20,500): an army of 600 takes only 12 more, took ${cappedLevy}`);
  const peace = stepFactionPlanning({ ...snap, diplomacy: [] }, { random: () => 0.5 }) as any[];
  check(!peace.some((d) => d.kind === "burg.militaryAdjust" && d.delta < 0), "in peace there is no levy");
  const home = peace.filter((d) => d.kind === "burg.militaryAdjust" && d.delta > 0).reduce((s, d) => s + d.delta, 0);
  const unitAfter = peace.find((d) => d.kind === "factionUnit.update" && d.unitId === 7);
  check(home === 36 && unitAfter?.count === 400 - 36, `in peace a tenth of an army above 1% comes home to the garrisons (36 of 400), got ${home}, regiment ${unitAfter?.count}`);
  const offDay = stepFactionPlanning({ ...snap, tick: 25 }, { random: () => 0.5 }) as any[];
  check(!offDay.some((d) => d.kind === "burg.militaryAdjust"), "the levy comes once every 12 days");
  console.log("5. At war, half of each garrison above its last 12 joins the regiments, up to 3%; in peace they come home... PASSED");

  console.log("\nALL SOLDIER TESTS PASSED");
}

main();
