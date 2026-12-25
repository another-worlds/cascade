# ПВ-037. Масштаб мира и станции-города Star Citizen как референс MVP

**Картинки, 2026-12-24.** Репозиторий открытый, поэтому чужих картинок в нём нет (Лёша: «Да, убирай картинки»). На месте каждой стоит ссылка на источник. Слова «копия» и имена файлов ниже относятся к копиям, которые теперь хранятся вне репозитория; чья картинка и откуда, записано в папке, на которую ссылается текст.

| Поле | Значение |
| --- | --- |
| ID | ПВ-037 |
| Статус | черновик (не просмотрено Лёшей) |
| Создан | 2026-12-20 |
| Проверен | 2026-12-20 |
| Следующая проверка | перед первым ТЗ на мир MVP |
| Ведёт | задача «Составить минимальный состав MVP Cascade» |
| Домен | облик |
| Также | игра, техника |
| Теги | станции-и-города, мир-и-перемещение, визуальный-стиль, груз-и-логистика, закон-и-политика |
| Связи | продолжает ПВ-031 (корабль и ангар; брошюра Hull C оттуда же) и ПВ-034 (маршрут и масштаб рейса: Seraphim → Grim HEX, скорость кванта), не переписывая их; опора версии 3 «Cascade: минимум MVP» (docs/plans/mvp-minimum.md, влит 20.12 по ОК Лёши и Миши; Claude Doc https://claude.ai/artifact/CQFnzdDBeDgmyjs7RfArtf); правило WORLD (мир один, без загрузочных экранов) |

## Вопрос

Как Star Citizen передаёт масштаб мира: станции размером с маленький город, города, квантовые маяки и прыжки, планета с простой генерацией, пояс с добычей воды, аванпосты, перехват на маршрутах, пеший бой на захваченных точках, переработка и ремонт. Лёша на звонке 20.12: «вот это очень важно … нужно, чтобы у нас было зафиксировано как референсы, и в том числе как картинки … без ощущения масштаба абсолютно теряется масштаб, который мы будем закладывать в геймплей» [А, 2026-12-20, голосом].

## Вывод в одну строку

Для MVP Cascade, где масштаб мира — главное, берём у Star Citizen реальные (уменьшенные) расстояния, квант около скорости света с маяками вокруг тел, станции на ~1 км из одного набора модулей с тремя районами и аванпосты из общего набора с грузовыми лифтами, а не суперграфику и не сотни точек, ценой обязательных 64-битных координат и потоковой подгрузки.

## Что берём и что не берём

Подробные таблицы «берём / не берём» — в части А, раздел 8, и в части Б, раздел 7 (все пункты [вывод], ждут слова Лёши).

## Журнал

- 2026-12-20: создан из двух проходов исследования агентов (часть А — 70 источников, часть Б — 60), 68 картинок с авторством. Тексты частей ниже без правки по смыслу.
- 2026-12-20: добавлен раздел «Атлас Astra» в конце: 36 кадров Star Citizen из атласа Astra (Codex 6.3) с её подписями [Astra]; локально скачано 3 (остальные хосты закрыты сетью), для 20 кадров указан похожий кадр из имеющихся 68. Прежний текст не менялся.
- 2026-12-20: в разделе «Атлас Astra» пометки «не скачалось» заменены локальными копиями: Лёша прислал 32 кадра, сохранённые у себя; теперь у нас 35 из 36 (нет только HUR-L1).
- 2026-12-20: кадр 9 (HUR-L1) получил замену: оригинал не скачался, Лёша прислал другой кадр административной стойки; теперь картинки есть для всех 36 кадров атласа.


## Картинки по темам

Все картинки — Cloud Imperium Games / RSI, копии для внутренней работы; авторство и адреса — в [images/pv-037/README.md](images/pv-037/README.md). Концепт-артов почти нет: хосты с ними закрыты сетью (см. «Что не удалось достать» там же).

### Станции на орбите (10)

[Кадр взят из ролика: station_cargo_module_in_orbit.jpg](https://media.robertsspaceindustries.com/6u4v9bzbje6rz/source.mp4)

*station_cargo_module_in_orbit.jpg* — Орбитальная станция с подвешенным грузовым блоком, мелкие корабли вокруг (ролик к 3.24)

[Кадр взят из ролика: station_freight_elevator_hangar.jpg](https://media.robertsspaceindustries.com/5h94ocg1fcbkv/source.mp4)

*station_freight_elevator_hangar.jpg* — Грузовой лифт (freight elevator) в стене ангара: проём, надпись FREIGHT, ящики на платформе

[Кадр взят из ролика: station_hangar_cargo_boxes.jpg](https://media.robertsspaceindustries.com/e05xmll31h0ca/source.mp4)

*station_hangar_cargo_boxes.jpg* — Ящики разных размеров (SCU) стопками на полу ангара

[Кадр взят из ролика: station_hangar_rover_scale.jpg](https://media.robertsspaceindustries.com/3uz00s5m3mnym/source.mp4)

*station_hangar_rover_scale.jpg* — Шестиколёсный ровер в тёмном ангаре; масштаб ангара относительно техники

[Кадр взят из ролика: station_hullc_docked_cargo_tower.jpg](https://media.robertsspaceindustries.com/4zn2q9f6e1stc/source.mp4)

*station_hullc_docked_cargo_tower.jpg* — Hull C у станции рядом с башней грузовых контейнеров; станционные конструкции, планета внизу

[Кадр взят из ролика: station_hullc_spine_at_docking_arm.jpg](https://media.robertsspaceindustries.com/afad0gnwrekas/source.mp4)

*station_hullc_spine_at_docking_arm.jpg* — Хребет Hull C, обвешанный контейнерами, у стыковочной фермы станции (автоматическая погрузка на станциях низкой орбиты)

[Кадр взят из ролика: station_seraphim_rings_over_crusader.jpg](https://media.robertsspaceindustries.com/kfwh31tc8aw4a/source.mp4)

*station_seraphim_rings_over_crusader.jpg* — Seraphim Station над Crusader: длинная ось-хребет, кольца и ангары, вдали край планеты. Станция маленькая на фоне газового гиганта

[Кадр взят из ролика: station_seraphim_silhouette_planet_limb.jpg](https://media.robertsspaceindustries.com/kfwh31tc8aw4a/source.mp4)

*station_seraphim_silhouette_planet_limb.jpg* — Та же станция крупнее, силуэтом на фоне края Crusader и солнца; видны модули на оси и мелкие корабли

[Картинка у источника: station_ship_near_gas_giant_station.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/32719679805975)

*station_ship_near_gas_giant_station.jpg* — Корабль на фоне облачной планеты (похожа на газовый гигант), справа маленькая станция, солнце

[Кадр взят из ролика: station_window_cargo_ui_planet.jpg](https://media.robertsspaceindustries.com/afad0gnwrekas/source.mp4)

*station_window_cargo_ui_planet.jpg* — Панорамное окно станции с видом на планету; на стекле интерфейс заказа груза

### Города (15)

[Картинка у источника: city_area18_arccorp_plaza.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071877793)

*city_area18_arccorp_plaza.jpg* — ArcCorp Plaza: площадь, голограммы, вывеска AC CityFlight

[Кадр взят из ролика: city_area18_canyon_towers.jpg](https://media.robertsspaceindustries.com/hprdsdy0te9wt/source.mp4)

*city_area18_canyon_towers.jpg* — Area18: каньон между небоскрёбами, оранжевая дымка, корабль в просвете — масштаб города

[Картинка у источника: city_area18_cityflight_platform.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071880193)

*city_area18_cityflight_platform.jpg* — Платформа поезда CityFlight до космопорта, вывески, люди

[Картинка у источника: city_area18_spaceport_elevators_lobby.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071888573)

*city_area18_spaceport_elevators_lobby.jpg* — Космопорт Riker Memorial: зал ожидания, указатель «Elevators», терминал вызова корабля

[Картинка у источника: city_lorville_metro_train.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071849833)

*city_lorville_metro_train.jpg* — Поезд метро Lorville у платформы

[Картинка у источника: city_lorville_teasa_terminal.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071850213)

*city_lorville_teasa_terminal.jpg* — Вход в терминал космопорта Teasa: лестница, табло «Now entering Terminal»

[Картинка у источника: city_lorville_transit_lines_sign.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071849553)

*city_lorville_transit_lines_sign.jpg* — Lorville: табло метро с линиями (Perimeter Line, Spaceport Line), станция Metro Center

[Картинка у источника: city_newbabbage_metroloop_train.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360070892334)

*city_newbabbage_metroloop_train.jpg* — New Babbage: капсула Metroloop у платформы, светлый футуристичный зал

[Картинка у источника: city_orison_convenience_store.jpg](https://media.robertsspaceindustries.com/mq2jj1jybzepm/source.jpg)

*city_orison_convenience_store.jpg* — Магазин Kel-To изнутри: полки, холодильники «Ice Cold», продавец, игрок в броне

[Картинка у источника: city_orison_hangar_ship_person.png](https://support.robertsspaceindustries.com/hc/article_attachments/32903601840023)

*city_orison_hangar_ship_person.png* — Ангар в Orison: корабль и человек рядом для масштаба

[Картинка у источника: city_orison_night_overview.jpg](https://media.robertsspaceindustries.com/000t934xskjxy/source.jpeg)

*city_orison_night_overview.jpg* — Orison ночью сверху: платформы, огни, корабли у посадочных мест

[Картинка у источника: city_orison_platform_map_labeled.jpg](https://media.robertsspaceindustries.com/nohvdl3kdsvax/source.jpg)

*city_orison_platform_map_labeled.jpg* — Orison: панорама платформ в облаках с подписями (Providence Platform, August Dunlow Spaceport, Cloudview Center и др.) и легендой — карта города-платформ

[Картинка у источника: city_orison_shuttle_view.png](https://support.robertsspaceindustries.com/hc/article_attachments/32877108990871)

*city_orison_shuttle_view.png* — Вид из шаттла Orison: игрок в салоне, за окнами платформы

[Картинка у источника: city_orison_skyline_platforms.jpg](https://media.robertsspaceindustries.com/s12rotze575qm/source.jpg)

*city_orison_skyline_platforms.jpg* — Orison на закате: башня на переднем плане, вдали цепь парящих платформ над облаками

[Картинка у источника: city_orison_stratus_shopping.jpg](https://media.robertsspaceindustries.com/6t43cf15wpxa8/source.jpg)

*city_orison_stratus_shopping.jpg* — Торговая зона «Welcome to Stratus»: люди с пакетами, вывески, сакура — «жилой» хаб с магазинами

### Жильё (3)

[Картинка у источника: hab_area18_adira_falls_room.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360071871133)

*hab_area18_adira_falls_room.jpg* — Комната-хаб в Adira Falls (Area18): кровать-ниша, шкафчики, лифт — точка входа и возрождения

[Картинка у источника: hab_lorville_l19_commons.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360070605134)

*hab_lorville_l19_commons.jpg* — Общий холл жилого дома L19 (Lorville): двери, указатель этажа, выход

[Картинка у источника: hab_newbabbage_nest_room.jpg](https://support.robertsspaceindustries.com/hc/article_attachments/360070882374)

*hab_newbabbage_nest_room.jpg* — Квартира в The Nest (New Babbage): дверь, тёмный интерьер

### Администрация и закон (2)

[Картинка у источника: admin_jurisdiction_law_journal.png](https://support.robertsspaceindustries.com/hc/article_attachments/39388235934743)

*admin_jurisdiction_law_journal.png* — Журнал mobiGlas: «Jurisdiction: UEE» — список преступлений (felonies / misdemeanors) и штрафы, напр. 40 000 UEC

[Картинка у источника: admin_legal_fine_terminal.png](https://support.robertsspaceindustries.com/hc/article_attachments/39388235937047)

*admin_legal_fine_terminal.png* — Терминал оплаты штрафов в административном помещении

### Переработка (3)

[Картинка у источника: refine_deck_bays_06_07.jpg](https://media.robertsspaceindustries.com/xzacu89mck4pi/source.jpg)

*refine_deck_bays_06_07.jpg* — Та же палуба, отсеки 06–07: мостки, лестницы, тёплый свет печей

[Картинка у источника: refine_deck_bays_molten_ore.jpg](https://media.robertsspaceindustries.com/3rqjn4k4dtfsw/source.jpg)

*refine_deck_bays_molten_ore.jpg* — Палуба переработки: пронумерованные плавильные отсеки 02–05, жёлоб с расплавом, мостки, терминалы — «Melting Pot»

[Картинка у источника: refine_work_order_terminals.jpg](https://media.robertsspaceindustries.com/rgpi3yg4poq0i/source.jpg)

*refine_work_order_terminals.jpg* — Два терминала переработки (рабочие заказы) на палубе станции

### Ремонт и обслуживание (2)

[Картинка у источника: repair_landing_services_menu.png](https://support.robertsspaceindustries.com/hc/article_attachments/32723154429079)

*repair_landing_services_menu.png* — Нижняя панель mobiGlas, выделена вкладка LANDING (сервисы посадки: ремонт, дозаправка, пополнение)

[Картинка у источника: repair_vms_banner_starfarer.png](https://support.robertsspaceindustries.com/hc/article_attachments/360049760834)

*repair_vms_banner_starfarer.png* — Баннер «Vehicle Maintenance Services» с заправщиком Starfarer

### Аванпосты (8)

[Картинка у источника: outpost_cargo_bay_atls_loading.jpg](https://media.robertsspaceindustries.com/huwhfjtdvra4r/source.jpg)

*outpost_cargo_bay_atls_loading.jpg* — Грузовой отсек с открытыми воротами наружу (пыльная поверхность): человек и силовой экзоскелет перекладывают ящики. Принадлежность к конкретной статье не указана [не проверено] — картинка висит в зеркале рядом с други…

[Кадр взят из ролика: outpost_freight_elevator_door.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*outpost_freight_elevator_door.jpg* — Вид от первого лица: ворота грузового лифта наземной точки, оранжевый терминал рядом; в углу задача «Deliver 5/14 SCU of Iron (Ore) to HDPC-Cassillo»

[Кадр взят из ролика: outpost_freight_manager_terminal.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*outpost_freight_manager_terminal.jpg* — Терминал Freight Manager у грузового лифта: колонки «лифт / склад», заказ Covalex «Direct Local Small Cargo Haul», кнопка «Move to elevator»

[Кадр взят из ролика: outpost_hurston_distribution_center_pads.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*outpost_hurston_distribution_center_pads.jpg* — Распределительный центр (HDPC) на Hurston: площадки с кораблями, открытый ангар-бокс, грузовой контейнер на площадке, корабли в небе

[Кадр взят из ролика: outpost_hurston_outpost_ship_flyover.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*outpost_hurston_outpost_ship_flyover.jpg* — Наземная точка на Hurston на закате: низкие модули, фонари, корабль пролетает над ней — масштаб «аванпост посреди равнины»

[Кадр взят из ролика: outpost_meadow_sunset_horizon.jpg](https://media.robertsspaceindustries.com/uhwhhi2krwq79/source.mp4)

*outpost_meadow_sunset_horizon.jpg* — Луг с цветами, на горизонте — одинокая наземная точка с вышкой на закате: аванпост как ориентир в пейзаже

[Кадр взят из ролика: outpost_ship_ramp_at_freight_elevator.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*outpost_ship_ramp_at_freight_elevator.jpg* — Игрок тянет контейнер лучом-манипулятором (зелёная рамка) от лифта к кораблю на площадке

[Кадр взят из ролика: outpost_snow_ruins_fps_patrol.jpg](https://media.robertsspaceindustries.com/uhwhhi2krwq79/source.mp4)

*outpost_snow_ruins_fps_patrol.jpg* — Пеший бой у заснеженной точки: руины мачты, цистерны, боец впереди, вид от первого лица с оружием

### Миссии и пеший бой (9)

[Кадр взят из ролика: mission_covalex_hauling_contract_ui.jpg](https://media.robertsspaceindustries.com/tt6mp2lxx9gwb/source.mp4)

*mission_covalex_hauling_contract_ui.jpg* — Менеджер контрактов (mobiGlas), вкладка Hauling: Covalex «Opportunity for Independent Cargo Hauler» — забрать вольфрам с грузового лифта Everus Harbor и доставить 11 SCU на HDPC-Farnesway (Hurston), награда 3 750 aUEC…

[Картинка у источника: mission_fps_combat_banner.png](https://support.robertsspaceindustries.com/hc/article_attachments/16477681110167)

*mission_fps_combat_banner.png* — Баннер «FPS Combat»: перестрелка в коридоре базы, бойцы за укрытиями

[Кадр взят из ролика: mission_fps_facility_corridor.jpg](https://media.robertsspaceindustries.com/ozo3dafy8svb6/source.mp4)

*mission_fps_facility_corridor.jpg* — Боец идёт по техническому коридору базы со стойками оборудования

[Кадр взят из ролика: mission_outlaw_hideout_interior.jpg](https://media.robertsspaceindustries.com/ozo3dafy8svb6/source.mp4)

*mission_outlaw_hideout_interior.jpg* — Тёмное логово внутри базы: кабели, ящики, граффити, номера отсеков — интерьер для пеших миссий

[Кадр взят из ролика: mission_siege_orison_cdf_squad.jpg](https://media.robertsspaceindustries.com/7nic0tu3lcg7j/source.mp4)

*mission_siege_orison_cdf_squad.jpg* — Отряд ополчения (CDF) в шаттле перед высадкой — событие «Осада Orison»

[Кадр взят из ролика: mission_siege_orison_platform_fight.jpg](https://media.robertsspaceindustries.com/7nic0tu3lcg7j/source.mp4)

*mission_siege_orison_platform_fight.jpg* — Перестрелка на захваченной платформе Orison: укрытия, взрыв, корабль Nine Tails над площадкой

[Кадр взят из ролика: mission_station_security_alert_attack.jpg](https://media.robertsspaceindustries.com/6u4v9bzbje6rz/source.mp4)

*mission_station_security_alert_attack.jpg* — Экран на станции: «SECURITY ALERT — ATTACK IN PROGRESS. Use extreme caution during transit» (событие Blockade Runner, 3.24)

[Картинка у источника: mission_unverified_contracts_ui.png](https://support.robertsspaceindustries.com/hc/article_attachments/31287659304343)

*mission_unverified_contracts_ui.png* — Менеджер контрактов с переключателем UNVERIFIED: «серые» заказы на сальваж (MISC Prospector clean up, 13k, таймер 9 мин 15 с)

[Картинка у источника: mission_xenothreat_station_battle.jpg](https://media.robertsspaceindustries.com/o3ergifqhntvz/source.jpg)

*mission_xenothreat_station_battle.jpg* — Бой у станции над планетой: корабли атакуют станцию R&R («Battle Stations», нападение XenoThreat в 3.12)

### Квантовый переход (3)

[Картинка у источника: qt_calibrating_hurston_18mm.png](https://support.robertsspaceindustries.com/hc/article_attachments/32771659884823)

*qt_calibrating_hurston_18mm.png* — HUD «CALIBRATING 42%»: цель Hurston, 18.1 Mm (18 100 км); планета заметным диском

[Картинка у источника: qt_route_panel_time_distance.png](https://support.robertsspaceindustries.com/hc/article_attachments/32771597626647)

*qt_route_panel_time_distance.png* — Панель квантового перехода: время до цели и расстояние (пример: 2 с, 1.94 Mm)

[Картинка у источника: qt_tunnel_from_cockpit.png](https://support.robertsspaceindustries.com/hc/article_attachments/32771659873815)

*qt_tunnel_from_cockpit.png* — Вид из кабины во время кванта: светящийся тоннель впереди (подпись статьи: путь в систему Pyro)

### Планеты (6)

[Кадр взят из ролика: planet_crusader_clouds_descent.jpg](https://media.robertsspaceindustries.com/1rzds476vqylv/source.mp4)

*planet_crusader_clouds_descent.jpg* — Объёмные облака Crusader: красно-розовая облачная толща, вход в атмосферу газового гиганта (Cloud Tech, 3.14)

[Кадр взят из ролика: planet_forest_mountain_wreck_scale.jpg](https://media.robertsspaceindustries.com/i7ze8gbrwnutj/source.mp4)

*planet_forest_mountain_wreck_scale.jpg* — Лесистая долина, гора и разбитый Reclaimer; человек внизу — масштаб корабля и рельефа

[Кадр взят из ролика: planet_meadow_sunset_vegetation.jpg](https://media.robertsspaceindustries.com/cjh5xwa2rkja8/source.mp4)

*planet_meadow_sunset_vegetation.jpg* — Луг с цветами и травой на закате, постройка вдали — плотная растительность

[Кадр взят из ролика: planet_microtech_forest_ship.jpg](https://media.robertsspaceindustries.com/2fkf1yqhk6x1t/source.mp4)

*planet_microtech_forest_ship.jpg* — Хвойный лес и луг microTech, корабль у кромки леса — процедурная растительность

[Кадр взят из ролика: planet_orison_platform_from_clouds.jpg](https://media.robertsspaceindustries.com/1rzds476vqylv/source.mp4)

*planet_orison_platform_from_clouds.jpg* — Платформа Orison выходит из облаков, корабль пролетает рядом

[Кадр взят из ролика: planet_ship_over_moon.jpg](https://media.robertsspaceindustries.com/1ib5tdkt8hf2y/source.mp4)

*planet_ship_over_moon.jpg* — Большой корабль над серой луной в кратерах, луна заполняет кадр

### Пояс и добыча (5)

[Кадр взят из ролика: belt_asteroid_base_ship.jpg](https://media.robertsspaceindustries.com/qk4wmi4wxlcpv/source.mp4)

*belt_asteroid_base_ship.jpg* — Огромный астероид с встроенной базой (огни люков), рядом маленький корабль — масштаб камня и базы. Место в ролике не названо

[Картинка у источника: belt_grimhex_debris_yela.jpg](https://media.robertsspaceindustries.com/w3o9r4zgppm77/source.jpg)

*belt_grimhex_debris_yela.jpg* — Грузовой корабль уходит от Grim HEX: обломки и фермы станции в поясе Yela, позади большой диск луны. Та же картинка есть в ПВ-034 (R3-1)

[Кадр взят из ролика: belt_nyx_ice_asteroids_ship.jpg](https://media.robertsspaceindustries.com/89g4by8n8jldw/source.mp4)

*belt_nyx_ice_asteroids_ship.jpg* — Корабль среди громадных ледяных глыб пояса, перестрелка вдали — масштаб камней

[Кадр взят из ролика: belt_nyx_nebula_asteroids.jpg](https://media.robertsspaceindustries.com/89g4by8n8jldw/source.mp4)

*belt_nyx_nebula_asteroids.jpg* — Пояс Glaciem Ring в Nyx: астероиды на фоне голубой туманности, крошечный корабль

[Кадр взят из ролика: belt_nyx_ship_in_belt.jpg](https://media.robertsspaceindustries.com/89g4by8n8jldw/source.mp4)

*belt_nyx_ship_in_belt.jpg* — Корабль летит сквозь поле мелких астероидов, солнце сквозь пыль

### Масштаб (2)

[Картинка из брошюры: scale_hullc_side_grid_model.jpg](https://media.robertsspaceindustries.com/pdkcp9mdp73ob/source.pdf)

*scale_hullc_side_grid_model.jpg* — Брошюра MISC Hull C, стр. 1: вид сбоку на сетке, кабина спереди, длинный хребет под контейнеры, двигатели сзади

[Кадр взят из ролика: scale_player_crowd_hub.jpg](https://media.robertsspaceindustries.com/amms24lrypcoj/source.mp4)

*scale_player_crowd_hub.jpg* — Толпа игроков (десятки человек) в круглом зале станции или хаба; показ роста сервера с 50 до ~100 игроков в 3.17.2

## Часть А. Станции, города, квант, планеты, пояс, жильё

Ссылки вида [12] в этой части ведут в список источников части А.

### Коротко: 15 чисел для Cascade

1. **Квант (QT) в SC сегодня ≈1c, а не 0.2c.** Стандартный двигатель Huracan: 303.5 Mm/s (≈1.01c), раскрутка 7.2 с, калибровка 5–10 с (держать нос в 5–8° от цели), перезарядка 16.2 с [53]. Самый быстрый (Allegro) — до 4.21c [9]. В 2016 студия считала «реалистичной» 0.2c и пересечение системы за ~45 мин [22].
2. **Прыжок планета → луна в SC — секунды полёта и ~20 с всего.** Луны стоят в 50–117 тыс. км от планет [49][50][51]. Полёт по модели разгона Huracan — ≈5–6 с, с раскруткой и калибровкой — ≈15–25 с [54][вывод]. Это совпадает с желанием «10–20 с до луны».
3. **30 с чистого полёта на профиле Huracan ≈ 1.8 Gm** [вывод по модели 54]. Прыжок между планетами Stanton на Huracan — 1–3 мин (16 Gm ≈ 90 с, замер игрока) [ПВ-034].
4. **Прилёт к планете — около 30 км от поверхности** по маркеру; маркеры на дальней стороне планеты пунктирные, на них прыгать нельзя — путь прошёл бы сквозь планету [40]. Обрыв кванта, если путь пересекает препятствие; у станций точка выхода ~24 км, зона «препятствия» ~8 км [52][игроки].
5. **Орбитальные маркеры: 6 на тело, в высокой орбите, далеко от атмосферы.** OM-1 над северным полюсом, OM-2 над южным, OM-3…6 — равномерно по экватору [9]. Точную высоту маркеров найти не удалось [не проверено].
6. **Станции у планет — на геостационарной орбите над своим городом** (Everus Harbor над Lorville, Port Tressler над New Babbage, Port Olisar с 3.15 «параллельно Orison») [1][3][7]. Высота в км студией не опубликована [не проверено].
7. **Станция — ~1 км; внутри — 3 «палубы»-района.** Port Tressler ≈1.2 км [52][игроки]. Everus Harbor: Cargo Center, Galleria (магазины и фуд-корт), Hangars & Habs; 6 ангаров + 8 площадок [7][вики]. Port Olisar (старая): 4 одинаковые стойки × 11 площадок = 44 площадки [1].
8. **Капсул-хабов на станции — 55, квартир в городе — 50–60.** EZ Hab на каждой станции и остановке — 55 капсул (Olisar — 64); Lorville L19 — 60, Area18 Adira Falls — 60, New Babbage Nest — 50, Orison Greencircle — 51 [14].
9. **Ангары в городе — десятки [вывод].** Терминал 5 космопорта Teasa (Lorville) — 8 ангаров [56]; Orison — «более сотни платформ», 4 района для игроков [10]. Остановки R&R: от 6 до 18 мест под корабли, крупнейшие — с наружными стыковочными рукавами для кораблей капитального класса (с 3.6) [47].
10. **Транспорт в городах — всегда поезд или шаттл до космопорта.** Lorville — 5 линий метро [56]; Area18 — поезд CityFlight [25]; New Babbage — маглев Metroloop [57]; Orison — шаттлы Skyway (4 линии) [10][28]. Самая высокая башня Area18 — 172 этажа [24].
11. **Возрождение привязано к медкровати с радиусом.** Кровать Tier 3 — в пределах 50 км, Tier 2 — 8 000 км, Tier 1 — 750 млн км; иначе — в «домашней локации» [15][студия].
12. **Планеты Stanton уменьшены в 5–6 раз.** Hurston и microTech — радиус 1 000 км, атмосфера 100 км; Crusader — радиус 7 450 км (по лору диаметр 74 500 км), атмосфера 745 км; Yela — радиус 313 км [49][50][51][32].
13. **Переработка — на станциях в точках Лагранжа L1 (5 в Stanton) и в Levski.** 9 методов (скорость/цена/выход) [27]. Лёд (Raw Ice) добывают только кораблём, в т.ч. в астероидных полях у точек Лагранжа и в поясах Nyx; перерабатывается в водород и кислород [61].
14. **Игроков на шард: 50 → ~100 (3.17.2, 2022) → 500 (4.0, 2024) → 700 (2025).** Серверный меш — сначала статический (серверы закреплены за зонами) [41][17][63][58].
15. **Мир держится на 64-битных координатах.** Уровень в CryEngine был 4–8 км; CIG перевела позиционирование и физику на 64 бита, рендер — относительно камеры [22][21]. Без этого планетарный масштаб не работает (раздел «Технические риски»).

---

### 1. Станции на орбите: размер, высота, планировка

#### 1.1. Четыре орбитальные станции Stanton и одна старая

В категории «Orbital stations» вики — 4 станции: Baijini Point (ArcCorp), Everus Harbor (Hurston), Port Tressler (microTech), Seraphim Station (Crusader) [68][вики]. Они стоят над главными городами планет и служат «пересадочным узлом» к ним [3].

| Станция | Где | Что известно | Источник |
|---|---|---|---|
| Port Olisar (удалена в 3.20) | над Crusader | Первая станция игры (2.0, декабрь 2015). 4 одинаковые стойки A–D, по 11 площадок (00–10) = 44 площадки. В 3.1 (2018) площадку 00 расширили под Reclaimer. С 3.15 — на низкой геостационарной орбите параллельно Orison. Убрана в 3.20 (сентябрь 2023) | [1][вики] |
| Seraphim Station | над Crusader | Заменила Olisar в 3.20, чтобы перейти на «модульные строительные блоки» станций R&R. Есть ангар (L), площадка (M), стыковка, грузовая палуба (Cargo Deck), EZ Hab, клиника Tier 2, администрация, фуд-корт, пиццерия, оружие, броня, аренда кораблей | [2][5][вики][студия] |
| Everus Harbor | геостационарно над Lorville | Главный порт Hurston для крупных грузов в Lorville и остановка для капитальных кораблей. 3 палубы: Cargo Center, Galleria, Hangars & Habs. 6 ангаров, 8 площадок. 7 точек еды в Galleria. Палубы и Cargo Deck с 3.11 (2020), стыковочные порты с 3.13.1 (2021) | [7][вики] |
| Port Tressler | геостационарно над New Babbage | «Главный пересадочный узел для New Babbage». Ангар (L), площадка (M), стыковка, клиника, фуд-корт, бар, Cargo Deck. Размер ≈1.2 км | [3][52][вики][игроки] |
| Baijini Point | над ArcCorp | Страницы фан-вики не открылись. По гайду игроков — одна из четырёх станций с ангарами, клиникой, хабами | [8][игроки] |

**Высота.** Ни студия, ни вики не дают высоты станций в км [не проверено]. Известно только «геостационарная орбита над городом» [1][7][3] и что квант приводит к станции в ~24 км от неё [52][игроки].

#### 1.2. Что внутри: «маленький город» из трёх частей

Общая схема станции SC по описаниям вики и гайдов [7][8][34][35]:

1. **Хаб-галерея (Galleria):** магазины (одежда, броня, оружие, детали кораблей), фуд-корт из 5–7 точек, бар, администрация. Снимки: `city_orison_stratus_shopping.jpg`, `city_orison_convenience_store.jpg` (магазин того же набора в Orison).
2. **Грузовая палуба (Cargo Deck / Cargo Center):** аренда кораблей, киоски Гильдии перевозчиков и логистики, склад «Warehouse Processing», контейнерный двор (пока закрыт для игроков). Есть на 5 станциях: Baijini, Everus, Levski, Tressler, Seraphim [35][вики].
3. **Ангары и жильё (Hangars & Habs):** ангары разных размеров, наружные площадки, стыковочные рукава для больших кораблей, капсулы EZ Hab, клиника.

Станции наполнены экранами, витринами и окнами на планету (`station_window_cargo_ui_planet.jpg`). Крупная планета в окне — главный приём масштаба [вывод].

#### 1.3. Как CIG строит станции: модульный набор

- **Остановки R&R в точках Лагранжа** с 3.6 — «крайне модульные», с разными наружными и внутренними раскладками. Мест под корабли — от 6 до 18. У крупнейших — герметичные наружные стыковочные рукава под капитальные корабли [47][вики].
- **Seraphim (3.20)** построена из тех же «модульных строительных блоков», что и остальные станции R&R. Ради этого убрали уникальную Port Olisar [2][5].
- **Ещё в 2016** студия описывала работу «под капотом» модульных станций (BTS: Modular Space Stations, Jump Point 02.2016) [45][студия]. Текст статьи доступен только подписчикам; картинки — на закрытом хосте.
- **В 2014** Робертс говорил, что процедурная генерация пойдёт «модульно», но не для кораблей. Первым делом — для астероидов, чтобы разгрузить художников [48][обзор].

**[вывод]** Почти все станции SC — один набор модулей (хаб, галерея, грузовая палуба, ангарное кольцо, капсулы, клиника) в разных сборках. Уникальны только «геройские» места (Grim HEX, Levski, города).

#### 1.4. Груз на станции: лифты, палубы, Hull C

- **3.20 (2023):** Hull C и автоматическая погрузка на станциях низкой орбиты; ящики до 32 SCU в разных ориентациях [4][6][студия][обзор]. Снимки: `station_hullc_docked_cargo_tower.jpg`, `station_hullc_spine_at_docking_arm.jpg`.
- **3.24 (2024):** грузовые лифты (freight elevators) в каждом ангаре — груз из хранилища поднимают в ангар, грузят руками или лучом-манипулятором. Автопогрузка во всех ангарах (корабль уходит на время и возвращается загруженным). Личный ангар у «основного места жительства», размер — по самому большому кораблю игрока. Миссии перевозки — от городов к распределительным центрам через станции и аванпосты [16][студия]. Снимки: `station_freight_elevator_hangar.jpg`, `station_hangar_cargo_boxes.jpg`.
- **Отчёт за май 2024:** через лифт поднимают оружие, броню и мебель; контракты доставки привязаны к лифтам; жидкие грузы — в отдельных контейнерах [66][студия].
- **4.0:** товары разбиты по классам перевозки по размеру корабля [17][вики]. **2025–2026:** межсистемные грузы Stanton–Pyro–Nyx под Hull C [63][игроки].

#### 1.5. Станции Pyro (4.0) и Nyx (4.4)

- **Pyro (декабрь 2024):** брошенные промышленные платформы, которыми владеют банды (Citizens for Prosperity, XenoThreat и др.). Внутри — порядок банды, на окраинах оружие разрешено. Под станциями — «спорные зоны» (Contested Zones) с добычей [19][студия].
- **Ruin Station** — у Terminus (Pyro VI): ангар L, площадка M, стыковка, клиника T2, перерабатывающая палуба, фуд-корт, бар Neutrality; арена Ghost Arena [55][вики].
- **Checkmate** — в точке L4 у Monox: те же блоки (ангар L, площадка M, стыковка, переработка, клиника T2, фуд-корт), вокруг станции гоночная трасса [20][вики].
- **Levski (Nyx, 4.4, 2025):** поселение внутри астероида Delamar в поясе Glaciem Ring; госпиталь, рынок Grand Barter, перерабатывающая палуба, капсулы для шахтёров [44][63][27].

**[вывод]** В Pyro набор модулей тот же, меняются хозяин, правила и «грязь». Для Cascade это прямой ответ на идею «база в поясе беднее, сделай сам»: те же модули, другая отделка и правила.

#### 1.6. Грим HEX — станция в поясе у луны

Grim HEX «спрятана глубоко в поясе астероидов Yela». Бывший жилой узел шахтёров (Green Imperial Housing Exchange), брошен в 2938. Половина коридоров без давления и гравитации; ангар XL, площадка L, клиника [62][37][вики][студия]. В игре с 2.5 (2016) как точка возрождения преступников [62]. Подход к ней — ручной полёт между астероидами [ПВ-034]. Снимок: `belt_grimhex_debris_yela.jpg`.

---

### 2. Города: Area18, Lorville, New Babbage, Orison

| Город | Планета | Числа и устройство | Источник |
|---|---|---|---|
| Lorville | Hurston | Первая посадочная зона в постоянной вселенной (3.3.5, 2018–2019), обновлена в 3.19. Районы: деловой центр (башня Hurston Dynamics — самая высокая), Workers District, космопорт Teasa, 6 городских ворот, карьер. Метро — 5 линий. Терминал 5 Teasa — 8 ангаров. Жильё L19 — 60 хабов. Вокруг стена, которая «затмевает» корабли; бесполётная зона, посадка только в Teasa | [56][29][14][вики][студия] |
| Area18 | ArcCorp | Космопорт Riker Memorial (Y-образное здание, видно с орбиты), поезд и шаттлы CityFlight. Жильё Adira Falls — 60 хабов. Башня IO-North — 172 этажа. Под главными уровнями — коммунальные ярусы без естественного света | [24][25][14][вики][студия] |
| New Babbage | microTech | Космопорт в склоне горы за замёрзшим озером; купола «double bubble»; маглев Metroloop; квартиры The Nest в башне Aspire Grand (50 хабов). У планеты 6 биомов (горы, мёрзлые низины, леса, тундра, побережья) | [57][30][13][14][вики][студия] |
| Orison | Crusader (в облаках) | «Более сотни платформ», 4 района для игроков. Шаттлы Orison Skyway: главная линия (космопорт August Dunlow — Cloudview — Providence) и ещё 3. Верфь Providence строит крупные корабли. Жильё Greencircle — 51 хаб. Первый город на технологии объёмных облаков (3.14, 2021) | [10][11][43][42][28][14][вики][студия][обзор] |

**Путь «из хаба в ангар» в каждом городе один и тот же** (база знаний RSI «Now Leaving…») [25][28][29][30][студия]:
1. Проснуться в хабе; один лифт вниз.
2. Пешком до станции транспорта.
3. Поезд или шаттл до космопорта (первая остановка).
4. Таможня / пост безопасности.
5. Залы ожидания, терминал ASOP: вызвать корабль, запомнить номер ангара.
6. Лифт в ангар (любой лифт ведёт к любому ангару).

Сама база знаний признаёт: Stanton велик, и «легко заблудиться, просто проходя космопорт» [64][студия].

**Приёмы масштаба в городах [вывод по источникам и снимкам]:**
- **Огромная архитектура рядом с человеком:** стена Lorville, башня 172 этажа, каньоны Area18 (`city_area18_canyon_towers.jpg`).
- **Транспорт между частями города:** город воспринимается как несколько мест, а не одно.
- **Вид из окна поезда или шаттла:** `city_orison_shuttle_view.png`.
- **Космопорт отдельно от города:** до корабля нужно добраться.
- **Город виден с орбиты:** Y-образный космопорт Area18; Orison прямо в облаках гиганта.

---

### 3. Квантовый переход (QT): скорости, маркеры, обход тел

#### 3.1. Скорость и тайминги

| Параметр (Huracan S2, версия 4.10.3) | Значение | Источник |
|---|---|---|
| Максимальная скорость | 303.5 Mm/s (≈1.01c) | [53] |
| Раскрутка (spool) | 7.2 с | [53] |
| Калибровка | 5–10 с, допуск по углу 5–8°, задержка 1.5 с | [53] |
| Перезарядка | 16.2 с | [53] |
| Ускорение, ступень 1 / 2 | 7.9 / 11 Mm/s² | [53] |
| Режим «spline» (облёт по кривой у тел) | 400 км/с | [53] |
| Время и путь разгона до максимума | 33.8 с, 4.8 Gm | [54] |
| Самый быстрый двигатель (Allegro S4) | до 4.21c, разгон 170.5 с / 59.8 Gm | [9][54] |

- **История.** В 2016 Шон Трейси (технический директор CIG) называл 0.2c «реалистичной» скоростью: пересечь систему — ~45 минут [22][студия]. Сейчас прыжки внутри Stanton — секунды и минуты.
- **Шаги.** Карта → «Route to this Location» → режим NAV → режим QT → навести нос и калибровать → прыжок. Маршрут показывает расход топлива и число прыжков [40][студия].
- **Планы.** «Quantum 2.0» и квантовый «буст» объявлены, но не вышли [63][9].

**Расчёт для Cascade [вывод по модели 54].** Huracan до 84 Mm/s разгоняется с ускорением 7.9 Mm/s² (10.6 с, ~450 Mm). Короткий прыжок целиком проходит на первой ступени: время ≈ 2·√(расстояние / 7.9 Mm/s²). Поэтому:

| Прыжок | Расстояние | Полёт | С раскруткой и калибровкой |
|---|---|---|---|
| Hurston → Arial (луна) | ≈52 Mm | ≈5 с | ≈15–20 с |
| Crusader → Yela (луна) | ≈79 Mm | ≈6 с (ПВ-034: 6.4 с) | ≈18–25 с |
| «30 с полёта» | ≈1.8 Gm | 30 с | ≈45 с |
| Между планетами Stanton | 10–60 Gm | 1–4 мин | +15 с |

#### 3.2. Маркеры, точки Лагранжа, препятствия

- **Орбитальные маркеры (OM):** обычно 6 на планету или луну, в высокой орбите, далеко от атмосферы. OM-1 — над северным полюсом, OM-2 — над южным, OM-3…6 — равномерно по экватору. Они нужны, чтобы выйти на прямую видимость к закрытой цели или подлететь ближе к точке на поверхности без своего маркера [9][вики]. Высота в км — [не проверено].
- **Геодезические маркеры (GM):** ведут в верхнюю атмосферу над поселением или ориентиром; у посадочных зон свои маркеры [9].
- **Точки Лагранжа:** у планеты 5. L3, L4, L5 обычно видны из любой точки системы; в них часто стоят остановки R&R — «необходимы для квантовых перелётов» внутри системы [9][47].
- **Обход тел:** прыжок требует свободного пути. Маркеры на дальней стороне планеты пунктирные: выбор такого маркера означает путь сквозь планету [40]. «Сплайн»-прыжки огибают ближнее тело по кривой и не мешают калибровке [9]. Длинный маршрут разбивается на несколько прыжков [40].
- **Прилёт:** к точке на поверхности — около 30 км от неё [40]. Если по пути встречается препятствие — обрыв кванта (disconnect range 35 км у Huracan) [53].
- **Прыжок между системами** (Stanton — Pyro, 4.0): тоннель ~2 минуты, удар о стенки выбрасывает корабль далеко от цели [17][вики].

Снимки: `qt_calibrating_hurston_18mm.png` (Hurston с 18 Mm — заметный диск), `qt_route_panel_time_distance.png`, `qt_tunnel_from_cockpit.png`.

---

### 4. Планеты: генерация, облака, атмосфера, масштаб

- **Размеры:** см. таблицу ниже. Hurston: радиус 1 000 км, атмосфера 100 км, сутки 2 ч 29 мин [49]. microTech: 1 000 км, атмосфера 100 км [51]. Crusader: радиус 7 450 км, атмосфера 745 км, сутки 5 ч 6 мин [50]. Yela: радиус 313 км, атмосфера 31 км, водяной лёд в коре [32][36].
- **Сжатие против лора:** у Crusader в игре диаметр 14 900 км против 74 500 км по лору (1:5); у Hurston — 2 000 км против 11 853 (≈1:6) [50][49][вики][вывод]. Луны — в 50–117 тыс. км от своих планет [49][50][51].
- **Процедурная генерация:** биомы смешиваются по «карте распределения» с зоной перехода; сложнее всего смешивать растительность и объекты (горы и город) [22][студия]. Пещеры с 3.7 (2019) [18][обзор].
- **Planet Tech v5 / «Genesis» (5.0, 18.12.2026):**
  - биомы возникают из физических свойств (геология, влажность, эрозия, температура);
  - растения и камни расставлены по «естественному поведению»;
  - генерация перенесена на GPU ради плотности;
  - Starchitect раскладывает поселения по планете из модульных плиток;
  - DGS Planet Subdivision делит планету на территории, чтобы один сервер не держал всё тело.
  
  Первой стала Nyx I; затем по плану переделают Stanton и Pyro [12][63][вики][игроки].
- **Облака:** собственная «Cloud Tech» студии впервые в 3.14 (2021) — газовый гигант Crusader; дальше её распространят на другие планеты [43][42][студия][обзор]. Работа над объёмными облаками продолжалась в 2024: меньшее разрешение с апсемплингом, число шагов луча зависит от глубины сцены [66][студия]. Ролик 2023 показывал «объёмные облака масштаба газового гиганта» и пояса-кольца, генерируемые в реальном времени [39][обзор]. Снимки: `planet_crusader_clouds_descent.jpg`, `planet_orison_platform_from_clouds.jpg`.
- **Бесшовность:** переход космос → атмосфера → земля без загрузок [18][39]. Digital Foundry (2020): «бесшовный масштаб от газовых гигантов до детальных миров», 64-битные координаты дают пространство в 536 870 912 раз больше, чем 32-битное [23][38][обзор].

Снимки растительности: `planet_microtech_forest_ship.jpg`, `planet_meadow_sunset_vegetation.jpg`, `planet_forest_mountain_wreck_scale.jpg`.

---

### 5. Пояса, добыча, лёд, переработка

- **Пояс Yela** — единственный пояс у тела в Stanton: частицы и астероиды, сине-зелёный оттенок, лучше виден ночью [32][36][вики][студия].
- **Aaron Halo** — пояс системы между Crusader и ArcCorp, «один из самых ценных районов добычи». По лору квант сквозь него «почти невозможен» (нужны «ворота»), но ворот в игре нет [31][вики]. Указанное вики расстояние 1.56 AU сомнительно при планетах в пределах ~0.3 AU [ПВ-034].
- **Nyx (4.4):** 2 пояса. Glaciem Ring — плотный пояс между второй и третьей планетами, со старыми «станциями-дробилками»; крупнейший объект — Delamar с Levski [44][студия]. Снимки: `belt_nyx_*`.
- **Добыча:** рукой (мультитул), наземной машиной (ROC), кораблём (Prospector в одиночку, MOLE группой). Корабельный лазер достаёт до астероидов в космосе [33][26][студия]. Цикл: сканировать → держать энергию в «зелёной зоне» до раскола → собрать осколки [26].
- **Лёд:** Raw Ice — обычная руда, добыча только кораблём. Встречается в 78 местах трёх систем, в т.ч. в астероидных полях у точек Лагранжа и в поясах Nyx. Перерабатывается в водород и кислород (Pressurized Ice) [61][вики]. Отдельного «топлива из льда» как цикла игры не найдено [не проверено].
- **Переработка:** перерабатывающие палубы на 5 станциях L1 в Stanton и в Levski (с 3.12, 2020). Заказ-«work order» на терминале, 9 методов с разным балансом скорости, цены и выхода [27][33][вики][студия]. Руду можно продать и без переработки, но переработка выгоднее [33].

**[вывод]** Цепочка, которую хочет Лёша (лёд в поясе → станция пояса → главный хаб), в SC есть почти целиком. Добыча в поясе, переработка на станции L1, продажа на любом крупном узле. Отличие: в SC переработка стоит в точках Лагранжа у планет, а не «в поясе у луны».

---

### 6. Жильё, выход из игры и возрождение

- **Хаб — личная комната** меньше ангара. С 3.0 — точка возрождения и входа, с 3.2 — точка выхода, с 3.5 — личное хранилище. Хаб сохраняется между сессиями и серверами, но место в «массиве» хабов меняется при каждом входе; вид и мебель случайны [14][вики].
- **Сколько хабов:** см. п. 8 выше. Капсулы EZ Hab на станциях, квартиры в городах, капсулы HEX в Grim HEX и Levski [14].
- **Сменить дом:** легально посадить корабль в другой посадочной зоне (навсегда) или поспать в кровати корабля вне охраняемого пространства (временно) [14][вики].
- **Аренды и покупки квартиры в игре нет** [14]. Хаб выдаётся по месту жительства. Аренда — только кораблей и снаряжения (Traveler Rentals на грузовых палубах: Avenger Titan, Cutlass Black, Freelancer на 1/3/7/30 дней) [7][2].
- **Возрождение (regeneration):** в последней выбранной медкровати, если игрок в её радиусе (T3 — 50 км, T2 — 8 000 км, T1 — 750 млн км). Иначе — в «домашней локации». Снаряжение остаётся на теле [15][студия].
- **Медицинский маяк:** если игрок без сознания, он зовёт помощь (зажать M). Награда спасателю по умолчанию — 15 000 aUEC [15].
- **Логика гайдов:** вышел на станции — проснёшься в хабе этой станции [8][игроки].

Снимки: `hab_area18_adira_falls_room.jpg`, `hab_lorville_l19_commons.jpg`, `hab_newbabbage_nest_room.jpg`.

---

### 7. Как передают масштаб: SC и другие игры

- **SC:** бесшовный перелёт (космос → облака → город) без загрузок — главный приём [18][39][23]. Ритуал на концах рейса: лифт, поезд, космопорт, лифт, ангар. Это ~90% времени рейса [25][ПВ-034]. Мелкий корабль рядом с огромным телом: `station_seraphim_rings_over_crusader.jpg`, `planet_ship_over_moon.jpg`. Толпа живых игроков в хабе — масштаб «населённости»: `scale_player_crowd_hub.jpg` [41].
- **Elite Dangerous:** станция Coriolis — 2 км поперёк, 42 площадки (15 малых, 18 средних, 9 больших), оборот за 95 с. Orbis — тор радиусом 4 км [60][вики].
- **Starfield:** критика PC Gamer: обязательный быстрый перелёт делает мир «крошечным», космос становится «просто контейнером для миров» [59][обзор].
- **[вывод]** Масштаб ощущается не по километрам в цифрах, а по:
  1. непрерывности пути без загрузок;
  2. видимым большим телам вокруг;
  3. переходам между «районами» через транспорт;
  4. людям и машинам рядом для сравнения.

---

### 8. Что Cascade берёт и что не берёт [вывод]

| Тема | Берём | Не берём (для MVP) | Почему |
|---|---|---|---|
| Станция-хаб | Одна главная станция ≈1 км из трёх «палуб»: хаб-галерея (еда, 3–5 магазинов, бар, админ), грузовая палуба (работа руками, лифт, контейнеры), ангарное кольцо (4–6 ангаров + 2–4 площадки + 1 рукав под крупный корабль) | Десятки уникальных станций, наружные спорные зоны | Так устроены Everus и Seraphim; масштаб «города» дают окна на планету и переходы между палубами |
| Модульность | Один набор модулей (хаб, галерея, палуба, кольцо ангаров, капсулы, клиника) | Ручная уникальная станция | SC перешла с уникальной Olisar на модули R&R; база в поясе — та же сборка беднее |
| Высота станции | «Несколько сотен км» над планетой, в геостационаре над городом | Точная копия высоты SC (не опубликована) | При QT ≈1c разница 300 и 1 000 км — доли секунды; важна видимость планеты в окне |
| Город на планете | Один город: космопорт отдельно + поезд или шаттл до центра + 1–2 огромных ориентира (башня, стена) + 20–60 ангаров «за кадром» | Несколько городов, 5 линий метро | Путь «хаб → транспорт → порт → лифт → ангар» одинаков во всех городах SC |
| Квант | Скорость ≈1c, раскрутка ~7 с, калибровка 5–10 с, прыжок до луны ≈15–20 с всего, самый длинный ≤30 с полёта | 0.2c и 45-минутные прыжки, межсистемные тоннели | Совпадает с желанием «до 30 с» и числами SC |
| Маркеры | 6 OM у планеты и у луны (2 полюса + 4 по экватору), прилёт ~30 км от цели, пунктир для маркеров за телом | Геодезические маркеры к каждой точке | Маркеры — простой способ обходить тела без сложной навигации |
| Обход тел | Автоматическое разбиение маршрута на 2–3 прыжка через OM | Сплайн-прыжки по кривой | Сплайн сложнее; разбиение через OM даёт тот же эффект |
| Планета | Радиус ≈1 000 км (как Hurston/microTech), атмосфера ≈100 км, 2–3 биома (трава, лес, скалы), облака слоем | Planet Tech v5, пещеры, процедурные поселения | Хватает, чтобы показать масштаб и бесшовную посадку |
| Луна и пояс | Луна радиусом ≈300 км в 50–80 тыс. км от планеты, пояс вокруг луны (как Yela), станция в поясе (как Grim HEX) | Пояс системы (Aaron Halo) | Пара «луна + пояс + станция» уже проверена в SC |
| Лёд | Добыча льда кораблём в поясе → переработка на станции пояса (1–2 метода) → продажа в главном хабе | 9 методов переработки, рынок цен | Цепочка SC укорочена до одного цикла |
| Жильё | Капсула-хаб на станции и квартира в городе; «дом» = последнее место выхода; возрождение в клинике в радиусе | Аренда за деньги (в SC её нет), мебель | В SC хаб выдаётся бесплатно по месту жительства |
| Небо | Звёздный фон + видимые диски планеты, луны и «соседей» | Настоящая система с 4 планетами | Тела из окна — главный источник ощущения масштаба |

---

### 9. Технические риски

1. **Точность float32 на планетном масштабе.** У 32-битного числа ~7 значащих цифр (23 бита мантиссы), у 64-битного ~15 (52 бита) [65]. Шаг между соседними значениями float32 [вывод по формату]:

   | Расстояние от начала координат | Шаг float32 |
   |---|---|
   | 10 км | ≈1 мм |
   | 1 000 км | ≈6 см |
   | 100 000 км | ≈8 м |

   Значит, на станции в 300 км от центра координат float32 даёт сантиметровое дрожание; у луны в 80 тыс. км — метровое.
   - CIG перешла на 64-битное позиционирование: изменили физику и позиционирование, а не весь движок, и рендер стал «относительно камеры» [22][21][студия + форум].
   - В Godot двойная точность — сборка из исходников, «экспериментально»; шейдеры двойную точность не поддерживают [65b][игроки].
   - **Решение [вывод]:** держать игрока у начала координат (плавающее начало или координаты относительно камеры) и хранить положение тел в float64 или в «сетках» (ячейка + смещение).
2. **Стриминг.** SC пришла к потоковой загрузке объектов в контейнерах (клиентский стриминг 2018, серверный 2019) и сохранению состояния в графовой базе [58][18]. **[вывод]** Cascade нужен хотя бы уровень детализации для планеты и луны и выгрузка интерьеров станции, когда игрок снаружи.
3. **Много хабов из одного набора.** Риск однообразия: PC Gamer критикует Starfield за одинаковые фермы и базы на разных мирах [59]. **[вывод]** Набор модулей + разная отделка, хозяева и правила (как Pyro) + один уникальный ориентир на каждую станцию.
4. **Места встречи игроков.** Сервер SC держал 50, затем ~100 игроков. Цель студии — 100 игроков, видящих друг друга при нормальной частоте кадров; ограничение — клиент (физика, рендер) [41][58]. Шарды — отдельные копии вселенной [58]. **[вывод]** Для MVP — малые инстансы на 8–16 игроков, общие точки встречи — галерея главной станции и космопорт города.
5. **Квант и препятствия.** Проверка свободного пути и разбиение маршрута через OM — отдельная задача навигации. **[вывод]** В MVP заранее посчитать граф «OM ↔ станция ↔ луна» вместо поиска пути на лету.
6. **Облака и атмосфера.** Объёмные облака у CIG — многолетняя собственная технология [43][66]. **[вывод]** В MVP — слой облаков и рассеяние в атмосфере попроще; объёмные облака не брать.
7. **Масштаб планет.** Даже SC уменьшила планеты в 5–6 раз [49][50]. **[вывод]** Планета Cascade радиусом ~1 000 км — уже «как в SC». Больше — дороже в генерации и в точности без явной выгоды.

---

### 10. Источники

Только страницы, открытые в этой работе (кроме № 70, см. пометку). [ПВ-034] — внутренний разбор от 17.12.

1. Port Olisar — https://starcitizen.tools/Port_Olisar — [вики]
2. Seraphim Station — https://starcitizen.tools/Seraphim_Station — [вики]
3. Port Tressler — https://starcitizen.tools/Port_Tressler — [вики]
4. Comm-Link 19314 «Star Citizen Alpha 3.20: Fully Loaded» (зеркало) — https://api.star-citizen.wiki/comm-links/19314 ; оригинал https://robertsspaceindustries.com/en/comm-link/transmission/19314-Star-Citizen-Alpha-320-Fully-Loaded — [студия]
5. A Walk Around Seraphim Station (пост сообщества RSI) — https://robertsspaceindustries.com/community-hub/post/a-walk-around-seraphim-station-TQM5vMP5GS27w — [игроки, на сайте студии]
6. Neowin: Star Citizen Alpha 3.20 is out… — https://www.neowin.net/news/star-citizen-alpha-320-is-out-with-overhauled-pvp-action-a-new-space-station-hdr-and-more/ — [обзор]
7. Everus Harbor — https://starcitizen.fandom.com/wiki/Everus_Harbor — [вики]
8. SCANZ: Space Stations, Clinics and Respawn — https://scanz.space/new-player-guide/space-stations-clinics-and-respawn — [игроки]
9. Quantum drive — https://starcitizen.tools/Quantum_drive — [вики]
10. Orison — https://starcitizen.tools/Orison — [вики]
11. Comm-Link 18231 «Discover More of Orison» (зеркало) — https://api.star-citizen.wiki/comm-links/18231 — [студия]
12. Update: Star Citizen Alpha 5.0.0 — https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0 — [вики]
13. Comm-Link 17375 «Traveler's Guide to the Galaxy: microTech» (зеркало) — https://api.star-citizen.wiki/comm-links/17375 — [студия]
14. Player hab — https://starcitizen.tools/Player_hab — [вики]
15. RSI KB: Healing and Medical Treatment — https://support.robertsspaceindustries.com/hc/en-us/articles/4409996816535 — [студия]
16. Comm-Link 19985 «Alpha 3.24: Cargo Empires» (зеркало) — https://api.star-citizen.wiki/comm-links/19985 — [студия]
17. Update: Star Citizen Alpha 4.0.0 — https://starcitizen.tools/Update:Star_Citizen_Alpha_4.0.0 — [вики]
18. Wikipedia: Star Citizen — https://en.wikipedia.org/wiki/Star_Citizen — [обзор/энциклопедия]
19. Comm-Link 20341 «Alpha 4.0: Destination Pyro» (зеркало) — https://api.star-citizen.wiki/comm-links/20341 — [студия]
20. Checkmate Station — https://starcitizen.tools/Checkmate_Station — [вики]
21. MMORPG.com: How double Precision is working in Star Citizen (2016, с цитатой Робертса из GamersNexus) — https://forums.mmorpg.com/discussion/449498/how-double-precision-is-working-in-star-citizen — [игроки]
22. GamersNexus: Sean Tracy on 64-bit Engine Tech & Procedural Edge Blending (30.09.2016) — https://gamersnexus.net/gg/2622-star-citizen-sean-tracy-64bit-engine-tech-edge-blending — [обзор, слова студии]
23. Репост Digital Foundry «Star Citizen tech in-depth: seamless scaling from gas giants…» (09.02.2020) — https://hotgameznews.blogspot.com/2020/02/star-citizen-tech-in-depth-seamless.html — [обзор, репост]
24. Area 18 — https://starcitizen.tools/Area_18 — [вики]
25. RSI KB: Now Leaving: Area18 — https://support.robertsspaceindustries.com/hc/en-us/articles/360047674554 — [студия]
26. RSI KB: Mining Basics — https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573 — [студия]
27. Refinery deck — https://starcitizen.tools/Refinery_deck — [вики]
28. RSI KB: Now Leaving: Orison — https://support.robertsspaceindustries.com/hc/en-us/articles/32579562665239-Now-Leaving-Orison — [студия]
29. RSI KB: Now Leaving: Lorville — https://support.robertsspaceindustries.com/hc/en-us/articles/360048403313-Now-Leaving-Lorville — [студия]
30. RSI KB: Now Leaving: New Babbage — https://support.robertsspaceindustries.com/hc/en-us/articles/360048403193-Now-Leaving-New-Babbage — [студия]
31. Aaron Halo — https://starcitizen.tools/Aaron_Halo — [вики]
32. Yela — https://starcitizen.tools/Yela — [вики]
33. Comm-Link 20050 «Industrial Gameplay Guide» (зеркало) — https://api.star-citizen.wiki/comm-links/20050 — [студия]
34. Space station — https://starcitizen.tools/Space_stations — [вики]
35. Cargo Deck — https://starcitizen.tools/Cargo_Deck — [вики]
36. Comm-Link 16337 «The Observist: Crusader's Moons» (зеркало) — https://api.star-citizen.wiki/comm-links/16337 — [студия]
37. Comm-Link 16620 «Observist Dark: Grim HEX» (зеркало) — https://api.star-citizen.wiki/comm-links/16620 — [студия]
38. 80.lv: Star Citizen: A Look at Next-Gen Tech (25.02.2020) — https://80.lv/articles/star-citizen-a-look-at-next-gen-tech — [обзор]
39. PC Gamer, Rick Lane: «After Starfield… Star Citizen's spectacular latest trailer…» (27.11.2023) — https://www.pcgamer.com/after-starfield-i-thought-i-was-done-with-large-scale-space-travel-but-star-citizens-spectacular-latest-trailer-has-pulled-me-right-back-in — [обзор]
40. RSI KB: How to Quantum Travel — https://support.robertsspaceindustries.com/hc/en-us/articles/360019449994-How-to-Quantum-Travel — [студия]
41. Comm-Link 18734 «Alpha 3.17.2» (зеркало) — https://api.star-citizen.wiki/comm-links/18734 — [студия]
42. Wccftech: Star Citizen Alpha 3.14 Adds Orison Cloud City and Related Volumetric Tech (10.08.2021) — https://wccftech.com/star-citizen-alpha-3-14-adds-orison-cloud-city-and-related-volumetric-tech/ — [обзор]
43. Comm-Link 18177 «Alpha 3.14 — Welcome to Orison» (зеркало) — https://api.star-citizen.wiki/comm-links/18177 — [студия]
44. Comm-Link 20856 «Traveler's Guide to the Galaxy: Nyx» (зеркало) — https://api.star-citizen.wiki/comm-links/20856 — [студия]
45. Comm-Link 15271 «BTS: Modular Space Stations» (зеркало, только анонс) — https://api.star-citizen.wiki/comm-links/15271 — [студия]
46. Comm-Link 19078 «Letter from the Chairman» (30.12.2022, зеркало) — https://api.star-citizen.wiki/comm-links/19078 — [студия]
47. Rest Stop — https://starcitizen.tools/Rest_Stop — [вики]
48. GamersNexus: PAX: Star Citizen's Procedural Generation Explored (30.08.2014) — https://gamersnexus.net/news/1602-pax-star-citizen-procedural-generation-interview — [обзор, слова студии]
49. Hurston — https://starcitizen.tools/Hurston — [вики]
50. Crusader — https://starcitizen.tools/Crusader — [вики]
51. microTech (planet) — https://starcitizen.tools/MicroTech_(planet) — [вики]
52. SCANZ: Port Tressler — https://scanz.space/verse/locations/port-tressler — [игроки]
53. Huracan, данные предмета (4.10.3) — https://api.star-citizen.wiki/items/huracan — [вики, данные из файлов игры]
54. Guide: Quantum travel mechanics (модель разгона, 4.10.0) — https://starcitizen.tools/Guide:Quantum_travel_mechanics — [вики, эмпирическая модель]
55. Ruin Station — https://starcitizen.tools/Ruin_Station — [вики]
56. Lorville — https://starcitizen.tools/Lorville — [вики]
57. New Babbage — https://starcitizen.tools/New_Babbage — [вики]
58. Comm-Link 18397 «Server Meshing and Persistent Streaming Q&A» (зеркало) — https://api.star-citizen.wiki/comm-links/18397 — [студия]
59. PC Gamer, Fraser Brown: «Starfield's over-reliance on fast travel makes it feel tiny…» (05.09.2023) — https://www.pcgamer.com/starfields-over-reliance-on-fast-travel-makes-it-feel-tiny-but-its-just-part-of-a-larger-problem — [обзор]
60. Elite Dangerous Wiki: Station — https://elite-dangerous.fandom.com/wiki/Station — [вики]
61. Raw Ice, данные товара (4.10.3) — https://api.star-citizen.wiki/commodities/raw-ice — [вики, данные из файлов игры]
62. Grim HEX — https://starcitizen.tools/Grim_HEX — [вики]
63. The Impound: CitizenCon Direct 2955 (2025) Complete Guide — https://theimpound.com/blogs/star-citizen-news/citizencon-direct-2955-complete-guide — [игроки]
64. Comm-Link 18381 «New Player Guide» (зеркало) — https://api.star-citizen.wiki/comm-links/18381 — [студия]
65. HyperTesto: From 0 to 30K — Numbers (06.11.2025) — https://www.hypertesto.me/en/blog/2025/11/from-0-to-30k-ep2 — [игроки/блог]
65b. Terrain3D docs: Double precision (Godot) — https://github.com/TokisanGames/Terrain3D/blob/0.9/doc/docs/double_precision.md — [игроки/документация плагина]
66. Comm-Link 19999 «Star Citizen Monthly Report: May 2024» (зеркало) — https://api.star-citizen.wiki/rsi/comm-links/19999 — [студия]
67. Comm-Link 19363 «Inside Star Citizen» (Port Olisar «снят с дежурства» в 3.20, зеркало) — https://api.star-citizen.wiki/comm-links/19363 — [студия]
68. Category: Orbital stations — https://starcitizen.tools/Category:Orbital_stations — [вики]
69. File: BTS — Modular Space Stations — 01 (источник и дата статьи 2016) — https://starcitizen.tools/File:BTS_-_Modular_Space_Stations_-_01.jpg — [вики]
70. RSI KB: How to Land Your Ship (картинка станции у газового гиганта; страница прочитана 17.12 для ПВ-034, вложение скачано заново 20.12) — https://support.robertsspaceindustries.com/hc/en-us/articles/360020925254 — [студия]

## Часть Б. Аванпосты, перехват, миссии, переработка, ремонт

Ссылки вида [12] в этой части ведут в список источников части Б.

### Коротко: 12 пунктов с числами

1. **Перехват в SC — это «пузырь» вокруг корабля-перехватчика, а не таймер.** Mantis (RSI, 1 пилот, 30 м) ставит «ловушку» (Quantum Snare) радиусом **20 км**: всех, кто летит в кванте сквозь пузырь, выдёргивает в обычный полёт [5][студия]. Ещё есть «глушилка» (Quantum Dampener): мгновенно включается, не даёт стартовать квант рядом; радиус по разным источникам от **2 до 12 км** [3][1][2][не проверено].
2. **Ловушка стоит дорого:** зарядка **30 с** (по другим данным ~90 с), перезарядка **~2 мин**, сильный нагрев и заметность; оружия у Mantis мало — один он крупную цель не удержит, нужна команда [8][7][1][3].
3. **Риск в SC — это выбор линии полёта.** Пират-игрок ставит пузырь на прямой между точкой вылета и местом назначения (пример гайда: ~420 км от станции CRU-L1 на линии от Crusader); у самой станции ловушка не работает (~30 км «зелёной зоны») [8][игроки]. Кто летит не по прямой, а через промежуточную точку, обходит засаду [вывод].
4. **NPC-засады в кванте есть с 3.0.0ao (декабрь 2017):** «зоны вероятности» на маршрутах выдёргивают корабль к пиратам Nine Tails, сигналу бедствия или проверке полиции; засаду NPC обставляют полем астероидов [11][12][7]. В 4.2.1 (2025) перехват переписан под серверный меш [13][студия].
5. **Перехват — преступление:** штраф **7 500 aUEC** [1][вики]; с 3.7.1 ловушка считается «враждебным действием» против цели [6][студия]. Но наказание работает только там, где есть связь (ком-массив).
6. **Ком-массив ≈ один на планету или луну** (в вики перечислено 16 на 4 планеты Stanton) [14]. Отключил его (крипто-ключ) — в его зоне преступления **не регистрируются**; владелец Aciedo потом нанимает игроков на ремонт [14][15]. Это почти дословно идея Cascade про «взломанные спутники наблюдения» [вывод].
7. **Аванпост SC — набор из 3–4 одинаковых модулей.** Пример Hickes Research Outpost (Rayari, луна Cellin): гидропоника (3 комнаты), «служба посадки» с терминалом вызова корабля (ASOP), склад с автоматом Covalex и торговым киоском, жилой модуль; **3 грузовых лифта**, площадки M и L, вызов наземной техники (Platinum Bay), ремонт/заправка по запросу [20][вики].
8. **Плотность точек на теле:** на луне Daymar (радиус 295 км) — около 40 отмеченных мест: 3 подземных бункера, 10 постов охраны, 3 передовые базы, 4 убежища, 1 ферма, 1 нарколаборатория, 2 шахтёрские точки, 7 заброшенных [22][вики]. Студия в 3.0: «более 3 млн км² поверхности», у каждого аванпоста свой генератор и запас кислорода [17][студия].
9. **Перевозки 3.24 (2024) завязаны на аванпосты:** маршруты «от городов к распределительным центрам через станции и аванпосты»; 3 схемы (А→Б, много→одна, одна→много) × 3 размера; крупные — только после репутации [26][27]. Пример контракта Covalex: 11 SCU вольфрама со станции на наземный центр, **3 750 aUEC**, нужен корабль на 6 SCU (картинка `mission_covalex_hauling_contract_ui.jpg`).
10. **Пеший бой на захваченной точке — стандартная миссия.** Пример «Remove Illegal Occupants»: бункер, сверху турели, внутри **7 врагов**, награда **15 000 aUEC + 500 репутации**, допуск с ранга «Security Contractor» [30][вики]; после сдачи — **15 мин** на выход, иначе нарушение [32][студия через гайд]. Награда в группе делится поровну [28][студия].
11. **Переработка — палуба на станции, заказ идёт в реальном времени даже без игрока.** 9 методов (скорость/цена/выход), с 3.12 (декабрь 2020), бонусы станций до **+13%** к отдельным рудам [46][47][49][51].
12. **Работа на других в SC только начинается:** с 4.8 (2026) большие корабли с сервисным отсеком чинят, заправляют и пополняют чужие корабли; пока бесплатно, цены и права доступа — в планах [54][студия]. Миссии можно делить с группой поровну; заявки других игроков приходят как «маяки» (service beacons) [28].

---

### 1. Наземные аванпосты

#### 1.1. Что такое аванпост и какие бывают

- Определение вики: «небольшие сооружения на поверхности планет и лун, вдали от городов и посадочных зон» [19][вики].
- Виды: добыча и переработка, фермы, исследовательские, дата-центры, распределительные центры, посты охраны, аварийные убежища, нарколаборатории, тайники, передовые базы (FOB) [19][вики].
- Владельцы задают тип: Rayari (исследования и гидропоника), Shubin (шахты и обогатительные фабрики), ArcCorp (горные участки), HDMS (у Hurston) и т.д. [20][21][22][вики].
- Студия в 3.0 (2017): «поверхности усеяны аванпостами разных организаций и назначений… у каждого свой генератор и подача кислорода», поверхность >3 млн км² [17][студия].

#### 1.2. Общий набор модулей (тот самый «один комплект»)

**Пример Hickes Research Outpost (Rayari, Cellin)** [20][вики]:

| Модуль | Комнат | Что внутри |
|---|---|---|
| Rayari Hydroponics | 3 | «Профильный» модуль (у фермы — грядки, у шахты — обогащение) |
| Landing Services | 1 | Терминал ASOP (вызов своего корабля), добыча |
| Storage | 1 | Автомат доставки Covalex, торговый киоск |
| Habitation | 1 | Койки, добыча |

Плюс снаружи: площадки M и L, гараж и вызов наземной техники (Platinum Bay), ремонт/дозаправка/пополнение по запросу, **3 грузовых лифта**, покрытие ком-массива и зона перемирия (armistice) [20]. У Rayari Deltana (microTech) — тот же набор, но без ангаров [21][вики].

**Как студия задумывала модули для игроков (2017):** в Q&A о земельных лицензиях перечислены модули постройки: жилой (возрождение там), оружейная, переработка, гидропоника, доп. склад, медблок; участок 4×4 км (Lot) или 8×8 км (Estate) [23][студия]. То есть «жилой + склад + профильный» — родная схема SC с самого начала.

**Новый набор «Colonialism» (2021, в работе):** центральный хаб + внутренние и внешние модули, «минимум, чтобы группа людей жила неограниченно долго»; команда модульных локаций дорабатывала модули «под бой» [24][студия][25][игроки]. Статус выхода в игру — [не проверено].

Картинки: `outpost_hurston_outpost_ship_flyover.jpg`, `outpost_meadow_sunset_horizon.jpg`, `outpost_snow_ruins_fps_patrol.jpg`, `outpost_hurston_distribution_center_pads.jpg`.

#### 1.3. Сколько точек на одном теле

Daymar (луна Crusader, радиус 295 км) [22][вики]:

| Тип | Сколько |
|---|---|
| Посты охраны | 10 (7 выведены из строя) |
| Заброшенные/развалины | 7 |
| Убежища | 4 |
| Подземные бункеры (UGF) | 3 |
| Передовые базы | 3 |
| Аванпосты (переработка отходов, руда) | 3 |
| Шахтёрские | 2 (в т.ч. Shubin SCD-1) |
| Ферма | 1 |
| Нарколаборатория | 1 |
| Свалка | 1 |

Итого около 40 мест на луне площадью ~1.1 млн км² — одна точка на ~27 тыс. км² [вывод]. Исследовательских на Daymar нет — они на других лунах (Hickes на Cellin) [20][22].

#### 1.4. Груз и вызов техники на аванпостах

- **Грузовые лифты (с 3.24, 2024):** груз физически поднимается из склада, его грузят руками или лучом-манипулятором; терминал Freight Manager показывает «лифт» и «склад» [26][студия]. Картинки: `outpost_freight_manager_terminal.jpg`, `outpost_freight_elevator_door.jpg`, `outpost_ship_ramp_at_freight_elevator.jpg`.
- **Перевозочные миссии:** «открыты всем пилотам; маршруты от посадочных зон к распределительным центрам через удалённые станции и аванпосты» [26][студия]. По GameRant: 3 схемы (A→B, много→одна, одна→много), 3 размера (Small, Supply, Bulk), старшие — по репутации; «банды могут попытаться отбить груз» [27][обзор].
- Примеры контрактов Covalex (снимки студии): 11 SCU вольфрама Everus Harbor → HDPC-Farnesway, 3 750 aUEC, «нужен корабль на 6 SCU»; 6 SCU кварца Port Tressler → Greycat Stanton IV Production Complex-A [26][28][студия].
- Лор Covalex: независимые владельцы кораблей летают под её флагом — «владелец своего корабля заинтересован в результате» [57][студия].
- **Торговля:** товары покупают «на шахтёрских аванпостах, гидропонных фермах и станциях»; торговать можно только при легальной посадке [29][студия].
- **Вызов техники:** на аванпостах — терминал ASOP и вызов наземной техники (Platinum Bay) [20][вики].

---

### 2. Квантовый перехват

#### 2.1. Устройства и числа

| Корабль | Что умеет | Радиус | Источник |
|---|---|---|---|
| RSI Mantis (3.7, октябрь 2019; 30×17×8 м, 1 пилот) | Ловушка + глушилка (QED) | Ловушка **20 км** | [5][студия], [2][вики] |
| Mantis — глушилка | Мгновенно, запрещает старт кванта | ~2 км (разработчик, 2019), ~2 000 м, 4 км, 5 км, 12 км | [3][7][8][2][1] — **[не проверено]**, источники расходятся |
| Scorpius Antares | Глушилка + ЭМИ, нужен второй член экипажа | 5 км [вики] | [1][10] |
| Cutlass Blue | Только глушилка, капсулы для пленных | 4 км [вики] | [1][9] |
| Guardian QI, Sabre Raven EX | Только глушилка | 4.5 и 4.75 км [вики] | [1][9] |

- **Тайминги ловушки:** зарядка 30 с, задержка ~3 с, перезарядка 2 мин (гайд 2021) [8]; 30 с [7]; ~90 с (текущая вики) [1]; студия в 2019: перезарядка «не меньше нескольких минут» [4] — **[не проверено]**, менялось от патча к патчу.
- **Цена устройства:** «много энергии и много тепла» — нельзя держать полные щиты, двигатели и оружие разом; Mantis — «как разбойник на большой дороге», но вооружён слабо, «пилот-одиночка, выдернувший большой корабль, в беде» [3][4][студия].
- Пленник может уйти обычным ходом (Nav Mode) — ловушка не держит намертво [1][9].
- В планах студии (2019): ловить капитальные корабли несколькими перехватчиками и предупреждения о «людных» зонах в интерфейсе [3].

#### 2.2. Как пираты используют это на маршрутах [игроки]

Гайд 2021 [8]:
- Рисуют треугольник от пункта назначения к дальним точкам системы: корабли, летящие туда, пройдут внутри. Пузырь 20 км ставят на линию «откуда → куда». Пример: путь Crusader → CRU-L1 — встать ~**420 км** от станции.
- Квантовый «туннель» открывается ~3 км от корабля, поэтому перехватчик держится в паре км от линии.
- У станций ловушка не работает (~30 км «зелёной зоны»). Подвижные цели (луны, станции на орбите) сдвигают линии — позицию надо обновлять.
- Напарник в 15–20 км впереди помогает ловить малозаметных; метки пойманных видны всей группе. Есть сторонний планировщик засад snareplan [7].

Совет защиты (выведено из механики) [вывод]: лететь не по прямой, а через промежуточную точку; не ходить по «популярным» парам станций.

#### 2.3. NPC-засады и «зоны вероятности»

- Студия: «мы ввели ИИ-перехват в 3.0.0ao» (декабрь 2017) [11][студия].
- Организационный гайд: на маршрутах заданы «зоны вероятности»; события, выдёргивающие из кванта: астероид-бродяга, сигнал бедствия, проверка Advocacy, «охрана против Nine Tails», «пиратская акция Nine Tails». Вероятности сейчас задаёт CIG, в будущем — от охраны района и ценности груза [12][игроки].
- Засада NPC в вики: вокруг выдернутого появляется скопление астероидов как «декорация» [7][вики]. В 3.7.1 «астероидные перехваты удалены, частота перехватов подправлена» [6][студия].
- 4.2.1 (2025): перехват переписан под серверный меш [13][студия].

#### 2.4. CrimeStat за перехват

- Студия 2019: «где включены законы юрисдикции, ценой будет рост CrimeStat и прямой ответ полиции»; «в некоторых юрисдикциях QED запрещён»; гражданские могут владеть QED для самозащиты (пример — защита хутора от пиратов) [4][студия].
- 3.7.1: ловушка и глушилка — «враждебное действие» против цели [6][студия].
- Штраф 7 500 aUEC; вне зоны ком-массива риск ниже, но не ноль; перехват членов своей группы не штрафуется [1][вики].

Картинок Mantis/QED достать не удалось (все копии на закрытых хостах; оригинал `RSI_Mantis_Interdiction_092019.jpg` лежит на robertsspaceindustries.com/media [59]).

---

### 3. PvE на захваченных и атакованных точках

#### 3.1. Бункеры (UGF) и «зачистка»

- Пример «Remove Illegal Occupants» (MT Protection Services, microTech): подземный объект с турелями AAT-34 сверху, **7 врагов** в броне с автоматами, гражданских не трогать, «транспорт свой»; **15 000 aUEC + 500 репутации**, с ранга «Security Contractor» [30][вики].
- Типы контрактов (гайд по данным 4.10): Help Protect Site (Jr. Contractor) → Sweep and Clear Location (Contractor) → Carefully Clear Site (Sr. Contractor) у Foxwell; «Defend Site» у Hurston; «Evict Illegal Occupants» на заброшенных аванпостах [32][игроки].
- Ловушки дизайна: бывают «незаконные» версии — заказ атаковать законную охрану; удар по союзной охране срывает миссию; турели стреляют по прилетевшим — садиться вне радиуса [31][32][игроки].
- После сдачи всех миссий бункера — **15 минут** на выход (слова CIG в гайде) [32].
- Цикл: принять → долететь → сесть рядом → войти → зачистить → собрать добычу → уйти [31][игроки].

Картинки: `mission_fps_combat_banner.png`, `mission_fps_facility_corridor.jpg`, `mission_outlaw_hideout_interior.jpg`.

#### 3.2. Большие события

| Событие | Когда | Суть | Числа | Источник |
|---|---|---|---|---|
| Siege of Orison | 3.17.2, старт 30.07.2022 | Nine Tails захватили 4 платформы у облачного города, сделали «бесполётную зону» для всех, кроме себя; ополчение CDF идёт пешком | 4 лейтенанта → командир Mendo Ren; маршрут Solanki → Brushwood → Hartmoore → Admin Center → грузовая баржа; лимит сервера поднят с 50 до 100 игроков | [33][34][студия], [35][обзор] |
| XenoThreat | 3.12 (2020), повтор 3.23 | 3 фазы: объявление → снабжение эсминца у станции INS Jericho → бой с Idris | Обломки с грузом в ~600 км от станции; 4 вида груза с капризами (портится со временем, взрывается от урона, «боится» кванта, прочный); общий прогресс сервера на экране | [36][51][студия] |
| Blockade Runner | 3.24 (2024) | Возить припасы и сопровождать грузы при атаке на станцию | — | [26][студия] |
| Fractured Frontiers | 4.3.2 | Выбор стороны: Citizens for Prosperity или Headhunters; 3 фазы Recon → Siege → Take Down | Награды — одежда и раскраски фракции | [38][студия] |
| Nine Tails Lockdown | 3.21? | Блокада станций Nine Tails | — | [не проверено], страница не открылась |

- Глобальные события: прогресс общий для всех принявших на сервере; фазы разделены часами или днями; текущую фазу можно повторять [28][студия].

Картинки: `mission_siege_orison_cdf_squad.jpg`, `mission_siege_orison_platform_fight.jpg`, `mission_station_security_alert_attack.jpg`, `mission_xenothreat_station_battle.jpg`.

#### 3.3. Выдача миссий и репутация

- Менеджер контрактов в mobiGlas (F1); переключатель VERIFIED / UNVERIFIED: «неподтверждённые» — от сомнительных заказчиков, «читайте внимательно» [28][студия]. Картинка `mission_unverified_contracts_ui.png`.
- Типы: доставка/перевозка, обслуживание, наёмник, сбор, «маяк» (запрос другого игрока), расследование, охота за головами [28][студия].
- Ранги (пример Adagio): Applicant → Jr. Contractor → Contractor → Sr. Contractor → Veteran → Head → Elite [40][игроки]. Шкала отношений: Neutral → Friendly → Ally и Suspicious → Hostile → Enemy [42][игроки].
- Законные/незаконные заказчики: Headhunters, Dead Saints — незаконные; Covalex, Red Wind, Citizens for Prosperity — законные. Больше всего контрактов у Covalex (469), Headhunters (337), Red Wind (235) [41][игроки].
- Pyro 4.0: станции и аванпосты делят XenoThreat, Rough & Ready, Citizens for Prosperity; игроки жалуются, что враждебность «скачет» [43][игроки на сайте студии]. Первая фракционная миссия «Fight for Pyro» закрепляет сторону [42][игроки].

#### 3.4. Как SC объясняет беззаконную фракцию

- **Grim HEX:** жилой астероид-комплекс в поясе Yela, закрыт в 2938, занят преступниками; штаб Nine Tails; жители отрицают, что это пиратская база [44][вики]. Ремонт, заправка, медицина, торговля — полный набор услуг для «вне закона» [44]; турели не стреляют по кораблям с CrimeStat, там можно платить штрафы [15][игроки].
- **Pyro:** компания Pyrotechnic Amalgamated построила станцию и бросила систему; «пустоту, оставленную цивилизованными застройщиками», заполнили пираты; «кто больше вооружён, тот и прав»; банды держат порядок на своих станциях, окраины — «огонь без ограничений» [45][37][студия].
- **Nine Tails** — «тяжело вооружённая банда», впервые описана в 2938 [33][студия].
- **Мониторинг:** законы действуют только в «наблюдаемом пространстве» у планет и станций; вдали — нет [16][студия]. Отключённый ком-массив делает зону ненаблюдаемой [14][15].

---

### 4. Ком-массивы и наблюдение

- Принадлежат Aciedo, дают связь и сеть экстренных вызовов (ECN) «сектору»; «обычно у каждой планеты или луны свой» [14][вики].
- В вики 16 массивов: ArcCorp 3, Crusader 4, Hurston 5, microTech 4 [14].
- Взлом крипто-ключом → отключение → «в этой зоне CrimeStat не регистрируется»; Aciedo нанимает «местных техников» на ремонт (миссии через mobiGlas) [14][вики].
- Гайд игроков: ключ Tigerclaw вставляют в главный терминал массива; нападение на массив — CrimeStat 4–5; отключение массива рвёт слежку охотников за головами [15][игроки].
- В 3.0 массивы охраняли автотурели, как Port Olisar и пост Kareah [17][студия].
- Уровни CrimeStat 1–5: 1–2 — штраф (терминал в административном помещении), 3+ — тюрьма Klescher или взлом терминала охраны [15][16]. Картинки: `admin_legal_fine_terminal.png`, `admin_jurisdiction_law_journal.png` (в UEE, например, штраф 40 000 UEC за тяжкий вред).

Картинку самого ком-массива достать не удалось.

---

### 5. Переработка и ремонт; работа на других

#### 5.1. Переработка

- Палуба переработки (Refinery Deck) с 3.12.0 (17.12.2020) — «в глубине некоторых станций R&R», «место, где бывают шахтёры и торговцы» [51][46][студия].
- Внутри: центр обработки с терминалами заказов, магазин горного снаряжения, аренда техники; заказ показывает выход, цену и время до подтверждения [47][вики].
- **9 методов** — компромисс скорость/цена/выход (пример: Cormack — быстро, средне, малый выход; Pyrometric Chromalysis — медленно, дорого, большой выход); подсказки в игре врут [46][вики]. Несколько заказов можно запускать параллельно [50][студия].
- Заказ идёт в реальном времени, даже когда игрок не в игре [46]. 4.2.0 (2025): быстрее и можно перерабатывать мешки из инвентаря; 4.3.2: перерабатывается строительный материал от сальважа [46].
- Где: в вики 5–6 станций Stanton у точек L1/L2 и Levski в Nyx [47]; гайд насчитывает до 13 в Stanton и 5 в Pyro [49] — **[не проверено]**.
- Бонусы станций (4.10.2, данные игроков): MIC-L5 титан +13%, бексалит +12%; ARC-L2 золото +7%; Levski таранит +8% [49][игроки].
- Забрать продукт: вернуться на ту же станцию, вызвать грузовой корабль, выбрать заказ и корабль на терминале [49]. Время работы в часах студия не публикует [не проверено].

Картинки: `refine_deck_bays_molten_ore.jpg`, `refine_deck_bays_06_07.jpg`, `refine_work_order_terminals.jpg`.

#### 5.2. Ремонт, заправка, пополнение

- **Сервис посадки (VMS):** «на большинстве посадочных мест и многих аванпостах»; сидя в кресле пилота → mobiGlas → Landing Services → ремонт / пополнение / заправка, «занимает недолго» [52][студия]. Цена растёт с уроном и расходом топлива; взлёт отменяет работу [53][игроки]. Картинки: `repair_vms_banner_starfarer.png`, `repair_landing_services_menu.png`.
- **Ремонт руками (4.5, «инженерия», декабрь 2025):** инструмент Cambio SRT (двуручный) и Cambio-Lite на мультитуле; материал RMC в канистрах (покупка или соскоб с корпусов); в полёте компонент можно вернуть «в рабочее», но не «в полное» — полное только на станции; компоненты размером 0–2 меняют в полёте, 3–4 — в ангаре; предохранители в реле [55][студия].
- **Ремонт чужих кораблей (4.8, 2026):** корабли с сервисным отсеком (Idris, Polaris, 890 Jump, 600i, Carrack, Starlancer TAC, Ironclad Assault) чинят, заправляют и перевооружают «любой корабль, что влезает»; ресурсы — из своего трюма; ремонт «всё или ничего»; пока бесплатно, терминал с ценами, правами и очередью — в планах; нарушителям услуги закрыты автоматически [54][студия].
- **Заправка за деньги:** контракты на заправку NPC; маяки «игрок → игрок» — в планах [54][студия].

#### 5.3. Как игроки работают на других

- Общие миссии: делятся через ACCEPTED → SHARE, награда **поровну** [28][студия].
- «Маяки» (Service Beacon) — запросы помощи от других игроков в менеджере контрактов [28][студия].
- Компоненты, снятые лучом-манипулятором, можно продать в магазин или «другим игрокам» [50][студия].
- Экипаж большого корабля: инженер на пульте, починка и тушение пожаров в бою [55][студия].
- Сервисные отсеки 4.8 задуманы «под организации» — цены по отношениям «друг/чужой» в планах [54][студия].
- Полноценной системы «игрок выставляет контракт игроку» в прочитанных источниках нет [не проверено]. Wikelo Emporium — заказчик «вне закона и закона» (без стороны) с обменом собранных предметов [41]; подробности — [не проверено].

---

### 6. Где сходятся игроки (дополнение к части 1)

Часть 1 уже описала станции-хабы (галерея, фуд-корт, ангары). Здесь — механики, которые **стягивают** игроков в одно место:

1. **Административное помещение = терминал штрафов и закона** [16][студия]: каждый с CrimeStat 1–2 приходит туда платить.
2. **Палуба переработки** — «привычное место шахтёров и торговцев» [51][студия]; заказ надо забирать на той же станции [49].
3. **Грузовые лифты станций** — начальная точка контрактов Covalex: все перевозчики стартуют у одних лифтов [26].
4. **Глобальные события** с общим прогрессом сервера: XenoThreat (все возят груз к одной станции Jericho), Siege of Orison (одни и те же 4 платформы) [36][33][28].
5. **Спорные зоны (Contested Zones, 4.0)** под 3 станциями Pyro (Checkmate, Orbituary, Ruin) — PvPvE, ключ-карты и «доски» за корабли [39][вики].
6. **Бандитские станции** — «у каждой свои правила», внутри спокойно, по краям — огонь без ограничений [37][студия].

[вывод] Для малого онлайна полезнее всего пункты 2–4: они создают повод быть в одном месте в одно время без принуждения.

---

### 7. Что Cascade берёт / не берёт [вывод]

| План Cascade | Что в SC | Берём | Не берём / упрощаем |
|---|---|---|---|
| Пираты с квантовыми перехватчиками на маршрутах-срезках и у одиноких аванпостов; риск — выбор маршрута | Пузырь 20 км на линии полёта; NPC-«зоны вероятности»; у станций ловушка не работает | Пузырь на линии; «безопасный коридор» у станций (~30 км у SC); риск зоны = функция (охрана × ценность груза), как в планах CIG [12]; маршрут через промежуточную метку как способ обхода | Сложные зарядки/перегрев/2 вида устройств: в MVP одно устройство с понятным радиусом и временем зарядки; без планировщиков засад |
| Срезка = опасный короткий путь | В SC «срезки» нет: прямая — и есть самая опасная | Сделать явным: прямой маршрут короче и проходит через «ненаблюдаемую» зону; обход по меткам длиннее, но под ком-массивом | Отказ от таймера «случайной засады» — засада привязана к месту на карте |
| Одинаковые аванпосты (исследование, ферма, добыча) на планете и луне, у каждого трюм и ангар малой техники | 3–4 модуля: профильный + посадка (ASOP) + склад (Covalex, киоск) + жилой; 3 грузовых лифта; вызов наземной техники; ремонт по запросу | Ровно эта схема: «профильный модуль» меняется, остальные 3 одинаковые; грузовой лифт как общая точка обмена; киоск торговли; вызов малой техники | Десятки типов (FOB, убежища, свалки, лаборатории): в MVP только 3 профиля; плотность — единицы на тело, не ~40 |
| Петля перевозок со станций на аванпосты | Covalex: со станции на наземный центр, 3 схемы × 3 размера, рост по репутации | Одна схема А→Б и один-два размера; репутационная лестница 3–4 ранга | «Много→одна» и «одна→много» — позже |
| PvE на захваченном аванпосте, пеший бой | Бункер: турели снаружи, ~7 врагов, ~15 мин на уход, награда делится поровну | Шаблон «захваченный аванпост»: турели снаружи, 5–8 врагов, таймер на уход после сдачи, деление награды | «Незаконные» версии миссий и ловушки с союзной охраной — после MVP |
| Абордаж — после MVP | В SC есть (Idris в XenoThreat) | — | Не берём в MVP |
| Пиратская фракция фронтира: подкуп + взломанные спутники наблюдения | Grim HEX/Pyro: брошенная корпорацией станция; ком-массив отключён → CrimeStat не пишется; Aciedo нанимает на ремонт | Спутник наблюдения = ком-массив SC: зона покрытия, отключение крипто-ключом, миссия на восстановление для законных игроков — готовая петля «пираты ломают / перевозчики чинят» | Тюрьма Klescher и 5 уровней CrimeStat: в MVP 2 уровня (штраф / розыск) |
| Цеха переработки и ремонта: на себя или на других | Палуба переработки с заказами в реальном времени; VMS-сервис; ремонт чужих кораблей с 4.8 пока бесплатно | Заказ переработки с выбором «быстро/дёшево/выход» (3 метода вместо 9); ремонт чужого корабля за цену, которую ставит игрок (то, что CIG только планирует) | 9 методов, бонусы станций по рудам — позже |
| Админ/торговый центр как место встречи | Терминал штрафов в админке; глобальные события с общим прогрессом | Админка как обязательная точка (штрафы, найм, контракты); одно «событие сервера» с общим прогрессом для малого онлайна | Спорные PvP-зоны с ключ-картами — позже |

---

### 8. Источники

1. Quantum enforcement — https://starcitizen.tools/Quantum_enforcement — [вики]
2. Mantis — https://starcitizen.tools/Mantis — [вики]
3. Newsweek: «Star Citizen RSI Mantis Revealed: Exclusive Quantum Enforcement Gameplay Details» (24.09.2019) — https://www.newsweek.com/star-citizen-rsi-mantis-reveal-exclusive-quantum-enforcement-gameplay-price-1460985 — [обзор, слова студии]
4. Comm-Link 17270 «Q&A: RSI Mantis» (02.10.2019) — https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Mantis ; зеркало https://api.star-citizen.wiki/comm-links/17270 — [студия]
5. Comm-Link 17296 «Star Citizen Alpha 3.7.0» (11.10.2019) — https://api.star-citizen.wiki/api/comm-links/17296 — [студия]
6. Comm-Link 17309 «Star Citizen Alpha 3.7.1» (22.10.2019) — https://api.star-citizen.wiki/comm-links/17309 ; также https://starcitizen.tools/Star_Citizen_Alpha_3.7.1 — [студия]
7. Interdiction — https://www.starcitizen.tools/Interdiction — [вики]
8. Guidescroll: «Star Citizen Quantum Enforcement Snaring Guide» (01.2021) — https://guidescroll.com/2021/01/star-citizen-quantum-enforcement-snaring-guide/ — [игроки]
9. The Impound: «Quantum Snare vs Dampener» (4.10.1) — https://theimpound.com/blogs/guides/quantum-snare-vs-dampener-star-citizen-interdiction — [игроки]
10. Comm-Link 19085 «Q&A: RSI Scorpius Antares» — https://api.star-citizen.wiki/comm-links/19085 — [студия] (дата в зеркале 25.05.2026 похожа на дату импорта — [не проверено])
11. Spectrum: «PTU test: interdiction and encounters» (Baior-CIG, 18.12.2017) — https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/ptu-test-interdiction-and-encounters — [студия]
12. «Pirates, Shipjackers and You» (гайд организации) — https://plane-wrasse-hrg2.squarespace.com/pirates-shipjackers-and-you — [игроки]
13. Comm-Link 20724 «Star Citizen Monthly Report: July 2025» — https://api.star-citizen.wiki/comm-links/20724 — [студия]
14. CommArray SCC — https://starcitizen.tools/CommArray_SCC — [вики]
15. AtlasReeve: «Law & CrimeStat» — https://atlasreeve.com/guides/law-crimestat/ — [игроки]
16. База знаний RSI: «Crime Rating» — https://support.robertsspaceindustries.com/hc/en-us/articles/360008162913-Crime-Rating — [студия]
17. Comm-Link 16349 «Star Citizen Alpha 3.0.0» — https://api.star-citizen.wiki/comm-links/16349 — [студия]
18. PC Gamer: «Star Citizen is no longer a lawless frontier thanks to the new update» (3.6) — https://www.pcgamer.com/star-citizen-is-no-longer-a-lawless-frontier-thanks-to-the-new-update — [обзор]
19. Outposts — https://starcitizen.tools/Outposts — [вики]
20. Hickes Research Outpost — https://starcitizen.tools/Hickes_Research_Outpost — [вики]
21. Rayari Deltana Research Outpost — https://starcitizen.tools/Rayari_Deltana_Research_Outpost — [вики]
22. Daymar — https://starcitizen.tools/Daymar — [вики]
23. Comm-Link 16292 «Q&A: UEE Land Claim Licenses» (2017) — https://api.star-citizen.wiki/comm-links/16292 — [студия]
24. Comm-Link 18110 «Star Citizen Monthly Report: April 2021» — https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_April_2021 — [студия]
25. Spaceloop: «Colonialism Outposts: Whitebox Explorations WIP II» (26.04.2021) — https://www.spaceloop.it/en/star-citizen-colonialism-outposts-whitebox-explorations-wip-ii-en — [игроки/фан-пресса]
26. Comm-Link 19985 «Alpha 3.24: Cargo Empires» — https://api.star-citizen.wiki/comm-links/19985 ; оригинал https://robertsspaceindustries.com/en/comm-link/transmission/19985-Alpha-324-Cargo-Empires — [студия]
27. GameRant: «Big Star Citizen Alpha 3.24 Update Introduces Cargo 2.0 Systems» — https://gamerant.com/star-citizen-update-3-24-patch-notes/ — [обзор]
28. База знаний RSI: «Missions and Contracts» — https://support.robertsspaceindustries.com/hc/en-us/articles/360008918933-Missions-and-Contracts — [студия]
29. База знаний RSI: «Commodities» — https://support.robertsspaceindustries.com/hc/en-us/articles/360034785754-Commodities — [студия]
30. Remove Illegal Occupants — https://starcitizen.tools/Remove_Illegal_Occupants — [вики, данные 4.10]
31. SCANZ: «Your First Bunker Mission» — https://scanz.space/new-player-guide/your-first-bunker-mission — [игроки]
32. The Impound: «Star Citizen Bunker Missions Guide» — https://theimpound.com/blogs/guides/star-citizen-bunker-missions-guide — [игроки, с цитатами CIG]
33. Comm-Link 18748 «Siege of Orison» — https://api.star-citizen.wiki/comm-links/18748 — [студия]
34. Comm-Link 18734 «Star Citizen Alpha 3.17.2» — https://api.star-citizen.wiki/comm-links/18734 — [студия]
35. Bleeding Cool: «Star Citizen Launches New Siege Of Orison Dynamic Event» (29.07.2022) — https://bleedingcool.com/games/star-citizen-launches-today-new-siege-of-orison-dynamic-event/ — [обзор]
36. Comm-Link 19854 «XenoThreat for New Players — 2024» — https://api.star-citizen.wiki/comm-links/19854 ; оригинал https://robertsspaceindustries.com/en/comm-link/transmission/19854-XenoThreat-For-New-Players-2024 — [студия]
37. Comm-Link 20341 «Alpha 4.0: Destination Pyro» — https://api.star-citizen.wiki/comm-links/20341 — [студия]
38. Comm-Link 20760 «Alpha 4.3.2: Fractured Frontiers» — https://api.star-citizen.wiki/comm-links/20760 — [студия]
39. Contested Zones — https://starcitizen.tools/Contested_Zones — [вики]
40. Versefiles: Reputation — https://versefiles.com/reputation — [игроки, данные файлов]
41. scverse.guide: Missions and reputation — https://scverse.guide/missions/ — [игроки, данные файлов]
42. Space-Vendor: «Star Citizen Reputation System Guide» — https://space-vendor.com/blogs/insight/star-citizen-reputation-system-guide-factions-missions-and-rewards — [игроки]
43. Spectrum: «[4.0 feedback] Pyro faction reputation and hostility is all over the place» (06.12.2024) — https://robertsspaceindustries.com/spectrum/community/SC/forum/65291/thread/4-0-feedback-pyro-faction-reputation-and-hostility — [игроки на сайте студии]
44. Grim HEX — https://starcitizen.tools/Grim_HEX — [вики]
45. Comm-Link «Galactic Guide: Pyro» — https://starcitizen.tools/Comm-Link:Galactic_Guide_-_Pyro — [студия]
46. Refining — https://starcitizen.tools/Refining — [вики]
47. Refinery deck — https://starcitizen.tools/Refinery_deck — [вики]
48. The Impound: «Star Citizen Refinery Guide» — https://theimpound.com/blogs/guides/star-citizen-refinery-guide-work-orders-methods-and-collecting-your-cargo — [игроки]
49. ExpCarry: «Star Citizen Refinery Guide» (4.10.2) — https://expcarry.com/star-citizen-refinery-guide — [игроки]
50. Comm-Link 20050 «Industrial Gameplay Guide» — https://api.star-citizen.wiki/comm-links/20050 — [студия]
51. Comm-Link 17868 «Alpha 3.12: Assault on Stanton» — https://api.star-citizen.wiki/comm-links/17868 — [студия]
52. База знаний RSI: «Vehicle Maintenance Services» — https://support.robertsspaceindustries.com/hc/en-us/articles/360007981814-Vehicle-Maintenance-Services — [студия]
53. Star Docs: «How do I refuel, repair or restock my ship?» — https://docs.sc/topics/ships/refuel-repair/ — [игроки]
54. Comm-Link 21143 «Q&A: Alpha 4.8 New Features & Content» — https://starcitizen.tools/Comm-Link:Q&A_-_Alpha_4.8_New_Features_&_Content ; зеркало https://api.star-citizen.wiki/comm-links/21143 — [студия]
55. Comm-Link 20935 «Engineering Gameplay Guide» (4.5) — https://api.star-citizen.wiki/comm-links/20935 — [студия]
56. База знаний RSI: «Daily Life in the 'Verse» — https://support.robertsspaceindustries.com/hc/en-us/articles/16444523494423-Daily-Life-in-the-Verse — [студия]
57. Comm-Link 14802 «Portfolio: Covalex Shipping» — https://api.star-citizen.wiki/rsi/comm-links/14802 — [студия]
58. Comm-Link 19999 «Monthly Report: May 2024» (оценки времени перевозок) — https://api.star-citizen.wiki/comm-links/19999 — [студия]
59. File: Q&A — RSI Mantis — 01 (где лежит оригинал картинки перехвата) — https://starcitizen.tools/File:Q%26A_-_RSI_Mantis_-_01.jpg — [вики]
60. MMOPixel: «Star Citizen 4.0 Reputation System Explained» — https://www.mmopixel.com/news/star-citizen-4-0-reputation-system-explained-how-to-build-and-manage-reputation — [игроки; мало конкретики]

## Атлас Astra: 36 кадров Star Citizen для разговора о мире (добавлено 2026-12-20)

Источник: визуальный атлас «Cascade · Масштаб мира в Star Citizen», который сделала Astra (Codex 6.3, высокий уровень усилий) 19.12.2026 к обзору MVP; Лёша передал его 20.12 на звонке и попросил внести в ПВ. Оригинал HTML сохранён рядом с картинками: [images/pv-037/astra-atlas-2026-12-19.html](images/pv-037/astra-atlas-2026-12-19.html). Все подписи и мысли ниже — слова Astra, помечены [Astra], смысл не правился. Пометки [агент] — мои: что скачано и какой похожий кадр уже есть в этом ПВ.

**Что с картинками [агент].** Теперь у нас есть картинки для всех 36 кадров атласа. 3 кадра я скачал сам 20.12; 32 прислал Лёша 20.12 (он сохранил их у себя из атласа), потому что их хосты закрыты сетью среды. Для кадра 9 (HUR-L1, административная стойка) оригинал не скачался ни у кого, и Лёша прислал вместо него другой кадр административной стойки; это отмечено у кадра. Точных дублей с прежними 68 картинками ПВ-037 нет. В репозитории копии уменьшены до 1600 px по длинной стороне и сохранены как JPEG (правило ADR 0051: картинки в репозитории не больше 1600 px, оригиналы в папке проекта Claude). Авторство — в [images/pv-037/README.md](images/pv-037/README.md).

**Как пользоваться атласом [Astra].** «36 изображений Star Citizen для разговора о мире Cascade. Начните с пары „город и орбита“ и сравните концепт и черновую модель станции в разделе 04.»

### Масштаб: От двери до орбиты

[Astra] Посмотрите, что помогает оценить расстояние. Человек, корабль, станция и планета работают как последовательные ориентиры.

**1. Area18 · городская площадь** — Кадр игрока · RSI.

- [Astra] Размер пешеходной зоны можно прочитать у основания башен.
- Страница-источник: https://robertsspaceindustries.com/community-hub/post/2953-welcome-to-arc-corp-contest-okLm01hnSi768
- Файл картинки в атласе: https://robertsspaceindustries.com/i/d0f8ad76a4201fea66312acf6b0eb00fcf69af71/resize%281464%2C1464%2Cinside%2CJLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ3115niicfbFmPdMUS5QaWQpmurHZ3WHKzyadJqZQx6vgtFyTt8XUjS8iAo56jq8gdZurKMWj37YANsupsdUY37jaBDt73yozVVWpq2gDLFATY%29/4c25b7b6-949c-47cd-9b03-03fac4b82599.png
- Локальная копия: `atlas_01_area18_plaza.jpg` (прислал Лёша) [агент]

[Картинка у источника: Area18 · городская площадь](https://robertsspaceindustries.com/i/d0f8ad76a4201fea66312acf6b0eb00fcf69af71/resize%281464%2C1464%2Cinside%2CJLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ3115niicfbFmPdMUS5QaWQpmurHZ3WHKzyadJqZQx6vgtFyTt8XUjS8iAo56jq8gdZurKMWj37YANsupsdUY37jaBDt73yozVVWpq2gDLFATY%29/4c25b7b6-949c-47cd-9b03-03fac4b82599.png)

**2. Подход к Port Tressler** — Кадр игрока · RSI.

- [Astra] Корабль на фоне станции и горизонт планеты помогают оценить размер кольца.
- Страница-источник: https://robertsspaceindustries.com/community-hub/post/approching-port-tressler-qybkaq9lxa0sh
- Файл картинки в атласе: https://robertsspaceindustries.com/i/f091e5f03834b317c0984c330911925565aabf0f/JLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ31169h2KaHd5WUdZ6Hr5cmEdBfNP9PQqLdB6inFoQzaWufkK77LTkiVYWUrcydKqyZHcJZLcKxxzmcACwtE5zG2eRryKHUnuZcywXnPBbTqhg/73b50f95-02c9-4fa1-b6c8-d7e6f8d9388a.jpg
- Локальная копия: `atlas_02_port_tressler_approach.jpg` (прислал Лёша) [агент]

[Картинка у источника: Подход к Port Tressler](https://robertsspaceindustries.com/i/f091e5f03834b317c0984c330911925565aabf0f/JLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ31169h2KaHd5WUdZ6Hr5cmEdBfNP9PQqLdB6inFoQzaWufkK77LTkiVYWUrcydKqyZHcJZLcKxxzmcACwtE5zG2eRryKHUnuZcywXnPBbTqhg/73b50f95-02c9-4fa1-b6c8-d7e6f8d9388a.jpg)

### 01 Профессии: Свои решения у каждой профессии

[Astra] Отметьте, куда смотрит игрок, с чем он работает и что можно передать другому.

**3. Грузовой лифт** — Кадр из руководства · Star Docs.

- [Astra] Границы платформы и реальный размер партии видны с пола ангара.
- Страница-источник: https://docs.sc/topics/careers/missions/hauling/
- Файл картинки в атласе: https://docs.sc/topics/careers/missions/images/hauling/freight-elevator-cargo.jpg
- Локальная копия: `atlas_03_freight_elevator_cargo.jpg` (прислал Лёша) [агент]

[Картинка у источника: Грузовой лифт](https://docs.sc/topics/careers/missions/images/hauling/freight-elevator-cargo.jpg)

**4. Cambio SRT** — Вид модели · Star Citizen Wiki.

- [Astra] Инструмент для работы вблизи. Система заказов на чужой ремонт — отдельная идея Cascade.
- Страница-источник: https://starcitizen.tools/Cambio_SRT
- Файл картинки в атласе: https://media.starcitizen.tools/a/a1/Cambio_SRT_SideView_Salvage_Mode.png
- Локальная копия: `atlas_04_cambio_srt.jpg` (прислал Лёша) [агент]

[Картинка у источника: Cambio SRT](https://media.starcitizen.tools/a/a1/Cambio_SRT_SideView_Salvage_Mode.png)

**5. Prospector** — Промокадр · CIG.

- [Astra] Корабль задаёт масштаб работы у камня.
- Страница-источник: https://robertsspaceindustries.com/en/comm-link/transmission/18553-Alpha-317-Has-Launched
- Файл картинки в атласе: https://media.robertsspaceindustries.com/m198uvf8na0ns/source.jpg
- Локальная копия: `atlas_prospector_mining_rock.jpg` [агент]

[Картинка у источника: Prospector](https://media.robertsspaceindustries.com/m198uvf8na0ns/source.jpg)

**6. Item Fabricator** — Из руководства · MMOPIXEL.

- [Astra] Отдельный физический станок. Его способ изготовления не предписывает механику верстака Cascade.
- Страница-источник: https://www.mmopixel.com/news/star-citizen-complete-crafting-guide
- Файл картинки в атласе: https://files.mmopixel.com/tinymce/8c81f001-52a1-4a04-b610-f7b2700d0a50.png
- Локальная копия: `atlas_06_item_fabricator.jpg` (прислал Лёша) [агент]

[Картинка у источника: Item Fabricator](https://files.mmopixel.com/tinymce/8c81f001-52a1-4a04-b610-f7b2700d0a50.png)

**7. Наземный ROC** — Промокадр · Star Citizen Wiki.

- [Astra] Сравните размер оборудования и рабочую дистанцию с кораблём.
- Страница-источник: https://starcitizen.tools/ROC
- Файл картинки в атласе: https://media.starcitizen.tools/0/09/3-GRIN_ROC_TractorBeam.jpg
- Локальная копия: `atlas_07_roc_ground_mining.jpg` (прислал Лёша) [агент]

[Картинка у источника: Наземный ROC](https://media.starcitizen.tools/0/09/3-GRIN_ROC_TractorBeam.jpg)

**8. Prospector · изометрия** — Вид модели · Star Citizen Wiki.

- [Astra] Общий силуэт, доступ к рабочим частям и объём под груз.
- Страница-источник: https://starcitizen.tools/Prospector
- Файл картинки в атласе: https://media.starcitizen.tools/e/e4/Prospector_FF_in_space_-_Isometric.jpg
- Локальная копия: `atlas_08_prospector_isometric.jpg` (прислал Лёша) [агент]

[Картинка у источника: Prospector · изометрия](https://media.starcitizen.tools/e/e4/Prospector_FF_in_space_-_Isometric.jpg)

### 02 Диспетчер: Рабочее место над цехом

[Astra] Визуальные аналогии для одного уровня управления. Изображённые рабочие места выполняют другие функции в SC.

**9. HUR-L1 · административная стойка** — Кадр · Star Citizen CZ Wiki.

- [Astra] Публичная сторона, где берут работу и задают вопрос.
- Страница-источник: https://wiki.star-citizen.cz/Admin_kancel%C3%A1%C5%99_%28HUR-L1%29
- Файл картинки в атласе: https://wiki.star-citizen.cz/images/thumb/f/fa/Admin_kancelar_01.jpg/1200px-Admin_kancelar_01.jpg
- Локальная копия: `atlas_09_hur_l1_admin_desk.jpg` [агент]. Это не кадр из атласа: исходник с wiki.star-citizen.cz не скачался ни у меня, ни у Лёши, и Лёша прислал 20.12 вместо него другой кадр административной стойки (стойка с надписью DELIVERIES, сотрудник за ней, жёлтые панели в стиле Hurston). Та ли это стойка HUR-L1, не проверено. Ссылка на исходную страницу выше оставлена.

[Картинка у источника: HUR-L1 · административная стойка](https://wiki.star-citizen.cz/images/thumb/f/fa/Admin_kancelar_01.jpg/1200px-Admin_kancelar_01.jpg)

**10. Nautilus · пост управления** — Иллюстрация корабля · Star Citizen Wiki.

- [Astra] Оператор стоит у оборудования, данные привязаны к месту.
- Страница-источник: https://starcitizen.tools/Nautilus
- Файл картинки в атласе: https://media.starcitizen.tools/6/67/Nautilus_-_Engineering.jpg
- Локальная копия: `atlas_10_nautilus_engineering.jpg` (прислал Лёша) [агент]

[Картинка у источника: Nautilus · пост управления](https://media.starcitizen.tools/6/67/Nautilus_-_Engineering.jpg)

### 03 География: Пять центров и аванпосты

[Astra] Для каждого центра выберите узнаваемую форму при подлёте и своё первое действие после выхода.

**11. Город · ArcCorp** — Архивный кадр · Star Citizen Wiki.

- [Astra] Силуэт города даёт дальний ориентир.
- Страница-источник: https://starcitizen.tools/Update%3AStar_Citizen_Alpha_1.2.0
- Файл картинки в атласе: https://media.starcitizen.tools/thumb/3/30/ArcCorp-InGame-Hasgaha.png/800px-ArcCorp-InGame-Hasgaha.png.webp
- Локальная копия: `atlas_11_arccorp_city.jpg` (прислал Лёша) [агент]

[Картинка у источника: Город · ArcCorp](https://media.starcitizen.tools/thumb/3/30/ArcCorp-InGame-Hasgaha.png/800px-ArcCorp-InGame-Hasgaha.png.webp)

**12. Главная станция · Seraphim** — Внешний вид · Star Citizen Wiki.

- [Astra] Крупные кольца и повторяемые секции. Ссылка на автора экстерьера приведена ниже.
- Страница-источник: https://starcitizen.tools/Seraphim_Station
- Файл картинки в атласе: https://media.starcitizen.tools/thumb/9/9f/Seraphim_Station.png/1200px-Seraphim_Station.png
- Локальная копия: `atlas_12_seraphim_station.jpg` (прислал Лёша) [агент]

[Картинка у источника: Главная станция · Seraphim](https://media.starcitizen.tools/thumb/9/9f/Seraphim_Station.png/1200px-Seraphim_Station.png)

**13. Пояс · Grim HEX** — Внешний вид · Citizen Wiki.

- [Astra] Станция внутри астероида. Для Cascade уровень безопасности задаётся отдельно.
- Страница-источник: https://citizenwiki.cn/%E5%85%AD%E8%A7%92%E6%B9%BE
- Файл картинки в атласе: https://cdn-wiki-files.citizenwiki.cn/0/09/Star_Citizen_-_GrimHEX_close-up.png
- Локальная копия: `atlas_13_grimhex_closeup.jpg` (прислал Лёша) [агент]

[Картинка у источника: Пояс · Grim HEX](https://cdn-wiki-files.citizenwiki.cn/0/09/Star_Citizen_-_GrimHEX_close-up.png)

**14. Город переработки · Levski** — Внешний вид · Star Citizen Wiki.

- [Astra] Поселение вокруг промышленной шахты. Сам Delamar — астероид.
- Страница-источник: https://starcitizen.tools/Levski
- Файл картинки в атласе: https://media.starcitizen.tools/b/bc/Levski_-_Above_complex.jpg
- Локальная копия: `atlas_14_levski_above.jpg` (прислал Лёша) [агент]

[Картинка у источника: Город переработки · Levski](https://media.starcitizen.tools/b/bc/Levski_-_Above_complex.jpg)

**15. Фронтир · Pyro** — Иллюстрация · CIG.

- [Astra] Разреженная застройка, наружные коммуникации, открытые площадки.
- Страница-источник: https://robertsspaceindustries.com/en/comm-link/transmission/20451-Jump-Point-Now-Available
- Файл картинки в атласе: https://robertsspaceindustries.com/i/4ed60d0c04af4a5cabfd856ce7d56eece4d57df9/resize%281500%2C643%2Ccover%2Ccrop%283840%2C1646%2C0%2C0%2C4HFqJv9qRjVf8XYVXiXjQvzJo5pwz91h8KjcyDCQUeQuiTot65hz7W6JPZd7TBdKiqD9ps11KntAQTFovrYzitVNFceP8SqoxNHoFgGQKbLu1FZe7qrJ9SA6MYn6ZhBtpn7RTjjYW49zmzufoDFipgcxUwqxJBhqsiN%29%29/85/star-citizen-2025-supply-or-die-pyro-outposts-pyro-4.webp
- Локальная копия: `atlas_15_pyro_frontier_outposts.jpg` (прислал Лёша) [агент]

[Картинка у источника: Фронтир · Pyro](https://robertsspaceindustries.com/i/4ed60d0c04af4a5cabfd856ce7d56eece4d57df9/resize%281500%2C643%2Ccover%2Ccrop%283840%2C1646%2C0%2C0%2C4HFqJv9qRjVf8XYVXiXjQvzJo5pwz91h8KjcyDCQUeQuiTot65hz7W6JPZd7TBdKiqD9ps11KntAQTFovrYzitVNFceP8SqoxNHoFgGQKbLu1FZe7qrJ9SA6MYn6ZhBtpn7RTjjYW49zmzufoDFipgcxUwqxJBhqsiN%29%29/85/star-citizen-2025-supply-or-die-pyro-outposts-pyro-4.webp)

**16. Аванпост · Shubin SAL-5** — Кадр · Star Citizen Wiki.

- [Astra] Общий набор построек читается сверху. Наличие терминала нужно проверять отдельно.
- Страница-источник: https://starcitizen.tools/Shubin_Mining_Facility_SAL-5
- Файл картинки в атласе: https://media.starcitizen.tools/0/01/Shubin_Mining_Facility_SAL-5.png
- Локальная копия: `atlas_16_shubin_sal5_outpost.jpg` (прислал Лёша) [агент]

[Картинка у источника: Аванпост · Shubin SAL-5](https://media.starcitizen.tools/0/01/Shubin_Mining_Facility_SAL-5.png)

### 04 Станция: От концепта к модели и интерьеру

[Astra] Сравните Archon на двух стадиях. Первая задача — узнать док, главную ось и рабочие секции до появления материалов.

**17. Archon Base · общий замысел** — Концепт-арт · Star Citizen Wiki.

- [Astra] Силуэт задают группы ёмкостей и места для подхода кораблей.
- Страница-источник: https://starcitizen.tools/Archon_Base
- Файл картинки в атласе: https://media.starcitizen.tools/b/bf/Odin-archon-station-concept-01.jpg
- Локальная копия: `atlas_17_archon_concept.jpg` (прислал Лёша) [агент]

[Картинка у источника: Archon Base · общий замысел](https://media.starcitizen.tools/b/bf/Odin-archon-station-concept-01.jpg)

**18. Archon Base · объёмная компоновка** — Рендер черновой модели · Citizen Wiki.

- [Astra] Та же станция на этапе серой геометрии. Иллюстрация разработки.
- Страница-источник: https://citizenwiki.cn/Archon_Base
- Файл картинки в атласе: https://cdn-wiki-files.citizenwiki.cn/2/2c/Odin-archon-station-greybox-02.jpg
- Локальная копия: `atlas_18_archon_greybox.jpg` (прислал Лёша) [агент]

[Картинка у источника: Archon Base · объёмная компоновка](https://cdn-wiki-files.citizenwiki.cn/2/2c/Odin-archon-station-greybox-02.jpg)

**19. HUR-L2 · Rest & Relax** — Вид станции · Star Citizen Wiki.

- [Astra] Сравните повторяемые стыковочные блоки с внешним видом Seraphim.
- Страница-источник: https://starcitizen.tools/Rest_Stop
- Файл картинки в атласе: https://media.starcitizen.tools/thumb/b/b2/Rest_%26_Relax_at_HUR_L2.jpg/1200px-Rest_%26_Relax_at_HUR_L2.jpg.webp
- Локальная копия: `atlas_19_hur_l2_rest_stop.jpg` (прислал Лёша) [агент]

[Картинка у источника: HUR-L2 · Rest & Relax](https://media.starcitizen.tools/thumb/b/b2/Rest_%26_Relax_at_HUR_L2.jpg/1200px-Rest_%26_Relax_at_HUR_L2.jpg.webp)

**20. Everus Harbor · еда и торговля** — Кадр · Star Citizen Wiki.

- [Astra] Общая точка на пути из жилого блока и дока. Для встречи нужна видимость других людей.
- Страница-источник: https://starcitizen.tools/HDR_support
- Файл картинки в атласе: https://media.starcitizen.tools/1/1d/Everus-Harbor-food-court-HDR.jpg
- Локальная копия: `atlas_20_everus_food_court.jpg` (прислал Лёша) [агент]

[Картинка у источника: Everus Harbor · еда и торговля](https://media.starcitizen.tools/1/1d/Everus-Harbor-food-court-HDR.jpg)

**21. Everus Harbor · грузовая палуба** — Кадр · Star Citizen Wiki DE.

- [Astra] Рабочий путь груза и путь посетителя можно развести, сохранив визуальную связь.
- Страница-источник: https://star-citizen.wiki/Everus_Harbor
- Файл картинки в атласе: https://cdn.star-citizen.wiki/images/a/aa/Everus_Harbor_-_Interior_Bild_11_%28Cargo_Deck_Bereich_2%29.jpg
- Локальная копия: `atlas_21_everus_cargo_deck.jpg` (прислал Лёша) [агент]

[Картинка у источника: Everus Harbor · грузовая палуба](https://cdn.star-citizen.wiki/images/a/aa/Everus_Harbor_-_Interior_Bild_11_%28Cargo_Deck_Bereich_2%29.jpg)

**22. Палуба переработки** — Иллюстрация · Star Citizen Wiki.

- [Astra] Номера площадок и размер оборудования передают мощность производства.
- Страница-источник: https://starcitizen.tools/Refining
- Файл картинки в атласе: https://starcitizen.tools/images/thumb/6/64/Refinery_01_V2-Min.jpg/1200px-Refinery_01_V2-Min.jpg
- Локальная копия: `atlas_22_refinery_deck.jpg` (прислал Лёша) [агент]

[Картинка у источника: Палуба переработки](https://starcitizen.tools/images/thumb/6/64/Refinery_01_V2-Min.jpg/1200px-Refinery_01_V2-Min.jpg)

**23. Ангар QV Planet Services** — Вид помещения · Star Citizen Wiki.

- [Astra] Посмотрите на пространство вокруг корабля и доступ к рабочей стороне.
- Страница-источник: https://starcitizen.tools/Hangar
- Файл картинки в атласе: https://media.starcitizen.tools/9/9e/Hangar_S_QV_Planet_Services.png
- Локальная копия: `atlas_23_hangar_qv.jpg` (прислал Лёша) [агент]

[Картинка у источника: Ангар QV Planet Services](https://media.starcitizen.tools/9/9e/Hangar_S_QV_Planet_Services.png)

**24. Levski · грузовые порты** — Внешний вид · Star Citizen Wiki.

- [Astra] Здесь к промышленному узлу можно подлететь снаружи.
- Страница-источник: https://starcitizen.tools/Levski
- Файл картинки в атласе: https://media.starcitizen.tools/2/26/Levski_-_Large_cargo_ports.jpg
- Локальная копия: `atlas_24_levski_cargo_ports.jpg` (прислал Лёша) [агент]

[Картинка у источника: Levski · грузовые порты](https://media.starcitizen.tools/2/26/Levski_-_Large_cargo_ports.jpg)

### 05 Вода: Сырьё в поясе

[Astra] Кадры показывают географию и тип действия. Состав водной цепочки предложен для Cascade.

**25. Yela и кольцо** — Кадр · Star Citizen Wiki.

- [Astra] Вид с орбиты связывает луну и пояс в одну область работы.
- Страница-источник: https://starcitizen.tools/Yela
- Файл картинки в атласе: https://media.starcitizen.tools/thumb/8/8f/Stanton-crusader-yela-orbit-3.8.0.jpg/1200px-Stanton-crusader-yela-orbit-3.8.0.jpg.webp
- Локальная копия: `atlas_25_yela_ring.jpg` (прислал Лёша) [агент]

[Картинка у источника: Yela и кольцо](https://media.starcitizen.tools/thumb/8/8f/Stanton-crusader-yela-orbit-3.8.0.jpg/1200px-Stanton-crusader-yela-orbit-3.8.0.jpg.webp)

**26. Prospector у астероида** — Иллюстрация · Star Citizen Wiki.

- [Astra] Выбор цели и сближение. Состав породы по этому изображению определить нельзя.
- Страница-источник: https://starcitizen.tools/Prospector
- Файл картинки в атласе: https://media.starcitizen.tools/2/22/Prospector_-_Mining_in_space_1.png
- Локальная копия: `atlas_26_prospector_asteroid.jpg` (прислал Лёша) [агент]

[Картинка у источника: Prospector у астероида](https://media.starcitizen.tools/2/22/Prospector_-_Mining_in_space_1.png)

### 06 Перелёт: Ориентиры до разгона и после

[Astra] Для Cascade полезны ясное направление полёта и непрерывно меняющийся угловой размер цели.

**27. Выбор маршрута** — Инструкция RSI · карта.

- [Astra] Система с разным масштабом целей. Положение камеры Cascade сохраняют правила BODY.
- Страница-источник: https://support.robertsspaceindustries.com/hc/en-us/articles/360019449994-How-to-Quantum-Travel
- Файл картинки в атласе: https://support.robertsspaceindustries.com/hc/article_attachments/32771597622295
- Локальная копия: `atlas_qt_starmap_route_stanton.png` [агент]

[Картинка у источника: Выбор маршрута](https://support.robertsspaceindustries.com/hc/article_attachments/32771597622295)

**28. Квантовый перелёт** — Иллюстрация RSI.

- [Astra] Направление движения читается вместе с целью. Время пути задаёт Cascade.
- Страница-источник: https://support.robertsspaceindustries.com/hc/en-us/articles/360019449994-How-to-Quantum-Travel
- Файл картинки в атласе: https://support.robertsspaceindustries.com/hc/article_attachments/360029138993/ScreenShot0057.jpg
- Локальная копия: `atlas_qt_ship_toward_planet.jpg` [агент]

[Картинка у источника: Квантовый перелёт](https://support.robertsspaceindustries.com/hc/article_attachments/360029138993/ScreenShot0057.jpg)

### 07 Риск: Риск на пути и на месте

[Astra] Смотрите на пространство, где можно заметить угрозу, решить уйти и попросить о помощи.

**29. RSI Mantis** — Иллюстрация · Star Citizen Wiki.

- [Astra] Источник перехвата в общей географии.
- Страница-источник: https://starcitizen.tools/Quantum_enforcement
- Файл картинки в атласе: https://media.starcitizen.tools/8/84/Star-citizen-rsi-mantis_6079451.jpg
- Локальная копия: `atlas_29_rsi_mantis.jpg` (прислал Лёша) [агент]

[Картинка у источника: RSI Mantis](https://media.starcitizen.tools/8/84/Star-citizen-rsi-mantis_6079451.jpg)

**30. Сеть наблюдения · ST1-61** — Кадр · Star Citizen Wiki.

- [Astra] Покрытие можно связать с физическим объектом.
- Страница-источник: https://citizenwiki.cn/%E9%80%9A%E4%BF%A1%E9%98%B5%E5%88%97_ST1-61
- Файл картинки в атласе: https://cdn-wiki-files.citizenwiki.cn/3/38/Hurston-comm-array-3.3.7.png
- Локальная копия: `atlas_30_comm_array_st1_61.jpg` (прислал Лёша) [агент]

[Картинка у источника: Сеть наблюдения · ST1-61](https://cdn-wiki-files.citizenwiki.cn/3/38/Hurston-comm-array-3.3.7.png)

**31. Бой у аванпоста** — Промоиллюстрация · CIG.

- [Astra] Сравните направление подлёта, вход и доступные укрытия.
- Страница-источник: https://robertsspaceindustries.com/en/star-citizen
- Файл картинки в атласе: https://robertsspaceindustries.com/i/9acaa71e925453dad4629b033e61087b4cfa8e85/resize%281000%2C563%2Ccover%2C2YRZBi4FZVHeeMKXByr5zw8B9uRycN1DUSfvjtsZPPatKf6SGHNT68cVH7uQxpqo3fC5zBWP44MhLhtRSz7qTbcdYj9YTeZeyWE%29/75/fight.webp
- Локальная копия: `atlas_31_outpost_fight.jpg` (прислал Лёша) [агент]

[Картинка у источника: Бой у аванпоста](https://robertsspaceindustries.com/i/9acaa71e925453dad4629b033e61087b4cfa8e85/resize%281000%2C563%2Ccover%2C2YRZBi4FZVHeeMKXByr5zw8B9uRycN1DUSfvjtsZPPatKf6SGHNT68cVH7uQxpqo3fC5zBWP44MhLhtRSz7qTbcdYj9YTeZeyWE%29/75/fight.webp)

**32. HDPC-Cassillo** — Внешний вид · Star Citizen Wiki.

- [Astra] Масштаб распределительного центра. Это самостоятельный тип объекта в SC.
- Страница-источник: https://starcitizen.tools/HDPC-Cassillo
- Файл картинки в атласе: https://media.starcitizen.tools/f/f5/HDPC-Cassillo%2C_Hurston.webp?version=0a26e31d4fd92616f0311d8f26955993
- Локальная копия: `atlas_32_hdpc_cassillo.jpg` (прислал Лёша) [агент]

[Картинка у источника: HDPC-Cassillo](https://media.starcitizen.tools/f/f5/HDPC-Cassillo%2C_Hurston.webp?version=0a26e31d4fd92616f0311d8f26955993)

### 08 Проживание: Два разных возвращения

[Astra] Обычное пробуждение и регенерация после смерти требуют разных объяснений.

**33. Жильё EZ Hab** — Кадр · Star Citizen Wiki.

- [Astra] Личное пространство и выход в общий узел.
- Страница-источник: https://starcitizen.tools/Category%3AApartment_Habs
- Файл картинки в атласе: https://media.starcitizen.tools/3/3a/EZHab_Apartment_01.jpg
- Локальная копия: `atlas_33_ezhab_apartment.jpg` (прислал Лёша) [агент]

[Картинка у источника: Жильё EZ Hab](https://media.starcitizen.tools/3/3a/EZHab_Apartment_01.jpg)

**34. Медотсек Cutlass Red** — Концепт-арт · Star Citizen Wiki.

- [Astra] Визуальное сравнение с жилой комнатой. Схема аренды остаётся решением Cascade.
- Страница-источник: https://starcitizen.tools/Cutlass_Red
- Файл картинки в атласе: https://media.starcitizen.tools/e/e4/Medical_Bed_Reawaken_Concept.jpg
- Локальная копия: `atlas_34_medbed_reawaken.jpg` (прислал Лёша) [агент]

[Картинка у источника: Медотсек Cutlass Red](https://media.starcitizen.tools/e/e4/Medical_Bed_Reawaken_Concept.jpg)

### 09 Планета: Рельеф и земные ориентиры

[Astra] Сравните вид у ног и крупный рисунок местности. Переход от орбиты к земле должен сохранить узнаваемые формы.

**35. Лес microTech** — Кадр игрока · RSI · 3.20.

- [Astra] Деревья дают привычную меру высоты.
- Страница-источник: https://robertsspaceindustries.com/community-hub/post/micro-tech-forest-build-3-20-MZKyAOiM7QBf7
- Файл картинки в атласе: https://robertsspaceindustries.com/i/9c51ac746abc14d2bb9cb6c825c9084c6aa1752a/JLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ3115mS9rq7iVe8TNneBaYJuZxW4a4NLgPsxwt6MWT1SWQEcnu4vfSGyVmSCg6P2jCyLP17m8CM8whfsSazju8F3QSoXhkRoWW4jMF1hsBWani/0286adb3-d345-44f7-8202-442f40155275.png
- Локальная копия: `atlas_35_microtech_forest.jpg` (прислал Лёша) [агент]

[Картинка у источника: Лес microTech](https://robertsspaceindustries.com/i/9c51ac746abc14d2bb9cb6c825c9084c6aa1752a/JLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ3115mS9rq7iVe8TNneBaYJuZxW4a4NLgPsxwt6MWT1SWQEcnu4vfSGyVmSCg6P2jCyLP17m8CM8whfsSazju8F3QSoXhkRoWW4jMF1hsBWani/0286adb3-d345-44f7-8202-442f40155275.png)

**36. Река microTech** — Кадр игрока · RSI.

- [Astra] Крупная линия ландшафта даёт ориентир для движения.
- Страница-источник: https://robertsspaceindustries.com/community-hub/post/by-the-rivers-of-micro-tech-4oVDPGBQyxB3w
- Файл картинки в атласе: https://robertsspaceindustries.com/i/99f413a1c32ee5ad1b9ef20a4da144d8871dbc98/resize%281464%2C1464%2Cinside%2CJLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ31167tywEc2UJqhpHzKELabYiKfMFKYN8KdFNccnJQCsLLpvRrHuE93ySLXiq3xbENqJWxFSHKCCVaLJ26VQQk9FjzfhbpGx4MqfysQemk4MU%29/e79a8a39-f754-4f44-9a7e-e954259d8957.jpg
- Локальная копия: `atlas_36_microtech_river.jpg` (прислал Лёша) [агент]

[Картинка у источника: Река microTech](https://robertsspaceindustries.com/i/99f413a1c32ee5ad1b9ef20a4da144d8871dbc98/resize%281464%2C1464%2Cinside%2CJLypLpqVPBaNxs8FRN3D3vuTrjntZTaECi8ToQLLZiEgiUjcwEzuY511JgyJBk2nwU4KBWPC3t64FJzEsV4pZ31167tywEc2UJqhpHzKELabYiKfMFKYN8KdFNccnJQCsLLpvRrHuE93ySLXiq3xbENqJWxFSHKCCVaLJ26VQQk9FjzfhbpGx4MqfysQemk4MU%29/e79a8a39-f754-4f44-9a7e-e954259d8957.jpg)

### Авторы и заметки в конце атласа

- [Astra] К разделу 04: «Работы художников CIG · Luan Vetoreti, модули Rest Stop и Cairo Goodbrand, облик Seraphim. В галерее Archon собраны концепты и рендеры.» Ссылки атласа: https://illusivepixel.artstation.com/projects/3omByY, https://cairog.artstation.com/projects/rJe6KG, https://starcitizen.tools/Archon_Base (страницы ArtStation закрыты сетью среды, работы художников оттуда не скачаны; концепт и серая модель Archon лежат у нас как кадры 17 и 18 [агент]).
- [Astra] «Пункт 10 из записки Лёши относится к терминологии. Вода — одна из производственных цепочек.»
- [Astra] «Визуальный разбор по поиску изображений и страницам источников. Кадры относятся к разным версиям. Виды моделей представлены изображениями, без файлов 3D. Изображения и материалы принадлежат соответствующим правообладателям. Отображение каждого внешнего файла отдельно не подтверждено.»

### Что атлас добавляет к ПВ-037 [агент]

- **Лестница масштаба.** Мысль Astra «человек, корабль, станция и планета работают как последовательные ориентиры» совпадает с разделом 7 части А (как передают масштаб) и даёт простой тест для каждой сцены MVP: видны ли в кадре хотя бы два соседних ориентира.
- **Станция на двух стадиях.** Пара Archon «концепт и серая геометрия» — образец того, что проверять в greybox первым: док, главная ось, рабочие секции, до материалов. Оба кадра лежат у нас (17 и 18).
- **Новые темы, которых не было в 68 кадрах:** диспетчерское место (HUR-L1, Nautilus), Levski как город переработки снаружи, Pyro как облик фронтира, Mantis и ком-массив как видимые объекты риска, медкойка как второе возвращение. Все эти кадры теперь лежат у нас (HUR-L1 — замена от Лёши).
- **Оговорки Astra сохраняем как правила чтения:** изготовитель SC не задаёт механику верстака Cascade; уровень безопасности Grim HEX для нас задаётся отдельно; положение камеры Cascade держат правила BODY (игрок действует только через тело персонажа); время пути задаёт Cascade; схема аренды койки — решение Cascade.

