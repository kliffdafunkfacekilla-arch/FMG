-- Migration 0020: Index sim_life_events(tick, kind) so monthly retention pruning runs in O(rows pruned).
CREATE INDEX IF NOT EXISTS idx_life_events_tick_kind ON sim_life_events (tick, kind);
