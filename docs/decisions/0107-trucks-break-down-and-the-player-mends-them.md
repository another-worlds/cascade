# 0107. The trucks of the network break down by events, and whoever mends one is paid (Грузовики сети ломаются от событий, и платят тому, кто починил)

Date: 2026-12-25. Status: built by Claude, the second piece of
[the brief](../tasks/2026-12-24-repair-in-the-world.md). Alex: «С грузовиков», to the question where
the jobs of a repairman come from (real trucks that carry real goods break; not mended, the load is late and
the receiver's price goes up). How often, what it pays, how long one waits, the words and the place
of the board are the agent's; he has not played it yet. The bench of simple modules is the next piece.

The core: `crates/cascade-core/src/mvp/region/calls.rs`, `data/mvp-calls.json`. The page:
`apps/mvp/src/region/calls.mjs`, `region/walker.mjs`, `region/net/board.mjs`, `wrist/state.mjs`. The robot:
`apps/mvp/tools/route-calls.mjs`; the demo scene `calls`.

## Context

The network (ADR 0060) has trucks with loads and prices that follow the stores. Since ADR 0106 a repairman
drives out and the shelf is counted by pieces. The player could mend only his own vehicles and one order.

The practices: [ПВ-068](../research/2026-12-25-a-call-for-repair.md), with what was found on jobs of repair.

## Decision

1. **A break has a cause, never a clock** (ADR 0049). While a loaded truck rolls, each 50 m is one throw of seeded
   dice: 0.018 breaks per kilometre of a main road for a full truck, more on side roads and where it is dangerous, a third for an
   empty one, and up to twice as much for a machine that has been through much (point 10). Where the player is counts for nothing. What a raid leaves broken counts too, but the wheel, which the driver still changes himself.
2. **Nothing is made up for the job.** The truck stands where it broke with its load on it; the network does the
   rest: the receiver's store runs down and the price rises. In the test the same five crates of food are worth
   58 credits a piece in «Купол» when the truck was mended, and 64 when it was not.
3. **One job, wherever it is taken:** on the boards of the garage, of the works and of the hub, on the wristband,
   or with the driver himself. Who mends without a job is paid too, less. A tape is worth a third. Who has shot
   at the truck gets nothing. The money is the network's (`n:hub`), the trust is that of «Перевал».
4. **The world does not wait for the player.** After 7 minutes the garage sends its own man (ADR 0106) for the
   network's money and off the same shelf. After 18, if he cannot come, the driver winds a tape round it, limps at 7 m/s
   to the next dock and is mended there.
5. **The driver is a person at the roadside.** He gets out, looks at who comes, says what happened and never the
   dead unit. Hurt, he is hurt as everybody is (ADR 0095): the truck stands until nobody looks.
6. **From every place there is a word and a task.** Without a case, with the wrong spares, far away, case in the hand,
   case at the other side, case in place: each has a task on the wristband and a line of his. That is the lesson of
   the quest of the same morning ([ADR 0103](0103-a-person-teaches-by-questions.md), points 10 and 11).
7. **The shelf is used by hand.** With a case in the hand or beside, E lays the spare one looks at into its nest,
   E held all three of that machine; what lay there goes onto the shelf and counts for its price.
8. **The drivers carry no diagnostic case.** Whoever had one would not call for help.
9. **No empty waiting** (added in the evening of 25 December, after his play: «работа шла очень медленно… Починка и ожидание»).
   The work of the hands stays as it is, what lay between is cut:
   - ~~near the player a truck breaks 22 times oftener~~ taken back on 26 December, point 10;
   - «С машиной» on the garage's board: its mechanic gives the rover and lays the right spares into the case, for their price, in
     six seconds instead of 35 of running about (one can still do it oneself);
   - the case is taken through the open door, without sitting down;
   - the test of a machine takes 1.5 s, a tape 8 s, the driver walks back at 2.6 m/s; the repairman on call drives at 21 m/s and makes
     a motion in 1.1 s: he was there in 91 seconds, now in 75.
   The same scene from the board to the truck that drives away: 177 seconds before, 148 now, 101 of them at the wheel.
10. **The trouble does not look for the player** (26 December). Alex, 25 December, 22:35: «Да, частые поломки рядом с игроком
   убираем, конечно»; 26 December, 00:55, on raids: «Да, на все».
   - A break comes from the road (side roads, danger), the load (half a load, less harm) and the past of the truck: every knock and
     every raid it has been through makes the next break a third likelier, up to three of them; each dock takes a fifth of that off, and no
     truck begins the day new. Six may stand at once instead of three: with three the length of the list decided how many broke, not the causes.
   - A raid comes from hunger and prey. The band rests 8 to 10 minutes, longer when it is fed; then it looks at the roads every five seconds
     and takes the load it wants most, on the lonelier road. Not where a patrol is within 1.1 km, not before the eyes of somebody who stands
     there, not a truck that is broken already. Only trucks of the network: a truck made for the raid is gone. Three more places («Синяя
     балка» on the ice road, «Соляной уступ» on the rim, «Серый увал» on the prison road), laid out of the measured ones by `examples/mvp_ambushes.rs`.
     The main roads have none: they are steep there and patrols drive on them. The rim has had no raid yet, hardly a loaded truck drives there.
   - Raids and patrols go on when nobody is in the district any more; until somebody has been there for the first time the trucks are timers.
   - The boards show the whole district: the road, what the truck carries and for whom, how long it waits, how far it is from this very board; and
     those to whom the garage's man drives already.
   - Measured over 26 hours in four worlds, one of them with nobody in it: 331–341 breaks on ten or eleven roads (before: 183–230, a third of
     them on the main road by the garage), 52–57 raids at five places (before: 95 at three), a job on the boards for 96–98 % of the time, three at once, at worst
     ten minutes without one; in the first two hours 84–98 %. The nearest job is 2.1 km from the garage in the middle, 4.7 km nine times in ten.
     With nobody there it is the same as with a person at home. A step of the core takes what it took, 0.19 ms.
   - The price: the furnaces, presses and greenhouses worked about a tenth less than before, for three trucks stood on the roads at any time.
     So the same night the number went from 0.03 breaks per kilometre to 0.018, as the model of the world advised: 237–258 breaks in 26 hours, the
     furnaces work 38–40 and 49–63 % of the time (31–34 and 46–56 with 0.03), a job is on the boards for 88–92 % of the time, two at once, at worst
     twenty minutes without one; in the first three hours of eight worlds 70–88 %, and once half an hour without one.
   - Found on the way: in one day out of three the trucks tied themselves into a knot at a gate and half the network stood for good. ADR 0110 has the rule.

## What was weighed

| Option | Why not |
| --- | --- |
| Breakdowns by a timetable | simpler, but nobody in the world notices them; Alex chose the trucks |
| A truck made for the job | its load would be nobody's, and the price would not move |
| Only the player can mend | the network would come to a halt without him |
| The driver mends at once | then there is no job |

## Consequences

- About thirteen breaks an hour over the whole district. Every one of them ends without the player.
- One of the garage's men serves both the player and the network: when he is out for a truck, the player waits.
- Found on the way: a truck that was stopped went on when the network laid it a new line, and the garage's man chased it
  round the district. A broken truck is held on every step now, and the test looks at it.
- Not done: no tow; the driver has no voice but the text; he does not get back into the cab by the door, he is gone when he is beside it.
