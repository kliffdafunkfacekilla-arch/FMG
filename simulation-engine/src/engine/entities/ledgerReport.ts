/**
 * The town ledger reconciliation (docs/CITIZEN_LEDGER_PLAN.md): for each town, the three counts of its people
 * side by side, so a tool or a suite can see whether they agree.
 *
 * - headcount: `sim_burg_economy.pop_null + pop_attuned`, the counter the food, birth, army and map rules read.
 *   It counts working-age people (adults and elders), not children.
 * - groups: the trade groups (`population_cohorts`, CIVILIAN) plus the civilian notables that keep their own
 *   record outside them (registered in `entities`), split into working age and children.
 * - records: the citizen records (`population_demographics`) at home or away on a caravan, voyage, or expedition (TOWN_PEOPLE_STATUSES),
 *   `unit_size` people each, split the same way. One record is one worker of 12.
 *
 * People who left (or died outside the day's births and deaths) leave the headcount at once but wait in the
 * departure pool until a full worker has gone, so the headcount is compared with records less that pool. The growth
 * pool (births less deaths not yet a full worker) is in neither count. Tolerance: one worker (12 people).
 */
import type { Db } from "../deltas/types.js";
import { WORKER_SIZE } from "../macro/burgOperations/housing.js";

export interface TownLedger {
  burgId: number;
  name: string;
  headcount: number;
  /** Less the departure pool: people already gone from the headcount whose worker has not yet left the records. */
  pools: number;
  /** Births less deaths not yet a full worker (in neither count). */
  growthPool: number;
  groupsWorking: number;
  groupsChildren: number;
  recordsWorking: number;
  recordsChildren: number;
  /** Living civilian records in the town (workers and children). */
  records: number;
}

export interface LedgerReport {
  towns: TownLedger[];
  totals: Omit<TownLedger, "burgId" | "name">;
  /** Towns where the headcount and the records (with pools) differ by more than one worker. */
  headcountOff: TownLedger[];
  /** Towns where the groups and the records differ by more than one worker (working age or children). */
  groupsOff: TownLedger[];
  /** Towns with people in the headcount but no living civilian record. */
  townsWithoutRecords: number;
  tolerance: number;
}

export const LEDGER_TOLERANCE = WORKER_SIZE;

/**
 * Where a citizen stands when it counts among its town's people: at home, away with one of its caravans, or living
 * among the townsfolk as a cult's infiltrator or a Mandate zealot. Soldiers, wardens, the dead and the departed are
 * not the town's people.
 */
export const TOWN_PEOPLE_STATUSES = ["CIVILIAN", "ON_CARAVAN", "ON_VOYAGE", "ON_EXPEDITION", "CULTIST_INFILTRATOR", "MANDATE_ZEALOT"] as const;

export function headcountGap(t: TownLedger): number {
  return t.headcount - (t.recordsWorking + t.pools);
}

export function groupsGap(t: TownLedger): { working: number; children: number } {
  return { working: t.groupsWorking - t.recordsWorking, children: t.groupsChildren - t.recordsChildren };
}

/** Three queries regardless of world size. */
export async function reconcileTownLedgers(db: Db, burgIds?: number[]): Promise<LedgerReport> {
  const filter = Array.isArray(burgIds) && burgIds.length > 0;
  const towns = new Map<number, TownLedger>();
  const town = (id: number, name = ""): TownLedger => {
    let t = towns.get(id);
    if (!t) {
      t = { burgId: id, name, headcount: 0, pools: 0, growthPool: 0, groupsWorking: 0, groupsChildren: 0, recordsWorking: 0, recordsChildren: 0, records: 0 };
      towns.set(id, t);
    }
    return t;
  };

  const burgs = await db.query(
    `SELECT burg_id, name, (COALESCE(pop_null, 0) + COALESCE(pop_attuned, 0))::bigint AS headcount,
            (-COALESCE(pop_departure_pool, 0))::float8 AS pools, COALESCE(pop_growth_pool, 0)::float8 AS growth
     FROM sim_burg_economy ${filter ? "WHERE burg_id = ANY($1::int[])" : ""} ORDER BY burg_id`,
    filter ? [burgIds] : []
  );
  for (const r of burgs.rows) {
    const t = town(Number(r.burg_id), String(r.name || ""));
    t.headcount = Number(r.headcount) || 0;
    t.pools = Math.round(Number(r.pools) || 0);
    t.growthPool = Math.round(Number(r.growth) || 0);
  }

  const groups = await db.query(
    `SELECT burg_id, (age_band = 'CHILD') AS child, COALESCE(SUM(count), 0)::bigint AS people
     FROM population_cohorts
     WHERE allegiance = 'CIVILIAN' AND count > 0 ${filter ? "AND burg_id = ANY($1::int[])" : ""}
     GROUP BY 1, 2`,
    filter ? [burgIds] : []
  );
  for (const r of groups.rows) {
    const t = town(Number(r.burg_id));
    if (r.child) t.groupsChildren += Number(r.people) || 0;
    else t.groupsWorking += Number(r.people) || 0;
  }

  const recs = await db.query(
    `SELECT p.settlement_id AS burg_id, (p.life_stage = 'CHILD') AS child,
            COUNT(*)::int AS n, COALESCE(SUM(COALESCE(p.unit_size, 1)), 0)::bigint AS people,
            COALESCE(SUM(COALESCE(p.unit_size, 1)) FILTER (
              WHERE COALESCE(p.unit_size, 1) = 1 AND EXISTS (SELECT 1 FROM entities e WHERE e.source_table = 'population_demographics' AND e.source_id = p.citizen_id::text)
            ), 0)::bigint AS notable_people
     FROM population_demographics p
     WHERE p.allegiance_status = ANY(${filter ? "$2" : "$1"}::text[]) AND p.settlement_id IS NOT NULL ${filter ? "AND p.settlement_id = ANY($1::int[])" : ""}
     GROUP BY 1, 2`,
    filter ? [burgIds, [...TOWN_PEOPLE_STATUSES]] : [[...TOWN_PEOPLE_STATUSES]]
  );
  for (const r of recs.rows) {
    const t = town(Number(r.burg_id));
    const people = Number(r.people) || 0;
    const notable = Number(r.notable_people) || 0;
    t.records += Number(r.n) || 0;
    if (r.child) { t.recordsChildren += people; t.groupsChildren += notable; }
    else { t.recordsWorking += people; t.groupsWorking += notable; }
  }

  const list = Array.from(towns.values()).sort((a, b) => a.burgId - b.burgId);
  const totals = { headcount: 0, pools: 0, growthPool: 0, groupsWorking: 0, groupsChildren: 0, recordsWorking: 0, recordsChildren: 0, records: 0 };
  for (const t of list) for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += t[k];
  const tol = LEDGER_TOLERANCE;
  return {
    towns: list,
    totals,
    headcountOff: list.filter((t) => Math.abs(headcountGap(t)) > tol),
    groupsOff: list.filter((t) => {
      const g = groupsGap(t);
      return Math.abs(g.working) > tol || Math.abs(g.children) > tol;
    }),
    townsWithoutRecords: list.filter((t) => t.headcount > 0 && t.records === 0).length,
    tolerance: tol,
  };
}

/** A few lines for a console: totals, how many towns are off, and the worst of them. */
export function formatLedgerReport(rep: LedgerReport, worst = 5): string {
  const T = rep.totals;
  const lines = [
    `Towns ${rep.towns.length}: headcount ${T.headcount.toLocaleString()} (pools ${T.pools.toLocaleString()}) | ` +
      `groups ${T.groupsWorking.toLocaleString()} working + ${T.groupsChildren.toLocaleString()} children | ` +
      `records ${T.recordsWorking.toLocaleString()} working + ${T.recordsChildren.toLocaleString()} children (${T.records.toLocaleString()} citizens)`,
    `Off by more than ${rep.tolerance}: headcount vs records in ${rep.headcountOff.length} towns, groups vs records in ${rep.groupsOff.length}; ` +
      `${rep.townsWithoutRecords} peopled towns without records.`,
  ];
  const byHead = [...rep.headcountOff].sort((a, b) => Math.abs(headcountGap(b)) - Math.abs(headcountGap(a))).slice(0, worst);
  for (const t of byHead) lines.push(`  headcount ${t.name || t.burgId}: ${t.headcount} vs records ${t.recordsWorking} + pools ${t.pools} (gap ${headcountGap(t)})`);
  const byGroup = [...rep.groupsOff].sort((a, b) => {
    const ga = groupsGap(a); const gb = groupsGap(b);
    return Math.abs(gb.working) + Math.abs(gb.children) - Math.abs(ga.working) - Math.abs(ga.children);
  }).slice(0, worst);
  for (const t of byGroup) {
    const g = groupsGap(t);
    lines.push(`  groups ${t.name || t.burgId}: working ${t.groupsWorking} vs ${t.recordsWorking} (${g.working}), children ${t.groupsChildren} vs ${t.recordsChildren} (${g.children})`);
  }
  return lines.join("\n");
}
