# Hangar and orbital hub (Ангар и станция-город)

Status: direction accepted by Alex; working design, 2026-12-14.
Author: Codex. Alex chose the hangar as an intermediate hub with personal
and cargo access, basic tools and readable disassembly. Technical proposals:
[ADR 0024](../decisions/0024-hangar-actions-and-assembly.md) and
[ADR 0025](../decisions/0025-city-scale-location-frames.md).
Current evidence: [architecture audit](../research/2026-12-14-hangar-architecture-audit.md).
Views for discussion: [in-engine storyboard](hangar-engine-storyboard.md), by Codex.

## Hangar loop

Enter from the existing route, read the ship and bay status, access
personal equipment, choose an operation, prepare cargo and leave. On
return, recover a stowed object and unload it before leaving the bay.
Show and validate the round trip before adding more equipment or districts.

| Place | Player reads | Player changes |
| --- | --- | --- |
| Personal locker and terminal | Worn gear, local lockers, remote containers, ship location and access | Opens a local locker or requests an authorized service. Hands or a visible executor carry the physical item. |
| Basic workbench and tools | Family, service latch, exposed replaceable units, compatible socket, immediate result | Opens a housing, removes/refits a readable unit, closes it and runs a basic check. |
| Cargo pad and ramp | Capacity, heavy-item marking, carrier state and free target mount | Carries a case by hand or uses an assisted carrier on the load/unload route. |
| Cockpit | Craft readiness, freight state, direction and next berth | Requests departure and follows the present assisted corridor. |
| Station district | A specific fixture and what it can measure or hold | Chooses an advanced operation. Basic preparation remains available at the hangar. |

## Depth and recognizable assemblies

[DEPTH](../rules/depth.md) and the [original module breakdown](module-depth.md)
remain frozen drafts. Start with an obvious service seam, identifiable
removable units, a readable mount and reversible visual disassembly. An
ordinary job can finish with exchange, reassembly and a basic check. The
advanced fixture supplies a distinct capability such as measuring under
load, holding a greater load or accessing a sealed stage. Place the
requirement on the module or its instrument.

Show two recognizably different personal configurations and one heavy
mounted ship assembly. The same interaction language can cover further
fictional game families from Alex's brief. Share game parts where classes
and limits agree. A frame/profile expresses silhouette, mounting and
capacity. A ship assembly uses a rated cradle or hoist. Catalog coverage
and balance can expand after the player understands this first encounter.

## Station and planet

Preserve the ring silhouette. Give the berth a continuous arrival
corridor, one reachable service district, a view of the other districts
and a route back to the ship. Give each future district a purpose before
opening its interior. One planet connects the orbital view, descent and
landing. Use registered terrain and consistent landmarks to make the
change in scale legible.

## First slice and evidence

1. **Facade.** Reproduce a stable instance's window drift and correct the
   coordinate input. Test side and vertical travel, an origin shift and
   distance detail changes using the same facade.
2. **Hangar.** Transfer a personal item from locker to bench, open, remove,
   refit and close it; load and unload a heavier object by machine. Include
   one occupied target and one incompatible part. Follow stable item
   identities throughout.
3. **Destination.** Walk from ramp to a service fixture and back. Observe a
   landmark between districts and the same planet from orbit and the site.
4. **Review.** Keep the A/B browser route green. Add checks for each new
   state transition, geometry and input. Observe a first-time player
   recognize a part, recover from one refusal and explain why the other
   fixture or location is useful. Record both results under [PLAY](../rules/playability.md).

Open creative decisions: the first optional station service, game family
limits and planetary art direction. Numeric cost and performance targets
belong to the implementation brief and measurement plan.
