> Копия в репозитории (ADR 0051): заметка исследования к ПВ-038 ([../../2026-12-20-planet-rendering.md](../../2026-12-20-planet-rendering.md)), Лёша не смотрел. Рабочая копия — папка проекта Claude `cascade/planets/research/`. Картинки в репозитории: [../../images/pv-038/space/](../../images/pv-038/space/CREDITS.md) (уменьшены до 1600 px; GIF переведён в PNG первого кадра).

# Космос целиком в браузере: масштаб, точность, стриминг, пояс астероидов, луна, станция и бюджет кадра

Исследование для Cascade (three.js 0.186.1 на WebGL2, ядро на Rust → WebAssembly, позиции f64 на CPU и отрисовка относительно камеры в f32, логарифмический буфер глубины, 3D‑картинка 1920×1080, цель — обычная видеокарта уровня GTX 1660 / RTX 3060 и ноутбуки).
Мир: планета радиусом ~1000 км, станция в нескольких сотнях км над городом, луна ~300 км без атмосферы, пояс астероидов со льдом у луны, станция пояса, квантовые прыжки 10–20 с (~6 667 км/с, ~111 км за кадр при 60 к/с) без экранов загрузки.

Дата: 2026-12-20. Каждая ссылка ниже — страница, которую я открыл сегодня. Где написано «расчёт» или «оценка» — это мои вычисления, а не цитата источника. Пометка: **решено агентом, Лёша не смотрел** — относится ко всем рекомендациям в разделе 7.

Ограничение этой сессии: лимит веб‑поиска на этот ход исчерпался к концу работы, поэтому два вопроса остались без отдельного поиска (технология NASA Eyes и разбор рендера колец у Frontier) — подробнее в разделе «Что не удалось найти».

Картинки: `/mnt/project-files/cascade/practices/images/ПВ-038/space/` и `CREDITS.md` там же.

---

## 1. Точность и глубина на масштабе планеты

### 1.1 Почему нужна отрисовка относительно камеры (floating origin / camera‑relative)

**Расчёт.** У float32 24 бита мантиссы, шаг представимых чисел около `d · 1.19·10⁻⁷`. На расстоянии 1 000 км от начала координат шаг ≈ 0.12 м, на 10 000 км ≈ 1.2 м, на 100 000 км (порядок расстояния планета–луна) ≈ 12 м. Значит, вершины корабля и кабины, посчитанные в мировых f32, будут «дрожать» уже над городом. У f64 на 100 000 км шаг ≈ 2·10⁻¹¹ м — с запасом. Схема Cascade (f64 на CPU → вычесть позицию камеры → f32 на GPU) — это ровно то, что делают все крупные движки:

- **Unity HDRP** включает camera‑relative rendering по умолчанию: перед всеми преобразованиями объекты и источники света сдвигаются на минус позицию камеры, камера ставится в 0, матрицы вида пересчитываются ([Unity HDRP, Camera Relative Rendering](https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.3/manual/Camera-Relative-Rendering.html)).
- **Unreal Engine 5 (Large World Coordinates)** хранит позиции в double на CPU, а в шейдерах работает в «translated world space» (относительно камеры) и рекомендует переходить туда как можно раньше; в шейдерах эмулирует double парой float (DoubleFloat), старый вариант — «плитка + смещение» с плиткой 256k ([UE5 LWC Rendering](https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-rendering-in-unreal-engine-5)).
- **Star Citizen** перевёл в 64 бита только физику и позиционирование, ИИ не трогали; Шон Трейси (2016): производительность от этого «если что, чуть хуже» ([GamersNexus, Sean Tracy, 30.09.2016](https://gamersnexus.net/gg/2622-star-citizen-sean-tracy-64bit-engine-tech-edge-blending)).
- **CesiumJS** (браузерный глобус) — «GPU RTE»: позиция передаётся в шейдер двумя vec3 (high + low) и вычитается из позиции камеры прямо на GPU, чтобы убрать дрожание ([Cesium, czm_translateRelativeToEye](https://cesium.com/downloads/cesiumjs/releases/b28/Documentation/czm_translateRelativeToEye.html)). Для Cascade это полезно для больших статичных мешей (кольцо пояса, планета целиком): их можно не пересчитывать на CPU каждый кадр.
- **KSP**: «плавающий центр» периодически сбрасывается, а Krakensbane при большой скорости переносит скорость корабля на «вселенную» ([форум KSP, 2014](https://forum.kerbalspaceprogram.com/topic/91108-how-does-ksp-work); [KSP API, Krakensbane](https://www.kerbalspaceprogram.com/ksp/api/class_krakensbane.html)). В **KSP2** вершины планеты генерируются на GPU сразу относительно плавающего центра, а не центра планеты, — иначе большие трансформации давали артефакты вблизи ([KSP2 Developer Insights #12 – Planet Tech](https://www.kerbalspaceprogram.com:443/news/dev-diaries-developer-insights-12-planet-tech)).
- Сама техника: Кристофер Торн, 2005; камера стоит в нуле, мир двигается вокруг; вариант «origin shift» — сдвиг рывком по порогу ([Wikipedia, Floating origin](https://en.wikipedia.org/wiki/Floating_origin)). В Godot‑сообществе советуют то же самое плюс «проецировать» далёкие объекты на маленькую сферу вокруг камеры ([форум Godot, 17.08.2026](https://forum.godotengine.org/t/galaxy-generation-how-to-render-extremely-far-away-objects/143114)).

**Вывод для Cascade:** текущая схема правильная. Важно соблюдать её везде: тени, частицы, пояс, огни станции, постэффекты, которые восстанавливают позицию из глубины.

### 1.2 Буфер глубины: логарифмический против reversed‑Z

- **Outerra (2012)**: обычный буфер глубины даёт ~4 порядка полезного диапазона; логарифмический — 9 порядков; 24‑битного логарифмического хватает на «космические» масштабы. Минусы: на длинных треугольниках у камеры нужна запись `gl_FragDepth` во фрагментном шейдере, а это выключает early‑z; замер — до −10 % FPS в сцене с объектами. Reversed float32 даёт ровную точность на всех 9 порядках без правки шейдеров ([Outerra, Maximizing depth buffer range and precision](https://outerra.blogspot.com/2012/11/maximizing-depth-buffer-range-and.html)).
- **NVIDIA / Натан Рид**: reversed‑Z с float‑буфером дал в его симуляции ноль ошибок сравнения глубины; бесконечная дальняя плоскость почти ни на что не влияет; в OpenGL диапазон [−1, 1] губит точность float, нужен clip control ([NVIDIA, Visualizing Depth Precision, 2021](https://developer.nvidia.com/blog/visualizing-depth-precision/); [Reed, Depth Precision Visualized, 2015](https://www.reedbeta.com/blog/depth-precision-visualized/)).
- **three.js r186**: `logarithmicDepthBuffer` использует `gl_FragDepth`, что «выключает Early Fragment Test и может снизить производительность»; `reversedDepthBuffer` требует расширение `EXT_clip_control` и описан как «более быстрый и точный вариант, чем логарифмический»; при включённом reversed логарифмический игнорируется ([three.js, WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html.md)). Имя опции сменилось с `reverseDepthBuffer` на `reversedDepthBuffer` в r179, путаница всплывала ещё в апреле 2026 ([форум three.js](https://discourse.threejs.org/t/reversedepthbuffer-works-instead-of-reverseddepthbuffer/90954)); в декабре 2025 обсуждали, что поддержка reversed в WebGL была доведена к r182 ([форум three.js, Reverse Z infinite projection](https://discourse.threejs.org/t/reverse-z-infinite-projection/88394)). В **WebGPURenderer** r184 при `reversedDepthBuffer` формат переключается на `depth32float`, улучшена проверка совместимости, TRAA научился работать с reversed/логарифмической глубиной ([release r184](https://newreleases.io/project/github/mrdoob/three.js/release/r184)).
- **Поддержка `EXT_clip_control`**: 94.76 % браузеров в выборке; Windows 99 %, macOS 98 %, iOS 99 %, Linux 87 %, Android 70 %; Chrome 95 %, Edge 99.6 %, Safari 98.7 %, **Firefox 85 %** ([web3dsurvey, EXT_clip_control](https://web3dsurvey.com/webgl/extensions/EXT_clip_control)).
- Оговорки reversed‑Z из обсуждения three.js: постэффекты вроде SSAO и восстановление фона могут ждать «обычную» глубину; каскадные тени и объёмные эффекты требуют конечной дальней плоскости ([форум three.js](https://discourse.threejs.org/t/reverse-z-infinite-projection/88394)).

### 1.3 Несколько фрустумов и «scaled space»

- **CesiumJS** раньше рисовал 3 фрустума (1–1 000 м, 1 км–1 000 км, 1 000 км–1 млн км) от дальнего к ближнему с очисткой глубины между ними; объекты на границе рисовались дважды (26 из 137 вызовов отрисовки). С версии 1.45 — гибрид: логарифмическая глубина + дополнительные фрустумы только когда нужно; вызовов стало 111 вместо 137 ([Cesium, Logarithmic Depth, 2018](https://cesium.com/blog/2018/05/24/logarithmic-depth/); [Cesium, Graphics Tech, 2015](https://cesium.com/blog/2015/05/14/graphics-tech-in-cesium/); [форум Cesium, 2018](https://community.cesium.com/t/high-precision-rendering-in-cesiumjs/6965)).
- **KSP «scaled space»** — далёкие тела рисуются уменьшенными моделями в отдельном слое; в открытых источниках этой сессии подтверждено только в виде описания игроков ([форум KSP](https://forum.kerbalspaceprogram.com/topic/91108-how-does-ksp-work)), в KSP2 далёкие планеты — обычные меши, вблизи — процедурная PQS с плавным переходом через dither ([KSP2 #12](https://www.kerbalspaceprogram.com:443/news/dev-diaries-developer-insights-12-planet-tech)).
- **Горизонтное отсечение (horizon culling)**: тайлы за горизонтом планеты отсекаются точкой‑«окклюди»; в обычных сценах Cesium это убирает ещё ~15 % тайлов ([Cesium, Horizon Culling, 2013](https://cesium.com/blog/2013/04/25/horizon-culling/)). Для Cascade: всё, что за планетой (луна, пояс, станция на другой стороне), можно не рисовать по тому же тесту.

**Расчёт для Cascade:** «scaled space» в отдельном проходе почти бесплатен в three.js: второй `scene`, своя камера с тем же поворотом, `autoClear = false`, очистка только глубины между проходами. Это страховка на случай, если reversed‑Z недоступен (Firefox/Android) и логарифмический буфер даёт мерцание на стыке «планета–кольцо–станция».

---

## 2. Стриминг и LOD на скорости квантового прыжка

**Расчёт.** 6 667 км/с = 111 км за кадр при 60 к/с. На такой скорости никакой поверхностный LOD (тайлы, деревья, астероиды ближнего слоя) подгружаться не успевает и не нужен: всё ближе ~1 000 км пролетает за 0.15 с. Значит, во время прыжка рисуется только «далёкий» мир, а работа стриминга — подготовить точку выхода.

Что делают другие:

- **Star Citizen**: стриминг контейнеров объектов (Object Container Streaming) — клиент держит только объекты рядом с игроком, уровень разбит на контейнеры, которые загружает и выгружает «Mega Map» ([starcitizen.tools, OCS](https://starcitizen.tools/Object_Container_Streaming)). В вопросах‑ответах о server meshing CIG признаёт, что локации «появлялись через минуты после квантового прыжка» из‑за очереди спавна на сервере; лечат параллельными очередями и тем, что репликационный слой кормит клиента и сервер одновременно; клиент стримит только то, что в радиусе видимости ([Server Meshing and Persistent Streaming Q&A](https://api.star-citizen.wiki/comm-links/18397)). Квантовый прыжок в 3.0 — разгон, «конусы цвета» перед кораблём, крейсерская скорость и торможение ([PC Gamer, 11.11.2017](https://www.pcgamer.com/au/dev-diary-shows-how-star-citizens-alpha-30-will-make-space-travel-more-hollywood)); перед прыжком — калибровка на цель и раскрутка, время которой зависит от дистанции ([starcitizen.tools, Quantum Travel](https://starcitizen.tools/Quantum_Travel)). **Вывод (мой):** у SC есть «окно» калибровка + раскрутка + полёт, когда цель уже известна.
- **Elite Dangerous**: «ведьмин» гиперпрыжок — церемония с туннелем ([PC Gamer, 27.03.2022](https://www.pcgamer.com/uk/great-moments-in-pc-gaming-jumping-to-hyperspace-in-elite-dangerous)); игроки на форуме Frontier прямо называют его «экраном загрузки» ([форум Frontier, Witchspace development](https://forums.frontier.co.uk/goto/post?id=7775624)) — подтверждения от разработчика в открытых источниках не нашёл.
- **Marvel's Spider‑Man 2**: иконка во время быстрого перемещения — это кнопка «удержать для подтверждения», а не замаскированная загрузка (Майк Фицджеральд, Insomniac, 2023) ([GamesRadar](https://www.gamesradar.com/au/fast-travel-in-marvels-spider-man-2-is-so-incredible-an-insomniac-dev-had-to-set-the-record-straight-for-confused-fans/)). Мысль для нас: даже очень быстрая загрузка выигрывает, если её не прятать, а превратить в действие игрока.
- **Sunset Overdrive** (Insomniac): мир — шестиугольные зоны, одновременно 10–11 зон в памяти; ошибки порядка загрузки ломали миссии ([Game Developer, 2015](https://gamedeveloper.com/design/how-insomniac-squeezed-last-gen-tech-to-build-the-open-world-i-sunset-overdrive-i-)).
- **No Man's Sky**: бесшовный переход космос → поверхность, конвейер генерации: воксели → полигонизация → текстуры → наполнение (GDC 2017, Иннес Маккендрик) ([GDC Vault](https://gdcvault.com/play/1024265/Continuous-World-Generation-in-No)).
- **Cosmos Journeyer** (браузер, Babylon.js): астероиды появляются постепенно чанками вокруг камеры, чтобы не было рывков; физические тела создаются только для ближних; формы коллайдеров заготовлены один раз (~10 масштабов на модель), потому что создание на лету через границу WASM/JS давало фризы ([форум Babylon.js, 2024](https://forum.babylonjs.com/t/cosmos-journeyer-the-infinite-procedural-universe-on-a-web-page/48362)).

**Что Cascade может готовить с момента выбора маршрута (расчёт/предложение):**
1. Выбор маяка → сразу известна точка выхода: грузить тайлы поверхности/пояса вокруг неё, меши и текстуры станции, компилировать шейдеры (`compileAsync` использует `KHR_parallel_shader_compile` — [three.js docs](https://threejs.org/docs/pages/WebGLRenderer.html.md)), заливать текстуры на GPU заранее (`initTexture`, там же).
2. Калибровка/раскрутка (несколько секунд) + 10–20 с полёта = 15–25 с бюджета на загрузку. Этого хватает с большим запасом для локальных ассетов.
3. Во время полёта рисовать только: небо со звёздами, планету и луну как далёкие тела, кольцо‑пояс как полосу, эффект туннеля (размытие по направлению, «конусы»). Ближний пояс, деревья и тени выключены.
4. Выход: торможение последние ~1–2 с, на них плавно включаются LOD поверхности (dither cross‑fade, как в KSP2).
5. Не доверять «прятанию»: если к выходу не загрузилось — продлить торможение, а не показывать пустоту.

---

## 3. Пояс астероидов, кольца, поверхность луны

### 3.1 Как делают другие
- **Star Citizen**: в техдемо StarEngine (ноябрь 2023) отдельным пунктом — «генерация и рендер больших поясов астероидов в реальном времени», плюс объёмные облака на газовых гигантах ([Overclock3D, 28.11.2023](https://overclock3d.net/?p=265778)). Пояс Aaron Halo — «плотный пояс» между Crusader и ArcCorp, на 1.56 а.е., один из самых ценных районов добычи ([starcitizen.tools, Stanton Belt Alpha](https://starcitizen.tools/Stanton_Belt_Alpha)). Скриншоты Aaron Halo и Yela есть в галерее вики ([Category:Yela images](https://starcitizen.tools/Category:Yela_images)), но хост картинок вики в этой сессии закрыт — скачать не удалось.
- **EVE Online (Apocrypha, 2009)**: астероиды — набор скульптурных «осколков», для каждого запечены нормали, AO и глубина; один шейдер даёт десятки видов из одних ассетов; руда видна в трещинах камня; 70+ стилей астероидов и льда ([EVE, Miners rejoice](https://www.eveonline.com/news/view/miners-rejoice)). **Это прямой рецепт для Cascade:** 6–10 базовых мешей + шейдер с параметрами вместо сотни моделей.
- **Elite Dangerous**: тени астероидов в кольцах убрали из‑за просадок FPS и нестабильности (ответ подписан «Zac», без даты) ([форум Frontier](https://forums.frontier.co.uk/goto/post?id=3404822)). Планеты — квадродерево на кубе, дальше определённого LOD — плоская геометрия с генерированными картами высот/нормалей и запечённым освещением патча (Doc Ross, 2018) ([80.lv](https://80.lv/articles/generating-the-universe-in-elite-dangerous/)); в Odyssey цель — чтобы рельеф читался издалека и последовательно уменьшался при приближении ([PC Gamer, 22.02.2021](https://www.pcgamer.com/heres-how-frontier-rebuilt-a-galaxys-worth-of-planets-for-elite-dangerous-odyssey)).
- **Everspace 2** (UE5): Lumen подчёркивает рельеф астероидов; главная проблема проекта — производительность, лечили в основном удалением лишних NPC‑кораблей на фоне и частотой тиков ([Unreal Engine tech blog, 06.05.2024](https://www.unrealengine.com/tech-blog/everspace-2-sets-a-course-for-the-future-through-unreal-engine-5)).
- **SpaceEngine** (2013): улучшенные текстуры колец и разнообразие цвета ([SpaceEngine blog](https://spaceengine.org/news/blog130303/)).
- **Пул вокруг игрока** (Unity, ModDB): фиксированный пул астероидов в радиусе отсечения; астероид, вылетевший за радиус, перерождается с другой стороны; показывается, только если попадает в объём поля; снижение радиуса 3000 → 1000 сильно подняло FPS; во второй версии — пыль и обломки ([ModDB, Asteroids, asteroids everywhere](https://www.moddb.com/features/asteroids-asteroids-everywhere)).

### 3.2 Браузерные примеры
- **«100K Procedural Rocks, Brutally Optimized»** (three.js, 02.02.2026): 8 базовых SDF‑форм, полигонизация marching cubes в нескольких разрешениях; 4 LOD (2 уровня marching cubes → икосаэдр‑импостор → бокс‑импостор); полное отсечение по фрустуму всех 100 000 каждый кадр (разбивка по кадрам давала «выскакивание» при быстром повороте); заливка в буфер только видимого среза; статичная карта теней, перерисовка при сдвиге камеры на 4+ единицы; 32 вызова отрисовки (8 форм × 4 LOD), автор заявляет время кадра < 1 мс, один комментатор видел 30 к/с. Лицензия не указана, есть CodePen ([форум three.js](https://discourse.threejs.org/t/100k-procedural-rocks-brutally-optimized/89578.md)).
- **Cosmos Journeyer** (Babylon.js, AGPL‑3.0): бесшовные перелёты между мирами, поверхности, растительность, поля астероидов; обычные инстансы (а не «thin instances»), чтобы каждый астероид вращался и работал плавающий центр ([GitHub](https://github.com/BarthPaleologue/CosmosJourneyer), [README](https://raw.githubusercontent.com/BarthPaleologue/CosmosJourneyer/main/README.md), [форум](https://forum.babylonjs.com/t/cosmos-journeyer-the-infinite-procedural-universe-on-a-web-page/48362)). AGPL — код брать нельзя (заразная лицензия для сетевой игры), только идеи.
- **Space Person** (three.js, 2026): адаптивное квадродерево LOD, атмосфера Рэлей+Ми, объёмные облака, отсечение по горизонту, dither по расстоянию против «выскакивания»; кастомный WebGL‑конвейер; исходников нет ([форум three.js](https://discourse.threejs.org/t/space-person-multiple-planets-clouds-biomes-flying-and-walking/90091.md)).

### 3.3 Процедурные камни и импосторы
- Шум на неявной поверхности (Locally Controlled Spot noise + Gabor), кратеры и валуны тем же ядром, меш любым разрешением через marching cubes, почти всё на GPU (Бременский университет, 2017–2020) ([CGVR Bremen](https://cgvr.cs.uni-bremen.de/research/procedural_asteroid/)). Для нас тяжеловато; проще — икосфера + шум + «срезы» (как в 100K rocks).
- Октаэдрические импосторы: меш снимается из набора направлений в атлас (альбедо, нормаль, глубина), нормали в октаэдрической упаковке; заметно режут вызовы отрисовки; освещение вдали немного отличается; можно плавно смешивать с мешем (CC BY 4.0) ([Octahedral imposters](https://smailikhappy.github.io/posts/Octahedral_imposters/)).
- three.js: `InstancedMesh` — 1 000 деревьев = 1 вызов; `BatchedMesh` (с r156) — разные геометрии одного материала в одном вызове с покадровым отсечением; бюджет на мобильных ~100 вызовов, на десктопе — сотни – низкие тысячи ([utsubo, 100 Three.js tips, 11.09.2026](https://www.utsubo.com/blog/threejs-best-practices-100-tips)).

### 3.4 Луна без атмосферы
- **Себастьян Лаг (2020)**: кратер = парабола‑чаша + зеркальная парабола‑вал + горизонтальное дно, объединены `smooth min/max`; размеры с перекосом в сторону мелких; ~3 000 кратеров на луну; считаются по вершинам в compute‑шейдере из буфера случайных центров и радиусов; трипланарное текстурирование; лучи выбросов у молодых кратеров ([Coding Adventure: Procedural Moons and Planets](https://rosetta.to/u/sebastianlague/coding-adventure-procedural-moons-and-planets)).
- В WebGL2 compute нет → кратеры считать во фрагментном шейдере в карту высот тайла (render‑to‑texture) или на CPU в Rust/WASM при генерации тайла. Второе удобно: ядро уже на Rust, и коллизии совпадут с картинкой.
- Свет на безвоздушной луне: без атмосферы тени чёрные, заполняющий свет даёт только планета (раздел 4).

---

## 4. Станция на фоне планеты

### 4.1 Свет от планеты (planetshine)
- Planetshine — свет, отражённый планетой на ночную сторону спутника; альбедо: океаны ~10 %, суша 10–25 %, облака ~50 %; яркость зависит от того, какая часть видимого диска освещена и чем покрыта ([Wikipedia, Planetshine](https://en.wikipedia.org/wiki/Planetshine)).
- Мод **PlanetShine для KSP** (Apache‑2.0): освещённая сторона тела светит цветным светом на корабль; по умолчанию «площадной» свет из 3 источников, можно 1; цвета тел в конфиге; яркость вакуумного эмбиента настраивается; пресеты качества и частота обновления ([CurseForge, PlanetShine](https://www.curseforge.com/kerbal/ksp-mods/planetshine)).
- **Предложение:** для станции и кораблей — один `DirectionalLight` от планеты, направление «от центра планеты к объекту», цвет = средний цвет диска, интенсивность = альбедо × доля освещённой фазы × телесный угол планеты. Плюс `HemisphereLight` (верх — космос, низ — цвет планеты). Стоимость ≈ 0.

### 4.2 Тени
- `CSM` в three.js — для `WebGLRenderer`, по умолчанию 3 каскада, `maxFar` 100 000, карта 2048; для `WebGPURenderer` — `CSMShadowNode` ([three.js, CSM](https://threejs.org/docs/pages/CSM.html.md)). Каскады нужны только у корабля и в ангаре/доке. Каждая тень от точечного источника — 6 проходов ([utsubo](https://www.utsubo.com/blog/threejs-best-practices-100-tips)) — в космосе не использовать.
- Тени на станции в 50–400 км: обычная карта теней не нужна. Нужно: (а) тень планеты на станции (станция в ночи) — аналитически, луч станция→солнце пересекает сферу планеты; (б) самозатенение станции — запечь в текстуру (статичная геометрия, солнце меняется медленно).

### 4.3 Как прочитать станцию ~1 км на 50–400 км
**Расчёт** (вертикальный угол обзора 60° на 1080 px ≈ 18 px/градус): станция 1 км на 50 км — 1.15° ≈ 21 px; на 100 км ≈ 10 px; на 400 км ≈ 2.6 px. Значит, на 400 км силуэт уже не работает, работают только огни.
- Эмиссивные материалы исчезают, когда занимают меньше пикселя; совет — спрайты без масштабирования, проявляющиеся с расстоянием, с размытием, которое раскрывается с удалением (отсылка к фарам в GTA V) ([Polycount, 2016](https://polycount.com/discussion/165601/help-i-need-realistic-lights-in-space-from-far-away-ue4)).
- Для объектов меньше пикселя — сохранять энергию: яркость точки = её светимость, разнесённая на пиксель, плюс «glare» на соседей (Eurographics 2025, «Smaller than Pixels», код в CosmoScout VR) ([EG Digital Library](https://diglib.eg.org/items/fc13d662-0f6a-4a23-9ae2-d7f1ec1afc78/full)).
- Порог «меньше пикселя» лучше считать на CPU заранее (дистанция, где объект становится 1 px) и подменять представление ([форум Babylon.js, 2020](https://forum.babylonjs.com/t/minimum-sprite-rendering-size-at-great-distances/13616)).
- **Предложение для Cascade:** у станции 3 представления: меш (< 30 км), меш‑LOD + огни‑спрайты (30–150 км), только огни + 1 точка «блика» от солнечных панелей с минимальным размером 2–3 px (> 150 км). Навигационные огни мигают (красный/зелёный/белый стробоскоп) — мигание глаз замечает лучше яркости. Плюс маркер интерфейса (как в SC/EVE) — уже вне 3D.

---

## 5. Бюджет веб‑рендера сегодня

- **WebGPU в браузерах**: Chrome/Edge 113+ (Windows, macOS, ChromeOS), Android с 121; Firefox 141 (Windows), 145 (macOS Tahoe на ARM); Safari 26 (macOS, iOS, iPadOS, visionOS); Linux в Chromium и Firefox — в работе (web.dev, 25.11.2025) ([web.dev](https://web.dev/blog/webgpu-supported-major-browsers)). Обновление на осень 2026: глобальная поддержка ~87 % (caniuse, август 2026); Firefox 147 — все macOS; Chrome на Linux — Intel Gen12+ (с 144) и NVIDIA на Wayland (с 147); нужен HTTPS ([utsubo, Migration Guide, 24.09.2026](https://www.utsubo.com/blog/webgpu-threejs-migration-guide)).
- **three.js WebGPURenderer**: `three/webgpu` без сборочных хаков с r171; руководство three.js всё ещё называет его экспериментальным; WebGPU «не всегда быстрее», бывают отчёты, где он медленнее WebGL; непрямые вызовы отрисовки (indirect draw) — только в WebGPU ([utsubo](https://www.utsubo.com/blog/webgpu-threejs-migration-guide)). Compute‑шейдеры в WebGL2‑фолбэке «не полностью совместимы»: indirect draw и атомики только в WebGPU (Mugen87, ноябрь 2025) ([форум three.js, TSL and WebGL2 vs WebGPU](https://discourse.threejs.org/t/tsl-and-webgl2-vs-webgpu/87974)). У `WebGLRenderer` в r186 есть `setNodesHandler` — TSL‑материалы можно гонять через WebGL для подготовки миграции ([three.js docs](https://threejs.org/docs/pages/WebGLRenderer.html.md)).
- r186 (сентябрь 2026): гауссовы сплаты, объёмный туман на TSL, переделанный небесный шейдер с облаками (WebGL) ([CGWORLD](https://cgworld.jp/flashnews/01-202610-Threejs-r186.html)).
- Практические цифры: CPU‑частицы упираются в десятки–сотни тысяч, compute‑пример — 200 000; постэффекты в половинном разрешении могут почти удвоить FPS в сценах, упирающихся в заполнение; devicePixelRatio ограничивать 2 ([utsubo, 100 tips](https://www.utsubo.com/blog/threejs-best-practices-100-tips)).
- **Витрины, которые работают в браузере**: CesiumJS (глобус планетного масштаба — log depth + гибрид фрустумов), Cosmos Journeyer (Babylon.js, бесшовные полёты), Space Person (three.js, квадродерево + атмосфера). NASA Eyes on the Solar System работает в браузере с 2022 года на телефонах, планшетах, ПК и Linux, нужен только «современный браузер» ([NASA Eyes FAQ](https://science.nasa.gov/eyes/faq); [JPL, 02.09.2022](https://www.jpl.nasa.gov/news/explore-the-solar-system-with-nasas-new-and-improved-3d-eyes/); [PC Gamer, 06.09.2022](https://pcgamer.com/nasas-3d-space-exploration-tool-eyes-on-the-solar-system-now-works-in-browser)); на чём именно он нарисован — в открытых страницах не сказано (Википедия описывает только старые версии на Unity и Java — [Wikipedia](https://en.wikipedia.org/wiki/NASA%27s_Eyes)).

### Бюджет кадра 1080p / 60 к/с на GTX 1660 — оценка (моя, не из источника)
16.7 мс на кадр. Сцена «корабль у станции, внизу планета, вдали луна и пояс»:

| Статья | мс | Комментарий |
|---|---|---|
| Планета (квадродерево, 1 проход) | 2.5–3.5 | без деревьев на орбите |
| Атмосфера (LUT‑подход) | 1.0–1.5 | см. соседнюю записку про атмосферу |
| Облака (половинное разрешение) | 1.5–2.5 | на орбите — текстурный слой |
| Пояс / кольцо вдали | 0.3–0.8 | полоса + частицы |
| Пояс вблизи (инстансы, 3–4 LOD) | 1.0–2.0 | только в поясе |
| Станция + корабль + кабина | 2.0–3.0 | |
| Тени (CSM 3 каскада, только у корабля) | 1.0–1.5 | |
| Пост (bloom ½, тонмаппинг, FXAA/TAA) | 1.5–2.0 | |
| Интерфейс, прочее | 0.5 | |
| **Запас** | 2.0–3.0 | на ноутбуки и всплески |

Сцены «на поверхности с деревьями» и «в поясе» не совпадают по времени с «орбитой», поэтому бюджет переиспользуется: что не видно — не рисуется.

---

## 6. Сводная таблица техник

| Техника | Суть | Цена в кадре | Работа одного программиста | Готовый код / лицензия | Кто использует |
|---|---|---|---|---|---|
| Отрисовка относительно камеры (f64 CPU → f32 GPU) | вычесть позицию камеры до отправки в GPU | ~0 | уже есть; 2–3 дня на аудит всех путей (тени, частицы, пост) | своя | Unity HDRP, UE5, SC, KSP, Cesium |
| GPU RTE (high+low float) | double в двух float, вычитание на GPU | +2 атрибута на вершину | 2–3 дня | идея Cesium (Apache‑2.0) | CesiumJS |
| Reversed‑Z (`reversedDepthBuffer`) | float‑глубина с ближней плоскостью = 1 | ≈0, сохраняет early‑z | 1–2 дня + проверка постэффектов | three.js (MIT) | DirectX‑игры, Outerra, three.js |
| Логарифмическая глубина | log(z) в шейдере + `gl_FragDepth` | −5…−10 % (нет early‑z) | уже есть | three.js (MIT) | Outerra, Cesium |
| Несколько фрустумов / scaled space | далёкие тела в своём проходе | +1 очистка глубины | 3–5 дней | своя | Cesium (раньше), KSP |
| Горизонтное отсечение | не рисовать за горизонтом | экономия | 1 день | идея Cesium | Cesium |
| Предзагрузка по маршруту | грузить точку выхода с выбора маяка | 0 (фон) | 1–2 недели | своя | SC (OCS), Insomniac |
| Эффект квантового туннеля | рисовать только небо и далёкие тела | меньше обычного | 3–5 дней | своя | SC, Elite |
| Инстансы + 3–4 LOD камней | несколько форм × LOD, отсечение | 1–2 мс | 1–2 недели | three.js `InstancedMesh`/`BatchedMesh` (MIT) | EVE, 100K rocks, Cosmos Journeyer |
| Пул/чанки вокруг камеры | камни живут в радиусе, перерождаются | ~0 CPU | 3–5 дней | своя | ModDB‑пример, Cosmos Journeyer |
| Импосторы | атлас видов вместо меша | очень дёшево | 1 неделя (+ запекание) | CC BY 4.0 статья; three.js‑реализации разные | UE (Fortnite‑деревья), 100K rocks |
| Пояс издалека как полоса | кольцо‑меш с текстурой плотности + частицы пыли | 0.3–0.8 мс | 3–5 дней | своя | SpaceEngine, SC, Elite |
| Кратеры по Лагу | парабола‑чаша + вал + дно, smooth min/max | при генерации тайла | 3–5 дней в Rust | идея (видео) | Sebastian Lague |
| Planetshine | направленный свет цвета планеты | ≈0 | 1–2 дня | идея (PlanetShine Apache‑2.0) | KSP‑мод |
| Огни‑спрайты станции | спрайты фиксированного размера, мигание | ≈0 | 2–3 дня | своя | GTA V (фары), EVE/SC маркеры |
| CSM только у корабля | 3 каскада до ~1–2 км | 1–1.5 мс | 2–3 дня | three.js `CSM` / `CSMShadowNode` (MIT) | все |
| WebGPURenderer + compute | GPU‑генерация, indirect draw | быстрее при многих вызовах | недели (миграция) | three.js (MIT) | three.js‑демо |

---

## 7. Рекомендация для Cascade (решено агентом, Лёша не смотрел)

### Сейчас (на WebGL2, three.js r186)
1. **Оставить f64 → относительно камеры.** Провести аудит: огни станции, частицы пояса, тени, туман/атмосфера, всё, что восстанавливает мировую позицию из глубины, — в той же системе.
2. **Глубина: включить `reversedDepthBuffer: true`, если `EXT_clip_control` есть; иначе — текущий логарифмический.** Проверять `renderer.capabilities.reversedDepthBuffer` после создания. Причина: three.js сам называет reversed быстрее и точнее, а он не ломает early‑z. Риск — постэффекты, ждущие обычную глубину: держать один путь восстановления глубины на обе ветки.
3. **Далёкие тела отдельным проходом**, если на стыке «станция ↔ планета ↔ луна» будет мерцание: второй `scene` с камерой без перемещения, очистка только глубины. Плюс горизонтное отсечение луны/пояса/станций за планетой.
4. **Квантовый прыжок как окно загрузки:** с выбора маяка — предзагрузка точки выхода, `compileAsync` и `initTexture`; в полёте — только небо, планета/луна как далёкие тела, пояс‑полоса, эффект туннеля; выход — торможение 1–2 с с dither‑переходом LOD; если не успели — продлить торможение.
5. **Пояс: три слоя.** (а) Издалека — плоское кольцо с текстурой плотности и мягкой пылью, видимое с планеты и луны. (б) Средний — инстансы‑импосторы (бокс/икосаэдр) в чанках вокруг камеры. (в) Ближний — 6–10 базовых форм × 3 LOD через `InstancedMesh`, параметры шейдера (лёд/камень/руда в трещинах — приём EVE), физика только у ближних. Тени астероидов друг на друга — не делать (Elite отказалась по производительности); вместо этого запечённый AO в форме.
6. **Луна:** кратеры по Лагу при генерации тайла в Rust/WASM (одни данные для картинки и коллизий), трипланарный реголит, тёмные тени, заполняющий свет от планеты.
7. **Станция:** planetshine‑свет + тень планеты аналитически; 3 представления по дистанции (меш / меш+огни / только огни и блик), огни‑спрайты постоянного пиксельного размера с миганием.
8. **Бюджет:** держать таблицу из раздела 5 как цель, мерить `renderer.info` и GPU‑таймерами на GTX 1660‑классе.

### Позже
1. **WebGPURenderer** — когда понадобятся compute (GPU‑генерация тайлов и кратеров, отсечение пояса на GPU, indirect draw). До этого — писать новые материалы на TSL через `setNodesHandler`, чтобы миграция была заменой рендерера. Учитывать: Firefox на Linux/Android и часть Linux‑Chrome ещё без WebGPU — нужен WebGL2‑фолбэк без compute.
2. **Октаэдрические импосторы** для станций и крупных астероидов вдали.
3. **GPU RTE** для огромных статичных мешей (кольцо пояса), если пересчёт на CPU станет заметен.
4. **Godot 4** (если будет клиентом): те же принципы; floating origin или сборка с double ([форум Godot](https://forum.godotengine.org/t/galaxy-generation-how-to-render-extremely-far-away-objects/143114)).

### Вопрос, который меняет цель (для Лёши)
**Расчёт.** Если луна в 10–20 с прыжка (~67 000–133 000 км), то луна диаметром 600 км с планеты видна под углом 0.26–0.5° — это 5–9 px на 1080p, точка. Планета 2 000 км с луны — 0.9–1.7°, 16–31 px. Реальная Луна с Земли — 0.52°. Для «ощущения масштаба», которое Лёша назвал ключевым, стоит решить: (а) честные расстояния и луна‑точка на небе, или (б) ближе (например, 15–25 тыс. км: луна 1.4–2.3° с планеты, планета 4.6–7.6° с луны — заметные диски) и прыжок короче или медленнее. Это решение меняет скорость прыжка и окно загрузки; в документ решение не вносил.

---

## Что не удалось найти в этой сессии
- На чём нарисован современный NASA Eyes (WebGL‑движок JPL) — открытые страницы этого не говорят.
- Официальный разбор рендера колец и астероидных полей у Frontier и у CIG (кроме упомянутых фактов) — лимит поиска закончился; при следующем заходе искать доклады GDC/CitizenCon по планетной технологии v4 и кольцам.
- Скриншоты Star Citizen (вики‑хост `media.starcitizen.tools` закрыт сетью), EVE (`images.ctfassets.net` закрыт), SpaceEngine и диаграммы Рида (хосты закрыты) не скачаны; ссылки на исходные страницы — выше. Сохранено 6 картинок: Сатурн в равноденствие (Cassini), МКС на фоне Земли, серп Луны с земным светом, два скриншота Cosmos Journeyer (орбита планеты, поверхность луны с планетой на небе), пример three.js «обычный против логарифмического буфера глубины». Список с авторами — `CREDITS.md` в папке картинок.

---

## Источники (все открыты 2026-12-20)

| # | Название | Автор / студия | Дата | Открыто | URL |
|---|---|---|---|---|---|
| 1 | Maximizing depth buffer range and precision | Outerra (cameni) | 28.11.2012 | 2026-12-20 | https://outerra.blogspot.com/2012/11/maximizing-depth-buffer-range-and.html |
| 2 | Visualizing Depth Precision | Nathan Reed / NVIDIA | 21.10.2021 | 2026-12-20 | https://developer.nvidia.com/blog/visualizing-depth-precision/ |
| 3 | Depth Precision Visualized | Nathan Reed | 03.07.2015 | 2026-12-20 | https://www.reedbeta.com/blog/depth-precision-visualized/ |
| 4 | WebGLRenderer (docs) | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/WebGLRenderer.html.md |
| 5 | Reverse Z infinite projection | форум three.js | 12.2025 | 2026-12-20 | https://discourse.threejs.org/t/reverse-z-infinite-projection/88394 |
| 6 | reverseDepthBuffer works instead of reversedDepthBuffer | форум three.js | 04.2026 | 2026-12-20 | https://discourse.threejs.org/t/reversedepthbuffer-works-instead-of-reverseddepthbuffer/90954 |
| 7 | Does three.js WebGPU support reverse z-buffer? | форум three.js | 12.2025 | 2026-12-20 | https://discourse.threejs.org/t/does-three-js-webgpu-support-reverse-z-buffer/87687/8 |
| 8 | three.js r184 release notes | mrdoob / three.js | 2026 | 2026-12-20 | https://newreleases.io/project/github/mrdoob/three.js/release/r184 |
| 9 | Three.js r186 | CGWORLD | 09.2026 | 2026-12-20 | https://cgworld.jp/flashnews/01-202610-Threejs-r186.html |
| 10 | EXT_clip_control | web3dsurvey | — | 2026-12-20 | https://web3dsurvey.com/webgl/extensions/EXT_clip_control |
| 11 | How does KSP work? | форум KSP | 11–12.2014 | 2026-12-20 | https://forum.kerbalspaceprogram.com/topic/91108-how-does-ksp-work |
| 12 | Krakensbane (API) | Squad | — | 2026-12-20 | https://www.kerbalspaceprogram.com/ksp/api/class_krakensbane.html |
| 13 | Developer Insights #12 – Planet Tech | Eric DeFelice / Intercept Games | — | 2026-12-20 | https://www.kerbalspaceprogram.com:443/news/dev-diaries-developer-insights-12-planet-tech |
| 14 | Large World Coordinates Rendering in UE5 | Epic Games | — | 2026-12-20 | https://dev.epicgames.com/documentation/en-us/unreal-engine/large-world-coordinates-rendering-in-unreal-engine-5 |
| 15 | Camera Relative Rendering (HDRP 17.3) | Unity | — | 2026-12-20 | https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.3/manual/Camera-Relative-Rendering.html |
| 16 | Floating origin | Wikipedia | — | 2026-12-20 | https://en.wikipedia.org/wiki/Floating_origin |
| 17 | Godot: how to render extremely far away objects | форум Godot | 17.08.2026 | 2026-12-20 | https://forum.godotengine.org/t/galaxy-generation-how-to-render-extremely-far-away-objects/143114 |
| 18 | Logarithmic Depth | Dan Bagnell / Cesium | 24.05.2018 | 2026-12-20 | https://cesium.com/blog/2018/05/24/logarithmic-depth/ |
| 19 | Graphics Tech in Cesium – Rendering a Frame | Patrick Cozzi / Cesium | 14.05.2015 | 2026-12-20 | https://cesium.com/blog/2015/05/14/graphics-tech-in-cesium/ |
| 20 | High-precision rendering in CesiumJS | форум Cesium | 29.05.2018 | 2026-12-20 | https://community.cesium.com/t/high-precision-rendering-in-cesiumjs/6965 |
| 21 | czm_translateRelativeToEye | Cesium | — | 2026-12-20 | https://cesium.com/downloads/cesiumjs/releases/b28/Documentation/czm_translateRelativeToEye.html |
| 22 | Horizon Culling | Kevin Ring / Cesium | 25.04.2013 | 2026-12-20 | https://cesium.com/blog/2013/04/25/horizon-culling/ |
| 23 | Sean Tracy on 64-bit Engine Tech | GamersNexus | 30.09.2016 | 2026-12-20 | https://gamersnexus.net/gg/2622-star-citizen-sean-tracy-64bit-engine-tech-edge-blending |
| 24 | Object Container Streaming | Star Citizen Wiki | — | 2026-12-20 | https://starcitizen.tools/Object_Container_Streaming |
| 25 | Server Meshing and Persistent Streaming Q&A | CIG (зеркало star-citizen.wiki) | ~2021–2022 | 2026-12-20 | https://api.star-citizen.wiki/comm-links/18397 |
| 26 | Quantum drive / Quantum Travel | Star Citizen Wiki | — | 2026-12-20 | https://starcitizen.tools/Quantum_Travel |
| 27 | Dev diary: Star Citizen alpha 3.0 travel | Samuel Horti / PC Gamer | 11.11.2017 | 2026-12-20 | https://www.pcgamer.com/au/dev-diary-shows-how-star-citizens-alpha-30-will-make-space-travel-more-hollywood |
| 28 | StarEngine tech demo | Overclock3D | 28.11.2023 | 2026-12-20 | https://overclock3d.net/?p=265778 |
| 29 | Stanton Belt Alpha (Aaron Halo) | Star Citizen Wiki | — | 2026-12-20 | https://starcitizen.tools/Stanton_Belt_Alpha |
| 30 | Category:Yela images | Star Citizen Wiki | — | 2026-12-20 | https://starcitizen.tools/Category:Yela_images |
| 31 | Great moments: hyperspace in Elite Dangerous | Phil Savage / PC Gamer | 27.03.2022 | 2026-12-20 | https://www.pcgamer.com/uk/great-moments-in-pc-gaming-jumping-to-hyperspace-in-elite-dangerous |
| 32 | Witchspace development | форум Frontier | — | 2026-12-20 | https://forums.frontier.co.uk/goto/post?id=7775624 |
| 33 | Asteroids and Ring Systems. Is there any hope? | форум Frontier («Zac») | — | 2026-12-20 | https://forums.frontier.co.uk/goto/post?id=3404822 |
| 34 | Generating the Universe in Elite Dangerous | Doc Ross, Kirill Tokarev / 80.lv | 05.04.2018 | 2026-12-20 | https://80.lv/articles/generating-the-universe-in-elite-dangerous/ |
| 35 | How Frontier rebuilt planets for Odyssey | Natalie Clayton / PC Gamer | 22.02.2021 | 2026-12-20 | https://www.pcgamer.com/heres-how-frontier-rebuilt-a-galaxys-worth-of-planets-for-elite-dangerous-odyssey |
| 36 | Miners rejoice (Apocrypha asteroids) | CCP VanishingPoint | 04.03.2009 | 2026-12-20 | https://www.eveonline.com/news/view/miners-rejoice |
| 37 | Everspace 2 and Unreal Engine 5 | Caspar Michel, Marco Unger / ROCKFISH | 06.05.2024 | 2026-12-20 | https://www.unrealengine.com/tech-blog/everspace-2-sets-a-course-for-the-future-through-unreal-engine-5 |
| 38 | SpaceEngine: improved rings | SpaceEngine | 03.03.2013 | 2026-12-20 | https://spaceengine.org/news/blog130303/ |
| 39 | Asteroids, asteroids everywhere | centaurianmudpig / ModDB | — | 2026-12-20 | https://www.moddb.com/features/asteroids-asteroids-everywhere |
| 40 | Procedural Generation of Asteroids | CGVR, Univ. Bremen | 2017–2020 | 2026-12-20 | https://cgvr.cs.uni-bremen.de/research/procedural_asteroid/ |
| 41 | 100K Procedural Rocks, Brutally Optimized | @red-reddington / форум three.js | 02.02.2026 | 2026-12-20 | https://discourse.threejs.org/t/100k-procedural-rocks-brutally-optimized/89578.md |
| 42 | Octahedral imposters | автор блога (CC BY 4.0) | — | 2026-12-20 | https://smailikhappy.github.io/posts/Octahedral_imposters/ |
| 43 | Coding Adventure: Procedural Moons and Planets | Sebastian Lague | 11.07.2020 | 2026-12-20 | https://rosetta.to/u/sebastianlague/coding-adventure-procedural-moons-and-planets |
| 44 | Cosmos Journeyer (repo) | Barthélemy Paléologue | — | 2026-12-20 | https://github.com/BarthPaleologue/CosmosJourneyer |
| 45 | Cosmos Journeyer README | Barthélemy Paléologue | — | 2026-12-20 | https://raw.githubusercontent.com/BarthPaleologue/CosmosJourneyer/main/README.md |
| 46 | Cosmos Journeyer – forum thread | форум Babylon.js | 02–07.2024 | 2026-12-20 | https://forum.babylonjs.com/t/cosmos-journeyer-the-infinite-procedural-universe-on-a-web-page/48362 |
| 47 | Space Person | Sander / форум three.js | 03.2026 | 2026-12-20 | https://discourse.threejs.org/t/space-person-multiple-planets-clouds-biomes-flying-and-walking/90091.md |
| 48 | Planetshine | Wikipedia | — | 2026-12-20 | https://en.wikipedia.org/wiki/Planetshine |
| 49 | PlanetShine (KSP mod) | CurseForge | — | 2026-12-20 | https://www.curseforge.com/kerbal/ksp-mods/planetshine |
| 50 | CSM (docs) | three.js | r186 | 2026-12-20 | https://threejs.org/docs/pages/CSM.html.md |
| 51 | Help, realistic lights in space from far away (UE4) | Polycount | 02.2016 | 2026-12-20 | https://polycount.com/discussion/165601/help-i-need-realistic-lights-in-space-from-far-away-ue4 |
| 52 | Minimum sprite rendering size at great distances | форум Babylon.js | 08.2020 | 2026-12-20 | https://forum.babylonjs.com/t/minimum-sprite-rendering-size-at-great-distances/13616 |
| 53 | Smaller than Pixels: Rendering Millions of Stars | Schneegans, Kreskowski, Gerndt / Eurographics | 2025 | 2026-12-20 | https://diglib.eg.org/items/fc13d662-0f6a-4a23-9ae2-d7f1ec1afc78/full |
| 54 | WebGPU is now supported in major browsers | web.dev / Google | 25.11.2025 | 2026-12-20 | https://web.dev/blog/webgpu-supported-major-browsers |
| 55 | WebGPU + Three.js Migration Guide (2026) | utsubo | 24.09.2026 | 2026-12-20 | https://www.utsubo.com/blog/webgpu-threejs-migration-guide |
| 56 | 100 Three.js Tips (2026) | utsubo | 11.09.2026 | 2026-12-20 | https://www.utsubo.com/blog/threejs-best-practices-100-tips |
| 57 | TSL and WebGL2 vs WebGPU | форум three.js (Mugen87) | 11.2025 | 2026-12-20 | https://discourse.threejs.org/t/tsl-and-webgl2-vs-webgpu/87974 |
| 58 | NASA's Eyes FAQ | NASA | — | 2026-12-20 | https://science.nasa.gov/eyes/faq |
| 59 | Explore the Solar System with NASA's new 3D Eyes | NASA JPL | 02.09.2022 | 2026-12-20 | https://www.jpl.nasa.gov/news/explore-the-solar-system-with-nasas-new-and-improved-3d-eyes/ |
| 60 | NASA's Eyes on the Solar System now works in browser | Hope Corrigan / PC Gamer | 06.09.2022 | 2026-12-20 | https://pcgamer.com/nasas-3d-space-exploration-tool-eyes-on-the-solar-system-now-works-in-browser |
| 61 | NASA's Eyes | Wikipedia | — | 2026-12-20 | https://en.wikipedia.org/wiki/NASA%27s_Eyes |
| 62 | Continuous World Generation in No Man's Sky | Innes McKendrick / GDC | 2017 | 2026-12-20 | https://gdcvault.com/play/1024265/Continuous-World-Generation-in-No |
| 63 | Fast travel in Spider-Man 2 | GamesRadar | 18.10.2023 | 2026-12-20 | https://www.gamesradar.com/au/fast-travel-in-marvels-spider-man-2-is-so-incredible-an-insomniac-dev-had-to-set-the-record-straight-for-confused-fans/ |
| 64 | Marvel's Spider-Man: a technical postmortem | 80.lv | 10.04.2019 | 2026-12-20 | https://80.lv/articles/marvels-spider-man-a-technical-postmortem |
| 65 | How Insomniac built Sunset Overdrive's open world | Game Developer | 03.06.2015 | 2026-12-20 | https://gamedeveloper.com/design/how-insomniac-squeezed-last-gen-tech-to-build-the-open-world-i-sunset-overdrive-i- |
