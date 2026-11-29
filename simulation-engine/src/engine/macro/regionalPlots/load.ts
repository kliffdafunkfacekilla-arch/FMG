/**
 * Loads the towns whose buildings outnumber their plots, with the land of their region (regionalPlots/step.ts).
 */
import type { Plot, PlotKind } from "./place.js";
import { needsPlots, plotsWanted, type RegionalPlotsSnapshot, type RegionalPlotsTown } from "./step.js";

/**
 * New plots placed per day at most (each costs about 0.3 ms), so placing the whole world's existing buildings
 * is spread over days and never slows one. A town is never split: the first town is always taken whole.
 */
export const MAX_PLOTS_PER_DAY = 300;

export async function loadRegionalPlots(db: any, tick: number): Promise<RegionalPlotsSnapshot> {
  const [burgRes, infraRes, haveRes] = await Promise.all([
    db.query(
      `SELECT burg_id, cell_id, settlement_type FROM sim_burg_economy
       WHERE cell_id IS NOT NULL AND COALESCE(pop_null, 0) + COALESCE(pop_attuned, 0) > 0 AND name NOT LIKE '[Ruin]%'
       ORDER BY burg_id`
    ),
    db.query(`SELECT burg_id, type, COALESCE(level, 0)::int AS level FROM sim_infrastructure WHERE COALESCE(level, 0) > 0`),
    db.query(`SELECT burg_id, kind, COUNT(*)::int AS n FROM sim_regional_plots GROUP BY burg_id, kind`),
  ]);

  const infraByBurg = new Map<number, Map<string, number>>();
  for (const r of infraRes.rows) {
    const id = Number(r.burg_id);
    if (!infraByBurg.has(id)) infraByBurg.set(id, new Map());
    infraByBurg.get(id)!.set(String(r.type).toUpperCase(), Number(r.level));
  }
  const haveByBurg = new Map<number, Partial<Record<PlotKind, number>>>();
  for (const r of haveRes.rows) {
    const id = Number(r.burg_id);
    if (!haveByBurg.has(id)) haveByBurg.set(id, {});
    haveByBurg.get(id)![r.kind as PlotKind] = Number(r.n);
  }

  const need: Array<{ burgId: number; cellId: number; want: Partial<Record<PlotKind, number>>; underwater: boolean }> = [];
  let budget = MAX_PLOTS_PER_DAY;
  for (const b of burgRes.rows) {
    const burgId = Number(b.burg_id);
    const want = plotsWanted(infraByBurg.get(burgId) || new Map());
    const have = haveByBurg.get(burgId) || {};
    if (!needsPlots(want, have)) continue;
    const missing = (Object.keys(want) as PlotKind[]).reduce((s, k) => s + Math.max(0, (want[k] || 0) - (have[k] || 0)), 0);
    if (need.length > 0 && missing > budget) break;
    need.push({ burgId, cellId: Number(b.cell_id), want, underwater: String(b.settlement_type || "") === "UNDERSEA" });
    budget -= missing;
    if (budget <= 0) break;
  }
  if (need.length === 0) return { tick, towns: [] };

  const burgIds = need.map((t) => t.burgId);
  const cellIds = need.map((t) => t.cellId);
  const [cellRes, plotRes, nbRes] = await Promise.all([
    db.query(`SELECT id, elevation, biome, river_id FROM sim_cells WHERE id = ANY($1::int[])`, [cellIds]),
    db.query(`SELECT burg_id, rx, ry, kind FROM sim_regional_plots WHERE burg_id = ANY($1::int[]) ORDER BY id`, [burgIds]),
    // The same eight nearest neighbours the regional map view uses, so both see the same land.
    db.query(
      `SELECT c.id AS cell_id, n.biome, n.elevation, atan2(n.center_y - c.center_y, n.center_x - c.center_x) AS angle
       FROM sim_cells c
       CROSS JOIN LATERAL (
         SELECT s.biome, s.elevation, s.center_x, s.center_y FROM sim_cells s
         WHERE s.id != c.id AND s.center_x BETWEEN c.center_x - 65 AND c.center_x + 65
           AND s.center_y BETWEEN c.center_y - 65 AND c.center_y + 65
         ORDER BY power(s.center_x - c.center_x, 2) + power(s.center_y - c.center_y, 2) ASC
         LIMIT 8
       ) n
       WHERE c.id = ANY($1::int[])`,
      [cellIds]
    ),
  ]);
  const cellById = new Map<number, any>(cellRes.rows.map((r: any) => [Number(r.id), r]));
  const plotsByBurg = new Map<number, Plot[]>();
  for (const r of plotRes.rows) {
    const id = Number(r.burg_id);
    if (!plotsByBurg.has(id)) plotsByBurg.set(id, []);
    plotsByBurg.get(id)!.push({ rx: Number(r.rx), ry: Number(r.ry), kind: r.kind as PlotKind });
  }
  const nbByCell = new Map<number, Array<{ biome: number; elevation: number; angle: number }>>();
  for (const r of nbRes.rows) {
    const id = Number(r.cell_id);
    if (!nbByCell.has(id)) nbByCell.set(id, []);
    nbByCell.get(id)!.push({ biome: Number(r.biome), elevation: Number(r.elevation), angle: Number(r.angle) });
  }

  const towns: RegionalPlotsTown[] = [];
  for (const t of need) {
    const cell = cellById.get(t.cellId);
    if (!cell) continue;
    towns.push({
      ...t,
      existing: plotsByBurg.get(t.burgId) || [],
      terrain: {
        cellId: t.cellId,
        elevation: Number(cell.elevation),
        biome: Number(cell.biome),
        neighbors: nbByCell.get(t.cellId) || [],
        hasRiver: Number(cell.river_id) > 0,
      },
    });
  }
  return { tick, towns };
}
