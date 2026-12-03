import { isInternalTagMarker, visibleTags } from "../../facts/tagRegistry.js";

export interface WorldTagNpcInput {
  citizenId: number;
  name: string;
  profession?: string | undefined;
  traits: string[];
}

export interface WorldTagStorylineInput {
  id: number;
  title: string;
  ruleId?: string | undefined;
  status: string;
  tags?: string[] | undefined;
}

export interface WorldTagNpcHook {
  citizenId: number;
  name: string;
  tags: string[];
  hook: string;
}

export interface WorldTagEncounterContext {
  activeEnvironmentTags: string[];
  activeNpcHooks: WorldTagNpcHook[];
  activeStoryHooks: string[];
  promptSummary: string;
}

const ENV_TAG_DESCRIPTIONS: Record<string, string> = {
  "#BlackMarketGrain": "Contraband grain sacks and hushed barter near alleys; watch patrols eye sacks closely.",
  "#BorderSkirmish": "Armed frontier scouts, fresh skirmish scars, and tense watchposts.",
  "#ChaosContagion": "Creeping chaos-taint and unnatural static clinging to stone and soil.",
  "#ChaosDesecrated": "Defiled wards and panicked whispers around cracked shrines or vaults.",
  "#BreachedVault": "Forced seals, scattered ward-shards, and nervous sentries around a breached vault.",
  "#AncientWardDischarge": "Residual arcane scorch marks and humming ward pylons.",
  "#AwakenedSparkborn": "Restless Sparkborn presence drawing wary stares.",
  "#ChimericMonsters": "Fresh claw marks and warnings of chimeric predators nearby.",
  "#Famine": "Rationed stalls, gaunt faces, and tightly guarded grain stores.",
  "#AgriculturalCrisis": "Failed-harvest rumors and meagre market bins.",
};

const NPC_TAG_DESCRIPTIONS: Record<string, string> = {
  "#Compromised": "looks compromised or quietly taking bribes",
  "#Wanted": "is wanted by local watch and keeps an eye on exits",
  "#Smuggler": "moves with furtive familiarity around contraband routes",
  "#Shaken": "looks visibly shaken and jumpy",
  "#Hungry": "shows signs of hunger and scarcity",
  "#InDebt": "looks worn down by debt",
};

function dedupeVisible(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of visibleTags(tags)) {
    if (!tag || isInternalTagMarker(tag) || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

function describeEnvironmentTag(tag: string): string | null {
  if (ENV_TAG_DESCRIPTIONS[tag]) return ENV_TAG_DESCRIPTIONS[tag];
  if (tag.startsWith("#Warped_")) {
    return `Visible Verge-warped anomaly (${tag}) distorting local surroundings.`;
  }
  return null;
}

function describeNpcHook(npc: WorldTagNpcInput, cleanTags: string[]): string {
  const cues: string[] = [];
  for (const tag of cleanTags) {
    if (NPC_TAG_DESCRIPTIONS[tag]) {
      cues.push(NPC_TAG_DESCRIPTIONS[tag]);
    } else if (tag.startsWith("#Grudge:")) {
      const target = tag.slice("#Grudge:".length).trim() || "a rival";
      cues.push(`harbors an open grudge (${target})`);
    }
  }
  const rolePrefix = npc.profession ? `${npc.name} (${npc.profession})` : npc.name;
  if (cues.length > 0) {
    return `${rolePrefix} ${cues.join("; ")}.`;
  }
  return `${rolePrefix} carries traits: ${cleanTags.join(", ")}.`;
}

/**
 * Pure projector mapping active cell/burg tags, citizen traits, and open storylines
 * into concrete BrutalGM encounter hooks and a concise LLM prompt block.
 * Zero SQL or external I/O imports.
 */
export function buildWorldTagEncounterHooks(input: {
  tick: number;
  burgId?: number | undefined;
  burgName?: string | undefined;
  cellTags: string[];
  npcs: WorldTagNpcInput[];
  storylines: WorldTagStorylineInput[];
}): WorldTagEncounterContext {
  const activeEnvironmentTags = dedupeVisible(input.cellTags);
  const envDescriptions: string[] = [];
  for (const tag of activeEnvironmentTags) {
    const desc = describeEnvironmentTag(tag);
    if (desc) envDescriptions.push(desc);
  }

  const activeNpcHooks: WorldTagNpcHook[] = [];
  for (const npc of input.npcs) {
    const cleanTags = dedupeVisible(npc.traits);
    if (cleanTags.length === 0) continue;
    activeNpcHooks.push({
      citizenId: npc.citizenId,
      name: npc.name,
      tags: cleanTags,
      hook: describeNpcHook(npc, cleanTags),
    });
  }

  const activeStoryHooks: string[] = [];
  for (const s of input.storylines) {
    const title = String(s.title || "").trim();
    if (!title) continue;
    const statusLabel = String(s.status || "open").toUpperCase();
    const rulePart = s.ruleId ? ` [${s.ruleId}]` : "";
    const storyTags = s.tags && s.tags.length > 0 ? ` (${dedupeVisible(s.tags).join(", ")})` : "";
    activeStoryHooks.push(`[${statusLabel}] ${title}${rulePart}${storyTags}`);
  }

  const sections: string[] = [];
  if (activeEnvironmentTags.length > 0) {
    sections.push(`- Environment Tags: ${activeEnvironmentTags.join(", ")}`);
  }
  if (envDescriptions.length > 0) {
    sections.push(`- Observable Signs: ${envDescriptions.join(" ")}`);
  }
  if (activeNpcHooks.length > 0) {
    sections.push(`- Citizen & Faction Cues:\n  ${activeNpcHooks.map((h) => `* ${h.hook}`).join("\n  ")}`);
  }
  if (activeStoryHooks.length > 0) {
    sections.push(`- Active Storylines:\n  ${activeStoryHooks.map((s) => `* ${s}`).join("\n  ")}`);
  }

  const header = `WORLD TAGS & STORY HOOKS (Tick ${input.tick}${input.burgName ? ` — ${input.burgName}` : ""}):`;
  const promptSummary = sections.length > 0 ? `${header}\n${sections.join("\n")}` : "";

  return {
    activeEnvironmentTags,
    activeNpcHooks,
    activeStoryHooks,
    promptSummary,
  };
}
