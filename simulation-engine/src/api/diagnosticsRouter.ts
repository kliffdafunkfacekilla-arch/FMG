import { Router } from "express";
import pool from "../db/pool.js";
import { DRAGON_MONTHS } from "../engine/agents/calendarAgent.js";
import { dateForTick } from "../engine/canon/calendar.js";
import { loadFullWorld } from "../engine/core/dbSync.js";
import { parseTagExpiries, visibleTags } from "../engine/facts/tagRegistry.js";
import { collectWorldInvariantErrors } from "../engine/health/invariants.js";
import { executeMasterTick } from "../engine/masterOrchestrator.js";
import { readWorldClock, setClockTickInProgress } from "../engine/clock/clock.js";

type Db = { query: (text: string, params?: any[]) => Promise<any> };

export interface DiagnosticsVitals {
  tick: number;
  loreDate: string;
  totalPop: number;
  totalFood: number;
  totalWealth: number;
  avgUnrest: number;
  avgCrime: number;
  burgCount: number;
  factionCount: number;
  openStorylinesCount: number;
}

export interface BurgAnomaly {
  burgId: number;
  name: string;
  pop: number;
  food: number;
  wealth: number;
  unrest: number;
  crime: number;
  reasons: string[];
}

export interface FactionTensionAnomaly {
  factionAId: number;
  factionAName: string;
  factionBId: number;
  factionBName: string;
  status: string;
  tension: number;
}

export interface TagCascadeSummary {
  tag: string;
  count: number;
  sampleEntities: string[];
  minRemainingTtl: number | null;
  maxRemainingTtl: number | null;
}

export interface TagCascadeEvent {
  id: number;
  tick: number;
  type: string;
  message: string;
  tier: string;
  loreDate: string;
  burgId: number | null;
  factionId: number | null;
}

export interface DiagnosticsHistoryPoint {
  tick: number;
  totalPop: number;
  totalFood: number;
  avgUnrest: number;
  avgCrime: number;
  activeTagCount: number;
  tickDurationMs: number;
}

export interface DiagnosticsSnapshot {
  vitals: DiagnosticsVitals;
  anomalies: {
    burgs: BurgAnomaly[];
    factions: FactionTensionAnomaly[];
  };
  tagCascades: {
    tags: TagCascadeSummary[];
    recentEvents: TagCascadeEvent[];
  };
  history: DiagnosticsHistoryPoint[];
}

const MAX_HISTORY_POINTS = 60;
const historyRing: DiagnosticsHistoryPoint[] = [];
let stepInProgress = false;

export function clearDiagnosticsHistory(): void {
  historyRing.length = 0;
}

function pushHistoryPoint(point: DiagnosticsHistoryPoint): void {
  const existingIdx = historyRing.findIndex((p) => p.tick === point.tick);
  if (existingIdx >= 0) {
    historyRing[existingIdx] = point;
  } else {
    historyRing.push(point);
    historyRing.sort((a, b) => a.tick - b.tick);
    while (historyRing.length > MAX_HISTORY_POINTS) {
      historyRing.shift();
    }
  }
}

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((t) => String(t));
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((t) => String(t)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Pure read-only SQL query builder for `GET /api/diagnostics/snapshot`.
 */
export async function buildDiagnosticsSnapshot(db: Db): Promise<DiagnosticsSnapshot> {
  const [calRes, burgsRes, facCountRes, storyCountRes, diplomacyRes, cellTagsRes, citTraitsRes] = await Promise.all([
    db.query(`SELECT tick FROM sim_calendar ORDER BY id DESC LIMIT 1`),
    db.query(`SELECT burg_id, name, food, wealth, unrest, crime_rate, pop_null, pop_attuned FROM sim_burg_economy ORDER BY burg_id ASC`),
    db.query(`SELECT COUNT(*)::int AS c FROM sim_factions WHERE id > 0`),
    db.query(`SELECT COUNT(*)::int AS c FROM storylines WHERE state IN ('proposed', 'open', 'escalated')`),
    db.query(`
      SELECT d.faction_a_id, f1.name AS faction_a_name,
             d.faction_b_id, f2.name AS faction_b_name,
             d.status, d.tension
      FROM sim_diplomacy d
      JOIN sim_factions f1 ON d.faction_a_id = f1.id
      JOIN sim_factions f2 ON d.faction_b_id = f2.id
      WHERE d.tension >= 75 AND d.status <> 'WAR'
      ORDER BY d.tension DESC
    `),
    db.query(`SELECT cell_id, tags FROM sim_cell_tags WHERE jsonb_array_length(tags) > 0`),
    db.query(`SELECT citizen_id, traits FROM population_demographics WHERE jsonb_array_length(traits) > 0`),
  ]);

  const currentTick = Number(calRes.rows[0]?.tick ?? 1);
  const calDate = dateForTick(currentTick);
  const loreDate = calDate.isShadowfall
    ? `Shadowfall ${calDate.dayOfMonth}, Year ${calDate.year}`
    : `${DRAGON_MONTHS[calDate.month - 1]?.name ?? `Month ${calDate.month}`} ${calDate.dayOfMonth}, Year ${calDate.year}`;

  const eventsRes = await db.query(
    `SELECT id, tick, type, message, tier, lore_date, burg_id, faction_id
     FROM sim_events
     WHERE tick >= $1 AND type LIKE 'TAG_%'
     ORDER BY id DESC
     LIMIT 50`,
    [Math.max(0, currentTick - 15)]
  );

  // 1. Vitals & Burg Anomalies
  let totalPop = 0;
  let totalFood = 0;
  let totalWealth = 0;
  let unrestSum = 0;
  let crimeSum = 0;
  const burgAnomalies: BurgAnomaly[] = [];

  for (const row of burgsRes.rows) {
    const burgId = Number(row.burg_id);
    const name = String(row.name || `Burg #${burgId}`);
    const pop = Math.max(0, Number(row.pop_null ?? 0)) + Math.max(0, Number(row.pop_attuned ?? 0));
    const food = Number(row.food ?? 0);
    const wealth = Number(row.wealth ?? 0);
    const unrest = Number(row.unrest ?? 0);
    const crime = Number(row.crime_rate ?? 0);

    totalPop += pop;
    totalFood += food;
    totalWealth += wealth;
    unrestSum += unrest;
    crimeSum += crime;

    const reasons: string[] = [];
    if (food <= 0 || food < pop * 0.5) reasons.push("STARVATION");
    else if (food < pop * 3) reasons.push("LOW_RESERVE");
    if (unrest >= 75) reasons.push("EXTREME_UNREST");
    if (crime >= 70) reasons.push("EXTREME_CRIME");
    if (wealth <= 0) reasons.push("INSOLVENT");

    if (reasons.length > 0) {
      burgAnomalies.push({
        burgId,
        name,
        pop,
        food: Math.round(food * 10) / 10,
        wealth: Math.round(wealth * 10) / 10,
        unrest: Math.round(unrest * 10) / 10,
        crime: Math.round(crime * 10) / 10,
        reasons,
      });
    }
  }

  const burgCount = burgsRes.rows.length;
  const avgUnrest = burgCount > 0 ? Math.round((unrestSum / burgCount) * 10) / 10 : 0;
  const avgCrime = burgCount > 0 ? Math.round((crimeSum / burgCount) * 10) / 10 : 0;

  const vitals: DiagnosticsVitals = {
    tick: currentTick,
    loreDate,
    totalPop,
    totalFood: Math.round(totalFood * 10) / 10,
    totalWealth: Math.round(totalWealth * 10) / 10,
    avgUnrest,
    avgCrime,
    burgCount,
    factionCount: Number(facCountRes.rows[0]?.c ?? 0),
    openStorylinesCount: Number(storyCountRes.rows[0]?.c ?? 0),
  };

  const factionAnomalies: FactionTensionAnomaly[] = diplomacyRes.rows.map((r: any) => ({
    factionAId: Number(r.faction_a_id),
    factionAName: String(r.faction_a_name),
    factionBId: Number(r.faction_b_id),
    factionBName: String(r.faction_b_name),
    status: String(r.status),
    tension: Number(r.tension),
  }));

  // 2. Tag Cascades
  const tagMap = new Map<
    string,
    { count: number; samples: string[]; minTtl: number | null; maxTtl: number | null }
  >();

  const accumulateTags = (entityLabel: string, rawTags: unknown) => {
    const tags = parseJsonArray(rawTags);
    if (tags.length === 0) return;
    const expiries = parseTagExpiries(tags);
    const semantic = visibleTags(tags);
    for (const tag of semantic) {
      if (!tag.startsWith("#")) continue;
      let entry = tagMap.get(tag);
      if (!entry) {
        entry = { count: 0, samples: [], minTtl: null, maxTtl: null };
        tagMap.set(tag, entry);
      }
      entry.count += 1;
      if (entry.samples.length < 5 && !entry.samples.includes(entityLabel)) {
        entry.samples.push(entityLabel);
      }
      const expTick = expiries.get(tag);
      if (expTick !== undefined) {
        const ttl = expTick - currentTick;
        entry.minTtl = entry.minTtl === null ? ttl : Math.min(entry.minTtl, ttl);
        entry.maxTtl = entry.maxTtl === null ? ttl : Math.max(entry.maxTtl, ttl);
      }
    }
  };

  for (const row of cellTagsRes.rows) {
    accumulateTags(`cell:${row.cell_id}`, row.tags);
  }
  for (const row of citTraitsRes.rows) {
    accumulateTags(`citizen:${row.citizen_id}`, row.traits);
  }

  const tags: TagCascadeSummary[] = Array.from(tagMap.entries())
    .map(([tag, info]) => ({
      tag,
      count: info.count,
      sampleEntities: info.samples,
      minRemainingTtl: info.minTtl,
      maxRemainingTtl: info.maxTtl,
    }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  const recentEvents: TagCascadeEvent[] = eventsRes.rows.map((e: any) => ({
    id: Number(e.id),
    tick: Number(e.tick),
    type: String(e.type),
    message: String(e.message),
    tier: String(e.tier),
    loreDate: String(e.lore_date || ""),
    burgId: e.burg_id != null ? Number(e.burg_id) : null,
    factionId: e.faction_id != null ? Number(e.faction_id) : null,
  }));

  // 3. History (merge sim_health_history with in-memory ring buffer)
  const historyMap = new Map<number, DiagnosticsHistoryPoint>();
  try {
    const regRes = await db.query(`SELECT to_regclass('sim_health_history') IS NOT NULL AS ok`);
    if (regRes.rows[0]?.ok) {
      const histRes = await db.query(
        `SELECT tick, total_ms, metrics FROM sim_health_history ORDER BY tick DESC LIMIT 60`
      );
      for (const row of histRes.rows) {
        const m = row.metrics || {};
        historyMap.set(Number(row.tick), {
          tick: Number(row.tick),
          totalPop: Number(m.popTotal ?? 0),
          totalFood: Number(m.foodTotal ?? 0),
          avgUnrest: Number(m.unrestAvg ?? 0),
          avgCrime: Number(m.crimeAvg ?? 0),
          activeTagCount: 0,
          tickDurationMs: Number(row.total_ms ?? 0),
        });
      }
    }
  } catch {
    // sim_health_history is optional
  }

  for (const pt of historyRing) {
    historyMap.set(pt.tick, pt);
  }

  const activeTagCount = tags.reduce((sum, t) => sum + t.count, 0);
  if (!historyMap.has(currentTick)) {
    historyMap.set(currentTick, {
      tick: currentTick,
      totalPop: vitals.totalPop,
      totalFood: vitals.totalFood,
      avgUnrest: vitals.avgUnrest,
      avgCrime: vitals.avgCrime,
      activeTagCount,
      tickDurationMs: 0,
    });
  } else {
    const cur = historyMap.get(currentTick)!;
    if (cur.activeTagCount === 0) cur.activeTagCount = activeTagCount;
  }

  const history = Array.from(historyMap.values())
    .sort((a, b) => a.tick - b.tick)
    .slice(-MAX_HISTORY_POINTS);

  return {
    vitals,
    anomalies: {
      burgs: burgAnomalies,
      factions: factionAnomalies,
    },
    tagCascades: {
      tags,
      recentEvents,
    },
    history,
  };
}

export const diagnosticsRouter = Router();

diagnosticsRouter.get("/snapshot", async (_req, res) => {
  try {
    const snapshot = await buildDiagnosticsSnapshot(pool);
    res.json(snapshot);
  } catch (err: any) {
    console.error("[diagnostics] snapshot failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load diagnostics snapshot" });
  }
});

diagnosticsRouter.get("/burg/:burgId", async (req, res) => {
  const burgId = Number(req.params.burgId);
  if (!Number.isInteger(burgId) || burgId <= 0) {
    res.status(400).json({ error: "Invalid burgId" });
    return;
  }
  try {
    const [bRes, profRes, paraRes, priceRes] = await Promise.all([
      pool.query(
        `SELECT burg_id, name, cell_id, urban_tier, food, wealth, unrest, crime_rate, health,
                (COALESCE(pop_null, 0) + COALESCE(pop_attuned, 0))::int AS pop
         FROM sim_burg_economy
         WHERE burg_id = $1`,
        [burgId]
      ),
      pool.query(
        `SELECT profession, SUM(unit_size)::int AS heads
         FROM population_demographics
         WHERE settlement_id = $1 AND allegiance_status = 'CIVILIAN' AND cause_of_death IS NULL
         GROUP BY profession`,
        [burgId]
      ),
      pool.query(
        `SELECT id, name, title, COALESCE(corruption_score, 0)::int AS corruption_score
         FROM sim_paragons
         WHERE burg_id = $1
         ORDER BY id ASC`,
        [burgId]
      ),
      pool.query(`SELECT current_price FROM sim_commodity_prices WHERE commodity = 'Grain' LIMIT 1`),
    ]);
    const b = bRes.rows[0];
    if (!b) {
      res.status(404).json({ error: "Burg not found" });
      return;
    }
    const cellId = Number(b.cell_id);
    const tagRes = cellId > 0
      ? await pool.query(`SELECT tags FROM sim_cell_tags WHERE cell_id = $1 AND z_layer = 0 LIMIT 1`, [cellId])
      : { rows: [] };
    const rawCellTags = parseJsonArray(tagRes.rows[0]?.tags);
    const activeCooldowns = rawCellTags.filter((t) => t.startsWith("@cd:"));
    const activeTags = visibleTags(rawCellTags);

    const foodProfs = new Set(["Farmer", "Farm Hand", "Fisherman", "Baker", "Miller", "Livestock Herder", "Hunter & Trapper", "Orchard Youth", "Pasture Youth"]);
    const resourceProfs = new Set(["Carpenter", "Stonemason", "Quarryman", "Miner", "Woodcutter", "Hedge Herbalist", "Apothecary Apprentice", "Mason Apprentice"]);
    const craftProfs = new Set(["Blacksmith", "Weaver", "Cobbler", "Tanner", "Potter", "Cooper", "Foundry Worker", "Armorer", "Bowyer", "Tinker Apprentice"]);
    const merchantProfs = new Set(["Merchant Trader", "Caravan Drover", "Caravan Guard"]);
    const civicProfs = new Set(["City Watchman", "Gate Sentry", "Town Scribe", "Town Investigator", "Magistrate", "Sanctuary Healer", "Temple Priest", "Priest"]);

    const laborTiers = { food: 0, resources: 0, crafts: 0, merchants: 0, civic: 0, other: 0 };
    for (const row of profRes.rows) {
      const p = String(row.profession || "");
      const h = Number(row.heads) || 0;
      if (foodProfs.has(p)) laborTiers.food += h;
      else if (resourceProfs.has(p)) laborTiers.resources += h;
      else if (craftProfs.has(p)) laborTiers.crafts += h;
      else if (merchantProfs.has(p)) laborTiers.merchants += h;
      else if (civicProfs.has(p)) laborTiers.civic += h;
      else laborTiers.other += h;
    }

    const pop = Math.max(1, Number(b.pop) || 0);
    const food = Number(b.food) || 0;
    const reserveDays = Math.round((food / pop) * 10) / 10;
    const baseGrain = Number(priceRes.rows[0]?.current_price ?? 10);
    const priceMult = reserveDays < 5 ? 1.8 : reserveDays > 10 ? 0.7 : 1.0;
    const localGrainPrice = Math.round(baseGrain * priceMult * 100) / 100;

    res.json({
      burgId: Number(b.burg_id),
      name: String(b.name),
      cellId,
      urbanTier: Number(b.urban_tier) || 1,
      pop,
      food,
      reserveDays,
      wealth: Number(b.wealth) || 0,
      unrest: Number(b.unrest) || 0,
      crime: Number(b.crime_rate) || 0,
      health: Number(b.health) || 100,
      localGrainPrice,
      laborTiers,
      activeCooldowns,
      activeTags,
      paragons: paraRes.rows.map((p: any) => ({
        id: Number(p.id),
        name: String(p.name),
        title: String(p.title),
        corruptionScore: Number(p.corruption_score) || 0,
      })),
    });
  } catch (err: any) {
    console.error("[diagnostics] burg detail failed:", err);
    res.status(500).json({ error: err?.message || "Failed to load burg details" });
  }
});

diagnosticsRouter.post("/step", async (req, res) => {
  if (stepInProgress) {
    res.status(429).json({ error: "A diagnostics step is already in progress." });
    return;
  }
  const clock = await readWorldClock(pool).catch(() => null);
  if (clock?.tick_in_progress) {
    res.status(429).json({ error: "A simulation tick is currently in progress." });
    return;
  }

  const ticks = Number(req.body?.ticks);
  if (ticks !== 1 && ticks !== 7 && ticks !== 30) {
    res.status(400).json({ error: "ticks must be 1, 7, or 30" });
    return;
  }

  stepInProgress = true;
  await setClockTickInProgress(pool, true).catch(() => {});
  try {
    let totalMs = 0;
    for (let i = 0; i < ticks; i++) {
      const t0 = performance.now();
      const result = await executeMasterTick();
      const elapsedMs = Math.round((performance.now() - t0) * 10) / 10;
      totalMs += elapsedMs;

      const snap = await buildDiagnosticsSnapshot(pool);
      const activeTagCount = snap.tagCascades.tags.reduce((s, t) => s + t.count, 0);
      pushHistoryPoint({
        tick: result.currentTick,
        totalPop: snap.vitals.totalPop,
        totalFood: snap.vitals.totalFood,
        avgUnrest: snap.vitals.avgUnrest,
        avgCrime: snap.vitals.avgCrime,
        activeTagCount,
        tickDurationMs: elapsedMs,
      });
    }

    const postState = await loadFullWorld(pool);
    const invariantErrors = collectWorldInvariantErrors(postState);
    const snapshot = await buildDiagnosticsSnapshot(pool);

    res.json({
      ok: invariantErrors.length === 0,
      ticksRun: ticks,
      avgMs: Math.round((totalMs / ticks) * 10) / 10,
      invariantErrors,
      snapshot,
    });
  } catch (err: any) {
    console.error("[diagnostics] step failed:", err);
    res.status(500).json({ error: err?.message || "Failed to step simulation" });
  } finally {
    await setClockTickInProgress(pool, false).catch(() => {});
    stepInProgress = false;
  }
});
