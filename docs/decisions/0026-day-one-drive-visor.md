# 0026. Day One drive bench and visor (Привод, верстак и визор)

Status: proposed for the Day One greybox, 2026-12-15. Author: Codex.
Alex requested the staged B-12 bench in play, optional module modification,
a visor schematic and visible diagnostics. [Storyboard and art review](https://github.com/another-worlds/cascade/blob/37ae7f10363f2f29a24366fea9fba4e5739e81c9/docs/design/hangar-engine-storyboard.md).

## Decision

- The default route swaps a rotor and checks the drive in the existing
  reachable B-12 fixture. Familiar E/F actions still complete the route.
  Three physical profile buttons tune the installed rotor. A nearby
  mechanical selector changes its cooling duct. The default is the standard
  profile with the duct closed. Economy trades thrust for lower draw and heat.
  Boost increases all three. Opening the duct reduces heat and some thrust.
  Ratings are provisional game integers.
- Rotor settings belong to the physical rotor and survive removal and journal
  replay. The core checks the fixture, occupied hands, current assembly and
  connector power limit before accepting a change. A repair names the selected
  physical item; its bench placement establishes the executor's authority.
  The existing workshop stock and failure rollback remain authoritative.
- The bench screen and suit visor read the same core view, with no input on
  the visor itself. When the player aims at a reachable bench or rotor, V
  opens its schematic, switches to the diagnostics, then closes. The camera
  and world clock continue. An inspected rotor opens at its hinge while the
  schematic is shown. The real position and inventory stay the same.
- Calculated figures and the last load measurement are labelled separately.
  The D4 bench at the station measures the same installed drive with the
  existing energy and heat ledger. It writes the report's port so the result
  remains identifiable at B-12. D4 and its approach, the R7 mast, and a stable
  facade provide orientation cues.
- The city material receives the draw origin and reconstructs the position
  from before the draw shift. Lighting and window seeds belong to that
  absolute geometry frame. Picking and physical state remain unchanged.

## Evidence and review

- BODY-1–3 and WORLD-1–4. Test the visor during a continuous trip and
  compare the eye position before and after opening. Test direct actions
  against remote fixtures. Carrying and tuning continue through the same
  Rust journal and scene entry.
- DEPTH-1–3 and PLAY-1–4. Complete the standard A/B route and exercise the
  optional profile, duct, measurement and D4 route in Chromium. Compare
  standard and tuned measurements, check power rejection and replay, then
  return to the first setting. A first-time playtest must check discovery of
  V and whether a player can point out the damaged part and its matching seat.
- The art pass uses a local work light, a visible tool, and the repeated
  identity of a fitted part. [Motive art breakdown](https://www.ea.com/ea-studios/motive/news/art-developer-livestream).
  Secondary readings stay behind V. [Recognition and system status](https://www.nngroup.com/articles/ten-usability-heuristics/).
  Existing architecture remains governed by [ADR 0001](0001-the-world-lives-in-its-own-core.md),
  [ADR 0017](0017-workshop-inventory.md), [ADR 0021](0021-day-one-seamless-route.md)
  and [ADR 0023](0023-playability-evidence.md).
