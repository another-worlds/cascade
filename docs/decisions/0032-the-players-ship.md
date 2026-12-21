# 0032. The player's ship: «Стриж» СТ-20, of the Drake Cutter's class (Корабль игрока)

Status: superseded by [ADR 0053](0053-the-strizh-is-rebuilt-with-the-first-day.md),
2026-12-21 (Alex: «Сносим и „Стриж“»). Accepted 2026-12-15. Product decision by Alex, 15 December, passed on
by the Claude session that holds the vision: «Давай максимально скопируем
корабль с Drake Cutter», and his «да» to keeping the look and the name our
own. Technical choices by Claude. Answers question 1 of the
[vision review](../research/2026-12-15-vision-review.md).

## Context

The greybox had three different player ships: about 8 × 3 m in the game
design, S-12 of 12 m in booth Б-12 of «Первый день», and «Кайра» of 28 m in
Hangar T-3 (ADR 0027). Alex chose one: as close as possible to Star
Citizen's Drake Cutter, a small first ship.

## Decision

1. **Class and size from the Cutter, the look and the name ours.** The
   Cutter is 20 m long, 13 m wide and 6 m high, a small ship for one pilot,
   with a bunk and a shower and 4 SCU of cargo (starcitizen.tools, «Cutter»).
   «Стриж» СТ-20 is 20 m from the exhaust to the nose, 13 m over the wings,
   6 m to the top of the fin, with a pilot's seat and a jump seat, a bunk and
   a shower, and a hold of four 1 SCU containers (1.25 m cubes). It is not a
   copy of the Cutter's hull: a one-to-one copy of another company's ship
   would be a problem of rights, and the vision keeps «корабль у нас свой».
2. **Layout, aft to nose:** a ramp of 5.6 m, the hold, the living room
   (bunk and shower to port, lockers and the systems alcove with the breaker
   panel to starboard), the cockpit. The power module bay behind the service
   hatch on the starboard pod is where it was in «Кайра», so both service
   jobs of Hangar T-3 work unchanged.
3. **First in Hangar T-3**, where it replaces «Кайра». When the hall joins
   the world of «Первый день» (next step), «Стриж» replaces S-12 there too,
   and the flight to ST-400 (ADR 0031) flies it.

## Evidence

`hangar-check.mjs` plays both jobs of the hall on the new ship (the field
swap, the bench repair), and `hangar.browser.mjs` keeps pictures of the hall,
the ramp into the hold and the cockpit.

## Sources

- Star Citizen wiki, «Cutter»: length 20 m, beam 13 m, height 6 m, small,
  crew 1, one bed and a shower, 4 SCU, https://starcitizen.tools/Cutter
