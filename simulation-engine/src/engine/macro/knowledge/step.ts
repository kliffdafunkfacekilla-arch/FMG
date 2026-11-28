/**
 * The knowledge reckoning (docs/ECONOMY_AND_LAND_DESIGN.md §10). Pure: snapshot in, deltas out.
 *
 * Every 12 days each faction earns knowledge from its growth, its towns' new tiers, the wars it came through,
 * the disasters its towns survived, its schools, trade with wiser factions, and theft from wiser rivals.
 * Battles, sieges and conquests pay in the faction step as they happen. Points are never lost.
 */
import type { Delta } from "../../deltas/types.js";
import {
  boonsFor,
  DISASTER_CAP,
  DISASTER_POINTS,
  GROWTH_POINTS,
  growthPeak,
  KNOWLEDGE_INTERVAL_DAYS,
  knowledgeLevel,
  LEVEL_BOONS,
  parseLog,
  SCHOOL_CAP,
  SCHOOL_POINTS,
  SIGNATURE_LEVELS,
  SIGNATURES,
  steadyFactor,
  techTier,
  THEFT_CAP,
  THEFT_CHANCE,
  THEFT_SHARE,
  tierPoints,
  TIER_NAMES,
  TRADE_CAP,
  TRADE_MIN_DELIVERIES,
  TRADE_PARTNER_CAP,
  TRADE_SHARE,
  WAR_SURVIVED_POINTS,
  type KnowledgeLog,
} from "./rules.js";

export interface KnowledgeSnapshot {
  tick: number;
  loreDate: string;
  factions: Array<{ id: number; name: string; points: number; log: unknown }>;
  /** Towns and who holds them now. */
  burgs: Array<{ burgId: number; factionId: number; people: number; urbanTier: number; schools: number }>;
  /** Towns that suffered a disaster in the last 12 days (one row per town). */
  disasterBurgIds: number[];
  /** Deliveries between factions in the last 12 days. */
  trade: Array<{ sourceFactionId: number; destFactionId: number; deliveries: number }>;
  diplomacy: Array<{ factionAId: number; factionBId: number; status: string }>;
}

/** A stable fraction in [0, 1) for a faction pair on a day (theft rolls). */
export function knowledgeRoll(tick: number, a: number, b: number): number {
  let h = (tick * 73856093) ^ (a * 19349663) ^ (b * 83492791);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const warKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);

export interface KnowledgeResult {
  deltas: Delta[];
  /** Points each faction earned this reckoning, by source (for tests and tuning). */
  earned: Map<number, Record<string, number>>;
}

export function stepKnowledge(snap: KnowledgeSnapshot, opts: { force?: boolean } = {}): KnowledgeResult {
  const deltas: Delta[] = [];
  const earned = new Map<number, Record<string, number>>();
  if (!opts.force && snap.tick % KNOWLEDGE_INTERVAL_DAYS !== 0) return { deltas, earned };

  const factions = snap.factions.filter((f) => f.id > 0).sort((a, b) => a.id - b.id);
  const pointsOf = new Map(factions.map((f) => [f.id, Math.max(0, Number(f.points) || 0)]));
  const people = new Map<number, number>();
  const schools = new Map<number, number>();
  const burgFaction = new Map<number, number>();
  for (const b of snap.burgs) {
    if (!(b.factionId > 0)) continue;
    burgFaction.set(b.burgId, b.factionId);
    people.set(b.factionId, (people.get(b.factionId) || 0) + Math.max(0, b.people));
    schools.set(b.factionId, (schools.get(b.factionId) || 0) + Math.max(0, b.schools));
  }
  const disasters = new Map<number, number>();
  for (const id of new Set(snap.disasterBurgIds)) {
    const f = burgFaction.get(id);
    if (f) disasters.set(f, (disasters.get(f) || 0) + 1);
  }
  const wars = new Set<string>();
  const rivals = new Map<number, number[]>();
  for (const d of snap.diplomacy) {
    if (d.status === "WAR") wars.add(warKey(d.factionAId, d.factionBId));
    if (d.status === "WAR" || d.status === "COLD_WAR") {
      rivals.set(d.factionAId, [...(rivals.get(d.factionAId) || []), d.factionBId]);
      rivals.set(d.factionBId, [...(rivals.get(d.factionBId) || []), d.factionAId]);
    }
  }
  // Trade partners: deliveries either way between two factions count for both.
  const partners = new Map<number, Map<number, number>>();
  const addTrade = (a: number, b: number, n: number) => {
    if (!(a > 0) || !(b > 0) || a === b) return;
    const m = partners.get(a) || new Map<number, number>();
    m.set(b, (m.get(b) || 0) + n);
    partners.set(a, m);
  };
  for (const t of snap.trade) {
    addTrade(t.sourceFactionId, t.destFactionId, t.deliveries);
    addTrade(t.destFactionId, t.sourceFactionId, t.deliveries);
  }

  const burgsByFaction = new Map<number, typeof snap.burgs>();
  for (const b of snap.burgs) {
    if (!(b.factionId > 0)) continue;
    burgsByFaction.set(b.factionId, [...(burgsByFaction.get(b.factionId) || []), b]);
  }

  for (const f of factions) {
    const mine = pointsOf.get(f.id) || 0;
    const level = knowledgeLevel(mine);
    const boons = boonsFor(level, f.id);
    const steady = steadyFactor(level);
    const log: KnowledgeLog = parseLog(f.log);
    const src: Record<string, number> = {};
    const add = (k: string, v: number) => { if (v > 0) src[k] = (src[k] || 0) + v; };
    const myBurgs = burgsByFaction.get(f.id) || [];
    const stands = myBurgs.length > 0;

    // Growth: each population threshold first reached.
    const peak = growthPeak(people.get(f.id) || 0);
    if (peak > log.peak) {
      add("growth", (peak - log.peak) * GROWTH_POINTS);
      log.peak = peak;
    }
    // Towns first reaching a tier while the faction holds them.
    // The first reckoning counts the tiers its towns already reached; after that a town it gains starts where
    // it stands (conquest pays its own way, in the faction step).
    for (const b of myBurgs) {
      const key = String(b.burgId);
      if (!(key in log.tiers) && log.seeded) {
        log.tiers[key] = Math.max(1, b.urbanTier);
        continue;
      }
      const before = Number(log.tiers[key]) || 1;
      if (b.urbanTier > before) {
        add("towns", tierPoints(before, b.urbanTier));
        log.tiers[key] = b.urbanTier;
      } else if (!(key in log.tiers)) {
        log.tiers[key] = Math.max(1, b.urbanTier);
      }
    }
    log.seeded = true;
    // Wars it came through: a war in the log that is no longer being fought.
    const myWars = [...wars].filter((k) => k.split(":").map(Number).includes(f.id));
    for (const k of log.wars) if (!wars.has(k) && stands) add("wars", WAR_SURVIVED_POINTS);
    log.wars = myWars.sort();

    // Steady lessons, slowing as the faction climbs.
    const lore = (base: number, share: number) => base * (1 + share) * steady;
    add("disasters", lore(Math.min(DISASTER_CAP, (disasters.get(f.id) || 0) * DISASTER_POINTS), boons.disasterLore));
    add("schools", lore(Math.min(SCHOOL_CAP, (schools.get(f.id) || 0) * SCHOOL_POINTS), boons.schoolLore));
    let trade = 0;
    for (const [p, n] of [...(partners.get(f.id) || new Map<number, number>()).entries()].sort((a, b) => a[0] - b[0])) {
      const theirs = pointsOf.get(p) || 0;
      if (n >= TRADE_MIN_DELIVERIES && theirs > mine) trade += Math.min(TRADE_PARTNER_CAP, (theirs - mine) * TRADE_SHARE);
    }
    add("trade", lore(Math.min(TRADE_CAP, trade), boons.tradeLore));
    // Theft: one roll per wiser rival; spies copy what they can (the rival loses nothing).
    for (const r of [...new Set(rivals.get(f.id) || [])].sort((a, b) => a - b)) {
      const theirs = pointsOf.get(r) || 0;
      if (theirs <= mine || !stands) continue;
      if (knowledgeRoll(snap.tick, f.id, r) >= THEFT_CHANCE * (1 + boons.theftLore)) continue;
      const stolen = Math.min(THEFT_CAP, (theirs - mine) * THEFT_SHARE) * steady;
      if (stolen <= 0) continue;
      add("theft", stolen);
      const rival = factions.find((x) => x.id === r);
      deltas.push({
        kind: "event.log", tick: snap.tick, type: "KNOWLEDGE_STOLEN", tier: "MINOR", loreDate: snap.loreDate, factionId: f.id,
        message: `Spies of ${f.name} copied the work of ${rival?.name || "a rival"}'s aether-wrights.`,
      });
    }

    const total = Math.round(Object.values(src).reduce((s, v) => s + v, 0) * 1000) / 1000;
    earned.set(f.id, src);
    const logChanged = JSON.stringify(log) !== JSON.stringify(parseLog(f.log));
    if (total > 0 || logChanged) {
      deltas.push({ kind: "faction.knowledge", factionId: f.id, points: total, log });
    }
    const after = knowledgeLevel(mine + total);
    for (let lvl = level + 1; lvl <= after; lvl++) {
      const lb = LEVEL_BOONS.find((x) => x.level === lvl);
      const sig = SIGNATURE_LEVELS.includes(lvl as any) ? SIGNATURES[f.id] : undefined;
      const tierName = TIER_NAMES[techTier(lvl)];
      const parts = [lb ? `${lb.name}: ${lb.text}` : "", sig ? `${sig.name}: ${sig.text}` : ""].filter(Boolean).join("; ");
      deltas.push({
        kind: "event.log", tick: snap.tick, type: "FACTION_KNOWLEDGE", tier: lvl >= 7 ? "MAJOR" : "MINOR", loreDate: snap.loreDate, factionId: f.id,
        message: `${f.name} reached knowledge level ${lvl} (${tierName}). ${parts}.`,
      });
    }
  }
  return { deltas, earned };
}
