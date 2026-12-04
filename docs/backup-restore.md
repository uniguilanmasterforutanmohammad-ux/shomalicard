# Backup, Restore & Audit Logs

## Admin panel (`/admin/backup`)

Admins can manage backups without shell access:

- **ساخت بکاپ** — dumps PostgreSQL, archives every MinIO object and writes a
  manifest with checksums, then copies the archive to the storage drive when
  `BACKUP_DRIVE_ENABLED=true` and the drive is mounted.
- **لیست / دانلود / حذف** — local and drive copies are merged per archive.
- **ریستور** — requires typing `RESTORE`; a safety backup is taken first.
- **بکاپ خودکار** — enable/disable and pick the daily hour. The scheduler runs
  inside the API process (`BACKUP_TIMEZONE`, default `Asia/Tehran`).

Panel backups are written to the `backups` docker volume
(`/app/apps/api/backups`) and optionally to `/backups-drive`.

Before the panel will copy to the drive, create the marker file on the mounted
disk so an unmounted path is never filled:

```bash
mkdir -p /mnt/backup/shomalicard
touch /mnt/backup/shomalicard/.shomalicard-drive
```

> Use either the in-app scheduler or the host cron, not both, to avoid
> duplicate archives.

## What a full-site backup contains

`scripts/site-backup.sh` writes one compressed archive per run:

- `db.dump` — PostgreSQL custom-format dump (`pg_dump -Fc`).
- `minio-data.tar.gz` — the MinIO object-storage volume (uploaded media).
- `config/` — compose file, `infra/`, `package.json`, `pnpm-lock.yaml`.
- `manifest.json` — timestamp, app version, git commit, checksums.
- Optional: `.env.production` when run with `--include-env` (contains secrets).

Archives are written to `backups/` and copied to the mounted storage drive at
`BACKUP_DRIVE_PATH` (default `/mnt/backup/shomalicard`).

## Manual backup

```bash
pnpm site:backup                 # local + storage drive
pnpm site:backup -- --no-drive   # local only
pnpm site:backup -- --include-env
```

Useful environment overrides:

| Variable            | Default                   | Meaning                              |
| ------------------- | ------------------------- | ------------------------------------ |
| `COMPOSE_FILE`      | `docker-compose.prod.yml` | compose file used on the server      |
| `ENV_FILE`          | `.env.production`         | env file with DB/S3 credentials      |
| `COMPOSE_PROJECT`   | `shomalicard-main`        | compose project name                 |
| `BACKUP_DIR`        | `backups`                 | local archive directory              |
| `BACKUP_DRIVE_PATH` | `/mnt/backup/shomalicard` | mounted storage drive target         |
| `BACKUP_KEEP`       | `14`                      | local archives to keep               |
| `BACKUP_DRIVE_KEEP` | `30`                      | drive archives to keep               |
| `REQUIRE_DRIVE`     | `false`                   | fail if the drive is not mounted     |
| `INCLUDE_ENV`       | `false`                   | include `.env.production` in archive |

Each archive has a `.sha256` file and is verified after copying to the drive.

## Storage drive on the server

Mount the backup disk and make it persistent. Example `/etc/fstab` entry:

```fstab
UUID=<disk-uuid>  /mnt/backup  ext4  defaults,nofail  0  2
```

Then confirm the mount before relying on it:

```bash
findmnt /mnt/backup
mkdir -p /mnt/backup/shomalicard
```

Run a backup with `REQUIRE_DRIVE=true` once to prove the drive is writable.

## Automatic backups (cron)

```bash
sudo BACKUP_DRIVE_PATH=/mnt/backup/shomalicard pnpm backup:cron:install
```

This installs `/etc/cron.d/shomalicard-backup` (default schedule `15 3 * * *`,
override with `BACKUP_SCHEDULE`) and logs to `/var/log/shomalicard/backup.log`.
Remove it with:

```bash
sudo pnpm backup:cron:install -- --uninstall
```

## Restore (destructive — explicit command only)

Restoring replaces the current database contents and object storage. It must
only be run on an explicit user command, never automatically. The script takes a
safety backup first unless `SKIP_SAFETY_BACKUP=true` is set.

```bash
pnpm site:restore -- --yes backups/site-20261204T200545Z.tar.gz
```

What it does:

1. Verifies the archive checksum.
2. Takes a pre-restore safety backup.
3. Stops `api`, `web`, `nginx`.
4. Runs `pg_restore --clean --if-exists` against the existing database.
5. Restores the MinIO volume (stops MinIO, replaces its data, starts it).
6. Starts the stack and waits for `/api/v1/health`.

Restore never runs `prisma migrate reset` or recreates the schema.

## Audit logs

Every HTTP action is persisted to the `AuditLog` table with: request id, user
id/role, method, path, status code, duration, IP, user agent, action label and
timestamp. Health checks and `/docs` are skipped.

- Disable with `AUDIT_LOG_ENABLED=false`.
- Set `AUDIT_LOG_DIR` (e.g. `/app/apps/api/logs`) to also write daily JSONL
  files; the compose files mount this as the `apilogs` volume.
- Admins can query logs at `GET /api/v1/admin/logs` (filters: `page`,
  `pageSize`, `method`, `statusCode`, `userId`, `search`, `from`, `to`).

Audit rows are included in every database dump, so they are preserved by the
same backup/restore flow.
