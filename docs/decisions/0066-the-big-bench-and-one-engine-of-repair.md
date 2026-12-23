# 0066. The big bench and one engine of repair: a thing is its parts, a fault is a pair of readings (Большой верстак и одна починка: вещь состоит из узлов, поломку называют два прибора)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

The core is `crates/cascade-core/src/mvp/region/forge.rs` with `forge/repair.rs`,
the parts, modules, machines and jobs are in `data/mvp-forge.json`, the page is
`apps/mvp/src/region/forge/`.

## Context

Alex asked for a bench for modules and weapons, a deep repair, and for everything
to be physical. The small bench made a thing by a bar on a screen, and a repair
was a second bar. The rules for metal, mass and money were there already
(ADR 0003), and so was the rule that nothing wears by time (ADR 0049).

## Decision

1. **A weapon is its parts, and its numbers come from them.** A carbine is a body,
   a coil, a barrel, a cell, a sight and a muzzle. Each part sets, adds or
   multiplies numbers in the data. The core and the screen's preview count by the
   same formula from the same file. A shot, the pack and a vehicle ask the core for
   the numbers, so a screen cannot promise what a thing does not do.
2. **Quality is a formula without luck.** A number that depends on the metal is
   multiplied by 1 + A × (q − 500) / 500, where A is 0.10 to 0.20 and 500 is a
   shop's metal. Even hands add up to 80. No gram is lost: the metal goes into the
   part, the chips go back to the works.
3. **The machine cuts in view, the hands do the rest.** A part follows the dot,
   turns with the wheel, sits within 4 cm and 20°, and is held by a fastener that is
   let go in the green. The bench's arm does the same for a fee, with plain quality.
4. **A module works only while it is fitted**, on the suit, a vehicle or the ship. A
   crystal on its board makes it stronger and takes something away, so there is no
   best module.
5. **One engine mends every machine.** A machine has two readings and three
   possible causes, and every pair of readings is different. The order is always
   look, measure, switch off, open, find, replace, close, test. A cover does not
   open under power. The cause comes from the seed of the world, the machine and the
   count of its faults, and what the player does cannot change it.
6. **A quick way exists and is worse.** A patch in the field takes 20 s and brings
   a part to 40 %. A whole new unit costs its price. The deep way costs a spare and
   brings back all of it.
7. **A customer's weapon is mended by the same idea.** It lies in the cradle, the
   volts of its cell and the current of its coil name the dead unit, and the coil
   does not come off under current. The player's own weapon does not jam by itself:
   by ADR 0049 that needs a cause, and there is none yet.

## Consequences

- A new part, module, machine or job is a record in the data and, at most, a shape
  on the page.
- Who measures never guesses. There is no puzzle for its own sake, the skill is in
  the order and in the hands.
- The ship's power block is still mended the old way, at the station's bench
  (`src/work/`). Its two readings are in the data of this engine and have no box on
  the page.
- What the bench makes cannot be sold yet, only handed in for a job.

## How it was checked

- Tests in `region/forge/tests.rs`: mass and money stay whole from two ingots to
  the target, the quality is the formula, every module changes what it says, the
  three causes of every machine have different readings, a wounded truck and a
  customer's carbine are mended by their readings.
- `apps/mvp/tools/route-forge.mjs` does it with the keys and the mouse: the bench,
  the lane, the stand, the pistol, a module, the weapon's repair, a truck, a
  customer's rover, the ship's hatch. It fails when an act was out of reach
  (BODY-2), when the sum of money is not 0, or when a line on the screen is cut.
