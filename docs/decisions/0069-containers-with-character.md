# 0069. Containers with character: one size, seven ways to handle it (Тара с характером: один размер, семь способов обращения)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The code is `crates/cascade-core/src/mvp/region/tare.rs` with `tare/hand.rs`, the
numbers are in `data/mvp-tare.json`; on the page `src/region/tare.mjs`, `tare/*`
and `net/crates.mjs`.

## Context

The district has 15 goods, and until now one container: three looks that behaved
the same in the hands. Alex asked for several kinds of ores, cargo, containers,
and for everything to be physical. The network of ADR 0060 counts whole units,
one unit fills one cell, and trucks, loaders and stocks stand on that. So the
character of a cargo cannot be its size.

What other games and real freight do, and what is taken from them:

- Star Citizen keeps one corner size for all boxes and tells them apart by what
  is inside ([container](https://starcitizen.tools/Container),
  [cargo interaction notes](https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction));
  its Quantainium gets worse with time and blows and warns before it goes off
  ([source](https://starcitizen.tools/Quantainium_(Raw))).
- Death Stranding pays by the state of the cargo
  ([source](https://www.gamepressure.com/death-stranding/how-to-repair-a-damaged-cargo/z3cc94)).
  In Sea of Thieves every kind has its own enemy, and damaged cargo still pays
  something ([source](https://seaofthieves.wiki.gg/wiki/Cargo_Crates)).
- In Euro Truck Simulator 2 the pay falls faster than the state, and careful
  driving costs nothing ([source](https://trucksimulator.wiki.gg/wiki/Economy)).
  BeamNG counts only blows above a threshold
  ([source](https://beamng.com/goto/post?id=1669646)).
- Real cold boxes keep +2…+8 °C for hours without power, and an open lid eats
  that reserve ([WHO](https://extranet.who.int/prequal/sites/default/files/document_files/WHO_PQS_E004_CB05_VP.3.pdf)).
  A container's seal has a number, and a cut one is a question to the driver
  ([customs of New Zealand](https://www.customs.govt.nz/media/crbdcszr/seals-for-sea-freight.pdf)).
- A liquid container of Foxhole fills canisters and vehicles beside it
  ([source](https://foxhole.wiki.gg/wiki/Fuel_Container)).

## Decision

1. **The good names its container.** `goods.<id>.pack` is one of seven: `crate`
   (metal, alloy, parts), `bin` (ice, ores), `tank` (water), `cold` (food,
   medicines), `sealed` (modules, crystals), `rack` (batteries), `charge`
   (charges). All have one size and the same corners, so clamps, beams, cells and
   stacks do not know the difference.
2. **A container has a state only while a person has to do with it.** The network
   goes on counting whole units: what its own trucks carry is whole. A crate that
   the player bought, took for a job, found or shot at gets a `Can`: the condition
   0…100 in whole per cent, the grams that are left, the temperature in tenths of a
   degree, the seconds of its battery, the seal, the charge, the fuse.
3. **The condition falls by a blow above a threshold.** A drop counts above 2.4 m/s
   (1.8 m on the moon), a crash of the vehicle above 5 m/s and once, a shot always,
   each times the kind's own weight. Warmth above +8 °C takes a per cent every 6 s.
   An ordinary trip ends at 100 %.
4. **The price is what is left.** A market pays the price times the condition times
   the share of the grams; a cut seal takes 40 % more. A freight is paid in full
   from 90 %, below it 2 % less for every per cent; only whole cargo brings
   reputation.
5. **A container opens by hand and holds real things.** E held at any side: two
   leaves open there, on the ground, in a stack, in the bed of a truck. Behind them
   lie the things of the hands (ration, medpen, battery, part, ingot, module,
   crystal), the heap of a bin gives chunks. Each takes its own grams out of the
   container and puts them back. What makes no whole thousandth when a store takes
   a half-empty crate is the named sink `tare_swept`.
6. **Every kind asks for one other thing.** The thermal container lives 6 minutes
   on its battery and for ever in a dock's plate, a store, a truck or the ship's
   hold. The tank has a tap. The rack charges the vehicle beside it and an empty
   carbine. The case has a numbered seal: cutting a foreign one is a theft that a
   witness can see (ADR 0063), «Ржавые» ask no questions and pay 60 %. The box of
   charges below 45 % warns for 4 s and goes off: it hurts who stands within 7.5 m,
   and the boxes beside it follow, in a raid too.
7. **Three containers for the hands.** A canister of 20 l (from a tap or a tank,
   into a flask, or into the tank of a place where water is short, for pay), a
   thermal bag (food and medpens do not spoil in it) and a hard case (a module in
   it does not mind a fall). Outside of them rations and medpens out of a thermal
   container slowly spoil and then help less.
8. **Freight has character by its good, not by a new kind of job.** Cold +30 %,
   fragile +35 %, dangerous +50 %, each with its rule in one line on the board, the
   wristband and the visor.
9. **The page draws many shut ones and a few open ones.** Shut containers are
   instances with two levels of detail; an open one is a copy taken from spares that
   exist before the first frame (ADR 0057). The displays live for the dozen nearest.

## Consequences

- Pieces out of a crate are paid at the scales by weight and do not count for a
  norm. Else a bought crate of metal, weighed ingot by ingot, would be a source of
  money.
- A rover's bed gives no power, so the cold chain needs a truck, a ship or haste.
- Three containers of the hub's wholesale stand in its yard from the start for the
  scene of the theft. They are made there, they do not come out of the hub's stock.
- The states live as long as their crates. A save of the world has to carry `Can`.
- The numbers (6 minutes, 2.4 m/s, 45 %) are set for the pace of the district and
  not measured with players.

## How it was checked

- `tare/tests.rs`, 16 tests: every start of the debugger in a fresh world, the
  threshold of a fall and of a crash, the battery and the warmth, grams in and out,
  the seal and its witness, the tank and the canister, the chain of blasts with every
  gram accounted for, a box of charges on a truck of the network, the pay by the
  condition, the rack, the bag and the case, spoiled medicine, a half-empty crate in
  a store.
- `net/tests.rs` (ADR 0060) passes unchanged: ledgers exact, the sum of money 0.
- `apps/mvp/tools/route-cargo.mjs` plays it by keys and gaze: every kind opened,
  a trip with four kinds at 100 %, a thermal container warmed and sold for less, a
  foreign seal reported, a blast from twelve metres and from four, a freight of each
  character paid in full.
