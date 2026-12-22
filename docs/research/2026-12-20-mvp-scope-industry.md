# ПВ-036. Объём MVP, вертикального среза и раннего доступа: сколько чего брать в первый играбельный билд

| Поле | Значение |
| --- | --- |
| ID | ПВ-036 |
| Статус | черновик (не просмотрено Лёшей) |
| Создан | 2026-12-20 |
| Проверен | 2026-12-20 |
| Следующая проверка | перед решением по объёму MVP |
| Ведёт | задача «Составить минимальный состав MVP Cascade» |
| Домен | процесс |
| Также | видение, игра |
| Теги | видение-и-масштаб, процесс-и-агенты |
| Связи | план «Cascade: минимум MVP» (docs/plans/mvp-minimum.md) опирается на этот разбор; ПВ-003 (риски амбициозных космосимов); ПВ-017 (путь срезов); ПВ-035 (связать срезы до полировки) |

## Вопрос

Сколько локаций, кораблей, оружия, НПЦ и циклов брать в MVP Cascade, и чем MVP отличается от вертикального среза и первого дня. Вопрос встал 20.12, когда Лёша прислал набросок минимума MVP и попросил дополнить его, «реалистично амбициозно» [А, 2026-12-20].

## Вывод в одну строку

Для первого играбельного билда Cascade при амбиции уровня Star Citizen берём один основной цикл и «каждого вида по одному» (все системы, мало копий), а не много контента или много уровней сразу, чтобы проверить, вернутся ли живые игроки, ценой того, что планеты и высокие уровни управления приходят отдельными обновлениями.

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Один основной цикл, остальные его питают | Первые билды космических игр держали 1 цикл | разделы 1 и 3.4 ниже | петля ПВ-035 как позвоночник MVP | предложено |
| Резать копии, а не слои | «Content is narrow, quality is deep» | раздел 3.3 | ~~2 хаба, 1 маршрут~~, по 1–3 вещи каждого вида [устарело 2026-12-22, конфликт с ПВ-037 → [ПВ-046](2026-12-22-what-holds-for-the-mvp.md), К5] | предложено |
| Слои управления добавлять по одному | Elite и EVE добавляли слои годами | вывод 4 | над телом 1 полный и 1 тонкий уровень | предложено |
| Обучение внутри среза, первая задача упрощена | Hardspace, Factorio FFF-241 | раздел 3.5 | первый день | предложено |

## Что не берём

| Что | Почему | Откуда |
| --- | --- | --- |
| Большой открытый мир на старте при малом живом контенте [для MVP действует план версии 3 → [ПВ-046](2026-12-22-what-holds-for-the-mvp.md), К5] | Starbase приостановлен, Dual Universe закрыт | вывод 11 |
| Сразу все уровни каскада (город, планета) | Риск раздувания объёма, как у Star Citizen | выводы 4, 5 |

## Журнал

- 2026-12-22: конфликт с ПВ-037 об объёме решён в [ПВ-046](2026-12-22-what-holds-for-the-mvp.md) (К5): мир плана версии 3, а совет разбора остаётся про порядок работ.
- 2026-12-20: создан из исследования агента (41 источник, 19 игр); текст исследования ниже без изменений.

---

# Объём MVP, вертикального среза и раннего доступа: практика индустрии

Дата: 2026-12-20. Исследование для Cascade: какой минимум контента выбирать для MVP, первого играбельного билда и вертикального среза.
Метод: веб-поиск и чтение самих страниц. В таблицу попали только числа, которые видны на странице-источнике. Всё неточное помечено **[неточно]**, мои выводы помечены **[вывод]**.

---

## 1. Короткие выводы для выбора минимальных чисел

1. **Это четыре разные вещи с разными вопросами.** Прототип отвечает, весело ли играть в одну систему. Вертикальный срез показывает, что команда умеет делать финальное качество: все системы работают вместе, контента мало. MVP отвечает, вернутся ли живые игроки (нужны основной цикл, обучение, сохранение, аналитика). Ранний доступ — это уже продажа: Valve требует «играбельную игру, которая стоит своей цены» и запрещает обещания на будущее [1][2][3][22].
2. **Срез узкий по контенту и глубокий по качеству.** Режут копии, а не слои: «content is narrow, quality is deep». Ориентиры для маленькой команды: 3–5 минут игры, 2 типа врагов + 1 мини-босс, 1 кусок уровня, все основные глаголы, 5–12 критериев приёмки, 6 недель работы [5]. Демо для выставки — 7–13 минут [1].
3. **Космические игры выходили к игрокам с одним циклом и очень малым контентом.** Elite Dangerous, альфа 1: 1 корабль (Sidewinder), 8 одиночных боевых сценариев, только бой [10]. Star Citizen, Arena Commander: 3 корабля и 2 режима (+2 сетевых для небольшой группы) [8]. Escape from Tarkov, альфа: 2 карты и 15 видов оружия [14][15]. Hardspace: Shipbreaker: 2 класса кораблей и 1 акт сюжета [17].
4. **Слои добавляли по одному и за годы, а не к запуску.** Elite: релиз 12.2014 → посадки на планеты 12.2015 → мультиэкипаж 04.2017 → игра пешком 05.2021 [11]. EVE: релиз 05.2003 → альянсы и POS 2004 → капиталы 2005 → червоточины 2009 → прогулки по станции 2011 [13]. У Cascade то же сочетание «пешком + корабль + управление сверху», поэтому **[вывод]** в MVP нужен один полноценный уровень каскада плюс самый тонкий второй, а не все уровни сразу.
5. **Star Citizen показывает, как выглядит «первый живой мир» и сколько он стоит.** Alpha 3.0 (12.2017, через 5 лет после Kickstarter): 3 луны + 1 астероид, 3 крупные посадочные зоны, 10 типов миссий, ящики груза по 1 SCU, лимит 50 игроков на сервер [6]. Проект в целом критикуют за раздувание объёма (feature creep) и микроменеджмент [7][24][25].
6. **Ранний доступ у системных песочниц длится годами.** Space Engineers: 5 лет 4 месяца; команда выросла с 5 до почти 25 человек; при выходе в EA был только творческий режим [18][19]. Rust: 2013→2018 [20]. Kenshi: EA 2013 → релиз 2018, 12 лет разработки [21][23]. Valheim: больше 5 лет в EA [12b]. По Steam медиана 14 месяцев, среднее 21 месяц [26].
7. **Запуск раннего доступа и есть главный запуск.** Только 20–21% игр продали в первые 30 дней версии 1.0 больше, чем в первые 30 дней EA [26][27]. Поэтому **[вывод]** первый публичный билд должен быть коротким, но отполированным.
8. **Успешные маленькие команды держали один цикл и малый мир.** Valheim: 5 человек, 5 биомов, 5 боссов, 5 млн копий за месяц [12][12a]. Но сам автор говорит, что ранние биомы были «тем же самым в новой краске» [12b]. Avorion: 1 человек 4 года, потом 2 человека; в EA было больше 100 товаров для торговли, кооператив/PvP, моды с первого дня [16].
9. **Обучение — часть среза, и его упрощают.** Hardspace урезал обучение: первая задача — разобрать куски металлического пола, а не целый корабль, потому что игроки путались в невесомости [28]. Xsolla относит обучение управлению к желательным частям среза [4].
10. **Режут смело.** Hardspace вырезал мета-прогрессию с наймом NPC-рабочих («way too out of scope»), инструменты наддува и пены [28]. Space Engineers убрал лестницы как слишком сложные и вернул их только к выходу из EA [18].
11. **Амбициозные космические MMO с малым живым контентом проваливаются.** Starbase: EA 07.2021, разработку приостановили в 04.2022 из-за денег [29]. Dual Universe: бета 08.2020, релиз 09.2022, серверы закрыты 08.2025 [30]. X4 на старте ругали за то, что мир «слишком маленький» [31]. **[вывод]** Мир должен ощущаться живым на малом пятачке, а не большим и пустым.
12. **Циклы важнее арок.** Сначала находят основные циклы, проходимый контент (миссии, сценарии) — лишь «приправа» [32]. MDA: игрок видит эстетику (ощущения) через динамику, дизайнер строит механики [33].

---

## 2. Таблица: с чем игры выходили к первым игрокам

«—» значит, что на странице-источнике числа нет.

| Игра | Этап | Дата | Локации / карты | Корабли / техника | Оружие / предметы | NPC | Циклы | Что не вошло | Источник |
|---|---|---|---|---|---|---|---|---|---|
| Elite Dangerous | Альфа, фаза 1 «Single Player Combat» | 12.2013 | 8 одиночных сценариев | 1 (Sidewinder, разные наборы оружия) | — | — | бой | сеть, стыковка, торговля, гиперпрыжки | [10] |
| Elite Dangerous | Альфа 2–4 → премиум-бета | 2014 | фаза 4: зона 200 кубических св. лет (карта галактики на 400 млрд систем) | — | — | — | бой, сеть (ф.2), стыковка (ф.3), торговля и 2 вида сверхсветового полёта (ф.4) | посадки (+1 год), мультиэкипаж (+2,3 года), пешком (+6,5 лет) | [9][11] |
| Star Citizen | Arena Commander v0.8 | 04.06.2014 | — | 3 (Aurora, 300i, Hornet) | — | ИИ-противники Vanduul (режим Swarm) | бой; режимы: Vanduul Swarm, Free Flight; Battle Royale и командный — для небольшой группы | весь мир, пешком, торговля | [8] |
| Star Citizen | Alpha 3.0 (первый «живой» мир) | 23.12.2017 | 3 луны (Yela, Daymar, Cellin) + астероид Delamar; 3 посадочные зоны (Port Olisar, Grim Hex, Levski); наземные аванпосты (число не указано) | 4 или 5 новых кораблей **[неточно: страница сама себе противоречит]** + ровер Ursa | новые: Scourge (рейлган), P8-SC, Custodian; 2 вида тяжёлой брони | выдавальщики миссий Ruto и Eckhart | 10 типов миссий (доставка, охота за головами, патруль, эскорт…), груз ящиками по 1 SCU, торговля у торговцев; 50 игроков на сервер | добыча не упомянута | [6] |
| EVE Online | Запуск | 05.2003 | число систем на старте не указано (сейчас ~7 800) | — | — | — | бой, торговля, добыча **[неточно: состав на старте прямо не описан]** | T2 (12.2003), альянсы и POS (11.2004), фрейтеры и дредноуты (06.2005), капиталы и титаны (12.2005), исследование и контракты (2006), червоточины и T3 (2009), прогулки по станции (2011) | [13][13a] |
| Escape from Tarkov | Закрытая альфа | 08.2016 | 2 карты (Factory, Customs) | — | 15 видов оружия + много модулей | — | рейд → выход → инвентарь, торговля, лечение, модификация оружия, баллистика | на 1.0 (11.2025) карт стало 13 | [14][15][15a] |
| Space Engineers | Ранний доступ | 23.10.2013 | — | — | — | — | только творческое строительство, физика, разрушения | выживание, сеть, планеты (11.2015); выход из EA 02.2019 | [18][19] |
| Hardspace: Shipbreaker | Ранний доступ | 16–17.06.2020 | 1 место работы (док) **[вывод]** | 2 класса кораблей на разбор | несколько улучшаемых инструментов | — | разбор на время; 1-й акт сюжета | режим без таймера, новые классы, найм NPC (вырезан); выход из EA 05.2022 | [17][17a][28] |
| Valheim | Ранний доступ | 02.02.2021 | 5 биомов | — | — | 5 боссов | выживание → крафт → босс → новый биом | Mistlands (12.2022), Ashlands (05.2024) | [12] |
| Barotrauma | Ранний доступ | 05.06.2019 | процедурные уровни | подлодки (число не указано) + своя через Workshop | — | монстры (число не указано) | экипаж до 16 игроков, 6 ролей, миссии, режим предателя | за EA добавили ~30 существ, ~6 подлодок, аванпосты, 2 типа подземелий, новую кампанию | [34][35] |
| Pulsar: Lost Colony | Ранний доступ | 2015 | «2000+ систем» **[неточно: оценка рецензента]** | ~5 стартовых кораблей **[неточно]** | — | ~4 типа вражеских кораблей **[неточно]** | экипаж из 5 ролей (капитан, пилот, инженер, учёный, стрелок), боты на свободных местах | — | [36] |
| Avorion | Ранний доступ | 01.2017 | процедурная галактика, путь от края к центру | процедурные, сборка из блоков | больше 100 товаров | процедурные фракции | строительство кораблей, торговля, бой; кооператив/PvP; моды на Lua | — | [16] |
| Starbase | Ранний доступ | 29.07.2021 | — | конструктор кораблей | — | — | добыча, крафт, продажа, конструктор, станции, малое PvP | капитальные корабли, лунные базы, осады; разработку приостановили в 04.2022 | [29][29a] |
| Empyrion | Ранний доступ | 05.08.2015 | планеты (число не указано) | — | — | — | выживание, постройка кораблей; одиночная игра и кооператив | выход из EA 08.2020 | [37][38] |
| Stationeers | Ранний доступ | 12.12.2017 | — | — | — | — | инженерное выживание (атмосфера, электрика, логика) | разработчики называют текущую версию «полным циклом» | [39] |
| Rust | Ранний доступ | 11.12.2013 | 1 статичная карта | — | — | зомби (в 02.2014 заменены животными) | выживание, крафт, PvP | процедурные карты, переход на Unity 5 (2014); 150 тыс. копий за 2 недели | [20][20a] |
| Kenshi | Ранний доступ | 03.2013 | — | — | — | — | отряд, база, крафт, исследования | релиз 12.2018 | [21][23] |
| Dual Universe | Бета | 08.2020 | — | — | — | — | MMO-строительство, рынки, PvP | релиз 09.2022, закрытие 08.2025 | [30] |
| X4: Foundations | Релиз | 30.11.2018 | — | «почти половину типов кораблей X3 вырезали» | — | — | 6 стартов в базовой игре **[неточно: возможно, это нынешнее состояние]** | новые расы приходили в DLC; критика «мир слишком маленький» | [31] |

---

## 3. Принципы с источниками

### 3.1. Определения этапов
- **Прототип** — «играбельный пример одной системы, чтобы проверить идею» [2]. «Грубый тест самой рискованной идеи» [1].
- **Вертикальный срез** — «работающая версия всех задуманных систем вместе», образец финальной игры [2]. Финальное качество арта, звука и интерфейса на одном куске игры; аудитория — издатели и инвесторы [1][4]. Срез проходит через все слои проекта, а не через один [3a].
- **Первый играбельный билд (first playable)** — веха конца препродакшена и начала производства [2].
- **MVP** — «абсолютный минимум критического пути» [2]. Это самый маленький билд, в который играют живые игроки и на котором вы что-то узнаёте о них: цикл, обучение, сохранение, аналитика [1].
- **Ранний доступ** — игра должна быть играбельной и стоить текущей цены. Запрещены конкретные обещания на будущее. Надо честно описать текущее состояние и ответить, чем полная версия будет отличаться [22].
- **Критика:** срез часто превращается в «почти готовую игру» и надолго откладывает обратную связь. Альтернативы — «минимально пригодный продукт» на заглушках для опытной аудитории или короткое демо для руководства; полноценный срез ставят ближе к середине проекта [3].

### 3.2. Сначала основной цикл
- Сначала ищут основные циклы. Арки — проходимый контент вроде миссий и сценариев — «почти никогда не критичны». Проверка: убрать всё, что можно «пройти», и посмотреть, держится ли песочница сама [32].
- MDA: механики → динамика → эстетика. Цель среза — проверить эстетику (ощущение), а не количество механик [33].
- Elite и Star Citizen начали с одного цикла — боя на корабле, а мир, торговлю и игру пешком добавляли годами [8][10][11].

### 3.3. «По одному каждого вида», резать копии, а не слои
- «Content is narrow, quality is deep»: режут копии, а не слои. Предел среза: 1 кусок уровня, 2 типа врагов, 1 босс [5]. Отсюда правило «по одному экземпляру каждого вида вещей»: 1 корабль, 1 станция, 1 вид груза, 1 враг и т. п.
- Звук для среза: 8–12 эффектов, 1 музыкальная петля, 1 слой фона [5].
- Срез — это 6-недельная работа с приёмкой по бинарным критериям и проверкой на 5 новых игроках [5].

### 3.4. Сколько циклов в первом билде
- **[вывод из таблицы]** Первые публичные билды космических игр держали **1 основной цикл** (Elite альфа 1, Arena Commander, Hardspace, Space Engineers). Первые «миры» уже держали **2–3 связанных цикла**: Tarkov (рейд + торговля + модификация), Elite альфа 4 (бой + торговля + полёт), SC 3.0 (миссии + груз + бой).
- Хорошо принятые запуски: Valheim (цикл «биом → босс», повторён 5 раз), Barotrauma (1 цикл экипажа и 6 ролей).

### 3.5. Обучение внутри среза
- Hardspace переделал обучение: сначала куски пола, а не корабль [28].
- Xsolla относит обучение управлению к желательным частям среза [4]. MVP по определению включает обучение [1].

### 3.6. Как ограничивать системные песочницы
- **Сначала фундамент.** Space Engineers: стабильность, физика, сеть и разрушения шли раньше выживания; цель держали твёрдо, а набор функций гибко [18]. Источник Forbes про Star Citizen: «Игры строят как дома: сначала фундамент, обои в конце» [25].
- **Резать заранее.** Hardspace: мета-прогрессия с NPC-рабочими «way too out of scope» [28]. Space Engineers: лестницы отложили на 5 лет [18].
- **Закладывать запас.** Hardspace: «удвойте запас по срокам: накладные расходы раннего доступа очень велики» [28].
- **Держаться сроков.** Kenshi: ранний доступ заставляет «держаться сроков и не увлекаться лишними функциями» [21].
- **Объём растёт сам.** Valheim: «масштаб производства сейчас гигантский по сравнению с запуском EA» [12b].
- **Чужие уроки Star Citizen.** Срок обещали на 11.2014, Squadron 42 перенесён на 2027. Из 135 моделей кораблей в 2019 летали 87, ни одна из 100 обещанных систем не была готова. Микроменеджмент: художник за 17 месяцев сделал 5 персонажей [7][24]. Источники Forbes: «он хочет, чтобы игра была всем для всех» [25] **[анонимные источники, Робертс их оспаривал]**.
- **Dwarf Fortress** — обратный пример: бесконечный рост без 1.0 как «дело жизни», между первой альфой (2006) и Steam (2022) 16 лет [40]. Годится для одного автора на доходе от пожертвований, но не как план MVP.

### 3.7. Ранний доступ как главный запуск
- Медиана в EA — 437 дней, среднее — 643 дня. Только 20% выпускников 2025 года сделали на 1.0 больше, чем на старте EA [26]. В 2026 году — 21% [27].
- Valheim и Kenshi ушли в EA потому, что не хватало денег на дальнейшую работу [12b][21].

---

## 4. Ориентир для Cascade [вывод, не из источников]

По образцу этих игр «реалистично амбициозный» MVP выглядит так: **1 полноценный основной цикл + 1–2 связанных цикла, по одному экземпляру каждого вида вещей, 1 уровень каскада поверх пешей игры**. Например: 1 станция-хаб и 1 бедная база в поясе (как 3 посадочные зоны SC 3.0, только меньше), 1 игровой корабль + 1 корабль противника, 2–3 вида оружия на верстаке (Tarkov-альфа имела 15, но это шутер-основа), 2 типа NPC-противников, 1 вид груза, обучение внутри первого рейса. Остальное — по пути Elite и EVE: отдельными обновлениями.

---

## 5. Источники

1. Juego Studio — Vertical Slice vs Prototype vs MVP: https://www.juegostudio.com/blog/vertical-slice-vs-prototype-vs-mvp
2. Ask a Game Dev — Game Dev Glossary: https://www.tumblr.com/askagamedev/746300998961741824/game-dev-glossary-prototype-vertical-slice
3. Ryan Treadwell — Why Vertical Slices Fall Flat: https://www.ryantreadwell.com/post/not-just-a-piece-of-cake-why-vertical-slices-fall-flat-in-game-development
3a. Wikipedia — Vertical slice: https://en.wikipedia.org/wiki/Vertical_slice
4. Xsolla — Funding 101: the impact of the vertical slice: https://xsolla.com/blog/funding-101-the-impact-of-the-vertical-slice
5. GameDesignerX — The Vertical Slice: Defining a Milestone Your Team Can Actually Finish: https://gamedesignerx.com/blog/the-vertical-slice-defining-a-milestone-your-team-can-actually-finish
6. Star Citizen Wiki — Alpha 3.0.0: https://starcitizen.tools/Update:Star_Citizen_Alpha_3.0.0
7. Wikipedia — Star Citizen: https://en.wikipedia.org/wiki/Star_Citizen
8. PC Gamer — Arena Commander now available: https://www.pcgamer.com/star-citizens-arena-commander-module-now-available-for-backers/
9. PC Gamer — Elite leaves alpha May 30: https://www.pcgamer.com/elite-dangerous-leaves-alpha-may-30-gets-shipped-to-premium-beta-backers/
9a. Engadget — Elite premium beta: https://www.engadget.com/2014-04-10-elites-premium-beta-starts-today-expands-may-30.html
10. Gameranx — Elite first alpha released: https://gameranx.com/updates/id/19342/article/elite-dangerous-first-alpha-released-to-backers/
11. Wikipedia — Elite Dangerous: https://en.wikipedia.org/wiki/Elite_Dangerous
12. valheim.tools — Valheim updates: https://www.valheim.tools/updates
12a. Engadget — Valheim 5.7 million in five weeks: https://www.engadget.com/valheim-five-weeks-interview-steam-early-access-indie-184539795.html
12b. GamesRadar — why Valheim went into Early Access: https://www.gamesradar.com/games/survival/valheim-released-into-steam-early-access-because-the-survival-game-started-as-a-solo-project-and-the-dev-couldnt-afford-to-keep-working-on-it/
13. Wikipedia — Expansions of Eve Online: https://en.wikipedia.org/wiki/Expansions_of_Eve_Online
13a. Wikipedia — Eve Online: https://en.wikipedia.org/wiki/Eve_Online
14. DSOGaming — Escape from Tarkov alpha: https://www.dsogaming.com/news/escape-from-tarkov-alpha-phase-is-a-go/
15. Capsule Computers — Tarkov closed alpha: https://www.capsulecomputers.com.au/2016/08/escape-from-tarkov-closed-alpha-kicks-off/
15a. Wikipedia — Escape from Tarkov: https://en.wikipedia.org/wiki/Escape_from_Tarkov
16. Linux Game Consortium — Avorion launches on Early Access: https://linuxgameconsortium.com/avorion-simulation-sandbox-launches-early-access/
17. Focus Entertainment — Hardspace Early Access release: http://www.focus-entmt.com/en/news/hardspace-shipbreaker-celebrates-steam-early-access-release-with-launch-trailer
17a. Wikipedia — Hardspace: Shipbreaker: https://en.wikipedia.org/wiki/Hardspace:_Shipbreaker
18. Marek Rosa — Space Engineers released / leaving Early Access: https://blog.marekrosa.org/2019/02/space-engineers-released/
19. Keen Software House — Space Engineers released on Early Access: https://www.keenswh.com/space-engineers-has-been-released-on-steam-early-access/
20. Wikipedia — Rust: https://en.wikipedia.org/wiki/Rust_(video_game)
20a. Lone.Design — The Evolution of Rust: https://lone.design/the-evolution-of-rust/
21. Siliconera — Kenshi's development journey: https://www.siliconera.com/kenshis-eight-year-development-journey-from-one-man-rpg-to-a-teams-success/
22. Steamworks — Early Access documentation: https://partner.steamgames.com/doc/store/earlyaccess
23. Wikipedia — Kenshi: https://en.wikipedia.org/wiki/Kenshi_(video_game)
24. TechSpot — Star Citizen development trouble: https://www.techspot.com/news/79953-report-claims-star-citizen-development-trouble-most-288.html
25. Forbes (2015) — Star Citizen ambition report: https://www.forbes.com/sites/jasonevangelho/2015/10/01/report-star-citizen-is-almost-out-of-cash-and-chris-roberts-insatiable-ambition-is-to-blame/
26. GameDiscoverCo — The state of Steam Early Access graduates: https://newsletter.gamediscover.co/p/the-state-of-steam-early-access-graduates
27. Indie Tooling — Your Early Access launch is probably your real launch: https://indietooling.com/posts/early-access-launch-real-launch
28. Game Developer — Hardspace: Shipbreaker devs' Early Access lessons: https://www.gamedeveloper.com/pc/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access
28a. GDC Vault — Forging Hardspace: Shipbreaker (2020): https://www.gdcvault.com/play/1026825/Forging-Hardspace-Shipbreaker-Creating-Processes
29. Frozenbyte — Starbase Early Access out now: https://www.frozenbyte.com/2021/07/starbase-early-access-out-now/
29a. Wikipedia — Starbase: https://en.wikipedia.org/wiki/Starbase_(video_game)
30. Wikipedia — Dual Universe: https://en.wikipedia.org/wiki/Dual_Universe
31. NamuWiki — X4: Foundations: https://en.namu.wiki/w/X4:%20Foundations
32. Daniel Cook (Lost Garden) — Loops and Arcs: https://lostgarden.com/2012/04/30/loops-and-arcs/
33. Hunicke, LeBlanc, Zubek — MDA paper: https://users.cs.northwestern.edu/%7Ehunicke/MDA.pdf
34. Daedalic — Barotrauma Early Access press release: https://daedalic.prezly.com/multiplayer-sci-fi-submarine-simulator-barotrauma-dives-into-steam-early-access-on-june-5
35. Barotrauma — Two years of Early Access: https://barotraumagame.com/announcements/two-years-of-early-access/
36. Kithop — Pulsar: Lost Colony review dump: https://www.kithop.ca/2015/12/30/pulsar-lost-colony-review-dump/
37. COGconnected — Empyrion hits Steam August 5th: https://cogconnected.com/2015/07/empyrion-galactic-survival-hits-steam-august-5th/
38. Wikipedia — Empyrion: https://en.wikipedia.org/wiki/Empyrion_-_Galactic_Survival
39. Steam — Stationeers: https://store.steampowered.com/app/544550/Stationeers/
40. Wikipedia — Dwarf Fortress: https://en.wikipedia.org/wiki/Dwarf_Fortress
41. Game Developer — Hardened by Fire (vertical slice in a student schedule): https://www.gamedeveloper.com/production/hardened-by-fire-the-trials-of-producing-a-student-capstone-game

**Не удалось прочитать:** форум Dual Universe с заметками беты (сайт не отдал robots.txt), IndieDB про Empyrion и ModDB про Avorion (ошибка сайта). На страницах Empyrion, X4 и EVE нет точного состава на старте, поэтому в таблице там прочерки.
