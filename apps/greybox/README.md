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
| `hangar.html`, `hangar.mjs`, `hangar-scene.mjs` | Hangar T-3: the hall, the ship «Кайра» and the workshop on the core's `ServiceHall` (ADR 0027) |
| `hangar-check.mjs` | Plays the field swap and the bench repair through the page with the real core and body physics |
| `hangar.browser.mjs` | Opens Hangar T-3 in Chromium and saves pictures of nine views |

The 3D is drawn at 1080 lines and stretched to the screen; `?h=1440` on the
address tries another height. Levels of detail are tuned in `LOD` in `day1.html` (ADR 0014).

## Hangar T-3 (`hangar.html`)

A ship serviced by hand in a real hall (ADR 0027). The hall is 56 × 40 m
with 14 m clear height and a door onto the apron; the ship «Кайра» is 28 m,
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

## Build and open

```sh
sh apps/sim2d/build.sh            # the core in WebAssembly, in apps/sim2d/dist/pkg
sh apps/greybox/build.sh apps/greybox/dist apps/sim2d/dist/pkg
python3 -m http.server -d apps/greybox/dist 8000
```

Then open http://localhost:8000. The web workflow does the same and puts the
page on the branch `web-build`, in `greybox/`.

## Local debugger

Build the scene with the WASM package as above, then run:

```sh
node apps/greybox/debug/serve.mjs apps/greybox/dist 8770
```

Open http://127.0.0.1:8770. Select a stage A or B checkpoint to replay the
required actions and inspect its real state. Use one-frame stepping or resume
the normal controls. The route check runs both loops and stops at the first
failure. A report includes the last checkpoint, camera, world time, active
encounter, inventory and browser errors. Selecting a checkpoint again starts
a fresh session. The debugger runs through a local server and has a separate
entry point from the published game.

## Controls

Escape or «Управление» opens the contextual reference for Day One. The
«Продолжить» button gives back control. The scene keeps running while the
reference is open. The browser check runs against the normal built page:

```sh
npm install --prefix /tmp/cascade-browser --no-package-lock playwright-core@1.66.0
node apps/greybox/learning.browser.mjs apps/greybox/dist /tmp/cascade-browser/node_modules/playwright-core/index.mjs "$(command -v google-chrome)"
```


W A S D to walk, Shift to run, Space to jump, E to open or close a thing,
F for its action (fit the membrane), Esc to free the mouse. In «Первый
день» also: F to drink or to sit in the pilot's seat, Q to answer a call,
B to block the caller, V to switch the view in flight. On a phone: a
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
