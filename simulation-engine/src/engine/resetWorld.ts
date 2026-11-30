import pool from "../db/pool";
import { migrate } from "../db/migrate";
import { ingestHolgalandMap } from "../db/ingestHolgalandMap";
import { buildSupplyChainHierarchy } from "../db/buildSupplyChainHierarchy";
import { ensureParagonMotivesPopulated, ensureCitizenMotivesPopulated } from "./rpg/paragonMotives";
import { backfillEntities } from "./entities/registry.js";
import { backfillPopulationCohorts } from "./entities/population.js";
import { recordLedger } from "./agents/burgOperationsAgent";
import { executeMasterTick } from "./masterOrchestrator";
import { generateBurgSectorLayers } from "./maps/SectorMapGenerator";
import { seedLayerNarrative } from "./rpg/narrativeSeeds";
import { VERGE_COORD } from "./canon/dragonPrisons";
import zlib from "zlib";

const DDL = `
-- Drop only simulation tables, strictly preserving player character sheets, game saves, and memorials
DROP TABLE IF EXISTS focused_regions CASCADE;
DROP TABLE IF EXISTS sim_health_history CASCADE;
DROP TABLE IF EXISTS sim_life_events CASCADE;
DROP TABLE IF EXISTS standing, actions CASCADE;
DROP TABLE IF EXISTS scheduled_events, sim_commands, world_clock CASCADE;
DROP TABLE IF EXISTS promoted_slots, population_cohorts CASCADE;
DROP TABLE IF EXISTS map_overlays CASCADE;
DROP TABLE IF EXISTS entities CASCADE;
DROP TABLE IF EXISTS world_deltas CASCADE;
DROP TABLE IF EXISTS schema_version CASCADE;
DROP TABLE IF EXISTS sim_regional_plots CASCADE;
DROP TABLE IF EXISTS sim_build_projects CASCADE;
DROP TABLE IF EXISTS sim_army_orders CASCADE;
DROP TABLE IF EXISTS sim_npc_instances CASCADE;
DROP TABLE IF EXISTS sim_gm_memories CASCADE;
DROP TABLE IF EXISTS sim_active_projects CASCADE;
DROP TABLE IF EXISTS sim_faction_units CASCADE;
DROP TABLE IF EXISTS sim_faction_borders CASCADE;
DROP TABLE IF EXISTS sim_weather_fronts CASCADE;
DROP TABLE IF EXISTS sim_trade_shipments CASCADE;
DROP TABLE IF EXISTS sim_route_graph CASCADE;
DROP TABLE IF EXISTS sim_trade_deals CASCADE;
DROP TABLE IF EXISTS sim_markets CASCADE;
DROP TABLE IF EXISTS sim_goods CASCADE;
DROP TABLE IF EXISTS sim_rivers CASCADE;
DROP TABLE IF EXISTS sim_religions CASCADE;
DROP TABLE IF EXISTS sim_cultures CASCADE;
DROP TABLE IF EXISTS sim_industrial_stockpiles CASCADE;
DROP TABLE IF EXISTS sim_burg_economy CASCADE;
DROP TABLE IF EXISTS sim_cells CASCADE;
DROP TABLE IF EXISTS sim_factions CASCADE;
DROP TABLE IF EXISTS sim_calendar CASCADE;
DROP TABLE IF EXISTS sim_events CASCADE;
DROP TABLE IF EXISTS sim_outlaw_factions CASCADE;
DROP TABLE IF EXISTS sim_trade_routes CASCADE;
DROP TABLE IF EXISTS sim_chaos_zones CASCADE;
DROP TABLE IF EXISTS sim_sacred_groves CASCADE;
DROP TABLE IF EXISTS sim_fringe_lairs CASCADE;
DROP TABLE IF EXISTS sim_ghostwind_dead_drops CASCADE;
DROP TABLE IF EXISTS sim_paragons CASCADE;
DROP TABLE IF EXISTS sim_diplomacy CASCADE;
DROP TABLE IF EXISTS sim_infrastructure CASCADE;
DROP TABLE IF EXISTS sim_ancient_path_wards CASCADE;
DROP TABLE IF EXISTS sim_agents CASCADE;
DROP TABLE IF EXISTS sim_commodity_prices CASCADE;
DROP TABLE IF EXISTS sim_roads CASCADE;
DROP TABLE IF EXISTS sim_faction_wars CASCADE;
DROP TABLE IF EXISTS sim_global_events CASCADE;
DROP TABLE IF EXISTS sim_chaos_flows CASCADE;
DROP TABLE IF EXISTS sim_world_vault_sectors CASCADE;
DROP TABLE IF EXISTS sim_world_landmarks CASCADE;
DROP TABLE IF EXISTS sim_grind_canyons CASCADE;
DROP TABLE IF EXISTS sim_sector_layers CASCADE;
DROP TABLE IF EXISTS sim_cell_tags CASCADE;
-- Stories belong to the world they happened in
DROP VIEW IF EXISTS sim_threads CASCADE;
DROP VIEW IF EXISTS sim_story_arcs CASCADE;
DROP TABLE IF EXISTS storyline_beats, storyline_actors, storylines CASCADE;
DROP TABLE IF EXISTS sim_threads CASCADE;
DROP TABLE IF EXISTS sim_story_arcs CASCADE;

CREATE TABLE IF NOT EXISTS sim_active_projects (
    id SERIAL PRIMARY KEY,
    burg_id INT,
    project_type VARCHAR(50),
    target_tier INT DEFAULT 0,
    ticks_remaining INT
);

CREATE TABLE IF NOT EXISTS sim_faction_units (
    id SERIAL PRIMARY KEY,
    faction_id INT,
    unit_type VARCHAR(50),
    count INT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    location_cell_id INT,
    experience INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sim_faction_borders (
    id SERIAL PRIMARY KEY,
    faction_id INT,
    cell_id INT,
    is_border BOOLEAN,
    faction_a INT,
    faction_b INT
);

CREATE TABLE sim_factions (
  id   SERIAL PRIMARY KEY,
  name TEXT, color TEXT, lore_text TEXT,
  trait_aggression REAL DEFAULT 0,
  trait_magic      REAL DEFAULT 0,
  trait_economy    REAL DEFAULT 0,
  wealth INT DEFAULT 1000,
  treasury BIGINT DEFAULT 1000,
  culture_id INT DEFAULT 0,
  capital_burg_id INT DEFAULT NULL,
  expansionism REAL DEFAULT 1.0,
  state_type TEXT DEFAULT 'Generic',
  fiscal_economy JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE sim_cells (
    id          INT  PRIMARY KEY,
    faction_id  INT  REFERENCES sim_factions(id) ON DELETE SET NULL,
    biome       TEXT,
    population  INT  DEFAULT 0,
    geometry    TEXT,
    center_x    REAL DEFAULT 0,
    center_y    REAL DEFAULT 0,
    base_temp   REAL DEFAULT 15,
    current_temp REAL DEFAULT 15,
    eco_plants    REAL DEFAULT 0,
    eco_prey      REAL DEFAULT 0,
    eco_predators REAL DEFAULT 0,
    eco_resources REAL DEFAULT 0,
    eco_apex      REAL DEFAULT 0,
    eco_blight    REAL DEFAULT 0,
    eco_disease   REAL DEFAULT 0,
    eco_health  FLOAT DEFAULT 100.0,
    eco_max     FLOAT DEFAULT 100.0,
    elevation   INT  DEFAULT 0,
    z_layer     INT  DEFAULT 0,
    culture_id  INT  DEFAULT 0,
    religion_id INT  DEFAULT 0,
    market_id   INT  DEFAULT 0,
    river_id    INT  DEFAULT 0,
    suitability INT  DEFAULT 0,
    flux        INT  DEFAULT 0,
    feature_id  INT  DEFAULT 0,
    cell_type   SMALLINT DEFAULT 0
  ) WITH (fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02);

  CREATE TABLE IF NOT EXISTS sim_weather_fronts (
    id          SERIAL PRIMARY KEY,
    type        TEXT,
    x           REAL,
    y           REAL,
    dx          REAL,
    dy          REAL,
    radius      REAL,
    lifetime    INT
  );



CREATE TABLE IF NOT EXISTS sim_burg_economy (
  burg_id          INT  PRIMARY KEY,
  name             TEXT,
  culture_id       INT,
  is_capital       BOOLEAN DEFAULT FALSE,
  food             INT  DEFAULT 1000,
  raw_materials    INT  DEFAULT 1000,
  refined_goods    INT  DEFAULT 1000,
  wealth           INT  DEFAULT 100,
  unrest           INT  DEFAULT 0,
  pop_attuned      INT  DEFAULT 0,
  pop_null         INT  DEFAULT 100,
  dominant_domain  TEXT DEFAULT 'MATERIAL',
  cell_id          INT  REFERENCES sim_cells(id) ON DELETE CASCADE,
  crime_rate       REAL DEFAULT 0,
  species_demographics TEXT DEFAULT '{}',
  health           INT  DEFAULT 90,
  military_forces  TEXT DEFAULT '{}',
  demographics     TEXT DEFAULT '{}',
  ring_level       INT  DEFAULT 0,
  tier             TEXT DEFAULT 'HAMLET',
  z_layer          INT  DEFAULT 0,
  resource_profile TEXT DEFAULT NULL,
  urban_tier       INT  DEFAULT 1,
  hierarchy_tier   SMALLINT DEFAULT 1,
  port             BOOLEAN DEFAULT FALSE,
  pop_growth_pool  FLOAT DEFAULT 0.0,
  architecture_type VARCHAR(20) DEFAULT 'MIXED',
  settlement_type   VARCHAR(32) DEFAULT 'BURG',
  occupier_faction_id INT,
  occupation_ticks INT DEFAULT 0,
  resistance_strength INT DEFAULT 0,
  parent_burg_id   INT DEFAULT NULL,
  upstream_burg_id INT DEFAULT NULL,
  dedicated_civic_ratio REAL DEFAULT NULL,
  current_inventory JSONB DEFAULT '{}'::jsonb,
  pop_departure_pool FLOAT DEFAULT 0,
  record_unit      INT DEFAULT NULL,
  workforce        JSONB DEFAULT NULL,
  x                REAL DEFAULT 0,
  y                REAL DEFAULT 0,
  citadel          BOOLEAN DEFAULT FALSE,
  walls            BOOLEAN DEFAULT FALSE,
  shanty           BOOLEAN DEFAULT FALSE,
  temple           BOOLEAN DEFAULT FALSE,
  plaza            BOOLEAN DEFAULT FALSE,
  product_value    REAL DEFAULT 0,
  production       JSONB DEFAULT '[]'::jsonb,
  coa              JSONB DEFAULT '{}'::jsonb
) WITH (fillfactor = 85, autovacuum_vacuum_scale_factor = 0.02);

CREATE TABLE IF NOT EXISTS sim_cultures (
  id      INT PRIMARY KEY,
  name    TEXT NOT NULL,
  type    TEXT,
  base    INT DEFAULT 0,
  origins JSONB DEFAULT '[]'::jsonb,
  urban   REAL DEFAULT 0,
  rural   REAL DEFAULT 0,
  area    REAL DEFAULT 0,
  cells   INT DEFAULT 0,
  tags    JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_religions (
  id      INT PRIMARY KEY,
  name    TEXT NOT NULL,
  type    TEXT,
  origins JSONB DEFAULT '[]'::jsonb,
  urban   REAL DEFAULT 0,
  rural   REAL DEFAULT 0,
  area    REAL DEFAULT 0,
  cells   INT DEFAULT 0,
  tags    JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_goods (
  id              INT PRIMARY KEY,
  name            TEXT NOT NULL,
  unit            TEXT,
  value           REAL DEFAULT 1,
  carriage        REAL DEFAULT 1,
  color           TEXT,
  tags            JSONB DEFAULT '[]'::jsonb,
  distribution    TEXT,
  demand_coverage JSONB DEFAULT '{}'::jsonb,
  biome_output    JSONB DEFAULT '{}'::jsonb,
  multipliers     JSONB DEFAULT '{}'::jsonb,
  recipes         JSONB DEFAULT '[]'::jsonb,
  development     INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sim_markets (
  id             INT PRIMARY KEY,
  center_burg_id INT,
  color          TEXT,
  fee_paid       REAL DEFAULT 0,
  rural          JSONB DEFAULT '{}'::jsonb,
  goods          JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_trade_deals (
  id             SERIAL PRIMARY KEY,
  from_burg_id   INT NOT NULL,
  to_market_id   INT NOT NULL,
  good_id        INT NOT NULL,
  deal_type      INT DEFAULT 0,
  quantity       REAL DEFAULT 0,
  price          REAL DEFAULT 0,
  transport_cost REAL DEFAULT 0,
  tariff         REAL DEFAULT 0,
  margin         REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sim_rivers (
  id          INT PRIMARY KEY,
  name        TEXT,
  type        TEXT,
  source_cell INT,
  mouth_cell  INT,
  basin       INT,
  parent      INT,
  discharge   REAL DEFAULT 0,
  length      REAL DEFAULT 0,
  width       REAL DEFAULT 0,
  cells       JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_route_graph (
  cell_id INT PRIMARY KEY,
  links   JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_trade_shipments (
  id                  SERIAL PRIMARY KEY,
  source_burg_id      INT NOT NULL,
  dest_burg_id        INT NOT NULL,
  source_faction_id   INT NOT NULL DEFAULT 0,
  dest_faction_id     INT NOT NULL DEFAULT 0,
  transport_mode      VARCHAR(16) NOT NULL DEFAULT 'LAND',
  good_id             INT NOT NULL DEFAULT 0,
  good_key            TEXT NOT NULL,
  good_name           TEXT NOT NULL,
  quantity            INT NOT NULL,
  unit_price          REAL NOT NULL DEFAULT 1,
  total_gold          INT NOT NULL DEFAULT 0,
  tariff_gold         INT NOT NULL DEFAULT 0,
  carriage_weight     REAL NOT NULL DEFAULT 1,
  merchant_citizen_id INT NOT NULL,
  crew_citizen_ids    JSONB NOT NULL DEFAULT '[]'::jsonb,
  guard_count         INT NOT NULL DEFAULT 0,
  path_cells          JSONB NOT NULL DEFAULT '[]'::jsonb,
  path_index          INT NOT NULL DEFAULT 0,
  current_cell_id     INT NOT NULL,
  status              VARCHAR(24) NOT NULL DEFAULT 'IN_TRANSIT',
  dispatched_tick     INT NOT NULL DEFAULT 0,
  eta_ticks           INT NOT NULL DEFAULT 1,
  resolved_tick       INT DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_trade_shipments_status ON sim_trade_shipments(status);
CREATE INDEX IF NOT EXISTS idx_trade_shipments_cell ON sim_trade_shipments(current_cell_id) WHERE status = 'IN_TRANSIT';

CREATE TABLE sim_industrial_stockpiles (
  burg_id           INT PRIMARY KEY REFERENCES sim_burg_economy(burg_id) ON DELETE CASCADE,
  raw_wood          INT DEFAULT 0,
  raw_ore           INT DEFAULT 0,
  raw_herbs         INT DEFAULT 0,
  raw_fiber         INT DEFAULT 0,
  refined_lumber    INT DEFAULT 0,
  forged_steel      INT DEFAULT 0,
  alchemical_potions INT DEFAULT 0,
  textiles          INT DEFAULT 0,
  complex_inventory TEXT DEFAULT '{}'
);

CREATE TABLE sim_calendar (
  id            SERIAL PRIMARY KEY,
  tick          INT,
  year          INT,
  month         INT,
  month_name    TEXT,
  day_of_month  INT,
  day_of_year   INT,
  moon_phase    TEXT,
  season        TEXT,
  active_flow   TEXT,
  dragon_domain TEXT,
  is_shadow_week BOOLEAN DEFAULT false
);

CREATE TABLE sim_events (
  id         SERIAL PRIMARY KEY,
  tick       INT,
  type       TEXT,
  message    TEXT,
  tier       TEXT DEFAULT 'MINOR',
  lore_date  TEXT,
  burg_id    INT,
  faction_id INT,
  outlaw_id  INT,
  cell_id    INT,
  z_layer    INT  DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sim_threads (
  id             SERIAL PRIMARY KEY,
  question       TEXT NOT NULL,
  stakes         TEXT NOT NULL,
  actor_ids      TEXT[] NOT NULL DEFAULT '{}',
  cell_id        INT NOT NULL,
  rx             INT NOT NULL,
  ry             INT NOT NULL,
  clock          INT NOT NULL DEFAULT 0,
  clock_max      INT NOT NULL DEFAULT 6,
  state          VARCHAR(32) NOT NULL DEFAULT 'open',
  origin         VARCHAR(32) NOT NULL DEFAULT 'reaction',
  created_tick   INT NOT NULL DEFAULT 0,
  resolved_tick  INT DEFAULT NULL,
  resolution     TEXT DEFAULT NULL,
  rule_id        VARCHAR(64) DEFAULT NULL,
  on_expire      JSONB DEFAULT '{}'::jsonb,
  on_resolved_by_party JSONB DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_sim_threads_state ON sim_threads(state);
CREATE INDEX IF NOT EXISTS idx_sim_threads_loc ON sim_threads(cell_id, rx, ry);

-- Managed story arcs (engine/threads/storyArcs.ts keeps the same definition for live databases)
CREATE TABLE IF NOT EXISTS sim_story_arcs (
    id                SERIAL PRIMARY KEY,
    arc_key           VARCHAR(160) NOT NULL,
    cell_id           INT NOT NULL,
    rx                INT NOT NULL,
    ry                INT NOT NULL,
    z                 INT NOT NULL DEFAULT 0,
    inciting_incident TEXT NOT NULL,
    beats             JSONB NOT NULL DEFAULT '[]'::jsonb,
    active_phase      INT NOT NULL DEFAULT 1,
    state             VARCHAR(16) NOT NULL DEFAULT 'active',
    thread_ids        INT[] NOT NULL DEFAULT '{}',
    actor_id          TEXT,
    source            VARCHAR(16) NOT NULL DEFAULT 'procedural',
    created_tick      INT NOT NULL DEFAULT 0,
    resolved_tick     INT
);
CREATE INDEX IF NOT EXISTS idx_story_arcs_loc ON sim_story_arcs(cell_id, rx, ry);

CREATE TABLE sim_outlaw_factions (
  id SERIAL PRIMARY KEY,
  name TEXT,
  type TEXT,
  origin_cell_id INT,
  manpower INT DEFAULT 100,
  worker_groups INT DEFAULT 2,
  wealth INT DEFAULT 1000,
  heat INT DEFAULT 0,
  description TEXT,
  contraband_types TEXT[]
);

CREATE TABLE sim_trade_routes (
  id             SERIAL PRIMARY KEY,
  source_burg_id INT,
  dest_burg_id   INT,
  volume         INT  DEFAULT 100,
  throughput     INT  DEFAULT 100,
  risk_level     INT  DEFAULT 1,
  status         TEXT DEFAULT 'ACTIVE'
);

CREATE TABLE sim_chaos_zones (
  id        SERIAL PRIMARY KEY,
  cell_id   INT REFERENCES sim_cells(id) ON DELETE CASCADE,
  intensity REAL DEFAULT 0,
  type      TEXT,
  UNIQUE(cell_id, type)
);

CREATE TABLE sim_sacred_groves (
  id           SERIAL PRIMARY KEY,
  cell_id      INT REFERENCES sim_cells(id) ON DELETE CASCADE,
  dragon_name  TEXT,
  power_domain TEXT,
  seal_strength INT DEFAULT 100
);

CREATE TABLE IF NOT EXISTS sim_fringe_lairs (
    id SERIAL PRIMARY KEY,
    faction_id INT,
    cell_id INT,
    burg_id INT,
    lair_type VARCHAR(50),
    manpower INT DEFAULT 0,
    heat INT DEFAULT 0,
    inventory JSONB DEFAULT '{}'::jsonb,
    resident_npc_ids TEXT[] DEFAULT '{}'::text[]
);

CREATE TABLE IF NOT EXISTS sim_ghostwind_dead_drops (
    id SERIAL PRIMARY KEY,
    created_tick INT,
    client_faction_id INT,
    target_faction_id INT,
    target_burg_id INT,
    bounty_gold INT,
    status VARCHAR(20) DEFAULT 'PENDING',
    executed_tick INT
);

CREATE TABLE sim_paragons (
  id               SERIAL PRIMARY KEY,
  burg_id          INT,
  outlaw_id        INT,
  title            TEXT,
  name             TEXT,
  traits           TEXT DEFAULT '[]',
  corruption_score INT DEFAULT 0,
  faction_id       INT,
  is_counselor     BOOLEAN DEFAULT false,
  want             TEXT,
  flaw             TEXT,
  line_wont_cross  TEXT
);

CREATE TABLE sim_diplomacy (
  id           SERIAL PRIMARY KEY,
  faction_a_id INT,
  faction_b_id INT,
  status       TEXT DEFAULT 'NEUTRAL',
  tension      INT  DEFAULT 0,
  UNIQUE (faction_a_id, faction_b_id)
);

CREATE TABLE sim_infrastructure (
  id      SERIAL PRIMARY KEY,
  burg_id INT,
  cell_id INT,
  type    TEXT,
  status  TEXT DEFAULT 'ACTIVE',
  level   INT  DEFAULT 1,
  UNIQUE(burg_id, type)
);

CREATE TABLE IF NOT EXISTS sim_ancient_path_wards (
  id                  SERIAL PRIMARY KEY,
  cell_id             INT,
  flow_id             INT,
  path_name           TEXT,
  is_charged          BOOLEAN DEFAULT true,
  last_triggered_tick INT DEFAULT 0,
  recharge_ticks      INT DEFAULT 120
);

CREATE TABLE sim_agents (
  id                   SERIAL PRIMARY KEY,
  name                 TEXT,
  citizen_name         TEXT,
  profession           TEXT,
  species              TEXT,
  spark_tier           TEXT,
  personality_temper   TEXT,
  personality_instinct TEXT,
  motivation           TEXT,
  faction_id           INT,
  home_burg_id         INT,
  location_cell_id     INT,
  target_cell_id       INT,
  target_grove_id      INT,
  role                 TEXT,
  sub_role             TEXT,
  state                TEXT,
  corruption           INT DEFAULT 0,
  age_ticks            INT DEFAULT 0,
  drained_power        REAL DEFAULT 0,
  active_plot          TEXT
);

CREATE TABLE IF NOT EXISTS sim_commodity_prices (
    id SERIAL PRIMARY KEY,
    commodity TEXT NOT NULL UNIQUE,
    base_price FLOAT DEFAULT 1.0,
    current_price FLOAT DEFAULT 1.0,
    global_supply INT DEFAULT 0,
    global_demand INT DEFAULT 0,
    last_updated_tick INT DEFAULT 0
);

INSERT INTO sim_commodity_prices (commodity, base_price, current_price)
VALUES 
    ('grain', 1.0, 1.0), ('wood', 0.8, 0.8), ('stone', 0.5, 0.5),
    ('iron', 2.0, 2.0), ('copper', 1.5, 1.5), ('gold', 10.0, 10.0),
    ('silver', 5.0, 5.0), ('crystals', 8.0, 8.0), ('dragon_stone_shard', 20.0, 20.0),
    ('exotic', 6.0, 6.0), ('spice', 4.0, 4.0), ('aromatics', 3.0, 3.0),
    ('medicine', 3.5, 3.5), ('narcotic', 5.0, 5.0), ('pitch', 1.2, 1.2),
    ('clay', 0.6, 0.6), ('fibre', 0.7, 0.7), ('textile', 1.8, 1.8),
    ('organs', 7.0, 7.0)
ON CONFLICT (commodity) DO NOTHING;

CREATE TABLE IF NOT EXISTS sim_player_character (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    kingdom VARCHAR(50) DEFAULT 'Mammal',
    lineage VARCHAR(50) DEFAULT 'Ursine',
    institution VARCHAR(50) DEFAULT 'Mass',
    species VARCHAR(50) DEFAULT 'Bear',
    might INT DEFAULT 1,
    endurance INT DEFAULT 1,
    finesse INT DEFAULT 1,
    reflex INT DEFAULT 1,
    vitality INT DEFAULT 1,
    fortitude INT DEFAULT 1,
    knowledge INT DEFAULT 1,
    logic INT DEFAULT 1,
    awareness INT DEFAULT 1,
    intuition INT DEFAULT 1,
    charm INT DEFAULT 1,
    willpower INT DEFAULT 1,
    current_hp INT,
    max_hp INT,
    composure INT,
    stamina_max INT DEFAULT 10,
    focus_max INT DEFAULT 10,
    phys_defense INT DEFAULT 0,
    speed INT DEFAULT 0,
    gear_tax_total INT DEFAULT 0,
    passive_traits JSONB DEFAULT '[]'::jsonb,
    skills JSONB DEFAULT '[]'::jsonb,
    mastery_perks JSONB DEFAULT '[]'::jsonb,
    main_type VARCHAR(50),
    sub_type VARCHAR(50),
    final_type VARCHAR(50),
    power_null_track VARCHAR(50),
    offense_skill VARCHAR(50),
    defense_skill VARCHAR(50),
    equipped_armor VARCHAR(50),
    equipped_weapon VARCHAR(50),
    equipped_social_weapon VARCHAR(50) DEFAULT 'Iron Warmaster Baton',
    equipped_social_armor VARCHAR(50) DEFAULT 'Keepsake Locket of the Hearth',
    max_composure INT DEFAULT 20,
    current_quest_beat INT DEFAULT 0,
    gold INT DEFAULT 50,
    inventory JSONB DEFAULT '[]'::jsonb,
    xp INT DEFAULT 0,
    level INT DEFAULT 1,
    skill_points INT DEFAULT 0,
    skill_ranks JSONB DEFAULT '{}'::jsonb,
    difficulty VARCHAR(20) DEFAULT 'survivor',
    faction_reputations JSONB DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS sim_game_saves (
    id SERIAL PRIMARY KEY,
    slot_name VARCHAR(100) NOT NULL,
    player_id INT,
    character_data JSONB NOT NULL,
    world_pos JSONB NOT NULL,
    story_state JSONB NOT NULL,
    difficulty VARCHAR(20) DEFAULT 'survivor',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sim_character_memorials (
    id SERIAL PRIMARY KEY,
    player_name VARCHAR(100) NOT NULL,
    kingdom VARCHAR(50),
    species VARCHAR(50),
    lineage VARCHAR(50),
    level INT DEFAULT 1,
    gold INT DEFAULT 0,
    equipped_weapon VARCHAR(100),
    equipped_armor VARCHAR(100),
    sector_x INT DEFAULT 0,
    sector_y INT DEFAULT 0,
    difficulty VARCHAR(20) DEFAULT 'hardcore',
    cause_of_death TEXT DEFAULT 'Fell in combat',
    fallen_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sim_npc_instances (
    id VARCHAR(100) PRIMARY KEY,
    cell_id INT NOT NULL,
    current_rx INT NOT NULL,
    current_ry INT NOT NULL,
    local_pos INT[] NOT NULL,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(120) NOT NULL,
    kingdom VARCHAR(50),
    species VARCHAR(50),
    lineage VARCHAR(50),
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    faction VARCHAR(100),
    hp INT NOT NULL,
    max_hp INT NOT NULL,
    disposition INT NOT NULL DEFAULT 0,
    alive BOOLEAN NOT NULL DEFAULT true,
    equipped_weapon VARCHAR(100),
    equipped_armor VARCHAR(100),
    stat_affinity VARCHAR(20),
    stats JSONB NOT NULL DEFAULT '{}'::jsonb,
    inventory JSONB DEFAULT '[]'::jsonb,
    memory_notes JSONB DEFAULT '[]'::jsonb,
    wander_anchor INT[] DEFAULT ARRAY[128, 128],
    home_pos INT[] DEFAULT ARRAY[128, 128],
    work_pos INT[] DEFAULT ARRAY[128, 128],
    current_task VARCHAR(50) DEFAULT 'IDLE',
    target_destination INT[],
    schedule_state VARCHAR(50) DEFAULT 'WORK',
    instinct VARCHAR(30) DEFAULT 'WARY',
    temper VARCHAR(30) DEFAULT 'STOIC',
    needs JSONB DEFAULT '{"food":0.8,"rest":0.8,"coin":0.5,"safety":0.8,"company":0.5}'::jsonb,
    mood JSONB DEFAULT '{"fear":0.1,"anger":0.1,"joy":0.2}'::jsonb,
    beliefs JSONB DEFAULT '[]'::jsonb,
    social_links JSONB DEFAULT '[]'::jsonb,
    trade_price_mult FLOAT DEFAULT 1.0,
    processed_for_economy BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_sim_npc_instances_loc ON sim_npc_instances(cell_id, current_rx, current_ry);

CREATE TABLE IF NOT EXISTS sim_gm_memories (
    id SERIAL PRIMARY KEY,
    player_id INT DEFAULT 1,
    sector_key VARCHAR(50),
    timestamp BIGINT NOT NULL,
    summary TEXT NOT NULL,
    tags JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_gm_memories_player ON sim_gm_memories(player_id);

CREATE TABLE IF NOT EXISTS sim_world_vault_sectors (
    cell_id INT NOT NULL,
    rx INT NOT NULL,
    ry INT NOT NULL,
    biome_id SMALLINT NOT NULL,
    elevation SMALLINT NOT NULL DEFAULT 500,
    moisture SMALLINT NOT NULL DEFAULT 500,
    chaos_radiation SMALLINT NOT NULL DEFAULT 0,
    infrastructure_mask INT NOT NULL DEFAULT 0,
    poi_type VARCHAR(64) NULL,
    compressed_terrain BYTEA NULL,
    name VARCHAR(128) NULL,
    props JSONB DEFAULT '[]'::jsonb,
    npcs JSONB DEFAULT '[]'::jsonb,
    features JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (cell_id, rx, ry)
);
CREATE INDEX IF NOT EXISTS idx_vault_coords ON sim_world_vault_sectors(cell_id, rx, ry);

CREATE TABLE IF NOT EXISTS sim_world_landmarks (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    cell_id INT NOT NULL,
    sector_x INT NOT NULL,
    sector_y INT NOT NULL,
    landmark_type VARCHAR(50) NOT NULL,
    resource_type VARCHAR(50) NULL,
    resource_richness INT DEFAULT 100,
    faction_owner_id INT,
    historical_origin TEXT NOT NULL,
    current_status VARCHAR(50) DEFAULT 'ACTIVE'
);
CREATE INDEX IF NOT EXISTS idx_landmarks_resource ON sim_world_landmarks(resource_type);
CREATE INDEX IF NOT EXISTS idx_landmarks_cell ON sim_world_landmarks(cell_id);

CREATE TABLE IF NOT EXISTS sim_grind_canyons (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    cell_id INT NOT NULL,
    sector_x INT NOT NULL DEFAULT 50,
    sector_y INT NOT NULL DEFAULT 50,
    dragon_name VARCHAR(50) NOT NULL,
    dragon_domain VARCHAR(50) NOT NULL,
    depth_meters INT NOT NULL DEFAULT 250,
    dragonstone_richness INT NOT NULL DEFAULT 120,
    artifacts_remaining INT NOT NULL DEFAULT 3,
    stability_ticks_remaining INT NOT NULL DEFAULT 8,
    total_duration_ticks INT NOT NULL DEFAULT 8,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    miner_crew_name VARCHAR(120) NOT NULL,
    active_miners INT NOT NULL DEFAULT 12,
    opened_tick INT NOT NULL DEFAULT 1,
    closed_tick INT,
    inventory JSONB DEFAULT '[]'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_grind_canyons_cell_status ON sim_grind_canyons(cell_id, status);

CREATE TABLE IF NOT EXISTS sim_global_events (
    id SERIAL PRIMARY KEY,
    layer VARCHAR(50),
    type VARCHAR(50),
    message TEXT,
    regional_x INT,
    regional_y INT,
    radius INT,
    intensity FLOAT,
    velocity_x INT,
    velocity_y INT,
    duration INT
);

CREATE TABLE IF NOT EXISTS sim_chaos_flows (
    flow_id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    dragon_name VARCHAR(100) NOT NULL,
    elemental_power VARCHAR(50) NOT NULL,
    source_angle FLOAT NOT NULL,
    source_coord JSONB NOT NULL,
    sink_coord JSONB NOT NULL,
    current_surge FLOAT NOT NULL DEFAULT 1.0,
    current_width FLOAT NOT NULL DEFAULT 2.5,
    meander_offset FLOAT NOT NULL DEFAULT 0.0,
    waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
    narrow_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sim_player_mutations (
    id SERIAL PRIMARY KEY,
    player_id INT NOT NULL,
    mutation_key VARCHAR(100) NOT NULL,
    mutation_name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    stat_modifiers JSONB DEFAULT '{}'::jsonb,
    acquired_at_tick INT DEFAULT 1,
    acquired_source VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS sim_roads (
    id SERIAL PRIMARY KEY,
    name TEXT,
    road_group TEXT,
    length REAL,
    points JSONB,
    source_cell_id INT,
    dest_cell_id INT
);

CREATE TABLE IF NOT EXISTS sim_faction_wars (
    id SERIAL PRIMARY KEY,
    attacker_faction_id INT,
    defender_faction_id INT,
    is_active BOOLEAN DEFAULT TRUE,
    started_tick INT DEFAULT 1
);

CREATE TABLE IF NOT EXISTS population_demographics (
    citizen_id SERIAL PRIMARY KEY,
    settlement_id INT,
    home_cell_id INT,
    name TEXT NOT NULL,
    profession TEXT,
    species TEXT,
    is_null BOOLEAN NOT NULL DEFAULT TRUE,
    spark_tier VARCHAR(30) DEFAULT 'NONE',
    attunement_level FLOAT DEFAULT 0.0,
    chaos_attraction_index FLOAT DEFAULT 0.0,
    temper VARCHAR(30) DEFAULT 'STOIC',
    instinct VARCHAR(30) DEFAULT 'WARY',
    motivation TEXT DEFAULT 'Survive and provide',
    traits JSONB DEFAULT '[]'::jsonb,
    social_links JSONB DEFAULT '[]'::jsonb,
    allegiance_status VARCHAR(50) DEFAULT 'CIVILIAN',
    unit_size INT DEFAULT 12,
    life_stage VARCHAR(20) DEFAULT 'ADULT',
    age INT DEFAULT 25,
    childhood_background TEXT,
    is_immigrant BOOLEAN DEFAULT FALSE,
    cause_of_death TEXT,
    workplace_type TEXT,
    workplace_name TEXT,
    birthplace TEXT,
    want TEXT,
    flaw TEXT,
    line_wont_cross TEXT
) WITH (autovacuum_vacuum_scale_factor = 0.02);
CREATE INDEX IF NOT EXISTS idx_pop_settlement ON population_demographics(settlement_id);
CREATE INDEX IF NOT EXISTS idx_pop_spark ON population_demographics(spark_tier);
CREATE INDEX IF NOT EXISTS idx_pop_allegiance ON population_demographics(allegiance_status);
CREATE INDEX IF NOT EXISTS idx_pop_stage ON population_demographics(settlement_id, life_stage);
CREATE INDEX IF NOT EXISTS idx_pop_demo_workplace ON population_demographics(workplace_type);
CREATE INDEX IF NOT EXISTS idx_pop_logistics_civilians
    ON population_demographics(settlement_id, profession, citizen_id)
    WHERE allegiance_status = 'CIVILIAN' AND life_stage = 'ADULT'
      AND profession IN ('Merchant Factor', 'Merchant Trader', 'Caravan Drover', 'Caravan Guard', 'Sailor', 'Aether-Crew');

CREATE TABLE IF NOT EXISTS sim_sector_layers (
    cell_id INT NOT NULL,
    rx INT NOT NULL,
    ry INT NOT NULL,
    z_layer INT NOT NULL,
    layer_name VARCHAR(128) NOT NULL,
    compressed_terrain BYTEA NOT NULL,
    props JSONB DEFAULT '[]'::jsonb,
    npcs JSONB DEFAULT '[]'::jsonb,
    features JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (cell_id, rx, ry, z_layer)
);
CREATE INDEX IF NOT EXISTS idx_sector_layers_lookup ON sim_sector_layers(cell_id, rx, ry, z_layer);

-- Environmental tags per cell (engine/cellTags.ts keeps the same definition for live databases)
CREATE TABLE IF NOT EXISTS sim_cell_tags (
    cell_id INT NOT NULL,
    z_layer INT NOT NULL DEFAULT 0,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    PRIMARY KEY (cell_id, z_layer)
);

`;

export async function resetWorld(): Promise<{ message: string; stats: Record<string, number> }> {
  const client = await pool.connect();
  let released = false;

  try {
    console.log("[resetWorld] Ensuring database schema and tables exist...");
    await client.query(DDL);
    client.release();
    released = true;
    await migrate(pool);

    console.log("[resetWorld] Ingesting authentic Ostraka_full.map atlas & world datasets...");
    await ingestHolgalandMap();

    console.log("[resetWorld] Building hierarchical supply chain & trade routes...");
    await buildSupplyChainHierarchy();

    console.log("[resetWorld] Populating deterministic paragon & citizen motives (want / flaw / line_wont_cross)...");
    await ensureParagonMotivesPopulated(pool);
    await ensureCitizenMotivesPopulated(pool);

    console.log("[resetWorld] Aligning citizen unit_size with burg record density...");
    const unitBurgs = await pool.query(`
      SELECT b.burg_id, b.pop_null, COALESCE(b.pop_attuned, 0) AS pop_attuned, COUNT(d.citizen_id)::int AS records
      FROM sim_burg_economy b
      JOIN population_demographics d ON d.settlement_id = b.burg_id AND d.allegiance_status NOT IN ('DECEASED', 'DEPARTED')
      GROUP BY b.burg_id
    `);
    if (unitBurgs.rows.length > 0) {
      const uIds: number[] = [];
      const uSizes: number[] = [];
      for (const b of unitBurgs.rows) {
        uIds.push(Number(b.burg_id));
        uSizes.push(recordLedger(Number(b.pop_null), Number(b.pop_attuned), Number(b.records)).unit);
      }
      await pool.query(`
        UPDATE population_demographics d SET unit_size = v.unit
        FROM (SELECT unnest($1::int[]) AS burg_id, unnest($2::int[]) AS unit) v
        WHERE d.settlement_id = v.burg_id AND d.allegiance_status NOT IN ('DECEASED', 'DEPARTED') AND d.unit_size IS DISTINCT FROM v.unit
      `, [uIds, uSizes]);
    }

    console.log("[resetWorld] Seeding 24 founding Grey Wardens (12 Crypt Elders + 12 Prison Sentinels) from demographics...");
    const grovesRes = await pool.query(`SELECT id, cell_id, dragon_name, power_domain FROM sim_sacred_groves ORDER BY id ASC`);
    const sparkRes = await pool.query(`
      SELECT citizen_id, name, profession, species, spark_tier, temper, instinct, motivation, settlement_id
      FROM population_demographics
      WHERE life_stage = 'ADULT' AND allegiance_status = 'CIVILIAN' AND is_null = false
      ORDER BY CASE WHEN spark_tier = 'ADEPT' THEN 1 WHEN spark_tier = 'CHANNELER' THEN 2 ELSE 3 END, citizen_id ASC
      LIMIT 24
    `);
    const wardenCitizens = sparkRes.rows;
    if (wardenCitizens.length > 0) {
      const usedIds: number[] = [];
      for (let i = 0; i < wardenCitizens.length; i++) {
        const c = wardenCitizens[i];
        usedIds.push(Number(c.citizen_id));
        const isElder = i < 12;
        const grove = grovesRes.rows[i % Math.max(1, grovesRes.rows.length)];
        await pool.query(`
          INSERT INTO sim_agents (
            name, citizen_name, profession, species, spark_tier,
            personality_temper, personality_instinct, motivation,
            role, sub_role, home_burg_id, location_cell_id, target_cell_id, target_grove_id,
            state, corruption, age_ticks, active_plot
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8,
            'Warden', $9, $10, $11, $12, $13,
            $14, 0, $15, $16
          )
        `, [
          `${isElder ? 'Elder' : 'Warden'} ${c.name}`,
          c.name,
          c.profession,
          c.species,
          c.spark_tier,
          c.temper || 'STOIC',
          c.instinct || 'VIGILANT',
          c.motivation || 'Guard the 12 Dragon Seals against Shlaar',
          isElder ? 'Crypt_Elder' : 'Warden_Sentinel',
          c.settlement_id,
          isElder ? VERGE_COORD.cell : (grove?.cell_id || VERGE_COORD.cell),
          grove?.cell_id || VERGE_COORD.cell,
          grove?.id || 1,
          isElder ? 'SPIRE_CRYPT_VIGIL' : 'PATROLLING_FLOW',
          isElder ? 65 : 28,
          isElder
            ? `Maintaining eternal vigil over the ${grove?.power_domain || 'Primordial'} flow beneath The Verge`
            : `Patrolling the ${grove?.dragon_name || 'Dragon'} Prison perimeter (${grove?.power_domain || 'Seal'})`
        ]);
      }
      await pool.query(
        `UPDATE population_demographics SET allegiance_status = 'WARDEN' WHERE citizen_id = ANY($1::int[])`,
        [usedIds]
      );
      // The wardens leave their towns for the Verge: their people leave the towns' headcount with them.
      await pool.query(
        `UPDATE sim_burg_economy b
         SET pop_null = GREATEST(0, b.pop_null - v.nulls), pop_attuned = GREATEST(0, COALESCE(b.pop_attuned, 0) - v.attuned)
         FROM (
           SELECT settlement_id AS burg_id,
                  SUM(CASE WHEN is_null THEN COALESCE(unit_size, 12) ELSE 0 END)::int AS nulls,
                  SUM(CASE WHEN is_null THEN 0 ELSE COALESCE(unit_size, 12) END)::int AS attuned
           FROM population_demographics WHERE citizen_id = ANY($1::int[]) AND settlement_id IS NOT NULL
           GROUP BY settlement_id
         ) v
         WHERE b.burg_id = v.burg_id`,
        [usedIds]
      );
    }

    console.log("[resetWorld] Seeding initial Excelsis Citadel (burg_id 1) tactical sector layers...");
    const roroRes = await pool.query(`
      SELECT b.*, c.faction_id, f.name AS faction_name
      FROM sim_burg_economy b
      LEFT JOIN sim_cells c ON c.id = b.cell_id
      LEFT JOIN sim_factions f ON f.id = c.faction_id
      ORDER BY (b.burg_id = 1) DESC, b.burg_id ASC LIMIT 1
    `);
    if (roroRes.rows.length > 0) {
      const burg = roroRes.rows[0];
      const seedCellId = Number(burg.cell_id);
      const [citRes, lairRes, paragonRes] = await Promise.all([
        pool.query(`SELECT citizen_id, name, profession, species, spark_tier, temper, instinct, motivation, want, flaw, line_wont_cross, workplace_type, workplace_name, childhood_background, allegiance_status FROM population_demographics WHERE (home_cell_id = $1 OR settlement_id = $2) AND life_stage = 'ADULT' AND allegiance_status NOT IN ('DECEASED', 'DEPARTED') ORDER BY citizen_id ASC LIMIT 60`, [seedCellId, burg.burg_id]),
        pool.query(`SELECT l.*, o.name AS cartel_name, o.type AS cartel_type, o.contraband_types FROM sim_fringe_lairs l JOIN sim_outlaw_factions o ON o.id = l.faction_id WHERE l.burg_id = $1 OR l.cell_id = $2`, [burg.burg_id, seedCellId]),
        pool.query(`SELECT * FROM sim_paragons WHERE burg_id = $1`, [burg.burg_id])
      ]);
      const layers = generateBurgSectorLayers(
        burg,
        burg.faction_name || 'Provincial Sovereignty',
        seedCellId,
        citRes.rows,
        lairRes.rows,
        paragonRes.rows
      );
      await seedLayerNarrative(pool, seedCellId, layers.layer0.npcs);
      await pool.query(
        `INSERT INTO sim_sector_layers (cell_id, rx, ry, z_layer, layer_name, compressed_terrain, props, npcs, features)
         VALUES
         ($1, 50, 50, -1, $2, $3, $4, $5, $6),
         ($1, 50, 50, 0, $7, $8, $9, $10, $11),
         ($1, 50, 50, 1, $12, $13, $14, $15, $16)
         ON CONFLICT (cell_id, rx, ry, z_layer) DO UPDATE SET
           compressed_terrain = EXCLUDED.compressed_terrain,
           props = EXCLUDED.props,
           npcs = EXCLUDED.npcs,
           features = EXCLUDED.features`,
        [
          seedCellId,
          layers.layerMinus1.name, zlib.gzipSync(layers.layerMinus1.grid), JSON.stringify(layers.layerMinus1.props), JSON.stringify(layers.layerMinus1.npcs), JSON.stringify(layers.layerMinus1.features),
          layers.layer0.name, zlib.gzipSync(layers.layer0.grid), JSON.stringify(layers.layer0.props), JSON.stringify(layers.layer0.npcs), JSON.stringify(layers.layer0.features),
          layers.layerPlus1.name, zlib.gzipSync(layers.layerPlus1.grid), JSON.stringify(layers.layerPlus1.props), JSON.stringify(layers.layerPlus1.npcs), JSON.stringify(layers.layerPlus1.features)
        ]
      );
    }

    console.log("[resetWorld] Backfilling unified entity registry & population cohorts...");
    await backfillEntities(pool, 1);
    await backfillPopulationCohorts(pool, { tick: 1 });

    console.log("[resetWorld] Running initial Tick 1...");
    const tick1 = await executeMasterTick();
    console.log(`[resetWorld] Tick ${tick1.currentTick} complete (${tick1.status}, ${tick1.totalMs}ms).`);

    const [factionsRes, cellsRes, burgsRes, paragonsRes, citizensRes, agentsRes, threadsRes] = await Promise.all([
      pool.query("SELECT COUNT(*) as c FROM sim_factions"),
      pool.query("SELECT COUNT(*) as c FROM sim_cells"),
      pool.query("SELECT COUNT(*) as c FROM sim_burg_economy"),
      pool.query("SELECT COUNT(*) as c FROM sim_paragons"),
      pool.query("SELECT COUNT(*) as c FROM population_demographics"),
      pool.query("SELECT COUNT(*) as c FROM sim_agents"),
      pool.query("SELECT COUNT(*) as c FROM sim_threads WHERE state IN ('open', 'escalated')")
    ]);

    const stats = {
      tick: tick1.currentTick,
      factions: parseInt(factionsRes.rows[0].c, 10),
      cells: parseInt(cellsRes.rows[0].c, 10),
      burgs: parseInt(burgsRes.rows[0].c, 10),
      paragons: parseInt(paragonsRes.rows[0].c, 10),
      citizens: parseInt(citizensRes.rows[0].c, 10),
      openThreads: parseInt(threadsRes.rows[0].c, 10),
      agents: parseInt(agentsRes.rows[0].c, 10),
    };

    console.log("[resetWorld] Done:", stats);
    return { message: "Ostraka world reset successfully completed.", stats };
  } catch (err: any) {
    console.error("[resetWorld] Error during world reset:", err);
    throw err;
  } finally {
    if (!released) client.release();
  }
}
