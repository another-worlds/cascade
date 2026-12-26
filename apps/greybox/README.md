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

## Combat slice B: the orbit (`combat-orbital.html`)

A slice for a playtest, on branch `misha/slice-combat-orbital` (Миша, voice,
2026-12-16). It is one of two opposite readings of immersion in space combat;
the other, on branch `misha/slice-combat-arcade`, is combat through the body,
in a cockpit. The question both test: which one pulls you to play. A feel
prototype, not a design: nothing here talks to the core, the numbers are tuned
by hand.

Immersion through mechanics that behave the way you expect, in the manner of
Children of a Dead Earth. Two ships orbit one planet under honest two-body
gravity (one plane, kilometres and seconds). The engine changes the orbit; the
map shows where and when the paths meet. The gun reaches hundreds of
kilometres and its slugs fly for a minute or two, each one a body on its own
orbit; the target sees the volley and burns out of its way while it has fuel
for that. Missiles steer themselves over thousands of kilometres, and the
target's close defence shoots down a slow one. The enemy fires back the same
way: a volley is announced with its time to arrival, and a burn in any
direction lets it pass. You never see the enemy with your eyes: a mark on the
map, a speck in the telescope, numbers and a log. Three views: the strategic
map, a camera on a boom of your own ship, a telescope on the target. Time can
be sped up to ×500, never through a volley in flight.

After the first playtest (Миша, 2026-12-16):

- The telescope zooms from two degrees of sky down to the enemy hull: the
  wheel, two fingers, or + and − held; «цель» fits the hull in the frame.
- Time in a fight: without leave the clock is held to ×20 near the enemy and
  ×1 while shots fly. A fight is long, so the console offers a special
  permission for this fight: up to ×100, a burn up to ×20, and a volley at
  us drops the clock to ×5 instead of ×1. The permission lapses when the
  ships part.
- Thrust you can see: the hull turns toward the burn at about 40°/s with
  thrusters puffing, the plume breathes, exhaust leaves the nozzle, the
  engine lights the hull and rumbles; on the map an arrow shows each
  ship's burn and the orbit line redraws ten times a second while burning.
- A phone: the thrust is a pad of buttons to hold, the map and the
  telescope zoom with two fingers, and the console moves under the view
  in portrait (to the side in landscape) with the controls first.

The crew (Миша, 2026-12-16; for a computer, not a phone): the slice now
starts in first person. The captain of the «Вереск» wakes to the alarm in
the crew quarters, walks the corridor to the armoured capsule in the middle
of the ship, where three of the crew already sit (navigator, gunner,
engineer), and takes the raised commander's seat. From the seat:

- Tab gives the tactical console (the map, the cameras, the telescope as
  before) and back; the commander's own screen shows the fight in short.
- V turns the capsule's walls into one screen stitched from 125 hull
  cameras: the bridge seems to hang in space, with the own radiators, the
  ring and the guns around it and the target marked on the screen.
- A kinetic hit shakes the capsule, flickers the lights, knocks out the
  cameras on that side (their panel breaks into static, then goes dark
  with «НЕТ СИГНАЛА») and sets the hull burning there for half a minute.
  Enemy hits do it for real; H plays a drill hit that costs no hull.
- The crew speak the log in subtitles. On a touch screen the slice skips
  straight to the tactical console.

### The sensors, the point defence and the scenario

After the second playtest the capsule grew into a real combat information
centre:

- **The tactical table.** The seats stand in an arc behind a holographic
  table at the front of the capsule; the whole crew faces it and the ship's
  nose, so thrust presses them into their seats. The table shows the fight
  from above: the planet, both orbits, the ships, missiles (ours amber, theirs
  red and pulsing), volleys and the next pass, turned so that the own ship is
  on the commander's side.
- **Callouts on the camera walls.** In glass mode every tracked object gets a
  bracket and a cut from the hull camera that sees it: radar far off, heat at
  middle range, optics close (the thresholds differ for a ship, a missile
  burning or coasting, and a volley). The most dangerous object gets a full
  window: the picture, its numbers (range, closing, time to arrival, fuel,
  point defence state) and an X-ray breakdown of what it is. Several missiles
  close together read «ВНИМАНИЕ: ГРУППА РАКЕТ ×N».
- **Point defence on both ships.** Lasers hold a missile from 250 km and
  burn it slowly; inside 40 km the guns open up, with tracers led onto the
  missile. The enemy now fires missiles too: a group of three when in reach,
  then one at a time.
- **Sensor fusion.** When twelve or more cameras are lost, the computer
  fills their panels with a reconstruction from radar, lidar and heat (a grid
  with the corvet drawn as a wire hull); its confidence falls with the damage.
- **The intercom** plays an English alarm («Alert. All hands to battle
  stations»), generated once with a speech model and passed through a radio
  filter with hiss, crackle and dropouts.
- **The scenario «Внезапная атака»** (first button of the start card). The
  player is the junior sensor operator, not the captain: the alarm, the walk
  to the capsule, then the corvet appears 300 km ahead, in front of the
  eyes (at first it was behind, and our own hull stood between the eye and
  the fight). The player has small
  jobs (walls to cameras, confirm a track with F); the crew fight. A volley
  hits the ship, the second slug passes through the capsule above the crew,
  molten metal hangs along its path; the captain burns the engine and the
  drops drift aft and set on the wall. Then a group of missiles: lasers, then
  guns. Last, our own volley ends the corvet.

After the third playtest:

- **Voices.** The crew speak: about forty lines made once with ElevenLabs
  voices (through Higgsfield) and kept inside the page as small mp3 files.
  Rough male voices for the captain Руденко and the engineer Ося, a male
  gunner Тимур, a female navigator Ким, and the player-operator's own lines
  («Захват подтверждаю»). They play one at a time through a light radio
  filter, and the subtitle shows while the line plays; the short calls of a
  fight («Ракеты противника!», «Лазер взял ракету», «Сбили!») follow the log.
- **The scope.** In the scenario a large window at the top left shows the
  one object the fight is about: the corvet in the telescope, a missile under
  the point defence seen from the side (rebuilt from radar and lidar, so the
  beams and the tracers show), the wreck in the heat camera. The eye turns to
  it by itself unless the mouse moved in the last seconds.
- **The kill.** A hit that ends the corvet no longer just removes it: the
  slugs go through the hull, it splits into five pieces that drift and turn,
  the stern breaks away, the reactor flashes, then the pieces cool until the
  heat camera loses them («ТЕПЛОВОЙ СЛЕД ПОТЕРЯН»). The crew close the task
  («Задача выполнена. Отбой боевой тревоги. Продолжаем курс.») and only then
  the end card comes. This works in free play too.
- **The briefing film** (first button). About a minute, made in the engine
  for a future interactive video: the mission on the map, one long move down
  to the «Вереск» and around it with tags on its systems, the corvet, then a
  model of the fight: the corvet fires, our hull takes hits from outside, the
  same seen from the sensor seat; the title; then the scenario starts. Space
  skips it. With the box ticked the film records itself to a `.webm` file
  with its sound (the picture and the interface, 1280 × 720).

After the fourth playtest (Миша, voice, 2026-12-17):

- **American voices.** All 46 lines were made again in American English with
  an expressive speech model (ElevenLabs v4 through Higgsfield): a low, calm
  captain, a fast navigator, a gunner, an engineer and the operator, each a
  different voice, spoken as in the middle of a fight. The Russian audio is
  gone; the subtitles stay Russian. Each line opens and closes with a breath
  of static, runs over a thin hiss and has a short room behind it.
- **Music.** One instrumental track (generated once, kept in the page as an
  mp3) plays under the film and, quietly, under the fight; it drops under
  every spoken line.
- **Ships.** The two hulls differ: the frigate «Вереск» is round, with two
  flat radiators, a ring, missile silos on the back and a sensor mast; the
  corvet is faceted, with swept radiators, two tanks and flank launchers.
  Both carry small working parts in the manner of Children of a Dead Earth:
  a laser dome of the point defence, a close-in gun, the main gun in the
  nose. The beams and the tracers of the point defence start at those parts.
- **The window follows the aim.** The large scope at the top left is gone.
  Look at a mark and its window grows: the picture, the numbers, the X-ray
  and, under them, a **tactical camera**: a side view rebuilt from radar and
  lidar that shows our ship on the left, the object on the right, the range
  and the closing speed between them and the planet's edge below.
- **Groups.** Marks that stand within 80 px of each other on the wall join
  into one window (missiles and the corvet that fired them, the corvet and
  our volley): one header, the pictures side by side, one table, one
  tactical camera for the whole group. They part again at 124 px.
- **The table.** The holotable is level, with the orbit map on its glass
  in the ship's frame and a tilted plot above it: range rings that scale to
  the fight, the reach of the lasers (250 km) and of the guns (40 km), both
  ships, the line of sight, the relative velocity, missiles with their
  tracks, volleys with their miss distance, the planet's limb. Four cards
  around it give our ship, the target, the threats and the orbit in numbers.
- **The briefing film, again** (first button), now in the manner of a staff
  briefing video and 87 s long: black space, the hulls lit white, thin tags,
  a clock, the captain's words as subtitles in « << … >> ». One unbroken move
  of the camera: the order types itself out; the orbit on a grid with the
  station the corvet is after; down to the «Вереск» and around it, part by
  part; along the line of sight; around the corvet, with its heat picture;
  up to the plan of the fight, drawn step by step on a 50 km grid; down
  through the hull into the operator's seat, in colour. The film is the
  source for a later pass through a video model, so its frames are kept
  clean: one object, one tag, no noise.
- **The stage** (the row of buttons at the foot of the start card). Six
  directed shots of 24 s each, with no interface at all, made as sources
  for a video model: `burn` (the «Вереск» turns and lights its engine),
  `launch` (the corvet fires four missiles, then its gun), `pd` (lasers,
  then guns, stop four incoming missiles), `gun` (five shots of the main
  gun and the far hits), `kill` (the corvet is shot through and breaks up)
  and `capsule` (the slug goes through the crew's capsule). One slow move
  of the camera in each, one hard sun with a dim blue fill, the planet's
  limb kept in the frame; flashes and thruster puffs are soft sprites, so
  that a frame reads as a plain picture. <kbd>Esc</kbd> leaves a shot.

`__orbital.frames(seconds)` plays frames by hand for checks in a hidden tab;
`__orbital.crew` has `pierce`, `scn`, `confirm`, `fusion`, `drops`, `salvo`,
`wreck`, `voice`, `scope` (what the aimed window shows), `groups`, `table`
and `gaze`; `__orbital.cine` starts, skips and reads the film;
`__orbital.stage` has `list()`, `start(id, loop)`, `state()` and `stop()`
for the directed shots.

Run it: `sh apps/greybox/build.sh`, then serve `apps/greybox/dist` (for
example `python -m http.server -d apps/greybox/dist 8012`) and open
`http://localhost:8012/combat-orbital.html`. The keys are on the start card.

`window.__orbital.simulate(seconds, {thrust})`, `.fire()` and `.missile()`
drive the fight for a check without a hand on the keys.
