# 0099. The pilot's own hangar is a store of ships, with a terminal (Личный ангар — это хранилище кораблей, у него есть терминал)

Date: 2026-12-24. Status: played by Alex the same day. The terminal, the orders and the
ships are in force; where the ship stands and where the store lies is
[ADR 0104](0104-the-room-rides-with-the-ship.md) now.

The core: `crates/cascade-core/src/mvp/hangars/own.rs` (the pilot's ships, the orders),
`vault.rs` (the store, its gates), `wait.rs` (how long until the ship is up), `data/mvp-hangars.json`, block `private`. The page:
`apps/mvp/src/hangars/own.mjs`, `terminal.mjs`. The model: `make_storey.py`, `own()`
and `vault()`. The tests: `tests/mvp_own_hangar.rs`, part `own` of
`tools/route-hangars.mjs`, `ship-terminal` and `storey-ways` of the demo set. What was
measured and what is still wrong: [the journal](../plans/gameplay/hangars.md).

## Context

Alex, 24 December, by voice: «Сделаем похожую схему на ASOP. […] У нас ангар будет таким
же хранилищем, только для кораблей в том числе. […] в терминале можем выбрать, какой
корабль, список кораблей, там фильтры, все дела. […] Либо складирование, либо наоборот
вывоз наверх. […] мы уезжаем именно из публичного ангара как раз в наш приватный ангар.
[…] Блок ангара, это вот как в Star Citizen, только у нас он реально где-то внутри
двигается и складируется.»

ASOP is the ship terminal of Star Citizen: a ship picked there appears in a hangar that
the game makes for its owner. Here nothing may appear (WORLD-2) and nothing is loaded
(WORLD-1), so the ship has to come from a real place. The store of things already works
that way (ADR 0089): a list on a screen, a hatch, a belt. ADR 0098 gave the lifts, the
pallets and the storey under А1 and А2; the pilot's ship went there to a common box.

## Decision

1. **The ship goes home.** The floor of А1 or А2 takes the ship and the pilot in its seat
   down, the pallet rolls through a gate into the pilot's own hangar and stops on its
   stand. Both lifts lead to the same stand. Nothing is loaded, nobody is moved by the
   game.
2. **Behind the own hangar lies the store of ships.** Five berths and a lane behind a
   second gate, seen through a long window. A ship that is put away rolls there on its
   pallet and stands in its berth, where one can look at it.
3. **One ship lives, the others stand.** The world counts the flight, the systems, the
   air and the weapons of one ship of the pilot. The others are kept whole: fuel, wear,
   plating, cargo, lockers, weapons. They change places at the moment when the new one
   rolls from its berth, and never while anybody is aboard. A test compares every item
   before and after.
4. **The terminal orders, the port does.** Three orders for each ship: «В ангар» (to the
   stand), «Наверх» (to a gate), «Убрать» (to the store). The core works out the moves, for
   one, that the ship on the stand has to leave it first, and says how long each will take.
   An order can be changed or taken back on the way; what rolls comes to its place.
5. **An order needs a hand at a screen** (BODY-2). There are three terminals: in the own
   hangar by the gate of the store, and in А1 and А2 left of the exit. They replace the
   call posts of ADR 0098. `T` in the cockpit works as before.
6. **The screen shows what one chooses by.** Cards with the ship's picture in its paint,
   where it is, its tank and its weakest plate; filters (all, in the port, ready, wants
   care, with cargo) and an order (nearest, fuel, name); the picked ship with its parts and
   its hold; a live plan of the storey with the pallets, the gates, the way of the order and
   the pilot. A button that cannot work says why.
7. **The port lets the pilot go first, and the time it says is true.** From the call until
   the ship is on the lift no other pallet starts for a lift, and no new ship is let in at its
   gate; one that is already in front or coming in to land keeps its turn. The time on the
   button and on the glass is the gate's own schedule walked ahead (`hangars/wait.rs`), and
   the port picks the gate by the same number. A test holds it to 20 s over forty moments
   of the port's day.
8. **What rolls stops for a person,** as in ADR 0098, now at the two gates and in the store
   too.

## Alex played it, 24 December

His words, in full: «Терминал удобен. Комната должна ехать с кораблем. Должен быть хаб
полусоциальный с возможностью выхода к другим людям. Текущая система полностью это делает. Но
также и полностью увезенный вглубь личный ангар, где достаточно пространства, к примеру, для
помещения объектов или транспорта внутрь другого транспорта. Такое личное простанство для работы
со своими вещами. Возможность установки верстаков, использования кранов, тележек, вызова по
грузовым лифтам техники и грузов, микро, мезо и макро инструментов. Общая база неплохая. Лифт не
указан на карте маркером правда. Платформы должны ездить комнатой с видимым источником
передвижения. Не стесняйся использовать тяжелые большие технические устройства для визуализации
этого. При перемещении из хаба в личный ангар можешь сделать широкое глубокое пространство
создающее впечателние огромного кольцевого ангара с большой глубиной(дно закрывает смог).»

What it settles: the terminal stays; А1 and А2 are the half-social hub; **the room travels with the
ship**, and so «The room stands, the ship moves» below is overruled; the own hangar goes deep and
becomes a large place to work with one's own things. The benches, cranes and carts are his examples
of that thought, not a list to tick off. The build is described in
[its brief](../tasks/2026-12-24-deep-hangar.md).

## Decided by the agent

- **The room stands, the ship moves.** Alex's words can also mean that the whole block of
  the hangar travels, room and all. The ship on its pallet, the lift and the store do move
  and are counted; the room with the table and the workbench stays where it is, because the
  stairs, the lift and the things on its shelves lead to it. Moving the room is a
  different build and waits for Alex's word.
- **Three ships of one hull.** «Кречет», «Сапсан» and «Беркут» are the same flyable ship in
  three paints and three states (a full tank, two thirds, worn after a trip). There is no
  second flyable hull yet. They are given, not bought.
- **One ship comes out of the store at a time.** A ship left on another pad stays there, is
  hard and visible, and wakes when its pilot comes within 60 m; the port puts the other one
  away first.
- **Nobody rides into the store.** With a person aboard the pallet does not start for it.
- **The own hangar is the former boxes Б3 and Б4,** joined round the stairs. The other boxes
  are numbered Б1…Б14, the berths С1…С5.
- **The stairs have a door to the lanes,** so nobody who walked out behind a pallet is shut
  out; the gate of the store stays open while a person is in the store.
- **The stair of the ship goes up by itself when the pallet starts empty, and down where the ship has
  come to its pilot.**

## What was weighed

| Option | Why not |
| --- | --- |
| The ship appears on the stand when picked, as in Star Citizen | WORLD-2, and Alex asked that it really moves |
| The whole room of the hangar travels | see above; possible later, it would take a shaft of 45 × 32 m and leave the stairs in the air |
| All ships live at once | flight, air and weapons are written for one ship of the pilot; standing ships need none of it |
| A stand of its own for each ship, no store | five stands of this size need the whole row of boxes, and nothing is put away |
| Ships that come in are sent round again for the pilot | not tried. The ride with a free gate takes 1:44, so it could spare up to two minutes, but others would hang in the sky for one pilot |
| The terminal on the bracelet | BODY-2: an order needs a hand at a place. The price is a walk to one of the three screens |
| A separate gate for each lift | two ways into one room cross the pallet's own path |

## Consequences

- A second flyable hull is a line in `own` with its own size, once the ship of the view can
  have another shape. The store takes hulls up to a pallet's size.
- Buying, renting and insuring a ship have a place to end up: a berth.
- The own hangar has a hatch of the store of things, a freight lift and a repair point of the
  city's network, so it is a home and not a passage.
- Cargo below is still step 2 of ADR 0098 and is not done here.
