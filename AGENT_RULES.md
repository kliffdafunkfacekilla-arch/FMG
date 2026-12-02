# AGENT RULES (read this first, every session)

These rules beat everything else in this repo, including `SYSTEM_OVERVIEW.md` and `.agents/skills/`. If anything conflicts with them, they win, and you report the conflict.

## What we are building (one paragraph)

A living Shatterlands world that a party can play B.R.U.T.A.L. in. The world runs on its own, one day per tick. Trouble grows out of real people and real places, and it reaches the party. The players act, B.R.U.T.A.L. resolves what they do, and the world remembers the result. **Every change must serve this loop:**

> **tick â†’ trouble (a thread) â†’ hook reaches the party â†’ players act â†’ B.R.U.T.A.L. resolves â†’ consequences written back â†’ tick**

If you can't say which step of the loop a change serves, don't build it. Add it to `PARKING_LOT.md` instead.

## The 10 rules

1. **Plan before code.** Before editing anything, reply with:
   - the loop step the change serves;
   - the files you will touch;
   - which of these rules apply;
   - what you will *not* do.
   Wait for approval.
2. **One task per session.** Keep changes small. Commit after each working step, with a message that names the loop step.
3. **Canon, rules and the map live in `world/` and are read-only.** Never restate them elsewhere; point to them. `world/` is a copy: the author edits the master copy in the Shatterlands folder, and only then is `world/` refreshed from it.
   - Lore: `world/Canon/`, starting at `00_Index_and_Precedence.md`.
   - Rules: `world/Rules/BRUTAL_Rulebook_v3.md` (it holds **Draft v5.0**; the file name is historical; Â§5.0 is the whole combat loop; the engine implements **Draft v5.0** per `RULES_TARGET_v5.0.md`). For the short version, read `world/Rules/Table_Test_Pack/players/Rules_Digest.md`.
   - Map: `world/Ostraka_full.map`, the source of the world reset.
   - If the code disagrees with them, the code is wrong.
4. **The game system is B.R.U.T.A.L., not "Concordia".** It uses a d12 plus a stat against a Guard. Don't add Concordia mechanics, 1d20 rolls or invented stats. Port existing Concordia code to B.R.U.T.A.L. only as a planned task.
5. **The world is Ostraka, in the Shatterlands.** "Aetheria" is a retired working name, so don't use it in new code or text.
6. **Code does the math; the LLM does the words.** Dice, pools, damage and clocks are deterministic code. The LLM only:
   - narrates;
   - voices NPCs;
   - parses player intent into structured actions;
   - proposes story meaning.
   It never decides a mechanical outcome.
7. **No invented entities.** Every NPC, place, item or faction the LLM names must already exist in the database (validate the ID). Reject the output if it doesn't. No generic spawns.
8. **Simulation and view stay separate.** Simulation modules are pure: state in, state out. The renderer reads; it never writes.
9. **A rule isn't real until it's a test (inside existing domain suites).** When you add or fix a rule, add a numbered sub-assertion inside the existing domain test file (`testDeltas`, `testTickReplay`, `testCitizenLedger`, `testUnifiedTagEngine`, `testVerticalSlice`, etc.)—never create new standalone `src/scripts/test*.ts` files or add new scripts to `npm test` without approval. Don't add rules to docs as prose.
10. **Remove before you add.** If a fix needs new scaffolding, first check whether something existing can be cut or simplified. Report anything you find that no loop step uses.

## Rules that must be tests (write these first)

| Rule | Test |
|---|---|
| No phantom water | Every water cell connects to ocean, a lake or a river. |
| Discrete tick movement | Agents move only during a tick, and no further than one tick's range. |
| No invented entities | Every ID in director/LLM output exists in the database. |
| Zero generic spawns | Every spawned humanoid traces to demographics, the military or the paragons. |
| Pure simulation | Simulation modules import nothing from the UI or renderer. |
| B.R.U.T.A.L. math | A d12 roll against a Guard matches the rulebook's worked examples. |
| Canon calendar and Powers | The calendar, the 12 Powers and the prisons match `Canon/04` and `Canon/02`. |
| The loop works end to end | One burg, one thread and one play session go through every loop step (`testVerticalSlice`). |
| A day replays exactly | The same world state and tick give the same day (`testTickReplay`). |
| A tick stays cheap | Each tick step stays within its query budget (`testTickReplay`). |

Run all tests before every commit. A failing test blocks the commit.

## Current focus: widen from a certified loop

**The vertical slice is done (2026-11-24).** `testVerticalSlice` runs Burg 1 (Excelsis Citadel), one thread and one play session through the whole loop, and B.R.U.T.A.L. Draft v5.0 is complete (`RULES_TARGET_v5.0.md`). The `Ostraka_full.map` datasets (`PARKING_LOT.md`, Phase B) are wired into the tick, each with its own test.

Widening is allowed again, but every change must:

1. **Name its loop step** (above). If it serves none, it goes to `PARKING_LOT.md`.
2. **Keep the loop green:** `testVerticalSlice` and every other suite pass.
3. **Keep the tick reproducible and cheap:** `testTickReplay` enforces deterministic replay and SQL query-count budgets without failing on single-tick OS jitter; wall-clock throughput and $O(N)$ expansion are verified via multi-tick warm window comparisons in `benchTick` (`node dist/scripts/benchTick.js`). Raise a query budget only with a reason in the commit message.
4. **Prove a new dataset matters:** a system that reads new data gets a test showing it changes an outcome.

**Still parked:** the items in `PARKING_LOT.md` ("Parked Items") and the parked story designs in `STORY_IDEAS.md`. Unpark one at a time, only when the user chooses it, and record the choice here as the new current focus.

## Session time policy

- The single `world_clock` row owned by the simulation worker is the only authoritative world clock (`tick` and `minute_of_day`).
- Opening a party play session pauses background macro ticks (`mode = 'session'`), holding the map steady while scenes advance `minute_of_day` (minutes, hours, or 6-second encounter rounds).
- Every time accumulated `minute_of_day` crosses `1,440`, the clock runs one macro day (firing any accumulated scheduled events for that day) before continuing. Closing the session restores `mode = 'live'`.

## Known contradictions to resolve (don't paper over them)

- ~~**Database:**~~ **Resolved 2026-11-11: PostgreSQL is the only database.** The old SQLite file, the sqlite migration scripts and `better-sqlite3` are removed.
- ~~**Dice:**~~ **Resolved 2026-11-24:** `SYSTEM_OVERVIEW.md` specifies B.R.U.T.A.L. Draft v5.0 (`d12 + stat` against a Guard, pointing to `BRUTAL_Rulebook_v3.md`), with retired names and dice removed.
- ~~**Duplication:**~~ **Resolved 2026-11-28:** the duplicate rule files (`GEMINI.md`, `OSTRAKA_SYSTEM_ROADMAP.md`, `STORY_AUDIT.md`, `player_experience_audit.md`) are deleted; this file is the only rule set.
