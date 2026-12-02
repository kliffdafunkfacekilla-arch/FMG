/**
 * Repairs citizen-ledger corruption accumulated before the recruitment & aging guards:
 * 1. Restores any CHILD or multi-person (unit_size > 1) row wrongly flipped into
 *    CULTIST_INFILTRATOR, MANDATE_ZEALOT, WARDEN, WARDEN_PILGRIM, or MAD_HERMIT back to CIVILIAN.
 * 2. Promotes any remaining living citizen age >= 18 with life_stage = 'CHILD' to 'ADULT'.
 * 3. Removes stale `entities` rows only for those restored multi-person/child rows when unreferenced.
 * 4. Rebuilds `population_cohorts` cleanly via `backfillPopulationCohorts({ force: true })` and
 *    verifies `checkCohortConservation` reports 0 mismatches.
 * 5. Resets orphaned `world_clock.mode = 'session'` back to `'live'`.
 *
 * Dry-run by default (rolls back); pass `--apply` to commit changes.
 */
import pool from "../db/pool.js";
import { migrate } from "../db/migrate.js";
import { backfillPopulationCohorts, checkCohortConservation } from "../engine/entities/population.js";
import { setClockMode } from "../engine/clock/clock.js";

const FACTION_ROLES = [
  "CULTIST_INFILTRATOR",
  "MANDATE_ZEALOT",
  "WARDEN",
  "WARDEN_PILGRIM",
  "MAD_HERMIT",
];

async function main() {
  const apply = process.argv.includes("--apply");
  const client = await pool.connect();
  try {
    await migrate(client);
    await client.query("BEGIN");

    const tickRes = await client.query(`SELECT COALESCE(MAX(tick), 1)::int AS tick FROM sim_calendar`);
    const tick = Number(tickRes.rows[0]?.tick || 1);

    const restoredRes = await client.query(
      `UPDATE population_demographics
       SET allegiance_status = 'CIVILIAN',
           life_stage = CASE WHEN life_stage = 'CHILD' AND COALESCE(age, 0) >= 18 THEN 'ADULT' ELSE life_stage END
       WHERE allegiance_status = ANY($1::text[])
         AND (life_stage = 'CHILD' OR COALESCE(unit_size, 1) > 1)
       RETURNING citizen_id, life_stage, COALESCE(unit_size, 1)::int AS unit_size`,
      [FACTION_ROLES]
    );
    const restoredIds: number[] = restoredRes.rows.map((r: any) => Number(r.citizen_id));
    console.log(`[repair] Restored corrupt faction rows -> CIVILIAN: ${restoredIds.length}`);

    const agedChildrenRes = await client.query(
      `UPDATE population_demographics
       SET life_stage = 'ADULT'
       WHERE allegiance_status NOT IN ('DECEASED', 'DEPARTED')
         AND life_stage = 'CHILD'
         AND COALESCE(age, 0) >= 18`
    );
    console.log(`[repair] Graduated age>=18 CHILD rows -> ADULT: ${agedChildrenRes.rowCount || 0}`);

    // Phase 2 collapsed citizen bridge rows into population_demographics.sim_lod; only demote sim_lod here.
    let removedEntityRows = 0;
    if (restoredIds.length > 0) {
      const refIds = restoredIds.map((id) => `citizen:${id}`);
      const demoteRes = await client.query(
        `UPDATE population_demographics p
         SET sim_lod = 'BACKGROUND'
         WHERE ('citizen:' || p.citizen_id) = ANY($1::text[])
           AND p.sim_lod = 'ACTIVE'
           AND NOT EXISTS (SELECT 1 FROM promoted_slots ps WHERE ps.citizen_id = p.citizen_id)
           AND NOT EXISTS (SELECT 1 FROM sim_threads st WHERE ('citizen:' || p.citizen_id) = ANY(st.actor_ids))
           AND NOT EXISTS (SELECT 1 FROM sim_story_arcs sa WHERE sa.actor_id = ('citizen:' || p.citizen_id))
           AND NOT EXISTS (
             SELECT 1 FROM sim_trade_shipments ts
             WHERE ts.merchant_citizen_id = p.citizen_id
                OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(COALESCE(ts.crew_citizen_ids, '[]'::jsonb)) c WHERE c = p.citizen_id::text)
           )`,
        [refIds]
      );
      removedEntityRows = demoteRes.rowCount || 0;
    }
    console.log(`[repair] Cleared unreferenced entities entries for restored group/child rows: ${removedEntityRows}`);

    const bf = await backfillPopulationCohorts(client, { force: true, tick });
    const report = await checkCohortConservation(client);
    console.log(
      `[repair] Cohorts rebuilt: ${bf.cohorts} buckets (${bf.cohortPeople} cohort people, ${bf.notablePeople} notables), conservation ${report.exactMatches}/${report.burgsChecked} exact (${report.mismatches.length} mismatches, maxLedgerDrift=${report.maxLedgerDriftPct}%)`
    );

    const wcBefore = (await client.query(`SELECT mode, running, tick_in_progress FROM world_clock WHERE id = 1`)).rows[0];
    if (wcBefore && wcBefore.mode === "session") {
      await setClockMode(client, "live");
      console.log(`[repair] Reset world_clock.mode '${wcBefore.mode}' -> 'live'.`);
    }

    if (report.mismatches.length > 0) {
      throw new Error(`Conservation mismatches remain after repair: ${JSON.stringify(report.mismatches.slice(0, 5))}`);
    }

    if (apply) {
      await client.query("COMMIT");
      console.log("[repair] COMMITTED live database repair.");
    } else {
      await client.query("ROLLBACK");
      console.log("[repair] DRY RUN complete (rolled back). Pass --apply to commit.");
    }
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[repair] Failed:", e);
  process.exit(1);
});
