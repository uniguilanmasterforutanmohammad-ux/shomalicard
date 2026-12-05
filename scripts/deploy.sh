#!/usr/bin/env bash
# Build the current checkout and ship it to the production server.
#
# Safety rules enforced here:
#   - the database is backed up before any migration runs
#   - only `prisma migrate deploy` is used (never reset/push)
#   - the alooshomal stack is never touched (separate compose project)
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
set -euo pipefail

cd "$(dirname "$0")/.."

host="${DEPLOY_HOST:-root@95.38.186.227}"
dir="${DEPLOY_DIR:-/var/www/main.shomalicard.ir}"
compose="docker compose --env-file .env.production -f docker-compose.prod.yml"
version="$(node -p "require('./package.json').version")"
dry_run="${DEPLOY_DRY_RUN:-0}"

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
STEP_TOTAL=7
CURRENT_PCT=0
STEP_START=0
TICKER_PID=""
START_TS="$(date +%s)"
LOG_FILE="$(mktemp -t shomalicard-deploy.XXXXXX.log)"
SIZE_FILE="$(mktemp -t shomalicard-deploy-size.XXXXXX)"
STEP_SIZE=""
declare -a STEP_RESULTS=()

cleanup() {
  stop_ticker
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

# demo_size <step-index> — sample sizes for DEPLOY_DRY_RUN previews.
demo_size() {
  case "$1" in
    1) printf '%s' "1.24 GB" ;;
    2) printf '%s' "48 MB" ;;
    3) printf '%s' "412 MB" ;;
    7) printf '%s' "دیسک 38G/80G (48%)" ;;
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

step_transfer() {
  local bytes=""
  if command -v pv >/dev/null 2>&1; then
    docker save shomalicard-api:latest shomalicard-web:latest \
      | gzip -1 \
      | pv -b -f 2>"$SIZE_FILE" \
      | ssh "$host" 'gunzip | docker load'
    bytes="$(tr '\r' '\n' < "$SIZE_FILE" 2>/dev/null | tail -n 1 | tr -cd '0-9')"
  else
    docker save shomalicard-api:latest shomalicard-web:latest \
      | gzip -1 \
      | tee >(wc -c > "$SIZE_FILE") \
      | ssh "$host" 'gunzip | docker load'
    for _ in $(seq 1 20); do
      [[ -s "$SIZE_FILE" ]] && break
      sleep 0.05
    done
    bytes="$(tr -cd '0-9' < "$SIZE_FILE" 2>/dev/null)"
  fi
  [[ "$bytes" =~ ^[0-9]+$ ]] || bytes=0
  STEP_SIZE="$(format_bytes "$bytes")"
  echo "transferred: $STEP_SIZE"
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

run_step "ساخت ایمیج‌ها"            45 step_build
run_step "بکاپ دیتابیس پروداکشن"    8  step_backup
run_step "انتقال ایمیج‌ها به سرور"   32 step_transfer
run_step "اعمال مهاجرت‌های دیتابیس"  8  step_migrate
run_step "ری‌استارت api و web"       3  step_restart
run_step "بررسی سلامت سرویس"        3  step_health
run_step "پاک‌سازی ایمیج‌های قدیمی"  1  step_prune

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
