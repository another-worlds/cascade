# 0019. One map of the documents, nine fixed sections

Amended by [ADR 0055](0055-closed-documents-live-in-git.md), 2026-12-22: a closed
document leaves the tree.

Date: 2026-12-14. Status: accepted after Alex's go, 2026-12-14 ("сделаем это
всё одним PR … я рассчитываю, что у нас будет полнота документов в
репозитории"). Full Russian text: the Claude page «Cascade: архитектура
документов», https://claude.ai/artifact/88wo36MbvRCMDre6TkpsTZ. That page
calls this ADR 0017; the number moved to 0019 because the open Codex pull
requests #3 and #4 hold 0017 and 0018.

## Context

The technical part of the docs was in good shape: a map of the code in
`AGENTS.md`, ADRs, checkpoints, a glossary. The game rules, the lore, the
design of systems, the research and the plans lived only on Claude pages.
Codex cannot open those pages (`CODEX.md` says the vision page did not open
for it), so what an agent had to follow was out of its reach. `docs/` had no
table of contents, the ADRs had no index, and `docs/codex/` was named after an
agent, not after what it holds.

How the agents read documents (sources below):

- Claude Code loads `CLAUDE.md`; ours imports `@AGENTS.md`. Keep it under
  about 200 lines with the import; an import loads the whole file, it saves
  no context. A nested `AGENTS.md` is read only when no `CLAUDE.md` exists.
- Codex loads `AGENTS.md` from the root down to the working folder, up to
  32 KiB in all, and does not follow `@path`.
- So both agents reliably see only the root `AGENTS.md`. The map has to start
  there, and everything else has to be one link away.

## Decision

1. **Nine fixed sections in `docs/`.** `vision.md`, `glossary.md`,
   `checkpoints.md`, and the folders `rules/`, `decisions/`, `design/`,
   `lore/`, `plans/`, `research/`, `tasks/`. A new section needs a new ADR.
   The norm (`rules/`, `decisions/`) is kept apart from explanation
   (`design/`, `lore/`, `research/`), as Diátaxis advises.
2. **Two levels of map.** `AGENTS.md` names the sections, not the files, so it
   does not grow ("Where things are"). `docs/README.md` lists every section
   and the main documents, one line each, in the shape of llms.txt: a title, a
   summary in a quote, sections of "name: what it is" lines. It is written in
   Russian, because Alex reads it first on github.com; every other document in
   `docs/` stays in English, as before (rule 7 of the Codex overnight brief), with
   Russian names in brackets.
3. **An index in each folder.** Every folder has a `README.md` that lists all
   its files with a status. `decisions/README.md` is the ADR index.
4. **A status line under each title:** status (draft, accepted, frozen,
   retired, superseded), date, and the source page if there is one. A superseded
   document is not deleted; it points to the newer one (MADR).
5. **Claude pages are outside.** The repository holds a summary that is enough
   to work from, with a link to the page. The page stays the full version.
   What an agent must follow lives in the repository; where the two differ,
   the repository wins for agents and the difference goes to Alex.
6. **Order of authority.** Alex's word, then `rules/`, then `decisions/`, then
   everything else. An agent does not fix a conflict silently; it names it in
   the pull request.
7. **Links run both ways.** A rule names the ADR it was accepted in; an ADR
   names its research; a checkpoint names its plan in `plans/`.
8. **File names:** Latin, lower case, hyphens. ADRs `NNNN-topic.md`; research
   and tasks `YYYY-MM-DD-topic.md`; the rest by topic, without a date.
9. **A check in CI.** `scripts/check-docs.mjs` (Node, no dependencies) fails
   when a Markdown file in `docs/` is missing from its folder's `README.md`,
   when a folder is missing from `docs/README.md`, or when a relative link in
   `docs/` or in the root Markdown files points to nothing. The `docs` job in
   `.github/workflows/ci.yml` runs it.
10. **`docs/codex/` becomes `docs/tasks/`.** The section "Handing work over"
    moves from `AGENTS.md` to `docs/tasks/README.md`, which keeps
    `AGENTS.md` and `CLAUDE.md` together under 200 lines.

The interface for a person is github.com itself: a folder shows its
`README.md`, relative links click through, tables are short, and
`docs/README.md` has a block «Как проверить» that says where to look to check
a rule, a decision or the greybox criteria. No site generator for now.

**Frozen** marks a document about an idea the greybox has not tested yet. It
is not updated until the condition in its status line is met (Agile Modeling:
document stable things, document late). The PR template stays a prompt; CI
does not check the description, so the template costs an agent nothing when
a section does not apply. Turn that check on again only if pull requests keep
coming without «How to check it in the greybox».

## Options considered

- **A docs site (MkDocs, Docusaurus, GitHub Pages).** Not now: GitHub already
  renders Markdown, and a site adds a build to keep green. A later option if
  search across documents becomes the bottleneck.
- **Separate `llms.txt`.** No: the standard is for websites, and a second map
  would drift from the first. `docs/README.md` takes its shape instead.
- **Nested `AGENTS.md` per folder.** No: Claude Code does not read them while
  `CLAUDE.md` exists, so the two agents would see different rules.
- **Exactly the four Diátaxis types.** No: Diátaxis calls itself an approach,
  not a scheme; a game needs rules, lore and plans as well.
- **A generated ADR index (adr-log).** Not now: sixteen records are easy by
  hand, and CI checks the index is complete.

## Consequences

- Every new document costs one line in its folder's `README.md`; CI enforces
  it, so the map does not rot.
- `AGENTS.md` grows by one short section and loses "Handing work over".
- Moved paths break old links outside the repository (Claude pages). The pages
  keep working; the repository copy is the one agents use.

## Sources

Read on 2026-12-14. Summary: [research/2026-12-14-docs-architecture.md](../research/2026-12-14-docs-architecture.md).

- https://code.claude.com/docs/en/memory
- https://learn.chatgpt.com/docs/agent-configuration/agents-md
- https://agents.md
- https://llmstxt.org/
- https://diataxis.fr/start-here/, https://diataxis.fr/complex-hierarchies/
- https://www.writethedocs.org/guide/docs-as-code/
- https://google.github.io/styleguide/docguide/best_practices,
  https://google.github.io/styleguide/docguide/READMEs
- https://adr.github.io/madr/,
  https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html,
  https://github.com/adr/adr-log
- https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/setting-guidelines-for-repository-contributors
- ADR 0016: several agents in one repository.
