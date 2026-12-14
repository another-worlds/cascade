# Hangar architecture audit (Повторная проверка ангара и маршрута)

Status: evidence review, 2026-12-14. Author: Codex. Baseline: PR #9,
commit 5db02c8, stacked on the debugger and A/B branches. Alex accepted the
hangar design direction and requested a second pass on constraints.
Technical proposals: [ADR 0024](../decisions/0024-hangar-actions-and-assembly.md)
and [ADR 0025](../decisions/0025-city-scale-location-frames.md).

## What the first review missed

| Place or boundary | Evidence in the baseline | Consequence |
| --- | --- | --- |
| Hab, transit and B-12 | The hab, outside lift, metro and repair floor already connect. The booth upstairs, lowered platform, hangar and ship deck are distinct working positions. | Preserve arrival and return. Give the locker, bench, freight attachment and controls explicit fixture locations. |
| B-12 and launch | Initial power repair keeps the module, fuse, wallet and held mesh in the older JS state. DayOne creates a Rust workshop for parts, credits, equipment and cargo. The scene asks the older power state before Rust applies its own launch conditions. | Record the existing power repair as a compatibility dependency. Keep new operations on one Rust aggregate so they have one owner. |
| Locker, hands, containers and tools | Items have a single parent/root and share one Hands location. Case, pack and hull have fixed capacity limits. A lift flag bypasses the small handling check. Ray hits come from the scene and reach from Rust, which receives the observed walking pose. | A terminal can list remote items. A move needs an actor, reach and a suitable carrier. The current Rust reach check has no line-of-sight or multiplayer authority evidence. |
| Personal and ship assemblies | Carbine admits one compatible emitter. The scene adapter positions a rotor installed in Drive but has no position branch for a part installed inside Carbine. ShipGun is excluded from relocation. | Reversible visual disassembly needs addressable service slots. Adding catalog entries alone leaves installed parts inaccessible. |
| Freight and interruption | The station schedules one parcel to a known hold. It validates a candidate move and applies it at completion. Shipment progress is session state. Wreck recovery also commits at the end. | Specify the reverse trip, blocked destination, interruption and retry before generalizing the lift. A replay of completed moves gives no evidence for restoring a job in progress. |
| Dock and ring city | Ring centre x is 3,000 m, major radius 30 km and tube radius 1.6 km. The dock anchor is at x=35,100 m in the same y/z slice. The ring reaches x=34,600 m; the inward dock floor starts at x=35,069 m. The gap along this axis is about **469 m**. This is a coordinate calculation using the declared geometry. | Build a traversable ramp-to-district route. The exterior shell gives scale; a connected district needs a service with a purpose. |
| Planet approach and surface | The nominal Ridge origin is about **0.94 m below** the mathematical sphere using the declared centre and radius. The near site is a flat platform. Globe visibility switches at scene y=12 km, and changes the camera far plane with it. | Use a common planetary datum and validate local ground clearance. The orbital shell and surface patch are two representations of one location. |
| Moving camera and windows | The city shader uses the translated model matrix for patterns and height terms. The draw pass temporarily subtracts the camera position from the scene and restores it for gameplay. | Use a stable pattern reference. Keep height-based shading independent of the render translation. Review static facade instances and moving objects separately before reusing the shader. |
| Return and recovery | DayOne uses fixed ports and authored flight legs. Tests cover reachability and conservation for the authored route. | Add evidence for returning, unloading, retrying and coming back to a reloaded sector. Keep A/B as the regression baseline. |

## Audit coverage

- Read BODY, WORLD, frozen DEPTH, proposed PLAY, the frozen module design and
  lore, the deferred backpack entry, checkpoints, A/B plan and First Day
  learning proposal. Compared relevant ADRs on authority, facts, passports,
  ratings, ballpark costs, rendering, collaboration and A/B.
- Inspected Workshop, DayOne, the WASM entry points, the separate World and
  Fact contracts, and the referenced scene functions for repair, bench,
  freight, station, planet and rendering. Read the relevant script and Rust
  test entry points. This was a targeted review of the affected boundaries.
- Calculated the station gap and planet offset from constants. The window
  diagnosis follows from the shader inputs and render translation; no
  live capture was made for this review.
- Verified the source patterns in [event sourcing](https://www.martinfowler.com/eaaDev/EventSourcing.html)
  and [floating origin](https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/).

## Gaps in this review

The full external Claude documents, current Star Citizen client and the
rest of the repository were outside this targeted read. Star Citizen is
Alex's interaction reference. There was no live GPU reproduction of the
window symptom in this pass, physical-phone instrumentation, first-time
player observation or validation of multiplayer, restart persistence, full
district geometry or future weapon and tool catalogs. The architectural
decisions contain acceptance tests for the new behavior.
