#!/bin/sh
# Lay the ship's marks on its skin: ship-plan.mjs → ship-marks.json (see ship-fit.mjs).
set -eu
cd "$(cd "$(dirname "$0")" && pwd)/.."
mkdir -p blueprint/build
./node_modules/.bin/esbuild blueprint/ship-fit.mjs --bundle --platform=node --format=esm --loader:.bin=empty --loader:.webp=empty --loader:.glb=empty --log-level=warning --outfile=blueprint/build/ship-fit.mjs
node blueprint/build/ship-fit.mjs "$@"
