# 0071. The train is a function of the clock (Поезд города, на котором едешь)

Date: 2026-12-23. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.
The numbers 0059–0068 are taken by the gameplay branch.

## Context

Alex, 22 December, on the city: megastructures, a rift the city goes down into,
«транспорт, лифты, платформы», no streets for walking about. In the reference
he named, Lorville, the way between two places is a train one waits for and
rides. Ours had a train that was a moving picture. A ride must not be a cut, a
fade or a teleport (WORLD-1, WORLD-2), and the city must be seen from it.

## Decision

1. **Where a train is follows from the core's time alone.** `src/line.mjs` makes
   a closed smooth curve through the points of `models/line.json`, a speed for
   each metre (the limit, the bends, the brakes before a stop) and a timetable;
   `at(t, k)` gives train `k` at time `t`. Nothing is saved and nothing drifts:
   the same second gives the same place, on any computer.
2. **A car is a frame like the ship.** The body keeps its place in the car while
   the car moves and leans; it goes from the platform into the car and back by
   walking, through `switchFrame`, the way it enters the ship. The page's check
   of WORLD-2 gets the car's speed added to its bound while the body is in it.
3. **Platform doors.** Glass doors stand between the platform and the line and
   open with the car's. Nobody can get on the track, so the train never has to
   meet a body; a body in the doorway when the doors shut is moved to the
   side it is on.
4. **One stop, one car, made once.** `make_stop.py` and `make_tram.py` make them
   in Blender with their light baked (ADR 0058); the page puts the stop at every
   stop of the line and ten cars on it. Sun, panes, doors, screens and people
   are the page's.
5. **What hangs along the line is found by rays.** `tools/line-dress.mjs` shoots
   rays from the line at the city as it is drawn and puts the supports, lamps,
   ribs, pipes, decks and signs where a wall is flat and free
   (`models/line-dress.json`). A lamp's light on a wall is a picture that adds
   light, not a light of three.js: there are several hundred of them.

## Consequences

- The core does not know the train: a ship flies through it and through the
  beam, a shot passes through the cars. The stops are solid (their walls are in
  the place's data). When the trains get cargo or a price, the timetable moves
  to the core; the function is pure, so it moves as it is.
- The line is one loop with two stops. More stops are more rows in `line.json`;
  every stop is the same box.
- When the masses or the line change, `tools/line-dress.mjs` has to run again,
  or lamps hang in the air.
