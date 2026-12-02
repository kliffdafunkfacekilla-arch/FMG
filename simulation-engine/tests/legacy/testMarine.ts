/**
 * The sea as land in reverse (docs/ECONOMY_AND_LAND_DESIGN.md §7). Pure, no database.
 *
 * A small strip of sea: land to the west with a river mouth, a shelf, open water and a trench to the east.
 * 1. Currents follow the wind and turn along the coast instead of running into it.
 * 2. Upwelling rises from the trench and gathers as it runs up toward the shelf.
 * 3. Nutrients wash in at the river mouth, ride the current out to sea and fade with distance.
 * 4. Zones come from depth, warmth and nutrients; the trench is the sea's mountain.
 * 5. Marine plant life is capped by nutrients and zone; the ecology step moves nutrients once a week.
 * 6. The open ocean the map import dropped comes back from the map itself.
 */
import {
  buildAdjacency,
  computeMarineGeography,
  MARINE_ZONE_CODES,
  marinePlantCap,
  marineZone,
  settleNutrients,
  stepNutrients,
  windAt,
  type MarineCellIn,
} from "../../src/engine/marine/geography.js";
import { stepEcology } from "../../src/engine/macro/ecology/step.js";
import type { EcologyCellRow, EcologySnapshot } from "../../src/engine/macro/ecology/load.js";
import { DAYS_PER_WEEK } from "../../src/engine/canon/calendar.js";

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

// A 12 x 6 grid. Columns 0-1 are land (a river mouth at row 2, column 1); then depth falls eastward to a
// trench at column 11. The wind blows east (bearing 90).
const W = 12, H = 6;
const cells: MarineCellIn[] = [];
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const land = x <= 1;
    const elevation = land ? 40 : Math.max(0, Math.round(19 - (x - 2) * 2.2));
    cells.push({ id: y * W + x, x: x * 10 + (y % 2) * 5, y: y * 10, elevation, temp: 20, riverId: land && x === 1 && y === 2 ? 7 : 0, flux: land && x === 1 && y === 2 ? 300 : 0 });
  }
const at = (x: number, y: number) => y * W + x;

function main() {
  console.log("=== Testing the sea ===");
  const adj = buildAdjacency(cells);
  const winds = [90, 90, 90, 90, 90, 90];
  const geo = computeMarineGeography(cells, adj, { mapHeight: H * 10, winds });

  // 1. Currents.
  const [wx, wy] = windAt(30, 60, winds);
  check(Math.abs(wx - 1) < 1e-6 && Math.abs(wy) < 1e-6, `a bearing of 90 blows east, got (${wx}, ${wy})`);
  const open = at(6, 2);
  check(geo.currentX[open]! > 0.9, `out at sea the current runs with the wind, got ${geo.currentX[open]}`);
  check(cells.every((c, i) => c.elevation >= 20 || Math.hypot(geo.currentX[i]!, geo.currentY[i]!) > 0.99 || Math.hypot(geo.currentX[i]!, geo.currentY[i]!) < 1e-6), "currents are unit vectors");
  console.log("1. Currents follow the wind out at sea... PASSED");

  // 2. Upwelling.
  const trench = at(11, 2), shelf = at(2, 2);
  check(cells[trench]!.elevation === 0, "the far column is a trench");
  const shelfMax = Math.max(...Array.from({ length: H }, (_, y) => geo.upwelling[at(2, y)]!));
  check(shelfMax > 15, `upwelling from the trench gathers on the shelf: the richest shelf cell has ${shelfMax}`);
  check(geo.upwelling[trench]! === 15, `a trench is a spring of upwelling, got ${geo.upwelling[trench]}`);
  console.log(`2. Upwelling rises from the trench and gathers at the shelf (${shelfMax.toFixed(0)} units)... PASSED`);

  // 3. Nutrients.
  const nut = settleNutrients(cells, adj, geo);
  check(nut[at(2, 2)]! > nut[at(8, 2)]!, `richer by the river mouth than out at sea: ${nut[at(2, 2)]} vs ${nut[at(8, 2)]}`);
  check(nut[at(2, 2)]! > nut[at(2, 5)]!, `richer at the river mouth than along a bare shore: ${nut[at(2, 2)]} vs ${nut[at(2, 5)]}`);
  check(nut[at(4, 2)]! > nut[at(2, 0)]! * 0.5, "the current carries nutrients out from the mouth");
  check(cells.every((c, i) => c.elevation < 20 || nut[i] === 0), "land holds no sea nutrients");
  const again = stepNutrients(cells, adj, geo, nut);
  const drift = cells.reduce((m, _, i) => Math.max(m, Math.abs(again[i]! - nut[i]!)), 0);
  check(drift < 0.5, `a settled sea stays settled (largest weekly change ${drift.toFixed(2)})`);
  console.log("3. Nutrients wash in at the river mouth, ride the current out and settle... PASSED");

  // 4. Zones.
  check(marineZone({ ...cells[shelf]!, temp: 22 }, 30) === "REEF", "a warm, rich shelf is a reef");
  check(marineZone({ ...cells[shelf]!, temp: 10 }, 30) === "KELP", "a cool, rich shelf is kelp forest");
  check(marineZone(cells[shelf]!, 2) === "SHELF", "a poor shelf is plain shelf");
  check(marineZone(cells[trench]!, 2) === "TRENCH", "the deepest water is a trench");
  check(marineZone({ ...cells[open]!, temp: -5 }, 50) === "FROZEN", "frozen water is frozen whatever its depth");
  console.log("4. Zones from depth, warmth and nutrients; trenches are the sea's mountains... PASSED");

  // 5. Marine life.
  check(marinePlantCap(20, MARINE_ZONE_CODES.REEF) > marinePlantCap(20, MARINE_ZONE_CODES.SHELF), "a reef carries more than plain shelf");
  check(marinePlantCap(2, MARINE_ZONE_CODES.ABYSSAL) < marinePlantCap(30, MARINE_ZONE_CODES.SHELF), "the poor deep carries less than a rich shelf");
  const row = (c: MarineCellIn, i: number): EcologyCellRow => ({
    id: c.id, center_x: c.x, center_y: c.y, eco_plants: 90, eco_prey: 50, eco_predators: 10, eco_apex: 5, eco_blight: 0, eco_max: 100,
    elevation: c.elevation, base_temp: c.temp, river_id: c.riverId, flux: c.flux,
    marine_zone: c.elevation < 20 ? MARINE_ZONE_CODES[marineZone(c, nut[i]!)] : null, eco_nutrients: nut[i]!,
  });
  const snap: EcologySnapshot = {
    active: true, tick: DAYS_PER_WEEK * 10, season: "Greenspan", loreDate: "", dragonDomain: "Flux", dragonName: "Ulex", moonPhase: "The Halo",
    isPeakChaos: false, cells: cells.map(row), burgs: [], chaosZones: [], groves: [],
  };
  const out = stepEcology(snap, { random: () => 0.5 });
  const eco = out.find((d: any) => d.kind === "ecology.setCells") as any;
  check(eco, "the ecology step writes its cells in one bulk update");
  const plantsAt = (i: number) => eco.plants[eco.cellIds.indexOf(i)] ?? 90;
  check(plantsAt(at(9, 2)) < 40,
    `the poor open sea cannot keep 90 plant life, kept ${plantsAt(at(9, 2))}`);
  check(plantsAt(at(0, 0)) === 100 || plantsAt(at(0, 0)) >= 90, "land plants still grow toward their own cap");
  const offWeek = stepEcology({ ...snap, tick: DAYS_PER_WEEK * 10 + 1 }, { random: () => 0.5 });
  check(!offWeek.some((d: any) => d.kind === "marine.setNutrients"), "nutrients move only once a week");
  console.log("5. Marine plant life is capped by nutrients and zone; nutrients move weekly... PASSED");

  // 6. The open ocean.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { parseAzgaarMap } = require("../../src/db/parseAzgaarMap.js");
  const map = parseAzgaarMap();
  check(map.openOcean.length > 20000, `the map's open ocean is back: ${map.openOcean.length} cells`);
  check(map.openOcean.every((c: any, k: number) => c.i === map.cells.length + k && c.elevation < 20 && c.geometry), "open-ocean cells take the ids after the pack's, are water, and have a shape");
  check(map.winds.length === 6, "the map's six wind bands are read");
  console.log(`6. ${map.openOcean.length} open-ocean cells come back from the map... PASSED`);

  console.log("\nALL SEA TESTS PASSED");
}

main();
