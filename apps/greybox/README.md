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

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page and the scene. Written for a Claude artifact: no document skeleton |
| `three-entry.js` | The parts of three.js that the page uses |
| `package.json`, `package-lock.json` | three.js 0.186.1 and esbuild 0.25.10, pinned |
| `build.sh` | Bundles three.js, wraps the page in a full document, copies the core |

## Build and open

```sh
sh apps/sim2d/build.sh            # the core in WebAssembly, in apps/sim2d/dist/pkg
sh apps/greybox/build.sh apps/greybox/dist apps/sim2d/dist/pkg
python3 -m http.server -d apps/greybox/dist 8000
```

Then open http://localhost:8000. The web workflow does the same and puts the
page on the branch `web-build`, in `greybox/`.

## Controls

W A S D to walk, Shift to run, Space to jump, E to open or close a thing,
F for its action (fit the membrane), Esc to free the mouse. On a phone: a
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
