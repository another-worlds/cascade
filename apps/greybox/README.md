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

The tutorial scene in grey: one morning, from the bed to the first flight.
A tiny flat 120 m up (bed, hygiene cell, locker, the purifier from the core),
a corridor, a lift with a glass wall that goes 40 m down, a glass corridor of
50 m with six booths (static NPCs at work), our booth Б-12 with a small ship
whose power module burnt out. The player chooses how to repair it: order a
module by conveyor, call the mechanic, or take a module from the scrap in an
empty booth (with permission, or by breaking the lock). An acquaintance calls
and calls again when you stand still; B blocks him. Then the booth floor goes
30 m down into a hangar open to the city, and the ship flies out toward the
lift. The page: https://claude.ai/artifact/M54yaZ7kHkvvd3E28e8kRo (private
until shared). On the web build it is `greybox/day1.html`.

Patterns it follows: compression and release (the flat and the corridors,
then the hangar and the city), the lift on the horizon as the landmark you
fly to, glass booths that show work in progress, and a used, standard
workshop. Passports of the scene's things are labelled «заявлено».

## Files

| File | What it is |
| --- | --- |
| `index.html` | The metrics gym. Written for a Claude artifact: no document skeleton |
| `day1.html` | The scene «Первый день». Same engine, same core |
| `three-entry.js` | The parts of three.js that the page uses |
| `package.json`, `package-lock.json` | three.js 0.186.1 and esbuild 0.25.10, pinned |
| `build.sh` | Bundles three.js, wraps each page in a full document, copies the core |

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
F for its action (fit the membrane), Esc to free the mouse. In «Первый
день» also: Q to answer a call, B to block the caller, V to switch the view
in flight. On a phone: a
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
