# 0067. The wristband is one device, and its map is one map from the system to the room (Браслет — одно устройство, а карта одна, от системы до комнаты)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it. It carries ADR 0034 (the
interface lives on devices) and ADR 0039 (the map at every scale) over to the MVP.

The code is `apps/mvp/src/wrist/`, its contract is the section "The wristband" of
[GAMEPLAY.md](../../apps/mvp/GAMEPLAY.md).

## Context

The district brought a supply network, law, stories, work, vehicles and things. Each
has its own answer in the core, and the player needs all of them on the road, where
there is no terminal. The old wristband had five pages for the freight work (task,
account, map, cargo, ship). The research
([ПВ-049](../research/2026-12-23-gameplay-layer.md), finding 3) names what players
blame in the devices we follow: text that cannot be read, labels on top of each
other, no level between the system and the place, a refusal without a reason.

## Decision

1. **One band, one glass, eight pages:** Home, Tasks, Map, Network, Things,
   Vehicles, Standing, Messages. The arm rises, the glass hangs over the forearm, the
   body keeps walking and the world goes on (BODY-3, WORLD-3). With both hands busy
   (cuffs, hands up) the glass hangs without the arm.
2. **The page reads one plain model of the core's answers** (`state.mjs`) and sends
   acts with `wrist: true`. The core decides what may be done from afar: taking a
   job, giving it up, paying a fine. Things are handed over only within reach
   (BODY-2).
3. **What must be counted is counted in the core.** The advice "the best run for my
   purse" is `net.runs`: the core buys and sells the crates one by one, with the price
   moving under each of them, as the desks do. A count by the first price promises too
   much.
4. **One map, three scales, one camera.** The wheel goes from the system to the
   district and to the plan of the place without a break. From afar the district is a
   leaning model: the ground is a mesh under the canvas, drawn with the very camera
   that places roads, marks and names, so what is under the cursor is what is pressed.
   Heights are drawn 5.2 times larger, or the moon looks flat. The system is a scheme
   and not to scale; real distances are in the list and on the cards.
5. **The route is advice of the device,** found along the core's roads
   (`map/route.mjs`): the quicker way, and a calmer one beside it when the quick one is
   dangerous. The dashboards and the signs along the way read the same `wrist.route`
   and `wrist.guide()`; the program that drives for the player uses the same finder.
6. **What the player does not know is not drawn:** a hidden place, a stash, the old
   workings under the prison but for the part already walked. What the core does not
   have is left out, not made up: the player's name, a history of prices.
7. **Text is measured, not judged by eye.** The canvas kit records every text and the
   field it belongs to. `tools/wrist-check.mjs` presses through all pages as a player
   does and stops at a text under 22 px on a frame of 1080 lines, at a contrast under
   4.5 (3.0 for 30 px and more) and at a text outside its field. A text that does not
   fit ends with a whole word.
8. **The glass is drawn anew only on a change:** a press, a new answer of the core that
   the page shows, or the beat of a live page (the map, five times a second).

## Consequences

- A new part of the game gets its place in the band through `state.mjs` and one page,
  and `wrist-check.mjs` must stay green.
- The terminals of the district use the same kit (`src/ui/panel.mjs`), so a change
  there is seen in both.
- The map draws what `region()` holds: a new road, node or building appears on it
  without a line of its own.
- The model of the district costs one texture and three draws, only while the map
  shows it.

## How it was checked

`wrist-check.mjs` reads 114 pages: 25 in each of four states of the world (a plain day,
wanted, prison, reported), two in each of six places and two at other angles of view.
Of some 7,650 texts the smallest is 22 px high and none leaves its field. In a headless
browser at 05:38 the only contrast under the limit was 4.1, on a switched-off button; its
colour was changed after that. The bots `route.mjs` and `route-work.mjs` press Tab and
use the map as before.
