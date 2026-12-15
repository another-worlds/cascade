# Каскад: тактильный срез, раунд 3. Инженерный экран, картинка в картинке, кран и тележка, мышь, формы узлов (исследование, 2026-12-15)

Status: research, 2026-12-15, written for the tactile slice (https://claude.ai/artifact/HjsXe46VV1U9C4Rz4owe6d) by the Claude session that holds the vision; copied into the repository unchanged below this line when Alex approved the slice («Срез я, за исключением мелких правок, одобряю»). What it changes for the game: [../design/tactile-slice.md](../design/tactile-slice.md).

Дата: 2026-12-15. Тема: референсы для прототипа (техник ремонтирует силовой модуль на верстаке в ангаре, потом свободно ходит по ангару; three.js, браузер, вид от первого лица).

Как собрано: веб-поиск плюс чтение самих страниц, не только сниппетов. У каждого утверждения есть ссылка. Где источник не дал деталей, это сказано прямо. Мои собственные рекомендации, которых нет в источниках, помечены «(рекомендация)».

Что прочитать не удалось:
- Полный текст патч-нотов RSI Alpha 4.5.0 и треда Engineering Design Doc на Spectrum: оттуда отдаются только метаданные. Содержание design doc взято из его зеркала на Lemmy.
- Исходник `PointerLockControls.js` на GitHub: сервис загрузки дважды упёрся в лимит запросов к github.com, это лимит сервиса, а не сайта. Использована официальная документация three.js.
- YouTube-видео, в том числе «Star Citizen PU 3.17.5 — Picture in Picture and FOIP testing»: описание не загрузилось из-за того же лимита.

---

## 1. Инженерный геймплей Star Citizen (Alpha 4.x, 2024–2026) и MFD

### Что делают лучшие примеры

**Инженерный экран (Aesop Engineering Screen), Alpha 4.5.**
- Это главный интерфейс. Он открывается с отдельной инженерной станции на больших кораблях, с места второго пилота на малых и через панели MFD ([Engineering Design Doc, зеркало на Lemmy](https://lemmy.world/post/39691893)).
- У экрана три основных вида ([Engineering Gameplay Guide, RSI, зеркало star-citizen.wiki](https://api.star-citizen.wiki/comm-links/20935); [The Impound](https://theimpound.com/blogs/star-citizen-news/engineering-gameplay-guide)):
  1. **Rooms / Vehicle Holo**: 3D-голограмма внутренней планировки корабля с цветными маркерами компонентов и отсеков. Показывает двери, здоровье деталей, пожары и атмосферу, отдельно выделяет жизнеобеспечение, охлаждение, общее здоровье и топливо. Наведение на компонент открывает инфобокс с его состоянием ([Lemmy](https://lemmy.world/post/39691893)).
  2. **Engineering / Config**: включение и выключение систем, распределение мощности, производство и потребление в реальном времени, предупреждения о температуре и перегреве.
  3. **Presets**: именованные профили распределения мощности. Изменения сначала смотрят в режиме preview, отдельно от живого корабля, а потом применяют, сохраняют или отбрасывают ([Lemmy](https://lemmy.world/post/39691893)).
- Вид глазами игрока ([Scopique, дек. 2025](https://scopique.com/2025/12/05/an-update-on-my-engineering-thoughts/)): по умолчанию на экране 3D-карта корабля, сверху полоса здоровья «armor, hull, cooling, life support, hydrogen fuel». Клик по элементу открывает выноску с брендом, типом и здоровьем. Здоровье разделено на «wear and tear» (на месте не чинится) и ремонтируемый урон, и автор называет это лучшим решением. В левом нижнем углу есть переключатель категорий, например показ дверей.
- **Главная претензия к читаемости** ([там же](https://scopique.com/2025/12/05/an-update-on-my-engineering-thoughts/)): терминал на Apollo стоит под неудобным углом и, в отличие от ASOP-терминалов, не приближается. Из-за этого текст «pretty unreadable», а панель уведомлений бесполезна, «unless the terminal is right up under our noses». На Cutlass Red терминал удобнее, потому что стоит в доступном месте. Вывод для нас: камера должна сама подъезжать к экрану.

**Цвета здоровья компонентов** ([Lemmy, design doc](https://lemmy.world/post/39691893)):
- зелёный 100–50 %, жёлтый 50–20 %, красный 20–1 %, белый 0 % (уничтожен);
- голограммы дверей: синий — норма, серый — выключено, жёлтый — предупреждение или заблокировано, красный — критично или сломано;
- полосы деградации: 100–75 % полная работа, 75–50 % лёгкая деградация, 50–25 % заметное падение, 25–10 % сильное, 10–1 % на грани отказа, 0 % уничтожен.

**Мощность, реле и предохранители.**
- Источник мощности — power plant с конечным бюджетом сегментов («pips»). Мощность раздаётся сегментами. У каждого компонента есть минимум и максимум, а также диапазоны low/mid/high. Высокий диапазон даёт больше эффекта, но сильнее изнашивает и сильнее «светит» сигнатурой ([Components, Power, Signatures, RSI](https://api.star-citizen.wiki/comm-links/20263)).
- Каждая единица мощности требует такую же единицу охлаждения ([там же](https://api.star-citizen.wiki/comm-links/20263)).
- В реле 1–3 слота под предохранители. Реле работает и на одном исправном предохранителе, но недостающие или сгоревшие снижают его вклад ([RSI Guide](https://api.star-citizen.wiki/comm-links/20935)). Если в реле не осталось ни одного предохранителя, корабль теряет pips ([Lemmy](https://lemmy.world/post/39691893)). На малых кораблях 1–2 реле, на средних и больших 3–4 и больше.
- Порядок замены предохранителя ([SC Quick Guides](https://scquickguides.com/guides/engineering/)): найти сгоревший на инженерной консоли → подойти к нужной Relay Access панели → открыть её → вынуть сгоревший → вставить новый по подсказке взаимодействия → перепроверить доступные pips. Сгоревший предохранитель также видно физически в коробке реле ([Lemmy](https://lemmy.world/post/39691893)).
- Диагностика ([SC Quick Guides](https://scquickguides.com/guides/engineering/)): «целый компонент без питания» может означать, что он выключен, ушёл в тепловую защиту или временно отключён дисторшн-уроном. Восстановление питания и ремонт урона — разные действия.

**Ремонт и физические компоненты.**
- Ремонт делают инструментом Cambio SRT (двуручный) или Cambio-Lite на мультитуле с канистрой RMC: прицелиться в компонент и держать луч. Несколько игроков могут чинить одновременно. Целиться надо в открытую деталь, а не в крышку ([SC Quick Guides](https://scquickguides.com/guides/engineering/); [Lemmy](https://lemmy.world/post/39691893)).
- В полёте можно менять компоненты размера S1–S2, а S3–S4 только в ангаре ([The Impound, sizes](https://theimpound.com/blogs/guides/star-citizen-ship-components-sizes-compatibility-and-planning-a-loadout)). На физикализованном корабле порядок такой: открыть отсек, взаимодействовать с компонентом, выбрать «Remove» (он уходит в инвентарь или падает), затем взаимодействовать с пустым слотом и выбрать деталь из инвентаря ([Lemmy](https://lemmy.world/post/39691893)). Тяжёлое перемещают трактор-лучом ([SC Quick Guides](https://scquickguides.com/guides/engineering/)).
- Размеры строгие: компонент работает только в порте своего размера, а три малых примерно равны одному среднему по выходу ([starcitizen.tools, Ship components](https://starcitizen.tools/Ship_components)).

**Предполётная подготовка.**
- Корабль стоит выключенным, все MFD тёмные. **Flight Ready** (Right Alt+R) поднимает все системы разом. Отдельно есть Power On/Off (U) и Engines On/Off (I) ([AtlasReeve](https://atlasreeve.com/guides/flight-basics-power-engines-master-modes/); [starcitizen.tools, Controls](https://starcitizen.tools/Guide:Controls)).
- Новичковый гайд описывает последовательность так: сесть, корабль выключен, HUD тёмный → Flight Ready → дождаться полной загрузки HUD ([Day One Citizen](https://dayonecitizen.com/day-one-citizen/first-flight)).
- Включение питания не запускает двигатели: для этого нужен Flight Ready или отдельная команда двигателям ([SC Quick Guides](https://scquickguides.com/guides/engineering/)).
- Официальный гайд советует перед вылетом проверить системы, запчасти, уровни мощности и предохранители, чтобы «stay flight ready» ([RSI Guide](https://api.star-citizen.wiki/comm-links/20935)).

**MFD (многофункциональные дисплеи).**
- В 3.24.2 старые Flash-MFD заменили на новую систему. Она собрана из «building blocks», рассчитанных на будущие системы вроде resource network. Есть стили производителей: четыре именных варианта и пятый общий. Голографические MFD доработали ради читаемости, хроматическую аберрацию уменьшили и привязали к настройке ([starcitizen.tools, 3.24.2](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.2); [Simulation Daily](https://simulationdaily.com/news/star-citizen-zeus-mfds)).
- Страницы MFD: annunciator panels, target status, communications, diagnostics, weapons, engineering и configuration. Конфиг-страница переносит в кабину настройки, которые раньше были только в меню ([starcitizen.tools, 3.24.2](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.2)).
- Ввод: короткое и длинное нажатие фокусирует экран и выбирает вид. Есть бинды «циклить выбранный MFD», «сменить страницу» и «прыгнуть на конкретную страницу» ([там же](https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.2)). Ещё раньше можно было удерживать F и щёлкать между MFD клавишами WASD ([3.4.1 patch notes](https://api.star-citizen.wiki/comm-links/16920)).
- Цель редизайна: «cleaner and less cluttered flight experience»; кроме того, добавлена система annunciator для предупреждений ([Monthly Report July 2024](https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2024)).
- Страница питания показывает три индикатора сигнатур (IR, EM, cross-section), подсказки по удержанию F, быстрое включение и выключение компонентов и отметку выключенных ([StarZen, Law of the West](https://www.starzen.space/t/star-citizen-new-mfd-screens-how-they-work/21255)).
- Внутри одноместных кораблей инженерия идёт через MFD: сегменты питания, ограниченный авторемонт и упрощённое управление жизнеобеспечением ([RSI Guide](https://api.star-citizen.wiki/comm-links/20935)).

### Правила для прототипа

1. **Один экран — три вкладки**, как у Star Citizen, но для одного модуля: «Схема» (2D/3D-контур модуля, компоненты закрашены по здоровью), «Питание» (сегменты-pips на каждого потребителя, вкл/выкл), «Журнал/предупреждения» (annunciator).
2. **Шкала здоровья** — зелёный/жёлтый/красный/белый с порогами 50/20/0. Цвет всегда дублируется числом и иконкой, иначе дальтоники не прочитают ([HFDS 4.3.5.5.2](https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch4_Designing_equipment_for_maintenance.pdf)).
3. **Здоровье делится на «урон» и «износ»** ([Scopique](https://scopique.com/2025/12/05/an-update-on-my-engineering-thoughts/)): урон чинится на верстаке, износ лечится только заменой узла. Это даёт игроку повод физически заменить LRU.
4. **Реле с 1–3 предохранителями** — идеальная тактильная микрозадача: на экране сгоревший слот, на модуле видимо почерневший предохранитель. Цикл «вынуть → вставить → pips выросли» замыкается за 10–20 секунд.
5. **Предполётная проверка в три шага:** «Питание» → «Самодиагностика» → «Готов к полёту». Экраны тёмные, пока нет питания, загружаются по очереди, затем идёт чек-лист со статусами. Включение питания отделено от «запуска» (рекомендация, по аналогии с U / Right Alt+R).
6. **Камера сама подъезжает к экрану** при взаимодействии (у ASOP есть zoom, у Apollo его нет, и Scopique называет текст нечитаемым). Минимальный кегль задаём в «пикселях на экране при наезде», а не в мировых единицах (рекомендация).
7. **MFD как набор блоков**: одна сетка, сменные страницы, один акцентный цвет «производителя». Бинды: следующая страница, предыдущая и прямой выбор.

### Референсные изображения
- https://storage.googleapis.com/scqcimages/engineering/lesson/engineering_r2_lesson_01.png — схема урока по инженерии (SC Quick Guides)
- https://robertsspaceindustries.com/i/4b97da74edf341daaf586cb4e8bf4e72e6bddd99/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResjCRbHN5qjx7vyYMaXPSuYEyuMyPoDQEEA/star-citizen-45-patch-relay-image.jpg — коробка реле с предохранителями (RSI, 4.5)
- https://robertsspaceindustries.com/i/c9ca1aed8e29a63928cfc6b93c172a5b1175ba57/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResjZbBJBqvYihwVCXny35dLZ3qfduKPHu5G/star-citizen-45-mfd-power-distribution-zeus-screenonly.jpg — MFD распределения питания на Zeus
- https://robertsspaceindustries.com/i/1014b952e0047fb3310a2068cfdf999d6da6702d/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResjkkPYUXob2W6XYs1Lijz9Q7K5eRajRQEXp/use-console-screen-shot-01-screenupdate2.jpg — инженерная консоль (скриншот RSI)
- https://robertsspaceindustries.com/i/d9ac0132049e6c3ffa16b383f873bbbd056a2250/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResj1zJHMk3hVMZVBNLsQiceNe8QA29FHwWW/starcitizen-components-01.jpg — компоненты корабля (RSI)
- https://media.hudsandguis.com/1682583206095-KKLL6O80UX6Q5JCFWZ4I/cockpit-1500w.jpg и https://media.hudsandguis.com/1682583209673-ZIVTKBXVIUHN5J0YKX59/holo-1500w.jpg — кабина и голо-UI Star Citizen ([HUDs+GUIs](https://hudsandguis.com/home/star-citizen-revisited-part-2))
- https://media.hudsandguis.com/1682583216168-EGQSONFZV409JTW38IE9/themes-1500w.jpg — темы UI по производителям

---

## 2. «Картинка в картинке» (PiP) и инсет-камеры

### Важное уточнение по терминологии Star Citizen
В HUD Star Citizen **«PIP» означает Predicted Impact Point**, то есть упреждающий прицельный маркер, а не picture-in-picture ([RSI, Flight & Fight: Upcoming Improvements](https://api.star-citizen.wiki/comm-links/17647)). Статья на StarZen расшифровывает PIP как «Picture-in-Picture», но описывает при этом именно прицельный кружок ([StarZen](https://www.starzen.space/t/the-most-misunderstood-tool-in-star-citizen-4-1-1-the-pip/25887)). Это ошибка автора. Если владелец имел в виду именно прицельный PIP, его стоит переспросить.

**Настоящий picture-in-picture в Star Citizen — это видеоокно звонка.**
- Когда звонок принят, «a Comms window will open to the other player»; лицо передаётся через FOIP (трекинг по веб-камере) ([RSI Support, FOIP/VOIP guide](https://support.robertsspaceindustries.com/hc/en-us/articles/360009579674-FOIP-VOIP-and-Freelook-Guide)).
- В 3.4.1 «Made the video call feed on direct P2P comms calls less transparent». ATC сидит в списке контактов comms-MFD ([3.4.1 patch notes](https://api.star-citizen.wiki/comm-links/16920)).
- Официального описания рамки, размера и анимации этого окна я не нашёл. Дистанционные турели и трактор-турели в источниках описаны как пересадка в другое место (remote turret controlled), а не как инсет ([3.21.1 patch notes](https://api.star-citizen.wiki/rsi/comm-links/19602)).
- В 3.21.1 у трактор-луча появился отдельный UI: «target distance indicator», «Range Bar», плавные переходы полос, а также показ максимального угла и отклонения ([там же](https://api.star-citizen.wiki/rsi/comm-links/19602)). Это не PiP, но хороший образец «приборной» обратной связи для дистанционного манипулятора.

### Что делают другие игры
- **Arma 3** прямо называет эту технику PiP. `BIS_fnc_PIP` создаёт камеру и пишет её в именованную render target. Пример из документации — камера, закреплённая на точке подвеса груза вертолёта (`slingload0`) и смотрящая на груз ([BIS wiki, BIS_fnc_PIP](https://community.bistudio.com/wiki/BIS_fnc_PIP)). По сути это «камера крюка», близкая к нашему сценарию с краном.
- **Stormworks**: камера выдаёт отдельный тип сигнала «Video», который ведут на один из мониторов (их четыре вида). Поверх видео можно рисовать скриптами, а видеорадио ухудшает картинку с расстоянием. FOV задаётся числом 0…1: от примерно 127° до 1,43° (зум ×28). Есть режим ИК ([Stormworks wiki, Camera medium](https://stormworks.fandom.com/wiki/Camera_medium)). Лучший пример камеры как физического устройства с проводом.
- **Space Engineers**: камера-блок не транслирует видео на LCD, а переносит взгляд игрока в камеру. Игроки годами просят вывод на LCD для стен мониторов, стыковки и турелей и предлагают ограничения: пониженный refresh, рендер только рядом или в поле зрения, лимит числа фидов. Заявка помечена «Declined» ([Keen support](https://support.keenswh.com/spaceengineers/pc/topic/live-camera-feed-to-lcd-screens)). Урок: игроки хотят инсеты, а их цена — лишний проход рендера.
- **Alien: Isolation**:
  - экранные видео физически записывали на VHS, проигрывали на старых ЭЛТ-телевизорах, переснимали и портили сигнал магнитами («CRT, not LCD») ([Engadget](https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html); [GameSpot](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/));
  - детектор движения — не HUD, а предмет в руке. При фокусе на нём фон размывается, и игрок платит периферией за данные ([GameSpot](https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/)).
  - Отсюда паттерн: инсет-вид как физический экран прибора, с его шумом и с ценой внимания.
- **Реальные камеры крюка**:
  - камера на крюковой обойме смотрит сверху на груз и не нужен зум, но она страдает от ветра и вращения и может перекрываться грузом. Камера на тележке стабильнее, но может требовать зума;
  - монитор не должен перекрывать прямую линию взгляда оператора и должен читаться на солнце;
  - камера не заменяет сигнальщика ([Construction Equipment Guide](https://www.constructionequipmentguide.com/through-the-lens-and8212-cameras-help-entire-crane-team-safely-see-big-picture/61330)).

### Реализация в three.js
- `WebGLRenderTarget` → `material.map = renderTarget.texture` на меше монитора. Каждый кадр: `setRenderTarget(rt)`, `render(rtScene, rtCamera)`, `setRenderTarget(null)`, затем основной кадр. Аспект камеры должен совпадать с размером target, а не с canvas ([three.js manual, Render Targets](https://threejs.org/manual/en/rendertargets.html)).
- Экранный (не диегетический) инсет можно сделать через `setScissorTest(true)` один раз и `setViewport`/`setScissor` перед каждым `render`, иначе следующий кадр получит неверный scissor ([three.js forum](https://discourse.threejs.org/t/solved-what-to-use-a-renderers-scissor-for/1050)).

### Правила для прототипа
1. **PiP появляется по контексту, а не всегда.** Камера крюка включается, когда игрок берёт пульт крана. Камера стыковочного гнезда включается, когда узел в радиусе захвата. Когда задача закончена, инсет убирается (рекомендация; логика Arma и реальных камер крюка).
2. **Диегетика прежде всего:** основной вариант — экран на пульте или на стойке у верстака (render target на меше). Экранный инсет оставить запасным вариантом для читаемости на малом экране, в рамке «прибора» с подписью источника («КРЮК», «ГНЕЗДО B2») и лёгким шумом или сканлайнами в духе Alien: Isolation.
3. **Дешёвый рендер:** target 256–512 px, обновление 15–30 Гц, в инсет-сцене только нужные слои. Space Engineers не сделал эту функцию как раз из-за стоимости рендера (рекомендация на основе обсуждения [Keen support](https://support.keenswh.com/spaceengineers/pc/topic/live-camera-feed-to-lcd-screens)).
4. **Камера крюка смотрит строго вниз с тележки** (стабильно, без вращения), с перекрестием по оси крюка и тенью или кругом проекции груза на пол (рекомендация по мотивам [CEG](https://www.constructionequipmentguide.com/through-the-lens-and8212-cameras-help-entire-crane-team-safely-see-big-picture/61330)).
5. **Анимация:** выезд инсета 150–250 мс от края, рядом с местом, куда смотрит игрок. Не закрывать центр и прицел (рекомендация; монитор не должен перекрывать линию взгляда — CEG).
6. **Видеозвонок** (если нужен для сюжета, например вызов диспетчера ангара) — отдельный инсет с лицом, полупрозрачность уменьшена (так SC поправил в 3.4.1), кнопка завершения прямо в окне.

### Референсные изображения
- Для PiP изображений с прямыми URL не найдено. Описание видео «Star Citizen PU 3.17.5 — Picture in Picture and FOIP testing» (https://www.youtube.com/watch?v=kEt7PDySr10) не загрузилось.

---

## 3. Перемещение тяжёлых предметов, тележки, кран-балка с пульта, стыковка

### Что делают лучшие примеры
**Star Citizen.**
- Предмет берут по F. Удержание F включает **precision mode с AR-индикатором места установки**, а клик-драг вращает предмет по pitch и yaw. Скорость в момент отпускания влияет на результат: монета, отпущенная при движении вверх, подлетает. Предметы, которые не берутся руками («massive items»), требуют инструментов: дронов, экзоскелета, cargo jack. У cargo jack UI показывает локальную зону, потому что большой контейнер закрывает обзор ([RSI Design Notes: Cargo Interaction](https://api.star-citizen.wiki/comm-links/14677)).
- Ручной трактор-луч TruHold: сила 260 000, дальность 25 м, максимальный угол 60°, «tether break time» 1 с ([starcitizen.tools, Multi-Tool](https://starcitizen.tools/Multi-Tool)). Несколько лучей могут держать один предмет, а у разных размеров инструмента разные пределы массы. Добавлена «Grappling Recoil», то есть отдача при захвате ([3.21.1](https://api.star-citizen.wiki/rsi/comm-links/19602)).
- Толкаемые тележки (Pushables T0 trolleys) появились в ангарах, на грузовых палубах и в подземельях на PTU 3.13, но детали механики в доступных источниках не раскрыты ([Spectrum, только превью](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/ptu-feedback-pushables-t0-trolleys)).

**Hardspace: Shipbreaker.**
- Грэпл (ЛКМ) держит предмет примерно на той дистанции, где его взяли, и он следует за курсором. ПКМ при удержании подтягивает. Кто к кому полетит, решает соотношение масс: тяжёлый тянет тебя, лёгкий летит к тебе. Ctrl тормозит, потому что скорость быстро набирается. F толкает ([gameplay.tips](https://gameplay.tips/guides/7887-hardspace-shipbreaker.html); [TheGamer](https://www.thegamer.com/hardspace-shipbreaker-grappler-tethers-controls-tips-tricks-guide/)).
- Тросы (tethers): ПКМ на первую точку, отпустить на второй, и объекты стягиваются. Несколько тросов на одном объекте увеличивают силу. Плотные объекты движутся медленно, лёгкие быстро и могут ранить ([TheGamer](https://www.thegamer.com/hardspace-shipbreaker-grappler-tethers-controls-tips-tricks-guide/)).
- **Назначение по цвету:** Barge — зелёный (целые компоненты), Processor — синий (ценный материал), Furnace — красный (мусор). Лампа над индикатором O2 показывает, куда должен идти предмет, на который смотришь или который держишь ([gameplay.tips](https://gameplay.tips/guides/7887-hardspace-shipbreaker.html)).

**My Summer Car, кран для двигателя.**
- Ручкой крана опускают захват, двигатель цепляют двумя болтами. При опускании двигателя в моторный отсек **появляются зелёные болты крепления**. Если виден только один передний, нужно чуть сдвинуть кран или поднять и опустить двигатель ([Gamepressure](https://www.gamepressure.com/my-summer-car/installing-the-engine-in-the-car/zdc811)). Это «проявление точек крепления как индикатор выравнивания».

**Amnesia / SOMA, ощущение веса.**
- Взятый предмет отстаёт от курсора, «lags behind your motion», и это создаёт «a sense of weight». Отпущенная дверь продолжает двигаться по инерции. При быстром выдвигании ящика содержимое катается ([PC Gamer, SOMA](https://www.pcgamer.com/the-weighty-doors-and-switches-of-soma)).
- В Amnesia предметы двигает чистая физика, но сглаженно и с точным позиционированием. Отдельный режим вращения: держать кнопку и двигать мышь ([Frictional Games blog](https://frictionalgames.com/?p=813)).

**Teardown:** удерживать ПКМ — взять; колесо при удержании — дистанция; ЛКМ при удержании — бросок ([GamesKeys](https://gameskeys.net/teardown-controls-guide)).

**Подвесная кран-балка с пульта (реальная практика).**
- **Порядок кнопок сверху вниз:** E-stop → main power (старт) → подъём → тележка → мост → сигнал (horn). Подписи: hoist UP/DOWN, trolley EAST/WEST (или RIGHT/LEFT), bridge NORTH/SOUTH (или FORWARD/REVERSE). E-stop — красный грибок на жёлтом фоне. После сброса E-stop кран не стартует, пока не нажата отдельная кнопка START ([NCCCO study guide](https://open-exam-prep.com/study-guides/nccco-overhead-crane/overview-pre-operation/controls-warning-devices)).
- **Двухступенчатые кнопки:** первый упор — медленная, «инчинговая» скорость, дожим — быстрая. Есть блокировка встречных направлений: UP и DOWN, NORTH и SOUTH одновременно не работают ([там же](https://open-exam-prep.com/study-guides/nccco-overhead-crane/overview-pre-operation/controls-warning-devices)).
- **Символы Demag:** одна стрелка — одна скорость, две стрелки подряд — две скорости, стрелка с пунктиром — плавная скорость. Стрелки моста повёрнуты на 45° относительно стрелок подъёма и тележки и подписаны «от оператора / к оператору». Направления нужно проверять при старте, потому что от стороны, где стоит оператор, они меняются ([Demag](https://www.demagcranes.com/en-us/node/5631)).
- **OSHA 1910.179(g)(3), по Konecranes:** кнопки пульта возвращаются в «выкл» при отпускании, то есть работает принцип мёртвой руки. Рычаг по возможности движется в ту же сторону, что и груз. Управление мостом и тележкой должно позволять стоять лицом к направлению движения ([Konecranes](https://www.konecranes.com/en-us/safety/crane-equipment-safety/electrical-crane-controls)).
- Типы пультов: 1, 2 или 3 функции (подъём / +тележка / +мост), одна или несколько скоростей, start-stop с фиксацией или моментный ([Konecranes, which pendant](https://konecranes.com/discover/which-overhead-crane-pendant-is-right-for-you)).

**Читаемая стыковка и установка.**
- **Space Engineers, Connector:** жёлтый — «соединение возможно, но не заперто», зелёный — заперто, красный — нет питания или выключен. На расстоянии около 3 м огни желтеют, коннекторы притягиваются и встают примерно в 1 м друг от друга. После этого нужно нажать «lock». Сила притяжения регулируется и падает на тяжёлых кораблях ([SE wiki, Connector](https://spaceengineerswiki.com/Connector)). У Merge Block: белый — готов, жёлтый — в зоне, зелёный — сцеплен и несёт нагрузку ([SE wiki, Merge Block](https://spaceengineerswiki.com/Merge_Block)).
- **KSP, Docking Port Alignment Indicator:** зелёный крест по осевой. Чувствительность экспоненциальная, точнее у центра. Есть линии отклонения курса (CDI), вектор поперечной скорости, крен 0–359,9°, скорость сближения (CVEL), дистанция по оси (CDST), магентовый маркер целевого порта с именем ([DPAI, GitHub](https://github.com/bwheatley/DPAI)).
- **FAA HFDS (реальная эргономика обслуживания):**
  - блоки до 9 кг ставятся на нижние направляющие штифты, блоки тяжелее 9 кг — на боковые направляющие, чтобы «slid into place» (4.2.8.3–4.2.8.4);
  - конструкция исключает неправильную установку (4.2.8.2, 4.3.1.8);
  - защёлки явно показывают своё положение (4.2.9.4);
  - если выравнивание неочевидно, нужна маркировка (4.2.8.5);
  - тяжёлое должно выдвигаться, а не подниматься (4.4.5.5) ([HFDS Ch.4](https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch4_Designing_equipment_for_maintenance.pdf)).
- **NASA ORU:** у робота-манипулятора Dextre есть стандартные захваты (H-fixture, Micro-fixture, Micro-Conical Fitting) и мишень Modified Truncated Cone для наведения ([Wikipedia, ORU](https://en.wikipedia.org/wiki/Orbital_replacement_unit)). Исследование NASA 1992 года нашло слабые места в такой концепции мишеней и предложило альтернативы ([NTRS 19920013097](https://ntrs.nasa.gov/citations/19920013097)).

### Правила для прототипа
1. **Тележка = инерция + масса.** Ускорение обратно пропорционально массе груза. Поворот через поворотные колёсики сзади. Отпустил — тележка катится и тормозит трением. Удар о препятствие даёт звук и лёгкую тряску камеры (рекомендация; вес как в SOMA/Amnesia).
2. **Держание предмета на дистанции** (как грэпл в Shipbreaker / Teardown): предмет следует за точкой перед камерой через пружину-демпфер и отстаёт пропорционально массе. Колесо меняет дистанцию, ПКМ+мышь вращает, как в Amnesia и Star Citizen.
3. **Пульт крана — предмет в руке**, с раскладкой по стандарту: сверху красный грибок E-stop на жёлтом, под ним зелёный START, затем пары ВВЕРХ/ВНИЗ, ВОСТОК/ЗАПАД (тележка), СЕВЕР/ЮГ (мост), внизу сигнал. На клавиатуре:
   - удержание клавиши = мёртвая рука, отпустил — стоп;
   - Shift = вторая ступень (быстро);
   - встречные направления блокируются;
   - после E-stop нужен отдельный START.
   Стрелки на кнопках: одна стрелка — одна скорость, две — две.
4. **Камера крюка (PiP)** включается, пока пульт в руке. Перекрестие по оси крюка и метка «целевая точка» на полу или в гнезде.
5. **Установка узла в гнездо — три стадии** (по SE/KSP/HFDS): (а) вне зоны — серый контур-призрак целевого положения; (б) в зоне захвата, около 0,3–0,5 м для масштаба верстака (рекомендация), — подсветка жёлтая, мягкое «магнитное» доведение по оси и крену, проявляются точки крепления, как зелёные болты в My Summer Car; (в) в допуске — зелёный, щелчок защёлки с видимой сменой её положения, звук, затем ручная фиксация (рукоятка или болты).
6. **Геометрия подсказывает выравнивание:** фаски или воронка на входе, боковые рельсы для тяжёлых блоков, штифты снизу для лёгких, асимметричный ключ — блок нельзя вставить неправильно ([HFDS](https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch4_Designing_equipment_for_maintenance.pdf)).
7. **Цвет назначения** на предмете при взгляде или в руке, как лампа в Shipbreaker: «на верстак» / «в стойку запчастей» / «в утиль».

### Референсные изображения
- Отдельных URL изображений пультов не извлечено. Каталоги с фото: https://www.mcmaster.com/crane-pendants, https://tsoverheadcrane.com/duct-o-wire-pushbutton-stations, https://industryiq.com.au/giovenzana%20customisable%20pl%20control%20pendants%20for%20cranes%20and%20other%20machines.htm (пульты Giovenzana).
- Hubbell, лист с конфигурациями пульта (PDF): https://cdn.shopify.com/s/files/1/0923/3012/files/hubbellcontrolstation.pdf

---

## 4. Управление мышью: свободная ходьба плюс манипуляции вблизи

### Что делают лучшие примеры
**Star Citizen.**
- Удержание F включает Inner Thought / interaction mode: появляется курсор для кнопок и меню. F + колесо вверх фокусирует (приближает) экран, наведение на MFD и прокрутка панорамируют большие меню ([AtlasReeve](https://atlasreeve.com/guides/flight-basics-power-engines-master-modes/)).
- Настройка «Toggle — Interaction Mode» по умолчанию **No**, то есть режим работает по удержанию.
- Mouse Smoothing по умолчанию **0.00**, Mouse Acceleration **0.00**, чувствительность 34, FOV 86. Есть переключение режима прицела «Interactive / Relative» ([starcitizen.tools, Game Options](https://starcitizen.tools/Game_Options)).

**Amnesia: The Dark Descent** ([Frictional blog](https://frictionalgames.com/?p=813)):
- дверь берётся кликом **в любом месте**, без поиска нужной точки;
- 2D-движение мыши переводится в 3D-силу. Автор пишет: «you will always loose a dimension», настройка заняла много времени;
- двери и ящики остаются открытыми или закрытыми и не отскакивают;
- вентили: система анализирует движение мыши и определяет направление и скорость вращения, «почти без лага»;
- от варианта как в Crysis (предмет летит в заданную точку) отказались, потому что он «did not feel right».

**SOMA:** ЛКМ + перетаскивание вместо кнопки. Предмет отстаёт, и это читается как вес ([PC Gamer](https://www.pcgamer.com/the-weighty-doors-and-switches-of-soma)).

**PowerWash Simulator:**
- режим Aim Mode (клавиша C) отвязывает прицеливание от камеры: камера стоит, целишься свободно;
- его ввели против укачивания, которое разработчики назвали «one of the biggest barriers» для части игроков;
- многие в студии моют именно так ([Destructoid](https://www.destructoid.com/powerwash-simulator-new-aim-mode-motion-sickness-birthday-update/); [Prima, PWS2 controls](https://primagames.com/tips/powerwash-simulator-2-complete-controls)).

**Hardspace: Shipbreaker:** предмет на грэпле следует за курсором на фиксированной дистанции ([gameplay.tips](https://gameplay.tips/guides/7887-hardspace-shipbreaker.html)). **Teardown:** держать ПКМ — взять, колесо — дистанция ([GamesKeys](https://gameskeys.net/teardown-controls-guide)).

**Alien: Isolation:** генераторы, рубильники и взлом сделаны как последовательности кнопок, например двуручный рубильник — ЛКМ+ПКМ, потом S. Сначала их учат в безопасной зоне, потом выполняют под давлением ([Game Developer](https://gamedeveloper.com/design/alien-isolation-technical-observations)).

**Half-Life 2:** новую физическую механику учат в «песочнице» без давления. Стресс и необходимость принимать решения замедляют обучение ([Game Developer, GDC: Physical Gameplay in HL2](https://gamedeveloper.com/game-platforms/feature-post-gdc-physical-gameplay-in-i-half-life-2-i-)).

**Соревновательные шутеры:** raw input включён, ускорение выключено, потому что ускорение даёт непостоянство при скачущем FPS. Дефолт `m_yaw` = 0,022° на единицу ввода ([Liquipedia](https://liquipedia.net/counterstrike/Mouse_Settings)).

### Pointer Lock API: лучшие практики
- `requestPointerLock()` вызывается только из пользовательского жеста (click). Выход по ESC или через `document.exitPointerLock()`. Состояние отслеживается событиями `pointerlockchange` и `pointerlockerror` на `document`. Перед повторным запросом нужно проверить `document.pointerLockElement`. Подписку на `mousemove` ставить при lock и снимать при unlock. Курсор при блокировке скрыт, поэтому нужна видимая подсказка про ESC. API не Baseline, нужен fallback ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API)).
- `requestPointerLock({ unadjustedMovement: true })` отключает ускорение ОС. Если результат — промис с ошибкой `NotSupportedError`, нужно повторить без опции. Если промиса нет, браузер опцию не поддерживает ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API); [web.dev](https://web.dev/articles/disable-mouse-acceleration)).
- Режим можно переключать без снятия блокировки повторным запросом. Если он не удался, старая блокировка остаётся. По web.dev, начиная с Chrome 131 запрос pointer lock требует разрешения ([web.dev](https://web.dev/articles/disable-mouse-acceleration); статья обновлялась в 2020, детали стоит перепроверить).
- Дизайн-документ Chromium: после выхода **не по ESC** (то есть программного) страница может заблокировать снова без жеста и без подсказки. Это сделано специально для игр, которые переключаются между мышиным взглядом и свободным курсором, например для инвентаря. После ESC правило не распространяется ([Chromium, Mouse Lock](https://www.chromium.org/developers/design-documents/mouse-lock/); документ старый, поведение проверить в целевых браузерах).
- three.js `PointerLockControls`: `pointerSpeed` по умолчанию 1, `minPolarAngle` 0 и `maxPolarAngle` π, метод `lock(unadjustedMovement)`, события `lock`/`unlock`/`change` ([three.js docs](https://threejs.org/docs/pages/PointerLockControls.html.md)).

### Правила для прототипа
1. **Два режима, один переход.** «Ходьба» — pointer lock, mouselook, центральная точка-ретикль. «Работа» — свободный курсор, камера стоит или мягко доезжает к краям, как Aim Mode в PowerWash и hold-F в Star Citizen.
2. **Вход в «Работу»** — удержание F или ПКМ (по умолчанию удержание, как в SC; опция «переключение»). Плюс автоматически, когда игрок подходит к верстаку и нажимает «работать». Камера тогда плавно встаёт в рабочую позу над модулем.
3. **Курсор в «Работе» лучше рисовать виртуально внутри canvas, не снимая pointer lock** (рекомендация). Так нет конфликтов с ESC, запросами разрешения и задержками повторной блокировки, а курсор не уходит с окна при перетаскивании. Запасной вариант — программный `exitPointerLock()`: по документу Chromium повторная блокировка после него возможна без жеста, но это нужно проверить в Firefox и Safari.
4. **ESC = пауза и меню**, никогда не «тихий» выход. Обрабатывать `pointerlockchange`: если блокировка потеряна, показать «Кликните, чтобы продолжить».
5. **Сырые данные мыши:** `unadjustedMovement: true` с запасным вариантом. Сглаживание и ускорение по умолчанию 0, как в Star Citizen и CS. Слайдер чувствительности и инверсия Y. Ограничение наклона примерно ±85° (рекомендация).
6. **Ретикль меняет форму по контексту:** точка — ничего, кольцо — можно взять, рука — можно тянуть или крутить, замок — заблокировано. Подсказка клавиши рядом.
7. **Манипуляции «как в Amnesia»:** клик в любом месте рукоятки, двери или крышки, а дальше 2D-движение превращается в силу вдоль допустимой оси объекта. Без пружинного отскока: открытое остаётся открытым. Для вращения (винт, вентиль) движение мыши интерпретируется как круговое.
8. **Обучение без давления**, как в HL2: первая операция на верстаке без таймера и без отказов.

---

## 5. Язык форм для внутренних узлов ремонтируемой машины

### Что делают лучшие примеры
**Реальная инженерия обслуживания, FAA HFDS гл. 4** ([PDF](https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch4_Designing_equipment_for_maintenance.pdf)):
- **Модули.** Тяжёлое и сложное делится на модули (4.1.2.7). Блоки независимы, взаимозаменяемы и легко меняются (4.3.1.2), снимаются одним человеком (4.3.1.5). Число входов и выходов блока минимально (4.3.1.6).
- **Ручки:**
  - нужны на всём, что носят; от 4,5 до 18 кг — одна или несколько ручек на одного человека; от 18 до 68 кг — на двоих и более (4.2.5.1);
  - диаметр растёт с весом: 6 / 13 / 19 / 25 мм (4.2.5.3.2), пальцы обхватывают ручку минимум на 120°;
  - одиночная ручка стоит над центром масс, пара — на противоположных сторонах, на уровне центра масс или выше; зазор от препятствий не меньше 50 мм (4.2.5.4).
- **Доступ.** Лучше один большой проём, чем несколько малых (4.4.1.2). Часто отказывающее, например предохранители и лампы, должно меняться легко (4.1.2.8). Самое критичное и самое часто обслуживаемое — самое доступное (4.3.4.2). К проёму не должно мешать ничего снимать (4.4.5.7).
- **Цвет и маркировка:**
  - не больше 9 цветов, различимых и при нарушениях цветового зрения (4.3.5.5);
  - взаимозаменяемые блоки различаются цветом, размером, формой, креплением, надписью (4.3.2.2);
  - надписи видны в установленном положении, расположены одинаково на похожих блоках и читаются с 710 мм (4.3.5.2–4.3.5.3);
  - блоки тяжелее 13,6 кг несут табличку веса и центра масс (4.3.5.1.3).
- **Крепёж.** Быстроразъёмные соединители для дистанционного обслуживания (4.2.9.2), невыпадающий крепёж (4.2.9.3), мелкие крышки на привязи (4.5.1.17).

**LRU / ARINC 600:**
- LRU — обычно герметичный блок для быстрой замены «на линии». Форм-фактор по ARINC 404/600, стандартный лоток с подключением охлаждения, питания и земли ([Wikipedia, LRU](https://en.wikipedia.org/wiki/Line-replaceable_unit));
- у большинства LRU есть ручки, вес и габарит заданы так, чтобы блок проходил в люк. Крепление быстросъёмное, инструмент либо не нужен, либо нужна одна стандартная отвёртка ([там же](https://en.wikipedia.org/wiki/Line-replaceable_unit)).

**NASA ORU (МКС):**
- типовые захваты под робота (H-fixture для массивных узлов, Micro-fixture — самый частый, Micro-Conical — для тесных мест) и мишень наведения;
- массы от примерно 100 до 1100 кг, но интерфейс у всех единый ([Wikipedia, ORU](https://en.wikipedia.org/wiki/Orbital_replacement_unit)).

**Серверы, hot-swap:** оранжевый цвет на компоненте или этикетке означает, что узел можно менять горячим и что здесь точки касания. Красные полоски у защёлки дисков отмечают hot-swap ([Lenovo, user guide](https://www.manualslib.com/manual/1527220/Lenovo-5468.html?page=35)). Цвет здесь означает «здесь трогать», а не декор.

**Игры:**
- **Star Citizen:** строгие размеры S0–S4, порт принимает один тип и один размер, S1–S2 меняются в полёте, S3–S4 только в ангаре ([starcitizen.tools](https://starcitizen.tools/Ship_components); [The Impound](https://theimpound.com/blogs/guides/star-citizen-ship-components-sizes-compatibility-and-planning-a-loadout)). Размер служит языком возможностей: по нему видно, что ты унесёшь сам, а что нет.
- **Hardspace: Shipbreaker:** разрушаемые детали — простые выпуклые формы, а сложность изображают текстурой. У каждого корабля чётко читаются пол и потолок ([Xbox Wire](https://news.xbox.com/en-us/2022/08/23/how-blackbird-interactive-crafted-an-immersive-future-for-hardspace-shipbreaker/)). Точки резки на сканере жёлтые ([Xbox Wire](https://news.xbox.com/en-us/2022/09/21/tackling-your-first-ship-in-hardspace-shipbreaker/)), назначения окрашены в зелёный, синий и красный ([gameplay.tips](https://gameplay.tips/guides/7887-hardspace-shipbreaker.html)).
- **Car Mechanic Simulator:** после осмотра детали окрашиваются — зелёный «в порядке», жёлтый или оранжевый «износ», красный «менять» ([Gamepressure, CMS 2021](https://www.gamepressure.com/car-mechanic-simulator-2021/malfunction-diagnostics/z1ebf4)).
- **Valve:** силуэт — «building block… identifiable at first read». В L4D палитра обесцвечена, но аптечки и выходы должны «pop». Детали сосредоточены там, куда смотрит игрок ([Game Developer, Valve](https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay)).
- **Naughty Dog (Uncharted 4):** единый цветовой код через всю игру (у всех уступов белая линия), разделение по тону пола и стен, геймплей важнее арта ([Game Developer](https://gamedeveloper.com/design/-i-uncharted-4-i-artist-shares-tips-on-making-your-game-more-readable)).

### Ответ на вопрос «делать ли внутренности крупнее и проще?»
Да. Все источники сходятся: **узел замены должен быть отдельной, простой, крупной формой с одним очевидным «здесь брать»**, а сложность нужно передавать текстурой и мелкими деталями на поверхности, а не геометрией (Shipbreaker). При этом внутреннее пространство остаётся плотным, если узлы стоят в **стойке со стандартным шагом**, как в ARINC 600 или серверной корзине: разные узлы — это кратные ширины одного модуля, а не произвольные формы.

### Правила для прототипа
1. **4–6 заменяемых узлов на модуль**, у каждого свой силуэт-примитив:
   - цилиндр — конденсатор или накопитель;
   - рёбристый короб — охладитель;
   - куб с одной верхней ручкой — преобразователь;
   - плоская кассета с рядом гнёзд — реле с предохранителями;
   - низкая плита с разъёмами — шина.
   Силуэт должен узнаваться с 1,5–2 м, с расстояния ходьбы (рекомендация по принципу Valve).
2. **Размер — язык возможностей:** мелкие узлы до примерно 9 кг берутся рукой, средние тележкой, крупные только краном. Классы размеров — кратные одного шага стойки (рекомендация по SC S1–S4 и ARINC).
3. **Один «цвет касания» на всю игру** (например, оранжевый, как hot-swap у серверов) только для ручек, защёлок и мест захвата. Никакой другой элемент этим цветом не красится. Корпус узлов нейтральный, обесцвеченный.
4. **Ручки по HFDS:** одна над центром масс или две по бокам, зазор не меньше 50 мм. Ручка видна с рабочей позиции. Это и есть аффорданс «бери здесь».
5. **Разъёмы спереди, лицом к технику** (LRU). Направляющие рельсы в отсеке видны и имеют фаску. Ключ-асимметрия не даёт вставить узел наоборот (HFDS 4.2.8.2).
6. **Единая индикация состояния на каждом узле:** диод и полоска в одном и том же месте корпуса, цвета как на инженерном экране (зелёный/жёлтый/красный/белый). Экран и железо говорят одним языком.
7. **Предохранители — самое частое обслуживание**, поэтому самые доступные: кассета у края, за отдельной быстросъёмной крышкой (HFDS 4.1.2.8, 4.3.4.2).
8. **Не больше 6–9 значимых цветов** в сумме по UI и маркировке, каждый с дублем формой или иконкой (HFDS 4.3.5.5).
9. **Один большой сервисный проём** вместо нескольких мелких. Крышка явно показывает «закрыта / открыта / не зафиксирована»: подпружинена и стоит открытой, пока не защёлкнута (HFDS 4.4.1.2, 4.5.1.10).

### Референсные изображения
- https://robertsspaceindustries.com/i/d9ac0132049e6c3ffa16b383f873bbbd056a2250/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResj1zJHMk3hVMZVBNLsQiceNe8QA29FHwWW/starcitizen-components-01.jpg — компоненты кораблей SC
- https://robertsspaceindustries.com/i/7b9702cd7c00101fe8d01fae1b9e6b81ce79b53e/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjResjuZrdWRUjhMUFFNehaFXMmrA3G23gcAnA/gravgen1.jpg — генератор гравитации SC
- https://robertsspaceindustries.com/i/0f546e3cf792cc9ecb488aaa7a680ff81f88abad/ADdPNihJzmPbNuTnFsH1DqUeqBRpXdSXVVtgJTyDDgscGKrzJuoFjReskkfMrEwL4zv6f67pphMsjzcxWLQG68nTg/lifesupport1.jpg — генератор жизнеобеспечения SC
- Лотки ARINC 600 (каталоги PDF с чертежами): https://amphenol.co.jp/military/catalog/ARINC600_Trays.pdf, https://rockwellcollins.com/-/media/files/unsecure/page-content/marketing/a/arinc-404-600-specialty-trays/is-arinctrays.pdf

---

## Сводный список ключевых источников
- Engineering Design Doc 4.5 (зеркало): https://lemmy.world/post/39691893
- RSI Engineering Gameplay Guide (зеркало): https://api.star-citizen.wiki/comm-links/20935
- SC Quick Guides, Engineering: https://scquickguides.com/guides/engineering/
- Scopique, впечатления от инженерного терминала: https://scopique.com/2025/12/05/an-update-on-my-engineering-thoughts/
- RSI Components, Power, Signatures: https://api.star-citizen.wiki/comm-links/20263
- Star Citizen 3.24.2 (MFD): https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.24.2
- RSI Flight & Fight (PIP = Predicted Impact Point): https://api.star-citizen.wiki/comm-links/17647
- RSI FOIP/VOIP guide: https://support.robertsspaceindustries.com/hc/en-us/articles/360009579674-FOIP-VOIP-and-Freelook-Guide
- Arma 3 BIS_fnc_PIP: https://community.bistudio.com/wiki/BIS_fnc_PIP
- Stormworks camera: https://stormworks.fandom.com/wiki/Camera_medium
- Space Engineers, запрос на камеру → LCD: https://support.keenswh.com/spaceengineers/pc/topic/live-camera-feed-to-lcd-screens
- Alien: Isolation (GameSpot; Engadget): https://www.gamespot.com/articles/baked-in-the-past-the-lo-fi-sci-fi-of-alien-isolation/1100-6418409/ ; https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html
- Камеры крюка: https://www.constructionequipmentguide.com/through-the-lens-and8212-cameras-help-entire-crane-team-safely-see-big-picture/61330
- three.js Render Targets: https://threejs.org/manual/en/rendertargets.html
- RSI Cargo Interaction: https://api.star-citizen.wiki/comm-links/14677
- Hardspace (gameplay.tips; TheGamer): https://gameplay.tips/guides/7887-hardspace-shipbreaker.html ; https://www.thegamer.com/hardspace-shipbreaker-grappler-tethers-controls-tips-tricks-guide/
- My Summer Car, кран: https://www.gamepressure.com/my-summer-car/installing-the-engine-in-the-car/zdc811
- NCCCO, пульт крана: https://open-exam-prep.com/study-guides/nccco-overhead-crane/overview-pre-operation/controls-warning-devices
- Demag, символы пульта: https://www.demagcranes.com/en-us/node/5631
- Konecranes, OSHA: https://www.konecranes.com/en-us/safety/crane-equipment-safety/electrical-crane-controls
- Space Engineers Connector / Merge Block: https://spaceengineerswiki.com/Connector ; https://spaceengineerswiki.com/Merge_Block
- KSP DPAI: https://github.com/bwheatley/DPAI
- Frictional Games, физическое взаимодействие: https://frictionalgames.com/?p=813
- SOMA: https://www.pcgamer.com/the-weighty-doors-and-switches-of-soma
- PowerWash Aim Mode: https://www.destructoid.com/powerwash-simulator-new-aim-mode-motion-sickness-birthday-update/
- MDN Pointer Lock: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API
- web.dev, unadjustedMovement: https://web.dev/articles/disable-mouse-acceleration
- Chromium Mouse Lock design: https://www.chromium.org/developers/design-documents/mouse-lock/
- three.js PointerLockControls: https://threejs.org/docs/pages/PointerLockControls.html.md
- Star Citizen Game Options: https://starcitizen.tools/Game_Options
- FAA HFDS гл. 4: https://hf.tc.faa.gov/hfds/download-hfds/hfds_pdfs/Ch4_Designing_equipment_for_maintenance.pdf
- LRU / ORU (Wikipedia): https://en.wikipedia.org/wiki/Line-replaceable_unit ; https://en.wikipedia.org/wiki/Orbital_replacement_unit
- Lenovo hot-swap цвета: https://www.manualslib.com/manual/1527220/Lenovo-5468.html?page=35
- Valve и читаемость: https://gamedeveloper.com/art/in-depth-how-valve-makes-art-to-enhance-gameplay
- Uncharted 4 и читаемость: https://gamedeveloper.com/design/-i-uncharted-4-i-artist-shares-tips-on-making-your-game-more-readable
- Car Mechanic Simulator, осмотр: https://www.gamepressure.com/car-mechanic-simulator-2021/malfunction-diagnostics/z1ebf4
