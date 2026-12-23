# 0073. Rooms that no opening shows are not drawn (Комната, которую не видно ни в один проём, не рисуется)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The code is `apps/mvp/src/region/seen.mjs`; `pieces.mjs`, `look2.mjs` and
`people.mjs` cut what they draw by rooms for it, and `game/view.mjs` calls it
right before each picture.

## Context

The prison «Тишина» was the slowest place of the district: 21 to 28 ms a frame at
1920 × 1080 on an RTX 3070 Ti Laptop. In the cell the player sees four walls and a
shut door, and the card drew 816 meshes and 2.2 million triangles: the yard, the
hall, the galleries, the ground of the moon and its shadows. three.js leaves out
only what lies beside the view, never what lies behind a wall. Every other place of
the district paid the same price in a smaller measure.

What others do. Buildings are cut into cells joined by portals, and at each frame
the sight is followed from opening to opening, narrowed by the shape of each
([Luebke and Georges, «Portals and Mirrors», 1995](https://articles.tomasparks.name/publications/Luebke1995.pdf)).
The other way is to work out beforehand what each cell can see
([potentially visible set](https://en.wikipedia.org/wiki/Potentially_visible_set)).
Our doors open and shut, so the first way fits. The rooms, the openings and the
doors were already data (ADR 0059).

## Decision

1. **The sight goes from the room of the eyes through its openings.** A shut door
   stops it. An open one lets through only what fits into its shape on the screen.
   Rooms that are not reached are not drawn: neither walls nor furniture, people,
   guards or screens.
2. **The outside is drawn only where it shows.** With no opening to the outside in
   view there is no ground, no sky and no other place, and the sun's shadows rest.
3. **Nothing else ever meets a hidden thing.** All is hidden right before the
   picture and shown again right after it. The first frame draws everything, as
   ADR 0057 wants, so no shader is built on the way.
4. **The proof is the picture.** `tools/same-picture.mjs` draws each view twice,
   with and without, and counts the points that differ.

## Consequences

- The cell draws 31 to 58 meshes and about 50 thousand triangles. The numbers of all
  places, before and after, are in `apps/mvp/README.md`.
- A door that leaves no gap leaves no sunlight either: the wall round some
  underground doors is a little darker than before, where the sun used to leak
  through rock.
- A new opening must be in the generator's data, or the room behind it is black.
  Two short lists in `seen.mjs` name what the data does not say: stairs through a
  hole in the floor, and rooms with walls of glass or a grid for a floor.
- A part that hangs a group of its own into a place says whose it is
  (`userData.room`, or `userData.rooms`: `still`, `moving`). What says nothing is
  always drawn.
- A view through many open doors costs as much as before, and a little more: the
  same furniture is now cut into more meshes.
