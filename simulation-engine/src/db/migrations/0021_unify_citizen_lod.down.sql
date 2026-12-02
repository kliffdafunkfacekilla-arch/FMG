DROP INDEX IF EXISTS idx_population_demographics_sim_lod;

ALTER TABLE population_demographics
  DROP COLUMN IF EXISTS entity_meta,
  DROP COLUMN IF EXISTS sim_lod;
