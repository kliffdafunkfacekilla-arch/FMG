/**
 * Faction knowledge (docs/ECONOMY_AND_LAND_DESIGN.md §10). Pure, no database.
 *
 * 1. Points set a level 1–10 in the canon tiers: I Charms (1–3), II Instruments (4–6), III Cores (7–10).
 * 2. Each level grants a small boon; every faction's signature boon comes at 3, doubles at 6, triples at 9.
 * 3. The reckoning pays milestones once: growth, towns' new tiers, wars survived.
 * 4. Steady lessons (disasters, schools, trade, theft) are capped and slow as a faction climbs.
 * 5. Battles pay both sides; knowledge strengthens soldiers and cuts losses.
 * 6. Towns use the boons: tools, works, and new unit kinds when they hold the supplies.
 * 7. Better arms are forged from rarer materials: a garrison carries only what its town holds the stuff for.
 */
import {
  boonsFor,
  conquestPoints,
  CONQUEST_CAP,
  knowledgeLevel,
  LEVEL_POINTS,
  signatureStacks,
  SIGNATURES,
  steadyFactor,
  techTier,
  tierPoints,
} from "../../src/engine/macro/knowledge/rules.js";
import { ARMS_MATERIALS, armedTier, armsUpkeep, keepArms } from "../../src/engine/macro/knowledge/arms.js";
import { combatPower } from "../../src/engine/macro/knowledge/rules.js";
import { knowledgeRoll, stepKnowledge, type KnowledgeSnapshot } from "../../src/engine/macro/knowledge/step.js";
import { resolveCombat } from "../../src/engine/combatEngine.js";
import { gather } from "../../src/engine/macro/burgOperations/gathering.js";
import { disbandKind, trainedKind } from "../../src/engine/macro/burgOperations/soldiers.js";
import { scaled } from "../../src/engine/canon/scale.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

function main() {
  console.log("=== Testing faction knowledge ===");

  // 1. Levels and tiers.
  check(knowledgeLevel(0) === 0 && knowledgeLevel(9.9) === 0 && knowledgeLevel(10) === 1, "10 points make level 1");
  check(knowledgeLevel(LEVEL_POINTS[10]) === 10 && knowledgeLevel(99999) === 10, "level 10 is the top");
  check(techTier(0) === 0 && techTier(3) === 1 && techTier(4) === 2 && techTier(6) === 2 && techTier(7) === 3 && techTier(10) === 3,
    "levels 1–3 are Charms, 4–6 Instruments, 7–10 Cores");
  console.log("1. Points set levels 1–10 in three canon tiers... PASSED");

  // 2. Boons.
  const none = boonsFor(0, 30);
  check(none.combat === 0 && none.units.length === 0 && none.armsTier === 0, "no knowledge, no boons");
  const l3 = boonsFor(3, 30);
  check(near(l3.combat, 0.03) && l3.armsTier === 1 && l3.units.join() === "ranged", `level 3: drilled, knows charm-shot, archers: ${JSON.stringify(l3)}`);
  check(near(l3.stores, 0.1), "and the Heartland's signature granaries at level 3");
  check(signatureStacks(2) === 0 && signatureStacks(3) === 1 && signatureStacks(6) === 2 && signatureStacks(10) === 3, "signatures grow at 3, 6, 9");
  check(near(boonsFor(9, 30).stores, 0.15 + 0.3), "the Heartland's granaries triple by level 9, on top of the common jitter-rig stores");
  const top = boonsFor(10, 0);
  check(near(top.combat, 0.03) && top.armsTier === 3 && top.units.join() === "ranged,mounted,mage,airship", `level 10, all common boons: ${JSON.stringify(top)}`);
  check(boonsFor(1, 53).units.includes("mounted") && !boonsFor(1, 30).units.includes("mounted"), "the Dust-Husk ride from the first");
  check(boonsFor(5, 29).units.includes("airship") && !boonsFor(5, 30).units.includes("airship"), "Avian aerowrights fly skiffs early");
  for (let id = 29; id <= 54; id++) check(SIGNATURES[id], `every faction of the map has a signature boon (missing ${id})`);
  console.log("2. Each level grants a small boon; each faction has a signature of its own... PASSED");

  // 3. Milestones.
  const base: KnowledgeSnapshot = {
    tick: 24, loreDate: "",
    factions: [{ id: 1, name: "Alpha", points: 0, log: {} }, { id: 2, name: "Beta", points: 200, log: { seeded: true, peak: 3, tiers: {}, wars: ["1:2"] } }],
    burgs: [
      // People at the world's scale (engine/canon/scale.ts): the growth milestones scale with it.
      { burgId: 10, factionId: 1, people: scaled(30000), urbanTier: 4, schools: 0 },
      { burgId: 11, factionId: 1, people: scaled(800), urbanTier: 2, schools: 0 },
      { burgId: 20, factionId: 2, people: scaled(60000), urbanTier: 3, schools: 3 },
    ],
    disasterBurgIds: [], trade: [], diplomacy: [],
  };
  const first = stepKnowledge(base);
  const a1 = first.earned.get(1)!;
  check(a1.growth === 15, `30,000 people passed 5k, 10k and 25k: 15 points, got ${a1.growth}`);
  check(a1.towns === 11, `a city (1+3+6) and a village (1) the faction already had: 11 points, got ${a1.towns}`);
  const log1 = first.deltas.find((d: any) => d.kind === "faction.knowledge" && d.factionId === 1) as any;
  check(log1 && log1.points === 26 && log1.log.seeded === true && log1.log.tiers["10"] === 4, `faction 1 gets 26 points and a log: ${JSON.stringify(log1)}`);
  const b1 = first.earned.get(2)!;
  check(b1.wars === 8, "Beta came through its war (in its log, now over): 8 points");
  check(first.deltas.some((d: any) => d.kind === "event.log" && d.type === "FACTION_KNOWLEDGE" && /level 1 \(Charms\)/.test(d.message)), "reaching a level is announced");
  // The same state a second time pays nothing more.
  const again = stepKnowledge({ ...base, tick: 36, factions: [{ id: 1, name: "Alpha", points: 26, log: log1.log }, base.factions[1]!] });
  check(!again.earned.get(1)!.growth && !again.earned.get(1)!.towns, "milestones pay only once");
  // A town gained later starts at its tier; a town climbing pays the new tier.
  const later = stepKnowledge({
    ...base, tick: 36, factions: [{ id: 1, name: "Alpha", points: 26, log: log1.log }, base.factions[1]!],
    burgs: [...base.burgs, { burgId: 30, factionId: 1, people: scaled(9000), urbanTier: 4, schools: 0 }, { ...base.burgs[1]!, urbanTier: 3 }].filter((b, i) => i !== 1),
  });
  check(later.earned.get(1)!.towns === 3, `a conquered city pays nothing; the village becoming a town pays 3, got ${later.earned.get(1)!.towns}`);
  check(tierPoints(1, 4) === 10 && tierPoints(3, 4) === 6 && tierPoints(4, 4) === 0, "tier points add up from where a town stood");
  check(knowledgeRoll(5, 1, 2) === knowledgeRoll(5, 1, 2) && knowledgeRoll(5, 1, 2) !== knowledgeRoll(6, 1, 2), "rolls are stable for a day");
  check(stepKnowledge({ ...base, tick: 25 }).deltas.length === 0, "the reckoning comes every 12 days");
  console.log("3. Growth, towns' new tiers and wars survived pay once... PASSED");

  // 4. Steady lessons.
  const steadySnap: KnowledgeSnapshot = {
    ...base,
    factions: [{ id: 1, name: "Alpha", points: 0, log: { seeded: true, peak: 9, tiers: { 10: 4, 11: 2 }, wars: [] } }, { id: 2, name: "Beta", points: 400, log: { seeded: true, peak: 9, tiers: { 20: 3 }, wars: [] } }],
    disasterBurgIds: [10, 11, 10, 99],
    trade: [{ sourceFactionId: 2, destFactionId: 1, deliveries: 5 }],
    diplomacy: [],
  };
  const s1 = stepKnowledge(steadySnap).earned;
  check(near(s1.get(1)!.disasters!, 0.5), `two towns that lived through disasters: 0.5, got ${s1.get(1)!.disasters}`);
  check(near(s1.get(1)!.trade!, 0.5), `trading with a far wiser faction: capped at 0.5 a partner, got ${s1.get(1)!.trade}`);
  check(!s1.get(2)!.trade, "the wiser faction learns nothing from the trade");
  check(near(s1.get(2)!.schools!, 0.3 * steadyFactor(knowledgeLevel(400))), "three schools: 0.3, slowed at Beta's level");
  check(steadyFactor(0) === 1 && steadyFactor(8) < 0.34, "steady lessons slow as a faction climbs");
  // Theft: rivals at war roll; find a day the roll lands.
  let day = 12, stolen = 0;
  for (; day < 12 * 400 && !stolen; day += 12) {
    stolen = stepKnowledge({ ...steadySnap, tick: day, diplomacy: [{ factionAId: 1, factionBId: 2, status: "WAR" }] }).earned.get(1)!.theft || 0;
  }
  check(near(stolen, 10), `a theft copies 5% of the gap, capped at 10: got ${stolen}`);
  check(conquestPoints(0, 1000) === CONQUEST_CAP && conquestPoints(100, 150) === 5 && conquestPoints(200, 100) === 0, "conquest pays a share of the gap, capped");
  console.log("4. Disasters, schools, trade and theft teach a little, slowing with level... PASSED");

  // 5. Battles.
  const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]!; };
  const even = resolveCombat({ infantry: 50 }, { infantry: 50 }, { random: seq([0.7, 0.5, 0.3]) });
  const drilled = resolveCombat({ infantry: 50 }, { infantry: 50 }, { random: seq([0.7, 0.5, 0.3]), attackerPower: 1.15 });
  check(drilled.attackerTotal > even.attackerTotal * 1.14 && drilled.defenderTotal === even.defenderTotal, "knowledge raises a side's battle strength");
  const lost = resolveCombat({ infantry: 50 }, { infantry: 55 }, { random: () => 0.5 });
  const shelled = resolveCombat({ infantry: 50 }, { infantry: 55 }, { random: () => 0.5, attackerCasualtyCut: 0.3 });
  check(Number(shelled.attackerForces.infantry) > Number(lost.attackerForces.infantry), "a casualty cut saves soldiers when losing");
  console.log("5. Knowledge makes stronger soldiers and lighter losses... PASSED");

  // 6. Towns.
  const g0 = gather({ goodKey: "wood", covered: 10, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey: 50 }, biome: 6, isFarm: false });
  const g1 = gather({ goodKey: "wood", covered: 10, uncovered: 10, perWorker: 1, stocks: { plants: 50, prey: 50 }, biome: 6, isFarm: false, toolBoost: 0.1, worksBoost: 0.1 });
  check(g1.yieldAmt > g0.yieldAmt, `tools and works raise yields: ${g0.yieldAmt} → ${g1.yieldAmt}`);
  const units = boonsFor(10, 0).units;
  check(trainedKind({ military: { footmen: 100 }, units: [], inventory: {}, urbanTier: 3, hasSchool: false }) === "footmen", "without knowledge, foot soldiers");
  check(trainedKind({ military: { footmen: 100 }, units, inventory: { wood: 500 }, urbanTier: 3, hasSchool: false }) === "ranged", "archers when the town has their supplies");
  check(trainedKind({ military: { footmen: 100 }, units, inventory: {}, urbanTier: 3, hasSchool: true }) === "footmen", "no supplies, no archers");
  check(trainedKind({ military: { footmen: 70, ranged: 30 }, units, inventory: { wood: 500, tack: 500 }, urbanTier: 3, hasSchool: false }) === "mounted", "riders once the archers have their share");
  check(trainedKind({ military: { footmen: 70, ranged: 30, mounted: 20 }, units, inventory: { wood: 900, tack: 900, sails: 900, candles: 900 }, urbanTier: 3, hasSchool: false }) === "footmen",
    "mages need a school and airships a city");
  check(disbandKind({ footmen: 10, ranged: 40 }) === "ranged", "a town disbands from its largest unit");
  check(trainedKind({ military: { footmen: 100, archers: 10 }, units, inventory: { wood: 500 }, urbanTier: 3, hasSchool: false }) === "archers",
    "a town that already has archers trains more under their own name");
  check(trainedKind({ military: { footmen: 70, archers: 30 }, units, inventory: { wood: 900, tack: 900 }, urbanTier: 3, hasSchool: false }) === "mounted",
    "and counts them toward the archers' share");
  console.log("6. Towns gather and build better, and train new kinds with the supplies... PASSED");

  // 7. Arms from rarer materials.
  check(near(combatPower(top), 1.15) && near(combatPower(top, 0), 1.03) && near(combatPower(top, 1), 1.06) && near(combatPower(top, 2), 1.1),
    `core arms give the full edge, lesser arms less: ${combatPower(top)} ${combatPower(top, 0)}`);
  check(near(combatPower(l3, 3), 1.06), "a garrison cannot carry arms its faction has not learned to make");
  const soldiers = 240; // 20 workers: 2 a day, 10 to be armed
  check(near(armsUpkeep(soldiers), 2), "twenty workers of soldiers spend two units of arms material a day");
  check(armedTier(3, {}, soldiers) === 0, "no materials, crude arms");
  check(armedTier(3, { ink: 50 }, soldiers) === 1, "ink makes charm-shot");
  check(armedTier(3, { ink: 50, silver: 50 }, soldiers) === 2, "silver makes resonant arms");
  check(armedTier(3, { ink: 50, silver: 50, aether_clear: 9 }, soldiers) === 2, "too little aether to keep core arms");
  check(armedTier(3, { aether_clear: 10 }, soldiers) === 3, "aether makes core arms, even without lesser materials");
  check(armedTier(1, { aether_clear: 99, silver: 99 }, soldiers) === 0, "knowing only charm-shot, aether and silver are no use");
  check(ARMS_MATERIALS[3].includes("dragonstone") && ARMS_MATERIALS[1].includes("amber"), "dragonstone for cores, amber for charms");
  const inv: Record<string, number> = { silver: 30, copper: 5 };
  const kept = keepArms(3, inv, soldiers);
  check(kept.tier === 2 && near(inv.silver!, 28) && inv.copper === 5, `the garrison spends its silver keeping resonant arms: ${JSON.stringify(inv)}`);
  check(keepArms(3, {}, soldiers).tier === 0 && Object.keys(keepArms(2, { ink: 99 }, 0).spent).length === 0, "nothing to keep, nothing spent");
  console.log("7. Better arms need rarer materials, and wear them down... PASSED");

  console.log("\nALL KNOWLEDGE TESTS PASSED");
}

main();
