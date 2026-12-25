# 0058. Dense rooms inside a machine, their light baked in Blender (Плотные места внутри машины, свет запечён в Blender)

Date: 2026-12-23. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.

## Context

Alex, 23 December, on the showcase's places: «Мы не должны себя чувствовать
слишком большими по отношению к миру… базовые локации очень насыщенными и
относительно камерными… нету гигантских пространств для ходьбы, как у нас…
ты чувствуешь себя как будто внутри большой работающей машины, и ты где-то там
на отшибе существуешь».

Our places were the opposite: a street 32 m wide, the hall «Терминал 1» of
70 × 56 × 24 m, a station apron of 600 × 20 m, walls without depth, light
without shadows.

About 300 screenshots of Star Citizen's starting places (Lorville, Area18, New
Babbage, Orison, Levski, the stations and their hangars) were measured by the
people, doors and rails in them, to about ±20 %:

| What | There | Ours before |
| --- | --- | --- |
| Passage | 5–8 m wide, 3–5 m of it free | 32 m |
| Ceiling where one walks | 3–5 m | 6–24 m |
| A square or hall | 15–30 m, its middle taken by something | 70 × 56 m |
| The nearest thing at hand | 2–4 m | 10–20 m |
| The longest view inside | broken after 25–35 m | 100–600 m |

The size there comes from what one looks *at* through a gap, a window or a
grate, not from where one walks. Its designers say the same: M. Barclay, «Space
To Ground» (gamedeveloper.com), and «Level Design of Star Citizen» (80.lv).

## Decision

1. **A walk is narrow and full, the scale is behind the glass.** Where one
   walks: passages of 4–8 m, ceilings of 3–5 m, halls up to about 30 m whose
   middle is a pit, a shaft or a machine. Every hall has one view of something
   a hundred times larger.
2. **One plan makes both the walls and the look.** `models/<place>.json` lists
   the rooms, the things, the walk and the windows. `tools/gen-places.mjs` makes
   the colliders from it, `models/make_<place>.py` the model. A thing one sees at
   hand is a thing one bumps into.
3. **The rooms are parts, not a mesh** (`models/kit.py`, `src/kit.mjs`). The
   script writes boxes, tubes and sheets of about twenty clean materials; Blender
   traces the light on them into one picture per place; the page builds the same
   geometry from the same numbers and lays the picture on it. Drums, grabs, lifts
   and conveyors move; the light on them is their own.
4. **What is seen from far away is a second kind of model**
   (`models/make_masses.py`, `make_station.py`, `make_works.py`): one shader, no
   pictures, bays of a machine instead of rows of windows, drawn many times over.
   Its colliders are plain volumes.
5. **Things used from half a metre** (terminals, the bench, crates, the
   multitool) are models of their own (`models/make_items.py`).
   The ship is both kinds: the hull and what moves on it are a model
   (`models/make_ship.py`), its four rooms a baked kit (`models/make_cabin.py`)
   that stands behind the same colliders as before.
6. **Clean surfaces.** No dirt pictures and, since stage 8, no noise either: the
   speckle on paint, concrete and steel read as a poor texture. Wear is not
   drawn; richness comes from depth, small parts and light.

## Consequences

- Blender is needed only to change a place. The files it writes are in git, the
  game is built without it. A final bake of a place takes 10 to 40 minutes on
  Alex's computer; `-- grey` gives a rough one in two.
- A plan and its model can part only if one of the two scripts is not run after
  a change. The walk checks of `gen-places.mjs` catch a blocked way, not a
  missing picture.
- The baked places, the masses, the things and the people are 30 MB of files.
  They lie beside the page (`models/` next to `main.js`, esbuild's `file` loader),
  not inside its code as ADR 0056 had it: the code alone is 1.3 MB. All of them
  are read before the first frame, so there is still no second load. Before a public
  link the masses' coordinates should become shorter numbers.
- Lamps in the baked rooms cost nothing at run time. They do not light what
  moves (people, crates, the hands): those take the page's own lights (ADR 0057)
  and the light measured at a net of points in the room.
- The baked light is one hour of the day. In the city it holds for the showcase's
  morning; a full day needs a second picture and a blend, not done.
