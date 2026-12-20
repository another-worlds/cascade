# Fresh screenshots: cargo, fps3, weapons v2 (2026-12-16)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/critique-2026-12-16/shots/REPORT.md`. The critique of three slices of 16 December. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Fresh screenshots: cargo, fps3, weapons v2 (2026-12-16) (полный текст)

Headless Chromium, WebGL2 on SwiftShader (software rendering), 1600x900. Every perf number below is relative only: SwiftShader runs at about 0.5–2 fps, so absolute frame times mean nothing. Draw calls and triangles are counted across every pass in a frame, PiP passes included.

## Setup that worked

1. `cd /home/user/shots-tool && npm i @sparticuz/chromium puppeteer-core`, with Node from /opt/node22/bin. The install succeeded.
2. Static server (`serve.js`) for `/mnt/project-files/cascade/slices` on 127.0.0.1:8765.
3. Launch (`common.js`): `require('@sparticuz/chromium').default`, which needs `.default`. Use `chromium.args` minus `--disable-gpu`, `--use-gl*`, `--use-angle*`, `--single-process` and `--in-process-gpu`, plus `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. The renderer reports "ANGLE (SwiftShader Vulkan)" with WebGL2.
4. Hooks used:
   - **cargo:** `#cp=<checkpoint>&dev` gives `window.__dev`. Seat free-look via `CK.rmb` and `P.look`. `__dev.act('tb')` lifts the tractor-beam load.
   - **fps3:** `window.fps`: tp, look, key, mouse, give, S, PIP, K.renderer.
   - **weapons:** `window.__SLICE`. Pointer lock is stubbed to `pointerlockerror`, which gives free-cursor mode the way test/browserish.js does.
   - **free camera:** a patch on `renderer.render` overrides the main camera for overview shots (INJECT_FC). Where the page does not expose its renderer, a `window.THREE` trap captures it.
   - **fps3 framing:** fps3 shots are element screenshots of `#stage`. The page scrolls and the stage is 84vh, so the shots are 1600x756.
5. Scripts: `/home/user/shots-tool/*.js`. Raw data: `../cargo_data*.json`, `../fps3_data.json`, `../weapons_data*.json`, `../fpsref_data.json`.

## Perf and console

| Slice / point | Load | Calls/frame | Tris/frame | Geos / tex / programs | Median frame (SwiftShader) | Console |
|---|---|---|---|---|---|---|
| cargo, corr | 5.8 s | 275 | 36k | 562 / 107 / 67 | 340 ms | clean |
| cargo, approach (space) | 6.1 s | 260 | 38k | 237 / 36 / 48 | 607 ms | clean |
| cargo, unload (port) | 8.6 s | **697** | 57k | 425 / 96 / 40 | 1250 ms | clean |
| fps3, cargo zone | **11.2 s** | n/a (see note) | n/a | **2378** / 95 / 48 | 2.4–5.6 s | **25 warnings** |
| fps (v1 ref) | 2.9 s | 220 | 17k | 492 / 23 / 13 | 667 ms | clean |
| fps2 (ref) | 4.4 s | 276 | 31k | 568 / 34 / 23 | 1653 ms | clean |
| weapons, entry | 6.1 s | **526** | 10k | 475 / 59 / 14 | 2.8 s | clean |
| weapons, bench | — | 450 | 10.6k | 700 / 73 / 15 | 4.3 s | clean |

- **fps3 console:**
  - 20 copies of `Canvas2D: Multiple readback operations using getImageData are faster with willReadFrequently`. Some screen or texture canvas is read back every frame.
  - 5 copies of `GL_INVALID_FRAMEBUFFER_OPERATION: glDrawElements: Framebuffer is incomplete: Attachment has zero size`. A render target, most likely an idle PiP or scope RT, is drawn into at 0x0. This is a real bug and wastes a pass.
- **fps3 perf counters:** the game's own perf module resets `renderer.info` itself, so external per-frame counters read 0. Its internal stats show the last pass as calls 1 / tris 2, which is the post quad. Internal: baked 304, merged 92 from 1113 meshes, 24 lamps (8 lit), pixel ratio auto-dropped to 0.85, giving 1360x642 internal resolution.
- **Program count:** cargo compiles 40–67 shader programs against 14–15 in weapons. Material variety is not shared.
- **Weapons draw calls:** 526 calls for only 10k triangles. Batching is poor: many tiny primitive meshes.
- **fps3 versus the references:** fps3 has 4–5x the geometry count and a load time about 4x longer than fps v1.

## cargo (`slices/cargo/index.html`)

| File | View | What is visible / broken |
|---|---|---|
| cargo_cockpit_dock_unpowered.png | Cockpit forward, docked, unpowered | MFDs are black slabs. The glareshield is a flat grey stone-textured slab with no material break. |
| cargo_cockpit_panel_unpowered.png | Instrument panel, unpowered | Black boxes plus a flat yellow charm disc. Nothing reads as an instrument. |
| cargo_cockpit_panel_powered.png | Instrument panel, powered | NAV, cargo and comms MFDs are readable. The camera-feed panel is angled away. |
| cargo_cockpit_space_forward.png | Cockpit forward in space | The holo HUD on the windshield is readable. The lower MFDs are cut off by the bottom keys bar. |
| cargo_cockpit_side_screens.png | Side screens | Comms MFD, a left button field and a hanging photo card. |
| cargo_cockpit_mfd_zoom.png | MFD zoomed in | Crisp canvas text. The nav screen shows 0,0 m/s. |
| cargo_space_exterior_ship.png | Ship exterior in space | The ship reads as a dark box with blue engines against a ringed planet and beacons. |
| cargo_space_approach_station.png | Approach to "Ковш" | Low-poly faceted asteroid station with the HUD reticle. |
| cargo_port_station_exterior.png | Port station exterior | A faceted rock with a ring gate. |
| cargo_port_hangar_walk.png | Walking in the port hangar | Engine nacelles, a cart, an NPC, wall boards and the e-waybill in hand. The floor is overexposed and blotchy. |
| cargo_port_dock_overview.png | Port hangar, free cam | Dollhouse cutaway. The sign "КОВШ · ПОРТ" is clipped at both ends ("ОВШ · ПОР"). |
| cargo_port_sign.png | Sign close-up | Confirms the clipped sign text: the canvas is narrower than the string. |
| cargo_screen_port_terminal.png | Port terminal zoom | Crisp and readable. |
| cargo_screen_hub_board.png | Hub board from 6 m | Crisp, but a vertical pillar or cable crosses the board. |
| cargo_screen_dock_console.png | Dock console zoom | Crisp. |
| cargo_hub_dock_overview.png | Home hub dock, free cam | Ship, crane and spotlight cones. The floor texture is noisy and blotchy. |
| cargo_hold_interior.png | Cargo hold with crates | Huge dark containers with unlit faces and faint oversized decals. The yellow rails are flat. |
| cargo_interior_corridor_to_cockpit.png | Ship interior corridor | Beige panels, a planet poster, a crate-textured box. Flat cream lighting with no contrast. |
| cargo_interior_walk_from_seat.png | Interior from the seat | Same flat look as the corridor. |
| cargo_tractor_beam_aim.png | Tractor beam aimed | Four containers, A114–A117, labelled. |
| cargo_tractor_beam_lift.png | Tractor beam lift | The platform turns translucent with a green outline box. There is no beam volume or particles; it reads as a debug gizmo. |

**Most visible problems (cargo)**
1. Almost everything is unbevelled box primitives: ship, containers, cockpit panels. The ship's silhouette reads as a crate.
2. Lighting: floors are overexposed and blotchy (hangar, hub), while interiors are flat cream with no contrast or shadow. Container side faces are nearly black.
3. The HUD keys bar overlaps the lower cockpit MFDs, the exact screens the player needs.
4. Sign text is clipped ("КОВШ · ПОРТ"). Geometry sits in front of the hub board.
5. The tractor beam has no visual beam. It is just a green wireframe box.
6. On the positive side, the in-world canvas screens (MFDs, terminals, boards) are consistently crisp and readable. They are the strongest asset.

## fps3 (`slices/fps3/`; fps and fps2 for reference)

The other session's `slices/fps3/shots/` now holds 44 files, iterations a–d at 1280x757: armory, each weapon hip and ADS, wrist and wrist_zoom, mod and tech terminals, cargo, techbay. I viewed d_carbine_hip, c_wrist_zoom and c_armory; they match what I see. The shots below are my own.

| File | View | What is visible / broken |
|---|---|---|
| fps3_start_screen.png | Title/start | Start overlay. |
| fps3_wake_med.png | Wake-up in medbay | The camera faces the ceiling during the wake animation. |
| fps3_armory.png | Armory | Weapon display cases and crates. Light bloom is strong and blows out the cases. |
| fps3_pistol_hip / _ads | Pistol | Blocky model. In ADS the slide fills the lower centre. |
| fps3_carbine_hip / _ads | Carbine ЛК-2 | The reflex sight renders its PiP well in ADS. At the hip the gun fills the right third of the screen. |
| fps3_smg_hip / _ads | SMG | Holo sight PiP works. Same blocky look. |
| fps3_shotgun_hip / _ads | Shotgun Д-12 | ADS: the receiver is a huge grey slab covering the lower half of the screen; it is unclear what to aim through. |
| fps3_rail_hip / _ads | Rail Р-5 | The 4x scope tube is low-poly and visibly faceted. The hip scope lens is a flat teal disc. |
| fps3_sniper_hip / _ads | Sniper В-14 | ADS: the 8x digital scope sits in a big black box covering about 35% of the screen. The image is offset and the inner bevel shows. |
| fps3_terminal_mod_approach / _zoom | Mod terminal | Crisp, readable canvas UI. The HUD objective overlaps the top of the screen. |
| fps3_terminal_tech_approach / _zoom | Tech terminal | Crisp, readable. |
| fps3_terminal_monitor_approach / _zoom | Camera monitor | CRT-styled feed of the cargo hold. Good. |
| fps3_wrist_up.png | Wrist raised | The wrist screen is tiny and unreadable, the subtitles sit on top of it, and a raider head clips right beside the player. |
| fps3_wrist_zoom.png | Wrist zoomed (F) | Body/ammo/map screen is readable. The three subtitle lines lie across the middle of the wrist screen. The wrist housing is a plain grey box, and a big white unlit slab fills the left third. |
| fps3_corridor.png | Corridor to cargo | Good depth: panels, ceiling lights, a raider at the end. The left wall is a featureless grey plane right at the camera. Three subtitle lines stack in the centre of the screen. |
| fps3_enemy_cargo.png | Cargo hold, enemies | Strongest shot: textured containers, a window onto the planet, catwalk, a body with a blood pool. Raiders are small, purple and blocky. One crate's lamp blows out to white. |
| fps3_enemy_cargo_ads.png | Same, carbine ADS | The sight PiP shows the enemy with a hit ring. White lightning-arc FX run across the gun. A red damage arc appears. "Щит пробит" toast. |
| fps3_enemy_firing.png | Firing at a raider | Same framing as ADS. The arc FX dominates the frame. The shield went to 0 and armour to 85%. |

**Reference:**

| File | View | What is visible / broken |
|---|---|---|
| fps_ref_corridor / fps_ref_cargo_enemy | v1 | Dark noisy concrete textures. The HUD has an ammo counter "30/30", a body doll and a medicine line. |
| fps2_ref_corridor / fps2_ref_cargo_enemy | v2 | Same rooms with better bloom and dust. The ammo/body HUD is gone. |

fps3 clearly improves materials: panelled walls, tread floors, labelled containers and signage.

**Most visible problems (fps3)**
1. Viewmodels are untextured, unbevelled box primitives. Next to the now well-textured environment they look like placeholders. They are also too big: the shotgun and sniper ADS cover 35–50% of the screen, and the sniper scope box is offset.
2. Subtitles stack 2–3 lines in the middle of the screen, over the crosshair and over the wrist screen. They have no position rule or fade.
3. The objective stays stuck on "Возьми оружие и медицину" (here because weapons were given by hook; worth checking that the real pickup advances it). The objective box overlaps terminal screens.
4. There is no ammo counter on the HUD (v1 had one). Only the weapon name shows, low-contrast, at the bottom right.
5. Bloom and blow-out: lamps and crate highlights clip to pure white, and the armory cases glare.
6. A dark band about 25 px tall sits at the top of every fps3 stage shot.
7. Technical: a zero-size framebuffer is drawn into, readbacks are missing `willReadFrequently`, 2378 geometries and an 11 s load.

## weapons v2 (`slices/weapons/v2/page/index.html`)

| File | View | What is visible / broken |
|---|---|---|
| weapons_start_screen.png | Start | Start overlay. |
| weapons_entry_view.png | Entry view | Cluttered workshop. Signs are partly hidden behind struts ("ОР ЖЕЙНАЯ МАСТЕРС АЯ"). A big bright light blob on the floor. |
| weapons_workshop_overview.png | Workshop, free cam | Teal room with beams. |
| weapons_proof_area_overview.png | Proof area and firing-line doorway | Proof chamber and press are plain dark boxes. The doorway sign "ОГНЕВОЙ РУБЕЖ" reads well. |
| weapons_ship_cradle_overview.png | Ship-weapon cradle bay | Best overview: orange gantry, "ЛОЖЕМЕНТ" plinth, coil-gun lathe and boards. The boards' small text is unreadable at this distance. |
| weapons_machine_panel_mill.png / _lathe_barrel.png | Machine panels | Clean modal panels with clear choices. |
| weapons_bench_tray.png | Bench with tray | Vise and a blown-out white mat. The vise-base texture is noisy. |
| weapons_bench_part_in_hand_rings.png | Part in hand, socket rings | Socket-ring highlight is visible. |
| weapons_bench_mid_assembly.png | Mid-assembly | Gun built from primitive boxes. The left info panel plus the course card cover about 45% of the screen. |
| weapons_bench_assembled.png | Assembled | Same framing. The keys box overlaps the bottom of the info panel. |
| weapons_bench_exploded.png | Exploded view (V) | Modest spread; parts barely separate. |
| weapons_bench_screw_pip_lens.png | Screw PiP with torque gauge | The lens PiP works, but its label is clipped at the right edge and the gauge is partly off-screen. |
| weapons_range_firing_line.png | Firing line | The stand board is clipped at the top and overlaps the toolbar. The plate-cam PiP works. |
| weapons_range_test_fire_pip.png | Test fire with plate PiP | Hit visible on the plate cam. |
| weapons_range_ads.png | RMB on the range | Identical to hip: the pistol has no optic, so there is no aim view. |
| weapons_range_after_5_shots.png | Stand result | The board shows predicted against measured (457 vs 456 m/s) and the grouping. The board's top rows sit under the toolbar. The say-line's left words fade into the gradient. |
| weapons_proof_chamber.png | Proof chamber, first run | Camera jammed against a wall. The run had fired only 4 of 5 shots, hence "Камера пуста". |
| weapons_proof_firing.png | 125% proof shot | The slow-motion PiP "Камера пробы · замедление" is an empty grey frame. The player's view is a dark box filling the left half of the screen. |
| weapons_proof_stamped.png | After stamping | "Клеймо СТ-К-0001" line. The pistol in hand is visible. The dark box still fills the left of the view. |
| weapons_ledger_passports.png | Ledger / passports (J) | Clean modal. |

**Most visible problems (weapons)**
1. HUD crowding: the course card on the right, the info panel and minimap on the left, the keys box and the say-line leave about 50% of the screen for the 3D view. Elements overlap: the keys box sits over the info panel, "В руке" sits behind the keys, and the stand board sits under the toolbar.
2. The course card is stale. It stays on "Урок 1, шаг 5" through assembly, range, proof and stamp.
3. The proof slow-motion PiP renders nothing (grey). The proof and stamp camera framing puts the chamber box right against the lens.
4. Gun and machines are primitive boxes. The white mat and floor light blobs blow out.
5. Draw-call efficiency: 450–526 calls for about 10k triangles.
6. The say-line's left-fade gradient eats the first words.
7. On the positive side, the full loop ran clean: mill → lathe → bench → range (0.2% prediction error) → proof 125% → stamp. Machine panels and the ledger are tidy.

## Not reached / caveats

- **weapons:**
  - There is no ADS or scope view: the pistol has no optic, and Z only works with an optic.
  - The ship-weapon assembly was not built; only the cradle bay overview was shot.
- **fps3:**
  - Real per-frame draw calls cannot be read from outside, because the game resets `renderer.info`.
  - Weapons were granted by hook, so the objective text is not representative.
- **cargo:**
  - The hold interior was shot only at the "load" checkpoint.
  - Every SwiftShader frame time is relative only.
