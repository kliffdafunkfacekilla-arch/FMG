/**
 * Population balance (rule 9). Pure step functions, no database.
 *
 * The 885-day run lost 13% of the world: embargoed cities starved beside full feeder granaries, embargoes never
 * ended, and the people who fled a starving town vanished. These rules keep the world's people in the world:
 * 1. A short city draws food from its feeder towns' stores (not only their daily surplus); an embargo still
 *    cuts it off.
 * 2. Migrants settle in the nearest town that can feed them, spill over when it fills, skip ruins, and are only
 *    lost when no town anywhere has room. Nobody is counted twice or dropped.
 * 3. A Compass embargo ends by decision: a starving, angry town's mayor gives in (settles, corruption reset);
 *    a greedy mayor of a fed town holds out; a town in revolt drives the Compass out, and the Compass stays out
 *    until the town is calm.
 * 4. A granary holds a lean stretch's worth of food (GRANARY_DAYS); only the excess above it rots. At 25 days the
 *    summer surplus rotted before autumn and up to 185 towns starved in Dimfreeze.
 */
import { applyFoodAndTributeFlows, applyGranaryAndCirculationCaps, FEEDER_HAUL_SHARE, GRANARY_DAYS } from "../../src/engine/macro/burgOperations/food.js";
import { settleMigrants, MIGRANT_FOOD_DAYS } from "../../src/engine/macro/burgOperations/step.js";
import type { BurgUpdateRecord, WorkingBurg } from "../../src/engine/macro/burgOperations/types.js";
import { stepParagons, EMBARGO_SETTLED_CORRUPTION, type ParagonsSnapshot } from "../../src/engine/macro/paragons/step.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const town = (over: Partial<WorkingBurg>): WorkingBurg =>
  ({
    burgId: 0, name: "Town", cellId: 0, factionId: 1, occupierFactionId: null, parentBurgId: null, upstreamBurgId: null,
    food: 0, origFood: 0, wealth: 0, health: 100, unrest: 0, crimeRate: 0, urbanTier: 1, popNull: 0, origPopNull: 0,
    popAttuned: 0, popGrowthPool: 0, popDeparturePool: 0, ...over,
  }) as unknown as WorkingBurg;

const update = (burgId: number, popNull: number, food: number, name?: string): BurgUpdateRecord => ({
  burgId, food, wealth: 0, health: 100, unrest: 0, crimeRate: 0, urbanTier: 1, architectureType: "", popNull,
  popAttuned: 0, popGrowthPool: 0, popDeparturePool: 0, demographics: "{}", includeOccupation: false,
  clearWorkforce: false, ...(name ? { name } : {}),
});

function main() {
  console.log("=== Testing population balance ===");

  // 1. Feeders feed their city from stores.
  const feed = (blockaded: boolean) => {
    const city = town({ burgId: 1, name: "City", popNull: 2000, origPopNull: 2000, food: 0 }); // eats 1,000 a day
    // Another faction, so faction relief (the next path) does not also draw on it; the city is broke (no market).
    const feeder = town({ burgId: 2, name: "Feeder", factionId: 2, upstreamBurgId: 1, popNull: 200, origPopNull: 200, food: 5000 });
    const res = applyFoodAndTributeFlows({
      burg: city, workingBurgs: [city, feeder], factionId: 1, isTradeBlockaded: blockaded,
      incomingTributes: new Map(), foodProduced: 0, wealthDelta: 0, military: {},
    });
    return { res, feeder };
  };
  const open = feed(false);
  const expected = Math.floor((5000 - 100 * 8) * FEEDER_HAUL_SHARE); // stores above its own 8-day reserve
  check(open.res.feederHauled === expected, `the city should draw ${expected} from its feeder, drew ${open.res.feederHauled}`);
  check(open.feeder.food === 5000 - expected, `the feeder should lose what it sent (food now ${open.feeder.food})`);
  const shut = feed(true);
  check(shut.res.feederHauled === 0 && shut.feeder.food === 5000, "an embargoed city must get nothing from its feeders");
  console.log(`1. A short city draws ${expected} rations from its feeder's stores; an embargo cuts it off... PASSED`);

  // 2. Migrants settle where there is food.
  const roomFor = (people: number, popNull: number) => popNull / 2 * 8 + people * MIGRANT_FOOD_DAYS * 0.5;
  const byId = new Map<number, WorkingBurg>([
    [1, town({ burgId: 1, name: "Hungry", x: 0, y: 0 })],
    [2, town({ burgId: 2, name: "Near", x: 10, y: 0 })],
    [3, town({ burgId: 3, name: "Far", x: 50, y: 0 })],
    [4, town({ burgId: 4, name: "[Ruin] Nearest", x: 1, y: 0 })],
  ]);
  const ups = [update(1, 1000, 0), update(2, 200, roomFor(60, 200)), update(3, 200, roomFor(1000, 200)), update(4, 200, 999999, "[Ruin] Nearest")];
  const out = settleMigrants([{ fromBurgId: 1, people: 100 }], ups, byId);
  check(ups[1]!.popGrowthPool === 60 && ups[2]!.popGrowthPool === 40, `nearest town fills first, then the next: got ${ups[1]!.popGrowthPool} + ${ups[2]!.popGrowthPool}`);
  check(ups[3]!.popGrowthPool === 0, "migrants never settle in a ruin");
  check(ups[0]!.popGrowthPool === 0, "migrants never settle back in the town they fled");
  check(out.settled + out.lostOnRoad === 100 && out.lostOnRoad === 0, `100 people left, ${out.settled} settled and ${out.lostOnRoad} lost`);
  check(out.events.some((e) => e.type === "FAMINE_MIGRATION" && e.burgId === 2), "a large arrival is told as a FAMINE_MIGRATION event");
  const full = [update(1, 1000, 0), update(2, 200, 800)];
  const none = settleMigrants([{ fromBurgId: 1, people: 30 }], full, byId);
  check(none.settled === 0 && none.lostOnRoad === 30, "with no room anywhere the migrants are lost on the road, and counted");
  console.log("2. Migrants fill the nearest town with food, spill over, skip ruins, and are counted... PASSED");

  // 3. Embargoes end by decision. Paragon 14 sits in council on tick 14 ((14 + 14*5) % 14 === 0).
  const snap = (over: { unrest: number; food: number; traits: string[]; corruption: number; tags: string[]; mayor?: boolean }): ParagonsSnapshot => ({
    tick: 14, loreDate: "",
    burgs: [{ burgId: 9, name: "Embargoed", cellId: 900, popNull: 20000, popAttuned: 0, food: over.food, health: 30, unrest: over.unrest, wealth: 400, crimeRate: 0, port: false }],
    paragons: over.mayor === false ? [] : [{ id: 14, burgId: 9, outlawId: null, domain: "Civil", title: "Mayor", name: "Tamsin", traits: over.traits, corruptionScore: over.corruption }],
    cellTagsByCell: { 900: over.tags },
  });
  const events = (d: ReturnType<typeof stepParagons>) => d.filter((x: any) => x.kind === "event.log").map((x: any) => x.type);
  const removes = (d: ReturnType<typeof stepParagons>, tag: string) => d.some((x: any) => x.kind === "tags.remove" && x.tags.includes(tag));
  const adds = (d: ReturnType<typeof stepParagons>, tag: string) => d.some((x: any) => x.kind === "tags.add" && x.tags.includes(tag));
  const quiet = () => 0.5;

  const gaveIn = stepParagons(snap({ unrest: 60, food: 0, traits: ["COMPASSIONATE"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] }), { random: quiet });
  check(events(gaveIn).includes("COMPASS_EMBARGO_LIFTED"), `a starving, angry town's compassionate mayor should give in; events: ${events(gaveIn).join(", ")}`);
  check(removes(gaveIn, "#CompassEmbargo"), "giving in removes the embargo");
  check(gaveIn.some((x: any) => x.kind === "paragon.setCorruption" && x.corruptionScore === EMBARGO_SETTLED_CORRUPTION), "the mayor who settles is left at the settled corruption");
  const ring = snap({ unrest: 60, food: 0, traits: ["COMPASSIONATE"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] });
  ring.paragons.push({ id: 15, burgId: 9, outlawId: null, domain: "Security", title: "Commander", name: "Brask", traits: ["GREEDY"], corruptionScore: 90 });
  const ringOut = stepParagons(ring, { random: quiet });
  check(ringOut.some((x: any) => x.kind === "paragon.setCorruption" && x.paragonId === 15 && x.corruptionScore === EMBARGO_SETTLED_CORRUPTION),
    "settling breaks the whole town's kickback ring: a corrupt commander is reset too, or they re-trigger the embargo");

  const heldOut = stepParagons(snap({ unrest: 5, food: 9000000, traits: ["GREEDY"], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"] }), { random: quiet });
  check(!events(heldOut).includes("COMPASS_EMBARGO_LIFTED") && !removes(heldOut, "#CompassEmbargo"), "a greedy mayor of a fed, calm town holds out");

  const revolt = stepParagons(snap({ unrest: 95, food: 0, traits: [], corruption: 70, tags: ["#CompassEmbargo", "#TradeBlockaded"], mayor: false }), { random: () => 0 });
  check(events(revolt).includes("COMPASS_EMBARGO_BROKEN") && removes(revolt, "#CompassEmbargo") && adds(revolt, "#CompassExpelled"), "a town in revolt drives the Compass out");

  const stillAngry = stepParagons(snap({ unrest: 50, food: 0, traits: ["GREEDY"], corruption: 99, tags: ["#CompassExpelled"] }), { random: quiet });
  check(!events(stillAngry).includes("COMPASS_TRADE_EMBARGO"), "the Compass does not return while the town that expelled it is still restless");
  const calm = stepParagons(snap({ unrest: 10, food: 0, traits: ["GREEDY"], corruption: 99, tags: ["#CompassExpelled"] }), { random: quiet });
  check(removes(calm, "#CompassExpelled"), "once the town is calm the Compass may return");
  console.log("3. Embargoes end by decision: the hungry give in, the greedy hold out, a revolt drives the Compass out... PASSED");

  // 4. Granaries hold a winter's worth. `eats` is what the town eats in a day.
  check(GRANARY_DAYS >= 96, `a granary must outlast the 96-day Dimfreeze, holds ${GRANARY_DAYS} days`);
  const eats = 1000;
  const kept = applyGranaryAndCirculationCaps(eats * GRANARY_DAYS, 0, eats).newFood;
  check(kept === eats * GRANARY_DAYS, `a full granary (${eats * GRANARY_DAYS}) should not rot, kept ${kept}`);
  const over = applyGranaryAndCirculationCaps(eats * GRANARY_DAYS + 1000, 0, eats).newFood;
  check(over === eats * GRANARY_DAYS + 900, `only the excess above the cap rots (10% of it a day), kept ${over}`);
  console.log(`4. A granary holds ${GRANARY_DAYS} days of food; only the excess rots... PASSED`);

  console.log("\nALL POPULATION BALANCE TESTS PASSED");
}

main();
