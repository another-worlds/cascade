# 0062. Ground vehicles: a body on springs that its wheels pull to the ground (Наземные машины: корпус на пружинах, колёса прижимают его к грунту)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The code is `crates/cascade-core/src/mvp/region/vehicle.rs`, the numbers of each
kind are in `data/mvp-region.json` (`vehicles`).

## Context

The player drives a rover, a truck with water, an armoured car and a buggy. A
dozen trucks, the patrols and the raiders drive at the same time. On the moon a
car weighs a sixth of what it weighs on Earth: by the count in
[ПВ-049](../research/2026-12-23-gameplay-layer.md) it needs 111 m to stop from
18 m/s, and more friction does not help, it tips the car over in the first bend.

## Decision

1. **A vehicle that a person steers is a rigid body on springs.** There is a
   spring, a damper and a tyre at every wheel, four of them, six on the truck. A
   tyre holds up to its grip and then slides. The step is 1/120 s.
2. **The wheels pull the body to the ground** with 5.6 m/s² besides the moon's
   1.62, and only while they touch it. In a jump the car floats as everything does
   here. In the story of the world this is a magnetic clamp in the hubs. That is
   a proposal, Alex has not seen it.
3. **The steering lock shrinks with speed**, so that a full turn of the wheel at
   speed cannot throw the car over. The tyres push near the height of the mass: the
   body leans and does not trip. In the air and on a steep side a gyroscope rights
   it. A car that still lies on its side is put upright by hand.
4. **A vehicle that drives itself has no springs.** Its front axle runs along the
   line of the lane and the rear one follows it. Its speed comes from the bends,
   from what is ahead and from its order. It stops for vehicles and people and
   goes round what does not move after 9 s. When the player takes the wheel, the
   springs take over.
5. **Work is done where somebody is.** A vehicle that stands without a driver
   sleeps after 1.2 s. Farther than 450 m from the person the steps are longer.
6. **Damage has a cause:** a blow, a hard landing, a shot. It takes the hull and
   the part that was struck, and a hurt motor, wheel or battery is felt in the
   ride. Nothing wears by time (ADR 0049).
7. **The page sends eight numbers and draws.** The keys and the bots' driver
   (`apps/mvp/src/region/cars/driver.mjs`) give the same eight numbers.

| Kind | Mass, kg | Road, m/s | Off the road, m/s | Wheels |
| --- | --- | --- | --- | --- |
| Rover | 1,400 | 28 | 17 | 4 |
| Truck | 7,600 | 20 | 11 | 6 |
| Armoured car | 6,200 | 24 | 15 | 4 |
| Buggy | 1,300 | 27 | 20 | 4 |

## Consequences

- A slab holds better than dust: off the road the grip is 0.86 of the road's. So a
  road is worth building and worth keeping.
- A vehicle that drives itself cannot be pushed or tipped over. Who rams a truck of
  the network only hurts his own car.
- A road's bend and slope are made for these numbers (ADR 0061). A faster vehicle
  needs wider bends.
- The player drives in the core of his own page. How two players push each other's
  cars over a network is not decided here.

## How it was checked

- Tests in `region/vehicle.rs`: `a_rover_rests_drives_brakes_and_turns_on_the_main_road`
  (it rests on four wheels, makes 17 to 30 m/s after 6 s, stops, turns the right
  way, takes no damage from driving),
  `a_truck_follows_the_road_by_itself_and_stops_at_the_end` (never more than 5 m
  aside), `a_wall_stops_a_rover_and_the_blow_is_damage`. They passed in the run of
  05:42 (ADR 0059).
- Bots on the page (ADR 0065): the water truck from the garage to «Ледник» and back
  to the settlement, driven by the same eight numbers that the keys give (04:57);
  a rover from the camp to «Горн» and on to «Север» (05:43); the convoy of two
  trucks that drive themselves, with an ambush on the way (05:06).
- How the ride feels in the hands, nobody has written down yet.
