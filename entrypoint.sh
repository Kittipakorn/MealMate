#!/bin/sh
set -eu

echo "Applying database migrations..."
attempt=1
until node scripts/migrate.mjs; do
    if [ "$attempt" -ge 30 ]; then
        echo "Migrations failed after $attempt attempts — giving up" >&2
        exit 1
    fi
    echo "  attempt $attempt failed; retrying in 3s"
    attempt=$((attempt + 1))
    sleep 3
done

echo "Refreshing least-privilege grants for the app role..."
node scripts/grant-app-privileges.mjs

# The running web process never needs the migrator credentials.
unset MIGRATION_DATABASE_URL MIGRATION_DB_PASSWORD APP_DB_USER

echo "Starting Next.js..."
exec node_modules/.bin/next start -H 0.0.0.0 -p "${PORT:-3000}"
