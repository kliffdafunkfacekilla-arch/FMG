-- 0014_marine.sql: the sea as land in reverse (docs/ECONOMY_AND_LAND_DESIGN.md §7).
-- marine_zone: 1 shelf, 2 reef, 3 kelp forest, 4 pelagic, 5 abyssal plain, 6 trench, 7 frozen (NULL on land).
-- current_x/current_y: the surface current (unit vector); upwelling: water rising from the deep (gathered like a
-- river); eco_nutrients: what feeds marine life, moved weekly by the ecology step. Filled by db/marineSetup.ts.

ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS marine_zone SMALLINT;
ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS current_x REAL DEFAULT 0;
ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS current_y REAL DEFAULT 0;
ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS upwelling REAL DEFAULT 0;
ALTER TABLE sim_cells ADD COLUMN IF NOT EXISTS eco_nutrients REAL DEFAULT 0;
