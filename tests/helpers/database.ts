import path from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { Database } from "@/server/db/client";
import * as schema from "@/server/db/schema";

export type TestDatabase = {
  db: Database;
  client: PGlite;
  close: () => Promise<void>;
};

/**
 * In-memory PostgreSQL (WASM). Migrations are the same SQL files production uses,
 * so this also verifies the generated migration.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), "drizzle") });

  return {
    db: db as unknown as Database,
    client,
    close: () => client.close(),
  };
}
