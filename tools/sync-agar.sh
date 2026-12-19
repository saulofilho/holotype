#!/bin/sh
# Copy agar.js from the sibling AGAR checkout into vendor/ and print its commit.
# Re-syncing can change cards: read "Stability" in PLAN.md first.
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
src="$here/../agar"
cp "$src/agar.js" "$here/vendor/agar.js"
echo "vendor/agar.js <- AGAR $(git -C "$src" rev-parse --short HEAD)"
