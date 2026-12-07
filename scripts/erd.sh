#!/usr/bin/env bash
# Generate ER diagram sources and render them to SVG.
#
# Requires Docker for the SVG step (uses the plantuml/plantuml image).
# The generated .puml/.mmd/.dbml files work without Docker.
set -euo pipefail

cd "$(dirname "$0")/.."

node scripts/erd.mjs

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker not found; skipping SVG rendering."
  exit 0
fi

docker run --rm --user "$(id -u):$(id -g)" \
  -v "$PWD/docs/erd:/data" \
  plantuml/plantuml:latest \
  -tsvg /data/erd.puml /data/erd-user.puml

echo "Rendered docs/erd/erd.svg and docs/erd/erd-user.svg"
