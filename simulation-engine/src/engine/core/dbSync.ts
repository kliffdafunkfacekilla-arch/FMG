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
export async function loadFullWorld(db: Db): Promise<WorldState> {
  return loadWorldSnapshot(db);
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
      urbanTier: Number(b.urban_tier || 1),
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
      ? db.query(`SELECT cell_id, tag FROM sim_cell_tags WHERE cell_id = ANY($1::int[])`, [cellIds])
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
    set.add(String(t.tag));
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
    const cids = Array.from(dirty.cellTags);
    await db.query(`DELETE FROM sim_cell_tags WHERE cell_id = ANY($1::int[]) AND z_layer = 0`, [cids]);
    const insCells: number[] = [];
    const insTags: string[] = [];
    for (const cid of cids) {
      const tags = m.cellTags.get(cid);
      if (!tags) continue;
      for (const t of tags) {
        insCells.push(cid);
        insTags.push(t);
      }
    }
    if (insCells.length > 0) {
      await db.query(
        `INSERT INTO sim_cell_tags (cell_id, z_layer, tag)
         SELECT unnest($1::int[]), 0, unnest($2::text[])
         ON CONFLICT DO NOTHING`,
        [insCells, insTags]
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

  for (const d of deltas) {
    switch (d.kind) {
      case "burg.adjust":
      case "burg.set":
      case "burg.militaryAdjust":
        burgIds.add(d.burgId);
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
      default:
        break;
    }
  }

  const [burgRows, cellRows, tagRows, citRows, agentRows] = await Promise.all([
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
      ? db.query(`SELECT cell_id, tag FROM sim_cell_tags WHERE cell_id = ANY($1::int[]) AND z_layer = 0`, [Array.from(tagCellIds)])
      : Promise.resolve({ rows: [] }),
    citizenIds.size > 0
      ? db.query(`SELECT * FROM population_demographics WHERE citizen_id = ANY($1::int[])`, [Array.from(citizenIds)])
      : Promise.resolve({ rows: [] }),
    agentIds.size > 0
      ? db.query(`SELECT * FROM sim_agents WHERE id = ANY($1::int[])`, [Array.from(agentIds)])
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
      urbanTier: Number(b.urban_tier || 1),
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
    let set = cellTags.get(cid);
    if (!set) {
      set = new Set();
      cellTags.set(cid, set);
    }
    set.add(String(t.tag));
  }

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
        id: null,
        tick: 1,
        year: 1,
        month: 1,
        monthName: "Firstseed",
        dayOfMonth: 1,
        dayOfYear: 1,
        season: "Early Spring",
        moonPhase: "New",
        activeFlow: "",
        dragonDomain: "",
        isShadowWeek: false,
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
      paragons: new Map(),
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
