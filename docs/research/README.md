# Research (Исследования, библиотека практик и вдохновения)

Status: index, 2026-12-16; how it works: [ADR 0048](../decisions/0048-a-living-library-of-practices.md).
Reviews of industry practice and sources of inspiration, with sources. Each
review answers one design question and is enough to cite in an ADR; the full
Russian text is the linked Claude page. Explanation, not norm: rules live in
[../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md),
pictures in [../references/](../references/README.md).

Every review is kept and only added to (Alex, 2026-12-15: «сохранять на
будущее и только пополнять»). Questions about industry practice are answered
by deep web research with sources, never from memory (Alex, 2026-12-12).

## How to add to it

1. **Look here first.** A task that discusses or decides a design question
   reads this index and cites the reviews that fit.
2. **One review, one design question.** Same question: add to the existing
   review (new source in its section, with the date). New question: a new
   review with the next free ID, from [template.md](template.md), and a row
   here the same day.
3. **Only add.** Do not delete or rewrite someone else's text; strike out
   what is outdated and mark it «устарело YYYY-MM-DD → where the newer text
   is». The one-line conclusion does not change: a new main conclusion is a
   new review, and the old one gets the status «superseded by ПВ-NNN».
   A review is changed only at a conflict: what one review takes («What we
   take») matches in meaning what another does not take («What we do not
   take»). Compare by meaning, not by words; the record of the change names
   both reviews (section «Срезы и общая ветка» in
   [CONTRIBUTING.md](../../CONTRIBUTING.md)).
4. **Every addition leaves a trace:** a line in the review's change log, a
   new «checked» date, this row updated.
5. **A source is a page that was opened.** Facts and our conclusions are
   kept apart; unchecked claims are marked.
6. **«What we take» is a proposal** until Alex's word or an ADR; then the
   link goes both ways (the ADR names the review, the review names the ADR).
7. **One domain per review,** plus at most two «also» domains and tags from
   the closed list in [Tags](#tags) below. No subfolders by domain: the table «By
   domain» below groups them. A domain past 10 reviews gets an overview
   review; the list of domains is reviewed after every 10 new reviews.
8. **Language:** this index and a summary in English with the Russian name in
   brackets ([ADR 0019](../decisions/0019-docs-architecture.md)); the full
   text in Russian on the Claude page.

The standard with its reasons: the Claude page «Cascade: стандарт библиотеки
практик», https://claude.ai/artifact/LzsnSFnx2CYqMdbWv6MYQe.

## Tags

Only from this list; a new tag is proposed in a report and Alex decides. A tag
names the topic, not the thread or study a review came from.

| Tag | What it covers |
| --- | --- |
| body-and-hands (тело-и-руки) | First-person actions by hand and with tools; BODY rules (the player is always in the character's body) |
| world-and-travel (мир-и-перемещение) | Scale, roads, lifts, flight without loading screens; WORLD rules |
| cargo-and-logistics (груз-и-логистика) | Carrying, lifting, loading, warehouses, delivery |
| repair-and-modules (ремонт-и-модули) | Opening up, swapping parts, workshop, machines, how things are built inside |
| ships (корабли) | The ship as a machine and a home: layout, boarding, landing, upkeep |
| stations-and-cities (станции-и-города) | Hangars, stations, districts, life around the player |
| economy (экономика) | Simulated economy, prices, blueprints, trade |
| law-and-politics (закон-и-политика) | Patrols, detectors, smuggling, power, levels of government |
| combat (бой) | Weapons, damage, enemies, hybrids |
| interface-and-help (интерфейс-и-справка) | In-world interface, visor, hints, teaching |
| feel (ощущение) | Touch, sound, light, material, feedback |
| visual-style (визуальный-стиль) | Image, silhouettes, palette, artist references |
| vision-and-scale (видение-и-масштаб) | Project ambition, genre, risks of scale |
| tech (техника) | Code architecture, engine, performance |
| process-and-agents (процесс-и-агенты) | How we work: documents, ADRs, handing work to agents |

## Index

Domains: vision (видение), play (игра), look (облик), interface (интерфейс),
tech (техника), process (процесс).

| ID | Document | What it answers | Domain | Full page |
| --- | --- | --- | --- | --- |
| ПВ-019 | — | The «Стриж» loop: a daily module swap on the ship (Star Citizen engineering, Hardspace: Shipbreaker, MSFS) | play | «Cascade: разбор цикла Стрижа», https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP |
| ПВ-016 | [2026-12-15-vision-review.md](2026-12-15-vision-review.md) | The technical director's review of the vision: strengths, contradictions, risks, the principle «broad like Star Citizen, deep on demand», questions to Alex | vision | full Russian text in the file |
| ПВ-015 | [2026-12-14-docs-architecture.md](2026-12-14-docs-architecture.md) | How agents read docs; the map and sections checked against practice (ADR 0019) | process | «Cascade: архитектура документов» |
| ПВ-014 | [2026-12-14-depth-in-layers.md](2026-12-14-depth-in-layers.md) | How games reveal depth gradually; where the simple layer must end (rules DEPTH) | play (also interface) | «Cascade: глубина слоями» |
| ПВ-013 | [2026-12-14-rules-in-the-docs.md](2026-12-14-rules-in-the-docs.md) | How to store rules apart from examples and tie them to checks (ADR 0020) | process | «Cascade: как встроить правила и примеры в документацию проекта» |
| ПВ-012 | [2026-12-14-two-rules.md](2026-12-14-two-rules.md) | How the industry keeps "always in the body" and "no loading screens" (rules BODY, WORLD) | play (also tech) | «Cascade: два базовых правила и практика индустрии» |
| ПВ-011 | [2026-12-12-ideas.md](2026-12-12-ideas.md) | Ideas of 12 December (sensors, lawlessness, starting worlds, levels of detail) against industry practice | vision (also play) | «Каскад: идеи 12 декабря и стандарты индустрии» |
| ПВ-010 | — | Lifting, carrying and fitting heavy cargo and modules; cranes on the frontier, tractor beams or hands in the centres | play | «ПВ-010. Подъём, перенос и установка тяжёлого груза», https://claude.ai/artifact/Bjd9RHUXuEszCMUXpgUYM7 |
| ПВ-009 | [2026-12-15-tactile-round3.md](2026-12-15-tactile-round3.md) | Round 3: Star Citizen's engineering screen and MFDs, picture in picture, the crane pendant and the cart, the mouse for walking and handling, the shapes of replaceable units (the tactile slice) | interface (also play) | the tactile slice, research/research-round3.md |
| ПВ-008 | [2026-12-15-tactile-feel.md](2026-12-15-tactile-feel.md) | How hands, instruments, materials, light and sound feel; what is real in three.js (the tactile slice) | look | the tactile slice, research/*.md |
| ПВ-007 | [2026-12-15-tactile-city-sc.md](2026-12-15-tactile-city-sc.md) | City and Star Citizen: Area18, layered cities, hangars, diegetic UI; tone rules for the city (the tactile slice) | look (also interface) | the tactile slice, research/*.md |
| ПВ-006 | [2026-12-15-tactile-assembly-weapons.md](2026-12-15-tactile-assembly-weapons.md) | Assembly, disassembly and weapons in three levels of depth; the test range (the tactile slice) | play (also look) | the tactile slice, research/*.md |
| ПВ-004 | [2026-12-14-hangar-ship.md](2026-12-14-hangar-ship.md) | What the best games do for part disassembly, hangars and walkable ships; scale numbers and traps (ADR 0027) | play (also look) | full Russian text in the file |

ПВ-001, 002, 003, 005, 017 and 018 (documents and ADRs; architecture; risks
of ambitious space games; handing a repository to an agent; the path of
slices; classifying review findings) are kept in the Claude project folder
and are not copied here yet.

ПВ-020 to ПВ-035 are taken too: those reviews are in the shared Claude
project folder (its index `cascade/practices/README.md`) and are not copied
here yet (Alex, 2026-12-18). Do not give these numbers to new reviews here. A
review from the project folder is copied under its own number when a decision
cites it ([ADR 0048](../decisions/0048-a-living-library-of-practices.md)).
Next free ID: ПВ-036.

## By domain

| Domain | Reviews |
| --- | --- |
| vision (видение) | 003, 011, 016 |
| play (игра) | 004, 006, 010, 012, 014, 019; also 009, 011 |
| look (облик) | 007, 008; also 004, 006 |
| interface (интерфейс) | 009; also 007, 014 |
| tech (техника) | 002; also 012 |
| process (процесс) | 001, 005, 013, 015, 017, 018 |

## Other files

| Document | What it is |
| --- | --- |
| [template.md](template.md) | The template of a review's summary in this folder |
