/**
 * Homes and beggars (docs/ECONOMY_AND_LAND_DESIGN.md §3, §11).
 *
 * Every 12 people are one worker, and every worker needs a home. A farm is the home of the workers who
 * run it. Workers without a home are beggars: they do no job, and they add crime and unrest. They take
 * the first home that opens up. A town short of homes builds them from its A (wood), B (stone) and
 * C (metal) materials.
 *
 * Homes are stored as `sim_infrastructure` rows of type HUT, HOUSE and TENEMENT; the level is the number
 * of homes of that kind. Pure: no database access.
 */
import { GOOD_ROLE_BY_ID } from "../../economy/goodCatalog.js";

/** People in one worker. Fixed everywhere (design §3.1). */
export const WORKER_SIZE = 12;

export type HomeType = "HUT" | "HOUSE" | "TENEMENT";
/** Workers each kind of home holds, and its cost in A/B/C materials. */
export const HOMES: Record<HomeType, { workers: number; a: number; b: number; c: number }> = {
  HUT: { workers: 1, a: 6, b: 2, c: 0 },
  HOUSE: { workers: 2, a: 10, b: 8, c: 1 },
  TENEMENT: { workers: 4, a: 12, b: 24, c: 4 },
};
export const HOME_TYPES: HomeType[] = ["HUT", "HOUSE", "TENEMENT"];

/** Material classes: A is wood or the like (under the sea, coral from the reefs; macro/aquatic), B stone or the like, C metals and gems. */
export const MATERIAL_A = ["wood", "mahogany", "stone_root_timber", "coral", "reeds", "ropes"];
export const MATERIAL_B = ["stone", "clay", "marble", "ceramics", "bone", "glass"];
export const MATERIAL_C = ["iron", "copper", "tin", "bronze", "silver", "gold", "sheet_metal", "tar", "leather", "hide"];

/** Farm workers housed per level of FARM infrastructure (one level covers ten farm workers' fields). */
export const FARM_WORKERS_PER_LEVEL = 10;

/** Professions that work FARM infrastructure, and so live on their farms. */
export const FARM_PROFESSIONS = new Set(
  Object.values(GOOD_ROLE_BY_ID)
    .filter((r) => r.infraType === "FARM")
    .map((r) => r.profession)
);

/** Damage to the town's cell for each hut raised by hand from its own land (roughing it). */
export const ROUGH_HUT_ECO_DAMAGE = 2;

/** Spare homes a town keeps ahead of need, as a share of its workers, before it stops building. */
export const SPARE_HOMES_SHARE = 0.03;

/** Homes a town aims for: its workers plus the spare share (whole homes only, so a hamlet keeps none). */
function withSpare(workers: number): number {
  return workers + Math.floor(workers * SPARE_HOMES_SHARE);
}

/** Home places (in workers) a town is short of what it aims for (its workers plus the spare share). */
export function homeShortfall(h: { workers: number; capacity: number }): number {
  return Math.max(0, withSpare(h.workers) - h.capacity);
}

export interface HousingState {
  /** Workers in the town: every 12 people, rounded up. */
  workers: number;
  /** Workers with a home (in a home or on their farm). */
  housed: number;
  /** Workers without a home. */
  beggars: number;
  /** beggars / workers. */
  beggarShare: number;
  /** Home capacity in workers, farms included. */
  capacity: number;
}

export function workersIn(totalPop: number): number {
  return Math.ceil(Math.max(0, totalPop) / WORKER_SIZE);
}

/** Workers the town's farms house: the farm workers who have a farm to work. */
export function farmHoused(
  profMap: Map<string, { records: number; people: number }>,
  farmLevel: number
): number {
  let farmWorkers = 0;
  for (const [prof, c] of profMap) if (FARM_PROFESSIONS.has(prof)) farmWorkers += c.records;
  return Math.min(farmWorkers, Math.max(0, farmLevel) * FARM_WORKERS_PER_LEVEL);
}

export function homeCapacity(infra: Map<string, number>): number {
  let cap = 0;
  for (const t of HOME_TYPES) cap += (infra.get(t) || 0) * HOMES[t].workers;
  return cap;
}

export function hasAnyHomes(infra: Map<string, number>): boolean {
  return HOME_TYPES.some((t) => infra.has(t));
}

export function assessHousing(opts: {
  totalPop: number;
  infra: Map<string, number>;
  profMap: Map<string, { records: number; people: number }>;
}): HousingState {
  const workers = workersIn(opts.totalPop);
  const capacity = homeCapacity(opts.infra) + farmHoused(opts.profMap, opts.infra.get("FARM") || 0);
  const housed = Math.min(workers, capacity);
  const beggars = workers - housed;
  return { workers, housed, beggars, beggarShare: workers > 0 ? beggars / workers : 0, capacity };
}

/**
 * Homes for a town that has none yet (an existing town when this rule arrives, or a new settlement): its
 * settlers bring their shelter, so it starts with room for its workers plus the usual spare. The kind
 * follows the town's size.
 */
export function startingHomes(opts: {
  totalPop: number;
  urbanTier: number;
  profMap: Map<string, { records: number; people: number }>;
  farmLevel: number;
}): { type: HomeType; count: number } {
  const workers = workersIn(opts.totalPop);
  const need = Math.max(0, workers - farmHoused(opts.profMap, opts.farmLevel));
  const target = withSpare(need);
  const type: HomeType = opts.urbanTier >= 3 ? "TENEMENT" : opts.urbanTier === 2 ? "HOUSE" : "HUT";
  return { type, count: Math.max(1, Math.ceil(target / HOMES[type].workers)) };
}

/** Beggars' daily push on crime and unrest. A few beggars are absorbed; many unsettle the town. */
export function beggarPressure(beggarShare: number): { crimeDelta: number; unrestDelta: number } {
  const crimeDelta = beggarShare >= 0.25 ? 2 : beggarShare >= 0.05 ? 1 : 0;
  const unrestDelta = beggarShare >= 0.4 ? 2 : beggarShare >= 0.15 ? 1 : 0;
  return { crimeDelta, unrestDelta };
}

/** The workforce that actually works: beggars hold no job, so each trade loses its share of them. */
export function employedWorkforce(
  profMap: Map<string, { records: number; people: number }>,
  housedShare: number
): Map<string, { records: number; people: number }> {
  if (housedShare >= 1) return profMap;
  const out = new Map<string, { records: number; people: number }>();
  for (const [prof, c] of profMap) {
    out.set(prof, {
      records: Math.round(c.records * housedShare),
      people: Math.round(c.people * housedShare),
    });
  }
  return out;
}

function takeFrom(inventory: Record<string, number>, keys: string[], amount: number): boolean {
  if (amount <= 0) return true;
  const total = keys.reduce((s, k) => s + (inventory[k] || 0), 0);
  if (total < amount) return false;
  let left = amount;
  // Use the most plentiful material of the class first.
  for (const k of keys.slice().sort((x, y) => (inventory[y] || 0) - (inventory[x] || 0) || x.localeCompare(y))) {
    const used = Math.min(left, inventory[k] || 0);
    inventory[k] = (inventory[k] || 0) - used;
    left -= used;
    if (left <= 0) break;
  }
  return true;
}

function canAfford(inventory: Record<string, number>, t: HomeType): boolean {
  const sum = (keys: string[]) => keys.reduce((s, k) => s + (inventory[k] || 0), 0);
  const h = HOMES[t];
  return sum(MATERIAL_A) >= h.a && sum(MATERIAL_B) >= h.b && sum(MATERIAL_C) >= h.c;
}

/**
 * Builds homes while the town is short of them (beggars, or less than the spare share free), paying A/B/C
 * from its stores. It prefers the best home its size allows and falls back to cheaper ones. Builders limit
 * the pace: one home a day, plus one for every five builder workers.
 *
 * A town with no materials at all roughs it: its homeless raise one hut a day from the land around it
 * (`rough`), which wears on the cell. Small outposts ship their timber and stone to their parent town, and
 * without this their beggars could never be housed.
 */
export function planHomeBuilds(opts: {
  housing: HousingState;
  urbanTier: number;
  builders: number;
  inventory: Record<string, number>;
}): Map<HomeType, number> & { rough?: number } {
  const { housing, urbanTier, inventory } = opts;
  const built: Map<HomeType, number> & { rough?: number } = new Map<HomeType, number>();
  let shortfall = withSpare(housing.workers) - housing.capacity;
  if (shortfall <= 0) return built;
  let slots = 1 + Math.floor(Math.max(0, opts.builders) / 5);
  const order: HomeType[] =
    urbanTier >= 3 ? ["TENEMENT", "HOUSE", "HUT"] : urbanTier === 2 ? ["HOUSE", "HUT"] : ["HUT"];
  while (shortfall > 0 && slots > 0) {
    const t = order.find((x) => canAfford(inventory, x));
    if (!t) break;
    const h = HOMES[t];
    takeFrom(inventory, MATERIAL_A, h.a);
    takeFrom(inventory, MATERIAL_B, h.b);
    takeFrom(inventory, MATERIAL_C, h.c);
    built.set(t, (built.get(t) || 0) + 1);
    shortfall -= h.workers;
    slots--;
  }
  if (built.size === 0 && housing.beggars > 0) {
    built.set("HUT", 1);
    built.rough = 1;
  }
  return built;
}

/** Workers whose trade builds homes. */
export const BUILDER_PROFESSIONS = new Set(["Carpenter", "Stonemason", "Laborer"]);
