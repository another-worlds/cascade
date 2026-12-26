# ПВ-049. How are the systems around the player built: law and prison, wristband and map, supply network, hands, bench and repair (Как устроены системы вокруг игрока: закон и тюрьма, браслет и карта, сеть снабжения, руки, верстак и ремонт)

Status: draft, 2026-12-23, not read by Alex. Every line of «What we take» is
«решено агентом, Лёша не смотрел» (decided by the agent, Alex has not seen it).
Full Russian texts: the four notes in
[notes/gameplay-layer/](notes/gameplay-layer/README.md). Template 2 of
2026-12-16 ([README](README.md), rules 1 to 8).

| Field | Value |
| --- | --- |
| ID | ПВ-049 (never changed, never reused) |
| Created | 2026-12-23 |
| Checked | 2026-12-23 |
| Next check | before a decision on any of these systems, not later than 2027-03-23 |
| Kept by | the gameplay build of 23 December 2026 (branch `claude/2026-12-23-gameplay`) |
| Domain | play (игра) |
| Also | interface (интерфейс), tech (техника) |
| Tags | law-and-politics, cargo-and-logistics, economy, interface-and-help, body-and-hands, repair-and-modules |
| Links | [The plan of the gameplay build](../plans/gameplay/README.md): the five stories these systems carry. [ПВ-039](2026-12-20-sc-professions.md): the same game seen by profession; this review adds law, interface and network. [ПВ-020](2026-12-16-cargo-loop.md): the cargo loop. [ПВ-022](2026-12-16-weapon-crafting.md) and [ПВ-028](2026-12-17-workbench-handling.md): the bench. [ПВ-026](2026-12-17-text-size-full-hd.md): the size of text. [ADR 0049](../decisions/0049-wear-is-the-history-of-events.md): things break from events, not from time. The decisions that rest on this review: [ADR 0060](../decisions/0060-the-supply-network.md) (the network), [ADR 0062](../decisions/0062-ground-vehicles.md) (the vehicles), [ADR 0063](../decisions/0063-law-prison-and-the-way-out.md) (law and prison). Of the same build: [ADR 0059](../decisions/0059-the-district-is-data.md) (the district is data), [ADR 0061](../decisions/0061-roads-are-part-of-the-ground.md) (roads as part of the ground), [ADR 0064](../decisions/0064-stories-are-data.md) (the stories), [ADR 0065](../decisions/0065-bots-play-the-page-in-node.md) (the bots). Of the afternoon: [ADR 0069](../decisions/0069-containers-with-character.md) (containers), [ADR 0080](../decisions/0080-the-ship-keeps-off-walls-and-one-lives-in-it.md) (the ship near walls), [ADR 0082](../decisions/0082-weapons-of-the-hands.md) (weapons), [ADR 0084](../decisions/0084-everyday-things-and-a-found-edge.md) (everyday things). BODY-2 (hands reach what they touch), BODY-3 (an interface is a device in the world), WORLD-1 to WORLD-4 (no loading screen, teleport, pause or separate world), EX-4 (a death ends in a bed) |

## Question

How are the systems around the player (law and prison, wristband and map,
supply network, hands, bench and repair) built in Star Citizen and in other
good games, and what do we take for the playable build?

Four studies read the web on 2026-12-23, one per topic. A mark like [L2] or
[N9] is a row of the table «Sources». «Search only» there means that the page
did not open and the fact comes from a search engine's extract. «Our count»
is a calculation of the study, not a fact from a game.

In the afternoon of the same day the build looked a second time, at four things
it had only begun: containers, weapons of the hands, the ship near walls and life
in it, everyday things. The rows of these are marked C, W, S and T. They have no
notes of their own; what each one gave to the design stands in its ADR.

## Conclusion in one line

For a district of five stories that is played in the browser, given that one
session lasts minutes and nobody will sit out hours, we take the shape of
Star Citizen's systems at short lengths and with the faults its players name
already mended, not its numbers (hours of sentence, thousands of crates, six
actions for a sip of water), so that every system can be played from start to
end in one evening, at the cost of fewer kinds of everything and no long tail.

## Summary

1. **Law: a witness is better than a network.** In Star Citizen the relay that
   covers a place writes the crime down, not a person [L6]. Records add up to a
   level from 1 to 5 [L1]. Since 3.18 the line is level 3: below it one pays a
   fine, from it on the guards shoot [L2]. The studio itself had to soften
   charges for accidents [L1], and one player wrote that a hack brought him new
   charges faster than it cleared the old ones [L13]. Red Dead Redemption 2 has
   the better first link: a witness one can see, catch up with and stop [L15].
2. **Prison: the place and the escape are loved, the waiting is not.** Klescher
   came in 3.9.0, on 29 April 2020 [L3]. One merit is one second [L4]. A guide
   to 4.3 gives about 2 hours at level 3 and 8.5 hours at level 4 [L10]. The
   escape has 23 steps [L5], the record stays after it, and clearing it takes a
   key for 999 aUEC and a post in orbit [L2] [L11]. Players praise the place and
   the escape as a riddle [L12]. They blame a clock that starts again after a
   death, a known fault of 4.10 [L8] [L9], and hours that are easier to sit out
   offline (search only) [L14]. The studio wrote in 2020 that the prison had
   too little to do [L7].
3. **Wristband and map: one press, one answer.** The mobiGlas and the map were
   built anew in 3.23.0 [I1] [I2]; F1 opens the one and F2 the other [I4]. In
   the tests of 5.0 one press of R tracks a target and leads to it [I5]. The
   complaints come from search extracts only: blurred text on a see-through
   panel, labels on top of each other, a map key that opens but does not close,
   no level between the system and the place, a route that answers «OBSTRUCTED»
   and gives no reason [I6] [I7] [I8] [I9]. X4 shows how old its data is [I11].
   A review of Dead Space puts it so: an interface in the world must work first,
   and only then be part of the world [I16]. Aviation has one rule for alarms:
   red asks for action at once, amber for attention now and action later [I17].
4. **Supply: a hub with neighbours, and a price that follows the stock.** Star
   Citizen 5.0 builds its land this way: «A cluster usually grows around a Hub
   location, with smaller outposts, farms, survey posts and work camps around
   it» [I3]. In X4 a full store sells cheap [N7]. Factorio limits the trains of
   a station, so that ten of them do not race for one small load [N9]. Our
   count for this district: with the rule «take the nearest job» the settlement
   is without water 21 % of the time, with «urgency against the time of the
   trip» never. An event of summer 2025 in Star Citizen asked for more than
   2,800 crates by hand, and its players asked for larger crates [N5].
5. **Roads and the fights on them.** Players of 5.0 call the ground cars too
   light, «like skating», and one gave up a drive of 4.5 km a kilometre before
   its end [N6]. Our count names the reason: at 1.62 m/s² a car needs 111 m to
   stop from 18 m/s, with an extra pull to the ground 36 m. S.T.A.L.K.E.R.
   keeps the squads near the player alive (about 150 m) and fights the far ones
   in turns [N15]. Our count: 11 to 16 % of players reach a fight of 90 seconds
   in time, 68 to 90 % reach one of 300 seconds.
6. **Hands, water and food.** Star Citizen has rebuilt its inventory three
   times since 3.15 (3.23, 3.24, 4.7) [H1] [I2] [H2] [H3], and a sip of water
   still takes six or seven actions [H4]. Players of Subnautica called its pace
   of food and water tedious [H6]. Fallout 76 dropped the penalties for hunger
   in November 2020 and kept the bonuses [H7].
7. **Bench and deep repair.** Crafting is live in Star Citizen since 4.7.0 (26
   March 2026): quality from 0 to 1000 with the shop at 500 [H8] [H9], and a
   ship gun takes up to 151 minutes [H10]. Before the release of 4.5.0 (17
   December 2025) the studio softened its engineering within three weeks:
   repairs three times faster, wear of fuses and guns gone [H14]. A repair
   there is 25 to 35 seconds of waiting [H15]. Better games ask a question: in
   Car Mechanic Simulator each instrument sees only its own thing [H17], and
   Assemble with Care became pleasant with fewer parts and no spare ones [H13].
8. **Containers: every kind fears another thing, and the pay shows the damage.**
   In Sea of Thieves each kind of crate has an enemy of its own, and a damaged one
   still pays, in four steps [C3]. Euro Truck Simulator 2 takes 4 % of the pay for
   one per cent of damage, so careful driving costs nothing and careless driving
   costs much [C4]. A developer of BeamNG adds the threshold: small blows do not
   count (search only) [C5]. Star Citizen keeps one corner size for all its boxes
   and tells them apart by what is inside [C1]; its quantainium warns before it
   goes off (search only) [C2].
9. **Weapons: a class is what the hands do, not only its numbers.** The makers of
   VALORANT gave each weapon its own rhythm of drawing and reloading and let a
   silencer trade something for its quiet [W1]. In Star Citizen every piece on the
   barrel costs something too [W2]. What a dead man wore lies where he fell since
   3.15 (search only) [W3]; since 4.1 a thing that was picked up works until its
   owner reports it (search only) [W4].
10. **The ship near walls: brake only the motion toward the wall.** Two autopilots
    of real drones limit the speed so that the machine stops at a set distance, and
    split the pilot's wish into a part along the wall and a part toward it [S2]
    [S3]. Star Citizen damps the acceleration near surfaces, on by default [S1]; a
    digest of its 4.3.1 says that the help once kept ships from taking off (search
    only) [S6]. The players of Ostranauts hated an alarm that goes on after the
    docking is done [S5].
11. **Everyday things: a sound of their own, and nobody waits.** Half-Life: Alyx
    gives nearly every object its own sound [T1], and its makers chose to have no
    fights by simulated physics [T2]. Red Dead Redemption 2 shows every movement,
    and its players look for ways to make looting faster (search only) [T3]. We
    found no game page about leaning on a rail or a counter: that part is ours.

## What we take

The code is on the branch of the gameplay build, not in `main`: `region/` below
is `crates/cascade-core/src/mvp/region/`, `data/` is `crates/cascade-core/data/`,
`src/` is `apps/mvp/src/`. The numbers are read from these files on 2026-12-23.

| What | Why: which rule or player experience it serves | From | Where in Cascade, with its real numbers | Status |
| --- | --- | --- | --- | --- |
| **The chain deed, witness, report, record.** A crime counts only when somebody sees it and the report gets through. The countdown is on the visor and can be stopped: money, a threat, or out of sight | The player knows why they are wanted and can do something about it with their own body (BODY-2) | [L15], [L20], the link from [L6] | `region/law.rs`, `data/mvp-law.json`: eyes reach 35 m in light and 12 m in the dark within 120°, a deed is noticed after 0.5 s; a passer-by or a driver reports in 12 s, a camera in 4 s, a guard in 2 s; the relay covers 4.2 km, the garrison and the prison have 1.2 km of their own; hush money is 150 % of the fine | решено агентом, Лёша не смотрел |
| **Three wanted levels, one clear answer each:** pay, arrest, fire at sight | Five levels without a public table leave people guessing | [L1], [L2], [L17] | `data/mvp-law.json`: 13 crimes, eleven with a fine from 25 to 150 credits, murder and escape cannot be paid (a wound stands in the data, the code does not give it yet); a fine is due in 15 minutes, then it doubles once and the patrol comes; three small records make level 2 | решено агентом, Лёша не смотрел |
| **Giving up is always possible and pays** | A chase ends by a choice, not only by a loss | [L2] | hold H on foot, R in a car: a quarter off the sentence; the order to stop gives 15, 10 or 8 s by level | решено агентом, Лёша не смотрел |
| **An arrest is a way, not a jump:** the officer walks up, cuffs, leads to the car, and the car drives to the prison | WORLD-2; the studio of Star Citizen itself wanted to carry people to prison by ship in place of the fade and the jump | [L7] | `region/law/patrol.rs`: two armoured cars, 3 s for the cuffs, a ride of about 130 s by the real roads | решено агентом, Лёша не смотрел |
| **A short sentence that work shortens** | Prison costs time, but nobody waits: a merit is a second | [L4], [L5] | `region/prison.rs`, `data/mvp-prison.json`: 8 minutes at level 2, 15 at level 3, never more than 20; a piece of ore takes 60 s off at the near face and 150 s at the far one, mending the air machine 180 s once in 5 minutes; the kiosk sells for seconds (water 5, an air bottle 60) | решено агентом, Лёша не смотрел |
| **An escape that one person can finish** | It is what players praise, and what they cannot finish alone | [L5], [L12], [L19] | `region/prison.rs`, `prison/guards.rs`, `prison/chase.rs`: a grate on three screws while the pump is loud (20 s of every 50), an old lock, a tunnel on 300 s of air, six guards on known rounds, a rover, a chase. The register that clears a record stands 1.9 km away: a chip for 150 credits and 9 s of a steady hand. Who is caught gets 3 minutes more | решено агентом, Лёша не смотрел |
| **A good name apart from the record** | The record says that you are looked for, the name says how you are treated; a hack clears the first and not the second | [L7], [L16] | `region/law.rs`, `data/mvp-law.json`: seven ranks from −1000 to 1000 and six organisations; prices from +25 % to −15 % by rank in the shops and the garage, on the market a good name takes off the trader's own 5 % at most; at −300 and below no trade, no haul and no car; who serves the sentence gets half of the lost name back; an escape costs 50 with the garrison and brings 138 with «Ржавые» | решено агентом, Лёша не смотрел |
| **One press, one answer** | A question on the road takes a second | [I5], complaints [I6] to [I9] | `src/wrist/`: Tab opens and closes the wristband, M the map, 1 to 8 the pages, R leads to what the page is about, the right button goes back; the world goes on behind it (WORLD-3) | решено агентом, Лёша не смотрел |
| **Text that can be read on a dark glass** | The first complaint about the example | [I20], [I21], ПВ-026 | `src/wrist/style.mjs`: the panel is about 1290 × 806 px of a 1920 × 1080 frame, the smallest text 22 px, contrast at least 4.5 to 1; `apps/mvp/tools/wrist-check.mjs` measures every text of every page | решено агентом, Лёша не смотрел |
| **One map from the system to the room, one layer at a time** | The missing middle level is the main complaint about the map of 5.0 | [I8], [I11], [I12], [I13] | `src/wrist/apps/map.mjs`: three scales (system, district, place), zoom to the cursor, a view that leans and shows the slopes, four named layers (traffic, stocks, danger, work); the route goes by the roads and shows its danger | решено агентом, Лёша не смотрел |
| **A dark cockpit:** quiet while all is well, one alarm at a time | Pilots are trained by it, and it reads at once | [I17], [I18] | `src/cockpit/alerts.mjs`: red means act now, amber means know it, one line for the eyes and one voice for the ears | решено агентом, Лёша не смотрел |
| **A landing is read from one glass** | The eyes stay on the ground, not on five dials | [I10], [I19] | `src/cockpit/hud.mjs`: near a pad the height, the sink and the drift stand together; the ring of the drift is 4 m/s wide, green under 1 m/s, amber under 2, red above; the colour of the sink depends on the height | решено агентом, Лёша не смотрел |
| **A cluster with a hub** | Every place has a reason and a neighbour | [I3], [N1], [N2], [N3] | `data/mvp-region.json`: 11 nodes and 4 small places on 14 roads, 35.6 km in all; a road between neighbours is 1.9 to 3.4 km long. One distribution centre, where Star Citizen has 13 | решено агентом, Лёша не смотрел |
| **The price follows the stock** | The player sees the reason of a price and can change it | [N7], [N8] | `region/net.rs`: water moves by 80 % both ways, other needs by 40 %, the rest by 25 %; a node sells 5 % over the price and buys 5 % under it; whole credits | решено агентом, Лёша не смотрел |
| **A line stops by itself and says why** | The player reads a place by its machines: no ore, a full store, a broken pump | [N10], [N11], [N12] | `region/net.rs`, `data/mvp-region.json`: 15 goods; a smelter makes 2 of metal from 3 of iron ore and 0.3 of water, the works 2 of parts from 2 of metal and 1 of copper ore, the farm 3 of food from 2 of water; a line runs, or has no input, a full store, a broken machine or a captured place | решено агентом, Лёша не смотрел |
| **Trucks carry real goods, the most urgent haul first** | A lost truck is felt at the tap | [N9], [N10], [N12], our count | `region/net.rs`: 12 trucks, 4 of them for water, 6 crates each; people's water and food count three times when they run short; stocks in whole thousandths of a crate | решено агентом, Лёша не смотрел |
| **A fight on the road has a second act** | Who comes late still finds work to do | [N14], [N15], our count | `region/squads/raid.rs`, `data/mvp-squads.json`: the first raid after 4 minutes, then one in 8 to 10; a warning 40 s before; a place rests 20 minutes; up to 200 s of fire, then the raiders carry off 4 crates, 14 s each; squads are alive within 1.5 km and fight in turns of 5 s beyond it | решено агентом, Лёша не смотрел |
| **Cars are pulled to the ground, the steering lock shrinks with speed** | At the true gravity a car slides like on ice; more friction would tip it over. The rover of Apollo was built for 13 km/h | [N6], [N16], [N17], our count | `region/vehicle.rs`: 5.6 m/s² of pull by magnets in the hubs besides the moon's 1.62; a rover makes 28 m/s on the road and 17 off it, a truck 20 and 11 (in Star Citizen a Cyclone makes 36, an Ursa 24, an MTC 19 [N4]) | решено агентом, Лёша не смотрел |
| **One thing in the hand, the rest on the body; the pack opens in the world** | BODY-2 and BODY-3: no window full of cells | [H3], [H5] | `region/person.rs`: hands reach 2.6 m; a belt of four, a strap, a hip and a back; the pack holds 32 l; over 18 kg the walk is slower (35 % at most), over 40 kg nobody runs. A sip is two keys: the belt and F | решено агентом, Лёша не смотрел |
| **A slow thirst; food only helps** | Water is the reason of a story, not a chore | [H6], [H7] | `data/mvp-region.json` `needs`: a full body is dry after 150 minutes at a walk, a sip is 125 ml, half a litre is about an hour; a meal makes health come back faster for 40 minutes | решено агентом, Лёша не смотрел |
| **The machine makes a part, the hands put the weapon together; a part changes what the weapon can do** | A percent that one cannot see is empty; a barrel that reaches 10 m farther is not | [H11], [H12], [H13] | `region/forge.rs`, `data/mvp-forge.json`: six places on a carbine; the range is 40 m, 50 with the long barrel, 28 with the short one; the shot is heard at 45 m, at 18 with the silencer; a crystal coil hits for 50 in place of 25; a part snaps within 4 cm and 20°; ten seconds on the stand show the numbers | решено агентом, Лёша не смотрел |
| **Quality is a formula without luck,** and the shop's goods stand in its middle | The player knows beforehand what better ore will give | [H8], [H9] | `data/mvp-forge.json`: value × (1 + A·(q − 500)/500), A from 0.1 to 0.25 by the property; eight modules for the suit, the car and the ship | решено агентом, Лёша не смотрел |
| **One order of deep repair for every machine, and a quick way beside it** | A repair is a question with an answer: symptom, two readings, one of three causes | [H16], [H17], [H18], [H19] | `region/forge/repair.rs`: six kinds of machine; a spare for 5 to 34 credits gives all the health back, a patch takes 20 s and gives 40 %; `region/shift.rs`: the pump with five gauges and three causes behind three hatches | решено агентом, Лёша не смотрел |
| **Six ores that differ by a decision** | Which ore to carry is a choice, not a price list | [H20], [H21] | `region/labour.rs`, `data/mvp-labour.json`: ice holds the drill's charge between 40 and 70 and forgives, a crystal between 47 and 61 and bursts at 74; a clean melt gives 57 % of the metal, a fast one 45 % | решено агентом, Лёша не смотрел |

### Added in the afternoon of 23 December

| What | Why: which rule or player experience it serves | From | Where in Cascade, with its real numbers | Status |
| --- | --- | --- | --- | --- |
| **Seven kinds of container of one size,** each asks for one other thing | A cargo differs by what one does with it, and the network goes on counting whole units | [C1], [C3], [C9] | `region/tare.rs`, `data/mvp-tare.json`: crate, bin, tank with a tap, thermal container, case with a seal, rack of batteries, box of charges; E at any side opens it, and real things lie inside | решено агентом, Лёша не смотрел |
| **The pay falls faster than the state, and an ordinary trip costs nothing** | Care is rewarded, a small bump is forgiven | [C3], [C4], [C5], [C6] | `data/mvp-tare.json`: a fall counts from 2.4 m/s, a crash from 5 m/s, a shot always; full pay from 90 %, below it 2 % less for every per cent; cold freight brings 30 % more, fragile 35 %, dangerous 50 % | решено агентом, Лёша не смотрел |
| **Cold lives on a battery, and an open door eats it** | The way becomes a choice: a truck that feeds the box, or haste | [C7] | `data/mvp-tare.json`: 360 s of battery, an open door takes it six times as fast; a dock, a store, a truck and the ship's hold feed it | решено агентом, Лёша не смотрел |
| **What can go off warns first** | A player who did nothing wrong has time to step back | [C2] | `data/mvp-tare.json`: below 45 % or after a crash over 7 m/s it warns for 4 s, then hurts within 7.5 m | решено агентом, Лёша не смотрел |
| **A seal shows that a box was opened** | A theft leaves a trace that others can read | [C8] | `region/tare.rs`: a cut seal takes 40 % off the price; «Ржавые» pay 60 % and do not ask | решено агентом, Лёша не смотрел |
| **Five weapons told apart by the work of the hands** | The hands know the weapon before the eyes read its numbers | [W1], [W2], [W5] | `region/arms.rs`, `data/mvp-forge.json`: the carbine and the pistol of the night; a shotgun of nine needles with a pump worked by hand; a submachine gun that climbs, heats and is silent for 2.2 s; a rifle that fires only charged, with a scope of ×6 | решено агентом, Лёша не смотрел |
| **What is thrown is a thing with a fuse, and the time of the button is the strength** | One key, and the hand can learn it | [W6] | `data/mvp-arms.json`: 4.5 to 15 m/s by up to 1.1 s of holding; smoke after 1.6 s, 5.5 m wide for 26 s; fragments after 4 s, 9 m; a flash after 2.2 s, 10 m | решено агентом, Лёша не смотрел |
| **The fallen leave what they fired** | A fight leaves a trace, and a soldier's weapon is not a gift | [W3], [W4] | `region/arms.rs`: it lies for 15 minutes with what is left in its cell; the garrison knows the number of a soldier's weapon | решено агентом, Лёша не смотрел |
| **A price forgets** | One can live by the bench, but not by one thing sold twenty times | our own | `data/mvp-arms.json`: every next piece of a kind brings 0.86 of the price, one piece is forgotten in 15 minutes; the armoury asks 1.2 of a weapon's worth and pays 0.72 | решено агентом, Лёша не смотрел |
| **The ship brakes only the motion toward a wall; the way out is always open** | The pilot's wish is changed as little as it can be | [S1], [S2], [S3] | `crates/cascade-core/src/mvp/near.rs`: the ship rests 0.5 m before a solid; in free flight (C) nothing holds it, a line on the glass counts the seconds | решено агентом, Лёша не смотрел |
| **A tone only while a wall comes nearer** | A cockpit is quiet while all is well | [S4], [S5] | `src/cockpit/near.mjs`: from 10 m, quicker as it closes; silent at rest, on the ground and over the pad one lands on | решено агентом, Лёша не смотрел |
| **A take-off as soft as a landing** | The first metre is read by the eyes | [S1] | `mvp/flight.rs`: 1.5 m/s and 1.6 m/s more for each metre of height | решено агентом, Лёша не смотрел |
| **One lives in the ship, in flight too** | The ship is a place, not a seat | [S7] | `mvp/hab.rs`, `data/mvp-hab.json`: tea, a warm plate, a tank of 60 l, a bunk, two lockers, racks for the suits | решено агентом, Лёша не смотрел |
| **Everyday things are one press each and no work waits for them** | Touch is there for who wants it | [T1], [T3], [T4] | `region/daily.rs`, `data/mvp-region-places.json`: 217 points of 15 kinds in 13 places, 147 seats, 37 beds; light, tap, kettle, stove, shower, notes, radio, dice, extinguisher | решено агентом, Лёша не смотрел |
| **What a hand changes is a fact of the core** | Another player would see the same (WORLD-4) | our own | `region/daily.rs`: with the light off a witness sees 12 m in place of 35; the taps run from the place's tank and are dry when it is dry | решено агентом, Лёша не смотрел |
| **An edge to lean on is found, not placed** | A new counter or a crate that was just put down works at once | our own | `src/region/lean.mjs`: the top of a face from 0.70 to 1.26 m over the feet; the words come after 0.7 s of standing still | решено агентом, Лёша не смотрел |

### Where the build differs from the studies

The studies proposed numbers before the systems existed. These changed:

- **The pull of the wheels** is 5.6 m/s² by magnets in the hubs. The study
  proposed 4.4 m/s² by small nozzles under the floor.
- **The trucks** carry 6 crates, the study asked for 12. The network holds
  because the settlement drinks less (0.16 crates a minute, a tank of 18) and
  four trucks carry nothing but water.
- **The patrol** that is called does not always drive all the way from the
  garrison: it appears on the road out of the player's sight, about 1.1 km away
  by road, or at the garrison's gate when that is nearer.
- **The register** for the hack stands at the raiders' stash near the prison,
  as the study advised. The plan had it at «Ржавая», nine minutes of driving
  away.
- **The wristband's panel** is larger than proposed (1290 × 806 px in place of
  1200 × 750). The two layers of the map, water and prices, became one: in
  «Запасы» one picks a good and sees its stock and price in every place.
- **Only the gunner fires** from a car with a turret. The study proposed a
  narrow sector for the driver too, as on the MTC [N13].

## What we do not take

| What | Why not | From |
| --- | --- | --- |
| Sentences in hours, time that runs while the player is away, a clock that starts again | The player leaves the game instead of playing it | [L8], [L9], [L10], [L14] |
| A record that appears by itself wherever there is a link | The player does not learn who saw them and can do nothing about it | [L6] |
| Charges for accidents and for clearing one's own record | A punishment that multiplies itself | [L1], [L13]; a first careless hit on a machine is only a warning here |
| Codes that can be misread, jumps that send one back to the start, an escape that needs a friend with a ship | They fail a player who did everything right | [L5], [L11], [L18] |
| Waking up in a cell while still alive | It breaks WORLD-2; only a dead player wakes in a bed (EX-4) | [L4], [L5] |
| A see-through hologram over a bright world, small alarm text, long movements of the arm | It cannot be read, and it makes one wait | [I6], [I7], [I21] |
| A map that is a list or a grid of points; zoom to the middle of the screen; a refusal without a reason; layers that hide the map and one another | These are the named faults of the maps we follow | [I8], [I9], [I14], [I15] |
| Red and green for a price | Their meaning turns over when one sells instead of buying; players of X4 argue about it (search only) | [I11] |
| Thousands of crates by hand | The main complaint of 2025; a rover's one crate and a truck's six are enough to feel the weight | [N5] |
| «The nearest job first» for trucks | One end of the district is full, the other dry | our count |
| More friction in place of a pull to the ground | A car with a high centre tips over in the first bend | our count, [N16] |
| A fight that waits for the player, or one that leaves no trace | The world goes on (WORLD-3) | [N14], [N15] |
| Food and water every 20 to 30 minutes, a penalty for hunger | Tedious in the words of players; Fallout 76 took it out | [H6], [H7] |
| Waiting for a machine for tens of minutes | A ship's gun for 86 or 151 minutes is not play | [H10] |
| A repair that is holding a beam; one small part that puts out the whole ship at once | There is no question in the first and no time to answer in the second | [H14], [H15] |
| Wear from time | Star Citizen switched almost all of it off; ours comes from events (ADR 0049) | [H14] |
| A size for every kind of container | The network, the trucks and the loaders count one unit for one cell | [C1] |
| A field that pushes away from walls | It moves a ship that nobody moves | [S3] |
| An alarm that goes on at rest | One stops hearing it | [S5] |
| A mode with a slower walk for taking things | The hands are always there | [T5] |
| Long movements that cannot be skipped | They make one wait for what is optional | [T3] |
| Fights by simulated physics | The makers of Half-Life left them out as well, and our core has to give everybody the same answer | [T2] |

## Open questions

- [ ] Is a sentence of 8 or 15 minutes the right weight? Star Citizen counts in
  hours. Ours can be worked off in a few minutes, and an escape takes about as
  long.
- [ ] May a bad name close the garage, the market and the haul board? The vision
  says that a rank «не запрещает корабль, груз или инструмент». Here the garage
  lends no car to a name below −50, and from −300 down an organisation's market
  and haul board refuse.
- [ ] May the settlement stay dry when the player does nothing? Now it does:
  the taps are dry for more than an hour until somebody brings water or mends
  the pump. It shows that the story matters, and it is harsh.
- [ ] Are magnets in the wheels a good explanation of why cars hold the road
  in a sixth of gravity? The other two ways are honest sliding, or small
  nozzles that press the car down and raise dust.
- [ ] Is half a litre an hour the right pace of thirst? It asks for a drink
  about once an evening.
- [ ] Is a price that forgets right for weapons made by hand? The second one
  brings 14 % less than the first, and after a quarter of an hour it is forgotten.
- [ ] May what is thrown and what the fallen leave be taken by anybody? Star
  Citizen went from «whoever finds it» to «until the owner reports it».

## Sources

All pages were read on 2026-12-23. «Opened» means that the study opened the
page itself. The full lists, about 330 addresses with a line on what each one
gave, stand at the end of the four notes. The rows below carry this review.

| Source | Author or studio | Published | Read | Link |
| --- | --- | --- | --- | --- |
| **L1.** Alpha 3.11.0, 3.15.0, 3.16.0: five levels, the arrest window of 1 to 3 minutes, softer rules for accidents | CIG, notes copied on starcitizen.tools | 3.11 to 3.16 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_3.11.0 , https://starcitizen.tools/Update:Star_Citizen_Alpha_3.15.0 , https://starcitizen.tools/Update:Star_Citizen_Alpha_3.16.0 |
| **L2.** Alpha 3.18.0: the line at level 3, a week for a fine, 25 % off for giving up | CIG, copied on starcitizen.tools | 3.18 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_3.18.0 |
| **L3.** Alpha 3.9.0: the prison appears | CIG, copied on starcitizen.tools | 2020-04-29 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_3.9.0 |
| **L4.** Prison: one merit is one second | starcitizen.tools | edited 2025-10-23 | opened | https://starcitizen.tools/Prison |
| **L5.** Klescher Rehabilitation Facility (Aberdeen): prices of 4.7, the escape in 23 steps | starcitizen.tools | 4.7 | opened | https://starcitizen.tools/Klescher_Rehabilitation_Facility_(Aberdeen) |
| **L6.** CommArray SCC: how a link is switched off | starcitizen.tools | no date | opened | https://starcitizen.tools/CommArray_SCC |
| **L7.** Alpha 3.9.X Postmortem; Reputation System AMA Recap | CIG | 2020-07-02; 2021 | opened | https://robertsspaceindustries.com/en/comm-link/transmission/17671-Invictus-Launch-Week-Alpha-39X-Postmortem , https://robertsspaceindustries.com/en/comm-link/transmission/18123-Reputation-System-AMA-Recap |
| **L8.** CrimeStat and prison guide | ExpCarry | 4.10.2, 2026-10-12 | opened | https://expcarry.com/star-citizen-crimestat-prison-guide |
| **L9.** How to clear CrimeStat | The Impound | 4.10.1, 2026-10-06 | opened | https://theimpound.com/blogs/guides/how-to-clear-crimestat-in-star-citizen-fines-surrender-and-kareah |
| **L10.** Crime system guide: fines, terms (contradicts itself in places) | SpaceVendor | 4.3 | opened | https://space-vendor.com/blogs/insight/star-citizen-crime-system-guide-laws-wanted-levels-and-prison-explained |
| **L11.** How to remove CrimeStat; prison bugs of 4.6 | Wild Knights; Starzen | 3.24.2; 4.6 | opened | https://wildknightsquadron.com/how-to-remove-crimestat-in-star-citizen/ , https://www.starzen.space/t/all-the-bugs-workarounds-for-klescher-prison-star-citizen-4-6/35152 |
| **L12.** Prison Break, a player's story of an escape | talisman.org | 2024-08 | opened | https://www.talisman.org/~erlkonig/writings/on-games/star-citizen/prison-break |
| **L13.** Tried to hack my crime stat and got 24h in prison | a player, RSI Community Hub | no date | opened | https://robertsspaceindustries.com/community-hub/post/tried-to-hack-my-crime-stat-and-got-24h-in-prison-AOUFtHrucjYLC |
| **L14.** The state of prison 2022 update and the law system; a thread on offline time (no address) | players, Spectrum | 2022 | search only | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/the-state-of-prison-2022-update-and-the-law-system |
| **L15.** Red Dead Redemption 2: wanted and bounty systems | rdr2.org | 2018 game | opened | https://www.rdr2.org/wiki/wanted-system/ , https://www.rdr2.org/wiki/bounty-system/ |
| **L16.** Kingdom Come: Deliverance 2, crimes and punishment | TheGamer | 2025 game | opened | https://www.thegamer.com/kingdom-come-deliverance-2-crimes-punishment-guide/ |
| **L17.** Skyrim: all crimes and bounties | Screen Rant | 2011 game | opened | https://screenrant.com/skyrim-all-crimes-bounties-how-much-break-laws/ |
| **L18.** How to escape from prison | DualShockers | 2023-05 | opened | https://www.dualshockers.com/star-citizen-how-to-escape-from-prison/ |
| **L19.** The Escapists; Escape from Butcher Bay | Wikipedia | 2015 and 2004 games | opened | https://en.wikipedia.org/wiki/The_Escapists , https://en.wikipedia.org/wiki/The_Chronicles_of_Riddick:_Escape_from_Butcher_Bay |
| **L20.** Los Santos Real Stealth: a passer-by reports in 10 to 20 s, an officer in 2 s | gta5-mods.com | no date | opened | https://www.gta5-mods.com/scripts/los-santos-real-stealth-a-single-player-immersive-police-search-system-for-gta-v-legacy |
| **I1.** MobiGlas | starcitizen.tools | 4.4.0 | opened | https://starcitizen.tools/MobiGlas |
| **I2.** Alpha 3.23.0: the new mobiGlas and map | CIG, copied on starcitizen.tools | 2024-05-10 | opened | https://starcitizen.tools/Star_Citizen_Alpha_3.23.0 |
| **I3.** Alpha 5.0.0: clusters round a hub, contracts from the map, surrender mended | CIG, copied on starcitizen.tools | 2026-12-18 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0 |
| **I4.** Key bindings of 4.10.2 | keybinds.io | 4.10.2 | opened | https://keybinds.io/games/star-citizen |
| **I5.** Quality of life in 5.0: mission markers and starmap; targets and navigation | Starzen, test version | 2026-12 | opened | https://www.starzen.space/t/qol-improvement-in-5-0-mission-markers-starmap/41302 , https://www.starzen.space/t/star-citizen-5-0-targets-navigation-ai-combat-and-ship-interface-improvements/41356 |
| **I6.** 3.23 PTU feedback on the mobiGlas rework; mobiGlas 3.23 feedback | players, Spectrum | 2024 | search only | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/3-23-ptu-feedback-mobiglas-rework , https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/mobiglas-3-23-feedback-isc |
| **I7.** UI readability; Star Citizen's greatest weakness: user experience | players, Spectrum | no date | search only | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/ui-readability-a-recurring-pain-point-that-deserve , https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/star-citizen-s-greatest-weakness-user-experience |
| **I8.** The starmap is holding 5.0 back | players, Spectrum | 5.0 | search only | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/the-starmap-is-holding-5-0-back |
| **I9.** Starmap plotting useless routes; petition: fix the starmap | players, Spectrum | no date | search only | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/starmap-plotting-useless-routes , https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/petition-fix-the-starmap-its-a-desaster |
| **I10.** Elite Dangerous manual; manual docking | Frontier; gamepressure | 2014 to 2015 | opened | https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-MANUAL.pdf , https://www.gamepressure.com/elitedangerous/manual-docking/zc7399 |
| **I11.** X4 manual: the X-Universe and map; trading and mining | Egosoft | no date | opened, the second page partly by extract | https://wiki.egosoft.com/X4%20Foundations%20Wiki/Manual%20and%20Guides/X4:%20Foundations%20Manual/The%20X-Universe%20And%20Map , https://wiki.egosoft.com/X4%20Foundations%20Wiki/Manual%20and%20Guides/X4%3A%20Foundations%20Manual/Trading%20And%20Mining/ |
| **I12.** Foxhole: map | foxhole.wiki.gg | before 1.68 | opened | https://foxhole.wiki.gg/wiki/Map |
| **I13.** Death Stranding Director's Cut, beginner's guide | 505 Games | no date | opened, partly by extract | https://deathstrandingpc.505games.com/en/death-stranding-directors-cut-beginners-guide/ |
| **I14.** Transport Fever 2, players on the map's layers | Steam | no date | search only | https://steamcommunity.com/app/1066780/discussions/0/3963662566182706025 |
| **I15.** Starfield's city maps | PC Gamer | 2023-09-02 | search only | https://www.pcgamer.com/starfield-city-maps |
| **I16.** Game UI discoveries: what players want | Game Developer | 2010-02-23 | opened | https://www.gamedeveloper.com/design/game-ui-discoveries-what-players-want |
| **I17.** 14 CFR 25.1322, flightcrew alerting | Cornell LII | in force | opened | https://www.law.cornell.edu/cfr/text/14/25.1322 |
| **I18.** General guidance, chapter 4: order, sound and size of alarms | FAA | no date | opened | https://hfcc.dot.gov/publications/docs/GeneralGuidance/zz_FAA_GeneralGuidanceDoc_Chapter_04_Section_01.html |
| **I19.** The hover display of the AH-64 on a simulator, ten pilots | NASA and US Army | report 19940008837 | opened | https://ntrs.nasa.gov/api/citations/19940008837/downloads/19940008837.pdf |
| **I20.** Xbox accessibility guidelines 101 (text) and 102 (contrast) | Microsoft | in force | opened | https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101 , https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102 |
| **I21.** Animation duration; response times | Nielsen Norman Group | no date | opened | https://www.nngroup.com/articles/animation-duration/ , https://www.nngroup.com/articles/response-times-3-important-limits/ |
| **N1.** Alpha 3.23.0, live notes: distribution centres | CIG, Spectrum | 2024-05-10 | opened | https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-3-23-0-live-patch-notes |
| **N2.** Distribution centres, the list of 13 | starcitizen.tools | no date | opened | https://starcitizen.tools/Category:Distribution_centres |
| **N3.** Alpha 5.0 patch watch: a hub and a round trip | CIG, Spectrum | 2026-11-25 | opened | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/alpha-5-0-patch-watch-new-horizons-new-opportuniti |
| **N4.** Game data of 4.10.3: places, contracts, vehicles | api.star-citizen.wiki | build 13165946 | opened | https://api.star-citizen.wiki/api/locations , https://api.star-citizen.wiki/api/missions |
| **N5.** Race for Resources: a masterclass in missed potential | a player, Spectrum | 2025-07-21 | opened | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/race-for-resources-a-masterclass-in-missed-potenti |
| **N6.** 5.0 ground vehicles still terrible; No amount of ground vehicle fixes | players, Spectrum | 2026-12-05; 2026-12-10 | opened | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/5-0-ground-vehicles-still-terrible , https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/no-amount-of-ground-vehicle-fixes-will-make-them-f |
| **N7.** X4: the developer on price and stock | Egosoft, Steam | no date | opened | https://steamcommunity.com/app/392160/discussions/0/1742232339928886123 |
| **N8.** Offworld Trading Company: the code of the price | Stardock forum | no date | opened | https://forums.stardock.com/475782/reply/3623011 |
| **N9.** Factorio: train stop; Friday Facts 361 | Wube | no date | opened | https://wiki.factorio.com/Train_stop , https://www.factorio.com/blog/post/fff-361 |
| **N10.** Captain of Industry: truck; Transport Fever 2: lines and vehicles | official wikis | 0.8.8d; no date | opened | https://coigame.com/Wiki/Legacy/Truck , https://www.transportfever2.com/wiki/gamemanual/linesvehicles.html |
| **N11.** EVE: planetary industry | EVE University | no date | opened | https://wiki.eveuniversity.org/Planetary_Industry |
| **N12.** Foxhole: factory, logistics, garrison supplies | foxhole.wiki.gg | 1.60 | opened | https://foxhole.wiki.gg/wiki/Factory , https://foxhole.wiki.gg/wiki/Logistics , https://foxhole.wiki.gg/wiki/Garrison_Supplies |
| **N13.** Q&A: Greycat MTC, who drives and who shoots | CIG, copied on starcitizen.tools | 2025-05-16 | opened | https://starcitizen.tools/Comm-Link:Q%26A_-_Greycat_MTC |
| **N14.** Arma 3 Antistasi: convoys and what follows each outcome | the project's documents | no date | opened | https://official-antistasi-community.github.io/A3-Antistasi-Docs/reference_guide/missions_info/missions/supplies_convoy.html |
| **N15.** Inside the AI of S.T.A.L.K.E.R. | Game Developer | no date | opened | https://www.gamedeveloper.com/pc/interview-inside-the-ai-of-i-s-t-a-l-k-e-r-i- |
| **N16.** PhysX vehicles; Rapier's ray cast vehicle; Unity's wheel collider | NVIDIA; Dimforge; Unity | current | opened | https://archive.docs.nvidia.com/gameworks/content/gameworkslibrary/physx/guide/Manual/Vehicles.html , https://raw.githubusercontent.com/dimforge/rapier/master/src/control/ray_cast_vehicle_controller.rs , https://docs.unity.com/en-us/engine/current/manual/physics-section/physics-overview/collision-section/collider-shapes/wheel-colliders/class-wheel-collider |
| **N17.** The Apollo lunar roving vehicle | NASA | no date | opened | https://nssdc.gsfc.nasa.gov/planetary/lunar/apollo_lrv.html |
| **H1.** Alpha 3.15.0: things on the body | CIG, copied on starcitizen.tools | 3.15.0 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_3.15.0 |
| **H2.** Alpha 3.24.0: kiosk and freight lift | CIG, copied on starcitizen.tools | 2024-08-29 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_3.24.0 |
| **H3.** Alpha 4.7.0: the inventory in two windows, crafting | CIG, copied on starcitizen.tools | 2026-03-26 | opened | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0 |
| **H4.** Beginner's guide, section 4.3: the steps of a drink | star-netrunners | no version | opened | https://star-netrunners.gitbook.io/star-citizen-beginners-guide/part-4/section-4-3 |
| **H5.** DayZ, constants of actions | Bohemia Interactive | current branch | opened | https://raw.githubusercontent.com/BohemiaInteractive/DayZ-Script-Diff/main/scripts/4_world/classes/useractionscomponent/actions/actionconstants.c |
| **H6.** Subnautica: how often to eat and drink | Unknown Worlds forum | early access | opened | https://forums.unknownworlds.com/discussion/comment/2234680 |
| **H7.** Fallout 76, notes of Steel Dawn | Bethesda, via devtrackers.gg | 2020-11-24 | opened | https://devtrackers.gg/fallout/p/c21d1094-fallout-76-steel-dawn-update-notes-november-24-2020 |
| **H8.** Official crafting guide | CIG, via api.star-citizen.wiki | 4.7 | opened | https://api.star-citizen.wiki/comm-links/19652 |
| **H9.** Item Fabricator: 500 is the shop's level | starcitizen.tools | no date | opened | https://starcitizen.tools/Item_fabricator |
| **H10.** Blueprints: times, materials, multipliers (10 pages of 55) | api.star-citizen.wiki | 4.10.3 | opened | https://api.star-citizen.wiki/api/blueprints?page%5Bnumber%5D=1&page%5Bsize%5D=30 |
| **H11.** Metro Exodus: interview on weapons; the workbench | GamingBolt; PCGamesN | 2019 game | opened | https://gamingbolt.com/metro-exodus-interview-level-design-weapon-customization-horror-elements-and-more , https://www.pcgamesn.com/metro-exodus/metro-exodus-workbench |
| **H12.** Escape from Tarkov: weapon parts | BlazingBoost | 1.1.0.0 | opened | https://blazingboost.com/escape-from-tarkov-boost/weapon-modding-guide |
| **H13.** Assemble with Care: fewer parts, no spare ones | Engadget; It's Nice That | 2019-09-19; 2019-11 | opened | https://www.engadget.com/2019-09-19-assemble-with-care-apple-arcade-ustwo-games.html , https://www.itsnicethat.com/articles/nicer-tuesdays-november-2019-adrienne-law-ustwo-games-digital-121219 |
| **H14.** What the hell is going on with engineering: the three weeks before 4.5 | Scopique, retelling the studio | 2025-12-17 | opened | https://scopique.com/2025/12/17/star-citizen-what-the-hell-is-going-on-with-engineering/ |
| **H15.** Data of a power plant, a shield and a cooler: 34.7, 33.3 and 24.7 s of repair | api.star-citizen.wiki | 4.10.3 | opened; that players call it «holding a beam» is search only | https://api.star-citizen.wiki/api/items/JS-300 , https://api.star-citizen.wiki/api/items/FR-66 , https://api.star-citizen.wiki/api/items/Polar |
| **H16.** Official engineering guide; Alpha 4.5.0 | CIG, copies | 4.5; 2025-12-17 | opened | https://api.star-citizen.wiki/comm-links/20935 , https://starcitizen.tools/Update:Star_Citizen_Alpha_4.5.0 |
| **H17.** Car Mechanic Simulator 2021: malfunction diagnostics | gamepressure | 2021 game | opened | https://www.gamepressure.com/car-mechanic-simulator-2021/malfunction-diagnostics/z1ebf4 |
| **H18.** Tin Can: repair your escape pod | PC Gamer | 2020 to 2022 | opened | https://www.pcgamer.com/au/repair-your-escape-pod-or-die-trying-in-this-tense-space-survival-sim/ |
| **H19.** Hardspace: Shipbreaker | Wikipedia; TheGamer | 2022 game | opened | https://en.wikipedia.org/wiki/Hardspace:_Shipbreaker , https://www.thegamer.com/hardspace-shipbreaker-class-two-reactor-safe-removal-guide/ |
| **H20.** Mining: the guide and the pages of ores | CIG and starcitizen.tools | 4.10.3 | opened | https://api.star-citizen.wiki/comm-links/20050 , https://starcitizen.tools/Mining |
| **H21.** Refining: nine ways, a yield of 45, 38 or 31.5 % (a guide to 4.10.1 says 90 to 93 %, not settled) | starcitizen.tools; timesaver.gg | 4.10 | opened | https://starcitizen.tools/Refining , https://timesaver.gg/blog/star-citizen-refinery-guide-alpha-4-10-1 |
| **C1.** Container; design notes on cargo: one corner size, told apart by what is inside | starcitizen.tools; CIG, copied there | no date; 2015 | opened | https://starcitizen.tools/Container , https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction |
| **C2.** Quantainium (raw): it gets worse with time and warns before it goes off | starcitizen.tools | no date | search only | https://starcitizen.tools/Quantainium_(Raw) |
| **C3.** Sea of Thieves: cargo crates | seaofthieves.wiki.gg | no date | opened | https://seaofthieves.wiki.gg/wiki/Cargo_Crates |
| **C4.** Euro Truck Simulator 2: economy | trucksimulator.wiki.gg | no date | opened | https://trucksimulator.wiki.gg/wiki/Economy |
| **C5.** BeamNG: damage of cargo above a threshold | BeamNG forum | no date | search only | https://beamng.com/goto/post?id=1669646 |
| **C6.** Death Stranding: damaged cargo | gamepressure | 2019 game | search only | https://www.gamepressure.com/death-stranding/how-to-repair-a-damaged-cargo/z3cc94 |
| **C7.** A cold box for vaccines, rules for its test | WHO | no date | search only | https://extranet.who.int/prequal/sites/default/files/document_files/WHO_PQS_E004_CB05_VP.3.pdf |
| **C8.** Seals for sea freight | customs of New Zealand | no date | search only | https://www.customs.govt.nz/media/crbdcszr/seals-for-sea-freight.pdf |
| **C9.** Foxhole: fuel container | foxhole.wiki.gg | no date | search only | https://foxhole.wiki.gg/wiki/Fuel_Container |
| **W1.** How the VALORANT arsenal was built | Riot Games | no date | opened | https://playvalorant.com/en-gb/news/dev/how-the-valorant-arsenal-was-built/ |
| **W2.** Barrel attachment; weapon attachments | starcitizen.tools | no date | the first opened, the second search only | https://starcitizen.tools/Barrel_attachment , https://starcitizen.tools/Weapon_attachments |
| **W3.** Alpha 3.15, Deadly Consequences | CIG | 3.15 | search only | https://robertsspaceindustries.com/en/comm-link/transmission/18338-Deadly-Consequences-Alpha-315 |
| **W4.** Changes to looting and getting gear back | Simulation Daily | 4.1 | search only | https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/ |
| **W5.** Something you may want to know about an FPS arsenal; Battlefield V, gunplay | Game Developer; EA | no date; 2018 game | search only | https://gamedeveloper.com/design/something-you-may-want-to-know-about-fps-v---fps-arsenal , https://www.ea.com/games/battlefield/news/gunplay-weapons-improvements-features-battlefield-5 |
| **W6.** Grenades held before the throw | Giant Bomb | no date | search only | https://www.giantbomb.com/wiki/Concepts/Grenade_Cooking |
| **S1.** Proximity assist; the flight model of Alpha 2.0 with its precision mode | CIG | no date; 2.0 | opened | https://api.star-citizen.wiki/comm-links/17296 , https://robertsspaceindustries.com/comm-link/transmission/15031-Star-Citizen-Alpha-20-Flight-Model-Changes |
| **S2.** Collision prevention | PX4 | current | opened | https://docs.px4.io/main/en/computer_vision/collision_prevention |
| **S3.** Simple object avoidance; control barrier functions | ArduPilot; Ames and others | current; 2017 | opened | https://ardupilot.org/copter/docs/common-simple-object-avoidance.html , https://arxiv.org/abs/1609.06408 |
| **S4.** Parking distance warning: the tone quickens in steps | Kia, owner's manual | no date | opened | https://ownersmanual.kia.com/docview/webhelp/Kia/9f1f29ff-d831-418a-9964-8c1c4ad70708/topics/t00600.html |
| **S5.** Ostranauts: the proximity alarm after docking | players, Steam | no date | opened | https://steamcommunity.com/app/1022980/discussions/1/5311389137853679922 |
| **S6.** A digest of Alpha 4.3.1 (the address was cut off) | recapio.com | 4.3.1 | search only | recapio.com |
| **S7.** Drake Corsair: interior and life aboard | The Impound | no date | opened | https://theimpound.com/blogs/ships-and-vehicles/drake-corsair-interior-crew-life-aboard |
| **T1.** The details of Half-Life: Alyx | Road to VR | 2020 game | opened by extracts | https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/ |
| **T2.** Valve on Alyx and Boneworks; physical gameplay in Half-Life 2 | UploadVR; Game Developer | 2020; GDC | opened by extracts | https://uploadvr.com/half-life-alyx-boneworks-physics/ , https://gamedeveloper.com/game-platforms/feature-post-gdc-physical-gameplay-in-i-half-life-2-i- |
| **T3.** Red Dead Redemption 2: its controls; how to speed up looting | Push Square; GameRevolution | 2018-11; no date | search only | https://www.pushsquare.com/news/2018/11/red_dead_redemption_2s_sluggish_controls_analysed , https://www.gamerevolution.com/guides/449965-red-dead-redemption-2-slow-looting-speed-up-animations-walking |
| **T4.** Star Citizen: grabby hands | PC Gamer | no date | opened, cut | https://www.pcgamer.com/uk/star-citizen-latest-feature-is-grabby-hands |
| **T5.** Star Citizen Alpha 3.0.0: the mode for taking things and its slow walk | fextralife wiki | 3.0 | search only | https://starcitizen.wiki.fextralife.com/Star+Citizen+Alpha+3.0.0 |

## Change log

Newest first. Types: created, added, changed, outdated, checked, superseded.

| Date | Who | Type | What |
| --- | --- | --- | --- |
| 2026-12-23 | the gameplay build of 23 December, afternoon | added | a second look at containers, weapons, the ship near walls and everyday things: points 8 to 11 of the summary, sixteen rows of «What we take», six of «What we do not take», two open questions, sources C, W, S and T |
| 2026-12-23 | the gameplay build of 23 December | added | an open question: a bad name and the vision's words about rank |
| 2026-12-23 | the gameplay build of 23 December | changed | links to ADR 0059 to 0065; the row about the good name says where it moves prices and what a served sentence gives back |
| 2026-12-23 | the gameplay build of 23 December | created | four studies (law and prison, interface, network and roads, hands with bench and repair), the summary, what the build took with its real numbers |
