# 0108. What a machine gives its vehicle, the same for everybody (Что узел даёт машине, одинаково для всех)

Date: 2026-12-25. Status: built by Claude. Alex, 25 December: «модули не получают урона, и машины могут работать даже при
выключенных модулях… я у NPC-шной машины вытаскиваю ее предохранитель из батареи, и она дальше с ней поехала. То же самое с
охлаждением». The numbers are the agent's.

The core: `crates/cascade-core/src/mvp/region/vehicle/able.rs`, `vehicle.rs`; the test by every machine of every
vehicle: `vehicle/every.rs`. The page: `region/vehicles.mjs`, `region/cars/dash.mjs`. The robot: `tools/route-truck.mjs`.

## Context

A vehicle has seven kinds of machines ([ADR 0093](0093-every-unit-opens-in-its-own-way.md), [ADR 0097](0097-the-machine-says-and-the-hands-mend.md)).
Until now the player's own felt four of them, the vehicles of the world none: they followed their line whatever was broken.

## Decision

1. **One question, one place.** `fleet_able` says what the machines give now; the physics, the drivers, the gunners and the
   page read it there and nowhere else.
2. **Three states.** The current off, a unit out or the machine dead: nothing. Broken (under 60): a part. Whole: all of it.

   | Machine | What is lost |
   | --- | --- |
   | battery | everything: drive, light, siren, horn, gun, screens |
   | motor | the push and the top speed |
   | wheel | its share of the push; without two of them it stands |
   | steering | the front wheels |
   | computer | screens and the top speed: by hand, at two fifths |
   | cooling | the drive heats up as it works; at a hundred it saves itself and gives a third until it has cooled down |
   | gun | the ring and the trigger |

3. **A blow goes into the machine that sits nearest,** by where it really hangs on the body, not by thirds of it.
4. **Drivers of the world live by it too.** Without battery, motor, steering or two wheels they stand. After 25 seconds with nobody
   at the machine they put back what was taken out, after 80 they tape what is dead (to 40). A truck of the network calls for
   help ([ADR 0107](0107-trucks-break-down-and-the-player-mends-them.md)); if it is whole and only taken apart, its driver
   says so and puts it back himself, and nobody pays for that.
5. **Taking another's whole machine apart is damage to property:** first a warning, then a record ([ADR 0063](0063-law-prison-and-the-way-out.md)).

## What was weighed

| Option | Why not |
| --- | --- |
| Drivers of the world get the player's physics | thirty vehicles in full physics, and their lines would have to be learned anew |
| A broken machine gives nothing | one bullet would end every ride; limping home is the better story |
| Cooling as a plain loss of speed | one would not see why; heat that grows can be driven with |

## Consequences

- The matrix test plays four vehicles, every machine, the current off and a unit out, for a driver and for the player.
- Not done: the ship's own systems keep their old rules; a broken battery does not burn.
