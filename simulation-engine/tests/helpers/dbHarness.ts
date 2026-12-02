import dotenv from "dotenv";
import path from "node:path";
import { Pool, type PoolClient } from "pg";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

export function getTestDatabaseUrl(): string {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  const base = process.env.DATABASE_URL || "postgres://postgres:postgres@localhost:5432/ostraka";
  return base.replace(/\/[^/]+$/, "/fmg_test");
}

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
