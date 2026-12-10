# Checkpoints

Status words: **done**, **next**, **later**, **decision needed**.

Each checkpoint ends with something that outside people can see.

## Track 3: simulation in 2D (full architecture, little content)

| # | Checkpoint | Status | What to show |
| --- | --- | --- | --- |
| 3.1 | Collapse and expand keep dry mass, water and energy exact. 10 000 cycles change nothing. Any history gives the same world, whatever was expanded and when. | **done**, 2026-12-08, on the demo farm (10 kinds, 18 nodes, 4 levels) | `cargo run --example water_farm` in a terminal. A visual version comes with 3.3 |
| 3.2 | The wave upward: a part change moves the ratings, then the prices in the settlement | **done**, 2026-12-09, on a settlement of 120 farms, a city core and ice haulers (ADR 0007) | `cargo run --release --example water_market`: one 98 % membrane lowers the water price; the same design on every farm makes water 43 % cheaper. A visual version comes with 3.3 |
| 3.3 | 2D view in a browser: zoom from a part to the star system, with a link to share | **next**. The first screen is done, 2026-12-09: the settlement, from one membrane up to the water price, on the real core in WebAssembly. Still to do: zoom above the settlement | The page «Ферма и рынок»: https://claude.ai/artifact/Enm1hsNjGJ8GxJoZfvj3NX (private until shared). Build: `sh apps/sim2d/build.sh` |
| 3.4 | Three axes in one world: things, places, people and power | later | |
| 3.5 | Time and haulage: a clock, loads on the road, a price with inertia, higher actors who change their goals. A repair is a small, late push | **done in branch** `claude/2026-12-10-time-and-haulage`, 2026-12-10 (ADR 0008); waits for Alex's review before main | `cargo run --release --example water_time`; the page `apps/sim2d/time.html` «Ферма и рынок: время и перевозки» |

## Track 1: foundation (scale)

| # | Checkpoint | Status |
| --- | --- | --- |
| 1.1 | Two servers pass write authority for one entity without loss | later |
| 1.2 | Regions split and merge by load | later |
| 1.3 | Under load, time slows down before a region splits | later |

## Track 2: tutorial scene in 3D (much content, little architecture)

| # | Checkpoint | Status |
| --- | --- | --- |
| 2.0 | Choose the engine for the scene | **done**, 2026-12-09: Godot 4 (ADR 0006) |
| 2.1 | The first minute in Godot: wake up, take apart the first thing | next |

## Next steps for the core

- Ratings that also go top-down, so that a planet need not make its parts
  to know its passport.
- A fact that settles long `pending` lists of nodes that stay collapsed.
- A faster `World::apply` that does not copy the tree.
- Bounds on prices, and prices for more goods than water.
