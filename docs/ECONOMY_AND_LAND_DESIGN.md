# Economy and Land Design (draft for review)

**Status:** a draft. Steps 1 (workers, homes, beggars), 2 (buildings placed in rings on the regional map), 3 (the open sea; hand gathering versus buildings), 4 (building projects, civic buildings, tiers from buildings) and 5 (soldiers, staffed civic buildings, markets) are built; §9 says what else exists.
**Source:** the author's own description, given in conversation on 2026-11-28.
**How to read it:** anything marked *(proposed)* is a filler number or rule from the engine side, to be confirmed or replaced. Everything else is the author's design restated.

---

## 1. The idea in one paragraph

The whole economy is built from **workers**. Every 12 people in a town are one worker, a single person the sim tracks. A worker needs a home and does one job:
- gathering from the land,
- keeping the town up,
- making goods,
- soldiering, trading, preaching or entertaining.

Every job has its buildings. Buildings are raised over time from three kinds of material.

A town grows outward across its region in rings: a city in the middle, then farms and work sites, then outposts, villages and hamlets. How big a town is, and what it has built, later sets how advanced its faction is. That in turn decides what items and units the faction can make (§10).

---

## 2. Scale

| Level | What it is | Size on an Earth-sized globe |
|---|---|---|
| **Global map** | The whole planet, pole to pole | about 510 million km² |
| **Global cell** | One cell of the global map, and one **region** | about 8,800 km² on average, roughly 94 km across |
| **Regional map** | A global cell opened up as a 100 × 100 grid | 10,000 regional cells |
| **Regional cell** | The micro map, the player's view. It holds one farm, one town or one district of a city | about 0.9 km², roughly 940 m across (about 217 acres) |

**Distances inside a region** *(for reference)*
- The centre to the edge is about 47 km.
- About 5 km is an hour's walk.
- About 10–15 km is a day's round trip to market.

**The map counts as the whole globe.** `world/Ostraka_full.map` was generated at Azgaar "map size 81.5%" (73° N to 73° S), but by decision (§11.7) it is treated as spanning pole to pole. The engine never reads latitude, so no sim change is needed.

---

## 3. Workers

### 3.1 The unit
- **12 people = 1 worker.** The worker is an NPC.
- **The unit is fixed at 12 everywhere**, from a hamlet to the largest city.
- *World size (2026-11-29):* the world is sparse, peopled at a quarter of the map's populations (`engine/canon/scale.ts`, `WORLD_SCALE`): about 820,000 people, so about 68,000 workers; the largest city about 19,000. Every rule that counts heads in absolute numbers is scaled with it (subsistence, the people per army order, the workers before a church, school or theatre, knowledge's growth milestones, the size to found outposts, famine and plenty thresholds), so the mix of villages, towns and cities stays the same. Wide wild country between towns is the norm, which is why airships matter.

### 3.2 Jobs
A worker does one job at a time.

| Job | What the worker does | Buildings that go with it |
|---|---|---|
| **Gatherer: harvester** | Gathers plants from a regional cell | none (by hand), or a farm, orchard or lumber camp |
| **Gatherer: hunter** | Takes prey or predators from a regional cell | none (by hand), or a ranch or herd farm |
| **Gatherer: wood, stone, ore** | Cuts, quarries or mines | none (roughing it), or a lumber camp, quarry or mine |
| **Maintenance** | Keeps the town's buildings and condition up | (town upkeep) |
| **Producer** | Turns resources into goods | workshops, forges, mills *(proposed list)* |
| **Soldier** | Trains, then serves | barracks *(proposed)* |
| **Merchant** | Trades between towns | market, warehouse *(proposed)* |
| **Priest** | Serves the faith | church |
| **Entertainer** | Serves the town's spirits | theatre |

Every job is useful, and each one draws on the same pool of workers. A town that trains soldiers has fewer gatherers to feed itself.

### 3.3 Homes and beggars
- **Every worker needs a home**: a hut, a shack or better.
- **A farm counts as a home** for the workers who run it.
- **If a town has too few homes, the workers left over become beggars.**
  - *(proposed)* A beggar does no job, eats from charity or the granary, and adds a little crime and unrest.
  - *(proposed)* A beggar takes the first job and home that open up.

### 3.4 Workers go where they are needed (built 2026-11-29)
In `burgOperations/labour.ts`. A town that finds it needs food fills those jobs, as a real town would.
- **Farms always have a crew.** Every level of FARM keeps at least 2 workers of the town's farm trades (under the sea, every sea farm keeps 2 fishers). When one dies or leaves, the farm still runs, and the empty place is filled before any other job in the town.
- **A hungry town retrains into food.** A town is hungry when it grows less than 105% of what it eats and its granaries hold less than 30 days. It moves one worker a day, plus one for every 60 workers it has, into its main food trade.
  - Labourers and drifters go first, all at once if need be. Then the town's largest trades give one worker each a day.
  - It never empties a trade, and never takes its guards, healers, priests, magistrates or scribes.
  - A town whose goods include no food (a mining town) cannot farm its way out; it buys bread.
- **New adults take the trade their town needs.** A town short of farm hands or food raises its young, and receives its arrivals, as farmers (or fishers). Otherwise they choose a trade as before.
- **Recruiting from elsewhere.** A town that cannot crew its farms from its own people posts an offer of 15 coin. A broke town's faction pays it from the treasury. A crew of 12 labourers comes from the nearest town of the same faction (within 400 map units) that can spare them, one crew a day, and takes up the farm.
- **Births follow being fed.** A town has children as long as nobody starved that day, at 60% of the full rate while it lives on scraps from its own land.
  - Before, births needed food left over at the end of the day. A short town is topped up by scraps only to exactly nothing, so it never starved and never had children; by day 34,000, 422 of 449 towns lived like this and births had fallen to a quarter of deaths.
- **Departures are fair.** People who die or leave are taken from every group of the town in proportion. The remainder used to come from the largest groups first, one person each, which wore the biggest trades (usually the farmers) down over thousands of days.

---

## 4. Gathering and ecology

### 4.1 Gathering by hand
- A worker can take **food** from a regional cell as a **hunter** (prey, predators) or a **harvester** (plants).
- Plants, prey and predators can be food, or **a resource of another kind**: hides, bone, fibre, dyes, reagents and so on.
- **Each biome has its own animals and its own resources.**
- Gathering by hand **strains the ecology** of the cell being worked.

### 4.2 Farms
- A farm **produces at least twice as much food** as gathering by hand, **with very little ecological damage**.
- A farm can raise **plants or animals**, for either food or another resource.
- **A farm unlocks an extra product** that gathering by hand can't give. For example:
  - milk from cattle,
  - riding horses from horses,
  - *(proposed)* wool from sheep, eggs from fowl, silk from silkworm groves.

### 4.3 Wood, stone and ore
- These work the same way. Workers can rough it by hand.
- A **dedicated building** (lumber camp, quarry, mine) **raises output and reduces ecological damage**.

### 4.4 Yields *(proposed, to tune)*

| | Output per worker | Damage to the cell |
|---|---|---|
| By hand | 1× | 1× |
| With a building | 2× or more | 0.2× |

Damaged cells recover slowly. A town that wears out the cells near it has to build farms or work farther out.

---

## 5. Buildings

### 5.1 Materials
Every building is raised over time from a mix of three material classes.

| Class | What it is | Biome stand-ins *(proposed)* |
|---|---|---|
| **A** | Wood or the like | timber, bamboo, reed, bone, mud-brick |
| **B** | Stone or the like | stone, clay, marble, coral |
| **C** | Metals and gems | iron, bronze, copper, gems, dragonstone fittings |

Each project takes its own mix of A, B and C. A desert town and a forest town can follow the same recipe, using whatever counts as A and B where they live.

### 5.2 Kinds of building
- **Homes:** hut, shack, house *(proposed: better homes hold more workers)*.
- **Resource:** farms (plants or animals), ranch, lumber camp, quarry, mine.
- **Production:** workshops and forges that turn resources into goods.
- **Civic:** these change the town's condition (health, unrest, crime, food security, skills).
  - **Church:** faith and calm.
  - **Granary:** holds food through the lean seasons.
  - **Theatre:** spirits and unrest.
  - **School:** skills and, later, tech.
- **Military:** barracks and training ground *(proposed)*.
- **Trade:** market and warehouse *(proposed)*.

### 5.3 Example recipes *(proposed: the ratios and times are fillers)*

| Building | A | B | C | Worker-days to build |
|---|---|---|---|---|
| Hut | 3 | 1 | 0 | 5 |
| Farm | 4 | 1 | 0 | 10 |
| Lumber camp | 3 | 1 | 1 | 10 |
| Quarry | 2 | 2 | 1 | 15 |
| Mine | 2 | 2 | 2 | 20 |
| Granary | 3 | 3 | 0 | 20 |
| Church | 2 | 6 | 2 | 40 |
| Theatre | 4 | 4 | 1 | 30 |
| School | 3 | 3 | 1 | 30 |
| Barracks | 3 | 4 | 2 | 25 |
| Forge | 1 | 4 | 3 | 25 |

---

## 6. How the land develops

### 6.1 The rings
Development spreads out from the main town across its regional map:

1. **The main town (burg)** in the centre, made of districts. Each district is one regional cell.
2. **Farms, camps, quarries and mines** around it.
3. **A ring of larger outposts (towns)**, each a hub for the buildings beyond it.
4. **A ring of villages**, with more buildings past them.
5. **Hamlets**, if the land has to be worked farther out still.

The result is the land of a fantasy civilisation: a city in the middle, surrounded by farms and workings, then towns, villages and hamlets.

### 6.2 Where a new building goes *(proposed rule)*
- A building goes on the free regional cell with the lowest cost. The cost is its distance from the nearest hub, plus how badly the land suits it:
  - farms want good soil and water,
  - quarries want hills,
  - mines want ore,
  - lumber camps want forest.
- **When the closest good land is full, the best place is a new outpost farther out.** It becomes the next hub, then villages and hamlets follow.
- So the rings form on their own and follow rivers, coasts and terrain rather than perfect circles.

### 6.3 What a regional cell holds
- **Rural cells** hold one thing: a farm, ranch, camp, quarry or mine.
- **Settlement cells** (a hamlet, a village, or a district of a town or city) hold many buildings: homes, civic buildings and workshops.
  - *(proposed)* A settlement cell has a building limit that rises with the settlement's size.

### 6.4 Storage
- The world has about 380 million regional land cells.
- **Only cells with something built on them are saved.**
- All other wilderness is regenerated from the map seed when someone views it.
- The database grows with the civilisation, not with the planet.

---

## 7. Oceans: land in reverse

### 7.1 The design
Ocean cells work like land cells, turned upside down, so that aquatic life (and aquatic peoples) can be simulated with the same ecology and the same gathering as on land.

| On land | In the ocean |
|---|---|
| Height | **Depth.** Shallow shelf is the lowland, deep sea is the highland. |
| Mountains | **Deep-sea trenches** |
| Wind | **Currents.** Currents pull **nutrients from the coasts out to sea.** |
| Rain and moisture | **Nutrients**, from river runoff at the coast and upwelling from the deep |
| Rivers | **Upwelling flows**, running from the trenches up onto the coastal shelves |
| Land biomes | **Ocean biomes**, chosen from depth, temperature and nutrients |
| Plants, prey, predators | Kelp and plankton, grazing fish, ocean predators, with the same ecology |
| Hunting, harvesting, farms | Fishing, harvesting kelp and shellfish, and sea farms *(proposed: kelp beds, oyster and fish pens)* |

### 7.2 Ocean biomes (from the earlier build)

| Biome | Where it forms |
|---|---|
| **Shallow Reef** | Shallow shelf, warm water (18 °C or more), rich in nutrients |
| **Kelp Forest** | Shallow or middle depth, cool water, rich in nutrients |
| **Marine** | Shallow shelf, otherwise |
| **Pelagic Zone** | Middle depth, open water |
| **Abyssal Plain** | Deep sea |
| **Oceanic Trench** | The deepest cells: the ocean's mountains |
| **Frozen Ocean** | Any depth, below 0 °C |
| **Chaos Water** | Water touched by the chaos flows |

How much life a cell can carry depends on its nutrients, so reefs and kelp at the coasts and upwellings are rich, and the open deep is poor.

### 7.3 What happened to it
- It **was built**, in the earlier front-end version of the project (2026-08-09 to 08-19):
  - surface currents driven by the wind, turned to run along coastlines,
  - upwelling routed from the trenches up to the coastal shelves,
  - river runoff feeding nutrients into the sea at river mouths, then spreading,
  - marine plankton, kelp, grazers and carnivores, with carrying capacity set by nutrients,
  - the ocean biomes above.
- It **was deleted on 2026-09-29** (commit `cf09bca`), when the new simulation engine replaced the old front-end. Nothing ocean-specific was carried over.
- **The code can still be recovered from git:** commit `a4db965`, under `public/assets/simulation/` (`climate/marine-simulator.ts`, `biomes/biomes-generator.ts`, `ecology/ecology-simulator.ts`, and the tests in `climate/marine.test.ts`).
- **The live world before step 3a:** all 20,273 water cells were one biome, "Marine", treated exactly like land, and the open sea beyond two cells from any coast did not exist at all (the map import keeps only coastal water).
- **Rebuilt in step 3a** (`engine/marine/geography.ts`, `db/marineSetup.ts`): trenches are the deepest cells (map height 0, about 7% of the sea, like mountains on land).

### 7.4 Ocean regions *(proposed)*
- An ocean global cell opens into a 100 × 100 regional map, the same as land.
- Its cells hold fishing grounds, kelp beds, reefs, sea farms and, for aquatic peoples, settlements and districts.
- Coastal towns work both the land cells and the sea cells beside them.

### 7.5 Underwater towns (built 2026-11-28)
In `macro/aquatic/peoples.ts`. Peoples who can live under water found towns in the marine zones they can live in, as land towns found hamlets:

| Faction | Peoples | Zones |
|---|---|---|
| Coastal Theocracy | whale-, dolphin-, shark- and crab-folk | shelf, reef, kelp, pelagic, abyssal, trench. It settles the sea **before** the land ("the land is cursed") |
| Meridian Chain | moray-kin and snail-lords | shelf, reef, kelp |
| Devil's Island | exiled sharks and crab-engineers | shelf, reef, kelp, pelagic |
| Sump-Kin | toad, newt and turtle folk | shelf only |
| Opal-Wallow | hippo folk | shelf only |

- **The River Folk** are freshwater fish, so they keep to their river towns, not the sea. **Nobody** settles under the ice.
- **What they gather.** An underwater town (settlement type `UNDERSEA`) gathers its waters' goods:
  - fish everywhere;
  - pearls on reefs;
  - blubber in the open and deep sea;
  - salt on the shelf;
  - coral on reefs and kelp-beds;
  - sea-floor stone in the trenches.
  - Fish, pearls and blubber all draw on the sea's life, and the town fishes its own cell.
- **Where they settle.** Sea-folk take the richest water in reach: reef and kelp before the bare shelf, and the shelf before the deep.
- **Founders.** All founders take up the sea's trades on arrival: four fishers to each quarryman. Only fishers feed the town, and quarrymen raise the stone it builds with. In the first trials, the town's founders came as labourers, and then as fishers alone, and it starved both times.
- **Building.** Under the sea, coral is the timber: quarrymen cut it from reefs and kelp-beds (good 72, not one of the map's goods), and it builds anything timber builds, on land too if it is traded there. Where there is no coral, stone stands in for timber one for one. A town builds its sea farm (a fishing camp, which doubles the catch and spares the water) once 3 workers fish by hand; on land the threshold is 10.
- **Fish in the open sea.** Prey on land thrive above 40 plants. The sea's plant cap follows its nutrients (shelf about 25), so under that rule fish outside reefs and kelp could never recover and had died back to 2.
  - Sea prey now thrive when the water's life stands above 60% of what it can carry, and dwindle below 30%.
  - Each zone carries its own share of fish: 100 on shelf and reef, 70 pelagic, 35 abyssal, 25 trench.
- **Building.** It builds on the sea floor. On its regional map the water is ground to it: farms are kelp beds and pens, and quarries and mines take the floor's ridges.
- **The regional map.** An underwater town is drawn on its region's water: domes for its districts, kelp beds, fish pens, coral and stone cutters and sea-floor mines where its plots stand, joined by current roads (lanes of steady current) out toward the old shore and its neighbours.

### 7.6 The Theocracy lives under the sea (built 2026-11-29)
In `macro/aquatic/relocate.ts`. The map places every town on land, but the Coastal Theocracy keeps almost all its towns under the sea. A few stay on land as the ports where it trades with the dry peoples.
- **Who stays on land:** two towns, its ports first and then the frontier towns nearest other peoples; never the capital. Ruins stay where they fell.
- **Where the rest go:** each moves to the richest water within half again the distance of the nearest sea cell it can live in (up to 200 map units), and becomes a town under the sea (`UNDERSEA`), a full town like any on land: it founds its own outposts, under the sea or on the shore, keeps its garrison, and trades by sea.
- **What moves with it:** its people, homes, workshops, garrison and stores. Its regional plots are placed again on the sea floor.
- **What changes:** it keeps its mines and quarries (worked on the sea floor) and trades the share its fields, herds and forests had for its new water's fish, pearls, blubber and coral. Its farmers, herders, woodcutters and hunters take up the sea's work: four fishers to each quarryman.
- **When:** a new world does this when it is made, after the sea is set up and before the towns are peopled (`db/ingestHolgalandMap.ts`). A world made earlier runs `node dist/db/relocateSeaTowns.js` once. Both do nothing to a faction already under the sea.
- In the world as it stood on 2026-11-29, this moves seven towns, among them the capital Abyssal Trench; Pyrite and the port Rhimesin-Walk stay on land.
- Outposts on land do not grow into towns of their own; under the sea neither do they.

---

## 8. How it fits together in a day *(proposed order)*

1. **Workers fill jobs.** Homeless workers become beggars, and idle workers go where the town needs them.
2. **Gatherers and buildings produce.** Each worked regional cell's ecology is strained.
3. **Producers turn resources into goods.**
4. **Everyone eats.** Granaries store food and lose the excess to rot.
5. **Maintenance keeps buildings up.** Buildings without upkeep decay.
6. **Builders advance projects**, using A/B/C materials and worker-days.
7. **Civic buildings change the town's condition.**
8. **People are born and die.** Every 12 people make or unmake a worker.

---

## 9. What exists in the code today

| Piece | In the code now | Gap |
|---|---|---|
| Workers | **Built (step 1).** One record is one worker of 12 people in every town (`WORKER_SIZE`). Workers go where they are needed (§3.4): farms keep a crew of 2 a level, hungry towns retrain into food, new adults take the needed trade, and towns hire farm hands from their neighbours | — |
| Merchants, priests, entertainers | **Built (step 5).** Civic buildings need staff: 2 priests a church, 3 players a theatre (labourers stand in), 2 scribes a school, 2 merchants a market; an understaffed one does only its staffed share. Markets (500 workers each, 200+ worker towns) bring in coin. Players are now born like other trades | Workers choosing their trade |
| Homes, beggars | **Built (step 1),** in `burgOperations/housing.ts`. Huts (1 worker), houses (2), tenements (4) are `sim_infrastructure` rows; a farm level houses up to 10 farm workers. Towns start housed, build from A/B/C stores (1 a day + 1 per 5 builders), and rough out 1 hut a day from the land when they have beggars and no materials (2 eco damage). Beggars do no job and add crime/unrest | Church/granary feeding beggars (step 4); home sizes tuned |
| Gathering, ecology | **Built (step 3b),** in `burgOperations/gathering.ts`. By hand, crops, timber and grazing draw on the town cell's plants, hunting on its prey, and fishing on the nearest sea cell's fish: the yield follows the stock (a fifth in hunted-out land, up to 1.2x in thick wild) and drains it (0.003 a worker a day). A building doubles the yield whatever the wild holds and does a fifth of the damage. Each biome adds a wild good for hand gatherers (taiga furs, desert dates, savanna ivory...); farms add milk (cattle, +40% food), oil (olives), wax (honey) and tack (horses) | Ecology per regional cell; a regional cell's own stock |
| Buildings | **Built (step 4),** in `burgOperations/buildings.ts`. Every building is a project (`sim_build_projects`): its A/B/C is paid at the start (timber stands in for missing stone at 2:1; nothing stands in for metal), and the town's builders (1 + its carpenters, stonemasons and labourers, in worker-days a day) work it off, up to 3 projects at once. The planner starts one a day: homes, then the workings hand gatherers lack, then granaries, a church (200+ workers), a school (750+), a theatre (2,000+). Civic buildings: a granary serves 200 workers (stores 40 days, up to 100 with granaries for all), a church 400 (calms unrest, its charity keeps three beggars in four from crime), a school 400 (+5% to every trade), a theatre 600 (calms unrest) | Markets, barracks, workshops (steps 5-6); upkeep of buildings |
| Placement | **Built (step 2),** in `macro/regionalPlots/`. Every FARM/CAMP/QUARRY/MINE level and every 100 housed workers (a district) gets a stored plot (`sim_regional_plots`). Districts grow touching outward from the centre; work plots take the closest suitable ground (mines in the hills, quarries off the flats, camps in forest, farms near rivers); an outpost is founded 8 cells out when the nearest good ground is over 10 cells from every hub. Up to 300 new plots a day | Plots when a building is lost; outposts that become villages; regions shared with satellite towns |
| Regional map | **Built (step 2).** The land comes from one shared generator (`maps/regionTerrain.ts`); the map view draws a town's stored plots instead of an invented layout once it has them. Rivers now come from `sim_cells.river_id` | Drawing farms, camps and mines with their own art |
| Town tiers | **Built (step 4).** A church makes a village; church, granary and school a town; and a theatre a city. The old 20-day tier projects no longer start. Every town began with the civic buildings its tier implied, so none fell a tier | Metropolis |
| Oceans | **Built (step 3a).** The 23,174 open-ocean cells the map import dropped are back (ids after the pack's). Every water cell has a zone (shelf, reef, kelp, pelagic, abyssal, trench, frozen), a current (wind turned along coasts) and upwelling (rising from trenches, gathering toward shelves), set once by `db/marineSetup.ts`. Nutrients wash in at river mouths and coasts, ride currents, spread and fade weekly in the ecology step, and cap marine plant life | Fishing and sea farms drawing on it |
| Underwater towns | **Built** (§7.5), in `macro/aquatic/`. The Theocracy, Meridian Chain, Devil's Island, Sump-Kin and Opal-Wallow found towns in the marine zones they can live in; they gather fish, pearls, blubber, salt and sea-floor stone by zone, and build on the sea floor, with coral in place of timber. Most of the Theocracy's towns live under the sea (§7.6), and the regional map draws them | — |
| Soldiers | **Built (step 5; armies redone 2026-11-29, §11.5),** in `burgOperations/soldiers.ts` and `macro/military/army.ts`. Every village and larger town keeps one garrison of 96 (8 workers, four watches of two), trained 12 a day from its own people; soldiers above it go home at once. Armies are raised only by faction order: at war the faction orders companies of 96 from its towns (largest first, one per 5,000 people) until its regiments reach 3% of its people; each town raises the best company it can (foot, archers, riders, battle-mages, airships) with that unit's building, goods and 8 workers, trains it, and the faction then feeds and pays it. In peace a tenth of any army above 1% stands down every 12 days. Soldiers who stand down or desert become people again: 75% home, 10% abroad, 15% bandits. Attacks are fought by regiments; garrisons and regiments stationed in a town defend it | Soldiers' own trades and skills; per-person choices from their personalities |
| Knowledge | **Built (step 6),** in `macro/knowledge/`. Factions earn knowledge points (never lost) from growth, towns' new tiers, battles, sieges, wars survived, disasters survived, schools, trade with wiser factions, and theft from wiser rivals (§10). Points set a level 1–10 in the three canon tiers; each level gives a small boon (battle strength, tools, building yield, stores, markets, builders, and archers, riders, mages and airships), and every faction has a signature boon at 3, 6 and 9 | The level shown in the observer; towns asking the market for arms materials |

---

## 10. Knowledge: tech, items and units (decided 2026-11-28)

A faction's **knowledge** stands for its better training and experience: small edges over its rivals, not a leap to new technology.

**Earning knowledge.** Points are **never lost**. They come from what the faction lives through:

| Source | Points | When |
|---|---|---|
| Growth | 5 for each population first reached: 5k, 10k, 25k, 50k, 100k, 200k, 400k, 800k | Every 12 days |
| Towns reaching a tier | village 1, town 3, city 6, each the first time the town reaches it while the faction holds it | Every 12 days |
| Battles | the winner 2, the loser 1 | Each battle |
| Sieges | taking a defended town 4, plus a tenth of the gap to a wiser defender (up to 25); the defender 1. An undefended town teaches nothing | Each siege |
| Wars | 8 for a war the faction came through | When it ends |
| Disasters survived | 0.25 for each town that lived through a famine, chaos storm, blizzard, fire or collapse (up to 1.5) | Every 12 days |
| Schools | 0.1 a school (up to 1) | Every 12 days |
| Trade | with a wiser faction it traded with 3+ times: 2% of the gap (up to 0.5 a partner, 1 in all) | Every 12 days |
| Theft | a 15% chance against each wiser rival at war or cold war: 5% of the gap (up to 10); the rival loses nothing | Every 12 days |

- The repeating sources (battles, sieges, disasters, schools, trade, theft) **slow as a faction climbs**: they are divided by 1 + level/4. Growth, tiers, wars and the conquest gap pay the same at every level. Otherwise, in a world thousands of days old, every faction would sit at level 10.
- The first reckoning counts the tiers a faction's towns had already reached, so old kingdoms start ahead. A town gained later starts at the tier it had then; conquest pays its own way.

**Levels.** Points set a level from 1 to 10, grouped in the canon's aether-tech tiers (`world/Canon/10`):

| Level | Points | Tier | Common boon |
|---|---|---|---|
| 1 | 10 | I Charms | Drilled Levies: +3% battle strength |
| 2 | 30 | I Charms | Fletchers' Craft: towns can train archers |
| 3 | 60 | I Charms | Charm-shot: arms of tier I (+3% battle strength, from ink or amber). **Signature boon** |
| 4 | 100 | II Instruments | Jitter-rig Stores: granaries hold 15% more; towns can train riders |
| 5 | 160 | II Instruments | Tuned Tools: +5% hand gathering and building yield; towns with a school can train battle-mages |
| 6 | 240 | II Instruments | Resonant Arms: arms of tier II (+7% in all, from silver, copper or bronze). **Signature ×2** |
| 7 | 340 | III Cores | Forge-cores: +5% building yield, +1 builder's work on each project |
| 8 | 470 | III Cores | Lamp-grids and Skiffs: +10% market coin; cities can build airships |
| 9 | 630 | III Cores | Core Tools: +5% hand gathering. **Signature ×3** |
| 10 | 850 | III Cores | Core Arms: arms of tier III (+12% in all, from aether, dragonstone, gems or gold) |

**Signature boons.** Every faction has one, drawn from its people's life and struggles. It is granted at level 3 and grows at 6 and 9. For example:
- Heartland: Amber-Grain Granaries (stores);
- Iron Caldera: Blast-Furnace Rolling (works);
- Sump-Kin and the Reliance: more learned from disasters;
- Scute Confederacy: fewer soldiers lost;
- Dust-Husk Riders: riders from level 1;
- Avian Empire: market coin and airships from level 5.

The full list is in `macro/knowledge/rules.ts`.

**Unit kinds.** A town trains each new worker of soldiers as the unlocked kind furthest below its share of the garrison: archers 25%, riders 15%, mages 5%, airships 5%, and foot soldiers otherwise.
- It trains a kind only while it holds 5 days of that kind's supplies (`health.ts` feeds them daily): wood or ropes for archers, horses or tack for riders, incense or candles for mages, sails or dragonstone for airships.
- Mages need a school, and airships a city.
- A town keeps its own unit names: the map's garrisons already have `archers` and `cavalry`, which count as archers and riders.

### 10.4 Arms from rarer materials (built 2026-11-29)
In `macro/knowledge/arms.ts`. Knowledge teaches a faction to make better arms; a town's garrison carries them only while the town holds what they are made of.

| Arms | Learned at | Made of (any) | Battle strength |
|---|---|---|---|
| Charm-shot (tier I) | level 3 | ink, amber | +3% |
| Resonant arms (tier II) | level 6 | silver, copper, bronze | +7% |
| Core arms (tier III) | level 10 | aether, dragonstone, gemstones, gold | +12% |

- A garrison carries the best arms its faction knows and its town holds **5 days of upkeep** of: a worker of soldiers (12) spends 0.1 of the material a day. A town without it fights with the best arms it can still keep, or crude ones.
- The battle uses each side's own town: the attackers' launch town and the defenders' town.
- Core-arm materials are rare (aether and dragonstone are held by a handful of towns), so a faction that knows core arms must trade, conquer or raid for them.
- Towns do not yet ask the market for arms materials; they use what they gather, craft or are sent.

**Not yet:** showing a faction's level and boons in the observer.

## 11. Decisions (answered 2026-11-28)

These override anything marked *(proposed)* earlier in this document.

1. **Home size grows with the home.** A hut holds 1 worker, a house 2, a city tenement 4 *(the exact numbers are proposed)*. Better homes cost more materials.
2. **A farm starts with 1 worker.** Upgrading it takes more workers and produces more. The farm is also the home of the workers who run it.
3. **Town tiers come from buildings.** A town's tier (Hamlet, Village, Town, City) is worked out from its homes and civic buildings, for example "a village has 10 or more homes and a church" *(thresholds proposed)*. The current 20-day tier projects go away.
4. **Beggars:**
   - each beggar adds a little crime and unrest;
   - a church or granary can feed them, at a cost to its stores;
   - beggars fill the first job and home that open up.
5. **Soldiers** *(redone 2026-11-29)*:
   - **One standing garrison** in every village and larger town: 8 workers (96 people), four watches of two. The town feeds and pays it, and it never marches.
   - **Armies only by faction order.** At war the faction orders companies of 96 from its towns, the largest first, one per 5,000 people, until its regiments reach 3% of its people. Each town raises the most advanced company it can:

     | Company | Building | Town | Goods | Training |
     |---|---|---|---|---|
     | Foot | barracks | any | 8 arms (or iron, bronze, copper; or 3 coin a set) | 12 days |
     | Archers | archery range | village | 4 arms, 20 wood or rope | 18 days |
     | Riders | stables | town | 24 horses or camels, 8 tack or leather, 6 arms | 24 days |
     | Battle-mages | mage tower (and a school) | town | 16 aether, incense or candles | 36 days |
     | Airships | sky-dock | city | 20 sails, 20 rope or tar, 40 wood or coral | 48 days |

     Knowledge unlocks archers, riders, mages and airships (§10). A town that cannot raise its best raises the next it can. It builds the unit's building if it lacks one (a quarter of the building's work added to training), pays the goods, and gives 8 workers of its people. Once trained, the company joins the faction's regiments where it was raised, and the faction feeds and pays it. An order a town cannot fill in 120 days lapses.
   - **In peace** a faction keeps 1% of its people under arms and stands down a tenth of the rest every 12 days.
   - **Battles:** the attacker's regiments fight (half of each committed). The town's garrison and any regiments stationed there defend it. Losses fall in proportion, and conquerors leave a garrison of their survivors in the town.
   - **Nobody vanishes.** Soldiers who stand down, or desert an unpaid regiment, become people again where they are: 75% go home to the nearest town of their faction, 10% seek a new life in the nearest foreign town, 15% turn bandit. Deserters from a starving garrison rejoin its people. Only death takes a soldier out of the count.
   - This replaced garrisons of 1% (3% at war) that factions levied half of every 12 days. Towns trained about 216 soldiers a day to refill them, and deserters were sent back into the biggest towns' garrisons.
6. **Settlers can found towns.** Migrants and outcasts can found brand-new towns in empty regions. Wild regions are not locked until an outpost reaches them.
7. **The map stays as it is, and counts as the whole globe.** `Ostraka_full.map` is treated as spanning pole to pole, so every size in §2 holds without regenerating.
   - The engine never reads the map's latitude, so nothing in the sim changes.
   - Climate is already stored per cell, so the coldest rows simply act as the poles.
8. **Ocean depth comes from the map's heights below 20**, as in the earlier build: 19 is the shallow shelf, near 0 is a trench.
9. **Work at sea includes all four:**
   - **fishing and hunting** by boat and diver, which strains the cell like hunting on land;
   - **sea farms** (kelp beds, oyster and fish pens), with higher yield, low damage and extra products such as pearls;
   - **diving and salvage**: pearls, coral, sunken wrecks and deep-sea ores from the trenches;
   - **underwater towns**: aquatic peoples build towns, homes and districts under the sea, growing in rings like land towns.

---

## 12. Suggested build order *(proposed)*

1. **Workers fixed at 12, each with one job; homes and beggars.** Everything else counts on this.
2. **Saved regional cells and placement.** The ring growth, using the existing four building types.
3. **Gathering by hand vs buildings,** with ecology per regional cell and per-biome resources.
   **Oceans come back here:** depth biomes, currents, nutrients and marine life, recovered from the earlier build.
4. **A/B/C recipes and build time** for every building, then the civic buildings and their effects.
5. **Soldiers trained from workers,** then merchants, priests and entertainers with their buildings.
6. **Faction tech from towns,** then better items and units.

Each step lands with its own tests, and the world keeps running between steps.
