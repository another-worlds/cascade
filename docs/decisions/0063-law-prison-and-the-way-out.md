# 0063. Law and prison: a deed counts when somebody saw it, and nobody is teleported (Закон и тюрьма: считается то, что увидели, и никого не переносят)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The code is `region/law.rs`, `law/patrol.rs`, `region/prison.rs`,
`prison/guards.rs`, `prison/chase.rs` under `crates/cascade-core/src/mvp/`, the
numbers are in `data/mvp-law.json` and `data/mvp-prison.json`.

## Context

The story «Тишина» needs a crime, an arrest, a sentence and an escape
([the plan](../plans/gameplay/README.md)). In many games the crime is known to all
at once and the arrest is a black screen. Our rules allow no teleport (WORLD-2),
only death ends in another bed (EX-4). The review
[ПВ-049](../research/2026-12-23-gameplay-layer.md) compares how others do it.

## Decision

1. **A deed goes through five steps, and the player can stop it at each.**
   - *Seen.* People, guards, drivers and cameras look 35 m in light and 12 m in the
     dark, in front of them only, and through no wall.
   - *Reported.* A passer-by needs 12 s, a camera 4 s, a guard 2 s. Money, a threat
     or getting out of sight before the face is known stops it. Without a radio
     link the report goes nowhere: the relay reaches 4.2 km.
   - *Recorded.* A record has a fine. Not paid in 15 minutes, it doubles once.
   - *Wanted.* Level 1: pay. Level 2: arrest. Level 3: they fire at sight. Three
     small records make level 2.
   - *Arrested.* Two armoured cars come by road and order the player to stop. He
     can give himself up, which takes a quarter off the sentence, or run. Who runs is
     fired at from a car within 75 m that has him in clear sight: first
     over the head, then at the wheels or the legs, a shot every 1.8 s. The two fire in
     turn, and who is far behind leaves it to the other.
2. **A good name is kept apart from the record.** Each of six organisations has its
   own opinion, from −1000 to 1000. It moves prices in the shops, the market and
   the garage. To pay a fine closes the record and not the opinion. Who served the
   sentence gets half of the lost name back.
3. **The way to the cell is made, not cut.** Cuffs, the walk to the car's rear door,
   the ride along the roads, the gate, a guard who leads on foot to the cell.
4. **A sentence is time, and work shortens it.** 8 minutes for level 2, 15 for level
   3, 20 at most. It runs only where a convict may be. Ore and a mended air machine
   are paid in seconds.
5. **The way out is made by hand:** a grate on three screws while the pump is loud,
   an old tunnel without air, a guard's card, the yard, a rover, a chase that can
   be shaken off. The escape is one record more, and only the register at the stash
   of the raiders forgets it.
6. **Only death moves the player** (EX-4). Who is killed by the patrol, or soon after
   its shot, wakes in the prison. A prisoner wakes in the bed of his cell, everybody
   else at the inn.

Added the same day, after the first night's build had shown two holes: a capture
inside left the mark on a door that was shut, and nothing gave a bad name back.

7. **The next step is worked out from what is true now** (`prison/next.rs`): the
   phase, the room, the grate, the old lock, the card. The story's line, its mark and
   the wristband read the same answer, so none of them can point at a shut door.
8. **A capture is one function, wherever it happens.** The grate stands again, on
   four screws instead of three; the staff's card and the register's key go back to
   where they lay; three minutes more, once. What was learnt stays. The old lock
   fills with air again behind who has left it: its inner door holds against an
   empty chamber, and a second way out would end there. From then on a guard looks
   into the showers for five seconds as the pump falls silent. A death on the way
   out counts as a capture.
9. **Inside, people help for a price** (`prison/day.rs`): a meal every five minutes, a
   count that takes twenty seconds off, a guard who looks away for a pack of food, a
   wrench from under the counter for a minute and a half. Who stays away from all of
   it loses nothing.
10. **A long ride counts as served**: what is over two minutes of it, as long as four
    minutes are left at the gate. From «Кордон» it is 10.8 km and six minutes.
11. **A fine can be worked off** (`law/amends.rs`) at any paid job that already exists
    with the organisation that was wronged. The wage goes to it and counts twice
    against the fine. The record waits for twenty minutes without work, and the patrol
    with it. Work closes the record and brings the lost name back whole, money brings a
    third, the sentence a half. With a bad name and no fine the same work is unpaid and
    brings three times the trust. Who is looked for (level 2) signs in person; a murder
    is not worked off.
12. **A bad name shuts what it says it shuts.** From −300 down the shops, the boards and
    the garage of that organisation refuse, except work of point 11, and each refusal
    names the way back in one line. The others serve him as before: only the organisation
    that was wronged refuses (Alex, 2026-12-24: «это верно»).

## Consequences

- A deed that nobody saw costs nothing. That is wanted.
- **Vehicles appear and vanish where nobody sees them.** The two cars of the patrol
  are put on the road out of sight, about 1.1 km away, and taken out of the world
  on their way home. The same is true for a rover of the prison's guard, the free
  rover at the prison and new trucks of the network (ADR 0060). WORLD-2 speaks of every
  thing, and none of the exceptions covers this. Alex decides: an exception with a
  number, or garages from which they really drive out.
- The ride takes about 130 s. For that the car goes 30 to 40 m/s, and the same car
  in the player's hands makes 24.
- No money appears by point 11: a wage is paid from the organisation's account and goes
  back to it, and the sum of all accounts stays 0.
- **Two things differ from the vision that Alex accepted on 22 December**
  (`docs/vision.md` in `main`, this branch still has the older page). A rank «не
  запрещает корабль, груз или инструмент»: here a name below −50 gets no car on
  loan, and from −300 down the market and the haul board refuse. «Новое тело стоит
  денег и времени, вещи остаются там, где ты погиб»: here a death costs nothing and
  leaves nothing behind, and the ship stands on its pad again (`mvp/fight.rs`).
  Alex decided on 24 December: the name stays as it is here (point 12), and death goes the
  way of the vision; that change comes after the repair.
- A shot that hits a soldier of the garrison is a `wound` (level 2), one that
  kills him is a `murder` (level 3). A shot among the people of a town is `gunfire`
  (level 1). Who of them is hit sits on their heels for a minute and a half, and that
  is a `wound` too: nobody of a town can be killed. A stray bolt in a fight is no
  crime. (Decided by the agent.)

## How it was checked

- 20 tests in `law/tests.rs`, among them
  `a_wall_the_dark_and_the_back_hide_a_deed`,
  `a_report_is_stopped_by_money_a_threat_or_out_of_sight`,
  `a_car_theft_calls_the_patrol_and_ends_at_the_prisons_gate`,
  `who_dies_on_the_run_wakes_a_prisoner`; 14 in `prison/tests.rs`, among them
  `a_guard_leads_from_the_gate_to_the_cell`, `the_way_out_goes_hand_by_hand`,
  `the_dark_ends_the_chase`, `lights_are_seen_from_afar_and_the_leash_ends_it`,
  `out_of_the_walls_a_chase_and_the_register_comes_clean`. An earlier test of the
  chase drove the player through a hill, where lights do not matter; the two on
  the real ground stand in its place.
- For points 7 to 12: `prison/tests/caught.rs`, `prison/tests/day.rs`,
  the tests of `law/amends.rs`; `tools/route-caught.mjs` is caught at eight places and asks
  each time whether the next step can be reached, `tools/route-amends.mjs` works a fine
  off by hand.
- Bots (ADR 0065). `story-prison.mjs --from=story` plays the whole story in one
  world, from its card on the start screen: the theft, the patrol, 3.4 km by road,
  the intake, the cell. Then `--way=serve` goes through work and the open gate to
  the rover that drives home (06:23, no check failed), `--way=escape` through the
  old tunnel, the yard, the chase and the stash to a clean register (06:12).
