# The end of the greybox: stages А and Б (Конец грейбокса)

Status: **active plan**, 2026-12-14. Proposed by Claude; Alex handed both
stages to Codex the same day (briefs
[../tasks/2026-12-14-codex-stage-a.md](../tasks/2026-12-14-codex-stage-a.md)
and [../tasks/2026-12-14-codex-stage-b.md](../tasks/2026-12-14-codex-stage-b.md)).
The greybox is for seeing and feeling the connected systems, not the
product. The frame budget numbers wait for Alex. Linked from checkpoint 2.4 in
[../checkpoints.md](../checkpoints.md). Rules it serves: BODY and WORLD
([../rules/](../rules/README.md)). Source: Claude's analysis of Codex's
overnight pull requests, 2026-12-14, in the project chat.

## Implementation tracking

Codex review note, 2026-12-14. Follow [stage A PR #6](https://github.com/another-worlds/cascade/pull/6)
and [stage B PR #7](https://github.com/another-worlds/cascade/pull/7) for
prototype implementation and their evidence. Follow the
[learning and visual design proposal](../design/first-day-learning.md)
for the subsequent usability work. The starting conditions below record
the point at which the A/B plan was written.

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
5. **The core of PR #3 goes onto the workbench in booth Б-12;** things are
   taken by hands and tools (BODY-2).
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
