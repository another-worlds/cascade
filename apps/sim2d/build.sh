#!/bin/sh
# Build the page for a static host: the world core in WebAssembly, the
# JavaScript bindings, and index.html as a full document.
#
# Usage: sh apps/sim2d/build.sh [output directory, default apps/sim2d/dist]
# Needs the wasm32-unknown-unknown target and wasm-bindgen-cli 0.2.130.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
out=${1:-$here/dist}

cargo build --manifest-path "$root/Cargo.toml" -p cascade-web --release \
    --target wasm32-unknown-unknown
rm -rf "$out"
mkdir -p "$out"
wasm-bindgen "$root/target/wasm32-unknown-unknown/release/cascade_web.wasm" \
    --target web --no-typescript --out-dir "$out/pkg"

# The pages are written for a Claude artifact, and the artifact host adds the
# document skeleton. A static host needs it in the file.
# index.html: «Ферма и рынок». time.html: the same settlement in time.
for page in index.html time.html; do
    {
        printf '<!doctype html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n'
        printf '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        printf '</head>\n<body>\n'
        cat "$here/$page"
        printf '</body>\n</html>\n'
    } > "$out/$page"
done
echo "Built $out"
