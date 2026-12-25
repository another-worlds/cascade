# ПВ-081. Do things in Star Citizen and other science fiction look as if they came out of a drawing (Видно ли у вещей Star Citizen и другой фантастики, что они вышли из чертежа)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-081 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the automatic rifle or «Кречет» is drawn, not later than 2027-03-25 |
| Kept by | the drawings of things (branch `claude/2026-12-25-ox-blueprint`) |
| Domain | look (облик) |
| Also | play (игра), process (процесс) |
| Links | [the audit of the idea](../design/things/idea-audit.md), [the hauler «Вол»](../design/things/ox.md) |

---

Пометки: ✔ страница открыта и слова на ней есть; ○ видна только выдержка поиска, на такой факт не опираемся; ◐ надпись прочитана глазами
на снимке; **[вывод]** наше мнение. Цитаты со страниц сверены программой со скачанными текстами: 63 из 63 нашлись. Ещё шесть надписей
прочитаны только глазами. Чужих картинок в репозитории нет, только ссылки.

**Зачем этот обзор.** Лёша, 25 декабря: «Возьми вот референсы кораблей Star Citizen, оружия Star Citizen и в реальной жизни, и в других
sci-fi. То есть там вот эта разметка, она добавляет продуманности всей системы».

## Вопрос

Видно ли в Star Citizen и другой фантастике, что вещь вышла из чертежа: запрос, из него устройство, из устройства форма, а наружу раскрыта
часть паспорта? И где эта цепочка рвётся?

## Вывод в одну строку

Для вещей берём запрос первым, лучше с двумя несогласными заказчиками, а метку ставим от опасной части к человеку, чтобы вещь выдержала
взгляд вблизи, ценой того, что общего листа наклеек на всех у нас не будет **[вывод]**.

## Сводка

1. **Характер даёт спор запросов.** Drake Cutlass задуман как военный истребитель с нелепо большим корпусом под добычу.
2. **Хорошая метка стоит у опасной части и показывает от неё.** У Argo RAFT у каждого сопла стрелка «DANGER» в сторону среза.
3. **Изготовитель виден и по тому, о чём он молчит.** Drake оставляет механику открытой, даже если это опасно.
4. **В самой студии метка рождается не из чертежа.** Её кладут в конце с общего листа, а сценаристы проверяют, подходит ли она миру.
   След чертежа там изображают, а не выводят **[вывод]**.
5. **Метка переживает свой запрос.** RAFT рисовали перевозчиком опасных грузов, вышел обычный грузовик, а знаки остались.
6. **Много формы идёт не от дела.** Студия шесть раз ответила игрокам, что деталь ничего не делает.
7. **Лишняя метка вредит доверию.** Игроки Space Engineers смеются над знаком тока на двери.
8. **Игру метка меняет только там, где за ней стоит действие:** слабое место в Horizon, место реза в Shipbreaker.

## Разборы

### Star Citizen: запрос и форма

1. **Правила вида Drake, Buccaneer.** Cloud Imperium, 3.06.2016, вопросы и ответы, часть II, разбор дизайнера Мэтта Шермана.
   Главное правило «Function is King»: механика открыта, шасси не прячется, стёкла плоские, чтобы их было легко менять.
   ✔ «They leave many mechanical features entirely exposed even if it becomes a hazard because in their mind it makes
   repair/modifications much easier.»
   ✔ «Glass on their canopies also tend to remain very flat, making them easier to replace and manufacture in the event of a
   fracture.» [страница](https://starcitizen.tools/Comm-Link:Q%26A_-_Drake_Buccaneer_-_Part_II)
2. **Запрос на Drake Cutlass, данный художнику.** Cloud Imperium, 13.11.2015. Опубликован текст, по которому Джим Мартин рисовал
   корабль: законное дело (местное ополчение, поиск и спасение), а на деле пиратство. Образец в истории: дешёвый немецкий He 162
   конца Второй мировой.
   ✔ «This is the same material provided to Chris and to Jim Martin upon which to base his concept artwork.»
   ✔ «so it has the appearance of a military fighter, but mated to an awkwardly larger hull for collecting loot»
   [страница](https://starcitizen.tools/Comm-Link:Design_Notes_-_Sharpening_the_Cutlass)
3. **Тот же Cutlass внутри мира.** Cloud Imperium, портрет компании Drake, 8.01.2014. Корабль проиграл военный конкурс и ушёл
   гражданским.
   ✔ «The specs were for a low-cost configurable space fighter that could be constructed rapidly to outfit distant home defense
   squadrons in times of need.» [страница](https://starcitizen.tools/Comm-Link:Portfolio_-_Drake_Interplanetary)
4. **RSI Constellation, художник Райан Чёрч.** Cloud Imperium, 15.11.2012. Сперва требования заказчика: размер, манёвр, экипаж,
   задача. Но труднее всего ему далась не функция, а силуэт, см. «Против мысли».
   ✔ «The process of designing ships for Chris starts with his description of all of the subjective and objective requirements»
   ✔ «that ‘squint your eyes’ shape is always the first- and hardest- part of the assignment»
   [страница](https://api.star-citizen.wiki/comm-links/12783)
5. **Argo MPUV внутри мира.** Cloud Imperium, портрет Argo, 21.09.2016. Фирма делала поезда, теряла время на перегрузке, поэтому
   встроила свой замок для контейнера прямо в раму буксира.
   ✔ «Incorporating their lock and latch system into the craft’s frame, it streamlined the loading process significantly.»
   [страница](https://starcitizen.tools/Comm-Link:Portfolio_-_Argo_Astronautics)
6. **Tumbril DX20 внутри мира.** Cloud Imperium, портрет Tumbril, 11.09.2019. Марка выросла из машины для песчаной планеты,
   собранной из старой погрузочной тележки, и попала на войну почти без переделок.
   ✔ «Tumbril’s DX20 was so well designed that they were combat ready with only minor modifications.»
   [страница](https://starcitizen.tools/Comm-Link:Portfolio_-_Tumbril_Land_Systems)
7. **MISC Starfarer, заправщик.** Cloud Imperium, портрет MISC, 19.12.2013. Баки вварены в силовой каркас, и названа причина:
   безопасность.
   ✔ «Starfarers carry massive internal fuel tanks that are welded directly to the ship’s core superstructure, making them
   significantly safer than a modified transport.» [страница](https://starcitizen.tools/Comm-Link:Portfolio_-_MISC)
8. **Argo RAFT, спасённое время как запрос.** Cloud Imperium, 25.11.2021. Корабль построен вокруг контейнера на 32 SCU.
   ✔ «it’s designed from the ground up to support the quick loading and unloading of standardized 32-SCU cargo crates»
   [страница](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_RAFT)
9. **Вид марки берут с прежних машин.** Джон Кру, Cloud Imperium, интервью Massively Overpowered, 20.12.2019, про Argo MOLE.
   ✔ «took quite a few styling cues from them to ensure the companies ships retain a consistent look and style»
   [страница](https://massivelyop.com/2019/12/20/interview-star-citizen-on-the-argo-mole-and-the-future-of-mining-gameplay-in-alpha-3-8/)
10. **Марку различают по швам и лампам.** Cloud Imperium, отчёт за май 2015.
    ✔ «it’s clear what manufacturer does what, has what style of panel lines, what kind of lights»
    [страница](https://starcitizen.tools/Comm-Link:Monthly_Report_-_May_2015)

### Star Citizen: что написано на корпусе и где

11. **Argo RAFT в игре.** ◐ Снимки с выставки IAE 2951. На гондолах сопел стрелка и «DANGER» в сторону среза, жёлто-чёрная
    полоса у передней решётки, на борту рядом знак радиации.
    [бок](https://media.starcitizen.tools/8/80/IAE2951-day7-ARGO-RAFT-side.jpg),
    [корма](https://media.starcitizen.tools/8/82/IAE2951-day7-ARGO-RAFT-rear.jpg)
12. **Argo RAFT в замысле.** Художник Гэвин Розери, арт-директор Пол Джонс, работа 2021, показ 12.07.2022. Корабль назывался
    иначе.
    ✔ «Argo RAFT Hazardous Materials Transport Ship concept for Star Citizen.» На картинке ◐ «ARGO HAZARDOUS MATERIALS FREIGHT»,
    «CAT-1 HAZARD», на опорах «KEEP CLEAR» и «WARNING! GAS MAY VENT SUDDENLY». В выпуске имя уже другое:
    ✔ «RAFT is an acronym for ‘Reinforced Advanced Freight Transport.’»
    [замысел](https://www.artstation.com/artwork/WmVeoX), [выпуск](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_RAFT)
13. **Argo MPUV-1C и MOTH.** ◐ У MPUV лента «CAUTION» прямо под выхлопной трубой, на опоре номер «E2207». У MOTH «DANGER» со
    стрелкой у сопла, «RESCUE» со стрелкой у кабины, «BLAST COVER» у кронштейна.
    [MPUV](https://media.starcitizen.tools/3/36/Argo-mpuv-1c-rear.jpg),
    [MOTH](https://media.starcitizen.tools/4/4d/MOTH_Landed_at_cargo_dock.jpg)
14. **RSI Ursa.** ◐ На крышке колеса «ENGINEER ACCESS ONLY» и знак тока, на стойке подвески жёлтый треугольник, на шине размер
    «565/60 R53» и номер «E2853». [снимок](https://media.starcitizen.tools/7/78/Ursa_in_SelfLand_-_Isometric.jpg)
15. **Drake: Buccaneer, Cutlass, Vulture.** ◐ У Buccaneer на передней кромке и на конце крыла «NO STEP». У Cutlass на снимке
    кормы возле сопел я надписей не разобрал. У трапа Vulture полосы по краям и стрелки по колеям.
    [Buccaneer](https://media.starcitizen.tools/2/25/Buccaneer_Engines.jpg),
    [Cutlass](https://media.starcitizen.tools/7/76/Cutlass_Black_in_SelfLand_-_Rear.jpg),
    [Vulture](https://media.starcitizen.tools/8/85/Invictus-2952-Drake-Vulture-ramp.jpg)
16. **Greycat STV под капотом.** ◐ «CAUTION» по краям полки, куда суют руки, «KEEP CLEAR WHILE IN USE» у бампера. На блоках
    имена их изготовителей, например «JUNO STARWERK»: чужая деталь видна как чужая.
    [снимок](https://media.starcitizen.tools/f/fb/GRIN-STV-3.17.3-front-components.jpg)
17. **Метки проверяют сценаристы.** Cloud Imperium, отчёт за август 2026.
    ✔ «detailed reviews of ships in development to help ensure that the signage and decals are lore-appropriate»
    [страница](https://api.star-citizen.wiki/comm-links/21307)
18. **Метки кладут в конце.** Cloud Imperium, отчёт за май 2023, танк Tumbril Storm.
    ✔ «approached the end of the LOD0 greybox stage, with the team applying materials, poms, and decals to the exterior and
    interior»
    [страница](https://www.rsiserver.com/thread/3000-star-citizen-monthly-report-may-2023/)
19. **Общие листы накладок.** Томас Картер из студии переделывал исходные листы «decal pom»: мелкие лючки и метки с обманом
    глубины. Раскладку сохранил, чтобы не трогать готовые модели. Это слова с ArtStation, прочитаны в копии на Pinterest.
    ✔ «many of the original source files had become either lost between outsourcers or the quality varied wildly»
    ✔ «perfectly re-align over the original layout so no re-modelling was needed»
    [копия](https://www.pinterest.com/pin/408420259960485697/)
20. **Перевёрнутая метка считается ошибкой.** Cloud Imperium, список правок 2.6.0. ✔ «Fixed reversed warning decals on the Grim
    HEX generators.» То же с заправщиком в 3.2.0: ✔ «Fixed some flipped decals on the Starfarer exterior.»
    [2.6.0](https://starcitizen.tools/Update:Star_Citizen_Alpha_2.6.0),
    [3.2.0](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.2.0)

### Star Citizen: оружие

21. **Вид выстрела по марке и виду энергии.** Cloud Imperium, отчёт за март 2017.
    ✔ «bringing in a new system that defines the visual style of a weapon based on manufacturer and energy type»
    [страница](https://starcitizen.tools/Comm-Link:Monthly_Report_-_March_2017)
22. **Корабельное оружие делали по заявкам, потом семьями.** Cloud Imperium, отчёт за июль 2016.
    ✔ «Historically we have been reactive in creating weapons (responding to requests from Design)»
    [страница](https://starcitizen.tools/Comm-Link:Monthly_Report_-_July_2016)
23. **Klaus & Werner внутри мира.** Cloud Imperium, портрет компании, 28.10.2013. Меньше движущихся частей, меньше снабжения.
    ✔ «He long advocated creating weapons with as few moving parts as possible»
    [страница](https://starcitizen.tools/Comm-Link:Portfolio_-_Klaus_%26_Werner)
24. **Что написано на самом оружии.** ◐ Klaus & Werner Arclight II: «SAFE» у предохранителя и треугольник на боковой крышке.
    Gallant: «PUSH» у защёлки батареи. Рельсовое Apocalypse Arms на рисунке: «CAUTION» у раскалённых направляющих. Kastak Coda:
    рычаги механизма снаружи.
    [Arclight](https://media.starcitizen.tools/9/94/Arclight_II_-_Boneyard_-_InGame_CutOut_-_Mesh_BG.jpg),
    [Gallant](https://media.starcitizen.tools/7/7e/Gallant_-_Boneyard_-_InGame_Cutout_-_Mesh_BG.jpg),
    [рельсовое](https://media.starcitizen.tools/a/af/ApocalypseArms_FPS_Railgun_2DAssembly.jpg),
    [Coda](https://media.starcitizen.tools/5/50/Coda_-_Grey_background_-_Left.png)

### Кино

25. **Знаки Рона Кобба, «Чужой», 1979.** Набор значков для буксира «Ностромо», имя дано как у настоящего стандарта. Разбор Дейва
    Эдди, Typeset in the Future, 2014. Среди знаков есть и «кофе».
    ✔ «He named them the Semiotic Standard For All Commercial Trans-Stellar Utility Lifter And Heavy Element Transport
    Spacecraft.»
    [страница](https://typesetinthefuture.com/2014/12/01/alien/)
26. **Кобб: сперва настоящая машина, потом кино.** Книга о «Чужом», приведена в блоге Alien Explorations.
    ✔ «design a spaceship as though it was absolutely real, right down to the fuel tolerances, the centers of gravity, the way
    the engines function, radiation shielding, whatever»
    [страница](https://alienexplorationses.blogspot.com/1979/05/ron-cobb-design-philosophy.html)
27. **«Чужие», броневик M577, внутри мира.** Справочник Ли Бримикомб-Вуда, пересказан на вики. Запрос «Marine 70»: дёшево,
    легко, влезает в десантный корабль. Плата за это: слабая броня.
    ✔ «As a result of the stringent weight restriction in the design requirement, the M577's armor is comparatively light»
    [копия вики](https://web.archive.org/web/2020id_/https://avp.fandom.com/wiki/M577_Armored_Personnel_Carrier)
28. **«Чужие», погрузчик.** Полосы стоят на движущемся крае. Слова сайта поклонников AvP Central, 2026.
    ✔ «Black-and-yellow hazard stripes mark the feet and claw edges so other deck crew can see the moving load.»
    [страница](https://www.avpcentral.com/p-5000-power-loader)
29. **«Луна 2112», Гэвин Розери.** Интервью Splendoid. Чистый пример мысли: знак у двери говорит спасателю, что за ней.
    ✔ «all of the graphics with text mean something»
    ✔ «This graphic key tells the rescuers what hazards they may encounter as they make their way in, opening the bulkhead doors
    one by one.»
    [страница](https://splendoid.net/filminutiae/interview-gavin-rothery-vfx-designer-moon-2009)
30. **«Пространство», «Росинант».** Художники сериала, ArtStation Magazine, 02.2016. Угнанный военный корабль переодели в
    газовоз: метка нарочно врёт. ✔ «he painted it all grey, and put these big gas cylinder tanks all over it»
    [страница](https://magazine.artstation.com/2016/02/scenes-concept-art-expanse/)
31. **«Бегущий по лезвию», Сид Мид.** Интервью 1987 и American Cinematographer. Причина, потом форма: грязный воздух, большой
    кондиционер, горб на крыше. ✔ «the metal looked like it was split in the right place for doors to open»
    ✔ «The original car didn’t have that so you get a big lump on top.»
    [American Cinematographer](https://theasc.com/articles/blade-runner-set-design), [интервью
    1987](https://chadtaylormarginalia.blogspot.com/2011/11/syd-mead-interview-1987.html)
32. **«Марсианин», Артур Макс.** Журнал Discover, 2015. Вещи с настоящим знаком NASA проверяло само NASA.
    ✔ «We were told that anything we wanted to put a NASA logo on had to be run by them.»
    [страница](https://www.discovermagazine.com/the-designer-behind-the-greatest-fake-mars-mission-ever-8199)

### Другие игры

33. **Homeworld и Deserts of Kharak.** Роб Каннингем, GOG, 2017: накладки дают кораблю размер. Виктор Кам, 80 Level, 2016: швы
    рисуют ради вида.
    ✔ «right down to the heavy use of painted decals and tight industrial functional details, it made them feel so real and well
    scaled»
    ✔ «This is mainly the panel lines and any other details that would look cool later on.»
    [GOG](https://www.gog.com/forum/general/interview_homeworlds_rob_cunningham_18367),
    [80 Level](https://80.lv/articles/creating-the-art-of-homeworld-deserts-of-kharak)
34. **Titanfall.** Джоэл Эмсли, книга Prima, 2014. Титан сделан от танка M1 Abrams: как устроен его выхлоп и как рядом с ним
    живёт пехотинец.
    ✔ «how the Abrams exhaust port works, and how a foot soldier would interact with it»
    [страница](https://primagames.com/eguides/titanfall-eguide/behind-the-scenes/art)
35. **Destiny и Halo: запрос марки.** Bungie, 2015, оружейная Häkke: ✔ «Building reliable tools built for soldiers in the field,
    Hakke values simplicity over intricacy.» Warthog внутри мира: гражданская машина 2319 года, после заказа военных получила
    турель и броню.
    ✔ «a pneumatically-powered swivel mount and armored body panels were added to the vehicle»
    [Destiny](https://www.destiny-service.com/2015/07/24/the-taken-king-will-add-largest-armory-ever-with-destiny/),
    [Halopedia](https://www.halopedia.org/M12_Force_Application_Vehicle)

### Где метка меняет игру и где мешает

36. **Horizon.** Guerrilla. Слабые места помечены рисунком на корпусе, но цвета и огней легко дать слишком много.
    ✔ «added textures to show the weak points or interactive components»
    ✔ «you'd end up with a Christmas tree problem, where you have all these kinds of blinking lights and different colors»
    [PlayStation,
    2021](https://blog.playstation.com/2021/11/08/rebuilding-the-awe-inspiring-machines-of-horizon-forbidden-west/),
    [Game Developer](https://www.gamedeveloper.com/design/making-i-horizon-zero-dawn-i-s-machines-feel-like-living-creatures)
37. **Hardspace: Shipbreaker.** Blackbird, 2022. Жёлтое это место реза. Щитки, закрывшие места реза, игроки не приняли.
    ✔ «the structures marked in yellow on the scanner that hold the ship together» ✔ «Players hated it.»
    [Xbox Wire](https://news.xbox.com/en-us/2022/09/21/tackling-your-first-ship-in-hardspace-shipbreaker/),
    [Game
    Developer](https://www.gamedeveloper.com/game-platforms/hardspace-shipbreaker-is-taking-flight-here-s-what-its-devs-learned-in-early-access)
38. **Tumbril Nova.** Cloud Imperium, 22.12.2017. Слабое место следует из устройства: задний вход и открытые гусеницы.
    ✔ «its rear entry point and the exposed parts of its tracks are weak spots»
    [страница](https://starcitizen.tools/Comm-Link:Q%26A_-_Tumbril_Nova)
39. **Star Citizen: детали без дела.** Ответы студии, 2019 по 2024. RAFT: ✔ «These are just rule-of-cool details. They have no
    gameplay functionality.» Anvil Liberator: ✔ «They have no function and are just rule-of-cool bits of geometry.» RSI Perseus:
    ✔ «Currently, they’re decorative.» Argo SRV: ✔ «The dish on the roof is simply a visual styling cue and has no specific
    gameplay attached to it.» Crusader Spirit: ✔ «just a “rule of cool” aesthetic feature and provides no gameplay benefit»
    Aegis Peregrine, про один двигатель вместо двух:
    ✔ «Mostly rule of cool.»
    [RAFT](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_RAFT),
    [Liberator](https://starcitizen.tools/Comm-Link:Q%26A_-_Anvil_Liberator),
    [Perseus](https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Perseus_-_2020-12-09),
    [SRV](https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_SRV_-_2019-02-28),
    [Spirit](https://starcitizen.tools/Comm-Link:Q%26A_-_Crusader_Spirit),
    [Peregrine](https://starcitizen.tools/Comm-Link:Q%26A_-_Aegis_Sabre_Peregrine)
40. **Space Engineers: мнение игрока.** Форум Keen, дата не видна. Наклеек слишком много, и половина бессмысленна.
    ✔ «Half of them don't even make sense. There are high voltage labels on doors.»
    [страница](https://support.keenswh.com/spaceengineers/pc/topic/remove-warning-labels-on-most-blocks)

## Запрос, чертёж, форма, метка

| Вещь | Что было в запросе | Что из-за этого в чертеже | Что видно в форме | Что написано на корпусе | Для кого | Факт |
| --- | --- | --- | --- | --- | --- | --- |
| Drake Cutlass | дешёвый истребитель ополчения, на деле пиратский | большой трюм, луч захвата, второе место | истребитель с нелепо широким корпусом | у сопел на снимке не нашёл | не нашёл | 2, 3, 15 |
| Drake Buccaneer | истребитель, который легко чинить | механика снаружи, шасси не убрано в нишу | голые двигатели, плоские стёкла | «NO STEP» на крыле ◐ | техник на земле | 1, 15 |
| Argo RAFT, замысел | возить опасные грузы | баки снаружи, сопла на опорах | баллоны вдоль борта | «CAT-1 HAZARD», «KEEP CLEAR» ◐ | люди на площадке | 12 |
| Argo RAFT, выпуск | быстро грузить контейнеры по 32 SCU | открытая кассета под контейнеры | рама вместо трюма | «DANGER» у сопел, знак радиации ◐ | люди на площадке | 8, 11 |
| Argo MPUV | убрать простой при перегрузке | замок контейнера в раме | короткий буксир над ящиком | «CAUTION» под выхлопом ◐ | докер | 5, 13 |
| Argo MOTH | не нашёл | кабина под корпусом, сопла рядом | кабина и сопла вплотную ◐ | «DANGER», «RESCUE», «BLAST COVER» ◐ | экипаж, спасатель | 13 |
| RSI Ursa | не нашёл | знак тока на колесе: мотор внутри **[вывод]** | глухая крышка колеса | «ENGINEER ACCESS ONLY» ◐ | механик | 14 |
| Greycat STV | не нашёл | сменные блоки под капотом | капот открывается | «CAUTION», «KEEP CLEAR WHILE IN USE» ◐ | владелец | 16 |
| MISC Starfarer | один корабль и собирает, и раздаёт топливо | баки вварены в каркас | не нашёл | не нашёл | не нашёл | 7 |
| Tumbril Nova | не нашёл | вход сзади, гусеницы открыты | слабые места видны | не нашёл | враг и экипаж | 38 |
| Klaus & Werner | меньше частей, меньше снабжения | сменная батарея | не нашёл | «SAFE», «PUSH» ◐ | стрелок | 23, 24 |
| M577, «Чужие» | легко, дёшево, влезть в десантный корабль | лёгкая броня | плоские борта | не нашёл | не нашёл | 27 |
| Погрузчик, «Чужие» | не нашёл | клешни и ступни движутся | открытая рама | полосы на ступнях и клешнях | команда палубы | 28 |
| База, «Луна 2112» | не нашёл | двери отсекают отсеки | не нашёл | знак опасности у каждой двери | спасатель | 29 |
| «Росинант» | скрыть угнанный военный корабль | не нашёл | серый, с баллонами | раскраска газовоза | враг, обман | 30 |
| Титан, Titanfall | танк, рядом с которым ходит пехота | выхлоп как у Abrams | не нашёл | не нашёл | солдат рядом | 34 |
| Warthog, Halo | вездеход для Луны и Марса, потом армия | турель и броня поверх | багги с турелью | не нашёл | не нашёл | 35 |

**[вывод]** Столбец «для кого» и часть столбцов «чертёж» и «форма» заполнены мной по снимкам и смыслу, источник так прямо не говорит.

## Против мысли

- **Силуэт раньше дела.** Чёрч начинает с формы, которую узнают прищурясь (4). Шесть колёс Mako стали приметой мира, а не
  следствием:
  ✔ «Eventually we decided that six wheels was a characteristic of vehicles in the Mass Effect world»
  [интервью Дерека
  Уоттса](https://primagames.com/eguides/mass-effect-3-eguide/extras/collectors-edition/qa-the-art-direction-of-mass-effect)
- **Деталь ради красоты, и это не стыдно.** Шесть ответов студии Star Citizen (39). Студия говорит об этом прямо, а игроки
  каждый раз спрашивают, зачем эта деталь.
- **Надпись, набранная из головы.** Клавиши самоуничтожения «Ностромо»: «PRANIC LIFT 777», «AGARIC FLY». Оформителю Саймону
  Дирингу срочно нужны были умные слова. ✔ «needed some complex-sounding labels for the keyboard at short notice» Это тот же
  фильм, где есть знаки Кобба. Жалоб зрителей в прочитанном не нашёл. [Typeset in the
  Future](https://typesetinthefuture.com/2014/12/01/alien/).
- **Логика проиграла картинке.** Кобб хотел гладкий тепловой щит на брюхе «Ностромо». Макетчик Билл Пирсон вспоминает:
  ✔ «Our instructions was to encrust the whole craft.» Источник как в факте 26.
- **Детали без назначения как приём.** Английская Википедия о «гриблах», мелких деталях на моделях: ✔ «used to imply mechanical
  function without necessarily having any real purpose» [страница](https://en.wikipedia.org/wiki/Greeble)
- **Полосы ради глубины.** О Крисе Фоссе, Kirkus: ✔ «gaudy stripes and checks emphasizing the perspective, giving depth and
  scale to their bulk»
  [страница](https://www.kirkusreviews.com/news-and-features/articles/genius-chris-foss-hardware/) Сам он, по выдержке E&T,
  связывал полосы с поездами и просто любил их ○.
- **Надписи как шум.** Мид о вывесках: ✔ «I was not distracted by being able to read them so I could enjoy the pure visual
  composite they created» [страница](https://theasc.com/articles/blade-runner-set-design)
- **Предупреждение ради страха.** В Shipbreaker знаки ставит программа: ✔ «such as Danger signs on the bulkheads, for even more
  suspense»
  [Unity](https://unity.com/case-study/shipbreaker)
- **Форма от того, что было под рукой.** M577 в жизни собран на аэродромном тягаче, рисунок Кобба подогнали под его раму:
  ✔ «James Cameron modified Cobb's original designs to fit the ATT77's frame» Источник как в факте 27.
- **Метка пережила запрос:** RAFT (11, 12). **Метка нарочно врёт:** «Росинант» (30). **Метка лишняя:** Space Engineers (40).
- **Как художники отличают верное от насыпанного.** Сайт уроков Pixel Sanctuary, 2026: ✔ «Keep large areas clean; cluster detail
  where it’s functional» и дальше места: двери и люки, двигатели и решётки, лючки обслуживания. Сборщики LEGO, BrickNerd, 2024:
  ✔ «If everything is a detail, then nothing is.» [Pixel
  Sanctuary](https://www.pixelsanctuary.com/tutorials/vehicle-design-thumbnail-to-blueprint),
  [BrickNerd](https://bricknerd.com/home/achieving-greeble-greatness-3-18-24)

**[вывод]** Мысль верна как правило для автора, но не как закон жанра. Зрителю хватает вида правды, пока он не подошёл близко.
Игра, где всё открывается до частей, подпускает близко всегда, поэтому ей бессмысленная метка обойдётся дороже, чем кино.

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **Два запроса, которые спорят** | у вещи появляется характер | Drake Cutlass | [чертёж «Вола»](../design/things/ox.md), дальше автомат и «Кречет» | предложено |
| **Стрелка от опасной части к зоне** | человек видит, куда не вставать | Argo RAFT, погрузчик «Чужих» | метки вещей | предложено |
| **Манера изготовителя: о чём предупреждает, а о чём молчит** | вещи разных заводов различимы без имени | Drake и Argo | запрос, строка «кто отвечал» | предложено |
| **Имя изготовителя на сменном блоке** | чужая деталь видна как чужая | Greycat STV | малый чертёж | предложено |
| **Метка спрашивает, жив ли её запрос** | надпись не врёт | RAFT | слой «что изменили» | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Общий лист наклеек, который кладут в конце | второй столп: у нас всё открывается, и метка без части сразу видна **[вывод]** | отчёты студии |
| Деталь только ради красоты там, куда игрок дотянется | то же | ответы студии |
| Знак опасности ради страха | он приучает не верить знакам | Shipbreaker |

## Идеи для видения

- Угнанный корабль, переодетый в газовоз: метка врёт нарочно, и это поступок хозяина. Сейчас врущих меток не делаем, так решил Лёша.
- Вещь, проигравшая военный конкурс и ушедшая гражданским: готовая история для запроса.

## Открытые вопросы

- [ ] Чёрч начинает с силуэта, а не с дела. Чертёж не заменяет художника: кто из них начинает, решать на каждой вещи.

**Чего не нашли**

- Слов художников Star Citizen о том, почему метка стоит именно здесь. Есть слова о марке, порядке работ и проверке
  сценаристами.
- Случая в Star Citizen, где игрок понял по надписи, куда не вставать, что чинить или куда стрелять. Вреда от выхлопа стоящему
  рядом человеку в прочитанных страницах тоже не нашёл.
- Слов студии о том, что в оружии греется и как это видно. Есть только марка, вид энергии и надписи на снимках.
- Надписей у стыковочных узлов, заправочных горловин и оружейных узлов: на просмотренных снимках не разобрал.
- Разметки ROC, MTC, Cyclone, Storm, X1, Ballista, Spartan крупно. MTC, ROC и Storm видел издали, остальные не разбирал.
- Текста журнала Jump Point: он только для подписчиков. Есть описания выпусков.
- Death Stranding, SnowRunner, «Интерстеллар», Half-Life 2, Apex: о метках на машинах ничего пригодного не нашёл. По этим вещам
  был один поиск на каждую или меньше, SnowRunner и Apex отдельно не искал.
- Статьи Картера и других на ArtStation закрыты от прямого чтения. Часть взята из архива, часть из копии на Pinterest.
- Спор источников: вес тягача для M577. Вики пишет, что сняли 44 тонны балласта, выдержка другого сайта говорит про 35 ○.
- На скольких кораблях стоят метки с одних и тех же листов, источник не говорит. Вывод об этом осторожный.
- Утверждение «RAFT переделали из перевозчика опасных грузов» собрано из двух имён корабля. Прямых слов студии о замене нет.

## Источники

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Q&A Drake Buccaneer II | Cloud Imperium, копия вики | 2016 | да | https://starcitizen.tools/Comm-Link:Q%26A_-_Drake_Buccaneer_-_Part_II |
| Sharpening the Cutlass | Cloud Imperium, копия вики | 2015 | да | https://starcitizen.tools/Comm-Link:Design_Notes_-_Sharpening_the_Cutlass |
| Constellation Mk3, слова Чёрча | Cloud Imperium, копия API вики | 2012 | частями | https://api.star-citizen.wiki/comm-links/12783 |
| Портреты Drake, MISC, Klaus & Werner | Cloud Imperium, копия вики | 2013-2014 | частями | https://starcitizen.tools/Comm-Link:Portfolio_-_Drake_Interplanetary |
| Портреты Argo, Tumbril, Greycat | Cloud Imperium, копия вики | 2016-2020 | частями | https://starcitizen.tools/Comm-Link:Portfolio_-_Argo_Astronautics |
| Q&A RAFT, SRV, Liberator, Perseus, Spirit, Peregrine, Nova | Cloud Imperium, копия вики | 2017-2024 | частями | https://starcitizen.tools/Comm-Link:Q%26A_-_ARGO_RAFT |
| Месячные отчёты | Cloud Imperium, копии | 2015-2026 | частями | https://api.star-citizen.wiki/comm-links/21307 |
| Списки правок 2.6.0 и 3.2.0 | Star Citizen Wiki | 2016-2018 | частями | https://starcitizen.tools/Update:Star_Citizen_Alpha_2.6.0 |
| Снимки кораблей и оружия | Star Citizen Wiki, студия и игроки | 2018-2026 | да, глазами | https://starcitizen.tools/RAFT |
| RAFT Hazardous Materials | Гэвин Розери, ArtStation, из архива | 2022 | да | https://www.artstation.com/artwork/WmVeoX |
| Utilitarian Decal Sheet | Томас Картер, копия Pinterest | не нашёл | частями | https://www.pinterest.com/pin/408420259960485697/ |
| Интервью об Argo MOLE | Massively Overpowered | 2019 | частями | https://massivelyop.com/2019/12/20/interview-star-citizen-on-the-argo-mole-and-the-future-of-mining-gameplay-in-alpha-3-8/ |
| Alien | Typeset in the Future | 2014 | частями | https://typesetinthefuture.com/2014/12/01/alien/ |
| Ron Cobb's design philosophy | Alien Explorations | не нашёл | да | https://alienexplorationses.blogspot.com/1979/05/ron-cobb-design-philosophy.html |
| M577 | AvP Wiki, копия архива | 2020 | частями | https://web.archive.org/web/2020id_/https://avp.fandom.com/wiki/M577_Armored_Personnel_Carrier |
| P-5000 Power Loader | AvP Central, поклонники | 2026 | частями | https://www.avpcentral.com/p-5000-power-loader |
| Интервью Розери о «Луне» | Splendoid | не ясно | да | https://splendoid.net/filminutiae/interview-gavin-rothery-vfx-designer-moon-2009 |
| Concept art of The Expanse | ArtStation Magazine | 2016 | частями | https://magazine.artstation.com/2016/02/scenes-concept-art-expanse/ |
| Set design of Blade Runner | American Cinematographer | не проверил | частями | https://theasc.com/articles/blade-runner-set-design |
| Интервью Мида | Чад Тейлор, блог | 1987, в сети 2011 | частями | https://chadtaylormarginalia.blogspot.com/2011/11/syd-mead-interview-1987.html |
| Designer of The Martian | Discover | 2015 | частями | https://www.discovermagazine.com/the-designer-behind-the-greatest-fake-mars-mission-ever-8199 |
| Интервью Каннингема | GOG | 2017 | да | https://www.gog.com/forum/general/interview_homeworlds_rob_cunningham_18367 |
| Art of Deserts of Kharak | 80 Level | 2016 | да | https://80.lv/articles/creating-the-art-of-homeworld-deserts-of-kharak |
| Titanfall, об искусстве | Prima Games | 2014 | частями | https://primagames.com/eguides/titanfall-eguide/behind-the-scenes/art |
| Mass Effect, об искусстве | Prima Games | 2012 | частями | https://primagames.com/eguides/mass-effect-3-eguide/extras/collectors-edition/qa-the-art-direction-of-mass-effect |
| Оружейные Destiny | Destiny-Service, пересказ Bungie | 2015 | да | https://www.destiny-service.com/2015/07/24/the-taken-king-will-add-largest-armory-ever-with-destiny/ |
| Warthog | Halopedia | не ясно | частями | https://www.halopedia.org/M12_Force_Application_Vehicle |
| Машины Horizon | PlayStation Blog | 2021 | частями | https://blog.playstation.com/2021/11/08/rebuilding-the-awe-inspiring-machines-of-horizon-forbidden-west/ |
| Машины Horizon | Game Developer | не проверил | частями | https://www.gamedeveloper.com/design/making-i-horizon-zero-dawn-i-s-machines-feel-like-living-creatures |
| Shipbreaker | Xbox Wire, Game Developer, Unity | 2022 | частями | https://news.xbox.com/en-us/2022/09/21/tackling-your-first-ship-in-hardspace-shipbreaker/ |
| Remove Warning Labels | форум Keen | не ясно | да | https://support.keenswh.com/spaceengineers/pc/topic/remove-warning-labels-on-most-blocks |
| Greeble | Википедия | не ясно | частями | https://en.wikipedia.org/wiki/Greeble |
| Chris Foss, Hardware | Kirkus Reviews | не проверил | частями | https://www.kirkusreviews.com/news-and-features/articles/genius-chris-foss-hardware/ |
| Интервью Фосса | E&T | 2013 | нет, выдержка | https://eandt.theiet.org/2013/08/12/sci-fi-artist-chris-foss-talks-through-his-inspirations |
| Уроки о машинах и гриблах | Pixel Sanctuary, BrickNerd | 2026, 2024 | частями | https://bricknerd.com/home/achieving-greeble-greatness-3-18-24 |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | чертежи вещей | создано | 40 фактов |
