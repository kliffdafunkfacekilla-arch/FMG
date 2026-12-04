import { flushDirtyState, loadFullWorld } from "./core/dbSync.js";
import { refreshBurgsInState } from "./macro/inMemoryDay/loadWorld.js";
import { createDirtyTracker, reduce } from "./core/reduce.js";
import { cultistRule, ecologyRule, economyRule, mandateRule, wardenRule } from "./core/rules.js";
import {
    projectAutonomousDramaSnapshot,
    projectChaosFlowSnapshot,
    projectCultureReligionSnapshot,
    projectEcologySnapshot,
    projectEncounterSnapshot,
    projectFactionCollapseSnapshot,
    projectGrindCanyonSnapshot,
    projectNpcRoutinesSnapshot,
    projectParagonsSnapshot,
    projectTagCollisionsSnapshot,
    projectWeatherSnapshot,
} from "./macro/inMemoryDay/projectors.js";
import { persistTagCollisionExtras } from "./macro/tagCollisions/load.js";
import { stepTagCollisions } from "./macro/tagCollisions/step.js";
import { stepParagons } from "./macro/paragons/step.js";
import pool from "../db/pool";
import { loadCalendar } from "./macro/calendar/load.js";
import { rebuildCohortsFromDemographics, syncBurgHeadcountsFromDemographics, zeroBurgsCohorts } from "./entities/population.js";
import { stepCalendar } from "./macro/calendar/step.js";
import { fireDueScheduledEvents } from "./clock/scheduler.js";
import { stepWeather } from "./macro/weather/step.js";
import { runBurgOperationsAgent } from "./agents/burgOperationsAgent";
import { runFactionPlanningAgent } from "./agents/factionPlanningAgent";
import { stepEncounter } from "./macro/encounter/step.js";
import { runChroniclerAgent } from "./agents/chroniclerAgent";
import { runCartelAgent } from "./agents/cartelAgent";
import { stepGrindCanyon } from "./macro/grindCanyon/step.js";
import { runBurgExpansionAgent } from "./agents/burgExpansionAgent";
import { loadRegionalPlots } from "./macro/regionalPlots/load.js";
import { loadKnowledge } from "./macro/knowledge/load.js";
import { stepKnowledge } from "./macro/knowledge/step.js";
import { KNOWLEDGE_INTERVAL_DAYS } from "./macro/knowledge/rules.js";
import { stepRegionalPlots } from "./macro/regionalPlots/step.js";
import { runInterFactionTradeEngine } from "./economy/interFactionTradeEngine";
import { stepEcology } from "./macro/ecology/step.js";
import { stepNpcRoutines } from "./macro/npcRoutines/step.js";
import { stepChaosFlow } from "./macro/chaosFlow/step.js";
import { stepCultureReligion } from "./macro/cultureReligion/step.js";
import { runBackgroundDirectorAgent } from "./agents/backgroundDirector";
import { backfillBlankPersonas } from "./agents/citizenPersonaHelper";
import { initSpatialCache } from "./agents/agentMovementHelper";
import { stepActiveRegions } from "../api/regionalRouter";
import { DAYS_PER_MONTH, DAYS_PER_YEAR } from "./canon/calendar.js";
import { stepFactionCollapse } from "./macro/factionCollapse/step.js";
import { migrate } from "../db/migrate.js";
import { applyDeltas, flushStepDeltas, logDeltas, logRejectedDeltas, validateDeltas, type Delta, type DeltaEmitter } from "./deltas/index.js";
import { KERNEL_KINDS } from "./deltas/apply.js";
import { loadReaper } from "./macro/reaper/load.js";
import { loadLives } from "./macro/lives/load.js";
import { stepLives } from "./macro/lives/step.js";
import { applyLives } from "./macro/lives/apply.js";
import { stepReaper } from "./macro/reaper/step.js";
import { hashSeed, mulberry32, runSeeded, seedSql, tickSeed } from "./rng.js";
import { recordHealthSnapshot } from "./health/worldHealth.js";
import { stepAutonomousDrama } from "./macro/autonomousDrama/step.js";
import { advanceThreadClocks } from "./threads/threadEngine.js";
import { advanceArcForThread } from "./threads/storyArcs.js";
import { checkStoryEscalations, sweepStaleStorylines } from "./story/storylines.js";
import { getFocusedCellIds } from "./meso/region.js";
import { runFocusedMesoDay } from "./meso/runMesoDay.js";

let schemaMigrated = false;

export interface TickResult {
    status: "success" | "partial";
    currentTick: number;
    /** Agents whose work this tick was rolled back because a query in them failed; the rest committed. */
    failedAgents: { agent: string; error: string }[];
    /** Milliseconds per step, in run order. */
    timings: Record<string, number>;
    /** Database round trips per step. */
    queries: Record<string, number>;
    /** With TICK_PROFILE=1: the slowest statement shapes per step (total ms, calls). */
    profile?: Record<string, { sql: string; ms: number; calls: number }[]>;
    /** With TICK_PROFILE=1: how much each step changed the towns' total population (births minus losses). */
    popByStep?: Record<string, number>;
    soldiersByStep?: Record<string, number>;
    totalMs: number;
}

/**
 * One simulated day. Every agent runs in its own savepoint inside one transaction: a failed query rolls
 * back that agent's work only, and the rest of the day commits (it used to abort the whole tick). The
 * calendar is the exception: without it there is no day, so its failure fails the tick.
 *
 * Randomness is seeded from the tick (rng.ts), for Math.random and SQL random() alike, so the same world
 * state and tick always produce the same day.
 */
export function executeMasterTick(): Promise<TickResult> {
    return runTick();
}

async function runTick(): Promise<TickResult> {
    const client = await pool.connect();
    const started = performance.now();
    // Agents swallow many query errors; record every failure so none is silent.
    const failedQueries: string[] = [];
    const rawQuery = client.query.bind(client) as (...args: any[]) => Promise<any>;
    let queryCount = 0;
    const profiling = process.env.TICK_PROFILE === '1';
    let currentStep = 'start';
    const shapes = new Map<string, { step: string; sql: string; ms: number; calls: number }>();
    (client as any).query = (...args: any[]) => {
        queryCount++;
        const startedQ = profiling ? performance.now() : 0;
        const p = rawQuery(...args);
        if (profiling && p && typeof p.then === 'function') {
            const sql = String(typeof args[0] === 'string' ? args[0] : args[0]?.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
            const key = currentStep + '|' + sql;
            const done = () => { const s = shapes.get(key) || { step: currentStep, sql, ms: 0, calls: 0 }; s.ms += performance.now() - startedQ; s.calls++; shapes.set(key, s); };
            p.then(done, done);
        }
        if (p && typeof p.catch === 'function') {
            p.catch((err: any) => {
                const sql = typeof args[0] === 'string' ? args[0] : args[0]?.text || '';
                failedQueries.push(`${err?.message} :: ${String(sql).replace(/\s+/g, ' ').trim().slice(0, 160)}`);
            });
        }
        return p;
    };
    const failedAgents: TickResult["failedAgents"] = [];
    const popByStep: Record<string, number> = {};
    // Profiling only: the raw query keeps this out of the step's query budget.
    const townPop = async (): Promise<number> =>
        Number((await rawQuery(`SELECT COALESCE(SUM(COALESCE(pop_null,0) + COALESCE(pop_attuned,0)),0)::bigint AS p FROM sim_burg_economy`)).rows[0].p);
    // Soldiers in town garrisons and faction regiments, to see which step moves or loses them.
    const soldiersByStep: Record<string, number> = {};
    const soldierTotal = async (): Promise<number> =>
        Number((await rawQuery(`SELECT
            COALESCE((SELECT SUM(v::numeric) FROM sim_burg_economy, jsonb_each_text(CASE WHEN military_forces ~ '^\{' THEN military_forces::jsonb ELSE '{}'::jsonb END) e(k, v) WHERE v ~ '^-?[0-9.]+$'), 0)
          + COALESCE((SELECT SUM(count) FROM sim_faction_units), 0) AS s`)).rows[0].s);
    const timings: Record<string, number> = {};
    const queries: Record<string, number> = {};
    let stepNo = 0;
    let tick = 0;

    /** Runs one agent in a savepoint; validates, applies, and logs any emitted deltas inside the savepoint. */
    const step = async (name: string, fn: (emit: DeltaEmitter) => Promise<unknown>, required = false) => {
        const sp = `agent_${++stepNo}`;
        const t0 = performance.now();
        const failuresBefore = failedQueries.length;
        const queriesBefore = queryCount;
        currentStep = name;
        const pending: Delta[] = [];
        const emit: DeltaEmitter = (d: Delta) => { pending.push(d); };
        await rawQuery(`SAVEPOINT ${sp}`);
        const popBefore = profiling ? await townPop() : 0;
        const soldiersBefore = profiling ? await soldierTotal() : 0;
        let thrown: any = null;
        try {
            await fn(emit);
            if (pending.length > 0) {
                await flushStepDeltas(client, `agent:${name}`, tick, pending);
            }
        } catch (e) { thrown = e; }
        // A failed query the agent swallowed leaves the transaction aborted: RELEASE then fails too.
        let aborted = !!thrown;
        if (!aborted) {
            try { await rawQuery(`RELEASE SAVEPOINT ${sp}`); } catch { aborted = true; }
        }
        if (aborted) {
            await rawQuery(`ROLLBACK TO SAVEPOINT ${sp}`);
            const error = thrown?.message || failedQueries[failuresBefore] || 'transaction aborted';
            failedAgents.push({ agent: name, error });
            console.warn(`[tick] ${name} failed and was rolled back; the rest of the day goes on: ${error}`);
            if (required) throw new Error(`${name} failed: ${error}`);
        }
        timings[name] = Math.round(performance.now() - t0);
        queries[name] = queryCount - queriesBefore;
        if (profiling) {
            const change = (await townPop()) - popBefore;
            if (change !== 0) popByStep[name] = (popByStep[name] || 0) + change;
            const sChange = (await soldierTotal()) - soldiersBefore;
            if (sChange !== 0) soldiersByStep[name] = (soldiersByStep[name] || 0) + sChange;
        }
    };

    try {
        // Scripts tick without the server, so make sure numbered migrations have run (once per process)
        if (!schemaMigrated) { await migrate(client); schemaMigrated = true; }
        await client.query('BEGIN');

        // The calendar is the only clock (an event stamped in the future used to make the world jump ahead)
        const calTickRes = await client.query('SELECT COALESCE(MAX(tick), 0) as t FROM sim_calendar');
        tick = Number(calTickRes.rows[0]?.t || 0) + 1;
        const seed = tickSeed(tick);
        await client.query('SELECT setseed($1)', [seedSql(seed)]);

        return await runSeeded(seed, async () => {
            await step('setup', async () => {
                await initSpatialCache(client);       // in-memory spatial cache for agent navigation
                await backfillBlankPersonas(client);  // every active sim_agent keeps a living persona
            });

            // 1. Calendar
            let cal: any;
            await step('calendar', async (emit) => {
                const snap = await loadCalendar(client, tick);
                const out = stepCalendar(snap);
                cal = out.calendar;
                for (const d of out.deltas) emit(d);
            }, true);
            const loreDate = cal.loreDate;

            // Load canonical WorldState once for pure SimRule macro steps
            const kernelState = await loadFullWorld(client, { forOrchestrator: true });
            kernelState.mutable.calendar.tick = tick;
            kernelState.mutable.calendar.year = cal.year;
            kernelState.mutable.calendar.month = cal.month;
            kernelState.mutable.calendar.monthName = cal.monthName;
            kernelState.mutable.calendar.dayOfMonth = cal.dayOfMonth;
            kernelState.mutable.calendar.dayOfYear = cal.dayOfYear;
            kernelState.mutable.calendar.season = cal.season;
            kernelState.mutable.calendar.moonPhase = cal.cruorbusPhase;
            kernelState.mutable.calendar.activeFlow = cal.activeFlow?.domain || "Mass";
            kernelState.mutable.calendar.dragonDomain = cal.activeFlow?.dragon || "Tiraton";
            kernelState.mutable.calendar.isShadowWeek = Boolean(cal.isShadowWeek);

            const runKernelStep = async (name: string, fn: () => Promise<Delta[]> | Delta[]) => {
                const sp = `agent_${++stepNo}`;
                const t0 = performance.now();
                const failuresBefore = failedQueries.length;
                const queriesBefore = queryCount;
                currentStep = name;
                await rawQuery(`SAVEPOINT ${sp}`);
                const popBefore = profiling ? await townPop() : 0;
                const soldiersBefore = profiling ? await soldierTotal() : 0;
                let thrown: any = null;
                try {
                    const deltas = await fn();
                    if (deltas.length > 0) {
                        const { ok, rejected } = await validateDeltas(deltas, client);
                        if (rejected.length > 0) {
                            console.warn(`[deltas:agent:${name}] Rejected ${rejected.length} delta(s): ${rejected.slice(0, 3).map((r) => r.reason).join("; ")}`);
                            await logRejectedDeltas(rejected, `agent:${name}`, tick, client).catch(() => 0);
                        }
                        if (ok.length > 0) {
                            const kernelDeltas: Delta[] = [];
                            const legacyDeltas: Delta[] = [];
                            for (const d of ok) {
                                if (KERNEL_KINDS.has(d.kind)) kernelDeltas.push(d);
                                else legacyDeltas.push(d);
                            }
                            if (kernelDeltas.length > 0) {
                                const dirty = createDirtyTracker(kernelState);
                                reduce(kernelState, kernelDeltas, dirty);
                                await flushDirtyState(client, kernelState, dirty);
                                await logDeltas(kernelDeltas, `agent:${name}`, tick, client);
                            }
                            if (legacyDeltas.length > 0) {
                                reduce(kernelState, legacyDeltas);
                                await applyDeltas(legacyDeltas, client);
                                await logDeltas(legacyDeltas, `agent:${name}`, tick, client);
                            }
                        }
                    }
                } catch (e) { thrown = e; }
                let aborted = !!thrown;
                if (!aborted) {
                    try { await rawQuery(`RELEASE SAVEPOINT ${sp}`); } catch { aborted = true; }
                }
                if (aborted) {
                    await rawQuery(`ROLLBACK TO SAVEPOINT ${sp}`);
                    const error = thrown?.message || failedQueries[failuresBefore] || 'transaction aborted';
                    failedAgents.push({ agent: name, error });
                    console.warn(`[tick] ${name} failed and was rolled back; the rest of the day goes on: ${error}`);
                }
                timings[name] = Math.round(performance.now() - t0);
                queries[name] = queryCount - queriesBefore;
                if (profiling) {
                    const change = (await townPop()) - popBefore;
                    if (change !== 0) popByStep[name] = (popByStep[name] || 0) + change;
                    const sChange = (await soldierTotal()) - soldiersBefore;
                    if (sChange !== 0) soldiersByStep[name] = (soldiersByStep[name] || 0) + sChange;
                }
            };

            // 1b. Scheduled future consequences due on or before this day
            await step('scheduledEvents', async (emit) => {
                const { deltas } = await fireDueScheduledEvents(client, tick, 1440);
                for (const d of deltas) emit(d);
            });

            // 2. Weather, ecology and the twelve chaos flows
            await runKernelStep('weather', () => {
                if ((kernelState.mutable as any).weatherFrontsMissing) {
                    throw new Error('relation "sim_weather_fronts" does not exist');
                }
                const snap = projectWeatherSnapshot(kernelState, tick, cal.season, cal.dayOfMonth, loreDate, cal.isShadowWeek);
                return stepWeather(snap, { random: Math.random });
            });
            let focusedCells = new Set<number>();
            await runKernelStep('ecology', async () => {
                focusedCells = await getFocusedCellIds(client);
                return focusedCells.size > 0
                    ? stepEcology(
                        projectEcologySnapshot(kernelState, tick, cal.season, loreDate, {
                            activeDragon: cal.activeFlow?.dragon || "Tiraton",
                            activeDomain: cal.activeFlow?.domain || "Mass",
                            cruorbusPhase: cal.cruorbusPhase,
                        }),
                        { random: Math.random, skipCellIds: focusedCells }
                    )
                    : ecologyRule.run(kernelState, Math.random);
            });
            if (focusedCells.size > 0) {
                await step('mesoRegions', async (emit) => {
                    await runFocusedMesoDay(client, tick, cal.season, loreDate, emit);
                });
            }
            await runKernelStep('chaosFlows', () => {
                const snap = projectChaosFlowSnapshot(kernelState, tick, {
                    activeFlow: cal.activeFlow.domain,
                    dragonDomain: cal.activeFlow.dragon,
                    moonPhase: cal.cruorbusPhase,
                });
                return stepChaosFlow(snap, { random: Math.random }).deltas;
            });

            // 3. Burgs: production, food, health, births and deaths
            await step('burgOperations', () => runBurgOperationsAgent(client, tick, loreDate));
            await refreshBurgsInState(client, kernelState);

            // 4-5. Paragons, factions, expansion, trade, market
            await runKernelStep('paragons', () =>
                stepParagons(projectParagonsSnapshot(kernelState, tick, loreDate), { random: Math.random })
            );
            await runKernelStep('factionCollapse', () =>
                stepFactionCollapse(projectFactionCollapseSnapshot(kernelState, tick, loreDate))
            );
            await step('factionPlanning', () => runFactionPlanningAgent(client, tick, loreDate));
            await step('burgExpansion', () => runBurgExpansionAgent(client, tick, loreDate));
            // Each town's new buildings get their place on its regional map, in rings around the town.
            await step('regionalPlots', async (emit) => {
                const snap = await loadRegionalPlots(client, tick);
                for (const d of stepRegionalPlots(snap).deltas) emit(d);
            });
            await runKernelStep('cultureReligion', () =>
                stepCultureReligion(projectCultureReligionSnapshot(kernelState, tick, loreDate)).deltas
            );
            await step('trade', () => runInterFactionTradeEngine(client, tick, loreDate));
            await refreshBurgsInState(client, kernelState);
            // Every 12 days each faction earns knowledge from what it lived through (macro/knowledge).
            if (tick % KNOWLEDGE_INTERVAL_DAYS === 0) {
                await step('knowledge', async (emit) => {
                    const snap = await loadKnowledge(client, tick, loreDate);
                    for (const d of stepKnowledge(snap).deltas) emit(d);
                });
            }
            await runKernelStep('market', () => economyRule.run(kernelState, Math.random));

            // 6-8. Wardens, cultists, the Mandate, cartels, Grind Canyon
            await runKernelStep('wardens', () => wardenRule.run(kernelState, Math.random));
            await runKernelStep('cultists', () => cultistRule.run(kernelState, Math.random));
            await runKernelStep('mandate', () => mandateRule.run(kernelState, Math.random));
            await step('cartels', () => runCartelAgent(client, tick, loreDate));
            await runKernelStep('grindCanyon', () =>
                stepGrindCanyon(projectGrindCanyonSnapshot(kernelState, tick, loreDate))
            );

            // 9. Encounters, NPC routines, the background story director & autonomous clashes
            await runKernelStep('encounters', () =>
                stepEncounter(projectEncounterSnapshot(kernelState), { tick, random: Math.random })
            );
            await runKernelStep('npcRoutines', () =>
                stepNpcRoutines(projectNpcRoutinesSnapshot(kernelState, tick, loreDate, Math.random), { random: Math.random })
            );
            await step('backgroundDirector', () => runBackgroundDirectorAgent(client, tick, loreDate));
            await runKernelStep('autonomousDrama', () =>
                stepAutonomousDrama(projectAutonomousDramaSnapshot(kernelState, tick, loreDate)).deltas
            );
            await runKernelStep('tagCollisions', async () => {
                const tagRng = mulberry32(hashSeed(`tagCollisions:${tick}`));
                const out = stepTagCollisions(projectTagCollisionsSnapshot(kernelState, tick, loreDate), { random: tagRng });
                if (out.proposals.length > 0 || out.linkUpdates.length > 0 || out.lifeEvents.length > 0) {
                    await persistTagCollisionExtras(client, out, tick);
                }
                return out.deltas;
            });
            await step('threadClocks', async () => {
                const clocks = await advanceThreadClocks(client, tick, loreDate);
                // With no party in play, a calm town (unrest < 50) carries an arc's beat itself, so arcs can
                // advance and resolve; in a troubled town the beat fails. Arcs used to fail every time.
                const autonomous = String((await client.query(`SELECT mode FROM world_clock WHERE id = 1`)).rows[0]?.mode || "live") === "live";
                for (const ended of clocks.worldDeltasApplied) {
                    let outcome: "party" | "expired" = "expired";
                    if (autonomous && ended.burgId) {
                        const u = await client.query(`SELECT unrest FROM sim_burg_economy WHERE burg_id = $1`, [ended.burgId]);
                        if (Number(u.rows[0]?.unrest ?? 100) < 50) outcome = "party";
                    }
                    await advanceArcForThread(client, ended.threadId, outcome);
                }
                await checkStoryEscalations(client, tick);
                if (tick % 10 === 0) await sweepStaleStorylines(client, tick);
            });

            // 10. Chronicler
            await step('chronicler', () => runChroniclerAgent(client, tick, loreDate));

            // 10b. Named people live through the day: what it did to their town, age, ties, weddings, children, grief
            await step('lives', async () => {
                const snap = await loadLives(client, tick);
                const livesRng = mulberry32(hashSeed(`${seed}:lives`));
                const plan = stepLives(snap, livesRng);
                await applyLives(client, plan, tick, loreDate, livesRng);
            });

            // 11. The Reaper: a burg with nobody left stays as a ruin, stripped of its agents and assets
            await step('reaper', async () => {
                const snap = await loadReaper(client, tick);
                const out = stepReaper(snap);
                if (out.deltas.length > 0) {
                    await flushStepDeltas(client, 'agent:reaper', tick, out.deltas);
                }
                if (out.ruinedBurgIds.length > 0) {
                    await zeroBurgsCohorts(client, out.ruinedBurgIds, "DEPARTED", "Abandoned a ruined settlement.");
                }
            });

            // 11b. Single-source-of-truth projection: rebuild cohorts and sync burg headcounts from population_demographics
            await step('syncPopulation', async () => {
                await rebuildCohortsFromDemographics(client);
                await syncBurgHeadcountsFromDemographics(client);
            });

            // 12. Once a month keep a rolling buffer of ~25,000 MINOR and ~25,000 MAJOR events; CRITICAL lore stays forever,
            // prune world_deltas older than one canon month, and trim routine sim_life_events older than 2 canon years
            // (life milestones: born, came_of_age, married, child_born, death stay forever).
            if (tick % DAYS_PER_MONTH === 0) {
                await step('eventRetention', async () => {
                    await client.query(`
                        DELETE FROM sim_events
                        WHERE tier = 'MINOR' AND id < COALESCE((
                            SELECT id FROM sim_events WHERE tier = 'MINOR' ORDER BY id DESC OFFSET 25000 LIMIT 1
                        ), 0)
                    `);
                    await client.query(`
                        DELETE FROM sim_events
                        WHERE tier = 'MAJOR' AND id < COALESCE((
                            SELECT id FROM sim_events WHERE tier = 'MAJOR' ORDER BY id DESC OFFSET 25000 LIMIT 1
                        ), 0)
                    `);
                    await client.query(`DELETE FROM world_deltas WHERE tick < $1`, [tick - DAYS_PER_MONTH]);
                    const lifeCutoff = tick - DAYS_PER_YEAR * 2;
                    if (lifeCutoff > 0) {
                        await client.query(
                            `DELETE FROM sim_life_events WHERE tick < $1 AND kind = ANY($2::text[])`,
                            [lifeCutoff, ['hunger', 'grief', 'survived_raid', 'friend', 'rival']]
                        );
                    }
                });
            }

            const commit = await client.query('COMMIT');
            if (commit?.command === 'ROLLBACK') {
                throw new Error(`Tick ${tick} was rolled back: ${failedQueries[0] || 'unknown'}`);
            }
            // In-memory regional simulations step only once the day is committed, so a failed tick can never
            // leave them a day ahead of the database.
            stepActiveRegions(tick);

            const totalMs = Math.round(performance.now() - started);
            // One row of world-health numbers per committed day (dashboard trends and alarms). It uses the raw
            // query function so it never counts against a step's query budget, and it never fails the day.
            await recordHealthSnapshot({ query: rawQuery }, tick, {
                totalMs, status: failedAgents.length ? "partial" : "success", failedAgents, timings, queries,
            });
            if (failedQueries.length) {
                console.warn(`[tick ${tick}] ${failedQueries.length} quer${failedQueries.length === 1 ? 'y' : 'ies'} failed:\n  ` + failedQueries.slice(0, 12).join('\n  '));
            }
            return {
                status: failedAgents.length ? "partial" : "success", currentTick: tick, failedAgents, timings, queries, totalMs,
                popByStep: profiling ? popByStep : undefined,
                soldiersByStep: profiling ? soldiersByStep : undefined,
                profile: profiling ? [...shapes.values()].reduce((acc: any, s) => { (acc[s.step] ||= []).push({ sql: s.sql, ms: Math.round(s.ms), calls: s.calls }); acc[s.step].sort((a: any, b: any) => b.ms - a.ms); acc[s.step].splice(5); return acc; }, {}) : undefined
            } as TickResult;
        });
    } catch (e) {
        await rawQuery('ROLLBACK').catch(() => { });
        console.error("Master tick failed:", e);
        throw e;
    } finally {
        (client as any).query = rawQuery;
        client.release();
    }
}
