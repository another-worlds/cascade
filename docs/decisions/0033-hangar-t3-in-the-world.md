# 0033. Hangar T-3 in the world of «Первый день» (Ангар Т-3 в мире)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex, 15
December, through the Claude session that holds the vision: the stage А
pictures «look like Friday's app», the workbench prototype he liked is Hangar
T-3, and it should be «основой» of the workshop part of the loop, «so the
change is visible in the game itself». Replaces the «separate page» of
[ADR 0027](0027-hangar-t3-service-hall.md), which broke WORLD-4.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

Hangar T-3 (ADR 0027) is a whole program: the hall, the ship (now «Стриж»,
[ADR 0032](0032-the-players-ship.md)), the bench with the exploded-view
stand, the shadow board, the cart, the crane, the breaker, with its own body,
keys, wrist display and core (`ServiceHall`). It stood in its own page, at a
place of the shared frame (`ANCHOR`) that nothing led to.

## Decision

1. **The hall is a guest of the world.** `hangar-scene.mjs` runs alone
   (`hangar.html`) or with `host`: then it builds into one group at
   `ANCHOR` of the host's scene, draws nothing itself, lights only its inside
   (two lamps: a point light costs every lit material of the world), and the
   host steps it. Its camera hangs in the group, so its place in the world is
   right. All its building, aiming and acting code is shared by both pages.
2. **One body, two walkers.** While the body is inside the hall, the hall's
   walker moves it and its hands act; past a door, «Первый день» takes it
   back from where it stands. Held keys go over with the body. The page
   draws with the eyes of whoever walks it (`eyes()`), and the route bot
   checks BODY-1 and WORLD-2 against those eyes on every step, across the
   door both ways.
3. **Where it stands.** The spaceport's block goes on west under and over
   the hall; a corridor of 28 m runs from a door in the west wall of hangar
   12 to a door in the east wall of the hall; an apron with a field lies
   before the hall's gate, as at hangar 12. The hall's own painted city is
   left out: through its gate the real city of the scene is seen.
4. **Two cores for one step.** The hall keeps its own core while it joins
   the world; the next step moves the ship of the loop into it and its parts
   into the world of the day (ADR 0030), so money and mass are counted once.

## The tone of the hall (2026-12-15)

The hall takes the tone of the tactile slice: a dim sky light, five spots in
pools over the bench, the service hatch, the ramp, the work order and the
gate, each with a cone of light and dust drifting in it (a gradient cone
added on top and points, as in the slice), small lamps in the ship. As a
guest the host's sky and sun dim while the body is in the hall, and come
back outside. Sources: the slice (https://claude.ai/artifact/HjsXe46VV1U9C4Rz4owe6d),
and its research on light, «Blade Runner 2049: one light in the dark»
(https://theasc.com/article/uncanny-valley-blade-runner-2049/).

## Evidence

The route bot walks from the lowered floor of Б-12 across hangar 12, through
the corridor into the hall to the work order and back out, both days, every
step audited; `hangar-check.mjs` and `hangar.browser.mjs` still play and
draw the hall alone; pictures in Chromium of «Стриж» in the hall with the city
behind the gate, and of the bench with the stand and the board.

## Limits

- The ship of the loop is still S-12 in booth Б-12; «Стриж» in the hall is
  serviced with the hall's core, apart from the wallet of the day.
- The hall's wrist display and hints are HTML over the view like the rest of
  the greybox (BODY-3, step А9).
