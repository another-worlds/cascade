# 0010. The greybox runs in the browser

Status: accepted, 2026-12-11. Alex asked for this approach; the technical
choices are Claude's.

## Context

On 11 Dec 2026 Alex said: put the work into parts of the architecture that
stay, not into parts of the scene, because artists and designers will make
the look later. Make a vertical slice with some breadth: a small room with
doors in a huge city, so that the scale of the world is felt at once. Make it
now, in a browser with WebGL, with very light assets (tens or hundreds of
KB), in less than a week. The look goes on top later.

ADR 0006 chose Godot 4 for the 3D scene, and ADR 0009 made the grey 3D the
main project. A Godot client needs an install or a large web export, its own
build in CI, and a double-precision build with its own export templates.
The 2D pages already run the real core in a browser.

## Decision

1. **The greybox stage runs in the browser**: three.js 0.186.1 on WebGL, and
   the same core in WebAssembly as the 2D pages (`crates/cascade-web`). It
   opens by a link, on a computer or a phone. The code is in `apps/greybox`.
2. **What stays, and what is temporary.**
   - Stays: the core and its passports; the player metrics as numbers with
     tests; the rule that a thing opens in place into its parts from the
     core; a label (испытано, рассчитано, заявлено) on every number shown,
     the backdrop included; real scale in metres with 64-bit positions; the
     test hook.
   - Temporary: meshes, materials, the layout of the room, the city
     generator. Art replaces them without a change to the rules above.
3. **Metrics** (`apps/greybox/index.html`, the top of the script): a person
   is 1.8 m tall with the eyes at 1.65 m and 0.6 m wide; a step up is at
   most 0.36 m; a jump lifts the feet 0.59 m; walk 2.0 m/s, run 4.6 m/s.
   Doors are 0.9 × 2.1 m, stair rises 18 cm on 28 cm treads.
4. **Scale.** The workshop is 120 m above the street. The city has 3 215
   towers in blocks of 200 m out to 14 km (95 of them over 600 m), five
   arcologies of 1.7 to 2.8 km, cars on the streets, a landing ring, and a
   lift to a station 16 km up, 22 km away. Positions are JavaScript numbers, which are 64-bit
   (ADR 0003). three.js multiplies each object's matrix by the camera's on
   the CPU in 64 bits and only then sends 32-bit numbers to the GPU, so every
   object is drawn relative to the camera. A logarithmic depth buffer holds
   5 cm to 80 km in one pass.
5. **Size.** Only the parts of three.js that the page uses are bundled
   (`three-entry.js`, esbuild). There are no asset files: the grid and the
   street textures are drawn by code. The page, three.js and the core are
   959 KB, 263 KB gzipped. `build.sh` fails when the page uses a part of
   three.js that the bundle does not export.
6. **Tests.** The player and the doors step at a fixed 60 Hz without
   drawing (`__greybox.simulate`), so a headless browser checks the metrics
   whatever its frame rate: walk through the door, the window holds, step up
   25 cm, jump onto 50 cm but not onto 75 cm, climb the stairs to 1.44 m, pass
   the 0.8 m doorway. On 11 Dec they all pass in headless Chromium (WebGL on
   SwiftShader). They join the test bench in CI with checkpoint 1.0.
7. **Godot stays an option** for the full client: when the scene needs more
   than a browser gives (heavy art, streaming of large content, consoles).
   Nothing above depends on the engine: the engine only draws (ADR 0001).

## Proven by

- A fixed simulation step, separate from the frame rate, makes a simulation
  repeatable and testable
  ([Glenn Fiedler, Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/)).
- Large worlds keep 64-bit positions on the CPU and draw relative to the
  camera with 32-bit numbers on the GPU: Unreal Engine 5
  ([Large World Coordinates](https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-in-unreal-engine-5))
  and Godot
  ([large world coordinates](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html)).
- A logarithmic depth buffer draws objects from centimetres to thousands of
  kilometres in one scene
  ([three.js example](https://threejs.org/examples/#webgl_camera_logarithmicdepthbuffer)).
- Greybox first, art after: proof, graybox, build-out and polish for each
  modular kit (Skyrim, ADR 0009).

## Cost

- A browser gives less GPU power and memory than a native client. For a grey
  scene this does not matter; for full art it may.
- The scene code is JavaScript, not Rust. The rules of the world stay in the
  Rust core, so only drawing and input are in JavaScript.
- Pointer lock may not work inside some frames. Then the view turns when you
  drag with the mouse.

## Not yet

- The kit modules (floor, door, bench) have passports in the page, labelled
  «заявлено». In checkpoint 2.2 they become kinds in the core's catalog.
- The metric tests run by hand with Playwright. CI runs them with 1.0.
- Flight to the station, and the seamless zoom (2.4).
