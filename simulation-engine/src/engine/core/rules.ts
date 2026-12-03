/**
 * Standardized Simulation Rules & Kernel Tick Pipeline (Phase 5 & Stage 1).
 * Every simulation rule is a pure function `(state: WorldState, rng: SeededRng) => Delta[]`.
 */

import type { Db, Delta } from "../deltas/types.js";
import { FAMINE_FOOD_THRESHOLD } from "../facts/facts.js";
import { formatExpiryMarker, visibleTags } from "../facts/tagRegistry.js";
import { stepCultistRecruitment, stepCultists } from "../macro/cultist/step.js";
import { stepEcology } from "../macro/ecology/step.js";
import {
  projectCultistRecruitSnapshot,
  projectCultistsSnapshot,
  projectEcologySnapshot,
  projectMandateCandidates,
  projectMandateWarbandsSnapshot,
  projectMarketSnapshot,
  projectTagCollisionsSnapshot,
  projectWardenAwakeningSnapshot,
  projectWardensSnapshot,
  resolveMandateRecruitsInMemory,
} from "../macro/inMemoryDay/projectors.js";
import { stepLives, type LivesSnapshot } from "../macro/lives/step.js";
import { buildMandateRecruitDeltas, planMandateRecruits, stepMandateWarbands } from "../macro/mandate/step.js";
import { stepMarket } from "../macro/market/step.js";
import { stepTagCollisions } from "../macro/tagCollisions/step.js";
import { planWardenAwakening, stepWardenAwakening, stepWardens } from "../macro/warden/step.js";
import { flushDirtyState, loadFullWorld } from "./dbSync.js";
import { createDirtyTracker, reduce, type DirtyTracker, type WorldState } from "./reduce.js";

export type SeededRng = () => number;

export type SimRule = (state: WorldState, rng: SeededRng) => Delta[];

export interface NamedSimRule {
  id: string;
  run: SimRule;
}

/** Deterministic Mulberry32 PRNG for reproducible simulation & fuzzing. */
export function createSeededRng(seed: number): SeededRng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function loreDateOf(state: WorldState): string {
  const c = state.mutable.calendar;
  return `${c.monthName || "Firstseed"} ${c.dayOfMonth || 1}, Year ${c.year || 1}`;
}

export const ecologyRule: NamedSimRule = {
  id: "ecology",
  run: (state, rng) => {
    const cal = state.mutable.calendar;
    const snap = projectEcologySnapshot(state, cal.tick, cal.season || "Greenspan", loreDateOf(state), {
      activeDragon: cal.dragonDomain || "Tiraton",
      activeDomain: cal.activeFlow || "Mass",
      cruorbusPhase: cal.moonPhase || "The Halo",
    });
    return stepEcology(snap, { random: rng });
  },
};

export const economyRule: NamedSimRule = {
  id: "economy",
  run: (state) => {
    const tick = state.mutable.calendar.tick;
    const deltas = stepMarket(projectMarketSnapshot(state, tick)).deltas;

    // Pack 1: Grain Shortage -> Black-Market Smuggling emitter
    const smugglerBurgs = new Set<number>();
    for (const c of state.mutable.citizens.values()) {
      if (c.allegianceStatus === "DECEASED" || c.allegianceStatus === "DEPARTED") continue;
      if (
        c.traits.includes("#Smuggler") ||
        /smuggler|fence|racketeer|bandit|outlaw/i.test(c.profession)
      ) {
        smugglerBurgs.add(c.settlementId);
      }
    }

    const loreDate = loreDateOf(state);
    const burgs = Array.from(state.mutable.burgs.values()).sort((a, b) => a.burgId - b.burgId);
    for (const b of burgs) {
      const pop = (b.popNull || 0) + (b.popAttuned || 0);
      if (pop <= 0) continue;

      const rawCellTags = state.mutable.cellTags.get(b.cellId);
      const visCell = rawCellTags ? new Set(visibleTags(Array.from(rawCellTags))) : new Set<string>();

      // Shock-driven spoilage only when flood, biohazard, or warped flora is active
      if (
        b.food > 0 &&
        (visCell.has("#FloodedTerrain") || visCell.has("#Biohazardous") || visCell.has("#Warped_Flora"))
      ) {
        const shockLoss = Math.floor(b.food * 0.03);
        if (shockLoss > 0) {
          deltas.push({ kind: "burg.adjust", burgId: b.burgId, food: -shockLoss });
        }
      }
      const acuteScarcity =
        b.food < Math.max(1, pop) * 3 ||
        b.food < FAMINE_FOOD_THRESHOLD ||
        visCell.has("#Famine") ||
        visCell.has("#AgriculturalCrisis");
      if (!acuteScarcity) continue;
      if (!(b.crimeRate >= 35 || smugglerBurgs.has(b.burgId))) continue;
      if (visCell.has("#BlackMarketGrain")) continue;

      deltas.push({
        kind: "tags.add",
        target: { kind: "cell", cellId: b.cellId, zLayer: 0 },
        tags: ["#BlackMarketGrain", formatExpiryMarker("#BlackMarketGrain", tick + 14)],
      });
      deltas.push({
        kind: "event.log",
        tick,
        type: "BLACK_MARKET_GRAIN",
        message: `Acute scarcity in ${b.name} drives grain onto the black market.`,
        tier: "MAJOR",
        loreDate,
        burgId: b.burgId,
        cellId: b.cellId,
      });
    }

    return deltas;
  },
};

export const wardenRule: NamedSimRule = {
  id: "warden",
  run: (state, rng) => {
    const tick = state.mutable.calendar.tick;
    const loreDate = loreDateOf(state);
    let curWardens = 0;
    for (const a of state.mutable.agents.values()) {
      if (a.role === "Warden") curWardens++;
    }
    const triggered = planWardenAwakening(curWardens, { random: rng });
    const awakeDeltas = stepWardenAwakening(
      projectWardenAwakeningSnapshot(state, tick, loreDate, triggered, rng),
      { random: rng }
    );
    const stepDeltas = stepWardens(projectWardensSnapshot(state, tick, loreDate), { random: rng });
    return [...awakeDeltas, ...stepDeltas];
  },
};

export const cultistRule: NamedSimRule = {
  id: "cultist",
  run: (state, rng) => {
    const tick = state.mutable.calendar.tick;
    const loreDate = loreDateOf(state);
    const recSnap = projectCultistRecruitSnapshot(state, tick, loreDate, rng);
    const recDeltas = recSnap.candidates.length > 0 ? stepCultistRecruitment(recSnap, { random: rng }) : [];
    const mainDeltas = stepCultists(projectCultistsSnapshot(state, tick, loreDate, rng), { random: rng });
    return [...recDeltas, ...mainDeltas];
  },
};

export const mandateRule: NamedSimRule = {
  id: "mandate",
  run: (state, rng) => {
    const tick = state.mutable.calendar.tick;
    const loreDate = loreDateOf(state);
    const { burgs, existingWarbandBurgIds } = projectMandateCandidates(state);
    const chosen = planMandateRecruits(burgs, existingWarbandBurgIds, { random: rng });
    const recDeltas = chosen.length > 0
      ? buildMandateRecruitDeltas(tick, loreDate, resolveMandateRecruitsInMemory(state, tick, chosen, rng), { random: rng })
      : [];
    const warbandDeltas = stepMandateWarbands(projectMandateWarbandsSnapshot(state, tick, loreDate), { random: rng });
    return [...recDeltas, ...warbandDeltas];
  },
};

export const tagCollisionsRule: NamedSimRule = {
  id: "tagCollisions",
  run: (state, rng) => {
    const tick = state.mutable.calendar.tick;
    const snap = projectTagCollisionsSnapshot(state, tick, loreDateOf(state));
    return stepTagCollisions(snap, { random: rng }).deltas;
  },
};

export const livesRule: NamedSimRule = {
  id: "lives",
  run: (state, rng) => {
    const tick = state.mutable.calendar.tick;
    const loreDate = loreDateOf(state);
    const notables = [];
    for (const c of state.mutable.citizens.values()) {
      if (c.allegianceStatus === "DECEASED" || c.allegianceStatus === "DEPARTED") continue;
      notables.push({
        citizenId: c.citizenId,
        burgId: c.settlementId,
        homeCellId: c.homeCellId,
        name: c.name,
        profession: c.profession,
        species: c.species,
        isNull: c.isNull,
        sparkTier: c.sparkTier,
        unitSize: c.unitSize,
        lifeStage: c.lifeStage,
        age: c.age,
        temper: c.temper,
        status: c.allegianceStatus,
        links: [],
        legacyLinks: [],
      });
    }
    const burgNames = new Map<number, string>();
    const famineBurgs = new Set<number>();
    for (const [bid, b] of state.mutable.burgs) {
      burgNames.set(bid, b.name);
      if (b.food <= 0) famineBurgs.add(bid);
    }
    const snap: LivesSnapshot = {
      tick,
      notables,
      burgNames,
      famineBurgs,
      battleBurgs: new Set(),
      murderBurgs: new Set(),
      witchHuntBurgs: new Set(),
      stormBurgs: new Set(),
      raids: [],
      childCohorts: new Map(),
      nameBooks: new Map(),
    };
    const plan = stepLives(snap, rng);
    const deltas: Delta[] = [];
    for (const d of plan.deaths) {
      deltas.push({ kind: "citizen.status", citizenId: d.notable.citizenId, status: "DECEASED", cause: d.cause });
      deltas.push({
        kind: "event.log",
        tick,
        type: "NOTABLE_DEATH",
        message: `${d.notable.name} died: ${d.cause}`,
        tier: "MINOR",
        loreDate,
        burgId: d.notable.burgId,
        cellId: d.notable.homeCellId,
      });
    }
    return deltas;
  },
};

/** Canonical ordered macro simulation rules operating purely on `(WorldState, SeededRng) => Delta[]`. */
export const MACRO_SIM_RULES: readonly NamedSimRule[] = [
  ecologyRule,
  economyRule,
  wardenRule,
  cultistRule,
  mandateRule,
  tagCollisionsRule,
  livesRule,
];

/**
 * Executes an ordered list of pure `SimRule`s against `state`, reducing each rule's
 * emitted `Delta[]` immediately so subsequent rules observe the updated state.
 */
export function executeRules(
  state: WorldState,
  rules: readonly NamedSimRule[],
  rng: SeededRng,
  dirty?: DirtyTracker
): {
  allDeltas: Delta[];
  stepDeltas: Record<string, Delta[]>;
  counts: Record<string, number>;
} {
  const allDeltas: Delta[] = [];
  const stepDeltas: Record<string, Delta[]> = {};
  const counts: Record<string, number> = {};

  for (const rule of rules) {
    const emitted = rule.run(state, rng);
    stepDeltas[rule.id] = emitted;
    if (emitted.length > 0) {
      allDeltas.push(...emitted);
      const stepCounts = reduce(state, emitted, dirty);
      for (const [k, v] of Object.entries(stepCounts)) {
        counts[k] = (counts[k] || 0) + v;
      }
    }
  }

  return { allDeltas, stepDeltas, counts };
}

/**
 * Standard kernel master-tick runner:
 * `loadFullWorld(db) -> executeRules(state, rules, rng, dirty) -> flushDirtyState(db, state, dirty)`.
 */
export async function executeMasterTick(
  db: Db,
  rules: readonly NamedSimRule[] = MACRO_SIM_RULES,
  seed: number = 1
): Promise<{
  state: WorldState;
  dirty: DirtyTracker;
  allDeltas: Delta[];
  stepDeltas: Record<string, Delta[]>;
  counts: Record<string, number>;
}> {
  const state = await loadFullWorld(db);
  const dirty = createDirtyTracker(state);
  const rng = createSeededRng(seed);
  const { allDeltas, stepDeltas, counts } = executeRules(state, rules, rng, dirty);
  await flushDirtyState(db, state, dirty, "master_tick", state.mutable.calendar.tick);
  return { state, dirty, allDeltas, stepDeltas, counts };
}
