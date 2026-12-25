# ПВ-075. Which sizes of ships a city's hangar has to take (Какие размеры кораблей должен принять ангар города)

Status: draft, 2026-12-25.

| Field | Value |
| --- | --- |
| ID | ПВ-075 |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | before the slit is built |
| Kept by | the hangars' session, branch `claude/2026-12-25-hangar-slit` |
| Domain | play |
| Also | tech |
| Links | [the slit](../design/hangar-slit/README.md): widths of doors, lanes and lifts come from here |

## Question

Лёша: «Размерность […] от маленького, типа нашего стрижа, до самого большого […] Star Citizen за основу».

## Conclusion in one line

Для щели берём **четыре размера ячейки на шесть классов Star Citizen**, S, M, L и XL до 243 × 127 м, а гигантов длиннее 260 м
оставляем станции «Ворота»: в щель шириной 160 м они не входят ни через шлюз, ни на лифт.

## Ships

Длина × ширина × высота, метры; масса, тонны. Всё из [вики Star Citizen](https://starcitizen.tools/), прочитано 2026-12-25. Это вики
игроков, не студия. Высота и ширина даны «в полёте»; на опорах корабль может быть другим.

| Класс | Корабли | Наша ячейка |
| --- | --- | --- |
| S1 | [M50](https://starcitizen.tools/M50) 11,5 × 11 × 3; [Pisces](https://starcitizen.tools/C8X_Pisces) 13 × 10 × 3,3 | S |
| S2 | [Arrow](https://starcitizen.tools/Arrow) 16 × 12 × 4; [Gladius](https://starcitizen.tools/Gladius) 20 × 17 × 5,5; [Cutter](https://starcitizen.tools/Cutter) 20 × 13 × 6; [Avenger Titan](https://starcitizen.tools/Avenger_Titan) 20 × 15 × 6,5 | S |
| S3 | [Cutlass Black](https://starcitizen.tools/Cutlass_Black) 37,5 × 26,5 × 11,5; [Freelancer MAX](https://starcitizen.tools/Freelancer_MAX) 38 × 36 × 9,5 | M |
| S4 | [Constellation](https://starcitizen.tools/Constellation_Andromeda) 62 × 26,6 × 16,3; [Corsair](https://starcitizen.tools/Corsair) 55 × 56 (27) × 11; [Mercury](https://starcitizen.tools/Mercury_Star_Runner) 56 × 51 × 16 | M; с размахом больше 40 м в L |
| S5 | [600i](https://starcitizen.tools/600i) 91,5 × 52 × 17; [C2 Hercules](https://starcitizen.tools/C2_Hercules) 94 × 70 × 23; [Hammerhead](https://starcitizen.tools/Hammerhead) 120 × 72 × 16; [Carrack](https://starcitizen.tools/Carrack) 126,5 × 76,5 × 30; [Hull C](https://starcitizen.tools/Hull_C) 125 (90) × 60 (35,5) × 60 (25) | L; Hull C пустой, со сложенной рамой |
| S6 | [Reclaimer](https://starcitizen.tools/Reclaimer) 155 × 118 × 50, 9 510 т; [Polaris](https://starcitizen.tools/Polaris) 166 × 82 × 35, 10 427 т; [890 Jump](https://starcitizen.tools/890_Jump) 210 × 80 × 45, 43 896 т; [Idris-P](https://starcitizen.tools/Idris-P) 243 × 127 × 57,5, 37 854 т | XL |
| крупнее | [Kraken](https://starcitizen.tools/Kraken) 260 × 104 × 60; [Hull E](https://starcitizen.tools/Hull_E) 372 × 104 × 104; [Javelin](https://starcitizen.tools/Javelin) 480 × 198 × 72; [Bengal](https://starcitizen.tools/Bengal) 990 | не берём |

Наш «Стриж» по чертежам города 20 × 13 × 6 м. Он из класса S2, рядом с Cutter.

## Hangars of Star Citizen

| Размер | [Вики](https://starcitizen.tools/Hangar), метры | [Ship Matrix](https://shipmatrix.space/), метры | Корабли | Грузовой лифт |
| --- | --- | --- | --- | --- |
| S | 46 × 46 × 26 | 48 × 48 × 16 | S1, S2 | 1 × S |
| M | 86 × 54 × 35 | 88 × 56 × 18 | S3, S4 | 2 × M |
| L | 158 × 86 × 58 | 160 × 88 × 48 | S5 | 2 × L |
| XL | 302 × 183 × 100 | 300 × 180 × 88 | S6 | 2 × XL |

Две таблицы игроков сходятся в плане и расходятся в высоте. Таблицы от студии мы не нашли; в [заметках к 3.24](https://robertsspaceindustries.com/en/comm-link/Patch-Notes/20087-Star-Citizen-Alpha-3240)
сказано только, что личный ангар велик по самому большому кораблю игрока.

**Зал Лёши** 146 × 58 × 30 м. По плану он близок к L в Star Citizen (158 × 86), хотя корабль в нём S2. «Сам довольно большой внутри»
сходится и по чужой мерке.

## What we take

| What | Why | From | Where | Status |
| --- | --- | --- | --- | --- |
| S до 21 × 34 × 12,5 м, заход носом | помещается наша платформа 19 × 31 | S1, S2 | мачты | proposed |
| M до 64 × 42 × 21 м, заход бортом | самый длинный S4 62 м | S3, S4 | мачты | proposed |
| L до 132 × 84 × 34 м, бортом | самый длинный S5 126,5 м | S5 | большие лифты | proposed |
| XL до 264 × 134 × 62 м, бортом | Idris-P 243 × 127 × 57,5 | S6 | большие лифты | proposed |
| Щель 160 м, средняя полоса 88 | S5 шириной 76,5 идёт, не мешая комнатам у стен; S6 шириной до 127 просит их уйти | Carrack, Idris-P | разрез | proposed |

## What we do not take

| What | Why not | From |
| --- | --- | --- |
| Javelin, Bengal, Hull E | Javelin шириной 198 м не входит в щель 160 м, Hull E длиной 372 м длиннее шлюза (310 м) и лифта (260 м) | вики |
| Один размер ангара на класс | стена из одинаковых дверей | ПВ-074 |

## Open questions

- [ ] Лёше: гиганты длиннее 260 м остаются станции?

## Sources

Ссылки в таблицах. Две ветки форума студии с размерами ангаров открылись только заголовками: [раз](https://robertsspaceindustries.com/spectrum/community/SC/forum/50259/thread/the-current-metrics-for-large-and-medium-hangars-a), [два](https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/galaxy-hangar-size).

## Change log

| Date | Who | Type | What |
| --- | --- | --- | --- |
| 2026-12-25 | сессия ангаров | created | 23 корабля, 4 ангара, наши ячейки |
