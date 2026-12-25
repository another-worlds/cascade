#!/bin/sh
# Rebuild the whole model in the right order, about eight minutes. Run from the root: sh docs/world/all.sh
# The order matters: page.mjs reads people.md and what error.mjs measured, work.mjs reads push.json and outpost-compare.json.
set -e
cd "$(dirname "$0")/../.."
run() { echo "== $*"; node "docs/world/$@"; }
run check.mjs
for f in build people land ends books draw push; do run $f.mjs; done
run outpost.mjs compare
for f in work waves outpost day big dark/dark; do run $f.mjs; done
for r in flows free new; do run anchors/error.mjs $r; done
run anchors/money.mjs
run anchors/page.mjs
for f in water/place water/thing water/tanker metal/place moon/passports pult; do run $f.mjs; done
