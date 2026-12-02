/**
 * Pure engine-layer AI party session definitions, separate Story Director plot reasoning,
 * and unscripted TTRPG player intent generator (Phase 12.4).
 */
import { ollamaGenerate, ollamaGenerateStrict, LlmError, llmDisabled } from "../llm.js";

export interface PartySessionMember {
  id: number;
  name: string;
  role: string;
  species: string;
  pos: [number, number];
  color: string;
  badge: string;
  weapon: string;
  weaponStat: string;
  armor: string;
  hp: number;
  maxHp: number;
  composure: number;
  maxComposure: number;
  stamina: number;
  maxStamina: number;
  focus: number;
  maxFocus: number;
  owed?: { stamina: number; focus: number };
  spent?: { stamina: boolean; focus: boolean };
  persona: string;
  tacticalGoal: string;
  gold: number;
}

export interface PartySessionStoryArc {
  arc_id: string;
  thread_id?: number;
  inciting_incident: string;
  hookSummary?: string;
  directorSource?: "ollama" | "procedural";
  spotlightedNpcs?: string[];
  spotlightedProps?: string[];
  active_phase: number;
  resolved?: boolean;
  resolution?: string;
  decisiveSuccessCount?: number;
  beats: Array<{ phase: number; objective: string; discovery_method: string }>;
}

export interface PartySessionState {
  active: boolean;
  cellId: number;
  rx: number;
  ry: number;
  z: number;
  locationTitle?: string;
  openingScene?: string;
  openingSceneContext?: string;
  round: number;
  encounterRound?: number | undefined;
  encounterSeconds?: number | undefined;
  turnIndex: number;
  members: PartySessionMember[];
  activeStoryArc?: PartySessionStoryArc;
  history: Array<{
    round: number;
    turn: number;
    characterId?: number;
    characterName: string;
    dialogue: string;
    action: string;
    resolvedIntent?: {
      category: string;
      verb: string;
      targetId: string;
      targetName: string;
      statUsed: string;
    };
    systemLog?: string;
    rollOutcome: any;
    narrative: string;
    npcTargetName?: string | null;
    npcDialogue?: string | null;
    success: boolean;
    threadResolution?: any;
    storyChanges?: string[];
    aiContext?: {
      openingScene?: string;
      tableFeed?: string[];
      tacticalSight: string;
      visibleNpcs: string[];
      visibleProps: string[];
    };
    gmContext?: string | null;
  }>;
}

export const INITIAL_MEMBERS: PartySessionMember[] = [
  {
    id: 101,
    name: "Harrow Grist",
    role: "Vanguard / Trench Veteran",
    species: "Boar",
    pos: [124, 134],
    color: "#f59e0b",
    badge: "H",
    weapon: "Spiked Trench Cleaver",
    weaponStat: "might",
    armor: "Boar-Hide Scalemail",
    hp: 44,
    maxHp: 44,
    composure: 28,
    maxComposure: 28,
    stamina: 6,
    maxStamina: 6,
    focus: 8,
    maxFocus: 8,
    persona: "Gruff, weathered veteran of the Caldera trenches. Blunt-spoken, watches out for companions, dislikes corruption and unnecessary cruelty, and reads situations pragmatically.",
    tacticalGoal: "Direct and protective: steps up when companions are threatened, sizes up physical danger, and prefers straightforward answers over courtly riddles.",
    gold: 50
  },
  {
    id: 102,
    name: "Lyra Swift-Feather",
    role: "Aerial Scout / Marksman",
    species: "Osprey",
    pos: [132, 138],
    color: "#38bdf8",
    badge: "L",
    weapon: "Recurve Composite Bow",
    weaponStat: "awareness",
    armor: "Reinforced Plume-Vest",
    hp: 30,
    maxHp: 30,
    composure: 24,
    maxComposure: 24,
    stamina: 8,
    maxStamina: 8,
    focus: 9,
    maxFocus: 9,
    persona: "Sharp-eyed scout from Skyroost. Observant, patient, quiet unless she spots something out of place in the layout or crowd.",
    tacticalGoal: "Observant and cautious: tracks sightlines, exits, nervous body language, and inconsistencies in how people behave.",
    gold: 50
  },
  {
    id: 103,
    name: "Orlo Mind-Weaver",
    role: "Aether Scholar / Historian",
    species: "Red Panda",
    pos: [122, 140],
    color: "#a855f7",
    badge: "O",
    weapon: "Resonance Conduit Staff",
    weaponStat: "knowledge",
    armor: "Warded Ley-Silk Vestments",
    hp: 26,
    maxHp: 26,
    composure: 34,
    maxComposure: 34,
    stamina: 4,
    maxStamina: 4,
    focus: 12,
    maxFocus: 12,
    persona: "Curious, soft-spoken scholar from Peculiurus Spire. Polite with locals, fascinated by local customs, trade ledgers, inscriptions, and Ley anomalies.",
    tacticalGoal: "Inquisitive and measured: asks thoughtful questions, examines unusual mechanisms or markings, and connects regional rumors.",
    gold: 50
  },
  {
    id: 104,
    name: "Vespera Velvet-Paws",
    role: "Negotiator / Fixer",
    species: "Fox",
    pos: [128, 132],
    color: "#10b981",
    badge: "V",
    weapon: "Twin Shadow-Forged Daggers",
    weaponStat: "finesse",
    armor: "Supple Shadow-Leathers",
    hp: 28,
    maxHp: 28,
    composure: 32,
    maxComposure: 32,
    stamina: 7,
    maxStamina: 7,
    focus: 10,
    maxFocus: 10,
    persona: "Charming, worldly fixer who understands how townsfolk, smugglers, and watch captains actually keep books and cut deals.",
    tacticalGoal: "Social and streetwise: trades banter, offers coin or favors when useful, and tests alibis without tipping her hand.",
    gold: 50
  }
];

export function createInitialPartySessionState(): PartySessionState {
  return {
    active: false,
    cellId: 30627,
    rx: 50,
    ry: 50,
    z: 0,
    round: 1,
    encounterRound: 0,
    encounterSeconds: 0,
    turnIndex: 0,
    members: JSON.parse(JSON.stringify(INITIAL_MEMBERS)),
    history: []
  };
}

/**
 * SEPARATE STORY DIRECTOR AI:
 * Uses narrative reasoning over real sector assets, open threads, recent world events,
 * and burg economy to interconnect them into grounded Story Points (beats & hook).
 * Read-only on dice, mechanics, stats, HP, and world state.
 */
export async function reasonSessionStoryArc(input: {
  cellId: number;
  rx: number;
  ry: number;
  z: number;
  locationTitle: string;
  burgStats?: { name?: string; food?: number; wealth?: number; unrest?: number; crime_rate?: number } | null;
  activeThread?: { id: number; question: string; stakes: string; actor_ids?: string[] } | null;
  recentEvents: Array<{ type?: string; message?: string; tier?: string }>;
  sectorNpcs: Array<{ id: string; name: string; role: string; disposition: number; lifeStory?: string[] | undefined; want?: string | undefined; flaw?: string | undefined }>;
  sectorProps: Array<{ id: string; name: string; description?: string | undefined; tags: string[] }>;
  moonPhase?: string | undefined;
  activeFlow?: string | undefined;
}): Promise<PartySessionStoryArc> {
  const realNpcs = input.sectorNpcs.slice(0, 8);
  const realProps = input.sectorProps.slice(0, 8);
  const realNpcNames = new Set(realNpcs.map((n) => n.name));
  const realPropNames = new Set(realProps.map((p) => p.name));

  const filterRealNames = (arr: any, allowed: Set<string>) =>
    Array.isArray(arr)
      ? arr.map((x) => String(x || "").trim()).filter((x) => x && allowed.has(x)).slice(0, 4)
      : [];

  const calmDistrict =
    !input.activeThread &&
    (input.burgStats?.unrest ?? 0) < 35 &&
    (input.burgStats?.crime_rate ?? 0) < 35 &&
    (input.burgStats?.food ?? 1200) >= 900;

  const fallbackLeadNpc = realNpcs[0]?.name;
  const fallbackLeadProp = realProps[0]?.name;
  const fallbackArc: PartySessionStoryArc = input.activeThread
    ? {
        arc_id: `thread_${input.activeThread.id}`,
        thread_id: input.activeThread.id,
        inciting_incident: input.activeThread.stakes,
        hookSummary: `${input.activeThread.stakes}${fallbackLeadNpc ? ` ${fallbackLeadNpc} may know more about what is unfolding around ${fallbackLeadProp || input.locationTitle}.` : ""}`,
        directorSource: "procedural",
        spotlightedNpcs: fallbackLeadNpc ? [fallbackLeadNpc] : [],
        spotlightedProps: fallbackLeadProp ? [fallbackLeadProp] : [],
        active_phase: 1,
        resolved: false,
        beats: [
          { phase: 1, objective: input.activeThread.question, discovery_method: "Observe the scene, speak with locals, and inspect relevant landmarks." },
          { phase: 2, objective: `Uncover who or what is behind the matter near ${fallbackLeadProp || input.locationTitle}.`, discovery_method: "Follow leads gathered from witnesses or clues." },
          { phase: 3, objective: `Resolve ${input.activeThread.question}`, discovery_method: "Intervene, negotiate, or confront the root cause." }
        ]
      }
    : {
        arc_id: `local_${input.cellId}_${input.rx}_${input.ry}`,
        inciting_incident: calmDistrict
          ? `The district of ${input.locationTitle} appears peaceful on the surface, with locals tending daily trade and gossip.`
          : `Quiet strain lingers across ${input.locationTitle} beneath recent local events.`,
        hookSummary: calmDistrict
          ? `Routine trade and quiet chatter fill ${input.locationTitle}${fallbackLeadNpc ? `, with ${fallbackLeadNpc} tending affairs near ${fallbackLeadProp || "the square"}` : ""}.`
          : `Locals in ${input.locationTitle} are guarded after recent events${fallbackLeadNpc ? `, especially around ${fallbackLeadNpc}` : ""}.`,
        directorSource: "procedural",
        spotlightedNpcs: fallbackLeadNpc ? [fallbackLeadNpc] : [],
        spotlightedProps: fallbackLeadProp ? [fallbackLeadProp] : [],
        active_phase: 1,
        beats: [
          {
            phase: 1,
            objective: fallbackLeadNpc
              ? `Orient in ${input.locationTitle} and learn what concerns ${fallbackLeadNpc} or other locals.`
              : `Survey ${input.locationTitle} and get the lay of the land.`,
            discovery_method: "Conversation, observation, and exploration."
          },
          {
            phase: 2,
            objective: `Follow up on whatever lead or arrangement emerges around ${fallbackLeadProp || input.locationTitle}.`,
            discovery_method: "Investigate or assist where appropriate."
          }
        ]
      };

  if (llmDisabled() || (realNpcs.length === 0 && realProps.length === 0)) {
    return fallbackArc;
  }

  const eventsSummary = input.recentEvents.length > 0
    ? input.recentEvents.slice(0, 6).map((e) => `- [${e.tier || "LOG"}] ${e.message}`).join("\n")
    : "- No unusual local incidents recorded recently.";

  const npcsSummary = realNpcs.length > 0
    ? realNpcs.map((n) => `- ${n.name} (${n.role}${n.want ? `, wants: ${n.want}` : ""}${n.lifeStory?.[0] ? `, background: ${n.lifeStory[0]}` : ""})`).join("\n")
    : "- None";

  const propsSummary = realProps.length > 0
    ? realProps.map((p) => `- ${p.name}${p.description && p.description !== p.name ? ` (${p.description})` : ""}`).join("\n")
    : "- None";

  const prompt = `You are the Story Director AI for Ostraka (separate from the GM and combat rules).
Your job is ONLY to reason across these real simulation facts and interconnect them into grounded Story Points for this sector.

LOCATION: ${input.locationTitle} (Cell #${input.cellId}, sector ${input.rx},${input.ry}, z=${input.z})
ECONOMY / STATE: ${input.burgStats ? `Unrest ${input.burgStats.unrest ?? 0}/100, Food ${input.burgStats.food ?? 500}, Crime ${input.burgStats.crime_rate ?? 0}` : "Frontier"}
ATMOSPHERE: Moon=${input.moonPhase || "Unknown"}, Flow=${input.activeFlow || "None"}
${input.activeThread ? `ACTIVE WORLD THREAD (#${input.activeThread.id}):
- Question: ${input.activeThread.question}
- Stakes: ${input.activeThread.stakes}` : "ACTIVE WORLD THREAD: None (Do NOT invent fake disasters or monsters if the town is calm—find a grounded human/local hook or quiet tension from real residents and events.)"}

RECENT SIMULATION EVENTS:
${eventsSummary}

REAL NPCS HERE:
${npcsSummary}

REAL PROPS / LANDMARKS HERE:
${propsSummary}

RULES:
1. Reference ONLY real people listed in REAL NPCS HERE and real places/objects in REAL PROPS / LANDMARKS HERE. Never invent characters, items, or rooms.
2. You cannot roll dice, set difficulty numbers, change HP, or dictate player/GM actions—output ONLY plot structure.
3. Keep plot hooks grounded to the sector's actual mood: peaceful if calm, tense if an active thread or high unrest exists.

Return valid JSON only:
{
  "hookSummary": "1-2 vivid sentences connecting real events/thread/people into what is happening beneath the surface here",
  "spotlightedNpcs": ["exact NPC name from list"],
  "spotlightedProps": ["exact Prop name from list"],
  "beats": [
    { "phase": 1, "objective": "initial discovery or social lead naming a real NPC or prop", "discovery_method": "how the party naturally learns or notices this" },
    { "phase": 2, "objective": "follow-up complication or next real target", "discovery_method": "how it advances" },
    { "phase": 3, "objective": "climactic resolution or decision", "discovery_method": "what brings closure" }
  ]
}`;

  try {
    const raw = await ollamaGenerate(prompt, {
      system: "You are a narrative Story Director AI. Interconnect real facts into grounded TTRPG plot beats. Output JSON only.",
      json: true,
      temperature: 0.45,
      maxTokens: 320,
      timeoutMs: 45000
    });
    if (!raw) return fallbackArc;
    const clean = raw.replace(/```json|```/gi, "").trim();
    const parsed = JSON.parse(clean);
    const parsedBeats = Array.isArray(parsed?.beats)
      ? parsed.beats
          .filter((b: any) => b && typeof b.objective === "string" && b.objective.trim())
          .map((b: any, i: number) => ({
            phase: i + 1,
            objective: String(b.objective).trim(),
            discovery_method: String(b.discovery_method || "Observe, talk, or investigate.").trim()
          }))
      : [];

    if (parsedBeats.length === 0 || !parsed?.hookSummary) return fallbackArc;

    // Preserve canonical thread question in beat 1 when an open world thread drives the arc
    if (input.activeThread && parsedBeats[0]) {
      parsedBeats[0].objective = input.activeThread.question;
    }

    const spotsNpc = filterRealNames(parsed.spotlightedNpcs, realNpcNames);
    const spotsProp = filterRealNames(parsed.spotlightedProps, realPropNames);

    return {
      ...fallbackArc,
      hookSummary: String(parsed.hookSummary).trim(),
      directorSource: "ollama",
      spotlightedNpcs: spotsNpc.length > 0 ? spotsNpc : (fallbackArc.spotlightedNpcs ?? []),
      spotlightedProps: spotsProp.length > 0 ? spotsProp : (fallbackArc.spotlightedProps ?? []),
      beats: parsedBeats.slice(0, 4)
    };
  } catch {
    return fallbackArc;
  }
}

/**
 * SEPARATE STORY DIRECTOR PLOT ADVANCEMENT:
 * Evaluates whether the latest GM-resolved turn genuinely advanced the active plot beat.
 * Cannot modify dice, HP, or entity states—only updates story phase/notes.
 */
export async function evaluateStoryPlotProgress(input: {
  arc: PartySessionStoryArc | undefined;
  characterName: string;
  action: string;
  narrative: string;
  success: boolean;
  storyChanges: string[];
}): Promise<{ advancePhase: boolean; nextPhase?: number; plotNote?: string }> {
  const { arc, characterName, action, narrative, success, storyChanges } = input;
  if (!arc || arc.resolved || !success) return { advancePhase: false };
  const currentIdx = Math.max(0, (arc.active_phase || 1) - 1);
  const currentBeat = arc.beats[currentIdx];
  const nextBeat = arc.beats[currentIdx + 1];
  if (!currentBeat || !nextBeat) return { advancePhase: false };

  if (llmDisabled()) {
    const objWords = currentBeat.objective.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const hitBeat = objWords.some((w) => `${action} ${narrative}`.toLowerCase().includes(w)) || storyChanges.length > 0;
    return hitBeat
      ? { advancePhase: true, nextPhase: currentIdx + 2, plotNote: `Story Beat ${currentIdx + 1} fulfilled → Phase ${currentIdx + 2}: ${nextBeat.objective}` }
      : { advancePhase: false };
  }

  try {
    const prompt = `Story Director Plot Check (read-only over rules/dice).
Current Beat (Phase ${currentBeat.phase}): ${currentBeat.objective}
Next Beat (Phase ${nextBeat.phase}): ${nextBeat.objective}
Turn Result: ${characterName} succeeded at "${action}".
Outcome: ${narrative}
State Changes: ${storyChanges.length > 0 ? storyChanges.join("; ") : "None"}

Did this turn materially accomplish or uncover enough of the Current Beat to move the story into Phase ${nextBeat.phase}? Reply JSON only: {"advance": true|false, "note": "brief 1-sentence plot progression note if true"}`;

    const raw = await ollamaGenerate(prompt, {
      system: "You are the Story Director deciding if a story beat is complete. Output JSON only.",
      json: true,
      temperature: 0.2,
      maxTokens: 90,
      timeoutMs: 25000
    });
    if (!raw) return { advancePhase: false };
    const parsed = JSON.parse(raw.replace(/```json|```/gi, "").trim());
    if (parsed?.advance === true) {
      return {
        advancePhase: true,
        nextPhase: currentIdx + 2,
        plotNote: String(parsed.note || `Story moved to Phase ${currentIdx + 2}: ${nextBeat.objective}`).trim()
      };
    }
  } catch {}
  return { advancePhase: false };
}

/**
 * Generates an autonomous party member's unscripted TTRPG response via Ollama.
 * Receives ONLY what a human player at the table receives: their Character Sheet,
 * what they visibly perceive on the map, the GM's Opening Scene, and the recent table log.
 * Zero DM spoilers and zero behavioral railroading instructions.
 */
export async function fetchOllamaPlayerIntent(
  member: PartySessionMember,
  sceneProps: Array<{ id: string; name: string; hp: number; maxHp: number; tags: string[]; description?: string | undefined; pos?: [number, number] | undefined }>,
  sceneNPCs: Array<{ id: string; name: string; role: string; disposition: number; weapon?: string | undefined; tags: string[]; pos?: [number, number] | undefined }>,
  tacticalSight: string,
  openingScene: string | undefined,
  recentChronicle: string[],
  locationTitle?: string
): Promise<{ dialogue: string; action: string }> {
  const distSq = (pos?: [number, number]) => pos ? (pos[0] - member.pos[0]) ** 2 + (pos[1] - member.pos[1]) ** 2 : 999999;

  const visibleProps = [...sceneProps]
    .sort((a, b) => distSq(a.pos) - distSq(b.pos))
    .slice(0, 8);

  const visibleNPCs = [...sceneNPCs]
    .sort((a, b) => distSq(a.pos) - distSq(b.pos))
    .slice(0, 8);

  const propsSummary = visibleProps.length > 0
    ? visibleProps.map(p => {
        const distM = p.pos ? `${Math.round(Math.hypot(p.pos[0] - member.pos[0], p.pos[1] - member.pos[1]) * 0.5)}m away` : "nearby";
        const cond = p.hp <= 0 ? "broken" : p.tags.includes("locked") ? "locked" : p.tags.includes("opened") ? "open" : "intact";
        return `- ${p.name} (${cond}, ${distM})`;
      }).join('\n')
    : "- Open ground (no notable objects nearby)";

  const npcsSummary = visibleNPCs.length > 0
    ? visibleNPCs.map(n => {
        const distM = n.pos ? `${Math.round(Math.hypot(n.pos[0] - member.pos[0], n.pos[1] - member.pos[1]) * 0.5)}m away` : "nearby";
        const demeanor = n.disposition < 0 ? "wary/tense" : n.disposition > 0 ? "friendly" : "calm/minding their business";
        const gear = n.weapon && !/unarmed/i.test(n.weapon) ? `, carrying ${n.weapon}` : "";
        return `- ${n.name} (${n.role}, ${demeanor}${gear}, ${distM})`;
      }).join('\n')
    : "- Nobody else is visible nearby";

  const tableFeed = [
    ...(openingScene ? [`[GM Opening Scene]: ${openingScene}`] : []),
    ...recentChronicle.slice(-6)
  ];

  const prompt = `You are playing a character in a dark low-fantasy tabletop RPG (B.R.U.T.A.L., Ostraka).
Respond naturally in character to the Game Master's scene and what is happening at the table right now—just like a human player playing at the table.

YOUR CHARACTER SHEET:
- Name: ${member.name} (${member.species} ${member.role})
- Gear: ${member.weapon} (primary stat: ${member.weaponStat.toUpperCase()}), ${member.armor}
- Status: HP ${member.hp}/${member.maxHp}, Composure ${member.composure}/${member.maxComposure}, Stamina ${member.stamina}/${member.maxStamina}, Focus ${member.focus}/${member.maxFocus}
- Personality & Background: ${member.persona}
- Usual Demeanor: ${member.tacticalGoal}

WHERE YOU ARE & WHAT YOU SEE:
Location: ${locationTitle || "Sector Map"}
${tacticalSight}

People Visible Nearby:
${npcsSummary}

Landmarks & Objects Visible Nearby:
${propsSummary}

THE GAME TABLE SO FAR (GM Narration & What Just Happened):
${tableFeed.length > 0 ? tableFeed.join('\n') : "You have just arrived and are looking around."}

How does ${member.name} respond? Share what your character says out loud (to companions, someone nearby, or muttering) and what action they attempt next (speaking, asking, observing, moving, inspecting, assisting, defending, etc.—whatever genuinely fits the moment and your character).
Output ONLY valid JSON with two string fields:
{
  "dialogue": "what ${member.name} says out loud",
  "action": "I ..."
}`;

  const text = await ollamaGenerateStrict(prompt, { stage: "party_intent", json: true, temperature: 0.7, maxTokens: 160, timeoutMs: 60000 });
  const raw = String(text || "").trim();

  let dialogue = "";
  let action = "";

  try {
    const clean = raw.replace(/```json|```/gi, "").trim();
    const parsed = JSON.parse(clean);
    if (typeof parsed.dialogue === "string") dialogue = parsed.dialogue.trim();
    if (typeof parsed.action === "string") action = parsed.action.trim();
  } catch {
    const dMatch = raw.match(/\*{0,2}Dialogue\*{0,2}:\s*["“]?([^"”\n]+)["”]?/i);
    if (dMatch?.[1]) dialogue = dMatch[1].trim();
    const aMatch = raw.match(/\*{0,2}Action\*{0,2}:\s*([^\n]+)/i);
    if (aMatch?.[1]) action = aMatch[1].trim();
  }

  if (!action) {
    throw new LlmError("party_intent", `Ollama returned no usable action for ${member.name}: ${raw.slice(0, 180)}`, 502);
  }
  if (!action.toLowerCase().startsWith("i ")) {
    action = "I " + action;
  }
  if (!dialogue) {
    throw new LlmError("party_intent", `Ollama returned no usable dialogue for ${member.name}: ${raw.slice(0, 180)}`, 502);
  }

  return { dialogue, action };
}
