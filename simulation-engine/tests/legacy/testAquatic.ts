/**
 * Underwater towns (docs/ECONOMY_AND_LAND_DESIGN.md §7, §11.9). Pure, no database.
 *
 * 1. Aquatic peoples can live in their own marine zones: the Theocracy down to the trenches, the shallows for others.
 * 2. Their towns found underwater towns; the Theocracy settles the sea first.
 * 3. An underwater town gathers its waters' goods: fish, pearls on reefs, blubber in the open sea.
 * 4. It builds on the sea floor; a land town in a water region still builds nothing there.
 * 5. Reefs and kelp-beds give coral, which builds in place of timber.
 * 6. The Theocracy's towns move under the sea, but for a few ports kept to trade with the dry peoples.
 */
import { aquaticZoneCodes, underseaName, underseaProfile } from "../../src/engine/macro/aquatic/peoples.js";
import { MARINE_ZONE_CODES, marinePreyCap } from "../../src/engine/marine/geography.js";
import { stepBurgExpansion, type BurgExpansionSnapshot } from "../../src/engine/macro/burgExpansion/step.js";
import { placePlots } from "../../src/engine/macro/regionalPlots/place.js";
import { planProject } from "../../src/engine/macro/burgOperations/buildings.js";
import { generateRegionTerrain } from "../../src/engine/maps/regionTerrain.js";
import { stockFor } from "../../src/engine/macro/burgOperations/gathering.js";
import { MATERIAL_A } from "../../src/engine/macro/burgOperations/housing.js";
import { getProfessionForGood } from "../../src/engine/economy/goodCatalog.js";
import { LAND_GATHERER_TRADES, pickSeaCell, seaProfileFrom, townsKeptOnLand } from "../../src/engine/macro/aquatic/relocate.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function main() {
  console.log("=== Testing underwater towns ===");
  const Z = MARINE_ZONE_CODES;

  // 1. Who lives where.
  check(aquaticZoneCodes(41).includes(Z.TRENCH) && aquaticZoneCodes(41).includes(Z.ABYSSAL), "the Theocracy's whale-lords live in the trenches");
  check(aquaticZoneCodes(42).includes(Z.REEF) && !aquaticZoneCodes(42).includes(Z.PELAGIC), "the Meridian Chain keeps to the reefs and shallows");
  check(aquaticZoneCodes(35).join() === String(Z.SHELF) && aquaticZoneCodes(47).join() === String(Z.SHELF), "toads and hippos take only the shallows");
  check(aquaticZoneCodes(30).length === 0 && aquaticZoneCodes(33).length === 0 && aquaticZoneCodes(null).length === 0,
    "land peoples, and the freshwater River Folk, found no towns in the sea");
  check(!aquaticZoneCodes(41).includes(Z.FROZEN), "nobody settles under the ice");
  console.log("1. Each aquatic people lives in its own waters... PASSED");

  // 2. Founding.
  const parent = (factionId: number, cells: BurgExpansionSnapshot["candidates"][number]["neighborCandidates"]) => ({
    burgId: 7, name: "Coral Throne", cellId: 100, wealth: 5000, food: 5000, unrest: 0, popNull: 4000, popAttuned: 0,
    factionId, existingSatellites: 0, neighborCandidates: cells,
  });
  const land = { id: 101, biome: 6, elevation: 30 };
  const reef = { id: 102, biome: 0, elevation: 10, marineZone: Z.REEF };
  const snap = (p: ReturnType<typeof parent>): BurgExpansionSnapshot => ({ tick: 20, loreDate: "", maxBurgId: 1400, takenNames: [], candidates: [p] });
  const theo = stepBurgExpansion(snap(parent(41, [land, reef])), { random: () => 0.1 });
  check(theo.founded.length === 1 && theo.founded[0]!.type === "UNDERSEA" && theo.founded[0]!.cellId === 102, `the Theocracy settles the reef first: ${JSON.stringify(theo.founded)}`);
  const sat = theo.deltas.find((d: any) => d.kind === "burg.createSatellite") as any;
  check(sat.settlementType === "UNDERSEA" && sat.name === "Coral Reef" && sat.resourceProfile.primary.some((s: any) => s.key === "pearls"),
    `it gathers the reef's pearls: ${JSON.stringify(sat)}`);
  check(theo.deltas.some((d: any) => d.kind === "event.log" && /beneath the waves/.test(d.message)), "the founding is told as a town beneath the waves");
  const mer = stepBurgExpansion(snap(parent(42, [land, reef])), { random: () => 0.1 });
  check(mer.founded[0]!.type !== "UNDERSEA" && mer.founded[0]!.cellId === 101, "the Meridian Chain takes the nearest site, here the land");
  const merSea = stepBurgExpansion(snap(parent(42, [reef])), { random: () => 0.1 });
  check(merSea.founded[0]!.type === "UNDERSEA", "and the reef when it is what lies nearest");
  const shelf = { id: 103, biome: 0, elevation: 15, marineZone: Z.SHELF };
  const rich = stepBurgExpansion(snap(parent(41, [shelf, land, reef])), { random: () => 0.1 });
  check(rich.founded[0]!.cellId === 102, "sea-folk settle the richest water in reach: the reef before the nearer bare shelf");
  console.log("2. Aquatic towns found towns under the sea; the Theocracy prefers it... PASSED");

  // 3. What they gather.
  const keys = (z: number) => underseaProfile(z).primary.map((s) => s.key);
  check(keys(Z.REEF).includes("pearls") && keys(Z.PELAGIC).includes("blubber") && keys(Z.SHELF).includes("salt") && keys(Z.TRENCH).includes("stone"),
    "reefs give pearls, the open sea blubber, the shelf salt, the trench sea-floor stone");
  for (const z of [Z.SHELF, Z.REEF, Z.KELP, Z.PELAGIC, Z.ABYSSAL, Z.TRENCH]) {
    const total = underseaProfile(z).primary.reduce((s, p) => s + p.share, 0);
    check(Math.abs(total - 1) < 1e-9, `zone ${z}'s gatherers add up to everyone (${total})`);
  }
  check(stockFor("fish") === "SEA" && stockFor("pearls") === "SEA" && stockFor("blubber") === "SEA", "fish, pearls and blubber all come from the sea's life");
  check(underseaName("Abyssal Trench", Z.TRENCH) === "Abyssal Trench" && underseaName("Gull Rest", Z.KELP) === "Gull Kelpwood", "towns are named for their waters");
  check(marinePreyCap(Z.SHELF) === 100 && marinePreyCap(Z.PELAGIC) === 70 && marinePreyCap(Z.ABYSSAL) === 35 && marinePreyCap(Z.TRENCH) === 25,
    "the open and deep sea carry fewer fish than the shelf");
  console.log("3. Underwater towns gather fish, pearls, blubber, salt and stone by their waters... PASSED");

  // 4. Building on the sea floor.
  const terrain = generateRegionTerrain({ cellId: 102, elevation: 10, biome: 0, neighbors: [], hasRiver: false });
  check(terrain.isWaterRegion, "a sea cell's region is water");
  const want = { DISTRICT: 2, FARM: 2, QUARRY: 1 };
  const under = placePlots({ terrain, existing: [], want, underwater: true });
  check(under.filter((p) => p.kind === "DISTRICT").length === 2 && under.filter((p) => p.kind === "FARM").length === 2 && under.some((p) => p.kind === "QUARRY"),
    `an underwater town builds its districts, kelp beds and quarry on the sea floor: ${JSON.stringify(under.map((p) => p.kind))}`);
  check(placePlots({ terrain, existing: [], want }).length === 0, "a land town builds nothing in open water");
  const plan = (underwater: boolean) => planProject({
    workers: 10, urbanTier: 1, infra: new Map([["HUT", 10], ["GRANARY", 1]]), projects: [], inventory: { stone: 200 },
    homeShortfall: 0, workNeeds: new Map([["CAMP", 6]]), unrest: 0, underwater,
  });
  check(plan(true)?.building === "CAMP", `with only sea-floor stone, an underwater town builds a sea farm for its fishers: ${JSON.stringify(plan(true))}`);
  check(plan(false) === null, "a land town cannot build with stone alone");
  console.log("4. Underwater towns build on the sea floor, with stone for timber... PASSED");

  // 5. Coral.
  check(keys(Z.REEF).includes("coral") && keys(Z.KELP).includes("coral") && !keys(Z.PELAGIC).includes("coral"), "reefs and kelp-beds give coral, the open sea none");
  check(stockFor("coral") === "SEA" && MATERIAL_A.includes("coral") && getProfessionForGood(72).profession === "Quarryman", "coral is cut by quarrymen from the reef's life and builds as timber does");
  const coralPlan = planProject({
    workers: 10, urbanTier: 1, infra: new Map([["HUT", 10], ["GRANARY", 1]]), projects: [], inventory: { coral: 200, stone: 40 },
    homeShortfall: 0, workNeeds: new Map([["CAMP", 12]]), unrest: 0, underwater: false,
  });
  check(coralPlan?.building === "CAMP", `coral builds as timber, even for a town on land that trades for it: ${JSON.stringify(coralPlan)}`);
  console.log("5. Reefs and kelp-beds give coral, which builds in place of timber... PASSED");

  // 6. The Theocracy under the sea.
  const town = (burgId: number, o: Partial<Parameters<typeof townsKeptOnLand>[0][number]> = {}) => ({ burgId, name: `T${burgId}`, port: false, isCapital: false, foreignNeighbours: 0, people: 1000, ...o });
  const kept = townsKeptOnLand([town(1, { isCapital: true, port: true }), town(2, { foreignNeighbours: 40 }), town(3, { port: true }), town(4, { foreignNeighbours: 10 }), town(5)], 2);
  check(kept.has(3) && kept.has(2) && !kept.has(1) && kept.size === 2, `ports, then frontier towns, stay on land to trade; never the capital: ${[...kept]}`);
  const cells = [{ id: 1, zone: Z.SHELF, dist: 10, x: 0, y: 0 }, { id: 2, zone: Z.REEF, dist: 14, x: 0, y: 0 }, { id: 3, zone: Z.KELP, dist: 30, x: 0, y: 0 }];
  check(pickSeaCell(cells, new Set())!.id === 2, "a moved town settles the richest water close by: the reef");
  check(pickSeaCell(cells, new Set([2]))!.id === 1 && pickSeaCell(cells, new Set([1, 2, 3])) === null, "not a taken cell; the far kelp is too far");
  const pyrite = seaProfileFrom({ marketId: 54, primary: [
    { goodId: 4, key: "iron", share: 0.6 }, { goodId: 9, key: "grain", share: 0.3 }, { goodId: 1, key: "wood", share: 0.1 },
  ], crafted: [{ goodId: 54, key: "boots", targetOutput: 1 }] } as any, Z.REEF);
  const share = (k: string) => pyrite.primary.find((p) => p.key === k)?.share || 0;
  check(Math.abs(share("iron") - 0.6) < 1e-9 && !share("grain") && !share("wood") && share("fish") > 0.2 && share("pearls") > 0 && share("coral") > 0,
    `it keeps its mines and trades fields and forests for the sea: ${JSON.stringify(pyrite.primary)}`);
  check(Math.abs(pyrite.primary.reduce((t, p) => t + p.share, 0) - 1) < 0.001 && (pyrite as any).marketId === 54 && Array.isArray((pyrite as any).crafted),
    "its gatherers still add up to everyone, and its market and workshops are kept");
  check(LAND_GATHERER_TRADES.includes("Farmer") && LAND_GATHERER_TRADES.includes("Woodcutter") && LAND_GATHERER_TRADES.includes("Hunter & Trapper")
    && !LAND_GATHERER_TRADES.includes("Miner") && !LAND_GATHERER_TRADES.includes("Fisherman") && !LAND_GATHERER_TRADES.includes("Quarryman"),
    `farmers, herders, woodcutters and hunters take up the nets; miners and quarrymen keep their trade: ${LAND_GATHERER_TRADES}`);
  console.log("6. The Theocracy's towns move under the sea, but for its trading ports... PASSED");

  console.log("\nALL UNDERWATER TOWN TESTS PASSED");
}

main();
