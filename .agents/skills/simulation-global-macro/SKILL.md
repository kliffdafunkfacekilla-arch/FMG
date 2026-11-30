---
name: simulation-global-macro
description: >-
  Governs the Global Continental (Macro LOD) simulation layer across Ostraka's 58,091 pack cells (81,265 total in sim_cells).
  Use when developing, debugging, or running the world calendar, sovereign geopolitics, burg macro-economies,
  the 12 Dragon Prisons, Chaos Leys, continental weather, or trophic ecology.
---

# Global Layer (Macro Continental LOD) Simulation Skill

This skill governs the top tier of Ostraka's fractal hierarchy: the realm-wide macro simulation executing in the background.

## 1. Architectural Scope & Responsibilities
- **Geographic Scale**: 58,091 pack cells / 81,265 total cells (`sim_cells`, sourced from read-only `world/Ostraka_full.map`).
- **Tick Scale**: 1 Master Tick = 1 In-Game Day (`masterOrchestrator.ts`).
- **Calendar & Cosmology**:
  - **589-Day Year** (Canon/04): 12 months of 48 days (`DAYS_PER_MONTH = 48`, 576 days), then the 13 days of Shadowfall (days 577–589, intercalary eclipse). Source of truth: `simulation-engine/src/engine/canon/calendar.ts`.
  - **8 Seasons** (96 or 48 days): Shadowburn, Dryspell, Frostin, Greenspan, Dimburn, Cropfade, Dimfreeze, Thawrise.
  - **Cruorbus**: each season shows one face (The Leering, The Open Eye, The Receding, The Halo); Open Eye seasons add the Nightmare and Mercy Alignments.
- **Macro Economies (189 Burgs, `WORLD_SCALE = 0.25`)**:
  - 3-tier production: Raw resources -> Refined goods -> Complex trade inventories.
  - Population tracking: Cohorts + notable citizen ledger in groups of 12 (`unit_size = 12`). Pre-industrial birth rate (~3.5% annually, divided by `DAYS_PER_YEAR` for the daily rate). Child maturation at 15 in-game years (`isYearEnd(tick)` from `canon/calendar.ts`).
  - Military food upkeep & logistics.
- **Geopolitics & Sovereign Diplomacy**:
  - 27 sovereign nations (`sim_factions`) running Utility AI evaluations.
  - Bureaucratic turns evaluate monthly (`tick % DAYS_PER_MONTH === 0`, i.e., every 48 days) to prevent decision spam.
  - Military campaign maneuvers resolve weekly (`tick % 7 === 0`).
- **Cosmic Entities**:
  - 12 self-sustaining Dragon Prisons powered by 12 flowing Chaos Leys.
  - 72 Grey Wardens patrolling flows and cleansing blight.
  - 288 Shlaar Void Cultists whispering to the Sparkborn.
  - 714 active Paragons (Civic Leaders, Security Marshals, Syndicate Bosses).

## 2. Key Codebase Anchors
- Master Pipeline: `simulation-engine/src/engine/masterOrchestrator.ts` (and in-memory mirror `src/engine/macro/inMemoryDay/`)
- Calendar & Weather: `simulation-engine/src/engine/macro/calendar/`, `simulation-engine/src/engine/macro/weather/`
- Burg Economy & Demographics: `simulation-engine/src/engine/agents/burgOperationsAgent.ts`, `burgExpansionAgent.ts`, `entities/citizens.ts`, `entities/population.ts`
- Faction Geopolitics: `simulation-engine/src/engine/agents/factionPlanningAgent.ts`, `simulation-engine/src/engine/macro/factions/`
- Cosmic & Wardens: `simulation-engine/src/engine/agents/wardenAgent.ts`, `cultistAgent.ts`, `chaosFlowAgent.ts`
- Database Truth: `sim_cells`, `sim_burg_economy`, `sim_calendar`, `population_demographics`, `population_cohorts`, `sim_factions`

## 3. Mandatory Invariants
1. **Performance Target**: Full-map warm macro tick must complete `< 1500 ms` (verified by `testTickReplay` & `benchTick.js`). Never run fine-grained A* pathfinding or individual tactical agent routines across unfocused cells at the global layer.
2. **Zero Generic Spawns**: All casualties, recruits, and leaders must trace to authentic citizens or Paragons in PostgreSQL.
3. **Purity of Simulation**: Macro modules must be pure calculation functions—never touch UI, canvas, or WebGL.
4. **Time Scale Integrity**: Never treat days as years. Aging, crop yields, and treaties must adhere to the 589-day canon calendar; import its constants from `canon/calendar.ts`, never hard-code them.

## 4. Verification Workflow
When making changes to the Macro Layer:
1. Run `npm --prefix simulation-engine test` (executes 62 isolated suites against `fmg_test`) and benchmark warm tick speed:
   `node simulation-engine/dist/scripts/benchTick.js 3`
2. Check tick duration and demographics:
   - Warm macro ticks `< 1500 ms` with zero `pg@9` client overlap warnings.
   - Citizen cohort/group/record conservation holds with zero drift burgs (`testCitizenLedger`, `testCohorts`).
3. Update `SYSTEM_OVERVIEW.md` if any constants or state schemas change.

