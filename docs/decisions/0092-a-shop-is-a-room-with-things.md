# 0092. A shop is a room with real things on its shelves, and the shelves are the port's store (Лавка — это комната с настоящими вещами, а полки — склад порта)

Date: 2026-12-24. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gp3-shops`), Alex has not read it and has not seen the shops.

The core is `crates/cascade-core/src/mvp/region/shops.rs`, the data of both sides
`crates/cascade-core/data/mvp-shops.json`, the page `apps/mvp/src/region/shops.mjs`
with the folder `shops/`.

## Context

Alex: «в городе нету магазинов оружия, модулей, еды», «Для старой станции и старого
города вообще не был разработан геймплей сейчас». The plan of the minimum says of the
main station: «оружие, модули, еда. Все игроки сходятся именно там». Two armouries with
racks existed on the moon (ADR 0082). In the city and on the station there was a
terminal with a list, and behind five counters stood cooks who sold nothing.

How Star Citizen does it (read on 2026-12-24):

- One walks up to a thing on display and gets its card: buy, try on, inspect. The
  shop's terminal has a list that may hold what is not on the shelves. A bought thing
  goes to the person or into the local store of that landing place, and is fetched there
  ([guide](https://theimpound.com/blogs/guides/how-to-buy-and-equip-personal-gear-in-star-citizen)).
  The company's own help says the same of the card
  ([support](https://support.robertsspaceindustries.com/hc/en-us/articles/360006780033),
  seen in a search extract only).
- Shops are of a kind: one sells weapons and ship parts, and its mechanics fit what was
  bought ([wiki](https://starcitizen.tools/CenterMass)).
- Shops buy loot since 3.17
  ([notes](https://robertsspaceindustries.com/comm-link/transmission/18553-Alpha-317-Has-Launched),
  extract only). Food is sold at stands and bars and is eaten out of the hand
  ([guide](https://starcitizenhelp.com/game-guides/food-drink-survival), extract only).

## Decision

1. **The thing on the shelf is the thing that one gets.** E takes it into the hand; there
   it is turned, aimed and weighed like any other; the till takes the money, E at its
   place puts it back. No card floats beside it: the name and the price stand on a plate
   by the thing, what a module changes stands on a screen over it (BODY-2, BODY-3).
   There is no list of what is not there.
2. **The shelf is the port's store.** A shop buys what it shows: the grams of a thing
   leave the port's store of ADR 0086 (`parts`, `modules`, `cells`, `meds`, `food`), the
   port and the makers are paid out of the shop's own account `s:<shop>`. An empty store is an
   empty shelf with the words «ждём груз» until a boat brings more. The price follows the
   store between 0.7 and 1.6 of the even one, and the till says so.
3. **A counter that exists gets its trade, a shop that is missing gets a room.** The
   noodle stall in the city's court, the canteen «Орбита», «Ким и дочери», «Второй
   пилот» and the shop of old things have their rooms and their people; they got a tray
   and a till. Four rooms are new: «Калибр» (weapons) in the hall «Колодец» and
   «Резьба» (modules) in Terminal 1, «Затвор» and «Форсаж» in the station's works.
4. **One file for the walls and the shelves.** `mvp-shops.json` holds the solids, the
   shelves and the goods. The core lays the solids over the places, so a wall stops a
   body and a shot; the page draws each piece inside its own box. The models of the city
   and of the station are not touched. Tests prove that a body walks into every shop
   and reaches every place, and that nothing stands on the ways, before the terminals or
   the machines.
5. **Out of the door unpaid is a theft**, as on the moon: on the way out the visor says
   what is owed while one can still stop, also at a run; one step on the port writes it
   down. What is not paid for cannot be eaten, injected or fitted.
6. **The law of the port decides what is sold.** No grenades in the city, smoke only on
   the station. Clothes are not sold: they do nothing yet.
7. **A shop buys.** A weapon, a tool or a module of one's own goes for 0.6 of its worth,
   the next one like it for less; it stands on a free hook afterwards, or its grams go
   into the port's store. Stolen things are not taken.
8. **A module for the suit is put on at the till.** One for a car or a ship goes to its
   side or its hatch by hand, as before (ADR 0066).
9. **The seller is a person of the place.** They say a word when one comes up, but never
   over the name of the thing that the eyes are on. They can be hurt (ADR 0095). With
   nobody behind the counter the till is locked, the shelves are not, and what is carried
   out is a theft.
10. **The light of a shop is written into its shapes.** The renderer has six point lights
   for the nearest lamps. So the lamps of a room are laid into the glow of its surfaces
   once, and only two real ones light the hands and the goods; a lamp of the hall that
   hangs over a shop ends at its roof. A shop is lit at any distance and costs two or three
   draws and the things on its shelves; those are drawn from 46 m.

Rejected places: the bay of the station's gallery (its floor is glass), the lobby (the
way of every bot runs through it), the sorting hall (carts), the platform of the halt.
Rejected: one large hall of shops; it would need a new place of the model.

## Consequences

- A new shop is an entry of the data: a kind, a till, shelves, goods. A new kind of
  shelf is a function in `shops/shelves.mjs`.
- A bought crate or a bench goes home in both hands. When the personal stores are in the
  build, «отправить на свой склад» is one more button of the till.
- `things` of the file adds three kinds of food (`noodles`, `bun`, `takecup`) to the
  district's things.
- Both weapon shops sell the micro-bench of [ADR 0091](0091-a-long-weapon-is-its-joints-and-its-units.md).
  A weapon that was folded in the hand hangs unfolded again, and a till does not take one
  without its units.
- The numbers, the goods and the names are the agent's own; Alex has not looked at them.

## How it was checked

- Twelve tests in `region/shops/tests.rs`: every place is reached, taken and put back; the
  rooms can be walked; the ways stay free; grams and credits add up to the same; a price
  rises on a low store; an empty store is an empty shelf; a theft is recorded; a sold
  weapon hangs on a free hook; a module is fitted; without a seller the till is locked.
- `apps/mvp/tools/route-shops.mjs` does it with the keys and the gaze: out of the flat to
  the three shops of the city, the same on the station, the ring's night quarter, a
  theft and a sale.
- Two rounds of Full HD pictures of every shop. What was corrected after the second one is
  not seen in a picture yet: the step of the trays, the plates under the hung weapons, the
  hall's lamp over «Калибр», its sign to the west and the board for who comes from the pads.
