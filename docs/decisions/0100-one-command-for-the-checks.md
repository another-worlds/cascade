# 0100. One command for the checks, three depths (Одна команда для всех проверок, три глубины)

Date: 2026-12-24. Status: built on the branch `claude/2026-12-24-light-checks`, from the
gameplay branch. Alex asked for it on 2026-12-24 («Максимально облегчи и оптимизируй все
проверки для всех сессий»); the answer is the agent's, he has not looked.

**Changed the same day by [ADR 0101](0101-a-light-set-for-the-demo.md):** before a push the demo
tests and the short parts of the touched systems play; the whole bots, and one part of every
system on every push (points 2 and 3), are left to `full`.

The command is `scripts/check.mjs`, its table `scripts/checks.mjs`. The practice behind it is
[ПВ-053](../research/2026-12-24-light-checks.md). It stands on
ADR 0065 of the gameplay branch: bots play the built page in Node.

## Context

Five sessions work on one machine, each in its own working copy. Each ran `cargo test`, then
the bots it remembered, one after another. Measured on the gameplay branch (`aa7991fa`):

- `cargo test --all` took 408 s and stopped at the first red set. Seven sets after it never
  ran, and nobody was told.
- 315 s of that was one set, `day`: `Day` was cloned with its whole journal for every
  command, so a day of n commands copied n² of them.
- The bots in 157 independent parts are 236 minutes of processor time. No document said
  which of them a change needs, so a session played too few or all of them.
- The checks of each session did not know of the others.
- The narrow place is the memory. A bot walks through half a gigabyte of scene every frame:
  one alone takes 8 s, 10 at once 23 s each, 28 at once 65 s each. Eight at once and
  twenty-eight at once play the same number a minute.

## Decision

1. **One command, three depths.** Without a word: after a change. `push`: before a push.
   `full`: before branches are joined or the build is shown. A bot or its part by name:
   `route-hands:box`.
2. **What is played follows from what was touched**: after a change what is not committed, or
   else the last commit; before a push all that no remote branch holds. `AREAS`
   names for each system its files and its bots. After a change their parts of ten seconds or
   less play, before a push the whole of them. A file that no line names is shared by all.
3. **Every push plays one short part of every system** (`EVERY`), whatever was touched. Our
   systems lean on each other where no table sees it; this is the net under the table.
4. **All sets of the core run to their end, side by side**, built with light optimisation.
   The checks of overflow and the asserts stay on. The settings live in the command, not in
   `Cargo.toml`, which is a shared file.
5. **What passed is not played again** while the page, the bot and Node are the same bytes.
   The memory is one for the machine.
6. **Eight slots for the machine**, whoever plays. `full` takes six of them at most, so that a
   short check of another session does not wait behind it. Everything runs below normal priority.
7. **An old red is told apart from a new one.** `full` on a committed state remembers what is
   red and why. After that `quick` and `push` fail only on what is new against the last such
   ancestor, and still name the old ones. `full` fails on any red.
8. **Parts of a bot share one page**, for to open it is half of a short part. When such a
   bundle is red, each of its parts plays again alone, so that the first red one hides
   nothing. Parts that lean on each other are marked `single` in the table.
9. **A bot, or a part of one, that the table does not know stops the command**, so none is
   forgotten.
10. **The reason for `day` is gone**, the test is as it was: the journal of `Day` is shared
    until it is written to.

## What it gives

Measured on the owner's PC (24 cores, 64 GB) on 2026-12-24.

| | Before | After |
| --- | --- | --- |
| The core's tests after a change | 408 s to the first red set, seven sets not run | 36 s to build, about 20 s to run all 18 |
| The set `day` in the same debug build | 315 s | 27 s |
| The landings from every pad (`route-near`) | 13 min in one line | 2 min, four parts side by side |
| A change of the page | whatever one remembers | 15 to 30 s |
| A change of the core | the 408 s, then bots by hand | about 95 s with the build and the bots |
| Before a push | nobody knew what is enough | 2 to 5 min |
| Everything | 23 min when all of it was started by hand for this measure, 14 bots at once: 7 of the core, 1.5 of a build, 15 of the bots; with the bots one after another over an hour (an estimate) | 12 min on the same base; 16 min on the fresh one with three more bots and all builds from nothing |
| Everything once more on the same build | the same again | 2 min, only what was red |

## The exam

A smaller set is worth only what it still catches. Faults were planted one at a time by a blind
draw (an operator turned round in a random line of logic), the expectation written down before
each run.

| Draw | Counted before the run as a change of behaviour | After a change, expected | caught | Before a push, expected | caught |
| --- | --- | --- | --- | --- | --- |
| 1: 7 in the core, 9 on the page | 12 | 7 | 5 | 9 | 6 |
| 2: 26 on the page | 10 | 6 | 4 | 8 | 4 |

**Both expectations were missed.** Then each missed fault was read in the code:

- Seven change nothing that a player could notice: a returned value nobody uses, one frame of
  another ground, a field of the log nobody reads, a thing that is only drawn. The draw was
  blind, the count before the run too generous.
- Five are real or nearly so, and no bot looks at them: the guards who see the alarm do not run
  to help (`guards.rs:542`), one more jump in the air (`body.mjs:145`), the lid of the pack in
  a wall (`pack.mjs:133`), E on a foreign thing beside a vein, E after a sale at the scales.

  The jump was then played with every bot there is (13 minutes) and the lid with the four bots
  that open the pack: silent too. So for these two the smaller set lost nothing against the
  whole one; what is missing is a check that looks. The guards and the vein had the whole bots
  of their systems before the push already.

What the exam changed: the way out of the flat plays after every change (a closed door that held
nobody was seen only before a push), every short part of a touched system plays, not one, and a
row of the table that did not start at all was found. No harmless fault turned a check red.

It is worth repeating when the table changes much, with faults read before they are counted.

## Where it fits: the audit of 2026-12-24

Alex: «Сделай аудит совместимости для нашего проекта. Хочу заменить рутинные долгие проверки».
Until then the command worked only in branches that hold the gameplay. It was played in a copy
of every living branch, with `push` from the common ancestor with `main`:

| Branch | Result | Bots |
| --- | --- | --- |
| gameplay with the command | green, 53 of 53 | all 42 |
| city | green, 20 of 20, 2 min with all builds from nothing | its 6 bots know only a browser and are not played |
| world from a drawing | green, 21 of 21, 2 min | the same; its check of the city's traffic is in the table now |
| `main` | green, 17 of 17, 2 min 13 s with all builds from nothing | there is no `apps/mvp` |
| station | green, 18 of 18, 19 s beside `main` | the same |
| showcase | green, 20 of 20, 75 s | as in the city |

What had to change for it:

- A bot that is not in the branch yet, or is so old that it knows only a browser, is left out
  and **named in the output**; `GREEN` there says nothing of what the player meets. Asked by
  name it is refused. A bot that was here and is deleted stops the command.
- What changed and no check looks at is named too, instead of «nothing to check».
- A part that the table asks for and the bot does not have stops the command: such a bot
  played nothing and was content.
- The command held less than the list in `AGENTS.md` in one thing: that every `THREE.Name` of a
  grey page is in the bundle. Now it looks. The core's tests are the same in both, 18 sets and
  465 tests; there are no tests in the documentation comments, and the command would not play them.
- What only CI does stays with CI: the grey pages in a real browser, the layers over the view.

**Another computer.** On Linux with four cores (as a server of GitHub, Node 22) the core passed
in 3 min 9 s with the build and seven bots passed in 3 min 11 s with theirs, nothing changed for it.
The slots, the memory of what passed and the old reds are of one computer and one user: on a
new one `full` is played once on the fresh gameplay, or an old red looks like one's own. The
command says so.

**How a branch takes it.** `claude/2026-12-24-checks-for-all` is one commit from the common
ancestor of all branches: the command, its table, the journal of `Day`, a page name of its own
for every `measure.mjs`. It merges into all six without a conflict and brings four files. To
merge `claude/2026-12-24-light-checks` instead brings the whole gameplay, about a thousand commits.

**What it found on the way.** The newest gameplay (`f3e017b2`) turned three parts of the forge
bot red. `fit` is a fault of the game: since `8cd53684` the cooling of the rover takes the E at
the place of the module, so the module cannot be put on. `stand` and `range` are a fault of the
test: their starts put the player at the place, and the bot walks the way from the bench, into
the wall of the fitters' room. Together with `bench` both pass, alone they fail, and this
table plays them alone. (Corrected the same day: the first version blamed the robot's walk round
vehicles. With that walk switched off they fail in the same way.) The search showed a hole of
the table too: the robot's legs were a matter of the cockpit's bots only; they have a row now.

## What we risk

- A fault on the seam of two systems that no short part touches lives until `full`. This
  happened to the gameplay branch: the new rules about weapons in sight speak over «sit down»
  on the station's chairs, and only the whole `route-seats` saw it.
- The table can be wrong about who leans on whom. A file without a row is safe, a row that
  names too little is not.
- `full` must really be played on the joined branch, or the first risk has no end.
- A working copy that uses the command takes about 3 GB of the disk for its builds.

## Rules for a session

- After a change `node scripts/check.mjs`, before a push `push`. `full` is played by one
  session, on the joined branch, not by each on its own.
- GREEN is enough: nothing is played once more to be sure. The report carries the last line of
  the command, not its logs.
- RED is yours. «old red» is not: name it, do not mend it on the way and do not go round it.
- A new system brings a line in `AREAS` and a short part, up to half a minute, in `EVERY`. A
  new bot brings its line in `BOTS`. One bot tells one story; edge cases are tests of the core.
- Bots and whole sets are started by the command, not past it: the slots are for all.
- On a computer where the command is new, `full` is played once on the fresh gameplay.

## What it is not

It does not look at the picture, the sound or the time of a frame: those need a browser and
the graphics card (`shot.mjs`, `audio-check.mjs`, `frame-time.mjs`), as before.
