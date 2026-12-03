import type { SeededRng } from "../../core/rules.js";
import type { Delta } from "../../deltas/types.js";
import { formatCooldownMarker, parsePairCooldowns, visibleTags } from "../../facts/tagRegistry.js";
import type {
  InMemoryBurg,
  InMemoryDiplomacy,
  InMemoryFaction,
  InMemoryParagon,
} from "../inMemoryDay/types.js";

export type GovernancePillar =
  | "civil"
  | "financial"
  | "political"
  | "logistical"
  | "analytical"
  | "metaphysical";

const SOVEREIGN_TITLES = new Set([
  "EMPEROR",
  "EMPRESS",
  "HIGH_MATRIARCH",
  "ARCH-DUKE",
  "GRAND_CHIEFTAIN",
  "LORD_PROTECTOR",
  "HIGH_CHANCELLOR",
  "WARLORD",
]);

function extractTraitSet(raw: unknown): Set<string> {
  const out = new Set<string>();
  if (!raw) return out;
  let arr: unknown[] = [];
  if (Array.isArray(raw)) arr = raw;
  else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      return out;
    }
  }
  for (const item of arr) {
    if (typeof item === "string") out.add(item.replace(/^#/, "").toUpperCase());
    else if (item && typeof item === "object" && "name" in item) {
      out.add(String((item as any).name).replace(/^#/, "").toUpperCase());
    }
  }
  return out;
}

export type GovernanceBurgInput = Pick<
  InMemoryBurg,
  "burgId" | "name" | "cellId" | "food" | "wealth" | "unrest" | "crimeRate" | "popNull" | "popAttuned"
>;

function burgPopulation(b: GovernanceBurgInput): number {
  return Math.max(0, Number(b.popNull || 0)) + Math.max(0, Number(b.popAttuned || 0));
}

function findCounselor(paragons: InMemoryParagon[], pillar: GovernancePillar): InMemoryParagon | undefined {
  return paragons.find((p) => String(p.domain || "").toLowerCase() === pillar);
}

/**
 * Pure daily 6-pillar faction governance evaluator (Zero SQL imports).
 * Evaluates Civil, Financial, Political, Logistical, Analytical, and Metaphysical pillars
 * every tick using the sovereign leader, domain counselors, and faction trait fallbacks.
 */
export function evaluateDailyFactionGovernance(params: {
  tick: number;
  loreDate?: string | undefined;
  faction: InMemoryFaction;
  paragons: InMemoryParagon[];
  burgs: GovernanceBurgInput[];
  cellTagsByCellId: Map<number, string[]>;
  diplomacy: InMemoryDiplomacy[];
  rng: SeededRng;
}): Delta[] {
  const { tick, faction, paragons, burgs, cellTagsByCellId, diplomacy } = params;
  if (burgs.length === 0) return [];

  const deltas: Delta[] = [];
  const loreDate = params.loreDate || "Year 1";
  let treasury = Number(faction.treasury ?? 0);

  const leader = paragons.find((p) => SOVEREIGN_TITLES.has(String(p.title || "").toUpperCase()));
  const leaderTraits = extractTraitSet(leader?.traits);
  const sortedBurgs = [...burgs].sort((a, b) => a.burgId - b.burgId);

  const visibleCellTags = (cellId: number): Set<string> => {
    const raw = cellTagsByCellId.get(cellId) || [];
    return new Set(visibleTags(raw));
  };

  // 1. Civil Pillar: deploy civic relief/order if unrest >= 60 or #ChaosDesecrated
  const civilTarget = sortedBurgs.find((b) => {
    const raw = cellTagsByCellId.get(b.cellId) || [];
    const cdUntil = parsePairCooldowns(raw).get("GOV_CIVIL:0") ?? 0;
    if (cdUntil > tick) return false;
    return b.unrest >= 60 || visibleCellTags(b.cellId).has("#ChaosDesecrated");
  });
  if (civilTarget && treasury >= 120) {
    treasury -= 12;
    deltas.push({ kind: "faction.update", factionId: faction.id, treasuryDelta: -12 });
    deltas.push({ kind: "burg.adjust", burgId: civilTarget.burgId, unrest: -4 });
    deltas.push({
      kind: "tags.add",
      target: { kind: "cell", cellId: civilTarget.cellId },
      tags: [formatCooldownMarker("GOV_CIVIL", "0", tick + 4)],
    });
  }

  // 2. Financial Pillar: audit tariffs when #BlackMarketGrain or crimeRate >= 55
  const financialTarget = sortedBurgs.find(
    (b) => b.crimeRate >= 55 || visibleCellTags(b.cellId).has("#BlackMarketGrain")
  );
  if (financialTarget) {
    treasury += 8;
    deltas.push({ kind: "faction.update", factionId: faction.id, treasuryDelta: 8 });
    deltas.push({ kind: "burg.adjust", burgId: financialTarget.burgId, crime: -2, unrest: 1 });
  }

  // 3. Political Pillar: border posture or diplomatic demarche on tense #BorderSkirmish frontiers
  const skirmishBurg = sortedBurgs.find((b) => visibleCellTags(b.cellId).has("#BorderSkirmish"));
  const tensePair = diplomacy.find(
    (d) =>
      d.status !== "WAR" &&
      d.tension >= 45 &&
      (d.factionAId === faction.id || d.factionBId === faction.id)
  );
  if (skirmishBurg && tensePair) {
    const politicalCounselor = findCounselor(paragons, "political");
    const polTraits = extractTraitSet(politicalCounselor?.traits);
    const isAggressive =
      (faction.traitAggression ?? 50) >= 60 ||
      polTraits.has("WARMONGER") ||
      polTraits.has("AGGRESSIVE") ||
      leaderTraits.has("WARMONGER");

    if (!isAggressive) {
      deltas.push({
        kind: "diplomacy.upsert",
        factionAId: tensePair.factionAId,
        factionBId: tensePair.factionBId,
        status: tensePair.status,
        tension: Math.max(0, tensePair.tension - 3),
      });
    } else {
      deltas.push({
        kind: "diplomacy.upsert",
        factionAId: tensePair.factionAId,
        factionBId: tensePair.factionBId,
        status: tensePair.status,
        tension: Math.min(100, tensePair.tension + 2),
      });
      deltas.push({ kind: "burg.adjust", burgId: skirmishBurg.burgId, unrest: -1 });
    }
  }

  // 4. Logistical Pillar: transfer grain from surplus burg (> 12d) to starving burg (< 3d or #Famine)
  const starvingBurg = sortedBurgs.find((b) => {
    const raw = cellTagsByCellId.get(b.cellId) || [];
    const cdUntil = parsePairCooldowns(raw).get("GOV_LOGISTICAL:0") ?? 0;
    if (cdUntil > tick) return false;
    const pop = burgPopulation(b);
    return b.food < Math.max(1, pop) * 3 || visibleCellTags(b.cellId).has("#Famine");
  });
  const surplusBurg = sortedBurgs.find((b) => {
    const pop = burgPopulation(b);
    return b.burgId !== starvingBurg?.burgId && b.food > Math.max(1, pop) * 12 && b.food >= 30;
  });
  if (starvingBurg && surplusBurg && treasury >= 80) {
    treasury -= 5;
    deltas.push({ kind: "faction.update", factionId: faction.id, treasuryDelta: -5 });
    deltas.push({ kind: "burg.adjust", burgId: surplusBurg.burgId, food: -30 });
    deltas.push({ kind: "burg.adjust", burgId: starvingBurg.burgId, food: 30 });
    deltas.push({
      kind: "tags.add",
      target: { kind: "cell", cellId: starvingBurg.cellId },
      tags: [formatCooldownMarker("GOV_LOGISTICAL", "0", tick + 3)],
    });
  }

  // 5. Analytical Pillar: counter-espionage / frontier intel with @cd:INTEL:<cellId>:<tick+7>
  const highTensionExists = diplomacy.some(
    (d) => (d.factionAId === faction.id || d.factionBId === faction.id) && d.tension >= 50
  );
  const compromisedBurg = sortedBurgs.find((b) =>
    visibleCellTags(b.cellId).has("#EspionageCompromised")
  );
  const intelBurg = compromisedBurg || (highTensionExists ? sortedBurgs[0] : undefined);
  if (intelBurg) {
    const rawCell = cellTagsByCellId.get(intelBurg.cellId) || [];
    const intelUntil = parsePairCooldowns(rawCell).get(`INTEL:${intelBurg.cellId}`) ?? 0;
    if (intelUntil <= tick) {
      const cdMarker = formatCooldownMarker("INTEL", String(intelBurg.cellId), tick + 7);
      if (compromisedBurg) {
        deltas.push({
          kind: "tags.remove",
          target: { kind: "cell", cellId: intelBurg.cellId },
          tags: ["#EspionageCompromised"],
        });
      } else {
        deltas.push({ kind: "faction.knowledge", factionId: faction.id, points: 1 });
      }
      deltas.push({
        kind: "tags.add",
        target: { kind: "cell", cellId: intelBurg.cellId },
        tags: [cdMarker],
      });
    }
  }

  // 6. Metaphysical Pillar: ward-sanctioning rites on chaos/hazard anomalies
  const chaosBurg = sortedBurgs.find((b) => {
    const vis = visibleCellTags(b.cellId);
    if (
      vis.has("#ChaosContagion") ||
      vis.has("#AncientWardDischarge") ||
      vis.has("#ChimericMonsters") ||
      vis.has("#Biohazardous")
    ) {
      return true;
    }
    for (const t of vis) {
      if (t.startsWith("#Warped_")) return true;
    }
    return false;
  });
  if (chaosBurg && treasury >= 100) {
    const vis = visibleCellTags(chaosBurg.cellId);
    treasury -= 15;
    deltas.push({ kind: "faction.update", factionId: faction.id, treasuryDelta: -15 });
    if (vis.has("#ChaosContagion")) {
      deltas.push({
        kind: "tags.remove",
        target: { kind: "cell", cellId: chaosBurg.cellId },
        tags: ["#ChaosContagion"],
      });
    }
    deltas.push({
      kind: "event.log",
      tick,
      type: "GOV_METAPHYSICAL_WARD",
      message: `${faction.name} metaphysical council dispatched ward-sanctioning rites to ${chaosBurg.name}.`,
      tier: "MAJOR",
      loreDate,
      factionId: faction.id,
      burgId: chaosBurg.burgId,
      cellId: chaosBurg.cellId,
    });
  }

  return deltas;
}
