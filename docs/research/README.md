# Research (Исследования, библиотека практик и вдохновения)

Status: index, 2026-12-16; how it works: [ADR 0048](../decisions/0048-a-living-library-of-practices.md).
Reviews of industry practice and sources of inspiration, with sources. Each
review answers one design question and is enough to cite in an ADR; the full
Russian text is in the file. Explanation, not norm: rules live in
[../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md),
pictures in [../references/](../references/README.md).

Every review is kept and only added to (Alex, 2026-12-15: «сохранять на
будущее и только пополнять»). Questions about industry practice are answered
by deep web research with sources, never from memory (Alex, 2026-12-12).

## How to add to it

1. **Look here first.** Whoever writes a brief on a design question picks up to
   three reviews that fit and copies their «What we take» into the brief; whoever
   does the brief reads that, not the whole review.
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
7. **One domain per review,** plus at most two «also» domains. No subfolders by
   domain: the table «By domain» below groups them. A domain past 10 reviews gets
   an overview review; the list of domains is reviewed after every 10 new reviews.
8. **Language:** this index and a summary in English with the Russian name in
   brackets ([ADR 0019](../decisions/0019-docs-architecture.md)); the full
   text in Russian in the same file.

The standard with its reasons:
[2026-12-16-library-standard.md](2026-12-16-library-standard.md).

## Index

Domains: vision (видение), play (игра), look (облик), interface (интерфейс),
tech (техника), process (процесс).

| ID | Document | What it answers | Domain |
| --- | --- | --- | --- |
| ПВ-079 | [2026-12-25-beauty-from-rules.md](2026-12-25-beauty-from-rules.md) | Where beauty comes out of the working of things and where rules kill it: cutaways, Pompidou, Piranesi, Sullivan in the original, Maillart; the working is a check, the image is found apart (Alex has not read it) | look (also process, vision) |
| ПВ-078 | [2026-12-25-places-in-games.md](2026-12-25-places-in-games.md) | Places in games that stand on rules: the closed loop of Ultima Online that broke, stability that bores, repair in Star Citizen 4.5, the daily way in Lorville, honest jams hidden in Cities: Skylines (Alex has not read it) | play (also process, look) |
| ПВ-077 | [2026-12-25-places-in-sci-fi.md](2026-12-25-places-in-sci-fi.md) | Places in science fiction thought through before the drawing: Tolkien's map, the blueprints of the Enterprise, Discovery without radiators, Snowpiercer, Silo; one image, traces of the owners, one deliberate break (Alex has not read it) | vision (also look, process) |
| ПВ-076 | [2026-12-25-rules-in-the-real-world.md](2026-12-25-rules-in-the-real-world.md) | Rules where complex things are built and where they did harm: goal, rule, number, sheet; Grenfell, Brasília, Pullman, Amsterdam, New York 1916; danger is kept apart, people are brought together (Alex has not read it) | process (also look, vision) |
| ПВ-073 | [2026-12-25-joints-and-nodes.md](2026-12-25-joints-and-nodes.md) | Joints signed by both sides, a path through somebody else's ground only when there is no other way (a detour twice as long), crossing only at a node, node or bridge by cost, what is never joined, how a cut district is measured (Alex has not read it) | process (also look, play) |
| ПВ-072 | [2026-12-25-checking-plans.md](2026-12-25-checking-plans.md) | How plans are checked before anything is built: work before form, scenarios with failures, the design hour, room for the body in centimetres, a day lived through, one number on all sheets, limits before the run, plan against fact; Heathrow T5, Denver, Edinburgh, Mars Climate Orbiter (Alex has not read it) | process (also play, look) |
| ПВ-071 | [2026-12-25-one-failure.md](2026-12-25-one-failure.md) | One failure must not stop a system people live in: what counts as one failure, how far the spare is kept from the main, the list of what must live, seconds and hours of emergency power, reduced service in numbers; Heathrow, Carnival Triumph (Alex has not read it) | process (also play, look) |
| ПВ-070 | [2026-12-25-life-of-a-shift.md](2026-12-25-life-of-a-shift.md) | What a shift needs near its work far from the city: food in five minutes, a toilet in 75 metres, first aid in four minutes, a shelter, a bed for those on duty, the night, how many people one round-the-clock post takes (Alex has not read it) | play (also look, process) |
| ПВ-039 | [2026-12-20-sc-professions.md](2026-12-20-sc-professions.md) | The MVP professions in Star Citizen's live format (Alpha 5.0, 18 Dec 2026): hauling, mining, refining, crafting, repair, interdiction, law, death; corrections to ПВ-020 and ПВ-037 (Alex has not read it) | play (also interface) |
| ПВ-038 | [2026-12-20-planet-rendering.md](2026-12-20-planet-rendering.md) | A beautiful but light planet, moon, belt and station in the browser, and how trees and the city turn into the view from orbit (Alex has not read it) | tech (also look, play) |
| ПВ-037 | [2026-12-20-sc-world-scale.md](2026-12-20-sc-world-scale.md) | Star Citizen as the reference for world scale: stations as small towns, quantum beacons, planets, belts, outposts, interdiction, refining, repair; with Astra's 36-frame atlas (Alex has not read it) | look (also play, tech) |
| ПВ-036 | [2026-12-20-mvp-scope-industry.md](2026-12-20-mvp-scope-industry.md) | How much comparable games shipped first: places, ships, weapons, NPCs, loops (19 games). One core loop, one of each kind (Alex has not read it) | process (also vision, play) |
| ПВ-035 | [2026-12-17-workbench-slice-review.md](2026-12-17-workbench-slice-review.md) | Slices are reviewed as a braintrust with hypotheses; the core «hold, insert, tighten» works; next, a rough connected run craft → cargo → interception. Not reviewed by Alex. | process (also play, vision) |
| ПВ-034 | [2026-12-17-route-and-scale.md](2026-12-17-route-and-scale.md) | Seraphim → Grim HEX in Star Citizen is a hop between moons of one giant; four options for «a few AU in 6 minutes», recommendation B. Not reviewed by Alex. | play (also look, tech) |
| ПВ-033 | [2026-12-17-ship-combat-and-boarding.md](2026-12-17-ship-combat-and-boarding.md) | Combat does not read and has no stake; what to take (four hit states, directional damage, three energy pools, an ultimatum with numbers) and a plan P0/P1/P2. Not reviewed by Alex. | play (also interface, look) |
| ПВ-032 | [2026-12-17-closed-fabricator.md](2026-12-17-closed-fabricator.md) | Alex's idea, not introduced yet: a closed machine is fine with a ritual (visible input, closing, sound and light, visible output) as in Half-Life: Alyx. Not reviewed by Alex. | look (also play, vision) |
| ПВ-031 | [2026-12-17-cargo-ship-and-hangar.md](2026-12-17-cargo-ship-and-hangar.md) | Three ship shapes (the agent picked «Подъёмник» after Alex's delegation), a Star Citizen–like cockpit, a hangar with large text in the world, 30 techniques of beauty. Not reviewed by Alex. | look (also play, interface) |
| ПВ-030 | [2026-12-17-workbench-elements.md](2026-12-17-workbench-elements.md) | A bench top with a grid of sockets, an arm from a socket for each loose part, holograms only as outlines; Alex's decision of 17 December on the gradient of automation from the core worlds to the frontier. Not reviewed by Alex. | look (also play, interface) |
| ПВ-029 | [2026-12-17-merging-three-slices.md](2026-12-17-merging-three-slices.md) | Combat is worth it when it is the same work with modules, cargo and passports under pressure; the plan to merge three slices in five waves. Not reviewed by Alex. | play (also vision, look) |
| ПВ-028 | [2026-12-17-workbench-handling.md](2026-12-17-workbench-handling.md) | Look from the body in a cone, a hand cursor on Tab, touch in three stages, a turning vice instead of an orbit camera, undo as a hand movement. Not reviewed by Alex. | interface (also play) |
| ПВ-027 | [2026-12-17-workbench-storage.md](2026-12-17-workbench-storage.md) | Three rings of storage by how often a part is used; a search lights the cell in the world; a rack of prototypes by the range. Not reviewed by Alex. | play (also look, interface) |
| ПВ-026 | [2026-12-17-text-size-full-hd.md](2026-12-17-text-size-full-hd.md) | Line height on a 1920×1080 frame: floor 18 px, working size 20–24 px (the Xbox norm for PC). Not reviewed by Alex. | interface (also look) |
| ПВ-025 | [2026-12-16-look-references.md](2026-12-16-look-references.md) | 37 pictures from games and concept art: ten key frames for the cockpit, hold, dock, light, interface, weapon in hand and workbench. Not reviewed by Alex. | look (also interface) |
| ПВ-024 | [2026-12-16-three-slices-critique.md](2026-12-16-three-slices-critique.md) | A critique of the cargo, combat-on-foot and workbench slices against Alex's comments, screenshots and craft practice; nobody guards the frame. Not reviewed by Alex. | look (also process, interface) |
| ПВ-023 | [2026-12-16-workshop-and-weapon-look.md](2026-12-16-workshop-and-weapon-look.md) | The look of the weapon workshop and weapons: a calm shop after Birren, safety colours only where there is danger, visible energy physics, the stamped passport. | look (also play, interface) |
| ПВ-022 | [2026-12-16-weapon-crafting.md](2026-12-16-weapon-crafting.md) | Making weapons at the workbench, from a pistol to a railgun and ship guns: assembly by hand from large standard units, a test stand and the item's passport. | play (also look) |
| ПВ-021 | [2026-12-16-fps-combat.md](2026-12-16-fps-combat.md) | Tactical combat on foot: wounds by body zone, shield and armour as two layers, medicine in three levels, looting in the world. | play (also look, interface) |
| ПВ-020 | [2026-12-16-cargo-loop.md](2026-12-16-cargo-loop.md) | The cargo loop between two stations: order, loading, flight, inspection, unloading, pay; a standard container and the flight as the main scene. | play (also interface, look) |
| ПВ-019 | [2026-12-15-strizh-loop.md](2026-12-15-strizh-loop.md) | The «Стриж» loop: a daily module swap on the ship (Star Citizen engineering, Hardspace: Shipbreaker, MSFS). | play |
| ПВ-018 | [2026-12-14-review-taxonomy.md](2026-12-14-review-taxonomy.md) | Classifying review findings: kinds of tech debt, ISO/IEC 25010, Diátaxis, who decides; text in English. | process |
| ПВ-017 | [2026-12-15-slices-vs-industry.md](2026-12-15-slices-vs-industry.md) | How the industry takes a prototype slice to the main branch: the decision goes in, not the slice's code. | process |
| ПВ-016 | [2026-12-15-vision-review.md](2026-12-15-vision-review.md) | The technical director's review of the vision: strengths, contradictions, risks, the principle «broad like Star Citizen, deep on demand», questions to Alex | vision |
| ПВ-015 | [2026-12-14-docs-architecture.md](2026-12-14-docs-architecture.md), [full](2026-12-14-docs-architecture-full.md) | How agents read docs; the map and sections checked against practice (ADR 0019) | process |
| ПВ-014 | [2026-12-14-depth-in-layers.md](2026-12-14-depth-in-layers.md), [full](2026-12-14-depth-in-layers-full.md) | How games reveal depth gradually; where the simple layer must end (rules DEPTH) | play (also interface) |
| ПВ-013 | [2026-12-14-rules-in-the-docs.md](2026-12-14-rules-in-the-docs.md), [full](2026-12-14-rules-in-the-docs-full.md) | How to store rules apart from examples and tie them to checks (ADR 0020) | process |
| ПВ-012 | [2026-12-14-two-rules.md](2026-12-14-two-rules.md), [full](2026-12-14-two-rules-full.md) | How the industry keeps "always in the body" and "no loading screens" (rules BODY, WORLD) | play (also tech) |
| ПВ-011 | [2026-12-12-ideas.md](2026-12-12-ideas.md), [full](2026-12-12-ideas-full.md) | Ideas of 12 December (sensors, lawlessness, starting worlds, levels of detail) against industry practice | vision (also play) |
| ПВ-010 | [2026-12-15-heavy-cargo-lifting.md](2026-12-15-heavy-cargo-lifting.md) | Lifting, carrying and fitting heavy cargo and modules; a ladder of tools by mass, cranes on the frontier, tractor beams or hands in the centres. | play |
| ПВ-009 | [2026-12-15-tactile-round3.md](2026-12-15-tactile-round3.md) | Round 3: Star Citizen's engineering screen and MFDs, picture in picture, the crane pendant and the cart, the mouse for walking and handling, the shapes of replaceable units (the tactile slice) | interface (also play) |
| ПВ-008 | [2026-12-15-tactile-feel.md](2026-12-15-tactile-feel.md) | How hands, instruments, materials, light and sound feel; what is real in three.js (the tactile slice) | look |
| ПВ-007 | [2026-12-15-tactile-city-sc.md](2026-12-15-tactile-city-sc.md) | City and Star Citizen: Area18, layered cities, hangars, diegetic UI; tone rules for the city (the tactile slice) | look (also interface) |
| ПВ-006 | [2026-12-15-tactile-assembly-weapons.md](2026-12-15-tactile-assembly-weapons.md) | Assembly, disassembly and weapons in three levels of depth; the test range (the tactile slice) | play (also look) |
| ПВ-005 | [2026-12-15-handoff-practices.md](2026-12-15-handoff-practices.md) | What to leave so that a new agent session can pick a repository up; text in English. | process |
| ПВ-004 | [2026-12-14-hangar-ship.md](2026-12-14-hangar-ship.md) | What the best games do for part disassembly, hangars and walkable ships; scale numbers and traps (ADR 0027) | play (also look) |
| ПВ-003 | [2026-12-14-ambitious-space-games-risks.md](2026-12-14-ambitious-space-games-risks.md) | The risks that sank or slowed ambitious space sims and sandbox MMOs, and what follows for Cascade; text in English. | vision |
| ПВ-002 | [2026-12-14-one-simulation-architecture.md](2026-12-14-one-simulation-architecture.md) | Why the world lives in one simulation core and a web page is only its shell; text in English. | tech |
| ПВ-001 | [2026-12-14-docs-adr-agents.md](2026-12-14-docs-adr-agents.md) | How good projects keep documents, ADRs, code owners and rules that agents can execute (the basis of the 14 December review); text in English. | process |

Every review is in this folder in full (copied 2026-12-20,
[ADR 0051](../decisions/0051-every-document-in-the-repository.md)). A review
copied from the Claude project is one file: an English header (ID, domain,
one line) and the full Russian text. Reviews marked «Not reviewed by
Alex» (Лёша не смотрел) stay drafts until he looks. Working notes behind the
reviews are in [notes/](notes/README.md), their pictures in
[images/](images/README.md). Next free ID: ПВ-080: ПВ-040 to ПВ-069, ПВ-074 and ПВ-075 are
taken by other branches and pull requests, ПВ-070 to ПВ-073 and ПВ-076 to ПВ-079 are here.

## By domain

| Domain | Reviews |
| --- | --- |
| vision (видение) | 003, 011, 016, 077; also 029, 032, 035, 036, 076, 079 |
| play (игра) | 004, 006, 010, 012, 014, 019, 020, 021, 022, 027, 029, 033, 034, 039, 070, 078; also 009, 011, 023, 028, 030, 031, 032, 035, 036, 037, 038, 071, 072, 073 |
| look (облик) | 007, 008, 023, 024, 025, 030, 031, 032, 037, 079; also 004, 006, 020, 021, 022, 027, 029, 033, 034, 038, 070, 071, 072, 073, 076, 077, 078 |
| interface (интерфейс) | 009, 026, 028; also 007, 014, 020, 021, 023, 024, 025, 027, 030, 031, 033, 039 |
| tech (техника) | 002, 038; also 012, 034, 037 |
| process (процесс) | 001, 005, 013, 015, 017, 018, 035, 036, 071, 072, 073, 076; also 024, 070, 077, 078, 079 |

## Other files

| Document | What it is |
| --- | --- |
| [template.md](template.md) | The template of a review's summary in this folder |
| [template-ru.md](template-ru.md) | The template of a review's full Russian text |
| [2026-12-16-library-standard.md](2026-12-16-library-standard.md) | The standard of this library with its reasons and sources (full text of the Claude page) |
| [notes/](notes/README.md) | Working notes behind the reviews: research, critiques of slices, the review of 14 December, slice decision logs, full texts of Claude pages |
| [images/](images/README.md) | Credits of the pictures the reviews cite; other people's pictures are not kept here |
