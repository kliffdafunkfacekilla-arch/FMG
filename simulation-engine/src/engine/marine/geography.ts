/**
 * The sea as land in reverse (docs/ECONOMY_AND_LAND_DESIGN.md §7). Pure.
 *
 * Depth is height turned over: 19 is the shallow shelf, near 0 a trench (the sea's mountains). Currents are
 * the sea's wind: they follow the map's prevailing winds and turn along coastlines. Upwelling is the sea's
 * rivers: it rises from the trenches and runs uphill onto the shelves. Nutrients are the sea's rain: rivers
 * and coasts wash them in, upwelling lifts them, currents carry them out to sea, and they spread and fade.
 *
 * Recovered from the marine build of 2026-08 (commit a4db965, public/assets/simulation/climate/), rewritten
 * for the engine's cells.
 */
// d3-delaunay ships ESM-only types; load it the way db/parseAzgaarMap.ts does.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Delaunay } = require("d3-delaunay") as {
  Delaunay: { from(points: Array<[number, number]>): { neighbors(i: number): Iterable<number> } };
};

export interface MarineCellIn {
  id: number;
  x: number;
  y: number;
  /** Map height: below 20 is water. */
  elevation: number;
  temp: number;
  riverId: number;
  flux: number;
}

export type MarineZone = "SHELF" | "REEF" | "KELP" | "PELAGIC" | "ABYSSAL" | "TRENCH" | "FROZEN";
/** Stored as sim_cells.marine_zone. */
export const MARINE_ZONE_CODES: Record<MarineZone, number> = {
  SHELF: 1, REEF: 2, KELP: 3, PELAGIC: 4, ABYSSAL: 5, TRENCH: 6, FROZEN: 7,
};
/** How much life each zone's nutrients can carry, relative to the shelf. */
export const ZONE_RICHNESS: Record<number, number> = { 1: 1.0, 2: 1.25, 3: 1.15, 4: 0.7, 5: 0.35, 6: 0.25, 7: 0.3 };

/** Map height below which water is a trench. */
export const TRENCH_HEIGHT = 1;
/** Nutrients at which a shelf becomes kelp forest (or reef, if warm). */
export const RICH_NUTRIENTS = 18;

export const isWaterHeight = (h: number) => h < 20;

/** The prevailing winds of world/Ostraka_full.map (settings.climate.winds), north pole to south. */
export const OSTRAKA_WINDS = [225, 45, 225, 315, 135, 315];

/** Neighbour lists for every cell (Delaunay of the cell centres), indexed like `cells`. */
export function buildAdjacency(cells: Array<{ x: number; y: number }>): number[][] {
  const del = Delaunay.from(cells.map((c) => [c.x, c.y] as [number, number]));
  return cells.map((_, i) => Array.from(del.neighbors(i)));
}

/**
 * Prevailing wind (unit vector, screen y down) for a latitude band. The map's `winds` are six bands from the
 * north pole to the south, each the compass bearing the wind blows toward (Azgaar's settings).
 */
export function windAt(y: number, mapHeight: number, winds: number[]): [number, number] {
  const bands = winds.length || 6;
  const band = Math.min(bands - 1, Math.max(0, Math.floor((y / Math.max(1, mapHeight)) * bands)));
  const deg = winds[band] ?? 90;
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a), -Math.cos(a)];
}

export interface MarineGeography {
  /** Per cell (same index as input); land cells hold 0. */
  currentX: Float32Array;
  currentY: Float32Array;
  upwelling: Float32Array;
  /** Downstream neighbour index along the current, or -1. */
  downstream: Int32Array;
  /** Nutrients washed in each week from the land (rivers and coasts). */
  runoff: Float32Array;
}

export function computeMarineGeography(cells: MarineCellIn[], adj: number[][], opts: { mapHeight: number; winds: number[] }): MarineGeography {
  const n = cells.length;
  const currentX = new Float32Array(n);
  const currentY = new Float32Array(n);
  const upwelling = new Float32Array(n);
  const downstream = new Int32Array(n).fill(-1);
  const runoff = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const c = cells[i]!;
    if (!isWaterHeight(c.elevation)) continue;
    let [cx, cy] = windAt(c.y, opts.mapHeight, opts.winds);
    // Near a coast the current turns to run along the shore (the wind's push into the land is cancelled).
    let nx = 0, ny = 0, coast = 0;
    for (const j of adj[i]!) {
      const o = cells[j]!;
      if (isWaterHeight(o.elevation)) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d > 0) { nx += dx / d; ny += dy / d; coast++; }
      // Rivers and coasts wash nutrients in: a river mouth far more than a bare shore.
      runoff[i] = runoff[i]! + (o.riverId > 0 ? 2 + Math.min(6, Math.max(0, o.flux) / 50) : 0.4);
    }
    if (coast > 0) {
      const len = Math.hypot(nx, ny) || 1;
      nx /= len; ny /= len;
      const dot = cx * nx + cy * ny;
      if (dot > 0) { cx -= dot * nx; cy -= dot * ny; }
    }
    const len = Math.hypot(cx, cy);
    if (len > 0) { currentX[i] = cx / len; currentY[i] = cy / len; }
    // Downstream: the water neighbour the current points at most directly.
    let best = -1, bestDot = 0.3;
    for (const j of adj[i]!) {
      const o = cells[j]!;
      if (!isWaterHeight(o.elevation)) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1;
      const dot = (dx / d) * currentX[i]! + (dy / d) * currentY[i]!;
      if (dot > bestDot) { bestDot = dot; best = j; }
    }
    downstream[i] = best;
  }

  // Upwelling: every water cell lifts a little, trenches a lot; it flows uphill (to shallower water) and
  // gathers like a river until it reaches the shelf by a coast.
  const up = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const c = cells[i]!;
    if (!isWaterHeight(c.elevation)) continue;
    upwelling[i] = c.elevation < TRENCH_HEIGHT ? 15 : 1;
    let target = -1, bestH = c.elevation;
    for (const j of adj[i]!) {
      const h = cells[j]!.elevation;
      if (!isWaterHeight(h)) { target = -1; bestH = 99; break; } // a shelf by the coast ends the flow
      if (h > bestH) { bestH = h; target = j; }
    }
    up[i] = target;
  }
  const order = Array.from({ length: n }, (_, i) => i)
    .filter((i) => isWaterHeight(cells[i]!.elevation))
    .sort((a, b) => cells[a]!.elevation - cells[b]!.elevation || a - b);
  for (const i of order) if (up[i]! >= 0) upwelling[up[i]!] = upwelling[up[i]!]! + upwelling[i]!;

  return { currentX, currentY, upwelling, downstream, runoff };
}

/** Weekly nutrient decay, and the share a current carries on to the next cell. */
export const NUTRIENT_DECAY = 0.12;
export const CURRENT_CARRY = 0.35;
export const NUTRIENT_DIFFUSION = 0.1;
/** Nutrients one unit of gathered upwelling brings to the surface each week, and the cap on it. */
export const UPWELLING_NUTRIENTS = 0.08;
export const MAX_UPWELLING_NUTRIENTS = 8;

/** One week of nutrients moving: added by runoff and upwelling, carried by currents, spread, faded. */
export function stepNutrients(
  cells: MarineCellIn[],
  adj: number[][],
  geo: MarineGeography,
  nutrients: Float32Array
): Float32Array<ArrayBuffer> {
  const n = cells.length;
  const next = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (!isWaterHeight(cells[i]!.elevation)) continue;
    const added = geo.runoff[i]! + Math.min(MAX_UPWELLING_NUTRIENTS, geo.upwelling[i]! * UPWELLING_NUTRIENTS);
    const here = nutrients[i]! + added;
    const carried = geo.downstream[i]! >= 0 ? here * CURRENT_CARRY : 0;
    next[i] = next[i]! + here - carried;
    if (carried > 0) next[geo.downstream[i]!] = next[geo.downstream[i]!]! + carried;
  }
  // Spread between neighbouring water, slower across the lip of a trench; then fade.
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = cells[i]!;
    if (!isWaterHeight(c.elevation)) continue;
    let sum = 0, w = 0;
    for (const j of adj[i]!) {
      const o = cells[j]!;
      if (!isWaterHeight(o.elevation)) continue;
      const mix = c.elevation < TRENCH_HEIGHT && o.elevation >= 15 ? 0.2 : 1;
      sum += next[j]! * mix;
      w += mix;
    }
    const mixed = w > 0 ? next[i]! * (1 - NUTRIENT_DIFFUSION) + (sum / w) * NUTRIENT_DIFFUSION : next[i]!;
    out[i] = Math.min(200, mixed * (1 - NUTRIENT_DECAY));
  }
  return out;
}

export function marineZone(c: MarineCellIn, nutrients: number): MarineZone {
  if (c.temp < 0) return "FROZEN";
  if (c.elevation >= 15) {
    if (nutrients >= RICH_NUTRIENTS) return c.temp >= 18 ? "REEF" : "KELP";
    return "SHELF";
  }
  if (c.elevation >= 10) return nutrients >= RICH_NUTRIENTS * 1.3 ? "KELP" : "PELAGIC";
  if (c.elevation >= TRENCH_HEIGHT) return "ABYSSAL";
  return "TRENCH";
}

/** Most marine plant life (plankton, kelp, reef) a water cell's nutrients and zone can carry. */
export function marinePlantCap(nutrients: number, zoneCode: number): number {
  return Math.max(4, Math.min(100, (10 + nutrients * 2.5) * (ZONE_RICHNESS[zoneCode] ?? 1)));
}

/** Fish a zone's water can carry (0..100): full on shelf and reef, fewer in the open and deep sea. */
export function marinePreyCap(zoneCode: number): number {
  return Math.max(20, Math.min(100, 100 * (ZONE_RICHNESS[zoneCode] ?? 1)));
}

/** Runs nutrients to a settled state (used once, when the sea's geography is first computed). */
export function settleNutrients(cells: MarineCellIn[], adj: number[][], geo: MarineGeography, weeks = 80): Float32Array<ArrayBuffer> {
  let nut: Float32Array<ArrayBuffer> = new Float32Array(cells.length);
  for (let k = 0; k < weeks; k++) nut = stepNutrients(cells, adj, geo, nut);
  return nut;
}
