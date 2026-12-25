# Tasks for agents (Задания агентам)

Status: index and the formats. Briefs that Alex or Claude give to an agent,
and how work is handed over. Names: `YYYY-MM-DD-topic.md`. Only open briefs live
here. A brief that is done is deleted, and its text stays in the git history;
what it decided goes to an ADR or to the plan, and what waits for someone goes to
[«Сейчас»](../checkpoints.md). A brief that other files still link to becomes a
short note marked «закрыто».

| Brief | For | Status |
| --- | --- | --- |
| [2026-12-25-own-vehicle.md](2026-12-25-own-vehicle.md) | Claude (the hangars' session): the pilot's own vehicle: up by the freight lift, over the deep hangar, up a ramp into the ship; next a push cart and own benches (Russian) | built, waits for Alex, 2026-12-25 |
| [2026-12-25-hall-machine.md](2026-12-25-hall-machine.md) | Claude (the hangars' session): what carries things inside a hangar so that nothing drives or flies there by itself; on paper, the game waits for Alex's «да» |
| [2026-12-25-hangar-slit.md](2026-12-25-hangar-slit.md) | Claude (the hangars' session): a slit instead of the ring shaft, on paper first: samples, sheets, frames; the game waits for Alex's «да» |
| [2026-12-25-hangars-handover.md](2026-12-25-hangars-handover.md) | The next hangars' session: where everything lies, what Alex accepted and what he did not, 43 steps for gameplay and art, the next steps |
| [2026-12-25-hangar-stories.md](2026-12-25-hangar-stories.md) | Claude (the hangars' session), then gameplay and art after Alex's word: six stories of work in one's own hangar, levels, marks from the ship's drawing |
| [2026-12-24-deep-hangar.md](2026-12-24-deep-hangar.md) | Claude: the room rides with the ship through a deep ring shaft into a large own hangar to work in, after Alex played the first one; before the water run (Russian) |
| [2026-12-24-ship-terminal.md](2026-12-24-ship-terminal.md) | Claude: a ship terminal like ASOP and the pilot's own hangar, where the ship really comes on its pallet; before the water run (Russian) | built, waits for Alex to play it, 2026-12-24 |
| [2026-12-24-hangars-handover.md](2026-12-24-hangars-handover.md) | Claude, the session after the rotating hangars: what is done and where, Alex's words, the demo test set, and the next work, the water run (Russian) | open, 2026-12-24 |
| [2026-12-24-reading-trial.md](2026-12-24-reading-trial.md) | Claude (the gameplay session and the documents auditor): a one-day trial of the reading rules: what came from `main`, the numbers before, when it succeeds, when it is rolled back (Russian) | open, 2026-12-24; begins after the current piece of the gameplay session |
| [2026-12-24-helper-for-a-day.md](2026-12-24-helper-for-a-day.md) | Claude (the gameplay session): the quest «Помощник на день»: a mechanic of the works teaches to find the cause by a sign and two readings, then the hint that names the unit goes off (Russian) | open, 2026-12-24; the next piece, not begun |
| [2026-12-24-repair-in-the-world.md](2026-12-24-repair-in-the-world.md) | Claude (the gameplay session): repair as a part of the world: a repairman's missions, a repairman on call, a workshop that spends real materials, its bench for simple modules (Russian) | open, 2026-12-24; not begun, after the quest |
| [2026-12-24-stories-after-play.md](2026-12-24-stories-after-play.md) | Claude (the next gameplay session): Alex played the five stories: audit the bench and the mining, find the compromise for the workshops, propose changes to every story and agree them with Alex before building (Russian) | open, 2026-12-24; nothing begun |
| [2026-12-24-field-diagnostics.md](2026-12-24-field-diagnostics.md) | Claude (the next gameplay session): repair with one's own hands, a diagnostic kit from the vehicle's box, a pack that opens as one stands, screens for the driver and the second, a navigator (Russian) | open, 2026-12-24; the cooling of the rover is accepted; all the other machines of the four vehicles are built and wait for him; the queue of what is left is there |
| [2026-12-24-cooler-and-kit-parts.md](2026-12-24-cooler-and-kit-parts.md) | Claude, the art session: the parts of the first repair by hand (the cooling of the rover, the diagnostic case, its place in the cab, the jack and its box): sizes, what moves, where the hands hold, the states (Russian) | open, 2026-12-24 |
| [2026-12-20-mvp-specs-review.md](2026-12-20-mvp-specs-review.md) | Codex (Astra): Claude's review of the MVP specification set (#115, #116), Alex's rulings of 20 Dec and what to detail in briefs 02–13 (Russian) | open, 2026-12-20 |
| [2026-12-15-claude-takeover.md](2026-12-15-claude-takeover.md) | Claude: take over the project, roll back Codex's work, greybox stage А (Russian) | **closed**, 2026-12-22; a short note |

## How a brief is written

Alex sets the product request; he does not need to say how the code is done. The
agent decides the how, inside the vision, the rules and the decisions. A brief is
at most two pages and has these parts, in this order. A task that does not change
the game writes "none" in parts 2, 3 and 6.

1. **The product request in Alex's words.** Quote him; do not retell. Add what the
   player or Alex gets when it is done.
2. **The pillar and the scene.** The pillar of [../vision.md](../vision.md) the
   work moves, and the answer to its question. Then the scene in 3 to 5 sentences:
   what the player does by hand and what they see happen.
3. **The links to the world.** Where the thing came from, where the result goes,
   who else will notice, and by what the player sees the result: a device, a
   sound, behaviour. If nobody notices, the work is not connected yet: say so.
4. **What the agent decides,** and what goes to Alex: only what argues with the
   vision or is hard to undo.
5. **Rules and decisions that apply.** Rule codes (BODY-n, WORLD-n, EX-n) from
   [../rules/](../rules/README.md) and ADRs in force from
   [../decisions/](../decisions/README.md).
6. **Practice.** Up to three reviews (ПВ-NNN) from
   [../research/](../research/README.md), each with one to three lines of its «what
   we take» and «what we do not take». Whoever does the task reads these lines, not
   the whole review. An example is inspiration, never a spec. A new kind of thing
   also names its samples: [Samples](#samples-образцы) below.
7. **Done means.** What can be checked: the checks of `AGENTS.md`, the rule checks,
   and how Alex can check it (a page, a place on the route, what to try).
8. **Do not touch.** Files, branches and hot spots that are out of scope.
9. **If stuck.** Who answers, or that nobody does, and what to do then.

Template:

```markdown
YYYY-MM-DD · Author · Status: open

# Task: <title>

## The product request
> Alex's words.
What the player or Alex gets.

## The pillar and the scene
Pillar: … Its question: … Our answer: …
The scene: …

## The links to the world
From: … To: … Who notices: … How the player sees the result: …

## What the agent decides
You: … Alex: …

## Rules and decisions
- BODY-…, WORLD-… (why each applies). ADR ….

## Practice
- ПВ-…: we take … we do not take …
- Main sample: <link, author>: we take … sizes, or steps and time: …
- For details, two to four: <link, author>: we take …
- We avoid: … Our own: …

## Done means
- The checks of AGENTS.md and the rule checks pass.
- How Alex checks it: …

## Do not touch
- …

## If stuck
- …
```

## Samples (Образцы)

Accepted by Alex on 2026-12-24 («Супер, тогда давай берем ее. Правила.»), in the
wording of the art session. The text is kept in Russian as it was accepted.

1. Новый вид вещи начинается с одного главного образца и двух-четырёх на детали.
   Повторы и мелочи без разбора.
2. О каждом одна фраза: что берём. У главного ещё размеры, а в игре и интерфейсе
   шаги и время.
3. Две строки в конце: чего избегаем и что тут своё. Если «своё» пусто, работу не
   начинать.
4. До вида известно, что человек здесь делает, откуда смотрит и что трогает.
5. Черновик кладём рядом с главным образцом и пишем, чем он хуже. Потом показываем.

**Point 4 is part 2 of the brief,** «The pillar and the scene»
([How a brief is written](#how-a-brief-is-written)): write it there once, and add
where the person looks from.

**Where it is written:** the samples of a thing live in its brief, part 6; work that
goes without a brief of its own writes them in its plan.
[../references/](../references/README.md) lists only the examples an ADR leans on.
Other people's pictures come only as a link with the author, never as a file.

**Not proven yet:** the rule grew out of the work on the look. For gameplay and sound
it has not been tried; whoever uses it there first writes in the pull request what
helped and what did not.

**Examples.** Alex called these «абсолютно крутейшие вещи». They are older than the
rule, so they show the result and not every line of the form. They are not in `main`:
the links lead to fixed commits of the working branches.

- Three rooms of «Перевал»: [the sorting hall](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L578), [the entrance](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L649) and
  [the canteen](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L691). The canteen says what is taken from its samples.
- The new city: [ПВ-050](https://github.com/another-worlds/cascade/blob/48d1a0f1fb8dd857cd4f2d5954ffc47f6a81dfdf/docs/research/2026-12-23-lorville-walking-path.md), our walk set beside Lorville's, with what we take, what
  we do not take and where ours is worse.

## Handing work over

Claude and Codex must be able to pick up each other's work from a clean
session. When a task stops before it is merged, leave in its pull request:

- **Goal and limits:** what the player or Alex gets, what is out of scope.
- **State:** the branch, the last commit that passed the checks, what is
  unfinished.
- **Basis:** the rules, ADRs, tests and Alex's words the work rests on.
- **Evidence:** what was run and where, what was not checked and why.
- **Next:** the next check to run, the open risk, who decides what is left.
