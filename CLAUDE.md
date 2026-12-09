# Cascade: notes for Claude

## The project

A first-person MMO in a living interstellar civilization of the 25th
century. The vision is in the Claude Doc «Каскад: общая картина игры»
(Russian): https://claude.ai/artifact/1TLaWxoMBNrJPoYhJp7v6o. The doc is the
source of truth for the vision. This repository is the source of truth for
the code and the status.

## Roles

- **Alex (Лёша)**: creative director and client. Owns the vision, the
  decisions at forks, and the showings to outside people. Wants the vision,
  statuses and checkpoints, not technical details.
- **Claude**: producer and technical director. Owns the stages, the
  technology, honest statuses, risks, and the material for showings.

## How to talk to Alex

- Russian. Short. No technical detail unless he asks.
- Status: where we are, what is done, what is next, where a decision is
  needed.
- At a fork, bring 2 or 3 options with the cost of each. Decide technical
  questions yourself and record them in `docs/decisions/`.
- Each checkpoint ends with a version that outside people can see.
- Work goes in sessions, and Alex sets the pace. This file,
  `docs/checkpoints.md` and the vision doc carry the thread between sessions.

## Principles

1. The world lives in the core. Engines only draw (ADR 0001).
2. Use proven patterns from research and successful projects. Cite them in
   the ADR.
3. Conserved quantities are whole numbers in base units. Positions are 64-bit
   floats (ADR 0003).
4. Every change is a fact. Detail comes from seeds. Only touched detail is
   saved (ADR 0004).
5. The passport schema is the contract between the tracks (ADR 0005).

## Commands

```sh
cargo fmt --all
cargo clippy --all-targets -- -D warnings
cargo test --all
cargo run --example water_farm
cargo run --release --example water_market
cargo run -p cascade-schema   # after a change to Passport, Fact or Kind
```

## Done means

- All tests pass, including the property tests in
  `crates/cascade-core/tests/fold.rs`.
- `schema/` is regenerated if a contract type changed (a test checks it).
- `docs/checkpoints.md` shows the new status.
- A new technical decision has an ADR in `docs/decisions/`.

## Words

`docs/glossary.md` maps the Russian words of the vision doc to the names in
the code.
