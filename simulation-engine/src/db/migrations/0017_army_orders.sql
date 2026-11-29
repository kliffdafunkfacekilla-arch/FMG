-- 0017_army_orders.sql: a faction's orders to its towns to raise companies, and companies standing down
-- (docs/ECONOMY_AND_LAND_DESIGN.md §11.5; engine/macro/military/army.ts).
-- RAISE: a town gathers the unit's building and goods, drafts eight workers and trains them (GATHERING, then
-- TRAINING for days_left days); the company then joins the faction's regiments (DONE).
-- DISBAND: soldiers who stood down or deserted at cell_id; the next day they become people again (DONE).

CREATE TABLE IF NOT EXISTS sim_army_orders (
  id SERIAL PRIMARY KEY,
  faction_id INTEGER NOT NULL,
  burg_id INTEGER,
  cell_id INTEGER,
  order_kind TEXT NOT NULL,
  unit_kind TEXT,
  people INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  days_left INTEGER NOT NULL DEFAULT 0,
  created_tick INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_army_orders_open ON sim_army_orders (status) WHERE status <> 'DONE';
