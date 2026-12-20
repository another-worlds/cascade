# refs-030 / a — фильмы, концепт-арт, игры, дизайн-доки: тактильный верстак оружейника

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/practices/refs-030/a_notes.md`. Notes and picture addresses behind ПВ-030. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## refs-030 / a — фильмы, концепт-арт, игры, дизайн-доки: тактильный верстак оружейника (полный текст)

Дата: 2026-12-17. Блок «a» (фильмы, концепт-арт, игры, GDC/дев-блоги). Реальную индустрию собирает другой исследователь.

## Статус: картинки НЕ скачаны

Сеть этой сессии не пускает к хостам с картинками. Запрос через прокси вернул 403 («network settings don't allow this host») для:
- `cdna.artstation.com`, `cdnb.artstation.com` (ArtStation, весь концепт-арт);
- `shared.akamai.steamstatic.com` (скриншоты Steam);
- `marvelcinematicuniverse.fandom.com` (а значит, скорее всего, и кадры с Fandom-вики).

WebFetch картинки тоже не читает: страницы отдаёт, файлы изображений нет. Поэтому ниже **кандидаты, а не проверенные референсы**. Ни одну картинку я не видел. Описания взяты из текста страниц (подписи, описание автора). Блок «что брать» — гипотеза по этому тексту, её надо сверить с самой картинкой. Обходных путей (браузер, скриншоты) я не использовал. Чтобы докачать, нужно разрешить хосты выше и прогнать шаг загрузки ещё раз. Ссылки на картинки ниже дают сами страницы. Исключение — ссылки Combine Overwiki: инструмент получил полноразмерный путь из адреса миниатюры, поэтому он помечен как выведенный.

Файлы a01…a14 зарезервированы под эти записи, но на диске их нет.

---

## Кандидаты

### a01_tlou2-gunsmith-bench — «The Last of Us Part II: Gunsmith Workbench» (фан-арт, рендер)
- Что на картинке (по описанию автора): обрез помпового Remington на верстаке, вокруг инструменты для крафта, промышленные кабели, потёртое железо. Макросвет, PBR-материалы, Blender Cycles + Substance Painter.
- Страница: https://crazy_mind.artstation.com/projects/3ER9PY
- Картинка: https://cdna.artstation.com/p/assets/images/images/099/501/526/large/pavel-sushchenko-weapon-render.webp?1780130514 (ещё screenshot-5 и screenshot-6 на той же странице)
- Автор: Pavel Sushchenko (Kevuru Games), арт-дирекция Olga Adrianova
- Что брать для нашего верстака: макросвет и «живую» поверхность стола — инструмент и кабели лежат там, где ими реально работали. Проверить, чем зафиксировано оружие; если лежит плашмя — брать только свет и материалы.

### a02_fenrisulfr-armory — «Fenrisulfr's Armory» (концепт оружейного хаба)
- Что на картинке: оружейная, переделанная в хаб, где игрок покупает оружие, продаёт хлам, улучшает и чинит снаряжение. Автор называет источники вдохновения: оружейные магазины Cyberpunk 2077 и верстаки Mass Effect и Metro Exodus. Есть модельные листы и финальная композиция.
- Страница: https://bryankohwr.artstation.com/projects/eRLqK6
- Картинка: https://cdna.artstation.com/p/assets/images/images/092/493/104/large/bryan-koh-fenrisulfr-armory-final-composition-3-5.webp?1759822262 (модельный лист: https://cdnb.artstation.com/p/assets/images/images/102/450/723/large/bryan-koh-2-1-fenrisulfr-s-armory-model-sheet-1-full-illustration-anime-version-jpeg.webp?1789509044)
- Автор: Bryan Koh
- Что брать для нашего верстака: модельный лист — как художник раскладывает рабочее место на зоны (ремонт, апгрейд, хранение). Полезно для компоновки нашего маленького пространства.

### a03_aliens-dd-robot-arm — роборука из «Aliens: Dark Descent» (ассет окружения)
- Что на картинке: промышленная роборука для уровня, по мотивам Power Loader из «Чужих», по концепту Сергея Критского. Анимирована в движке через Blueprint, текстуры на трим-шитах (3ds Max, 2021).
- Страница: https://axel2048.artstation.com/projects/rJZZaE
- Картинка: https://cdnb.artstation.com/p/assets/images/images/064/753/261/large/axel-martin-axelmartin-aliendarkdescent-mecharm-01.jpg?1688659399 (ещё -02, -03 и asset-01/02)
- Автор: Axel Martin (Tindalos Interactive); концепт — Sergey Kritskiy
- Что брать для нашего верстака: грубый «рабочий» язык руки из лора Alien — гидравлика, открытые шарниры. И сама идея: дешёвая процедурная анимация руки оживляет сцену без кат-сцен.

### a04_hla-fabricator-cradle — Half-Life: Alyx, Combine Fabricator, люлька ждёт оружие
- Что на картинке (по вики): корпус раскрыт, видны экран и производственная люлька (cradle), куда игрок вкладывает своё оружие. Дальше экран показывает апгрейды и цену в смоле. Выезжают слоты, игрок руками закладывает смолу, люлька закрывается и вращается, через несколько секунд открывается и отдаёт оружие.
- Страница: https://combineoverwiki.net/wiki/Combine_Fabricator
- Картинка: https://combineoverwiki.net/images/1/18/Combine_fabricator_insert_weapon.jpg (путь выведен из миниатюры; если не откроется — брать миниатюру со страницы)
- Автор: Valve (скриншот игры, через Combine Overwiki)
- Что брать для нашего верстака: оружие физически вкладывают в фиксирующую люльку, расходник закладывают рукой в выдвижной слот, экран только показывает выбор. Это ровно наш принцип «держим по-настоящему». Минус: сама сборка спрятана за закрытой крышкой — у нас процесс должен быть виден.

### a05_hla-fabricator-open — Half-Life: Alyx, модель фабрикатора в раскрытом виде
- Что на картинке: модель фабрикатора полностью раскрыта (подпись «Model fully deployed»). Там же — спящее состояние и выдвинутый «глаз»-камера.
- Страница: https://combineoverwiki.net/wiki/Combine_Fabricator
- Картинка: https://combineoverwiki.net/images/2/22/HLA_Fabricator_ModelOpen.jpg (путь выведен; соседние файлы — HLA_Fabricator_ModelDormant.jpg, HLA_Fabricator_ModelEyeDeployed.jpg)
- Автор: Valve
- Что брать для нашего верстака: три состояния машины (спит → смотрит на игрока → раскрыта и ждёт оружие) — готовый сценарий «пробуждения» верстака при подходе. Камера, которая следит за игроком, — живой, но не голографический отклик.

### a06_repair-bay — «Spaceship Repair Mechanic Bay» (UE-окружение)
- Что на картинке: ремонтный отсек, куда приносят сломанное снаряжение (плазменные пушки, ядерные конденсаторы ховеркрафтов). Четыре ракурса, отдельно — деталировка роборуки.
- Страница: https://kimboustead.artstation.com/projects/qANexa
- Картинка: https://cdnb.artstation.com/p/assets/images/images/017/035/137/large/kimberly-boustex-scifi1-render1.jpg?1554386925
- Автор: Kim Boustead (Scattermesh)
- Что брать для нашего верстака: по задумке это ближе всего к нашей сцене — компактное ремонтное место для оружия. Проверить по картинке, держит ли рука деталь; если держит — брать вылет и количество рук.

### a07_repair-bay-arm — то же, деталировка роборуки
- Что на картинке: деталь роборуки без оранжевой покраски (по подписи).
- Страница: https://kimboustead.artstation.com/projects/qANexa
- Картинка: https://cdna.artstation.com/p/assets/images/images/016/989/826/large/kimberly-boustex-robotarmrender.jpg?1554231752
- Автор: Kim Boustead
- Что брать для нашего верстака: конструктив небольшой настольной руки — узлы, кабельные трассы, где ставить захват.

### a08_trinity-handler — «Trinity-type Space Handler» (концепт машины-сборщика)
- Что на картинке: обитаемые монтажные машины для огромных орбитальных конструкций — «точные руки, ловкие кисти и много сменных инструментов». В кадрах сварка конструкции, сборка топливного бака, замена теплозащитных плиток.
- Страница: https://sboterod.artstation.com/projects/28gxxx
- Картинка: https://cdnb.artstation.com/p/assets/images/images/036/027/537/large/sergio-botero-trinity-bot-still-comp-d.jpg?1616534945 (сборка бака); деталировка: https://cdna.artstation.com/p/assets/images/images/036/031/218/large/sergio-botero-tflp-trinity-bot-details-web.jpg?1616544580
- Автор: Sergio Botero
- Что брать для нашего верстака: набор «точные руки + ловкие кисти + сменные инструменты» — та же логика мультиманипулятора, только крупнее. Брать язык сменных головок и то, как одна рука держит деталь, а другая работает.

### a09_forge-lab-pod-arm — «SCI-FI Lab 2025», концепт руки у капсулы
- Что на картинке: концепты лаборатории для UE. По именам файлов — зона экстрактора, платформа капсулы, рука капсулы, хранилище образцов, пропсы.
- Страница: https://forgestudios.artstation.com/projects/4NGy9Y
- Картинка: https://cdna.artstation.com/p/assets/images/images/094/392/044/large/forge-studios-forge-studios-forge-studios-pod-arm-concept-1.webp?1765300690
- Автор: Forge Studios (концепт-художники darienzo, gianluca_rolli91)
- Что брать для нашего верстака: лист пропсов и рука при капсуле — дизайн-язык чистой лабораторной механики как альтернатива грязному оружейному цеху. Слабый кандидат: держит ли рука что-то — неизвестно.

### a10_precision-axis-arm — «Precision Axis» (промдизайн роборуки)
- Что на картинке: роборука на серой студийной подложке, вид три четверти. Звездообразное хромированное основание, шарниры, захват-пинцет, матово-чёрные детали, мягкий рассеянный свет, «клиническое» настроение.
- Страница: https://alejandro_xyz.artstation.com/projects/EYLNe4
- Картинка: https://cdna.artstation.com/p/assets/images/images/101/185/628/large/alejandro-mendez-giga-industrial-product-design-98-04-standard-v2-2x.webp?1785355734
- Автор: Alejandro Méndez
- Что брать для нашего верстака: аккуратная форма манипулятора и захвата-пинцета под точную работу с мелкой деталью. Хром + матовый чёрный как материал «точного» инструмента рядом с грубым железом оружия.

### a11_gunsmith-sim — Gunsmith Simulator (Steam)
- Что на картинке: картинки из блока «Об игре» в Steam. Игра про мастерскую, где по заказам чинят, реставрируют и кастомизируют огнестрел.
- Страница: https://store.steampowered.com/app/1101120/Gunsmith_Simulator/
- Картинка: https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1101120/extras/7ee835ee4a56404cab05a97200173aed.avif?t=1793297861 (там же ещё пять AVIF)
- Автор: GameHunters / PlayWay S.A.
- Что брать для нашего верстака: бытовой реализм — тиски, разложенные по столу детали, инструмент на стене. Это «нижняя планка» тактильности, которую наш sci-fi верстак должен превзойти, не потеряв ощущения рук.

### a12_chappie-weta — Chappie, производство и дизайн у Wētā Workshop
- Что на картинке: фото производства (Manufacture) и дизайна (Design) робота Чаппи и MOOSE. Подписей на странице нет; ярлыки — по именам файлов. Мастерская Деона из фильма на странице не описана.
- Страница: https://www.wetaworkshop.com/projects/chappie
- Картинка: https://www.wetaworkshop.com/web/image/122513-d84bba1a/Chappie_Manufacture_022.webp (и ещё 13 на странице)
- Автор: Wētā Workshop
- Что брать для нашего верстака: если на фото — реальная сборка робота из деталей, это честный референс того, как крупная деталь стоит на стапеле, пока к ней крепят части. Сверить по картинке.

### a13_metro-exodus-guns — Metro Exodus, оружие (Game Informer)
- Что на картинке: иллюстрация к материалу «The Secret Details Behind Metro Exodus' New Guns» (интервью с арт-директором Сергеем Кармальским). По тексту: больше вариантов крафта, оружие можно чистить, и 4A стараются, чтобы оружие «можно было собрать в реальном мире».
- Страница: https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx
- Картинка: https://gameinformer.com/s3/files/styles/body_default/s3/legacy-images/imagefeed/The%20Secret%20Details%20Behind%20Metro%20Exodus%27%20New%20Guns/Gun610.jpg
- Автор: 4A Games / Deep Silver (через Game Informer)
- Что брать для нашего верстака: принцип «каждая часть собирается по-настоящему» и обслуживание (чистка) как часть игры с оружием. Картинка 610 px — может не пройти порог в 600+ px после обрезки, проверить.

### a14_oblivion-concept — Oblivion (2013), концепт-арт, в том числе мастерская Джека
- Что на картинке: заглавная картинка статьи о концептах Sky Tower, места крушения «Одиссеи» и мастерской Джека. Мастерская в тексте не описана; концепты — Thomas Tenery и Andree Wallin (альбомы Imgur).
- Страница: https://comicbookmovie.com/sci_fi/gorgeous-oblivion-concept-art-of-sky-tower-odysseys-crash-site-jacks-workshop-a87050
- Картинка: https://comicbookmovie.com/images/articles/gorgeous-oblivion-concept-art-of-sky-tower-odysseys-crash-site-jacks-workshop-ab87050.jpg
- Автор: концепты Thomas Tenery, Andree Wallin; фильм Universal
- Что брать для нашего верстака: неизвестно, пока не увидим картинку. В фильме Джек чинит дрон руками, и это потенциально сильный референс «ремонт на весу, деталь в руках». Кандидат под проверку.

---

## Источники без картинки (текст пригодится, файлы надо искать отдельно)

- Prometheus, автоматическая хирургическая капсула (med-pod): руки готовят лазеры и скобы, режут, зажимают, извлекают, сшивают. Пациент сам пристёгивается, есть зеркало, чтобы видеть операцию. Меню операций по категориям. https://prometheus-movie.com/guides/med-pod-scene-explained/ — кадров на странице нет.
- Deus Ex: Human Revolution, титры (Goldtooth Creative, реж. Paul Furminger): операция на теле Дженсена, «роборука, разложенная на операционном столе», хирургические инструменты из компьютерных деталей, электроинструмента и медицинских расходников. https://artofthetitle.com/title/deus-ex-human-revolution — кадров в выдаче нет.
- Elysium, концепт установки экзоскелета (Aaron Beck / Weta; артбук Mark Salisbury «Elysium: The Art of the Film»): описана жёсткая хирургия, роботизированные руки не упоминаются. https://gizmodo.com/designing-elysium-all-the-secrets-of-neill-blomkamps-1069787673
- GDC 2020 (Summer), Richard Harrison (Blackbird Interactive), «How to Dissect an Exploding Spaceship in Hardspace: Shipbreaker»: резка произвольных мешей, показ внутренностей среза, физика отделённых кусков; неудачный рез повреждает топливные линии, проводку, реактор. https://gdcvault.com/play/1026837/How-to-Dissect-an-Exploding
- The Last of Us Part II: в дев-дневнике Naughty Dog мелькнул экран апгрейда на верстаке; интерфейс — работа в процессе. https://www.gamesradar.com/the-last-of-us-2-workbench-and-weapon-upgrades-spotted-in-naughty-dog-dev-diary
- Star Citizen, крафт (Alpha 4.7): фабрикатор берёт материалы из ангара или с грузовой сетки корабля, а вне их его «кормят» ящиками 1–2 SCU. Физическую сборку текст не описывает. https://scopique.github.io/scopique_blog/posts/2026/02/25/upcoming-crafting-features-in-star-citizen/

## Найдено, но не дошло до кандидата (не нашёл доступной страницы с кадром и описанием)

- Iron Man (2008), мастерская Старка с Dum-E/U: страница MCU Fandom о U недоступна для загрузки, а WebFetch не отдал кадр мастерской (на странице только сцена переезда в Avengers Tower). https://marvelcinematicuniverse.fandom.com/wiki/U
- Ex Machina: интервью с художником-постановщиком Mark Digby не описывает лабораторию Натана и детали Авы. https://mubi.com/notebook/posts/sketch-to-screen-production-designer-mark-digby-discusses-ex-machina
- Alita: Battle Angel, клиника Идо: статья Dezeen — только про Iron City, без клиники. https://www.dezeen.com/2019/03/13/alita-battle-angel-set-design-sci-fi/
- Cyberpunk 2077 (кресло риппердока), Atomic Heart (автомат НОРА), Fallout 4 / Starfield (верстак), Dead Space, Prey, Returnal: в этом проходе не проверены.

---

## Выводы (предварительные, по тексту источников, без просмотра картинок)

- Самый близкий к нашей идее игровой пример — фабрикатор Half-Life: Alyx: оружие физически вкладывают в фиксирующую люльку, расходник закладывают рукой в выдвижной слот, экран только показывает выбор. Но саму работу машина прячет за крышкой — нам нужно наоборот, держать процесс открытым.
- Сценарий «верстак просыпается»: спит → камера следит за подошедшим → раскрывается и ждёт оружие (тоже HL: Alyx). Живой отклик без голограмм.
- Мультиманипулятор как «точные руки + ловкие кисти + сменные инструменты» (концепт Trinity Handler, Sergio Botero): одна рука держит, другая работает, головки меняются.
- В языке материалов работает пара «точный инструмент (хром/матовый чёрный, мягкий рассеянный свет) против грубого, потёртого железа оружия под макросветом» (Precision Axis + фан-арт верстака TLOU2).
- Реализм сборки важен и самим разработчикам: 4A Games (Metro Exodus) хотели, чтобы оружие «можно было собрать в реальном мире», и сделали чистку частью игры.
- Хирургия в sci-fi (Prometheus, титры Deus Ex HR) даёт тот же паттерн: пациент зафиксирован, руки по очереди режут, зажимают и шьют, меню выбирает операцию. Это прямая аналогия «оружие на стапеле — руки работают».
- Чтобы закрыть блок, нужен доступ к хостам картинок, прежде всего ArtStation и Steam CDN; без этого ни один вывод не сверен с изображением.
