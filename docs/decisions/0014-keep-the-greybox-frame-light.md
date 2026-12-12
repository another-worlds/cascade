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
3. **A fixed 3D resolution.** Alex's screen is about 4K. The 3D image is drawn
   at `RENDER_HEIGHT` = 1080 (1920 × 1080 on a 16:9 window) and the browser
   stretches it to the window. The text and buttons are HTML and stay at the
   screen's own resolution. `?h=1440` on the address tries another height; the
   image is never sharper than the screen. This replaced a first try with a
   resolution that followed the frame time: Alex asked for a fixed one.
4. **A cheaper HUD.** One number formatter per precision instead of a new one
   per call, and the line of metrics written only when it changes.
5. **Levels of detail by size on screen.** All thresholds are in one object,
   `LOD`, in pixels of the 3D image, with a margin of 20 % so a level does not
   flicker back and forth.
   - Crafts in the air lanes: LOD 0 is the craft with its light strips (48 to
     60 triangles); under 10 px it becomes LOD 1, one box of its hull in the
     same colour (12 triangles). Each frame packs every craft into the mesh of
     its level.
   - City tiles: the instances of a tile are sorted, the largest first. At the
     tile's nearest point, only those of 0.75 px and more are drawn (the
     instance count of the tile is cut); a tile with none left is not drawn.
     Tower tiers, signs, window strips and roof details go one by one as they
     shrink under a pixel, never a whole block at once.
   - Rooms: a thing under 1 px and its outline under 8 px are not drawn.
   A box has no simpler mesh, so the city needs no mesh LOD: its windows are
   already drawn by the shader, and a far box costs 12 triangles.

Measured with `measure.mjs`, per frame, before and after:

| View | Draw calls | Triangles | City instances |
| --- | --- | --- | --- |
| Hab, at the start | 1 295 → 628 | 730 k → 547 k | 54.8 k → 45.2 k |
| Hab, window open | 155 → 175 | 700 k → 210 k | 53.1 k → 16.7 k |
| Hub of our tower | 171 → 192 | 706 k → 216 k | 53.1 k → 16.7 k |
| Repair floor | 771 → 837 | 724 k → 428 k | 54.8 k → 34.7 k |
| Booth Б-12 | 316 → 494 | 718 k → 547 k | 54.5 k → 44.7 k |
| Hangar | 125 → 305 | 717 k → 547 k | 54.5 k → 44.8 k |

Counted at a 1920 × 1080 image (`DPR=2` in `measure.mjs`). The tiles add draw
calls where the camera faces much of the city, but each is one call for many
instances.

The same walk ends at the same point, and the aim names the same towers.

## Not done, and why

- **The logarithmic depth buffer** turns off the early depth test, so every
  hidden fragment of the city is still shaded. The reversed depth buffer of
  three.js would bring it back, but with the canvas's 24-bit depth it may
  flicker over 1 600 km of view. Needs a test on a real GPU first.
- **Hiding the city indoors**: done by rooms and portals in ADR 0015. (Was: portals or occlusion queries would cut the
  booth and the hangar most, but the hangar opens to the city and the booth
  floor goes down into it. Needs a look in the scene first.)
- Frames per second were not measured: there is no GPU where this was done.
- **A dithered cross-fade between levels**, as Unreal does, needs a change in
  every material's shader. The levels change under 10 px for crafts and under
  a pixel for the city, where a swap is hard to see; the margin keeps them
  from flickering. To add if a playtest sees popping.
