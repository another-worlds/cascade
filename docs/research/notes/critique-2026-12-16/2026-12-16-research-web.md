# Критика трёх срезов: практики ремесла из сети (2026-12-16)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/critique-2026-12-16/research-web.md`. The critique of three slices of 16 December. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Критика трёх срезов: практики ремесла из сети (2026-12-16) (полный текст)

Заметки для разбора трёх браузерных срезов Cascade: грузовой (корабль, кабина, трюм, стыковка, луч), пеший бой (оружие, ADS, браслет, терминалы, PiP-прицелы) и верстак (сборка оружия, проба). Речь о качестве исполнения, а не о геймплее.

Здесь только то, чего нет в прежних заметках. Уже разобрано, ссылаемся, не повторяем:
- PiP-прицелы, цена второго прохода, частота и разрешение цели, мыло от TAA: `../fps-combat/research/04-pip-tactility.md`, раздел 1, и `05-screens-mods-indicators.md`, раздел 7.
- Зум в экран, режим взаимодействия Star Citizen, одна подсказка в радиусе ~2 м: `05-screens-mods-indicators.md`, раздел 2.
- Базовый бюджет three.js (draw calls, инстансинг, ≤3 динамических источника, DPR, KTX2 «в 4–8 раз»), выбор ACES/AgX в общих словах, чек-лист скриншота из 10 пунктов: `05-screens-mods-indicators.md`, разделы 6 и 7.
- Запечённый свет, GTAO/SSAO, объёмный свет на WebGPU, HRTF-звук: `../tactile-slice/research-tactile-feel.md`, часть 3.
- «Сок» (Vlambeer, обзор Pichlmair и Johansen, хитлаг Smash, порог 0,1 с NN/g): там же, пример 15.
- Диссертация «Beyond the HUD», Alien: Isolation (VHS, ЭЛТ), mobiGlas: `04-pip-tactility.md`, раздел 1.

Обозначения: **[вывод]** — наш вывод, не факт источника; **[не проверено]** — не подтверждено открытой страницей.

## Открытые источники

Все страницы ниже открыты и прочитаны 2026-12-16 (через WebFetch; у части страниц инструмент отдал сохранённую копию).

1. three.js manual, Color Management — https://threejs.org/manual/en/color-management
2. three.js forum, Tone Mapping Overview — https://discourse.threejs.org/t/tone-mapping-overview/75204
3. Don McCurdy, Choosing texture formats for WebGL and WebGPU (2024-02-11) — https://www.donmccurdy.com/2024/02/11/web-texture-formats/
4. three.js manual, Shadows — https://threejs.org/manual/en/shadows.html
5. three.js docs, CSM — https://threejs.org/docs/pages/CSM.html
6. three.js forum, Shadow pixelation in r182 (PCFSoftShadowMap устарел) — https://discourse.threejs.org/t/shadow-pixelation-issue-in-three-js-0-182-0/88746
7. N8AO README — https://github.com/N8python/n8ao
8. three.js forum, selective bloom without layers (donmccurdy) — https://discourse.threejs.org/t/how-to-get-selective-bloom-to-work-without-layers/57728
9. three.js forum, glowing item through wall (drcmda) — https://discourse.threejs.org/t/glowing-item-looking-through-wall-selective-bloom/43053
10. three.js docs, RoomEnvironment — https://threejs.org/docs/pages/RoomEnvironment.html
11. three.js forum, Lighting for interior (Mugen87, looeee) — https://discourse.threejs.org/t/lighting-for-interior/6364
12. three.js manual, Fog — https://threejs.org/manual/en/fog.html
13. three.js docs, BatchedMesh — https://threejs.org/docs/pages/BatchedMesh.html
14. three.js docs, Texture — https://threejs.org/docs/pages/Texture.html
15. three.js forum, antialiasing with EffectComposer (drcmda, Mugen87) — https://discourse.threejs.org/t/how-to-set-antialiasing-while-using-effectcomposer-in-three-js-r130/28218
16. three.js forum, performance of AA techniques — https://discourse.threejs.org/t/performance-of-different-antialiasing-techniques/56740
17. three.js forum, transparency problem (Mugen87, gkjohnson, donmccurdy) — https://discourse.threejs.org/t/threejs-and-the-transparent-problem/11553
18. pmndrs detect-gpu README — https://cdn.jsdelivr.net/npm/@pmndrs/detect-gpu@6.0.15/README.md
19. stats-gl README — https://github.com/RenaudRohlinger/stats-gl
20. web.dev, RAIL — https://web.dev/articles/rail
21. Unreal Engine docs, First Person Rendering — https://dev.epicgames.com/documentation/en-us/unreal-engine/first-person-rendering
22. Unreal forum, First Person Viewmodel Correction — https://forums.unrealengine.com/t/first-person-viewmodel-correction-z-clipping-and-separate-fov/147783
23. Flax docs, HOWTO: Render FPS weapon — https://docs.flaxengine.com/manual/graphics/tutorials/render-fps-weapon.html
24. three.js forum, Rendering a gun on another layer — https://discourse.threejs.org/t/rendering-a-gun-on-another-layer/80805
25. TotalCSGO, viewmodel_fov — https://totalcsgo.com/commands/viewmodelfov
26. Wolfire, GDC13 Animation Bootcamp summary (Ryan Duffin, «Giving Purpose to 1st Person Animation») — https://wolfire-blog.appspot.com/2013/04/GDC13-Summary-Animation-Bootcamp-Part-5-6
27. PC Gamer, Infinity Ward animator AMA — https://www.pcgamer.com/informative-infinity-ward-animator-talks-fps-design-animations/
28. GDC Vault, The First Person Animation of Overwatch (описание) — https://www.gdcvault.com/play/1024319/
29. Unreal Engine spotlight, Insurgency: Sandstorm (2018) — https://www.unrealengine.com/spotlights/how-insurgency-sandstorm-raises-the-bar-for-realistic-first-person-shooters
30. Xbox Wire, Insurgency: Sandstorm immersion (2021) — https://news.xbox.com/en-us/2021/09/13/creating-immersion-and-intensity-in-insurgency-sandstorm/
31. EA Motive, The Making of VR part 1 (Star Wars: Squadrons) — https://ea.com/studios/motive/news/the-making-of-vr-part-1
32. PC Gamer, Star Citizen cockpit improvements — https://pcgamer.com/latest-star-citizen-video-shows-off-future-cockpit-improvements
33. NVIDIA, Depth Precision Visualized — https://developer.nvidia.com/content/depth-precision-visualized
34. Wikipedia, Design Eye Position — https://en.wikipedia.org/wiki/Design_Eye_Position
35. Carleton GI 2018, viewpoint snapping (обзор причин укачивания) — https://www.csit.carleton.ca/~rteather/pdfs/GI_2018_viewpoint_snapping.pdf
36. Howling Moon, Improved Lerp Smoothing — https://howlingmoonsoftware.com/improved-lerp-smoothing/
37. Daniel Holden, Spring-It-On — https://theorangeduck.com/page/spring-roll-call
38. Microsoft Learn, Mixed Reality Typography — https://learn.microsoft.com/en-us/windows/mixed-reality/design/typography
39. Meta, VR typography — https://developers.meta.com/vr/design/styles_typography/
40. three.js forum, VR font rendering bitmap vs SDF — https://discourse.threejs.org/t/vr-web-applications-font-rendering-issues-bitmap-vs-sdf/93545
41. troika-three-text (npm) — https://www.npmjs.com/package/troika-three-text
42. Game Developer, Dead Space UI talk (Dino Ignacio, GDC 2013) — https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface
43. EA, Accessibility and Player Choice in Dead Space (2023) — https://www.ea.com/news/accessibility-and-player-choice-in-dead-space
44. Peacocke и др., York University (EC 2018), HUD vs альтернативы в FPS — https://www.yorku.ca/mack/ec2018.html
45. ArtStation Magazine, The Importance of UI in Star Citizen (2020) — https://magazine.artstation.com/2020/10/the-importance-of-ui-in-star-citizen
46. Meta Horizon, Art preproduction — https://developers.meta.com/horizon/design/art-preproduction/
47. Game Developer, How Valve makes art to enhance gameplay — https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay
48. Game Developer, Antonov on Half-Life 2 visual design (GDC Lyon 2007) — https://www.gamedeveloper.com/game-platforms/gdc-lyon-antonov-talks-visual-design-i-half-life-2-i-
49. Game Developer, How Shedworks refined Sable for readability — https://www.gamedeveloper.com/marketing/how-shedworks-refined-the-art-of-sable-in-pursuit-of-readability
50. Game Developer, How to reduce visual confusion in your game — https://gamedeveloper.com/design/how-to-reduce-visual-confusion-in-your-game
51. 80.lv, Art Production of Prey — https://80.lv/articles/art-production-of-prey/
52. Frozenbyte wiki, Level Art Phases — https://wiki.frozenbyte.com/index.php/Level_Art:_The_Level_Art_Phases
53. Clinton Keith, Why we should stop saying vertical slices (2011) — https://gamedeveloper.com/design/why-we-should-stop-saying-vertical-slices-
54. Playwright, Visual comparisons — https://playwright.dev/docs/test-snapshots
55. Playwright, SnapshotAssertions — https://playwright.dev/docs/api/class-snapshotassertions
56. NVIDIA blog, FLIP — https://developer.nvidia.com/blog/flip-a-difference-evaluator-for-alternating-images
57. NVIDIA Research, FLIP publication — https://research.nvidia.com/publication/flip.md
58. Wikipedia, SSIM — https://en.wikipedia.org/wiki/Structural_similarity_index_measure
59. Unreal docs, Screenshot Comparison Tool — https://dev.epicgames.com/documentation/en-us/unreal-engine/screenshot-comparison-tool-in-unreal-engine
60. Unity Graphics Test Framework, ImageComparisonSettings — https://docs.unity3d.com/Packages/com.unity.testframework.graphics@7.3/api/UnityEngine.TestTools.Graphics.ImageComparisonSettings.html
61. Unity blog, Performance benchmarking in Unity (2018) — https://unity.com/blog/engine-platform/performance-benchmarking-in-unity-how-to-get-started
62. three.js issue #28296, E2E screenshot tests broken — https://www.github.com/mrdoob/three.js/issues/28296
63. Chrome for Developers, Supercharge Web AI testing (GPU в headless Chrome) — https://developer.chrome.com/blog/supercharge-web-ai-testing
64. Game Developer, How Rare automates testing in Sea of Thieves (part 4) — https://gamedeveloper.com/design/how-rare-automates-testing-for-ai-and-more-in-sea-of-thieves-part-4-of-4-
65. GlitchBench (CVPR 2024) — https://arxiv.org/html/2312.05291v2
66. VideoGameQA-Bench (NeurIPS 2025) — https://arxiv.org/html/2505.15952v2
67. EA SEED, CNN glitch detection (аннотация) — https://www.ea.com/seed/news/using-deep-convolutional-neural-networks-detect-glitches
68. Spjut и др., NVIDIA, Latency of 30 ms Benefits First Person Targeting (SIGGRAPH Asia 2019) — https://research.nvidia.com/sites/default/files/pubs/2019-11_Latency-of-30/FPS_Tasks_sa2019_AuthorVersion.pdf
69. web.dev, Disable mouse acceleration — https://web.dev/articles/disable-mouse-acceleration
70. Chrome for Developers, Low-latency rendering with desynchronized — https://developer.chrome.com/blog/desynchronized
71. MDN, AudioContext options (latencyHint) — https://developer.mozilla.org/en-US/docs/Web/API/AudioContextOptions
72. web.dev, Audio output latency — https://web.dev/articles/audio-output-latency.md.txt
73. MDN, GamepadHapticActuator.playEffect — https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect
74. Designing Sound, Chuck Russom: gun sound design (2010) — https://designingsound.org/2010/04/chuck-russom-special-gun-sound-design/
75. PC Gamer, How Overwatch uses sound — https://pcgamer.com/how-overwatch-uses-sound-to-pinpoint-threats-you-cant-see
76. Kotaku, Overwatch hit sound — https://kotaku.com/the-sound-of-a-hit-in-overwatch-is-made-by-beer-1778482754
77. Bevy, 2D screen shake (модель «травмы» по докладу Squirrel Eiserloh, GDC 2016) — https://bevy.org/examples/camera/2d-screen-shake/
78. Game Developer, Steve Swink, Principles of Virtual Sensation — https://www.gamedeveloper.com/design/principles-of-virtual-sensation

Открыты, но нужного там нет (не опираемся): Game Feel: The Secret Ingredient (Swink, без чисел), лекция Rutgers по game feel (без чисел), страница CryEngine о процедурной анимации оружия (отдалась только навигация), Unreal Fest о тестах Sea of Thieves (только анонс), Star Citizen Spectrum о новых ЭЛТ-MFD (только заголовок), Simulation Daily о MFD (без деталей), HUDs&GUIs SC часть 2 (без MFD).

---

## Важная находка по коду срезов (для критики)

Это не практика, а факт из файлов срезов, который меняет вес многих пунктов ниже.

- Все три среза работают на **three.js r149** (январь 2023): `slices/*/three.min.js`, строка `REVISION="149"`. В r149 ещё нет AgX (появился позже) и Khronos PBR Neutral, нет BatchedMesh, нет `outputColorSpace` (там старый `outputEncoding`), освещение по умолчанию «легаси» (не физические единицы). **[вывод]** Часть «современных» приёмов из этой заметки требует обновления движка; это первое решение по качеству картинки.
- Грузовой срез и верстак ставят `ColorManagement.legacyMode = false` и `outputEncoding = sRGBEncoding`. В `fps3/main.js` есть `outputEncoding = sRGBEncoding`, но строки `legacyMode = false` нет. **[вывод]** Тогда hex-цвета материалов боевого среза трактуются иначе, чем в двух других: одинаковый «#3a4250» даст разный тон. Это надо проверить глазами и кодом.
- Тип теней `PCFSoftShadowMap` в грузовом срезе и на верстаке. В свежих версиях three.js он устарел для WebGL (см. A-8).
- Маркеры и луч рисуются с `depthTest: false` (`fps3/main.js:198`, `fps3/actors.js:303`, `cargo/src/06e-tbeam.js:21`). Это сознательный приём «поверх всего», но именно так элементы видны сквозь стены (см. C-7).
- Сглаживание FOV в `fps2/main.js:810`: `lerp(fov, fovT, min(1, dt*12))`. Это не независимо от частоты кадров (см. B-10).

---

## A. Качество картинки в three.js / WebGL

1. **Рабочее пространство линейное, вывод в sRGB; ошибка на входе и на выходе не компенсирует друг друга.** Цветные текстуры (`map`, `emissiveMap`) помечаются sRGB, данные (`normalMap`, `roughnessMap`) остаются без цветового пространства, EXR env/light-карты линейные. Если ошибиться и там и там, «цвета смещаются при другом свете, тени выжжены и менее мягкие», и подкрутка яркости ламп это не лечит. Источник: [1].
2. **С постобработкой перевод в sRGB делает только OutputPass, ровно один раз.** Двойное преобразование осветляет кадр, пропущенное затемняет. Свои `ShaderMaterial` обязаны сами вставить `colorspace_fragment`. Render target в sRGB хватает 8 бит, в линейном нужен half float (≥12 бит). Источник: [1].
3. **Выбор тонмаппера — выбор «вида», а не мелочь.** ACES меняет оттенок, а не только яркость: «оранжевые станут жёлтыми, вода циановой», картинка контрастнее и темнее. AgX нарочно низкоконтрастный, база под собственный грейдинг (комментарий donmccurdy). Neutral (Khronos PBR) точно передаёт цвет, для витрин продукта. Источник: [2]. **[вывод]** Для оружия и «паспорта вещи» на верстаке, где важен точный цвет металла и маркировки, ACES крадёт цвет; проверить хотя бы сравнением кадров.
4. **Окружение (IBL) обязательно для PBR-металла, но для интерьера бесконечная карта неточна.** RoomEnvironment + PMREMGenerator даёт готовую «комнату» для `scene.environment` [10]. В интерьере env-карта «предполагает окружение на бесконечности», поэтому для помещений советуют зонды света или подобное (looeee), а вид «как в витрине» без AO-карт и лайтмапов «невозможен» одними лампами (Mugen87) [11].
5. **Текстуры в PNG/JPEG стоят в видеопамяти как несжатые.** Формула `w × h × 4 × 1,333`; 4096² с мипами — около 90 МБ «независимо от размера файла». ETC1S по умолчанию для цвета, UASTC для нормалей (ETC1S на них плох); KTX2 — контейнер, HDR не поддерживает. Источник: [3].
6. **Для текстур под углом (пол, стены коридора, экраны сбоку) нужна анизотропия.** По умолчанию `anisotropy = 1`; большее значение даёт «менее мутный результат, чем обычный мипмап» ценой выборок. Мипмапы и `LinearMipmapLinearFilter` включены по умолчанию. Источник: [14].
7. **Тени — главный пожиратель кадра; каждая тенящая лампа перерисовывает сцену, точечная — 6 раз.** Рамку теневой камеры подгоняют как можно теснее (иначе «тени блочные»), `mapSize` по умолчанию 512, проверка через `CameraHelper`, дешёвая замена — «пятно-тень» на плоскости с `depthWrite: false`. Источник: [4].
8. **Для больших сцен (ангар, станция с улицы) — каскадные тени, а не одна огромная карта.** CSM-аддон: 3 каскада, карта 2048 по умолчанию, режим `practical`, `fade` между каскадами выключен по умолчанию [5]. В новых версиях `PCFSoftShadowMap` объявлен устаревшим для WebGL: «PCFShadowMap теперь тоже мягкий» [6].
9. **SSAO в браузере укладывается в миллисекунду, если считать вполовину.** N8AO: half-res даёт «обычно 2–4×»; режим Medium 16/8 сэмплов ≈0,7–0,78 мс в 1080p на Apple M5 Max, Ultra ≈2,0–2,5 мс; радиус в мировых единицах «на 1–2 порядка меньше масштаба сцены»; аппаратное MSAA с AO не работает, советуют SMAA. Источник: [7]. **[вывод]** На средних ноутбуках с встройкой цифры в разы хуже; мерить.
10. **Свечение экранов делают через HDR-эмиссию выше порога bloom, а не «выборочный bloom» слоями.** donmccurdy: порог больше 1 (например 2), эмиссия выше порога, цель HalfFloat, тонмаппинг и гамма в конце, после bloom [8]. Выборочный bloom на слоях теряет запись глубины, и свечение видно сквозь стены (drcmda); лечится `toneMapped: false` у светящихся материалов и порогом 1 [9].
11. **С EffectComposer штатное сглаживание канваса теряется.** Решение: multisample render target (`samples` 4–8) на WebGL2, тогда SMAA/FXAA не нужны (drcmda); часть проходов с мультисэмплингом ломается (Mugen87) [15]. Субъективный рейтинг на форуме: FXAA «грубый», TAA красивый, но дорогой, `samples: 4` «лучше, чем ничего» [16].
12. **Туман и фон — один цвет; внутренним материалам туман выключают.** Иначе «стена в дальнем конце комнаты выглядит как в тумане». `Fog` управляем по ближней/дальней границе, `FogExp2` реалистичнее. Источник: [12].
13. **BatchedMesh объединяет разные геометрии с одним материалом в один вызов; есть поштучное отсечение и сортировка.** `perObjectFrustumCulled` и `sortObjects` включены по умолчанию; bounding box не считается сам. Источник: [13]. **[вывод]** Для ящиков, контейнеров и деталей верстака разной формы, но одного материала-атласа; в r149 его нет.
14. **Бюджет кадра в браузере меньше 16,7 мс.** RAIL: «каждый кадр за 10 мс или меньше», потому что около 6 мс уходит браузеру; ответ на ввод за 100 мс, обработка ввода за 50 мс. Источник: [20].
15. **Качество подбирают по классу видеокарты, а не по догадке.** detect-gpu: уровни 0–3 по бенчмарку (<15, ≥15, ≥30, ≥60 fps), уровень 0 — запасной вариант без WebGL. Источник: [18]. GPU-время кадра можно мерить в самой странице через timer query (stats-gl, `trackGPU`; в Safari включается флагом) [19].
16. **Прозрачное не пишет глубину и рисуется после непрозрачного, от дальнего к ближнему.** Для вырезов (решётки, сетки) — `alphaTest` без `transparent`; «волшебного ответа нет» (gkjohnson). Источник: [17].

**Что проверить в прототипе (A):**
- Версия three.js и всё, что из неё следует (AgX/Neutral, BatchedMesh, PCFShadowMap, физические единицы света).
- Один и тот же цветовой режим во всех срезах (`legacyMode`/`ColorManagement`, `outputEncoding`), одна разметка цвет/данные у текстур.
- Сравнение кадра ACES / AgX / Neutral на одной сцене верстака: цвет металла, маркировка, экраны.
- Есть ли env-карта у металла; не «плавает» ли блеск металла в тесном помещении.
- Число тенящих ламп, размер и теснота рамки тени, каскады для больших пространств.
- AO: запечённое или экранное, цена в мс на целевом ноутбуке.
- Экраны и индикаторы светятся через HDR-эмиссию, не через `depthTest: false`.
- Сглаживание после постобработки (зубцы на тонких деталях оружия).
- `renderer.info.render.calls` и GPU-мс на трёх заранее выбранных точках обзора каждого среза.

## B. Камера и вьюмодель от первого лица, кабина

17. **Оружие и руки рисуют со своим FOV, отдельно от мира.** Unreal 5.x: примитивы «First Person» рисуются с отдельным «First Person Field of View» [21]. CS2: `viewmodel_fov` по умолчанию 60, максимум 68 [25]. Flax: отдельный проход оружия, свой FOV 60° по умолчанию (30–120), ближняя плоскость 0,1 [23].
18. **Чтобы оружие не входило в стену, его геометрию «сплющивают» к камере.** Unreal: First Person Scale сжимает меш к камере; «слишком малое значение — меш исчезает»; правильный вид только из камеры [21]. Вариант материала: Z-масштаб 0…1 (пример: FOV камеры 135, оружия 105, Z 0,4), ближняя плоскость 0,5, «0 ломает рендер» [22].
19. **В three.js — два прохода с очисткой глубины между ними.** `autoClear = false; clear(); render(scene, cam); clearDepth(); render(gunScene, gunCam)`. Свет копируют в сцену оружия; теневые карты на втором проходе не пересчитывают; дым мира тогда не ложится поверх оружия. Альтернатива `depthTest: false` + `renderOrder` проще, но оружие «всегда поверх дыма и всего остального». Источник: [24].
20. **Отдельно нарисованное оружие не отбрасывает тень в мир; для этого нужен невидимый «мировой» двойник.** Unreal: самотень оружия на руки отдельной настройкой, тень на пол — от меша World Space Representation [21]. **[вывод]** Если в срезе руки и оружие не дают тени и не принимают свет от ближайшей лампы, они выглядят наклейкой.
21. **Ближняя плоскость решает точность глубины сильнее всего.** Приближение near «поднимает» диапазон к асимптоте 1/z; дальняя плоскость почти не влияет. Лучший рецепт — float-глубина с обратным Z. Источник: [33]. **[вывод]** near = 0,02–0,05 м во всех срезах при far до 60 000 и логарифмической глубине в грузовом; логарифмическая глубина ломает раннее отсечение по глубине и стоит производительности (заголовок темы на форуме three.js, [не проверено]).
22. **Движение камеры анимацией — только когда игрок не целится.** Duffin (GDC 2013): камера усиливает удар магазина или отдачу тяжёлой винтовки, но мешает прицеливанию и укачивает, поэтому — на перезарядке, ударе прикладом, спринте. Оружие «ставят как актёра на сцене»: видно и говорит, но закрывает мир как можно меньше; кадрировку подбирали по золотой спирали. Время ADS, перезарядки и смены оружия и есть «вес» оружия. Источник: [26].
23. **Основная работа над анимацией оружия — перезарядка.** Аниматор Infinity Ward: «около 75 % времени и больше» уходит на перезарядки; полный набор состояний — тактическая и пустая перезарядка, достать, убрать, ADS; антиципация нужна, без неё «выглядит неловко»; «полный реализм часто скучный и плоский». Источник: [27]. Overwatch ставит задачу так: «как McCree перезарядит револьвер, и уложится ли он в 45 кадров» [28].
24. **Пуля летит из дула, а не из центра экрана.** Insurgency: Sandstorm: «следи, куда смотрит дуло, туда и пойдут пули»; прицела нет без коллиматора; PiP увеличивает только окуляр. Источник: [30], [29].
25. **В кабине корабль вращается вокруг точки глаз пилота, а не центра масс.** Squadrons: «опорная точка вращения всегда в позиции глаз пилота»; важная информация только там, где её видно прямо или периферией; не-диегетический интерфейс внутри кабины и не пересекает геометрию; при выходе головы за пределы кабины камера уходит в чёрное. Источник: [31].
26. **«Точка глаза» — опорная точка компоновки кабины.** Design Eye Position: экраны наклонены к ней, чтобы символы читались без параллакса; понятие из MIL-STD-1333A. Источник: [34]. Star Citizen обещал направленные эффекты урона, раскачивание кабины от попаданий и анимацию нажатия кнопок при стрельбе [32].
27. **Вращение укачивает сильнее перемещения; рывки хуже плавного движения.** Обзор: вращательное движение вызывает больше тошноты, чем поступательное; лестница тяжелее пандуса из-за рывков; смена скорости или направления хуже ровного хода. Источник: [35].
28. **Сглаживание вида, качания и FOV должно быть независимо от частоты кадров.** `lerp(a, b, k*dt)` зависит от FPS и при `k*dt > 1` срывается; правильно `lerp(x, g, 1 - 2^(-dt/halflife))` [37] или `exp2(-rate*dt)`, где rate в 1/с [36]. Критически демпфированная пружина даёт непрерывную скорость и не дёргается при смене цели [37].

**Что проверить в прототипе (B):**
- Есть ли у вьюмодели свой FOV и свой проход; входит ли ствол в стену у двери и у ящика.
- Не меняется ли вид оружия при смене FOV в ADS и спринте (в `fps2` FOV 56–78).
- Принимают ли руки и оружие свет ближайшей лампы, есть ли самотень и тень на полу.
- Где точка глаз в кабине: видны ли нос корабля, приборы и посадочная площадка одновременно; вращается ли корабль вокруг глаз.
- Видна ли важная информация кабины без поворота головы.
- Нет ли камерной тряски в момент прицеливания; есть ли тряска на перезарядке и тяжёлых действиях.
- Все сглаживания через `exp(-k·dt)` или пружину; одинаковое ощущение на 30, 60 и 144 Гц.
- near/far и z-конфликты на дальних объектах станций.

## C. Интерфейс в мире: экраны, браслет, терминалы

29. **Размер текста в мире задают угловым размером, а не пикселями.** HoloLens: минимум 0,35–0,4° на 2 м (≈12–14 мм высоты), комфортно 0,6–0,75° (≈21–26 мм); на 45 см минимум 0,4–0,5° (3,1–3,9 мм), комфортно 0,65–0,8° (5,1–6,3 мм). Тонкие начертания ниже 42 pt «дрожат», не больше двух семейств шрифтов, белый текст на тёмной подложке. Источник: [38]. Meta для VR-панелей: минимум 14 px, комфортно 18 px и больше, тонкие начертания хуже жирных [39].
30. **Для чётких надписей в мире — SDF-текст, но с оговорками.** troika-three-text строит SDF-глифы в воркере, работает с материалами three.js (свет, туман), поддерживает обводку; woff2 не читает, геометрия появляется асинхронно, с постобработкой нужен обход [41]. Практик на форуме: SDF на расстоянии дал «мерцание» и был не намного чётче; настоящей причиной мыла оказалось разрешение буфера кадра [40].
31. **Диегетика не всегда лучше HUD; выбор по типу информации.** Опыт на 3 играх-моделях: счётчик патронов на оружии лучше всех других вариантов; здоровье лучше на HUD; диегетический компас хуже всех для навигации; «наши результаты не поддерживают совет использовать альтернативные дисплеи при любой возможности». Источник: [44]. **[вывод]** Браслет и терминалы в мире — правильно для фикции, но важное в бою (ранение, угроза) не должно требовать поднять руку.
32. **Цель диегетики — убрать «стену безопасности» между игроком и игрой.** Dead Space: интерфейс стал частью мира, чтобы «убрать стену безопасности между игроком и игрой» (Ignacio, GDC 2013) [42]. Ремейк 2023 добавил размер субтитров, инверсию цвета текста и фона, непрозрачность подложки, контраст, отключение тряски камеры и «плавающего» меню [43]. **[вывод]** Диегетический UI тоже настраивается: размер, контраст, движение.
33. **Экран в мире должен быть «освещён» миром, но читаться.** UI-команда Star Citizen: экран «рассказывает больше» с «пыльными отпечатками, эффектами старого монитора, бликами»; 3D-художники добавляют экранам свет, материал и грязь; у каждой локации свой стиль и свой style guide (цвета, шрифты, сетка); анимацию фона делали вручную, а не видео, «чтобы шло быстро». Источник: [45]. **[не проверено]** Игроки на Spectrum жаловались, что новые MFD с эффектом ЭЛТ (3.24.2) вредны для глаз: открылся только заголовок темы.
34. **Свечение и наложение не должны пробивать стены.** Bloom на слоях теряет глубину (A-10) [9]; `depthTest: false` + `renderOrder` рисует поверх всего [24]; прозрачные не пишут глубину [17]. **[вывод]** Метки целей и подсказки поверх стен — это решение дизайна (видеть сквозь стену), а не побочный эффект рендера; если решения нет, держать `depthTest: true`.
35. **Важная информация на виду без поворота головы, подстраховка для плоского экрана.** Squadrons держал приборы в «безопасной зоне» плоского экрана и оставил прицел как единственный оверлей даже в режиме «только приборы» [31].

**Что проверить в прототипе (C):**
- Угловой размер самого мелкого текста на браслете, терминале и MFD с рабочей дистанции (по таблице [38]).
- Читаемость экранов при ACES и bloom: нет ли выгорания белых букв, нет ли ореола, съедающего цифры.
- Видны ли экраны, маркеры или луч через стены и пол.
- Есть ли зум к экрану с перпендикулярной камерой (уже в 05, раздел 2).
- Что из боевой информации требует поднять руку; не должно ли это быть на оружии или в шлеме.
- Единый «язык» экранов: шрифт, палитра, сетка по стилю, у каждого производителя свой.

## D. Цельность облика в прототипе и срезе

36. **Визуальная цель: одна маленькая, но важная сцена почти финального качества, потом по ней всё остальное.** Meta: «выбрать небольшую, но важную сцену, персонажа или объект и довести до почти финального качества»; «ранние визуальные цели предотвращают лишние переделки»; style guide — «живой документ» с палитрой и hex, правилами PBR, типографикой и контрастом по WCAG, масштабом, светом, бюджетами ассетов; срез — один играбельный кусок в продакшн-качестве, проверенный на целевом железе. Источник: [46].
37. **Читаемость прежде красоты; слоёная читаемость.** Valve, TF2: цвет команды → силуэт → деталь; проверка персонажей в чёрно-сером; тёмный низ, светлый верх, ободок света «отрывает» фигуру от фона. Left 4 Dead: важное (аптечки, кровь, выходы) насыщено, остальное уходит в серое; зерно только в тенях; виньетка только в верхних углах; плотный туман убрали, потому что он прятал силуэты. Источник: [47].
38. **Внутренняя логика мира важнее фотореализма; проверка кадра в ч/б.** Antonov (Half-Life 2): «не фотореализм, а внутренняя логика мира»; сначала будничная база, чтобы фантастика сильнее работала; дешёвые детали правдоподобия (двойные окна от холода); «целая история в одной текстуре»; одна формальная тема на весь проект; каждое изображение в ч/б с ровным распределением тёмного и светлого. Источник: [48].
39. **Значение (value) распределяют по слоям, и контраст ограничивают.** Самое контрастное — то, что важно для игры; фон и поверхности узким диапазоном; «если всё привлекает внимание, ничего не привлекает»; тест: обесцветить скриншот и сразу понять картинку. Источник: [50]. Sable строил читаемость слоями: плоский шейдинг → свет и тени (тень под персонажем как можно чаще) → туман по дальности (наибольший эффект) → линии с затуханием, чтобы скрыть появление объектов [49].
40. **Цельность держится на малом наборе модулей и одной системе цвета.** Prey: четыре набора стен (Executive, Lab, Industrial, Exterior), совместимые между собой; цвет назначают после серого бокса через переопределения материалов; «героические комнаты» сначала в сером 3D с выстроенной камеры, финал сравнивают с ними; уровни долго живут в сером, свет блокируется рано динамическими лампами. Источник: [51].
41. **Фазы арта с проверкой арт-директора на выходе каждой.** Frozenbyte: база (вся видимая коллизия, уровень «выглядит и ощущается законченным», полностью играбелен) → детализация (правдоподобие, оптимизация, после неё уровень «готов к отгрузке») → полировка; «каждый уровень доходит до “достаточно хорошо” прежде, чем полировать любой». Выход из фазы — список правок камеры, проверка AD, раунд правок, подстройка света. Источник: [52].
42. **Срез доказывает ценность, а не ровную полировку.** Clinton Keith: срез — довести фичу до момента, когда понятна её ценность, и поправить план; аналогия с незаконченным портретом, где почти готовы «головы», а остальное нет: работать по риску и ценности. Источник: [53].

**Что проверить в прототипе (D):**
- Есть ли у каждого среза один «героический кадр» (кабина на подлёте, коридор боя, верстак с оружием) и записан ли он как цель.
- Ч/б-тест скриншотов: главное ли — самое контрастное; три плана; нет ли «всё одинаково серое» или «всё кричит».
- Насыщенность только у важного (метки груза, опасность, индикаторы), остальное приглушено.
- Общие модули и общая палитра между тремя срезами; один style guide на три среза.
- Какой фазе по Frozenbyte соответствует каждый срез, и не полируется ли деталь до того, как база «достаточно хороша».

## E. Автоматическая проверка картинки

43. **Сравнение со снимком-эталоном в браузере.** Playwright `toHaveScreenshot`: эталон создаётся при первом запуске, хранится в репозитории, отдельно на браузер и платформу («скриншоты отличаются из-за рендера, шрифтов»); «для стабильности запускать там же, где делали эталон»; `threshold` 0,2 в пространстве YIQ (pixelmatch), `maxDiffPixels`/`maxDiffPixelRatio` задаются в конфиге; `stylePath` скрывает изменчивое. Источник: [54], [55].
44. **Шумные эффекты выключают на время снимка, допуски задают явно.** Unreal: эталоны по платформе/RHI/шейдерной модели; TAA даёт «постоянную изменчивость каждого пикселя»; режим «Disable Noisy Rendering Features» выключает AA, motion blur, SSR, автоэкспозицию, контактные тени; допуск по каналам, «игнорировать сглаживание»; несколько допустимых эталонов для разного железа («Add As Alternative»). Источник: [59]. Unity: порог на пиксель в deltaE и порог среднего по кадру; разное разрешение эталона — провал [60].
45. **Детерминизм времени — главная причина ложных падений.** three.js сам ловил это в своих E2E-скриншотах: после перехода на `setAnimationLoop()` кадры «отстают на несколько кадров», один снимок пустой; Mugen87: реализация «сложная и хрупкая (ложные срабатывания)», при «100 % детерминированном времени снимки совпадали бы»; предложено подменить `requestAnimationFrame` и тикать время вручную. Источник: [62].
46. **Пиксельное сравнение неравно восприятию; для рендера есть FLIP.** SSIM сравнивает яркость, контраст и структуру окнами 8×8 или гауссовым 11×11, значение от −1 до 1; есть критика, что он ближе к MSE, чем принято думать [58]. FLIP (NVIDIA) даёт карту различий, видимых при переключении двух картинок, учитывает расстояние до экрана и размер пикселя; в опыте с людьми его карты ошибок оценены «значительно лучше» SSIM и LPIPS; для одного числа авторы советуют среднее FLIP; есть отдельная HDR-версия [56], [57].
47. **В headless Chrome WebGL по умолчанию идёт на программном SwiftShader.** Без GPU рендерер — «SwiftShader Device»; для настоящей видеокарты флаги `--use-angle=vulkan`, `--enable-features=Vulkan`, драйверы и проверка `chrome://gpu` (GL_RENDERER должен назвать GPU). Источник: [63]. **[вывод]** Эталон с SwiftShader годится для регрессий логики кадра, но не для оценки красоты и производительности.
48. **Производительность проверяют в CI против базовой линии с допуском.** Unity (2018): тесты из командной строки, пауза на «успокоение» сцены, для динамической сцены агрегат Min, для статичной — медиана, допуск по FPS 15 % по умолчанию; отчёт со сравнением с базовой линией. Источник: [61]. Sea of Thieves: мелкие тесты на сборочном сервере примерно каждые 20 минут, большие (мультиплеер, производительность, задержки сети, платформы) ночью; падение блокирует коммиты [64].
49. **Модели зрения и языка (VLM) уже находят грубые глюки, но плохо видят тонкие регрессии.** GlitchBench: GPT-4V 43,4 % в среднем по двум вопросам, хуже всего с позами и анимацией, лицами и мелкими глюками; на чистых кадрах 91,6 % [65]. VideoGameQA-Bench (2025): поиск глюков на изображениях до 82,8 %, на видео до 78,1 %, но «визуальная регрессия — одна из самых трудных задач» (лучший 45,2 %), unit-тесты сцены 40–53 %, «автономное применение пока непрактично» из-за ложных срабатываний [66]. EA SEED обучала CNN находить пропавшие и испорченные текстуры для частичной автоматизации графического тестирования [67].

**Что проверить в прототипе (E):**
- Есть ли у каждого среза детерминированный «режим съёмки»: фиксированное время, фиксированный seed, выключены TAA/шум/автоэкспозиция, фиксированное разрешение и DPR.
- Набор канонических кадров (3–5 на срез: героический кадр, мелкий текст экрана, вьюмодель у стены, тёмный угол, кадр с bloom) с эталонами в репозитории.
- Метрика: пиксельный допуск для регрессий + FLIP-карта для отчёта человеку.
- Отдельный прогон на настоящей видеокарте для мс кадра; бюджет с допуском (например, 15 %) против базовой линии.
- VLM-ревью только как подсказка человеку (грубые глюки, «пустой кадр», «оружие в стене»), не как приёмка.

## F. Отклик и ощущение (game feel)

50. **Задержка важнее частоты кадров.** NVIDIA, 8 киберспортсменов: при задержке клик-до-фотона ≈22–25, 52–58 и 82–91 мс задержка сильно влияла на попадание (η²p 0,88–0,92), а частота 60–360 Гц сама по себе почти нет; «высокая частота важна в основном из-за снижения задержки». Источник: [68].
51. **Мышь для FPS в браузере — без ускорения ОС.** `requestPointerLock({ unadjustedMovement: true })`, при `NotSupportedError` — обычный захват; работает в Chromium (Windows, macOS, ChromeOS); с Chrome 131 захват указателя требует разрешения пользователя. Источник: [69].
52. **Есть способ срезать очередь композитора.** `getContext(..., { desynchronized: true })` для WebGL/WebGL2 обходит часть композитинга; для WebGL нужен `preserveDrawingBuffer: true` против мерцания; возможен разрыв кадра; поверх такого канваса нельзя класть DOM. Источник: [70]. **[вывод]** Это конфликтует с HTML-HUD поверх канваса в срезах; проверять замером, а не включать вслепую.
53. **Звук обратной связи должен идти с минимальной задержкой.** `latencyHint: 'interactive'` (по умолчанию) — «наименьшая задержка без сбоев»; фактическую смотреть в `baseLatency` [71]; `outputLatency` даёт задержку железа (Bluetooth-наушники) для синхронизации картинки со звуком [72].
54. **Выстрел — это слои.** Chuck Russom: механика, тело, удар (бас); каждый слой «минимумом дорожек»; механику «чувствуешь, когда её нет, даже если тихо»; «первые сотни миллисекунд выстрела почти без характера», без сильного хвоста оружие слабее; гильзы и фоли перезарядки очень важны; у каждого оружия своя подпись; оружие игрока громче оружия ИИ. Источник: [74]. Insurgency: слои меняются в реальном времени по контексту, выстрел в маленькой лавке звучит иначе, чем снаружи [29].
55. **Звук попадания — отдельный ясный сигнал, микс — по угрозе.** Overwatch: звук попадания должен «прорезать микс» и не походить на звук героя; удовлетворение от попадания — цель («должно быть приятно попадать») [76]. Система важности поднимает шаги и звуки тех, кто смотрит и стреляет в тебя, приглушает остальное; «громкий выигрывает» в обычном HDR-звуке, поэтому от него отказались; звук огибает стены («можно слушать стены»); свой и чужой различимы на слух [75].
56. **Тряска экрана — от «травмы» в квадрате, с плавным шумом.** Модель Eiserloh в примере Bevy: травма 0…1, тряска = травма², спад 0,5/с (с 1 до 0 за 2 с), шум Перлина, частота 20, максимум поворота 10°; линейная тряска «не бьёт». Источник: [77]. Вместе с B-22: тряска не во время прицеливания.
57. **Вибрация геймпада доступна, но не везде.** `vibrationActuator.playEffect('dual-rumble', { duration, strongMagnitude 0…1, weakMagnitude 0…1 })`, есть `trigger-rumble`; не Baseline, зависит от железа; новый вызов перекрывает старый. Источник: [73]. **[вывод]** На клавиатуре и мыши заменителем служат толчок камеры, звук низких частот и пауза на попадании.
58. **Обратная связь мгновенна и предсказуема, вес изображается, а не симулируется.** Swink: «без немедленной обратной связи нет виртуального ощущения»; «без возможности предсказать результат ввода нет чувства контроля»; про вес и силу — «вы это подделываете». Источник: [78]. **[не проверено]** Часто цитируемые числа Swink (≈100 мс порог мгновенности, ≈240 мс цикл коррекции) в открытых статьях не нашлись; опираться на NN/g 0,1 с из прежней заметки и на [68].

**Что проверить в прототипе (F):**
- Замер задержки «клик → вспышка дула на экране» (камера 240 fps или фотодатчик) в каждом срезе; цель — как можно ближе к 1–2 кадрам поверх задержки браузера.
- `unadjustedMovement` в захвате мыши; одинаковая чувствительность в обычном виде, ADS и PiP.
- Звук: слои выстрела (механика/тело/удар/хвост), отличие оружия на слух, звук попадания, звук защёлки на верстаке; `baseLatency` на целевой машине.
- Тряска только на тяжёлых событиях, не в ADS; через травму² и шум, независимо от FPS.
- Одинаково ли ощущается вес оружия во всех трёх срезах (время ADS, перезарядки, смены).

---

## Пробелы

- Нет открытого источника с цифрами Swink (100/240 мс): нашлись только статьи без чисел.
- Не нашёл первоисточник о кабинах Elite Dangerous (позиция глаз, стойки фонаря): только форумы.
- Unity Graphics Test Framework не публикует значения порогов по умолчанию на открытой странице.
- Параметры процедурного качания оружия (CryEngine) не прочитаны: страница отдала только меню.
- Цифры детекции глюков у EA SEED (точность) остались в PDF, который не открывался.
