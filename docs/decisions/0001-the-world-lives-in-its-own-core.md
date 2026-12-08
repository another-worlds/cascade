# 0001. The world lives in its own core; engines only draw

Status: accepted, 2026-12-08.

## Context

Star systems are millions of kilometres across, and the world must hold
about 10 000 players. A usual game engine keeps its world in 32-bit floats
and expects maps of a few kilometres.

## Decision

The world lives in our own core. A view (2D now, 3D later) reads passports
from the core, draws them, and sends player actions back as facts. A view
never owns the state of the world.

## Proven by

- Star Citizen moved its engine to 64-bit world positions. The GPU still
  draws in 32 bits, but only what is near the camera
  ([GamersNexus, interview with Chris Roberts](https://gamersnexus.net/gg/2019-star-citizen-multi-crew-interview-chris-roberts)).
- EVE Online simulates the world on its servers; under load it slows server
  time instead of dropping the simulation
  ([CCP: Time Dilation](https://eveonline.com/article/introducing-time-dilation-tidi)).
- BitCraft Online is built on SpacetimeDB, a server-side game engine: the
  game logic runs inside the database, and the world is split over many such
  databases to scale
  ([BitCraft, 2023](https://bitcraftonline.com/news/spacetimedb-and-bitcraft)).

## Consequences

- Two views can show one world. The 3D scene can start before the core is
  complete, if it uses the same passport (ADR 0005).
- Track 1 adds servers and write authority on top of this core.
