# 0100. One command for the checks, three depths (Одна команда для всех проверок, три глубины)

Date: 2026-12-24. Status: built on the branch `claude/2026-12-24-light-checks`, from the
gameplay branch. Alex asked for it on 2026-12-24 («Максимально облегчи и оптимизируй все
проверки для всех сессий»); the answer is the agent's, he has not looked.

The command is `scripts/check.mjs`, its table `scripts/checks.mjs`. The practice behind it is
[ПВ-053](../research/2026-12-24-light-checks.md). It stands on
[ADR 0065](0065-bots-play-the-page-in-node.md): bots play the built page in Node.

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
2. **What is played follows from what was touched.** `AREAS` names for each system its files,
   its short parts (after a change) and its whole bots (before a push). A file that no line
   names is shared by all.
3. **Every push plays one short part of every system** (`EVERY`), whatever was touched. Our
   systems lean on each other where no table sees it; this is the net under the table.
4. **All sets of the core run to their end, side by side**, built with light optimisation.
   The checks of overflow and the asserts stay on. The settings live in the command, not in
   `Cargo.toml`, which is a shared file.
5. **What passed is not played again** while the page, the bot and Node are the same bytes.
   The memory is one for the machine.
6. **Eight slots for the machine**, whoever plays. Everything runs below normal priority.
7. **An old red is told apart from a new one.** `full` on a committed state remembers what is
   red and why. After that `quick` and `push` fail only on what is new against the last such
   ancestor, and still name the old ones. `full` fails on any red.
8. **Parts of a bot share one page**, for to open it is half of a short part. When such a
   bundle is red, each of its parts plays again alone, so that the first red one hides
   nothing. Parts that lean on each other are marked `single` in the table.
9. **A bot without a line in the table stops the command**, so none is forgotten.
10. **The reason for `day` is gone**, the test is as it was: the journal of `Day` is shared
    until it is written to.

## What it gives

Measured on the owner's PC (24 cores, 64 GB) on 2026-12-24.

| | Before | After |
| --- | --- | --- |
| The core's tests after a change | 408 s to the first red set, seven sets not run | 36 s to build, about 20 s to run all 18 |
| The set `day` in the same debug build | 315 s | 27 s |
| The landings from every pad (`route-near`) | 13 min in one line | 2 min, four parts side by side |
| A change of the page | whatever one remembers | 18 to 27 s |
| A change of the core | the 408 s, then bots by hand | about 95 s with the build and the bots |
| Before a push | nobody knew what is enough | about 3.5 min |
| Everything | 23 min when all of it was started by hand for this measure, 14 bots at once: 7 of the core, 1.5 of a build, 15 of the bots; with the bots one after another over an hour (an estimate) | 12 min on the same base; 16 min on the fresh one with three more bots and all builds from nothing |
| Everything once more on the same build | the same again | 2 min, only what was red |

## Rules for a session

- After a change `node scripts/check.mjs`, before a push `push`. `full` is played by one
  session, on the joined branch, not by each on its own.
- GREEN is enough: nothing is played once more to be sure. The report carries the last line of
  the command, not its logs.
- RED is yours. «old red» is not: name it, do not mend it on the way and do not go round it.
- A new system brings a line in `AREAS` and a short part, up to half a minute, in `EVERY`. A
  new bot brings its line in `BOTS`. One bot tells one story; edge cases are tests of the core.
- Bots and whole sets are started by the command, not past it: the slots are for all.

## What it is not

It does not look at the picture, the sound or the time of a frame: those need a browser and
the graphics card (`shot.mjs`, `audio-check.mjs`, `frame-time.mjs`), as before.
