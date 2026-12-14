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
| Basic workbench and tools | Fault, replaceable unit, compatible socket and readiness | Swaps and checks a unit. Can open the failed unit for a closer look. |
| Cargo pad and ramp | Capacity, heavy-item marking, carrier state and free target mount | Carries a case by hand or uses an assisted carrier on the load/unload route. |
| Cockpit | Craft readiness, freight state, direction and next berth | Requests departure and follows the present assisted corridor. |
| Station district | A specific fixture and what it can measure or hold | Chooses an advanced operation. Basic preparation remains available at the hangar. |

## B-12 repair scope (Уточнение по ремонту)

Decision by Alex, 2026-12-15. Design and acceptance notes by Codex.
Alex uses Star Citizen as a ceiling for the complexity of the routine in B-12.

- **Routine service.** Read the module's failed indicator, swap the
  accessible unit and check that the system is ready. The workbench
  presents this as one short job. Keep the failure, replacement and result
  visible at the point of work. Opening the failed unit for inspection is optional.
- **Optional inspection.** Secure the failed unit on the same bench and
  open its service cover to see one layer of parts in place. Show the housing,
  the removable part and its seat in the same view. Keep the assembly
  recognizable after opening. Close it and resume the routine from the
  physical state the player left.
- **Visual example proposed by Codex.** In a power unit, one replaceable
  cartridge has a cracked end fitting and sits visibly out of line. Its
  matched seat and the intact replacement share an asymmetric profile and a
  short mark. The crack and misalignment carry the diagnosis in grey geometry.
  A simple diagram on the bench can repeat the layout. The visible opening
  and the part's fit should communicate the operation on their own.
- **Fixture boundary.** B-12 supports the swap, the inspection and a basic
  readiness check. A station fixture is only needed when the player chooses
  a service beyond that scope, such as a measurement under load.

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
2. **Hangar.** Transfer a personal item from locker to bench and complete a
   swap and readiness check. On a separate pass, open the failed unit and
   resume the job. Load and unload a heavier object by machine. Include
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
