import { DEFAULT_SPECIES } from "../../src/engine/canon/species.js";
import type { WorldState } from "../../src/engine/core/reduce.js";
import {
  SPATIAL_BUCKET_SIZE,
  type InMemoryBurg,
  type InMemoryCitizen,
  type InMemoryDiplomacy,
  type InMemoryFaction,
} from "../../src/engine/macro/inMemoryDay/types.js";

/**
 * Fluent in-memory `WorldState` builder for fast, DB-free unit and property tests.
 */
export class TestWorld {
  private cells: Array<{ id: number; x: number; y: number; elevation: number; biome: number; baseTemp: number; factionId: number }> = [];
  private burgs: InMemoryBurg[] = [];
  private citizens: InMemoryCitizen[] = [];
  private factions: InMemoryFaction[] = [];
  private diplomacy: InMemoryDiplomacy[] = [];
  private cellTags = new Map<number, Set<string>>();
  private tick = 1;

  withTick(tick: number): this {
    this.tick = tick;
    return this;
  }

  withCell(id: number, opts: Partial<{ x: number; y: number; elevation: number; biome: number; baseTemp: number; factionId: number }> = {}): this {
    this.cells.push({
      id,
      x: opts.x ?? (id % 50) * 50,
      y: opts.y ?? Math.floor(id / 50) * 50,
      elevation: opts.elevation ?? 25,
      biome: opts.biome ?? 4,
      baseTemp: opts.baseTemp ?? 15,
      factionId: opts.factionId ?? 1,
    });
    return this;
  }

  withBurg(burgId: number, cellId: number, opts: Partial<InMemoryBurg> = {}): this {
    this.burgs.push({
      burgId,
      name: opts.name ?? `TestBurg-${burgId}`,
      cellId,
      parentBurgId: opts.parentBurgId ?? null,
      upstreamBurgId: opts.upstreamBurgId ?? null,
      settlementType: opts.settlementType ?? "Town",
      isCapital: opts.isCapital ?? false,
      port: opts.port ?? false,
      citadel: opts.citadel ?? false,
      walls: opts.walls ?? false,
      plaza: opts.plaza ?? false,
      temple: opts.temple ?? false,
      shanty: opts.shanty ?? false,
      occupierFactionId: opts.occupierFactionId ?? null,
      occupationTicks: opts.occupationTicks ?? 0,
      resistanceStrength: opts.resistanceStrength ?? 0,
      food: opts.food ?? 500,
      wealth: opts.wealth ?? 500,
      health: opts.health ?? 80,
      unrest: opts.unrest ?? 10,
      crimeRate: opts.crimeRate ?? 5,
      rawMaterials: opts.rawMaterials ?? 200,
      refinedGoods: opts.refinedGoods ?? 100,
      urbanTier: opts.urbanTier ?? 1,
      biome: opts.biome ?? 4,
      architectureType: opts.architectureType ?? "Stone",
      popNull: opts.popNull ?? 60,
      popAttuned: opts.popAttuned ?? 60,
      recordUnit: opts.recordUnit ?? 12,
      popGrowthPool: opts.popGrowthPool ?? 0,
      popDeparturePool: opts.popDeparturePool ?? 0,
      speciesDemographics: opts.speciesDemographics ?? "{}",
      demographics: opts.demographics ?? "{}",
      militaryForces: opts.militaryForces ?? {},
      resourceProfile: opts.resourceProfile ?? {},
      production: opts.production ?? {},
      workforce: opts.workforce ?? null,
    });
    return this;
  }

  withCitizen(citizenId: number, settlementId: number, homeCellId: number, opts: Partial<InMemoryCitizen> = {}): this {
    this.citizens.push({
      citizenId,
      settlementId,
      homeCellId,
      name: opts.name ?? `Citizen-${citizenId}`,
      profession: opts.profession ?? "Laborer",
      species: opts.species ?? DEFAULT_SPECIES,
      sparkTier: opts.sparkTier ?? "NONE",
      isNull: opts.isNull ?? true,
      lifeStage: opts.lifeStage ?? "ADULT",
      age: opts.age ?? 26,
      temper: opts.temper ?? "STOIC",
      instinct: opts.instinct ?? "WARY",
      motivation: opts.motivation ?? "Earn a living",
      allegianceStatus: opts.allegianceStatus ?? "CIVILIAN",
      unitSize: opts.unitSize ?? 1,
      traits: opts.traits ?? [],
      causeOfDeath: opts.causeOfDeath ?? null,
    });
    return this;
  }

  withCellTag(cellId: number, tag: string): this {
    let set = this.cellTags.get(cellId);
    if (!set) {
      set = new Set();
      this.cellTags.set(cellId, set);
    }
    set.add(tag);
    return this;
  }

  withFaction(id: number, name: string, opts: Partial<InMemoryFaction> = {}): this {
    this.factions.push({
      id,
      name,
      cultureId: opts.cultureId ?? 1,
      treasury: opts.treasury ?? 1000,
      fiscalEconomy: opts.fiscalEconomy ?? {},
      traitAggression: opts.traitAggression,
      traitEconomy: opts.traitEconomy,
      traitMagic: opts.traitMagic,
      extra: opts.extra,
    });
    return this;
  }

  withDiplomacy(factionAId: number, factionBId: number, status: string, tension: number): this {
    this.diplomacy.push({ factionAId, factionBId, status, tension });
    return this;
  }

  build(): WorldState {
    if (this.cells.length === 0) this.withCell(1);
    const n = this.cells.length;
    const cellIds = this.cells.map((c) => c.id);
    const cellIndexById = new Map<number, number>();
    const cellCenterX = new Float64Array(n);
    const cellCenterY = new Float64Array(n);
    const cellElevation = new Int16Array(n);
    const cellBiome = new Int16Array(n);
    const cellBaseTemp = new Float32Array(n);
    const cellRiverId = new Int32Array(n);
    const cellFlux = new Int32Array(n);
    const cellMarketId = new Int32Array(n);
    const ecoHealth = new Float32Array(n);
    const ecoMax = new Float32Array(n);
    const ecoPlants = new Float32Array(n);
    const ecoPrey = new Float32Array(n);
    const ecoPredators = new Float32Array(n);
    const ecoApex = new Float32Array(n);
    const ecoBlight = new Float32Array(n);
    const currentTemp = new Float32Array(n);
    const factionId = new Int32Array(n);
    const cultureId = new Int32Array(n);
    const religionId = new Int32Array(n);
    const spatialBuckets = new Map<string, number[]>();

    for (let i = 0; i < n; i++) {
      const c = this.cells[i]!;
      cellIndexById.set(c.id, i);
      cellCenterX[i] = c.x;
      cellCenterY[i] = c.y;
      cellElevation[i] = c.elevation;
      cellBiome[i] = c.biome;
      cellBaseTemp[i] = c.baseTemp;
      ecoHealth[i] = 100;
      ecoMax[i] = 100;
      ecoPlants[i] = 50;
      ecoPrey[i] = 20;
      ecoPredators[i] = 5;
      ecoApex[i] = 1;
      ecoBlight[i] = 0;
      currentTemp[i] = c.baseTemp;
      factionId[i] = c.factionId;
      const bKey = `${Math.floor(c.x / SPATIAL_BUCKET_SIZE)}:${Math.floor(c.y / SPATIAL_BUCKET_SIZE)}`;
      const bucket = spatialBuckets.get(bKey);
      if (bucket) bucket.push(c.id);
      else spatialBuckets.set(bKey, [c.id]);
    }

    const burgsMap = new Map<number, InMemoryBurg>();
    for (const b of this.burgs) burgsMap.set(b.burgId, b);

    const citizensMap = new Map<number, InMemoryCitizen>();
    let maxCid = 0;
    for (const c of this.citizens) {
      citizensMap.set(c.citizenId, c);
      if (c.citizenId > maxCid) maxCid = c.citizenId;
    }

    return {
      static: {
        bounds: { minX: 0, maxX: 6125, minY: 0, maxY: 2496 },
        cellIds,
        cellIndexById,
        cellCenterX,
        cellCenterY,
        cellElevation,
        cellBiome,
        cellBaseTemp,
        cellRiverId,
        cellFlux,
        cellMarketId,
        spatialBuckets,
        rivers: new Map(),
        goods: [],
        chaosFlowAnchors: [],
        factionBorders: [],
        cultures: [],
        religions: [],
        tradeDeals: [],
        tradeRoutes: [],
        routeGraphCellIds: new Set(cellIds),
      },
      mutable: {
        calendar: {
          id: 1,
          tick: this.tick,
          year: 1,
          month: 1,
          monthName: "Firstseed",
          dayOfMonth: 1,
          dayOfYear: 1,
          season: "Early Spring",
          moonPhase: "New",
          activeFlow: "",
          dragonDomain: "",
          isShadowWeek: false,
        },
        ecoHealth,
        ecoMax,
        ecoPlants,
        ecoPrey,
        ecoPredators,
        ecoApex,
        ecoBlight,
        currentTemp,
        factionId,
        cultureId,
        religionId,
        burgs: burgsMap,
        stockpiles: new Map(),
        infrastructure: new Map(),
        activeProjects: [],
        nextProjectId: 1,
        weatherFronts: new Map(),
        nextFrontId: 1,
        chaosZones: new Map(),
        nextChaosZoneId: 1,
        chaosFlows: new Map(),
        factions: new Map(this.factions.map((f) => [f.id, f])),
        factionUnits: new Map(),
        diplomacy: new Map(this.diplomacy.map((d) => [`${d.factionAId}:${d.factionBId}`, d])),
        paragons: new Map(),
        outlaws: new Map(),
        lairs: new Map(),
        nextLairId: 1,
        grindCanyons: new Map(),
        nextCanyonId: 1,
        ghostwindDrops: new Map(),
        nextDropId: 1,
        markets: new Map(),
        commodityPrices: new Map(),
        agents: new Map(),
        nextAgentId: 1,
        groves: new Map(),
        ancientWards: new Map(),
        tradeShipments: new Map(),
        nextShipmentId: 1,
        citizens: citizensMap,
        nextCitizenId: maxCid + 1,
        cohorts: new Map(),
        cohortCrewCounts: [],
        cellTags: new Map(this.cellTags),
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
        cultureCellCounts: new Map(),
        religionCellCounts: new Map(),
      },
    };
  }
}
