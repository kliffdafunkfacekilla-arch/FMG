import { isChaosPeak } from "../../canon/calendar.js";
import type { Db } from "../../deltas/types.js";
import { createStoryline } from "../../story/storylines.js";
import { EPHEMERAL_STATE_SET } from "../../tags/tagInteractionEngine.js";
import type {
  TagCollisionBurg,
  TagCollisionCitizen,
  TagCollisionFactionPair,
  TagCollisionsOutput,
  TagCollisionsSnapshot,
} from "./types.js";

const EPHEMERAL_LIST = Array.from(EPHEMERAL_STATE_SET);

export async function loadTagCollisions(
  client: Db,
  tick: number,
  loreDate: string,
  cruorbusPhase: string,
  isShadowWeek: boolean
): Promise<TagCollisionsSnapshot> {
  const burgsRes = await client.query(
    `SELECT b.burg_id, b.cell_id, b.name,
            COALESCE(b.food, 0)::float8 AS food,
            COALESCE(b.wealth, 0)::float8 AS wealth,
            COALESCE(b.unrest, 0)::float8 AS unrest,
            COALESCE(b.crime_rate, 0)::float8 AS crime_rate,
            COALESCE(b.pop_null, 0)::int AS pop_null,
            COALESCE(b.pop_attuned, 0)::int AS pop_attuned,
            c.faction_id
     FROM sim_burg_economy b
     LEFT JOIN sim_cells c ON c.id = b.cell_id
     WHERE COALESCE(b.pop_null, 0) + COALESCE(b.pop_attuned, 0) > 0
     ORDER BY b.burg_id ASC`
  );

  const burgs: TagCollisionBurg[] = [];
  const firstBurgByFaction = new Map<number, { burgId: number; name: string; cellId: number }>();
  for (const r of burgsRes.rows) {
    const burgId = Number(r.burg_id);
    const cellId = Number(r.cell_id);
    const name = String(r.name || `Burg #${burgId}`);
    burgs.push({
      burgId,
      cellId,
      name,
      food: Number(r.food),
      wealth: Number(r.wealth),
      unrest: Number(r.unrest),
      crimeRate: Number(r.crime_rate),
      popNull: Number(r.pop_null),
      popAttuned: Number(r.pop_attuned),
    });
    const fid = r.faction_id !== null && r.faction_id !== undefined ? Number(r.faction_id) : null;
    if (fid && fid > 0 && !firstBurgByFaction.has(fid)) {
      firstBurgByFaction.set(fid, { burgId, name, cellId });
    }
  }

  const activeBurgSet = new Set<number>(burgs.map((b) => b.burgId));
  const activeBurgIds = Array.from(activeBurgSet);
  const allBurgIds = burgs.map((b) => b.burgId);

  const parRes = activeBurgIds.length > 0
    ? await client.query(
        `SELECT burg_id, name FROM sim_paragons WHERE burg_id = ANY($1::int[])`,
        [activeBurgIds]
      )
    : { rows: [] as any[] };
  const paragonNamesByBurg = new Map<number, Set<string>>();
  for (const r of parRes.rows) {
    const bid = Number(r.burg_id);
    let s = paragonNamesByBurg.get(bid);
    if (!s) {
      s = new Set<string>();
      paragonNamesByBurg.set(bid, s);
    }
    s.add(String(r.name || ""));
  }

  // Single indexed LATERAL scan over idx_pop_civilians_by_burg (~189 * 6 rows in <3ms, zero full-table scans)
  const citizensByBurg = new Map<number, TagCollisionCitizen[]>();
  const citizensNeedingDecay: Array<{ citizenId: number; rawTraits: string[] }> = [];
  if (allBurgIds.length > 0) {
    const citRes = await client.query(
      `SELECT u.bid AS settlement_id, p.citizen_id, COALESCE(p.home_cell_id, 0)::int AS home_cell_id,
              p.name, COALESCE(p.profession, 'Laborer') AS profession,
              COALESCE(p.temper, 'STOIC') AS temper, COALESCE(p.unit_size, 12)::int AS unit_size,
              COALESCE(p.traits, '[]'::jsonb) AS traits
       FROM unnest($1::int[]) AS u(bid)
       CROSS JOIN LATERAL (
         SELECT citizen_id, home_cell_id, name, profession, temper, unit_size, traits
         FROM population_demographics p
         WHERE p.settlement_id = u.bid
           AND p.allegiance_status = 'CIVILIAN'
           AND COALESCE(NULLIF(p.life_stage, ''), 'ADULT') = 'ADULT'
         ORDER BY p.citizen_id ASC
         LIMIT 6
       ) p
       ORDER BY u.bid ASC, p.citizen_id ASC`,
      [allBurgIds]
    );
    const decayList: Array<{ citizenId: number; rawTraits: string[] }> = [];
    for (const r of citRes.rows) {
      const bid = Number(r.settlement_id);
      const cid = Number(r.citizen_id);
      const rawTraits: string[] = Array.isArray(r.traits) ? r.traits.map(String) : [];
      if (
        rawTraits.length > 0 &&
        rawTraits.some((e) => e.startsWith("@exp:") || e.startsWith("@cd:") || EPHEMERAL_STATE_SET.has(e))
      ) {
        decayList.push({ citizenId: cid, rawTraits });
      }
      if (activeBurgSet.has(bid)) {
        let list = citizensByBurg.get(bid);
        if (!list) {
          list = [];
          citizensByBurg.set(bid, list);
        }
        const name = String(r.name || "Citizen");
        const unitSize = Number(r.unit_size) || 12;
        list.push({
          citizenId: cid,
          burgId: bid,
          homeCellId: Number(r.home_cell_id),
          name,
          profession: String(r.profession || "Laborer"),
          temper: String(r.temper || "STOIC"),
          unitSize,
          rawTraits,
          isNotable: unitSize === 1,
          isParagon: paragonNamesByBurg.get(bid)?.has(name) ?? false,
        });
      }
    }
    const decayRes = await client.query(
      `SELECT citizen_id, COALESCE(traits, '[]'::jsonb) AS traits
       FROM population_demographics
       WHERE traits::text LIKE '%@exp:%' OR traits::text LIKE '%@cd:%'
       ORDER BY citizen_id ASC
       LIMIT 1000`
    );
    const seenDecayIds = new Set(decayList.map((d) => d.citizenId));
    for (const r of decayRes.rows) {
      const cid = Number(r.citizen_id);
      if (seenDecayIds.has(cid)) continue;
      const rawTraits: string[] = Array.isArray(r.traits) ? r.traits.map(String) : [];
      if (rawTraits.length > 0) {
        decayList.push({ citizenId: cid, rawTraits });
        seenDecayIds.add(cid);
      }
    }
    decayList.sort((a, b) => a.citizenId - b.citizenId);
    citizensNeedingDecay.push(...decayList);
  }

  const cellTagRes = await client.query(
    `SELECT cell_id, tags FROM sim_cell_tags WHERE z_layer = 0 ORDER BY cell_id ASC`
  );
  const cellTagsByCell = new Map<number, string[]>();
  for (const r of cellTagRes.rows) {
    const arr = Array.isArray(r.tags) ? r.tags.map(String).sort() : [];
    if (arr.length > 0) cellTagsByCell.set(Number(r.cell_id), arr);
  }

  const factionPairs: TagCollisionFactionPair[] = [];
  {
    const [facRes, dipRes] = await Promise.all([
      client.query(`SELECT id, name FROM sim_factions ORDER BY id ASC`),
      client.query(
        `SELECT faction_a_id, faction_b_id, status, COALESCE(tension, 0)::int AS tension
         FROM sim_diplomacy
         ORDER BY faction_a_id ASC, faction_b_id ASC`
      ),
    ]);
    const facNames = new Map<number, string>(
      facRes.rows.map((f: any) => [Number(f.id), String(f.name || `Faction #${f.id}`)])
    );
    for (const d of dipRes.rows) {
      const aId = Number(d.faction_a_id);
      const bId = Number(d.faction_b_id);
      const fb = firstBurgByFaction.get(bId);
      if (!fb || !facNames.has(aId) || !facNames.has(bId)) continue;
      factionPairs.push({
        factionAId: aId,
        factionAName: facNames.get(aId)!,
        factionBId: bId,
        factionBName: facNames.get(bId)!,
        status: String(d.status || "NEUTRAL"),
        tension: Number(d.tension || 0),
        frontierBurgId: fb.burgId,
        frontierBurgName: fb.name,
        frontierCellId: fb.cellId,
      });
    }
  }

  return {
    tick,
    loreDate,
    isChaosPeak: isChaosPeak(cruorbusPhase),
    isShadowWeek,
    burgs,
    citizensByBurg,
    citizensNeedingDecay,
    cellTagsByCell,
    factionPairs,
  };
}

/**
 * Persists auxiliary citizen life history, bidirectional social links, and Story Desk proposals
 * emitted by `stepTagCollisions` inside the PostgreSQL tick transaction.
 */
export async function persistTagCollisionExtras(
  client: Db,
  out: TagCollisionsOutput,
  tick: number
): Promise<void> {
  if (out.lifeEvents.length > 0) {
    await client.query(
      `INSERT INTO sim_life_events (citizen_id, tick, kind, text, other_citizen_id, burg_id)
       SELECT unnest($1::int[]), $2::int, unnest($3::text[]), unnest($4::text[]), unnest($5::int[]), unnest($6::int[])`,
      [
        out.lifeEvents.map((e) => e.citizenId),
        tick,
        out.lifeEvents.map((e) => e.kind),
        out.lifeEvents.map((e) => e.text),
        out.lifeEvents.map((e) => e.otherCitizenId),
        out.lifeEvents.map((e) => e.burgId),
      ]
    );
  }

  if (out.linkUpdates.length > 0) {
    const byCit = new Map<number, any[]>();
    const addLink = (holderId: number, otherId: number, otherName: string, relation: string, trust: number) => {
      let arr = byCit.get(holderId);
      if (!arr) {
        arr = [];
        byCit.set(holderId, arr);
      }
      arr.push({
        targetNpcId: `citizen:${otherId}`,
        citizenId: otherId,
        name: otherName,
        relation,
        relationship: relation,
        trust,
        since: tick,
      });
    };
    for (const lu of out.linkUpdates) {
      addLink(lu.citizenAId, lu.citizenBId, lu.citizenBName, lu.relation, lu.trust);
      addLink(lu.citizenBId, lu.citizenAId, lu.citizenAName, lu.relation, lu.trust);
    }
    const ids = Array.from(byCit.keys()).sort((a, b) => a - b);
    await client.query(
      `UPDATE population_demographics p
       SET social_links = (
         SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
         FROM (
           SELECT elem FROM jsonb_array_elements(COALESCE(p.social_links, '[]'::jsonb)) AS elem
           WHERE NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements(v.new_links) AS nl
             WHERE (elem->>'citizenId') = (nl->>'citizenId')
           )
           UNION ALL
           SELECT jsonb_array_elements(v.new_links) AS elem
         ) merged
       )
       FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::jsonb[]) AS new_links) v
       WHERE p.citizen_id = v.citizen_id`,
      [ids, ids.map((id) => JSON.stringify(byCit.get(id)!))]
    );
  }

  if (out.proposals.length > 0) {
    const countRes = await client.query(
      `SELECT COUNT(*)::int AS c FROM storylines WHERE state IN ('proposed', 'open', 'escalated')`
    );
    let openCount = Number(countRes.rows[0]?.c ?? 0);

    for (const prop of out.proposals.slice(0, 2)) {
      if (openCount >= 45 || (openCount >= 35 && prop.urgency !== "high")) continue;

      const existing = await client.query(
        `SELECT 1 FROM storylines
         WHERE rule_id = $1 AND cell_id = $2 AND state IN ('proposed', 'open', 'escalated')
         LIMIT 1`,
        [prop.ruleId, prop.cellId]
      );
      if (existing.rows.length > 0) continue;

      const created = await createStoryline(client, {
        scale: "thread",
        scope_cells: [prop.cellId],
        cell_id: prop.cellId,
        rx: 50,
        ry: 50,
        z: 0,
        question: prop.question,
        stakes: prop.stakes,
        actor_ids: prop.actorRefs,
        clock_max: 6,
        state: "proposed",
        source: "reaction",
        origin: "reaction",
        rule_id: prop.ruleId,
        why: prop.why,
        facts: prop.actorRefs.map((ref) => ({ kind: "entity", id: ref, summary: ref })),
        hook: {
          rumor: prop.stakes,
          ...(prop.title ? { title: prop.title } : {}),
          ...(prop.tags ? { tags: prop.tags } : {}),
          ...(prop.factionIds ? { factionIds: prop.factionIds } : {}),
        },
        rank_score: prop.urgency === "high" ? 90 : 75,
        createdTick: tick,
      }).catch((err: any) => {
        console.warn("[tagCollisions] createStoryline skipped:", err?.message || err);
        return null;
      });
      if (created) openCount += 1;
    }
  }
}
