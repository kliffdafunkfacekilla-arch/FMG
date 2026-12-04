import { Router } from "express";
import zlib from "zlib";
import pool from "../db/pool";
import { RegionalInstance } from "../regional/RegionalInstance";
import { getActiveChaosFlows, evaluatePointChaosFlowProximity } from "../engine/agents/chaosFlowAgent.js";
import { buildRegion, focusRegion, unfocusRegion } from "../engine/meso/region.js";
import { ensureBurgMicroCast } from "../engine/lod/promote.js";
import { enqueueCommand, isWorkerActive, waitForCommand } from "../worker/commands.js";
import { generateRegionTerrain, cellHasRiver, REGION_W, REGION_H } from "../engine/maps/regionTerrain.js";
import { visibleTags } from "../engine/facts/tagRegistry.js";
import { buildStoryContext } from "../engine/story/context.js";
import { listDeskProposals } from "../engine/story/storylines.js";

export const regionalRouter = Router();

export const activeRegions = new Map<number, RegionalInstance>();
const MAX_ACTIVE_REGIONS_CACHE = 20;

export function clearActiveRegionsCache() {
  for (const instance of activeRegions.values()) {
    try { instance.destroy(); } catch {}
  }
  activeRegions.clear();
}

export function stepActiveRegions(currentTick: number) {
  for (const instance of activeRegions.values()) {
    instance.stepTick(currentTick);
  }
}

async function enrichCellChaosTelemetry(cellRow: any) {
  if (!cellRow) return cellRow;
  try {
    const flows = await getActiveChaosFlows(pool);
    const cx = Number(cellRow.center_x) || 1409;
    const cy = Number(cellRow.center_y) || 740;
    const prox = evaluatePointChaosFlowProximity(cx, cy, flows);

    return {
      ...cellRow,
      is_flow_cell: prox.intersected,
      is_adjacent_to_flow: prox.isAdjacent,
      flow_name: prox.nearestFlow?.name || null,
      dragon_name: prox.nearestFlow?.dragonName || null,
      elemental_power: prox.nearestFlow?.elementalPower || null,
      current_surge: prox.nearestFlow?.currentSurge || 1.0,
      ambient_chaos: prox.ambientChaos,
      near_narrow_spot: prox.nearNarrowSpot,
      narrow_spot: prox.narrowSpot || null,
      dist_to_flow: prox.distToFlow
    };
  } catch {
    return cellRow;
  }
}


export async function getOrCreateRegionalInstance(cellId: number): Promise<RegionalInstance | null> {
  // The town's stored plots (regionalPlots); a cached region whose plots or tick have changed is rebuilt.
  const [plotRes, calTickRes] = await Promise.all([
    pool.query(`SELECT rx, ry, kind FROM sim_regional_plots WHERE cell_id = $1 ORDER BY id`, [cellId]).catch(() => ({ rows: [] as any[] })),
    pool.query(`SELECT tick FROM sim_calendar ORDER BY id DESC LIMIT 1`).catch(() => ({ rows: [] as any[] })),
  ]);
  const plots = plotRes.rows.map((r: any) => ({ rx: Number(r.rx), ry: Number(r.ry), kind: String(r.kind) }));
  const curTick = Number(calTickRes.rows[0]?.tick || 0);
  if (activeRegions.has(cellId)) {
    const cached = activeRegions.get(cellId)!;
    if ((cached.globalData.plots?.length || 0) === plots.length && cached.globalData.cachedTick === curTick) {
      return cached;
    }
    activeRegions.delete(cellId);
  }

  const [terrainRes, burgRes, factionRes] = await Promise.all([
    pool.query(`SELECT * FROM sim_cells WHERE id = $1`, [cellId]),
    pool.query(`SELECT * FROM sim_burg_economy WHERE cell_id = $1`, [cellId]),
    pool.query(`SELECT f.name FROM sim_cells c LEFT JOIN sim_factions f ON c.faction_id = f.id WHERE c.id = $1`, [cellId])
  ]);

  if (terrainRes.rowCount === 0) return null;

  const terrain = terrainRes.rows[0];
  const burg = burgRes.rows[0] || null;
  const factionName = factionRes.rows[0]?.name || (burg ? "Provincial Realm" : "The Wild Frontier");

  let isWarzone = false;
  let isFamine = false;

  if (burg) {
    if (burg.food < 100) isFamine = true;
    if (burg.unrest > 70) isWarzone = true;

    const warRes = await pool.query(`SELECT 1 FROM sim_diplomacy WHERE (faction_a_id = $1 OR faction_b_id = $1) AND status = 'WAR' LIMIT 1`, [burg.faction_id]);
    if (warRes && warRes.rowCount && warRes.rowCount > 0) isWarzone = true;
  }

  // Fetch adjacent Voronoi neighbors for organic edge biome & elevation blending
  const cx = Number(terrain.center_x) || 0;
  const cy = Number(terrain.center_y) || 0;
  let neighbors: any[] = [];
  try {
    const neighborRes = await pool.query(
      `SELECT id, biome, elevation, center_x, center_y,
              atan2(center_y - $3, center_x - $2) as angle
       FROM sim_cells
       WHERE id != $1 
         AND center_x BETWEEN $2 - 65 AND $2 + 65 
         AND center_y BETWEEN $3 - 65 AND $3 + 65
       ORDER BY power(center_x - $2, 2) + power(center_y - $3, 2) ASC 
       LIMIT 8`,
      [cellId, cx, cy]
    );
    neighbors = neighborRes.rows.map(r => ({
      id: Number(r.id),
      biome: Number(r.biome),
      elevation: Number(r.elevation),
      center_x: Number(r.center_x),
      center_y: Number(r.center_y),
      angle: Number(r.angle)
    }));
  } catch (err) {
    console.warn(`[RegionalRouter] Neighbor lookup failed for cell ${cellId}:`, err);
  }

  // Fetch authentic adult citizens for this cell / burg (promoting from cohorts if burg has fewer than 12 notable rows)
  let citizens: any[] = [];
  try {
    const burgId = burg ? burg.burg_id : null;
    if (burgId) {
      citizens = await ensureBurgMicroCast(pool, burgId, cellId, 12, `regional:${cellId}`, 1);
    } else {
      const citRes = await pool.query(
        `SELECT citizen_id, name, profession, species, spark_tier, temper, instinct, motivation,
                workplace_type, workplace_name, childhood_background, allegiance_status, unit_size
         FROM population_demographics
         WHERE home_cell_id = $1
         ORDER BY citizen_id ASC
         LIMIT 300`,
        [cellId]
      );
      citizens = citRes.rows;
    }
  } catch (err) {
    console.warn(`[RegionalRouter] Demographics lookup failed for cell ${cellId}:`, err);
  }

  const globalData = {
    cellId,
    cachedTick: curTick,
    terrain,
    burg,
    features: terrain.cell_features,
    isWarzone,
    isFamine,
    factionName,
    neighbors,
    citizens,
    plots
  };
  const instance = new RegionalInstance(cellId, globalData);
  if (activeRegions.size >= MAX_ACTIVE_REGIONS_CACHE) {
    const oldestKey = activeRegions.keys().next().value;
    if (oldestKey !== undefined) {
      try { activeRegions.get(oldestKey)?.destroy(); } catch {}
      activeRegions.delete(oldestKey);
    }
  }
  activeRegions.set(cellId, instance);
  return instance;
}

const HAZARD_TAG_SET = new Set([
  "#BanditActivity",
  "#ChaosFlowShores",
  "#BorderSkirmish",
  "#FamineStricken",
]);

export const COMPASS_DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type CompassDir = (typeof COMPASS_DIRS)[number];

const DIR_ANGLES: Record<CompassDir, number> = {
  E: 0,
  SE: Math.PI / 4,
  S: Math.PI / 2,
  SW: (3 * Math.PI) / 4,
  W: Math.PI,
  NW: (-3 * Math.PI) / 4,
  N: -Math.PI / 2,
  NE: -Math.PI / 4,
};

export interface NeighborPortal {
  dir: CompassDir;
  cellId: number;
  biome: number;
  elevation: number;
  burgId: number | null;
  burgName: string | null;
  factionId: number | null;
  hazardTags: string[];
  centerX: number;
  centerY: number;
  hasRiver: boolean;
}

export function wrapRegionalCoords(
  rx: number,
  ry: number,
  explicitDir?: CompassDir
): { dir: CompassDir | null; rx: number; ry: number } {
  let dir: CompassDir | null = explicitDir ?? null;
  if (!dir && (rx < 0 || rx >= REGION_W || ry < 0 || ry >= REGION_H)) {
    const ns = ry < 0 ? "N" : ry >= REGION_H ? "S" : "";
    const ew = rx < 0 ? "W" : rx >= REGION_W ? "E" : "";
    const combo = `${ns}${ew}`;
    if (COMPASS_DIRS.includes(combo as CompassDir)) {
      dir = combo as CompassDir;
    }
  }
  const wrappedRx = rx < 0 ? REGION_W - 1 : rx >= REGION_W ? 0 : Math.trunc(rx);
  const wrappedRy = ry < 0 ? REGION_H - 1 : ry >= REGION_H ? 0 : Math.trunc(ry);
  return { dir, rx: wrappedRx, ry: wrappedRy };
}

export async function resolve8WayNeighbors(cellId: number): Promise<NeighborPortal[]> {
  const curRes = await pool.query(`SELECT id, center_x, center_y FROM sim_cells WHERE id = $1`, [cellId]);
  if (curRes.rowCount === 0) return [];
  const cx = Number(curRes.rows[0].center_x) || 0;
  const cy = Number(curRes.rows[0].center_y) || 0;

  const candRes = await pool.query(
    `SELECT c.id, c.biome, c.elevation, c.faction_id, c.center_x, c.center_y, c.river_id,
            b.burg_id, b.name AS burg_name,
            COALESCE(t.tags, '[]'::jsonb) AS tags,
            atan2(c.center_y - $3, c.center_x - $2) AS angle,
            ((c.center_x - $2)^2 + (c.center_y - $3)^2) AS dist_sq
     FROM sim_cells c
     LEFT JOIN sim_burg_economy b ON b.cell_id = c.id
     LEFT JOIN sim_cell_tags t ON t.cell_id = c.id AND t.z_layer = 0
     WHERE c.id != $1
       AND c.center_x BETWEEN $2 - 90 AND $2 + 90
       AND c.center_y BETWEEN $3 - 90 AND $3 + 90
     ORDER BY dist_sq ASC
     LIMIT 18`,
    [cellId, cx, cy]
  );

  const candidates = candRes.rows.map((r: any) => {
    const rawTags: string[] = Array.isArray(r.tags) ? r.tags.map(String) : [];
    return {
      cellId: Number(r.id),
      biome: Number(r.biome) || 0,
      elevation: Number(r.elevation) || 0,
      burgId: r.burg_id ? Number(r.burg_id) : null,
      burgName: r.burg_name ? String(r.burg_name) : null,
      factionId: r.faction_id ? Number(r.faction_id) : null,
      hazardTags: visibleTags(rawTags).filter((t) => HAZARD_TAG_SET.has(t)),
      centerX: Number(r.center_x) || 0,
      centerY: Number(r.center_y) || 0,
      hasRiver: Number(r.river_id) > 0,
      angle: Number(r.angle) || 0,
      distSq: Number(r.dist_sq) || 0,
    };
  });

  if (candidates.length === 0) return [];

  const portals: NeighborPortal[] = [];
  for (const dir of COMPASS_DIRS) {
    const targetAng = DIR_ANGLES[dir];
    let best = candidates[0]!;
    let bestScore = Infinity;
    for (const c of candidates) {
      let angDiff = Math.abs(c.angle - targetAng);
      if (angDiff > Math.PI) angDiff = Math.PI * 2 - angDiff;
      const score = angDiff * 1000 + Math.sqrt(c.distSq);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    portals.push({
      dir,
      cellId: best.cellId,
      biome: best.biome,
      elevation: best.elevation,
      burgId: best.burgId,
      burgName: best.burgName,
      factionId: best.factionId,
      hazardTags: best.hazardTags,
      centerX: best.centerX,
      centerY: best.centerY,
      hasRiver: best.hasRiver,
    });
  }
  return portals;
}

function extractEdgeStrip(
  ground: Uint8Array,
  biome: Uint8Array,
  dir: CompassDir,
  stripSize = 12
): { width: number; height: number; ground: number[]; biome: number[] } {
  const x0 = dir.includes("E") ? 0 : dir.includes("W") ? REGION_W - stripSize : 0;
  const x1 = dir.includes("E") ? stripSize : dir.includes("W") ? REGION_W : REGION_W;
  const y0 = dir.includes("S") ? 0 : dir.includes("N") ? REGION_H - stripSize : 0;
  const y1 = dir.includes("S") ? stripSize : dir.includes("N") ? REGION_H : REGION_H;
  const gOut: number[] = [];
  const bOut: number[] = [];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = y * REGION_W + x;
      gOut.push(ground[idx] ?? 0);
      bOut.push(biome[idx] ?? 0);
    }
  }
  return { width: x1 - x0, height: y1 - y0, ground: gOut, biome: bOut };
}

export async function buildRegionalScene(
  cellId: number,
  opts: { rx?: number | undefined; ry?: number | undefined; playerId?: number | undefined } = {}
) {
  const instance = await getOrCreateRegionalInstance(cellId);
  if (!instance) return null;

  const rx = Math.max(0, Math.min(REGION_W - 1, Math.trunc(opts.rx ?? 50)));
  const ry = Math.max(0, Math.min(REGION_H - 1, Math.trunc(opts.ry ?? 50)));
  const terrain = instance.globalData.terrain || {};
  const burg = instance.globalData.burg || null;

  const [calRes, cellTagRes, priceRes, rumorsRes, frontsRes, neighbors, storyCtx] = await Promise.all([
    pool.query(`SELECT tick, year, month_name, day_of_month, season FROM sim_calendar ORDER BY id DESC LIMIT 1`),
    pool.query(`SELECT tags FROM sim_cell_tags WHERE cell_id = $1 AND z_layer = 0 LIMIT 1`, [cellId]),
    pool.query(`SELECT commodity, current_price FROM sim_commodity_prices WHERE commodity IN ('Grain','Iron','Wood','Tools')`),
    pool.query(
      `SELECT id, tick, type, tier, message, lore_date
       FROM sim_events
       WHERE tier IN ('MAJOR','MINOR','CRITICAL')
         AND type NOT LIKE 'TAG_%'
         AND type NOT LIKE 'SYS_%'
       ORDER BY tick DESC, id DESC
       LIMIT 5`
    ),
    pool.query(`SELECT type, x, y, radius, lifetime FROM sim_weather_fronts WHERE lifetime > 0`).catch(() => ({ rows: [] as any[] })),
    resolve8WayNeighbors(cellId),
    buildStoryContext(pool, { cellId, rx, ry, z: 0 }, { playerId: opts.playerId }).catch(() => null),
  ]);

  const cal = calRes.rows[0] || {};
  const loreDate = cal.month_name ? `${cal.month_name} ${cal.day_of_month}, Year ${cal.year}` : "Nexar 1, Year 1";
  const rawCellTags: string[] = Array.isArray(cellTagRes.rows[0]?.tags) ? cellTagRes.rows[0].tags.map(String) : [];
  const exposedCorruption = rawCellTags.includes("#CorruptOfficial");

  const marketPrices: Record<string, number> = {};
  for (const r of priceRes.rows) {
    marketPrices[String(r.commodity)] = Number(r.current_price) || 10;
  }
  if (burg && marketPrices.Grain !== undefined) {
    const pop = Math.max(1, (Number(burg.pop_null) || 0) + (Number(burg.pop_attuned) || 0));
    const reserveDays = (Number(burg.food) || 0) / pop;
    const mult = reserveDays < 5 ? 1.8 : reserveDays > 10 ? 0.7 : 1.0;
    marketPrices.Grain = Math.round(marketPrices.Grain * mult * 100) / 100;
  }

  let paragons: Array<{ id: number; name: string; title: string; corruptionScore?: number }> = [];
  const cohortSummary = { food: 0, resources: 0, crafts: 0, merchants: 0, civic: 0, other: 0 };
  let proposals: any[] = [];

  if (burg) {
    const [paraRes, profRes, desk] = await Promise.all([
      pool.query(`SELECT id, name, title, corruption_score FROM sim_paragons WHERE burg_id = $1 ORDER BY id ASC LIMIT 12`, [burg.burg_id]),
      pool.query(
        `SELECT profession, SUM(unit_size)::int AS heads
         FROM population_demographics
         WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN' AND cause_of_death IS NULL
         GROUP BY profession`,
        [burg.burg_id]
      ),
      listDeskProposals(pool, { cellId, rx, ry, z: 0 }).catch(() => ({ proposals: [] })),
    ]);

    paragons = paraRes.rows.map((p: any) => ({
      id: Number(p.id),
      name: String(p.name),
      title: String(p.title),
      ...(exposedCorruption ? { corruptionScore: Number(p.corruption_score) || 0 } : {}),
    }));

    const foodProfs = new Set(["Farmer", "Farm Hand", "Fisherman", "Baker", "Miller", "Livestock Herder", "Hunter & Trapper"]);
    const resProfs = new Set(["Carpenter", "Stonemason", "Quarryman", "Miner", "Woodcutter", "Hedge Herbalist"]);
    const craftProfs = new Set(["Blacksmith", "Weaver", "Cobbler", "Tanner", "Potter", "Cooper", "Foundry Worker", "Armorer", "Bowyer"]);
    const merchProfs = new Set(["Merchant Trader", "Caravan Drover", "Caravan Guard"]);
    const civicProfs = new Set(["City Watchman", "Gate Sentry", "Town Scribe", "Town Investigator", "Magistrate", "Sanctuary Healer"]);
    for (const row of profRes.rows) {
      const pr = String(row.profession || "");
      const h = Number(row.heads) || 0;
      if (foodProfs.has(pr)) cohortSummary.food += h;
      else if (resProfs.has(pr)) cohortSummary.resources += h;
      else if (craftProfs.has(pr)) cohortSummary.crafts += h;
      else if (merchProfs.has(pr)) cohortSummary.merchants += h;
      else if (civicProfs.has(pr)) cohortSummary.civic += h;
      else cohortSummary.other += h;
    }
    proposals = desk.proposals || [];
  } else {
    const desk = await listDeskProposals(pool, { cellId, rx, ry, z: 0 }).catch(() => ({ proposals: [] }));
    proposals = desk.proposals || [];
  }

  const ring1Neighbors = neighbors.map((nb) => {
    const land = generateRegionTerrain({
      cellId: nb.cellId,
      elevation: nb.elevation,
      biome: nb.biome,
      neighbors: [],
      hasRiver: nb.hasRiver,
      worldX: Math.round(nb.centerX / 25),
      worldY: Math.round(nb.centerY / 25),
    });
    return {
      ...nb,
      edgeStrip: extractEdgeStrip(land.ground, land.biome, nb.dir, 12),
    };
  });

  const openThreads = storyCtx?.region?.openStorylines ?? [];

  return {
    success: true,
    cellId,
    rx,
    ry,
    terrain: {
      width: instance.w,
      height: instance.h,
      mapData: Array.from(instance.mapData),
      biomeMap: Array.from(instance.biomeMap),
      infraMap: Array.from(instance.infraMap),
      wardMap: instance.wardMap,
      facilities: instance.facilities,
    },
    atmosphere: {
      tick: Number(cal.tick) || 1,
      loreDate,
      season: String(cal.season || "Shadowburn"),
      biome: instance.getBiomeLabel(),
      biomeId: Number(terrain.biome) || 4,
      elevation: Number(terrain.elevation) || 50,
      currentTemp: Number(terrain.current_temp ?? terrain.base_temp ?? 15),
      activeFronts: (frontsRes.rows || []).map((f: any) => ({
        type: String(f.type),
        x: Number(f.x),
        y: Number(f.y),
        radius: Number(f.radius),
        lifetime: Number(f.lifetime),
      })),
      tags: visibleTags(rawCellTags),
      unrest: burg ? Number(burg.unrest) || 0 : 0,
      crimeRate: burg ? Number(burg.crime_rate) || 0 : 0,
      marketPrices,
    },
    entities: {
      agents: instance.agents,
      paragons,
      cohortSummary,
    },
    storyStage: {
      openThreads,
      proposals,
    },
    neighbors: ring1Neighbors,
    rumors: rumorsRes.rows.map((r: any) => ({
      id: Number(r.id),
      tick: Number(r.tick),
      type: String(r.type),
      tier: String(r.tier),
      message: String(r.message),
      loreDate: String(r.lore_date || ""),
    })),
  };
}

regionalRouter.get("/scene/:cell_id", async (req, res) => {
  const cellId = Number(req.params.cell_id);
  if (!Number.isInteger(cellId) || cellId <= 0) {
    return res.status(400).json({ error: "Invalid cell ID" });
  }
  const rx = req.query.rx !== undefined ? Number(req.query.rx) : 50;
  const ry = req.query.ry !== undefined ? Number(req.query.ry) : 50;
  const playerId = req.query.playerId !== undefined ? Number(req.query.playerId) : undefined;
  try {
    const scene = await buildRegionalScene(cellId, { rx, ry, playerId });
    if (!scene) return res.status(404).json({ error: "Cell not found" });
    return res.json(scene);
  } catch (err: any) {
    console.error("Error in /api/regional/scene:", err);
    return res.status(500).json({ error: err?.message || "Failed to load regional scene" });
  }
});

regionalRouter.post("/move", async (req, res) => {
  const { cellId: rawCellId, rx: rawRx, ry: rawRy, dir: rawDir, playerId: rawPlayerId } = req.body || {};
  const cellId = Number(rawCellId);
  const rx = Number(rawRx);
  const ry = Number(rawRy);
  if (!Number.isInteger(cellId) || cellId <= 0 || !Number.isFinite(rx) || !Number.isFinite(ry)) {
    return res.status(400).json({ error: "Valid cellId, rx, and ry are required" });
  }
  let explicitDir: CompassDir | undefined;
  if (rawDir !== undefined) {
    const d = String(rawDir).toUpperCase();
    if (!COMPASS_DIRS.includes(d as CompassDir)) {
      return res.status(400).json({ error: "Invalid dir; must be N, NE, E, SE, S, SW, W, or NW" });
    }
    explicitDir = d as CompassDir;
  }
  const playerId = rawPlayerId !== undefined ? Number(rawPlayerId) : undefined;

  try {
    const wrapped = wrapRegionalCoords(rx, ry, explicitDir);
    let targetCellId = cellId;
    let moved = false;
    if (wrapped.dir) {
      const portals = await resolve8WayNeighbors(cellId);
      const match = portals.find((p) => p.dir === wrapped.dir);
      if (match) {
        targetCellId = match.cellId;
        moved = true;
      }
    }
    const scene = await buildRegionalScene(targetCellId, {
      rx: wrapped.rx,
      ry: wrapped.ry,
      playerId,
    });
    if (!scene) return res.status(404).json({ error: "Target cell not found" });
    return res.json({
      success: true,
      moved,
      fromCellId: cellId,
      cellId: targetCellId,
      dir: wrapped.dir,
      rx: wrapped.rx,
      ry: wrapped.ry,
      scene,
    });
  } catch (err: any) {
    console.error("Error in /api/regional/move:", err);
    return res.status(500).json({ error: err?.message || "Failed to move across regional border" });
  }
});

regionalRouter.get("/live/:cell_id", async (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  if (isNaN(cellId)) return res.status(400).json({ error: "Invalid cell ID" });

  try {
    const instance = await getOrCreateRegionalInstance(cellId);
    if (!instance) return res.status(404).json({ error: "Cell not found" });

    const terrain = instance.globalData.terrain || {};
    const burg = instance.globalData.burg || null;

    res.json({
      success: true,
      cellId,
      width: instance.w,
      height: instance.h,
      biome: instance.getBiomeLabel(),
      biomeId: terrain.biome || 6,
      elevation: terrain.elevation || 50,
      currentTemp: Number(terrain.current_temp ?? terrain.base_temp ?? 15),
      isWarzone: instance.globalData.isWarzone || false,
      isFamine: instance.globalData.isFamine || false,
      burg: burg ? {
        burg_id: burg.burg_id,
        name: burg.name || `Burg #${burg.burg_id}`,
        urban_tier: burg.urban_tier || 1,
        food: burg.food,
        wealth: burg.wealth,
        unrest: burg.unrest,
        crime_rate: burg.crime_rate
      } : null,
      factionName: instance.globalData.factionName || "Wilderness",
      mapData: Array.from(instance.mapData),
      biomeMap: Array.from(instance.biomeMap),
      infraMap: Array.from(instance.infraMap),
      wardMap: instance.wardMap,
      agents: instance.agents,
      facilities: instance.facilities
    });
  } catch (err: any) {
    console.error("Error in regional live:", err);
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.get("/agents/:cell_id", async (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  if (isNaN(cellId)) return res.status(400).json({ error: "Invalid cell ID" });

  try {
    const instance = await getOrCreateRegionalInstance(cellId);
    if (!instance) return res.status(404).json({ error: "Cell not found" });

    res.json({
      cellId,
      agents: instance.agents.map(a => ({
        id: a.id,
        type: a.type,
        speciesName: a.speciesName,
        category: a.category,
        color: a.color,
        speed: a.speed,
        disposition: a.disposition,
        rx: a.rx,
        ry: a.ry,
        targetRx: a.targetRx,
        targetRy: a.targetRy,
        x: a.rx,
        y: a.ry,
        tx: a.targetRx,
        ty: a.targetRy
      }))
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.post("/start/:cell_id", async (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  if (isNaN(cellId)) return res.status(400).json({ error: "Invalid cell ID" });

  try {
    if (await isWorkerActive(pool)) {
      const cmdId = await enqueueCommand(pool, "focus", { cellId });
      await waitForCommand(pool, cmdId);
    } else {
      await focusRegion(pool, cellId);
    }
    const instance = await getOrCreateRegionalInstance(cellId);
    if (!instance) return res.status(404).json({ error: "Cell not found" });
    const built = await buildRegion(pool, cellId).catch(() => null);
    res.json({ status: "started", cellId, ringCellIds: built?.cellIds ?? [cellId] });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.get("/map/:cell_id", (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  const instance = activeRegions.get(cellId);
  if (!instance) return res.status(404).json({ error: "Region not active." });

  // Convert typed arrays to normal arrays for JSON transfer
  res.json({
    width: instance.w,
    height: instance.h,
    mapData: Array.from(instance.mapData),
    biomeMap: Array.from(instance.biomeMap),
    infraMap: Array.from(instance.infraMap)
  });
});

regionalRouter.get("/manifest/:cell_id", async (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  const rx = parseInt(req.query.x as string);
  const ry = parseInt(req.query.y as string);

  if (isNaN(rx) || isNaN(ry)) return res.status(400).json({ error: "Missing x or y query parameters" });

  const instance = activeRegions.get(cellId);
  if (!instance) return res.status(404).json({ error: "Region not active." });

  if (rx < 0 || rx >= 100 || ry < 0 || ry >= 100) return res.status(400).json({ error: "Coordinates out of bounds (0-99 across 10,000 regional cells)" });

  const manifest = instance.getManifest(rx, ry);

  // Check if sector layers (Layer 0 Surface) exists in sim_sector_layers
  try {
    const layerRes = await pool.query(
      `SELECT layer_name, compressed_terrain, props, npcs, features
       FROM sim_sector_layers
       WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = 0
       LIMIT 1`,
      [cellId, rx, ry]
    );
    if (layerRes.rowCount && layerRes.rowCount > 0) {
      const lyr = layerRes.rows[0];
      const decompressed = zlib.gunzipSync(lyr.compressed_terrain);
      (manifest as any).pre_rendered = true;
      (manifest as any).grid = Array.from(decompressed);
      (manifest as any).vault_name = lyr.layer_name;
      (manifest as any).poi_type = lyr.features?.poiType || "SECTOR";
      (manifest as any).vault_props = lyr.props;
      (manifest as any).vault_npcs = lyr.npcs;
    }
  } catch (err) {
    console.warn("Could not query sim_sector_layers in manifest:", err);
  }

  res.json(manifest);
});

// Explicit endpoint to retrieve a sector from sim_sector_layers
regionalRouter.get("/sector/:cell_id", async (req, res) => {
  const cellId = Number(req.params.cell_id);
  const rx = req.query.x !== undefined ? Number(req.query.x) : 50;
  const ry = req.query.y !== undefined ? Number(req.query.y) : 50;
  const z = req.query.z !== undefined ? Number(req.query.z) : 0;
  if (!Number.isInteger(cellId) || cellId <= 0 || !Number.isInteger(rx) || !Number.isInteger(ry) || !Number.isInteger(z)) {
    return res.status(400).json({ error: "Invalid cell_id or sector coordinates" });
  }

  try {
    const layerRes = await pool.query(
      `SELECT layer_name, compressed_terrain, props, npcs, features
       FROM sim_sector_layers
       WHERE cell_id = $1 AND rx = $2 AND ry = $3 AND z_layer = $4 LIMIT 1`,
      [cellId, rx, ry, z]
    );

    if (layerRes.rowCount && layerRes.rowCount > 0) {
      const v = layerRes.rows[0];
      const decompressed = zlib.gunzipSync(v.compressed_terrain);
      return res.json({
        success: true,
        pre_rendered: true,
        cell_id: cellId,
        rx,
        ry,
        z,
        name: v.layer_name,
        grid: Array.from(decompressed),
        props: v.props || [],
        npcs: v.npcs || [],
        features: v.features || {}
      });
    }

    res.json({
      success: true,
      pre_rendered: false,
      cell_id: cellId,
      rx,
      ry,
      z
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.get("/cell/:cell_id", async (req, res) => {
  const cellId = Number(req.params.cell_id);
  if (!Number.isInteger(cellId) || cellId <= 0) return res.status(400).json({ error: "Invalid cell ID" });
  try {
    const [cellRes, burgRes, factionRes, calRes] = await Promise.all([
      pool.query(`SELECT id, faction_id, biome, center_x, center_y, elevation, current_temp, eco_plants, eco_prey, eco_predators, eco_health, eco_max FROM sim_cells WHERE id = $1`, [cellId]),
      pool.query(`SELECT b.*, f.name as faction_name FROM sim_burg_economy b JOIN sim_cells c ON b.cell_id = c.id LEFT JOIN sim_factions f ON c.faction_id = f.id WHERE b.cell_id = $1`, [cellId]),
      pool.query(`SELECT f.id, f.name, f.color FROM sim_cells c JOIN sim_factions f ON c.faction_id = f.id WHERE c.id = $1`, [cellId]),
      pool.query(`SELECT tick, year, month_name, season, moon_phase, active_flow, dragon_domain FROM sim_calendar ORDER BY id DESC LIMIT 1`)
    ]);

    if (cellRes.rowCount === 0) return res.status(404).json({ error: "Cell not found" });

    res.json({
      cell: await enrichCellChaosTelemetry(cellRes.rows[0]),
      burg: burgRes.rows[0] || null,
      faction: factionRes.rows[0] || { id: null, name: "Wild Frontier", color: "#64748b" },
      calendar: calRes.rows[0] || null
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.get("/neighbor", async (req, res) => {
  const cellId = parseInt(req.query.cellId as string);
  const dir = (req.query.dir as string || "").toUpperCase();

  if (isNaN(cellId)) return res.status(400).json({ error: "Missing cellId" });

  try {
    const curRes = await pool.query(`SELECT id, center_x, center_y FROM sim_cells WHERE id = $1`, [cellId]);
    if (curRes.rowCount === 0) return res.status(404).json({ error: "Cell not found" });

    const { center_x: cx, center_y: cy } = curRes.rows[0];

    let dirCondition = "";
    if (dir === "W") dirCondition = "AND center_x < $2";
    else if (dir === "E") dirCondition = "AND center_x > $2";
    else if (dir === "N") dirCondition = "AND center_y < $3";
    else if (dir === "S") dirCondition = "AND center_y > $3";

    const query = `
      SELECT c.id, c.center_x, c.center_y, c.biome, c.elevation, f.name as faction_name,
             ((c.center_x - $2)^2 + (c.center_y - $3)^2) as dist_sq
      FROM sim_cells c
      LEFT JOIN sim_factions f ON c.faction_id = f.id
      WHERE c.id != $1 ${dirCondition}
      ORDER BY dist_sq ASC
      LIMIT 1
    `;

    const nbrRes = await pool.query(query, [cellId, cx, cy]);
    if (nbrRes.rowCount === 0) {
      const fallback = await pool.query(`
        SELECT c.id, c.center_x, c.center_y, c.biome, c.elevation, f.name as faction_name
        FROM sim_cells c
        LEFT JOIN sim_factions f ON c.faction_id = f.id
        WHERE c.id != $1
        ORDER BY ((c.center_x - $2)^2 + (c.center_y - $3)^2) ASC
        LIMIT 1
      `, [cellId, cx, cy]);
      return res.json({ neighbor: await enrichCellChaosTelemetry(fallback.rows[0]) || null });
    }

    res.json({ neighbor: await enrichCellChaosTelemetry(nbrRes.rows[0]) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.get("/nearest", async (req, res) => {
  const x = parseFloat(req.query.x as string);
  const y = parseFloat(req.query.y as string);
  if (isNaN(x) || isNaN(y)) return res.status(400).json({ error: "Missing x or y parameters" });

  try {
    const nearestRes = await pool.query(`
      SELECT c.id, c.center_x, c.center_y, c.biome, c.elevation, f.name as faction_name,
             ((c.center_x - $1)^2 + (c.center_y - $2)^2) as dist_sq
      FROM sim_cells c
      LEFT JOIN sim_factions f ON c.faction_id = f.id
      ORDER BY dist_sq ASC
      LIMIT 1
    `, [x, y]);

    res.json({ cell: await enrichCellChaosTelemetry(nearestRes.rows[0]) || null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

regionalRouter.post("/stop/:cell_id", async (req, res) => {
  const cellId = parseInt(req.params.cell_id);
  if (isNaN(cellId)) return res.status(400).json({ error: "Invalid cell ID" });

  try {
    let unfocused = false;
    if (await isWorkerActive(pool)) {
      const cmdId = await enqueueCommand(pool, "unfocus", { cellId });
      const out = await waitForCommand(pool, cmdId);
      unfocused = Boolean(out?.unfocused);
    } else {
      const out = await unfocusRegion(pool, cellId);
      unfocused = out.unfocused;
    }

    const instance = activeRegions.get(cellId);
    if (instance) {
      instance.destroy();
      activeRegions.delete(cellId);
      return res.json({ status: "stopped", cellId, unfocused });
    }
    if (unfocused) {
      return res.json({ status: "stopped", cellId, unfocused: true });
    }
    res.status(404).json({ error: "Region not active" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/regional/attempt_crossing - Handles full global-cell scale traversal of a Chaos Flow
 */
regionalRouter.post("/attempt_crossing", async (req, res) => {
  const { cellId: rawCellId, playerId: rawPlayerId, method } = req.body;
  const cellId = Number(rawCellId);
  const playerId = Number(rawPlayerId);
  if (!Number.isInteger(cellId) || cellId <= 0 || !Number.isInteger(playerId) || playerId <= 0) {
    return res.status(400).json({ error: "Invalid cellId or playerId" });
  }
  const client = await pool.connect();
  let inTx = false;
  try {
    const flows = await getActiveChaosFlows(pool);
    const cellCoordRes = await pool.query("SELECT center_x, center_y FROM sim_cells WHERE id = $1", [cellId]);
    const cx = Number(cellCoordRes.rows[0]?.center_x) || 1409;
    const cy = Number(cellCoordRes.rows[0]?.center_y) || 740;
    const prox = evaluatePointChaosFlowProximity(cx, cy, flows);
    const flow = prox.nearestFlow || flows[0];

    await client.query("BEGIN");
    inTx = true;
    const playerRes = await client.query("SELECT * FROM sim_player_character WHERE id = $1 FOR UPDATE", [playerId]);
    if (playerRes.rowCount === 0) {
      await client.query("ROLLBACK");
      inTx = false;
      return res.status(404).json({ error: "Player not found" });
    }
    const player = playerRes.rows[0];
    let inventory: any[] = [];
    if (Array.isArray(player.inventory)) inventory = player.inventory;
    else if (typeof player.inventory === "string") {
      try { const parsed = JSON.parse(player.inventory); if (Array.isArray(parsed)) inventory = parsed; } catch {}
    }

    if (method === "AIRSHIP_OWNED") {
      await client.query("COMMIT");
      inTx = false;
      const hasAirship = inventory.some((it: string) => /airship|skyship|sky vessel|cloud cruiser/i.test(String(it)));
      if (!hasAirship) {
        return res.status(400).json({ error: "No personal airship found in adventurer inventory." });
      }
      return res.json({
        success: true,
        method: "AIRSHIP_OWNED",
        damageTaken: 0,
        xpAwarded: 150,
        narrative: `Taking to the skies aboard your ${inventory.find((i: string) => /airship|skyship/i.test(String(i))) || "Aetheric Skyship"}, you soar high above the swirling primordial abyss of ${flow?.name}. The hundreds-of-leagues wide torrent lashes fruitlessly beneath your sealed hull as you cross safely into the new territory!`,
        mutation: null
      });
    }

    if (method === "AIRSHIP_CHARTER") {
      const currentGold = Number(player.gold) || 0;
      const FERRY_COST = 80;
      if (currentGold < FERRY_COST) {
        await client.query("ROLLBACK");
        inTx = false;
        return res.status(400).json({ error: `Insufficient gold for Imperial Sky-Ferry charter (requires ${FERRY_COST}g, you have ${currentGold}g).` });
      }
      await client.query("UPDATE sim_player_character SET gold = GREATEST(0, gold - $1) WHERE id = $2", [FERRY_COST, playerId]);
      await client.query("COMMIT");
      inTx = false;
      return res.json({
        success: true,
        method: "AIRSHIP_CHARTER",
        goldCost: FERRY_COST,
        damageTaken: 0,
        xpAwarded: 100,
        narrative: `You pay ${FERRY_COST} gold to the sky-captains of the Sky-Guild ferry. Their armored clipper hoists runic sails and carries your party high above the roaring chasm of ${flow?.name}. The crossing is smooth, insulating you from catastrophic primordial radiation.`,
        mutation: null
      });
    }

    // ON_FOOT_HAZARD - Player attempts to walk across leagues of boiling chaos aether
    const endurance = Number(player.endurance) || 5;
    const roll = Math.floor(Math.random() * 12) + 1;
    const total = roll + endurance;
    const DC = 16;
    const passed = total >= DC;

    const baseDmg = passed ? 25 : Math.floor(35 + Math.random() * 30);
    const newHp = Math.max(0, (Number(player.current_hp) || 20) - baseDmg);
    await client.query("UPDATE sim_player_character SET current_hp = $1 WHERE id = $2", [newHp, playerId]);

    const { applyPlayerChaosMutation } = await import("../engine/agents/chaosFlowAgent.js");
    const mutation = await applyPlayerChaosMutation(
      client,
      playerId,
      flow?.elementalPower || "Flux",
      1,
      `Suicidal Foot Crossing (${flow?.name})`
    );
    await client.query("COMMIT");
    inTx = false;

    return res.json({
      success: passed,
      method: "ON_FOOT_HAZARD",
      roll,
      total,
      dc: DC,
      damageTaken: baseDmg,
      remainingHp: newHp,
      incapacitated: newHp <= 0,
      mutation,
      narrative: passed
        ? `Against all mortal odds, you stagger across leagues of boiling primordial terrain through ${flow?.name}! Your boots melt and aetheric lightning scars your marrow, dealing ${baseDmg} damage. You collapse on the far border alive, though permanently scarred by ${mutation.name}!`
        : `Disaster strikes within the churning expanse of ${flow?.name}! The sheer raw fury of ${flow?.elementalPower} aether tears through your body, inflicting ${baseDmg} catastrophic damage! You collapse in agonizing spasms on the far border, your vessel violently mutated: ${mutation.name}!`
    });
  } catch (err: any) {
    if (inTx) await client.query("ROLLBACK").catch(() => {});
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});
