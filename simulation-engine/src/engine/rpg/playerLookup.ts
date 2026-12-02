import type { Db } from "../deltas/types.js";

/**
 * Resolves a valid active player character ID: uses an explicitly supplied positive ID
 * when provided (for manual target selection or intentional stub tests), otherwise looks
 * up the lowest ID in `sim_player_character`, falling back to `1` only if none exist.
 */
export async function resolveActivePlayerId(db: Db, requestedId?: number | null): Promise<number> {
  if (requestedId !== undefined && requestedId !== null && Number.isFinite(Number(requestedId)) && Number(requestedId) > 0) {
    return Number(requestedId);
  }
  const res = await db.query(`SELECT id FROM sim_player_character ORDER BY id ASC LIMIT 1`);
  if (res.rows[0]?.id !== undefined && res.rows[0]?.id !== null) {
    return Number(res.rows[0].id);
  }
  return 1;
}
