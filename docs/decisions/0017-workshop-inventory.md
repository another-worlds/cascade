# 0017. A fixed inventory with replayable transfers

Status: proposed for the tutorial sandbox, 2026-12-13.

**Superseded** on 2026-12-15 by [ADR 0028](0028-roll-back-the-codex-chain.md): the code it describes was rolled back. The text below is kept as a record; the tag `archive/codex-2026-12-14` holds the code.

## Context

The static slots of a generated farm do not describe loose parts that can
move between owners. Changing the farm's Kind schema just to add one bench
would also change the contract for the existing demos.

## Decision

Use a separate bounded aggregate in cascade-core. One stable ID per item,
one parent or root per ID. Roots include market, depot, bench, delivered
freight and salvage. A sale changes location and credits, never copies stock.
An occupied bay refuses replacement until explicitly emptied. Validate
ancestry before traversing contents, then validate every enclosing load.
A rigid case consumes its exterior volume and the mass of its contents.
Module dimensions are one clearance plus volume, not a packing algorithm.

Each accepted typed action is a workshop fact. A failed action restores the
pre-action state and writes nothing. A fresh session replays only facts
against the versioned scenario seed. The browser receives aggregate Passport
stocks, not mutable references. Internally each item stores its own stock.
Never sum the displayed parents and their children. This is an isolated demo,
not a second writer for World. Integration with a settlement would require
ownership transfer across that boundary and durable IDs beyond the fixed set.

Thrust, draw and heat are fictional design ratings. One tick is one second.
The test rig and final approach share the same power model. Battery energy
becomes heat or leaves the vehicle as work. Cooling moves heat into the same
environment ledger. Recharging draws down a finite external reserve.
Kinematics use integer millimetres on one approach axis, with a speed limiter.
This is a docking exercise, not orbital physics. A tow restores the departure
berth without creating charge or moving items between containers.

## Basis and tests

[ADR 0001](0001-the-world-lives-in-its-own-core.md),
[ADR 0003](0003-whole-numbers-and-64-bit-positions.md),
[ADR 0004](0004-facts-seeds-and-saved-detail.md),
[ADR 0005](0005-the-passport-is-the-contract.md).
The replay pattern follows [Event Sourcing](https://martinfowler.com/eaaDev/EventSourcing.html).
See crates/cascade-core/tests/workshop.rs for independent histories,
refused actions, nested payloads and the round trip.
