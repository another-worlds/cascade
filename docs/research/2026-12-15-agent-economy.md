# Agent economy on routes (Экономика из агентов на маршрутах)

Status: research, 2026-12-15. Backs item 10 of [../vision.md](../vision.md).
Claude's assessments, not tested in play. The full text is in Russian below;
every claim links the page it was read on. **[не проверено]** marks what the
page did not confirm.

---

## Вопрос

Алекс 15 декабря: «транспортная симуляция, реально, там, где есть затраты,
цели, генерация и агенты соблюдают эти цели, и это как-то влияет на мир.
Такая база экономическая». Пример Михи: «едет молочный трак, его если грабят,
то цена на молоко увеличивается». Как это делают игры и транспортное
моделирование, что из этого брать и где ловушки.

## Главное

1. **Идея стандартная для транспортного моделирования и редкая для игр.**
   В MATSim у каждого агента есть план дня, его исполняют в симуляции,
   оценивают как полезность и часть агентов перепланирует; цикл повторяют,
   пока средняя оценка не устоится. В играх чаще считают поток товара
   по связям, а не отдельные рейсы с целями (Victoria 3, OpenTTD).
2. **Цена от события на маршруте в играх уже есть, но обычно как ослабление
   связи, а не как пропавший конкретный груз.** Victoria 3: налёты на
   конвои снижают эффективность морского пути, и по нему везут меньше
   товара. Cascade может пойти дальше: пропадает конкретная партия, и цена
   растёт, потому что она не доехала.
3. **У Cascade уже есть половина основы:** рынок с инерцией и перевозчики,
   которые меняют план по цене (ADR 0008), и обобщённая цена пути
   (ADR 0011). Новое — агенты с собственными целями и маршрутами
   в пространстве и события на этих маршрутах.
4. **Главные ловушки:** замкнутая экономика, которая пересыхает (Ultima
   Online), накопление мелких ошибок в цепочке цен (Victoria 3) и цена
   вычислений на тысячи агентов (решается уровнями детализации симуляции,
   как в Kingdom Come и в очередной модели MATSim).

## 1. Транспортное моделирование

- **MATSim: цикл план → исполнение → оценка → перепланирование.**
  Каждый синтетический житель хранит несколько планов дня; «each plan is
  composed of a daily activity chain and an associated score». Выбранные
  планы исполняет симуляция движения (mobsim). Оценка — это полезность:
  «The score can be interpreted as an econometric utility». Около 10 %
  агентов на каждой итерации меняют план (время выезда, маршрут, вид
  транспорта, цель). Цикл повторяют, «until the average population score
  stabilizes»; результат — стохастическое равновесие пользователей,
  а не оптимум системы. Horni, Nagel, Axhausen (ред.), *The Multi-Agent
  Transport Simulation MATSim*, Ubiquity Press, 2016, DOI 10.5334/baw,
  открытый доступ: https://library.oapen.org/bitstream/20.500.12657/32162/1/613715.pdf
- **MATSim: дешёвая модель движения.** Стандартная симуляция QSim —
  очередь на каждом звене сети: «As MATSim is designed for large-scale
  scenarios, it adopts the computationally efficient queue-based approach».
  Источник тот же.
- **Грузы в MATSim: перевозчик как фирма с контрактами.** «Each carrier
  agent represents a firm with a vehicle fleet, depots and contracts.»
  Контракт — что везти, откуда, куда, окна погрузки и доставки. План
  перевозчика — расписание рейсов на каждую машину. Оценка — собственная
  функция полезности: расстояние, время, постоянные затраты, штрафы
  за опоздание. Между итерациями перевозчик перестраивает рейсы,
  перекладывает груз между машинами, добавляет или убирает машины.
  Zilske, Schröder, Nagel, Liedtke, *Adding freight traffic to MATSim*,
  TU Berlin, 2012: https://svn.vsp.tu-berlin.de/repos/public-svn/publications/vspwp/2012/12-02/2012-02-29_freight-implementation.pdf
- **Обобщённая цена пути** (время, деньги и тяготы пути в одной единице)
  — повседневный инструмент моделей, которые делает команда Алекса;
  в Cascade она уже принята как план в
  [ADR 0011](../decisions/0011-one-cost-map-for-balance.md).

→ *Cascade:* перевозчик-агент = контракт (цель) + маршрут (план) +
обобщённая цена (оценка). Риск грабежа — ещё одна составляющая
обобщённой цены.

## 2. Игры

- **Victoria 3: рынок из заказов, связи из инфраструктуры.** Ведущий
  дизайнер Микаэль Андерссон: добывающие отрасли — «taps (a.k.a. faucets)»,
  население потребляет по богатству и доступности товара, инфраструктура
  решает, сколько заказов доходит до национального рынка; цена считается
  из предложения и спроса по заказам. Цель дизайна — уйти от проблем
  замкнутой экономики, включая «iterative imbalancing», когда мелкие
  ошибки накапливаются. Цена решения: нет складов, нет раздельных цен
  покупки и продажи. Game Developer, 12 января 2023:
  https://www.gamedeveloper.com/design/deep-dive-modeling-the-global-economy-in-victoria-3
- **Victoria 3: морские пути и налёты.** Морской путь нужен, чтобы
  заморская область была в рынке; если связь разорвана, область «cannot
  access the market and thus forms its own isolated enclave». Налёты
  на конвои снижают эффективность пути, а эффективность «affects the trade
  route competitiveness and by extension the quantity of goods shipped».
  Dev diary 39: https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-39-shipping-lanes .
  После переделки торговли пути под атакой «will start shrinking over
  time». Dev diary 54: https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-54-trade-revisions .
  Прямой рост цены от налёта на страницах не описан **[не проверено]**;
  он следует из меньшего потока товара.
- **Elite Dangerous: соседние рынки влияют друг на друга.** По рассказу
  Frontier до выхода игры: цены задают спрос и предложение, рынки «not
  isolated but affect their near neighbours», маленькую экономику может
  сдвинуть один игрок, на торговых путях торговцев ждут пираты. Это
  описание задуманного, а не проверка в игре. PC Gamer, 29 апреля 2014:
  https://www.pcgamer.com/uk/elite-dangerouss-trading-systems-detailed-by-frontier
- **X4: Foundations: вселенная живёт без игрока.** Мир активен и без
  игрока, «involving simulated trade, combat, piracy». Подробностей
  о том, как корабли возят товар, страница не даёт **[не проверено]**.
  https://en.wikipedia.org/wiki/X4:_Foundations . В геймдизайне Cascade
  X4 и StarSim уже названы ориентирами
  ([геймдизайн](../design/vision/game-design.md), раздел «Экономика: мир живёт сам»).
- **OpenTTD, cargodist: у груза есть цель.** Груз получает пункт
  назначения и садится только в транспорт, который туда идёт; спрос
  пересчитывают периодически, поэтому изменения видны через несколько
  игровых дней; ближние станции получают больше груза, чем дальние;
  связь, где груза больше, чем мест, рисуется жёлтым или красным.
  https://wiki.openttd.org/en/Manual/Passenger%20and%20cargo%20distribution
- **Mount & Blade II: Bannerlord: война двигает цены.** Цены поднимаются
  и падают по излишку и дефициту, «Wars will drive up prices for weapons
  and horses». PCGamesN: https://www.pcgamesn.com/mount-blade-ii-bannerlord/economy-trade-system .
  Как именно грабёж караванов и деревень меняет цены, прочитанная
  страница не описывает **[не проверено]**.
- **EVE Online: экономику показывают цифрами.** Ежемесячный
  экономический отчёт: добыча, производство, уничтожение, индексы,
  денежная масса, источники и стоки, сырые данные для скачивания.
  https://www.eveonline.com/news/view/monthly-economic-report-may-2025

→ *Cascade:* ограбление — это не «−20 % к эффективности пути», а конкретный
факт: груз перешёл из запаса перевозчика к грабителю (ADR 0004). Цена
в пункте назначения растёт, потому что партия не доехала, с той же
инерцией, что в ADR 0008.

## 3. Цена вычислений

- **Kingdom Come: Deliverance II.** Около 2 400 NPC с распорядком дня
  живут и тогда, когда игрок далеко; чтобы уложиться в кадр и память,
  команда ввела уровни детализации для симуляции ИИ, а сценарии почти
  не знают об этих уровнях. Petr Smrcek, Warhorse, GDC 2026:
  https://gdcvault.com/play/1035718/Supporting-Thousands-of-NPCs-in
- **MATSim** держит масштаб очередной моделью звеньев (см. выше).

→ *Cascade:* вне глаз игрока агент свёрнут в паспорт, как всё в каскаде,
и едет по очереди на звене маршрута. При встрече с игроком его позиция
должна быть известна непрерывно, чтобы корабль появился там, где он
действительно был (WORLD-2, WORLD-4).

## 4. Ловушки

1. **Замкнутая экономика пересыхает.** В Ultima Online экосистема
   сначала была замкнутым кругом с общим запасом: игроки резали овец
   и копили шерсть, «the central bank ran out of wool, and then couldn't
   spawn more sheep». ИИ животных отключили отдельно, из-за цены
   вычислений. Раф Костер: https://www.raphkoster.com/?p=46439 ,
   устройство системы: https://raphkoster.com/?p=517 . Нужны явные
   источники и стоки, и проверка, что ни один ресурс не кончается
   от поведения одной группы.
2. **Мелкие ошибки копятся в цепочке цен** («iterative imbalancing»,
   Victoria 3, ссылка выше). У Cascade защита уже есть: целые числа
   и законы сохранения в ядре (ADR 0003, 0004) и тесты массы.
3. **Агенты играют лучше людей.** Риск, записанный 12 декабря
   ([research/2026-12-12-ideas.md](2026-12-12-ideas.md)): агент, который
   всегда выбирает лучший маршрут, вытесняет игрока. MATSim сам ищет
   равновесие пользователей, а не идеальный план, и меняет план только
   у части агентов за раз; это естественный ограничитель.
4. **Скриптовое событие вместо причины.** Если цена растёт от события
   «ограбление», а не от недоехавшей партии, правителю нечего
   расследовать. Цена должна расти только через запасы и поставки.

## 5. Как это оформляют в документах

- Paradox описывает систему в отдельном дневнике разработчика: что
  моделируют, какие решения и чем пожертвовали (дневники 39 и 54,
  статья Андерссона выше).
- MATSim описан как цикл из шагов с понятным входом и выходом
  (книга выше, глава 1).
- В Cascade то же раскладывается по уже принятым местам: пункт в
  [vision.md](../vision.md) (что и зачем, слова Алекса), этот обзор
  (практика и источники), а при реализации — ADR с разделом «Proven by»
  и тесты, как у [ADR 0008](../decisions/0008-time-haulage-and-a-market-with-inertia.md).

## Источники

- https://library.oapen.org/bitstream/20.500.12657/32162/1/613715.pdf — книга о MATSim (2016)
- https://svn.vsp.tu-berlin.de/repos/public-svn/publications/vspwp/2012/12-02/2012-02-29_freight-implementation.pdf — грузы в MATSim (2012)
- https://www.gamedeveloper.com/design/deep-dive-modeling-the-global-economy-in-victoria-3 — экономика Victoria 3 (2023)
- https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-39-shipping-lanes — морские пути и налёты
- https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-54-trade-revisions — переделка торговли
- https://www.pcgamer.com/uk/elite-dangerouss-trading-systems-detailed-by-frontier — торговля в Elite Dangerous (2014)
- https://en.wikipedia.org/wiki/X4:_Foundations — X4: Foundations
- https://wiki.openttd.org/en/Manual/Passenger%20and%20cargo%20distribution — cargodist в OpenTTD
- https://www.pcgamesn.com/mount-blade-ii-bannerlord/economy-trade-system — экономика Bannerlord
- https://www.eveonline.com/news/view/monthly-economic-report-may-2025 — экономический отчёт EVE
- https://gdcvault.com/play/1035718/Supporting-Thousands-of-NPCs-in — тысячи NPC в Kingdom Come (GDC 2026)
- https://www.raphkoster.com/?p=46439 и https://raphkoster.com/?p=517 — экосистема Ultima Online
