import fs from 'fs';
import path from 'path';
import pool from '../../src/db/pool.js';
import { DRAGON_MONTHS, DAYS_PER_YEAR, DAYS_PER_DRAGON_MONTH, SHADOWFALL_DAYS } from '../../src/engine/agents/calendarAgent.js';
import { validateDirectorMutations, DirectorInputPayload, DirectorOutputBlueprint } from '../../src/engine/rpg/directorBridge.js';
import { stepTowardCell, initSpatialCache } from '../../src/engine/agents/agentMovementHelper.js';
import { BrutalGameMaster } from '../../src/engine/rpg/BrutalGM.js';
import { validateActorIds, ensureThreadTable } from '../../src/engine/threads/threadEngine.js';

async function runCanonMandateTests() {
  console.log("================================================================");
  console.log("         B.R.U.T.A.L. MANDATORY CANON & RULE VERIFIER           ");
  console.log("================================================================\n");

  let allPassed = true;

  // -------------------------------------------------------------
  // TEST 1: NO PHANTOM WATER
  // "Every water cell connects to ocean, a lake or a river."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 1: No Phantom Water... ");
    const missingFeatureRes = await pool.query(`
      SELECT COUNT(*)::int AS c
      FROM sim_cells
      WHERE elevation < 20
        AND COALESCE(feature_id, 0) <= 0
        AND COALESCE(river_id, 0) <= 0
    `);
    const badBiomeRes = await pool.query(`
      SELECT COUNT(*)::int AS c
      FROM sim_cells
      WHERE elevation < 20
        AND biome <> '0'
    `);
    const landNegCellTypeRes = await pool.query(`
      SELECT COUNT(*)::int AS c
      FROM sim_cells
      WHERE cell_type < 0
        AND elevation >= 20
    `);

    const missingFeature = Number(missingFeatureRes.rows[0]?.c || 0);
    const badBiome = Number(badBiomeRes.rows[0]?.c || 0);
    const landNeg = Number(landNegCellTypeRes.rows[0]?.c || 0);
    if (missingFeature > 0 || badBiome > 0 || landNeg > 0) {
      throw new Error(`Water integrity violation: missingFeature=${missingFeature}, badBiome=${badBiome}, landNegCellType=${landNeg}`);
    }
    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 2: DISCRETE TICK MOVEMENT
  // "Agents move only during a tick, and no further than one tick's range."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 2: Discrete Tick Movement... ");
    // 1. Verify all active agents in DB are on valid Voronoi cells
    const invalidAgentCells = await pool.query(`
      SELECT count(*) as invalid_count 
      FROM sim_agents 
      WHERE location_cell_id IS NOT NULL 
        AND location_cell_id NOT IN (SELECT id FROM sim_cells)
    `);
    const invalidCount = Number(invalidAgentCells.rows[0]?.invalid_count || 0);
    if (invalidCount > 0) {
      throw new Error(`Found ${invalidCount} agents located outside valid map cells!`);
    }

    // 2. Verify deterministic single-tick step distance bounding
    await initSpatialCache(pool);
    const startCellId = 30627; // Excelsis Citadel
    const distantTargetCellId = 1; // North edge of map
    const maxTickStep = 65; // Canonical 1-tick overland march limit
    const stepResult = await stepTowardCell(pool, startCellId, distantTargetCellId, maxTickStep);

    // Fetch coordinates to verify bounded displacement
    const coordsRes = await pool.query(`
      SELECT id, center_x, center_y FROM sim_cells WHERE id IN ($1, $2)
    `, [startCellId, stepResult.nextCellId]);

    const startCell = coordsRes.rows.find((r: any) => r.id === startCellId);
    const nextCell = coordsRes.rows.find((r: any) => r.id === stepResult.nextCellId);

    if (startCell && nextCell) {
      const dist = Math.hypot(
        parseFloat(nextCell.center_x) - parseFloat(startCell.center_x),
        parseFloat(nextCell.center_y) - parseFloat(startCell.center_y)
      );
      // Distance must not exceed tick limit + Voronoi polygon cell diameter margin (~25)
      if (dist > maxTickStep + 25) {
        throw new Error(`Agent moved ${dist.toFixed(1)} units in single tick, exceeding limit of ${maxTickStep + 25}!`);
      }
    }

    // 3. Verify in-place idle if already at target
    const idleResult = await stepTowardCell(pool, startCellId, startCellId, maxTickStep);
    if (idleResult.nextCellId !== startCellId || !idleResult.arrived) {
      throw new Error(`Agent moved when already at target cell!`);
    }

    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 3: NO INVENTED ENTITIES
  // "Every ID in director/LLM output exists in the database."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 3: No Invented Entities Guard... ");
    const mockPayload: DirectorInputPayload = {
      simulation_state: {
        cell_id: 30627,
        sector_coords: { rx: 50, ry: 50 },
        economic_indicators: { active_tags: ["#Stable"], grain_reserve_percentage: 50, local_inflation_index: 1 },
        faction_dynamics: { active_tags: ["#Peace"], controlling_faction: "Provincial Sovereignty", garrison_strength: "LOW", unrest_index: 10 }
      },
      player_profile_context: { legal_name: "Harrow Grist", backstory_hooks: [], inventory_notable: [] },
      available_sector_assets: {
        eligible_npcs: [{ id: "real_npc_01", name: "Citizen Torin", tags: ["civilian"] }],
        eligible_props: [{ id: "real_prop_01", type: "container", lx: 10, ly: 10, tags: ["crate"] }]
      }
    };

    const mockHallucinatedBlueprint: DirectorOutputBlueprint = {
      story_arc_framework: {
        arc_id: "arc_test",
        inciting_incident: "Test incident",
        active_phase: 1,
        beats: [{ phase: 1, objective: "Test objective", discovery_method: "Test" }]
      },
      database_mutations: {
        npc_alterations: [
          { target_id: "real_npc_01", append_tags: ["#Contact"] },
          { target_id: "fake_npc_hallucinated_999", append_tags: ["#Invader"] }
        ],
        prop_alterations: [
          { target_id: "real_prop_01", append_tags: ["#Loot"] },
          { target_id: "fake_prop_hallucinated_888", append_tags: ["#Rubble"] }
        ]
      }
    };

    const validation = validateDirectorMutations(mockPayload, mockHallucinatedBlueprint);
    if (validation.valid) {
      throw new Error("Validation guard passed invalid blueprint containing fake IDs!");
    }
    if (!validation.rejectedNpcIds.includes("fake_npc_hallucinated_999")) {
      throw new Error("Validation guard failed to reject fake NPC ID!");
    }
    if (!validation.rejectedPropIds.includes("fake_prop_hallucinated_888")) {
      throw new Error("Validation guard failed to reject fake Prop ID!");
    }

    // Verify all actors in sim_threads exist in database (STORY_AUDIT Step 1)
    await ensureThreadTable(pool);
    const threadsRes = await pool.query(`SELECT id, actor_ids FROM sim_threads`);
    for (const t of threadsRes.rows) {
      const check = await validateActorIds(pool, t.actor_ids);
      if (!check.valid) {
        throw new Error(`sim_threads ID ${t.id} contains invalid actor IDs: ${check.invalidIds.join(", ")}`);
      }
    }

    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 4: ZERO GENERIC SPAWNS
  // "Every spawned humanoid traces to demographics, the military or the paragons."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 4: Zero Generic Spawns... ");
    const cohortCountRes = await pool.query(`SELECT COALESCE(SUM(count), 0)::int AS c FROM population_cohorts`);
    const citizenCountRes = await pool.query(`SELECT count(*)::int as c FROM population_demographics`);
    const paragonCountRes = await pool.query(`SELECT count(*)::int as p FROM sim_paragons`);
    const burgCountRes = await pool.query(`SELECT count(*)::int as b FROM sim_burg_economy`);
    const cohortPeople = Number(cohortCountRes.rows[0]?.c || 0);
    const citizens = Number(citizenCountRes.rows[0]?.c || 0);
    const paragons = Number(paragonCountRes.rows[0]?.p || 0);
    const burgs = Number(burgCountRes.rows[0]?.b || 0);

    if (cohortPeople < 100000 || citizens < 20 || paragons < burgs * 2) {
      throw new Error(`Insufficient ground truth demographics: ${cohortPeople} cohort people, ${citizens} notables, ${paragons} paragons (expected >= ${burgs * 2} for ${burgs} burgs)`);
    }

    // Load Excelsis Citadel (Burg 1, Cell 30627, rx=50, ry=50) inside a rolled-back transaction
    // and stress crisis flags to confirm ZERO synthetic/generic humanoid spawns enter the sector.
    const txClient = await pool.connect();
    let loadedNpcs: any[] = [];
    try {
      await txClient.query('BEGIN');
      const txPoolWrapper = { query: (...args: any[]) => (txClient as any).query(...args) } as any;
      const gm = new BrutalGameMaster(txPoolWrapper, "");
      const injected = await gm.loadSector({
        cellId: 30627,
        rx: 50,
        ry: 50,
        biomeName: 'Temperate Forest',
        isWarzone: true,
        isFamine: true,
        chaosRadiation: 0.9,
        infrastructureMask: 64
      });
      loadedNpcs = injected.npcs || [];

      const syntheticIdRe = /^npc_(emergent|vanguard|famine_raider|blood_cultist)_/;
      const forbiddenNames = ['Vaelen Thorne', 'Cassian Stone', 'Lucian Cooper', 'Vanguard Line Outrider', 'Starving Bread-Rioter'];
      for (const npc of loadedNpcs) {
        const id = String(npc.id || '');
        if (syntheticIdRe.test(id)) {
          throw new Error(`BrutalGM.loadSector injected synthetic humanoid ID: ${id}`);
        }
        if (forbiddenNames.some(fn => String(npc.name || '').includes(fn))) {
          throw new Error(`BrutalGM.loadSector injected forbidden fallback name: ${npc.name}`);
        }
        const tags = Array.isArray(npc.tags) ? npc.tags.map((t: string) => t.toLowerCase()) : [];
        if (tags.includes('beast') || tags.includes('creature')) continue;

        let backed = false;
        const citMatch = /^npc_(?:citizen|ward|demographic)_(\d+)$/.exec(id);
        const parMatch = /^npc_paragon_(\d+)$/.exec(id);
        const wildMatch = /^npc_wild_(\d+)$/.exec(id);
        const squadMatch = /^npc_mil_squad_(\d+)_/.exec(id);
        if (citMatch) {
          const r = await txClient.query(`SELECT 1 FROM population_demographics WHERE citizen_id = $1`, [Number(citMatch[1])]);
          backed = (r.rowCount ?? 0) > 0;
        } else if (parMatch) {
          const r = await txClient.query(`SELECT 1 FROM sim_paragons WHERE id = $1`, [Number(parMatch[1])]);
          backed = (r.rowCount ?? 0) > 0;
        } else if (wildMatch) {
          const r = await txClient.query(`SELECT 1 FROM sim_agents WHERE id = $1`, [Number(wildMatch[1])]);
          backed = (r.rowCount ?? 0) > 0;
        } else if (squadMatch) {
          const r = await txClient.query(`SELECT 1 FROM sim_faction_units WHERE burg_id = $1 LIMIT 1`, [Number(squadMatch[1])]);
          backed = (r.rowCount ?? 0) > 0;
        } else {
          const r = await txClient.query(`SELECT 1 FROM sim_npc_instances WHERE id = $1`, [id]);
          backed = (r.rowCount ?? 0) > 0;
        }
        if (!backed) {
          throw new Error(`Spawned humanoid NPC '${npc.name}' (${id}) does not trace to demographics, military, paragons, or agents!`);
        }
      }
    } finally {
      await txClient.query('ROLLBACK').catch(() => {});
      txClient.release();
    }

    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 5: PURE SIMULATION
  // "Simulation modules import nothing from the UI or renderer."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 5: Pure Simulation Boundary... ");
    // The simulation is src/engine (src/simulation held one dead file and is gone). Every module in it,
    // recursively, must import nothing from the UI: no React/Vite/DOM packages and no observer code.
    const simDir = path.resolve(__dirname, '..', '..', '..', 'src', 'engine');
    const files: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name.endsWith('.ts')) files.push(p);
      }
    };
    walk(simDir);
    if (files.length < 20) throw new Error(`only ${files.length} engine modules found under ${simDir}`);

    const forbiddenImports = ['react', 'react-dom', 'vite', 'canvas', 'window', 'document'];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const forbidden of forbiddenImports) {
        if (content.includes(`from '${forbidden}'`) || content.includes(`from "${forbidden}"`)) {
          throw new Error(`Simulation module ${path.relative(simDir, file)} imports forbidden UI package '${forbidden}'!`);
        }
      }
      if (/from ['"][^'"]*\/observer\//.test(content)) {
        throw new Error(`Simulation module ${path.relative(simDir, file)} imports dashboard (observer) code!`);
      }
    }
    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 6: B.R.U.T.A.L. MATH WORKED EXAMPLES (Rulebook Draft v5.0, §5.0)
  // "A d12 roll against a Guard matches the rulebook's worked examples."
  // Calls BrutalGM's real resolution function.
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 6: B.R.U.T.A.L. v5.0 Math & Guard Examples (BrutalGM resolution)... ");
    const brutalGM = new BrutalGameMaster(pool, "");

    // 1. Worked Example: Minor Injury vs Guard
    // Attacker: Might 4, Light weapon (+1), rolls 7 -> Attacker Total = 12.
    // Defender: Guard = 9 (defense stat 7 + armor 2, no die rolled).
    // Net Margin = 12 - 9 = +3 -> Minor Injury (4 capacity lost, 2 energy shredded).
    const minorRes = brutalGM.resolveContestedAttack(
      { attackerStat: 4, weaponValue: 1, fixedRoll: 7 },
      { defenseStat: 7, armorValue: 2, useGuard: true }
    );
    if (minorRes.outcome !== 'ATTACKER_SUCCESS' || minorRes.margin !== 3 || minorRes.tier !== 'MINOR' || minorRes.capacityLost !== 4 || minorRes.energyShredded !== 2) {
      throw new Error(`Minor injury resolution mismatch: expected margin 3, tier MINOR, cap 4, energy 2. Got: ${JSON.stringify(minorRes)}`);
    }

    // 2. Worked Example: The Clash (Net Margin exactly 0)
    // Attacker: Stat 4, weapon 0, roll 6 -> Total = 10.
    // Defender Active Defense: Stat 3, armor 0, roll 7 -> Total = 10.
    const clashRes = brutalGM.resolveContestedAttack(
      { attackerStat: 4, weaponValue: 0, fixedRoll: 6 },
      { defenseStat: 3, armorValue: 0, fixedRoll: 7, useGuard: false }
    );
    if (clashRes.outcome !== 'CLASH_TIED' || clashRes.margin !== 0 || clashRes.tier !== 'NONE') {
      throw new Error(`The Clash resolution mismatch: expected outcome CLASH_TIED, margin 0. Got: ${JSON.stringify(clashRes)}`);
    }

    // 3. Worked Example: Graze (Margin = 1) -> 0 capacity lost, 1 energy shredded
    const grazeRes = brutalGM.resolveContestedAttack(
      { attackerStat: 5, weaponValue: 1, fixedRoll: 5 },
      { defenseStat: 8, armorValue: 2, useGuard: true }
    ); // Attacker 11 vs Guard 10 = margin 1
    if (grazeRes.outcome !== 'ATTACKER_SUCCESS' || grazeRes.margin !== 1 || grazeRes.tier !== 'GRAZE' || grazeRes.capacityLost !== 0 || grazeRes.energyShredded !== 1) {
      throw new Error(`Graze resolution mismatch. Got: ${JSON.stringify(grazeRes)}`);
    }

    // 4. Worked Example: Major Injury (Margin 6-9, e.g. 7) -> 8 capacity lost, 4 energy shredded (Bleed)
    const majorRes = brutalGM.resolveContestedAttack(
      { attackerStat: 6, weaponValue: 2, fixedRoll: 9 },
      { defenseStat: 8, armorValue: 2, useGuard: true }
    ); // Attacker 17 vs Guard 10 = margin 7
    if (majorRes.outcome !== 'ATTACKER_SUCCESS' || majorRes.margin !== 7 || majorRes.tier !== 'MAJOR' || majorRes.capacityLost !== 8 || majorRes.energyShredded !== 4) {
      throw new Error(`Major injury resolution mismatch. Got: ${JSON.stringify(majorRes)}`);
    }

    // 5. Worked Example: Critical Injury (Margin 10+, e.g. 11) -> 12 capacity lost, 6 energy shredded (Staggered)
    const critRes = brutalGM.resolveContestedAttack(
      { attackerStat: 6, weaponValue: 3, fixedRoll: 12 },
      { defenseStat: 8, armorValue: 2, useGuard: true }
    ); // Attacker 21 vs Guard 10 = margin 11
    if (critRes.outcome !== 'ATTACKER_SUCCESS' || critRes.margin !== 11 || critRes.tier !== 'CRITICAL' || critRes.capacityLost !== 12 || critRes.energyShredded !== 6) {
      throw new Error(`Critical injury resolution mismatch. Got: ${JSON.stringify(critRes)}`);
    }

    // 6. Worked Example: Defender Victory (Margin < 0, e.g. -2)
    const defRes = brutalGM.resolveContestedAttack(
      { attackerStat: 3, weaponValue: 1, fixedRoll: 4 },
      { defenseStat: 8, armorValue: 2, useGuard: true }
    ); // Attacker 8 vs Guard 10 = margin -2
    if (defRes.outcome !== 'DEFENDER_SUCCESS' || defRes.margin !== -2 || defRes.tier !== 'NONE' || defRes.capacityLost !== 0 || defRes.energyShredded !== 0) {
      throw new Error(`Defender victory resolution mismatch. Got: ${JSON.stringify(defRes)}`);
    }

    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  // -------------------------------------------------------------
  // TEST 7: CANON CALENDAR, 12 POWERS & DRAGON PRISONS
  // "The calendar, the 12 Powers and the prisons match Canon/04 and Canon/02."
  // -------------------------------------------------------------
  try {
    process.stdout.write("Test 7: Canon Calendar & 12 Powers (Canon/04 & Canon/02)... ");

    // 1. Calendar year constants (Canon/04 §5)
    if (DAYS_PER_YEAR !== 589) {
      throw new Error(`DAYS_PER_YEAR expected 589, got ${DAYS_PER_YEAR}`);
    }
    if (DAYS_PER_DRAGON_MONTH !== 48) {
      throw new Error(`DAYS_PER_DRAGON_MONTH expected 48, got ${DAYS_PER_DRAGON_MONTH}`);
    }
    if (SHADOWFALL_DAYS !== 13) {
      throw new Error(`SHADOWFALL_DAYS expected 13, got ${SHADOWFALL_DAYS}`);
    }

    // 2. Canonical Month Names (Canon/04 §5)
    const canonicalMonthNames = [
      "Nexar", "Massis", "Motom", "Fluxen", "Vitan", "Lexis",
      "Ration", "Ordis", "Luxen", "Omin", "Aurum", "Anum"
    ];
    for (let i = 0; i < 12; i++) {
      const month = DRAGON_MONTHS[i];
      if (!month || month.name !== canonicalMonthNames[i]) {
        throw new Error(`Month #${i + 1} name mismatch: expected ${canonicalMonthNames[i]}, got ${month?.name}`);
      }
    }

    // 3. Canonical Dragons & Sacred Groves in DB (Canon/06 §2)
    const grovesRes = await pool.query(`SELECT dragon_name, power_domain FROM sim_sacred_groves ORDER BY id ASC`);
    const expectedDragons = [
      { name: "Eldra", domain: "Ratio" },
      { name: "Vecelo", domain: "Motus" },
      { name: "Lophex", domain: "Lux" },
      { name: "Sevrath", domain: "Omen" },
      { name: "Grolak", domain: "Anumis" },
      { name: "Gavusrix", domain: "Vita" },
      { name: "Stagus", domain: "Ordo" },
      { name: "Carulkem", domain: "Nexus" },
      { name: "Virantor", domain: "Aura" },
      { name: "Ulex", domain: "Flux" },
      { name: "Vahn", domain: "Lex" },
      { name: "Tiraton", domain: "Mass" }
    ];

    for (const exp of expectedDragons) {
      const match = grovesRes.rows.find((r: any) => r.dragon_name === exp.name && r.power_domain === exp.domain);
      if (!match) {
        throw new Error(`Missing or misaligned Sacred Grove for ${exp.name} (${exp.domain})`);
      }
    }

    console.log("✅ PASSED");
  } catch (err: any) {
    console.log(`❌ FAILED: ${err.message}`);
    allPassed = false;
  }

  console.log("\n================================================================");
  if (allPassed) {
    console.log("       ALL 7 MANDATORY CANON & RULE TESTS PASSED 100%           ");
  } else {
    console.log("       SOME CANON TESTS FAILED - COMMIT BLOCKED                 ");
  }
  console.log("================================================================\n");

  await pool.end();
  if (!allPassed) process.exit(1);
}

runCanonMandateTests().catch(err => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
