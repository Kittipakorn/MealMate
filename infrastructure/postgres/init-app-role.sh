#!/bin/sh
set -eu

: "${APP_DB_USER:?APP_DB_USER is required}"
: "${APP_DB_PASSWORD:?APP_DB_PASSWORD is required}"
: "${MIGRATION_DB_USER:?MIGRATION_DB_USER is required}"
: "${MIGRATION_DB_PASSWORD:?MIGRATION_DB_PASSWORD is required}"

echo "Creating MealMate roles: ${MIGRATION_DB_USER} (migrator), ${APP_DB_USER} (DML only)"

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_user="$APP_DB_USER" -v app_password="$APP_DB_PASSWORD" \
  -v migrator="$MIGRATION_DB_USER" -v migrator_password="$MIGRATION_DB_PASSWORD" \
  <<'EOSQL'
CREATE ROLE :"migrator" LOGIN PASSWORD :'migrator_password';
CREATE ROLE :"app_user" LOGIN PASSWORD :'app_password';

-- Migrator: schema changes only. Not a superuser.
GRANT CONNECT, CREATE ON DATABASE :"DBNAME" TO :"migrator";
GRANT USAGE, CREATE ON SCHEMA public TO :"migrator";

-- App: read/write rows only. No CREATE, no DROP, no DELETE.
GRANT CONNECT ON DATABASE :"DBNAME" TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"app_user";

ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator" IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator" IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"migrator" IN SCHEMA public
  GRANT USAGE ON TYPES TO :"app_user";
EOSQL
