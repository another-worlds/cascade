# 0111. The world has hands and a memory (У мира есть руки и память)

Date: 2026-12-25. Status: built by Claude, Alex has not looked. Alex, 25 December: «сначала делаем чертежи модели экономики, всего
мира. Делаем их живыми и адекватными. Дальше берем различные срезы этого мира и превращаем их в историю. Исходя из реального контекста
этих мест». It adds to [ADR 0086](0086-an-estimate-between-the-ports.md) and [ADR 0107](0107-trucks-break-down-and-the-player-mends-them.md).

The core: `crates/cascade-core/src/mvp/region/life.rs`, `chronicle.rs`; numbers in `data/mvp-life.json`, `mvp-lanes.json`,
`mvp-region.json`. The page: `apps/mvp/src/world-screen.mjs`, `region/crew.mjs`. The measurements: [docs/world/game.md](../world/game.md).

## Context

The world was run for 26 hours without a player for the first time. The district died in four hours: its only pump is broken when the day
begins, and nobody but the player could mend it. With a sound pump the same trade lived. So the trade was right, and hands were missing.

## Decision

1. **Whoever lives by a thing looks after it.** The shift of the icework mends its pump, a crew mends a cracked furnace, the garrison takes
   the mine back, raiders take it again. No event comes from a clock alone: each needs a cause in the world.
2. **Every deed costs something out of a real store:** a part, rounds, food. No part, no repair, and the place says that it waits.
3. **The player comes first.** A crew does not begin while he is near or has the job. The first repair of the day comes after 70 minutes, so
   the story «Сухой кран» stays his. It is the same pump: the crew makes the player's moves, one can come and watch.
4. **A drought leaves a trace.** A furnace that stood without water cracks, seedlings die, a thirsty shift works at 65 %.
5. **The port and the settlement are one store.** Alloy leaves the Moon only if «Горн» has made it. What the district lacks comes in by boat;
   water only when the taps have been dry for an hour and the council asks for it.
6. **Raiders go by need and by the price of a load.** What they cannot use a dealer sells at half its price, and they buy rounds for it.
7. **The chronicle only watches.** Once a second it writes a change with its cause, which is another entry. It never makes anything happen.
8. **The debugger's screen «Мир»** (F8, only with `?debug`) shows it. «Прожить быстрее» steps the core as usual and skips nothing.

## What was weighed

| Option | Why not |
| --- | --- |
| Respawn: every machine works again after a while | nothing would be felt, and stories need a cause |
| The model of [docs/world](../world/README.md) runs inside the game | its step is a quarter of an hour and its day is a day; the game takes its chain and its numbers |
| Hooks in every part that call the chronicle | thirty places to forget; the states are all there to be read |

## Consequences

- Fixed seeds play out differently than before: tests that relied on the place of one truck were made to ask for less luck.
- A driver who was put out of his cab now always looks at whoever did it. The new days showed that he could miss it.
- The mine changes hands every few hours. Its contract is on the board again each time.
- Still by the clock or out of nothing: see section 2 of [docs/world/game.md](../world/game.md).
