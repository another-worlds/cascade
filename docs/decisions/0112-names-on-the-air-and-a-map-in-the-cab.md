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
6. The machines with a gun keep their old screen, there the heat and the target need the place. The second seat and the lever that silences one's own name come later.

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
- Not done: the wristband's map still shows vehicles as before; a transponder of one's own has no lever.
