#!/bin/sh
set -eu

: "${PGHOST:?PGHOST is required}"
: "${PGDATABASE:?PGDATABASE is required}"
: "${PGUSER:?PGUSER is required}"

retention="${BACKUP_RETENTION_DAYS:-14}"
mkdir -p /backups

timestamp="$(date '+%Y%m%d-%H%M')"
target="/backups/mealmate-${timestamp}.dump"
partial="${target}.partial"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] starting backup -> ${target}"
pg_dump --format=custom --no-owner --file="${partial}"

# A dump that cannot be listed is not a usable dump.
pg_restore --list "${partial}" > /dev/null
mv "${partial}" "${target}"

# Keep the retention window (days).
find /backups -maxdepth 1 -type f -name 'mealmate-*.dump' -mtime +"${retention}" -delete
rm -f /backups/*.partial

echo "[$(date '+%Y-%m-%d %H:%M:%S')] backup complete (retention ${retention} days)"
