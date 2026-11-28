-- 0016_knowledge.sql: faction knowledge (docs/ECONOMY_AND_LAND_DESIGN.md §10).
-- Points are earned from milestones, disasters survived, schools, trade, conquest and theft, and never lost.
-- The log remembers which milestones were paid (population peak, each town's highest tier, wars being fought).

ALTER TABLE sim_factions ADD COLUMN IF NOT EXISTS knowledge_points REAL NOT NULL DEFAULT 0;
ALTER TABLE sim_factions ADD COLUMN IF NOT EXISTS knowledge_log JSONB NOT NULL DEFAULT '{}'::jsonb;
