# 0109. A driver put out of his cab (Водителя выгоняют из кабины)

Date: 2026-12-25. Status: built by Claude. Alex, 25 December: «я бы хотел возможность вытащить NPC из кабины, выгнав его».
How strict the world is with that is the agent's proposal; he has not played it.

The core: `crates/cascade-core/src/mvp/region/oust.rs`. The page: `region/vehicles.mjs` (the door), `region/calls.mjs` (the man).
The robot: `tools/route-truck.mjs` (`oust`, `armed`).

## Decision

1. **By the hands, at the door** (BODY-2): E held at the driver's door of a vehicle that stands. A short press does nothing. The visor
   says before what it will count as.
2. **Two ways.** With bare hands one pulls him out: an assault. With a weapon in the hands he obeys at once: a threat. Taking the
   wheel after that is the theft it was already.
3. **He is a person and a witness** ([ADR 0063](0063-law-prison-and-the-way-out.md)): he steps off the road, says what he thinks, reports it;
   he can be paid to keep quiet, or frightened. Hurting him is what it is with everybody ([ADR 0095](0095-nobody-is-immortal.md)).
4. **Who has a weapon does not get out:** soldiers, patrols, raiders, the drivers of a guarded column. Nor does the repairman, who locks himself in.
5. **The vehicle stays with its load.** Its crates are things now and still belong to the network. The network misses the truck; it
   gets it back when nobody has looked at it for some minutes and nothing lies on it.

## What was weighed

| Option | Why not |
| --- | --- |
| Free of any consequence | then every truck is a free one, and the law means nothing |
| Impossible without a weapon | his words were about pulling out, not about shooting |
| He fights back | the drivers have no weapons, and a fist fight is a system of its own |

## Consequences

- Not done: no motion of the hands or of the man at the door, he is beside it when it opens; he does not walk home.
