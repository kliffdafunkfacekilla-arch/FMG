/**
 * How many people the world holds (docs/ECONOMY_AND_LAND_DESIGN.md §2).
 *
 * Ostraka is sparse: pockets of civilisation with wide wild country between them, which is why airships matter.
 * A world is peopled at WORLD_SCALE of the map's populations (a map town of 68,000 holds 17,000), and every rule
 * that counts heads in absolute numbers is scaled with it through `scaled`, so the world keeps the same balance:
 * the same mix of villages, towns and cities, the same share of soldiers, the same famines and plenty. Rules that
 * work in shares (births, armies of 3%) or per worker need no scaling.
 */
export const WORLD_SCALE = 0.25;

/** A head count, food stock or worker count tuned for a full-size world, at this world's scale. */
export function scaled(n: number): number {
  return Math.max(1, Math.round(n * WORLD_SCALE));
}
