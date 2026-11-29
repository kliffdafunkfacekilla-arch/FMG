/**
 * Aether-tech arms are forged from rarer materials (docs/ECONOMY_AND_LAND_DESIGN.md §10.4). Pure.
 *
 * Knowledge teaches a faction how to make better arms (rules.ts: charm-shot at level 3, resonant arms at 6,
 * core arms at 10); a town's garrison carries them only while the town holds what they are made of. Charm-shot is
 * Dusted-Ink charms and amber; resonant blades and plates are tuned in silver, copper and bronze; core arms run on
 * an ember heart of aether, dragonstone, gems or gold. A garrison wears its arms down and the town spends a little
 * of their material every day to keep them. A town without it fights with the best arms it can still keep, and a
 * faction that knows core arms but holds no aether must trade, conquer or raid for it.
 */
import type { TechTier } from "./rules.js";

/** What each tier of arms is made of (any of them will do). */
export const ARMS_MATERIALS: Record<1 | 2 | 3, string[]> = {
  1: ["ink", "amber"],
  2: ["silver", "copper", "bronze"],
  3: ["aether_clear", "dragonstone", "gemstones", "gold"],
};

/** Battle strength the arms of each tier give (cumulative: tier III includes the edge of I and II). */
export const ARMS_EDGE: Record<TechTier, number> = { 0: 0, 1: 0.03, 2: 0.07, 3: 0.12 };

/** Material a worker's worth of soldiers (12) spends a day keeping its arms. */
export const ARMS_UPKEEP_PER_WORKER = 0.1;
/** Days of upkeep a town must hold before its garrison carries arms of that tier. */
export const ARMS_STOCK_DAYS = 5;

const SOLDIERS_PER_WORKER = 12;

function held(inventory: Record<string, number>, keys: string[]): number {
  return keys.reduce((s, k) => s + Math.max(0, Number(inventory[k]) || 0), 0);
}

/** Material a garrison of this many soldiers spends a day on arms of a tier. */
export function armsUpkeep(soldiers: number): number {
  return (Math.max(0, soldiers) / SOLDIERS_PER_WORKER) * ARMS_UPKEEP_PER_WORKER;
}

/**
 * The best arms a town's garrison carries: the highest tier its faction knows whose material the town holds,
 * ARMS_STOCK_DAYS of upkeep of it (and at least one unit).
 */
export function armedTier(known: TechTier, inventory: Record<string, number>, soldiers: number): TechTier {
  const need = Math.max(1, armsUpkeep(soldiers) * ARMS_STOCK_DAYS);
  for (let t = known; t >= 1; t--) {
    if (held(inventory, ARMS_MATERIALS[t as 1 | 2 | 3]) >= need) return t as TechTier;
  }
  return 0;
}

/**
 * One day's upkeep of a garrison's arms, taken from the town's stores (the most plentiful material first).
 * Returns the tier it is armed at and what it spent.
 */
export function keepArms(known: TechTier, inventory: Record<string, number>, soldiers: number): { tier: TechTier; spent: Record<string, number> } {
  const tier = armedTier(known, inventory, soldiers);
  const spent: Record<string, number> = {};
  if (tier === 0 || soldiers <= 0) return { tier, spent };
  let left = armsUpkeep(soldiers);
  const keys = ARMS_MATERIALS[tier as 1 | 2 | 3].slice().sort((a, b) => (Number(inventory[b]) || 0) - (Number(inventory[a]) || 0) || a.localeCompare(b));
  for (const k of keys) {
    if (left <= 0) break;
    const use = Math.min(left, Math.max(0, Number(inventory[k]) || 0));
    if (use <= 0) continue;
    inventory[k] = (Number(inventory[k]) || 0) - use;
    spent[k] = use;
    left -= use;
  }
  return { tier, spent };
}
