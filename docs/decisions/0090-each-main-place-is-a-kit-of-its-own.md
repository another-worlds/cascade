# 0090. Each main place of the city's walk is a kit of its own, on one set of shapes (Каждое главное место города — свой набор)

Date: 2026-12-23. Status: proposed by Claude inside the showcase (branch
`claude/2026-12-23-city` on top of PR #133); merged to `main` only with the
verbal OK of Alex. Alex has not read it.

## Context

Alex, 23 December, on the pictures of stages 9 to 11: «Как сторонние
секции/генератор новых пространств для города скриншоты зайдут. Но не для
основных секций, через которые пройдет большая часть пешей истории. Я хочу
чтобы качество было подогнанно под уровень и стиль интерьера и экстерьера
лорвилля».

The review [ПВ-050](../research/2026-12-23-lorville-walking-path.md) set 162
pictures of Lorville beside ours and measured both. Ours had 42 % of empty
tiles against 15 %, half of the finest detail, straight walls, and the same
wall bays in every room. The whole port was one kit (`hub`): one script, one
light map, 10 to 20 minutes for every change.

## Decision

1. **A main place is a kit of its own**: its script `models/make_<place>.py`,
   its light map, its own colour and air. One place is changed and baked alone.
   The kits are listed in `src/city/kits.mjs`; the shared `kit.mjs` and
   `looks.mjs` only read that list. `hub` keeps the side places.
2. **One set of shapes** for all of them, `models/city.py`, on top of `kit.py`
   and `dress.py`: walls at a slant, portals with cut corners, lattice girders,
   beams between any two points, runs of pipes, steps, rails, lit boards,
   louvres, shutters, wheels, tanks. The old bays stay for the side places and
   for the generator.
3. **The fine drawing of a surface is made in the shader**
   (`src/city/surface.mjs`): seams, inset sheets, bolts, slots, a small label,
   a lighter edge, four faces of a floor plate. It is drawn in metres of the
   part's own face, a line thinner than a pixel fades instead of flickering.
   No picture is loaded, nothing is dirty (Alex, 22 December: clean surfaces or
   none).
4. **Words and marks are geometry**: letters made of strokes, chevrons,
   hatching, numbers in a frame. They are sharp from any distance and take the
   place's light.
5. **Colour is a rule.** One mustard paint for the structure through the whole
   walk, black and yellow for danger, thin red-orange lines for signals; a
   second colour and an air of its own for each place. A yellow line on the
   floor leads from the house to the port.
6. **Levels come from one plan** (`models/court.json`, `models/well.json`):
   decks, stairs, rails, posts. `tools/gen-places.mjs` makes the colliders from
   it, the place's script the picture.
7. **The sound of a place is a list of points** (`src/city/sounds.mjs`).
8. **A picture is measured, not only looked at.** `tools/city-shots.mjs` takes
   the same views before and after, `tools/look-numbers.py` counts empty tiles,
   fine and loud detail, and black. The aim for a main place: empty 25 % or
   less, fine 1.6 or more, black 7 % or more. The numbers do not prove beauty,
   they catch a bare wall and a flat light.
9. All kits of the city share one program on the video card: the list of
   materials is the same in each.

## Consequences

- A place takes 1 to 2 minutes in rough light and about 10 in full, without
  the rest of the port.
- Each kit costs a light map (about 1 MB in the file, 16 MB on the card) and a
  few draw calls.
- Where two kits meet, a flat light stands for the neighbour in the bake of
  each. If a place gets much brighter, its neighbours are baked again.
- The surface drawing needs four numbers more for each vertex, only in the
  city's kits.
- The wagon (`tram`) is one kit for both lines (ADR 0071), so the station's line
  runs the city's wagon. The stops are two: `perron` in the city, `halt` on the
  station.
- The rooms of the gameplay's shops stand in the city's kits (`well`, `market`,
  `court`). Their sizes and the spots of tills, sellers and shelves are in one
  file, `models/stores.json`; the city makes rooms and counters from it, the
  shelves and the goods stay with the gameplay.
