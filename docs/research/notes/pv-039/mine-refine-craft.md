# ПВ-039 (часть «Добыча, переработка, крафт»). Как это устроено в Star Citizen на конец 2026 года

Исследование 2026-12-20. Каждый факт о Star Citizen взят со страницы, открытой в этот день (ссылка рядом). Поисковые сниппеты источником не служили.

Метки веса: **[студия]** CIG/RSI (патчноуты, Comm-Link, Spectrum от сотрудников, База знаний RSI); **[вики]** starcitizen.tools и его зеркало api.star-citizen.wiki (часть данных вытащена из файлов игры); **[обзор]** пресса и гайды; **[игроки]** форумы, reddit, блоги, фан-таблицы; **[не проверено]** нет второго источника или первоисточник не открылся; **[вывод]** мой вывод, не факт.

Оговорка о датах. Зеркало api.star-citizen.wiki ставит многим старым Comm-Link дату импорта 2026-05-25. Где в тексте поста есть настоящая дата, указываю её. Патчноуты RSI на robertsspaceindustries.com из этой среды не открываются (хост закрыт), поэтому патчноуты читаются через вики-страницы патчей, которые цитируют их дословно; такие места помечены [вики, цитата CIG].

---

## 0. Где сейчас игра

- **LIVE на 20.12.2026 — Alpha 5.0.0**, вышла 18.12.2026; RSI обещала следить за ней «через выходные и понедельник», хотфиксы вероятны ([starcitizenenlistment](https://starcitizenenlistment.com/star-citizen-latest-patch.html) [обзор]). Вики: сборка 5.0.0 от 2026-12-18; до 4 ноября 2026 патч назывался 4.11 и был переименован «из-за технических продвижений» ([вики](https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0) [вики]). Ещё один сайт на дату чтения показывает LIVE 4.10.3 и PTU 5.0 ([starcitizenrehber](https://starcitizenrehber.web.tr/en/versiyon) [обзор]) — устарел на пару дней.
- Цепочка патчей, важных для этой темы: 4.1.0 (27.03.2025, Golem и ATLS GEO) → 4.2.0 (19.06.2025) → 4.3.2 (осень 2025) → 4.5.0 (17.12.2025) → 4.6 (февраль 2026) → **4.7.0 (25.03.2026, крафт и качество руды)** → 4.8.0 (14.05.2026) → 4.9.0 (15.07.2026) → 4.10.0 (26.08.2026) → 4.10.1 (16.09.2026) → 4.10.2 (09.10.2026) → 4.10.3 (13.11.2026, IAE) → 5.0.0 (18.12.2026). Даты: вики-страницы патчей [4.2](https://starcitizen.tools/4.2), [4.5](https://starcitizen.tools/4.5), [4.7](https://starcitizen.tools/4.7), [4.8](https://starcitizen.tools/4.8), [4.9](https://starcitizen.tools/4.9), [4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики]; 4.10.1 — [timesaver](https://timesaver.gg/blog/star-citizen-refinery-guide-alpha-4-10-1) [обзор]; 4.10.2 — [EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор]; 4.10.3 — [вики RSI Galaxy](https://starcitizen.tools/RSI_Galaxy) [вики].
- **CitizenCon в 2026 году не было**: CIG объявила, что не проводит его ни в каком виде, чтобы доделать Squadron 42 и контент 2026 года ([goha.ru, 09.05.2026](https://www.goha.ru/nikakogo-citizencon-v-2026-godu-cloud-imperium-games-menyaet-prioritety-ljjONN) [обзор]; [dayonecitizen fact-check](https://dayonecitizen.com/fact-check) [обзор], ссылается на YouTube CIG). Поэтому последние большие дизайн-показы крафта — CitizenCon 2954 (2024) и CitizenCon Direct 2955 (11.10.2025); всё, что «объявлено», старше года.

---

## 1. Способы добычи

### 1.1. Сводная таблица (что живое на 4.10.3–5.0)

| Способ | Чем | Экипаж | Объём руды | Что добывает | С какого патча | Источник |
| --- | --- | --- | --- | --- | --- | --- |
| Пешком | мультитул Pyro RYT + насадка OreBit, рюкзак | 1 | в личный инвентарь / рюкзак | малые самоцветы: Aphorite, Dolivine, Hadanite; Janalite (4.7) | вики называет 3.12, но ссылается на патчноуты 3.7 [не проверено] | [Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]; [OreBit](https://starcitizen.tools/OreBit_Mining_Attachment) [вики]; [4.7](https://starcitizen.tools/4.7) [вики, цитата CIG] |
| Силовой костюм | Argo ATLS GEO: лазер Lawson S0 на руке, радар Surveyor-Go | 1 | 0,1 SCU (под-контейнер) | наземные минералы | 4.1.0, 27.03.2025; ~90 720 aUEC, $45 | [ATLS GEO](https://starcitizen.tools/ATLS_GEO) [вики] |
| Наземная машина | Greycat ROC | 1 | 0,8 SCU по Q&A 2021 и гайду; **1,2 SCU** на текущей вики-странице | «ROC-минералы»: Beradom, Glacosite, Feynmaline | 3.10.0, 05.08.2020; ~101 000 aUEC, аренда ~2 600 | [ROC](https://starcitizen.tools/ROC) [вики]; [EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор] |
| Наземная машина на двоих | Greycat ROC-DS: водитель + оператор лазера в отдельном кресле | 2 | 3,5 SCU (Q&A), 3,4 SCU (гайд вики) | то же, «особенно в пещерах» | 2021 | [Q&A ROC-DS, 22.04.2021](https://starcitizen.tools/Comm-Link:Q%26A_-_Greycat_ROC-DS) [студия]; [Guide:Mining](https://starcitizen.tools/Guide:Mining) [вики] |
| Корабль-новичок | Drake Golem: встроенная голова Pitman S1, 2 слота модулей | 1 | 32 SCU (2 пода по 16) | корабельная руда, космос и поверхность | 4.1.0, 27.03.2025; ~1 005 000 aUEC, $60 | [Golem](https://starcitizen.tools/Golem) [вики]; [Q&A Golem, 27.03.2025](https://starcitizen.tools/Comm-Link:Q%26A_-_Drake_Golem) [студия] |
| Корабль-одиночка | MISC Prospector: голова Arbor MH1 S1 на выдвижной руке (меняется) | 1 | 32 SCU (4 × 8) штатно; 48 SCU с большими подами | корабельная руда | 3.0.0; ~2 930 000 aUEC, $175 | [Prospector](https://starcitizen.tools/MISC_Prospector) [вики]; [EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор] |
| Корабль-бригада | Argo MOLE: 3 турели S2, у каждой свой оператор | до 4 | 96 SCU (8 × 12) | корабельная руда | в игре с конца 2019 (Q&A говорит о 3.8); головы меняются в менеджере с 4.5 | [Q&A MOLE, 21.12.2019](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_MOLE) [студия]; [4.5](https://starcitizen.tools/4.5) [вики, цитата CIG] |
| Большой добытчик с переработкой на борту | RSI Arrastra: 2 «реактора» переработки, 576 SCU, ангар на 2 ROC-DS | 2–5 | 576 SCU | — | **концепт** (продаётся, не летает) | [Q&A Arrastra, 08.12.2023](https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Arrastra) [студия]; [Impound, 23.07.2026](https://theimpound.com/blogs/ships-and-vehicles/arrastra-guide-specs-features) [обзор] |
| Переработчик без лазера | MISC Expanse: 6 «реакторов», 64+64 SCU | 1 | — | — | **концепт** | [вики Expanse](https://starcitizen.tools/Expanse) [вики] |
| Модуль переработки | RSI Galaxy: модуль-переработчик (2 больших реактора) | 1–6 | — | — | корабль летает с 4.10.3 (13.11.2026); **работает ли модуль, страница не говорит** [не проверено] | [Galaxy](https://starcitizen.tools/RSI_Galaxy) [вики]; [Q&A Galaxy](https://api.star-citizen.wiki/api/comm-links/19041) [студия] |

- **Добывать «обычным» кораблём нельзя.** Все корабельные списки (вики, гайды, официальный гид 20050) называют только суда с горной рукой или турелью: Golem, Prospector, MOLE (Arrastra и Orion — концепты). Боевой или грузовой корабль камень не раскалывает; его роль — возить ROC или руду [вывод по [Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050), [Guide:Mining](https://starcitizen.tools/Guide:Mining)]. ROC сделан под трюмы средних кораблей: Cutlass Black, Nomad, Freelancer MAX, MSR, 400i, Valkyrie ([ROC](https://starcitizen.tools/ROC) [вики]).
- **Три ступени по размеру добычи** заданы самим материалом: пешком — мелкие самоцветы, ROC — «камни слишком большие для руки и слишком мелкие для Prospector», корабль — руда в астероидах и скалах ([Mining](https://starcitizen.tools/Mining) [вики]). В 4.1 FPS-самоцветы отделили от пула ROC ([EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор]).
- **Golem против Prospector** (слова CIG): Golem — «голый вход» в добычу; его лазер «один из самых мощных» с широкой зелёной зоной, но голову не сменить; Prospector гибче, «потому что можно сменить голову». У Golem нельзя выбросить ненужную руду: «mine wisely» ([Q&A Golem](https://starcitizen.tools/Comm-Link:Q%26A_-_Drake_Golem) [студия]). В 4.10 Golem научился брать модули; квест Recco Battaglia даёт подам Golem и Prospector увеличенный объём ([elyxir, 27.08.2026](https://www.elyxir.gg/news/star-citizen/star-citizen-410-patch-breakdown-instancing-mining-quality-salvage-changes-and-key-hidden-updates) [обзор]; [4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики, цитата CIG]).
- **MOLE — честная бригада:** каждый лазер требует человека в кресле; ушёл из кресла — лазер гаснет; с места пилота стрелять нельзя; соло «не особенно эффективно»; на корме 4 койки (они же спасательные капсулы), душ, кухня ([Q&A MOLE](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_MOLE) [студия]).
- **ROC-DS** — не апгрейд ROC, а пара к нему: водитель только рулит, второй ищет и режет ([Q&A ROC-DS](https://starcitizen.tools/Comm-Link:Q%26A_-_Greycat_ROC-DS) [студия]).

### 1.2. Добыча как событие: станции-дробилки (4.7)

- В 4.7 вышла кооперативная миссия **Operation Breaker Stations** в поясе Keeger (Nyx): игроки чинят брошенную станцию Shubin, отбиваются от «мусорщиков» и местных существ, **крафтят оптические детали** для гигантского лазерного кольца, раскалывают астероид изнутри и добывают редкие ресурсы. Есть закрытые и открытые (с PvP) заходы, роли боец/шахтёр/перевозчик/крафтер ([wccftech, 27.03.2026](https://wccftech.com/star-citizen-alpha-4-7-welcome-to-the-rock-crafting/) [обзор]; [Comm-Link 21038](https://api.star-citizen.wiki/comm-links/21038) [студия]). Картинка: `mine_breaker_station_laser_keeger.jpg`.
- Это первый случай, когда добыча в SC — общая сцена для разных профессий, а не одиночный лазер [вывод].

---

## 2. Цикл добычи: скан → лазер → раскол → сбор

### 2.1. Как это описывает сама CIG

Официальный «Industrial Gameplay Guide» ([Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]) и База знаний «Mining Basics», обновлена 08.06.2026 ([RSI KB](https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573) [студия]):

1. **Пинг.** В режиме SCM (держать B) нажать TAB: импульс показывает интересное «примерно в дюжине километров». Импульс **выдаёт тебя** соседним кораблям (KB). Удержание правой кнопки заряжает пинг: 100% сильнее, но поднимает собственную сигнатуру ([Guide:Mining](https://starcitizen.tools/Guide:Mining) [вики]).
2. **Подробный скан.** Навести горный лазер (M) на камень: справа шкала с массой, составом в %, **сопротивлением** и **нестабильностью**. Значки на радаре: «камень» — большая залежь, «ромб» — мелкие самоцветы, «?» — пинг не добрал данных ([Guide:Mining](https://starcitizen.tools/Guide:Mining) [вики]). С 4.7 скан показывает главный ресурс узла и **качество** ([4.7](https://starcitizen.tools/4.7) [вики, цитата CIG]).
3. **Раскол.** ЛКМ включает лазер (газ сбрасывается на 0,10%), колесо поднимает мощность. Цель — держать **Rock Energy Level в зелёной зоне**, пока «Fracturing Sensor» не дойдёт до 100%. Ниже зелёного — мало энергии, выше — красная зона перегрева: потеря руды и взрыв, «уничтожающий руду и, возможно, твою машину» (KB; 20050). Ближе к камню — сильнее луч; у каждой головы есть оптимальная дистанция ([Guide:Mining](https://starcitizen.tools/Guide:Mining) [вики]).
4. **Сбор.** Осколок, который можно забрать, подсвечен **фиолетовым**; жёлтый надо колоть дальше. ПКМ переключает Fracture/Extraction; слабый тракторный луч тянет и руду, и **инертную породу**; больше 100% трюма не берёт (KB; 20050). На старом скриншоте KB видна скорость «0.214 SCU/s».

Картинки (UI альфы 3.x; сегодня добавлены качество и главный ресурс): `mine_scan_rock_composition_ui_3x.png`, `mine_laser_throttle_green_zone_ui_3x.png`, `mine_extraction_mode_ui_3x.png`, `mine_prospector_surface_mining.jpg`.

### 2.2. Сигнатуры: как игроки «читают» пинг

- У каждого типа залежи своя **сигнатура**; пинг показывает число, кратное ей — сколько таких камней в группе. Данные вики по поясу Glaciem (Nyx): железо 4270, **сырой лёд 4300**, бексалит 3600, торит 3900, линдиниум 3400, саврилиум 3200; там же нестабильность (0–1000) и сопротивление (−0,5…0,95) каждого типа ([Glaciem Ring](https://api.star-citizen.wiki/locations/glaciem-ring) [вики]). Блогер Scopique в 4.7 видел пинг 17 080 = 4 × 4270, то есть 4 камня железа ([Scopique](https://scopique.github.io/scopique_blog/posts/2026/03/28/as-usual-i-jump-the-gun/) [игроки]). Aslarite — 3885 ([вики](https://starcitizen.tools/Aslarite_(Raw)) [вики]). Обломки для сальважа — кратные 2000 ([Comm-Link 19070](https://api.star-citizen.wiki/comm-links/19070) [студия]; [remi13](https://remi13mining.carrd.co/) [игроки]).
- **Противоречие:** страница вики «Pressurized Ice / Raw Ice» даёт сигнатуру льда **4000**, данные локации — **4300**, а пост reddit называет «ледяной астероид» **1660** (судя по всему, это старая сигнатура типа астероида, а не залежи) ([Raw Ice](https://starcitizen.tools/Raw_Ice) [вики]; [reddit](https://lr.us.psf.lt/r/starcitizen/comments/1jdcrqb/why_do_we_have_to_use_signature_numbers_to) [игроки]) [не проверено, какое число верно на 5.0].
- **Главная жалоба игроков на скан:** игра знает, что в камне, но показывает код; приходится держать таблицы и делить числа в уме — «почему интерфейс не может просто сказать: 3 ледяных астероида?» ([reddit](https://lr.us.psf.lt/r/starcitizen/comments/1jdcrqb/why_do_we_have_to_use_signature_numbers_to) [игроки]). Scopique: «добыча не про добычу, а про поиск», поиск — самое трудное и нудное ([Scopique, апрель 2026](https://scopique.github.io/scopique_blog/posts/2026/04/18/mining-and-crafting-and-decision-making/) [игроки]). Под это выросли сторонние инструменты: Regolith, SCMMD, Datapad ([sc-datapad](https://sc-datapad.vercel.app/) [игроки]).

### 2.3. Свойства камня и оборудование, с числами

Камень описан четырьмя свойствами: **масса, сопротивление, нестабильность, состав** (вместе с качеством) ([Mining](https://starcitizen.tools/Mining) [вики]). Сопротивление — насколько трудно «прокачать» камень энергией (высокое требует мощного лазера или модулей); нестабильность — насколько дёргается заряд (зелёную зону трудно удержать, растёт риск перегрева) (там же; [EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор]). Пример крайностей: квантаниум — нестабильность 1000, сопротивление 0,95 ([Quantanium](https://starcitizen.tools/Quantanium) [вики]); железо — 50 и −0,4 ([Glaciem](https://api.star-citizen.wiki/locations/glaciem-ring) [вики]).

**Головы лазера** (данные фан-сайта, патч не указан; общий порядок совпадает с EXPcarry 4.10.2) ([remi13](https://remi13mining.carrd.co/) [игроки]):

| Голова | Слоты | Дистанция, м | Сопротивл. | Нестаб. | Ширина окна | Скорость окна |
| --- | --- | --- | --- | --- | --- | --- |
| Arbor MH1 (штатная Prospector) | 1 | 60–180 | +25% | −35% | +40% | — |
| Helix I | 2 | 15–45 | −30% | — | −40% | — |
| Hofstede-S1 | 1 | 45–135 | −30% | +10% | +60% | +20% |
| Impact I | 2 | 45–135 | +10% | −10% | +20% | −40% |
| Klein-S1 | 0 | 45–135 | −45% | +35% | +20% | — |
| Pitman (Golem) | 2 | 40–45 | +25% | +35% | +40% | −40% |
| Lawson (ATLS GEO) | 2 | 5–15 | −40% | +30% | +40% | — |

Логика видна: каждая голова — компромисс «мощь/сопротивление против ширины зелёного окна и стабильности»; универсальной лучшей нет [вывод].

**Модули** (до трёх на голову; пассивные навсегда или активные с зарядами) ([Mining](https://starcitizen.tools/Mining) [вики]; [Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]). Примеры чисел ([remi13](https://remi13mining.carrd.co/) [игроки]): Rieger-C3 пассивный +25% мощности раскола, −1% окна; Focus III +40% окна, −5% мощности; Surge — 7 зарядов по 15 с, +50% мощности, −15,5% сопротивления, +10% нестабильности; Stampede — 6 × 30 с, +35% мощности, −10% нестабильности; Optimum — 5 × 60 с, −80% скорости перегрева. В 4.10 добавлены Clearcut (активный, шире окно, 6 зарядов по 30 с), Deluge, Overrun, Torrent III ([EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор]; [elyxir, 25.08.2026](https://www.elyxir.gg/news/star-citizen/star-citizen-410-overview-key-features-mining-changes-and-pu-fixes) [обзор]). В 4.9 мощность всех корабельных лазеров подняли «примерно на 20%» ([4.9](https://starcitizen.tools/4.9) [вики, цитата CIG]).

**Гаджеты** (с 3.17): ручное устройство, которое игрок **выходит из корабля и ставит на камень сам**, затем калибрует по трём параметрам (propagation, field range, axial scatter), чтобы найти «резонансную частоту», включает и колет; потом забирает гаджет ([Mining gadgets](https://starcitizen.tools/Mining_gadgets) [вики]). CIG: эффект «весьма резкий», ставить бывает опасно ([Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]). Не ставить два гаджета на один камень — «катастрофический взрыв» ([EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор]). Числа ([remi13](https://remi13mining.carrd.co/) [игроки]):

| Гаджет | Нестаб. | Сопротивл. | Кластер | Окно | Скорость окна |
| --- | --- | --- | --- | --- | --- |
| BoreMax | −70% | +10% | +30% | — | — |
| Okunis | −40% | — | −20% | +50% | +100% |
| OptiMax | — | −30% | +60% | −30% | — |
| Sabir | +15% | −50% | — | +50% | — |
| Stalwart | +15% | — | +30% | +50% | −30% |
| WaveShift | −35% | — | — | +100% | −30% |

Головы, модули и гаджеты продаются на палубах переработки станций L1 ([Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]; [Refinery deck](https://starcitizen.tools/Refinery_deck) [вики]). С 4.10 модули и поды для руды **крафтятся по чертежам** (награды Recco Battaglia) ([4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики, цитата CIG]); в данных 5.0 PTU датамайнеры нашли общий рецепт гаджетов: 1 cSCU RMC + 1 cSCU меди ([cavalera.news, 04.12.2026](https://cavalera.news/editions/2026-12-04) [обзор], не подтверждено CIG [не проверено]).

### 2.4. Перегрев, взрыв, опасная руда, инерт

- Перегрев нестабильного камня даёт цепную реакцию; урон зависит от материала и количества ([Mining](https://starcitizen.tools/Mining) [вики]). Красная зона = потеря руды и взрыв, который может убить экипаж (KB [студия]).
- **Квантаниум** — «крайне нестабильный», только корабельная добыча, 2% шанс в 65 залежах Stanton, продаётся за 130–170 тыс. ([Quantanium](https://starcitizen.tools/Quantanium) [вики]). В трюме он **распадается**; гайд игроков называет ~16 минут от первого куска до потери корабля, этапы примерно 8,5 / 5 / 2,5 мин / 10 с, сам автор пишет «может быть неточно» ([гайд](https://sites.google.com/view/starcitizenminersguide) [игроки] [не проверено]). CIG подтверждает сам распад: на Expanse «летучая руда всё равно распадается», таймер встаёт на паузу, когда пошла переработка ([Q&A Expanse](https://api.star-citizen.wiki/api/comm-links/18635) [студия]).
- **Инертная порода** — самый дешёвый «товар» (1 aUEC за 100 единиц в 3.19); мощный луч сжигает инерт; головы и модули меняют долю инерта, Prospector и MOLE частично отсеивают его при сборе ([Mining](https://starcitizen.tools/Mining) [вики]; [Q&A MOLE](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_MOLE) [студия]).

### 2.5. Качество руды (4.7–4.8)

- 4.7 (25.03.2026): «Mining and Materials have been updated to more closely support crafting»; «All mineables gathered through mining now have a quality value», видно в горном интерфейсе, инвентаре и окне крафта; руда одного качества стакается; «Quality is preserved when materials are refined»; в Pyro выше шанс качества; объём SCU в корабельных камнях **урезан по всей игре, особенно у дорогих**; узлы дают несколько ресурсов «с небольшой долей более качественного» ([4.7](https://starcitizen.tools/4.7) [вики, цитата CIG]).
- **Шкала — спорный пункт.** Гид CIG по крафту: «quality value between 0 and 1000» ([Comm-Link 19652](https://api.star-citizen.wiki/comm-links/19652) [студия]). Вики «Ore quality»: руда **появляется** с качеством **245–1000**; с 4.8 не случайно, а из набора фиксированных значений: семь ступеней на материал плюс «Perfect» 1000; буквы F–S «не канон» ([Ore quality](https://starcitizen.tools/Ore_quality) [вики]). Scopique по патчноутам 4.8 PTU: 8 полос, каждая сводится к одному числу (0–399 → 325; 400–599 → 521; 600–699 → 664; 700–799 → 710; 800–899 → 874; 900–949 → 907; 950–998 → 970; 999–1000 → 1000) и «Increase of high quality ores in rocks» ([Scopique](https://scopique.github.io/scopique_blog/posts/2026/04/30/rock-on-mining-updates-in-star-citizen-4-8-ptu/) [игроки]). Числа полос у вики и Scopique не совпадают по форме (у вики значения разные для разных руд) [не проверено, как в 5.0].
- Почему так: в 4.7 каждое качество хранилось отдельно, ящики выходили полупустыми — жалобы «inventory bloat» и «RNG вместо умения» ([Spectrum, 03.04.2026](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/feedback-4-7-quality-system-inventory-bloat-1-1000) [игроки]; [Scopique](https://scopique.github.io/scopique_blog/posts/2026/04/18/mining-and-crafting-and-decision-making/) [игроки]). Полосы 4.8 — ответ на это [вывод].
- 4.10: «качество товара теперь сохраняется вместе с товаром» (в т.ч. в долгой персистентности); появились контракты с порогом качества, напр. 30 cSCU ауратита q≥800 и 0,5 SCU стелерона q≥700 за чертёж ([elyxir](https://www.elyxir.gg/news/star-citizen/star-citizen-410-patch-breakdown-instancing-mining-quality-salvage-changes-and-key-hidden-updates) [обзор]); ore- и commodity-контейнеры добавлены в долгую персистентность ([4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики, цитата CIG]).
- 5.0: на MOLE переделан HUD турели — масса, оптимальная и перегрузочная зоны, груз с SCU, именем материала и **качеством** ([cavalera.news](https://cavalera.news/editions/2026-12-04) [обзор]; [mmohuts, 05.12.2026](https://mmohuts.com/news/star-citizen-alpha-5-0-patch-watch-details-ai-combat-loot-hud-and-ship-changes) [обзор]).

---

## 3. Лёд и вода

- В SC добывается один лёд — **Raw Ice** (на вики это та же страница, что Pressurized Ice). Только кораблём, «Common», качество 245–1000, **78 залежей в трёх системах**: в Stanton — астероиды, луны Calliope, Clio, Euterpe и microTech; в Pyro — зоны PYR5, PYR6, Akiro Cluster, Terminus; в Nyx — Glaciem Ring и Keeger Belt ([Raw Ice](https://starcitizen.tools/Raw_Ice) [вики]). В Glaciem лёд — 20,75% залежей, группы по 4–6 камней, нестабильность 0, сопротивление −0,5, то есть самый «мирный» камень ([Glaciem](https://api.star-citizen.wiki/locations/glaciem-ring) [вики]).
- **Во что перерабатывается — источники расходятся.** Вики пишет только «refinable», без продукта ([Raw Ice](https://starcitizen.tools/Raw_Ice) [вики]). Сайт перепродавца описывает Pressurized Ice как продукт переработки Raw Ice методом Ferron Exchange на Ruin Station и называет главным спросом доставки в миссиях Supply or Die (Pyro) ([EXPcarry](https://expcarry.com/star-citizen-pressurized-ice) [обзор, торговая страница]). Карточка предмета: «очищенный и сжатый до прозрачности лёд» для перевозки навалом, контейнер 2 SCU = 2344 кг ([предмет](https://api.star-citizen.wiki/items/pressurized-ice-5) [вики]). Версии «лёд → водород и кислород» из ПВ-037 сегодня ни один открытый источник не подтвердил [не проверено].
- **Лёд в крафте есть:** вики связывает его с 91 рецептом ([Raw Ice](https://starcitizen.tools/Raw_Ice) [вики]); в данных крафта Pressurized Ice идёт в «Thermal Sink» лазерных орудий (по выписке ПВ-022 из scblueprintfinder [игроки], сегодня не перепроверено).
- **Водной экономики (лёд → вода → жизнеобеспечение/топливо) в живой игре нет.** Был план: газы в топливо на Expanse, «food, water, medical» фабрикаторы, черпание водорода Starfarer ([Q&A Expanse](https://api.star-citizen.wiki/api/comm-links/18635) [студия]; [Impound, 06.10.2026](https://theimpound.com/en-de/blogs/guides/star-citizen-crafting-materials-fabricators-october-2026) [обзор]; [Mining](https://starcitizen.tools/Mining) [вики]); живого цикла не найдено [не проверено].

---

## 4. Продать или переработать

### 4.1. Палуба переработки

- Палубы с 3.12.0 (17.12.2020), это «отдельные зоны в Rest Stop»: центр обработки с терминалами заказов, магазин (мультитул и насадки, броня шахтёра, модули, гаджеты, **фабрикаторы RediMake**), аренда пары машин ([Refinery deck](https://starcitizen.tools/Refinery_deck) [вики]).
- **Где.** Вики противоречит сама себе: страница «Refinery deck» называет 6 точек (ARC-L1, CRU-L1, HUR-L1, HUR-L2, MIC-L1 в Stanton и Levski в Nyx), страница «Refining» (правка 28.11.2026) — 19: в Stanton ARC-L1, ARC-L2, ARC-L4, CRU-L1, HUR-L1, HUR-L2, MIC-L1, MIC-L5 и ворота Pyro/Magnus/Terra; в Pyro Orbituary, Checkmate, Ruin Station, ворота Stanton и Nyx; в Nyx Levski и ворота Pyro и Castra ([Refining](https://starcitizen.tools/Refining) [вики]). Бонусы игроков упоминают MIC-L5 и ARC-L2, значит там переработка есть; верю второму списку [вывод].
- **Руду можно продать сырой** на любом терминале палубы, переработанную — дороже на крупных биржах (TDD в Area18, Orison, New Babbage; Lorville) ([Mining](https://starcitizen.tools/Mining) [вики]); CIG: «переработка даёт больше прибыли» ([Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]).

### 4.2. Рабочий заказ (work order)

Шаги ([timesaver, 4.10.1](https://timesaver.gg/blog/star-citizen-refinery-guide-alpha-4-10-1) [обзор]; [EXPcarry, 4.10.2](https://expcarry.com/star-citizen-refinery-guide) [обзор]; [Impound, 06.10.2026](https://theimpound.com/blogs/guides/star-citizen-refinery-guide-work-orders-methods-and-collecting-your-cargo) [обзор]):

1. Прилететь на станцию с палубой, **сдать корабль на хранение** (ASOP) — терминал видит его трюм; с 4.2.0 видит и **мешки ручной добычи в инвентаре станции**; сальвадж-материал — через грузовой лифт на склад.
2. На терминале выбрать источник, руды и **метод**; получить **котировку: выход, цена, время**; учесть бонус станции (он уже в котировке).
3. Оплатить. Заказ идёт **в реальном времени, даже без входа в игру**; заказов можно держать несколько параллельно ([Refining](https://starcitizen.tools/Refining) [вики]; [Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]).
4. Вернуться **на ту же станцию**, на терминале выбрать готовый заказ и **грузовой корабль** с подходящей решёткой; продукт грузится в его трюм. Трюм горного корабля для этого не годится; большой заказ — несколько рейсов. Деньги сами не приходят — продукт надо отвезти и продать.

С 4.2.0 «Increased refinery job speeds across all types» и готовый заказ можно грузить на грузовые корабли ([4.2](https://starcitizen.tools/4.2) [вики, цитата CIG]). Незавершённые заказы могут не пережить патч, даже при сохранении долгой персистентности ([EXPcarry](https://expcarry.com/star-citizen-refinery-guide) [обзор]).

### 4.3. Девять методов

| Метод | Скорость | Цена | Выход |
| --- | --- | --- | --- |
| Dinyx Solventation | очень низкая | низкая | высокий |
| Ferron Exchange | низкая | средняя | высокий |
| Pyrometric Chromalysis | низкая | высокая | высокий |
| Thermonatic Deposition | низкая | низкая | средний |
| Electrostarolysis | средняя | средняя | средний |
| Kazen Winnowing | средняя | низкая | низкий |
| Gaskin Process | высокая | высокая | средний |
| Cormack Method | высокая | средняя | низкий |
| XCR Reaction | высокая | высокая | низкий |

([Refining](https://starcitizen.tools/Refining) [вики]; совпадает у Impound и EXPcarry [обзор]). Вики: **подсказки в игре про скорость, цену и выход неверны**, верить надо котировке. EXPcarry: цена отдельных методов у разных источников расходится.

- **Время и выход — числа есть только у игроков/гайдов:** timesaver (4.10.1) — Dinyx ~93% за ~19 ч, Ferron ~90% за ~9,5 ч на большой партии; базовые выходы ~93/90/88/85/83/80% для шести методов ([timesaver](https://timesaver.gg/blog/star-citizen-refinery-guide-alpha-4-10-1) [обзор] [не проверено]).
- **Противоречие с CIG:** патчноуты 4.5.0 (17.12.2025): «Refining of ores has undergone changes to a smaller volume of yield output (From ~85% to ~45%)», «significantly increasing the refined sale price to compensate» ([4.5](https://starcitizen.tools/4.5) [вики, цитата CIG]; [elyxir, 19.12.2025](https://www.elyxir.gg/guide/star-citizen/star-citizen-45-industry-changes-explained-engineering-cargo-fixes-reclaimer-refining-and-the-new-profit-meta) [обзор]). Как это сочетается с «~93%» в 4.10.1, не нашёл: либо гайд пересчитывает от нового базового выхода, либо 4.5 потом откатили [не проверено]. Для Cascade важен сам приём: CIG урезала объём продукта и подняла его цену — продукт переработки стал **компактнее и дороже за SCU** [вывод].
- **Бонусы станций** (данные игроков, 4.10.2): MIC-L5 титан +13%, бексалит +12%, борас +9%, железо +8%; ARC-L2 золото +7%; Levski таранит +8%, квантаниум +5%; есть и минусы (ARC-L4 титан −2%, CRU-L1 −1%) ([EXPcarry](https://expcarry.com/star-citizen-refinery-guide) [обзор]; [ggwtb, 09.06.2026](https://ggwtb.com/blog/star-citizen-mining-guide-2026-find--fracture--refine--and-sell-ore-fast) [обзор]).
- **Ёмкость:** в 4.10.2 «All refinery capacities have been greatly increased» и сделаны data-driven — экономисты меняют их без патча; чисел нет; время и качество это не меняет ([Impound, 4.10.2 PTU](https://theimpound.com/blogs/star-citizen-news/star-citizen-4-10-2-ptu-october-contract-refinery-and-vr-changes) [обзор]; [StarZen, 02.10.2026](https://www.starzen.space/t/star-citizen-genesis-tech-preview-tonight-4-10-2-refinery-changes-distribution-centre-updates/39638) [обзор]).
- **Качество** при переработке переносится 1:1 и **поднять его нельзя** ([4.7](https://starcitizen.tools/4.7) [вики, цитата CIG]). Scopique считает это противоречием самому слову «refine» ([Scopique](https://scopique.github.io/scopique_blog/posts/2026/04/18/mining-and-crafting-and-decision-making/) [игроки]).

### 4.4. Переработка на корабле — как задумано (не живое)

- Expanse: переработка **активная, требует внимания игрока**; сдать корабль на хранение посреди заказа — остановка, сброс или потеря; два режима — готовый метод «с минимумом участия» или **ручной: дробление, плавка, растворение**; тянет энергию реактора и водород; нужны катализаторы и реагенты, которые сам корабль сможет делать; план торговать «чужой руды с наценкой за переработку» ([Q&A Expanse](https://api.star-citizen.wiki/api/comm-links/18635) [студия]).
- Arrastra: 2 реактора, каждый ≈ партия Expanse; два порта принимают мешки руды от Prospector и MOLE; переработанный квантаниум — только товар, не топливо ([Q&A Arrastra](https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Arrastra) [студия]). Galaxy: меньше параллельных заказов, чем у Expanse, но партии больше; принимает «saddlebags» Prospector и MOLE ([Q&A Galaxy](https://api.star-citizen.wiki/api/comm-links/19041) [студия]).
- Исходный замысел 2015 года ещё богаче: на Orion экипаж из пилота, оператора скана (ракеты-зонды RMAP вгоняются в астероид), оператора луча с сейсмометром, детектора экзотермической реакции («вероятность в секунду» в виде столбиков), оператора груза с дробилкой и оператора переработки ([Careers – Mining, 21.02.2015](https://starcitizen.tools/Comm-Link:Star_Citizen_Careers_-_Mining) [студия]). Живая игра реализовала из этого только «держи энергию в зелёной зоне» и бригаду MOLE [вывод].

---

## 5. Крафт

### 5.1. Что живое (4.7 → 5.0)

- **Вышел в Alpha 4.7.0, 25.03.2026.** Цитаты патча: «allowing players to use gathered materials to produce items via a new deployable machine called the Item Fabricator»; «All crafting is done through blueprints»; «Players begin with a small set of default blueprints»; новые чертежи — награды миссий, привязаны к аккаунту и переживают смерть; «The quality of materials placed into a blueprint directly influences the resulting item's stats»; ниже порога качества — отрицательные статы; у слотов бывает минимальное качество; автозаполнение «лучшими/худшими»; разборка: крафтовые вещи отдают материалы **того же качества**, купленные и найденные — дефолтного; «This initial release focuses primarily on crafting weapons and armor» ([4.7](https://starcitizen.tools/4.7) [вики, цитата CIG]).
- **Гид CIG** ([Comm-Link 19652, 26.03.2026](https://api.star-citizen.wiki/comm-links/19652) [студия]): фабрикатор продаётся в магазинах, двигается **тракторным лучом**, ставится на грузовые решётки кораблей; внутренняя решётка держит вход и выход, в ангаре станок берёт материалы из локального инвентаря; смесь качеств усредняется; статы меняются на экране по мере выбора материалов (это и есть превью); время зависит от размера и качества; две очереди — крафт и разборка, плюс журнал; разборка крафтовой вещи отдаёт меньше, чем ушло.
- **Машина одна — RediMake Item Fabricator** (KE Group): S1, грузовые габариты 5 × 2,5 × 2,5 м, **16 SCU**, 95 001–100 000 aUEC в 23 точках Stanton, Nyx, Pyro (в т.ч. магазины палуб переработки); внутреннее имя порта `S1BaseBuilding_FPSCraftingBench_CargoGridEntity` — то есть «FPS-верстак» из семейства базостроения ([RediMake](https://starcitizen.tools/RediMake_Item_Fabricator) [вики]). Картинки: `craft_fabricator_terminal.jpg`, `craft_fabricator_tractor_beam.jpg`.
- **Рост пула:** 4.8 (14.05.2026) — чертежи пережили вайп, в пул вошли корабельное оружие и компоненты; 4.9 (15.07.2026) — эксклюзивные чертежи за цепочку Recco Battaglia; **4.10 (26.08.2026)** — чертежи модулей добычи и подов для руды, Wikelo требует **скрафтить** предмет для обмена на корабль; исправлен баг «крафт съедал весь стак самоцветов» ([4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики, цитата CIG]; про 4.8–4.9 — выписка ПВ-022 из патчноутов, сегодня [вики] страницы 4.8 и 4.9 о крафте ничего не дали). На 4.10.2 крафтятся FPS-оружие, броня, снаряжение, боеприпасы, насадки, корабельные щиты, реакторы, кулеры, квантовые двигатели, корабельное оружие, модули добычи и рудные поды ([EXPcarry, 15.10.2026](https://expcarry.com/star-citizen-crafting-blueprints-guide) [обзор], по ПВ-022).
- **5.0 (18.12.2026):** «functional fabrication machines» на **Anvil Carrack, Drake Ironclad Assault и Drake Clipper** — первые станки, встроенные в корабли ([mmohuts по Patch Watch 03.12.2026](https://mmohuts.com/news/star-citizen-alpha-5-0-patch-watch-details-ai-combat-loot-hud-and-ship-changes) [обзор]; [cavalera.news](https://cavalera.news/editions/2026-12-04) [обзор]). Что они делают, источники не пишут [не проверено].
- **Время крафта** (по ПВ-022, сегодня не перепроверено): пистолет ~1,5 мин, винтовка 2,5–3 мин, корабельное S3 ~28 мин, S5 ~1 ч 26 мин, S6 ~2 ч 31 мин; приросты от качества — доли процента до нескольких процентов; «500 — база ≈ магазинная вещь» (ПВ-022, `docs/research/2026-12-16-weapon-crafting.md`; [SCANZ](https://scanz.space/news/guides/star-citizen-crafting-guide-redimake-blueprints-and-material-quality) [игроки]).

### 5.2. Цепочка «руда → крафт» сегодня

Миссия/репутация → чертёж (навсегда) → добыча руды с качеством → (переработка на станции, качество 1:1) → фабрикатор со слотами → предмет со «своими» статами → разборка обратно в материалы того же качества, но меньше. Самоцветы ручной добычи идут в крафт напрямую (баг 4.10 про стак самоцветов это подтверждает) [вывод по [4.7](https://starcitizen.tools/4.7) и [4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0)].

### 5.3. Что объявлено, но не живое

По гиду 19652 и CitizenCon 2954/2955 ([Comm-Link 19652](https://api.star-citizen.wiki/comm-links/19652) [студия]; [Impound, 06.10.2026](https://theimpound.com/en-de/blogs/guides/star-citizen-crafting-materials-fabricators-october-2026) [обзор]):

- **Тиры:** большинство предметов T1–T3, корабли до T5; тир поднимается **исследованием** и особым upgrade-чертежом; скрафтить новый тир выгоднее, чем апгрейдить.
- **Износ:** вещи деградируют, каждый ремонт снижает максимум; низкая функциональность — чаще отказы.
- **Новая переработка в сплавы и композиты:** «Primary input determines the quality of the refined product», «Quality of the secondary determines how much of it is needed»; **катализаторы** как опция ([19652](https://api.star-citizen.wiki/comm-links/19652) [студия]). На CitizenCon Direct 2955 CIG прямо сказала: «We won't have the new refining crafting system yet» (по выписке ПВ-022 из [TweakTown](https://www.tweaktown.com/news/108262/star-citizens-new-crafting-system-will-focus-on-weapons-and-armor-at-start/index.html) [обзор]).
- **Типы фабрикаторов:** еда, медицина, **строительный размером с ангар (для кораблей)**, сальваж; станки на грузовых решётках кораблей; витрины игроков; папки качества, деление и слияние контейнеров.
- **Базостроение не живое** на 12.10.2026: Pioneer и земельные участки не работают, требования к материалам неизвестны, CIG советует не копить ресурсы под будущие рецепты ([EXPcarry, 12.10.2026](https://expcarry.com/star-citizen-base-building-guide) [обзор]). Galaxy: подтверждены модуль производства и (ноябрь 2026, John Crewe) модуль строительства, сроков нет ([Galaxy](https://starcitizen.tools/RSI_Galaxy) [вики]).

### 5.4. Критика крафта и качества (игроки)

Поиск качественной руды нуден и одиночкам почти недоступен; каждое качество хранится отдельно; нельзя поднять качество переработкой; нет рынка игроков — крафт кончается, когда снаряжён свой круг; «хорошие материалы только в опасном космосе» названо нереалистичным ([Scopique](https://scopique.github.io/scopique_blog/posts/2026/04/18/mining-and-crafting-and-decision-making/) [игроки]). Предложено: зонды, показывающие место, качество и «характер» камня (как сканер ресурсов SWG); крупные полосы качества по 100 (там же). Приросты слишком малы, чтобы их чувствовать в бою (ПВ-022 [вывод]).

---

## 6. Сальваж коротко (как второй источник материалов)

- Цикл ([Comm-Link 19070](https://api.star-citizen.wiki/comm-links/19070) [студия], писан под 4.4; [Comm-Link 20050](https://api.star-citizen.wiki/comm-links/20050) [студия]): скребок снимает с корпуса **RMC** (Recycled Material Composite) → станция-наполнитель пакует его в ящики SCU или в **канистры для ручного ремонта** → структурный сальваж: «Fracture» раскалывает корпус, «Disintegrate» превращает куски в **Construction Materials** (общий буфер с RMC, сначала выгрузить RMC) → строительный материал **перерабатывается на палубах** с 4.3.2 (три типа по размеру корабля-сальважника; лёгкий — быстро, мало; тяжёлый — дольше, больше) ([Refining](https://starcitizen.tools/Refining) [вики]).
- **RMC питает ремонт:** с 4.5.0 повреждённые компоненты чинятся в полёте ручным инструментом с RMC; канистры RMC продаются полными; лучи нескольких игроков складываются; компоненты S1–S2 меняют в полёте, S3+ — только на станции ([4.5](https://starcitizen.tools/4.5) [вики, цитата CIG]). Полный ремонт — только на площадке или в ангаре (19070).
- **RMC питает крафт** (датамайн 5.0 PTU, не CIG): RMC в рецептах аптечек, канистр Cambio, тракторной головы MaxLift и гаджетов ([cavalera.news](https://cavalera.news/editions/2026-12-04) [обзор] [не проверено]). План CIG: инопланетные металлы только с инопланетных кораблей ([19652](https://api.star-citizen.wiki/comm-links/19652) [студия]).
- 4.5: Reclaimer может стыковаться у переработки, если груз закреплён на решётке ([elyxir](https://www.elyxir.gg/guide/star-citizen/star-citizen-45-industry-changes-explained-engineering-cargo-fixes-reclaimer-refining-and-the-new-profit-meta) [обзор]).

---

## 7. Известные проблемы и что CIG меняла

| Когда | Что | Источник |
| --- | --- | --- |
| 4.5.0, 17.12.2025 | Выход переработки ~85% → ~45%, цена продукта сильно поднята; MOLE — смена голов в менеджере; FPS-залежи видны дальше, пещеры и харвестаблы — через скан | [4.5](https://starcitizen.tools/4.5) [вики, цитата CIG] |
| 4.7.0, 25.03.2026 | Качество руды; урезан объём SCU в камнях, «drastic» у дорогих; саврилиум временно сильно дороже «с планом снизить цену и поднять объём» | [4.7](https://starcitizen.tools/4.7) [вики, цитата CIG] |
| апрель 2026 | Жалобы: раздувание инвентаря от 1–1000 качеств, RNG | [Spectrum](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/feedback-4-7-quality-system-inventory-bloat-1-1000) [игроки] |
| 4.8.0, 14.05.2026 | Почти все узлы показывались «Impossible» из-за завышенной сложности — исправлено; качество сведено к фиксированным значениям | [4.8](https://starcitizen.tools/4.8) [вики, цитата CIG]; [Ore quality](https://starcitizen.tools/Ore_quality) [вики] |
| 4.9.0, 15.07.2026 | Мощность корабельных лазеров +~20%; гаджет снова ставится в EVA | [4.9](https://starcitizen.tools/4.9) [вики, цитата CIG] |
| 4.10.0, 26.08.2026 | Не запускались заказы переработки; не продавалась руда на киосках; руда пропадала после хранения машины; у фабрикатора не было чертежей; Golem не брал модули | [4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) [вики, цитата CIG] |
| 4.10.2, 09.10.2026 | Ёмкость переработок сильно поднята и вынесена в данные; гаджеты снова не ставятся в EVA (известная проблема) | [Impound](https://theimpound.com/blogs/star-citizen-news/star-citizen-4-10-2-ptu-october-contract-refinery-and-vr-changes) [обзор]; [EXPcarry](https://expcarry.com/star-citizen-mining-guide) [обзор] |
| 5.0 PTU, декабрь 2026 | На Nyx I не было руд для наземных машин; у камней неверный материал, лазер не давал эффекта попадания — правка в PTU | [cavalera.news](https://cavalera.news/editions/2026-12-04) [обзор] |

Постоянные темы: скан «кодами», ожидание переработки в часах, погрузка продукта отдельным кораблём, незавершённые заказы, теряемые на патче [вывод из источников выше].

---

## 8. Что это значит для Cascade [вывод]

Коротко, для обсуждения ТЗ (решение за Лёшей):

1. **Брать как есть (Лёша сказал «копировать формат SC»):** три масштаба добычи (рука → машина → корабль) с разными материалами; цикл «пинг выдаёт тебя → скан свойств → держи энергию в зелёной зоне → фиолетовые осколки собираются лучом»; головы/модули/гаджеты как компромиссы, а не «лучше-хуже»; гаджет, который ставят на камень руками в EVA; палуба переработки с заказом «выход/цена/время», 9 методов как треугольник скорость-цена-выход; переработка в реальном времени офлайн; продукт забирают грузовым кораблём на той же станции; бонусы станций по материалам; качество руды переносится в крафт.
2. **Взять, но исправить известные проблемы SC:** скан показывает имя и количество, а не код (жалоба № 1); качество — несколько крупных полос с самого начала (SC пришла к этому через жалобы в 4.8); продукт переработки компактнее и дороже за SCU (приём 4.5), чтобы перевозка имела смысл.
3. **Взять из замыслов SC, которые сама SC не сделала:** активная переработка на корабле (дробить, плавить, растворять — Expanse), бригада с ролями на большом добытчике (MOLE уже живой пример), сплавы «основной материал задаёт качество, вторичный — количество, катализатор — скорость».
4. **Для MVP с одной луной и поясом:** лёд как самый мирный камень (нестабильность 0) — хорошая первая руда; квантаниум-подобный «распадающийся» ресурс — готовый источник риска на пути к переработке; станция-дробилка (Breaker Station 4.7) — образец общей сцены для шахтёра, бойца, перевозчика и крафтера.

---

## 9. Что изменилось против ПВ-037 (и ПВ-022)

| Тема | Было в ПВ-037 / ПВ-022 | Сейчас (20.12.2026) |
| --- | --- | --- |
| Версия игры | ПВ-037 опирался на 4.4–4.10.2 | LIVE — **5.0.0 (18.12.2026)**, бывшая 4.11; CitizenCon 2026 не проводился |
| Способы добычи | рука, ROC, Prospector, MOLE | плюс **ATLS GEO** и **Drake Golem** (оба 4.1.0, март 2025); Arrastra и Expanse — концепты; Galaxy летает с 4.10.3, работа модуля переработки не подтверждена |
| Цикл | «скан → зелёная зона → осколки» | плюс сигнатуры (пинг = сигнатура × число камней), 4 свойства камня, числа голов/модулей/гаджетов, качество на HUD (MOLE, 5.0) |
| Лёд → водород и кислород | ПВ-037: «перерабатывается в водород и кислород (Pressurized Ice)» | **не подтверждено**: вики продукт не называет, торговый сайт — Raw Ice → Pressurized Ice (Ferron); лёд в 91 рецепте; сигнатура льда: 4000 / 4300 / 1660 в разных источниках |
| Число переработок | 5–6 в Stanton + Levski; «до 13 в Stanton и 5 в Pyro» [не проверено] | вики «Refining» (28.11.2026): 11 в Stanton, 5 в Pyro, 3 в Nyx; страница «Refinery deck» по-прежнему 6 — вики противоречит себе |
| Время переработки | «студия в часах не публикует» | верно для студии; терминал даёт котировку; гайд 4.10.1: Dinyx ~19 ч, Ferron ~9,5 ч [обзор, не проверено] |
| Выход переработки | не было | **4.5.0: ~85% → ~45% с подъёмом цены** (CIG); гайд 4.10.1 даёт ~93% — противоречие не снято |
| Ёмкость переработок | ПВ-022: «сильно подняли в 4.10.2 PTU» | подтверждено: поднята и вынесена в данные, на LIVE с 4.10.2 |
| Качество | ПВ-022: «0–1000», «Stanton ~200, Pyro 500+» | CIG пишет 0–1000; вики — **245–1000** на спавне; с 4.8 фиксированные значения (7 ступеней + 1000); в 4.10 качество хранится в персистентности, есть контракты с порогом |
| Ёмкость ROC | 0,8 SCU (по Q&A) | текущая вики-страница ROC: **1,2 SCU**; гайд вики 0,8 [не проверено, что верно] |
| Крафт | ПВ-022: живой с 4.7, расширен в 4.8 | плюс 4.10: модули добычи и рудные поды по чертежам, Wikelo требует крафта; **5.0: станки в Carrack, Ironclad Assault, Clipper**; базостроения и новой переработки сплавов нет |
| Ремонт | ПВ-037: «0–2 в полёте, 3–4 в ангаре» | патч 4.5.0: S1–S2 в полёте, **S3+ только на станции** (уточнение формулировки) |
| Сальваж → переработка | ПВ-037: 4.3.2 — строительный материал перерабатывается | подтверждено; три типа по размеру сальважника, лёгкий быстрее, тяжёлый выгоднее |

---

## 10. Картинки

Папка: `/mnt/project-files/cascade/practices/images/ПВ-039/` (кредиты — `CREDITS-mine.md`). Хосты starcitizen.tools, api.star-citizen.wiki и robertsspaceindustries.com из этой среды не отдают файлы; скачивалось только с media.robertsspaceindustries.com и support.robertsspaceindustries.com. Поэтому **нет снимка терминала переработки с методами и окна качества/чертежа фабрикатора** (на RSI они лежат на закрытом хосте `robertsspaceindustries.com/i/…`, имена: `Ui_many_scu_varying_quality_BEHR`, `Ui_many_scu_best_quality_BEHR` из гида 19652). Снимки палубы переработки уже есть в ПВ-037 (`refine_*`).

- `mine_scan_rock_composition_ui_3x.png` — скан камня: состав, масса, сопротивление, нестабильность (UI 3.x)
- `mine_laser_throttle_green_zone_ui_3x.png` — газ лазера и энергия камня в зелёной зоне (UI 3.x)
- `mine_extraction_mode_ui_3x.png` — сбор фиолетовых осколков, 0,214 SCU/s (UI 3.x)
- `mine_prospector_surface_mining.jpg` — Prospector режет породу на поверхности
- `mine_golem_asteroid_laser.jpg` — Drake Golem у астероида
- `mine_breaker_station_laser_keeger.jpg` — станция-дробилка в поясе Keeger (4.7)
- `mine_roc_and_hand_mining.jpg` — ROC и пеший шахтёр с мультитулом в одном кадре
- `mine_rocds_mining_seat.jpg` — кресло оператора лазера ROC-DS
- `mine_rocds_cave.jpg` — ROC-DS в пещере
- `mine_roc_beside_ship.jpg` — ROC рядом с кораблём-перевозчиком
- `craft_fabricator_terminal.jpg` — RediMake Item Fabricator, игрок у экрана
- `craft_fabricator_tractor_beam.jpg` — фабрикатор переносят тракторным лучом

---

## 11. Источники

Все прочитаны 2026-12-20.

| Название | Автор / студия | Опубликовано | URL |
| --- | --- | --- | --- |
| Update: Alpha 5.0.0 | Star Citizen Wiki | 2026-12-18 (сборка) | https://starcitizen.tools/Update:Star_Citizen_Alpha_5.0.0 |
| Star Citizen Latest Patch: Alpha 5.0 | starcitizenenlistment | 2026-12 | https://starcitizenenlistment.com/star-citizen-latest-patch.html |
| Versions & Patch Notes | starcitizenrehber | 2026-12 | https://starcitizenrehber.web.tr/en/versiyon |
| Alpha 4.2 | Star Citizen Wiki (цитирует CIG) | 2025-06-19 | https://starcitizen.tools/4.2 |
| Alpha 4.5 | Star Citizen Wiki (цитирует CIG) | 2025-12-17 | https://starcitizen.tools/4.5 |
| Alpha 4.7 | Star Citizen Wiki (цитирует CIG) | 2026-03-25 | https://starcitizen.tools/4.7 |
| Alpha 4.8 | Star Citizen Wiki (цитирует CIG) | 2026-05-14 | https://starcitizen.tools/4.8 |
| Alpha 4.9 | Star Citizen Wiki (цитирует CIG) | 2026-07-15 | https://starcitizen.tools/4.9 |
| Alpha 4.10.0 | Star Citizen Wiki (цитирует CIG) | 2026-08-26 | https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 |
| Industrial Gameplay Guide (Comm-Link 20050) | CIG / RSI | ~2025 (зеркало) | https://api.star-citizen.wiki/comm-links/20050 |
| Mining Basics (База знаний) | CIG / RSI | обновлена 2026-06-08 | https://support.robertsspaceindustries.com/hc/en-us/articles/360007611573 |
| Crafting Gameplay Guide (Comm-Link 19652) | CIG / RSI | 2026-03-26 | https://api.star-citizen.wiki/comm-links/19652 |
| Alpha 4.7: Welcome to the Rock (Comm-Link 21038) | CIG / RSI | 2026-03 | https://api.star-citizen.wiki/comm-links/21038 |
| Salvage and Repair Guide (Comm-Link 19070) | CIG / RSI | под 4.4 | https://api.star-citizen.wiki/comm-links/19070 |
| Q&A: Drake Golem | CIG / RSI | 2025-03-27 | https://starcitizen.tools/Comm-Link:Q%26A_-_Drake_Golem |
| Drake Golem (Comm-Link 20410) | CIG / RSI | 2025-03 | https://api.star-citizen.wiki/comm-links/20410 |
| Q&A: ARGO MOLE | CIG / RSI | 2019-12-21 | https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_MOLE |
| Q&A: Greycat ROC-DS | CIG / RSI | 2021-04-22 | https://starcitizen.tools/Comm-Link:Q%26A_-_Greycat_ROC-DS |
| Greycat Industrial ROC – ROC-DS (Comm-Link 18059) | CIG / RSI | 2020–2021 | https://api.star-citizen.wiki/comm-links/18059 |
| Q&A: RSI Arrastra | CIG / RSI | 2023-12-08 | https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Arrastra |
| Q&A: MISC Expanse | CIG / RSI | 2022 (зеркало 2026-05-25) | https://api.star-citizen.wiki/api/comm-links/18635 |
| Q&A: RSI Galaxy | CIG / RSI | зеркало 2026-05-25 | https://api.star-citizen.wiki/api/comm-links/19041 |
| Star Citizen Careers – Mining | CIG / RSI | 2015-02-21 | https://starcitizen.tools/Comm-Link:Star_Citizen_Careers_-_Mining |
| Alpha 3.12 – Assault on Stanton (Comm-Link 17868) | CIG / RSI | 2020-12-17 | https://api.star-citizen.wiki/comm-links/17868 |
| Feedback 4.7 quality system inventory bloat | Green_Furian, Spectrum | 2026-04-03 | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/feedback-4-7-quality-system-inventory-bloat-1-1000 |
| Alpha 4.6 introducing new industrial missions | Nicou-CIG, Spectrum | 2026-02-11 | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/alpha-4-6-introducing-new-industrial-missions |
| Mining | Star Citizen Wiki | правка 2026-11-28 | https://starcitizen.tools/Mining |
| Guide:Mining | Star Citizen Wiki | правка 2026-05-31 | https://starcitizen.tools/Guide:Mining |
| Mining gadgets | Star Citizen Wiki | — | https://starcitizen.tools/Mining_gadgets |
| Ore quality | Star Citizen Wiki | правка 2026-09-14 | https://starcitizen.tools/Ore_quality |
| Refining | Star Citizen Wiki | правка 2026-11-28 | https://starcitizen.tools/Refining |
| Refinery deck | Star Citizen Wiki | — | https://starcitizen.tools/Refinery_deck |
| Raw Ice / Pressurized Ice | Star Citizen Wiki | правка 2026-09-24 | https://starcitizen.tools/Raw_Ice |
| Quantanium | Star Citizen Wiki | — | https://starcitizen.tools/Quantanium |
| Aslarite (Raw) | Star Citizen Wiki | — | https://starcitizen.tools/Aslarite_(Raw) |
| Glaciem Ring (данные локации) | Star Citizen Wiki API | — | https://api.star-citizen.wiki/locations/glaciem-ring |
| Pressurized Ice (предмет) | Star Citizen Wiki API | 4.10.3 | https://api.star-citizen.wiki/items/pressurized-ice-5 |
| MISC Prospector | Star Citizen Wiki | правка 2026-11-25 | https://starcitizen.tools/MISC_Prospector |
| Golem | Star Citizen Wiki | правка 2026-11-25 | https://starcitizen.tools/Golem |
| ROC | Star Citizen Wiki | правка 2026-11-25 | https://starcitizen.tools/ROC |
| ATLS GEO | Star Citizen Wiki | — | https://starcitizen.tools/ATLS_GEO |
| OreBit Mining Attachment | Star Citizen Wiki | — | https://starcitizen.tools/OreBit_Mining_Attachment |
| Expanse | Star Citizen Wiki | правка 2026-09-19 | https://starcitizen.tools/Expanse |
| RSI Galaxy | Star Citizen Wiki | — | https://starcitizen.tools/RSI_Galaxy |
| RediMake Item Fabricator | Star Citizen Wiki | правка 2026-09-19 | https://starcitizen.tools/RediMake_Item_Fabricator |
| Star Citizen 4.10 Patch Breakdown | F. Lipton, Elyxir.gg | 2026-08-27 | https://www.elyxir.gg/news/star-citizen/star-citizen-410-patch-breakdown-instancing-mining-quality-salvage-changes-and-key-hidden-updates |
| Star Citizen 4.10 Overview | F. Lipton, Elyxir.gg | 2026-08-25 | https://www.elyxir.gg/news/star-citizen/star-citizen-410-overview-key-features-mining-changes-and-pu-fixes |
| Star Citizen 4.5 Industry Changes Explained | F. Lipton, Elyxir.gg | 2025-12-19 | https://www.elyxir.gg/guide/star-citizen/star-citizen-45-industry-changes-explained-engineering-cargo-fixes-reclaimer-refining-and-the-new-profit-meta |
| 4.10.2 PTU: October Contract, Refinery and VR Changes | The Impound | 2026-10 | https://theimpound.com/blogs/star-citizen-news/star-citizen-4-10-2-ptu-october-contract-refinery-and-vr-changes |
| Genesis Tech Preview, 4.10.2 Refinery Changes | StarZen (по видео supermacbrother) | 2026-10-02 | https://www.starzen.space/t/star-citizen-genesis-tech-preview-tonight-4-10-2-refinery-changes-distribution-centre-updates/39638 |
| Crafting Guide: Materials, Fabricators and Refinery Capacity | The Impound | 2026-10-06 | https://theimpound.com/en-de/blogs/guides/star-citizen-crafting-materials-fabricators-october-2026 |
| Refinery Guide: Work Orders, Methods and Collecting | The Impound | 2026-10-06 | https://theimpound.com/blogs/guides/star-citizen-refinery-guide-work-orders-methods-and-collecting-your-cargo |
| Refinery Guide Alpha 4.10.1 | Sam Okonkwo, timesaver.gg | 2026-10-03 | https://timesaver.gg/blog/star-citizen-refinery-guide-alpha-4-10-1 |
| Star Citizen Refinery Guide | EXPcarry | обновлено 2026-10-11 | https://expcarry.com/star-citizen-refinery-guide |
| Star Citizen Mining Guide | EXPcarry | обновлено 2026-10-11 | https://expcarry.com/star-citizen-mining-guide |
| Base Building Explained | EXPcarry | обновлено 2026-10-12 | https://expcarry.com/star-citizen-base-building-guide |
| Pressurized Ice (торговая страница) | EXPcarry | — | https://expcarry.com/star-citizen-pressurized-ice |
| 4.7 Mining Guide | RCHM, GGWTB | 2026-03-20 | https://ggwtb.com/blog/star-citizen-4-7-mining-guide-best-ships--builds--quality-system-profit-tips |
| Mining Guide 2026 | RCHM, GGWTB | 2026-06-09 | https://ggwtb.com/blog/star-citizen-mining-guide-2026-find--fracture--refine--and-sell-ore-fast |
| Arrastra Guide, Specs & Features | The Impound | 2026-07-23 | https://theimpound.com/blogs/ships-and-vehicles/arrastra-guide-specs-features |
| Alpha 4.7 Welcome to the Rock | Alessio Palumbo, Wccftech | 2026-03-27 | https://wccftech.com/star-citizen-alpha-4-7-welcome-to-the-rock-crafting/ |
| PTU 5.0.0, mining fixes | cavalera.news | 2026-12-04 | https://cavalera.news/editions/2026-12-04 |
| Alpha 5.0 Patch Watch details | Kipp Stryxs, MMOHuts | 2026-12-05 | https://mmohuts.com/news/star-citizen-alpha-5-0-patch-watch-details-ai-combat-loot-hud-and-ship-changes |
| Никакого CitizenCon в 2026 году | GoHa.ru | 2026-05-09 | https://www.goha.ru/nikakogo-citizencon-v-2026-godu-cloud-imperium-games-menyaet-prioritety-ljjONN |
| Fact Check | dayonecitizen | проверки 2026 | https://dayonecitizen.com/fact-check |
| Rock on: mining updates in 4.8 PTU | Scopique | 2026-04 | https://scopique.github.io/scopique_blog/posts/2026/04/30/rock-on-mining-updates-in-star-citizen-4-8-ptu/ |
| Mining and crafting and decision making | Scopique | 2026-04 | https://scopique.github.io/scopique_blog/posts/2026/04/18/mining-and-crafting-and-decision-making/ |
| As usual I jump the gun | Scopique | 2026-03 | https://scopique.github.io/scopique_blog/posts/2026/03/28/as-usual-i-jump-the-gun/ |
| Remi13 mining (головы, модули, гаджеты) | игрок remi13 | патч не указан | https://remi13mining.carrd.co/ |
| Why do we have to use signature numbers | reddit r/starcitizen | дата не видна | https://lr.us.psf.lt/r/starcitizen/comments/1jdcrqb/why_do_we_have_to_use_signature_numbers_to |
| Star Citizen Miners Guide | игрок (Google Sites) | WIP, без даты | https://sites.google.com/view/starcitizenminersguide |
| Rocks Syndicate Datapad | игроки | Alpha 4.x | https://sc-datapad.vercel.app/ |

Не открылись или были пустыми: патчноуты 5.0 PTU на Spectrum (хост не отдал страницу), Patch Watch 4.3.2, вики-страницы Argo MOLE, RSI Arrastra и Drake Golem (ошибка сайта; данные взяты из Q&A и страницы «Golem»), MMOPIXEL о будущем переработки.
