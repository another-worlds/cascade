# Putting rules and examples into the project docs (Правила в документации)

Status: research, 2026-12-14. Full Russian text: the Claude page «Cascade: как
встроить правила и примеры в документацию проекта»,
https://claude.ai/artifact/K4GtJMCviViLZcwPYui4P4. Led to
[ADR 0020](../decisions/0020-game-rules-in-the-repository.md).

## Findings

- **Rules belong in the repository.** An agent sees only what lies next to the
  code; Codex already recorded that the Claude page did not open for it.
- **Normative text and examples are kept apart.** ISO/IEC Directives Part 2
  (examples and notes carry no requirements; a document must work without
  them) and ГОСТ 1.5-2001 do this. Game studios keep design pillars short and
  checkable, and the GDD a living document.
- **Strength words:** MUST / MUST NOT / SHOULD per BCP 14 (RFC 2119, RFC 8174)
  in English files; in Russian, the ГОСТ 1.5 forms «должен», «не
  допускается», «допускается», «рекомендуется». Examples use neither.
- **A decision is kept apart from the rule** (Nygard's ADR): the ADR records
  why and when; the living rules file holds the current text; a new exception
  is a new ADR.
- **Agents:** `AGENTS.md` gets pointers, not the rules; `CLAUDE.md` imports
  `AGENTS.md`; `CODEX.md` belongs to Codex; a nested `apps/greybox/AGENTS.md`
  is not needed, because Claude Code would not read it.
- **Rule to check** (fitness functions, specification by example): each rule
  has a check; bad examples become negative tests the check must catch, like
  `should_panic` in Rust; the error message names the rule, so an agent can
  fix it alone. What a machine cannot check goes into Code Review Rules.

## Checks proposed for the greybox route

| Rule | Check | Where |
| --- | --- | --- |
| BODY-1 | In every frame the camera equals the eyes of the body (1.65 m above support) within a tolerance | A walk of the «Первый день» route in Node, like `CHECK=1` in `measure.mjs` |
| WORLD-3, BODY-3 | While a device screen is open the world clock runs and the camera does not jump | The same walk; "is it a device in the world" at review |
| BODY-2 | Every fact that moves a thing names an executor and a tool; replaying the journal gives the same world | A core property test next to `fold.rs` |
| WORLD-2, WORLD-1 | \|Δpos\| ≤ v_max · Δt in every frame, no loading screens | The route walk |
| WORLD-4 | All places of the route in one coordinate system; the hab reaches the workshop and the launch | The route walk |
| Exceptions | Pause, fade or loading only with an EX-n mark in the code | A text check in CI, later |

## Not verified

The Cursor rules page redirected elsewhere (Cascade does not use Cursor).
ГОСТ 1.5-2001 was not read in full.

## Sources

- https://www.rfc-editor.org/rfc/rfc2119, https://www.rfc-editor.org/rfc/rfc8174.html
- https://metanorma.github.io/mn-samples-iso/documents/directives/part2/document.html
- https://meganorm.ru/Data1/10/10119/index.htm
- https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- https://cucumber.io/blog/example-mapping-introduction
- https://en.wikipedia.org/wiki/Specification_by_example
- https://www.thoughtworks.com/en-ca/radar/techniques/architectural-fitness-function
- https://doc.rust-lang.org/rustdoc/write-documentation/documentation-tests.html
- https://agents.md/
- https://learn.chatgpt.com/docs/agent-configuration/agents-md
- https://code.claude.com/docs/en/memory, https://code.claude.com/docs/en/best-practices
- https://zby.github.io/commonplace/sources/harness-engineering-leveraging-codex-agent-first-world
- https://gamedevsjourney.substack.com/p/design-pillars-whats-your-game-really
- https://gamedeveloper.com/business/agile-game-development-part-2-design-pillars
- https://gamedeveloper.com/design/how-to-write-a-game-design-document
- https://gamedeveloper.com/design/video-one-page-designs
- https://www.diataxis.fr/start-here/
