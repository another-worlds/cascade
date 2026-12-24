# 0101. A light set of tests for the demo, in the player's words (Лёгкий набор тестов для демо)

Date: 2026-12-24. Status: built on the branch `claude/2026-12-24-light-checks`, tried on four
branches and on the past; not given to the other sessions yet, that waits for Alex's word.

The set is `apps/mvp/demo/`, its page for a session is
[README.md](../../apps/mvp/demo/README.md). It is started by the command of
[ADR 0100](0100-one-command-for-the-checks.md), whose third point (every push plays one short
part of every system) it replaces.

## Context

Alex, 2026-12-24: «Главное не точность, а понимание: где что может сломаться, где что ломается и
как это починить». And: «Сделать один лёгкий набор тестов, которым сразу пользуются все сессии.
При поломке он простыми словами говорит, что сломалось, где, после какой правки и куда смотреть.»

**The journey of a bug, as it was.** 127 repairs of the history were read. The same story again
and again: a change in the neighbouring place breaks something; the session's own check is green;
another session finds it, hours later; the report speaks in the words of the code; the game cannot
be told from the test; the cause is searched from nothing.

- The rover's module. `8cd53684` came in at 07:14 of 24 December. The bot that found it said «no
  place on sp_rover1», beside two more red parts with words as dark. In those two the test was
  wrong, and I named their cause wrongly.
- The prison's stairs. A repair of bodies that one could walk through put an unseen box on the
  service stairs (23 December, 12:28): the escape ended there until 14:05.

**As it should be.** The session changes something, starts the common set, and in about a minute
reads what the player has lost, where, after which change, and whether it is the game or the test.
It mends that before it pushes. What Alex still finds himself becomes one small test.

**The goal** (decided by the agent): a fault in a critical place is understood by the session that
made it, before the push, from the report alone.

## Decision

1. **A test is what a player does**: a start of the debugger, one action by keys and eyes, one
   result that the player sees. Its name is in the player's words. It does not look at how the
   code is built, so one test compares two solutions.
2. **Whose fault it is, is said by the kind of the check.** `must` is what the player is owed: the
   game. `given` is what the test begins from: the test. A thrown error belongs to the file it
   came from. The robot that did not get there, a test that hangs, or one that passes alone and
   fails after its neighbour: unclear. A red test is played again on a clean page for that.
3. **«After which change» is a guess, and is called so**: each pass is remembered on this computer
   with its commit; the report names the commits since then that touched the files of the place.
   The proof is a command: `past.mjs --when=TEST` builds old games and halves the history.
4. **Seven scenes, 36 tests, on four pages side by side.** A page for each scene is as fast
   (32 and 34 s) and takes twice the memory.
5. **A branch without the place leaves the test out and names it.** A test that has never passed
   in a branch and was red in the same way on a commit that is on the server is an old red: one
   line, the run is not red for it. A place that was there and is gone is red.
6. **`push` plays the demo set and the short parts of the touched systems**; the whole bots play
   in `full`, before branches are joined or the build is shown (accepted by Alex). A changed file
   that no system names still plays one short part of every system (`EVERY`).
7. Tests of one scene live in one file and are written by the sessions; the hands, the runner and
   the report are common and are led by the session of the checks.

## What it gives

Measured on the owner's PC on 24 December, with other sessions at work beside it:

| | |
| --- | --- |
| The whole set, 36 tests, on a built page | 38 to 44 s, eight runs, none red by chance |
| The same once more on the same build | 2 s |
| One test by name | about 10 s, nearly all of it to open the page |
| In the city's branch, every build from nothing | 50 s, then 22 s |
| The search for the change by halves, six changes between | 33 s, it named `8cd53684` rightly |
| The same over a long time | up to a minute for each core that is not built yet |

**The exam of the report.** A fresh agent got the report of the three faults at the forge and the
code of that day, nothing else: no history, no word of the investigation. In 75 seconds it named
the place of all three, and whose fault each was: twice the test, once the game. The place in the
game is the one that `660ae9ac` really mended. Two of its remarks are in the report now: the line
of the test, and a last line that cannot be read as «0 red».

**The past.** The tests were played on old games before and after the repair.

| Fault | Before the repair | After |
| --- | --- | --- |
| `7af5fa27` the page does not open | red, with the line `guns.mjs:146` | opens |
| `456b27da` an unseen box on the service stairs | red, names the box and its place | green |
| `6af15970` the same on the main stairs | red, names the box; the box before the near target of the range is **not seen** | green |
| `1c0b7749` M opens a wrong page | red | green |
| `8cd53684` the module cannot be put on the rover | red after it, green before | |
| `ee20a257` a step back from the noodles is a theft | **missed**, then red: the test had stood at another shop | green |
| `b923d9d9` a weapon drawn beside a truck stops the picture | **missed**, then red with the line `men.mjs:92`: the player had stood a metre aside | green |
| `983f921e` a broken unit hangs on the old body, unseen | **missed**, then red by a new test | green |
| `0d2ab6ef` a take-off with a turn wears the ship | red | red too: the ship was worn at every take-off then |

Three of these nine were caught only after the test was fitted to them, so the table flatters. For
an honest number seven more old faults were taken that no test had been fitted to, and the whole
set was played as it is:

| Fault | Seen? |
| --- | --- |
| `9b416c63` the ship strikes the ring at full speed | yes |
| `197585a4` a floor drawn over the prison's stairs | no: only the picture was wrong, the feet went through |
| `33758caa` things behind the shelves | no: the same, `check-seen.mjs` looks at it |
| `9cd8ed67` the home lift shuts on who stands on its sill | no |
| `7e8b77b9` the third long weapon cannot be reached | no |
| `37730d22` seven ribs of the garrison's walls let the body through | no |
| `059e1518` the last way to a stop takes over roughly | no |

**One of seven.** The set knows its own 36 ways and hardly anything beside them. What it is
good at shows on the same old games: on the build of 23 December 13:32 both stairs of the prison
are red, before the repairs of 14:05 and 14:43.

**Other branches.** The city, the showcase and the world from a drawing hold no `region` yet: 16 of
the tests find their place there, 12 pass, and the four red are true: the key M, the wear at
take-off, the landing help and the stop before the ring are mended or built in the gameplay only.
The command names them in one line as old reds and stays green.

## What it does not see

- The picture, the light, the sound, the time of a frame: they need a browser and a graphics card.
- What is not on its ways: edge cases, rare places, walls that hold nobody. That is the work of
  the core's tests and of the long bots in `full`.
- «Not as it was meant»: only Alex sees that. After his word it is one more small test.
- Between two plays of `full` a fault that only a long bot sees lives in the branch. Before, `push`
  played the whole bots of the touched systems; now it does not. This is the price of the speed.

## Risks

- Tests that are red for no fault of the game teach everybody not to look. So a test that is red
  twice by its own fault is mended or taken out the same day.
- The guess of the change is only as good as `look` and as the memory of this computer. On a new
  computer it has none until the set has been green once.
- The set may grow until it is slow again. A new test is a reason to ask which one goes.
