#!/usr/bin/env bash
# Bump the platform version in every place it is defined.
#
# Usage:
#   scripts/version.sh patch|minor|major   # bump from the current version
#   scripts/version.sh 1.2.3               # set an explicit version
#
# The footer reads apps/web/src/lib/version.ts, so it must stay in sync with the
# root, API and web package.json files.
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ $# -ne 1 ]]; then
  echo "usage: $0 patch|minor|major|X.Y.Z" >&2
  exit 1
fi

current="$(node -p "require('./package.json').version")"
target="$1"

case "$target" in
  patch | minor | major)
    next="$(node -e '
      const [major, minor, patch] = process.argv[1].split(".").map(Number);
      const kind = process.argv[2];
      const out = {
        major: [major + 1, 0, 0],
        minor: [major, minor + 1, 0],
        patch: [major, minor, patch + 1],
      }[kind];
      process.stdout.write(out.join("."));
    ' "$current" "$target")"
    ;;
  *)
    if [[ ! "$target" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      echo "error: '$target' is not a semver version" >&2
      exit 1
    fi
    next="$target"
    ;;
esac

node -e '
  const fs = require("fs");
  const version = process.argv[1];
  for (const file of ["package.json", "apps/api/package.json", "apps/web/package.json"]) {
    const json = JSON.parse(fs.readFileSync(file, "utf8"));
    json.version = version;
    fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
  }
  const versionFile = "apps/web/src/lib/version.ts";
  const source = fs.readFileSync(versionFile, "utf8");
  fs.writeFileSync(
    versionFile,
    source.replace(/export const APP_VERSION = '\''[^'\'']*'\'';/, `export const APP_VERSION = '\''${version}'\'';`),
  );
' "$next"

echo "version: $current -> $next"
