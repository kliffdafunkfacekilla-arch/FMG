/**
 * OSTRAKA UNIFIED TAG-COLLISION INTERACTION ENGINE
 * ================================================
 * Pure, zero-DB, zero-UI declarative tag-meeting kernel shared across:
 *   - Citizen / Ground LOD (barfights, courting, weddings, heartbreak, thefts, con jobs, deals, good deeds, kidnappings, arrests, rumors)
 *   - Regional / Meso LOD (bandit ambushes, patrol sweeps, pilgrimages, discoveries, caravan trade, hazards)
 *   - Global / Macro LOD (treaties, espionage leaks, trade embargoes, chaos surges)
 *
 * Enforces Guardrails G1–G3:
 *   G1: Ephemeral TTL via inline `@exp:<#Tag>:<untilTick>` markers + `decayTags(...)` + `visibleTags(...)`
 *   G2: State tags ≠ event emits; fail-fast startup rule linter `validateTagMeetingRules(...)` + `@cd:` pair cooldowns
 *   G3: Saliency anchor gating + per-(ruleId, cellId) cooldown + hard cap of 2 proposals / cell / tick
 */

import {
  EPHEMERAL_TAGS,
  STATE_TAGS,
  formatCooldownMarker,
  formatExpiryMarker,
  isInternalTagMarker,
  isRegisteredTag,
  parsePairCooldowns,
  parseTagExpiries,
  visibleTags,
} from "../facts/tagRegistry.js";

export {
  formatCooldownMarker,
  formatExpiryMarker,
  isInternalTagMarker,
  parsePairCooldowns,
  parseTagExpiries,
  visibleTags,
};

export type TagScale = "citizen" | "regional" | "global" | "tactical";
export type RelationKind = "friend" | "rival" | "spouse" | "parent" | "child";

export interface TagLifecycleSpec {
  kind: "ephemeral" | "durable";
  ttlTicks?: number | undefined;
  aftermathTag?: string | undefined;
}

export const TAG_LIFECYCLE: Readonly<Record<string, TagLifecycleSpec>> = {
  // Ephemeral tags (1–3 ticks TTL, optional durable aftermath conversion)
  "#Drunk": { kind: "ephemeral", ttlTicks: 1 },
  "#Brawling": { kind: "ephemeral", ttlTicks: 2, aftermathTag: "#Bruised" },
  "#Celebrating": { kind: "ephemeral", ttlTicks: 2 },
  "#FestivalActive": { kind: "ephemeral", ttlTicks: 2 },
  "#NegotiatingDeal": { kind: "ephemeral", ttlTicks: 2 },
  "#Shaken": { kind: "ephemeral", ttlTicks: 2 },
  "#BorderSkirmish": { kind: "ephemeral", ttlTicks: 2 },
  "#Pilgrimage": { kind: "ephemeral", ttlTicks: 3, aftermathTag: "#Devout" },
  "#RumorCarrier": { kind: "ephemeral", ttlTicks: 3 },
  "#Conspiring": { kind: "ephemeral", ttlTicks: 3 },
  "#InvestigatingClue": { kind: "ephemeral", ttlTicks: 3 },
  "#ChaosContagion": { kind: "ephemeral", ttlTicks: 3, aftermathTag: "#VoidTouchedMind" },

  // Durable state tags (persist until an explicit resolution rule removes them)
  "#Single": { kind: "durable" },
  "#Courting": { kind: "durable" },
  "#Married": { kind: "durable" },
  "#Widowed": { kind: "durable" },
  "#Heartbroken": { kind: "durable" },
  "#InDebt": { kind: "durable" },
  "#Prosperous": { kind: "durable" },
  "#StolenGoods": { kind: "durable" },
  "#Robbed": { kind: "durable" },
  "#Conned": { kind: "durable" },
  "#Wanted": { kind: "durable" },
  "#InCustody": { kind: "durable" },
  "#Kidnapped": { kind: "durable" },
  "#Bruised": { kind: "durable" },
  "#Devout": { kind: "durable" },
  "#TradePartner": { kind: "durable" },
  "#SwornRival": { kind: "durable" },
  "#GoodSamaritan": { kind: "durable" },
  "#MurderWitness": { kind: "durable" },
  "#TreatyBound": { kind: "durable" },
  "#PeaceTalks": { kind: "durable" },
  "#AtWar": { kind: "durable" },
  "#SpyRing": { kind: "durable" },
  "#EspionageCompromised": { kind: "durable" },
  "#TradeEmbargo": { kind: "durable" },
  "#BanditPlagued": { kind: "durable" },
  "#RuinDiscovered": { kind: "durable" },
};

const DURABLE_STATE_SET = new Set<string>(STATE_TAGS);
const EPHEMERAL_STATE_SET = new Set<string>(EPHEMERAL_TAGS);

/** Mutually exclusive state families enforced by the G2 startup linter. */
const EXCLUSIVE_STATE_FAMILIES: readonly ReadonlySet<string>[] = [
  new Set(["#Single", "#Courting", "#Married", "#Widowed"]),
  new Set(["#Wanted", "#InCustody"]),
  new Set(["#PeaceTalks", "#TreatyBound", "#AtWar"]),
];

export const MAX_PROPOSALS_PER_CELL_PER_TICK = 2;

const SALIENT_ENV_TAGS = new Set<string>([
  "#TheBleed",
  "#ChaosSurge",
  "#ShadowWeek",
  "#ChaosContagion",
  "#AtWar",
  "#MartialLaw",
  "#UndergroundUnrest",
  "#TradeBlockade",
  "#TradeEmbargo",
  "#BorderSkirmish",
  "#BlackMarketGrain",
  "#Famine",
  "#ChaosDesecrated",
  "#BreachedVault",
]);

export interface TagDecayResult {
  remove: string[];
  add: string[];
  expiredTags: string[];
  aftermathAdded: string[];
}

/**
 * Expands tags to be added with inline `@exp:<tag>:<tick + ttl>` markers when ephemeral.
 */
export function withTagLifecycle(tagsToAdd: readonly string[], currentTick: number): string[] {
  const out: string[] = [];
  for (const tag of tagsToAdd) {
    if (!tag || isInternalTagMarker(tag)) continue;
    out.push(tag);
    const spec = TAG_LIFECYCLE[tag];
    if (spec?.kind === "ephemeral" && spec.ttlTicks && spec.ttlTicks > 0) {
      out.push(formatExpiryMarker(tag, currentTick + spec.ttlTicks));
    }
  }
  return out;
}

/**
 * Pure G1 decay pass: expires `@exp:` tags and `@cd:` cooldowns at or past `currentTick`,
 * stamps bounded TTL on any unmarked ephemeral tags, and emits aftermath conversions.
 */
export function decayTags(rawTags: Iterable<string>, currentTick: number): TagDecayResult {
  const rawArr = Array.from(rawTags);
  const visSet = new Set(visibleTags(rawArr));
  const expiries = parseTagExpiries(rawArr);
  const removeSet = new Set<string>();
  const addList: string[] = [];
  const expiredTags: string[] = [];
  const aftermathAdded: string[] = [];

  for (const entry of rawArr) {
    if (entry.startsWith("@cd:")) {
      const lastColon = entry.lastIndexOf(":");
      const until = Number(entry.slice(lastColon + 1));
      if (!Number.isFinite(until) || currentTick >= until) {
        removeSet.add(entry);
      }
      continue;
    }
    if (entry.startsWith("@exp:")) {
      const lastColon = entry.lastIndexOf(":");
      const tag = lastColon > 5 ? entry.slice(5, lastColon) : "";
      const until = Number(entry.slice(lastColon + 1));
      if (!tag || !visSet.has(tag)) {
        // Orphaned expiry marker whose tag was already removed
        removeSet.add(entry);
        continue;
      }
      if (!Number.isFinite(until) || currentTick >= until) {
        removeSet.add(entry);
        removeSet.add(tag);
        if (!expiredTags.includes(tag)) {
          expiredTags.push(tag);
          const spec = TAG_LIFECYCLE[tag];
          if (spec?.aftermathTag && !visSet.has(spec.aftermathTag)) {
            aftermathAdded.push(spec.aftermathTag);
            for (const m of withTagLifecycle([spec.aftermathTag], currentTick)) {
              if (!addList.includes(m)) addList.push(m);
            }
          }
        }
      }
    }
  }

  // Ensure any unmarked ephemeral tag receives an inline TTL marker so nothing lingers forever
  for (const tag of visSet) {
    if (removeSet.has(tag)) continue;
    const spec = TAG_LIFECYCLE[tag];
    if (spec?.kind === "ephemeral" && spec.ttlTicks && !expiries.has(tag)) {
      const marker = formatExpiryMarker(tag, currentTick + spec.ttlTicks);
      if (!addList.includes(marker)) addList.push(marker);
    }
  }

  return {
    remove: Array.from(removeSet),
    add: addList,
    expiredTags,
    aftermathAdded,
  };
}

/**
 * Applies `remove` then `add` (with inline `@exp:` / `@cd:` prefix refresh) onto an in-memory array.
 */
export function applyInlineTagDelta(
  currentRaw: readonly string[],
  remove: readonly string[],
  add: readonly string[]
): string[] {
  const rmSet = new Set(remove);
  const rmExpPrefixes = remove.filter((t) => t.startsWith("#")).map((t) => `@exp:${t}:`);
  let next = currentRaw.filter(
    (e) => !rmSet.has(e) && !rmExpPrefixes.some((pf) => e.startsWith(pf))
  );

  for (const t of add) {
    if (t.startsWith("@exp:") || t.startsWith("@cd:")) {
      const idx = t.lastIndexOf(":");
      if (idx > 4) {
        const pref = t.slice(0, idx + 1);
        next = next.filter((e) => !e.startsWith(pref));
      }
    }
    if (!next.includes(t)) next.push(t);
  }
  return next;
}

export function countDurableStateTags(rawTags: Iterable<string>): number {
  let count = 0;
  for (const t of visibleTags(rawTags)) {
    if (DURABLE_STATE_SET.has(t) || TAG_LIFECYCLE[t]?.kind === "durable") count++;
  }
  return count;
}

export interface TagParticipant {
  /** Stable entity key, e.g. `citizen:42`, `agent:9`, `faction:3`, `cell:30627` */
  id: string;
  kind: "citizen" | "agent" | "npc" | "faction" | "cell" | "prop";
  numericId?: number | undefined;
  name: string;
  role: string;
  /** Raw tags array including any `@exp:` / `@cd:` markers. */
  rawTags: string[];
  isParagon?: boolean | undefined;
  isNotable?: boolean | undefined;
  tieCount?: number | undefined;
  relations?: ReadonlyMap<string, RelationKind> | undefined;
  lineWontCross?: string | null | undefined;
}

export interface TagEnvironment {
  tick: number;
  loreDate: string;
  cellId: number;
  burgId?: number | null | undefined;
  burgName?: string | undefined;
  /** Raw cell tags including any `@exp:` / `@cd:` markers. */
  rawCellTags: string[];
  /** Additional derived world/economy/weather/chaos tags active on this cell. */
  worldTags?: readonly string[] | undefined;
}

export interface TagConditionSpec {
  requiresAny?: readonly string[] | undefined;
  requiresAll?: readonly string[] | undefined;
  forbidden?: readonly string[] | undefined;
}

export interface TagMeetingRule {
  id: string;
  name: string;
  scale: TagScale;
  /** True when the rule transitions durable state and MUST consume its trigger tag(s). */
  isStateTransition?: boolean | undefined;
  actorA: TagConditionSpec;
  actorB: TagConditionSpec;
  envRequiresAny?: readonly string[] | undefined;
  envForbidden?: readonly string[] | undefined;
  relationRequires?: readonly (RelationKind | "none")[] | undefined;
  relationForbidden?: readonly RelationKind[] | undefined;
  baseChance: number;
  cooldownTicks: number;
  mutations: {
    addTagsA?: readonly string[] | undefined;
    removeTagsA?: readonly string[] | undefined;
    addTagsB?: readonly string[] | undefined;
    removeTagsB?: readonly string[] | undefined;
    addCellTags?: readonly string[] | undefined;
    removeCellTags?: readonly string[] | undefined;
    linkChange?: { relation: RelationKind; trust: number } | undefined;
    burgAdjust?: {
      food?: number | undefined;
      wealth?: number | undefined;
      unrest?: number | undefined;
      crime?: number | undefined;
      health?: number | undefined;
    } | undefined;
    ttlOverrides?: Readonly<Record<string, number>> | undefined;
    breaksLineWontCross?: boolean | undefined;
  };
  event: {
    type: string;
    tier: "BACKGROUND" | "MINOR" | "MAJOR" | "CRITICAL";
    summary: (a: TagParticipant, b: TagParticipant, env: TagEnvironment) => string;
    lifeEventKind?: string | undefined;
    lifeTextA?: ((b: TagParticipant, env: TagEnvironment) => string) | undefined;
    lifeTextB?: ((a: TagParticipant, env: TagEnvironment) => string) | undefined;
  };
  proposalTemplate?: {
    question: (a: TagParticipant, b: TagParticipant, env: TagEnvironment) => string;
    stakes: (a: TagParticipant, b: TagParticipant, env: TagEnvironment) => string;
    ruleCooldownTicks?: number | undefined;
  } | undefined;
}

export interface TagMeetingCandidate {
  actorA: TagParticipant;
  actorB: TagParticipant;
  scale: TagScale;
}

export interface SalientStoryProposal {
  ruleId: string;
  cellId: number;
  burgId: number | null;
  actorRefs: string[];
  question: string;
  stakes: string;
  why: string;
  salienceAnchor: "paragon" | "notable_ties" | "line_breach" | "chaos_or_faction";
  title?: string | undefined;
  tags?: string[] | undefined;
  factionIds?: number[] | undefined;
  urgency?: "normal" | "high" | undefined;
}

export interface ResolvedTagMeeting {
  ruleId: string;
  scale: TagScale;
  actorAId: string;
  actorBId: string;
  cellId: number;
  burgId: number | null;
  addTagsA: string[];
  removeTagsA: string[];
  addTagsB: string[];
  removeTagsB: string[];
  addCellTags: string[];
  removeCellTags: string[];
  linkChange?: { actorAId: string; actorBId: string; relation: RelationKind; trust: number } | undefined;
  burgAdjust?: {
    food?: number | undefined;
    wealth?: number | undefined;
    unrest?: number | undefined;
    crime?: number | undefined;
    health?: number | undefined;
  } | undefined;
  event: {
    type: string;
    tier: "BACKGROUND" | "MINOR" | "MAJOR" | "CRITICAL";
    message: string;
  };
  lifeEvents: Array<{ participantId: string; numericId?: number | undefined; otherNumericId?: number | undefined; kind: string; text: string }>;
  proposal: SalientStoryProposal | null;
  proposalSuppressedByCap?: boolean | undefined;
}

export interface ResolveTagMeetingsOutput {
  outcomes: ResolvedTagMeeting[];
  proposals: SalientStoryProposal[];
  updatedCellRawTags: string[];
}

/**
 * G2 Startup Linter: Fail-fast validation of all declarative tag meeting rules.
 * Throws immediately if any rule has unregistered tags, invalid probabilities, missing cooldowns,
 * or transitions a durable state without consuming its required trigger tag.
 */
export function validateTagMeetingRules(rules: readonly TagMeetingRule[]): void {
  const seenIds = new Set<string>();

  const checkTagArray = (ruleId: string, field: string, arr?: readonly string[]) => {
    if (!arr) return;
    for (const t of arr) {
      if (isInternalTagMarker(t)) {
        throw new Error(`[TagRuleLinter] Rule '${ruleId}' (${field}) must not contain internal marker '${t}'`);
      }
      if (!t.startsWith("#") || !isRegisteredTag(t)) {
        throw new Error(`[TagRuleLinter] Rule '${ruleId}' (${field}) references unregistered tag '${t}'`);
      }
    }
  };

  const checkSideExclusiveConsumption = (
    ruleId: string,
    sideLabel: string,
    cond: TagConditionSpec,
    added?: readonly string[],
    removed?: readonly string[]
  ) => {
    if (!added || added.length === 0) return;
    const reqTags = [...(cond.requiresAny || []), ...(cond.requiresAll || [])];
    const rmSet = new Set(removed || []);
    for (const fam of EXCLUSIVE_STATE_FAMILIES) {
      const addedInFam = added.filter((t) => fam.has(t));
      if (addedInFam.length === 0) continue;
      for (const req of reqTags) {
        if (fam.has(req) && !addedInFam.includes(req) && !rmSet.has(req)) {
          throw new Error(
            `[TagRuleLinter] Rule '${ruleId}' (${sideLabel}) transitions state '${req}' -> '${addedInFam.join(",")}' without consuming '${req}' in removeTags${sideLabel}!`
          );
        }
      }
    }
  };

  for (const rule of rules) {
    if (!rule.id || seenIds.has(rule.id)) {
      throw new Error(`[TagRuleLinter] Duplicate or empty rule id '${rule.id}'`);
    }
    seenIds.add(rule.id);

    if (!(rule.baseChance > 0 && rule.baseChance <= 1)) {
      throw new Error(`[TagRuleLinter] Rule '${rule.id}' has invalid baseChance ${rule.baseChance}`);
    }
    if (!rule.isStateTransition && (!Number.isFinite(rule.cooldownTicks) || rule.cooldownTicks < 1)) {
      throw new Error(`[TagRuleLinter] Repeatable rule '${rule.id}' must declare cooldownTicks >= 1`);
    }

    checkTagArray(rule.id, "actorA.requiresAny", rule.actorA.requiresAny);
    checkTagArray(rule.id, "actorA.requiresAll", rule.actorA.requiresAll);
    checkTagArray(rule.id, "actorA.forbidden", rule.actorA.forbidden);
    checkTagArray(rule.id, "actorB.requiresAny", rule.actorB.requiresAny);
    checkTagArray(rule.id, "actorB.requiresAll", rule.actorB.requiresAll);
    checkTagArray(rule.id, "actorB.forbidden", rule.actorB.forbidden);
    checkTagArray(rule.id, "envRequiresAny", rule.envRequiresAny);
    checkTagArray(rule.id, "envForbidden", rule.envForbidden);
    checkTagArray(rule.id, "mutations.addTagsA", rule.mutations.addTagsA);
    checkTagArray(rule.id, "mutations.removeTagsA", rule.mutations.removeTagsA);
    checkTagArray(rule.id, "mutations.addTagsB", rule.mutations.addTagsB);
    checkTagArray(rule.id, "mutations.removeTagsB", rule.mutations.removeTagsB);
    checkTagArray(rule.id, "mutations.addCellTags", rule.mutations.addCellTags);
    checkTagArray(rule.id, "mutations.removeCellTags", rule.mutations.removeCellTags);

    checkSideExclusiveConsumption(rule.id, "A", rule.actorA, rule.mutations.addTagsA, rule.mutations.removeTagsA);
    checkSideExclusiveConsumption(rule.id, "B", rule.actorB, rule.mutations.addTagsB, rule.mutations.removeTagsB);

    if (rule.isStateTransition) {
      const totalConsumed =
        (rule.mutations.removeTagsA?.length || 0) +
        (rule.mutations.removeTagsB?.length || 0) +
        (rule.mutations.removeCellTags?.length || 0);
      if (totalConsumed === 0) {
        throw new Error(
          `[TagRuleLinter] State-transition rule '${rule.id}' declared isStateTransition=true without removing any trigger state tag!`
        );
      }
    }
  }
}

// ============================================================================
// DECLARATIVE UNIFIED TAG MEETING RULES (CITIZEN · REGIONAL · GLOBAL)
// ============================================================================

export const TAG_MEETING_RULES: readonly TagMeetingRule[] = [
  // --------------------------------------------------------------------------
  // CITIZEN / GROUND LOD
  // --------------------------------------------------------------------------
  {
    id: "CIT_WEDDING_CELEBRATION",
    name: "Wedding Celebration",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAll: ["#Courting"], forbidden: ["#Married", "#Kidnapped", "#InCustody"] },
    actorB: { requiresAll: ["#Courting"], forbidden: ["#Married", "#Kidnapped", "#InCustody"] },
    envForbidden: ["#Famine", "#AtWar"],
    relationRequires: ["friend"],
    relationForbidden: ["spouse", "rival", "parent", "child"],
    baseChance: 0.35,
    cooldownTicks: 30,
    mutations: {
      removeTagsA: ["#Courting", "#Single", "#Heartbroken"],
      addTagsA: ["#Married", "#Celebrating"],
      removeTagsB: ["#Courting", "#Single", "#Heartbroken"],
      addTagsB: ["#Married", "#Celebrating"],
      addCellTags: ["#FestivalActive"],
      linkChange: { relation: "spouse", trust: 0.9 },
      burgAdjust: { unrest: -1 },
    },
    event: {
      type: "TAG_WEDDING",
      tier: "MINOR",
      summary: (a, b, env) => `💍 ${a.name} and ${b.name} wed in ${env.burgName || `Cell #${env.cellId}`}, drawing neighbors into celebration.`,
      lifeEventKind: "married",
      lifeTextA: (b, env) => `Married ${b.name} amid celebration in ${env.burgName || "town"}.`,
      lifeTextB: (a, env) => `Married ${a.name} amid celebration in ${env.burgName || "town"}.`,
    },
  },
  {
    id: "CIT_HEARTBREAK",
    name: "Broken Courtship",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAll: ["#Courting"], forbidden: ["#Married"] },
    actorB: { requiresAny: ["#Vengeful", "#Greedy", "#Drunk", "#SwornRival"], forbidden: ["#Married"] },
    relationForbidden: ["spouse"],
    baseChance: 0.22,
    cooldownTicks: 20,
    mutations: {
      removeTagsA: ["#Courting"],
      addTagsA: ["#Heartbroken", "#Single"],
      removeTagsB: ["#Courting"],
      addTagsB: ["#Single"],
      linkChange: { relation: "rival", trust: -0.45 },
    },
    event: {
      type: "TAG_HEARTBREAK",
      tier: "MINOR",
      summary: (a, b, env) => `💔 A bitter falling-out left ${a.name} heartbroken after clashing with ${b.name} in ${env.burgName || `Cell #${env.cellId}`}.`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Suffered heartbreak after a bitter falling-out with ${b.name}.`,
      lifeTextB: (a) => `Parted on bitter terms with ${a.name}.`,
    },
  },
  {
    id: "CIT_SMUGGLER_CRACKDOWN",
    name: "Black-Market Smuggler Crackdown",
    scale: "citizen",
    isStateTransition: true,
    actorA: {
      requiresAny: ["#Watch", "#Watchman", "#Loyal"],
      forbidden: ["#Smuggler", "#InCustody"],
    },
    actorB: {
      requiresAll: ["#Smuggler"],
      forbidden: ["#InCustody"],
    },
    envRequiresAny: ["#BlackMarketGrain"],
    baseChance: 0.85,
    cooldownTicks: 8,
    mutations: {
      addTagsB: ["#Wanted"],
      ttlOverrides: { "#Wanted": 21 },
      removeCellTags: ["#BlackMarketGrain"],
      burgAdjust: { crime: -4, unrest: 3 },
    },
    event: {
      type: "TAG_SMUGGLER_CRACKDOWN",
      tier: "MAJOR",
      summary: (a, b, env) =>
        `⚖️ ${a.name} raided ${b.name}'s contraband grain ring in ${env.burgName || `Cell #${env.cellId}`}, shuttering the black market.`,
    },
  },
  {
    id: "CIT_BLACK_MARKET_GRAIN",
    name: "Black-Market Grain Trade",
    scale: "citizen",
    actorA: {
      requiresAny: ["#Smuggler", "#Opportunistic"],
      forbidden: ["#Watch", "#Watchman", "#Loyal", "#InCustody"],
    },
    actorB: {
      requiresAny: ["#Hungry", "#InDebt"],
      forbidden: ["#Watch", "#Watchman", "#Loyal"],
    },
    envRequiresAny: ["#BlackMarketGrain"],
    baseChance: 0.75,
    cooldownTicks: 6,
    mutations: {
      addTagsA: ["#Wanted"],
      ttlOverrides: { "#Wanted": 10 },
      burgAdjust: { food: 18, wealth: -8, crime: 2, unrest: -1 },
    },
    event: {
      type: "TAG_BLACK_MARKET_GRAIN",
      tier: "MAJOR",
      summary: (a, b, env) =>
        `🌾 ${a.name} slipped contraband grain to ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, easing hunger while draining town coffers.`,
    },
    proposalTemplate: {
      question: (a, b, env) =>
        `Who is backing ${a.name}'s black-market grain ring supplying ${b.name} in ${env.burgName || `Cell #${env.cellId}`}?`,
      stakes: (_a, _b, env) =>
        `If the syndicate goes unchecked, tax losses and contraband dependency will hollow out ${env.burgName || `Cell #${env.cellId}`}.`,
      ruleCooldownTicks: 14,
    },
  },
  {
    id: "CIT_COMPROMISED_WATCH",
    name: "Compromised Watch Look-Away",
    scale: "citizen",
    actorA: {
      requiresAll: ["#Compromised"],
      requiresAny: ["#Watch", "#Watchman", "#Loyal"],
      forbidden: ["#InCustody"],
    },
    actorB: {
      requiresAny: ["#Smuggler", "#Thief", "#Opportunistic"],
      forbidden: ["#Watch", "#Watchman", "#InCustody"],
    },
    baseChance: 0.85,
    cooldownTicks: 8,
    mutations: {
      burgAdjust: { crime: 3, wealth: -10 },
    },
    event: {
      type: "TAG_COMPROMISED_WATCH",
      tier: "MAJOR",
      summary: (a, b, env) =>
        `🪙 Compromised officer ${a.name} looked the other way for ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, pocketing hush coin.`,
    },
  },
  {
    id: "CIT_DESECRATION_PANIC",
    name: "Chaos Desecration Panic",
    scale: "citizen",
    actorA: {
      requiresAny: ["#Shaken", "#Devout"],
      forbidden: ["#InCustody"],
    },
    actorB: {
      forbidden: ["#Shaken", "#InCustody"],
    },
    envRequiresAny: ["#ChaosDesecrated"],
    baseChance: 0.85,
    cooldownTicks: 6,
    mutations: {
      addTagsB: ["#Shaken"],
      ttlOverrides: { "#Shaken": 7 },
      burgAdjust: { unrest: 3 },
    },
    event: {
      type: "TAG_DESECRATION_PANIC",
      tier: "MAJOR",
      summary: (a, b, env) =>
        `🕯️ Panic over the Chaos-desecrated site spread from ${a.name} to ${b.name} in ${env.burgName || `Cell #${env.cellId}`}.`,
    },
    proposalTemplate: {
      question: (a, _b, env) =>
        `Who desecrated the sacred ground driving ${a.name}'s panic in ${env.burgName || `Cell #${env.cellId}`}?`,
      stakes: (_a, _b, env) =>
        `Unchecked cult panic could spark riots or vigilante purges across ${env.burgName || `Cell #${env.cellId}`}.`,
      ruleCooldownTicks: 14,
    },
  },
  {
    id: "CIT_COURT_BEGIN",
    name: "Spark of Courtship",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAll: ["#Single"], forbidden: ["#Courting", "#Married", "#Brawling", "#InCustody", "#Kidnapped"] },
    actorB: { requiresAll: ["#Single"], forbidden: ["#Courting", "#Married", "#Brawling", "#InCustody", "#Kidnapped"] },
    relationForbidden: ["rival", "spouse", "parent", "child"],
    baseChance: 0.14,
    cooldownTicks: 18,
    mutations: {
      removeTagsA: ["#Single", "#Heartbroken"],
      addTagsA: ["#Courting"],
      removeTagsB: ["#Single", "#Heartbroken"],
      addTagsB: ["#Courting"],
      linkChange: { relation: "friend", trust: 0.55 },
    },
    event: {
      type: "TAG_COURTING",
      tier: "BACKGROUND",
      summary: (a, b, env) => `${a.name} and ${b.name} began courting in ${env.burgName || `Cell #${env.cellId}`}.`,
      lifeEventKind: "friend",
      lifeTextA: (b) => `Began courting ${b.name}.`,
      lifeTextB: (a) => `Began courting ${a.name}.`,
    },
  },
  {
    id: "CIT_TAVERN_BARFIGHT",
    name: "Tavern Brawl",
    scale: "citizen",
    actorA: { requiresAny: ["#Drunk", "#Vengeful", "#SwornRival"], forbidden: ["#Brawling", "#InCustody", "#Kidnapped"] },
    actorB: { requiresAny: ["#Drunk", "#Vengeful", "#SwornRival", "#Innkeeper", "#TavernVenue"], forbidden: ["#Brawling", "#InCustody", "#Kidnapped"] },
    baseChance: 0.3,
    cooldownTicks: 10,
    mutations: {
      addTagsA: ["#Brawling", "#SwornRival"],
      addTagsB: ["#Brawling"],
      linkChange: { relation: "rival", trust: -0.5 },
      burgAdjust: { unrest: 2, crime: 1 },
    },
    event: {
      type: "TAG_BARFIGHT",
      tier: "MINOR",
      summary: (a, b, env) => `🍺 Fists flew between ${a.name} and ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, leaving bruises and bad blood.`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Got into a fierce brawl with ${b.name}.`,
      lifeTextB: (a) => `Clashed in a tavern brawl with ${a.name}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Will anyone quell the feud between ${a.name} and ${b.name} in ${env.burgName || `Cell #${env.cellId}`} before blood is spilled?`,
      stakes: (a, b) => `Unchecked brawling between ${a.name} and ${b.name} threatens to spiral into lethal street violence.`,
      ruleCooldownTicks: 14,
    },
  },
  {
    id: "CIT_THEFT",
    name: "Street Theft",
    scale: "citizen",
    actorA: { requiresAny: ["#Thief", "#InDebt", "#Desperate"], forbidden: ["#Wanted", "#InCustody", "#Kidnapped"] },
    actorB: { requiresAny: ["#Merchant", "#Prosperous", "#CaravanMaster", "#MarketVenue"], forbidden: ["#Robbed", "#InCustody"] },
    baseChance: 0.22,
    cooldownTicks: 12,
    mutations: {
      addTagsA: ["#StolenGoods", "#Wanted"],
      addTagsB: ["#Robbed"],
      linkChange: { relation: "rival", trust: -0.65 },
      burgAdjust: { crime: 2, unrest: 1 },
      breaksLineWontCross: true,
    },
    event: {
      type: "TAG_THEFT",
      tier: "MINOR",
      summary: (a, b, env) => `🗝️ ${a.name} lifted valuables from ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, slipping away with stolen goods.`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Stole valuables from ${b.name} and drew suspicion.`,
      lifeTextB: (a) => `Was robbed of goods by ${a.name}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Will the goods stolen from ${b.name} in ${env.burgName || `Cell #${env.cellId}`} be recovered before ${a.name} fences them?`,
      stakes: (a, b) => `${b.name} faces ruin if the stolen stock vanishes into the underworld while ${a.name} remains at large.`,
      ruleCooldownTicks: 12,
    },
  },
  {
    id: "CIT_CON_JOB",
    name: "Confidence Scheme",
    scale: "citizen",
    actorA: { requiresAny: ["#Smuggler", "#Greedy"], forbidden: ["#InCustody", "#Wanted"] },
    actorB: { requiresAny: ["#Prosperous", "#Curious", "#Farmer"], forbidden: ["#Conned", "#InCustody"] },
    baseChance: 0.16,
    cooldownTicks: 16,
    mutations: {
      addTagsA: ["#Prosperous", "#Wanted", "#RumorCarrier"],
      removeTagsB: ["#Prosperous"],
      addTagsB: ["#Conned", "#InDebt"],
      linkChange: { relation: "rival", trust: -0.7 },
      burgAdjust: { crime: 2, unrest: 1 },
      breaksLineWontCross: true,
    },
    event: {
      type: "TAG_CON_JOB",
      tier: "MINOR",
      summary: (a, b, env) => `🎲 ${a.name} swindled ${b.name} in a slick confidence scheme in ${env.burgName || `Cell #${env.cellId}`}, leaving them in debt.`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Fleeced ${b.name} in a crooked scheme.`,
      lifeTextB: (a) => `Was swindled into debt by ${a.name}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Can ${b.name} expose ${a.name}'s swindle in ${env.burgName || `Cell #${env.cellId}`} and reclaim their coin?`,
      stakes: (a, b) => `${b.name} is saddled with ruinous debt unless ${a.name}'s fraud is brought to account.`,
      ruleCooldownTicks: 16,
    },
  },
  {
    id: "CIT_BUSINESS_DEAL",
    name: "Lucrative Business Deal",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAny: ["#Merchant", "#CaravanMaster", "#Blacksmith"], forbidden: ["#Brawling", "#Wanted", "#InCustody"] },
    actorB: { requiresAny: ["#InDebt", "#Robbed", "#Conned"], forbidden: ["#Brawling", "#Wanted", "#InCustody"] },
    baseChance: 0.28,
    cooldownTicks: 12,
    mutations: {
      addTagsA: ["#TradePartner", "#NegotiatingDeal", "#Prosperous"],
      removeTagsB: ["#InDebt", "#Robbed", "#Conned"],
      addTagsB: ["#TradePartner", "#NegotiatingDeal"],
      linkChange: { relation: "friend", trust: 0.5 },
      burgAdjust: { wealth: 18, unrest: -1 },
    },
    event: {
      type: "TAG_BUSINESS_DEAL",
      tier: "MINOR",
      summary: (a, b, env) => `⚖️ ${a.name} struck a timely trade partnership with ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, clearing old debts.`,
      lifeEventKind: "friend",
      lifeTextA: (b) => `Struck a profitable partnership with ${b.name}.`,
      lifeTextB: (a) => `Cleared debts through a fair trade deal with ${a.name}.`,
    },
  },
  {
    id: "CIT_GOOD_DEED",
    name: "Act of Mercy",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAny: ["#Compassionate", "#Priest", "#Devout"], forbidden: ["#Brawling", "#Wanted", "#InCustody"] },
    actorB: { requiresAny: ["#Bruised", "#Heartbroken", "#InDebt", "#Robbed"], forbidden: ["#InCustody"] },
    baseChance: 0.32,
    cooldownTicks: 10,
    mutations: {
      addTagsA: ["#GoodSamaritan"],
      removeTagsB: ["#Bruised", "#Heartbroken", "#InDebt", "#Robbed"],
      linkChange: { relation: "friend", trust: 0.65 },
      burgAdjust: { unrest: -1, health: 1 },
    },
    event: {
      type: "TAG_GOOD_DEED",
      tier: "BACKGROUND",
      summary: (a, b, env) => `🕯️ ${a.name} aided ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, easing their hardship.`,
      lifeEventKind: "friend",
      lifeTextA: (b) => `Stepped in to help ${b.name} through hardship.`,
      lifeTextB: (a) => `Received timely kindness and aid from ${a.name}.`,
    },
  },
  {
    id: "CIT_KIDNAPPING",
    name: "Abduction in the Dark",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAny: ["#Cultist", "#Bandit", "#Smuggler"], forbidden: ["#InCustody", "#Kidnapped"] },
    actorB: { requiresAny: ["#Prosperous", "#Scholarly", "#Merchant"], forbidden: ["#Kidnapped", "#InCustody"] },
    envRequiresAny: ["#UndergroundUnrest", "#ShadowWeek", "#TheBleed", "#Famine"],
    baseChance: 0.18,
    cooldownTicks: 24,
    mutations: {
      addTagsA: ["#Wanted", "#Conspiring"],
      removeTagsB: ["#Celebrating"],
      addTagsB: ["#Kidnapped"],
      burgAdjust: { unrest: 4, crime: 3 },
      breaksLineWontCross: true,
    },
    event: {
      type: "TAG_KIDNAPPING",
      tier: "MAJOR",
      summary: (a, b, env) => `⛓️ ${b.name} vanished in ${env.burgName || `Cell #${env.cellId}`}—witnesses whisper ${a.name} abducted them under cover of unrest!`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Abducted ${b.name} under cover of local turmoil.`,
      lifeTextB: (a) => `Was abducted and held captive by ${a.name}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Can ${b.name} be rescued from ${a.name}'s clutches in ${env.burgName || `Cell #${env.cellId}`} before ransom or sacrifice?`,
      stakes: (a, b) => `If nobody tracks down ${a.name}, ${b.name} may never return alive.`,
      ruleCooldownTicks: 20,
    },
  },
  {
    id: "CIT_WATCH_ARREST",
    name: "Watch Apprehension",
    scale: "citizen",
    isStateTransition: true,
    actorA: { requiresAny: ["#Watchman", "#Warden"], forbidden: ["#InCustody", "#Kidnapped"] },
    actorB: { requiresAll: ["#Wanted"], forbidden: ["#InCustody"] },
    baseChance: 0.4,
    cooldownTicks: 10,
    mutations: {
      removeTagsB: ["#Wanted", "#StolenGoods", "#Brawling"],
      addTagsB: ["#InCustody"],
      burgAdjust: { crime: -2, unrest: -1 },
    },
    event: {
      type: "TAG_ARREST",
      tier: "MINOR",
      summary: (a, b, env) => `🛡️ ${a.name} apprehended wanted suspect ${b.name} in ${env.burgName || `Cell #${env.cellId}`}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `What becomes of ${b.name} now held in custody by ${a.name} in ${env.burgName || `Cell #${env.cellId}`}?`,
      stakes: (a, b) => `Accomplices or rivals of ${b.name} may move to silence or free them before judgment.`,
      ruleCooldownTicks: 16,
    },
  },
  {
    id: "CIT_DEADLY_FEUD",
    name: "Bloodshed in the Lanes",
    scale: "citizen",
    actorA: { requiresAll: ["#Vengeful", "#SwornRival"], forbidden: ["#InCustody", "#Kidnapped"] },
    actorB: { requiresAny: ["#SwornRival", "#Wanted"], forbidden: ["#InCustody", "#MurderWitness"] },
    envRequiresAny: ["#UndergroundUnrest", "#TheBleed", "#MartialLaw", "#Famine"],
    baseChance: 0.2,
    cooldownTicks: 20,
    mutations: {
      addTagsA: ["#Wanted"],
      addTagsB: ["#MurderWitness", "#RumorCarrier", "#Bruised"],
      addCellTags: ["#RumorCarrier"],
      burgAdjust: { unrest: 4, crime: 3 },
      breaksLineWontCross: true,
    },
    event: {
      type: "TAG_BLOOD_FEUD",
      tier: "MAJOR",
      summary: (a, b, env) => `🩸 A blood feud erupted when ${a.name} ambushed ${b.name} in ${env.burgName || `Cell #${env.cellId}`}, leaving witnesses shaken!`,
      lifeEventKind: "rival",
      lifeTextA: (b) => `Escalated a blood feud against ${b.name} in the streets.`,
      lifeTextB: (a) => `Survived a deadly street ambush by ${a.name}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Who will stop ${a.name}'s blood feud in ${env.burgName || `Cell #${env.cellId}`} after the attack on ${b.name}?`,
      stakes: (a, b) => `Retaliation threatens to drag whole households into open street killings.`,
      ruleCooldownTicks: 18,
    },
  },
  {
    id: "CIT_RUMOR_SPREAD",
    name: "Whispered Rumor",
    scale: "citizen",
    actorA: { requiresAll: ["#RumorCarrier"], forbidden: ["#InCustody"] },
    actorB: { requiresAny: ["#Innkeeper", "#Merchant", "#Curious", "#Farmer"], forbidden: ["#RumorCarrier", "#InCustody"] },
    baseChance: 0.28,
    cooldownTicks: 8,
    mutations: {
      addTagsB: ["#RumorCarrier"],
    },
    event: {
      type: "TAG_RUMOR_SPREAD",
      tier: "BACKGROUND",
      summary: (a, b, env) => `🗣️ ${a.name} passed urgent local rumors to ${b.name} in ${env.burgName || `Cell #${env.cellId}`}.`,
    },
  },
  {
    id: "CIT_CHAOS_CONTAGION",
    name: "Chaos Exposure",
    scale: "citizen",
    actorA: { requiresAny: ["#ChaosContagion", "#Cultist", "#TheBleed"] },
    actorB: { requiresAny: ["#Curious", "#Scholarly", "#Desperate"], forbidden: ["#ChaosContagion", "#VoidTouchedMind"] },
    envRequiresAny: ["#TheBleed", "#ShadowWeek", "#ChaosSurge", "#ChaosContagion"],
    baseChance: 0.24,
    cooldownTicks: 15,
    mutations: {
      addTagsB: ["#ChaosContagion", "#Shaken"],
      addCellTags: ["#ChaosContagion"],
      burgAdjust: { unrest: 2, health: -1 },
    },
    event: {
      type: "TAG_CHAOS_CONTAGION",
      tier: "MAJOR",
      summary: (a, b, env) => `🌀 Strange Ley whispers clung to ${b.name} after crossing paths with ${a.name} in ${env.burgName || `Cell #${env.cellId}`}.`,
    },
    proposalTemplate: {
      question: (_a, b, env) => `Can the creeping Chaos contagion afflicting ${b.name} in ${env.burgName || `Cell #${env.cellId}`} be contained before it warps minds?`,
      stakes: (_a, b) => `Left untreated over the coming days, ${b.name}'s exposure will harden into permanent void-touched madness.`,
      ruleCooldownTicks: 16,
    },
  },

  // --------------------------------------------------------------------------
  // REGIONAL / FOCUSED MESO LOD
  // --------------------------------------------------------------------------
  {
    id: "REG_BANDIT_AMBUSH",
    name: "Roadside Caravan Ambush",
    scale: "regional",
    actorA: { requiresAny: ["#Bandit", "#Smuggler"], forbidden: ["#InCustody"] },
    actorB: { requiresAny: ["#Caravan", "#CaravanMaster", "#Merchant"], forbidden: ["#Robbed"] },
    baseChance: 0.35,
    cooldownTicks: 8,
    mutations: {
      addTagsA: ["#StolenGoods", "#Wanted"],
      addTagsB: ["#Robbed", "#Shaken"],
      addCellTags: ["#BanditPlagued"],
      burgAdjust: { wealth: -45, food: -15, unrest: 3 },
      breaksLineWontCross: true,
    },
    event: {
      type: "TAG_REGIONAL_AMBUSH",
      tier: "MAJOR",
      summary: (a, b, env) => `⚔️ ${a.name} ambushed ${b.name} along the roads of Cell #${env.cellId}, seizing cargo and scattering the escort!`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Will anyone hunt down ${a.name} in Cell #${env.cellId} and reopen the road after ${b.name} was raided?`,
      stakes: (a) => `Continued highway raids by ${a.name} choke supply lines into nearby towns.`,
      ruleCooldownTicks: 12,
    },
  },
  {
    id: "REG_PATROL_SWEEP",
    name: "Road Patrol Clearance",
    scale: "regional",
    isStateTransition: true,
    actorA: { requiresAny: ["#Warden", "#Watchman"] },
    actorB: { requiresAny: ["#Wanted", "#Bandit", "#Cultist"], forbidden: ["#InCustody"] },
    baseChance: 0.42,
    cooldownTicks: 8,
    mutations: {
      removeTagsB: ["#Wanted", "#StolenGoods"],
      addTagsB: ["#InCustody"],
      removeCellTags: ["#BanditPlagued"],
      burgAdjust: { unrest: -2, crime: -2 },
    },
    event: {
      type: "TAG_REGIONAL_CLEARANCE",
      tier: "MINOR",
      summary: (a, b, env) => `🛡️ Patrol ${a.name} intercepted ${b.name} across Cell #${env.cellId}, securing the road.`,
    },
  },
  {
    id: "REG_PILGRIMAGE_VOW",
    name: "Wayfarer Pilgrimage",
    scale: "regional",
    actorA: { requiresAny: ["#Pilgrim", "#Priest"], forbidden: ["#Pilgrimage", "#Shaken"] },
    actorB: { requiresAny: ["#ShrineVenue", "#Priest", "#Warden", "#RoadVenue"] },
    baseChance: 0.3,
    cooldownTicks: 12,
    mutations: {
      addTagsA: ["#Pilgrimage"],
      burgAdjust: { unrest: -1 },
    },
    event: {
      type: "TAG_REGIONAL_PILGRIMAGE",
      tier: "BACKGROUND",
      summary: (a, _b, env) => `🕯️ ${a.name} undertook a sacred pilgrimage through Cell #${env.cellId}.`,
    },
  },
  {
    id: "REG_EXPEDITION_DISCOVERY",
    name: "Frontier Ruin Discovery",
    scale: "regional",
    actorA: { requiresAny: ["#Scout", "#Scholarly", "#Curious"], forbidden: ["#InvestigatingClue"] },
    actorB: { requiresAny: ["#RoadVenue", "#Warden", "#Predator"] },
    baseChance: 0.2,
    cooldownTicks: 16,
    mutations: {
      addTagsA: ["#InvestigatingClue", "#RumorCarrier"],
      addCellTags: ["#RuinDiscovered"],
    },
    event: {
      type: "TAG_REGIONAL_DISCOVERY",
      tier: "MINOR",
      summary: (a, _b, env) => `🧭 ${a.name} uncovered weathered subterranean markings in Cell #${env.cellId}.`,
    },
    proposalTemplate: {
      question: (a, _b, env) => `What lies inside the site uncovered by ${a.name} in Cell #${env.cellId}?`,
      stakes: () => `Relic hunters, cultists, or beasts may claim the site first if left unexplored.`,
      ruleCooldownTicks: 18,
    },
  },
  {
    id: "REG_PREDATOR_HAZARD",
    name: "Wilderness Beast Hazard",
    scale: "regional",
    actorA: { requiresAll: ["#Predator"] },
    actorB: { requiresAny: ["#Prey", "#Pilgrim", "#Caravan", "#Farmer"], forbidden: ["#Shaken"] },
    baseChance: 0.25,
    cooldownTicks: 6,
    mutations: {
      addTagsB: ["#Shaken"],
    },
    event: {
      type: "TAG_REGIONAL_HAZARD",
      tier: "MINOR",
      summary: (a, b, env) => `🐺 ${a.name} harried ${b.name} across the wilds of Cell #${env.cellId}.`,
    },
  },
  {
    id: "REG_CARAVAN_TRADE",
    name: "Overland Caravan Exchange",
    scale: "regional",
    actorA: { requiresAll: ["#Caravan"], forbidden: ["#Robbed"] },
    actorB: { requiresAny: ["#Merchant", "#MarketVenue", "#Farmer"], forbidden: ["#Brawling"] },
    baseChance: 0.35,
    cooldownTicks: 8,
    mutations: {
      addTagsA: ["#NegotiatingDeal"],
      addTagsB: ["#NegotiatingDeal"],
      burgAdjust: { wealth: 22, food: 8 },
    },
    event: {
      type: "TAG_REGIONAL_TRADE",
      tier: "BACKGROUND",
      summary: (a, b, env) => `📦 ${a.name} completed a brisk roadside exchange with ${b.name} in Cell #${env.cellId}.`,
    },
  },

  // --------------------------------------------------------------------------
  // GLOBAL / MACRO ABSTRACT LOD
  // --------------------------------------------------------------------------
  {
    id: "GLOB_BORDER_SKIRMISH",
    name: "Verge-Bleed Border Skirmish",
    scale: "global",
    actorA: { requiresAny: ["#SpyRing", "#ChaosSurge", "#AtWar", "#PeaceTalks"] },
    actorB: {},
    envRequiresAny: ["#BorderSkirmish"],
    baseChance: 0.8,
    cooldownTicks: 6,
    mutations: {
      burgAdjust: { unrest: 4, wealth: -15 },
    },
    event: {
      type: "TAG_BORDER_SKIRMISH",
      tier: "MAJOR",
      summary: (a, b, env) =>
        `⚔️ Forces of ${a.name} and ${b.name} clashed along the Verge-warped border near ${env.burgName || `Cell #${env.cellId}`}.`,
    },
    proposalTemplate: {
      question: (a, b, env) =>
        `Will the Verge-warped border clash between ${a.name} and ${b.name} near ${env.burgName || `Cell #${env.cellId}`} escalate into open war?`,
      stakes: (a, b) =>
        `Continued skirmishing risks drawing ${a.name} and ${b.name} into full mobilization.`,
      ruleCooldownTicks: 12,
    },
  },
  {
    id: "GLOB_TREATY_ACCORD",
    name: "Diplomatic Treaty Accord",
    scale: "global",
    isStateTransition: true,
    actorA: { requiresAll: ["#PeaceTalks"], forbidden: ["#AtWar"] },
    actorB: { requiresAll: ["#PeaceTalks"], forbidden: ["#AtWar"] },
    baseChance: 0.35,
    cooldownTicks: 24,
    mutations: {
      removeTagsA: ["#PeaceTalks", "#TradeEmbargo"],
      addTagsA: ["#TreatyBound"],
      removeTagsB: ["#PeaceTalks", "#TradeEmbargo"],
      addTagsB: ["#TreatyBound"],
      removeCellTags: ["#TradeEmbargo", "#BorderSkirmish"],
      burgAdjust: { wealth: 30, unrest: -3 },
    },
    event: {
      type: "TAG_GLOBAL_TREATY",
      tier: "MAJOR",
      summary: (a, b) => `📜 ${a.name} and ${b.name} ratified a diplomatic accord, lifting border embargoes.`,
    },
    proposalTemplate: {
      question: (a, b) => `Will the new accord between ${a.name} and ${b.name} hold against hardliners along the frontier?`,
      stakes: (a, b) => `Saboteurs could shatter the fragile truce between ${a.name} and ${b.name}.`,
      ruleCooldownTicks: 24,
    },
  },
  {
    id: "GLOB_ESPIONAGE_LEAK",
    name: "Espionage Ring Exposed",
    scale: "global",
    isStateTransition: true,
    actorA: { requiresAll: ["#SpyRing"] },
    actorB: { requiresAny: ["#AtWar", "#MartialLaw", "#Prosperous", "#TreatyBound"], forbidden: ["#EspionageCompromised"] },
    baseChance: 0.25,
    cooldownTicks: 20,
    mutations: {
      removeTagsA: ["#SpyRing"],
      addTagsB: ["#EspionageCompromised"],
      addCellTags: ["#EspionageCompromised", "#RumorCarrier"],
      burgAdjust: { unrest: 4 },
    },
    event: {
      type: "TAG_GLOBAL_ESPIONAGE",
      tier: "MAJOR",
      summary: (a, b, env) => `🕵️ Operatives tied to ${a.name} compromised ${b.name}'s dispatches near ${env.burgName || `Cell #${env.cellId}`}.`,
    },
    proposalTemplate: {
      question: (a, b, env) => `Who leaked ${b.name}'s dispatches to ${a.name} in ${env.burgName || `Cell #${env.cellId}`}?`,
      stakes: (a, b) => `Stolen ciphers give ${a.name} dangerous leverage over ${b.name}'s garrisons.`,
      ruleCooldownTicks: 20,
    },
  },
  {
    id: "GLOB_TRADE_EMBARGO",
    name: "Wartime Trade Embargo",
    scale: "global",
    actorA: { requiresAll: ["#AtWar"] },
    actorB: { requiresAny: ["#CommercialBoom", "#TradePartner", "#Merchant"], forbidden: ["#TradeEmbargo"] },
    baseChance: 0.28,
    cooldownTicks: 18,
    mutations: {
      addTagsB: ["#TradeEmbargo", "#BorderSkirmish"],
      addCellTags: ["#TradeEmbargo", "#BorderSkirmish"],
      burgAdjust: { wealth: -35, unrest: 3 },
    },
    event: {
      type: "TAG_GLOBAL_EMBARGO",
      tier: "MAJOR",
      summary: (a, b, env) => `⚓ Wartime pressure from ${a.name} clamped a trade embargo across ${b.name} (${env.burgName || `Cell #${env.cellId}`}).`,
    },
    proposalTemplate: {
      question: (a, b, env) => `How will merchants in ${env.burgName || b.name} survive ${a.name}'s wartime embargo?`,
      stakes: (_a, b) => `Prolonged blockade drains ${b.name}'s coffers and fuels smuggling syndicates.`,
      ruleCooldownTicks: 20,
    },
  },
  {
    id: "GLOB_CHAOS_SURGE_FALLOUT",
    name: "Chaos Ley Surge Fallout",
    scale: "global",
    actorA: { requiresAny: ["#ChaosSurge", "#TheBleed"] },
    actorB: { requiresAny: ["#Famine", "#AtWar", "#UndergroundUnrest"], forbidden: ["#ChaosContagion"] },
    baseChance: 0.3,
    cooldownTicks: 16,
    mutations: {
      addTagsB: ["#ChaosContagion"],
      addCellTags: ["#ChaosContagion"],
      burgAdjust: { unrest: 4, health: -2 },
    },
    event: {
      type: "TAG_GLOBAL_CHAOS_FALLOUT",
      tier: "MAJOR",
      summary: (a, b, env) => `🌑 ${a.name} pulsed across troubled ${b.name} (${env.burgName || `Cell #${env.cellId}`}), seeding volatile Chaos contagion.`,
    },
    proposalTemplate: {
      question: (_a, b, env) => `Can Wardens or locals stabilize ${env.burgName || b.name} before the Chaos surge ruptures further?`,
      stakes: (_a, b) => `Unchecked Ley fallout threatens mass panic and cult awakenings across ${b.name}.`,
      ruleCooldownTicks: 20,
    },
  },
];

// Fail-fast startup verification (G2): throws immediately on module load if any rule is malformed.
validateTagMeetingRules(TAG_MEETING_RULES);

function matchesSideCondition(visTags: ReadonlySet<string>, spec: TagConditionSpec): boolean {
  if (spec.forbidden) {
    for (const f of spec.forbidden) {
      if (visTags.has(f)) return false;
    }
  }
  if (spec.requiresAll) {
    for (const r of spec.requiresAll) {
      if (!visTags.has(r)) return false;
    }
  }
  if (spec.requiresAny && spec.requiresAny.length > 0) {
    let anyHit = false;
    for (const r of spec.requiresAny) {
      if (visTags.has(r)) {
        anyHit = true;
        break;
      }
    }
    if (!anyHit) return false;
  }
  return true;
}

function detectSaliencyAnchor(
  rule: TagMeetingRule,
  a: TagParticipant,
  b: TagParticipant,
  envVisSet: ReadonlySet<string>
): SalientStoryProposal["salienceAnchor"] | null {
  if (a.isParagon || b.isParagon) return "paragon";

  const aTiesOrDurable = (a.tieCount ?? 0) >= 2 || countDurableStateTags(a.rawTags) >= 2;
  const bTiesOrDurable = (b.tieCount ?? 0) >= 2 || countDurableStateTags(b.rawTags) >= 2;
  if ((a.isNotable && aTiesOrDurable) || (b.isNotable && bTiesOrDurable)) {
    return "notable_ties";
  }

  if (rule.mutations.breaksLineWontCross && (Boolean(a.lineWontCross) || Boolean(b.lineWontCross))) {
    return "line_breach";
  }

  for (const tag of envVisSet) {
    if (SALIENT_ENV_TAGS.has(tag)) return "chaos_or_faction";
  }
  return null;
}

/**
 * Pure deterministic resolver for a batch of candidate meetings in a single cell/context.
 * Updates participant & cell working tag sets in-place across the batch so earlier collisions
 * in the same tick immediately prevent contradictory repeat triggers.
 */
export function resolveTagMeetings(
  meetings: readonly TagMeetingCandidate[],
  env: TagEnvironment,
  random: () => number,
  rules: readonly TagMeetingRule[] = TAG_MEETING_RULES
): ResolveTagMeetingsOutput {
  const outcomes: ResolvedTagMeeting[] = [];
  const proposals: SalientStoryProposal[] = [];

  const workingRawByActor = new Map<string, string[]>();
  const getWorkingRaw = (p: TagParticipant): string[] => {
    let cur = workingRawByActor.get(p.id);
    if (!cur) {
      cur = [...p.rawTags];
      workingRawByActor.set(p.id, cur);
    }
    return cur;
  };

  let workingCellRaw = [...env.rawCellTags];

  for (const m of meetings) {
    if (m.actorA.id === m.actorB.id) continue;

    const rawA = getWorkingRaw(m.actorA);
    const rawB = getWorkingRaw(m.actorB);
    const visA = new Set(visibleTags(rawA));
    const visB = new Set(visibleTags(rawB));
    const cellVis = visibleTags(workingCellRaw);
    const envVisSet = new Set<string>([...cellVis, ...(env.worldTags || [])]);

    const cdA = parsePairCooldowns(rawA);
    const cdB = parsePairCooldowns(rawB);
    const relAB: RelationKind | "none" = m.actorA.relations?.get(m.actorB.id) ?? "none";

    for (const rule of rules) {
      if (rule.scale !== m.scale) continue;

      // Pair cooldown check (symmetric)
      const cdUntilA = cdA.get(`${rule.id}:${m.actorB.id}`) ?? 0;
      const cdUntilB = cdB.get(`${rule.id}:${m.actorA.id}`) ?? 0;
      if (env.tick < cdUntilA || env.tick < cdUntilB) continue;

      // Relation checks
      if (rule.relationForbidden && relAB !== "none" && rule.relationForbidden.includes(relAB)) continue;
      if (rule.relationRequires && rule.relationRequires.length > 0 && !rule.relationRequires.includes(relAB)) continue;

      // Environment checks
      if (rule.envForbidden && rule.envForbidden.some((f) => envVisSet.has(f))) continue;
      if (rule.envRequiresAny && rule.envRequiresAny.length > 0 && !rule.envRequiresAny.some((r) => envVisSet.has(r))) {
        continue;
      }

      // Try orientation (A, B) or swapped (B, A) so symmetric/asymmetric pairs match naturally
      let first = m.actorA;
      let second = m.actorB;
      let firstRaw = rawA;
      let secondRaw = rawB;
      if (matchesSideCondition(visA, rule.actorA) && matchesSideCondition(visB, rule.actorB)) {
        // Direct orientation matched
      } else if (matchesSideCondition(visB, rule.actorA) && matchesSideCondition(visA, rule.actorB)) {
        first = m.actorB;
        second = m.actorA;
        firstRaw = rawB;
        secondRaw = rawA;
      } else {
        continue;
      }

      if (random() >= rule.baseChance) continue;

      const rmA = [...(rule.mutations.removeTagsA || [])];
      const rmB = [...(rule.mutations.removeTagsB || [])];
      const rmCell = [...(rule.mutations.removeCellTags || [])];

      const addA = withTagLifecycle(rule.mutations.addTagsA || [], env.tick);
      const addB = withTagLifecycle(rule.mutations.addTagsB || [], env.tick);
      const addCell = withTagLifecycle(rule.mutations.addCellTags || [], env.tick);
      if (rule.mutations.ttlOverrides) {
        for (const [tag, ttl] of Object.entries(rule.mutations.ttlOverrides)) {
          const marker = formatExpiryMarker(tag, env.tick + ttl);
          if ((rule.mutations.addTagsA || []).includes(tag) && !addA.includes(marker)) addA.push(marker);
          if ((rule.mutations.addTagsB || []).includes(tag) && !addB.includes(marker)) addB.push(marker);
          if ((rule.mutations.addCellTags || []).includes(tag) && !addCell.includes(marker)) addCell.push(marker);
        }
      }

      if (rule.cooldownTicks > 0) {
        if (first.kind !== "cell") {
          addA.push(formatCooldownMarker(rule.id, second.id, env.tick + rule.cooldownTicks));
        }
        if (second.kind !== "cell") {
          addB.push(formatCooldownMarker(rule.id, first.id, env.tick + rule.cooldownTicks));
        }
      }

      // Mutate working sets immediately so subsequent rules in the same tick see the new state
      const nextRawFirst = applyInlineTagDelta(firstRaw, rmA, addA);
      const nextRawSecond = applyInlineTagDelta(secondRaw, rmB, addB);
      workingRawByActor.set(first.id, nextRawFirst);
      workingRawByActor.set(second.id, nextRawSecond);
      first.rawTags = nextRawFirst;
      second.rawTags = nextRawSecond;

      // Saliency evaluation (G3)
      let proposal: SalientStoryProposal | null = null;
      let proposalSuppressedByCap = false;
      if (rule.proposalTemplate) {
        const anchor = detectSaliencyAnchor(rule, first, second, envVisSet);
        if (anchor) {
          const cellCdMap = parsePairCooldowns(workingCellRaw);
          const cellPropKey = `PROP_${rule.id}:cell_${env.cellId}`;
          const cellCdUntil = cellCdMap.get(cellPropKey) ?? 0;
          if (env.tick >= cellCdUntil) {
            if (proposals.length < MAX_PROPOSALS_PER_CELL_PER_TICK) {
              const actorRefs = [first, second]
                .filter((p) => p.kind === "citizen" || p.kind === "agent" || p.kind === "npc")
                .map((p) => p.id);
              proposal = {
                ruleId: rule.id,
                cellId: env.cellId,
                burgId: env.burgId ?? null,
                actorRefs,
                question: rule.proposalTemplate.question(first, second, env),
                stakes: rule.proposalTemplate.stakes(first, second, env),
                why: `Tag collision [${rule.id}] (${anchor})`,
                salienceAnchor: anchor,
              };
              proposals.push(proposal);
              const ruleCd = rule.proposalTemplate.ruleCooldownTicks ?? 12;
              addCell.push(formatCooldownMarker(`PROP_${rule.id}`, `cell_${env.cellId}`, env.tick + ruleCd));
            } else {
              proposalSuppressedByCap = true;
            }
          }
        }
      }

      workingCellRaw = applyInlineTagDelta(workingCellRaw, rmCell, addCell);

      const lifeEvents: ResolvedTagMeeting["lifeEvents"] = [];
      if (rule.event.lifeEventKind) {
        if (first.kind === "citizen" && rule.event.lifeTextA) {
          lifeEvents.push({
            participantId: first.id,
            numericId: first.numericId,
            otherNumericId: second.kind === "citizen" ? second.numericId : undefined,
            kind: rule.event.lifeEventKind,
            text: rule.event.lifeTextA(second, env),
          });
        }
        if (second.kind === "citizen" && rule.event.lifeTextB) {
          lifeEvents.push({
            participantId: second.id,
            numericId: second.numericId,
            otherNumericId: first.kind === "citizen" ? first.numericId : undefined,
            kind: rule.event.lifeEventKind,
            text: rule.event.lifeTextB(first, env),
          });
        }
      }

      outcomes.push({
        ruleId: rule.id,
        scale: rule.scale,
        actorAId: first.id,
        actorBId: second.id,
        cellId: env.cellId,
        burgId: env.burgId ?? null,
        addTagsA: addA,
        removeTagsA: rmA,
        addTagsB: addB,
        removeTagsB: rmB,
        addCellTags: addCell,
        removeCellTags: rmCell,
        linkChange: rule.mutations.linkChange
          ? {
              actorAId: first.id,
              actorBId: second.id,
              relation: rule.mutations.linkChange.relation,
              trust: rule.mutations.linkChange.trust,
            }
          : undefined,
        burgAdjust: rule.mutations.burgAdjust,
        event: {
          type: rule.event.type,
          tier: rule.event.tier,
          message: rule.event.summary(first, second, env),
        },
        lifeEvents,
        proposal,
        ...(proposalSuppressedByCap ? { proposalSuppressedByCap: true } : {}),
      });

      // Only one rule fires per pair meeting per tick
      break;
    }
  }

  return {
    outcomes,
    proposals,
    updatedCellRawTags: workingCellRaw,
  };
}

export { EPHEMERAL_STATE_SET, DURABLE_STATE_SET };
