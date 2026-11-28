/**
 * Brings the sea into the world (docs/ECONOMY_AND_LAND_DESIGN.md §7):
 * 1. adds the open-ocean cells the map import left out (ids after the existing cells; nothing renumbers),
 * 2. computes each water cell's zone, current and upwelling, and settles its nutrients.
 * Idempotent: cells already present are skipped and the sea's geography is recomputed in place.
 *
 *   node dist/db/marineSetup.js            (uses DATABASE_URL)
 */
import { parseAzgaarMap, type ParsedAzgaarMap } from "./parseAzgaarMap.js";
import {
  buildAdjacency,
  computeMarineGeography,
  isWaterHeight,
  MARINE_ZONE_CODES,
  marinePlantCap,
  marineZone,
  settleNutrients,
  type MarineCellIn,
} from "../engine/marine/geography.js";

export async function setupMarine(db: any, parsed?: ParsedAzgaarMap): Promise<{ added: number; water: number; zones: Record<string, number> }> {
  const map = parsed || parseAzgaarMap();
  // The columns come from migration 0014; a fresh import may run before migrations, so make sure of them here.
  for (const col of ["marine_zone SMALLINT", "current_x REAL DEFAULT 0", "current_y REAL DEFAULT 0", "upwelling REAL DEFAULT 0", "eco_nutrients REAL DEFAULT 0"]) {
    await db.query(`ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS ${col}`);
  }

  // 1. The open ocean.
  const existing = new Set<number>(
    (await db.query(`SELECT id FROM sim_cells WHERE id >= $1`, [map.cells.length])).rows.map((r: any) => Number(r.id))
  );
  const toAdd = map.openOcean.filter((c) => !existing.has(c.i));
  for (let k = 0; k < toAdd.length; k += 2000) {
    const chunk = toAdd.slice(k, k + 2000);
    await db.query(
      `INSERT INTO sim_cells (id, biome, population, center_x, center_y, elevation, base_temp, current_temp, geometry,
                              eco_plants, eco_prey, eco_predators, eco_resources, eco_health, eco_max, feature_id, cell_type)
       SELECT u.id, '0', 0, u.x, u.y, u.h, u.t, u.t, u.g, 30, 30, 10, 100, 100, 100, u.f, u.ct
       FROM unnest($1::int[], $2::real[], $3::real[], $4::int[], $5::real[], $6::text[], $7::int[], $8::smallint[])
         AS u(id, x, y, h, t, g, f, ct)
       ON CONFLICT (id) DO NOTHING`,
      [
        chunk.map((c) => c.i), chunk.map((c) => c.p[0]), chunk.map((c) => c.p[1]), chunk.map((c) => c.elevation),
        chunk.map((c) => (Number.isFinite(c.baseTemp) ? c.baseTemp : 15)), chunk.map((c) => c.geometry),
        chunk.map((c) => c.featureId || 0), chunk.map((c) => c.cellType || -3),
      ]
    );
  }

  // 2. The sea's geography.
  const rows = (await db.query(
    `SELECT id, center_x, center_y, COALESCE(elevation, 0) AS elevation, COALESCE(base_temp, 15) AS temp,
            COALESCE(river_id, 0) AS river_id, COALESCE(flux, 0) AS flux
     FROM sim_cells ORDER BY id`
  )).rows;
  const cells: MarineCellIn[] = rows.map((r: any) => ({
    id: Number(r.id), x: Number(r.center_x), y: Number(r.center_y), elevation: Number(r.elevation),
    temp: Number(r.temp), riverId: Number(r.river_id), flux: Number(r.flux),
  }));
  const adj = buildAdjacency(cells);
  const geo = computeMarineGeography(cells, adj, { mapHeight: map.height, winds: map.winds });
  const nut = settleNutrients(cells, adj, geo);

  const ids: number[] = [], zones: number[] = [], cx: number[] = [], cy: number[] = [], up: number[] = [], nu: number[] = [], caps: number[] = [];
  const zoneCounts: Record<string, number> = {};
  const added = new Set(toAdd.map((c) => c.i));
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]!;
    if (!isWaterHeight(c.elevation)) continue;
    const z = marineZone(c, nut[i]!);
    zoneCounts[z] = (zoneCounts[z] || 0) + 1;
    ids.push(c.id); zones.push(MARINE_ZONE_CODES[z]); cx.push(geo.currentX[i]!); cy.push(geo.currentY[i]!);
    up.push(Math.round(geo.upwelling[i]! * 10) / 10); nu.push(Math.round(nut[i]! * 10) / 10);
    caps.push(added.has(c.id) ? marinePlantCap(nut[i]!, MARINE_ZONE_CODES[z]) : -1);
  }
  for (let k = 0; k < ids.length; k += 5000) {
    const sl = (a: number[]) => a.slice(k, k + 5000);
    await db.query(
      `UPDATE sim_cells c SET marine_zone = u.z, current_x = u.cx, current_y = u.cy, upwelling = u.up, eco_nutrients = u.nu,
              eco_plants = CASE WHEN u.cap >= 0 THEN u.cap ELSE c.eco_plants END
       FROM unnest($1::int[], $2::smallint[], $3::real[], $4::real[], $5::real[], $6::real[], $7::real[]) AS u(id, z, cx, cy, up, nu, cap)
       WHERE c.id = u.id`,
      [sl(ids), sl(zones), sl(cx), sl(cy), sl(up), sl(nu), sl(caps)]
    );
  }
  return { added: toAdd.length, water: ids.length, zones: zoneCounts };
}

if (require.main === module) {
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pool = require("./pool.js").default;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { migrate } = require("./migrate.js");
    await migrate(pool);
    const res = await setupMarine(pool);
    console.log(`[marineSetup] Added ${res.added} open-ocean cells; ${res.water} water cells: ${JSON.stringify(res.zones)}`);
    await pool.end();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
