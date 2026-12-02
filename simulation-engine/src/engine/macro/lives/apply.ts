import type { Db } from "../../deltas/types.js";
import { adjustCohortsBatch, type CohortKey } from "../../entities/population.js";
import { markEntitiesDeadBatch, upsertEntitiesBatch } from "../../entities/registry.js";
import { INSTINCTS, TEMPERS } from "../../lod/promote.js";
import { deriveCitizenMotives } from "../../rpg/paragonMotives.js";
import type { LifeLink, LifeNotable, LivesPlan } from "./step.js";
import { shiftGroupRecords, adjustHeadcounts } from "../../entities/citizens.js";
import { getWorkplaceForProfession } from "../../economy/goodCatalog.js";
import { ADULT_TRADE_MAP } from "../burgOperations/types.js";
import { familyName, loadTownNameBooks } from "../../names/names.js";

/**
 * Writes a LivesPlan. The population ledger stays balanced (pop_null + pop_attuned = cohorts + notable records):
 * - a death takes one person off the town's counter; when the record stood for more people (a worker of 12), the
 *   rest carry on as a new record of the same family (an heir), and the groups move by both records;
 * - a birth draws one child out of the town's child cohort, so the town's total is unchanged.
 */
export async function applyLives(db: Db, plan: LivesPlan, tick: number, loreDate: string, random: () => number = Math.random): Promise<{ deaths: number; births: number; ties: number }> {
  // 1. Deaths
  if (plan.deaths.length > 0) {
    const ids = plan.deaths.map((d) => d.notable.citizenId);
    // Ordinary citizens are in the trade groups; notables (with an entity) live beside them.
    const notable = new Set<number>((await db.query(
      `SELECT source_id::int AS id FROM entities WHERE source_table = 'population_demographics' AND source_id = ANY($1::text[])`,
      [ids.map(String)]
    )).rows.map((r: any) => Number(r.id)));
    await db.query(
      `UPDATE population_demographics p SET allegiance_status = 'DECEASED', cause_of_death = v.cause
       FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::text[]) AS cause) v
       WHERE p.citizen_id = v.citizen_id`,
      [ids, plan.deaths.map((d) => d.cause)]
    );
    // Every citizen has a record, but only notables have an entity yet: a death makes the person one (dead).
    await upsertEntitiesBatch(db, plan.deaths.map((d) => ({
      ref: `citizen:${d.notable.citizenId}`, kind: "person" as const, name: d.notable.name, alive: false, lod: "macro" as const,
      cellId: d.notable.homeCellId || null, sourceTable: "population_demographics", sourceId: String(d.notable.citizenId),
      createdTick: tick, diedTick: tick,
    })));
    await markEntitiesDeadBatch(db, ids.map((id) => `citizen:${id}`), tick);

    const counters = new Map<number, { nulls: number; attuned: number }>();
    const returns: Array<CohortKey & { delta: number }> = [];
    const heirs: Array<{ d: LifeNotable; heirAge: number; heirStage: string }> = [];
    for (const d of plan.deaths) {
      const n = d.notable;
      // Headcount counts working-age people only (ADULT/ELDER), never CHILD.
      if (n.lifeStage !== "CHILD") {
        const c = counters.get(n.burgId) || { nulls: 0, attuned: 0 };
        if (n.isNull) c.nulls += 1; else c.attuned += 1;
        counters.set(n.burgId, c);
      }
      const key = { burgId: n.burgId, species: n.species, profession: n.profession, ageBand: n.lifeStage, sparkTier: n.sparkTier, isNull: n.isNull, allegiance: "CIVILIAN" };
      if (!notable.has(n.citizenId)) returns.push({ ...key, delta: -n.unitSize });
      if (n.unitSize > 1) {
        // One person died; the rest of their household carries on under a new head of the same family.
        const heirAge = n.lifeStage === "CHILD" ? 10 : Math.max(16, n.age - 25);
        const heirStage = n.lifeStage === "CHILD" ? "CHILD" : heirAge >= 55 ? "ELDER" : "ADULT";
        returns.push({ ...key, ageBand: heirStage, delta: n.unitSize - 1 });
        heirs.push({ d: n, heirAge, heirStage });
        // If an elder's heir is ADULT (still working age), working-age headcount is unchanged.
        if (n.lifeStage === "CHILD" && heirStage !== "CHILD") {
          const c = counters.get(n.burgId) || { nulls: 0, attuned: 0 };
          if (n.isNull) c.nulls -= (n.unitSize - 1); else c.attuned -= (n.unitSize - 1);
          counters.set(n.burgId, c);
        }
      }
    }
    if (heirs.length > 0) await insertHeirs(db, heirs, tick, random);
    const bids = Array.from(counters.keys()).sort((a, b) => a - b);
    if (bids.length > 0) {
      await db.query(
        `UPDATE sim_burg_economy b SET pop_null = GREATEST(0, b.pop_null + v.n), pop_attuned = GREATEST(0, COALESCE(b.pop_attuned, 0) + v.a)
         FROM (SELECT unnest($1::int[]) AS burg_id, unnest($2::int[]) AS n, unnest($3::int[]) AS a) v
         WHERE b.burg_id = v.burg_id`,
        [bids, bids.map((b) => -counters.get(b)!.nulls), bids.map((b) => -counters.get(b)!.attuned)]
      );
    }
    if (returns.length > 0) await adjustCohortsBatch(db, returns);
  }

  // 2. Coming of age (move CHILD -> ADULT in records, trade groups, and working-age headcounts)
  if (plan.comingOfAge.length > 0) {
    const coaRes = await db.query(
      `SELECT p.citizen_id, p.settlement_id, COALESCE(p.species, 'Avian') AS species, COALESCE(p.profession, 'Laborer') AS profession,
              COALESCE(NULLIF(p.spark_tier, ''), 'NONE') AS spark_tier, COALESCE(p.is_null, true) AS is_null,
              COALESCE(p.unit_size, 1)::int AS unit_size, b.name AS burg_name,
              EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text) AS notable
       FROM population_demographics p
       LEFT JOIN sim_burg_economy b ON b.burg_id = p.settlement_id
       WHERE p.citizen_id = ANY($1::int[]) AND p.life_stage = 'CHILD'`,
      [plan.comingOfAge]
    );
    if (coaRes.rows.length > 0) {
      const coaOps: Array<CohortKey & { delta: number }> = [];
      const coaHeads = new Map<number, { n: number; a: number }>();
      const updIds: number[] = [];
      const updProfs: string[] = [];
      const updWpTypes: string[] = [];
      const updWpNames: string[] = [];
      for (const r of coaRes.rows) {
        const cid = Number(r.citizen_id);
        const bid = Number(r.settlement_id);
        const oldProf = String(r.profession);
        const newProf = ADULT_TRADE_MAP[oldProf] || oldProf;
        const unit = Math.max(1, Number(r.unit_size));
        const isNull = Boolean(r.is_null);
        const wp = getWorkplaceForProfession(newProf, String(r.burg_name || ""));
        updIds.push(cid);
        updProfs.push(newProf);
        updWpTypes.push(wp.type);
        updWpNames.push(wp.name);
        if (!r.notable) {
          const baseKey: CohortKey = {
            burgId: bid,
            species: String(r.species),
            profession: oldProf,
            ageBand: "CHILD",
            sparkTier: String(r.spark_tier),
            isNull,
            allegiance: "CIVILIAN",
          };
          coaOps.push({ ...baseKey, delta: -unit });
          coaOps.push({ ...baseKey, ageBand: "ADULT", profession: newProf, delta: unit });
        }
        if (bid > 0) {
          const h = coaHeads.get(bid) || { n: 0, a: 0 };
          if (isNull) h.n += unit; else h.a += unit;
          coaHeads.set(bid, h);
        }
      }
      await db.query(
        `UPDATE population_demographics p SET life_stage = 'ADULT', profession = v.prof, workplace_type = v.wp_type, workplace_name = v.wp_name
         FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::text[]) AS prof, unnest($3::text[]) AS wp_type, unnest($4::text[]) AS wp_name) v
         WHERE p.citizen_id = v.citizen_id`,
        [updIds, updProfs, updWpTypes, updWpNames]
      );
      if (coaOps.length > 0) await adjustCohortsBatch(db, coaOps);
      await adjustHeadcounts(db, coaHeads);
    }
  }

  // 3. Changed ties (full lists of the ties this step keeps), before births append parent/child links below. The
  //    older id-less links from world generation stay as they are in the database.
  if (plan.links.size > 0) {
    const ids = Array.from(plan.links.keys()).sort((a, b) => a - b);
    const own = (l: any) => l && Number(l.citizenId) > 0;
    await db.query(
      `UPDATE population_demographics p SET social_links = COALESCE((
           SELECT jsonb_agg(l) FROM jsonb_array_elements(COALESCE(p.social_links, '[]'::jsonb)) l
           WHERE NOT COALESCE((l->>'citizenId') ~ '^[1-9][0-9]*$', false)
         ), '[]'::jsonb) || v.links
       FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::jsonb[]) AS links) v
       WHERE p.citizen_id = v.citizen_id`,
      [ids, ids.map((id) => JSON.stringify((plan.links.get(id) || []).filter(own)))]
    );
  }

  const lifeRows = plan.lifeEvents.map((e) => ({ ...e }));

  // 4. Births (batched insert + batched parent social_links updates)
  if (plan.births.length > 0) {
    const fromChildren = plan.births.map((b) => ({
      burgId: b.burgId, species: b.cohort.species, profession: b.cohort.profession, ageBand: "CHILD",
      sparkTier: b.cohort.sparkTier, isNull: b.cohort.isNull, allegiance: "CIVILIAN", delta: -1,
    }));
    await adjustCohortsBatch(db, fromChildren);
    // The named child is one of a child record's people.
    await shiftGroupRecords(db, fromChildren);

    const allParentIds = Array.from(new Set(plan.births.flatMap((b) => b.parentIds))).sort((a, b) => a - b);
    const parentsRes = allParentIds.length > 0
      ? await db.query(`SELECT citizen_id, name FROM population_demographics WHERE citizen_id = ANY($1::int[])`, [allParentIds])
      : { rows: [] };
    const nameOf = new Map<number, string>(parentsRes.rows.map((r: any) => [Number(r.citizen_id), String(r.name)]));

    const bBurgIds: number[] = [];
    const bHomeCellIds: number[] = [];
    const bNames: string[] = [];
    const bProfs: string[] = [];
    const bSpecies: string[] = [];
    const bIsNulls: boolean[] = [];
    const bSparkTiers: string[] = [];
    const bAttunements: number[] = [];
    const bChaosIdx: number[] = [];
    const bTempers: string[] = [];
    const bInstincts: string[] = [];
    const bMotivations: string[] = [];
    const bTraits: string[] = [];
    const bLinks: string[] = [];
    const bChildhoods: string[] = [];
    const bBirthplaces: string[] = [];
    const bWants: string[] = [];
    const bFlaws: string[] = [];
    const bLines: string[] = [];

    for (const b of plan.births) {
      const temper = TEMPERS[Math.floor(random() * TEMPERS.length)] || "CURIOUS";
      const instinct = INSTINCTS[Math.floor(random() * INSTINCTS.length)] || "CURIOUS";
      const motives = deriveCitizenMotives({ profession: b.cohort.profession, temper, instinct, allegiance_status: "CIVILIAN" } as any);
      const [pa, pb] = b.parentIds;
      bBurgIds.push(b.burgId);
      bHomeCellIds.push(b.homeCellId);
      bNames.push(b.name);
      bProfs.push(b.cohort.profession);
      bSpecies.push(b.species);
      bIsNulls.push(b.cohort.isNull);
      bSparkTiers.push(b.cohort.sparkTier);
      bAttunements.push(b.cohort.isNull ? 0 : 0.3);
      bChaosIdx.push(b.cohort.isNull ? 0 : 1.5);
      bTempers.push(temper);
      bInstincts.push(instinct);
      bMotivations.push(`Growing up in the household of ${nameOf.get(pa) || "their parents"}.`);
      bTraits.push(JSON.stringify([temper, instinct]));
      bLinks.push(JSON.stringify(b.parentIds.map((pid) => parentLink(pid, nameOf.get(pid) || "", tick))));
      bChildhoods.push(`Born at tick ${tick} to ${nameOf.get(pa) || "?"} and ${nameOf.get(pb) || "?"}.`);
      bBirthplaces.push(String(b.burgId));
      bWants.push(motives.want);
      bFlaws.push(motives.flaw);
      bLines.push(motives.lineWontCross);
    }

    const insRes = await db.query(
      `INSERT INTO population_demographics (
         settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, attunement_level, chaos_attraction_index,
         temper, instinct, motivation, traits, social_links, allegiance_status, unit_size, life_stage, age,
         childhood_background, is_immigrant, birthplace, want, flaw, line_wont_cross
       )
       SELECT
         unnest($1::int[]), unnest($2::int[]), unnest($3::text[]), unnest($4::text[]), unnest($5::text[]),
         unnest($6::boolean[]), unnest($7::text[]), unnest($8::real[]), unnest($9::real[]),
         unnest($10::text[]), unnest($11::text[]), unnest($12::text[]), unnest($13::jsonb[]), unnest($14::jsonb[]),
         'CIVILIAN', 1, 'CHILD', 0,
         unnest($15::text[]), false, unnest($16::text[]), unnest($17::text[]), unnest($18::text[]), unnest($19::text[])
       RETURNING citizen_id`,
      [
        bBurgIds, bHomeCellIds, bNames, bProfs, bSpecies, bIsNulls, bSparkTiers, bAttunements, bChaosIdx,
        bTempers, bInstincts, bMotivations, bTraits, bLinks, bChildhoods, bBirthplaces, bWants, bFlaws, bLines,
      ]
    );

    const entities = [];
    const linksByParent = new Map<number, LifeLink[]>();
    for (let i = 0; i < plan.births.length; i++) {
      const b = plan.births[i]!;
      const cid = Number(insRes.rows[i]!.citizen_id);
      const [pa, pb] = b.parentIds;
      entities.push({
        ref: `citizen:${cid}`, kind: "person", name: b.name, alive: true, lod: "macro", cellId: b.homeCellId,
        sourceTable: "population_demographics", sourceId: String(cid), createdTick: tick,
      });
      const childLink: LifeLink = {
        targetNpcId: `citizen:${cid}`, citizenId: cid, name: b.name,
        relation: "child", relationship: "child", trust: 0.9, since: tick,
      };
      for (const pid of [pa, pb]) {
        let arr = linksByParent.get(pid);
        if (!arr) { arr = []; linksByParent.set(pid, arr); }
        arr.push(childLink);
      }
      lifeRows.push({ citizenId: cid, kind: "born", text: `Born to ${nameOf.get(pa) || "?"} and ${nameOf.get(pb) || "?"}.`, otherCitizenId: pa, burgId: b.burgId });
    }

    if (linksByParent.size > 0) {
      const pIds = Array.from(linksByParent.keys()).sort((a, b) => a - b);
      await db.query(
        `UPDATE population_demographics p
         SET social_links = COALESCE(p.social_links, '[]'::jsonb) || v.links
         FROM (SELECT unnest($1::int[]) AS citizen_id, unnest($2::jsonb[]) AS links) v
         WHERE p.citizen_id = v.citizen_id`,
        [pIds, pIds.map((pid) => JSON.stringify(linksByParent.get(pid)!))]
      );
    }
    await upsertEntitiesBatch(db, entities as any);
  }

  // 5. Each person's own history
  if (lifeRows.length > 0) {
    await db.query(
      `INSERT INTO sim_life_events (citizen_id, tick, kind, text, other_citizen_id, burg_id)
       SELECT unnest($1::int[]), $2, unnest($3::text[]), unnest($4::text[]), unnest($5::int[]), unnest($6::int[])`,
      [
        lifeRows.map((e) => e.citizenId), tick, lifeRows.map((e) => e.kind), lifeRows.map((e) => e.text),
        lifeRows.map((e) => e.otherCitizenId), lifeRows.map((e) => e.burgId),
      ]
    );
  }

  // 6. The town's own history gets the named moments: deaths, weddings, births.
  if (plan.townEvents.length > 0) {
    await db.query(
      `INSERT INTO sim_events (tick, type, message, tier, lore_date, burg_id, cell_id)
       SELECT $1, unnest($2::text[]), unnest($3::text[]), 'MINOR', $4, unnest($5::int[]), unnest($6::int[])`,
      [
        tick, plan.townEvents.map((e) => e.type), plan.townEvents.map((e) => e.message), loreDate,
        plan.townEvents.map((e) => e.burgId), plan.townEvents.map((e) => e.cellId || null),
      ]
    );
  }

  let ties = 0;
  for (const e of plan.lifeEvents) if (e.kind === "friend" || e.kind === "rival" || e.kind === "married") ties++;
  return { deaths: plan.deaths.length, births: plan.births.length, ties: ties / 2 };
}

function parentLink(pid: number, name: string, tick: number): LifeLink {
  return { targetNpcId: `citizen:${pid}`, citizenId: pid, name, relation: "parent", relationship: "parent", trust: 0.9, since: tick };
}

/** The households of the dead carry on: one new record each, of the dead's family, trade and town, with the rest of the people. */
async function insertHeirs(
  db: Db,
  dead: Array<{ d: LifeNotable; heirAge: number; heirStage: string }>,
  tick: number,
  random: () => number
): Promise<void> {
  const burgIds = [...new Set(dead.map((x) => x.d.burgId))];
  const books = await loadTownNameBooks(db, burgIds);
  const townRes = await db.query(`SELECT burg_id, name FROM sim_burg_economy WHERE burg_id = ANY($1::int[])`, [burgIds]);
  const townNames = new Map<number, string>(townRes.rows.map((r: any) => [Number(r.burg_id), String(r.name || "")]));
  const rows = dead.map(({ d, heirAge, heirStage }) => {
    const temper = TEMPERS[Math.floor(random() * TEMPERS.length)] || "STOIC";
    const instinct = INSTINCTS[Math.floor(random() * INSTINCTS.length)] || "WARY";
    const motives = deriveCitizenMotives({ profession: d.profession, temper, instinct, allegiance_status: "CIVILIAN" } as any);
    const name = books.get(d.burgId)?.make(d.species, random, familyName(d.name)) || `${familyName(d.name)} heir`;
    const wp = heirStage === "CHILD"
      ? { type: "APPRENTICESHIP", name: `${townNames.get(d.burgId) || "Town"} Trade Guildhall` }
      : getWorkplaceForProfession(d.profession, townNames.get(d.burgId) || "");
    return { d, heirAge, heirStage, temper, instinct, motives, name, wp };
  });
  await db.query(
    `INSERT INTO population_demographics (
       settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, attunement_level, chaos_attraction_index,
       temper, instinct, motivation, traits, social_links, allegiance_status, unit_size, life_stage, age,
       childhood_background, is_immigrant, birthplace, workplace_type, workplace_name, want, flaw, line_wont_cross
     )
     SELECT u.burg, u.cell, u.name, u.prof, u.species, u.is_null, u.spark, CASE WHEN u.is_null THEN 0 ELSE 0.3 END,
            CASE WHEN u.is_null THEN 0 ELSE 1.5 END, u.temper, u.instinct, u.motivation, jsonb_build_array(u.temper, u.instinct),
            u.links::jsonb, 'CIVILIAN', u.unit, u.stage, u.age, u.childhood, false, u.burg::text, u.wp_type, u.wp_name, u.want, u.flaw, u.line
     FROM unnest($1::int[], $2::int[], $3::text[], $4::text[], $5::text[], $6::boolean[], $7::text[], $8::text[], $9::text[],
                 $10::text[], $11::text[], $12::int[], $13::text[], $14::int[], $15::text[], $16::text[], $17::text[], $18::text[], $19::text[], $20::text[])
          AS u(burg, cell, name, prof, species, is_null, spark, temper, instinct, motivation, links, unit, stage, age, childhood, wp_type, wp_name, want, flaw, line)`,
    [
      rows.map((r) => r.d.burgId), rows.map((r) => r.d.homeCellId || null), rows.map((r) => r.name), rows.map((r) => r.d.profession),
      rows.map((r) => r.d.species), rows.map((r) => r.d.isNull), rows.map((r) => r.d.sparkTier), rows.map((r) => r.temper),
      rows.map((r) => r.instinct), rows.map((r) => `Keeping the household of ${r.d.name} going.`),
      rows.map((r) => JSON.stringify([{ targetNpcId: `citizen:${r.d.citizenId}`, citizenId: r.d.citizenId, name: r.d.name, relation: "parent", relationship: "parent", trust: 0.9, since: tick }])),
      rows.map((r) => r.d.unitSize - 1), rows.map((r) => r.heirStage), rows.map((r) => r.heirAge),
      rows.map((r) => `Took over the household when ${r.d.name} died.`), rows.map((r) => r.wp.type), rows.map((r) => r.wp.name),
      rows.map((r) => r.motives.want), rows.map((r) => r.motives.flaw), rows.map((r) => r.motives.lineWontCross),
    ]
  );
}
