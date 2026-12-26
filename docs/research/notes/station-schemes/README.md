# Station schemes (числа схем «Ворот» и «Архипелага»)

Status: working note, 2026-12-24, by Claude. The numbers behind
[the schemes of the gate](../../../design/main-station/schemes.md) and
[of the archipelago](../../../design/main-station/schemes-moon.md). The demand is a
guess; the model only answers whether the places are enough for that demand.

| File | What it is |
| --- | --- |
| [stations.json](stations.json) | every input: ships and people per day, stays, sizes, and the criteria |
| [stations.mjs](stations.mjs) | the check: `node stations.mjs` prints what holds, what the grey models got wrong and what the plan breaks; exit code 1 when the plan breaks its own criteria; `json` gives the results for the drawings |
| [run.mjs](run.mjs) | the docks for small ships, event by event: `node run.mjs`, `size`, `slow` |
| [services.json](services.json), [services.mjs](services.mjs) | 30 services of the narrow form: what each takes and gives, where, when, with whom; the check closes 13 balances, the people and the trains |
| [system.json](system.json), [system.mjs](system.mjs) | the plan of 25 December, 13:10: ten belts, sixteen pieces of wall, 20 joints with barriers, 18 flows. `node system.mjs` breaks one channel of every joint in turn and says whether the queue still fits its limit |
| [flow.mjs](flow.mjs) | the live model behind it, minute by minute, with no imports |
| [shape.mjs](shape.mjs) | where houses, wells, bridges and balls stand; the page and the 3D model read the same shape |
| [traffic.mjs](traffic.mjs) | a day of ships, one by one, with ways, gates and seven rings: `node traffic.mjs` checks distances, `json` gives one moment, 18:05, `day` gives the whole day for the page |
| [pult.src.html](pult.src.html), [pult.mjs](pult.mjs) | the page of the dispatcher: `node pult.mjs` builds [pult.html](../../../design/main-station/pult.html) |
| [nets.mjs](nets.mjs), [netcheck.mjs](netcheck.mjs) | the approved volume and what follows from it: six kinds of pipes, fuelling points, five classes of machines and their roads, trains, thirty sections. `node netcheck.mjs` tears every pipe in turn, takes one arm, one row and one track away, and lists where the count and the approved volume disagree |
| [rush.mjs](rush.mjs) | the busiest and the quietest hour, found by the count, and who stands where in each |
| [nets-sheets.mjs](nets-sheets.mjs) | draws the four sheets of [nets.md](../../../design/main-station/nets.md) |
| [marks.mjs](marks.mjs), [markcheck.mjs](markcheck.mjs), [gates.json](gates.json) | 45 kinds of marks on three levels, with who reads each and what they do then; the check asks whether the part exists, whether the letters can be read and whether the addresses are those of the traffic |
| [place.mjs](place.mjs), [placecheck.mjs](placecheck.mjs), [place-sheets.mjs](place-sheets.mjs) | one place as a territory, the crossing of the port: the stretcher on its line, the path of 23 people at 07:10 and 9 at 02:10, things, 36 kinds of marks. `node placecheck.mjs DAY.json` asks whether everybody gets there in time, whether nobody stands under the ship, whether every thing has a user and every mark a reader, and whether the place agrees with the timetable; the limits were fixed before the first run. Two errors of the check itself were mended after it: the edge of the road and the hour the shuttle lands. DAY.json is `node traffic.mjs day` |
| [desk.mjs](desk.mjs) | the desk of the post at the crossing: panels, 85 keys, four live screens drawn from place.mjs and the day of ships. The sheet, the frame and the check read the same data; `node desk.mjs DAY.json OUT.json` writes it for the 3D scene |
| [clip.mjs](clip.mjs), [clipcheck.mjs](clipcheck.mjs), [clip-sheets.mjs](clip-sheets.mjs) | the place under the giant at Е11: an open trench 90 m deep with its own work on every floor, a clip that leaves a layer on each of them, the river of rafts at the bottom, the day of the giant, the path of 20 people at 07:10 and 9 at 02:10, things, 30 kinds of marks, four eyes. `node clip.mjs OUT.json` writes it for the 3D scene |
| [marks-sheets.mjs](marks-sheets.mjs), [sheet.mjs](sheet.mjs) | draws the two sheets of [marks.md](../../../design/main-station/marks.md); the pen is shared with the sheets of the pipes |
| [posts.json](posts.json), [posts.mjs](posts.mjs) | a terminal, a berth of a giant, a quarter and five people at 18:05, checked against the two files above |

The engine of `run.mjs` is the city's, from `docs/research/notes/city-hangars/run.mjs`
in the branch `claude/2026-12-24-city-hangars`. New here is the lock: a ship waits for
the roof, the air and the pumps, so one lock takes 299 seconds for a ship in and a ship
out, against 185 in the city.

## What failed on the way

- **Calling a ship from the garage took 3.6 minutes, the limit is 3.** The trip was
  shortened: ships of guests stand on the upper floors.
- **24 boxes on a dock were all taken in the peak.** Now 36: the cargo row has two floors.
- **12 berths of a terminal were a little too few with one out.** Now 14.
- **Four lifts in the tower of the port did not carry a shift with one out.** Now six.

- **Bigger gates put two small ships 124 m apart, the limit is 150.** Hangars Б3–Б5 moved from
  km 10.3 to 10.7, now it is 257 m. The limits for ships were set before the run: 150 m from
  ship to ship, 300 m to an arch, 600 m for a giant.
- **The quarter took more water and food than the balance gave.** Its numbers were corrected to
  the balance, not the other way round.

- **The keys of the cameras were 1.10 m from the shoulder, the limit is 0.78.** The two side panels of
  the desk were turned round the one who stands at it: 0.77 m. The limit was fixed before the run.
- **The stretcher blocked the whole cross road: six trains stood.** It got a lane of its own, 48 m nearer
  to the piers. By the timetable no train then meets the closed road of a pier in those two minutes; the
  three that wait in the frame came before their time, and the page says so.

## Limits made stricter after the run

The limits of the pipes, the platforms and the valves were guesses at first. The review ПВ-085
came after the first run and its norms are stricter: 2.4 m/s in a big main instead of 3, one
person to a square metre instead of two, 45 seconds for a big valve instead of 4. The limits
were moved to the norms and the plan was changed to pass them.

## A criterion changed after the run

The other criteria were fixed before it. For tankers the limit on waiting was dropped:
the formula takes random arrivals and gave 65 hours with one berth out, but three
tankers a day go by a timetable. What stays is the share of time a berth is taken, 75 %
with one out against a limit of 90 %, and a stock for 30 days.

## How sure it is

- Every second of the lock is a guess. If it works one and a half times slower, the
  docks still hold; at twice slower the gate does not: 18 minutes in the peak.
- Berths of shuttles, feeders and giants are counted by a formula (Erlang C), not by a run.
- The energy of the pumps is the least that physics allows, doubled for losses.

**Пропасть нижнего города.** `chasm.mjs` держит глубину, семь уровней, три объекта дна, мосты, лифты, сходни и трубы; тепло,
воздух и воду секции считает из `nets.mjs`. `node chasm.mjs` печатает числа, `node chasm.mjs ФАЙЛ` пишет их для сцены.
`node chasmcheck.mjs` спрашивает, хватает ли винтов и воды и не стоит ли на дне одно в другом. `node chasm-sheets.mjs`
рисует `chasm-cut.svg`.

**Лётный двор, −640 м.** `yard.mjs` держит место, стеллаж, штабелёр, людей с путями, вещи, метки и точки трёх кадров; рёбра,
лифты и мосты берёт из `chasm.mjs`. `node yard.mjs ФАЙЛ` пишет числа для сцены. `node yardcheck.mjs` спрашивает, помещается ли
всё, успевают ли машина, скорая и тележка с горящей батареей, не ходит ли кто под машиной и сквозь чужой стапель.
`node yard-sheets.mjs` рисует `yard-plan.svg`.

**Винт у носа «Первого», −1350 м.** `wheel.mjs` держит данные и вопросы вместе: `node wheel.mjs` спрашивает, `node wheel.mjs ФАЙЛ`
пишет числа для сцены. `node wheel-sheets.mjs` рисует `wheel-plan.svg`.

**Корзины рынка, −170 м.** `baskets.mjs` держит данные и вопросы вместе, как винт: `node baskets.mjs` спрашивает, `node baskets.mjs ФАЙЛ`
пишет числа для сцены. `node baskets-sheets.mjs` рисует `baskets-plan.svg`.

**Место челнока В12, двадцать минут от касания до взлёта.** `berth.mjs` держит цепочку дел, лифты, шланги, груз, уборку,
людей с путями, вещи, метки, доску «Восемь дел» и точки двух кадров, и сам же спрашивает: `node berth.mjs`. `node berth.mjs ФАЙЛ`
пишет числа для сцены, `node berth-sheets.mjs` рисует `berth-plan.svg`.
