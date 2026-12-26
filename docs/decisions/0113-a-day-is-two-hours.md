# 0113. A day is two hours (Сутки за два часа)

Date: 2026-12-26. Status: built by Claude in the gameplay branch, Alex has not looked. Alex, 25 December, 22:35: «Длину дня. Давай 2 часа».

The core: `crates/cascade-core/src/mvp/region/day.rs`, `data/mvp-life.json` (`day`). The page: `apps/mvp/src/game/day.mjs`, `view.mjs`, `shadows.mjs`.
What of a world bears being twelve times quicker is counted by the schemes: [docs/world/day.md](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-world-model/docs/world/day.md).

## Decision

1. **Twelve times quicker go the clock, the light and the shifts.** Trips, hands, tonnes and money go as in life. What is left of a job, the way on the navigator and «ago» are
   minutes of the player; the clock beside a message says the hour alone, so that the two do not argue.
2. **The stores stay as they are.** The schemes measured it in the game's own core: they last twenty minutes to an hour already.
3. **Three shifts, at 7, 15 and 23.** While one gives over to the next, all lines of the district stand for a minute; the chronicle says who took over.
4. **The sun goes round the horizon of the district in two hours**, between one and four degrees high: the district lies near the pole of its moon and the sun stood at three degrees
   there before. The day begins with the light as it was. There is no black night, but hills come before the sun, and there the eyes get used to the light of the planet, which
   stands over this side of the moon always.
5. **Only near the moon.** From forty kilometres over the ground on, the sun goes back to where it stood; over the city and the station nothing has changed. That is a simplification of the
   demo: there is one sun, and it should stand at one place.
6. **«Рудный-7» changes hands every four or five hours of the player, for the demo only.** In the model of the world it is once in eighteen days (Alex, 26 December). The numbers are marked in
   `mvp-life.json`.
7. Two numbers of the schemes came with it: a fifth water tanker (thirteen trucks), and half a crate a minute from «Забой 2».

## What was weighed

| Option | Why not |
| --- | --- |
| Everything twelve times quicker | 168 trucks instead of 14 on the road of the mine; a hand does an hour's work in an hour |
| A black night of an hour | one mends trucks by the road here; the sun of a pole does not set |
| The sun moves everywhere | the light of the city and of the station is a separate piece, and they are not to be touched now |

## Consequences

- Over 26 hours in four worlds the greenhouses work 65 to 67 % of the time (48 to 65 before this night), the furnaces 31 to 34 and 46 to 56 %.
- Not done: people do not change with the shift, nobody goes home to sleep.
