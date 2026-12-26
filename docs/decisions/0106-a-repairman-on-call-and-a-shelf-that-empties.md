# 0106. A repairman comes by the road, and the shelf of the workshop empties (Ремонтник приезжает по дороге, а полка мастерской пустеет)

Date: 2026-12-25. Status: built by Claude, the first piece of
[the brief](../tasks/2026-12-24-repair-in-the-world.md). Alex: «Запускай ремонтника» to the
proposal that he drives by the road, tells the price before, does not come far from a road or under
fire, and has no spare when no material came. The numbers, the words, the page of the wristband and
the look of the shelf are the agent's; he has not played it yet. Missions for the player and the
bench of simple modules are the next pieces.

The core: `crates/cascade-core/src/mvp/region/aid.rs`, `aid/shelf.rs`, `aid/walk.rs`,
`aid/drill.rs`, `data/mvp-aid.json`. The page: `apps/mvp/src/region/aid.mjs`,
`wrist/apps/ships.mjs`. The robot: `apps/mvp/tools/route-aid.mjs`; the demo scene `aid`.

## Context

Alex, 24 December: «Хотим мы, чтобы к нам условно приезжал механик со всеми запчастями по вызову, либо мы
хотим у себя хранить, либо это должно быть типа на выбор»; «Добавим потребление материалов ремонтным
цехом». Until now a spare at a workshop cost money and came from nowhere.

The practices: [ПВ-068](../research/2026-12-25-a-call-for-repair.md).

## Decision

1. **He is a man with a vehicle, not a service.** His rover stands before the garage «Колесо» from the
   first second with him in it. On a call it drives by the roads with the manners of every other
   vehicle, stops some metres before the broken one, he gets out and walks round what stands there
   (WORLD-2, BODY-2). Nothing is quicker because somebody waits.
2. **He mends by the same record and the same motions as a player:** the eyes, two probes, the motions of
   the machine, the unit, the test (ADR 0097), one motion in 1.7 s. Who stands by sees how it is done.
3. **The price is told in its parts before one agrees** (call-out, road, work, the dearest spare it could
   be) and is never more than told. The money waits in the till `aid` and what is over goes back on the spot.
   Cancelled, driven away from, or shot at: only the call-out is kept. Mended before he came: call-out and road.
4. **He refuses at once and says why:** farther than 300 m from a road; shots near by in the last 75 s;
   within 900 m of the raiders' places; no trust of the settlement (ADR 0063, only who was wronged refuses);
   a spare is missing; not enough money; he is on a call. If shots fall while he drives he turns back.
5. **The shelf is counted by pieces.** Twenty-one cells, one for every unit of every machine, two spares in
   each on the first morning, three at most. A sold spare leaves a hole, a good one that is exchanged
   comes back. A crate (0.2 units of `parts` of the settlement's store, six spares) fills the holes, while more
   than one unit is left there for the settlement. No crate, no spare: that is where a run with parts begins to
   matter. The plant «Север» sells out of its own store.
6. **A whole new machine is put together of its three spares,** so it is not to be had either when one is missing.
7. **He is as mortal as everybody** (ADR 0095). Hurting him is a crime against the settlement; the money goes back, and
   another man comes only after some minutes, when nobody looks.
8. **It is called from the wristband,** «Транспорт», the broken vehicle, «Ремонтник»; the first page shows how long still.
   The garage writes once to who breaks down for the first time far from a workshop.

## What was weighed

| Option | Why not |
| --- | --- |
| He appears beside the vehicle after a time | WORLD-2; and the way is what makes a remote place remote |
| One price for everything | it is not clear for what; and a surprise at the end is what people dislike most in such services |
| He comes everywhere, dearer | then the raiders' land and the deep field are no different from the road |
| Without a spare he tapes the machine to 40 % | one more branch nobody asked for; the player has the tape himself |
| The shelf as a number of «parts» | one does not see which spare is missing, and cannot bring it |

## Consequences

- One more vehicle, man and case in the district.
- He serves one call at a time and has to go home for spares.
- Not done: he has no voice but the text; one walks through him; the vehicle wears no sign of the garage (a
  model for the art session); he does not mend the convoy's wheel, which belongs to its story.
