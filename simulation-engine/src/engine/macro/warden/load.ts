import type { Db } from "../../deltas/types.js";
import { VERGE_COORD } from "../../canon/dragonPrisons.js";
import { promoteBatchFromCohorts } from "../../lod/promote.js";
import { sqlShuffle } from "../../rng.js";
import { findNearestCell, getCellCoords, initSpatialCache } from "../../agents/agentMovementHelper.js";
import type { CellPoint, GroveCoord } from "../shared/agentNav.js";
import {
  planWardenAwakening,
  type CultistTargetSnap,
  type HermitAgentSnapshot,
  type WardenAgentSnapshot,
  type WardenAwakeningCitizen,
  type WardenAwakeningSnapshot,
  type WardenAwakeningWard,
  type WardensSnapshot,
} from "./step.js";

/**
 * Loads rechargeable ward flag + warden count, runs the pure trigger probability, and ONLY when
 * awakening triggers fetches a charged ward & resolves a Sparkborn civilian candidate.
 */
export async function loadWardenAwakening(
  client: Db,
  tick: number,
  loreDate: string,
  opts: { random?: () => number } = {}
): Promise<WardenAwakeningSnapshot> {
  const preRes = await client.query(
    `SELECT
       COUNT(*) FILTER (WHERE role = 'Warden')::int AS current_wardens,
       EXISTS(
         SELECT 1 FROM sim_ancient_path_wards
         WHERE is_charged = false AND ($1 - last_triggered_tick) >= recharge_ticks
       ) AS should_recharge
     FROM sim_agents`,
    [tick]
  );
  const currentWardens = Number(preRes.rows[0]?.current_wardens) || 0;
  const shouldRecharge = Boolean(preRes.rows[0]?.should_recharge);

  const triggered = planWardenAwakening(currentWardens, opts);
  if (!triggered) {
    return { tick, loreDate, shouldRecharge, ward: null, dbCitizen: null };
  }

  const wardRes = await client.query(`
    SELECT w.id, w.cell_id, w.flow_id, w.path_name
    FROM sim_ancient_path_wards w
    WHERE w.is_charged = true
    ORDER BY ${sqlShuffle("w.id")}
    LIMIT 1
  `);
  let ward: WardenAwakeningWard | null = null;
  if (wardRes.rows.length > 0) {
    const wr = wardRes.rows[0];
    ward = {
      id: Number(wr.id),
      cellId: Number(wr.cell_id),
      flowId: wr.flow_id !== null && wr.flow_id !== undefined ? Number(wr.flow_id) : null,
      pathName: String(wr.path_name),
    };
  } else {
    const groveRes = await client.query(`
      SELECT g.id, g.cell_id, g.dragon_name
      FROM sim_sacred_groves g
      WHERE g.seal_strength > 0
      ORDER BY ${sqlShuffle("g.id")}
      LIMIT 1
    `);
    if (groveRes.rows.length === 0) {
      return { tick, loreDate, shouldRecharge, ward: null, dbCitizen: null };
    }
    const gr = groveRes.rows[0];
    ward = {
      id: Number(gr.id),
      cellId: Number(gr.cell_id),
      flowId: Number(gr.id),
      pathName: `Sacred Grove of ${String(gr.dragon_name)}`,
      isSacredGroveFallback: true,
    };
  }

  let candidateRes = await client.query(
    `SELECT citizen_id, name, profession, species, spark_tier, temper, instinct, motivation
     FROM population_demographics p
     WHERE p.spark_tier IN ('CHANNELER', 'ADEPT', 'SENSITIVE', 'DORMANT_SPARK')
       AND p.allegiance_status = 'CIVILIAN'
       AND p.life_stage IN ('ADULT', 'ELDER')
       AND COALESCE(p.unit_size, 1) = 1
       AND p.sim_lod = 'ACTIVE'
       AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
       AND p.settlement_id IN (
         SELECT burg_id FROM sim_burg_economy
         ORDER BY cell_dist2(cell_id, $1) ASC
         LIMIT 10
       )
     ORDER BY
       CASE WHEN p.traits ?| ARRAY['#AwakenedSparkborn','#VoidTouchedMind','#EyelessFlowSight','#BlightedBeastSurvivor'] THEN 0 ELSE 1 END,
       CASE WHEN p.spark_tier = 'ADEPT' THEN 1 WHEN p.spark_tier = 'CHANNELER' THEN 2 ELSE 3 END,
       ${sqlShuffle("p.citizen_id")}
     LIMIT 1`,
    [ward.cellId]
  );

  if (candidateRes.rows.length === 0) {
    candidateRes = await client.query(
      `SELECT citizen_id, name, profession, species, spark_tier, temper, instinct, motivation
       FROM population_demographics p
       WHERE p.spark_tier IN ('CHANNELER', 'ADEPT', 'SENSITIVE', 'DORMANT_SPARK')
         AND p.allegiance_status = 'CIVILIAN'
         AND p.life_stage IN ('ADULT', 'ELDER')
         AND COALESCE(p.unit_size, 1) = 1
         AND p.sim_lod = 'ACTIVE'
         AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
         AND p.settlement_id IN (
           SELECT burg_id FROM sim_burg_economy
           ORDER BY cell_dist2(cell_id, $1) ASC
           LIMIT 30
         )
       ORDER BY
         CASE WHEN p.traits ?| ARRAY['#AwakenedSparkborn','#VoidTouchedMind','#EyelessFlowSight','#BlightedBeastSurvivor'] THEN 0 ELSE 1 END,
         ${sqlShuffle("p.citizen_id")}
       LIMIT 1`,
      [ward.cellId]
    );
  }

  if (candidateRes.rows.length === 0) {
    const cohPick = await client.query(
      `SELECT c.burg_id
       FROM population_cohorts c
       JOIN sim_burg_economy b ON b.burg_id = c.burg_id
       WHERE c.is_null = false AND c.age_band = 'ADULT' AND c.allegiance = 'CIVILIAN' AND c.count > 0
       ORDER BY cell_dist2(b.cell_id, $1) ASC, c.count DESC, c.burg_id ASC
       LIMIT 1`,
      [ward.cellId]
    );
    if (cohPick.rows.length > 0) {
      const [prom] = await promoteBatchFromCohorts(
        client as any,
        [{
          burgId: Number(cohPick.rows[0].burg_id),
          filter: { ageBand: "ADULT", allegiance: "CIVILIAN", isNull: false },
          slotKey: `warden:${tick}:${ward.id}`,
          permanent: true,
        }],
        tick
      );
      if (prom) {
        return {
          tick,
          loreDate,
          shouldRecharge,
          ward,
          dbCitizen: {
            id: prom.citizenId,
            name: prom.name,
            profession: prom.profession,
            species: prom.species,
            sparkTier: prom.sparkTier || "SENSITIVE",
            temper: prom.temper || "STOIC",
            instinct: prom.instinct || "WARY",
            motivation: prom.motivation || "Seeking purpose",
          },
        };
      }
    }
  }

  const r = candidateRes.rows[0];
  const dbCitizen: WardenAwakeningCitizen | null = r
    ? {
        id: Number(r.citizen_id),
        name: String(r.name),
        profession: String(r.profession),
        species: String(r.species),
        sparkTier: String(r.spark_tier || "SENSITIVE"),
        temper: String(r.temper || "STOIC"),
        instinct: String(r.instinct || "WARY"),
        motivation: String(r.motivation || "Seeking purpose"),
      }
    : null;

  return { tick, loreDate, shouldRecharge, ward, dbCitizen };
}

/**
 * Loads all Wardens, Cultists, Mad Hermits, Sacred Groves, ancient path waypoints, and optional
 * hermit wander candidates in 3-4 flat SQL queries.
 */
export async function loadWardens(
  client: Db,
  tick: number,
  loreDate: string
): Promise<WardensSnapshot> {
  await initSpatialCache(client);

  const agentsRes = await client.query(`
    SELECT id, name, citizen_name, profession, personality_temper,
           spark_tier, sub_role, role, location_cell_id, target_cell_id,
           target_grove_id, state, corruption, age_ticks
    FROM sim_agents
    WHERE role IN ('Warden', 'Cultist', 'Mad_Hermit')
    ORDER BY id ASC
  `);

  const wardens: WardenAgentSnapshot[] = [];
  const cultists: CultistTargetSnap[] = [];
  const hermits: HermitAgentSnapshot[] = [];

  for (const r of agentsRes.rows) {
    if (r.role === "Warden") {
      wardens.push({
        id: Number(r.id),
        name: String(r.name),
        citizenName: r.citizen_name ? String(r.citizen_name) : null,
        profession: r.profession ? String(r.profession) : null,
        temper: r.personality_temper ? String(r.personality_temper) : null,
        sparkTier: r.spark_tier ? String(r.spark_tier) : null,
        subRole: r.sub_role ? String(r.sub_role) : null,
        locationCellId: r.location_cell_id !== null && r.location_cell_id !== undefined ? Number(r.location_cell_id) : null,
        targetCellId: r.target_cell_id !== null && r.target_cell_id !== undefined ? Number(r.target_cell_id) : null,
        targetGroveId: r.target_grove_id !== null && r.target_grove_id !== undefined ? Number(r.target_grove_id) : null,
        state: String(r.state || "PATROLLING_FLOW"),
        corruption: Number(r.corruption) || 0,
        ageTicks: Number(r.age_ticks) || 0,
      });
    } else if (r.role === "Cultist") {
      const cid = Number(r.location_cell_id);
      const pt = getCellCoords(cid) || { x: 0, y: 0 };
      cultists.push({
        id: Number(r.id),
        name: String(r.name),
        role: "Cultist",
        subRole: r.sub_role ? String(r.sub_role) : null,
        locationCellId: cid,
        cellId: cid,
        state: String(r.state || "INFILTRATING"),
        targetGroveId: r.target_grove_id !== null && r.target_grove_id !== undefined ? Number(r.target_grove_id) : null,
        x: pt.x,
        y: pt.y,
      });
    } else if (r.role === "Mad_Hermit") {
      hermits.push({
        id: Number(r.id),
        name: String(r.name),
        locationCellId: Number(r.location_cell_id),
        ageTicks: Number(r.age_ticks) || 0,
      });
    }
  }

  const grovesRes = await client.query(`
    SELECT g.id, g.cell_id, g.dragon_name, g.power_domain, g.seal_strength, c.center_x, c.center_y
    FROM sim_sacred_groves g
    JOIN sim_cells c ON g.cell_id = c.id
    ORDER BY g.id ASC
  `);
  const groves: GroveCoord[] = grovesRes.rows.map((r: any) => ({
    id: Number(r.id),
    cellId: Number(r.cell_id),
    dragonName: String(r.dragon_name),
    powerDomain: String(r.power_domain),
    sealStrength: Number(r.seal_strength) || 0,
    x: parseFloat(r.center_x) || 0,
    y: parseFloat(r.center_y) || 0,
  }));

  const flowWaypoints: Record<number, number[]> = {};
  const wardsRes = await client.query(
    `SELECT flow_id, cell_id FROM sim_ancient_path_wards WHERE flow_id IS NOT NULL ORDER BY flow_id ASC, cell_id ASC`
  );
  for (const r of wardsRes.rows) {
    const fid = Number(r.flow_id);
    if (!flowWaypoints[fid]) flowWaypoints[fid] = [];
    flowWaypoints[fid]!.push(Number(r.cell_id));
  }

  const hermitCandidatesByMod: Record<number, number[]> = {};
  const hermitCandidatesById: Record<number, number[]> = {};
  for (const h of hermits) {
    const pt = getCellCoords(h.locationCellId);
    if (!pt) continue;
    const hcRes = await client.query(
      `SELECT id FROM sim_cells
       WHERE elevation >= 20
         AND point(center_x, center_y) <@ box(point($1 - 65, $2 - 65), point($1 + 65, $2 + 65))
         AND ((center_x - $1) * (center_x - $1) + (center_y - $2) * (center_y - $2)) <= 4225
       ORDER BY id ASC`,
      [pt.x, pt.y]
    );
    hermitCandidatesById[h.id] = hcRes.rows.map((r: any) => Number(r.id));
  }

  const cellCoords: Record<number, CellPoint> = {};
  const addCoord = (cid: number | null) => {
    if (!cid || cellCoords[cid]) return;
    const pt = getCellCoords(cid);
    if (pt) cellCoords[cid] = pt;
  };
  for (const g of groves) addCoord(g.cellId);
  addCoord(VERGE_COORD.cell);
  for (const w of wardens) {
    addCoord(w.locationCellId);
    addCoord(w.targetCellId);
  }
  for (const fid of Object.keys(flowWaypoints)) {
    for (const cid of flowWaypoints[Number(fid)]!) addCoord(cid);
  }

  return {
    tick,
    loreDate,
    wardens,
    cultists,
    groves,
    flowWaypoints,
    hermits,
    hermitCandidatesByMod,
    hermitCandidatesById,
    cellCoords,
    getCoord: getCellCoords,
    findNearestCell,
  };
}
