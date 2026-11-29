/**
 * Workers go where their town needs them (docs/ECONOMY_AND_LAND_DESIGN.md §3.4, §8 step 1). Pure.
 *
 * A worker is twelve people. A town that cannot feed itself fills its food jobs as a real town would:
 * 1. Farms always have a crew. Every level of FARM keeps at least FARM_CREW_MIN workers of the town's farm trades
 *    (under the sea, every sea farm keeps its fishers), so a farm that loses a worker to death or departure still
 *    runs, and filling the empty place comes before every other job in the town.
 * 2. A hungry town (it grows less than it eats, and its granaries hold less than a season) moves workers into its
 *    food trades, a few a day, until it can. A town living off full granaries through the winter is not hungry.
 * 3. They come from the trades it can best spare: labourers and drifters first, then its largest trades. A trade is
 *    never emptied, and soldiers, healers and the town's few officials are never taken.
 * 4. A town with no one to spare posts an offer: its officials (or, when the town is broke, its faction) pay a
 *    worker of a nearby town of the same faction to come and take up the farm (planRecruits).
 * New adults born or arriving in a town short of food take its food trade too (populationLedger.ts).
 */
import { getProfessionForGood, SECURITY_PROFESSIONS } from "../../economy/goodCatalog.js";

/** Workers every level of FARM (or sea farm under the sea) keeps, so a death never stops it. */
export const FARM_CREW_MIN = 2;
/** A town is short of food while it grows less than this share of what it eats. */
export const FOOD_SECURE_SHARE = 1.05;
/** Days of food in store above which a town that grows too little is not yet short (it is eating its stores). */
export const HUNGER_STORE_DAYS = 30;
/** Workers a town can retrain in a day: one, and one more for every RETRAIN_PER_WORKERS workers it has. */
export const RETRAIN_PER_WORKERS = 60;
/** Workers a town keeps in every trade it takes from. */
export const KEEP_IN_TRADE = 1;
/** Trades a town gives up first: labourers and drifters. */
export const SPARE_TRADES = ["Disenfranchised Laborer", "Laborer", "Caravan Drover", "Merchant Trader", "Player", "Cobbler"];
/** Trades never retrained away: those who keep the town safe and well, and its officials. */
const KEPT_TRADES = new Set<string>([
  ...SECURITY_PROFESSIONS,
  "Sanctuary Healer", "Temple Priest", "Priest", "Magistrate", "Town Scribe",
]);
/** Wealth a town pays a worker of another town to come and take up an empty farm. */
export const RECRUIT_BOUNTY = 15;
/** How far (map units) a recruit will travel. */
export const RECRUIT_REACH = 400;

export interface LabourInput {
  /** Workers (12 people) by trade. */
  workforce: Map<string, { records: number }>;
  infra: Map<string, number>;
  /** The town's gathering slots (resource profile): its food trades are those of its food goods. */
  primarySlots: Array<{ goodId: number; share: number }>;
  /** Food grown and gathered today, and what the town eats (people and garrison). */
  foodProduced: number;
  foodNeed: number;
  /** Food in the town's stores at the start of the day. */
  foodStored: number;
  underwater?: boolean;
}

export interface LabourPlan {
  /** The trade a worker of this town should take up next (vacancies first, then hunger); null when fed. */
  neededTrade: string | null;
  /** Empty places on the town's farms (workers). */
  vacancies: number;
  hungry: boolean;
  retrain: Array<{ from: string; to: string; workers: number }>;
  /** Workers wanted that the town could not find among its own people. */
  unfilled: number;
}

/** The town's food trades, by how much of its gathering they do (most first). */
export function foodTrades(primarySlots: LabourInput["primarySlots"]): Array<{ trade: string; farm: boolean; share: number }> {
  const by = new Map<string, { trade: string; farm: boolean; share: number }>();
  for (const s of primarySlots) {
    const role = getProfessionForGood(Number(s.goodId));
    if (!role.isFood) continue;
    const cur = by.get(role.profession) || { trade: role.profession, farm: role.infraType === "FARM", share: 0 };
    cur.share += Math.max(0, Number(s.share) || 0);
    if (role.infraType === "FARM") cur.farm = true;
    by.set(role.profession, cur);
  }
  return [...by.values()].sort((a, b) => b.share - a.share || a.trade.localeCompare(b.trade));
}

export function assessLabour(input: LabourInput): LabourPlan {
  const trades = foodTrades(input.primarySlots);
  const none: LabourPlan = { neededTrade: null, vacancies: 0, hungry: false, retrain: [], unfilled: 0 };
  if (trades.length === 0) return none;
  const records = (t: string) => Math.max(0, Math.floor(input.workforce.get(t)?.records || 0));
  const totalWorkers = [...input.workforce.values()].reduce((s, v) => s + Math.max(0, Math.floor(v.records || 0)), 0);

  // 1. Farm crews: farms are worked by its farm trades; a sea farm (CAMP) by its fishers.
  const crewTrades = input.underwater ? trades.filter((t) => t.trade === "Fisherman") : trades.filter((t) => t.farm);
  const crewLevels = input.underwater ? input.infra.get("CAMP") || 0 : input.infra.get("FARM") || 0;
  const crew = crewTrades.reduce((s, t) => s + records(t.trade), 0);
  const vacancies = crewTrades.length > 0 ? Math.max(0, FARM_CREW_MIN * crewLevels - crew) : 0;

  // 2. Hunger.
  const hungry =
    input.foodNeed > 0 && input.foodProduced < input.foodNeed * FOOD_SECURE_SHARE && input.foodStored < input.foodNeed * HUNGER_STORE_DAYS;
  if (vacancies === 0 && !hungry) return none;
  // Vacancies go to the farm trade the farm is shortest of; hunger to the town's main food trade.
  const neededTrade = vacancies > 0 ? crewTrades[0]!.trade : trades[0]!.trade;

  // 3. Who can be spared.
  const food = new Set(trades.map((t) => t.trade));
  let want = Math.min(vacancies + (hungry ? 1 : 0) + (hungry ? Math.floor(totalWorkers / RETRAIN_PER_WORKERS) : 0), 1 + Math.floor(totalWorkers / RETRAIN_PER_WORKERS));
  const spare = new Map<string, number>();
  for (const [t, v] of input.workforce) {
    if (food.has(t) || KEPT_TRADES.has(t)) continue;
    const n = Math.max(0, Math.floor(v.records || 0) - KEEP_IN_TRADE);
    if (n > 0) spare.set(t, n);
  }
  const order = [...spare.keys()].sort((a, b) => {
    const ia = SPARE_TRADES.indexOf(a);
    const ib = SPARE_TRADES.indexOf(b);
    if (ia !== ib) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return (spare.get(b) || 0) - (spare.get(a) || 0) || a.localeCompare(b);
  });
  const retrain: LabourPlan["retrain"] = [];
  for (const t of order) {
    if (want <= 0) break;
    // Labourers and drifters may all go at once; other trades give one worker a day each.
    const n = Math.min(want, SPARE_TRADES.includes(t) ? spare.get(t) || 0 : 1);
    if (n <= 0) continue;
    retrain.push({ from: t, to: neededTrade, workers: n });
    want -= n;
  }
  return { neededTrade, vacancies, hungry, retrain, unfilled: Math.max(0, Math.min(want, vacancies)) };
}

export interface RecruitOffer {
  burgId: number;
  factionId: number;
  trade: string;
  workers: number;
  wealth: number;
  x?: number | undefined;
  y?: number | undefined;
}
export interface RecruitDonor {
  burgId: number;
  factionId: number;
  /** Workers it can spare (its labourers and drifters, beyond one). */
  spare: number;
  x?: number | undefined;
  y?: number | undefined;
}

/**
 * Fills farms a town could not crew from its own people with workers of nearby towns of the same faction that can
 * spare them: one worker a day for each offer, nearest donor first. The hiring town pays the bounty; when it cannot,
 * its faction's treasury does (`paidByFaction`).
 */
export function planRecruits(
  offers: RecruitOffer[],
  donors: RecruitDonor[],
  treasury: Map<number, number>
): Array<{ fromBurgId: number; toBurgId: number; trade: string; people: number; bounty: number; paidByFaction: boolean }> {
  const out: Array<{ fromBurgId: number; toBurgId: number; trade: string; people: number; bounty: number; paidByFaction: boolean }> = [];
  const left = new Map(donors.map((d) => [d.burgId, d.spare]));
  const purse = new Map(treasury);
  const d2 = (a: { x?: number | undefined; y?: number | undefined }, b: { x?: number | undefined; y?: number | undefined }) =>
    a.x !== undefined && a.y !== undefined && b.x !== undefined && b.y !== undefined ? (a.x - b.x) ** 2 + (a.y - b.y) ** 2 : Number.POSITIVE_INFINITY;
  for (const o of [...offers].sort((a, b) => a.burgId - b.burgId)) {
    if (o.workers <= 0) continue;
    const town = o.wealth >= RECRUIT_BOUNTY;
    const faction = !town && (purse.get(o.factionId) || 0) >= RECRUIT_BOUNTY;
    if (!town && !faction) continue;
    const donor = donors
      .filter((d) => d.burgId !== o.burgId && d.factionId === o.factionId && (left.get(d.burgId) || 0) > 0)
      .map((d) => ({ d, dist: d2(o, d) }))
      .filter((x) => x.dist <= RECRUIT_REACH * RECRUIT_REACH || !Number.isFinite(x.dist))
      .sort((a, b) => a.dist - b.dist || a.d.burgId - b.d.burgId)[0]?.d;
    if (!donor) continue;
    left.set(donor.burgId, (left.get(donor.burgId) || 0) - 1);
    if (faction) purse.set(o.factionId, (purse.get(o.factionId) || 0) - RECRUIT_BOUNTY);
    out.push({ fromBurgId: donor.burgId, toBurgId: o.burgId, trade: o.trade, people: 12, bounty: RECRUIT_BOUNTY, paidByFaction: faction });
  }
  return out;
}

/** Workers a town can send away to another town's farms: its labourers and drifters beyond one each. */
export function spareForRecruits(workforce: Map<string, { records: number }>): number {
  let n = 0;
  for (const t of SPARE_TRADES) n += Math.max(0, Math.floor(workforce.get(t)?.records || 0) - KEEP_IN_TRADE);
  return n;
}
