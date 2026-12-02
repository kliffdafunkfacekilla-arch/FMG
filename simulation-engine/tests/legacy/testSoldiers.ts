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
} from "../../src/engine/macro/burgOperations/soldiers.js";
import { civicEffects, planProject, staffing } from "../../src/engine/macro/burgOperations/buildings.js";
import { stepFactionPlanning } from "../../src/engine/macro/factions/step.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const trades = (entries: Array<[string, number]>) => new Map(entries.map(([p, r]) => [p, { records: r, people: r * 12 }]));

function main() {
  console.log("=== Testing soldiers ===");

  // 1. Targets.
  check(garrisonTarget({ people: 12000, urbanTier: 3, atWar: false, isSatellite: false }) === 96, "a town keeps one garrison of 96 (eight workers, four watches of two)");
  check(garrisonTarget({ people: 60000, urbanTier: 4, atWar: true, isSatellite: false }) === 96, "war does not swell it: armies are raised by the faction");
  check(garrisonTarget({ people: 900, urbanTier: 2, atWar: false, isSatellite: false }) === 96, "a village keeps one too");
  check(garrisonTarget({ people: 200, urbanTier: 1, atWar: false, isSatellite: false }) === 0, "a hamlet keeps none");
  check(garrisonTarget({ people: 50000, urbanTier: 3, atWar: true, isSatellite: true }) === 0, "an outpost keeps none");
  console.log("1. One garrison of 96 in villages and up, none in hamlets or outposts... PASSED");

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
  check(garrisonDay({ ...base, soldiers: 600, target: 240 }).disbanded === 360, "soldiers above the garrison go home at once");
  check(garrisonDay({ ...base, soldiers: 600, target: 240, atWar: true }).disbanded === 360, "at war too: armies are the faction's, not the garrison's");
  check(garrisonDay({ ...base, soldiers: 250, target: 240 }).disbanded === 0, "fewer than a worker over is kept");
  check(garrisonDay({ ...base, soldiers: 240, target: 240 }).trained === 0, "a town at its target trains no one");
  console.log("2. Trains 12 a day from its people, arms or coin; sends any surplus home... PASSED");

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

  // 5. The army (macro/military/army.ts): the faction orders companies from its towns at war, and stands down in peace.
  const snap: any = {
    tick: 24, loreDate: "",
    factions: [{ id: 1, name: "Iron Pact", treasury: 50000, fiscal_economy: {} }, { id: 2, name: "Foe", treasury: 50000, fiscal_economy: {} }],
    burgs: [
      { burg_id: 10, faction_id: 1, pop_null: 20000, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 9000, health: 100, wealth: 500, military_forces: JSON.stringify({ footmen: 96 }), cell_id: 100, urban_tier: 3 },
      { burg_id: 11, faction_id: 1, pop_null: 500, pop_attuned: 0, unrest: 0, crime_rate: 0, food: 900, health: 100, wealth: 50, military_forces: JSON.stringify({ infantry: 96 }), cell_id: 101, urban_tier: 2 },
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
  check(!out.some((d) => d.kind === "burg.militaryAdjust"), "garrisons are never levied: they are the towns' own");
  const raise = out.filter((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE");
  check(raise.length === 2 && raise[0].burgId === 10 && raise[1].burgId === 11 && raise.every((r) => r.people === 96),
    `3% of 20,500 is 615; with 400 under arms, two companies are ordered, the largest town first: ${JSON.stringify(raise.map((r) => r.burgId))}`);
  const busy = stepFactionPlanning({ ...snap, openRaiseOrders: { 10: 1, 11: 1 } }, { random: () => 0.5 }) as any[];
  check(!busy.some((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE"), "companies already in training count toward the army");
  const peace = stepFactionPlanning({ ...snap, diplomacy: [] }, { random: () => 0.5 }) as any[];
  check(!peace.some((d) => d.kind === "armyOrder.create" && d.orderKind === "RAISE"), "in peace nothing is raised");
  const down = peace.find((d) => d.kind === "armyOrder.create" && d.orderKind === "DISBAND");
  const unitAfter = peace.find((d) => d.kind === "factionUnit.update" && d.unitId === 7);
  check(down?.people === 36 && down.cellId === 100 && unitAfter?.count === 364,
    `in peace a tenth of an army above 1% stands down where it is (36 of 400) and becomes people again: ${JSON.stringify(down)} ${unitAfter?.count}`);
  const offDay = stepFactionPlanning({ ...snap, tick: 25 }, { random: () => 0.5 }) as any[];
  check(!offDay.some((d) => d.kind === "armyOrder.create"), "the army is reviewed once every 12 days");
  console.log("5. At war the faction orders companies from its towns; in peace soldiers stand down and go home... PASSED");

  console.log("\nALL SOLDIER TESTS PASSED");
}

main();
