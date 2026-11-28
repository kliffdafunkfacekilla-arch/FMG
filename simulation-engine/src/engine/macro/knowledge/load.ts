import type { Db } from "../../deltas/types.js";
import { KNOWLEDGE_INTERVAL_DAYS } from "./rules.js";
import type { KnowledgeSnapshot } from "./step.js";

/** Disasters a town can live through and learn from. */
export const DISASTER_EVENT_TYPES = ["BURG_FAMINE", "CHAOS_STORM", "BLIZZARD", "TOWN_BURNED", "ECOLOGICAL_COLLAPSE", "FAMINE_MIGRATION"];

/** Loads factions' knowledge, their towns, and the last 12 days' disasters and trade. */
export async function loadKnowledge(client: Db, tick: number, loreDate: string): Promise<KnowledgeSnapshot> {
  const since = tick - KNOWLEDGE_INTERVAL_DAYS;
  const factions = await client.query(
    `SELECT id, name, COALESCE(knowledge_points, 0)::float8 AS points, knowledge_log AS log FROM sim_factions ORDER BY id`
  );
  const burgs = await client.query(`
    SELECT b.burg_id, c.faction_id, (COALESCE(b.pop_null, 0) + COALESCE(b.pop_attuned, 0))::float8 AS people,
           COALESCE(b.urban_tier, 1)::int AS urban_tier,
           COALESCE((SELECT SUM(i.level) FROM sim_infrastructure i WHERE i.burg_id = b.burg_id AND i.type = 'SCHOOL'), 0)::int AS schools
    FROM sim_burg_economy b
    JOIN sim_cells c ON c.id = b.cell_id
    WHERE c.faction_id IS NOT NULL
    ORDER BY b.burg_id
  `);
  const disasters = await client.query(
    `SELECT DISTINCT burg_id FROM sim_events WHERE tick > $1 AND tick <= $2 AND burg_id IS NOT NULL AND type = ANY($3::text[]) ORDER BY burg_id`,
    [since, tick, DISASTER_EVENT_TYPES]
  );
  const trade = await client.query(
    `SELECT source_faction_id, dest_faction_id, COUNT(*)::int AS n FROM sim_trade_shipments
     WHERE status = 'DELIVERED' AND resolved_tick > $1 AND resolved_tick <= $2
       AND source_faction_id IS NOT NULL AND dest_faction_id IS NOT NULL AND source_faction_id <> dest_faction_id
     GROUP BY 1, 2 ORDER BY 1, 2`,
    [since, tick]
  );
  const diplo = await client.query(`SELECT faction_a_id, faction_b_id, status FROM sim_diplomacy ORDER BY faction_a_id, faction_b_id`);
  return {
    tick,
    loreDate,
    factions: factions.rows.map((r: any) => ({ id: Number(r.id), name: String(r.name || `Faction ${r.id}`), points: Number(r.points) || 0, log: r.log })),
    burgs: burgs.rows.map((r: any) => ({
      burgId: Number(r.burg_id), factionId: Number(r.faction_id) || 0, people: Number(r.people) || 0,
      urbanTier: Number(r.urban_tier) || 1, schools: Number(r.schools) || 0,
    })),
    disasterBurgIds: disasters.rows.map((r: any) => Number(r.burg_id)),
    trade: trade.rows.map((r: any) => ({ sourceFactionId: Number(r.source_faction_id), destFactionId: Number(r.dest_faction_id), deliveries: Number(r.n) || 0 })),
    diplomacy: diplo.rows.map((r: any) => ({ factionAId: Number(r.faction_a_id), factionBId: Number(r.faction_b_id), status: String(r.status || "PEACE") })),
  };
}

/** Knowledge points of every faction (for the steps that apply its boons). */
export async function loadFactionKnowledge(client: Db): Promise<Record<number, number>> {
  const res = await client.query(`SELECT id, COALESCE(knowledge_points, 0)::float8 AS p FROM sim_factions`);
  const out: Record<number, number> = {};
  for (const r of res.rows as any[]) out[Number(r.id)] = Number(r.p) || 0;
  return out;
}
