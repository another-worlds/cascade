<!-- Fill the sections that apply; write "none" where one does not. Write for
Alex: plain words first, detail after.
How we work: AGENTS.md. Rules: docs/rules/README.md. -->

## What the product request was

<!-- Alex's words, quoted, or a link to the brief in docs/tasks/. -->

## What changes

<!-- In plain words, for Alex: what changes for the player or the project. -->

## Rules and decisions

<!-- The rules (BODY-n, WORLD-n, DEPTH-n, PLAY-n, EX-n) and ADRs this work
relies on, and how each was checked: a test, a check, a review. A change to
what the player sees or does names its rules, or writes "none apply" and why. -->

## How to check it in the greybox

<!-- Where Alex opens it, what to do, what he should see. Or "not
visible in the greybox" and why. -->

## Learning and readability evidence

<!-- For a player-facing change: goal, first cue, visible result and recovery.
State what the script checks, what first-time players actually did, and
which playtest is pending. For other changes write "none". -->

## Checks

- [ ] `node scripts/check-docs.mjs`
- [ ] `cargo fmt --all --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --all`
- [ ] `cargo build -p cascade-web --target wasm32-unknown-unknown`
- [ ] `sh apps/greybox/build.sh /tmp/greybox` and `measure.mjs` on `day1.html`, if the greybox changed
- [ ] Rebased on the newest `main`

## Hot spots touched

<!-- day1.html, docs/checkpoints.md, README status, an ADR number, lock files, schema/, workflows, AGENTS.md. Write "none" if none. -->

## ADR

<!-- The new or changed ADR, or "none". -->
