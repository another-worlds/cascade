# The end of the greybox: stages А and Б (Конец грейбокса)

Status: **closed**, 2026-12-22; replaced as the active plan by the
[MVP, version 3](mvp-minimum.md) (Alex's answer to the documents review). Stage
А is done, Alex closed it on 2026-12-15. Stage Б (the whole plan with combat)
was not started: its systems now come through the MVP. «Первый день», the scene
this plan built, is being torn down (Alex, 21 December). The full plan with the
steps А0–А10 that ADRs 0029 to 0034 name, the result and the exit criteria:
[in the history](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/plans/greybox-end.md).

What stays useful for the MVP is below. Rules it serves: BODY and WORLD
([../rules/](../rules/README.md)).

## The seamless path in the current greybox

1. **One page, one world.** A new place is built into the one world of the game;
   a separate page is only a test bench (WORLD-4).
2. **A planet as a sphere.** Orbit, the jump and landing need a spherical planet with the city
   on its surface.
3. **Places stream in and out by distance,** as in Star Citizen's Object
   Container Streaming. A quantum jump is acceleration, and while it runs the
   destination loads (WORLD-1, WORLD-2).
4. **Precision:** positions are 64-bit (ADR 0003) and drawn relative to the
   camera, the "floating origin" used by planet-scale games.
5. **A CI bot walks the route** from the hab to every place without changing
   the page (WORLD-4 reachability test).

## What stage А proved, and what it did not

- **Proved:** the whole loop runs in one world, by input, with the world in the
  core: from the hab through the workshop to a station 405 km up and back, about
  9 minutes for the bot, no loading screen. The core keeps every credit and gram.
  CI fails on a camera outside the eyes, a jump, a curtain over the view, another
  page or a remote action; each check has a negative test
  ([ADR 0029](../decisions/0029-the-route-bot.md),
  [ADR 0030](../decisions/0030-the-day-lives-in-the-core.md)).
- **Not proved:** no first-time player has walked the route; the frame budget
  (8 ms, 600 draw calls, 800 shadow draws, 1.5 M triangles, confirmed by Alex)
  was not measured on his computer and phone; flight was assisted, and the city
  was a flat patch. The MVP has to answer all of these again.

## Not yet in the game from the tactile slice

What the slice proved is in [../design/tactile-slice.md](../design/tactile-slice.md);
wave 1 (sound from a place, weight in the hand, the reticle) went into the old
scene. The other two waves are a source for the MVP, not a task list:

- **The bench and the ship:** repair on a bench (probe, three faults, torque and
  thread), the cart and its docking, a crane with a screen, seating a module with
  a ghost and guides, units on a rack of standard pitch, one colour of touch.
- **The city and the range:** a walkable plaza with bridges and three layers of
  traffic; weapons in three levels of depth and a range in a hangar.

## Sources

- https://starcitizen.tools/Object_Container_Streaming
- https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable
- https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/
