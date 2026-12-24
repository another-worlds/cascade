# ADR 0013: The route of the first day: our tower, the metro, the spaceport

Status: accepted, 2026-12-12. Builds on ADR 0010 and ADR 0012.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

Alex's third review asked for a route that shows the scale of the world:
the hab high in a tall tower, a lift on the outside of the tower, a transport
hub in its middle, an open metro line across the city, and the workshop at
the spaceport. He also asked for a compact booth and ship, modules that open
on a bench, and a window view without a void under it, as in Area18.

## Decision

1. **Two places, one world.** The spaceport keeps the workshop, the atrium
   lift and the hangar where they were. Our tower stands 2 km south of it.
   The hab, its corridor, the terrace, the outside lift and the hub are built
   in the hab's own frame and then moved by one offset (`HOME`). A helper
   moves every mesh, collider, mover, door and slider made in between. The
   coordinates of the hab stay readable, and the tests use the same offset.
2. **Carved facades.** A tower is a box seen from outside. A room inside a box
   is seen from inside, because the box's faces do not draw from within.
   Where the outside must look in (the lift cabin into the corridor, the car
   into the hub and the station), the box is cut into a few boxes around a
   hole. A cut must lie behind a wall of the room, or its face shows inside.
3. **The metro is a moving room.** One car of 24 m runs on a straight line
   at x = 42. Its colliders move with it and carry the player, as the lift
   cabins do. It leaves 3 s after the player steps in. It waits at the other
   end until the player has stepped out once. The ride is 70 s. The line
   descends 80 m over the city on pylons that go down into the haze.
   Platform screen doors open only where the car stands, so nobody falls
   into the track.
4. **A dense block around the hab.** As in Area18, our block packs towers on
   plots with gaps of 8 to 16 m, each on a podium as wide as its plot. A
   canyon 72 m wide runs from our tower to the spaceport, with the metro and
   two traffic lanes in it. On the canyon, tall towers stand back behind their
   podiums, and lower blocks show their roofs below the window. Bridges cross
   the canyon at many heights. A terrace of our tower lies 14 m under the
   window. Traffic lanes start and end inside buildings, so no craft appears
   in the air.
5. **Show the route before it is taken.** From the hab window: the lit line
   of the metro and the beacon of the spaceport, with a beam of light, at the
   end of the canyon. On the way: orange strips over the doors and on the
   floors of the critical path (Robert Yang, GDC 2018: mood, then the
   critical path, then set pieces).
6. **Timing.** Each part of the route has a target time. The page records when
   the player first passes each point and shows both times on the end card.
7. **Compact ship and booth.** The ship is 12 m (S-12) with a ramp of nine
   steps, a cabin and a cockpit. Booth Б-12 is 20 × 14 m.
8. **Modules modelled on real machines.** The power module opens on a bench
   into the parts of an electric car's traction inverter: cooling plate,
   three IGBT half-bridges, DC-link capacitor, laminated busbar, driver and
   control boards, current sensors. The burnt one shows the failed phase. The
   ship's power panel is laid out like an aircraft circuit-breaker panel. Each
   part has a passport that names its prototype.

## Consequences

- The route is about 4 minutes for a player who knows it, and the targets add
  up to 16 minutes for a new player. Playtests now give numbers per segment.
- A new room inside a tower needs a hole in the tower's boxes, placed behind
  the room's walls.
- The car is the only moving room that carries the player sideways. Doors and
  colliders follow it each step, so the fixed 60 Hz test (`simulate`) rides it.

## Sources

- Area 18, Star Citizen wiki: https://starcitizen.tools/Area_18
- Robert Yang, lighting in level design, GDC 2018.
- Traction inverter layout (IGBT modules, DC-link film capacitor, laminated
  busbar, gate drivers): Infineon, «HybridPACK Drive» application notes.
