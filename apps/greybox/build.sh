#!/bin/sh
# Build the grey 3D pages for a static host: three.js with only the parts the
# page uses, the page as a full document, and the world core.
#
# Usage: sh apps/greybox/build.sh [OUT] [PKG]
#   OUT  output directory, default apps/greybox/dist
#   PKG  directory with cascade_web.js and cascade_web_bg.wasm, made by
#        apps/sim2d/build.sh. Without it, the core is not copied.
# Needs Node.js and npm.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here/dist}
pkg=${2:-}

# The page and the bundle must agree: every THREE.Name in the page is
# exported by three-entry.js.
missing=""
for name in $(cat "$here"/*.html "$here/hangar-scene.mjs" "$here/hangar.mjs" "$here/devices.mjs" "$here/map.mjs" "$here/flight-path.mjs" "$here/day-core.mjs" "$here/draw-range.mjs" "$here/debug-warp.mjs" "$here/manager.mjs" "$here/manager-scene.mjs" "$here/settlement-scene.mjs" "$here/works-scene.mjs" "$here/journey-scene.mjs" "$here/homes-scene.mjs" "$here/town-scene.mjs" "$here/town-kit.mjs" "$here/shuttle-scene.mjs" "$here/hulls-scene.mjs" "$here/gfx.mjs" "$here/quality.mjs" "$here/transit-scene.mjs" | grep -o 'THREE\.[A-Za-z0-9_]*' | sed 's/THREE\.//' | sort -u); do
    grep -qw "$name" "$here/three-entry.js" || missing="$missing $name"
done
if [ -n "$missing" ]; then
    echo "three-entry.js does not export:$missing" >&2
    exit 1
fi

cd "$here"
npm ci --no-audit --no-fund --silent
rm -rf "$out"
mkdir -p "$out"
cp "$here/hangar.mjs" "$here/hangar-scene.mjs" "$here/day-core.mjs" "$here/flight-path.mjs" "$here/devices.mjs" "$here/map.mjs" "$here/sound.mjs" "$here/route.mjs" "$here/hall-route.mjs" "$here/draw-range.mjs" "$here/debug-warp.mjs" "$out/"
# the manager bench has its own line, so a new file of another page does not collide with it
cp "$here/manager.mjs" "$here/manager-scene.mjs" "$here/settlement-scene.mjs" "$here/works-scene.mjs" "$here/journey-scene.mjs" "$here/homes-scene.mjs" "$here/town-scene.mjs" "$here/town-kit.mjs" "$here/shuttle-scene.mjs" "$here/hulls-scene.mjs" "$here/gfx.mjs" "$here/quality.mjs" "$here/transit-scene.mjs" "$here/visor-map.mjs" "$here/manager-model.mjs" "$here/district-model.mjs" "$here/colony-model.mjs" "$here/story.mjs" "$out/"
./node_modules/.bin/esbuild three-entry.js --bundle --format=esm --minify \
    --target=es2020 --legal-comments=inline --log-level=warning \
    --outfile="$out/three.min.js"

# The capital of the manager bench is the megacity of «Первый день», taken from the page at every build
# (capital-gen.mjs); with PKG the page builds the hall of Hangar Т-3 on the core, and the copy has it. If the
# page cannot be read that way, the bench is built without a capital and says so.
node "$here/capital-gen.mjs" "$out/capital.json" ${pkg:+"$pkg"} || node "$here/capital-gen.mjs" "$out/capital.json" || echo "warning: the copy of the capital was not made; the manager bench has no capital" >&2

# The pages are written for Claude artifacts, and the artifact host adds the
# document skeleton. A static host needs it in the file.
for page in "$here"/*.html; do
    {
        printf '<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n'
        printf '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        printf '</head>\n<body>\n'
        cat "$page"
        printf '</body>\n</html>\n'
    } > "$out/$(basename "$page")"
done

# The address greybox/ opens the scene «Первый день»; the metrics gym moves to gym.html.
if [ -f "$out/day1.html" ]; then
    mv "$out/index.html" "$out/gym.html"
    cp "$out/day1.html" "$out/index.html"
fi

if [ -n "$pkg" ]; then
    mkdir -p "$out/pkg"
    cp "$pkg/cascade_web.js" "$pkg/cascade_web_bg.wasm" "$out/pkg/"
fi
echo "Built $out"
