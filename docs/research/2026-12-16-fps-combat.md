# ПВ-021. Combat on foot: FPS fights on stations, ships and in bunkers (Пеший бой)

Status: draft, 2026-12-16; copied into the repository 2026-12-20. Source: the Claude Doc https://claude.ai/artifact/PdxjMrB8jJhVgMu57i7XvQ; the Doc may grow, and a later addition is copied here too. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

**Картинки, 2026-12-24.** Репозиторий открытый, поэтому чужих картинок в нём нет (Лёша: «Да, убирай картинки»). На месте каждой стоит ссылка на источник. Слова «копия» и имена файлов ниже относятся к копиям, которые теперь хранятся вне репозитория; чья картинка и откуда, записано в папке, на которую ссылается текст.

| Field | Value |
| --- | --- |
| ID | ПВ-021 |
| Created | 2026-12-16 |
| Domain | play |
| Also | look, interface |
| Tags | combat, body-and-hands, ships, stations-and-cities, feel |
| In one line | Tactical combat on foot: wounds by body zone, shield and armour as two layers, medicine in three levels, looting in the world |

---

## ПВ-021. Пеший бой: как устроить FPS-бой на станциях, кораблях и в бункерах (полный текст)

Dec 16, 2026 · @Alex

Лучшие пешие бои держатся не на уроне, а на решениях с ценой: что лечить, куда идти, когда открыть дверь, что унести с тела. Для Cascade это значит тактический бой с ранами по частям тела, двумя слоями защиты (щит и броня), медициной в три уровня и обыском прямо в мире.

| Поле | Значение |
| --- | --- |
| ID | ПВ-021 |
| Статус | черновик |
| Создан | 2026-12-16 |
| Проверен | 2026-12-16 |
| Следующая проверка | перед решением по срезу «Пеший бой», не позже 2027-03-16 |
| Ведёт | тред «FPS-бои для среза Cascade» |
| Домен | игра |
| Также | облик, интерфейс |
| Теги | бой, тело-и-руки, корабли, станции-и-города, ощущение |
| Связи | ПВ-006 (сборка и разборка оружия, немедленные действия при задержке: отсюда ремонт оружия в бою); ПВ-010 (лестница подъёма груза: так несут тяжёлый лут); ПВ-012 (правила BODY и WORLD: всегда в теле, без загрузок); ПВ-019 и решение 10 (штатная работа со стандартными модулями быстрая, сложность живёт в другом месте); ПВ-020 (груз между станциями: медгель, патроны и лут — это груз); ПВ-022 (крафт оружия на верстаках: оружие из крафта идёт в этот бой); правило BODY-3 (у каждого интерфейса есть носитель в мире или на теле) |

## Вопрос

Как устроить пеший бой от первого лица в Cascade: на станциях, внутри кораблей при абордаже, в планетарных бункерах и в невесомости, чтобы он был глубоким и красивым, как просил Лёша: «Вдохновись пожалуйста лучшими практиками и красивейшими образами. Бери все по максимальному масштабу и глубине» \[А, 2026-12-16\]. Бой входит в этап Б грейбокса \[А, 2026-12-14\], оружие собирается из модулей, лазерное и баллистическое «как в Star Citizen» \[А, 2026-12-12\].

## Вывод в одну строку

Для Cascade, где игрок всегда в теле, оружие и броня собраны из модулей, а снаряжение после смерти лежит на месте гибели, при риске сделать бой то аркадой с регенерацией, то таблицей аптечек, берём тактический бой с ранами по зонам тела, щитом и бронёй как двумя слоями, медициной в три уровня и обыском в мире, а не регенерацию за укрытием и инвентарь в меню, чтобы каждый бой был решением с ценой и рождал работу для медиков, оружейников и перевозчиков, ценой более медленного темпа и более высокого порога входа.

## Сводка

- **Темп задают не очки здоровья, а то, что вокруг.** Star Citizen не публикует TTK, но держит темп ранами, перезарядкой из рюкзака и медициной, которая требует времени и препаратов. Нам нужна двухступенчатая шкала: без защиты 1–3 попадания, в полной защите 1,5–3 с огня.
- **Две фазы защиты разводят лазер и баллистику по механике, а не по цифрам.** Щит как модуль брони снимается лазером, броня держит пулю по классу пробития (Halo и Tarkov). В Star Citizen лазер отличается от пули почти только числами, это мы не берём.
- **Раны по зонам тела с понятным эффектом и тремя степенями.** Рука мешает целиться, нога замедляет, тяжёлая рана лечится только в медотсеке. Травма наступает по порогу урона, а не случайно (Star Citizen 4.4).
- **Медицина в три уровня:** в бою остановить кровь, в поле наложить шину ценой максимума, в медотсеке вылечить полностью. Лечение весело, когда это решение под давлением, и скучно, когда это обязательные нажатия после боя.
- **Смерть уже почти extraction.** Тело и снаряжение остаются на месте, новое тело просыпается в медотсеке по импринту. Возрождение становится ресурсом (медгель, радиус кровати, права владельца), а спасение раненого — контрактом для других.
- **Дверь и шлюз — главный носитель напряжения.** Инструменты покупают информацию ценой шума или времени: зонд под дверь, щель, клин, подрыв (Ready or Not). Состояние корабля определяет бой: свет, воздух и гравитация выключаются по модулям.
- **Красота — это шов.** Стандартный модуль людей, вросший в выращенную ткань врага. Один выстрел даёт два ответа: металл станции искрит, выращенная броня брызжет и парит. Тишина вакуума после грохота коридора — главный звуковой образ.

## Разборы

Разбор идёт по механикам сквозь игры. Полные заметки с фактами и ссылками лежат в трёх файлах общей папки: cascade/fps-combat/research/2026-12-16-star-citizen-fps.md (Star Citizen, 86 страниц), 2026-12-16-fps-practices.md (другие игры и доклады GDC, 80 страниц), 2026-12-16-imagery-spaces-feel.md (образы, пространства, звук, 75 страниц). Здесь главное.

### Темп и время до убийства (TTK)

- **Что смотрели:** патч Star Citizen 3.23, Star Marine, таблицы TTK Apex, Insurgency, Tarkov, эссе о TTK.
- **Как устроено:** в Star Citizen измеренного TTK нет; после 3.23 пистолет убивает тремя выстрелами в грудь в средней броне и четырьмя в тяжёлой, снайпер больше не убивает одним выстрелом в тело ([3.23](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0) \[вики\]). Apex: 2,1 с на 150 HP, 2,7 с на 200 HP при всех попаданиях в корпус ([GameRevolution](https://www.gamerevolution.com/?p=492585) \[обзор\]). Insurgency: 1–2 попадания ([Xbox Wire](https://news.xbox.com/en-us/2021/09/13/creating-immersion-and-intensity-in-insurgency-sandstorm/) \[студия\]). Высокий TTK даёт сильному игроку время отыграться после засады, низкий отдаёт бой тому, кто увидел первым ([эссе](https://urscrubb.substack.com/p/time-to-kill-is-the-new-aim-assist) \[обзор\]). Halo строит встречи петлями: 3 с действия, 30 с схватки, около 3 мин на всю встречу ([интервью Griesemer](https://www.engadget.com/2011-07-14-half-minute-halo-an-interview-with-jaime-griesemer.html) \[студия\]).
- **Почему работает:** \[вывод\] низкий TTK делает главным обнаружение (звук, засада), высокий делает главным перестрелку и выдержку. Смешанная шкала даёт обе игры: кто снял защиту, тот уязвим.
- **Для Cascade:** \[вывод\] без щита и брони 1–3 попадания из винтовки, в полной защите 1,5–3 с непрерывного огня. Модули защиты становятся решением, а не прибавкой к числу.

### Защита: щит, броня, пробитие

- **Как устроено:** броня Star Citizen снижает урон примерно на 20 % (лёгкая), 30 % (средняя), 40 % (тяжёлая) и 78–88 % (сверхтяжёлая BUL-H4 весом 160 кг); защищает только закрытую часть тела; держит ещё температуру и радиацию, а торс задаёт порты под оружие, магазины и рюкзак ([Citadel](https://starcitizen.tools/Citadel_Core_Base), [BUL-H4](https://starcitizen.tools/BUL-H4_Armor) \[вики\]). Tarkov: классы 1–6, шанс пробития зависит от класса, остатка прочности и пробития пули, класс 4 требует около 40 пробития ([вики EFT](https://wiki.biligame.com/eft/Health_system) \[вики\]). Halo: щит восстанавливается после паузы без урона, плазма лучше по щиту, пули по телу ([Bungie fan archive](https://badcyborg.bungie.org/Halo/CombatTips/ShieldAndHealth.html) \[игроки\]).
- **Почему работает:** \[вывод\] два слоя дают два вопроса: чем снять щит и чем пробить броню. Это и есть причина носить два оружия разных семейств.
- **Для Cascade:** \[вывод\] щит — модуль брони, питается от её батареи; лазер быстро снимает щит и жжёт прочность брони, пуля слабо берёт щит и пробивает броню по классу. Выращенная броня врага зарастает, лазер прижигает и останавливает зарастание.

### Раны и медицина

- **Как устроено:** Star Citizen с 4.3.1 даёт три степени травм на руки, ноги, торс и голову: тяжёлая рана руки не даёт держать оружие, ноги — укладывает; тяжёлая лечится только на кровати высшего уровня ([гайд CIG](https://api.star-citizen.wiki/comm-links/20750) \[CIG\]). С 4.4 травма наступает по порогу урона, а не случайно, и служит сигналом «пора отдохнуть» ([PCGamesN](https://www.pcgamesn.com/star-citizen/alpha-4-4-update-player-injuries) \[обзор\]). Нумерация у них обратная (T1 тяжёлая), и это путает даже авторов гайдов. Tarkov: 7 зон и 440 HP, переломы, лёгкое и тяжёлое кровотечение, хирургия возвращает конечность со сниженным максимумом ([win.gg](https://win.gg/news/the-ultimate-tarkov-healing-guide-2024/) \[обзор\]). Arma Reforger: бинт, жгут, физраствор, морфин, около 60 с на цикл ([guided.news](https://guided.news/en/news/arma-reforger-health-update-medical-system-content/) \[обзор\]). Hunt: здоровье кусками по 25 и 50, восстанавливается только внутри куска ([вики Hunt](https://huntshowdown.fandom.com/wiki/Conditions) \[вики\]). Лечение весело, когда есть выбор инструмента, лекарь остаётся в бою и эффект виден ([Tuts+](https://code.tutsplus.com/making-healing-fun--cms-26273t) \[обзор\]).
- **Почему работает:** \[вывод\] рана по зоне превращает каждое попадание в историю: шина или бег, жгут или стрельба. Рутиной лечение становится, когда это обязательная цепочка нажатий вне угрозы.
- **Для Cascade:** \[вывод\] три уровня: в бою (гемостат или стимулятор, секунды, одна рука занята), в поле (шина, пластырь на костюм, снижает максимум до медотсека), медотсек корабля или станции (полное лечение). Степени называем словами: лёгкая, средняя, тяжёлая.

### Смерть, возрождение и потеря снаряжения

- **Как устроено:** Star Citizen: при нуле здоровья игрок падает и ждёт помощи; таймер короче при кровотечении и в мороз; маяк спасения становится контрактом с наградой 15 000 aUEC ([гайд CIG](https://api.star-citizen.wiki/comm-links/20750) \[CIG\]). Возрождение идёт в медкровати с импринтом, тратит медгель, радиус зависит от уровня кровати (50 км, 8000 км, 750 млн км); кровати можно разрушить, у них есть права владельца ([Life, Death, and Life Again](https://api.star-citizen.wiki/comm-links/20755) \[CIG\]). С 4.1 надетое возвращается с игроком, содержимое рюкзака остаётся на теле для других ([Simulation Daily](https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/) \[обзор\]). Marathon продаёт потерю всего снаряжения как «хорошую историю» ([PC Gamer](https://pcgamer.com/games/fps/bungie-says-marathon-is-about-losing-all-your-gear-but-still-having-a-great-time-because-you-come-out-with-a-good-story) \[студия\]), Arc Raiders защищает 1–3 безопасных кармана ([AllThings.How](https://allthings.how/arc-raiders-safe-pockets-increase-slots-and-keep-loot-on-death) \[обзор\]).
- **Почему работает:** \[вывод\] когда возрождение стоит ресурса, медотсек корабля становится ценным модулем, а медгель — грузом. Спасение по маяку создаёт кооперацию на фронтире без правил «играй вместе».
- **Для Cascade:** \[вывод\] наше правило «тело возвращается, снаряжение остаётся» уже даёт extraction. Добавить состояние «упал, но можно поднять», импринт в медотсеке, медгель как цену и маяк спасения как контракт.

### Лут и обыск

- **Как устроено:** в Star Citizen лут на трупе лежит 2 часа, предметы берут по одному ([3.15](https://api.star-citizen.wiki/comm-links/18400) \[CIG\]). Сетка Tarkov делает раскладку ритуалом ([PC Gamer](https://www.pcgamer.com/escape-from-tarkov-is-a-compelling-game-about-gear-and-how-we-store-it) \[обзор\]), сломанная рука замедляет обыск ([Gamepressure](https://www.gamepressure.com/escape-from-tarkov/health-and-injuries/z1cf2f) \[обзор\]). В Insurgency убийство подтверждается только осмотром тела ([Xbox Wire](https://news.xbox.com/en-us/2021/09/13/creating-immersion-and-intensity-in-insurgency-sandstorm/) \[студия\]).
- **Почему работает:** \[вывод\] время обыска и есть риск: пока игрок обыскивает, он слеп и шумит. Плохо, когда меню закрывает экран.
- **Для Cascade:** \[вывод\] обыск в мире от первого лица, модуль за модулем, каждое снятие стоит секунды и шума; большие модули несут в руках или на тележке (ПВ-010).

### Пространство: двери, абордаж, бункеры, невесомость

- **Как устроено:** Ready or Not и SWAT 4 строят бой вокруг двери: зеркальная камера, щель, клин, подрыв, каждый инструмент покупает информацию ценой шума или времени ([Ready or Not](<https://en.wikipedia.org/wiki/Ready_or_Not_(video_game)>), [SWAT 4](https://en.wikipedia.org/wiki/SWAT_4) \[вики\]). Contested Zones Star Citizen: много входов и выходов, ключ-карты в разных местах, двери по расписанию, награда в глубине ([Contested Zones](https://starcitizen.tools/Contested_Zones) \[вики\]); Siege of Orison V2 стал инстансом на 4 игроков ([4.10](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) \[вики\]). Starfield: в невесомости отдача толкает стрелка назад, абордаж идёт в корабли из модулей ([GamesRadar+](https://gamesradar.com/starfields-zero-gravity-gunfighting-is-scientifically-accurate), [PC Gamer](https://www.pcgamer.com/for-the-best-starfield-experience-dont-blow-up-enemy-ships-board-them) \[обзор\]). Lone Echo: в невесомости хватаешься и толкаешься руками ([Road to VR](https://roadtovr.com/hands-on-lone-echo-nails-zero-gravity-in-vr-with-oculus-touch/) \[обзор\]). Dead Space: корабль одним кадром, без загрузок ([EA Motive](https://www.ea.com/ea-studios/motive/news/inside-dead-space-3-aboard-the-ishimura) \[студия\]). DOOM запирает с врагами без укрытий и даёт ресурсы за натиск ([GDC 2018](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in) \[студия\]).
- **Почему работает:** \[вывод\] закрытое пространство делает информацию дефицитом, а значит каждое действие у двери — ставкой. Модульный корабль даёт абордажу цели: выключить свет, воздух, гравитацию по модулям.
- **Для Cascade:** \[вывод\] шлюз — это дверь Ready or Not; инструменты для неё делают на верстаке (зонд, тихое вскрытие, подрыв, клин). Переборки разного класса дают вскрытие без полной разрушаемости.

### Враг и ИИ

- **Как устроено:** F.E.A.R.: три состояния и планировщик; реплики объясняют уже выбранное действие ([GDC 2006, Orkin](https://gdcvault.com/play/1013394/Three-States-and-a-Plan) \[студия\]). DOOM: жетоны атак, демон берёт жетон перед ударом, их число зависит от сложности ([GDC 2018](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in) \[студия\]). Alien: Isolation: два «мозга» и шкала угрозы, зверь ищет, а не знает ([Game Developer](https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation) \[обзор\]). Arma 3: ИИ обходит простреливаемые зоны и ставит дым ([Bohemia wiki](https://community.bistudio.com/wiki/Arma_3:_Suppression) \[студия\]). Star Citizen ломается не в «умности», а в мелких состояниях и подвисаниях сервера: NPC копили паузу между выстрелами до 10 с, не слышали лазер над головой ([Monthly Report, июль 2026](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026) \[CIG\]).
- **Почему работает:** \[вывод\] враг кажется умным, когда игрок понимает его план: голос, видимая тревога, паника после смерти лидера.
- **Для Cascade:** \[вывод\] рейдеры на планировщике с координатором ролей и жетонами атак; тревогу и план слышно (свой жаргон клана, биосигналы); выращенные звери-сторожа охотятся на звук.

### Ощущение: отдача, попадание, звук, свет

- **Как устроено:** ощущение оружия — прежде всего реакция цели; на 30 к/с отставание до 3 кадров, поэтому почти попавший выстрел засчитывают по истории наведения ([слайды Mattson, GDC 2024](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Mattson_Derek_ASecondShot_Notes.pdf) \[студия\]). Star Citizen ввёл процедурную отдачу: «I think you need recoil in order to balance the game and make it fun for everybody» ([PC Gamer](https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard) \[CIG\]). HDR-звук DICE двигает «окно» громкости за самым громким звуком ([Frostbite, GDC 2009](https://ea.com/frostbite/news/how-hdr-audio-makes-battlefield-bad-company-go-boom) \[студия\]). Hunt: звук как разведка, бинауральный звук, вороны и стекло как растяжки ([Crytek](https://huntshowdown.com/news/binaural-audio-in-hunt-showdown) \[студия\]). Alien: Isolation держит правило 1979 года: «CRT, а не LCD» ([GameSpot](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/) \[обзор\]).
- **Почему работает:** \[вывод\] чувство создаёт цепочка «нажал → отдача → реакция цели → звук», а не число урона.
- **Для Cascade:** \[вывод\] каждый модуль оружия вносит свой вклад в отклик (ствол — отдачу, излучатель — тепло, затвор — звук). Металл и выращенная ткань отвечают на попадание по-разному. В вакууме звук падает до дыхания и звука через корпус.

### Интерфейс в бою

- **Как устроено:** Dead Space показывает здоровье полосой на спине костюма ([80.lv](https://80.lv/articles/the-technological-reason-behind-the-ribbed-suit-design-in-dead-space) \[обзор\]). Star Citizen даёт динамический прицел и отметки попаданий только с боевым шлемом; HUD показывает, откуда будет следующая перезарядка ([3.23](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0) \[вики\]). Перезарядка из рюкзака введена, чтобы «keep in the combat, in the action, without having to go through inventory menus» ([PC Gamer](https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard) \[CIG\]).
- **Для Cascade:** \[вывод\] по правилу BODY-3 (у интерфейса есть носитель в мире): здоровье и щит на костюме и в визоре боевого шлема, патроны на оружии, без шлема интерфейса меньше.

## Сравнение

| Элемент | Star Citizen | Tarkov | Halo | Ready or Not | Hunt | Cascade сейчас |
| --- | --- | --- | --- | --- | --- | --- |
| TTK | не опубликован, быстрый | 1–3 попадания без брони | высокий из-за щита | 1–3 попадания | средний, медленное оружие | грейбокс Б: мгновенные импульсы, урон как нагрузка рамы (ADR 0022) |
| Здоровье | травмы 3 степеней на 4 зонах | 7 зон, 440 HP | щит плюс здоровье | ранения | куски 25 и 50 HP | нет |
| Лечение | препараты, медпушка, кровати 3 уровней | много предметов, хирургия | автоматически | почти нет | аптечки внутри куска | нет |
| Броня | 20–40 %, порты под оружие | классы 1–6, пробитие | щит как фаза | кевлар, керамика, сталь | нет | броня есть в видении, не в коде |
| Цена смерти | рюкзак на теле, надетое возвращается | потеря всего | возрождение | сброс в режиме Ironman | охотник потерян навсегда | новое тело, снаряжение на месте гибели |
| Лут | по предмету, 2 часа на трупе | сетка, медленный обыск | подбор оружия | улики | жетоны, снаряжение с тел | содержимое контейнеров врага |
| Информация | визор, звук | звук | радар движения | зеркало, щель, фиброскоп | звук, Dark Sight | нет |

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Порт брони задаёт размер оружия и запас магазинов | Оружие и броня — модули со стандартными разъёмами | Star Citizen, Citadel | броня, верстак, ПВ-022 | предложено |
| Щит и броня как две фазы, лазер против щита, пуля против брони | Лазер и баллистика различаются механикой | Halo, Tarkov | модули брони и оружия | предложено |
| Раны по 4–6 зонам, три степени словами, травма по порогу | Каждое попадание — решение | Star Citizen 4.3.1 и 4.4, Tarkov | тело персонажа | предложено |
| Медицина в три уровня, медотсек как модуль корабля | Лечение под давлением, медотсек ценен | Star Citizen, Reforger, Hunt | корабль, станция | предложено |
| «Упал, но можно поднять» и маяк спасения как контракт | Кооперация на фронтире | Star Citizen, Reforger | бой, экономика | предложено |
| Импринт и медгель как цена возрождения | Смерть с ценой, медгель — груз | Star Citizen 4.3.1 | медотсек, ПВ-020 | предложено |
| Обыск в мире, модуль за модулем, со звуком | BODY: всё делает тело | Tarkov, Insurgency | лут | предложено |
| Перезарядка с брони быстрая, из рюкзака медленнее | Бой без меню | Star Citizen 3.23 | оружие | предложено |
| Дверь и шлюз как инструменты информации | Напряжение в тесноте | Ready or Not | станции, абордаж | предложено |
| Входов и выходов много, ключи разнесены, награда в глубине | Свобода маршрута | Contested Zones | бункер, улей рейдеров | предложено |
| ИИ на планировщике, жетоны атак, слышимый план | Враг понятен и честен | F.E.A.R., DOOM | рейдеры | предложено |
| Шов модуля и ткани, «один выстрел — два ответа» | Облик врага и мира | Кобб и Гигер, Vanduul | облик, звук | предложено |
| Инстанс на 4 игроков для первого среза | Тестируемость и бюджет сервера | Siege of Orison V2 | срез | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Лазер, который отличается от пули только числами | Убивает смысл двух семейств оружия | Star Citizen |
| Обратная нумерация степеней (T1 тяжёлая) | Путает игроков и авторов гайдов | Star Citizen |
| Десятки аптечек и патронов в таблицах | Порог входа и жизнь в таблицах; глубина у нас в верстаке | Tarkov |
| Полная медицина ACE3: остановка сердца, СЛР 40 % | Одиночка на фронтире будет просто лежать | Arma 3 ACE3 |
| Регенерация здоровья за укрытием | Обесценивает рану и медицину; восстанавливается только щит как модуль | Halo, CoD |
| «Убил — вылечился» | Ломает экономику лута и модули лечения | DOOM |
| Глобальная разрушаемость | Отдельный движок, плохо сочетается с вечными станциями MMO | Rainbow Six Siege |
| Инвентарь-сетка на весь экран | Ослепляет и противоречит телу от первого лица | Tarkov, Marathon |
| Невидимость и рентген у классов | Убивают звук и засаду как информацию | Marathon |
| Отдельная арена-симулятор рядом с миром | Отнимает силы у главного, в Star Citizen почти не развивается с 2016 | Star Marine |
| Бесконечные кровати-чекпоинты без медгеля в живом мире | Ломают цену смерти; годятся только для обучения | Siege of Orison V2 |
| Расплывчатая система «свой-чужой» | Огонь по своим на фронтире; нужна метка на броне | Star Citizen, слова Zurovec |
| Перманентная смерть персонажа | Наше правило: мастерство и тело возвращаются | Hunt, Death of a Spaceman |

## Идеи для видения

- &#91;вывод\] Щит и лазер питаются от одной батареи костюма: стрелять или держать щит — решение в бою.
- &#91;вывод\] Выращенная броня рейдеров зарастает; лазер прижигает и останавливает зарастание, пуля откалывает куски, которые можно подобрать как сырьё.
- &#91;вывод\] Одно пространство в двух состояниях: станция до налёта и после, проросшая органикой (как два слоя карты в Titanfall 2 «Effect and Cause»).
- &#91;вывод\] Абордажники выключают модули корабля по одному: свет, воздух, гравитация. Бой на корабле зависит от его устройства.
- &#91;вывод\] Голос врага объясняет его действия: жаргон клана, реплика после поступка, паника после смерти лидера.
- &#91;вывод\] Лечение и ремонт костюма — одни и те же движения рук, последствия видны в кадре.

## Открытые вопросы

- [ ] Нужен ли щит как модуль брони или защита только бронёй, как в Tarkov?
- [ ] Какой темп: тактический (около 1 с огня в полной защите) или средний (2–3 с)?
- [ ] Сколько времени тело погибшего закрыто для чужих рук, прежде чем его может обыскать любой?
- [ ] Сколько зон тела: 4 (голова, торс, руки, ноги) или 6 с левой и правой стороной?
- [ ] Как выглядит враг и его выращенное оружие (открытый вопрос документа «мир» от 11 декабря)?
- [ ] Где первый бой с другими игроками: в зоне вроде Contested Zones или позже?

## Источники

Главные страницы, на которые опирается этот документ. Все открыты и прочитаны 2026-12-16. Полный список, около 240 страниц, в трёх файлах заметок (раздел «Разборы»).

| Источник | Автор или студия | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Гайд по медицине 4.3.1 | CIG | 2025 | 2026-12-16 | [comm-link 20750](https://api.star-citizen.wiki/comm-links/20750) |
| Life, Death, and Life Again Beyond 4.3.1 | CIG | 2025 | 2026-12-16 | [comm-link 20755](https://api.star-citizen.wiki/comm-links/20755) |
| Alpha 3.15 Deadly Consequences, заметки | CIG | 2021 | 2026-12-16 | [comm-link 18400](https://api.star-citizen.wiki/comm-links/18400) |
| Alpha 3.23, обновление FPS | starcitizen.tools | 2024 | 2026-12-16 | [вики](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0) |
| Alpha 4.10.0 | starcitizen.tools | 2026-08 | 2026-12-16 | [вики](https://starcitizen.tools/Star_Citizen_Alpha_4.10.0) |
| Citadel Core, BUL-H4 | starcitizen.tools | — | 2026-12-16 | [Citadel](https://starcitizen.tools/Citadel_Core_Base), [BUL-H4](https://starcitizen.tools/BUL-H4_Armor) |
| Contested Zones | starcitizen.tools | — | 2026-12-16 | [вики](https://starcitizen.tools/Contested_Zones) |
| Monthly Report, июль 2026 | CIG | 2026-07 | 2026-12-16 | [вики](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026) |
| Star Citizen FPS: рюкзак, прицел, отдача | PC Gamer | 2024 | 2026-12-16 | [статья](https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard) |
| Alpha 4.4, травмы | PCGamesN | 2025 | 2026-12-16 | [статья](https://www.pcgamesn.com/star-citizen/alpha-4-4-update-player-injuries) |
| Изменения лута и возврата снаряжения | Simulation Daily | 2025 | 2026-12-16 | [статья](https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/) |
| Tarkov: лечение | win.gg | 2024 | 2026-12-16 | [гайд](https://win.gg/news/the-ultimate-tarkov-healing-guide-2024/) |
| Tarkov: система здоровья | вики EFT | — | 2026-12-16 | [вики](https://wiki.biligame.com/eft/Health_system) |
| Tarkov: травмы | Gamepressure | — | 2026-12-16 | [гайд](https://www.gamepressure.com/escape-from-tarkov/health-and-injuries/z1cf2f) |
| Tarkov: игра о снаряжении | PC Gamer | — | 2026-12-16 | [статья](https://www.pcgamer.com/escape-from-tarkov-is-a-compelling-game-about-gear-and-how-we-store-it) |
| Arma Reforger: медицина | guided.news | — | 2026-12-16 | [статья](https://guided.news/en/news/arma-reforger-health-update-medical-system-content/) |
| Arma 3: подавление | Bohemia | — | 2026-12-16 | [вики](https://community.bistudio.com/wiki/Arma_3:_Suppression) |
| Half-minute Halo | Engadget, Jaime Griesemer | 2011-07-14 | 2026-12-16 | [интервью](https://www.engadget.com/2011-07-14-half-minute-halo-an-interview-with-jaime-griesemer.html) |
| Halo: щит и здоровье | bungie.org | — | 2026-12-16 | [страница](https://badcyborg.bungie.org/Halo/CombatTips/ShieldAndHealth.html) |
| Ready or Not | Википедия | — | 2026-12-16 | [статья](<https://en.wikipedia.org/wiki/Ready_or_Not_(video_game)>) |
| SWAT 4 | Википедия | — | 2026-12-16 | [статья](https://en.wikipedia.org/wiki/SWAT_4) |
| Hunt: состояния | вики Hunt | — | 2026-12-16 | [вики](https://huntshowdown.fandom.com/wiki/Conditions) |
| Binaural audio in Hunt | Crytek | — | 2026-12-16 | [статья](https://huntshowdown.com/news/binaural-audio-in-hunt-showdown) |
| Marathon: потеря снаряжения | PC Gamer | 2025 | 2026-12-16 | [статья](https://pcgamer.com/games/fps/bungie-says-marathon-is-about-losing-all-your-gear-but-still-having-a-great-time-because-you-come-out-with-a-good-story) |
| Arc Raiders: безопасные карманы | AllThings.How | — | 2026-12-16 | [гайд](https://allthings.how/arc-raiders-safe-pockets-increase-slots-and-keep-loot-on-death) |
| Insurgency: Sandstorm | Xbox Wire | 2021-09-13 | 2026-12-16 | [статья](https://news.xbox.com/en-us/2021/09/13/creating-immersion-and-intensity-in-insurgency-sandstorm/) |
| TTK Apex | GameRevolution | 2019 | 2026-12-16 | [статья](https://www.gamerevolution.com/?p=492585) |
| TTK как помощь в прицеливании | Substack | — | 2026-12-16 | [эссе](https://urscrubb.substack.com/p/time-to-kill-is-the-new-aim-assist) |
| Making Healing Fun | Tuts+ | — | 2026-12-16 | [статья](https://code.tutsplus.com/making-healing-fun--cms-26273t) |
| Three States and a Plan | Jeff Orkin, GDC | 2006 | 2026-12-16 | [GDC Vault](https://gdcvault.com/play/1013394/Three-States-and-a-Plan) |
| Embracing Push Forward Combat in DOOM | Kurt Loudy, Jake Campbell, GDC | 2018 | 2026-12-16 | [GDC Vault](https://gdcvault.com/play/1024940/Embracing-Push-Forward-Combat-in) |
| Стрельба в TLOU Part II, заметки к слайдам | Derek Mattson, GDC | 2024 | 2026-12-16 | [PDF](https://media.gdcvault.com/gdc2024/Slides/GDC+slide+presentations/Mattson_Derek_ASecondShot_Notes.pdf) |
| The Perfect Organism: AI of Alien: Isolation | Game Developer | — | 2026-12-16 | [статья](https://www.gamedeveloper.com/design/the-perfect-organism-the-ai-of-alien-isolation) |
| HDR audio в Bad Company | EA Frostbite, GDC | 2009 | 2026-12-16 | [статья](https://ea.com/frostbite/news/how-hdr-audio-makes-battlefield-bad-company-go-boom) |
| Starfield: бой в невесомости | GamesRadar+ | 2023 | 2026-12-16 | [статья](https://gamesradar.com/starfields-zero-gravity-gunfighting-is-scientifically-accurate) |
| Starfield: абордаж | PC Gamer | 2023 | 2026-12-16 | [статья](https://www.pcgamer.com/for-the-best-starfield-experience-dont-blow-up-enemy-ships-board-them) |
| Lone Echo hands-on | Road to VR | — | 2026-12-16 | [статья](https://roadtovr.com/hands-on-lone-echo-nails-zero-gravity-in-vr-with-oculus-touch/) |
| Inside Dead Space: aboard the Ishimura | EA Motive | 2022 | 2026-12-16 | [статья](https://www.ea.com/ea-studios/motive/news/inside-dead-space-3-aboard-the-ishimura) |
| Рёбра костюма Dead Space | 80.lv | — | 2026-12-16 | [статья](https://80.lv/articles/the-technological-reason-behind-the-ribbed-suit-design-in-dead-space) |
| Lo-fi sci-fi of Alien: Isolation | GameSpot | 2014 | 2026-12-16 | [статья](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/) |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-16 | тред «FPS-бои для среза Cascade» | создано | Разбор пешего боя по Star Citizen и 15 другим играм, около 240 открытых источников в трёх файлах заметок |

## Дополнение 1, 16 декабря 2026: «картинка в картинке» и тактильность

Лёша попросил прототип с интерфейсами «картинка в картинке» (PiP) и тактильностью уровня Tarkov. Вывод: PiP хорош, когда за картинку платишь телом, а тактильность получается из незнания и ручных проверок, а не из цифр на экране. Полные заметки с 17 идеями лежат в cascade/fps-combat/research/04-pip-tactility.md.

### Картинка в картинке

- **Как устроено:** вторая камера рисует сцену в отдельную текстуру, и её натягивают на линзу прицела. Остальной экран остаётся с обычным углом обзора, поэтому видна периферия. [Valve, динамический прицел](https://developer.valvesoftware.com/wiki/Adding_a_Dynamic_Scope), [three.js, render targets](https://threejs.org/manual/en/rendertargets.html)
- **Цена:** это второй полный проход рендера. В Insurgency: Sandstorm официально предупреждают, что PiP может заметно снизить частоту кадров. Экономия: малая текстура, рендер только при прицеливании, иначе около 10 раз в секунду. [Sandstorm, настройки](https://support.saber.games/hc/en/insurgency-sandstorm/articles/understanding-video-settings-11), [Unreal, форум](https://forums.unrealengine.com/t/is-that-a-good-method-to-create-a-pip-scope-picture-in-picture-like-insurgency-eft-cod16-with-a-good-performance/255287)
- **Оптиванд (Ready or Not):** камера на штанге под дверью показывает комнату до входа. [The Nerd Stash](https://thenerdstash.com/how-to-use-optiwand-in-ready-or-not)
- **mobiGlas (Star Citizen):** наручный проектор, «устройство персонажа, никаких игровых условностей», его видят другие. [RSI, Design Notes: MobiGlas](https://robertsspaceindustries.com/comm-link/engineering/14466-Design-Notes-MobiGlas)
- **Alien: Isolation:** экраны снимали с ламповых телевизоров. Поднятый детектор движения размывает фон: точность данных в обмен на обзор. [Engadget](https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html), [GameSpot](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/)
- **Правило для Каскада:** шум, сканлайны и аберрация живут только на экранах с носителем (камера, зонд, треснувший визор). В собственных глазах персонажа их нет. [PC Gamer, шесть плохих эффектов](https://www.pcgamer.com/six-terrible-graphical-effects-that-need-to-stop)

### Тактильность оружия

- **Tarkov:** точного числа патронов нет, проверка магазина даёт оценку словами. Есть проверка патронника, три вида перезарядки, быстрая бросает магазин на пол. Отказы узнаются только осмотром и устраняются отдельным действием. [Gamepressure](https://www.gamepressure.com/escape-from-tarkov/using-weapons/z0cf2e), [вики, отказы](https://escapefromtarkov.fandom.com/wiki/Weapon_malfunctions), [Mag Drills](https://tarkovforge.com/skills/mag-drills)
- **Insurgency: Sandstorm:** патрон в патроннике остаётся после снятия магазина. [PCGamesN](https://pcgamesn.com/insurgency-sandstorm/insurgency-sandstorm-reloading)
- **Half-Life: Alyx:** счётчики встроены в само оружие, а пустой магазин с патроном в патроннике слышен по звуку. [Road to VR](https://roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/2/)
- **Star Citizen:** перезарядка из рюкзака длинной анимацией вместо меню, процедурная отдача даже у лазеров. [PC Gamer](https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard)
- **Звук слоями:** механизм, тело, низ и хвост по пространству. [Designing Sound, Чак Рассом](https://designingsound.org/2010/04/chuck-russom-special-gun-sound-design/)
- **Отклик:** вспышка, реакция цели, гильзы, которые остаются лежать, отдача и толчок камеры против выстрела. [Art of Screenshake, разбор](https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects)

### Что из этого взял прототип 2

PiP-прицел на рейлгане, зонд-камеру под дверь на экранчике в руке, камеры станции на мониторе медотсека, наручный экран на левом предплечье. Магазин без цифр у баллистики, патрон в патроннике, тактическую и быструю перезарядку с магазином на полу, клин и его устранение, гильзы, которые лежат и дрейфуют в невесомости. Пружинную инерцию оружия, задержку дыхания и визор, который запотевает и трескается.

## Дополнение 2: экраны, модули оружия, индикаторы и производительность

Лёша попросил третий прототип: поднятое запястье с компьютером, зум клавишей F в любой экран, модульное оружие с ПП, дробовиком и снайперской, прицелы с богатым оверлеем, индикаторы патронов на магазине и сзади оружия, движение затвора и выход газа, а также большую и оптимизированную карту. Ниже то, что даёт индустрия, и что из этого вошло в прототип 3.

### Экраны и наручный компьютер

- Star Citizen: mobiGlas поднимается жестом левой руки до уровня груди, другие видят руку и голограмму, а сам игрок видит интерфейс почти на весь экран; в ранней концепции экран занимает 95% кадра ([starcitizen.tools: mobiGlas](https://starcitizen.tools/Mobiglas), [RSI Design Notes](https://robertsspaceindustries.com/en/comm-link/engineering/14466-Design-Notes-MobiGlas), [starcitizen.tools: Comm-Link](https://starcitizen.tools/Comm-Link:MobiGlas)).
- Режим взаимодействия с 3.0: удержание F даёт курсор, правый клик поворачивает и приближает камеру к точке под курсором («focus»), отпускание F сразу выходит ([starcitizen.tools: Alpha 3.0.0](https://starcitizen.tools/Star_Citizen_Alpha_3.0.0)).
- С 3.23 подсказка всегда одна, для текущего фокуса в радиусе около 2 м; с 3.24.2 из терминалов и mobiGlas выходят по Esc ([starcitizen.tools: 3.23.0](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.23.0), [starcitizen.tools: 3.24.2](https://starcitizen.tools/Star_Citizen_Alpha_3.24.2)).
- Вывод: экран остаётся объектом в мире, а зум делает камера. По клику камера встаёт перпендикулярно экрану, он занимает 80–95% кадра, мышь работает как палец.

### Модули и оптика

- В Star Citizen четыре слота: ствол, магазин, оптика, подствольник; размер слота зависит от класса оружия ([starcitizen.tools: Weapon attachments](https://starcitizen.tools/Weapon_attachments)).
- Четыре типа оптики: коллиматор 1x, голографический 2–3x, телескопический 4–16x и цифровой «Monitor» 8x; Monitor стоит, например, на лазерной снайперке Arrowhead ([starcitizen.tools: Scope](https://starcitizen.tools/Scope), [Arrowhead](https://starcitizen.tools/Arrowhead_Sniper_Rifle)).
- В 3.23 оптика 1–3x удлиняет вход в прицел на 15%, 4x на 20%, а прицелы 8x и выше дают блик, видимый цели ([starcitizen.tools: 3.23.0](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.23.0)).
- Tarkov делит модули на функциональные и обязательные; каждый модуль меняет 2–3 характеристики, строго лучших нет ([Tarkov wiki: Weapon mods](https://escapefromtarkov.fandom.com/wiki/Weapon_mods)).
- Вывод: модуль всегда компромисс, а оптика по классам как в Star Citizen.

### Индикаторы патронов на оружии

- Исследование York University на 20 игроках: число на самом оружии дало на 35% меньше выстрелов в пустой магазин и на 26% более быструю перезарядку, 70% игроков выбрали его любимым ([Peacocke et al., GEM 2015](https://www.yorku.ca/mack/ieee_gem2015.html)).
- На оружии держат не больше 2–3 диегетических индикаторов, иначе они спорят друг с другом ([Indie Klem](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits)).
- Tarkov: проверка магазина и патронника занимает время и даёт ответ словами, неисправность видна на оружии ([Tarkov wiki: malfunctions](https://escapefromtarkov.fandom.com/wiki/Weapon_malfunctions)).
- Пробел: ни один прочитанный источник не подтвердил у Star Citizen экран боезапаса на тыльной стороне и анимацию стравливания газа у лазеров. Это наше решение, не заимствование.

### Прицел «картинка в картинке» и цена кадра

- PiP рендерит сцену второй раз. Игроки Squad теряют около 25 FPS, игроки Tarkov просят чёрную рамку вместо второй картинки ([Steam: Squad](https://steamcommunity.com/app/393380/discussions/6/6824700612953325902), [Tarkov Community](https://tarkov.community/posts/81/fps-gain-on-long-range-scopes-ability-to-turn-off-picture-in-picture)).
- Вывод: вторая камера работает только в режиме прицеливания и только для кратной оптики, разрешение подбирается по размеру окуляра.

### Производительность браузерного шутера

- Бюджет: на мобильных меньше 100 вызовов отрисовки и 100 тысяч вершин, на десктопе сотни ([utsubo: 100 tips](https://www.utsubo.com/blog/threejs-best-practices-100-tips)).
- three.js отсекает только по пирамиде видимости, перекрытия не учитывает, поэтому интерьеры делят на комнаты и рисуют только видимые ([three.js forum](https://discourse.threejs.org/t/performance-issues-occlusion-culling/63511), [Godot Rooms and Portals](https://docs.godotengine.org/en/3.5/tutorials/3d/portals/introduction_to_rooms_and_portals.html)).
- Статику сливают в один меш на материал, динамических источников света немного, плотность пикселей не выше 2 ([utsubo](https://www.utsubo.com/blog/threejs-best-practices-100-tips)).

### Облик: что делает интерьеры Star Citizen и Tarkov красивыми

- Каждое помещение со своим светом, плюс аварийное состояние света для боя ([ArtStation: Security Post Kareah](https://www.artstation.com/artwork/WBkw4E), [ArtStation: Stormbreaker](https://www.artstation.com/artwork/oJ3lmm)).
- Доминирующий холодный свет с тёплыми акцентами, мелкие практические лампы держат глубину, грязь в углах, потёртые края, декали на больших плоскостях ([80.lv: Light and Dark](https://80.lv/articles/sci-fi-environment-building-light-and-dark)).
- Тонмаппинг ACES или AgX и карта окружения убирают «пластиковый» вид three.js ([three.js forum: Tone Mapping](https://discourse.threejs.org/t/tone-mapping-overview/75204)).

### Что вошло в прототип 3

| Идея | Как сделано | Откуда |
| --- | --- | --- |
| Зум в экран | F по экрану: камера встаёт перед ним, экран почти на весь кадр, мышь как палец | Star Citizen, режим взаимодействия |
| Наручный компьютер | Запястье к себе, экран параллельно горизонту, Tab и F дают тачскрин | mobiGlas |
| Модули | Оптика, дуло, подствольник, магазин; каждый модуль меняет 2–3 характеристики | Tarkov, Star Citizen |
| Оптика | Коллиматор 1x, голо 2x, прицел 4x, цифровой 8x с оверлеем дистанции и патронов | Star Citizen, классы оптики |
| Индикаторы | Цифры на магазине и сзади оружия | GEM 2015 |
| Проверка | T показывает патрон в патроннике или заряд батареи | Tarkov |
| PiP | Вторая камера только в прицеливании | Squad, Tarkov |
| Карта | Оружейная, техотсек, мостки; слияние статики, 8 ламп на 24 точки, отсечение по комнатам | utsubo, Godot |

### Сверка скриншотов прототипа с референсами

Снимки лежат в папке среза, программная отрисовка без видеокарты, 26–34 кадра в секунду, около 340 вызовов отрисовки и 50 тысяч треугольников.

- Свет и пространство близки к цели: разный характер у грузового зала, оружейной и техотсека, практические лампы, пыль в лучах.
- Экраны верстака, техотсека и запястья читаются как терминалы Star Citizen: вкладки, полосы характеристик, крупный текст.
- Отстаёт оружие и руки: они собраны из простых форм и заметно грубее моделей Tarkov. Для уровня Tarkov нужны настоящие модели, это работа художника, а не кода.

Открытые вопросы: какой бюджет кадра ставим для обычного ноутбука, и нужен ли блик у цифрового 8x, как в Star Citizen.

## Пополнение 16.12 (не просмотрено Лёшей)

Практики исполнения вьюмодели, отклика и звука для боевого среза из критики трёх срезов 16.12 и референсы-картинки. Это предложения \[вывод\], а не решения; запись для журнала: 2026-12-16, тред «критика трёх срезов», добавлено.

### Практики

- Оружие и руки со своим FOV, отдельно от мира: CS2 `viewmodel_fov` 60 (максимум 68), Flax 60° (30–120), ближняя плоскость 0,1. [TotalCSGO, viewmodel\_fov](https://totalcsgo.com/commands/viewmodelfov), [Flax, Render FPS weapon](https://docs.flaxengine.com/manual/graphics/tutorials/render-fps-weapon.html)
- Чтобы ствол не входил в стену, меш «сплющивают» к камере (First Person Scale); пример: FOV камеры 135, оружия 105, Z 0,4. Отдельно нарисованное оружие не даёт тени — нужен невидимый мировой двойник. [Unreal, First Person Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering), [Unreal forum](https://forums.unrealengine.com/t/first-person-viewmodel-correction-z-clipping-and-separate-fov/147783)
- three.js: два прохода с `clearDepth()` между ними; `depthTest: false` + `renderOrder` проще, но оружие оказывается «поверх дыма и всего остального». [three.js forum, gun on another layer](https://discourse.threejs.org/t/rendering-a-gun-on-another-layer/80805)
- Камерная анимация только когда игрок не целится (перезарядка, удар прикладом, спринт); время ADS, перезарядки и смены оружия и есть его «вес». [Wolfire, GDC13, Duffin](https://wolfire-blog.appspot.com/2013/04/GDC13-Summary-Animation-Bootcamp-Part-5-6)
- Около 75% времени аниматора оружия уходит на перезарядки; полный набор: тактическая и пустая перезарядка, достать, убрать, ADS; Overwatch укладывает перезарядку в 45 кадров. [PC Gamer, Infinity Ward AMA](https://www.pcgamer.com/informative-infinity-ward-animator-talks-fps-design-animations/), [GDC Vault, Overwatch](https://www.gdcvault.com/play/1024319/)
- Пуля летит из дула, а не из центра экрана; прицела нет без коллиматора. [Xbox Wire, Insurgency: Sandstorm](https://news.xbox.com/en-us/2021/09/13/creating-immersion-and-intensity-in-insurgency-sandstorm/)
- Опыт на 3 играх: счётчик патронов на оружии лучше всех вариантов, здоровье лучше на HUD, диегетический компас хуже всех. [York University, EC 2018](https://www.yorku.ca/mack/ec2018.html)
- Задержка важнее частоты кадров: при 22–25, 52–58 и 82–91 мс «клик → фотон» попадание сильно падает (η²p 0,88–0,92), частота 60–360 Гц сама почти не влияет. [NVIDIA, Latency of 30 ms](https://research.nvidia.com/sites/default/files/pubs/2019-11_Latency-of-30/FPS_Tasks_sa2019_AuthorVersion.pdf)
- Мышь без ускорения ОС: `requestPointerLock({ unadjustedMovement: true })`, при отказе — обычный захват. [web.dev, Disable mouse acceleration](https://web.dev/articles/disable-mouse-acceleration)
- Выстрел слоями: механика, тело, удар (бас), хвост; без хвоста оружие слабее; оружие игрока громче оружия ИИ. [Designing Sound, Chuck Russom](https://designingsound.org/2010/04/chuck-russom-special-gun-sound-design/)
- Звук попадания прорезает микс и не похож на звук героя; микс по угрозе поднимает тех, кто стреляет в тебя. [PC Gamer, Overwatch sound](https://pcgamer.com/how-overwatch-uses-sound-to-pinpoint-threats-you-cant-see)
- Тряска экрана = травма², спад 0,5/с, шум Перлина, частота 20, максимум поворота 10°; не во время прицеливания. [Bevy, screen shake](https://bevy.org/examples/camera/2d-screen-shake/)

### Референсы

Картинки для внутреннего изучения; права у студий, указанных под каждой.

- Ready or Not, ADS с RMR: в прицеливании оружие — тёмный силуэт на \~25% нижней части кадра, марка — единственный насыщенный пиксель. © VOID Interactive, [IMFDb](<https://www.imfdb.org/wiki/Ready_Or_Not_(VG)>). Файл: viewmodel\_readyornot\_pistol\_rmr\_ads.jpg

[Картинка у источника: Пистолет с коллиматором в ADS, Ready or Not. © VOID Interactive](https://www.imfdb.org/images/thumb/d/d8/FluxRaider_RoN_ADS.jpg/600px-FluxRaider_RoN_ADS.jpg)
- Insurgency: Sandstorm, PiP G36K 1,5×: увеличено только стекло, стенка трубы не меньше 30% диаметра окуляра и тёмная. © New World Interactive / Focus Entertainment, [IMFDb](https://www.imfdb.org/wiki/Insurgency:_Sandstorm). Файл: viewmodel\_sandstorm\_g36\_pip\_scope.jpg

[Картинка у источника: PiP-прицел G36K, Insurgency: Sandstorm. © New World Interactive / Focus Entertainment](https://www.imfdb.org/images/thumb/2/24/Sandstorm_G36K_Scope_Reticle.jpg/600px-Sandstorm_G36K_Scope_Reticle.jpg)
- Insurgency: Sandstorm, вспышка дула: настоящий свет на 1–2 кадра, освещает руки, оружие и дым. © New World Interactive / Focus Entertainment, [Unreal Engine spotlight](https://www.unrealengine.com/spotlights/how-insurgency-sandstorm-raises-the-bar-for-realistic-first-person-shooters). Файл: weapon\_insurgency\_muzzleflash\_as\_keylight.jpg

[Картинка у источника: Вспышка дула как ключевой свет, Insurgency: Sandstorm. © New World Interactive / Focus Entertainment](https://cdn2.unrealengine.com/UnrealEngine%2FSpotlights%2FInsurgency+Sandstorm%2FInsurgency_Sandstorm_6-1920x1200-2c5604293e6935d1d3835385e44d42f8c53044b6.jpg)
- Ready or Not, перезарядка MPX: наклон 15–30° открывает приёмник камере, руки и оружие \~1/3 кадра на перезарядке. © VOID Interactive, [IMFDb](<https://www.imfdb.org/wiki/Ready_Or_Not_(VG)>). Файл: viewmodel\_readyornot\_mpx\_reload\_canted.jpg

[Картинка у источника: Перезарядка MPX с наклоном, Ready or Not. © VOID Interactive](https://www.imfdb.org/images/thumb/0/08/RoN_MPX_reload1.jpg/600px-RoN_MPX_reload1.jpg)
- Alien: Isolation, датчик движения: поднял прибор — мир уходит в расфокус, данные стоят внимания; образец для браслета. © Creative Assembly / SEGA, [GameSpot](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/). Файл: ui\_alien\_isolation\_motion\_tracker\_focus.jpg

[Картинка у источника: Датчик движения в руке, Alien: Isolation. © Creative Assembly / SEGA](https://www.gamespot.com/wp-content/uploads/original/1197/11970954/2423669-0009.jpg)
- Escape from Tarkov, склад: один мягкий источник сверху без заполняющего, цвет только у реквизита, остальное серо-коричневое. © Battlestate Games, [PC Gamer](https://pcgamer.com/escape-from-tarkov-guns). Файл: light\_tarkov\_warehouse\_skylight.jpg

[Картинка у источника: Склад со световым фонарём, Escape from Tarkov. © Battlestate Games](https://cdn.mos.cms.futurecdn.net/faec0c9b488c9bcedbbbc78296dafebd.png)
### Ссылки

Полный референсник облика: [ПВ-025. Референсник облика: груз, пеший бой, верстак](https://claude.ai/artifact/5oJmSqsMXwJRyw7Xx6n42x). Критика трёх срезов: [ПВ-024](https://claude.ai/artifact/S2V96ySMyooBnrA1CdyZvF).
