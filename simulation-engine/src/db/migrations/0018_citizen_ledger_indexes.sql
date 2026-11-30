-- 0018_citizen_ledger_indexes.sql: the citizen records become the one count of people (docs/CITIZEN_LEDGER_PLAN.md).
-- The town step picks, counts and relabels a town's citizens by where they stand and by trade.
CREATE INDEX IF NOT EXISTS idx_pop_burg_allegiance ON population_demographics (settlement_id, allegiance_status);
CREATE INDEX IF NOT EXISTS idx_pop_burg_profession ON population_demographics (settlement_id, profession);
