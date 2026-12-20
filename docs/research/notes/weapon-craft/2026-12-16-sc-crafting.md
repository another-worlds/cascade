# Star Citizen: крафт оружия, верстаки, FPS- и корабельное оружие (референс для Cascade)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/weapon-craft/research/sc-crafting.md`. Research notes behind ПВ-022. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Star Citizen: крафт оружия, верстаки, FPS- и корабельное оружие (референс для Cascade) (полный текст)

Исследование: 2026-12-16. Все факты ниже взяты со страниц, которые были открыты в этот день (ссылки рядом). Поисковые сниппеты как источник не использовались.

Метки веса источника:
- **[CIG]** слова разработчиков (Comm-Link, патчноуты, официальные гайды, цитаты дизайнеров в прессе)
- **[обзор]** пресса и блоги
- **[игроки]** форумы, комьюнити-хаб, фан-инструменты
- **[вики]** фанатская вики (starcitizen.tools, api.star-citizen.wiki, теоретически данные из игровых файлов)
- **[не проверено]** не удалось подтвердить вторым источником или открыть первоисточник
- **[вывод]** мой вывод, не факт

Важная оговорка про даты: зеркало api.star-citizen.wiki у многих старых Comm-Link показывает в метаданных дату 2026-05-25. Это дата импорта в зеркало, а не публикации: например, пост «This Week in Star Citizen» там помечен 2026-05-25, а в тексте стоит 13 октября 2025. Ниже я указываю дату из текста там, где она есть.

---

## 0. Короткая сводка

- Крафт в Star Citizen вышел в Alpha 4.7 (релиз 2026-03-25). Первая волна: FPS-оружие и броня. В Alpha 4.8 (май 2026) в пул чертежей добавили корабельное оружие и компоненты.
- Схема: **чертёж (blueprint) + материалы с качеством 0–1000 + машина-фабрикатор → предмет с плавающими статами**. Чертёж не расходуется, он привязан к аккаунту и пережил вайп 4.8.
- Единственная живая машина сейчас: **RediMake Item Fabricator** (KE Group), Size 1, 5 × 2,5 × 2,5 м, 16 SCU, ~95–100 тыс. aUEC. Её покупают в магазине, ставят в ангар или на грузовую решётку корабля, двигают тракторным лучом.
- У каждого чертежа 2–4 **слота материалов** с говорящими именами: у баллистической винтовки Frame / Stock / Barrel, у лазерного пистолета Frame / Wiring / Lenses, у корабельного лазерного репитера Reinforced Frame / Emitter / Thermal Sink, у дисторшн-репитера Radiator / Distorter Unit. Каждый слот двигает свои статы.
- Прирост от качества сейчас маленький: от десятых долей процента до нескольких процентов. Время крафта растёт с размером: пистолет 1,5 мин, винтовка 2,5–3 мин, корабельный S3 28 мин, S5 1 ч 26 мин, S6 2 ч 31 мин.
- По плану (CitizenCon 2954 и официальный гайд 4.7): исследование чертежей до **Tier 3** для предметов и **Tier 5** для кораблей, износ предметов с потерей максимальной функциональности после каждого ремонта, катализаторы, типы фабрикаторов (еда, медицина, строительный ангарного размера для кораблей, сальваж), торговля чертежами через одноразовые датапады.

---

## 1. Система крафта Star Citizen

### 1.1 История анонсов

**CitizenCon 2953 (октябрь 2023).** В показе была стройка баз: земельные участки, чертежи, материалы, режим строительства и пути апгрейда зданий. Отдельно про крафт оружия обзор TechRaptor ничего не пишет. Разработку стройки баз планировали начать в Q1 2024.
- TechRaptor, без даты и автора на странице [обзор]: https://techraptor.net/gaming/news/star-citizen-reveals-tons-of-impressive-gameplay-upcoming-features-including-base
- По вики, на CitizenCon 2953 сказали, что Galaxy с модулем стройки сможет возводить структуры до Large [вики]: https://starcitizen.tools/RSI_Galaxy

**CitizenCon 2954 (19–20 октября 2024, Манчестер).** Панель «Crafting Your Home», 20 октября в 10:00. Это главный дизайнерский показ полной системы крафта.
- Список панелей и ссылки на YouTube [вики]: https://starcitizen.tools/Citizencon_2024. Панель: https://www.youtube.com/watch?v=AmwKD_flLmw, соседняя «Captains of Industry» про корабли для стройки: https://www.youtube.com/watch?v=k-mlcAxu53I
- Официальный пересказ CitizenCon 2954 Recap [CIG], https://api.star-citizen.wiki/comm-links/20262 . Цитата: чертежи позволят «craft everything from small decorative items to entire spaceships».
- Подробный разбор панели у Scopique, «CitizenCon 2954 – Crafting Loops», 25.10.2024 [обзор]: https://scopique.com/2024/10/25/citizencon-2954-crafting-loops/
  - Чертёж цифровой, остаётся навсегда, не расходуется. На показе сказали, что его нельзя украсть или передать.
  - Чертёж требует **классы материалов** («a metal», «a plastic»), а конкретный материал выбирает игрок. От выбора материала зависит, какие статы меняются; качество определяет величину.
  - **Исследование** поднимает чертёж на следующий тир. Для него нужен research databank (механику не раскрыли) и время: пример длился около 4,75 суток. Цитата: «Most items can be made in tier 1, 2, or 3, but ships can be crafted up to tier 5». На примерах: пушка T3 с лучшей отдачей, квантовый двигатель T3 с более быстрым спулом.
  - Петля из пяти шагов: Blueprints → Research → Finding Resources → Refining → Item Fabrication.
  - Рефайнинг по чертежам: **primary** материал задаёт качество, **secondary** влияет на количество и время, необязательный **catalyst** ускоряет процесс.
  - Фабрикаторы нужны определённого **размера, типа и тира**. Показали item fabricator, chemical fabricator и nutrition fabricator. Упомянули «massive fabrication hangar», о котором обещали рассказать позже.
  - Продажа крафта: терминалы с доставкой через грузовой лифт или **витрины игроков**, где предмет держат маг-замки до покупки.
- Cybersport.ru, 20.10.2024 [обзор]: https://www.cybersport.ru/tags/games/v-star-citizen-dobaviat-krafting-i-stroitelstvo-baz-sozdat-mozhno-budet-dazhe-korabli-magaziny-i-poseleniia . Пишет, что у предмета три уровня, у кораблей пять, станки стоят в публичных местах и на личных базах, а каждый крафт качает навык своей ветки (например, кулинария или создание оружия). Навыки другие источники не подтверждают **[не проверено]**.
- Сводная инфографика игрока STARMEDIC по панели 2954, черновик от октября 2024 [игроки]: https://robertsspaceindustries.com/community-hub/post/crafting-1-0-and-insurance-charts-wip-66hgi4hTEOfot

**CitizenCon 2955 (CitizenCon Direct, 11 октября 2025, онлайн).** Объявили первую фазу.
- TweakTown, автор Derek, дата на странице не указана [обзор]: https://www.tweaktown.com/news/108262/star-citizens-new-crafting-system-will-focus-on-weapons-and-armor-at-start/index.html
  - Rick Porter (design director) [CIG]: «The first version is primarily going to be FPS items that you can craft--weapons and armor».
  - Declan Holmes (senior systems designer) [CIG] о качестве: «iron ore of the quality that you know will get you the stats that you desire».
  - Jacob Taylor (senior gameplay programmer) [CIG]: «We won't have the new refining crafting system yet». Старый рефайнинг будет просто протаскивать качество в рафинированный материал.
  - Фабрикатор покупают в магазине, возят грузовым лифтом, ставят в ангар, двигают тракторным лучом. Крафт может давать вещи лучше магазинных.
- iXBT.games, 16.10.2025, автор Дмитрий Кривов, пересказ TweakTown [обзор]: https://ixbt.games/en/news/2025/10/16/v-star-citizen-dobaviat-sistemu-krafta-oruzie-i-broniu-mozno-budet-sozdavat-samomu.html
- Пересказ StarZen, 14.10.2025, крафт назван «a foundational change» [игроки]: https://www.starzen.space/t/citizencon-2955-recap-the-next-year-for-star-citizen/29186 . Видео: https://www.youtube.com/watch?v=mzhJRMHrTw8

**Тестирование на EPTU, февраль 2026.** Scopique, 25.02.2026, по записи Space Tomato [обзор]: https://scopique.com/2026/02/25/upcoming-crafting-features-in-star-citizen/
- Материалы из Stanton имели качество около 200, из Pyro 500 и выше.
- Пример: оружие из материалов q200 давало примерно +8 выстрелов на одно нажатие спуска против стока, из q500+ около +32 **[не проверено]**: это пересказ пересказа.
- Фабрикатор в ангаре или на грузовой решётке корабля берёт материалы прямо из хранилища. Отдельно стоящий нужно кормить вручную: «The fabricator can only take 2x 1SCU/1x 2SCU boxes».

### 1.2 Что вышло в игре (Alpha 4.7 → 4.10)

**Alpha 4.7 «Welcome to the Rock», релиз 2026-03-25.**
- Вики-страница патча [вики, цитирует патчноуты CIG]: https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0
  - «Crafting is now available in Star Citizen». «All crafting is done through blueprints».
  - Item Fabricator продают Kel-To и Dumper's Depot в Stanton и магазины при рефайнериях в Pyro. Ставится в ангар или на достаточно большую грузовую решётку корабля. **Перед перемещением тракторным лучом нужно закрыть дверцу.**
  - Слоты материалов показывают, какие статы они меняют. Можно заполнять вручную или авто-заполнением «best/worst». У некоторых слотов есть **минимальный порог качества**.
  - Две очереди, крафт и разборка, плюс вкладка истории.
  - «Quality is preserved when materials are refined». Ниже порога качества некоторые чертежи дают **отрицательные** статы. Одинаковое качество стакается. В Pyro выше шанс на качественные материалы.
- Официальный гайд CIG «Crafting Gameplay Guide», Comm-Link 19652, 26.03.2026 [CIG]: https://api.star-citizen.wiki/comm-links/19652 . Это главный первоисточник.
  - «these resources now have a quality value between 0 and 1000».
  - Выбор: открытые чертежи подсвечены, неоткрытые видны, но не подсвечены. Это витрина «того, что ещё можно найти».
  - Ручной выбор материала сразу меняет показанные статы. Смесь качеств усредняется.
  - Время крафта зависит от размера предмета и от качества. Задания можно ставить в очередь.
  - Разборка: магазинные и лутовые вещи отдают материалы дефолтного качества. Крафтовые отдают материалы **того же качества**, что ушли в предмет, но в меньшем количестве.
  - Планы: датапады (одноразовые, можно продать или подарить до использования), награды за репутацию, NPC-магазины. **Тиры**: «Most items reach Tier 3, vehicles reach Tier 5». Апгрейд требует исследовательских заданий и особого upgrading blueprint, причём скрафтить тир заново эффективнее, чем апгрейдить.
  - **Износ**: «Items will degrade with usage». «Every repair reduces maximum functionality of the item». Чем ниже функциональность, тем чаще отказы. Страховой возврат функциональность не сбрасывает.
  - Купленное за реальные деньги: Tier 1, «Pledge items will never degrade to 0». Владелец получает косметическую раскраску, а чертёж нет. Такие вещи нельзя продавать или разбирать.
  - Типы фабрикаторов в планах: Food, Medical, **Construction (hangar-sized, for spaceships)**, Salvage. Плюс рабочие машины крафта внутри кораблей на их грузовых решётках, катализаторы, отдельное приложение-библиотека чертежей, папки для одного материала разного качества, деление и слияние контейнеров.
  - Источники материалов в планах: сальваж (инопланетные металлы только с инопланетных кораблей), рефайнинг в сплавы (Iron Ore primary + Carbon secondary), добыча с существ, лут, NPC-скупщики, которые платят больше за высокое качество.
- Neowin, 27.03.2026, Pulasthi Ariyasinghe [обзор]: https://www.neowin.net/news/star-citizen-alpha-47-lands-with-an-inventory-rework-crafting-system-and-more/ . Вместе с крафтом вышла переделка инвентаря: две панели (своё и лут), автоопределение ближних хранилищ, drag-and-drop, поиск и фильтры.
- The Impound, 26.03.2026, гайд по 4.7 [обзор]: https://theimpound.com/blogs/guides/star-citizen-alpha-4-7-introduces-crafting

**Star Citizen Live «Inventory and Crafting Q&A», 17.04.2026.** Ведущий Jared Huckaby, Rick Porter, Declan, Torsten. Пересказ The Impound [обзор, со слов CIG]: https://theimpound.com/zh/blogs/%e6%96%b0%e9%97%bb/star-citizen-live-q-a-inventory-crafting . Первоисточник: https://robertsspaceindustries.com/comm-link/transmission/21136-Star-Citizen-Live (не открыт **[не проверено]**).
- В 4.7 около **300 чертежей**, привязанных к миссиям, и около 1000 вариантов окраски.
- Крупные предметы **не помещаются в нынешний фабрикатор**, их будут добавлять поэтапно.
- Поднять качество уже имеющегося материала нельзя. При рефайнинге primary задаёт качество, secondary масштабируется по количеству.
- Тиры: три у большинства предметов, пять у кораблей. На высоких тирах появляются **трейд-оффы**: материал усиливает один стат и ослабляет другой.
- В 4.8 должны были выйти power plants, coolers, shield generators, оружие, компоненты для сальважа, добычи и заправки. У заправочных компонентов разброса статов нет.
- Износ: неподписанный пример Torsten, где силовая установка живёт около 1–1,5 недели активной игры.

**Alpha 4.8, май 2026.** Вайп долгосрочной персистентности, при котором сохранились только заработанные чертежи.
- Патчноуты 4.8, 13.05.2026 [CIG]: https://api.star-citizen.wiki/comm-links/21168 . «Earned blueprints» сохраняются при вайпе. В заправочных миссиях много чертежей насадок.
- Q&A по 4.8, 14.05.2026 [CIG]: https://starcitizen.tools/Comm-Link:Q%26A_-_Alpha_4.8_New_Features_%26_Content . Арбалет UltiFlex Novian открывается для крафта через чертёж из Tactical Strike Groups. «Default bolts are available and can be crafted».
- SCANZ.SPACE, 03.07.2026, GroovyGravy [игроки]: https://scanz.space/news/guides/star-citizen-crafting-guide-redimake-blueprints-and-material-quality . В 4.8 «the blueprint pool expanded to include ship weapons and components». «500 quality is the baseline», примерно равно магазинной версии, а ниже 500 возможны отрицательные изменения.
- StarZen, пересказ SC Live от 16.04.2026 «Ship Component Crafting Is Coming In 4.8!» [игроки]: https://www.starzen.space/t/ship-component-crafting-is-coming-in-4-8-star-citizen-live-breakdown/36044 . Видео: https://www.youtube.com/watch?v=p0o1FGRONm4 . Крафтовые насадки на оружие (глушители, фонари) могут иметь уникальные статы. Датапады дают торговлю чертежами. Уникальные вандуульские материалы будут добываться сальважем.

**Alpha 4.9, релиз 2026-07-15** [вики]: https://starcitizen.tools/Update:Star_Citizen_Alpha_4.9.0 . Цепочка Recco Battaglia даёт эксклюзивные чертежи брони People's Alliance и компонентов Klescher Laser Repeater. Добавлена новая винтовка CQ7.

**Alpha 4.10, релиз 2026-08-26** [вики]: https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0
- Обмен у Wikelo теперь выдаёт **одноразовый чертёж** корабля: его нужно скрафтить в фабрикаторе и отнести к грузовому лифту Wikelo. За броню и оружие игрок теперь получает **постоянный** чертёж.
- Recco Battaglia выдаёт чертежи рудных подов. Siege of Orison выдаёт aUEC, чертежи и скин.
- Исправлен баг, из-за которого крафт съедал весь стак самоцветов.

**Состояние на октябрь–декабрь 2026.**
- EXPcarry, обновлено 15.10.2026, описывает 4.10.2 LIVE [обзор]: https://expcarry.com/star-citizen-crafting-blueprints-guide . Крафтятся FPS-оружие, броня, снаряжение, боеприпасы, насадки, корабельные компоненты (щиты, реакторы, кулеры, квантовые двигатели), корабельное оружие, промышленное оборудование (модули добычи, рудные поды). Стартовые чертежи, например P4-AR, есть у всех. Шкала Q 0–1000. Известный баг 4.10.2: крафтовые статы не видны в инвентаре, пока предмет не экипирован.
- The Impound, 06.10.2026 [обзор]: https://theimpound.com/blogs/guides/star-citizen-crafting-materials-fabricators-october-2026 . В PTU 4.10.2 сильно подняли ёмкость рефайнерий и сделали её data-driven. Крафт целых кораблей через стройку баз пока только в планах.
- Комьюнити-инструмент Blueprint Finder насчитывает 1632 чертежа (в мета-описании 1606) по категориям оружие, броня, боеприпасы, лётные костюмы, корабельное оружие, корабельные компоненты [игроки]: https://robertsspaceindustries.com/community-hub/post/star-citizen-4-8-crafting-blueprint-finder-tool-SsSQGcY04sgXZ
- sc-links.org, обновлено 23.11.2026 [игроки]: https://sc-links.org/crafting/
- Вики-статья «Crafting» пока заглушка [вики]: https://starcitizen.tools/Crafting . Цитата: «Crafting is the primary mean of progression in Star Citizen». Классических уровней персонажа в игре нет, крафт и есть прогрессия.

### 1.3 Машина: RediMake Item Fabricator

Вики [вики, данные игры 4.10.3]: https://starcitizen.tools/RediMake_Item_Fabricator
- Производитель KE Group, Size 1. Размер 5 × 2,5 × 2,5 м (физически 2,947 × 5,133 × 2,448 м), объём 16 SCU.
- Цена 95 001–100 000 aUEC в 23 точках Stanton, Nyx и Pyro. Продать можно за 35 980.
- Порт `S1BaseBuilding_FPSCraftingBench_CargoGrid`. **Внутреннее имя прямо называет его «FPS crafting bench» из семейства base building.**
- По лору это первый промышленный фабрикатор на системе чертежей, позволяющий делать копии брендовых товаров.
- Есть версия «AA Support» (Alliance Aid) за ивент Clearing The Air: https://starcitizen.tools/RediMake_Item_Fabricator_AA_Support
- Категория фабрикаторов [вики]: https://starcitizen.tools/Category:Fabricators . Там фабрикатор описан как «construction vehicle or habitation module».

Корабли-«верстаки» (только концепты и планы):
- **Consolidated Outland Pioneer**, Comm-Link 16200, 27.10.2017 [CIG]: https://robertsspaceindustries.com/en/comm-link/transmission/16200-Consolidated-Outland-Pioneer . «The first mobile construction yard». Внутри «a fully-functioning production line» и «outpost manufacture area» по «Pioneer-compatible design schematics».
- **MISC Starlancer BLD**, анонс на CitizenCon 2954 [вики]: https://starcitizen.tools/Starlancer_BLD . Строительный корабль с дронами, строит структуры «from small to large scales».
- **RSI Galaxy** [вики]: https://starcitizen.tools/RSI_Galaxy . Модули Cargo, Med Bay, Refinery. Модуль производства предметов подтверждён без деталей, Building Module подтверждён в ноябре 2026. Flight-ready в 4.10.3, запуск 13.11.2026.
- Ремонтный корабль Crucible как место крафта в открытых источниках не найден **[не проверено]**.

### 1.4 Конкретные рецепты (данные игры через фан-инструменты)

Все цифры ниже взяты из фан-калькулятора scblueprintfinder [игроки/вики, данные из файлов игры]. «Проекция» означает прирост при качестве, выбранном в калькуляторе по умолчанию.

| Предмет | Класс, размер | Слоты → материал (кол-во) | Что меняет | Время |
|---|---|---|---|---|
| Arclight «Midnight» Pistol (Klaus & Werner) | FPS-пистолет энерг., S1 | Frame → Lindinium 0,02 SCU; Wiring → Copper 0,01 SCU; Lenses → Dolivine 4 ед. | Lenses → урон (+1,15%); Wiring → темп (700→715,6 rpm, +2,23%); Frame → отдача (±6,8%) | 1 мин 30 с |
| P4-AR Rifle (Behring) | FPS-винтовка, баллист. | Frame → Aluminum 0,04; Stock → Hephaestanite 0,02; Barrel → Iron 0,02 | Frame/Stock → отдача; Barrel → импульс и темп | 2 мин 30 с |
| CQ7 Rifle (Behring), Grade 1 | FPS-винтовка буллпап, S2 | Frame → Aluminum 0,06; Stock → Hephaestanite 0,02; Barrel → Iron 0,01 | отдача ±0,2%; импульс ±0,075%; темп ±0,12% | н/д |
| Scalpel Sniper Rifle (Kastak Arms) | FPS-снайперка, S3 | Frame → Taranite 0,06; Stock → Hephaestanite 0,02; Barrel → Iron 0,03; Precision Parts → Hadanite 1 ед. | Barrel +0,42% и Precision Parts +0,52% к урону; Frame +1% и Stock +2,88% к отдаче | 3 мин |
| BRVS Repeater (Behring) | корабельный баллист. репитер, S2 | Reinforced Frame → Borase 0,64; Cycler → Riccite 0,10; Barrel → Titanium 0,32 | Frame → прочность (+1,68%); Cycler и Barrel → урон | 16 мин |
| Attrition-3 Repeater (Hurston) | корабельный лазерный репитер, S3 | Reinforced Frame → Agricium 1,16; Emitter → Hadanite 23 ед.; Thermal Sink → Pressurized Ice 0,46 | Frame → прочность +1,76%; Emitter +0,26% и Thermal Sink +0,61% к урону | 28 мин |
| DR Model-XJ3 (ASD) | корабельный дисторшн-репитер, S3 | Reinforced Frame → Tungsten 1,16; Radiator → Torite 0,58; Distorter Unit → Aphorite 29 ед. | Frame → прочность; Radiator и Distorter → урон | 28 мин |
| NDB-30 (Max Ox) | корабельный нейтронный репитер, S3 | Reinforced Frame → Titanium 1,16; Wiring → Gold 0,40; Radiator → Lindinium 0,23 | Frame → прочность; Wiring и Radiator → урон | 28 мин |
| CF-557 Galdereen (Klaus & Werner) | корабельный лазерный репитер, S5 | Reinforced Frame → Agricium 3,74; Emitter → Hadanite 75; Thermal Sink → Pressurized Ice 1,50 | как у Attrition | 1 ч 26 мин |
| Attrition-6 Repeater (Hurston) | корабельный лазерный репитер, S6 | Reinforced Frame → Agricium 6,74; Emitter → Hadanite 135; Thermal Sink → Pressurized Ice 2,70 | как у Attrition | 2 ч 31 мин |

Ссылки на строки таблицы:
- Arclight: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_klwe_pistol_energy_01_black01/
- P4-AR: EXPcarry (выше)
- CQ7: https://starcitizen.tools/CQ7_Rifle [вики]. Там же разборка: 0,03 Al, 0,01 Hephaestanite, 0,005 Iron, то есть половина входа.
- Scalpel: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_ksar_sniper_ballistic_01/
- BRVS: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_behr_ballisticrepeater_vng_s2/ . «Craftable in data, but no unlock source is known yet».
- Attrition-3: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_hrst_laserrepeater_s3/ . Чертёж даёт миссия InterSec Defense Solutions в Nyx, 17 наград в двух пулах.
- XJ3: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_asad_distortionrepeater_s3/
- NDB-30: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_mxox_neutronrepeater_s3/
- Galdereen: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_klwe_laserrepeater_s5/
- Attrition-6: https://scblueprintfinder.duckdns.org/blueprints/bp_craft_hrst_laserrepeater_s6/ . Чертёж дают контракты Foxwell Enforcement уровня Orange/Red (200–300 rep).

Источники чертежей FPS-оружия на примерах: Arclight даёт Shubin Interstellar за заказы на ручную добычу (10 миссий, пул из 6 наград), Scalpel даёт Headhunters в Pyro (заказные убийства, 25–1200 rep).

**[вывод]** Наблюдения по данным:
1. Слоты названы по **физическим частям оружия**, и этот словарь отличается по типу урона. У баллистики Barrel, Stock, Cycler. У лазера Lenses, Emitter, Thermal Sink. У энергетического пистолета Wiring. У дисторшна Radiator, Distorter Unit. Почти везде есть «Frame» или «Reinforced Frame» → прочность и отдача. Получается готовая грамматика «часть → стат», которую можно взять в Cascade.
2. Материалы по массе масштабируются почти линейно с размером: Agricium 1,16 / 3,74 / 6,74 SCU для S3 / S5 / S6. Время растёт быстрее: 28 / 86 / 151 мин.
3. Процентные приросты в рецептах микроскопические (+0,26…+6,8%). В корабельных рецептах качество почти ничего не решает, это скорее «паспорт мастера», чем мощный буст. Для Cascade, где крафт должен чувствоваться, это анти-пример.
4. Корабельное оружие S5–S6 крафтится в той же Item Fabricator объёмом 16 SCU (S6 требует ≈ 9,4 SCU материалов). Поместится ли туда физически готовая пушка S6, источники не говорят **[не проверено]**.

---

## 2. FPS-оружие Star Citizen

### 2.1 Классы и производители

- Вики-категория личного оружия, 365 страниц [вики]: https://starcitizen.tools/Personal_weapons . Подкатегории: противопехотные мины, огнетушители, гранаты, ножи, ракетные установки, пистолеты, гранатомёты, «shouldered weapons». В названиях страниц есть штурмовые винтовки, LMG, HMG, снайперки, дробовики, SMG, арбалет Novian.
- Типы урона в данных: Physical, Energy, Distortion, Thermal, Biochemical, Stun [вики, модуль данных]: https://starcitizen.tools/Module:Item/WeaponPersonal
- **Behring Applied Technology**: военная классика, все размеры. FPS: CQ7, P4-AR, P8-AR, P6-LR, S-38, P8-SC, FS-9 LMG, FS-9H HMG, BR-2, GP-33 MOD, гранаты, Ship Buster, оптика PT/RF/EE/XDL. Корабельные: пушки M3A…M9A, гатлинги, торпеды, турели [вики]: https://starcitizen.tools/Category:Behring_Applied_Technology
- **Klaus & Werner**: энергетическое оружие с минимумом движущихся частей. Основана в 2893 году бывшим дизайнером Behring Гектором Клаусом. Клаус «believed above all else that simplicity of design would triumph in a combat situation». FPS: Arclight, Gallant, Arrowhead, Demeco. Корабельные: репитеры Bulldog, Badger, Panther, Rhino, Galdereen, Mammoth [вики, лор CIG]: https://starcitizen.tools/Klaus_%26_Werner
- **Kastak Arms**: дешёвая энергетика из Vega (Selene), основана в 2738 году. Бренд «андердога» с агрессивными названиями. Слоган: «There's a reason the Vanduul avoid Vega». Цитата CEO: «These people need affordable guns». Линейка: Coda, Devastator, Karna, Custodian, Scalpel, Ravager-212, Equalizer HMG [вики, лор CIG]: https://starcitizen.tools/Kastak_Arms
- **Apocalypse Arms**: тяжёлое плечевое оружие.
  - **Scourge Railgun**: S5, .937, 24 000 урона, 5 выстрелов в магазине, режим Charge, 24 RPM, 12,05 кг. Первое личное противотехническое оружие (с Alpha 3.0.0). «uses electromagnets to deliver its payload accurately over great distances». В магазинах не продаётся, только лут и NPC, **не крафтится**. Скорость 50 м/с в данных вики выглядит подозрительно **[не проверено]** [вики]: https://starcitizen.tools/Railgun
  - **Animus Missile Launcher**: S5, магазин на 3 ракеты, 2100 м, с Alpha 3.8.0. Только лут, **не крафтится** [вики]: https://starcitizen.tools/Animus_Missile_Launcher
  - **Vendetta HMG** (4.10): питается из рюкзака брони BUL-H4. Тиммейт может перезарядить его тракторным лучом или руками [вики/CIG патчноуты]: https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0
- **Arlington Rifle (HDGW)**, 4.10: рычажная винтовка с двумя режимами. DMR: одна мощная пуля 550 м/с. Дробовик: 8 картечин 300 м/с. 20 патронов, 85 RPM (там же).
- **UltiFlex Novian Crossbow**, 4.8: почти бесшумный, сильное падение болта (патчноуты 4.8 выше).

**[вывод]** Готовый «гвоздь» для Cascade: самое мощное и экзотичное оружие (рельса, ракетомёт) в Star Citizen **нельзя крафтить**, только найти. Вершина лестницы «пистолет → рейлган» закрыта от верстака. Для Cascade, где по задаче малый верстак доводит до рейлгана, это сознательное расхождение с референсом.

### 2.2 Попадания, магазины, батареи, насадки

- **Arclight**: энергия (лазер), 18 урона, «Arclight Pistol Battery (30 cap)», режимы Burst 700 RPM и Single 500 RPM. Порты Optics S1, Barrel S1, Underbarrel S1 [вики]: https://api.star-citizen.wiki/items/arclight-pistol . У энергетики магазин называется **батареей** и сохраняет форм-фактор сменного магазина.
- **CQ7**: баллистика, 18 урона, 40 патронов, 650/680 RPM, 550 м/с, падение урона с 18 до 10 на дистанции 65–198 м. Порты Optics S1–2, Barrel S2, Underbarrel S1–2 [вики]: https://starcitizen.tools/CQ7_Rifle
- Категория насадок: Barrel 35 страниц, Magazines 57, Multi-Tool 5, Optics 48, Underbarrel 10 [вики]: https://starcitizen.tools/Category:Weapon_attachments . Картинка в категории: компенсатор Sion Tweaker.
- **Обращение с оружием (FPS 3.23, март 2024)**, PC Gamer, 10.03.2024, Jody Macgregor [обзор, цитаты CIG]: https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard
  - **Перезарядка из рюкзака**: когда кончаются магазины на поясе, идёт длинная анимация поиска в рюкзаке. Zac Preece: «This allows you to keep in the combat, in the action, without having to go through inventory menus».
  - **Процедурная отдача**. Pascal Greim: «I think you need recoil in order to balance the game and make it fun for everybody».
  - **Динамический прицел** следует за стволом, поэтому при перезарядке дробовика уходит вверх.
  - Износ оружия обещан позже.
- **Стойки и дыхание**, Design Notes 11.04.2015 [CIG]: https://starcitizen.tools/Comm-Link:Design_Notes_-_FPS_Stances_%26_Breathing . Три стойки: Lowered, Ready, ADS. Дыхание влияет на точность только в ADS, лучшие моменты в верхней и нижней точке вдоха, задержка дыхания тратит стамину. «Left and right sway and up and down limits are dictated by the weapon and attachments' values».
- Анимации осмотра оружия и проверки магазина без HUD в открытых источниках этой сессии не подтверждены **[не проверено]**: поиск вёл только на PC Gamer, где про это ничего нет.

---

## 3. Корабельное оружие Star Citizen

### 3.1 Размеры, крепления, турели

- **Design Notes: Weapons Mount Updates**, 14.03.2015 [CIG]: https://api.star-citizen.wiki/comm-links/14570
  - Размеры оружия от S1 (около 1 м) до S10 (около 40 м). Размер связан с объёмом: S1 около 0,25 м³, S2 около 0,73 м³, S10 около 1394,5 м³.
  - Гимбал съедает размер: гимбал S2 в порту S2 держит пушку S1. Пилотируемая турель теряет ещё один размер.
  - Встроенное в корпус фиксированное оружие нельзя заменить гимбалом, даже если по размеру подходит.
  - Предметы совпадают по типу, размеру и «трубам» (Power, Data, Heat, Fuel).
  - Логика: «We want players who are using their piloting skill to have the best advantage in terms of guns». Фикс даёт больший калибр, гимбал удобнее целиться.
- **The Shipyard: Weapon Hardpoints**, 21.10.2017 [CIG]: https://api.star-citizen.wiki/comm-links/16181 . Один хардпоинт принимает ровно один размер, без диапазонов. Принимает либо оружие нужного размера, либо гимбал того же размера с пушкой на размер меньше. Twin-link заменили дистанционными турелями. Ракеты висят на Ordnance-хардпоинтах. Иллюстрации: гифки Fixed_weapons.gif и Gimbal_weapons.gif.
- Engineering Gameplay Guide (вышел вместе с Alpha 4.5, обновляется) [CIG]: https://api.star-citizen.wiki/comm-links/20935 . Компоненты размеров 0–4, **оружие до 12**. Грейды A–D и классы с разным балансом прочности, энергии, тепла и износа.
- Капитальные примеры [вики, данные игры 4.10.3]:
  - **Destroyer Mass Driver Cannon** (Klaus & Werner), S10, стоит на Aegis Idris-M: 144 160 урона за снаряд, x2 при заряде, 2 выстрела в минуту, 939 м/с, около 12 км, заряд 10 с. Перегрев после 2 выстрелов на 60 с. **4 порта насадок: Barrel, Firing Mechanism, Power Array, Ventilation.** https://api.star-citizen.wiki/items/destroyer-mass-driver-cannon
  - **M9A Cannon** (Behring), S12, лазерная пушка: 200 000 урона, 10 RPM, около 12 км. Описание: «Strike at the very heart of your enemies». Корабль-носитель на странице не указан **[не проверено]**. https://api.star-citizen.wiki/items/m9a-cannon-12

### 3.2 Типы урона

- **Vehicles Weapons Guide** [CIG]: https://api.star-citizen.wiki/comm-links/20032
  - «Ballistic weapons fire solid projectiles, and have a limited amount of ammunition». Пополняются в landing zone или на станции repair & rearm.
  - «Energy weapons do not require ammunition, they will on their own regenerate ammunition». Скорость регенерации зависит от питания. Немецкая версия добавляет, что чем лучше кулеры, тем дольше можно стрелять.
  - «Distortion weapons are specialized energy weapons, that do not damage the ship». Используются после снятия щитов, гасят реактор.
  - Mass drivers: рельсовое оружие, большой урон на дальней дистанции.
- Вики «Ship weapons» [вики]: https://starcitizen.tools/Ship_weapons
  - Баллистика частично проходит сквозь щиты, по данным вики на 20–60% в зависимости от щита.
  - Подтипы баллистики: репитеры и гатлинги, пушки, скаттерганы, mass driver.
  - Подтипы энергетики: лазерные репитеры, лучи и пушки, нейтронные пушки и репитеры, плазменные и лазерные скаттерганы, тахионные пушки. Энергетика сильно фонит в ЭМ-диапазоне.
  - Дисторшн бьёт «intense electrical discharges rather than thermal damage».
  - План по боеприпасам: единая размерность снаряда («a Size 3 Gatling will use the same size of round that a Size 2 Repeater or Size 1 Cannon uses»). Малые корабли перезаряжаются магазинами вручную, большие подают боеприпасы из груза.
- В 4.7 энергетика получила бонус по щитам, броне дали порог пробития [вики]: https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0 . Engineering Guide: энергия лучше режет броню и корпус, баллистика лучше пробивает.

### 3.3 Энергия, тепло, замена

- Engineering Gameplay Guide [CIG], ссылка выше:
  - Оружие берёт энергию из **weapon pool**. Если суммарный лоадаут больше пула, часть оружия обесточена и показана серой.
  - Распределение мощности: 0–40% низкое, 40–80% среднее, 80–100% высокое. Чем выше, тем больше тепла и износа. Перегретый компонент уходит в thermal shutdown.
  - Реле с 1–3 предохранителями. Ремонт инструментами Cambio SRT и Cambio-Lite за материал RMC.
  - **Физическая замена**: компоненты размеров 0–2 меняются в полёте, 3–4 только в ангаре через mobiGlas.
- Vehicle Loadout Manager в mobiGlas меняет оружие, компоненты, модули и краску до вылета. «Always hit Save Changes». Инвентарь привязан к локации [обзор]: https://ggwtb.com/blog/star-citizen-beginner-guide-the--verse--section-2
- Лор-реклама магазина CenterMass, 12.03.2013 [CIG]: https://starcitizen.tools/Comm-Link:CenterMass_Weapons_Store . Персонал собирает «custom sim», чтобы показать, как оружие встанет в лоадаут, со стороны массы и энергии. «Buy any weapon, armor plating, or shield generator from us and we'll install it on your ship for free».
- Ранний Comm-Link о компонентах, 26.03.2013 [CIG]: https://starcitizen.tools/Comm-Link:Engineering_-_Ship_Components_Systems . Трубы питания и данных («Pipes can be disrupted»), разгон с риском перегрева, дешёвые бренды «less efficient, less durable and prone to overheating», батареи оружия для регенерации энергетики.
- PC Gamer, 26.03.2013, Tyler Wilde [обзор]: https://www.pcgamer.com/star-citizen-ship-customization . Идея «bench test» оборудования в ангаре до вылета и рынок удачно разогнанных апгрейдов.

**[вывод]** У корабельного оружия Star Citizen уже есть в данных **порты насадок** (Barrel, Firing Mechanism, Power Array, Ventilation), и они рифмуются со слотами крафта (Barrel, Cycler, Emitter, Thermal Sink, Radiator). Для Cascade это прямой мост: слоты крафта корабельного оружия на среднем верстаке совпадают с модулями, которые потом можно менять и ремонтировать в инженерном геймплее.

---

## 4. Изображения и видео

Видео (ссылки взяты со страниц вики и StarZen; сами страницы YouTube открыть не удалось из-за ограничения сервиса загрузки, поэтому их содержимое описано по вторичным источникам **[не проверено]**):

| Ссылка | Что это |
|---|---|
| https://www.youtube.com/watch?v=AmwKD_flLmw | CitizenCon 2954, «Crafting Your Home»: полная концепция крафта, исследований, тиров, рефайнинга, машин (item, chemical, nutrition fabricator, fabrication hangar) и стройки баз |
| https://www.youtube.com/watch?v=k-mlcAxu53I | CitizenCon 2954, «Captains of Industry»: корабли и техника для стройки (Starlancer BLD, Argo CSV, обновлённый Pioneer) |
| https://www.youtube.com/watch?v=WkMD3ZfDZus | CitizenCon 2954, «The Stars My Destination: Star Citizen 1.0» |
| https://www.youtube.com/watch?v=mzhJRMHrTw8 | CitizenCon Direct 2955 (2025): объявление первой фазы крафта (FPS-оружие и броня) |
| https://www.youtube.com/watch?v=p0o1FGRONm4 | Star Citizen Live, апрель 2026: крафт корабельных компонентов в 4.8, датапады, износ |
| https://www.dailymotion.com/video/x97xruc | Перезалив «Star Citizen 1.0, Full Presentation, CitizenCon 2954» (Asher Grace) |

Изображения:

| Страница | Что показывает |
|---|---|
| https://starcitizen.tools/File:Crafting_concept_Citizencon_1.png | Концепт крафта CitizenCon 2024: кадр из видео RSI, 1919×823. Используется на вики-странице Crafting |
| https://starcitizen.tools/Crafting | Заглавная картинка с подписью «Assortment of crafting machines, as shown in CitizenCon 2954»: линейка машин крафта разных типов и размеров |
| https://starcitizen.tools/Category:CitizenCon_2024_images | Base building: концепты управления ресурсами и создания структур (Select и Build), «Crafting concept Citizencon 1», фото стенда «CitizenCon 2024 Event - Crafting 1» |
| https://starcitizen.tools/Category:CitizenCon_2025_images | «CitCon 2025 - Crafting 01…05» (кадры показа крафта 2955) и Payback-скины оружия (Killshot Rifle, Pulverizer LMG, VCK-1 Blade) |
| https://starcitizen.tools/RediMake_Item_Fabricator | Item Fabricator в ангаре астероида и крупный план машины |
| https://theimpound.com/blogs/guides/star-citizen-alpha-4-7-introduces-crafting | Скриншоты UI 4.7: окно качества (2 версии), библиотека чертежей, перенос фабрикатора тракторным лучом, разборка (подписей нет, описание по именам файлов) |
| https://starcitizen.tools/Starlancer_BLD | Starlancer BLD на краю обрыва над аванпостом, в заснеженном лесу, концепты комнаты управления дронами и выпуска дронов |
| https://robertsspaceindustries.com/en/comm-link/transmission/16200-Consolidated-Outland-Pioneer | Pioneer: снежная планета, брошюра CitizenCon, видео «Pioneer_Redux» (по именам файлов) |
| https://api.star-citizen.wiki/comm-links/16181 | Анимированные схемы Fixed_weapons.gif и Gimbal_weapons.gif: как стоит фиксированное оружие и гимбал |
| https://starcitizen.tools/Category:Weapon_attachments | Компенсатор Sion Tweaker, два ракурса |
| https://starcitizen.tools/Railgun | Галерея Scourge: официальные рендеры, внутриигровые кадры, витрины магазина со стилями Nightstalker, Desert Shadow, Quite Useful |
| https://robertsspaceindustries.com/community-hub/post/crafting-1-0-and-insurance-charts-wip-66hgi4hTEOfot | Пять инфографик по панели 2954 от игрока: Blueprints, Resources & Refining, Fabrication, Basebuilding, Insurance |

---

## 5. Выводы для Cascade [вывод]

1. **Петля Star Citizen**: миссия или репутация → чертёж (навсегда) → добыча материала с качеством → (рефайнинг, сохраняющий качество) → фабрикатор со слотами → предмет со «своими» статами → износ → разборка в материалы того же качества. Петля замкнута через разборку, и каждая её стадия уже связана с другим геймплеем: боем, добычей, торговлей, логистикой. Для Cascade связь с грузовой петлёй прямая: материалы физически лежат в ящиках SCU, фабрикатор сам является грузом и стоит на грузовой решётке.
2. **Что взять**: слоты, названные по частям оружия, со своим словарём на каждый тип урона. Предпросмотр статов в реальном времени при выборе материала. Подсвеченные открытые и «серые» неоткрытые чертежи как витрина желаний. Фабрикатор как физический объект, который возят, кормят ящиками и которому нужно закрыть дверцу перед переноской. Разборка, сохраняющая качество.
3. **Чего избегать**: незаметных приростов в доли процента, при которых крафт перестаёт ощущаться. Время крафта, которое за часы просто ждёшь (2,5 ч на S6) без игры во время ожидания. Закрытой от крафта вершины лестницы (рейлган, ракетомёт). Разрыва между малым фабрикатором и «большими предметами, которые не помещаются», который в Star Citizen пока закрыт обещаниями.
4. **Малый и средний верстак в Cascade** хорошо ложатся на заявленную CIG иерархию «размер, тип и тир машины». Малый (FPS) соответствует Item Fabricator Size 1 / FPSCraftingBench. Средний (корабельное оружие) соответствует будущим ship-фабрикаторам и Construction fabricator ангарного размера. У Star Citizen эта иерархия видна только в концептах, в Cascade её можно сделать сразу.
5. **Тиры через исследование** (T1–T3 у предметов, T5 у кораблей) с трейд-оффами материалов на высоких тирах дают глубину, которой в живой версии Star Citizen ещё нет. Её можно взять за образец «полной» версии.

---

## 6. Таблица источников

| # | Заголовок | Автор / студия | Опубликовано | Прочитано | URL | Вес |
|---|---|---|---|---|---|---|
| 1 | Crafting Gameplay Guide (Comm-Link 19652) | CIG | 2026-03-26 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/19652 | [CIG] |
| 2 | Update: Star Citizen Alpha 4.7.0 | Star Citizen Wiki (по патчноутам CIG) | патч 2026-03-25 | 2026-12-16 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0 | [вики] |
| 3 | Update: Star Citizen Alpha 4.9.0 | Star Citizen Wiki | патч 2026-07-15 | 2026-12-16 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.9.0 | [вики] |
| 4 | Update: Star Citizen Alpha 4.10.0 | Star Citizen Wiki | патч 2026-08-26 | 2026-12-16 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0 | [вики] |
| 5 | Star Citizen Alpha 4.8 (патчноуты) | CIG | 2026-05-13 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/21168 | [CIG] |
| 6 | Q&A: Alpha 4.8 New Features & Content | CIG | 2026-05-14 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Q%26A_-_Alpha_4.8_New_Features_%26_Content | [CIG] |
| 7 | Engineering Gameplay Guide | CIG | с Alpha 4.5, обновляется | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20935 | [CIG] |
| 8 | Vehicles Weapons Guide | CIG | дата в зеркале 2026-05-25 (импорт) | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20032 | [CIG] |
| 9 | Design Notes: Weapons Mount Updates | CIG | 2015-03-14 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/14570 | [CIG] |
| 10 | The Shipyard: Weapon Hardpoints | CIG | 2017-10-21 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/16181 | [CIG] |
| 11 | Engineering: Ship Components Systems | CIG | 2013-03-26 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Engineering_-_Ship_Components_Systems | [CIG] |
| 12 | Design Notes: FPS Stances & Breathing | CIG | 2015-04-11 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Design_Notes_-_FPS_Stances_%26_Breathing | [CIG] |
| 13 | CenterMass Weapons Store (лор-реклама) | CIG | 2013-03-12 | 2026-12-16 | https://starcitizen.tools/Comm-Link:CenterMass_Weapons_Store | [CIG] |
| 14 | Consolidated Outland Pioneer | CIG | 2017-10-27 | 2026-12-16 | https://robertsspaceindustries.com/en/comm-link/transmission/16200-Consolidated-Outland-Pioneer | [CIG] |
| 15 | CitizenCon 2954 Recap | CIG | октябрь 2024 (в зеркале 2026-05-25) | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20262 | [CIG] |
| 16 | This Week in Star Citizen (CitizenCon Direct 2955) | CIG | 2025-10-13 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20851 | [CIG] |
| 17 | CitizenCon 2954 – Crafting Loops | Scopique | 2024-10-25 | 2026-12-16 | https://scopique.com/2024/10/25/citizencon-2954-crafting-loops/ | [обзор] |
| 18 | Upcoming Crafting Features in Star Citizen | Scopique | 2026-02-25 | 2026-12-16 | https://scopique.com/2026/02/25/upcoming-crafting-features-in-star-citizen/ | [обзор] |
| 19 | Star Citizen's new crafting system will focus on weapons and armor at start | TweakTown (Derek) | не указана (окт. 2025) | 2026-12-16 | https://www.tweaktown.com/news/108262/star-citizens-new-crafting-system-will-focus-on-weapons-and-armor-at-start/index.html | [обзор] |
| 20 | Star Citizen to Add Crafting System | iXBT.games (Д. Кривов) | 2025-10-16 | 2026-12-16 | https://ixbt.games/en/news/2025/10/16/v-star-citizen-dobaviat-sistemu-krafta-oruzie-i-broniu-mozno-budet-sozdavat-samomu.html | [обзор] |
| 21 | В Star Citizen добавят крафтинг и строительство баз | Cybersport.ru | 2024-10-20 | 2026-12-16 | https://www.cybersport.ru/tags/games/v-star-citizen-dobaviat-krafting-i-stroitelstvo-baz-sozdat-mozhno-budet-dazhe-korabli-magaziny-i-poseleniia | [обзор] |
| 22 | Star Citizen reveals ... base building (CitizenCon 2953) | TechRaptor | не указана | 2026-12-16 | https://techraptor.net/gaming/news/star-citizen-reveals-tons-of-impressive-gameplay-upcoming-features-including-base | [обзор] |
| 23 | Star Citizen Alpha 4.7 lands with an inventory rework, crafting... | Neowin (P. Ariyasinghe) | 2026-03-27 | 2026-12-16 | https://www.neowin.net/news/star-citizen-alpha-47-lands-with-an-inventory-rework-crafting-system-and-more/ | [обзор] |
| 24 | Star Citizen Alpha 4.7 Crafting Guide | The Impound | 2026-03-26 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-alpha-4-7-introduces-crafting | [обзор] |
| 25 | Star Citizen Live: Inventory and Crafting Q&A (пересказ) | The Impound | 2026-04-17 | 2026-12-16 | https://theimpound.com/zh/blogs/%e6%96%b0%e9%97%bb/star-citizen-live-q-a-inventory-crafting | [обзор] |
| 26 | Crafting Guide: Materials, Fabricators and Refinery Capacity | The Impound | 2026-10-06 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-crafting-materials-fabricators-october-2026 | [обзор] |
| 27 | Star Citizen Crafting Guide: Blueprints & Quality | EXPcarry | обновлено 2026-10-15 | 2026-12-16 | https://expcarry.com/star-citizen-crafting-blueprints-guide | [обзор] |
| 28 | Crafting Guide: RediMake, Blueprints, and Material Quality | SCANZ.SPACE (GroovyGravy) | 2026-07-03 | 2026-12-16 | https://scanz.space/news/guides/star-citizen-crafting-guide-redimake-blueprints-and-material-quality | [игроки] |
| 29 | Star Citizen's first-person shooting is getting backpack reloading... | PC Gamer (Jody Macgregor) | 2024-03-10 | 2026-12-16 | https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard | [обзор] |
| 30 | Star Citizen's ship customization systems explained | PC Gamer (Tyler Wilde) | 2013-03-26 | 2026-12-16 | https://www.pcgamer.com/star-citizen-ship-customization | [обзор] |
| 31 | Star Citizen Beginner Guide, Section 2 | GGWTB | не указана | 2026-12-16 | https://ggwtb.com/blog/star-citizen-beginner-guide-the--verse--section-2 | [обзор] |
| 32 | CitizenCon 2954: Crafting Your Home (тред) | StarZen | 2024-10-23 | 2026-12-16 | https://www.starzen.space/t/citizencon-2954-crafting-your-home/21581 | [игроки] |
| 33 | CitizenCon 2955 Recap | StarZen | 2025-10-14 | 2026-12-16 | https://www.starzen.space/t/citizencon-2955-recap-the-next-year-for-star-citizen/29186 | [игроки] |
| 34 | Ship Component Crafting Is Coming In 4.8! | StarZen | 2026-04-16 | 2026-12-16 | https://www.starzen.space/t/ship-component-crafting-is-coming-in-4-8-star-citizen-live-breakdown/36044 | [игроки] |
| 35 | Crafting 1.0 & Insurance Charts (WIP) | STARMEDIC, RSI Community Hub | около окт. 2024 | 2026-12-16 | https://robertsspaceindustries.com/community-hub/post/crafting-1-0-and-insurance-charts-wip-66hgi4hTEOfot | [игроки] |
| 36 | Crafting Blueprint Finder Tool | CMDR Quattro, RSI Community Hub | 2026 | 2026-12-16 | https://robertsspaceindustries.com/community-hub/post/star-citizen-4-8-crafting-blueprint-finder-tool-SsSQGcY04sgXZ | [игроки] |
| 37 | sc-links: Crafting | sc-links.org | изм. 2026-11-23 | 2026-12-16 | https://sc-links.org/crafting/ | [игроки] |
| 38 | Рецепты scblueprintfinder (8 страниц, см. §1.4) | фан-инструмент | не указана | 2026-12-16 | https://scblueprintfinder.duckdns.org/blueprints/bp_craft_hrst_laserrepeater_s3/ и др. | [игроки/вики] |
| 39 | RediMake Item Fabricator | Star Citizen Wiki | изм. сент. 2026 | 2026-12-16 | https://starcitizen.tools/RediMake_Item_Fabricator | [вики] |
| 40 | Category: Fabricators / Crafting | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Fabricators , https://starcitizen.tools/Crafting | [вики] |
| 41 | CitizenCon 2024 (список панелей) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Citizencon_2024 | [вики] |
| 42 | Scourge Railgun / Animus Missile Launcher | Star Citizen Wiki | данные 4.10.3 | 2026-12-16 | https://starcitizen.tools/Railgun , https://starcitizen.tools/Animus_Missile_Launcher | [вики] |
| 43 | CQ7 Rifle | Star Citizen Wiki | данные 4.10.3 | 2026-12-16 | https://starcitizen.tools/CQ7_Rifle | [вики] |
| 44 | Arclight Pistol (item) | Star Citizen Wiki API | — | 2026-12-16 | https://api.star-citizen.wiki/items/arclight-pistol | [вики] |
| 45 | Klaus & Werner / Kastak Arms / Behring (категории) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Klaus_%26_Werner , https://starcitizen.tools/Kastak_Arms , https://starcitizen.tools/Category:Behring_Applied_Technology | [вики] |
| 46 | Personal weapons, Weapon attachments, Module WeaponPersonal | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Personal_weapons , https://starcitizen.tools/Category:Weapon_attachments , https://starcitizen.tools/Module:Item/WeaponPersonal | [вики] |
| 47 | Ship weapons | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Ship_weapons | [вики] |
| 48 | Destroyer Mass Driver Cannon / M9A Cannon (S12) | Star Citizen Wiki API | данные 4.10.3 | 2026-12-16 | https://api.star-citizen.wiki/items/destroyer-mass-driver-cannon , https://api.star-citizen.wiki/items/m9a-cannon-12 | [вики] |
| 49 | Starlancer BLD / RSI Galaxy | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Starlancer_BLD , https://starcitizen.tools/RSI_Galaxy | [вики] |
| 50 | Live Fire Weapons | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Live_Fire_Weapons | [вики] |

Не удалось открыть (ограничение сервиса загрузки или ошибка сайта, а не отказ сайта): страницы YouTube из §4, патчноуты 4.7 на robertsspaceindustries.com (страница отдала только метаданные), PCGH о CitizenCon 2025 (запрещено robots), EXPcarry «4.8 blueprints» и MMOPIXEL (ошибка сайта). Факты, ради которых их искали, взяты из других открытых источников.
