-- 0019_perf_indexes.sql: partial index for citizen social links carrying citizenId (lives/load.ts).
CREATE INDEX IF NOT EXISTS idx_pop_has_cid_links
  ON population_demographics (citizen_id)
  WHERE settlement_id IS NOT NULL
    AND allegiance_status IN ('CIVILIAN', 'ON_CARAVAN')
    AND (social_links @? '$[*].citizenId');
