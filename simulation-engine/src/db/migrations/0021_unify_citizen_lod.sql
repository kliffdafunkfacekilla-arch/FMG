-- Phase 2: Collapse entities bridge rows for citizens into population_demographics.sim_lod + entity_meta

ALTER TABLE population_demographics
  ADD COLUMN IF NOT EXISTS sim_lod TEXT NOT NULL DEFAULT 'BACKGROUND',
  ADD COLUMN IF NOT EXISTS entity_meta JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_population_demographics_sim_lod
  ON population_demographics (sim_lod)
  WHERE sim_lod <> 'BACKGROUND';

-- Backfill sim_lod = 'ACTIVE' and entity_meta from any existing entities bridge rows
UPDATE population_demographics p
SET
  sim_lod = 'ACTIVE',
  entity_meta = COALESCE(p.entity_meta, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
    'lod', e.lod,
    'rx', e.rx,
    'ry', e.ry,
    'z', e.z,
    'x', e.x,
    'y', e.y,
    'createdTick', e.created_tick,
    'diedTick', e.died_tick
  ))
FROM entities e
WHERE e.source_table = 'population_demographics'
  AND e.source_id = p.citizen_id::text;

-- Non-civilian living/active citizens also carry ACTIVE sim_lod
UPDATE population_demographics
SET sim_lod = 'ACTIVE'
WHERE allegiance_status <> 'CIVILIAN'
  AND sim_lod = 'BACKGROUND';

-- Remove redundant bridge rows from entities
DELETE FROM entities
WHERE source_table = 'population_demographics';
