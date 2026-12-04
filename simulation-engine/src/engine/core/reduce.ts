/**
 * Unified Pure State Reducer & Dirty Tracker (Phase 3).
 * Single pure entry point `reduce(state, deltas, dirty?)` for both
 * offline/in-memory simulation and PostgreSQL-backed slice mutations.
 * Zero DB, API, or UI imports (Rule 8).
 */

import type { Delta } from "../deltas/types.js";
import { applyDeltasInMemory } from "../macro/inMemoryDay/applyMemory.js";
import type { WorldSnapshot } from "../macro/inMemoryDay/types.js";

export type WorldState = WorldSnapshot;

export interface DirtyTracker {
  burgs: Set<number>;
  cells: Set<number>;
  citizens: Set<number>;
  agents: Set<number>;
  deletedAgents: Set<number>;
  factions: Set<number>;
  factionUnits: Set<number>;
  diplomacy: Set<string>;
  paragons: Set<number>;
  outlaws: Set<number>;
  lairs: Set<number>;
  deletedLairs: Set<number>;
  canyons: Set<number>;
  markets: Set<number>;
  commodityPrices: Set<string>;
  groves: Set<number>;
  ancientWards: Set<number>;
  shipments: Set<number>;
  cohortsDirtyBurgs: Set<number>;
  cellTags: Set<number>;
  npcInstances: Set<string>;
  sectorLayers: Set<string>;
  standing: Set<string>;
  infrastructure: Set<string>;
  stockpiles: Set<number>;
  ruinedBurgs: Set<number>;
  eventStartIdx: number;
  scheduledStartIdx: number;
  overlayStartIdx: number;
  calendarDirty: boolean;
}

export function createDirtyTracker(state?: WorldState): DirtyTracker {
  return {
    burgs: new Set(),
    cells: new Set(),
    citizens: new Set(),
    agents: new Set(),
    deletedAgents: new Set(),
    factions: new Set(),
    factionUnits: new Set(),
    diplomacy: new Set(),
    paragons: new Set(),
    outlaws: new Set(),
    lairs: new Set(),
    deletedLairs: new Set(),
    canyons: new Set(),
    markets: new Set(),
    commodityPrices: new Set(),
    groves: new Set(),
    ancientWards: new Set(),
    shipments: new Set(),
    cohortsDirtyBurgs: new Set(),
    cellTags: new Set(),
    npcInstances: new Set(),
    sectorLayers: new Set(),
    standing: new Set(),
    infrastructure: new Set(),
    stockpiles: new Set(),
    ruinedBurgs: new Set(),
    eventStartIdx: state ? state.mutable.events.length : 0,
    scheduledStartIdx: state ? state.mutable.scheduledEvents.length : 0,
    overlayStartIdx: state ? state.mutable.overlays.length : 0,
    calendarDirty: false,
  };
}

function trackDeltaDirty(dirty: DirtyTracker, d: Delta, state: WorldState): void {
  switch (d.kind) {
    case "burg.adjust":
    case "burg.set":
    case "burg.militaryAdjust":
      dirty.burgs.add(d.burgId);
      break;
    case "burg.stripRuin":
      dirty.ruinedBurgs.add(d.burgId);
      dirty.stockpiles.add(d.burgId);
      break;
    case "burgStockpile.setInventory":
      dirty.stockpiles.add(d.burgId);
      break;
    case "infrastructure.adjust":
      dirty.infrastructure.add(`${d.burgId}:${d.infraType}`);
      break;
    case "cell.adjust":
    case "cell.set":
    case "cell.setFaction":
      dirty.cells.add(d.cellId);
      break;
    case "ecology.setCells":
      for (const cid of d.cellIds) dirty.cells.add(cid);
      break;
    case "tags.add":
    case "tags.remove": {
      if (d.target.kind === "cell") dirty.cellTags.add(d.target.cellId);
      else if (d.target.kind === "citizen") dirty.citizens.add(d.target.citizenId);
      break;
    }
    case "citizen.status":
    case "citizen.move":
    case "citizen.killOne": {
      if ("citizenId" in d && typeof d.citizenId === "number") {
        dirty.citizens.add(d.citizenId);
        const c = state.mutable.citizens.get(d.citizenId);
        if (c?.settlementId) dirty.cohortsDirtyBurgs.add(c.settlementId);
      }
      if ("settlementId" in d && typeof d.settlementId === "number") {
        dirty.cohortsDirtyBurgs.add(d.settlementId);
      }
      if ("burgId" in d && typeof d.burgId === "number") {
        dirty.cohortsDirtyBurgs.add(d.burgId);
      }
      break;
    }
    case "agent.update":
      dirty.agents.add(d.agentId);
      break;
    case "agent.remove":
      dirty.deletedAgents.add(d.agentId);
      break;
    case "faction.update":
      dirty.factions.add(d.factionId);
      break;
    case "factionUnit.update":
      dirty.factionUnits.add(d.unitId);
      break;
    case "diplomacy.upsert":
      dirty.diplomacy.add(`${d.factionAId}:${d.factionBId}`);
      break;
    case "paragon.die":
    case "paragon.setCorruption":
      dirty.paragons.add(d.paragonId);
      break;
    case "paragon.appoint":
      if (d.paragonId !== undefined) {
        dirty.paragons.add(d.paragonId);
      }
      break;
    case "outlawFaction.adjust":
      dirty.outlaws.add(d.outlawId);
      break;
    case "fringeLair.update":
      dirty.lairs.add(d.lairId);
      break;
    case "fringeLair.delete":
      dirty.deletedLairs.add(d.lairId);
      break;
    case "grindCanyon.update":
      dirty.canyons.add(d.canyonId);
      break;
    case "market.setGoods":
      dirty.markets.add(d.marketId);
      break;
    case "commodity.set":
      dirty.commodityPrices.add(d.commodity);
      break;
    case "grove.adjust":
      dirty.groves.add(d.groveId);
      break;
    case "ancientWard.discharge":
      dirty.ancientWards.add(d.wardId);
      break;
    case "tradeShipment.update":
      dirty.shipments.add(d.shipmentId);
      break;
    case "standing.adjust":
      dirty.standing.add(`${d.subjectRef}\0${d.partyRef}`);
      break;
    case "npcInstance.update":
      dirty.npcInstances.add(d.npcId);
      break;
    case "sectorLayer.update":
      dirty.sectorLayers.add(`${d.cellId}:${d.rx}:${d.ry}:${d.zLayer}`);
      break;
    case "calendar.set":
      dirty.calendarDirty = true;
      break;
    default:
      break;
  }
}

/**
 * Pure state transition kernel: reduces `deltas` onto `state` in place,
 * optionally recording every mutated record key into `dirty` for incremental DB flushing.
 */
export function reduce(
  state: WorldState,
  deltas: Delta[],
  dirty?: DirtyTracker
): Record<string, number> {
  let paragonsBefore: Set<number> | null = null;
  if (dirty) {
    if (deltas.some((d) => d.kind === "paragon.appoint" && d.paragonId === undefined)) {
      paragonsBefore = new Set(state.mutable.paragons.keys());
    }
    for (const d of deltas) {
      trackDeltaDirty(dirty, d, state);
    }
  }
  const counts = applyDeltasInMemory(state, deltas);
  if (dirty) {
    if (paragonsBefore) {
      for (const pid of state.mutable.paragons.keys()) {
        if (!paragonsBefore.has(pid)) dirty.paragons.add(pid);
      }
    }
    // Capture destination burgIds after citizen.move
    for (const cid of dirty.citizens) {
      const c = state.mutable.citizens.get(cid);
      if (c?.settlementId) dirty.cohortsDirtyBurgs.add(c.settlementId);
    }
  }
  return counts;
}
