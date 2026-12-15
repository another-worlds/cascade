# The end of the greybox: stages А and Б (Конец грейбокса)

Status: **active plan**, 2026-12-14. Proposed by Claude. Alex handed both
stages to Codex the same day; on 2026-12-15 that work was rolled back
([ADR 0028](../decisions/0028-roll-back-the-codex-chain.md)) and the stages
went to Claude ([../tasks/2026-12-15-claude-takeover.md](../tasks/2026-12-15-claude-takeover.md)).
The greybox is for seeing and feeling the connected systems, not the
product. The frame budget numbers wait for Alex. Linked from checkpoint 2.4 in
[../checkpoints.md](../checkpoints.md). Rules it serves: BODY and WORLD
([../rules/](../rules/README.md)). Source: Claude's analysis of Codex's
overnight pull requests, 2026-12-14, in the project chat.

## Starting point

- «Первый день» (`apps/greybox/day1.html`) is already one scene in one
  coordinate system, from the hab to the hangar. Loading appeared only in the
  overnight Codex pages.
- Codex PR #3 (the workshop core in Rust: nested containers, slots, market,
  cargo, repair) is a sound base.
- Codex PR #4 builds three separate pages that share state through browser
  storage: the camera inspects from outside, the approach squeezes distance,
  things move by mouse. This breaks BODY-1, BODY-2, WORLD-2 and WORLD-4. Part
  of the cause was rule 3 of the overnight brief, which asked for separate
  pages; it is corrected (see
  [../tasks/2026-12-12-codex-overnight.md](../tasks/2026-12-12-codex-overnight.md)).

## The seamless path in the current greybox

1. **One page, one world.** A new place is built into the world of «Первый
   день»; a separate page is only a test bench (WORLD-4).
2. **A planet as a sphere.** At the start of the plan, the ground was flat and the station hung
   400 km up. Orbit, the jump and landing need a spherical planet with the city
   on its surface.
3. **Places stream in and out by distance,** as in Star Citizen's Object
   Container Streaming. A quantum jump is acceleration, and while it runs the
   destination loads (WORLD-1, WORLD-2). The lift and the metro already work
   this way.
4. **Precision:** positions are 64-bit (ADR 0003) and drawn relative to the
   camera, the "floating origin" used by planet-scale games.
5. **The core of Hangar T-3 ([ADR 0027](../decisions/0027-hangar-t3-service-hall.md))
   goes into booth Б-12;** things are taken by hands and tools (BODY-2). (Until
   2026-12-15 this point named the Codex core of PR #3, rolled back by
   [ADR 0028](../decisions/0028-roll-back-the-codex-chain.md).)
6. **A CI bot walks the route** from the hab to every place without changing
   the page (WORLD-4 reachability test).

## Where the greybox ends

Alex's vision of the end ("the whole overnight plan") matches the
"connected systems playable": every system present in its simplest form, each
affecting the others. Its weak spot: all 13 steps can be closed with rails and
fakes, as happened overnight, and first-person combat, ship combat and enemies
are each a project of their own. So, two stages.

### Stage А: a closed loop without combat

From waking up, through the workshop and the market, a flight to the station
and back.

#### How stage А is built (Claude, 2026-12-15)

Brief: [../tasks/2026-12-15-claude-takeover.md](../tasks/2026-12-15-claude-takeover.md).
Review of the vision behind it:
[../research/2026-12-15-vision-review.md](../research/2026-12-15-vision-review.md).
One step is one small pull request from the newest `main`, merged by Claude
when every check is green. Each technical decision gets an ADR.

| Step | What | Rules it serves | Depends on Alex |
| --- | --- | --- | --- |
| А0 | Roll back the Codex chain (PR #18, ADR 0028) | — | done |
| А1 | This plan and the vision review (PR #19) | — | done |
| А2 | Checks that can fail: `measure.mjs` fails on any page error, the core included; a route bot walks the current route by input and checks every frame, each check with a negative test; a counter of HTML layers over the view (reports first) | BODY-1, WORLD-1, WORLD-2, WORLD-4, BODY-3 | done (PR #21, #22; strict BODY-3 in А9) |
| А3 | ~~Split `day1.html` into modules~~ replaced by a rule in ADR 0030: new page code goes into modules beside the page | — | no |
| А4 | ADR and core: where the state lives. One aggregate for the greybox world: clock, body pose checked against jumps, one wallet, things with mass in places, the service hall inside it; atomic apply and a journal; a property test that money and mass are conserved | BODY-2, WORLD-2, ADR 0003, 0004 | done (this PR, ADR 0030) |
| А5 | Booth Б-12 on the core: the field swap by default, the bench layer on demand; the mechanic takes a module from stock and is paid from the wallet | BODY-2, decision 5 | done for the small ship S-12 (ADR 0030); the ship question stays open |
| А6 | A market and delivery to the ship by hands, cart or lift | BODY-2, WORLD-2 | done: the parts shop on the repair floor, a crate for ST-400 bought (not taken) and carried by hand into the cargo bay (ADR 0030); a cart or lift comes with heavier cargo |
| А7 | Flight: a spherical planet, orbit, the station built while the ship travels, the camera always in the head | BODY-1, WORLD-1, WORLD-2, WORLD-4 | done: legs to the pad on top of ST-400, 405 km up, streamed at 80 km, a hold if late (ADR 0031); the city stays a flat patch on the sphere |
| А8 | The station hub on foot; deliver, return, land | WORLD-4 | done: the crate is delivered at the cargo desk of the hub (the station pays 140), the ship flies home and lands in the hangar, the day ends there (ADR 0030, 0031) |
| А9 | Interface on devices in the world or on the body; the HTML layer counter starts failing | BODY-3 | the carrier (question 2) |
| А10 | Frame budget measured on the route; publish; a short instruction for Alex; the decision record of the stage | — | budget numbers (question 3) |

How Alex checks the result: a link to the published page and a few lines
«where to go, what to do, what must happen»; the CI bot walks the same route
and its log shows every rule check.

### Stage Б: the whole plan with combat

The full chain of the overnight brief, steps 1–13, with combat and enemies
built by the same module rules.

### Exit criteria, for each stage

- [ ] The rules BODY-1, BODY-2, WORLD-1, WORLD-2, WORLD-4 run as automatic
      checks on the route, with negative tests from the bad examples.
- [ ] A frame budget holds on Alex's computer and on a phone (numbers to set).
- [ ] A new player walks the route without hints.
- [ ] Mass is conserved through loot and cargo (a core property test).
- [ ] A recorded decision afterwards: what the stage proved and what comes
      next.

## Sources

- https://starcitizen.tools/Object_Container_Streaming
- https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable
- https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/
