# 0050. Install profiles per bay (Профили установки у отсеков)

Status: accepted, 2026-12-16. Author: Claude. Product basis: Alex, the vision's decision 10.3: «Профиль установки у
каждого отсека, данными. Центр: силовой луч или «вынул-вставил», автозащёлка, секунды. Обычный порт: тележка на
защёлке, направляющая, магнитный довод примерно с 15 см, автофиксация, без болтов. Фронтир: болты, кран, точный
допуск; здесь сложность. Условия (нестандартный модуль, повреждённый отсек, невесомость) поднимают профиль на
ступень. Первый день: профиль обычного порта. Убрать 6 болтов, рубильник заменить автоотключением питания при
открытии люка, допуск 3,5 см/3,5° заменить доводом. Ручной вариант оставить как профиль фронтира.»

## Context

ADR 0043 made the swap of the slice: six bolts, a breaker in two movements, the connector and the fixator by
hand, an exact tolerance of the guides. Alex's decision 10 asks the everyday work with standard parts to be quick
and plain, and the hard work to live elsewhere.

## Decision

1. **A profile per bay, as data** (`BAY_PROFILES`): the bay of «Стриж» is an ordinary port. A hall keeps its
   bay's profile (`bay_profile`) and two hard conditions (`bay_damaged`, `zero_g`); a part is standard or not
   (`standard`). The profile now (`Hall::profile`) is the bay's, a step higher (hub → port → frontier) when the
   bay is damaged, there is no gravity, or a non-standard module is in the bed or on the cart at its hatch.
2. **The port** (the first day):
   - the hatch panel sits on quick latches: no bolts (they are not drawn and do not turn);
   - opening the hatch cuts the bay's power by itself, closing it brings it back (`Hall::powered`: the bus and
     a closed hatch); the breaker stays in the systems room but is not part of the swap;
   - the module still goes along the rollers from the latched cart by hand, but the guide takes it as it
     comes (no tolerance) and over the last 15 cm (`PULL_MM`) the bay's magnets pull it into the bed, fix it
     and mate its connector; going out, the bed lets it go by itself;
   - the fixator and the connector are not worked by hand (the act is refused with why).
3. **The frontier** is the manual swap of ADR 0043, unchanged: the bolts, the breaker, the connector and the
   fixator by hand, the guides' exact 35 mm and 3.5°. There is no crane yet: it stays deferred.
4. **The hub**: the module goes between the latched cart and the bed in one act (a beam, «out and in»), fixed
   and connected at once.
5. The mechanic (ADR 0046) works the port's steps.
6. A non-standard module is never «all is well» (ADR 0047): with one in the bay the ship asks for the check
   (vision 10.1: «стандартные модули»).

## Evidence

Hall tests: at a port the hatch bolts are refused, opening the hatch cuts the power and closing brings it back,
the bed lets the module go, a module 6 cm off and turned 5° goes in, the magnets take it from 15 cm and fix and
connect it; a damaged bay is the frontier and the manual swap plays there (replayed from the same bay); no gravity
or a non-standard module raise the profile; a hub beams the module out and in. The hall's check plays the port's
swap (121 s, 108 commands, against 185 s and 136 before) and then the frontier's in a damaged bay; the route bot
plays the day with the port's swap and with the mechanic.
