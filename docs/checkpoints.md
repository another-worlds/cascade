# Сейчас и вехи (Now and checkpoints)

Status: живая страница, 2026-12-22. Сверху то, что происходит сейчас: план,
работа, что ждёт Лёшу и Мишу, что агент решил сам. Ниже вехи.

## Сейчас

**План:** [MVP, версия 3](plans/mvp-minimum.md). «Первый день» и «Стриж» сносим
и делаем заново (Лёша, 20–21 декабря): по ним не строим и образцом не берём.
[Видение](vision.md) читают перед любой игровой задачей.

### В работе

| Что | Где | Состояние |
| --- | --- | --- |
| 13 ТЗ на MVP от Codex | [#118](https://github.com/another-worlds/cascade/pull/118) | источник; переработаны в [одну историю и 13 коротких ТЗ](tasks/mvp/README.md) по просьбе Лёши от 22 декабря |
| Разбор ТЗ и ПВ: что из библиотеки действует для MVP ([ПВ-046](research/2026-12-22-what-holds-for-the-mvp.md)) и [переработанные ТЗ](tasks/mvp/README.md) | [#131](https://github.com/another-worlds/cascade/pull/131) | ждёт ОК Лёши и Миши |
| [Визуальная цель](design/visual-target.md) (как выглядят города и станции) по находкам и референсам Лёши и [ПВ-048](research/2026-12-22-city-without-ground.md) (референсы города без земли) | [#136](https://github.com/another-worlds/cascade/pull/136), поверх #131 | ждёт ОК Лёши и Миши |
| Обзор исследований Codex и ADR 0053: новый корабль вместо «Стрижа» | [#125](https://github.com/another-worlds/cascade/pull/125) | черновик |
| Исследования ПВ-040…045: модели, сервер, глубина, сеансы, экономика, изобретения | #119–#124 | черновики |

Срезы Миши (#78, #96, #97, #99, #108) живут в его ветках и сюда не сливаются.

### Ждёт Лёшу

Не больше 10 строк. Решённая строка уходит отсюда в документ, где она действует.

| № | Вопрос | Совет агента |
| --- | --- | --- |
| 1 | ОК на [переработанные ТЗ](tasks/mvp/README.md) ([#131](https://github.com/another-worlds/cascade/pull/131)) и ADR 0053 [#125](https://github.com/another-worlds/cascade/pull/125) (нужен и Миша) | история «Два ящика» Лёше подходит; #131 он сольёт позже, сначала посмотрит, как внесены плата доставщику и страховка корабля ([ТЗ 02](tasks/mvp/02-first-delivery.md), [ТЗ 12](tasks/mvp/12-home-and-death.md)). #118 не сливать, держать источником |
| 2 | Переходим ли в MVP на постоянный общий сервер? (ПВ-041, [#120](https://github.com/another-worlds/cascade/pull/120); нужен и Миша) | решать, когда первые шаги истории пройдёт один человек: сервер стоит денег и работы, а без него не проверить общий мир |
| 3 | Пираты с интердикторами: только НПЦ или игроки тоже? | начать с НПЦ |
| 4 | Можно ли в крафте собрать схему, которой нет среди готовых? (ТЗ 06) | да, из известных типов соединений |
| 5 | Предложения, открытые с 15 декабря: экономика на маршрутах [#16](https://github.com/another-worlds/cascade/pull/16), стратегический уровень [#44](https://github.com/another-worlds/cascade/pull/44), средний уровень [#67](https://github.com/another-worlds/cascade/pull/67) | идеи в [бэклог](plans/backlog.md), PR закрыть |
| 6 | Снимаем ли серое с города и с города внутри кольца? ADR 0052 разрешил цвет только планете, спутнику, поясу и станции, какими их видно из полёта | да, но только для двух кадров-целей: город и кольцо. На дымке и ночи держится всё их впечатление. Остальное до первой остановки серое, кроме кадра дока, как советует аудит трёх лидов (#134); форму сначала проверяем на серой модели |

### Ждёт Мишу

| № | Вопрос | Совет агента |
| --- | --- | --- |
| 1 | Что требует двух ОК? Сейчас требует всё. Предложено: видение, правила и код; статусы и индексы агент сливает сам. Лёша ответил на обзор целиком, но об этом пункте отдельно не писал | принять; до ответа Миши правило прежнее |
| 2 | ОК на переработанные ТЗ и ADR 0053: строка 1 таблицы Лёши | сначала ADR 0053, потом ТЗ |
| 3 | Постоянный общий сервер в MVP: строка 2 таблицы Лёши | решать, когда первые шаги истории пройдёт один человек |
| 4 | В городе нет машин и земли ([визуальная цель](design/visual-target.md), Лёша, 22 декабря), а в твоих записях М-27 — «машина, на которой можно ездить по городу» и трамвай по дороге | трамвай остаётся, машина — у фронтира и аванпостов; скажи, согласен ли |

#### Мише: что изменилось в документах 22 декабря и почему

Агенту: перескажи это Мише своими словами при первой работе с ним, до задачи, и
спроси, что непонятно и с чем он не согласен. Возражение запиши сюда, в «Ждёт
Лёшу». Если он уже это слышал, не повторяй. Потом убери этот раздел и абзац о нём в `AGENTS.md` своим следующим PR.

**Почему взялись.** Лёша попросил обзор документов: вы двое тратили на них много
внимания, агенты читали много лишнего, а видения не было даже в списке
обязательного чтения. Устаревшие задания лежали рядом с действующими, и агент мог
взять за образец любое. Лёша согласился с обзором, и три PR слиты 22 декабря
([#127](https://github.com/another-worlds/cascade/pull/127), [#129](https://github.com/another-worlds/cascade/pull/129), [#130](https://github.com/another-worlds/cascade/pull/130)).

| Что изменилось | Почему | Что это значит для тебя |
| --- | --- | --- |
| [Видение](vision.md) — одна страница: пять столпов и принципы. Её читают перед любой игровой задачей | раньше агент мог сделать всю работу, не открыв видение | твой Claude тоже сверяется со столпами; спорить с ними можно и нужно, через PR в видение |
| План один: [MVP, версия 3](plans/mvp-minimum.md). «Первый день» и «Стриж» сносим | решение Лёши 20–21 декабря; по снесённой сцене продолжали бы строить | твой срез живёт как жил, в своей ветке |
| Этап первого дня и реестр ввода видения закрыты, закрыл Лёша | реестр собирал находки для сцены, которой не будет | ВВ-001 (строка «Сейчас» у места работы) в архиве, но идея годится для ремонта в MVP. Новую находку из среза предлагай PR в видение или план: что внести, на чём основано, скриншот |
| Эта страница, «Сейчас»: что в работе, что ждёт Лёшу и тебя | статусы были разбросаны по веткам и заданиям | твои вопросы — в таблице выше, искать их больше нигде не надо |
| Мелочи продукта агент решает сам по столпам и пишет в «Решено агентом» | в каждом ТЗ копились мелкие вопросы | не нравится решение — скажи «нет» и номер |
| Закрытый документ удаляют, полный текст остаётся в истории git ([ADR 0055](decisions/0055-closed-documents-live-in-git.md)) | старое находилось поиском и спорило с новым | ничего не пропало: ссылка на историю стоит там, где документ был нужен |

**Что не изменилось.** Срезы не сливаются, код для `main` пишется заново по
видению, в `main` агент сливает только после ОК Лёши и твоего.

### Решено агентом

Мелочи продукта агент решает по столпам видения и пишет сюда. Не согласен —
скажи «нет» и номер. Лёше уходит то, что спорит с видением или трудно отменить.

| № | Что решено | Почему | Где |
| --- | --- | --- | --- |
| 1 | Аванпостов 6–8 (среднюю безопасность города на спутнике Лёша подтвердил 22 декабря) | хватает на 3 типа | [план](plans/mvp-minimum.md) |
| 2 | При обрыве связи тело, корабль и груз остаются в мире | мир не останавливается; из боя нельзя выйти, выдернув провод | [план](plans/mvp-minimum.md) |
| 3 | Планета 1 000 км, спутник 300 км в 60 000 км | масштаб Star Citizen | [ADR 0052](decisions/0052-the-planet-in-colour-at-star-citizen-scale.md) |
| 4 | «Все три» пути к кораблю идут ступенями: начальный, его оснащение, аренда. Ранг у компании даёт контракты, но корабль не запрещает | принцип видения о ранге | [ревью ТЗ](tasks/2026-12-20-mvp-specs-review.md) |
| 5 | Прохождение новичком (#48) и бюджет кадра у Лёши (#49) проверяем на MVP, а не на старой сцене | сцена сносится | [грейбокс](plans/greybox-end.md) |
| 6 | Критерии «Когда MVP готов» | список Кодекса, числа агента | [план](plans/mvp-minimum.md) |
| 7 | Диспетчером становятся, взяв смену у станции или завода: это такой же контракт, доверие компании даёт пост побольше | в видении нет входа в эту работу, а ранг не должен запрещать | [ТЗ 08](tasks/mvp/08-dispatcher.md) |
| 8 | Спутник наблюдения держит исследовательский аванпост: захватили аванпост — рядом никто не смотрит | закон, перехват и бой связаны одной вещью (столп 1) | [ТЗ 09](tasks/mvp/09-law-and-help.md) |
| 9 | Страховая — компания со своим счётом и запасом кораблей; выдала новый корабль — старый стал её. Счёт пуст — она же оплачивает новое тело | корабль и деньги не берутся из воздуха (столп 4) | [ТЗ 12](tasks/mvp/12-home-and-death.md) |
| 10 | Правила облика городов не касаются фронтира и аванпостов: там низкие постройки и малые машины | Лёша говорил о городах и станции; в Pyro так же | [визуальная цель](design/visual-target.md) |
| 11 | Город внутри кольца стоит на внешней стене и загибается вверх; ночь там постоянная; неон только в кольце; поезд идёт под потолком | так на картинке Лёши; круг видно, а пешком он 3 км | [визуальная цель](design/visual-target.md) |
| 12 | Башни и горящие окна в кольце станции можно, в городах нельзя | «никаких пятиэтажек» и «осторожнее с окнами» Лёша сказал о городах, а на его картинке кольца башни есть | [визуальная цель](design/visual-target.md) |
| 13 | Палитра и свет пяти мест | в документах их не было, просил аудит трёх лидов (#134) | [визуальная цель](design/visual-target.md) |

# Вехи (Checkpoints)

Status words: **done**, **next**, **later**, **decision needed**.

Each checkpoint ends with something that outside people can see.

## Track 3: simulation in 2D (full architecture, little content)

The 2D view is a window into the core, for debugging and showings. It is not
a separate game (ADR 0009).

| # | Checkpoint | Status | What to show |
| --- | --- | --- | --- |
| 3.1 | Collapse and expand keep dry mass, water and energy exact. 10 000 cycles change nothing. Any history gives the same world, whatever was expanded and when. | **done**, 2026-12-08, on the demo farm (10 kinds, 18 nodes, 4 levels) | `cargo run --example water_farm` in a terminal. A visual version comes with 3.3 |
| 3.2 | The wave upward: a part change moves the ratings, then the prices in the settlement | **done**, 2026-12-09, on a settlement of 120 farms, a city core and ice haulers (ADR 0007) | `cargo run --release --example water_market`: one 98 % membrane lowers the water price; the same design on every farm makes water 43 % cheaper. A visual version comes with 3.3 |
| 3.3 | 2D view in a browser: zoom from a part to the star system, with a link to share | **next**. The first screen is done, 2026-12-09: the settlement, from one membrane up to the water price, on the real core in WebAssembly. Still to do: zoom above the settlement | The page «Ферма и рынок»: https://claude.ai/artifact/Enm1hsNjGJ8GxJoZfvj3NX (private until shared). Build: `sh apps/sim2d/build.sh` |
| 3.4 | Three axes in one world: things, places, people and power | later | |
| 3.5 | Time and haulage: a clock, loads on the road, a price with inertia, higher actors who change their goals. A repair is a small, late push | **done**, 2026-12-10 (ADR 0008), in main after Alex's go | `cargo run --release --example water_time`; the page `apps/sim2d/time.html` «Ферма и рынок: время и перевозки» |

## Stage 1: the grey prototype

The first stage shown to the investor on 11 Dec 2026: checkpoints 1.0 and
2.1–2.5, then a playtest with five players. Target: 3 months from the start,
8 weeks of work and 4 weeks of reserve.

| Weeks | Checkpoints |
| --- | --- |
| 1 | 1.0 the test bench; the greybox in the browser on the core (ADR 0010). **Done** on 11 Dec: 2.1 |
| 2 | 2.1 the metrics gym |
| 3–4 | 2.2 the kit of grey modules, 2.3 the port |
| 5–6 | 2.4 the seamless zoom |
| 7–8 | 2.5 the first minute |
| 9–12 | reserve, builds for showings, the playtest, fixes |

## Track 1: foundation (scale)

| # | Checkpoint | Status |
| --- | --- | --- |
| 1.0 | One test bench: each module alone, and all together with headless bots under load. Invariants every tick, the same inputs give the same world, time budgets fail CI (ADR 0009) | next |
| 1.1 | Two servers pass write authority for one entity without loss | later |
| 1.2 | Regions split and merge by load | later |
| 1.3 | Under load, time slows down before a region splits | later |

## Track 2: the game in grey 3D

The main project. First a greybox without art, connected to the real core;
art comes after the grey works (ADR 0009). The greybox runs in the browser on
three.js; Godot stays an option for the full client (ADR 0010). Since
2026-12-22 the plan is the MVP (top of this page): 2.2, 2.3 and 2.5 come through
it, not as separate stages.

| # | Checkpoint | Status |
| --- | --- | --- |
| 2.0 | Choose the engine for the scene | **done**, 2026-12-09: Godot 4 (ADR 0006). 2026-12-11: the greybox stage runs in the browser on three.js (ADR 0010) |
| 2.1 | A metrics gym: human scale, doors, stairs, walk and jump. Double precision. Passports come from the core | **done**, 2026-12-11 (ADR 0010): a workshop 120 m up in a city to the horizon, a test hall, the purifier from the real core opens into parts; six metric tests pass in a headless browser. The page «Серый прототип Каскада»: https://claude.ai/artifact/3FUZJDkr8v7kZtT84JHfLb (private until shared). Build: `sh apps/greybox/build.sh` |
| 2.2 | A kit of grey standard modules on one grid, each a kind with a passport | next, through the MVP. Ahead of plan: the tutorial scene «Первый день» in three versions, 11–12 Dec (ADR 0012, 0013, 0014), now being torn down. The page: https://claude.ai/artifact/M54yaZ7kHkvvd3E28e8kRo |
| 2.3 | A port assembled from the kit | later |
| 2.4 | A seamless zoom from first person to the settlement view and back | **stage А done**, closed by Alex on 2026-12-15 (PRs #18–#39, #43): the whole loop in one world on the core, from the hab to station ST-400 and back, checked by the route bot in CI; the interface on devices (BODY-3), the frame budget confirmed and enforced. Then the day flew «Стриж» from Hangar Т-3 (#87–#92, ADR 0041–0046), and Alex's rulings on daily work went in (#100–#105, ADR 0047, 0049, 0050). The scene is being torn down; stage Б comes through the MVP. What it proved: [plans/greybox-end.md](plans/greybox-end.md). Page: https://another-worlds.github.io/cascade/greybox/ |
| 2.5 | The first minute: wake up, take apart the first thing | later |

## Next steps for the core

- Ratings that also go top-down, so that a planet need not make its parts
  to know its passport.
- A fact that settles long `pending` lists of nodes that stay collapsed.
- A faster `World::apply` that does not copy the tree.
- Bounds on prices, and prices for more goods than water.
- A cost map for balance: outer and inner costs in one unit (ADR 0011).
