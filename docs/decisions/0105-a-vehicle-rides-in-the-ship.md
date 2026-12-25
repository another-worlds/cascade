# 0105. A vehicle comes up from the freight lift, drives into the ship and is held by its deck (Машина поднимается грузовым лифтом, въезжает в корабль, и палуба её держит)

Date: 2026-12-25. Status: built on Alex's words of the same day; he has played it: «Сурок
заезжает внутрь, супер».

The core: `crates/cascade-core/src/mvp/stern.rs` (the door, the ramp, the locks),
`mvp/hangars/freight.rs` (the plate), `mvp/region/vehicle/ground.rs` (what a wheel stands on). The
plan: `data/mvp-hangars.json`, `private.freight`; the rover: `data/mvp-region.json`, `own_rover`. The
page: `apps/mvp/src/hangars/freight.mjs`, `region/vehicles.mjs`, `ship.mjs`, `game/play.mjs`. The
models: `make_ship.py` (`cargo_ramp`), `make_cabin.py`. The tests: `tests/mvp_own_vehicle.rs`, part `car` of
`tools/route-hangars.mjs`, `own-car-lift` and `own-car-bay` of the demo set.

## Context

Alex, 25 December: «Чертёж, следующей делай машину: вызвать грузовым лифтом, проехать по ангару,
загнать в корабль. Потом тележка и свои верстаки». The day before, about the hangar: «достаточно
пространства, к примеру, для помещения объектов или транспорта внутрь другого транспорта».

Vehicles drove only on the moon: their "down", their ground and their page frame were the moon's. The
cargo door of the ship was 1.6 m high and its sill a metre over the ground, so nothing on wheels and
no person came in by it. In Star Citizen a hangar's freight elevator brings a vehicle, one drives it
up the ramp of a ship, and it flies along.

## Decision

1. **One physics, another sky.** A vehicle asks where it is: which way is down, how strong the
   weight is, whether the hubs have to pull it to the ground (only on the moon). Springs, tyres, blows and the
   battery are the same code. Floors, ramps and boxes come from the place, from what moves in it and
   from ships that stand there.
2. **A ship is a place for wheels.** Its bay has a floor, walls, posts, a header and a ramp. A rover fits
   because it is lower than the door; a truck does not, because it is higher. No list says so.
3. **The door is the core's.** The leaf goes up, a ramp of two tracks slides out from under the sill and
   lies down on what is there: 1.0 m lower on a pad, 1.3 m on the floor of the riding room. It takes 4 s.
   It does not close on a vehicle or a person, and a pilot who pulls up shuts it before the ship leaves.
4. **What carries a vehicle holds it.** Half a second after it stands, the locks of the deck take it; the
   same for the floor of the riding room and the plate of the lift. It keeps its place on that floor
   through flight, the ride of the room, the pallets and the store of ships. The first push on the
   pedal lets it go, if the ramp is down.
5. **The vehicle is a load.** Its mass counts for the ship, its body takes the cells of the hold: no crate
   goes under it, and it does not drive over crates. In the middle it leaves the front pair of cells free.
6. **The plate is a machine.** 11 × 6 m; rails rise, it sinks 3.2 m, two leaves shut over it, under them the
   store puts the rover on it. About 16 s. It waits for a person on it and takes no vehicle on top of a crate.
7. **An own ship turns on its way down, not on its way up.** So in the deep its stern and its ramp look into
   the hall. The disc of А1 turns it either way, the time is the same.
8. **The hall minds the vehicle:** a pallet stops for it, the room does not shut on it, the crane does not
   lower a load onto it.

## Decided by the agent

- **The pilot owns one rover «Сурок» from the start,** as he owns three ships. It waits under the hall.
- **A second button «ГРУЗ» inside the bay,** for who has driven in.
- **The ramp is for people too.** Crates still go in by the beam; now one can also walk in after them.
- **No lights and no dust on the clean floor;** a tyre that slips smokes.

## What was weighed

| Option | Why not |
| --- | --- |
| A sign «vehicle stored» and a rover that appears on the pad | nothing appears without a source (WORLD-1); Alex asked to see the machines |
| The door as it was, a smaller vehicle | one more vehicle for one door; the rover is what one knows from the moon |
| The leaf falls down and is the ramp, as in many ships of Star Citizen | the leaf is 2.2 m, the way down needs 3.4 m |
| Real friction in flight instead of locks | a load that slides in a turn is a game of its own; the cells of the crates have locks too |
| Turning the ship on a disc in the deep hall | the pallet does not turn between the posts of the room |

## Consequences

- One can take the rover from the city to the moon and drive off the ramp there.
- Who loaded crates from the ground right behind the ship now stands on the ramp or beside it.
- A vehicle left outside is brought home by the port's crew, ordered at the kiosk: 3 minutes, 60 credits to the
  account of the repair, 140 for a wreck, which comes back on its wheels with half its hull.
- Vehicles still have no way out of the own hangar on their own wheels.
- Next, in Alex's order: a cart to push, then benches that the player sets up.
