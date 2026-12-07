#!/usr/bin/env bash
# Run ChartDB locally: a self-hosted, dbdiagram.io-like ER diagram editor.
#
# ChartDB is a static web app; it never receives database credentials. Import
# the generated DDL (docs/erd/schema.sql) through its "Import" dialog.
#
# Usage:
#   scripts/erd-ui.sh          # start (and regenerate schema.sql)
#   scripts/erd-ui.sh stop     # stop and remove the container
#   scripts/erd-ui.sh status   # show container state
#
# Environment:
#   CHARTDB_PORT   local port   (default 8090)
#   CHARTDB_IMAGE  docker image (default ghcr.io/chartdb/chartdb:latest)
#   CHARTDB_NAME   container    (default chartdb)
set -euo pipefail

cd "$(dirname "$0")/.."

port="${CHARTDB_PORT:-8090}"
image="${CHARTDB_IMAGE:-ghcr.io/chartdb/chartdb:latest}"
name="${CHARTDB_NAME:-chartdb}"

start() {
  echo "Generating docs/erd/schema.sql from the Prisma schema..."
  (
    cd apps/api
    pnpm exec prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script
  ) >docs/erd/schema.sql

  docker rm -f "$name" >/dev/null 2>&1 || true
  echo "Starting ChartDB on http://127.0.0.1:$port ..."
  docker run -d --name "$name" -p "127.0.0.1:$port:80" "$image" >/dev/null

  local code=""
  for _ in $(seq 1 40); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port" || true)"
    [[ "$code" == "200" ]] && break
    sleep 0.5
  done
  if [[ "$code" != "200" ]]; then
    echo "ChartDB failed to start:" >&2
    docker logs "$name" >&2 || true
    exit 1
  fi

  echo
  echo "ChartDB is ready: http://127.0.0.1:$port"
  echo "In the UI: Import -> PostgreSQL -> paste docs/erd/schema.sql"
  echo "Stop with: scripts/erd-ui.sh stop"
}

case "${1:-start}" in
  start) start ;;
  stop)
    docker rm -f "$name" >/dev/null 2>&1 && echo "Stopped ChartDB." || echo "ChartDB is not running."
    ;;
  status)
    docker ps --filter "name=^${name}$" --format '{{.Names}} {{.Status}} {{.Ports}}' || true
    ;;
  -h | --help)
    sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  *)
    echo "Unknown command: $1" >&2
    echo "Usage: scripts/erd-ui.sh [start|stop|status]" >&2
    exit 1
    ;;
esac
