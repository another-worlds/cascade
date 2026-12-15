# 0029. The route bot checks the rules on every step (Бот маршрута)

Status: accepted, 2026-12-15. Author: Claude. Stage А, step А2 of
[../plans/greybox-end.md](../plans/greybox-end.md). Takes the idea of the
frame check from the rolled-back Codex route ([0028](0028-roll-back-the-codex-chain.md));
the code is new.

## Context

The exit criteria of stage А ask for a bot in CI that walks the whole route
in one world and checks BODY-1, WORLD-1, WORLD-2 and WORLD-4 on every frame,
each check with a negative test. Before this step the greybox CI could not
fail on anything but a crash at load: `measure.mjs` ran the page without the
core, the page swallowed a core that did not load, and nothing checked the
route.

## Decision

1. **The bot plays by input.** `apps/greybox/route.mjs` presses the keys,
   turns the head to a thing and presses E or F, as a player does. It never
   moves the body or a thing itself. The page decides what is in reach.
2. **It steps the real page at its fixed 60 Hz step** (`__greybox.simulate`,
   ADR 0010), with the real core in WebAssembly, in Node through
   `measure.mjs` (`CASCADE_PKG=… ROUTE=1`). No GPU is needed, so it runs in
   CI in seconds.
3. **Every step is audited** (`audit()`):
   - BODY-1: the camera equals the eyes of the body (`__greybox.head()`; in
     the seat of a ship, the seat's eyes);
   - WORLD-2: the eyes move by at most v_max · dt, where v_max is the limit of
     the state the body starts the step in (60 m/s on foot or carried by a
     lift or the metro; 1 500 m/s seated in a flying ship). Sitting down is on
     foot, so the body cannot jump into the seat;
   - WORLD-4: the address of the page does not change; in Node, navigation
     and reload throw;
   - WORLD-1: nothing covers the view (the menu, a fade).
   A failure names the rule and the step, as `docs/rules/README.md` asks.
4. **Every check has a negative test.** `selfTest()` feeds the bad examples
   of the rules as frames (a view from outside, a jump of 40 m, another page,
   a curtain) and requires each to be refused by its own rule. Two broken
   copies of the page were also run by hand: the old outside flight view
   fails BODY-1, an instant sit-down fails WORLD-2.
5. **A core that does not load fails the run.** With `CASCADE_PKG` the core
   must load and make its `Demo`, or `measure.mjs` exits with 1.

Two fixes in «Первый день» came with it, because the bot found them: the
flight view from outside the ship (key V) broke BODY-1 and is gone, and the
body now sits down in the pilot's seat in 0.8 s instead of jumping there in
one frame (WORLD-2).

## Limits

- The eyes come from the page, not yet from the core. When the body pose
  moves into the core (step А4), `head()` reads it from there, and BODY-1
  becomes a check of the page against the core.
- The bot runs without drawing, so it does not see HTML over the view
  (BODY-3). `apps/greybox/layers.browser.mjs` opens the page in Chromium and
  counts the HTML layers over the view, except the crosshair and the menus
  of EX-1 and EX-2. It reports until the interface moves onto devices (step
  А9); then `LAYERS_STRICT=1` makes a layer fail CI. On 15 December it
  counted 10 to 14 layers in three places of the route (messages come and
  go); the strict check needs none.
- The route is the current one: hab, metro, booth Б-12 repaired by hand,
  hangar, first flight. It grows with stage А.

## Sources

- Glenn Fiedler, «Fix Your Timestep!»: a fixed step makes a simulation
  repeatable and testable, https://gafferongames.com/post/fix_your_timestep/
- Scripted gameplay tests that drive the real game by input and assert on
  its state: Robert Masella (Rare), «Automated Testing of Gameplay Features
  in Sea of Thieves», GDC 2019.
