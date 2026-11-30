# Ostraka Simulation Engine (`simulation-engine`)

The **Ostraka Simulation Engine** is the independent backend macro- and meso-layer of the Ostraka world simulation (Shatterlands). It runs as an autonomous Node.js service backed by PostgreSQL.

---

## 1. What the Engine Does

1. **Simulates 1 Day per Tick**:
   - The master orchestrator (`src/engine/masterOrchestrator.ts`) advances time by 1 in-game day per tick across the 589-day canon year (12 months of 48 days, then the 13 days of Shadowfall). Year length, the eight seasons and Cruorbus's faces come from `src/engine/canon/calendar.ts`; every agent reads them from there.
2. **Economic & Demographics Processing**:
   - Manages 189 burgs across 58,091 pack cells (`81,265` total rows including ocean in `sim_cells`, `WORLD_SCALE = 0.25`).
   - Computes wealth, food, and unrest in `sim_burg_economy`, with Stage 2 citizen ledger conservation across `population_cohorts` and `population_demographics` organized in groups of **12** (`unit_size = 12`).
   - Tracks a 3-tiered crafting economy: raw materials (wood, ore, fiber), refined goods (lumber, steel, textiles), and regional trade inventories.
3. **Unique Paragons (`sim_paragons`)**:
   - Civic Paragons (Mayors, Town Reeves, Headmen), Security Paragons (Watch Commanders, Marshals, Wardens), and Underworld Crime Lords.
   - Paragons apply localized trait multipliers (Agrarian, Corrupt, Disciplined, Industrialist) that directly alter economic yields, unrest, and law enforcement.
4. **Underworld Cartels & Fringe Factions**:
   - Independent syndicates (The Obsidian Cartel, The Otter Mafia, The Ghostwind Raiders, The Free Sky-Barons, The Gilded Compass, and the Ivory Fleet) siphon unrest and manpower from failing burgs.
   - Cartels establish subterranean lairs (`sim_fringe_lairs`): Vice Dens, Smuggler Caches, and Black Markets.
   - Turf wars erupt when rival cartels contest the same burg, resolved by comparing cartel manpower.
   - Grind Canyon Corps and Hedge Wizards operate unsanctioned delves and illicit charm markets.
5. **Faction Utility AI**:
   - 27 sovereign factions evaluate 40+ strategic options (Declare War, Commission Wonders, Form Alliances, Trade Embargos) using dynamic utility scoring.
   - Grand strategy runs on monthly canon turns (`tick % DAYS_PER_MONTH === 0`, i.e., every 48 days) so markets can settle.
6. **3-Layer Sector & Sub-Map Generator**:
   - Synthesizes 256x256 tactical maps on demand:
     - `Layer -1`: Underworld, cellars, storm drains, smuggler flues, cartel dens.
     - `Layer 0`: Surface ground level, streets, plaza, workshops, barracks, docks.
     - `Layer +1`: Upper level, ramparts, catwalks, second-story lofts, watchtowers.
   - All NPCs rendered in sectors are authentic individuals: zero generic spawns.

---

## 2. Pipeline Execution Sequence

Every execution of `/api/observer/tick` runs this exact agentic sequence:

1. **`macro/calendar/` & `macro/weather/`**: Advances the canon calendar (589-day year, 12 months × 48, eight seasons), Cruorbus's face, temperature, precipitation, and storms.
2. **`burgOperationsAgent.ts` & `macro/burgOperations/`**: Computes production, food consumption, unrest, wealth, and citizen ledger cohorts.
3. **`paragonPlanningAgent.ts`**: Executes personality-driven trait modifiers for local burg leaders.
4. **`factionPlanningAgent.ts`**: Evaluates faction military, treasury, and geopolitical goals across the 27 factions.
5. **`cartelAgent.ts`**: Grows criminal syndicates, establishes subterranean lairs, and triggers turf wars.
6. **`wardenAgent.ts` & `cultistAgent.ts`**: Metaphysical actors fighting over the 12 Dragon Seals (`72` Wardens vs `288` Void Cultists, triggers `WORLD_ENDING_APOCALYPSE` at 0%).
7. **`macro/encounter/` & `macro/npcRoutines/`**: Roaming predators, prey herds, wayfarer caravans, and NPC schedules.
8. **`chroniclerAgent.ts` & `macro/lives/`**: Commits historical milestones to `sim_events` and advances citizen life stories.

---

## 3. Key Endpoints

- `GET /api/observer/status`: The current tick, whether a tick is running, autoplay, `lastTickError`, and `lastTickHealth` (`totalMs`, `status`, `failedAgents`, and top 3 `slowestSteps` with query counts). The dashboard polls this and refetches everything else only when the tick changes.
- `GET /api/observer/state`: Calendar, factions (treasury), the latest 100 events, and per-burg unrest for the map.
- `POST /api/observer/tick`: Triggers a 1-day simulation step (429 with a reason if a tick or autoplay is already running).
- `GET /api/observer/map`: Cell geometry, biomes and centres (~11 MB). Loaded once per page.
- `GET /api/observer/map_live`: The per-cell values ticks change (owner, flora, prey, predators), as columns in cell-id order.
- `GET /api/observer/sectors`: Every burg, the 12 prisons, the Verge with its flows, and each cell's environmental tags.
- `GET /api/regional/live/:cell_id`: Instantiates and returns the 10,000-cell ($100 \times 100$) regional meso overland mesh, elevation, vegetation, infrastructure (roads/smuggler trails/ruins), and roaming agents.
- `GET /api/regional/agents/:cell_id`: Lightweight high-frequency endpoint returning live coordinates of regional agents (predators chasing prey, merchant caravans, guards, smugglers, cultists).
- `GET /api/dm/sector_layer?cellId=...&rx=...&ry=...&z=...`: Generates and retrieves the 256x256 tactical map layer with authentic citizens, military squads of 12, underworld lairs, and paragons.

---

## 4. Observer Dashboard (Dual-LOD Live Visualization)

The Observer runs at `http://localhost:5174` (via Vite) or `http://127.0.0.1:3000/` (Express static bundle):
- **Immediate Continental 2D Map**: Renders all 58,091 pack cells (`81,265` total rows including ocean) with political borders, biomes, civil unrest, and trophic ecology layers.
- **Interactive Cell Selection**: Click on any cell across the continent (or use the sidebar Cell Inspector) to immediately highlight that cell with a pulsing beacon.
- **Picture-in-Picture Regional Simulation**: The clicked cell's 10,000-cell regional overland map floats in an interactive window on top of the world map.
- **Dual-LOD Execution**: Watch predators hunt prey, merchant caravans travel paved highways, and smugglers navigate covert trails in the focused region while global ticks advance across the 27 factions worldwide.

---

## 5. Local LLM (`Ollama` Prerequisite & Model Selection)

The engine sends zero world data off-machine: all LLM intent parsing, NPC voices, and sensory narration go through `src/engine/llm.ts` to a local Ollama server (`OLLAMA_URL`, default `http://127.0.0.1:11434`).

- **Strict fail-loudly requirement:** **Ollama must be running (`ollama serve`) with the configured model pulled; party sessions (`runOllamaPartySession.js`, `BrutalGameMaster.executeTurn({ strictLlm: true })`) and strict party endpoints fail loudly without it (no silent procedural fallback).**
- **Offline / test mode:** Deterministic test suites set `STORY_LLM=off` inside rolled-back transactions (`testIsolation.ts`) so tests never depend on a live LLM or mutate world state.
- **Model benchmark (`runOllamaPartySession.js`, 2 rounds / 8 turns at Excelsis Citadel, CPU inference, 2026-11-24):**

| Model | Outcome | Avg Turn Time | Format / JSON Errors | Rule 7 Grounding | Decision |
|---|---|---|---|---|---|
| `llama3.2:latest` (2.0 GB) | Failed Run 1 & Run 2 on Turn 1 | — | Failed strict `Dialogue:` / `Action:` output compliance immediately (4.5s–7.1s fail-fast) | N/A | Rejected |
| `gemma2:9b` (5.4 GB) | **Passed 8/8 turns cleanly** | **40.2s / turn** (321.3s total across ~3 LLM calls/turn) | **0** format/JSON errors | **0** invented entities; faithful B.R.U.T.A.L. scene continuity | **Selected in `.env`** |

Pull `gemma2:9b` once with `ollama pull gemma2:9b`, start `ollama serve`, and set `OLLAMA_MODEL=gemma2:9b` in `simulation-engine/.env`.

---

## 6. Development & Build Scripts

```bash
# Compile TypeScript server
npm run build:server

# Build Observer dashboard web client
npm run build:observer

# Start the simulation server (port 3000, loopback)
npm run start

# Launch the Observer Vite dev server with proxy (port 5174)
npm run observer

# Hard reset simulation tables from read-only world/Ostraka_full.map (server must be running)
curl -X POST http://127.0.0.1:3000/api/observer/reset
```

The server listens on `127.0.0.1:3000` only. Set `HOST=0.0.0.0` to expose it to your network; the observer routes (including `reset`) have no authentication.

---

## 7. Testing

```bash
npm test
```

This rebuilds `dist/` from scratch and runs all 62 suites in `run-tests.cjs` against the isolated `fmg_test` database (`TEST_DATABASE_URL`, never mutating the live `postgres` world). PostgreSQL must be running. The repo's pre-commit hook (`.githooks/pre-commit`, enabled with `git config core.hooksPath .githooks`) runs the same command for any commit touching `simulation-engine/`, and a failing test blocks the commit (AGENT_RULES rule 9).

| Suite | Checks |
|---|---|
| `testCalendar` | Calendar matches Canon/04; no old season/moon names, 541-day years or 44-day months anywhere in `src/` |
| `testCanonMandates` | The seven canon and rule mandates |
| `testTagMatrixFull` | Fire, water, collapse and lockpicking tag interactions |
| `testBrutalGMVisual` | The GM's tactical context |
| `testChaosFlows` | Prison table, flow courses, dragon/Power pairings, live flow rows; no retired dragon names in `src/` |
| `testThreadActors` | Threads only name actors that exist (rule 7) |
| `testThreadReactions` | Tag collisions open threads |
| `testThreadClocks` | Thread clocks escalate and resolve, changing the world |
| `testQuestChainResolution` | A party resolving a thread changes the world |
| `testSystemicOutcomes` | Killing, freeing or smuggling a thread's actor each play out differently |
| `testTacticalInteractions` | Fire, collapse and custody interactions open an emergent thread with a real actor |
| `testStoryPipeline` | Narrative seeds, world-event threads, managed arcs, the procedural director, the Bleed rule |

The thread suites write while they run, but inside one transaction that is rolled back (`src/scripts/testIsolation.ts`) with LLM calls switched off (`STORY_LLM=off`), so they never change the live world or invoke local Ollama. `testFullLoopIntegration` is different: it drives the running server over HTTP and really ticks the world, so it only runs with `--live` and is not part of `npm test`.

Add a suite by adding its script name to `SUITES` in `run-tests.cjs`.

## 8. Data repairs

One-off scripts for live data written before a fix. Each previews by default and writes in one transaction with `--apply`:

```bash
node dist/scripts/repairChaosFlowIdentity.js     # flow names, dragons and endpoints
node dist/scripts/repairStaleCanonData.js        # stale chaos-ley zones, retired names, calendar row
node dist/scripts/repairDuplicateBurgNames.js    # burgs sharing a name (older expansion naming)
node dist/scripts/repairStoryTestPollution.js    # maps, threads and events written by un-isolated test runs
```
