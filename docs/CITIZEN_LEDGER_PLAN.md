# One ledger: citizens are the people (plan, 2026-11-29)

Decided with the user on 2026-11-29: **the citizen records become the one true count of people.** A town's people
are its citizens; trades, soldiers, births and deaths all come from the individuals. This plan stages the change so
the world keeps running and the tests stay green at every step.

## Where things stand

The sim keeps three counts of the same people, and they drift apart (the dashboard's "ledgers differ by 30%"):

| Ledger | Table / field | Used by | Day 1 of a world (quarter scale) |
|---|---|---|---|
| Town headcount | `sim_burg_economy.pop_null`, `pop_attuned` | 59 files: food, births, deaths, armies, trade, map, stories | 818,655 people |
| Trade groups | `population_cohorts` (species × trade × age × spark × null × allegiance → count) | 23 files: jobs, output, labour, retraining, recruits, soldiers, aging | about 1.02 million |
| Citizen records | `population_demographics` (one row = one worker of 12 people, with name, species, trade, temper, instinct, motive, traits, ties) | 40 files: lives, stories, regional map, player play | 85,262 records (one per worker) |

- **How it came to be:** the code was built with the trade groups as the truth and the records as a level-of-detail layer of "notables" promoted from the groups (`lod/promote.ts`). The test world still folds ordinary citizens back into the groups (`buildTestWorld.ts`). The live world is created with one record per worker (`prerenderWorldPopulation.ts`), so the records are already nearly complete there.
- **Where the gap comes from:**
  - The groups count children and elders the headcount does not.
  - Births and deaths move the headcount through a growth pool, but the groups only in steps of 12.
  - Soldiers leave the headcount and the groups, but not the records.

## The target

- **A citizen record is a worker:** 12 people, one personality. Its town is `settlement_id`. Its life stage, species, spark and trade are its own.
- **`allegiance_status`** says where it stands: CIVILIAN, SOLDIER (with a regiment), ON_CARAVAN, CULTIST, DECEASED, DEPARTED and so on.
- **A town's people are 12 × its living civilian citizens** (plus the people in its growth pool not yet a full worker). `pop_null` and `pop_attuned` become a cache, written from the citizens at the end of each day, so the 59 readers keep working unchanged.
- **Trade groups become a view** over the citizens (`population_cohorts` → a SQL view with the same columns). The 23 readers keep working, and nothing writes groups any more.
- **Births:** a town's growth pool fills with births. Every 12 people become a new citizen, born in that town to a family there (parents from its citizens), taking the trade the town needs (`labour.ts`).
- **Deaths and departures** pick specific citizens: the old and the sick first for natural deaths, the poor and hungry for famine, the desperate and bitter for leaving.
- **Soldiers are citizens:** a garrison or company is 8 named citizens (SOLDIER, `unit_id`); battle deaths mark them DECEASED. When a regiment stands down, each citizen chooses by its own temper and instinct where to go: home, a new town, abroad, a cult or fringe group, the bandits.
- **Retraining, recruits and outposts** move or relabel specific citizens.

## Stages

Each stage ends with every suite green, a 120-day trial on a copy compared against the stage before, and a commit.

1. **Complete the records.**
   - Every world, including the test world, keeps one record per worker; drop the folding in `buildTestWorld.ts`.
   - Add the indexes the town step will lean on: `(settlement_id, allegiance_status)` and `(settlement_id, profession)`.
   - Add a reconciliation report: headcount, groups and records per town. Tolerance: within one worker.
2. **Records follow every change the groups make.** Each group write gets a matching record write, so the two agree day by day. The reconciliation report shows they stay together.
   - births → new citizens;
   - deaths and departures → chosen citizens marked;
   - retraining → trades changed;
   - transfers and recruits → `settlement_id` changed;
   - yearly aging → life stages moved.
3. **Flip the truth.**
   - `population_cohorts` becomes a view over the records.
   - The group writers are removed (`adjustCohortsBatch`, `retireFromCohortsBatch`, `retrainCohortsBatch`, `transferCohortsBetweenBurgs`, `ageCohortsYearly`).
   - `pop_null` and `pop_attuned` are written from the records at the end of each day.
   - The in-memory day (`macro/inMemoryDay/`) works on records too, for story previews.
4. **Soldiers as citizens.**
   - Garrisons and companies are drawn as 8 specific citizens.
   - Regiment strength is the count of their living soldiers, and losses pick casualties among them.
   - Stand-downs and desertion: each soldier decides by temper and instinct. A fixed split stays only as the fallback for records without traits.
5. **Clean up.**
   - Remove the ledger-difference alarm, or turn it into a check that must always read 0.
   - The "lives" step loads only the citizens something happens to that day, not all of them. It takes about 1 s a day at quarter scale.
   - Update the design doc.

## Risks and how to meet them

- **Speed:** the town step would touch citizens, not a few group rows.
  - The day's changes are planned per town in memory and written in batches (set-based SQL by id lists).
  - At quarter scale there are about 85,000 records; the pre-commit speed budget (1,500 ms a warm day) must still hold.
- **The in-memory day** (story previews) mirrors the database path. Each stage changes both, and `testInMemoryDay` / `testTickReplay` keep them equal.
- **Children:** a record is a worker of 12. Children are their own records (CHILD), and a town's headcount counts them as the groups do now.
- **Golden day and tests:** expect re-recording at stages 2 and 3, and new suites for reconciliation and for soldiers as citizens.
