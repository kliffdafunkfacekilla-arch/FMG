/**
 * Gathering by hand and with buildings (docs/ECONOMY_AND_LAND_DESIGN.md §4). Pure.
 *
 * A worker can gather without a building: harvesters take plants, hunters take prey, fishers take the sea's
 * fish, and quarrymen and miners scratch at the ground. Gathering by hand yields what the wild has to give (a
 * hunted-out region yields little) and wears on the stock it draws from. A building (farm, camp, quarry, mine)
 * doubles the yield, does not depend on the wild stock, and does a fifth of the damage. Each biome gives its own
 * wild goods to hand gatherers, and farms give products the wild cannot (milk, oil, wax).
 */

/** What a primary good is gathered from. */
export type Stock = "PLANTS" | "PREY" | "SEA" | "GROUND";

const PREY_GOODS = new Set(["game", "furs", "ivory"]);
const SEA_GOODS = new Set(["fish", "pearls", "blubber", "coral"]);
const GROUND_GOODS = new Set([
  "stone", "marble", "iron", "copper", "tin", "silver", "gold", "salt", "gemstones", "amber", "saltpeter", "clay", "white_sand",
]);

/** Plants for crops, orchards, timber and grazing herds; prey for hunting; the sea for fish; ground for stone and ore. */
export function stockFor(goodKey: string): Stock {
  if (PREY_GOODS.has(goodKey)) return "PREY";
  if (SEA_GOODS.has(goodKey)) return "SEA";
  if (GROUND_GOODS.has(goodKey)) return "GROUND";
  return "PLANTS";
}

/** Share of a building worker's damage to the land, compared with gathering by hand. */
export const BUILDING_DAMAGE_SHARE = 0.2;
/** Daily drain on a cell's plants or prey (0..100) for each worker gathering it by hand. */
export const HAND_DRAIN_PER_WORKER = 0.003;

/**
 * How much a hand gatherer brings in, from how much the wild holds (0..100): full yield at 50, a little more
 * where the wild is thick, and never below a fifth (there is always something to find).
 */
export function wildYieldFactor(stockLevel: number): number {
  return Math.max(0.2, Math.min(1.2, (Number.isFinite(stockLevel) ? stockLevel : 50) / 50));
}

/**
 * Wild goods each biome adds for hand gatherers (world/Ostraka_full.map biome ids), as a share of their yield.
 * Never timber or ore: those are a trade's own work (no woodcutters, no wood).
 */
export const BIOME_WILD_SHARE = 0.15;
export const BIOME_WILD_GOODS: Record<
  number,
  { harvest?: string; hunt?: string; secondaryHarvest?: string; secondaryHunt?: string }
> = {
  1: { harvest: "dates", hunt: "game", secondaryHunt: "bone" },                       // Hot desert
  2: { hunt: "furs", secondaryHunt: "bone" },                                          // Cold desert
  3: { harvest: "grain", hunt: "ivory", secondaryHunt: "hide" },                       // Savanna
  4: { harvest: "grain", hunt: "game", secondaryHarvest: "herbs", secondaryHunt: "hide" }, // Grassland
  5: { harvest: "spices", hunt: "game", secondaryHarvest: "herbs" },                   // Tropical seasonal forest
  6: { harvest: "honey", hunt: "game", secondaryHarvest: "herbs", secondaryHunt: "hide" }, // Temperate deciduous forest
  7: { harvest: "dyes", hunt: "game", secondaryHarvest: "herbs" },                     // Tropical rainforest
  8: { harvest: "honey", hunt: "furs", secondaryHarvest: "herbs", secondaryHunt: "hide" }, // Temperate rainforest
  9: { hunt: "furs", secondaryHarvest: "herbs", secondaryHunt: "bone" },               // Taiga
  10: { hunt: "furs", secondaryHunt: "hide" },                                         // Tundra
  11: { hunt: "furs", secondaryHunt: "bone" },                                         // Glacier
  12: { harvest: "hemp", hunt: "fish", secondaryHarvest: "reeds" },                    // Wetland
};

/** Products a farm gives that the wild cannot, as a share of the farm's output of the good. */
export const FARM_EXTRAS: Record<string, { good?: string; share: number; foodBonus?: number }> = {
  cattle: { share: 0, foodBonus: 0.4 },          // milk
  olives: { good: "oil", share: 0.2 },           // pressed oil
  honey: { good: "candles", share: 0.2 },        // beeswax
  horses: { good: "tack", share: 0.1 },          // broken-in riding horses come saddled
};

export interface WildStocks {
  /** The town's own cell. */
  plants: number;
  prey: number;
  /** The nearest water cell's fish (its prey), when the town has one; else the town's own prey. */
  seaPrey?: number | undefined;
}

export interface GatherResult {
  /** Units of the good itself. */
  yieldAmt: number;
  /** Extra goods: biome wild goods from hand gathering, and farm products. */
  extras: Array<{ good: string; amount: number }>;
  /** Extra food from the farm (milk), as a share of this good's food. */
  foodBonus: number;
  /** Drain on each stock (0..100 scale) and generic land damage (as before, toward eco health). */
  drain: { plants: number; prey: number; sea: number };
  landDamage: number;
}

/**
 * One good's gathering for the day: `covered` workers have a building, `uncovered` work by hand.
 * `perWorker` already holds season, climate, tier and work efficiency.
 */
export function gather(opts: {
  goodKey: string;
  covered: number;
  uncovered: number;
  perWorker: number;
  stocks: WildStocks;
  biome: number;
  isFarm: boolean;
  /** Knowledge boons (macro/knowledge): better tools by hand, better-run buildings. */
  toolBoost?: number;
  worksBoost?: number;
}): GatherResult {
  const { goodKey, covered, uncovered, perWorker, stocks } = opts;
  const stock = stockFor(goodKey);
  const level = stock === "PLANTS" ? stocks.plants : stock === "PREY" ? stocks.prey : stock === "SEA" ? (stocks.seaPrey ?? stocks.prey) : 50;
  const handFactor = stock === "GROUND" ? 1 : wildYieldFactor(level);
  const handYield = uncovered * perWorker * handFactor * (1 + (opts.toolBoost ?? 0));
  const buildingYield = covered * 2 * perWorker * (1 + (opts.worksBoost ?? 0));
  const yieldAmt = Math.floor(buildingYield + handYield);

  const extras: Array<{ good: string; amount: number }> = [];
  let foodBonus = 0;
  const wild = BIOME_WILD_GOODS[opts.biome];
  const wildGood = stock === "PREY" ? wild?.hunt : stock === "PLANTS" ? wild?.harvest : undefined;
  if (wildGood && wildGood !== goodKey && handYield > 0) {
    const amount = Math.floor(handYield * BIOME_WILD_SHARE);
    if (amount > 0) extras.push({ good: wildGood, amount });
  }
  const secondaryWild = stock === "PREY" ? wild?.secondaryHunt : stock === "PLANTS" ? wild?.secondaryHarvest : undefined;
  if (secondaryWild && secondaryWild !== goodKey && handYield > 0) {
    const secAmt = Math.floor(handYield * (BIOME_WILD_SHARE * 0.5));
    if (secAmt > 0) extras.push({ good: secondaryWild, amount: secAmt });
  }
  const extra = opts.isFarm ? FARM_EXTRAS[goodKey] : undefined;
  if (extra && buildingYield > 0) {
    if (extra.good) {
      const amount = Math.floor(buildingYield * extra.share);
      if (amount > 0) extras.push({ good: extra.good, amount });
    }
    if (extra.foodBonus) foodBonus = (buildingYield / Math.max(1, yieldAmt)) * extra.foodBonus;
  }

  const wear = uncovered + covered * BUILDING_DAMAGE_SHARE;
  const drainAmt = wear * HAND_DRAIN_PER_WORKER;
  const drain = {
    plants: stock === "PLANTS" ? drainAmt : 0,
    prey: stock === "PREY" ? drainAmt : 0,
    sea: stock === "SEA" ? drainAmt : 0,
  };
  return { yieldAmt, extras, foodBonus, drain, landDamage: wear };
}
