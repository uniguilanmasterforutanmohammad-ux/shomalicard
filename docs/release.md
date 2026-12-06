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

The script builds the images locally, backs up the production database, pushes
the images to a private registry on the server, runs `prisma migrate deploy`,
restarts `api`/`web`, waits for `/api/v1/health`, and prunes unused images and
build cache on the server.

### Image registry

The server runs a private `registry:2` container
(`infra/registry/docker-compose.yml`, compose project `shomalicard-registry`)
bound to `127.0.0.1:5000`, so it is never reachable from the internet.
Because the server cannot reach Docker Hub, the deploy script ships the
`registry:2` image from the local daemon the first time.

`scripts/deploy.sh` opens an SSH tunnel (`127.0.0.1:5050` locally) and pushes
the images through it. Docker uploads only layers the registry does not have
yet:

- first deploy: the full image set (~200 MB compressed)
- later deploys: only changed layers, typically the API `dist` layer and the
  web `.next/standalone` output (~30 MB)

After the push the server pulls the images over loopback and recreates the
containers. The images are tagged `latest` and `v<version>`; the version tags
allow rollback:

```bash
# on the server, in the app directory
IMAGE_TAG=v0.11.0 docker compose --env-file .env.production \
  -f docker-compose.prod.yml up -d api web
```

The script also syncs `docker-compose.prod.yml` and
`infra/registry/docker-compose.yml` to the server, so the compose files in the
repo are the source of truth.

Registry data lives in the `shomalicard-registry-data` volume. Version tags
keep their layers alive, so old releases accumulate; run
`REGISTRY_GC=1 scripts/deploy.sh` to garbage-collect blobs that are no longer
referenced by any tag. Delete old version tags through the registry API before
running GC if you want to reclaim their space.

### Live progress (local only)

When `scripts/deploy.sh` runs in an interactive terminal it renders a live
progress bar with the overall percentage, the current step, a spinner, elapsed
time and the duration of every finished step, followed by a summary. Each step
also reports its size: the built image size, the production backup size, the
new data written to the registry during the push and the server disk usage
after pruning. This UI is a local-only convenience: it is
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
- Registry: `infra/registry/docker-compose.yml` (compose project
  `shomalicard-registry`), bound to `127.0.0.1:5000`, volume
  `shomalicard-registry-data`.
- Nginx is published on host port `8080`; port `80` belongs to the unrelated
  `alooshomal` stack — never touch it.
- ArvanCloud must proxy `main.shomalicard.ir` to `95.38.186.227:8080`.
