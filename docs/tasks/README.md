# Tasks for agents (Задания агентам)

Status: index and the formats. Briefs that Alex or Claude give to an agent,
and how work is handed over. Names: `YYYY-MM-DD-topic.md`. Only open briefs live
here. A brief that is done is deleted, and its text stays in the git history;
what it decided goes to an ADR or to the plan, and what waits for someone goes to
[«Сейчас»](../checkpoints.md). A brief that other files still link to becomes a
short note marked «закрыто».

| Brief | For | Status |
| --- | --- | --- |
| [2026-12-22-first-delivery.md](2026-12-22-first-delivery.md) | The first brief in the new form: delivering someone else's cargo, brief 02 of the MVP on two pages (Russian) | a sample, waits for the OK of Alex and Misha |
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
   what the player does by hand and what they see happen. Put one to three
   pictures in the brief, stored in the repository with their author (Alex,
   2026-12-20: «Скриншоты внутрь или арты внутрь ТЗ»).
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
   we take»; for the MVP take the lines from
   [ПВ-046](../research/2026-12-22-what-holds-for-the-mvp.md). Whoever does the
   task reads these lines, not the whole review. An example is inspiration, never
   a spec.
7. **Done means.** What can be checked: the checks of `AGENTS.md`, the rule checks,
   and how Alex can check it (a page, a place on the route, what to try).
8. **Do not touch.** Files, branches and hot spots that are out of scope.
9. **If stuck.** Who answers, or that nobody does, and what to do then.

A filled example: [2026-12-22-first-delivery.md](2026-12-22-first-delivery.md).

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
- ПВ-…: we take …

## Done means
- The checks of AGENTS.md and the rule checks pass.
- How Alex checks it: …

## Do not touch
- …

## If stuck
- …
```

## Handing work over

Claude and Codex must be able to pick up each other's work from a clean
session. When a task stops before it is merged, leave in its pull request:

- **Goal and limits:** what the player or Alex gets, what is out of scope.
- **State:** the branch, the last commit that passed the checks, what is
  unfinished.
- **Basis:** the rules, ADRs, tests and Alex's words the work rests on.
- **Evidence:** what was run and where, what was not checked and why.
- **Next:** the next check to run, the open risk, who decides what is left.
