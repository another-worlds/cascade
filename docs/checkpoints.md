# Checkpoints

Status words: **done**, **next**, **later**, **decision needed**.

Each checkpoint ends with something that outside people can see.

## Track 3: simulation in 2D (full architecture, little content)

| # | Checkpoint | Status | What to show |
| --- | --- | --- | --- |
| 3.1 | Collapse and expand keep dry mass, water and energy exact. 10 000 cycles change nothing. Any history gives the same world, whatever was expanded and when. | **done**, 2026-12-08, on the demo farm (10 kinds, 18 nodes, 4 levels) | `cargo run --example water_farm` in a terminal. A visual version comes with 3.3 |
| 3.2 | The wave upward: a part change moves the ratings, then the prices in the settlement | next | |
| 3.3 | 2D view in a browser: zoom from a part to the star system, with a link to share | later | |
| 3.4 | Three axes in one world: things, places, people and power | later | |

## Track 1: foundation (scale)

| # | Checkpoint | Status |
| --- | --- | --- |
| 1.1 | Two servers pass write authority for one entity without loss | later |
| 1.2 | Regions split and merge by load | later |
| 1.3 | Under load, time slows down before a region splits | later |

## Track 2: tutorial scene in 3D (much content, little architecture)

| # | Checkpoint | Status |
| --- | --- | --- |
| 2.0 | Choose the engine for the scene: Unreal Engine 5 or Godot 4 | decision needed |
| 2.1 | The first minute: wake up, take apart the first thing | later |

## Known limits of the core

- To know a never-expanded node's ratings, the core makes its subtree once.
  Large worlds need ratings that also go top-down.
- `pending` changes collect while a node stays collapsed. A later fact will
  settle them.
- `World::apply` copies the tree in memory, so that a refused fact leaves no
  trace. This is fine at the size of the demo.
