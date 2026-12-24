# 0097. The machine says what is wrong, the program on a carried laptop advises, the hands mend (Машина говорит, программа советует, чинят руки)

Date: 2026-12-24. Status: proposed by Claude, built for one machine (the
cooling of the rover), Alex has not played it. It replaces
[ADR 0093](0093-every-unit-opens-in-its-own-way.md) in three points: the tester
that hangs beside a unit (its point 3), the motion that runs by itself while E is
held (point 4), and the mechanism that is there only while the unit is broken.
Its eight ways to open a unit stay. The other units of the vehicles work as
ADR 0093 says until each of them is moved over.

The core: `crates/cascade-core/src/mvp/region/diag.rs`, `forge/repair.rs`,
`data/mvp-diag.json`, `data/mvp-nodes.json`. The page:
`apps/mvp/src/region/diag.mjs`, `diag/*.mjs`, `nodes/cooler.mjs`. The robot:
`apps/mvp/tools/route-diag.mjs`.

## Context

Alex played the build of 24 December and wrote (the whole text is in
[the brief](../tasks/2026-12-24-field-diagnostics.md)):

- «пускай модули обязательно сохраняют форму между обычным и диагностическим
  видом… Модули мы просто открываем когда хотим, а не рисуем поверх. На внешней
  панели модуля должен быть минимум информации о его статусе мелким шрифтом с
  маленьким статусным индикатором»
- «Подсказки - норм, но в данный момент при нажатии "E" починка происходит
  полностью автономно»
- «сделаем структуру диагностического ноутбука и инструментов не встроенной в
  модуль, а носимой… Сейчас все появляется из ниоткуда и висит в воздухе…
  Синхронизируй это с самодиагностикой панели управления техникой.»

The practices behind the decision: [ПВ-052](../research/2026-12-24-field-diagnostics.md).

## Decision

1. **A machine hangs on its vehicle always, in one shape.** Whole or broken, it is
   the same model in the same place. Its cover has a lamp of twelve millimetres and
   one line of small print: `НОРМА`, `О-21 · ОТКАЗ`, `ОТКРЫТ`, `БЕЗ ТОКА`. It is
   opened whenever one wants, also when it is well; the core allows it.
2. **The mouse is the hand.** E takes hold of a handle, the mouse leads it along its
   way, the visor shows the way with one arrow of eight. A hand that does not move
   moves nothing. A handle that is let go springs back. The one exception is what a
   real machine would do itself: a gas strut takes the wing over past the middle.
   One motion is made by one grip; the next one never starts by itself.
3. **Units are taken out and put in by hand,** each with its own grip: out of the
   machine into the hand, from the hand onto the tray, the new one from its nest in
   the case into the hand and into the seat.
4. **The tools live in a case that is a thing.** The case weighs 5.2 kg, is 46 cm
   long and fits a pack. Its home is a box on the vehicle's body; every rover has
   one. It is taken out, put down beside the machine and unfolds: three legs, the
   lid is the laptop, on the deck two probes on cables, a roll of tape and one spare
   of every unit, a tray for the old ones at the side. The probes reach 2.4 m from
   it, and without the case near by nothing can be measured.
5. **One code, three places.** The dashboard, the cover and the laptop show the same
   code from the same record of the core. The code names a sign («Перегрев
   охлаждения»), never the dead unit. When the machine is well the code goes out in
   all three, and the dashboard says so for a minute.
6. **The program advises and says why.** It asks what the eyes see (the rotor in the
   glass stands, crawls or turns) and wants two readings. After every answer it shows
   the share of each cause and one reason in plain words. The player may skip all of
   it and pull a unit out on a guess. A new unit in a wrong place costs that spare,
   and the code stays.
7. **The machine has the last word.** After the covers are shut and the power is on it
   tests itself for three seconds. Only that puts the code out.
8. **The quick ways stay:** the tape to 40 % and a whole new unit for money in a
   workshop (ADR 0066), so nobody has to be a mechanic (DEPTH-1, DEPTH-2).

The shares are whole percents and are counted in the core. The prior share of a cause
is multiplied by how often it gives the answer the player gave, and by 97 or 1 for a
reading that fits it or does not. The numbers are the agent's guess.

## What was weighed

| Option | Why not |
| --- | --- |
| E held runs the motion, the mouse only quickens it (ADR 0093) | Alex: the mending goes on without the player |
| Every motion with no help at all: no arrow, no blinking place | Alex: the hints are fine. Games with dragged handles are praised for touch and blamed for handles that move the wrong way; the arrow and the tolerant direction answer that |
| The case is opened and unfolded by the player piece by piece | six more motions before the mending begins; it unfolds by one press, like the micro-bench (ADR 0091) |
| The laptop names the cause at once | then the probes and the eyes mean nothing, and the program is an autopilot |

## Consequences

- A machine moves over by data: `"house": true` in its place in `mvp-nodes.json`, a code
  in `mvp-diag.json`, and in its file under `nodes/` the place of the lamp, the line of
  print and the eyes. The old engine (`forge/repair.mjs`) skips such machines.
- The drawing of the machine and of the case are the first ones, plain boxes in their
  true sizes. What the models have to keep is in
  [the list of parts](../tasks/2026-12-24-cooler-and-kit-parts.md).
- An empty box is possible: a case that was left on the road stays there, and the
  dashboard says that the case is not in its box.
- The big station of a workshop, the pack that opens as one stands, the screens of the
  second and the navigator are later pieces.
- Not solved: a unit that was pulled as good and is still good cannot be tried in
  another vehicle; the case has three nests, so it serves one kind of machine for now.
