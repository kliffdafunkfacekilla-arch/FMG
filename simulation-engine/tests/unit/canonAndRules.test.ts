import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  CANON_SEASONS, DAYS_PER_MONTH, DAYS_PER_WEEK, DAYS_PER_YEAR, MERCY_ALIGNMENT, NIGHTMARE_ALIGNMENT,
  SHADOWFALL, SHADOWFALL_DAYS, SHADOWFALL_ECLIPSE, dateForTick, isYearEnd,
} from "../../src/engine/canon/calendar.js";
import { DRAGON_MONTHS } from "../../src/engine/agents/calendarAgent.js";
import { CANON_DRAGON_PRISONS, OSTRAKA_MAP_HEIGHT, OSTRAKA_MAP_WIDTH, VERGE_COORD } from "../../src/engine/canon/dragonPrisons.js";
import { CHAOS_MUTATIONS, computeChaosFlowState as computeAgentChaosFlowState, lunarSurgeModifier, parseChaosFlowAnchor } from "../../src/engine/agents/chaosFlowAgent.js";
import { DRAGON_DOMAINS } from "../../src/engine/agents/grindCanyonAgent.js";
import { DRAGON_PRISONS as STORY_PRISONS } from "../../src/engine/rpg/WhatElseStoryEngine.js";
import { buildWorldTagEncounterHooks } from "../../src/engine/rpg/gm/worldTagContext.js";
import {
  evaluateDailyFactionGovernance,
  evaluateParagonSuccessionAndControl,
} from "../../src/engine/macro/factions/governance.js";
import { runPrimaryProduction } from "../../src/engine/macro/burgOperations/production.js";
import { selectMerchantArbitrageTarget, stepMerchantArbitrage } from "../../src/engine/macro/market/arbitrage.js";
import { assessLabour, computeSectorWages } from "../../src/engine/macro/burgOperations/labour.js";
import { applyFoodAndTributeFlows } from "../../src/engine/macro/burgOperations/food.js";
import { clampBurgWealthDeduction } from "../../src/engine/macro/factions/actions.js";
import { generateRegionTerrain } from "../../src/engine/maps/regionTerrain.js";
import { wrapRegionalCoords } from "../../src/api/regionalRouter.js";
import {
  BUILDING_MATERIALS,
  canAfford as canAffordBuilding,
  computeMaterialResistances,
  pay as payBuilding,
  selectBuildingMaterials,
} from "../../src/engine/macro/burgOperations/buildings.js";
import { gather } from "../../src/engine/macro/burgOperations/gathering.js";
import { applyChaosAndSpecialtyRemedies } from "../../src/engine/macro/burgOperations/health.js";
import { computeSiegeDefenseMultiplier } from "../../src/engine/maps/civicFlags.js";
import { generateChaosSurge } from "../../src/engine/rpg/chaosSurgeEngine.js";
import {
  projectCultistRecruitSnapshot,
  projectWardenAwakeningSnapshot,
  resolveMandateRecruitsInMemory,
} from "../../src/engine/macro/inMemoryDay/projectors.js";
import { ABUNDANCE_FOOD_THRESHOLD, FAMINE_FOOD_THRESHOLD, facts, factTags } from "../../src/engine/facts/facts.js";
import { ALL_REGISTERED_TAGS, getTagGroup, isRegisteredTag, visibleTags } from "../../src/engine/facts/tagRegistry.js";
import { TAG_MEETING_RULES, validateTagMeetingRules } from "../../src/engine/tags/tagInteractionEngine.js";
import { mulberry32 } from "../../src/engine/rng.js";
import { isReservedName } from "../../src/engine/canon/reservedNames.js";
import {
  PEOPLES, HOUND_COAT, HOUND_SKY, TANGLE_WORDS, dropCorpsHandle, mandateLinkName, cultDrinkName, corruptName,
  wardenSwornName, CULTS,
} from "../../src/engine/names/peoples.js";
import { SOUND_SETS } from "../../src/engine/names/soundSets.js";
import { NameBook, familyName } from "../../src/engine/names/names.js";
import { TagMatrixEngine, TaggedObject } from "../../src/engine/rpg/TagMatrixEngine.js";
import {
  calculateDerivedPools, calculateDerivedSenses, calculateCompleteDerivedStats, calculateDoublingFee,
  getTechniqueEnergyCost, Attributes,
} from "../../src/engine/customRulesEngine.js";
import {
  resolveContestedAttack, resolveClashTie, doesStanceBeat, getBestStatFromMap,
  resolveReadyReaction, rollD12, ClashStance,
} from "../../src/engine/combatResolutionEngine.js";
import {
  applyBrutalInjury, reduceInjuryTier, payAtComeDown, checkSpentState, spendPoolTokens,
  getSpentRollPenalty, advanceDyingRound, stabilizeDowned, groundBroken, getLockedTagPenalties,
  resolveHeroShock, tickOngoingBleed, EntityInjuryState,
} from "../../src/engine/injuryEngine.js";
import {
  createFoeStack, migrateFoeToStack, shredFoeCards, applyFoeResolveLoss,
  applyHitToFoe, resolveAimedAttackOnFoe, getTotalFoeCards,
} from "../../src/engine/rpg/foeStack.js";
import { resolvePersuasion, resolveOpposedSocialContest, SocialCombatant } from "../../src/engine/socialCombat.js";
import { buildOstrakaCustomCharacter } from "../../src/engine/rpg/CharacterGenerator.js";
import { BrutalGameMaster } from "../../src/engine/rpg/BrutalGM.js";
import { stepEncounter } from "../../src/engine/macro/encounter/step.js";
import { stepWeather } from "../../src/engine/macro/weather/step.js";
import type { WeatherBurgRow, WeatherSnapshot } from "../../src/engine/macro/weather/load.js";
import { stepEcology } from "../../src/engine/macro/ecology/step.js";
import type { EcologySnapshot } from "../../src/engine/macro/ecology/load.js";
import { stepCalendar } from "../../src/engine/macro/calendar/step.js";
import { computeChaosFlowState, stepChaosFlow } from "../../src/engine/macro/chaosFlow/step.js";
import { stepAutonomousDrama } from "../../src/engine/macro/autonomousDrama/step.js";
import { seededFraction, stepCultureReligion } from "../../src/engine/macro/cultureReligion/step.js";
import { stepNpcRoutines } from "../../src/engine/macro/npcRoutines/step.js";
import { BLEED_TAG, stepBackgroundDirector } from "../../src/engine/macro/backgroundDirector/step.js";
import { buildMandateRecruitDeltas, planMandateRecruits, stepMandateWarbands } from "../../src/engine/macro/mandate/step.js";
import { stepCultistRecruitment, stepCultists } from "../../src/engine/macro/cultist/step.js";
import { planWardenAwakening, stepWardenAwakening, stepWardens } from "../../src/engine/macro/warden/step.js";
import { stepBurgExpansion, uniqueBurgName } from "../../src/engine/macro/burgExpansion/step.js";
import { stepChronicler } from "../../src/engine/macro/chronicler/step.js";
import { stepParagons } from "../../src/engine/macro/paragons/step.js";
import { stepFactionPlanning } from "../../src/engine/macro/factions/step.js";
import { stepCartels } from "../../src/engine/macro/cartels/step.js";
import { materializeTradeDispatchDeltas, stepTrade } from "../../src/engine/macro/trade/step.js";
import type { TradeRouter, TradeSnapshot } from "../../src/engine/macro/trade/types.js";
import { stepBurgOperations } from "../../src/engine/macro/burgOperations/step.js";
import type { BurgOperationsSnapshot, BurgOpSnap } from "../../src/engine/macro/burgOperations/types.js";
import { stepReaper } from "../../src/engine/macro/reaper/step.js";
import { stepFactionCollapse } from "../../src/engine/macro/factionCollapse/step.js";
import { stepMarket } from "../../src/engine/macro/market/step.js";
import { stepGrindCanyon } from "../../src/engine/macro/grindCanyon/step.js";
import { createSeededRng, economyRule, tagCollisionsRule } from "../../src/engine/core/rules.js";
import { reduce } from "../../src/engine/core/reduce.js";
import { TestWorld } from "../helpers/worldBuilder.js";
import { assertWorldInvariants } from "../helpers/invariants.js";
import { projectTacticalMacroDeltas } from "../../src/engine/rpg/gm/tacticalMacroBridge.js";
import { stepTagCollisions } from "../../src/engine/macro/tagCollisions/step.js";
import { projectTagCollisionsSnapshot } from "../../src/engine/macro/inMemoryDay/projectors.js";

describe("Canon, Rules & Tag Registry (Unit)", () => {
  describe("Calendar", () => {
    const CANON_SEASON_TABLE: [string, string, number, number[]][] = [
      ["Shadowburn", "Summer", 96, [1, 2]], ["Dryspell", "Autumn", 48, [3]], ["Frostin", "Winter", 48, [4]],
      ["Greenspan", "Spring", 96, [5, 6]], ["Dimburn", "Summer", 48, [7]], ["Cropfade", "Autumn", 96, [8, 9]],
      ["Dimfreeze", "Winter", 96, [10, 11]], ["Thawrise", "Spring", 48, [12]],
    ];
    const CANON_MONTHS = ["Nexar", "Massis", "Motom", "Fluxen", "Vitan", "Lexis", "Ration", "Ordis", "Luxen", "Omin", "Aurum", "Anum"];
    const PHASES = new Set(["The Leering", "The Open Eye", "The Receding", "The Halo", NIGHTMARE_ALIGNMENT, MERCY_ALIGNMENT, SHADOWFALL_ECLIPSE]);
    const LEGACY_NAMES = [
      "The Bloom", "The High Sun", "The Harvest", "The Withering", "The Deep Cold", "The Thaw", "The Awakening", "The Roaring",
      "Rimefall", "Deep Chill", "The Green", "High Bloom", "Rust Harvest", "The Bitter Void", "The Shadow Eclipse",
      "Waxing Blood", "Full Blood", "FULL_BLOOD", "FullBlood", "Shadow Week", "Gibbous", "Waxing",
    ];

    it("Year, month and week lengths match Canon/04", () => {
      assert.equal(DAYS_PER_YEAR, 589);
      assert.equal(DAYS_PER_MONTH, 48);
      assert.equal(SHADOWFALL_DAYS, 13);
      assert.equal(DAYS_PER_WEEK, 12);
      assert.deepEqual(DRAGON_MONTHS.map(m => m.name), CANON_MONTHS);
    });

    it("The eight seasons match Canon/04 and tile days 1-576", () => {
      assert.equal(CANON_SEASONS.length, 8);
      let nextDay = 1;
      CANON_SEASON_TABLE.forEach(([name, kind, len, months], i) => {
        const s = CANON_SEASONS[i]!;
        assert.equal(s.name, name);
        assert.equal(s.kind, kind);
        assert.equal(s.start, nextDay);
        assert.equal(s.end - s.start + 1, len);
        assert.deepEqual(s.months, months);
        nextDay = s.end + 1;
      });
      assert.equal(nextDay, 577);
    });

    it("Ticks map to dates across the year boundary and Shadowfall", () => {
      const d1 = dateForTick(1);
      assert.ok(d1.year === 1 && d1.dayOfYear === 1 && d1.month === 1 && d1.season === "Shadowburn");
      const d576 = dateForTick(576);
      assert.ok(d576.month === 12 && d576.dayOfMonth === 48 && d576.season === "Thawrise");
      const d577 = dateForTick(577);
      assert.ok(d577.isShadowfall && d577.dayOfMonth === 1 && d577.season === SHADOWFALL);
      const d589 = dateForTick(589);
      assert.ok(d589.isShadowfall && d589.dayOfMonth === 13 && isYearEnd(589));
      const d590 = dateForTick(590);
      assert.ok(d590.year === 2 && d590.dayOfYear === 1 && !isYearEnd(590));
    });

    it("Every day has a canon season and Cruorbus phase", () => {
      for (let t = 1; t <= DAYS_PER_YEAR; t++) {
        const d = dateForTick(t);
        assert.ok(PHASES.has(d.moonPhase), `day ${t}: unknown phase ${d.moonPhase}`);
        assert.ok(d.isShadowfall || CANON_SEASONS.some(s => s.name === d.season), `day ${t}: unknown season ${d.season}`);
      }
    });

    it("No source file uses an old season/moon name or 541-day/44-day constants", () => {
      const srcDir = path.resolve(process.cwd(), "src");
      const legacy = new RegExp(`["'\`](${LEGACY_NAMES.join("|")})|\\b(${LEGACY_NAMES.join("|")})\\b|\\b(541|5410)\\b|(%\\s*44\\b|\\/44\\b|\\b44[- ](?:day|tick))`);
      const hits: string[] = [];
      const walk = (dir: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) walk(p);
          else if (/\.(ts|tsx)$/.test(e.name)) {
            fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
              const m = line.match(legacy);
              if (m) hits.push(`${path.relative(srcDir, p)}:${i + 1} (${m[1] || m[2] || m[3] || m[4]})`);
            });
          }
        }
      };
      walk(srcDir);
      assert.deepEqual(hits, []);
    });
  });

  describe("Chaos Flows & Canon Guards", () => {
    const CANON_ROSTER: [number, string, string][] = [
      [1, "Eldra", "Ratio"], [2, "Vecelo", "Motus"], [3, "Lophex", "Lux"], [4, "Sevrath", "Omen"],
      [5, "Grolak", "Anumis"], [6, "Gavusrix", "Vita"], [7, "Stagus", "Ordo"], [8, "Carulkem", "Nexus"],
      [9, "Virantor", "Aura"], [10, "Ulex", "Flux"], [11, "Vahn", "Lex"], [12, "Tiraton", "Mass"],
    ];
    const RETIRED_NAMES = ["Aurgenas", "Tyrustis", "Metrion", "Termhill", "Opecten", "Igni", "Kyras", "Vrak", "Isolde"];

    it("Canon prison table & dragon/Power pairings match Canon/06", () => {
      assert.equal(CANON_DRAGON_PRISONS.length, 12);
      for (const [clock, dragon, power] of CANON_ROSTER) {
        const p = CANON_DRAGON_PRISONS.find(x => x.clock === clock);
        assert.ok(p);
        assert.equal(p.dragon, dragon);
        assert.equal(p.power, power);
      }
      const canonPower = new Map(CANON_DRAGON_PRISONS.map(p => [p.dragon, p.power]));
      const rows = [
        ...CHAOS_MUTATIONS.map(m => ({ where: `mutation ${m.key}`, dragon: m.dragonName, power: m.domain })),
        ...DRAGON_DOMAINS.map(d => ({ where: `dragonstone ${d.stone}`, dragon: d.name, power: d.domain })),
      ];
      assert.deepEqual(rows.filter(r => canonPower.get(r.dragon) !== r.power), []);
      assert.equal(DRAGON_DOMAINS.length, 12);
    });

    it("Flow courses run prison -> The Verge inside map & story prisons match", () => {
      const phases = ["The Leering", "The Open Eye", "The Nightmare Alignment", "The Mercy Alignment", "The Halo"];
      for (const p of CANON_DRAGON_PRISONS) {
        const anchor = parseChaosFlowAnchor({
          flow_id: p.clock, name: "x", dragon_name: p.dragon, elemental_power: p.power,
          source_coord: { x: p.x, y: p.y, cell: p.cell }, sink_coord: VERGE_COORD,
        });
        assert.ok(anchor);
        for (const tick of [0, 1, 97, 3096]) {
          for (const phase of phases) {
            const st = computeAgentChaosFlowState(anchor, tick, { activeFlow: p.power, dragonDomain: p.dragon, lunarSurgeMod: lunarSurgeModifier(phase) });
            const first = st.waypoints[0]!;
            const last = st.waypoints[st.waypoints.length - 1]!;
            assert.equal(first.x, Math.round(p.x));
            assert.equal(first.y, Math.round(p.y));
            assert.equal(last.x, Math.round(VERGE_COORD.x));
            assert.equal(last.y, Math.round(VERGE_COORD.y));
            for (const w of st.waypoints) {
              assert.ok(w.x >= 0 && w.x <= OSTRAKA_MAP_WIDTH && w.y >= 0 && w.y <= OSTRAKA_MAP_HEIGHT);
            }
          }
        }
      }
      const keys = Object.keys(STORY_PRISONS).map(Number).sort((a, b) => a - b);
      const canonCells = CANON_DRAGON_PRISONS.map(p => p.cell).sort((a, b) => a - b);
      assert.deepEqual(keys, canonCells);
    });

    it("No source file uses retired dragon names, humans, or invented Convergence names", () => {
      const srcDir = path.resolve(process.cwd(), "src");
      const retiredAllowed = new Set([
        path.join(srcDir, "scripts", "repairStaleCanonData.ts"),
        path.join(srcDir, "engine", "canon", "reservedNames.ts"),
      ]);
      const humanAllowed = new Set([
        path.join(srcDir, "scripts", "removeHumans.ts"),
        path.join(srcDir, "engine", "canon", "species.ts"),
      ]);
      const retiredPat = new RegExp(`\\b(${RETIRED_NAMES.join("|")})\\b`);
      const humanPat = /["'`](Humanoid|Human|human|Humans|humans)(\s[A-Z][a-z]+)?["'`:]/;
      const vergePat = /Convergence Nexus|Spire of Convergence|Cruorbus Convergence|Planetary Convergence/;
      const hits: string[] = [];
      const walk = (dir: string) => {
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, e.name);
          if (e.isDirectory()) walk(p);
          else if (/\.(ts|tsx)$/.test(e.name)) {
            const lines = fs.readFileSync(p, "utf8").split(/\r?\n/);
            lines.forEach((line, i) => {
              if (!retiredAllowed.has(p) && retiredPat.test(line)) hits.push(`retired:${path.relative(srcDir, p)}:${i + 1}`);
              if (!humanAllowed.has(p) && (humanPat.test(line) || /\bHuman\s*:/.test(line))) hits.push(`human:${path.relative(srcDir, p)}:${i + 1}`);
              if (vergePat.test(line)) hits.push(`verge:${path.relative(srcDir, p)}:${i + 1}`);
            });
          }
        }
      };
      walk(srcDir);
      assert.deepEqual(hits, []);
      assert.ok(VERGE_COORD.cell > 0);
      const legacyAnchor = parseChaosFlowAnchor({ flow_id: 1, source_coord: "[10, 20]", sink_coord: [30, 40] });
      assert.ok(legacyAnchor && legacyAnchor.source.x === 10 && legacyAnchor.sink.y === 40);
      assert.equal(parseChaosFlowAnchor({ flow_id: 1, source_coord: null, sink_coord: [1, 2] }), null);
    });
  });

  describe("Tag Registry & Tag Matrix", () => {
    it("facts predicates, Rule-8 boundary, and canonical tag registry", () => {
      const srcRoot = path.resolve(process.cwd(), "src");
      const factsDir = path.join(srcRoot, "engine", "facts");
      for (const file of fs.readdirSync(factsDir)) {
        if (!file.endsWith(".ts")) continue;
        const src = fs.readFileSync(path.join(factsDir, file), "utf8");
        assert.ok(!/from\s+['"][^'"]*(?:db|api|public)\//.test(src), `${file} violates Rule 8 purity`);
      }
      const famished = { food: FAMINE_FOOD_THRESHOLD - 1, wealth: 500, unrest: 65 };
      assert.equal(facts.famine(famished), true);
      assert.equal(facts.martialLaw(famished), true);
      assert.equal(facts.garrisonStrength(famished), "HIGH");
      assert.deepEqual(factTags(famished).econTags, ["#Famine", "#ResourceScarcity"]);
      const booming = { food: ABUNDANCE_FOOD_THRESHOLD + 150, wealth: 9000, unrest: 10 };
      assert.deepEqual(factTags(booming).econTags, ["#HarvestAbundance", "#CommercialBoom"]);
      assert.ok(factTags(booming, ["#CompassEmbargo"]).econTags.includes("#TradeBlockade"));

      const walkTs = (dir: string, out: string[]) => {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) walkTs(full, out);
          else if (ent.isFile() && ent.name.endsWith(".ts") && ent.name !== "tagRegistry.ts") out.push(full);
        }
      };
      const files: string[] = [];
      for (const r of [path.join(srcRoot, "engine"), path.join(srcRoot, "api"), path.join(srcRoot, "worker")]) {
        if (fs.existsSync(r)) walkTs(r, files);
      }
      const missing: string[] = [];
      for (const file of files) {
        const cleaned = fs.readFileSync(file, "utf8")
          .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "))
          .replace(/(^|[^:\\])\/\/.*$/gm, "$1");
        const strRe = /(['"`])(?:\\.|(?!\1)[^\\])*\1/g;
        let m: RegExpExecArray | null;
        while ((m = strRe.exec(cleaned)) !== null) {
          const lit = m[0];
          const tagRe = /#[A-Z][A-Za-z0-9_:-]*/g;
          let tm: RegExpExecArray | null;
          while ((tm = tagRe.exec(lit)) !== null) {
            const tag = tm[0];
            if (/^#[0-9A-F]{3}([0-9A-F]{3})?([0-9A-F]{2})?$/.test(tag)) continue;
            if (lit.slice(Math.max(0, tm.index - 5), tm.index) === "@exp:" && isRegisteredTag(tag.replace(/:[0-9]+$/, ""))) continue;
            if (!isRegisteredTag(tag)) missing.push(`${path.relative(srcRoot, file)}:${tag}`);
          }
        }
      }
      assert.deepEqual(missing, []);
      assert.ok(ALL_REGISTERED_TAGS.size >= 900);
      assert.equal(getTagGroup("#Famine"), "derived");
      validateTagMeetingRules(TAG_MEETING_RULES);
      assert.deepEqual(visibleTags(["#Brawling", "@exp:#Brawling:123", "@cd:R:1:5", "#Courting"]), ["#Brawling", "#Courting"]);
    });

    it("TagMatrixEngine ignite, douse, collapse, and lockpick cascades", () => {
      const crate: TaggedObject = TagMatrixEngine.createProp("crate_01", "Dry Cedar Contraband Crate", [10, 10], ["flammable", "wood", "container", "dry"], 20);
      const barrel: TaggedObject = TagMatrixEngine.createProp("barrel_01", "Crude Fuel Barrel", [12, 10], ["flammable", "oil", "explosive"], 15);
      TagMatrixEngine.resolveInteraction("Lyra", "IGNITE", crate, ["fire", "flame"], [barrel]);
      assert.ok(crate.tags.has("burning"));
      TagMatrixEngine.resolveInteraction("Orlo", "DOUSE", crate, ["water", "liquid"]);
      assert.ok(!crate.tags.has("burning") && crate.tags.has("wet"));

      const pillar: TaggedObject = TagMatrixEngine.createProp("pillar_01", "Load-Bearing Timber Archway", [20, 20], ["load_bearing", "pillar", "wood"], 10);
      const guard: TaggedObject = { id: "guard_01", name: "Garrison Sentry", type: "NPC", pos: [21, 20], tags: new Set(["mortal", "guard"]), hp: 25, maxHp: 25, isDestroyed: false };
      const col = TagMatrixEngine.resolveInteraction("Harrow", "COLLAPSE", pillar, ["heavy", "demolish", "might"], [guard]);
      assert.ok(pillar.isDestroyed && col.cascades.length > 0);

      const safe: TaggedObject = TagMatrixEngine.createProp("safe_01", "Heavy Iron Strongbox", [30, 30], ["iron", "metal", "locked"], 50);
      TagMatrixEngine.resolveInteraction("Vespera", "PICK_LOCK", safe, ["lockpick", "finesse", "subterfuge"]);
      assert.ok(!safe.tags.has("locked") && safe.tags.has("unlocked"));
    });
  });

  describe("Naming Sheet", () => {
    it("peoples, sheet rules, inheritance, and crew/cult names", () => {
      const rng = mulberry32(20261127);
      const realPlaces = new Set(Object.values(SOUND_SETS).flat().map(n => n.replace(/[\s']/g, "").toLowerCase()));
      for (const p of Object.values(PEOPLES)) {
        const seen = new Set<string>();
        for (let i = 0; i < 1500; i++) {
          const given = p.given.make(rng, {});
          const full = `${given} ${p.family ? p.family.make(rng, {}) : ""}`.trim();
          assert.ok(given.length >= 2 && !isReservedName(full) && !/\bhumans?\b/i.test(full) && !/(.)\1\1\1/.test(given));
          if (p.given.fromRealPlaces) assert.ok(!realPlaces.has(given.toLowerCase()));
          seen.add(full.toLowerCase());
        }
        assert.ok(seen.size >= 60);
      }
      const sample = (key: string, ctx = {}) => Array.from({ length: 200 }, () => {
        const p = PEOPLES[key]!;
        return `${p.given.make(rng, ctx)} ${p.family ? p.family.make(rng, ctx) : ""}`.trim();
      });
      assert.ok(sample("bear", { town: "Snowpeak" }).every(n => n.endsWith(" of Snowpeak")));
      assert.ok(sample("hound").every(n => { const [s, c] = n.split(" "); return HOUND_SKY.includes(s!) && HOUND_COAT.includes(c!); }));
      const tangle = new Set(TANGLE_WORDS.map(w => w.toLowerCase()));
      for (const key of ["vulpine", "simian", "red-panda", "tarsier", "mongoose", "pangolin", "carpenter-ant", "ranidae", "sciurini"]) {
        assert.ok(sample(key).every(n => n.toLowerCase().split(/[\s-]+/).some(w => tangle.has(w))));
      }
      assert.ok(sample("guerrilla-cat").every(n => / of the [A-Z][a-z]+-[A-Z][a-z]+$/.test(n)));
      assert.ok(sample("avian").every(n => / the [A-Z]/.test(n)));
      const book = new NameBook([], { town: "Den-Keep" });
      assert.ok(book.make("Bear-Folk", rng, "of Snowpeak").endsWith(" of Snowpeak"));
      assert.ok(/ the [A-Z]/.test(book.make("Avian", rng, "the Patient")));
      assert.ok(book.make("Hound", rng, "Brindle").endsWith(" Brindle"));
      assert.equal(familyName("Koda of Snowpeak"), "of Snowpeak");
      assert.equal(familyName("Freki Storm-Fang the Younger"), "Storm-Fang");
      assert.ok(Array.from({ length: 50 }, () => dropCorpsHandle(rng)).every(h => h.length > 2));
      assert.ok(Array.from({ length: 50 }, () => mandateLinkName(rng)).every(n => /^[A-Z][\w-]*, [A-Z][a-z]+ Link$/.test(n)));
      assert.ok(Array.from({ length: 200 }, () => wardenSwornName(rng)).every(n => n !== "Thrum"));
      for (const cult of CULTS) assert.ok(cultDrinkName(cult, rng).length > 2);
      assert.deepEqual([0, 0.3, 0.6, 0.95].map(c => corruptName("Slag-Heart", c)), ["Slag-Heart", "Slagg-Heart", "Slaggart", "Slaaa"]);
    });
  });
  describe('B.R.U.T.A.L. v5.0 Rules & Dice', () => {
    it('executes Steps 1-12, worked examples, and Phase 4.3 regressions', () => {
/**
 * B.R.U.T.A.L. TTRPG Draft v5.0 Canonical Rules & Worked Example Test Suite
 * =========================================================================
 * Exercises Steps 1-12 of RULES_TARGET_v5.0.md against Rulebook v3 Draft v5.0 (§5.0)
 * and fails non-zero (Rule 9) if any assertion breaks.
 */


let checksPassed = 0;

function checkTtrpg(condition: unknown, message: string): void {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
  checksPassed++;
}

function assertEq<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`ASSERTION FAILED: ${message} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
  checksPassed++;
}





// 0. DERIVED POOLS & SENSES (HARROW GRIST CANONICAL EXAMPLE)
const harrowAttr: Attributes = {
  might: 7, endurance: 3, fortitude: 5, vitality: 4, reflex: 4, finesse: 3,
  intuition: 4, awareness: 3, willpower: 4, charm: 3, knowledge: 6, logic: 2
};
const derived = calculateCompleteDerivedStats(harrowAttr);
assertEq(derived.pools.health, 13, 'Harrow Health = 4+5+4 = 13');
assertEq(derived.pools.composure, 10, 'Harrow Composure = 4+3+3 = 10');
assertEq(derived.pools.stamina, 14, 'Harrow Stamina = 7+4+3 = 14');
assertEq(derived.pools.focus, 11, 'Harrow Focus = 2+6+3 = 11');
assertEq(derived.senses.perception, 10, 'Harrow Perception = 10');
assertEq(derived.senses.speed, 10, 'Harrow Speed = 10');
assertEq(derived.senses.dodge, 10, 'Harrow Dodge = 10');
assertEq(derived.senses.stealth, 12, 'Harrow Stealth = 12');
assertEq(derived.senses.balance, 16, 'Harrow Balance = 16');
assertEq(derived.senses.footing, 13, 'Harrow Footing = 13');


// STEP 1. THE CLASH
{
  const fighterAStats: Record<string, number> = { might: 7, finesse: 3, endurance: 3, logic: 2 };
  const fighterBStats: Record<string, number> = { knowledge: 6, endurance: 3, might: 4, willpower: 5 };

  // Best stat picked automatically, stances don't pick stats
  assertEq(getBestStatFromMap(fighterAStats).key, 'might', 'Best stat for A is might');
  assertEq(getBestStatFromMap(fighterBStats).key, 'knowledge', 'Best stat for B is knowledge');

  // PRESS vs TRICK: Press beats Trick -> Press has Advantage
  checkTtrpg(doesStanceBeat('PRESS', 'TRICK'), 'PRESS beats TRICK');
  checkTtrpg(!doesStanceBeat('TRICK', 'PRESS'), 'TRICK does not beat PRESS');
  const pressVsTrick = resolveClashTie('PRESS', 'might', 7, 'TRICK', 'finesse', 3, {
    attackerStats: fighterAStats,
    defenderStats: fighterBStats,
    attackerFixedRoll: [2, 10], // keeps 10 via Advantage -> 10+7 = 17
    defenderFixedRoll: [9, 9]   // 9+6 = 15
  });
  assertEq(pressVsTrick.attackerHasAdvantage, true, 'PRESS vs TRICK gives PRESS Advantage');
  assertEq(pressVsTrick.defenderHasAdvantage, false, 'PRESS vs TRICK gives TRICK no Advantage');
  assertEq(pressVsTrick.attackerStatKey, 'might', 'PRESS uses best stat (might)');
  assertEq(pressVsTrick.defenderStatKey, 'knowledge', 'TRICK uses best stat (knowledge), not stance stat');
  assertEq(pressVsTrick.attackerTotal, 17, 'PRESS total uses higher Advantage die 10 + best stat 7');
  assertEq(pressVsTrick.result, 'ATTACKER_WINS_CLASH', 'PRESS wins Clash');

  // PRESS vs HOLD: straight (i vs i+3)
  checkTtrpg(!doesStanceBeat('PRESS', 'HOLD'), 'PRESS does not beat HOLD');
  checkTtrpg(!doesStanceBeat('HOLD', 'PRESS'), 'HOLD does not beat PRESS');
  const pressVsHold = resolveClashTie('PRESS', 'might', 7, 'HOLD', 'endurance', 3, {
    attackerStats: fighterAStats,
    defenderStats: fighterBStats,
    attackerFixedRoll: 5,
    defenderFixedRoll: 6
  });
  assertEq(pressVsHold.attackerHasAdvantage, false, 'PRESS vs HOLD is straight for A');
  assertEq(pressVsHold.defenderHasAdvantage, false, 'PRESS vs HOLD is straight for B');
  assertEq(pressVsHold.attackerTotal, 12, 'A total = 5 + 7 = 12');
  assertEq(pressVsHold.defenderTotal, 12, 'B total = 6 + 6 = 12');
  assertEq(pressVsHold.result, 'MUTUAL_STALEMATE', 'Equal Clash totals tie');
  assertEq(pressVsHold.continuesNextRound, true, 'Tie continues next round');
  assertEq(pressVsHold.staminaCostEach, 1, 'Tie costs 1 Stamina each');
  assertEq(pressVsHold.focusCostEach, 1, 'Tie costs 1 Focus each');

  // PRESS vs FEINT: Feint beats Press -> Feint has Advantage
  checkTtrpg(doesStanceBeat('FEINT', 'PRESS'), 'FEINT beats PRESS');
  const pressVsFeint = resolveClashTie('PRESS', 'might', 7, 'FEINT', 'fortitude', 5, {
    attackerStats: fighterAStats,
    defenderStats: fighterBStats,
    attackerFixedRoll: 6,
    defenderFixedRoll: [2, 11]
  });
  assertEq(pressVsFeint.attackerHasAdvantage, false, 'PRESS vs FEINT gives PRESS no Advantage');
  assertEq(pressVsFeint.defenderHasAdvantage, true, 'PRESS vs FEINT gives FEINT Advantage');
  assertEq(pressVsFeint.defenderTotal, 17, 'FEINT uses Advantage die 11 + best stat 6 = 17');
  assertEq(pressVsFeint.result, 'DEFENDER_WINS_CLASH', 'FEINT wins Clash');

  // TRICK vs TRICK: straight
  const trickVsTrick = resolveClashTie('TRICK', 'might', 7, 'TRICK', 'knowledge', 6, {
    attackerFixedRoll: 8,
    defenderFixedRoll: 4
  });
  assertEq(trickVsTrick.attackerHasAdvantage, false, 'TRICK vs TRICK is straight for attacker');
  assertEq(trickVsTrick.defenderHasAdvantage, false, 'TRICK vs TRICK is straight for defender');

  // Margin of 0 when out of reach -> Graze (NOT Clash)
  const rangedTie = resolveContestedAttack(
    { attackerStat: 5, weaponValue: 2, withinReach: false, fixedRoll: 3 }, // Total 10
    { defenseStat: 8, armorValue: 2, useGuard: true }                      // Guard 10
  );
  assertEq(rangedTie.margin, 0, 'Ranged tie has margin 0');
  assertEq(rangedTie.outcome, 'ATTACKER_SUCCESS', 'Ranged tie becomes ATTACKER_SUCCESS');
  assertEq(rangedTie.tier, 'GRAZE', 'Ranged tie becomes a GRAZE');
}


// STEP 2. STARS AND PAINFUL LESSONS
{
  // rollD12 uses isPainfulLesson (not isScar)
  const sampleRoll = rollD12(false, false, 1);
  assertEq(sampleRoll.isPainfulLesson, true, 'rollD12 exposes isPainfulLesson on nat 1');
  assertEq('isScar' in sampleRoll, false, 'rollD12 no longer has isScar property');

  // Natural 1 that STILL HITS gives no Painful Lesson pip
  const nat1Hits = resolveContestedAttack(
    { attackerStat: 8, weaponValue: 3, fixedRoll: 1 }, // Total 12
    { defenseStat: 6, armorValue: 2, useGuard: true }  // Guard 8 -> margin +4 MINOR
  );
  assertEq(nat1Hits.outcome, 'ATTACKER_SUCCESS', 'Nat 1 with high stats still hits');
  assertEq(nat1Hits.attackerPainfulLesson, false, 'Nat 1 that hits gives no Painful Lesson');

  // Natural 12 that MISSES gives no Star
  const nat12Misses = resolveContestedAttack(
    { attackerStat: 3, weaponValue: 1, fixedRoll: 12 }, // Total 16
    { defenseStat: 8, armorValue: 2, useGuard: false, fixedRoll: 10 } // Active total 20 -> miss
  );
  assertEq(nat12Misses.outcome, 'DEFENDER_SUCCESS', 'Nat 12 vs higher total misses');
  assertEq(nat12Misses.attackerStar, false, 'Nat 12 that misses gives no Star');
  assertEq(nat12Misses.starGained, false, 'Overall starGained false when nat 12 misses');

  // Natural 12 that HITS gives Star; Natural 1 on failed active defense gives Painful Lesson
  const nat12HitsDefNat1 = resolveContestedAttack(
    { attackerStat: 5, weaponValue: 2, fixedRoll: 12 }, // Total 19
    { defenseStat: 4, armorValue: 2, fixedRoll: 1 }   // Total 7
  );
  assertEq(nat12HitsDefNat1.attackerStar, true, 'Nat 12 on hit grants Star');
  assertEq(nat12HitsDefNat1.defenderPainfulLesson, true, 'Nat 1 on failed defense grants Painful Lesson');
}


// STEP 3. REDUCTIONS
{
  const red1 = reduceInjuryTier('MAJOR', {
    ownReductions: ['Hide Trait'],
    allyReductions: ['Mend the Blow'],
    isMendFromAlly: true
  });
  assertEq(red1.finalTier, 'GRAZE', 'Major + own trait + ally Mend = Graze');
  assertEq(red1.ownApplied, 1, '1 own reduction applied');
  assertEq(red1.allyApplied, 1, '1 ally reduction applied');
  assertEq(red1.patientStaminaCost, 0, 'Ally Mend as reduction costs patient 0 Stamina');

  const red2 = reduceInjuryTier('MAJOR', {
    ownReductions: ['Hide Trait', 'Roll With It']
  });
  assertEq(red2.finalTier, 'MINOR', 'Major + two of target own traits = Minor (only one counts)');
  assertEq(red2.ownApplied, 1, 'At most 1 own reduction counts');
}


// STEP 4. THE BILL AT THE COME-DOWN
{
  const fighterA: EntityInjuryState = {
    name: 'Tesh',
    health: 12,
    maxHealth: 12,
    composure: 10,
    maxComposure: 10,
    stamina: 7,
    focus: 8,
    activeWounds: []
  };

  // Minor at S 7 leaves S 7 during the fight, owed 2 -> S 5 after Come-Down
  const afterMinor = applyBrutalInjury(fighterA, 'MINOR', 'HEALTH', 'Knife cut', { location: 'Left Arm' });
  assertEq(afterMinor.updatedState.stamina, 7, 'In fight: Minor leaves Stamina at 7');
  assertEq(afterMinor.updatedState.owed?.stamina, 2, 'In fight: Minor adds 2 Stamina owed');
  assertEq(afterMinor.updatedState.maxHealth, 8, 'Capacity drops immediately (12 -> 8)');
  assertEq(afterMinor.updatedState.disadvantageNextRoll, true, 'Minor gives Disadvantage next roll immediately');
  assertEq(afterMinor.updatedState.activeWounds[0]?.faceUp, false, 'Minor card starts face-down');

  const comeDownA = payAtComeDown(afterMinor.updatedState);
  assertEq(comeDownA.stamina, 5, 'Come-Down subtracts 2 owed from S 7 -> S 5');
  assertEq(comeDownA.composure, 8, 'Come-Down applies shakes (-2 Composure)');
  assertEq(comeDownA.activeWounds[0]?.faceUp, true, 'Come-Down flips Minor card face-up');
  checkTtrpg(comeDownA.lockedTags?.includes('1-ARM'), 'Flipped Left Arm card locks [1-ARM]');

  // Owing 9 at S 3 ends at S 0 and sets Spent (rest is lost, no debt)
  const fighterB: EntityInjuryState = {
    name: 'Owed Nine',
    health: 12,
    maxHealth: 12,
    composure: 2,
    maxComposure: 10,
    stamina: 3,
    focus: 6,
    owed: { stamina: 9, focus: 0 },
    tookComposureInjury: true,
    activeWounds: []
  };
  const comeDownB = payAtComeDown(fighterB);
  assertEq(comeDownB.stamina, 0, 'Owing 9 at S 3 clamps Stamina to 0');
  assertEq(comeDownB.owed?.stamina, 0, 'Owed cleared after Come-Down');
  assertEq(comeDownB.spent?.stamina, true, 'Pool at 0 sets Stamina Spent');
  assertEq(comeDownB.composure, 1, 'Shakes never drop Composure below 1');
}


// STEP 5. SPENT
{
  const spentFighter: EntityInjuryState = {
    name: 'Drained Veteran',
    health: 12,
    maxHealth: 12,
    composure: 10,
    maxComposure: 10,
    stamina: 1,
    focus: 5,
    activeWounds: []
  };
  const spentOne = spendPoolTokens(spentFighter, 'STAMINA', 1, 'TECHNIQUE');
  assertEq(spentOne.allowed, true, 'Spending last Stamina succeeds');
  assertEq(spentOne.updatedState.stamina, 0, 'Stamina now 0');
  assertEq(checkSpentState(spentOne.updatedState).stamina, true, 'Pool at 0 marks Spent');

  const blockedTech = spendPoolTokens(spentOne.updatedState, 'STAMINA', 1, 'TECHNIQUE');
  assertEq(blockedTech.allowed, false, 'Spent blocks Stamina Techniques');
  const blockedReaction = spendPoolTokens(spentOne.updatedState, 'STAMINA', 1, 'REACTION');
  assertEq(blockedReaction.allowed, false, 'Spent blocks Stamina Reactions');

  assertEq(getSpentRollPenalty(spentOne.updatedState, 'BODY_ATTACK').hasDisadvantage, true, 'Spent Stamina -> Body attack at Disadvantage');
  assertEq(getSpentRollPenalty(spentOne.updatedState, 'BODY_CHECK').hasDisadvantage, true, 'Spent Stamina -> Body check at Disadvantage');
  assertEq(getSpentRollPenalty(spentOne.updatedState, 'BODY_DEFENSE').hasDisadvantage, false, 'Spent Stamina -> Active defense rolls normally');

  // Verify combatResolutionEngine applies attackerSpent Disadvantage but NOT defenderSpent
  const spentAttackVsNormalDef = resolveContestedAttack(
    { attackerStat: 6, weaponValue: 3, attackerSpent: true, fixedRolls: [2, 11] }, // Disadv keeps 2 -> 11
    { defenseStat: 5, armorValue: 2, defenderSpent: true, fixedRolls: [1, 11] }   // Not Disadv -> keeps 1 -> wait standard uses first roll [1], or fixedRoll 6 -> 13
  );
  assertEq(spentAttackVsNormalDef.attackerRoll.type, 'DISADVANTAGE', 'Spent maul attack rolls with Disadvantage');
  assertEq(spentAttackVsNormalDef.attackerRoll.final, 2, 'Spent maul attack kept lower die');
  assertEq(spentAttackVsNormalDef.defenderRoll?.type, 'STANDARD', 'Spent defender rolls active defense normally');
}


// STEP 6. DOWN AND DYING
{
  let hero: EntityInjuryState = {
    name: 'Kael',
    health: 8,
    maxHealth: 8,
    composure: 6,
    maxComposure: 6,
    stamina: 8,
    focus: 8,
    activeWounds: []
  };

  hero = applyBrutalInjury(hero, 'MAJOR', 'HEALTH', 'Lance').updatedState; // maxHealth 8 -> 0 -> DOWN
  assertEq(hero.isDown, true, '0 Health puts hero down');
  assertEq(hero.dyingRounds, 6, 'Downed starts at 6 dying rounds');

  const tick1 = advanceDyingRound(hero);
  hero = tick1.updatedState;
  assertEq(hero.dyingRounds, 5, 'Dying count drops by 1 at end of round');
  checkTtrpg(tick1.narration?.includes('Kael is down: 5 rounds'), 'Emits "X is down: N rounds" narration');

  // Minor on downed costs 1 round
  hero = applyBrutalInjury(hero, 'MINOR', 'HEALTH', 'Kick while down').updatedState;
  assertEq(hero.dyingRounds, 4, 'Minor on downed costs 1 round (5 -> 4)');

  // Major on downed costs 2 rounds
  hero = applyBrutalInjury(hero, 'MAJOR', 'HEALTH', 'Heavy cleave while down').updatedState;
  assertEq(hero.dyingRounds, 2, 'Major on downed costs 2 rounds (4 -> 2)');

  // Stabilize with field kit (1 token) stops the count
  const stab = stabilizeDowned(hero, { stamina: 2, focus: 0, hasFieldKit: true, kitPool: 'STAMINA' });
  assertEq(stab.success, true, 'Stabilize with field kit succeeds with 1 token');
  assertEq(stab.updatedHelper.stamina, 1, 'Field kit stabilize costs 1 token');
  assertEq(stab.updatedPatient.isStabilized, true, 'Patient is stabilized');
  assertEq(stab.updatedPatient.dyingRounds, null, 'Dying countdown stopped while stabilized');

  // Hit on someone already stabilized restarts at 6 minus hit cost
  const hitStabilized = applyBrutalInjury(stab.updatedPatient, 'MAJOR', 'HEALTH', 'Stray bolt').updatedState;
  assertEq(hitStabilized.isStabilized, false, 'Hit breaks stabilized status');
  assertEq(hitStabilized.dyingRounds, 4, 'Hit on stabilized restarts at 6 - 2 (Major) = 4');

  // Critical on downed kills
  const critDowned = applyBrutalInjury(hitStabilized, 'CRITICAL', 'HEALTH', 'Coup de grace').updatedState;
  assertEq(critDowned.isDead, true, 'Critical on downed kills immediately');

  // 0 Composure Psychic Break works the same way, stopped by Grounding or Rally
  let mindBreak: EntityInjuryState = {
    name: 'Mirek',
    health: 10,
    maxHealth: 10,
    composure: 8,
    maxComposure: 8,
    stamina: 8,
    focus: 8,
    activeWounds: []
  };
  mindBreak = applyBrutalInjury(mindBreak, 'MAJOR', 'COMPOSURE', 'Horrific vision').updatedState;
  assertEq(mindBreak.isPsychicBreak, true, '0 Composure triggers Psychic Break');
  assertEq(mindBreak.psychicBreakRounds, 6, 'Psychic Break starts at 6 rounds');
  mindBreak = advanceDyingRound(mindBreak).updatedState;
  assertEq(mindBreak.psychicBreakRounds, 5, 'Psychic Break ticks down 1 per round');
  const grounded = groundBroken(mindBreak, { stamina: 1, focus: 1 });
  assertEq(grounded.success, true, 'Grounding with 1 S + 1 F stops Psychic Break');
  assertEq(grounded.updatedPatient.isGrounded, true, 'Patient grounded');
}


// STEP 7. LOCKED TAGS
{
  const legHurt: EntityInjuryState = {
    name: 'Scout',
    health: 10,
    maxHealth: 10,
    composure: 10,
    maxComposure: 10,
    stamina: 8,
    focus: 8,
    baseMoveSpaces: 4,
    activeWounds: []
  };
  const woundedLeg = applyBrutalInjury(legHurt, 'MAJOR', 'HEALTH', 'Hamstring slash', { location: 'Left Leg' }).updatedState;
  const penalties = getLockedTagPenalties(woundedLeg, ['BIPED']);
  assertEq(penalties.hasDisadvantage, true, 'Locked tag gives Disadvantage on rolls needing it');
  assertEq(penalties.zoneMoveMultiplier, 0.5, 'Locked [BIPED] halves Zone Move');
  assertEq(penalties.effectiveMoveSpaces, 2, 'Locked [BIPED] halves space Move (4 -> 2)');
  assertEq(woundedLeg.stamina, 8, 'Locked tag no longer doubles action energy costs');
}


// STEP 8. FOES AS CARDS
{
  // Test 8a: 7-card cutthroat (core x3, knife x2, quick x2) takes Major -> all knife and quick go, core x3 remains
  let onLostFired = false;
  const cutthroat = createFoeStack({
    id: 'foe_cutthroat_1',
    name: 'Guild Cutthroat',
    stake: 'rank-and-file',
    cards: [
      { name: 'Core', kind: 'core', copies: 3 },
      { name: 'Knife', kind: 'ability', copies: 2, grants: ['knife_strike'], onLost: () => { onLostFired = true; } },
      { name: 'Quick', kind: 'trait', copies: 2, grants: ['quick_step'] }
    ]
  });
  const shredRes = shredFoeCards(cutthroat, 'MAJOR'); // Major shreds 4 cards; only 4 non-core exist!
  const remainingCore = shredRes.foe.cards.find(c => c.name === 'Core')?.copies;
  const remainingKnife = shredRes.foe.cards.find(c => c.name === 'Knife')?.copies;
  const remainingQuick = shredRes.foe.cards.find(c => c.name === 'Quick')?.copies;
  assertEq(remainingKnife, 0, 'Cutthroat Knife copies all shredded on Major');
  assertEq(remainingQuick, 0, 'Cutthroat Quick copies all shredded on Major');
  assertEq(remainingCore, 3, 'Cutthroat Core x3 untouched while non-core existed');
  assertEq(onLostFired, true, 'onLost fires when last copy of card goes');
  checkTtrpg(!shredRes.foe.activeGrants.includes('knife_strike'), 'Lost card grants removed');

  // Test 8b: Rank-and-file takes Major (-2) + adjacent ally drops (-2): Resolve 4 -> 0, seeking_exit, NO dice rolled
  let guard = createFoeStack({
    id: 'foe_guard_1',
    name: 'Watchman',
    stake: 'rank-and-file',
    v49Health: 10
  });
  assertEq(guard.resolve, 4, 'Rank-and-file starts at Resolve 4');
  const hitGuard = applyFoeResolveLoss(guard, 'MAJOR_HIT');
  guard = hitGuard.foe;
  assertEq(guard.resolve, 2, 'Major hit drops Resolve 4 -> 2');
  checkTtrpg(guard.narrationLog.some(l => l.includes('wavering')), 'At half Resolve (2/4), emits wavering narration');
  const allyDrop = applyFoeResolveLoss(guard, 'ADJACENT_ALLY_DROPPED');
  guard = allyDrop.foe;
  assertEq(guard.resolve, 0, 'Adjacent ally drop takes Resolve 2 -> 0');
  assertEq(guard.status, 'seeking_exit', 'At 0 Resolve, rank-and-file is seeking_exit');
  assertEq(guard.acceptsQuarter, true, 'At 0 Resolve, accepts any offer of quarter');

  // Test 8c: Killing leader puts every hireling (and rank-and-file) to 0
  const leader = createFoeStack({
    id: 'foe_leader_1',
    name: 'Bandit Captain',
    stake: 'leader',
    cards: [
      { name: 'Core', kind: 'core', copies: 3 },
      { name: 'Command', kind: 'ability', copies: 1, visible: false } // Command forced visible!
    ]
  });
  assertEq(leader.cards.find(c => c.name === 'Command')?.visible, true, 'Command card is always visible even if visible:false passed');
  const hirelingA = createFoeStack({ id: 'foe_h1', name: 'Hireling A', stake: 'hireling', v49Health: 6 });
  const hirelingB = createFoeStack({ id: 'foe_h2', name: 'Hireling B', stake: 'hireling', v49Health: 6 });
  const fanatic = createFoeStack({ id: 'foe_fan_1', name: 'Zealot', stake: 'fanatic', v49Health: 8 });
  const leaderDown = applyFoeResolveLoss(leader, 'LEADER_DOWN', { squad: [hirelingA, hirelingB, fanatic] });
  assertEq(leaderDown.squad[0]?.resolve, 0, 'Killing leader puts hireling A at 0 Resolve');
  assertEq(leaderDown.squad[1]?.resolve, 0, 'Killing leader puts hireling B at 0 Resolve');
  assertEq(leaderDown.squad[2]?.resolve, 8, 'Fanatic does not break on leader drop');

  // Test 8d: Aimed attack & hidden card & boss migration
  const trickster = createFoeStack({
    id: 'foe_trick_1',
    name: 'Poisoner',
    stake: 'veteran',
    cards: [
      { name: 'Core', kind: 'core', copies: 3 },
      { name: 'Viper Poison', kind: 'ability', copies: 2, visible: false },
      { name: 'Twin Dagger', kind: 'ability', copies: 2, visible: true }
    ]
  });
  const badAim = resolveAimedAttackOnFoe({ attackerStat: 7, weaponValue: 2, fixedRolls: [9, 9] }, { defenseStat: 3, armorValue: 1, useGuard: true }, trickster, 'Viper Poison');
  assertEq(badAim.validAimedTarget, false, 'Cannot aim at hidden card');
  const goodAim = resolveAimedAttackOnFoe(
    { attackerStat: 7, weaponValue: 2, fixedRolls: [2, 11] }, // Disadv picks 2 -> total 11 vs Guard 4 -> +7 MAJOR (4 cards: 2 Twin Dagger first!)
    { defenseStat: 3, armorValue: 1, useGuard: true },
    trickster,
    'Twin Dagger'
  );
  assertEq(goodAim.validAimedTarget, true, 'Can aim at visible Twin Dagger card');
  assertEq(goodAim.combat?.attackerRoll.type, 'DISADVANTAGE', 'Aimed attack rolls at Disadvantage');
  assertEq(goodAim.foe.cards.find(c => c.name === 'Twin Dagger')?.copies, 0, 'Aimed card Twin Dagger shredded first');

  const migrated = migrateFoeToStack({ id: 'old_1', name: 'Brigand', health: 13 });
  assertEq(getTotalFoeCards(migrated), 7, 'Stack size = ceil(13 / 2) = 7');
  const boss = migrateFoeToStack({ id: 'boss_1', name: 'Drake Matriarch', health: 40, composure: 22, isBoss: true });
  assertEq(boss.isBoss, true, 'Boss keeps boss flag');
  assertEq(boss.health, 40, 'Boss keeps Health pool');
  assertEq(boss.composure, 22, 'Boss keeps Composure pool');
}


// STEP 9. HEROES' SHOCKS
{
  let hero: EntityInjuryState = {
    name: 'Alden',
    health: 12,
    maxHealth: 12,
    composure: 10,
    maxComposure: 10,
    stamina: 10,
    focus: 10,
    activeWounds: []
  };
  // ALLY_DROPS -> Grief (pair: vitality 4, charm 3 -> best 4) + anchor 1 + roll 3 = 8 < 10 -> Composure Minor!
  const shock1 = resolveHeroShock(hero, harrowAttr, 'ALLY_DROPS', { anchorValue: 1, fixedRoll: 3 });
  assertEq(shock1.triggered, true, 'First Shock in round triggers');
  assertEq(shock1.passed, false, 'Roll 3 + best(vit 4, charm 3) + anchor 1 = 8 < 10 fails');
  assertEq(shock1.composureType, 'Grief', 'ALLY_DROPS deals Grief');
  assertEq(shock1.updatedState.maxComposure, 6, 'Failed Shock inflicts Composure Minor (-4 maxComposure)');

  // Second Shock in same round skipped (max 1 Shock per creature per round)
  const shock2 = resolveHeroShock(shock1.updatedState, harrowAttr, 'ALLY_DIES', { fixedRoll: 1 });
  assertEq(shock2.skippedDueToRoundLimit, true, 'Second Shock in same round is skipped');
  assertEq(shock2.updatedState.maxComposure, 6, 'No extra Composure loss from skipped second Shock');
}


// STEP 10. READY, INTERCEPT, SHOOTING A CHARGER
{
  // Shooter Readies against charger -> hits Minor -> stops charger Move
  const shooterReady = resolveReadyReaction(
    { actorId: 'kestrel', trigger: 'CHARGER', isShooter: true, hasReactionRemaining: true },
    { attackerStat: 6, weaponValue: 2, fixedRoll: 7 }, // 15
    { defenseStat: 7, armorValue: 3, useGuard: true }  // Guard 10 -> +5 MINOR
  );
  assertEq(shooterReady.fired, true, 'Shooter Ready fires');
  assertEq(shooterReady.reactionSpent, true, 'Shooter Ready spends Reaction');
  assertEq(shooterReady.chargerMoveStopped, true, 'Minor hit from shooter Ready stops charger Move');

  // Intercept trigger: foe attacks ally next to guardian -> attack hits guardian instead
  const interceptReady = resolveReadyReaction(
    { actorId: 'harrow', trigger: 'INTERCEPT_ALLY', stepIntoReach: true, hasMoveRemaining: true },
    { attackerStat: 6, weaponValue: 3 },
    { defenseStat: 4, armorValue: 2, useGuard: true },
    {
      attackerParams: { attackerStat: 5, weaponValue: 2, fixedRoll: 4 }, // Total 11
      interceptorDefense: { defenseStat: 5, armorValue: 3, fixedRoll: 7 } // Guard/Def 15 -> deflected!
    }
  );
  assertEq(interceptReady.intercepted, true, 'Intercept redirects attack onto interceptor');
  assertEq(interceptReady.moveSpent, true, '1-space step spends Move');
  assertEq(interceptReady.interceptedAttackResult?.outcome, 'DEFENDER_SUCCESS', 'Redirected attack resolved against interceptor');
}


// STEP 11. TALK
{
  // Persuasion vs target's current Composure
  assertEq(resolvePersuasion({ speakerStatVal: 5, targetComposure: 10, fixedRoll: 12 }).outcome, 'YES_AND_MORE', 'Margin +7 -> YES_AND_MORE');
  assertEq(resolvePersuasion({ speakerStatVal: 5, targetComposure: 10, fixedRoll: 9 }).outcome, 'YES', 'Margin +4 -> YES');
  assertEq(resolvePersuasion({ speakerStatVal: 5, targetComposure: 10, fixedRoll: 6 }).outcome, 'YES_FOR_A_PRICE', 'Margin +1 -> YES_FOR_A_PRICE');
  assertEq(resolvePersuasion({ speakerStatVal: 5, targetComposure: 10, fixedRoll: 3 }).outcome, 'NO', 'Margin -2 -> NO');
  assertEq(resolvePersuasion({ speakerStatVal: 12, targetComposure: 5, againstOrders: true, fixedRoll: 12 }).outcome, 'REJECTED_AGAINST_ORDERS', 'Cannot persuade against orders');

  // One voice: other speakers grant Advantage, second speaker in same round rejected
  const teamPersuasion = resolvePersuasion({
    speakerStatVal: 5,
    targetComposure: 10,
    otherSpeakersCount: 2,
    fixedRolls: [2, 10] // Adv keeps 10 -> 15 vs 10 -> YES (+5)
  });
  assertEq(teamPersuasion.usedAdvantage, true, 'Other speakers grant Advantage');
  assertEq(teamPersuasion.outcome, 'YES', 'Helped persuasion uses Advantage');
  assertEq(teamPersuasion.woundsDealt, 0, 'Persuasion wounds nobody');

  const secondVoice = resolvePersuasion({
    speakerStatVal: 6,
    targetComposure: 10,
    alreadySpokenToTargetThisRound: true
  });
  assertEq(secondVoice.outcome, 'REJECTED_ONE_VOICE', 'One speaker per target per round');

  // Talk in a fight wounds nobody; hostile social attack out of a fight deals Composure injury
  const speakerA: SocialCombatant = { name: 'Orator', stats: { charm: 7 }, composure: 10, maxComposure: 10 };
  const listenerB: SocialCombatant = { name: 'Captain', stats: { willpower: 3 }, composure: 10, maxComposure: 10 };
  const inFightTalk = resolveOpposedSocialContest(speakerA, listenerB, 'charm', { inFight: true });
  assertEq(inFightTalk.composureDamage, 0, 'Talk in a fight deals 0 Composure damage');
}


// STEP 12. BUILDING CHARACTERS (DOUBLING FEE & TECHNIQUE COSTS)
{
  // Harrow example from rulebook: 3 jobs on Might (weapon, armor, Wrangler) -> fee 2 from Stamina
  const harrowJobs = calculateDoublingFee({
    weapons: ['might'],
    armor: 'might',
    paths: ['might', 'vitality']
  });
  assertEq(harrowJobs.staminaFee, 2, '3 jobs on Might cost +1 + +1 = 2 Stamina');
  assertEq(harrowJobs.focusFee, 0, 'No Mind doubling fee for Harrow');

  // Kestrel example: 3 jobs on Awareness (bow, leathers, Lux) -> fee 2 from Focus
  const kestrelJobs = calculateDoublingFee({
    weapons: ['awareness'],
    armor: 'awareness',
    paths: ['awareness', 'logic']
  });
  assertEq(kestrelJobs.focusFee, 2, '3 jobs on Awareness cost 2 Focus');
  assertEq(kestrelJobs.staminaFee, 0, 'No Stamina doubling fee for Kestrel');

  // 5 jobs curve: +1, +1, +2, +2 = 6 total (4th = 4, 2nd = 1)
  assertEq(calculateDoublingFee({ jobCountsByStat: { might: 2 } }).staminaFee, 1, '2 jobs = +1');
  assertEq(calculateDoublingFee({ jobCountsByStat: { might: 3 } }).staminaFee, 2, '3 jobs = +2 total');
  assertEq(calculateDoublingFee({ jobCountsByStat: { might: 4 } }).staminaFee, 4, '4 jobs = +4 total');
  assertEq(calculateDoublingFee({ jobCountsByStat: { might: 5 } }).staminaFee, 6, '5 jobs = +6 total');

  // Techniques paid by what they do
  assertEq(getTechniqueEnergyCost('STRIKE', 1).pool, 'STAMINA', 'Strikes cost Stamina');
  assertEq(getTechniqueEnergyCost('SHOT', 1).pool, 'STAMINA', 'Shots cost Stamina');
  assertEq(getTechniqueEnergyCost('PHYSICAL_DEFENSE', 1).pool, 'STAMINA', 'Physical defenses cost Stamina');
  assertEq(getTechniqueEnergyCost('MOVE', 1).pool, 'STAMINA', 'Moves cost Stamina');
  assertEq(getTechniqueEnergyCost('SOCIAL_ATTACK', 1).pool, 'FOCUS', 'Social attacks cost Focus');
  assertEq(getTechniqueEnergyCost('MIND_DEFENSE', 1).pool, 'FOCUS', 'Mind defenses cost Focus');

  const built = buildOstrakaCustomCharacter({ kingdom: 'Mammal', body7: 'might', trackId: 'track_might' });
  assertEq(built.doublingFee.staminaFee, 1, 'Character builder applies Doubling Fee (+1 for 2 jobs on Might) to Stamina');
  const builtDualSame = buildOstrakaCustomCharacter({ kingdom: 'Mammal', body7: 'might', dualTrackMode: true, trackId: 'track_might', trackId2: 'track_vitality' });
  assertEq(builtDualSame.doublingFee.staminaFee, 1, 'Dual track still applies Doubling Fee for shared stat');
}


// FULL ROUND §5.0 WORKED EXAMPLE

{
  // Participants & declaration order (lowest Perception first): Brute (Perc 6), Kestrel (Perc 12), Harrow (Perc 10)
  const initiatives = [
    { id: 'brute', perception: 6, speed: 9 },
    { id: 'harrow', perception: 10, speed: 10 },
    { id: 'kestrel', perception: 12, speed: 15 }
  ];
  const declareOrder = [...initiatives].sort((a, b) => a.perception - b.perception).map(c => c.id);
  const executeOrder = [...initiatives].sort((a, b) => b.speed - a.speed).map(c => c.id);
  assertEq(declareOrder.join(','), 'brute,harrow,kestrel', 'Declaration: lowest Perception first');
  assertEq(executeOrder.join(','), 'kestrel,harrow,brute', 'Execution: highest Speed first');

  let kestrelState: EntityInjuryState = { name: 'Kestrel', health: 10, maxHealth: 10, composure: 11, maxComposure: 11, stamina: 10, focus: 12, activeWounds: [] };
  let harrowState: EntityInjuryState = { name: 'Harrow', health: 14, maxHealth: 14, composure: 10, maxComposure: 10, stamina: 12, focus: 9, activeWounds: [] };

  let bossLeader = createFoeStack({
    id: 'captain', name: 'Redwall Captain', stake: 'leader',
    cards: [{ name: 'Core', kind: 'core', copies: 3 }, { name: 'War-Horn', kind: 'ability', copies: 2 }]
  });
  let charger = createFoeStack({
    id: 'charger', name: 'Billhook Charger', stake: 'rank-and-file',
    cards: [{ name: 'Core', kind: 'core', copies: 2 }, { name: 'Rush', kind: 'trait', copies: 2 }]
  });

  // 1. Kestrel goes first (Speed 15) and Readies a shot against a charger
  // 2. Charger acts: Kestrel's Ready fires BEFORE the charger arrives, hits MINOR -> stops charger's Move!
  const readyStop = resolveReadyReaction(
    { actorId: 'kestrel', trigger: 'CHARGER', isShooter: true, hasReactionRemaining: true },
    { attackerStat: 6, weaponValue: 2, fixedRoll: 4 }, // Total 12
    { defenseStat: 5, armorValue: 2, useGuard: true }  // Guard 7 -> Margin +5 MINOR
  );
  assertEq(readyStop.chargerMoveStopped, true, 'Worked Example: Kestrel Ready shot stops Charger Move');
  charger = applyHitToFoe(charger, readyStop.readyAttackResult!.tier).foe; // Shreds 2 trait cards
  assertEq(getTotalFoeCards(charger), 2, 'Worked Example: Charger lost Rush x2 cards');

  // 3. Captain strikes Harrow -> margin 0 Clash tie -> Harrow Feints vs Captain Presses -> Harrow wins with Advantage
  const captainStrike = resolveContestedAttack(
    { attackerStat: 6, weaponValue: 2, fixedRoll: 6 }, // 14
    { defenseStat: 5, armorValue: 2, fixedRoll: 7 }   // 14 -> CLASH_TIED!
  );
  assertEq(captainStrike.outcome, 'CLASH_TIED', 'Worked Example: Captain & Harrow lock in Clash');
  const clashOut = resolveClashTie('PRESS', 'might', 6, 'FEINT', 'might', 7, {
    attackerFixedRoll: 5,
    defenderFixedRoll: [2, 11] // FEINT beats PRESS -> Advantage 11 + 7 = 18 vs 11
  });
  assertEq(clashOut.result, 'DEFENDER_WINS_CLASH', 'Worked Example: Harrow FEINT beats PRESS with Advantage');

  // 4. Harrow answers Captain on his turn -> lands MAJOR -> Captain reduced to MINOR by Captain's own trait + ally Ward? Test reduction on Harrow's Major too!
  const harrowHit = resolveContestedAttack(
    { attackerStat: 7, weaponValue: 3, hasAdvantage: true, fixedRolls: [4, 11] }, // 11+10=21 vs Guard 9 -> +12 CRIT
    { defenseStat: 6, armorValue: 3, useGuard: true }
  );
  assertEq(harrowHit.tier, 'CRITICAL', 'Worked Example: Harrow lands Critical (+12)');
  const captainCrushed = applyHitToFoe(bossLeader, harrowHit.tier, { squad: [charger] });
  bossLeader = captainCrushed.foe;
  charger = captainCrushed.squad[0]!;
  assertEq(bossLeader.status, 'down', 'Worked Example: Captain out of cards -> down');
  assertEq(charger.resolve, 0, 'Worked Example: Charger Resolve drops to 0 when leader falls');
  assertEq(charger.status, 'seeking_exit', 'Worked Example: Charger seeks exit and takes quarter');

  // 5. Companion Alden sees an ally drop into 0 HP earlier and makes his 1/round Shock, then stabilizes the fallen ally
  let fallenAlly: EntityInjuryState = { name: 'Lyra', health: 8, maxHealth: 8, composure: 10, maxComposure: 10, stamina: 7, focus: 8, activeWounds: [] };
  fallenAlly = applyBrutalInjury(fallenAlly, 'MAJOR', 'HEALTH', 'Cutlass slash', {
    reductions: { ownReductions: ['Unbroken'], allyReductions: ['Mend the Blow'], isMendFromAlly: true }
  }).updatedState; // Reduced Major -> Graze! Still standing: maxHealth stays 8, owed 1 Stamina, -2 Composure
  assertEq(fallenAlly.maxHealth, 8, 'Worked Example: Own trait + ally Mend reduces Major to Graze');
  assertEq(fallenAlly.owed?.stamina, 1, 'Worked Example: Reduced Graze owes 1 Stamina at Come-Down');

  // Direct unreduced Major knocks Lyra to 0 HP (down: 6 rounds)
  fallenAlly = applyBrutalInjury(fallenAlly, 'MAJOR', 'HEALTH', 'Follow-up cleave').updatedState;
  assertEq(fallenAlly.isDown, true, 'Worked Example: Unreduced Major drops Lyra to 0 HP');
  assertEq(fallenAlly.dyingRounds, 6, 'Worked Example: Downed countdown starts at 6');

  // Kestrel takes 1 Shock in the round on seeing Lyra drop, fails (< 10) -> takes Composure Minor Grief
  const kestrelShock = resolveHeroShock(kestrelState, { ...harrowAttr, vitality: 3, charm: 3 }, 'ALLY_DROPS', { anchorValue: 1, fixedRoll: 4 });
  assertEq(kestrelShock.passed, false, 'Worked Example: Kestrel fails Grief Shock (4+3+1=8 < 10)');
  kestrelState = kestrelShock.updatedState;
  assertEq(kestrelState.maxComposure, 7, 'Worked Example: Failed Shock reduces Kestrel maxComposure 11 -> 7');

  // Round ends: dying countdown ticks (6 -> 5), then Harrow stabilizes Lyra (1 S + 1 F)
  const downTick = advanceDyingRound(fallenAlly);
  fallenAlly = downTick.updatedState;
  assertEq(fallenAlly.dyingRounds, 5, 'Worked Example: End of round dying countdown 6 -> 5');
  checkTtrpg(downTick.narration?.includes('Lyra is down: 5 rounds'), 'Worked Example: Downed narration emitted');
  const stabilizeRes = stabilizeDowned(fallenAlly, { stamina: harrowState.stamina, focus: harrowState.focus });
  assertEq(stabilizeRes.success, true, 'Worked Example: Harrow stabilizes Lyra (1 S + 1 F)');
  harrowState.stamina = stabilizeRes.updatedHelper.stamina;
  harrowState.focus = stabilizeRes.updatedHelper.focus;

  // 6. Harrow took a Minor hit earlier and settled at Come-Down
  harrowState = applyBrutalInjury(harrowState, 'MINOR', 'HEALTH', 'Cutlass cut').updatedState;
  const bleedRes = tickOngoingBleed(harrowState);
  harrowState = payAtComeDown(bleedRes.updatedState);
  assertEq(harrowState.stamina, 9, 'Worked Example: Harrow spent 1 S stabilizing and Come-Down collects 2 owed Stamina (12 -> 11 -> 9)');
  assertEq(harrowState.composure, 8, 'Worked Example: Harrow takes shakes after fight (10 -> 8)');

  // Verify Kestrel pays her Shock Minor Focus bill (2 Focus) + shakes at Come-Down
  kestrelState = payAtComeDown(kestrelState);
  assertEq(kestrelState.focus, 10, 'Worked Example: Kestrel pays 2 Focus owed from Grief Shock (12 -> 10)');
  assertEq(kestrelState.composure, 5, 'Worked Example: Kestrel takes shakes after Shock injury (7 -> 5)');
}


// RULEBOOK §5.0 + §13.2 STOAT CUTTHROAT WORKED ROUND VIA BrutalGameMaster

{
  const gm = new BrutalGameMaster(null as any, '');

  // §13.2 Stoat Cutthroat canonical stats & gear
  const stoatBody = { finesse: 6, reflex: 6, fortitude: 4, might: 4, vitality: 4 };
  const stoatNerve = { intuition: 5, willpower: 4, logic: 4 };
  const stoatSpeed = stoatBody.reflex + Math.min(stoatBody.finesse, stoatBody.vitality) + stoatNerve.logic;
  assertEq(stoatSpeed, 14, '§13.2 Stoat Cutthroat Speed = Reflex 6 + lowest Body 4 + lowest Nerve 4 = 14');
  const stoatGuard = stoatBody.fortitude + 2; // Forge Leathers +2
  const stoatMindGuard = stoatNerve.willpower + 1; // Light Anchor +1
  assertEq(stoatGuard, 6, '§13.2 Stoat Forge Leathers Guard = Fortitude 4 + 2 = 6');
  assertEq(stoatMindGuard, 5, '§13.2 Stoat Mind Guard = Willpower 4 + Light Anchor 1 = 5');

  const stoatCards = [
    { name: 'Finesse (hands)', kind: 'core' as const, copies: 2 },
    { name: 'Reflex (legs)', kind: 'core' as const, copies: 2 },
    { name: 'Intuition (Ambusher)', kind: 'trait' as const, copies: 2, visible: false },
    { name: 'Quick Blades', kind: 'ability' as const, copies: 1 },
  ];
  let stoat1 = createFoeStack({ id: 'stoat_1', name: 'Stoat Cutthroat #1', stake: 'rank-and-file', cards: stoatCards });
  let stoat2 = createFoeStack({ id: 'stoat_2', name: 'Stoat Cutthroat #2', stake: 'rank-and-file', cards: stoatCards });
  assertEq(getTotalFoeCards(stoat1), 7, '§13.2 Stoat stack size = 7 cards');
  assertEq(stoat1.resolve, 4, 'Rank-and-file Stoat Resolve = 4');

  // Round order: lowest Perception declares first, highest Speed (Stoat 14 > Harrow 10) executes first
  const harrowInRound = { name: 'Harrow Grist', health: 13, maxHealth: 13, composure: 10, maxComposure: 10, stamina: 14, focus: 11, activeWounds: [] } as EntityInjuryState;

  // 1. Stoat #1 strikes with Dueling Blade (d12 + 6 + 2) vs Harrow's 1/round Active Defense (d12 + 5 + 2)
  const attack1 = gm.resolveContestedAttack(
    { attackerStat: stoatBody.finesse, weaponValue: 2, fixedRoll: 5 }, // 5 + 6 + 2 = 13
    { defenseStat: 5, armorValue: 2, fixedRoll: 6, useGuard: false }     // 6 + 5 + 2 = 13 -> margin 0
  );
  assertEq(attack1.outcome, 'CLASH_TIED', '§5.0: Exact margin 0 in reach triggers Clash');
  const clash = resolveClashTie('PRESS', 'finesse', stoatBody.finesse, 'FEINT', 'might', harrowAttr.might, {
    attackerFixedRoll: 7,
    defenderFixedRoll: [3, 10], // FEINT beats PRESS -> Advantage keeps 10 + 7 = 17 vs 13
  });
  assertEq(clash.attackerHasAdvantage, false, '§5.8: PRESS does not get Advantage vs FEINT');
  assertEq(clash.defenderHasAdvantage, true, '§5.8: FEINT beats PRESS and rolls with Advantage');
  assertEq(clash.attackerTotal, 13, 'Stoat Clash total = 7 + best stat 6 = 13');
  assertEq(clash.defenderTotal, 17, 'Harrow Clash total = 10 + best stat 7 = 17');
  assertEq(clash.result, 'DEFENDER_WINS_CLASH', 'Harrow wins Clash');

  // 2. Stoat #2 attacks Harrow's Guard (Fortitude 5 + Armor 2 = Guard 7) with active defense already spent
  const attack2 = gm.resolveContestedAttack(
    { attackerStat: stoatBody.finesse, weaponValue: 2, fixedRoll: 5 }, // 13
    { defenseStat: harrowAttr.fortitude, armorValue: 2, useGuard: true } // Guard 7 -> margin +6 MAJOR
  );
  assertEq(attack2.margin, 6, '§5.4: 13 vs Guard 7 = Net Margin +6');
  assertEq(attack2.tier, 'MAJOR', '§5.4: Margin 6 is MAJOR');
  assertEq(attack2.capacityLost, 8, '§5.4: MAJOR loses 8 capacity');
  assertEq(attack2.energyShredded, 4, '§5.4: MAJOR owes 4 energy');

  // Harrow uses 1 own reduction (Hide Trait) + 1 ally Mend the Blow (free for patient) -> Major drops to Graze
  const reduced = reduceInjuryTier(attack2.tier, {
    ownReductions: ['Hide Trait'],
    allyReductions: ['Mend the Blow'],
    isMendFromAlly: true,
  });
  assertEq(reduced.finalTier, 'GRAZE', '§5.0 #3: 1 own + 1 ally drops Major -> Graze');
  assertEq(reduced.patientStaminaCost, 0, '§5.0 #3: Ally Mend costs patient 0 Stamina');
  let harrowAfterHit = applyBrutalInjury(harrowInRound, reduced.finalTier, 'HEALTH', 'Stoat Dueling Blade').updatedState;
  assertEq(harrowAfterHit.stamina, 14, '§5.0 #4: In-fight Stamina remains 14 (1 owed at Come-Down)');
  assertEq(harrowAfterHit.owed?.stamina, 1, '§5.4: Graze owes 1 Stamina');
  assertEq(harrowAfterHit.maxHealth, 13, '§5.4: Graze loses 0 Health capacity');
  assertEq(harrowAfterHit.composure, 8, '§5.4: Graze near miss drops Composure 10 -> 8');

  // 3. Harrow strikes Stoat #1 Guard (4 + 2 = 6): Might 7 + Heavy Weapon 3 + fixedRoll 2 = 12 -> +6 MAJOR
  const harrowStrike = gm.resolveContestedAttack(
    { attackerStat: harrowAttr.might, weaponValue: 3, fixedRoll: 2 },
    { defenseStat: stoatBody.fortitude, armorValue: 2, useGuard: true }
  );
  assertEq(harrowStrike.margin, 6, 'Harrow 12 vs Stoat Guard 6 = +6');
  assertEq(harrowStrike.tier, 'MAJOR', 'Harrow lands MAJOR on Stoat #1');
  const stoat1Hit = applyHitToFoe(stoat1, harrowStrike.tier, { squad: [stoat2] });
  stoat1 = stoat1Hit.foe;
  assertEq(getTotalFoeCards(stoat1), 3, 'Stoat #1 Major shreds 4 cards (7 -> 3)');
  assertEq(stoat1.resolve, 2, 'Stoat #1 Resolve drops 4 -> 2 (wavering)');

  // Harrow finishes Stoat #1 with a Major; adjacent ally Stoat #2 loses -2 Resolve when ally drops, then -2 on its own Major
  const stoat1Finish = applyHitToFoe(stoat1, 'MAJOR', { squad: [stoat2] });
  stoat1 = stoat1Finish.foe;
  stoat2 = stoat1Finish.squad[0]!;
  assertEq(stoat1.status, 'down', 'Stoat #1 out of cards -> down');
  stoat2 = applyFoeResolveLoss(stoat2, 'ADJACENT_ALLY_DROPPED').foe;
  assertEq(stoat2.resolve, 2, '§13.2: Adjacent Stoat #1 drop costs Stoat #2 -2 Resolve (4 -> 2)');
  const stoat2Major = applyHitToFoe(stoat2, 'MAJOR'); // Resolve drops 2 -> 0 after Major
  stoat2 = stoat2Major.foe;
  assertEq(stoat2.resolve, 0, '§13.2: Rank-and-file Stoat #2 drops from Resolve 2 -> 0 on Major');
  assertEq(stoat2.status, 'seeking_exit', 'Stoat #2 at 0 Resolve seeks exit and accepts quarter');

  // 4. Come-Down settles owed energy and shakes
  harrowAfterHit = payAtComeDown(harrowAfterHit);
  assertEq(harrowAfterHit.stamina, 13, '§5.0 #10: Come-Down collects 1 owed Stamina (14 -> 13)');
  assertEq(harrowAfterHit.composure, 6, '§5.0 #10: Come-Down shakes cost -2 Composure (8 -> 6)');
}


// PHASE 4.3 REGRESSION TESTS: v5.0 Leader Minor Down, Mind Bleed, Body Graze Psychic Break, TagMatrix Require-Before-Resist

{
  // 1. Leader downed by a MINOR hit collapses squad Resolve -> 0 (seeking_exit)
  const leaderFoe = createFoeStack({
    id: 'leader_1',
    name: 'Bandit Captain',
    stake: 'leader',
    cards: [{ name: 'Core', kind: 'core', copies: 2 }],
  });
  const hirelingFoe = createFoeStack({
    id: 'hireling_1',
    name: 'Hired Cutthroat',
    stake: 'hireling',
    cards: [{ name: 'Core', kind: 'core', copies: 4 }],
  });
  const minorDownRes = applyHitToFoe(leaderFoe, 'MINOR', { squad: [hirelingFoe] });
  assertEq(minorDownRes.foe.status, 'down', 'Leader drops on 2-card MINOR shred');
  assertEq(minorDownRes.squad[0]!.resolve, 0, 'Squad hireling Resolve collapses to 0 when leader downs on MINOR hit');
  assertEq(minorDownRes.squad[0]!.status, 'seeking_exit', 'Squad hireling enters seeking_exit on leader collapse');

  // 2. Mind-only Major bleed drains Focus only (0 Stamina)
  const mindBleedInit: EntityInjuryState = {
    name: 'Seer',
    health: 20,
    maxHealth: 20,
    composure: 20,
    maxComposure: 20,
    stamina: 10,
    focus: 10,
    activeWounds: [],
  };
  const afterMindMajor = applyBrutalInjury(mindBleedInit, 'MAJOR', 'COMPOSURE', 'Psychic laceration', { composureType: 'Fear' }).updatedState;
  const afterMindBleedTick = tickOngoingBleed({ ...afterMindMajor, bleed: 1 });
  assertEq(afterMindBleedTick.updatedState.stamina, 10, 'Mind-only Major bleed must drain 0 Stamina');
  assertEq(afterMindBleedTick.updatedState.focus, 9, 'Mind-only Major bleed drains 1 Focus');

  // 3. Body GRAZE dropping Composure <= 0 triggers Psychic Break (6 rounds)
  const lowCompInit: EntityInjuryState = {
    name: 'Wounded Guard',
    health: 20,
    maxHealth: 20,
    composure: 2,
    maxComposure: 12,
    stamina: 10,
    focus: 10,
    activeWounds: [],
  };
  const bodyGrazeBreak = applyBrutalInjury(lowCompInit, 'GRAZE', 'HEALTH', 'Near miss grazing bolt').updatedState;
  assertEq(bodyGrazeBreak.composure, 0, 'Body GRAZE drops Composure 2 -> 0');
  assertEq(bodyGrazeBreak.isPsychicBreak, true, 'Body GRAZE dropping Composure to 0 starts Psychic Break');
  assertEq(bodyGrazeBreak.psychicBreakRounds, 6, 'Psychic Break starts with 6-round countdown');

  // 4. TagMatrix checks targetRequiresAny before targetResistsAny
  const plainStone = TagMatrixEngine.createProp('prop_plain_stone', 'Bare Granite Wall', [10, 10], ['stone'], 100);
  const wetCrate = TagMatrixEngine.createProp('prop_wet_crate', 'Soaked Crate', [12, 10], ['wood', 'wet'], 30);
  const stoneFire = TagMatrixEngine.resolveInteraction('Hero', 'IGNITE', plainStone, ['fire']);
  const wetCrateFire = TagMatrixEngine.resolveInteraction('Hero', 'IGNITE', wetCrate, ['fire']);
  assertEq(stoneFire.status, 'SUCCESS', 'Non-flammable bare stone skips RULE_FIRE_IGNITION instead of reporting RESISTED');
  checkTtrpg(!stoneFire.logs.some(l => l.includes('FIRE RESISTED')), 'Bare stone must not trigger RULE_FIRE_IGNITION resistance log');
  assertEq(wetCrateFire.status, 'RESISTED', 'Flammable-yet-wet crate hits targetRequiresAny then targetResistsAny');
}






    });
  });

  describe('Pure Macro Agent step() Units', () => {
/**
 * Pure no-database unit tests for ported Phase 2.3 macro step() functions.
 */

function testEncounterUnit() {
  const emptyDeltas = stepEncounter({ agents: [], cellIds: [10, 20, 30] }, { tick: 2, random: mulberry32(42) });
  assert.equal(emptyDeltas.length, 0);

  const deltas = stepEncounter(
    {
      agents: [
        { id: 1, location_cell_id: 999 },
        { id: 2, location_cell_id: 999 },
      ],
      cellIds: [10, 20, 30, 40, 50],
    },
    { tick: 2, random: mulberry32(42) }
  );
  assert.equal(deltas.length, 2, "Expected one agent.update per wandering agent");
  for (const d of deltas) {
    assert.equal(d.kind, "agent.update");
    assert.ok([10, 20, 30, 40, 50].includes(d.fields.location_cell_id!), "Chosen cell must come from snapshot");
  }
  const replay = stepEncounter(
    {
      agents: [
        { id: 1, location_cell_id: 999 },
        { id: 2, location_cell_id: 999 },
      ],
      cellIds: [10, 20, 30, 40, 50],
    },
    { tick: 2, random: mulberry32(42) }
  );
  assert.deepEqual(deltas, replay, "stepEncounter must be deterministic for a fixed snapshot & seed");
  
}

function makeWeatherBurg(overrides: Partial<WeatherBurgRow>): WeatherBurgRow {
  return {
    burg_id: 1,
    name: "Testburg",
    cell_id: 100,
    food: 5000,
    unrest: 10,
    health: 90,
    pop_null: 100,
    pop_attuned: 0,
    architecture_type: "WOOD",
    center_x: 500,
    center_y: 500,
    river_id: 0,
    cell_flux: 0,
    current_temp: 15,
    river_discharge: 0,
    river_width: 0,
    river_name: null,
    ...overrides,
  };
}

function testWeatherUnit() {
  const baseBounds = { minX: 0, maxX: 1000, minY: 0, maxY: 1000 };

  // (a) Wildfire burns wooden burg heavily vs stone burg lightly
  const wildSnap: WeatherSnapshot = {
    tick: 3,
    season: "Frostin",
    dayOfMonth: 12,
    loreDate: "Test",
    isShadowWeek: false,
    phase: "HALO",
    bounds: baseBounds,
    // The front moves 20 -> 50 this tick, so the burgs are hit on arrival (full damage).
    fronts: [{ id: 1, type: "WILDFIRE", x: 20, y: 50, dx: 30, dy: 0, radius: 10, lifetime: 3 }],
    burgs: [
      makeWeatherBurg({ burg_id: 1, name: "Timberstead", cell_id: 10, architecture_type: "WOOD", center_x: 500, center_y: 500 }),
      makeWeatherBurg({ burg_id: 2, name: "Stonehold", cell_id: 11, architecture_type: "STONE", center_x: 520, center_y: 500 }),
      makeWeatherBurg({ burg_id: 3, name: "Faraway", cell_id: 12, architecture_type: "WOOD", center_x: 950, center_y: 950 }),
    ],
    bleedGroves: [],
    damagedCells: [],
    climateCells: [],
  };
  const wildDeltas = stepWeather(wildSnap, { random: () => 0.99 });
  const woodAdj = wildDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 1) as any;
  const stoneAdj = wildDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 2) as any;
  const farAdj = wildDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 3);
  assert.ok(woodAdj && stoneAdj && !farAdj, "Wildfire must hit wood & stone inside circle and skip faraway");
  assert.ok(woodAdj.food! < stoneAdj.food!, "Wood burg must suffer heavier food loss in wildfire than stone");

  // (a2) A front that already covered the burg last tick only lingers: small food loss, +1 unrest, no deaths.
  const lingerDeltas = stepWeather(
    { ...wildSnap, fronts: [{ id: 1, type: "WILDFIRE", x: 50, y: 50, dx: 0, dy: 0, radius: 10, lifetime: 3 }] },
    { random: () => 0.99 }
  );
  const lingerWood = lingerDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 1) as any;
  assert.ok(lingerWood && lingerWood.unrest === 1 && !lingerWood.popNull && !lingerWood.health, "A lingering front must do only light damage");
  assert.ok(Math.abs(lingerWood.food) < Math.abs(woodAdj.food), "Lingering food loss must be far below the arrival hit");

  // (b) Drought: river-irrigated halves food penalty vs arid cell
  const droughtSnap: WeatherSnapshot = {
    ...wildSnap,
    fronts: [{ id: 2, type: "DROUGHT", x: 20, y: 50, dx: 30, dy: 0, radius: 15, lifetime: 4 }],
    burgs: [
      makeWeatherBurg({ burg_id: 10, name: "RiverTown", cell_id: 20, river_id: 4, river_discharge: 300, cell_flux: 40, center_x: 500, center_y: 500 }),
      makeWeatherBurg({ burg_id: 11, name: "DustTown", cell_id: 21, river_id: 0, river_discharge: 0, cell_flux: 1, center_x: 510, center_y: 500 }),
    ],
  };
  const dDeltas = stepWeather(droughtSnap, { random: () => 0.99 });
  const riverAdj = dDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 10) as any;
  const dustAdj = dDeltas.find((d) => d.kind === "burg.adjust" && d.burgId === 11) as any;
  assert.ok(Math.abs(riverAdj.food!) < Math.abs(dustAdj.food!), "River-irrigated burg must lose less food in drought than arid burg");

  // (c) Hurricane over major river triggers #RiverFlooding
  const hurrSnap: WeatherSnapshot = {
    ...wildSnap,
    fronts: [{ id: 3, type: "HURRICANE", x: 20, y: 50, dx: 30, dy: 0, radius: 10, lifetime: 3 }],
    burgs: [makeWeatherBurg({ burg_id: 20, name: "FloodQuay", cell_id: 30, river_id: 2, river_discharge: 200, river_name: "Great Wash" })],
  };
  const hDeltas = stepWeather(hurrSnap, { random: () => 0.99 });
  const floodTags = hDeltas.find((d) => d.kind === "tags.add" && d.target.kind === "cell" && d.target.cellId === 30) as any;
  assert.ok(floodTags?.tags.includes("#RiverFlooding"), "Hurricane over major river should emit #RiverFlooding tag");

  // (d) MERCY skips full-health cells and heals damaged cell by +3
  const mercySnap: WeatherSnapshot = {
    ...wildSnap,
    phase: "MERCY",
    fronts: [],
    burgs: [],
    damagedCells: [
      { id: 1, eco_health: 100, eco_max: 100 },
      { id: 2, eco_health: 70, eco_max: 100 },
    ],
  };
  const mDeltas = stepWeather(mercySnap, { random: () => 0.99 });
  const healed = mDeltas.filter((d) => d.kind === "cell.adjust");
  assert.equal(healed.length, 1);
  assert.equal((healed[0] as any).cellId, 2);
  assert.equal((healed[0] as any).ecoHealth, 3);
  
}

function testEcologyUnit() {
  const skipped = stepEcology(
    {
      active: false,
      tick: 2,
      season: "Shadowburn",
      loreDate: "Day 2",
      dragonDomain: "Flux",
      dragonName: "Ulex",
      moonPhase: "The Mercy Alignment",
      isPeakChaos: false,
      cells: [],
      burgs: [],
      chaosZones: [],
      groves: [],
    },
    { random: mulberry32(7) }
  );
  assert.equal(skipped.length, 0);

  // Active weekly tick (tick 12, % 4 === 0, % 6 === 0): lush growth, starving predators, weak/strong grove blight, lush & ruined burgs
  const ecoSnap: EcologySnapshot = {
    active: true,
    tick: 12,
    season: "Greenspan",
    loreDate: "Day 12",
    dragonDomain: "Vita",
    dragonName: "Gavusrix",
    moonPhase: "The Leering",
    isPeakChaos: false,
    cells: [
      { id: 1, center_x: 100, center_y: 100, eco_plants: 70, eco_prey: 50, eco_predators: 10, eco_apex: 5, eco_blight: 0, eco_max: 100 },
      { id: 2, center_x: 120, center_y: 100, eco_plants: 20, eco_prey: 10, eco_predators: 20, eco_apex: 5, eco_blight: 55, eco_max: 100 },
    ],
    burgs: [
      { burg_id: 1, name: "Greenshore", cell_id: 1, pop_null: 100, food: 500, unrest: 10, wealth: 100 },
      { burg_id: 2, name: "Blightwatch", cell_id: 2, pop_null: 80, food: 200, unrest: 20, wealth: 50 },
    ],
    chaosZones: [{ id: 1, cell_id: 2, intensity: 60, type: "VOID_RIFT" }],
    groves: [{ id: 1, cell_id: 2, seal_strength: 20 }],
  };
  const deltas = stepEcology(ecoSnap, { random: mulberry32(99) });
  // Ecology writes its cells in one bulk ecology.setCells; read each cell's row out of it.
  const bulk = deltas.find((d) => d.kind === "ecology.setCells") as any;
  const rowOf = (id: number) => {
    const k = bulk ? bulk.cellIds.indexOf(id) : -1;
    return k < 0 ? undefined : { fields: { eco_plants: bulk.plants[k], eco_blight: bulk.blight[k], eco_predators: bulk.predators[k] } };
  };
  const cell1 = rowOf(1) as any;
  const cell2 = rowOf(2) as any;
  assert.ok(cell1?.fields.eco_plants > 70, "Greenspan should boost plants on healthy cell 1");
  assert.ok(cell2?.fields.eco_blight > 55, "Weak grove seal (< 30) must increase blight on cell 2");
  assert.ok(cell2?.fields.eco_predators < 20, "Starving predators must lose population on prey-poor cell 2");
  const lushFood = deltas.filter((d) => d.kind === "burg.adjust" && d.burgId === 1 && (d.food ?? 0) > 0);
  const starveFood = deltas.filter((d) => d.kind === "burg.adjust" && d.burgId === 2 && (d.food ?? 0) < 0);
  assert.ok(lushFood.length >= 1, "Lush flora cell 1 must award +25 food to burg 1");
  assert.ok(starveFood.length >= 1, "Blighted cell 2 must drain food from burg 2");
  
}

function testCalendarUnit() {
  const day1 = stepCalendar({ tick: 1, calendarRowId: 1, chaosBurgIds: [], unrestBurgIds: [] });
  assert.equal(day1.calendar.month, 1);
  assert.equal(day1.calendar.monthName, "Nexar");
  assert.equal(day1.calendar.isShadowWeek, false);
  assert.equal(day1.deltas.length, 1);
  assert.equal(day1.deltas[0]!.kind, "calendar.set");

  const day48 = stepCalendar({ tick: 48, calendarRowId: 1, chaosBurgIds: [1, 2], unrestBurgIds: [1, 3] });
  assert.equal(day48.calendar.dayOfMonth, 48);
  assert.equal(day48.deltas.filter((d) => d.kind === "burg.adjust").length, 4);

  const shadowfall = stepCalendar({ tick: 577, calendarRowId: 1, chaosBurgIds: [1], unrestBurgIds: [1] });
  assert.equal(shadowfall.calendar.isShadowWeek, true);
  assert.equal(shadowfall.calendar.monthName, "Shadowfall");
  assert.equal(shadowfall.deltas.filter((d) => d.kind === "burg.adjust").length, 0, "Shadowfall Day 577 must not fire month-end hemorrhage");
  
}


function testFactionCollapseUnit() {
  const deltas = stepFactionCollapse({
    tick: 12,
    loreDate: "Day 12 of Frost",
    candidates: [
      { id: 10, name: "Kragmere", treasury: 0, cellIds: [101, 102], wars: 2 },
      { id: 11, name: "Ashen Pact", treasury: 500, cellIds: [], wars: 1 },
      { id: 12, name: "Iron Horde", treasury: 250, cellIds: [201], wars: 1 },
      { id: 13, name: "Quiet Remnant", treasury: 100, cellIds: [], wars: 0 },
    ],
  });

  type D = (typeof deltas)[number];
  const endWars = deltas.filter((d): d is Extract<D, { kind: "diplomacy.endWars" }> => d.kind === "diplomacy.endWars");
  assert.deepEqual(endWars.map((d) => d.factionId), [10, 11]);

  const wildCells = deltas.filter((d): d is Extract<D, { kind: "cell.setFaction" }> => d.kind === "cell.setFaction");
  assert.deepEqual(
    wildCells.map((d) => [d.cellId, d.factionId]),
    [[101, null], [102, null]]
  );

  const events = deltas.filter((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.deepEqual(
    events.map((d) => [d.type, d.factionId]),
    [["FACTION_COLLAPSED", 10], ["FACTION_WARS_ENDED", 11]]
  );
  
}

function testMarketUnit() {
  const skipped = stepMarket({ tick: 2, due: false, goods: [], burgs: [], markets: [], prices: [] });
  assert.equal(skipped.deltas.length, 0, "Non-weekly due:false tick must emit zero market deltas");

  const res = stepMarket({
    tick: 7,
    due: true,
    goods: [
      { id: 1, key: "grain", value: 10 },
      { id: 2, key: "wine", value: 20 },
    ],
    burgs: [
      { burgId: 10, marketId: 1, food: 2500, complexInventory: { wine: 4, spices: 5 } },
      { burgId: 11, marketId: 0, food: 500, complexInventory: { spices: 2 } },
    ],
    markets: [
      { id: 1, centerBurgId: 10, goods: { "1": { price: 10, stock: 20, refStock: 25 } } },
    ],
    prices: [
      { commodity: "grain", basePrice: 10, currentPrice: 10, globalDemand: 30 },
      { commodity: "aromatics", basePrice: 25, currentPrice: 20, globalDemand: 0 },
    ],
  });

  assert.equal(res.marketsUpdated, 1);
  assert.equal(res.commoditiesUpdated, 2);
  type D = (typeof res.deltas)[number];
  const mkt = res.deltas.find((d): d is Extract<D, { kind: "market.setGoods" }> => d.kind === "market.setGoods");
  assert.ok(mkt);
  assert.equal(mkt.marketId, 1);
  // Market 1 grain = 25 (from burg 10; burg 11 has marketId 0 so skipped locally), wine = 4
  assert.equal(mkt.goods["1"]?.stock, 25);
  assert.equal(mkt.goods["1"]?.refStock, 25);
  assert.equal(mkt.goods["1"]?.price, 10);
  assert.equal(mkt.goods["2"]?.stock, 4);

  const comms = res.deltas.filter((d): d is Extract<D, { kind: "commodity.set" }> => d.kind === "commodity.set");
  const grain = comms.find((c) => c.commodity === "grain");
  const aromatics = comms.find((c) => c.commodity === "aromatics");
  assert.ok(grain && aromatics);
  // World grain = 25 + 5 = 30 == globalDemand -> price stays 10
  assert.equal(grain.globalSupply, 30);
  assert.equal(grain.currentPrice, 10);
  // Aromatics aliases spices (5 + 2 = 7), globalDemand seeded from supply = 7 -> target 25, next = 20 + 5*0.25 = 21.25
  assert.equal(aromatics.globalSupply, 7);
  assert.equal(aromatics.globalDemand, 7);
  assert.equal(aromatics.currentPrice, 21.25);
  
}


function testGrindCanyonUnit() {
  // Deterministic random stream: 0.0 -> floor(0*8)=0 -> 12 extracted stone on OPEN; 0.9 -> >=0.25 no spawn
  const seq = [0.0, 0.9];
  let idx = 0;
  const rng = () => seq[idx++] ?? 0.9;

  const deltas = stepGrindCanyon(
    {
      tick: 20,
      loreDate: "Day 20 of Frost",
      hasCorpoOutlaw: true,
      activeCanyons: [
        {
          id: 1,
          name: "The Jagged Chasm of Ignis (Flux)",
          cellId: 500,
          dragonName: "Ignis",
          dragonDomain: "Flux",
          dragonstoneRichness: 80,
          stabilityTicksRemaining: 2,
          status: "OPEN",
          minerCrewName: "Crew #1",
          localBurgId: 10,
        },
        {
          id: 2,
          name: "Old Chasm",
          cellId: 501,
          dragonName: "Vespera",
          dragonDomain: "Omen",
          dragonstoneRichness: 10,
          stabilityTicksRemaining: 1,
          status: "COLLAPSING",
          minerCrewName: "Crew #2",
          localBurgId: null,
        },
      ],
      wildCells: [{ id: 900, x: 50, y: 50 }],
      burgs: [{ burgId: 10, name: "Excelsis", cellId: 500, x: 10, y: 10 }],
    },
    rng
  );

  type D = (typeof deltas)[number];
  const upd = deltas.filter((d): d is Extract<D, { kind: "grindCanyon.update" }> => d.kind === "grindCanyon.update");
  assert.equal(upd.length, 2);
  assert.equal(upd[0]?.status, "COLLAPSING");
  assert.equal(upd[0]?.richnessDelta, -12);
  assert.equal(upd[1]?.status, "SEALED");
  assert.equal(upd[1]?.closedTick, 20);

  const lairDel = deltas.find((d): d is Extract<D, { kind: "fringeLair.mutate" }> => d.kind === "fringeLair.mutate");
  assert.ok(lairDel && lairDel.action === "deleteByFactionCell" && lairDel.cellId === 501);

  const outlaw = deltas.find((d): d is Extract<D, { kind: "outlawFaction.adjust" }> => d.kind === "outlawFaction.adjust");
  // 12 * 25 = 300g -> overhead 150 -> net 150
  assert.equal(outlaw?.wealthDelta, 150);

  // Spawn branch when < 3 active and roll < 0.25
  const spawnDeltas = stepGrindCanyon(
    {
      tick: 21,
      loreDate: "Day 21 of Frost",
      hasCorpoOutlaw: true,
      activeCanyons: [],
      wildCells: [{ id: 900, x: 45, y: 45 }],
      burgs: [{ burgId: 10, name: "Excelsis", cellId: 500, x: 40, y: 40 }],
    },
    () => 0.1
  );
  const created = spawnDeltas.find((d): d is Extract<D, { kind: "grindCanyon.create" }> => d.kind === "grindCanyon.create");
  assert.ok(created && created.cellId === 900 && created.status === "OPEN");
  const lairAdd = spawnDeltas.find((d): d is Extract<D, { kind: "fringeLair.mutate" }> => d.kind === "fringeLair.mutate");
  assert.ok(lairAdd && lairAdd.action === "upsert" && lairAdd.burgId === 10);
  
}

function testChaosFlowUnit() {
  const empty = stepChaosFlow({
    tick: 1,
    ctx: { activeFlow: "Mass", dragonDomain: "Tiraton", lunarSurgeMod: 0 },
    anchors: [],
    liveFlows: [],
    pruneCandidates: [],
    shoreCells: [],
    sampleCellsByPoint: [],
    agentCounts: { cultist: 0, warden: 0, chainZealot: 0 },
  });
  assert.equal(empty.deltas.length, 0);
  assert.equal(empty.liveFlows.length, 0);

  const anchor = {
    flowId: 12,
    name: "The Iron Gravity",
    dragonName: "Tiraton",
    elementalPower: "Mass",
    source: { x: 100, y: 100 },
    sink: { x: 900, y: 100 },
  };
  const ctx = { activeFlow: "Mass", dragonDomain: "Tiraton", lunarSurgeMod: 1.2 };
  const testTick = DAYS_PER_WEEK * 14;
  const live = computeChaosFlowState(anchor, testTick, ctx);
  assert.ok(live.currentSurge >= 2.4);
  const bankPt = live.waypoints[2]!;

  let call = 0;
  const seq = [0.05, 0.2, 0.05, 0.6]; // first spawn < 0.10 & < 0.50 (Cultist), second < 0.10 & < 0.80 (Warden)
  const rng = () => seq[call++] ?? 0.99;

  const snap = {
    tick: testTick, // divisible by DAYS_PER_WEEK, 7, and 2
    ctx,
    anchors: [anchor],
    liveFlows: [live],
    pruneCandidates: [
      { flowId: 12, cellId: 50, centerX: bankPt.x, centerY: bankPt.y }, // kept inside corridor
      { flowId: 12, cellId: 51, centerX: 5000, centerY: 5000 }, // drifted outside corridor
    ],
    shoreCells: [
      { cellId: 51, leyTags: ["#DragonLeys_Tiraton"] },
      { cellId: 50, leyTags: ["#DragonLeys_Tiraton"] },
    ],
    sampleCellsByPoint: [
      [
        { id: 101, centerX: bankPt.x, centerY: bankPt.y, ecoBlight: 5 },
        { id: 102, centerX: bankPt.x + 2, centerY: bankPt.y + 2, ecoBlight: 5 },
      ],
      [],
      [],
    ],
    agentCounts: { cultist: 287, warden: 71, chainZealot: 20 },
  };

  const out = stepChaosFlow(snap, { random: rng });
  type D = (typeof out.deltas)[number];

  const flowUpd = out.deltas.find((d): d is Extract<D, { kind: "chaosFlow.update" }> => d.kind === "chaosFlow.update");
  assert.ok(flowUpd && flowUpd.flowId === 12);

  const surgeEvt = out.deltas.find((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.ok(surgeEvt && surgeEvt.type === "CHAOS_SURGE" && surgeEvt.tier === "CRITICAL");

  const tagsRm = out.deltas.filter((d): d is Extract<D, { kind: "tags.remove" }> => d.kind === "tags.remove");
  assert.ok(tagsRm.some((t) => t.target.kind === "cell" && t.target.cellId === 51 && t.tags.includes("#DragonLeys_Tiraton")));
  assert.ok(tagsRm.some((t) => t.target.kind === "cell" && t.target.cellId === 51 && t.tags.includes("#ChaosFlowShores")));
  assert.ok(!tagsRm.some((t) => t.target.kind === "cell" && t.target.cellId === 50));

  const zoneRm = out.deltas.find((d): d is Extract<D, { kind: "chaosZone.remove" }> => d.kind === "chaosZone.remove");
  assert.ok(zoneRm && zoneRm.cellId === 51 && zoneRm.type === "MASS_CHAOS_LEYS");

  const zoneUp = out.deltas.filter((d): d is Extract<D, { kind: "chaosZone.upsert" }> => d.kind === "chaosZone.upsert");
  assert.equal(zoneUp.length, 2);
  assert.equal(zoneUp[0]?.updateOnConflict, true);

  const created = out.deltas.filter((d): d is Extract<D, { kind: "agent.create" }> => d.kind === "agent.create");
  assert.equal(created.length, 2);
  assert.equal(created[0]?.role, "Cultist");
  assert.equal(created[1]?.role, "Warden");

  // Determinism check
  const replayA = stepChaosFlow(snap, { random: mulberry32(77) });
  const replayB = stepChaosFlow(snap, { random: mulberry32(77) });
  assert.equal(JSON.stringify(replayA.deltas), JSON.stringify(replayB.deltas));
  
}

function testAutonomousDramaUnit() {
  const empty = stepAutonomousDrama({ tick: 1, loreDate: "Day 1", burgs: [] });
  assert.equal(empty.clashesOpened, 0);
  assert.equal(empty.deltas.length, 0);

  const out = stepAutonomousDrama({
    tick: 10,
    loreDate: "10th Day",
    burgs: [
      {
        burgId: 4, // (10 + 4) % 2 === 0 -> rival paragon branch
        name: "Ashenford",
        cellId: 200,
        unrest: 60, // > 55 -> oathBroken
        crimeRate: 25,
        food: 300,
        wealth: 500,
        paragons: [
          {
            id: 11,
            name: "Veylan",
            title: "Magistrate",
            want: "seize the grain ledgers.",
            flaw: "pride.",
            lineWontCross: "burning granaries.",
            corruptionScore: 50,
          },
          {
            id: 12,
            name: "Talia",
            title: "Captain",
            want: "hold the square",
            flaw: "rigidity",
            lineWontCross: "bribery",
            corruptionScore: 20,
          },
        ],
        citizens: [],
        cellTags: ["#GrainShortage", "#MartialPatrol"],
      },
      {
        burgId: 5, // (10 + 5) % 2 === 1 -> citizen branch
        name: "Millbrook",
        cellId: 201,
        unrest: 30,
        crimeRate: 10,
        food: 500,
        wealth: 200,
        paragons: [
          {
            id: 21,
            name: "Kael",
            title: null,
            want: null,
            flaw: null,
            lineWontCross: null,
            corruptionScore: 0,
          },
        ],
        citizens: [{ targetTypedId: "citizen:77", name: "Bram", profession: "Miller" }],
        cellTags: [],
      },
    ],
  });

  assert.equal(out.clashesOpened, 2);
  type D = (typeof out.deltas)[number];
  const threads = out.deltas.filter((d): d is Extract<D, { kind: "thread.open" }> => d.kind === "thread.open");
  assert.equal(threads.length, 2);
  assert.deepEqual(threads[0]?.spec.actor_ids, ["paragon:11", "paragon:12"]);
  assert.equal(threads[0]?.spec.rule_id, "AUTONOMOUS_CLASH");
  assert.ok(threads[0]?.spec.stakes.includes("[#GrainShortage, #MartialPatrol]"));
  assert.ok(threads[0]?.spec.stakes.includes("Pressure pushed past their line"));
  assert.deepEqual(threads[1]?.spec.actor_ids, ["paragon:21", "citizen:77"]);

  const adj = out.deltas.filter((d): d is Extract<D, { kind: "burg.adjust" }> => d.kind === "burg.adjust");
  assert.equal(adj.length, 2);

  const evts = out.deltas.filter((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.equal(evts.length, 2);
  assert.equal(evts[0]?.type, "AUTONOMOUS_CLASH");

  const replayA = stepAutonomousDrama({ tick: 10, loreDate: "10th Day", burgs: [] });
  const replayB = stepAutonomousDrama({ tick: 10, loreDate: "10th Day", burgs: [] });
  assert.equal(JSON.stringify(replayA), JSON.stringify(replayB));
  
}

function testCultureReligionUnit() {
  // Find deterministic cellIds that satisfy seededFraction < 0.55 (culture) and < 0.35 / 0.80 (heresy)
  const tick = 10;
  let cultCid = 1;
  while (seededFraction(cultCid, tick, 0x51a1) >= 0.55) cultCid++;
  let heresyCid = 100;
  while (seededFraction(heresyCid, tick, 0x73e2) >= 0.35) heresyCid++;
  let chaosHeresyCid = 200;
  while (seededFraction(chaosHeresyCid, tick, 0x73e2) >= 0.80) chaosHeresyCid++;

  const snap = {
    tick,
    loreDate: "10th Day",
    cultures: [
      { id: 1, name: "Highlander" },
      { id: 2, name: "Imperial" },
    ],
    religions: [
      { id: 0, name: "Unaffiliated", type: "Folk" },
      { id: 1, name: "Eternal Dawn", type: "Organized" },
      { id: 2, name: "Cult of the Crushed", type: "Cult" },
    ],
    templeProtectedCenters: [{ cx: 500, cy: 500 }],
    chaosByCell: [{ cellId: 902, intensity: 80 }],
    cultFrontierRows: [
      { cellId: cultCid, oldCultureId: 1, targetCultureId: 2, factionName: "Avian Empire", burgId: 10, burgName: "Redwatch" },
    ],
    cleanseRows: [
      {
        burgId: 1,
        burgName: "Excelsis",
        orthoReligionId: 1,
        orthoReligionName: "Eternal Dawn",
        targetCellId: 300,
        oldReligionId: 2,
      },
    ],
    heresyRows: [
      // Protected by temple center (dist^2 = 100 <= 400): skipped
      { srcId: 901, srcReligionId: 2, targetCellId: 301, oldReligionId: 1, tx: 510, ty: 500, burgId: null, burgName: null },
      // Normal adjacent heresy spread
      { srcId: 901, srcReligionId: 2, targetCellId: heresyCid, oldReligionId: 1, tx: 100, ty: 100, burgId: 11, burgName: "Fenwick" },
      // Chaos-boosted spread (fallback cult assignment since srcReligionId is non-cult)
      { srcId: 902, srcReligionId: 0, targetCellId: chaosHeresyCid, oldReligionId: 0, tx: 150, ty: 150, burgId: null, burgName: null },
    ],
  };

  const out = stepCultureReligion(snap);
  assert.equal(out.result.cultureConversions, 1);
  assert.equal(out.result.templeReconversions, 1);
  assert.equal(out.result.heresyConversions, 2);

  type D = (typeof out.deltas)[number];
  const cellSets = out.deltas.filter((d): d is Extract<D, { kind: "cell.set" }> => d.kind === "cell.set");
  assert.ok(cellSets.some((d) => d.cellId === cultCid && d.fields.culture_id === 2));
  assert.ok(cellSets.some((d) => d.cellId === 300 && d.fields.religion_id === 1));
  assert.ok(!cellSets.some((d) => d.cellId === 301), "Temple shield within 20 units must block heresy");
  assert.ok(cellSets.some((d) => d.cellId === heresyCid && d.fields.religion_id === 2));
  assert.ok(cellSets.some((d) => d.cellId === chaosHeresyCid && d.fields.religion_id === 2));

  const cAdj = out.deltas.filter((d): d is Extract<D, { kind: "culture.adjustCells" }> => d.kind === "culture.adjustCells");
  assert.ok(cAdj.some((c) => c.cultureId === 1 && c.delta === -1));
  assert.ok(cAdj.some((c) => c.cultureId === 2 && c.delta === 1));

  const rAdj = out.deltas.filter((d): d is Extract<D, { kind: "religion.adjustCells" }> => d.kind === "religion.adjustCells");
  assert.ok(rAdj.some((r) => r.religionId === 0 && r.delta === -1));
  assert.ok(rAdj.some((r) => r.religionId === 1 && r.delta === 0) === false, "Net zero delta must be omitted");

  const bAdj = out.deltas.filter((d): d is Extract<D, { kind: "burg.adjust" }> => d.kind === "burg.adjust");
  assert.ok(bAdj.some((b) => b.burgId === 1 && b.unrest === -1));
  assert.ok(bAdj.some((b) => b.burgId === 11 && b.unrest === 2));

  assert.equal(JSON.stringify(out), JSON.stringify(stepCultureReligion(snap)));
  
}

function testNpcRoutinesUnit() {
  let rollIdx = 0;
  const rolls = [0.05, 0.9]; // Route 1 ambushed (5 < 30), Route 2 delivered (90 >= 15)
  const rng = () => rolls[rollIdx++] ?? 0.99;

  const snap = {
    tick: 12,
    loreDate: "Day 12",
    livingNpcs: [
      {
        id: "npc_1",
        cellId: 10,
        role: "Blacksmith",
        instinct: "WARY" as const,
        temper: "STOIC" as const,
        needs: { food: 0.8, rest: 0.8, coin: 0.5, safety: 0.8, company: 0.5 },
        mood: { fear: 0.1, anger: 0.1, joy: 0.2 },
        beliefs: [],
        socialLinks: [],
        scheduleState: "ROUTINE_WORK" as const,
        burgFood: 250,
        burgWealth: 400,
        burgUnrest: 25,
        burgCrime: 10,
      },
    ],
    recentEvents: [],
    activeRoutes: [
      { sourceBurgId: 1, destBurgId: 2, volume: 100, riskLevel: 2, srcFood: 500, dstFood: 100 }, // 40 food, risk cutoff 30
      { sourceBurgId: 3, destBurgId: 4, volume: 200, riskLevel: 1, srcFood: 600, dstFood: 150 }, // 60 food (capped), risk cutoff 15
    ],
    deceasedNpcs: [
      { id: "dead_smith", cellId: 10, burgId: 5, role: "Master Smith", recent: true },
      { id: "dead_farmer", cellId: 11, burgId: 6, role: "Village Farmer", recent: true },
      { id: "old_dead", cellId: 12, burgId: 7, role: "Artisan", recent: false },
    ],
  };

  const deltas = stepNpcRoutines(snap, { random: rng });
  type D = (typeof deltas)[number];

  const npcUpd = deltas.filter((d): d is Extract<D, { kind: "npcInstance.update" }> => d.kind === "npcInstance.update");
  assert.ok(npcUpd.some((u) => u.npcId === "npc_1" && u.needs !== undefined && u.disposition !== undefined));
  assert.ok(npcUpd.some((u) => u.npcId === "dead_smith" && u.processedForEconomy === true));
  assert.ok(npcUpd.some((u) => u.npcId === "old_dead" && u.processedForEconomy === true));

  const lairRations = deltas.find((d): d is Extract<D, { kind: "fringeLair.addRations" }> => d.kind === "fringeLair.addRations");
  assert.ok(lairRations && lairRations.burgId === 2 && lairRations.rations === 40);

  const ambushEv = deltas.find((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.ok(ambushEv && ambushEv.type === "CARAVAN_AMBUSH" && ambushEv.burgId === 2);

  const bAdj = deltas.filter((d): d is Extract<D, { kind: "burg.adjust" }> => d.kind === "burg.adjust");
  assert.ok(bAdj.some((b) => b.burgId === 4 && b.food === 60 && b.unrest === -2));
  assert.ok(bAdj.some((b) => b.burgId === 5 && b.refinedGoods === -15));
  assert.ok(bAdj.some((b) => b.burgId === 6 && b.food === -10));
  assert.ok(!bAdj.some((b) => b.burgId === 7), "Stale deceased NPC (> 1 day) must not penalize economy");

  assert.equal(
    JSON.stringify(stepNpcRoutines(snap, { random: mulberry32(31) })),
    JSON.stringify(stepNpcRoutines(snap, { random: mulberry32(31) }))
  );
  
}

function testBackgroundDirectorUnit() {
  const inputSnap = {
    tick: 15,
    loreDate: "Day 15",
    moonPhase: "The Open Eye", // isChaosPeak -> BLEED_TAG
    isShadowWeek: false,
    burgsByCell: {
      30627: {
        burgId: 81,
        cellId: 30627,
        name: "Excelsis Citadel",
        unrest: 45, // #MartialLaw, #HighUnrest
        food: 800, // #Famine, #ResourceScarcity
        wealth: 500,
        crimeRate: 10,
      },
    },
    sectors: [
      {
        cellId: 30627,
        rx: 50,
        ry: 50,
        zLayer: 0,
        npcs: [
          {
            id: "1",
            name: "Doran Iron-Bender",
            type: "NPC" as const,
            role: "Blacksmith",
            tags: ["artisan", "#RebelInformant", "craftsman"],
            coords: { x: 20, y: 20 },
          },
        ],
        props: [
          {
            id: "prop_forge_01",
            name: "Artisan Smithy Forge",
            type: "PROP" as const,
            tags: ["forge", "anvil", "workstation"],
            coords: { x: 22, y: 22 },
          },
        ],
        features: { terrain: "urban" },
      },
    ],
  };

  const originalTagsCopy = JSON.stringify(inputSnap.sectors[0]!.npcs[0]!.tags);
  const out = stepBackgroundDirector(inputSnap);

  assert.equal(out.sectorsEvaluated, 1);
  assert.equal(out.sectorsFailed, 0);
  assert.ok(out.sectorsMutated === 1 && out.reactionsFired >= 1, "Expected sector reaction to mutate");
  assert.equal(
    JSON.stringify(inputSnap.sectors[0]!.npcs[0]!.tags),
    originalTagsCopy,
    "stepBackgroundDirector must not mutate caller snapshot entities"
  );

  type D = (typeof out.deltas)[number];
  const layerUpd = out.deltas.find((d): d is Extract<D, { kind: "sectorLayer.update" }> => d.kind === "sectorLayer.update");
  assert.ok(layerUpd && layerUpd.cellId === 30627 && layerUpd.zLayer === 0);
  assert.ok(Array.isArray(layerUpd.features.environmental_tags) && layerUpd.features.environmental_tags.includes(BLEED_TAG));

  const thOpen = out.deltas.find((d): d is Extract<D, { kind: "thread.open" }> => d.kind === "thread.open");
  assert.ok(thOpen && thOpen.bestEffort === true && thOpen.spec.created_tick === 15);

  const evLog = out.deltas.find((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.ok(evLog && evLog.zLayer === 0);

  assert.equal(JSON.stringify(out), JSON.stringify(stepBackgroundDirector(inputSnap)));
  
}

function testMandateUnit() {
  const chosen = planMandateRecruits(
    [
      { burgId: 1, cellId: 100, unrest: 40, name: "Ironhold", popNull: 200, hasWarband: false },
      { burgId: 2, cellId: 101, unrest: 35, name: "Oakhaven", popNull: 200, hasWarband: true },
    ],
    new Set(),
    { random: () => 0.1 }
  );
  assert.equal(chosen.length, 1);
  assert.equal(chosen[0]?.burgId, 1);

  const recruitDeltas = buildMandateRecruitDeltas(
    10,
    "Day 10",
    [{ burg: chosen[0]!, citizen: null }],
    { random: () => 0.1 }
  );
  type D = (typeof recruitDeltas)[number];
  const created = recruitDeltas.find((d): d is Extract<D, { kind: "agent.create" }> => d.kind === "agent.create");
  assert.ok(created && created.role === "Chain_Zealot" && created.homeBurgId === 1 && created.citizenName);
  const forgedEvt = recruitDeltas.find((d): d is Extract<D, { kind: "event.log" }> => d.kind === "event.log");
  assert.ok(forgedEvt && forgedEvt.type === "CHAIN_WARBAND_FORGED");

  const wbDeltas = stepMandateWarbands(
    {
      tick: 15,
      loreDate: "Day 15",
      warbands: [
        // Hunting in home cell -> saturates -> enters PILGRIMAGE_TO_SEAL
        {
          id: 1,
          name: "Inquisitor A",
          citizenName: "Lucian",
          profession: "Mason",
          temper: "VENGEFUL",
          subRole: "Chain_Inquisitor",
          homeBurgId: 10,
          locationCellId: 200,
          targetCellId: 200,
          targetGroveId: null,
          state: "WITCH_HUNTING",
          drainedPower: 40,
          ageTicks: 1,
        },
        // Discharging at weak seal -> grove.adjust + reset + CHAIN_PURIFICATION_IRON event
        {
          id: 2,
          name: "Inquisitor B",
          citizenName: "Mara",
          profession: "Cobbler",
          temper: "BITTER",
          subRole: "Chain_Inquisitor",
          homeBurgId: 10,
          locationCellId: 500,
          targetCellId: 500,
          targetGroveId: 3,
          state: "DISCHARGING_CHAINS",
          drainedPower: 60,
          ageTicks: 5,
        },
      ],
      groves: [
        { id: 3, cellId: 500, dragonName: "Lophex", powerDomain: "Lux", sealStrength: 30, x: 50, y: 50 },
      ],
      homeCellByBurg: { 10: 200 },
      cellCoords: { 200: { x: 40, y: 40 }, 500: { x: 50, y: 50 } },
      findNearestCell: () => 500,
    },
    { random: () => 0.1 }
  );

  type W = (typeof wbDeltas)[number];
  const upd1 = wbDeltas.find((d): d is Extract<W, { kind: "agent.update" }> => d.kind === "agent.update" && d.agentId === 1);
  assert.ok(upd1 && upd1.fields.state === "PILGRIMAGE_TO_SEAL" && upd1.fields.target_grove_id === 3);

  const upd2 = wbDeltas.find((d): d is Extract<W, { kind: "agent.update" }> => d.kind === "agent.update" && d.agentId === 2);
  assert.ok(upd2 && upd2.fields.state === "WITCH_HUNTING" && upd2.fields.drained_power === 0 && upd2.fields.target_cell_id === 200);

  const gAdj = wbDeltas.find((d): d is Extract<W, { kind: "grove.adjust" }> => d.kind === "grove.adjust");
  assert.ok(gAdj && gAdj.groveId === 3 && gAdj.sealDelta === 5);

  const purEvt = wbDeltas.find((d): d is Extract<W, { kind: "event.log" }> => d.kind === "event.log" && d.type === "CHAIN_PURIFICATION_IRON");
  assert.ok(purEvt);
  
}

function testCultistUnit() {
  const noCitizenDeltas = stepCultistRecruitment(
    {
      tick: 5,
      loreDate: "Day 5",
      candidates: [{ burgId: 10, cellId: 200, wealth: 500, unrest: 25, burgName: "Ashenford", citizen: null }],
    },
    { random: () => 0.1 }
  );
  assert.equal(noCitizenDeltas.length, 0, "Rule 7: stepCultistRecruitment skips spawning when no real citizen exists");

  const recDeltas = stepCultistRecruitment(
    {
      tick: 5,
      loreDate: "Day 5",
      candidates: [{
        burgId: 10,
        cellId: 200,
        wealth: 500,
        unrest: 25,
        burgName: "Ashenford",
        citizen: {
          dbCitizenId: 42,
          citizenName: "Orin",
          profession: "Tanner",
          species: "Bear-Folk",
          sparkTier: "SENSITIVE",
          temper: "DESPERATE",
          instinct: "WARY",
          motivation: "Debt",
        },
      }],
    },
    { random: () => 0.1 }
  );
  type R = (typeof recDeltas)[number];
  const created = recDeltas.find((d): d is Extract<R, { kind: "agent.create" }> => d.kind === "agent.create");
  assert.ok(created && created.role === "Cultist" && created.state === "INFILTRATING" && created.corruption === 5);

  const stepDeltas = stepCultists(
    {
      tick: 6,
      loreDate: "Day 6",
      isShadowWeek: false,
      groves: [
        { id: 1, cellId: 500, dragonName: "Ulex", powerDomain: "Flux", sealStrength: 1, x: 200, y: 0, repairRoll: false },
        { id: 2, cellId: 501, dragonName: "Eldra", powerDomain: "Ratio", sealStrength: 80, x: 500, y: 500, repairRoll: true },
      ],
      cultists: [
        // 1. Infiltrator transitioning to TRAVELING_TO_SEAL (needsBesiegers < 144)
        {
          id: 10,
          name: "Cultist A",
          citizenName: "Mara",
          profession: "Weaver",
          temper: "GREEDY",
          subRole: "Cultist_Infiltrator",
          homeBurgId: 10,
          locationCellId: 200,
          targetCellId: null,
          targetGroveId: null,
          state: "INFILTRATING",
          corruption: 10,
          ageTicks: 2,
        },
        // 2. Traveler colliding with Warden at next cell and arriving at grove 1
        {
          id: 11,
          name: "Cultist B",
          citizenName: "Silas",
          profession: "Scribe",
          temper: "DESPERATE",
          subRole: "Cultist_Zealot",
          homeBurgId: 10,
          locationCellId: 499,
          targetCellId: 500,
          targetGroveId: 1,
          state: "TRAVELING_TO_SEAL",
          corruption: 20,
          ageTicks: 5,
        },
        // 3. Veteran besieger shattering grove 1 (sealStrength 1 -> 0 -> apocalypse + chaos zone + ascension)
        {
          id: 12,
          name: "Cultist C",
          citizenName: "Vaelen",
          profession: "Scholar",
          temper: "SCHOLARLY",
          subRole: "Cultist_Zealot",
          homeBurgId: 10,
          locationCellId: 500,
          targetCellId: 500,
          targetGroveId: 1,
          state: "BESIEGING_SEAL",
          corruption: 75,
          ageTicks: 10,
        },
      ],
      wardens: [{ id: 99, name: "Sentinel Kael", role: "Warden", locationCellId: 500 }],
      cellCoords: { 200: { x: 190, y: 0 }, 499: { x: 0, y: 0 }, 500: { x: 200, y: 0 }, 501: { x: 500, y: 500 } },
      findNearestCell: () => 500,
      apocalypseLoggedMessages: [],
      allBurgIds: [10],
    },
    { random: () => 0.1 }
  );

  type C = (typeof stepDeltas)[number];
  const upd10 = stepDeltas.find((d): d is Extract<C, { kind: "agent.update" }> => d.kind === "agent.update" && d.agentId === 10);
  assert.ok(upd10 && upd10.fields.state === "TRAVELING_TO_SEAL" && upd10.fields.sub_role === "Cultist_Zealot");

  const skirmish = stepDeltas.find((d): d is Extract<C, { kind: "event.log" }> => d.kind === "event.log" && d.type === "CULT_WARDEN_SKIRMISH");
  assert.ok(skirmish);

  const asc = stepDeltas.find((d): d is Extract<C, { kind: "event.log" }> => d.kind === "event.log" && d.type === "CULT_PRIEST_ASCENSION");
  assert.ok(asc);

  const apoc = stepDeltas.find((d): d is Extract<C, { kind: "event.log" }> => d.kind === "event.log" && d.type === "WORLD_ENDING_APOCALYPSE");
  assert.ok(apoc && apoc.tier === "CRITICAL");

  const gAdj1 = stepDeltas.find((d): d is Extract<C, { kind: "grove.adjust" }> => d.kind === "grove.adjust" && d.groveId === 1);
  const gAdj2 = stepDeltas.find((d): d is Extract<C, { kind: "grove.adjust" }> => d.kind === "grove.adjust" && d.groveId === 2);
  assert.ok(gAdj1 && gAdj1.sealDelta < 0);
  assert.ok(gAdj2 && gAdj2.sealDelta === 1, "Unbesieged grove with repairRoll must gain +1 outside Shadowfall");
  
}

function testWardenUnit() {
  assert.equal(planWardenAwakening(24, { random: () => 0.01 }), true);
  assert.equal(planWardenAwakening(72, { random: () => 0.5 }), false);

  const awakeDeltas = stepWardenAwakening(
    {
      tick: 12,
      loreDate: "Day 12",
      shouldRecharge: true,
      ward: { id: 7, cellId: 300, flowId: 1, pathName: "Old Pilgrim Road" },
      dbCitizen: {
        id: 55,
        name: "Cassian",
        profession: "Scribe",
        species: "Wolf-Kin",
        sparkTier: "SENSITIVE",
        temper: "STOIC",
        instinct: "WARY",
        motivation: "Keep the peace",
      },
    },
    { random: () => 0.5 }
  );
  type A = (typeof awakeDeltas)[number];
  assert.ok(awakeDeltas.some((d) => d.kind === "ancientWard.recharge"));
  assert.ok(awakeDeltas.some((d) => d.kind === "ancientWard.discharge" && d.wardId === 7));
  const awWarden = awakeDeltas.find((d): d is Extract<A, { kind: "agent.create" }> => d.kind === "agent.create");
  assert.ok(awWarden && awWarden.role === "Warden" && awWarden.state === "PILGRIMAGE_TO_SPIRE");

  const wDeltas = stepWardens(
    {
      tick: 20,
      loreDate: "Day 20",
      groves: [
        { id: 1, cellId: 500, dragonName: "Eldra", powerDomain: "Ratio", sealStrength: 95, x: 50, y: 50 },
        { id: 2, cellId: 501, dragonName: "Vecelo", powerDomain: "Motus", sealStrength: 80, x: 200, y: 200 },
      ],
      wardens: [
        // 1. Defending seal -> slays cultists and repairs grove 2
        {
          id: 101,
          name: "Warden A",
          citizenName: "Theron",
          profession: "Guardian",
          temper: "STOIC",
          sparkTier: "SENSITIVE",
          subRole: "Warden_Sentinel",
          locationCellId: 501,
          targetCellId: 501,
          targetGroveId: 2,
          state: "DEFENDING_SEAL",
          corruption: 10,
          ageTicks: 5,
        },
        // 2. Hunting cultists at terminal corruption -> supernova sacrifice
        {
          id: 102,
          name: "Warden B",
          citizenName: "Kael",
          profession: "Templar",
          temper: "FANATICAL",
          sparkTier: "CHANNELER",
          subRole: "Warden_Sentinel",
          locationCellId: 600,
          targetCellId: 600,
          targetGroveId: 1,
          state: "HUNTING_CULTS",
          corruption: 86,
          ageTicks: 10,
        },
        // 3. Veteran ascending to Eyeless Elder + retiring to crypt tomb on arrival
        {
          id: 103,
          name: "Warden C",
          citizenName: "Orla",
          profession: "Watchman",
          temper: "STOIC",
          sparkTier: "ADEPT",
          subRole: "Warden_Sentinel",
          locationCellId: 10, // VERGE_COORD.cell = 13537, step <= 75 -> arrives
          targetCellId: 13537,
          targetGroveId: 1,
          state: "PATROLLING_FLOW",
          corruption: 5,
          ageTicks: 220,
        },
      ],
      cultists: [
        {
          id: 201,
          name: "Besieger 1",
          role: "Cultist",
          locationCellId: 501,
          cellId: 501,
          state: "BESIEGING_SEAL",
          targetGroveId: 2,
          x: 200,
          y: 200,
        },
        {
          id: 202,
          name: "Prey 1",
          role: "Cultist",
          locationCellId: 600,
          cellId: 600,
          state: "TRAVELING_TO_SEAL",
          targetGroveId: 1,
          x: 300,
          y: 300,
        },
      ],
      flowWaypoints: { 1: [500], 2: [501] },
      hermits: [{ id: 301, name: "Mad Hermit", locationCellId: 400, ageTicks: 1 }],
      hermitCandidatesByMod: { 0: [400, 450] },
      cellCoords: {
        10: { x: 10, y: 10 },
        500: { x: 50, y: 50 },
        501: { x: 200, y: 200 },
        600: { x: 300, y: 300 },
        13537: { x: 15, y: 15 },
      },
      findNearestCell: () => 500,
    },
    { random: () => 0.05 }
  );

  type W = (typeof wDeltas)[number];
  const rms = wDeltas.filter((d): d is Extract<W, { kind: "agent.remove" }> => d.kind === "agent.remove");
  assert.ok(rms.some((r) => r.agentId === 201 && r.diedTick === 20));
  assert.ok(rms.some((r) => r.agentId === 202 && r.diedTick === 20));
  assert.ok(rms.some((r) => r.agentId === 102 && r.reason === "warden_final_sacrifice"));

  const gAdj = wDeltas.find((d): d is Extract<W, { kind: "grove.adjust" }> => d.kind === "grove.adjust");
  assert.ok(gAdj && gAdj.groveId === 2 && gAdj.sealDelta === 1);

  const ascEvt = wDeltas.find((d): d is Extract<W, { kind: "event.log" }> => d.kind === "event.log" && d.type === "WARDEN_BECOMES_EYELESS_ELDER");
  const cryptEvt = wDeltas.find((d): d is Extract<W, { kind: "event.log" }> => d.kind === "event.log" && d.type === "EYELESS_ELDER_CRYPT_VIGIL");
  assert.ok(ascEvt && cryptEvt);

  const hermUpd = wDeltas.find((d): d is Extract<W, { kind: "agent.update" }> => d.kind === "agent.update" && d.agentId === 301);
  assert.ok(hermUpd && hermUpd.fields.location_cell_id === 450);
  
}

function testBurgExpansionUnit() {
  const skipped = stepBurgExpansion(
    {
      tick: 7,
      loreDate: "Day 7",
      maxBurgId: 1350,
      takenNames: ["Ironhold"],
      candidates: [
        {
          burgId: 1,
          name: "Ironhold",
          cellId: 100,
          wealth: 1200,
          food: 900,
          unrest: 10,
          popNull: 1000,
          popAttuned: 100,
          factionId: 2,
          existingSatellites: 0,
          neighborCandidates: [{ id: 101, biome: 4, elevation: 25 }],
        },
      ],
    },
    { random: () => 0.1 }
  );
  assert.equal(skipped.deltas.length, 0);
  assert.equal(skipped.founded.length, 0);

  assert.equal(uniqueBurgName("Iron Timberlands", new Set(["Iron Timberlands"])), "Upper Iron Timberlands");

  const snap = {
    tick: 10,
    loreDate: "Day 10",
    maxBurgId: 1350,
    takenNames: ["Upper-Ironcroft", "High-Pinehurststead", "Oak Timberlands"],
    candidates: [
      // Parent 1: already at max 3 satellites -> skipped
      {
        burgId: 10,
        name: "Fullburg",
        cellId: 200,
        wealth: 2000,
        food: 1000,
        unrest: 5,
        popNull: 1000,
        popAttuned: 50,
        factionId: 1,
        existingSatellites: 3,
        neighborCandidates: [{ id: 201, biome: 4, elevation: 20 }],
      },
      // Parent 2: Grassland (biome 4) -> FARMLAND, claims cell 301
      {
        burgId: 11,
        name: "Greenford",
        cellId: 300,
        wealth: 1000,
        food: 900,
        unrest: 10,
        popNull: 1000,
        popAttuned: 100,
        factionId: 2,
        existingSatellites: 1,
        neighborCandidates: [{ id: 301, biome: 4, elevation: 30 }],
      },
      // Parent 3: Forest (biome 6) -> LOGGING (rng=0.1 < 0.5), avoids already-claimed 301 -> claims 302, dedupes "Oak Timberlands"
      {
        burgId: 12,
        name: "Oak Hold",
        cellId: 305,
        wealth: 900,
        food: 800,
        unrest: 15,
        popNull: 300,
        popAttuned: 5,
        factionId: 2,
        existingSatellites: 0,
        neighborCandidates: [
          { id: 301, biome: 6, elevation: 25 },
          { id: 302, biome: 6, elevation: 25 },
        ],
      },
    ],
  };

  const out = stepBurgExpansion(snap, { random: () => 0.1 });
  assert.equal(out.founded.length, 2);
  assert.equal(out.founded[0]!.type, "FARMLAND");
  assert.equal(out.founded[0]!.cellId, 301);
  assert.equal(out.founded[0]!.burgId, 1351);

  assert.equal(out.founded[1]!.type, "LOGGING");
  assert.equal(out.founded[1]!.cellId, 302, "Second parent must skip cell claimed earlier in same tick");
  assert.equal(out.founded[1]!.burgId, 1352);
  assert.notEqual(out.founded[1]!.name, "Oak Timberlands", "uniqueBurgName must prevent takenNames collision");

  type D = (typeof out.deltas)[number];
  const creates = out.deltas.filter((d): d is Extract<D, { kind: "burg.createSatellite" }> => d.kind === "burg.createSatellite");
  assert.equal(creates.length, 2);

  const fClaims = out.deltas.filter((d): d is Extract<D, { kind: "cell.setFaction" }> => d.kind === "cell.setFaction");
  assert.equal(fClaims.length, 2);
  assert.ok(fClaims.some((c) => c.cellId === 301 && c.factionId === 2));

  const parentSets = out.deltas.filter((d): d is Extract<D, { kind: "burg.set" }> => d.kind === "burg.set");
  const parent3Set = parentSets.find((b) => b.burgId === 12);
  assert.ok(
    parent3Set &&
      // 24 founders mirror Oak Hold's mix (300 Nulls, 5 attuned): round(24 * 5 / 305) = 0 attuned.
      parent3Set.fields.pop_null === 276 &&
      parent3Set.fields.pop_attuned === 5 &&
      parent3Set.fields.wealth === 810 &&
      parent3Set.fields.food === 512
  );

  assert.equal(
    JSON.stringify(stepBurgExpansion(snap, { random: mulberry32(77) })),
    JSON.stringify(stepBurgExpansion(snap, { random: mulberry32(77) }))
  );
  
}

function testChroniclerUnit() {
  // Day 1 -> TURN_LOG; 2 drama events -> REGIONAL_RUMOR
  const d1 = stepChronicler({
    tick: 1,
    loreDate: "Day 1, Sunmelt",
    hasRecentRumor: false,
    dramaEvents: [
      { burgId: 12, cellId: 300, type: "AUTONOMOUS_CLASH", message: "[CLASH] Brawlers clashed in Ironford." },
      { burgId: 15, cellId: 305, type: "BURG_FAMINE", message: "[FAMINE] Granaries emptied in Oakhaven." },
    ],
  });
  type C = (typeof d1)[number];
  const logs = d1.filter((d): d is Extract<C, { kind: "event.log" }> => d.kind === "event.log");
  assert.equal(logs.length, 2);
  assert.equal(logs[0]!.type, "TURN_LOG");
  assert.equal(logs[1]!.type, "REGIONAL_RUMOR");
  assert.equal(logs[1]!.burgId, 12);
  assert.equal(logs[1]!.cellId, 300);
  assert.ok(logs[1]!.message.includes("Brawlers clashed in Ironford.") && logs[1]!.message.includes("Meanwhile, Granaries emptied in Oakhaven."));

  // Cooldown active & non-1st day -> no output
  const d2 = stepChronicler({
    tick: 2,
    loreDate: "Day 2, Sunmelt",
    hasRecentRumor: true,
    dramaEvents: [
      { burgId: 12, cellId: 300, type: "AUTONOMOUS_CLASH", message: "Test A" },
      { burgId: 15, cellId: 305, type: "BURG_FAMINE", message: "Test B" },
    ],
  });
  assert.equal(d2.length, 0);

  assert.equal(
    JSON.stringify(
      stepChronicler({
        tick: 49,
        loreDate: "Day 1, Month 2",
        hasRecentRumor: false,
        dramaEvents: [
          { burgId: null, cellId: 100, type: "THREAD_RESOLVED", message: "[END] Guild dispute settled." },
          { burgId: 8, cellId: null, type: "THREAD_THWARTED_BY_LOCALS", message: "Watch foiled smuggling ring." },
        ],
      })
    ),
    JSON.stringify(
      stepChronicler({
        tick: 49,
        loreDate: "Day 1, Month 2",
        hasRecentRumor: false,
        dramaEvents: [
          { burgId: null, cellId: 100, type: "THREAD_RESOLVED", message: "[END] Guild dispute settled." },
          { burgId: 8, cellId: null, type: "THREAD_THWARTED_BY_LOCALS", message: "Watch foiled smuggling ring." },
        ],
      })
    )
  );
  
}

function testParagonsUnit() {
  // Choose tick=14 so (tick + p.id * 5) % 14 === 0 triggers only when p.id % 14 === 0 -> use p.id = 14 & 28
  const greedyHoarder = stepParagons(
    {
      tick: 14,
      loreDate: "Day 14",
      burgs: [
        {
          burgId: 1,
          name: "Ashport",
          cellId: 100,
          popNull: 1000,
          food: 500, // famine (< 0.6 * 2000)
          health: 90,
          unrest: 10,
          wealth: 500,
          crimeRate: 10,
          port: true,
        },
      ],
      paragons: [
        {
          id: 14,
          burgId: 1,
          outlawId: null,
          domain: "Civil",
          title: "Mayor",
          name: "Vane",
          traits: JSON.stringify(["GREEDY", "USURIOUS"]),
          corruptionScore: 63, // +2 drift -> 65 -> COMPASS_TRADE_EMBARGO, hoards grain (+4 -> 67)
        },
      ],
      cellTagsByCell: {},
    },
    { random: () => 0.25 }
  );

  type P = (typeof greedyHoarder)[number];
  assert.ok(greedyHoarder.some((d) => d.kind === "paragon.setCorruption" && d.paragonId === 14 && d.corruptionScore === 67));
  assert.ok(greedyHoarder.some((d) => d.kind === "event.log" && d.type === "COMPASS_TRADE_EMBARGO"));
  assert.ok(greedyHoarder.some((d) => d.kind === "event.log" && d.type === "MAYOR_HOARD_GRAIN_SPECULATION"));
  assert.ok(greedyHoarder.some((d) => d.kind === "tags.add" && d.tags.includes("#CompassEmbargo")));
  assert.ok(greedyHoarder.some((d) => d.kind === "citizen.tagBurg" && d.burgId === 1));
  const bAdj = greedyHoarder.find((d): d is Extract<P, { kind: "burg.adjust" }> => d.kind === "burg.adjust");
  assert.ok(bAdj && bAdj.wealth === 85 && bAdj.unrest === 12);

  // Compassionate Mayor with #Line_NeverTaxTheStarving helps starving & Security lifts active curfew when unrest drops
  const reliefAndLift = stepParagons(
    {
      tick: 14,
      loreDate: "Day 14",
      burgs: [
        {
          burgId: 2,
          name: "Brightwater",
          cellId: 200,
          popNull: 1000,
          food: 500,
          health: 90,
          unrest: 5, // calm -> lift active curfew
          wealth: 500,
          crimeRate: 5,
          port: false,
        },
      ],
      paragons: [
        {
          id: 14,
          burgId: 2,
          outlawId: null,
          domain: "Civil",
          title: "Burgomaster",
          name: "Clara",
          traits: JSON.stringify(["COMPASSIONATE"]),
          corruptionScore: 4,
        },
        {
          id: 28,
          burgId: 2,
          outlawId: null,
          domain: "Security",
          title: "Watch Commander",
          name: "Dorian",
          traits: JSON.stringify(["STOIC"]),
          corruptionScore: 0,
        },
      ],
      cellTagsByCell: { 200: ["#NightfallCurfewActive"] },
    },
    { random: () => 0.1 }
  );

  assert.ok(reliefAndLift.some((d) => d.kind === "event.log" && d.type === "MAYOR_EXPAND_GRANARY"));
  assert.ok(reliefAndLift.some((d) => d.kind === "event.log" && d.type === "COMMANDER_LIFT_CURFEW"));
  assert.ok(reliefAndLift.some((d) => d.kind === "tags.remove" && d.tags.includes("#NightfallCurfewActive")));

  assert.equal(
    JSON.stringify(
      stepParagons(
        {
          tick: 14,
          loreDate: "Day 14",
          burgs: [
            {
              burgId: 1,
              name: "Ashport",
              cellId: 100,
              popNull: 1000,
              food: 500,
              health: 90,
              unrest: 10,
              wealth: 500,
              crimeRate: 10,
              port: true,
            },
          ],
          paragons: [
            {
              id: 14,
              burgId: 1,
              outlawId: null,
              domain: "Civil",
              title: "Mayor",
              name: "Vane",
              traits: JSON.stringify(["GREEDY"]),
              corruptionScore: 20,
            },
          ],
          cellTagsByCell: {},
        },
        { random: mulberry32(88) }
      )
    ),
    JSON.stringify(
      stepParagons(
        {
          tick: 14,
          loreDate: "Day 14",
          burgs: [
            {
              burgId: 1,
              name: "Ashport",
              cellId: 100,
              popNull: 1000,
              food: 500,
              health: 90,
              unrest: 10,
              wealth: 500,
              crimeRate: 10,
              port: true,
            },
          ],
          paragons: [
            {
              id: 14,
              burgId: 1,
              outlawId: null,
              domain: "Civil",
              title: "Mayor",
              name: "Vane",
              traits: JSON.stringify(["GREEDY"]),
              corruptionScore: 20,
            },
          ],
          cellTagsByCell: {},
        },
        { random: mulberry32(88) }
      )
    )
  );
  
}

function testFactionPlanningUnit() {
  // Weekly tick 7 with faction 1 + 2 at war, faction 1 bankrupt with unit desertion, and conquest outcome
  const deltas = stepFactionPlanning(
    {
      tick: 7,
      loreDate: "Day 7",
      factions: [
        {
          id: 1,
          name: "Avian Empire",
          treasury: 0,
          trait_aggression: 7,
          trait_economy: 5,
          trait_magic: 5,
          fiscal_economy: { pollTax: 0, salesTax: 0, collected: 0, budget: { corruption: 35 } },
        },
        {
          id: 2,
          name: "Hound March",
          treasury: 5000,
          trait_aggression: 8,
          trait_economy: 4,
          trait_magic: 3,
          fiscal_economy: { budget: { corruption: 10 } },
        },
      ],
      burgs: [
        {
          burg_id: 10,
          cell_id: 100,
          faction_id: 1,
          pop_null: 1000,
          pop_attuned: 50,
          wealth: 200,
          food: 800,
          unrest: 10,
          crime_rate: 5,
          health: 90,
          military_forces: JSON.stringify({ infantry: 40, airship: 10 }),
          citadel: true,
          walls: true,
          is_capital: true,
        },
        {
          burg_id: 20,
          cell_id: 200,
          faction_id: 2,
          pop_null: 500,
          pop_attuned: 0,
          wealth: 400,
          food: 500,
          unrest: 10,
          crime_rate: 5,
          health: 90,
          military_forces: JSON.stringify({ infantry: 1 }),
        },
      ],
      units: [
        { id: 101, faction_id: 1, count: 12, status: "ACTIVE" }, // insolvent -> disbands
        // Attacks are fought by regiments, not garrisons (macro/military/army.ts): half of what survives the desertion marches.
        { id: 102, faction_id: 1, unit_type: "infantry", count: 200, status: "ACTIVE", location_cell_id: 100 },
      ],
      paragons: [
        { id: 1, faction_id: 1, title: "EMPEROR", name: "Kael", traits: ["CONQUEROR"], corruption_score: 0 },
        { id: 2, faction_id: 2, title: "WARLORD", name: "Brak", traits: ["CONQUEROR"], corruption_score: 0 },
      ],
      diplomacy: [
        { factionAId: 2, factionBId: 1, status: "WAR", tension: 100 },
      ],
      borders: [{ factionA: 1, factionB: 2 }],
      cellTagsByCell: {},
    },
    { random: () => 0.1 } // aggressor = 1 (0.1 < 0.5), war roll passes (0.1 <= 0.4), conquers weak burg 20
  );

  type F = (typeof deltas)[number];
  assert.ok(deltas.some((d) => d.kind === "factionUnit.update" && d.unitId === 101 && d.count === 0 && d.status === "DISBANDED"));
  assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "FACTION_TROOP_DESERTION"));
  assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "FACTION_CORRUPTION_UNREST"));
  assert.ok(deltas.some((d) => d.kind === "cell.setFaction" && d.cellId === 200 && d.factionId === 1));
  assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "SIEGE_WON"));
  assert.ok(deltas.some((d) => d.kind === "citizen.tagBurg" && d.burgId === 20));
  const f1Upd = deltas.find((d): d is Extract<F, { kind: "faction.update" }> => d.kind === "faction.update" && d.factionId === 1);
  assert.ok(f1Upd && f1Upd.treasurySet === 200, `Expected conquest loot +200 treasurySet, got ${f1Upd?.treasurySet}`);

  // Border tension escalation PEACE -> COLD_WAR on tick 7 when tension >= 62
  const chillDeltas = stepFactionPlanning(
    {
      tick: 7,
      loreDate: "Day 7",
      factions: [
        { id: 1, name: "Realm A", treasury: 5000, fiscal_economy: {} },
        { id: 2, name: "Realm B", treasury: 5000, fiscal_economy: {} },
      ],
      burgs: [
        { burg_id: 1, cell_id: 10, faction_id: 1, pop_null: 2000, wealth: 500, unrest: 0, military_forces: '{"infantry":40}' },
        { burg_id: 2, cell_id: 20, faction_id: 2, pop_null: 2000, wealth: 500, unrest: 0, military_forces: "{}" },
      ],
      units: [],
      paragons: [
        { id: 1, faction_id: 1, title: "EMPEROR", name: "Vance", traits: ["CONQUEROR"], corruption_score: 0 },
      ],
      diplomacy: [{ factionAId: 1, factionBId: 2, status: "PEACE", tension: 63 }],
      borders: [{ factionA: 1, factionB: 2 }],
      cellTagsByCell: {},
    },
    { random: () => 0.5 }
  );
  assert.ok(chillDeltas.some((d) => d.kind === "diplomacy.upsert" && d.status === "COLD_WAR" && d.tension === 65));
  assert.ok(chillDeltas.some((d) => d.kind === "event.log" && d.type === "COLD_WAR_CHILL"));

  // Monthly sovereign action on tick where (tick + 1*7) % 48 === 0 (tick = 41)
  const monthlyDeltas = stepFactionPlanning(
    {
      tick: 41,
      loreDate: "Day 41",
      factions: [
        { id: 1, name: "Empire", treasury: 6000, trait_aggression: 10, trait_economy: 2, trait_magic: 2, fiscal_economy: {} },
        { id: 2, name: "Rival", treasury: 6000, fiscal_economy: {} },
      ],
      burgs: [
        { burg_id: 1, cell_id: 10, faction_id: 1, pop_null: 3000, wealth: 800, unrest: 5, military_forces: '{"infantry":40}' },
        { burg_id: 2, cell_id: 20, faction_id: 2, pop_null: 3000, wealth: 800, unrest: 5, military_forces: '{"infantry":10}' },
      ],
      units: [],
      paragons: [
        { id: 1, faction_id: 1, title: "EMPEROR", name: "Titus", traits: ["CONQUEROR"], corruption_score: 0 },
      ],
      diplomacy: [],
      borders: [{ factionA: 1, factionB: 2 }],
      cellTagsByCell: {},
    },
    { random: () => 0.1 }
  );
  assert.ok(monthlyDeltas.some((d) => d.kind === "diplomacy.upsert" && d.status === "WAR" && d.tension === 100));
  assert.ok(monthlyDeltas.some((d) => d.kind === "event.log" && d.type === "DECLARE_WAR"));

  assert.equal(
    JSON.stringify(
      stepFactionPlanning(
        {
          tick: 7,
          loreDate: "Day 7",
          factions: [{ id: 1, name: "A", treasury: 3000, fiscal_economy: {} }],
          burgs: [{ burg_id: 1, cell_id: 10, faction_id: 1, pop_null: 500, wealth: 100, military_forces: "{}" }],
          units: [],
          paragons: [],
          diplomacy: [],
          borders: [],
          cellTagsByCell: {},
        },
        { random: mulberry32(99) }
      )
    ),
    JSON.stringify(
      stepFactionPlanning(
        {
          tick: 7,
          loreDate: "Day 7",
          factions: [{ id: 1, name: "A", treasury: 3000, fiscal_economy: {} }],
          burgs: [{ burg_id: 1, cell_id: 10, faction_id: 1, pop_null: 500, wealth: 100, military_forces: "{}" }],
          units: [],
          paragons: [],
          diplomacy: [],
          borders: [],
          cellTagsByCell: {},
        },
        { random: mulberry32(99) }
      )
    )
  );
  
}

function testCartelsUnit() {
  // Even tick 10: covers Gilded Compass freight/blockade, Sky-Barons, Legion, Obsidian + Ghostspring cross-transfer,
  // Otters intel, Hedge Wizards charm, lair militia bust + corrupt bribery, and upkeep attrition.
  const baseSnap = {
    tick: 10,
    loreDate: "Day 10",
    dayOfYear: 10,
    cartels: [
      { id: 1, name: "The Gilded Compass", type: "PRIVATEER", originCellId: 100, originBurgId: null, manpower: 100, wealth: 500, heat: 5, workerGroups: 3 },
      { id: 2, name: "Free Sky-Barons", type: "SMUGGLER", originCellId: 200, originBurgId: null, manpower: 50, wealth: 500, heat: 5, workerGroups: 3 },
      { id: 6, name: "The Obsidian Cartel", type: "CARTEL", originCellId: 300, originBurgId: null, manpower: 1800, wealth: 300, heat: 30, workerGroups: 3 },
      { id: 7, name: "The Otters", type: "KREWE", originCellId: 400, originBurgId: null, manpower: 40, wealth: 300, heat: 5, workerGroups: 3 },
      { id: 8, name: "The Ghostspring Subterrane", type: "OUTCAST", originCellId: 500, originBurgId: null, manpower: 40, wealth: 100, heat: 5, workerGroups: 3 },
      { id: 10, name: "The Hedge Wizards", type: "NOMAD", originCellId: 600, originBurgId: null, manpower: 20, wealth: 100, heat: 0, workerGroups: 3 },
    ],
    targetBurgs: [
      { burgId: 11, cellId: 101, name: "Goldport", unrest: 20, popNull: 500, popAttuned: 0, wealth: 450, health: 90, food: 200, rawMaterials: 150, refinedGoods: 50, factionId: 1 },
    ],
    lairs: [
      // Lair 50: heat 43 + 3 = 46 >= 45, milPower = 24 > 15 -> busted!
      { id: 50, factionId: 6, cellId: 101, burgId: 11, lairType: "BUSINESS_FRONT", manpower: 15, heat: 43, burgName: "Goldport", militaryForces: { infantry: 2 }, cartelName: "The Obsidian Cartel" },
      // Lair 51: heat 45 + 3 = 48 >= 45, corrupt commander -> heat reduced!
      { id: 51, factionId: 1, cellId: 102, burgId: 12, lairType: "PUBLIC_TRADE_YARD", manpower: 10, heat: 45, burgName: "Bribeport", militaryForces: { infantry: 4 }, cartelName: "The Gilded Compass" },
      // Lair 52: keeps Ghostspring at >= 1 lair
      { id: 52, factionId: 8, cellId: 500, burgId: null, lairType: "CENTRAL_PEAK_SPRING_CAVERN", manpower: 40, heat: 5, burgName: null, militaryForces: {}, cartelName: "The Ghostspring Subterrane" },
    ],
    commandersByBurg: {
      11: { traits: ["Stoic"], corruptionScore: 0 },
      12: { traits: ["Corrupt"], corruptionScore: 60 },
    },
    activeCanyons: [],
    pendingGhostwindDrops: [],
    lastGhostwindStrikeTick: 0,
    topPowers: [],
    richestBurgByFaction: {},
    outerBurgs: [],
    capitalBurgByFaction: {},
    hireableFactions: [],
    mountainBurgs: [],
    circusCandidates: [],
    crackdownCrowns: [],
    ghostspringOriginBurgId: null,
  };

  // roll = 0.5 -> avoids lair spawn (0.5 >= 0.35), Hedge Wizards roll=0.5 triggers Tier 2 Useful Remedy
  const out = stepCartels(baseSnap, { random: () => 0.5 });
  type T = (typeof out.deltas)[number];

  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "COMPASS_SHIPPING_CONTRACT" && d.outlawId === 1));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "COMPASS_TRADE_BLOCKADE" && d.outlawId === 1));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "SKY_BARON_STEALTH_TRANSPORT" && d.outlawId === 2));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "CARTEL_ARM_RIOTERS" && d.outlawId === 6));
  // Obsidian started at 300 + 200 (arm rioters) = 500 >= 200 -> Ghostspring takes 90 on tick 10 (10 % 4 === 2)!
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "GHOSTSPRING_CARTEL_BYPASS_RUN" && d.outlawId === 8));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "HEDGE_CHARM_USEFUL" && d.outlawId === 10));
  assert.ok(out.deltas.some((d) => d.kind === "citizen.tagBurg" && d.tags.includes("#OtterDenPatron")));
  assert.ok(out.deltas.some((d) => d.kind === "fringeLair.delete" && d.lairId === 50));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "LAIR_BUSTED"));
  assert.ok(out.deltas.some((d) => d.kind === "fringeLair.update" && d.lairId === 51 && d.heat === 30));

  const ghostAdj = out.deltas.find((d): d is Extract<T, { kind: "outlawFaction.adjust" }> => d.kind === "outlawFaction.adjust" && d.outlawId === 8);
  assert.ok(ghostAdj && ghostAdj.wealthDelta === 90);

  const obsidianAdj = out.deltas.find((d): d is Extract<T, { kind: "outlawFaction.adjust" }> => d.kind === "outlawFaction.adjust" && d.outlawId === 6);
  // Upkeep: mp 1800 > 1500 -> neededUpkeep 900 > wealth (500-90=410) -> deserters 144 (-144), wealth -50, heat 30->28, wealth -25 greasePay
  assert.ok(obsidianAdj && obsidianAdj.manpowerDelta === -144 && obsidianAdj.heatDelta === -2);

  assert.equal(
    JSON.stringify(stepCartels(baseSnap, { random: mulberry32(123) })),
    JSON.stringify(stepCartels(baseSnap, { random: mulberry32(123) }))
  );
  
}

function testTradeUnit() {
  const coords: Record<number, { x: number; y: number }> = {
    100: { x: 0, y: 0 },
    101: { x: 20, y: 0 },
    102: { x: 40, y: 0 },
    200: { x: 200, y: 200 },
    201: { x: 220, y: 200 },
    202: { x: 240, y: 200 },
    300: { x: 400, y: 400 },
    301: { x: 420, y: 400 },
  };
  const mockRouter: TradeRouter = {
    getCellCoords: (cid) => coords[cid] ?? null,
    distBetweenCells: (a, b) => {
      if (a === b) return 0;
      const ca = coords[a];
      const cb = coords[b];
      return ca && cb ? Math.hypot(cb.x - ca.x, cb.y - ca.y) : 9999;
    },
    advanceAlongPath: (pathCells, idx) => {
      const nextIndex = Math.min(pathCells.length - 1, idx + 1);
      const nextCellId = pathCells[nextIndex]!;
      return {
        nextIndex,
        nextCellId,
        visitedCells: idx < nextIndex ? [nextCellId] : [],
        arrived: nextIndex >= pathCells.length - 1,
        stepDist: 20,
      };
    },
    findTradeRoute: (opts) => {
      if (opts.blockedCells?.has(opts.fromCellId) || opts.blockedCells?.has(opts.toCellId)) return null;
      return {
        mode: opts.allowedModes[0]!,
        pathCells: [opts.fromCellId, opts.toCellId],
        totalDist: 20,
        etaTicks: 1,
        usesSea: opts.allowedModes[0] === "SEA",
        usesRoad: true,
      };
    },
    computeRiverTollForPath: () => ({ crossings: 0, riverTollGold: 0 }),
    createRouteSearchMemo: () => ({ goalReach: new Map(), dynamicPaths: new Map() }),
  };

  const snap: TradeSnapshot = {
    tick: 12,
    loreDate: "Day 12",
    diplomacy: [{ factionAId: 29, factionBId: 31, status: "WAR" }],
    factions: [
      { id: 29, name: "Avian", fiscalEconomy: {} },
      { id: 30, name: "Allies", fiscalEconomy: {} },
      { id: 31, name: "Rival", fiscalEconomy: {} },
    ],
    cellFactionEntries: [],
    blockedCellIds: [],
    lairs: [
      {
        id: 77,
        factionId: 6,
        cellId: 201,
        burgId: 12,
        lairType: "TOLL_BLOCKADE",
        manpower: 200,
        heat: 10,
        syndicateName: "The Obsidian Cartel",
        inventory: {},
      },
    ],
    goods: [
      { id: 1, name: "Wood", key: "wood", value: 4, carriage: 1, recipes: [] },
      { id: 4, name: "Iron", key: "iron", value: 5, carriage: 1, recipes: [] },
      { id: 9, name: "Grain", key: "grain", value: 3, carriage: 1, recipes: [] },
      { id: 20, name: "Spears", key: "spears", value: 12, carriage: 1, recipes: [{ "1": 2 }] },
      { id: 34, name: "Coal", key: "coal", value: 6, carriage: 1, recipes: [] },
    ],
    markets: [{ id: 1, centerBurgId: 1, goods: {} }],
    burgs: [
      {
        burgId: 1,
        name: "Excelsis",
        cellId: 100,
        factionId: 29,
        factionName: "Avian",
        marketId: 1,
        wealth: 200,
        food: 500,
        urbanTier: 2,
        unrest: 5,
        port: false,
        inventory: { wood: 2 },
        profile: { crafted: [{ goodId: 20, key: "spears", targetOutput: 10 }] },
      },
      {
        burgId: 2,
        name: "WarBorder",
        cellId: 102,
        factionId: 29,
        factionName: "Avian",
        marketId: 1,
        wealth: 5, // skips dispatch
        food: 800,
        urbanTier: 1,
        unrest: 10,
        port: false,
        inventory: {},
        profile: {},
      },
      {
        burgId: 10,
        name: "Grainvale",
        cellId: 101,
        factionId: 30,
        factionName: "Allies",
        marketId: 1,
        wealth: 100,
        food: 900,
        urbanTier: 1,
        unrest: 0,
        port: false,
        inventory: { grain: 10 },
        profile: {},
      },
      {
        burgId: 11,
        name: "Coalfield",
        cellId: 200,
        factionId: 31,
        factionName: "Rival",
        marketId: 1,
        wealth: 100,
        food: 900,
        urbanTier: 1,
        unrest: 0,
        port: false,
        inventory: { coal: 10 },
        profile: {},
      },
      {
        burgId: 12,
        name: "Timberford",
        cellId: 300,
        factionId: 30,
        factionName: "Allies",
        marketId: 1,
        wealth: 100,
        food: 900,
        urbanTier: 1,
        unrest: 0,
        port: false,
        inventory: { wood: 40 },
        profile: {},
      },
    ],
    inTransitShipments: [
      {
        id: 1,
        sourceBurgId: 10,
        destBurgId: 1,
        sourceFactionId: 30,
        destFactionId: 29,
        transportMode: "LAND",
        goodId: 9,
        goodKey: "grain",
        goodName: "Grain",
        quantity: 10,
        totalGold: 60,
        tariffGold: 6,
        guardCount: 0,
        pathCells: [101, 100],
        pathIndex: 0,
        currentCellId: 101,
        etaTicks: 1,
        crewIds: [501, 502],
      },
      {
        id: 2,
        sourceBurgId: 11,
        destBurgId: 2,
        sourceFactionId: 31,
        destFactionId: 29,
        transportMode: "LAND",
        goodId: 34,
        goodKey: "coal",
        goodName: "Coal",
        quantity: 10,
        totalGold: 50,
        tariffGold: 5,
        guardCount: 0,
        pathCells: [200, 102],
        pathIndex: 0,
        currentCellId: 200,
        etaTicks: 1,
        crewIds: [503],
      },
      {
        id: 3,
        sourceBurgId: 12,
        destBurgId: 1,
        sourceFactionId: 30,
        destFactionId: 29,
        transportMode: "LAND",
        goodId: 4,
        goodKey: "iron",
        goodName: "Iron",
        quantity: 8,
        totalGold: 40,
        tariffGold: 2,
        guardCount: 0,
        pathCells: [200, 201, 100],
        pathIndex: 0,
        currentCellId: 200,
        etaTicks: 2,
        crewIds: [504],
      },
    ],
    inTransitCrewMeta: [
      { citizenId: 501, settlementId: 10, profession: "Merchant Factor", lifeStage: "ADULT", allegianceStatus: "ON_CARAVAN" },
      { citizenId: 502, settlementId: 10, profession: "Caravan Drover", lifeStage: "ADULT", allegianceStatus: "ON_CARAVAN" },
      { citizenId: 503, settlementId: 11, profession: "Merchant Factor", lifeStage: "ADULT", allegianceStatus: "ON_CARAVAN" },
      { citizenId: 504, settlementId: 12, profession: "Merchant Factor", lifeStage: "ADULT", allegianceStatus: "ON_CARAVAN" },
    ],
    livingCrew: [
      { citizenId: 701, settlementId: 12, profession: "Merchant Factor" },
      { citizenId: 702, settlementId: 12, profession: "Caravan Drover" },
      { citizenId: 703, settlementId: 12, profession: "Caravan Drover" },
    ],
    cohortCrewCounts: [{ burgId: 12, profession: "Caravan Drover", count: 2 }],
    tradeDeals: [],
  };

  const snapBefore = JSON.stringify(snap);
  const out = stepTrade(snap, { random: () => 0.1, router: mockRouter });
  assert.equal(JSON.stringify(snap), snapBefore, "stepTrade must not mutate caller snapshot");

  assert.equal(out.result.shipmentsDelivered, 1);
  assert.equal(out.result.shipmentsAborted, 1);
  assert.equal(out.result.shipmentsIntercepted, 1);
  assert.equal(out.result.shipmentsDispatched, 1);
  assert.equal(out.result.embargoStalls.length, 1);

  assert.ok(out.deltas.some((d) => d.kind === "tradeShipment.update" && d.shipmentId === 1 && d.status === "DELIVERED"));
  assert.ok(out.deltas.some((d) => d.kind === "tradeShipment.update" && d.shipmentId === 2 && d.status === "ABORTED"));
  assert.ok(out.deltas.some((d) => d.kind === "tradeShipment.update" && d.shipmentId === 3 && d.status === "INTERCEPTED"));

  const b1Inv = out.deltas.find((d) => d.kind === "burgStockpile.setInventory" && d.burgId === 1) as any;
  assert.ok(b1Inv && b1Inv.inventory.grain === 10 && b1Inv.inventory.wood === 2);
  const b1Stats = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 1) as any;
  assert.ok(b1Stats && b1Stats.fields.wealth === 140 && b1Stats.fields.food === 640);
  const b10Stats = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 10) as any;
  assert.ok(b10Stats && b10Stats.fields.wealth === 154);
  assert.ok(out.deltas.some((d) => d.kind === "faction.update" && d.factionId === 29 && d.treasuryDelta === 6));
  const b11Inv = out.deltas.find((d) => d.kind === "burgStockpile.setInventory" && d.burgId === 11) as any;
  assert.ok(b11Inv && b11Inv.inventory.coal === 20); // salvaged 10 back onto 10
  const b2Stats = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 2) as any;
  assert.ok(b2Stats && b2Stats.fields.unrest === 11);

  const lairUpd = out.deltas.find((d) => d.kind === "fringeLair.update" && d.lairId === 77) as any;
  assert.ok(lairUpd && lairUpd.heat === 18 && lairUpd.inventory.iron === 8);
  assert.ok(out.deltas.some((d) => d.kind === "outlawFaction.adjust" && d.outlawId === 6 && d.wealthDelta === 20));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "CARAVAN_RAIDED" && d.outlawId === 6));

  // Timberford (12) escrows 16 wood (40% of 40 = 16 -> 24 remaining), reuses released merchant 504,
  // and crews it with its own two drovers (every worker has a citizen record: no crew is promoted out of the groups)
  const b12Inv = out.deltas.find((d) => d.kind === "burgStockpile.setInventory" && d.burgId === 12) as any;
  assert.ok(b12Inv && b12Inv.inventory.wood === 24);
  assert.equal(out.cohortPromotions.length, 0, "crews are citizens, never promoted out of the trade groups");
  const tokMap = new Map<number, number>();
  const dispatchDeltas = materializeTradeDispatchDeltas(out.pendingDispatches, tokMap, snap.tick);
  const shipCreate = dispatchDeltas.find((d) => d.kind === "tradeShipment.create") as any;
  assert.ok(
    shipCreate &&
      shipCreate.merchantCitizenId === 504 &&
      shipCreate.crewCitizenIds.length === 2 &&
      shipCreate.crewCitizenIds[0] === 702 &&
      shipCreate.crewCitizenIds[1] === 703
  );
  assert.ok(dispatchDeltas.some((d) => d.kind === "citizen.status" && d.citizenId === 504 && d.status === "ON_CARAVAN"));
  assert.ok(dispatchDeltas.some((d) => d.kind === "citizen.status" && d.citizenId === 702 && d.status === "ON_CARAVAN"));
  assert.ok(dispatchDeltas.some((d) => d.kind === "citizen.status" && d.citizenId === 703 && d.status === "ON_CARAVAN"));

  assert.equal(
    JSON.stringify(stepTrade(snap, { random: mulberry32(77), router: mockRouter })),
    JSON.stringify(stepTrade(snap, { random: mulberry32(77), router: mockRouter }))
  );
  
}

function testBurgOperationsUnit() {
  const makeBurg = (overrides: Partial<BurgOpSnap>): BurgOpSnap => ({
    burgId: 1,
    name: "Testburg",
    cellId: 100,
    factionId: 29,
    occupierFactionId: null,
    occupationTicks: 0,
    resistanceStrength: 0,
    parentBurgId: null,
    upstreamBurgId: null,
    food: 2000,
    wealth: 200,
    health: 90,
    unrest: 10,
    crimeRate: 5,
    urbanTier: 1,
    biome: 4,
    architectureType: "MIXED",
    popNull: 100,
    popAttuned: 20,
    recordUnit: 10,
    popGrowthPool: 0,
    popDeparturePool: 0,
    speciesDemographics: "{}",
    militaryForces: {},
    resourceProfile: {
      primary: [
        { goodId: 9, key: "grain", share: 0.5 },
        { goodId: 1, key: "wood", share: 0.5 },
      ],
      crafted: [{ goodId: 59, key: "arms", targetOutput: 2 }],
    },
    production: [],
    currentTemp: 15,
    baseTemp: 15,
    cellFlux: 10,
    riverId: 0,
    riverDischarge: 0,
    cellEcoHealth: 100,
    cellEcoMax: 100,
    workforce: {},
    inventory: {},
    ...overrides,
  });

  const snap: BurgOperationsSnapshot = {
    tick: 28,
    loreDate: "Day 28",
    currentSeason: "Greenspan",
    goods: [
      { id: 1, name: "Wood", key: "wood", value: 4, recipes: [] },
      { id: 4, name: "Iron", key: "iron", value: 5, recipes: [] },
      { id: 9, name: "Grain", key: "grain", value: 3, recipes: [] },
      { id: 34, name: "Coal", key: "coal", value: 6, recipes: [] },
      { id: 59, name: "Arms", key: "arms", value: 14, recipes: [{ "4": 1, "34": 1 }] },
    ],
    burgs: [
      makeBurg({
        burgId: 1,
        name: "Craftburg",
        urbanTier: 2,
        workforce: {
          Woodcutter: { records: 2, people: 20 },
          Farmer: { records: 2, people: 20 },
          Armorer: { records: 4, people: 40 },
        },
        inventory: { iron: 10, coal: 10 },
      }),
      makeBurg({
        burgId: 2,
        name: "Idleforge",
        workforce: {
          Farmer: { records: 2, people: 20 },
          Armorer: { records: 2, people: 20 },
        },
        inventory: { wood: 10, iron: 0, coal: 0 },
      }),
      makeBurg({
        burgId: 3,
        name: "Deficitburg",
        food: 10,
        popNull: 100,
        popAttuned: 0,
        wealth: 10,
        workforce: {},
      }),
      makeBurg({
        burgId: 4,
        name: "Overlogged",
        cellId: 400,
        workforce: { Woodcutter: { records: 15, people: 150 } },
        inventory: { wood: 30 },
        wealth: 50,
        cellEcoHealth: 35,
      }),
      makeBurg({
        burgId: 5,
        name: "Boomgrow",
        food: 5000,
        health: 100,
        unrest: 0,
        popNull: 180,
        popAttuned: 20,
        popGrowthPool: 11.995, // net of births and natural deaths for 200 people crosses one 12-person worker
        recordUnit: 12,
        speciesDemographics: JSON.stringify({ "Wolf-Kin": 1 }),
      }),
      makeBurg({
        burgId: 6,
        name: "Emigrated",
        food: 5000,
        popNull: 50,
        popAttuned: 50,
        popDeparturePool: 25,
        recordUnit: 12,
      }),
      makeBurg({
        burgId: 7,
        name: "FamineGhost",
        factionId: 30,
        wealth: 0,
        food: 0,
        popNull: 3,
        popAttuned: 2,
        popGrowthPool: -6, // a deficit beyond its 5 people (fed by scraps, it still has a trickle of births)
        recordUnit: 12,
      }),
      makeBurg({
        burgId: 10,
        name: "Breadbasket",
        food: 5000,
        popNull: 100,
        popAttuned: 0,
        upstreamBurgId: 12,
      }),
      makeBurg({
        burgId: 12,
        name: "CapitalHub",
        food: 5000,
        popNull: 100,
        popAttuned: 0,
      }),
      makeBurg({
        burgId: 20,
        name: "OccupiedCity",
        cellId: 200,
        food: 5000,
        unrest: 44,
        occupierFactionId: 31,
        occupationTicks: 2,
        resistanceStrength: 50,
        militaryForces: { infantry: 5 },
      }),
    ],
    chaosIntensityEntries: [],
    blockadedCellIds: [],
    floodedCellIds: [],
    droughtCellIds: [],
    infrastructure: [{ burgId: 1, type: "FARM", level: 1 }],
    activeProjects: [{ id: 1, burgId: 1, projectType: "URBAN_TIER", targetTier: 3, ticksRemaining: 1 }],
    outlaws: [{ id: 1, manpower: 100 }],
    occupierTraitsByFactionEntries: [[31, ["Bloodthirsty"]]],
  };

  const snapBefore = JSON.stringify(snap);
  const out = stepBurgOperations(snap, { random: mulberry32(99) });
  assert.equal(JSON.stringify(snap), snapBefore, "stepBurgOperations must not mutate snap");

  // 1. Production & Active project completion
  assert.ok(out.deltas.some((d) => d.kind === "activeProject.advanceAll"));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "BURG_URBAN_GROWTH" && d.burgId === 1));
  const b1Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 1) as any;
  assert.equal(b1Set?.fields.urban_tier, 3, "Completed active project should elevate urban_tier to 3");
  const b1Inv = out.deltas.find((d) => d.kind === "burgStockpile.setInventory" && d.burgId === 1) as any;
  assert.ok(b1Inv && b1Inv.inventory.arms > 0 && b1Inv.inventory.iron < 10 && b1Inv.inventory.coal < 10);

  const b2Inv = out.deltas.find((d) => d.kind === "burgStockpile.setInventory" && d.burgId === 2) as any;
  assert.equal(b2Inv?.inventory.wood, 10, "Zero woodcutters must yield 0 wood");
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "WORKSHOP_INPUT_SHORTAGE" && d.burgId === 2));

  // 2. Food relief + tribute flow
  const b3Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 3) as any;
  assert.ok(b3Set && b3Set.fields.food > 0, "Deficitburg must receive breadbasket grain relief");

  // 3. Infrastructure: the overlogged town starts a camp project (buildings.ts; it stands once built, and only
  //    then shrinks what the cell can carry), and its hand loggers collapse the cell's ecology.
  assert.ok(
    out.deltas.some((d) => d.kind === "buildProject.create" && d.burgId === 4 && d.building === "CAMP"),
    "the overlogged town starts a logging camp"
  );
  assert.ok(out.deltas.some((d) => d.kind === "cell.adjust" && d.cellId === 400 && (d.ecoHealth ?? 0) <= -15));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "ECOLOGICAL_COLLAPSE" && d.cellId === 400));

  // 4. Occupation liberation + martial law tagging
  assert.ok(out.deltas.some((d) => d.kind === "cell.setFaction" && d.cellId === 200 && d.factionId === null));
  assert.ok(out.deltas.some((d) => d.kind === "event.log" && d.type === "LIBERATION" && d.burgId === 20));
  const b20Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 20) as any;
  assert.equal(b20Set?.fields.occupier_faction_id, null);

  // 5. Population ledger: growth unit, departure retirement & famine wipeout
  // Boomgrow grows one worker. (Other towns may too: soldiers who desert a starving garrison, or are
  // disbanded, rejoin their town's people, soldiers.ts.)
  const boom = out.cohortGrowthOps.filter((g) => g.burgId === 5);
  assert.equal(boom.length, 1, `Boomgrow grows one worker; growth ops: ${JSON.stringify(out.cohortGrowthOps.map((g) => g.burgId))}`);
  assert.equal(boom[0]!.delta, 12);
  const b5Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 5) as any;
  assert.ok(b5Set && b5Set.fields.pop_null === 191 && b5Set.fields.pop_attuned === 21 && b5Set.fields.clear_workforce === true);

  assert.ok(out.cohortRetireReqs.some((r) => r.burgId === 6 && r.people === 24));
  const b6Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 6) as any;
  assert.ok(b6Set && b6Set.fields.pop_departure_pool === 1 && b6Set.fields.clear_workforce === true);

  assert.ok(out.emptiedFamineBurgs.includes(7) && out.emptiedRuinedBurgs.includes(7));
  const b7Set = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 7) as any;
  assert.ok(b7Set && b7Set.fields.pop_null === 0 && b7Set.fields.pop_attuned === 0);

  // 6. Strict determinism
  assert.equal(
    JSON.stringify(stepBurgOperations(snap, { random: mulberry32(99) })),
    JSON.stringify(stepBurgOperations(snap, { random: mulberry32(99) }))
  );
  
}

function testReaperUnit() {
  const empty = stepReaper({
    tick: 5,
    ghostBurgs: [],
    ghostShipments: [],
    caravanCitizenIds: [],
    paragonIds: [],
  });
  assert.equal(empty.deltas.length, 0);
  assert.equal(empty.ruinedBurgIds.length, 0);

  const out = stepReaper({
    tick: 12,
    ghostBurgs: [
      { burgId: 40, name: "Ashhold", occupierFactionId: 3, urbanTier: 2 },
      { burgId: 41, name: "[Ruin] Oldmire", occupierFactionId: null, urbanTier: 0 },
    ],
    ghostShipments: [
      { id: 90, merchantCitizenId: 501, crewCitizenIds: [502, 503], pathIndex: 2, currentCellId: 300, etaTicks: 3 },
    ],
    caravanCitizenIds: [503, 501, 503],
    paragonIds: [81, 82],
  });

  assert.deepEqual(out.ruinedBurgIds, [40, 41]);
  assert.ok(out.deltas.some((d) => d.kind === "citizen.status" && d.citizenId === 501 && d.status === "CIVILIAN"));
  assert.ok(out.deltas.some((d) => d.kind === "citizen.status" && d.citizenId === 503 && d.status === "CIVILIAN"));
  assert.ok(out.deltas.some((d) => d.kind === "tradeShipment.update" && d.shipmentId === 90 && d.status === "ABORTED" && d.resolvedTick === 12));
  assert.ok(out.deltas.some((d) => d.kind === "paragon.die" && d.paragonId === 81 && d.diedTick === 12));
  assert.ok(out.deltas.some((d) => d.kind === "burg.stripRuin" && d.burgId === 40));
  const b40 = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 40) as any;
  assert.ok(b40 && b40.fields.name === "[Ruin] Ashhold" && b40.fields.urban_tier === 0 && b40.fields.occupier_faction_id === null && b40.fields.workforce_empty === true);
  const b41 = out.deltas.find((d) => d.kind === "burg.set" && d.burgId === 41) as any;
  assert.ok(b41 && b41.fields.name === undefined, "Already [Ruin] prefixed burg must not get double prefix");
  
}


    it('encounter, weather, ecology, calendar, factionCollapse, market, grindCanyon', () => {
      testEncounterUnit(); testWeatherUnit(); testEcologyUnit(); testCalendarUnit();
      testFactionCollapseUnit(); testMarketUnit(); testGrindCanyonUnit();
    });
    it('chaosFlow, autonomousDrama, cultureReligion, npcRoutines, backgroundDirector', () => {
      testChaosFlowUnit(); testAutonomousDramaUnit(); testCultureReligionUnit();
      testNpcRoutinesUnit(); testBackgroundDirectorUnit();
    });
    it('mandate, cultist, warden, burgExpansion, chronicler, paragons', () => {
      testMandateUnit(); testCultistUnit(); testWardenUnit();
      testBurgExpansionUnit(); testChroniclerUnit(); testParagonsUnit();
    });
    it('factionPlanning, cartels, trade, burgOperations, reaper', () => {
      testFactionPlanningUnit(); testCartelsUnit(); testTradeUnit();
      testBurgOperationsUnit(); testReaperUnit();
    });
  });

  describe("Pack 1: Grain Shortage & Black-Market Smuggling", () => {
    it("economyRule emits #BlackMarketGrain on a starving burg with a #Smuggler and reduces cleanly", () => {
      const state = new TestWorld()
        .withTick(2)
        .withCell(101)
        .withBurg(1, 101, { name: "HungryPort", food: 20, wealth: 500, crimeRate: 10, popNull: 60, popAttuned: 0 })
        .withCitizen(1, 1, 101, { name: "Sly Fin", profession: "Smuggler", traits: ["#Smuggler"] })
        .withCitizen(2, 1, 101, { name: "Bram", profession: "Laborer", traits: ["#Hungry"] })
        .build();

      const deltas = economyRule.run(state, createSeededRng(101));
      const tagAdd = deltas.find((d) => d.kind === "tags.add" && d.target.kind === "cell" && d.target.cellId === 101);
      assert.ok(tagAdd && tagAdd.kind === "tags.add");
      assert.ok(tagAdd.tags.includes("#BlackMarketGrain"));
      assert.ok(tagAdd.tags.includes("@exp:#BlackMarketGrain:16"));
      assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "BLACK_MARKET_GRAIN" && d.tier === "MAJOR"));

      reduce(state, deltas);
      assert.ok(visibleTags(Array.from(state.mutable.cellTags.get(101) || [])).includes("#BlackMarketGrain"));
      assertWorldInvariants(state);
    });

    it("tagCollisionsRule fires CIT_BLACK_MARKET_GRAIN and CIT_SMUGGLER_CRACKDOWN with valid invariants", () => {
      // 1. Smuggler + Hungry citizen in #BlackMarketGrain burg -> CIT_BLACK_MARKET_GRAIN
      const marketState = new TestWorld()
        .withTick(2) // (burgId 1 + tick 2) % 3 === 0
        .withCell(101)
        .withBurg(1, 101, { name: "HungryPort", food: 20, wealth: 500, unrest: 20, crimeRate: 15, popNull: 60, popAttuned: 0 })
        .withCitizen(1, 1, 101, { name: "Sly Fin", profession: "Smuggler", traits: ["#Smuggler"] })
        .withCitizen(2, 1, 101, { name: "Bram", profession: "Laborer", traits: ["#Hungry"] })
        .build();

      reduce(marketState, economyRule.run(marketState, createSeededRng(101)));
      const foodBefore = marketState.mutable.burgs.get(1)!.food;
      const wealthBefore = marketState.mutable.burgs.get(1)!.wealth;

      const bmDeltas = tagCollisionsRule.run(marketState, () => 0);
      assert.ok(bmDeltas.some((d) => d.kind === "event.log" && d.type === "TAG_BLACK_MARKET_GRAIN"));
      reduce(marketState, bmDeltas);

      const burgAfterBm = marketState.mutable.burgs.get(1)!;
      assert.equal(burgAfterBm.food, foodBefore + 18);
      assert.equal(burgAfterBm.wealth, wealthBefore - 8);
      assert.ok(visibleTags(marketState.mutable.citizens.get(1)!.traits).includes("#Wanted"));
      assert.ok(marketState.mutable.citizens.get(1)!.traits.includes("@exp:#Wanted:12"));
      assertWorldInvariants(marketState);

      // 2. Watch + Smuggler in #BlackMarketGrain burg -> CIT_SMUGGLER_CRACKDOWN clears #BlackMarketGrain
      const raidState = new TestWorld()
        .withTick(2)
        .withCell(101)
        .withBurg(1, 101, { name: "HungryPort", food: 20, wealth: 500, unrest: 20, crimeRate: 25, popNull: 60, popAttuned: 0 })
        .withCitizen(1, 1, 101, { name: "Sergeant Vane", profession: "Watchman", traits: ["#Watch"] })
        .withCitizen(2, 1, 101, { name: "Sly Fin", profession: "Smuggler", traits: ["#Smuggler"] })
        .build();

      reduce(raidState, economyRule.run(raidState, createSeededRng(202)));
      assert.ok(visibleTags(Array.from(raidState.mutable.cellTags.get(101) || [])).includes("#BlackMarketGrain"));

      const raidDeltas = tagCollisionsRule.run(raidState, () => 0);
      assert.ok(raidDeltas.some((d) => d.kind === "event.log" && d.type === "TAG_SMUGGLER_CRACKDOWN"));
      reduce(raidState, raidDeltas);

      assert.ok(!visibleTags(Array.from(raidState.mutable.cellTags.get(101) || [])).includes("#BlackMarketGrain"));
      assert.ok(visibleTags(raidState.mutable.citizens.get(2)!.traits).includes("#Wanted"));
      assert.ok(raidState.mutable.citizens.get(2)!.traits.includes("@exp:#Wanted:23"));
      assertWorldInvariants(raidState);
    });

    it("fires daily on any tick and enforces per-citizen @cd:SOCIAL cooldown without blocking other citizens", () => {
      // Tick 1 on burgId 1: (1 + 1) % 3 !== 0, yet daily tagCollisionsRule still fires
      const dailyState = new TestWorld()
        .withTick(1)
        .withCell(102)
        .withBurg(1, 102, { name: "DailyPort", food: 20, wealth: 500, unrest: 20, crimeRate: 25, popNull: 60, popAttuned: 0 })
        .withCellTag(102, "#BlackMarketGrain")
        .withCitizen(1, 1, 102, { name: "Cooled Smuggler", profession: "Smuggler", traits: ["#Smuggler", "@cd:SOCIAL:0:3"] })
        .withCitizen(2, 1, 102, { name: "Active Smuggler", profession: "Smuggler", traits: ["#Smuggler"] })
        .withCitizen(3, 1, 102, { name: "Bram", profession: "Laborer", traits: ["#Hungry"] })
        .build();

      const deltas = tagCollisionsRule.run(dailyState, () => 0);
      assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "TAG_BLACK_MARKET_GRAIN"));
      reduce(dailyState, deltas);

      // Cooled citizen 1 was skipped (never gained #Wanted), while citizens 2 & 3 interacted and gained @cd:SOCIAL:0:3
      assert.ok(!visibleTags(dailyState.mutable.citizens.get(1)!.traits).includes("#Wanted"));
      assert.ok(visibleTags(dailyState.mutable.citizens.get(2)!.traits).includes("#Wanted"));
      assert.ok(dailyState.mutable.citizens.get(2)!.traits.includes("@cd:SOCIAL:0:3"));
      assert.ok(dailyState.mutable.citizens.get(3)!.traits.includes("@cd:SOCIAL:0:3"));
      assertWorldInvariants(dailyState);
    });
  });

  describe("Pack 2: Verge Chaos Bleed & Faction Border Skirmishes", () => {
    it("emits #BorderSkirmish on tense Verge-bleed frontier and triggers GLOB_BORDER_SKIRMISH", () => {
      const state = new TestWorld()
        .withTick(3)
        .withFaction(1, "Ironhold")
        .withFaction(2, "ValenReach")
        .withDiplomacy(1, 2, "NEUTRAL", 50)
        .withCell(201, { factionId: 1 })
        .withCell(202, { factionId: 2 })
        .withBurg(1, 201, { name: "IronKeep", food: 500, wealth: 800, unrest: 10 })
        .withBurg(2, 202, { name: "BorderWatch", food: 500, wealth: 600, unrest: 15 })
        .withCitizen(10, 2, 202, { name: "Captain Orin", profession: "Watch Captain", unitSize: 1, traits: ["#Watch"] })
        .withCellTag(202, "#Warped_Flora")
        .build();

      // Tick 3: tense non-war frontier with #Warped_Flora emits #BorderSkirmish (@exp: 8)
      const emitDeltas = tagCollisionsRule.run(state, () => 0.99);
      const skirmishAdd = emitDeltas.find((d) => d.kind === "tags.add" && d.target.kind === "cell" && d.target.cellId === 202);
      assert.ok(skirmishAdd && skirmishAdd.kind === "tags.add");
      assert.ok(skirmishAdd.tags.includes("#BorderSkirmish"));
      assert.ok(skirmishAdd.tags.includes("@exp:#BorderSkirmish:8"));

      reduce(state, emitDeltas);
      assert.ok(visibleTags(Array.from(state.mutable.cellTags.get(202) || [])).includes("#BorderSkirmish"));
      assertWorldInvariants(state);

      // Tick 6: global collision resolution fires GLOB_BORDER_SKIRMISH
      state.mutable.calendar.tick = 6;
      const unrestBefore = state.mutable.burgs.get(2)!.unrest;
      const wealthBefore = state.mutable.burgs.get(2)!.wealth;

      const clashDeltas = tagCollisionsRule.run(state, () => 0);
      assert.ok(clashDeltas.some((d) => d.kind === "event.log" && d.type === "TAG_BORDER_SKIRMISH" && d.tier === "MAJOR"));
      reduce(state, clashDeltas);

      const burgAfter = state.mutable.burgs.get(2)!;
      assert.equal(burgAfter.unrest, unrestBefore + 4);
      assert.equal(burgAfter.wealth, wealthBefore - 15);
      const officerTraits = state.mutable.citizens.get(10)!.traits;
      assert.ok(visibleTags(officerTraits).includes("#Shaken"));
      assert.ok(officerTraits.includes("@exp:#Shaken:13"));
      assertWorldInvariants(state);
    });
  });

  describe("Pack 3: BrutalGM Tactical-to-Macro Consequences", () => {
    it("projectTacticalMacroDeltas persists #Compromised and #ChaosDesecrated and triggers downstream macro collisions", () => {
      // 1. Bribery on #Watch citizen -> #Compromised (@exp: 22), then CIT_COMPROMISED_WATCH with #Smuggler
      const bribeState = new TestWorld()
        .withTick(1)
        .withCell(301)
        .withBurg(1, 301, { name: "BribeGate", food: 500, wealth: 500, crimeRate: 10, unrest: 15 })
        .withCitizen(1, 1, 301, { name: "Watchman Locke", profession: "Watchman", traits: ["#Watch"] })
        .withCitizen(2, 1, 301, { name: "Sly Fin", profession: "Smuggler", traits: ["#Smuggler"] })
        .build();

      const bribeDeltas = projectTacticalMacroDeltas({
        tick: 1,
        burgId: 1,
        cellId: 301,
        ruleId: "RULE_BRIBERY_CORRUPTION",
        targetCitizenId: 1,
      });
      reduce(bribeState, bribeDeltas);

      const lockeTraits = bribeState.mutable.citizens.get(1)!.traits;
      assert.ok(visibleTags(lockeTraits).includes("#Compromised"));
      assert.ok(lockeTraits.includes("@exp:#Compromised:22"));
      assert.equal(bribeState.mutable.burgs.get(1)!.crimeRate, 12);

      // Tick 2: (burgId 1 + tick 2) % 3 === 0 -> CIT_COMPROMISED_WATCH fires
      bribeState.mutable.calendar.tick = 2;
      const cwDeltas = tagCollisionsRule.run(bribeState, () => 0);
      assert.ok(cwDeltas.some((d) => d.kind === "event.log" && d.type === "TAG_COMPROMISED_WATCH" && d.tier === "MAJOR"));
      reduce(bribeState, cwDeltas);
      assert.equal(bribeState.mutable.burgs.get(1)!.crimeRate, 15);
      assert.equal(bribeState.mutable.burgs.get(1)!.wealth, 490);
      assertWorldInvariants(bribeState);

      // 2. Chaos desecration on cell -> #ChaosDesecrated (@exp: 22), then CIT_DESECRATION_PANIC with #Devout
      const desecrateState = new TestWorld()
        .withTick(1)
        .withCell(302)
        .withBurg(1, 302, { name: "ShrineKeep", food: 500, wealth: 500, unrest: 10 })
        .withCitizen(1, 1, 302, { name: "Sister Mara", profession: "Priest", traits: ["#Devout"] })
        .withCitizen(2, 1, 302, { name: "Mason Jor", profession: "Mason", traits: [] })
        .build();

      const desDeltas = projectTacticalMacroDeltas({
        tick: 1,
        burgId: 1,
        cellId: 302,
        ruleId: "RULE_CHAOS_DESECRATION",
      });
      reduce(desecrateState, desDeltas);

      const cellRaw = Array.from(desecrateState.mutable.cellTags.get(302) || []);
      assert.ok(visibleTags(cellRaw).includes("#ChaosDesecrated"));
      assert.ok(cellRaw.includes("@exp:#ChaosDesecrated:22"));
      assert.equal(desecrateState.mutable.burgs.get(1)!.unrest, 14);

      desecrateState.mutable.calendar.tick = 2;
      const dpDeltas = tagCollisionsRule.run(desecrateState, () => 0);
      assert.ok(dpDeltas.some((d) => d.kind === "event.log" && d.type === "TAG_DESECRATION_PANIC" && d.tier === "MAJOR"));
      reduce(desecrateState, dpDeltas);
      assert.equal(desecrateState.mutable.burgs.get(1)!.unrest, 17);
      assert.ok(visibleTags(desecrateState.mutable.citizens.get(2)!.traits).includes("#Shaken"));
      assert.ok(desecrateState.mutable.citizens.get(2)!.traits.includes("@exp:#Shaken:9"));
      assertWorldInvariants(desecrateState);
    });
  });

  describe("Tag Collision -> SalientStoryProposal Seeding", () => {
    it("emits structured SalientStoryProposals for CIT_BLACK_MARKET_GRAIN, GLOB_BORDER_SKIRMISH, and CIT_DESECRATION_PANIC", () => {
      // 1. CIT_BLACK_MARKET_GRAIN proposal
      const bmState = new TestWorld()
        .withTick(2)
        .withCell(401)
        .withBurg(1, 401, { name: "StarveBay", food: 10, wealth: 500, crimeRate: 40, popNull: 60, popAttuned: 0 })
        .withCitizen(11, 1, 401, { name: "Sly Fin", profession: "Smuggler", traits: ["#Smuggler"] })
        .withCitizen(12, 1, 401, { name: "Bram", profession: "Laborer", traits: ["#Hungry"] })
        .build();
      reduce(bmState, economyRule.run(bmState, createSeededRng(1)));
      const bmOut = stepTagCollisions(projectTagCollisionsSnapshot(bmState, 2, "Nexar 2, Year 1"), { random: () => 0 });
      const bmProp = bmOut.proposals.find((p) => p.ruleId === "CIT_BLACK_MARKET_GRAIN");
      assert.ok(bmProp, "expected CIT_BLACK_MARKET_GRAIN SalientStoryProposal");
      assert.equal(bmProp.burgId, 1);
      assert.equal(bmProp.cellId, 401);
      assert.ok(bmProp.actorRefs.includes("citizen:11"));
      assert.equal(bmProp.urgency, "high");
      assert.ok(bmProp.title?.includes("StarveBay"));
      assert.ok(bmProp.tags?.includes("#BlackMarketGrain") && bmProp.tags?.includes("#Smuggler"));

      // 2. GLOB_BORDER_SKIRMISH proposal
      const borderState = new TestWorld()
        .withTick(3)
        .withFaction(1, "Ironhold")
        .withFaction(2, "ValenReach")
        .withDiplomacy(1, 2, "NEUTRAL", 55)
        .withCell(402, { factionId: 1 })
        .withCell(403, { factionId: 2 })
        .withBurg(1, 402, { name: "IronKeep", food: 500, wealth: 800, unrest: 10 })
        .withBurg(2, 403, { name: "BorderWatch", food: 500, wealth: 600, unrest: 15 })
        .withCitizen(20, 2, 403, { name: "Captain Orin", profession: "Watch Captain", unitSize: 1, traits: ["#Watch"] })
        .withCellTag(403, "#BorderSkirmish")
        .build();
      const borderOut = stepTagCollisions(projectTagCollisionsSnapshot(borderState, 3, "Nexar 3, Year 1"), { random: () => 0 });
      const borderProp = borderOut.proposals.find((p) => p.ruleId === "GLOB_BORDER_SKIRMISH");
      assert.ok(borderProp, "expected GLOB_BORDER_SKIRMISH SalientStoryProposal");
      assert.equal(borderProp.burgId, 2);
      assert.equal(borderProp.cellId, 403);
      assert.deepEqual(borderProp.factionIds, [1, 2]);
      assert.ok(borderProp.actorRefs.includes("citizen:20"));
      assert.ok(borderProp.tags?.includes("#BorderSkirmish") && borderProp.tags?.includes("#ChaosContagion"));

      // 3. CIT_DESECRATION_PANIC proposal
      const panicState = new TestWorld()
        .withTick(2)
        .withCell(404)
        .withBurg(1, 404, { name: "ShrineKeep", food: 500, wealth: 500, unrest: 10 })
        .withCitizen(31, 1, 404, { name: "Sister Mara", profession: "Priest", traits: ["#Devout"] })
        .withCitizen(32, 1, 404, { name: "Mason Jor", profession: "Mason", traits: [] })
        .withCellTag(404, "#ChaosDesecrated")
        .build();
      const panicOut = stepTagCollisions(projectTagCollisionsSnapshot(panicState, 2, "Nexar 2, Year 1"), { random: () => 0 });
      const panicProp = panicOut.proposals.find((p) => p.ruleId === "CIT_DESECRATION_PANIC");
      assert.ok(panicProp, "expected CIT_DESECRATION_PANIC SalientStoryProposal");
      assert.equal(panicProp.burgId, 1);
      assert.equal(panicProp.cellId, 404);
      assert.ok(panicProp.actorRefs.includes("citizen:31"));
      assert.ok(panicProp.tags?.includes("#ChaosDesecrated") && panicProp.tags?.includes("#Shaken"));
    });
  });

  describe("BrutalGM World Tag & Storyline Context", () => {
    it("strips internal markers and projects cell tags, citizen traits, and storylines into GM hooks", () => {
      const ctx = buildWorldTagEncounterHooks({
        tick: 42,
        burgId: 7,
        burgName: "StarveBay",
        cellTags: [
          "#BlackMarketGrain",
          "@exp:#BlackMarketGrain:56",
          "#BorderSkirmish",
          "#Warped_Flora",
          "@cd:R:7:50",
        ],
        npcs: [
          {
            citizenId: 11,
            name: "Veyra Ash",
            profession: "Quartermaster",
            traits: ["#Compromised", "#Wanted", "@exp:#Compromised:63", "#Grudge:Garrison"],
          },
          {
            citizenId: 12,
            name: "Clean Citizen",
            profession: "Baker",
            traits: ["@exp:#Hungry:45"],
          },
        ],
        storylines: [
          {
            id: 99,
            title: "Black-Market Grain Ring in StarveBay",
            ruleId: "CIT_BLACK_MARKET_GRAIN",
            status: "proposed",
            tags: ["#BlackMarketGrain", "#Smuggler", "@exp:#BlackMarketGrain:56"],
          },
        ],
      });

      assert.deepEqual(ctx.activeEnvironmentTags, [
        "#BlackMarketGrain",
        "#BorderSkirmish",
        "#Warped_Flora",
      ]);
      assert.equal(ctx.activeNpcHooks.length, 1);
      assert.equal(ctx.activeNpcHooks[0]?.citizenId, 11);
      assert.deepEqual(ctx.activeNpcHooks[0]?.tags, ["#Compromised", "#Wanted", "#Grudge:Garrison"]);
      assert.ok(ctx.activeNpcHooks[0]?.hook.includes("Veyra Ash (Quartermaster)"));
      assert.ok(ctx.activeNpcHooks[0]?.hook.includes("compromised"));
      assert.ok(ctx.activeNpcHooks[0]?.hook.includes("harbors an open grudge (Garrison)"));

      assert.equal(ctx.activeStoryHooks.length, 1);
      assert.ok(ctx.activeStoryHooks[0]?.includes("[PROPOSED] Black-Market Grain Ring in StarveBay [CIT_BLACK_MARKET_GRAIN]"));
      assert.ok(!ctx.promptSummary.includes("@exp:"));
      assert.ok(!ctx.promptSummary.includes("@cd:"));
      assert.ok(ctx.promptSummary.includes("StarveBay"));
      assert.ok(ctx.promptSummary.includes("Contraband grain sacks"));
      assert.ok(ctx.promptSummary.includes("Verge-warped anomaly (#Warped_Flora)"));
    });

    it("returns empty promptSummary when no semantic tags or storylines are active", () => {
      const ctx = buildWorldTagEncounterHooks({
        tick: 10,
        cellTags: ["@exp:#Famine:12"],
        npcs: [{ citizenId: 1, name: "Milo", traits: ["@cd:X:1:15"] }],
        storylines: [],
      });
      assert.deepEqual(ctx.activeEnvironmentTags, []);
      assert.deepEqual(ctx.activeNpcHooks, []);
      assert.deepEqual(ctx.activeStoryHooks, []);
      assert.equal(ctx.promptSummary, "");
    });
  });

  describe("Daily 6-Pillar Faction Governance", () => {
    it("executes Logistical grain transfer, Civil unrest relief, and Metaphysical chaos containment", () => {
      const world = new TestWorld()
        .withTick(14)
        .withFaction(1, "Avian Empire", { treasury: 200, traitAggression: 30, traitEconomy: 70, traitMagic: 60 })
        .withFaction(2, "Ironhold", { treasury: 150 })
        .withDiplomacy(1, 2, "NEUTRAL", 55)
        .withCell(501, { factionId: 1 })
        .withCell(502, { factionId: 1 })
        .withBurg(1, 501, { name: "GranaryKeep", food: 1200, wealth: 600, unrest: 10, crimeRate: 10, popNull: 48, popAttuned: 0 })
        .withBurg(2, 502, { name: "BorderHold", food: 10, wealth: 300, unrest: 68, crimeRate: 60, popNull: 36, popAttuned: 0 })
        .withCellTag(502, "#ChaosContagion")
        .withCellTag(502, "#BorderSkirmish")
        .build();

      const faction = world.mutable.factions.get(1)!;
      const burgs = [world.mutable.burgs.get(1)!, world.mutable.burgs.get(2)!];
      const cellTagsByCellId = new Map<number, string[]>([
        [501, []],
        [502, ["#ChaosContagion", "#BorderSkirmish"]],
      ]);
      const diplomacy = Array.from(world.mutable.diplomacy.values());
      const paragons = [
        {
          id: 1,
          burgId: 1,
          factionId: 1,
          outlawId: null,
          domain: "civil",
          title: "High Steward",
          name: "Steward Orin",
          traits: [],
          want: null,
          flaw: null,
          lineWontCross: null,
          corruptionScore: 0,
        },
      ];

      const deltas = evaluateDailyFactionGovernance({
        tick: 14,
        loreDate: "Nexar 14, Year 1",
        faction,
        paragons,
        burgs,
        cellTagsByCellId,
        diplomacy,
        rng: createSeededRng(14),
      });

      const foodBeforeSurplus = world.mutable.burgs.get(1)!.food;
      const foodBeforeStarving = world.mutable.burgs.get(2)!.food;
      const unrestBefore = world.mutable.burgs.get(2)!.unrest;

      reduce(world, deltas);

      // Logistical: -30 food from surplus, +30 food to starving
      assert.equal(world.mutable.burgs.get(1)!.food, foodBeforeSurplus - 30);
      assert.equal(world.mutable.burgs.get(2)!.food, foodBeforeStarving + 30);

      // Civil (-4 unrest) + Financial (+1 unrest) => net -3 unrest
      assert.equal(world.mutable.burgs.get(2)!.unrest, unrestBefore - 3);

      // Metaphysical: #ChaosContagion cleared & GOV_METAPHYSICAL_WARD logged
      assert.ok(!visibleTags(Array.from(world.mutable.cellTags.get(502) || [])).includes("#ChaosContagion"));
      assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "GOV_METAPHYSICAL_WARD"));

      // Political: non-aggressive faction issues demarche (-3 tension)
      assert.equal(world.mutable.diplomacy.get("1:2")!.tension, 52);

      // Analytical: +1 knowledge & @cd:INTEL marker
      assert.ok(deltas.some((d) => d.kind === "faction.knowledge" && d.points === 1));
      assert.ok(Array.from(world.mutable.cellTags.get(501) || []).includes("@cd:INTEL:501:21"));

      // Governance cooldown markers stamped on Civil (tick + 4 = 18) and Logistical (tick + 3 = 17)
      assert.ok(Array.from(world.mutable.cellTags.get(502) || []).includes("@cd:GOV_CIVIL:0:18"));
      assert.ok(Array.from(world.mutable.cellTags.get(502) || []).includes("@cd:GOV_LOGISTICAL:0:17"));

      assertWorldInvariants(world);
    });

    it("enforces treasury >= 120 floor and @cd:GOV_CIVIL 4-day cooldown, and applies 14-day granary spoilage in economyRule", () => {
      // 1. Low treasury (< 120) blocks Civil relief
      const poorWorld = new TestWorld()
        .withTick(10)
        .withFaction(1, "PoorRealm", { treasury: 90 })
        .withCell(601, { factionId: 1 })
        .withBurg(1, 601, { name: "PoorBurg", food: 500, wealth: 100, unrest: 80, crimeRate: 10, popNull: 24, popAttuned: 0 })
        .build();
      const poorDeltas = evaluateDailyFactionGovernance({
        tick: 10,
        faction: poorWorld.mutable.factions.get(1)!,
        paragons: [],
        burgs: [poorWorld.mutable.burgs.get(1)!],
        cellTagsByCellId: new Map([[601, []]]),
        diplomacy: [],
        rng: createSeededRng(10),
      });
      assert.ok(!poorDeltas.some((d) => d.kind === "burg.adjust" && (d.unrest ?? 0) < 0), "Civil relief must not fire below treasury 120");

      // 2. Active @cd:GOV_CIVIL blocks Civil relief even with high treasury
      const cooledWorld = new TestWorld()
        .withTick(10)
        .withFaction(1, "RichRealm", { treasury: 500 })
        .withCell(602, { factionId: 1 })
        .withBurg(1, 602, { name: "RichBurg", food: 500, wealth: 500, unrest: 80, crimeRate: 10, popNull: 24, popAttuned: 0 })
        .build();
      const cooledDeltas = evaluateDailyFactionGovernance({
        tick: 10,
        faction: cooledWorld.mutable.factions.get(1)!,
        paragons: [],
        burgs: [cooledWorld.mutable.burgs.get(1)!],
        cellTagsByCellId: new Map([[602, ["@cd:GOV_CIVIL:0:14"]]]),
        diplomacy: [],
        rng: createSeededRng(10),
      });
      assert.ok(!cooledDeltas.some((d) => d.kind === "burg.adjust" && (d.unrest ?? 0) < 0), "Civil relief must respect @cd:GOV_CIVIL cooldown");

      // 3. economyRule preserves healthy granary stores and applies shock spoilage only on #FloodedTerrain
      const granaryWorld = new TestWorld()
        .withTick(5)
        .withCell(603)
        .withBurg(1, 603, { name: "GranaryTown", food: 1000, wealth: 500, unrest: 5, crimeRate: 5, popNull: 10, popAttuned: 0 })
        .build();
      const econCalm = economyRule.run(granaryWorld, createSeededRng(5));
      assert.ok(!econCalm.some((d) => d.kind === "burg.adjust" && (d.food ?? 0) < 0), "Healthy granary must not suffer artificial spoilage");

      const floodedWorld = new TestWorld()
        .withTick(5)
        .withCell(604)
        .withBurg(1, 604, { name: "FloodedTown", food: 1000, wealth: 500, unrest: 5, crimeRate: 5, popNull: 10, popAttuned: 0 })
        .withCellTag(604, "#FloodedTerrain")
        .build();
      const econFlood = economyRule.run(floodedWorld, createSeededRng(5));
      const shockSpoil = econFlood.find((d) => d.kind === "burg.adjust" && d.burgId === 1 && (d.food ?? 0) < 0);
      assert.ok(shockSpoil && shockSpoil.kind === "burg.adjust" && shockSpoil.food === -30, "Expected 3% shock spoilage on #FloodedTerrain");

      // 4. Small Tier-2 burg (pop 400, low crime) produces sustainable survival + modest surplus and stays solvent
      const smallBurgRes = runPrimaryProduction({
        burg: {
          burgId: 10,
          name: "SmallVale",
          cellId: 605,
          factionId: 1,
          occupierFactionId: null,
          upstreamBurgId: null,
          isCapital: false,
          urbanTier: 2,
          popNull: 400,
          popAttuned: 0,
          origPopNull: 400,
          food: 800,
          wealth: 100,
          unrest: 5,
          health: 95,
          crimeRate: 5,
          x: 0,
          y: 0,
          currentTemp: 15,
          cellFlux: 10,
          riverId: 0,
          riverDischarge: 0,
          inventory: {},
          militaryForces: {},
          workforce: new Map(),
          settlementType: "TOWN",
          walls: false,
          citadel: false,
          port: false,
          temple: false,
          shanty: false,
          plaza: false,
        } as any,
        profMap: new Map([
          ["Farmer", { records: 10, people: 120 }],
          ["Baker", { records: 2, people: 24 }],
        ]),
        bInfra: new Map([["FARM", 3]]),
        primarySlots: [{ goodId: 9, key: "grain", share: 1 }],
        workEfficiency: 1,
        foodWorkEfficiency: 1,
        currentSeason: "Greenspan",
        winterResilience: 0,
        isFlooded: false,
        isDrought: false,
        wCivil: 20,
        wSec: 10,
        craftedCount: 12,
        inventory: {},
        stocks: { plants: 60, prey: 50 },
        biome: 4,
      });
      assert.ok(smallBurgRes.foodProduced >= 210 && smallBurgRes.foodProduced <= 600, `Expected sustainable food output for econPop 200 (pop 400), got ${smallBurgRes.foodProduced}`);
      assert.ok(smallBurgRes.wealthDelta >= 0, `Small Tier-2 burg must stay solvent (wealthDelta >= 0), got ${smallBurgRes.wealthDelta}`);
    });

    it("selectMerchantArbitrageTarget and stepMerchantArbitrage trade with bounded local horizon (1-2 hops only)", () => {
      const origin = {
        burgId: 1,
        name: "GrainVale",
        cellId: 701,
        pop: 100,
        food: 2500, // 25 days reserve -> cheap (~0.55)
        wealth: 300,
        hasMerchant: true,
        tags: [],
      };
      const connectedDeficit = {
        burgId: 2,
        name: "HungryCrossing",
        cellId: 702,
        pop: 100,
        food: 150, // 1.5 days reserve -> expensive (~2.22 + 0.8 #Famine = 3.02)
        wealth: 500,
        hasMerchant: false,
        tags: ["#Famine"],
      };
      const distantOutOfHorizon = {
        burgId: 3,
        name: "FarDistantPeak",
        cellId: 703,
        pop: 100,
        food: 0, // even more desperate, but 4 hops away (outside local 1-2 hop horizon)
        wealth: 900,
        hasMerchant: false,
        tags: ["#Famine"],
      };

      const target = selectMerchantArbitrageTarget({
        origin,
        neighbors: [
          { burg: connectedDeficit, hops: 1 },
          { burg: distantOutOfHorizon, hops: 4 },
        ],
      });
      assert.ok(target, "Expected arbitrage target within 1-2 hops");
      assert.equal(target.destBurgId, 2, "Must ignore distant 4-hop burg outside local horizon");
      assert.ok(target.expectedProfit > 0);

      // Step 1: dispatch physical cargo from origin
      const connectionsByBurg = new Map([[1, [{ burg: connectedDeficit, hops: 1 }]]]);
      const tick1 = stepMerchantArbitrage({
        burgs: [origin, connectedDeficit, distantOutOfHorizon],
        connectionsByBurg,
        activeShipments: [],
      });
      assert.equal(tick1.newShipments.length, 1);
      assert.ok(tick1.deltas.some((d) => d.kind === "burg.adjust" && d.burgId === 1 && (d.food ?? 0) < 0 && (d.wealth ?? 0) > 0));

      // Step 2: arrive at destination (hops=1 -> remainingTicks reaches 0)
      const tick2 = stepMerchantArbitrage({
        burgs: [origin, connectedDeficit, distantOutOfHorizon],
        connectionsByBurg: new Map(),
        activeShipments: tick1.activeShipments,
      });
      assert.equal(tick2.activeShipments.length, 0);
      assert.ok(tick2.deltas.some((d) => d.kind === "burg.adjust" && d.burgId === 2 && (d.food ?? 0) > 0 && (d.wealth ?? 0) < 0));
      assert.ok(tick2.deltas.some((d) => d.kind === "burg.adjust" && d.burgId === 1 && (d.wealth ?? 0) > 0));
    });

    it("wage-driven tiered labor allocation shifts workers from Food -> Crafts -> Merchants along the necessity ladder", () => {
      // 1. Food scarcity: Tier-1 food wage leads and shifts spare laborers into Farmer
      const scarceWages = computeSectorWages({
        foodStored: 200,
        foodProduced: 80,
        foodNeed: 100,
        health: 95,
        crimeRate: 5,
        unrest: 5,
        wealth: 200,
      });
      assert.ok(scarceWages.food > scarceWages.crafts && scarceWages.food > scarceWages.merchants);

      const scarcePlan = assessLabour({
        workforce: new Map([
          ["Farmer", { records: 5 }],
          ["Disenfranchised Laborer", { records: 4 }],
        ]),
        infra: new Map([["FARM", 2]]),
        primarySlots: [{ goodId: 9, share: 1 }],
        foodProduced: 80,
        foodNeed: 100,
        foodStored: 200,
      });
      assert.equal(scarcePlan.neededTrade, "Farmer");
      assert.ok(scarcePlan.retrain.some((r) => r.from === "Disenfranchised Laborer" && r.to === "Farmer"));

      // 2. Food & raw materials stocked (no trade spread): Tier-3 Crafts/Smiths lead
      const craftPlan = assessLabour({
        workforce: new Map([
          ["Farmer", { records: 8 }],
          ["Disenfranchised Laborer", { records: 3 }],
        ]),
        infra: new Map([["FARM", 2]]),
        primarySlots: [{ goodId: 9, share: 1 }],
        foodProduced: 130,
        foodNeed: 100,
        foodStored: 1900,
        inventory: { wood: 50, tools: 5 },
        hasProfitableTradeSpread: false,
      });
      assert.equal(craftPlan.neededTrade, "Blacksmith");
      assert.deepEqual(craftPlan.retrain, [{ from: "Disenfranchised Laborer", to: "Blacksmith", workers: 1 }]);

      // 3. Large surplus + profitable local trade spread: Tier-4 Merchants lead
      const merchantPlan = assessLabour({
        workforce: new Map([
          ["Farmer", { records: 8 }],
          ["Disenfranchised Laborer", { records: 3 }],
        ]),
        infra: new Map([["FARM", 2]]),
        primarySlots: [{ goodId: 9, share: 1 }],
        foodProduced: 130,
        foodNeed: 100,
        foodStored: 2200,
        inventory: { wood: 50, tools: 30 },
        hasProfitableTradeSpread: true,
      });
      assert.equal(merchantPlan.neededTrade, "Merchant Trader");
      assert.deepEqual(merchantPlan.retrain, [{ from: "Disenfranchised Laborer", to: "Merchant Trader", workers: 1 }]);

      // 4. #BanditActivity triggers Tier-5 Watch wages
      const banditWages = computeSectorWages({
        foodStored: 2000,
        foodProduced: 130,
        foodNeed: 100,
        health: 95,
        crimeRate: 10,
        unrest: 10,
        wealth: 100,
        hasBanditActivity: true,
      });
      assert.equal(banditWages.civic, 125);
    });

    it("protects satellite feeder reserves (14-day food floor & wealth > 40) and aligns Metaphysical governance with ChaosFlow tags", () => {
      // 1. Satellite feeder with food <= pop * 14 and wealth <= 40 withholds tribute
      const incoming = new Map<number, { food: number; wealth: number }>();
      const satRes = applyFoodAndTributeFlows({
        burg: {
          burgId: 1301,
          name: "West Grange",
          cellId: 801,
          factionId: 1,
          occupierFactionId: null,
          upstreamBurgId: 1,
          parentBurgId: 1,
          isCapital: false,
          urbanTier: 1,
          popNull: 48,
          popAttuned: 0,
          origPopNull: 48,
          food: 200, // econPop=24 -> 14d floor = 336 -> below floor!
          wealth: 30, // below 40 floor!
          unrest: 5,
          health: 95,
          crimeRate: 0,
          x: 0,
          y: 0,
          currentTemp: 15,
          cellFlux: 10,
          riverId: 0,
          riverDischarge: 0,
          inventory: {},
          militaryForces: {},
          workforce: new Map(),
          settlementType: "FARMLAND",
          walls: false,
          citadel: false,
          port: false,
          temple: false,
          shanty: false,
          plaza: false,
        } as any,
        workingBurgs: [],
        factionId: 1,
        isTradeBlockaded: false,
        incomingTributes: incoming,
        foodProduced: 40,
        wealthDelta: 8,
        military: {},
      });
      assert.equal(incoming.size, 0, "Satellite below 14d food floor and 40 wealth floor must withhold tribute");
      assert.equal(satRes.wealthDelta, 8);

      // 2. Metaphysical governance responds to #ChaosFlowShores / #BiomanticMutationZone when treasury >= 100
      const chaosWorld = new TestWorld()
        .withTick(20)
        .withFaction(1, "VergeWatch", { treasury: 150 })
        .withCell(802, { factionId: 1 })
        .withBurg(1, 802, { name: "LeyEdge", food: 500, wealth: 200, unrest: 10, crimeRate: 5, popNull: 24, popAttuned: 0 })
        .withCellTag(802, "#ChaosFlowShores")
        .withCellTag(802, "#BiomanticMutationZone")
        .build();

      const govDeltas = evaluateDailyFactionGovernance({
        tick: 20,
        loreDate: "Nexar 20, Year 1",
        faction: chaosWorld.mutable.factions.get(1)!,
        paragons: [],
        burgs: [chaosWorld.mutable.burgs.get(1)!],
        cellTagsByCellId: new Map([[802, ["#ChaosFlowShores", "#BiomanticMutationZone"]]]),
        diplomacy: [],
        rng: createSeededRng(20),
      });
      assert.ok(govDeltas.some((d) => d.kind === "event.log" && d.type === "GOV_METAPHYSICAL_WARD"));
      assert.ok(govDeltas.some((d) => d.kind === "faction.update" && d.treasuryDelta === -15));
    });

    it("Pack B: appoints vacant sovereign/counselor paragons, dismisses corrupt mayors (>= 75), and secedes extreme-unrest frontier burgs (>= 85)", () => {
      const world = new TestWorld()
        .withTick(25)
        .withFaction(1, "Avian Empire", { treasury: 250 })
        .withCell(901, { factionId: 1 })
        .withCell(902, { factionId: 1 })
        .withBurg(1, 901, { name: "Excelsis", food: 1000, wealth: 800, unrest: 10, crimeRate: 5, popNull: 100, popAttuned: 0, isCapital: true })
        .withBurg(2, 902, { name: "BorderPost", food: 500, wealth: 300, unrest: 88, crimeRate: 40, popNull: 40, popAttuned: 0, isCapital: false })
        .build();

      // Seed a corrupt mayor in BorderPost (paragon id 50)
      world.mutable.paragons.set(50, {
        id: 50,
        burgId: 2,
        factionId: 1,
        outlawId: null,
        domain: null,
        title: "Mayor",
        name: "Corrupt Vane",
        traits: [],
        want: null,
        flaw: null,
        lineWontCross: null,
        corruptionScore: 82,
      });

      const deltas = evaluateParagonSuccessionAndControl({
        tick: 25,
        loreDate: "Nexar 25, Year 1",
        faction: world.mutable.factions.get(1)!,
        factionParagons: [], // vacant sovereign seat
        burgs: [world.mutable.burgs.get(1)!, world.mutable.burgs.get(2)!],
        burgParagons: [world.mutable.paragons.get(50)!],
      });

      assert.ok(deltas.some((d) => d.kind === "paragon.appoint" && d.title === "LORD_PROTECTOR"));
      assert.ok(deltas.some((d) => d.kind === "paragon.die" && d.paragonId === 50));
      assert.ok(deltas.some((d) => d.kind === "paragon.appoint" && d.title === "Magistrate" && d.burgId === 2));
      assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "MAYOR_DISMISSED"));
      assert.ok(deltas.some((d) => d.kind === "cell.setFaction" && d.cellId === 902 && d.factionId === null));
      assert.ok(deltas.some((d) => d.kind === "event.log" && d.type === "BURG_SECESSION"));

      reduce(world, deltas);

      // Corrupt mayor removed, sovereign & replacement magistrate appointed in WorldState
      assert.ok(!world.mutable.paragons.has(50));
      const allParagons = Array.from(world.mutable.paragons.values());
      assert.ok(allParagons.some((p) => p.title === "LORD_PROTECTOR" && p.factionId === 1));
      assert.ok(allParagons.some((p) => p.title === "Magistrate" && p.burgId === 2));
      // BorderPost cell seceded to independent (null faction)
      const cellIdx = world.static.cellIndexById.get(902)!;
      assert.equal(world.mutable.factionId[cellIdx], 0);
      assertWorldInvariants(world);
    });

    it("scale-invariant labor mobility: large metropolis (>= 500 cohorts) in acute food scarcity shifts >= 15 cohorts/tick into Tier-1 food", () => {
      const wf = new Map<string, { records: number; heads: number }>([
        ["Farmer", { records: 50, heads: 600 }],
        ["Miner", { records: 500, heads: 6000 }],
        ["Armorer", { records: 200, heads: 2400 }],
      ]);
      const plan = assessLabour({
        primarySlots: [{ goodId: 9, share: 1 }],
        infra: new Map([["FARM", 20]]),
        workforce: wf,
        foodProduced: 4000,
        foodStored: 10000,
        foodNeed: 9000,
        health: 90,
        crimeRate: 5,
        unrest: 10,
        wealth: 200,
        inventory: { Grain: 100 },
      });
      const shiftedToFood = plan.retrain
        .filter((r) => r.to === "Farmer")
        .reduce((s, r) => s + r.workers, 0);
      assert.ok(shiftedToFood >= 15, `expected >= 15 cohorts shifted to Farmer, got ${shiftedToFood}`);
    });

    it("Tier-3 metropolis (pop 15000, urbanTier 3) scales positive wealthDelta above +25 when craft/trade output is strong", () => {
      const res = runPrimaryProduction({
        burg: {
          urbanTier: 3,
          popNull: 15000,
          popAttuned: 0,
          currentTemp: 15,
          cellId: 0,
        } as any,
        profMap: new Map(),
        bInfra: new Map(),
        primarySlots: [],
        workEfficiency: 1,
        currentSeason: "Spring",
        winterResilience: 1,
        isFlooded: false,
        isDrought: false,
        wCivil: 20,
        wSec: 20,
        craftedCount: 400,
        inventory: {},
      });
      assert.ok(res.wealthDelta > 25, `expected wealthDelta > 25 for Tier-3 metropolis, got ${res.wealthDelta}`);
    });

    it("clampBurgWealthDeduction enforces the 50-wealth municipal reserve floor", () => {
      assert.equal(clampBurgWealthDeduction(80, 40), 30);
      assert.equal(clampBurgWealthDeduction(50, 40), 0);
      assert.equal(clampBurgWealthDeduction(20, 40), 0);
      assert.equal(clampBurgWealthDeduction(120, 40), 40);
    });

    it("projectTagCollisionsSnapshot prunes expired @exp tags on citizens beyond the 6th citizen in a burg", () => {
      const builder = new TestWorld()
        .withTick(20)
        .withFaction(1, "Avian Empire", { treasury: 500 })
        .withCell(901, { factionId: 1 })
        .withBurg(1, 901, { name: "Excelsis", food: 1000, wealth: 500, unrest: 5, crimeRate: 5, popNull: 120, popAttuned: 0, isCapital: true });
      for (let i = 1; i <= 8; i++) {
        builder.withCitizen(i, 1, 901, {
          name: `Cit${i}`,
          profession: "Farmer",
          traits: i === 8 ? ["#BountifulHarvest", "@exp:#BountifulHarvest:15"] : ["#Diligent"],
        });
      }
      const world = builder.build();
      const snap = projectTagCollisionsSnapshot(world, 20, "Nexar 20, Year 1");
      assert.ok(
        snap.citizensNeedingDecay.some((c) => c.citizenId === 8),
        "8th citizen with expired @exp tag should be included in citizensNeedingDecay"
      );
      const out = stepTagCollisions(snap, { random: () => 0 });
      assert.ok(
        out.deltas.some(
          (d) =>
            d.kind === "tags.remove" &&
            d.target.kind === "citizen" &&
            d.target.citizenId === 8 &&
            d.tags.includes("#BountifulHarvest")
        ),
        "stepTagCollisions should emit tags.remove for expired #BountifulHarvest on 8th citizen"
      );
    });

    it("generateRegionTerrain blends elevation smoothly across shared (worldX, worldY) borders and wraps 8-way edges", () => {
      const cellA = generateRegionTerrain({
        cellId: 101,
        elevation: 30,
        biome: 4,
        neighbors: [{ cellId: 102, biome: 7, elevation: 70, angle: 0 }],
        hasRiver: false,
        worldX: 0,
        worldY: 0,
        worldSeed: 1337,
      });
      const cellB = generateRegionTerrain({
        cellId: 102,
        elevation: 70,
        biome: 7,
        neighbors: [{ cellId: 101, biome: 4, elevation: 30, angle: Math.PI }],
        hasRiver: false,
        worldX: 1,
        worldY: 0,
        worldSeed: 1337,
      });

      // Compare right edge (x = 99) of cellA with left edge (x = 0) of cellB
      let maxDiff = 0;
      for (let y = 0; y < 100; y++) {
        const eleA = cellA.elevation[y * 100 + 99]!;
        const eleB = cellB.elevation[y * 100 + 0]!;
        const diff = Math.abs(eleA - eleB);
        if (diff > maxDiff) maxDiff = diff;
      }
      assert.ok(maxDiff < 12, `Expected smooth elevation continuity across shared border, maxDiff=${maxDiff}`);

      // River entry/exit matching across North-South pair (cellN -> cellS)
      const north = generateRegionTerrain({
        cellId: 201,
        elevation: 50,
        biome: 4,
        neighbors: [{ cellId: 202, biome: 4, elevation: 50, angle: Math.PI / 2 }],
        hasRiver: true,
        worldX: 0,
        worldY: 0,
      });
      const south = generateRegionTerrain({
        cellId: 202,
        elevation: 50,
        biome: 4,
        neighbors: [{ cellId: 201, biome: 4, elevation: 50, angle: -Math.PI / 2 }],
        hasRiver: true,
        worldX: 0,
        worldY: 1,
      });
      const northExitXs = Array.from({ length: 100 }, (_, x) => x).filter((x) => north.river.has(99 * 100 + x));
      const southEntryXs = Array.from({ length: 100 }, (_, x) => x).filter((x) => south.river.has(0 * 100 + x));
      assert.deepEqual(northExitXs, southEntryXs, "River exit on south edge must match entry on north edge pixel-for-pixel");

      // Edge-crossing coordinate wrapping
      assert.deepEqual(wrapRegionalCoords(100, 42), { dir: "E", rx: 0, ry: 42 });
      assert.deepEqual(wrapRegionalCoords(-1, 42), { dir: "W", rx: 99, ry: 42 });
      assert.deepEqual(wrapRegionalCoords(-1, -1), { dir: "NW", rx: 99, ry: 99 });
      assert.deepEqual(wrapRegionalCoords(100, 100), { dir: "SE", rx: 0, ry: 0 });
    });

    it("Interchangeable 2-to-4 building materials, distinct resistances, and biome trophic ecology", () => {
      assert.ok(BUILDING_MATERIALS.includes("reeds"));
      assert.ok(BUILDING_MATERIALS.includes("bone"));
      assert.ok(BUILDING_MATERIALS.includes("hide"));
      assert.ok(BUILDING_MATERIALS.includes("coral"));

      const recipe = { a: 4, b: 3, c: 1, work: 4 }; // 8 total units
      // Single material fails (< 2 distinct materials)
      assert.equal(canAffordBuilding({ stone: 50 }, recipe, 1), false);
      // Any 2-4 distinct materials totaling >= 8 succeed
      const inv2: Record<string, number> = { reeds: 5, bone: 5 };
      assert.equal(canAffordBuilding(inv2, recipe, 1), true);
      const used = payBuilding(inv2, recipe, 1);
      assert.equal(used.length, 2);
      assert.equal((inv2.reeds || 0) + (inv2.bone || 0), 2);

      const inv4: Record<string, number> = { stone: 4, iron: 4, wood: 3, hide: 3 };
      const sel4 = selectBuildingMaterials(inv4, 8);
      assert.equal(sel4.sufficient, true);
      assert.equal(sel4.materials.length, 4);

      // Material resistances differ sharply by material mix
      const stoneRes = computeMaterialResistances(["stone", "iron"]);
      const woodRes = computeMaterialResistances(["wood", "reeds"]);
      const hideRes = computeMaterialResistances(["hide", "bone"]);
      assert.ok(stoneRes.fire > woodRes.fire && stoneRes.siege > woodRes.siege);
      assert.ok(woodRes.quake > stoneRes.quake);
      assert.ok(hideRes.cold > stoneRes.cold);

      // Siege multiplier rewards stone/iron walls over reed/wood walls
      const stoneSiege = computeSiegeDefenseMultiplier({ walls: true, citadel: true }, ["stone", "iron"]);
      const reedSiege = computeSiegeDefenseMultiplier({ walls: true, citadel: true }, ["reeds", "wood"]);
      assert.ok(stoneSiege > reedSiege);

      // Biome gathering yields new secondary staples (reeds in wetland, herbs in forest)
      const wetlandGather = gather({
        goodKey: "hemp",
        covered: 0,
        uncovered: 20,
        perWorker: 2,
        stocks: { plants: 50, prey: 50 },
        biome: 12,
        isFarm: false,
      });
      assert.ok(wetlandGather.extras.some((e) => e.good === "reeds" && e.amount > 0));

      // Biome-differentiated trophic ecology & predator starvation
      const ecoDeltas = stepEcology(
        {
          active: true,
          tick: 7,
          season: "Greenspan",
          loreDate: "Day 7 of Greenspan",
          dragonDomain: "Flux",
          dragonName: "Ulex",
          moonPhase: "The Halo",
          isPeakChaos: false,
          cells: [
            { id: 1, center_x: 10, center_y: 10, eco_plants: 20, eco_prey: 10, eco_predators: 15, eco_apex: 2, eco_blight: 0, eco_max: 100, biome: 1 }, // Desert, scarce prey
            { id: 2, center_x: 20, center_y: 10, eco_plants: 60, eco_prey: 45, eco_predators: 15, eco_apex: 2, eco_blight: 0, eco_max: 100, biome: 6 }, // Temperate forest, abundant prey
          ],
          burgs: [],
          chaosZones: [],
          groves: [],
        },
        { random: mulberry32(42) },
      );
      const ecoFlush = ecoDeltas.find((d): d is Extract<typeof d, { kind: "ecology.setCells" }> => d.kind === "ecology.setCells");
      assert.ok(ecoFlush, "stepEcology must emit ecology.setCells");
      const i1 = ecoFlush.cellIds.indexOf(1);
      const i2 = ecoFlush.cellIds.indexOf(2);
      assert.ok(i1 >= 0 && i2 >= 0);
      assert.ok(ecoFlush.plants[i2]! > ecoFlush.plants[i1]!);
      assert.ok(ecoFlush.predators[i1]! < 15, "Predators must starve when prey < 20");
      assert.ok(ecoFlush.predators[i2]! > 15, "Predators must grow when prey >= 35");
    });

    it("GOV_METAPHYSICAL_WARD cooldown, #SoulAshMiasma/#VolatileAether, and symmetrical Warden/Cultist loops", () => {
      // 1. GOV_METAPHYSICAL_WARD 7-day cooldown & warding
      const paragons = [{ paragonId: 1, name: "Archmage", title: "ARCHMAGE", domain: "metaphysical", traits: [], burgId: 1 }] as any;
      const faction = { id: 10, name: "Aegis Pact", treasury: 300, capitalBurgId: 1 } as any;
      const govBurgs = [{ burgId: 1, name: "Wardstead", cellId: 77, food: 500, wealth: 200, unrest: 10, crimeRate: 5, popNull: 100, popAttuned: 20, isCapital: true }];
      const cellTags1 = new Map<number, string[]>([[77, ["#VolatileAether", "#SoulAshMiasma"]]]);
      const gov1 = evaluateDailyFactionGovernance({ tick: 10, loreDate: "Day 10", faction, paragons, burgs: govBurgs, diplomacy: [], cellTagsByCellId: cellTags1, rng: mulberry32(1) });
      assert.ok(gov1.some((d) => d.kind === "event.log" && d.type === "GOV_METAPHYSICAL_WARD"));
      assert.ok(gov1.some((d) => d.kind === "chaosZone.adjust" && d.cellId === 77 && d.intensityDelta < 0));
      assert.ok(gov1.some((d) => d.kind === "tags.remove" && d.tags.includes("#VolatileAether") && d.tags.includes("#SoulAshMiasma")));
      // Tick 11 with @cd:GOV_METAPHYSICAL_WARD:0:17 active must NOT burn another 15 treasury
      const cellTags2 = new Map<number, string[]>([[77, ["#VolatileAether", "@cd:GOV_METAPHYSICAL_WARD:0:17"]]]);
      const gov2 = evaluateDailyFactionGovernance({ tick: 11, loreDate: "Day 11", faction, paragons, burgs: govBurgs, diplomacy: [], cellTagsByCellId: cellTags2, rng: mulberry32(2) });
      assert.equal(gov2.some((d) => d.kind === "event.log" && d.type === "GOV_METAPHYSICAL_WARD"), false);

      // 2. #SoulAshMiasma drain & #VolatileAether deterministic surge amplification
      const miasmaRes = applyChaosAndSpecialtyRemedies({
        burg: { burgId: 1, name: "Ashfall", cellTags: ["#SoulAshMiasma"], architectureType: "WOOD" } as any,
        chaosIntensity: 20,
        healthDelta: 0,
        unrestDelta: 0,
        crimeDelta: 0,
        inventory: {},
      });
      assert.ok(miasmaRes.healthDelta < 0 && miasmaRes.unrestDelta > 0);

      const surgeA1 = generateChaosSurge("Flux", 0.5, [{ id: "p1", name: "Obelisk" }], [], { seed: "test:77:10", cellTags: ["#VolatileAether"], isAttuned: true });
      const surgeA2 = generateChaosSurge("Flux", 0.5, [{ id: "p1", name: "Obelisk" }], [], { seed: "test:77:10", cellTags: ["#VolatileAether"], isAttuned: true });
      assert.equal(surgeA1.activeSurge.id, surgeA2.activeSurge.id, "generateChaosSurge must be deterministic");
      assert.ok(surgeA1.ambientChaosLevel >= 0.8);
      assert.ok(surgeA1.activeSurge.headline.includes("Volatile Aether Amplified"));

      // 3. Symmetrical Warden & Cultist loops
      const wLoop = stepWardens(
        {
          tick: 21,
          loreDate: "Day 21",
          groves: [{ id: 1, cellId: 500, dragonName: "Eldra", powerDomain: "Ratio", sealStrength: 90, x: 50, y: 50 }],
          wardens: [
            {
              id: 201,
              name: "Warden Vigil",
              citizenName: "Kael",
              profession: "Guardian",
              temper: "STOIC",
              sparkTier: "SENSITIVE",
              subRole: "Warden_Sentinel",
              locationCellId: 800,
              targetCellId: 800,
              targetGroveId: 1,
              state: "PATROLLING_FLOW",
              corruption: 5,
              ageTicks: 10,
            },
          ],
          cultists: [],
          flowWaypoints: { 1: [800] },
          hermits: [],
          hermitCandidatesByMod: {},
          cellCoords: { 500: { x: 50, y: 50 }, 800: { x: 60, y: 60 } },
          chaosZoneCellIds: new Set([800]),
          zealots: [{ id: 901, name: "Zealot Vane", locationCellId: 800 }],
          cellTagsByCellId: new Map([[800, ["#DimensionalFissure", "#BanditActivity"]]]),
          getCellFactionId: () => 10,
        },
        { random: () => 0.99 },
      );
      assert.ok(wLoop.some((d) => d.kind === "chaosZone.adjust" && d.cellId === 800 && d.intensityDelta < 0));
      assert.ok(wLoop.some((d) => d.kind === "tags.remove" && d.tags.includes("#DimensionalFissure") && d.tags.includes("#BanditActivity")));
      assert.ok(wLoop.some((d) => d.kind === "agent.remove" && d.agentId === 901));
      assert.ok(wLoop.some((d) => d.kind === "faction.knowledge" && d.factionId === 10 && d.points === 1));
      assert.ok(wLoop.some((d) => d.kind === "agent.update" && d.agentId === 201 && d.fields.age_ticks === 11));

      const cLoop = stepCultists(
        {
          tick: 21,
          loreDate: "Day 21",
          isShadowWeek: false,
          groves: [{ id: 1, cellId: 500, dragonName: "Eldra", powerDomain: "Ratio", sealStrength: 90, x: 50, y: 50, repairRoll: false }],
          cultists: [
            {
              id: 301,
              name: "Cultist Ash",
              citizenName: "Morv",
              profession: "Acolyte",
              temper: "FANATICAL",
              subRole: "Cult_Priest",
              homeBurgId: 1,
              locationCellId: 801,
              targetCellId: 500,
              targetGroveId: 1,
              state: "INFILTRATING",
              corruption: 40,
              ageTicks: 10,
            },
          ],
          wardens: [],
          cellCoords: { 500: { x: 50, y: 50 }, 801: { x: 65, y: 65 } },
          apocalypseLoggedMessages: [],
          allBurgIds: [1],
          cellTagsByCellId: new Map([[801, ["#ChaosFlowShores", "#DragonLeys_Ratio"]]]),
        },
        { random: () => 0.99 },
      );
      assert.ok(cLoop.some((d) => d.kind === "chaosZone.upsert" && d.cellId === 801 && d.type === "LEY_RITUAL_SURGE"));
    });

    it("Warden Sacred Grove fallback + #AwakenedSparkborn priority, and tag-driven Cultist/Mandate recruitment", () => {
      // 1. Warden Sacred Grove fallback when ancientWards is empty + #AwakenedSparkborn tag priority
      const wWorld = new TestWorld()
        .withTick(10)
        .withCell(100, { x: 50, y: 50 })
        .withBurg(1, 100, { name: "Grovewatch", popNull: 50, popAttuned: 50 })
        .withCitizen(1, 1, 100, { name: "Untagged Adept", sparkTier: "ADEPT", allegianceStatus: "CIVILIAN", traits: [] })
        .withCitizen(2, 1, 100, { name: "Sparkborn", sparkTier: "DORMANT_SPARK", allegianceStatus: "CIVILIAN", traits: ["#AwakenedSparkborn"] })
        .build();
      wWorld.mutable.groves.set(1, {
        id: 1,
        cellId: 100,
        dragonName: "Eldra",
        powerDomain: "Ratio",
        sealStrength: 85,
      });

      const awakeSnap = projectWardenAwakeningSnapshot(wWorld, 10, "Day 10", true, mulberry32(7));
      assert.ok(awakeSnap.ward && awakeSnap.ward.isSacredGroveFallback === true);
      assert.equal(awakeSnap.dbCitizen?.name, "Sparkborn", "Must prioritize #AwakenedSparkborn over untagged ADEPT");
      const awakeDeltas = stepWardenAwakening(awakeSnap, { random: () => 0.1 });
      assert.equal(awakeDeltas.some((d) => d.kind === "ancientWard.discharge"), false, "Grove fallback must not emit ancientWard.discharge");
      assert.ok(awakeDeltas.some((d) => d.kind === "agent.create" && d.role === "Warden"));

      // 2. Cultist recruitment at unrest >= 8 on #ChaosFlowShores + #ChaosContagion tag priority
      const cWorld = new TestWorld()
        .withTick(12)
        .withCell(200, { x: 60, y: 60 })
        .withBurg(2, 200, { name: "Leyhaven", unrest: 9, popNull: 100, popAttuned: 20 })
        .withCitizen(10, 2, 200, { name: "Fanatic", temper: "FANATICAL", allegianceStatus: "CIVILIAN", traits: [] })
        .withCitizen(11, 2, 200, { name: "Contagion Victim", temper: "STOIC", allegianceStatus: "CIVILIAN", traits: ["#ChaosContagion"] })
        .build();
      cWorld.mutable.cellTags.set(200, new Set(["#ChaosFlowShores"]));
      const cultSnap = projectCultistRecruitSnapshot(cWorld, 12, "Day 12", mulberry32(9));
      assert.equal(cultSnap.candidates.length, 1);
      assert.equal(cultSnap.candidates[0]?.citizen?.citizenName, "Contagion Victim");

      // 3. Mandate recruitment prioritizes #OverburdenedTaxpayer / #Wanted Null citizens
      const mWorld = new TestWorld()
        .withTick(12)
        .withCell(300, { x: 70, y: 70 })
        .withBurg(3, 300, { name: "Taxburg", unrest: 35, popNull: 150, popAttuned: 0 })
        .withCitizen(20, 3, 300, { name: "Vengeful Null", isNull: true, sparkTier: "NULL", temper: "VENGEFUL", allegianceStatus: "CIVILIAN", traits: [] })
        .withCitizen(21, 3, 300, { name: "Taxed Null", isNull: true, sparkTier: "NULL", temper: "STOIC", allegianceStatus: "CIVILIAN", traits: ["#OverburdenedTaxpayer"] })
        .build();
      const mEntries = resolveMandateRecruitsInMemory(
        mWorld,
        12,
        [{ burgId: 3, cellId: 300, unrest: 35, name: "Taxburg", popNull: 150, hasWarband: false }],
        mulberry32(11)
      );
      assert.equal(mEntries[0]?.citizen?.citizenName, "Taxed Null");
    });
  });
});
