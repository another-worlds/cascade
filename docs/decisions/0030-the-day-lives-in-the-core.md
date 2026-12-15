# 0030. The world of the day lives in the core (Мир дня в ядре)

Status: accepted, 2026-12-15. Author: Claude. Stage А, step А4 of
[../plans/greybox-end.md](../plans/greybox-end.md). The brief left the
choice to Claude: «ядро владеет тем, что проверяют правила (деньги, вещи,
груз, позиция тела против скачков), страница рисует и шлёт намерения;
перенос по одной подсистеме».

## Context

«Первый день» keeps its world in `day1.html`: the wallet is a number in the
page, the modules are meshes that change place when the page says so, and
nothing outside the page could check that money or mass is kept. The Codex
chain tried to fix it with a second world beside the core (ADR 0028). The
core already has `World`, a tree of nodes whose stock (dry mass, water,
energy) is conserved through collapse and expand (ADR 0004). That tree
describes what a thing is made of; it does not move a whole thing from a
slot to the hands, and it has no money. Hangar T-3 (ADR 0027) moves parts
between places, but for one hall and with its own numbers.

## Decision

1. **One aggregate for the world of the day:** `cascade_core::day::Day`.
   It holds the things the player handles (kind, design, condition, mass in
   grams, one place each), the money (whole credits in accounts), the eyes
   of the body and whether it sits in the pilot's seat, the covers (hatch,
   panel door, locker door) and the frames that carry places.
2. **Money moves, it is never made.** Every credit is in an account (the
   player, the supplier, the scrapyard). A purchase or a payment is a
   transfer; the sum never changes. A source or sink of money, when one
   comes (wages, taxes), will be a named account at the world border, as
   `Flow` facts are for stock (ADR 0004).
3. **Things move, they are never made.** Every thing is in exactly one
   place: the hands, a spot (a slot, the panel, the locker, the port, the
   supplier's store, the scrapyard), the conveyor, or put down in a frame.
   A new module is one that waited at the supplier; a mechanic will take
   his from there too.
4. **Every command names the body that does it** (BODY-2): the eyes and the
   world time. The core checks reach (3.5 m from the eyes), that the eyes
   moved no faster than 60 m/s on foot or 1 500 m/s seated in the ship
   (WORLD-2), that a carrier frame (the booth floor, the ship) moved
   continuously, that the hands hold at most one thing of up to 40 kg, and
   that a spot accepts the thing and has room.
5. **Atomic and replayable.** A command is tried on a copy; a refusal
   changes neither the world nor the journal, and says why in words for the
   player, with the rule first (`BODY-2: …`, `WORLD-2: …`). The journal of
   accepted commands replays to the same day.
6. **Frames carry places.** Places are local to the still world, the booth
   floor or the ship; the page reports where a frame is. Frames move but do
   not turn: the ship turns only in flight, when nothing is handled.
7. **The page draws and sends intents** through `cascade_web::DayWorld`
   (`act`, `check`, `view`, `journal`, `limits`). The page is moved onto it
   one system at a time, starting with booth Б-12 (step А5).
8. **New page code goes into modules beside the page**, not into one more
   block of `day1.html`; the page is not split in one go. This replaces step
   А3 of the plan: splitting 3 200 lines first would cost more than it saves
   while one agent writes the code.

Hangar T-3 keeps its own `Hall` for now. When the hall joins the world of
the day, its parts become things of the day and its places become spots;
that is a step of its own.

## Booth Б-12 on the core (step А5, 2026-12-15)

The page now asks the core before every action in Б-12, and the wallet it
shows is the core's. Three ways to get the ship working go through it:

- **By hand:** order a module at the terminal (320 кр to the supplier), the
  conveyor brings it, give the burnt one back at the port (40 кр from the
  scrapyard), fit the new one, change the fuse with the spare from the locker.
- **The mechanic of Б-16** is a second body (`by: mechanic`) with his own
  eyes, checked for reach and jumps like the player's. Hired at the terminal
  for 450 кр, he pays the supplier 320 for the module and keeps 130 for his
  work, takes the module from the port, swaps it at the hatch, goes up the
  ramp and fits the spare fuse from the locker. Before, he made a module and
  a fuse from nothing.
- **The scrap of Б-15:** the workshop's permit (20 кр) or a broken lock
  (`hacked`, for the law later) opens the booth; the worn module there works.

Also: the bench is a spot of the booth floor, where a module is opened by
choice (decision 5); the floor no longer closes the hatch by itself on the
way down, because nobody is there to close it (BODY-2). The route bot plays
the day by hand and again with the mechanic hired, and checks that the core
ends the day with the money and mass it started with.

## The parts shop (step А6, 2026-12-15)

A counter in the corridor of the repair floor, by the lift, sells a crate of
spare parts ordered by station ST-400 (18 kg, 60 кр, to the shop's account).
A thing leaves the counter only by `Buy`, never by `Take`. The crate is
carried by hand up the ramp into the cargo bay, a spot of the ship, and flies
with it. The station's account (500 кр) will pay for the delivery at the
station (step А8).

## The station pays (step А8, 2026-12-15)

The cargo desk in the hub of ST-400 is a spot of the still world, 405 km up.
`Deliver` hands it the crate from the player's hands and moves 140 кр from
the station's account to the player's; the crate stays at the desk, and the
core refuses to take it back. The day closes: by hand the player ends with
400 кр (600 − 320 module + 40 scrap − 60 crate + 140 delivery), with the
mechanic with 230; every other credit is in an account, 1 600 in all.

## Evidence

`crates/cascade-core/tests/day.rs`: remote actions are refused and leave no
trace; a teleport of the eyes and a jump of a frame are refused (WORLD-2);
the whole repair by hand keeps every credit and gram and replays; slot
errors are specific and atomic; the pilot sits only in a working ship; an
order without money changes nothing. A property test plays random plans of
up to 40 actions at the places of Б-12 and requires, after every action,
the same money and mass, no negative account, at most one thing in the
hands, no spot over capacity, an unchanged world after a refusal, and a
replay equal to the day. Two deliberate bugs were run against it: a module
made from nothing at an order (+36 kg) and a payment that does not take
money (+320 кр); it caught both.

## Sources

- Martin Fowler, «Event Sourcing»: the state is the result of the journal
  of events, https://martinfowler.com/eaaDev/EventSourcing.html
- Double-entry bookkeeping: every transfer has two sides and the sum of all
  accounts is fixed. In games, EVE Online's Monthly Economic Reports count
  the ISK faucets and sinks by name, so money that appears or disappears is
  visible.
- Command pattern with validation before apply, as in server-authoritative
  games (Gabriel Gambetta, «Fast-Paced Multiplayer»: the server checks every
  input), https://www.gabrielgambetta.com/client-server-game-architecture.html
