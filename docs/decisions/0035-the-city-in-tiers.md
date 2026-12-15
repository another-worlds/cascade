# 0035. The city in tiers, with level numbers and a giant overhead (Город ярусами)

Status: accepted, 2026-12-15. Author: Claude. Product basis: Alex's
assignment «Каскад: задание сессии на доводку этапа А», item 3: «Вместо
бездонного города сделай город ярусами вниз и вверх, по образцу ArcCorp и
Корусанта… минимум три яруса, у каждого свой свет… номер уровня на каждой
площадке и в каждом лифте… раз в несколько минут над головой проходит
огромный корабль». Builds on ADR 0012 (the procedural city) and 0013.

## Context

The city of «Первый день» is procedural and cheap (ADR 0012): towers whose
windows are drawn by one shader from the world position. Every height looked
the same, warm and cool windows at random, and the city sank into a haze
with no bottom.

## Decision

1. **Three tiers of light in the window shader**, by height (Area18's
   «no natural light» below, Coruscant, Kowloon's tubes; the research of the
   tactile slice, rules 1 and 7):
   - *the depths*, below the zero level of the city: only sparse cold tubes;
   - *the plaza*, from the zero level up 320 m: warm, dense windows, and a
     band of shop windows every 60 m of height — streets in tiers;
   - *the top*, above: cold, far and sparse.
   The haze below the zero level stays.
2. **The level number at every lift and platform**, large, in amber: level
   = height above the ground / 3.5 m — the hab 160, the hub 91, the
   spaceport 69, the repair floor 51, the hangars 43.
3. **A giant overhead**: a freighter of 670 m crosses the city every 240 s,
   1.1 km up, south of the spaceport, its running lights blinking; it crosses
   the canyon before the hab window about 8 s into the day.

Not yet: walkable streets and bridges of the plaza tier, the three layers of
traffic, transit between tiers, the shadow and the rumble of the giant (with
the sound step).

## Later

2026-12-16, the third wave of the tactile slice: **the plaza of level 91.**
From platform 1 of the hub the way crosses both tracks at their south end (the
car's tail stops at −50, so nothing runs there), goes through a passage of 46 m
in the tower and comes out on a deck of 38 × 30 m on the west face, 320 m over
the zero level, the top of the plaza tier: four kiosks with lit fronts, benches
to the view over the canyon, planters, lamp posts, a glass rail, people
standing and walking. It is lit by its own glowing things, no new lamps. On
the map of every scale and in the teleport of `?debug`. Still not yet: the
bridges to other blocks, the three layers of traffic, transit between tiers.

## Evidence

Pictures in Chromium (headless): the view from the hab window over the tiers,
the canyon down to the warm plaza, the freighter in the canyon, «УРОВЕНЬ 91»
at the hub and «УРОВЕНЬ 43» in hangar 12. The route bot plays the day.

## Sources

- Star Citizen wiki, Area 18 (tiers, the municipal works below),
  https://starcitizen.tools/Area_18
- Coruscant's level 1313, https://www.starwars.com/databank/level-1313
- The research of the tactile slice, «город и Star Citizen», rules 1–9
  (https://claude.ai/artifact/HjsXe46VV1U9C4Rz4owe6d)
