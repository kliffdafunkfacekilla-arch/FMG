import type { Delta } from "../../deltas/types.js";
import { GOOD_ROLE_BY_ID, goodKeyFromName } from "../../economy/goodCatalog.js";
import { evaluateBurgInventoryEffects } from "../../economy/itemSystemicMatrix.js";
import type { CohortKey } from "../../entities/population.js";
import type { RetireRequest } from "../../entities/citizens.js";
import { applyFoodAndTributeFlows, applyGranaryAndCirculationCaps, resolveStarvation } from "./food.js";
import {
  applyChaosAndSpecialtyRemedies,
  applyMaintenanceAndNeeds,
  evaluateCivicAndCrisisEvents,
  evaluateCivilEquilibrium,
  resolveOccupationAndResistance,
} from "./health.js";
import {
  advanceActiveProjects,
  evaluateUrbanTierUpgrade,
  planAutoInfrastructureBuilds,
} from "./infrastructure.js";
import { ledgerForBurg, popFlowTally, stepBurgPopulationLedger } from "./populationLedger.js";
import {
  computeWorkEfficiency,
  computeWorkforceSummary,
  parseResourceProfile,
  runPrimaryProduction,
  runWorkshopAndSpecialtyCrafting,
} from "./production.js";
import {
  assessHousing,
  beggarPressure,
  BUILDER_PROFESSIONS,
  employedWorkforce,
  hasAnyHomes,
  homeShortfall,
  ROUGH_HUT_ECO_DAMAGE,
  startingHomes,
  WORKER_SIZE,
} from "./housing.js";
import { econPop } from "./types.js";
import {
  disbandKind,
  garrisonDay,
  garrisonTarget,
  soldierCount,
  soldiersNeedingHomes,
  startingBarracks,
  trainedKind,
} from "./soldiers.js";
import { keepArms } from "../knowledge/arms.js";
import { COMPANY_BY_KIND, COMPANY_SIZE, eligibleCompanies, raiseCost, splitDisband, type CompanyKind, type CompanySpec } from "../military/army.js";
import { pickShuffledOutlawAndSiphon } from "./health.js";
import { assessLabour, planRecruits, spareForRecruits, type RecruitDonor, type RecruitOffer } from "./labour.js";
import { boonsFor, knowledgeLevel, type Boons } from "../knowledge/rules.js";

/** A garrison as stored (JSON text or object), with lower-case unit names. */
function parseMilitary(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  try {
    const obj = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (obj && typeof obj === "object") for (const k of Object.keys(obj)) out[k.toLowerCase()] = Number((obj as any)[k]) || 0;
  } catch {
    // an unreadable garrison counts as none
  }
  return out;
}
import {
  buildCapacity,
  canAfford,
  CIVIC_TYPES,
  civicEffects,
  pay,
  planProject,
  progressProjects,
  RECIPES,
  startingCivic,
  tierFromBuildings,
  type BuildingType,
  type Project,
} from "./buildings.js";
import type {
  ActiveProjectCreateSpec,
  BurgEventSpec,
  BurgGoodSnap,
  BurgOperationsSnapshot,
  BurgOperationsStepOutput,
  BurgTagSpec,
  BurgUpdateRecord,
  InfraBuildSpec,
  StepBurgOperationsOptions,
  WorkingBurg,
  WorkingOutlaw,
} from "./types.js";

/** Days of food a town must have spare for each newcomer it takes in. */
export const MIGRANT_FOOD_DAYS = 8;

/**
 * Settles the day's migrants: each group goes to the nearest town that can feed them (MIGRANT_FOOD_DAYS of
 * spare food per newcomer, after its own 8-day reserve), spilling over to the next nearest when one fills.
 * Newcomers join the town's growth pool, which the population ledger turns into residents and cohort records
 * on its next day, as it does births. Only when no town anywhere can take them do they die on the road.
 * Mutates `burgUpdates` (pool and nothing else); returns events and counts.
 */
export function settleMigrants(
  emigrants: Array<{ fromBurgId: number; people: number }>,
  burgUpdates: BurgUpdateRecord[],
  burgById: Map<number, WorkingBurg>
): { settled: number; lostOnRoad: number; events: Array<Omit<BurgEventSpec, "tick">> } {
  const events: Array<Omit<BurgEventSpec, "tick">> = [];
  let settledTotal = 0;
  let lostOnRoad = 0;
  if (emigrants.length === 0) return { settled: 0, lostOnRoad: 0, events };

  const room = new Map<number, number>();
  for (const u of burgUpdates) {
    if ((u.popNull || 0) + (u.popAttuned || 0) <= 0) continue;
    if ((u.name ?? burgById.get(u.burgId)?.name ?? "").startsWith("[Ruin]")) continue;
    // Same measure as the granary reserve: a town eats econPop rations a day, half a ration per person.
    const eats = econPop({ popNull: u.popNull, popAttuned: u.popAttuned });
    const spare = (u.food || 0) - eats * 8;
    const people = Math.floor(spare / (MIGRANT_FOOD_DAYS * 0.5));
    if (people > 0) room.set(u.burgId, people);
  }
  const updateById = new Map(burgUpdates.map((u) => [u.burgId, u]));
  const dist2 = (a: WorkingBurg | undefined, b: WorkingBurg | undefined): number =>
    a?.x !== undefined && a?.y !== undefined && b?.x !== undefined && b?.y !== undefined
      ? (a.x - b.x) ** 2 + (a.y - b.y) ** 2
      : Number.POSITIVE_INFINITY;

  for (const { fromBurgId, people } of [...emigrants].sort((a, b) => a.fromBurgId - b.fromBurgId)) {
    const from = burgById.get(fromBurgId);
    // Nearest first; towns with no position known sort after, fullest first (then by id, for replay).
    const targets = [...room.keys()]
      .filter((id) => id !== fromBurgId)
      .sort((a, b) => {
        const da = dist2(from, burgById.get(a));
        const db = dist2(from, burgById.get(b));
        if (da !== db) return da - db;
        return (room.get(b) || 0) - (room.get(a) || 0) || a - b;
      });
    let left = people;
    let mainTarget: number | null = null;
    for (const id of targets) {
      if (left <= 0) break;
      const take = Math.min(left, room.get(id) || 0);
      if (take <= 0) continue;
      const u = updateById.get(id)!;
      u.popGrowthPool = (u.popGrowthPool || 0) + take;
      room.set(id, (room.get(id) || 0) - take);
      left -= take;
      settledTotal += take;
      if (mainTarget === null) mainTarget = id;
    }
    lostOnRoad += left;
    if (mainTarget !== null && people >= 50) {
      events.push({
        type: "FAMINE_MIGRATION",
        tier: "MINOR",
        burgId: mainTarget,
        message: `${people - left} hungry people from ${from?.name ?? `Burg ${fromBurgId}`} arrived in ${burgById.get(mainTarget)?.name ?? `Burg ${mainTarget}`} looking for bread and work.`,
      });
    }
  }
  if (process.env.TICK_PROFILE === "1") {
    popFlowTally.migrated += settledTotal;
    popFlowTally.lostOnRoad += lostOnRoad;
  }
  return { settled: settledTotal, lostOnRoad, events };
}

/** Days a town may take to gather a company's goods and people before the order lapses. */
const RAISE_GIVE_UP_DAYS = 120;

/**
 * Pure inter-burg daily operations step function (zero DB, zero UI, zero async_hooks).
 * Executes production -> food -> health -> infrastructure -> population ledger across all
 * living burgs cleanly and emits validated deltas + batched cohort operations.
 */
export function stepBurgOperations(
  snap: BurgOperationsSnapshot,
  opts: StepBurgOperationsOptions = {}
): BurgOperationsStepOutput {
  const random = opts.random ?? Math.random;
  const { tick, loreDate, currentSeason } = snap;

  // Clone working state so caller snapshots stay 100% immutable
  const workingBurgs: WorkingBurg[] = snap.burgs.map((b) => {
    const wfMap = new Map<string, { records: number; people: number }>();
    for (const [prof, counts] of Object.entries(b.workforce || {})) {
      wfMap.set(prof, {
        records: Number(counts?.records) || 0,
        people: Number(counts?.people) || 0,
      });
    }
    return {
      burgId: b.burgId,
      name: b.name,
      cellId: b.cellId,
      factionId: b.factionId,
      occupierFactionId: b.occupierFactionId,
      occupationTicks: b.occupationTicks,
      resistanceStrength: b.resistanceStrength,
      settlementType: b.settlementType ?? null,
      parentBurgId: b.parentBurgId,
      upstreamBurgId: b.upstreamBurgId,
      ...(b.x !== undefined && b.y !== undefined ? { x: b.x, y: b.y } : {}),
      food: b.food,
      origFood: b.food,
      wealth: b.wealth,
      health: b.health,
      unrest: b.unrest,
      crimeRate: b.crimeRate,
      urbanTier: b.urbanTier,
      origUrbanTier: b.urbanTier,
      isCapital: Boolean(b.isCapital),
      biome: b.biome,
      architectureType: b.architectureType,
      popNull: b.popNull,
      origPopNull: b.popNull,
      popAttuned: b.popAttuned,
      recordUnit: b.recordUnit,
      popGrowthPool: b.popGrowthPool,
      popDeparturePool: b.popDeparturePool,
      speciesDemographics: b.speciesDemographics,
      militaryForces: b.militaryForces,
      resourceProfile: b.resourceProfile,
      production: b.production,
      currentTemp: b.currentTemp,
      baseTemp: b.baseTemp,
      cellFlux: b.cellFlux,
      riverId: b.riverId,
      riverDischarge: b.riverDischarge,
      cellEcoHealth: b.cellEcoHealth,
      cellPlants: b.cellPlants,
      cellPrey: b.cellPrey,
      cellBiome: b.cellBiome,
      seaCellId: b.seaCellId,
      seaPrey: b.seaPrey,
      workforce: wfMap,
      inventory: { ...b.inventory },
      occupationTouched: false,
      nameChangedToRuin: false,
    };
  });
  const burgById = new Map<number, WorkingBurg>(workingBurgs.map((b) => [b.burgId, b]));
  const cellEcoHealthByCell = new Map<number, number>();
  for (const b of workingBurgs) {
    if (b.cellId > 0) cellEcoHealthByCell.set(b.cellId, b.cellEcoHealth);
  }

  const workingOutlaws: WorkingOutlaw[] = snap.outlaws.map((o) => ({ ...o }));
  const outlawManpowerDeltas = new Map<number, number>();

  const goodsById = new Map<number, BurgGoodSnap>();
  const goodKeyById = new Map<number, string>();
  const rawMaterialKeys = new Set<string>();
  const refinedGoodKeys = new Set<string>();
  const advancedGoodKeys = new Set<string>();
  for (const g of snap.goods) {
    const key =
      g.key || goodKeyFromName(g.name || "") || GOOD_ROLE_BY_ID[g.id]?.goodKey || `good_${g.id}`;
    goodsById.set(g.id, { ...g, key });
    goodKeyById.set(g.id, key);
    const role = GOOD_ROLE_BY_ID[g.id];
    if (!g.recipes || g.recipes.length === 0) {
      if (!role?.isFood) rawMaterialKeys.add(key);
    } else if (g.value >= 12) {
      advancedGoodKeys.add(key);
    } else {
      refinedGoodKeys.add(key);
    }
  }

  const chaosIntensityMap = new Map<number, number>();
  for (const [cid, intensity] of snap.chaosIntensityEntries) {
    chaosIntensityMap.set(cid, Math.max(chaosIntensityMap.get(cid) || 0, intensity));
  }
  const blockadedCellSet = new Set<number>(snap.blockadedCellIds);
  const floodedCellSet = new Set<number>(snap.floodedCellIds);
  const droughtCellSet = new Set<number>(snap.droughtCellIds);
  const banditCellSet = new Set<number>(snap.banditCellIds || []);
  const occTraitsByFactionId = new Map<number, unknown>(snap.occupierTraitsByFactionEntries);

  const burgInfraMap = new Map<number, Map<string, number>>();
  for (const inf of snap.infrastructure) {
    let m = burgInfraMap.get(inf.burgId);
    if (!m) {
      m = new Map();
      burgInfraMap.set(inf.burgId, m);
    }
    m.set(inf.type, inf.level);
  }

  const incomingTributes = new Map<number, { food: number; wealth: number }>();
  const burgUpdates: BurgUpdateRecord[] = [];
  // Food each burg had when its own update was computed; grain relief drawn from it afterwards by a
  // later burg is subtracted below, so relief moves food instead of creating it.
  const foodWhenProcessed = new Map<number, number>();
  // Same for wealth: grain sold on the market pays the seller, possibly after the seller was processed.
  const wealthWhenProcessed = new Map<number, number>();
  const stockpileUpdates: Array<{ burgId: number; inventory: Record<string, number> }> = [];
  const events: BurgEventSpec[] = [];
  const tags: BurgTagSpec[] = [];
  const workforceDirtyBurgs = new Set<number>();
  const infraBuilds = new Map<string, InfraBuildSpec>();
  const factionsAtWar = new Set<number>(snap.factionsAtWar || []);
  // Each faction's knowledge boons (macro/knowledge), worked out once per faction.
  const boonCache = new Map<number, Boons>();
  const boonsOf = (fid: number): Boons => {
    let b = boonCache.get(fid);
    if (!b) {
      b = boonsFor(knowledgeLevel(Number(snap.factionKnowledge?.[fid]) || 0), fid);
      boonCache.set(fid, b);
    }
    return b;
  };
  const projectsByBurg = new Map<number, Project[]>();
  for (const p of snap.buildProjects || []) {
    if (!projectsByBurg.has(p.burgId)) projectsByBurg.set(p.burgId, []);
    projectsByBurg.get(p.burgId)!.push({ id: p.id, building: p.building as BuildingType, count: p.count, workRemaining: p.workRemaining });
  }
  const projectProgress: Array<{ id: number; workRemaining: number }> = [];
  const newProjects: Array<{ burgId: number; building: string; count: number; work: number }> = [];
  const ecoMaxReductions = new Map<number, number>();
  const cellEcoDeltas = new Map<number, number>();
  const plantDrain = new Map<number, number>();
  const preyDrain = new Map<number, number>();
  const cellFactionSets = new Map<number, number | null>();
  const newActiveProjects: ActiveProjectCreateSpec[] = [];
  const cohortGrowthOps: Array<CohortKey & { delta: number }> = [];
  const cohortRetireReqs: RetireRequest[] = [];
  // Workers go where their town needs them (labour.ts): farm crews and food trades first.
  const cohortRetrainReqs: Array<{ burgId: number; from: string; to: string; people: number }> = [];
  const recruitOffers: RecruitOffer[] = [];
  // The army's orders (macro/military/army.ts).
  const armyDeltas: Delta[] = [];
  const raiseByBurg = new Map<number, NonNullable<typeof snap.armyOrders>>();
  for (const o of snap.armyOrders || []) {
    if (o.orderKind !== "RAISE" || o.burgId === null) continue;
    const list = raiseByBurg.get(o.burgId) || [];
    list.push(o);
    raiseByBurg.set(o.burgId, list);
  }
  const recruitDonors: RecruitDonor[] = [];
  const emptiedFamineBurgs: number[] = [];
  const emptiedRuinedBurgs: number[] = [];
  // People who left a starving or ruined town today; they are settled elsewhere after every burg is done.
  const emigrants: Array<{ fromBurgId: number; people: number }> = [];

  const { shouldAdvanceAll, activeProjectsSet } = advanceActiveProjects({
    activeProjects: snap.activeProjects,
    burgById,
    tick,
    events,
  });

  const depthMemo = new Map<number, number>();
  const depthOf = (id: number, seen = new Set<number>()): number => {
    if (depthMemo.has(id)) return depthMemo.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const b = burgById.get(id);
    const d = b?.upstreamBurgId && burgById.has(b.upstreamBurgId) ? depthOf(b.upstreamBurgId, seen) + 1 : 0;
    depthMemo.set(id, d);
    return d;
  };
  const orderedBurgs = [...workingBurgs].sort((a, b) => depthOf(b.burgId) - depthOf(a.burgId) || a.burgId - b.burgId);

  for (const burg of orderedBurgs) {
    const totalPop = (Number(burg.origPopNull) || 0) + (Number(burg.popAttuned) || 0);
    if (totalPop <= 0) continue;

    const ledger = ledgerForBurg(burg);
    let departedDead = 0;
    let departedLeft = 0;
    const bInfra = new Map(burgInfraMap.get(burg.burgId) || new Map<string, number>());
    const addInfra = (type: string, inc: number) => {
      if (inc <= 0) return;
      const k = `${burg.burgId}:${type}`;
      const existing = infraBuilds.get(k);
      if (existing) existing.inc += inc;
      else infraBuilds.set(k, { burgId: burg.burgId, cellId: burg.cellId, type, inc });
      bInfra.set(type, (bInfra.get(type) || 0) + inc);
    };

    // Homes and beggars (housing.ts). A town with no homes yet starts with room for its workers.
    if (!hasAnyHomes(bInfra)) {
      const start = startingHomes({
        totalPop,
        urbanTier: burg.urbanTier,
        profMap: burg.workforce,
        farmLevel: bInfra.get("FARM") || 0,
      });
      addInfra(start.type, start.count);
    }
    // The garrison (soldiers.ts): soldiers live in barracks, or take homes when the barracks are full.
    const garrisonAtStart = soldierCount(parseMilitary(burg.militaryForces));
    if (!bInfra.has("BARRACKS") && garrisonAtStart > 0) addInfra("BARRACKS", startingBarracks(garrisonAtStart));
    const soldiersHomeless = soldiersNeedingHomes(garrisonAtStart, bInfra.get("BARRACKS") || 0);
    const housing = assessHousing({ totalPop: totalPop + soldiersHomeless * WORKER_SIZE, infra: bInfra, profMap: burg.workforce });
    // Civic buildings (buildings.ts). A town with none yet starts with granaries for everyone and the civic
    // buildings its tier implies, so nobody falls a tier the day this rule arrives.
    if (!CIVIC_TYPES.some((k) => bInfra.has(k))) {
      for (const [k, n] of Object.entries(startingCivic(burg.urbanTier, housing.workers))) addInfra(k, n || 0);
    }
    const kb = boonsOf(burg.factionId || 0);
    const civicBase = civicEffects(bInfra, housing.workers, burg.unrest || 0, burg.workforce);
    // Knowledge: jitter-rig stores, wider alms, richer markets.
    const civic = {
      ...civicBase,
      granaryDays: civicBase.granaryDays * (1 + kb.stores),
      charity: Math.min(0.95, civicBase.charity * (1 + kb.charity)),
      marketWealth: civicBase.marketWealth * (1 + kb.market),
    };
    // Beggars hold no job: the town works with its housed share of every trade.
    const profMap = employedWorkforce(burg.workforce, housing.workers > 0 ? housing.housed / housing.workers : 1);
    if (process.env.TICK_PROFILE === "1") {
      popFlowTally.workers += housing.workers;
      popFlowTally.beggars += housing.beggars;
    }
    const { wCivil, wSec, wSoc, craftedCount, totalActiveRecords, fullBlocks } =
      computeWorkforceSummary(profMap);

    const inventory: Record<string, number> = { ...burg.inventory };
    const systemicEffects = evaluateBurgInventoryEffects(inventory);
    const chaosIntensity = chaosIntensityMap.get(burg.cellId) || 0;
    // Schools make every trade a little better at its work.
    const workEfficiency = computeWorkEfficiency(burg, chaosIntensity) * civic.skill;
    const foodWorkEfficiency = computeWorkEfficiency(burg, chaosIntensity, { food: true }) * civic.skill;
    const { primarySlots, craftedSlots } = parseResourceProfile(burg, goodKeyById);

    const primaryRes = runPrimaryProduction({
      burg,
      profMap,
      bInfra,
      primarySlots,
      workEfficiency,
      foodWorkEfficiency,
      currentSeason,
      winterResilience: systemicEffects.winterResilience,
      isFlooded: floodedCellSet.has(burg.cellId),
      isDrought: droughtCellSet.has(burg.cellId),
      wCivil,
      wSec,
      craftedCount,
      inventory,
      stocks: { plants: burg.cellPlants ?? 50, prey: burg.cellPrey ?? 50, seaPrey: burg.seaPrey },
      biome: burg.cellBiome ?? burg.biome ?? 0,
      toolBoost: kb.tools,
      worksBoost: kb.works,
      isTradeBlockaded: blockadedCellSet.has(burg.cellId),
    });
    // Hand gathering drains the wild: the town cell's plants and prey, and the nearest sea's fish.
    const addDrain = (m: Map<number, number>, cellId: number | null | undefined, v: number) => {
      if (cellId && v > 0) m.set(cellId, (m.get(cellId) || 0) + v);
    };
    addDrain(plantDrain, burg.cellId, primaryRes.wildDrain.plants);
    addDrain(preyDrain, burg.cellId, primaryRes.wildDrain.prey);
    addDrain(preyDrain, burg.seaCellId ?? burg.cellId, primaryRes.wildDrain.sea);
    if (primaryRes.cellEcoDamage > 0 && burg.cellId) {
      cellEcoDeltas.set(
        burg.cellId,
        (cellEcoDeltas.get(burg.cellId) || 0) + primaryRes.cellEcoDamage
      );
    }

    const isTradeBlockaded = blockadedCellSet.has(burg.cellId);
    const factionId = burg.occupierFactionId || burg.factionId;

    const military: Record<string, number> = {};
    try {
      if (burg.militaryForces) {
        const parsedMil =
          typeof burg.militaryForces === "string"
            ? JSON.parse(burg.militaryForces)
            : burg.militaryForces;
        if (parsedMil && typeof parsedMil === "object") {
          for (const k of Object.keys(parsedMil as Record<string, unknown>)) {
            military[k.toLowerCase()] = Number((parsedMil as Record<string, unknown>)[k]) || 0;
          }
        }
      }
    } catch {
      // keep empty military
    }

    const foodFlowRes = applyFoodAndTributeFlows({
      burg,
      workingBurgs,
      factionId,
      isTradeBlockaded,
      incomingTributes,
      foodProduced: primaryRes.foodProduced,
      wealthDelta: primaryRes.wealthDelta,
      military,
      farmLevel: bInfra.get("FARM") || 0,
    });
    if (process.env.TICK_PROFILE === "1") {
      popFlowTally.foodProduced += primaryRes.foodProduced;
      popFlowTally.foodEaten += primaryRes.foodProduced - (foodFlowRes.foodDelta - foodFlowRes.marketBought - foodFlowRes.feederHauled - foodFlowRes.subsistence - (foodFlowRes.receivedTribute?.food || 0));
      popFlowTally.foodBought += foodFlowRes.marketBought;
      popFlowTally.foodHauled += foodFlowRes.feederHauled;
      popFlowTally.foodSubsistence += foodFlowRes.subsistence;
      if (foodFlowRes.subsistence > 0) {
        popFlowTally.popOnSubsistence += totalPop;
        popFlowTally.townsOnSubsistence += 1;
      }
    }

    // Fill the farms' crews and allocate workers across the 5-tier wage ladder (labour.ts).
    const foodNeedToday = econPop(burg) + soldierCount(military) * 1.2;
    const labour = assessLabour({
      workforce: burg.workforce,
      infra: bInfra,
      primarySlots,
      foodProduced: primaryRes.foodProduced,
      foodNeed: foodNeedToday,
      foodStored: burg.food || 0,
      underwater: burg.settlementType === "UNDERSEA",
      health: burg.health ?? 100,
      crimeRate: burg.crimeRate ?? 0,
      unrest: burg.unrest ?? 0,
      wealth: burg.wealth ?? 0,
      inventory,
      hasProfitableTradeSpread:
        !isTradeBlockaded &&
        ((burg.food || 0) > foodNeedToday * 18 || craftedCount > 20),
      hasBanditActivity: banditCellSet.has(burg.cellId),
    });
    for (const r of labour.retrain) {
      cohortRetrainReqs.push({ burgId: burg.burgId, from: r.from, to: r.to, people: r.workers * WORKER_SIZE });
      workforceDirtyBurgs.add(burg.burgId);
    }
    if (labour.unfilled > 0 && labour.neededTrade) {
      recruitOffers.push({
        burgId: burg.burgId, factionId: factionId || 0, trade: labour.neededTrade, workers: labour.unfilled,
        wealth: burg.wealth || 0, x: burg.x, y: burg.y,
      });
    } else if (!labour.hungry && labour.vacancies === 0 && !burg.name.startsWith("[Ruin]")) {
      const spare = spareForRecruits(burg.workforce);
      if (spare > 0) recruitDonors.push({ burgId: burg.burgId, factionId: factionId || 0, spare, x: burg.x, y: burg.y });
    }

    let popNullDelta = 0;
    const popAttunedDelta = 0;

    const civilEq = evaluateCivilEquilibrium({
      burg,
      foodDelta: foodFlowRes.foodDelta,
      wCivil,
      wSec,
      wSoc,
      systemicEffects,
    });

    const soldiersBeforeHunger = soldierCount(military);
    const starveRes = resolveStarvation({
      burg,
      foodDelta: foodFlowRes.foodDelta,
      totalPop,
      military,
      healthDelta: civilEq.healthDelta,
      unrestDelta: civilEq.unrestDelta,
      crimeDelta: civilEq.crimeDelta,
    });
    // Soldiers who desert a hungry garrison go home to the town; they used to vanish once garrisons were saved.
    const deserters = Math.max(0, Math.round(soldiersBeforeHunger - soldierCount(military)));
    if (deserters > 0) burg.popGrowthPool = (Number(burg.popGrowthPool) || 0) + deserters;

    const remedyRes = applyChaosAndSpecialtyRemedies({
      burg,
      chaosIntensity,
      healthDelta: starveRes.healthDelta,
      unrestDelta: starveRes.unrestDelta,
      crimeDelta: starveRes.crimeDelta,
      inventory,
    });

    // Building (buildings.ts): the day's work goes into the town's projects; finished ones stand from today.
    let builders = 0;
    for (const [prof, c] of profMap) if (BUILDER_PROFESSIONS.has(prof)) builders += c.records;
    const projects = projectsByBurg.get(burg.burgId) || [];
    const stillOpen: Project[] = [];
    for (const r of progressProjects(projects, buildCapacity(builders) + kb.builders)) {
      projectProgress.push({ id: r.project.id, workRemaining: r.done ? 0 : Math.round(r.workRemaining * 100) / 100 });
      if (!r.done) { stillOpen.push({ ...r.project, workRemaining: r.workRemaining }); continue; }
      addInfra(r.project.building, r.project.count);
      // New workings shrink the wild the cell can carry, as before.
      if (["FARM", "CAMP", "QUARRY", "MINE"].includes(r.project.building) && burg.cellId) {
        ecoMaxReductions.set(burg.cellId, (ecoMaxReductions.get(burg.cellId) || 0) + r.project.count);
      }
    }
    // One new project a day at most, the most pressing the town can pay for (homes first).
    const plan = planProject({
      workers: housing.workers,
      urbanTier: burg.urbanTier,
      infra: bInfra,
      projects: stillOpen,
      inventory,
      homeShortfall: homeShortfall(housing),
      workNeeds: new Map(Array.from(primaryRes.requiredInfraBuilds.entries())),
      unrest: burg.unrest || 0,
      soldiersHomeless,
      underwater: burg.settlementType === "UNDERSEA",
    });
    if (plan) {
      const r = RECIPES[plan.building];
      pay(inventory, r, plan.count, burg.settlementType === "UNDERSEA");
      newProjects.push({ burgId: burg.burgId, building: plan.building, count: plan.count, work: r.work * plan.count });
    }
    // With beggars, no materials and no homes under way, the homeless rough out a hut a day from the land.
    const isHome = (b: string) => b === "HUT" || b === "HOUSE" || b === "TENEMENT";
    const homesUnderWay = stillOpen.some((p) => isHome(p.building)) || (plan !== null && isHome(plan.building));
    if (housing.beggars > 0 && !homesUnderWay) {
      addInfra("HUT", 1);
      if (burg.cellId) cellEcoDeltas.set(burg.cellId, (cellEcoDeltas.get(burg.cellId) || 0) + ROUGH_HUT_ECO_DAMAGE);
    }
    // A town's tier follows its civic buildings (a rise is told by the settlement-boom event in health.ts).
    const builtTier = tierFromBuildings(bInfra);
    if (builtTier < burg.urbanTier) {
      const names = ["", "Hamlet", "Village", "Town", "City"];
      events.push({
        tick,
        type: "BURG_URBAN_DECLINE",
        message: `${burg.name} has lost the halls of a ${names[burg.urbanTier]}, and is a ${names[builtTier]} again.`,
        tier: "MINOR",
        burgId: burg.burgId,
      });
    }
    burg.urbanTier = builtTier;
    if (housing.beggarShare >= 0.1 && (tick + burg.burgId) % 30 === 0) {
      events.push({
        tick,
        type: "BEGGARS_IN_STREETS",
        message: `${housing.beggars * WORKER_SIZE} people in ${burg.name} have no home and beg in the streets; the town lacks the timber and stone to house them.`,
        tier: "MINOR",
        burgId: burg.burgId,
      });
    }

    runWorkshopAndSpecialtyCrafting({
      burg,
      tick,
      factionId,
      profMap,
      craftedSlots,
      workEfficiency: workEfficiency * (1 + kb.works),
      totalActiveRecords,
      goodsById,
      goodKeyById,
      inventory,
      events,
      tags,
      random,
    });

    const maintRes = applyMaintenanceAndNeeds({
      burg,
      tick,
      fullBlocks,
      military,
      rawKeys: rawMaterialKeys,
      refinedKeys: refinedGoodKeys,
      advancedKeys: advancedGoodKeys,
      inventory,
      workingOutlaws,
      outlawManpowerDeltas,
      random,
      healthDelta: remedyRes.healthDelta,
      unrestDelta: remedyRes.unrestDelta,
    });

    const occTraits = burg.occupierFactionId
      ? occTraitsByFactionId.get(burg.occupierFactionId)
      : undefined;
    const occRes = resolveOccupationAndResistance({
      burg,
      tick,
      military,
      inventory,
      occTraits,
      events,
      cellFactionSets,
      random,
    });
    popNullDelta += occRes.popNullDeltaInc;
    departedDead += occRes.departedDeadInc;
    if (process.env.TICK_PROFILE === "1") popFlowTally.occupationDeaths += Math.max(0, -occRes.popNullDeltaInc);

    // Train soldiers from the town's people, or disband the surplus back into it; then pay the garrison.
    const garrisonBefore = JSON.stringify(military);
    const gd = garrisonDay({
      soldiers: soldierCount(military),
      target: garrisonTarget({
        people: totalPop,
        urbanTier: burg.urbanTier,
        atWar: factionsAtWar.has(factionId || 0),
        isSatellite: !!burg.parentBurgId,
      }),
      atWar: factionsAtWar.has(factionId || 0),
      people: totalPop,
      food: burg.food || 0,
      arms: inventory.arms || 0,
      wealth: burg.wealth || 0,
      dailyNeed: econPop({ popNull: burg.origPopNull, popAttuned: burg.popAttuned }),
    });
    if (gd.trained > 0) {
      // A faction's knowledge unlocks archers, riders, battle-mages and airships beside its foot soldiers.
      const kind = trainedKind({ military, units: kb.units, inventory, urbanTier: burg.urbanTier, hasSchool: (bInfra.get("SCHOOL") || 0) > 0 });
      military[kind] = (military[kind] || 0) + gd.trained;
      popNullDelta -= gd.trained;
      if (process.env.TICK_PROFILE === "1") popFlowTally.toGarrison += gd.trained;
      cohortRetireReqs.push({ burgId: burg.burgId, people: gd.trained, reason: "soldier" });
      workforceDirtyBurgs.add(burg.burgId);
    }
    if (gd.disbanded > 0) {
      // From the largest units first, until the surplus is home; only soldiers actually there go back.
      let left = gd.disbanded;
      let home = 0;
      while (left > 0) {
        const dk = disbandKind(military);
        const take = Math.min(left, Math.max(0, military[dk] || 0));
        if (take <= 0) break;
        military[dk] = (military[dk] || 0) - take;
        left -= take;
        home += take;
      }
      burg.popGrowthPool = (Number(burg.popGrowthPool) || 0) + home;
      if (process.env.TICK_PROFILE === "1") popFlowTally.fromGarrison += home;
    }
    if (gd.armsUsed > 0) inventory.arms = Math.max(0, (inventory.arms || 0) - gd.armsUsed);
    // Companies the faction ordered this town to raise: the unit's building, its goods and eight workers, then training.
    for (const o of raiseByBurg.get(burg.burgId) || []) {
      if (o.status === "GATHERING") {
        if (tick - o.createdTick > RAISE_GIVE_UP_DAYS) {
          armyDeltas.push({ kind: "armyOrder.update", orderId: o.id, status: "CANCELLED", daysLeft: 0 });
          continue;
        }
        // The town must be able to spare eight workers and still keep four times as many.
        if (totalPop + popNullDelta < COMPANY_SIZE * 5) continue;
        // The most advanced company it can raise now, down to foot soldiers: the building (or its cost), the goods,
        // and coin for any arms it can neither find nor forge.
        const underwater = burg.settlementType === "UNDERSEA";
        let spec: CompanySpec | null = null;
        let coin = 0;
        for (const c of eligibleCompanies({ urbanTier: burg.urbanTier, known: kb.units, hasSchool: (bInfra.get("SCHOOL") || 0) > 0 })) {
          const r = RECIPES[c.building as keyof typeof RECIPES];
          if (!(bInfra.get(c.building) || 0) && (!r || !canAfford(inventory, r, 1, underwater))) continue;
          const cost = raiseCost(c, inventory, burg.wealth || 0);
          if (!cost) continue;
          spec = c;
          coin = cost.coin;
          break;
        }
        if (!spec) continue;
        let buildDays = 0;
        if (!(bInfra.get(spec.building) || 0)) {
          const r = RECIPES[spec.building as keyof typeof RECIPES];
          pay(inventory, r, 1, underwater);
          addInfra(spec.building, 1);
          buildDays = Math.ceil(r.work / 4);
        }
        if (coin > 0) burg.wealth = Math.max(0, (burg.wealth || 0) - coin);
        for (const g of spec.goods) {
          let left = g.amount;
          for (const k of g.keys.slice().sort((a, b) => (inventory[b] || 0) - (inventory[a] || 0) || a.localeCompare(b))) {
            const use = Math.min(left, Math.max(0, inventory[k] || 0));
            inventory[k] = (inventory[k] || 0) - use;
            left -= use;
            if (left <= 0) break;
          }
        }
        popNullDelta -= COMPANY_SIZE;
        cohortRetireReqs.push({ burgId: burg.burgId, people: COMPANY_SIZE, reason: "soldier" });
        workforceDirtyBurgs.add(burg.burgId);
        armyDeltas.push({ kind: "armyOrder.update", orderId: o.id, status: "TRAINING", daysLeft: spec.trainDays + buildDays, unitKind: spec.kind });
      } else if (o.status === "TRAINING") {
        const left = o.daysLeft - 1;
        if (left > 0) {
          armyDeltas.push({ kind: "armyOrder.update", orderId: o.id, status: "TRAINING", daysLeft: left });
          continue;
        }
        const spec = COMPANY_BY_KIND.get((o.unitKind || "infantry") as CompanyKind) || COMPANY_BY_KIND.get("infantry")!;
        armyDeltas.push({ kind: "armyOrder.update", orderId: o.id, status: "DONE", daysLeft: 0 });
        armyDeltas.push({ kind: "factionUnit.create", factionId: o.factionId, unitType: spec.unitType, count: o.people, cellId: burg.cellId });
        events.push({
          tick,
          type: "COMPANY_RAISED",
          tier: "MINOR",
          burgId: burg.burgId,
          message: `A company of ${o.people} ${spec.kind === "infantry" ? "foot soldiers" : spec.unitType} finished training in ${burg.name} and joined its faction's regiments.`,
        });
      }
    }
    // The garrison keeps the best arms its faction knows and the town holds the material for (knowledge/arms.ts).
    keepArms(kb.armsTier, inventory, soldierCount(military));
    const garrisonAfter = JSON.stringify(military);

    wealthWhenProcessed.set(burg.burgId, burg.wealth || 0);
    const prePayWealth = Math.max(
      0,
      Math.round((burg.wealth || 0) + foodFlowRes.wealthDelta - gd.wealthUsed + civic.marketWealth)
    );
    const payDue = Math.round(gd.pay);
    const payCharged = prePayWealth > 25 ? Math.min(payDue, prePayWealth - 25) : 0;
    const rawNewWealth = Math.max(0, prePayWealth - payCharged);
    const upgradeRes = evaluateUrbanTierUpgrade({
      burg,
      newWealth: rawNewWealth,
      tick,
      activeProjectsSet,
      inventory,
      newActiveProjects,
      events,
      // Tiers now come from buildings; this only settles the town's architecture.
      startProjects: false,
    });

    foodWhenProcessed.set(burg.burgId, burg.food || 0);
    const capped = applyGranaryAndCirculationCaps(
      (burg.food || 0) + foodFlowRes.foodDelta,
      upgradeRes.newWealth,
      econPop({ popNull: burg.origPopNull, popAttuned: burg.popAttuned }),
      civic.granaryDays,
      floodedCellSet.has(burg.cellId)
    );
    let newFood = capped.newFood;
    const newWealth = capped.newWealth;
    const newHealth = Math.floor(Math.min(100, Math.max(0, (burg.health || 100) + maintRes.healthDelta)));
    // A church's charity keeps part of the beggars from crime and despair; faith and theatre calm the town.
    const beggarRes = beggarPressure(housing.beggarShare * (1 - civic.charity));
    const newUnrest = Math.floor(Math.min(100, Math.max(0, (burg.unrest || 0) + maintRes.unrestDelta + beggarRes.unrestDelta + civic.unrestDelta)));
    const newCrime = Math.floor(Math.min(100, Math.max(0, (burg.crimeRate || 0) + remedyRes.crimeDelta + beggarRes.crimeDelta)));

    const crisisRes = evaluateCivicAndCrisisEvents({
      burg,
      tick,
      chaosIntensity,
      foodDelta: foodFlowRes.foodDelta,
      newFood,
      newHealth,
      newUnrest,
      starvationDeaths: starveRes.starvationDeaths,
      banditDefectors: starveRes.banditDefectors,
      receivedTribute: foodFlowRes.receivedTribute,
      popNullDelta,
      departedLeft,
      workingOutlaws,
      outlawManpowerDeltas,
      events,
      tags,
      random,
    });
    newFood = crisisRes.newFood;
    popNullDelta = crisisRes.popNullDelta;
    departedLeft = crisisRes.departedLeft;
    if (crisisRes.migrants > 0) emigrants.push({ fromBurgId: burg.burgId, people: crisisRes.migrants });

    const popRes = stepBurgPopulationLedger({
      burg,
      ledger,
      totalPop,
      newFood,
      newHealth,
      newUnrest,
      starvationDeaths: starveRes.starvationDeaths,
      livingOnScraps: foodFlowRes.subsistence > 0,
      neededTrade: labour.neededTrade,
      popNullDelta,
      popAttunedDelta,
      departedDead,
      departedLeft,
      cohortGrowthOps,
      cohortRetireReqs,
      emptiedFamineBurgs,
      emptiedRuinedBurgs,
      workforceDirtyBurgs,
      random,
    });

    for (const key in inventory) {
      if ((inventory[key] || 0) > 100000) inventory[key] = 100000;
    }

    burgUpdates.push({
      ...(garrisonAfter !== garrisonBefore || JSON.stringify(parseMilitary(burg.militaryForces)) !== garrisonAfter
        ? { militaryForces: garrisonAfter }
        : {}),
      burgId: burg.burgId,
      food: newFood,
      wealth: newWealth,
      health: newHealth,
      unrest: newUnrest,
      crimeRate: newCrime,
      urbanTier: burg.urbanTier,
      architectureType: upgradeRes.archType,
      popNull: popRes.newPopNull,
      popAttuned: popRes.newPopAttuned,
      popGrowthPool: popRes.growthPool,
      popDeparturePool: popRes.departurePool,
      demographics: popRes.demographics,
      ...(burg.occupationTouched
        ? {
            occupierFactionId: burg.occupierFactionId,
            occupationTicks: burg.occupationTicks,
            resistanceStrength: burg.resistanceStrength,
          }
        : {}),
      includeOccupation: burg.occupationTouched,
      ...(burg.nameChangedToRuin ? { name: burg.name } : {}),
      clearWorkforce: workforceDirtyBurgs.has(burg.burgId),
    });

    stockpileUpdates.push({
      burgId: burg.burgId,
      inventory,
    });
  }

  const deltas: Delta[] = [];

  if (shouldAdvanceAll) {
    deltas.push({ kind: "activeProject.advanceAll" });
  }
  for (const proj of newActiveProjects) {
    deltas.push({
      kind: "activeProject.create",
      burgId: proj.burgId,
      projectType: proj.projectType,
      targetTier: proj.targetTier,
      ticksRemaining: proj.ticksRemaining,
    });
  }

  for (const cid of Array.from(cellFactionSets.keys()).sort((a, b) => a - b)) {
    deltas.push({ kind: "cell.setFaction", cellId: cid, factionId: cellFactionSets.get(cid) ?? null });
  }

  for (const u of burgUpdates) {
    const drawnLater = (foodWhenProcessed.get(u.burgId) ?? 0) - (burgById.get(u.burgId)?.food ?? 0);
    if (drawnLater > 0) u.food = Math.max(0, u.food - drawnLater);
    const earnedLater = (burgById.get(u.burgId)?.wealth ?? 0) - (wealthWhenProcessed.get(u.burgId) ?? 0);
    if (earnedLater > 0) u.wealth = Math.max(0, u.wealth + earnedLater);
  }

  const settled = settleMigrants(emigrants, burgUpdates, burgById);
  for (const e of settled.events) events.push({ ...e, tick });

  // Farms no town could crew from its own people: their officials (or faction) pay a worker of a nearby town of
  // the same faction to come (labour.ts). The worker leaves its town and joins the farm's town tomorrow, where it
  // takes up the farm (new arrivals take the trade their town needs, populationLedger.ts).
  const recruits = planRecruits(recruitOffers, recruitDonors, new Map(Object.entries(snap.factionTreasury || {}).map(([k, v]) => [Number(k), Number(v) || 0])));
  if (recruits.length > 0) {
    const updateById = new Map(burgUpdates.map((u) => [u.burgId, u]));
    const factionPaid = new Map<number, number>();
    for (const r of recruits) {
      const from = updateById.get(r.fromBurgId);
      const to = updateById.get(r.toBurgId);
      if (!from || !to) continue;
      const pop = (from.popNull || 0) + (from.popAttuned || 0);
      if (pop <= r.people) continue;
      const nullTake = Math.round((r.people * (from.popNull || 0)) / pop);
      from.popNull = Math.max(0, (from.popNull || 0) - nullTake);
      from.popAttuned = Math.max(0, (from.popAttuned || 0) - (r.people - nullTake));
      // The worker moves as a citizen: it joins its new town's headcount when it arrives (entities/citizens.ts).
      cohortRetireReqs.push({ burgId: r.fromBurgId, people: r.people, reason: "recruit", toBurgId: r.toBurgId, trade: r.trade });
      if (r.paidByFaction) {
        const f = burgById.get(r.toBurgId)?.factionId || 0;
        factionPaid.set(f, (factionPaid.get(f) || 0) + r.bounty);
      } else {
        to.wealth = Math.max(0, (to.wealth || 0) - r.bounty);
      }
      events.push({
        tick,
        type: "FARM_HANDS_RECRUITED",
        tier: "MINOR",
        burgId: r.toBurgId,
        message: `${burgById.get(r.toBurgId)?.name ?? "A town"} ${r.paidByFaction ? "and its faction" : ""} paid ${r.bounty} coin to bring a crew of ${r.people} from ${burgById.get(r.fromBurgId)?.name ?? "a neighbouring town"} to work its empty farm as ${r.trade.toLowerCase()}s.`.replace("  ", " "),
      });
    }
    for (const [fid, paid] of [...factionPaid].sort((a, b) => a[0] - b[0])) {
      if (fid > 0 && paid > 0) deltas.push({ kind: "faction.update", factionId: fid, treasuryDelta: -paid });
    }
  }

  // Soldiers who stood down or deserted become people again (macro/military/army.ts): most go home to the nearest
  // town of their faction, some flee to another people's nearest town, some turn bandit. Only death removes them.
  {
    const updateById = new Map(burgUpdates.map((u) => [u.burgId, u]));
    const living = burgUpdates.filter((u) => (u.popNull || 0) + (u.popAttuned || 0) > 0 && !(burgById.get(u.burgId)?.name || "").startsWith("[Ruin]"));
    const nearest = (o: { x?: number | undefined; y?: number | undefined }, pred: (b: WorkingBurg) => boolean): number | null => {
      let best: number | null = null;
      let bestD = Number.POSITIVE_INFINITY;
      for (const u of living) {
        const b = burgById.get(u.burgId);
        if (!b || !pred(b)) continue;
        const d = o.x !== undefined && o.y !== undefined && b.x !== undefined && b.y !== undefined ? (b.x - o.x) ** 2 + (b.y - o.y) ** 2 : 1e18 + b.burgId;
        if (d < bestD) { bestD = d; best = b.burgId; }
      }
      return best;
    };
    for (const o of (snap.armyOrders || []).filter((x) => x.orderKind === "DISBAND")) {
      const split = splitDisband(o.people, random);
      const home = nearest(o, (b) => (b.occupierFactionId || b.factionId) === o.factionId);
      const abroad = nearest(o, (b) => (b.occupierFactionId || b.factionId) !== o.factionId);
      let toHome = split.home;
      const bandits = pickShuffledOutlawAndSiphon(workingOutlaws, outlawManpowerDeltas, split.bandit, random);
      toHome += split.bandit - bandits;
      if (abroad !== null) updateById.get(abroad)!.popGrowthPool = (updateById.get(abroad)!.popGrowthPool || 0) + split.abroad;
      else toHome += split.abroad;
      const target = home ?? abroad;
      if (target !== null) updateById.get(target)!.popGrowthPool = (updateById.get(target)!.popGrowthPool || 0) + toHome;
      armyDeltas.push({ kind: "armyOrder.update", orderId: o.id, status: "DONE", daysLeft: 0 });
      if (o.people >= 96 && target !== null) {
        events.push({
          tick,
          type: "SOLDIERS_HOME",
          tier: "MINOR",
          burgId: target,
          message: `${o.people} soldiers left the colours: ${toHome} went home to ${burgById.get(target)?.name ?? "their towns"}, ${abroad !== null ? split.abroad : 0} sought a new life abroad and ${bandits} took to the roads as bandits.`,
        });
      }
    }
  }
  deltas.push(...armyDeltas);

  for (const u of burgUpdates) {
    deltas.push({
      kind: "burg.set",
      burgId: u.burgId,
      fields: {
        food: u.food,
        wealth: u.wealth,
        health: u.health,
        unrest: u.unrest,
        crime_rate: u.crimeRate,
        urban_tier: u.urbanTier,
        architecture_type: u.architectureType,
        ...(u.militaryForces !== undefined ? { military_forces: u.militaryForces } : {}),
        pop_null: u.popNull,
        pop_attuned: u.popAttuned,
        pop_growth_pool: u.popGrowthPool,
        pop_departure_pool: u.popDeparturePool,
        demographics: u.demographics,
        ...(u.includeOccupation
          ? {
              occupier_faction_id: u.occupierFactionId ?? null,
              occupation_ticks: u.occupationTicks ?? 0,
              resistance_strength: u.resistanceStrength ?? 0,
            }
          : {}),
        ...(u.name !== undefined ? { name: u.name } : {}),
        ...(u.clearWorkforce ? { clear_workforce: true } : {}),
      },
    });
  }

  for (const s of stockpileUpdates) {
    deltas.push({ kind: "burgStockpile.setInventory", burgId: s.burgId, inventory: s.inventory });
  }

  for (const oId of Array.from(outlawManpowerDeltas.keys()).sort((a, b) => a - b)) {
    const mpDelta = outlawManpowerDeltas.get(oId) || 0;
    if (mpDelta > 0) {
      deltas.push({ kind: "outlawFaction.adjust", outlawId: oId, manpowerDelta: mpDelta });
    }
  }

  if (projectProgress.length > 0) {
    projectProgress.sort((a, b) => a.id - b.id);
    deltas.push({ kind: "buildProject.progress", ids: projectProgress.map((p) => p.id), workRemaining: projectProgress.map((p) => p.workRemaining) });
  }
  for (const p of newProjects) deltas.push({ kind: "buildProject.create", burgId: p.burgId, building: p.building, count: p.count, work: p.work, tick });

  const infraList = Array.from(infraBuilds.values()).sort(
    (a, b) => a.burgId - b.burgId || a.type.localeCompare(b.type)
  );
  for (const item of infraList) {
    deltas.push({
      kind: "infrastructure.adjust",
      burgId: item.burgId,
      cellId: item.cellId,
      infraType: item.type,
      levelDelta: item.inc,
      upsert: true,
    });
  }

  const touchedCells = Array.from(
    new Set([...ecoMaxReductions.keys(), ...cellEcoDeltas.keys(), ...plantDrain.keys(), ...preyDrain.keys()])
  ).sort((a, b) => a - b);
  const round3 = (v: number) => Math.round(v * 1000) / 1000;
  for (const cid of touchedCells) {
    const dec = ecoMaxReductions.get(cid) || 0;
    const dmg = cellEcoDeltas.get(cid) || 0;
    const pl = round3(plantDrain.get(cid) || 0);
    const pr = round3(preyDrain.get(cid) || 0);
    if (dec > 0 || dmg > 0 || pl > 0 || pr > 0) {
      deltas.push({
        kind: "cell.adjust",
        cellId: cid,
        ...(dec > 0 ? { ecoMax: -dec } : {}),
        ...(dmg > 0 ? { ecoHealth: -dmg } : {}),
        ...(pl > 0 ? { ecoPlants: -pl } : {}),
        ...(pr > 0 ? { ecoPrey: -pr } : {}),
      });
    }
  }

  for (const t of tags) {
    deltas.push({
      kind: "citizen.tagBurg",
      burgId: t.burgId,
      tags: t.tags,
      temper: t.temper,
      motivation: t.motivation,
      professionFilter: t.professionFilter,
      limit: t.limit,
      randomSeed: t.randomSeed,
    });
  }

  for (const e of events) {
    deltas.push({
      kind: "event.log",
      tick: e.tick,
      type: e.type,
      message: e.message,
      tier: e.tier,
      loreDate,
      ...(e.burgId !== undefined && e.burgId > 0 ? { burgId: e.burgId } : {}),
      ...(e.cellId !== undefined && e.cellId > 0 ? { cellId: e.cellId } : {}),
    });
  }

  const ecoCollapseCells = Array.from(cellEcoDeltas.entries()).sort((a, b) => a[0] - b[0]);
  for (const [cid, dmg] of ecoCollapseCells) {
    const curHealth = cellEcoHealthByCell.get(cid) ?? 100;
    const nextHealth = Math.max(0, curHealth - dmg);
    // Report the collapse once, when the cell first falls below 30, not on every tick it stays there.
    if (nextHealth < 30 && curHealth >= 30) {
      deltas.push({
        kind: "event.log",
        tick,
        type: "ECOLOGICAL_COLLAPSE",
        message: `⚠️ ECOLOGICAL COLLAPSE: Cell ${cid} suffering from severe deforestation and resource depletion (Eco-Health ${nextHealth})! Flora and wildlife populations decimated.`,
        tier: "MAJOR",
        loreDate,
        cellId: cid,
      });
    }
  }

  return {
    deltas,
    cohortGrowthOps,
    cohortRetireReqs,
    cohortRetrainReqs: cohortRetrainReqs.filter((r) => r.people > 0 && r.from !== r.to),
    emptiedFamineBurgs,
    emptiedRuinedBurgs,
  };
}
