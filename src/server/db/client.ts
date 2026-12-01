import path from "node:path";

import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { getEnv } from "../env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Services accept either the pool or an open transaction. */
export type DbExecutor = Database | DbTransaction;

const globalForDb = globalThis as typeof globalThis & {
  __mealmateDb?: Promise<Database>;
};

async function createDatabase(): Promise<Database> {
  const env = getEnv();

  if (env.DATABASE_URL.startsWith("pglite://")) {
    // Local development without PostgreSQL: an embedded Postgres (WASM) stored
    // in ./data/pglite. Migrations run on first connection.
    const target = env.DATABASE_URL.slice("pglite://".length);
    const dataDir =
      target === ":memory:"
        ? undefined
        : path.resolve(/* turbopackIgnore: true */ process.cwd(), target || "data/pglite");

    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");

    const client = new PGlite(dataDir);
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });
    return db as unknown as Database;
  }

  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: 5,
    application_name: "mealmate",
  });
  return drizzlePg(pool, { schema });
}

export function getDb(): Promise<Database> {
  if (!globalForDb.__mealmateDb) {
    globalForDb.__mealmateDb = createDatabase();
  }
  return globalForDb.__mealmateDb;
}
