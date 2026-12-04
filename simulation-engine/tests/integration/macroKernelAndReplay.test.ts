import { before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Client } from "pg";
// Import dbHarness first so DATABASE_URL / SIM_SEED / ISOLATE_KEEP_POOL are configured before pool.ts loads.
import { ensureTestWorldReady } from "../helpers/dbHarness.js";
import pool from "../../src/db/pool.js";
import { migrate, migrateDown } from "../../src/db/migrate.js";
import { executeMasterTick } from "../../src/engine/masterOrchestrator.js";
import { worldFingerprint } from "../../src/scripts/tickFingerprint.js";
import { isolateTest } from "../../src/scripts/testIsolation.js";
import { applyDeltas, flushStepDeltas, logDeltas, validateDeltas, type Delta } from "../../src/engine/deltas/index.js";
import type { Db } from "../../src/engine/deltas/types.js";
import { readWorldClock } from "../../src/engine/clock/clock.js";
import { enqueueCommand, processPendingCommands } from "../../src/worker/commands.js";
import { acquireWorkerLock, releaseWorkerLock, runTrackedWorkerTick } from "../../src/worker/simWorker.js";
import { applyDeltasInMemory } from "../../src/engine/macro/inMemoryDay/applyMemory.js";
import { cloneWorldSnapshot } from "../../src/engine/macro/inMemoryDay/cloneWorld.js";
import { commitInMemoryDay, loadWorldSnapshot } from "../../src/engine/macro/inMemoryDay/loadWorld.js";
import { runInMemoryDay, runInMemoryDays } from "../../src/engine/macro/inMemoryDay/runDay.js";
import { SPATIAL_BUCKET_SIZE, type InMemoryBurg, type WorldSnapshot } from "../../src/engine/macro/inMemoryDay/types.js";
import { LIVE_TRADE_ROUTER } from "../../src/engine/macro/trade/load.js";
import { hashSeed, mulberry32, tickSeed } from "../../src/engine/rng.js";
import { previewStoryOptions } from "../../src/engine/story/preview.js";
import { projectTagCollisionsSnapshot } from "../../src/engine/macro/inMemoryDay/projectors.js";
import { loadTagCollisions } from "../../src/engine/macro/tagCollisions/load.js";
import { stepTagCollisions } from "../../src/engine/macro/tagCollisions/step.js";
import {
  MAX_PROPOSALS_PER_CELL_PER_TICK,
  TAG_MEETING_RULES,
  applyInlineTagDelta,
  decayTags,
  formatExpiryMarker,
  parsePairCooldowns,
  parseTagExpiries,
  resolveTagMeetings,
  validateTagMeetingRules,
  visibleTags,
  withTagLifecycle,
  type RelationKind,
  type TagEnvironment,
  type TagMeetingCandidate,
  type TagMeetingRule,
  type TagParticipant,
} from "../../src/engine/tags/tagInteractionEngine.js";
import { CANON_DRAGON_PRISONS, VERGE_COORD } from "../../src/engine/canon/dragonPrisons.js";
import { parseChaosFlowAnchor } from "../../src/engine/agents/chaosFlowAgent.js";

const QUERY_CEILINGS: Record<string, number> = {
  burgOperations: 55,
  chaosFlows: 25,
  cartels: 35,
  wardens: 25,
  factionPlanning: 30,
  npcRoutines: 16,
  cultists: 30,
  backgroundDirector: 35,
  autonomousDrama: 40,
  tagCollisions: 30,
  trade: 32,
  weather: 30,
  threadClocks: 25,
  paragons: 20,
  setup: 15,
  calendar: 15,
  scheduledEvents: 20,
  mandate: 15,
  grindCanyon: 12,
  encounters: 15,
  chronicler: 8,
  reaper: 20,
  factionCollapse: 8,
  ecology: 20,
  burgExpansion: 20,
  cultureReligion: 22,
  market: 10,
  lives: 40,
  regionalPlots: 15,
};
const DEFAULT_STEP_CEILING = 120;

interface GoldenDayRecord {
  seed: string;
  startTick: number;
  targetTick: number;
  recordedAt: string;
  note: string;
  fingerprint: Record<string, string>;
}

function resolveGoldenPath(): string {
  const candidates = [
    path.resolve(__dirname, "../../../tests/fixtures/goldenDay.json"),
    path.resolve(__dirname, "../../tests/fixtures/goldenDay.json"),
    path.resolve(process.cwd(), "tests/fixtures/goldenDay.json"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0]!;
}

function resolveMigrationsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "src/db/migrations"),
    path.resolve(__dirname, "../../../src/db/migrations"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0]!;
}

function makeSyntheticBurg(burgId: number, name: string, cellId: number): InMemoryBurg {
  return {
    burgId,
    name,
    cellId,
    parentBurgId: null,
    upstreamBurgId: null,
    settlementType: "Town",
    isCapital: true,
    port: false,
    citadel: false,
    walls: false,
    plaza: true,
    temple: false,
    shanty: false,
    occupierFactionId: null,
    occupationTicks: 0,
    resistanceStrength: 0,
    food: 80,
    wealth: 4000,
    health: 90,
    unrest: 15,
    crimeRate: 10,
    rawMaterials: 40,
    refinedGoods: 20,
    urbanTier: 2,
    biome: 5,
    architectureType: "Stone",
    popNull: 120,
    popAttuned: 40,
    recordUnit: 12,
    popGrowthPool: 0,
    popDeparturePool: 0,
    speciesDemographics: "{}",
    demographics: "{}",
    militaryForces: {},
    resourceProfile: {},
    production: {},
    workforce: null,
  };
}

function buildSyntheticWorld(): WorldSnapshot {
  const b0 = "0:0";
  const b1 = `${Math.floor(150 / SPATIAL_BUCKET_SIZE)}:${Math.floor(150 / SPATIAL_BUCKET_SIZE)}`;
  const spatialBuckets = new Map<string, number[]>();
  spatialBuckets.set(b0, [0]);
  const arr1 = spatialBuckets.get(b1) || [];
  arr1.push(1);
  spatialBuckets.set(b1, arr1);

  return {
    static: {
      bounds: { minX: 0, maxX: 200, minY: 0, maxY: 200 },
      cellIds: [101, 102],
      cellIndexById: new Map([
        [101, 0],
        [102, 1],
      ]),
      cellCenterX: new Float64Array([50, 150]),
      cellCenterY: new Float64Array([50, 150]),
      cellElevation: new Int16Array([30, 35]),
      cellBiome: new Int16Array([5, 6]),
      cellBaseTemp: new Float32Array([15, 16]),
      cellRiverId: new Int32Array([0, 0]),
      cellFlux: new Int32Array([0, 0]),
      cellMarketId: new Int32Array([1, 1]),
      spatialBuckets,
      rivers: new Map(),
      goods: [],
      chaosFlowAnchors: [],
      factionBorders: [],
      cultures: [{ id: 1, name: "Hearthfolk" }],
      religions: [{ id: 1, name: "Dawn", type: "Organized" }],
      tradeDeals: [],
      tradeRoutes: [],
      routeGraphCellIds: new Set(),
    },
    mutable: {
      calendar: {
        id: 1,
        tick: 10,
        year: 1,
        month: 1,
        monthName: "Firstbloom",
        dayOfMonth: 10,
        dayOfYear: 10,
        season: "Greenspan",
        moonPhase: "The Halo",
        activeFlow: "Mass",
        dragonDomain: "Tiraton",
        isShadowWeek: false,
      },
      ecoHealth: new Float32Array([95, 95]),
      ecoMax: new Float32Array([100, 100]),
      ecoPlants: new Float32Array([60, 60]),
      ecoPrey: new Float32Array([50, 50]),
      ecoPredators: new Float32Array([10, 10]),
      ecoApex: new Float32Array([5, 5]),
      ecoBlight: new Float32Array([0, 0]),
      currentTemp: new Float32Array([15, 16]),
      factionId: new Int32Array([1, 2]),
      cultureId: new Int32Array([1, 1]),
      religionId: new Int32Array([1, 1]),
      burgs: new Map([
        [1, makeSyntheticBurg(1, "Alpha", 101)],
        [2, makeSyntheticBurg(2, "Beta", 102)],
      ]),
      stockpiles: new Map(),
      infrastructure: new Map(),
      activeProjects: [],
      nextProjectId: 1,
      weatherFronts: new Map(),
      nextFrontId: 1,
      chaosZones: new Map(),
      nextChaosZoneId: 1,
      chaosFlows: new Map(),
      factions: new Map([
        [1, { id: 1, name: "Iron Pact", cultureId: 1, treasury: 500, fiscalEconomy: {} }],
        [2, { id: 2, name: "Silk Compact", cultureId: 1, treasury: 500, fiscalEconomy: {} }],
      ]),
      factionUnits: new Map(),
      diplomacy: new Map([["1:2", { factionAId: 1, factionBId: 2, status: "NEUTRAL", tension: 15 }]]),
      paragons: new Map(),
      outlaws: new Map(),
      lairs: new Map(),
      nextLairId: 1,
      grindCanyons: new Map(),
      nextCanyonId: 1,
      ghostwindDrops: new Map(),
      nextDropId: 1,
      markets: new Map([[1, { id: 1, centerBurgId: 1, goods: {} }]]),
      commodityPrices: new Map(),
      agents: new Map(),
      nextAgentId: 1,
      groves: new Map(),
      ancientWards: new Map(),
      tradeShipments: new Map(),
      nextShipmentId: 1,
      citizens: new Map(),
      nextCitizenId: 1,
      cohorts: new Map(),
      cohortCrewCounts: [],
      cellTags: new Map(),
      npcInstances: new Map(),
      sectorLayers: new Map(),
      events: [],
      nextEventId: 1,
      storylines: new Map(),
      nextStorylineId: 1,
      scheduledEvents: [],
      nextScheduledId: 1,
      overlays: [],
      standing: new Map(),
      cultureCellCounts: new Map([[1, 2]]),
      religionCellCounts: new Map([[1, 2]]),
    },
  };
}

describe("Macro Kernel, Replay & Tag Engine (Integration)", () => {
  before(() => ensureTestWorldReady());

  describe("Tick Replay & Agent Isolation (testTickReplay)", () => {
    it("commits a full day, matches deterministic replay within query/time budgets, and isolates failing agents", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);
        const baseCitizenId = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0) m FROM population_demographics`)).rows[0].m);
        const baseAgentId = Number((await pool.query(`SELECT COALESCE(MAX(id), 0) m FROM sim_agents`)).rows[0].m);
        const prints: Record<string, string>[] = [];
        const warmTimesMs: number[] = [];
        let tick = 0;

        for (let i = 0; i < 3; i++) {
          await pool.query("SAVEPOINT replay_run");
          const r = await executeMasterTick();
          tick = r.currentTick;
          if (i > 0) warmTimesMs.push(r.totalMs);
          if (i === 0) {
            assert.equal(r.status, "success", `day ${tick} did not fully commit: ${JSON.stringify(r.failedAgents)}`);
            assert.ok(
              ["calendar", "burgOperations", "cartels", "reaper"].every((k) => typeof r.timings[k] === "number"),
              "a step has no timing"
            );
          }
          if (i === 1) {
            const violations: string[] = [];
            for (const [stepName, count] of Object.entries(r.queries || {})) {
              const limit = QUERY_CEILINGS[stepName] ?? DEFAULT_STEP_CEILING;
              if (count > limit) violations.push(`${stepName}: ${count} > ${limit}`);
            }
            assert.equal(violations.length, 0, `query budget exceeded on day ${tick}: ${violations.join(", ")}`);
          }
          prints.push(await worldFingerprint(tick, baseCitizenId, baseAgentId));
          await pool.query("ROLLBACK TO SAVEPOINT replay_run");
        }

        const differing = Object.keys(prints[1]!).filter((k) => prints[1]![k] !== prints[2]![k]);
        assert.equal(differing.length, 0, `a replay of day ${tick} differs in: ${differing.join(", ")}`);

        const fastestWarmMs = Math.min(...warmTimesMs);
        assert.ok(
          fastestWarmMs < 3800,
          `scale gate exceeded: warm macro ticks [${warmTimesMs.join(", ")}] ms exceeded 3800 ms budget`
        );

        await pool.query("SAVEPOINT broken_run");
        await pool.query("ALTER TABLE sim_weather_fronts RENAME TO sim_weather_fronts_hidden");
        const broken = await executeMasterTick();
        assert.equal(broken.status, "partial", `expected a partial day, got ${broken.status}`);
        assert.ok(
          broken.failedAgents.some((f) => f.agent === "weather"),
          `weather was not reported: ${JSON.stringify(broken.failedAgents)}`
        );
        const cal = await pool.query(`SELECT MAX(tick) t FROM sim_calendar`);
        assert.equal(Number(cal.rows[0].t), broken.currentTick, "the day did not commit after the weather agent failed");
        await pool.query("ROLLBACK TO SAVEPOINT broken_run");
      } finally {
        await done();
      }
    });
  });

  describe("Golden Day Regression (testGoldenDay)", () => {
    it("matches the recorded goldenDay.json world fingerprint", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const startTick = Number((await pool.query(`SELECT COALESCE(MAX(tick), 0) AS t FROM sim_calendar`)).rows[0]?.t ?? 0);
        const seed = process.env.SIM_SEED || "ostraka";
        const baseCitizenId = Number((await pool.query(`SELECT COALESCE(MAX(citizen_id), 0) AS m FROM population_demographics`)).rows[0].m);
        const baseAgentId = Number((await pool.query(`SELECT COALESCE(MAX(id), 0) AS m FROM sim_agents`)).rows[0].m);

        await pool.query("SAVEPOINT golden_warm");
        const warm = await executeMasterTick();
        assert.equal(warm.status, "success", `warmup tick failed: ${JSON.stringify(warm.failedAgents)}`);
        await pool.query("ROLLBACK TO SAVEPOINT golden_warm");

        await pool.query("SAVEPOINT golden_run");
        const r = await executeMasterTick();
        assert.equal(r.status, "success", `day ${r.currentTick} did not fully commit: ${JSON.stringify(r.failedAgents)}`);
        const fingerprint = await worldFingerprint(r.currentTick, baseCitizenId, baseAgentId);
        await pool.query("ROLLBACK TO SAVEPOINT golden_run");

        const goldenPath = resolveGoldenPath();
        assert.ok(fs.existsSync(goldenPath), `Missing ${goldenPath}. Run npm run test:golden first.`);
        const golden = JSON.parse(fs.readFileSync(goldenPath, "utf8")) as GoldenDayRecord;

        assert.equal(seed, golden.seed, `SIM_SEED mismatch: expected "${golden.seed}", got "${seed}"`);
        assert.equal(startTick, golden.startTick, `World startTick drifted: expected ${golden.startTick}, got ${startTick}`);
        assert.equal(r.currentTick, golden.targetTick, `Target tick mismatch: expected ${golden.targetTick}, got ${r.currentTick}`);

        const allKeys = Array.from(new Set([...Object.keys(golden.fingerprint), ...Object.keys(fingerprint)]));
        const diffs: string[] = [];
        for (const k of allKeys) {
          if (golden.fingerprint[k] !== fingerprint[k]) {
            diffs.push(`${k} (expected ${golden.fingerprint[k]}, got ${fingerprint[k]})`);
          }
        }
        assert.equal(diffs.length, 0, `Golden day ${r.currentTick} drifted in: ${diffs.join("; ")}`);
      } finally {
        await done();
      }
    });
  });

  describe("Numbered SQL Migrations (testMigrations)", () => {
    it("runs migrate() on a real pg.PoolClient without reconnect errors", async () => {
      const realClient = await pool.connect();
      try {
        const res = await migrate(realClient);
        assert.ok(res.currentVersion >= 1, `Expected migrate(realClient) currentVersion >= 1, got ${res.currentVersion}`);
        assert.equal(
          res.applied.length,
          0,
          `Expected migrate(realClient) on live DB to apply 0 pending migrations, got ${JSON.stringify(res.applied)}`
        );
      } finally {
        realClient.release();
      }
    });

    it("is idempotent and supports temporary up/down migration rollback", async () => {
      const done = await isolateTest();
      try {
        const migrationsDir = resolveMigrationsDir();
        const expectedMax = fs
          .readdirSync(migrationsDir)
          .map((f) => /^(\d{4})_[a-zA-Z0-9_]+\.sql$/.exec(f))
          .filter((m): m is RegExpExecArray => Boolean(m))
          .reduce((mx, m) => Math.max(mx, Number(m[1])), 0);

        assert.ok(expectedMax >= 1, `Expected at least migration 0001 in ${migrationsDir}`);

        const first = await migrate(pool);
        assert.equal(first.currentVersion, expectedMax, `Expected schema_version MAX=${expectedMax}, got ${first.currentVersion}`);

        const second = await migrate(pool);
        assert.equal(second.applied.length, 0, `Second migrate() should apply nothing, got ${JSON.stringify(second.applied)}`);
        assert.equal(second.currentVersion, expectedMax);

        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ostraka-mig-"));
        try {
          fs.writeFileSync(
            path.join(tmpDir, "9001_smoke.sql"),
            `CREATE TABLE _mig_smoke (id INT PRIMARY KEY, label TEXT NOT NULL);\nINSERT INTO _mig_smoke VALUES (1, 'ok');\n`,
            "utf8"
          );
          fs.writeFileSync(path.join(tmpDir, "9001_smoke.down.sql"), `DROP TABLE IF EXISTS _mig_smoke;\n`, "utf8");

          const upRes = await migrate(pool, { migrationsDir: tmpDir });
          assert.deepEqual(upRes.applied, [9001], "Smoke migration 9001 did not apply");
          assert.equal(upRes.currentVersion, 9001);
          const checkRow = await pool.query(`SELECT label FROM _mig_smoke WHERE id = 1`);
          assert.equal(checkRow.rows[0]?.label, "ok", "Smoke migration table missing inserted row");

          const downRes = await migrateDown(pool, expectedMax, { migrationsDir: tmpDir });
          assert.deepEqual(downRes.reverted, [9001], "Down migration 9001 did not revert");
          assert.equal(downRes.currentVersion, expectedMax);
          const existsRes = await pool.query(`SELECT to_regclass('public._mig_smoke') AS reg`);
          assert.equal(existsRes.rows[0]?.reg, null, "Down migration failed to drop _mig_smoke");
        } finally {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      } finally {
        await done();
      }
    });
  });

  describe("Delta Layer (testDeltas)", () => {
    it("validates, merges, clamps, batches, preserves xmin, and enforces Rule 7 & citizen guards", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const burgRes = await pool.query(`SELECT burg_id, food, unrest, health FROM sim_burg_economy ORDER BY burg_id ASC LIMIT 1`);
        const burgId = Number(burgRes.rows[0].burg_id);
        const cellRes = await pool.query(`SELECT id FROM sim_cells ORDER BY id ASC LIMIT 20`);
        const cellIds: number[] = cellRes.rows.map((r: any) => Number(r.id));
        const fullCellId = cellIds[0]!;
        const damagedCellId = cellIds[1]!;

        // 1. Merge semantics
        await pool.query("SAVEPOINT delta_merge");
        await pool.query(`UPDATE sim_burg_economy SET food = 100, unrest = 10, health = 80 WHERE burg_id = $1`, [burgId]);
        const mergeDeltas: Delta[] = [
          { kind: "burg.adjust", burgId, food: 15, unrest: 5 },
          { kind: "burg.adjust", burgId, food: 25, unrest: 10 },
          { kind: "burg.set", burgId, fields: { unrest: 50 } },
          { kind: "burg.adjust", burgId, unrest: 7 },
        ];
        const v1 = await validateDeltas(mergeDeltas, pool);
        assert.equal(v1.rejected.length, 0);
        await applyDeltas(v1.ok, pool);
        const after1 = (await pool.query(`SELECT food, unrest, health FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        assert.equal(Number(after1.food), 140);
        assert.equal(Number(after1.unrest), 57);
        assert.equal(Number(after1.health), 80);
        await pool.query("ROLLBACK TO SAVEPOINT delta_merge");

        // 2. Invalid ID rejection and numeric clamping
        await pool.query("SAVEPOINT delta_validate");
        const badAndClamp: Delta[] = [
          { kind: "burg.adjust", burgId: 99999999, food: 10 },
          { kind: "burg.set", burgId, fields: { unrest: 250, health: -20, food: -5 } },
        ];
        const v2 = await validateDeltas(badAndClamp, pool);
        assert.equal(v2.rejected.length, 1);
        assert.equal(v2.ok.length, 1);
        await applyDeltas(v2.ok, pool);
        const after2 = (await pool.query(`SELECT food, unrest, health FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        assert.equal(Number(after2.unrest), 100);
        assert.equal(Number(after2.health), 0);
        assert.equal(Number(after2.food), 0);
        await pool.query("ROLLBACK TO SAVEPOINT delta_validate");

        // 3. Batch of 1,000 mixed deltas costs < 10 queries
        await pool.query("SAVEPOINT delta_batch");
        const bigBatch: Delta[] = [];
        for (let i = 0; i < 400; i++) {
          bigBatch.push({ kind: "burg.adjust", burgId, food: 1 });
          bigBatch.push({ kind: "cell.adjust", cellId: cellIds[i % cellIds.length]!, ecoHealth: 0.1 });
        }
        for (let i = 0; i < 200; i++) {
          bigBatch.push({ kind: "event.log", tick: 1, type: "DELTA_BATCH_TEST", message: `Event ${i}`, tier: "MINOR", burgId });
        }
        assert.equal(bigBatch.length, 1000);

        let qCount = 0;
        const countedDb = {
          query: (text: string, params?: any[]) => {
            qCount++;
            return pool.query(text, params);
          },
        };
        const v3 = await validateDeltas(bigBatch, countedDb);
        assert.equal(v3.ok.length, 1000);
        await applyDeltas(v3.ok, countedDb);
        await logDeltas(v3.ok, "test:batch", 1, countedDb);
        assert.ok(qCount < 10, `Expected < 10 queries for 1,000 mixed deltas, used ${qCount}`);
        await pool.query("ROLLBACK TO SAVEPOINT delta_batch");

        // 4. Full-health cell xmin preservation & world_deltas logging
        await pool.query("SAVEPOINT delta_xmin_log");
        await pool.query(`UPDATE sim_cells SET eco_health = 100, eco_max = 100 WHERE id = $1`, [fullCellId]);
        await pool.query(`UPDATE sim_cells SET eco_health = 70, eco_max = 100 WHERE id = $1`, [damagedCellId]);
        const xminBefore = String((await pool.query(`SELECT xmin::text AS xmin FROM sim_cells WHERE id = $1`, [fullCellId])).rows[0].xmin);

        const res4 = await flushStepDeltas(pool, "test:step", 99, [
          { kind: "cell.adjust", cellId: fullCellId, ecoHealth: 3 },
          { kind: "cell.adjust", cellId: damagedCellId, ecoHealth: 3 },
          { kind: "burg.adjust", burgId, food: 5 },
        ]);
        assert.equal(res4.rejected.length, 0);
        const xminAfter = String((await pool.query(`SELECT xmin::text AS xmin FROM sim_cells WHERE id = $1`, [fullCellId])).rows[0].xmin);
        const damagedHealth = Number((await pool.query(`SELECT eco_health FROM sim_cells WHERE id = $1`, [damagedCellId])).rows[0].eco_health);
        assert.equal(xminAfter, xminBefore);
        assert.equal(damagedHealth, 73);

        const loggedRows = await pool.query(`SELECT kind, source FROM world_deltas WHERE tick = 99`);
        assert.equal(loggedRows.rows.length, 1);
        assert.equal(loggedRows.rows[0].kind, "burg.adjust");
        await pool.query("ROLLBACK TO SAVEPOINT delta_xmin_log");

        // 5. Per-step visibility and savepoint rollback atomicity
        await pool.query("SAVEPOINT step_order");
        await pool.query(`UPDATE sim_burg_economy SET food = 200 WHERE burg_id = $1`, [burgId]);
        await pool.query("SAVEPOINT step_1");
        await flushStepDeltas(pool, "agent:step1", 120, [{ kind: "burg.adjust", burgId, food: 35 }]);
        await pool.query("RELEASE SAVEPOINT step_1");
        const seenByStep2 = (await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        assert.equal(Number(seenByStep2.food), 235);

        await pool.query("SAVEPOINT step_2_fail");
        await flushStepDeltas(pool, "agent:step2", 120, [{ kind: "burg.adjust", burgId, food: 99 }]);
        await pool.query("ROLLBACK TO SAVEPOINT step_2_fail");
        const afterRollback = (await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0];
        assert.equal(Number(afterRollback.food), 235);
        const logCountAfter = Number((await pool.query(`SELECT COUNT(*)::int AS c FROM world_deltas WHERE tick = 120`)).rows[0].c);
        assert.equal(logCountAfter, 1);
        await pool.query("ROLLBACK TO SAVEPOINT step_order");

        // 6. Trade & Stockpile & Lair inventory deltas + Rule 7 rejection
        const twoBurgs = await pool.query(`SELECT burg_id, cell_id FROM sim_burg_economy ORDER BY burg_id ASC LIMIT 2`);
        const b1 = Number(twoBurgs.rows[0].burg_id);
        const c1 = Number(twoBurgs.rows[0].cell_id);
        const b2 = Number(twoBurgs.rows[1].burg_id);
        const c2 = Number(twoBurgs.rows[1].cell_id);
        const citRes = await pool.query(`SELECT citizen_id FROM population_demographics ORDER BY citizen_id ASC LIMIT 2`);
        const cit1 = Number(citRes.rows[0].citizen_id);
        const cit2 = Number(citRes.rows[1].citizen_id);
        const facRes = await pool.query(`SELECT id FROM sim_factions ORDER BY id ASC LIMIT 2`);
        const fac1 = Number(facRes.rows[0].id);
        const fac2 = Number(facRes.rows[1].id);
        const outRes = await pool.query(`SELECT id FROM sim_outlaw_factions ORDER BY id ASC LIMIT 1`);
        const outId = Number(outRes.rows[0].id);

        await pool.query("SAVEPOINT delta_trade");
        const lairIns = await pool.query(
          `INSERT INTO sim_fringe_lairs (faction_id, cell_id, burg_id, lair_type, manpower, heat, inventory)
           VALUES ($1, $2, $3, 'SMUGGLER_COVE', 50, 10, '{}'::jsonb) RETURNING id`,
          [outId, c1, b1]
        );
        const testLairId = Number(lairIns.rows[0].id);

        const tradeCreateV = await validateDeltas(
          [
            { kind: "burgStockpile.setInventory", burgId: b1, inventory: { grain: 42, coal: 17 } },
            { kind: "fringeLair.update", lairId: testLairId, heat: 18, inventory: { coal: 12 } },
            {
              kind: "tradeShipment.create",
              sourceBurgId: b1,
              destBurgId: b2,
              sourceFactionId: fac1,
              destFactionId: fac2,
              transportMode: "LAND",
              goodId: 34,
              goodKey: "coal",
              goodName: "Coal",
              quantity: 12,
              unitPrice: 8,
              totalGold: 100,
              tariffGold: 4,
              carriageWeight: 7.2,
              merchantCitizenId: cit1,
              crewCitizenIds: [cit2],
              guardCount: 0,
              pathCells: [c1, c2],
              startCellId: c1,
              dispatchedTick: 125,
              etaTicks: 1,
            },
            { kind: "tradeShipment.update", shipmentId: 99999999, status: "DELIVERED", pathIndex: 1, currentCellId: c2, etaTicks: 0, resolvedTick: 126 },
            { kind: "burgStockpile.setInventory", burgId: 99999999, inventory: { grain: 1 } },
            {
              kind: "tradeShipment.create",
              sourceBurgId: b1,
              destBurgId: b2,
              sourceFactionId: fac1,
              destFactionId: fac2,
              transportMode: "LAND",
              goodId: 34,
              goodKey: "coal",
              goodName: "Coal",
              quantity: 5,
              unitPrice: 5,
              totalGold: 25,
              tariffGold: 0,
              carriageWeight: 3,
              merchantCitizenId: 99999999,
              crewCitizenIds: [],
              guardCount: 0,
              pathCells: [c1, c2],
              startCellId: c1,
              dispatchedTick: 125,
              etaTicks: 1,
            },
          ],
          pool
        );
        assert.equal(tradeCreateV.ok.length, 3);
        assert.equal(tradeCreateV.rejected.length, 3);
        await applyDeltas(tradeCreateV.ok, pool);

        const stockRow = (await pool.query(`SELECT complex_inventory FROM sim_industrial_stockpiles WHERE burg_id = $1`, [b1])).rows[0];
        assert.equal(stockRow.complex_inventory, JSON.stringify({ grain: 42, coal: 17 }));

        const lairRow = (await pool.query(`SELECT heat, inventory FROM sim_fringe_lairs WHERE id = $1`, [testLairId])).rows[0];
        assert.equal(Number(lairRow.heat), 18);
        assert.equal(Number(lairRow.inventory.coal), 12);

        const shipRow = (
          await pool.query(
            `SELECT id, status, current_cell_id, resolved_tick FROM sim_trade_shipments WHERE dispatched_tick = 125 ORDER BY id DESC LIMIT 1`
          )
        ).rows[0];
        assert.ok(shipRow && shipRow.status === "IN_TRANSIT" && Number(shipRow.current_cell_id) === c1);

        const shipUpdV = await validateDeltas(
          [
            {
              kind: "tradeShipment.update",
              shipmentId: Number(shipRow.id),
              status: "DELIVERED",
              pathIndex: 1,
              currentCellId: c2,
              etaTicks: 0,
              resolvedTick: 126,
            },
          ],
          pool
        );
        assert.equal(shipUpdV.rejected.length, 0);
        await applyDeltas(shipUpdV.ok, pool);

        const deliveredRow = (await pool.query(`SELECT status, current_cell_id, resolved_tick FROM sim_trade_shipments WHERE id = $1`, [shipRow.id])).rows[0];
        assert.equal(deliveredRow.status, "DELIVERED");
        assert.equal(Number(deliveredRow.current_cell_id), c2);
        assert.equal(Number(deliveredRow.resolved_tick), 126);
        await pool.query("ROLLBACK TO SAVEPOINT delta_trade");

        // 7. Extended burg.set, infra upsert & activeProject deltas
        await pool.query("SAVEPOINT delta_burg_ops");
        const prevInfra = await pool.query(`SELECT level FROM sim_infrastructure WHERE burg_id = $1 AND type = 'TEST_MILL'`, [b1]);
        const baseLevel = Number(prevInfra.rows[0]?.level || 0);
        const demoStr = '{"nulls":50,"sparkborn_total":50,"dormant_sparks":25,"sensitives":24,"adepts":1}';
        const v7 = await validateDeltas(
          [
            {
              kind: "burg.set",
              burgId: b1,
              fields: {
                architecture_type: "STONE",
                demographics: demoStr,
                pop_growth_pool: 1.75,
                pop_departure_pool: 2.25,
                clear_workforce: true,
              },
            },
            { kind: "infrastructure.adjust", burgId: b1, cellId: c1, infraType: "TEST_MILL", levelDelta: 2, upsert: true },
            { kind: "infrastructure.adjust", burgId: b1, cellId: c1, infraType: "TEST_MILL", levelDelta: 1, upsert: true },
            { kind: "activeProject.create", burgId: b1, projectType: "TEST_TIER", targetTier: 3, ticksRemaining: 2 },
            { kind: "activeProject.create", burgId: 99999999, projectType: "URBAN_TIER", targetTier: 2, ticksRemaining: 20 },
            { kind: "infrastructure.adjust", burgId: b1, cellId: 99999999, infraType: "FARM", levelDelta: 1, upsert: true },
          ],
          pool
        );
        assert.equal(v7.ok.length, 4);
        assert.equal(v7.rejected.length, 2);
        await applyDeltas(v7.ok, pool);

        const bAfter7 = (
          await pool.query(
            `SELECT architecture_type, demographics, pop_growth_pool, pop_departure_pool, workforce FROM sim_burg_economy WHERE burg_id = $1`,
            [b1]
          )
        ).rows[0];
        assert.equal(bAfter7.architecture_type, "STONE");
        assert.equal(bAfter7.demographics, demoStr);
        assert.equal(Number(bAfter7.pop_growth_pool), 1.75);
        assert.equal(Number(bAfter7.pop_departure_pool), 2.25);
        assert.equal(bAfter7.workforce, null);

        const infAfter = (await pool.query(`SELECT level FROM sim_infrastructure WHERE burg_id = $1 AND type = 'TEST_MILL'`, [b1])).rows[0];
        assert.equal(Number(infAfter.level), baseLevel + 3);

        await applyDeltas([{ kind: "activeProject.advanceAll" }], pool);
        const pMid = (
          await pool.query(`SELECT ticks_remaining FROM sim_active_projects WHERE burg_id = $1 AND project_type = 'TEST_TIER'`, [b1])
        ).rows[0];
        assert.equal(Number(pMid.ticks_remaining), 1);

        await applyDeltas([{ kind: "activeProject.advanceAll" }], pool);
        const pEnd = await pool.query(`SELECT ticks_remaining FROM sim_active_projects WHERE burg_id = $1 AND project_type = 'TEST_TIER'`, [b1]);
        assert.equal(pEnd.rows.length, 0);
        await pool.query("ROLLBACK TO SAVEPOINT delta_burg_ops");

        // 8. Reaper / cleanup extensions & burg.stripRuin
        await pool.query("SAVEPOINT delta_reaper_ext");
        await pool.query(`UPDATE sim_burg_economy SET workforce = '{"Farmer":{"records":1,"people":10}}'::jsonb WHERE burg_id = $1`, [b1]);
        await pool.query(
          `INSERT INTO sim_infrastructure (burg_id, cell_id, type, level) VALUES ($1, $2, 'RUIN_TEST_MILL', 1) ON CONFLICT DO NOTHING`,
          [b1, c1]
        );
        const agRes = await pool.query(`SELECT id FROM sim_agents ORDER BY id ASC LIMIT 1`);
        const agId = Number(agRes.rows[0].id);

        const v8 = await validateDeltas(
          [
            { kind: "burg.set", burgId: b1, fields: { record_unit: 99, workforce_empty: true } },
            {
              kind: "agent.update",
              agentId: agId,
              fields: {
                name: "Renamed Seer",
                citizen_name: "Elara",
                profession: "Scribe",
                species: "Wolf-Kin",
                personality_temper: "STOIC",
                personality_instinct: "WARY",
                motivation: "Keep watch",
              },
            },
            { kind: "burg.stripRuin", burgId: b1 },
            { kind: "burg.stripRuin", burgId: 99999999 },
          ],
          pool
        );
        assert.equal(v8.ok.length, 3);
        assert.equal(v8.rejected.length, 1);
        await applyDeltas(v8.ok, pool);

        const bAfter8 = (await pool.query(`SELECT record_unit, workforce FROM sim_burg_economy WHERE burg_id = $1`, [b1])).rows[0];
        assert.equal(Number(bAfter8.record_unit), 12);
        assert.deepEqual(bAfter8.workforce, {});

        const agAfter8 = (
          await pool.query(
            `SELECT name, citizen_name, profession, species, personality_temper, personality_instinct, motivation FROM sim_agents WHERE id = $1`,
            [agId]
          )
        ).rows[0];
        assert.equal(agAfter8.name, "Renamed Seer");
        assert.equal(agAfter8.citizen_name, "Elara");
        assert.equal(agAfter8.profession, "Scribe");

        const infAfter8 = await pool.query(`SELECT COUNT(*)::int AS c FROM sim_infrastructure WHERE burg_id = $1`, [b1]);
        assert.equal(Number(infAfter8.rows[0].c), 0);
        const stockAfter8 = await pool.query(`SELECT COUNT(*)::int AS c FROM sim_industrial_stockpiles WHERE burg_id = $1`, [b1]);
        assert.equal(Number(stockAfter8.rows[0].c), 0);
        await pool.query("ROLLBACK TO SAVEPOINT delta_reaper_ext");

        // 9. citizen.status child/group protection
        await pool.query("SAVEPOINT delta_citizen_guard");
        const gChild = Number(
          (
            await pool.query(
              `INSERT INTO population_demographics (settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, allegiance_status, unit_size, life_stage, age, want, flaw, line_wont_cross)
               VALUES ($1, $2, 'Guard Test Child', 'Apprentice', 'Wolf-Kin', true, 'NONE', 'CIVILIAN', 1, 'CHILD', 10, 'w', 'f', 'l') RETURNING citizen_id`,
              [b1, c1]
            )
          ).rows[0].citizen_id
        );
        const gMulti = Number(
          (
            await pool.query(
              `INSERT INTO population_demographics (settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, allegiance_status, unit_size, life_stage, age, want, flaw, line_wont_cross)
               VALUES ($1, $2, 'Guard Test Group', 'Laborer', 'Wolf-Kin', true, 'NONE', 'CIVILIAN', 12, 'ADULT', 28, 'w', 'f', 'l') RETURNING citizen_id`,
              [b1, c1]
            )
          ).rows[0].citizen_id
        );
        const gAdult = Number(
          (
            await pool.query(
              `INSERT INTO population_demographics (settlement_id, home_cell_id, name, profession, species, is_null, spark_tier, allegiance_status, unit_size, life_stage, age, want, flaw, line_wont_cross)
               VALUES ($1, $2, 'Guard Test Single', 'Laborer', 'Wolf-Kin', true, 'NONE', 'CIVILIAN', 1, 'ADULT', 28, 'w', 'f', 'l') RETURNING citizen_id`,
              [b1, c1]
            )
          ).rows[0].citizen_id
        );
        const guardDeltas = await validateDeltas(
          [
            { kind: "citizen.status", citizenId: gChild, status: "CULTIST_INFILTRATOR" },
            { kind: "citizen.status", citizenId: gMulti, status: "WARDEN_PILGRIM" },
            { kind: "citizen.status", citizenId: gAdult, status: "MANDATE_ZEALOT" },
          ],
          pool
        );
        await applyDeltas(guardDeltas.ok, pool);
        const gCheck = await pool.query(
          `SELECT citizen_id, allegiance_status FROM population_demographics WHERE citizen_id = ANY($1::int[]) ORDER BY citizen_id`,
          [[gChild, gMulti, gAdult]]
        );
        const byCid = new Map(gCheck.rows.map((r: any) => [Number(r.citizen_id), String(r.allegiance_status)]));
        assert.equal(byCid.get(gChild), "CIVILIAN");
        assert.equal(byCid.get(gMulti), "CIVILIAN");
        assert.equal(byCid.get(gAdult), "MANDATE_ZEALOT");
        await pool.query("ROLLBACK TO SAVEPOINT delta_citizen_guard");
      } finally {
        await done();
      }
    });
  });

  describe("World Clock Worker, Lock & Scheduler (testWorker)", () => {
    it("enforces PostgreSQL advisory lock (424242) exclusion between two clients", async () => {
      const connStr = process.env.DATABASE_URL || "postgres://postgres@localhost:5432/postgres";
      const c1 = new Client({ connectionString: connStr });
      const c2 = new Client({ connectionString: connStr });
      await c1.connect();
      await c2.connect();
      try {
        const first = await acquireWorkerLock(c1);
        assert.equal(first, true, "First worker should acquire advisory lock 424242");
        const second = await acquireWorkerLock(c2);
        assert.equal(second, false, "Second worker must be refused while first holds lock");
        await releaseWorkerLock(c1);
        const afterRelease = await acquireWorkerLock(c2);
        assert.equal(afterRelease, true, "Second worker must acquire lock once first releases it");
        await releaseWorkerLock(c2);
      } finally {
        await c1.end().catch(() => {});
        await c2.end().catch(() => {});
      }
    });

    it("persists start/stop commands and fast_forward advances exact days", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        await pool.query("SAVEPOINT w_start_stop");
        await enqueueCommand(pool, "start");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        let clock = await readWorldClock(pool);
        assert.equal(clock.running, true);

        await enqueueCommand(pool, "stop");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        clock = await readWorldClock(pool);
        assert.equal(clock.running, false);
        await pool.query("ROLLBACK TO SAVEPOINT w_start_stop");

        await pool.query("SAVEPOINT w_ff");
        const beforeTick = (await readWorldClock(pool)).tick;
        const ffCmdId = await enqueueCommand(pool, "fast_forward", { days: 3 });
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        const afterFfTick = (await readWorldClock(pool)).tick;
        assert.equal(afterFfTick, beforeTick + 3, `Expected tick ${beforeTick + 3}, got ${afterFfTick}`);
        const cmdRes = (await pool.query(`SELECT done_at, result FROM sim_commands WHERE id = $1`, [ffCmdId])).rows[0];
        assert.ok(cmdRes?.done_at, "fast_forward command should be marked done_at");
        assert.equal(Number(cmdRes.result?.daysRun), 3);
        await pool.query("ROLLBACK TO SAVEPOINT w_ff");
      } finally {
        await done();
      }
    });

    it("fires scheduled_events due delta exactly once", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        await pool.query("SAVEPOINT w_sched");
        const bRes = await pool.query(
          `SELECT burg_id, food FROM sim_burg_economy
           WHERE food > (pop_null + pop_attuned) * 4 AND food < (pop_null + pop_attuned) * 15
           ORDER BY burg_id ASC LIMIT 1`
        );
        const burgId = Number(bRes.rows[0].burg_id);
        const startFood = Number(bRes.rows[0].food);
        const nextTick = (await readWorldClock(pool)).tick + 1;

        await pool.query(`DELETE FROM sim_weather_fronts`);
        await pool.query("SAVEPOINT w_sched_control");
        await runTrackedWorkerTick(pool);
        const controlFood = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].food);
        await pool.query("ROLLBACK TO SAVEPOINT w_sched_control");

        await pool.query(
          `INSERT INTO scheduled_events (due_tick, due_minute, kind, payload, created_tick)
           VALUES ($1, 0, 'delta', $2::jsonb, $3)`,
          [nextTick, JSON.stringify({ kind: "burg.adjust", burgId, food: 77 }), nextTick - 1]
        );
        await runTrackedWorkerTick(pool);
        const foodAfterDue = Number((await pool.query(`SELECT food FROM sim_burg_economy WHERE burg_id = $1`, [burgId])).rows[0].food);
        const schedRow = (
          await pool.query(`SELECT fired_tick FROM scheduled_events WHERE due_tick = $1 AND kind = 'delta' ORDER BY id DESC LIMIT 1`, [nextTick])
        ).rows[0];
        assert.equal(Number(schedRow?.fired_tick), nextTick, "scheduled event should stamp fired_tick");
        const eventEffect = foodAfterDue - controlFood;
        assert.ok(
          eventEffect >= 50 && eventEffect <= 100,
          `Expected the scheduled +77 food on the due day, measured ${eventEffect} (start ${startFood}, control ${controlFood}, with event ${foodAfterDue})`
        );

        await runTrackedWorkerTick(pool);
        const stillUnfiredDuplicate = await pool.query(
          `SELECT COUNT(*)::int AS c FROM world_deltas WHERE tick = $1 AND kind = 'burg.adjust' AND source = 'agent:scheduledEvents'`,
          [nextTick + 1]
        );
        assert.equal(Number(stillUnfiredDuplicate.rows[0].c), 0, "Scheduled event must fire only once");
        await pool.query("ROLLBACK TO SAVEPOINT w_sched");
      } finally {
        await done();
      }
    });

    it("enforces session time policy (8h holds day, 24th hour triggers exact 1 macro tick)", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        await pool.query("SAVEPOINT w_session");
        const t0 = (await readWorldClock(pool)).tick;
        await enqueueCommand(pool, "session_open");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        assert.equal((await readWorldClock(pool)).mode, "session");

        await enqueueCommand(pool, "start");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        const recovered = await readWorldClock(pool);
        assert.equal(recovered.running, true);
        assert.equal(recovered.mode, "live", "start command should reset session mode back to live");
        await enqueueCommand(pool, "session_open");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));

        await enqueueCommand(pool, "advance_time", { minutes: 480 });
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        let cSession = await readWorldClock(pool);
        assert.equal(cSession.minute_of_day, 480);
        assert.equal(cSession.tick, t0, "8h session should not run macro day");

        await enqueueCommand(pool, "advance_time", { minutes: 960 });
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        cSession = await readWorldClock(pool);
        assert.equal(cSession.minute_of_day, 0);
        assert.equal(cSession.tick, t0 + 1, "24th session hour must trigger exact 1 macro day");

        await enqueueCommand(pool, "session_close");
        await processPendingCommands(pool, () => runTrackedWorkerTick(pool));
        assert.equal((await readWorldClock(pool)).mode, "live");
        await pool.query("ROLLBACK TO SAVEPOINT w_session");
      } finally {
        await done();
      }
    });
  });

  describe("In-Memory Day & Pure Story Previews (testInMemoryDay)", () => {
    it("enforces pure import boundaries, deterministic 3-day synthetic runs, and branch isolation", () => {
      const dir = fs.existsSync(path.resolve(process.cwd(), "src/engine/macro/inMemoryDay"))
        ? path.resolve(process.cwd(), "src/engine/macro/inMemoryDay")
        : path.resolve(__dirname, "../../../src/engine/macro/inMemoryDay");

      const pureFiles = ["types.ts", "cloneWorld.ts", "applyMemory.ts", "projectors.ts", "runDay.ts"];
      for (const file of pureFiles) {
        const src = fs.readFileSync(path.join(dir, file), "utf8");
        const importLines = src.split(/\r?\n/).filter((l) => /^\s*(?:import|export)\b.*from\s+["']/.test(l));
        for (const line of importLines) {
          assert.ok(
            !/["'](?:pg|node:async_hooks|async_hooks)["']|(?:db\/pool|\/rng\.js|observer)/.test(line),
            `Pure module ${file} must not import DB/async_hooks/rng.js/observer: ${line}`
          );
        }
      }

      const base = buildSyntheticWorld();
      const synA = runInMemoryDays(base, 3, { seedFn: (t) => mulberry32(1000 + t) });
      const synB = runInMemoryDays(base, 3, { seedFn: (t) => mulberry32(1000 + t) });

      assert.equal(synA.startTick, 10);
      assert.equal(synA.endTick, 13);
      assert.deepEqual(
        synA.dayResults.map((d) => d.allDeltas),
        synB.dayResults.map((d) => d.allDeltas)
      );
      assert.deepEqual(Array.from(synA.endWorld.mutable.burgs.values()), Array.from(synB.endWorld.mutable.burgs.values()));
      assert.equal(base.mutable.calendar.tick, 10);
      assert.equal(base.mutable.burgs.get(1)!.unrest, 15);
      assert.equal(base.mutable.burgs.get(1)!.wealth, 4000);

      const divergent = cloneWorldSnapshot(base);
      applyDeltasInMemory(divergent, [{ kind: "burg.adjust", burgId: 1, unrest: 25, wealth: -500 }]);
      let divTick = divergent.mutable.calendar.tick;
      for (let d = 0; d < 3; d++) {
        divTick += 1;
        runInMemoryDay(divergent, divTick, { random: mulberry32(1000 + divTick) });
      }
      const divBurg1 = divergent.mutable.burgs.get(1)!;
      const baseRunBurg1 = synA.endWorld.mutable.burgs.get(1)!;
      assert.ok(divBurg1.unrest !== baseRunBurg1.unrest || divBurg1.wealth !== baseRunBurg1.wealth);
      assert.equal(base.mutable.burgs.get(1)!.unrest, 15);
      assert.equal(base.mutable.burgs.get(1)!.wealth, 4000);
    });

    it("loads 58k-cell read-only snapshot, replays 2 days deterministically under 1500ms, and runs pure previewStoryOptions", async () => {
      const roDb: Db = {
        query: (text: string, params?: any[]) => {
          const upper = String(text).trim().toUpperCase();
          if (!upper.startsWith("SELECT") && !upper.startsWith("WITH")) {
            throw new Error(`loadWorldSnapshot attempted non-read query: ${String(text).slice(0, 120)}`);
          }
          return pool.query(text, params);
        },
      };

      const liveSnap = await loadWorldSnapshot(roDb);
      const liveStartTick = liveSnap.mutable.calendar.tick;
      assert.ok(liveSnap.static.cellIds.length > 10000, `Expected full live map, got ${liveSnap.static.cellIds.length} cells`);
      assert.ok(liveSnap.mutable.burgs.size > 0, "Expected burgs in live snapshot");

      const liveRun1 = runInMemoryDays(liveSnap, 2, {
        seedFn: (t) => mulberry32(tickSeed(t)),
        tradeRouter: LIVE_TRADE_ROUTER,
      });
      const liveRun2 = runInMemoryDays(liveSnap, 2, {
        seedFn: (t) => mulberry32(tickSeed(t)),
        tradeRouter: LIVE_TRADE_ROUTER,
      });

      assert.equal(liveRun1.endTick, liveStartTick + 2);
      assert.ok(liveRun1.dayResults[0]!.allDeltas.length > 0, "Live Day 1 must emit deltas");
      assert.ok(
        liveRun1.dayResults[0]!.totalMs < 1500 && liveRun1.dayResults[1]!.totalMs < 1500,
        `Each in-memory day must stay under 1500 ms (got ${liveRun1.dayResults.map((d) => d.totalMs).join(", ")} ms)`
      );
      assert.deepEqual(
        liveRun1.dayResults.map((d) => d.allDeltas),
        liveRun2.dayResults.map((d) => d.allDeltas)
      );
      assert.equal(liveSnap.mutable.calendar.tick, liveStartTick);

      const firstBurgId = Number(liveSnap.mutable.burgs.keys().next().value);
      const p = pool as any;
      const origQuery = p.query;
      const origConnect = p.connect;
      let explicitConnectCalls = 0;
      let writeOrTxQueries = 0;
      let inPoolQueryDepth = 0;
      const badSqls: string[] = [];

      const checkSql = (text: any) => {
        const upper = String(typeof text === "string" ? text : text?.text ?? "")
          .trim()
          .toUpperCase();
        if (!upper.startsWith("SELECT") && !upper.startsWith("WITH")) {
          writeOrTxQueries++;
          badSqls.push(upper.slice(0, 120));
        }
      };

      p.connect = (...args: any[]) => {
        if (inPoolQueryDepth === 0) {
          explicitConnectCalls++;
        }
        return origConnect.apply(pool, args);
      };
      p.query = (text: any, params?: any) => {
        checkSql(text);
        inPoolQueryDepth++;
        try {
          return origQuery.call(pool, text, params);
        } finally {
          inPoolQueryDepth--;
        }
      };

      let prevRes1;
      let prevRes2;
      try {
        const previewReq = {
          days: 2,
          resolutionOptions: [
            { label: "Baseline", action: "do_nothing" as const },
            {
              label: "Stimulus",
              action: "do_nothing" as const,
              deltas: [{ kind: "burg.adjust" as const, burgId: firstBurgId, unrest: 20, wealth: -400 }],
            },
          ],
        };
        prevRes1 = await previewStoryOptions(previewReq);
        prevRes2 = await previewStoryOptions(previewReq);
      } finally {
        p.query = origQuery;
        p.connect = origConnect;
      }

      assert.equal(explicitConnectCalls, 0, `previewStoryOptions must not explicitly call pool.connect(), got ${explicitConnectCalls}`);
      assert.equal(writeOrTxQueries, 0, `previewStoryOptions must execute zero write/tx queries, got: ${badSqls.join(" | ")}`);
      assert.notEqual(prevRes1.options[0]!.fingerprintHash, prevRes1.options[1]!.fingerprintHash);
      assert.deepEqual(
        prevRes1.options.map((o) => o.fingerprintHash),
        prevRes2.options.map((o) => o.fingerprintHash)
      );
    });

    it("commits an in-memory day round-trip inside isolateTest() with zero rejected deltas", async () => {
      const done = await isolateTest();
      try {
        const isoSnap = await loadWorldSnapshot(pool);
        const branch = cloneWorldSnapshot(isoSnap);
        const nextTick = isoSnap.mutable.calendar.tick + 1;
        const dayRes = runInMemoryDay(branch, nextTick, {
          random: mulberry32(tickSeed(nextTick)),
          tradeRouter: LIVE_TRADE_ROUTER,
        });
        const flushRes = await commitInMemoryDay(pool, dayRes.tick, dayRes);
        const totalApplied = Object.values(flushRes.counts).reduce((s, n) => s + Number(n || 0), 0);
        const calCheck = await pool.query(`SELECT COALESCE(MAX(tick), 0)::int AS t FROM sim_calendar`);
        assert.equal(Number(calCheck.rows[0]?.t), dayRes.tick, "commitInMemoryDay must advance sim_calendar to dayRes.tick");
        assert.ok(totalApplied > 0, `commitInMemoryDay must apply deltas (applied=${totalApplied})`);
        assert.equal(
          flushRes.rejected.length,
          0,
          `commitInMemoryDay must have zero rejected deltas (got: ${flushRes.rejected.slice(0, 5).map((r) => r.reason).join("; ")})`
        );
      } finally {
        await done();
      }
    });
  });

  describe("Unified Tag-Collision Engine & Guardrails (testUnifiedTagEngine)", () => {
    it("verifies G1 TTL decay, refresh semantics, aftermath conversion, and 550-tick stability", () => {
      let raw = ["#InDebt", "#Stoic", ...withTagLifecycle(["#Brawling", "#Celebrating"], 100)];
      assert.deepEqual(visibleTags(raw), ["#InDebt", "#Stoic", "#Brawling", "#Celebrating"]);
      assert.equal(parseTagExpiries(raw).get("#Brawling"), 102);

      raw = applyInlineTagDelta(raw, [], withTagLifecycle(["#Brawling"], 101));
      const brawlMarkers = raw.filter((t) => t.startsWith("@exp:#Brawling:"));
      assert.equal(brawlMarkers.length, 1);
      assert.equal(parseTagExpiries(raw).get("#Brawling"), 103);

      const d102 = decayTags(raw, 102);
      raw = applyInlineTagDelta(raw, d102.remove, d102.add);
      assert.ok(!visibleTags(raw).includes("#Celebrating"));
      assert.ok(visibleTags(raw).includes("#Brawling"));

      const d103 = decayTags(raw, 103);
      raw = applyInlineTagDelta(raw, d103.remove, d103.add);
      assert.ok(!visibleTags(raw).includes("#Brawling"));
      assert.ok(visibleTags(raw).includes("#Bruised"));

      const rng = mulberry32(hashSeed("g1_550_ticks"));
      for (let t = 104; t <= 654; t++) {
        const dec = decayTags(raw, t);
        raw = applyInlineTagDelta(raw, dec.remove, dec.add);
        if (rng() < 0.25) {
          raw = applyInlineTagDelta(raw, [], withTagLifecycle(["#RumorCarrier", "#Drunk"], t));
        }
      }
      assert.ok(visibleTags(raw).includes("#InDebt"));
      assert.ok(visibleTags(raw).includes("#Stoic"));
      assert.ok(visibleTags(raw).includes("#Bruised"));
      assert.ok(raw.length <= 10, `Tag array must remain strictly bounded over 550 ticks; got length=${raw.length}`);
    });

    it("verifies G2 rule linter, consuming transitions, and pair cooldowns", () => {
      validateTagMeetingRules(TAG_MEETING_RULES);

      const brokenMarriageRule: TagMeetingRule = {
        id: "BROKEN_LOOPING_MARRIAGE",
        name: "Broken Marriage Without Consumption",
        scale: "citizen",
        isStateTransition: true,
        actorA: { requiresAll: ["#Courting"] },
        actorB: { requiresAll: ["#Courting"] },
        baseChance: 1,
        cooldownTicks: 1,
        mutations: {
          addTagsA: ["#Married"],
          removeTagsB: ["#Courting"],
          addTagsB: ["#Married"],
        },
        event: { type: "TEST", tier: "MINOR", summary: () => "test" },
      };
      assert.throws(() => validateTagMeetingRules([brokenMarriageRule]), /without consuming '#Courting'/);

      const brokenCooldownRule: TagMeetingRule = {
        id: "BROKEN_ZERO_COOLDOWN",
        name: "Broken Repeatable Without Cooldown",
        scale: "citizen",
        actorA: { requiresAll: ["#Drunk"] },
        actorB: { requiresAll: ["#Drunk"] },
        baseChance: 1,
        cooldownTicks: 0,
        mutations: { addTagsA: ["#Brawling"] },
        event: { type: "TEST", tier: "MINOR", summary: () => "test" },
      };
      assert.throws(() => validateTagMeetingRules([brokenCooldownRule]), /cooldownTicks >= 1/);

      const relA = new Map<string, RelationKind>([["citizen:2", "friend"]]);
      const relB = new Map<string, RelationKind>([["citizen:1", "friend"]]);
      const bride: TagParticipant = { id: "citizen:1", kind: "citizen", numericId: 1, name: "Ayla", role: "Baker", rawTags: ["#Courting"], relations: relA };
      const groom: TagParticipant = { id: "citizen:2", kind: "citizen", numericId: 2, name: "Bram", role: "Miller", rawTags: ["#Courting"], relations: relB };

      let weddingsCount = 0;
      for (let tick = 10; tick < 20; tick++) {
        const env: TagEnvironment = { tick, loreDate: `Day ${tick}`, cellId: 30627, burgId: 1, burgName: "Excelsis", rawCellTags: [] };
        const res = resolveTagMeetings([{ actorA: bride, actorB: groom, scale: "citizen" }], env, () => 0.01);
        for (const o of res.outcomes) {
          if (o.ruleId === "CIT_WEDDING_CELEBRATION") {
            weddingsCount++;
            relA.set("citizen:2", "spouse");
            relB.set("citizen:1", "spouse");
          }
        }
      }
      assert.equal(weddingsCount, 1);
      assert.ok(visibleTags(bride.rawTags).includes("#Married") && !visibleTags(bride.rawTags).includes("#Courting"));

      const brawler1: TagParticipant = { id: "citizen:10", kind: "citizen", numericId: 10, name: "Hobb", role: "Dockworker", rawTags: ["#Vengeful"] };
      const brawler2: TagParticipant = { id: "citizen:11", kind: "citizen", numericId: 11, name: "Grim", role: "Mason", rawTags: ["#Vengeful"] };
      const rTick1 = resolveTagMeetings(
        [{ actorA: brawler1, actorB: brawler2, scale: "citizen" }],
        { tick: 50, loreDate: "Day 50", cellId: 30627, rawCellTags: [] },
        () => 0.01
      );
      assert.equal(rTick1.outcomes.length, 1);
      assert.equal(rTick1.outcomes[0]!.ruleId, "CIT_TAVERN_BARFIGHT");
      assert.ok(parsePairCooldowns(brawler1.rawTags).get("CIT_TAVERN_BARFIGHT:citizen:11")! > 50);

      brawler1.rawTags = applyInlineTagDelta(brawler1.rawTags, ["#Brawling"], []);
      brawler2.rawTags = applyInlineTagDelta(brawler2.rawTags, ["#Brawling"], []);
      const rTick2 = resolveTagMeetings(
        [{ actorA: brawler1, actorB: brawler2, scale: "citizen" }],
        { tick: 52, loreDate: "Day 52", cellId: 30627, rawCellTags: [] },
        () => 0.01
      );
      assert.equal(rTick2.outcomes.filter((o) => o.ruleId === "CIT_TAVERN_BARFIGHT").length, 0);
    });

    it("verifies G3 saliency filter, per-(ruleId, cellId) cooldown, and hard cap of 2 proposals", () => {
      const ordA: TagParticipant = { id: "citizen:21", kind: "citizen", numericId: 21, name: "Pip", role: "Thief", rawTags: ["#Thief"], isNotable: false, tieCount: 0 };
      const ordB: TagParticipant = { id: "citizen:22", kind: "citizen", numericId: 22, name: "Mab", role: "Merchant", rawTags: ["#Merchant"], isNotable: false, tieCount: 0 };
      const calmRes = resolveTagMeetings(
        [{ actorA: ordA, actorB: ordB, scale: "citizen" }],
        { tick: 70, loreDate: "Day 70", cellId: 1001, rawCellTags: [] },
        () => 0.01
      );
      assert.equal(calmRes.outcomes.length, 1);
      assert.equal(calmRes.proposals.length, 0);

      const busyMeetings: TagMeetingCandidate[] = [
        {
          scale: "citizen",
          actorA: { id: "citizen:300", kind: "citizen", numericId: 300, name: "Brawler A", role: "Dockworker", rawTags: ["#Vengeful"], isParagon: true },
          actorB: { id: "citizen:301", kind: "citizen", numericId: 301, name: "Brawler B", role: "Sailor", rawTags: ["#Vengeful"], isParagon: true },
        },
        {
          scale: "citizen",
          actorA: { id: "citizen:302", kind: "citizen", numericId: 302, name: "Cutpurse", role: "Thief", rawTags: ["#Thief"], isParagon: true },
          actorB: { id: "citizen:303", kind: "citizen", numericId: 303, name: "Purveyor", role: "Merchant", rawTags: ["#Merchant"], isParagon: true },
        },
        {
          scale: "citizen",
          actorA: { id: "citizen:304", kind: "citizen", numericId: 304, name: "Grifter", role: "Smuggler", rawTags: ["#Smuggler"], isParagon: true },
          actorB: { id: "citizen:305", kind: "citizen", numericId: 305, name: "Mark", role: "Farmer", rawTags: ["#Prosperous"], isParagon: true },
        },
        {
          scale: "citizen",
          actorA: { id: "citizen:306", kind: "citizen", numericId: 306, name: "Captor", role: "Cultist", rawTags: ["#Cultist"], isParagon: true },
          actorB: { id: "citizen:307", kind: "citizen", numericId: 307, name: "Hostage", role: "Scholar", rawTags: ["#Scholarly"], isParagon: true },
        },
        {
          scale: "citizen",
          actorA: { id: "citizen:308", kind: "citizen", numericId: 308, name: "Captain", role: "Watchman", rawTags: ["#Watchman"], isParagon: true },
          actorB: { id: "citizen:309", kind: "citizen", numericId: 309, name: "Fugitive", role: "Bandit", rawTags: ["#Wanted"], isParagon: true },
        },
      ];
      const busyRes = resolveTagMeetings(
        busyMeetings,
        { tick: 80, loreDate: "Day 80", cellId: 2002, burgId: 1, burgName: "Busy Port", rawCellTags: ["#TheBleed"] },
        () => 0.01
      );
      assert.equal(busyRes.outcomes.length, 5);
      assert.equal(busyRes.proposals.length, MAX_PROPOSALS_PER_CELL_PER_TICK);
      assert.ok(busyRes.outcomes.some((o) => o.proposalSuppressedByCap));

      const firstRuleId = busyRes.proposals[0]!.ruleId;
      const nextTickRes = resolveTagMeetings(
        [
          {
            scale: "citizen",
            actorA: { id: "citizen:900", kind: "citizen", numericId: 900, name: "New Brawler A", role: "Dockworker", rawTags: ["#Vengeful"], isParagon: true },
            actorB: { id: "citizen:901", kind: "citizen", numericId: 901, name: "New Brawler B", role: "Mason", rawTags: ["#Vengeful"], isParagon: true },
          },
        ],
        { tick: 81, loreDate: "Day 81", cellId: 2002, burgId: 1, burgName: "Busy Port", rawCellTags: busyRes.updatedCellRawTags },
        () => 0.01
      );
      assert.equal(nextTickRes.proposals.filter((p) => p.ruleId === firstRuleId).length, 0);
    });

    it("verifies G4 PostgreSQL vs In-Memory tag delta and snapshot projection parity", async () => {
      const done = await isolateTest();
      try {
        await migrate(pool);

        const citRow = (
          await pool.query(
            `SELECT p.citizen_id, p.settlement_id, COALESCE(p.home_cell_id, 30627)::int AS cell_id
             FROM population_demographics p
             JOIN sim_burg_economy b ON b.burg_id = p.settlement_id
             WHERE p.allegiance_status = 'CIVILIAN'
               AND COALESCE(NULLIF(p.life_stage, ''), 'ADULT') = 'ADULT'
               AND COALESCE(b.pop_null, 0) + COALESCE(b.pop_attuned, 0) > 0
             ORDER BY p.settlement_id ASC, p.citizen_id ASC LIMIT 1`
          )
        ).rows[0];
        assert.ok(citRow, "Expected at least one civilian in population_demographics");
        const cid = Number(citRow.citizen_id);
        const cellId = Number(citRow.cell_id) || 30627;

        const worldSnap = await loadWorldSnapshot(pool);

        const step1Deltas: Delta[] = [
          { kind: "tags.add", target: { kind: "citizen", citizenId: cid }, tags: ["#InDebt", "#Brawling", formatExpiryMarker("#Brawling", 10)] },
          { kind: "tags.add", target: { kind: "cell", cellId }, tags: ["#BanditPlagued", "#FestivalActive", formatExpiryMarker("#FestivalActive", 10)] },
        ];
        const step2Deltas: Delta[] = [
          { kind: "tags.remove", target: { kind: "citizen", citizenId: cid }, tags: ["#InDebt"] },
          { kind: "tags.add", target: { kind: "citizen", citizenId: cid }, tags: ["#Brawling", formatExpiryMarker("#Brawling", 15), "#TradePartner"] },
          { kind: "tags.remove", target: { kind: "cell", cellId }, tags: ["#FestivalActive"] },
        ];

        await flushStepDeltas(pool, "test:g4_step1", 8, step1Deltas);
        await flushStepDeltas(pool, "test:g4_step2", 9, step2Deltas);

        applyDeltasInMemory(worldSnap, step1Deltas);
        applyDeltasInMemory(worldSnap, step2Deltas);

        const dbCitTraits: string[] = (
          await pool.query(`SELECT traits FROM population_demographics WHERE citizen_id = $1`, [cid])
        ).rows[0].traits;
        const memCitTraits = [...(worldSnap.mutable.citizens.get(cid)?.traits || [])];

        assert.deepEqual([...dbCitTraits].sort(), [...memCitTraits].sort());
        assert.ok(!dbCitTraits.includes("#InDebt"));
        assert.ok(dbCitTraits.includes(formatExpiryMarker("#Brawling", 15)));
        assert.ok(!dbCitTraits.includes(formatExpiryMarker("#Brawling", 10)));

        const dbCellTags: string[] =
          (await pool.query(`SELECT tags FROM sim_cell_tags WHERE cell_id = $1 AND z_layer = 0`, [cellId])).rows[0]?.tags || [];
        const memCellTags = Array.from(worldSnap.mutable.cellTags.get(cellId) || []);
        assert.deepEqual([...dbCellTags].sort(), [...memCellTags].sort());
        assert.ok(!dbCellTags.some((t) => t.includes("FestivalActive")));

        const pgSnap = await loadTagCollisions(pool, 12, "Day 12", "The Halo", false);
        const memProjSnap = projectTagCollisionsSnapshot(worldSnap, 12, "Day 12");
        const pgOut = stepTagCollisions(pgSnap, { random: mulberry32(hashSeed("parity:12")) });
        const memOut = stepTagCollisions(memProjSnap, { random: mulberry32(hashSeed("parity:12")) });
        assert.deepEqual(pgOut.deltas, memOut.deltas);
      } finally {
        await done();
      }
    });
  });

  describe("Live sim_chaos_flows Canon Parity (testChaosFlows DB check)", () => {
    it("verifies live sim_chaos_flows rows carry canon identity and endpoints", async () => {
      const res = await pool.query(
        `SELECT flow_id, dragon_name, elemental_power, source_coord, sink_coord FROM sim_chaos_flows ORDER BY flow_id`
      );
      assert.equal(res.rows.length, 12, `expected 12 flows, got ${res.rows.length}`);
      const problems: string[] = [];
      for (const p of CANON_DRAGON_PRISONS) {
        const row = res.rows.find((r: any) => Number(r.flow_id) === p.clock);
        const a = row && parseChaosFlowAnchor(row);
        if (!row || !a) {
          problems.push(`flow ${p.clock}: missing or unparseable`);
          continue;
        }
        if (row.dragon_name !== p.dragon || row.elemental_power !== p.power) {
          problems.push(`flow ${p.clock}: ${row.dragon_name}/${row.elemental_power} (canon ${p.dragon}/${p.power})`);
        }
        if (Math.abs(a.source.x - p.x) > 0.5 || Math.abs(a.source.y - p.y) > 0.5) {
          problems.push(`flow ${p.clock}: source not at prison`);
        }
        if (Math.abs(a.sink.x - VERGE_COORD.x) > 0.5 || Math.abs(a.sink.y - VERGE_COORD.y) > 0.5) {
          problems.push(`flow ${p.clock}: sink not at The Verge`);
        }
      }
      assert.equal(
        problems.length,
        0,
        `${problems.length} mismatches. ${problems.join("; ")}. Run scripts/repairChaosFlowIdentity`
      );
    });
  });
});
