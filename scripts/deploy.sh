#!/usr/bin/env bash
# Build the current checkout and ship it to the production server.
#
# Images are pushed to a private registry that runs on the server and is bound
# to loopback only (see infra/registry/docker-compose.yml). The push goes
# through an SSH tunnel, so Docker only uploads layers the registry does not
# have yet: the first deploy transfers the full image set, later deploys only
# the changed layers. The server then pulls the images over loopback.
#
# Safety rules enforced here:
#   - the database is backed up before any migration runs
#   - only `prisma migrate deploy` is used (never reset/push)
#   - the alooshomal stack is never touched (separate compose project)
#   - the registry is never exposed outside the server
#
# Live progress UI (local only):
#   When run in an interactive terminal, a live progress bar shows every step
#   with a percentage, spinner, elapsed time and per-step duration. It is
#   disabled automatically when stdout is not a TTY (CI, log capture) or when
#   the script itself runs over SSH, so it never affects the server.
#
# Usage:
#   scripts/deploy.sh                          # deploy current checkout
#   DEPLOY_PROGRESS=0 scripts/deploy.sh        # plain, line-by-line output
#   DEPLOY_DRY_RUN=1 scripts/deploy.sh         # preview the progress bar only
#   DEPLOY_HOST=root@1.2.3.4 scripts/deploy.sh
#   REGISTRY_GC=1 scripts/deploy.sh            # also garbage-collect the registry
set -euo pipefail

cd "$(dirname "$0")/.."

host="${DEPLOY_HOST:-root@95.38.186.227}"
dir="${DEPLOY_DIR:-/var/www/main.shomalicard.ir}"
compose="docker compose --env-file .env.production -f docker-compose.prod.yml"
version="$(node -p "require('./package.json').version")"
dry_run="${DEPLOY_DRY_RUN:-0}"

# ---- registry configuration ------------------------------------------------
registry_tunnel_port="${REGISTRY_TUNNEL_PORT:-5050}"
registry_tunnel_target="${REGISTRY_TUNNEL_TARGET:-127.0.0.1:5000}"
registry_push="127.0.0.1:${registry_tunnel_port}"
registry_compose="docker compose -f '$dir/infra/registry/docker-compose.yml'"
registry_volume="${REGISTRY_VOLUME:-shomalicard-registry-data}"
image_tag="v${version}"

# ---- live progress configuration (local only) ------------------------------
progress_mode="${DEPLOY_PROGRESS:-auto}"
if [[ "$progress_mode" == "auto" ]]; then
  if [[ -t 1 && -t 2 && -z "${CI:-}" && -z "${SSH_CONNECTION:-}" ]]; then
    progress_mode=1
  else
    progress_mode=0
  fi
fi
[[ "$progress_mode" == "1" ]] || progress_mode=0

BAR_WIDTH=32
STEP_INDEX=0
STEP_TOTAL=8
CURRENT_PCT=0
STEP_START=0
TICKER_PID=""
TUNNEL_PID=""
START_TS="$(date +%s)"
LOG_FILE="$(mktemp -t shomalicard-deploy.XXXXXX.log)"
SIZE_FILE="$(mktemp -t shomalicard-deploy-size.XXXXXX)"
STEP_SIZE=""
declare -a STEP_RESULTS=()

cleanup() {
  stop_ticker
  stop_registry_tunnel
  rm -f "$LOG_FILE" "$SIZE_FILE"
}
trap cleanup EXIT

format_duration() {
  local s="${1:-0}"
  if (( s >= 60 )); then
    printf '%dm %02ds' $((s / 60)) $((s % 60))
  else
    printf '%ds' "$s"
  fi
}

format_bytes() {
  local bytes="${1:-0}"
  [[ "$bytes" =~ ^[0-9]+$ ]] || bytes=0
  if (( bytes >= 1073741824 )); then
    printf '%d.%02d GB' $(( bytes / 1073741824 )) $(( (bytes % 1073741824) * 100 / 1073741824 ))
  elif (( bytes >= 1048576 )); then
    printf '%d.%01d MB' $(( bytes / 1048576 )) $(( (bytes % 1048576) * 10 / 1048576 ))
  elif (( bytes >= 1024 )); then
    printf '%d KB' $(( bytes / 1024 ))
  else
    printf '%d B' "$bytes"
  fi
}

image_total_bytes() {
  local total=0 img size
  for img in shomalicard-api:latest shomalicard-web:latest; do
    size="$(docker image inspect -f '{{.Size}}' "$img" 2>/dev/null || true)"
    [[ "$size" =~ ^[0-9]+$ ]] || size=0
    total=$(( total + size ))
  done
  printf '%d' "$total"
}

# Bytes currently stored in the registry volume (compressed layers on disk).
registry_bytes() {
  local kb
  kb="$(ssh "$host" "docker run --rm -v '$registry_volume':/d:ro registry:2 du -sk /d 2>/dev/null | cut -f1" || true)"
  [[ "$kb" =~ ^[0-9]+$ ]] || kb=0
  printf '%d' $(( kb * 1024 ))
}

stop_registry_tunnel() {
  if [[ -n "${TUNNEL_PID:-}" ]]; then
    kill "$TUNNEL_PID" 2>/dev/null || true
    wait "$TUNNEL_PID" 2>/dev/null || true
    TUNNEL_PID=""
  fi
}

start_registry_tunnel() {
  stop_registry_tunnel
  ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=15 \
    -L "127.0.0.1:${registry_tunnel_port}:${registry_tunnel_target}" "$host" &
  TUNNEL_PID=$!
  local i
  for i in $(seq 1 50); do
    if (exec 3<>"/dev/tcp/127.0.0.1/${registry_tunnel_port}") 2>/dev/null; then
      exec 3>&-
      return 0
    fi
    if ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
      echo "ssh tunnel to the registry failed to start" >&2
      TUNNEL_PID=""
      return 1
    fi
    sleep 0.2
  done
  echo "timed out waiting for the registry tunnel" >&2
  return 1
}

# demo_size <step-index> — sample sizes for DEPLOY_DRY_RUN previews.
demo_size() {
  case "$1" in
    1) printf '%s' "1.24 GB" ;;
    2) printf '%s' "48 MB" ;;
    4) printf '%s' "32 MB" ;;
    8) printf '%s' "دیسک 38G/80G (48%)" ;;
    *) printf '%s' "" ;;
  esac
}

draw_bar() {
  local pct="$1" name="$2" elapsed="$3" mark="$4" size_info="${5:-}"
  (( pct < 0 )) && pct=0
  (( pct > 100 )) && pct=100
  local filled=$(( pct * BAR_WIDTH / 100 ))
  local empty=$(( BAR_WIDTH - filled ))
  local bar="" i
  for ((i = 0; i < filled; i++)); do bar+="█"; done
  for ((i = 0; i < empty; i++)); do bar+="░"; done
  printf '\r\033[K  [%s] %3d%%  %s  (%d/%d) %s  %s%s' \
    "$bar" "$pct" "$mark" "$STEP_INDEX" "$STEP_TOTAL" "$name" "$(format_duration "$elapsed")" \
    "${size_info:+  $size_info}" >&2
}

start_ticker() {
  local start_pct="$1" target_pct="$2" name="$3"
  STEP_START="$(date +%s)"
  local spin='⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
  (
    local i=0 shown="$start_pct" now elapsed remaining inc live
    while :; do
      now="$(date +%s)"
      elapsed=$(( now - STEP_START ))
      remaining=$(( target_pct - shown ))
      if (( remaining > 0 )); then
        inc=$(( remaining / 30 + 1 ))
        shown=$(( shown + inc ))
        (( shown > target_pct - 1 )) && shown=$(( target_pct - 1 ))
      fi
      live=""
      if [[ -s "$SIZE_FILE" ]]; then
        live="$(tr '\r' '\n' < "$SIZE_FILE" 2>/dev/null | tail -n 1 | tr -cd '0-9')"
        [[ -n "$live" ]] && live="$(format_bytes "$live")"
      fi
      draw_bar "$shown" "$name" "$elapsed" "${spin:i%10:1}" "$live"
      i=$(( i + 1 ))
      sleep 0.4
    done
  ) &
  TICKER_PID=$!
}

stop_ticker() {
  if [[ -n "${TICKER_PID:-}" ]]; then
    kill "$TICKER_PID" 2>/dev/null || true
    wait "$TICKER_PID" 2>/dev/null || true
    TICKER_PID=""
  fi
}

# run_step <label> <weight-percent> <function>
run_step() {
  local name="$1" weight="$2" func="$3"
  STEP_INDEX=$(( STEP_INDEX + 1 ))
  local start_pct="$CURRENT_PCT"
  local target_pct=$(( CURRENT_PCT + weight ))
  (( target_pct > 100 )) && target_pct=100
  local step_start status=0
  step_start="$(date +%s)"
  STEP_SIZE=""
  : > "$SIZE_FILE"

  if (( progress_mode )); then
    start_ticker "$start_pct" "$target_pct" "$name"
  else
    printf '==> %s\n' "$name" >&2
  fi

  if (( dry_run )); then
    sleep 1
    STEP_SIZE="$(demo_size "$STEP_INDEX")"
  elif (( progress_mode )); then
    "$func" >>"$LOG_FILE" 2>&1 || status=$?
  else
    "$func" || status=$?
  fi

  local duration
  duration=$(( $(date +%s) - step_start ))

  if (( progress_mode )); then
    stop_ticker
    CURRENT_PCT="$target_pct"
    if (( status == 0 )); then
      draw_bar "$CURRENT_PCT" "$name" "$duration" "✓" "$STEP_SIZE"
      printf '\n' >&2
      STEP_RESULTS+=("✓ $name — $(format_duration "$duration")${STEP_SIZE:+ · $STEP_SIZE}")
    else
      draw_bar "$CURRENT_PCT" "$name" "$duration" "✗" "$STEP_SIZE"
      printf '\n' >&2
      STEP_RESULTS+=("✗ $name — $(format_duration "$duration")${STEP_SIZE:+ · $STEP_SIZE}")
      printf '\nخطا در مرحله «%s» (کد %s). ۴۰ خط آخر خروجی:\n' "$name" "$status" >&2
      tail -n 40 "$LOG_FILE" >&2 || true
      exit "$status"
    fi
  else
    CURRENT_PCT="$target_pct"
    if (( status != 0 )); then
      exit "$status"
    fi
    STEP_RESULTS+=("✓ $name — $(format_duration "$duration")${STEP_SIZE:+ · $STEP_SIZE}")
  fi
}

# ---- deployment steps ------------------------------------------------------
step_build() {
  docker compose --profile app build api web
  STEP_SIZE="$(format_bytes "$(image_total_bytes)")"
  echo "image size: $STEP_SIZE"
}

step_backup() {
  local bytes
  bytes="$(ssh "$host" "cd '$dir' && mkdir -p /root/backups && \
    f=/root/backups/main-\$(date -u +%Y%m%dT%H%M%SZ).dump && \
    $compose exec -T postgres sh -c 'pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\" -Fc' > \"\$f\" && \
    stat -c %s \"\$f\"")"
  [[ "$bytes" =~ ^[0-9]+$ ]] || bytes=0
  STEP_SIZE="$(format_bytes "$bytes")"
  echo "backup size: $STEP_SIZE"
}

# The server often cannot reach Docker Hub (403), so ship registry:2 from the
# local daemon once instead of relying on a pull.
ensure_registry_image() {
  if ssh "$host" 'docker image inspect registry:2 >/dev/null 2>&1'; then
    return 0
  fi
  if ! docker image inspect registry:2 >/dev/null 2>&1; then
    docker pull registry:2
  fi
  echo "shipping registry:2 to the server (Docker Hub is not reachable there)" >&2
  docker save registry:2 | gzip -1 | ssh "$host" 'gunzip | docker load'
}

step_registry() {
  ssh "$host" "mkdir -p '$dir/infra/registry'"
  ssh "$host" "cat > '$dir/docker-compose.prod.yml'" < docker-compose.prod.yml
  ssh "$host" "cat > '$dir/infra/registry/docker-compose.yml'" < infra/registry/docker-compose.yml
  ensure_registry_image
  ssh "$host" "$registry_compose up -d"
  local i
  for i in $(seq 1 30); do
    if ssh "$host" 'curl -fsS -o /dev/null http://127.0.0.1:5000/v2/' 2>/dev/null; then
      break
    fi
    if (( i == 30 )); then
      echo "registry did not become ready on the server" >&2
      return 1
    fi
    sleep 1
  done
  start_registry_tunnel
}

step_transfer() {
  local before after
  if [[ -z "$TUNNEL_PID" ]] || ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    start_registry_tunnel
  fi
  before="$(registry_bytes)"
  docker tag shomalicard-api:latest "${registry_push}/shomalicard-api:${image_tag}"
  docker tag shomalicard-web:latest "${registry_push}/shomalicard-web:${image_tag}"
  docker tag shomalicard-api:latest "${registry_push}/shomalicard-api:latest"
  docker tag shomalicard-web:latest "${registry_push}/shomalicard-web:latest"
  docker push "${registry_push}/shomalicard-api:${image_tag}"
  docker push "${registry_push}/shomalicard-web:${image_tag}"
  docker push "${registry_push}/shomalicard-api:latest"
  docker push "${registry_push}/shomalicard-web:latest"
  after="$(registry_bytes)"
  (( after > before )) || after="$before"
  STEP_SIZE="$(format_bytes $(( after - before )))"
  echo "pushed: $STEP_SIZE of new registry data"
  ssh "$host" "cd '$dir' && $compose pull api web"
}

step_migrate() {
  ssh "$host" "cd '$dir' && $compose run --rm --no-deps api \
    ./node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma"
}

step_restart() {
  ssh "$host" "cd '$dir' && $compose up -d api web"
}

step_health() {
  local status=""
  for _ in $(seq 1 30); do
    status="$(ssh "$host" 'curl -sS http://127.0.0.1:8080/api/v1/health' || true)"
    if [[ "$status" == *'"status":"ok"'* ]]; then
      return 0
    fi
    sleep 3
  done
  echo "health check failed: ${status:-<no response>}" >&2
  return 1
}

step_prune() {
  ssh "$host" 'docker image prune -f >/dev/null && docker builder prune -f >/dev/null'
  if [[ "${REGISTRY_GC:-0}" == "1" ]]; then
    ssh "$host" "$registry_compose stop registry >/dev/null && \
      docker run --rm --entrypoint registry -e REGISTRY_STORAGE_DELETE_ENABLED=true \
        -v '$registry_volume':/var/lib/registry registry:2 \
        garbage-collect /etc/docker/registry/config.yml >/dev/null && \
      $registry_compose start registry >/dev/null"
  fi
  local disk
  disk="$(ssh "$host" "df -h --output=used,size,pcent '$dir' 2>/dev/null | tail -n 1" || true)"
  disk="$(printf '%s' "$disk" | tr -s ' ' | sed 's/^ //;s/ $//')"
  if [[ -n "$disk" ]]; then
    STEP_SIZE="دیسک $disk"
    echo "server disk: $disk"
  fi
}

# ---- run -------------------------------------------------------------------
if (( progress_mode )); then
  printf 'استقرار v%s روی %s:%s\n' "$version" "$host" "$dir" >&2
  (( dry_run )) && printf 'حالت آزمایشی — بدون تماس با سرور\n' >&2
  printf '\n' >&2
else
  echo "==> deploying v${version} to ${host}:${dir}"
fi

run_step "ساخت ایمیج‌ها"             45 step_build
run_step "بکاپ دیتابیس پروداکشن"     8  step_backup
run_step "آماده‌سازی سرور"            2  step_registry
run_step "انتقال ایمیج‌ها به رجیستری" 27 step_transfer
run_step "اعمال مهاجرت‌های دیتابیس"   8  step_migrate
run_step "ری‌استارت api و web"        3  step_restart
run_step "بررسی سلامت سرویس"          3  step_health
run_step "پاک‌سازی ایمیج‌های قدیمی"    4  step_prune

total=$(( $(date +%s) - START_TS ))
if (( progress_mode )); then
  draw_bar 100 "پایان" "$total" "✓"
  printf '\n\nخلاصه استقرار v%s:\n' "$version" >&2
  for line in "${STEP_RESULTS[@]}"; do
    printf '  %s\n' "$line" >&2
  done
  printf '  مجموع: %s\n' "$(format_duration "$total")" >&2
  printf '\n==> v%s is live\n' "$version" >&2
else
  echo "==> v${version} is live (total $(format_duration "$total"))"
fi
