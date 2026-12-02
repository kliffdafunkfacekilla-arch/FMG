import type { AgentTag, BurgTag, CanonPower, CanonSpecies, CellTag } from "../../canon/types.js";
import type { Delta } from "../../deltas/types.js";
import type { RelationKind, SalientStoryProposal } from "../../tags/tagInteractionEngine.js";

export type { AgentTag, BurgTag, CanonPower, CanonSpecies, CellTag };

export interface TagCollisionCitizen {
  citizenId: number;
  burgId: number;
  homeCellId: number;
  name: string;
  profession: string;
  temper: string;
  unitSize: number;
  rawTraits: string[];
  isNotable: boolean;
  isParagon: boolean;
}

export interface TagCollisionBurg {
  burgId: number;
  cellId: number;
  name: string;
  food: number;
  wealth: number;
  unrest: number;
  crimeRate: number;
  popNull: number;
  popAttuned: number;
}

export interface TagCollisionFactionPair {
  factionAId: number;
  factionAName: string;
  factionBId: number;
  factionBName: string;
  status: string;
  tension: number;
  frontierBurgId: number;
  frontierBurgName: string;
  frontierCellId: number;
}

export interface TagCollisionsSnapshot {
  tick: number;
  loreDate: string;
  isChaosPeak: boolean;
  isShadowWeek: boolean;
  burgs: TagCollisionBurg[];
  /** Sampled adult civilians per burg (sorted deterministically by citizenId). */
  citizensByBurg: Map<number, TagCollisionCitizen[]>;
  /** All citizens anywhere holding `@exp:` / `@cd:` markers or ephemeral tags so G1 decay never misses anyone. */
  citizensNeedingDecay: Array<{ citizenId: number; rawTraits: string[] }>;
  /** Raw cell tags (z_layer = 0) keyed by cellId. */
  cellTagsByCell: Map<number, string[]>;
  /** Sampled diplomatic pairs mapped to a frontier burg/cell for global abstract collisions. */
  factionPairs: TagCollisionFactionPair[];
}

export interface TagCollisionLinkUpdate {
  citizenAId: number;
  citizenAName: string;
  citizenBId: number;
  citizenBName: string;
  relation: RelationKind;
  trust: number;
}

export interface TagCollisionLifeRecord {
  citizenId: number;
  otherCitizenId: number | null;
  burgId: number;
  kind: string;
  text: string;
}

export interface TagCollisionsOutput {
  deltas: Delta[];
  proposals: SalientStoryProposal[];
  linkUpdates: TagCollisionLinkUpdate[];
  lifeEvents: TagCollisionLifeRecord[];
}
