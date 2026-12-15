# 0037. A light test mode: a draw distance and nothing outside the view

Date: 2026-12-15. Status: accepted.

## Context

Alex asked for a light mode to test «Первый день» on weaker computers: a
border of drawing at 1 km, nothing drawn outside the camera, and a slider for
the radius. The frame is already kept light by ADR 0014 (the city in 4 km
tiles, culling by size on screen, a fixed 3D resolution) and ADR 0015 (rooms
and openings). Two things are still drawn wherever the player looks: the
moving traffic (its instanced meshes are never culled, since their bounds
move), and every city tile that reaches into the view, out to the horizon.

## Decision

1. **Off by default; nothing changes when it is off.** The mode is turned on
   in the system menu (EX-1: a setting, outside the fiction, it does not move
   the camera or stop the world), or by `?lite` on the address (`?lite=2500`
   sets the radius in metres). The code is a module beside the page,
   `apps/greybox/draw-range.mjs`.
2. **The border is the camera's far plane.** Frustum culling of three.js then
   drops every object and city tile wholly past the radius; what crosses it is
   clipped. A linear haze from 55 % to 98 % of the radius, with the haze as the
   background, hides the cut, the classic draw distance with distance fog. The
   sky dome and the stars (sky-sized, `fog: false`) are hidden while there is
   a border. The last step of the slider, «без границы», gives the page back
   its own far plane, fog and sky.
3. **Nothing outside the view, traffic included.** In the light mode each
   craft of the air traffic is tested against the view and the radius before
   it is written into its instanced mesh, so cars behind the player cost
   nothing.
4. **The city in finer tiles.** A 4 km tile that reaches 1 km into the radius
   draws all its instances. With `?lite` on the address the city is cut at
   load into tiles of twice the radius, between 1 and 4 km (2 km for 1 km).
   Tiles are cut once (ADR 0014), so the mode turned on later from the menu
   keeps 4 km tiles.
5. **The slider** goes from 100 m to 89 km in 20 steps a decade; `[` and `]`
   step it while playing, and the visor says the new value. The menu shows
   the cost of the last frame: draw calls, triangles and frames a second.

## Evidence

`measure.mjs` (draw calls and triangles counted as three.js culls, without a
GPU), the default page against `SEARCH='?lite'`:

| View | Draw calls | Triangles |
| --- | --- | --- |
| hab, start | 107 → 105 | 194 k → 84 k |
| hab, window open | 216 → 229 | 211 k → 116 k |
| tower hub | 231 → 243 | 217 k → 121 k |
| repair floor | 751 → 745 | 263 k → 122 k |
| booth Б-12 | 324 → 318 | 257 k → 115 k |
| hangar | 345 → 191 | 523 k → 177 k |

The route bot plays the whole day in the light mode with every check of
BODY-1, WORLD-1, WORLD-2 and WORLD-4 green and the same money at the end;
on its checkpoints the triangles fall by 45–57 % and the draw calls by up to
36 % (Hangar T-3). The default page counts as before. Tiles of 1 km cut the
triangles further (70 k in the hab) but add about 15 % draw calls at the
window; 2 km is the balance.

## Consequences

- Nothing past the radius is visible, by design: from the hab the beacon of
  the spaceport (2 km) is in the haze at 1 km, and in flight the station shows
  only inside the radius. The mode is for tests, not for showing the route.
- Switching between a border and «без границы» changes the fog type, so
  three.js compiles the materials again once: a short stall.
- The haulers, the lift climbers, the drones and the sparks (about 40
  instances in 4 draw calls) are still drawn whole.
