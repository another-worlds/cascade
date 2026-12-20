# Star Citizen: полный цикл перевозки груза между двумя станциями

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/cargo-loop/research/2026-12-16-star-citizen-hauling.md`. Research notes behind ПВ-020. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Star Citizen: полный цикл перевозки груза между двумя станциями (полный текст)

Исследование для Cascade. Дата: 2026-12-16. Все факты взяты со страниц, которые были реально открыты (WebFetch) 2026-12-16; ссылки и даты в таблице источников в конце.

Пометки веса:
- **[CIG]** слова разработчиков (патчноуты, comm-link, Monthly Report, Q&A). Оригиналы comm-link на robertsspaceindustries.com рендерятся скриптом и не читаются; поэтому часть текстов CIG прочитана через архив comm-link на вики starcitizen.tools. Такие места помечены **[CIG через вики]**: это текст CIG, но копию сделало сообщество.
- **[вики]** starcitizen.tools (сообщество; патчноуты на вики пересказывают официальные).
- **[обзор]** пресса и гайд-сайты (MassivelyOP, Neowin, MMOBomb, The Impound, timesaver.gg, ggwtb, tribality, expcarry, pupuweb).
- **[игроки]** блоги, Spectrum-треды, цитаты игроков.
- **[вывод]** мой вывод, а не факт из источника.
- **[не проверено]** не нашёл открытой страницы с подтверждением.

---

## 1. Краткая сводка

1. **Груз физический с 3.24 (релиз 2024-08-29).** Ящики есть в мире: со склада станции они поднимаются грузовым лифтом (freight elevator) в ангар, игрок переносит их на грид корабля тяговым лучом, на месте назначения ставит на лифт и опускает. Невидимых трюмов больше нет. [вики, патчноуты 3.24.0]
2. **Работу дают корпорации-перевозчики через Contract Manager в мобигласе:** Covalex Shipping, Ling Family Hauling, Red Wind Linehaul; с 4.4 ещё Dead Saints (нелегальные заказы). У каждой своя репутация, лестница рангов Trainee → Rookie → Junior → Member → Experienced → Senior → Master. [вики 4.4.0; обзор timesaver.gg, The Impound]
3. **Три формы маршрута:** A→B, «много точек → одна», «одна → много». Размеры заказа: Small / Medium (Supply) / Large / Bulk. Ранг ограничивает размер ящика: на малом заказе до 4 SCU, на среднем до 8–16 SCU, на балке без ограничений. [вики 3.24.0, 4.4.0]
4. **С 4.4 (2025-11-19) есть межсистемные рейсы Stanton ↔ Pyro ↔ Nyx** с модификаторами Regular / Combat / Illegal, общим заказом для пати и частичной сдачей кнопкой Submit. [вики 4.4.0]
5. **Hull C (4608 SCU, ~887 т) грузится только у станций** на внешних погрузочных зонах. В 3.20 это была выдача ящиков через Cargo Services за ~5 минут после раскрытия «веретён» (spindles); сейчас это внешние грузовые лифты и ручная погрузка корабельными лучами. [вики 3.20.0, Hull C; обзор ggwtb 4.9]
6. **Ящики стандартизированы:** 1, 2, 4, 8, 16, 24, 32 SCU; 1 SCU = куб 1,25 м (1 м³ полезного объёма + 0,125 м стенки); 32 SCU = 10 × 2,5 × 2,5 м. [вики 3.20.0, SCU; CIG через вики Shipyard 2017; обзор expcarry]
7. **Автопогрузка платная** (за aUEC при покупке товара в commodity kiosk, корабль недоступен, пока идёт погрузка, прогресс виден на ASOP). Хроническая проблема: в 4.9–4.10 игроки и гайды пишут, что автопогрузка сломана или теряет 30–50 SCU в конце. [вики 3.24.0; обзор timesaver.gg, ggwtb]
8. **Главная боль:** лифты и пропадающий груз. CIG признаёт это годами: Monthly Report (ноябрь–декабрь 2025) называет лифты «major issues»; в августе 2026 описан race condition, который оставлял миссии без груза; к 5.0 (PTU, ноябрь 2026) снова «борьба с непослушными лифтами». [CIG через вики; обзор The Impound, MassivelyOP]
9. **Что хвалят:** физичность, общие миссии в группе, щедрые таймеры (5+ часов), склад как постоянное хранилище, крупные выплаты на Hull C (0,8–1,7 млн aUEC за контракт в 4.9). [игроки scopique; обзор ggwtb]
10. **Что ругают:** поштучное «таскание коробок» лучом («Stacking boxes is not fun»), низкая оплата малых и средних рейсов (90 SCU ≈ 14k aUEC в PTU 3.24), задержки и ошибки лифтов, исчезающий груз. [игроки Spectrum, scopique]
11. **Груз игроков влияет на мир пока только через события.** Динамическая экономика Quantum/StarSim всё ещё «будет». На событии Second Life Resource Drive (4.2.1–4.3) суммарный SCU корпораций решил, какая из них получит станцию Pyro Gateway (Hurston, 337,1 млн SCU). [вики StarSim, Second Life Resource Drive]
12. **[вывод]** Ядро цикла в SC — «склад → лифт → грид корабля → квант → лифт → склад». Вся драматургия держится на физическом грузе, ограничениях ранга и риске в пути. Почти все жалобы касаются ручной работы, которая повторяется и масштабируется линейно (N ящиков = N действий), и ненадёжности инфраструктуры.

---

## 2. Шаги цикла

### Шаг 1. Получение работы (контракт) или решение торговать самому

**Контракты на перевозку (Hauling).**
- Вводные миссии открывают доступ: у Covalex это «Opportunity for Independent Cargo Hauler», у Red Wind «Red Wind Seeking New Haulers». Hauling-контракты можно делить с пати. [обзор The Impound, 26.10.2026, патч не указан]
- В 3.24.0 появилось три типа миссий (A to B, Multi to Single, Single to Multi) и три грейда: Small-Grade, Supply-Grade, Bulk-Grade. Старшие грейды закрыты репутацией и требуют вводной и малых миссий. Точки: прыжковые ворота, станции на низкой орбите (LEO), точки Лагранжа, города, распределительные центры, аванпосты по всему Stanton. [вики, 3.24.0]
- Лимит размера ящика зависит от грейда: Small-Grade до 4 SCU, Supply-Grade до 8 или до 16 SCU (в зависимости от миссии), Bulk без лимита. [вики, 3.24.0]
- Neowin: «The amount of cargo a player can accept depends on their field reputation», варианты генерируются процедурно, чтобы гонять игрока по системе. [обзор Neowin, 29.08.2024, 3.24]
- В 4.4.0 (2025-11-19) «Interstellar Hauling»: процедурные миссии между Stanton, Pyro и Nyx, общие для пати, с частичной сдачей через кнопку Submit. Типы те же (A-to-B, Single-to-Multi, Multi-to-Single), размеры Small / Medium / Large / Bulk. Фракции: Ling Family Hauling, Covalex Shipping, Red Wind Linehaul и Dead Saints (unlawful). Модификаторы сложности: Regular, Combat, Illegal. [вики, 4.4.0]
- Лестница рангов в 4.10 (по гайду): 0 Not Eligible; 1 Trainee (Extra Small, Direct); 2 Rookie (Small, Planetary); 3 Junior (Medium, Planetary); 4 Member (Interstellar, Solar); 5 Experienced (Large, медиум-ящики до 16 SCU); 6 Senior; 7 Master. Размеры: Extra Small до 10 SCU в 1-SCU ящиках; Small около 24 SCU в 4-SCU ящиках; Medium до 126 SCU, а с Experienced 200–600 SCU в 8/16-SCU ящиках; Large больше 600 SCU в 32-SCU ящиках. Дистанции: Direct, Planetary, Solar, Interstellar. [обзор timesaver.gg, 09.09.2026, 4.10.0; на самом сайте есть внутреннее противоречие по рангу Medium]
- У Red Wind раздельные треки репутации: hauling, courier и standing. [обзор The Impound, 26.10.2026]
- На ранге Member можно держать до 16 активных hauling-миссий; старшие ранги скрывают контракты младших. [обзор tribality, 4.8, без автора; источник слабый: в таблице кораблей есть ошибки]
- Миссия «Cargo Assist» (Covalex, Red Wind, UDM, Timely Delivery): найти обломки транспорта, достать ящик, довезти; в районе могут быть бандиты. [вики, 4.10.0, датамайн]
- **Brinks:** такого перевозчика в открытых источниках SC я не нашёл. [не проверено]

**Собственная торговля.**
- Торговля = купить товар (легальный или нелегальный, например SLAM) на терминале и продать в другой точке. Цены меняются «about every 8-10 minutes», обновления видны в Journal мобигласа. Стратегия: покупать при избытке, продавать при дефиците. [вики «Trading», правка 16.09.2026; описание частично устаревшее]
- В 4.0 (2024-12-19) экономика перебалансирована: манифесты, цены, типы ящиков, места продажи, эластичность цен; товары разбиты на hauling-грейды по размерам кораблей. «A Hull C full of WiDoW» остаётся возможным, но редким. Награды миссий переведены на принцип «effort vs reward» и в целом выросли. [вики, патчноуты 4.0.0]
- Дизайн 2013 года: экономика из «узлов» производства, цены от запаса, при дефиците узел поднимает цену и порождает миссии, NPC-перевозчики закрывают маршрут, если игроков нет. Это намерение, а не текущее состояние. [CIG через вики, comm-link «The Star Citizen Economy», 05.07.2013]

### Шаг 2. Получение груза: склад → грузовой лифт → корабль

- **Freight elevator (с 3.24.0).** Игрок физически грузит и выгружает между кораблём и ангаром, площадкой, гаражом или стыковочным шлюзом. Груз лежит в локальном инвентаре (складе) локации и выдаётся через грузовой лифт ангара; управление идёт через Freight Elevator Kiosk (FEK). Лифты есть в личных и staging-ангарах, на аванпостах, на свалках. [вики, 3.24.0]
- Груз миссии игрок запрашивает на FEK в точке забора, в том числе в ангаре члена пати, и груз появляется на лифте. [вики, 3.24.0]
- **Размеры лифтов:** Small 6×5×4 (120 SCU), Medium 8×7×4 (224 SCU), Large 16×14×4 (896 SCU), Extra large 20×14×4 (1120 SCU). [вики «Freight elevator», правка 14.10.2026]
- **Внешние грузовые лифты** на космических станциях всех трёх систем и в Levski появились в 4.4.0. [вики, 4.4.0; «Freight elevator»]
- Личный ангар инстансный, расположен в домашней локации, по размеру равен самому большому кораблю на аккаунте; в каждом есть ASOP, Item Bank, грузовой лифт и платформа корабельного лифта. [вики, 3.24.0; обзор Neowin]
- Опыт PTU 3.24 у игрока: лифт по умолчанию поднят, его нужно опустить, перетащить предметы из локальной панели (до 1120 SCU) и поднять: «Our items are all physicalized and ready to go». [игроки, блог scopique, PTU 3.24]
- 5.0 PTU (ноябрь 2026): CIG добавляет лифтам ошибки по конкретным предметам (контрабанда, ограничения миссии, неверный предмет, сбой stow/unstow), визуализацию прогресса для каждого предмета, лимиты на одну передачу и сдачу нескольких доставок разом. [обзор MassivelyOP, 27.11.2026, со ссылкой на форум CIG]

### Шаг 3. Погрузка на корабль: вручную или автопогрузка

**Вручную, лучом.**
- Ящики защёлкиваются на грид корабля, если подходят по габаритам. Малые и средние (Supply) ящики можно двигать одноручным и двуручным лучом. [вики, 3.24.0]
- Луч мульти-тула в 3.24 ограничен грузом до 24 SCU, у него уменьшен радиус; оба ручных луча стали медленнее. [вики, 3.24.0] Игрок жалуется, что лучи «nerfed in power, speed, and range», поэтому все садятся криво, лишь бы поближе к лифту. [игроки, scopique, 3.24 live]
- Инструменты 4.10: MaxLift Tractor Beam или луч-насадка к мульти-тулу; для ящиков до 32 SCU нужен корабельный луч или снаб. [обзор timesaver.gg] Костюм ATLS с лучом, лимит 32 SCU (ссылка на Q&A CIG по ATLS). [обзор expcarry, 09.09.2026]
- Hull C на 4.9: 32-SCU ящики грузят корабельными лучами (их четыре, S4, на дистанционных турелях). Порядок: 32 → 16 → 8 → 4 и меньше в конце. Q переключает режимы луча. [обзор ggwtb, 23.07.2026; вики Hull C]
- Порядок погрузки важен: последнюю доставку кладут глубже, тогда первые остаются доступными; груз, перекрывший проход, мешает экипажу. [обзор The Impound, 30.09.2026]

**Автопогрузка (платная).**
- В commodity kiosk можно купить товар в SCU-ящиках и за aUEC оплатить автоматическую погрузку на убранный корабль. Время зависит от количества и размера ящиков; пока идёт погрузка, корабль недоступен, прогресс показывает ASOP. [вики, 3.24.0]
- Конкретная цена и время автопогрузки (aUEC за SCU, секунд на ящик) в открытых источниках не нашлись. [не проверено]
- На PTU 3.24 автопогрузки ещё не было; игрок пишет, что запланированы платные стивидоры как «a trade off for convenience». [игроки, scopique]
- Отказы автопогрузки («Cargo Transfer Failed») на Titan и C1 в Area18 и Baijini. [обзор pupuweb, 06.02.2025]
- 4.9: «Autoload doesn't work», Hull C грузят вручную. [обзор ggwtb, 23.07.2026] 4.10: цитата игрока «because autoload is broken you'll lose 30–50 SCU at the very end and you'll get like 240k» при ~313k за рейс ~2500 SCU. [обзор timesaver.gg, 09.09.2026]
- Август 2026, CIG: Cargo ATC переставал отвечать на станциях Stanton, Nyx и Pyro, «leaving players unable to request a loading zone for automatic cargo loading». [обзор The Impound, 28.08.2026, пересказ comm-link CIG]

### Шаг 4. Полёт

- **Квантовый прыжок:** фазы разгона, крейсерская и торможение (крейсерская только на длинных маршрутах). Производительность драйва «unaffected by chassis or load», то есть масса груза на квант не влияет. Пример: Huracan (S2) разгоняется ~33,8 с на ~4,8 Гм, Allegro (S4) ~170,5 с на ~59,8 Гм. [вики, «Guide:Quantum travel mechanics», 4.10.0]
- Готовых времён «станция → станция» в открытых источниках не нашёл. [не проверено]
- **Межсистемный прыжок (с 4.0):** в режиме квантовой навигации пролететь AR-кольца, настроить корабль, удерживать ЛКМ, чтобы открыть jump point; туннель около 2 минут; столкновение со стенками даёт distortion-урон и выбрасывает далеко от выхода. [вики, 4.0.0]
- **Пираты и интердикция:** пираты ждут на известных квантовых линиях и останавливают корабли Quantum enforcement; «мягко мёртвый» корабль грабят лучом мульти-тула (крупный груз это долго); краденое сбывают в TDD или прячут на пиратском аванпосте вроде Grim HEX, пока не спадёт CrimeStat. Совет: брать стрелков и эскорт. [вики «Trading»]
- Совет гайда против интердикции: выйти из кванта на середине и прыгнуть под углом; при интердикции 100 % в щиты, бустом сорвать захват, сразу квант. [обзор tribality, 4.8, источник слабый]
- **Pyro против Stanton:** маршруты в Pyro требуют больше осторожности, эскорт съедает время второго игрока; межсистемные контракты добавляют время на каждый переход. [обзор The Impound] Грузоперевозки в Pyro называют ненадёжными. [обзор timesaver.gg]
- **Закон и контрабанда:** у 4.4 есть модификатор Illegal и фракция Dead Saints. [вики 4.4.0] Нелегальные доставки открываются после легальных для Red Wind (ISC «Illicit Delivery», 02.06.2022). [вики, список ISC] Дизайн 2017: груз на гриде «declared» в манифесте, вне грида не транслируется, это задел под контрабанду; незакреплённый груз смещается и бьётся при манёврах и входе в атмосферу. [CIG через вики, «The Shipyard – SCU and Cargo Capacity», 25.10.2017] В 5.0 PTU лифт выдаёт отдельную ошибку на контрабанду. [обзор MassivelyOP] Механика сканирования груза полицией в открытых источниках не описана. [не проверено]
- Вход на станции требует низкого crime rating (и в точке забора, и в точке сдачи). [вики «Contracts»]

### Шаг 5. Разгрузка и сдача

- Контракт завершается, когда выполнены все Deliver-цели на HUD и в мобигласе. [вики, 3.24.0]
- Опыт игрока: «I got paid when the cargo was successfully lowered on the recipient freight elevator.» [игроки, scopique, PTU 3.24]
- Процесс 4.8: поставить груз на грид лифта, выбрать «Unload Cargo»; контракт закрыт, когда лифт опустился и платформа очистилась. [обзор tribality]
- Частичная сдача: кнопка Submit (4.4). [вики] В 4.10.1 добавили проверку: если число точек забора и сдачи не совпадает, система выдаёт ошибку, а не создаёт неисполнимый контракт. [вики, 4.10.1]
- В 4.0 исправили баг, из-за которого полная оплата приходила без доставки всего груза. [вики, 4.0.0]

### Шаг 6. Оплата, штрафы, страховка

- Общее для контрактов: фиксированная выплата UEC плюс бонусы; некоторые проваливаются при смерти, у некоторых есть лимит времени. [вики «Contracts»]
- Таймеры щедрые: у простых миссий «5 hours or more», можно выполнять частями. [игроки, scopique, 3.24 live]
- Падение сервера (3.24.0) снимает миссии как брошенные, но без потери репутации. [вики, 3.24.0]
- Конкретные штрафы за повреждённый или потерянный груз и страховка груза в открытых источниках не найдены. [не проверено] [вывод] Похоже, наказание за провал сводится к неполученной оплате и потере вложенного (в торговле: купленного товара, например при краше 30k).
- Расходы рейса в 4.10: таймер и цена claim корабля растут со стоимостью корабля, ускорение ограничено 1/10 цены claim; топливо перебалансировано. [обзор timesaver.gg]

---

## 3. Корабли и контейнеры

### Стандарт SCU и ящики
- 1 SCU = 1 м³ груза + стенка 125 мм = куб 1,25 м; в 1 SCU 100 единиц товара; «Cargo Capacity» означает полезный объём под товар (Reclaimer переписали с 2500 на 360 SCU, «the space has gone nowhere»). [CIG через вики, Shipyard, 2017]
- В 3.20 систему размещения переписали под ящики 1, 2, 4, 8, 16, 24 и 32 SCU; ящик можно класть в нескольких ориентациях, чтобы обходить препятствия на гриде. [вики, 3.20.0]
- 16 SCU = 31,25 м³; 1 μSCU = 0,000001 SCU. [вики «SCU»] 32 SCU = 10 × 2,5 × 2,5 м. [обзор expcarry]
- Дизайн 2015: замковые плиты 0,5 × 1,0 м на полу трюма и на крышках ящиков (для штабелирования); активные светятся золотым, красный значит неисправность или незакреплённый груз; внутренние слоты ящика по 0,25 м (2-SCU ящик = 63 порта). [CIG через вики, «Design Notes – Cargo Interaction», 25.04.2015]

### Hull C
- 4608 SCU (144 ящика по 32 SCU); масса 886 930 кг; экипаж 2–4; 125 × 60 × 60 м (в скобках 90 × 35,5 × 25, вероятно в сложенном виде); макс. скорость 890 м/с, SCM 110 м/с; 4 корабельных луча S4; летает с 3.20.0 (2023-09-19); в игре около 15,7 млн aUEC (Lorville). [вики Hull C, правка 23.11.2026] Инфобокс указывает максимальный ящик 16 SCU, текст говорит 32: противоречие на самой вики.
- Концепция 2015: у всей серии Hull кабина, двигательный блок и телескопическое веретено. С грузом оно выдвинуто, пустым убрано ради скорости и манёвренности. Hull C/D/E разгружаются на автоматических орбитальных верфях. «a single load of cargo typically has more value than the ship itself». [CIG, comm-link 14661, 25.04.2015, прочитан на RSI]
- Q&A 2023: торговля только на четырёх LEO-станциях; центральное веретено не вращается, четыре турели-луча достают до любого ящика; сбросить груз для аварийной посадки нельзя; планируются глубокие грузовые миссии для больших кораблей. [CIG через вики, Q&A Hull C, 20.09.2023]
- Погрузка в 3.20: купить или продать в киоске → вызвать корабль → вызвать Cargo Services (как ATC) → получить погрузочную зону → долететь, остановиться, выдвинуть веретёна → ящики появляются на гридах примерно за **5 минут** → улететь, иначе предупреждение об эвакуаторе. Движение корабля или вход постороннего прерывают передачу. [вики, 3.20.0]
- В 3.24 у веретён и прикреплённого груза убрали SDF и щиты, сильно подняли прочность стоек. [вики, 3.24.0]
- 4.9: Hull C работает на «Loading Docks» с внешними грузовыми лифтами; брать только маршруты, где док есть с обеих сторон; ставить корабль гридом примерно наполовину над зоной. Время погрузки: ~150 SCU 3–5 мин; два средних контракта 5–8 мин; мелкие ящики 8–12 мин; крупная частичная загрузка 15–20 мин; почти полная загрузка 32-SCU ящиками 25–30 мин; выгрузка средней доставки ~10 мин. Выплаты 0,3–1,7 млн aUEC за контракт; пример сессии: 4,7 млн за 60–75 минут активной работы. Хранить Hull C с грузом нельзя: он появляется раскрытым и застревает в полу. [обзор ggwtb, 23.07.2026, 4.9]
- Ребаланс Hull (SCL «Lots of Ship Talk», ноябрь 2025): ёмкость Hull D и E режут, Hull C слегка правят под будущий физический грузовой рефактор; цифры D/E «far too high» для физической погрузки, «broke the loading environment». [обзор The Impound, 27.11.2025, пересказ стрима CIG] Hull B ушёл из whitebox в greybox. [CIG через вики, Monthly Report ноябрь–декабрь 2025]

### Другие грузовики (SCU)
По The Impound (страница без даты): Hull A 64 (внешние стойки, макс. ящик 16); C1 Spirit 64 (два 32-SCU); MSR 114; Freelancer MAX 120; Zeus Mk II CL 128; Constellation Taurus 174; RAFT 192 (ящики под корпусом, шесть по 32); Starlancer MAX 224 (часть объёма занимает отсек под технику); Hull B 512 (садится гружёным); M2 Hercules 522; Caterpillar 576 (отдельные отсеки, удобно для многоточечных маршрутов); C2 Hercules 696 (сквозная палуба через две рампы); Ironclad 2200 (рампа и крыша). [обзор The Impound] Tribality даёт для RAFT 96 и Zeus CL 64; это расходится с Impound, считаю tribality менее надёжным.
- C2 Hercules: 696 SCU, ящики до 32, масса 3 139 240 кг, 94 × 70 × 23 м, летает с 3.13.1, около 18,9 млн в игре. [вики C2]
- 4.0: Carrack открывает и закрывает грузовые подсы для внешней погрузки (функция неполная); исправлен баг Caterpillar, где ящики не защёлкивались на некоторые мостки. [вики, 4.0.0]
- **Масса и полёт:** в 4.0 значения массы снова заведены на все двигатели [вики, 4.0.0], но открытого источника о том, как масса груза меняет управляемость, я не нашёл. [не проверено] Дизайн 2017 говорит, что незакреплённый груз нарушает баланс и повышает расход топлива. [CIG через вики] Дизайн 2015 обещал UI манифеста с центром масс. [CIG через вики]

---

## 4. Изменения по версиям

| Версия / дата | Что изменилось в грузах | Вес |
|---|---|---|
| 3.13.1 | C2 Hercules летает | вики |
| 3.18 (2022–23) | «Cargo Refactor» (ISC «The Cargo Show», 03.11.2022; AMA в ноябре 2022); delivery-миссии как замена торговых | вики, CIG (AMA прочитать не удалось) |
| 3.20.0 (2023-09-19) | Hull C летает; Cargo Services и погрузочные зоны у LEO; ящики 1–32 SCU, ориентации на гриде | вики |
| 3.21.1 | Корабельный и транспортный луч (Tractor Beam T2) | вики |
| 3.23.0 (2024-05-10) | Переделаны мобиглас и Starmap (поиск, планирование маршрута); распределительные центры на Hurston и microTech; модульный Retaliator с грузовым модулем | вики |
| 3.23.1 (2024-05-16) | Про hauling-миссии на странице патча ничего нет; в задаче упомянуты «Hauling missions 3.23.1», но это не подтвердилось: миссии пришли в 3.24 | вики |
| 3.24.0 (2024-08-29) «Cargo Empires» | Физический груз, грузовые лифты, инстансные ангары, Item Banks, hauling-миссии трёх типов и грейдов, автопогрузка за aUEC, лимит луча мульти-тула 24 SCU, много грузовых кораблей в аренде | вики, обзор |
| 4.0.0 (2024-12-19) | Pyro и первые прыжковые ворота; ребаланс экономики и манифестов, hauling-грейды по кораблям, «effort vs reward»; исправлена оплата без полной доставки | вики |
| 4.2.1–4.3 (июль–сент. 2955 по игре) | Second Life Resource Drive: корпорации собирают SCU, победитель получает Pyro Gateway | вики |
| 4.4.0 (2025-11-19) | Nyx и Levski; Interstellar Hauling между тремя системами; Dead Saints и Illegal; внешние грузовые лифты на станциях | вики |
| Ноябрь 2025 (SCL) | Объявлено урезание Hull D/E под физический рефактор груза | обзор |
| 4.6.0 (2026-01-28) | Событие Levski «Clearing The Air» с транспортными миссиями (медицинские грузы, Alliance Aid из Nyx в Stanton); исправлено удаление груза с платформ после ошибок сервера | вики |
| 4.8.0 (2026-05-14) | Последний полный вайп aUEC | обзор timesaver.gg |
| 4.9 (июль 2026) | Автопогрузка не работает; правки лифтов и контейнеров | обзор ggwtb, MassivelyOP |
| Август 2026 | CIG «Improving the Live Experience»: исправлен race в Warehouse Manager (миссии без груза), блокировка «Transferring…», Cargo ATC не отвечал | обзор The Impound (пересказ CIG) |
| 4.10.0 (2026-08-26) / 4.10.1 (2026-09-16) | Распределение груза по точкам забора с весом по SCU; исправления недоспавна груза Covalex; ограничение числа предметов на платформе (сервер падал каскадом); событие Orison Relief Support | вики |
| 5.0 PTU (ноябрь–декабрь 2026; 4.11 переименован в 5.0) | Ошибки по предметам на лифтах (в т.ч. контрабанда), прогресс по каждому предмету, лимиты передачи, сдача нескольких доставок разом | обзор MassivelyOP |

Starlancer MAX, Spirit C1, MSR, Ironclad, RAFT: ёмкости см. раздел 3; версии, в которых они стали летать, в прочитанных страницах не указаны. [не проверено]

**Quantum / StarSim:** бэкенд симуляции на лёгких NPC «Quanta» (желания, работа, инвентарь), выбор игроков должен влиять на их работы и торговлю; страница говорит в будущем времени, то есть системы пока нет. [вики StarSim, 30.01.2026] Комментарий игрока 3.24: CIG позже планирует добавить спрос и предложение. [игроки, scopique]

**События снабжения:**
- Second Life Resource Drive (4.2.1–4.3): четыре мегакорпорации (Hurston, microTech, ArcCorp, Crusader), медь, вольфрам и корунд исчезли из киосков; hauling, защита, возврат украденного и добыча. Награды на порогах 85 / 311 / 777 / 1582 / 2826 SCU (личный вклад); итог: Hurston 337,1 млн SCU, станция Pyro Gateway перешла Hurston, скидка 5 % навсегда. [вики]
- 4.6 «Clearing The Air» (Levski) и 4.10.1 «Orison Relief Support» (медицина и йод из New Babbage и Port Tressler в Orison и Seraphim). [вики]

---

## 5. Образы (что смотреть)

Ссылки на страницы с изображениями и видео; картинки не скачивались. YouTube-страницы не открывались (лимит сервиса загрузки), ссылки и описания взяты из списка эпизодов на вики starcitizen.tools/Inside_Star_Citizen.

- **Концепт серии Hull (CIG, 2015):** https://robertsspaceindustries.com/comm-link/transmission/14661-A-Hull-For-Every-Job-The-MISC-Hull-Series — чертежи, виды спереди и сбоку, Hull C на земле и гружёный, сравнение масштабов, схема отсеков Hull E. Идея «веретена»: пустой корабль тонкий и быстрый, гружёный обрастает ящиками.
- **ISC «Cargo Embargo No Largo» (24.09.2020):** https://www.youtube.com/watch?v=sqibthjBwVY — грузовые палубы станций.
- **ISC «Out to Launch» (03.09.2020):** https://www.youtube.com/watch?v=nfzM4xtMnPM — экстерьеры грузовых палуб.
- **ISC «Labors of Hercules» (27.05.2021):** https://www.youtube.com/watch?v=9pzSi7Nwu78 — тур по Hercules Starlifter.
- **ISC «Report Purport» (23.09.2021):** https://www.youtube.com/watch?v=9gYBBb_FsCE — обновления Hull C.
- **ISC «A Space Odyssey» (02.12.2021):** https://www.youtube.com/watch?v=-ZoC9MlPFdg — финальный арт интерьера Hull C, лучи на технике.
- **ISC «Off Camera» (24.02.2022):** https://www.youtube.com/watch?v=J6dAvp2xqEI — интерьер Hull C.
- **ISC «Freight Mate» (25.11.2021):** https://www.youtube.com/watch?v=BNTSRI8TRW0 — представление Argo RAFT.
- **ISC «The Cargo Show» (03.11.2022):** https://www.youtube.com/watch?v=pSsWaTw4n8s — новый cargo refactor.
- **ISC «Illicit Delivery» (02.06.2022):** https://www.youtube.com/watch?v=r7KEb2ZlAgA — нелегальные доставки после легальных для Red Wind.
- **ISC «Nine Lives» (09.06.2022):** https://youtu.be/DZoFrhJauv4 — новый интерфейс торгового киоска.
- **ISC «Sweet Child of Mine» (22.10.2020):** https://www.youtube.com/watch?v=g2FhlSDG2Eg — летучие (volatile) типы груза.
- **ISC «Alpha 3.24 – Hangars and Freight»:** https://www.youtube.com/watch?v=pQUTUFYYqNA — ангары и грузовые лифты 3.24 (найдено поиском, страницу открыть не удалось).
- **Файл вики «External freight elevator.png»:** https://starcitizen.tools/File:External_freight_elevator.png — внешний грузовой лифт станции (найдено поиском, не открывал).
- [вывод] Кинематографичные точки цикла, которые сам SC показывает в этих материалах: выдвижение веретён Hull C у станции; лифт, поднимающий паллету в ангар; трюм Hercules со сквозными рампами; гриды с подсветкой замков (золото / красный из дизайна 2015); туннель прыжковых ворот (~2 мин, удары о стенки).

---

## 6. Критика и признания

**Игроки**
- «NEWS FLASH to CiG; Stacking Boxes is not fun and Player Inventory is a Trainwreck» (Arctemis, Spectrum, 16.09.2024): первый рейс с ящиками весёлый, дальше нет. Тред прочитан только по заголовку и сводке, Spectrum не отдаёт текст. [игроки]
- Блог scopique (3.24 PTU): 90 SCU за ~14k aUEC — «a pitiful sum»; ручная перегрузка множества мелких ящиков утомляет. [игроки]
- Блог scopique (3.24 live): hauling «probably work the best out of all of the updates, assuming we can get the cargo in place»; ящики иногда не появлялись на лифте LEO, «glitch out and vanish»; hover-dolly из раннего PTU убрали. Плюсы: склад как долговременное хранилище, передача груза между кораблями игроков через лифт, общие миссии на группу, таймеры 5+ часов. [игроки]
- В 4.10 у части серверов «not a single mission will spawn its cargo at any collection location»; автопогрузка теряет 30–50 SCU в конце. [игроки, цитаты в гайде timesaver.gg]
- Red Wind в 4.9 спавнит груз нестабильно, советуют проверить маленьким контрактом и сменить шард. [обзор ggwtb]

**CIG**
- Monthly Report ноябрь–декабрь 2025 (опубл. 21.01.2026): проблемы transit и freight elevator, о которых сообщали игроки, Player Experience и QA, названы «major issues», «many issues present». Отключённые курьерские миссии связаны со шкафчиками сдачи. Narrative поддержал «system-to-system hauling missions». [CIG через вики]
- Monthly Report июнь 2026 (опубл. 01.07.2026): чинят «problems with hangar and freight-elevator flow»; лифты совместимы со Starchitect; переписывают генерацию контрактов; Mission System переделан под гораздо больший масштаб. [CIG через вики]
- «Improving the Live Experience» (август 2026): race в Warehouse Manager «leaving hauling missions without their cargo»; блокировка платформы при многократном подъёме; признание «these decisions are not always right». [обзор The Impound, пересказ comm-link CIG]
- 5.0 PTU: MassivelyOP подписывает «Always the freight elevators» и «ongoing fight against unruly freight elevators». [обзор]
- Дизайнерская установка 2015: «making cargo sexy might seem like a difficult challenge», цель «maximum interaction directly with in-game objects». [CIG через вики]
- Обоснование ребаланса Hull D/E: большие объёмы «broke the loading environment». [обзор The Impound, пересказ SCL]
- Фраза «space trucking is boring» как цитата в открытых источниках не встретилась. [не проверено]

---

## 7. Цифры-ориентиры

| Что | Значение | Источник, версия |
|---|---|---|
| Лимит ящика по грейду | Small ≤ 4 SCU, Supply ≤ 8/16 SCU, Bulk без лимита | вики 3.24.0 |
| Объём заказа по рангу | XS ≤ 10, S ~24, M ≤ 126 / 200–600, L > 600 SCU | обзор timesaver.gg 4.10 |
| Лифты | 120 / 224 / 896 / 1120 SCU | вики |
| Луч мульти-тула | ≤ 24 SCU (3.24); ATLS и корабельные ≤ 32 SCU | вики 3.24.0; обзор expcarry |
| Hull C | 4608 SCU, 886 930 кг, 4 луча S4 | вики |
| Hull C, погрузка 3.20 | ~5 мин (ящики появляются сами) | вики 3.20.0 |
| Hull C, ручная погрузка 4.9 | 3–5 мин (~150 SCU) … 25–30 мин (почти полная) | обзор ggwtb |
| Выплата 3.24 PTU | 90 SCU ≈ 14k aUEC | игроки scopique |
| Выплата 4.9 Hull C | 0,3–1,7 млн за контракт; 4,7 млн за 60–75 мин | обзор ggwtb |
| Выплата 4.10, ~2500 SCU | ~313k (≈240k после потерь автопогрузки) | обзор timesaver.gg |
| Активные hauling-миссии (Member) | до 16 | обзор tribality 4.8 (слабый) |
| Таймер миссии | 5+ часов | игроки scopique 3.24 |
| Цена товаров обновляется | раз в 8–10 мин | вики Trading (может устареть) |
| Прыжковые ворота | ~2 мин туннель | вики 4.0.0 |
| Разгон кванта | 33,8 с (S2) … 170,5 с (S4); на массу груза не реагирует | вики 4.10.0 |
| Resource Drive | пороги 85 / 311 / 777 / 1582 / 2826 SCU | вики |
| Автопогрузка: цена и время | не найдено | — |
| Время «станция → станция» | не найдено | — |

---

## 8. Таблица источников

| Название | Кто | Опубликован | Прочитан | URL |
|---|---|---|---|---|
| Update: Star Citizen Alpha 3.24.0 | starcitizen.tools (по патчноутам CIG) | релиз 2024-08-29; правка 24.09.2026 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.0 |
| Star Citizen Alpha 3.23.0 | starcitizen.tools | релиз 2024-05-10 | 2026-12-16 | https://starcitizen.tools/Star_Citizen_Alpha_3.23.0 |
| Star Citizen Alpha 3.23.1 | starcitizen.tools | релиз 2024-05-16 | 2026-12-16 | https://starcitizen.tools/Star_Citizen_Alpha_3.23.1 |
| Star Citizen Alpha 3.20.0 | starcitizen.tools | релиз 2023-09-19 | 2026-12-16 | https://starcitizen.tools/Star_Citizen_Alpha_3.20.0 |
| Update: Star Citizen Alpha 4.0.0 | starcitizen.tools | релиз 2024-12-19 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 |
| Update: Star Citizen Alpha 4.4.0 | starcitizen.tools | релиз 2025-11-19 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.4.0 |
| Update: Star Citizen Alpha 4.6.0 | starcitizen.tools | релиз 2026-01-28 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.6.0 |
| Update: Star Citizen Alpha 4.10.1 | starcitizen.tools | релиз 2026-09-16 | 2026-12-16 | https://starcitizen.tools/Update:Star_Citizen_Alpha_4.10.1 |
| Contract | starcitizen.tools | правка 14.10.2026 | 2026-12-16 | https://starcitizen.tools/Contracts |
| Freight elevator | starcitizen.tools | правка 14.10.2026 | 2026-12-16 | https://starcitizen.tools/Freight_elevator |
| Hull C | starcitizen.tools | правка 23.11.2026 | 2026-12-16 | https://starcitizen.tools/Hull_C |
| Hull (series) (категория) | starcitizen.tools | правка 17.06.2026 | 2026-12-16 | https://starcitizen.tools/Hull_(series) |
| C2 Hercules Starlifter | starcitizen.tools | правка 25.10.2026 | 2026-12-16 | https://starcitizen.tools/C2_Hercules_Starlifter |
| Standard Cargo Unit | starcitizen.tools | правка 30.05.2026 | 2026-12-16 | https://starcitizen.tools/Standard_Cargo_Unit |
| Trading | starcitizen.tools | правка 16.09.2026 | 2026-12-16 | https://starcitizen.tools/Trading |
| Cargo Deck / Cargo Services | starcitizen.tools | правка 20.11.2025 | 2026-12-16 | https://starcitizen.tools/Cargo_Services |
| Cargo Assist | starcitizen.tools | правка 15.09.2026 | 2026-12-16 | https://starcitizen.tools/index.php?title=Cargo_Assist |
| Tractor beam | starcitizen.tools | правка 06.10.2026 | 2026-12-16 | https://starcitizen.tools/Tractor_beam |
| Guide: Quantum travel mechanics | starcitizen.tools | правка 30.09.2026 (4.10.0) | 2026-12-16 | https://starcitizen.tools/Guide:Quantum_travel_mechanics |
| StarSim / Quantum (game system) | starcitizen.tools | 30.01.2026 | 2026-12-16 | https://starcitizen.tools/Quantum_(game_system) |
| Second Life Resource Drive | starcitizen.tools | правка 25.10.2026 | 2026-12-16 | https://starcitizen.tools/Second_Life_Resource_Drive |
| Inside Star Citizen (список эпизодов) | starcitizen.tools | — | 2026-12-16 | https://starcitizen.tools/Inside_Star_Citizen |
| Design Notes – Cargo Interaction (comm-link 14677) | CIG, архив на starcitizen.tools | 25.04.2015 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction |
| The Shipyard – SCU and Cargo Capacity (16204) | CIG, архив на starcitizen.tools | 25.10.2017 | 2026-12-16 | https://starcitizen.tools/Comm-Link:The_Shipyard_-_SCU_and_Cargo_Capacity |
| The Star Citizen Economy (13128) | CIG, архив на starcitizen.tools | 05.07.2013 | 2026-12-16 | https://starcitizen.tools/Comm-Link%3AThe_Star_Citizen_Economy |
| Q&A – MISC Hull C | CIG, архив на starcitizen.tools | 20.09.2023 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Q%26A_-_MISC_Hull_C_-_2023-09-20 |
| Monthly Report – November & December 2025 | CIG, архив на starcitizen.tools | 21.01.2026 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_November_%26_December_2025 |
| Monthly Report – June 2026 | CIG, архив на starcitizen.tools | 01.07.2026 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2026 |
| A Hull For Every Job: The MISC Hull Series (14661) | CIG (RSI) | 25.04.2015 | 2026-12-16 | https://robertsspaceindustries.com/comm-link/transmission/14661-A-Hull-For-Every-Job-The-MISC-Hull-Series |
| NEWS FLASH to CiG; Stacking Boxes is not fun… (только сводка) | Arctemis, Spectrum | 16.09.2024 | 2026-12-16 | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/news-flash-to-cig-stacking-boxes-is-not-fun-and-pl |
| Star Citizen 3.24 PTU: Freight Operations | блог scopique | август 2024 (по URL 18.08.2024) | 2026-12-16 | https://scopique.github.io/scopique_blog/posts/2024/08/18/star-citizen-3-24-ptu-freight-operations/ |
| The 3.24 Live Experience | блог scopique | по URL 31.08.2024 | 2026-12-16 | https://scopique.github.io/scopique_blog/posts/2024/08/31/the-3-24-live-experience/ |
| Star Citizen Alpha 3.24 adds hauling missions… | Pulasthi Ariyasinghe, Neowin | 29.08.2024 | 2026-12-16 | https://www.neowin.net/news/star-citizen-alpha-334-adds-hauling-missions-instanced-personal-hangers-and-much-more/ |
| Time For Cargo 2.0… | QuintLyn Bowers, MMOBomb | 29.08.2024 | 2026-12-16 | https://www.mmobomb.com/news/star-citizen-latest-alpha-update-improves-cargo-trade-hauling |
| Star Citizen highlights alpha 5.0's … freight elevators | Chris Neal, MassivelyOP | 27.11.2026 | 2026-12-16 | https://massivelyop.com/2026/11/27/star-citizen-highlights-alpha-5-0s-mission-updates-vehicle-handling-tweaks-and-freight-elevators/ |
| Star Citizen's alpha 4.9 brings new missions… | Chris Neal, MassivelyOP | 16.07.2026 | 2026-12-16 | https://massivelyop.com/2026/07/16/star-citizens-alpha-4-9-brings-new-missions-a-new-fighter-craft-and-a-long-list-of-bug-fixes/ |
| Hull Series Cargo Rebalance | The Impound | 27.11.2025 | 2026-12-16 | https://theimpound.com/blogs/star-citizen-news/hull-series-cargo-rebalance-what-the-nerfs-mean-for-haulers |
| Improving the Live Experience | The Impound (пересказ CIG) | 28.08.2026 | 2026-12-16 | https://theimpound.com/es/blogs/star-citizen-news/improving-the-live-experience-star-citizen-update |
| Star Citizen Cargo Hauling: Contracts, Red Wind… | The Impound | 26.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-cargo-hauling-red-wind-guide |
| Star Citizen Cargo Capacity: Why SCU Is Only Half the Story | The Impound | 30.09.2026 | 2026-12-16 | https://theimpound.com/zh/blogs/guides/star-citizen-cargo-capacity-scu-containers-and-access |
| Cargo ships guide | The Impound | без даты | 2026-12-16 | https://theimpound.com/pages/cargo-ships-guide |
| Star Citizen Hauling Guide Alpha 4.10 | Sam Okonkwo, timesaver.gg (продаёт буст и валюту) | 09.09.2026 | 2026-12-16 | https://timesaver.gg/blog/star-citizen-hauling-guide-alpha-4-10 |
| Star Citizen 4.9 Hull C Cargo Hauling Guide | GGWTB Editorial | 23.07.2026 | 2026-12-16 | https://ggwtb.com/blog/star-citizen-4-9-hull-c-cargo-hauling-guide-make-millions-auec-without-autoload |
| Star Citizen 4.8 Covalex Cargo Hauling Guide | tribality (без автора) | изменён 16.11.2026 | 2026-12-16 | https://www.tribality.com/?p=37505 |
| Freight elevator, cargo, ATLS fixes | ExpCarry Editorial | 09.09.2026 | 2026-12-16 | https://expcarry.com/star-citizen-freight-elevator-cargo-atls-fixes |
| Why is cargo auto-loading failing | Alex Lim, pupuweb | 06.02.2025 | 2026-12-16 | https://pupuweb.com/why-is-cargo-auto-loading-failing-in-star-citizen |

---

## 9. Что не удалось прочитать

- **Comm-link на robertsspaceindustries.com** («Cargo Refactor AMA Recap» #18986, «Cargo Guide» #20040, «Alpha 3.24: Cargo Empires» #19985): страницы рендерятся скриптом, сервис загрузки видит только метаданные. Копии есть на api.star-citizen.wiki / star-citizen.wiki, но я их не открывал (зеркала).
- **Spectrum-треды** («All About Cargo – AMA» от JakeAcappella-CIG, 08.11.2022; «fix the price of the hauling mission please»; «3.24 PTU/LIVE feedback freight elevators»; «freight elevator issues and workarounds»): видны только заголовок и сводка.
- **YouTube ISC «Alpha 3.24 – Hangars and Freight»** (pQUTUFYYqNA): дважды лимит сервиса загрузки.
- **Reddit**: в выдаче только зеркала (psf.lt), не открывал.
- **Gamedeveloper.com** (пресс-релиз 3.24): по ссылке открывается список релизов без нужного текста.
- **Не найдено в открытых источниках:** цена и время автопогрузки, штрафы за потерю или повреждение груза, страховка груза, время квантового перелёта «станция → станция», механика сканирования груза полицией, точная оплата за SCU, версии, в которых стали летать Starlancer MAX, Spirit C1, MSR, Ironclad и RAFT.
