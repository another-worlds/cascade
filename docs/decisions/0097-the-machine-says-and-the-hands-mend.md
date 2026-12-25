# 0097. The machine says what is wrong, the program on a carried laptop advises, the hands mend (Машина говорит, программа советует, чинят руки)

Date: 2026-12-24. Status: proposed by Claude, built for every machine of the
rover, the truck, the armoured car and the buggy. Alex played the first machine (the
cooling of the rover), then his corrections (points 1, 4 and 9 to 12): «Это получилось
очень хорошо, мне очень понравилось». He played the other machines too (points 13 to 15);
his three remarks are points 16 to 18, those he has not played yet.
It replaces
[ADR 0093](0093-every-unit-opens-in-its-own-way.md) in three points: the tester
that hangs beside a unit (its point 3), the motion that runs by itself while E is
held (point 4), and the mechanism that is there only while the unit is broken.
Its eight ways to open a unit stay. Only the convoy's wheel at the roadside still
works as ADR 0093 says (`forge/repair.mjs`): it belongs to the story, not to a machine.

The core: `crates/cascade-core/src/mvp/region/diag.rs`, `cabin.rs`,
`squads/jack.rs`, `forge/repair.rs`, `data/mvp-diag.json`, `mvp-cabin.json`,
`mvp-nodes.json`. The page: `apps/mvp/src/region/diag.mjs`, `diag/*.mjs`,
`cabin.mjs`, `squads/jack.mjs`, `hands/free.mjs`, `hands/lead.mjs`,
`nodes/*.mjs`. The robots: `apps/mvp/tools/route-diag.mjs`,
`story-convoy.mjs`, `route-forge.mjs`, `check-nodes.mjs`.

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

After the first build:

- «Клеммы для щупов… слишком большие и видны снаружи. Если они будут на всех модулях, то
  сделают модули и корабли однообразными… снимаем крышку, под ней диагностическая панель»
- «Ящик с диагностическим ноутбуком летает в воздухе. Попробуй поместить его внутрь
  корпуса. И вообще внутри корпуса надо уметь нажимать на MFD и брать вещи, оружие в том
  числе»
- «домкрат тоже надо вставлять самому, руками»
- «стенка модуля или один модуль другой загораживал. То есть это буквально было
  невозможно его починить»
- «при фокусировке на поломанном узле стоит сделать тугл для свободного движения мыши…
  Чтобы условно на одном экране без поворота мышки умещался всегда и ноутбук, и сам
  модуль»

After the corrections, about the hint that names the dead unit («Выньте: предохранитель»):

- «у меня почему-то подсказки говорят, что конкретно сломалось... Мне кажется, такого
  быть не должно»
- «Для какого-нибудь тестового варианта сделаем подсказку, а потом уже уберем»

The practices behind the decision: [ПВ-052](../research/2026-12-24-field-diagnostics.md).

## Decision

1. **A machine hangs on its vehicle always, in one shape.** Whole or broken, it is
   the same model in the same place. Its cover has a lamp of twelve millimetres and
   one line of small print: `НОРМА`, `О-21 · ОТКАЗ`, `ОТКРЫТ`, `БЕЗ ТОКА`. It is
   opened whenever one wants, also when it is well; the core allows it. The sockets
   for the probes are on a small panel under the cover: from outside every machine
   keeps a face of its own.
2. **The mouse is the hand.** E takes hold of a handle, the mouse leads it along its
   way, the visor shows the way with one arrow of eight. A hand that does not move
   moves nothing. A handle that is let go springs back. The one exception is what a
   real machine would do itself: a gas strut takes the wing over past the middle.
   One motion is made by one grip; the next one never starts by itself.
3. **Units are taken out and put in by hand,** each with its own grip: out of the
   machine into the hand, from the hand onto the tray, the new one from its nest in
   the case into the hand and into the seat.
4. **The tools live in a case that is a thing.** The case weighs 5.2 kg, is 46 cm
   long and fits a pack. Its home is a dock between the seats of the cab; every rover
   has one, and it is seen through the glass. It is taken out, put down beside the machine and unfolds: three legs, the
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

9. **In the cab the hands work.** Who sits there takes with E what is within 1.7 m and
   puts it back with X: the case from its dock, a long weapon from the holder under the
   ceiling, the bottle from its ring. The buttons on the screens of the dash and the
   toggles under them are pressed with the dot and E. What lies in a cab from the factory
   becomes a thing only when a hand takes it.
10. **The jack is worked by hand too.** The convoy's wheel comes off only when the corner of
   the truck hangs on the jack. It is a thing: out of the armoured car's tool box, before the
   bracket, pushed under it, pumped by its lever, let down by its valve, pulled out, put back.
   The truck leans for real, and it does not drive off while the jack stands at it.
11. **What is mended keeps the key.** Every part of the page that wants E at a point names its
   candidate to one judge (`R.gaze(cands, who)`), the nearest to the dot wins, the others stay
   silent (`R.mine(who)`). A machine is taken only from before its face. A finished module has
   its own place on every kind of vehicle (`fits` in `mvp-nodes.json`), away from the machines.
   `check-nodes` looks at every machine from the player's eyes and is red when a wall, a
   neighbour, a module or the ground hides a part the hand needs. It found one more: the
   battery's own front hid its fuse, so its drawer now tilts further.
12. **A free mouse at the machine.** The right button lets the look stand and the dot go over a
   still picture (the work cursor of [the slice](../design/tactile-slice.md)); the view drifts
   up to 3.4° at the edge. The eyes and the width of the view are chosen so that the machine and
   the laptop are both whole on the picture at any shape of the window. The left
   button works as E. The camera stays in the eyes of the body (BODY-1), which leans back,
   aside and up by a few tens of centimetres.

13. **One pattern, seven faces.** Every machine has a code of its own (cooling О-21, battery
   Б-11, wheel К-41, motor М-31, computer В-51, steering Р-61, turret П-71), one sign that the
   eyes read from outside and answer with one of three words, and two sockets under its first
   cover: bars of charge, the rim of the hub's cap, the needle behind the glass, the window of
   the computer, the rod under the nose, the slot of the turret's clamp. The rest is as at the
   cooling. The case stands at the left hand, at a wheel at the right, because the cap of
   the hub opens to the left (`desk` in `mvp-nodes.json`).
14. **The nests hold three real units, not «a set».** From the factory they are the units of the
   cooling. Near a workshop the case that stands at a machine changes them for the units of
   that machine, for the difference in price. In the field with other units in the nests only
   the tape is left, until the compartment for spares comes.
15. **The name of the dead unit is one switch.** After the answer and the two readings the
   program may name the unit and light the way to it, or only show the shares and the reasons
   and leave the choice to the player: `hints.unit` in `mvp-diag.json`, for all machines at
   once. It is on while Alex tries the machines; it goes off when something in the world
   teaches the work instead (his idea: a quest nobody has to take).

16. **What is looked at is what is taken.** Of the handles, sockets and units of a machine the
   one has the dot that is nearest to it on the picture, not the one that is nearer to the eyes.
   Alex: «у сурка при выдвижении батареи невозможно попасть синим щупом в гнездо»: the
   sockets hung one before the other, and the nearer one won. Sixteen places were like that;
   the robot now tries every one of 460.
17. **A step does not end the work.** On the knee W A S D move the body, slowly and round what
   stands in the way; the eyes, the thing in the hand and the free mouse stay. Along a vehicle one
   comes to its next machine. C or Space stand up, and so does walking away from it. The same
   holds at the jack, at the wheel at the roadside and at the micro-bench (`gunkit/knee.mjs`).
18. **The case stands on the vehicle too,** on its tripod or without: a hood, a wing, a bed, a
   roof. R switches the tripod while the case is in the hand; the outline shows the open case as
   it will stand, and the visor says which of the two it is. The page knows the shape of the
   body and offers only a place that is even, free, covers no machine and leaves room for the
   lid thrown back and for the tray (`diag/stand.mjs`); the
   core checks that it is on the vehicle, level and within reach (`diag_stand`, `TLoc::On`). It goes
   where the vehicle goes; a driver does not drive off with it.

The shares are whole percents and are counted in the core. The prior share of a cause
is multiplied by how often it gives the answer the player gave, and by 97 or 1 for a
reading that fits it or does not. The numbers are the agent's guess.

## What was weighed

| Option | Why not |
| --- | --- |
| E held runs the motion, the mouse only quickens it (ADR 0093) | Alex: the mending goes on without the player |
| Every motion with no help at all: no arrow, no blinking place | Alex: the hints are fine. Games with dragged handles are praised for touch and blamed for handles that move the wrong way; the arrow and the tolerant direction answer that |
| The case is opened and unfolded by the player piece by piece | six more motions before the mending begins; it unfolds by one press, like the micro-bench (ADR 0091) |
| The case in the boot or in a box on the side | a box on the side hung in the air (Alex); in the boot it is not seen and not reached from the seat |
| The free mouse always on at a machine | the usual look is quicker for one motion, and Alex asked for a toggle; the choice is kept from machine to machine |
| The jack as one more held motion of the wheel | it would again come from nowhere, and Alex asked for his own hands |
| The laptop names the cause at once | then the probes and the eyes mean nothing, and the program is an autopilot |

## Consequences

- A new machine is a place in `mvp-nodes.json`, a code with its sign and shares in
  `mvp-diag.json`, and a file under `nodes/` with its motions, the place of the line of print and
  the eyes. The tester that hung beside a unit is gone.
- A vehicle carries six or seven machines and its wheels, so what is drawn depends on how near
  one is: one body for the whole vehicle from afar, a body for each machine within nine metres,
  moving pieces only for the three nearest and for those that are ill or open. Of a shut body only
  the triangles are kept that are seen from outside (`diag/skin.mjs`): a fifth of them. The frame
  at the garage and on the road is as long as before.
- A machine that is well and shut has the key E only when nobody else wants it: a door, a man, a
  thing or a crate before it goes first. Without this rule one could not get into the armoured
  car beside its battery; the convoy's robot found it.
- The drawings of the machines and of the case are the first ones, plain boxes in their
  true sizes. What the models have to keep is in
  [the list of parts](../tasks/2026-12-24-cooler-and-kit-parts.md).
- An empty dock is possible: a case that was left on the road stays there, and the
  dashboard says that the case is not in the cab.
- Every vehicle has the dock of the case in its cab. The holder for a long weapon and the ring
  for a bottle are only in the rover.
- The big station of a workshop, the pack that opens as one stands, the screens of the
  second and the navigator are later pieces.
- Not solved: a unit that was pulled as good and is still good cannot be tried in
  another vehicle; the case has three nests, so it serves one kind of machine at a time. The spares for the
  whole vehicle are the player's choice (Alex, 2026-12-24): a compartment of their own in the bed, which
  takes the place of the cargo crate, or a mechanic on call, who costs money and time and may not reach
  a remote place. The numbers are in the brief `2026-12-24-field-diagnostics.md`; neither is built yet.
