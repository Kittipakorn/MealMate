#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

set -a
. ./.env
set +a

PGPORT="${PGPORT:-5432}"
export NODE_ENV=production
export STORAGE_DIR="$PWD/storage"
export DATABASE_URL="postgresql://${APP_DB_USER}:${APP_DB_PASSWORD}@127.0.0.1:${PGPORT}/${POSTGRES_DB}"
export MIGRATION_DATABASE_URL="postgresql://${MIGRATION_DB_USER}:${MIGRATION_DB_PASSWORD}@127.0.0.1:${PGPORT}/${POSTGRES_DB}"

echo "Applying migrations..."
node scripts/migrate.mjs

echo "Refreshing app grants..."
node scripts/grant-app-privileges.mjs

# The running web process never needs migration credentials.
unset MIGRATION_DATABASE_URL MIGRATION_DB_PASSWORD APP_DB_USER

echo "Starting Next.js on 127.0.0.1:${MEALMATE_APP_PORT:-8899}..."
export PORT="${MEALMATE_APP_PORT:-8899}"
exec node node_modules/.bin/next start -H 127.0.0.1 -p "$PORT"
