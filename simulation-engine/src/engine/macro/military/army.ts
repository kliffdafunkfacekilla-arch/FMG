/**
 * Garrisons and armies (docs/ECONOMY_AND_LAND_DESIGN.md §11.5). Pure.
 *
 * Every village and larger town keeps one standing garrison of GARRISON_SIZE soldiers: eight workers, four watches
 * of two. Beyond that, soldiers are raised only when a faction's leaders order it. At war a faction wants an army of
 * WAR_ARMY_SHARE of its people; it orders companies (COMPANY_SIZE, eight workers) from its towns, the largest first,
 * a town raising one company for every PEOPLE_PER_ORDER of its people. A town raises the best unit it can: the
 * biggest towns the most advanced. Raising takes the unit's building, its goods, eight workers of the town's
 * people, and training days; then the company joins the faction's regiments, and the faction feeds and pays it.
 * In peace a faction keeps a standing army of PEACE_ARMY_SHARE and stands the rest down.
 *
 * Soldiers who stand down or desert become people again where they are: most go home or to the nearest town of
 * their faction, some flee to another people, some turn bandit. Only death takes them out of the count.
 */
import type { UnitKind } from "../knowledge/rules.js";
import { scaled } from "../../canon/scale.js";

export const GARRISON_SIZE = 96;
export const COMPANY_SIZE = 96;
/** A town keeps a garrison from this urban tier (village). */
export const GARRISON_MIN_TIER = 2;
/** People a town needs for each company it is ordered to raise at once. */
export const PEOPLE_PER_ORDER = scaled(5000);
export const WAR_ARMY_SHARE = 0.03;
export const PEACE_ARMY_SHARE = 0.01;
/** Days between a faction's reviews of its army. */
export const ARMY_REVIEW_DAYS = 12;

export type CompanyKind = "infantry" | UnitKind;

export interface CompanySpec {
  kind: CompanyKind;
  /** The regiment name the company is listed under. */
  unitType: string;
  /** The building the town must have to raise it (sim_infrastructure type). */
  building: string;
  minTier: number;
  /** Goods spent raising it (any one key of a group will do, summed). */
  goods: Array<{ keys: string[]; amount: number }>;
  trainDays: number;
}

/**
 * Arms for a company may be finished arms, or the iron, bronze or copper the town's smiths forge them from on the spot.
 * From the least to the most advanced. Knowledge (macro/knowledge) unlocks all but foot companies. */
export const COMPANIES: CompanySpec[] = [
  { kind: "infantry", unitType: "infantry", building: "BARRACKS", minTier: 1, goods: [{ keys: ["arms", "iron", "bronze", "copper"], amount: 8 }], trainDays: 12 },
  { kind: "ranged", unitType: "ranged", building: "RANGE", minTier: 2, goods: [{ keys: ["arms", "iron", "bronze", "copper"], amount: 4 }, { keys: ["wood", "ropes"], amount: 20 }], trainDays: 18 },
  { kind: "mounted", unitType: "mounted", building: "STABLES", minTier: 3, goods: [{ keys: ["horses", "camels"], amount: 24 }, { keys: ["tack", "leather"], amount: 8 }, { keys: ["arms", "iron", "bronze", "copper"], amount: 6 }], trainDays: 24 },
  { kind: "mage", unitType: "mage", building: "MAGE_TOWER", minTier: 3, goods: [{ keys: ["aether_clear", "incense", "candles"], amount: 16 }], trainDays: 36 },
  { kind: "airship", unitType: "airship", building: "SKY_DOCK", minTier: 4, goods: [{ keys: ["sails"], amount: 20 }, { keys: ["ropes", "tar"], amount: 20 }, { keys: ["wood", "coral"], amount: 40 }], trainDays: 48 },
];
export const COMPANY_BY_KIND = new Map(COMPANIES.map((c) => [c.kind, c]));

/** The garrison a town keeps. */
export function garrisonFor(urbanTier: number, isSatellite: boolean): number {
  return !isSatellite && urbanTier >= GARRISON_MIN_TIER ? GARRISON_SIZE : 0;
}

/** Companies a town may raise, the most advanced first: its tier allows them, its faction knows them, mages need a school. */
export function eligibleCompanies(opts: { urbanTier: number; known: UnitKind[]; hasSchool: boolean }): CompanySpec[] {
  return COMPANIES.filter(
    (c) =>
      (c.kind === "infantry" || opts.known.includes(c.kind as UnitKind)) &&
      opts.urbanTier >= c.minTier &&
      (c.kind !== "mage" || opts.hasSchool)
  ).reverse();
}

/** The most advanced company a town can raise. */
export function bestCompany(opts: { urbanTier: number; known: UnitKind[]; hasSchool: boolean }): CompanySpec {
  return eligibleCompanies(opts)[0] ?? COMPANIES[0]!;
}

/** Coin a town pays per set of arms it buys when it has neither arms nor the metal to forge them. */
export const ARMS_COIN = 3;
const ARMS_KEYS = new Set(["arms", "iron", "bronze", "copper"]);

/**
 * What raising a company costs this town from its stores, or null if it cannot: goods it holds, and arms it lacks
 * bought for coin. `coin` is the wealth it would spend.
 */
export function raiseCost(spec: CompanySpec, inventory: Record<string, number>, wealth: number): { coin: number } | null {
  let coin = 0;
  for (const g of spec.goods) {
    const held = g.keys.reduce((s, k) => s + Math.max(0, Number(inventory[k]) || 0), 0);
    if (held >= g.amount) continue;
    if (!g.keys.some((k) => ARMS_KEYS.has(k))) return null;
    coin += (g.amount - held) * ARMS_COIN;
  }
  return coin <= wealth ? { coin } : null;
}

/** How many companies a town can be raising at once. */
export function orderSlots(people: number, urbanTier: number, isSatellite: boolean): number {
  if (isSatellite || urbanTier < GARRISON_MIN_TIER) return 0;
  return Math.max(1, Math.floor(people / PEOPLE_PER_ORDER));
}

export interface ArmyTown {
  burgId: number;
  people: number;
  urbanTier: number;
  isSatellite: boolean;
  /** Raise orders it already has open. */
  openOrders: number;
}

/**
 * A faction's review of its army: at war it orders companies until its regiments and the companies in training
 * reach WAR_ARMY_SHARE of its people; in peace it stands down regiments above PEACE_ARMY_SHARE.
 * Returns the towns to order (one entry per company) and the soldiers to stand down.
 */
export function reviewArmy(opts: { atWar: boolean; people: number; army: number; towns: ArmyTown[] }): { orders: number[]; standDown: number } {
  const inTraining = opts.towns.reduce((s, t) => s + t.openOrders, 0) * COMPANY_SIZE;
  if (!opts.atWar) {
    const keep = Math.floor(opts.people * PEACE_ARMY_SHARE);
    const excess = opts.army - keep;
    // Stand down a tenth of the army at each review, whole workers at a time.
    const down = Math.floor(Math.min(Math.max(0, excess), Math.ceil(opts.army * 0.1)) / 12) * 12;
    return { orders: [], standDown: down };
  }
  let need = Math.floor(opts.people * WAR_ARMY_SHARE) - opts.army - inTraining;
  const orders: number[] = [];
  const towns = opts.towns.slice().sort((a, b) => b.people - a.people || a.burgId - b.burgId);
  const free = new Map(towns.map((t) => [t.burgId, orderSlots(t.people, t.urbanTier, t.isSatellite) - t.openOrders]));
  // Largest towns first, one company per town per round, until the army is ordered or no town has room.
  while (need >= COMPANY_SIZE / 2) {
    let placed = false;
    for (const t of towns) {
      if (need < COMPANY_SIZE / 2) break;
      if ((free.get(t.burgId) || 0) <= 0) continue;
      free.set(t.burgId, (free.get(t.burgId) || 0) - 1);
      orders.push(t.burgId);
      need -= COMPANY_SIZE;
      placed = true;
    }
    if (!placed) break;
  }
  return { orders, standDown: 0 };
}

/** Where soldiers who stand down or desert go, as shares (each person chooses for themselves). */
export const DISBAND_SHARES = { home: 0.75, abroad: 0.1, bandit: 0.15 } as const;

/**
 * Splits soldiers standing down (in whole workers of 12) between going home (the nearest town of their faction),
 * fleeing to another people (the nearest foreign town) and turning bandit.
 */
export function splitDisband(people: number, random: () => number): { home: number; abroad: number; bandit: number } {
  const out = { home: 0, abroad: 0, bandit: 0 };
  const workers = Math.floor(people / 12);
  for (let i = 0; i < workers; i++) {
    const r = random();
    if (r < DISBAND_SHARES.bandit) out.bandit += 12;
    else if (r < DISBAND_SHARES.bandit + DISBAND_SHARES.abroad) out.abroad += 12;
    else out.home += 12;
  }
  out.home += people - workers * 12;
  return out;
}
