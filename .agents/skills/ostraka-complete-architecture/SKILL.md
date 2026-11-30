---
name: ostraka-complete-architecture
description: Master architectural roadmap, file-by-file dependency graph, database schema reference, and operational rules governing Pillars 1, 3, and 4 (Simulation Engine, B.R.U.T.A.L. GM Mechanics, and AI Story/Narration Director). Use on EVERY task involving simulation logic, rule arbitration, data flows, or event narrations.
---

# OSTRAKA COMPLETE ARCHITECTURE & MASTER SYSTEM ROADMAP

This skill serves as the permanent architectural roadmap and file-by-file connection map across all subsystems of the Ostraka Simulation Engine, B.R.U.T.A.L. GM Rules Engine, and AI Story Generator.

Refer to the master documents: [AGENT_RULES.md](../../../AGENT_RULES.md), [SYSTEM_OVERVIEW.md](../../../SYSTEM_OVERVIEW.md) and [LIVING_WORLD_ROADMAP.md](../../../LIVING_WORLD_ROADMAP.md)

---

## 1. THE 4 PILLARS & ARCHITECTURAL BOUNDARIES

1. **Pillar 1: The Simulation Engine (`simulation-engine/`)**:
   - Master Tick: **1 Tick = 1 In-Game Day** executed sequentially by `masterOrchestrator.ts` (and mirrored cleanly in `src/engine/macro/inMemoryDay/`).
   - Single Centralized Source of Truth: PostgreSQL (`DATABASE_URL`, with 19 advisory-locked migrations in `src/db/migrations/0001..0019_perf_indexes.sql`).
   - 189 Burg Economies (`sim_burg_economy`), Living Demographics (`population_demographics` + `population_cohorts` Stage 2 ledger, `WORLD_SCALE = 0.25`, `unit_size = 12`).
   - 10 Criminal Syndicates & Outlaw Cartels, Subterranean Vice Dens (`sim_fringe_lairs`).
   - 12 Primordial Chaos Flows (`sim_chaos_flows`) and 12 Self-Sustaining Dragon Prisons (`sim_sacred_groves`).
   - 72 Grey Wardens (including Eyeless Crypt Elders in the under-spire tomb) and 288 Void Cultists.

2. **Pillar 2: The Player Interface (Observer Dashboard, `simulation-engine/src/observer/`)**: the standalone `player-client/` is parked (see PARKING_LOT.md).
   - Port 5174 (`http://127.0.0.1:5174`, proxied to Express on `http://127.0.0.1:3000`). Pure read-only visual projection. Never hallucinate fake map data unbacked by simulation ground-truth.

3. **Pillar 3: Independent B.R.U.T.A.L. GM Rules Engine (`simulation-engine/src/engine/rpg/`)**:
   - Deterministic mechanical engine (Draft v5.0): `BrutalGM.ts`, `customRulesEngine.ts`, `combatResolutionEngine.ts`, `injuryEngine.ts`, `foeStack.ts`, `socialCombat.ts`, `TagMatrixEngine.ts`, `combatEngine.ts`.
   - 12 Attributes: Might, Endurance, Finesse, Reflex, Vitality, Fortitude, Knowledge, Logic, Awareness, Intuition, Charm, Willpower.
   - 4 Derived Pools: Health, Composure, Stamina, Focus.
   - Opposed `1d12` resolution: `Attacker (1d12 + Stat + Weapon) vs Guard (Stat + Armor) or 1/round Active Defense (1d12 + Stat + Armor)`.
   - Universal Tag Matrix: Physical Triad (Type, Material, Affordances), Citizen Persona/Status Tags, 23 declarative `TAG_REACTION_RULES` collision cascades.
   - Zero LLM Hallucinations: All numbers, damages, DC checks, and item degradations are pure TypeScript functions.

4. **Pillar 4: AI Story Generator & Event Narration (`simulation-engine/src/api/directorRouter.ts`, `directorBridge.ts`)**:
   - Local Ollama translation (`src/engine/llm.ts`, default `gemma2:9b` via `OLLAMA_MODEL`): Reads mechanical GM outputs and renders immersive sensory prose without sending data off-machine.
   - Free-Speech Intent Parser (`gm/intent.ts`): Translates natural language player intent into structured B.R.U.T.A.L. actions grounded in live scene IDs.
   - Emergent Narrative Weaving: Dynamically connects any two entities in the database through simulation history (`sim_threads`).
   - Chronicler: Logs historical milestones to `sim_events` (CRITICAL, MAJOR, MINOR, BACKGROUND).

---

## 2. THE 3-TIER NESTED FRACTAL HIERARCHY

```
                                      [UPPER LOCAL: Z = +1]
                                      (Ramparts, Parapets, 2nd-Story Lofts, Canopies)
                                             │
[GLOBAL: Macro] ──────► [REGIONAL: Meso] ────► [LOCAL: Surface Z = 0]
 (Continental Realm)     (10,000 Cells)        (Player's Tactical Grid: Objects, NPCs, Props)
                                             │
                                      [LOWER LOCAL: Z = -1]
                                      (Subterranean Cellars, Sewers, Crypts, Vice Dens)
```

1. **Global Layer (Macro LOD)**: 58,091 land/pack cells (`81,265` total rows including ocean in `sim_cells` from read-only `world/Ostraka_full.map`), 189 burgs, 27 factions. Simulated continually worldwide in background.
2. **Regional Layer (Meso LOD)**: Overland map of **exactly 10,000 regional cells** ($100 \times 100$ grid: `rx: 0..99, ry: 0..99`, centered at `rx: 50, ry: 50`).
   - **FOCUSED LOD SIMULATION RULE**: Individual agent movements, tactical squad paths, and fine-grained meso updates are **ONLY simulated when the regional map contains the player's location (or an explicitly focused cell)**.
3. **Local Layer (Micro LOD - Tactical Battle Map)**: 256x256 tactical tile grid at the player's regional cell `(rx, ry)`.
4. **Vertical 3-Layer Sandwich**:
   - Upper Local ($Z = +1$): Ramparts, second-story lofts, watchtowers, tree canopies.
   - Surface Local ($Z = 0$): Ground streets, workshops, plazas, docks, clearings.
   - Lower Local ($Z = -1$): Subterranean cellars, sewers, cartel vice dens, crypts.
   - Transitions via interactive stairs, ladders, hatches (`GET /api/dm/sector_layer`).
5. **Border Crossing**:
   - Edge of Local cell $\to$ Adjacent Regional cell `(rx ± 1, ry ± 1)`.
   - Edge of 100x100 Regional map (`rx = 0` or `99`, `ry = 0` or `99`) $\to$ Adjacent Global Cell.

---

## 3. MASTER ORCHESTRATOR 11-STEP TICK FLOW

Every master tick (`executeMasterTick()` in `masterOrchestrator.ts`) wraps an atomic database transaction:
1. `macro/calendar/`: Increments tick, computes the 589-day canon calendar from `canon/calendar.ts` (12 months of 48 days + 13-day Shadowfall).
2. `macro/weather/` & `macro/ecology/`: Updates planetary temperature, storms, flora, prey, predator, and blight balances.
3. `macro/chaosFlow/`: Updates 12 meandering Chaos Leys, tidal surge cycles, and leyway crossing points.
4. `burgOperationsAgent.ts` (`macro/burgOperations/`): 12:1 worker ratio harvesting raw materials, refining goods, consuming food, and updating unrest & citizen ledger cohorts.
5. `paragonPlanningAgent.ts`: Unique civic, military, and underworld paragons executing trait-based decisions.
6. `factionPlanningAgent.ts` (`macro/factions/`): 27 nations evaluating geopolitical utility AI on monthly bureaucratic turns (`tick % DAYS_PER_MONTH === 0`).
7. `burgExpansionAgent.ts` & `macro/regionalPlots/`: Prosperous burgs founding agricultural/mining outposts and plotting regional buildings.
8. `wardenAgent.ts`: 72 Grey Wardens patrolling flow corridors, charging ancient path wards, and flow-seers hunting cults.
9. `cultistAgent.ts`: 288 Shlaar cultists infiltrating burgs and besieging dragon seals. Triggers `WORLD_ENDING_APOCALYPSE` if seal reaches 0%.
10. `mandateAgent.ts`: Chain zealots hunting sparkborn and draining arcana to reinforce containment.
11. `cartelAgent.ts`: 10 criminal syndicates establishing vice dens, drug networks, and Ghostwind phantom airship strikes.
12. `macro/grindCanyon/`: Opens and closes dynamic eldritch wilderness chasms with dragonstone digs.
13. `macro/encounter/` & `macro/npcRoutines/`: Tactical roaming encounters and diurnal schedules for active NPCs.
14. `backgroundDirector.ts` & `macro/autonomousDrama/`: Simulates unobserved sector tag collisions, autonomous drama, and story thread clocks.
15. `chroniclerAgent.ts` & `macro/lives/`: Records world events to `sim_events` and advances citizen life stories (`population_demographics`).
16. `macro/reaper/`: Strips depopulated burgs into ruins, purging empty infrastructure and stockpiles.

---

## 4. UNIVERSAL TAG MATRIX COLLISION ARCHITECTURE

All entities and events interact deterministically via three tag layers:
1. **Physical Entity Triad**:
   - `type:*`: `container`, `portal`, `furniture`, `workstation`, `mechanism`, `structure`, `hazard`, `waterway`, `weapon`, `armor`.
   - `material:*`: `stone`, `iron`, `steel`, `osmium`, `wood_oak`, `wood_pine`, `obsidian`, `dragonstone`, `leather`, `cloth`, `glass`, `flesh`, `water`, `oil`.
   - Affordances/States: `climbable`, `openable`, `lockable`, `locked`, `flammable`, `fragile`, `conductive`, `buoyant`, `sharp`, `blunt`, `piercing`, `corrosive`, `illuminating`, `toxic`, `burning`, `wet`, `frozen`, `corroded`, `void_tainted`, `hallowed`.
2. **Citizen Persona & Status Tags**:
   - Temper: `STOIC`, `GREEDY`, `FANATICAL`, `DESPERATE`, `SCHOLARLY`, `BITTER`, `VENGEFUL`, `COMPASSIONATE`, `DISCIPLINED`, `REBELLIOUS`.
   - Instinct: `WARY`, `CURIOUS`, `AGGRESSIVE`, `FEARFUL`, `DEVOUT`, `STEALTHY`.
   - Dynamic Conditions: `starving`, `exhausted`, `injured`, `panicked`, `drunk`, `corrupted_by_void`, `mourning`, `celebrating`, `sheltered`, `alert`, `imprisoned`, `fugitive`.
3. **Simulated Event Collision Cascades**:
   - World and regional events emit tags (`#MartialLawCurfew`, `#FamineCrisis`, `#FullBloodStorm`, `#CultistWhisper`, `#DragonSurge`).
   - `narrativeReactionEngine.ts` collides event tags with citizen tags deterministically to trigger emergent behavioral cascades (rioting, hiding, praying, price-gouging, reporting heresy) without LLM lag or hallucinations.

---

## 5. REPOSITORY CODE MAP & CORE DEPENDENCIES

| Directory / File | Core Responsibility | Key Exports & Functions |
|---|---|---|
| `src/server.ts` | Express entrypoint (`127.0.0.1:3000`) | Registers all API routers, runs advisory-locked migrations, CORS, JSON error handling |
| `src/api/dmRouter.ts` | Player action & sector API | `/sector_load`, `/sector_layer`, `/action_stream`, `/party_session/*`, `/trade/*`, `/save`, `/load` |
| `src/api/observerRouter.ts` | Live telemetry & simulation API | `/status`, `/state`, `/map`, `/map_live`, `/sectors`, `/chaos_flows`, `/tick`, `/autoplay`, `/reset` |
| `src/api/directorRouter.ts` | AI Story Director API | `/context_payload`, `/generate_arc`, `/manifest_beat`, `/inject_pass` |
| `src/engine/masterOrchestrator.ts` | Master simulation tick runner | `executeMasterTick()` |
| `src/engine/rpg/BrutalGM.ts` | Independent mechanical GM | `executeTurn()`, `loadSector()`, `resolveContestedAttack()`, `applyFoeResolveLoss()` |
| `src/engine/customRulesEngine.ts` | B.R.U.T.A.L. v5.0 pools & senses | `calculateDerivedPools()`, `calculateDerivedSenses()`, `calculateDoublingFee()` |
| `src/engine/combatResolutionEngine.ts` | Opposed `1d12` & Clash math | `resolveContestedAttack()`, `resolveClashTie()`, `rollD12()` |
| `src/engine/rpg/TagMatrixEngine.ts` | 23-rule physical tag cascades | `resolveInteraction()`, `evaluateSectorReactions()` |
| `src/engine/rpg/narrativeReactionEngine.ts` | Event collision engine | `processDataCollisions()`, `evaluateSectorReactions()` |
| `src/engine/maps/SectorMapGenerator.ts` | Micro LOD tilemaps | `generateBurgSectorLayers()` |
| `src/engine/agents/citizenPersonaHelper.ts` | Agent persona backfill | `backfillBlankPersonas()` |
| `src/engine/agents/agentMovementHelper.ts` | Spatial cache & navigation | `initSpatialCache()`, `stepTowardCell()`, `findNearestCell()` |
| `src/db/pool.ts` | PostgreSQL connection pool | `pool.query()` |

---

## 6. CRITICAL BUG CHECKLIST & AUDIT REMINDERS

When inspecting or extending simulation and GM code, always verify:
1. **Never drop player tables during world reset**: `resetWorld.ts` must truncate simulation tables only; never wipe `sim_player_character`, `sim_game_saves`, or `sim_character_memorials`.
2. **Never execute DDL (`ALTER TABLE`) inside daily tick loops**: Table enhancements belong in migration scripts, not inside per-tick agent loops (e.g., `cartelAgent.ts`).
3. **Always match column names exactly**:
   - `sim_outlaw_factions`: `origin_cell_id` (not `origin_burg_id`).
   - `population_demographics`: `settlement_id` for burgs, `home_cell_id` for cells.
4. **Spatial Locality for Recruitments**: When an event or ancient ward awakens a citizen, scope the query to nearby burgs rather than querying worldwide with `RANDOM() LIMIT 1`.
5. **Bidirectional Collision Handling**: When agents move via `stepTowardCell()`, handle collisions on both sides (Wardens and Cultists alike).

