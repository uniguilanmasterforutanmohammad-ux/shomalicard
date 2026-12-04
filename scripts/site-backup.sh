#!/usr/bin/env bash
# Create a full-site backup: PostgreSQL dump + MinIO objects + config snapshot.
#
# The archive is written to ./backups and, when a storage drive is mounted,
# copied to $BACKUP_DRIVE_PATH. Safe to run from cron.
#
# Usage:
#   scripts/site-backup.sh [--no-drive] [--include-env] [--quiet]
#
# Environment:
#   COMPOSE_FILE          compose file (default: docker-compose.prod.yml)
#   ENV_FILE              env file   (default: .env.production)
#   COMPOSE_PROJECT       compose project name (default: shomalicard-main)
#   BACKUP_DIR            local archive directory (default: backups)
#   BACKUP_DRIVE_PATH     mounted storage drive target (default: /mnt/backup/shomalicard)
#   BACKUP_KEEP           local archives to keep (default: 14)
#   BACKUP_DRIVE_KEEP     drive archives to keep (default: 30)
#   REQUIRE_DRIVE         fail when the drive is not mounted (default: false)
#   INCLUDE_ENV           include .env.production in the archive (default: false)
#   MINIO_VOLUME          override the MinIO docker volume name
#   TOOL_IMAGE            helper image with tar (default: alpine:3.20)
set -euo pipefail

cd "$(dirname "$0")/.."

compose_file="${COMPOSE_FILE:-docker-compose.prod.yml}"
env_file="${ENV_FILE:-.env.production}"
compose_project="${COMPOSE_PROJECT:-shomalicard-main}"
backup_dir="${BACKUP_DIR:-backups}"
drive_path="${BACKUP_DRIVE_PATH:-/mnt/backup/shomalicard}"
keep_local="${BACKUP_KEEP:-14}"
keep_drive="${BACKUP_DRIVE_KEEP:-30}"
require_drive="${REQUIRE_DRIVE:-false}"
include_env="${INCLUDE_ENV:-false}"
tool_image="${TOOL_IMAGE:-alpine:3.20}"
quiet=false
use_drive=true

for arg in "$@"; do
  case "$arg" in
    --no-drive) use_drive=false ;;
    --include-env) include_env=true ;;
    --quiet) quiet=true ;;
    -h | --help)
      sed -n '2,28p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "error: unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

log() {
  [[ "$quiet" == true ]] || echo "$@"
}

read_env() {
  local key="$1"
  [[ -f "$env_file" ]] || return 0
  local line
  line="$(grep -E "^${key}=" "$env_file" | tail -n 1 || true)"
  [[ -n "$line" ]] || return 0
  printf '%s' "${line#*=}" | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

postgres_user="${POSTGRES_USER:-$(read_env POSTGRES_USER)}"
postgres_user="${postgres_user:-shomalicard}"
postgres_db="${POSTGRES_DB:-$(read_env POSTGRES_DB)}"
postgres_db="${postgres_db:-shomalicard}"

compose() {
  if [[ -f "$env_file" ]]; then
    docker compose --env-file "$env_file" -f "$compose_file" "$@"
  else
    docker compose -f "$compose_file" "$@"
  fi
}

mkdir -p "$backup_dir"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
tmp_dir="$(mktemp -d "${backup_dir}/.site-backup-XXXXXX")"
archive="$backup_dir/site-${stamp}.tar.gz"

cleanup() {
  rm -rf "$tmp_dir"
}
trap cleanup EXIT

log "==> dumping database (${postgres_db})"
compose exec -T postgres pg_dump -U "$postgres_user" -d "$postgres_db" -Fc >"$tmp_dir/db.dump"

minio_volume="${MINIO_VOLUME:-}"
if [[ -z "$minio_volume" ]]; then
  minio_volume="$(docker volume ls --format '{{.Name}}' | grep -E "(^|_)miniodata$" | grep -F "$compose_project" | head -n 1 || true)"
fi

if [[ -n "$minio_volume" ]]; then
  log "==> archiving object storage (${minio_volume})"
  docker run --rm -v "${minio_volume}:/data:ro" -v "${tmp_dir}:/backup" "$tool_image" \
    sh -c 'tar -C /data -czf /backup/minio-data.tar.gz .'
else
  log "warning: MinIO volume not found; object storage was not included" >&2
  : >"$tmp_dir/minio-data.missing"
fi

log "==> snapshotting configuration"
mkdir -p "$tmp_dir/config"
for file in "$compose_file" package.json pnpm-lock.yaml; do
  [[ -f "$file" ]] && cp -f "$file" "$tmp_dir/config/"
done
[[ -d infra ]] && cp -R infra "$tmp_dir/config/"
if [[ "$include_env" == true && -f "$env_file" ]]; then
  cp -f "$env_file" "$tmp_dir/config/"
fi

version="$(node -p "require('./package.json').version" 2>/dev/null || echo unknown)"
git_commit="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
db_sha="$(sha256sum "$tmp_dir/db.dump" | cut -d' ' -f1)"
minio_sha="$(sha256sum "$tmp_dir/minio-data.tar.gz" 2>/dev/null | cut -d' ' -f1 || true)"

cat >"$tmp_dir/manifest.json" <<EOF
{
  "kind": "shomalicard-site-backup",
  "createdAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "version": "${version}",
  "gitCommit": "${git_commit}",
  "database": { "user": "${postgres_user}", "name": "${postgres_db}" },
  "minioVolume": "${minio_volume}",
  "includesEnv": ${include_env},
  "checksums": { "db.dump": "${db_sha}", "minio-data.tar.gz": "${minio_sha}" }
}
EOF

log "==> writing archive"
tar -C "$tmp_dir" -czf "$archive" .
(cd "$backup_dir" && sha256sum "$(basename "$archive")" >"$(basename "$archive").sha256")

if [[ "$use_drive" == true ]]; then
  if [[ -d "$drive_path" ]]; then
    log "==> copying archive to ${drive_path}"
    mkdir -p "$drive_path"
    cp -f "$archive" "$archive.sha256" "$drive_path/"
    (cd "$drive_path" && sha256sum -c "$(basename "$archive").sha256" >/dev/null)
  elif [[ "$require_drive" == true ]]; then
    echo "error: backup drive is not mounted at ${drive_path}" >&2
    exit 1
  else
    log "warning: backup drive is not mounted at ${drive_path}; kept local copy only" >&2
  fi
fi

prune() {
  local dir="$1" keep="$2"
  [[ -d "$dir" ]] || return 0
  find "$dir" -maxdepth 1 -type f -name 'site-*.tar.gz' -printf '%T@ %p\n' |
    sort -rn |
    tail -n +$((keep + 1)) |
    cut -d' ' -f2- |
    while read -r old; do
      rm -f "$old" "${old}.sha256"
    done
}

prune "$backup_dir" "$keep_local"
[[ "$use_drive" == true ]] && prune "$drive_path" "$keep_drive"

log "backup written: $archive ($(du -h "$archive" | cut -f1))"
