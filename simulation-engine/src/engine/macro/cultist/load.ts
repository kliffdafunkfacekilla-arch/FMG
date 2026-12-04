import { dateForTick } from "../../canon/calendar.js";
import type { Db } from "../../deltas/types.js";
import { promoteBatchFromCohorts } from "../../lod/promote.js";
import { sqlShuffle } from "../../rng.js";
import { findNearestCell, getCellCoords, initSpatialCache } from "../../agents/agentMovementHelper.js";
import type { CellPoint, OpposingAgentSnap } from "../shared/agentNav.js";
import type {
  CultistAgentSnapshot,
  CultistGroveSnapshot,
  CultistRecruitCandidate,
  CultistRecruitCitizen,
  CultistRecruitSnapshot,
  CultistsSnapshot,
} from "./step.js";

const TARGET_TOTAL_CULTISTS = 288;
const TARGET_INFILTRATOR_COUNT = 144;

/**
 * Loads Stage 1 recruitment candidates when infiltrator/total counts are below cap, batch-filtering
 * burgs with < 3 existing infiltrators and resolving notable/cohort citizens cleanly.
 */
export async function loadCultistRecruitCandidates(
  client: Db,
  tick: number,
  loreDate: string
): Promise<CultistRecruitSnapshot> {
  const res = await client.query(
    `WITH agent_counts AS (
       SELECT
         COUNT(*) FILTER (WHERE role = 'Cultist')::int AS total_cultists,
         COUNT(*) FILTER (WHERE role = 'Cultist' AND state = 'INFILTRATING')::int AS current_infiltrators
       FROM sim_agents
     ),
     unrest_burgs AS (
       SELECT b.burg_id, b.cell_id, b.wealth, b.unrest, b.name,
              COALESCE((
                SELECT COUNT(*)::int FROM sim_agents a
                WHERE a.role = 'Cultist' AND a.home_burg_id = b.burg_id AND a.state = 'INFILTRATING'
              ), 0) AS inf_cnt,
              ROW_NUMBER() OVER (ORDER BY b.unrest DESC, ${sqlShuffle("b.burg_id")}) AS rn,
              LEAST(10, $1 - ac.current_infiltrators) * 2 AS max_rows
       FROM sim_burg_economy b
       CROSS JOIN agent_counts ac
       WHERE (
           b.unrest >= 15
           OR (
             b.unrest >= 8
             AND EXISTS (
               SELECT 1 FROM sim_cell_tags ct
               WHERE ct.cell_id = b.cell_id AND ct.z_layer = 0
                 AND EXISTS (
                   SELECT 1 FROM unnest(ct.tags) AS t
                   WHERE t = '#ChaosFlowShores' OR t LIKE '#DragonLeys\_%'
                 )
             )
           )
         )
         AND ac.current_infiltrators < $1
         AND ac.total_cultists < $2
     )
     SELECT ub.burg_id, ub.cell_id, ub.wealth, ub.unrest, ub.name, ub.inf_cnt,
            cand.citizen_id, cand.cname, cand.cprof, cand.cspecies,
            cand.cspark, cand.ctemper, cand.cinstinct, cand.cmotivation
     FROM unrest_burgs ub
     LEFT JOIN LATERAL (
       SELECT p.citizen_id, p.name AS cname, p.profession AS cprof, p.species AS cspecies,
              p.spark_tier AS cspark, p.temper AS ctemper, p.instinct AS cinstinct, p.motivation AS cmotivation
       FROM population_demographics p
       WHERE p.settlement_id = ub.burg_id
         AND p.allegiance_status = 'CIVILIAN'
         AND p.life_stage IN ('ADULT', 'ELDER')
         AND COALESCE(p.unit_size, 1) = 1
         AND p.sim_lod = 'ACTIVE'
         AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
       ORDER BY
         CASE WHEN p.traits ?| ARRAY['#ChaosContagion','#PenitentPilgrim','#OverburdenedTaxpayer'] THEN 0 ELSE 1 END,
         CASE WHEN p.temper = 'FANATICAL' THEN 1 WHEN p.temper = 'DESPERATE' THEN 2 WHEN p.temper = 'GREEDY' THEN 3 ELSE 4 END,
         ${sqlShuffle("p.citizen_id")}
       LIMIT 1
     ) cand ON ub.inf_cnt < 3
     WHERE ub.rn <= ub.max_rows
     ORDER BY ub.rn ASC`,
    [TARGET_INFILTRATOR_COUNT, TARGET_TOTAL_CULTISTS]
  );

  if (res.rows.length === 0) {
    return { tick, loreDate, candidates: [] };
  }

  const eligibleBurgs = res.rows.filter((burg: any) => Number(burg.inf_cnt) < 3);
  const existingByBurg = new Map<number, CultistRecruitCitizen>();

  for (const r of eligibleBurgs) {
    if (r.citizen_id != null) {
      existingByBurg.set(Number(r.burg_id), {
        dbCitizenId: Number(r.citizen_id),
        citizenName: String(r.cname),
        profession: String(r.cprof),
        species: String(r.cspecies),
        sparkTier: String(r.cspark || "DORMANT_SPARK"),
        temper: String(r.ctemper || "DESPERATE"),
        instinct: String(r.cinstinct || "WARY"),
        motivation: String(r.cmotivation || ""),
      });
    }
  }

  const missingBurgs = eligibleBurgs.filter((b: any) => !existingByBurg.has(Number(b.burg_id)));
  if (missingBurgs.length > 0) {
    const promotedList = await promoteBatchFromCohorts(
      client as any,
      missingBurgs.map((b: any) => ({
        burgId: Number(b.burg_id),
        cellId: Number(b.cell_id),
        filter: { ageBand: "ADULT", allegiance: "CIVILIAN" },
        slotKey: `cultist:${tick}:${Number(b.burg_id)}`,
        permanent: true,
        workplaceBurgName: String(b.name),
        motivationOverride: `Drawn into shadow inside ${String(b.name)}`,
      })),
      tick
    );
    for (let i = 0; i < missingBurgs.length; i++) {
      const promoted = promotedList[i];
      if (!promoted) continue;
      const burgId = Number(missingBurgs[i]!.burg_id);
      const burgName = String(missingBurgs[i]!.name);
      existingByBurg.set(burgId, {
        dbCitizenId: promoted.citizenId,
        citizenName: promoted.name,
        profession: promoted.profession,
        species: promoted.species,
        sparkTier: promoted.sparkTier || "DORMANT_SPARK",
        temper: promoted.temper || "DESPERATE",
        instinct: promoted.instinct || "WARY",
        motivation: promoted.motivation || `Drawn into shadow inside ${burgName}`,
      });
    }
  }

  const candidates: CultistRecruitCandidate[] = eligibleBurgs.map((burg: any) => {
    const burgId = Number(burg.burg_id);
    return {
      burgId,
      cellId: Number(burg.cell_id),
      wealth: Number(burg.wealth) || 0,
      unrest: Number(burg.unrest) || 0,
      burgName: String(burg.name),
      citizen: existingByBurg.get(burgId) ?? null,
    };
  });

  return { tick, loreDate, candidates };
}

/**
 * Loads sacred groves (with optional sqlChance repair roll), all Cultist/Warden agents, spatial
 * coordinates, and (only when any seal is near collapse) apocalypse logs + burg IDs.
 */
export async function loadCultists(
  client: Db,
  tick: number,
  loreDate: string,
  rechargeClause: string
): Promise<CultistsSnapshot> {
  const isShadowWeek = dateForTick(tick).isShadowfall;

  await initSpatialCache(client);

  const grovesRes = await client.query(`
    SELECT g.id, g.cell_id, g.dragon_name, g.power_domain, g.seal_strength, c.center_x, c.center_y,
           (${rechargeClause})::boolean AS repair_roll
    FROM sim_sacred_groves g
    JOIN sim_cells c ON g.cell_id = c.id
    ORDER BY g.id
  `);
  const groves: CultistGroveSnapshot[] = grovesRes.rows.map((r: any) => ({
    id: Number(r.id),
    cellId: Number(r.cell_id),
    dragonName: String(r.dragon_name),
    powerDomain: String(r.power_domain),
    sealStrength: Number(r.seal_strength) || 0,
    x: parseFloat(r.center_x) || 0,
    y: parseFloat(r.center_y) || 0,
    repairRoll: Boolean(r.repair_roll),
  }));

  const agentsRes = await client.query(`
    SELECT id, name, citizen_name, profession, personality_temper,
           sub_role, home_burg_id, location_cell_id, target_cell_id,
           target_grove_id, role, state, corruption, age_ticks
    FROM sim_agents
    WHERE role IN ('Cultist', 'Warden')
    ORDER BY id ASC
  `);

  const cultists: CultistAgentSnapshot[] = [];
  const wardens: OpposingAgentSnap[] = [];
  for (const r of agentsRes.rows) {
    if (r.role === "Cultist") {
      cultists.push({
        id: Number(r.id),
        name: String(r.name),
        citizenName: r.citizen_name ? String(r.citizen_name) : null,
        profession: r.profession ? String(r.profession) : null,
        temper: r.personality_temper ? String(r.personality_temper) : null,
        subRole: r.sub_role ? String(r.sub_role) : null,
        homeBurgId: r.home_burg_id !== null && r.home_burg_id !== undefined ? Number(r.home_burg_id) : null,
        locationCellId: Number(r.location_cell_id),
        targetCellId: r.target_cell_id !== null && r.target_cell_id !== undefined ? Number(r.target_cell_id) : null,
        targetGroveId: r.target_grove_id !== null && r.target_grove_id !== undefined ? Number(r.target_grove_id) : null,
        state: String(r.state || "INFILTRATING"),
        corruption: Number(r.corruption) || 0,
        ageTicks: Number(r.age_ticks) || 0,
      });
    } else if (r.role === "Warden" && String(r.state || "") !== "SPIRE_CRYPT_VIGIL") {
      wardens.push({
        id: Number(r.id),
        name: String(r.name),
        role: "Warden",
        subRole: r.sub_role ? String(r.sub_role) : null,
        locationCellId: Number(r.location_cell_id),
      });
    }
  }

  const cellCoords: Record<number, CellPoint> = {};
  const addCoord = (cid: number | null) => {
    if (!cid || cellCoords[cid]) return;
    const pt = getCellCoords(cid);
    if (pt) cellCoords[cid] = pt;
  };
  for (const g of groves) addCoord(g.cellId);
  for (const c of cultists) {
    addCoord(c.locationCellId);
    addCoord(c.targetCellId);
  }

  let apocalypseLoggedMessages: string[] = [];
  let allBurgIds: number[] = [];
  const minSeal = groves.reduce((m, g) => Math.min(m, g.sealStrength), 100);
  if (minSeal <= 20) {
    const loggedRes = await client.query(`SELECT message FROM sim_events WHERE type = 'WORLD_ENDING_APOCALYPSE'`);
    apocalypseLoggedMessages = loggedRes.rows.map((r: any) => String(r.message || ""));
    const burgsRes = await client.query(`SELECT burg_id FROM sim_burg_economy ORDER BY burg_id ASC`);
    allBurgIds = burgsRes.rows.map((r: any) => Number(r.burg_id));
  }

  return {
    tick,
    loreDate,
    isShadowWeek,
    groves,
    cultists,
    wardens,
    cellCoords,
    getCoord: getCellCoords,
    findNearestCell,
    apocalypseLoggedMessages,
    allBurgIds,
  };
}
