# 0028. Roll back the Codex chain and keep what is worth keeping (Откат цепочки Codex)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex, 15
December: «Работу кодекса мы полностью откатим, она неудовлетворительная»
and «попробуй экспертно достать из него что-то». Brief:
[../tasks/2026-12-15-claude-takeover.md](../tasks/2026-12-15-claude-takeover.md).
Supersedes [0017](0017-workshop-inventory.md), [0018](0018-linked-hangar-pages.md),
[0021](0021-day-one-seamless-route.md), [0022](0022-combat-on-the-day-one-route.md)
and [0023](0023-playability-evidence.md).

## Context

On 14 December the Codex chain (PR #3 with #4, #6–#9, #11) was merged into
`main` as commit `8d98c8c`. The review of the same day found that it built a
second world beside the core:

- `workshop.rs` and `day_one.rs` keep their own ids, results and kinds
  outside the catalog, with unchecked arithmetic, so money and mass rules of
  the core (ADR 0003, 0004) do not hold there. The greybox ended up with three
  money systems.
- The mechanic makes modules from nothing, and things are installed through
  the hull (BODY-2). The flight view is a camera outside the body (BODY-1).
  Help and state are HTML layers over the view (BODY-3). Several tasks got
  separate pages (WORLD-4).
- The route reached the station and back, but on rails; the station is an
  empty box.

Three problems are older than Codex and stay after the rollback: the world
of the greybox lives in `day1.html`, the simulation steps by frame, and
`measure.mjs` cannot fail on a broken core (the page swallows the error).
They are tasks of stage А.

## Decision

1. **Revert, do not rewrite history.** The tag `archive/codex-2026-12-14`
   points at `8d98c8c`; the `codex/*` branches stay. One commit on `main`
   reverts the merge (`git revert -m 1 8d98c8c`).
2. **Keep what never depended on it.** Hangar T-3 ([0027](0027-hangar-t3-service-hall.md))
   stays whole: `cascade-web` keeps `ServiceHall`, `build.sh` keeps copying
   and checking the hangar modules, and its CI steps move from the Codex
   job `day-one-route` to a job of their own, `hangar-t3`. The fix that makes
   `measure.mjs` find its temporary file on Windows also stays.
3. **Keep the record.** ADRs 0017, 0018, 0021–0023 stay in the repository,
   marked superseded by this one. PLAY ([rules/playability.md](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/rules/playability.md))
   stays a proposal that binds nobody (Alex, 14 December, Q6); its mandatory
   mentions leave `AGENTS.md`, the pull request template and the brief
   format. The learning proposal ([design/first-day-learning.md](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/design/first-day-learning.md))
   stays, marked that its prototype was rolled back. Numbers 0024–0026 of the
   closed Codex pull requests #10 and #14 stay unused.
4. **Carry ideas, not code.** What is worth keeping is moved by new commits,
   rewritten on the core. A reverted merge cannot be merged again, so nothing
   comes back by re-merging a `codex/*` branch.

| From the archive | Decision | Why |
| --- | --- | --- |
| The frame check of `route.mjs` (camera in the head, a step of at most v_max·dt, the page did not change, no curtain over the view) and its negative self-checks | Take, as the base of the route bot | It checks BODY-1, WORLD-1, WORLD-2 and WORLD-4 with negative tests, as the stage А exit criteria require |
| Core test scenarios: remote action refused, every gram kept through paid inventory and freight, specific and atomic slot errors, nested capacity, replayable moves | Take the scenarios, rewrite them on `World` and `Catalog` | Good specifications of behaviour; the types under them are the second world |
| Atomic apply: a command is checked on a copy, and a refusal changes neither the state nor the journal | Take the idea | It is ADR 0004 (every change is a fact) |
| Flight in one coordinate system at real distances, drawing relative to the camera, the station built while the ship travels | Take the idea, write new code | It is the seamless path of the plan; the code was tied to the outside camera and HTML layers |
| A freight lift and a manipulator drone that move things continuously | Take the idea | It is BODY-2: a tool in the world moves things |
| Visor readings and diagnostics (PR #14) | Take the idea | It is BODY-3: an interface on a device |
| Hangar audit and city-scale frames (PR #10, ADR 0025) | Read as input for stage А | Not merged: the next stage |
| The local debugger with checkpoints | Optional | Tied to the rolled-back route |
| `workshop.rs`, `day_one.rs`, the `yard*`, `workshop`, `freight`, `flight`, `sandboxes` and `learning` pages, the changes to `day1.html` and `measure.mjs` | Roll back | Second world and money from nothing; separate pages; HTML layers; outside camera |

## Consequences

- «Первый день» goes back to the route of ADR 0013: hab, lift, metro,
  spaceport, booth Б-12, hangar, first flight over the city. There is no
  station and no market until stage А builds them on the core.
- CI loses the Codex route checks; they checked only the rolled-back code.
  Stage А brings a route bot that checks the rules on every frame and fails
  on a bad frame.
- Codex reviews and writes draft specs; Claude writes the code
  (`AGENTS.md`, «Who decides»).

## Sources

- Git documentation, `git revert -m`: reverting a merge keeps the history and
  makes the merged changes unmergeable again,
  https://git-scm.com/docs/git-revert and the howto «revert a faulty merge»,
  https://github.com/git/git/blob/master/Documentation/howto/revert-a-faulty-merge.adoc
- Michael Nygard, «Documenting Architecture Decisions» (2011): a superseded
  decision is kept and points to the newer one,
  https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
