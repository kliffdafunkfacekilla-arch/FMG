# Ostraka Simulation Engine — Architecture & Agent Rules

## 1. Single Source of Truth (Non-Negotiable)
- **Citizen Headcount:** `population_demographics` is the ONLY source of truth (`unit_size = 12` for civic worker groups, `1` for notables). Use `RESIDENT_STATUSES` and selectors from `src/engine/entities/populationView.ts`.
- **No Incremental Cohort/Burg Math:** NEVER write incremental mutations to `population_cohorts` or manually increment/decrement `sim_burg_economy.pop_null` / `pop_attuned`. Those are derived end-of-tick projections (`rebuildCohortsFromDemographics` and `syncBurgHeadcountsFromDemographics`).
- **Unified Citizen LOD:** NEVER create `entities` bridge rows with `source_table = 'population_demographics'`. Level-of-Detail focus is controlled strictly by `sim_lod` (`'BACKGROUND' | 'ACTIVE'`) and `entity_meta` directly on `population_demographics`.

## 2. One Mutation Pipeline (`reduce` + `DirtyTracker` + `flushDirtyState`)
- **Pure Reducer First:** Every state mutation—macro, meso, or micro/GM—must be expressed as a Zod-validated `Delta` object in `src/engine/deltas/validate.ts` and applied in ONE place: `src/engine/core/reduce.ts`.
- **No Dual SQL/Memory Implementations:** NEVER add new hand-written SQL mutation branches to `src/engine/deltas/apply.ts` or duplicate logic in `applyMemory.ts`.
- **Spatial Slice Turns;** Interactive and `BrutalGM` turns must run through `loadSpatialSlice() -> reduce() -> flushDirtyState()` (`src/engine/core/dbSync.ts`).

## 3. Standardized Simulation Rules (`SimRule`)
- **Pure Rule Functions:** Every macro or meso simulation step must conform to `SimRule = (state: WorldState, rng: SeededRng) => Delta[]` in `src/engine/core/rules.ts`.
- **Wire Into Master Tick:** Register new rules in `executeMasterTick()` so downstream systems see updated state immediately.
- **Ziro Side Effects in Rules:** Simulation rules must NEVER execute SQL queries, call `Math.random()`, or read `Date.now()`. Always use the injected `SeededRng` and `WorldState`.

## 4. Compile-Time Canon & Typed Tag Guardrails
- **Canon Species Only:** All species references must use `CanonSpecies` from `src/engine/canon/types.ts`. Humans do not exist in Ostraka.
- **Typed Tag Namespaces:** Every tag must conform to typed namespaces (`BurgTag`, `AgentTag`, `CellTag`) in `src/engine/canon/types.ts` and be registered in `src/engine/tags/tagRegistry.ts`.

## 5. Native Test Suite Rules (`node --test`)
- **No `src/scripts/test*.ts`:** NEVER add new test files to `src/scripts/` or reference `run-tests.cjs`. Keep `src/scripts/` strictly for operational CLI tools.
- **Unit Tests (`tests/unit/*.test.ts`):** Test pure rules and `reduce()` in memory using `TestWorld` in `tests/helpers/worldBuilder.ts` with zero database overhead.
- **Integration Tests (`tests/integration/*.test.ts`):** Wrap database tests in transactional `BEGIN`/`ROLLBACK` isolation (`tests/helpers/dbHarness.ts`) and assert `assertWorldInvariants()` (`tests/helpers/invariants.ts`).
- **Verification Gate:** Before completing any task, run `cd simulation-engine && npm run build:server && npm run build:observer && npm test`.
