# 0112. Names on the air and a map in the cab (Имена в эфире и карта в кабине)

Date: 2026-12-26. Status: built by Claude in the gameplay branch, Alex has not looked. Alex, 24 December: «Добавь для пилота и ко-пилота наземной
техники больше статусных экранов с нужной инфой и навигатор»; 25 December: «технику видно только ту, которая с транспондерами»; 26 December:
«пилот слева, там с навигатором и прочим».

The core: `crates/cascade-core/src/mvp/region/voice.rs`. The page: `apps/mvp/src/region/cars/nav.mjs`, `dash.mjs`. The robot: `apps/mvp/tools/route-nav.mjs`.

## Context

The driver's wide screen had an arrow to the target and its distance; for the map one had to raise the wristband at the wheel. Every vehicle of the
district was known to the page, the raiders' too.

## Decision

1. **The map is on the screen before the driver, not over the view** (BODY-3). The way ahead is up, one's own arrow stands low, so that more of what
   comes is seen. On it: the roads, the places by their names, the way, the trucks that broke down (the radio called them), who says his name.
2. **One way is counted, the wristband's** (`wrist/map/route.mjs`). Beside the map: the next turn with its metres and the name of the road after it, the
   target, metres and minutes to it. On the charge a mark shows how much the way takes.
3. **Three scales, and they do not crawl.** Near in a yard and before a turn, else the road; a finger on the map takes the next one: yard, road,
   district, by itself again. It changes at most once in three seconds.
4. **A transponder tells who drives and where he is, never where he goes nor what he carries.** That the dispatcher knows (draft of the
   schemes, [ox-signals](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/design/things/ox-signals.md)). The raiders keep silent. Only the aerial of a cab hears: on foot there is no list.
5. **A hill hides a name**: a straight line between two aerials, 4 km at most, looked at once a second for the player's cab alone. Of whom one does not hear any
   more a crossed triangle stays where he was heard last, with the minutes; after ten minutes it goes.
6. The machines with a gun keep their old screen, there the heat and the target need the place. The lever that silences one's own name comes later.
7. **The second seat of «Вол» reads what is round them.** Alex, 26 December, 01:34: «пассажир справа с анализом сигнатуры, связью», for «Вол» «упрощенная такая
   штука». After the drawing of the schemes ([two seats](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/design/things/two-seats.md)) two screens stand on a shelf before the right seat:
   - who is near: the name, the warmth, the metres. Metres come from a name only; to a silent one the range finder measures by a finger, and that holds for 12 seconds;
   - the thermal glass: the picture has as many points as the distance leaves of a machine. Under 14 points it says «тёплое пятно», under 39 «грузовик», then «Вол»: about 770 m
     for a truck from its side. Or the air: who spoke in the last five minutes and where his line ends.
   - One mark goes over to the driver: large on the small screen between the seats and as corners on his map, for two minutes. The set never says «враг».
   - Nobody in the right seat: the screens are dark. Alone one either drives or looks.
8. **A machine is warm by its motor** and loses half of that in seven minutes; a hill hides warmth too. Who keeps silent is not hidden, only nameless.
9. **The small screen of «Вол»** says how far the charge carries it, what lies on it in tonnes, its body, its four machines. Its cells show the crates as before.

## Samples

| Sample | What we take, what not |
| --- | --- |
| [Euro Truck Simulator 2, Route Advisor](https://blog.scssoft.com/2011/10/route-advisor.html), SCS, 2011 | the way, the time and the state of the machine at one place; not its panel over the view |
| [NHTSA, study of glances at a device](https://www.nhtsa.gov/sites/nhtsa.gov/files/811820.pdf), 2013 | a glance of two seconds at most: one number large, few words, nothing to read in a bend |
| [Star Citizen, players on the radar of 4.0](https://robertsspaceindustries.com/spectrum/community/SC/forum/50259/thread/we-can-t-track-what-s-around-us-can-we-please-have) | what not to do: a scale that changes by itself all the time, a target without its distance |

## What was weighed

| Option | Why not |
| --- | --- |
| North up | one would turn the map in the head in every bend |
| The scale follows the speed | the samples' players lose what is round them |
| A table of who sees whom, baked once | right for many districts; for one cab a hundred lines a second cost nothing |

## Consequences

- Between two road points nearer than 700 m the name is heard in 58 cases of 73, farther (to 11 km) in 623 of 1943: the hills matter.
- The robot drives to «Горн» by it: 219 seconds were told, it took 194. A player who presses what he likes for four minutes gets no empty number.
- Not done: a radar and the lamp that somebody's radar shines on us (nobody has a radar yet), a voice to «Кордон», the second seat of the other machines. The wristband's map still shows vehicles as before; a transponder of one's own has no lever.
