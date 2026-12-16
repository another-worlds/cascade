# Checkpoints

Status words: **done**, **next**, **later**, **decision needed**.

Each checkpoint ends with something that outside people can see.

## Track 3: simulation in 2D (full architecture, little content)

The 2D view is a window into the core, for debugging and showings. It is not
a separate game (ADR 0009).

| # | Checkpoint | Status | What to show |
| --- | --- | --- | --- |
| 3.1 | Collapse and expand keep dry mass, water and energy exact. 10 000 cycles change nothing. Any history gives the same world, whatever was expanded and when. | **done**, 2026-12-08, on the demo farm (10 kinds, 18 nodes, 4 levels) | `cargo run --example water_farm` in a terminal. A visual version comes with 3.3 |
| 3.2 | The wave upward: a part change moves the ratings, then the prices in the settlement | **done**, 2026-12-09, on a settlement of 120 farms, a city core and ice haulers (ADR 0007) | `cargo run --release --example water_market`: one 98 % membrane lowers the water price; the same design on every farm makes water 43 % cheaper. A visual version comes with 3.3 |
| 3.3 | 2D view in a browser: zoom from a part to the star system, with a link to share | **next**. The first screen is done, 2026-12-09: the settlement, from one membrane up to the water price, on the real core in WebAssembly. Still to do: zoom above the settlement | The page «Ферма и рынок»: https://claude.ai/artifact/Enm1hsNjGJ8GxJoZfvj3NX (private until shared). Build: `sh apps/sim2d/build.sh` |
| 3.4 | Three axes in one world: things, places, people and power | later | |
| 3.5 | Time and haulage: a clock, loads on the road, a price with inertia, higher actors who change their goals. A repair is a small, late push | **done**, 2026-12-10 (ADR 0008), in main after Alex's go | `cargo run --release --example water_time`; the page `apps/sim2d/time.html` «Ферма и рынок: время и перевозки» |

## Stage 1: the grey prototype

The first stage shown to the investor on 11 Dec 2026: checkpoints 1.0 and
2.1–2.5, then a playtest with five players. Target: 3 months from the start,
8 weeks of work and 4 weeks of reserve.

| Weeks | Checkpoints |
| --- | --- |
| 1 | 1.0 the test bench; the greybox in the browser on the core (ADR 0010). **Done** on 11 Dec: 2.1 |
| 2 | 2.1 the metrics gym |
| 3–4 | 2.2 the kit of grey modules, 2.3 the port |
| 5–6 | 2.4 the seamless zoom |
| 7–8 | 2.5 the first minute |
| 9–12 | reserve, builds for showings, the playtest, fixes |

## Track 1: foundation (scale)

| # | Checkpoint | Status |
| --- | --- | --- |
| 1.0 | One test bench: each module alone, and all together with headless bots under load. Invariants every tick, the same inputs give the same world, time budgets fail CI (ADR 0009) | next |
| 1.1 | Two servers pass write authority for one entity without loss | later |
| 1.2 | Regions split and merge by load | later |
| 1.3 | Under load, time slows down before a region splits | later |

## Track 2: the game in grey 3D

The main project. First a greybox without art, connected to the real core;
art comes after the grey works (ADR 0009). The greybox runs in the browser on
three.js; Godot stays an option for the full client (ADR 0010).

| # | Checkpoint | Status |
| --- | --- | --- |
| 2.0 | Choose the engine for the scene | **done**, 2026-12-09: Godot 4 (ADR 0006). 2026-12-11: the greybox stage runs in the browser on three.js (ADR 0010) |
| 2.1 | A metrics gym: human scale, doors, stairs, walk and jump. Double precision. Passports come from the core | **done**, 2026-12-11 (ADR 0010): a workshop 120 m up in a city to the horizon, a test hall, the purifier from the real core opens into parts; six metric tests pass in a headless browser. The page «Серый прототип Каскада»: https://claude.ai/artifact/3FUZJDkr8v7kZtT84JHfLb (private until shared). Build: `sh apps/greybox/build.sh` |
| 2.2 | A kit of grey standard modules on one grid, each a kind with a passport | next. 2026-12-11, ahead of plan: the tutorial scene «Первый день» in grey, from the hab to the first flight. Version 2 after Alex's review: an interactive hab, a procedural megacity (ADR 0012), a giant atrium, a 20 m ship repaired outside and inside, a full hangar. The page: https://claude.ai/artifact/M54yaZ7kHkvvd3E28e8kRo. Version 3 done, 2026-12-12 (ADR 0013): night, a bottomless city, a dense block around the hab, our tower with an outside lift and a hub, the metro to the spaceport, a 12 m ship in a 20 × 14 m booth, modules opened on the bench, timing on the end card. Waits for Alex's review. 2026-12-12, on a branch: a lighter frame (ADR 0014): the city in tiles, levels of detail by size on screen, the 3D at a fixed 1080p |
| 2.3 | A port assembled from the kit | later |
| 2.4 | A seamless zoom from first person to the settlement view and back | **stage А done**, closed by Alex on 2026-12-15 (PRs #18–#39, #43): the whole loop in one world on the core, from the hab to station ST-400 and back, checked by the route bot in CI; the interface on devices (BODY-3), the frame budget confirmed and enforced. The day now flies «Стриж» from Hangar Т-3 (#87–#92, ADR 0041–0046): one core with the hall, the module swap by hand, the preflight check on the ship's screen, the port dispatcher's radio, the mechanic for 450 кр. Alex's rulings of vision decision 10 are in (#100–#105, ADR 0047, 0049, 0050): the ship flies without a check when all is well, wear is a history of events, the first day's bay is an ordinary port (no bolts, no breaker, a magnetic pull-in; the manual swap is the frontier), the freight lift in 5 s, S-12 written off. Next: the bench screen (deferred, optional), then stage Б on Alex's word. Plan and result: [plans/greybox-end.md](plans/greybox-end.md). Page: https://another-worlds.github.io/cascade/greybox/ |
| 2.5 | The first minute: wake up, take apart the first thing | later |

## Next steps for the core

- Ratings that also go top-down, so that a planet need not make its parts
  to know its passport.
- A fact that settles long `pending` lists of nodes that stay collapsed.
- A faster `World::apply` that does not copy the tree.
- Bounds on prices, and prices for more goods than water.
- A cost map for balance: outer and inner costs in one unit (ADR 0011).

## Plan: «Первый день», version 3 (Alex's review, 2026-12-11)

Decided by Alex:

- Night. No roads anywhere: the ground level is the lower city, and only
  air-traffic lanes move.
- Our tower is much taller, and the city is taller overall. Towers mostly on a
  wide foundation, with small details on them, and links between towers.
- The hab stays as it is. The lift runs on the outside of the tower, with a
  view of the city.
- The hub of our tower is in the middle of it, not at the bottom. An open
  metro line leaves from deep inside the building and runs across the city
  to the spaceport. The workshop is at the spaceport.
- The booth and the ship are compact again; the character walks faster.
- On the bench a module can be opened to see its inside: wiring and parts,
  each module modelled on a real-world prototype.

Industry practice we add at the greybox stage:

- A lighting pass in the order of Robert Yang's GDC 2018 talk: global light
  for the mood, then lights along the critical path, then set pieces.
- Show the route before the player takes it: from the hab window the metro
  line and the spaceport beacon are visible.
- Layers of haze between levels, and colour that shifts with distance, so
  depth reads at night.
- People for scale in every new area.
- A target time for each part of the route, and timing in the page itself,
  shown on the end card, so playtests measure the pacing.

Status: all four steps done on 2026-12-12 (ADR 0013).

Order: 1) night, lighting pass, compact booth and ship, faster walk;
2) the city: taller, no roads, details and links; 3) the route: taller
tower, outside lift, the hub in the middle, the metro to the spaceport;
4) modules opened on the bench. Each step ends with a version for Alex.
