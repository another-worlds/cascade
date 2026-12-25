# MVP Duet build: architecture contract

A fresh playable minimum of the Cascade MVP, built in the cloud on
2026-12-21 (plan and log: [docs/plans/mvp-duet/README.md](../../docs/plans/mvp-duet/README.md),
decision: ADR 0054). Nothing here reuses the scene «Первый день» or the ship
«Стриж» (both are to be rebuilt from zero, Alex 2026-12-20/21). Every module
below follows this contract so that parts written in parallel fit.

## Layers

| Layer | Where | Owns |
| --- | --- | --- |
| World core (Rust) | `crates/cascade-core/src/mvp/` | bodies, terrain heights, place layouts, beacons, ship pose in f64, flight and quantum travel, interdiction, rocks and marks, money (i64), items, cargo, contracts, mining, refining, crafting, wear and repair, world time |
| Core in the browser | `crates/cascade-web/src/mvp.rs` | `MvpWorld`: a thin wasm-bindgen wrapper; JSON for rare calls, `Float64Array` for per-frame state |
| Page | `apps/mvp/` | drawing (three.js 0.186.1), the body on foot (walking, collisions), input, devices (MFDs, wristband, multitool), sound later |

The page never changes world state itself: it sends intents (input, actions
with the actor's position) to the core and draws what the core says
(ADR 0001). The body's own walking stays in the page, as in the greybox; the
core gets the body position with every action and checks reach (BODY-2).

## Frames and units

- Metres, seconds, kilograms. JS numbers are f64; positions stay f64 until the
  last subtraction (ADR 0003).
- **System frame:** origin at the planet centre. +Y goes from the planet
  centre through the city and the main station's cargo pad to the moon's
  centre. So the city sits at the planet's north pole and its local up is +Y.
- Planet: centre (0,0,0), radius `R_P = 1_000_000`. Atmosphere 100 km.
- Moon: centre (0, 60_000_000, 0), radius `R_M = 300_000`, no atmosphere.
- City: tangent frame at (0, R_P, 0) with axes x = +X (east), y = +Y (up),
  z = +Z (south). Ground level of the city plaza is `R_P + 20` (20 m above
  sea level).
- Main station: centre of the cargo pad deck at (0, R_P + 405_000, 0); its
  local frame is the city's axes turned 58° about z (`ST_TILT` in
  `tools/gen-places.mjs`), so the planet fills the lower view past the deck's
  east rail; its gravity points to −y of that frame.
- Belt: a ring around the moon in the moon's XY plane (normal +Z), radius
  560–660 km from the moon centre, half thickness 8 km.
- Belt station: in the belt at angle 30° from the -Y axis toward +X:
  moon centre + 620 km·(sin 30°, −cos 30°, 0). Local up = away from the moon
  centre.
- Moon settlement: on the moon surface at direction (0.35, −0.88, 0.32)
  (normalised); dome 800 m; local up = radial.
- Places other than these are later stages.

A **place frame** is `{origin: [x,y,z], x: [..], y: [..], z: [..]}` (unit
axes in the system frame). Place layouts are given in their frame.

## Rendering

- The camera stays at the origin of the three.js scene. Every frame each
  anchor group gets `position = anchorWorld − cameraWorld` computed in f64,
  then stored as f32. Geometry inside a group is in local metres around its
  anchor, so it stays precise (floating origin, ADR 0003).
- `renderer = new WebGLRenderer({antialias: true, logarithmicDepthBuffer: true})`,
  ACES or AgX tone mapping, sRGB output. 3D drawn at 1080 lines (ADR 0014).
- Light: one sun, direction (system frame, toward the sun)
  `SUN = normalize(0.55, 0.42, 0.72)`, about 25° above the city horizon.
- Clean surfaces only: no dirty or scratched metal textures anywhere (Alex,
  2026-12-18). Light clean panels, graphite, warm metal, one accent colour;
  only lamps and screens glow.
- Text: canvas textures on devices in the world; 20–24 px on the final
  1920×1080 frame for working text, 18 px minimum; no large text over the
  view; screens never overlap (one slot, one screen). Over the view only the
  centre dot and at most two lines of the visor at the bottom (BODY-3).

## Modules of the page

All modules are ES modules under `apps/mvp/src/`, import three as
`import * as THREE from 'three'`, and are bundled by `apps/mvp/build.sh`
(esbuild). Each module exports builders that return `THREE.Group` objects in
local metres plus plain data (colliders, anchors); none of them owns the loop.

| Module | Exports |
| --- | --- |
| `planet.mjs` | `createBody({radius, heights, samples, atmosphere, ...})`: chunked cube-sphere LOD terrain fed by the core's height function; `update(cameraWorld, camera)`. `createAtmosphere`, `createClouds`, `createStars`, `createBeltField` |
| `lorville.mjs` | the showcase city's look (22.12): the wall, the giant tower's lights and name, steam, the metro train, traffic, people, billboards, the hall and the apartment with its lift (called by `places.mjs`) |
| `home.mjs` | the start of the day: waking on the bed, coffee, the apartment door, the lift (its colliders are the city frame's `dynamic` list; the car carries the body), the morning page of the wristband |
| `places.mjs` | `buildCity(layout)`, `buildStation(layout)`, `buildBeltStation(layout)`, `buildSettlement(layout)`: groups in the place frame plus walk colliders |
| `ship.mjs` | `buildShip()`: the universal ship, its interior, seat, MFD screens, cassette grid, landing gear; anchors and colliders in ship-local metres |
| `body.mjs` | the body on foot: walking, jumping, stairs, collisions against colliders, seat in/out |
| `devices.mjs` | MFD pages, wristband (Tab; its status light and peek), visor line, multitool |
| `hints.mjs` | the cockpit's context-key panel (learned keys fade, `localStorage`), the wristband nudge after 45 s idle on foot |
| `map.mjs` | `MapView`: the wristband's map in layers; scale `place` (a plan from the place data) now, `space` (the Star Map) later |
| `nav.mjs` | the map's pick, the target the waysigns and the visor lead to, arrival |
| `sound.mjs` | WebAudio: the terminals' hum, the volume setting |
| `main.mjs` | the loop, input, core calls, anchors, camera |

### Colliders for walking

`{type: 'box', min: [x,y,z], max: [x,y,z]}` in the group's local frame, axis
aligned; `{type: 'floor', min: [x,z], max: [x,z], y}` for walkable floors.
A walkable floor is also a box whose top is the floor.

## Ship (universal ship, probe numbers of ТЗ 04)

18 × 10 × 7 m (length × width × height). Ship-local frame, **−Z forward**
like three.js cameras: nose at z = −9, tail at
z = +9, +X starboard, +Y up, origin at the hull centre, landing gear bottom at
y = −3.5. Crew entrance at the front under the cockpit (a lowering stair);
cockpit at the front on the upper deck; cargo cassette of 6 SCU at the back
(door 2.9 × 1.6 m, floor 1 m above the ground when landed, two lanes of 3
cells, grid 2.5 × 3.75 m, height 1.6 m). 1 SCU is a 1.25 m cube.

## Core API (`MvpWorld`, wasm)

Rare calls return JSON strings; per-frame calls use typed arrays.

```
new MvpWorld(seed: u32)
bodies() -> JSON                       // [{id, name, center, radius, atmosphere}]
terrain(body: u32, dirs: Float64Array) -> Float64Array
    // dirs: 3n unit vectors from the body centre; returns 2n: height above
    // radius in metres (sea level 0; water where < 0), surface class
    // 0 water, 1 sand, 2 grass, 3 forest, 4 rock, 5 snow, 6 city, 7 regolith, 8 ice
places() -> JSON                        // frames and layouts (see below)
beacons() -> JSON                       // quantum destinations
ship() -> Float64Array                  // pose and state, layout in mvp.rs
step(input: Float64Array, dt: f64)      // flight input and world time (index 10: the space brake)
qt_select(dest: &str) -> JSON           // {ok, reason, distance_m, eta_s}
qt_engage() / qt_cancel() -> JSON
log() -> JSON                           // the quantum time log А/Б/В/Г
rocks_near(x, y, z, r) -> JSON
act(json) -> JSON                       // every action: {kind, actor_pos, ...}
state() -> JSON                         // money, items, cargo, jobs, time
```

The exact layouts are documented in `crates/cascade-web/src/mvp.rs`.

## Place data: one file for the core and the page

`crates/cascade-core/data/mvp-places.json` holds the layout of every place.
The core reads it at compile time (`include_str!`) for terrain flattening,
rivers, pads, solids and terminals; `places()` returns it with frames; the
page builds visuals from the same data. It is written by
`apps/mvp/tools/gen-places.mjs` (seeded, deterministic); never edit the JSON
by hand.

```
{
  "<place id>": {                      // city, station, belt_station, settlement
    "name": "…",                       // Russian name shown on devices
    "frame": {"origin": [x,y,z], "x": [..], "y": [..], "z": [..]},  // system frame
    "gravity": 9.81,                   // along −y of the frame
    "spawn": [x,y,z],                  // where a body wakes without a rent
    "pads": [{"id": "…", "center": [x,y,z], "size": [w, l], "name": "…"}],
    "solids": [{"id": "…", "kind": "…", "min": [x,y,z], "max": [x,y,z]}],
    "floors": [{"id": "…", "min": [x,z], "max": [x,z], "y": y}],
    "terminals": [{"id": "…", "kind": "contracts|cargo|refinery|bench|repair|shop|rent|dispatch",
                   "pos": [x,y,z], "facing": [x,y,z], "name": "…"}],
    "qt_arrival": [x,y,z],             // where a quantum jump to this place ends
    "river": [{"points": [[x,z], …], "width": w}],   // city only
    "flatten": {"radius": r, "blend": b, "height": h} // terrain flat at h within r
  }
}
```

All coordinates are in the place frame, metres, y up. `solids` block bodies
and ships; `floors` carry bodies. Big decorative masses that ships must not
fly through are solids too.
