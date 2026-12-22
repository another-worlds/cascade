# 0023. Playability evidence from design to review (Проверка игрового опыта)

Status: proposed, 2026-12-14. Author: Codex. Product basis: Alex's request to
make learning and visual comprehension permanent review requirements.

**Superseded** on 2026-12-15 by [ADR 0028](0028-roll-back-the-codex-chain.md): the code it describes was rolled back. The text below is kept as a record; the tag `archive/codex-2026-12-14` holds the code.

## Context

The first Day One routes prove connectivity and conservation. A route bot
already knows every control, device and destination. During review people
struggled to interpret modules and had to infer what happened at the next
location. The scene's help was hard to reopen and a camera-relative drawing
pass moved a world-space facade pattern.

## Decision

Apply [PLAY](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/rules/playability.md) to player-facing tasks and surface it
in the common agent rules, brief format and PR review. Track separate
evidence for regressions a script can detect and behavior that requires an
uncoached player. Use the existing route and debugger for real state
checkpoints. Store the current design proposal outside the old vision
summary until Alex settles the opening experience.

Make the control reference available through the existing system menu under
EX-1 and WORLD-3. The greybox build adds a small help module around the
existing menu and state readers. The scene owns movement and the Rust core
owns workshop state. The help content reads them. This avoids concurrent
edits to the large Day One file while the stage A and B PRs are open.

## Consequences

Features get a testable purpose and review evidence before their styling is
expanded. Core/route CI, browser UI checks and player sessions answer
different questions. A short observation session remains necessary for a
claim about first-time comprehension. Migration of existing screens and
surfaces is tracked in the current design proposal.

## Basis

- [Portal developer commentary](https://combineoverwiki.net/wiki/Developer_commentary/Portal)
- [Valve's design and playtesting process](https://www.gamedeveloper.com/design/the-cabal-valve-s-design-process-for-creating-i-half-life-i-)
- [Progressive disclosure, Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/)
- [Use of color, W3C](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
