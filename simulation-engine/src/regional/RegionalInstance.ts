import { SimplexNoise } from "./SimplexNoise";
import { cellHasRiver, generateRegionTerrain, isWaterBiome } from "../engine/maps/regionTerrain.js";
import { hashSeed, mulberry32 } from "../engine/rng.js";

export interface CellNeighbor {
  id: number;
  biome: number;
  elevation: number;
  center_x: number;
  center_y: number;
  angle: number; // in radians: -Math.PI to +Math.PI
}

export interface RegionAgent {
  id: number;
  type: string;
  speciesName: string;
  category: string;
  color: string;
  speed: number;
  disposition: number;
  rx: number;
  ry: number;
  targetRx: number;
  targetRy: number;
  // Legacy alias compatibility
  x: number;
  y: number;
  tx: number;
  ty: number;
}

export interface RegionalFacility {
  type: "FARM" | "LOGGING_CAMP" | "MINE" | "WATCHTOWER";
  name: string;
  rx: number;
  ry: number;
  typology?: string | undefined;
  citizenId?: number | undefined;
  citizenName?: string | undefined;
  citizenProfession?: string | undefined;
  workerCount?: number | undefined;
}

export class RegionalInstance {
  public cellId: number;
  public globalData: any;

  public mapData: Uint8Array;
  public biomeMap: Uint8Array;
  public elevationMap: Float32Array;
  public vegetationMap: Float32Array;
  public chaosMap: Float32Array;
  public infraMap: Uint8Array;

  public wardMap: Record<number, string> = {};
  public facilities: RegionalFacility[] = [];
  public agents: Array<RegionAgent> = [];
  public w = 100;
  public h = 100;

  private agentIdCounter = 0;

  constructor(cellId: number, globalData: any) {
    this.cellId = cellId;
    this.globalData = globalData;
    const numCells = this.w * this.h;

    this.mapData = new Uint8Array(numCells);
    this.biomeMap = new Uint8Array(numCells);
    this.elevationMap = new Float32Array(numCells);
    this.vegetationMap = new Float32Array(numCells);
    this.chaosMap = new Float32Array(numCells);
    this.infraMap = new Uint8Array(numCells);

    this.generate();
    this.spawnAgents();
  }

  private generate() {
    const roadNoise = new SimplexNoise(this.cellId + 400);
    const burgNoise = new SimplexNoise(this.cellId + 500);

    const terrain = this.globalData.terrain || {};
    const centerEle = Number(terrain.elevation) || 50;
    const centerBiome = Number(terrain.biome) || 4;
    const neighbors: CellNeighbor[] = this.globalData.neighbors || [];
    const features = this.globalData.features || {};
    const routes: string[] = features.routes || [];

    // 1. The region's land: shared with the sim's building placement (engine/maps/regionTerrain.ts).
    const worldX = terrain.center_x !== undefined ? Math.round(Number(terrain.center_x) / 25) : undefined;
    const worldY = terrain.center_y !== undefined ? Math.round(Number(terrain.center_y) / 25) : undefined;
    const land = generateRegionTerrain({
      cellId: this.cellId,
      elevation: centerEle,
      biome: centerBiome,
      neighbors: neighbors.map((n: any) => ({
        cellId: n.id !== undefined ? Number(n.id) : undefined,
        biome: Number(n.biome),
        elevation: Number(n.elevation),
        angle: Number(n.angle),
      })),
      // sim_cells has no cell_features column; river_id is where the map's rivers are stored.
      hasRiver: cellHasRiver(features) || Number(terrain.river_id) > 0,
      worldX,
      worldY,
    });
    this.elevationMap = land.elevation;
    this.vegetationMap = land.vegetation;
    this.chaosMap = land.chaos;
    this.biomeMap = land.biome;
    this.mapData = land.ground;
    const riverCoords = land.river;
    for (const idx of riverCoords) {
      if (this.mapData[idx] === 3 && !(this.elevationMap[idx]! < 20 || isWaterBiome(this.biomeMap[idx]!))) this.infraMap[idx] = 32;
    }
    const isGlobalWater = land.isWaterRegion;

    // Organic road tracer helper: paths naturally towards target coordinates following contours and avoiding cliffs/water
    const roadCoords: Set<number> = new Set();
    const drawOrganicRoad = (
      startX: number,
      startY: number,
      endX: number,
      endY: number,
      width: number = 1,
      isRusticTrail: boolean = false
    ) => {
      let curX = startX;
      let curY = startY;
      const totalDist = Math.hypot(endX - startX, endY - startY);
      const maxSteps = Math.ceil(totalDist * 2.2);
      let step = 0;

      while (Math.hypot(curX - endX, curY - endY) > 1.2 && step < maxSteps) {
        step++;
        const dirX = endX - curX;
        const dirY = endY - curY;
        const d = Math.hypot(dirX, dirY);
        const ndx = dirX / (d || 1);
        const ndy = dirY / (d || 1);

        // Perpendicular unit vector for meandering
        const perpX = -ndy;
        const perpY = ndx;
        const meanderFreq = isRusticTrail ? 0.14 : 0.07;
        const meanderAmp = isRusticTrail ? 1.5 : 0.9;
        const meander = roadNoise.noise2D(curX * meanderFreq, curY * meanderFreq) * meanderAmp;

        curX += ndx + perpX * meander * 0.45;
        curY += ndy + perpY * meander * 0.45;

        const rx = Math.round(curX);
        const ry = Math.round(curY);

        const halfW = Math.floor(width / 2);
        for (let dy = -halfW; dy <= halfW; dy++) {
          for (let dx = -halfW; dx <= halfW; dx++) {
            const px = rx + dx;
            const py = ry + dy;
            if (px >= 0 && px < this.w && py >= 0 && py < this.h) {
              const pIdx = py * this.w + px;
              // Don't overwrite the core burg keep / plaza
              if (this.mapData[pIdx] !== 4) {
                // If crossing river, it's a bridge / ford
                if (riverCoords.has(pIdx)) {
                  this.infraMap[pIdx] = 64; // Bridge flag
                } else {
                  this.mapData[pIdx] = isRusticTrail ? 6 : 5;
                  this.infraMap[pIdx] = isRusticTrail ? 4 : 2;
                }
                roadCoords.add(pIdx);
              }
            }
          }
        }
      }
    };

    // 2. Burg Municipal Territory: Topography-conforming settlement centered at (50, 50) with authentic radial sprawl
    const burg = this.globalData.burg;
    if (burg && !isGlobalWater) {
      const tier = burg.urban_tier || 1;
      const baseRadius = tier >= 3 ? 15 : tier === 2 ? 11 : 7;
      const cx = Math.floor(this.w / 2);
      const cy = Math.floor(this.h / 2);

      // A. Contoured Organic Highways Connecting Toward Actual Neighbors & Global Routes (No hardcoded 4-cardinal lines)
      const roadTargets: Array<{ targetX: number; targetY: number }> = [];
      const landNeighbors = neighbors.filter(n => !isWaterBiome(n.biome) && n.elevation >= 20);

      if (landNeighbors.length > 0) {
        // Sort land neighbors by least elevation difference from center
        const sortedNeighbors = [...landNeighbors].sort((a, b) =>
          Math.abs(a.elevation - centerEle) - Math.abs(b.elevation - centerEle)
        );
        // Select 2 (or 3 for tier 3) distinct egress passes with angle separation >= 1.0 rad
        const selected: typeof sortedNeighbors = [];
        for (const n of sortedNeighbors) {
          if (selected.length >= (tier >= 3 ? 3 : 2)) break;
          const tooCloseAngle = selected.some(s => {
            let diff = Math.abs(s.angle - n.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            return diff < 1.0;
          });
          if (!tooCloseAngle) selected.push(n);
        }

        for (const n of selected) {
          const borderX = Math.round(cx + Math.cos(n.angle) * 48);
          const borderY = Math.round(cy + Math.sin(n.angle) * 48);
          roadTargets.push({
            targetX: Math.max(1, Math.min(98, borderX)),
            targetY: Math.max(1, Math.min(98, borderY))
          });
        }
      } else {
        // Coastal / island egress road inland
        roadTargets.push({ targetX: 2, targetY: cy });
      }

      for (const rt of roadTargets) {
        drawOrganicRoad(cx, cy, rt.targetX, rt.targetY, tier >= 3 ? 2 : 1, false);
      }

      // The sim's own buildings, placed in rings by regionalPlots, replace the made-up layout below.
      const storedPlots: Array<{ rx: number; ry: number; kind: string }> = Array.isArray(this.globalData.plots) ? this.globalData.plots : [];
      if (storedPlots.length > 0) {
        const label: Record<string, string> = { FARM: "Farmstead", CAMP: "Timber & Hunting Camp", QUARRY: "Stone Quarry", MINE: "Mine", OUTPOST: "Outpost" };
        for (const p of storedPlots) {
          if (p.rx < 0 || p.rx >= this.w || p.ry < 0 || p.ry >= this.h) continue;
          const idx = p.ry * this.w + p.rx;
          if (p.kind === "DISTRICT") {
            this.mapData[idx] = 4;
            this.infraMap[idx] = 1;
            const d = Math.hypot(p.rx - cx, p.ry - cy);
            this.wardMap[idx] = d <= 1.5 ? "CITADEL" : roadCoords.has(idx) ? "MARKET" : riverCoords.size > 0 && d <= 4 ? "WATERFRONT" : "RESIDENTIAL";
            continue;
          }
          const code = p.kind === "FARM" ? [9, 48] : p.kind === "CAMP" ? [10, 24] : p.kind === "OUTPOST" ? [12, 6] : [11, 12];
          this.mapData[idx] = code[0]!;
          this.infraMap[idx] = code[1]!;
          this.facilities.push({
            type: p.kind === "FARM" ? "FARM" : p.kind === "CAMP" ? "LOGGING_CAMP" : p.kind === "OUTPOST" ? "WATCHTOWER" : "MINE",
            typology: p.kind,
            name: `${burg.name || "Burg"} ${label[p.kind] || p.kind}`,
            rx: p.rx,
            ry: p.ry,
            workerCount: 12,
          });
        }
        // Outposts are joined to the road network by trails.
        for (const p of storedPlots) {
          if (p.kind !== "OUTPOST") continue;
          let bestRoadIdx = -1;
          let minRoadDist = Infinity;
          roadCoords.forEach(rIdx => {
            const d = Math.hypot((rIdx % this.w) - p.rx, Math.floor(rIdx / this.w) - p.ry);
            if (d < minRoadDist) { minRoadDist = d; bestRoadIdx = rIdx; }
          });
          if (bestRoadIdx !== -1) drawOrganicRoad(p.rx, p.ry, bestRoadIdx % this.w, Math.floor(bestRoadIdx / this.w), 1, true);
        }
      } else {

      // B. Organic Burg Settlement Footprint (Riverine ribbon, Road ribbon, and contoured sprawl)
      const isPort = Boolean(burg.port);
      const isRiverine = isPort || riverCoords.size > 0;
      const targetSettlementCells = tier >= 3 ? 180 : tier === 2 ? 85 : 30;

      // Score each cell for urban sprawl suitability
      const candidateCells: Array<{ idx: number; x: number; y: number; score: number; dist: number; distToRoad: number; distToWater: number }> = [];

      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const idx = y * this.w + x;
          if (riverCoords.has(idx) || (this.elevationMap[idx] ?? 50) < 20) continue;

          const dx = x - cx;
          const dy = y - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > baseRadius * 2.2) continue;

          // Compute distance to nearest road and water
          let minDistToRoad = 999;
          roadCoords.forEach(rIdx => {
            const rx = rIdx % this.w, ry = Math.floor(rIdx / this.w);
            const d = Math.hypot(rx - x, ry - y);
            if (d < minDistToRoad) minDistToRoad = d;
          });

          let minDistToWater = 999;
          if (riverCoords.size > 0) {
            riverCoords.forEach(wIdx => {
              const wx = wIdx % this.w, wy = Math.floor(wIdx / this.w);
              const d = Math.hypot(wx - x, wy - y);
              if (d < minDistToWater) minDistToWater = d;
            });
          }

          const localEle = this.elevationMap[idx] ?? 50;
          const eleSlope = Math.abs(localEle - centerEle);
          if (eleSlope > 18) continue; // Uninhabitable sheer cliff

          // Affinity boosts: strong along roads, strong along water if river/port
          const roadAffinity = minDistToRoad <= 1 ? 2.5 : minDistToRoad <= 2 ? 1.5 : minDistToRoad <= 3 ? 0.8 : 0;
          const waterAffinity = (isRiverine && minDistToWater <= 2) ? 2.2 : (minDistToWater <= 1 ? 1.0 : 0);

          // Noise perturbation for organic perimeter
          const noise = burgNoise.noise2D(x * 0.14, y * 0.14) * 1.5 + burgNoise.noise2D(x * 0.28, y * 0.28) * 0.8;

          // Score: distance decay from center, boosted along road and river axes
          const score = (100 - dist * 3.5) + (roadAffinity * 18) + (waterAffinity * 16) + (noise * 12) - (eleSlope * 2.5);
          candidateCells.push({ idx, x, y, score, dist, distToRoad: minDistToRoad, distToWater: minDistToWater });
        }
      }

      candidateCells.sort((a, b) => b.score - a.score);
      const chosenBurgCells = candidateCells.slice(0, targetSettlementCells);

      for (const cell of chosenBurgCells) {
        this.mapData[cell.idx] = 4; // Burg Settlement
        this.infraMap[cell.idx] = 1;

        // Classify Ward according to functional zones
        if (cell.distToWater <= 2 && isRiverine) {
          this.wardMap[cell.idx] = 'WATERFRONT';
        } else if (cell.dist <= 3) {
          this.wardMap[cell.idx] = 'CITADEL';
        } else if (cell.distToRoad <= 1 && cell.dist <= 7) {
          this.wardMap[cell.idx] = 'MARKET';
        } else if (cell.distToRoad <= 2 && cell.dist <= 14) {
          this.wardMap[cell.idx] = 'ARTISAN';
        } else if (cell.y < cy - 2 && cell.x > cx + 2) {
          this.wardMap[cell.idx] = 'TEMPLE';
        } else {
          this.wardMap[cell.idx] = 'RESIDENTIAL';
        }
      }

      // Ensure center core (cx, cy) is always marked and is Citadel
      const centerIdx = cy * this.w + cx;
      if (!riverCoords.has(centerIdx)) {
        this.mapData[centerIdx] = 4;
        this.infraMap[centerIdx] = 1;
        this.wardMap[centerIdx] = 'CITADEL';
      }

      // Authentically map facilities 1:1 to demographic citizens (12:1 worker ratio baseline)
      const citizens: any[] = this.globalData.citizens || [];
      const foodWorkers = citizens.filter(c =>
        ['Farmer', 'Herder', 'Miller', 'Fisherman', 'Orchardist', 'Brewer', 'Baker', 'Peasant'].includes(c.profession) ||
        (c.workplace_type && ['FARM', 'MILL', 'GRANARY', 'PASTURE', 'ORCHARD'].includes(String(c.workplace_type).toUpperCase()))
      );
      const woodWorkers = citizens.filter(c =>
        ['Forester', 'Lumberjack', 'Woodcutter', 'Carpenter', 'Sawyer'].includes(c.profession) ||
        (c.workplace_type && ['LUMBER_CAMP', 'FOREST', 'SAWMILL'].includes(String(c.workplace_type).toUpperCase()))
      );
      const oreWorkers = citizens.filter(c =>
        ['Miner', 'Quarryman', 'Smelter', 'Blacksmith', 'Stonecutter', 'Mason'].includes(c.profession) ||
        (c.workplace_type && ['MINE', 'QUARRY', 'SMELTER', 'FORGE'].includes(String(c.workplace_type).toUpperCase()))
      );
      const guardWorkers = citizens.filter(c =>
        ['Guard', 'Watchman', 'Soldier', 'Scout', 'Sentinel', 'Sergeant', 'Captain'].includes(c.profession) ||
        (c.workplace_type && ['BARRACKS', 'WATCHTOWER', 'GATEHOUSE', 'GARRISON'].includes(String(c.workplace_type).toUpperCase()))
      );
      const fallbackWorkers = citizens.filter(c => !foodWorkers.includes(c) && !woodWorkers.includes(c) && !oreWorkers.includes(c) && !guardWorkers.includes(c));

      const usedCitizenIds = new Set<number>();
      const assignCitizenWorker = (primaryPool: any[], defaultRole: string): any => {
        let cand = primaryPool.find(c => !usedCitizenIds.has(c.citizen_id));
        if (!cand) {
          cand = fallbackWorkers.find(c => !usedCitizenIds.has(c.citizen_id));
        }
        if (!cand && citizens.length > 0) {
          cand = citizens[usedCitizenIds.size % citizens.length];
        }
        if (cand) {
          usedCitizenIds.add(cand.citizen_id);
          return cand;
        }
        return null;
      };

      // C. Strategic Outposts Placed at Tactical Choke Points (Border Gates, Peaks, River Crossings)
      const targetOutposts = tier >= 3 ? 3 : 2;
      const chosenOutposts: Array<{ rx: number; ry: number; name: string; typology: string }> = [];

      // 1. Border Road Egress Gatehouse
      let borderGateCand: { rx: number; ry: number; dist: number } | null = null;
      let maxRoadDist = 0;
      roadCoords.forEach(idx => {
        const x = idx % this.w, y = Math.floor(idx / this.w);
        const dist = Math.hypot(x - cx, y - cy);
        if (dist >= 36 && dist <= 47 && x >= 4 && x <= 95 && y >= 4 && y <= 95) {
          if (dist > maxRoadDist) {
            maxRoadDist = dist;
            borderGateCand = { rx: x, ry: y, dist };
          }
        }
      });
      if (borderGateCand) {
        chosenOutposts.push({
          rx: (borderGateCand as any).rx,
          ry: (borderGateCand as any).ry,
          name: `${burg.name || 'Burg'} Curtain Gate Bastion`,
          typology: "CURTAIN_GATE_BASTION"
        });
      }

      // 2. High Elevation Overlook Peak
      let peakCand: { rx: number; ry: number; ele: number } | null = null;
      let maxEle = 0;
      for (let y = 8; y < this.h - 8; y += 2) {
        for (let x = 8; x < this.w - 8; x += 2) {
          const idx = y * this.w + x;
          const dist = Math.hypot(x - cx, y - cy);
          if (dist >= 20 && dist <= 45 && !riverCoords.has(idx) && this.mapData[idx] !== 4) {
            const ele = this.elevationMap[idx] ?? 50;
            if (ele > maxEle && ele >= 60) {
              const tooClose = chosenOutposts.some(op => Math.hypot(op.rx - x, op.ry - y) < 18);
              if (!tooClose) {
                maxEle = ele;
                peakCand = { rx: x, ry: y, ele };
              }
            }
          }
        }
      }
      if (peakCand && chosenOutposts.length < targetOutposts) {
        chosenOutposts.push({
          rx: (peakCand as any).rx,
          ry: (peakCand as any).ry,
          name: `${burg.name || 'Burg'} Hilltop Signal Spire`,
          typology: "HILLTOP_SIGNAL_SPIRE"
        });
      }

      // 3. Fallback: River Crossing or Forest Palisade Redoubt
      if (chosenOutposts.length < targetOutposts) {
        const fallbackTypology = riverCoords.size > 0 ? "MOATED_BLOCKHOUSE" : "PALISADE_REDOUBT";
        for (const idx of Array.from(roadCoords)) {
          const x = idx % this.w, y = Math.floor(idx / this.w);
          const dist = Math.hypot(x - cx, y - cy);
          if (dist >= 22 && dist <= 42) {
            const tooClose = chosenOutposts.some(op => Math.hypot(op.rx - x, op.ry - y) < 18);
            if (!tooClose) {
              chosenOutposts.push({
                rx: x,
                ry: y,
                name: `${burg.name || 'Burg'} ${fallbackTypology === "MOATED_BLOCKHOUSE" ? "Moated Blockhouse" : "Palisade Redoubt"}`,
                typology: fallbackTypology
              });
              break;
            }
          }
        }
      }

      // Stamp and push outposts with varied footprints
      for (let i = 0; i < chosenOutposts.length; i++) {
        const op = chosenOutposts[i];
        if (!op) continue;
        const assignedGuard = assignCitizenWorker(guardWorkers, 'Frontier Watchman');
        const facilityName = assignedGuard?.name
          ? `${assignedGuard.name}'s ${op.name.split(' ').slice(1).join(' ')}`
          : op.name;

        const stampRadius = op.typology === "CURTAIN_GATE_BASTION" ? 1 : 0;
        for (let dy = -stampRadius; dy <= stampRadius; dy++) {
          for (let dx = -stampRadius; dx <= stampRadius; dx++) {
            const idx = (op.ry + dy) * this.w + (op.rx + dx);
            if (!riverCoords.has(idx)) {
              this.mapData[idx] = 12; // Watchtower Outpost
              this.infraMap[idx] = 6;
            }
          }
        }
        this.facilities.push({
          type: 'WATCHTOWER',
          typology: op.typology,
          name: facilityName,
          rx: op.rx,
          ry: op.ry,
          citizenId: assignedGuard?.citizen_id,
          citizenName: assignedGuard?.name,
          citizenProfession: assignedGuard?.profession || 'Frontier Watchman',
          workerCount: assignedGuard?.unit_size || 12
        });
      }

      // D. Arable Farmlands & Croplands Clustered in Fertile Agrarian Valleys
      const farmTypologies = ["STRASSENDORF", "VIERKANTHOF", "RUNDLING", "EINZELHOF"] as const;
      const farmCandidates: Array<{ rx: number; ry: number; score: number }> = [];
      for (let y = 8; y < this.h - 8; y += 3) {
        for (let x = 8; x < this.w - 8; x += 3) {
          const idx = y * this.w + x;
          const dist = Math.hypot(x - cx, y - cy);
          if (dist > baseRadius + 3 && dist < 45 && !riverCoords.has(idx) && this.mapData[idx] !== 4) {
            const ele = this.elevationMap[idx] ?? 50;
            const veg = this.vegetationMap[idx] ?? 0.3;
            if (ele >= 20 && ele <= 60 && veg >= 0.25) {
              const nearRiver = riverCoords.size > 0 && Array.from(riverCoords).some(rIdx => {
                const rrx = rIdx % this.w, rry = Math.floor(rIdx / this.w);
                return Math.hypot(rrx - x, rry - y) < 8;
              });
              const score = veg * 50 + (nearRiver ? 30 : 0) - Math.abs(ele - 38);
              farmCandidates.push({ rx: x, ry: y, score });
            }
          }
        }
      }

      farmCandidates.sort((a, b) => b.score - a.score);
      const chosenFarms: Array<{ rx: number; ry: number }> = [];
      const farmCount = tier >= 3 ? 5 : tier === 2 ? 4 : 2;

      for (const cand of farmCandidates) {
        if (chosenFarms.length >= farmCount) break;
        const tooClose = chosenFarms.some(f => Math.hypot(f.rx - cand.rx, f.ry - cand.ry) < 12) ||
          chosenOutposts.some(op => Math.hypot(op.rx - cand.rx, op.ry - cand.ry) < 8);
        if (!tooClose) chosenFarms.push(cand);
      }

      for (let f = 0; f < chosenFarms.length; f++) {
        const farm = chosenFarms[f];
        if (!farm) continue;
        const typology = farmTypologies[f % farmTypologies.length];
        const assignedFarmer = assignCitizenWorker(foodWorkers, 'Master Farmer');
        const typologyLabel = typology === "STRASSENDORF" ? "Linear Ribbon Farmstead" :
          typology === "VIERKANTHOF" ? "Courtyard Farmstead" :
            typology === "RUNDLING" ? "Circular Rundling Croft" : "Homestead Byre";
        const facilityName = assignedFarmer?.name
          ? `${assignedFarmer.name}'s ${typologyLabel}`
          : `${burg.name || 'Burg'} ${typologyLabel}`;

        const fw = typology === "STRASSENDORF" ? 2 : 1;
        const fh = typology === "STRASSENDORF" ? 1 : 1;
        for (let dy = -fh; dy <= fh; dy++) {
          for (let dx = -fw; dx <= fw; dx++) {
            const cIdx = (farm.ry + dy) * this.w + (farm.rx + dx);
            if (this.mapData[cIdx] !== 4 && this.mapData[cIdx] !== 5 && !riverCoords.has(cIdx)) {
              this.mapData[cIdx] = 9; // Farmstead / Cropland
              this.infraMap[cIdx] = 48;
            }
          }
        }

        // Connect farm to the closest road point via rustic trail
        let bestRoadIdx = -1;
        let minRoadDist = Infinity;
        roadCoords.forEach(rIdx => {
          const rrx = rIdx % this.w, rry = Math.floor(rIdx / this.w);
          const d = Math.hypot(rrx - farm.rx, rry - farm.ry);
          if (d < minRoadDist) { minRoadDist = d; bestRoadIdx = rIdx; }
        });
        if (bestRoadIdx !== -1) {
          const brX = bestRoadIdx % this.w, brY = Math.floor(bestRoadIdx / this.w);
          drawOrganicRoad(farm.rx, farm.ry, brX, brY, 1, true);
        }

        this.facilities.push({
          type: 'FARM',
          typology,
          name: facilityName,
          rx: farm.rx,
          ry: farm.ry,
          citizenId: assignedFarmer?.citizen_id,
          citizenName: assignedFarmer?.name,
          citizenProfession: assignedFarmer?.profession || 'Master Farmer',
          workerCount: assignedFarmer?.unit_size || 12
        });
      }

      // E. Timber Logging Camps (Placed Inside Actual Dense Forest Pockets)
      const loggingTypologies = ["RIVER_FLUME_SAWMILL", "FELLING_STATION", "CHARCOAL_BURNER", "CANOPY_SHINGLE_MILL"] as const;
      const loggingCandidates: Array<{ rx: number; ry: number; score: number }> = [];
      for (let y = 6; y < this.h - 6; y += 3) {
        for (let x = 6; x < this.w - 6; x += 3) {
          const idx = y * this.w + x;
          const dist = Math.hypot(x - cx, y - cy);
          if (dist > baseRadius + 4 && dist < 46 && !riverCoords.has(idx) && this.mapData[idx] !== 4) {
            const veg = this.vegetationMap[idx] ?? 0;
            if (veg > 0.55) {
              loggingCandidates.push({ rx: x, ry: y, score: veg });
            }
          }
        }
      }

      loggingCandidates.sort((a, b) => b.score - a.score);
      const chosenLogging: Array<{ rx: number; ry: number }> = [];
      const targetLogging = tier >= 3 ? 2 : 1;

      for (const cand of loggingCandidates) {
        if (chosenLogging.length >= targetLogging) break;
        const tooClose = chosenLogging.some(l => Math.hypot(l.rx - cand.rx, l.ry - cand.ry) < 16) ||
          chosenFarms.some(f => Math.hypot(f.rx - cand.rx, f.ry - cand.ry) < 10);
        if (!tooClose) chosenLogging.push(cand);
      }

      for (let i = 0; i < chosenLogging.length; i++) {
        const camp = chosenLogging[i];
        if (!camp) continue;
        const typology = loggingTypologies[i % loggingTypologies.length];
        const assignedLogger = assignCitizenWorker(woodWorkers, 'Logging Foreman');
        const typologyLabel = typology === "RIVER_FLUME_SAWMILL" ? "Flume Sawmill" :
          typology === "FELLING_STATION" ? "Timber Felling Camp" :
            typology === "CHARCOAL_BURNER" ? "Charcoal Burner Mound" : "Canopy Shingle Mill";
        const facilityName = assignedLogger?.name
          ? `${assignedLogger.name}'s ${typologyLabel}`
          : `${burg.name || 'Burg'} ${typologyLabel}`;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const idx = (camp.ry + dy) * this.w + (camp.rx + dx);
            this.mapData[idx] = 10; // Timber Logging Camp
            this.infraMap[idx] = 24;
          }
        }

        let bestRoadIdx = -1;
        let minRoadDist = Infinity;
        roadCoords.forEach(rIdx => {
          const rrx = rIdx % this.w, rry = Math.floor(rIdx / this.w);
          const d = Math.hypot(rrx - camp.rx, rry - camp.ry);
          if (d < minRoadDist) { minRoadDist = d; bestRoadIdx = rIdx; }
        });
        if (bestRoadIdx !== -1) {
          const brX = bestRoadIdx % this.w, brY = Math.floor(bestRoadIdx / this.w);
          drawOrganicRoad(camp.rx, camp.ry, brX, brY, 1, true);
        }

        this.facilities.push({
          type: 'LOGGING_CAMP',
          typology,
          name: facilityName,
          rx: camp.rx,
          ry: camp.ry,
          citizenId: assignedLogger?.citizen_id,
          citizenName: assignedLogger?.name,
          citizenProfession: assignedLogger?.profession || 'Logging Foreman',
          workerCount: assignedLogger?.unit_size || 12
        });
      }

      // F. Mountain Mines & Stone Quarries (Placed at Real Mineral Crags & Exposed Rock)
      const mineTypologies = ["GRANITE_QUARRY", "DRIFT_ADIT_MINE", "FOUNDRY_SMELTER", "ALLUVIAL_STREAM_PANNING"] as const;
      const mineCandidates: Array<{ rx: number; ry: number; score: number }> = [];
      for (let y = 6; y < this.h - 6; y += 3) {
        for (let x = 6; x < this.w - 6; x += 3) {
          const idx = y * this.w + x;
          const dist = Math.hypot(x - cx, y - cy);
          if (dist > baseRadius + 4 && dist < 46 && !riverCoords.has(idx) && this.mapData[idx] !== 4) {
            const ele = this.elevationMap[idx] ?? 0;
            if (ele > 62 || this.mapData[idx] === 8) {
              mineCandidates.push({ rx: x, ry: y, score: ele });
            }
          }
        }
      }

      mineCandidates.sort((a, b) => b.score - a.score);
      const chosenMines: Array<{ rx: number; ry: number }> = [];
      const targetMines = tier >= 3 ? 2 : 1;

      for (const cand of mineCandidates) {
        if (chosenMines.length >= targetMines) break;
        const tooClose = chosenMines.some(m => Math.hypot(m.rx - cand.rx, m.ry - cand.ry) < 18);
        if (!tooClose) chosenMines.push(cand);
      }

      for (let i = 0; i < chosenMines.length; i++) {
        const mine = chosenMines[i];
        if (!mine) continue;
        const typology = mineTypologies[i % mineTypologies.length];
        const assignedMiner = assignCitizenWorker(oreWorkers, 'Quarry Overseer');
        const typologyLabel = typology === "GRANITE_QUARRY" ? "Granite Quarry" :
          typology === "DRIFT_ADIT_MINE" ? "Drift Adit Mine" :
            typology === "FOUNDRY_SMELTER" ? "Foundry Smelter" : "Alluvial Stream Dig";
        const facilityName = assignedMiner?.name
          ? `${assignedMiner.name}'s ${typologyLabel}`
          : `${burg.name || 'Burg'} ${typologyLabel}`;

        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const idx = (mine.ry + dy) * this.w + (mine.rx + dx);
            this.mapData[idx] = 11; // Mine / Quarry
            this.infraMap[idx] = 12;
          }
        }

        let bestRoadIdx = -1;
        let minRoadDist = Infinity;
        roadCoords.forEach(rIdx => {
          const rrx = rIdx % this.w, rry = Math.floor(rIdx / this.w);
          const d = Math.hypot(rrx - mine.rx, rry - mine.ry);
          if (d < minRoadDist) { minRoadDist = d; bestRoadIdx = rIdx; }
        });
        if (bestRoadIdx !== -1) {
          const brX = bestRoadIdx % this.w, brY = Math.floor(bestRoadIdx / this.w);
          drawOrganicRoad(mine.rx, mine.ry, brX, brY, 1, true);
        }

        this.facilities.push({
          type: 'MINE',
          typology,
          name: facilityName,
          rx: mine.rx,
          ry: mine.ry,
          citizenId: assignedMiner?.citizen_id,
          citizenName: assignedMiner?.name,
          citizenProfession: assignedMiner?.profession || 'Quarry Overseer',
          workerCount: assignedMiner?.unit_size || 12
        });
      }
      }
    }

    // 2b. A town under the sea (macro/aquatic): domes, kelp beds, fish pens and sea-floor quarries where the sim
    // placed them (regionalPlots, on the sea floor), joined by current roads: lanes of steady current that the
    // town's couriers ride, out toward the old shore and its neighbours. Tile codes 13–17 (observer/RegionMap.tsx).
    if (burg && isGlobalWater && String(burg.settlement_type || "") === "UNDERSEA") {
      const cx = Math.floor(this.w / 2);
      const cy = Math.floor(this.h / 2);
      const SEA = { DOME: 13, KELP: 14, PENS: 15, QUARRY: 16, CURRENT: 17 };
      const paintCurrent = (x1: number, y1: number) => {
        let x = cx;
        let y = cy;
        for (let step = 0; step < 220 && Math.hypot(x - x1, y - y1) > 1.2; step++) {
          const d = Math.hypot(x1 - x, y1 - y) || 1;
          const nx = (x1 - x) / d;
          const ny = (y1 - y) / d;
          const sway = roadNoise.noise2D(x * 0.05, y * 0.05) * 0.8;
          x += nx - ny * sway * 0.4;
          y += ny + nx * sway * 0.4;
          const px = Math.round(x);
          const py = Math.round(y);
          if (px < 0 || px >= this.w || py < 0 || py >= this.h) break;
          const idx = py * this.w + px;
          // Currents run through water only; where the lane crosses a shoal or island it breaks.
          if (this.mapData[idx] !== 3 && this.mapData[idx] !== SEA.CURRENT) continue;
          this.mapData[idx] = SEA.CURRENT;
          this.infraMap[idx] = 2;
          roadCoords.add(idx);
        }
      };
      // Toward the shore first (land neighbours), then the open water; at most three lanes, well apart.
      const lanes: number[] = [];
      const byShore = [...neighbors].sort((a, b) => Number(isWaterBiome(a.biome)) - Number(isWaterBiome(b.biome)) || a.id - b.id);
      for (const n of byShore) {
        if (lanes.length >= ((burg.urban_tier || 1) >= 3 ? 3 : 2)) break;
        if (lanes.some((a) => { let diff = Math.abs(a - n.angle); if (diff > Math.PI) diff = Math.PI * 2 - diff; return diff < 1.0; })) continue;
        lanes.push(n.angle);
      }
      if (lanes.length === 0) lanes.push(Math.PI);
      for (const ang of lanes) {
        paintCurrent(Math.max(1, Math.min(this.w - 2, Math.round(cx + Math.cos(ang) * 48))), Math.max(1, Math.min(this.h - 2, Math.round(cy + Math.sin(ang) * 48))));
      }
      const storedPlots: Array<{ rx: number; ry: number; kind: string }> = Array.isArray(this.globalData.plots) ? this.globalData.plots : [];
      const label: Record<string, string> = { FARM: "Kelp Beds", CAMP: "Fish Pens", QUARRY: "Coral & Stone Cutters", MINE: "Sea-floor Mine", OUTPOST: "Watch-buoy" };
      for (const p of storedPlots) {
        if (p.rx < 0 || p.rx >= this.w || p.ry < 0 || p.ry >= this.h) continue;
        const idx = p.ry * this.w + p.rx;
        if (p.kind === "DISTRICT") {
          this.mapData[idx] = SEA.DOME;
          this.infraMap[idx] = 1;
          const d = Math.hypot(p.rx - cx, p.ry - cy);
          this.wardMap[idx] = d <= 1.5 ? "CITADEL" : roadCoords.has(idx) ? "MARKET" : "RESIDENTIAL";
          continue;
        }
        const code = p.kind === "FARM" ? [SEA.KELP, 48] : p.kind === "CAMP" ? [SEA.PENS, 24] : p.kind === "OUTPOST" ? [12, 6] : [SEA.QUARRY, 12];
        this.mapData[idx] = code[0]!;
        this.infraMap[idx] = code[1]!;
        this.facilities.push({
          type: p.kind === "FARM" ? "FARM" : p.kind === "CAMP" ? "LOGGING_CAMP" : p.kind === "OUTPOST" ? "WATCHTOWER" : "MINE",
          typology: p.kind,
          name: `${burg.name || "Burg"} ${label[p.kind] || p.kind}`,
          rx: p.rx,
          ry: p.ry,
          workerCount: 12,
        });
      }
      // The town's heart: a dome at the centre, even before its districts are placed.
      const centerIdx = cy * this.w + cx;
      this.mapData[centerIdx] = SEA.DOME;
      this.infraMap[centerIdx] = 1;
      this.wardMap[centerIdx] = "CITADEL";
    }

    // 3. Highways for non-burg transit cells: Organic curving highway connecting across neighbors
    const hasHighway = routes.some((r: string) =>
      r.includes('Highway') || r.includes('Road') || r.includes('Artery') ||
      r.includes('Way') || (r.includes('Route') && !r.includes('Smuggler'))
    );
    if (!burg && hasHighway && !isGlobalWater) {
      const landNeighbors = neighbors.filter(n => !isWaterBiome(n.biome) && n.elevation >= 20);
      let entryX = 2, entryY = 50;
      let exitX = 97, exitY = 50;
      if (landNeighbors.length >= 2 && landNeighbors[0] && landNeighbors[1]) {
        entryX = Math.max(1, Math.min(98, Math.round(50 + Math.cos(landNeighbors[0].angle) * 48)));
        entryY = Math.max(1, Math.min(98, Math.round(50 + Math.sin(landNeighbors[0].angle) * 48)));
        exitX = Math.max(1, Math.min(98, Math.round(50 + Math.cos(landNeighbors[1].angle) * 48)));
        exitY = Math.max(1, Math.min(98, Math.round(50 + Math.sin(landNeighbors[1].angle) * 48)));
      }
      drawOrganicRoad(entryX, entryY, exitX, exitY, 2, false);
    }

    // 4. Smuggler Routes: 1-cell covert winding trail
    if (routes.includes("Smuggler Route") && !isGlobalWater) {
      for (let y = 0; y < this.h; y++) {
        const wiggle = Math.floor(Math.sin(y * 0.12) * 8);
        const px = Math.floor(this.w / 4) + wiggle;
        if (px >= 0 && px < this.w) {
          const idx = y * this.w + px;
          if (this.mapData[idx] === 0 || this.mapData[idx] === 1) {
            this.mapData[idx] = 6;
            this.infraMap[idx] = 4;
          }
        }
      }
    }

    // 5. POI / Sacred Temple
    if (features.poi && !isGlobalWater) {
      const cx = Math.floor(this.w / 2);
      const cy = Math.floor(this.h / 2);
      this.infraMap[cy * this.w + cx] = 8;
      this.mapData[cy * this.w + cx] = 7;
      for (let y = cy - 4; y <= cy + 4; y++) {
        for (let x = cx - 4; x <= cx + 4; x++) {
          if (x === cx && y === cy) continue;
          if (Math.hypot(x - cx, y - cy) <= 4) {
            const idx = y * this.w + x;
            this.infraMap[idx] = 16;
            this.mapData[idx] = 7;
          }
        }
      }
    }
  }

  public getBiomeLabel(bId?: number): string {
    const id = bId !== undefined ? bId : (Number(this.globalData.terrain?.biome) || 4);
    const names: Record<number, string> = {
      0: "Marine Ocean",
      1: "Hot Desert",
      2: "Cold Desert",
      3: "Savanna",
      4: "Grassland",
      5: "Tropical Seasonal Forest",
      6: "Temperate Deciduous Forest",
      7: "Tropical Rainforest",
      8: "Temperate Rainforest",
      9: "Taiga",
      10: "Tundra",
      11: "Glacier",
      12: "Wetland",
      13: "Bridge City",
      14: "Chaos"
    };
    return names[id] || "Wilderness";
  }

  private spawnAgents() {
    if (Array.isArray(this.globalData?.entityAgents) && this.globalData.entityAgents.length > 0) {
      this.agents = this.globalData.entityAgents.map((a: any, idx: number) => ({
        id: Number(a.id ?? idx + 1),
        type: String(a.type || "Resident"),
        speciesName: String(a.speciesName || a.role || "Citizen"),
        category: String(a.category || "Entity"),
        color: String(a.color || "#38bdf8"),
        speed: Number(a.speed ?? 1),
        disposition: Number(a.disposition ?? 0),
        rx: Number(a.rx ?? 50),
        ry: Number(a.ry ?? 50),
        targetRx: Number(a.targetRx ?? a.rx ?? 50),
        targetRy: Number(a.targetRy ?? a.ry ?? 50),
        x: Number(a.rx ?? 50),
        y: Number(a.ry ?? 50),
        tx: Number(a.targetRx ?? a.rx ?? 50),
        ty: Number(a.targetRy ?? a.ry ?? 50),
      }));
      this.agentIdCounter = this.agents.length;
      return;
    }

    const centerEle = Number(this.globalData.terrain?.elevation) || 50;
    const bIdNum = Number(this.globalData.terrain?.biome) || 4;
    const isGlobalWater = centerEle < 20 || [0, 13, 14, 15, 16, 17, 19].includes(bIdNum);
    if (isGlobalWater) return;

    const nextRand = mulberry32(hashSeed(`reg-spawn:${this.cellId}:${this.globalData?.seed || "ostraka"}`));

    const pickLandCoord = () => {
      let rx = Math.floor(nextRand() * 88) + 6;
      let ry = Math.floor(nextRand() * 88) + 6;
      for (let tries = 0; tries < 30; tries++) {
        if (this.mapData[ry * this.w + rx] !== 3) break;
        rx = Math.floor(nextRand() * 88) + 6;
        ry = Math.floor(nextRand() * 88) + 6;
      }
      return { rx, ry };
    };

    const bId = String(this.globalData.terrain?.biome || 4);
    const ecologyTable: Record<string, { predators: string[]; prey: string[]; flora: string[] }> = {
      "1": { predators: ["Dune Scythe-Beetle", "Sun-Stalker Vulture"], prey: ["Sand Gazelle", "Spiny Horn-Lizard"], flora: ["Spire Cactus", "Sun-Root"] },
      "2": { predators: ["Grave Skink", "Frost-Fang Jackal"], prey: ["Scree Marmot", "Barren Hare"], flora: ["Brittle Scrub", "Salt Lichen"] },
      "3": { predators: ["Plains Hyena", "Prideland Lion"], prey: ["Savanna Zebra", "Steppe Antelope"], flora: ["Golden Baobab", "Tuft Grass"] },
      "4": { predators: ["Steppe Wolf", "Prairie Falcon"], prey: ["Great Prairie Elk", "Field Hare"], flora: ["Sweet Clover", "Wild Rye"] },
      "5": { predators: ["Emerald Stalker", "Venom Adder"], prey: ["Canopy Macaw", "Tree Glider"], flora: ["Orchid Pod", "Liana Vine"] },
      "6": { predators: ["Shadow Timber-Wolf", "Grizzled Briar Bear"], prey: ["Great Antler Stag", "Spotted Doe"], flora: ["Silverleaf Fern", "Ironwood Nut"] },
      "7": { predators: ["Jaguar", "Emerald Stalker"], prey: ["Capybara", "Tree Glider"], flora: ["Liana Vine", "Fern Tree"] },
      "8": { predators: ["Shadow Timber-Wolf", "Briar Bear"], prey: ["Great Antler Stag", "Spotted Doe"], flora: ["Silverleaf Fern", "Ironwood Nut"] },
      "9": { predators: ["Ice-Mane Worg", "Frost Lynx"], prey: ["Northern Caribou", "Snowshoe Hare"], flora: ["Pine-Sap Lichen", "Bog Cranberry"] },
      "10": { predators: ["Glacial Bear", "White-Fang Fox"], prey: ["Tundra Reindeer", "Lichen Grouse"], flora: ["Cotton Grass", "Frost Moss"] },
      "11": { predators: ["Frost Wyrmling", "Crag Stalker"], prey: ["Snow Beaver", "Ice Gull"], flora: ["Cryo-Spore", "Deep Ice Fern"] },
      "12": { predators: ["Bog Stalker", "Mire Crocodile"], prey: ["Crested Marsh Elk", "Reed Heron"], flora: ["Fluorescent Bog Lichen", "Sweet-Water Reed"] },
      "18": { predators: ["Chaos Hound", "Void Stalker"], prey: ["Twisted Elk", "Blight Hare"], flora: ["Warp Lichen", "Aether Tendril"] }
    };
    const eco = ecologyTable[bId] || ecologyTable["4"] || {
      predators: ["Steppe Wolf", "Prairie Falcon"],
      prey: ["Great Prairie Elk", "Field Hare"],
      flora: ["Sweet Clover", "Wild Rye"]
    };

    const spawn = (type: string, speciesName: string, category: string, color: string, speedCells: number, count: number, disposition: number) => {
      for (let i = 0; i < count; i++) {
        const start = pickLandCoord();
        const target = pickLandCoord();

        this.agents.push({
          id: ++this.agentIdCounter,
          type,
          speciesName,
          category,
          color,
          speed: speedCells, // Discrete cells per day/tick
          disposition,
          rx: start.rx,
          ry: start.ry,
          targetRx: target.rx,
          targetRy: target.ry,
          x: start.rx,
          y: start.ry,
          tx: target.rx,
          ty: target.ry
        });
      }
    };

    // Trophic Fauna: Overland herds and packs scaled from sim_cells ecology
    const dbPrey = Number(this.globalData.terrain?.eco_prey ?? 40);
    const dbPred = Number(this.globalData.terrain?.eco_predators ?? 15);
    const totalPreyHerds = Math.max(0, Math.min(8, Math.round(dbPrey / 15)));
    const totalPredPacks = Math.max(0, Math.min(5, Math.round(dbPred / 12)));

    for (let i = 0; i < totalPreyHerds; i++) {
      const preyName = eco.prey[i % eco.prey.length] || "Wild Game";
      spawn("Prey", `${preyName} Herd`, "Wild Fauna Herd", "#22c55e", 1, 1, 0);
    }
    for (let i = 0; i < totalPredPacks; i++) {
      const predName = eco.predators[i % eco.predators.length] || "Apex Predator";
      spawn("Predator", `${predName} Pack`, "Apex Predator Pack", "#ef4444", 2, 1, -2);
    }

    const burg = this.globalData.burg;
    const faction = this.globalData.factionName || "Frontier Sovereignty";

    if (!burg || burg.pop_null === 0) {
      if (nextRand() < 0.3) spawn("Refugees", "Displaced Wanderers", "Wayfarer", "#94a3b8", 1, 2, 1);
      if (nextRand() < 0.2) spawn("Hermit", "Frontier Hermit", "Wayfarer", "#d97706", 1, 1, 0);
      if (nextRand() < 0.3) spawn("Trapper", "Wilderness Trapper", "Hunter", "#854d0e", 1, 2, 0);
    }

    const features = this.globalData.features || {};
    const routes: string[] = features.routes || [];
    const hasHighway = routes.some((r: string) =>
      r.includes("Highway") || r.includes("Road") || r.includes("Artery") ||
      r.includes("Way") || (r.includes("Route") && !r.includes("Smuggler"))
    );

    if (routes.includes("Smuggler Route")) {
      spawn("Smuggler", "Shadow Courier", "Outlaw", "#a855f7", 2, 2, -1);
    }
    if (hasHighway || burg) {
      spawn("Merchant", "Caravan Master", "Trader", "#f59e0b", 1, 1, 1);
      spawn("DraftBeast", "Caravan Pack-Beast", "Trader", "#d97706", 1, 1, 0);
      spawn("Patrol", `${faction} Vanguard`, "Sovereign Guard", "#3b82f6", 1, 2, 0);
      if (nextRand() < 0.35) spawn("Pilgrim", "Monastic Wayfarer", "Devotee", "#38bdf8", 1, 2, 1);
      if (nextRand() < 0.25) spawn("Scholar", "Wandering Naturalist", "Scholar", "#6366f1", 1, 1, 1);
    }
    if (nextRand() < 0.15) spawn("Anomaly", "Eldritch Rift-Entity", "Anomaly", "#ec4899", 1, 1, -2);

    // Cultists guard the POI temple
    if (features.poi) {
      spawn("Cultist", "Dragon-Seal Zealot", "Cultist", "#c026d3", 1, 3, -2);
      const cx = Math.floor(this.w / 2), cy = Math.floor(this.h / 2);
      this.agents.forEach(a => {
        if (a.type === 'Cultist') {
          a.rx = Math.max(5, Math.min(95, cx + (Math.floor(nextRand() * 9) - 4)));
          a.ry = Math.max(5, Math.min(95, cy + (Math.floor(nextRand() * 9) - 4)));
          a.x = a.rx; a.y = a.ry;
        }
      });
    }

    if (this.globalData.isWarzone) {
      spawn("Refugee", "War Refugee", "Refugee", "#94a3b8", 1, 4, 1);
      spawn("Bandit", "Desperate Raider", "Outlaw", "#e11d48", 2, 3, -2);
    }

    if (this.globalData.isFamine) {
      spawn("Cannibal", "Famine Marauder", "Outlaw", "#991b1b", 2, 3, -2);
    }

    // Spawn authentic workers stationed at the burg regional facilities
    if (burg && this.facilities.length > 0) {
      for (const fac of this.facilities) {
        if (fac.type === "FARM") {
          spawn("Farmer", fac.name, "Food Producer", "#eab308", 1, 1, 1);
          const ag = this.agents[this.agents.length - 1];
          if (ag) {
            ag.rx = fac.rx; ag.ry = fac.ry;
            ag.x = fac.rx; ag.y = fac.ry;
            ag.targetRx = fac.rx + (nextRand() < 0.5 ? 1 : -1);
            ag.targetRy = fac.ry + (nextRand() < 0.5 ? 1 : -1);
          }
        } else if (fac.type === "LOGGING_CAMP") {
          spawn("Woodsman", fac.name, "Resource Worker", "#854d0e", 1, 1, 0);
          const ag = this.agents[this.agents.length - 1];
          if (ag) {
            ag.rx = fac.rx; ag.ry = fac.ry;
            ag.x = fac.rx; ag.y = fac.ry;
            ag.targetRx = fac.rx; ag.targetRy = fac.ry;
          }
        } else if (fac.type === "MINE") {
          spawn("Miner", fac.name, "Resource Worker", "#64748b", 1, 1, 0);
          const ag = this.agents[this.agents.length - 1];
          if (ag) {
            ag.rx = fac.rx; ag.ry = fac.ry;
            ag.x = fac.rx; ag.y = fac.ry;
            ag.targetRx = fac.rx; ag.targetRy = fac.ry;
          }
        } else if (fac.type === "WATCHTOWER") {
          spawn("WatchGuard", fac.name, "Defense Guard", "#3b82f6", 1, 1, 1);
          const ag = this.agents[this.agents.length - 1];
          if (ag) {
            ag.rx = fac.rx; ag.ry = fac.ry;
            ag.x = fac.rx; ag.y = fac.ry;
            ag.targetRx = fac.rx; ag.targetRy = fac.ry;
          }
        }
      }
    }
  }

  /**
   * Discrete Simulation Step: Moves agents cell-by-cell in exact lockstep with master ticks (1 Tick = 1 Day).
   */
  public stepTick(currentTick: number) {
    const stepRng = mulberry32(hashSeed(`reg-step:${this.cellId}:${currentTick}`));
    for (const a of this.agents) {
      const dx = a.targetRx - a.rx;
      const dy = a.targetRy - a.ry;
      const dist = Math.hypot(dx, dy);

      if (dist <= 1.5) {
        // Destination cell reached: pick new target cell based on role
        if (a.type === 'Merchant' || a.type === 'DraftBeast') {
          // Travel north/south along highway (center 50)
          a.targetRx = 50 + (Math.floor(stepRng() * 3) - 1);
          a.targetRy = a.ry < 50 ? 92 : 8;
        } else if (a.type === 'Patrol') {
          // Patrol perimeter around burg
          const cx = 50, cy = 50;
          const angle = stepRng() * Math.PI * 2;
          const radius = 12 + Math.floor(stepRng() * 6);
          a.targetRx = Math.max(5, Math.min(95, Math.round(cx + Math.cos(angle) * radius)));
          a.targetRy = Math.max(5, Math.min(95, Math.round(cy + Math.sin(angle) * radius)));
        } else if (a.type === 'Predator') {
          // Stalk nearest prey within hunting range (25 cells)
          let nearestPrey: RegionAgent | null = null;
          let pDist = 25;
          for (const p of this.agents) {
            if (p.type === 'Prey') {
              const d = Math.hypot(p.rx - a.rx, p.ry - a.ry);
              if (d < pDist) { pDist = d; nearestPrey = p; }
            }
          }
          if (nearestPrey) {
            a.targetRx = nearestPrey.rx;
            a.targetRy = nearestPrey.ry;
          } else {
            a.targetRx = Math.max(5, Math.min(95, a.rx + Math.floor(stepRng() * 21 - 10)));
            a.targetRy = Math.max(5, Math.min(95, a.ry + Math.floor(stepRng() * 21 - 10)));
          }
        } else if (a.type === 'Prey') {
          // Flee if predator within 8 cells, otherwise graze nearby
          let threateningPred: RegionAgent | null = null;
          for (const pred of this.agents) {
            if (pred.type === 'Predator') {
              const d = Math.hypot(pred.rx - a.rx, pred.ry - a.ry);
              if (d < 8) { threateningPred = pred; break; }
            }
          }
          if (threateningPred) {
            // Flee away from predator
            const fX = a.rx - (threateningPred.rx - a.rx);
            const fY = a.ry - (threateningPred.ry - a.ry);
            a.targetRx = Math.max(5, Math.min(95, fX));
            a.targetRy = Math.max(5, Math.min(95, fY));
          } else {
            // Graze in local grazing pocket
            a.targetRx = Math.max(5, Math.min(95, a.rx + Math.floor(stepRng() * 11 - 5)));
            a.targetRy = Math.max(5, Math.min(95, a.ry + Math.floor(stepRng() * 11 - 5)));
          }
        } else if (a.type === "Farmer") {
          // Wander within 2 cells of farmstead tending crops
          a.targetRx = Math.max(2, Math.min(97, a.rx + Math.floor(stepRng() * 5 - 2)));
          a.targetRy = Math.max(2, Math.min(97, a.ry + Math.floor(stepRng() * 5 - 2)));
        } else if (a.type === "Woodsman") {
          // Wander within 2 cells of logging camp
          a.targetRx = Math.max(2, Math.min(97, a.rx + Math.floor(stepRng() * 5 - 2)));
          a.targetRy = Math.max(2, Math.min(97, a.ry + Math.floor(stepRng() * 5 - 2)));
        } else if (a.type === "Miner") {
          // Wander within 2 cells of quarry
          a.targetRx = Math.max(2, Math.min(97, a.rx + Math.floor(stepRng() * 5 - 2)));
          a.targetRy = Math.max(2, Math.min(97, a.ry + Math.floor(stepRng() * 5 - 2)));
        } else if (a.type === "WatchGuard") {
          // Sentry patrol between watchtower and road gate
          a.targetRx = Math.max(2, Math.min(97, a.rx + Math.floor(stepRng() * 7 - 3)));
          a.targetRy = Math.max(2, Math.min(97, a.ry + Math.floor(stepRng() * 7 - 3)));
        } else {
          a.targetRx = Math.max(5, Math.min(95, a.rx + Math.floor(stepRng() * 17 - 8)));
          a.targetRy = Math.max(5, Math.min(95, a.ry + Math.floor(stepRng() * 17 - 8)));
        }
      } else {
        // Step discrete cells toward target
        const stepDist = Math.max(1, Math.min(2, Math.round(a.speed)));
        const stepX = Math.sign(dx) * (Math.abs(dx) >= stepDist ? stepDist : Math.abs(dx));
        const stepY = Math.sign(dy) * (Math.abs(dy) >= stepDist ? stepDist : Math.abs(dy));
        a.rx = Math.max(0, Math.min(99, a.rx + stepX));
        a.ry = Math.max(0, Math.min(99, a.ry + stepY));
      }

      // Keep legacy alias coordinates synchronized
      a.x = a.rx;
      a.y = a.ry;
      a.tx = a.targetRx;
      a.ty = a.targetRy;
    }
  }

  public getManifest(rx: number, ry: number) {
    const idx = ry * this.w + rx;
    const localBiomeId = this.biomeMap ? this.biomeMap[idx] : (Number(this.globalData.terrain?.biome) || 4);
    const localBiomeName = this.getBiomeLabel(localBiomeId);

    // Sort all agents by distance to current sector coordinate, take top 8 closest
    const nearbyAgents = this.agents
      .map(a => ({ agent: a, dist: Math.hypot(a.rx - rx, a.ry - ry) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 8)
      .map(item => item.agent);

    return {
      level_3_seed: `${this.cellId}-${rx}-${ry}`,
      global_context: {
        biome_id: localBiomeId,
        biome_name: localBiomeName,
        crime_rate: this.globalData.burg ? this.globalData.burg.crime_rate : "Wilderness",
        faction_owner: this.globalData.burg ? (this.globalData.burg.occupier_faction_id || this.globalData.burg.faction_id) : "Unclaimed",
        isWarzone: this.globalData.isWarzone || false,
        isFamine: this.globalData.isFamine || false,
        burg: this.globalData.burg ? {
          burg_id: this.globalData.burg.burg_id,
          name: this.globalData.burg.name || `Burg #${this.globalData.burg.burg_id}`,
          urban_tier: this.globalData.burg.urban_tier || 1,
          food: this.globalData.burg.food,
          wealth: this.globalData.burg.wealth,
          unrest: this.globalData.burg.unrest,
          crime_rate: this.globalData.burg.crime_rate
        } : null
      },
      environment: {
        base_terrain: this.mapData[idx] || 0,
        elevation: parseFloat((this.elevationMap[idx] || 0).toFixed(3)),
        vegetation_density: parseFloat((this.vegetationMap[idx] || 0).toFixed(3)),
        chaos_radiation: parseFloat((this.chaosMap[idx] || 0).toFixed(3)),
        infrastructure_mask: this.infraMap[idx] || 0
      },
      entities_present: nearbyAgents.map(a => ({
        id: a.id,
        type: a.speciesName || a.type,
        category: a.category || a.type,
        state: "ROAMING",
        disposition: a.disposition,
        story_hook: `A ${a.speciesName || a.type} roaming the ${localBiomeName} wilds.`
      }))
    };
  }

  public destroy() {
    // No timer resources to clean up; discrete tick-based
  }
}
