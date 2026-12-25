#!/bin/sh
# Build the MVP pages for a static host.
#
# Usage: sh apps/mvp/build.sh [OUT] [PKG]
#   OUT  output directory, default apps/mvp/dist
#   PKG  directory with cascade_web.js and cascade_web_bg.wasm (made by
#        apps/sim2d/build.sh). Without it the core is not copied, and the
#        pages that need it will say so.
# Needs Node.js 22 and npm.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here/dist}
pkg=${2:-}
cd "$here"
[ -d node_modules/three ] || npm ci --no-audit --no-fund --silent
rm -rf "$out"
mkdir -p "$out/dev"
# One bundle per page: src/main.mjs for the game, dev/*.mjs for test benches.
./node_modules/.bin/esbuild src/main.mjs --bundle --format=esm --minify --loader:.glb=file --loader:.bin=file --loader:.webp=file --asset-names='models/[name]-[hash]' \
    --target=es2022 --legal-comments=inline --log-level=warning --outfile="$out/main.js"
for entry in dev/*.mjs; do
    [ -f "$entry" ] || continue
    ./node_modules/.bin/esbuild "$entry" --bundle --format=esm --loader:.glb=file --loader:.bin=file --loader:.webp=file --asset-names='models/[name]-[hash]' \
        --target=es2022 --log-level=warning --outfile="$out/dev/$(basename "$entry" .mjs).js" \
        || echo "build.sh: $entry failed, skipped" >&2
done
cp index.html "$out/"
for page in dev/*.html; do [ -f "$page" ] && cp "$page" "$out/dev/"; done
if [ -n "$pkg" ]; then
    mkdir -p "$out/pkg"
    cp "$pkg/cascade_web.js" "$pkg/cascade_web_bg.wasm" "$out/pkg/"
fi
echo "Built $out"
