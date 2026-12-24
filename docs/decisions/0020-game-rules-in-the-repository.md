# 0020. The game rules live in the repository, apart from their examples

Amended by [ADR 0055](0055-closed-documents-live-in-git.md), 2026-12-22: the
draft DEPTH is closed.

Date: 2026-12-14. Status: accepted after Alex's go, 2026-12-14. The rule
groups BODY and WORLD are accepted; DEPTH is a draft. Research: the Claude
page «Cascade: как встроить правила и примеры в документацию проекта»,
https://claude.ai/artifact/K4GtJMCviViLZcwPYui4P4 (it calls this ADR 0017,
then 0018; the number moved to 0020 because open Codex pull requests hold
0017 and 0018).

## Context

Alex set the rules that tie the player to the world: the camera is in the
body's eyes, actions are done by a body or a tool, interfaces have a carrier,
no loading screens, no teleport, no pause, one world at real scale. He asked
to make them formal and to mark the rules apart from the examples, "so that
there are no mistakes about the vision behind them". The rules lived on a
Claude page, which Codex cannot open, and Codex's pull request #4 built
sandboxes as separate worlds that break them, partly because rule 3 of its
overnight brief asked for separate pages.

## Decision

1. **The rules live in `docs/rules/`**, one file per group: `body.md`,
   `world.md`, `depth.md`, and `README.md` with the principles, the list,
   the exceptions EX-1 to EX-4 and the numbering. The Claude page stays the
   full Russian version with the reasoning.
2. **Examples live apart**, in `docs/rules/examples/`. Each is marked "Example,
   not a spec" and names its rule; examples carry no requirements. If an
   example and a rule differ, the rule wins (ISO/IEC Directives Part 2,
   ГОСТ 1.5-2001).
3. **Each rule has a number, the rule, a check and its exceptions.** Numbers
   never change and are never reused; a retired rule stays, marked.
4. **Strength words** follow BCP 14 (RFC 2119, RFC 8174): MUST and MUST NOT in
   capitals only in rules.
5. **This ADR records why; the rule files hold the current text.** A new
   exception or a new group needs Alex's decision and a new ADR.
6. **`AGENTS.md` points to the rules, it does not copy them.** "Done means"
   asks a change to what the player sees or does to name the rules it
   touches; "Code Review Rules" flags a loading screen, a teleport, a pause or
   a camera outside the body that has no exception number. The pull request
   template has a line "Rules touched".
7. **Checks.** A check that can run becomes a test whose message names the
   rule (`WORLD-2: jump of 340 m at frame 812, see docs/rules/world.md`), and
   the bad examples become negative tests it must catch. Writing these checks
   is a separate task ([plans/greybox-end.md](../plans/greybox-end.md)).
8. **The overnight brief is corrected.** Rule 3 of
   `docs/tasks/2026-12-12-codex-overnight.md` now says that sandboxes are
   places in the one world of `day1.html` (WORLD-4), and a separate page is
   only a test bench.

## Consequences

- Every agent can read and cite the rules; reviews can name a rule number.
- The rules add work to scenes that were built as separate pages (Codex PR #4).
- DEPTH may still change; while it is a draft, agents treat it as a strong
  recommendation and flag conflicts.

## Sources

Summary: [research/2026-12-14-rules-in-the-docs.md](../research/2026-12-14-rules-in-the-docs.md)
and [research/2026-12-14-two-rules.md](../research/2026-12-14-two-rules.md).

- https://www.rfc-editor.org/rfc/rfc2119, https://www.rfc-editor.org/rfc/rfc8174.html
- https://metanorma.github.io/mn-samples-iso/documents/directives/part2/document.html
- https://meganorm.ru/Data1/10/10119/index.htm (ГОСТ 1.5-2001)
- https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- https://www.thoughtworks.com/en-ca/radar/techniques/architectural-fitness-function
- https://agents.md/, https://learn.chatgpt.com/docs/agent-configuration/agents-md
