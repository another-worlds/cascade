# 0098. The floor of a hangar is a lift, and a ship gets a gate only when a box waits for it (Пол ангара — лифт; сначала бокс, потом посадка)

Date: 2026-12-24. Status: step 1 built on Alex's word, Alex has not played it.
Steps 2 and 3 of the plan (more gates, more hulls, cargo below) wait for his word.
Since the same day the pilot's ship goes to the pilot's own hangar and not to a common
box, and terminals replace the call posts: [ADR 0099](0099-the-pilots-own-hangar-is-a-store-of-ships.md).
The numbers are the agent's guess until the stopwatch says better.

The core: `crates/cascade-core/src/mvp/hangars.rs`, `hangars/plan.rs`,
`storey.rs`, `player.rs`; the plan of the place: `data/mvp-hangars.json`. The page:
`apps/mvp/src/hangars.mjs`, `hangars/ships.mjs`, `hangars/board.mjs`. The model:
`apps/mvp/models/make_storey.py`, `storey.json`. The robot:
`apps/mvp/tools/route-hangars.mjs`. What was tried and what is still wrong:
[the journal](../plans/gameplay/hangars.md).

## Context

The city's sky showed many ships and had three places to land: А1, А2 and
«Площадка 1». Alex's idea of 24 December is the rotating hangars of Star Citizen.
His words on the plan: «Да, запускай первый шаг», for the moving floors of А1 and А2
and the storey of boxes under them, with up to five honest ships in the sky. He also
settled that the pilot may ride down in the cockpit with no loading, that the
movement inside is real and counted, that the box comes first and the landing second,
and that the speed of the gate is a guess, so it is built with a stopwatch.

The rules that shape it: BODY-1, BODY-2 and BODY-3 (own eyes, own reach, words on
devices), WORLD-1, WORLD-2 and WORLD-3 (no loading, no teleport, no pause),
ADR 0001 (the core decides, the page draws), ADR 0004 (every change is a fact).

## Decision

1. **The floor is the lift.** The middle of the hangar, 22.4 × 29 m, goes down
   40 m with the ship on it. A lid closes the shaft behind it, so the hangar has a
   floor again while the lift is below.
2. **A ship always stands on a pallet.** The pallet is flush with the floor. Below
   it rolls off the lift to a box by itself, along cells of a grid. Empty pallets
   wait in a magazine at each lift.
3. **First the box, then the landing.** A ship from outside enters the sky only
   when a box, a gate and one of the five places in the sky are taken for it. Without this
   rule a full port locks itself: the lift stands below with a ship nobody can take.
4. **A pallet takes its whole way at once,** all cells of it or none, and waits only in
   front of a lift. That is why two pallets can never block each other.
5. **What moves stops for a person.** Eyes under the floor, on the lid or on the way
   of a pallet hold the machine, and the board says so. The rails close the open
   edges.
6. **The port runs on its own clock,** ten ticks a second, and poses between two ticks
   are drawn between them. The same seed gives the same port at any frame rate.
7. **The pilot has three ways and one key.** After landing, the clamps take the ship
   and it goes down with the pilot in the seat, or without. `T` in the cockpit goes
   down at once, calls the ship up from the box, or asks for a gate from the sky. On
   foot there are stairs, a people's lift and posts that call the ship. The ship
   comes up with its nose to the gate.
8. **A refusal is an answer.** It says why, until when, where to wait and what is free
   instead. A gate that is given waits 180 s and then goes to another ship; there is
   no fine.
9. **The stopwatch is part of the port.** Every phase of a gate is measured against the
   plan. The boards show both, and `watch.cycle` of the hangars' state holds the mean, the
   longest and the 95th percentile.
10. **Freight boats of the lanes that find a free gate get a hull** and use it. The
    others land elsewhere, unseen, as before (ADR 0086). Their goods are counted once either way.

## What was weighed

| Option | Why not |
| --- | --- |
| The ship disappears when nobody looks | WORLD-2, and Alex asked for counted movement |
| A black screen or a cut on the way down | WORLD-1; the ride takes 24 s and shows the storey |
| A turntable with places around the shaft | a ring of twelve needs a 90 m hole; a grid of boxes grows by a column |
| A cart that carries the ship without a pallet | the ship needs its own drive or a grip for each hull; a pallet is one shape for all |
| Cells taken one by one | two pallets could meet head on; taking the whole way costs some seconds and cannot lock |
| Fine for a missed gate | punishes learning; the gate simply goes on |
| The rule «box first» only for the player | the port locks itself with the others' ships |

## Consequences

- Two gates give at most five ships in the sky by the limit, and four by measure. For
  the goal of 30 the plan has 20 gates.
- One place in the core knows where a ship of the port is. Steps 2 and 3 add gates and
  boxes to `mvp-hangars.json`; the state machine does not know how many there are.
- The magazine, the boxes and the ships are conserved, and a test counts them for
  hours of play.
- The city model now has a storey under the port. When the eyes are below, the world
  above is not drawn.
