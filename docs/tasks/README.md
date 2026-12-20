# Tasks for agents (Задания агентам)

Status: index and the formats. Briefs that Alex or Claude give to an agent,
and how work is handed over. Names: `YYYY-MM-DD-topic.md`. A brief that is
done stays, with its status line updated.

| Brief | For | Status |
| --- | --- | --- |
| [2026-12-20-scale-integration.md](2026-12-20-scale-integration.md) | Claude: first integrated test of scale, from the city through ST-400 to the moon and back | draft by Astra, 2026-12-20; implementation not authorized |
| [2026-12-20-mvp-specs-map.md](2026-12-20-mvp-specs-map.md) | The full MVP specification map and integration dependencies; no reduction of scope | draft, 2026-12-20; 13 draft briefs, implementation not authorized |
| [2026-12-20-cargo-handover.md](2026-12-20-cargo-handover.md) | Claude 02 · Чужой груз, передача и оплата | draft by Astra, 2026-12-20 |
| [2026-12-20-places-and-routes.md](2026-12-20-places-and-routes.md) | Claude 03 · Пять центров, станции и аванпосты | draft by Astra, 2026-12-20 |
| [2026-12-20-freight-work.md](2026-12-20-freight-work.md) | Claude 04 · Перевозка как самостоятельная профессия | draft by Astra, 2026-12-20 |
| [2026-12-20-mining-and-water.md](2026-12-20-mining-and-water.md) | Claude 05 · Добыча и снабжение водой | draft by Astra, 2026-12-20 |
| [2026-12-20-refining-and-crafting.md](2026-12-20-refining-and-crafting.md) | Claude 06 · Переработка руды и изготовление своего изделия | draft by Astra, 2026-12-20 |
| [2026-12-20-maintenance.md](2026-12-20-maintenance.md) | Claude 07 · Обслуживание и ремонт своей и чужой техники | draft by Astra, 2026-12-20 |
| [2026-12-20-dispatch.md](2026-12-20-dispatch.md) | Claude 08 · Диспетчер и работа руками | draft by Astra, 2026-12-20 |
| [2026-12-20-law-and-assistance.md](2026-12-20-law-and-assistance.md) | Claude 09 · Наблюдение, помощь и репутация | draft by Astra, 2026-12-20 |
| [2026-12-20-ship-interception.md](2026-12-20-ship-interception.md) | Claude 10 · Космический перехват и возвращение рейса в работу | draft by Astra, 2026-12-20 |
| [2026-12-20-outpost-combat.md](2026-12-20-outpost-combat.md) | Claude 11 · Пеший бой за работающий аванпост | draft by Astra, 2026-12-20 |
| [2026-12-20-return-and-recovery.md](2026-12-20-return-and-recovery.md) | Claude 12 · Жильё, гибель и восстановление | draft by Astra, 2026-12-20 |
| [2026-12-20-shared-replay.md](2026-12-20-shared-replay.md) | Claude 13 · Самостоятельная игра и повторное посещение | draft by Astra, 2026-12-20 |
| [2026-12-12-codex-overnight.md](2026-12-12-codex-overnight.md) | Codex: the greybox tutorial chain (Russian) | done overnight 12–13 Dec (PRs #3, #4); rule 3 corrected 2026-12-14 |
| [2026-12-14-codex-stage-a.md](2026-12-14-codex-stage-a.md) | Codex: greybox stage А, the closed loop without combat (Russian) | closed 2026-12-15: replaced by the takeover brief |
| [2026-12-14-codex-stage-b.md](2026-12-14-codex-stage-b.md) | Codex: greybox stage Б, the whole plan with combat, on top of А (Russian) | closed 2026-12-15: replaced by the takeover brief |
| [2026-12-15-claude-takeover.md](2026-12-15-claude-takeover.md) | Claude: take over the project, roll back Codex's work, greybox stage А, then Б on Alex's word (Russian) | open, 2026-12-15 |

## How a brief is written

Alex sets the product request; he does not need to say how the code is done.
The agent decides the how, inside the rules and decisions. A brief has these
parts, in this order:

1. **The product request in Alex's words.** Quote him; do not retell. Add
   what the player or Alex gets when it is done.
2. **Rules and decisions that apply.** Rule codes (BODY-n, WORLD-n, DEPTH-n,
   EX-n) from [../rules/](../rules/README.md) and ADR numbers from
   [../decisions/](../decisions/README.md). Examples are inspiration, never a
   spec; say so.
3. **Done means.** What can be checked: the commands of `AGENTS.md`, the rule
   checks, and how Alex can check it in the greybox (a page, a place on the
   route, what to try).
4. **Do not touch.** Files, branches and hot spots that are out of scope.
5. **If stuck.** Who answers, or that nobody does, and what to do then.

Template:

```markdown
YYYY-MM-DD · Author · Status: open

# Task: <title>

## The product request
> Alex's words.
What the player or Alex gets.

## Rules and decisions
- BODY-…, WORLD-…, DEPTH-… (why each applies). ADR ….
- Examples in docs/rules/examples/ illustrate; they are not specs.

## Done means
- Checks of AGENTS.md pass; the rule checks pass.
- How to check in the greybox: …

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
