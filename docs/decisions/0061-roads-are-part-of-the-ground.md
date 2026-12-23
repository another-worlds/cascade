# 0061. Roads and yards are part of the moon's ground, not meshes laid over it (Дороги и дворы — часть грунта Луны)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

## Context

The district has 14 roads, 35.6 km in all, and a paved yard at every node. The
moon's surface is built from tiles that get coarser with distance (ADR 0052). A
strip of road laid over such a ground sinks into it in one place, hangs over it
in another and flickers from afar. And three things must meet the same surface:
the picture, the feet and the wheels.

## Decision

1. **The core cuts the road into the ground**
   (`crates/cascade-core/src/mvp/region/roads.rs`). The points of the data become
   a smooth line with a height every 4 m. The slope is at most 8.5 % on a main
   road, 11 % on a side road, 15 % on a track, and a road comes in level at a
   gate. The function that answers "how high is the moon here" takes this shape as
   its last step (`mvp/terrain.rs`). The page's tiles, the body and the wheels all
   ask this one function.
2. **The moon's own shader paints it** (`apps/mvp/src/region/roads.mjs`, put into
   the material of `src/planet.mjs`). The slab, the white edges, the amber dashes,
   the dust over the edges and the ruts of a track come from the distance between
   a point of the ground and the road's line. Two small textures hold the pieces
   of the roads and a grid of 16 m cells that names up to eight pieces near a cell.
   Lines are sharp under the wheels and fade with the size of a pixel.
3. **The yards are painted the same way** from the rectangles and lanes in the data
   of the places (`paved`, `lanes`). The core reads the same rectangles
   (`Place::on_slab`), so a wheel on the slab has the grip of a road.
4. **Lamps light this ground in the same shader.** It is our own shader, so the
   lights of three.js do not reach it. It takes the two spots of ADR 0057.
5. **Only what stands up is a mesh:** reflector posts, drawn to 1.1 km, and signs,
   to 0.7 km.
6. **In the open the body has a level frame of its own**
   (`apps/mvp/src/region/ground.mjs`). It is laid under the feet and laid anew
   every 150 m, because 8 km away the frame of the settlement leans by 1.5°.

## Consequences

- There is no seam between road and ground, and shadows fall on a road as on the
  dust beside it.
- The paint goes into the planet's shader in place of four pieces of its text. If
  somebody changes these lines in `planet.mjs`, the page writes the error «roads:
  the terrain shader has changed, the roads are not painted», and every bot takes
  an error of the page for a failure.
- A road is a height of the ground. So a road has no bridge and no tunnel, and no
  two roads run over each other. A bridge would have to be a building.
- Every point of the moon near a road pays for the search among its pieces. It was
  not the slow part: the view of the main road took 18.3 ms at 1920 × 1080 (RTX
  3070 Ti Laptop, 05:07), the quickest of the 17 views measured. The slowest took
  30.5 ms.

## How it was checked

- `region/roads.rs` `roads_are_graded_cut_into_the_ground_and_join_every_node`: on
  all 14 roads no slope is more than 2 points over its limit, the ground lies
  within 0.6 m of the road's line in the middle and in both lanes, and there is a
  way between any two nodes. It passed in the run of 05:42 (ADR 0059).
- Pictures of the page from 05:17 (outside git): the yard of «Ледник» with its
  arrows, the patrol road with its edges and the shadows of two vehicles on it.
- The shader can only be seen in a browser. The bots in Node do not compile it
  (ADR 0065).
