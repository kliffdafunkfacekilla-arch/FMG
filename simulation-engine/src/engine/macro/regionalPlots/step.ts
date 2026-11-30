/**
 * Daily: give each town's new buildings a place on its regional map (place.ts). A town needs a plot for every
 * level of FARM, CAMP, QUARRY and MINE it has built, and a district for every DISTRICT_WORKERS workers its
 * homes hold. Pure: the snapshot carries the land and the plots already standing.
 */
import type { Delta } from "../../deltas/types.js";
import { generateRegionTerrain, type RegionTerrain, type RegionTerrainInput } from "../../maps/regionTerrain.js";
import { DISTRICT_WORKERS, placePlots, WORK_KINDS, type Plot, type PlotKind } from "./place.js";
import { HOME_TYPES, HOMES } from "../burgOperations/housing.js";

const terrainCache = new Map<string, RegionTerrain>();
function getCachedRegionTerrain(input: RegionTerrainInput): RegionTerrain {
  const key = `${input.cellId}:${input.elevation}:${input.biome}:${input.hasRiver ? 1 : 0}:${input.neighbors.length}`;
  let t = terrainCache.get(key);
  if (!t) {
    t = generateRegionTerrain(input);
    if (terrainCache.size >= 256) {
      const first = terrainCache.keys().next().value;
      if (first !== undefined) terrainCache.delete(first);
    }
    terrainCache.set(key, t);
  }
  return t;
}

export interface RegionalPlotsTown {
  burgId: number;
  cellId: number;
  want: Partial<Record<PlotKind, number>>;
  existing: Plot[];
  terrain: RegionTerrainInput;
  /** A town under the sea, which builds on the sea floor. */
  underwater?: boolean;
}

export interface RegionalPlotsSnapshot {
  tick: number;
  towns: RegionalPlotsTown[];
}

/** Plots a town should have, from its buildings (sim_infrastructure levels by type). */
export function plotsWanted(infra: Map<string, number>): Partial<Record<PlotKind, number>> {
  let homeWorkers = 0;
  for (const t of HOME_TYPES) homeWorkers += (infra.get(t) || 0) * HOMES[t].workers;
  const want: Partial<Record<PlotKind, number>> = { DISTRICT: Math.max(1, Math.ceil(homeWorkers / DISTRICT_WORKERS)) };
  for (const k of WORK_KINDS) want[k] = Math.max(0, infra.get(k) || 0);
  return want;
}

/** Whether a town has fewer plots of some kind than it should. */
export function needsPlots(want: Partial<Record<PlotKind, number>>, have: Partial<Record<PlotKind, number>>): boolean {
  return (Object.keys(want) as PlotKind[]).some((k) => (want[k] || 0) > (have[k] || 0));
}

export function stepRegionalPlots(snap: RegionalPlotsSnapshot): { deltas: Delta[]; placed: number } {
  const deltas: Delta[] = [];
  let placed = 0;
  for (const town of snap.towns.slice().sort((a, b) => a.burgId - b.burgId)) {
    const terrain = getCachedRegionTerrain(town.terrain);
    for (const p of placePlots({ terrain, existing: town.existing, want: town.want, underwater: !!town.underwater })) {
      deltas.push({ kind: "regionalPlot.create", cellId: town.cellId, burgId: town.burgId, rx: p.rx, ry: p.ry, plotKind: p.kind, tick: snap.tick });
      placed++;
    }
  }
  return { deltas, placed };
}
