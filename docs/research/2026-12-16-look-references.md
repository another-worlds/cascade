# ПВ-025. Look references for cargo, combat on foot and the workbench (Референсник облика)

Status: draft, 2026-12-16; copied into the repository 2026-12-20. Not reviewed by Alex (Лёша не смотрел). Source: the Claude Doc https://claude.ai/artifact/5oJmSqsMXwJRyw7Xx6n42x; the Doc may grow, and a later addition is copied here too. The text below is the full Russian text, unchanged except for the pictures: links to their sources, and the credits in [images/pv-025](images/pv-025/README.md). Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

**Картинки, 2026-12-24.** Репозиторий открытый, поэтому чужих картинок в нём нет (Лёша: «Да, убирай картинки»). На месте каждой стоит ссылка на источник. Слова «копия» и имена файлов ниже относятся к копиям, которые теперь хранятся вне репозитория; чья картинка и откуда, записано в папке, на которую ссылается текст.

| Field | Value |
| --- | --- |
| ID | ПВ-025 |
| Created | 2026-12-16 |
| Domain | look |
| Also | interface |
| Tags | visual-style, feel, combat, ships, stations-and-cities, repair-and-modules |
| In one line | 37 pictures from games and concept art: ten key frames for the cockpit, hold, dock, light, interface, weapon in hand and workbench |

---

## ПВ-025. Референсник облика: груз, пеший бой, верстак (полный текст)

Dec 16, 2026 · @Alex

**Весь документ новый: не просмотрено Лёшей, 16.12.** Картинки защищены авторским правом и лежат здесь только для внутреннего изучения композиции, света, материала и языка интерфейса. Не публиковать, не обводить, не класть в сборки. У каждой указан владелец и страница-источник.

| Поле | Значение |
| --- | --- |
| ID | ПВ-025 |
| Статус | черновик, не просмотрено Лёшей, 16.12 |
| Создан | 2026-12-16 |
| Проверен | 2026-12-16 |
| Следующая проверка | перед решением по облику любого из трёх срезов, не позже 2027-03-16 |
| Ведёт | тред «критика трёх срезов, 16.12» |
| Домен | облик |
| Также | интерфейс |
| Теги | визуальный-стиль, ощущение, груз-и-логистика, бой, ремонт-и-модули |
| Связи | ПВ-020 (груз: облик трюма и дока), ПВ-021 (пеший бой: вьюмодель, экраны), ПВ-022 и ПВ-023 (верстак и облик мастерской), ПВ-024 (критика срезов) |

## Вопрос (не просмотрено Лёшей, 16.12)

Как должны выглядеть и ощущаться трюм, кабина и док, вьюмодель и оружие, верстак и диегетический интерфейс, чтобы срезы Cascade дотягивали до уровня Star Citizen, Tarkov, Shipbreaker, Dead Space, Alien: Isolation, Prey.

## Вывод в одну строку (не просмотрено Лёшей, 16.12)

Для трёх браузерных срезов берём тёмную нейтральную базу, один-два источника ключевого света, насыщенный цвет только у того, что работает или опасно, правила видимыми на полу и на вещах, а не ровный свет, неон и экраны везде, ценой меньшей «нарядности» кадра. \[вывод\]

## Главные 10 (не просмотрено Лёшей, 16.12)

С этих десяти начинать любую правку облика: у каждого есть число или правило, которое можно проверить в срезе. Срезы: грузовой (корабль, трюм, док, луч), пеший бой (оружие, ADS, браслет, терминалы), верстак (сборка оружия, проба). Ниже, в разделах по слоям, эти десять не повторяются.

### 1. Сетка пола трюма и замки, Star Citizen

Тёмные плиты пола с янтарными огнями замков, жёлтые рельсы, чёрные ящики, светлая дверь в глубине. Урок: сетка пола и есть правила груза, сделанные видимыми; плита 0,5 × 1,0 м, тот же рисунок повторён на крышках контейнеров, 1 SCU = куб 1,25 м; замок горит золотым, когда закрыт, красным при ошибке. Срез: грузовой. Источник: [CIG, Cargo design notes](https://robertsspaceindustries.com/en/comm-link/engineering/14677-Car), © Cloud Imperium Games.

Файл: hold\_sc\_cargo\_floor\_grid\_lockplates.jpg

[Картинка у источника: Сетка пола трюма и замки, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/bhzktb98l5ie4r/store_large/Cargo_Design_Floor_Grid_Image.jpg)

### 2. Луч-захват и тросы, Hardspace: Shipbreaker

Синий луч и тросы тянут снятые детали на фоне тёплых натриево-жёлтых стен и полос опасности. Урок: холодный голубой луч против тёплого натриевого света отделяется одним оттенком (примерно 200° против 45° по кругу), видимые тросы показывают силы раньше физики. Самый близкий образец для нашего луча. Срез: грузовой. Источник: [Unity, Shipbreaker](https://unity.com/resources/shipbreaker), © Blackbird Interactive / Focus Entertainment.

Файл: hold\_shipbreaker\_tether\_grapple\_beam.jpg

[Картинка у источника: Луч-захват и тросы, Hardspace: Shipbreaker. © Blackbird Interactive / Focus Entertainment](https://unity.com/resources/shipbreaker)

### 3. Мостик Hercules, Star Citizen

Широкий мостик в белом композите и тёмно-сером, одна сплошная светодиодная полоса по дуге фонаря, четыре кресла на рельсах, маленькие голубые MFD у каждого места. Урок: одна яркая линия света по форме фонаря заменяет много геометрии и задаёт силуэт кабины; MFD — маленькие острова, а не главный источник света. Срез: грузовой. Источник: [CIG, Hercules](https://robertsspaceindustries.com/en/comm-link/transmission/16550-Introducing-The-Hercules-Crusaders-Premier-Tactical-Starlifter), © Cloud Imperium Games.

Файл: cockpit\_sc\_hercules\_bridge\_concept.jpg

[Картинка у источника: Мостик Hercules, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/pw2rcsipzal1ur/source/CRUS_Starlifter_Cockpit_SM01-Squashed.jpg)

### 4. Причал, руки и визор, Hardspace: Shipbreaker

Жёлтые перчатки на переднем плане, красный корабль в причале, огромная надпись «BERTH 02», тонкий жёлтый текст визора. Урок: номер причала высотой около 1/5 кадра ведёт к стыковке без маркера интерфейса; руки в кадре задают масштаб от первого лица. Срез: грузовой (док). Источник: [Unity, Shipbreaker](https://unity.com/resources/shipbreaker), © Blackbird Interactive / Focus Entertainment.

Файл: dock\_shipbreaker\_berth\_hands\_visor.jpg

[Картинка у источника: Причал, руки и визор, Hardspace: Shipbreaker. © Blackbird Interactive / Focus Entertainment](https://unity.com/resources/shipbreaker)

### 5. Экран на контейнере, Star Citizen

Маленький синий экран на контейнере («14/20», «OK», «102») над настоящей клавиатурой. Урок: экран в мире держит не больше 3 значений крупными цифрами и рядом физический ввод. Образец для бирок контейнеров и терминалов трюма. Срез: грузовой. Источник: [CIG, Cargo design notes, концепт Zane Bien](https://robertsspaceindustries.com/en/comm-link/engineering/14677-Car), © Cloud Imperium Games.

Файл: ui\_sc\_cargo\_container\_status\_screen.jpg

[Картинка у источника: Экран на контейнере, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/08ylxdjhmw5l4r/store_small/Container_by_zane_bien.jpg)

### 6. Датчик движения в руке, Alien: Isolation

Датчик поднят к лицу: зелёная развёртка ЭЛТ, оранжевые светодиоды, фон размыт, чужой виден в конце коридора. Урок: поднял прибор — мир уходит в расфокус, данные стоят внимания; команда писала через VHS, «ЭЛТ, а не ЖК», только техника, возможная в 1979. Тот же перевод фокуса для браслета. Срез: пеший бой. Источник: [GameSpot, The lo-fi sci-fi of Alien: Isolation](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/), © Creative Assembly / SEGA.

Файл: ui\_alien\_isolation\_motion\_tracker\_focus.jpg

[Картинка у источника: Датчик движения в руке, Alien: Isolation. © Creative Assembly / SEGA](https://www.gamespot.com/wp-content/uploads/original/1197/11970954/2423669-0009.jpg)

### 7. Пистолет с коллиматором в ADS, Ready or Not

Прицеливание через RMR в библиотеке с деревянными панелями: тёмный затвор — крупный силуэт, красная точка крошечная, свет тёплый и низкий. Урок: в ADS оружие — тёмный силуэт на \~25% нижней части кадра, прицельная марка — единственный насыщенный пиксель, затвор не подсвечивать. Срез: пеший бой. Источник: [IMFDb, Ready or Not](<https://www.imfdb.org/wiki/Ready_Or_Not_(VG)>), © VOID Interactive.

Файл: viewmodel\_readyornot\_pistol\_rmr\_ads.jpg

[Картинка у источника: Пистолет с коллиматором в ADS, Ready or Not. © VOID Interactive](https://www.imfdb.org/images/thumb/d/d8/FluxRaider_RoN_ADS.jpg/600px-FluxRaider_RoN_ADS.jpg)

### 8. Экран модификации оружия, Escape from Tarkov

M4A1 крупно в центре, квадратные слоты вокруг, каждый соединён линией-выноской с местом на оружии, фон размыт. Урок: дерево модулей пространственное, а не списком; у АК-74 9 точек модификации, с цевьём-рейлом 18; пылезащитная крышка открывает поршень, поэтому замена детали меняет то, что видно в движении. Срез: верстак. Источник: [IMFDb, Escape from Tarkov](https://www.imfdb.org/wiki/Escape_from_Tarkov), © Battlestate Games.

Файл: bench\_tarkov\_weapon\_modding\_m4.jpg

[Картинка у источника: Экран модификации оружия, Escape from Tarkov. © Battlestate Games](https://www.imfdb.org/images/thumb/0/09/EFT_modding_screen_2.jpg/601px-EFT_modding_screen_2.jpg)

### 9. Коврик-чертёж разборки, Gunsmith Simulator

M1911 на синем коврике-чертеже, у каждой группы деталей обведённое гнездо («Slide & Barrel», «Receiver», «Magazine»), зелёная подсветка «удерживай, чтобы снять», чек-лист на 24 детали. Урок: у каждой детали видно своё место, прогресс (n из 24) читается с самого коврика; детали сгруппированы в 3–4 подписанные зоны. Срез: верстак. Источник: [Game\*Spark, Gunsmith Simulator](https://www.gamespark.jp/article/2023/07/23/132319.html), © GameHunters / PlayWay S.A.

Файл: bench\_gunsmith\_disassembly\_blueprint\_mat.jpg

[Картинка у источника: Коврик-чертёж разборки, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://www.gamespark.jp/imgs/zoom/701104.jpg)

### 10. Настройки постобработки HDRP, Hardspace: Shipbreaker

Окно редактора Unity: порог bloom 0,8, грязь на линзе 0,91, анаморфный блик, колёса lift/gamma/gain. Урок: не больше 4–5 тенящих ламп на ангар; объёмный «грязный воздух» превращает налобный фонарь в прожектор; экраны анимируются текстурой, а не настоящим UI; порог bloom \~0,8 оставляет свечение только эмиссии. Срез: все три. Источник: [Unity, Shipbreaker](https://unity.com/resources/shipbreaker), © Blackbird Interactive / Unity Technologies.

Файл: light\_shipbreaker\_hdrp\_post\_settings.jpg

[Картинка у источника: Настройки постобработки HDRP, Hardspace: Shipbreaker. © Blackbird Interactive / Unity Technologies](https://unity.com/resources/shipbreaker)

## Груз и трюм (не просмотрено Лёшей, 16.12)

Трюм читается, когда правила груза видны на полу и на ящиках, а масштаб задают повторяющиеся плиты, люди и машины. Ещё два референса слоя стоят в «Главных 10»: сетка пола SC (№ 1) и луч Shipbreaker (№ 2).

### Грузовой отсек Hercules, Star Citizen

Длинный светлый отсек с открытой задней рампой на дневной свет, серые модульные плиты пола, ящики вдоль стен, красные акцентные лампы, люди и машина для масштаба, надпись «WARNING» на полу. Урок: открытая рампа работает как огромный софтбокс и подсвечивает весь трюм сзади; C2 вмещает 624 SCU, рампы с обоих концов; в пустом трюме масштаб читается только по повторению плит. Срез: грузовой. Источник: [CIG, Hercules](https://robertsspaceindustries.com/en/comm-link/transmission/16550-Introducing-The-Hercules-Crusaders-Premier-Tactical-Starlifter), © Cloud Imperium Games.

Файл: hold\_sc\_hercules\_cargo\_bay\_concept.jpg

[Картинка у источника: Грузовой отсек Hercules, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/djjrypvrwblxir/source/CRUS_Starlifter_Promo_Cargo_SM01-Squashed.jpg)

### Разрез жилого модуля Caterpillar, Star Citizen

Подписанный разрез: мостик на 4, узел связи, койки и камбуз, душ, вспомогательное управление двигателями, спасательные двигатели и главный коридор к грузовым модулям. Урок: ходибельный корабль сначала рисуют разрезом, у каждой комнаты подпись и функция, главный коридор — хребет от жилья к грузу. Картинка мелкая (500×212). Срез: грузовой. Источник: [CIG, Drake Caterpillar](https://robertsspaceindustries.com/en/comm-link/transmission/14331-Raid-Commander-The-Drake-Caterpillar), © Cloud Imperium Games (дизайн корабля — Jim Martin).

Файл: hold\_sc\_caterpillar\_crewpod\_cutaway.jpg

[Картинка у источника: Разрез жилого модуля Caterpillar, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/qkpzporfo2bgfr/post/Open-Flightdeck0homework1.jpg)

### Коридор с мягкой обивкой, Starfield (концепт)

Стены в стёганой обивке с жёлтыми вставками, красная аптечка, круглый люк, ступени, подсвеченные сквозь решётку. Урок: мягкий материал сразу говорит «герметичное жилое», голый металл — «трюм»; смена материала отмечает границу жилой и грузовой зон, подсветка ступеней снизу даёт бесплатную направляющую. Срез: грузовой. Источник: [TechRadar, концепт-арт Starfield](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes), © Bethesda Game Studios.

Файл: hold\_starfield\_ship\_corridor\_padded\_concept.jpg

[Картинка у источника: Коридор с мягкой обивкой, Starfield. © Bethesda Game Studios](https://cdn.mos.cms.futurecdn.net/VxBwvKazd4MyvGp6DLcxJN-960-80.jpg)

## Кабина и док (не просмотрено Лёшей, 16.12)

Кабину собирают от точки глаз пилота, а док и ангар ведут игрока крупными номерами и цветом по назначению, без маркеров. Ещё два референса слоя в «Главных 10»: мостик Hercules (№ 3) и причал Shipbreaker (№ 4).

### Кабина Alliance Chieftain, Elite Dangerous (концепт)

Блокаут кабины с перерисовкой: рама фонаря, кресло и масса приборной панели с камеры пилота. Урок: Frontier переделывает кабину чаще любой другой части корабля; высота кресла и положение камеры решают весь кадр; стойки фонаря тонкие, около 3–4% ширины кадра, чтобы читались как конструкция, а не стена. Срез: грузовой. Источник: [PC Gamer, как Frontier проектирует корабли](https://pcgamer.com/from-rough-sketch-to-final-model-heres-how-frontier-designs-the-ships-of-elite-dangerous), © Frontier Developments.

Файл: cockpit\_elite\_chieftain\_cockpit\_concept.jpg

[Картинка у источника: Кабина Alliance Chieftain, Elite Dangerous. © Frontier Developments](https://cdn.mos.cms.futurecdn.net/xkqHUhrfjXdYB4RfMTyuQE.png)

### Самодельная кабина и схема повреждений, Outer Wilds

Кабина из дерева и металла, экран повреждений корабля в низком разрешении, большая кнопка «Master Alarm» и физическая 3D-стрелка тяги — единственный прибор полёта. Урок: один физический указатель, который движется в 3D, заменяет HUD скорости и вектора; схема повреждений — около 3 состояний на модуль, только цветом силуэта; крупные органы управления продают самодельность. Срез: грузовой. Источник: [Indieklem, The diegetic dilemma](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits), © Mobius Digital / Annapurna Interactive.

Файл: cockpit\_outerwilds\_ship\_damage\_diagram.jpg

[Картинка у источника: Кабина и схема повреждений, Outer Wilds. © Mobius Digital / Annapurna Interactive](https://substackcdn.com/image/fetch/$s_!qvoX!,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2Fba8e24ac-35c6-4552-835d-1ee2cea8e3e6_2400x1340.png)

### Интерьер корабля в духе NASA-punk, Starfield (концепт)

Белый мягкий интерьер, оранжевый скафандр, круглый люк, синий шкаф, цветные панели, трафаретная навигация («To COL»). Урок: около 70% кадра — почти белая база, 2–3 насыщенных акцента, у каждого своя работа (оранжевый — скафандры и безопасность, синий — хранение); трафаретные надписи и навигация, и «инженерность». Срез: грузовой. Источник: [TechRadar, концепт-арт Starfield](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes), © Bethesda Game Studios.

Файл: cockpit\_starfield\_ship\_interior\_nasapunk\_concept.jpg

[Картинка у источника: Интерьер корабля NASA-punk, Starfield. © Bethesda Game Studios](https://cdn.mos.cms.futurecdn.net/9Y5Uz5E6VR8mNkXyzj5JCS-960-80.jpg)

### Caterpillar через исцарапанное окно, Star Citizen

Caterpillar и эскорт за тяжёлой рамой окна с царапинами, над краем планеты. Урок: подлёт к доку через потёртую раму (рама 10–15% кадра, лёгкие царапины на стекле) даёт масштаб и точку зрения даром; композиция для экрана загрузки или салона станции. Срез: грузовой. Источник: [CIG, Drake Caterpillar](https://robertsspaceindustries.com/en/comm-link/transmission/14331-Raid-Commander-The-Drake-Caterpillar), © Cloud Imperium Games.

Файл: dock\_sc\_caterpillar\_through\_scratched\_window.jpg

[Картинка у источника: Caterpillar через исцарапанное окно, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/vitzi7c94ff6kr/source/Caterpillar_windowframe_final.jpg)

### Ангар с порталами кранов, Starfield (концепт)

Ангар из бирюзовых стальных ферм, жёлтые порталы кранов, огромные номера «H3» и «2», красные контейнеры, человек для масштаба. Урок: три цвета по назначению — бирюзовый конструкция, жёлтый движущаяся техника, красный груз; движущееся всегда жёлтое, поэтому опасность и взаимодействие читаются сразу; номера отсеков рассчитаны на чтение из кабины. Срез: грузовой. Источник: [TechRadar, концепт-арт Starfield](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes), © Bethesda Game Studios.

Файл: dock\_starfield\_hangar\_gantry\_concept.jpg

[Картинка у источника: Ангар с порталами кранов, Starfield. © Bethesda Game Studios](https://cdn.mos.cms.futurecdn.net/UcBE6RKugTVk3vqRYFLECN-960-80.jpg)

### Вестибюль космопорта, Elite Dangerous: Odyssey

Вестибюль из тёмной стали с линейными потолочными светильниками, большой жёлтый рекламный щит, красные кресла, растения. Урок: станция выглядит обжитой, когда база тёмная и нейтральная, а вся насыщенность — в вывесках и мебели; линии света на потолке ведут взгляд вдоль зала. Срез: грузовой (станция). Источник: [PC Gamer, Elite Dangerous: Odyssey](https://www.pcgamer.com/elite-dangerous-odyssey-dramatically-widens-an-already-vast-galaxy), © Frontier Developments.

Файл: dock\_elite\_odyssey\_starport\_concourse.jpg

[Картинка у источника: Вестибюль космопорта, Elite Dangerous: Odyssey. © Frontier Developments](https://cdn.mos.cms.futurecdn.net/zWf9bDywnbp4L7BqLAiDoW.jpg)

## Диегетический интерфейс (не просмотрено Лёшей, 16.12)

Экран в мире держит мало значений крупно, стоит в толстой рамке рядом с физическим вводом и отличается от статуса тела оттенком. Ещё два референса слоя в «Главных 10»: экран контейнера SC (№ 5) и датчик движения Alien: Isolation (№ 6).

### AR-метки mobiGlas, Star Citizen

Концепт дополненной реальности: тонкие подписи привязаны к людям и местам на улице станции (метка «unavailable», карточка «Alter-Echo»). Урок, правила из заметок дизайнеров: голо-экран занимает 95% дисплея, синий основной, текст белый, панели размывают фон за собой, палитра маленькая, вблизи ничего не выбирается, выбор падает на 50% вне круга, 4 состояния повреждения. Прямой шаблон для браслета. Срез: пеший бой. Источник: [CIG, Design Notes: mobiGlas](https://robertsspaceindustries.com/en/comm-link/engineering/14466-Design-Notes-MobiGlas), © Cloud Imperium Games.

Файл: ui\_sc\_mobiglas\_ar\_world\_labels.jpg

[Картинка у источника: AR-метки mobiGlas, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/w60mbvj0f94qar/post/04_AR4.jpg)

### Голокарта терминала и хребет RIG, Dead Space (2008)

Зелёно-жёлтая голографическая карта корабля из терминала и синий индикатор здоровья RIG на спине Айзека. Урок: здоровье живёт на теле, навигация в проекции, слоя HUD нет; одновременно не больше 3–4 элементов; оттенок проекции (зелёный) отличен от статуса тела (синий), поэтому они не спорят. Срез: пеший бой. Источник: [Indieklem, The diegetic dilemma](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits), © Electronic Arts / Visceral Games.

Файл: ui\_deadspace\_holo\_terminal\_rig\_spine.jpg

[Картинка у источника: Голокарта и хребет RIG, Dead Space. © Electronic Arts / Visceral Games](https://substackcdn.com/image/fetch/$s_!Tzgu!,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F13ca3205-ce52-45f3-a591-0f42ccabced1_1163x698.webp)

### Диспетчерская с ЭЛТ, Alien: Isolation

Диспетчерская со стеной-схемой транзита, ЭЛТ-экранами, массивной клавиатурой, настольными лампами и холодным бело-голубым светом. Урок: терминал ощущается вещью, когда экран утоплен в толстую рамку, рядом настоящая клавиатура, и его освещает тёплая лампа против холодного света комнаты (около 3000 K против 6500 K). Срез: пеший бой (терминалы), грузовой (терминал трюма). Источник: [PC Gamer, low-fi tech of Alien: Isolation](https://www.pcgamer.com/why-i-love-the-low-fi-tech-of-alien-isolation), © Creative Assembly / SEGA.

Файл: ui\_alien\_isolation\_control\_room\_crt.jpg

[Картинка у источника: Диспетчерская с ЭЛТ, Alien: Isolation. © Creative Assembly / SEGA](https://cdn.mos.cms.futurecdn.net/XDAUtbhPaR6XpAnmbBXRVk.jpg)

## Вьюмодель и оружие (не просмотрено Лёшей, 16.12)

Оружие в кадре — тёмный силуэт низко в кадре, освещённый комнатой, а не своей лампой; приближает только стекло прицела. Ещё один референс слоя в «Главных 10»: пистолет с коллиматором Ready or Not (№ 7).

### Вспышка дула как ключевой свет, Insurgency: Sandstorm

Солдат стреляет из M4, вспышка дула — самое яркое в кадре и освещает лицо, перчатки и дым. Урок: вспышка — настоящий источник света на 1–2 кадра (освещает руки и оружие, дым её ловит); со страницы: PiP увеличивает только прицел, пресеты света (натрий, ртуть, металлогалогенные и др.), PBR-масло и грязь на оружии, первые 100 мс пули хитскан. Срез: пеший бой. Источник: [Unreal Engine, Insurgency: Sandstorm](https://www.unrealengine.com/spotlights/how-insurgency-sandstorm-raises-the-bar-for-realistic-first-person-shooters), © New World Interactive / Focus Entertainment.

Файл: weapon\_insurgency\_muzzleflash\_as\_keylight.jpg

[Картинка у источника: Вспышка дула как ключевой свет, Insurgency: Sandstorm. © New World Interactive / Focus Entertainment](https://cdn2.unrealengine.com/UnrealEngine%2FSpotlights%2FInsurgency+Sandstorm%2FInsurgency_Sandstorm_6-1920x1200-2c5604293e6935d1d3835385e44d42f8c53044b6.jpg)

### PiP-прицел G36K, Insurgency: Sandstorm

Прицеливание через оптику ZF 1,5×: корпус прицела и барабанчики в центре, увеличенная картинка в картинке с целью, мир вокруг без увеличения. Урок: при PiP увеличено только стекло, корпус закрывает большую часть вида, игрок меняет периферию на зум; стенка трубы не меньше 30% диаметра окуляра и тёмная, чтобы изображение «плавало» внутри. Срез: пеший бой. Источник: [IMFDb, Insurgency: Sandstorm](https://www.imfdb.org/wiki/Insurgency:_Sandstorm), © New World Interactive / Focus Entertainment.

Файл: viewmodel\_sandstorm\_g36\_pip\_scope.jpg

[Картинка у источника: PiP-прицел G36K, Insurgency: Sandstorm. © New World Interactive / Focus Entertainment](https://www.imfdb.org/images/thumb/2/24/Sandstorm_G36K_Scope_Reticle.jpg/600px-Sandstorm_G36K_Scope_Reticle.jpg)

### ПМ с барабанным магазином, Escape from Tarkov

ПМ с барабанным магазином в руке в перчатке, тёмный промышленный интерьер, сзади луч света. Урок: оружие низко в нижней трети, тёмная потёртая отделка, освещено только отражённым светом окружения; вьюмодель берёт экспозицию от комнаты, без отдельного контрового света. Срез: пеший бой. Источник: [PC Gamer, Escape from Tarkov guns](https://pcgamer.com/escape-from-tarkov-guns), © Battlestate Games.

Файл: viewmodel\_tarkov\_pm\_drum\_inspect.jpg

[Картинка у источника: ПМ с барабанным магазином, Escape from Tarkov. © Battlestate Games](https://cdn.mos.cms.futurecdn.net/ecb1a544ca7f3f3680d2876999676053.png)

### Перезарядка MPX с наклоном, Ready or Not

Тактическая перезарядка MPX: оружие наклонено, руки в перчатках, оружие в нижней правой трети тёплого янтарного коридора. Урок: наклон оружия на 15–30° при перезарядке открывает приёмник магазина камере, игрок видит действие; руки и оружие занимают около трети кадра на перезарядке, потом возвращаются в низкую позу. Срез: пеший бой. Источник: [IMFDb, Ready or Not](<https://www.imfdb.org/wiki/Ready_Or_Not_(VG)>), © VOID Interactive.

Файл: viewmodel\_readyornot\_mpx\_reload\_canted.jpg

[Картинка у источника: Перезарядка MPX с наклоном, Ready or Not. © VOID Interactive](https://www.imfdb.org/images/thumb/0/08/RoN_MPX_reload1.jpg/600px-RoN_MPX_reload1.jpg)

## Верстак (не просмотрено Лёшей, 16.12)

На верстаке у каждой детали видно её место, один акцентный цвет связывает слот, деталь и изменение характеристик, а машина показывает вход и выход физически. Ещё два референса слоя в «Главных 10»: экран модификации Tarkov (№ 8) и коврик-чертёж Gunsmith Simulator (№ 9).

### Подсветка слота на верстаке, Starfield

Верстак оружия: оранжевая моноширинная панель характеристик слева, превью оружия с подсвеченной оранжевым деталью, таблица слотов снизу, штрихованная полоса. Урок: один акцентный цвет (оранжевый) связывает слот под курсором, деталь и изменение характеристики, причина и следствие читаются сразу; моноширинные цифры держат столбцы ровными. Срез: верстак. Источник: [Shacknews, modify weapons in Starfield](https://shacknews.com/article/137064/modify-weapons-starfield), © Bethesda Game Studios.

Файл: bench\_starfield\_workbench\_slot\_highlight.jpg

[Картинка у источника: Подсветка слота на верстаке, Starfield. © Bethesda Game Studios](https://shacknews.com/article/137064/modify-weapons-starfield)

### Взрыв-схема mobiGlas, Star Citizen

Взрыв-схема mobiGlas с пронумерованными выносками на тёмно-синей сетке с бирюзовыми акцентами. Урок: взрыв-схема с номерами — правильная картинка для «собери оружие из узлов»: узлы по одной оси с ровными зазорами (около ширины узла), номера в порядке сборки. Срез: верстак. Источник: [CIG, Design Notes: mobiGlas](https://robertsspaceindustries.com/en/comm-link/engineering/14466-Design-Notes-MobiGlas), © Cloud Imperium Games.

Файл: bench\_sc\_mobiglas\_exploded\_callouts.jpg

[Картинка у источника: Взрыв-схема mobiGlas, Star Citizen. © Cloud Imperium Games](https://robertsspaceindustries.com/media/u5fk5ba7vwa76r/post/07_mobiglas_components.jpg)

### Инструменты на синьке, Gunsmith Simulator

Баннер «RENEW»: напильники и граверы на синьке с правкой красной ручкой. Урок: палитра — синька, стальной серый и красная правка; красная ручка отмечает следующее действие, дешёвый способ направить внимание на верстаке. Срез: верстак. Источник: [Steam, Gunsmith Simulator](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/), © GameHunters / PlayWay S.A.

Файл: bench\_gunsmith\_tools\_blueprint\_palette.jpg

[Картинка у источника: Инструменты на синьке, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1101120/extras/85278d7e2c11dd1edb4a2a758fbb0572.avif?t=1793297861)

### Детали разложены по коврику, Gunsmith Simulator

Рамка 1911 на деревянном верстаке, снятые детали лежат в силуэтах коврика, рядом маслёнка и ветошь. Урок: реквизит по краю (маслёнка, ветошь) добавляет историю и масштаб, не мешая; рабочая зона в центре свободна, около 60% кадра. Срез: верстак. Источник: [Game\*Spark, Gunsmith Simulator](https://www.gamespark.jp/article/2023/07/23/132319.html), © GameHunters / PlayWay S.A.

Файл: bench\_gunsmith\_parts\_laid\_on\_mat.jpg

[Картинка у источника: Детали разложены по коврику, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://www.gamespark.jp/imgs/zoom/701107.jpg)

### Кадр-награда за готовую работу, Gunsmith Simulator

Готовое оружие крупно на фоне чернильной кляксы, чек-лист заказа, полоса уровня. Урок: законченную сборку награждают постановочным кадром (оружие в центре, крупно, на графичном фоне) перед возвратом к верстаку; естественное место для результата пробного выстрела. Срез: верстак. Источник: [Game\*Spark, Gunsmith Simulator](https://www.gamespark.jp/article/2023/07/23/132319.html), © GameHunters / PlayWay S.A.

Файл: bench\_gunsmith\_job\_complete\_hero.jpg

[Картинка у источника: Кадр-награда за готовую работу, Gunsmith Simulator. © GameHunters / PlayWay S.A.](https://www.gamespark.jp/imgs/zoom/701120.jpg)

### Утилизатор, Prey (2017)

Утилизатор в красно-кремовом ретро-корпусе: хлам (пистолет, банановая кожура, провода) входит слева и выходит справа светящимися кубами материала, одна кнопка «RECYCLE». Урок: вход и выход машины физически разнесены (бункер слева, лоток справа), одна большая кнопка между ними, процесс читается без UI; на выходе 4 куба, по оттенку на ресурс. Срез: верстак. Источник: [Bethesda, Prey: recycle everything](https://bethesda.net/en-US/news/prey-recycle-everything), © Arkane Studios / Bethesda Softworks.

Файл: bench\_prey\_recycler\_fabricator.jpg

[Картинка у источника: Утилизатор, Prey. © Arkane Studios / Bethesda Softworks](https://res.cloudinary.com/dewzjk72j/image/authenticated/s--8mxI0WPJ--/c_lfill,w_744/f_auto:image,q_auto/v1/contentful/rporu91m20dc/3dGp8fQ4nCQuca4akcwayS/8f0dfd5a62eb49e15e6b1aea9c6a829b/Prey_Recycler_730x257.jpg)

### Сварочная, Starfield (концепт)

Сварочная в красной дымке с искрами, цепями и синими бочками. Урок: для станочного поста один горячий источник (искры сварки), красная дымка и холодные синие предметы для контраста делают работу опасной и вещественной. Срез: верстак (средний, корабельные орудия). Источник: [TechRadar, концепт-арт Starfield](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes), © Bethesda Game Studios.

Файл: bench\_starfield\_welding\_room\_concept.jpg

[Картинка у источника: Сварочная, Starfield. © Bethesda Game Studios](https://cdn.mos.cms.futurecdn.net/9rzwNG9usKXeAC4hic6QQN-960-80.jpg)

## Свет и материалы (не просмотрено Лёшей, 16.12)

Индустриальная фантастика держится на одном-двух ключевых источниках, большой доле тени и цвете только у реквизита; богатство кадра даёт трим-лист и маски износа, а не число текстур. Ещё один референс слоя в «Главных 10»: настройки постобработки Shipbreaker (№ 10).

### Склад со световым фонарём, Escape from Tarkov

Боец с пистолетом в разрушенном складе, пасмурный свет через пролом в крыше, пыльный бетон, синие контейнеры. Урок: один большой мягкий источник сверху без заполняющего света даёт приземлённое, документальное ощущение; цвет только у реквизита (синие контейнеры), остальное обесцвеченный серо-коричневый. Срез: пеший бой. Источник: [PC Gamer, Escape from Tarkov guns](https://pcgamer.com/escape-from-tarkov-guns), © Battlestate Games.

Файл: light\_tarkov\_warehouse\_skylight.jpg

[Картинка у источника: Склад со световым фонарём, Escape from Tarkov. © Battlestate Games](https://cdn.mos.cms.futurecdn.net/faec0c9b488c9bcedbbbc78296dafebd.png)

### Скафандры в полосе синего света, Alien: Isolation

Два скафандра в стиле «Ностромо» в жёстком синем свете сквозь щели или жалюзи. Урок: жёсткий узорный свет на главном предмете притягивает взгляд и намекает на источник за кадром; около 80% кадра остаётся в тени. Срез: пеший бой, верстак (витрина вещи). Источник: [PC Gamer, low-fi tech of Alien: Isolation](https://www.pcgamer.com/why-i-love-the-low-fi-tech-of-alien-isolation), © Creative Assembly / SEGA.

Файл: light\_alien\_isolation\_suits\_blue\_slit.jpg

[Картинка у источника: Скафандры в полосе синего света, Alien: Isolation. © Creative Assembly / SEGA](https://cdn.mos.cms.futurecdn.net/ZTa93QMzRePViMt9JdtRVm.jpg)

### Коридор в духе Dead Space на трим-листе, 80.lv

Слева модульный набор и запекание трим-листа, справа готовый коридор в зелёном неоне с туманом и пятном искр в центре. Урок: один трим-лист на весь набор; две UV — нормали трима в UV0, тайловый крашеный металл в UV1; маски износа кромок и полостей, один мастер-материал, декали, синеватые тени в грейде, сдержанные bloom и зерно. Самый дешёвый путь к богатому кадру в браузере. Срез: все три. Источник: [80.lv, Dead Space-inspired corridor](https://80.lv/articles/making-the-dead-space-inspired-ue-powered-sci-fi-corridor), автор окружения указан на 80.lv (Martin); IP Dead Space — Electronic Arts.

Файл: light\_80lv\_deadspace\_corridor\_trimsheet.jpg

[Картинка у источника: Коридор в духе Dead Space на трим-листе, 80.lv. Автор окружения на 80.lv; IP Electronic Arts](https://cdn.80.lv/api/upload/meta/18048/images/61bb0d000b107/contain_1200x630.jpg)

### Коридор под налобным фонарём, Hardspace: Shipbreaker

Заброшенный коридор в луче налобного фонаря, шевроны опасности, плавающий мусор, красные индикаторы. Урок: в тёмном остове налобный фонарь игрока — ключевой свет, маленькие красные светодиоды — единственные прочие источники; шевроны опасности с высоким альбедо первыми ловят луч. Срез: грузовой (трюм без питания), пеший бой. Источник: [Unity, Shipbreaker](https://unity.com/resources/shipbreaker), © Blackbird Interactive / Focus Entertainment.

Файл: light\_shipbreaker\_headlamp\_corridor.jpg

[Картинка у источника: Коридор под налобным фонарём, Hardspace: Shipbreaker. © Blackbird Interactive / Focus Entertainment](https://unity.com/resources/shipbreaker)

### Короткие разборы без картинки

- [80.lv, Dead Space-inspired corridor](https://80.lv/articles/making-the-dead-space-inspired-ue-powered-sci-fi-corridor): трим-лист, металл на двух UV, маски кромок, синие тени в грейде.
- 80.lv, заброшенная диспетчерская: один направленный свет плюс скайлайт, зафиксированная экспозиция, скрытые эмиссивные плоскости за окнами как ложные источники, RT AO, около 99% грейда в движке. \[не проверено: ссылка не сохранена\]
- 80.lv, высоковольтное окружение: прожекторы вместо точечных ламп; маленький дополнительный прожектор на светильник для управления объёмной дымкой; 3 захвата отражений, 5 умных материалов, 3 трим-листа, декали 2048 px. \[не проверено: ссылка не сохранена\]
- [80.lv, Art production of Prey](https://80.lv/articles/art-production-of-prey/): 4 набора стен (Executive, Lab, Industrial, Exterior), только динамический свет, цветовые варианты переопределением материала вместо новых текстур; заметки Cook & Becker о нео-деко: мрамор, дерево и кожа поверх бруталистской конструкции.
- Также: Callisto Protocol на 80.lv («свет и звук — 80% хоррора», LUT шоу, плёночное зерно) и интервью Hypebeast с арт-директором Starfield (NASA-punk — переусложнённая знакомая техника с тактильностью 70–80-х). \[не проверено: ссылки не сохранены\]

## Пробелы (не просмотрено Лёшей, 16.12)

Четыре нужных референса найти не удалось; их стоит добрать при следующем пополнении.

- **Кабина Elite Dangerous в игре.** Есть только концепт-блокаут Chieftain; первоисточника о позиции глаз и стойках фонаря тоже нет, только форумы.
- **Stormworks.** Полезных скриншотов сборки не нашлось.
- **World of Guns.** Скриншотов разборки не нашлось.
- **Грузовой лифт и крупные планы MFD Star Citizen.** Картинок нет; правила MFD взяты из заметок о mobiGlas.
- Луч-захват представлен только Shipbreaker; других образцов луча нет.

## Источники (не просмотрено Лёшей, 16.12)

Страницы, на которых открыты и сняты картинки, 2026-12-16. Картинки сняты скриншотом элемента в браузере (прокси не давал скачать файлы напрямую), ужаты до 1600 px по ширине; локальные копии лежат в critique-2026-12-16/refs/, описание в refs/REFS.md.

| Источник | Владелец картинок | Прочитан | Ссылка |
| --- | --- | --- | --- |
| Cargo design notes | Cloud Imperium Games | 2026-12-16 | [robertsspaceindustries.com](https://robertsspaceindustries.com/en/comm-link/engineering/14677-Car) |
| Introducing the Hercules | Cloud Imperium Games | 2026-12-16 | [robertsspaceindustries.com](https://robertsspaceindustries.com/en/comm-link/transmission/16550-Introducing-The-Hercules-Crusaders-Premier-Tactical-Starlifter) |
| Raid Commander: Drake Caterpillar | Cloud Imperium Games | 2026-12-16 | [robertsspaceindustries.com](https://robertsspaceindustries.com/en/comm-link/transmission/14331-Raid-Commander-The-Drake-Caterpillar) |
| Design Notes: mobiGlas | Cloud Imperium Games | 2026-12-16 | [robertsspaceindustries.com](https://robertsspaceindustries.com/en/comm-link/engineering/14466-Design-Notes-MobiGlas) |
| Shipbreaker case study | Blackbird Interactive / Focus Entertainment / Unity | 2026-12-16 | [unity.com](https://unity.com/resources/shipbreaker) |
| How Frontier designs the ships of Elite Dangerous | Frontier Developments | 2026-12-16 | [pcgamer.com](https://pcgamer.com/from-rough-sketch-to-final-model-heres-how-frontier-designs-the-ships-of-elite-dangerous) |
| Elite Dangerous: Odyssey | Frontier Developments | 2026-12-16 | [pcgamer.com](https://www.pcgamer.com/elite-dangerous-odyssey-dramatically-widens-an-already-vast-galaxy) |
| The diegetic dilemma | Mobius Digital; Electronic Arts | 2026-12-16 | [indieklem.substack.com](https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits) |
| New Starfield concept art | Bethesda Game Studios | 2026-12-16 | [techradar.com](https://techradar.com/news/new-starfield-concept-art-gives-us-big-alien-and-fallout-vibes) |
| Modify weapons in Starfield | Bethesda Game Studios | 2026-12-16 | [shacknews.com](https://shacknews.com/article/137064/modify-weapons-starfield) |
| Why I love the low-fi tech of Alien: Isolation | Creative Assembly / SEGA | 2026-12-16 | [pcgamer.com](https://www.pcgamer.com/why-i-love-the-low-fi-tech-of-alien-isolation) |
| The lo-fi sci-fi of Alien: Isolation | Creative Assembly / SEGA | 2026-12-16 | [gamespot.com](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/) |
| Insurgency: Sandstorm spotlight | New World Interactive / Focus Entertainment | 2026-12-16 | [unrealengine.com](https://www.unrealengine.com/spotlights/how-insurgency-sandstorm-raises-the-bar-for-realistic-first-person-shooters) |
| IMFDb: Insurgency: Sandstorm | New World Interactive | 2026-12-16 | [imfdb.org](https://www.imfdb.org/wiki/Insurgency:_Sandstorm) |
| IMFDb: Ready or Not | VOID Interactive | 2026-12-16 | [imfdb.org](<https://www.imfdb.org/wiki/Ready_Or_Not_(VG)>) |
| IMFDb: Escape from Tarkov | Battlestate Games | 2026-12-16 | [imfdb.org](https://www.imfdb.org/wiki/Escape_from_Tarkov) |
| Escape from Tarkov guns | Battlestate Games | 2026-12-16 | [pcgamer.com](https://pcgamer.com/escape-from-tarkov-guns) |
| Gunsmith Simulator, страница игры | GameHunters / PlayWay S.A. | 2026-12-16 | [store.steampowered.com](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/) |
| Gunsmith Simulator, обзор | GameHunters / PlayWay S.A. | 2026-12-16 | [gamespark.jp](https://www.gamespark.jp/article/2023/07/23/132319.html) |
| Prey: recycle everything | Arkane Studios / Bethesda Softworks | 2026-12-16 | [bethesda.net](https://bethesda.net/en-US/news/prey-recycle-everything) |
| Dead Space-inspired sci-fi corridor | автор на 80.lv; IP Electronic Arts | 2026-12-16 | [80.lv](https://80.lv/articles/making-the-dead-space-inspired-ue-powered-sci-fi-corridor) |
| Art production of Prey | Arkane Studios | 2026-12-16 | [80.lv](https://80.lv/articles/art-production-of-prey/) |

## Журнал пополнений (не просмотрено Лёшей, 16.12)

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-16 | тред «критика трёх срезов» | создано | 37 референсов по шести слоям, «Главные 10», пробелы; из refs/REFS.md |

## Пополнение 17.12: облик станций и браслета (не просмотрено Лёшей)

После игры в «Грузовой срез» Лёша попросил крупные станции по образцу The Expanse и Star Citizen, бедную самодельную базу на внешнем поясе астероидов, планету в кадре и накладную на браслете в духе mobiGlas. Его слова и мой список образцов лежат в ПВ-020, раздел «Пополнение 17.12»; здесь только слои облика, которых они касаются.

| Слой | Ориентир | Что взять |
| --- | --- | --- |
| Главная станция | Тихо (The Expanse); орбитальные станции Star Citizen над планетой | Планета за окном и на взлёте, ряды ангаров, чужие корабли у причалов, жилое кольцо: масштаб читается по соседям |
| База пояса | Церера и Медина (The Expanse); Grim HEX и станции Пайро (Star Citizen) | Сваренные модули разных эпох, кабели по корпусу, контейнеры как жилые блоки, самодельные вывески |
| Трюм | Погрузка сверху, которую Лёша одобрил | Обжитой рабочий трюм: стяжки, потёртая разметка, инструмент, вещи экипажа |
| Интерфейс | mobiGlas (Star Citizen) | Накладная и контракт на браслете, открываются рукой где угодно |

## Пополнение 17.12, 13:33 UTC: облик двух станций (решение Лёши)

Решение Лёши 17.12, 13:33 UTC: главная станция около 30 км в поперечнике, похожая на станцию EVE Online, на орбите газового гиганта, как Crusader в Star Citizen; вторая станция похожа на Grim HEX и стоит в астероидном поясе вокруг спутника гиганта. Подборка и выводы ниже не просмотрены Лёшей.

### Главная станция: EVE на орбите гиганта

- &#91;вывод\] Что берём из EVE: массивный центральный корпус, симметрия, шпили и доки, ряды огней по кромкам; станция читается как город, свой корабль рядом с ней — пылинка.
- &#91;вики\] Масштаб: у станций NPC в EVE радиус примерно 14–56 км, так что 30 км в диаметре — небольшая станция по меркам EVE ([Station Geometry](https://wiki.eveuniversity.org/Station_Geometry)).
- &#91;вики\] Образцы силуэтов: цитадели Astrahus, Fortizar, Keepstar и инженерный комплекс Sotiyo, картинки на странице [Upwell structures](https://wiki.eveuniversity.org/Keepstar).
- &#91;вывод\] Газовый гигант в небе на каждом наружном кадре: он задаёт место и масштаб. В Star Citizen Crusader в поперечнике 14 900 км плюс 1 200 км атмосферы ([Crusader](https://starcitizen.tools/Stanton_II)).

### База в поясе: Grim HEX

- &#91;вики\] Grim HEX стоит в выдолбленном астероиде пояса Yela, спутника Crusader; станция запущенная, половина коридоров без давления, вертикальная планировка с лифтами ([Grim HEX](https://starcitizen.tools/Grim_HEX), там же галерея снимков снаружи и внутри).
- &#91;вывод\] Что берём: вход в скалу, пристройки и фермы снаружи, разнородные модули, заплаты, редкие огни; внутри лифты и коридоры без давления. В небе видны спутник и гигант.
- &#91;вывод\] Контраст с главной станцией: там порядок, симметрия и свет, здесь случайная форма, самоделка и тьма, но фасад и скала должны читаться в кадре.

### Картинки

Скачать картинки с вики Star Citizen и EVE University в эту сессию не удалось: сеть сессии не пускает на эти сайты. Ссылки на галереи выше; картинки стоит добавить, когда будет доступ.

Задания срезу: Г5-2, Г5-3, Г5-4 в файле cascade/critique-2026-12-16/wave5-assignments.md.
