# 0011. One cost map for outer and inner paths, as a balance tool

Status: accepted as a plan, 2026-12-11. Alex's idea; the technical shape is
Claude's. Not built yet.

## Context

The meta-narrative of the game (the Claude Doc «Каскад: метанарратив») says
that a long way out and a long way in are the same kind of path: a flight to
the frontier and years of work on one thing in a workshop are both paid for
with understanding. Game design needs a way to check that this holds in
numbers, so that neither path is much cheaper than the other.

Transport modelling has a standard answer for paths of different kinds: the
generalised cost of a trip, which brings time, money and other burdens into
one unit, so that routes and modes can be compared on one scale.

## Decision

1. **One unit, two kinds of cost.** The cost to reach a state of the world
   (a place, or a level of understanding of a thing) is one number in one
   unit.
   - Outer costs: fuel, energy, time, risk. They come from the core: routes,
     gates, cargo, the strength of the law along the way.
   - Inner costs: the steps, tools, machine level and knowledge needed to open
     or make a thing. They come from the cascade: the depth of a node, the
     service level (field, workshop, plant) and the design of the thing.
2. **Inner costs are estimates.** Understanding cannot be measured directly,
   so inner costs carry the label «рассчитано» (estimate), never «испытано».
3. **A tool for us, not a screen for players.** The full map is an internal
   balance tool. Players see parts of it only as they learn: the Δv map of a
   region is its visible part. A full map shown to players would turn
   exploration into optimisation of one number.
4. **Balance as tests.** When the map exists, balance rules become test
   budgets (ADR 0009): for example, opening the demo purifier down to its
   membrane and a trip to the nearest frontier system cost about the same.

## Proven by

- Generalised cost in transport modelling: one unit for time, money and the
  burdens of a trip, used to compare routes and modes. It is the daily tool
  of the transport models this team already builds.
- Budgets as tests: ADR 0009.

## Not yet

- No code. The first version needs the kit of grey modules (checkpoint 2.2)
  for inner costs, and the test bench (1.0) to run balance budgets.
- The weights that turn fuel, time, risk and steps into one unit.
