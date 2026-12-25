# Сейчас и вехи (Now and checkpoints)

Status: живая страница, 2026-12-26, 03:40. Сверху то, что происходит сейчас: план,
работа, что ждёт Лёшу, что агент решил сам. Ниже вехи.

## Сейчас

**План:** [demo 1.0](plans/demo-1.md). Сначала живая модель мира, из неё истории, потом игра
(Лёша, 25 декабря). Когда demo готово, сказано там же.

**Как работаем:** план держит оркестратор, исполнитель получает ТЗ, в котором есть всё, и план не
читает (Лёша, 26 декабря). Оркестратор сейчас «Cascade Test», ТЗ
лежат в ветке `claude/2026-12-26-sprint`, папка `docs/tasks/sprint/`. Ближайшие
два спринта: к 07:50 и к 14:00 26 декабря.

**[MVP, версия 3](plans/mvp-minimum.md) отложен до конца demo** (Лёша, 24 декабря). Он не закрыт:
слова Лёши о мире и профессиях в силе, а [что из него входит в demo](plans/demo-1.md#что-из-плана-mvp-входит-в-demo),
сказано в новом плане. «Первый день» и «Стриж» сносим, по ним не строим и образцом не берём.
[Видение](vision.md) читают перед любой игровой задачей.

### В работе

Сборки demo в `main` нет, она в ветке геймплея. Работа для игры начинается от свежей ветки геймплея.

| Что | Где | Состояние |
| --- | --- | --- |
| **Геймплей:** общая сборка demo | [ветка](https://github.com/another-worlds/cascade/tree/claude/2026-12-23-gameplay), [#139](https://github.com/another-worlds/cascade/pull/139), стоит на витрине [#133](https://github.com/another-worlds/cascade/pull/133) и сборке [#126](https://github.com/another-worlds/cascade/pull/126) | округ живёт сутки без игрока; поломки и налёты больше не ищут игрока; у водителя есть навигатор, на нём только те, кто называет себя. [Что не сделано](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/plans/gameplay/README.md) |
| **Мир:** экономика и модель от планет до людей | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-world-model/docs/world/README.md) | версия 6.1: шестнадцать мест, рейсы, ток, летопись; сейчас щель ангаров |
| **Арт:** Луна по спросу | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-samples-by-demand/docs/design/moon-by-demand/README.md) | «Рудный-7», вторая версия, Лёше нравится; [что переделать](plans/demo-1.md#играбельные-концы-цепочек): научная фантастика, обжитость, вход, верх, спутники, опасные шахты |
| **Схемы:** общие чертежи, диспетчерские и командные пункты | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-26-ox-signatures/docs/tasks/2026-12-26-schemes-night-handover.md) | готовы сигнатуры «Вола», два места в кабине, лист «Перевала», пост «Кордона», одна минута с шести уровней управления, цех патронов. Суть идёт в игру, вид цеха и зала «Перевала» переделать |
| **Станция:** «Ворота» и «Архипелаг» | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-station-structure/docs/design/main-station/README.md), [#140](https://github.com/another-worlds/cascade/pull/140) | готовы «Поперечная», ров у Е11, кусок города в кольце, пропасть 2394 м. В игру войдёт после своего полного плана |
| **Город:** шесть мест вблизи | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-city-schemes/docs/tasks/2026-12-26-city-places-handover.md) | готовы дверь «Раскола» и рынок, Лёша их ещё не оценил; начаты стена и пост лоцманов. В игру войдёт после своего полного плана |
| **Проверки:** общая страница для роботов, почти вдвое быстрее | [ветка](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-faster-checks/docs/tasks/2026-12-25-faster-checks.md) | готово, ждёт слияния в ветку геймплея |
| **Ангары:** А1 и А2, свой ангар, истории | [ветка сборки](https://github.com/another-worlds/cascade/tree/claude/2026-12-24-rotating-hangars), [передача](https://github.com/another-worlds/cascade/blob/claude/2026-12-25-hangar-stories/docs/tasks/2026-12-25-hangars-handover.md) | сыграны в своей ветке, в общую сборку не влиты; первой идёт история «Домой» |

**Ждут конца demo вместе с MVP:** 13 ТЗ ([#118](https://github.com/another-worlds/cascade/pull/118), [#131](https://github.com/another-worlds/cascade/pull/131)), исследования #119–#124, обзор и ADR 0053
([#125](https://github.com/another-worlds/cascade/pull/125)), каркас ([#137](https://github.com/another-worlds/cascade/pull/137)), вид городов ([#136](https://github.com/another-worlds/cascade/pull/136)). Их не продолжают и не закрывают.

Срезы Миши (#78, #96, #97, #99, #108) живут в его ветках и сюда не сливаются.

### Ждёт Лёшу

Не больше 10 строк. Решённая строка уходит отсюда в документ, где она действует.

| № | Вопрос | Совет агента |
| --- | --- | --- |
| 1 | Годятся ли числа в [«Когда demo готово»](plans/demo-1.md#когда-demo-готово): 4 из 5 новых игроков, час на уровне? | да, поправим после первой игры целиком |
| 2 | Щель вместо колодца в ангарах: строим её в игре? | решить, когда дойдём до «Домой»; до этого остаётся колодец |
| 3 | Влить в общие правила порядок места, вид нашего века и паспорт сигнатур: [#146](https://github.com/another-worlds/cascade/pull/146) | да, после твоего чтения |
| 4 | Сделать общими три правила проверок: случайный игрок, все похожие места, кадры по пути игрока чужими глазами | да, после недели у геймплея и станции |
| 5 | Предложения, открытые с 15 декабря: экономика на маршрутах [#16](https://github.com/another-worlds/cascade/pull/16), стратегический уровень [#44](https://github.com/another-worlds/cascade/pull/44), средний уровень [#67](https://github.com/another-worlds/cascade/pull/67) | идеи в [бэклог](plans/backlog.md), PR закрыть |

**До конца demo не спрашиваем:** постоянный общий сервер (ПВ-041, [#120](https://github.com/another-worlds/cascade/pull/120)); пираты только НПЦ или игроки
тоже; можно ли в крафте собрать схему, которой нет среди готовых (ТЗ 06). Это вопросы MVP.

### Мише: что изменилось в документах 22 декабря и почему

Агенту: перескажи это Мише своими словами при первой работе с ним, до задачи, и
спроси, что непонятно и с чем он не согласен. Возражение запиши в «Ждёт
Лёшу» выше. Если он уже это слышал, не повторяй. Потом убери этот раздел и абзац о нём в `AGENTS.md` своим следующим PR.

**Почему взялись.** Лёша попросил обзор документов: вы двое тратили на них много
внимания, агенты читали много лишнего, а видения не было даже в списке
обязательного чтения. Устаревшие задания лежали рядом с действующими, и агент мог
взять за образец любое. Лёша согласился с обзором, и три PR слиты 22 декабря
([#127](https://github.com/another-worlds/cascade/pull/127), [#129](https://github.com/another-worlds/cascade/pull/129), [#130](https://github.com/another-worlds/cascade/pull/130)).

| Что изменилось | Почему | Что это значит для тебя |
| --- | --- | --- |
| [Видение](vision.md) — одна страница: пять столпов и принципы. Её читают перед любой игровой задачей | раньше агент мог сделать всю работу, не открыв видение | твой Claude тоже сверяется со столпами; спорить с ними можно и нужно, через PR в видение |
| План один: [demo 1.0](plans/demo-1.md), MVP после него. «Первый день» и «Стриж» сносим | решения Лёши 20–25 декабря; по снесённой сцене продолжали бы строить | твой срез живёт как жил, в своей ветке |
| Этап первого дня и реестр ввода видения закрыты, закрыл Лёша | реестр собирал находки для сцены, которой не будет | ВВ-001 (строка «Сейчас» у места работы) в архиве, но идея годится для ремонта в MVP. Новую находку из среза предлагай PR в видение или план: что внести, на чём основано, скриншот |
| Эта страница, «Сейчас»: что в работе и что ждёт Лёшу | статусы были разбросаны по веткам и заданиям | искать их больше нигде не надо |
| Мелочи продукта агент решает сам по столпам и пишет в «Решено агентом» | в каждом ТЗ копились мелкие вопросы | не нравится решение — скажи «нет» и номер |
| Закрытый документ удаляют, полный текст остаётся в истории git ([ADR 0055](decisions/0055-closed-documents-live-in-git.md)) | старое находилось поиском и спорило с новым | ничего не пропало: ссылка на историю стоит там, где документ был нужен |

**Что не изменилось.** Срезы не сливаются, код для `main` пишется заново по
видению.

**Что изменилось 23 декабря.** В `main` агент сливает после ОК Лёши
([CONTRIBUTING.md](../CONTRIBUTING.md)).

### Решено агентом

Мелочи продукта агент решает по столпам видения и пишет сюда. Не согласен —
скажи «нет» и номер. Лёше уходит то, что спорит с видением или трудно отменить.

| № | Что решено | Почему | Где |
| --- | --- | --- | --- |
| 1 | Поселение на спутнике — средняя безопасность; аванпостов 6–8 | как у станции пояса; хватает на 3 типа | [план](plans/mvp-minimum.md) |
| 2 | При обрыве связи тело, корабль и груз остаются в мире | мир не останавливается; из боя нельзя выйти, выдернув провод | [план](plans/mvp-minimum.md) |
| 3 | Планета 1 000 км, спутник 300 км в 60 000 км | масштаб Star Citizen | [ADR 0052](decisions/0052-the-planet-in-colour-at-star-citizen-scale.md) |
| 4 | «Все три» пути к кораблю идут ступенями: начальный, его оснащение, аренда. Ранг у компании даёт контракты, но корабль не запрещает | принцип видения о ранге | [ревью ТЗ](tasks/2026-12-20-mvp-specs-review.md) |
| 5 | Прохождение новичком (#48) и бюджет кадра у Лёши (#49) проверяем на MVP, а не на старой сцене | сцена сносится | [грейбокс](plans/greybox-end.md) |
| 6 | Критерии «Когда MVP готов» | список Кодекса, числа агента | [план](plans/mvp-minimum.md) |
| 7 | «Помощник на день»: 120 кр, кейс механика остаётся игроку, карточка живёт в крышке, застрявшему намекают наклейка и строка ноутбука | чинить учит человек, а не табличка | [решение 0103 геймплея](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/decisions/0103-a-person-teaches-by-questions.md) |
| 8 | Ремонтник: выезд 20 кр, 6 кр за километр, работа 20 кр и деталь; на полке гаража по 2 запасных, ящик деталей даёт 6 | цена названа до согласия; материалы что-то значат | [решение 0106 геймплея](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/decisions/0106-a-repairman-on-call-and-a-shelf-that-empties.md) |
| 9 | Поломки на дороге: около тринадцати в час на весь округ (до 26 декабря было около шести), плата 55 кр, 8 кр за километр и цена детали, скрутка — треть; гараж едет через 7 минут | грузовики настоящие, мир не ждёт игрока | [решение 0107 геймплея](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/decisions/0107-trucks-break-down-and-the-player-mends-them.md) |
| 10 | Выгнать водителя: руками — нападение, под оружием — угроза, он свидетель; вооружённые не выходят; грузовик возвращается хозяину, когда его бросили | его слова «вытащить NPC из кабины», строгость предложил агент | [решение 0109 геймплея](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/decisions/0109-a-driver-put-out-of-his-cab.md) |
| 11 | Темп огня: карабин 600, «Оса» 1100, пушка «Рыси» 600, багги 900, судно 800 в минуту | его слова «от 600 до 1100»; урон за секунду почти прежний | [план геймплея](https://github.com/another-worlds/cascade/blob/claude/2026-12-23-gameplay/docs/plans/gameplay/README.md) |
| 12 | План MVP не закрыт, а отложен до конца demo | Лёша сказал вернуться к MVP после demo; в плане его слова о мире, которых нет больше нигде | [план demo](plans/demo-1.md#что-из-плана-mvp-входит-в-demo) |

Остальные решения сборки, витрины и геймплея живут в ветке геймплея, последний номер 0112, а 0108 занят дважды.
Прежде чем взять новый номер, сверься с ней.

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
2026-12-26 the plan is demo 1.0 and the MVP comes after it (top of this page):
2.2, 2.3 and 2.5 come through them, not as separate stages.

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
