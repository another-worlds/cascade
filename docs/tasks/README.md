# Tasks for agents (Задания агентам)

Status: index and the formats. Briefs that Alex or Claude give to an agent,
and how work is handed over. Names: `YYYY-MM-DD-topic.md`. A brief that is
done stays, with its status line updated.

| Brief | For | Status |
| --- | --- | --- |
| [2026-12-24-ship-terminal.md](2026-12-24-ship-terminal.md) | Claude: a ship terminal like ASOP and the pilot's own hangar, where the ship really comes on its pallet; before the water run (Russian) | built, waits for Alex to play it, 2026-12-24 |
| [2026-12-24-hangars-handover.md](2026-12-24-hangars-handover.md) | Claude, the session after the rotating hangars: what is done and where, Alex's words, the demo test set, and the next work, the water run (Russian) | open, 2026-12-24 |
| [2026-12-24-stories-after-play.md](2026-12-24-stories-after-play.md) | Claude (the next gameplay session): Alex played the five stories: audit the bench and the mining, find the compromise for the workshops, propose changes to every story and agree them with Alex before building (Russian) | open, 2026-12-24; nothing begun |
| [2026-12-24-field-diagnostics.md](2026-12-24-field-diagnostics.md) | Claude (the next gameplay session): repair with one's own hands, a diagnostic kit from the vehicle's box, a pack that opens as one stands, screens for the driver and the second, a navigator (Russian) | open, 2026-12-24; the first piece, the cooling of the rover, is played; his corrections (sockets under the cover, the case in the cab, the jack by hand, the free mouse) are built and wait for him; the queue of what is left is handed over there |
| [2026-12-24-cooler-and-kit-parts.md](2026-12-24-cooler-and-kit-parts.md) | Claude, the art session: the parts of the first repair by hand (the cooling of the rover, the diagnostic case, its place in the cab, the jack and its box): sizes, what moves, where the hands hold, the states (Russian) | open, 2026-12-24 |
| [2026-12-20-mvp-specs-review.md](2026-12-20-mvp-specs-review.md) | Codex (Astra): Claude's review of the MVP specification set (#115, #116), Alex's rulings of 20 Dec and what to detail in briefs 02–13 (Russian) | open, 2026-12-20 |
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
