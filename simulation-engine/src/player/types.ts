export type CompassDir = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

export interface StartingBurgOption {
  burg_id: number;
  name: string;
  cell_id: number;
  urban_tier: number;
  pop: number;
  faction_name: string;
}

export interface PlayerCharacter {
  id: number;
  name: string;
  kingdom: string;
  lineage: string;
  species: string;
  institution: string;
  main_type?: string;
  sub_type?: string;
  final_type?: string;
  power_null_track?: string;
  offense_skill?: string;
  defense_skill?: string;
  current_hp: number;
  max_hp: number;
  composure: number;
  max_composure: number;
  stamina_max?: number;
  focus_max?: number;
  gold: number;
  xp?: number;
  level?: number;
  equipped_weapon: string;
  equipped_armor: string;
  inventory: any[];
  passive_traits: string[];
  difficulty?: string;
  might: number;
  endurance: number;
  finesse: number;
  reflex: number;
  vitality: number;
  fortitude: number;
  knowledge: number;
  logic: number;
  awareness: number;
  intuition: number;
  charm: number;
  willpower: number;
}

export interface SaveSlotSummary {
  id: number;
  slot_name: string;
  player_id: number;
  difficulty: string;
  player_name: string;
  player_level: string;
  player_hp: string;
  player_max_hp: string;
  player_gold: string;
  equipped_weapon: string;
  equipped_armor: string;
  world_pos: { cellId?: number; rx?: number; ry?: number; z?: number } | null;
  quest_title?: string | null;
  updated_at: string;
}

export interface RegionalNeighborPortal {
  dir: CompassDir;
  cellId: number;
  biome: number;
  elevation: number;
  burgId: number | null;
  burgName: string | null;
  factionId: number | null;
  hazardTags: string[];
  edgeStrip: {
    width: number;
    height: number;
    ground: number[];
    biome: number[];
  };
}

export interface RegionalScene {
  success: boolean;
  cellId: number;
  rx: number;
  ry: number;
  terrain: {
    width: number;
    height: number;
    mapData: number[];
    biomeMap: number[];
    infraMap: number[];
    wardMap: Record<number, string>;
    facilities: Array<{
      id?: string;
      type?: string;
      name?: string;
      rx: number;
      ry: number;
    }>;
  };
  atmosphere: {
    tick: number;
    loreDate: string;
    season: string;
    biome: string;
    biomeId: number;
    elevation: number;
    currentTemp: number;
    tags: string[];
    unrest: number;
    crimeRate: number;
    marketPrices: Record<string, number>;
  };
  entities: {
    agents: Array<{
      id: string | number;
      type: string;
      speciesName?: string;
      category?: string;
      color?: string;
      rx: number;
      ry: number;
      disposition?: number;
    }>;
    paragons: Array<{
      id: number;
      name: string;
      title: string;
      corruptionScore?: number;
    }>;
    cohortSummary: {
      food: number;
      resources: number;
      crafts: number;
      merchants: number;
      civic: number;
      other: number;
    };
  };
  storyStage: {
    openThreads: Array<{
      id: number;
      question: string;
      stakes: string;
      clock?: number;
      clockMax?: number;
    }>;
    proposals: Array<{
      id: number;
      question: string;
      stakes: string;
      rank_score?: number;
    }>;
  };
  neighbors: RegionalNeighborPortal[];
  rumors: Array<{
    id: number;
    tick: number;
    type: string;
    tier: string;
    message: string;
    loreDate: string;
  }>;
}
