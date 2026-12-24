# 0048. A living library of practices in research/ (Библиотека практик и вдохновения)

Status: accepted, 2026-12-16, on Alex's choice of the folder («docs/research»,
2026-12-16) after his go for the repository («Да, в репозиторий», 2026-12-15).
Author: Claude. Full Russian text: the Claude page
«Cascade: стандарт библиотеки практик»,
https://claude.ai/artifact/LzsnSFnx2CYqMdbWv6MYQe.

**Amended** on 2026-12-22, on Alex's yes to the documents review: tags (item 4)
and the index column with the Claude page are dropped. The domain field and the
question are enough to find a review, and the full text is in the repository
(ADR 0051).

**Amended** on 2026-12-24, on Alex's word: other people's pictures leave
`docs/references/` and `docs/research/images/`, because the repository is
public. The topic folders (item 4) keep the link to each picture, whose it is
and what we took.

## Context

Alex asked on 2026-12-15 that every review of good practice and inspiration
be its own document, kept for the future and only added to («все анализы
хороших практик и вдохновления стоит сделать как отдельные документы и
сохранять на будущее и только пополнять»), made a standard for the project
(«универсальная и стандартизированная тема»), and asked whether such
documents should be split into categories: documentation standards against
gameplay standards against design standards.

Three things in the repository stand in the way as it is:

- [research/](../research/README.md) is called an archive: a review is not
  updated after it is written, and `docs/README.md` lists it as frozen for
  good. That is the opposite of «only add to».
- A new folder `docs/practices/` would be a tenth section, and
  [ADR 0019](0019-docs-architecture.md) says a new section needs an ADR. It
  would also hold the same kind of document as `research/`.
- Reviews had no ID, no domain and no change log, so the same question could
  be researched twice.

## Decision

1. **`research/` is the library.** A review of practice or inspiration is
   research by kind (evidence, not norm), so it lives in `research/`, as
   ADR 0019 already says. No new section.
2. **A review is kept and only added to.** New sources and findings are
   appended with a date and a line in the review's change log. Outdated text
   is struck out, not deleted. The one-line conclusion stays fixed: a new
   main conclusion is a new review, and the old one is marked superseded
   (as with ADRs). This replaces «not updated after it is written».
3. **IDs ПВ-NNN.** Every review gets an ID that is never changed or reused;
   file names stay `YYYY-MM-DD-topic.md` (ADR 0019, item 8). The full Russian
   text stays on a Claude page; the file is the summary agents work from
   (ADR 0019, item 5).
4. **Categories are a field, not folders.** The kind of document (rule,
   decision, review, vision, design) stays separated by section, as now. The
   subject of a review is one required field «domain»: vision, play, look,
   interface, tech, process; at most two «also» domains; tags from a closed
   list. The index groups by domain in a table. No subfolders by domain until
   about 150 reviews; an overview review per domain past 10 reviews; the list
   of domains is reviewed after every 10 new reviews. Pictures stay in topic
   folders in [references/](../references/README.md), where a picture has
   one topic.
5. **The template** is [research/template.md](../research/template.md); the
   rules are in [research/README.md](../research/README.md).

## Options considered

- **A tenth section `docs/practices/`.** No: it would hold the same kind of
  document as `research/`, and two places for evidence drift apart.
- **Folders by category (docs, gameplay, design).** No: one review often
  belongs to several (lifting cargo is hands, ships and hangars at once), a
  folder forces one place (NN/g on polyhierarchy; Weinberger), splitting by
  discipline loses decisions made at the joins (Clinton Keith, Agile Game
  Development, ch. 21), and subfolders break numbering and links (MADR).
  Alex's need, a shelf to look at first, is met by the domain field and the
  table «By domain».
- **Keep `research/` as a frozen archive.** No: Alex asked for reviews that
  grow.
- **Free tags only.** No: without one main field tags drift into synonyms.

## Consequences

- `research/README.md` gets the rules and the ID and domain columns;
  `docs/README.md` no longer lists `research/` as frozen.
- Reviews written before 2026-12-16 keep their text; they get the full
  template the next time they are added to.
- Reviews kept only in the Claude project folder (ПВ-001, 002, 003, 005,
  017, 018) are copied here when a decision cites them.

## Sources

Read on 2026-12-15 and 2026-12-16; the full list with notes is on the Claude
page.

- https://diataxis.fr/
- https://www.nngroup.com/articles/polyhierarchy/
- https://www.nngroup.com/articles/taxonomy-101/
- https://peps.python.org/pep-0001/
- https://github.com/rust-lang/rfcs
- https://adr.github.io/madr/
- https://github.com/joelparkerhenderson/architecture-decision-record
- https://notes.andymatuschak.org/Prefer_associative_ontologies_to_hierarchical_taxonomies
- https://handbook.gitlab.com/
