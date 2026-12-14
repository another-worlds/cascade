# WORLD: the world (Мир)

Status: **accepted**, 2026-12-14. Index: [README.md](README.md).
Examples: [examples/world.md](examples/world.md). Industry practice behind
it: [research/2026-12-14-two-rules.md](../research/2026-12-14-two-rules.md).

**Principle. The world is one and does not stop.** Every place lies in one
world, in one coordinate system, at real scale. The body and things move
through it continuously, with no loading screens, and the world goes on
whatever the player opens.

## WORLD-1. No loading screens (Без загрузочных экранов)

**Rule.** There MUST NOT be loading screens. Loading MUST NOT block the
frame: travel time, airlocks, spin-up and calibration hide it.

**Check.** Metric: no frame hitch in a transition above the set threshold.
Test with an artificial loading delay: the transition does not break but
waits (for example, the drive calibration takes longer).

**Exceptions.** EX-1, EX-2, EX-3, EX-4.

## WORLD-2. Continuous movement: accelerate, never teleport (Непрерывное движение)

**Rule.** The character's body and every thing MUST move only continuously:
between two frames the position changes by no more than the maximum speed
times the frame time. Any acceleration is allowed (a quantum jump); a
teleport is not.

**Check.** A core test on the position delta of the body and of things:
|Δpos| ≤ v_max · Δt in every frame.

**Exceptions.** EX-1, EX-2, EX-3, EX-4.

## WORLD-3. The world does not pause (Мир не встаёт на паузу)

**Rule.** While the player is in the game the world MUST go on: an open
interface, inventory, market or map MUST NOT stop it.

**Check.** While any interface is open the world keeps ticking. The code has
no world pause for one player.

**Exceptions.** EX-2. EX-1 does not apply here: the system menu does not stop
the world either.

## WORLD-4. One world at real scale (Один мир в реальном масштабе)

**Rule.** Every scene, location and prototype MUST be a place in one shared
world, in one coordinate system (64-bit positions,
[ADR 0003](../decisions/0003-whole-numbers-and-64-bit-positions.md)) and at
real scale. There MUST NOT be separate "universes" made for one task. In the
greybox full seamlessness is not required at once, but the shared coordinate
system and real scale are required from day one.

**Check.** Every location has coordinates in the shared world. Reachability
test: from any point of a prototype you can walk or fly to any other without
changing the scene. Sizes follow the project's real metrics (a person 1.8 m,
eyes at 1.65 m, doors 0.9 × 2.1 m, and so on). A temporary simplification of
scale is allowed only with an explicit mark in the code and in the
description of the prototype.

**Exceptions.** None.
