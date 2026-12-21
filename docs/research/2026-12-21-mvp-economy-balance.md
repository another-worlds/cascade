# ПВ-044. An economy of opportunities (Экономика возможностей MVP)

Status: draft, 2026-12-21. Revised after [review #125](https://github.com/another-worlds/cascade/pull/125), pending Alex and Misha.

**Вывод:** пусть работа рождается из настоящих нужд поселений и ограниченных возможностей их жителей. Игроку есть место там, где он может привезти, добыть, восстановить или сделать нужное.

## Лёше коротко

- Мир живёт сам: воду и топливо расходуют, сырьё превращают в изделия, новые объекты оснащают, повреждённые восстанавливают.
- В центре большинство регулярных нужд покрывают постоянные службы. На фронтире работников меньше, свободных возможностей больше, но выше цена пути и риск.
- Исправный стандартный блок может служить сколько угодно. Для работы механика есть реальные повреждения, монтаж и добровольное обновление техники.
- Если все добывают, склады заполняются и цена падает. Если мало перевозчиков, ждут поставки, подрядчики и запасы поддерживают важные нужды.
- За работу платит конкретный заказчик. В первом опыте деньги ходят между конечными счетами. Долгосрочный денежный режим — отдельное продуктовое решение.
- После гибели можно начать полезную оплачиваемую работу на оборудовании нанимателя. Остались вещи — можно организовать их возврат.
- Все четыре профессии доступны отдельно. Цены и доходы из [приложения](2026-12-21-mvp-economy-balance-experiment.md) — пробные, устойчивость пока не измерена.

| Field | Value |
| --- | --- |
| ID | ПВ-044 |
| Created | 2026-12-21 |
| Checked | 2026-12-21, second review |
| Next check | Before economic briefs are implemented, by 2027-03-21 |
| Kept by | Codex |
| Domain | play |
| Also | vision, tech |
| Tags | economy, cargo-and-logistics, repair-and-modules, stations-and-cities |

## Question

How can an independent world repeatedly offer meaningful paid work without compulsory wear or grinding?

## Summary

Civilian consumption creates recurring orders. Investment and actual events create demand for durable goods. Finite-capacity organizations and players compete to fulfill local, funded needs. Preserve physical and money accounting, local information and voluntary mastery.

## Основания в Cascade

В [видении](../vision.md) и [геймдизайне](../design/vision/game-design.md) NPC (неигровые персонажи) держат экономику без игрока. Игроки занимают места внутри неё. ADR 0049 разрешает повреждения только по событиям, ADR 0050 задаёт разные способы установки. ADR — запись принятых решений.

[ADR 0003–0005](../decisions/README.md) требуют учёта массы и денег целыми базовыми единицами, журнала событий и паспорта вещи. ADR 0007–0008 связывают расход воды с ценой, вводят инерцию рынка и цену пути. BODY-2–3 и WORLD-1–4 сохраняют физические операции и непрерывный мир.

[ПВ-020](2026-12-16-cargo-loop.md), ПВ-022, ПВ-019 и [ПВ-039](2026-12-20-sc-professions.md) описывают сами профессии. Новый вопрос — откуда у этих профессий берётся повторяющаяся работа и кто способен за неё заплатить.

Черновые ПВ-041–043 ([PR #120](https://github.com/another-worlds/cascade/pull/120), [PR #122](https://github.com/another-worlds/cascade/pull/122), [PR #121](https://github.com/another-worlds/cascade/pull/121)) дают смежные решения серверного учёта, добровольной глубины и передачи работы. ПВ-045 ([PR #124](https://github.com/another-worlds/cascade/pull/124)) добавляет ценность изобретений через реальные свойства, воспроизводимость и применение. Выбор режима прав на проекты остаётся отдельным вопросом.

## Что уже испытала индустрия

### Star Citizen: живые механики и замысел StarSim

**2013 — проект.** В документе CIG (Cloud Imperium Games) экономика устроена как сеть узлов. У каждого входные товары, вместимость склада, производительность и выход. При опустевшем складе цена и число предложений растут, при полном падают. NPC перевозят товары без игрока. Постоянные торговые пути действуют первыми. [SC1](https://robertsspaceindustries.com/en/comm-link/engineering/13128-The-Star-Citizen-Economy)

**2019–2020 — разработка.** CIG сообщала о подключении Quantum к службам магазинов. Тони Зуровец в 2020 описал внутренние испытания с двумя миллионами упрощённых агентов, предполагал около 100 тысяч на систему для нужного эффекта. Эти количества относятся к заявленному внутреннему испытанию, а не измеренной вместимости игрового сервера. [SC2](https://robertsspaceindustries.com/en/comm-link/transmission/17416-Star-Citizen-Monthly-Report-November-December-2019), [SC3](https://robertsspaceindustries.com/en/comm-link/transmission/17821-Star-Citizen-Birthday-AMA-Recap)

StarSim (прежний Quantum; агенты назывались Quanta) — фоновая модель людей, работы, навыков, потребностей, имущества и событий. Подробная жизнь агента и реальное появление персонажа могут рассчитываться по-разному. Название и описание в вики вторичны. [SC4](https://starcitizen.tools/StarSim)

**2022 — ограниченное внедрение.** CIG объявляла первые динамические цены водородного и квантового топлива и ремонта в Alpha 3.17 (29.04.2022). Полная страница запуска не отдалась при открытии, но её индексированное сообщение согласуется с прочитанным отраслевым пересказом ограниченного подключения. Это отдельная механика. Она не доказывает симуляцию полной цепи изготовления судов. [SC5](https://robertsspaceindustries.com/en/comm-link/transmission/18553-Alpha-317-Has-Launched), [SC6](https://www.spaceloop.it/en/star-citizen-alpha-3-17-patch-watch-quantum-cluster-missiles-more)

**Live 5.0, 18.12.2026 — что подтверждено.** Текущие страницы поддержки и сообщения об известных проблемах подтверждают реальные грузовые операции, аренду, добычу, переработку, ремонт, изготовление предметов и задания. Официальный список проблем отдельно называет несогласованные грузовые сетки, недоступность арендованных судов и исчезновение имущества при обновлении. [SC7](https://support.robertsspaceindustries.com/hc/en-us/articles/360008918933-Missions-and-Contracts), [SC8](https://support.robertsspaceindustries.com/hc/en-us/articles/360034785754-Commodities), [SC9](https://support.robertsspaceindustries.com/hc/en-us/articles/360056254754-Star-Citizen-Alpha-5-0-Known-Issues), [SC10](https://robertsspaceindustries.com/en/community/devtracker/), [SC12](https://support.robertsspaceindustries.com/hc/en-us/articles/360007981814-Vehicle-Maintenance-Services), [SC14](https://support.robertsspaceindustries.com/hc/en-us/articles/115013172187-Renting-Ships-Equipment), [SC15](https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573-Mining-Basics), [SC17](https://support.robertsspaceindustries.com/hc/en-us/articles/16444523494423-Daily-Life-in-the-Verse)

В действующей альфе тестовые деньги (aUEC, alpha United Earth Credits) зависят от условий испытания, а страховка судов временно у всех базовая и бессрочная. Эти правила не образец постоянных денег и сохранности Cascade. [SC11](https://support.robertsspaceindustries.com/hc/en-us/articles/360006492734-Currencies-of-Star-Citizen-UEC-aUEC-REC-Store-Credit), [SC18](https://support.robertsspaceindustries.com/hc/en-us/articles/360000093467-Ship-Insurance-FAQs)

**Граница вывода:** к дате обзора мы не нашли первичного подтверждения, что полный замысел StarSim с производственными цепями и заменой заданий NPC выпущен в 5.0. Это проектный ориентир с отдельными выпущенными компонентами. Для Cascade надо доказать связность одной цепи, прежде чем добавлять людей и отрасли.

![Причинная цепочка заказа](images/pv-044/01-need-order.svg)

*Схема Codex, 21.12.2026, по модели узлов CIG и нашему видению. Товар, свободный остаток, покупатель и его бюджет образуют одну потребность.*

### X4: экономика с кораблями, фабриками и пределом

Выпущенная X4: Foundations моделирует добычу, производство, транспорт и NPC-фракции. Студия описывает цены как результат предложения и спроса. [X1](https://www.egosoft.com/press/sheet.php?p=x4_foundations), [X3](https://store.steampowered.com/app/392160/X4_Foundations/)

В октябре 2026 экономисты Egosoft объяснили, что локальные дисбалансы дают игроку задачи. Они показали риск обратной связи: транспортный затор вызывает нехватку товара, появляются новые перевозчики и затор растёт. Основная конечная потребность их экономики связана с уничтожением, разработчикам хотелось бы больше гражданских товаров. [X2](https://store.steampowered.com/oldnews/?appgroupname=X4%3A+Foundations&appids=392160&enddate=1793516400&feed=steam_community_announcements)

Для Cascade берём ограниченные мощности, местные запасы и реальное перемещение. Гражданский спрос важнее регулярного уничтожения. Если мир достаточно снабжён, часть заводов и заявок временно останавливается.

![География поставок](images/pv-044/02-five-centres.svg)

*Схема Codex, 21.12.2026. Пробные потоки воды между пятью центрами Cascade; источник чисел — отдельное приложение, принцип местных потоков — X4.*

### Elite Dangerous: фоновые изменения и развитие поселений

В 2014 Frontier описывала изменение цен под влиянием сделок игроков. Руководство выпущенной игры описывает влияние фракций и торговые возможности при изменении местных состояний. [ED1](https://frontier-drupal.s3-eu-west-1.amazonaws.com/production/frontier-corp/s3fs-public/press-releases/financial/Frontier%20Developments%20plc%20Annual%20Report%20and%20Accounts%202014.pdf), [ED2](https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-GAME-MANUAL.pdf)

В руководствах сообщества BGS (Background Simulation, фоновая симуляция) связывает задания, торговлю и другие действия с хозяйственным и политическим состоянием района. Они полезны как наблюдение, но формулы и причинность внутри сервера основаны на ограниченном опыте игроков. Field Manual ссылается на Complete BGS Guide, поэтому считаем это одним семейством наблюдений. [ED3](https://sinc.science/guides/sinc/), [ED4](https://edfieldmanual.com/wiki/BGS)

В Trailblazers 2025 игроки получили строительство поселений, снабжение строек материалами и выбор хозяйственной специализации. В третьем обновлении переработали связи заведений и портов, которые меняют доступные товары. Последнее известно из зеркала заявления студии, а не самостоятельного испытания. [ED5](https://store.steampowered.com/news/posts/?appids=359320&enddate=1741968031&feed=steam_community_announcements), [ED6](https://devtrackers.gg/elite-dangerous/p/46291709-elite-dangerous-trailblazers-update-3-wednesday-april-30)

Берём развитие объектов как конечный материальный спрос. У каждого завершённого проекта должен быть результат в мире и прекращение соответствующих заявок. Для Cascade доставка остаётся физическим событием; изменение общего рейтинга района не заменяет товар в хранилище.

### EVE Online: деньги, издержки и риск

CCP публикует ежемесячные экономические отчёты (MER, Monthly Economic Report) отдельно по выпуску, разрушению, цене, денежному притоку и обращению. Источники денег и платежи между счетами различаются. Уже в 2010 студия отмечала рост денежной массы около 5% в месяц как неустойчивый и сложность управления налогами. [E1](https://cdn1.eveonline.com/community/csm/CSM_CCP_Meetings-part-2_15-17_12_2010.pdf), [E2](https://cdn1.eveonline.com/community/QEN/QEN_Q2-2010.pdf)

В феврале 2026 скорость обращения денег снижалась. В апреле приток денег упал, в мае вырос на 26%, в июле денежная масса уменьшилась. Осенью изменение количества активных денег было неодинаковым даже по знаку. [E8](https://www.eveonline.com/news/view/monthly-economic-report-february-2026), [E7](https://www.eveonline.com/news/view/monthly-economic-report-april-2026), [E6](https://www.eveonline.com/news/view/monthly-economic-report-may-2026), [E9](https://www.eveonline.com/news/view/monthly-economic-report-july-2026), [E10](https://www.eveonline.com/news/view/monthly-economic-report-october-2026), [E11](https://www.eveonline.com/news/view/monthly-economic-report-november-2026)

Это не просто инфляция. Деньги могут быть на счетах бездействующих владельцев, товары и труд могут быть недоступны, даже если суммарный баланс велик. Изменения активных денег не тождественны эмиссии.

В 2020 CCP описывала избыток денег и ресурсов; в 2021 шла поэтапная перераспределительная реформа. В собственном отчёте о новичках студия признала, что слишком мало попробовавших игроков закрепляются в EVE. [E3](https://www.eveonline.com/es/news/view/the-eve-online-ecosystem-outlook2), [E4](https://www.eveonline.com/news/view/eve-online-july-status-update), [E5](https://www.eveonline.com/news/view/from-extraction-to-production)

В устройстве рынка полезны конечное обеспечение заявок и стоимость их изменения, различение платы владельцу и изъятия денег. Курьерский договор защищает груз залогом. Для Cascade обязательный крупный залог сделал бы бедного новичка безработным, поэтому выбираем договор ограниченного доступа к оснастке работодателя. [E13](https://support.eveonline.com/hc/en-us/articles/203218962-Broker-Fee-and-Sales-Tax), [E14](https://www.eveonline.com/zh/news/view/broker-relations), [E15](https://support.eveonline.com/hc/en-us/articles/203218982-Courier-Contracts), [E16](https://support.eveonline.com/hc/en-us/articles/203218932-Buy-and-Sell-Orders)

Динамическая выплата за бой в разных районах EVE служила распределению доходов и риска. Анализ спекулятивного накопления PLEX (особого актива EVE) показывает, что ликвидность и доступ могут ухудшаться из-за особенностей хранения. Это другая категория актива, нам не нужны глобальные котировки или её денежная модель. [E12](https://www.eveonline.com/news/view/dynamic-frontiers-update), [E17](https://www.eveonline.com/news/view/global-plex-market-and-friction-free-trade)

![Деньги в двух опытах](images/pv-044/03-cash-profile.svg)

*Схема Codex, 21.12.2026. Рассчитанный стартовый баланс казны и отдельный стресс. Единица — кредит Cascade, это проверочная гипотеза. Подход к измерению потоков вдохновлён отчётами EVE.*

### Albion Online: товар изготовлен и имеет историю

В раннем Albion NPC-рынок закупал изготовленную игроками экипировку, чтобы передать её в добычу из существ и сундуков. В историческом описании часть вещей удалялась для поддержания спроса. Действующий тогда рынок подтверждён патчем 23.09.2020: вещи стали сохранять имя изготовителя, был исправлен сбой распределения. Текущие параметры не проверены. [AL1](https://store.steampowered.com/news/posts/?appids=761890&enddate=1603283570&feed=steam_community_announcements), [AL2](https://www.mmorpg.com/news/getting-shady-on-the-black-market-the-team-explains-how-2000096073)

Прямое удаление годного оборудования расходилось бы с нашим видением. Передача произведённого изделия следующему владельцу и сохранение его истории подходят.

### Diablo III: когда удобный рынок вытесняет саму игру

Blizzard изначально хотела безопасный и удобный обмен, но обнаружила, что аукцион поощряет игроков ждать выгодной сделки вместо поиска хороших предметов в бою. В 2013 разработчик Travis Day сформулировал проблему, затем студия объявила прекращение обоих видов аукциона 18 марта 2014. [D2](https://news.blizzard.com/en-gb/article/10056636/developer-journal-itemization-update), [D1](https://news.blizzard.com/en-us/article/10974978/diablo-iii-auction-house-update)

Предел переноса: Diablo — игра с другим основным занятием. Торговля и организация поставок в Cascade сами могут быть полноценными профессиями. Убирать рынок пришлось бы за счёт нашего видения.

Наша проверка другая: заказ не может автоматически выполнять физическую работу. Если лучший способ успеха для всех четырёх профессий — бесконечно перекладывать заявки и получать плату без изготовления, перемещения или обслуживания, экономика подменяет игровой мир. Правильная торговая прибыль возможна на реальном пути, времени, управлении запасами и полезных услугах.

## Выбор рабочей конфигурации

| Модель | Польза | Цена |
| --- | --- | --- |
| A. NPC-фракции с военным спросом, X4 | Работа даже без игроков, быстрый оборот вещей | Потребность в регулярных разрушениях |
| B. Преимущественно игроковый рынок, EVE/Albion | Специализация, сильная роль потерь и торговли | Слабее защита при низком онлайне, высокие входные и рыночные риски |
| C. Гражданские нужды, конечные склады, бюджеты и мощность NPC | Возможности возникают из реальных задач, мир продолжает жить | Учет каждого источника расхода и денег, управление очередями, проверки |

**Выбрана C.** Нормальная жизнь потребляет реальные ресурсы, а оборудование остаётся долговечным. Работа появляется там, где у потребителя есть установленная потребность, свободный бюджет и не хватает внутреннего исполнителя.

- NPC имеют собственное время, оборудование, маршруты, запасы и местные сведения. Они не ждут героя, не копируются, не принимают работы сверх своих возможностей.
- Заказчик резервирует цену и подтверждённое количество. Неизвестная потеря груза не раскрывается через изменение денег. Оплата строго один раз за принятый результат.
- Цена меняется по свободному наличию и ожидаемому расходу с задержкой. Например, в приложении прежняя цена 32 кр, склад почти пуст, новая расчётная цена 64. Следующий обзор поднимает её лишь до 40. При появлении товара она снова снижается.
- В центре выше число NPC, ниже доля свободных возможностей, более надёжно снабжение. На фронтире степень риска и доступа определяет выгоду, уезжать из центра необязательно.
- После работы и после гибели можно пользоваться обычными услугами и наёмным оборудованием. Предметы остаются в мире согласно правилам.
- Снабжение, изготовление и глубокая работа мастера зависят от реально нужных свойств. Проект с лучшим тепловым режимом может уменьшить порчу материала или расход энергии; цена зависит от полезности и расходов. Это связывает ПВ-045 и экономику, решения об исключительных правах не предполагаются.

**Новизна ПВ-044 внутри Cascade:** формирование одного заказа из конечной нужды, подтверждённого дефицита и денег заказчика, ограниченная производительность NPC, защита жизненно важного снабжения и отдельный денежный учёт. ПВ-020 и ПВ-039 описали действия профессий, здесь описана связь этих профессий с общим спросом.

## What we take

| What | Why | Where | Status |
| --- | --- | --- | --- |
| Local stock and delayed pricing | real demand and path | all centres | proposed |
| NPC capacity and independent provisioning | low-online continuity | centre/frontier | proposed |
| Civilian consumption and actual investment | jobs without wear | settlements | proposed |
| Money flow and transaction reconciliation | funded work | core | proposed |
| Physical turnover and persistent maker history | value of making and trading | workshops | proposed |

## What we do not take

| What | Reason |
| --- | --- |
| Destruction as primary demand | peaceful durable world |
| Infinite merchant or cloned rewards | no funded buyer or physical output |
| Random disposal of usable gear | no event under ADR 0049 |
| NPCs waiting for a player | continuity under WORLD-3 |
| Instant global market for physical goods | path and information have a cost |

## Вопросы Лёше и границы предложения

### Денежный режим после проверки MVP

Для первого воспроизводимого опыта предлагаю конечную денежную массу с явным казначейством. Это обратимая конфигурация испытания, а не принятый закон экономики. Она проверяет причину каждой выплаты и выявляет нехватку доступных денег.

| Вариант | Цена |
| --- | --- |
| 1. Фиксированная масса в первой пробе (рекомендация) | Легче проверить деньги, но длительное накопление может осушить оборот. |
| 2. Ограниченный выпуск и изъятие по заранее названным событиям | Нужны отдельный журнал и критерии. Ошибочный выпуск ведёт к росту цен и доступности не по труду. |
| 3. Явные переводы с внешними системами | Связывает будущие системы, но требует границы и дополнительной модели для объяснения денег. |

Сначала проводим опыт 1. Порог пересмотра в приложении соответствует потере половины резерва казны. Если при проверках оборот не восстанавливается или жизненно важное снабжение выходит за критерии, сравниваем 2 и 3. Принятие постоянного режима — отдельное решение Лёши и Миши в предусмотренном порядке. 

Ещё одно решение понадобится перед включением полного разрушения арендованного жилого узла: как исполнить обязательство пробуждения, если место физически уничтожено. Для текущего опыта это исключённый сценарий в ТЗ 12. 

### Другие границы

Пять центров, четыре самостоятельные профессии, один уровень управления и физическая сохранность остаются. Числа, сроки и вместимости уточняются испытанием. Правила, принятые в ADR, меняются только через обычный процесс, результаты ПВ не заменяют решения.

## Отдельное приложение

[Числовая конфигурация, правила для экономических ТЗ и приёмка](2026-12-21-mvp-economy-balance-experiment.md). Проверка 0, 1, 8 и 16 игроков, кризисы, потери, налоги, бюджет и пробная цена. Эти работы отделены от исследования практики. Полёт, новая геометрия и передача вещей с тестовыми заказами могут проверяться до автономной экономики.

## Словарик

- NPC — персонаж, действующий под управлением мира.
- StarSim, Quantum, Quanta — фоновая модель Star Citizen, её прежнее название и упрощённые агенты.
- BGS — фоновая модель состояния фракций и поселений Elite Dangerous.
- SCU — единица грузового объёма, не массы.
- Рефайнинг — переработка сырья, например отделение металла от пустой породы.
- Ликвидность — доступность денег для текущих платежей. Денежная масса включает и неиспользуемые остатки.
- Казначейство — учтённый счет общественных закупок, а не бесконечный источник средств.
- Котировка — местная цена предложения, окончательная цена учитывает обязательства и согласованный бюджет.

## Sources

Все даты чтения — 21.12.2026. [студия] — собственные сообщения разработчика, документация, данные или коммерческое описание, их обещания отделены от факта выпуска. [обзор] — вторичное свидетельство, [вики] и [игроки] — наблюдения и неполная информация. 48 записей, 47 страниц с прочитанным содержанием, SC5 — только индексированный текст и отдельно указанная вторичная сверка. Это проверяемость корпуса, а не 47 независимых экспериментов.

| ID | Вес | Дата публикации | Источник | Что подтверждает |
| --- | --- | --- | --- | --- |
| SC1 | [студия] | 2013 | [CIG: The Star Citizen Economy](https://robertsspaceindustries.com/en/comm-link/engineering/13128-The-Star-Citizen-Economy) | замысел узлов, запасов, NPC и заданий |
| SC2 | [студия] | 2019 | [Monthly Report November–December](https://robertsspaceindustries.com/en/comm-link/transmission/17416-Star-Citizen-Monthly-Report-November-December-2019) | работа над подключением Quantum |
| SC3 | [студия] | 2020 | [Birthday AMA: Tony Zurovec](https://robertsspaceindustries.com/en/comm-link/transmission/17821-Star-Citizen-Birthday-AMA-Recap) | до 2 млн агентов в опыте; ввод данных ограничен |
| SC4 | [вики] | прочитано 21.12.2026 | [StarSim](https://starcitizen.tools/StarSim) | термин StarSim, статус проекта; вторичный |
| SC5 | [студия] | 2022 | [Alpha 3.17 Fueling Fortunes](https://robertsspaceindustries.com/en/comm-link/transmission/18553-Alpha-317-Has-Launched) | первая итерация цен, текст поискового индекса; при открытии неполная страница |
| SC6 | [обзор] | 2022-03-31 | [Spaceloop: Patch Watch 3.17](https://www.spaceloop.it/en/star-citizen-alpha-3-17-patch-watch-quantum-cluster-missiles-more) | ограниченное тестовое подключение Quantum |
| SC7 | [студия] | 2025-06-22 | [Missions and Contracts](https://support.robertsspaceindustries.com/hc/en-us/articles/360008918933-Missions-and-Contracts) | доставка, сбор, услуги, разделение наград |
| SC8 | [студия] | 2026, актуальная справка | [Commodities](https://support.robertsspaceindustries.com/hc/en-us/articles/360034785754-Commodities) | торговля и рефайнинг |
| SC9 | [студия] | 2026-12-19 | [Alpha 5.0 Known Issues](https://support.robertsspaceindustries.com/hc/en-us/articles/360056254754-Star-Citizen-Alpha-5-0-Known-Issues) | проблемы грузовых сеток, аренды и инвентаря |
| SC10 | [студия] | 2026-12 | [Devtracker 5.0 LIVE](https://robertsspaceindustries.com/en/community/devtracker/) | выпуск 5.0 |
| SC11 | [студия] | справка, 2026 | [Currency](https://support.robertsspaceindustries.com/hc/en-us/articles/360006492734-Currencies-of-Star-Citizen-UEC-aUEC-REC-Store-Credit) | тестовая валюта Alpha, правила сброса |
| SC12 | [студия] | справка, 2026 | [Vehicle Maintenance](https://support.robertsspaceindustries.com/hc/en-us/articles/360007981814-Vehicle-Maintenance-Services) | топливо, повреждения, пополнение |
| SC13 | [студия] | 2018 | [Shipyard: Fuel Mechanics](https://robertsspaceindustries.com/en/comm-link/engineering/16517-The-Shipyard-Fuel-Mechanics) | 3.1 и планы; помощь до ограничения ресурса |
| SC14 | [студия] | справка, 2026 | [Renting Ships & Equipment](https://support.robertsspaceindustries.com/hc/en-us/articles/115013172187-Renting-Ships-Equipment) | аренда и срок вне сеанса |
| SC15 | [студия] | справка, 2026 | [Mining Basics](https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573-Mining-Basics) | сканирование, раскол и извлечение |
| SC16 | [студия] | 2025-06-22 | [Ships and Vehicles](https://support.robertsspaceindustries.com/hc/en-us/articles/360002696273-Ships-and-Vehicles) | специализация техники и ролей |
| SC17 | [студия] | справка, 2026 | [Daily Life](https://support.robertsspaceindustries.com/hc/en-us/articles/16444523494423-Daily-Life-in-the-Verse) | ремесло, сырьё, заказы, риск; не доказательство полного StarSim |
| SC18 | [студия] | справка, 2026 | [Ship Insurance FAQs](https://support.robertsspaceindustries.com/hc/en-us/articles/360000093467-Ship-Insurance-FAQs) | тестовая страховка отличается от будущей |
| X1 | [студия] | 2018 | [X4 press kit](https://www.egosoft.com/press/sheet.php?p=x4_foundations) | товары и производство NPC |
| X2 | [студия] | 2026-10-21 | [Interview with Michael & Ketraar](https://store.steampowered.com/oldnews/?appgroupname=X4%3A+Foundations&appids=392160&enddate=1793516400&feed=steam_community_announcements) | локальные дисбалансы, пробки, военный спрос |
| X3 | [студия] | 2018, актуальная карточка | [X4 store](https://store.steampowered.com/app/392160/X4_Foundations/) | существующий продукт, действующая автономная экономика; одна студия с X1 |
| E1 | [студия] | 2010 | [CCP/CSM minutes](https://cdn1.eveonline.com/community/csm/CSM_CCP_Meetings-part-2_15-17_12_2010.pdf) | неустойчивый рост денег |
| E2 | [студия] | 2010 | [QEN Q2](https://cdn1.eveonline.com/community/QEN/QEN_Q2-2010.pdf) | учёт источников и изъятий |
| E3 | [студия] | 2020-12-27 | [EVE Ecosystem Outlook](https://www.eveonline.com/es/news/view/the-eve-online-ecosystem-outlook2) | избыток денег, минералов, активов |
| E4 | [студия] | 2021-07 | [July Status Update](https://www.eveonline.com/news/view/eve-online-july-status-update) | сложность входа, малое число новичков закрепляется |
| E5 | [студия] | 2021-11-12 | [From Extraction to Production](https://www.eveonline.com/news/view/from-extraction-to-production) | переход от дефицита к перераспределению |
| E6 | [студия] | 2026-06-08 | [MER May](https://www.eveonline.com/news/view/monthly-economic-report-may-2026) | рост денежного притока |
| E7 | [студия] | 2026-05-11 | [MER April](https://www.eveonline.com/news/view/monthly-economic-report-april-2026) | различные направления показателей |
| E8 | [студия] | 2026-03-06 | [MER February](https://www.eveonline.com/news/view/monthly-economic-report-february-2026) | скорость обращения, цены |
| E9 | [студия] | 2026-08-07 | [MER July](https://www.eveonline.com/news/view/monthly-economic-report-july-2026) | сезонность и уменьшение денежной массы |
| E10 | [студия] | 2026-11-09 | [MER October](https://www.eveonline.com/news/view/monthly-economic-report-october-2026) | активные деньги +1,1 трлн после −144,7 |
| E11 | [студия] | 2026-12-07 | [MER November](https://www.eveonline.com/news/view/monthly-economic-report-november-2026) | изменение активных денег около −22 трлн |
| E12 | [студия] | 2020-11-10 | [Dynamic Frontiers Update](https://www.eveonline.com/news/view/dynamic-frontiers-update) | динамические выплаты по зоне и риску |
| E13 | [студия] | 2026-03-02 | [Broker Fee and Sales Tax](https://support.eveonline.com/hc/en-us/articles/203218962-Broker-Fee-and-Sales-Tax) | учёт платы владельцу и стока отдельно |
| E14 | [студия] | 2020 | [Broker Relations](https://www.eveonline.com/zh/news/view/broker-relations) | полное обеспечение заказов, плата за изменение |
| E15 | [студия] | 2021-08-23 | [Courier Contracts](https://support.eveonline.com/hc/en-us/articles/203218982-Courier-Contracts) | залог и судьба контракта при уничтожении |
| E16 | [студия] | 2020 | [Buy and Sell Orders](https://support.eveonline.com/hc/en-us/articles/203218932-Buy-and-Sell-Orders) | сведение заявок |
| E17 | [студия] | 2025-06-27 | [Global PLEX Market](https://www.eveonline.com/news/view/global-plex-market-and-friction-free-trade) | студия объясняет накопление и спекуляцию особым активом |
| ED1 | [студия] | 2014 | [Frontier annual report](https://frontier-drupal.s3-eu-west-1.amazonaws.com/production/frontier-corp/s3fs-public/press-releases/financial/Frontier%20Developments%20plc%20Annual%20Report%20and%20Accounts%202014.pdf) | модель цен по сделкам |
| ED2 | [студия] | 2015 | [Elite Dangerous manual](https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-GAME-MANUAL.pdf) | фракции, влияние и рыночные возможности |
| ED3 | [игроки] | 2024 | [Complete BGS Guide](https://sinc.science/guides/sinc/) | наблюдаемое влияние действий и состояний |
| ED4 | [вики] | 2026 | [Field Manual BGS](https://edfieldmanual.com/wiki/BGS) | сводка; ссылается на руководство сообщества, не независима |
| ED5 | [студия] | 2025-02-28 | [System Colonisation guide](https://store.steampowered.com/news/posts/?appids=359320&enddate=1741968031&feed=steam_community_announcements) | стройка и специализация поселений |
| ED6 | [обзор] | 2025-04-30 | [Trailblazers Update 3, зеркало заявления](https://devtrackers.gg/elite-dangerous/p/46291709-elite-dangerous-trailblazers-update-3-wednesday-april-30) | изменённые связи хозяйств; вторичное зеркало |
| AL1 | [студия] | 2020-09-23 | [Albion Patch 5](https://store.steampowered.com/news/posts/?appids=761890&enddate=1603283570&feed=steam_community_announcements) | фактически работал рынок, исправление распределения |
| AL2 | [обзор] | 2017-06-02 | [Getting Shady on the Black Market](https://www.mmorpg.com/news/getting-shady-on-the-black-market-the-team-explains-how-2000096073) | исторический механизм закупок и выбытия, пересказ |
| D1 | [студия] | 2013 | [Diablo III Auction House Update](https://news.blizzard.com/en-us/article/10974978/diablo-iii-auction-house-update) | решение убрать обе формы аукциона |
| D2 | [студия] | 2013 | [Developer Journal: Itemization](https://news.blizzard.com/en-gb/article/10056636/developer-journal-itemization-update) | рынок вытеснял основную игру, налоги не универсальное лекарство |

Не засчитаны как открытые: CIG 3.13 postmortem и отчёт мая 2023 (при открытии — пустая оболочка), страница объявления Albion 2017 и форум разработчиков 2023 (ошибка доступа), руководство X4 5.10 (проверка браузера). Не считаем повторяющиеся языковые версии и копии одного отчёта отдельными доказательствами. Изображение интерфейса не доказывает серверную причинность.

## Change log

| Date | Who | Type | What |
| --- | --- | --- | --- |
| 2026-12-21 | Codex | revised draft | PR #125 review: moved numerical experiment to appendix; SC timeline, Elite BGS, Diablo failure, evidence register, illustrations, decision options |
| 2026-12-21 | Codex | created | Initial review and selected configuration; conclusion preserved |
