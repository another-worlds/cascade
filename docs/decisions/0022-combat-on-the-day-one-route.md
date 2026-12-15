# 0022. Combat and recovery on the Day One route

Status: proposed, 2026-12-14. Extends [0021](0021-day-one-seamless-route.md).

**Superseded** on 2026-12-15 by [ADR 0028](0028-roll-back-the-codex-chain.md): the code it describes was rolled back. The text below is kept as a record; the tag `archive/codex-2026-12-14` holds the code.

## Context

The workshop, suit, freight and ship must all still matter when combat
joins Day One. The greybox needs a fight on foot, one in space and a
physical return path for the recovered modules.

## Decision

Put the sentry, interceptor, suit and player ship in the workshop inventory.
Expose pulse energy, range and frame tolerance in the existing Passport
ratings. A weapon uses the pulse reading of its installed emitter and spends
energy from the frame's battery. A hit incurs strain on the target frame.
Loot is the contents of the frame's container and the same rotor that was
fitted to the interceptor. A disabled enemy unlocks access to its equipment.

The suit uses the observed first-person pose. The flight continues on
the assisted corridor from 0021. On the return leg the ambush holds the ship
at a waypoint while the fight is resolved. The pilot can then dispatch a
visible tool that returns the rotor to a reserved cradle. Recovery records
the transfer after the travel time. A defeated pilot loses consciousness
while the world ticks. The recovery fact increments body generation and the next
body wakes at the same position under EX-4.
The greybox does not define a persistent regeneration policy.

## Alternatives and limits

Free flight and simulated ballistics would require vehicle collision,
projectiles and intercept control. The greybox uses immediate energy pulses
and a stationary engagement in each arena to test the integration first.
Enemy targeting uses distance and a firing interval. This is a single-player
exercise, with no cover simulation or network authority.

## Verification and basis

The property test preserves mass and energy through sales, pulses, looting,
drone recovery and refit. The route bot uses the same input and WASM
bindings as the scene, tests a missed shot and completes both loops without
changing the page.

- [BODY](../rules/body.md), [WORLD](../rules/world.md) and
  [EX-4](../rules/README.md#exceptions)
- [ADR 0001](0001-the-world-lives-in-its-own-core.md),
  [ADR 0003](0003-whole-numbers-and-64-bit-positions.md),
  [ADR 0004](0004-facts-seeds-and-saved-detail.md)
- [ADR 0017](0017-workshop-inventory.md), [ADR 0021](0021-day-one-seamless-route.md)
