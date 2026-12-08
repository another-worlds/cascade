# 0004. Facts, seeds and saved detail

Status: accepted, 2026-12-08.

## Context

Detail must leave memory when nobody looks, and come back the same when
somebody looks again. What a player saw or changed must never be lost.

## Decision

- Every change is a fact in the journal: a flow across the world border, a
  transfer inside the world, or a new rating on a part.
- Each node has a seed. Its children come from the seed and its base stock,
  so untouched detail is never stored.
- When a node collapses, only the children that differ from their seed are
  saved. When it expands, the seed makes the rest, the saved ones come back,
  and the changes that waited at the node (`pending`) are split among the
  children, in order.
- A deposit splits by the weights of the design. A withdrawal takes from each
  child in proportion to what it holds.
- Ratings go up: a parent's rating is the sum, the minimum, or the value of
  one child. Its label is the weakest label among the inputs.

## How we know it is right

The world must not depend on what was expanded, or when. The property test
replays every accepted fact in a fresh world that expands only what each fact
needs, and requires the same fully expanded world. It also requires exact
sums, a correct border ledger, and no trace of refused facts. Deliberate bugs
(a lost saved part, pending changes in the wrong order, a withdrawal by the
wrong weights) each make it fail.

## Proven by

- Event sourcing: the state is the result of a journal of events.
- Population synthesis in transport models: generate detail that matches
  known totals, then turn fractions into whole numbers
  ([review](https://www.intechopen.com/online-first/67163)).
- Multi-resolution simulation: keep the levels consistent at their borders
  ([Drewry and Reynolds](https://ntrs.nasa.gov/api/citations/20060021432/downloads/20060021432.pdf)).

## Known limits

See `docs/checkpoints.md`.
