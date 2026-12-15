# 0021. Workshop, launch and station in Day One

Status: proposed, 2026-12-14. Replaces the 0018 proposal in
[PR #4](https://github.com/another-worlds/cascade/pull/4).

**Superseded** on 2026-12-15 by [ADR 0028](0028-roll-back-the-codex-chain.md): the code it describes was rolled back. The text below is kept as a record; the tag `archive/codex-2026-12-14` holds the code.

## Context

The workshop and orbital dock must be accessible from the hab in the same
world. A journal shared between pages preserves inventory but skips the
physical route. Stage A needs a walkable dock and a repeatable round trip.

## Decision

Keep the hab, transport and hangar coordinates. A full-radius spherical
planet shares their frame. The city remains a small tangent-plane patch
at the surface, an explicit greybox approximation. Draw relative to the eye
and restore the world matrices before interactions.

Keep the fixed inventory from [0017](0017-workshop-inventory.md). The WASM
adapter exposes device-specific actions through DayOne. The player must be
within reach of a fixture or item, and handling passes through one hands
slot. The freight lift follows a timed path to the hold. The journal records
purchases, transfers, departure and arrival. Scene collision supplies the
observed walking pose; the Rust voyage supplies the cockpit and ship pose.

The pilot can start an assisted corridor between two actual berths.
Acceleration depends on the installed module and ship mass. The orbital leg
uses fictional boosted acceleration and the existing battery pulse as a
simplification; the flight is not an orbital mechanics model. The ship comes
to rest at each change of direction. The station interior is built by
distance while the ship is in transit. Final approach can wait for the dock
at its preceding waypoint. Walking off the ramp uses the same input and
collision loop as walking from the hab.

## Alternatives and limits

Free steerable flight would need collision and recoverable approach controls
at planetary scale. The assisted corridor lets this prototype test physical
continuity and refits first. The in-world kitchen and initial power repair
stay on the original Day One scripting. The new workshop operations use
Rust's inventory journal. The corridor and freight motion are session state,
and the branch does not define a persistent checkpoint format for them.

## Verification and basis

The Rust tests exercise exact mass, reach, the guarded departure and delayed
approach. The scene route test runs the page's normal movement and interaction
code with the Rust WASM build.

- [ADR 0001](0001-the-world-lives-in-its-own-core.md),
  [ADR 0003](0003-whole-numbers-and-64-bit-positions.md),
  [ADR 0004](0004-facts-seeds-and-saved-detail.md)
- [ADR 0013](0013-the-first-day-route.md), [ADR 0014](0014-keep-the-greybox-frame-light.md)
- [The seamless path](../plans/greybox-end.md#the-seamless-path-in-the-current-greybox)
- [Floating the origin](https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/)
