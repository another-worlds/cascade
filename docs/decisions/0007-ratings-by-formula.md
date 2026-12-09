# 0007. Ratings by formula, and the price of water

Status: accepted, 2026-12-09.

## Context

Checkpoint 3.2 needs the wave upward to reach a price: a better membrane on
one farm must lower the water that the farm buys, then the demand of the
settlement, then the water price. Sums, minimums and copies of one child
(ADR 0004) cannot express "what a purifier loses" or "demand over supply".

The settlement has 120 farms. Each expand and each check needs the passport
of every untouched child, and computing it from the leaves again every time
made 10 000 fold cycles take 17 seconds.

## Decision

- Two more sources for a parent rating, both on ratings of the same node:
  - `Lost { of, efficiency }`: `of × (10 000 − efficiency) / 10 000`. The
    efficiency is in basis points (1 bp = 0.01 %), clamped to 0..10 000.
  - `Ratio { of, to, times }`: `times × of / to`. A denominator of 0 is an
    error, so a fact that makes it 0 is refused and leaves no trace.
- A formula may only use ratings listed before it in the kind. The catalog
  checks this when it loads. So one pass in list order computes every
  rating, and a cycle is impossible.
- Integer math only, with 128-bit intermediates (ADR 0003). The label of a
  formula is the weakest label of its inputs.
- The price of water in the demo settlement is
  `4 000 × demand / supply` in credits per 10 000 L: 0.40 cr/L when demand
  equals supply. Demand is what the farms lose and what the city uses.
  Supply is what the ice haulers bring.
- The ratings of an untouched node depend only on its kind and its seed, so
  the catalog remembers them per (kind, seed). The memory has a size limit
  and is cleared when full.
- Expand and collapse no longer copy saved subtrees. Expand computes the
  split in a dry run, then moves the saved children in. Collapse checks the
  whole subtree first, then folds it in place.

## How we know it is right

- The property test now also runs any history in a settlement of three
  farms. Every refused fact leaves no trace, and the world does not depend on
  what was expanded, or when.
- `tests/market.rs`: a 98 % membrane on one purifier lowers the price; the
  same membrane on every farm makes water more than 30 % cheaper; folding
  keeps the price; a demand over zero supply is refused.
- Deliberate bugs ("a fold never saves a changed child", "waiting changes
  are never applied") each make the tests fail.
- 10 000 fold cycles of the settlement: 17.4 s before, 1.0 s after.

## Proven by

- Spreadsheet recalculation: a cell may use only cells computed before it,
  so one pass in dependency order gives every value.
- Memoized pure queries, as in rust-analyzer's
  [Salsa](https://github.com/salsa-rs/salsa): a result that depends only on
  its inputs is computed once.
- Basis points in finance: rates as whole numbers of 0.01 %.
- Prices from the balance of buying and selling, with a base price as the
  anchor, as in the national markets of Victoria 3
  ([dev diary 9](https://forum.paradoxplaza.com/forum/threads/victoria-3-dev-diary-9-national-markets.1484917/),
  [guide](https://gameplay.tips/guides/victoria-3-market-guide.html)).

## Not yet

- Bounds on the price, and prices for more goods than water.
- Ratings that go top-down (a planet that knows its passport without making
  its parts).
- `World::apply` still copies the part of the world in memory, so that a
  refused fact leaves no trace.
