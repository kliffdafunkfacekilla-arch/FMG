/**
 * Canon: names no generated person may carry. The locked roster (Canon/06 §2, 01 §5): the twelve dragons, the
 * twelve Magistars they were, and the twelve captains (humans, unknown to the living peoples). Plus Sh'lar,
 * Kael (the Caldera's name for Carulkem) and the retired dragon names. testNaming checks generated names here.
 */
import { NOT_IN_WORLD } from "./species";

export const DRAGONS = ["Tiraton", "Eldra", "Vecelo", "Lophex", "Sevrath", "Grolak", "Gavusrix", "Stagus", "Carulkem", "Virantor", "Ulex", "Vahn"] as const;
export const MAGISTARS = ["Grom", "Kyros", "Anya", "Rictus", "Lyra", "Corvane", "Sorel", "Noma", "Anvar", "Malaki", "Leoric", "Zeila"] as const;
export const CAPTAINS = ["Kaelen", "Thrum", "Ren", "Valen", "Fane", "Sora", "Elara", "Myra", "Jiro", "Liora", "Sylas", "Boros"] as const;
export const RETIRED_DRAGON_NAMES = ["Aurgenas", "Metrion", "Opecten", "Termhill", "Tyrustis", "Isolde", "Igni", "Zylos", "Valkor", "Korus", "Kyras", "Vrak"] as const;
export const OTHER_RESERVED = ["Sh'lar", "Shlar", "Kael"] as const;

const RESERVED = new Set(
  [...DRAGONS, ...MAGISTARS, ...CAPTAINS, ...RETIRED_DRAGON_NAMES, ...OTHER_RESERVED, ...NOT_IN_WORLD].map((n) => n.toLowerCase())
);

/** True when any word of the name is a reserved canon name ("Grom", "Kael Anvil-Third", "Sora-Vane" all are). */
export function isReservedName(name: string): boolean {
  const words = String(name || "").toLowerCase().split(/[\s-]+/).filter(Boolean);
  return words.some((w) => RESERVED.has(w));
}
