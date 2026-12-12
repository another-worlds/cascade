# 0015. Hide what is behind the walls of the room you are in

Date: 2026-12-12. Status: proposed on the branch `claude/2026-12-12-hide-hidden-city`; waits for Alex's go to merge.

## Context

ADR 0014 left "hiding the city indoors" undone. Alex asked for what the industry
usually does here. The usual answer for closed rooms with a few openings is
rooms and portals (cells and portals):

- Source engine: an areaportal seals each entrance of an area; when it is shut,
  what is behind it is not drawn (https://developer.valvesoftware.com/wiki/Areaportal).
- Unity: an occlusion portal is opened and shut from the door's state, and baked
  occlusion "works best in Scenes where small, well-defined areas are clearly
  separated" (https://docs.unity3d.com/es/current/Manual/OcclusionCulling.html,
  https://docs.unity.com/en-us/engine/6000.7/manual/cameras/occlusion-culling/class-occlusion-portal).
- Godot 3: rooms and portals, "better to risk rendering a little too much"
  (https://docs.godotengine.org/en/3.5/_sources/tutorials/3d/portals/introduction_to_rooms_and_portals.rst.txt).
- The order in engines is frustum, then rooms or precomputed visibility, then
  occlusion queries (https://dev.epicgames.com/documentation/en-us/unreal-engine/visibility-and-occlusion-culling-in-unreal-engine).
- three.js's WebGLRenderer has no occlusion queries; only the WebGPU renderer has
  them (https://discourse.threejs.org/t/utomatic-disabling-of-models-polygons-visibility/65077).

## Decision

Two rooms with their openings, in `apps/greybox/day1.html` (`ZONES`):

- **The hab and the corridor of our floor.** Openings: the window, open as soon
  as the shutters move; the door to the glass lift, always open.
- **The repair floor with its booths and the conveyor shaft behind the west
  window.** Openings: the east end to the atrium, always open; the floor of
  Б-12, open while it moves or is down.

Each frame: if the camera is in a room and no open opening of that room is in
the frustum, everything that does not reach into the room goes to layer 6. The
camera does not draw layer 6 and the aim does not pick it. The sun's shadow
camera still sees layer 6, so the light in the room does not change. If unsure,
draw: outside the rooms, or with an opening on screen, nothing is hidden. The
list of what each room hides is rebuilt every 120 frames.

## Numbers

`node measure.mjs day1.html …` at 1920 × 1080 (DPR=2). Draw calls / triangles
with the shadow pass. Shadow draw calls do not change.

| View | Before | After |
|---|---|---|
| Hab, start (shutters shut) | 628 / 547 k | 99 / 195 k |
| Hab, facing the door | 175 / 210 k | 175 / 210 k |
| Tower hub | 192 / 216 k | 192 / 216 k |
| Repair floor | 837 / 428 k | 721 / 260 k |
| Booth Б-12 | 494 / 547 k | 309 / 257 k |
| Hangar | 305 / 547 k | 305 / 547 k |

The walk and the aim check (`CHECK=1`) give the same result as before.

## The picture

`PIXELS=1` casts 48 × 27 rays through the image in 81 views (8 directions, up
and down, from 9 places in both rooms, and the shutters starting to open) and
looks at what each ray meets first among all things that could be drawn. No ray
met a hidden thing first: the picture is the same. `CONTROL=1` checks the check:
with the window open but treated as shut, it does find changed rays.

## Not done, and why

- **Frames per second** were not measured: there is no GPU where this was done.
- **The hub, the hangar and the atrium** are open to the city, so rooms do not help there.
- **The city tile around the hab** reaches into the room, so it is still drawn
  from inside; splitting tiles finer would hide it too.
- **Occlusion queries or a depth pyramid** for the city hiding itself: not in
  three.js's WebGL renderer, and results come a frame late.
- **Cross-fade between levels** comes last in the usual order: it adds work.
