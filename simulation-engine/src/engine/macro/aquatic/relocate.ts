/**
 * The Coastal Theocracy lives under the sea (docs/ECONOMY_AND_LAND_DESIGN.md §7.6; world/Canon/08).
 *
 * The map places every town on land. The Theocracy's whale-lords, dolphin priests and crab artisans live beneath
 * the waves, so almost all its towns are moved to the sea beside them; a few stay on land as the ports where they
 * trade with the dry peoples. A moved town settles the richest water near its old site, keeps its mines and
 * quarries (worked on the sea floor), trades its fields, herds and forests for the sea's fish, pearls, blubber
 * and coral, and its farmers, herders, woodcutters and hunters take up the nets. Everything else (its people,
 * homes, workshops, garrison, stores) moves with it. Ruins stay where they fell.
 *
 * Run once when the world is made (db/ingestHolgalandMap.ts, after the sea is set up) and once on a world made
 * before this rule (db/relocateSeaTowns.ts). It does nothing to a faction already living under the sea.
 */
import type { Db } from "../../deltas/types.js";
import { GOOD_ROLE_BY_ID } from "../../economy/goodCatalog.js";
import { ZONE_RICHNESS } from "../../marine/geography.js";
import { stockFor } from "../burgOperations/gathering.js";
import { AQUATIC_FACTIONS, aquaticZoneCodes, underseaProfile, zoneName } from "./peoples.js";

/** Peoples whose towns are moved under the sea, and how many of their towns stay on land to trade. */
export const SEA_DWELLERS: Record<number, { keepOnLand: number }> = {
  41: { keepOnLand: 2 },
};

/** How far (map units) a town may move to reach the sea. */
export const MOVE_REACH = 200;

/** Trades of the land's fields, herds and forests, who take up the sea's work: four fishers to each coral-cutter. */
export const LAND_GATHERER_TRADES = Array.from(
  new Set(
    Object.values(GOOD_ROLE_BY_ID)
      .filter((r) => r.kind === "primary" && !r.isAquatic && stockFor(r.goodKey) !== "GROUND")
      .map((r) => r.profession)
      .filter((p) => p !== "Disenfranchised Laborer")
  )
).sort();
export const QUARRY_SHARE = 0.2;

export interface SeaTownCandidate {
  burgId: number;
  name: string;
  port: boolean;
  isCapital: boolean;
  /** Cells of other factions near it: a frontier town, where the dry peoples come to trade. */
  foreignNeighbours: number;
  people: number;
}

/**
 * Which towns stay on land: ports first, then the frontier towns nearest other peoples, never the capital.
 * Ruins are not candidates.
 */
export function townsKeptOnLand(towns: SeaTownCandidate[], keep: number): Set<number> {
  const order = towns
    .filter((t) => !t.isCapital)
    .slice()
    .sort((a, b) => Number(b.port) - Number(a.port) || b.foreignNeighbours - a.foreignNeighbours || b.people - a.people || a.burgId - b.burgId);
  return new Set(order.slice(0, keep).map((t) => t.burgId));
}

export interface SeaCell {
  id: number;
  zone: number;
  dist: number;
  x: number;
  y: number;
}

/** The water a town settles: the richest within half again the distance of the nearest. */
export function pickSeaCell(cells: SeaCell[], taken: Set<number>): SeaCell | null {
  const open = cells.filter((c) => !taken.has(c.id)).sort((a, b) => a.dist - b.dist || a.id - b.id);
  if (open.length === 0) return null;
  const reach = open[0]!.dist * 1.5 + 1e-9;
  return open
    .filter((c) => c.dist <= reach)
    .sort((a, b) => (ZONE_RICHNESS[b.zone] ?? 0) - (ZONE_RICHNESS[a.zone] ?? 0) || a.dist - b.dist || a.id - b.id)[0]!;
}

type Slot = { goodId: number; key: string; share: number; [k: string]: unknown };

/**
 * A moved town's gathering: its mines and quarries stay (worked on the sea floor); the share its fields, herds
 * and forests had goes to the sea's goods of its new water.
 */
export function seaProfileFrom(profile: { primary?: Slot[]; [k: string]: unknown } | null, zone: number): { primary: Slot[]; [k: string]: unknown } {
  const old = Array.isArray(profile?.primary) ? profile!.primary! : [];
  const kept = old.filter((s) => stockFor(String(s.key)) === "GROUND" || stockFor(String(s.key)) === "SEA");
  const freed = Math.max(0, 1 - kept.reduce((t, s) => t + (Number(s.share) || 0), 0));
  const sea = underseaProfile(zone).primary.filter((s) => stockFor(s.key) === "SEA");
  const seaTotal = sea.reduce((t, s) => t + s.share, 0) || 1;
  const primary: Slot[] = kept.map((s) => ({ ...s }));
  for (const s of sea) {
    const add = (freed * s.share) / seaTotal;
    if (add <= 0) continue;
    const have = primary.find((p) => p.key === s.key);
    if (have) have.share = Math.round(((Number(have.share) || 0) + add) * 10000) / 10000;
    else primary.push({ goodId: s.goodId, key: s.key, share: Math.round(add * 10000) / 10000 });
  }
  if (primary.length === 0) return { ...(profile || {}), primary: underseaProfile(zone).primary };
  return { ...(profile || {}), primary };
}

export interface RelocationResult {
  moved: Array<{ burgId: number; name: string; fromCell: number; toCell: number; zone: string }>;
  keptOnLand: string[];
}

/** Moves a sea-dwelling faction's towns under the sea. Idempotent. */
export async function relocateSeaTowns(client: Db, opts: { tick?: number; loreDate?: string } = {}): Promise<RelocationResult> {
  const result: RelocationResult = { moved: [], keptOnLand: [] };
  for (const [fidStr, rule] of Object.entries(SEA_DWELLERS)) {
    const factionId = Number(fidStr);
    const zones = aquaticZoneCodes(factionId);
    if (zones.length === 0) continue;
    const townsRes = await client.query(
      `SELECT b.burg_id, b.name, b.cell_id, b.port, b.is_capital, b.settlement_type, b.resource_profile,
              b.pop_null + COALESCE(b.pop_attuned, 0) AS people, c.center_x, c.center_y,
              (SELECT count(*) FROM sim_cells o
                WHERE o.faction_id IS NOT NULL AND o.faction_id <> $1
                  AND o.center_x BETWEEN c.center_x - 120 AND c.center_x + 120
                  AND o.center_y BETWEEN c.center_y - 120 AND c.center_y + 120) AS foreign_neighbours
       FROM sim_burg_economy b JOIN sim_cells c ON c.id = b.cell_id
       WHERE c.faction_id = $1 AND (b.parent_burg_id IS NULL OR b.parent_burg_id = 0)
         AND b.name NOT LIKE '[Ruin]%'
       ORDER BY b.burg_id`,
      [factionId]
    );
    const towns = townsRes.rows;
    const onLand = towns.filter((t: any) => String(t.settlement_type) !== "UNDERSEA");
    // Already under the sea, but for its trading ports.
    if (onLand.length <= rule.keepOnLand) continue;
    const kept = townsKeptOnLand(
      onLand.map((t: any) => ({
        burgId: Number(t.burg_id), name: String(t.name), port: !!t.port, isCapital: !!t.is_capital,
        foreignNeighbours: Number(t.foreign_neighbours) || 0, people: Number(t.people) || 0,
      })),
      rule.keepOnLand
    );
    result.keptOnLand.push(...onLand.filter((t: any) => kept.has(Number(t.burg_id))).map((t: any) => String(t.name)));
    const occupied = new Set<number>(
      (await client.query(`SELECT cell_id FROM sim_burg_economy WHERE cell_id IS NOT NULL`)).rows.map((r: any) => Number(r.cell_id))
    );
    const movers = onLand.filter((t: any) => !kept.has(Number(t.burg_id)));
    for (const t of movers) {
      const cx = Number(t.center_x) || 0;
      const cy = Number(t.center_y) || 0;
      const near = await client.query(
        `SELECT id, marine_zone, center_x, center_y, sqrt((center_x - $1)^2 + (center_y - $2)^2) AS dist
         FROM sim_cells
         WHERE biome = '0' AND marine_zone = ANY($3::int[])
           AND (faction_id IS NULL OR faction_id = $4)
           AND center_x BETWEEN $1 - $5 AND $1 + $5 AND center_y BETWEEN $2 - $5 AND $2 + $5
         ORDER BY (center_x - $1)^2 + (center_y - $2)^2 ASC, id ASC
         LIMIT 24`,
        [cx, cy, zones, factionId, MOVE_REACH]
      );
      const cell = pickSeaCell(
        near.rows.map((r: any) => ({ id: Number(r.id), zone: Number(r.marine_zone), dist: Number(r.dist), x: Number(r.center_x), y: Number(r.center_y) })),
        occupied
      );
      if (!cell) continue;
      occupied.add(cell.id);
      const burgId = Number(t.burg_id);
      const fromCell = Number(t.cell_id);
      let profile: any = null;
      try {
        profile = typeof t.resource_profile === "string" ? JSON.parse(t.resource_profile) : t.resource_profile;
      } catch {
        profile = null;
      }
      const newProfile = seaProfileFrom(profile, cell.zone);
      await client.query(`UPDATE sim_cells SET faction_id = $2 WHERE id = $1`, [cell.id, factionId]);
      await client.query(
        `UPDATE sim_burg_economy SET cell_id = $2, x = $3, y = $4, settlement_type = 'UNDERSEA', resource_profile = $5 WHERE burg_id = $1`,
        [burgId, cell.id, cell.x, cell.y, JSON.stringify(newProfile)]
      );
      await client.query(`UPDATE sim_infrastructure SET cell_id = $2 WHERE burg_id = $1`, [burgId, cell.id]);
      // Its regional map is drawn anew on the sea floor (regionalPlots places its plots again).
      await client.query(`DELETE FROM sim_regional_plots WHERE burg_id = $1`, [burgId]);
      await client.query(`UPDATE entities SET cell_id = $2 WHERE cell_id = $1`, [fromCell, cell.id]);
      await client.query(`UPDATE population_demographics SET home_cell_id = $2 WHERE home_cell_id = $1`, [fromCell, cell.id]);
      // Its fields, herds and forests are left behind: their people take up the nets and the coral-saws.
      await client.query(
        `WITH gone AS (
           DELETE FROM population_cohorts WHERE burg_id = $1 AND profession = ANY($2::text[]) RETURNING *
         ), split AS (
           SELECT species, age_band, spark_tier, is_null, allegiance, 'Fisherman' AS profession,
                  sum(count - floor(count * $3::real)::int) AS n FROM gone GROUP BY 1, 2, 3, 4, 5
           UNION ALL
           SELECT species, age_band, spark_tier, is_null, allegiance, 'Quarryman' AS profession,
                  sum(floor(count * $3::real)::int) AS n FROM gone GROUP BY 1, 2, 3, 4, 5
         )
         INSERT INTO population_cohorts (burg_id, species, profession, age_band, spark_tier, is_null, allegiance, count)
         SELECT $1, species, profession, age_band, spark_tier, is_null, allegiance, n FROM split WHERE n > 0
         ON CONFLICT (burg_id, species, profession, age_band, spark_tier, is_null, allegiance)
         DO UPDATE SET count = population_cohorts.count + EXCLUDED.count`,
        [burgId, LAND_GATHERER_TRADES, QUARRY_SHARE]
      );
      await client.query(
        `UPDATE population_demographics SET profession = 'Fisherman' WHERE settlement_id = $1 AND profession = ANY($2::text[])`,
        [burgId, LAND_GATHERER_TRADES]
      ).catch(() => undefined);
      const zone = zoneName(cell.zone) || "SHELF";
      await client.query(
        `INSERT INTO sim_events (tick, type, message, tier, lore_date, burg_id, faction_id, cell_id)
         VALUES ($1, 'TOWN_BENEATH_THE_WAVES', $2, 'MAJOR', $3, $4, $5, $6)`,
        [
          opts.tick ?? 0,
          `${t.name} lies beneath the waves: the ${AQUATIC_FACTIONS[factionId]?.peoples || "sea-folk"} keep their city on the ${zone.toLowerCase()} beside the old shore (Cell ${cell.id}).`,
          opts.loreDate ?? "",
          burgId,
          factionId,
          cell.id,
        ]
      );
      result.moved.push({ burgId, name: String(t.name), fromCell, toCell: cell.id, zone });
    }
  }
  return result;
}
