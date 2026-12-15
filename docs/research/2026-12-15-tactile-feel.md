# Каскад: тактильный срез. Как ощущаются руки, приборы, материалы, свет и звук (исследование, 2026-12-15)

Status: research, 2026-12-15, written for the tactile slice (https://claude.ai/artifact/HjsXe46VV1U9C4Rz4owe6d) by the Claude session that holds the vision; copied into the repository with Alex's assignment «доводка этапа А». Pictures: [../references/](../references/README.md).


Кластер: ощущение касания и интерфейсов. Всё ниже взято со страниц, которые я прочитал; ссылка стоит у каждого факта. Пометка [не проверено] значит, что факт я не нашёл на прочитанной странице. «Для Каскада» везде моё предложение, а не факт из источника.

**Картинки.** Скачать референсы не получилось: прокси этой сессии отклонил все хосты картинок (Steam CDN `shared.fastly.steamstatic.com` и `cdn.akamai.steamstatic.com`, `commons.wikimedia.org`, `roadtovr.com`, `cdn.mos.cms.futurecdn.net`, `www.engadget.com`). Папка `refs/` пуста. Ниже у каждого примера записаны прямые URL картинок, которые я нашёл на страницах. Их можно скачать вручную или после того, как эти хосты разрешат.

---

## Часть 1. Примеры

### 1. Half-Life: Alyx: руки, гравитационные перчатки, индикатор на тыльной стороне перчатки

**Что впечатляет**
- **Притяжение в три стадии:** выбор (предмет подсвечивается), захват (по нажатию курка цель фиксируется, движение руки её уже не меняет), подтверждение жестом рывка. У каждой стадии свой звук. Траектория предмета подстраивается в реальном времени, скорость и путь подобраны так, чтобы не казалось, будто предмет «примагничен автоматически» ([Road to VR](https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/)).
- **Звук перчаток из пяти слоёв:** петля руки, «rollover» от выбранного предмета, петли лучей от руки к предмету, пинг предмета при захвате и пинг руки при рывке запястьем. Источники: сильно обработанные записи механики (сервоприводы, пишущие машинки, часы), синтезаторы (Access Virus, Serum) и обработанный выпуск воздуха для запуска, который должен был звучать как «satisfying foomph» (Dave Feise, [A Sound Effect](https://asoundeffect.com/half-life-alyx-vr-sound/)).
- **Звуки хвата нарочно однообразны.** Звуков хвата всего несколько: «a deliberate decision to provide clear familiar feedback». Удары предметов при этом многослойные, слой выбирается по скорости, вариантов «many thousands». Физику предметов записывали много дней (Roland Shaw, [там же](https://asoundeffect.com/half-life-alyx-vr-sound/)).
- **Почти у каждого предмета свой звук встряхивания:** VHS-кассета, телевизор, коробок спичек ([Road to VR](https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/)).
- **Масштаб звука согласован.** Тестерам нравилось, когда «sound matched scale in a consistent manner across elements». Ценой стало то, что вес и размер почти перестали использоваться как художественный приём (Shaw, [A Sound Effect](https://asoundeffect.com/half-life-alyx-vr-sound/)).
- **Выстрел из четырёх слоёв:** Head, Body, LFE, Tail. Head и Body проходят через HRTF и звучат из точки, LFE и Tail идут мимо HRTF, чтобы «smoosh the sound out». У каждого слоя 3–5 вариантов (Feise, [там же](https://asoundeffect.com/half-life-alyx-vr-sound/)).
- **Без HUD.** Мониторы на тыльной стороне левой перчатки показывают здоровье (три сердца, мигают при тяжёлом ранении), патроны и смолу. Индикаторы начинались как наручные часы, потом переехали на кисть, поэтому на перчатках остались детали корпуса часов ([Combine OverWiki](https://combineoverwiki.net/wiki/Gravity_Gloves)). Вне боя дисплей синий, с оружием показывает оранжевую иконку пули с числом ([PCGamesN](https://www.pcgamesn.com/half-life-alyx/vr-design)).
- **Патроны видны на самом магазине.** У каждого патрона в магазине пистолета свой огонёк, на дне радиальный индикатор, яркость падает вместе с боезапасом, пустой магазин не светится ([Road to VR](https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/)).
- **Отдельная кнопка-переключатель для притяжения провалилась на тестах:** игроки ей не пользовались. Хват и притяжение оставили на похожих жестах ([Combine OverWiki](https://combineoverwiki.net/wiki/Gravity_Gloves)).

**Почему работает.** Каждое действие разбито на стадии, у каждой стадии своя подсказка. Звуки частых действий постоянны и узнаваемы, звуки физики разнообразны и масштабируются по скорости и массе. Информация живёт на предмете, к которому относится.

**Для Каскада.** Наручный прибор с тремя-четырьмя простыми глифами вместо экрана текста. Захват модуля в три стадии: подсветка, фиксация, рывок, у каждой свой звук. Заряд и состояние модуля показывает сам модуль: огоньки на корпусе, яркость, не меню. Один звук хвата на весь мир, и при этом сотни вариантов ударов по массе и скорости.

**Источники:** https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/ · https://asoundeffect.com/half-life-alyx-vr-sound/ · https://combineoverwiki.net/wiki/Gravity_Gloves · https://www.pcgamesn.com/half-life-alyx/vr-design

**Картинки (не скачаны, хост заблокирован):**
- Скриншот Steam: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/546560/ss_ddc667aa2687543c0baa1a63c6bdb5fa59e0617e.1920x1080.jpg` (страница: https://store.steampowered.com/app/546560/HalfLife_Alyx/)
- og:image статьи: `https://roadtovr.com/wp-content/uploads/2026/04/ixrd-alyx-thumb.jpg` (страница: Road to VR выше)

---

### 2. Alien: Isolation: аналоговая техника, CRT, детектор движения, станция сохранения

**Что впечатляет**
- **Экраны прошли через настоящую аналоговую технику.** Меню инвентаря и экраны загрузки со сканлайнами записали на VHS, проиграли на кинескопных телевизорах, сняли и вернули в игру. Кабели мяли, вокруг телевизора клали магниты, чтобы картинка сбоила. «I think we broke two VCRs and at least two TVs» (Alistair Hope, [Engadget](https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html)).
- **В звук вписаны настоящие электромагнитные шумы** старых телевизоров и электроники. Использовался аналоговый синтезатор ARP 1970-х ([Engadget](https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html)).
- **Правило дизайна:** в игре нет ничего, что нельзя было построить в 1979 году. Полароиды вместо цифровых рамок, бумага вместо датападов: «Everything has a function and a tangible nature to it.» Прибор взлома вырос из военных раций и портативных телевизоров ([GamesRadar](https://www.gamesradar.com/au/why-detail-king-alien-isolation/)).
- **Детектор движения как предмет, а не оверлей:** игрок должен «kind of hunker over it» ([GamesRadar](https://www.gamesradar.com/au/why-detail-king-alien-isolation/)). Взгляд на экран детектора размывает остальной мир, а писк привлекает чужого. Звук детектора собран как «hybrid between the first movie and the second movie» (Jeff van Dyck, [PC Gamer](https://pcgamer.com/the-audio-of-alien-isolation)).
- **Фоли тела героини:** скрипят кеды, звенит рюкзак с инструментами, шуршат штанины комбинезона. Когда чужой рядом, гул станции стихает, и вперёд выходят дыхание и щелчки приборов. Далёкие звуки срезаются по верхам и низам: «If you don't apply those effects artificially the soundscape sounds wrong» ([PC Gamer](https://pcgamer.com/the-audio-of-alien-isolation)).
- **Станция сохранения:** вставить карточку и ждать, пока терминал прогреется и три огня погаснут один за другим. Других сохранений нет. «Saving became tense. Looking for a save became tense.» Игроки качали коленом и уговаривали экран (Gary Napper, [Game Developer](https://gamedeveloper.com/design/game-design-deep-dive-the-save-system-of-i-alien-isolation-i-)). Точная длительность в статье не названа.

**Почему работает.** Интерфейс подчиняется физике своего времени. Ожидание прибора длится реальное время, и игрок сам наполняет его смыслом. Чтобы смотреть на прибор, приходится отвернуться от мира.

**Для Каскада.** Берём метод, а не мрачность: прогнать UI-текстуры экранов через реальный носитель (VHS, старый монитор, снять на телефон) и получить материал вместо «чистого пикселя». Ритуал «вставить ключ-модуль и дождаться трёх огней» подходит для сохранения или синхронизации в ангаре. Правило «ничего, чего нельзя напечатать по Стандарту» станет аналогом правила 1979 года. Взгляд на наручный прибор сужает обзор.

**Источники:** https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html · https://pcgamer.com/the-audio-of-alien-isolation · https://www.gamesradar.com/au/why-detail-king-alien-isolation/ · https://gamedeveloper.com/design/game-design-deep-dive-the-save-system-of-i-alien-isolation-i-

**Картинки (не скачаны):**
- `https://www.engadget.com/engadget/2014-10-07-alien-isolation-launch-interview/AI_LAUNCH_SCREEN010_1411636920.jpg` (страница Engadget выше)
- `https://cdn.mos.cms.futurecdn.net/a21764c4edc9de9d51405e1c970750c4.jpg` (og:image, PC Gamer)

---

### 3. Hardspace: Shipbreaker: звук через касание, масса и материал, «грязный воздух» в ангаре

**Что впечатляет**
- **В вакууме нет звука по воздуху.** «Airborne sound should only be present if the player is inside a ship in a pressurized environment.» При разгерметизации эмиттеры глушатся ([Audiokinetic, Ben McCullough](https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker)).
- **Звук слышен через скафандр, когда игрок касается источника.** Им управляют три RTPC: Grab, Prox, Physics. Хват приглушает звуки окружения, разовые физические удары приглушают и то и другое. Касание даёт геймплей: по звуку трубы слышно, есть ли в ней топливо ([там же](https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker)).
- **Звук выбирается по массе и материалу.** У каждой детали есть Tag (конкретный звук), Family (общий) и порог в процентах от исходной массы. Пока обломок тяжелее порога, звучит конкретный звук, легче — общий. Сила удара и масса идут в RTPC и меняют воспринимаемый размер ([там же](https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker)).
- **«Ресинтезатор»:** выдуманный прибор скафандра, который синтезирует звуки опасностей поблизости и звучит деградированно и глитчево (деградация сэмпла, ступенчатый фленджер, микро-заикание). С апгрейдами сбоев становится меньше ([там же](https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker)).
- **Свет ангара:** «four or five shadow-casting lights» на ангар. При наддуве корабля объёмный «dirty air» с пылью делает луч налобного фонаря «as vivid as a searchlight». Знаки опасности ставятся проекционными декалями, а руки должны ощущаться как «your hands» ([Unity](https://unity.com/resources/shipbreaker)).

**Почему работает.** Звук следует симуляции: где нет воздуха, нет звука. Касание становится органом чувств, а прибор объясняет, откуда в вакууме звук.

**Для Каскада.** Это почти готовая модель для ангара обслуживания. Положил ладонь на модуль и слышишь его нутро: гул исправного, дребезг больного. Звук удара зависит от массы обломка и делится на «семейство» и «конкретику». В ангаре 4–5 главных теневых источников и лёгкая взвесь в воздухе, на которой видны лучи.

**Источники:** https://www.audiokinetic.com/en/sound-in-the-silence-of-space-the-systems-of-hardspace-shipbreaker · https://unity.com/resources/shipbreaker

**Картинки (не скачаны):** картинки из блока «About» на Steam: `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1161580/extras/c2fa22f65b70c3d2bfdf3341c9390040.avif`, `.../extras/32df31f8e2d1b2cb1473c10e265db5c6.avif` (страница: https://store.steampowered.com/app/1161580/). Это не подтверждённые скриншоты 1920×1080.

---

### 4. Dead Space: интерфейс на костюме (RIG)

**Что впечатляет**
- **Интерфейс на самом костюме.** Ведущий UI-дизайнер Dino Ignacio на GDC 2013 рассказывал, как интерфейс стал диегетическим, чтобы «remove a wall of safety between the player and the game». Здоровье, инвентарь, выбор оружия и путеводитель показаны в мире через RIG ([Game Developer](https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface)).
- **Детали, которых в прочитанной статье нет:** полоса здоровья вдоль позвоночника, стазис-индикатор на спине, голограмма счётчика патронов над оружием. Это общеизвестно, но [не проверено] по прочитанным страницам.

**Почему работает.** Нет безопасного слоя меню: открыть инвентарь значит остаться уязвимым в мире.

**Для Каскада.** Состояние скафандра или инструмента вынести на сам предмет так, чтобы его было видно в первом лице: светящиеся сегменты на запястье и на инструменте в руке. Открытый наручный прибор не ставит мир на паузу.

**Источник:** https://gamedeveloper.com/design/video-designing-i-dead-space-i-s-immersive-user-interface (доклад: «Crafting Destruction: The Evolution of the Dead Space User Interface», https://gdcvault.com/play/1017723/contactUs)

**Картинки:** не найдены. Страница Steam (https://store.steampowered.com/app/1693980/) закрыта проверкой возраста.

---

### 5. Boneworks: тело и вес через физику

**Что впечатляет**
- **Тяжёлое нужно поднимать как тяжёлое:** металлическую бочку, кувалду двумя руками. В обучении игрока просят изобразить подъём предмета, которого в руках нет ([GamesBeat](https://gamesbeat.com/how-boneworks-turns-your-body-into-its-key-mechanic/)).
- **Физика вместо суперсил:** «what looks cool in VR often doesn't feel cool». Дверь открывается только за ручку. Скорость рук ограничена анатомией (Brandon Laatsch, [там же](https://gamesbeat.com/how-boneworks-turns-your-body-into-its-key-mechanic/)).
- Техническая реализация веса (запаздывание руки за тяжёлым предметом) в статье не описана: [не проверено].

**Почему работает.** Вес передаётся тем, что предмет сопротивляется жесту.

**Для Каскада (мышь и клавиатура, не VR).** Вес передаётся инерцией. Тяжёлый модуль догоняет точку хвата с задержкой и пружиной, лёгкий прилипает сразу. Камера чуть приседает при подъёме тяжёлого. Двуручные предметы занимают обе «руки» на наручном приборе.

**Источник:** https://gamesbeat.com/how-boneworks-turns-your-body-into-its-key-mechanic/

**Картинки:** не найдены.

---

### 6. Firewatch: карта, компас и рация в руках

**Что впечатляет**
- **Карту и компас нужно достать.** Бумажная карта, на которой герой сам дорисовывает тропы и обводит важное. Компас тоже достают каждый раз, его нет на экране постоянно ([Game Developer](https://gamedeveloper.com/design/how-firewatch-s-ui-enhances-player-immersion)).
- **Рацию достают, чтобы ответить.** Недиегетика оставлена «the supporting cast to fill in the gaps»: маленькая иконка рации и текстовые варианты реплик ([там же](https://gamedeveloper.com/design/how-firewatch-s-ui-enhances-player-immersion)).

**Почему работает.** Ориентироваться — это действие, и оно занимает руки. Карта копит следы прохождения: это журнал, который пишет сам персонаж.

**Для Каскада.** Схема города или ангара на планшете-листе, куда прибор сам добавляет проложенные маршруты и пометки. Связь — отдельный прибор: поднести к лицу, нажать тангенту. Недиегетики минимум, и где она остаётся, это осознанный «второй план».

**Источник:** https://gamedeveloper.com/design/how-firewatch-s-ui-enhances-player-immersion

**Картинки:** не найдены (на странице Steam нет скриншотов в доступном тексте).

---

### 7. Outer Wilds: бортовой компьютер как единственная память, скафандр без полосок здоровья

**Что впечатляет**
- **Бортовой компьютер — единственное, что переживает петлю времени.** Он хранит найденное по местам или в виде «паутины связей» ([Wikipedia](https://en.wikipedia.org/wiki/Outer_Wilds)). Компьютер стоит в кормовом отсеке корабля, записи разбиты по планетам и подразделам ([Outer Wilds wiki](https://outerwilds.fandom.com/wiki/Computer?oldid=5113)).
- **Урон показан иконкой скафандра, которая краснеет**, числовой полосы здоровья нет ([Wikipedia](https://en.wikipedia.org/wiki/Outer_Wilds)).
- **Корабль чинят руками:** столкновения ломают узлы, и чтобы починить узел, надо выйти и взаимодействовать со сломанной частью ([Wikipedia](https://en.wikipedia.org/wiki/Outer_Wilds)).
- **Корабль — «barely airtight tin can»** с привязанными ракетными ускорителями ([GamesRadar](https://www.gamesradar.com/the-making-of-outer-wilds)).

**Почему работает.** Знание лежит в физическом месте, к которому нужно прийти. Поломка видна на предмете и чинится на предмете.

**Для Каскада.** Журнал Каскада — терминал в ангаре или каюте, а не меню на кнопке. Поломки показаны прямо на модулях корабля, их чинят руками там, где они стоят (это сходится со Стандартом: вынул чужой модуль, вставил свой).

**Источники:** https://en.wikipedia.org/wiki/Outer_Wilds · https://outerwilds.fandom.com/wiki/Computer?oldid=5113 · https://www.gamesradar.com/the-making-of-outer-wilds

**Картинки (не скачаны):** `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/753640/ss_09f0fa8d9b8d7da1408cf4e03303d896cbd9be18.1920x1080.jpg` (страница: https://store.steampowered.com/app/753640/)

---

### 8. Duskers: интерфейс как язык машины

**Что впечатляет**
- **Дронами управляют командами в командной строке**, а не выделением рамкой. Игрок «speaking in the drone's language». Командная строка напоминает, что «there's no one in that space craft with you». Цель — ощущение оператора «behind a monitor and you're seeing a filtered view» (Tim Keenan, [Game Developer](https://gamedeveloper.com/design/road-to-the-igf-misfits-attic-s-i-duskers-i-)).

**Почему работает.** Неудобство и чужеродность интерфейса — часть фантазии. Интерфейс сообщает, кто ты в этом мире.

**Для Каскада.** Диагностический порт модуля по Стандарту: короткие команды (`diag`, `pair`, `flash`) на маленьком экране инструмента. Это не основной способ игры, а «разговор на языке Стандарта» для глубокой работы.

**Источник:** https://gamedeveloper.com/design/road-to-the-igf-misfits-attic-s-i-duskers-i-

**Картинки:** не найдены.

---

### 9. Iron Lung: мир только через прибор

**Что впечатляет.** Подлодка SM-13 без иллюминаторов: люк заварен, передний иллюминатор закрыт металлом. Наружу смотрит только дешёвая камера, она делает снимки. Навигация по карте и приборам ([Wikipedia](https://en.wikipedia.org/wiki/Iron_Lung_(video_game))).

**Почему работает.** Ограничение канала восприятия: каждый снимок — событие, а прибор становится глазами.

**Для Каскада.** Точечно, а не везде: вылет на сервисном боте или стыковка по камере, где мир виден только в мониторе с задержкой и шумом. Контраст с открытым красивым городом.

**Источник:** https://en.wikipedia.org/wiki/Iron_Lung_(video_game)

**Картинки:** не найдены.

---

### 10. DCS World и Microsoft Flight Simulator: кликабельная кабина как ритуал

**Что впечатляет**
- **Холодный запуск AH-64D в DCS** — около 25 шагов в кресле пилота. Батарея (BATT), тест ламп кнопкой PRESS TO TEST, при котором загораются все органы, тест пожарной системы. Затем поднять крышку кнопки APU и нажать, дождаться звука и лампы, потом сигналов Master Warning/Caution. Двигатель: держать стартер, на NG > 20 % перевести РУД в IDLE, ждать около 66 % ([Gamepressure](https://www.gamepressure.com/digital-combat-simulator-ah-64d/cold-start/zafa03)).
- **Как трогать органы мышью в MSFS.** Режим Legacy: клик по тумблеру, колесо по ручке, перетаскивание рычага. Режим Lock: навести (подсветка), выбрать, потом крутить. Подсказка называет орган и его текущее значение. У соосных ручек внутреннее и внешнее кольцо — разные цели. Рычаги с упорами (detents) требуют отдельного действия ([FlyAway Simulation](https://flyawaysimulation.com/ask/answers/use-cockpit-interaction-msfs-2024/)).

**Почему работает.** Порядок включения — это рассказ о машине: оживает свет, потом звук, потом экраны. Каждый орган имеет одну механику (щёлк, поворот, протяжка), её можно угадать по форме.

**Для Каскада.** «Холодный запуск» корабля в ангаре из 5–7 шагов, а не 25: аккумулятор, тест ламп, поднять крышку, пуск, ожидание оборотов. Каждый тип органа — одна мышиная механика: тумблер — клик, ручка — колесо, рычаг — протяжка с упорами. Наведение подсвечивает орган, рядом диегетическая бирка с названием.

**Источники:** https://www.gamepressure.com/digital-combat-simulator-ah-64d/cold-start/zafa03 · https://flyawaysimulation.com/ask/answers/use-cockpit-interaction-msfs-2024/

**Картинки:** не найдены.

---

### 11. Авиация: «тёмная кабина» и защитные крышки тумблеров

**Что впечатляет**
- **Тёмная кабина:** табло, которые «simply stay off when everything is normal». «Basically, no light, no warning.» Загорается только неисправное. Первым загорается Master Caution «right in front of the pilot», рядом табло системы (например FUEL), а на верхней панели лампа конкретной неисправности (LOW PRESSURE) ([Lean Enterprise Institute](https://www.lean.org/the-lean-post/articles/the-dark-cockpit-what-aviation-can-teach-lean-leaders/)). Цвета ламп (янтарный, красный, белый, синий) в статье не названы: [не проверено].
- **Защитные крышки:** подпружиненные крышки на двух- и трёхпозиционных тумблерах требуют двойного движения («dual-motion switch actuation») для критичных функций. Крышка либо закрывается сама, либо фиксируется открытой ([Safran](https://www.safran-group.com/products-services/switch-guards.md)).

**Почему работает.** Тишина означает норму, свет означает внимание. Иерархия «общее → система → конкретика» ведёт взгляд. Двойное движение превращает опасное действие в осознанный жест.

**Для Каскада.** Главное правило для ангара и кабины: исправные модули тёмные и тихие, неисправный зажигает янтарь. На наручном приборе одна «мастер-лампа», которая ведёт к системе, а система к модулю. Сброс, перезагрузка, катапультирование модуля — под откидной крышкой: клик открывает, второй клик срабатывает, крышка закрывается со щелчком.

**Источники:** https://www.lean.org/the-lean-post/articles/the-dark-cockpit-what-aviation-can-teach-lean-leaders/ · https://www.safran-group.com/products-services/switch-guards.md

**Картинки:** не найдены.

---

### 12. Ностромо (Ron Cobb) и Syd Mead: прикладная индустриальность и обаятельное будущее

**Что впечатляет**
- **Семиотический стандарт Кобба:** иконки в скруглённых прямоугольниках на стенах, полное название «Semiotic Standard For All Commercial Trans-Stellar Utility Lifter And Heavy Element Transport Spacecraft». Логотип Weylan-Yutani стоит на одежде, контейнерах, кружках, миске кота, банках пива. Изогнутые CRT подчёркивают «legacy technology». Аварийная панель: крупные однозначные органы PUSH, PULL, рычаги ONE и TWO за лючком ([Typeset in the Future](https://typesetinthefuture.com/2014/12/01/alien/)).
- **Корабль как завод:** Nostromo задуман как орбитальный нефтеперерабатывающий завод, это прямой перенос земной инфраструктуры (электростанции, погрузочные платформы, промышленная вентиляция). Трубы, клапаны, решётки, кабели наружу. «The ship did not simulate technological transparency, but rather the heaviness of the productive machine» ([Domus](https://www.domusweb.it/en/news/2025/09/19/alien-design-nostromo.html)).
- **Противовес — Syd Mead:** будущее, вынесенное вперёд «not so far that people couldn't relate to it». Иллюстрации транспорта для US Steel, работа в Ford Advanced Design ([Wallpaper](https://www.wallpaper.com/technology/in-memoriam-syd-mead-1933-2019)). «It still is the idea that wins...every time» ([Wikiquote](https://en.wikiquote.org/wiki/Syd_Mead)).

**Почему работает.** Единая система знаков делает мир правдоподобным: кто-то это стандартизировал, а люди этим пользуются. Видимая механика объясняет, как всё работает. Mead добавляет то, чего нет у «Чужого»: техника красивая и понятная, а не враждебная.

**Для Каскада.** Это прямое попадание в лор: Стандарт победил в войне, значит у мира есть **своя семиотика Стандарта**. Единые иконки разъёмов, классов модулей, давления и питания, одинаковые на заводе в провинции и на флагмане. Маркировка повсюду: на кружке, на ящике, на модуле. Индустриальность берём у Кобба (видимые крепления, разъёмы, трубы), а свет, цвет и обаяние у Mead. Не серо и не грязно: чисто, ухоженно, с честной механикой.

**Источники:** https://typesetinthefuture.com/2014/12/01/alien/ · https://www.domusweb.it/en/news/2025/09/19/alien-design-nostromo.html · https://www.wallpaper.com/technology/in-memoriam-syd-mead-1933-2019 · https://en.wikiquote.org/wiki/Syd_Mead

**Картинки (не скачаны):**
- `https://www.domusweb.it/content/dam/domusweb/it/news/2025/09/19/architetture-ostili-lo-spazio-costruito-nelluniverso-di-alien-dalla-nostromo-a-oggi/domus-alien-apertura.jpg.foto.rbig.jpg` (страница Domus выше)
- `https://cdn.mos.cms.futurecdn.net/dm47hMbuzM63STTQN8K44e-1540-80.jpeg` (og:image, Wallpaper о Syd Mead)

---

### 13. Teenage Engineering OP-1 и Braun / Dieter Rams: игрушечная серьёзность органов управления

**Что впечатляет**
- **OP-1:** четыре ручки работают как макроконтроллеры для каждого синтезатора. OLED-экран 320×160 рисует необычную графику: фильтр «punch» показан боксёром ([Wikipedia](https://en.wikipedia.org/wiki/Teenage_Engineering_OP-1)). Центральная метафора — 4-дорожечная лента: её «прокручивают» ручкой, режут, поднимают, вставляют, есть рукоятка-кривошип ([teenage engineering](https://teenage.engineering/products/op-1/original/features)). «limitations are OP-1's biggest feature» (Jesper Kouthoofd, [Wikipedia](https://en.wikipedia.org/wiki/Teenage_Engineering_OP-1)).
- **Kouthoofd о цвете и касании:** «If it's orange or red, it means recording». Треугольник всегда жёлтый, квадрат синий, круг красный. Мышечная память: «Maybe you turned a knob or did something with your hands that you never forgot». «A product can be entertaining and be a tool» ([SFMOMA](https://www.sfmoma.org/read/stay-curious-stay-naive-an-interview-with-teenage-engineering-jesper-kouthoofd/)).
- **Braun:** у калькулятора ET 22 (1972) цветные выпуклые клавиши, позже это повторил калькулятор iPhone. Бритва Micron Plus покрыта ~500 резиновыми выступами по алюминию, «hard and soft technology». Анодированный алюминий и серый пластик TP 1 ([Dezeen](https://www.dezeen.com/2021/08/17/braun-home-electronics-simple-useful-built-to-last/)). Принципы Рамса, «less, but better», в том числе «good design is honest» и «makes a product understandable» ([Wikipedia](https://en.wikipedia.org/wiki/Dieter_Rams)).

**Почему работает.** Цвет закреплён за смыслом жёстко и навсегда. Ограниченное число органов — сила. Предмет может быть одновременно инструментом и игрушкой.

**Для Каскада.** Наручный прибор и инструменты в духе OP-1 и Braun: 3–4 ручки или кнопки, у каждой цвет-смысл на всю игру (например оранжевый = запись или действие, синий = информация, красный = опасно). Выпуклые клавиши, анодированный металл, мягкие резиновые зоны хвата. Юмор в пиктограммах экрана. Это и есть «индустриально, но не серо».

**Источники:** https://en.wikipedia.org/wiki/Teenage_Engineering_OP-1 · https://teenage.engineering/products/op-1/original/features · https://www.sfmoma.org/read/stay-curious-stay-naive-an-interview-with-teenage-engineering-jesper-kouthoofd/ · https://www.dezeen.com/2021/08/17/braun-home-electronics-simple-useful-built-to-last/ · https://en.wikipedia.org/wiki/Dieter_Rams

**Картинки (не скачаны):** файл Commons «The OP-1 by Teenage Engineering.jpg» (категория: https://download.osmand.net/wiki/Category:Teenage_Engineering_OP-1). Хост commons.wikimedia.org заблокирован.

---

### 14. Unpacking: фоли как система (вес, поверхность, вариации)

**Что впечатляет**
- **Объём фоли.** План был ~500 предметов × 15 поверхностей × 10 вариаций ≈ 75 тыс. файлов. Сократили до ~14 тыс. WAV. Общие звуки разбиты на классы веса light / medium / heavy / extra heavy и семейства материалов (стекло, металл, керамика, твёрдый и полый пластик). Поверх общей базы кладётся уникальный «подсластитель»: керамика копилки плюс отдельно записанный звон монет ([Audiokinetic, Angela и Jeff van Dyck](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley)).
- **Как писали:** в «мёртвой» комнате без реверберации, потому что реверберацию добавляет движок. Каждое действие разбито на place и pickup, тряска зависит от силы движения мыши ([там же](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley)).
- **Общий звук на непохожих предметах «broke immersion»** ([там же](https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley)).

**Почему работает.** Звук отвечает на то, что именно, куда и как сильно положили.

**Для Каскада.** Матрица модулей: класс массы (4 уровня) × поверхность (сталь палубы, резиновый мат, полимер стеллажа, стыковочный разъём) × действие (взять, поставить, вставить в разъём, вынуть). Записывать сухо, пространство давать через Web Audio.

**Источник:** https://www.audiokinetic.com/en/blog/unpacking-the-fun-behind-the-foley

**Картинки:** не найдены.

---

### 15. «Сок»: Vlambeer, «Juice It or Lose It», обзор Pichlmair и Johansen

**Что впечатляет**
- **Доклад Яна Виллема Ниймана (Vlambeer)** — 30 мелких правок скучного шутера. Среди них: тряска экрана против направления стрельбы, «33% chance of enemies exploding harmlessly on death» ([Game Developer](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)). Полный список эффектов по воссозданию доклада: постоянство следов (permanence), сглаживание камеры, тряска экрана, отдача, пауза при попадании (hit pause), вспышка, отбрасывание ([itch.io, dkliao](https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects)).
- **Обзор «Designing Game Feel. A Survey»** (Pichlmair, Johansen, 200+ источников). Определение: «Juice amplifies interactivity by providing excessive amounts of feedback in relation to user input» (по Juul). Исследование Kao: средний и высокий уровень сока лучше и экстремального, и нулевого. Цифры: Нийман вспыхивает спрайт белым на 1–2 кадра. Mario держит нажатие прыжка 1–2 кадра, Braid 0,23 с. Disc Room откладывает смертельный хитбокс до 50 мс ([arXiv](https://ar5iv.arxiv.org/html/2011.09201)).
- **Определение Стива Свинка:** game feel — «realtime control of virtual objects in a simulated space, with interactions emphasised by polish» ([Wikipedia](https://en.wikipedia.org/wiki/Game_feel)). Доклад «Juice It or Lose It» (Jonasson, Purho) есть в GDC Vault ([gdcvault](https://gdcvault.com/play/1016789/Juice-It-or-Lose)), содержание я не прочитал: [не проверено].
- **Порог мгновенности:** 0,1 с — ощущение прямой манипуляции, 1 с — сохраняется поток, 10 с — предел внимания ([Nielsen Norman Group](https://www.nngroup.com/articles/response-times-3-important-limits/)).
- **Хитлаг в Smash** растёт с уроном. В Melee 8 кадров при 15 % урона ≈ 133 мс, потолок 20–30 кадров ([SmashWiki](https://ssbwiki.com/Hitlag), перевод в мс мой).

**Почему работает.** Отклик чуть сильнее действия подтверждает, что действие что-то значит. Но перебор хуже середины.

**Для Каскада.** «Сок» в первом лице дозированный: короткий толчок камеры при защёлкивании тяжёлого модуля, микро-пауза при ударе, вспышка индикатора. Без тряски экрана на каждое действие, мир спокойный и красивый.

**Источники:** выше по тексту.

**Картинки:** не найдены.

---

### 16. Mirror's Edge: тело в первом лице и чистый мир против укачивания

**Что впечатляет**
- **Укачивание лечили упрощением мира.** Первая версия выглядела «like every other Unreal game» и при быстром движении вызывала укачивание. «We discovered that it was lessened if you made the world cleaner and less detailed» (Owen O'Brien, [GamesRadar](https://www.gamesradar.com/games/action/mirrors-edge-originally-looked-like-every-other-unreal-game-in-2008-but-it-literally-made-people-sick-moving-very-fast-through-the-world-you-got-simulation-sickness)).
- **Камера и приземления делались вручную.** Камеру сначала привязывали к голове с мокапом, потом анимировали первое лицо вручную. Приземления многослойные и зависят от контекста: отдельно тяжёлые приземления и перекаты. Каждое движение итерировали 5–6 раз, работала команда из дизайнера, аниматора и программиста ([DICE, SlideShare](https://www.slideshare.net/slideshow/creating-first-person-movement-for-mirrors-edge-3151885/3151885)).

**Почему работает.** Чистые поверхности и ясная цветовая логика уменьшают визуальный шум при движении. Тело, нарисованное вручную, честнее мокапа на голове.

**Для Каскада.** Огромный многоуровневый город читается крупными чистыми плоскостями и цветовыми акцентами Стандарта, мелкую детализацию даём только вблизи рук. Приземление после прыжка между уровнями — отдельный тяжёлый слой: короткое приседание камеры и звук подошв.

**Источники:** выше.

**Картинки:** не найдены.

---

## Часть 2. Тон мира (правила для Каскада)

Это мои выводы из источников выше. Где правило опирается на источник, он указан в скобках.

### Материалы и поверхности
- **Палитра материалов:** анодированный алюминий разных оттенков (не только серый), выпуклые кнопки, пластик с мягкими резиновыми зонами хвата (Braun), крашеная сталь палубы с маркировкой Стандарта, прозрачный полимер кожухов, чтобы видеть механику внутри модуля. Медь и латунь допустимы на разъёмах.
- **Маркировка везде и единообразно:** иконки Стандарта, номера, стрелки потока, предупреждения на кружках, ящиках, модулях, люках (Кобб, Typeset in the Future).
- **Износ честный, но ухоженный:** потёртости на ручках и вокруг разъёмов, там, где касаются руки. Сплошной грязи и ржавчины нет: мир свободный, а не умирающий.
- **Механика наружу:** крепления, зажимы, разъёмы видимы и понятны по форме (Domus о Nostromo). Взглядом можно понять, куда вставляется модуль.

### Свет
- **«Тёмная кабина» как закон мира:** исправное тёмное и тихое, внимание требует янтаря, опасность — красного (тёмная кабина, LEI). Индикаторы — главный источник цвета в интерьере.
- **Ангар:** 4–5 главных теневых источников и лёгкая взвесь в воздухе, на которой читаются лучи (Shipbreaker, Unity). Остальной свет запечён.
- **Город:** крупный тёплый свет неба и зданий, чистые плоскости, цветовые акценты Стандарта для навигации (Mirror's Edge, Syd Mead).
- **Экраны** светятся с текстурой носителя: сканлайны, лёгкий шум, изгиб стекла. Чистого пикселя нет (Alien: Isolation).

### Звуковая палитра (как звучит что)
Слои предлагаю по схеме Alyx: «транзиент + тело + низ + хвост» ([A Sound Effect](https://asoundeffect.com/half-life-alyx-vr-sound/)).
- **Защёлка или замок:** сухой щелчок с металлическим «тиком», затем короткий хвост пружины. Звуки сцепления и вставки должны награждать («locking or fitting together sounds rewarding», [Audiokinetic, Marchuk](https://www.audiokinetic.com/en/approaching-ui-audio-ui-design-perspective-2)).
- **Болт или винт:** храповик с частыми мелкими щелчками, на затяжке тон повышается и в конце глухой стоп.
- **Модуль Стандарта входит в разъём:** скольжение направляющих, затем двойной «клац» (механическая фиксация, потом электрический контакт). Короткий восходящий тон самодиагностики, затем тишина: исправный модуль замолкает (тёмная кабина). Неисправный даёт негармоничный нисходящий тон и янтарь (Marchuk: восходящий = успех, нисходящий = отказ, негармоничный = негатив).
- **Автомат питания (breaker):** тугой тумблер под крышкой: щелчок крышки, затем тяжёлый «клак» с низом, затем нарастающий гул питания за 0,5–1 с [моё предложение].
- **Хват:** 2–3 постоянных звука на весь мир, узнаваемые (Alyx).
- **Удары и падения:** класс массы × поверхность × скорость (Unpacking, Shipbreaker).
- **Касание модуля ладонью:** слышно нутро модуля, окружение приглушается (Shipbreaker).
- **Слои эмбиента ангара:** (1) далёкий гул вентиляции и города, отфильтрованный по верхам и низам (van Dyck про фильтрацию дистанции), (2) периодические события: краны, пневматика, далёкая речь, (3) локальные эмиттеры модулей и станков, (4) тело игрока: шаги, ткань, звон инструментов на поясе (Alien: Isolation).

### Вес и отклик в руках
- **Мгновенность:** визуальный или звуковой отклик на нажатие не позже 100 мс, лучше в том же кадре (NN/g: 0,1 с = прямая манипуляция).
- **Вспышка индикатора при подтверждении:** 1–2 кадра (≈16–33 мс), как белая вспышка у Ниймана (обзор Pichlmair).
- **Микро-пауза на тяжёлом ударе:** ориентир — хитлаг файтингов, 8–15 кадров ≈ 130–250 мс (SmashWiki, пересчёт мой). Для первого лица предлагаю меньше, 50–100 мс [моё предложение, не проверено в источниках].
- **Захват на расстоянии в три стадии:** подсветка → фиксация → рывок, у каждой свой звук. Траектория дотягивается до руки, но не прилипает (Alyx).
- **Инерция по массе:** лёгкое прилипает сразу, тяжёлое догоняет руку с пружиной и опускает камеру (Boneworks как принцип; конкретные числа [не проверено]).
- **Опасное — двумя движениями:** крышка, потом тумблер (Safran).
- **Ожидание прибора — реальное время** с понятным отсчётом огнями (станция сохранения в Alien: Isolation).

### Чего избегать
- **HUD-оверлеев, меню на паузе, всплывающих подсказок.** Недиегетика допустима только как «второй план» (Firewatch).
- **Серой гаммы и мрачного износа.** От Isolation и Кобба берём метод и систему знаков, а не атмосферу.
- **Однообразия звуков хвата и, наоборот, хаоса звуков частых действий** (Alyx: частое постоянно, физика разнообразна).
- **Перебора «сока»:** тряски экрана на каждое действие (Kao: экстремум хуже середины).
- **Мелкой высокочастотной детализации по всему кадру при быстром движении:** она провоцирует укачивание (Mirror's Edge).
- **Отдельных кнопок-режимов там, где хватит жеста** (тест кнопки притяжения в Alyx).

---

## Часть 3. Что реально в браузере (three.js)

- **WebGPURenderer и RenderPipeline.** Постобработка в three.js на WebGPU строится через `RenderPipeline`, `pass(scene, camera)` и узлы TSL. Эффекты автоматически сливаются в меньшее число проходов, есть MRT (velocity, normal, emissive), тонмаппинг в конце цепочки, LUT-грейдинг через `Lut3DNode`, сглаживание TRAA и FXAA ([three.js manual](https://threejs.org/manual/en/webgpu-postprocessing.html)). Совет по памяти: вложения MRT, где не нужна точность, держать в RGBA8, это вдвое меньше памяти и пропускной способности (там же).
- **AO:** официальный пример переключает GTAO и SSAO ([threejs.org/examples/webgpu_postprocessing_ao](https://threejs.org/examples/webgpu_postprocessing_ao)).
- **Объёмный свет:** официальный пример — постпроцесс, совместимый со штатными источниками и тенями ([threejs.org/examples/webgpu_volume_lighting](https://threejs.org/examples/webgpu_volume_lighting)). Продвинутый вариант — froxel-сетка 128×128×64 по схеме Frostbite: предрасчёт «sub-1ms» даже на старом железе, при шейдинге один 3D-lookup на пиксель, работает с прозрачными объектами. Известна зависание GPU на Intel Iris Xe ([three.js forum](https://discourse.threejs.org/t/volumetric-lighting-in-webgpu/87959)). Для ангара достаточно штатного примера плюс TAA.
- **Запечённый свет — основа красоты.** Пример продакшена: карты на UV2 без перекрытий; размеры 4096 для больших поверхностей, 2048 для мебели, 1024 для мелочи; EXR → WebP, Meshopt, gzip. Ассеты сократились с 1,14 ГБ до 41 МБ, рантайм не считает ни тени, ни GI. Ограничения: каждое состояние света печётся отдельно, а светящиеся элементы нужно выделять в свою геометрию ([Maverick Frame](https://maverickframe.com/blog/baked-lighting-three-js/)). Для Каскада: печём ангар и каюты, а модули и руки делаем PBR с env map.
- **Отражения в интерьере:** box-projected cubemaps (кубкарта проецируется на AABB комнаты), префильтрованные кубкарты по шероховатости, две запечённые AO-карты для двух состояний объекта, между которыми идёт интерполяция ([PlayCanvas, Seemore](https://blog.playcanvas.com/the-making-of-seemore-webgl)). В Каскаде так можно делать открытый и закрытый люк модуля.
- **Пространственный звук:** `PannerNode` с `panningModel: 'HRTF'`, модели затухания linear / inverse / exponential, конусы направленности, `AudioListener` с позицией и ориентацией. Для 3D MDN советует three.js или A-Frame ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Web_audio_spatialization_basics)). Схему Alyx можно повторить: транзиент и тело звука через HRTF-панер, низ и хвост через обычный стерео-гейн мимо панера. Реверберация через `ConvolverNode` и фильтрация дистанции через `BiquadFilterNode` — стандартные узлы Web Audio, но их страницы я не читал: [не проверено].
- **Обучение и витрина:** Bruno Simon сделал портфолио-игру 2025 года на three.js и WebGPU ([Codrops, упоминание в выдаче](https://tympanus.net/codrops/2025/10/06/self-doubt-and-the-quest-for-fun-how-i-ended-up-turning-my-portfolio-into-a-game/)). Прочитанная мной статья оказалась про портфолио Martin Laxenaire, а не Simon, поэтому детали проекта Simon [не проверено].

**Итог по реализму:** уровень «запечённый интерьер + PBR на предметах в руках + GTAO + объёмные лучи постпроцессом + LUT + лёгкий шум экранов» в браузере достижим. Динамическое GI и много теневых источников недостижимы, поэтому держим 1–2 динамические тени рядом с игроком.

---

## Список картинок

Файлы в `/mnt/project-files/cascade/tactile-slice/refs/` **не сохранены**: прокси отклонил все хосты картинок. Найденные прямые URL:

| Пример | Прямой URL картинки | Страница-источник |
|---|---|---|
| Half-Life: Alyx (скриншот) | https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/546560/ss_ddc667aa2687543c0baa1a63c6bdb5fa59e0617e.1920x1080.jpg | https://store.steampowered.com/app/546560/HalfLife_Alyx/ |
| Half-Life: Alyx (дизайн, og) | https://roadtovr.com/wp-content/uploads/2026/04/ixrd-alyx-thumb.jpg | https://www.roadtovr.com/these-details-make-half-life-alyx-unlike-any-other-vr-game-inside-xr-design/ |
| Alien: Isolation (CRT-экран) | https://www.engadget.com/engadget/2014-10-07-alien-isolation-launch-interview/AI_LAUNCH_SCREEN010_1411636920.jpg | https://www.engadget.com/2014-10-07-alien-isolation-launch-interview.html |
| Alien: Isolation (аудио, og) | https://cdn.mos.cms.futurecdn.net/a21764c4edc9de9d51405e1c970750c4.jpg | https://pcgamer.com/the-audio-of-alien-isolation |
| Outer Wilds (скриншот) | https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/753640/ss_09f0fa8d9b8d7da1408cf4e03303d896cbd9be18.1920x1080.jpg | https://store.steampowered.com/app/753640/ |
| Hardspace: Shipbreaker | https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1161580/extras/c2fa22f65b70c3d2bfdf3341c9390040.avif | https://store.steampowered.com/app/1161580/ |
| Nostromo / Alien (Domus) | https://www.domusweb.it/content/dam/domusweb/it/news/2025/09/19/architetture-ostili-lo-spazio-costruito-nelluniverso-di-alien-dalla-nostromo-a-oggi/domus-alien-apertura.jpg.foto.rbig.jpg | https://www.domusweb.it/en/news/2025/09/19/alien-design-nostromo.html |
| Syd Mead (og) | https://cdn.mos.cms.futurecdn.net/dm47hMbuzM63STTQN8K44e-1540-80.jpeg | https://www.wallpaper.com/technology/in-memoriam-syd-mead-1933-2019 |
| PlayCanvas Seemore (браузерный PBR) | https://blog.playcanvas.com/img/seemore.jpg · https://blog.playcanvas.com/img/bpcem34.jpg | https://blog.playcanvas.com/the-making-of-seemore-webgl |
| OP-1 | файл Commons «The OP-1 by Teenage Engineering.jpg» | https://download.osmand.net/wiki/Category:Teenage_Engineering_OP-1 |

Заблокированные хосты: shared.fastly.steamstatic.com, cdn.akamai.steamstatic.com, store.steampowered.com (API), commons.wikimedia.org, roadtovr.com, cdn.mos.cms.futurecdn.net, www.engadget.com. Остальные из таблицы я не пробовал, чтобы не перебирать хосты.
