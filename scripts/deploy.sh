#!/usr/bin/env bash
# Build the current checkout and ship it to the production server.
#
# Safety rules enforced here:
#   - the database is backed up before any migration runs
#   - only `prisma migrate deploy` is used (never reset/push)
#   - the alooshomal stack is never touched (separate compose project)
#
# Usage:
#   scripts/deploy.sh            # deploy current checkout
#   DEPLOY_HOST=root@1.2.3.4 scripts/deploy.sh
set -euo pipefail

cd "$(dirname "$0")/.."

host="${DEPLOY_HOST:-root@95.38.186.227}"
dir="${DEPLOY_DIR:-/var/www/main.shomalicard.ir}"
compose="docker compose --env-file .env.production -f docker-compose.prod.yml"
version="$(node -p "require('./package.json').version")"

echo "==> deploying v${version} to ${host}:${dir}"

echo "==> building images"
docker compose --profile app build api web

echo "==> backing up production database"
ssh "$host" "cd '$dir' && mkdir -p /root/backups && \
  $compose exec -T postgres sh -c 'pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc' \
    > /root/backups/main-\$(date -u +%Y%m%dT%H%M%SZ).dump"

echo "==> transferring images"
docker save shomalicard-api:latest shomalicard-web:latest \
  | gzip -1 \
  | ssh "$host" 'gunzip | docker load'

echo "==> applying migrations"
ssh "$host" "cd '$dir' && $compose run --rm --no-deps api \
  ./node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma"

echo "==> restarting api and web"
ssh "$host" "cd '$dir' && $compose up -d api web"

echo "==> waiting for health"
for _ in $(seq 1 30); do
  status="$(ssh "$host" 'curl -sS http://127.0.0.1:8080/api/v1/health' || true)"
  if [[ "$status" == *'"status":"ok"'* ]]; then
    echo "health: $status"
    break
  fi
  sleep 3
done

if [[ "${status:-}" != *'"status":"ok"'* ]]; then
  echo "error: health check failed: ${status:-<no response>}" >&2
  exit 1
fi

echo "==> pruning unused images and build cache"
ssh "$host" 'docker image prune -f >/dev/null && docker builder prune -f >/dev/null'

echo "==> v${version} is live"
