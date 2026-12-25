# 0104. The room rides with the ship through a ring shaft into a deep own hangar (Комната едет вместе с судном через кольцевой колодец в глубокий личный ангар)

Date: 2026-12-24. Status: built on Alex's words of the same day, Alex has not seen it. It
overrules «The room stands, the ship moves» of [ADR 0099](0099-the-pilots-own-hangar-is-a-store-of-ships.md)
and moves the store of ships of that ADR into the deep; its terminal, orders and ships stay.

The core: `crates/cascade-core/src/mvp/hangars/room.rs`, `crane.rs`, `wait.rs`; the plan:
`data/mvp-hangars.json`, `private.room`, `private.crane`. The page: `apps/mvp/src/hangars/deep.mjs`,
`crane.mjs`, `lift.mjs`. The models: `make_well.py`, `make_deep.py`, plan `deep.json`. The tests:
`tests/mvp_own_hangar.rs`, `tests/mvp_crane.rs`, parts `down`, `stairs`, `room`, `own`, `crane` of
`tools/route-hangars.mjs`, `storey-ways` and `deep-ways` of the demo set.

## Context

Alex played the first own hangar: «Комната должна ехать с кораблем. […] Платформы должны ездить
комнатой с видимым источником передвижения. Не стесняйся использовать тяжелые большие технические
устройства […] можешь сделать широкое глубокое пространство создающее впечателние огромного
кольцевого ангара с большой глубиной(дно закрывает смог).» And the hangar in the deep is a place
«для работы со своими вещами» of any size. His full words are in ADR 0099.

## Decision

1. **The stand is the floor of a room.** On top the room is one of the boxes of the storey, beside
   the pilot's hall. It takes the ship, whoever sits in it, whoever stands beside it and every crate
   and thing on its floor 140 m down and 55 m along a bridge into the deep hangar. There its walls go
   up and it is a part of the hall.
2. **One flat plan, moved.** Cells, ways and gates of the pallets stay the plan of ADR 0098. Where a
   thing really is comes from one shift: what stands on the stand goes with the room, the store lies
   in the deep. So every rule and test of the pallets still holds.
3. **The room goes where it is needed.** Up when the ship is called, when it lands and comes home, or
   when a hand asks; else it waits in the deep. An empty room that was called waits 45 s.
4. **It moves with its doors shut, and it does not turn.** So its walls are plain boxes at every
   moment, and people walk in it as on any floor.
5. **The machine is seen.** Under the storey a carriage waits with four gears of 3.2 m on racks. The
   room comes down into it, it takes hold, and the pilot sees motors, gears, racks, ropes and two
   counterweights that pass by. The gears turn by the metres that the room goes.
6. **The ring shaft is 130 m wide.** One tier of eighteen boxes is modelled once and repeated
   seventeen times, turned each time; the bottom is in smog. The shaft stands in the rock of the
   strelka, which is 490 m high there.
7. **People have their own way:** a glass lift from the hall along the wall of the shaft to a balcony
   of the deep hangar. Both lifts under the port are on the map of the wristband.
8. **The port clears the lanes for the pilot in both directions,** and the floor of a gate waits below
   for a called ship. The time on the button counts the ride of the room.
9. **The crane is a tool, not a picture.** A hand on its stand moves it; it takes the whole stack under
   its gripper, up to sixteen crates, stops before things, walls and people, and lets go only when
   the load stands on something. The crates stay crates of the world with their own places.

## Decided by the agent

- **The room is called «платформа» in the game.** «Комната» on a sign reads like a flat.
- **What moves in the shaft besides the pilot is for the eye:** one neighbour's room goes up and
  down by the clock, the other boxes stand. They are not counted by the port.
- **The deep hangar:** 146 × 58 × 30 m; five berths in the west, a field, a workshop, a freight lift
  and a low warm corner in the east. The room arrives in the middle.
- **The old store behind the hall is gone,** a passage to the lift lies in its place.

## What was weighed

| Option | Why not |
| --- | --- |
| The room turns with an arm in the middle of the ring | walls at an angle need another kind of collider; the turn can come later with the frame of the tram |
| The room comes up into А1 itself | the port's own ships use the same floor, and the hall of А1 is the place to meet people |
| Big gears on the storey level | the hall and the stairs stand there; the carriage waits below instead |
| The whole shaft modelled and lit | seventeen times the light map for the same look |
| A black screen or a faster ride | WORLD-1; the ride is what Alex asked to see |

## Consequences

- The way home is longer: 1:55 from the floor of А1 to the deep hangar, 45 s of it in the shaft.
  Up it is 2:13 as a rule, because the ride overlaps with the wait for a gate.
- Whatever has to go down whole goes by the room: a vehicle, a second hull, a big container.
- Vehicles in the city and inside a ship came with
  [ADR 0105](0105-a-vehicle-rides-in-the-ship.md); a cart to push and benches that the player sets up are next.
