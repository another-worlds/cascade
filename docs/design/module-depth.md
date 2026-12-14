# Depth of a module: three layers in booth Б-12 (Слои глубины модуля)

Status: **frozen draft**, 2026-12-14; a minimal scheme for the greybox, the
full system is left to game designers; every number is a placeholder. Frozen
until a task builds the three layers in booth Б-12; do not extend it before. Full Russian
text: the Claude page «Cascade: демонстрация слоёв глубины»,
https://claude.ai/artifact/7EeUh1qVWGHCP4MGAgkLEA. Rules: DEPTH-1 to DEPTH-3
([../rules/depth.md](../rules/depth.md), draft). Lore:
[../lore/standard-modules.md](../lore/standard-modules.md).

Note, 2026-12-14: repair depth in booth Б-12 is now decided in
[docs/vision.md](../vision.md), decision 5: a routine repair swaps the replaceable unit
and checks readiness; opening the unit is optional, at the bench, one layer.
When this document is unfrozen, bring it in line with that decision.

The demo uses one power module in booth Б-12 of the scene «Первый день»
(`apps/greybox/day1.html`). Three layers of work, «Пользователь» (user),
«Техник» (technician) and «Инженер» (engineer), are open from the first
minute, but only the first is needed to take off.

## Three layers on one module

| Layer | Who plays it | What the player does | With what, in the world and on the body | What they get |
| --- | --- | --- | --- | --- |
| 0. Automation | everyone, always | nothing: the board shares power by default priorities | the ship's power board, the lamp on the module | the ship flies while all is well (DEPTH-2) |
| 1. User | almost every player, first hour | reads a fault from the module lamp and the board line; pulls and installs the module by hand; swaps the fuse; presses «Проверка» (check) on the board; reorders the priority of three lines | hands, the module slot, the power board, the check button, the priority switches | the ship flies again; with a weak module the player chooses which line goes without power |
| 2. Technician | anyone who wants, no conditions | puts the module on the workbench and opens it; finds the burnt part with one measurement; fits one part from the printer or from scrap | workbench, tester, part printer | the same module works again: cheaper than a new one, but slower |
| 3. Engineer | anyone who wants; in the greybox only shown | puts the module on the stand, removes the seal and changes one setting: the current limit | calibration stand, the seal on the module | more power at the cost of heat and wear; an unsealed module is not taken back |

The layers follow the maintenance levels of aviation and the military: swap
the whole unit on site, repair the unit by parts in a workshop, rework it at
the factory (Level of repair analysis, O/I/D). Each device shows one layer
(board, bench, stand), so no interface carries more than two levels, as
progressive disclosure advises.

The power priority matters because of the scrap module: it gives less power,
for example 70 %, so one of three lines (engines, cockpit systems, cargo
crane) goes without power. The player picks which with a switch on the board.

## How a layer opens without level locks

- Everything for the three layers stands in the booth from the first minute:
  bench, tester, printer, stand. Nothing is greyed out by level (DEPTH-3).
  The player pays for going deeper with time, money and risk.
- **Layer 1 is the default.** The scene's hints lead only through layer 1,
  and it is enough to fly to the station (DEPTH-1).
- **The world hints at layer 2.** A plate on the module says «ремонтопригоден
  на верстаке» (repairable on the bench). The mechanic, if called, repairs the
  module on the bench in front of the player. The scrap module invites the
  bench from the start.
- **The world hints at layer 3, with a price.** The module carries the maker's
  seal; the stand explains that an unsealed module is not taken back. A
  warning from the world instead of a ban.
- **Layers 2 and 3 pay off but are never required** to finish «Первый день».
- **Everything by body and devices.** Lamps, board lines, the tester screen
  and the stand's dial stand in the world (BODY-1, BODY-3). The world does not
  pause at the bench (WORLD-3).

## Minimal set for the greybox

Most of it is already in booth Б-12. Six things are new.

| What | Layer | In «Первый день» now | What to do |
| --- | --- | --- | --- |
| Lamp on the module and board lines | 0–1 | the board shows «нет цепи» | check the lamp on the module body; add it if missing |
| Slot, pull and install the module | 1 | exists | keep |
| Fuse in the board | 1 | exists | keep |
| «Проверка» button on the board | 1 | **new** | runs the three lines and lights green or red on each |
| Three priority switches | 1 | **new** | engines, cockpit systems, cargo crane; when power is short, the lowest priority line goes dark |
| Scrap module | 1 | exists | give about 70 % power so that priority matters |
| Opening on the workbench | 2 | exists: the module opens into inverter parts | keep |
| Tester and one replaceable part | 2 | **new** | one measurement finds one burnt part; the printer in the booth prints a new one |
| Mechanic repairs on the bench | 2 | the mechanic exists | let them work at the bench in view |
| Plate on the module | 2 | **new** | «ремонтопригоден на верстаке» and the maker's seal |
| Calibration stand | 3 | **new** | remove the seal, turn the current limit 80–120 %, the stand's dial shows power and temperature |
| Scene metrics | all | time metrics exist | record which layer the player used and how long it took |

## Success criteria

- [ ] A newcomer repairs the ship with layer 1 alone, by the scene's hints,
      without opening the bench or the stand.
- [ ] Layer 1 fits in the time the route gives the booth (ADR 0013).
- [ ] After the session a tester can say the module can be repaired on the
      bench and tuned on the stand, even without trying.
- [ ] Some testers try layer 2 by their own will.
- [ ] Each layer has its own outcome: take-off; a repair cheaper than a new
      module; more power at the cost of heat.
- [ ] No action is locked by player level; every reading is on a device in the
      world, not in a window over the screen.
- [ ] Scene metrics show which layer was used and how long it took.

## Left to game designers

Overclocking and tuning as a full system; building a module from components;
module classes and their compatibility between ships; the economy of parts,
wear and returns; character skills, if any (they may change speed and
accuracy, never open a layer); every number here (70 %, 80–120 %, prices,
times).

## Sources

- https://en.wikipedia.org/wiki/Level_of_repair_analysis
- [../research/2026-12-14-depth-in-layers.md](../research/2026-12-14-depth-in-layers.md)
