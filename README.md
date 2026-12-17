# Cascade

The world core of the game in the vision document
«Каскад: общая картина игры» (a Claude Doc, in Russian).

The world lives in its own simulation. Game engines only draw it.

Every thing is a short signature, a *passport*, for the level above and a
whole system for the level below. A thing can collapse into its passport and
expand back into its parts. Collapse and expand never change the world: dry
mass, water and energy stay exact, and every change a player made survives.

## Status

| Track | Checkpoint | Status |
| --- | --- | --- |
| 3. Simulation in 2D | 3.1 Collapse and expand keep the world exact | **done** |
| 3. Simulation in 2D | 3.2 A part change moves prices up the cascade | **done** |
| 3. Simulation in 2D | 3.3 2D view in a browser (first screen «Ферма и рынок» done) | next |
| 3. Simulation in 2D | 3.5 Time and haulage: a repair is a small, late push | **done** |
| 2. The game in grey 3D | 2.0 Choose the engine: the greybox in the browser, Godot later | **done** |
| 2. The game in grey 3D | 2.1 A metrics gym in a big city, on the real core | **done** |
| 2. The game in grey 3D | 2.2 A kit of grey modules, each a kind in the core | next |
| 1. Foundation | 1.0 One test bench with headless bots under load | next |
| 1. Foundation | 1.1 Two servers pass write authority without loss | later |

All checkpoints: [docs/checkpoints.md](docs/checkpoints.md).
Features and the roadmap: [the project board](https://github.com/users/MikeEgorshev/projects/3)
(issues from `docs/plans` and `docs/design`; status идея / в работе / готово,
priority важно / потом, weekly sprints).

## Try it

```sh
cargo test
cargo run --example water_farm
cargo run --release --example water_market
cargo run --release --example water_time
```

`water_farm` makes a moisture farm and zooms from the farm down to one
membrane. A player fits a better membrane, the farm sells water to the city,
and then the farm collapses and expands 10 000 times. The farm passport does
not change, and the new membrane is still there.

`water_market` makes a settlement of 120 farms. One better membrane lowers
what its farm buys, then the demand of the settlement, then the water price.
When every farm fits the design, water is 43 % cheaper.

`water_time` adds time (ADR 0008). Ice haulers bring water on a 9-hour route,
farms order once a day, and the price moves a little each hour. One farm's
better membrane moves the price by 0.35 %, a day later. When ten neighbours a
day buy the design, the price falls by about 16 %, the haulers cut trips, and
the price comes back to about 7 % below where it started.

The grey 3D page needs Node.js for its build: `sh apps/greybox/build.sh`
bundles three.js; [apps/greybox/README.md](apps/greybox/README.md) tells
how to open it with the core.

## Three tracks

| Track | What it gives | Where |
| --- | --- | --- |
| 1. Foundation | The world core. Later: servers that split the world by load and pass write authority between them, as in dynamic server meshing. | `crates/cascade-core`, later `crates/cascade-mesh` |
| 2. The game in grey 3D | The main project: a greybox in the browser on the real core, then the first day. Art comes after the grey works. | `apps/greybox`; later maybe `apps/scene3d` (Godot) |
| 3. Simulation in 2D | The full cascade on three axes: things, places, people and power. The 2D view is a window into the core, not a separate game. | `crates/cascade-core`, `apps/sim2d` |

Tracks 2 and 3 use the same passport, so the scene can connect to the real
core later. The contract is in [`schema/`](schema).

## Layout

| Path | Contents |
| --- | --- |
| `crates/cascade-core` | The world core: catalog, nodes, collapse and expand, facts, passports |
| `crates/cascade-schema` | Writes the JSON contracts into `schema/` |
| `crates/cascade-web` | The core in a browser: WebAssembly, and a JSON API for the 2D page |
| `schema/` | JSON Schemas of the passport, the facts and the catalog, with examples. Generated: do not edit by hand |
| `apps/` | The 2D view (`sim2d`), the grey 3D in the browser (`greybox`), and a Godot client (`scene3d`, not started) |
| `docs/` | All documents: the map is [docs/README.md](docs/README.md): vision, game rules, decisions, design, lore, plans, research, tasks, checkpoints, glossary |
| `scripts/` | `check-docs.mjs`: every document is in the map and every link resolves |

## How we work

Alex is the creative director and the client: the vision, the decisions at
forks, the showings. Claude is the producer and the technical director.
Claude and Codex work here in parallel, each task on its own branch and pull
request. The rules for every agent are in [AGENTS.md](AGENTS.md) (ADR 0016);
Claude's own notes are in [CLAUDE.md](CLAUDE.md).

## License

All rights reserved. The repository is public to be read, not reused; see
[LICENSE](LICENSE).
