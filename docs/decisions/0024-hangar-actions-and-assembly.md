# 0024. Hangar actions, ownership and assembly (Действия, хранение и сборка)

Status: proposed, 2026-12-14. Author: Codex. Applies Alex's accepted design
direction in [the hangar brief](../design/hangar-and-orbital-hub.md).
Extends the bounded prototype in [0017](0017-workshop-inventory.md) and
[0021](0021-day-one-seamless-route.md); see the
[baseline audit](../research/2026-12-14-hangar-architecture-audit.md).

## Context

The prototype has one predefined identity per item and implicit hands,
reach and lift handling. It accepts a specific emitter on the personal
frame and fixes several ship nodes in place. Personal access, physical
freight and workshop service need distinct ports of interaction with the
same objects.

## Decision

1. **One writer and stable item identity.** Extend the existing Rust
   workshop for the slice. Keep a single authoritative parent/slot or
   physical root per item. Model the item identity separately from its
   design and slot class as soon as the slice needs two copies of one
   design. A locked bench mount, cradle or carrier can hold the same object.
   Views read projections of the same inventory and submit commands. The
   legacy first-day power sequence stays an explicit integration dependency
   until its owning rule is migrated. The real World and Workshop contracts
   stay distinct until a dedicated integration decision. Passport and
   schema changes follow ADR 0005 only when the shared contract is extended.
2. **Authority and capability are explicit.** The terminal can show
   authorized views and submit service requests. Validate an actor, item,
   source, target, reach and actual executor for a physical move. Validate
   operating access to a ship separately from the right to view it. The
   single-player slice can use the one existing actor. Its browser pose
   and ray hit are local inputs, and multiplayer authority needs a separate
   implementation and acceptance check.
3. **In-progress transfers are part of world state.** Reserve source/target
   capacity and the required fixture before starting a long move. An item
   moves with one executor and has one placement at every step. Reserve
   without counting the item twice in mass or volume. Record start,
   completion and cancellation for a recoverable operation. For a blocked
   destination or interruption, define the valid remaining placement,
   release the appropriate reservations and give a reason the player can
   act on. Repeated input cannot place or credit the item twice. Costs and
   conserved stocks use the base units of ADR 0003. A request for this
   service is separate from the fact of its completion.
4. **Composition through slots and fixture capabilities.** A frame or
   module publishes stable slot identities, compatibility profiles and
   clearance/load limits. Installed units stay individually addressable.
   Derive measured behavior from the installed configuration and existing
   core ratings. A basic bench supports opening, removing/refitting,
   closing and checking an ordinary unit. Advanced fixtures add explicit
   capabilities such as calibration, under-load testing or support for a
   heavy mounted unit. The same proof covers a personal item and one ship
   assembly; their equipment and mounts can differ. The design surfaces
   those distinctions at the point of handling.

## Alternatives and trade-offs

A catalogue branch per weapon or device would make the first example
cheap, then multiply handling and verification paths. A general World
inventory migration would establish one long-term API early, but would
tie the first playtest to settlement ownership, identity and persistence.
The bounded workshop with explicit slots and transfers proves the loop
first. Its eventual integration and scale remain separate work.

## Acceptance

- Read the same item through personal and cargo views. Try an unauthorized
  view/control, a remote move and a duplicate request. Test that a rejected
  request leaves the state and journal unchanged.
- Validate fit, incompatible and occupied slots, container cycles and
  mass/volume through enclosing containers. Test that two items of the same
  design keep distinct identities through fitting and removal.
- Load and unload the same heavy item. Interrupt a job in transit and
  recover it from the agreed state. Verify identity and integer stock
  conservation across reservation, transfer, cancellation and replay.
- Run a basic assembly, verify that a changed valid configuration changes
  a rating, and refuse an advanced operation at a basic fixture with a
  useful reason. Verify that the basic route remains available. Observe
  one first-time player guessing the affordance before opening it.

## Basis

[ADR 0001](0001-the-world-lives-in-its-own-core.md),
[ADR 0003](0003-whole-numbers-and-64-bit-positions.md),
[ADR 0004](0004-facts-seeds-and-saved-detail.md),
[ADR 0005](0005-the-passport-is-the-contract.md),
[BODY](../rules/body.md), [WORLD](../rules/world.md), and the
frozen [DEPTH draft](../rules/depth.md).
[Event sourcing](https://www.martinfowler.com/eaaDev/EventSourcing.html).
