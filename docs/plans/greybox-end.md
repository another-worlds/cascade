# The end of the greybox: stages А and Б (Конец грейбокса)

Status: **active plan**, 2026-12-14. Proposed by Claude. Alex handed both
stages to Codex the same day; on 2026-12-15 that work was rolled back
([ADR 0028](../decisions/0028-roll-back-the-codex-chain.md)) and the stages
went to Claude ([../tasks/2026-12-15-claude-takeover.md](../tasks/2026-12-15-claude-takeover.md)).
The greybox is for seeing and feeling the connected systems, not the
product. Alex confirmed the frame budget and closed stage А on 2026-12-15. Linked from checkpoint 2.4 in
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
| А9 | Interface on devices in the world or on the body; the HTML layer counter starts failing | BODY-3 | done: the visor, the wrist device with the star map, the ship's MFDs; 0 HTML layers, the check is strict (ADR 0034) |
| А10 | Frame budget measured on the route; publish; a short instruction for Alex; the decision record of the stage | — | budget numbers (question 3) |

How Alex checks the result: a link to the published page and a few lines
«where to go, what to do, what must happen»; the CI bot walks the same route
and its log shows every rule check.

#### Stage А: the result (Claude, 2026-12-15; closed by Alex the same day)

**What it proved.** The whole loop runs in one world, by input, with the
world in the core: wake in the hab, the lift and the metro to the
spaceport, the ship repaired in booth Б-12 (by hand, by the hired mechanic
or with the scrap of Б-15), a crate bought at the parts shop and carried
into the cargo bay, the flight to station ST-400 405 km up with no loading
screen, the crate delivered at the hub for pay, the flight home and the end
of the day in the hangar — about 9 minutes of game time for the bot. The
core keeps every credit and gram through the market, the cargo and the
repair (property test and the bot's end-of-day totals). CI fails on a
camera outside the eyes, a jump, a curtain over the view, another page, a
core that does not load, or a remote action; each check has a negative
test.

**What it did not prove.**

- BODY-3 (step А9) was done after the first showing: the interface moved
  onto the visor, the wrist device and the ship's MFDs, as in Star Citizen
  (#33, [ADR 0034](../decisions/0034-interface-on-devices.md)); Alex
  confirmed these carriers on 2026-12-15, and CI fails on any HTML over the
  view but the crosshair and the menus.
- The frame budget is measured on the route (at most 315 draw calls, 422
  shadow draws and 0.37 M triangles), not on Alex's computer and phone. Alex
  confirmed the numbers on 2026-12-15 (8 ms a frame, 600 draw calls, 800
  shadow draws, 1.5 M triangles): the route now fails over the counts. The
  CPU time in Node depends on the machine that runs CI, so it only reports.
- No first-time player has walked the route yet («A new player walks the
  route without hints» in the exit criteria).
- The flight is assisted, not free; the city is a flat patch on the planet's
  tangent plane; gravity points down everywhere (ADR 0031).
- Hangar Т-3 stands in the world of the day with «Стриж» and its bench
  (#30, #31), but the loop still repairs the old ship in booth Б-12.

**After the first showing** (the vision session's assignment, PRs #29–#38):
the ship «Стриж» of the Cutter class, Hangar Т-3 in the world, the
interface on devices with a star map and MFDs, Т-3 in the tone of the
tactile slice, the city in tiers with a giant overhead, sound in layers,
the reference library, debugging in the game and a bug report on F8.

**Closed.** Alex closed stage А on 2026-12-15: «Да, давай закрываем этап и
потом продолжим». Open at the close: no first-time player has walked the
route yet. Next, in this order: the loop moves onto «Стриж» and the bench of
Т-3 (one core for money and mass, departure through the hall's gate); a
debug screen on a key that conflicts with neither Chrome nor automation,
which removes blockers and jumps to any step; an interaction mode on F, as
in Star Citizen. Stage Б starts on Alex's word.

**How Alex checks it** (Russian, for Alex):

1. Открой https://another-worlds.github.io/cascade/greybox/ на компьютере, нажми «Начать».
2. Из квартиры: коридор → наружный лифт (пульт, E) → метро → лифт космопорта вниз → бокс Б-12.
3. Почини корабль: заказ на терминале (E) и замена своими руками, или механик (F на терминале), или лом из Б-15.
4. В коридоре у лифта — «Лавка запчастей»: купи ящик (E), отнеси по трапу в грузовой отсек (оранжевый квадрат, E).
5. Терминал бокса (E) опускает корабль в ангар; кресло пилота (F). Полёт к станции, посадка, F — встать.
6. Ящик из отсека — в хаб, «Приёмка грузов» (E): станция платит 140 кр. Назад в кресло (F), домой, F — встать: карточка конца дня.

Должно получиться: ни одного экрана загрузки, камера всё время в глазах, деньги в углу меняются только когда кто-то кому-то платит.

### After stage А: the tactile slice into the game (Claude, 2026-12-15)

Alex approved the tactile slice and handed it to this plan; what it proved is
in [../design/tactile-slice.md](../design/tactile-slice.md). It goes in by
waves, each a few small pull requests with pictures and the route bot green.
Each wave becomes issues on the project board
(https://github.com/users/MikeEgorshev/projects/3).

| Wave | What | Waits for |
| --- | --- | --- |
| 1. Feel, no overlap | Sound from a place (the giant, the metro car, then events at the hand); the hall's rare events and muffling under the hand; raw mouse movement and a reticle that shows what it can do; weight in the hand for what the body carries (the crate of the parts shop); a diamond over the goal on the visor; zoom on Z by a narrower field of view; two movements for the dangerous acts outside Т-3 | nothing |
| 2. The bench and the ship | The repair on the bench of Т-3 (probe, three faults, stand, torque and thread) and its screen НАРЯД, МОДУЛЬ, КОРАБЛЬ; the cart and its docking; the crane pendant with its screen, the swing, the slow zone at the supports, the hook and bay cameras; seating in the bay with the ghost and the guides; the five lines of the preflight check on the engineering screen of «Стриж», starting by hand at the bed; the open ship; the radio from the ship; units on a rack of standard pitch, one colour of touch. Numbers to start from: the slice's table in its design note | Alex's review of the «Стриж» loop from the other session; this wave is that loop |
| 3. The city and the range | The walkable plaza tier with its bridges and three layers of traffic; weapons in three levels and the range in a hangar, sharing the stand with the modules | Alex's word on the order |
| Always | A first-time player walks the day (#48 on the board); the frame budget on Alex's computer and on a phone (#49) | Alex |

### Stage Б: the whole plan with combat

The full chain of the overnight brief, steps 1–13, with combat and enemies
built by the same module rules.

### Exit criteria, for each stage

Stage А, at its close on 2026-12-15:

- [x] The rules BODY-1, BODY-2, WORLD-1, WORLD-2, WORLD-4 run as automatic
      checks on the route, with negative tests from the bad examples.
- [x] A frame budget holds: Alex confirmed the numbers; the route fails
      over the counts. Not yet measured on his computer and on a phone.
- [ ] A new player walks the route without hints.
- [x] Mass is conserved through loot and cargo (a core property test).
- [x] A recorded decision afterwards: what the stage proved and what comes
      next («Stage А: the result» above).

## Sources

- https://starcitizen.tools/Object_Container_Streaming
- https://www.gamedeveloper.com/production/building-simulations-part-4-the-connected-systems-playable
- https://frozenfractal.com/blog/2024/4/11/around-the-world-14-floating-the-origin/
