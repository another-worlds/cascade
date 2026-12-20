> Копия в репозитории (ADR 0051): заметка исследования к ПВ-038 ([../../2026-12-20-planet-rendering.md](../../2026-12-20-planet-rendering.md)), Лёша не смотрел. Рабочая копия — папка проекта Claude `cascade/planets/research/`. Картинки в репозитории: [../../images/pv-038/clouds-ocean/](../../images/pv-038/clouds-ocean/CREDITS.md) (уменьшены до 1600 px; GIF переведён в PNG первого кадра).

# Облака и океан: от земли до орбиты — что делают в индустрии и что брать Cascade

Дата: 2026-12-20. Исследование для ПВ-038 (планета, орбита, переходы). Тема: облака и океан, красивые и с земли, и с орбиты, но дешёвые.
Статус: собрано агентом, Лёша не смотрел.

Условия Cascade, на которые всё примеряется: браузер, three.js 0.186.1 на WebGL2 (WebGPURenderer + TSL — как вариант), позиции f64 на CPU, рисуем относительно камеры в f32, логарифмический буфер глубины, кадр 1920×1080, цель — GTX 1660 / RTX 3060 и ноутбуки. Планета земного типа радиусом ~1000 км, город, океаны, облака; станция в нескольких сотнях км над планетой.

Правило заметки: каждый факт — со ссылкой на страницу, которую я сам открыл 2026-12-20. Мои оценки и выводы помечены «(оценка)» или стоят в разделе рекомендаций.

---

## 0. Что меняет радиус 1000 км (мой расчёт, не из источников)

- Горизонт с высоты глаз 1,8 м — всего ~1,9 км (на Земле ~4,8 км); с 100 м — ~14 км; с 1 км — ~45 км; с 5 км — ~100 км; с 20 км — ~200 км. Значит, в городе «облачное небо» видно максимум на десятки км — это ровно та дальность, на которую Horizon рисует объёмные облака (35 км вокруг игрока, см. §1.1). Объёмные облака нужны только в радиусе ~30–50 км от камеры; всё дальше можно рисовать плоско.
- Со станции на 300 км планета занимает ~100° поля зрения, на 400 км — ~91°. То есть со станции планета — это полэкрана и больше: облака и солнечный блик на океане будут в кадре почти всегда, и их «орбитальный» вид важнее «наземного» по времени на экране.

---

## 1. Объёмные облака (raymarching)

### 1.1 Horizon Zero Dawn, 2015 (Schneider, Vos, SIGGRAPH Advances)
Суть: облака — это поле плотности, которое не хранится целиком, а «собирается» на лету из маленьких тайлящихся 3D-текстур шума и 2D-карты погоды; луч шагает через слой облаков и считает свет по упрощённой физике. [HZD 2015, слайды](https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf)
- Шумы: 3D 128³ RGBA (Perlin-Worley + три Worley) — основная форма; 3D 32³ (Worley) — эрозия краёв; 2D 128² curl-шум — искажение/турбулентность.
- Слои: объёмные облака между 1500 и 4000 м; высокие (alto/cirro) выше 4000 м — обычные 2D-текстуры с прокруткой, без raymarching. Облака рисуются в радиусе 35 000 м от игрока, переход к горизонту начинается с 15 000 м.
- Карта погоды: R — покрытие, G — осадки, B — тип облака.
- Луч: 64 шага, к горизонту до 128; дешёвый «грубый» шаг, пока не встретили облако; свет — 6 конусных выборок к солнцу.
- Свет: закон Бера (поглощение), Henyey-Greenstein (серебристый край), «powder»-эффект (тёмные края со стороны солнца).
- Главный трюк стоимости: буфер в четверть разрешения, каждый кадр обновляется 1 пиксель из 16 в блоке 4×4, остальное — репроекция прошлых кадров. Было ~20 мс на PS4, стало ~2 мс; память ~20 МБ.
- Почему отказались от альтернатив (сфера-небо, билборды, полигональные облака): не работали с открытым миром, сменой времени суток и погоды. [80.lv о докладе HZD](https://80.lv/articles/creating-clouds-in-horizon-zero-dawn)

### 1.2 Nubis 2017 (Schneider)
- Тайминги на PS4 при облаках на полэкрана: базово с репроекцией 22 мс → LOD и шаг 8,1 мс → свет только где плотность ненулевая 3,34 мс → отсечение ниже горизонта 1,81 мс → отсечение по глубине 1,2 мс. Цель — уложиться в 2 мс. [Nubis 2017](https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf)
- 54–96 шагов на луч, после 10 пустых выборок — снова крупный шаг; 5 выборок света с убывающим LOD.
- Карта облаков ~100 км², R/G — покрытие, B — тип (0 — слоистые, 0,5 — слоисто-кучевые, 1 — кучевые); профили плотности по высоте через remap.
- Многократное рассеяние приближённо: max(exp(-d), 0.7·exp(-0.25·d)); два лепестка HG для серебристого края.

### 1.3 Nubis Evolved, 2022 (Horizon Forbidden West, PS5)
- Небо по-прежнему ~2 мс (PS5, 4K 30 Гц); полёт через облака (орографические + тропосферные) ~2,5 мс в режиме 60 Гц; 5 мс при 1920×1080 30 Гц. [Nubis Evolved, слайды](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf)
- Рабочие буферы: облака неба 480×270 → апскейл до 1920×1080; дальние орографические 960×540; ближние, сквозь которые летишь, 480×270.
- Временной апскейл (1 пиксель из 4×4 за кадр) превращает ~16 мс в ~2 мс, но для облаков, через которые летишь, его НЕ используют — «не успевает сойтись».
- Distance field + cone step mapping: raymarch 4,2 мс → 1,3 мс.
- Перистые — 2,5D-слой на 2048 м: «плоский», одна выборка на пиксель, но со светом в 4 выборки.
- Страница доклада: облака вблизи, лётные облачные пространства, «почти бесплатное» внутреннее свечение. [Guerrilla: Nubis Evolved](https://www.guerrilla-games.com/read/nubis-evolved)

### 1.4 Nubis³ (Nubis Cubed), 2023 и Burning Shores
- Воксельные облака: ускорение raymarch через сжатые SDF, моделирование по флюид-симуляции, ап-рез плотных вокселей, ускорение выборок света; уход от 2,5D-подхода 2015/2017. Мс на странице не даны. [Guerrilla: Nubis Cubed](https://www.guerrilla-games.com/read/nubis-cubed)
- Burning Shores: переход на воксели стал возможен из-за памяти PS5; новые облака должны были стоить не больше старых; самая дорогая часть — свет. [PlayStation Blog](https://blog.playstation.com/?p=377555)
- Вывод для нас: воксельный путь — для консоли с большим бюджетом памяти; нам ближе 2015/2017.

### 1.5 Frostbite 2016 (Hillaire)
- Небо, атмосфера и облака — три компонента, нужные для динамического времени суток и погоды; доклад даёт физические решения и их взаимодействие. [EA Frostbite news](https://www.ea.com/news/physically-based-sky-atmosphere-and-cloud-rendering)
- Сами слайды (PDF) не открылись — цифр Frostbite по облакам в заметке нет.
- Связанный доклад Hillaire 2020 по небу/атмосфере (для стыковки облаков с атмосферой): небо и атмосфера при 720p — 0,14 мс, всё вместе 0,31 мс, построение LUT 1,03 мс на GTX 1080; для вида из космоса — опциональный попиксельный режим пропускания. [Hillaire 2020, слайды](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)

### 1.6 Unreal Engine Volumetric Cloud
- Облака из volume-материала; поддерживается переход «земля — космос». Режимы: Mode 0 — трассировка в 1/4, реконструкция в 1/2, апскейл; рекомендован для быстрой игры и переходов земля-космос; Mode 1 — 1/2, лучше для вида с земли; Mode 2 — полное разрешение, но облака не пересекаются с геометрией. [UE docs](https://dev.epicgames.com/documentation/unreal-engine/volumetric-cloud-component-in-unreal-engine)
- Тени: ray-marched (резкие, цветные, для переходов в космос) или Beer Shadow Maps (каскады, дешевле, для вида с земли). Для игр — одна октава многократного рассеяния. На мобильных не поддерживается.

### 1.7 Kerbal Space Program 2 (реальные цифры на ПК)
- Облака — raymarch в низком разрешении + временной апскейл. На RTX 2080 Super, 1440p (версия 0.1.5): низкое разрешение 5,45 мс, репроекция 0,12 мс, перерисовка проблемных зон 4,11 мс, финал 0,09 мс. В 0.2.0 проблемные пиксели стали отбрасывать по глубине и движению вместо перерисовки — экономия 2–4 мс; FPS на стартовой площадке 77 → 91, в полёте у слоя облаков 54 → 71. [KSP2 Developer Insights #22](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)
- Атмосфера — предрасчитанное рассеяние в LUT; пропускание атмосферы применяется к свету облаков (закаты «бесплатно»).
- Урок для нас: наивная реализация на ПК легко съедает ~10 мс; правильная репроекция — ключ.

### 1.8 Star Citizen (Gen12)
- Объёмные облака показаны на CitizenCon в октябре 2021. [Wccftech](https://wccftech.com/star-citizen-gets-gorgeous-volumetric-clouds-but-squadron-42-is-still-mia/)
- Февраль 2021: форма облаков готова, освещение облаков учитывает окружающий свет атмосферы, края светлее для читаемости формы, начато исследование пропуска пустоты между облаками. [RSI, отчёт за февраль 2021](https://robertsspaceindustries.com/comm-link/transmission/18018-Star-Citizen-Monthly-Report-February-2021)
- Июнь 2021: облака во вторичных видах (кубкарты, рендер в текстуру), запрос плотности облаков у планеты для эффектов. [RSI, S42 июнь 2021](https://robertsspaceindustries.com/comm-link/transmission/18233-Squadron-42-Monthly-Report-June-2021); июль 2021: форма облаков подправлена для «локального против глобального» прочтения. [RSI, июль 2021](https://robertsspaceindustries.com/comm-link/transmission/18251-Star-Citizen-Monthly-Report-July-2021)
- Июнь 2022: облака переносят на Gen12. [starcitizen.tools, июнь 2022](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022)
- 2023: StarEngine-демо — «объёмные облака», атмосферы с многократным рассеянием, планеты без загрузок. [DSOGaming](https://www.dsogaming.com/videotrailer-news/cloud-imperium-shows-an-impressive-starengine-tech-demo/)
- CitizenCon 2954 (2024): облака образуются, двигаются, растут и исчезают по данным планеты; бесшовный переход из космоса в атмосферу. [обзор CitizenCon 2954](https://scopique.github.io/scopique_blog/posts/2024/10/21/citizencon-2954-brave-new-worlds/)
- 2026: идёт работа над «временным режимом» облаков (temporal upsampling) — стабильность при малом движении, ореолы пропускания, производительность; улучшение вида планеты с дальней орбиты; оценка облачности используется в погодной модели. [июль 2026](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026), [август 2026](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2026)
- Мс-бюджетов Star Citizen в открытых мной источниках нет.

### 1.9 Microsoft Flight Simulator
- Погода от Meteoblue: мир разбит на 250 млн ячеек, 60 вертикальных слоёв; в каждой ячейке может быть своя погода. [PC Gamer о погоде MSFS](https://pcgamer.com/heres-how-microsoft-flight-simulator-creates-its-realistic-weather)
- Объёмные облака есть, но техника рендера в открытых мной источниках не раскрыта. [PC Gamer об облаках MSFS](https://www.pcgamer.com/flight-simulators-volumetric-clouds-are-stunning-in-new-images-and-in-motion)
- Вывод: принцип «одна глобальная карта погоды управляет облаками везде» — общий для MSFS, Horizon и Star Citizen.

### 1.10 Академическое: магистерская работа UW 2024
- Модель Schneider + интеграция Hillaire + многократное рассеяние Wrenninge + фазовая функция Jendersie/d'Eon; 2–3 мс на «типичной машине», только низкие облака. [Parker Ford, UW 2024](https://digital.lib.washington.edu/researchworks/items/fdd6d0c2-e3fa-4914-9735-62177b690370)

---

## 2. Дешёвые альтернативы и переход «2D вдали — объём вблизи»

### 2.1 2D-оболочка облаков на сфере (KSP + EVE)
- EVE добавляет облака и огни городов; автор проекта на CurseForge — WarwickAllison; лицензия MIT. [EVE на CurseForge](https://www.curseforge.com/kerbal/ksp-mods/eve-environmental-visual-enhancements)
- EVE Redux (blackrack): 2D-слои облаков (исправлено «2D-облака проваливаются в планету при отдалении»); объёмные слои из частиц — один draw call на слой, частицы в 1/4 разрешения с апсемплом по глубине; тени облаков считаются из буфера глубины, а не повторной отрисовкой сцены проектором; на GTX 1080 1440p в CPU-упорной сцене 27 → 87 FPS. [EVE Redux, форум KSP](https://forum.kerbalspaceprogram.com/topic/196411-19-112x-eve-redux-performance-enhanced-eve-maintenance-v11171-09092022)
- Суть 2D-оболочки (оценка по описаниям): сфера чуть больше планеты с текстурой облаков, с орбиты выглядит отлично и стоит почти ноль; снизу без объёма выглядит плоско — поэтому вблизи её меняют на объём.

### 2.2 Scatterer (KSP): атмосфера + океан
- Атмосферное рассеяние, шейдеры воды, океанские волны, лучи, блик солнца, затмения; плагин GPLv3, шейдеры и конфиги CC BY-NC-ND 4.0; автор blackrack. [Scatterer на SpaceDock](https://spacedock.info/mod/141/Scatterer), [исходники](https://github.com/LGhassen/Scatterer/)
- Для нас: смотреть можно, брать код нельзя (GPL и NC-ND несовместимы с закрытой игрой).

### 2.3 Меш-облака вместо raymarch (Sea of Thieves)
- Rare сознательно отказалась от raymarching: непрозрачные меши облаков рисуются в отдельный буфер, уменьшаются до 1/4, размываются (RGB — Гаусс, глубина в альфе — box), затем композиция с туманом и прозрачностью. Меши разложены по квадрату в несколько миль, сдвигаются ветром и «заворачиваются» вокруг игрока; зоны высокого/низкого давления добавляют/убирают облака. Цель — от встроенных GPU ноутбуков до топовых ПК. [Sea of Thieves, SIGGRAPH 2018](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf)

### 2.4 2,5D-слой (Nubis) и 2D-слои над объёмом (HZD)
- HZD: всё выше 4000 м — 2D-текстуры; Nubis Evolved: перистые — 2,5D, одна выборка на пиксель. Ссылки в §1.1 и §1.3. Это и есть индустриальная «лестница»: дорого — только в слое, где летает игрок; выше и дальше — плоско.

### 2.5 Общая карта погоды
- Horizon: карта погоды RGB (покрытие/осадки/тип), карта облаков ~100 км², 10 региональных зон + 70 зон под точки интереса, смена погоды за 10–30 с ([HZD 2015](https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf), [Nubis 2017](https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf)).
- takram: тайлящаяся локальная карта погоды, канал на слой; погода по UV кубосферы, швы, в том числе на полюсах ([README](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md), [обзор репозитория](https://docsearch.algolia.com/mcp/docs/repo/takram-design-engineering/three-geospatial)).
- Браузерный проект leoawen: 2D-карта погоды управляет покрытием по всей планете (MIT). [three.js forum](https://discourse.threejs.org/t/universal-planetary-volumetric-cloud-atmosphere-engine-v-01/89553)
- Вывод (оценка): одна карта покрытия (кубкарта на планету) питает и 2D-оболочку с орбиты, и объём вблизи, и тени на земле/воде — тогда переход не «прыгает».

### 2.6 Elite Dangerous, Space Engine
- В открытых источниках про облака Elite: тема на форуме Frontier — лишь просьба игроков о «2D-текстуре облаков низкого разрешения» для атмосферных планет, без заявлений разработчиков. [форум Frontier](https://forums.frontier.co.uk/threads/2d-cloud-texture.627604); статья о планетах Odyssey облака не упоминает. [PC Gamer](https://www.pcgamer.com/heres-how-frontier-rebuilt-a-galaxys-worth-of-planets-for-elite-dangerous-odyssey)
- Space Engine: открытый пост блога об облаках ничего не говорит. [SpaceEngine blog](https://spaceengine.org/news/blog201113) — техника не подтверждена.

---

## 3. Облака в браузере (готовый код)

### 3.1 @takram/three-clouds (часть three-geospatial)
- Объёмные гео-облака для three.js / R3F: Beer shadow maps и тени на объектах сцены, временной апскейл, лучи (crepuscular), дымка, до 4 слоёв (высота, толщина, плотность, форма). Нужны `three` и `postprocessing` (EffectComposer из postprocessing), облака ставятся до AerialPerspective. [README 0.7.4](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md)
- Пресеты low/medium/high/ultra. Замеры (версия 0.0.1, Токио): M3 Max, High, 4K, с апскейлом — 92–95 FPS, без — 31 FPS; iPhone 13, Low — 36–53 FPS; iPad Pro M4, Medium — 60 FPS. Временной апскейл сокращает raymarch в 16 раз; resolutionScale 0,5 — в 4 раза меньше текселей.
- Ограничения: «глобальное покрытие» и «вид из космоса» — в планах, не сделано; апскейл «базовый», возможны шлейфы; высоты относительно эллипсоида Земли. WebGPU/TSL не поддерживаются, «оба в планах». Лицензия MIT. [npm](https://www.npmjs.com/package/@takram/three-clouds), [README three-geospatial](https://cdn.jsdelivr.net/npm/@takram/three-geospatial@0.8.0/README.md)
- В истории версий: исправлены композиция облаков и логарифмическая глубина (0.3.0), переход на worldToECEFMatrix (0.5.0). [CHANGELOG](https://app.unpkg.com/@takram/three-clouds@0.5.0/files/CHANGELOG.md)
- Атмосфера того же проекта (@takram/three-atmosphere) — реализация предрасчитанного рассеяния Bruneton, есть путь под WebGPU; требует three.js ≥ 0.182. [обзор репозитория](https://docsearch.algolia.com/mcp/docs/repo/takram-design-engineering/three-geospatial), [Takram: проект](https://www.takram.com/projects/three-geospatial)
- Для нас (оценка): лучший готовый кандидат для облаков у города (MIT, WebGL2, лог-глубина), но планета у него — Земля в ECEF, и вида из космоса нет. Нужен спайк на 1–2 дня: подставить свой радиус и матрицу мира.

### 3.2 Другие браузерные проекты
- Spiri0/volumetric-clouds: Perlin-Worley 128³, логарифмический шаг, blue noise, edge-preserving Kawase blur, временное накопление автор бросил; лицензию надо смотреть в репозитории. [three.js forum](https://discourse.threejs.org/t/efficient-volumetric-clouds/66067)
- leoawen/volumetric-clouds: FBM в 3D-текстуре, 16–128 шагов + 12 шагов света; «60 FPS на GTX 1060» по словам автора, у другого пользователя ~11 FPS на RTX 2080 (Linux) — упор в пиксели; основан на simondevyoutube/Shaders_Clouds1; лицензия не указана. [three.js forum](https://discourse.threejs.org/t/volumetric-clouds-game-ready/86598)
- leoawen/volumetric_cloud_atmosphere_scattering: планетарные облака + карта погоды + TAA + Rayleigh/Mie, плавающее начало координат, MIT. [three.js forum](https://discourse.threejs.org/t/universal-planetary-volumetric-cloud-atmosphere-engine-v-01/89553)
- Учебный разбор raymarch-облака в кубе на WebGL2 (Data3DTexture): ранний выход при непрозрачности 0,95, NB_STEPS, общая геометрия. [David Peicho](https://davidpeicho.github.io/blog/cloud-raymarching-walkthrough-part1)
- Вывод (оценка): разброс «60 FPS на 1060» vs «11 FPS на 2080» в одной демке показывает: без четвертного разрешения и репроекции браузерный raymarch на 1080p нестабилен.

---

## 4. Океан

### 4.1 Tessendorf, FFT («Simulating Ocean Water»)
- Поверхность — сумма синусоид со случайными амплитудами по спектру (Филлипс), вычисляется через FFT; патч тайлится бесшовно, но с повтором, который заметен вблизи. Сетки 128–512 обычно хватает; в «Водном мире» и «Титанике» — 2048×2048 с шагом ~3 см. Наклон (а не высота) главным образом определяет вид — от него зависит отражение. «Рваные» гребни — горизонтальное смещение; якобиан < 0 — складка (место пены). [Tessendorf, курс 2004](https://jtessen.people.clemson.edu/reports/papers_files/coursenotes2004.pdf)

### 4.2 Gerstner (GPU Gems, гл. 1)
- Синусы — округлые волны (пруд), Герстнер — острые гребни, широкие впадины; параметр Q от 0 до 1, сумма Q·w·A ≤ 1, иначе петли. В геометрии 4 волны, в карте нормалей ~15 волн, карта 256×256 каждый кадр, стоимость «пренебрежимая»; использовалось в Uru. [GPU Gems, гл. 1](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)

### 4.3 Bruneton, Neyret, Holzschuch 2010 — ровно наша задача «с земли до орбиты»
- Иерархия «геометрия → нормали → BRDF»: на каждом расстоянии геометрия упрощается, а потерянные мелкие волны уходят в нормали, а потом — в BRDF через дисперсию наклонов (по ЦПТ распределение наклонов гауссово, BRDF Росса и др.). [статья (PDF)](https://evasion.inrialpes.fr/Publications/2010/BNH10/article.pdf), [страница](https://evasion.inrialpes.fr/Publications/2010/BNH10)
- Геометрия — проекционная сетка в экранном пространстве + 60 трохоид (волн Герстнера) от 2 см до 30 м; волны короче ячейки сетки отфильтрованы (нет алиасинга и «прыжков»).
- Цифры (GeForce 8800 GTS, 1024×768, 4 м над водой, ячейки 8×8 пикс.): 52 FPS (19,2 мс: 11,1 мс волны/нормали/дисперсии + 8,1 мс свет); на 1000 м — 87 FPS, на 8000 м — 130 FPS. Стоимость растёт с числом различимых волн.
- Из космоса: рисуется просто сфера с BRDF Росса, без сетки; на проекционную сетку переходят ниже 20 000 м. Облака в статье игнорируются.
- Ограничения: только глубокая вода, нет берегов и барашков.
- Это физическая основа «блика солнца с орбиты»: шероховатость = дисперсия наклонов от ветра. Фото с МКС это подтверждают: самый яркий блик там, где море спокойнее, ветер делает поверхность шероховатой и рассеивает свет. [NASA, Mediterranean Sunglint](https://eol.jsc.nasa.gov/Collections/EarthObservatory/articles/MediterraneanSunglint.htm); ещё снимки блика: [NASA, ISS031-E-35310](https://science.nasa.gov/earth/earth-observatory/sunglint-and-clouds-off-western-south-america-78107/), [NASA, фото Кристофоретти](https://www.nasa.gov/image-article/sunglint-from-space-station/)

### 4.4 Outerra (планета целиком)
- Сумма трохоид в тайлящейся 2D-текстуре; вода на тех же патчах, что и земля. Прибой: карта расстояния до берега → сглаживание → Собель → направление волн и пены; форма разбивающейся волны — «скошенная трохоида», выбор по глубине; маска по времени, чтобы прибой не шёл по всему берегу сразу. Цвет по глубине — поглощение по каналам 7/30/70 м (R/G/B). [Outerra blog](https://outerra.blogspot.com/2011/02/ocean-rendering.html)

### 4.5 PlayerUnknown Productions (планетный океан)
- Океан на том же квадродереве, что и рельеф (не CDLOD/clipmaps): общая система координат, доступ к биомам и высотам; швы без склейки в рантайме (у каждой общей вершины один владелец). Смещение волн затухает с расстоянием, нормали — по размеру тайла; глобальные UV на всех уровнях. Волны — запечённая 100-кадровая анимация, не FFT в рантайме; на глубине волны тише. Свет «для читаемости»: IBL с регулируемой шероховатостью, экранная рефракция, цвет по виду/глубине, солнечный блик. Цель — от орбиты до берега. Пены пока нет. [PlayerUnknown Productions](https://playerunknownproductions.net/news/ocean-rendering-on-a-planetary-scale)

### 4.6 Игры с морем
- Sea of Thieves: FFT по Tessendorf; цвет — смесь глубинного и подповерхностного по углу взгляда, направлению солнца и маске гребней (из FFT); пена на гребнях и вокруг объектов (по буферу глубины), размытие с обратной связью + текстуры художников. [SIGGRAPH 2018](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf)
- Assassin's Creed IV: чтобы вода не была внутри лодки — невидимая «крышка», которая пишется только в глубину; вода продавливается маской смещения. Это вывод автора из отладки, не официальная документация. [Simon Schreibt](https://simonschreibt.de/gat/black-flag-waterplane/)
- Atlas: слайды GDC 2019 не открылись (сайт ответил ошибкой) — цифр нет.
- Star Citizen: в открытых отчётах — только перенос на Gen12 «рек, замёрзших океанов, рефракции» (2022) и волна за кораблём (2026, тестовые сборки); как устроен их океан, в открытых мной источниках не описано. [июнь 2022](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022), [The Impound](https://theimpound.com/blogs/star-citizen-wiki/planet-tech-v4), [wiki: Ocean planet — заглушка](https://starcitizen.tools/Ocean_planet)

### 4.7 Crest (Unity)
- «Технически продвинутая система океана», упор на LOD и GPU; репозиторий Crest Water 4 под MIT, Crest Water 5 — в Asset Store; требует Unity 2022.3+, без OpenGL и WebGL. [Crest docs](https://crest.readthedocs.io/en/4.14/_sources/about/introduction.rst.txt), [GitHub crest-ocean/crest](https://github.com/crest-ocean/crest)
- Для нас: код не переносится напрямую, но MIT позволяет читать и брать идеи.

### 4.8 Океан в браузере и в Godot
- three.js Water (WebGL): «простая плоская отражающая вода», планарное отражение в текстуру 512×512, нормали, sunDirection, distortionScale; только WebGLRenderer. Для WebGPU — WaterMesh (ноды, resolutionScale 0,5 по умолчанию), тоже плоская. [three.js Water](https://threejs.org/docs/pages/Water.html), [three.js WaterMesh](https://threejs.org/docs/pages/WaterMesh.html)
- На сфере эти примеры не работают: отражение делается обычной зеркальной камерой, годится только для плоскости; совет — кубкарта + прокручиваемые нормали. [three.js forum](https://discourse.threejs.org/t/ocean-water-for-curved-surfaces/42166)
- jbouny/fft-ocean: FFT-океан для three.js на WebGL, карты смещения и нормалей, проекционная сетка в экранном пространстве (64×64 / 256×256), MIT; основан на работе David Li и Aleksandr Albert. [GitHub](https://github.com/jbouny/fft-ocean)
- noniv/web-ocean: только WebGPU, без движка; FFT Tessendorf + JONSWAP, 6 каскадов 256×256 (патчи от ~1103 м до 0,26 м), CDLOD с 17 уровнями, LEAN mapping для блеска вдали, пена по якобиану, небо по Hillaire + 2 плоских слоя облаков; 6–8 мс на кадр на RTX 5070 Ti в 2560×1440; MIT. [README](https://raw.githubusercontent.com/noniv/web-ocean/main/README.md)
- Barth Paleologue: FFT-океан на WebGPU (256×256, L=10 м), время-зависимый спектр — в compute; MIT; план встроить в процедурную игру о планетах Cosmos Journeyer. [блог](https://barthpaleologue.github.io/Blog/posts/ocean-simulation-webgpu)
- Popov72/OceanDemo: WebGPU, Babylon.js, порт FFT-Ocean Ivan Pensionerov, MIT. [GitHub](https://github.com/Popov72/OceanDemo)
- GodotOceanWaves (форк 2Retr0): compute-шейдеры Godot, Stockham FFT, спектр TMA (JONSWAP + глубина), несколько каскадов, обновление каскадов по очереди (один за кадр), пена по якобиану, BSDF «как в Atlas» с GGX. [GitHub](https://github.com/sebbasim/GodotOceanWaves) — ориентир на случай перехода на Godot 4.

---

## 5. Сравнительная таблица

| Техника | Что даёт | Стоимость (из источника) | Сложность (оценка, 1 программист) | Код и лицензия | Кто использует |
|---|---|---|---|---|---|
| 2D-оболочка облаков на сфере + тени | облака с орбиты, тени на земле, почти даром | EVE Redux: тени из буфера глубины вместо перерисовки сцены ([форум KSP](https://forum.kerbalspaceprogram.com/topic/196411-19-112x-eve-redux-performance-enhanced-eve-maintenance-v11171-09092022)); мс нет | 2–4 дня | EVE — MIT (Unity, идея) | KSP + EVE; высокие облака в HZD |
| 2,5D-слой (одна выборка + свет 4 выборки) | перистые/высокие облака с объёмным светом | входит в ~2 мс Nubis ([Nubis 2022](https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf)) | 3–5 дней | свой | Horizon Forbidden West |
| Raymarch облаков (HZD/Nubis), 1/4 разрешения + 1/16 репроекция | объёмные облака вблизи, закаты, тени | ~2 мс на PS4 ([HZD 2015](https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf)); KSP2 ~5,5–9,8 мс на 2080S 1440p ([KSP2](https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit)) | 2–4 недели (с репроекцией и стыком с атмосферой) | takram (MIT), leoawen (MIT), свой | Horizon, KSP2, UE, Star Citizen |
| @takram/three-clouds | готовые облака для three.js WebGL2 у земли | M3 Max 4K High: 92–95 FPS с апскейлом ([README](https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md)) | спайк 1–2 дня, встройка ~1 нед | MIT | Takram / Eukarya (Web GIS) |
| Воксельные облака (Nubis³) | пролёт сквозь детальные облака | сопоставимо с прошлой системой на PS5 ([PS Blog](https://blog.playstation.com/?p=377555)) | месяцы | нет | Horizon Burning Shores |
| Меш-облака в буфер 1/4 + размытие | стилизованные облака на слабых GPU | мс нет ([SoT](https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf)) | 1 неделя | свой | Sea of Thieves |
| Океан: Gerstner (4 в геометрии + ~15 в нормалях) | волны у берега/с низкой высоты | карта нормалей 256² — «пренебрежимо» ([GPU Gems](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models)) | 2–4 дня | идеи открыты | Uru, Outerra |
| Океан: FFT (Tessendorf), WebGL фрагментными проходами | реалистичное море вблизи | мс нет ([jbouny](https://github.com/jbouny/fft-ocean)) | 1–2 недели | jbouny — MIT | Sea of Thieves, кино |
| Океан: FFT-каскады на WebGPU compute | море «как в AAA» | 6–8 мс кадр целиком, RTX 5070 Ti, 1440p ([web-ocean](https://raw.githubusercontent.com/noniv/web-ocean/main/README.md)) | 2–4 недели | web-ocean — MIT | веб-демо, Atlas (FFT) |
| Океан: запечённая анимация смещения | дешёвые волны на планете | мс нет ([PUP](https://playerunknownproductions.net/news/ocean-rendering-on-a-planetary-scale)) | 2–3 дня | свой | PlayerUnknown Productions |
| Переход геометрия → нормали → BRDF (Bruneton) | один океан от 2 м до орбиты, блик с орбиты | 19,2 мс на 8800 GTS у воды, дешевле с высотой ([статья](https://evasion.inrialpes.fr/Publications/2010/BNH10/article.pdf)) | 1–2 недели (только BRDF-часть — 2–3 дня) | идеи; Scatterer — GPL (не брать) | KSP Scatterer, Proland |
| Цвет по глубине (поглощение 7/30/70 м) + прибой по карте расстояния до берега | бирюза у берега, тёмная глубина, прибой | мс нет ([Outerra](https://outerra.blogspot.com/2011/02/ocean-rendering.html)) | 3–5 дней | свой | Outerra |
| three.js Water / WaterMesh | плоская вода с зеркальным отражением | лишний рендер сцены в 512² ([docs](https://threejs.org/docs/pages/Water.html)) | часы | MIT (three.js) | примеры three.js; для сферы не годится |

---

## 6. Рекомендация для Cascade

### Сейчас — первый прототип (город со взлётом, станция над головой, планета с орбиты, квантовый прыжок к луне)

Главная мысль: одна карта погоды, три способа её показать. Так делают Horizon, MSFS и Star Citizen (§2.5, §1.9, §1.8).

1. Карта погоды планеты (1–2 дня). Кубкарта примерно 6×512² (оценка): R — покрытие, G — тип облаков, B — «ветер/шероховатость моря». Генерируется один раз (шум + широтные пояса), позже — из симуляции в Rust. Та же карта в B даёт шероховатость океана для блика (§4.3: ветер гасит блик).
2. Облака с орбиты и издалека — 2D-оболочка (2–4 дня). Одна-две сферы на высоте облаков (например, ~2–3 км и ~8 км; оценка), текстура из карты покрытия + детальный шум; свет — пропускание атмосферы к солнцу (как KSP2 и takram, §1.7, §3.1), «серебристый край» через HG. Тени на землю и воду — выборка той же карты со сдвигом по направлению солнца (без отдельного прохода; идея как у EVE Redux, §2.1). Это закрывает «планету с орбиты», вид со станции и квантовый прыжок почти без затрат.
3. Небо над городом — те же 2D-слои снизу плюс 2,5D-приём (одна выборка, 3–4 шага света, как перистые в Nubis, §1.3). Высокие облака — плоские, как у Horizon (§1.1).
4. Океан, вся дальность (1–2 недели):
   - Геометрия: океан на том же квадродереве/патчах, что и рельеф (§4.5, §4.4); смещение волн затухает с расстоянием, вершины считаем относительно камеры в f32, как всё остальное.
   - Вблизи (< ~2 км, оценка): 4–6 волн Герстнера в вершинах + карта нормалей 256² из ~15–30 волн (§4.2), или запечённая анимация из FFT-тайла (§4.5) — оба дёшевы на WebGL2.
   - Дальше: только нормали; ещё дальше и с орбиты — только BRDF с шероховатостью из дисперсии наклонов (Bruneton, §4.3). Это и есть блик солнца с орбиты; шероховатость берём из канала ветра карты погоды.
   - Цвет: поглощение по глубине 7/30/70 м (§4.4), подповерхностный цвет на гребнях (§4.6, Sea of Thieves); глубина воды — из высоты рельефа.
   - Отражения: кубкарта неба/атмосферы, а не three.js Water (тот только для плоскости, §4.8).
   - Пена у берега: карта расстояния до берега → направление прибоя (Outerra, §4.4); открытое море — пена по якобиану позже.
5. Бюджет на GTX 1660 при 1080p (оценка): облака 2D + 2,5D ~0,5–1 мс, океан ~1–2 мс. Мерить в первую неделю.

### Позже

6. Объёмные облака у земли (2–4 недели): raymarch по схеме HZD/Nubis 2015–2017 только в слое высот, где летает игрок, и только в радиусе ~30–50 км от камеры (это почти весь видимый горизонт при R = 1000 км, §0). Буфер 1/4 + обновление 1 из 16 пикселей + репроекция (HZD, §1.1); для пролёта сквозь облака — без временного апскейла (Nubis Evolved, §1.3); отбрасывать «сломанные» пиксели репроекции по глубине и движению (KSP2, §1.7). Плавно заменять 2D-оболочку при снижении ниже ~10–15 км (оценка), источник плотности — та же карта погоды.
   - Сначала спайк @takram/three-clouds (MIT, WebGL2, лог-глубина): подставить свою планету вместо земного эллипсоида. Если не выйдет за 2 дня — писать своё по leoawen (MIT) и слайдам HZD/Nubis.
7. FFT-океан на WebGPU compute (2–4 недели), если переходим на WebGPURenderer: 2–3 каскада 256² вместо 6 (web-ocean тратит 6–8 мс на кадр целиком на 5070 Ti, §4.8), каскады обновлять по очереди (GodotOceanWaves, §4.8); пена по якобиану (§4.1).
8. Погода во времени: смена карты погоды за 10–30 с, как в Horizon (§2.5); облака, которые «растут и исчезают», как обещает Star Citizen (§1.8).
9. Godot 4 (если когда-нибудь): GodotOceanWaves как образец FFT на compute; объёмные облака — те же принципы.

### Чего не делать
- Не брать код Scatterer (GPLv3 + CC BY-NC-ND) в закрытую игру (§2.2).
- Не начинать с объёмных облаков на весь экран в полном разрешении: KSP2 на 2080 Super тратил до ~10 мс (§1.7).
- Не строить океан на three.js Water/WaterMesh — они плоские (§4.8).

---

## 7. Что не удалось проверить
- Слайды Frostbite 2016 (PDF) и Atlas GDC 2019 не открылись — цифр нет.
- Конкретная техника облаков Elite Dangerous, Space Engine, MSFS и океана Star Citizen в открытых источниках не найдена.
- Статья PCGH о «четвертном» режиме облаков Star Citizen (сентябрь 2026) не открылась (robots) — не используется.
- Лимит веб-поиска на этот ход исчерпан до конца сбора картинок; часть хостов картинок закрыта сетью (список — в CREDITS.md).

---

## 8. Источники (все открыты 2026-12-20)

| # | Название | Автор / издатель | Дата | URL |
|---|---|---|---|---|
| 1 | The Real-time Volumetric Cloudscapes of Horizon Zero Dawn | A. Schneider, N. Vos / Guerrilla | 2015 | https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf |
| 2 | Creating Clouds in Horizon Zero Dawn | K. Tokarev / 80.lv | 2015-08-25 | https://80.lv/articles/creating-clouds-in-horizon-zero-dawn |
| 3 | Nubis: Authoring Realtime Volumetric Cloudscapes with the Decima Engine | A. Schneider / Guerrilla | 2017 | https://advances.realtimerendering.com/s2017/Nubis%20-%20Authoring%20Realtime%20Volumetric%20Cloudscapes%20with%20the%20Decima%20Engine%20-%20Final%20.pdf |
| 4 | Nubis, Evolved (слайды) | A. Schneider / Guerrilla | 2022 | https://advances.realtimerendering.com/s2022/SIGGRAPH2022-Advances-NubisEvolved-NoVideos.pdf |
| 5 | Nubis Evolved (страница) | Guerrilla | 2022 | https://www.guerrilla-games.com/read/nubis-evolved |
| 6 | Nubis³ (страница) | Guerrilla | 2023-08-05 | https://www.guerrilla-games.com/read/nubis-cubed |
| 7 | Next-level clouds in Horizon Forbidden West: Burning Shores | Guerrilla / PlayStation Blog | 2023 | https://blog.playstation.com/?p=377555 |
| 8 | Physically Based Sky, Atmosphere and Cloud Rendering | S. Hillaire / EA Frostbite | 2016 | https://www.ea.com/news/physically-based-sky-atmosphere-and-cloud-rendering |
| 9 | Production ready sky and atmosphere (слайды) | S. Hillaire | 2020 | https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf |
| 10 | Volumetric Cloud Component in Unreal Engine | Epic Games | — | https://dev.epicgames.com/documentation/unreal-engine/volumetric-cloud-component-in-unreal-engine |
| 11 | Developer Insights #22: Sky's the Limit | Kerbal Space Program 2 (kerbalspaceprogram.com) | — | https://kerbalspaceprogram.com/news/developer-insights-22-skys-the-limit |
| 12 | Star Citizen Gets Gorgeous Volumetric Clouds | Wccftech | 2021-10-11 | https://wccftech.com/star-citizen-gets-gorgeous-volumetric-clouds-but-squadron-42-is-still-mia/ |
| 13 | Star Citizen Monthly Report February 2021 | CIG / RSI | 2021-03 | https://robertsspaceindustries.com/comm-link/transmission/18018-Star-Citizen-Monthly-Report-February-2021 |
| 14 | Squadron 42 Monthly Report June 2021 | CIG / RSI | 2021-07 | https://robertsspaceindustries.com/comm-link/transmission/18233-Squadron-42-Monthly-Report-June-2021 |
| 15 | Star Citizen Monthly Report July 2021 | CIG / RSI | 2021-08 | https://robertsspaceindustries.com/comm-link/transmission/18251-Star-Citizen-Monthly-Report-July-2021 |
| 16 | Star Citizen Monthly Report June 2022 | CIG / starcitizen.tools | 2022 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_June_2022 |
| 17 | Star Citizen Monthly Report July 2026 | CIG / starcitizen.tools | 2026 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026 |
| 18 | Star Citizen Monthly Report August 2026 | CIG / starcitizen.tools | 2026 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2026 |
| 19 | Cloud Imperium shows an impressive StarEngine tech demo | DSOGaming | 2023-10-22 | https://www.dsogaming.com/videotrailer-news/cloud-imperium-shows-an-impressive-starengine-tech-demo/ |
| 20 | CitizenCon 2954: Brave New Worlds | Scopique (блог) | 2024-10-21 | https://scopique.github.io/scopique_blog/posts/2024/10/21/citizencon-2954-brave-new-worlds/ |
| 21 | Ocean planet (wiki) | starcitizen.tools | — | https://starcitizen.tools/Ocean_planet |
| 22 | Planet Tech v4 / новости Alpha 5.0 | The Impound | 2026-12 | https://theimpound.com/blogs/star-citizen-wiki/planet-tech-v4 |
| 23 | Star Citizen Alpha 3.8 goes live (погода microTech) | Neowin | — | https://www.neowin.net/news/star-citizen-alpha-380-goes-live-with-the-microtech-planet-weather-effects-and-more/ |
| 24 | Flight Simulator's volumetric clouds are stunning | PC Gamer | — | https://www.pcgamer.com/flight-simulators-volumetric-clouds-are-stunning-in-new-images-and-in-motion |
| 25 | How Microsoft Flight Simulator creates its realistic weather | PC Gamer | — | https://pcgamer.com/heres-how-microsoft-flight-simulator-creates-its-realistic-weather |
| 26 | Real-Time Rendering of Atmospheric Clouds (магистерская) | Parker Ford / UW Bothell | 2024 | https://digital.lib.washington.edu/researchworks/items/fdd6d0c2-e3fa-4914-9735-62177b690370 |
| 27 | EVE: Environmental Visual Enhancements | CurseForge (WarwickAllison) | — | https://www.curseforge.com/kerbal/ksp-mods/eve-environmental-visual-enhancements |
| 28 | EVE Redux (тема форума) | blackrack / форум KSP | 2022 | https://forum.kerbalspaceprogram.com/topic/196411-19-112x-eve-redux-performance-enhanced-eve-maintenance-v11171-09092022 |
| 29 | Scatterer (SpaceDock) | blackrack | — | https://spacedock.info/mod/141/Scatterer |
| 30 | Scatterer (исходники) | Ghassen Lahmar | 2015–2022 | https://github.com/LGhassen/Scatterer/ |
| 31 | The Technical Art of Sea of Thieves | Ang / Rare, SIGGRAPH Talks | 2018 | https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf |
| 32 | 2D cloud texture (тема форума) | форум Frontier | — | https://forums.frontier.co.uk/threads/2d-cloud-texture.627604 |
| 33 | How Frontier rebuilt planets for Elite Dangerous: Odyssey | PC Gamer | — | https://www.pcgamer.com/heres-how-frontier-rebuilt-a-galaxys-worth-of-planets-for-elite-dangerous-odyssey |
| 34 | SpaceEngine blog (ноябрь 2020) | SpaceEngine | 2020-11 | https://spaceengine.org/news/blog201113 |
| 35 | @takram/three-clouds README 0.7.4 | Takram | 2025–2026 | https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md |
| 36 | @takram/three-clouds (npm) | Takram | — | https://www.npmjs.com/package/@takram/three-clouds |
| 37 | @takram/three-clouds CHANGELOG 0.5.0 | Takram | — | https://app.unpkg.com/@takram/three-clouds@0.5.0/files/CHANGELOG.md |
| 38 | @takram/three-geospatial README 0.8.0 | Takram | — | https://cdn.jsdelivr.net/npm/@takram/three-geospatial@0.8.0/README.md |
| 39 | three-geospatial (обзор репозитория) | Algolia DocSearch | 2026-08-01 (ветка main) | https://docsearch.algolia.com/mcp/docs/repo/takram-design-engineering/three-geospatial |
| 40 | Geospatial Rendering in Three.js (проект) | Takram | 2025 | https://www.takram.com/projects/three-geospatial |
| 41 | Efficient volumetric clouds | three.js forum | — | https://discourse.threejs.org/t/efficient-volumetric-clouds/66067 |
| 42 | Volumetric clouds — game ready | three.js forum (leoawen) | — | https://discourse.threejs.org/t/volumetric-clouds-game-ready/86598 |
| 43 | Universal Planetary Volumetric Cloud & Atmosphere Engine v0.1 | three.js forum (leoawen) | — | https://discourse.threejs.org/t/universal-planetary-volumetric-cloud-atmosphere-engine-v-01/89553 |
| 44 | Behind The Scene: Cloud Raymarching Demo | David Peicho | — | https://davidpeicho.github.io/blog/cloud-raymarching-walkthrough-part1 |
| 45 | Simulating Ocean Water (курс 2004) | J. Tessendorf | 2004 | https://jtessen.people.clemson.edu/reports/papers_files/coursenotes2004.pdf |
| 46 | GPU Gems, ch. 1: Effective Water Simulation from Physical Models | NVIDIA GPU Gems (система из Uru, Cyan Worlds) | 2004 | https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models |
| 47 | Real-time Realistic Ocean Lighting… (страница) | Bruneton, Neyret, Holzschuch / INRIA | 2010 | https://evasion.inrialpes.fr/Publications/2010/BNH10 |
| 48 | Real-time Realistic Ocean Lighting… (статья PDF) | Bruneton, Neyret, Holzschuch, CGF 29(2) | 2010 | https://evasion.inrialpes.fr/Publications/2010/BNH10/article.pdf |
| 49 | Ocean rendering | Outerra (blog) | 2011-02 | https://outerra.blogspot.com/2011/02/ocean-rendering.html |
| 50 | Ocean Rendering on a Planetary Scale | PlayerUnknown Productions | — | https://playerunknownproductions.net/news/ocean-rendering-on-a-planetary-scale |
| 51 | Black Flag Waterplane | Simon Schreibt | — | https://simonschreibt.de/gat/black-flag-waterplane/ |
| 52 | Crest — Introduction (docs 4.14) | Wave Harmonic | — | https://crest.readthedocs.io/en/4.14/_sources/about/introduction.rst.txt |
| 53 | crest-ocean/crest | Wave Harmonic / GitHub | — | https://github.com/crest-ocean/crest |
| 54 | Water (three.js docs) | three.js | — | https://threejs.org/docs/pages/Water.html |
| 55 | WaterMesh (three.js docs) | three.js | — | https://threejs.org/docs/pages/WaterMesh.html |
| 56 | Ocean Water for curved surfaces | three.js forum | — | https://discourse.threejs.org/t/ocean-water-for-curved-surfaces/42166 |
| 57 | jbouny/fft-ocean | jbouny / GitHub | — | https://github.com/jbouny/fft-ocean |
| 58 | noniv/web-ocean README | noniv / GitHub | ≤2026-12 | https://raw.githubusercontent.com/noniv/web-ocean/main/README.md |
| 59 | Ocean Simulation with FFT and WebGPU | Barthélemy Paléologue | — | https://barthpaleologue.github.io/Blog/posts/ocean-simulation-webgpu |
| 60 | Popov72/OceanDemo | Popov72 / GitHub | — | https://github.com/Popov72/OceanDemo |
| 61 | GodotOceanWaves (форк) | sebbasim / GitHub | — | https://github.com/sebbasim/GodotOceanWaves |
| 62 | Sunglint from Space Station | NASA / ESA (S. Cristoforetti) | 2015-05-21 | https://www.nasa.gov/image-article/sunglint-from-space-station/ |
| 63 | Sunglint and Clouds off Western South America | NASA Earth Observatory | 2012-05-28 | https://science.nasa.gov/earth/earth-observatory/sunglint-and-clouds-off-western-south-america-78107/ |
| 64 | Mediterranean Sunglint | NASA JSC (Earth Observatory) | 2020-06-14 | https://eol.jsc.nasa.gov/Collections/EarthObservatory/articles/MediterraneanSunglint.htm |

Не открылись (не считаются источниками): HAL-страница статьи Bruneton (антибот), слайды Frostbite 2016 PDF, слайды Atlas GDC 2019 PDF, PCGH о режиме облаков Star Citizen (сентябрь 2026), Water.js на sources.debian.org (антибот).

Картинки: /mnt/project-files/cascade/practices/images/ПВ-038/clouds-ocean/ (10 файлов, авторство — CREDITS.md там же).
