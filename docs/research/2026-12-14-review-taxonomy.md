# ПВ-018. Classifying review findings (Как классифицировать находки ревью)

Status: draft, 2026-12-14; copied into the repository 2026-12-20. Source: the Claude project folder, `cascade/review/notes/2026-12-14-taxonomy.md`. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

| Field | Value |
| --- | --- |
| ID | ПВ-018 |
| Created | 2026-12-14 |
| Domain | process |
| Also | — |
| Tags | process-and-agents |
| In one line | Classifying review findings: kinds of tech debt, ISO/IEC 25010, Diátaxis, who decides; text in English |

---

## Classification scheme for review findings — research notes (2026-12-14) (полный текст)

Read status: READ = page/PDF opened and read via WebFetch; SECONDARY = claim read in another paper that cites the original; SNIPPET = search result only.

## 1. Technical debt (TD) type taxonomies

### 1a. Rios, Mendonça Neto, Spínola 2018 — tertiary study (IST vol. 102, pp. 117–145)
- Original not opened (ResearchGate/Fraunhofer blocked). Citation + "15 types" READ in Freire et al. (ACM SAC), https://www.cs.montana.edu/izurieta/pubs/ACMSAC.pdf — SECONDARY.
- 15 types: architecture, build, code, defect, design, documentation, infrastructure, people, process, requirements, service, test, test automation, usability, versioning.
- Freire et al. note: of the 15, only people and build debt had no associated preventive action.

### 1b. Alves et al. 2014 "Towards an Ontology of Terms on Technical Debt" (MTD workshop)
- READ (slide deck PDF): https://pdfs.semanticscholar.org/3ab6/bd6fd72110a18f2d9d442cab03369a6017c5.pdf — 13 types (no usability, versioning). Definitions (excerpts):
  - Architecture debt: "problems encountered in project architecture"
  - Build: "build related issues that make this task harder"
  - Code: "problems found in the source code"
  - Defect: "known defects, usually identified by testing activities or by the user"
  - Design: "debt that can be discovered by analyzing the source code"
  - Documentation: "problems found in software project documentation"
  - Infrastructure / People: issues that "can delay or hinder" development
  - Process: "inefficient processes, e.g. what the process was designed to handle may be no longer appropriate"
  - Requirements: "tradeoffs made with respect to what requirements" [the dev team implements or how]
  - Service: web service substitution need
  - Test automation: work involved in automating tests of previously developed functionality
  - Test: issues that affect the quality of testing activities
- Alves et al. 2016 IST 70:100–121 mapping study confirmed as the source of the type names (SECONDARY, https://distantreader.org/stacks/journals/jserd/jserd-2671.pdf).

### 1c. Li, Avgeriou, Liang 2015, JSS 101:193–220
- READ: https://pure.rug.nl/ws/files/239167347/1_s2.0_S0164121214002854_main.pdf
- 10 types: Requirements TD (gap between the best requirements spec and what is implemented); Architectural TD (architecture decisions that compromise internal qualities such as maintainability); Design TD; Code TD; Test TD; Build TD; Documentation TD (insufficient, incomplete or outdated docs); Infrastructure TD; Versioning TD; Defect TD (contested).
- 8 TD management activities: identification, measurement, prioritization, prevention, monitoring, repayment, representation/documentation, communication.
- TD item fields (common core): ID, location, responsible/author, type, description; optional: date, principal, interest amount/probability, correlations, context, intentionality.

## 2. Documentation debt

### 2a. Rios et al. 2020 REFSQ "Hearing the voice of software practitioners ... documentation debt"
- READ: https://www.cs.montana.edu/izurieta/pubs/2020_REFSQ.pdf
- Definition: problems in project documentation — missing, inconsistent, outdated or incomplete docs (after Seaman & Guo). No formal subtype taxonomy beyond these four.
- Top causes: deadline (12), company does not value docs (6), non-adoption of good practices (5). Top effects: low maintainability (9), delivery delay (8), rework (5).
- ~53% of DD examples involved requirements issues; 95% said DD was preventable.
- Practices: prevention (document from start, define doc process and roles, doc repository, peer review…), repayment (prioritisation criteria, keep docs updated, review outdated docs).

### 2b. Aghajani et al. 2019 ICSE "Software Documentation Issues Unveiled"
- READ: https://csnagy.github.io/research/pdfs/2019/Aghajani2019-preprint.pdf ; 878 artefacts, 162 issue types.
- Information content — WHAT: Correctness; Completeness; Up-to-dateness.
- Information content — HOW: Usability (findability, information organisation, format/presentation, availability); Maintainability (duplicated content, superfluous content, needs splitting); Readability (clarity, conciseness, spelling/grammar); Usefulness.
- Process-related: internationalisation; traceability; development issues caused by docs; contributing to docs; doc-generator configuration.
- Tool-related: bug; support/expectations; help required; tool migration.

## 3. ISO/IEC 25010:2023 product quality model
- READ: https://tnlab.org/en/iso-iec-250102023-square-product-quality-model/ ; https://www.sonarsource.com/resources/library/iso-iec-25010-explained/ ; https://quality.arc42.org/standards/iso-25010 (arc42 page places Testability under Flexibility — conflicts with the other two; majority says Maintainability; ISO original not opened).
- 9 characteristics: Functional suitability; Performance efficiency; Compatibility; Interaction capability (was Usability); Reliability; Security; Maintainability; Flexibility (was Portability); Safety (new).
- Maintainability: modularity, reusability, analysability, modifiability, testability.
- Flexibility: adaptability, scalability, installability, replaceability.
- It is a product-quality model, not a debt/finding taxonomy: useful as a tag for "which quality is hurt", not as the primary bucket. No source found that prescribes it for review triage.

## 4. Prioritisation and decision routing

### 4a. Fowler, Technical Debt Quadrant (14 Oct 2009)
- READ: https://martinfowler.com/bliki/TechnicalDebtQuadrant.html
- Axes reckless/prudent × deliberate/inadvertent. Prudent-inadvertent is inevitable; low-interest prudent debt may not be worth repaying.

### 4b. SEI ATAM
- READ: SEI slides © 2002 CMU, https://www.ifi.uzh.ch/dam/jcr:ffffffff-fd5f-cdf8-ffff-ffffde53807c/swa-04-ATAM.pdf ; Wikipedia https://en.wikipedia.org/wiki/Architecture_tradeoff_analysis_method
- Risk: alternatives "that might create future problems in some quality attribute". Non-risk: decisions "that promote qualities that help realize business/mission goals". Sensitivity point: "a slight change makes a significant difference in some quality attribute". Tradeoff: decisions "affecting more than one quality attribute". Risk themes: risks grouped into themes (Wikipedia; not defined in the slides).
- Utility tree: each scenario rated H/M/L on importance to system success and difficulty to achieve.
- SEI primary report CMU/SEI-2000-TR-004 not fetched (robots-blocked).

### 4c. Kruchten, Nord, Ozkaya, Managing Technical Debt (Addison-Wesley/SEI, 2019)
- READ (publisher sample): https://ptgmedia.pearsoncmg.com/images/9780135645932/samplepages/9780135645932_Sample.pdf
- Make TD "an objective, tangible thing that can be described, inventoried, classified, and measured"; TD items go on the backlog / a TD registry.
- Principles: 1 TD reifies an abstract concept; 2 no interest → probably not TD; 3 all systems have TD; 4 TD must trace to the system; 5 TD ≠ bad quality; 6 architecture TD has the highest cost of ownership.

### 4d. ADRs
- Nygard 2011, READ: https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions — sections Title, Context, Decision, Status, Consequences; status proposed / accepted / deprecated / superseded; significant = affects structure, non-functional characteristics, dependencies, interfaces, construction techniques.
- Fowler bliki "Architecture Decision Record" (24 Mar 2026), READ: https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html — alternatives with pros/cons, confidence level, re-evaluation triggers; accepted ADRs are not edited but superseded; keep in repo (doc/adr).
- arc42, READ: https://docs.arc42.org/section-9/ — 12 sections incl. 9 Architecture Decisions, 10 Quality Requirements, 11 Risks and Technical Debt.

### 4e. Decision rights
- Bezos one-way vs two-way doors: READ in Fortune summary of the shareholder letter (likely 2016 letter): https://fortune.com/2017/05/11/jeff-bezos-shareholder-letter/ . Irreversible (one-way) vs reversible (two-way) decisions. Who decides each: not in that source (SNIPPET only elsewhere).
- RACI: no reputable primary source checked; not used.

## 5. Diátaxis
- READ: https://diataxis.fr/ and https://diataxis.fr/map/
- 4 types: Tutorials (practical + acquisition), How-to guides (practical + application), Reference (theoretical + application), Explanation (theoretical + acquisition).
- Scope: user-facing documentation content, style and architecture. Site does not mention decision records or project-governance docs (cannot confirm they are excluded).

## 6. Recommendation (synthesis — my judgment, not a source's)
Primary axis: TD type (Rios 15, which is a superset of Li 10 and Alves 13), grouped into four weighted buckets:
1. Documentation & decision-fitness (w=4): documentation debt + requirements debt (doc/spec gaps) + process debt in the doc workflow. Subtag every item with Aghajani (WHAT correctness/completeness/up-to-dateness; HOW usability/readability/maintainability/usefulness; Process; Tool) and Rios DD (missing/inconsistent/outdated/incomplete). Classify each doc artefact by Diátaxis type plus "decision record (ADR)" and "architecture description (arc42)".
2. Architecture (w=3): architecture debt; tag ISO 25010 characteristic hurt. Justified by Kruchten principle 6.
3. Vision & component design (w=2): requirements debt (vision gaps) + design debt + usability debt.
4. Technical (w=1): code, defect, test, test automation, build, infrastructure, versioning, service; people/process debt (agent workflow) noted separately.
Priority within bucket: ATAM-style importance × difficulty (H/M/L) plus interest (Kruchten principle 2: no interest, low priority; Fowler: low-interest prudent debt may stay).
Routing: owner decision = ATAM tradeoff point or sensitivity point, OR one-way-door (hard to reverse), OR a requirements/vision choice → write as ADR status "proposed". Straight to plan = ATAM risk with a single obvious remedy, reversible, inside existing accepted decisions → TD item on backlog with Li et al. fields (ID, location, type, description, owner, interest).
Cause tag (optional): Fowler quadrant — repeated reckless-inadvertent findings in agent-written code point to process debt (rules/doc gaps for agents).
