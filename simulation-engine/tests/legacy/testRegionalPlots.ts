/**
 * Buildings on the regional map (docs/ECONOMY_AND_LAND_DESIGN.md §6). Pure, no database.
 *
 * 1. The sim and the map view see the same land.
 * 2. A town's plots: the centre first, districts touching, one plot per building, none on water or each other.
 * 3. Each kind on its own ground: mines in the hills, farms off the crags.
 * 4. Outposts: no work plot stands farther than OUTPOST_RADIUS from a hub.
 * 5. Plots already standing never move; a town at sea gets none (yet).
 * 6. What a town wants, from its buildings and homes.
 */
import { RegionalInstance } from "../../src/regional/RegionalInstance.js";
import { generateRegionTerrain, GROUND, type RegionTerrainInput } from "../../src/engine/maps/regionTerrain.js";
import { DISTRICT_WORKERS, OUTPOST_RADIUS, placePlots, suitability, type Plot } from "../../src/engine/macro/regionalPlots/place.js";
import { needsPlots, plotsWanted, stepRegionalPlots } from "../../src/engine/macro/regionalPlots/step.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const neighbors = [0, 1, 2, 3, 4, 5].map((i) => ({
  biome: [6, 6, 4, 9, 3, 6][i]!, elevation: [40, 65, 30, 80, 35, 45][i]!, angle: i * 1.05 - 3,
}));
const input: RegionTerrainInput = { cellId: 101, elevation: 42, biome: 6, neighbors, hasRiver: true };
const want = { DISTRICT: 15, FARM: 66, CAMP: 85, QUARRY: 58, MINE: 71 };

function main() {
  console.log("=== Testing buildings on the regional map ===");

  // 1. Same land.
  const t = generateRegionTerrain(input);
  const view = new RegionalInstance(101, { cellId: 101, terrain: { elevation: 42, biome: 6 }, burg: null, features: { routes: ["River Ostra"] }, neighbors, citizens: [] });
  let same = true;
  for (let i = 0; i < 10000; i++) if (view.elevationMap[i] !== t.elevation[i] || view.biomeMap[i] !== t.biome[i]) same = false;
  check(same, "the map view and the sim must generate the same elevation and biomes");
  console.log("1. The sim and the map view see the same land... PASSED");

  // 2. Plots.
  const plots = placePlots({ terrain: t, existing: [], want });
  const count = (k: string) => plots.filter((p) => p.kind === k).length;
  for (const [k, v] of Object.entries(want)) check(count(k) === v, `${k}: wanted ${v}, placed ${count(k)}`);
  const first = plots.find((p) => p.kind === "DISTRICT")!;
  check(Math.hypot(first.rx - 50, first.ry - 50) <= 2, `the first district is at the centre, got (${first.rx}, ${first.ry})`);
  const keys = new Set(plots.map((p) => `${p.rx},${p.ry}`));
  check(keys.size === plots.length, "two plots share a cell");
  check(plots.every((p) => t.ground[p.ry * 100 + p.rx] !== GROUND.WATER), "a plot stands on water");
  const districts = plots.filter((p) => p.kind === "DISTRICT");
  check(districts.every((d, i) => i === 0 || districts.slice(0, i).some((e) => Math.max(Math.abs(e.rx - d.rx), Math.abs(e.ry - d.ry)) === 1)),
    "each new district touches one already built");
  console.log(`2. ${plots.length} plots: centre first, districts touching, none on water or each other... PASSED`);

  // 3. Ground.
  const hillsExist = Array.from({ length: 10000 }, (_, i) => suitability(t, i, "MINE", false, true)).some((s) => s !== Infinity);
  check(hillsExist, "the sample region has hills");
  check(plots.filter((p) => p.kind === "MINE").every((p) => { const i = p.ry * 100 + p.rx; return t.ground[i] === GROUND.CRAGS || t.elevation[i]! > 55; }),
    "every mine stands in the hills or crags");
  check(plots.filter((p) => p.kind === "FARM").every((p) => t.ground[p.ry * 100 + p.rx] !== GROUND.CRAGS), "no farm on the crags");
  console.log("3. Mines in the hills, farms off the crags... PASSED");

  // 4. Outposts.
  const hubs = plots.filter((p) => p.kind === "DISTRICT" || p.kind === "OUTPOST");
  const far = plots.filter((p) => p.kind !== "DISTRICT" && p.kind !== "OUTPOST")
    .filter((p) => Math.min(...hubs.map((h) => Math.hypot(h.rx - p.rx, h.ry - p.ry))) > OUTPOST_RADIUS);
  check(far.length === 0, `${far.length} work plots stand farther than ${OUTPOST_RADIUS} from any hub`);
  check(count("OUTPOST") >= 1, "the hills are far enough off that the mines need an outpost");
  console.log(`4. ${count("OUTPOST")} outposts keep every work plot within ${OUTPOST_RADIUS} cells of a hub... PASSED`);

  // 5. Stability.
  const half: Plot[] = placePlots({ terrain: t, existing: [], want: { DISTRICT: 5, FARM: 20, CAMP: 20 } });
  const more = placePlots({ terrain: t, existing: half, want });
  const all = [...half, ...more];
  check(new Set(all.map((p) => `${p.rx},${p.ry}`)).size === all.length, "new plots never land on standing ones");
  check(more.filter((p) => p.kind === "FARM").length === 46 && more.filter((p) => p.kind === "DISTRICT").length === 10, "only the missing plots are added");
  const sea = generateRegionTerrain({ cellId: 7, elevation: 10, biome: 0, neighbors: [], hasRiver: false });
  check(placePlots({ terrain: sea, existing: [], want }).length === 0, "a region at sea gets no land plots");
  const out = stepRegionalPlots({ tick: 9, towns: [{ burgId: 3, cellId: 101, want: { DISTRICT: 1, FARM: 2 }, existing: [], terrain: input }] });
  check(out.placed === 3 && out.deltas.every((d: any) => d.kind === "regionalPlot.create" && d.cellId === 101 && d.burgId === 3 && d.tick === 9), "the step emits one create per plot");
  console.log("5. Standing plots never move; only missing ones are added; none at sea... PASSED");

  // 6. Wants.
  const w = plotsWanted(new Map([["HUT", 30], ["HOUSE", 40], ["TENEMENT", 10], ["FARM", 4], ["MINE", 2]]));
  check(w.DISTRICT === Math.ceil(150 / DISTRICT_WORKERS) && w.FARM === 4 && w.MINE === 2 && w.CAMP === 0, `wants ${JSON.stringify(w)}`);
  check(plotsWanted(new Map()).DISTRICT === 1, "every town has at least its centre");
  check(needsPlots(w, { DISTRICT: 2, FARM: 4, MINE: 1 }) && !needsPlots(w, { DISTRICT: 2, FARM: 4, MINE: 2 }), "needsPlots compares each kind");
  console.log("6. A town wants a plot per building and a district per 100 housed workers... PASSED");

  console.log("\nALL REGIONAL PLOT TESTS PASSED");
}

main();
