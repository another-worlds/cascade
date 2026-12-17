# The game in grey 3D, in the browser (track 2)

The greybox of the game: no art, real scale, and the real core under it
(ADR 0009, ADR 0010). Checkpoint 2.1, the metrics gym, is done here.

You stand in a workshop 120 m above the street of a city that goes to the
horizon. Through the window: towers in blocks of 200 m, arcologies up to
2.8 km, cars, a landing ring, and a lift to a station 16 km up. Behind the
door: a test hall with doorways from 0.8 to 3.0 m, stairs, a ramp and blocks
to climb. The water purifier by the bench comes from the core: it opens into
its parts where it stands, and a new membrane moves the water price of the
settlement, as on the 2D page.

## The scene «Первый день» (`day1.html`)

The tutorial scene in grey: one night, from the hab to the first flight
(version 3, after Alex's third review; the route is in ADR 0013).

- A hab of 6.4 × 8.4 m, 560 m above the zero level, as in Star Citizen:
  shutters, lights, coffee, shower, toilet, wardrobe, fridge, a wall screen,
  and the water purifier from the core. The window looks into a dense block
  as in Area18: a terrace 14 m below, towers close on both sides, bridges,
  neon, traffic, and at the end of the canyon the beacon of the spaceport.
- A glass lift on the outside of our tower, 240 m down to the transport hub
  in its middle: two platforms, people, a departures board.
- The metro: one car, 70 s and 2 km over the city, into a station inside the
  spaceport. The atrium lift goes from the station down to the repair floor.
- Booth Б-12 is 20 × 14 m with a 12 m ship. The power module burnt outside
  and took the fuse inside with it. Repair it yourself, call the mechanic, or
  take a module from the scrap. On the bench a module opens into the parts of
  an electric car's traction inverter; the ship's power panel is laid out like
  an aircraft breaker panel.
- The booth floor goes down into the hangar; the ship flies out over the city
  toward the lift to the station. The end card shows the time of each part of
  the route next to its target.
- The city is procedural; how and why is in ADR 0012.

The page: https://claude.ai/artifact/M54yaZ7kHkvvd3E28e8kRo. On the web build
it opens at `greybox/` (also `greybox/day1.html`); the metrics gym is `greybox/gym.html`.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The metrics gym. Written for a Claude artifact: no document skeleton |
| `day1.html` | The scene «Первый день». Same engine, same core |
| `three-entry.js` | The parts of three.js that the page uses |
| `package.json`, `package-lock.json` | three.js 0.186.1 and esbuild 0.25.10, pinned |
| `build.sh` | Bundles three.js, wraps each page in a full document, copies the core |
| `measure.mjs` | Counts draw calls, triangles and instances of a page without a GPU (ADR 0014) |
| `hangar.html`, `hangar.mjs`, `hangar-scene.mjs` | Hangar T-3: the hall, the ship «Стриж» СТ-20 (Drake Cutter class) and the workshop on the core's `ServiceHall` (ADR 0027); alone in `hangar.html`, and a guest in the world of «Первый день» west of hangar 12 (ADR 0033) |
| `hangar-check.mjs` | Plays the field swap and the bench repair through the page with the real core and body physics |
| `hall-route.mjs` | The hands in Hangar T-3 played by input, and the field swap: one script for `hangar-check.mjs` and the route bot (ADR 0042) |
| `hangar.browser.mjs` | Opens Hangar T-3 in Chromium and saves pictures of nine views |
| `manager.html`, `manager.mjs`, `manager-scene.mjs`, `manager-model.mjs`, `district-model.mjs`, `colony-model.mjs` | The middle level on a test bench (Misha's slice, a proposal): the office over an assembly shop, the holotable with the ring of shifts, the stack of decisions, the lever console (pace, overtime, the order of kits, the next goal), the strategic view in the visor; one post above, the mayor of the settlement, who appoints the shop manager and widens the dock; one post below, a worker at a bench; the economy of the settlement (`colony-model.mjs`: energy, provisions, housing, amenities, stability and influence; policies, edicts, a market and projects by post, after Stellaris and Civilization); the shop, settlement and economy models are stand-ins for the core ([design note](../../docs/design/manager-level/README.md)) |
| `works-scene.mjs` | For the manager bench: the truck with kits, the loader, the store, the rack, the truck to the dock; the runner's tug that tops up the crate by each bench every hour; the worker's bench, where Alex's power module СМ-4 of Hangar Т-3 is opened and closed by hand with his tools and in his order (the numbers are bound to `hangar-scene.mjs` and `service.rs` by a check) |
| `journey-scene.mjs` | For the manager bench: the tram to the hub at the edge of the city, the ship to the capital (uses `flight-path.mjs`), the capital as a whole copy of the megacity of «Первый день», the landing on the apron of Hangar Т-3 in its spaceport |
| `visor-map.mjs` | For the manager bench: the map of the strategic view, a 2D painter. A real top-down map of the bench's one world that zooms from one shop to the whole road to the capital; numbers and flows stand at their places; the passport of a place, the list «Стоит взглянуть», the lenses and the legend open as windows on demand. Every number comes from the live models |
| `capital-gen.mjs` | Takes that copy from `day1.html` at build time: loads the page as `measure.mjs` does, walks its scene and writes `capital.json` (bodies, signs, walls, names). `build.sh` runs it; with the core (PKG) the copy has the service hall too |
| `settlement-scene.mjs` | The settlement outside the shop gate, at 1:1: the works, the avenue, the fleet dock with a transport, a four-storey town hall with a glass lift to the mayor's office on its roof (14.4 m; a tower of 150 m until 17.12.2026), a small labour exchange and clinic, four-storey housing in the look of colony habitat modules (round ends, ribbons of glass, a terrace, glass porches) with yards, meadows and forest round the fence, the sky by the hour and the megacity as a silhouette 16 km away |
| `town-scene.mjs` | For the manager bench: the mayor's town east of the avenue, walked into. The training centre (a lobby, a classroom, a workshop with the module СМ-4 laid open; teachers and students who are people of the model) and the market row (stalls, a self-service canteen where the worker buys a meal, shop shelves; visitors who are people of the shop off duty). It builds the shuttle works from `shuttle-scene.mjs`. The numbers are in `district-model.mjs` |
| `shuttle-scene.mjs` | For the manager bench: the shuttle works. A hall with a gate that rolls up, the slip where a hull grows stage by stage from the shop's modules, the racks, the entry test with the cage of returns, the plan board, the crews, the two fleet people (an inspector and a crane operator), the overhead crane that carries the wings, the tail and the cabin to the hull, the hauler that drives modules from the shop gate, is unloaded module by module and takes the returns back, and a module carried and fitted by hand |
| `hulls-scene.mjs` | For the manager bench: the hull shop of the fleet. A hall with the stocks where a hull is welded stage by stage, two finished hulls on stands, an overhead crane, the transporter that carries a hull to the slip of the shuttle works, the yard of metal, the rail spur, the train that brings 24 t of sheet at 07:00, the gantry crane that unloads it, the staff of seven and two boards. The numbers are in `district-model.mjs` |
| `town-kit.mjs` | What the two town files share: the plan of the land, the paints, the small builders, people walking the net of a building |
| `transit-scene.mjs` | For the manager bench: tram line 1 of the settlement (two tracks down the avenue, six stops with arrival boards, two cars that run by themselves and carry the shifts) and the cart the body drives (W S A D, a real turning radius, collisions) |
| `homes-scene.mjs` | For the manager bench: a residential block with a lobby, a lift and three flats by post: the worker's, the shop manager's and the mayor's, different in size and furniture. In each flat a clock, a light switch, seats and a bed for the body, the papers of the post painted from the models, and a resident at home after the shift |
| `manager-check.mjs` | Checks the shop and settlement models and plays the bench by the body in Node, as the shop manager, the mayor and a worker: the stack, the table, the levers, the visor, the walk through the gate, the lift, a module made and taken apart by hand, the supply and the cargo ship, the tram ride and the flight to the capital. At its end it runs `manager-check-inside.mjs` |
| `story.mjs` | For the manager bench: the story «Пропуск», a proposal. Five acts from a worker to the mayor and the road to the capital; each step is a fact of the world the scene reports (a module handed in, the body at the clinic, a lever moved); a promotion goes through the district model's own door (`promote`). A stand-in in JS |
| `manager-check-inside.mjs`, `check-kit.mjs` | The insides of the buildings, played by the body the same way: the shuttle works, the town, the flats, the hull shop, and the story with the keys of the bench clock and the menu of the debug. Runs on its own too, by section: `node manager-check-inside.mjs shuttle town homes hulls story` |
| `quality.mjs` | For the manager bench: the modes of the picture, «Производительность», «Баланс», «Качество» (the menu, key G, `?q=perf\|balance\|quality`; the page remembers the choice, «Баланс» the first time). A mode sets the sharpness, leaves out things too small to see far away (never within 2.5 m of the eyes; the gaze still finds them), the draw distance with a haze, the look of `gfx.mjs` and how often the boards are painted. It changes only the drawing; `gfx-check.mjs` checks it |
| `gfx.mjs`, `gfx-check.mjs` | For the manager bench: «хорошая графика» (`?gfx=1`, part of the modes of `quality.mjs`). The same grey boxes drawn with surfaces made in the shader (soil, asphalt, slabs, wall panels, ribbed steel, riveted plates, planks, cloth), worn edges, a sun and a moon that cast shadows, tone mapping and drifting clouds. It changes only the drawing: no mesh, solid or number of the world. The check proves the shader hooks still exist in this three, that every lit paint takes the look, and that off gives the old picture back |

The 3D is drawn at 1080 lines and stretched to the screen; `?h=1440` on the
address tries another height. Levels of detail are tuned in `LOD` in `day1.html` (ADR 0014).

A light mode for tests (ADR 0037): `?lite` on the address, or the box in the menu
(Esc), draws only 1 km around the eyes with haze at the edge and no traffic
outside the view. The slider in the menu sets the radius from 100 m to «без
границы»; `[` and `]` change it while playing. `?lite=2500` starts at 2.5 km.
The menu shows the draw calls, triangles and frames a second of the last frame.
The code is `draw-range.mjs`.

A debug teleport, only for development (ADR 0038): with `?debug` on the address
the menu (Esc) lists ten places of the route, from the hab to station ST-400;
a click puts the body there. It breaks WORLD-2 on purpose, the core counts each
jump in the day's `warps`, and the route bot fails on a day with one.
`?lite&debug` gives both test tools. The code is `debug-warp.mjs`.

## Hangar T-3 (`hangar.html`)

A ship serviced by hand in a real hall (ADR 0027). The hall is 56 × 40 m
with 14 m clear height and a door onto the apron; the ship «Стриж» СТ-20 is 20 m (the class of Drake Cutter, our own look),
with a ramp, a hold, a systems room with the breaker panel, a cockpit and an
exposed frame on the port side. Two jobs share one journal: swap power
module №17 in the field (hatch, breaker, clamps, cart, module №31, cockpit
check) and repair №17 on the bench (discharge, layers onto the stand, tester,
spare stage from the shelf, bench test). Tools hang on the shadow board;
Q puts the tool in hand on the belt, 1 to 4 take one from the belt, Tab
raises the wrist display, E acts and is held to turn a fastener. The order of work and every check live in
`cascade-core::service`; the page draws and moves the body.

```sh
node apps/greybox/hangar-check.mjs apps/greybox/dist/pkg
```

## The middle level (`manager.html`)

A proposal on a test bench, not yet in the plan: Misha's slice, in `main`
only with Alex's and Misha's yes. What it shows, the pictures and the rules
check are in [docs/design/manager-level/](../../docs/design/manager-level/README.md).
T changes the bench time (×1, ×5, ×20, ×60), and `+` and `−` (or `]` and
`[`) step it up and down through ×1, ×2, ×5, ×10, ×20, ×60, never to a stop;
`Ё` (Backquote) or `F2` opens the menu of the debug over the view (time, the
events of the day called now through the model's own doors, the story, the
places of `?place=`; the world goes on behind it); a new decision for your post
holds the bench clock until it is answered (P or `?decide=stop|slow|none`
changes that; a bench tool, the game has no pause); `?at=HOURS` starts later;
`?post=mayor` enters as the mayor of the settlement, in the office on top of
the town hall; `?post=worker` enters as a worker outside the shop gate
(`?boss=push|care|smart` picks who runs the shop). The shop gate is open:
the settlement outside is walkable, a tram runs to the hub at the edge of
the city and a ship flies from there to the capital: the megacity of «Первый
день», copied whole from `day1.html` at every build (`capital.json`, made by
`capital-gen.mjs`; a build without it has no capital and the ship says so).
`?place=stop|tram|city|ship|capital|port` starts the body at a point of that
way, `?place=home|town|pad|school|market|line|cart` at the house with the
flats, in the mayor's town, at a tram stop or by the cart (a debug start,
ADR 0038). `?story=1` (or the button «Сюжет» of the menu) starts the story
«Пропуск» (`story.mjs`, a proposal): from a worker at a bench through the
shop manager and a deputy of the mayor to the mayor, then out of the closed
settlement by the tram and the ship to the capital.

```sh
node apps/greybox/manager-check.mjs
```

## Build and open

```sh
sh apps/sim2d/build.sh            # the core in WebAssembly, in apps/sim2d/dist/pkg
sh apps/greybox/build.sh apps/greybox/dist apps/sim2d/dist/pkg
python3 -m http.server -d apps/greybox/dist 8000
```

Then open http://localhost:8000. The web workflow does the same and puts the
page on the branch `web-build`, in `greybox/`.

## The route bot

With the core built (see above), the bot plays the day by input and checks
BODY-1, WORLD-1, WORLD-2 and WORLD-4 on every step (ADR 0029). A failure
names the rule and exits with 1:

```sh
cd apps/greybox
CASCADE_PKG=../sim2d/dist/pkg ROUTE=1 node measure.mjs day1.html node_modules/three/build/three.module.js
```

`MECHANIC=1` plays the same day with the mechanic of Б-16 hired. Without
`ROUTE`, `CASCADE_PKG` alone loads the page with the core and fails if the
core does not load. The world of the day (money, modules, fuses, the eyes of
the player and the mechanic) is in the core (ADR 0030); the page reaches it
through `day-core.mjs`.

## Debugging and bug reports

`day1.html?step=<checkpoint>` starts the day at a step: the route bot walks
there in a few seconds of simulation and gives the body back (`booth`,
`repaired`, `loaded`, `hangar`, `hangar-t3`, `takeoff`, `docked`,
`delivered`, `landed`…). Debugging is not on the visor or the wrist (Alex,
2026-12-15): it lives in the address and in the menu of `?debug`.
F8 saves a bug report as one JSON file: a screenshot, the step, the body's
place and gaze, the wallet, the visor's last lines and the whole journal of
the core, which replays the day to that moment.

## Controls

W A S D to walk, Shift to run, Space to jump, E to open or close a thing,
F for its action (fit the membrane), Esc to free the mouse. In «Первый
день» also: F to drink or to sit in the pilot's seat, Q to answer a call,
B to block the caller. In flight the eyes stay in the pilot's seat. On a phone: a
stick on the left, buttons on the right, drag to look.

## The metrics

A person is 1.8 m tall, eyes at 1.65 m, 0.6 m wide. A step up is at most
0.36 m. A jump lifts the feet 0.59 m. Walk 2.0 m/s, run 4.6 m/s. Doors are
0.9 × 2.1 m; stairs rise 18 cm on 28 cm treads.

## Tests

`window.__greybox.simulate(seconds)` steps the player and the doors at a
fixed 60 Hz without drawing. A headless browser uses it to check: through
the door, the window holds, step up 25 cm, jump onto 50 cm but not 75 cm,
the stairs to 1.44 m, the 0.8 m doorway. They join CI with checkpoint 1.0.
