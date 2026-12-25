# Cascade: rules for every coding agent

For Claude Code, ChatGPT Codex and any other tool that reads `AGENTS.md`. This
file holds what you cannot guess; the detail lives in `docs/`. Each agent also
keeps its own notes (`CLAUDE.md`, `CODEX.md`), changes only its own, and they
never override this file.

## The game

A first-person MMO space sim about a living interstellar civilization of the
25th century: anything opens down to its parts, and a small action by hand rises
as a wave to the economy of whole systems.

**Before any task that changes what the player sees or does, read
[docs/vision.md](docs/vision.md)** (two pages). Its five pillars: the world is
bigger than the player, and hears them; everything opens; understanding is the
main power; honest physics, honest price; daily work is fast and intuitive. The
brief names the pillar the work moves and answers its question. Star Citizen is
the reference for the main gameplay decisions: start from how it is done there,
part from it when a pillar asks, and write why.

## What to read

| When | Read |
| --- | --- |
| Every task | this file and your brief in `docs/tasks/`, with what the brief names |
| The plan, what waits for whom | [docs/checkpoints.md](docs/checkpoints.md), the top of the page |
| The task changes the game | `docs/vision.md`, then BODY and WORLD in [docs/rules/](docs/rules/README.md) |
| You write a brief on a design question | the index of practice reviews (ПВ), [docs/research/](docs/research/README.md) |
| Before you ask for a merge | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Anything else | the map, [docs/README.md](docs/README.md) |

## Как читать (проба 24–25 декабря 2026)

Только для сессии «Cascade gameplay». Остальные пропускают раздел, пока Лёша не
скажет иначе. Условия и цифры:
[docs/tasks/2026-12-24-reading-trial.md](docs/tasks/2026-12-24-reading-trial.md).

**Обязательное, всегда целиком:** `docs/vision.md`, `docs/rules/body.md`,
`docs/rules/world.md`, своё задание и слова Лёши о текущем куске. Читай их в начале
куска и ещё раз после каждого сжатия контекста, до следующей правки.

1. **Старт.** Этот файл, хендофф, задание и то, что они называют для этого куска.
   Другой документ открывай, когда появился вопрос, на который он отвечает.
2. **Код.** Сначала найди место по имени, потом открой функцию, которую меняешь, и
   тех, кто её вызывает. Файл целиком — только если в нём до 300 строк или ты
   переписываешь его весь. Один шаг приносит в контекст не больше 30 КБ, все его
   команды вместе. Код, который меняешь, прочти сам, а не в пересказе.
3. **После сжатия** не открывай заново всё, что названо в пересказе. Прочти
   обязательное, посмотри `git status` и `git diff --stat`, открой только места
   следующей правки.
4. **Длинный вывод** сборки, тестов, ботов и журналов пиши в файл. В контекст бери
   итог, ошибки и последние строки. В сохранённом выводе ищи, не открывай его целиком.
5. **Помощнику** отдавай широкий поиск, разбор длинных журналов и просмотр пачки
   картинок. Он возвращает вывод с файлом и строкой, до 2 тысяч токенов. Правки и
   решения об игре остаются у тебя.
6. **Хендофф** обновляй в конце каждого куска: переписывай, а не дописывай, до 15 КБ.
   В нём: что сделано (коммит, сборка); следующий кусок; его файлы и функции; правила
   и ADR; слова Лёши о нём дословно; что Лёша ещё не решил; что сломано или не
   проверено.
7. **Чистый контекст.** Один кусок — одна сессия. Перед следующим куском закоммить,
   обнови хендофф и скажи Лёше, что контекст можно очистить (`/clear` набирает
   человек). Посреди куска не очищай. Лёши нет рядом — не жди, работай дальше.

Тесты, боты и проверки на этом не экономят. Не хватает кода, чтобы понять правку, —
читай больше и запиши это в хендофф: предел тут для пользы, а не ради цифры.

## Who decides

- **Alex (Лёша)**, creative director and client: the vision, the rules, the close
  of a stage, the OK for every merge into `main`, and every fork that argues with
  the vision or is hard to undo.
- **Misha (Миша)** works in his own branch and slice.
- **Claude** is the producer, the technical director and the only agent that
  writes code here (since 2026-12-15, ADR 0028).
- **Codex** reviews pull requests when asked and writes draft specs. It opens no
  code pull requests.
- **You** decide how to build, and small product matters by the pillars. Record a
  product decision of yours in «Решено агентом» in `docs/checkpoints.md`.

**Working with Misha (git author Mike or Mikhail Egorshev, branches `misha/…`)
for the first time since 2026-12-22?** Before the task, tell him in your own words
what changed in the documents and why: «Мише: что изменилось» in
`docs/checkpoints.md`. Ask what is unclear and what he disagrees with. If he has
heard it already, skip it; your next pull request then removes that section and
this paragraph.

Talk to Alex and Misha in Russian, short, in plain words. At a fork bring 2 or 3
options, the cost of each and your advice.

## Never

- Push to `main` or `web-build`, or merge without a spoken OK from Alex. This
  holds for code and documents alike.
- Move code from a slice into `main`. Slices stay in their branches; code for
  `main` is written anew from the vision in `main` («Срезы и общая ветка» in
  `CONTRIBUTING.md`).
- Show a loading screen, a teleport, a world pause, a camera outside the body or
  a separate world for one task without an exception number (EX-n).
- Make money or mass appear or disappear outside a named source or sink.
- Treat an example as a spec. In Alex's words, a mood board or a rule it shows
  the idea, unless he says the example itself is fixed.
- Weaken, skip or delete a check to get green. Delete an `archive/*` tag. Edit
  `schema/` by hand.

## Principles

1. The world lives in the core; engines only draw (ADR 0001).
2. Conserved quantities are whole numbers in base units, positions are 64-bit
   floats (ADR 0003).
3. Every change is a fact, detail comes from seeds, only touched detail is saved
   (ADR 0004).
4. The passport schema is the contract between the tracks (ADR 0005).
5. Use proven patterns and cite them in the ADR. A new kind of thing starts from
   samples: «Образцы» in [docs/tasks/README.md](docs/tasks/README.md).

## How we work

One task, one branch from the newest `main` (`claude/<date>-<topic>`,
`codex/<topic>`), one small pull request with the template filled so that Alex
can read it. Files where branches collide are listed in `CONTRIBUTING.md`, «Горячие
места»; name them in the pull request. A new document gets a line in its folder's
`README.md`. A **frozen** or **closed** document is not extended. When a task
stops before it is merged, hand it over as [docs/tasks/](docs/tasks/README.md)
says.

## Setup and checks

Rust stable with `rustfmt`, `clippy` and `wasm32-unknown-unknown`; Node.js 22;
`wasm-bindgen-cli` 0.2.130 for the web build. Once, with the internet:
`cargo fetch` and `(cd apps/greybox && npm ci)`. CI runs the same checks:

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

Every `THREE.Name` in a page must be exported by `apps/greybox/three-entry.js`.
Done means: the checks pass, a new technical decision has an ADR, an exception to
a rule is named (EX-n), and `docs/checkpoints.md` is true again.

## Code Review Rules

- Check «Never» and «Principles» first, then BODY-2 (nothing is done from out of
  reach) and BODY-3 (the interface is on a device in the world, not over the
  view).
- Ask what the pull request says about its pillar: who in the world notices the
  result?
- Flag a hot spot the pull request does not mention, and a weakened check.
- Report only what matters for merging; leave formatting and lint to CI.
