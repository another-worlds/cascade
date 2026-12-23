#!/bin/sh
# Build the page of the experiment «мир из чертежа».
# Usage: sh apps/mvp/blueprint/build.sh [OUT]   (default blueprint/dist)
# The baked files (bp_*_parts.bin, _light.webp, _parts.json) are in git; to make
# them again: node plan.mjs, then make_blueprint.py (see its header).
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here/dist}
cd "$here/.."
[ -d node_modules/three ] || npm ci --no-audit --no-fund --silent
rm -rf "$out"
mkdir -p "$out"
./node_modules/.bin/esbuild blueprint/page.mjs --bundle --format=esm --minify --loader:.glb=file --loader:.bin=file --loader:.webp=file --asset-names='models/[name]-[hash]' \
    --target=es2022 --legal-comments=inline --log-level=warning --outfile="$out/page.js"
cp blueprint/index.html "$out/"
echo "Built $out"
