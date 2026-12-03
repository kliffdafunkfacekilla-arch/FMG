/**
 * Compile-Time Canon & Typed Tag Namespaces (Phase 4).
 * Derives canonical powers, species roster (zero humans), and typed tag namespaces
 * (`BurgTag`, `AgentTag`, `CellTag`) from the engine's authoritative canon modules.
 * Zero DB, API, or UI imports (Rule 8).
 */

import { CANON_DRAGON_PRISONS } from "./dragonPrisons.js";
import { DEFAULT_SPECIES, isWorldSpecies } from "./species.js";
import {
  DERIVED_TAGS,
  EPHEMERAL_TAGS,
  HISTORY_TAGS,
  MOTIVE_TAGS,
  REACTION_TAGS,
  STATE_TAGS,
  isInternalTagMarker,
} from "../facts/tagRegistry.js";

/** The Twelve Powers of Ostraka (Canon/02 & Canon/06). */
export const CANON_POWERS = [
  "Ratio",
  "Motus",
  "Lux",
  "Omen",
  "Anumis",
  "Vita",
  "Ordo",
  "Nexus",
  "Aura",
  "Flux",
  "Lex",
  "Mass",
] as const;

export type CanonPower = (typeof CANON_POWERS)[number];

/** Canonical dragon names guarding the 12 Prisons. */
export type CanonDragon =
  | "Eldra"
  | "Vecelo"
  | "Lophex"
  | "Sevrath"
  | "Grolak"
  | "Gavusrix"
  | "Stagus"
  | "Carulkem"
  | "Virantor"
  | "Ulex"
  | "Vahn"
  | "Tiraton";

export function isCanonPower(power: string): power is CanonPower {
  return (CANON_POWERS as readonly string[]).includes(power);
}

export function isCanonDragon(dragon: string): dragon is CanonDragon {
  return CANON_DRAGON_PRISONS.some((p) => p.dragon === dragon);
}

/**
 * Canonical species tags in Ostraka (no humans exist in this world).
 * Matches `names/peoples.ts` `BY_SPECIES` and `canon/species.ts`.
 */
export const CANON_SPECIES = [
  DEFAULT_SPECIES,
  "Avian",
  "Peacock",
  "Owl",
  "Raptor",
  "Corvid",
  "Crow",
  "Chicken",
  "Duck",
  "Penguin",
  "Snail",
  "Moray",
  "Eel",
  "Wolf",
  "Coyote",
  "Scarred-Guard",
  "Hound",
  "Dune Dog",
  "Vulpine",
  "Fox",
  "Felid",
  "Lynx",
  "Cat",
  "Rabbit",
  "Bear-Folk",
  "Bear",
  "Walrus",
  "Seal",
  "Wolverine",
  "Otter",
  "Beaver",
  "Catfish",
  "Fish",
  "Lizard-Folk",
  "Reptile",
  "Saurian",
  "Stone-Scale",
  "Fur-Wyrm",
  "Shelled Reptile",
  "Turtle",
  "Salamander",
  "Newt",
  "Toad",
  "Mutant Amphibian",
  "Frog",
  "Mushroom-Folk",
  "Plant-Folk",
  "Fae",
  "Tree-Folk",
  "Simian",
  "Monkey",
  "Tarsier",
  "Red Panda",
  "Sloth",
  "Mongoose",
  "Sciurini",
  "Pangolin",
  "Armadillo",
  "Porcupine",
  "Carpenter Ant",
  "Bee",
  "Wasp",
  "Ant",
  "Insect",
  "Beetle",
  "Arachnid",
  "Spider",
  "Mantis",
  "Scorpion",
  "Mouse",
  "Rat",
  "Raccoon",
  "Bat",
  "Horse",
  "Zebra",
  "Donkey",
  "Mule",
  "Deer",
  "Chameleon",
  "Snake",
  "Serpent",
  "Alligator",
  "Crocodile",
  "Whale",
  "Dolphin",
  "Shark",
  "Crab",
  "Lobster",
  "Seahorse",
  "Goat",
  "Rhino",
  "Hippo",
  "Demon-Kin",
  "Outcast",
  "Dust-Skipper",
  "Cactus-Kin",
  "Moon-Flower",
] as const;

export type CanonSpecies = (typeof CANON_SPECIES)[number];

const CANON_SPECIES_LOWER = new Set<string>(CANON_SPECIES.map((s) => s.toLowerCase()));

export function isCanonSpecies(species: string | null | undefined): species is CanonSpecies {
  if (!isWorldSpecies(species)) return false;
  return CANON_SPECIES_LOWER.has(String(species).trim().toLowerCase());
}

/**
 * Typed Tag Namespaces (Phase 4):
 * Prevents cross-namespace tag collisions between Burgs, Agents/Citizens, and Cells.
 */
export type BurgTag =
  | "#AgriculturalCrisis"
  | "#BlackMarketGrain"
  | "#BountifulHarvest"
  | "#BoomtownCitizen"
  | "#Famine"
  | `#${string}`;

export type AgentTag =
  | "#BorderSkirmish"
  | "#Brawling"
  | "#Celebrating"
  | "#ChaosContagion"
  | "#Compromised"
  | "#Courting"
  | "#Heartbroken"
  | "#Hungry"
  | "#InDebt"
  | "#Kidnapped"
  | "#Loyal"
  | "#Married"
  | "#Opportunistic"
  | "#Pilgrimage"
  | "#RumorCarrier"
  | "#Shaken"
  | "#Smuggler"
  | "#StolenGoods"
  | "#Wanted"
  | "#Watch"
  | `#${string}`;

export type CellTag =
  | "#AgriculturalCrisis"
  | "#AncientWardDischarge"
  | "#AwakenedSparkborn"
  | "#BanditActivity"
  | "#BarrenHarvest"
  | "#BindingLey"
  | "#Biohazardous"
  | "#BiomanticMutationZone"
  | "#BlackMarketGrain"
  | "#BorderSkirmish"
  | "#BreachedVault"
  | "#ChaosContagion"
  | "#ChaosDesecrated"
  | "#ChimericMonsters"
  | "#Famine"
  | `#Warped_${string}`
  | `#${string}`;

export type CanonicalStaticTag = BurgTag | AgentTag | CellTag;

const ALL_STATIC_TAGS = new Set<string>([
  ...DERIVED_TAGS,
  ...HISTORY_TAGS,
  ...MOTIVE_TAGS,
  ...REACTION_TAGS,
  ...STATE_TAGS,
  ...EPHEMERAL_TAGS,
]);

/**
 * Validates that a tag emitted into `tags.add` / `tags.remove` or `macro/tagCollisions`
 * is either a registered `#Tag`, a colon-qualified dynamic tag (`#Grudge:player_1`),
 * or an internal `@exp:` / `@cd:` marker.
 */
export function isValidNamespaceTag(tag: string): boolean {
  if (!tag || typeof tag !== "string") return false;
  if (isInternalTagMarker(tag)) return true;
  if (ALL_STATIC_TAGS.has(tag)) return true;
  // Dynamic tags always start with `#` and carry a `:` qualifier (e.g. #Grudge:player_1) or PascalCase `#Tag`
  return /^#[A-Z][A-Za-z0-9_:-]*$/.test(tag);
}
