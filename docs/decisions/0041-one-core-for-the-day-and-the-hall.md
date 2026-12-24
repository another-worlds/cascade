# 0041. One core for the day and Hangar Т-3 (Одно ядро дня и ангара)

Status: accepted, 2026-12-16. Author: Claude. Product basis: the review of the
«Стриж» loop, https://claude.ai/artifact/7n9HxF3YQ2yApAv54Ve2NP, item 1 («Одно
ядро и одно тело: ядро зала (ADR 0027) внутрь ядра дня (ADR 0030): один
кошелёк, одна масса, один журнал, один ходок тела. Браслет и подсказки зала идут
на те же устройства, что и в дне»), passed on by the vision session for Alex.

**History** since 2026-12-22: Alex is tearing down the scene this describes. It explains the code while the code is here; do not build from it ([index](README.md)).

## Context

Hangar Т-3 stands in the world of «Первый день» (ADR 0033), but it kept its own
core (ADR 0027): its own journal, its own clock and its own mass, and its own
wrist device. Money and mass were counted twice, and the hall's acts were not
in the day's journal, so the day could not be replayed as one.

## Decision

1. **The day holds the hall.** `Day` gets a field `hall` (the hall's state as
   it was) and an act `Hall { op }`. A hall act is a day command: its eyes pass
   the day's WORLD-2 check, then go into the hall's frame (the world minus the
   hall's anchor, `[-80, -90, -40]`, no rotation) and through the hall's own
   checks (reach, order, tools). One atomic apply, one journal, one replay. The
   hall's clock is the day's: `Day::advance` moves it, so capacitor banks bleed
   as the day goes.
2. **Mass is one sum.** `Day::mass_total` counts the things of the day and the
   parts of the hall; the property test mixes hall acts with the rest and keeps
   money and mass.
3. **The hall's scene keeps its interface.** As a guest it gets a port onto the
   day's core (`DayLink.hallPort`) in place of its own `ServiceHall`: the same
   `view`, `act`, `check` and `layout`, answered by the day. Alone
   (`hangar.html`) it still runs on its own core.
4. **One set of devices.** In the hall the day's visor and wrist are worn: Tab
   raises the day's wrist (its digits switch apps; with the wrist down they
   draw tools from the belt), the «Груз» app shows the hands and the belt, and
   what the hall says goes to the visor. The hall's own wrist is not shown.
5. **Only the player acts in the hall** for now; the mechanic comes with the
   three ways of repair.

The body is one place, `P`, as before (ADR 0033). Not done here: inside the
hall the hall's code still walks it, because the floors of the hall (the ramp
and the deck of «Стриж») and pushing the cart are built into that walker;
moving them into the day's walker is its own task.

## Evidence

Core test `the_hall_of_strizh_is_part_of_the_day`: a hall act from afar is
refused by the hall's reach and changes nothing; at the breaker of «Стриж» it
switches the bus off; the hall keeps the day's clock; money and mass keep; the
mechanic may not act in the hall; the day replays with the hall in it. In
headless Chromium, at the step `hangar-t3`: the tester taken from the board
through the hall's scene is in the day's journal as a `hall` act with the eyes
in the world's frame, the hall's state is the day's, money and mass do not
move; the breaker from afar is refused and the journal does not grow; Tab
raises the day's wrist and the hall's own is hidden.
