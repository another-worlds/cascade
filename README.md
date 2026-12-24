# Cascade

A first-person MMO in a living interstellar civilization of the 25th century,
and the world core it runs on.

The world lives in its own simulation. Game engines only draw it.

Every thing is a short signature, a *passport*, for the level above and a
whole system for the level below. A thing can collapse into its passport and
expand back into its parts. Collapse and expand never change the world: dry
mass, water and energy stay exact, and every change a player made survives.

What the game is: [docs/vision.md](docs/vision.md) (Russian). What is happening
now: [docs/checkpoints.md](docs/checkpoints.md). Rules for every agent:
[AGENTS.md](AGENTS.md); how a change gets into `main`:
[CONTRIBUTING.md](CONTRIBUTING.md).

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
| `scripts/` | `check.mjs`: one command for every check; `check-docs.mjs`: every document is in the map and every link resolves |

## License

All rights reserved. The repository is public to be read, not reused; see
[LICENSE](LICENSE).
