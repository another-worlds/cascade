# 0116. The bots of a push share a page, and every part of a kind is tried (Общая страница для роботов и перебор каждой детали)

Date: 2026-12-25. Status: built on the branch `claude/2026-12-25-faster-checks`, from the gameplay
branch. Alex, 25 December: «Насчет оптимизаций своего тестового фреймворка. Я хочу, чтобы тесты
были лучше и быстрее». It goes on from ADR 0100 (one command) and ADR 0101 (the light set of the
demo), which lie on the branch `claude/2026-12-24-light-checks`.

## Context: a day after the set was given to the sessions

- To open the page takes as long as a short part of a bot plays: 7 to 15 s, and every bot opened its
  own. Any change touches a file that all systems share (`debug.mjs`, `region/index.mjs`), so one part
  of every system played, about thirty openings.
- Four checks were red for everybody, whatever one changed. **Three of them were faults of the checks,
  not of the game**: `route:walk` asked for the flight to the Moon after a walk to the ship, its repair
  had been left on another branch; `route-forge:range` and `stand` walked from a place where their
  start does not put anybody.
- `route-stores:town` was green for a day and **had never played anything**: the part lies inside
  another one.
- The table of the bots stopped the whole command when a bot had got a new part.
- Beside a bake of Blender the checks stood still, for they run below normal priority.
- Alex found in the game what no check had looked at: the fuse pulled out of the battery of somebody's
  truck, and it drove on; the same with the cooling; after a long wait one vehicle drove through another.

## Decision

1. **The bots of a push play one after another on one page** (`apps/mvp/tools/many.mjs`). Before each the
   world is put back to its first second: the core lives in one piece of memory, a copy of it taken when
   the page has opened is the whole world, 34 MB, and is put back in no time (`node-page.mjs`,
   `firstSecond`). Without that the crimes, the empty purse and the full hands of one bot made eight of
   thirty red for the next. What is red there says nothing yet: it plays again on a page of its own, and
   only that is a red. Green alone and red after a neighbour is said in one line with both names.
   `full` gives every bot its own page.
2. **Who ends green in no time has played nothing, and that is a red.**
3. **The table warns and does not stop.** A bot without a line is played whole, a part that is gone is
   left out, both are named.
4. **Patience is counted by the processor, not by the clock** (`patience.mjs`), and a short check has the
   normal priority; only `push` and `full` step back before others. Beside a bake a demo scene that only
   waited its turn was reported as «hung».
5. **After a change of a shared file** the demo tests play and of the bots only parts of ten seconds or
   less. Three long bots that do what the demo tests do (`LIKE_DEMO`) play at their own place and in `full`.
6. **Every one of a kind is tried, not one of them**: `vehicle/tests/every_unit.rs` pulls each unit out
   of each machine of each kind of vehicle and asks whether the vehicle does anything otherwise. It
   does not say what must happen, that is the design of the game; it says that nothing may be pulled
   out for nothing.
7. **What does not work yet stands in a list in the test, and the list may only grow shorter.** A new
   gap is red; a gap that is mended is red too until its line is taken out. So the check is there before
   the repair, blocks nobody, and tells the session that mends when it is done.

## What it gives

The 33 bots of one real push of the gameplay (`7c904abd`…`661453f5`), on the owner's PC, within
three quarters of an hour of each other. Other sessions baked light in Blender all day, so the seconds
of the processor say more than the clock.

| | Clock | Processor |
| --- | --- | --- |
| Each on a page of its own, as before | 298 s | 2671 s |
| On shared pages | 246 s | 1842 s |
| And three long bots left to `full` | 201 s | 1477 s |
| And who is red plays again at once, the checks of places begin first | 161 s | 1311 s |

The whole push with the build was 366 s before. After, it has not been measured on a quiet computer: the
one try stood beside a bake that held fifty cores.

**Alex's three finds.** The first run of `every_unit.rs` was red for all of them: a truck without a fuse
of the battery goes 130 m in ten seconds; a truck drives 5.9 m deep into another after 27 s; and it is
not two units but all 78 in 26 machines of four vehicles that nobody misses. To see that the list tells
when a gap is closed, the game was changed for a minute so that a missing unit of the battery or the
motor stops the vehicle: the test named exactly those eight lines.

## What we risk

- A world put back is not a page opened anew. What the page itself remembers beside the core may cross
  over: the bots found one that puts functions of its own into the page (`last` in the table) and two that
  need an untouched one (`fresh`). A false red costs a second run. A false green is possible in
  principle; `full` gives each its own page for that.
- The lists of gaps are green. Who does not read them does not know that 78 units mean nothing yet.
- `every_unit.rs` counts any change of a tenth as «noticed»: it does not say that the change is right.

