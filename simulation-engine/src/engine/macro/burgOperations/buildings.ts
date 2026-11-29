/**
 * What towns build, what it costs, how long it takes, and what civic buildings do
 * (docs/ECONOMY_AND_LAND_DESIGN.md §5, §11). Pure.
 *
 * Every building is a project: its A (wood), B (stone) and C (metal) are paid when it starts, and the town's
 * builders work off its worker-days. Civic buildings each serve a number of workers; a town's "coverage" of a
 * kind is how many of its workers they serve, capped at 1. A town's tier (hamlet, village, town, city) is
 * worked out from the civic buildings it has; the size a town must reach before it builds each one is what
 * makes tiers follow growth.
 */
import { MATERIAL_A, MATERIAL_B, MATERIAL_C } from "./housing.js";
import { scaled } from "../../canon/scale.js";

export type BuildingType =
  | "HUT" | "HOUSE" | "TENEMENT"
  | "FARM" | "CAMP" | "QUARRY" | "MINE"
  | "GRANARY" | "CHURCH" | "SCHOOL" | "THEATRE" | "MARKET"
  | "BARRACKS"
  // Where a town raises its faction's companies (macro/military/army.ts): archery range, stables, mage tower, sky-dock.
  | "RANGE" | "STABLES" | "MAGE_TOWER" | "SKY_DOCK";

export interface Recipe {
  a: number;
  b: number;
  c: number;
  /** Worker-days of building. */
  work: number;
}

/** Costs per building (proposed numbers, design §5.3 scaled to the sim's stores). */
export const RECIPES: Record<BuildingType, Recipe> = {
  HUT: { a: 6, b: 2, c: 0, work: 4 },
  HOUSE: { a: 10, b: 8, c: 1, work: 8 },
  TENEMENT: { a: 12, b: 24, c: 4, work: 16 },
  FARM: { a: 8, b: 2, c: 0, work: 10 },
  CAMP: { a: 8, b: 1, c: 0, work: 8 },
  QUARRY: { a: 6, b: 2, c: 1, work: 12 },
  MINE: { a: 8, b: 4, c: 2, work: 16 },
  GRANARY: { a: 30, b: 30, c: 0, work: 30 },
  CHURCH: { a: 20, b: 60, c: 10, work: 60 },
  SCHOOL: { a: 30, b: 30, c: 8, work: 40 },
  THEATRE: { a: 40, b: 40, c: 10, work: 50 },
  MARKET: { a: 30, b: 20, c: 4, work: 30 },
  BARRACKS: { a: 20, b: 30, c: 6, work: 30 },
  RANGE: { a: 20, b: 10, c: 2, work: 20 },
  STABLES: { a: 30, b: 20, c: 4, work: 30 },
  MAGE_TOWER: { a: 20, b: 60, c: 12, work: 60 },
  SKY_DOCK: { a: 80, b: 40, c: 20, work: 80 },
};

export type CivicType = "GRANARY" | "CHURCH" | "SCHOOL" | "THEATRE" | "MARKET";
export const CIVIC_TYPES: CivicType[] = ["GRANARY", "CHURCH", "SCHOOL", "THEATRE", "MARKET"];

/** Workers each civic building serves. */
export const SERVES: Record<CivicType, number> = { GRANARY: 200, CHURCH: 400, SCHOOL: 400, THEATRE: 600, MARKET: 500 };

/** Workers a town must have before it builds its first of each (granaries: any town). */
export const CIVIC_MIN_WORKERS: Record<CivicType, number> = { GRANARY: 0, CHURCH: scaled(200), SCHOOL: scaled(750), THEATRE: scaled(2000), MARKET: scaled(200) };

/**
 * Who works in each civic building, and how many workers each one needs: priests in churches, players in
 * theatres (labourers stand in where the town has no players), scribes in schools, merchants in markets.
 * An understaffed building does only its staffed share of good.
 */
export const STAFF: Partial<Record<CivicType, { per: number; trades: string[] }>> = {
  CHURCH: { per: 2, trades: ["Temple Priest", "Priest", "Temple Acolyte"] },
  THEATRE: { per: 3, trades: ["Player", "Minstrel", "Laborer", "Disenfranchised Laborer"] },
  SCHOOL: { per: 2, trades: ["Town Scribe"] },
  MARKET: { per: 2, trades: ["Merchant Factor", "Merchant Trader", "Caravan Drover"] },
};

/** Share of a kind's buildings the town can staff (1 when it has none to staff). */
export function staffing(infra: Map<string, number>, kind: CivicType, trades?: Map<string, { records: number }>): number {
  const st = STAFF[kind];
  const count = infra.get(kind) || 0;
  if (!st || count <= 0 || !trades) return 1;
  let have = 0;
  for (const t of st.trades) have += trades.get(t)?.records || 0;
  return Math.min(1, have / (count * st.per));
}

export function coverage(infra: Map<string, number>, kind: CivicType, workers: number): number {
  if (workers <= 0) return 1;
  return Math.min(1, ((infra.get(kind) || 0) * SERVES[kind]) / workers);
}

/** Tier from civic buildings: a church makes a village; with a granary and a school, a town; a theatre, a city. */
export function tierFromBuildings(infra: Map<string, number>): number {
  const has = (k: CivicType) => (infra.get(k) || 0) > 0;
  if (has("CHURCH") && has("GRANARY") && has("SCHOOL") && has("THEATRE")) return 4;
  if (has("CHURCH") && has("GRANARY") && has("SCHOOL")) return 3;
  if (has("CHURCH")) return 2;
  return 1;
}

/** Days of its own food a town's granaries hold: 40 in cellars and barns, up to 100 with granaries for all. */
export const BASE_STORE_DAYS = 40;
export const GRANARY_STORE_DAYS = 60;
export function storeDays(granaryCoverage: number): number {
  return BASE_STORE_DAYS + GRANARY_STORE_DAYS * Math.max(0, Math.min(1, granaryCoverage));
}

/** Civic effects for a day. */
export function civicEffects(infra: Map<string, number>, workers: number, unrest: number, trades?: Map<string, { records: number }>): {
  /** Daily unrest change from faith and entertainment. */
  unrestDelta: number;
  /** Share of beggars a church's charity keeps from crime and unrest. */
  charity: number;
  /** Production boost from schooling (multiplies work efficiency). */
  skill: number;
  granaryDays: number;
  /** Wealth a day from the town's markets and their merchants. */
  marketWealth: number;
} {
  const church = coverage(infra, "CHURCH", workers) * staffing(infra, "CHURCH", trades);
  const theatre = coverage(infra, "THEATRE", workers) * staffing(infra, "THEATRE", trades);
  const school = coverage(infra, "SCHOOL", workers) * staffing(infra, "SCHOOL", trades);
  const market = coverage(infra, "MARKET", workers) * staffing(infra, "MARKET", trades);
  let unrestDelta = 0;
  if (church >= 0.5 && unrest > 15) unrestDelta -= 1;
  if (theatre >= 0.5 && unrest > 25) unrestDelta -= 1;
  return {
    unrestDelta,
    charity: (infra.get("CHURCH") || 0) > 0 ? 0.75 * church : 0,
    skill: 1 + 0.05 * school,
    granaryDays: storeDays(coverage(infra, "GRANARY", workers)),
    marketWealth: (infra.get("MARKET") || 0) > 0 ? Math.min(15, workers * 0.02 * market) : 0,
  };
}

/**
 * Civic buildings a town has before this rule (or when newly founded): granaries for all its workers, and the
 * civic buildings its current tier implies, enough to serve everyone, so no town falls a tier on day one.
 */
export function startingCivic(tier: number, workers: number): Partial<Record<CivicType, number>> {
  const n = (k: CivicType) => Math.max(1, Math.ceil(workers / SERVES[k]));
  const out: Partial<Record<CivicType, number>> = { GRANARY: n("GRANARY") };
  if (tier >= 2) out.CHURCH = n("CHURCH");
  if (tier >= 3) out.SCHOOL = n("SCHOOL");
  if (tier >= 4) out.THEATRE = n("THEATRE");
  return out;
}

export interface Project {
  id: number;
  building: BuildingType;
  count: number;
  workRemaining: number;
}

/** Projects a town runs at once. */
export const MAX_PROJECTS = 3;
/** Homes one project builds at most (a street of huts, a block of houses). */
export const MAX_HOMES_PER_PROJECT = 10;

function sum(inv: Record<string, number>, keys: string[]): number {
  return keys.reduce((s, k) => s + (inv[k] || 0), 0);
}
/** Timber that stands in for each unit of missing stone (heavy timber framing, rammed earth). */
export const TIMBER_PER_STONE = 2;
/**
 * What a recipe costs this town: stone it lacks is paid in timber at TIMBER_PER_STONE; metal never has a stand-in.
 * Under the sea (macro/aquatic) there is no timber: sea-floor stone and coral stand in for it, one for one.
 */
function costFor(inv: Record<string, number>, r: Recipe, count: number, underwater = false): { a: number; b: number; c: number } {
  const wantB = r.b * count;
  const haveB = sum(inv, MATERIAL_B);
  const b = Math.min(wantB, haveB);
  let a = r.a * count + (wantB - b) * TIMBER_PER_STONE;
  let bx = 0;
  if (underwater) {
    const haveA = sum(inv, MATERIAL_A);
    if (a > haveA) {
      bx = Math.min(a - haveA, haveB - b);
      a -= bx;
    }
  }
  return { a, b: b + bx, c: r.c * count };
}
export function canAfford(inv: Record<string, number>, r: Recipe, count = 1, underwater = false): boolean {
  const cost = costFor(inv, r, count, underwater);
  return sum(inv, MATERIAL_A) >= cost.a && sum(inv, MATERIAL_C) >= cost.c;
}
function take(inv: Record<string, number>, keys: string[], amount: number) {
  let left = amount;
  for (const k of keys.slice().sort((x, y) => (inv[y] || 0) - (inv[x] || 0) || x.localeCompare(y))) {
    const used = Math.min(left, inv[k] || 0);
    inv[k] = (inv[k] || 0) - used;
    left -= used;
    if (left <= 0) break;
  }
}
export function pay(inv: Record<string, number>, r: Recipe, count = 1, underwater = false) {
  const cost = costFor(inv, r, count, underwater);
  take(inv, MATERIAL_A, cost.a);
  take(inv, MATERIAL_B, cost.b);
  take(inv, MATERIAL_C, cost.c);
}

export interface PlanInput {
  workers: number;
  urbanTier: number;
  infra: Map<string, number>;
  projects: Project[];
  inventory: Record<string, number>;
  /** Home places short of what the town aims for (housing.ts), in workers. */
  homeShortfall: number;
  /** Extraction buildings the town's hand gatherers call for (deficit in workers by type). */
  workNeeds: Map<string, number>;
  unrest: number;
  /** Soldiers' worker-places of homes the barracks cannot hold (soldiers.ts). */
  soldiersHomeless?: number;
  /** A town under the sea, which builds with stone in place of timber. */
  underwater?: boolean;
}

/**
 * Starts at most one new project a day, the most pressing the town can pay for: homes, then the farms, camps,
 * quarries and mines its gatherers lack, then granaries, a church, a school, a theatre.
 */
export function planProject(p: PlanInput): { building: BuildingType; count: number } | null {
  if (p.projects.length >= MAX_PROJECTS) return null;
  const running = new Map<string, number>();
  for (const pr of p.projects) running.set(pr.building, (running.get(pr.building) || 0) + pr.count);
  const homesBuilding = ["HUT", "HOUSE", "TENEMENT"].reduce((s, t) => s + (running.get(t) || 0) * (t === "HUT" ? 1 : t === "HOUSE" ? 2 : 4), 0);

  const tries: Array<{ building: BuildingType; count: number }> = [];
  if (p.homeShortfall - homesBuilding > 0) {
    const order: BuildingType[] = p.urbanTier >= 3 ? ["TENEMENT", "HOUSE", "HUT"] : p.urbanTier === 2 ? ["HOUSE", "HUT"] : ["HUT"];
    for (const t of order) {
      const per = t === "HUT" ? 1 : t === "HOUSE" ? 2 : 4;
      tries.push({ building: t, count: Math.min(MAX_HOMES_PER_PROJECT, Math.ceil((p.homeShortfall - homesBuilding) / per)) });
    }
  }
  for (const [type, deficit] of Array.from(p.workNeeds.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    // A town under the sea lives on its catch alone, so it builds its sea farm (a fishing camp) from 3 workers.
    const worth = p.underwater && type === "CAMP" ? 3 : 10;
    if (deficit >= worth && !running.has(type) && (type === "FARM" || type === "CAMP" || type === "QUARRY" || type === "MINE")) {
      tries.push({ building: type as BuildingType, count: 1 });
    }
  }
  if ((p.soldiersHomeless || 0) > 0 && !running.has("BARRACKS")) tries.push({ building: "BARRACKS", count: 1 });
  for (const k of CIVIC_TYPES) {
    if (running.has(k) || p.workers < CIVIC_MIN_WORKERS[k]) continue;
    if (coverage(p.infra, k, p.workers) < 1) tries.push({ building: k, count: 1 });
  }

  for (const t of tries) {
    const r = RECIPES[t.building];
    let count = t.count;
    while (count > 1 && !canAfford(p.inventory, r, count, !!p.underwater)) count = Math.max(1, Math.floor(count / 2));
    if (canAfford(p.inventory, r, count, !!p.underwater)) return { building: t.building, count };
  }
  return null;
}

/** Worker-days a town puts into building each day: one, plus every builder. */
export function buildCapacity(builders: number): number {
  return 1 + Math.max(0, builders);
}

/** Shares the day's building work across the town's projects, oldest first; returns the work left on each. */
export function progressProjects(projects: Project[], capacity: number): Array<{ project: Project; workRemaining: number; done: boolean }> {
  const out: Array<{ project: Project; workRemaining: number; done: boolean }> = [];
  let left = capacity;
  const sorted = projects.slice().sort((a, b) => a.id - b.id);
  const share = sorted.length > 0 ? capacity / sorted.length : 0;
  for (const pr of sorted) {
    const used = Math.min(pr.workRemaining, Math.max(share, 0), left);
    left -= used;
    out.push({ project: pr, workRemaining: pr.workRemaining - used, done: pr.workRemaining - used <= 1e-9 });
  }
  // Work freed by a finished project goes to the next one still open.
  for (const o of out) {
    if (left <= 0) break;
    if (o.done) continue;
    const extra = Math.min(o.workRemaining, left);
    o.workRemaining -= extra;
    left -= extra;
    o.done = o.workRemaining <= 1e-9;
  }
  return out;
}
