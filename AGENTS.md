# Cascade: rules for every coding agent

This file is for every agent that works in this repository: Claude Code,
ChatGPT Codex, and any other tool that reads `AGENTS.md`. `CLAUDE.md` imports
it and adds only what is Claude's own. Keep this file short: it is a map, and
the detail lives in `docs/`.

## The project

A first-person MMO in a living interstellar civilization of the 25th century.
The vision is the Claude Doc «Каскад: общая картина игры» (Russian):
https://claude.ai/artifact/1TLaWxoMBNrJPoYhJp7v6o. The doc is the source of
truth for the vision. This repository is the source of truth for the code and
the status (`docs/checkpoints.md`).

| Path | Contents |
| --- | --- |
| `crates/cascade-core` | The world core (Rust): catalog, nodes, collapse and expand, facts, passports |
| `crates/cascade-schema` | Writes the JSON contracts into `schema/` |
| `crates/cascade-web` | The core in WebAssembly, with a JSON API for the pages |
| `schema/` | Generated JSON Schemas. Do not edit by hand |
| `apps/sim2d` | The 2D pages on the core |
| `apps/greybox` | The grey 3D in the browser on three.js; `day1.html` is the scene «Первый день» |
| `docs/` | Checkpoints, glossary, technical decisions (ADRs) |

## Who decides

- **Alex (Лёша)** is the creative director and the client. He owns the
  vision, the choice at every fork, and every merge into `main`.
- **Claude** is the producer and the technical director: stages, statuses,
  checkpoints, ADRs.
- **Codex** and other agents do the tasks Alex gives them, follow the ADRs,
  and propose a new ADR in their pull request when a task needs a new
  technical decision.

Talk to Alex in Russian, short, with no technical detail unless he asks:
what is done, what is next, where his decision is needed. At a fork, bring
2 or 3 options with the cost of each.

## Principles

1. The world lives in the core. Engines only draw (ADR 0001).
2. Use proven patterns from research and successful projects, and cite them
   in the ADR.
3. Conserved quantities are whole numbers in base units. Positions are 64-bit
   floats (ADR 0003).
4. Every change is a fact. Detail comes from seeds. Only touched detail is
   saved (ADR 0004).
5. The passport schema is the contract between the tracks (ADR 0005).

## Setup

Rust stable with `rustfmt`, `clippy` and the `wasm32-unknown-unknown` target;
`wasm-bindgen-cli` 0.2.130 for the web build; Node.js 22 and npm for the
greybox. Setup needs the internet (crates.io, npm). The checks below do not.

```sh
rustup target add wasm32-unknown-unknown
cargo install wasm-bindgen-cli --version 0.2.130 --locked   # only for apps/sim2d/build.sh
cargo fetch
(cd apps/greybox && npm ci)
```

## Checks before a pull request

CI runs the same commands (`.github/workflows/ci.yml`).

```sh
cargo fmt --all --check
cargo clippy --all-targets -- -D warnings
cargo test --all
cargo build -p cascade-web --target wasm32-unknown-unknown
sh apps/greybox/build.sh /tmp/greybox
(cd apps/greybox && node measure.mjs day1.html node_modules/three/build/three.module.js > /dev/null)
cargo run -p cascade-schema   # only after a change to Passport, Fact or Kind
```

`measure.mjs` loads the scene in Node without a GPU; an error in the page
fails it. Every `THREE.Name` in a page must be exported by
`apps/greybox/three-entry.js`, or `build.sh` stops.

## Done means

- All checks above pass, including the property tests in
  `crates/cascade-core/tests/fold.rs`.
- `schema/` is regenerated if a contract type changed (a test checks it).
- A new technical decision has an ADR in `docs/decisions/`.
- `docs/checkpoints.md` shows the new status, if a checkpoint moved.

## Working in parallel

Several agents work here at the same time. These rules keep them out of each
other's way (ADR 0016).

- **One task, one branch, one pull request.** Start from the newest `main`.
  Name the branch for the agent and the task: `claude/<date>-<topic>`,
  `codex/<topic>`. Keep the change small; split a big task.
- **Never push to `main` or `web-build`.** `main` changes only by a merge
  that Alex said yes to. `web-build` is written only by the `web` workflow,
  which publishes the pages after each merge into `main`.
- **Before you ask to merge,** rebase on the newest `main` and run the checks
  again. A green check on an old `main` proves little.
- **Hot spots.** These files are where two branches collide. Touch them only
  when the task needs it, and say so in the pull request:
  - `apps/greybox/day1.html` is one large file. One open task at a time
    changes it; if another open pull request already changes it, wait or ask.
  - `docs/checkpoints.md` and the status table in `README.md`: change only the
    row of your checkpoint, in your last commit.
  - `docs/decisions/`: take the next free ADR number after your rebase on
    `main`; if another branch took it first, renumber yours.
  - `Cargo.lock`, `apps/greybox/package-lock.json`, `schema/`: regenerate
    them with the tools, never merge them by hand.
  - `.github/workflows/`, `AGENTS.md`, `CLAUDE.md`: only in a task about them.
- **Generated folders stay out of git:** `target/`, `dist/`, `pkg/`,
  `node_modules/`, `.claude/worktrees/`.

## Pull requests

Write the title and the description so that Alex can read them: what changes
for the player or for the project, in plain words, then the checks you ran,
the hot spots you touched, and the ADR if there is one. The template is
`.github/pull_request_template.md`.

## Code Review Rules

- Check the principles above, above all that the world stays in the core and
  conserved quantities stay whole numbers.
- Flag a change to a hot spot that the pull request does not mention.
- Leave formatting and lint to CI.

## Words

`docs/glossary.md` maps the Russian words of the vision doc to the names in
the code.
