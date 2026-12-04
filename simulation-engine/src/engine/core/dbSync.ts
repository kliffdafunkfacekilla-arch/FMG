/**
 * Unified PostgreSQL Loader & Incremental Dirty-State Flusher (Phase 3).
 * Bridges PostgreSQL and the pure `reduce(WorldState, Delta[], DirtyTracker)` kernel.
 */

import type { Db, Delta } from "../deltas/types.js";
import { rebuildCohortsFromDemographics } from "../entities/population.js";
import { loadWorldSnapshot } from "../macro/inMemoryDay/loadWorld.js";
import { SPATIAL_BUCKET_SIZE, type WorldSnapshot } from "../macro/inMemoryDay/types.js";
import type { DirtyTracker, WorldState } from "./reduce.js";

/** Loads the complete continental world snapshot into memory. */
export async function loadFullWorld(db: Db, opts?: { forOrchestrator?: boolean }): Promise<WorldState> {
  return loadWorldSnapshot(db, opts);
}

/**
 * Loads a lightweight spatial slice centered on `centerCellId` (plus nearby cells within
 * `radiusWorldUnits`, defaulting to 180) for local tactical/BrutalGM turns without loading all 58k cells.
 */
export async function loadSpatialSlice(
  db: Db,
  centerCellId: number,
  radiusWorldUnits: number = 180
): Promise<WorldState> {
  const centerRes = await db.query(
    `SELECT id, center_x, center_y FROM sim_cells WHERE id = $1 LIMIT 1`,
    [centerCellId]
  );
  const cx = Number(centerRes.rows[0]?.center_x ?? 0);
  const cy = Number(centerRes.rows[0]?.center_y ?? 0);
  const r2 = radiusWorldUnits * radiusWorldUnits;

  const [calRes, cellsRes] = await Promise.all([
    db.query(`SELECT * FROM sim_calendar ORDER BY id DESC LIMIT 1`),
    db.query(
      `SELECT id, center_x, center_y, biome, elevation, base_temp, current_temp, river_id, flux, market_id,
              faction_id, culture_id, religion_id, eco_health, eco_max, eco_plants, eco_prey,
              eco_predators, eco_apex, eco_blight
       FROM sim_cells
       WHERE id = $1 OR ((center_x - $2) * (center_x - $2) + (center_y - $3) * (center_y - $3)) <= $4
       ORDER BY id ASC`,
      [centerCellId, cx, cy, r2]
    ),
  ]);

  const cellIds = cellsRes.rows.map((r: any) => Number(r.id));
  const cellIndexById = new Map<number, number>();
  const n = cellIds.length;
  const cellCenterX = new Float64Array(n);
  const cellCenterY = new Float64Array(n);
  const cellElevation = new Int16Array(n);
  const cellBiome = new Int16Array(n);
  const cellBaseTemp = new Float32Array(n);
  const cellRiverId = new Int32Array(n);
  const cellFlux = new Int32Array(n);
  const cellMarketId = new Int32Array(n);
  const ecoHealth = new Float32Array(n);
  const ecoMax = new Float32Array(n);
  const ecoPlants = new Float32Array(n);
  const ecoPrey = new Float32Array(n);
  const ecoPredators = new Float32Array(n);
  const ecoApex = new Float32Array(n);
  const ecoBlight = new Float32Array(n);
  const currentTemp = new Float32Array(n);
  const factionId = new Int32Array(n);
  const cultureId = new Int32Array(n);
  const religionId = new Int32Array(n);
  const spatialBuckets = new Map<string, number[]>();

  for (let i = 0; i < n; i++) {
    const r = cellsRes.rows[i]!;
    const id = Number(r.id);
    cellIndexById.set(id, i);
    const x = Number(r.center_x ?? 0);
    const y = Number(r.center_y ?? 0);
    cellCenterX[i] = x;
    cellCenterY[i] = y;
    cellElevation[i] = Number(r.elevation ?? 0);
    cellBiome[i] = Number(r.biome ?? 0);
    cellBaseTemp[i] = Number(r.base_temp ?? 15);
    cellRiverId[i] = Number(r.river_id ?? 0);
    cellFlux[i] = Number(r.flux ?? 0);
    cellMarketId[i] = Number(r.market_id ?? 0);
    ecoHealth[i] = Number(r.eco_health ?? 100);
    ecoMax[i] = Number(r.eco_max ?? 100);
    ecoPlants[i] = Number(r.eco_plants ?? 50);
    ecoPrey[i] = Number(r.eco_prey ?? 50);
    ecoPredators[i] = Number(r.eco_predators ?? 10);
    ecoApex[i] = Number(r.eco_apex ?? 5);
    ecoBlight[i] = Number(r.eco_blight ?? 0);
    currentTemp[i] = Number(r.current_temp ?? r.base_temp ?? 15);
    factionId[i] = Number(r.faction_id ?? 0);
    cultureId[i] = Number(r.culture_id ?? 0);
    religionId[i] = Number(r.religion_id ?? 0);
    const bKey = `${Math.floor(x / SPATIAL_BUCKET_SIZE)}:${Math.floor(y / SPATIAL_BUCKET_SIZE)}`;
    const bucket = spatialBuckets.get(bKey);
    if (bucket) bucket.push(id);
    else spatialBuckets.set(bKey, [id]);
  }

  const burgsRes = cellIds.length > 0
    ? await db.query(`SELECT * FROM sim_burg_economy WHERE cell_id = ANY($1::int[]) ORDER BY burg_id ASC`, [cellIds])
    : { rows: [] };
  const burgs = new Map<number, any>();
  const burgIds: number[] = [];
  for (const b of burgsRes.rows) {
    const bid = Number(b.burg_id);
    burgIds.push(bid);
    burgs.set(bid, {
      burgId: bid,
      name: String(b.name || `Burg #${bid}`),
      cellId: Number(b.cell_id),
      parentBurgId: b.parent_burg_id !== null && b.parent_burg_id !== undefined ? Number(b.parent_burg_id) : null,
      upstreamBurgId: b.upstream_burg_id !== null && b.upstream_burg_id !== undefined ? Number(b.upstream_burg_id) : null,
      x: b.x !== null && b.x !== undefined ? Number(b.x) : undefined,
      y: b.y !== null && b.y !== undefined ? Number(b.y) : undefined,
      settlementType: b.settlement_type ?? null,
      isCapital: Boolean(b.is_capital),
      port: Boolean(b.port),
      citadel: Boolean(b.citadel),
      walls: Boolean(b.walls),
      plaza: Boolean(b.plaza),
      temple: Boolean(b.temple),
      shanty: Boolean(b.shanty),
      occupierFactionId: b.occupier_faction_id !== null && b.occupier_faction_id !== undefined ? Number(b.occupier_faction_id) : null,
      occupationTicks: Number(b.occupation_ticks || 0),
      resistanceStrength: Number(b.resistance_strength || 0),
      food: Number(b.food || 0),
      wealth: Number(b.wealth || 0),
      health: Number(b.health ?? 90),
      unrest: Number(b.unrest || 0),
      crimeRate: Number(b.crime_rate || 0),
      rawMaterials: Number(b.raw_materials || 0),
      refinedGoods: Number(b.refined_goods || 0),
      urbanTier: Number(b.urban_tier ?? 1),
      biome: b.biome !== null && b.biome !== undefined ? Number(b.biome) : null,
      architectureType: b.architecture_type ?? null,
      popNull: Number(b.pop_null || 0),
      popAttuned: Number(b.pop_attuned || 0),
      recordUnit: b.record_unit !== null && b.record_unit !== undefined ? Number(b.record_unit) : null,
      popGrowthPool: Number(b.pop_growth_pool || 0),
      popDeparturePool: Number(b.pop_departure_pool || 0),
      speciesDemographics: typeof b.species_demographics === "string" ? b.species_demographics : JSON.stringify(b.species_demographics || {}),
      demographics: b.demographics === null || b.demographics === undefined ? null : typeof b.demographics === "string" ? b.demographics : JSON.stringify(b.demographics),
      militaryForces: b.military_forces === null || b.military_forces === undefined ? null : b.military_forces,
      resourceProfile: b.resource_profile ?? {},
      production: b.production ?? {},
      workforce: b.workforce ?? null,
    });
  }

  const [citsRes, paraRes, agentRes, tagRes] = await Promise.all([
    cellIds.length > 0
      ? db.query(
          `SELECT * FROM population_demographics
           WHERE (home_cell_id = ANY($1::int[]) OR settlement_id = ANY($2::int[]))
             AND allegiance_status NOT IN ('DECEASED', 'DEPARTED')
           ORDER BY citizen_id ASC`,
          [cellIds, burgIds.length > 0 ? burgIds : [-1]]
        )
      : Promise.resolve({ rows: [] }),
    db.query(
      `SELECT * FROM sim_paragons
       WHERE burg_id = ANY($1::int[])
       ORDER BY id ASC`,
      [burgIds.length > 0 ? burgIds : [-1]]
    ),
    cellIds.length > 0
      ? db.query(`SELECT * FROM sim_agents WHERE location_cell_id = ANY($1::int[]) ORDER BY id ASC`, [cellIds])
      : Promise.resolve({ rows: [] }),
    cellIds.length > 0
      ? db.query(`SELECT cell_id, tags FROM sim_cell_tags WHERE cell_id = ANY($1::int[]) AND z_layer = 0`, [cellIds])
      : Promise.resolve({ rows: [] }),
  ]);

  const citizens = new Map<number, any>();
  for (const r of citsRes.rows) {
    const cid = Number(r.citizen_id);
    citizens.set(cid, {
      citizenId: cid,
      settlementId: Number(r.settlement_id || 0),
      homeCellId: Number(r.home_cell_id || centerCellId),
      name: String(r.name || `Citizen #${cid}`),
      profession: String(r.profession || "Commoner"),
      species: String(r.species || "Avian"),
      sparkTier: String(r.spark_tier || "NONE"),
      isNull: Boolean(r.is_null ?? true),
      lifeStage: String(r.life_stage || "ADULT"),
      age: Number(r.age ?? 25),
      temper: String(r.temper || "STOIC"),
      instinct: String(r.instinct || "WARY"),
      motivation: String(r.motivation || ""),
      allegianceStatus: String(r.allegiance_status || "CIVILIAN"),
      unitSize: Math.max(1, Number(r.unit_size || 1)),
      traits: Array.isArray(r.traits) ? r.traits.map(String) : [],
      causeOfDeath: r.cause_of_death ?? null,
    });
  }

  const paragons = new Map<number, any>();
  for (const p of paraRes.rows) {
    const pid = Number(p.id);
    paragons.set(pid, {
      id: pid,
      burgId: p.burg_id !== null && p.burg_id !== undefined ? Number(p.burg_id) : null,
      factionId: p.faction_id !== null && p.faction_id !== undefined ? Number(p.faction_id) : null,
      outlawId: p.outlaw_id !== null && p.outlaw_id !== undefined ? Number(p.outlaw_id) : null,
      domain: p.domain ?? null,
      title: String(p.title || ""),
      name: String(p.name || ""),
      traits: p.traits ?? [],
      want: p.want ?? null,
      flaw: p.flaw ?? null,
      lineWontCross: p.line_wont_cross ?? null,
      corruptionScore: Number(p.corruption_score || 0),
    });
  }

  const agents = new Map<number, any>();
  for (const a of agentRes.rows) {
    const aid = Number(a.id);
    agents.set(aid, {
      id: aid,
      name: String(a.name || ""),
      role: String(a.role || ""),
      subRole: a.sub_role ?? null,
      citizenName: a.citizen_name ?? null,
      profession: a.profession ?? null,
      species: a.species ?? null,
      sparkTier: a.spark_tier ?? null,
      personalityTemper: a.personality_temper ?? null,
      personalityInstinct: a.personality_instinct ?? null,
      motivation: a.motivation ?? null,
      locationCellId: Number(a.location_cell_id || centerCellId),
      targetCellId: a.target_cell_id !== null && a.target_cell_id !== undefined ? Number(a.target_cell_id) : null,
      targetGroveId: a.target_grove_id !== null && a.target_grove_id !== undefined ? Number(a.target_grove_id) : null,
      homeBurgId: a.home_burg_id !== null && a.home_burg_id !== undefined ? Number(a.home_burg_id) : null,
      factionId: a.faction_id !== null && a.faction_id !== undefined ? Number(a.faction_id) : null,
      state: String(a.state || "IDLE"),
      corruption: Number(a.corruption || 0),
      drainedPower: Number(a.drained_power || 0),
      ageTicks: Number(a.age_ticks || 0),
      activePlot: a.active_plot ?? null,
    });
  }

  const cellTags = new Map<number, Set<string>>();
  for (const t of tagRes.rows) {
    const cid = Number(t.cell_id);
    let set = cellTags.get(cid);
    if (!set) {
      set = new Set();
      cellTags.set(cid, set);
    }
    const rawTags = Array.isArray(t.tags) ? t.tags : [];
    for (const tag of rawTags) {
      set.add(String(tag));
    }
  }

  const cal = calRes.rows[0];
  const calendar = {
    id: cal?.id ? Number(cal.id) : null,
    tick: Number(cal?.tick || 1),
    year: Number(cal?.year || 1),
    month: Number(cal?.month || 1),
    monthName: String(cal?.month_name || "Firstseed"),
    dayOfMonth: Number(cal?.day_of_month || 1),
    dayOfYear: Number(cal?.day_of_year || 1),
    season: String(cal?.season || "Early Spring"),
    moonPhase: String(cal?.moon_phase || "New"),
    activeFlow: String(cal?.active_flow || ""),
    dragonDomain: String(cal?.dragon_domain || ""),
    isShadowWeek: Boolean(cal?.is_shadow_week),
  };

  return {
    static: {
      bounds: { minX: 0, maxX: 6125, minY: 0, maxY: 2496 },
      cellIds,
      cellIndexById,
      cellCenterX,
      cellCenterY,
      cellElevation,
      cellBiome,
      cellBaseTemp,
      cellRiverId,
      cellFlux,
      cellMarketId,
      spatialBuckets,
      rivers: new Map(),
      goods: [],
      chaosFlowAnchors: [],
      factionBorders: [],
      cultures: [],
      religions: [],
      tradeDeals: [],
      tradeRoutes: [],
      routeGraphCellIds: new Set(cellIds),
    },
    mutable: {
      calendar,
      ecoHealth,
      ecoMax,
      ecoPlants,
      ecoPrey,
      ecoPredators,
      ecoApex,
      ecoBlight,
      currentTemp,
      factionId,
      cultureId,
      religionId,
      burgs,
      stockpiles: new Map(),
      infrastructure: new Map(),
      activeProjects: [],
      nextProjectId: 1,
      weatherFronts: new Map(),
      nextFrontId: 1,
      chaosZones: new Map(),
      nextChaosZoneId: 1,
      chaosFlows: new Map(),
      factions: new Map(),
      factionUnits: new Map(),
      diplomacy: new Map(),
      paragons,
      outlaws: new Map(),
      lairs: new Map(),
      nextLairId: 1,
      grindCanyons: new Map(),
      nextCanyonId: 1,
      ghostwindDrops: new Map(),
      nextDropId: 1,
      markets: new Map(),
      commodityPrices: new Map(),
      agents,
      nextAgentId: 1,
      groves: new Map(),
      ancientWards: new Map(),
      tradeShipments: new Map(),
      nextShipmentId: 1,
      citizens,
      nextCitizenId: 1,
      cohorts: new Map(),
      cohortCrewCounts: [],
      cellTags,
      npcInstances: new Map(),
      sectorLayers: new Map(),
      events: [],
      nextEventId: 1,
      storylines: new Map(),
      nextStorylineId: 1,
      scheduledEvents: [],
      nextScheduledId: 1,
      overlays: [],
      standing: new Map(),
      cultureCellCounts: new Map(),
      religionCellCounts: new Map(),
    },
  };
}

/**
 * Flushes only the dirty entries tracked in `dirty` back to PostgreSQL using bulk `UNNEST` upserts.
 */
export async function flushDirtyState(
  db: Db,
  state: WorldState,
  dirty: DirtyTracker,
  _sourceStep: string = "core_reduce",
  _tick?: number
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  const m = state.mutable;

  // 1. Dirty Burgs
  if (dirty.burgs.size > 0) {
    const list = Array.from(dirty.burgs)
      .map((id) => m.burgs.get(id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_burg_economy b
         SET food = v.food, wealth = v.wealth, unrest = v.unrest, health = v.health,
             crime_rate = v.crime_rate, raw_materials = v.raw_materials, refined_goods = v.refined_goods,
             pop_null = v.pop_null, pop_attuned = v.pop_attuned, urban_tier = v.urban_tier,
             occupier_faction_id = v.occ, occupation_ticks = v.occ_ticks, resistance_strength = v.res_str,
             pop_growth_pool = v.gp, pop_departure_pool = v.dp,
             name = v.name, military_forces = v.mil, architecture_type = v.arch,
             demographics = v.demo, workforce = v.wf::jsonb, record_unit = v.ru
         FROM unnest(
           $1::int[], $2::int[], $3::int[], $4::int[], $5::int[], $6::real[],
           $7::int[], $8::int[], $9::int[], $10::int[], $11::int[],
           $12::int[], $13::int[], $14::int[], $15::real[], $16::real[],
           $17::text[], $18::text[], $19::text[], $20::text[], $21::text[], $22::int[]
         ) AS v(burg_id, food, wealth, unrest, health, crime_rate, raw_materials, refined_goods, pop_null, pop_attuned, urban_tier, occ, occ_ticks, res_str, gp, dp, name, mil, arch, demo, wf, ru)
         WHERE b.burg_id = v.burg_id
           AND (
             b.food IS DISTINCT FROM v.food OR b.wealth IS DISTINCT FROM v.wealth
             OR b.unrest IS DISTINCT FROM v.unrest OR b.health IS DISTINCT FROM v.health
             OR b.crime_rate IS DISTINCT FROM v.crime_rate OR b.raw_materials IS DISTINCT FROM v.raw_materials
             OR b.refined_goods IS DISTINCT FROM v.refined_goods OR b.pop_null IS DISTINCT FROM v.pop_null
             OR b.pop_attuned IS DISTINCT FROM v.pop_attuned OR b.urban_tier IS DISTINCT FROM v.urban_tier
             OR b.occupier_faction_id IS DISTINCT FROM v.occ OR b.occupation_ticks IS DISTINCT FROM v.occ_ticks
             OR b.resistance_strength IS DISTINCT FROM v.res_str
             OR b.pop_growth_pool IS DISTINCT FROM v.gp OR b.pop_departure_pool IS DISTINCT FROM v.dp
             OR b.name IS DISTINCT FROM v.name OR b.military_forces IS DISTINCT FROM v.mil
             OR b.architecture_type IS DISTINCT FROM v.arch OR b.demographics IS DISTINCT FROM v.demo
             OR b.workforce IS DISTINCT FROM v.wf::jsonb OR b.record_unit IS DISTINCT FROM v.ru
           )`,
        [
          list.map((b) => b.burgId),
          list.map((b) => Math.round(b.food)),
          list.map((b) => Math.round(b.wealth)),
          list.map((b) => Math.round(b.unrest)),
          list.map((b) => Math.round(b.health)),
          list.map((b) => b.crimeRate),
          list.map((b) => Math.round(b.rawMaterials)),
          list.map((b) => Math.round(b.refinedGoods)),
          list.map((b) => Math.round(b.popNull)),
          list.map((b) => Math.round(b.popAttuned)),
          list.map((b) => Math.round(b.urbanTier)),
          list.map((b) => b.occupierFactionId),
          list.map((b) => Math.round(b.occupationTicks)),
          list.map((b) => Math.round(b.resistanceStrength)),
          list.map((b) => b.popGrowthPool),
          list.map((b) => b.popDeparturePool),
          list.map((b) => b.name),
          list.map((b) => (b.militaryForces === null || b.militaryForces === undefined ? null : typeof b.militaryForces === "string" ? b.militaryForces : JSON.stringify(b.militaryForces))),
          list.map((b) => b.architectureType),
          list.map((b) => (b.demographics === null || b.demographics === undefined ? null : typeof b.demographics === "string" ? b.demographics : JSON.stringify(b.demographics))),
          list.map((b) => (b.workforce === null ? null : JSON.stringify(b.workforce))),
          list.map((b) => b.recordUnit),
        ]
      );
      counts.sim_burg_economy = res.rowCount || list.length;
    }
  }

  // 2. Dirty Cells
  if (dirty.cells.size > 0) {
    const idxs: number[] = [];
    const cids: number[] = [];
    for (const cid of dirty.cells) {
      const idx = state.static.cellIndexById.get(cid);
      if (idx !== undefined) {
        idxs.push(idx);
        cids.push(cid);
      }
    }
    if (cids.length > 0) {
      const res = await db.query(
        `UPDATE sim_cells c
         SET eco_health = v.eh, eco_max = v.em, eco_plants = v.ep, eco_prey = v.epr,
             eco_predators = v.epd, eco_apex = v.ea, eco_blight = v.eb, current_temp = v.ct,
             faction_id = v.fid, culture_id = v.cuid, religion_id = v.rid
         FROM unnest(
           $1::int[], $2::real[], $3::real[], $4::real[], $5::real[], $6::real[],
           $7::real[], $8::real[], $9::real[], $10::int[], $11::int[], $12::int[]
         ) AS v(id, eh, em, ep, epr, epd, ea, eb, ct, fid, cuid, rid)
         WHERE c.id = v.id
           AND (
             c.eco_health IS DISTINCT FROM v.eh OR c.eco_max IS DISTINCT FROM v.em
             OR c.eco_plants IS DISTINCT FROM v.ep OR c.eco_prey IS DISTINCT FROM v.epr
             OR c.eco_predators IS DISTINCT FROM v.epd OR c.eco_apex IS DISTINCT FROM v.ea
             OR c.eco_blight IS DISTINCT FROM v.eb OR c.current_temp IS DISTINCT FROM v.ct
             OR c.faction_id IS DISTINCT FROM v.fid OR c.culture_id IS DISTINCT FROM v.cuid
             OR c.religion_id IS DISTINCT FROM v.rid
           )`,
        [
          cids,
          idxs.map((i) => m.ecoHealth[i]!),
          idxs.map((i) => m.ecoMax[i]!),
          idxs.map((i) => m.ecoPlants[i]!),
          idxs.map((i) => m.ecoPrey[i]!),
          idxs.map((i) => m.ecoPredators[i]!),
          idxs.map((i) => m.ecoApex[i]!),
          idxs.map((i) => m.ecoBlight[i]!),
          idxs.map((i) => m.currentTemp[i]!),
          idxs.map((i) => m.factionId[i]!),
          idxs.map((i) => m.cultureId[i]!),
          idxs.map((i) => m.religionId[i]!),
        ]
      );
      counts.sim_cells = res.rowCount || cids.length;
    }
  }

  // 3. Dirty Citizens
  if (dirty.citizens.size > 0) {
    const list = Array.from(dirty.citizens)
      .map((id) => m.citizens.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE population_demographics p
         SET settlement_id = v.settlement_id, home_cell_id = v.home_cell_id,
             allegiance_status = v.status, traits = v.traits::jsonb, cause_of_death = v.cod
         FROM unnest($1::int[], $2::int[], $3::int[], $4::text[], $5::text[], $6::text[])
           AS v(citizen_id, settlement_id, home_cell_id, status, traits, cod)
         WHERE p.citizen_id = v.citizen_id`,
        [
          list.map((c) => c.citizenId),
          list.map((c) => c.settlementId),
          list.map((c) => c.homeCellId),
          list.map((c) => c.allegianceStatus),
          list.map((c) => JSON.stringify(c.traits || [])),
          list.map((c) => c.causeOfDeath),
        ]
      );
      counts.population_demographics = res.rowCount || list.length;
    }
  }

  // 4. Dirty Cell Tags
  if (dirty.cellTags.size > 0) {
    const cids = Array.from(dirty.cellTags).sort((a, b) => a - b);
    const upsertIds: number[] = [];
    const upsertTags: string[] = [];
    const emptyIds: number[] = [];
    for (const cid of cids) {
      const tags = m.cellTags.get(cid);
      if (tags && tags.size > 0) {
        upsertIds.push(cid);
        upsertTags.push(JSON.stringify(Array.from(tags)));
      } else {
        emptyIds.push(cid);
      }
    }
    if (emptyIds.length > 0) {
      await db.query(`DELETE FROM sim_cell_tags WHERE cell_id = ANY($1::int[]) AND z_layer = 0`, [emptyIds]);
    }
    if (upsertIds.length > 0) {
      await db.query(
        `INSERT INTO sim_cell_tags (cell_id, z_layer, tags)
         SELECT unnest($1::int[]), 0, unnest($2::jsonb[])
         ON CONFLICT (cell_id, z_layer) DO UPDATE SET tags = EXCLUDED.tags
         WHERE sim_cell_tags.tags IS DISTINCT FROM EXCLUDED.tags`,
        [upsertIds, upsertTags]
      );
    }
    counts.sim_cell_tags = cids.length;
  }

  // 5. Dirty Agents
  if (dirty.agents.size > 0) {
    const list = Array.from(dirty.agents)
      .map((id) => m.agents.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_agents a
         SET location_cell_id = v.loc, target_cell_id = v.tgt, state = v.state,
             corruption = v.corr, drained_power = v.drained, age_ticks = v.age, active_plot = v.plot
         FROM unnest($1::int[], $2::int[], $3::int[], $4::text[], $5::real[], $6::real[], $7::int[], $8::text[])
           AS v(id, loc, tgt, state, corr, drained, age, plot)
         WHERE a.id = v.id`,
        [
          list.map((a) => a.id),
          list.map((a) => a.locationCellId),
          list.map((a) => a.targetCellId),
          list.map((a) => a.state),
          list.map((a) => a.corruption),
          list.map((a) => a.drainedPower),
          list.map((a) => a.ageTicks),
          list.map((a) => a.activePlot),
        ]
      );
      counts.sim_agents = res.rowCount || list.length;
    }
  }
  if (dirty.deletedAgents.size > 0) {
    await db.query(`DELETE FROM sim_agents WHERE id = ANY($1::int[])`, [Array.from(dirty.deletedAgents)]);
  }

  // 6. New Events
  const newEvents = m.events.slice(dirty.eventStartIdx);
  if (newEvents.length > 0) {
    await db.query(
      `INSERT INTO sim_events (tick, type, message, tier, lore_date, burg_id, cell_id, faction_id, outlaw_id)
       SELECT unnest($1::int[]), unnest($2::text[]), unnest($3::text[]), unnest($4::text[]), unnest($5::text[]),
              unnest($6::int[]), unnest($7::int[]), unnest($8::int[]), unnest($9::int[])`,
      [
        newEvents.map((e) => e.tick),
        newEvents.map((e) => e.type),
        newEvents.map((e) => e.message),
        newEvents.map((e) => e.tier),
        newEvents.map((e) => e.loreDate),
        newEvents.map((e) => e.burgId),
        newEvents.map((e) => e.cellId),
        newEvents.map((e) => e.factionId),
        newEvents.map((e) => e.outlawId),
      ]
    );
    counts.sim_events = newEvents.length;
  }

  // 6b. New Scheduled Events & Map Overlays
  const newScheduled = m.scheduledEvents.slice(dirty.scheduledStartIdx);
  if (newScheduled.length > 0) {
    await db.query(
      `INSERT INTO scheduled_events (due_tick, due_minute, kind, payload, created_tick)
       SELECT unnest($1::int[]), unnest($2::int[]), unnest($3::text[]), unnest($4::jsonb[]), unnest($5::int[])`,
      [
        newScheduled.map((s) => s.dueTick),
        newScheduled.map((s) => s.dueMinute),
        newScheduled.map((s) => s.kind),
        newScheduled.map((s) => JSON.stringify(s.payload || {})),
        newScheduled.map((s) => s.createdTick),
      ]
    );
    counts.scheduled_events = newScheduled.length;
  }

  const newOverlays = m.overlays.slice(dirty.overlayStartIdx);
  if (newOverlays.length > 0) {
    await db.query(
      `INSERT INTO map_overlays (cell_id, rx, ry, z, x, y, object_ref, change, payload, tick, minute, source)
       SELECT unnest($1::int[]), unnest($2::int[]), unnest($3::int[]), unnest($4::int[]),
              unnest($5::int[]), unnest($6::int[]), unnest($7::text[]), unnest($8::text[]),
              unnest($9::jsonb[]), unnest($10::int[]), unnest($11::int[]), unnest($12::text[])`,
      [
        newOverlays.map((o) => o.cellId),
        newOverlays.map((o) => o.rx),
        newOverlays.map((o) => o.ry),
        newOverlays.map((o) => o.z),
        newOverlays.map((o) => o.x ?? null),
        newOverlays.map((o) => o.y ?? null),
        newOverlays.map((o) => o.objectRef ?? null),
        newOverlays.map((o) => o.change),
        newOverlays.map((o) => JSON.stringify(o.payload ?? {})),
        newOverlays.map((o) => o.tick),
        newOverlays.map((o) => o.minute ?? 0),
        newOverlays.map((o) => o.source),
      ]
    );
    counts.map_overlays = newOverlays.length;
  }

  // 6c. Calendar
  if (dirty.calendarDirty) {
    const cal = m.calendar;
    if (cal.id !== null && cal.id > 0) {
      await db.query(
        `UPDATE sim_calendar SET tick = $1, year = $2, month = $3, month_name = $4,
            day_of_month = $5, day_of_year = $6, season = $7, moon_phase = $8,
            active_flow = $9, dragon_domain = $10, is_shadow_week = $11 WHERE id = $12`,
        [cal.tick, cal.year, cal.month, cal.monthName, cal.dayOfMonth, cal.dayOfYear,
          cal.season, cal.moonPhase, cal.activeFlow, cal.dragonDomain, cal.isShadowWeek, cal.id]
      );
    } else {
      await db.query(
        `INSERT INTO sim_calendar (tick, year, month, month_name, day_of_month, day_of_year,
            season, moon_phase, active_flow, dragon_domain, is_shadow_week)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [cal.tick, cal.year, cal.month, cal.monthName, cal.dayOfMonth, cal.dayOfYear,
          cal.season, cal.moonPhase, cal.activeFlow, cal.dragonDomain, cal.isShadowWeek]
      );
    }
    await db.query(
      `INSERT INTO world_clock (id, tick, minute_of_day, running, speed_ms, mode)
       VALUES (1, $1, 0, false, 1500, 'live')
       ON CONFLICT (id) DO UPDATE SET tick = EXCLUDED.tick, updated_at = now()`,
      [cal.tick]
    );
    counts.sim_calendar = 1;
  }

  // 6d. Factions, Faction Units & Diplomacy
  if (dirty.factions.size > 0) {
    const list = Array.from(dirty.factions)
      .map((id) => m.factions.get(id))
      .filter((f): f is NonNullable<typeof f> => Boolean(f));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_factions f SET treasury = v.treasury, fiscal_economy = v.fiscal::jsonb
         FROM unnest($1::bigint[], $2::bigint[], $3::text[]) AS v(id, treasury, fiscal)
         WHERE f.id = v.id AND (f.treasury IS DISTINCT FROM v.treasury OR f.fiscal_economy IS DISTINCT FROM v.fiscal::jsonb)`,
        [
          list.map((f) => f.id),
          list.map((f) => Math.max(0, Math.round(f.treasury))),
          list.map((f) => JSON.stringify(f.fiscalEconomy ?? {})),
        ]
      );
      counts.sim_factions = res.rowCount || 0;
    }
  }

  if (dirty.factionUnits.size > 0) {
    const list = Array.from(dirty.factionUnits)
      .map((id) => m.factionUnits.get(id))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_faction_units u SET count = v.count, status = v.status
         FROM unnest($1::int[], $2::int[], $3::text[]) AS v(id, count, status)
         WHERE u.id = v.id AND (u.count IS DISTINCT FROM v.count OR u.status IS DISTINCT FROM v.status)`,
        [list.map((u) => u.id), list.map((u) => Math.max(0, Math.round(u.count))), list.map((u) => u.status)]
      );
      counts.sim_faction_units = res.rowCount || 0;
    }
  }

  if (dirty.diplomacy.size > 0) {
    const list = Array.from(dirty.diplomacy)
      .map((k) => m.diplomacy.get(k))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
    if (list.length > 0) {
      const res = await db.query(
        `INSERT INTO sim_diplomacy (faction_a_id, faction_b_id, status, tension)
         SELECT unnest($1::int[]), unnest($2::int[]), unnest($3::text[]), unnest($4::int[])
         ON CONFLICT (faction_a_id, faction_b_id) DO UPDATE
         SET status = EXCLUDED.status, tension = EXCLUDED.tension`,
        [
          list.map((d) => d.factionAId),
          list.map((d) => d.factionBId),
          list.map((d) => d.status),
          list.map((d) => Math.round(d.tension)),
        ]
      );
      counts.sim_diplomacy = res.rowCount || list.length;
    }
  }

  // 6e. Paragons (corruption updates + removals)
  if (dirty.paragons.size > 0) {
    const deadIds: number[] = [];
    const aliveList: Array<NonNullable<ReturnType<typeof m.paragons.get>>> = [];
    for (const pid of dirty.paragons) {
      const p = m.paragons.get(pid);
      if (p) aliveList.push(p);
      else deadIds.push(pid);
    }
    if (deadIds.length > 0) {
      await db.query(`DELETE FROM sim_paragons WHERE id = ANY($1::int[])`, [deadIds]);
      await db.query(
        `UPDATE entities SET alive = false, died_tick = COALESCE(died_tick, $2) WHERE ref = ANY($1::text[]) AND alive`,
        [deadIds.map((id) => `paragon:${id}`), m.calendar.tick]
      );
      counts.sim_paragons = (counts.sim_paragons || 0) + deadIds.length;
    }
    if (aliveList.length > 0) {
      const res = await db.query(
        `INSERT INTO sim_paragons (id, burg_id, faction_id, outlaw_id, title, name, traits, corruption_score)
         SELECT * FROM unnest(
           $1::int[], $2::int[], $3::int[], $4::int[], $5::text[], $6::text[], $7::jsonb[], $8::real[]
         )
         ON CONFLICT (id) DO UPDATE SET
           burg_id = EXCLUDED.burg_id,
           faction_id = EXCLUDED.faction_id,
           title = EXCLUDED.title,
           name = EXCLUDED.name,
           corruption_score = EXCLUDED.corruption_score`,
        [
          aliveList.map((p) => p.id),
          aliveList.map((p) => p.burgId),
          aliveList.map((p) => p.factionId),
          aliveList.map((p) => p.outlawId),
          aliveList.map((p) => p.title),
          aliveList.map((p) => p.name),
          aliveList.map((p) => JSON.stringify(p.traits ?? [])),
          aliveList.map((p) => p.corruptionScore),
        ]
      );
      counts.sim_paragons = (counts.sim_paragons || 0) + (res.rowCount || 0);
      await db.query(
        `INSERT INTO entities (ref, kind, name, alive, lod, cell_id, source_table, source_id, created_tick)
         SELECT 'paragon:' || p.id, 'person',
                CASE WHEN p.title IS NOT NULL AND p.title <> '' THEN p.name || ' (' || p.title || ')' ELSE p.name END,
                true, 'macro', b.cell_id, 'sim_paragons', p.id::text, $1::int
         FROM sim_paragons p
         LEFT JOIN sim_burg_economy b ON b.burg_id = p.burg_id
         WHERE p.id = ANY($2::int[])
         ON CONFLICT (ref) DO NOTHING`,
        [m.calendar.tick, aliveList.map((p) => p.id)]
      );
    }
  }

  // 6f. Outlaws, Lairs, Grind Canyons
  if (dirty.outlaws.size > 0) {
    const list = Array.from(dirty.outlaws)
      .map((id) => m.outlaws.get(id))
      .filter((o): o is NonNullable<typeof o> => Boolean(o));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_outlaw_factions o SET wealth = v.wealth, manpower = v.manpower, heat = v.heat
         FROM unnest($1::int[], $2::int[], $3::int[], $4::int[]) AS v(id, wealth, manpower, heat)
         WHERE o.id = v.id`,
        [
          list.map((o) => o.id),
          list.map((o) => Math.max(0, Math.round(o.wealth))),
          list.map((o) => Math.max(0, Math.round(o.manpower))),
          list.map((o) => Math.min(100, Math.max(0, Math.round(o.heat)))),
        ]
      );
      counts.sim_outlaw_factions = res.rowCount || 0;
    }
  }

  if (dirty.deletedLairs.size > 0) {
    const res = await db.query(`DELETE FROM sim_fringe_lairs WHERE id = ANY($1::int[])`, [Array.from(dirty.deletedLairs)]);
    counts.sim_fringe_lairs = (counts.sim_fringe_lairs || 0) + (res.rowCount || 0);
  }
  if (dirty.lairs.size > 0) {
    const list = Array.from(dirty.lairs)
      .filter((id) => !dirty.deletedLairs.has(id))
      .map((id) => m.lairs.get(id))
      .filter((l): l is NonNullable<typeof l> => Boolean(l));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_fringe_lairs l SET heat = v.heat, cell_id = v.cell_id, burg_id = v.burg_id, inventory = v.inv::jsonb
         FROM unnest($1::int[], $2::int[], $3::int[], $4::int[], $5::text[]) AS v(id, heat, cell_id, burg_id, inv)
         WHERE l.id = v.id`,
        [
          list.map((l) => l.id),
          list.map((l) => Math.round(l.heat)),
          list.map((l) => l.cellId),
          list.map((l) => l.burgId),
          list.map((l) => JSON.stringify(l.inventory ?? {})),
        ]
      );
      counts.sim_fringe_lairs = (counts.sim_fringe_lairs || 0) + (res.rowCount || 0);
    }
  }

  if (dirty.canyons.size > 0) {
    const list = Array.from(dirty.canyons)
      .map((id) => m.grindCanyons.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_grind_canyons g
         SET dragonstone_richness = v.richness, stability_ticks_remaining = v.stability, status = v.status, closed_tick = v.closed
         FROM unnest($1::int[], $2::int[], $3::int[], $4::text[], $5::int[]) AS v(id, richness, stability, status, closed)
         WHERE g.id = v.id`,
        [
          list.map((c) => c.id),
          list.map((c) => Math.max(0, Math.round(c.dragonstoneRichness))),
          list.map((c) => Math.round(c.stabilityTicksRemaining)),
          list.map((c) => c.status),
          list.map((c) => c.closedTick),
        ]
      );
      counts.sim_grind_canyons = res.rowCount || 0;
    }
  }

  // 6g. Markets, Commodity Prices, Groves, Ancient Wards, Shipments
  if (dirty.markets.size > 0) {
    const list = Array.from(dirty.markets)
      .map((id) => m.markets.get(id))
      .filter((mk): mk is NonNullable<typeof mk> => Boolean(mk));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_markets m SET goods = v.goods::jsonb
         FROM unnest($1::int[], $2::text[]) AS v(id, goods) WHERE m.id = v.id`,
        [list.map((mk) => mk.id), list.map((mk) => JSON.stringify(mk.goods ?? {}))]
      );
      counts.sim_markets = res.rowCount || 0;
    }
  }

  if (dirty.commodityPrices.size > 0) {
    const list = Array.from(dirty.commodityPrices)
      .map((k) => m.commodityPrices.get(k))
      .filter((cp): cp is NonNullable<typeof cp> => Boolean(cp));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_commodity_prices c
         SET current_price = v.price, global_supply = v.sup, global_demand = v.dem, last_updated_tick = v.tick
         FROM unnest($1::text[], $2::float8[], $3::int[], $4::int[], $5::int[]) AS v(commodity, price, sup, dem, tick)
         WHERE c.commodity = v.commodity`,
        [
          list.map((c) => c.commodity),
          list.map((c) => c.currentPrice),
          list.map((c) => Math.round(c.globalSupply)),
          list.map((c) => Math.round(c.globalDemand)),
          list.map((c) => Math.round(c.lastUpdatedTick)),
        ]
      );
      counts.sim_commodity_prices = res.rowCount || 0;
    }
  }

  if (dirty.groves.size > 0) {
    const list = Array.from(dirty.groves)
      .map((id) => m.groves.get(id))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_sacred_groves g SET seal_strength = v.seal
         FROM unnest($1::int[], $2::real[]) AS v(id, seal)
         WHERE g.id = v.id AND g.seal_strength IS DISTINCT FROM v.seal`,
        [list.map((g) => g.id), list.map((g) => Math.min(100, Math.max(0, g.sealStrength)))]
      );
      counts.sim_sacred_groves = res.rowCount || 0;
    }
  }

  if (dirty.ancientWards.size > 0) {
    const list = Array.from(dirty.ancientWards)
      .map((id) => m.ancientWards.get(id))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_ancient_path_wards w SET is_charged = v.charged, last_triggered_tick = v.tick
         FROM unnest($1::int[], $2::boolean[], $3::int[]) AS v(id, charged, tick) WHERE w.id = v.id`,
        [list.map((w) => w.id), list.map((w) => w.isCharged), list.map((w) => w.lastTriggeredTick)]
      );
      counts.sim_ancient_path_wards = res.rowCount || 0;
    }
  }

  if (dirty.shipments.size > 0) {
    const list = Array.from(dirty.shipments)
      .map((id) => m.tradeShipments.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (list.length > 0) {
      const res = await db.query(
        `UPDATE sim_trade_shipments sh
         SET status = v.status, path_index = v.path_idx, current_cell_id = v.cell,
             eta_ticks = v.eta, resolved_tick = v.res_tick, path_cells = v.path::jsonb
         FROM unnest($1::int[], $2::text[], $3::int[], $4::int[], $5::int[], $6::int[], $7::text[])
           AS v(id, status, path_idx, cell, eta, res_tick, path)
         WHERE sh.id = v.id`,
        [
          list.map((s) => s.id),
          list.map((s) => s.status),
          list.map((s) => s.pathIndex),
          list.map((s) => s.currentCellId),
          list.map((s) => s.etaTicks),
          list.map((s) => s.resolvedTick),
          list.map((s) => JSON.stringify(s.pathCells ?? [])),
        ]
      );
      counts.sim_trade_shipments = res.rowCount || 0;
    }
  }

  // 6h. Standing, Infrastructure, Stockpiles, Ruined Burgs
  if (dirty.standing.size > 0) {
    const list = Array.from(dirty.standing)
      .map((k) => m.standing.get(k))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
    if (list.length > 0) {
      const res = await db.query(
        `INSERT INTO standing (subject_ref, party_ref, value, reasons)
         SELECT unnest($1::text[]), unnest($2::text[]), unnest($3::int[]), unnest($4::jsonb[])
         ON CONFLICT (subject_ref, party_ref) DO UPDATE
         SET value = LEAST(100, GREATEST(-100, EXCLUDED.value)),
             reasons = EXCLUDED.reasons`,
        [
          list.map((s) => s.subjectRef),
          list.map((s) => s.partyRef),
          list.map((s) => Math.min(100, Math.max(-100, Math.round(s.value)))),
          list.map((s) => JSON.stringify(s.reasons.slice(-20))),
        ]
      );
      counts.standing = res.rowCount || list.length;
    }
  }

  if (dirty.infrastructure.size > 0) {
    const list = Array.from(dirty.infrastructure)
      .map((k) => m.infrastructure.get(k))
      .filter((inf): inf is NonNullable<typeof inf> => Boolean(inf));
    if (list.length > 0) {
      const res = await db.query(
        `INSERT INTO sim_infrastructure (burg_id, cell_id, type, level, status)
         SELECT unnest($1::int[]), unnest($2::int[]), unnest($3::text[]), unnest($4::int[]), unnest($5::text[])
         ON CONFLICT (burg_id, type) DO UPDATE
         SET level = EXCLUDED.level, status = EXCLUDED.status`,
        [
          list.map((i) => i.burgId),
          list.map((i) => i.cellId),
          list.map((i) => i.type),
          list.map((i) => Math.max(0, Math.round(i.level))),
          list.map((i) => i.status),
        ]
      );
      counts.sim_infrastructure = res.rowCount || list.length;
    }
  }

  if (dirty.stockpiles.size > 0) {
    const bids = Array.from(dirty.stockpiles).filter((id) => m.stockpiles.has(id));
    if (bids.length > 0) {
      const res = await db.query(
        `INSERT INTO sim_industrial_stockpiles (burg_id, complex_inventory)
         SELECT unnest($1::int[]), unnest($2::text[])
         ON CONFLICT (burg_id) DO UPDATE SET complex_inventory = EXCLUDED.complex_inventory
         WHERE sim_industrial_stockpiles.complex_inventory IS DISTINCT FROM EXCLUDED.complex_inventory`,
        [bids, bids.map((id) => JSON.stringify(m.stockpiles.get(id)!))]
      );
      counts.sim_industrial_stockpiles = res.rowCount || 0;
    }
  }

  if (dirty.ruinedBurgs.size > 0) {
    const stripIds = Array.from(dirty.ruinedBurgs).sort((a, b) => a - b);
    await db.query(`DELETE FROM sim_regional_plots WHERE burg_id = ANY($1::int[])`, [stripIds]);
    await db.query(`DELETE FROM sim_build_projects WHERE burg_id = ANY($1::int[])`, [stripIds]);
    await db.query(`DELETE FROM sim_infrastructure WHERE burg_id = ANY($1::int[])`, [stripIds]);
    await db.query(`DELETE FROM sim_fringe_lairs WHERE burg_id = ANY($1::int[])`, [stripIds]);
    await db.query(`DELETE FROM sim_industrial_stockpiles WHERE burg_id = ANY($1::int[])`, [stripIds]);
  }

  // 7. Rebuild cohorts if citizens moved/changed status
  if (dirty.cohortsDirtyBurgs.size > 0) {
    await rebuildCohortsFromDemographics(db, Array.from(dirty.cohortsDirtyBurgs));
  }

  return counts;
}

/**
 * Loads ONLY the rows referenced by `deltas` into a minimal `WorldState` slice,
 * executing zero unnecessary queries for untouched tables.
 */
export async function loadSliceForDeltas(db: Db, deltas: Delta[]): Promise<WorldState> {
  const burgIds = new Set<number>();
  const cellIds = new Set<number>();
  const tagCellIds = new Set<number>();
  const citizenIds = new Set<number>();
  const agentIds = new Set<number>();
  const factionIds = new Set<number>();
  const factionUnitIds = new Set<number>();
  const paragonIds = new Set<number>();
  const outlawIds = new Set<number>();
  const lairIds = new Set<number>();
  const canyonIds = new Set<number>();
  const marketIds = new Set<number>();
  const commodities = new Set<string>();
  const groveIds = new Set<number>();
  const wardIds = new Set<number>();
  const shipmentIds = new Set<number>();
  const standingSubjects = new Set<string>();
  const infraBurgIds = new Set<number>();

  for (const d of deltas) {
    switch (d.kind) {
      case "burg.adjust":
      case "burg.set":
      case "burg.militaryAdjust":
        burgIds.add(d.burgId);
        break;
      case "infrastructure.adjust":
        infraBurgIds.add(d.burgId);
        break;
      case "cell.adjust":
      case "cell.set":
      case "cell.setFaction":
        cellIds.add(d.cellId);
        break;
      case "ecology.setCells":
        for (const cid of d.cellIds) cellIds.add(cid);
        break;
      case "tags.add":
      case "tags.remove":
        if (d.target.kind === "cell") tagCellIds.add(d.target.cellId);
        else if (d.target.kind === "citizen") citizenIds.add(d.target.citizenId);
        break;
      case "citizen.status":
      case "citizen.move":
        citizenIds.add(d.citizenId);
        break;
      case "agent.update":
      case "agent.remove":
        agentIds.add(d.agentId);
        break;
      case "faction.update":
        factionIds.add(d.factionId);
        break;
      case "factionUnit.update":
        factionUnitIds.add(d.unitId);
        break;
      case "paragon.die":
      case "paragon.setCorruption":
        paragonIds.add(d.paragonId);
        break;
      case "outlawFaction.adjust":
        outlawIds.add(d.outlawId);
        break;
      case "fringeLair.update":
      case "fringeLair.delete":
        lairIds.add(d.lairId);
        break;
      case "grindCanyon.update":
        canyonIds.add(d.canyonId);
        break;
      case "market.setGoods":
        marketIds.add(d.marketId);
        break;
      case "commodity.set":
        commodities.add(d.commodity);
        break;
      case "grove.adjust":
        groveIds.add(d.groveId);
        break;
      case "ancientWard.discharge":
        wardIds.add(d.wardId);
        break;
      case "tradeShipment.update":
        shipmentIds.add(d.shipmentId);
        break;
      case "standing.adjust":
        standingSubjects.add(d.subjectRef);
        break;
      default:
        break;
    }
  }

  const needsCalendar = deltas.some((d) => d.kind === "calendar.set");
  const needsParagonMax = deltas.some((d) => d.kind === "paragon.appoint" && d.paragonId === undefined);
  const [
    burgRows, cellRows, tagRows, citRows, agentRows,
    facRows, fuRows, paraRows, outlawRows, lairRows, canyonRows,
    mktRows, commRows, groveRows, wardRows, shipRows, standRows, infraRows, calRows, paraMaxRows,
  ] = await Promise.all([
    burgIds.size > 0
      ? db.query(`SELECT * FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [Array.from(burgIds)])
      : Promise.resolve({ rows: [] }),
    cellIds.size > 0
      ? db.query(
          `SELECT id, center_x, center_y, biome, elevation, base_temp, current_temp, river_id, flux, market_id,
                  faction_id, culture_id, religion_id, eco_health, eco_max, eco_plants, eco_prey,
                  eco_predators, eco_apex, eco_blight
           FROM sim_cells WHERE id = ANY($1::int[])`,
          [Array.from(cellIds)]
        )
      : Promise.resolve({ rows: [] }),
    tagCellIds.size > 0
      ? db.query(`SELECT cell_id, tags FROM sim_cell_tags WHERE cell_id = ANY($1::int[]) AND z_layer = 0`, [Array.from(tagCellIds)])
      : Promise.resolve({ rows: [] }),
    citizenIds.size > 0
      ? db.query(`SELECT * FROM population_demographics WHERE citizen_id = ANY($1::int[])`, [Array.from(citizenIds)])
      : Promise.resolve({ rows: [] }),
    agentIds.size > 0
      ? db.query(`SELECT * FROM sim_agents WHERE id = ANY($1::int[])`, [Array.from(agentIds)])
      : Promise.resolve({ rows: [] }),
    factionIds.size > 0
      ? db.query(`SELECT * FROM sim_factions WHERE id = ANY($1::int[])`, [Array.from(factionIds)])
      : Promise.resolve({ rows: [] }),
    factionUnitIds.size > 0
      ? db.query(`SELECT * FROM sim_faction_units WHERE id = ANY($1::int[])`, [Array.from(factionUnitIds)])
      : Promise.resolve({ rows: [] }),
    paragonIds.size > 0
      ? db.query(`SELECT * FROM sim_paragons WHERE id = ANY($1::int[])`, [Array.from(paragonIds)])
      : Promise.resolve({ rows: [] }),
    outlawIds.size > 0
      ? db.query(`SELECT * FROM sim_outlaw_factions WHERE id = ANY($1::int[])`, [Array.from(outlawIds)])
      : Promise.resolve({ rows: [] }),
    lairIds.size > 0
      ? db.query(`SELECT * FROM sim_fringe_lairs WHERE id = ANY($1::int[])`, [Array.from(lairIds)])
      : Promise.resolve({ rows: [] }),
    canyonIds.size > 0
      ? db.query(`SELECT * FROM sim_grind_canyons WHERE id = ANY($1::int[])`, [Array.from(canyonIds)])
      : Promise.resolve({ rows: [] }),
    marketIds.size > 0
      ? db.query(`SELECT * FROM sim_markets WHERE id = ANY($1::int[])`, [Array.from(marketIds)])
      : Promise.resolve({ rows: [] }),
    commodities.size > 0
      ? db.query(`SELECT * FROM sim_commodity_prices WHERE commodity = ANY($1::text[])`, [Array.from(commodities)])
      : Promise.resolve({ rows: [] }),
    groveIds.size > 0
      ? db.query(`SELECT * FROM sim_sacred_groves WHERE id = ANY($1::int[])`, [Array.from(groveIds)])
      : Promise.resolve({ rows: [] }),
    wardIds.size > 0
      ? db.query(`SELECT * FROM sim_ancient_path_wards WHERE id = ANY($1::int[])`, [Array.from(wardIds)])
      : Promise.resolve({ rows: [] }),
    shipmentIds.size > 0
      ? db.query(`SELECT * FROM sim_trade_shipments WHERE id = ANY($1::int[])`, [Array.from(shipmentIds)])
      : Promise.resolve({ rows: [] }),
    standingSubjects.size > 0
      ? db.query(`SELECT * FROM standing WHERE subject_ref = ANY($1::text[])`, [Array.from(standingSubjects)])
      : Promise.resolve({ rows: [] }),
    infraBurgIds.size > 0
      ? db.query(`SELECT * FROM sim_infrastructure WHERE burg_id = ANY($1::int[])`, [Array.from(infraBurgIds)])
      : Promise.resolve({ rows: [] }),
    needsCalendar
      ? db.query(`SELECT * FROM sim_calendar ORDER BY id DESC LIMIT 1`)
      : Promise.resolve({ rows: [] }),
    needsParagonMax
      ? db.query(`SELECT COALESCE(MAX(id), 0)::int AS m FROM sim_paragons`)
      : Promise.resolve({ rows: [] }),
  ]);

  const loadedCellIds = cellRows.rows.map((r: any) => Number(r.id));
  const cellIndexById = new Map<number, number>();
  const n = loadedCellIds.length;
  const cellCenterX = new Float64Array(n);
  const cellCenterY = new Float64Array(n);
  const cellElevation = new Int16Array(n);
  const cellBiome = new Int16Array(n);
  const cellBaseTemp = new Float32Array(n);
  const cellRiverId = new Int32Array(n);
  const cellFlux = new Int32Array(n);
  const cellMarketId = new Int32Array(n);
  const ecoHealth = new Float32Array(n);
  const ecoMax = new Float32Array(n);
  const ecoPlants = new Float32Array(n);
  const ecoPrey = new Float32Array(n);
  const ecoPredators = new Float32Array(n);
  const ecoApex = new Float32Array(n);
  const ecoBlight = new Float32Array(n);
  const currentTemp = new Float32Array(n);
  const factionId = new Int32Array(n);
  const cultureId = new Int32Array(n);
  const religionId = new Int32Array(n);

  for (let i = 0; i < n; i++) {
    const r = cellRows.rows[i]!;
    cellIndexById.set(Number(r.id), i);
    cellCenterX[i] = Number(r.center_x ?? 0);
    cellCenterY[i] = Number(r.center_y ?? 0);
    cellElevation[i] = Number(r.elevation ?? 0);
    cellBiome[i] = Number(r.biome ?? 0);
    cellBaseTemp[i] = Number(r.base_temp ?? 15);
    cellRiverId[i] = Number(r.river_id ?? 0);
    cellFlux[i] = Number(r.flux ?? 0);
    cellMarketId[i] = Number(r.market_id ?? 0);
    ecoHealth[i] = Number(r.eco_health ?? 100);
    ecoMax[i] = Number(r.eco_max ?? 100);
    ecoPlants[i] = Number(r.eco_plants ?? 50);
    ecoPrey[i] = Number(r.eco_prey ?? 50);
    ecoPredators[i] = Number(r.eco_predators ?? 10);
    ecoApex[i] = Number(r.eco_apex ?? 5);
    ecoBlight[i] = Number(r.eco_blight ?? 0);
    currentTemp[i] = Number(r.current_temp ?? r.base_temp ?? 15);
    factionId[i] = Number(r.faction_id ?? 0);
    cultureId[i] = Number(r.culture_id ?? 0);
    religionId[i] = Number(r.religion_id ?? 0);
  }

  const burgs = new Map<number, any>();
  for (const b of burgRows.rows) {
    const bid = Number(b.burg_id);
    burgs.set(bid, {
      burgId: bid,
      name: String(b.name || `Burg #${bid}`),
      cellId: Number(b.cell_id),
      parentBurgId: b.parent_burg_id !== null && b.parent_burg_id !== undefined ? Number(b.parent_burg_id) : null,
      upstreamBurgId: b.upstream_burg_id !== null && b.upstream_burg_id !== undefined ? Number(b.upstream_burg_id) : null,
      settlementType: b.settlement_type ?? null,
      isCapital: Boolean(b.is_capital),
      port: Boolean(b.port),
      citadel: Boolean(b.citadel),
      walls: Boolean(b.walls),
      plaza: Boolean(b.plaza),
      temple: Boolean(b.temple),
      shanty: Boolean(b.shanty),
      occupierFactionId: b.occupier_faction_id !== null && b.occupier_faction_id !== undefined ? Number(b.occupier_faction_id) : null,
      occupationTicks: Number(b.occupation_ticks || 0),
      resistanceStrength: Number(b.resistance_strength || 0),
      food: Number(b.food || 0),
      wealth: Number(b.wealth || 0),
      health: Number(b.health ?? 90),
      unrest: Number(b.unrest || 0),
      crimeRate: Number(b.crime_rate || 0),
      rawMaterials: Number(b.raw_materials || 0),
      refinedGoods: Number(b.refined_goods || 0),
      urbanTier: Number(b.urban_tier ?? 1),
      biome: b.biome !== null && b.biome !== undefined ? Number(b.biome) : null,
      architectureType: b.architecture_type ?? null,
      popNull: Number(b.pop_null || 0),
      popAttuned: Number(b.pop_attuned || 0),
      recordUnit: b.record_unit !== null && b.record_unit !== undefined ? Number(b.record_unit) : null,
      popGrowthPool: Number(b.pop_growth_pool || 0),
      popDeparturePool: Number(b.pop_departure_pool || 0),
      speciesDemographics: typeof b.species_demographics === "string" ? b.species_demographics : JSON.stringify(b.species_demographics || {}),
      demographics: b.demographics === null || b.demographics === undefined ? null : typeof b.demographics === "string" ? b.demographics : JSON.stringify(b.demographics),
      militaryForces: b.military_forces === null || b.military_forces === undefined ? null : b.military_forces,
      resourceProfile: b.resource_profile ?? {},
      production: b.production ?? {},
      workforce: b.workforce ?? null,
    });
  }

  const citizens = new Map<number, any>();
  for (const r of citRows.rows) {
    const cid = Number(r.citizen_id);
    citizens.set(cid, {
      citizenId: cid,
      settlementId: Number(r.settlement_id || 0),
      homeCellId: Number(r.home_cell_id || 0),
      name: String(r.name || `Citizen #${cid}`),
      profession: String(r.profession || "Commoner"),
      species: String(r.species || "Wolf-Kin"),
      sparkTier: String(r.spark_tier || "NONE"),
      isNull: Boolean(r.is_null ?? true),
      lifeStage: String(r.life_stage || "ADULT"),
      age: Number(r.age ?? 25),
      temper: String(r.temper || "STOIC"),
      instinct: String(r.instinct || "WARY"),
      motivation: String(r.motivation || ""),
      allegianceStatus: String(r.allegiance_status || "CIVILIAN"),
      unitSize: Math.max(1, Number(r.unit_size || 1)),
      traits: Array.isArray(r.traits) ? r.traits.map(String) : [],
      causeOfDeath: r.cause_of_death ?? null,
    });
  }

  const agents = new Map<number, any>();
  for (const a of agentRows.rows) {
    const aid = Number(a.id);
    agents.set(aid, {
      id: aid,
      name: String(a.name || ""),
      role: String(a.role || ""),
      subRole: a.sub_role ?? null,
      citizenName: a.citizen_name ?? null,
      profession: a.profession ?? null,
      species: a.species ?? null,
      sparkTier: a.spark_tier ?? null,
      personalityTemper: a.personality_temper ?? null,
      personalityInstinct: a.personality_instinct ?? null,
      motivation: a.motivation ?? null,
      locationCellId: Number(a.location_cell_id || 0),
      targetCellId: a.target_cell_id !== null && a.target_cell_id !== undefined ? Number(a.target_cell_id) : null,
      targetGroveId: a.target_grove_id !== null && a.target_grove_id !== undefined ? Number(a.target_grove_id) : null,
      homeBurgId: a.home_burg_id !== null && a.home_burg_id !== undefined ? Number(a.home_burg_id) : null,
      factionId: a.faction_id !== null && a.faction_id !== undefined ? Number(a.faction_id) : null,
      state: String(a.state || "IDLE"),
      corruption: Number(a.corruption || 0),
      drainedPower: Number(a.drained_power || 0),
      ageTicks: Number(a.age_ticks || 0),
      activePlot: a.active_plot ?? null,
    });
  }

  const cellTags = new Map<number, Set<string>>();
  for (const t of tagRows.rows) {
    const cid = Number(t.cell_id);
    const arr = Array.isArray(t.tags) ? t.tags.map(String) : [];
    if (arr.length > 0) cellTags.set(cid, new Set(arr));
  }

  const factions = new Map<number, any>();
  for (const f of facRows.rows) {
    factions.set(Number(f.id), {
      id: Number(f.id),
      name: String(f.name || ""),
      cultureId: f.culture_id !== null && f.culture_id !== undefined ? Number(f.culture_id) : null,
      treasury: Number(f.treasury || 0),
      fiscalEconomy: f.fiscal_economy ?? {},
    });
  }

  const factionUnits = new Map<number, any>();
  for (const u of fuRows.rows) {
    factionUnits.set(Number(u.id), {
      id: Number(u.id),
      factionId: Number(u.faction_id),
      count: Number(u.count || 0),
      status: String(u.status || "ACTIVE"),
    });
  }

  const paragons = new Map<number, any>();
  for (const p of paraRows.rows) {
    paragons.set(Number(p.id), {
      id: Number(p.id),
      burgId: p.burg_id !== null && p.burg_id !== undefined ? Number(p.burg_id) : null,
      factionId: p.faction_id !== null && p.faction_id !== undefined ? Number(p.faction_id) : null,
      outlawId: p.outlaw_id !== null && p.outlaw_id !== undefined ? Number(p.outlaw_id) : null,
      domain: p.domain ?? null,
      title: String(p.title || ""),
      name: String(p.name || ""),
      traits: p.traits ?? [],
      want: p.want ?? null,
      flaw: p.flaw ?? null,
      lineWontCross: p.line_wont_cross ?? null,
      corruptionScore: Number(p.corruption_score || 0),
    });
  }

  const outlaws = new Map<number, any>();
  for (const o of outlawRows.rows) {
    outlaws.set(Number(o.id), {
      id: Number(o.id),
      name: String(o.name || ""),
      type: String(o.type || ""),
      originCellId: o.origin_cell_id !== null && o.origin_cell_id !== undefined ? Number(o.origin_cell_id) : null,
      originBurgId: o.origin_burg_id !== null && o.origin_burg_id !== undefined ? Number(o.origin_burg_id) : null,
      manpower: Number(o.manpower || 0),
      wealth: Number(o.wealth || 0),
      heat: Number(o.heat || 0),
      workerGroups: Number(o.worker_groups || 0),
    });
  }

  const lairs = new Map<number, any>();
  for (const l of lairRows.rows) {
    lairs.set(Number(l.id), {
      id: Number(l.id),
      factionId: Number(l.faction_id),
      cellId: Number(l.cell_id),
      burgId: l.burg_id !== null && l.burg_id !== undefined ? Number(l.burg_id) : null,
      lairType: String(l.lair_type || ""),
      manpower: Number(l.manpower || 0),
      heat: Number(l.heat || 0),
      inventory: (l.inventory && typeof l.inventory === "object" ? l.inventory : {}) as Record<string, number>,
    });
  }

  const grindCanyons = new Map<number, any>();
  for (const c of canyonRows.rows) {
    grindCanyons.set(Number(c.id), {
      id: Number(c.id),
      name: String(c.name || ""),
      cellId: Number(c.cell_id),
      dragonName: String(c.dragon_name || ""),
      dragonDomain: String(c.dragon_domain || ""),
      dragonstoneRichness: Number(c.dragonstone_richness || 0),
      stabilityTicksRemaining: Number(c.stability_ticks_remaining || 0),
      status: String(c.status || "OPEN") as "OPEN" | "COLLAPSING" | "SEALED",
      minerCrewName: String(c.miner_crew_name || ""),
      closedTick: c.closed_tick !== null && c.closed_tick !== undefined ? Number(c.closed_tick) : null,
    });
  }

  const markets = new Map<number, any>();
  for (const mk of mktRows.rows) {
    markets.set(Number(mk.id), {
      id: Number(mk.id),
      centerBurgId: Number(mk.center_burg_id),
      goods: mk.goods ?? {},
    });
  }

  const commodityPrices = new Map<string, any>();
  for (const cp of commRows.rows) {
    commodityPrices.set(String(cp.commodity), {
      commodity: String(cp.commodity),
      basePrice: Number(cp.base_price || 1),
      currentPrice: Number(cp.current_price || 1),
      globalSupply: Number(cp.global_supply || 0),
      globalDemand: Number(cp.global_demand || 0),
      lastUpdatedTick: Number(cp.last_updated_tick || 0),
    });
  }

  const groves = new Map<number, any>();
  for (const g of groveRows.rows) {
    groves.set(Number(g.id), {
      id: Number(g.id),
      cellId: Number(g.cell_id),
      dragonName: String(g.dragon_name || ""),
      powerDomain: String(g.power_domain || ""),
      sealStrength: Number(g.seal_strength || 100),
    });
  }

  const ancientWards = new Map<number, any>();
  for (const w of wardRows.rows) {
    ancientWards.set(Number(w.id), {
      id: Number(w.id),
      cellId: Number(w.cell_id),
      flowId: w.flow_id !== null && w.flow_id !== undefined ? Number(w.flow_id) : null,
      pathName: String(w.path_name || ""),
      isCharged: Boolean(w.is_charged),
      lastTriggeredTick: Number(w.last_triggered_tick || 0),
      rechargeTicks: Number(w.recharge_ticks || 0),
    });
  }

  const tradeShipments = new Map<number, any>();
  for (const s of shipRows.rows) {
    tradeShipments.set(Number(s.id), {
      id: Number(s.id),
      sourceBurgId: Number(s.source_burg_id),
      destBurgId: Number(s.dest_burg_id),
      sourceFactionId: Number(s.source_faction_id),
      destFactionId: Number(s.dest_faction_id),
      transportMode: s.transport_mode,
      goodId: Number(s.good_id),
      goodKey: String(s.good_key || ""),
      goodName: String(s.good_name || ""),
      quantity: Number(s.quantity || 1),
      unitPrice: Number(s.unit_price || 1),
      totalGold: Number(s.total_gold || 0),
      tariffGold: Number(s.tariff_gold || 0),
      carriageWeight: Number(s.carriage_weight || 1),
      merchantCitizenId: Number(s.merchant_citizen_id || 0),
      crewCitizenIds: Array.isArray(s.crew_citizen_ids) ? s.crew_citizen_ids.map(Number) : [],
      guardCount: Number(s.guard_count || 0),
      pathCells: Array.isArray(s.path_cells) ? s.path_cells.map(Number) : [],
      pathIndex: Number(s.path_index || 0),
      currentCellId: Number(s.current_cell_id || 0),
      status: String(s.status || "IN_TRANSIT"),
      dispatchedTick: Number(s.dispatched_tick || 0),
      etaTicks: Number(s.eta_ticks || 1),
      resolvedTick: s.resolved_tick !== null && s.resolved_tick !== undefined ? Number(s.resolved_tick) : null,
    });
  }

  const standing = new Map<string, any>();
  for (const st of standRows.rows) {
    const sr = String(st.subject_ref);
    const pr = String(st.party_ref);
    standing.set(`${sr}\0${pr}`, {
      subjectRef: sr,
      partyRef: pr,
      value: Number(st.value || 0),
      reasons: Array.isArray(st.reasons) ? st.reasons : [],
    });
  }

  const infrastructure = new Map<string, any>();
  for (const inf of infraRows.rows) {
    const bid = Number(inf.burg_id);
    const typ = String(inf.type);
    infrastructure.set(`${bid}:${typ}`, {
      burgId: bid,
      cellId: Number(inf.cell_id),
      type: typ,
      level: Number(inf.level || 0),
      status: String(inf.status || "ACTIVE"),
    });
  }

  const calRow = (calRows as any)?.rows?.[0];
  return {
    static: {
      bounds: { minX: 0, maxX: 6125, minY: 0, maxY: 2496 },
      cellIds: loadedCellIds,
      cellIndexById,
      cellCenterX,
      cellCenterY,
      cellElevation,
      cellBiome,
      cellBaseTemp,
      cellRiverId,
      cellFlux,
      cellMarketId,
      spatialBuckets: new Map(),
      rivers: new Map(),
      goods: [],
      chaosFlowAnchors: [],
      factionBorders: [],
      cultures: [],
      religions: [],
      tradeDeals: [],
      tradeRoutes: [],
      routeGraphCellIds: new Set(loadedCellIds),
    },
    mutable: {
      calendar: {
        id: calRow?.id ? Number(calRow.id) : null,
        tick: Number(calRow?.tick ?? 1),
        year: Number(calRow?.year ?? 1),
        month: Number(calRow?.month ?? 1),
        monthName: String(calRow?.month_name ?? "Firstseed"),
        dayOfMonth: Number(calRow?.day_of_month ?? 1),
        dayOfYear: Number(calRow?.day_of_year ?? 1),
        season: String(calRow?.season ?? "Early Spring"),
        moonPhase: String(calRow?.moon_phase ?? "New"),
        activeFlow: String(calRow?.active_flow ?? ""),
        dragonDomain: String(calRow?.dragon_domain ?? ""),
        isShadowWeek: Boolean(calRow?.is_shadow_week ?? false),
      },
      ecoHealth,
      ecoMax,
      ecoPlants,
      ecoPrey,
      ecoPredators,
      ecoApex,
      ecoBlight,
      currentTemp,
      factionId,
      cultureId,
      religionId,
      burgs,
      stockpiles: new Map(),
      infrastructure,
      activeProjects: [],
      nextProjectId: 1,
      weatherFronts: new Map(),
      nextFrontId: 1,
      chaosZones: new Map(),
      nextChaosZoneId: 1,
      chaosFlows: new Map(),
      factions,
      factionUnits,
      diplomacy: new Map(),
      paragons,
      ...(needsParagonMax ? { _paragonMaxId: Number((paraMaxRows as any)?.rows?.[0]?.m ?? 0) } : {}),
      outlaws,
      lairs,
      nextLairId: 1,
      grindCanyons,
      nextCanyonId: 1,
      ghostwindDrops: new Map(),
      nextDropId: 1,
      markets,
      commodityPrices,
      agents,
      nextAgentId: 1,
      groves,
      ancientWards,
      tradeShipments,
      nextShipmentId: 1,
      citizens,
      nextCitizenId: 1,
      cohorts: new Map(),
      cohortCrewCounts: [],
      cellTags,
      npcInstances: new Map(),
      sectorLayers: new Map(),
      events: [],
      nextEventId: 1,
      storylines: new Map(),
      nextStorylineId: 1,
      scheduledEvents: [],
      nextScheduledId: 1,
      overlays: [],
      standing,
      cultureCellCounts: new Map(),
      religionCellCounts: new Map(),
    },
  };
}
