/**
 * Moves the Coastal Theocracy's towns under the sea on a world made before that rule (engine/macro/aquatic/relocate.ts).
 * New worlds do this when they are made (ingestHolgalandMap.ts). Idempotent; run with the world paused.
 *
 *   node dist/db/relocateSeaTowns.js            (uses DATABASE_URL)
 */
import { relocateSeaTowns } from "../engine/macro/aquatic/relocate.js";

if (require.main === module) {
  (async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pool = require("./pool.js").default;
    const client = await pool.connect();
    try {
      const tick = Number((await client.query(`SELECT COALESCE(max(tick), 0) AS t FROM sim_events`)).rows[0]?.t) || 0;
      await client.query("BEGIN");
      const res = await relocateSeaTowns(client, { tick });
      await client.query("COMMIT");
      for (const m of res.moved) console.log(`[relocateSeaTowns] ${m.name} (#${m.burgId}) moved from cell ${m.fromCell} to the ${m.zone} at cell ${m.toCell}`);
      console.log(`[relocateSeaTowns] ${res.moved.length} towns moved under the sea; kept on land to trade: ${res.keptOnLand.join(", ") || "none"}`);
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
      await pool.end();
    }
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
