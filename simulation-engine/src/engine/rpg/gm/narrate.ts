/**
 * Component 3 (Rule 6): Visual tactical sight, rumor-grounded NPC dialogue, and budgeted StoryContext turn narration.
 */
import type { Pool } from "pg";
import { LlmError } from "../../llm.js";
import { visibleTags } from "../../facts/tagRegistry.js";
import { buildStoryContext, renderStoryContext } from "../../story/context.js";
import type { TaggedObject } from "../TagMatrixEngine.js";
import type { InjectedNPC, SectorContext } from "../WhatElseStoryEngine.js";
import type {
  ActionInput,
  ModelCaller,
  ParsedIntent,
  SocialDialogueRequest,
  StrictModelCaller,
} from "./types.js";

export function generateTacticalVisualSight(
  playerPos: [number, number],
  activeProps: Map<string, TaggedObject>,
  activeNPCs: Map<string, InjectedNPC>,
  grid?: number[] | Uint8Array,
  zLayer: number = 0
): string {
  const [px, py] = playerPos;
  const visualNotes: string[] = [];

  if (zLayer === 1) {
    visualNotes.push("Vantage: Elevated wooden lofts / parapet catwalk with drops into open space below.");
  } else if (zLayer === -1) {
    visualNotes.push("Vantage: Damp subterranean sewer flume / cavern vault beneath heavy stone arches.");
  } else {
    visualNotes.push("Vantage: Surface ground level among urban quays and cobblestone lanes.");
  }

  if (grid && grid.length >= 256 * 256) {
    const getTile = (x: number, y: number) => {
      if (x < 0 || x >= 256 || y < 0 || y >= 256) return 0;
      return grid[y * 256 + x];
    };

    const underfoot = getTile(Math.floor(px), Math.floor(py)) ?? 0;
    const tileName = (t: number) => {
      switch (t) {
        case 1: return "packed flagstone / timber floor";
        case 2: return "flowing water canal / flume";
        case 3: return "earthen lane / cave trail";
        case 4: return "worn cobblestone pavement";
        case 5: return "heavy masonry stone wall (full cover)";
        case 6: return "solid bedrock / reinforced masonry";
        case 7: return "iron portcullis grating / spiked barrier";
        case 8: return "brazier / forge / torch station";
        default: return "open ground / clear pathway";
      }
    };

    visualNotes.push(`Immediate Ground: Standing upon ${tileName(underfoot)} at grid coordinate (${Math.floor(px)}, ${Math.floor(py)}).`);

    const north = getTile(Math.floor(px), Math.floor(py - 5));
    const south = getTile(Math.floor(px), Math.floor(py + 5));
    const east = getTile(Math.floor(px + 5), Math.floor(py));
    const west = getTile(Math.floor(px - 5), Math.floor(py));

    if (north === 5 || north === 6 || north === 7) visualNotes.push(`North (5m): ${tileName(north)} blocks direct advance.`);
    if (south === 5 || south === 6 || south === 7) visualNotes.push(`South (5m): ${tileName(south)} blocks direct advance.`);
    if (east === 5 || east === 6 || east === 7) visualNotes.push(`East (5m): ${tileName(east)} blocks direct advance.`);
    if (west === 5 || west === 6 || west === 7) visualNotes.push(`West (5m): ${tileName(west)} blocks direct advance.`);

    if (north === 2 || south === 2 || east === 2 || west === 2) {
      visualNotes.push(`Water Hazard: Churning canal water within 5m.`);
    }
  }

  const propSightings: string[] = [];
  for (const [, prop] of activeProps.entries()) {
    const [tx, ty] = prop.pos || [128, 128];
    const dist = Math.hypot(tx - px, ty - py);
    const distMeters = Math.round(dist * 0.5);
    const dirX = tx > px ? "East" : tx < px ? "West" : "";
    const dirY = ty > py ? "South" : ty < py ? "North" : "";
    const bearing = `${dirY}${dirX}` || "underfoot";

    const stateDesc = prop.hp <= 0 ? "DESTROYED/SHATTERED" : prop.tags.has("opened") ? "OPENED" : prop.tags.has("locked") ? "LOCKED" : "INTACT";
    propSightings.push(`- ${prop.name} (${stateDesc}, HP: ${prop.hp}/${prop.maxHp}): ${distMeters}m to the ${bearing}. Direct line of sight.`);
  }
  if (propSightings.length > 0) {
    visualNotes.push("Visible Props in Sight:\n" + propSightings.join("\n"));
  }

  const npcSightings: string[] = [];
  for (const [, npc] of activeNPCs.entries()) {
    const [nx, ny] = npc.pos || [128, 128];
    const dist = Math.hypot(nx - px, ny - py);
    const distMeters = Math.round(dist * 0.5);
    const dirX = nx > px ? "East" : nx < px ? "West" : "";
    const dirY = ny > py ? "South" : ny < py ? "North" : "";
    const bearing = `${dirY}${dirX}` || "at close quarters";

    npcSightings.push(`- ${npc.name} (${npc.role}, ${npc.hp <= 0 ? "UNCONSCIOUS" : "ACTIVE"}): ${distMeters}m to the ${bearing}. Stance: ${npc.disposition >= 0 ? "Watchful" : "Hostile/Wary"}.`);
  }
  if (npcSightings.length > 0) {
    visualNotes.push("Visible Entities in Sight:\n" + npcSightings.join("\n"));
  }

  return visualNotes.join("\n");
}

export async function synthesizeNpcDialogue(params: {
  pool: Pool;
  activeContext: SectorContext | null;
  req: SocialDialogueRequest;
  strictLlm: boolean;
  callModel: ModelCaller;
  callModelStrict: StrictModelCaller;
  onContextReady?: ((summary: string) => void) | undefined;
}): Promise<string> {
  const { pool, activeContext, req, strictLlm, callModel, callModelStrict } = params;
  const {
    speakerName,
    npcName,
    npcRole,
    npcFaction,
    targetNPC,
    targetFactionRep,
    actionText,
    spokenDialogue,
    recentContext,
    hit,
    socialOutcomeNote,
    isMoraleBroken
  } = req;

  // Build plain character identity without injecting raw #tags or bureaucratic faction names into ordinary townsfolk.
  const isGenericFaction = !npcFaction || /^(civilian|neutral|townsfolk|none|provincial sovereignty)$/i.test(npcFaction.trim());
  const isOfficialRole = /\b(guard|warden|sentinel|captain|inquisitor|mandate|cult|syndicate|noble|magistrate)\b/i.test(npcRole);
  const factionLine = (!isGenericFaction || isOfficialRole) && npcFaction
    ? `\nAffiliation: ${npcFaction}`
    : "";

  const cleanTags = visibleTags(targetNPC?.tags || [])
    .map((t) => String(t).replace(/^#/, "").trim())
    .filter((t) => t && !/^(humanoid|npc|line_|citizen|worker|adult)/i.test(t))
    .slice(0, 6);

  const locationName = (activeContext as any)?.burgName || activeContext?.biomeName || "this district";

  let localContextNotes = "";
  try {
    const localBurgId = activeContext?.burg?.burg_id ?? null;
    if (localBurgId) {
      const eventsRes = await pool.query(
        `SELECT message FROM sim_events WHERE burg_id = $1 ORDER BY id DESC LIMIT 2`,
        [localBurgId]
      );
      if (eventsRes.rows.length > 0) {
        localContextNotes = `\nThings you have heard around town recently:\n${eventsRes.rows.map((r: any) => `- ${r.message}`).join("\n")}`;
      }
    }
  } catch {}

  const motiveStr = targetNPC?.want || targetNPC?.flaw || targetNPC?.lineWontCross
    ? `${targetNPC.want ? `\nWhat you want: ${targetNPC.want}` : ""}${targetNPC.flaw ? `\nYour flaw: ${targetNPC.flaw}` : ""}${targetNPC.lineWontCross ? `\nLine you won't cross: ${targetNPC.lineWontCross}` : ""}`
    : "";

  const lifeStr = targetNPC?.lifeStory?.length
    ? `\nYour personal background:\n${targetNPC.lifeStory.map((l) => `- ${l}`).join("\n")}`
    : "";

  const disp = targetNPC ? targetNPC.disposition : (hit ? 1 : -1);
  const moodDesc = isMoraleBroken
    ? "shaken, rattled, and backing down"
    : disp <= -1
      ? "guarded, tense, or hostile"
      : disp >= 1
        ? "receptive and warming up"
        : "cautious and practical";

  const repNote = targetFactionRep !== 0
    ? ` You already feel ${targetFactionRep > 0 ? "favorable" : "suspicious"} toward them based on past dealings.`
    : "";

  const recentExchange = recentContext && recentContext.length > 0
    ? `\nWHAT JUST HAPPENED IN THIS SCENE:\n${recentContext.slice(-5).join("\n")}`
    : "";

  const outcomePlain = isMoraleBroken
    ? "Their pressure broke through your defenses and left you rattled."
    : hit
      ? (/trauma/i.test(socialOutcomeNote)
          ? "Their pressure unsettled you and put you on edge."
          : "Their approach landed well and felt convincing.")
      : "Their words didn't convince or rattle you.";

  const who = speakerName || "A traveler";
  const spokenLine = spokenDialogue?.trim() ? `"${spokenDialogue.trim()}"` : `(no spoken words — only: "${actionText}")`;

  const dialoguePrompt = `CHARACTER INFO:
Name: ${npcName}
Role: ${npcRole} in ${locationName}${factionLine}
Current demeanor: ${moodDesc}.${repNote}${cleanTags.length > 0 ? `\nNotable traits: ${cleanTags.join(", ")}` : ""}${motiveStr}${lifeStr}${localContextNotes}
${recentExchange}

RIGHT NOW:
${who} steps up and interacts with you.
- What ${who} did: "${actionText}"
- What ${who} said to you: ${spokenLine}
- How it lands on you: ${outcomePlain}

Speak 1-2 sentences directly back to ${who} inside quotation marks, staying strictly in character as ${npcName} and grounded in this exact scene.`;

  const dialogueSystem = "You are roleplaying a grounded character in a dark low-fantasy tabletop RPG. Output only 1-2 sentences of natural spoken dialogue inside quotation marks—never narrate stage directions or game mechanics.";
  const dialogueRes = strictLlm
    ? await callModelStrict("npc_dialogue", [{ role: "user", parts: [{ text: dialoguePrompt }] }], dialogueSystem, 140, 0.7)
    : await callModel([{ role: "user", parts: [{ text: dialoguePrompt }] }], dialogueSystem, 140, 0.7);

  return dialogueRes || (hit
    ? `"${npcName} nods slowly. 'Alright—if you mean to help around here, keep your voice down and tell me plainly what you need.'"`
    : `"${npcName} tightens their jaw and shakes their head. 'Save your breath, traveler. I have nothing for you.'"`
  );
}

export async function synthesizeTurnNarration(params: {
  pool: Pool;
  activeContext: SectorContext | null;
  activeProps: Map<string, TaggedObject>;
  activeNPCs: Map<string, InjectedNPC>;
  input: ActionInput;
  player: any;
  playerId: number;
  intent: ParsedIntent;
  playerRoll: number;
  playerStatVal: number;
  dcOrDefenderRoll: number;
  difference: number;
  hit: boolean;
  injuryPoints: number;
  detailedRollOutcome: any;
  lootAwarded?: { gold: number; item?: string | undefined } | undefined;
  inCharacterDialogue?: string | undefined;
  systemLog: string;
  customNarrative?: string | undefined;
  strictLlm: boolean;
  callModel: ModelCaller;
  callModelStrict: StrictModelCaller;
  onContextReady?: ((summary: string) => void) | undefined;
}): Promise<string> {
  const {
    pool,
    activeContext,
    activeProps,
    activeNPCs,
    input,
    player,
    playerId,
    intent,
    playerRoll,
    playerStatVal,
    dcOrDefenderRoll,
    difference,
    hit,
    injuryPoints,
    detailedRollOutcome,
    lootAwarded,
    inCharacterDialogue,
    systemLog,
    customNarrative,
    strictLlm,
    callModel,
    callModelStrict,
    onContextReady,
  } = params;

  let recentMemoriesContext = "";
  try {
    const narrCellId = Number(activeContext?.cellId || 0);
    if (narrCellId > 0) {
      const storyCtx = await buildStoryContext(
        pool,
        {
          cellId: narrCellId,
          rx: Number(activeContext?.rx ?? 50),
          ry: Number(activeContext?.ry ?? 50),
          z: Number(input.zLayer ?? activeContext?.z ?? 0),
        },
        { playerId },
        { tokenBudget: 1200 }
      );
      recentMemoriesContext = `WORLD & STORY CONTEXT:\n${renderStoryContext(storyCtx)}\n`;
    } else {
      const memRes = await pool.query(
        `SELECT summary FROM sim_gm_memories WHERE player_id = $1 ORDER BY id DESC LIMIT 3`,
        [playerId]
      );
      if (memRes.rows.length > 0) {
        recentMemoriesContext = `Recent Historical Memory Traces:\n${memRes.rows.map((r: any) => `- ${r.summary}`).reverse().join("\n")}\n`;
      }
    }
  } catch {}

  const pPos = input.playerPos || [128, 128];
  const distSq = (pos?: [number, number]) => {
    if (!pos) return 999999;
    return (pos[0] - pPos[0]) ** 2 + (pos[1] - pPos[1]) ** 2;
  };

  const relevantProps = Array.from(activeProps.values())
    .sort((a, b) => (a.id === intent.targetId ? -1 : b.id === intent.targetId ? 1 : distSq(a.pos) - distSq(b.pos)))
    .slice(0, 5);
  const scenePropsStr = relevantProps
    .map(p => `- ${p.name} (HP: ${p.hp}/${p.maxHp}${p.tags.has("locked") ? ", Locked" : ""}${p.tags.has("opened") ? ", Opened" : ""})`)
    .join("\n");

  const formatObservableStates = (raw?: string[]) => {
    const obs = visibleTags(raw || [])
      .filter((t) => t.startsWith("#") && !/^#(Line_|Want_|Flaw_|Cultist|SpyRing|PlotClueCarrier|NarrativeTarget)/i.test(t))
      .map((t) => t.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())
      .slice(0, 4);
    return obs.length > 0 ? `, State: ${obs.join(", ")}` : "";
  };

  const relevantNPCs = Array.from(activeNPCs.values())
    .sort((a, b) => (a.id === intent.targetId ? -1 : b.id === intent.targetId ? 1 : distSq(a.pos) - distSq(b.pos)))
    .slice(0, 5);
  const sceneNPCsStr = relevantNPCs
    .map(n => `- ${n.name} (${n.role}, Disposition: ${n.disposition >= 0 ? "Neutral/Friendly" : "Hostile/Suspicious"}, HP: ${n.hp}/${n.maxHp}${formatObservableStates(n.tags)})`)
    .join("\n");

  const tacticalVisualContext = generateTacticalVisualSight(
    pPos,
    activeProps,
    activeNPCs,
    input.grid,
    input.zLayer || 0
  );

  const burgTitle = (activeContext as any)?.burgName ? `Burg of ${(activeContext as any).burgName}` : "Urban Sector";
  const playerSpokenWords = input.spokenDialogue?.trim();
  const recentSceneContext = input.recentContext && input.recentContext.length > 0
    ? `RECENT SCENE & CONVERSATION:\n${input.recentContext.slice(-4).join("\n")}\n\n`
    : "";
  const storyPointsBlock = input.storyPoints
    ? `\nREAD-ONLY STORY POINTS (GM can observe only, NEVER alter or resolve):\n- Hook: ${input.storyPoints.hook || "Local scene"}\n- Current Beat (Phase ${input.storyPoints.phase}): ${input.storyPoints.objective}${input.storyPoints.spotlightedNpcs?.length ? `\n- Spotlighted NPCs: ${input.storyPoints.spotlightedNpcs.join(", ")}` : ""}${input.storyPoints.spotlightedProps?.length ? `\n- Spotlighted Props: ${input.storyPoints.spotlightedProps.join(", ")}` : ""}\n`
    : "";
  const shownRoll = detailedRollOutcome?.attackerRoll ?? playerRoll;
  const shownStat = detailedRollOutcome?.attackerStatVal ?? playerStatVal;
  const shownTotal = detailedRollOutcome?.attackerTotal ?? (shownRoll + shownStat + (detailedRollOutcome?.attackerMod ?? 0));
  const shownDefense = detailedRollOutcome?.defenderTotal ?? dcOrDefenderRoll;
  const worldTagBlock = activeContext?.worldTagContext?.promptSummary
    ? `\n${activeContext.worldTagContext.promptSummary}\n`
    : "";

  const narrativePrompt = `${recentMemoriesContext}${recentSceneContext}LOCATION: ${burgTitle} (Cell #${activeContext?.cellId || "Unknown"})
TACTICAL SIGHT:
${tacticalVisualContext}

ALLOWED PROPS (STRICT — mention no unlisted objects):
${scenePropsStr || "None"}
ALLOWED NPCS (STRICT — mention no unlisted persons):
${sceneNPCsStr || "None"}
${storyPointsBlock}${worldTagBlock}
ACTOR: ${player.name} (${player.species || "traveller of unknown kin"})
SPOKEN WORDS: ${playerSpokenWords ? `"${playerSpokenWords}"` : "None"}
ACTION: "${input.actionText}"
NPC ALREADY SAID TO PLAYER (rendered separately; DO NOT re-quote or contradict): ${inCharacterDialogue ? `"${inCharacterDialogue}"` : "None"}

OUTCOME (FIXED — DO NOT ALTER): ${intent.category} (${intent.verb}) on '${intent.targetName}' | Roll ${shownRoll} + Stat ${shownStat}${detailedRollOutcome?.attackerMod ? ` + Mod ${detailedRollOutcome.attackerMod}` : ""} = ${shownTotal} vs ${shownDefense} -> ${hit ? "SUCCESS" : "FAILED"} (Margin ${difference >= 0 ? "+" : ""}${difference})
DAMAGE/LOOT: ${injuryPoints > 0 ? `${injuryPoints} damage` : "0 damage"}${lootAwarded ? `, Loot: ${JSON.stringify(lootAwarded)}` : ""}
NOTES: ${systemLog || "None"}`;
  onContextReady?.(`${recentMemoriesContext}${storyPointsBlock}${worldTagBlock}LOCATION: ${burgTitle} (Cell #${activeContext?.cellId || "Unknown"})\nTACTICAL SIGHT:\n${tacticalVisualContext}`.trim());

  const gmInstruction = `You are the Game Master narrating a dark low-fantasy tabletop RPG (B.R.U.T.A.L., Ostraka).
Write ONLY 2 to 4 crisp in-world sentences describing the immediate outcome of ${player.name}'s turn.

STRICT 'BETWEEN THE LINES' RULES:
1. Mention ONLY places, buildings, props, items, and people present in ALLOWED PROPS, ALLOWED NPCS, or NOTES. NEVER invent extra rooms, furniture, ropes, candles, hidden caches, or unlisted strangers.
2. Do NOT repeat, paraphrase, or invent spoken quotes (quotation marks) when NPC ALREADY SAID TO PLAYER is shown above—their spoken reply is already printed separately. Describe only physical demeanor, expression, movement, and environmental consequences.
3. Accept OUTCOME and READ-ONLY STORY POINTS as fixed truth. Never invent dice numbers, override success/failure, or unilaterally resolve plot points.
4. Stay strictly in-world as GM narrator—never break character, summarize the prompt, or print numbered choice menus.`;

  const rawNarrative = customNarrative || (strictLlm
    ? await callModelStrict(
        "gm_narration",
        [{ role: "user", parts: [{ text: narrativePrompt }] }],
        gmInstruction,
        220,
        0.4
      )
    : await callModel(
        [{ role: "user", parts: [{ text: narrativePrompt }] }],
        gmInstruction,
        220,
        0.4
      ));
  const looksMeta = !rawNarrative || /\b(it seems (that )?you'?ve|to progress the story|choose one of the following|to proceed, i'?ll summarize|what would you like to do)\b/i.test(rawNarrative);
  if (strictLlm && !customNarrative && looksMeta) {
    throw new LlmError(
      "gm_narration",
      `GM model broke character with meta-assistant output instead of in-world narration: "${String(rawNarrative || "").slice(0, 140)}"`,
      502
    );
  }
  const npcReplyBit = inCharacterDialogue ? ` ${inCharacterDialogue}` : "";
  return (!looksMeta && rawNarrative) ? rawNarrative : (hit
    ? `${player.name} acts on ${intent.targetName} (${intent.verb.toLowerCase().replace(/_/g, " ")}) and succeeds.${npcReplyBit}`
    : `${player.name} presses ${intent.targetName}, but the attempt falls short (${shownTotal} vs ${shownDefense}).${npcReplyBit}`);
}

/**
 * Generates the grounded GM Opening Scene (Round 0 Arrival) before Turn 1.
 * Reads ONLY real sector assets and the Story Director's read-only Story Points,
 * keeping narration strictly "between the lines".
 */
export async function synthesizeOpeningScene(params: {
  activeContext: SectorContext | null;
  activeProps: Map<string, TaggedObject>;
  activeNPCs: Map<string, InjectedNPC>;
  partyPos: [number, number];
  grid?: number[] | Uint8Array | undefined;
  zLayer?: number | undefined;
  storyPoints?: {
    hook?: string | undefined;
    incitingIncident?: string | undefined;
    objective?: string | undefined;
    spotlightedNpcs?: string[] | undefined;
    spotlightedProps?: string[] | undefined;
  } | undefined;
  strictLlm?: boolean | undefined;
  callModel: ModelCaller;
  callModelStrict: StrictModelCaller;
}): Promise<{ openingScene: string; openingSceneContext: string }> {
  const { activeContext, activeProps, activeNPCs, partyPos, grid, zLayer = 0, storyPoints, strictLlm, callModel, callModelStrict } = params;
  const distSq = (pos?: [number, number]) => (!pos ? 999999 : (pos[0] - partyPos[0]) ** 2 + (pos[1] - partyPos[1]) ** 2);

  const visibleProps = Array.from(activeProps.values())
    .sort((a, b) => distSq(a.pos) - distSq(b.pos))
    .slice(0, 8);
  const visibleNpcs = Array.from(activeNPCs.values())
    .filter((n) => n.alive !== false)
    .sort((a, b) => distSq(a.pos) - distSq(b.pos))
    .slice(0, 8);

  const propsBlock = visibleProps.length > 0
    ? visibleProps.map((p) => `- ${p.name} (${p.tags.has("locked") ? "Locked" : p.tags.has("opened") ? "Opened" : "Intact"}${p.description && p.description !== p.name ? `, ${p.description}` : ""})`).join("\n")
    : "- Open ground (no major landmarks nearby)";

  const npcsBlock = visibleNpcs.length > 0
    ? visibleNpcs.map((n) => {
        const mood = (n.disposition ?? 0) < 0 ? "Wary/Tense" : (n.disposition ?? 0) > 0 ? "Friendly/Open" : "Calm/Occupied";
        const gear = n.equippedWeapon && !/unarmed/i.test(n.equippedWeapon) ? `, visibly carrying ${n.equippedWeapon}` : "";
        const obs = visibleTags(n.tags || [])
          .filter((t) => t.startsWith("#") && !/^#(Line_|Want_|Flaw_|Cultist|SpyRing|PlotClueCarrier|NarrativeTarget)/i.test(t))
          .map((t) => t.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase())
          .slice(0, 3);
        const stateBit = obs.length > 0 ? `, Observable signs: ${obs.join(", ")}` : "";
        return `- ${n.name} (${n.role}, Demeanor: ${mood}${gear}${stateBit})`;
      }).join("\n")
    : "- No other people visible in immediate sight";

  const visualSight = generateTacticalVisualSight(partyPos, activeProps, activeNPCs, grid, zLayer);
  const burgTitle = (activeContext as any)?.burgName
    ? `${(activeContext as any).burgName}`
    : activeContext?.biomeName || `Sector #${activeContext?.cellId || "Unknown"}`;
  const moonInfo = activeContext?.moonPhase
    ? `Cruorbus (${activeContext.moonPhase}${activeContext.activeFlow ? `, Flow of ${activeContext.activeFlow}` : ""})`
    : "Overcast sky";

  const storySection = storyPoints
    ? `READ-ONLY STORY POINTS (from separate Story Director — NEVER alter, reveal secrets directly, or resolve):
- Situation Hook: ${storyPoints.hook || storyPoints.incitingIncident || "Calm district routine."}
- Current Beat: ${storyPoints.objective || "Observe the sector."}${storyPoints.spotlightedNpcs?.length ? `\n- Key Characters in Scene: ${storyPoints.spotlightedNpcs.join(", ")}` : ""}${storyPoints.spotlightedProps?.length ? `\n- Key Landmarks/Props: ${storyPoints.spotlightedProps.join(", ")}` : ""}`
    : "READ-ONLY STORY POINTS: Peaceful arrival; let the party orient themselves.";

  const openingWorldTagBlock = activeContext?.worldTagContext?.promptSummary
    ? `\n${activeContext.worldTagContext.promptSummary}`
    : "";

  const contextPacket = `LOCATION: ${burgTitle} (Cell #${activeContext?.cellId || "Unknown"}, Z=${zLayer})
ATMOSPHERE: ${moonInfo}${activeContext?.isFamine ? ", noticeable food scarcity" : ""}${activeContext?.isWarzone ? ", tense wartime watch" : ""}${openingWorldTagBlock}
TACTICAL SIGHT:
${visualSight}

ALLOWED PROPS / LANDMARKS:
${propsBlock}

ALLOWED NPCS IN SIGHT:
${npcsBlock}

${storySection}`;

  const systemInstruction = `You are the Game Master opening a tabletop RPG session (B.R.U.T.A.L. in Ostraka).
Set the opening arrival scene in 3 to 4 vivid, concrete sentences so the players understand where they are standing, who and what is visibly in front of them, and what immediate tension, rumor, or activity draws their eye.

STRICT 'BETWEEN THE LINES' RULES:
1. Mention ONLY locations, landmarks, props, and NPCs listed in ALLOWED PROPS / LANDMARKS and ALLOWED NPCS IN SIGHT. NEVER invent unlisted rooms, furniture, ropes, items, extra crowds, or ungrounded facts.
2. Treat READ-ONLY STORY POINTS strictly as behind-the-scenes guidance: foreshadow observable signs (e.g., guarded expressions, commotion near a landmark, someone watching a doorway) WITHOUT dumping spoilers or resolving anything.
3. End with "What do you do?" (no numbered menus, no dice or stats, no deciding what any player character does).`;

  const rawScene = strictLlm
    ? await callModelStrict("gm_opening", [{ role: "user", parts: [{ text: contextPacket }] }], systemInstruction, 220, 0.4)
    : await callModel([{ role: "user", parts: [{ text: contextPacket }] }], systemInstruction, 220, 0.4);

  const trimmed = String(rawScene || "").trim();
  const leadNpc = visibleNpcs[0];
  const leadProp = visibleProps[0];
  const fallback = `You arrive in ${burgTitle} beneath ${moonInfo}. Nearby stands ${leadProp ? leadProp.name : "the weathered street"}${leadNpc ? `, while ${leadNpc.name} (${leadNpc.role}) goes about nearby` : ""}. ${storyPoints?.hook || storyPoints?.incitingIncident || "The air carries quiet tension as locals go about their watch."} What do you do?`;

  return {
    openingScene: trimmed && trimmed.length >= 25 ? trimmed : fallback,
    openingSceneContext: contextPacket
  };
}
