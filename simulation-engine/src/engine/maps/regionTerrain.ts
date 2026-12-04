/**
 * The land of one region: a global cell opened up as a 100 × 100 grid (docs/ECONOMY_AND_LAND_DESIGN.md §2).
 *
 * Pure and deterministic from the cell id, its own elevation and biome, its neighbours and whether a river
 * crosses it. The regional map view (RegionalInstance) and the sim's building placement (regionalPlots) both
 * use this, so buildings land on the same ground the map draws.
 */
import { SimplexNoise } from "../../regional/SimplexNoise.js";

export const REGION_W = 100;
export const REGION_H = 100;

export interface RegionNeighbor {
  cellId?: number | undefined;
  biome: number;
  elevation: number;
  /** Direction from this cell to the neighbour, in radians. */
  angle: number;
}

export interface RegionTerrainInput {
  cellId: number;
  elevation: number;
  biome: number;
  neighbors: RegionNeighbor[];
  hasRiver: boolean;
  worldX?: number | undefined;
  worldY?: number | undefined;
  worldSeed?: number | undefined;
}

/** Base ground codes, as the map view uses them. */
export const GROUND = { OPEN: 0, LIGHT_WOODS: 1, FOREST: 2, WATER: 3, CRAGS: 8 } as const;

export interface RegionTerrain {
  w: number;
  h: number;
  /** 0..100; below 20 is water. */
  elevation: Float32Array;
  /** 0..1 vegetation density. */
  vegetation: Float32Array;
  /** 0..1 ambient chaos. */
  chaos: Float32Array;
  biome: Uint8Array;
  /** Ground code per cell (GROUND). */
  ground: Uint8Array;
  /** Cells of the river channel. */
  river: Set<number>;
  /** Ocean or other water covers the cell's centre. */
  isWaterRegion: boolean;
}

/**
 * Water biomes in world/Ostraka_full.map: only 0 (Marine). Its 13 is "Bridge City" and 14 "Chaos", both land;
 * the 13-19 ocean biomes belonged to the earlier marine build and come back with the oceans (design §7).
 */
export const WATER_BIOMES = [0];
export const isWaterBiome = (b: number) => WATER_BIOMES.includes(b);

/** Whether a cell's routes include a river, as stored in `sim_cells.cell_features`. */
export function cellHasRiver(features: { routes?: string[] } | null | undefined): boolean {
  const routes: string[] = features?.routes || [];
  return routes.some((r) => r.toLowerCase().includes("river") || r.toLowerCase().includes("waterway"));
}

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function borderPairHash(a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let h = ((lo * 2654435761) ^ (hi * 2246822519)) >>> 0;
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  return (h >>> 0) / 0xffffffff;
}

export function generateRegionTerrain(inp: RegionTerrainInput): RegionTerrain {
  const w = REGION_W;
  const h = REGION_H;
  const n = w * h;
  const elevation = new Float32Array(n);
  const vegetation = new Float32Array(n);
  const chaos = new Float32Array(n);
  const biome = new Uint8Array(n);
  const ground = new Uint8Array(n);

  const hasGlobalCoords =
    typeof inp.worldX === "number" &&
    Number.isFinite(inp.worldX) &&
    typeof inp.worldY === "number" &&
    Number.isFinite(inp.worldY);
  const baseSeed = hasGlobalCoords ? (inp.worldSeed ?? 1337) : inp.cellId;
  const eleNoise = new SimplexNoise(baseSeed);
  const vegNoise = new SimplexNoise(baseSeed + 100);
  const chaosNoise = new SimplexNoise(baseSeed + 200);
  const blendNoise = new SimplexNoise(baseSeed + 300);

  const centerEle = Number(inp.elevation) || 50;
  const centerBiome = Number(inp.biome) || 4;
  // Neighbours are projected at radius 65, just beyond the grid's edge.
  const projections = inp.neighbors.map((nb, idx) => ({
    ...nb,
    vx: 50 + Math.cos(nb.angle) * 65,
    vy: 50 + Math.sin(nb.angle) * 65,
    noiseOffset: (idx + 1) * 37,
  }));
  const isWaterRegion = centerEle < 20 || isWaterBiome(centerBiome);

  const river = new Set<number>();
  if (inp.hasRiver && !isWaterBiome(centerBiome) && centerEle >= 20) {
    const northNb = inp.neighbors.find((nb) => Math.sin(nb.angle) < -0.5 && nb.cellId !== undefined);
    const southNb = inp.neighbors.find((nb) => Math.sin(nb.angle) > 0.5 && nb.cellId !== undefined);
    const entryX =
      hasGlobalCoords && northNb?.cellId !== undefined
        ? Math.floor(20 + borderPairHash(inp.cellId, northNb.cellId) * 60)
        : 50;
    const exitX =
      hasGlobalCoords && southNb?.cellId !== undefined
        ? Math.floor(20 + borderPairHash(inp.cellId, southNb.cellId) * 60)
        : 50;

    for (let y = 0; y < h; y++) {
      const t = h > 1 ? y / (h - 1) : 0;
      const rX = hasGlobalCoords
        ? Math.floor(entryX * (1 - t) + exitX * t + Math.sin(t * Math.PI) * Math.sin(y * 0.08) * 10)
        : Math.floor(50 + Math.sin(y * 0.08) * 14 + Math.cos(y * 0.03) * 6);
      for (let dw = -1; dw <= 1; dw++) {
        const cx = rX + dw;
        if (cx >= 0 && cx < w) river.add(y * w + cx);
      }
    }
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const gx = hasGlobalCoords ? inp.worldX! * w + x : x;
      const gy = hasGlobalCoords ? inp.worldY! * h + y : y;
      const nx = gx / 50;
      const ny = gy / 50;
      const ele = eleNoise.noise2D(nx, ny);
      const veg = vegNoise.noise2D(nx * 2, ny * 2);
      const cha = chaosNoise.noise2D(nx * 0.5, ny * 0.5);
      const distCenter = Math.hypot(x - 50, y - 50);

      // The centre's biome dominates the interior; neighbours' biomes push in from the edges.
      const centerNoiseVal = blendNoise.noise2D(gx / 16, gy / 16) * 14;
      let maxBiomeWeight = Math.max(0, 50 - distCenter + centerNoiseVal);
      let winningBiome = centerBiome;
      let totalEleWeight = Math.max(0.1, 55 - distCenter);
      let sumEle = centerEle * totalEleWeight;
      for (const np of projections) {
        const distN = Math.hypot(x - np.vx, y - np.vy);
        const nNoiseVal = hasGlobalCoords
          ? blendNoise.noise2D(gx / 16, gy / 16) * 14
          : blendNoise.noise2D((x + np.noiseOffset) / 16, (y + np.noiseOffset) / 16) * 14;
        const nBiomeWeight = Math.max(0, 50 - distN + nNoiseVal);
        if (nBiomeWeight > maxBiomeWeight) {
          maxBiomeWeight = nBiomeWeight;
          winningBiome = np.biome;
        }
        const nEleWeight = Math.max(0, 55 - distN);
        if (nEleWeight > 0) {
          sumEle += np.elevation * nEleWeight;
          totalEleWeight += nEleWeight;
        }
      }
      let baseEle = sumEle / totalEleWeight;

      if (hasGlobalCoords && projections.length > 0) {
        const edgeDist = Math.min(x, w - 1 - x, y, h - 1 - y);
        if (edgeDist < 15) {
          const theta = Math.atan2(y - (h - 1) / 2, x - (w - 1) / 2);
          let nearestAngular = projections[0]!;
          let bestAngDiff = Infinity;
          for (const np of projections) {
            let diff = Math.abs(theta - np.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < bestAngDiff) {
              bestAngDiff = diff;
              nearestAngular = np;
            }
          }
          const edgeBlend = 1 - smoothstep(edgeDist / 15);
          const borderMidEle = (centerEle + nearestAngular.elevation) / 2;
          baseEle = baseEle * (1 - edgeBlend) + borderMidEle * edgeBlend;
          if (edgeDist < 8 && nearestAngular.biome !== winningBiome) {
            const bJitter = blendNoise.noise2D(gx / 12, gy / 12);
            if (edgeBlend * 0.5 + bJitter * 0.15 > 0.35) {
              winningBiome = nearestAngular.biome;
            }
          }
        }
      }
      biome[idx] = winningBiome;

      // Land never gets random water from noise dips: water only where the biome is water or the land slopes
      // below 20 into the sea.
      const hasWaterInfluence = isWaterBiome(centerBiome) || isWaterBiome(winningBiome) || centerEle < 20;
      elevation[idx] =
        !hasWaterInfluence && baseEle >= 20
          ? Math.max(20.5, Math.min(100, baseEle + ele * 10))
          : Math.max(0, Math.min(100, baseEle + ele * 10));
      vegetation[idx] = (veg + 1) / 2;
      chaos[idx] = (cha + 1) / 2;

      const cellIsOcean = elevation[idx]! < 20 || isWaterBiome(winningBiome);
      if (cellIsOcean || river.has(idx)) ground[idx] = GROUND.WATER;
      else if (elevation[idx]! > 78) ground[idx] = GROUND.CRAGS;
      else if (veg > 0.6) ground[idx] = GROUND.FOREST;
      else if (veg > 0.3) ground[idx] = GROUND.LIGHT_WOODS;
      else ground[idx] = GROUND.OPEN;
    }
  }

  return { w, h, elevation, vegetation, chaos, biome, ground, river, isWaterRegion };
}
