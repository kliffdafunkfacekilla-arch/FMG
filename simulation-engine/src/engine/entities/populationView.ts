/**
 * Pure canonical population selectors and single-source-of-truth projections (Phase 1).
 * Zero DB, API, or UI imports (Rule 8).
 */

import type { CohortKey } from "./population.js";

/**
 * Canonical statuses where a citizen counts among a town's living residents.
 * Soldiers, wardens, the dead (`DECEASED`), and the departed (`DEPARTED`) are excluded.
 */
export const RESIDENT_STATUSES = [
  "CIVILIAN",
  "ON_CARAVAN",
  "ON_VOYAGE",
  "ON_EXPEDITION",
  "CULTIST_INFILTRATOR",
  "MANDATE_ZEALOT",
] as const;

const RESIDENT_STATUS_SET = new Set<string>(RESIDENT_STATUSES);

export interface ResidentLike {
  citizenId: number;
  burgId?: number | null | undefined;
  settlementId?: number | null | undefined;
  species: string;
  profession: string;
  lifeStage?: string | undefined;
  ageBand?: string | undefined;
  sparkTier: string;
  isNull: boolean;
  allegianceStatus: string;
  unitSize: number;
  isNotable?: boolean | undefined;
}

export function isResidentStatus(status: string | null | undefined): boolean {
  return Boolean(status && RESIDENT_STATUS_SET.has(status));
}

function residentBurgId(r: ResidentLike): number {
  return Number(r.burgId ?? r.settlementId ?? 0);
}

function residentAgeBand(r: ResidentLike): string {
  const stage = String(r.ageBand ?? r.lifeStage ?? "ADULT").toUpperCase();
  if (stage === "CHILD") return "CHILD";
  if (stage === "ELDER") return "ELDER";
  return "ADULT";
}

export function getBurgResidents<T extends ResidentLike>(citizens: Iterable<T>, burgId: number): T[] {
  const out: T[] = [];
  for (const c of citizens) {
    if (residentBurgId(c) === burgId && isResidentStatus(c.allegianceStatus)) {
      out.push(c);
    }
  }
  return out;
}

export function getBurgWorkforce(
  citizens: Iterable<ResidentLike>,
  burgId: number
): Record<string, { records: number; people: number }> {
  const out: Record<string, { records: number; people: number }> = {};
  for (const c of citizens) {
    if (residentBurgId(c) !== burgId || !isResidentStatus(c.allegianceStatus)) continue;
    if (residentAgeBand(c) === "CHILD") continue;
    const prof = c.profession || "Laborer";
    const cur = out[prof] || { records: 0, people: 0 };
    cur.records += 1;
    cur.people += Math.max(1, Number(c.unitSize) || 1);
    out[prof] = cur;
  }
  return out;
}

export function getBurgHeadcountsFromCitizens(
  citizens: Iterable<ResidentLike>
): Map<number, { popNull: number; popAttuned: number }> {
  const map = new Map<number, { popNull: number; popAttuned: number }>();
  for (const c of citizens) {
    const bid = residentBurgId(c);
    if (bid <= 0 || !isResidentStatus(c.allegianceStatus)) continue;
    if (residentAgeBand(c) === "CHILD") continue;
    const u = Math.max(1, Number(c.unitSize) || 1);
    let entry = map.get(bid);
    if (!entry) {
      entry = { popNull: 0, popAttuned: 0 };
      map.set(bid, entry);
    }
    if (c.isNull) entry.popNull += u;
    else entry.popAttuned += u;
  }
  return map;
}

/**
 * Pure projection of `population_cohorts` buckets from `population_demographics` records.
 * Only living `CIVILIAN` non-notable records belong to `population_cohorts` buckets.
 */
export function deriveCohortsFromCitizens(
  citizens: Iterable<ResidentLike>,
  notableIds?: ReadonlySet<number>,
  burgFilter?: ReadonlySet<number>
): Array<CohortKey & { count: number }> {
  const grouped = new Map<string, CohortKey & { count: number }>();
  for (const c of citizens) {
    const bid = residentBurgId(c);
    if (bid <= 0) continue;
    if (burgFilter && !burgFilter.has(bid)) continue;
    if (c.allegianceStatus !== "CIVILIAN") continue;
    if (c.isNotable || notableIds?.has(c.citizenId)) continue;

    const u = Math.max(1, Number(c.unitSize) || 1);
    const key: CohortKey = {
      burgId: bid,
      species: c.species || "Avian",
      profession: c.profession || "Laborer",
      ageBand: residentAgeBand(c),
      sparkTier: c.sparkTier || "NONE",
      isNull: Boolean(c.isNull),
      allegiance: "CIVILIAN",
    };
    const strKey = `${key.burgId}\0${key.species}\0${key.profession}\0${key.ageBand}\0${key.sparkTier}\0${key.isNull ? 1 : 0}\0${key.allegiance}`;
    const prev = grouped.get(strKey);
    if (prev) prev.count += u;
    else grouped.set(strKey, { ...key, count: u });
  }
  return Array.from(grouped.values())
    .filter((c) => c.count > 0)
    .sort(
      (a, b) =>
        a.burgId - b.burgId ||
        a.profession.localeCompare(b.profession) ||
        a.species.localeCompare(b.species) ||
        a.ageBand.localeCompare(b.ageBand) ||
        a.sparkTier.localeCompare(b.sparkTier) ||
        Number(a.isNull) - Number(b.isNull)
    );
}
