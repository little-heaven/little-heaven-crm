import { Pool, type QueryResultRow } from "pg";

// Reuses the PostgreSQL schema owned by the backend's Alembic migrations.
const globalForPool = globalThis as unknown as { __lhPool?: Pool };

function pool(): Pool {
  if (!globalForPool.__lhPool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not configured");
    globalForPool.__lhPool = new Pool({ connectionString: url.replace(/^postgresql\+\w+:/, "postgresql:"), max: 10 });
  }
  return globalForPool.__lhPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query<T>(sql, params)).rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(sql, params))[0] ?? null;
}

export async function transaction<T>(fn: (run: typeof query) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  const run = async <R extends QueryResultRow>(sql: string, params: unknown[] = []) => (await client.query<R>(sql, params)).rows;
  try {
    await client.query("BEGIN");
    const result = await fn(run as typeof query);
    await client.query("COMMIT");
    return result;
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
