# ПВ-039 · Перевозка и торговля в Star Citizen на конец 2026 года (живая версия 5.0)

Заметки к ПВ-039. Дата: 2026-12-20. Продолжают и проверяют ПВ-020 (`docs/research/2026-12-16-cargo-loop.md`, цикл перевозки по 3.24–4.10 и 5.0 PTU), файл `cascade/cargo-loop/research/2026-12-16-star-citizen-hauling.md` и грузовые разделы ПВ-037 (`docs/research/2026-12-20-sc-world-scale.md`). Что там уже есть и не изменилось, здесь не повторяется подробно: дана ссылка и отмечено «подтверждено».

**Текущая версия.** Alpha 5.0 вышла в живой мир 18.12.2026, сборка 5.0.0-LIVE.13459838, без вайпа (долгое хранение LTP сохранено) [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0) [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe). До неё в живом мире была 4.10.3 (12.11.2026) [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3). 4.11 переименовали в 5.0 в ноябре 2026: по словам CIG в пересказе, сборка слишком большая и «requires a whole new label» [обзор: MassivelyOP, 08.11.2026](https://massivelyop.com/2026/11/08/star-citizen-relabels-alpha-4-11-to-alpha-5-0-and-dates-its-next-intergalactic-aerospace-expo-free-fly-event/).

Пометки веса: **[студия]** CIG/RSI (патч-ноты, comm-link, Spectrum, база знаний); **[студия через зеркало]** текст CIG, прочитанный на api.star-citizen.wiki, потому что robertsspaceindustries.com рисует страницы скриптом и не отдаётся; **[вики]** starcitizen.tools; **[вики, датамайн]** карточки миссий, собранные из файлов игры; **[обзор]** пресса и гайд-сайты; **[игроки]** форумы и блоги; **[вывод]** наше мнение; **[не проверено]** открытой страницы нет. Spectrum-треды с патч-нотами 5.0 читаются только по заголовку и дате, поэтому изменения 5.0 даны через пересказ (вики, MassivelyOP, MMOHuts, Orvix Grid), который ссылается на CIG; это помечено.

---

## 1. Контракты на перевозку

### 1.1. Где берут работу (до 5.0 и в 5.0)

- **До 5.0: Contract Manager в мобигласе, вкладка Hauling.** «To get started, open the Contract Manager in your mobiGlas and select and accept a hauling mission contract»; контракт можно делить с пати; часть контрактов с несколькими точками забора или сдачи [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). Подтверждено, как в ПВ-020.
- **5.0 (живая с 18.12.2026): доски контрактов и гильдейские залы.** Вики по патч-нотам: «Implementing Contract Boards as a new way to discover and accept faction and guild missions … through Guild Halls and hubs across the 'verse», новый интерфейс с фильтром по фракции [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0). По Patch Watch CIG (пересказ): Career Contract Boards дают фракционную работу Mercenary Guild и **Interstellar Transport Guild**; Notice Boards дают местные мелкие поручения поселенцев, которые платят деньги, но не дают репутации; доски собирают работу из ближайших мест, поэтому набор контрактов зависит от района [обзор: MMOHuts](https://mmohuts.com/news/star-citizen-alpha-5-0-plans-local-mission-boards-starmap-tweaks-and-hauling-fixes). Забор и сдача у новых контрактов остаются в одном кластере, то есть работа «рядом», а не через всю планету [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe).
- **Двойная лестница в 5.0: репутация компании + ранг гильдии.** Карьерные контракты поднимают и фракционную, и гильдейскую репутацию; часть контрактов требует ранга гильдии [обзор: Elyxir, 27.11.2026](https://www.elyxir.gg/news/star-citizen/star-citizen-alpha-50-guild-halls-local-missions-and-hauling-changes). По заметкам к сборкам PTU (пересказ Orvix Grid со ссылками на посты Wakapedia-CIG): «Transport Guild contracts now need their intro mission first»; в RC от 11.12 вернули требования «Hockrow level 4, Transport and Mercenary Guild level 5» для получения MISC Pelican; в мобигласе видны имена первых шести рангов каждой гильдии [обзор: Orvix Grid](https://www.orvixgrid.com/next-patch). Старые («legacy») миссии на PTU гильдейскую репутацию не давали [обзор: Elyxir, 19.12.2026](https://www.elyxir.gg/news/star-citizen/star-citizen-50-industry-changes-guilds-mining-crafting-and-cargo). Названия рангов гильдии в открытых источниках не найдены [не проверено].
- **Interstellar Transport Guild на вики:** «service union for cargo haulers»; компании-члены Red Wind Linehaul, Ling Family Hauling, Covalex Shipping, FTL Courier Service, Tyrer Trading Corp, GuideStar Taxi. Профессии: Recovery Expert, Hauler, Courier — «Fully Implemented»; Trader и Transporter (пассажиры, техника, данные) — «TBC» [вики, правка 10.08.2025](https://starcitizen.tools/Interstellar_Transport_Guild). Страница старше 5.0, ранги гильдии на ней не описаны.

### 1.2. Компании и лестница рангов

- Подрядчики: Covalex Shipping, Ling Family Hauling, Red Wind Linehaul [вики, правка 06.12.2026](https://starcitizen.tools/Hauling); нелегальные Dead Saints с 4.4 [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0). У Covalex два трека репутации, Courier и Hauling, ранги 0–7; имя контракта строится как «ранг, Direct (не всегда), дальность, размер» [вики](https://starcitizen.tools/Covalex_Shipping).
- **Лестница Covalex (вики, 06.12.2026), подтверждает ПВ-020 и снимает его оговорку о противоречии гайда:**

| Ранг | Размер | Дальность |
| --- | --- | --- |
| 0 Not Eligible | — | — |
| 1 Trainee | Extra Small | Direct |
| 2 Rookie | Extra Small, Small | Direct, Planetary |
| 3 Junior | Small, Medium | Direct, Planetary |
| 4 Member | Small, Medium | Solar, Interstellar |
| 5 Experienced | Large; Medium растёт, ящики до 16 SCU | — |
| 6 Senior / 7 Master | контракты своего ранга, детали не указаны | — |

  [вики](https://starcitizen.tools/Hauling)
- **У Red Wind лестница другая:** уже Rookie (2) открывает Extra Small, Small, **Large** и дальности Direct, Planetary, **Interstellar** [вики](https://starcitizen.tools/Hauling). То есть Red Wind быстрее пускает к большим межсистемным рейсам. Ранги выше 2 на странице не расписаны.
- **Размеры заказа:** Extra Small до 10 SCU в ящиках по 1 SCU; Small обычно до 24, «never over 26» SCU, ящики до 4 SCU; Medium до 126 SCU до ранга Member включительно (ящики до 8), с Experienced 200–600 SCU (ящики до 16); Large больше 600 SCU в 32-SCU ящиках [вики](https://starcitizen.tools/Hauling).
- **Дальности:** Direct — ровно две точки; Planetary — в гравитационном колодце одной планеты; Solar — между планетами; Interstellar — между системами [вики](https://starcitizen.tools/Hauling).
- Чем выше ранг контракта, тем больше выплата, число остановок, объём, размер ящика и репутация [вики](https://starcitizen.tools/Hauling). В 5.0 опытный перевозчик может брать младшие контракты, но с меньшей наградой и репутацией [обзор: Elyxir](https://www.elyxir.gg/news/star-citizen/star-citizen-alpha-50-guild-halls-local-missions-and-hauling-changes).
- **Формы маршрута** A→B, Single-to-Multi, Multi-to-Single; модификаторы Regular / Combat / Illegal; общий заказ для пати; кнопка Submit для частичной сдачи (4.4.0, 19.11.2025) [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0). Подтверждено.
- Требования к игроку: ёмкость корабля не меньше минимума контракта; CrimeStat достаточно низкий, чтобы войти на станции забора и сдачи [вики](https://starcitizen.tools/Hauling).

### 1.3. Сколько платят: конкретные контракты (данные файлов игры 4.10.x)

| Контракт | Ранг | Груз | Выплата | Репутация | Срок | Версия данных | Источник |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Opportunity for Independent Cargo Hauler (Covalex, вводная) | вводный | 6 SCU кварца в ящиках по 1 SCU | 50 250 aUEC | +50 Hauling | есть, значение не дано | 4.10.3 | [вики](https://starcitizen.tools/Opportunity_for_Independent_Cargo_Hauler) |
| Cargo Hauling Opportunity with Ling Hauling (Pyro) | Trainee | железо, ягоды, медмон, ящики 1–2 SCU | 222 250 aUEC + 100 % шанс одного чертежа корабля из 7 | +100 | есть | 4.10.3 | [вики](https://starcitizen.tools/Cargo_Hauling_Opportunity_with_Ling_Hauling) |
| Experienced Rank – Small Cargo Haul (Covalex, 4 точки → 1) | Experienced | 4 заказа по 2–4 SCU в 4-SCU ящиках | 93 750 aUEC | +2000 | 360 мин | 4.10.2 | [вики, датамайн](https://api.star-citizen.wiki/missions/multi4to-single-waste-mixed-scrap-waste-stanton4-small-grade2) |
| Red Wind Experienced line-haul, Pyro (Hull C) | Experienced | крупный | 795 000 aUEC за контракт; круг из 6 контрактов 4,77 млн | — | — | 5.0 PTU | [обзор: ggwtb, 11.12.2026](https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop) |
| Covalex Experienced Direct, Stanton | Experienced | 1500–3000+ SCU, объём «часто меняется сразу после принятия» | — | — | — | 5.0 PTU | там же |

- У Experienced-карточки: время жизни предложения 5 минут, один игрок, «Reaccept: Failing No · Abandoning No» (проваленный или брошенный контракт нельзя взять снова) [вики, датамайн](https://api.star-citizen.wiki/missions/multi4to-single-waste-mixed-scrap-waste-stanton4-small-grade2).
- Ориентир дохода по гайду 4.10: 100–450 тыс. aUEC в час, сессия 30–90 минут, «you lose no money if the ship is destroyed, only the contract and time» [обзор: Beacon, 01.11.2026](https://beacon-mag.com/en/forum/star-citizen-activites/activite-star-citizen-transport-contrats/). Оценка гайда, не студии.
- Новый персонаж в 5.0 начинает с 20 000 aUEC [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe).
- **[вывод]** Выплаты за малые рейсы с 3.24 сильно выросли (в PTU 3.24 игрок получил ~14k за 90 SCU, ПВ-020): в 4.10 вводный рейс в 6 SCU даёт 50k. Это последствие правила «effort vs reward» из 4.0 («Mission rewards … greatly increased in 4.0») [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.0.0).

### 1.4. Срок, провал, смерть, частичная сдача, отказ

- **Срок есть у каждой перевозки.** Пример: 360 минут у Experienced Small [вики, датамайн](https://api.star-citizen.wiki/missions/multi4to-single-waste-mixed-scrap-waste-stanton4-small-grade2). Подтверждает «5+ часов» из ПВ-020.
- **Что будет, если не довёз к сроку:** «Any cargo that remains undelivered upon its expiration will be flagged as stolen and treated as such»; оплата пропорциональна доставленной доле [вики, текст брифинга миссии](https://starcitizen.tools/Cargo_Hauling_Opportunity_with_Ling_Hauling); то же у Covalex: недоставленное к сроку считается украденным, оплата по доле [вики](https://starcitizen.tools/Opportunity_for_Independent_Cargo_Hauler). **[вывод]** Груз, оставшийся у игрока после срока, становится краденым, и продать его можно только как краденое.
- **Частичная сдача:** кнопка Submit с 4.4 [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0); межсистемные контракты «support partial completion if cargo is lost during transit» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). **5.0:** «Where a contract can be partly completed, the reputation you earn now scales with how much of it you finished» (пересказ живых патч-нот) [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe). Лишний груз сверх требования в 5.0 возвращают, а не «съедают» [обзор: MMOHuts по Patch Watch CIG](https://mmohuts.com/news/star-citizen-alpha-5-0-plans-local-mission-boards-starmap-tweaks-and-hauling-fixes).
- **Смерть.** Отдельного правила «контракт проваливается при смерти» для перевозок в найденных карточках нет [не проверено]. Груз физически остаётся в корабле: замысел CIG — «There is a 70% chance a vehicle will die with its interior and cargo intact from combat deaths»; в остальных случаях «cargo is pushed out and then 0-90 % of that cargo remains» [студия через зеркало: Cargo Refactor AMA Recap, AMA 08.11.2022](https://api.star-citizen.wiki/comm-links/18986). Вики описывает это как текущее правило: 70 % «soft death» с целым грузом, 30 % — выброс, остаётся 0–90 % [вики](https://starcitizen.tools/Cargo). Чужой груз остаётся собственностью исходного владельца; продать его можно только на терминале «No Questions Asked» ниже полной цены [там же; AMA 2022].
- **Страховка груза:** «As of Alpha 4.10.3, cargo cannot be insured», страховку обещают позже [вики](https://starcitizen.tools/Cargo). Но 4.10.0: «cargo containers can now be reclaimed through global item recovery», ящики руды и товаров внесены в долгое хранение, «any cargo obtained after 4.10 will persist into future builds» [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0). **Противоречие или тонкость:** вики «Cargo» говорит «нельзя застраховать», патч 4.10.0 — «ящики можно вернуть через восстановление предметов». Скорее всего, восстанавливается сам ящик как предмет в хранилище, а не груз, сгоревший с кораблём [вывод, не проверено].
- **Отказ (abandon):** риск — только репутация; замысел 2022: «the only thing the players are risking is reputation» [студия через зеркало: AMA](https://api.star-citizen.wiki/comm-links/18986). Числа штрафа репутации за отказ в открытых данных нет [не проверено].
- **Падение сервера** снимает миссии без потери репутации (3.24) — подтверждено ПВ-020.

### 1.5. Нелегальная перевозка

- Модификатор Illegal и фракция Dead Saints с 4.4 [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0). Контракты таких фракций лежат в разделе Unverified мобигласа (в 4.10 починили, что миссии Headhunters попадали в Verified) [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0).
- Своя контрабанда: «vice commodities» законны не везде; «While illegal cargo like SLAM can be profitable, it comes with high risk. You could face legal consequences if caught, including confiscation, fines, ship impoundment, and even imprisonment» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040).
- Сканирование: «Scanning takes a number of seconds»; результат зависит от качества сканера и от экранирующего оборудования цели [вики](https://starcitizen.tools/Cargo). Груз на гриде «declared» в манифесте, вне грида не транслируется [вики](https://starcitizen.tools/Cargo) (подтверждает замысел 2017 из ПВ-020). Как полиция NPC проверяет груз на станции, не описано [не проверено].
- 5.0: грузовой лифт выдаёт ошибку по конкретному предмету, в том числе на контрабанду [обзор: MassivelyOP, 27.11.2026, по Patch Watch CIG](https://massivelyop.com/2026/11/27/star-citizen-highlights-alpha-5-0s-mission-updates-vehicle-handling-tweaks-and-freight-elevators/).

---

## 2. Физический груз

### 2.1. Ящики и грид

- **SCU:** груз 1 м³ в ящике со стенкой 0,125 м, то есть ящик 1 SCU — куб 1,25 м; ящик 16 SCU занимает 31,25 м³ (= 16 × 1,25³), для сравнения 20-футовый контейнер TEU — 38,26 м³; 1 SCU = 100 cSCU = 1000 mSCU = 1 000 000 μSCU [вики, правка 30.05.2026](https://starcitizen.tools/Standard_Cargo_Unit). Размеры ящиков в метрах на этой странице не даны; 32 SCU = 10 × 2,5 × 2,5 м — из ПВ-020 [обзор: expcarry]. Вики формулирует «total volume 1.25 m³», что противоречит её же числу 31,25 м³ для 16 SCU; верно «ребро 1,25 м» [вывод].
- **Ряд размеров ящика:** 1, 2, 4, 8, 16, 24, 32 SCU — так и выглядят кнопки «Available cargo size (SCU)» на киоске в ролике CIG к 3.24 (`haul_commodity_kiosk_buy_box_sizes.jpg`) [студия](https://api.star-citizen.wiki/comm-links/19985).
- **Грид:** у ящика две характеристики — SCU (внешний размер) и число портов по 0,25 м. Ограничения по кораблю: у STV ящики до 1/8 SCU, у RAFT и Hull C/D/E ящики **не меньше** 32 SCU, Hull A и B берут смесь. Замковые плиты светятся золотом, красным — если бокс повреждён или предмет нельзя закрепить. Груз вне грида не закреплён, может сдвигаться, бить корабль и себя, разбалансировать и перегрузить корабль [вики](https://starcitizen.tools/Cargo).
- **Предметы:** с 4.7.0 предметы полностью физичны: их размеры считаются внутри ящиков [вики](https://starcitizen.tools/Cargo). 4.7.0 (25.03.2026) переделал инвентарь: соседние инвентари (ящики, рюкзаки, тела) находятся сами, а склад и грузовой лифт открываются только через свои терминалы [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0).

### 2.2. Грузовые лифты и склад

- **Размеры лифтов** подтверждены: Small 6×5×4 = 120 SCU, Medium 8×7×4 = 224, Large 16×14×4 = 896, Extra large 20×14×4 = 1120 (единицы — SCU-клетки; правка 14.10.2026) [вики](https://starcitizen.tools/Freight_elevator).
- **Где стоят:** ангары, крылья распределительных центров, наружная зона грузовой палубы станций, некоторые аванпосты; внешние лифты на станциях всех систем и в Levski с 4.4.0 [вики](https://starcitizen.tools/Freight_elevator). Для личных станций игроков обещано несколько лифтов в ангаре; для баз — общие инвентари на ограниченном расстоянии [там же].
- **Как работает:** у лифта грид, на который ящик защёлкивают лучом или руками; рядом консоль, где выбирают, что поднять из местного инвентаря, и куда сдать то, что стоит на платформе [вики](https://starcitizen.tools/Freight_elevator). Цикл по шагам: принять контракт или купить товар → забрать груз с лифта своего ангара (груз контракта уже лежит в терминале лифта) → погрузить мульти-тулом или MaxLift → долететь → сесть и поставить груз на лифт → по контракту терминал забирает груз сам, затем контракт сдают; без контракта груз продают [вики](https://starcitizen.tools/Hauling).
- **Склад:** если при покупке выбрать местом доставки текущую локацию, товар уходит на склад этой локации и выдаётся через лифт: «Selecting the current location as the destination will place the commodities in the location's warehouse» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). На экране киоска это «Awaiting manual delivery from freight elevator» (`haul_commodity_kiosk_awaiting_freight_elevator.jpg`) [студия: ролик 3.24](https://api.star-citizen.wiki/comm-links/19985).
- **Что меняли в 2026 году (по патчам):**
  - 4.7.0 (25.03): известная ошибка «Buying any commodity locks buying others until they are removed via the Freight Elevator»; починено: груз корабля не был виден в киоске, если корабль не убран [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0).
  - 4.10.0 (26.08): миссии без груза в точке забора; груз миссии пропадал из терминала Freight Manager; повторный подъём груза ломал платформу; Cargo Services не отвечали на вызов и не давали зону погрузки; сдача не засчитывалась, если груз ставил не лидер пати [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0).
  - 4.10.3 (12.11): «cargo could be lost when a request to remove it from a Freight Elevator failed» — груз пропадал при неудачном снятии с лифта; зона погрузки оставалась занятой, если пилот улетел посреди передачи; киоски переставали продавать при свободном гриде из-за рассинхрона ёмкости [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3).
  - 5.0 (PTU → LIVE): ошибки лифта по конкретному предмету (контрабанда, ограничения миссии, неверный предмет, сбой stow/unstow), прогресс по каждому предмету, показан лимит «рассыпных» предметов, лимит предметов за одну передачу (число не названо), **сдача нескольких перевозок разом на одном лифте** [обзор: MassivelyOP по Patch Watch CIG](https://massivelyop.com/2026/11/27/star-citizen-highlights-alpha-5-0s-mission-updates-vehicle-handling-tweaks-and-freight-elevators/); цели перевозки ведут к ближайшему киоску лифта; лифты площадок перестроены с отдельным служебным зданием; «loose commodities switched off for now» [обзор: Orvix Grid по заметкам сборок](https://www.orvixgrid.com/next-patch); у терминала лифта появилось удаление «сломанных» предметов, в том числе массовое [обзор: Elyxir](https://www.elyxir.gg/news/star-citizen/star-citizen-50-industry-changes-guilds-mining-crafting-and-cargo). Живые патч-ноты в пересказе: «freight elevator quality-of-life and reliability updates»; киоск предупреждает, прежде чем сдать по контракту повреждённые предметы [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe).

### 2.3. Погрузка руками и лучом

| Инструмент | Лимит | Прочее | Источник |
| --- | --- | --- | --- |
| TruHold (насадка на Pyro RYT Multi-Tool) | 8 SCU одним лучом, 16 SCU двумя | 428–563 aUEC; с 3.21.1 «can no longer handle 32 SCU crates» | [вики, 19.09.2026](https://starcitizen.tools/TruHold_Tractor_Beam_Attachment) |
| MaxLift Tractor Beam (Greycat) | 16 SCU одним, 32 SCU двумя | дальность 100 м; 18 216–19 175 aUEC; 104 магазина; с 3.21.1 | [вики, 19.10.2026](https://starcitizen.tools/MaxLift_Tractor_Beam) |
| ATLS (Argo, силовой костюм) | ящики до 32 SCU; ставит штабелем без грида | 1440 кг; ~75 600 aUEC; с 3.24.1 (13.09.2024); аренды нет | [вики](https://starcitizen.tools/ATLS) |
| Корабельные лучи | 32 SCU (Hull C: четыре S4 на турелях) | Hermes — луч на рельсе; Hull B — внешнее управление лучом | ПВ-020; [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040) |

- **Противоречие с ПВ-020.** ПВ-020 пишет «ручной луч берёт до 24 SCU» по патч-ноту 3.24: «Tractor Beam use on the multi-tool has had its cargo mass balanced to restrict use to cargo sizes under 24 SCU» и оба ручных луча замедлены [студия, патч-ноты 3.24.0 в пересказе блога](https://nosygamer.blogspot.com/2024/08/star-citizens-alpha-324-launched-ship.html). Текущие страницы вики дают 8/16 для мульти-тула и 16/32 для MaxLift. Версию, где лимиты стали такими, вики не называет [не проверено]. Брать для «сейчас» вики-цифры, 24 SCU — историческое значение 3.24.
- Совет игроков, подтверждённый гайдами: грузить с глубины трюма и группировать по точкам сдачи [обзор: Beacon](https://beacon-mag.com/en/forum/star-citizen-activites/activite-star-citizen-transport-contrats/); крупное раньше мелкого — ПВ-020.
- Замысел 2022: «snap it to the grid with a tractor beam however you want» [студия через зеркало: AMA](https://api.star-citizen.wiki/comm-links/18986).

### 2.4. Автопогрузка

- **Как устроено (студия):** на киоске выбрать местом доставки корабль: «Selecting a ship as the destination will automatically load the commodities onto the ship at the cost of time and aUEC»; «Only locations with hangars offer automated loading and unloading services»; в городе корабль должен быть убран, чтобы появиться в списке [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). Замысел 2022: «there will be a cost and a time when your ship is unavailable while the process completes» [студия через зеркало: AMA](https://api.star-citizen.wiki/comm-links/18986).
- **Что видно на экране (ролик CIG к 3.24):** покупка 80 ящиков по 8 SCU скрапа (640 SCU) по ¤143 за единицу для C2 Hercules, «EST. LOADING TIME 05:20:00»; затем в Fleet Manager у C2 статус «Processing Automated Cargo Transaction» с обратным отсчётом 05:18:34 (`haul_commodity_kiosk_autoload_confirmation.jpg`, `haul_fleet_manager_autoload_in_progress.jpg`) [студия](https://api.star-citizen.wiki/comm-links/19985). Формат таймера не подписан; вероятно, это 5 мин 20 с, то есть около 0,5 с на SCU или 4 с на ящик [вывод; ролик снят до релиза, цифры могут быть заглушкой]. Отдельной строки «плата за погрузку» на этих кадрах не видно [не проверено].
- **Цена автопогрузки в aUEC** в открытых источниках по-прежнему не названа [не проверено]. ПВ-020 это уже отмечал.
- **Надёжность:** 4.9 — «Autoload doesn't work» (ПВ-020); 5.0 PTU — купленный товар автоматически грузился только на станциях-воротах (gateway); если автопогрузка зависла, советуют заново вызвать зону; «if a station stops processing cargo, it typically remains broken for that shard's patch cycle» [обзор: ggwtb, 11.12.2026](https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop).
- **Hull C и внешний лифт в 5.0:** старая клавиша вызова грузовой зоны (Right Alt + N) теперь отправляет Hull C к стыковочному кольцу (docking collar); внешний грузовой лифт вызывают через коммуникатор F11 или МФД, по тестам гайда это соединяло «100% of the time»; партии больше трёх контрактов на маршруте Gaslight → Ruin «consistently bugged out» [обзор: ggwtb](https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop). 4.4.0 исправил сообщение «vehicle must be stationary» при автопогрузке Hull C [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0).

### 2.5. Сдача и подтверждение

- По контракту терминал лифта сам забирает груз, затем контракт сдают в мобигласе [вики](https://starcitizen.tools/Hauling). Контракт выполнен, когда весь груз доставлен [обзор: Beacon](https://beacon-mag.com/en/forum/star-citizen-activites/activite-star-citizen-transport-contrats/). В 5.0 — несколько перевозок за одну сдачу у одного лифта [обзор: MassivelyOP](https://massivelyop.com/2026/11/27/star-citizen-highlights-alpha-5-0s-mission-updates-vehicle-handling-tweaks-and-freight-elevators/).
- 4.4.0: «smart marker repositioning for Hauling and Courier missions when delivery ports become occupied» — метка сдачи сама переезжает, если площадка занята [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0).
- 4.10.3: сдача Recover Cargo считала объём каждого ящика вместо ящика, отчего на лифте появлялся лишний груз — исправлено [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3).

---

## 3. Торговля

- **Где:** «Most commodities can be bought or sold at kiosks in Trade & Development Division buildings (TDDs)» в больших посадочных зонах, в админ-офисах станций и на части аванпостов [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). 4.10.0 убрал товарные киоски из Platinum Bay и Dumpers Depot (заменены киосками предметов) [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0).
- **Порядок покупки:** вкладка Buy → ползунок количества → место доставки: текущая локация (склад, забрать с лифта) или свой корабль (автопогрузка за время и aUEC) [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). Продажа: сесть у грузового киоска, выгрузить и продать; там, где погрузку делает автоматика, надо сесть законно, иначе корабль не появится в киоске [там же].
- **Что показывает киоск (ролик 3.24):** у товара — уровень запаса словами («MAX INVENTORY», «VERY HIGH INVENTORY»), количество в магазине в SCU, цена за единицу, ряд доступных размеров ящика; вкладка «Local Market Value»; при выборе — оценка времени погрузки и итог [студия: `haul_commodity_kiosk_buy_box_sizes.jpg`](https://api.star-citizen.wiki/comm-links/19985).
- **Каждый терминал торгует своими размерами ящиков.** Пример 5.0, Port Tressler, админ: Agricultural Supplies продают только в ящиках 8–32 SCU, Scrap 1–16 SCU, остальное 1–32; запас в процентах (Agricultural Supplies 43 %, 1,4K SCU, 1122 UEC; Waste 100 %, 90K SCU, 200 UEC); услуги станции: Cargo Center, Auto Load, Load Dock, Docking; квантовое топливо 1773 UEC/SCU [обзор: UEX, данные сообщества, возраст ~1 день](https://uexcorp.space/commodities/locations/name/admin-port-tressler/). **[вывод]** Поэтому малый корабль с гридом под 2–4 SCU физически не может купить часть товаров на части терминалов.
- **Спрос и предложение:** «Their value can fluctuate based on supply and demand»; «Pricing also differs per location» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). 4.0 пересмотрел для каждого товара цены, ящики, места продажи, «price elasticity» и доступность, разбил товары на «hauling grades to suit various ship sizes» [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.0.0).
- **Как часто меняются цены:** вики «Trading» пишет «about every 8-10 minutes», но страница опирается на 3.18 и CitizenCon 2953 (2023) [вики, правка 16.09.2026](https://starcitizen.tools/Trading). Для 4.x–5.0 подтверждения нет [не проверено]; ПВ-020 давал это число без оговорки.
- **Риск торговли:** «Never buy more than what you are willing to lose»; «Pirates, system malfunctions, and market fluctuations can all impact your bottom line» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040). Пират с одного захваченного корабля может взять «more than a million aUEC» груза [вики](https://starcitizen.tools/Trading).
- **Торговля между игроками:** аукцион «in active development» (Declan Holmes, 27.11.2026) [игроки: сводка starfarer.space, не дословно](https://starfarer.space/topic/trading-and-cargo). Первоисточник не открыт [не проверено].
- **Масса груза и полёт.** Подтверждения, что масса груза сейчас меняет разгон и управляемость, не найдено. Сводка ответов разработчиков: 2018 — «flight is very reactive to mass, so heavy cargo will make ships sluggish»; 03.12.2021 — масса груза ещё не передаётся кораблю, это в долгих планах [игроки: сводка starfarer.space](https://starfarer.space/topic/trading-and-cargo). 4.0 вернул массу только двигателям: «Reintroduced mass value to all ship thrusters» [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.0.0). Квантовый драйв на груз не реагирует (вики 4.10, ПВ-020). Итог: [не проверено], ПВ-020 сказал то же.

---

## 4. Малые корабли: что реально может один перевозчик

| Корабль | Грид | Макс. ящик | Цена / аренда | Источник |
| --- | --- | --- | --- | --- |
| Drake Cutter | 4 SCU (+ шкафчик 650K μSCU) | 2 SCU | ~619 тыс. aUEC; аренда ~9,5 тыс.; летает с 3.17.4 | [вики, 19.09.2026](https://starcitizen.tools/Drake_Cutter) |
| Aegis Avenger Titan | 8 SCU | 4 SCU | ~1,32 млн aUEC; аренда ~27 тыс. | [вики, 15.11.2026](https://starcitizen.tools/Avenger_Titan) |
| Drake Cutlass Black | 46 | — | — | [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040) |
| MISC Hull A | 64 | 16 | — | Cargo Guide; ПВ-020 |
| Crusader C1 Spirit | 64 | 32 | — | Cargo Guide; ПВ-020 |
| MISC Freelancer / MAX | 66 / 120 | — | — | Cargo Guide |
| Drake Corsair | 72 | — | — | Cargo Guide |
| RSI Galaxy с грузовым модулем | 64 → 720 | — | — | [вики 4.10.3](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3) |
| Наземный Greycat UTV | 1 SCU снаружи | — | — | Cargo Guide |

- В гайде CIG Cutter и Hull A помечены «Starting Small» [студия через зеркало: Cargo Guide](https://api.star-citizen.wiki/comm-links/20040).
- **[вывод] Что может одиночка на Cutter:** Extra Small (до 10 SCU, ящики по 1 SCU) — только если объём контракта не больше 4 SCU, иначе два рейса; вводный рейс Covalex (6 SCU) уже не влезает. Ящики 4 SCU (Small-контракты) Cutter не берёт вовсе (макс. 2). Titan закрывает вводные и часть Small (ящики до 4, объём до 8). Поэтому в SC малый корабль — это вход на 1–2 ранга, а дальше нужен Cutlass, Hull A или C1. Ключевой фильтр — не объём, а **максимальный размер ящика на гриде**: в 5.0 PTU даже чинили «small hauling contracts asking for a 32 SCU ship» [обзор: Orvix Grid по заметкам сборки 03.12.2026](https://www.orvixgrid.com/next-patch).
- Рекомендованные гайдом 4.10 корабли для контрактов: Crusader Intrepid, Cutlass Black, Hull A, C2 Hercules; играть вдвоём, профит 3/5, опасность 2/5 [обзор: Beacon](https://beacon-mag.com/en/forum/star-citizen-activites/activite-star-citizen-transport-contrats/).

---

## 5. Проблемы и ответ CIG

- **Хроническое (подтверждено ПВ-020):** лифты, пропадающий груз, автопогрузка, «таскание коробок». Новое за 2026 год сверх ПВ-020:
  - 4.10.3 (12.11.2026) прямо назвал фокус выпуска: «ASOP terminals and hangars, cargo and contracts, freight elevators, and the vehicle HUD»; починили потерю груза при сбое снятия с лифта и залипание зоны погрузки [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3).
  - 4.10.0 (26.08.2026) ввёл долгое хранение для ящиков руды и товаров и восстановление контейнеров [вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0) — ответ на «пропал груз — пропали деньги».
  - 5.0: сдача нескольких доставок разом, ошибки с указанием предмета, лимит предметов на передачу (против падений сервера), возврат лишнего груза, работа «в одном кластере», репутация пропорционально сделанному [обзор: MassivelyOP, MMOHuts, timesaver.gg — пересказ CIG]. StarZen формулирует цель так: «addressing long-standing issues in these areas» [обзор: StarZen, пересказ, источник не указан](https://www.starzen.space/t/alpha-5-0-patch-watch-star-citizen-is-experimenting-with-progression-local-gameplay/41249).
- **Что ещё ломается в 5.0 по гайдам:** станция, переставшая принимать груз, не оживает до конца цикла шарда; Levski — проблемное место погрузки Hull C; груз может пропасть при выгрузке на Ruin Station [обзор: ggwtb](https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop); [обзор: Elyxir](https://www.elyxir.gg/news/star-citizen/star-citizen-50-industry-changes-guilds-mining-crafting-and-cargo). На PTU игроки сообщали о засадах у аванпостов рядом с гильдейскими залами [обзор: timesaver.gg](https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe).
- **[вывод]** За 2026 год CIG не сократила число ручных действий на ящик. Она сократила число «служебных» действий вокруг (одна сдача на много контрактов, работа рядом, понятные ошибки) и потери при сбоях. Главная жалоба «Stacking boxes is not fun» (ПВ-020) остаётся без системного ответа; ответ — платная автопогрузка, которая всё ещё ненадёжна.

---

## 6. Квант и маршрут (кратко)

- **5.0, звёздная карта:** выбрать метку миссии и построить маршрут к ближайшей точке квантовой навигации; у отслеживаемых меток понятнее значки, режим изоляции на карте, лучше масштабирование [обзор: MMOHuts по Patch Watch CIG](https://mmohuts.com/news/star-citizen-alpha-5-0-plans-local-mission-boards-starmap-tweaks-and-hauling-fixes).
- **Перехват (вики, правка 14.10.2026):** QED на Mantis в режиме Snare создаёт пузырь 20 км, который выбивает из кванта всех, кто через него летит, заряд ~90 с, сильный ИК и ЭМ след; Dampener (12 км у Mantis, 4–5 км у Antares, Cutlass Blue, Guardian QI, Sabre Raven, Zeus MR) не даёт включить квант, но сам не выбивает. Снеры ловят только корабли в квантовом туннеле; нельзя ставить там, где зона проверки пересекает «зелёную зону» станции или аванпоста; перехват незаконен, штраф 7500 aUEC (вне покрытия комм-массива могут не оштрафовать); станции на орбите вроде Everus Harbor и Grim HEX трудно караулить, потому что они движутся [вики](https://starcitizen.tools/Quantum_interdiction).
- **Совет гайда для маршрута Ruin → Orbituary (5.0):** 5 секунд кванта в сторону Starlight, затем сброс и новый курс на Orbituary [обзор: ggwtb](https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop) — то есть ломаная линия против засад на прямой.
- Пираты на известных квантовых линиях, выход из кванта на полпути, эскорт — подтверждено ПВ-020 и Cargo Guide («One of the biggest risks that cargo haulers face during transit is pirate attacks») [студия через зеркало](https://api.star-citizen.wiki/comm-links/20040).

---

## 7. Картинки

Лежат в `cascade/practices/images/ПВ-039/`, авторство в `CREDITS-haul.md`. Кадры роликов сняты к 3.24 (2024): вид экранов с тех пор менялся, принцип тот же.

| Файл | Что показывает |
| --- | --- |
| haul_commodity_kiosk_buy_box_sizes.jpg | Киоск: запас словами, SCU в магазине, кнопки размеров ящика 1–32, оценка времени погрузки |
| haul_commodity_kiosk_autoload_confirmation.jpg | Подтверждение покупки 80 × 8 SCU с доставкой на C2 Hercules, время погрузки 05:20:00 |
| haul_commodity_kiosk_awaiting_freight_elevator.jpg | Покупка на склад: «Awaiting manual delivery from freight elevator» |
| haul_fleet_manager_autoload_in_progress.jpg | ASOP: C2 занят «Processing Automated Cargo Transaction», обратный отсчёт |
| haul_c2_hold_autoloaded_crates.jpg | Трюм C2 после автопогрузки |
| haul_freight_elevator_1120_tractor_beam.jpg | Лифт 1120 SCU в ангаре, предмет тянут лучом мульти-тула |
| haul_atls_power_suit.jpg | Силовой костюм ATLS среди ящиков |
| haul_cargo_yard_hand_cart_raft.jpg | Контейнерный двор, ручная тележка, корабль с подвешенными контейнерами |
| haul_hercules_ramp_mule_containers.jpg | Hercules с опущенными рампами, наземные машины с ящиками, ручная работа |

Не скачались (хосты закрыты сетью среды): внешний грузовой лифт станции — https://starcitizen.tools/File:External_freight_elevator.png ; экраны Contract Board 5.0 и гильдейского зала — в патч-нотах 5.0 на Spectrum.

---

## Что изменилось против ПВ-020

1. **5.0 теперь живая (18.12.2026), а не PTU.** Работу дают доски контрактов в гильдейских залах; появилась вторая лестница — ранг Interstellar Transport Guild поверх репутации компании; местные доски объявлений платят без репутации; контракты «в одном кластере». В ПВ-020 этого нет (там только 5.0 PTU и лифты).
2. **Ручные лучи:** ПВ-020 «ручной луч до 24 SCU» — это значение патча 3.24. Сейчас по вики: мульти-тул TruHold 8 SCU (16 двумя), MaxLift 16 (32 двумя), ATLS 32. Противоречие, версия перехода не найдена.
3. **Провал по сроку:** было «не найдено». Теперь: недоставленный к сроку груз помечается краденым, оплата по доле доставленного; срок пример — 360 мин; проваленный или брошенный контракт нельзя взять снова.
4. **Смерть и груз:** было «не найдено». Теперь: 70 % «мягкая смерть» с целым грузом, 30 % — выброс с сохранением 0–90 %; чужой груз продаётся только через «No Questions Asked» ниже цены.
5. **Страховка груза:** было «не найдено». Теперь: на 4.10.3 груз не страхуется; но с 4.10.0 контейнеры восстанавливаются через item recovery и переживают патчи (тонкость, см. 1.4).
6. **Выплаты малых рейсов:** ПВ-020 давал 14k за 90 SCU (PTU 3.24). По данным 4.10.x вводный рейс 6 SCU — 50 250 aUEC, Experienced Small — 93 750, Ling Trainee — 222 250 с чертежом. Плата за малое выросла на порядок.
7. **Автопогрузка:** цена так и не опубликована, но есть студийный кадр: 640 SCU в C2 — «EST. LOADING TIME 05:20:00»; автопогрузка есть только там, где есть ангары; в 5.0 у Hull C вызов зоны заменён стыковочным кольцом и вызовом внешнего лифта через коммуникатор.
8. **Лестница рангов:** оговорка ПВ-020 о внутреннем противоречии гайда снята: вики (06.12.2026) даёт Medium с Junior. Добавлено: у Red Wind уже Rookie открывает Large и Interstellar.
9. **Терминалы и ящики:** каждый терминал продаёт товар только в своих размерах ящиков (например, 8–32 SCU); грид RAFT и Hull C/D/E принимает только 32-SCU ящики. Это фильтр, который в ПВ-020 не описан.
10. **«Цены раз в 8–10 минут»** — число из страницы, опирающейся на 3.18; для 4.x–5.0 не подтверждено. В ПВ-020 оно стоит без этой оговорки.
11. **Масса груза** — по-прежнему не подтверждено, что влияет на полёт; разработчики в 2021 говорили «ещё не передаётся». ПВ-020 сказал то же, здесь добавлен источник.
12. **Новые патчи 2026:** 4.7.0 (25.03, новый инвентарь, лифт и склад только через свои терминалы), 4.10.0 (26.08, LTP для грузов), 4.10.3 (12.11, потеря груза при сбое лифта, киоски с рассинхроном ёмкости), 5.0 (18.12).
13. **Перехват:** добавлены числа — снер 20 км, заряд 90 с, штраф 7500 aUEC, нельзя у зелёных зон, движущиеся станции трудно караулить.

---

## Источники

Все прочитаны 2026-12-20 (у WebFetch часть страниц пришла из копии, снятой 2026-11-06 … 2026-12-20; дата снятия указана, если старше 7 дней).

| Название | Автор / студия | Опубликовано | Прочитано | URL |
| --- | --- | --- | --- | --- |
| Update: Star Citizen Alpha 5.0.0 | starcitizen.tools по патч-нотам CIG | релиз 2026-12-18 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0 |
| Update: Star Citizen Alpha 4.10.3 | starcitizen.tools | релиз 2026-11-12 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.3 |
| Update: Star Citizen Alpha 4.10.0 | starcitizen.tools | релиз 2026-08-26 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.0 |
| Update: Star Citizen Alpha 4.7.0 | starcitizen.tools | релиз 2026-03-25 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.7.0 |
| Update: Star Citizen Alpha 4.4.0 | starcitizen.tools | релиз 2025-11-19 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.4.0 |
| Update: Star Citizen Alpha 4.0.0 | starcitizen.tools | релиз 2024-12-19 | 2026-12-20 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.0.0 |
| Hauling | starcitizen.tools | правка 2026-12-06 | 2026-12-20 | https://starcitizen.tools/Hauling |
| Covalex Shipping | starcitizen.tools | — | 2026-12-20 | https://starcitizen.tools/Covalex_Shipping |
| Interstellar Transport Guild | starcitizen.tools | правка 2025-08-10 | 2026-12-20 | https://starcitizen.tools/Interstellar_Transport_Guild |
| Opportunity for Independent Cargo Hauler | starcitizen.tools (данные 4.10.3) | правка 2026-09-14 | 2026-12-20 | https://starcitizen.tools/Opportunity_for_Independent_Cargo_Hauler |
| Cargo Hauling Opportunity with Ling Hauling | starcitizen.tools (данные 4.10.3) | правка 2026-09-14 | 2026-12-20 | https://starcitizen.tools/Cargo_Hauling_Opportunity_with_Ling_Hauling |
| Experienced Rank – Small Cargo Haul (карточка миссии) | api.star-citizen.wiki, датамайн 4.10.2 | — | 2026-12-20 (копия 2026-11-06) | https://api.star-citizen.wiki/missions/multi4to-single-waste-mixed-scrap-waste-stanton4-small-grade2 |
| Cargo | starcitizen.tools | — | 2026-12-20 | https://starcitizen.tools/Cargo |
| Freight elevator | starcitizen.tools | правка 2026-10-14 | 2026-12-20 | https://starcitizen.tools/Freight_elevator |
| Standard Cargo Unit | starcitizen.tools | правка 2026-05-30 | 2026-12-20 | https://starcitizen.tools/Standard_Cargo_Unit |
| Tractor beam | starcitizen.tools | правка 2026-10-06 | 2026-12-20 | https://starcitizen.tools/Tractor_beam |
| TruHold Tractor Beam Attachment | starcitizen.tools | правка 2026-09-19 | 2026-12-20 | https://starcitizen.tools/TruHold_Tractor_Beam_Attachment |
| MaxLift Tractor Beam | starcitizen.tools | правка 2026-10-19 | 2026-12-20 | https://starcitizen.tools/MaxLift_Tractor_Beam |
| ATLS | starcitizen.tools | — | 2026-12-20 | https://starcitizen.tools/ATLS |
| Drake Cutter | starcitizen.tools | правка 2026-09-19 | 2026-12-20 | https://starcitizen.tools/Drake_Cutter |
| Avenger Titan | starcitizen.tools | правка 2026-11-15 | 2026-12-20 | https://starcitizen.tools/Avenger_Titan |
| Trading | starcitizen.tools | правка 2026-09-16 | 2026-12-20 | https://starcitizen.tools/Trading |
| Quantum interdiction | starcitizen.tools | правка 2026-10-14 | 2026-12-20 | https://starcitizen.tools/Quantum_interdiction |
| Cargo Guide (comm-link 20040) | CIG, зеркало api.star-citizen.wiki | гайд по 4.1, дополнен до 4.6; даты нет | 2026-12-20 | https://api.star-citizen.wiki/comm-links/20040 |
| Alpha 3.24: Cargo Empires (comm-link 19985), ролики | CIG, зеркало api.star-citizen.wiki | 2024-08 (3.24) | 2026-12-20 | https://api.star-citizen.wiki/comm-links/19985 |
| Cargo Refactor AMA Recap (comm-link 18986) | CIG, зеркало api.star-citizen.wiki | AMA 2022-11-08 | 2026-12-20 | https://api.star-citizen.wiki/comm-links/18986 |
| Star Citizen Alpha 5.0 PTU Patch Notes 13350365 (только заголовок и дата) | CIG, Spectrum | 2026-12-03, изм. 2026-12-18 | 2026-12-20 | https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-5-0-ptu-patch-notes15 |
| Alpha 3.24 launched: patch notes (пересказ патч-нотов 3.24.0) | The Nosy Gamer (блог) | 2024-08 | 2026-12-20 | https://nosygamer.blogspot.com/2024/08/star-citizens-alpha-324-launched-ship.html |
| Star Citizen highlights alpha 5.0's mission updates… freight elevators | Chris Neal, MassivelyOP | 2026-11-27 | 2026-12-20 | https://massivelyop.com/2026/11/27/star-citizen-highlights-alpha-5-0s-mission-updates-vehicle-handling-tweaks-and-freight-elevators/ |
| Star Citizen relabels alpha 4.11 to alpha 5.0 | Chris Neal, MassivelyOP | 2026-11-08 | 2026-12-20 | https://massivelyop.com/2026/11/08/star-citizen-relabels-alpha-4-11-to-alpha-5-0-and-dates-its-next-intergalactic-aerospace-expo-free-fly-event/ |
| Star Citizen Alpha 5.0 Plans Local Mission Boards, Starmap Tweaks, and Hauling Fixes | Kipp Stryxs, MMOHuts | 2026-11-27 | 2026-12-20 | https://mmohuts.com/news/star-citizen-alpha-5-0-plans-local-mission-boards-starmap-tweaks-and-hauling-fixes |
| Star Citizen 5.0 Release Date, Patch Notes and Wipe | Sam Okonkwo, timesaver.gg (продаёт услуги) | 2026-11-25, обн. 2026-12-19 | 2026-12-20 | https://timesaver.gg/blog/star-citizen-alpha-5-0-release-date-patch-notes-wipe |
| Star Citizen Alpha 5.0 Patch Notes: LIVE & PTU | OnlyNuts | — | 2026-12-20 | https://www.onlynuts.at/en/patchnotes/alpha-5-0 |
| Star Citizen 5.0: What's New (Official Info) | Orvix Grid (сводка заметок сборок Wakapedia-CIG) | обн. 2026-12 | 2026-12-20 | https://www.orvixgrid.com/next-patch |
| Star Citizen Alpha 5.0: Guild Halls, Local Missions and Hauling Changes | Frank Lipton, Elyxir | 2026-11-27 | 2026-12-20 | https://www.elyxir.gg/news/star-citizen/star-citizen-alpha-50-guild-halls-local-missions-and-hauling-changes |
| Star Citizen 5.0 Industry Changes: Guilds, Mining, Crafting and Cargo | Frank Lipton, Elyxir | 2026-12-19 | 2026-12-20 | https://www.elyxir.gg/news/star-citizen/star-citizen-50-industry-changes-guilds-mining-crafting-and-cargo |
| Alpha 5.0 Patch Watch (пересказ) | StarZenBot, StarZen | 2026-12-03 | 2026-12-20 | https://www.starzen.space/t/alpha-5-0-patch-watch-star-citizen-is-experimenting-with-progression-local-gameplay/41249 |
| Star Citizen 5.0 Hull C Guide: Pyro 3x3 Hauling Loop | Benjamin Walsh, ggwtb | 2026-12-11 | 2026-12-20 | https://ggwtb.com/blog/star-citizen-5-0-hull-c-guide-making-auec-pyro-3x3-hauling-loop |
| Contract hauling: the complete activity guide | JakeCook, Beacon | 2026-11-01 (4.10) | 2026-12-20 | https://beacon-mag.com/en/forum/star-citizen-activites/activite-star-citizen-transport-contrats/ |
| Admin – Port Tressler (товарный терминал) | UEX, данные сообщества | данные 5.0.0, ~1 день | 2026-12-20 | https://uexcorp.space/commodities/locations/name/admin-port-tressler/ |
| Trading & cargo: Star Citizen developer answers | starfarer.space (сводка, не дословно) | — | 2026-12-20 | https://starfarer.space/topic/trading-and-cargo |

## Что не удалось прочитать

- Сами патч-ноты 5.0 и Patch Watch 5.0 на Spectrum (страница отдаёт только заголовок), comm-link на robertsspaceindustries.com (403 через прокси для curl, WebFetch — ошибка клиента). Изменения 5.0 даны через пересказы со ссылкой на CIG.
- Цена автопогрузки, точный штраф репутации за отказ, правило «провал при смерти» для перевозок, названия рангов гильдии, текущая частота обновления цен, влияние массы груза на полёт, версия, в которой лимиты мульти-тула стали 8/16 SCU.
- Reddit (в выдаче только зеркала), YouTube.
