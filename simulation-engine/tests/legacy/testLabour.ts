/**
 * Workers go where their town needs them (docs/ECONOMY_AND_LAND_DESIGN.md §3.4). Pure, no database.
 *
 * 1. Farms keep a crew of two workers a level; an empty place is filled before any other job.
 * 2. A hungry town retrains into its food trades: labourers first, never its guards or healers, never a whole trade.
 * 3. A town eating from full granaries is not hungry; a town with no food goods cannot farm its way out.
 * 4. A town that cannot crew its farm hires from a nearby town of its faction; a broke town's faction pays.
 * 5. Departures and retraining take from every group in proportion, not from the largest first.
 */
import { assessLabour, FARM_CREW_MIN, planRecruits, RECRUIT_BOUNTY, spareForRecruits } from "../../src/engine/macro/burgOperations/labour.js";
import { planRetrainOps, takeProportional } from "../../src/engine/entities/population.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const wf = (o: Record<string, number>) => new Map(Object.entries(o).map(([k, v]) => [k, { records: v }]));
const GRAIN = { goodId: 9, share: 0.6 };
const IRON = { goodId: 4, share: 0.4 };
const FISH = { goodId: 11, share: 0.8 };

function main() {
  console.log("=== Testing labour ===");

  // 1. Farm crews.
  const crewed = assessLabour({
    workforce: wf({ Farmer: 1, Blacksmith: 5, "Disenfranchised Laborer": 3 }), infra: new Map([["FARM", 2]]),
    primarySlots: [GRAIN, IRON], foodProduced: 500, foodNeed: 100, foodStored: 5000,
  });
  check(crewed.vacancies === FARM_CREW_MIN * 2 - 1 && crewed.neededTrade === "Farmer" && !crewed.hungry, `two farms want four farmers, one is left: ${JSON.stringify(crewed)}`);
  check(crewed.retrain.length === 1 && crewed.retrain[0]!.from === "Disenfranchised Laborer" && crewed.retrain[0]!.workers === 1,
    `a labourer takes up the empty farm first (one a day in a small town): ${JSON.stringify(crewed.retrain)}`);
  const full = assessLabour({ workforce: wf({ Farmer: 4, Blacksmith: 5 }), infra: new Map([["FARM", 2]]), primarySlots: [GRAIN], foodProduced: 500, foodNeed: 100, foodStored: 0 });
  check(full.neededTrade === null && full.retrain.length === 0, "a crewed, fed town changes nothing");
  const sea = assessLabour({ workforce: wf({ Fisherman: 0, Quarryman: 4 }), infra: new Map([["CAMP", 1]]), primarySlots: [FISH, { goodId: 2, share: 0.2 }], foodProduced: 500, foodNeed: 100, foodStored: 9999, underwater: true });
  check(sea.vacancies === 2 && sea.neededTrade === "Fisherman" && sea.retrain[0]?.from === "Quarryman", `a sea farm is crewed by fishers: ${JSON.stringify(sea)}`);
  console.log("1. Farms keep a crew; an empty place is filled first... PASSED");

  // 2. Hunger.
  const big = wf({ Farmer: 20, "Disenfranchised Laborer": 2, Weaver: 40, Potter: 30, "City Watchman": 50, "Sanctuary Healer": 30, Miner: 10 });
  const hungry = assessLabour({ workforce: big, infra: new Map([["FARM", 2]]), primarySlots: [GRAIN, IRON], foodProduced: 900, foodNeed: 1000, foodStored: 0 });
  const moved = hungry.retrain.reduce((s, r) => s + r.workers, 0);
  check(hungry.hungry && hungry.neededTrade === "Farmer" && moved === 1 + Math.floor(182 / 60), `a hungry town of 182 workers retrains four a day: ${JSON.stringify(hungry.retrain)}`);
  check(hungry.retrain[0]!.from === "Disenfranchised Laborer" && hungry.retrain[0]!.workers === 1, "labourers first, keeping one");
  check(!hungry.retrain.some((r) => r.from === "City Watchman" || r.from === "Sanctuary Healer" || r.from === "Farmer"), "never its guards, healers or food workers");
  check(hungry.retrain.filter((r) => r.from !== "Disenfranchised Laborer").every((r) => r.workers === 1), "other trades give one worker a day each");
  const lone = assessLabour({ workforce: wf({ Farmer: 1, Weaver: 1, "City Watchman": 3 }), infra: new Map(), primarySlots: [GRAIN], foodProduced: 1, foodNeed: 100, foodStored: 0 });
  check(lone.retrain.length === 0, "a trade is never emptied");
  console.log("2. A hungry town retrains into food, sparing what it must keep... PASSED");

  // 3. Not hungry.
  const stores = assessLabour({ workforce: big, infra: new Map([["FARM", 1]]), primarySlots: [GRAIN], foodProduced: 900, foodNeed: 1000, foodStored: 1000 * 31 });
  check(!stores.hungry && stores.retrain.length === 0, "a town eating from a month of stores waits");
  const mine = assessLabour({ workforce: big, infra: new Map(), primarySlots: [IRON], foodProduced: 0, foodNeed: 1000, foodStored: 0 });
  check(mine.neededTrade === null, "a mining town with no food goods cannot farm (it trades for bread)");
  console.log("3. Full granaries are not hunger; no food goods, no farming... PASSED");

  // 4. Recruiting.
  const offer = { burgId: 1, factionId: 30, trade: "Farmer", workers: 2, wealth: 100, x: 0, y: 0 };
  const donors = [
    { burgId: 2, factionId: 30, spare: 3, x: 300, y: 0 },
    { burgId: 3, factionId: 30, spare: 3, x: 50, y: 0 },
    { burgId: 4, factionId: 31, spare: 9, x: 1, y: 0 },
    { burgId: 5, factionId: 30, spare: 9, x: 5000, y: 0 },
  ];
  const hired = planRecruits([offer], donors, new Map());
  check(hired.length === 1 && hired[0]!.fromBurgId === 3 && hired[0]!.people === 12 && !hired[0]!.paidByFaction,
    `one crew a day, from the nearest town of the same faction, paid by the town: ${JSON.stringify(hired)}`);
  const broke = planRecruits([{ ...offer, wealth: 2 }], donors, new Map([[30, 100]]));
  check(broke.length === 1 && broke[0]!.paidByFaction && broke[0]!.bounty === RECRUIT_BOUNTY, "a broke town's faction pays the bounty");
  check(planRecruits([{ ...offer, wealth: 2 }], donors, new Map()).length === 0, "nobody pays, nobody comes");
  check(planRecruits([{ ...offer, burgId: 9, x: 9000 }], donors, new Map()).length === 0, "nobody travels from too far away");
  check(spareForRecruits(wf({ "Disenfranchised Laborer": 4, Laborer: 1, Weaver: 9 })) === 3, "a town spares its labourers beyond one, not its craftsmen");
  console.log("4. Towns hire farm hands from their neighbours; factions pay for broke towns... PASSED");

  // 5. Fair shares.
  const t = takeProportional([100, 50, 10, 10, 10, 10, 10, 10], 12);
  check(t.reduce((s, v) => s + v, 0) === 12 && t[0] === 6 && t[1] === 3, `12 people from groups of 100, 50 and six tens: ${t}`);
  const many = takeProportional(Array(30).fill(5).concat([60]), 12);
  check(many[30] === 4 && many.reduce((s, v) => s + v, 0) === 12, `the big group gives its share (4 of 12), not the remainder too: ${many}`);
  check(takeProportional([3, 2], 99).join() === "3,2" && takeProportional([], 5).length === 0, "never more than there is");
  const rows = [
    { burgId: 1, species: "a", profession: "Weaver", ageBand: "ADULT", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 18 },
    { burgId: 1, species: "b", profession: "Weaver", ageBand: "ADULT", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 6 },
    { burgId: 1, species: "a", profession: "Weaver", ageBand: "CHILD", sparkTier: "NULL", isNull: true, allegiance: "CIVILIAN", count: 50 },
  ];
  const ops = planRetrainOps(rows, [{ burgId: 1, from: "Weaver", to: "Farmer", people: 12 }]);
  const net = (prof: string, sp: string) => ops.filter((o) => o.profession === prof && o.species === sp).reduce((s, o) => s + o.delta, 0);
  check(net("Weaver", "a") === -9 && net("Farmer", "a") === 9 && net("Weaver", "b") === -3 && net("Farmer", "b") === 3,
    `retraining keeps each species' share, adults only: ${JSON.stringify(ops)}`);
  console.log("5. Departures and retraining take from every group in proportion... PASSED");

  console.log("\nALL LABOUR TESTS PASSED");
}

main();
