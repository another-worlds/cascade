# 0059. The district is data, with one core module for each part (Район задан данными, у каждой части свой модуль ядра)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

`region/` below is `crates/cascade-core/src/mvp/region/`, `data/` is
`crates/cascade-core/data/`.

## Context

The gameplay build adds a district of the moon round the settlement: 15 places,
14 roads, trucks, a trade network, law, a prison, work and five stories
([the plan](../plans/gameplay/README.md)). It was written in one night in a dozen
branches at the same time (ADR 0016). With places and numbers inside the code
these branches would have met in the same files, and the core and the page would
each have had their own idea of where a door or a dock is. The core must hold the
world and the page must only draw it (ADR 0001).

## Decision

1. **What the district consists of is written in data files.**
   `data/mvp-region.json` has the goods with prices, the nodes with stores and
   recipes, the roads, the ambushes, the traffic, the vehicles, the things, the
   organisations and the person's needs. Each part has one small file of its own
   numbers: `mvp-law.json`, `mvp-prison.json`, `mvp-squads.json`,
   `mvp-forge.json`, `mvp-labour.json`, `mvp-shift.json`, `mvp-hands.json`,
   `mvp-stories.json`. They are built into the core, and the page gets them from
   the core (`region()`), so there is one copy.
2. **The places are written by a generator** (`apps/mvp/tools/gen-region.mjs`,
   one module for each place in `tools/region/`, a shared kit). It writes floors,
   walls, doors, docks, terminals, people and points of use into
   `data/mvp-region-places.json`. The core takes the walls and the points from
   this file, the page builds the rooms from the same file
   (`apps/mvp/src/region/places.mjs`).
3. **The generator refuses a place that cannot be used.** It stops with a list of
   faults if a corridor 1 m wide does not lead from the gate to every point, if
   somebody stands in a wall, if a door is under 1.1 × 2.1 m, or if a truck of
   9.0 × 2.8 × 3.3 m on its way to a dock comes closer than 1.5 m to anything
   (0.55 m in the bay) or has to turn tighter than 10.4 m.
4. **Each part is one module of the core with the same four functions**
   (`region/mod.rs`): `x_tick(dt)` runs it, `x_act(kind, a)` takes the player's
   action, `x_json()` answers the page, `x_setup(scenario, stage)` prepares a
   start of the debugger. The parts are person, vehicle, net, labour, shift,
   forge, law, prison, squads and story, and they run in one fixed order.
5. **The page reads and asks, it decides nothing.** `apps/mvp/src/region/index.mjs`
   reads `region()` once and `region_state()` five times a second. It sends every
   action with the position of the eyes, and the core checks the reach (BODY-2).
   The contract between the two is `apps/mvp/GAMEPLAY.md`.

## Consequences

- A new price, road or person is an edit of data. The core must be built again
  after it, because the files are built in.
- The data can go into the frame of the MVP without the page.
- Every field has a default, so a field that nobody reads is silent. Now
  `traffic.patrols`, `traffic.raid_every_s` and `traffic.raid_first_s` are such
  fields: the raids and patrols take their numbers from `mvp-squads.json`.
- The conversion of the district's metres to the sphere is written three times:
  `region/geo.rs`, `src/region/geo.mjs`, `tools/region/kit.mjs`. A change of one
  needs a change of all.
- The heights of the ground come from a built core (`--pkg=`). Without it the
  generator keeps the heights that are in the file, so a moved node needs the
  longer way.
- What is on the walls of a room (`src/region/looks/`, `walls.mjs`) is code of the
  page. The core does not know it.

## How it was checked

- The generator checks all walks and truck ways each time it runs. With `--check`
  it writes nothing and fails if the file is not what it would make.
- The newest run of all core tests that this record has seen ended at 05:42, on
  the gathered branch as it was at about 05:34: 217 of 219 passed. 90 of them are
  tests of the district, and two of these failed: the price of a bottle (ADR 0060)
  and the end of the prison's chase (ADR 0063). In the run before, at 04:41,
  everything passed. What was merged after 05:34 is in neither run.
- `region/geo.rs` `district_coordinates_come_back` turns the district's metres into
  points of the sphere and back, to a millimetre.
- `apps/mvp/tools/jumps.mjs` opens every start of the debugger on the page and
  looks that the body stands on a floor and not in a wall. The branch's history
  names one pass, on the skeleton at 02:12. For the full district this record has
  seen no result.
