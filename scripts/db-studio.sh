#!/usr/bin/env bash
# Open Prisma Studio against the production database without exposing Postgres.
#
# The production Postgres container has no published port. This script opens an
# SSH tunnel to the container's Docker-network address, then starts Prisma Studio
# locally bound to 127.0.0.1 only. Nothing listens on a public interface.
#
# Usage:
#   scripts/db-studio.sh            # start tunnel + Studio
#   scripts/db-studio.sh status     # show what is running
#   scripts/db-studio.sh stop       # stop both
#
# Environment:
#   DEPLOY_HOST       SSH target          (default root@95.38.186.227)
#   DEPLOY_DIR        remote compose dir  (default /var/www/main.shomalicard.ir)
#   POSTGRES_CONTAINER remote container   (default shomalicard-main-postgres-1)
#   TUNNEL_PORT       local tunnel port   (default 5433)
#   STUDIO_PORT       local Studio port   (default 5555)
set -euo pipefail

cd "$(dirname "$0")/.."

host="${DEPLOY_HOST:-root@95.38.186.227}"
remote_dir="${DEPLOY_DIR:-/var/www/main.shomalicard.ir}"
container="${POSTGRES_CONTAINER:-shomalicard-main-postgres-1}"
tunnel_port="${TUNNEL_PORT:-5433}"
studio_port="${STUDIO_PORT:-5555}"

state_dir="${TMPDIR:-/tmp}/shomalicard-db-studio"
tunnel_pid_file="$state_dir/tunnel.pid"
studio_pid_file="$state_dir/studio.pid"
tunnel_log="$state_dir/tunnel.log"
studio_log="$state_dir/studio.log"

ssh_opts=(-o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=30)

is_alive() {
  local pid_file="$1"
  [[ -f "$pid_file" ]] && kill -0 "$(cat "$pid_file")" 2>/dev/null
}

port_in_use() {
  ss -ltn "sport = :$1" 2>/dev/null | grep -q LISTEN
}

stop_one() {
  local pid_file="$1" name="$2"
  if ! is_alive "$pid_file"; then
    rm -f "$pid_file"
    return 0
  fi
  local pid
  pid="$(cat "$pid_file")"
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  for _ in $(seq 1 20); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.25
  done
  kill -KILL -- "-$pid" 2>/dev/null || true
  rm -f "$pid_file"
  echo "Stopped $name."
}

stop_all() {
  stop_one "$studio_pid_file" "Prisma Studio"
  stop_one "$tunnel_pid_file" "SSH tunnel"
}

status() {
  if is_alive "$studio_pid_file"; then
    echo "Prisma Studio: running (pid $(cat "$studio_pid_file")) on http://127.0.0.1:$studio_port"
  else
    echo "Prisma Studio: stopped"
  fi
  if is_alive "$tunnel_pid_file"; then
    echo "SSH tunnel:    running (pid $(cat "$tunnel_pid_file")) on 127.0.0.1:$tunnel_port"
  else
    echo "SSH tunnel:    stopped"
  fi
}

start() {
  mkdir -p "$state_dir"

  if is_alive "$studio_pid_file" && is_alive "$tunnel_pid_file"; then
    echo "Already running: http://127.0.0.1:$studio_port"
    return 0
  fi
  stop_all

  port_in_use "$tunnel_port" && {
    echo "Port $tunnel_port is already in use." >&2
    exit 1
  }
  port_in_use "$studio_port" && {
    echo "Port $studio_port is already in use." >&2
    exit 1
  }

  echo "Checking SSH access to $host..."
  ssh "${ssh_opts[@]}" "$host" true

  echo "Resolving Postgres container address..."
  local pg_ip
  pg_ip="$(ssh "${ssh_opts[@]}" "$host" \
    "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' '$container'")"
  [[ -n "$pg_ip" ]] || {
    echo "Could not resolve the address of $container." >&2
    exit 1
  }

  echo "Reading database credentials from $remote_dir/.env.production..."
  local pg_pass pg_user pg_db
  pg_pass="$(ssh "${ssh_opts[@]}" "$host" \
    "grep '^POSTGRES_PASSWORD=' '$remote_dir/.env.production' | cut -d= -f2-")"
  pg_user="$(ssh "${ssh_opts[@]}" "$host" \
    "grep '^POSTGRES_USER=' '$remote_dir/.env.production' | cut -d= -f2-")"
  pg_db="$(ssh "${ssh_opts[@]}" "$host" \
    "grep '^POSTGRES_DB=' '$remote_dir/.env.production' | cut -d= -f2-")"
  [[ -n "$pg_pass" ]] || {
    echo "Could not read POSTGRES_PASSWORD from the server." >&2
    exit 1
  }

  echo "Opening SSH tunnel 127.0.0.1:$tunnel_port -> $pg_ip:5432..."
  setsid bash -c "echo \$\$ > '$tunnel_pid_file'; exec ssh $(printf '%q ' "${ssh_opts[@]}") -o ExitOnForwardFailure=yes -N -L 127.0.0.1:$tunnel_port:$pg_ip:5432 '$host'" \
    </dev/null >"$tunnel_log" 2>&1 &
  for _ in $(seq 1 40); do
    port_in_use "$tunnel_port" && break
    sleep 0.25
  done
  if ! port_in_use "$tunnel_port"; then
    echo "SSH tunnel failed to start:" >&2
    cat "$tunnel_log" >&2
    stop_all
    exit 1
  fi

  echo "Starting Prisma Studio on 127.0.0.1:$studio_port..."
  DATABASE_URL="postgresql://${pg_user:-shomalicard}:${pg_pass}@127.0.0.1:${tunnel_port}/${pg_db:-shomalicard}?schema=public" \
    setsid bash -c "echo \$\$ > '$studio_pid_file'; exec pnpm --filter @shomalicard/api exec prisma studio --port $studio_port --hostname 127.0.0.1 --browser none" \
    </dev/null >"$studio_log" 2>&1 &

  local code=""
  for _ in $(seq 1 60); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$studio_port" || true)"
    [[ "$code" == "200" ]] && break
    sleep 0.5
  done
  if [[ "$code" != "200" ]]; then
    echo "Prisma Studio failed to start:" >&2
    tail -20 "$studio_log" >&2
    stop_all
    exit 1
  fi

  echo
  echo "Prisma Studio is ready: http://127.0.0.1:$studio_port"
  echo "Logs: $studio_log"
  echo "Stop with: scripts/db-studio.sh stop"
}

case "${1:-start}" in
  start) start ;;
  stop) stop_all ;;
  status) status ;;
  -h | --help)
    sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  *)
    echo "Unknown command: $1" >&2
    echo "Usage: scripts/db-studio.sh [start|stop|status]" >&2
    exit 1
    ;;
esac
