#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

container="${POSTGRES_CONTAINER:-shomalicard-postgres-1}"
db_user="${POSTGRES_USER:-shomalicard}"
db_name="${POSTGRES_DB:-shomalicard}"
keep="${BACKUP_KEEP:-14}"

mkdir -p backups

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
file="backups/shomalicard-${stamp}.dump"

docker exec "$container" pg_dump -U "$db_user" -d "$db_name" -Fc -f /tmp/shomalicard-backup.dump
docker cp "${container}:/tmp/shomalicard-backup.dump" "$file"
docker exec "$container" rm -f /tmp/shomalicard-backup.dump

find backups -maxdepth 1 -name 'shomalicard-*.dump' -type f -printf '%T@ %p\n' \
  | sort -rn \
  | tail -n +$((keep + 1)) \
  | cut -d' ' -f2- \
  | xargs -r rm -f

echo "Backup written: $file"
