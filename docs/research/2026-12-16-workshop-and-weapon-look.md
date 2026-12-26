# ПВ-023. The look of the weapon workshop and of weapons (Облик оружейной мастерской и оружия)

Status: draft, 2026-12-16; copied into the repository 2026-12-20. Source: the Claude Doc https://claude.ai/artifact/S452332e5m5QhW8vY414n3; the Doc may grow, and a later addition is copied here too. The text below is the full Russian text, unchanged except that nothing was changed. Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

**Картинки, 2026-12-24.** Репозиторий открытый, поэтому чужих картинок в нём нет (Лёша: «Да, убирай картинки»). На месте каждой стоит ссылка на источник. Слова «копия» и имена файлов ниже относятся к копиям, которые теперь хранятся вне репозитория; чья картинка и откуда, записано в папке, на которую ссылается текст.

| Field | Value |
| --- | --- |
| ID | ПВ-023 |
| Created | 2026-12-16 |
| Domain | look |
| Also | play, interface |
| Tags | visual-style, feel, combat, repair-and-modules, body-and-hands |
| In one line | The look of the weapon workshop and weapons: a calm shop after Birren, safety colours only where there is danger, visible energy physics, the stamped passport |

---

## ПВ-023. Облик оружейной мастерской и оружия: арты и примеры (полный текст)

| Поле | Значение |
| --- | --- |
| ID | ПВ-023 |
| Статус | черновик |
| Создан | 2026-12-16 |
| Проверен | 2026-12-16 |
| Следующая проверка | перед решением по облику мастерской в игре, не позже 2027-03-16 |
| Ведёт | тред «Создание оружия на верстаке» |
| Домен | облик |
| Также | игра, интерфейс |
| Теги | визуальный-стиль, ощущение, бой, ремонт-и-модули, тело-и-руки |
| Связи | ПВ-022 (механика крафта на верстаке; этот документ про её облик); ПВ-008 (ощущение рук, материалов, света и звука; здесь то же для мастерской); ПВ-006 (сборка и оружие в тактильном срезе; первые образы); срез оружия v2 (куда приёмы уже внесены) |

## Вопрос

Как должны выглядеть оружейная мастерская Cascade и сделанное в ней оружие, чтобы они были красивыми, правдоподобными и «осязаемыми»? Вопрос встал, когда Лёша попросил к срезу крафта: «Также вдохновись крутыми артами и примерами» \[А, 2026-12-16\], а до этого «Вдохновись пожалуйста лучшими практиками и красивейшими образами» \[А, 2026-12-16\].

## Вывод в одну строку

Для мастерской Cascade, где игрок руками собирает оружие от пистолета до корабельного рейлгана, берём спокойный цеховой фон по Birren, цвета безопасности только на опасных и рабочих местах, видимую физику энергии на каждом классе оружия и паспорт с клеймом на изделии, а не голографический sci-fi с неоном везде, чтобы вещь и опасность читались сразу и мир казался настоящим, ценой меньшей «эффектности» на первый взгляд.

## Сводка

- **Сначала функция, потом стиль.** Cobb проектировал корабль «так, будто он абсолютно реален», и только потом гнул форму под кадр; у Respawn «ни шкалы, ни ручки без причины». Каждая деталь нашего оружия отвечает на вопрос «зачем».
- **Тихий фон, громкая опасность.** Палитра цехов Birren (станки серые, стены светло-зелёные, опасные части оранжевые) и цвета ISO 3864 только на функциональных местах. Если полосы и жёлтый везде, они перестают значить что-либо.
- **Энергия видна и у каждой физики своя.** Лазер — красная апертура и рёбра радиатора, гаусс — кольца катушек, которые загораются бегущим огнём, рейлган — светящаяся щель между рельсами. Свечение не больше примерно 5% поверхности, заряд растёт ступенями (как BFG в DOOM).
- **У изделия есть паспорт и клеймо.** Табличка в духе MIL-STD-130 (производитель, номер детали, серийный номер, квадрат Data Matrix) и клеймо пробы как у пробирных палат C.I.P. Это готовая связка «проба → пресс → знак на вещи».
- **Свет с причиной.** Каждая лампа существует в мире; ключевой к заполняющему примерно 3:1, тёплый контровой отделяет силуэт; натриевые лампы у ворот против холодного отсека.
- **Детали кластерами, с зонами отдыха.** Группа «греблов» примерно на трети длины панели, остальное гладко (Ишков, Brian Sum, ILM).
- **Разнесённый вид как витрина сборки.** Детали равномерно расходятся вдоль своих осей: язык сборочных чертежей со времён Таккола и Леонардо объясняет устройство без слов.

## Разборы

### Star Citizen: производители и пайплайн

- **Что смотрели:** Galactic Guide о Klaus & Werner, вики Behring и Kastak, статью о пайплайне кораблей, вики «Crafting», концепт фабрикатора Jack Marquez.
- **Как устроено:** у Klaus & Werner философия «простые конструкции с минимумом подвижных частей», а дорогая модель отличается только стайлингом ([RSI](https://robertsspaceindustries.com/comm-link/engineering/13347-Galactic-Guide-Klaus-Werner)) \[CIG\]. На прототипах Behring нарисован маскот цеха ([вики](https://starcitizen.tools/Behring_Applied_Technology)) \[вики\]. Kastak — дешёвое с дерзкими названиями ([вики](https://starcitizen.tools/Kastak_Arms)) \[вики\]. В пайплайне на 3D-концепте «функциональность в центре», модель сразу режут на независимые узлы ([RSI](https://robertsspaceindustries.com/en/comm-link/transmission/14244-How-Ideas-Take-Flight-The-Star-Citizen-Ship-Pipeline)) \[CIG\]. Фабрикатор Marquez — сплав швейной машинки 1920-х и заводского станка, износ «рассказывает о невезучем контрабандисте» ([ArtStation](https://jackmadesomething.artstation.com/projects/1NL8aL)) \[студия\].
- **Почему работает:** \[вывод\] бренд с характером и узлы, видимые как отдельные вещи, дают и лор, и ремонт.
- **Для Cascade:** \[вывод\] у каждой машины мастерской есть «бытовой предок» (часовой верстак, токарный станок, кузнечный пресс); прототип помечен рукой, серия чистая. Как выглядят крафт-машины CIG, по открытым страницам не видно \[не проверено\].

### Destiny 2: литейные

- **Что смотрели:** Destinypedia о Häkke и Omolon, Game Informer и GameSpot 2015, день концепт-команды (ArtStation 2022), PC Gamer о крафте Witch Queen.
- **Как устроено:** Häkke — тан с оранжевыми полосами и гексами, «не захватывающая форма, а захватывающая функция» ([Destinypedia](https://destinypedia.com/Hakke)) \[вики\]; Omolon — чёрный и аква, видимый жидкий боезапас ([Destinypedia](https://www.destinypedia.com/Omolon)) \[вики\]. Концепт начинают с «тезиса» вещи ([ArtStation](https://magazine.artstation.com/2022/10/a-day-on-the-destiny-2-concept-team/)) \[студия\]. Крафт идёт за сложным столом, рецепт показывает все возможные перки ([PC Gamer](https://www.pcgamer.com/au/destiny-2-director-on-building-your-own-guns-in-the-witch-queen-were-okay-with-you-being-able-to-craft-whatever-version-you-want)) \[обзор\].
- **Почему работает:** \[вывод\] бренд = цветовая пара + мотив + одна подписная деталь + философия в строку.
- **Для Cascade:** \[вывод\] три своих архетипа производителя (военный подрядчик, энерголаборатория, дешёвый массовый), ничего не копируя.

### Cyberpunk 2077, DOOM, Titanfall, Mass Effect: оружие

- **Что смотрели:** 80.lv о Ben Andrews и Csaba Szilagyi, «The Art of DOOM: Weapons», Xbox Wire о Titanfall, Creative Bloq о Brian Sum, интервью Derek Watts.
- **Как устроено:** в Cyberpunk бренды с логотипом и датой, «простота и практичность важнее реализма», полигоны идут в силуэт, мелочь в декали ([80.lv](https://80.lv/articles/the-production-process-behind-weapons-and-vehicles-in-cyberpunk-2077), [80.lv](https://80.lv/articles/creating-weapons-for-cyberpunk-2077/)) \[студия\]. DOOM: дробовик — «единая закрытая форма, редкие линии разреза», BFG раскручивается при зарядке, чтобы «показать игроку все компоненты» ([Bethesda](https://bethesda.net/zh-CN/news/the-art-of-doom-weapons)) \[студия\]. Titanfall: функциональные надписи «No Step», места захвата, порты; силуэт сообщает тип и урон ([Xbox Wire](https://news.xbox.com/en-us/2014/02/13/games-titanfall-weapons/)) \[студия\]. Brian Sum: один доминирующий цвет и 1–2 акцента, детали на трети длины, пустые зоны ([Creative Bloq](https://www.creativebloq.com/digital-art/how-design-sci-fi-weapons-111413361)) \[студия\]. Mass Effect: «у вещей была цель, без хлама» ([Dark Horse](https://www.darkhorse.com/Blog/818/interview-derek-watts-art-director-mass-effect)) \[студия\].
- **Почему работает:** \[вывод\] игрок читает класс по силуэту, а состояние по движению и свечению.
- **Для Cascade:** \[вывод\] пистолет — закрытая оболочка; тяжёлое — крупные блоки; функциональные трафареты вместо декора.

### Escape from Tarkov и Halo Infinite

- **Как устроено:** экран модификации Tarkov увеличивает оружие на весь экран, вокруг точки-слоты, снятая крышка обнажает поршень ([PC Gamer](https://pcgamer.com/escape-from-tarkov-guns)) \[обзор\]; убежище растёт из «обшарпанного бункера» в базу ([Shacknews](https://shacknews.com/article/141320/tarkov-hideout)) \[обзор\]. Halo Infinite назначает цвет, износ и материал по зонам ([Halo Waypoint](https://www.halowaypoint.com/news/inside-infinite-december-2020)) \[студия\].
- **Для Cascade:** \[вывод\] крупный план изделия со слотами у нас уже есть (картинка в картинке в срезе); мастерская может расти визуально вместе с игроком.

### Shipbreaker, Control, Alien: Isolation, Starfield, The Expanse: среда

- **Как устроено:** Shipbreaker — 4–5 теневых источников, грязный воздух, декали Danger на переборках, искры встроены в свет ([Unity](https://unity.com/case-study/shipbreaker)) \[студия\]. Control — бетон и тёплые акценты (оранжевый, латунь) там, где касается человек ([Architect’s Newspaper](https://www.archpaper.com/2021/08/brutalism-bolstered-control-success-why-is-the-movement-so-trendy)) \[обзор\]. Alien: Isolation — «лоу-фай не значит убого», большие кнопки и ЭЛТ ([Engadget](https://www.engadget.com/2014/10/07/alien-isolation-launch-interview/)) \[студия\]. Starfield — NASA-punk, «очень тактильная эстетика» ([PC Gamer](https://www.pcgamer.com/starfield-aims-for-a-nasa-punk-visual-style)) \[обзор\]. The Expanse — орудия как морские пушки и рейлганы, складываются в походное положение ([ArtStation](https://magazine.artstation.com/?p=6721)) \[студия\]; во втором сезоне добавили износ, потому что первый был «слишком плоским» ([Inverse](https://www.inverse.com/article/27137-the-expanse-ships-design-season-2)) \[студия\].
- **Для Cascade:** \[вывод\] правдоподобие даёт узнаваемая физическая техника; корабельное орудие — длинная коробчатая морская установка с транспортными скобами.

### Deus Ex, Atomic Heart, Death Stranding, Stormworks

- **Как устроено:** ренессансный мотив DXHR дозирован по фракциям и местам ([Game Developer](https://www.gamedeveloper.com/design/past-and-future-tension-the-visual-design-of-i-deus-ex-human-revolution-i-)) \[студия\]; почему палитра чёрно-золотая, открытые страницы не объясняют \[не проверено\]. Atomic Heart — бионика и эклектика ([Mundfish](https://ah.mundfish.com/art)) \[студия\]. Синкава: механизм сначала собирают из основных частей, он должен хорошо выглядеть «при взаимодействии» ([Game Informer](https://www.gameinformer.com/2020/07/17/the-artistic-process-behind-death-stranding)) \[студия\]. Stormworks — блочная оболочка и видимые «потроха» ([PC Gamer](https://pcgamer.com/save-lives-and-play-with-vehicles-in-stormworks-build-and-rescue)) \[обзор\].
- **Для Cascade:** \[вывод\] узнаваемый мотив дозируем по производителю; наш низкополигональный стиль подходит к «простая оболочка, видимая механика внутри».

### Концепт-художники и школы

- **Как устроено:** Ron Cobb — реализм сначала, своя система пиктограмм Semiotic Standard ([подборка цитат](https://alienexplorationses.blogspot.com/1979/05/ron-cobb-design-philosophy.html), [Iconfactory](https://blog.iconfactory.com/2013/10/semiotic-standard-the-icongraphy-of-alien)) \[студия\] \[обзор\]. Syd Mead — «Blade Runner никогда не нарушает собственную техническую предпосылку» ([Car Design News](https://www.cardesignnews.com/designers/qa-with-cdn-lifetime-achievement-award-winner-syd-mead/431141)) \[студия\]. ILM и McQuarrie — кит-бэш, процарапанные панели, чёрные и серые декали-прямоугольники ([ILM.com](https://www.ilm.com/how-to-build-an-x-wing-star-wars-model-50-ilm)) \[студия\]. Chris Foss — «технологическое возвышенное», трепет перед массой ([Design Observer](https://designobserver.com/feature/chris-foss-and-the-technological-sublime/29918)) \[обзор\]. Stålenhag — натриевый свет против сине-фиолетового неба ([Scientific American](https://www.scientificamerican.com/blog/symbiartic/childhood-of-tomorrow-the-art-of-simon-st-229-lenhag/)) \[студия\]. Ишков — первичные, вторичные, третичные формы, группы деталей и зоны отдыха, неудачная рукоять «ломает» дизайн ([80.lv](https://80.lv/articles/003qxl-working-on-visual-weapon-design)) \[студия\]. Senechal — «детали должны подразумевать внутреннюю структуру», рейлган GYRAIL с клапаном, который выпрыгивает после выстрела ([80.lv](https://80.lv/articles/hard-surface-design-imagining-interior-structure), [ArtStation](https://acms.artstation.com/projects/lVLmWa)) \[студия\]. Kyle Brown — цветовой блок для мгновенного опознания ([ArtStation](https://kylebrown.artstation.com/projects/rlxwQJ)) \[студия\].
- **Пробелы:** принципы Berkey, McQue, Thorp и полное интервью Булгарова открыть не удалось, в выводы не вошли \[не проверено\].
- **Для Cascade:** \[вывод\] деталь без логики хуже гладкой плоскости; контраст гладкого щита и детальной механики сам по себе инструмент.

### Реальный мир: цвета безопасности и палитра цеха

- **Как устроено:** ISO 3864-4 (RAL → hex): жёлтый #F9A900, красный #9B2423, синий #005387, зелёный #237F52, белый #ECECE7, чёрный #2B2B2C; жёлто-чёрные полосы — место опасности ([Wikipedia](https://en.wikipedia.org/wiki/ISO_3864)) \[вики\]. OSHA 1910.145 — цвета знаков DANGER и CAUTION ([OSHA](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.145)). Faber Birren: «цвет должен быть функциональным», станки Medium Gray, стены светло-зелёные, опасные части Alert Orange ([статья Beth Mathews](https://bethmathews.substack.com/p/why-so-many-control-rooms-were-seafoam)) \[обзор\].
- **Для Cascade:** \[вывод\] фон цеха спокойный; жёлтый, оранжевый и красный только там, где опасно или где действует человек.

### Реальный мир: пробирные палаты, клейма, паспорта

- **Как устроено:** C.I.P.: проба перегруженными выстрелами (+25%, для пистолетных +30%), 2–3 клейма на ствол, патронник и запирание, год кодируется ([Wikipedia](https://en.wikipedia.org/wiki/Commission_internationale_permanente_pour_l%27%C3%A9preuve_des_armes_%C3%A0_feu_portatives)) \[вики\]. Лондонская пробирная палата: глухое здание, чугунные жалюзи для сброса давления, с 1835 года облицовка чугунными плитами ([Survey of London](https://blogs.ucl.ac.uk/survey-of-london/2020/02/21/the-gunmakers-companys-proof-house-complex-46-50-commercial-road-whitechapel)) \[обзор\]. MIL-STD-130: на изделии код предприятия, номер детали, серийный номер, Data Matrix, заглавный гротеск ([MIL-STD-130](https://www.mpofcinci.com/blog/guide-to-mil-std-130-identification-labels/)) \[официально\].
- **Для Cascade:** \[вывод\] камера отстрела — глухой массивный объём с жалюзи и плитами на болтах; на изделии — табличка и клеймо пробы.

### Реальный мир: промдизайн и мастерские

- **Как устроено:** Dieter Rams — «less, but better», «ничто не произвольно» ([Vitsœ](https://www.vitsoe.com/gb/about/good-design)) \[студия\]. Teenage Engineering — у цвета постоянный смысл во всей линейке ([SFMOMA](https://www.sfmoma.org/read/stay-curious-stay-naive-an-interview-with-teenage-engineering-jesper-kouthoofd/)) \[обзор\]. Часовой верстак Bergeon — высота 95–105 см, подлокотники, бежевая столешница ([Europa Star](https://www.europastar.com/swisstime/1004095264-bergeon-etablis-ergonomiques.html)) \[обзор\]. Свет в металлообработке — 5000K, высокий CRI ([Hyperlite](https://hi-hyperlite.com/blogs/comprehensive-guides/cct-woodworking-metalworking-shop-lighting)) \[обзор\]. Чистые залы JPL — шлюз, коврики, светлые пустые стены ([JPL](https://jpl.nasa.gov/news/jpl-high-bays-give-a-whole-new-meaning-to-clean-your-room)). Рейлган ВМС в Дальгрене, 10 МДж ([ONR](https://www.onr.navy.mil/media-center/news-releases/us-navy-demonstrates-worlds-most-powerful-electromagnetic-railgun-10-mj)). Тир — пулеулавливатель, тамбур с двумя дверями ([Officer.com](https://www.officer.com/training-careers/shooting-ranges-equipment/article/21226716/indoor-range-design-considerations)) \[обзор\]. Прессы — двуручное управление и световые завесы ([OSHA](https://www.osha.gov/etools/machine-guarding/presses/two-hand-controls), [OSHA](https://www.osha.gov/etools/machine-guarding/presses/presence-sensing-devices)).
- **Для Cascade:** \[вывод\] малый верстак — высокий, светлая матовая столешница, лампа на кронштейне; штамп-пресс — оранжевый ползун, стойки световой завесы, две грибовидные кнопки.

### Ремесло реального времени

- **Как устроено:** [Patrick Sutton](https://80.lv/articles/weapon-art-tips-for-design-texturing-and-presentation) — иерархия бликов 70/20/10, плоскости к игроку ловят свет (80.lv) \[студия\]. [Andrew Stokaliuk](https://80.lv/articles/breakdown-how-to-make-a-weapon-look-realistic-and-eye-catching) — износ как хронология: сталь, краска, царапины, пыль, масло (80.lv) \[студия\]. [Jody Sargent](https://80.lv/articles/carpenter-s-workshop-making-a-detailed-game-ready-environment-in-ue4) — с каждого ракурса мини-сцена, предметы разного возраста, альбедо без почти белого и почти чёрного (80.lv) \[студия\]. Scott Warren — «если бы не смог так на съёмочной площадке, не сделаю так в игре» ([80.lv](https://80.lv/articles/scott-warren-building-light-for-games/)) \[студия\]. Steve Theodore — key:fill около 3:1 для игровых сред ([Game Developer](https://www.gamedeveloper.com/art/lighting-design-fundamentals-using-contrast-in-your-game)) \[студия\]. Разнесённый вид — равные сдвиги «из центра», ракурс сверху по диагонали ([Wikipedia](https://en.wikipedia.org/wiki/Exploded-view_drawing)) \[вики\].
- **Для Cascade:** \[вывод\] свет мотивирован, износ кладётся по логике рук и времени, разнесённый вид — штатный режим верстака.

## Сравнение

| Элемент | Destiny 2 | DOOM | Tarkov | Реальный цех | Срез Cascade v2 |
| --- | --- | --- | --- | --- | --- |
| Цвет бренда | пара цветов + мотив | — | реальные отделки | — | пока один стиль; архетипы предложены |
| Видимое состояние энергии | жидкий боезапас Omolon | раскрутка BFG | — | — | апертура лазера, бегущий огонь катушек гаусса, щель рейлгана |
| Экран сборки | стол крафта, все перки | — | крупный план, слоты вокруг | сборочный чертёж | картинка в картинке, слоты, разнесённый вид V |
| Опасные места | — | — | — | Birren + ISO 3864 | оранжевые подвижные части, полосы только у пресса, камеры и ворот |
| Паспорт вещи | — | — | — | табличка MIL-STD-130, клеймо C.I.P. | табличка с матрицей и клеймо пробы |

## Что берём

| Что | Зачем: какое правило или опыт игрока поддерживает | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Палитра цеха по Birren: серые станки #6B7175, светло-зелёные стены с тёмным нижним поясом, бетонный пол | изделие и опасность читаются на тихом фоне | Birren | мастерская, ангары | в срезе v2 |
| Цвета ISO 3864 только на функциональных местах; полосы 45° только у пресса, камеры отстрела и ворот | опасность узнаётся сразу и не обесценивается | ISO 3864, OSHA, Birren | все цеха | в срезе v2 |
| Оранжевые подвижные опасные части (траверса крана, ползун пресса), жёлтые полосатые крюки и точки строповки | игрок знает, что движется и куда не стоять | Birren, ISO 3864 | средний отсек, пресс | в срезе v2 |
| Свой цвет энергии у каждой физики, свечение около 5% площади: красная апертура и рёбра у лазера, катушки гаусса загораются сзади вперёд, щель рейлгана светится при заряде | класс и состояние оружия видны без интерфейса | DOOM, Brian Sum, Senechal | оружие | в срезе v2 |
| Паспортная табличка: производитель, номер детали, серийный номер, ревизия, масса, матрица 10×10 из серийного номера | вещь уникальна и имеет историю (паспорт из ПВ-022) | MIL-STD-130 | каждое изделие | в срезе v2 |
| Клеймо пробы «знак мастерской + давление + номер и год» на корпусе после стенда | проба оставляет след на вещи | C.I.P., пробирные палаты | стенд и пресс | в срезе v2 |
| Камера отстрела: красная рама, болты, жалюзи сброса, лампа статуса зелёный → красный, «ОПАСНО · ДАВЛЕНИЕ» | проба ощущается как опасное испытание | Лондонская пробирная палата | камера отстрела | в срезе v2 |
| Штамп-пресс со стойками световой завесы и двумя грибовидными кнопками | узнаваемый реальный язык безопасности | OSHA eTool | пресс | в срезе v2 |
| Свет: тёплая лампа верстака, холодный заполняющий, тёплый контровой, натриевые лампы у ворот, видимые лучи и пыль | объём и настроение, свет с причиной | Warren, Theodore, Sutton, Stålenhag, Shipbreaker | мастерская | в срезе v2 |
| Функциональные трафареты («ВЫСОКОЕ НАПРЯЖЕНИЕ», «ТОЧКА СТРОПОВКИ», «5 Т») и кластеры греблов с зонами отдыха | масштаб и правдоподобие дёшево | Titanfall, ILM, Ишков, Brian Sum | машины, корабельные орудия | в срезе v2 |
| Разнесённый вид по клавише V: детали расходятся вдоль осей своих гнёзд | сборка видна и понятна без слов | сборочные чертежи, Tarkov | верстак | в срезе v2 |
| Три архетипа производителя с цветовой парой, мотивом и подписной деталью | вещи разных брендов различимы и имеют характер | Destiny, Cyberpunk, Star Citizen | лор и магазин деталей | предложено |
| Процедурный износ по логике рук и времени: кромки светлее, масло у подвижных частей, пыль сверху | история вещи видна | Stokaliuk, Sargent, Halo | изделия и цех | предложено |
| Мастерская растёт: бункер с временными лампами → упорядоченный цех | прогресс виден в мире | Tarkov | убежище игрока | предложено |
| Корабельное орудие в походном положении с красными транспортными скобами «СНЯТЬ ПЕРЕД ВЫСТРЕЛОМ» | установка на корабль становится событием | The Expanse, ISO 3864 | средний верстак, стапель | предложено |
| Свой набор пиктограмм в скруглённых квадратах | мир цельный, знаки читаются без языка | Cobb | все станции | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Неон и голограммы как основной язык мастерской | правдоподобие даёт физическая техника; голограммы везде делают мир холодным и плоским | Alien: Isolation, Starfield, The Expanse |
| Полосы и жёлтый «для красоты» на всём подряд | знак опасности обесценивается | ISO 3864, Birren |
| Равномерная детализация по всей поверхности | нет зон отдыха, глаз не находит главного | Ишков, Brian Sum |
| Копирование конкретных чужих работ и брендов | только принципы; свои архетипы и знаки | правило исследования |
| Технология изготовления реального оружия | вне задачи и вне допустимого; берём только облик и маркировку | правило исследования |
| Мелкая геометрия вместо декалей | в низкополигональной сцене полигоны идут в силуэт, мелочь в текстуру | Cyberpunk 2077 |

## Идеи для видения

- &#91;вывод\] Облик станций можно делить так же, как в The Expanse: фракция = пара «основной + акцент». Центры чище и светлее (как чистые залы JPL), фронтир грязнее и теплее; это совпадает с идеей Лёши о кранах и ручной работе на фронтире.
- &#91;вывод\] Клеймо и паспорт можно сделать сквозным языком всех вещей Cascade, не только оружия: модули корабля, контейнеры груза (связь с ПВ-020).

## Открытые вопросы

- [ ] Нужны ли разные производители оружия с узнаваемым обликом, или в Cascade одна мастерская и одна школа?
- [ ] Насколько далеко идти в износе: только визуально или износ связан с журналом событий вещи, как у модулей «Стрижа» (ADR 0049)?
- [ ] Проверить облик в настоящем браузере с WebGL: свет и полупрозрачные лучи пока проверены только сценарием, глазами никто не смотрел.

## Источники

Здесь главные открытые страницы. Полный список из 79 страниц, все открыты 2026-12-16, лежит в заметках исследования: /mnt/project-files/cascade/weapon-craft/research/art-references.md, раздел 6.

| Источник | Автор или студия | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Galactic Guide: Klaus & Werner | Cloud Imperium Games | 2013-10-28 | 2026-12-16 | https://robertsspaceindustries.com/comm-link/engineering/13347-Galactic-Guide-Klaus-Werner |
| How Ideas Take Flight: Ship Pipeline | Cloud Imperium Games | 2014-10-24 | 2026-12-16 | https://robertsspaceindustries.com/en/comm-link/transmission/14244-How-Ideas-Take-Flight-The-Star-Citizen-Ship-Pipeline |
| Fabricator: Concept Design | Jack Marquez | \~2024-10 | 2026-12-16 | https://jackmadesomething.artstation.com/projects/1NL8aL |
| Häkke | Destinypedia | — | 2026-12-16 | https://destinypedia.com/Hakke |
| Omolon | Destinypedia | — | 2026-12-16 | https://www.destinypedia.com/Omolon |
| A Day on the Destiny 2 Concept Team | ArtStation Magazine | 2022-10-12 | 2026-12-16 | https://magazine.artstation.com/2022/10/a-day-on-the-destiny-2-concept-team/ |
| Inside Infinite, December 2020 | 343 Industries | 2020-12 | 2026-12-16 | https://www.halowaypoint.com/news/inside-infinite-december-2020 |
| Production process behind weapons and vehicles in Cyberpunk 2077 | 80.lv, Ben Andrews | 2021-07-22 | 2026-12-16 | https://80.lv/articles/the-production-process-behind-weapons-and-vehicles-in-cyberpunk-2077 |
| Creating weapons for Cyberpunk 2077 | 80.lv, Csaba Szilagyi | 2021-04-14 | 2026-12-16 | https://80.lv/articles/creating-weapons-for-cyberpunk-2077/ |
| The visual design of Deus Ex: Human Revolution | Game Developer | 2010-04-16 | 2026-12-16 | https://www.gamedeveloper.com/design/past-and-future-tension-the-visual-design-of-i-deus-ex-human-revolution-i- |
| Escape from Tarkov guns | PC Gamer | 2016-03-16 | 2026-12-16 | https://pcgamer.com/escape-from-tarkov-guns |
| Titanfall weapons | Xbox Wire | 2014-02-13 | 2026-12-16 | https://news.xbox.com/en-us/2014/02/13/games-titanfall-weapons/ |
| The Art of DOOM: Weapons | Bethesda | 2016-06-06 | 2026-12-16 | https://bethesda.net/zh-CN/news/the-art-of-doom-weapons |
| Interview: Derek Watts | Dark Horse | 2012-02-02 | 2026-12-16 | https://www.darkhorse.com/Blog/818/interview-derek-watts-art-director-mass-effect |
| How to design sci-fi weapons | Creative Bloq, Brian Sum | 2014-11-06 | 2026-12-16 | https://www.creativebloq.com/digital-art/how-design-sci-fi-weapons-111413361 |
| Shipbreaker case study | Unity | 2025-07-18 | 2026-12-16 | https://unity.com/case-study/shipbreaker |
| Brutalism bolstered Control’s success | The Architect’s Newspaper | 2021-08 | 2026-12-16 | https://www.archpaper.com/2021/08/brutalism-bolstered-control-success-why-is-the-movement-so-trendy |
| Alien: Isolation launch interview | Engadget | 2014-10-07 | 2026-12-16 | https://www.engadget.com/2014/10/07/alien-isolation-launch-interview/ |
| Starfield aims for a NASA-punk visual style | PC Gamer | 2022-02-18 | 2026-12-16 | https://www.pcgamer.com/starfield-aims-for-a-nasa-punk-visual-style |
| The Expanse concept art | ArtStation Magazine | 2016-02-02 | 2026-12-16 | https://magazine.artstation.com/?p=6721 |
| The Expanse ships design, season 2 | Inverse | 2017-02-01 | 2026-12-16 | https://www.inverse.com/article/27137-the-expanse-ships-design-season-2 |
| Atomic Heart art | Mundfish | — | 2026-12-16 | https://ah.mundfish.com/art |
| The artistic process behind Death Stranding | Game Informer | 2020-07-17 | 2026-12-16 | https://www.gameinformer.com/2020/07/17/the-artistic-process-behind-death-stranding |
| Ron Cobb design philosophy | подборка первоисточников 1979 | 1979 | 2026-12-16 | https://alienexplorationses.blogspot.com/1979/05/ron-cobb-design-philosophy.html |
| Semiotic Standard | Iconfactory | 2013-10-17 | 2026-12-16 | https://blog.iconfactory.com/2013/10/semiotic-standard-the-icongraphy-of-alien |
| Q&A with Syd Mead | Car Design News | 2016-07-26 | 2026-12-16 | https://www.cardesignnews.com/designers/qa-with-cdn-lifetime-achievement-award-winner-syd-mead/431141 |
| Chris Foss and the technological sublime | Design Observer | 2011-09-01 | 2026-12-16 | https://designobserver.com/feature/chris-foss-and-the-technological-sublime/29918 |
| Childhood of tomorrow: Simon Stålenhag | Scientific American | — | 2026-12-16 | https://www.scientificamerican.com/blog/symbiartic/childhood-of-tomorrow-the-art-of-simon-st-229-lenhag/ |
| Hard surface design: imagining interior structure | 80.lv, Alex Senechal | 2017-06-30 | 2026-12-16 | https://80.lv/articles/hard-surface-design-imagining-interior-structure |
| GYRAIL – Oceanic | Alex Senechal | \~2019-05 | 2026-12-16 | https://acms.artstation.com/projects/lVLmWa |
| Krypteian Bannerguard Weapons | Kyle Brown | — | 2026-12-16 | https://kylebrown.artstation.com/projects/rlxwQJ |
| OSHA 1910.145 | OSHA | — | 2026-12-16 | https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.145 |
| Good design | Vitsœ, Dieter Rams | — | 2026-12-16 | https://www.vitsoe.com/gb/about/good-design |
| Bergeon établis ergonomiques | Europa Star | — | 2026-12-16 | https://www.europastar.com/swisstime/1004095264-bergeon-etablis-ergonomiques.html |
| JPL high bays | NASA JPL | 2002-06-24 | 2026-12-16 | https://jpl.nasa.gov/news/jpl-high-bays-give-a-whole-new-meaning-to-clean-your-room |
| World’s most powerful electromagnetic railgun, 10 MJ | ONR | 2008-01-31 | 2026-12-16 | https://www.onr.navy.mil/media-center/news-releases/us-navy-demonstrates-worlds-most-powerful-electromagnetic-railgun-10-mj |
| Presses: two-hand controls | OSHA eTool | — | 2026-12-16 | https://www.osha.gov/etools/machine-guarding/presses/two-hand-controls |
| Presses: presence-sensing devices | OSHA eTool | — | 2026-12-16 | https://www.osha.gov/etools/machine-guarding/presses/presence-sensing-devices |
| Scott Warren: building light for games | 80.lv | 2016-11-17 | 2026-12-16 | https://80.lv/articles/scott-warren-building-light-for-games/ |
| Lighting design fundamentals: contrast | Game Developer, Steve Theodore | 2013 | 2026-12-16 | https://www.gamedeveloper.com/art/lighting-design-fundamentals-using-contrast-in-your-game |
| Exploded-view drawing | Wikipedia | — | 2026-12-16 | https://en.wikipedia.org/wiki/Exploded-view\_drawing |

## Журнал пополнений

Новое сверху.

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-16 | тред «Создание оружия на верстаке» | создано | Разбор 80 открытых страниц об облике оружия и мастерских; 11 приёмов внесены в срез v2, 5 предложены. |

## Пополнение 16.12 (не просмотрено Лёшей)

Практики цельности облика, цвета и света для мастерской и оружия из критики трёх срезов 16.12 и референсы-картинки. Это предложения \[вывод\], а не решения; запись для журнала: 2026-12-16, тред «критика трёх срезов», добавлено.

### Практики

- Рабочее пространство линейное, вывод в sRGB: цветные карты помечаются sRGB, данные (нормали, шероховатость) без цветового пространства; ошибка на входе и выходе не компенсируется яркостью ламп. [three.js, Color Management](https://threejs.org/manual/en/color-management)
- С постобработкой перевод в sRGB делает только OutputPass, ровно один раз; двойной осветляет кадр, пропущенный затемняет. [three.js, Color Management](https://threejs.org/manual/en/color-management)
- В боевом срезе (`fps3/main.js`) нет `legacyMode = false`, в грузовом и верстаке есть: одинаковый hex даёт разный тон в разных срезах — проверить. (Факт из кода срезов, заметки критики 16.12.)
- Экраны и индикаторы светятся HDR-эмиссией выше порога bloom (порог > 1, цель HalfFloat, тонмаппинг после bloom), а не выборочным bloom на слоях, который виден сквозь стены. [three.js forum, selective bloom](https://discourse.threejs.org/t/how-to-get-selective-bloom-to-work-without-layers/57728)
- Текстуры: PNG/JPEG в видеопамяти несжатые, 4096² с мипами ≈ 90 МБ; KTX2 — ETC1S для цвета, UASTC для нормалей. [Don McCurdy, texture formats](https://www.donmccurdy.com/2024/02/11/web-texture-formats/)
- Читаемость прежде красоты: цвет → силуэт → деталь; важное насыщено, остальное в серое; зерно только в тенях, виньетка только в верхних углах (Valve). [Game Developer, Valve](https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay)
- Внутренняя логика мира важнее фотореализма; каждое изображение проверяют в ч/б; «целая история в одной текстуре» (Antonov, Half-Life 2). [Game Developer, Antonov](https://www.gamedeveloper.com/game-platforms/gdc-lyon-antonov-talks-visual-design-i-half-life-2-i-)
- Самое контрастное — то, что важно для игры, фон узким диапазоном; тест обесцвеченного скриншота. [Game Developer, visual confusion](https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game)
- Prey: 4 совместимых набора стен (Executive, Lab, Industrial, Exterior), цвет через переопределения материала после серого бокса, «героические комнаты» сначала в сером. [80.lv, Art Production of Prey](https://80.lv/articles/art-production-of-prey/)
- Экран в мире с пылью, отпечатками и бликами; у каждой локации и производителя свой style guide. [ArtStation, UI в Star Citizen](https://magazine.artstation.com/2020/10/the-importance-of-ui-in-star-citizen)
- Фазы арта: база → детализация → полировка; каждый уровень «достаточно хорош» прежде, чем полировать любой (Frozenbyte). [Frozenbyte wiki](https://wiki.frozenbyte.com/index.php/Level_Art:_The_Level_Art_Phases)

### Референсы

Картинки для внутреннего изучения; права у студий, указанных под каждой.

- Starfield, сварочная: один горячий источник (искры), красная дымка и холодные синие предметы для контраста — для станочного поста среднего верстака. © Bethesda Game Studios, [TechRadar](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes). Файл: bench\_starfield\_welding\_room\_concept.jpg

[Картинка у источника: Сварочная, Starfield. © Bethesda Game Studios](https://cdn.mos.cms.futurecdn.net/9rzwNG9usKXeAC4hic6QQN-960-80.jpg)
- Alien: Isolation, скафандры в полосе света: жёсткий узорный свет на главном предмете, \~80% кадра в тени — для витрины готовой вещи. © Creative Assembly / SEGA, [PC Gamer](https://www.pcgamer.com/why-i-love-the-low-fi-tech-of-alien-isolation). Файл: light\_alien\_isolation\_suits\_blue\_slit.jpg

[Картинка у источника: Скафандры в полосе синего света, Alien: Isolation. © Creative Assembly / SEGA](https://cdn.mos.cms.futurecdn.net/ZTa93QMzRePViMt9JdtRVm.jpg)
- Коридор в духе Dead Space: один трим-лист на набор, металл на двух UV, маски износа, синеватые тени в грейде. Автор окружения на 80.lv; IP Electronic Arts, [80.lv](https://80.lv/articles/making-the-dead-space-inspired-ue-powered-sci-fi-corridor). Файл: light\_80lv\_deadspace\_corridor\_trimsheet.jpg

[Картинка у источника: Коридор в духе Dead Space на трим-листе, 80.lv. Автор окружения на 80.lv; IP Electronic Arts](https://cdn.80.lv/api/upload/meta/18048/images/61bb0d000b107/contain_1200x630.jpg)
- Gunsmith Simulator, инструменты на синьке: палитра синька, сталь и красная правка; красное отмечает следующее действие. © GameHunters / PlayWay S.A., [Steam](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/). Файл: bench\_gunsmith\_tools\_blueprint\_palette.jpg

[Картинка у источника: Инструменты на синьке, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1101120/extras/85278d7e2c11dd1edb4a2a758fbb0572.avif?t=1793297861)
- Shipbreaker, постобработка HDRP: порог bloom 0,8, грязь на линзе 0,91, не больше 4–5 тенящих ламп на ангар. © Blackbird Interactive / Unity Technologies, [Unity](https://unity.com/resources/shipbreaker). Файл: light\_shipbreaker\_hdrp\_post\_settings.jpg

[Картинка у источника: Настройки постобработки HDRP, Hardspace: Shipbreaker. © Blackbird Interactive / Unity Technologies](https://unity.com/resources/shipbreaker)
- Gunsmith Simulator, детали на коврике: масленка и ветошь по краю, рабочая зона в центре свободна (\~60% кадра). © GameHunters / PlayWay S.A., [Game\*Spark](https://www.gamespark.jp/article/2023/07/23/132319.html). Файл: bench\_gunsmith\_parts\_laid\_on\_mat.jpg

[Картинка у источника: Детали разложены по коврику, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://www.gamespark.jp/imgs/zoom/701107.jpg)
### Ссылки

Полный референсник облика: [ПВ-025. Референсник облика: груз, пеший бой, верстак](https://claude.ai/artifact/5oJmSqsMXwJRyw7Xx6n42x). Критика трёх срезов: [ПВ-024](https://claude.ai/artifact/S2V96ySMyooBnrA1CdyZvF).
