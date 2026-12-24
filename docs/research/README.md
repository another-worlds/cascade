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
| ПВ-053 | [2026-12-24-light-checks.md](2026-12-24-light-checks.md) | How to keep the checks of a connected game light and still trust them: how fast suites, game studios and the choosing of tests work elsewhere; what we take (three depths, a table from files to bots, one short part of every system each push, a memory of what passed, slots for the machine, planted faults as the exam) and what we do not (Alex has not read it) | process | the file |
| ПВ-052 | [2026-12-24-field-diagnostics.md](2026-12-24-field-diagnostics.md) | How a person finds and mends a fault with their own hands while a program advises: a code that names the sign and not the part, one question to the eyes, probes, advice with its reasons, a handle led by the mouse; why a key that mends by itself and a program that names the part at once are not taken (Alex has not read it) | play (also interface) | full Russian text in the file |
| ПВ-049 | [2026-12-23-gameplay-layer.md](2026-12-23-gameplay-layer.md) | How the systems around the player are built in Star Citizen and in other good games, and what the gameplay build of 23 December took, with its real numbers: law, reputation, prison and escape; wristband, map and instruments; supply network, prices, roads, raids and cars; hands, water, bench, quality and deep repair; of the afternoon containers, weapons of the hands, the ship near walls and everyday things (Alex has not read it) | play (also interface, tech) | summary in English in the file; full Russian texts in [notes/gameplay-layer/](notes/gameplay-layer/README.md) |
| ПВ-039 | [2026-12-20-sc-professions.md](2026-12-20-sc-professions.md) | The MVP professions in Star Citizen's live format (Alpha 5.0, 18 Dec 2026): hauling and trading, mining, refining and crafting, repair and insurance, interdiction, law and missions, death and housing, and the absent dispatcher; compared with briefs 02–13 of PR #116; corrections to ПВ-020 and ПВ-037; four studies, about 230 sources, 39 images (Alex has not read it) | play (also interface) | full Russian text in the file; pictures in [images/pv-039/](images/pv-039/README.md); notes in [notes/pv-039/](notes/pv-039/README.md) |
| ПВ-038 | [2026-12-20-planet-rendering.md](2026-12-20-planet-rendering.md) | How to render a beautiful but light realistic planet, moon, belt and station in the browser, and how trees and the city turn into the view from orbit: one set of planet maps for every level of detail, cube-sphere CDLOD, Hillaire atmosphere, 2D clouds from a weather map, Bruneton ocean, impostor and canopy ladder for forests, HLOD and night lights for the city, HDR with catalogue stars; plan now/later for take-off → station → jump to the moon; system scale as in Star Citizen (about 300 sources, 39 images) (Alex has not read it) | tech (also look, play) | full Russian text in the file; pictures in [images/pv-038/](images/pv-038/README.md); notes in [notes/planets/](notes/planets/README.md) |
| ПВ-037 | [2026-12-20-sc-world-scale.md](2026-12-20-sc-world-scale.md) | Star Citizen as the MVP reference for world scale: stations as small towns, cities, quantum beacons and jumps, planets, belts and ice, outposts, interdiction, missions at captured outposts, refining, repair; 130 sources, 104 images, plus the section "Атлас Astra": Astra's 36-frame visual atlas with her captions, all 36 frames saved locally (32 sent by Alex, HUR-L1 replaced by another shot of an admin desk) (Alex has not read it) | look (also play, tech) | full Russian text in the file; pictures in [images/pv-037/](images/pv-037/README.md); the MVP minimum it supports is [../plans/mvp-minimum.md](../plans/mvp-minimum.md) |
| ПВ-036 | [2026-12-20-mvp-scope-industry.md](2026-12-20-mvp-scope-industry.md) | MVP, vertical slice and early access scope: how many places, ships, weapons, NPCs and loops comparable games shipped first (19 games, 41 sources); one core loop, one of each kind (Alex has not read it) | process (also vision, play) | full Russian text in the file |
| ПВ-035 | [2026-12-17-workbench-slice-review.md](2026-12-17-workbench-slice-review.md) | Slices are reviewed as a braintrust with hypotheses; the core «hold, insert, tighten» works; next, a rough connected run craft → cargo → interception. Not reviewed by Alex. Pictures: [images/pv-035](images/pv-035/README.md). | process (also play, vision) | «Разбор среза верстака по методу индустрии и выводы для трёх срезов», https://claude.ai/artifact/UXwgJRzwJGbWtWB7J4vXD3 |
| ПВ-034 | [2026-12-17-route-and-scale.md](2026-12-17-route-and-scale.md) | Seraphim → Grim HEX in Star Citizen is a hop between moons of one giant; four options for «a few AU in 6 minutes», recommendation B. Not reviewed by Alex. Pictures: [images/pv-034](images/pv-034/README.md). | play (also look, tech) | «Маршрут и масштаб рейса», https://claude.ai/artifact/N27jyq1GKcBhT96owJC5bF |
| ПВ-033 | [2026-12-17-ship-combat-and-boarding.md](2026-12-17-ship-combat-and-boarding.md) | Combat does not read and has no stake; what to take (four hit states, directional damage, three energy pools, an ultimatum with numbers) and a plan P0/P1/P2. Not reviewed by Alex. Pictures: [images/pv-033](images/pv-033/README.md). | play (also interface, look) | «Корабельный бой и абордаж слитого среза против практики индустрии», https://claude.ai/artifact/W6yJZfbLfGCT6ziBMmWcv4 |
| ПВ-032 | [2026-12-17-closed-fabricator.md](2026-12-17-closed-fabricator.md) | Alex's idea, not introduced yet: a closed machine is fine with a ritual (visible input, closing, sound and light, visible output) as in Half-Life: Alyx. Not reviewed by Alex. Pictures: [images/pv-032](images/pv-032/README.md). | look (also play, vision) | «Закрытый мультифабрикатор или видимая станочная обработка», https://claude.ai/artifact/5oLcEHxDbWbAvhtLYToJvW |
| ПВ-031 | [2026-12-17-cargo-ship-and-hangar.md](2026-12-17-cargo-ship-and-hangar.md) | Three ship shapes (the agent picked «Подъёмник» after Alex's delegation), a Star Citizen–like cockpit, a hangar with large text in the world, 30 techniques of beauty. Not reviewed by Alex. Pictures: [images/pv-031](images/pv-031/README.md). | look (also play, interface) | «Грузовой корабль и ангар: форма, красота, тактильность, кабина», https://claude.ai/artifact/Rjub5BfGsCtVNciWUJp8mk |
| ПВ-030 | [2026-12-17-workbench-elements.md](2026-12-17-workbench-elements.md) | A bench top with a grid of sockets, an arm from a socket for each loose part, holograms only as outlines; Alex's decision of 17 December on the gradient of automation from the core worlds to the frontier. Not reviewed by Alex. Pictures: [images/pv-030](images/pv-030/README.md). | look (also play, interface) | «Верстак по элементам», https://claude.ai/artifact/K6Gix5iqWwe3wB9DSCQu9Y |
| ПВ-029 | [2026-12-17-merging-three-slices.md](2026-12-17-merging-three-slices.md) | Combat is worth it when it is the same work with modules, cargo and passports under pressure; the plan to merge three slices in five waves. Not reviewed by Alex. | play (also vision, look) | «Как слить груз, корабельный бой и пеший бой в одно переживание», https://claude.ai/artifact/Pz3aCPZNyeMwJrFbQXdb8c |
| ПВ-028 | [2026-12-17-workbench-handling.md](2026-12-17-workbench-handling.md) | Look from the body in a cone, a hand cursor on Tab, touch in three stages, a turning vice instead of an orbit camera, undo as a hand movement. Not reviewed by Alex. | interface (also play) | the Claude project folder, cascade/practices/drafts/ПВ-028.md |
| ПВ-027 | [2026-12-17-workbench-storage.md](2026-12-17-workbench-storage.md) | Three rings of storage by how often a part is used; a search lights the cell in the world; a rack of prototypes by the range. Not reviewed by Alex. | play (also look, interface) | the Claude project folder, cascade/practices/drafts/ПВ-027.md |
| ПВ-026 | [2026-12-17-text-size-full-hd.md](2026-12-17-text-size-full-hd.md) | Line height on a 1920×1080 frame: floor 18 px, working size 20–24 px (the Xbox norm for PC). Not reviewed by Alex. | interface (also look) | the Claude project folder, cascade/practices/research/ПВ-026-размер-текста-full-hd.md |
| ПВ-025 | [2026-12-16-look-references.md](2026-12-16-look-references.md) | 37 pictures from games and concept art: ten key frames for the cockpit, hold, dock, light, interface, weapon in hand and workbench. Not reviewed by Alex. Pictures: [images/pv-025](images/pv-025/README.md). | look (also interface) | «Референсник облика», https://claude.ai/artifact/5oJmSqsMXwJRyw7Xx6n42x |
| ПВ-024 | [2026-12-16-three-slices-critique.md](2026-12-16-three-slices-critique.md) | A critique of the cargo, combat-on-foot and workbench slices against Alex's comments, screenshots and craft practice; nobody guards the frame. Not reviewed by Alex. | look (also process, interface) | «Критика трёх срезов Cascade», https://claude.ai/artifact/S2V96ySMyooBnrA1CdyZvF |
| ПВ-023 | [2026-12-16-workshop-and-weapon-look.md](2026-12-16-workshop-and-weapon-look.md) | The look of the weapon workshop and weapons: a calm shop after Birren, safety colours only where there is danger, visible energy physics, the stamped passport. | look (also play, interface) | «Облик оружейной мастерской и оружия», https://claude.ai/artifact/S452332e5m5QhW8vY414n3 |
| ПВ-022 | [2026-12-16-weapon-crafting.md](2026-12-16-weapon-crafting.md) | Making weapons at the workbench, from a pistol to a railgun and ship guns: assembly by hand from large standard units, a test stand and the item's passport. | play (also look) | «Создание оружия на верстаке», https://claude.ai/artifact/X72qPFRH8cqTZm3vnzsC9t |
| ПВ-021 | [2026-12-16-fps-combat.md](2026-12-16-fps-combat.md) | Tactical combat on foot: wounds by body zone, shield and armour as two layers, medicine in three levels, looting in the world. | play (also look, interface) | «Пеший бой», https://claude.ai/artifact/PdxjMrB8jJhVgMu57i7XvQ |
| ПВ-020 | [2026-12-16-cargo-loop.md](2026-12-16-cargo-loop.md) | The cargo loop between two stations: order, loading, flight, inspection, unloading, pay; a standard container and the flight as the main scene. | play (also interface, look) | «Полный цикл перевозки груза между станциями», https://claude.ai/artifact/W8erQSdiLsbwzH96MnV18X |
| ПВ-019 | [2026-12-15-strizh-loop.md](2026-12-15-strizh-loop.md) | The «Стриж» loop: a daily module swap on the ship (Star Citizen engineering, Hardspace: Shipbreaker, MSFS). | play | «Разбор цикла Стрижа», https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP |
| ПВ-018 | [2026-12-14-review-taxonomy.md](2026-12-14-review-taxonomy.md) | Classifying review findings: kinds of tech debt, ISO/IEC 25010, Diátaxis, who decides; text in English. | process | the Claude project folder, cascade/review/notes/2026-12-14-taxonomy.md |
| ПВ-017 | [2026-12-15-slices-vs-industry.md](2026-12-15-slices-vs-industry.md) | How the industry takes a prototype slice to the main branch: the decision goes in, not the slice's code. | process | the Claude project folder, cascade/practices/legacy/2026-12-15-slices-vs-industry.md |
| ПВ-016 | [2026-12-15-vision-review.md](2026-12-15-vision-review.md) | The technical director's review of the vision: strengths, contradictions, risks, the principle «broad like Star Citizen, deep on demand», questions to Alex | vision | full Russian text in the file |
| ПВ-015 | [2026-12-14-docs-architecture.md](2026-12-14-docs-architecture.md) | How agents read docs; the map and sections checked against practice (ADR 0019) | process | «Cascade: архитектура документов»; full text: [2026-12-14-docs-architecture-full.md](2026-12-14-docs-architecture-full.md) |
| ПВ-014 | [2026-12-14-depth-in-layers.md](2026-12-14-depth-in-layers.md) | How games reveal depth gradually; where the simple layer must end (rules DEPTH) | play (also interface) | «Cascade: глубина слоями»; full text: [2026-12-14-depth-in-layers-full.md](2026-12-14-depth-in-layers-full.md) |
| ПВ-013 | [2026-12-14-rules-in-the-docs.md](2026-12-14-rules-in-the-docs.md) | How to store rules apart from examples and tie them to checks (ADR 0020) | process | «Cascade: как встроить правила и примеры в документацию проекта»; full text: [2026-12-14-rules-in-the-docs-full.md](2026-12-14-rules-in-the-docs-full.md) |
| ПВ-012 | [2026-12-14-two-rules.md](2026-12-14-two-rules.md) | How the industry keeps "always in the body" and "no loading screens" (rules BODY, WORLD) | play (also tech) | «Cascade: два базовых правила и практика индустрии»; full text: [2026-12-14-two-rules-full.md](2026-12-14-two-rules-full.md) |
| ПВ-011 | [2026-12-12-ideas.md](2026-12-12-ideas.md) | Ideas of 12 December (sensors, lawlessness, starting worlds, levels of detail) against industry practice | vision (also play) | «Каскад: идеи 12 декабря и стандарты индустрии»; full text: [2026-12-12-ideas-full.md](2026-12-12-ideas-full.md) |
| ПВ-010 | [2026-12-15-heavy-cargo-lifting.md](2026-12-15-heavy-cargo-lifting.md) | Lifting, carrying and fitting heavy cargo and modules; a ladder of tools by mass, cranes on the frontier, tractor beams or hands in the centres. | play | «Подъём, перенос и установка тяжёлого груза», https://claude.ai/artifact/Bjd9RHUXuEszCMUXpgUYM7 |
| ПВ-009 | [2026-12-15-tactile-round3.md](2026-12-15-tactile-round3.md) | Round 3: Star Citizen's engineering screen and MFDs, picture in picture, the crane pendant and the cart, the mouse for walking and handling, the shapes of replaceable units (the tactile slice) | interface (also play) | the tactile slice, research/research-round3.md |
| ПВ-008 | [2026-12-15-tactile-feel.md](2026-12-15-tactile-feel.md) | How hands, instruments, materials, light and sound feel; what is real in three.js (the tactile slice) | look | the tactile slice, research/*.md |
| ПВ-007 | [2026-12-15-tactile-city-sc.md](2026-12-15-tactile-city-sc.md) | City and Star Citizen: Area18, layered cities, hangars, diegetic UI; tone rules for the city (the tactile slice) | look (also interface) | the tactile slice, research/*.md |
| ПВ-006 | [2026-12-15-tactile-assembly-weapons.md](2026-12-15-tactile-assembly-weapons.md) | Assembly, disassembly and weapons in three levels of depth; the test range (the tactile slice) | play (also look) | the tactile slice, research/*.md |
| ПВ-005 | [2026-12-15-handoff-practices.md](2026-12-15-handoff-practices.md) | What to leave so that a new agent session can pick a repository up; text in English. | process | the Claude project folder, cascade/handoff/research/2026-12-15-handoff-practices.md |
| ПВ-004 | [2026-12-14-hangar-ship.md](2026-12-14-hangar-ship.md) | What the best games do for part disassembly, hangars and walkable ships; scale numbers and traps (ADR 0027) | play (also look) | full Russian text in the file |
| ПВ-003 | [2026-12-14-ambitious-space-games-risks.md](2026-12-14-ambitious-space-games-risks.md) | The risks that sank or slowed ambitious space sims and sandbox MMOs, and what follows for Cascade; text in English. | vision | the Claude project folder, cascade/review/notes/2026-12-14-vision-research.md |
| ПВ-002 | [2026-12-14-one-simulation-architecture.md](2026-12-14-one-simulation-architecture.md) | Why the world lives in one simulation core and a web page is only its shell; text in English. | tech | the Claude project folder, cascade/review/notes/2026-12-14-practices-arch.md |
| ПВ-001 | [2026-12-14-docs-adr-agents.md](2026-12-14-docs-adr-agents.md) | How good projects keep documents, ADRs, code owners and rules that agents can execute (the basis of the 14 December review); text in English. | process | the Claude project folder, cascade/review/notes/2026-12-14-practices.md |

Every review from ПВ-001 to ПВ-035 is in this folder (copied 2026-12-20,
[ADR 0051](../decisions/0051-every-document-in-the-repository.md)). A review
copied from the Claude project is one file: an English header (ID, domain,
tags, one line) and the full Russian text. Reviews marked «Not reviewed by
Alex» (Лёша не смотрел) stay drafts until he looks. Working notes behind the
reviews are in [notes/](notes/README.md), their pictures in
[images/](images/README.md). Next free ID: ПВ-054: ПВ-040 to ПВ-048,
ПВ-050 and ПВ-051 are taken by neighbouring branches.

## By domain

| Domain | Reviews |
| --- | --- |
| vision (видение) | 003, 011, 016; also 029, 032, 035 |
| play (игра) | 004, 006, 010, 012, 014, 019, 020, 021, 022, 027, 029, 033, 034, 039, 049, 052; also 009, 011, 023, 028, 030, 031, 032, 035 |
| look (облик) | 007, 008, 023, 024, 025, 030, 031, 032; also 004, 006, 020, 021, 022, 027, 029, 033, 034 |
| interface (интерфейс) | 009, 026, 028; also 007, 014, 020, 021, 023, 024, 025, 027, 030, 031, 033, 039, 049, 052 |
| tech (техника) | 002; also 012, 034, 049, 053 |
| process (процесс) | 001, 005, 013, 015, 017, 018, 035, 053; also 024 |

## Other files

| Document | What it is |
| --- | --- |
| [template.md](template.md) | The template of a review's summary in this folder |
| [template-ru.md](template-ru.md) | The template of a review's full Russian text |
| [2026-12-16-library-standard.md](2026-12-16-library-standard.md) | The standard of this library with its reasons and sources (full text of the Claude page) |
| [notes/](notes/README.md) | Working notes behind the reviews: research, critiques of slices, the review of 14 December, slice decision logs, full texts of Claude pages |
| [images/](images/README.md) | Local copies of the pictures the reviews cite, with credits |
