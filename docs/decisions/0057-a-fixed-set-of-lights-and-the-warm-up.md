# 0057. A fixed set of lights and a warm-up before the first frame (Постоянный набор ламп и прогрев до первого кадра)

Date: 2026-12-22. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.

## Context

The five-minute route was played for the first time in real time on a real
video card (RTX 3070 Ti Laptop, 1920 × 1080). The fixed-step bots had never
shown it: the picture stood still for 5.7 s and 1.7 s at the quantum exit, 1.7 s
on the approach, 1.4 s in the apartment, 1.3 s at the spool-up. 17 long frames
in all.

Two causes, both in how three.js works. The number of lights is written into
every lit shader, so a lamp that came into the world rebuilt all of them. And a
shader, a texture or a mesh goes to the card only when it is first drawn. A
picture that stops on the way is a hidden loading screen (WORLD-1).

## Decision

1. **The number of lights never changes** (`apps/mvp/src/game/lights.mjs`): 8
   point lights and 2 spots. The places and the ship keep their lamps as plain
   sources; each frame the ones that reach the eyes best are copied onto these
   lights.
2. **Everything goes to the card before the first frame** (`warm()` in
   `src/game/view.mjs`): all shaders are built and the whole world is drawn once
   into a corner of 32 × 18 pixels, under the line «Город просыпается…».
3. **The route has a bot that plays it in real time**
   (`tools/route-showcase.mjs --live`) and fails on any frame over 250 ms.

## Consequences

- Over five live runs the median frame is 16.7 ms and the longest from 47 to
  226 ms, each time in a different place, against 5 653 ms before. In the two
  runs that also timed the page's own code it took at most 38 ms; the rest of
  the long frames is outside it (the browser, the card or the machine, not told
  apart). At most one shader is built on the way.
- The first load is longer: about 11 s against 7.4 s before. It is the price of
  a route that never stops.
- No more than 8 point lamps and 2 spots light the scene at a time. A new lamp
  needs no code: it is taken as a source within a second. A place with more
  lamps near the eyes loses the farthest ones.
- A new thing that comes into the scene after the start brings its shader with
  it. It must be in the scene, hidden, before `warm()`.
- Turning the light mode on or off in the menu still rebuilds the shaders.
