import type { CommodityCategory } from "../../economy/factionSpecialties.js";
import type { Delta } from "../../deltas/types.js";
import type { CohortKey } from "../../entities/population.js";
import type { RetireRequest } from "../../entities/citizens.js";

export const ADULT_TRADE_MAP: Record<string, string> = {
  "Forge Apprentice": "Blacksmith",
  "Weaver Youth": "Weaver",
  "Temple Ward": "Temple Acolyte",
  "Farm Hand": "Farmer",
  "Herbalist Gatherer": "Hedge Herbalist",
  "Scribe Runner": "Town Scribe",
  "Potter Apprentice": "Potter",
  "Dock Urchin": "Fisherman",
  "Stable Hand": "Caravan Drover",
  "Tinker Apprentice": "Clockmaker",
  "Kitchen Scullion": "Baker",
  "Fisher Boy": "Fisherman",
};

export const ADULT_PROFESSIONS = [
  "Blacksmith",
  "Weaver",
  "Miller",
  "Baker",
  "Carpenter",
  "Cobbler",
  "Stonemason",
  "Tanner",
  "Fisherman",
  "Farmer",
  "City Watchman",
  "Gate Sentry",
  "Town Scribe",
  "Hedge Herbalist",
  "Apothecary Apprentice",
  "Temple Acolyte",
  "Clockmaker",
  "Disenfranchised Laborer",
  "Merchant Trader",
  "Caravan Drover",
  "Potter",
  "Cooper",
  "Brewmaster",
  "Foundry Worker",
  "Armorer",
  "Bowyer",
  // Players and minstrels staff the theatres (buildings.ts).
  "Player",
];

export interface RecordLedger {
  unit: number;
  attunedShare: number;
}

export interface BurgGoodSnap {
  id: number;
  name: string;
  key: string;
  value: number;
  recipes: Array<Record<string, number>>;
}

export interface BurgActiveProjectSnap {
  id: number;
  burgId: number;
  projectType: string;
  targetTier: number;
  ticksRemaining: number;
}

export interface BurgOutlawSnap {
  id: number;
  manpower: number;
}

export interface BurgOpSnap {
  burgId: number;
  name: string;
  cellId: number;
  factionId: number;
  occupierFactionId: number | null;
  occupationTicks: number;
  resistanceStrength: number;
  /** HAMLET, FARMLAND, LOGGING, WATCHTOWER, or UNDERSEA for a town under the sea (macro/aquatic). */
  settlementType?: string | null;
  parentBurgId: number | null;
  upstreamBurgId: number | null;
  /** Map position (sim_burg_economy.x / y); used to send migrants to the nearest town with food. */
  x?: number;
  y?: number;
  food: number;
  wealth: number;
  health: number;
  unrest: number;
  crimeRate: number;
  urbanTier: number;
  /** Seats of government are never abandoned to chaos in one stroke. */
  isCapital?: boolean;
  biome: number | null;
  architectureType: string | null;
  popNull: number;
  popAttuned: number;
  recordUnit: number | null;
  popGrowthPool: number;
  popDeparturePool: number;
  speciesDemographics: string;
  militaryForces: unknown;
  resourceProfile: unknown;
  production: unknown;
  currentTemp: number;
  baseTemp: number;
  cellFlux: number;
  riverId: number;
  riverDischarge: number;
  /** The wild around the town (gathering.ts): its cell's plants, prey and biome, and the nearest sea cell's fish. */
  cellPlants?: number | undefined;
  cellPrey?: number | undefined;
  cellBiome?: number | undefined;
  seaCellId?: number | null | undefined;
  seaPrey?: number | undefined;
  cellEcoHealth: number;
  cellEcoMax: number;
  cellTags?: ReadonlySet<string> | readonly string[] | undefined;
  workforce: Record<string, { records: number; people: number }>;
  inventory: Record<string, number>;
}

export interface ArmyOrderSnap {
  id: number;
  factionId: number;
  burgId: number | null;
  cellId: number | null;
  orderKind: "RAISE" | "DISBAND";
  unitKind: string | null;
  people: number;
  status: string;
  daysLeft: number;
  createdTick: number;
  x?: number | undefined;
  y?: number | undefined;
}

export interface BurgOperationsSnapshot {
  tick: number;
  loreDate: string;
  currentSeason: string;
  burgs: BurgOpSnap[];
  goods: BurgGoodSnap[];
  chaosIntensityEntries: Array<[number, number]>;
  blockadedCellIds: number[];
  floodedCellIds: number[];
  droughtCellIds: number[];
  banditCellIds?: number[] | undefined;
  infrastructure: Array<{ burgId: number; type: string; level: number }>;
  activeProjects: BurgActiveProjectSnap[];
  /** Factions now at war (sim_diplomacy), whose towns keep larger garrisons. */
  factionsAtWar?: number[];
  /** Knowledge points of each faction (macro/knowledge); its boons help its towns. */
  factionKnowledge?: Record<number, number>;
  /** Open army orders (sim_army_orders; macro/military/army.ts): companies to raise, and soldiers standing down. */
  armyOrders?: ArmyOrderSnap[];
  /** Each faction's treasury, which pays a broke town's offers for farm workers (labour.ts). */
  factionTreasury?: Record<number, number>;
  /** Buildings under construction (sim_build_projects). */
  buildProjects?: Array<{ id: number; burgId: number; building: string; count: number; workRemaining: number }>;
  outlaws: BurgOutlawSnap[];
  occupierTraitsByFactionEntries: Array<[number, unknown]>;
}

/**
 * The headcount the economy plans around: half of everyone living there. At world start pop_null and
 * pop_attuned are equal, so this matches the old pop_null-based tuning, but it no longer reads zero
 * when one group shrinks (only Nulls used to eat, so a town without Nulls stopped eating).
 */
export function econPop(b: { popNull?: number | null; popAttuned?: number | null }): number {
  return Math.floor((Math.max(0, Number(b.popNull) || 0) + Math.max(0, Number(b.popAttuned) || 0)) / 2);
}

export interface WorkingBurg {
  burgId: number;
  name: string;
  cellId: number;
  factionId: number;
  occupierFactionId: number | null;
  occupationTicks: number;
  resistanceStrength: number;
  settlementType?: string | null;
  parentBurgId: number | null;
  upstreamBurgId: number | null;
  /** Map position (sim_burg_economy.x / y); used to send migrants to the nearest town with food. */
  x?: number;
  y?: number;
  food: number;
  origFood: number;
  wealth: number;
  health: number;
  unrest: number;
  crimeRate: number;
  urbanTier: number;
  origUrbanTier: number;
  isCapital?: boolean;
  biome: number | null;
  architectureType: string | null;
  popNull: number;
  origPopNull: number;
  popAttuned: number;
  recordUnit: number | null;
  popGrowthPool: number;
  popDeparturePool: number;
  speciesDemographics: string;
  militaryForces: unknown;
  resourceProfile: unknown;
  production: unknown;
  currentTemp: number;
  baseTemp: number;
  cellFlux: number;
  riverId: number;
  riverDischarge: number;
  /** The wild around the town (gathering.ts): its cell's plants, prey and biome, and the nearest sea cell's fish. */
  cellPlants?: number | undefined;
  cellPrey?: number | undefined;
  cellBiome?: number | undefined;
  seaCellId?: number | null | undefined;
  seaPrey?: number | undefined;
  cellEcoHealth: number;
  workforce: Map<string, { records: number; people: number }>;
  inventory: Record<string, number>;
  occupationTouched: boolean;
  nameChangedToRuin: boolean;
}

export interface WorkingOutlaw {
  id: number;
  manpower: number;
}

export interface BurgEventSpec {
  tick: number;
  type: string;
  message: string;
  tier: "MINOR" | "MAJOR" | "CRITICAL";
  burgId?: number | undefined;
  cellId?: number | undefined;
}

export interface BurgTagSpec {
  burgId: number;
  tags: string[];
  temper: string | null;
  motivation: string | null;
  professionFilter: string | null;
  limit: number;
  randomSeed: number;
}

export interface InfraBuildSpec {
  burgId: number;
  cellId: number;
  type: string;
  inc: number;
}

export interface ActiveProjectCreateSpec {
  burgId: number;
  projectType: string;
  targetTier: number;
  ticksRemaining: number;
}

export interface BurgUpdateRecord {
  burgId: number;
  food: number;
  wealth: number;
  health: number;
  unrest: number;
  crimeRate: number;
  urbanTier: number;
  architectureType: string;
  popNull: number;
  popAttuned: number;
  popGrowthPool: number;
  popDeparturePool: number;
  demographics: string;
  occupierFactionId?: number | null | undefined;
  occupationTicks?: number | undefined;
  resistanceStrength?: number | undefined;
  includeOccupation: boolean;
  name?: string | undefined;
  clearWorkforce: boolean;
  /** The garrison, written when the day changed it (soldiers.ts). */
  militaryForces?: string | undefined;
}

export interface StepBurgOperationsOptions {
  random?: (() => number) | undefined;
}

export interface BurgOperationsStepOutput {
  deltas: Delta[];
  cohortGrowthOps: Array<CohortKey & { delta: number }>;
  cohortRetireReqs: RetireRequest[];
  /** Workers retrained between trades in a town (labour.ts). */
  cohortRetrainReqs: Array<{ burgId: number; from: string; to: string; people: number }>;
  emptiedFamineBurgs: number[];
  emptiedRuinedBurgs: number[];
}

export type UpgradeCategoryChecker = (cat: CommodityCategory, minRequired: number) => string | null;
