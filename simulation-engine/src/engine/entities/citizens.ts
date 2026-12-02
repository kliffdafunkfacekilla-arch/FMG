/**
 * The citizen records follow the people (docs/CITIZEN_LEDGER_PLAN.md, stage 2). Every change the town step makes
 * to its people is made to specific citizens here, and the trade groups (`population_cohorts`) are moved by the
 * same citizens' buckets, so the groups stay the sum of the records:
 *
 * - births: a new citizen, born in its town to two of its citizens, in the trade the town needs;
 * - deaths and departures: chosen citizens are marked (the old first for deaths, the poor for famine, the
 *   desperate and bitter for leaving), soldiers drafted are marked SOLDIER;
 * - recruits: a worker moves to the town that paid for it and takes up the trade it was hired for;
 * - retraining: chosen workers change trade;
 * - founding a satellite: its founders move there.
 *
 * A record is one worker of (about) 12 people. A request is in people: when the citizens chosen hold R people
 * for a request of P, the difference P - R goes into the town's departure pool, the people already gone from the
 * headcount but not yet from the records. So the headcount stays equal to the records less that pool, exactly.
 *
 * Notables (citizens with their own entity) live outside the trade groups: choosing one moves no group.
 * Citizens a focused region has promoted (promoted_slots) belong to the micro layer while there and are never chosen.
 */
import type { Db } from "../deltas/types.js";
import { adjustCohortsBatch, type CohortKey } from "./population.js";
import { DEFAULT_SPECIES } from "../canon/species.js";
import { WORKER_SIZE } from "../macro/burgOperations/housing.js";
import { getWorkplaceForProfession } from "../economy/goodCatalog.js";
import { familyName, loadTownNameBooks } from "../names/names.js";
import { deriveCitizenMotives } from "../rpg/paragonMotives.js";

export type RetireReason = "death" | "famine" | "departure" | "soldier" | "recruit";

export interface RetireRequest {
  burgId: number;
  people: number;
  /** Why they go; who is chosen follows from it. Absent: departure. */
  reason?: RetireReason | undefined;
  /** recruit: the town the worker moves to, and the trade it takes up there. */
  toBurgId?: number | undefined;
  trade?: string | undefined;
}

/** A working-age citizen at home, as the choosers see it. */
export interface Candidate {
  citizenId: number;
  burgId: number;
  species: string;
  profession: string;
  lifeStage: string;
  sparkTier: string;
  isNull: boolean;
  unitSize: number;
  age: number;
  temper: string;
  instinct: string;
  notable: boolean;
}

const TEMPERS = ["GREEDY", "FANATICAL", "DESPERATE", "SCHOLARLY", "STOIC", "VENGEFUL", "COMPASSIONATE", "CURIOUS"];
const INSTINCTS = ["WARY", "CURIOUS", "AGGRESSIVE", "FEARFUL", "DEVOUT"];

const POOR_TRADES = /laborer|labourer|farm hand|beggar|drudge|porter|scavenger|rag|herder|gleaner/i;
const FIGHTING_TRADES = /watch|guard|sentry|soldier|militia|hunter|mercenar|armorer|bowyer|blacksmith/i;
const RESTLESS_TEMPERS = new Set(["DESPERATE", "BITTER", "VENGEFUL", "GREEDY"]);
const MARTIAL_TEMPERS = new Set(["VENGEFUL", "FANATICAL", "STOIC"]);

/** A deterministic 0..1 per citizen and day, to break ties without always choosing the same citizen. */
export function citizenJitter(citizenId: number, tick: number): number {
  let h = (citizenId * 2654435761 + tick * 40503) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** How fitting a citizen is to be the one who goes, for a reason (higher goes first). Pure. */
export function departureScore(c: Candidate, reason: RetireReason, tick: number, trade?: string): number {
  const j = citizenJitter(c.citizenId, tick);
  switch (reason) {
    case "death":
      // The old (and so the frail) first.
      return (c.lifeStage === "ELDER" ? 100 : 0) + c.age + j;
    case "famine":
      // The poor go hungry first, then the old.
      return (POOR_TRADES.test(c.profession) ? 100 : 0) + (c.lifeStage === "ELDER" ? 40 : 0) + c.age / 4 + j * 10;
    case "departure":
      // The desperate and the bitter leave; the fearful follow.
      return (RESTLESS_TEMPERS.has(c.temper) ? 50 : 0) + (c.instinct === "FEARFUL" ? 20 : 0) + (POOR_TRADES.test(c.profession) ? 10 : 0) + j * 30;
    case "soldier":
      // Young fighters: those in fighting trades, the aggressive, the martial; never elders if there are others.
      return (c.lifeStage === "ELDER" ? -200 : 0) + (FIGHTING_TRADES.test(c.profession) ? 40 : 0)
        + (c.instinct === "AGGRESSIVE" ? 25 : 0) + (MARTIAL_TEMPERS.has(c.temper) ? 10 : 0) - Math.abs(c.age - 25) + j * 10;
    case "recruit":
      // A worker the town can spare: the labourers first, those already in the hired trade before them.
      return (c.lifeStage === "ELDER" ? -200 : 0) + (trade && c.profession === trade ? 60 : 0) + (POOR_TRADES.test(c.profession) ? 40 : 0) + j * 20;
  }
}

/**
 * Chooses citizens for each request, in order, never one twice: per request, as many whole workers as the people
 * asked (rounded), best fitting first. Pure.
 */
export function chooseCitizens(
  candidatesByBurg: Map<number, Candidate[]>,
  reqs: RetireRequest[],
  tick: number
): Array<{ req: RetireRequest; chosen: Candidate[] }> {
  const taken = new Set<number>();
  const out: Array<{ req: RetireRequest; chosen: Candidate[] }> = [];
  for (const req of reqs) {
    const reason = req.reason || "departure";
    const pool = (candidatesByBurg.get(req.burgId) || []).filter((c) => !taken.has(c.citizenId));
    const chosen: Candidate[] = [];
    let people = 0;
    const want = Math.max(0, req.people);
    if (want > 0 && pool.length > 0) {
      pool.sort((a, b) => departureScore(b, reason, tick, req.trade) - departureScore(a, reason, tick, req.trade) || a.citizenId - b.citizenId);
      for (const c of pool) {
        // Take whole citizens while that brings the people strictly nearer the request.
        if (people + c.unitSize / 2 >= want) break;
        chosen.push(c);
        taken.add(c.citizenId);
        people += c.unitSize;
      }
    }
    out.push({ req, chosen });
  }
  return out;
}

function keyOf(c: Candidate, overrides: Partial<CohortKey> = {}): CohortKey {
  return {
    burgId: c.burgId,
    species: c.species,
    profession: c.profession,
    ageBand: c.lifeStage,
    sparkTier: c.sparkTier,
    isNull: c.isNull,
    allegiance: "CIVILIAN",
    ...overrides,
  };
}

/** Working-age citizens at home in these towns (not promoted into a focused region). */
export async function loadCandidates(db: Db, burgIds: number[], stages: string[] = ["ADULT", "ELDER"]): Promise<Map<number, Candidate[]>> {
  const out = new Map<number, Candidate[]>();
  if (burgIds.length === 0) return out;
  const res = await db.query(
    `SELECT p.citizen_id, p.settlement_id, COALESCE(NULLIF(p.species, ''), $3) AS species,
            COALESCE(NULLIF(p.profession, ''), 'Commoner') AS profession, COALESCE(NULLIF(p.life_stage, ''), 'ADULT') AS life_stage,
            COALESCE(NULLIF(p.spark_tier, ''), 'NONE') AS spark_tier, COALESCE(p.is_null, true) AS is_null,
            COALESCE(p.unit_size, 12)::int AS unit_size, COALESCE(p.age, 30)::int AS age,
            COALESCE(p.temper, 'STOIC') AS temper, COALESCE(p.instinct, 'WARY') AS instinct,
            EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text) AS notable
     FROM population_demographics p
     WHERE p.settlement_id = ANY($1::int[]) AND p.allegiance_status = 'CIVILIAN' AND p.life_stage = ANY($2::text[])
       AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
     ORDER BY p.settlement_id, p.citizen_id`,
    [[...new Set(burgIds)].sort((a, b) => a - b), stages, DEFAULT_SPECIES]
  );
  for (const r of res.rows) {
    const c: Candidate = {
      citizenId: Number(r.citizen_id), burgId: Number(r.settlement_id), species: String(r.species), profession: String(r.profession),
      lifeStage: String(r.life_stage), sparkTier: String(r.spark_tier), isNull: Boolean(r.is_null), unitSize: Math.max(1, Number(r.unit_size)),
      age: Number(r.age), temper: String(r.temper), instinct: String(r.instinct), notable: Boolean(r.notable),
    };
    let list = out.get(c.burgId);
    if (!list) out.set(c.burgId, (list = []));
    list.push(c);
  }
  return out;
}

/** Adds to towns' departure pools (people already gone from the headcount whose worker has not yet gone). */
async function addToDeparturePools(db: Db, add: Map<number, number>): Promise<void> {
  const ids = [...add.keys()].filter((id) => Math.round(add.get(id)!) !== 0).sort((a, b) => a - b);
  if (ids.length === 0) return;
  await db.query(
    `UPDATE sim_burg_economy b SET pop_departure_pool = COALESCE(b.pop_departure_pool, 0) + v.d
     FROM (SELECT unnest($1::int[]) AS burg_id, unnest($2::float8[]) AS d) v WHERE b.burg_id = v.burg_id`,
    [ids, ids.map((id) => Math.round(add.get(id)!))]
  );
}

const CAUSES: Record<RetireReason, string> = {
  death: "Died of age or illness.",
  famine: "Starved when the town's food ran out.",
  departure: "Left the town for a better life elsewhere.",
  soldier: "Took up arms in the town's garrison.",
  recruit: "Hired away to work another town's fields.",
};

/**
 * People leave towns as specific citizens (deaths, departures, soldiers drafted, workers recruited away). The
 * headcount was already moved by the town step; this moves the records, the groups by the same citizens, and the
 * departure pool by the difference. A recruit moves to its new town and joins its headcount. Returns the people
 * of the citizens chosen.
 */
export async function retireCitizensBatch(db: Db, requests: RetireRequest[], tick: number): Promise<number> {
  const reqs = requests.filter((r) => Math.round(r.people) > 0).map((r) => ({ ...r, people: Math.round(r.people) }));
  if (reqs.length === 0) return 0;
  // Under half a worker chooses nobody (only the pool moves): those towns need no candidates loaded.
  const cands = await loadCandidates(db, reqs.filter((r) => r.people >= WORKER_SIZE / 2).map((r) => r.burgId));
  const picks = chooseCitizens(cands, reqs, tick);

  const ops: Array<CohortKey & { delta: number }> = [];
  const pools = new Map<number, number>();
  const byStatus = new Map<string, { ids: number[]; cause: string }>();
  const moves: Array<{ c: Candidate; to: number; trade: string }> = [];
  let total = 0;
  for (const { req, chosen } of picks) {
    const reason = req.reason || "departure";
    let people = 0;
    for (const c of chosen) {
      people += c.unitSize;
      if (!c.notable) ops.push({ ...keyOf(c), delta: -c.unitSize });
      if (reason === "recruit" && req.toBurgId) {
        const trade = req.trade || c.profession;
        moves.push({ c, to: req.toBurgId, trade });
        if (!c.notable) ops.push({ ...keyOf(c, { burgId: req.toBurgId, profession: trade }), delta: c.unitSize });
      } else {
        const status = reason === "death" || reason === "famine" ? "DECEASED" : reason === "soldier" ? "SOLDIER" : "DEPARTED";
        const k = `${status}\0${reason}`;
        let g = byStatus.get(k);
        if (!g) byStatus.set(k, (g = { ids: [], cause: CAUSES[reason] }));
        g.ids.push(c.citizenId);
      }
    }
    pools.set(req.burgId, (pools.get(req.burgId) || 0) + req.people - people);
    total += people;
  }

  for (const [k, g] of byStatus) {
    const status = k.split("\0")[0]!;
    await db.query(
      `UPDATE population_demographics SET allegiance_status = $2::text,
         cause_of_death = CASE WHEN $2::text = 'DECEASED' THEN $3::text ELSE cause_of_death END,
         motivation = CASE WHEN $2::text = 'DECEASED' THEN motivation ELSE $3::text END
       WHERE citizen_id = ANY($1::int[])`,
      [g.ids, status, g.cause]
    );
    if (status === "DECEASED") {
      await db.query(
        `UPDATE entities SET alive = false, died_tick = COALESCE(died_tick, $2) WHERE source_table = 'population_demographics' AND source_id = ANY($1::text[]) AND alive`,
        [g.ids.map(String), tick]
      );
    }
  }
  if (moves.length > 0) {
    const towns = await db.query(`SELECT burg_id, cell_id, name FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [[...new Set(moves.map((m) => m.to))]]);
    const town = new Map<number, { cell: number | null; name: string }>(towns.rows.map((r: any) => [Number(r.burg_id), { cell: r.cell_id === null ? null : Number(r.cell_id), name: String(r.name || "") }]));
    await db.query(
      `UPDATE population_demographics p SET settlement_id = v.to_burg, home_cell_id = COALESCE(v.cell, p.home_cell_id),
         profession = v.trade, workplace_type = v.wp_type, workplace_name = v.wp_name, is_immigrant = true
       FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::int[]) AS to_burg, unnest($3::int[]) AS cell,
                    unnest($4::text[]) AS trade, unnest($5::text[]) AS wp_type, unnest($6::text[]) AS wp_name) v
       WHERE p.citizen_id = v.citizen_id`,
      [
        moves.map((m) => m.c.citizenId), moves.map((m) => m.to), moves.map((m) => town.get(m.to)?.cell ?? null), moves.map((m) => m.trade),
        moves.map((m) => getWorkplaceForProfession(m.trade, town.get(m.to)?.name || "").type),
        moves.map((m) => getWorkplaceForProfession(m.trade, town.get(m.to)?.name || "").name),
      ]
    );
    await db.query(
      `UPDATE entities e SET cell_id = COALESCE(v.cell, e.cell_id)
       FROM (SELECT unnest($1::text[]) AS sid, unnest($2::int[]) AS cell) v
       WHERE e.source_table = 'population_demographics' AND e.source_id = v.sid`,
      [moves.map((m) => String(m.c.citizenId)), moves.map((m) => town.get(m.to)?.cell ?? null)]
    );
    // The recruits join their new town's headcount today.
    const arrivals = new Map<number, { n: number; a: number }>();
    for (const m of moves) {
      const x = arrivals.get(m.to) || { n: 0, a: 0 };
      if (m.c.isNull) x.n += m.c.unitSize; else x.a += m.c.unitSize;
      arrivals.set(m.to, x);
    }
    await adjustHeadcounts(db, arrivals);
  }
  if (ops.length > 0) await adjustCohortsBatch(db, ops);
  await addToDeparturePools(db, pools);
  return total;
}

/**
 * People leave or rejoin ordinary records of a group without a citizen coming or going: a notable promoted out of
 * a group (lod/promote.ts) is one person of some worker of that group, a demoted one goes back to one, a named
 * child (macro/lives) is one of a child record's people. A negative delta takes people from the group's largest
 * records (each keeps at least one), a positive one gives them to its smallest. Returns the people moved.
 */
export async function shiftGroupRecords(db: Db, rawOps: Array<CohortKey & { delta: number }>): Promise<number> {
  const merged = new Map<string, CohortKey & { delta: number }>();
  for (const o of rawOps) {
    const k = `${o.burgId}\0${o.species}\0${o.profession}\0${o.ageBand}\0${o.sparkTier}\0${o.isNull}`;
    const m = merged.get(k);
    if (m) m.delta += o.delta;
    else merged.set(k, { ...o });
  }
  const ops = [...merged.values()].filter((o) => Math.round(o.delta) !== 0);
  if (ops.length === 0) return 0;
  let moved = 0;
  for (const op of ops) {
    let left = Math.abs(Math.round(op.delta));
    const giving = op.delta < 0;
    for (let guard = 0; left > 0 && guard < 8; guard++) {
      const res = await db.query(
        `WITH donor AS (
           SELECT p.citizen_id, COALESCE(p.unit_size, 12) AS unit FROM population_demographics p
           WHERE p.settlement_id = $1 AND p.species = $2 AND p.profession = $3 AND p.life_stage = $4 AND COALESCE(p.spark_tier, 'NONE') = $5
             AND COALESCE(p.is_null, true) = $6 AND p.allegiance_status = 'CIVILIAN' AND ($7 OR COALESCE(p.unit_size, 12) > 1)
             AND NOT EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text)
             AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
           ORDER BY CASE WHEN $7 THEN COALESCE(p.unit_size, 12) ELSE -COALESCE(p.unit_size, 12) END, p.citizen_id
           LIMIT 1
         )
         UPDATE population_demographics p SET unit_size = d.unit + CASE WHEN $7 THEN $8::int ELSE -LEAST($8::int, d.unit - 1) END
         FROM donor d WHERE p.citizen_id = d.citizen_id
         RETURNING CASE WHEN $7 THEN $8::int ELSE LEAST($8::int, d.unit - 1) END AS n`,
        [op.burgId, op.species, op.profession, op.ageBand, op.sparkTier, op.isNull, !giving, left]
      );
      const n = Number(res.rows[0]?.n || 0);
      if (n <= 0) break;
      left -= n;
      moved += n;
    }
    // If returning demoted people found no ordinary worker in that exact bucket, relax to same town/stage/null,
    // or create an ordinary worker record so the population count never loses people.
    if (!giving && left > 0) {
      const relaxed = await db.query(
        `WITH donor AS (
           SELECT p.citizen_id FROM population_demographics p
           WHERE p.settlement_id = $1 AND p.life_stage = $2 AND COALESCE(p.is_null, true) = $3
             AND p.allegiance_status = 'CIVILIAN'
             AND NOT EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text)
             AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
           ORDER BY COALESCE(p.unit_size, 12) ASC, p.citizen_id ASC
           LIMIT 1
         )
         UPDATE population_demographics p SET unit_size = COALESCE(p.unit_size, 1) + $4
         FROM donor d WHERE p.citizen_id = d.citizen_id
         RETURNING p.citizen_id`,
        [op.burgId, op.ageBand, op.isNull, left]
      );
      if (relaxed.rows.length > 0) {
        moved += left;
        left = 0;
      } else {
        const townMeta = await db.query(`SELECT cell_id, name FROM sim_burg_economy WHERE burg_id = $1`, [op.burgId]);
        const cellId = townMeta.rows[0]?.cell_id ?? null;
        const place = String(townMeta.rows[0]?.name || `Burg #${op.burgId}`);
        const wp = getWorkplaceForProfession(op.profession, place);
        await db.query(
          `INSERT INTO population_demographics (
             settlement_id, home_cell_id, name, profession, species, is_null, spark_tier,
             temper, instinct, motivation, traits, allegiance_status, unit_size, life_stage, age,
             workplace_type, workplace_name, want, flaw, line_wont_cross
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'STOIC', 'WARY', $8, '["STOIC","WARY"]'::jsonb,
                     'CIVILIAN', $9, $10, $11, $12, $13, 'Earn a living', 'Stubborn', 'Betraying kin')`,
          [
            op.burgId, cellId, `${op.profession} of ${place}`, op.profession, op.species, op.isNull, op.sparkTier,
            `Resident of ${place}.`, left, op.ageBand,
            op.ageBand === "CHILD" ? 10 : op.ageBand === "ELDER" ? 60 : 28, wp.type, wp.name,
          ]
        );
        moved += left;
        left = 0;
      }
    }
  }
  return moved;
}

/** Moves towns' headcounts (Nulls and attuned) by these amounts, never below zero. */
export async function adjustHeadcounts(db: Db, by: Map<number, { n: number; a: number }>): Promise<void> {
  const ids = [...by.keys()].filter((id) => by.get(id)!.n !== 0 || by.get(id)!.a !== 0).sort((a, b) => a - b);
  if (ids.length === 0) return;
  await db.query(
    `UPDATE sim_burg_economy b SET pop_null = GREATEST(0, COALESCE(b.pop_null, 0) + v.n), pop_attuned = GREATEST(0, COALESCE(b.pop_attuned, 0) + v.a)
     FROM (SELECT unnest($1::int[]) AS burg_id, unnest($2::int[]) AS n, unnest($3::int[]) AS a) v WHERE b.burg_id = v.burg_id`,
    [ids, ids.map((id) => by.get(id)!.n), ids.map((id) => by.get(id)!.a)]
  );
}

/**
 * Births: each growth op (a whole worker the town's births have made) becomes a new citizen of that town, born
 * to two of its citizens, in the op's trade. The groups grow by the same op. Returns the citizens made.
 */
export async function birthCitizensBatch(
  db: Db,
  growthOps: Array<CohortKey & { delta: number }>,
  tick: number,
  random: () => number = Math.random
): Promise<number> {
  const ops = growthOps.filter((o) => Math.round(o.delta) > 0);
  if (ops.length === 0) return 0;
  const burgIds = [...new Set(ops.map((o) => o.burgId))].sort((a, b) => a - b);
  const townRes = await db.query(`SELECT burg_id, cell_id, name FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [burgIds]);
  const parentRes = await db.query(
    `SELECT citizen_id, settlement_id, name, species FROM population_demographics
     WHERE settlement_id = ANY($1::int[]) AND allegiance_status = 'CIVILIAN' AND life_stage = 'ADULT'
     ORDER BY settlement_id, citizen_id`,
    [burgIds]
  );
  const books = await loadTownNameBooks(db, burgIds);
  const town = new Map<number, { cell: number | null; name: string }>(townRes.rows.map((r: any) => [Number(r.burg_id), { cell: r.cell_id === null ? null : Number(r.cell_id), name: String(r.name || "") }]));
  const adults = new Map<number, Array<{ id: number; name: string; species: string }>>();
  for (const r of parentRes.rows) {
    const b = Number(r.settlement_id);
    let l = adults.get(b);
    if (!l) adults.set(b, (l = []));
    l.push({ id: Number(r.citizen_id), name: String(r.name || ""), species: String(r.species || "") });
  }

  const rows: any[] = [];
  for (const o of ops) {
    const t = town.get(o.burgId);
    const place = t?.name || `Burg #${o.burgId}`;
    const people = adults.get(o.burgId) || [];
    const kin = people.filter((p) => p.species === o.species);
    const from = kin.length >= 2 ? kin : people;
    const pa = from.length ? from[Math.floor(random() * from.length)]! : null;
    const rest = from.filter((p) => p !== pa);
    const pb = rest.length ? rest[Math.floor(random() * rest.length)]! : null;
    const book = books.get(o.burgId);
    const name = book ? book.make(o.species, random, pa ? familyName(pa.name) : undefined) : `${o.species} of ${place}`;
    const temper = TEMPERS[Math.floor(random() * TEMPERS.length)] || "CURIOUS";
    const instinct = INSTINCTS[Math.floor(random() * INSTINCTS.length)] || "WARY";
    const motives = deriveCitizenMotives({ profession: o.profession, temper, instinct, allegiance_status: "CIVILIAN" } as any);
    const wp = getWorkplaceForProfession(o.profession, place);
    const parents = [pa, pb].filter((p): p is { id: number; name: string; species: string } => !!p);
    const stage = o.ageBand || "ADULT";
    const age = stage === "CHILD" ? 0 : stage === "ELDER" ? 60 : 18;
    rows.push({
      burgId: o.burgId, cell: t?.cell ?? null, name, profession: o.profession, species: o.species, isNull: o.isNull, sparkTier: o.sparkTier,
      temper, instinct, motivation: `Raised in ${place} to the trade of ${o.profession.toLowerCase()}.`,
      links: JSON.stringify(parents.map((p) => ({ targetNpcId: `citizen:${p.id}`, citizenId: p.id, name: p.name, relation: "parent", relationship: "parent", trust: 0.9, since: tick }))),
      unit: Math.round(o.delta), stage, age, childhood: parents.length === 2 ? `Born in ${place} to ${parents[0]!.name} and ${parents[1]!.name}.` : `Born in ${place}.`,
      wpType: wp.type, wpName: wp.name, want: motives.want, flaw: motives.flaw, line: motives.lineWontCross,
    });
  }

  const col = (k: string) => rows.map((r) => r[k]);
  await db.query(
    `INSERT INTO population_demographics (
       settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, attunement_level, chaos_attraction_index,
       temper, instinct, motivation, traits, social_links, allegiance_status, unit_size, life_stage, age,
       childhood_background, is_immigrant, birthplace, workplace_type, workplace_name, want, flaw, line_wont_cross
     )
     SELECT u.burg, u.cell, u.name, u.prof, u.species, u.is_null, u.spark,
            CASE WHEN u.is_null THEN 0 ELSE 0.3 END, CASE WHEN u.is_null THEN 0 ELSE 1.5 END,
            u.temper, u.instinct, u.motivation, jsonb_build_array(u.temper, u.instinct), u.links::jsonb, 'CIVILIAN', u.unit, u.stage, u.age,
            u.childhood, false, u.birthplace, u.wp_type, u.wp_name, u.want, u.flaw, u.line
     FROM unnest($1::int[], $2::int[], $3::text[], $4::text[], $5::text[], $6::boolean[], $7::text[], $8::text[], $9::text[], $10::text[],
                 $11::text[], $12::int[], $13::text[], $14::int[], $15::text[], $16::text[], $17::text[], $18::text[], $19::text[], $20::text[], $21::text[])
          AS u(burg, cell, name, prof, species, is_null, spark, temper, instinct, motivation, links, unit, stage, age, childhood, birthplace,
               wp_type, wp_name, want, flaw, line)`,
    [
      col("burgId"), col("cell"), col("name"), col("profession"), col("species"), col("isNull"), col("sparkTier"), col("temper"),
      col("instinct"), col("motivation"), col("links"), col("unit"), col("stage"), col("age"), col("childhood"), rows.map((r) => String(r.burgId)),
      col("wpType"), col("wpName"), col("want"), col("flaw"), col("line"),
    ]
  );
  await adjustCohortsBatch(db, ops);
  return rows.length;
}

/**
 * Retraining (burgOperations/labour.ts): chosen workers of the old trade take up the new one, as many whole
 * workers as the people asked; the youngest learn first. The groups move by the same workers. Returns the people.
 */
export async function retrainCitizensBatch(
  db: Db,
  reqs: Array<{ burgId: number; from: string; to: string; people: number }>,
  tick: number = 0
): Promise<number> {
  const live = reqs.filter((r) => r.people > 0 && r.from !== r.to);
  if (live.length === 0) return 0;
  const cands = await loadCandidates(db, live.map((r) => r.burgId), ["ADULT"]);
  const taken = new Set<number>();
  const ops: Array<CohortKey & { delta: number }> = [];
  const changes: Array<{ c: Candidate; to: string }> = [];
  for (const q of live) {
    const pool = (cands.get(q.burgId) || []).filter((c) => c.profession === q.from && !taken.has(c.citizenId));
    pool.sort((a, b) => a.age - b.age || citizenJitter(a.citizenId, tick) - citizenJitter(b.citizenId, tick) || a.citizenId - b.citizenId);
    let people = 0;
    for (const c of pool) {
      if (people + c.unitSize / 2 > q.people) break;
      taken.add(c.citizenId);
      people += c.unitSize;
      changes.push({ c, to: q.to });
      if (!c.notable) {
        ops.push({ ...keyOf(c), delta: -c.unitSize });
        ops.push({ ...keyOf(c, { profession: q.to }), delta: c.unitSize });
      }
    }
  }
  if (changes.length === 0) return 0;
  const names = await db.query(`SELECT burg_id, name FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [[...new Set(changes.map((x) => x.c.burgId))]]);
  const townName = new Map<number, string>(names.rows.map((r: any) => [Number(r.burg_id), String(r.name || "")]));
  const wps = changes.map((x) => getWorkplaceForProfession(x.to, townName.get(x.c.burgId) || ""));
  await db.query(
    `UPDATE population_demographics p SET profession = v.trade, workplace_type = v.wp_type, workplace_name = v.wp_name
     FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::text[]) AS trade, unnest($3::text[]) AS wp_type, unnest($4::text[]) AS wp_name) v
     WHERE p.citizen_id = v.citizen_id`,
    [changes.map((x) => x.c.citizenId), changes.map((x) => x.to), wps.map((w) => w.type), wps.map((w) => w.name)]
  );
  if (ops.length > 0) await adjustCohortsBatch(db, ops);
  return changes.reduce((s, x) => s + x.c.unitSize, 0);
}

/**
 * Founding a satellite: about three in four of the pioneers are workers (founding trades first), the rest
 * children, all moved as whole citizens. Adult founders take up `arrivalTrades` in turn when given. The groups move
 * by the same citizens. Returns the people moved, and how many of them are of working age (the headcount's share).
 */
export async function transferCitizensBetweenBurgs(
  db: Db,
  parentBurgId: number,
  satelliteBurgId: number,
  pioneers: number,
  preferredProfessions: string[],
  arrivalTrades?: string[],
  tick: number = 0
): Promise<{ movedPeople: number; movedWorking: number; citizenIds: number[] }> {
  const target = Math.max(0, Math.round(pioneers));
  if (target <= 0) return { movedPeople: 0, movedWorking: 0, citizenIds: [] };
  const cands = (await loadCandidates(db, [parentBurgId], ["ADULT", "CHILD"])).get(parentBurgId) || [];
  const preferred = new Set(preferredProfessions);
  const adults = cands.filter((c) => c.lifeStage === "ADULT")
    .sort((a, b) => Number(preferred.has(b.profession)) - Number(preferred.has(a.profession)) || citizenJitter(a.citizenId, tick) - citizenJitter(b.citizenId, tick) || a.citizenId - b.citizenId);
  const children = cands.filter((c) => c.lifeStage === "CHILD").sort((a, b) => citizenJitter(a.citizenId, tick) - citizenJitter(b.citizenId, tick) || a.citizenId - b.citizenId);
  // Leave the parent at least one worker.
  const spareAdults = adults.slice(0, Math.max(0, adults.length - 1));
  const moved: Candidate[] = [];
  let working = 0;
  for (const c of spareAdults) {
    if (working + c.unitSize / 2 > target * 0.75) break;
    moved.push(c);
    working += c.unitSize;
  }
  let young = 0;
  for (const c of children) {
    if (working + young + c.unitSize / 2 > target) break;
    moved.push(c);
    young += c.unitSize;
  }
  if (moved.length === 0) return { movedPeople: 0, movedWorking: 0, citizenIds: [] };

  const sat = (await db.query(`SELECT cell_id, name FROM sim_burg_economy WHERE burg_id = $1`, [satelliteBurgId])).rows[0];
  const ops: Array<CohortKey & { delta: number }> = [];
  let turn = 0;
  const trades = moved.map((c) => (c.lifeStage === "ADULT" && arrivalTrades && arrivalTrades.length > 0 ? arrivalTrades[turn++ % arrivalTrades.length]! : c.profession));
  moved.forEach((c, i) => {
    if (c.notable) return;
    ops.push({ ...keyOf(c), delta: -c.unitSize });
    ops.push({ ...keyOf(c, { burgId: satelliteBurgId, profession: trades[i]! }), delta: c.unitSize });
  });
  const wps = moved.map((c, i) => (c.lifeStage === "ADULT" ? getWorkplaceForProfession(trades[i]!, String(sat?.name || "")) : { type: "APPRENTICESHIP", name: `${sat?.name || "the new town"} Trade Guildhall` }));
  await db.query(
    `UPDATE population_demographics p SET settlement_id = $2, home_cell_id = COALESCE($3, p.home_cell_id), profession = v.trade,
       workplace_type = v.wp_type, workplace_name = v.wp_name
     FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($4::text[]) AS trade, unnest($5::text[]) AS wp_type, unnest($6::text[]) AS wp_name) v
     WHERE p.citizen_id = v.citizen_id`,
    [moved.map((c) => c.citizenId), satelliteBurgId, sat?.cell_id ?? null, trades, wps.map((w) => w.type), wps.map((w) => w.name)]
  );
  if (sat?.cell_id != null) {
    await db.query(
      `UPDATE entities SET cell_id = $2 WHERE source_table = 'population_demographics' AND source_id = ANY($1::text[])`,
      [moved.map((c) => String(c.citizenId)), sat.cell_id]
    );
  }
  if (ops.length > 0) await adjustCohortsBatch(db, ops);
  return { movedPeople: working + young, movedWorking: working, citizenIds: moved.map((c) => c.citizenId) };
}

/** Shares of a town's citizens that move on at year end (as the trade groups did): 1 in 16 children come of age,
 *  1 in 40 adults grow old, 1 in 20 elders die of age. */
export const YEARLY_AGING = { comeOfAge: 16, growOld: 40, dieOfAge: 20 };

/**
 * Year end: every living citizen is a year older; in each town the oldest children come of age (into the adult trade
 * of their apprenticeship), the oldest adults become elders and the oldest elders die, in whole citizens. The groups
 * move by the same citizens, and the headcount (working age) by those who come of age and those who die.
 */
export async function ageCitizensYearly(db: Db, adultTradeMap: Record<string, string>, tick: number = 0): Promise<{ cameOfAge: number; grewOld: number; died: number }> {
  await db.query(`UPDATE population_demographics SET age = age + 1 WHERE allegiance_status NOT IN ('DECEASED', 'DEPARTED')`);
  // Non-civilian children (legacy faction flips before recruitment guards) still mature into adults at 18+.
  await db.query(
    `UPDATE population_demographics
     SET life_stage = 'ADULT'
     WHERE allegiance_status NOT IN ('CIVILIAN', 'DECEASED', 'DEPARTED')
       AND life_stage = 'CHILD'
       AND age >= 18`
  );
  const res = await db.query(
    `SELECT p.citizen_id, p.settlement_id, COALESCE(NULLIF(p.species, ''), $1) AS species,
            COALESCE(NULLIF(p.profession, ''), 'Commoner') AS profession, p.life_stage, COALESCE(NULLIF(p.spark_tier, ''), 'NONE') AS spark_tier,
            COALESCE(p.is_null, true) AS is_null, COALESCE(p.unit_size, 12)::int AS unit_size, COALESCE(p.age, 30)::int AS age,
            EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text) AS notable
     FROM population_demographics p
     WHERE p.settlement_id IS NOT NULL AND p.allegiance_status = 'CIVILIAN' AND p.life_stage IN ('CHILD', 'ADULT', 'ELDER')
       AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
     ORDER BY p.settlement_id, p.citizen_id`,
    [DEFAULT_SPECIES]
  );
  const towns = new Map<number, Record<string, Candidate[]>>();
  for (const r of res.rows) {
    const c: Candidate = {
      citizenId: Number(r.citizen_id), burgId: Number(r.settlement_id), species: String(r.species), profession: String(r.profession),
      lifeStage: String(r.life_stage), sparkTier: String(r.spark_tier), isNull: Boolean(r.is_null), unitSize: Math.max(1, Number(r.unit_size)),
      age: Number(r.age), temper: "", instinct: "", notable: Boolean(r.notable),
    };
    let t = towns.get(c.burgId);
    if (!t) towns.set(c.burgId, (t = { CHILD: [], ADULT: [], ELDER: [] }));
    t[c.lifeStage]!.push(c);
  }
  const oldestByPeople = (list: Candidate[], denom: number) => {
    const totalPeople = list.reduce((s, c) => s + c.unitSize, 0);
    const targetPeople = Math.floor(totalPeople / denom);
    if (targetPeople <= 0) return [] as Candidate[];
    const sorted = [...list].sort(
      (a, b) => b.age - a.age || citizenJitter(a.citizenId, tick) - citizenJitter(b.citizenId, tick) || a.citizenId - b.citizenId
    );
    const chosen: Candidate[] = [];
    let taken = 0;
    for (const c of sorted) {
      if (taken + c.unitSize / 2 > targetPeople) break;
      chosen.push(c);
      taken += c.unitSize;
    }
    return chosen;
  };

  const ops: Array<CohortKey & { delta: number }> = [];
  const graduates: Array<{ c: Candidate; trade: string }> = [];
  const aged: Candidate[] = [];
  const dead: Candidate[] = [];
  const heads = new Map<number, { n: number; a: number }>();
  const head = (c: Candidate, sign: number) => {
    const h = heads.get(c.burgId) || { n: 0, a: 0 };
    if (c.isNull) h.n += sign * c.unitSize; else h.a += sign * c.unitSize;
    heads.set(c.burgId, h);
  };
  for (const t of towns.values()) {
    for (const c of oldestByPeople(t.CHILD!, YEARLY_AGING.comeOfAge)) {
      const trade = adultTradeMap[c.profession] || "Laborer";
      graduates.push({ c, trade });
      head(c, +1);
      if (!c.notable) ops.push({ ...keyOf(c), delta: -c.unitSize }, { ...keyOf(c, { ageBand: "ADULT", profession: trade }), delta: c.unitSize });
    }
    for (const c of oldestByPeople(t.ADULT!, YEARLY_AGING.growOld)) {
      aged.push(c);
      if (!c.notable) ops.push({ ...keyOf(c), delta: -c.unitSize }, { ...keyOf(c, { ageBand: "ELDER" }), delta: c.unitSize });
    }
    for (const c of oldestByPeople(t.ELDER!, YEARLY_AGING.dieOfAge)) {
      dead.push(c);
      head(c, -1);
      if (!c.notable) ops.push({ ...keyOf(c), delta: -c.unitSize });
    }
  }
  if (graduates.length > 0) {
    const gradBurgIds = [...new Set(graduates.map((g) => g.c.burgId))];
    const nameRes = await db.query(`SELECT burg_id, name FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [gradBurgIds]);
    const townName = new Map<number, string>(nameRes.rows.map((r: any) => [Number(r.burg_id), String(r.name || "")]));
    const wps = graduates.map((g) => getWorkplaceForProfession(g.trade, townName.get(g.c.burgId) || ""));
    await db.query(
      `UPDATE population_demographics p SET life_stage = 'ADULT', profession = v.trade, workplace_type = v.wp_type, workplace_name = v.wp_name
       FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::text[]) AS trade, unnest($3::text[]) AS wp_type, unnest($4::text[]) AS wp_name) v
       WHERE p.citizen_id = v.citizen_id`,
      [graduates.map((g) => g.c.citizenId), graduates.map((g) => g.trade), wps.map((w) => w.type), wps.map((w) => w.name)]
    );
  }
  if (aged.length > 0) await db.query(`UPDATE population_demographics SET life_stage = 'ELDER' WHERE citizen_id = ANY($1::int[])`, [aged.map((c) => c.citizenId)]);
  if (dead.length > 0) {
    await db.query(
      `UPDATE population_demographics SET allegiance_status = 'DECEASED', cause_of_death = 'Died of old age.' WHERE citizen_id = ANY($1::int[])`,
      [dead.map((c) => c.citizenId)]
    );
    await db.query(
      `UPDATE entities SET alive = false, died_tick = COALESCE(died_tick, $2) WHERE source_table = 'population_demographics' AND source_id = ANY($1::text[]) AND alive`,
      [dead.map((c) => String(c.citizenId)), tick]
    );
  }
  await adjustHeadcounts(db, heads);
  if (ops.length > 0) await adjustCohortsBatch(db, ops);
  return { cameOfAge: graduates.length, grewOld: aged.length, died: dead.length };
}
