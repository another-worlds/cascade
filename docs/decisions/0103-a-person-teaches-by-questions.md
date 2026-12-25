# 0103. A person in the world teaches to mend, by questions about what the hands have done (Чинить учит человек, вопросами о сделанном)

Date: 2026-12-24, points 10 and 11 of 2026-12-25. Status: built by Claude for the quest «Помощник на день». Alex agreed to the
quest («геймплей - 1)», 24 December); the lines, the pay, the case as a gift, the card and the
hint for who is stuck are the agent's choice, he has not played it yet. It builds on
[ADR 0097](0097-the-machine-says-and-the-hands-mend.md) and changes none of its points.

The core: `crates/cascade-core/src/mvp/region/helper.rs`, `data/mvp-helper.json`, the story
`helper` in `data/mvp-stories.json`. The page: `apps/mvp/src/region/helper.mjs`,
`diag/lid.mjs`, `story.mjs`. The robot: `apps/mvp/tools/route-helper.mjs`; the demo scene
`helper`.

## Context

Alex about the program that names the dead unit: «Мне кажется, такого быть не должно»; about a hint
that fades by itself: «звучит хорошо, но выглядит искусственно. Я бы типа сделал условно квест,
типа, который может тебя обучить этому, но это не обязательно»; «если ты там тупишь, то тебе
намекают на то, что там можно вот квест пройти».

The practices: [ПВ-063](../research/2026-12-24-teaching-in-the-world.md).

## Decision

1. **The mechanic speaks to the state of the repair, not to a script.** The core looks at the
   same record that the laptop shows (case, answer of the eyes, two readings, units, test) and
   picks the question that is true now. The order is the player's: what is done early is not
   asked for, the second machine may be mended first.
2. **She never names the dead unit.** A line about a unit is about one that the player has in the
   hand or has changed in vain. A test holds every line against the names of the dead units.
3. **A mistake is answered with the sign that speaks against it.** «Не помогло, бывает. Без тока
   ротор стоял бы. А он что делает?» Every good unit of both machines has such a line in the
   data (`miss`). No scolding, no fine beyond the spent spare.
4. **First together, then alone.** At the first machine she asks at every step, at the second she
   says where it is and then answers only the test. The program does not name the unit on this vehicle
   whatever `hints.unit` says (`mute`): she has switched it off, and says so.
5. **She does not talk over herself.** A question waits until the last line is read and is then
   the one that is true at that moment; the answer to a mistake comes at once. On the visor her
   words take the first line, the key of the hands keeps the second: nothing new stands over the view (BODY-3).
6. **Everything is there before the player.** The vehicle with its two troubles and her case stand in
   the yard from the first second of the world. At the end the vehicle drives out of the gate by the road and
   leaves the world when it is out of sight.
7. **The card is a thing.** It goes from her hand into the player's and under a clip at the side
   of the lid; it can be taken out again. It is a table of all seven machines, sign and cause,
   drawn from `mvp-diag.json`, so it cannot disagree with the program. The case it goes into
   is her own, and becomes the player's: a case of a vehicle would drive away with it.
8. **The hint for who is stuck is in the case.** Every case has a sticker in its lid: «Север» учит
   чинить, спросите механика. After a test that did not help the laptop repeats it in one line, until the
   player has done the quest.
9. **The quest is found in the world:** by the mechanic, the board of the works, the wristband's list of jobs, the
   sticker. It has no card on the start screen and locks nothing.

10. **No turn leaves the player alone.** Alex, 25 December: «Я попытался зайти в машину, и вытащить оттуда свой
   диагностический кейс. Я его вытащил, и ничего дальше не произошло». She knew one way only: her own case, straight to the
   machine. Now the core always has a mark for where the player stands (in the cab, with the case in the hand, open too
   far or at the wrong side, folded half way, the current off, a tape on), and every mark has two texts in the data: hers and
   the task of the wristband, which changes with it. She says it within seconds and again to who stands still. Any case will
   do, hers or the one of the cab; to take hers before a word is no theft, and the locked door says who has the key.
11. **The check goes where a player goes.** A random player does ninety things in a row, and from wherever he is there must be
   a task, a word within two minutes and a way to the end (two hundred of them once, sixteen in every run). The robot goes seven
   other ways by real keys besides the straight one. The old robot knew only the straight way and was green.

The money: 40 credits after the first machine, 80 at the end, from the account of the works. The advance is
there so that nobody stands before the second machine without 12 credits for the right spare.

## What was weighed

| Option | Why not |
| --- | --- |
| A fixed script of steps with a marker on every part | it is the sign over the view again, and it breaks when the player does things in his own order |
| The mechanic shows the first repair herself | the player waits; the brief says that she does not touch a thing |
| The card as a page of the wristband | not a thing, and the eyes leave the machine |
| The card is in every lid by itself after the quest | a thing would come from nowhere (BODY-2) |
| Two lines of speech instead of the prompt | the key of the hands was hidden for nine seconds; the robot found it |

## Consequences

- One more person, vehicle and case at the works; the vehicles of the district are one more from the start.
- Another teacher or another machine is data: a part, a cause, the lines, the signs against every good unit.
- When Alex says so, `hints.unit` becomes `false` for all machines.
- Not done: her voice is text only; the owner of the vehicle is not seen getting in.
