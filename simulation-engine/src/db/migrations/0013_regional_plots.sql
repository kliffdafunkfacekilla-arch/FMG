-- 0013_regional_plots.sql: where a town's buildings stand on its regional map (docs/ECONOMY_AND_LAND_DESIGN.md §6).
-- Each global cell opens into a 100 x 100 regional grid; a plot is one regional cell holding one district,
-- outpost, farm, camp, quarry or mine. Only built cells are stored; the rest of the land is regenerated
-- from the map seed.

CREATE TABLE IF NOT EXISTS sim_regional_plots (
  id           SERIAL PRIMARY KEY,
  cell_id      INT NOT NULL,
  rx           SMALLINT NOT NULL,
  ry           SMALLINT NOT NULL,
  burg_id      INT NOT NULL,
  kind         TEXT NOT NULL,
  level        INT NOT NULL DEFAULT 1,
  created_tick INT NOT NULL DEFAULT 0,
  UNIQUE (cell_id, rx, ry)
);

CREATE INDEX IF NOT EXISTS idx_regional_plots_burg ON sim_regional_plots (burg_id, kind);
