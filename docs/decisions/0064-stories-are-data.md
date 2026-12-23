# 0064. Stories are data that lead through the systems (Истории — это данные, которые ведут через системы)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

## Context

Alex, 23 December: «Придумай и внедри несколько игровых историй какие мы делали
для нового каркаса МВП. Хочу, чтобы можно было проделать их в игре»
([the plan](../plans/gameplay/README.md)). The usual quest is a script: every step
has its own code that puts things in place, moves the player and forbids the rest.
It works only in the order its author thought of, and the world around it is a
stage. We have a world that runs by itself (ADR 0060, 0063). The story has to use
it, and a bot has to be able to play every story to its end.

## Decision

1. **A story watches the world and names the next step.** It does no work for the
   player and never moves him (`crates/cascade-core/src/mvp/region/story.rs`). The
   pump, the ambush and the arrest belong to their parts.
2. **The steps are data** (`data/mvp-stories.json`). A step has a text, a condition,
   a target for the guide and, when needed, a voice. The condition is a word that a
   part reports (`pump_found`, `convoy_clear`), being near a place, sitting in a
   certain vehicle, an amount in a store, or any or all of several.
3. **The order is free.** What the parts have reported since the story began is
   kept. A step that was done early closes as soon as its turn comes.
4. **A job is taken by hand**, at a board within 2.8 m or on the wristband. «Тишина»
   has no board, it begins when the law looks for the player. Several stories can
   run at once, the guide follows one. The pay comes from the account of the
   organisation, and its opinion of the player changes.
5. **Every story has a door from outside.** The start screen
   (`apps/mvp/src/start.mjs`) shows the free day and one card for each story, the
   debugger has the same starts. The screen is a system menu (EX-1). A card puts the
   body at the beginning of its story, which we count as entry (EX-2). After play
   the page opens anew for another card, so every story has its own morning.

| Story | Steps | Minutes, by plan | Pay, credits |
| --- | --- | --- | --- |
| «Сухой кран» (`water`) | 11 | 20 | 260 |
| «Из камня в ствол» (`forge`) | 7 | 25 | 60 |
| «Конвой» (`convoy`) | 6 | 15 | 120 and 15 for a crate |
| «Тишина» (`prison`) | 7 | 25 | none |
| «Смена на Перевале» (`shift`) | 4 | 8 | 40 and the wage of the shift |

## Consequences

- A new story made of known steps is an edit of data. A new kind of step needs one
  report from its part.
- **What a story lends is still code** (`story_kit`): a truck, a rover or an armoured
  car is unlocked, and for the forge a drill comes into the hands out of nowhere.
  It belongs in the data, and the drill belongs on a shelf of the camp.
- A story does not fail by itself, it waits. The convoy that loses all its crates
  opens its job again.
- Nothing is saved. A card after play begins a new world.

## How it was checked

- `region/story.rs` `a_story_counts_what_was_done_early_and_pays_at_the_end`
  passed in the run of 05:42 (ADR 0059).
- The bots play the stories by the body, the eyes and the keys (ADR 0065). What this
  record has seen of them on 23 December:

| Story | The bot's result |
| --- | --- |
| `convoy` | passed at 05:06, from the board to the pay, 391 s of play, 12 crates of 12 |
| `forge` | passed at 05:43, from the board of the camp through the own melt and the bench to three hits on the range |
| `prison` | the way `serve` passed at 04:53, from the cell to the gate; no result of the way `escape` seen |
| `water` | **not passed yet.** At 04:57 all was green to the drive back with the full tank, then the body got stuck on foot in the settlement's yard. The runs of 05:32 and 05:43 stopped at the wheel of the truck by a fault of the page; commit `149db0f` of 05:45 is meant to mend it |
| `shift` | a bot for the whole story exists (`story-shift.mjs`), no result seen |
