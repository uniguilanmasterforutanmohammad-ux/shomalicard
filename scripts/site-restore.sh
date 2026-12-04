#!/usr/bin/env bash
# Restore a full-site backup created by scripts/site-backup.sh.
#
# DESTRUCTIVE: replaces the current database contents and object storage.
# Only run this on an explicit user command. A safety backup is taken first.
#
# Usage:
#   scripts/site-restore.sh --yes <site-YYYYMMDDTHHMMSSZ.tar.gz>
#
# Environment:
#   COMPOSE_FILE / ENV_FILE / COMPOSE_PROJECT / MINIO_VOLUME / TOOL_IMAGE
#   SKIP_SAFETY_BACKUP=true   skip the pre-restore backup (not recommended)
set -euo pipefail

cd "$(dirname "$0")/.."

compose_file="${COMPOSE_FILE:-docker-compose.prod.yml}"
env_file="${ENV_FILE:-.env.production}"
compose_project="${COMPOSE_PROJECT:-shomalicard-main}"
tool_image="${TOOL_IMAGE:-alpine:3.20}"
confirmed=false
archive=""

for arg in "$@"; do
  case "$arg" in
    --yes) confirmed=true ;;
    -h | --help)
      sed -n '2,16p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    -*)
      echo "error: unknown option: $arg" >&2
      exit 2
      ;;
    *)
      archive="$arg"
      ;;
  esac
done

if [[ "$confirmed" != true || -z "$archive" ]]; then
  echo "error: refusing to restore without --yes and an archive path" >&2
  echo "usage: $0 --yes <site-YYYYMMDDTHHMMSSZ.tar.gz>" >&2
  exit 2
fi
if [[ ! -f "$archive" ]]; then
  echo "error: archive not found: $archive" >&2
  exit 1
fi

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

if [[ -f "${archive}.sha256" ]]; then
  echo "==> verifying archive checksum"
  (cd "$(dirname "$archive")" && sha256sum -c "$(basename "$archive").sha256")
fi

tmp_dir="$(mktemp -d)"
cleanup() {
  rm -rf "$tmp_dir"
}
trap cleanup EXIT

echo "==> extracting archive"
tar -C "$tmp_dir" -xzf "$archive"
[[ -f "$tmp_dir/db.dump" ]] || {
  echo "error: archive has no db.dump" >&2
  exit 1
}

if [[ "${SKIP_SAFETY_BACKUP:-false}" != true ]]; then
  echo "==> taking a safety backup before restore"
  BACKUP_DIR="${BACKUP_DIR:-backups}" bash scripts/site-backup.sh --no-drive --quiet
fi

echo "==> stopping application containers"
compose stop api web nginx >/dev/null 2>&1 || true

echo "==> restoring database (${postgres_db})"
compose exec -T postgres pg_restore \
  -U "$postgres_user" -d "$postgres_db" \
  --clean --if-exists --no-owner --no-privileges <"$tmp_dir/db.dump"

if [[ -f "$tmp_dir/minio-data.tar.gz" ]]; then
  minio_volume="${MINIO_VOLUME:-}"
  if [[ -z "$minio_volume" ]]; then
    minio_volume="$(docker volume ls --format '{{.Name}}' | grep -E "(^|_)miniodata$" | grep -F "$compose_project" | head -n 1 || true)"
  fi
  if [[ -z "$minio_volume" ]]; then
    echo "warning: MinIO volume not found; object storage was not restored" >&2
  else
    echo "==> restoring object storage (${minio_volume})"
    compose stop minio >/dev/null 2>&1 || true
    docker run --rm -v "${minio_volume}:/data" -v "${tmp_dir}:/backup:ro" "$tool_image" \
      sh -c 'rm -rf /data/* /data/.[!.]* /data/..?* 2>/dev/null; tar -C /data -xzf /backup/minio-data.tar.gz'
    compose start minio >/dev/null 2>&1 || true
  fi
fi

echo "==> starting application containers"
compose up -d >/dev/null

echo "==> waiting for health"
status=""
for _ in $(seq 1 30); do
  status="$(curl -sS http://127.0.0.1:8080/api/v1/health || true)"
  if [[ "$status" == *'"status":"ok"'* ]]; then
    break
  fi
  sleep 3
done

if [[ "$status" != *'"status":"ok"'* ]]; then
  echo "error: health check failed after restore: ${status:-<no response>}" >&2
  exit 1
fi

echo "restore complete: $archive"
