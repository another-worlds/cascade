#!/bin/sh
# Build the page with the samples of the ring lines' look (dev/look-bench.mjs)
# into a folder of its own; the game's build is not touched.
#
# Usage: sh apps/mvp/dev/look-build.sh OUT PKG
#   PKG  directory with cascade_web.js and cascade_web_bg.wasm (apps/sim2d/build.sh)
set -eu
here=$(cd "$(dirname "$0")/.." && pwd)
out=$1
pkg=$2
mkdir -p "$out/pkg"
cd "$here"
rm -rf "$out/models"
./node_modules/.bin/esbuild dev/look-bench.mjs --bundle --format=esm --minify --loader:.glb=file --loader:.bin=file --loader:.webp=file \
    --asset-names='models/[name]-[hash]' --target=es2022 --legal-comments=inline --log-level=warning --outfile="$out/look-bench.js"
cp dev/look.html "$out/look.html"
cp "$pkg/cascade_web.js" "$pkg/cascade_web_bg.wasm" "$out/pkg/"
echo "Built $out"
