# Architecture of the docs, checked against practice (Архитектура документов)

Status: research, 2026-12-14. Full Russian text: the Claude page «Cascade:
архитектура документов», https://claude.ai/artifact/88wo36MbvRCMDre6TkpsTZ.
Led to [ADR 0019](../decisions/0019-docs-architecture.md) and the map
[../README.md](../README.md).

## How the agents read documents

| | Claude Code | Codex |
| --- | --- | --- |
| Loads at start | `CLAUDE.md` in the working folder and above; ours imports `@AGENTS.md` | `AGENTS.md` from the repo root down to the working folder, one file per folder |
| Nested files | a nested `CLAUDE.md` loads when a file there is opened; a nested `AGENTS.md` only if there is no `CLAUDE.md` | only along the path to the working folder |
| Imports | `@path`, up to four levels; the whole file loads | none; `@path` is plain text |
| Size | aim under 200 lines with imports | all files up to 32 KiB by default |
| Path-scoped rules | `.claude/rules/*.md` with `paths:` | none |
| Claude pages | opens them with access | does not open them |

So: the map starts in the root `AGENTS.md`; the full list is in
`docs/README.md`; no nested `AGENTS.md` for now; what an agent must follow
lives in the repository.

## Checked against practice

| Practice | What we take | What we leave and why |
| --- | --- | --- |
| Claude Code memory | `CLAUDE.md` imports `AGENTS.md`; under 200 lines | importing `docs/` with `@`: it saves no context |
| Codex `AGENTS.md` | one root file, far from the 32 KiB cap | nested `AGENTS.md`: Claude Code would not read them |
| agents.md, OpenAI's harness notes | `AGENTS.md` as a short map; rules checked by scripts | an encyclopedia in `AGENTS.md` |
| llms.txt | the map's shape: title, summary in a quote, "name: what" lines | a separate `llms.txt`: it is for websites; a second map would drift |
| Diátaxis | norm apart from explanation; groups by reader's need; up to seven lines a group | exactly four types: Diátaxis is an approach, not a scheme |
| Docs as code (Write the Docs) | git, changes by pull request, automatic checks | a separate docs site: GitHub renders Markdown |
| Google docguide | a README in each folder; docs change in the same PR as code; dead plans removed | deleting rules and decisions: they are marked superseded |
| MADR, Fowler | `NNNN-topic.md`, status superseded with a link, accepted text not edited | |
| adr-log | an index, one line per record | generating it now: by hand is simpler, CI checks completeness |
| GitHub CONTRIBUTING | the same content lives in `AGENTS.md` "How we work" | a separate `CONTRIBUTING.md` until other people join |
| Game Developer on GDDs | a hub of links, a living document, a backlog outside the design | one giant GDD |

The main point is not the folders but the rule "every document is in the
map", enforced in CI; without the check a map goes stale in weeks, as wikis
do.

## Sources

Read on 2026-12-14.

- https://code.claude.com/docs/en/memory
- https://learn.chatgpt.com/docs/agent-configuration/agents-md
- https://agents.md
- https://llmstxt.org/
- https://diataxis.fr/start-here/, https://diataxis.fr/complex-hierarchies/
- https://www.writethedocs.org/guide/docs-as-code/
- https://google.github.io/styleguide/docguide/best_practices
- https://google.github.io/styleguide/docguide/READMEs
- https://adr.github.io/madr/
- https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html
- https://github.com/adr/adr-log
- https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors
