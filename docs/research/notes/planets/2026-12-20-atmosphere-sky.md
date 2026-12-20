> Копия в репозитории (ADR 0051): заметка исследования к ПВ-038 ([../../2026-12-20-planet-rendering.md](../../2026-12-20-planet-rendering.md)), Лёша не смотрел. Рабочая копия — папка проекта Claude `cascade/planets/research/`. Картинки в репозитории: [../../images/pv-038/atmosphere/](../../images/pv-038/atmosphere/CREDITS.md) (уменьшены до 1600 px; GIF переведён в PNG первого кадра).

# Атмосфера, небо, Солнце, звёзды, HDR и пост-эффекты для Cascade

Исследование, 2026-12-20. Часть ПВ-038 (планета от города до орбиты). Картинки: `/mnt/project-files/cascade/practices/images/ПВ-038/atmosphere/` (8 файлов, авторы в `CREDITS.md` там же).

Контекст Cascade: three.js 0.186.1 на WebGL2, ядро на Rust → WebAssembly, координаты f64 на CPU, рисуем относительно камеры в f32, логарифмический буфер глубины, картинка 1920×1080, цель — обычная видеокарта среднего уровня (GTX 1660 / RTX 3060) и ноутбуки. Мир: одна землеподобная планета с большим городом, станция на высоте нескольких сотен км, Луна без атмосферы с астероидным поясом.

Правило записи: каждый факт — со ссылкой на страницу, которую я открыл. Где пишу «оценка» — это мой вывод, а не цифра источника.

---

## 0. Коротко: что делать

- **Сейчас (первый прототип):** своя атмосфера по методу Хиллера 2020 (4 маленькие таблицы + лучевой марш на экране из космоса), HDR-буфер в половинной точности, физическая экспозиция в EV100 с плавной автоподстройкой, тон-маппинг AgX (есть в three.js r186), мягкий bloom по цепочке мипов, спрайтовый блик солнца со своей проверкой перекрытия, звёзды точками из каталога (Yale Bright Star / HYG) + фон Млечного Пути из NASA Deep Star Maps, Луна с жёстким терминатором и подсветкой «пепельным светом» от планеты.
- **Как запасной быстрый путь** — библиотека `@takram/three-atmosphere` (MIT, three.js, умеет вид с орбиты и звёзды), но она завязана на земной эллипсоид WGS84 и мировые координаты ECEF, а у нас всё рисуется относительно камеры — это надо проверить, прежде чем брать.
- **Потом:** объёмные облака (в браузерных библиотеках пока нет вида из космоса), лучи и тени в атмосфере, экранные блики (ghosts) по Чепмену, переход на WebGPURenderer/TSL, если понадобятся compute-шейдеры (гистограмма экспозиции, froxel-объём).

---

## 1. Модели рассеяния в атмосфере

### 1.1 Nishita 1993 — физическая основа
**Суть.** Атмосфера — шар вокруг планеты; цвет пикселя = солнечный свет, рассеянный в сторону зрителя вдоль луча взгляда (однократное рассеяние) и ослабленный по пути. Интеграл считается лучевым маршем: точки вдоль луча взгляда, из каждой — луч к Солнцу; плотность падает экспоненциально с высотой ([Scratchapixel](https://scratchapixel.com/lessons/procedural-generation-virtual-worlds/simulating-sky/simulating-colors-of-the-sky.html)).
**Константы, которые берут все:** высота однородной атмосферы для Рэлея 8 км (в коде 7994 м), для Ми ≈ 1,2 км; коэффициент Рэлея 33,1e-6 / 13,5e-6 / 5,8e-6 м⁻¹ для 440/550/680 нм (в коде урока красный 3,8e-6 — несовпадение внутри урока); фаза Рэлея (3/16π)(1+μ²); Ми — Хеньи–Гринстейн с g = 0,76; в примере 16 шагов по лучу взгляда и 8 к Солнцу ([Scratchapixel](https://scratchapixel.com/lessons/procedural-generation-virtual-worlds/simulating-sky/simulating-colors-of-the-sky.html)).
**Из космоса работает:** код урока пересекает луч с шаром атмосферы, есть пример Земли издалека ([Scratchapixel](https://scratchapixel.com/lessons/procedural-generation-virtual-worlds/simulating-sky/simulating-colors-of-the-sky.html)).
**Цена:** в учебной CPU-версии кадр считается секунды; первая оптимизация — запечь оптическую глубину в 2D-таблицу ([Scratchapixel](https://scratchapixel.com/lessons/procedural-generation-virtual-worlds/simulating-sky/simulating-colors-of-the-sky.html)). Код урока — CC BY-NC-ND 4.0 на текст (некоммерческая), поэтому код оттуда не копируем.
**Кто использует:** CesiumJS (однократное рассеяние по Нишите, лучевой марш; небо из космоса рисуется на эллипсоиде чуть больше глобуса, у земли — как туман) ([Cesium, 2022](https://cesium.com/blog/2022/05/26/improved-atmosphere-in-cesiumjs/)).

### 1.2 Sean O'Neil, GPU Gems 2, гл. 16 (2005)
**Суть.** Та же модель Нишиты в шейдере, но без таблиц: оптическая глубина по высоте аппроксимирована exp(-4x), по углу — подобранным полиномом («scale function»); 5 шагов вдоль луча взгляда; цвета Рэлея и Ми считаются в вершинном шейдере, фазовая функция — в пиксельном ([GPU Gems 2](https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html)).
**Варианты шейдеров:** «SkyFromSpace», «SkyFromAtmosphere», «GroundFromSpace», «GroundFromAtmosphere» — отдельные шейдеры вместо ветвлений ([GPU Gems 2](https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html)).
**Ограничения:** scale function зашита под толщину атмосферы 2,5 % радиуса и одну высоту для Рэлея и Ми; только однократное рассеяние; фазу Рэлея пришлось выключить, иначе небо темнеет под 90° ([GPU Gems 2](https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html)).
**HDR:** без HDR цвета то пересвечены, то тёмные; в демо — float-буфер и тон-маппинг 1 − exp(−exposure·color) ([GPU Gems 2](https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html)).
**Цена:** ~60 операций на вершину против ~3000 в CPU-версии автора 2004 г. ([GPU Gems 2](https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html)). Сегодня это почти бесплатно, но картинка хуже, чем у табличных методов.
**Кто использует:** SpaceEngine начинал с O'Neil и в 2010 г. перешёл на Брюнетона ([SpaceEngine blog, 2010](https://spaceengine.org/news/blog100301/)).

### 1.3 Bruneton & Neyret 2008 и реализация Брюнетона 2017
**Суть.** Всё рассеяние (включая многократное) заранее считается в 4D-таблицу (хранится как 3D-текстура) + таблицы пропускания и освещённости; в кадре — несколько выборок из текстур.
**2017 «новая реализация»:** документированный код, проверка размерностей, параметризация без земных констант (годится для других планет), озон и свои профили плотности, настраиваемый солнечный спектр, демо на WebGL2 ([Bruneton 2017](https://ebruneton.github.io/precomputed_atmospheric_scattering)). Лицензия на самой странице не указана (по заданию — BSD; я этого не подтвердил).
**Цена:** в сравнении Хиллера — сам рендер 0,22 мс, но пересчёт таблиц ~250 мс, 99 % — итерации многократного рассеяния ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)). То есть менять атмосферу на лету дорого, а для одной фиксированной планеты — нормально.
**Проблемы:** у маленьких планет с плотной атмосферой ломается (рис. 10 у Хиллера) ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)); в KSP2 были артефакты на горизонте из-за точности таблиц — лечили float 16/32 бит и перераспределением выборок под масштаб Кербина, и планировали уйти от предрасчёта ([KSP2 Dev Insights #22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)).
**Кто использует:** KSP2 (Рэлей + Ми + озон, воздушная перспектива как разность двух выборок) ([KSP2 #22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)); SpaceEngine ([2010](https://spaceengine.org/news/blog100301/)); takram three-atmosphere ([README](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)); порты для Unity ([Scrawk](https://www.github.com/Scrawk/Brunetons-Improved-Atmospheric-Scattering) — найден поиском, не открывал).

### 1.4 Hillaire 2020 — «A Scalable and Production Ready Sky and Atmosphere Rendering Technique» (Unreal Engine)
**Суть.** Вместо одной большой 4D-таблицы — четыре маленьких, которые пересчитываются каждый кадр, поэтому атмосфера может меняться на лету и работает от земли до космоса ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)):

| Таблица | Размер (ПК) | Размер (мобильные) | Что хранит |
|---|---|---|---|
| Transmittance (пропускание) | 256×64 | 256×64 | ослабление света от точки до верха атмосферы, параметризация Брюнетона |
| Multiple scattering | 32×32 | 32×32 | вклад многократного рассеяния по высоте и углу Солнца |
| Sky-View | 200×100 | 96×50 | небо вокруг камеры в широта/долгота, больше точек у горизонта |
| Aerial Perspective | 32×32×32 | 32×32×16 | объём по пирамиде камеры (froxel), 32 слоя на 32 км: RGB — свет, A — пропускание |

**Цена (GTX 1080, 1280×720, день):** transmittance 0,01 мс; sky-view 0,05 мс; aerial perspective 0,04 мс; multiple scattering 0,07 мс; небо + воздушная перспектива — 0,14 мс, всего 0,31 мс. iPhone 6s: 0,53 / 0,27 / 0,11 / 0,12 мс. Fortnite: около 1 мс на iPhone 6s за всё небо ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)). На слайдах SIGGRAPH 2020: 0,14 мс небо, 0,31 мс с таблицами, сборка таблиц 1,03 мс ([слайды 2020](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)). Цифр для PS4/XB1 нет ни в статье, ни на слайдах.
**Вид из космоса:** Sky-View почти весь уходит на пустой космос, поэтому метод переключается на прямой лучевой марш по экрану: планета + атмосфера 0,33 мс, всего 0,5 мс (GTX 1080, 720p) ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)). Есть режим пропускания на каждый пиксель для реалистичного терминатора и тени атмосферы на спутниках ([слайды 2020](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)).
**Многократное рассеяние «за O(1)»:** порядки ≥2 считаются изотропными; сумма бесконечного ряда в закрытом виде F_ms = 1/(1 − f_ms); 64 направления ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)).
**Ограничения:** очень плотные атмосферы теряют оттенок; тени от гор и облаков в атмосфере — отдельный лучевой марш до 1 мс при 32 шагах ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)).
**Код:** демо-репозиторий `sebh/UnrealEngineSkyAtmosphere`, C++/HLSL, DX11, только Windows, лицензия MIT; таблицы строит `RenderSkyRayMarching.hlsl` ([GitHub](https://github.com/sebh/UnrealEngineSkyAtmosphere), [лицензия](https://awesome.ecosyste.ms/projects/github.com%2Fsebh%2FUnrealEngineSkyAtmosphere)). Порт на WebGPU: `jolifantobambla/webgpu-sky-atmosphere`, MIT, земля и космос как пост-эффект ([ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fjolifantobambla%2Fwebgpu-sky-atmosphere)).
**Кто использует:** Unreal Engine (компонент SkyAtmosphere), Fortnite, демо UE5 «Lumen in the Land of Nanite» ([слайды 2020](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)); инди-движок Astrolith (без 3D-таблицы перспективы: марш по буферу глубины; уверяет, что переход на марш вне атмосферы не заметен; атмосфера 3000 км из космоса) ([gamedev.net, 2023](https://gamedev.net/blogs/entry/2276727-planet-rendering-atmosphere)); takram three-atmosphere 0.19 взял таблицу многократного рассеяния Хиллера в WebGPU-версию ([CHANGELOG](https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md)).

### 1.5 Unreal Engine SkyAtmosphere — как это устроено в продукте
- Физическое небо: Рэлей (синее небо, красные закаты) + Ми (дымка, ореол у Солнца) + поглощение; радиус земли, высота атмосферы и экспоненты плотности задают кривизну, поэтому камера едет от земли через небо в космос ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)).
- Свет: на Directional Light включают «Atmosphere Sun Light», индекс 0 — Солнце, 1 — Луна; «Per Pixel Atmosphere Transmittance» даёт правильную тень планеты в космосе, в том числе на соседних лунах ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)).
- Быстрые таблицы FastSkyViewLUT, AerialPerspectiveLUT, MultipleScatteringLUT, TransmittanceLUT, DistanceSkyLightLUT; если выключить быстрые таблицы — попиксельный марш (для космоса и кино), медленнее, возможны кольца-артефакты от числа шагов ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)).
- Ограничения: одна атмосфера за раз; многократное рассеяние не считается для второго источника (Луны); пропускание солнца для освещения поверхности считается как будто камера над полюсом +Z; у земли без тумана нижняя полусфера чёрная ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)).
- Для нас важно: даже Epic рисует только одну атмосферу — нам хватает (у Луны атмосферы нет).

### 1.6 Frostbite 2016 (Hillaire, «Physically Based Sky, Atmosphere and Cloud Rendering»)
Доклад SIGGRAPH 2016: небо, атмосфера и облака для смены времени суток и погоды, в физических единицах Frostbite ([EA/Frostbite](https://www.ea.com/frostbite/news/physically-based-sky-atmosphere-and-cloud-rendering)). PDF с цифрами открыть не удалось (ошибка сайта) — детали не подтверждены.

### 1.7 Аналитические модели: Preetham 1999, Hosek–Wilkie 2012
- **Preetham:** формула яркости неба по направлению, положению Солнца и мутности (turbidity); воздушная перспектива — для плоской земли и наблюдателя у земли; проверено при мутности 2–6; сумерки не обсуждаются ([Preetham 1999](https://courses.cs.duke.edu/fall01/cps124/resources/p91-preetham.pdf)).
- **Hosek–Wilkie:** подгонка под эталонную симуляцию; солнце 0–90° над горизонтом, сумерки не подогнаны; мутность 1–10; солнечного диска в модели нет; эталонная камера стояла на 10 м над уровнем моря ([Hosek & Wilkie 2012](https://cgg.mff.cuni.cz/projects/SkylightModelling/HosekWilkie_SkylightModel_SIGGRAPH2012_Preprint.pdf), [страница проекта](https://cgg.mff.cuni.cz/projects/SkylightModelling/)).
- **Почему не годятся из космоса:** обе модели — это функция «направление взгляда → цвет купола» для зрителя у земли. В них нет ни высоты камеры, ни шара атмосферы, ни ночи/сумерек (выводы из ограничений выше). Для взлёта с планеты на орбиту нужна объёмная модель (1.1–1.4).
- **three.js:** `Sky` (WebGL) и `SkyMesh` (только WebGPURenderer) — это Preetham; параметры turbidity, rayleigh, mieCoefficient, mieDirectionalG, sunPosition, у SkyMesh ещё 5 параметров облаков ([three.js SkyMesh](https://threejs.org/docs/pages/SkyMesh.html)). Годится только как временный купол для сцены в городе.

### 1.8 Sebastian Lague, «Coding Adventure: Atmosphere» (22.08.2020)
Видео: лучевой марш, выход света по пути, запекание оптической глубины в 2D-текстуру (сильное ускорение), коэффициенты по длинам волн ~700/530/440 нм с законом 1/λ⁴, blue-noise-дизеринг против полос ([Rosetta](https://rosetta.to/u/sebastianlague/coding-adventure-atmosphere)). Исходников в описании нет; на его основе есть Unity-порт URP-Atmosphere (MIT, нужен compute) ([GitHub](https://www.github.com/sinnwrig/URP-Atmosphere)). Лучшее объяснение «на пальцах» для команды; как готовый метод уступает Хиллеру.

### 1.9 Непрерывность «земля → космос» (что нужно Cascade)
Из источников выше складывается одна схема:
1. **На земле и в полёте над городом:** небо из Sky-View (дёшево), объекты (город, рельеф, станция в небе) — через воздушную перспективу: froxel-объём или марш по глубине ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf), [Astrolith](https://gamedev.net/blogs/entry/2276727-planet-rendering-atmosphere)).
2. **На высоте и на орбите:** попиксельный марш по экрану только там, где луч пересекает шар атмосферы ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)); лимб светится, потому что луч вдоль края проходит длинный путь в воздухе (см. фото `nasa-iss013-top-of-atmosphere.jpg`, `nasa-thin-line-atmosphere-setting-sun.jpg`).
3. **Закаты и терминатор:** свет Солнца ослабляется таблицей пропускания → красный прямой свет и синий рассеянный; KSP2 так заменил ручные настройки освещения по времени суток ([KSP2 #22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)).
4. **Озон:** даёт правильный синий цвет сумерек; есть у Брюнетона 2017 ([Bruneton 2017](https://ebruneton.github.io/precomputed_atmospheric_scattering)) и в KSP2 ([#22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)).
5. **Логарифмическая глубина:** воздушной перспективе нужна настоящая дистанция до пикселя, значит, логарифмическую глубину надо раскодировать; takram чинил именно это в 0.17.0–0.17.1 ([CHANGELOG](https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md)).

---

## 2. Готовое для браузера

### 2.1 takram three-geospatial: `@takram/three-atmosphere` и `@takram/three-clouds`
- **Что это:** реализация Брюнетона для three.js и React Three Fiber, часть прототипа веб-ГИС-движка ([README 0.18](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)). Пакеты: atmosphere (бета), clouds (бета), core (альфа), effects (альфа), лицензия MIT ([GitHub](https://github.com/takram-design-engineering/three-geospatial)).
- **Умеет:** `AerialPerspectiveEffect` (воздушная перспектива пост-эффектом), `SkyMaterial` (небо, солнце, луна на экранном квадрате; из космоса — атмосфера над плоской землёй), направления Солнца и Луны по дате, `StarsMaterial` (9096 звёзд из Yale Bright Star Catalog v5 в файле `stars.bin`: направление J2000, звёздная величина, цвет чёрного тела), `SkyLightProbe` (рассеянный свет неба в точке), `SunDirectionalLight` (солнце с учётом пропускания) ([README 0.18](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)).
- **Три режима освещения:** пост-процессное (большие сцены, только Ламберт, материалы unlit), через источники света (встроенные материалы и тени, приближённо, для малых сцен), смешанное ([README 0.18](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)).
- **Ограничения:** система координат зашита в ECEF; по умолчанию эллипсоид WGS84; лучей/теней в атмосфере нет; «фактически только атмосфера Земли»; таблицы генерируются по кадрам постепенно или грузятся из файла ([README 0.18](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)).
- **Версии:** 0.15 (01.11.2025) — первая поддержка WebGPU/TSL; 0.17 (март 2026) — требует `postprocessing ≥ 6.38`, починена логарифмическая глубина; 0.18 (05.04.2026) — WebGPU-вход требует three ≥ 0.182; 0.19 (27.04.2026) — лунный свет, эпиполярные объёмные тени `ShadowLengthNode`, таблица многократного рассеяния Хиллера, совместимость с r183; 0.19.1 (26.05.2026) — починен диск солнца на части устройств ([CHANGELOG](https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md)). В WebGPU-ветке таблицы строятся на GPU через TSL-материалы, есть путь для WebGL-бэкенда ([AtmosphereLUTTexturesWebGL.ts](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.19.1/src/webgpu/AtmosphereLUTTexturesWebGL.ts)). Автор пишет, что WebGPU-версия «уже работает намного лучше», API несовместим со старым ([GitHub](https://github.com/takram-design-engineering/three-geospatial)).
- **Облака (`@takram/three-clouds`):** лучевой марш по мотивам Frostbite, Horizon Zero Dawn и Nubis; Beer shadow maps, временной апскейл (марш по ~1/16 текселей), лучи, до 4 слоёв, 4 пресета ([README clouds](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md)). FPS: iPhone 13 36–53 (Low), MacBook M3 Max 92–95 (High), GeForce 4090 60 (Ultra). **Вида из космоса нет** (в планах) ([README clouds](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md)).
- **Вывод для Cascade:** лучшая готовая атмосфера для three.js, лицензия подходит. Риски: ECEF + WGS84 (у нас вымышленная планета и камера-относительная отрисовка), облака не работают с орбиты, библиотека тянет `postprocessing`. Взять её можно, если получится поставить нашу планету в начало координат ECEF и задать сферу нашего радиуса — это проверка на 1–2 дня, пока не делал.

### 2.2 Другие шейдеры
- **wwwtyro/glsl-atmosphere:** одна GLSL-функция `atmosphere(...)` (Рэлей + Ми), Unlicense; пример стоит на 1 км над поверхностью, про космос не сказано ([GitHub](https://github.com/wwwtyro/glsl-atmosphere)). Хороша как учебный пример, для орбиты не готова.
- **CesiumJS:** Нишита, однократное рассеяние «ради производительности в вебе»; небо из космоса — на эллипсоиде чуть больше глобуса ([Cesium](https://cesium.com/blog/2022/05/26/improved-atmosphere-in-cesiumjs/)).
- **Объёмный свет на WebGPU в three.js (Usnul, ноябрь 2025):** froxel-сетка 128×128×64, «меньше 1 мс даже на железе 10-летней давности», затем шейдинг почти бесплатный; автор считает пост-процессный марш из примера `webgpu_volume_lighting` дороже и грубее ([three.js forum](https://discourse.threejs.org/t/volumetric-lighting-in-webgpu/87959)). Ориентир на «потом».

---

## 3. Солнце, экспозиция, тон-маппинг, bloom, блики

### 3.1 Физические единицы и экспозиция
- Формула: EV100 = log₂(8·L), то есть L = 0,125·2^EV100 кд/м² (K = 12,5); EV 15 ≈ 4096 кд/м² ([Wikipedia: Exposure value](https://en.wikipedia.org/wiki/Exposure_value)).
- Типичные EV100: яркое солнце/снег 16, обычная сцена на солнце 15, пасмурно 12, ночная улица 7–8, интерьер 5–7, пейзаж под полной Луной −3…−2, Млечный Путь (центр галактики) −11…−9 ([Wikipedia](https://en.wikipedia.org/wiki/Exposure_value)).
- Освещённость от Солнца у земли — «выше 100 000 люкс»; солнце в Frostbite для бликов на гладких поверхностях — ориентированный диск, а не точка ([Frostbite PBR 2014](https://blog.selfshadow.com/publications/s2014-shading-course/frostbite/s2014_pbs_frostbite_slides.pdf)).
- **Вывод (мой):** между дневной сценой (EV≈15) и звёздами (EV≈−10) — около 25 ступеней. Если экспозиция честная, звёзд на освещённой стороне планеты и рядом с Солнцем не видно — так и на фото МКС (`nasa-iss013-top-of-atmosphere.jpg`: космос чёрный). Нужно дизайнерское решение: либо реализм (звёзды появляются только в тени планеты / когда отвернулся от Солнца), либо мягкий «художественный» подъём звёзд.
- **Автоэкспозиция (как в движках):** Unreal — EV100; гистограмма отбрасывает пиксели вне диапазона 10–90 %; скорость Speed Up/Down в ступенях в секунду, линейно вдали от цели и экспоненциально в пределах 1,5 ступени; маска с весом центра, чтобы яркий объект на краю не дёргал экспозицию ([Hable, Epic, 2020](https://www.unrealengine.com/tech-blog/how-epic-games-is-handling-auto-exposure-in-4-25)). Unity — то же: гистограмма с отсечками, min/max EV, отдельные скорости в светлое и тёмное, нужен compute-шейдер ([Unity](https://docs.unity3d.com/Packages/com.unity.postprocessing@3.4/manual/Auto-Exposure.html)).
- **Elite Dangerous (наблюдения игроков, не официально):** фон из звёзд и Млечного Пути тускнеет рядом со звездой и проявляется вдали от неё — как адаптация глаза ([форум Frontier](https://forums.frontier.co.uk/threads/skybox-rendering.237779)). Официального описания рендера неба Elite я не нашёл; интервью ведущего рендер-программиста Frontier рассказывает только про генерацию галактики (реальные звёзды Hipparcos и Gliese как основа) ([80.lv, 2018](https://80.lv/articles/generating-the-universe-in-elite-dangerous/)).
- **В WebGL2 без compute (мой вывод):** средняя логарифмическая яркость через цепочку мипов до 1×1, затем «пинг-понг» 1×1 текстуры с плавным сдвигом по формуле Hable — дёшево (доли мс).

### 3.2 Тон-маппинг в three.js r186
- Константы: NoToneMapping, Linear, Reinhard, Cineon, ACESFilmic, AgX, Neutral (стандарт Khronos 3D Commerce), Custom ([three.js docs](https://threejs.org/docs/pages/global.html)).
- ACES: контрастный, затемняет; на больших яркостях смещает оттенки — оранжевое становится жёлтым, вода уходит в циан. AgX: нейтральный, меньше сдвигает оттенки, хорошая основа для цветокоррекции. Neutral: для точных цветов (товары, UI). Все дешёвые ([three.js forum, 2024–2025](https://discourse.threejs.org/t/tone-mapping-overview/75204)).
- **Для Cascade:** AgX — закаты и солнце из космоса не уйдут в «жёлто-циановую» гамму ACES.

### 3.3 Bloom (свечение)
- **Call of Duty: AW (Jimenez, 28.08.2014):** пирамида мипов: даунсэмпл, апсэмпл с фильтром-палаткой 3×3 и радиусом в UV; против «светлячков» — вес 1/(1+luma); без порога, bloom подмешивается с весом ≈0,04, светится только очень яркое ([iryoku.com](https://iryoku.com/?p=1707)).
- **Разбор LearnOpenGL (A. Christensen):** 13-точечный даунсэмпл, апсэмпл 3×3, Karis average на первом шаге, смешивание вместо порога; на порядок быстрее большого гаусса ([LearnOpenGL](https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom)).
- **three.js:** `UnrealBloomPass` — цепочка мипов с разным радиусом, параметры strength/radius/threshold, тон-маппинг должен быть включён ([docs](https://threejs.org/docs/pages/UnrealBloomPass.html)); `BloomNode` для TSL/WebGPU, есть селективный bloom через MRT-канал emissive ([docs](https://threejs.org/docs/pages/BloomNode.html)).
- **pmndrs/postprocessing:** лицензия Zlib; `EffectPass` склеивает эффекты в один проход, полноэкранный треугольник ([README](https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/README.md)); `BloomEffect` по умолчанию с `mipmapBlur: true`, 8 уровней, радиус 0,85, порог яркости 1,0 ([API](https://pmndrs.github.io/postprocessing/public/docs/class/src/effects/BloomEffect.js~BloomEffect.html)). Takram всё равно требует эту библиотеку.
- **Для Cascade:** mip-bloom в HDR с малой силой — солнце, огни города ночью, двигатели. Оценка цены на 1080p: ~0,3–0,6 мс на GTX 1660 (мой вывод: 6–8 маленьких проходов; источники мс для этого железа не дают).

### 3.4 Блики объектива (lens flare)
- **Спрайтовые (three.js `Lensflare`):** спрайты вдоль линии «источник → центр экрана». Проверка перекрытия: копия 16×16 пикселей кадра, рисуется пурпурный квадрат с тестом глубины, снова копия, восстановление фона, 9 выборок в шейдере; 2 копии кадра + 2 лишних draw call на источник; только WebGLRenderer, для WebGPU — `LensflareMesh` ([docs](https://threejs.org/docs/pages/Lensflare.html), [исходник](https://github.com/mrdoob/three.js/blob/master/examples/jsm/objects/Lensflare.js)). Риск для нас (мой вывод): квадрат-проба должен писать ту же логарифмическую глубину, что и сцена, иначе проверка ошибётся.
- **Экранные (John Chapman):** берётся уменьшенная яркая часть кадра (можно от bloom), «призраки» отражением через центр, гало, хроматическая аберрация, размытие, грязь на стекле и starburst. Дёшево, перекрытие учитывается само; но только источники на экране; автор советует применять очень умеренно, а для «главного» солнца оставлять спрайты ([Chapman](https://john-chapman.github.io/2017/11/05/pseudo-lens-flare.html)).
- **Для Cascade (мой вывод):** солнце — спрайтовый блик со своей проверкой: (а) луч камера→Солнце против шара планеты и Луны аналитически на CPU в f64; (б) одна выборка глубины из кадра в точке солнца для кораблей и станции. В кабине — грязь на стекле фонаря как в SC-стиле. Экранные «призраки» — позже, по желанию.

---

## 4. Звёзды и Млечный Путь

- **Каталоги:** Yale Bright Star Catalog v5 — 9096 звёзд (так делает takram) ([README](https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md)). HYG v4.2 (2025): почти 120 000 звёзд, 14 МБ CSV, из Hipparcos + Yale + Gliese, лицензия CC BY-SA 4.0 (старая v3.7 — CC BY-SA 2.5) ([astronexus](https://www.astronexus.com/hyg/964)). ATHYG (+ весь Tycho-2) — репозиторий на GitHub в архиве с 14.02.2025, переехал на Codeberg ([GitHub](https://github.com/astronexus/ATHYG-Database)). Внимание: CC BY-SA — «share-alike» на производную базу данных; для игры достаточно указать авторство и выкладывать производный файл звёзд под той же лицензией (мой вывод, юридически не проверено).
- **Яркость из звёздной величины:** поток ∝ 10^(−0,4·m) (закон Погсона — общеизвестно; источника, который я открыл, на эту формулу нет). Gaia Sky переводит величину в «псевдо-размер» через корень и степень «brightness power», признавая, что это не строго физично, зато выглядит хорошо; точки (GL_POINTS) быстрее, билборды гибче ([Gaia Sky docs](https://gaia.ari.uni-heidelberg.de/gaiasky/docs/3.7.3/Star-rendering.html)).
- **Звёзды меньше пикселя (EG 2025, Schneegans и др.):** яркость звезды распределяется по пикселю с учётом его телесного угла, плюс перцептивный фильтр «glare»; 50 млн звёзд Gaia (22 млн в кадре) — около 8 мс в 4K на RTX 4070 Super; код в CosmoScout VR ([Uni Weimar](https://www.uni-weimar.de/de/medien/professuren/medieninformatik/vr/research/real-time-rendering/smaller-than-pixels-rendering-millions-of-stars-in-real-tim/)). Для нас столько не нужно — это ориентир, как не дать звёздам мерцать при движении камеры.
- **Форум gamedev 2013:** кубкарта плохо держит яркие звёзды (bloom перекрывается объектами), предлагают точечные спрайты; для суммы тусклых звёзд нужен float-буфер ([gamedev.net](https://www.gamedev.net/forums/topic/637608-techniques-to-create-best-possible-star-fields/5024593/)).
- **Фон Млечного Пути:** NASA SVS «Deep Star Maps 2020» — ~1,7 млрд звёзд (Hipparcos-2, Tycho-2, Gaia DR2), равнопромежуточная проекция в небесных или галактических координатах, OpenEXR half-float от 4k (4096×2048, 34,3 МБ) до 64k (3,8 ГБ), есть отдельный слой Млечного Пути без ярких звёзд; подпись «NASA/Goddard Space Flight Center Scientific Visualization Studio», Gaia DR2 — ESA/Gaia/DPAC; явной лицензии на странице нет, ссылка на правила NASA ([NASA SVS](https://svs.gsfc.nasa.gov/4851)). ESA «Gaia's sky in colour» (2018) — CC BY-SA 3.0 IGO или стандартная лицензия ESA ([ESA](https://www.esa.int/media/gaia-s-sky-in-colour)).
- **Для Cascade (мой вывод):** слой 1 — HDR-панорама Млечного Пути (слой SVS без ярких звёзд, 4k–8k EXR → кубкарта RGBM/half-float), слой 2 — 5–10 тыс. ярких звёзд точками с яркостью из величины и цветом из B−V, чтобы они были резкими и правильно «блумились». Небо у нас вымышленное — каталог можно повернуть произвольно, чтобы не было узнаваемых земных созвездий (или оставить — решение по дизайну).

---

## 5. Луна без атмосферы

- **Терминатор и небо:** атмосферы нет → небо чёрное даже днём, тени жёсткие, нет воздушной перспективы (вывод из моделей выше: без рассеяния нет in-scattering).
- **BRDF реголита:** Hapke точнее, но дороже; Hapke–Lommel–Seeliger дешевле; оба дают «эффект оппозиции» (яркий всплеск, когда Солнце за спиной) и отсутствие потемнения к краю диска ([Univ. Colorado / NASA Ames](https://www.colorado.edu/ness/sites/default/files/attached-files/efficient_photometric_models_of_the_lunar_regolith_for_virtual_reality_simulation.pdf)). Для игры (мой вывод): Lommel–Seeliger + простой множитель оппозиции — пара строк в шейдере, отличает Луну от «пластиковой» Ламберт-сферы.
- **Пепельный свет (earthshine):** с Луны Земля бывает яркостью до −17,7 звёздной величины; ночь на Луне под «полной Землёй» примерно в 43 (иногда 55) раз светлее ночи на Земле под полной Луной; на поверхность приходит ~0,15 Вт/м², около 0,01 % прямого солнца ([Wikipedia: Earthlight](https://en.wikipedia.org/wiki/Earthlight)). Альбедо Земли ≈0,3, Луны ≈0,12; Земля с Луны примерно в 100 раз ярче полной Луны с Земли ([timeanddate](https://www.timeanddate.com/astronomy/earthshine.html)).
- **Для Cascade (мой вывод):** второй направленный свет от планеты на Луну/пояс/станцию с силой ∝ фаза планеты × альбедо 0,3; на ночной стороне Луны это главный свет — даёт видимый рельеф вместо чёрной дыры. В Unreal для этого есть индекс света 1 (Луна) ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)); takram 0.19 добавил предварительный «лунный свет» ([CHANGELOG](https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md)).
- **Тень планеты (затмения):** UE отбрасывает тень атмосферы на соседние луны через попиксельное пропускание ([UE docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine)); есть статья EG 2025 «Physically Based Real-Time Rendering of Eclipses» (нашёл поиском, не открывал).

---

## 6. Как это делают игры (что удалось подтвердить)

| Игра / движок | Атмосфера | Что подтверждено |
|---|---|---|
| Unreal Engine / Fortnite | Hillaire 2020 | 4 таблицы, ~1 мс на iPhone 6s за небо в Fortnite ([статья](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)) |
| KSP2 | Bruneton (предрасчёт) | Рэлей+Ми+озон; артефакты горизонта лечили точностью; облака: 5,45 мс низкое разрешение на RTX 2080 Super, 1440p, апскейл сэкономил 2–4 мс ([KSP2 #22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)); переход дальнего меша планеты в процедурный — кросс-фейд дизерингом ([KSP2 #12](https://www.kerbalspaceprogram.com:443/news/dev-diaries-developer-insights-12-planet-tech)) |
| SpaceEngine | Bruneton (с 2010, до этого O'Neil) | [блог 2010](https://spaceengine.org/news/blog100301/) |
| Star Citizen | своя (Gen12) | в отчёте июнь 2022: перенос атмосферы и объёмных облаков на новый рендерер, переделка «scattering queries», стриминг свойств планет для атмосферы и облаков ([SC Monthly Report June 2022](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022)). Технических деталей метода в открытых мной источниках нет; сайт RSI закрыт сетью этой сессии |
| Elite Dangerous | не описано публично (в открытых источниках) | фон звёзд — реальная галактика, яркость фона зависит от близости к звезде (наблюдения игроков) ([форум](https://forums.frontier.co.uk/threads/skybox-rendering.237779), [80.lv](https://80.lv/articles/generating-the-universe-in-elite-dangerous/)) |
| CesiumJS | Nishita, однократное | [Cesium 2022](https://cesium.com/blog/2022/05/26/improved-atmosphere-in-cesiumjs/) |

---

## 7. Сводная таблица техник

Цены «мс» — из источников, на указанном железе; «оценка» — мой пересчёт на GTX 1660 @1080p (не проверено).

| Техника | Что даёт | Цена | Сложность (1 программист) | Код + лицензия | Кто использует |
|---|---|---|---|---|---|
| Preetham / Hosek–Wilkie | купол дневного неба у земли | почти 0 | 0,5 дня (готовый `Sky` в three.js) | three.js MIT; H-W — лицензия не указана на странице | three.js Sky/SkyMesh |
| O'Neil (GPU Gems 2) | небо и земля из космоса и из атмосферы, однократное рассеяние | очень дёшево (~60 оп./вершину) | 3–5 дней | код книги (лицензию не проверял) | ранний SpaceEngine |
| Nishita лучевой марш (Lague, Cesium) | правильная форма лимба, закаты; однократное | зависит от шагов; оценка 0,5–2 мс на 1080p | 1 неделя | glsl-atmosphere — Unlicense; Lague-порт — MIT | CesiumJS |
| Bruneton 2008/2017 | многократное рассеяние, озон, земля–космос | рендер 0,22 мс (GTX 1080, 720p), пересчёт таблиц ~250 мс | готовое: 2–4 дня через takram; своё — 2–3 недели | Bruneton 2017 (BSD по заданию, не подтверждено); takram MIT | KSP2, SpaceEngine, takram |
| **Hillaire 2020** | всё выше + меняется на лету, маленькие планеты, масштабируется до мобильных | 0,31 мс день / 0,5 мс космос (GTX 1080, 720p); оценка 0,6–1,2 мс на GTX 1660 @1080p | 1,5–3 недели (4 таблицы + 2 режима + перспектива) | sebh MIT (HLSL), WebGPU-порт MIT | Unreal, Fortnite, Astrolith |
| Воздушная перспектива froxel 32³ | дымка на городе, рельефе, станции в небе | 0,04 мс (GTX 1080) | входит в Hillaire; в WebGL2 3D-текстура заполняется послойно | там же | Unreal |
| Объёмные облака (takram) | облака, лучи, тени облаков | 60 FPS на 4090 Ultra; с орбиты не работают | готовое 2–3 дня; из космоса — своя работа, недели | MIT | takram; KSP2 своё |
| HDR + EV100 + автоэкспозиция | правильные день/ночь/космос | доли мс | 2–4 дня | своё | UE, Unity |
| AgX тон-маппинг | без сдвига оттенков на ярком | ~0 | часы | three.js MIT | — |
| Mip-bloom (CoD AW) | свечение солнца и огней | оценка 0,3–0,6 мс | 1–2 дня (готовое) | pmndrs Zlib; three.js MIT | CoD AW, UE |
| Спрайтовый блик + проверка | «солнечный» блик | 2 копии кадра на источник (three.js) | 1–2 дня | three.js MIT | везде |
| Экранные блики (Chapman) | призраки и гало от любых ярких точек | дёшево (низкое разрешение) | 2–3 дня | статья, код-фрагменты | Gaia Sky (класс PseudoLensFlare — найден поиском) |
| Звёзды точками из каталога | резкие звёзды правильной яркости | оценка <0,1 мс для 10 тыс. | 1–2 дня | YBSC; HYG CC BY-SA 4.0 | takram, Gaia Sky |
| Панорама Млечного Пути | фон галактики | одна выборка кубкарты | 1 день | NASA SVS (подпись, правила NASA); ESA CC BY-SA 3.0 IGO | — |
| Луна: Lommel–Seeliger + earthshine | «настоящая» Луна, видна ночная сторона | ~0 | 1 день | своё | NASA-симуляторы (Hapke) |

---

## 8. Рекомендация для Cascade

### 8.1 Сейчас — первый прототип «взлёт из города → станция над головой → квантовый прыжок к Луне»

1. **HDR-конвейер (2–3 дня).** Рендер в HalfFloat-цель, свет в физических единицах (солнце ~100 000 лк), экспозиция в EV100 с автоподстройкой по средней логарифмической яркости (мипы до 1×1, скорости в ступенях/с, пределы min/max EV, вес центра экрана) — по образцу Unreal ([Hable 2020](https://www.unrealengine.com/tech-blog/how-epic-games-is-handling-auto-exposure-in-4-25)). Тон-маппинг AgX ([three.js](https://threejs.org/docs/pages/global.html), [обзор](https://discourse.threejs.org/t/tone-mapping-overview/75204)).
2. **Атмосфера по Хиллеру (1,5–3 недели, главная работа).** В GLSL под WebGL2: Transmittance 256×64, Multiple scattering 32×32, Sky-View 200×100, воздушная перспектива 32×32×32 (или проще, как Astrolith, — марш по глубине). Режим «на планете»: Sky-View + перспектива. Режим «в космосе»: попиксельный марш только по пикселям, где луч пересекает шар атмосферы. Опорный код: `sebh/UnrealEngineSkyAtmosphere` (MIT) и WebGPU-порт (MIT). Важно для нас: всё считается в системе «центр планеты», а камера-относительный f32 сохраняется — передаём в шейдер положение камеры относительно центра планеты в км (f64 → f32 после вычитания, на CPU). Логарифмическую глубину раскодировать в дистанцию для перспективы.
   - **Короткий путь (2–4 дня):** сначала попробовать `@takram/three-atmosphere` (MIT), если удастся задать сферу нашего радиуса и центр планеты как начало ECEF. Если нет — сразу своя реализация.
3. **Свет на объектах.** Солнце — DirectionalLight с цветом из таблицы пропускания в точке камеры (красное на закате, белое на орбите); рассеянный свет — из Sky-View в простой зонд (SH или маленькая кубкарта, раз в несколько кадров). Станция у терминатора будет розоветь сама.
4. **Звёзды и Млечный Путь (2–3 дня).** Yale BSC (9096 звёзд) или верх HYG v4.2 (CC BY-SA 4.0, указать авторство) точками в HDR, яркость ∝ 10^(−0,4m), цвет из B−V; фон — слой Млечного Пути из NASA SVS Deep Star Maps 2020 (4k/8k EXR, подпись NASA/GSFC SVS). Небо гасится атмосферой (умножить на пропускание) и экспозицией.
5. **Bloom (1 день):** `postprocessing` (Zlib) `BloomEffect` с mipmapBlur, малая интенсивность, порог около 1,0 в единицах после экспозиции — или `UnrealBloomPass`.
6. **Блик солнца (1–2 дня):** 3–5 спрайтов вдоль оси через центр; перекрытие — аналитически против планеты и Луны (f64 на CPU) + одна выборка глубины для кораблей/станции. Не брать готовый `Lensflare` без проверки с логарифмической глубиной.
7. **Луна (1 день):** без атмосферы, Lommel–Seeliger + множитель оппозиции, второй свет от планеты (earthshine) по фазе; на ночной стороне Луны пояс астероидов и станция тоже получают этот свет.
8. **Бюджет (оценка, проверить на GTX 1660 @1080p):** атмосфера 0,6–1,2 мс + bloom 0,3–0,6 + экспозиция и тон-маппинг 0,1–0,2 + звёзды 0,1 ≈ 1,2–2,1 мс из 16,6 мс.

### 8.2 Потом
- **Облака** с видом из космоса (в браузерных библиотеках этого нет: takram — в планах) — отдельное исследование вместе с темой «облака и океан» ПВ-038.
- **Тени гор и облаков в атмосфере / лучи** — +до 1 мс при 32 шагах ([Hillaire 2020](https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf)); у takram 0.19 есть эпиполярные тени в WebGPU-ветке ([CHANGELOG](https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md)).
- **Экранные блики Чепмена** и грязь на стекле кабины.
- **WebGPURenderer + TSL:** даст compute для гистограммы экспозиции и froxel-объёма (как у Usnul — <1 мс); takram уже перешёл туда, `BloomNode` и `LensflareMesh` есть. Переход сейчас не нужен, но шейдеры атмосферы стоит писать так, чтобы их было легко переложить в TSL.
- **Затмения** (тень планеты на Луне и станции, тень Луны на планете).

---

## 9. Что не удалось проверить

- PDF Frostbite 2016 (небо и облака) и Frostbite PBR 2014 «course notes» не открылись (ошибка сайта) — цифр Frostbite нет.
- `WEBGPU.md` takram не открылся.
- Лимит веб-поиска на этот ход закончился: не нашёл спецификацию Khronos PBR Neutral, мод Scatterer для KSP1, официальные материалы Star Citizen и Elite про небо и экспозицию. Можно продолжить отдельным запросом.
- Лицензия Bruneton 2017 (по заданию — BSD) на открытой странице не указана.
- Картинки с NVIDIA, Bruneton, NASA SVS, ESA, gamedev.net, RSI не скачались — эти хосты закрыты сетью сессии.

---

## 10. Источники (все открыты 2026-12-20)

| Название | Автор | Дата | Открыт | URL |
|---|---|---|---|---|
| A Scalable and Production Ready Sky and Atmosphere Rendering Technique (EGSR) | S. Hillaire (Epic) | 2020 | 2026-12-20 | https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf |
| Слайды SIGGRAPH 2020 Physically Based Shading course | S. Hillaire | 2020 | 2026-12-20 | https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf |
| UnrealEngineSkyAtmosphere (репозиторий) | sebh | 2020 | 2026-12-20 | https://github.com/sebh/UnrealEngineSkyAtmosphere |
| ecosyste.ms: лицензия UnrealEngineSkyAtmosphere | — | — | 2026-12-20 | https://awesome.ecosyste.ms/projects/github.com%2Fsebh%2FUnrealEngineSkyAtmosphere |
| Sky Atmosphere Component in Unreal Engine | Epic Games | UE 5.x | 2026-12-20 | https://dev.epicgames.com/documentation/en-us/unreal-engine/sky-atmosphere-component-in-unreal-engine |
| Precomputed Atmospheric Scattering: a New Implementation | E. Bruneton | 2017 | 2026-12-20 | https://ebruneton.github.io/precomputed_atmospheric_scattering |
| GPU Gems 2, гл. 16 Accurate Atmospheric Scattering | S. O'Neil | 2005 | 2026-12-20 | https://developer.nvidia.com/gpugems/GPUGems2/gpugems2_chapter16.html |
| Simulating the Colors of the Sky | Scratchapixel | — | 2026-12-20 | https://scratchapixel.com/lessons/procedural-generation-virtual-worlds/simulating-sky/simulating-colors-of-the-sky.html |
| A Practical Analytic Model for Daylight | Preetham, Shirley, Smits | 1999 | 2026-12-20 | https://courses.cs.duke.edu/fall01/cps124/resources/p91-preetham.pdf |
| An Analytic Model for Full Spectral Sky-Dome Radiance (preprint) | Hosek, Wilkie | 2012 | 2026-12-20 | https://cgg.mff.cuni.cz/projects/SkylightModelling/HosekWilkie_SkylightModel_SIGGRAPH2012_Preprint.pdf |
| The Sky Dome Appearance Project | Charles Univ. | 2012–2013 | 2026-12-20 | https://cgg.mff.cuni.cz/projects/SkylightModelling/ |
| Physically Based Sky, Atmosphere & Cloud Rendering (страница доклада) | S. Hillaire (EA/Frostbite) | 2016 | 2026-12-20 | https://www.ea.com/frostbite/news/physically-based-sky-atmosphere-and-cloud-rendering |
| Moving Frostbite to PBR (слайды) | S. Lagarde, C. de Rousiers | 2014 | 2026-12-20 | https://blog.selfshadow.com/publications/s2014-shading-course/frostbite/s2014_pbs_frostbite_slides.pdf |
| Coding Adventure: Atmosphere (страница видео) | S. Lague | 22.08.2020 | 2026-12-20 | https://rosetta.to/u/sebastianlague/coding-adventure-atmosphere |
| URP-Atmosphere | sinnwrig | — | 2026-12-20 | https://www.github.com/sinnwrig/URP-Atmosphere |
| @takram/three-atmosphere README 0.18 | Takram | 2026 | 2026-12-20 | https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md |
| @takram/three-atmosphere CHANGELOG 0.19.1 | Takram | 2025–2026 | 2026-12-20 | https://app.unpkg.com/@takram/three-atmosphere@0.19.1/files/CHANGELOG.md |
| AtmosphereLUTTexturesWebGL.ts | Takram | 2026 | 2026-12-20 | https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.19.1/src/webgpu/AtmosphereLUTTexturesWebGL.ts |
| @takram/three-clouds README 0.7.4 | Takram | 2025–2026 | 2026-12-20 | https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md |
| three-geospatial (репозиторий) | Takram | — | 2026-12-20 | https://github.com/takram-design-engineering/three-geospatial |
| webgpu-sky-atmosphere (карточка) | jolifantobambla | 2025 | 2026-12-20 | https://awesome.ecosyste.ms/projects/github.com%2Fjolifantobambla%2Fwebgpu-sky-atmosphere |
| glsl-atmosphere | wwwtyro | — | 2026-12-20 | https://github.com/wwwtyro/glsl-atmosphere |
| Improved Atmosphere in CesiumJS | Cesium | 26.05.2022 | 2026-12-20 | https://cesium.com/blog/2022/05/26/improved-atmosphere-in-cesiumjs/ |
| Planet Rendering: Atmosphere (Astrolith) | Aressera | 18.10.2023 | 2026-12-20 | https://gamedev.net/blogs/entry/2276727-planet-rendering-atmosphere |
| Volumetric lighting in WebGPU | Usnul | 06.11.2025 | 2026-12-20 | https://discourse.threejs.org/t/volumetric-lighting-in-webgpu/87959 |
| three.js SkyMesh | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/SkyMesh.html |
| three.js Global constants (tone mapping) | three.js | r186+ | 2026-12-20 | https://threejs.org/docs/pages/global.html |
| Tone Mapping Overview | Usnul, donmccurdy и др. | 15.12.2024–2025 | 2026-12-20 | https://discourse.threejs.org/t/tone-mapping-overview/75204 |
| three.js UnrealBloomPass | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/UnrealBloomPass.html |
| three.js BloomNode | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/BloomNode.html |
| three.js Lensflare (документация) | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/Lensflare.html |
| three.js Lensflare.js (исходник) | three.js | master | 2026-12-20 | https://github.com/mrdoob/three.js/blob/master/examples/jsm/objects/Lensflare.js |
| postprocessing README 6.39.6 | pmndrs | 2026 | 2026-12-20 | https://cdn.jsdelivr.net/npm/postprocessing@6.39.6/README.md |
| postprocessing BloomEffect API | pmndrs | — | 2026-12-20 | https://pmndrs.github.io/postprocessing/public/docs/class/src/effects/BloomEffect.js~BloomEffect.html |
| Next Generation Post Processing in CoD: AW | J. Jimenez | 28.08.2014 | 2026-12-20 | https://iryoku.com/?p=1707 |
| Physically Based Bloom | A. Christensen (LearnOpenGL) | 2022 | 2026-12-20 | https://learnopengl.com/Guest-Articles/2022/Phys.-Based-Bloom |
| Screen Space Lens Flare | J. Chapman | 05.11.2017 | 2026-12-20 | https://john-chapman.github.io/2017/11/05/pseudo-lens-flare.html |
| How Epic Games is handling auto exposure in 4.25 | J. Hable | 03.03.2020 | 2026-12-20 | https://www.unrealengine.com/tech-blog/how-epic-games-is-handling-auto-exposure-in-4-25 |
| Unity Post Processing: Auto Exposure | Unity | v3.4 | 2026-12-20 | https://docs.unity3d.com/Packages/com.unity.postprocessing@3.4/manual/Auto-Exposure.html |
| Exposure value | Wikipedia | — | 2026-12-20 | https://en.wikipedia.org/wiki/Exposure_value |
| Physical Lighting Quantities: Tying Both Ends | Colour Developers | 01.04.2020 | 2026-12-20 | https://colour-science.org/posts/physical-lighting-quantities-tying-both-ends |
| HYG Database | astronexus | v4.2, 2025 | 2026-12-20 | https://www.astronexus.com/hyg/964 |
| ATHYG-Database | astronexus | архив 14.02.2025 | 2026-12-20 | https://github.com/astronexus/ATHYG-Database |
| Deep Star Maps 2020 | NASA GSFC SVS | 2020 | 2026-12-20 | https://svs.gsfc.nasa.gov/4851 |
| Gaia's sky in colour | ESA/Gaia/DPAC | 25.04.2018 | 2026-12-20 | https://www.esa.int/media/gaia-s-sky-in-colour |
| Gaia Sky: Star rendering | A. Sagristà Sellés | 3.7.3 | 2026-12-20 | https://gaia.ari.uni-heidelberg.de/gaiasky/docs/3.7.3/Star-rendering.html |
| Smaller than Pixels: Rendering Millions of Stars in Real-Time | Schneegans, Kreskowski, Gerndt | 2025 | 2026-12-20 | https://www.uni-weimar.de/de/medien/professuren/medieninformatik/vr/research/real-time-rendering/smaller-than-pixels-rendering-millions-of-stars-in-real-tim/ |
| Techniques to create best possible star fields (форум) | gamedev.net | 2013 | 2026-12-20 | https://www.gamedev.net/forums/topic/637608-techniques-to-create-best-possible-star-fields/5024593/ |
| Efficient photometric models of the lunar regolith for VR simulation | Menon, Walker, Szafir, Fong, Burns | — | 2026-12-20 | https://www.colorado.edu/ness/sites/default/files/attached-files/efficient_photometric_models_of_the_lunar_regolith_for_virtual_reality_simulation.pdf |
| Earthlight (astronomy) | Wikipedia | — | 2026-12-20 | https://en.wikipedia.org/wiki/Earthlight |
| Earthshine | timeanddate.com | — | 2026-12-20 | https://www.timeanddate.com/astronomy/earthshine.html |
| KSP2 Developer Insights #22: Sky's the Limit | Ghassen (blackrack) | не указана | 2026-12-20 | https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit |
| KSP2 Developer Insights #12: Planet Tech | E. DeFelice | не указана | 2026-12-20 | https://www.kerbalspaceprogram.com:443/news/dev-diaries-developer-insights-12-planet-tech |
| SpaceEngine blog 01.03.2010 | SpaceEngine (автор не указан в выдержке) | 01.03.2010 | 2026-12-20 | https://spaceengine.org/news/blog100301/ |
| Star Citizen Monthly Report — June 2022 | Cloud Imperium (через starcitizen.tools) | 2022 | 2026-12-20 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022 |
| Generating the Universe in Elite: Dangerous | Doc Ross (Frontier), 80.lv | 05.04.2018 | 2026-12-20 | https://80.lv/articles/generating-the-universe-in-elite-dangerous/ |
| Skybox rendering? (форум) | Frontier forums | — | 2026-12-20 | https://forums.frontier.co.uk/threads/skybox-rendering.237779 |

Итого открыто: 57 страниц (в таблице), не открылись 3 (Frostbite 2016 PDF, Frostbite PBR 3.0 PDF, takram WEBGPU.md).
