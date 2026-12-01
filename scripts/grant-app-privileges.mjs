/**
 * Re-apply least-privilege grants after every migration.
 *
 * Runs as the migrator role (MIGRATION_DATABASE_URL) and grants the runtime app
 * role SELECT/INSERT/UPDATE only — never DELETE, DDL, or superuser rights.
 * Idempotent; existing installations get the same grants as fresh ones.
 */
import pg from "pg";

const url = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error("MIGRATION_DATABASE_URL is required");
  process.exit(1);
}
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("grant-app-privileges.mjs expects a PostgreSQL URL");
  process.exit(1);
}

const appRole = process.env.APP_DB_USER ?? "mealmate_app";
if (!/^[A-Za-z_][A-Za-z0-9_]{0,62}$/.test(appRole)) {
  console.error("APP_DB_USER is not a valid PostgreSQL identifier");
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: url, max: 1 });

try {
  await pool.query(`GRANT USAGE ON SCHEMA public TO ${appRole}`);
  await pool.query(
    `GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO ${appRole}`,
  );
  await pool.query(
    `REVOKE DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM ${appRole}`,
  );
  await pool.query(
    `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${appRole}`,
  );

  // Cover objects the next migration creates.
  await pool.query(
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE ON TABLES TO ${appRole}`,
  );
  await pool.query(
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ${appRole}`,
  );
  await pool.query(
    `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE ON TYPES TO ${appRole}`,
  );

  // Existing enum/domain/composite types (meal_type, message_role, …).
  await pool.query(`
    DO $$
    DECLARE r record;
    BEGIN
      FOR r IN
        SELECT t.typname
        FROM pg_type t
        JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public' AND t.typtype IN ('e', 'd', 'c')
      LOOP
        EXECUTE format('GRANT USAGE ON TYPE public.%I TO ${appRole}', r.typname);
      END LOOP;
    END
    $$;
  `);

  console.log(`app privileges refreshed for ${appRole} (SELECT/INSERT/UPDATE only)`);
} finally {
  await pool.end();
}
