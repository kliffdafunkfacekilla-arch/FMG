/**
 * Component 1 (Rule 6): Intent & target parser translating player free-text into a structured B.R.U.T.A.L. action.
 */
import { LlmError } from "../../llm.js";
import type { TaggedObject } from "../TagMatrixEngine.js";
import type { InjectedNPC } from "../WhatElseStoryEngine.js";
import type { ActionCategory, ModelCaller, ParsedIntent, StrictModelCaller } from "./types.js";

const TARGET_STOP_WORDS = new Set([
  "the", "a", "an", "of", "in", "to", "for", "with", "on", "at", "from", "by", "about",
  "this", "that", "here", "there", "near", "local", "old", "stone", "wooden", "iron",
]);

function resolveMatchedTarget(
  actionText: string,
  spokenDialogue: string | undefined,
  activeProps: Map<string, TaggedObject>,
  activeNPCs: Map<string, InjectedNPC>,
  llmTargetId?: string
): { id: string; name: string } | null {
  const combinedLower = `${actionText || ""} ${spokenDialogue || ""}`.toLowerCase();
  const textTokens = new Set(combinedLower.split(/[^a-z0-9']+/).filter((w) => w.length >= 3));
  const allEntities: Array<{ id: string; name: string; role?: string }> = [
    ...Array.from(activeNPCs.values()).map((n) => ({ id: n.id, name: n.name, role: n.role })),
    ...Array.from(activeProps.values()).map((p) => ({ id: p.id, name: p.name })),
  ];

  // 1. Exact full-name substring or >=2 significant-token overlap
  let bestMatch: { id: string; name: string; score: number } | null = null;
  for (const ent of allEntities) {
    const entLower = ent.name.toLowerCase();
    if (entLower && combinedLower.includes(entLower)) {
      const score = entLower.length + 100;
      if (!bestMatch || score > bestMatch.score) bestMatch = { id: ent.id, name: ent.name, score };
      continue;
    }
    const entTokens = entLower
      .split(/[^a-z0-9']+/)
      .filter((w) => w.length >= 3 && !TARGET_STOP_WORDS.has(w));
    const overlap = entTokens.filter((t) => textTokens.has(t)).length;
    if (overlap >= 2) {
      const score = overlap * 10 - Math.abs(entTokens.length - overlap);
      if (!bestMatch || score > bestMatch.score) bestMatch = { id: ent.id, name: ent.name, score };
    }
  }
  if (bestMatch) return { id: bestMatch.id, name: bestMatch.name };

  // 2. Valid LLM-selected target ID from available sector targets (handles pronouns/role references like "the guard")
  if (llmTargetId) {
    const npc = activeNPCs.get(llmTargetId);
    if (npc) return { id: npc.id, name: npc.name };
    const prop = activeProps.get(llmTargetId);
    if (prop) return { id: prop.id, name: prop.name };
  }

  // 3. Single-token unique match on distinctive name/role words (>=4 chars) when unambiguous
  const uniqueMatches = allEntities.filter((ent) => {
    const tokens = `${ent.name} ${ent.role || ""}`
      .toLowerCase()
      .split(/[^a-z0-9']+/)
      .filter((tok) => tok.length >= 4 && !TARGET_STOP_WORDS.has(tok));
    return tokens.some((tok) => textTokens.has(tok));
  });
  if (uniqueMatches.length === 1) {
    return { id: uniqueMatches[0]!.id, name: uniqueMatches[0]!.name };
  }
  return null;
}

export async function parsePlayerIntent(params: {
  actionText: string;
  spokenDialogue?: string | undefined;
  recentContext?: string[] | undefined;
  strictLlm: boolean;
  activeProps: Map<string, TaggedObject>;
  activeNPCs: Map<string, InjectedNPC>;
  callModel: ModelCaller;
  callModelStrict: StrictModelCaller;
}): Promise<ParsedIntent> {
  const { actionText, spokenDialogue, recentContext, strictLlm, activeProps, activeNPCs, callModel, callModelStrict } = params;
  const text = String(actionText || "").trim();
  const availableTargets = [
    ...Array.from(activeProps.values()).map(p => ({ id: p.id, name: p.name, tags: Array.from(p.tags) })),
    ...Array.from(activeNPCs.values()).map(n => ({ id: n.id, name: n.name, role: n.role, tags: n.tags }))
  ];

  const recentNote = recentContext && recentContext.length > 0
    ? `Recent Conversation/Actions:\n${recentContext.slice(-3).join("\n")}\n`
    : "";
  const prompt = `${recentNote}Available Sector Targets: ${JSON.stringify(availableTargets)}
${spokenDialogue ? `Player Spoken Words: "${spokenDialogue}"\n` : ""}Player Action: "${text}"
Parse the action into JSON. Pick the exact matching id from Available Sector Targets when acting on or speaking to someone/something there. Output ONLY valid JSON with keys:
{
  "category": "COMBAT|MAGIC|SOCIAL|SUBTERFUGE|EXPLORATION|SURVIVAL",
  "verb": "SLASH|STAB|SMASH|CAST_FIRE|CAST_LIGHTNING|IGNITE|TALK|PERSUADE|INTIMIDATE|BRIBE|DECEIVE|SNEAK|PICK_LOCK|UNLOCK|INSPECT|SEARCH|REST|FORAGE|HARVEST|GATHER|HUNT|TRACK|FIELD_DRESS|BUTCHER|COOK|BREW|USE_ITEM",
  "targetId": "<matching target id or empty>",
  "targetName": "<target name>",
  "statUsed": "might|endurance|finesse|reflex|vitality|fortitude|knowledge|logic|awareness|intuition|charm|willpower"
}`;

  try {
    const systemPrompt = "You are an exact intent parser for a dark fantasy RPG engine. Output only JSON.";
    const raw = strictLlm
      ? await callModelStrict("intent_parse", [{ role: "user", parts: [{ text: prompt }] }], systemPrompt, 400, 0.1)
      : await callModel([{ role: "user", parts: [{ text: prompt }] }], systemPrompt, 400, 0.1);

    if (raw) {
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Intent parser returned non-object JSON");
      }
      const category: ActionCategory = parsed.category || "CREATIVE_CHECK";
      const isCombat = category === "COMBAT";
      const verb = (parsed.verb || "CUSTOM_CHECK").toUpperCase();

      const resolved = resolveMatchedTarget(
        text,
        spokenDialogue,
        activeProps,
        activeNPCs,
        typeof parsed.targetId === "string" ? parsed.targetId : undefined
      );

      return {
        category,
        verb,
        targetId: resolved ? resolved.id : "",
        targetName: resolved ? resolved.name : "Surroundings",
        statUsed: parsed.statUsed || "intuition",
        isCombat
      };
    }
  } catch (e: any) {
    if (strictLlm) {
      if (e instanceof LlmError) throw e;
      throw new LlmError("intent_parse", `Intent parser failed to produce valid JSON: ${e?.message || String(e)}`, 502);
    }
    console.warn("[BrutalGM] Intent parser fallback:", e);
  }

  // Heuristic Fallback
  const lower = `${text} ${spokenDialogue || ""}`.toLowerCase();
  // The verb comes from what the player does, not who they address: blank out the names of people in the
  // scene first, or "I talk with Volf Grey-Pelt" reads as field-dressing a pelt. (`lower` keeps the names
  // for target matching below.)
  let verbText = lower;
  for (const n of activeNPCs.values()) {
    const name = String(n.name || "").toLowerCase().trim();
    if (name.length >= 3) verbText = verbText.split(name).join(" ");
  }

  // Helper for boundary-safe keyword matching
  const hasWord = (...words: string[]) => words.some(w => new RegExp(`\\b${w}\\b`, "i").test(verbText));

  // Explicit combat check to avoid attacking innocent bystanders
  const isExplicitAttack = hasWord("attack", "slash", "strike", "stab", "shoot", "smash", "kill", "thrust", "cleave", "behead");

  let category: ActionCategory = isExplicitAttack ? "COMBAT" : "CREATIVE_CHECK";
  let verb = isExplicitAttack ? "SLASH" : "CUSTOM_CHECK";
  let statUsed = isExplicitAttack ? "might" : "intuition";

  if (hasWord("play", "lute", "flute", "song", "sing", "dance", "perform", "poem", "recite", "ballad", "melody", "lullaby")) {
    category = "CREATIVE_CHECK";
    verb = "PERFORM";
    statUsed = "charm";
  } else if (hasWord("use", "apply", "drink", "consume", "eat", "swallow", "potion", "salve", "poultice", "draught") && (hasWord("ration", "salve", "potion", "draught", "meat", "herb") || hasWord("use", "drink", "eat"))) {
    category = "SURVIVAL";
    verb = "USE_ITEM";
    statUsed = "vitality";
  } else if (hasWord("forage", "harvest", "gather", "botany", "flora", "herbs", "herb", "mushrooms", "roots")) {
    category = "SURVIVAL";
    verb = "FORAGE";
    statUsed = "awareness";
  } else if (hasWord("butcher", "field dress", "dress", "skin", "carcass", "pelt", "flesh", "gut")) {
    category = "SURVIVAL";
    verb = "FIELD_DRESS";
    statUsed = "finesse";
  } else if (hasWord("hunt", "track", "stalk")) {
    category = "SURVIVAL";
    verb = "HUNT";
    statUsed = "awareness";
  } else if (hasWord("cook", "roast", "bake", "fry")) {
    category = "SURVIVAL";
    verb = "COOK";
    statUsed = "vitality";
  } else if (hasWord("brew", "concoct", "distill")) {
    category = "SURVIVAL";
    verb = "BREW";
    statUsed = "knowledge";
  } else if (hasWord("rest", "sleep", "camp", "bivouac", "nap") && !hasWord("wrestle", "forest", "crested", "arrest", "chest")) {
    category = "SURVIVAL";
    verb = "REST";
    statUsed = "vitality";
  } else if (hasWord("talk", "speak", "converse", "negotiate", "chat", "greet", "hail") || (hasWord("ask") && !hasWord("cask", "flask", "mask", "task"))) {
    category = "SOCIAL";
    verb = "TALK";
    statUsed = "charm";
  } else if (hasWord("bribe") || (hasWord("pay") && !hasWord("spray"))) {
    category = "SOCIAL";
    verb = "BRIBE";
    statUsed = "charm";
  } else if (hasWord("intimidate", "threaten", "scare", "bully", "interrogate")) {
    category = "SOCIAL";
    verb = "INTIMIDATE";
    statUsed = "might";
  } else if (hasWord("pray", "meditate", "commune", "channel", "invoke")) {
    category = "MAGIC";
    verb = "CHANNEL_CHAOS";
    statUsed = "willpower";
  } else if (hasWord("fire", "burn", "ignite", "torch", "fireball")) {
    category = "MAGIC";
    verb = "IGNITE";
    statUsed = "intuition";
  } else if (hasWord("lightning", "shock", "electric", "spark", "zap")) {
    category = "MAGIC";
    verb = "CAST_LIGHTNING";
    statUsed = "intuition";
  } else if (hasWord("freeze", "frost", "ice", "chill")) {
    category = "MAGIC";
    verb = "CAST_ICE";
    statUsed = "intuition";
  } else if (hasWord("sneak", "shadow", "creep", "skulk", "hide")) {
    category = "SUBTERFUGE";
    verb = "SNEAK";
    statUsed = "finesse";
  } else if (hasWord("lock", "lockpick", "pick") && !hasWord("pickpocket")) {
    category = "SUBTERFUGE";
    verb = "PICK_LOCK";
    statUsed = "finesse";
  } else if (hasWord("search", "inspect", "examine", "look", "study", "read", "scrutinize", "scan", "scout", "climb", "survey", "watch")) {
    category = "EXPLORATION";
    verb = "SEARCH";
    statUsed = "awareness";
  } else if (hasWord("cross", "ford", "traverse", "leap", "jump", "fly", "dash", "swim") && (hasWord("river", "flow", "torrent", "cataract", "chasm", "water", "ford", "current", "chaos", "vein", "strand", "ribbon", "stones", "airship", "skyship") || verbText.includes("ford") || verbText.includes("flow"))) {
    category = "EXPLORATION";
    verb = "CROSS_CHAOS_FLOW";
    statUsed = hasWord("fly", "airship", "skyship") ? "logic" : (hasWord("leap", "jump", "dash", "sprint") ? "reflex" : "endurance");
  }

  const matchedTarget = resolveMatchedTarget(text, spokenDialogue, activeProps, activeNPCs);

  return {
    category,
    verb,
    targetId: matchedTarget ? matchedTarget.id : "",
    targetName: matchedTarget ? matchedTarget.name : "Surroundings",
    statUsed,
    isCombat: category === "COMBAT"
  };
}
