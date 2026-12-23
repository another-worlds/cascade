# 0080. The ship keeps off walls by itself, a ship at rest never wears, and one lives in it (Корабль сам держит дистанцию, в покое не изнашивается, и в нём живут)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/near.rs` (walls), `flight.rs` (contacts,
take-off) and `hab.rs` with `data/mvp-hab.json` (life aboard). The page is
`apps/mvp/src/cockpit/near.mjs` and `apps/mvp/src/region/aboard.mjs`.

## Context

Alex asked for a cockpit and a ship «по высшему классу». The night build had to admit
two things: the full thrust up in the low hangar of the belt works drove the ship into
the ceiling, and a ship wedged between a floor and a ceiling wore down to nothing,
because every step of a lasting contact counted as a blow. Above the ground the ship
already came down no faster than it could stop (`sink_cap`), but only downward. The
free distance to a wall was nowhere to be seen. And the ship's inside was scenery: one
could not lie on the bunk or open the locker.

## Decision

1. **`sink_cap` for every side.** In coupled flight the ship closes with any solid of
   any place, and with a shuttle, no faster than it can stop by the thrust it is sure
   of (without the boost, whose tank may end on the way), and it rests 0.5 m before it.
   - The limit is put on the acceleration, not on the speed: `u' ≤ (v(g) − u)/τ −
     v'(g)·u`, a control barrier function over the gap `g`. `v(g)` is the square root
     controller of ArduPilot and PX4. So the brake comes in softly and ends at zero
     speed at the line.
   - Between a hull box and a solid box one separating axis is enough. Of all the ways
     to keep apart the one that changes the pilot's wish least is taken, and the wishes
     of several solids meet by projections in turn. So the ship slides along a wall, and
     what the line of flight passes by does not count.
   - The planned brake is soft in the last 22 m (0.6 of the side thrusters) and the
     space brake's before them (0.75 of the main engine), or the station would be felt
     from half a kilometre.
   - Plans are made along the axes of the place, never of the hull: those turn with the
     ship, and a limit along them pushed it into the next wall.
   - **A free way to a stop always stays open.** Each box alone lets the ship slip by it,
     and beside it stands the next. The hull of the station's ring is a stair of boxes
     22 m deep: at a slant the last way out closed too late. So the ship looks ahead: does
     the pilot's wish leave a way to a stop that meets no solid of the place, straight on,
     or with the motion along one axis ended first? While it leaves one open for 0.7 s, the
     wish is the pilot's. From 0.7 to 0.35 s it counts less and less, and at last the ship
     flies the last such way: a switch at one moment made the thrust flip many times a
     second. The rule sets in between 3 and 5 m/s, and the devices tell of this brake as of
     any other. This is the backup set method: safe is where a known simple manoeuvre still
     works.
2. **The way out is always open.** Only motion toward a solid is limited. Decoupled
   flight and the space brake X are never held: decoupled there is a warning with the
   seconds that are left.
3. **Only the speed of a blow wears** (from 5 m/s, once for a blow, less the 30 % that
   bounce back). A lasting contact is solved by a slow push out of at most 2 m/s, never
   by a jump (WORLD-2), and what presses from both sides holds the ship still between.
4. **What holds the ship is said with a key.** «СВЕРХУ ПРЕГРАДА · ВЛЕВО A», «ЗАЖАТ
   СВЕРХУ И СНИЗУ · НАЗАД S»: the side with the most room.
5. **Six distances on the devices** (BODY-3). A plan of the hull with its four walls, the
   height and the metres above on the landing page; marks at the edges of the glass from
   15 m; a tone from 10 m that quickens. The tone sounds only while a wall comes nearer:
   it is silent at rest, on the ground and over the pad one lands on.
6. **A take-off is as soft as a landing.** In the landing mode the ship rises at 1.5 m/s
   and 1.6 m/s more for each metre of height. The hop of 5 cm in the first frame is
   gone. The boost knows no such limit.
7. **The ship is a place named `ship`.** Its points are spots in the ship's own metres,
   so the acts of the district (fill, sip, put, take, brew, heat) work there unchanged,
   at rest and in flight. What lies on the deck is kept in the ship's metres and flies
   with it.
8. **Water and oxygen aboard are whole grams.** A tank of 60 l is filled by the line of a
   pad while the toggle is held, 1 to 4 credits for each started ten litres to the
   account of the place. A suit is filled at its rack out of the ship's oxygen, a gram
   for a minute of air. Aboard it no longer fills by itself.
9. **What opens or comes off is cut out of the showcase's own mesh** (its triangles, its
   baked light), so the look does not change and nothing hangs beside its picture.

## What was considered and not taken

- **A field that pushes away from walls.** It moves a ship that nobody moves; ArduPilot
  has the same thing (`AVOID_BACKUP_SPD`) and lets one switch it off.
- **A cap on the whole speed near solids.** It sticks along walls and slows a flight past
  the station.
- **Rays out of the hull.** They miss a mast between them. The solids are boxes already.

## Numbers

| | Before | Now |
| --- | --- | --- |
| Full thrust to the six sides from all 15 pads, with the boost and without, empty and loaded | the ceiling of the belt works and a blow | nothing wears, rest 0.50 m before the solid |
| Full boost at the station from 2.5 km | a blow | 222 m/s, rest 0.50 m before it; at a slant 244 m/s and 0.49 m |
| Full boost at the station's ring from eight sides, square on and at a slant, 40 flights at each of three step lengths | up to 70 % of the hull in one blow | nothing wears; the ship stands before the ring, or glances off 7 to 20 m from it and flies on |
| Past the station at 6, 12 and 40 m | as in the void | the same within 2 % |
| A gap of 6.3 m and of 6.6 m for a minute | wears to 0 | no wear, out with one key |
| Take-off: first frame, 1 m, push | 5 cm, 0.45 s, 14.7 m/s² | 0 mm, 0.92 s, 4.7 m/s² |
| Stop from 220 m/s: hands off, with X | | 15.8 s and 1 662 m, 8.1 s and 835 m; with two crates up to 0.3 s more |
| Turn | | 60°/s, 90 % of it in 0.32 s, runs on 8.7° |
| One frame of the whole core, in Node | | 0.64 ms hovering at a wall, 1.10 ms flying at it, 0.63 to 0.72 ms in the void |

## Consequences

- A new solid in `mvp-places.json` or in the district is kept off by itself.
- The ground in forward flight is not held, as before: only the way down is. A shuttle
  that flies into the ship still wears it, and other ships are no solids.
- The model has no folding seat and no table: the edge of the bunk is the seat of the
  nook. If the showcase adds them, a seat is a record in `BEDS` of `aboard.mjs`.
- The tank's water is not in the ship's mass. The numbers of the tank and the prices are
  the agent's.

## How it was checked

- `crates/cascade-core/tests/mvp_near.rs` (15 tests): full thrust, the boost, a slant, the
  ring from four sides, a turn in a hangar, wedges, decoupled blows, the way past the
  station, the take-off.
  `hab.rs`: grams and credits are the same before and after.
- `apps/mvp/tools/route-near.mjs`: the same from all 15 pads by a pilot's keys, the tone,
  the warning, the landing help from outside three hangars, the feel in numbers.
- `apps/mvp/tools/route-aboard.mjs`: tea, a flask, a hot ration, the tank, the locker, the
  clamps, the suits, the bunk, leaning, and all of it again in flight at over 20 m/s. Both
  bots fail when an act was out of reach (BODY-2), when the body or the ship jumped
  (WORLD-2), when the sum of money is not 0, or on an error of the page.

## Sources

- [PX4, Collision Prevention](https://docs.px4.io/main/en/computer_vision/collision_prevention):
  the speed is limited so that the vehicle stops at a set distance, with the lag of its
  own velocity loop and the limit of jerk taken into account; the wish is split into a
  part along the obstacle and a part toward it.
- [ArduPilot, Simple Avoidance](https://ardupilot.org/copter/docs/common-simple-object-avoidance.html):
  stop or slide, the margin, too weak a planned brake feels sluggish.
- Ames et al., [Control Barrier Function Based Quadratic Programs for Safety Critical
  Systems](https://arxiv.org/abs/1609.06408), 2017.
- [Braking within Barriers](https://arxiv.org/html/2510.15797), 2025: the backup set
  method, where the future under a simple backup controller decides what is still allowed;
  the F-16's [Auto GCAS](https://theaviationist.com/2015/02/02/f-16-gcat-explained/) takes
  over in the same way when a strike at the ground is predicted.
- Star Citizen: [proximity assist](https://api.star-citizen.wiki/comm-links/17296) damps
  the acceleration near surfaces and is on by default;
  [precision mode](https://robertsspaceindustries.com/comm-link/transmission/15031-Star-Citizen-Alpha-20-Flight-Model-Changes)
  lowers the speed and rescales the throttle at a take-off.
- [Parking sensors](https://ownersmanual.kia.com/docview/webhelp/Kia/9f1f29ff-d831-418a-9964-8c1c4ad70708/topics/t00600.html):
  the tone quickens in steps and only the nearest thing sounds;
  [Ostranauts](https://steamcommunity.com/app/1022980/discussions/1/5311389137853679922):
  players hated a proximity alarm that goes on after docking.
