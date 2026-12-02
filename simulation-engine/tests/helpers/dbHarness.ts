import dotenv from "dotenv";
import path from "node:path";
import { after } from "node:test";
import { Pool, type PoolClient } from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export function getTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const base = process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/ostraka";
  return base.replace(/\/[^/]+$/, "/fmg_test");
}

// Ensure any in-process import of src/db/pool.ts targets the isolated test database & seed.
process.env.DATABASE_URL = getTestDatabaseUrl();
process.env.SIM_SEED = process.env.SIM_SEED || "ostraka";
process.env.ISOLATE_KEEP_POOL = "1";

let sharedPool: Pool | null = null;

export function getTestPool(): Pool {
  if (!sharedPool) {
    sharedPool = new Pool({ connectionString: getTestDatabaseUrl() });
  }
  return sharedPool;
}

export async function closeTestPool(): Promise<void> {
  if (sharedPool) {
    await sharedPool.end();
    sharedPool = null;
  }
  // Also tear down the app's shared pool if a migrated suite imported src/db/pool.ts.
  try {
    const mod = await import("../../src/db/pool.js");
    const appPool: any = mod.default;
    if (appPool && !appPool.ending && !appPool.ended) {
      await appPool.end();
    }
  } catch {
    // Ignore if app pool was never initialized.
  }
}

after(async () => {
  await closeTestPool();
});

export async function ensureTestWorldReady(): Promise<void> {
  const client = await getTestPool().connect();
  try {
    await client.query(`SELECT COALESCE(MAX(tick), 0)::int AS t FROM sim_calendar`);
    const { migrate } = await import("../../src/db/migrate.js");
    await migrate(client);
  } finally {
    client.release();
  }
}

/**
 * Runs `fn` inside a `BEGIN ... ROLLBACK` transaction so integration tests never leak mutations.
 */
export async function withTestTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getTestPool().connect();
  try {
    await client.query("BEGIN");
    return await fn(client);
  } finally {
    await client.query("ROLLBACK").catch(() => {});
    client.release();
  }
}
