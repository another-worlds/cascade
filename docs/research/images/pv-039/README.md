# ПВ-039: картинки (Star Citizen, профессии MVP)

**Картинок здесь нет с 2026-12-24.** Репозиторий открытый, чужие картинки из него убраны (Лёша: «Да, убирай картинки»). Осталась опись: что было на картинке, чья она и адрес источника. Слова про копии и файлы ниже относятся к копиям вне репозитория.

Status: references for ПВ-039, 2026-12-20, not read by Alex. The review: [../../2026-12-20-sc-professions.md](../../2026-12-20-sc-professions.md). All images are Cloud Imperium Games / Roberts Space Industries, kept as local copies for internal reference with the source page of each.

## ПВ-039 · Перевозка и торговля в Star Citizen: авторство картинок (haul_)

Локальные копии картинок для заметок `cascade/practices/research/pv-039/haul.md`. Скачаны 2026-12-20: источники со временем пропадают (просьба Лёши от 17.12).

Всего 9 файлов с префиксом `haul_`. Каждый проверен командой `file`: это настоящие JPEG. HTML-ответов не было.

## Права

Все картинки — Cloud Imperium Games / Roberts Space Industries (CIG / RSI). Имена художников на страницах-источниках не указаны. Копии только для внутренней работы над игрой, наружу не публикуются.

## Откуда брали и как

- Страницы robertsspaceindustries.com из среды не скачиваются (прокси отвечает 403), поэтому списки файлов comm-link взяты с зеркала api.star-citizen.wiki (`/api/comm-links/<номер>`), а сами файлы скачаны с media.robertsspaceindustries.com.
- Шесть картинок — кадры роликов из comm-link 19985 «Alpha 3.24: Cargo Empires» (2024). Кадр вынут командой `ffmpeg -ss <секунда> -i source.mp4 -frames:v 1 -q:v 2`; секунда указана в столбце «Что показывает». Это ролики к 3.24 (август 2024): интерфейс киосков с тех пор менялся (4.7 переделал инвентарь), так что кадр показывает принцип, а не текущий вид экрана.
- Три картинки — промо-рендеры студии из comm-link 20040 «Cargo Guide» (гайд по версии 4.1, дополнен до 4.6). Рендер ATLS уменьшен с 7680 до 3840 px, рендер с RAFT переведён из PNG в JPEG без изменения размера.
- Кадров из ПВ-037 (`docs/research/images/pv-037/`) здесь нет: взяты ролики 3.24, которые ПВ-037 не использовал (oeoytc3bnrx1f, ue1l287kjl4kr), и рендеры из Cargo Guide, которых там тоже нет.

## Что не удалось достать

- media.starcitizen.tools, starcitizen.tools, robertsspaceindustries.com/i и /media закрыты сетью среды (403). Поэтому нет снимка внешнего грузового лифта станции (4.4), экрана Contract Board 5.0 и погрузки Hull C у лифта; их страницы указаны в haul.md.

| Файл | Что показывает | Владелец/автор | Страница-источник | URL картинки | Дата |
| --- | --- | --- | --- | --- | --- |
| haul_commodity_kiosk_buy_box_sizes.jpg | Товарный киоск (Commodities), вкладка Buy: Scrap, «MAX INVENTORY», в магазине 23 040 SCU, ряд кнопок размеров ящика 1/2/4/8/16/24/32 SCU, ползунок 80 единиц, «EST. LOADING TIME 05:20:00», итог ¤91,12K; ниже Waste «VERY HIGH INVENTORY», 58 SCU, ¤3/SCU. Кадр 6,5 с | CIG / RSI | Comm-Link 19985 «Alpha 3.24: Cargo Empires», зеркало https://api.star-citizen.wiki/comm-links/19985 | https://media.robertsspaceindustries.com/oeoytc3bnrx1f/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_commodity_kiosk_autoload_confirmation.jpg | Окно Confirmation: Scrap ¤143/ед., 80 ящиков по 8 SCU, место доставки «Crusader C2 Hercules Starlifter», «EST. LOADING TIME 05:20:00» — покупка с автопогрузкой на корабль. Кадр 7,6 с | CIG / RSI | там же, 19985 | https://media.robertsspaceindustries.com/oeoytc3bnrx1f/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_commodity_kiosk_awaiting_freight_elevator.jpg | Окно «Transaction complete — SUCCESS — Awaiting manual delivery from freight elevator»: вариант покупки на склад, груз забирают с лифта сами. Кадр 8,4 с | CIG / RSI | там же, 19985 | https://media.robertsspaceindustries.com/oeoytc3bnrx1f/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_fleet_manager_autoload_in_progress.jpg | Терминал Fleet Manager (ASOP): у C2 Hercules (696 SCU) статус «Processing Automated Cargo Transaction» и таймер 05:18:34; корабль пока нельзя вызвать. Кадр 10 с | CIG / RSI | там же, 19985 | https://media.robertsspaceindustries.com/oeoytc3bnrx1f/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_c2_hold_autoloaded_crates.jpg | Трюм C2 Hercules после автопогрузки: ряды ящиков на гриде, вид от рампы. Кадр 14,5 с | CIG / RSI | там же, 19985 | https://media.robertsspaceindustries.com/oeoytc3bnrx1f/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_freight_elevator_1120_tractor_beam.jpg | Вид от первого лица в ангаре: игрок лучом мульти-тула (зелёная рамка) тянет предмет к платформе грузового лифта; на стене надпись «FREIGHT ELEVATOR 1120…» (самый большой лифт, 1120 SCU). Кадр 13,6 с | CIG / RSI | там же, 19985 | https://media.robertsspaceindustries.com/ue1l287kjl4kr/source.mp4 | ролик к 3.24 (2024-08); скачано 2026-12-20 |
| haul_atls_power_suit.jpg | Силовой костюм Argo ATLS (Assisted Transport and Loading System) в ангаре между ящиками: луч на правой руке, поднимает ящики до 32 SCU | CIG / RSI | Comm-Link 20040 «Cargo Guide», зеркало https://api.star-citizen.wiki/comm-links/20040 | https://media.robertsspaceindustries.com/4pkysfhuqskp4/source.jpg | гайд по 4.1–4.6 (2025); скачано 2026-12-20 |
| haul_cargo_yard_hand_cart_raft.jpg | Промо-рендер: контейнерный двор с кранами, люди с ручной тележкой (на ней ящик) и ящиками в руках, над ними грузовой корабль с контейнерами, подвешенными под корпусом (по виду Argo RAFT, это наш вывод, подписи на странице нет) | CIG / RSI | там же, 20040 | https://media.robertsspaceindustries.com/p3kocb3sqz4b9/source.png | гайд по 4.1–4.6 (2025); скачано 2026-12-20 |
| haul_hercules_ramp_mule_containers.jpg | Промо-рендер на площадке: Crusader Hercules с опущенными рампами, ящики у рампы, наземные грузовые машины везут ящики разного размера (модель машины на странице не подписана), люди работают руками | CIG / RSI | там же, 20040 | https://media.robertsspaceindustries.com/mujsbq67vbp5e/source.jpg | гайд по 4.1–4.6 (2025); скачано 2026-12-20 |

## ПВ-039 · картинки к разделу «Добыча, переработка, крафт» (mine_, craft_)

Все картинки — собственность Cloud Imperium Games / Roberts Space Industries, взяты для внутреннего исследования (референс). Проверены `file` 2026-12-20, HTML-заглушек нет, повторов с `docs/research/images/pv-037/` нет (сверка md5).

Пометка «_3x» в имени: скриншот старого интерфейса добычи (альфа 3.x, до 4.7). Сегодняшний HUD добавил качество руды и подпись главного ресурса; расположение шкал то же. Снимка терминала переработки с методами на доступных хостах не нашлось (см. ПВ-039, раздел «Картинки»).

| Файл | Что показывает | Владелец/автор | Страница-источник | URL картинки | Дата |
| --- | --- | --- | --- | --- | --- |
| mine_scan_rock_composition_ui_3x.png | Скан камня из кабины Prospector: «Obsidian Deposit», масса 2733, состав в %, нестабильность и сопротивление, газ лазера, Rock Energy Level, режим Fracture | CIG / RSI (скриншот из Базы знаний) | https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573 | https://support.robertsspaceindustries.com/hc/article_attachments/360009708094 | статья обновлена 2026-06-08; UI альфы 3.x; скачано 2026-12-20 |
| mine_laser_throttle_green_zone_ui_3x.png | Лазер включён: газ ~86%, шкала энергии камня в зелёной зоне, датчик раскола растёт | CIG / RSI | там же | https://support.robertsspaceindustries.com/hc/article_attachments/360009708074 | то же |
| mine_extraction_mode_ui_3x.png | Режим Extraction: фиолетовые осколки, луч тянет руду, «Extraction Throughput 0.214 SCU/s», заполнение трюма 67% | CIG / RSI | там же | https://support.robertsspaceindustries.com/hc/article_attachments/360009764473 | то же |
| mine_prospector_surface_mining.jpg | Prospector висит над поверхностью, лазер на выдвижной руке бьёт в породу; корзины руды по бокам | CIG / RSI (промо) | там же («MiningInAction») | https://support.robertsspaceindustries.com/hc/article_attachments/360009764533 | то же |
| mine_golem_asteroid_laser.jpg | Drake Golem (стартовый добытчик, 4.1) режет астероид лазером на кольцевой голове | CIG / RSI (промо) | Comm-Link «Drake Golem», https://api.star-citizen.wiki/comm-links/20410 | https://media.robertsspaceindustries.com/wam213llfogsa/source.jpg | 2025-03 (продажа 27.03.2025); скачано 2026-12-20 |
| mine_breaker_station_laser_keeger.jpg | Станция-дробилка Shubin в поясе Keeger (Nyx, 4.7): кольцо лазеров раскалывает огромный астероид, рядом корабль | CIG / RSI (промо) | Comm-Link «Alpha 4.7: Welcome to the Rock», https://api.star-citizen.wiki/comm-links/21038 | https://media.robertsspaceindustries.com/alcmxv366ukv2/source.jpg | 2026-03-25; скачано 2026-12-20 |
| mine_roc_and_hand_mining.jpg | ROC режет камень своим лазером, рядом шахтёр пешком добывает мультитулом с насадкой OreBit — два масштаба добычи в одном кадре | CIG / RSI (промо) | Comm-Link «Greycat Industrial ROC – ROC-DS», https://api.star-citizen.wiki/comm-links/18059 | https://media.robertsspaceindustries.com/b63n3pkkmyclj/source.jpg | 2020–2021; скачано 2026-12-20 |
| mine_rocds_mining_seat.jpg | ROC-DS: отдельное кресло оператора лазера сбоку от кабины водителя | CIG / RSI (промо) | там же | https://media.robertsspaceindustries.com/95p6vlyctz0kt/source.jpg | 2021; скачано 2026-12-20 |
| mine_rocds_cave.jpg | ROC-DS в пещере с фарами, шахтёры рядом — пещерная добыча | CIG / RSI (промо) | там же | https://media.robertsspaceindustries.com/lf57q2193heri/source.jpg | 2021; скачано 2026-12-20 |
| mine_roc_beside_ship.jpg | ROC рядом с кораблём-перевозчиком на поверхности на закате — масштаб машины против корабля | CIG / RSI (промо) | там же | https://media.robertsspaceindustries.com/aevs323inipu8/source.jpg | 2020; скачано 2026-12-20 |
| craft_fabricator_terminal.jpg | RediMake Item Fabricator в ангаре: игрок у экрана станка, открыт грузовой отсек с ящиком материалов | CIG / RSI (промо) | Comm-Link 19652 «Crafting Gameplay Guide», https://api.star-citizen.wiki/comm-links/19652 | https://media.robertsspaceindustries.com/6bsnhfrcscfl2/source.jpg | 2026-03-26; скачано 2026-12-20 |
| craft_fabricator_tractor_beam.jpg | Игрок переносит фабрикатор тракторным лучом к кораблю (станок — груз, а не мебель) | CIG / RSI (промо) | там же | https://media.robertsspaceindustries.com/ybdjlhb1ayxve/source.jpg | 2026-03-26; скачано 2026-12-20 |

## ПВ-039 · Ремонт, смерть и жильё в Star Citizen: авторство картинок (repair_, death_, hab_)

Локальные копии картинок для заметок `cascade/practices/research/pv-039/repair-death-hab.md`. Скачаны 2026-12-20: источники со временем пропадают (просьба Лёши от 17.12).

Всего 10 файлов. Каждый проверен командой `file`: это настоящие JPEG, HTML-ответов среди них нет.

**Как добыты.** В этой сессии сеть пропускала только `media.robertsspaceindustries.com`; starcitizen.tools, его зеркала, docs.sc и страницы robertsspaceindustries.com отвечали 403. Поэтому 8 кадров вырезаны из роликов RSI (ffmpeg, кадр в указанную секунду, уменьшен до 1920 px по ширине), 1 картинка скачана как есть. Адреса роликов взяты из списков файлов на зеркале comm-link `api.star-citizen.wiki/comm-links/<номер>`. Права на все кадры у CIG / RSI; копии лежат у нас как рабочие референсы.

**Чего нет.** Картинки терминала страховки (ASOP, экран Claim) и интерьера капсулы EZ Hab найти на доступном хосте не удалось. Интерьер EZ Hab уже есть в ПВ-037: `atlas_33_ezhab_apartment.jpg`; меню сервиса посадки там же: `repair_landing_services_menu.png`; медкойка Cutlass Red: `atlas_34_medbed_reawaken.jpg`.

| Файл | Что показывает | Владелец/автор | Страница-источник | URL картинки | Дата |
| --- | --- | --- | --- | --- | --- |
| repair_engineering_console_rooms_view.jpg | Инженерный пульт 4.5 на корабле RSI: голограмма корабля сверху (Rooms View), отсеки и компоненты подсвечены по состоянию, профиль питания DEFAULT | CIG / RSI (кадр ролика в движке) | Comm-Link 20915 «Alpha 4.5: Dawn of Engineering», https://robertsspaceindustries.com/comm-link/transmission/20915 ; зеркало https://api.star-citizen.wiki/comm-links/20915 | https://media.robertsspaceindustries.com/nfw5pbac28gwt/source.mp4 (кадр 12.69 с) | 2026-12-20 |
| repair_engineering_fire_detected.jpg | Тот же пульт: красная плашка FIRE DETECTED, на схеме отмечен горящий отсек, рядом давление и температура | CIG / RSI (кадр ролика) | там же, 20915 | https://media.robertsspaceindustries.com/nfw5pbac28gwt/source.mp4 (кадр 7.62 с) | 2026-12-20 |
| repair_fire_extinguisher.jpg | Пожар в отсеке: игрок тушит огнетушителем, на HUD миникарта отсека | CIG / RSI (кадр ролика) | там же, 20915 | https://media.robertsspaceindustries.com/0oo7sm63sgh1s/source.mp4 (кадр 7.78 с) | 2026-12-20 |
| repair_cambio_beam_cooler.jpg | Ремонт руками: двуручный Cambio SRT лучом чинит охладитель (табличка COOLER) в стенной нише корабля | CIG / RSI (кадр ролика) | там же, 20915 | https://media.robertsspaceindustries.com/zf08farad4e21/source.mp4 (кадр 2.50 с) | 2026-12-20 |
| repair_item_beyond_repair.jpg | Cambio-Lite на мультитуле у Hornet Mk II на планете: «ITEM BEYOND REPAIR», целостность детали 0 %, канистра RMC 96 % | CIG / RSI (кадр ролика) | там же, 20915 | https://media.robertsspaceindustries.com/zf08farad4e21/source.mp4 (кадр 7.50 с) | 2026-12-20 |
| repair_component_access_bay.jpg | Открытый отсек доступа к компоненту (подсвеченная ниша) и интерфейс замены: так меняют компоненты размера 1–2 в полёте | CIG / RSI (кадр ролика) | там же, 20915 | https://media.robertsspaceindustries.com/zf08farad4e21/source.mp4 (кадр 10.00 с) | 2026-12-20 |
| death_medbed_medgel_insert.jpg | Медкойка RSI крупным планом: канистра MedGel вставлена в порт под ложем (с 4.3.1 койке игрока нужен MedGel) | CIG / RSI (кадр ролика) | Comm-Link 20750 «Medical Gameplay Guide», https://robertsspaceindustries.com/comm-link/transmission/20750-Medical-Gameplay-Guide ; зеркало https://api.star-citizen.wiki/comm-links/20750 | https://media.robertsspaceindustries.com/aogx3c1d5mygs/source.mp4 (кадр 3.00 с) | 2026-12-20 |
| death_medgun_field_rescue.jpg | Промо-арт 3.15: медик медпистолетом поднимает раненую в поле, рядом аптечка, над ними корабли (390×531, малый размер оригинала) | CIG / RSI (промо-арт) | Comm-Link 18338 «Alpha 3.15 – Deadly Consequences», https://robertsspaceindustries.com/comm-link/transmission/18338-Deadly-Consequences-Alpha-315 ; зеркало https://api.star-citizen.wiki/comm-links/18338 | https://media.robertsspaceindustries.com/t4vybqt3xs17v/source.jpg | 2026-12-20 |
| hab_personal_hangar_couch.jpg | Личный ангар 3.24 как «дом»: двое отдыхают на диване среди стеллажей и стен ангара | CIG / RSI (кадр ролика) | Comm-Link 19985 «Alpha 3.24: Cargo Empires», https://robertsspaceindustries.com/comm-link/transmission/19985 ; зеркало https://api.star-citizen.wiki/comm-links/19985 | https://media.robertsspaceindustries.com/efrabwq353u0o/source.mp4 (кадр 8.88 с) | 2026-12-20 |
| hab_hangar_decor_shop_terminal.jpg | Терминал магазина Tammany and Sons: покупка мебели для ангара (кресла, диван, «бинбэг»), доставка в Lorville, цены в UEC | CIG / RSI (кадр ролика) | там же, 19985 | https://media.robertsspaceindustries.com/ue1l287kjl4kr/source.mp4 (кадр 4.97 с) | 2026-12-20 |

## ПВ-039 · Риск, закон и боевые миссии в Star Citizen: авторство картинок (risk_, law_, fps_)

Локальные копии картинок для заметок `cascade/practices/research/pv-039/risk-law-missions.md`. Скачаны 2026-12-20: источники со временем пропадают (просьба Лёши от 17.12).

Всего 8 файлов. Каждый проверен командами `file` и `identify`: настоящие JPEG или PNG. HTML-ответы (2 файла с media.robertsspaceindustries.com) удалены, в папку не попали.

## Права

Все картинки — Cloud Imperium Games / Roberts Space Industries (CIG / RSI). Имена художников на страницах-источниках не указаны. Копии только для внутренней работы над игрой, наружу не публикуются.

## Откуда брали и как

- Списки файлов comm-link взяты с зеркала api.star-citizen.wiki (`/api/comm-links/<номер>`), сами файлы — с media.robertsspaceindustries.com. Скриншоты интерфейса — из Базы знаний RSI (support.robertsspaceindustries.com).
- Сеть среды закрыта для media.starcitizen.tools, starcitizen.tools, cdn-wiki-files.citizenwiki.cn, robertsspaceindustries.com/media и /i (ответ 403). Поэтому НЕТ: меню Service Beacon (на вики — `ServiceBeaconFinal2.jpg`), тюрьмы Klescher, поста Kareah, спорных зон Pyro, бункера изнутри. Адреса этих картинок записаны в risk-law-missions.md, раздел «Картинки».
- Дубликатов с ПВ-037 нет: `atlas_29_rsi_mantis.jpg` (Mantis выдёргивает Caterpillar) — другой кадр; `admin_legal_fine_terminal.png` и `admin_jurisdiction_law_journal.png` из той же статьи «Crime Rating» сюда не копировались, взят только третий скриншот, которого там нет.

| Файл | Что показывает | Владелец/автор | Страница-источник | URL картинки | Дата |
| --- | --- | --- | --- | --- | --- |
| risk_mantis_qed_device.jpg | Промо-рендер: устройство квантового перехвата (QED) Wei-Tek «Reynie» внутри корпуса Mantis — красная сфера с кольцами в открытом люке. 1730×1480 | CIG / RSI | Comm-Link 17273 «The RSI Mantis» (2019), зеркало https://api.star-citizen.wiki/comm-links/17273 | https://media.robertsspaceindustries.com/8crj0gn3v0wfq/source.jpg | промо 2019-09; скачано 2026-12-20 |
| risk_mantis_over_moon_asteroids.jpg | Промо-рендер: Mantis висит над луной среди камней — поза «засада на линии кванта». 3280×1744 | CIG / RSI | там же, 17273 | https://media.robertsspaceindustries.com/7chjtmw5z8owl/source.jpg | промо 2019-09; скачано 2026-12-20 |
| risk_wreck_eva_component_removal.jpg | Кадр игры: человек в скафандре в открытом космосе лучом мульти-тула (зелёная рамка) снимает компонент с обгоревшего корпуса обломка — «добыча с обломков» | CIG / RSI | Comm-Link 19070 «Salvage and Repair Guide», зеркало https://api.star-citizen.wiki/comm-links/19070 | https://media.robertsspaceindustries.com/yl3o0t0g7hkxw/source.jpg | гайд 2023 (3.18+); скачано 2026-12-20 |
| risk_vulture_salvaging_wreck.jpg | Кадр игры из кабины Drake Vulture: оранжевые манипуляторы, обломок корабля подсвечен рамкой, куски уходят в разбор | CIG / RSI | там же, 19070 | https://media.robertsspaceindustries.com/q3v9l6ur0gb00/source.jpg | гайд 2023; скачано 2026-12-20 |
| law_mobiglas_jurisdiction_crimestat.png | Скриншот mobiGlas: уведомления «Entered Hurston Dynamics Jurisdiction», «Entering Armistice Zone — Combat Prohibited»; плитки LAW: юрисдикция HURSTON DYNAMICS и CRIMESTAT 0 | CIG / RSI | База знаний RSI «Crime Rating», https://support.robertsspaceindustries.com/hc/en-us/articles/360008162913-Crime-Rating | https://support.robertsspaceindustries.com/hc/article_attachments/39388235933079 | статья обновлена 2026-03-31; скачано 2026-12-20 |
| law_bounty_contract_share_button.png | Менеджер контрактов, вкладка ACCEPTED: «Verified Bounty: Ashraf Fujihara \| Danger», 55 000 aUEC, заказчик Bounty Hunters Guild, кнопка SHARE обведена красным | CIG / RSI | База знаний RSI «Missions and Contracts», https://support.robertsspaceindustries.com/hc/en-us/articles/360008918933-Missions-and-Contracts | https://support.robertsspaceindustries.com/hc/article_attachments/31287649953559 | скачано 2026-12-20 |
| fps_contract_manager_categories.png | Менеджер контрактов, вкладка OFFERS: разделы Collection, Hauling, Mercenary (5), Salvage, Bounty Hunter; переключатель VERIFIED; пример Covalex 50 250 aUEC | CIG / RSI | там же, 360008918933 | https://support.robertsspaceindustries.com/hc/article_attachments/31287659296791 | скачано 2026-12-20 |
| fps_contract_shared_accept_prompt.png | Всплывающее окно у товарища по группе: «CONTRACT SHARED: VERIFIED BOUNTY…», кнопки ACCEPT / DECLINE — так в миссию входят другие игроки | CIG / RSI | там же, 360008918933 | https://support.robertsspaceindustries.com/hc/article_attachments/31287649954711 | скачано 2026-12-20 |
