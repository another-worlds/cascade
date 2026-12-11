# 0009. Scale and tests from day one; grey 3D as the main window

Status: accepted, 2026-12-11.

## Context

On 11 Dec 2026 Alex decided: no separate 2D game. The 3D game is the main
project, and its first form is a grey 3D (a greybox) in Godot, without art.
The 2D page stays a window into the core, for debugging and showings.

Alex's principle: scale is part of the foundation from the first day, and the
architecture is modular and ready for separate and joint automated tests under
load. Games that add scale later pay for it for years:

- Star Citizen, 2026: the server mesh lets up to 400 players share one area,
  but dynamic meshing is still in work, and an internal test once asked for
  200 servers
  ([MassivelyOP, Feb 2026](https://massivelyop.com/2026/02/06/star-citizen-cto-outlines-progress-on-server-meshing/)).
  Streaming many objects causes server stutters, desync has several sources,
  and an internal test layer that keeps fixed bugs fixed was added only now
  ([MassivelyOP, Oct 2026](https://massivelyop.com/2026/10/24/star-citizens-latest-qa-video-discusses-fighting-bugs-server-stutters-and-desync-problems/)).
  On a stream in August 2026 an internal build on a private server showed
  desync, and the developers could not finish their own event
  ([PC Gamer](https://pcgamer.com/games/mmo/star-citizen-has-a-disastrously-laggy-stream-with-horrendous-vibes-which-isnt-a-great-look-when-youre-past-usd1-billion-in-funding/)).
- New World, 2021: a gold duplication exploit made Amazon turn off every
  transfer of wealth between players
  ([PC Gamer](https://www.pcgamer.com/amazon-disables-new-world-wealth-transfers-to-fight-gold-dupe-exploit)).

## Decision

1. **One world, one writer.** The core owns all world state. Godot, like the
   2D page, reads passports and sends facts (ADR 0001). Physics in Godot is
   presentation: it can move a body, but a change to the world is a fact in
   the core.
2. **Replay.** A run is its seed, its facts and its clock. The same inputs
   give the same world, byte for byte. Tests compare runs, and a divergence
   is a bug with a first tick where it starts.
3. **One test bench, two kinds of runs.**
   - Separate: each module alone (core properties, economy, the web API, the
     scene adapter), as today.
   - Joint: a scenario runner drives the real core through the same API as
     the pages and the scene, with headless bots, for hours of game time.
     Every tick checks the invariants: conserved quantities in whole units,
     nothing made from nothing (ADR 0003), and the time budget.
4. **Budgets are tests.** For example: 10 000 fold cycles of the demo
   settlement in under 2 s in a release build; N bots for 24 game hours in
   under T s. CI fails on a regression.
5. **Contracts.** The passport schema (ADR 0005) is the contract of the
   Godot adapter too. The adapter is tested against `schema/`.
6. **Greybox, in this order.**
   - 2.1 A metrics gym: human scale, doors, stairs, walk and jump speeds.
     Godot is built with double precision (large world coordinates).
   - 2.2 A kit of grey standard modules on one grid. Each module is a kind
     in the catalog with a passport, so the scene and the core share one
     standard.
   - 2.3 A port assembled from the kit.
   - 2.4 A seamless zoom from first person to the settlement view and back.
     A collapsed node is the level of detail.
   - 2.5 The first minute: wake up, take apart the first thing.
   Art comes after the grey works.

## Proven by

- Replay from recorded inputs: Riot made the League of Legends server
  deterministic for repeatable tests; a 40-minute recovery of a live game
  takes under 3 minutes
  ([Riot, Determinism in League of Legends](https://technology.riotgames.com/node/67)).
  Factorio finds desyncs because all simulation state must save and reload
  the same way, and cached state must be saved or invalidated
  ([FFF #340](https://factorio.com/blog/post/fff-340)).
- Headless clients for load: CCP's thin clients for EVE Online have no GUI,
  sound or graphics, use 150–200 MB each, and run by the hundreds for
  repeatable tests of fleet fights, markets and jumps
  ([CCP, 2010](https://www.eveonline.com/de/news/view/fixing-lag-and-i-for-one-welcome-our-new-automaton-overlords)).
  Unreal Engine runs whole sessions of clients and servers under automation
  with Gauntlet
  ([Epic](https://dev.epicgames.com/documentation/unreal-engine/gauntlet-automation-framework-overview-in-unreal-engine)).
- Test kinds in a live game: Sea of Thieves has unit tests, integration tests
  on test maps, multiplayer, performance, network latency and platform tests,
  and made over 100 internal deployments of the full build
  ([Game Developer](https://gamedeveloper.com/design/how-rare-automates-testing-for-ai-and-more-in-sea-of-thieves-part-4-of-4-),
  [GDC 2019](https://gdcvault.com/play/1026366/Automated-Testing-of-Gameplay-Features)).
- Modular kits: Skyrim's two kit artists made seven kits, from which eight
  designers built 400+ unique dungeon cells; each kit went through proof,
  graybox, build-out and polish
  ([Game Developer, GDC 2013](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design)).
- Large world coordinates: a double-precision Godot build keeps physics and
  math in 64 bits (about 1e-11 at 32–65 km), while GPU shaders stay in
  32 bits
  ([Godot docs](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html)),
  as in Star Citizen (ADR 0003).

## Not yet

- The test bench itself: checkpoint 1.0.
- The Godot adapter: checkpoint 2.1.
- The clock in the fact journal (ADR 0008, "Not yet"), needed for replay of
  a whole run from the journal alone.
- Server meshing and write authority: checkpoints 1.1–1.3.
