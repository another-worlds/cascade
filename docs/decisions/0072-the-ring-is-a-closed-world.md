# 0072. The ring is a closed world of its own (Город внутри кольца)

Date: 2026-12-23. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.

## Context

Alex, 22 December, on the station: from outside like the stations of Star
Citizen, «внутри колец закольцованный киберпанк-город», «ноя бы сделал там
ночь». A city that bends upward and closes overhead has thousands of windows
and signs in sight at once. The station outside has its own hundred modules, a
planet and a sun. One frame cannot carry both, and WORLD-1 and WORLD-2 forbid
the usual way out: a loading screen, a fade, a teleport.

## Decision

1. **The ring is sealed.** Its hull has no window. The eyes are either outside
   or inside, so the page draws one of the two: inside, everything of the place
   that is not the ring's is off, and so are the planet, the moon, the stars,
   the clouds and the sun; outside, nothing of the city is drawn, only thin
   lines of its light in the hull's grooves, which are part of the hull.
2. **The worlds change in a plane one passes through.** The train goes through
   a curtain of lit air in the hull. The curtain is a real thing in the place
   and hides what is behind it; when the eyes cross its plane, the drawing
   changes (`src/game/view.mjs`, `sealed`). The body, the car and the time go
   on: the ride robot checks one change, no warp.
3. **The city is sixty sectors laid on a drum.** `make_ringcity.py` makes a few
   sectors of 6 degrees with their light baked; `src/ringcity.mjs` puts them
   round the axis. Windows, signs and the haze are the page's, by the metres of
   the drum. Nobody walks there: from the lookouts it is a view.
4. **One quarter is walked in,** eighty metres over the streets, flat, with the
   gravity of the whole station (`models/quarter.json`). Its floor is flat and
   not bent: over its 52 × 72 metres the drum falls by about one metre.
5. **The line «Виток» uses the same clock as the city's train** (ADR 0071) with
   an up of its own: on the drum up looks to the axis, so the line has a
   direction and an up at every metre instead of a heading (`src/ring.mjs`,
   `src/line.mjs`).
6. **Ships meet the ring as slabs** marked `far` in the place's data: a body
   that walks inside never meets them, and the walk checks skip them.

## Consequences

- Inside the ring a frame has fewer draw calls than anywhere else on the
  station.
- A window in the hull, or a ship that flies into the ring, would need both
  worlds in one frame. Neither exists; the way in is the train.
- The station's towers, its rows of windows and the big sign are gone from the
  outside; the berths, the guide signs and the length of the station stayed.
- The first live run of this stage stood still for 7.7 s in the quantum jump:
  the lamps of a wagon came into the scene with the wagon, and the number of
  lights rebuilt every shader, against ADR 0057. A kit's lamps are sources from
  their first frame now, and `tools/jumps.mjs` fails when a shader is built
  after the warm-up.
- The core knows the quarter as one more floor of the station. Gravity in the
  ring is the station's own; the drum does not turn.
