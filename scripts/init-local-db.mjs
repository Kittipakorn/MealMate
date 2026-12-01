/**
 * One-time setup for running MealMate directly on the Mac (no Docker).
 *
 * Creates the database (if missing) and the two least-privilege roles using
 * your local PostgreSQL superuser. Then `scripts/run-host.sh` applies migrations
 * and grants as the migrator role.
 *
 * Usage:  node --env-file=.env scripts/init-local-db.mjs
 * Admin:  POSTGRES_ADMIN_URL (default: postgresql:///postgres, the local socket)
 */
import pg from "pg";

const adminUrl = process.env.POSTGRES_ADMIN_URL ?? "postgresql:///postgres";
const dbName = process.env.POSTGRES_DB ?? "mealmate";
const migrator = process.env.MIGRATION_DB_USER ?? "mealmate_migrator";
const migratorPassword = process.env.MIGRATION_DB_PASSWORD ?? "";
const app = process.env.APP_DB_USER ?? "mealmate_app";
const appPassword = process.env.APP_DB_PASSWORD ?? "";

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]{0,62}$/;
if (!IDENTIFIER.test(dbName) || !IDENTIFIER.test(migrator) || !IDENTIFIER.test(app)) {
  console.error("POSTGRES_DB / MIGRATION_DB_USER / APP_DB_USER must be valid identifiers");
  process.exit(1);
}
if (!migratorPassword || !appPassword) {
  console.error("MIGRATION_DB_PASSWORD and APP_DB_PASSWORD are required");
  process.exit(1);
}

function sqlLiteral(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

const admin = new pg.Client({ connectionString: adminUrl });

try {
  await admin.connect();

  const exists = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE ${dbName}`);
    console.log(`created database ${dbName}`);
  } else {
    console.log(`database ${dbName} already exists`);
  }
} finally {
  await admin.end();
}

const client = new pg.Client({
  connectionString: adminUrl,
  database: dbName,
});

try {
  await client.connect();

  const roleSql = (role, password) => `
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN
        CREATE ROLE ${role} LOGIN PASSWORD ${sqlLiteral(password)};
      ELSE
        ALTER ROLE ${role} WITH LOGIN PASSWORD ${sqlLiteral(password)};
      END IF;
    END
    $$;
  `;

  await client.query(roleSql(migrator, migratorPassword));
  await client.query(roleSql(app, appPassword));
  console.log(`roles ready: ${migrator}, ${app}`);

  await client.query(`GRANT CONNECT, CREATE ON DATABASE ${dbName} TO ${migrator}`);
  await client.query(`GRANT CONNECT ON DATABASE ${dbName} TO ${app}`);
  await client.query(`GRANT USAGE, CREATE ON SCHEMA public TO ${migrator}`);
  await client.query(`GRANT USAGE ON SCHEMA public TO ${app}`);

  await client.query(`
    ALTER DEFAULT PRIVILEGES FOR ROLE ${migrator} IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE ON TABLES TO ${app}
  `);
  await client.query(`
    ALTER DEFAULT PRIVILEGES FOR ROLE ${migrator} IN SCHEMA public
      GRANT USAGE, SELECT ON SEQUENCES TO ${app}
  `);
  await client.query(`
    ALTER DEFAULT PRIVILEGES FOR ROLE ${migrator} IN SCHEMA public
      GRANT USAGE ON TYPES TO ${app}
  `);

  console.log("grants ready — next: make host-start");
} finally {
  await client.end();
}
