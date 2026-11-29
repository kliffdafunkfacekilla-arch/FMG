/**
 * Soldiers come from workers (docs/ECONOMY_AND_LAND_DESIGN.md §3, §11.5). Pure.
 *
 * A town trains its garrison from its own people, twelve at a time (one worker), and disbands them back
 * into the town when it holds far more than it needs. Soldiers in a town live in its barracks, or take homes
 * when it has too few. The town feeds them (rations, food.ts) and pays them. Soldiers levied into a
 * faction's regiments on campaign are fed and paid by the faction (factions/step.ts).
 */
import { WORKER_SIZE } from "./housing.js";
import { garrisonFor } from "../military/army.js";
import type { UnitKind } from "../knowledge/rules.js";

/** Soldiers one barracks houses (20 workers). */
export const SOLDIERS_PER_BARRACKS = 240;
/** Share of its people a town keeps under arms in peace, and while its faction is at war. */
export const PEACE_GARRISON_SHARE = 0.01;
export const WAR_GARRISON_SHARE = 0.03;
/**
 * Wealth a town pays each day per soldier it keeps (a garrison of 240 costs 2 a day). At 1/24 the pay drained
 * the coin towns buy grain with, and starvation rose sixfold in a famine year.
 */
export const PAY_PER_SOLDIER = 1 / 120;
/** Training one worker's worth of soldiers costs arms, or coin to buy them. */
export const TRAIN_ARMS = 6;
export const TRAIN_WEALTH = 20;
/** A town trains only with this many days of food in store, and keeps this much coin after buying arms. */
export const TRAIN_MIN_FOOD_DAYS = 10;
export const TRAIN_COIN_RESERVE = 60;

/** Soldiers in a garrison, whatever the unit names it uses. */
export function soldierCount(military: Record<string, number>): number {
  let n = 0;
  for (const v of Object.values(military)) n += Math.max(0, Number(v) || 0);
  return n;
}

/** The unit name a garrison keeps its foot soldiers under (towns differ: infantry, footmen, militia). */
export function footKey(military: Record<string, number>): string {
  for (const k of ["infantry", "footmen", "militia"]) if (k in military) return k;
  return "infantry";
}

/**
 * Soldiers a town keeps: one standing garrison (macro/military/army.ts) of eight workers, four watches of two, in
 * every village and larger town; none in hamlets and outposts. War does not change it: armies are raised by the
 * faction's orders, not by swelling the garrisons.
 */
export function garrisonTarget(opts: { people: number; urbanTier: number; atWar: boolean; isSatellite: boolean }): number {
  return garrisonFor(opts.urbanTier, opts.isSatellite);
}

export interface GarrisonDay {
  /** People who joined the garrison today (taken from the town), or left it (given back). */
  trained: number;
  disbanded: number;
  /** Arms and wealth the training used. */
  armsUsed: number;
  wealthUsed: number;
  /** Wealth paid to the garrison today. */
  pay: number;
}

/**
 * One day: train a worker's worth of soldiers if the town is short (and fed, and can arm them), or disband one
 * if it holds more than twice what it needs and is not at war. Then pay the garrison.
 */
export function garrisonDay(opts: {
  soldiers: number;
  target: number;
  atWar: boolean;
  people: number;
  food: number;
  arms: number;
  wealth: number;
  /** Rations the town eats a day; with it, training waits until the town is well fed. */
  dailyNeed?: number;
}): GarrisonDay {
  const out: GarrisonDay = { trained: 0, disbanded: 0, armsUsed: 0, wealthUsed: 0, pay: 0 };
  // Training waits for a well-fed town: in a famine the coin and the mouths are better spent on grain.
  const fed = opts.food > 0 && opts.food >= (opts.dailyNeed ?? 0) * TRAIN_MIN_FOOD_DAYS;
  if (opts.soldiers < opts.target && fed && opts.people > WORKER_SIZE * 4) {
    if (opts.arms >= TRAIN_ARMS) { out.trained = WORKER_SIZE; out.armsUsed = TRAIN_ARMS; }
    else if (opts.wealth >= TRAIN_WEALTH + TRAIN_COIN_RESERVE) { out.trained = WORKER_SIZE; out.wealthUsed = TRAIN_WEALTH; }
  } else if (opts.soldiers - opts.target >= WORKER_SIZE) {
    // Soldiers above the garrison go back to the town's people at once.
    out.disbanded = Math.floor((opts.soldiers - opts.target) / WORKER_SIZE) * WORKER_SIZE;
  }
  const kept = opts.soldiers + out.trained - out.disbanded;
  out.pay = Math.round(kept * PAY_PER_SOLDIER * 100) / 100;
  return out;
}

/** Worker-places of homes the garrison takes because the barracks are full. */
export function soldiersNeedingHomes(soldiers: number, barracks: number): number {
  return Math.max(0, Math.ceil((soldiers - barracks * SOLDIERS_PER_BARRACKS) / WORKER_SIZE));
}

/** Barracks a town has before this rule: enough for its garrison. */
export function startingBarracks(soldiers: number): number {
  return soldiers > 0 ? Math.ceil(soldiers / SOLDIERS_PER_BARRACKS) : 0;
}

/** Share of a garrison each unlocked kind aims for; the rest are foot soldiers. */
export const UNIT_SHARE: Record<UnitKind, number> = { ranged: 0.25, mounted: 0.15, mage: 0.05, airship: 0.05 };
/** The goods each kind lives on (health.ts eats them daily); a town trains a kind only with them in store. */
export const UNIT_SUPPLY: Record<UnitKind, string[]> = {
  ranged: ["arms", "wood", "leather", "ropes"],
  mounted: ["horses", "camels", "tack", "leather"],
  mage: ["aether_clear", "incense", "wine", "candles"],
  airship: ["aether_skiffs", "sails", "ropes", "tar", "dragonstone"],
};
/** The names towns already give each kind (the map's garrisons have archers and cavalry); the first is used when a town has none. */
export const UNIT_NAMES: Record<UnitKind, string[]> = {
  ranged: ["ranged", "archers"],
  mounted: ["mounted", "cavalry"],
  mage: ["mage"],
  airship: ["airship"],
};
/** Days of supplies a town must hold for the kind (soldiers of it after training) before it trains them. */
export const UNIT_SUPPLY_DAYS = 5;

/**
 * What a new worker of soldiers trains as: the unlocked kind (macro/knowledge) furthest below its share of the
 * garrison, if the town holds its supplies (mages need a school, airships a city); otherwise foot soldiers.
 */
export function trainedKind(opts: {
  military: Record<string, number>;
  units: UnitKind[];
  inventory: Record<string, number>;
  urbanTier: number;
  hasSchool: boolean;
}): string {
  const total = soldierCount(opts.military) + WORKER_SIZE;
  let best: string | null = null;
  let bestGap = WORKER_SIZE - 1e-9;
  for (const u of opts.units) {
    if (u === "mage" && !opts.hasSchool) continue;
    if (u === "airship" && opts.urbanTier < 4) continue;
    const names = UNIT_NAMES[u];
    const have = names.reduce((s, k) => s + Math.max(0, Number(opts.military[k]) || 0), 0);
    const gap = total * UNIT_SHARE[u] - have;
    if (gap < bestGap) continue;
    const supply = UNIT_SUPPLY[u].reduce((s, k) => s + Math.max(0, Number(opts.inventory[k]) || 0), 0);
    if (supply < (have + WORKER_SIZE) * UNIT_SUPPLY_DAYS) continue;
    best = names.find((k) => k in opts.military) ?? names[0]!;
    bestGap = gap;
  }
  return best ?? footKey(opts.military);
}

/** The unit a town disbands from in peace: its largest. */
export function disbandKind(military: Record<string, number>): string {
  let key = footKey(military);
  let most = Number(military[key]) || 0;
  for (const [k, v] of Object.entries(military)) if ((Number(v) || 0) > most) { key = k; most = Number(v) || 0; }
  return key;
}
