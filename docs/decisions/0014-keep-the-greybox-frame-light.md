# 0014. Keep the greybox frame light

Date: 2026-12-12. Status: accepted on the branch `claude/2026-12-12-lighter-greybox`; waits for Alex's go to merge.

## Context

After version 3 of «Первый день» Alex found the scene heavy. A count without
a GPU (`apps/greybox/measure.mjs`: the page in Node, a stub renderer that culls
and counts as three.js does) showed why. The city is about 54 000 instances
in a few instanced meshes whose bounds cover the whole city, so they are never
culled: every frame draws about 700 000 triangles, whichever way the player
looks and wherever the player stands. Far rooms of the spaceport, 2 km away,
are drawn from the hab, about 1 300 draw calls with their outlines.

## Decision

1. **The city in tiles.** Each static instanced mesh of 2 000 instances or
   more is cut into tiles of 4 km. Frustum culling now drops what is behind
   the camera, and the aim tests a tile before its instances. A tile keeps the
   index of each instance in the whole city, so the aim names the same tower.
   Moving instances (traffic, haulers, climbers, drones, sparks) and the
   stars stay as they are.
2. **Cull by size on screen.** A thing under one pixel, its outline under
   eight pixels, and a city tile whose largest instance is under half a pixel
   move to a layer the camera does not draw. Shadows and the aim skip that
   layer too. The cull distances of Unreal, by size instead of by metres.
3. **Dynamic resolution.** When a second of frames averages below 50 fps the
   pixel ratio steps down by 0.25, to 0.75 at least; above 80 fps it steps back
   up to the screen's own. Fill rate is what a heavy city costs most.
4. **A cheaper HUD.** One number formatter per precision instead of a new one
   per call, and the line of metrics written only when it changes.

Measured with `measure.mjs`, per frame, before and after:

| View | Draw calls | Triangles | City instances |
| --- | --- | --- | --- |
| Hab, at the start | 1 295 → 537 | 730 k → 641 k | 54.8 k → 48.6 k |
| Hab, window open | 155 → 170 | 700 k → 269 k | 53.1 k → 17.1 k |
| Hub of our tower | 171 → 187 | 706 k → 269 k | 53.1 k → 16.6 k |
| Repair floor | 771 → 827 | 724 k → 497 k | 54.8 k → 36.0 k |
| Booth Б-12 | 316 → 491 | 718 k → 623 k | 54.5 k → 46.6 k |
| Hangar | 125 → 301 | 717 k → 623 k | 54.5 k → 46.7 k |

The same walk ends at the same point, and the aim names the same towers.

## Not done, and why

- **The logarithmic depth buffer** turns off the early depth test, so every
  hidden fragment of the city is still shaded. The reversed depth buffer of
  three.js would bring it back, but with the canvas's 24-bit depth it may
  flicker over 1 600 km of view. Needs a test on a real GPU first.
- **Hiding the city indoors** (portals or occlusion queries) would cut the
  booth and the hangar most, but the hangar opens to the city and the booth
  floor goes down into it. Needs a look in the scene first.
- Frames per second were not measured: there is no GPU where this was done.
