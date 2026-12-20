# Cascade: rules for every coding agent

This file is for every agent that works in this repository: Claude Code,
ChatGPT Codex, and any other tool that reads `AGENTS.md`. Keep this file
short: it is a map, and the detail lives in `docs/`.

Each agent also keeps its own notes, and they never override this file:

- **Claude:** `CLAUDE.md` imports this file and adds Claude's own notes.
- **Codex:** since 2026-12-15 Codex only reviews pull requests and writes
  draft specs (see "Who decides"). Its notes are in `CODEX.md`; they never
  override this file. Its earlier code was rolled back (ADR 0028).

Each agent changes only its own notes file.

## The project

A first-person MMO in a living interstellar civilization of the 25th century.
The vision is [docs/vision.md](docs/vision.md) (Russian): the vision
documents of 2026-12-11 and Alex's decisions after them. Since 2026-12-14
this repository is the source of truth for the vision as well as for the code
and the status (`docs/checkpoints.md`); Claude pages are only full versions.
Keep creative proposals marked as such.

Code is in `crates/` (the core in Rust), `apps/` (the pages;
`apps/greybox/day1.html` is the scene «Первый день») and `schema/`
(generated; never edit by hand).

<!-- shared:slices — the same text stands in AGENTS.md and CONTRIBUTING.md; change both, CI compares them -->
## Срезы и общая ветка

Правило Алекса и Миши, слова Алекса (17 декабря 2026): «У нас разные ветки, и
мы не сливаем наши срезы. Мы работаем в своих срезах и сливаем видение в
документы, а не код. Код сливаем отдельно, только если он уже одобрен нами
двоими, но этот код пишется не исходя из наших веток, а исходя из общей ветки,
какое в ней видение».

1. Каждый работает в своей ветке и своём срезе. Срезы друг в друга и в общую
   ветку (`main`) не сливаются.
2. В общее сливается видение, то есть документы, а не код.
3. Код в общую ветку попадает, только когда его одобрили оба, Лёша и Миша.
4. Этот код пишется заново по видению в общей ветке, а не переносится из
   личных веток.

Видение — это то, что записано в общей ветке (`docs/vision.md` в `main`).
Что есть только в личной ветке или срезе — предложение, пока оно не слито в
документы видения.

**Слияние.** Агент сливает в общую ветку только после устного ОК Лёши и Миши
(словом в чате или в PR), и код, и документы. Исключение одно: PR, где только
новые записи [реестра ввода видения](docs/plans/first-day-intake/README.md),
агент сливает сам при зелёных проверках.

**Реестр ввода видения** — временный документ для сборки первого дня: что
перенести из срезов в первый день. Запись без ОК Лёши и ОК Миши не
переносится; не принятая за 2 недели уходит в архив; ничего не удаляется;
открытых записей не больше 20. Поля записи и порядок — в самом реестре.

**Закрытие.** Этап первого дня вместе с реестром закрывает Лёша один, без ОК
Миши. Закрывая, в строку ниже пишут дату, кто закрыл и почему.

**Этап первого дня:** открыт, реестр ведётся.

**[Библиотека практик (ПВ)](docs/research/README.md) только пополняется.** ПВ
меняют лишь при конфликте: паттерн одного ПВ («что берём») по смыслу совпадает
с антипаттерном другого («что не берём»). Сверяют по смыслу, а не по словам;
запись о конфликте называет оба ПВ.

**Зачем.**

- Свои ветки — чтобы пробовать, не ломая общее.
- Два ОК — потому что игра общая.
- Реестр временный — чтобы он не стал кладбищем идей.
- Скриншот — чтобы момент среза не забылся.

**Агенту.** Впервые работая в репозитории после этого правила (не помнишь,
что уже объяснял его этому человеку), объясни его человеку парой фраз и
спроси, всё ли понятно. Работая с Мишей впервые после того, как этап первого
дня закрыт, скажи ему, что этап закрыт, кем и почему (строка «Этап первого
дня» выше).
<!-- /shared:slices -->

## Where things are

Start at [docs/README.md](docs/README.md), the map of every document. Rules
and decisions bind every agent.

| You need | Look in |
| --- | --- |
| What the game is; words | `docs/vision.md`, `docs/glossary.md` |
| Game rules BODY, WORLD, DEPTH: read before you change what the player sees or does | `docs/rules/` |
| Why the code is the way it is | `docs/decisions/` |
| Briefs, the brief format, handing work over | `docs/tasks/` |
| How a change gets into `main`: branches, pull requests, who reviews and who merges, zones | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Everything else (design, lore, plans, research) | `docs/README.md` |

**Every Cascade document is in the repository, in full** (Alex, 2026-12-20;
[ADR 0051](docs/decisions/0051-every-document-in-the-repository.md)). A
document made in the Claude project folder or in Claude Docs (a review ПВ, a
critique, notes, a slice log, a page with text) gets its Markdown copy here by
a pull request the same day, and so does every addition to it: Codex sees
only the repository. Reviews go to `docs/research/`, their pictures to
`docs/research/images/pv-NNN/`, other material to `docs/research/notes/`.
A new document gets a line in its folder's `README.md` (ADR 0019). A document
marked **frozen** is not extended until the condition in its status line is
met.

## How we work

Alex sets the product request; agents decide how, inside rules and decisions.

1. **Read** your brief, `docs/README.md`, and the rules and ADRs the task
   touches. Examples illustrate rules; they are never a spec.
2. **Build** on one branch and run the checks below.
3. **Open the pull request** with the template filled ("none" where a
   section does not apply): the product request in Alex's words, the rules
   (BODY-n, WORLD-n, DEPTH-n, EX-n) and ADRs relied on and how each was checked, and how Alex can check it in
   the greybox. A change to what the player sees or does names its rules, or
   says "none apply" and why. Write it so Alex can read it: what changes for
   the player or the project, in plain words, then the checks you ran, the
   hot spots you touched and the ADR if there is one.

## Who decides

- **Alex (Лёша)** is the creative director and the client. He owns the
  vision, the choice at every product fork, the rules, and the close of
  every stage.
- **Claude** is the producer, the technical director and, since
  2026-12-15, the only agent that writes code here: stages, statuses,
  checkpoints, ADRs, and the work itself. Claude merges into `main` only
  after a spoken OK from Alex and from Misha, with the exceptions in
  "Merging".
- **Misha (Миша)** works in his own branch and slice. With Alex he gives the
  OK for what goes into `main`, code and documents (section «Срезы и общая
  ветка»).
- **Codex** reviews pull requests when asked and writes draft specs (ТЗ) for
  Alex or Claude to use. It does not open code pull requests.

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
node scripts/check-docs.mjs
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
- The rules a change touches pass their checks; an exception is named (EX-n).
- A new or moved document is in the map (`node scripts/check-docs.mjs`).

## Working in parallel

Several agents work here at the same time. These rules keep them out of each
other's way (ADR 0016).

- **One task, one branch, one pull request.** Start from the newest `main`.
  Name the branch for the agent and the task: `claude/<date>-<topic>`,
  `codex/<topic>`. Keep the change small; split a big task.
- **Never push to `main` or `web-build`.** `main` changes only by a merged
  pull request (see "Merging"). `web-build` is written only by the `web`
  workflow, which publishes the pages after each merge into `main`.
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
  - `.github/workflows/`, `AGENTS.md`: only in a task about them.
    `CLAUDE.md` and `CODEX.md` belong to their agents.
- **Generated folders stay out of git:** `target/`, `dist/`, `pkg/`,
  `node_modules/`, `.claude/worktrees/`.

## Merging

- An agent merges into `main` only after a spoken OK from Alex and from
  Misha (in chat or in the pull request), for code and documents alike.
  Two exceptions (section «Срезы и общая ветка»): a pull request with only
  new entries of the vision intake registry
  ([docs/plans/first-day-intake/](docs/plans/first-day-intake/README.md)) the
  agent merges itself at green checks; the close of the first-day stage with
  the registry needs only Alex's OK.
- Before any merge the branch is rebased on the newest `main`, every check is
  green, and the whole diff is read once more. Squash, so one step is one
  commit and one `git revert` undoes it.
- Never weaken, skip or delete a check to get green. Never delete an
  `archive/*` tag.

## Handing work over

When a task stops before it is merged, leave in its pull request the goal and
limits, the state, the basis, the evidence and the next step, as
`docs/tasks/README.md` describes. Briefs to agents follow the format there.

## Code Review Rules

- Check the principles above, above all that the world stays in the core and
  conserved quantities stay whole numbers.
- Flag a change to a hot spot that the pull request does not mention.
- Flag a loading screen, a teleport, a world pause, a camera outside the
  body or a separate world for one task with no exception number (EX-n).
- Flag money or mass that appears or disappears outside a named source or
  sink, an action done from out of reach (BODY-2), and an interface drawn
  over the view instead of on a device in the world (BODY-3).
- Flag a check that was weakened, skipped or deleted.
- Report only what matters for merging; leave formatting and lint to CI.
