/**
 * Peoples who live under water (docs/ECONOMY_AND_LAND_DESIGN.md §7; world/Canon/08). Pure.
 *
 * Aquatic and amphibious peoples found towns in the sea as land peoples do on land, in the marine zones they can
 * live in (sim_cells.marine_zone, engine/marine/geography.ts). An underwater town gathers what its waters hold:
 * fish everywhere, pearls on reefs and warm shelves, blubber in the open and cold sea, salt and sea-floor stone
 * in the shallows, and coral on reefs and kelp-beds, which builds in place of timber.
 */
import { MARINE_ZONE_CODES, type MarineZone } from "../../marine/geography.js";

export interface AquaticPeople {
  /** Who they are, for events. */
  peoples: string;
  /** The marine zones they can found towns in. */
  zones: MarineZone[];
  /** They found in the sea before the land, wherever both are in reach. */
  prefersWater: boolean;
}

export const AQUATIC_FACTIONS: Record<number, AquaticPeople> = {
  // Whale-lords in the deep trenches, dolphin priests, shark troops, crab artisans, seahorse couriers.
  41: { peoples: "whale-, dolphin-, shark- and crab-folk", zones: ["SHELF", "REEF", "KELP", "PELAGIC", "ABYSSAL", "TRENCH"], prefersWater: true },
  // The Moray-Kin Lamplighters and the snail-lords; the penguin Supercargos swim the shallows with them.
  42: { peoples: "moray-kin and snail-lords", zones: ["SHELF", "REEF", "KELP"], prefersWater: false },
  // Exiled Theocracy sharks and crab-engineers.
  45: { peoples: "exiled sharks and crab-engineers", zones: ["SHELF", "REEF", "KELP", "PELAGIC"], prefersWater: false },
  // Toads, newts and the great turtles of the wetlands: the shallows only.
  35: { peoples: "toad, newt and turtle folk", zones: ["SHELF"], prefersWater: false },
  // Hippos, whose skin cannot bear dryness: the shallows only.
  47: { peoples: "hippo folk", zones: ["SHELF"], prefersWater: false },
};

export function aquaticZoneCodes(factionId: number | null | undefined): number[] {
  const p = factionId ? AQUATIC_FACTIONS[factionId] : undefined;
  return p ? p.zones.map((z) => MARINE_ZONE_CODES[z]) : [];
}

const ZONE_BY_CODE = new Map<number, MarineZone>(Object.entries(MARINE_ZONE_CODES).map(([k, v]) => [v, k as MarineZone]));
export const zoneName = (code: number): MarineZone | undefined => ZONE_BY_CODE.get(code);

/** What an underwater town gathers, by its zone (shares of its gatherers; goods ids from goodCatalog). */
export function underseaProfile(zoneCode: number): { primary: Array<{ goodId: number; key: string; share: number }> } {
  const fish = (share: number) => ({ goodId: 11, key: "fish", share });
  const pearls = (share: number) => ({ goodId: 22, key: "pearls", share });
  const blubber = (share: number) => ({ goodId: 37, key: "blubber", share });
  const salt = (share: number) => ({ goodId: 16, key: "salt", share });
  const stone = (share: number) => ({ goodId: 2, key: "stone", share });
  // Coral, cut from living reefs and the rock under kelp-beds, is the timber of the sea (burgOperations/housing.ts).
  const coral = (share: number) => ({ goodId: 72, key: "coral", share });
  switch (zoneName(zoneCode)) {
    case "REEF": return { primary: [fish(0.55), pearls(0.2), coral(0.15), stone(0.1)] };
    case "KELP": return { primary: [fish(0.7), coral(0.1), salt(0.1), stone(0.1)] };
    case "PELAGIC": return { primary: [fish(0.6), blubber(0.4)] };
    case "ABYSSAL": return { primary: [fish(0.5), blubber(0.3), stone(0.2)] };
    case "TRENCH": return { primary: [fish(0.4), blubber(0.2), stone(0.4)] };
    default: return { primary: [fish(0.65), salt(0.15), pearls(0.05), stone(0.15)] };
  }
}

/** A name for a town under the sea, from its parent's and its waters. */
export function underseaName(parentName: string, zoneCode: number): string {
  const base = parentName.split(" ")[0] || parentName;
  const suffix: Record<string, string> = {
    SHELF: "Shoals", REEF: "Reef", KELP: "Kelpwood", PELAGIC: "Deep", ABYSSAL: "Abyss", TRENCH: "Trench", FROZEN: "Floe",
  };
  return `${base} ${suffix[zoneName(zoneCode) || "SHELF"]}`;
}
