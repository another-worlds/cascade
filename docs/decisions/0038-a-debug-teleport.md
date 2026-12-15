# 0038. A debug teleport for development

Date: 2026-12-15. Status: accepted, for development only; the rules do not change.

## Context

Testing one place of «Первый день» (the light mode of ADR 0037 at the
station, a bench in Б-12) means walking the whole route to it, several minutes
each time. The product asked for a teleport as a debug test for the time of
development. WORLD-2 forbids a teleport in the game, and the core enforces it:
it refuses any command whose eyes moved faster than the body can, so a page
that only moved the body would have every later act refused.

The debugging tool of PR #38 (`?step=`) starts the day again at a step of
the story: the route bot walks there, honestly. The teleport is the other
half: it moves only the body, inside the day as it is now.

## Decision

1. **Only with `?debug` on the address.** The system menu (EX-1) then lists
   ten places of the route: the hab, the outside lift, the tower hub, the
   metro at the spaceport, the repair floor, booth Б-12, the parts shop,
   hangar 12, the corridor to Hangar T-3 and station ST-400. A click moves the
   body there at once, facing the place, and returns to the game. Without
   `?debug` nothing of it is shown. The page code is `apps/greybox/debug-warp.mjs`
   and a list of places in `day1.html`.
2. **The core knows it.** The jump is sent as the act `warp`: the one command
   that passes the WORLD-2 check, only for the player and only on foot (not
   in the pilot's seat). The day counts it in `warps`; the act is in the
   journal, so the day still replays to the same world (ADR 0004).
3. **A real play shows none.** The route bot fails if the day it played has a
   warp, so the teleport cannot creep into the route. WORLD-2 and its checks
   stay as they are; this is not an exception (EX-n) of the game.

As in other engines' developer consoles (`setpos` in Source, `teleport` in
Unreal's cheat manager), it is a tool of the build, not of the game.

## Evidence

Core tests `a_debug_warp_is_the_only_jump_and_the_day_counts_it` (the same
jump as a look is refused, the mechanic may not warp, the journal replays)
and `no_debug_warp_from_the_pilot_seat`; the property test plays `warp` among
the other acts and keeps money and mass. In the page, each of the ten places
puts the body on its floor; after a warp to Б-12 the terminal takes an order
as usual; the station is built on arrival. The route bot plays the day with
`warps` = 0.

## Later

2026-12-15: the same menu lists the steps of the day (`?step=` of PR #38),
which moved off the wrist device: Alex wants debugging off the body. A step
starts the day again and the route bot walks it there, with no teleport.
