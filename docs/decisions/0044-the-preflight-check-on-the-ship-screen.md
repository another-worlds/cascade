# 0044. The preflight check on the screen of «Стриж» (Предполётная проверка на экране «Стрижа»)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 4
(«Предполётная проверка на экране «Стрижа»: 5 строк с цветом здоровья (зелёный
100–50, жёлтый 50–20, красный ниже 20, белый 0), только после работы в отсеке,
иначе одна строка «готов»»), and its exception to the deferred pictures in
picture: the tile of the bay camera (42°, 384 × 240, 15–20 frames a second).

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

The check of the hall (ADR 0027) answered with one sentence on the breaker
panel and the cockpit screen. The tactile slice runs a check of five lines (the
module in its bed, the hatch closed, the bus powered, the diagnostics, ready),
coloured by health as in Star Citizen and always with the number, and shows the
bed through a narrow camera, so a seated module is plain.

## Decision

1. **Health is the core's.** A module has `wear_pct`; its health is 100 minus
   the wear, or 0 when it gives no output. The used No. 8 of the scrap shelf is
   62 % worn: it flies, at 38 % (yellow).
2. **Five lines, computed by the core** (`Hall::preflight`): «СМ-4 в ложе» (100
   fixed and plugged, 40 seated only, 0 empty), «Люк закрыт» (the share of the
   hatch's bolts that are tight), «Питание шины» (100 or 0), «Диагностика» (the
   health of the module in the bed), «Готов» (the weakest of the four).
3. **Only after work in the bay.** The hall keeps `bay_worked`: any change to a
   part of the ship sets it. `ShipCheck` stores its lines in `checked`: all five
   after work in the bay, else one, «Готов». The clearance to fly (ADR 0042) is
   unchanged: no problems of the ship.
4. **The screen of «Стриж»** draws the lines one by one, 0.45 s apart, each with
   a bar and its number in the colour of its health: green 100–50, yellow
   50–20, red under 20, white at 0; then «ГОТОВ К ВЫЛЕТУ» or «НЕ ГОТОВ».
5. **The bay camera**: high in the bay over the bed, looking at its mouth, 42°,
   a picture of 384 × 240 drawn every third frame (20 a second at 60), only
   while the body is within 10 m of the bay or in the cockpit, before the main
   frame and without redrawing the shadows. It is shown on the right part of
   the cockpit screen and on a small screen by the hatch, both things in the
   world (BODY-3). Other pictures in picture stay deferred.

## Evidence

Hall tests: after the swap the failed check (bus off) reads 100, 100, 0, 100,
0 and the passed one five times 100; with the used module the diagnostics and
ready read 38; with no work in the bay the check is one line, «Готов», 0. The
route bot and the hall's check pass with the camera on; pictures of the screen
are in the pull request.
