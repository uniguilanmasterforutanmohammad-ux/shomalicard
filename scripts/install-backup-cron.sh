#!/usr/bin/env bash
# Install (or remove) the automatic full-site backup cron job.
#
# Usage:
#   sudo scripts/install-backup-cron.sh [--uninstall]
#
# Environment:
#   BACKUP_SCHEDULE   cron schedule (default: "15 3 * * *")
#   APP_DIR           app checkout on the server (default: current directory)
#   BACKUP_DRIVE_PATH forwarded to the backup script
#   BACKUP_LOG_DIR    where cron writes its log (default: /var/log/shomalicard)
set -euo pipefail

cd "$(dirname "$0")/.."

cron_file="/etc/cron.d/shomalicard-backup"
schedule="${BACKUP_SCHEDULE:-15 3 * * *}"
app_dir="${APP_DIR:-$(pwd)}"
drive_path="${BACKUP_DRIVE_PATH:-/mnt/backup/shomalicard}"
log_dir="${BACKUP_LOG_DIR:-/var/log/shomalicard}"

if [[ "${1:-}" == "--uninstall" ]]; then
  rm -f "$cron_file"
  echo "removed $cron_file"
  exit 0
fi

if [[ "$(id -u)" -ne 0 ]]; then
  echo "error: run as root (sudo) to write $cron_file" >&2
  exit 1
fi

mkdir -p "$log_dir"
cat >"$cron_file" <<EOF
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
${schedule} root cd ${app_dir} && BACKUP_DRIVE_PATH=${drive_path} ./scripts/site-backup.sh --quiet >> ${log_dir}/backup.log 2>&1
EOF
chmod 644 "$cron_file"

echo "installed $cron_file"
echo "schedule: $schedule"
echo "logs: $log_dir/backup.log"
