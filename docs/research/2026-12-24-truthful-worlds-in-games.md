# ПВ-056. Games and hard SF whose world reports itself: what works and what was abandoned (Игры и твёрдая фантастика, где мир сам сообщает о себе: что работает и что бросили)

Status: draft, 2026-12-24, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-056 (never changed, never reused) |
| Created | 2026-12-24 |
| Checked | 2026-12-24 |
| Next check | before signatures and marks go into the game, not later than 2027-03-24 |
| Kept by | the blueprint audit (branch `claude/2026-12-24-blueprint-audit`) |
| Domain | play (игра) |
| Also | look (облик), tech (техника) |
| Links | extends [ПВ-051](https://github.com/another-worlds/cascade/blob/d292a29b/docs/research/2026-12-23-world-from-a-drawing.md) (marks from a drawing), [ПВ-039](2026-12-20-sc-professions.md) (Star Citizen professions), [ПВ-003](2026-12-14-ambitious-space-games-risks.md) (risks, simulation cost) |

---

Пометки. Вес источника: [студия] слова разработчиков; [обзор] пресса; [игроки] форумы и гайды; [вики]; [данные] числа из файлов игры, которые разобрали фанаты. **[вывод]** наше мнение. **[догадка]** число без источника. **[не проверено]** видели только в выдаче поиска.

## Вопрос

Идея на проверке: у каждой вещи один набор настоящих свойств, и мир сообщает о них сам,
от детали до города. Кто в играх, симуляторах и твёрдой фантастике уже так делал, что
бросил или урезал и почему?

## Вывод в одну строку

Идею целиком не сделал никто, но её части работают; ломалась она не на правде, а в трёх
местах: игрок правду не замечал, город не успевал её считать, а чужая программа читала
её раньше прибора.

## Сводка

1. **Star Citizen — ближайший образец, и он смешанный.** Электромагнитный и тепловой
   след корабля складывается из блоков и нагрузки. Но числа самих блоков, поправка
   корпуса и заметность для радара вписаны как готовые данные (раздел 1).
2. **Правда становится игрой, когда игрок видит свой след и может его менять ценой.**
   Так в Elite и Hunt. Если след виден только в таблицах фанатов, игра непрозрачна
   (раздел 2).
3. **Правдивого сигнала мало, его должны заметить.** Factorio показывал верное состояние
   станка, но его «почти никто не замечал». Экологию BioShock вырезали: игрок её не
   видел (раздел 3).
4. **«Каждый житель по-настоящему» на масштабе города урезали.** SimCity убрал дом и
   работу у жителей, S.T.A.L.K.E.R. 2 сломался на памяти, Cities: Skylines II до сих пор
   борется с поиском пути (раздел 3).
5. **Ложные метки появляются поздно и из-за нехватки времени.** Жёлтую краску добавляют,
   когда на пробах люди теряются в плотной картинке (раздел 4).
6. **В сетевой игре правда живёт на сервере.** Клиент (программа у игрока) получает
   только то, что уже могли узнать глаза, уши и приборы персонажа (раздел 5).
7. **Поправка к «метка всегда правда» [вывод].** Игра не лжёт никогда. Но имя, накладная
   и транспондер — это слова хозяина, и хозяин может солгать. Тепло, масса и выхлоп
   солгать не могут. На этом зазоре стоят контрабанда, досмотр и маскировка (раздел 6).

## Разборы

### 1. Star Citizen: что считается, а что вписано

**Замысел.** В 2015 году студия обещала: включённый корабль никогда не бывает невидим;
всё, что берёт энергию, светится электромагнитно (EM); нагретое светится теплом (IR);
крупный и угловатый корпус заметнее радару (CS). Ещё там было правило мира: закон
требует держать не меньше положенной заметности, как ходовые огни, а тот, кто прячется,
привлекает полицию ([заметки 2015](https://starcitizen.tools/Comm-Link:Design_Notes_-_Electronic_Warfare)) [студия]. Это замысел; есть ли правило в игре,
мы не проверяли.

**Как считается сейчас.** Формулу студия не публикует. Мы посмотрели данные клиента
4.10.3 и код фанатов, который их разбирает.

| Канал | Откуда берётся | Что вписано готовым числом |
| --- | --- | --- |
| EM | сумма по блокам; у энергоустановки растёт с занятыми делениями энергии ([код](https://github.com/octfx/ScDataDumper/blob/HEAD/src/Services/Vehicle/EmissionAggregator.php)) [данные] | след каждого блока, поправка корпуса |
| IR | сумма по блокам × доля занятого охлаждения (тот же код) | то же |
| CS | три числа на корабль, по одному на ось; поле называется «Manual», то есть «вручную» ([код](https://github.com/octfx/ScDataDumper/blob/HEAD/src/DocumentTypes/VehicleDefinition.php)) [данные] | всё |

- Пример: у Cutlass Black EM 18 127 с щитами. Это ровно сумма: энергоустановка 11 640,
  радар 2400, охладители 2260, щит 1130, жизнеобеспечение 625, пушки 72 ([данные](https://api.star-citizen.wiki/api/v2/vehicles/cutlass-black)).
  У стелс-корабля Eclipse EM 4092, а на корпусе стоит поправка 0,6 сразу для всех трёх
  каналов ([данные](https://api.star-citizen.wiki/api/v2/vehicles/eclipse)).
- Наш замер по [списку кораблей](https://api.star-citizen.wiki/api/vehicles) [данные]: 198 записей, у 192 заметность для радара
  вписана вручную. Из 89 разных наборов у 35 поправка корпуса не равна 1.
- С размером числа связаны, но не строго: у числа по вертикали связь с площадью сверху
  около 0,83 (1 было бы полное совпадение). У трёх Hercules габариты одинаковые, а
  заметность разная: C2 — 0,73 от M2, A2 — 1,19 от M2, причём одинаково по всем трём
  осям. Похоже, форма даёт основу, а роль корабля — множитель **[вывод]**. Кто и как
  вписал числа, данные не говорят.
- По гайду игроков 2024 года радар берёт только самый сильный из трёх каналов минус шум
  вокруг ([гайд](https://doctrine.substack.com/p/star-citizen-radar-guide)) [игроки].

**Что переделали.** В 4.7 (25 марта 2026) радар перестал ловить форму корпуса сам:
теперь только после активного импульса. Мощность радара стала управлять помощью в
прицеливании ([4.7](https://starcitizen.tools/Star_Citizen_Alpha_4.7.0)) [вики]. По разбору игрока, на дальность обнаружения мощность
больше не влияет ([тест](https://www.starzen.space/t/alpha-4-7-important-radar-changes-that-will-change-your-gameplay-detailed-testing-pt-1/35866)) [игроки]. То есть связь «больше энергии — дальше вижу»
разорвали. Причин студии мы не нашли.

**Состояние внутри корабля.** С 4.5 (17 декабря 2025) блоки греются, изнашиваются,
горят. Сгоревший предохранитель виден и на экране инженера, и рукой в щитке ([4.5](https://starcitizen.tools/Star_Citizen_Alpha_4.5.0))
[вики]. Стелс-блоки снижают след, но быстрее изнашиваются ([руководство, копия](https://api.star-citizen.wiki/api/comm-links/20935))
[студия]. Это лучший кусок для нас: одно состояние видно и на экране, и в самой вещи.

**Груз: правило, ёмкость и метка — одно.** Вместимость корабля равна тому, что встаёт на
сетку; плита горит золотом, при беде красным ([заметки 2015](https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction)) [студия]. Груз на
сетке заявлен в накладной, груз мимо сетки — нет ([Cargo](https://starcitizen.tools/Cargo)) [вики].

**Знаки пришлось переделывать.** В 2022 году отдельная команда заново прошла все знаки
посадочных зон, чтобы люди не терялись ([июнь 2022](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022)) [студия]; в 3.19 в Лорвилль
добавили указатели ([3.19](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.19.0)) [вики]. Диспетчер там — автомат: в августе 2026
грузовой диспетчер переставал отвечать, и зону погрузки не выдавали ([наши
заметки](notes/cargo-loop/2026-12-16-star-citizen-hauling.md)) [обзор].

**Экономика.** Симуляция из лёгких жителей без тела (Quantum, теперь StarSim) — старое
обещание. На 30 января 2026 её страница вся в будущем времени ([StarSim](https://starcitizen.tools/Quantum_(game_system))) [вики]; в
декабре 2026 она всё ещё в плане к версии 1.0 ([план 1.0](https://starcitizen.tools/Update:Star_Citizen_Release_1.0)) [вики].

### 2. След и датчики: где правда весёлая, а где мутная

| Игра | Что сделано | Весело или мутно, почему **[вывод]** |
| --- | --- | --- |
| Elite Dangerous | След — излучаемое тепло плюс EM; закрыл заслонки, стал тихим, но греешься и теряешь щит. На приборе волна: спокойная или рваная ([руководство](https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-GAME-MANUAL.pdf)) [студия] | Весело: видно, понятно, есть цена. Точные пороги неизвестны, игроки спорят о 19 % и 500 м ([тема](https://steamcommunity.com/app/359320/discussions/0/3288067088092896725)) [игроки] |
| Hunt: Showdown | Каждый звук от настоящего источника: «There is no fake»; вспорхнули вороны — рядом игрок ([интервью](https://blog.playstation.com/?p=221483)) [студия] | Весело: слышат все одинаково, учиться не надо |
| Nebulous: Fleet Command | Можно идти «холодным», выключив системы; корабли в плотном строю вместе дают больший след ([Steam](https://store.steampowered.com/app/887570/NEBULOUS_Fleet_Command/)) [студия] | Весело, но это игра для любителей: угадывать следы и глушить врага ([PC Gamer](https://pcgamer.com/dip-into-hardcore-space-combat-tactics-in-nebulous-fleet-command)) [обзор] |
| Objects in Space | Почти каждый блок излучает; торпеда идёт на след, выключил блоки — потеряла ([обзор](https://www.gamereactor.eu/objects-in-space-preview/)) [обзор] | Понятно: одна причина, одно следствие |
| EVE Online, след | Радиус следа — число корабля; двигатель рывка даёт +500 %, щитовые модули прибавляют ([вики](https://wiki.eveuniversity.org/Signature_radius)) [вики] | Честный размен: быстрее значит заметнее |

**EVE и бесплатная разведка.** В местном чате видно всех, кто вошёл в систему. 12 июля
2019 студия это выключила в нулевых секторах: чат стал показывать только тех, кто
заговорил ([объявление](https://www.eveonline.com/news/view/nullsec-local-blackout-in-effect)) [студия]. Через 66 дней вернула. По её словам, сильнее
всего досталось подозреваемым в ботоводстве ([итог](https://www.eveonline.com/news/view/2019-09-16-nullsec-blackout-concludes)) [студия]. В те же недели число
игроков упало до самого низкого с 2006 года; связь вероятна, но не доказана ([PC
Gamer](https://pcgamer.com/after-2-months-of-dangerous-surprises-eve-online-is-calming-down)) [обзор].

**Урок [вывод].** Одно и то же «знать всё» и «не знать ничего» убирает игру. Работает
середина: сначала «что-то есть», потом «это грузовик», потом «вот его трюм». За каждый
шаг платят временем, прибором или собственной заметностью.

### 3. Живые миры: что считали честно и чем кончилось

| Игра | Что хотели | Что вышло и почему |
| --- | --- | --- |
| SimCity 2013 | Каждый житель, машина и порция воды — отдельный агент ([PC Gamer](https://www.pcgamer.com/simcity-inside-the-glassbox-engine)) [студия через прессу] | Город пришлось сделать маленьким ради точности ([размер](https://pcgamer.com/sim-city-size-restriction-explained)). Постоянный дом и работу у жителей убрали: дорого, а игра богаче не стала ([Либранде](https://www.pcgamer.com/2013/03/14/simcity-traffic-patc/)) [студия] |
| SimCity, число жителей | Табличка с населением | Завышена: при 200 000 на экране считалось около 20 000 ([проверка](https://www.pcgamer.com/simcity-tested-offline-play-phantom-sims/)) [обзор]. Игроки приняли это за обман |
| Cities: Skylines II | Город без предела жителей ([PC Gamer](https://pcgamer.com/cities-skylines-2-has-no-cap-on-the-number-of-people-it-can-track-and-its-basically-the-matrix)) [обзор] | В 2024 году хозяйство переделали: было непрозрачно, слишком много «невидимых» подпорок. Трудоёмкость товара перестали вычислять и **вписали числом**, чтобы игра была предсказуемой ([дневник](https://colossalorder.fi/news/economy-2-development-diary-1/)) [студия]. В сентябре 2026 поиск пути всё ещё главная нагрузка на процессор ([PCGH](https://www.pcgameshardware.de/Cities-Skylines-2-Spiel-74219/News/Update-Leistungsprobleme-Wegfindung-1552963/)) [обзор] |
| S.T.A.L.K.E.R. 2 | Зона живёт сама и вдали от игрока | Перед выходом урезали ради памяти, и мир перестал жить вне взгляда ([ПВ-003](2026-12-14-ambitious-space-games-risks.md)). Через месяц патч 1.1 вернул жизнь вне взгляда: люди идут к целям и без игрока ([PC Gamer](https://www.pcgamer.com/games/fps/stalker-2-revives-a-life-with-a-mondo-huge-110-gb-christmas-patch-that-marks-the-games-first-major-update/)) |
| Oblivion | Жители сами решают, как утолить нужду | Поведение нарочно ослабили: зависимые убивали торговца раньше, чем до него доходил игрок ([GamesBeat](https://gamesbeat.com/dimming-the-radiant-ai-in-oblivion/)) [студия через прессу] |
| Watch Dogs: Legion | У каждого прохожего имя, работа, распорядок | Держится: людей собирают по правилам, запоминают, распорядок придумывают по ходу. Цена — разметка всего мира и долгая настройка ([Ubisoft](https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london)) [студия] |
| BioShock, Ultima Online | Живая экология | Вырезали: игроки её не заметили. Автор RimWorld: то, что не попало в голову игрока, ничего не стоит ([статья](https://tynansylvester.com/2013/06/the-simulation-dream/)) [студия] |
| Factorio | Станок сам говорит, почему стоит | Верный статус был в подсказке, его «почти никто не замечал». Добавили цветной огонёк ([FFF 363](https://www.factorio.com/blog/post/fff-363)) [студия] |

**Урок о цене [вывод].** Полностью считают то, что рядом и чего касается игрок. Дальше
считают партиями: поток, запас, срок. Главное, чтобы две картины сходились: сколько
груза ушло в партию, столько и вышло. Табличка «население 200 000» честна, если
подписано, что это расчёт. Dwarf Fortress и Stellaris разобраны в [ПВ-003](2026-12-14-ambitious-space-games-risks.md), раздел
6.

### 4. Метки внутри мира: где правда вредит красоте и игре

- **Краска ради игрока.** В Assassin's Creed Shadows её не было, пока люди не стали
  теряться на пробах: среда слишком густая ([GamesRadar](https://www.gamesradar.com/games/assassin-s-creed/assassins-creed-shadows-director-says-the-dreaded-yellow-paint-was-only-added-because-players-were-really-struggling-in-playtests)) [студия]. В «Ведьмаке 4»
  считают её одним из инструментов; беда, когда она тянет весь уровень
  ([GamesRadar](https://www.gamesradar.com/games/the-witcher-4-design-lead-says-the-problem-with-yellow-paint-in-games-is-subtlety-someone-went-into-this-specific-spot-and-painted-a-yellow-line-at-that-point-its-not-necessarily-believable)) [студия].
- **Без краски дороже.** Глава Arkane Lyon называет это «a choice and an investment». Но
  и в Deathloop одно окно пришлось красить красным, ставить прожектор и пандус
  ([GamesRadar](https://gamesradar.com/deathloop-and-dishonored-developers-reveal-the-effort-they-go-to-guide-players-without-using-that-immersion-breaking-yellow-paint)) [студия].
- **Прибор с ценой.** В Alien: Isolation датчик движения размывает всё вокруг: даёт
  сведения и тут же отнимает обзор ([TechRadar](https://techradar.com/news/gaming/the-technology-of-fear-how-alien-isolation-will-scare-you-back-to-the-1970s-1267946)) [студия].
- **Машина сама о себе говорит.** В Pacific Drive починка сначала была в меню. Её
  вынесли в мир, чтобы человек привязался к машине ([разбор](https://www.gamedeveloper.com/business/how-pacific-drive-uses-a-diegetic-ui-to-help-players-fall-in-love-with-a-car-)) [студия]. Причуды
  машины — правила «если — то», например поворот руля гасит фары; сочетания, которые
  ломают игру, запрещены ([разбор](https://www.gamedeveloper.com/design/did-you-know-the-car-in-pacific-drive-has-a-soul-)) [студия].
- **Правдивая помеха злит.** В Hardspace: Shipbreaker закрыли точки реза щитками.
  Правдоподобно, но «Players hated it», и щитки убрали ([разбор](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)) [студия].

**Где правдивая метка вредит [вывод].** Первое: густая сцена, где меток столько же,
сколько в жизни, и нужная тонет. Второе: развязка сюжета, которую выдаёт честная
табличка. Третье: обязательный путь игрока, если жителю он не нужен. Лечится не ложью, а
светом, уборкой лишнего и сменой планировки. Mirror's Edge и Dead Space разобраны в
[ПВ-051](https://github.com/another-worlds/cascade/blob/d292a29b/docs/research/2026-12-23-world-from-a-drawing.md).

### 5. Сеть: какую правду нельзя отдавать клиенту

- **Сервер молчит о том, чего не видно.** В VALORANT позицию врага за стеной клиенту не
  шлют, и читать нечего. Первая проба съедала 50 % времени сервера, сейчас меньше 2 %, а
  сеть даже разгрузилась. Делали с самого начала проекта; звук и состояние вещи после
  тумана пришлось сшивать отдельно ([Riot](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war)) [студия].
- **Шифр не спасает.** В Escape from Tarkov данные рейда перехватывали и рисовали чужой
  «радар». Шифрование пакетов исследователи вскрыли за несколько часов; через три дня
  его усилили ([разбор](https://secret.club/2020/06/19/battleye-packet-encryption.html)) [обзор]. В 2023 году блогер с читом для наблюдения заявил,
  что читеры были в 60 % его рейдов ([пересказ](https://www.gamepressure.com/newsroom/escape-from-tarkov-destroyed-by-cheaters-players-fed-up/z35194)) [игроки].
- **EVE делит космос на клетки.** Видишь тех, кто в одной клетке с тобой. В 2015 году
  клетку расширили с 250 до 8000 км, чтобы вместить большие станции ([CCP](https://www.eveonline.com/news/view/grid-sizes-you))
  [студия]. Дальше работает сканер по запросу, до 14,3 а. е.; часть кораблей разведки он
  не видит ([вики](https://wiki.eveuniversity.org/Directional_scanner)) [вики].
- **Всё, что лежит в клиенте, прочтут.** Наш замер из раздела 1 сделан по открытой базе
  фанатов: след, груз, блоки каждого корабля. Значит, секретом может быть только
  состояние на сервере, а не свойства модели **[вывод]**.

**Кто читает чужой груз.** В EVE сканер груза показывает добычу, и налётчики бьют тех,
чей груз окупит потерю их кораблей ([форум](https://forums.eveonline.com/t/current-state-of-suicide-ganking/431185.md)) [игроки]. Один из ответов студии — не
запрет, а исключение как свойство корабля: в 2024 году два корабля получили «immune to
all cargo scanners» ([Revenant](https://www.eveonline.com/news/view/revenant-expansion-notes)) [студия]. В Star Citizen сканирование длится
секунды и зависит от сканера и защиты цели; глушилки и подмена накладной описаны в
будущем времени ([Cargo](https://starcitizen.tools/Cargo)) [вики].

### 6. Твёрдая фантастика: что берём из условностей

- **«В космосе не спрячешься».** Автор Children of a Dead Earth очень хотел скрытность и
  отказался: выхлоп виден через всю систему, радиаторы — за десятки миллионов
  километров. Главный его вывод: вопрос не «видно или нет», а как близко подойдёшь.
  Прятать можно под поверхностью и **среди торговых кораблей** ([блог](https://childrenofadeadearth.wordpress.com/2016/07/12/stealth-in-space/)) [студия].
- **Три расстояния.** Atomic Rockets разделяет: заметил, опознал, взял на прицел; каждое
  следующее ближе. Активный радар при этом кричит «я здесь» ([Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php))
  [обзор]. Это почти готовая лестница для игры.
- **The Expanse.** Герои меняют код транспондера (маяка с именем) и называют корабль
  «Росинант», чтобы скрыть его военное прошлое ([список серий](https://en.wikipedia.org/wiki/List_of_The_Expanse_episodes)) [вики]. Что корабль
  узнают по выхлопу даже без маяка, мы помним, но страницы не открыли **[не
  проверено]**.

**Урок [вывод].** Есть два рода сообщений. Следствие (тепло, выхлоп, масса, вмятина)
врать не может. Заявление (имя, накладная, цвет компании) может врать, но это поступок
живого хозяина, у него есть цена, и следствие его выдаёт.

## Паттерны

| Приём | Где работает | Почему | Цена |
| --- | --- | --- | --- |
| След складывается из блоков и нагрузки | [SC](https://api.star-citizen.wiki/api/v2/vehicles/cutlass-black), [Nebulous](https://store.steampowered.com/app/887570/NEBULOUS_Fleet_Command/) | сменил блок или режим — изменился след | дёшево: сумма по списку |
| Свой след видно на приборе | [Elite](https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-GAME-MANUAL.pdf) | можно управлять, а не гадать | одна шкала в кабине |
| Скрытность с платой | Elite, [EVE](https://wiki.eveuniversity.org/Signature_radius) | выбор, а не кнопка | настройка чисел |
| Лестница: есть — кто — что внутри | Elite, [Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php) | правда по частям, есть чем заняться разведчику | три порога на датчик |
| Звук только от настоящей причины | [Hunt](https://blog.playstation.com/?p=221483) | слышат все, учить не надо | дисциплина звуковиков |
| Сетка груза = правило = метка | [SC](https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction) | одно место правды | корпус строят под сетку |
| Одно состояние в вещи, лампе и на экране | [SC 4.5](https://starcitizen.tools/Star_Citizen_Alpha_4.5.0), [Factorio](https://www.factorio.com/blog/post/fff-363) | заметят хоть где-то | огонёк на каждой модели |
| Житель собирается по правилам и запоминается | [Legion](https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london) | распорядок готов тогда, когда нужен | долгая настройка |
| Сервер шлёт только видимое | [VALORANT](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) | красть нечего | закладывать с начала |

## Антипаттерны

| Приём | Где пробовали | Чем кончилось | Почему |
| --- | --- | --- | --- |
| Каждый житель как агент | [SimCity](https://www.pcgamer.com/2013/03/14/simcity-traffic-patc/) | маленький город, пробки, урезанные жители | цена растёт с городом, интерес нет |
| Витрина вместо счёта | [SimCity](https://www.pcgamer.com/simcity-tested-offline-play-phantom-sims/) | скандал | число выдали за правду |
| Невидимые подпорки в хозяйстве | [Cities II](https://colossalorder.fi/news/economy-2-development-diary-1/) | переделка через 8 месяцев | игрок не видит причин |
| Глубина, которую не замечают | [BioShock, Ultima](https://tynansylvester.com/2013/06/the-simulation-dream/) | вырезали | нет канала до игрока |
| Код вместо имени | сканер руды в SC, [ПВ-039](2026-12-20-sc-professions.md) | главная жалоба: таблицы и деление в уме | правда есть, языка нет |
| Полная свобода жителей рядом с сюжетом | [Oblivion](https://gamesbeat.com/dimming-the-radiant-ai-in-oblivion/) | ослабили | ломали задания |
| Урезать симуляцию перед выходом | S.T.A.L.K.E.R. 2, [ПВ-003](2026-12-14-ambitious-space-games-risks.md) | обещанного не было месяц | бюджет памяти не задан заранее |
| Знаки в конце | [SC, 2022](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022) | переделка всех зон | план людей не был источником |
| Отдать клиенту всё и зашифровать | [Tarkov](https://secret.club/2020/06/19/battleye-packet-encryption.html) | вскрыли за часы | ключ лежит у того же клиента |
| Резко отнять привычное знание | [EVE](https://www.eveonline.com/news/view/2019-09-16-nullsec-blackout-concludes) | вернули через 66 дней | взамен не дали прибора |

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Первичные числа вписываем только на уровне детали: масса, мощность, тепло, размер. Выше — только сумма | честно и дёшево; ручной остаётся одна строка на деталь | SC, раздел 1 | паспорт вещи, расчёт следа | предложено |
| Поправка корпуса только с причиной в мире: покрытие, экран, форма | у SC множитель без видимой причины | раздел 1 | паспорт корпуса | предложено |
| Два рода меток: следствие и заявление. Врать может только заявление, и только по воле хозяина | правда мира плюс контрабанда и маскировка | раздел 6 | правило метки, транспондер, накладная | предложено |
| Лестница узнавания: есть — тип — имя — содержимое | убирает «знаю всё» и «не знаю ничего» | Elite, Atomic Rockets, EVE | датчики, диспетчер, охрана | предложено |
| Свой след на приборе в кабине | игрок управляет, а не гадает | Elite | вездеход и корабль | предложено |
| Законный минимум заметности у станции, как ходовые огни | тёмный корабль сам становится знаком | SC, 2015 | правила порта, поток кораблей | предложено |
| Каждый сигнал словом и причиной: «Насос 2: нет питания», а код рядом мелко | жалоба № 1 на сканер SC | ПВ-039, Factorio | коды и самодиагностика | предложено |
| Вдали партии, рядом вещи; суммы сходятся | город по силам | раздел 3 | потоки кораблей и груза | предложено |
| «Что положено знать» решает ядро, даже без сети | потом не переделывать | VALORANT | ядро отдаёт экрану готовое знание, а не весь мир | предложено |

## Что не берём

| Что | Почему |
| --- | --- |
| Заметность корпуса числом «на глаз» и точный расчёт радара по форме | первое снова рисует метку руками, второе дорого и незаметно; хватит трёх площадей силуэта из модели **[вывод]** |
| Каждый житель города отдельно | SimCity, Cities II, S.T.A.L.K.E.R. 2 |
| Полная невидимость | против физики и против игры охраны и диспетчера |
| Бесплатный список всех, кто рядом | как местный чат EVE: разведка теряет смысл |
| Краска для игрока без хозяина | ПВ-051; вместо неё свет, планировка, уборка лишнего |
| Полный груз чужого корабля всем вокруг | подарок грабителю; только прибор, время и риск |

## Открытые вопросы

1. Кто в мире имеет право читать накладную: диспетчер, охрана, любой с прибором? Это
   решает Алекс: от этого зависит, насколько опасен фронтир.
2. Можно ли игроку врать транспондером с первой версии, или сначала только правда?
3. Сколько меток выдерживает сцена, пока нужная не тонет? Источника нет, нужна проба на
   людях.
4. Почему Star Citizen отвязал дальность радара от мощности? Слов студии не нашли.
5. Хватит ли трёх площадей силуэта, чтобы след казался честным? Проверяется на бумаге.

## Источники

Все открыты 2026-12-24. «Нужные места» — читали строки по теме, не всю страницу. «Через
выдержку» — страницу читал инструмент и вернул пересказ с цитатами.

| Источник | Автор или студия | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Замысел: Electronic Warfare; Cargo Interaction | CIG, копия на вики | 29.08.2015; 25.04.2015 | через выдержку | [след](https://starcitizen.tools/Comm-Link:Design_Notes_-_Electronic_Warfare), [груз](https://starcitizen.tools/Comm-Link:Design_Notes_-_Cargo_Interaction) |
| Данные кораблей 4.10.3 и код их разбора | Star Citizen Wiki API; octfx | 2026 | данные; код частично | [данные](https://api.star-citizen.wiki/api/vehicles), [код](https://github.com/octfx/ScDataDumper) |
| Engineering Guide; Monthly Report, June 2022 | CIG, копии | 2025; 2022 | частично; через выдержку | [инженерия](https://api.star-citizen.wiki/api/comm-links/20935), [отчёт](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022) |
| Alpha 4.5.0; 4.7.0; 3.19.0 | вики, заметки CIG | 17.12.2025; 25.03.2026; 2023 | через выдержку | [4.5](https://starcitizen.tools/Star_Citizen_Alpha_4.5.0), [4.7](https://starcitizen.tools/Star_Citizen_Alpha_4.7.0), [3.19](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.19.0) |
| StarSim; Release 1.0; Cargo | вики | правки 30.01, 18.12 и 07.12.2026 | через выдержку | [StarSim](https://starcitizen.tools/Quantum_(game_system)), [1.0](https://starcitizen.tools/Update:Star_Citizen_Release_1.0), [Cargo](https://starcitizen.tools/Cargo) |
| Радар: гайд; тест 4.7 | doctrine; StarZen | 13.03.2024; 08.04.2026 | через выдержку | [гайд](https://doctrine.substack.com/p/star-citizen-radar-guide), [тест](https://www.starzen.space/t/alpha-4-7-important-radar-changes-that-will-change-your-gameplay-detailed-testing-pt-1/35866) |
| Elite Dangerous, руководство | Frontier | дата не указана | нужные разделы | [ссылка](https://hosting.zaonce.net/elite/website/assets/ELITE-DANGEROUS-GAME-MANUAL.pdf) |
| Heat signature, тема Steam | игроки | — | через выдержку | [ссылка](https://steamcommunity.com/app/359320/discussions/0/3288067088092896725) |
| Listen Closely (Hunt) | Crytek, PlayStation Blog | 17.02.2020 | нужные места | [ссылка](https://blog.playstation.com/?p=221483) |
| Nebulous: Steam; превью | Eridanus; PC Gamer | —; 19.02.2022 | нужные места | [Steam](https://store.steampowered.com/app/887570/NEBULOUS_Fleet_Command/), [PC Gamer](https://pcgamer.com/dip-into-hardcore-space-combat-tactics-in-nebulous-fleet-command) |
| Objects in Space, превью | Gamereactor | 23.07.2018 | нужные места | [ссылка](https://www.gamereactor.eu/objects-in-space-preview/) |
| Blackout: начало, конец; клетки; Revenant | CCP | 12.07.2019, 16.09.2019; 08.12.2015; 08.11.2024 | полностью; Revenant частично | [начало](https://www.eveonline.com/news/view/nullsec-local-blackout-in-effect), [конец](https://www.eveonline.com/news/view/2019-09-16-nullsec-blackout-concludes), [клетки](https://www.eveonline.com/news/view/grid-sizes-you), [Revenant](https://www.eveonline.com/news/view/revenant-expansion-notes) |
| EVE: после отключения чата; след; сканер; налёты | PC Gamer; EVE University; форум | 18.09.2019; —; —; 06.12.2023 | нужные места | [PC Gamer](https://pcgamer.com/after-2-months-of-dangerous-surprises-eve-online-is-calming-down), [след](https://wiki.eveuniversity.org/Signature_radius), [сканер](https://wiki.eveuniversity.org/Directional_scanner), [форум](https://forums.eveonline.com/t/current-state-of-suicide-ganking/431185.md) |
| SimCity: движок; размер; пробки; проверка | PC Gamer | 2012; 22.01.2013; 14.03.2013 (две) | нужные места | [движок](https://www.pcgamer.com/simcity-inside-the-glassbox-engine), [размер](https://pcgamer.com/sim-city-size-restriction-explained), [пробки](https://www.pcgamer.com/2013/03/14/simcity-traffic-patc/), [проверка](https://www.pcgamer.com/simcity-tested-offline-play-phantom-sims/) |
| Cities II: Economy 2.0; предел жителей; поиск пути | Colossal Order; PC Gamer; PCGH | 01.06.2024; 29.06.2023; 05.09.2026 | дневник полностью; остальное местами | [дневник](https://colossalorder.fi/news/economy-2-development-diary-1/), [предел](https://pcgamer.com/cities-skylines-2-has-no-cap-on-the-number-of-people-it-can-track-and-its-basically-the-matrix), [путь](https://www.pcgameshardware.de/Cities-Skylines-2-Spiel-74219/News/Update-Leistungsprobleme-Wegfindung-1552963/) |
| S.T.A.L.K.E.R. 2, патч 1.1 | PC Gamer | 19.12.2024 | нужные места | [ссылка](https://www.pcgamer.com/games/fps/stalker-2-revives-a-life-with-a-mondo-huge-110-gb-christmas-patch-that-marks-the-games-first-major-update/) |
| Dimming the Radiant AI | GamesBeat | 17.12.2010 | нужные места | [ссылка](https://gamesbeat.com/dimming-the-radiant-ai-in-oblivion/) |
| The tools that built London | Ubisoft | 30.03.2021 | нужные места | [ссылка](https://news.ubisoft.com/en-us/article/4po3S9Pwp1YcgBmGPmQxAh/watch-dogs-legion-the-tools-that-built-london) |
| The Simulation Dream | Тайнан Сильвестр | 06.2013 | нужные места | [ссылка](https://tynansylvester.com/2013/06/the-simulation-dream/) |
| Friday Facts 363 | Wube | 13.11.2020 | нужные места | [ссылка](https://www.factorio.com/blog/post/fff-363) |
| Жёлтая краска: три статьи | GamesRadar | 02.04.2025; 04.06.2025; 13.02.2024 | нужные места | ссылки в разделе 4 |
| Alien: Isolation, техника страха | TechRadar | 06.10.2014 | нужные места | [ссылка](https://techradar.com/news/gaming/the-technology-of-fear-how-alien-isolation-will-scare-you-back-to-the-1970s-1267946) |
| Pacific Drive: приборы; «душа» | Game Developer | 06.09.2023; 13.05.2024 | нужные места; через выдержку | ссылки в разделе 4 |
| Hardspace: Shipbreaker, уроки | Game Developer | 24.05.2022 | нужные места | [ссылка](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access) |
| VALORANT's Fog of War | Riot | 14.04.2020 | нужные места | [ссылка](https://www.riotgames.com/en/news/demolishing-wallhacks-valorants-fog-war) |
| Tarkov: взлом шифра; читеры | secret.club; Gamepressure | 19.06.2020; 28.02.2023 | нужные места | [шифр](https://secret.club/2020/06/19/battleye-packet-encryption.html), [читеры](https://www.gamepressure.com/newsroom/escape-from-tarkov-destroyed-by-cheaters-players-fed-up/z35194) |
| Stealth in Space | Children of a Dead Earth | 12.07.2016 | нужные места | [ссылка](https://childrenofadeadearth.wordpress.com/2016/07/12/stealth-in-space/) |
| Detection in Space Warfare | Atomic Rockets | — | начало | [ссылка](https://www.projectrho.com/public_html/rocket/spacewardetect.php) |
| Список серий The Expanse | Википедия | — | нужные строки | [ссылка](https://en.wikipedia.org/wiki/List_of_The_Expanse_episodes) |

По выдаче поиска, в DCS у каждого самолёта одно число заметности без учёта ракурса **[не
проверено]**. Не открылось или не покрыто: форумы Frontier и DCS, вики Nebulous, Kotaku
(отказ 403); вики The Expanse (402); форум Egosoft (защита от ботов); темы Spectrum (без
текста). По X4, Falcon BMS, Satisfactory, Songs of Syx, Shadow Empire, Jump Ship годного
источника не открыли, выводов о них нет. Код ScDataDumper — реконструкция фанатов, а не
формула студии.

## Журнал пополнений

- 2026-12-24: создан для аудита идеи «мир сообщает о себе сам». Новое по сравнению с
  ПВ-051 и ПВ-039: замер следов Star Citizen по данным 4.10.3, цена честной симуляции
  города, правила для сети.
