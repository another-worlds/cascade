# Examples: WORLD

Status: informative. Rules: [../world.md](../world.md). Every example is an
example, not a spec.

## Good

- **Quantum jump (WORLD-2, WORLD-1).** Example, not a spec. Spin-up,
  calibration, a very fast flight with continuous coordinates, braking. While
  the destination is not loaded, calibration takes longer. The idea: huge
  speed instead of a teleport, and travel time is the loading budget.
- **The lift and the metro of «Первый день» (WORLD-1, WORLD-4).** Example, not
  a spec. A ride joins two parts of one world, and during the ride one zone
  can be unloaded and another loaded. The idea: the world justifies the
  transition and the engine uses it.
- **Inventory without a pause (WORLD-3).** Example, not a spec. As in Dead
  Space: while the player looks into the backpack the world goes on and they
  can be attacked. The idea: an interface does not take the body out of the
  world.

## Bad

- **An isolated flight scene (breaks WORLD-4).** Example, not a spec. A
  separate ground of about 100 × 100 m and a station of about 50 × 50 m are
  drawn for flight, not placed in the shared world. It is unclear whether the
  planet exists, and the scene cannot be checked. How to fix: the pad and the
  station get coordinates in the shared world, the planet exists in the same
  coordinate system (simplified, but marked), and the scene passes the
  reachability test.
- **Fade to black and a move to another room (breaks WORLD-2, WORLD-1).**
  Example, not a spec. The screen goes dark and the player is somewhere else.
  How to fix: a door, airlock, lift or corridor the body passes through.
- **A world pause in the inventory or market menu (breaks WORLD-3).** Example,
  not a spec. How to fix: the world goes on, and the market terminal stands in
  the hub and must be walked to (BODY-3).
