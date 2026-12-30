#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
export NODE_PATH="$PWD/db/node_modules"
"$NODE_PATH/.bin/drizzle-kit" generate
