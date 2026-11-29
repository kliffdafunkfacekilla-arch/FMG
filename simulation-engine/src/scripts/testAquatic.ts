/**
 * Underwater towns (docs/ECONOMY_AND_LAND_DESIGN.md §7, §11.9). Pure, no database.
 *
 * 1. Aquatic peoples can live in their own marine zones: the Theocracy down to the trenches, the shallows for others.
 * 2. Their towns found underwater towns; the Theocracy settles the sea first.
 * 3. An underwater town gathers its waters' goods: fish, pearls on reefs, blubber in the open sea.
 * 4. It builds on the sea floor; a land town in a water region still builds nothing there.
 */
import { aquaticZoneCodes, underseaName, underseaProfile } from "../engine/macro/aquatic/peoples.js";
import { MARINE_ZONE_CODES, marinePreyCap } from "../engine/marine/geography.js";
import { stepBurgExpansion, type BurgExpansionSnapshot } from "../engine/macro/burgExpansion/step.js";
import { placePlots } from "../engine/macro/regionalPlots/place.js";
import { planProject } from "../engine/macro/burgOperations/buildings.js";
import { generateRegionTerrain } from "../engine/maps/regionTerrain.js";
import { stockFor } from "../engine/macro/burgOperations/gathering.js";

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

  console.log("\nALL UNDERWATER TOWN TESTS PASSED");
}

main();
