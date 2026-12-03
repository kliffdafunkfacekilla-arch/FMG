/**
 * Pure Unified Tag-Collision Macro & Citizen Step (Zero DB/UI imports — Rule 8).
 *
 * 1. Runs G1 inline `@exp:` / `@cd:` decay across all marked citizens and cells.
 * 2. Runs Citizen / Ground tag meetings (`resolveTagMeetings` at `scale: "citizen"`).
 * 3. Runs Global / Abstract tag meetings (`resolveTagMeetings` at `scale: "global"`).
 */

import type { Delta } from "../../deltas/types.js";
import { FAMINE_FOOD_THRESHOLD, factTags } from "../../facts/facts.js";
import { formatCooldownMarker, formatExpiryMarker, parsePairCooldowns } from "../../facts/tagRegistry.js";
import {
  countDurableStateTags,
  decayTags,
  resolveTagMeetings,
  visibleTags,
  withTagLifecycle,
  type SalientStoryProposal,
  type TagEnvironment,
  type TagMeetingCandidate,
  type TagParticipant,
} from "../../tags/tagInteractionEngine.js";
import type {
  TagCollisionBurg,
  TagCollisionCitizen,
  TagCollisionLifeRecord,
  TagCollisionLinkUpdate,
  TagCollisionsOutput,
  TagCollisionsSnapshot,
} from "./types.js";

function deriveProfessionTags(profession: string): string[] {
  const p = profession.toLowerCase();
  const out: string[] = [];
  if (/merchant|trader|peddler|hawker|purveyor|chandler/.test(p)) out.push("#Merchant");
  if (/caravan|teamster|carter/.test(p)) out.push("#CaravanMaster");
  if (/farm|herder|shepherd|miller|baker|harvester/.test(p)) out.push("#Farmer");
  if (/smith|armorer|foundry|forge|mason|carpenter/.test(p)) out.push("#Blacksmith");
  if (/innkeeper|taverner|brewer|vintner|cook|ostler/.test(p)) out.push("#Innkeeper");
  if (/watch|guard|soldier|sentry|marshal|bailiff|constable/.test(p)) out.push("#Watchman", "#Watch");
  if (/warden/.test(p)) out.push("#Warden");
  if (/priest|monk|nun|chaplain|acolyte|friar|cleric/.test(p)) out.push("#Priest");
  if (/scholar|scribe|alchemist|apothecary|physician|librarian/.test(p)) out.push("#Scholarly");
  if (/thief|cutpurse|pickpocket|burglar|footpad/.test(p)) out.push("#Thief");
  if (/smuggler|fence|racketeer|bandit|outlaw/.test(p)) out.push("#Smuggler");
  if (/scout|hunter|trapper|ranger/.test(p)) out.push("#Scout");
  return out;
}

function deriveTemperTag(temper: string): string | null {
  switch (temper.toUpperCase()) {
    case "GREEDY": return "#Greedy";
    case "VENGEFUL": return "#Vengeful";
    case "COMPASSIONATE": return "#Compassionate";
    case "DESPERATE": return "#Desperate";
    case "CURIOUS": return "#Curious";
    case "SCHOLARLY": return "#Scholarly";
    case "FANATICAL": return "#Fanatical";
    case "STOIC": return "#Stoic";
    default: return null;
  }
}

function buildCitizenParticipant(
  c: TagCollisionCitizen,
  burg: TagCollisionBurg,
  tick: number
): TagParticipant {
  const raw = [...c.rawTraits];
  const vis = new Set(visibleTags(raw));

  for (const pt of deriveProfessionTags(c.profession)) {
    if (!vis.has(pt)) {
      raw.push(pt);
      vis.add(pt);
    }
  }
  const tTag = deriveTemperTag(c.temper);
  if (tTag && !vis.has(tTag)) {
    raw.push(tTag);
    vis.add(tTag);
  }

  // Default marital baseline if no relationship state tag has been persisted yet
  if (!vis.has("#Married") && !vis.has("#Courting") && !vis.has("#Widowed") && !vis.has("#Single")) {
    raw.push("#Single");
    vis.add("#Single");
  }

  // Contextual prosperity / debt / tavern mood hooks derived from real burg state
  if (burg.wealth >= 4500 && (vis.has("#Merchant") || vis.has("#CaravanMaster") || c.isParagon) && !vis.has("#InDebt") && !vis.has("#Prosperous")) {
    raw.push("#Prosperous");
    vis.add("#Prosperous");
  } else if ((burg.unrest >= 45 || burg.food < 400) && (vis.has("#Desperate") || vis.has("#Farmer")) && !vis.has("#Prosperous") && !vis.has("#InDebt")) {
    raw.push("#InDebt");
    vis.add("#InDebt");
  }

  if (((c.citizenId + tick) % 11 === 0) && (vis.has("#Vengeful") || vis.has("#Innkeeper") || burg.unrest >= 35) && !vis.has("#Drunk")) {
    for (const m of withTagLifecycle(["#Drunk"], tick)) raw.push(m);
  }

  const durableCount = countDurableStateTags(c.rawTraits);
  return {
    id: `citizen:${c.citizenId}`,
    kind: "citizen",
    numericId: c.citizenId,
    name: c.name,
    role: c.profession,
    rawTags: raw,
    isParagon: c.isParagon,
    isNotable: c.isNotable,
    tieCount: durableCount,
    lineWontCross: vis.has("#Compassionate") || vis.has("#Stoic") ? "innocent harm" : null,
  };
}

export function stepTagCollisions(
  snap: TagCollisionsSnapshot,
  opts?: { random?: (() => number) | undefined }
): TagCollisionsOutput {
  const random = opts?.random ?? Math.random;
  const deltas: Delta[] = [];
  const proposals: SalientStoryProposal[] = [];
  const linkUpdates: TagCollisionLinkUpdate[] = [];
  const lifeEvents: TagCollisionLifeRecord[] = [];

  // Working copy of cell tags so decay -> citizen -> global passes compose cleanly within one tick
  const workingCellTags = new Map<number, string[]>();
  for (const [cid, tags] of snap.cellTagsByCell.entries()) {
    workingCellTags.set(cid, [...tags]);
  }

  // --------------------------------------------------------------------------
  // 1. G1 Tag Decay Pass (Cells + Marked Citizens) BEFORE new collisions fire
  // --------------------------------------------------------------------------
  for (const cid of Array.from(workingCellTags.keys()).sort((a, b) => a - b)) {
    const raw = workingCellTags.get(cid)!;
    const dec = decayTags(raw, snap.tick);
    if (dec.remove.length > 0) {
      deltas.push({ kind: "tags.remove", target: { kind: "cell", cellId: cid }, tags: dec.remove });
    }
    if (dec.add.length > 0) {
      deltas.push({ kind: "tags.add", target: { kind: "cell", cellId: cid }, tags: dec.add });
    }
    if (dec.remove.length > 0 || dec.add.length > 0) {
      const rmSet = new Set(dec.remove);
      const next = raw.filter((t) => !rmSet.has(t));
      for (const a of dec.add) if (!next.includes(a)) next.push(a);
      if (next.length > 0) workingCellTags.set(cid, next);
      else workingCellTags.delete(cid);
    }
  }

  const decayedTraitsByCit = new Map<number, string[]>();
  for (const c of snap.citizensNeedingDecay) {
    const dec = decayTags(c.rawTraits, snap.tick);
    if (dec.remove.length > 0) {
      deltas.push({ kind: "tags.remove", target: { kind: "citizen", citizenId: c.citizenId }, tags: dec.remove });
    }
    if (dec.add.length > 0) {
      deltas.push({ kind: "tags.add", target: { kind: "citizen", citizenId: c.citizenId }, tags: dec.add });
    }
    if (dec.remove.length > 0 || dec.add.length > 0) {
      const rmSet = new Set(dec.remove);
      const next = c.rawTraits.filter((t) => !rmSet.has(t));
      for (const a of dec.add) if (!next.includes(a)) next.push(a);
      decayedTraitsByCit.set(c.citizenId, next);
    }
  }

  // --------------------------------------------------------------------------
  // 2. Citizen / Ground LOD Tag Meetings (daily evaluation with @cd:SOCIAL)
  // --------------------------------------------------------------------------
  const sortedBurgs = [...snap.burgs].sort((a, b) => a.burgId - b.burgId);
  const socialCooledThisTick = new Set<number>();
  for (const burg of sortedBurgs) {
    if ((burg.popNull || 0) + (burg.popAttuned || 0) <= 0) continue;

    const cits = snap.citizensByBurg.get(burg.burgId);
    if (!cits || cits.length < 2) continue;

    const eligibleCits = cits.filter((c) => {
      const updatedRaw = decayedTraitsByCit.get(c.citizenId) ?? c.rawTraits;
      const socialUntil = parsePairCooldowns(updatedRaw).get("SOCIAL:0") ?? 0;
      return socialUntil <= snap.tick;
    });
    if (eligibleCits.length < 2) continue;

    const participants = eligibleCits.map((c) => {
      const updatedRaw = decayedTraitsByCit.get(c.citizenId);
      return buildCitizenParticipant(updatedRaw ? { ...c, rawTraits: updatedRaw } : c, burg, snap.tick);
    });
    const citNameById = new Map<number, string>(cits.map((c) => [c.citizenId, c.name]));

    // Pair up to 2 deterministic meetings in this town today
    const meetings: TagMeetingCandidate[] = [];
    const offset = snap.tick % participants.length;
    const p0 = participants[offset]!;
    const p1 = participants[(offset + 1) % participants.length]!;
    meetings.push({ actorA: p0, actorB: p1, scale: "citizen" });

    if (participants.length >= 4) {
      const p2 = participants[(offset + 2) % participants.length]!;
      const p3 = participants[(offset + 3) % participants.length]!;
      meetings.push({ actorA: p2, actorB: p3, scale: "citizen" });
    }

    const derived = factTags({
      food: burg.food,
      wealth: burg.wealth,
      unrest: burg.unrest,
      pop_null: burg.popNull,
      pop_attuned: burg.popAttuned,
    });
    const cellRaw = workingCellTags.get(burg.cellId) || [];
    const cellVis = new Set(visibleTags(cellRaw));
    const shockTags = [
      "#BlackMarketGrain",
      "#BreachedVault",
      "#ChaosDesecrated",
      "#DroughtStricken",
      "#FloodedTerrain",
      "#BlizzardGrounded",
      "#StormDisplaced",
      "#WildfireInferno",
    ].filter((t) => cellVis.has(t));
    const worldTags: string[] = [
      ...derived.econTags,
      ...derived.factionTags,
      ...shockTags,
      ...(cellVis.has("#Famine") && !derived.econTags.includes("#Famine") ? ["#Famine"] : []),
      ...(snap.isChaosPeak ? ["#TheBleed", "#ChaosSurge"] : []),
      ...(snap.isShadowWeek ? ["#ShadowWeek"] : []),
    ];

    const env: TagEnvironment = {
      tick: snap.tick,
      loreDate: snap.loreDate,
      cellId: burg.cellId,
      burgId: burg.burgId,
      burgName: burg.name,
      rawCellTags: cellRaw,
      worldTags,
    };

    const res = resolveTagMeetings(meetings, env, random);
    workingCellTags.set(burg.cellId, res.updatedCellRawTags);

    for (const out of res.outcomes) {
      const citA = out.actorAId.startsWith("citizen:") ? Number(out.actorAId.slice(8)) : 0;
      const citB = out.actorBId.startsWith("citizen:") ? Number(out.actorBId.slice(8)) : 0;

      if (citA > 0) {
        if (out.removeTagsA.length > 0) {
          deltas.push({ kind: "tags.remove", target: { kind: "citizen", citizenId: citA }, tags: out.removeTagsA });
        }
        if (out.addTagsA.length > 0) {
          deltas.push({ kind: "tags.add", target: { kind: "citizen", citizenId: citA }, tags: out.addTagsA });
        }
      }
      if (citB > 0) {
        if (out.removeTagsB.length > 0) {
          deltas.push({ kind: "tags.remove", target: { kind: "citizen", citizenId: citB }, tags: out.removeTagsB });
        }
        if (out.addTagsB.length > 0) {
          deltas.push({ kind: "tags.add", target: { kind: "citizen", citizenId: citB }, tags: out.addTagsB });
        }
      }
      if (out.removeCellTags.length > 0) {
        deltas.push({ kind: "tags.remove", target: { kind: "cell", cellId: burg.cellId }, tags: out.removeCellTags });
      }
      if (out.addCellTags.length > 0) {
        deltas.push({ kind: "tags.add", target: { kind: "cell", cellId: burg.cellId }, tags: out.addCellTags });
      }
      if (out.burgAdjust) {
        deltas.push({
          kind: "burg.adjust",
          burgId: burg.burgId,
          ...out.burgAdjust,
        });
      }
      if (out.event.tier !== "BACKGROUND") {
        deltas.push({
          kind: "event.log",
          tick: snap.tick,
          type: out.event.type,
          message: out.event.message,
          tier: out.event.tier,
          loreDate: snap.loreDate,
          burgId: burg.burgId,
          cellId: burg.cellId,
        });
        const socialCdMarker = formatCooldownMarker("SOCIAL", "0", snap.tick + 2);
        for (const participantId of [citA, citB]) {
          if (participantId > 0 && !socialCooledThisTick.has(participantId)) {
            socialCooledThisTick.add(participantId);
            deltas.push({
              kind: "tags.add",
              target: { kind: "citizen", citizenId: participantId },
              tags: [socialCdMarker],
            });
          }
        }
      }
      if (out.linkChange && citA > 0 && citB > 0) {
        linkUpdates.push({
          citizenAId: citA,
          citizenAName: citNameById.get(citA) || "Citizen",
          citizenBId: citB,
          citizenBName: citNameById.get(citB) || "Citizen",
          relation: out.linkChange.relation,
          trust: out.linkChange.trust,
        });
      }
      for (const le of out.lifeEvents) {
        if (le.numericId && le.numericId > 0) {
          lifeEvents.push({
            citizenId: le.numericId,
            otherCitizenId: le.otherNumericId ?? null,
            burgId: burg.burgId,
            kind: le.kind,
            text: le.text,
          });
        }
      }
    }
    for (const p of res.proposals) {
      if (p.ruleId === "CIT_BLACK_MARKET_GRAIN") {
        p.title = `Black-Market Grain Ring in ${burg.name}`;
        p.tags = ["#BlackMarketGrain", "#Smuggler"];
        p.urgency = burg.food < FAMINE_FOOD_THRESHOLD ? "high" : "normal";
      } else if (p.ruleId === "CIT_DESECRATION_PANIC") {
        p.title = `Shrine Desecration Panic in ${burg.name}`;
        p.tags = ["#ChaosDesecrated", "#Shaken"];
      }
      proposals.push(p);
    }
  }

  // --------------------------------------------------------------------------
  // 3. Global / Macro Abstract LOD Tag Meetings (daily)
  // --------------------------------------------------------------------------
  if (snap.factionPairs.length > 0) {
    const burgById = new Map<number, TagCollisionBurg>(snap.burgs.map((b) => [b.burgId, b]));
    const sampledPairs =
      snap.factionPairs.length <= 6
        ? snap.factionPairs
        : snap.factionPairs.filter((_, idx) => (idx + snap.tick) % 4 === 0).slice(0, 6);

    for (const fp of sampledPairs) {
      const fBurg = burgById.get(fp.frontierBurgId);
      const cellRaw = workingCellTags.get(fp.frontierCellId) || [];
      const cellVis = new Set(visibleTags(cellRaw));
      const warpedTags = Array.from(cellVis).filter((t) => t.startsWith("#Warped_"));
      const hasVergeBleed =
        cellVis.has("#ChaosContagion") ||
        cellVis.has("#AncientWardDischarge") ||
        cellVis.has("#ChimericMonsters") ||
        warpedTags.length > 0;

      const tagsA: string[] = [];
      const tagsB: string[] = [];
      const st = fp.status.toUpperCase();
      if (st === "WAR") {
        tagsA.push("#AtWar");
        tagsB.push("#AtWar");
      } else if (st === "TRUCE" || (fp.tension >= 15 && fp.tension <= 40 && st !== "ALLIED")) {
        tagsA.push("#PeaceTalks");
        tagsB.push("#PeaceTalks");
      }
      if (fp.tension >= 55) tagsA.push("#SpyRing");
      if (snap.isChaosPeak || snap.isShadowWeek || hasVergeBleed || cellVis.has("#BorderSkirmish")) {
        tagsA.push("#ChaosSurge");
      }

      // Pack 2: Tense non-war frontier with Verge chaos bleed emits #BorderSkirmish (@exp: 5)
      if (st !== "WAR" && fp.tension >= 45 && hasVergeBleed && !cellVis.has("#BorderSkirmish")) {
        deltas.push({
          kind: "tags.add",
          target: { kind: "cell", cellId: fp.frontierCellId, zLayer: 0 },
          tags: ["#BorderSkirmish", formatExpiryMarker("#BorderSkirmish", snap.tick + 5)],
        });
      }

      if (fBurg) {
        const dTags = factTags({
          food: fBurg.food,
          wealth: fBurg.wealth,
          unrest: fBurg.unrest,
          pop_null: fBurg.popNull,
          pop_attuned: fBurg.popAttuned,
        });
        tagsB.push(...dTags.econTags, ...dTags.factionTags);
      }
      const forwardedFrontierTags: string[] = [];
      for (const ct of cellVis) {
        if (
          ct === "#TradeEmbargo" ||
          ct === "#EspionageCompromised" ||
          ct === "#ChaosContagion" ||
          ct === "#AncientWardDischarge" ||
          ct === "#AwakenedSparkborn" ||
          ct === "#ChimericMonsters" ||
          ct === "#BorderSkirmish" ||
          ct.startsWith("#Warped_")
        ) {
          tagsB.push(ct);
          forwardedFrontierTags.push(ct);
        }
      }

      const partA: TagParticipant = {
        id: `faction:${fp.factionAId}`,
        kind: "faction",
        numericId: fp.factionAId,
        name: fp.factionAName,
        role: "Sovereign Realm",
        rawTags: tagsA,
        isParagon: true,
      };
      const partB: TagParticipant = {
        id: `faction:${fp.factionBId}`,
        kind: "faction",
        numericId: fp.factionBId,
        name: fp.factionBName,
        role: "Sovereign Realm",
        rawTags: tagsB,
        isParagon: true,
      };

      const env: TagEnvironment = {
        tick: snap.tick,
        loreDate: snap.loreDate,
        cellId: fp.frontierCellId,
        burgId: fp.frontierBurgId,
        burgName: fp.frontierBurgName,
        rawCellTags: cellRaw,
        worldTags: [
          ...(snap.isChaosPeak ? ["#TheBleed", "#ChaosSurge"] : []),
          ...forwardedFrontierTags,
        ],
      };

      const gRes = resolveTagMeetings([{ actorA: partA, actorB: partB, scale: "global" }], env, random);
      workingCellTags.set(fp.frontierCellId, gRes.updatedCellRawTags);

      let skirmishOfficerRef: string | null = null;
      for (const out of gRes.outcomes) {
        if (out.removeCellTags.length > 0) {
          deltas.push({ kind: "tags.remove", target: { kind: "cell", cellId: fp.frontierCellId }, tags: out.removeCellTags });
        }
        if (out.addCellTags.length > 0) {
          deltas.push({ kind: "tags.add", target: { kind: "cell", cellId: fp.frontierCellId }, tags: out.addCellTags });
        }
        if (out.burgAdjust && fp.frontierBurgId > 0) {
          deltas.push({
            kind: "burg.adjust",
            burgId: fp.frontierBurgId,
            ...out.burgAdjust,
          });
        }
        if (out.ruleId === "GLOB_BORDER_SKIRMISH" && fp.frontierBurgId > 0) {
          const frontierCits = snap.citizensByBurg.get(fp.frontierBurgId) || [];
          const officerOrNotable =
            frontierCits.find((c) => c.isNotable || /watch|guard|soldier|officer|captain|warden/i.test(c.profession)) ||
            frontierCits[0];
          if (officerOrNotable) {
            skirmishOfficerRef = `citizen:${officerOrNotable.citizenId}`;
            deltas.push({
              kind: "tags.add",
              target: { kind: "citizen", citizenId: officerOrNotable.citizenId },
              tags: ["#Shaken", formatExpiryMarker("#Shaken", snap.tick + 7)],
            });
          }
        }
        deltas.push({
          kind: "event.log",
          tick: snap.tick,
          type: out.event.type,
          message: out.event.message,
          tier: out.event.tier,
          loreDate: snap.loreDate,
          burgId: fp.frontierBurgId > 0 ? fp.frontierBurgId : undefined,
          cellId: fp.frontierCellId,
          factionId: fp.factionAId,
        });
      }
      for (const p of gRes.proposals) {
        if (p.ruleId === "GLOB_BORDER_SKIRMISH") {
          p.title = `Verge Border Clash near ${fp.frontierBurgName || `Cell #${fp.frontierCellId}`}`;
          p.tags = ["#BorderSkirmish", "#ChaosContagion"];
          p.factionIds = [fp.factionAId, fp.factionBId];
          if (skirmishOfficerRef && !p.actorRefs.includes(skirmishOfficerRef)) {
            p.actorRefs.push(skirmishOfficerRef);
          }
        }
        proposals.push(p);
      }
    }
  }

  return { deltas, proposals, linkUpdates, lifeEvents };
}
