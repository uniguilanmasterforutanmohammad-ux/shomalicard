# Release & Deployment

Every change ships as a versioned release. The version is shown in the site
footer (`apps/web/src/components/site-footer.tsx`) and must match the root, API
and web `package.json` files.

## Versioning policy

- `patch` — bug fixes, copy/config tweaks, docs, tooling.
- `minor` — new features or notable behavior changes.
- `major` — breaking API, data-model or deployment changes.

Bump the version with the helper script (keeps all four places in sync):

```bash
scripts/version.sh patch   # or minor / major / 1.2.3
```

Commit the bump together with the change, e.g.
`feat(businesses): ...` followed by `chore(release): v0.3.0`.

## Deploying

```bash
scripts/deploy.sh
```

The script builds the images, backs up the production database, transfers the
images over SSH, runs `prisma migrate deploy`, restarts `api`/`web`, waits for
`/api/v1/health`, and prunes unused images and build cache on the server.

### Live progress (local only)

When `scripts/deploy.sh` runs in an interactive terminal it renders a live
progress bar with the overall percentage, the current step, a spinner, elapsed
time and the duration of every finished step, followed by a summary. Each step
also reports its size: the built image size, the production backup size, the
compressed volume transferred to the server (live when `pv` is installed) and
the server disk usage after pruning. This UI is a local-only convenience: it is
disabled automatically when stdout is not a TTY (CI, redirected logs) or when
the script runs over SSH, so it never affects the server.

```bash
DEPLOY_PROGRESS=0 scripts/deploy.sh   # plain, line-by-line output
DEPLOY_DRY_RUN=1 scripts/deploy.sh    # preview the progress bar, no server calls
```

## Database safety

- The production database must never be wiped or reset.
- Never run `prisma migrate dev`, `prisma migrate reset` or `db push --force-reset`
  against production.
- Only `prisma migrate deploy` is allowed in production.
- `scripts/db-backup.sh` writes compressed dumps to `backups/` (gitignored).
- `scripts/site-backup.sh` backs up the database, object storage and config as
  one archive and copies it to the storage drive; see `docs/backup-restore.md`.
- Restoring is destructive and only runs on an explicit user command via
  `scripts/site-restore.sh --yes <archive>`.

## Cleanup

After each deploy, remove redundant artifacts:

- local: `docker image prune -f`, `docker builder prune -f`, temp files in `/tmp`
- server: unused images/build cache (handled by `scripts/deploy.sh`)

## Server layout

- App: `/var/www/main.shomalicard.ir` (compose project `shomalicard-main`).
- Nginx is published on host port `8080`; port `80` belongs to the unrelated
  `alooshomal` stack — never touch it.
- ArvanCloud must proxy `main.shomalicard.ir` to `95.38.186.227:8080`.
