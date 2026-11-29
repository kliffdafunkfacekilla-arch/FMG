/**
 * Where a town's buildings stand on its regional map (docs/ECONOMY_AND_LAND_DESIGN.md §6).
 *
 * The town grows outward from its centre in rings: districts at the middle, then farms, camps, quarries and
 * mines on the land that suits each best, as close to a hub as possible. When the nearest good land is too
 * far from every hub, an outpost is founded partway out and becomes the next hub, so further building rings
 * out around it. Rivers, hills and forest bend the rings.
 *
 * Pure and deterministic: the same land, plots and wants give the same placements. Already-placed plots never
 * move.
 */
import { GROUND, type RegionTerrain } from "../../maps/regionTerrain.js";

export type PlotKind = "DISTRICT" | "OUTPOST" | "FARM" | "CAMP" | "QUARRY" | "MINE";
export const WORK_KINDS = ["FARM", "CAMP", "QUARRY", "MINE"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];
export const PLOT_KINDS: PlotKind[] = ["DISTRICT", "OUTPOST", ...WORK_KINDS];

export interface Plot {
  rx: number;
  ry: number;
  kind: PlotKind;
}

/** Workers of homes one district cell holds (about 1,200 people on 0.9 km²). */
export const DISTRICT_WORKERS = 100;
/** A work plot farther than this (in regional cells, about 0.94 km each) from every hub needs an outpost. */
export const OUTPOST_RADIUS = 10;
/** How far from the nearest hub a new outpost is founded, toward the land it is for. */
export const OUTPOST_SPACING = 8;
/** Most plots one region holds; a guard, far above any town today. */
export const MAX_PLOTS_PER_REGION = 4000;

/** Small deterministic noise so the rings come out ragged rather than perfect circles. */
function jitter(idx: number, salt: number): number {
  let h = (idx * 374761393 + salt * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return ((h >>> 0) % 1000) / 1000;
}

function isLand(t: RegionTerrain, idx: number): boolean {
  return t.ground[idx] !== GROUND.WATER;
}

/**
 * How badly a cell suits a kind of work plot: lower is better, Infinity means it cannot go there. `strict`
 * keeps mines in the hills and quarries off the flats; without it (a region with no such ground) they take
 * the best ground there is.
 */
export function suitability(t: RegionTerrain, idx: number, kind: WorkKind, nearRiver: boolean, strict = true): number {
  if (!isLand(t, idx)) return Infinity;
  const ele = t.elevation[idx]!;
  const g = t.ground[idx]!;
  switch (kind) {
    case "FARM":
      if (g === GROUND.CRAGS || ele > 70) return Infinity;
      return (ele > 55 ? 6 : 0) + (g === GROUND.FOREST ? 4 : g === GROUND.LIGHT_WOODS ? 1 : 0) - (nearRiver ? 2 : 0);
    case "CAMP":
      return (g === GROUND.FOREST ? -2 : g === GROUND.LIGHT_WOODS ? 0 : 3) - (nearRiver ? 1 : 0);
    case "QUARRY":
      if (strict && g !== GROUND.CRAGS && ele <= 45) return Infinity;
      return g === GROUND.CRAGS ? -3 : ele > 60 ? -2 : ele > 45 ? 0 : 5;
    case "MINE":
      if (strict && g !== GROUND.CRAGS && ele <= 55) return Infinity;
      return g === GROUND.CRAGS ? -4 : ele > 70 ? -3 : ele > 55 ? 0 : 8;
  }
}

export function placePlots(opts: {
  terrain: RegionTerrain;
  existing: Plot[];
  /** How many plots of each kind the town should have in all (existing included). */
  want: Partial<Record<PlotKind, number>>;
  /**
   * An underwater town (macro/aquatic/peoples.ts) builds on the sea floor: its water is ground to it, its farms
   * are kelp beds and pens, and its quarries and mines take the floor's ridges.
   */
  underwater?: boolean;
}): Plot[] {
  const t0 = opts.terrain;
  const t: RegionTerrain = opts.underwater
    ? { ...t0, isWaterRegion: false, ground: t0.ground.map((g) => (g === GROUND.WATER ? GROUND.OPEN : g)) as typeof t0.ground }
    : t0;
  const { w, h } = t;
  const n = w * h;
  if (t.isWaterRegion) return [];

  const occupied = new Uint8Array(n);
  const district = new Uint8Array(n);
  const have: Record<PlotKind, number> = { DISTRICT: 0, OUTPOST: 0, FARM: 0, CAMP: 0, QUARRY: 0, MINE: 0 };
  const hubDist = new Float32Array(n).fill(Infinity);
  const hubs: Array<{ x: number; y: number }> = [];
  const addHub = (x: number, y: number) => {
    hubs.push({ x, y });
    for (let i = 0; i < n; i++) {
      const d = Math.hypot((i % w) - x, Math.floor(i / w) - y);
      if (d < hubDist[i]!) hubDist[i] = d;
    }
  };
  for (const p of opts.existing) {
    const idx = p.ry * w + p.rx;
    if (idx < 0 || idx >= n) continue;
    occupied[idx] = 1;
    if (p.kind === "DISTRICT") district[idx] = 1;
    have[p.kind] = (have[p.kind] || 0) + 1;
    if (p.kind === "DISTRICT" || p.kind === "OUTPOST") addHub(p.rx, p.ry);
  }
  let total = opts.existing.length;

  // Cells within 3 of the river, for farms and camps.
  const nearRiver = new Uint8Array(n);
  for (const r of t.river) {
    const rx = r % w, ry = Math.floor(r / w);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = rx + dx, y = ry + dy;
        if (x >= 0 && x < w && y >= 0 && y < h) nearRiver[y * w + x] = 1;
      }
  }

  const placed: Plot[] = [];
  const put = (idx: number, kind: PlotKind) => {
    occupied[idx] = 1;
    if (kind === "DISTRICT") district[idx] = 1;
    have[kind]++;
    total++;
    const p = { rx: idx % w, ry: Math.floor(idx / w), kind };
    placed.push(p);
    if (kind === "DISTRICT" || kind === "OUTPOST") addHub(p.rx, p.ry);
  };
  const nearestFreeLand = (x: number, y: number): number => {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (occupied[i] || !isLand(t, i)) continue;
      const d = Math.hypot((i % w) - x, Math.floor(i / w) - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  // 1. Districts: the centre first, then always next to an existing district, flattest and closest first.
  const wantDistricts = Math.max(0, opts.want.DISTRICT || 0);
  const centre = { x: Math.floor(w / 2), y: Math.floor(h / 2) };
  const centreEle = t.elevation[centre.y * w + centre.x]!;
  while (have.DISTRICT < wantDistricts && total < MAX_PLOTS_PER_REGION) {
    let best = -1, bestCost = Infinity;
    if (have.DISTRICT === 0) {
      best = nearestFreeLand(centre.x, centre.y);
    } else {
      for (let i = 0; i < n; i++) {
        if (occupied[i] || !isLand(t, i)) continue;
        const x = i % w, y = Math.floor(i / w);
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++)
          for (let dx = -1; dx <= 1 && !touches; dx++) {
            const xx = x + dx, yy = y + dy;
            if ((dx || dy) && xx >= 0 && xx < w && yy >= 0 && yy < h) {
              const j = yy * w + xx;
              if (district[j]) touches = true;
            }
          }
        if (!touches) continue;
        const cost = Math.hypot(x - centre.x, y - centre.y) + Math.abs(t.elevation[i]! - centreEle) * 0.15 -
          (nearRiver[i] ? 1 : 0) + jitter(i, 1) * 2;
        if (cost < bestCost) { bestCost = cost; best = i; }
      }
      if (best < 0) best = nearestFreeLand(centre.x, centre.y);
    }
    if (best < 0) break;
    put(best, "DISTRICT");
  }
  if (hubs.length === 0) return placed;

  // 2. Work plots, taking turns so every kind gets a share of the near land.
  const remaining: Record<WorkKind, number> = { FARM: 0, CAMP: 0, QUARRY: 0, MINE: 0 };
  for (const k of WORK_KINDS) remaining[k] = Math.max(0, (opts.want[k] || 0) - have[k]);
  const salt: Record<WorkKind, number> = { FARM: 2, CAMP: 3, QUARRY: 4, MINE: 5 };
  // A kind with no proper ground anywhere in the region uses the best ground there is.
  const strict: Record<WorkKind, boolean> = { FARM: true, CAMP: true, QUARRY: true, MINE: true };
  for (const k of WORK_KINDS) {
    let any = false;
    for (let i = 0; i < n && !any; i++) if (suitability(t, i, k, false, true) !== Infinity) any = true;
    strict[k] = any;
  }
  let progress = true;
  while (progress && total < MAX_PLOTS_PER_REGION) {
    progress = false;
    for (const kind of WORK_KINDS) {
      if (remaining[kind] <= 0) continue;
      let outposts = 0;
      for (;;) {
        let best = -1, bestCost = Infinity;
        for (let i = 0; i < n; i++) {
          if (occupied[i]) continue;
          const s = suitability(t, i, kind, nearRiver[i] === 1, strict[kind]);
          if (s === Infinity) continue;
          const cost = hubDist[i]! + s + jitter(i, salt[kind]) * 1.5;
          if (cost < bestCost) { bestCost = cost; best = i; }
        }
        if (best < 0) {
          // The proper ground is full: the rest go on the best ground left.
          if (strict[kind]) { strict[kind] = false; continue; }
          remaining[kind] = 0;
          break;
        }
        const bx = best % w, by = Math.floor(best / w);
        if (hubDist[best]! > OUTPOST_RADIUS && outposts < 3) {
          // Found an outpost partway out from the nearest hub, then look again.
          let hub = hubs[0]!, hd = Infinity;
          for (const hb of hubs) {
            const d = Math.hypot(hb.x - bx, hb.y - by);
            if (d < hd) { hd = d; hub = hb; }
          }
          const f = Math.min(1, OUTPOST_SPACING / Math.max(1, hd));
          const at = nearestFreeLand(Math.round(hub.x + (bx - hub.x) * f), Math.round(hub.y + (by - hub.y) * f));
          if (at < 0) { remaining[kind] = 0; break; }
          put(at, "OUTPOST");
          outposts++;
          continue;
        }
        put(best, kind);
        remaining[kind]--;
        progress = true;
        break;
      }
    }
  }
  return placed;
}
