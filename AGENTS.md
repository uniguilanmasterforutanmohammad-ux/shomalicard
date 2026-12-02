# Repository Guidelines

This repository (`shomalicard`) is currently a fresh scaffold with no source code
or Git history yet. Update the sections below as the project takes shape so this
guide stays accurate.

## Project Structure & Module Organization

- `src/` — application source code, grouped by feature or domain module.
- `tests/` — automated tests, mirroring the `src/` layout.
- `assets/` — static files such as images, fonts, and fixtures.
- `docs/` — design notes and architecture decisions.
- Keep configuration (`package.json`, `pyproject.toml`, etc.) at the repo root.

## Build, Test, and Development Commands

Commands depend on the stack chosen for this project. Once configured, document
them here, for example:

- `npm install` — install dependencies.
- `npm run dev` — start the local development server.
- `npm run build` — produce a production build.
- `npm test` — run the test suite.
- `npm run lint` — run the configured linter.

## Coding Style & Naming Conventions

- Use 2-space indentation for JS/TS/JSON; 4 spaces for Python.
- `camelCase` for variables and functions, `PascalCase` for classes/components,
  `kebab-case` for file names.
- Prefer small, single-purpose modules with explicit exports.
- Run the project formatter and linter before committing; do not commit
  generated or build artifacts.

## Testing Guidelines

- Place tests in `tests/` and name them `<module>.test.<ext>`.
- Cover new logic with unit tests and add integration tests for cross-module
  flows.
- Aim for meaningful coverage of changed code; run the full suite before a PR.

## Commit & Pull Request Guidelines

- Use Conventional Commits, e.g. `feat: add card validation`, `fix: handle null
  input`, `docs: update setup steps`.
- Keep commits focused and the subject line under ~72 characters.
- PRs should include a short description, motivation, linked issue, and
  screenshots for UI changes. Note any migration or config steps.

## Agent-Specific Instructions

- Do not modify this file unless explicitly asked.
- Prefer minimal, focused changes and follow existing patterns once code exists.

## Database Safety (Hard Rule)

- Never wipe, reset, or recreate the database or its schema. This includes
  `prisma migrate dev`, `prisma migrate reset`, `prisma db push --force-reset`,
  `DROP SCHEMA`, and any command that may trigger an implicit reset.
- Apply schema changes only with `prisma migrate deploy` against reviewed
  migration files. If a migration is missing from `_prisma_migrations`, baseline
  it with `prisma migrate resolve --applied <migration>`; never reset to fix it.
- Take a backup before any schema or data migration: `pnpm db:backup`
  (writes `backups/shomalicard-<timestamp>.dump`, keeps the last 14).
- Restoring the admin: set `ADMIN_EMAIL` in `.env` and run `pnpm db:seed`, or run
  `UPDATE "User" SET role='ADMIN' WHERE email='<address>';`.
