# 0051. Every Cascade document lives in the repository (Каждый документ Cascade в репозитории)

Date: 2026-12-20. Status: accepted, on Alex's word (2026-12-20: «Давай также
обязательно для любых документов, чтобы они попадали в репозиторий»).
Author: Claude. Changes point 5 of [ADR 0019](0019-docs-architecture.md).

**Amended** on 2026-12-24, on Alex's word («Да, убирай картинки»): other
people's pictures are not kept in the repository, because it is public. A
review links to each picture at its source, and `docs/research/images/pv-NNN/`
holds only the credits (points 3, 5 and 6). Our own frames stay.

## Context

ADR 0019 kept Claude pages outside: the repository held a summary enough to
work from, and the page stayed the full version. Since then most of the work
on Cascade happened in the Claude project: by 20 December the project folder
and Claude Docs held ПВ-001…035, the critiques of the slices, research notes,
slice decision logs and pictures, and the repository had 13 of the 35 reviews,
most of them as summaries. Codex sees only the repository: on 20 December it
could not open `cascade/practices/README.md`, the index of the reviews, because
that file lives in the Claude project folder. What one agent can read and
another cannot splits the team.

## Decision

1. **Every Cascade document is in the repository,** whatever it is and
   wherever it was written: a review (ПВ), a critique, research notes, a slice's
   decision log, a Claude Doc or Claude page with text. A Claude page or a file
   in the Claude project folder may stay as the working copy; the repository
   holds the full text, not only a summary.
2. **Copied the same day.** A new document made in the Claude project folder or
   in Claude Docs gets its Markdown copy in the repository by a pull request on
   the day it is made; an addition to it is copied the same way. A thread that
   can only read the repository says in its report what is left to copy.
3. **Where things go.** Reviews in `docs/research/` (one file: an English
   header and the full Russian text, [template-ru.md](../research/template-ru.md));
   their pictures in `docs/research/images/pv-NNN/` with credits; working
   notes, critiques, slice logs and the texts of older Claude pages in
   `docs/research/notes/<topic>/`. Everything else goes to the section of the
   map it belongs to (ADR 0019). No new section.
4. **Copies, not new norms.** A copy changes no rule, decision or vision. Slice
   material stays a proposal: it enters the vision only through the
   [vision intake registry](../plans/first-day-intake/README.md) with the OK of
   Alex and Misha (CONTRIBUTING.md, «Срезы и общая ветка»). A mark like «Лёша
   не смотрел» is kept in the copy.
5. **Pictures are reduced** to at most 1600 px to keep the repository light;
   full-size originals stay in the Claude project folder.
6. **Not copied:** playable pages and prototypes (their code lives in slice
   branches), raw screenshots and measurement data of critiques (the chosen
   frames are copied with their review), working files of a slice that already
   live in its branch (such as `HANDOVER.md`).

## Options considered

- **Keep summaries, link the pages** (ADR 0019 point 5). No: Codex cannot open
  the pages, and a summary drops the sources and the reasoning a later review
  builds on.
- **Give Codex access to the Claude project.** Not possible: the folder and
  Claude Docs are reachable only from Claude sessions.
- **Copy only what a decision cites** (the earlier rule for ПВ-020…035, PR #110).
  No: Alex asked for every document.

## Consequences

- The first copy, on 20 December, added the missing reviews ПВ-001, 002, 003,
  005, 010, 017–035, the full texts of ПВ-011…015, about 70 notes and about 180
  pictures (about 25 MB).
- A document now has two copies while it is worked on in Claude; the Claude
  copy may run ahead by a day. Where they differ, the repository is what agents
  follow (ADR 0019 point 5 still holds for that).
- The rule is in `AGENTS.md`, «Where things are», so both agents see it at the
  start.
