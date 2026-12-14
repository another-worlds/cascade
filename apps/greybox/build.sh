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
for name in $(cat "$here"/*.html "$here/yard-scene.mjs" | grep -o 'THREE\.[A-Za-z0-9_]*' | sed 's/THREE\.//' | sort -u); do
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
cp "$here/yard.css" "$here/yard.mjs" "$here/yard-scene.mjs" "$out/"
./node_modules/.bin/esbuild three-entry.js --bundle --format=esm --minify \
    --target=es2020 --legal-comments=inline --log-level=warning \
    --outfile="$out/three.min.js"

# The pages are written for Claude artifacts, and the artifact host adds the
# document skeleton. A static host needs it in the file.
for page in "$here"/*.html; do
    {
        printf '<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n'
        printf '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        if [ "$(basename "$page")" = day1.html ]; then
            printf '<link rel="stylesheet" href="./learning.css">\n'
            printf '<link rel="stylesheet" href="./drive-workbench.css">\n'
            printf '<script type="module" src="./learning.mjs"></script>\n'
        fi
        printf '</head>\n<body>\n'
        cat "$page"
        printf '</body>\n</html>\n'
    } > "$out/$(basename "$page")"
done

# The address greybox/ opens the scene «Первый день»; the metrics gym moves to gym.html.
if [ -f "$out/day1.html" ]; then
    mv "$out/index.html" "$out/gym.html"
    cp "$out/day1.html" "$out/index.html"
    cp learning.css learning.mjs drive-workbench.css drive-workbench.mjs day-one-route-art.mjs "$out/"
fi

if [ -n "$pkg" ]; then
    mkdir -p "$out/pkg"
    cp "$pkg/cascade_web.js" "$pkg/cascade_web_bg.wasm" "$out/pkg/"
fi
echo "Built $out"
