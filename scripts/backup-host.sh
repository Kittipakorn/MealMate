#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

set -a
. ./.env
set +a

DB="${POSTGRES_DB:-mealmate}"
DIR="${BACKUP_DIR_HOST:-$PWD/backups}"
RETENTION="${BACKUP_RETENTION_DAYS:-14}"
mkdir -p "$DIR"

timestamp="$(date '+%Y%m%d-%H%M')"
target="$DIR/mealmate-$timestamp.dump"
partial="$target.partial"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] backup -> $target"
PGDATABASE="$DB" pg_dump --format=custom --no-owner --file="$partial"
PGDATABASE="$DB" pg_restore --list "$partial" > /dev/null
mv "$partial" "$target"

find "$DIR" -maxdepth 1 -type f -name 'mealmate-*.dump' -mtime +"$RETENTION" -delete
rm -f "$DIR"/*.partial

echo "[$(date '+%Y-%m-%d %H:%M:%S')] done (kept $RETENTION days)"
