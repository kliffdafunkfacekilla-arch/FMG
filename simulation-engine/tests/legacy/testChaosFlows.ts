/**
 * Chaos flow tests (rule 9). Read-only: never writes to the database.
 *
 * 1. The canon prison table pins clock -> dragon -> Power to Canon/06 §2, with no retired names.
 * 2. Every flow's course starts at its own prison and ends at The Verge, inside the Holgaland map.
 * 3. The story engine's prison table sits on the canon prison cells with canon dragons.
 * 4. The live sim_chaos_flows rows carry their canon identity and endpoints.
 * 5. Every dragon/Power table pairs dragons with their canon Power, and no source file uses a retired name.
 * 6. The Verge is never renamed to an invented "Convergence Nexus" or "Spire of Convergence".
 */
import fs from "fs";
import path from "path";
import pool from "../../src/db/pool.js";
import { CANON_DRAGON_PRISONS, OSTRAKA_MAP_HEIGHT, OSTRAKA_MAP_WIDTH, VERGE_COORD } from "../../src/engine/canon/dragonPrisons.js";
import { CHAOS_MUTATIONS, computeChaosFlowState, lunarSurgeModifier, parseChaosFlowAnchor } from "../../src/engine/agents/chaosFlowAgent.js";
import { DRAGON_DOMAINS } from "../../src/engine/agents/grindCanyonAgent.js";
import { DRAGON_PRISONS as STORY_PRISONS } from "../../src/engine/rpg/WhatElseStoryEngine.js";

// Canon/06 §2 roster, by clock. Changing this list means canon changed: update it from canon, never by guess.
const CANON_ROSTER: [number, string, string][] = [
  [1, "Eldra", "Ratio"], [2, "Vecelo", "Motus"], [3, "Lophex", "Lux"], [4, "Sevrath", "Omen"],
  [5, "Grolak", "Anumis"], [6, "Gavusrix", "Vita"], [7, "Stagus", "Ordo"], [8, "Carulkem", "Nexus"],
  [9, "Virantor", "Aura"], [10, "Ulex", "Flux"], [11, "Vahn", "Lex"], [12, "Tiraton", "Mass"],
];
// Canon/02 "Old dragon names": retired, must not appear.
const RETIRED_NAMES = ["Aurgenas", "Tyrustis", "Metrion", "Termhill", "Opecten", "Igni", "Kyras", "Vrak", "Isolde"];

// Ostraka map extent (world/Ostraka_full.map header width / height).
const MAP_W = OSTRAKA_MAP_WIDTH;
const MAP_H = OSTRAKA_MAP_HEIGHT;

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  let allPassed = true;
  const run = async (label: string, fn: () => void | Promise<void>) => {
    try {
      await fn();
      console.log(`✅ ${label}`);
    } catch (err: any) {
      console.log(`❌ ${label}: ${err.message}`);
      allPassed = false;
    }
  };

  await run("Canon prison table matches Canon/06 roster", () => {
    check(CANON_DRAGON_PRISONS.length === 12, `expected 12 prisons, got ${CANON_DRAGON_PRISONS.length}`);
    for (const [clock, dragon, power] of CANON_ROSTER) {
      const p = CANON_DRAGON_PRISONS.find(x => x.clock === clock);
      check(p, `clock ${clock} missing`);
      check(p.dragon === dragon && p.power === power, `clock ${clock}: expected ${dragon}/${power}, got ${p.dragon}/${p.power}`);
      check(!RETIRED_NAMES.includes(p.dragon), `clock ${clock} uses retired name ${p.dragon}`);
    }
  });

  await run("Flow courses run prison -> The Verge inside the Holgaland map", () => {
    const phases = ["The Leering", "The Open Eye", "The Nightmare Alignment", "The Mercy Alignment", "The Halo"];
    for (const p of CANON_DRAGON_PRISONS) {
      const anchor = parseChaosFlowAnchor({
        flow_id: p.clock, name: "x", dragon_name: p.dragon, elemental_power: p.power,
        source_coord: { x: p.x, y: p.y, cell: p.cell }, sink_coord: VERGE_COORD,
      });
      check(anchor, `clock ${p.clock}: anchor did not parse`);
      for (const tick of [0, 1, 97, 3096]) {
        for (const phase of phases) {
          const st = computeChaosFlowState(anchor, tick, { activeFlow: p.power, dragonDomain: p.dragon, lunarSurgeMod: lunarSurgeModifier(phase) });
          const first = st.waypoints[0];
          const last = st.waypoints[st.waypoints.length - 1];
          check(first && last, `clock ${p.clock}: no waypoints`);
          check(first.x === Math.round(p.x) && first.y === Math.round(p.y), `clock ${p.clock} tick ${tick}: starts at (${first.x},${first.y}), not its prison`);
          check(last.x === Math.round(VERGE_COORD.x) && last.y === Math.round(VERGE_COORD.y), `clock ${p.clock} tick ${tick}: ends at (${last.x},${last.y}), not The Verge`);
          for (const w of st.waypoints) {
            check(w.x >= 0 && w.x <= MAP_W && w.y >= 0 && w.y <= MAP_H, `clock ${p.clock} tick ${tick}: waypoint (${w.x},${w.y}) off the map`);
          }
          check(st.dragonName === p.dragon && st.elementalPower === p.power, `clock ${p.clock}: identity changed by computation`);
        }
      }
    }
  });

  await run("Story engine prisons sit on the canon prison cells", () => {
    const keys = Object.keys(STORY_PRISONS).map(Number).sort((a, b) => a - b);
    const canonCells = CANON_DRAGON_PRISONS.map(p => p.cell).sort((a, b) => a - b);
    check(JSON.stringify(keys) === JSON.stringify(canonCells), `story prison cells ${keys.join(",")} != canon ${canonCells.join(",")}`);
    for (const p of CANON_DRAGON_PRISONS) {
      const info = STORY_PRISONS[p.cell];
      check(info, `cell ${p.cell} missing`);
      check(info.cellId === p.cell && info.dragon === p.dragon && info.domain === p.power,
        `cell ${p.cell}: story has ${info.dragon}/${info.domain}, canon ${p.dragon}/${p.power}`);
      check(!RETIRED_NAMES.some(n => info.title.includes(n) || info.dragon === n), `cell ${p.cell}: retired name in "${info.title}"`);
    }
  });

  await run("Dragon tables pair each dragon with its canon Power", () => {
    const canonPower = new Map(CANON_DRAGON_PRISONS.map(p => [p.dragon, p.power]));
    const rows = [
      ...CHAOS_MUTATIONS.map(m => ({ where: `mutation ${m.key}`, dragon: m.dragonName, power: m.domain })),
      ...DRAGON_DOMAINS.map(d => ({ where: `dragonstone ${d.stone}`, dragon: d.name, power: d.domain })),
    ];
    const bad = rows.filter(r => canonPower.get(r.dragon) !== r.power).map(r => `${r.where}: ${r.dragon}/${r.power}`);
    check(bad.length === 0, bad.join("; "));
    check(DRAGON_DOMAINS.length === 12, `expected 12 dragonstones, got ${DRAGON_DOMAINS.length}`);
  });

  await run("No source file uses a retired dragon name", () => {
    // dist/scripts/testChaosFlows.js -> ../../src
    const srcDir = path.resolve(__dirname, "..", "..", "..", "src");
    // Only files whose job is to find retired names may contain them: this test, the data repair, and the list
    // that stops generated names from using them.
    const allowed = new Set(["testChaosFlows.ts", "repairStaleCanonData.ts"].map(f => path.join(srcDir, "scripts", f)));
    allowed.add(path.join(srcDir, "engine", "canon", "reservedNames.ts"));
    const pattern = new RegExp(`\\b(${RETIRED_NAMES.join("|")})\\b`);
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !allowed.has(p)) {
          fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
            const m = line.match(pattern);
            if (m) hits.push(`${path.relative(srcDir, p)}:${i + 1} (${m[1]})`);
          });
        }
      }
    };
    walk(srcDir);
    check(hits.length === 0, hits.join("; "));
  });

  await run("No source file makes or names a human (the world has none)", () => {
    // Canon: every people is an evolved mammal, aquatic, avian, reptile, insect or plant. A quoted "Human" is a
    // species value, a fallback or a tag; prose like "humanoid" or a comment saying "no humans" is fine.
    const srcDir = path.resolve(__dirname, "..", "..", "..", "src");
    const allowed = new Set([
      path.join(srcDir, "scripts", "testChaosFlows.ts"),
      path.join(srcDir, "scripts", "removeHumans.ts"),
      path.join(srcDir, "engine", "canon", "species.ts"),
    ]);
    const pattern = /["'`](Humanoid|Human|human|Humans|humans)(\s[A-Z][a-z]+)?["'`:]/;
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !allowed.has(p)) {
          fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
            if (pattern.test(line) || /\bHuman\s*:/.test(line)) hits.push(`${path.relative(srcDir, p)}:${i + 1}`);
          });
        }
      }
    };
    walk(srcDir);
    check(hits.length === 0, hits.join("; "));
  });

  await run("The Verge keeps its canon name (no invented Convergence Nexus / Spire)", () => {
    // Canon/03: the flows meet at the Verge; the Sacred Spire stands on its rim (rule 7: no invented entities).
    const srcDir = path.resolve(__dirname, "..", "..", "..", "src");
    const self = path.join(srcDir, "scripts", "testChaosFlows.ts");
    const pattern = /Convergence Nexus|Spire of Convergence|Cruorbus Convergence|Planetary Convergence/;
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && p !== self) {
          fs.readFileSync(p, "utf8").split(/\r?\n/).forEach((line, i) => {
            const m = line.match(pattern);
            if (m) hits.push(`${path.relative(srcDir, p)}:${i + 1} (${m[0]})`);
          });
        }
      }
    };
    walk(srcDir);
    check(hits.length === 0, hits.join("; "));
    check(VERGE_COORD.cell > 0, "VERGE_COORD has no cell");
  });

  await run("Legacy [x, y] coordinates still parse", () => {
    const a = parseChaosFlowAnchor({ flow_id: 1, source_coord: "[10, 20]", sink_coord: [30, 40] });
    check(a && a.source.x === 10 && a.sink.y === 40, "array coordinates not parsed");
    check(parseChaosFlowAnchor({ flow_id: 1, source_coord: null, sink_coord: [1, 2] }) === null, "missing source should be rejected");
  });

  await run("Live sim_chaos_flows rows carry canon identity and endpoints", async () => {
    const res = await pool.query(
      `SELECT flow_id, dragon_name, elemental_power, source_coord, sink_coord FROM sim_chaos_flows ORDER BY flow_id`
    );
    check(res.rows.length === 12, `expected 12 flows, got ${res.rows.length}`);
    const problems: string[] = [];
    for (const p of CANON_DRAGON_PRISONS) {
      const row = res.rows.find((r: any) => Number(r.flow_id) === p.clock);
      const a = row && parseChaosFlowAnchor(row);
      if (!row || !a) { problems.push(`flow ${p.clock}: missing or unparseable`); continue; }
      if (row.dragon_name !== p.dragon || row.elemental_power !== p.power) {
        problems.push(`flow ${p.clock}: ${row.dragon_name}/${row.elemental_power} (canon ${p.dragon}/${p.power})`);
      }
      if (Math.abs(a.source.x - p.x) > 0.5 || Math.abs(a.source.y - p.y) > 0.5) problems.push(`flow ${p.clock}: source not at prison`);
      if (Math.abs(a.sink.x - VERGE_COORD.x) > 0.5 || Math.abs(a.sink.y - VERGE_COORD.y) > 0.5) problems.push(`flow ${p.clock}: sink not at The Verge`);
    }
    check(problems.length === 0, `${problems.length} mismatches. ${problems.join("; ")}. Run scripts/repairChaosFlowIdentity`);
  });

  console.log(allPassed ? "\nALL CHAOS FLOW TESTS PASSED" : "\nCHAOS FLOW TESTS FAILED - COMMIT BLOCKED");
  await pool.end();
  if (!allPassed) process.exit(1);
}

main().catch(err => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
