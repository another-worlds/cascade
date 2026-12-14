# First Day learning and visual design (Обучение и визуальный язык)

Status: design proposal, 2026-12-14. Author: Codex. Alex owns the creative
direction and choice of the first experience. The [active A/B plan](../plans/greybox-end.md)
defines the connected prototype and [PLAY](../rules/playability.md) defines
review evidence once adopted.

Update by Codex, 2026-12-14: Alex selected the
[hangar](hangar-and-orbital-hub.md) as the intermediate hub and starting
point for the next design pass. The delivery below is a candidate follow-on
job. It remains a hypothesis for opening motivation.

## First-experience hypothesis

A small self-chosen job gives the player a reason to touch a physical
system, compare two outcomes and see a consequence outside the workshop.
The hub and the job board can set up this choice. One candidate job is an
equipment delivery from B-12 to ST-400. A light delivery and a heavier
delivery with preparation are two candidate routes. The recipient's
acceptance changes the work order. The initial scene, role, economic
consequence and place of combat are creative decisions for Alex.

| Place | Objective | What the player reads or does | Observable result |
| --- | --- | --- | --- |
| Hab and transit | Find the ship or job | Read the message or sign, reach the lift and metro | Address and route agree at each handoff |
| B-12 | Restore power and choose a setup | Inspect the fault, try a compatible part, take a reading | The board and stand explain the changed condition |
| Loading and flight | Prepare a real load | Use hands for the case and a visible machine for heavy freight | The hold and instrument agree about mass |
| Station | Close a delivery | Hand over the actual cargo to the recipient's device | The order state changes and shows what arrived |
| Outpost and return | Make the next decision under pressure | Apply familiar controls and choose whether to recover equipment | Recovered equipment changes the next bench result |

The built prototype already supports refit, cargo, the station and the two
combat routes. A paid delivery with a visible recipient update, the wider
opening choice, and the visual changes below are design proposals.

## Visual language at working distances

| Distance | Cue | B-12 example |
| --- | --- | --- |
| Entry | Shape, location and sign lead to the next station | Bench light and working surface, cargo floor marks and a clear exit |
| At arm's length | Form shows handling and fit, a short label names the family | «Ротор привода · Р-2», a keyed mount shared by compatible rotors, lifting eyes on heavy units |
| At the instrument | State and effect are visible, detail appears on request | One diagram of the seats and connections, an explicit fault, before/after thrust |
| In motion | Rendered cues stay registered to geometry | Facade details and labels stay fixed to their anchor during a camera pass |

The same mounting geometry across a family helps transfer learning. Use
clear markings and a real reading to differentiate compatible parts. A
second color cue can help, alongside shape or text. In-world circuit and
cargo instructions live on the object, terminal or visor that owns them.
The frozen [module-depth draft](module-depth.md) holds the deeper work for
the booth.

## Using the checks

For each scene or system, write the objective, cue, action, visible outcome,
one likely error, and its recovery in the brief. A browser check can verify
that the menu recovers input, that the current context selects a relevant
lesson, and that the next control fits keyboard and touch displays. The
route check verifies train, repairs, market, freight, orbit, pickup, outpost
and interception against actual core state. Add a moving-camera anchor
comparison when changing the facade renderer. Window drift is an open
regression case and needs an explicit expected image or coordinate test.

A first-time player gets the scene and its in-world objective. The observer
records first wrong turns, requests for external help, and what the player
says changed. For a first small B-12 session, a proposed target is four of
five recognizing a compatible part and explaining the before/after effect.
Record the observation and first unresolved failure in the PR. Reuse the
[local debugger](../../apps/greybox/README.md#local-debugger) for known
checkpoints and reports. [Moderated testing guidance](https://userresearch.blog.gov.uk/2019/08/05/advice-for-better-moderated-usability-testing/)
