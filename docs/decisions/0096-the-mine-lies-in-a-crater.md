# 0096. The mining outpost lies on the floor of a small crater (Рудник лежит на дне небольшого кратера)

Date: 2026-12-24. Status: built in the gameplay build (branch
`claude/2026-12-23-gameplay`). Alex named the problem on 2026-12-23; the answer is the
agent's, he has not looked.

The core is `Rim` in `crates/cascade-core/src/mvp/places.rs` and `rim_height` in
`terrain.rs`; the outpost's numbers are in `apps/mvp/tools/region/outpost.mjs` and
`apps/mvp/models/post.json`.

## Context

Alex wrote after he had played: «У майнинг аутпоста слишком рошенчая площать»: the ground
of «Рудный-7» is too vast. Three things made it so. The land was a perfect plane 480 m
across, and it came back to its own shape only 760 m from the middle. The docks stood 30 m
from the works and the quarry 47 m, a field of solar panels of 38 × 64 m beside them. And
nothing said where the outpost ends.

The outposts of the reference sit close to a slope: ridges stand round the camps of Pyro,
the mining outposts of Shubin lie on a small pad with the storage next to it (pictures of
our own [atlas](../research/README.md), ПВ-037).

## Decision

1. **A place may lie on the floor of a crater.** The flat ground of a place has an optional
   wall in its data: `flatten.rim` with its height, the distance of the crest, how soon it
   falls outside, and the passes, lines along which there is no wall. The foot of the wall
   wanders by up to 10 m and the crest by a third of the height, from the same noise as the
   rest of the moon. It is ground like any other: wheels, feet, bolts and the map know it.
2. **«Рудный-7» has a floor of 120 m and a wall of 15 m** with its crest 166 m from the
   middle. The ore road comes in through the pass on the east. The quarry is cut into the
   foot of the wall, where ore would come to light.
3. **Its parts stand nearer to each other.** The docks, the scales, the quarry, the parking
   place and the end of the road moved 6 m to the works; the solar field is 28 × 32 m and
   stands behind the tanks; the heaps lie at the works' side; the second stack of freight
   between the works and the docks is gone. The yard with the fight did not change.

## What it costs

The outpost loses its far view: from the yard one sees the wall, not the horizon. From the
crest the whole of it lies below. A ship comes in over the wall: at 150 m from the pad it
is still 45 m up, and the wall is at most 20 m high.

The model `rudny.glb` was made anew by its script `make_rudny.py` from the new numbers; the
script and the look are the showcase's and did not change.

## Checks

`route-ore` (a truck into both bays, everything of the quarry on foot), `route-fight` (the
flight there, the landing, the fight), the tests of the places on the moon.
