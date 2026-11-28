-- 0015_build_projects.sql: buildings under construction (docs/ECONOMY_AND_LAND_DESIGN.md §5).
-- A project's materials are paid when it starts; the town's builders work off work_remaining (worker-days),
-- and when it reaches 0 the building (count of it) is added to sim_infrastructure and the row is deleted.

CREATE TABLE IF NOT EXISTS sim_build_projects (
  id             SERIAL PRIMARY KEY,
  burg_id        INT NOT NULL,
  building       TEXT NOT NULL,
  count          INT NOT NULL DEFAULT 1,
  work_remaining REAL NOT NULL,
  started_tick   INT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_build_projects_burg ON sim_build_projects (burg_id);
