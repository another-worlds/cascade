# 0031. The flight to station ST-400 in the one world (Полёт к станции)

Status: accepted, 2026-12-15. Author: Claude. Stage А, step А7 of
[../plans/greybox-end.md](../plans/greybox-end.md), «The seamless path».
Takes the ideas, not the code, of the rolled-back Codex flight
([0028](0028-roll-back-the-codex-chain.md)): one coordinate system at real
distances, drawing relative to the camera, the station built while the ship
travels. Input: the city-scale frames of the closed PR #10.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

The first flight of «Первый день» ended over the city with an end card:
«над вами станция, 400 км вверх». The station was only a landmark in the
sky, and the flight had a view from outside the ship (removed in ADR 0029).
Stage А needs the flight to the station and back without a loading screen
(WORLD-1), without a jump (WORLD-2), with the eyes in the seat (BODY-1), in
the same world as the hab (WORLD-4).

## Decision

1. **Assisted flight in legs.** The pilot chooses where to go by sitting
   down; the ship flies legs: out of the hangar and over the city (the old
   path), up past the station with the quantum drive, over the pad, a hold
   until the station clears the pad, and down onto it; the same legs home,
   back into the hangar. Each new leg is a quintic ease, so speed and
   acceleration start and end at zero. The nose follows the way the ship
   moves and turns level to land. Free flight is a later stage.
2. **One world, real distances.** The pad is on top of the hub of ST-400,
   405 km over the city, in the coordinates the station already had. The
   climb passes the station 12 km from the hub, between two spokes of its
   ring. Positions are 64-bit numbers, drawn relative to the camera
   (ADR 0010); the depth buffer is logarithmic.
3. **A quantum drive, not a jump.** WORLD-2 allows any acceleration; the
   ship's top speed is 25 km/s, and the core and the route bot check the
   eyes of a seated pilot against that number (`V_SHIP`). On foot it stays
   60 m/s; sitting down and standing up are on foot.
4. **The station streams in by distance** (Star Citizen's Object Container
   Streaming): its hall and pad are built when the ship comes within 80 km.
   If they are not ready, the ship waits over the pad; nothing covers the
   view. `?stationDelay=N` makes the build wait N more seconds, as a slow
   load would; CI runs the day with a delay of 40 s.
5. **The ship lands where it can be walked.** Its colliders are moved with
   it to the pad and back to the hangar (it never turns on the ground), the
   ramp comes down, and the pilot stands up with F and walks off.
6. **A planet under the city.** A sphere of 6 371 km is drawn under the city
   and shown above 20 km. *Greybox simplification:* the city is a flat patch
   on the sphere's tangent plane, and gravity points down (−y) everywhere,
   on the station too.

   *Update, 2026-12-20:* [ADR 0052](0052-the-planet-in-colour-at-star-citizen-scale.md)
   sets the planet's radius to 1 000 km, as in Star Citizen, and lets the
   planet be drawn in colour. The 6 371 km sphere stays in the code until
   the pull request that builds the new planet.

## Evidence

The route bot flies the whole leg by input with every step audited, both
days (by hand, and with the mechanic and the station delayed 40 s): the
ship docks after about 115 s (130 s with the delay) and the pilot walks
into the hub. The core accepted every move of the ship and of the eyes,
and the crate arrived in the cargo bay. Pictures in Chromium: the climb
with the station and its ring ahead, the top of the hub before landing, the
pad and the door of the hub.

## Sources

- Star Citizen, Object Container Streaming: places load by distance while
  the player travels, https://starcitizen.tools/Object_Container_Streaming
- Floating origin for planet-scale worlds,
  https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/
- Minimum-jerk (quintic) motion profiles start and end at rest: Flash and
  Hogan, «The coordination of arm movements», Journal of Neuroscience, 1985.
