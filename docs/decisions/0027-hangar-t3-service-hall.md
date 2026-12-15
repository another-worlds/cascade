# 0027. Hangar T-3: a ship serviced by hand in a real hall (Ангар Т-3)

Status: proposed, 2026-12-15. Author: Claude. Product basis: Alex's request
of 14 December, in his words: «сделай в движке амбициозное и богатое видение
разбора деталей, ангара, корабля. Хочу бескопромиссную амбицию». It runs in
parallel with Codex's hangar work (ADR 0024, 0025 on `codex/hangar-architecture`)
so the two can be compared; it does not change Codex's pages.

The ship «Кайра» was replaced by «Стриж» СТ-20 on 2026-12-15 ([ADR 0032](0032-the-players-ship.md)); the hall joined the world of «Первый день» the same day ([ADR 0033](0033-hangar-t3-in-the-world.md)).

## Context

Day One shows a repair at booth Б-12, but its order of work lives in the page
(ADR 0021, review finding: the greybox world lives in `day1.html`, outside the
core). Taking a part apart there is a short chain of presses. The research in
[2026-12-14-hangar-ship.md](../research/2026-12-14-hangar-ship.md) found the
games that make this satisfying do three things: real locks between parts
(Car Mechanic Simulator, My Summer Car), hazards that set the order of work
(Hardspace: Shipbreaker, Star Citizen), and a place in the world for every
removed part and screw (iFixit practice). It also found the traps: teleports
inside a ship, inventory lists, and steps whose order does not matter.

## Decision

1. **The hall lives in the core.** `cascade-core::service` holds Hangar T-3:
   one place per part (a slot, the bench, the stand, the shelf, the rack, the
   cart, the bin, the hand), slots that cover each other, fasteners that need
   a given tool, a live 600 V bus behind a breaker, a capacitor bank that
   bleeds with a half-life of about 40 s, a 25 kg hand limit and a cart that
   only rolls in steps of up to 1.5 m with the body behind it. Every command
   is checked against the body's position and goes into a journal that
   replays to the same state. `cascade-web::ServiceHall` exposes it to pages.
2. **The page only draws and moves the body.** `apps/greybox/hangar.html`
   builds a 56 × 40 m hall with 14 m clear height, the 28 m ship «Кайра»
   (ramp, hold, systems room, cockpit, an exposed frame on the port side), a
   workshop (bench, exploded-view stand, shadow board, shelf, rack, bin), a
   crane with a pendant, and a cart. It asks the core before every action and
   shows its answer on devices: the breaker panel, the bench terminal, the
   cockpit screen and a wrist display.
3. **Two jobs on one journal.** The field swap: open the service hatch, kill
   the bus, unclamp module №17, roll it out on the cart, roll in module №31,
   clamp, close, check from the cockpit. The bench repair: discharge, take the
   layers off one by one onto the stand, find the burnt stage with the tester,
   replace it from the shelf, close up and pass the bench test.

## Rules it relies on

BODY-1 (the camera is the head), BODY-2 (every action is a hand with a tool,
the cart is pushed, heavy parts need the cart), BODY-3 (state is shown on
devices and the wrist display; no outlines or HUD bars), WORLD-2 (the cart
rolls, nothing jumps), WORLD-3 (Esc frees the mouse, the capacitor keeps
bleeding), WORLD-4 (hall and ship at real scale), DEPTH-1 (the open layer is
only what can come off now) and PLAY-4 (evidence below).

## Evidence

- Machine: `apps/greybox/hangar-check.mjs` plays both jobs through the page
  module with the real core and body physics, without shortcuts, and checks
  that the journal replays. `apps/greybox/hangar.browser.mjs` opens the built
  page in Chromium with WebGL, starts the shift and keeps pictures of nine
  views as a CI artifact.
- Playtest: not done yet. The first newcomer session is the next gap.

## Simplifications of the greybox

- The crane moves but does not carry loads yet; the cart carries modules.
- The hall is a separate page, not yet walked into from Day One.
- Fastener heads are drawn 1.5 times their size so they read at 1 m.
- Turning a fastener is a held key, not a gesture.

## Consequences

- A service job is a core state with tests, not page code, so another engine
  can draw it (ADR 0001).
- Joining it to Day One means moving booth Б-12 onto this core; that is a
  separate decision after Alex compares this with Codex's hangar.
