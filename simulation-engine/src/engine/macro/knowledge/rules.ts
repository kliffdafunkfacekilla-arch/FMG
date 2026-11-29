/**
 * Faction knowledge (docs/ECONOMY_AND_LAND_DESIGN.md §10). Pure.
 *
 * A faction earns knowledge points from what it lives through: growing, its towns reaching new tiers, battles,
 * sieges and wars, surviving disasters, its schools, trade with wiser neighbours, conquest and theft. Points are
 * never lost. The points reached set a knowledge level from 1 to 10, grouped in the canon's aether-tech tiers
 * (I Charms, II Instruments, III Cores; world/Canon/10). Each level grants a small boon: better-drilled soldiers,
 * better tools, sturdier stores, unlocked unit types. Every faction also has a signature boon of its own,
 * drawn from its people's life and struggles, granted at level 3 and growing at 6 and 9.
 */

import { ARMS_EDGE } from "./arms.js";
import { scaled } from "../../canon/scale.js";

/** Points needed for each level (index = level). Level 10 needs 850. */
export const LEVEL_POINTS = [0, 10, 30, 60, 100, 160, 240, 340, 470, 630, 850] as const;
export const MAX_LEVEL = 10;

export function knowledgeLevel(points: number): number {
  let lvl = 0;
  for (let i = 1; i <= MAX_LEVEL; i++) if (points >= LEVEL_POINTS[i]!) lvl = i;
  return lvl;
}

export type TechTier = 0 | 1 | 2 | 3;
export const TIER_NAMES = ["Mundane", "Charms", "Instruments", "Cores"] as const;

/** 1–3 Charms (I), 4–6 Instruments (II), 7–10 Cores (III). */
export function techTier(level: number): TechTier {
  if (level >= 7) return 3;
  if (level >= 4) return 2;
  if (level >= 1) return 1;
  return 0;
}

// ─── Boons ────────────────────────────────────────────────────────────────────────────────────────────────

export type UnitKind = "ranged" | "mounted" | "mage" | "airship";

/** Everything a faction's knowledge does, as small shares added to 1 (or whole steps). */
export interface Boons {
  /** Battle strength (+share). */
  combat: number;
  /** Fewer of its soldiers lost in battle (share cut from the casualty rate). */
  casualties: number;
  /** Hand gathering yield (better tools). */
  tools: number;
  /** Yield of workers in a building: farms, camps, mines, workshops. */
  works: number;
  /** Days of food the granaries hold. */
  stores: number;
  /** Beggars a church's charity reaches. */
  charity: number;
  /** Coin from markets. */
  market: number;
  /** Extra builders' work a day on each project. */
  builders: number;
  /** Knowledge earned from disasters survived, trade, theft and schools (+share). */
  disasterLore: number;
  tradeLore: number;
  theftLore: number;
  schoolLore: number;
  /** Aether-tech arms the faction's soldiers carry (0 crude … 3 core arms). */
  armsTier: TechTier;
  /** Unit kinds its towns can train beside foot soldiers. */
  units: UnitKind[];
}

export function emptyBoons(): Boons {
  return {
    combat: 0, casualties: 0, tools: 0, works: 0, stores: 0, charity: 0, market: 0, builders: 0,
    disasterLore: 0, tradeLore: 0, theftLore: 0, schoolLore: 0, armsTier: 0, units: [],
  };
}

type NumericBoon = Exclude<keyof Boons, "armsTier" | "units">;

export interface LevelBoon {
  level: number;
  name: string;
  text: string;
  add?: Partial<Record<NumericBoon, number>>;
  armsTier?: TechTier;
  unit?: UnitKind;
}

/** The common ladder every faction climbs. */
export const LEVEL_BOONS: LevelBoon[] = [
  { level: 1, name: "Drilled Levies", text: "soldiers drilled in formation fight a little better", add: { combat: 0.03 } },
  { level: 2, name: "Fletchers' Craft", text: "towns can train archers and slingers", unit: "ranged" },
  { level: 3, name: "Charm-shot", text: "smiths learn Dusted-Ink charms and charm-shot, forged from ink or amber (arms of tier I)", armsTier: 1 },
  { level: 4, name: "Jitter-rig Stores", text: "jitter-rigs warn of spoilage; granaries hold more", add: { stores: 0.15 }, unit: "mounted" },
  { level: 5, name: "Tuned Tools", text: "instrument-tuned tools; gatherers and workshops yield more, and towns with schools can train battle-mages", add: { tools: 0.05, works: 0.05 }, unit: "mage" },
  { level: 6, name: "Resonant Arms", text: "blades and plates tuned to the primes in silver, copper or bronze (arms of tier II)", armsTier: 2 },
  { level: 7, name: "Forge-cores", text: "ember-hearted forge-cores; workshops yield more and builders work faster", add: { works: 0.05, builders: 1 } },
  { level: 8, name: "Lamp-grids and Skiffs", text: "lamp-grids light night markets; cities can build airships", add: { market: 0.1 }, unit: "airship" },
  { level: 9, name: "Core Tools", text: "core-driven rigs for mine, field and net", add: { tools: 0.05 } },
  { level: 10, name: "Core Arms", text: "arms on an ember heart of aether, dragonstone, gems or gold, tended by Core-Masters (arms of tier III)", armsTier: 3 },
];

/** Signature boons: granted at level 3, doubled at 6, tripled at 9. */
export interface Signature {
  name: string;
  text: string;
  add: Partial<Record<NumericBoon, number>>;
  /** A unit kind this people can train earlier than the common ladder, from this level. */
  earlyUnit?: { unit: UnitKind; level: number };
}

export const SIGNATURE_LEVELS = [3, 6, 9] as const;

export const SIGNATURES: Record<number, Signature> = {
  29: { name: "Fulcrum Ledgers", text: "the Avian bank's ledgers fatten every market; aerowrights fly skiffs early", add: { market: 0.1 }, earlyUnit: { unit: "airship", level: 5 } },
  30: { name: "Amber-Grain Granaries", text: "the Heartland's granaries keep grain longer", add: { stores: 0.1 } },
  31: { name: "Ciphered Dossiers", text: "Flower Valley's perfumers carry secrets; its spies steal more", add: { theftLore: 0.5 } },
  32: { name: "Wind-Catcher Lofting", text: "the Sky-Baronies' lofters carry ideas with cargo", add: { tradeLore: 0.5 }, earlyUnit: { unit: "airship", level: 6 } },
  33: { name: "Riverine Craft", text: "River Folk nets and weirs yield more by hand", add: { tools: 0.04 } },
  34: { name: "Blast-Furnace Rolling", text: "Iron Caldera's furnaces drive every workshop harder", add: { works: 0.04 } },
  35: { name: "Marsh Endurance", text: "the Sump-Kin learn hard lessons from every plague and famine", add: { disasterLore: 0.5 } },
  36: { name: "Chitin Lamination", text: "the Hive raises its buildings with many hands", add: { builders: 1 } },
  37: { name: "Leyline Watch", text: "the Grey Wardens learn from every chaos they outlast", add: { disasterLore: 0.5 } },
  38: { name: "Hill Ambush", text: "the Guerrilla Clans strike where they are least expected", add: { combat: 0.03 } },
  39: { name: "Salt-Pan Preserving", text: "Vaneer salt keeps the stores from spoiling", add: { stores: 0.1 } },
  40: { name: "Compass Arbitrage", text: "the Gilded Compass makes coin from every market", add: { market: 0.1 } },
  41: { name: "Alms of the Tide", text: "the Coastal Theocracy's temples feed more of the poor", add: { charity: 0.2 } },
  42: { name: "Pearl Roads", text: "the Meridian Chain's caravans bring back learning with pearls", add: { tradeLore: 0.5 } },
  43: { name: "Heartwood Lore", text: "Sylvan foresters take more from the wood with less harm", add: { tools: 0.04 } },
  44: { name: "Chaos-Hardened", text: "the Reliance learns from every disaster it survives", add: { disasterLore: 0.5 } },
  45: { name: "Volcanic Seams", text: "Devil's Island's diggers work the seams harder", add: { works: 0.04 } },
  46: { name: "Harmonic Schools", text: "the Prism-Scale's crystal academies teach faster", add: { schoolLore: 0.5 } },
  47: { name: "Induction Wire", text: "Opal-Wallow's wire-spoolers speed every workshop", add: { works: 0.04 } },
  48: { name: "Scute Shells", text: "the Scute Confederacy's soldiers turn blows on their shells", add: { casualties: 0.1 } },
  49: { name: "Ancestor-Tree Paths", text: "the Canopy Clans gather from the forest with ease", add: { tools: 0.04 } },
  50: { name: "Canyon Arsenals", text: "the Fuvuiku Legions march with the best arms of the canyon forges", add: { combat: 0.03 } },
  51: { name: "Pelagic Hunters", text: "Port Sunder's whalers and netters yield more", add: { tools: 0.04 } },
  52: { name: "Barrow Trackers", text: "the Eastern Hounds track rivals' secrets to their source", add: { theftLore: 0.5 } },
  53: { name: "Desert Riders", text: "the Dust-Husk ride from the first; their riders strike hard", add: { combat: 0.02 }, earlyUnit: { unit: "mounted", level: 1 } },
  54: { name: "Bear Cavalry", text: "the Ursine Hegemony's heavy riders break lines", add: { combat: 0.03 }, earlyUnit: { unit: "mounted", level: 2 } },
};

/** How many times a signature has been granted at this level (0 before level 3, then 1, 2, 3). */
export function signatureStacks(level: number): number {
  return SIGNATURE_LEVELS.filter((l) => level >= l).length;
}

/** The boons a faction has at this level. */
export function boonsFor(level: number, factionId: number): Boons {
  const b = emptyBoons();
  const units = new Set<UnitKind>();
  for (const lb of LEVEL_BOONS) {
    if (lb.level > level) continue;
    for (const [k, v] of Object.entries(lb.add || {})) b[k as NumericBoon] += v || 0;
    if (lb.armsTier !== undefined) b.armsTier = Math.max(b.armsTier, lb.armsTier) as TechTier;
    if (lb.unit) units.add(lb.unit);
  }
  const sig = SIGNATURES[factionId];
  if (sig) {
    const n = signatureStacks(level);
    for (const [k, v] of Object.entries(sig.add)) b[k as NumericBoon] += (v || 0) * n;
    if (sig.earlyUnit && level >= sig.earlyUnit.level) units.add(sig.earlyUnit.unit);
  }
  b.units = (["ranged", "mounted", "mage", "airship"] as UnitKind[]).filter((u) => units.has(u));
  for (const k of Object.keys(b) as Array<keyof Boons>) {
    const v = b[k];
    if (typeof v === "number") (b as any)[k] = Math.round(v * 1000) / 1000;
  }
  return b;
}

/**
 * The battle multiplier a faction's boons give: drill and its signature, plus the edge of the arms its soldiers
 * carry. Knowledge sets the best arms a faction can make; `armed` is the tier a town's garrison actually holds the
 * materials for (arms.ts). Without it, the faction's best.
 */
export function combatPower(b: Boons, armed: TechTier = b.armsTier): number {
  const tier = Math.max(0, Math.min(b.armsTier, armed)) as TechTier;
  return 1 + b.combat + ARMS_EDGE[tier];
}

// ─── Earning knowledge ─────────────────────────────────────────────────────────────────────────────────────

/** Faction people a faction must first reach, each worth GROWTH_POINTS. */
export const GROWTH_THRESHOLDS = [5_000, 10_000, 25_000, 50_000, 100_000, 200_000, 400_000, 800_000].map(scaled);
export const GROWTH_POINTS = 5;
/** A town held by the faction first reaching village (2), town (3) or city (4). */
export const TIER_POINTS: Record<number, number> = { 2: 1, 3: 3, 4: 6 };
/** Battles, in the faction step. */
export const BATTLE_WIN_POINTS = 2;
export const BATTLE_LOSS_POINTS = 1;
export const SIEGE_POINTS = 4;
/** Conquering a town of a wiser faction: a share of the gap, capped. */
export const CONQUEST_SHARE = 0.1;
export const CONQUEST_CAP = 25;
/** A war that ends with the faction still standing. */
export const WAR_SURVIVED_POINTS = 8;
/** Every 12 days: per town that lived through a disaster, per school; each capped. */
export const DISASTER_POINTS = 0.25;
export const DISASTER_CAP = 1.5;
export const SCHOOL_POINTS = 0.1;
export const SCHOOL_CAP = 1;
/** Trade with a wiser faction (3+ deliveries in the 12 days): a share of the gap, capped per partner and in all. */
export const TRADE_MIN_DELIVERIES = 3;
export const TRADE_SHARE = 0.02;
export const TRADE_PARTNER_CAP = 0.5;
export const TRADE_CAP = 1;
/** Theft from a wiser rival at war or cold war: a chance every 12 days, a share of the gap, capped. */
export const THEFT_CHANCE = 0.15;
export const THEFT_SHARE = 0.05;
export const THEFT_CAP = 10;
/** Days between knowledge reckonings. */
export const KNOWLEDGE_INTERVAL_DAYS = 12;

/**
 * Steady sources (disasters, schools, trade, theft) slow as a faction climbs: the higher it stands, the less
 * each lesson teaches it. Milestones (growth, tiers, battles, wars) are worth the same at every level.
 */
export function steadyFactor(level: number): number {
  return 1 / (1 + 0.25 * level);
}

/** What a faction remembers having earned, so a milestone pays only once. */
export interface KnowledgeLog {
  /** Index into GROWTH_THRESHOLDS of the highest population reached (-1 none). */
  peak: number;
  /** Highest tier each town reached while the faction held it. */
  tiers: Record<string, number>;
  /** Wars ("a:b", a < b) the faction was in at the last reckoning. */
  wars: string[];
  /** After the first reckoning, towns the faction gains (by conquest or founding) start at their tier then. */
  seeded: boolean;
}

export function parseLog(raw: unknown): KnowledgeLog {
  let o: any = raw;
  if (typeof raw === "string") {
    try { o = JSON.parse(raw); } catch { o = {}; }
  }
  o = o && typeof o === "object" ? o : {};
  return {
    peak: Number.isFinite(Number(o.peak)) ? Number(o.peak) : -1,
    tiers: o.tiers && typeof o.tiers === "object" ? { ...o.tiers } : {},
    wars: Array.isArray(o.wars) ? o.wars.map(String) : [],
    seeded: o.seeded === true,
  };
}

export function growthPeak(people: number): number {
  let idx = -1;
  for (let i = 0; i < GROWTH_THRESHOLDS.length; i++) if (people >= GROWTH_THRESHOLDS[i]!) idx = i;
  return idx;
}

/** Points for a town first reaching `tier`, having reached `before` (cumulative: hamlet to city is 1+3+6). */
export function tierPoints(before: number, tier: number): number {
  let p = 0;
  for (let t = Math.max(2, before + 1); t <= tier; t++) p += TIER_POINTS[t] || 0;
  return p;
}

/** Points for conquering a town of a faction with `theirs` points, when the conqueror has `mine`. */
export function conquestPoints(mine: number, theirs: number): number {
  return Math.min(CONQUEST_CAP, Math.max(0, (theirs - mine) * CONQUEST_SHARE));
}
