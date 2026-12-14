# Hangar and orbital route storyboard (Визуализации в движке)

Status: discussion proposal, 2026-12-14. Author: Codex. This is an
in-engine staging brief for review. See [design](hangar-and-orbital-hub.md),
[architecture audit](../research/2026-12-14-hangar-architecture-audit.md),
and the proposals [0024](../decisions/0024-hangar-actions-and-assembly.md)
and [0025](../decisions/0025-city-scale-location-frames.md).

## Кадры из грейбокса «Первый день»

Съёмка и подписи: Codex, 14 декабря 2026. Three.js и WASM-ядро, сборка
`1bc0131`, маршрут `apps/greybox/route.mjs`. Кадры 1440 × 810. В плейбеке
менялось направление взгляда. Свободная камера отмечена в подписях.
Ниже по документу описана следующая итерация для обсуждения.

### 1. Порог Б-12 и грузовой маршрут

![Ангар Б-12 с кораблём и остеклением](./hangar-storyboard-media/hangar-frame-01-bay.webp)

С порога видны корабль и проход вдоль остекления. Рабочая зона и путь груза
слабо выделяются. Для следующего кадра нужны видимые с порога шкафчик,
рабочий свет, грузовая колея и понятный подход к аппарели.

![Корабль с нижней площадки Б-12](./hangar-storyboard-media/hangar-frame-02-platform.webp)

После опускания платформы. На следующем проходе сравним верхнее и нижнее
положения с одной стороны, чтобы проверить, куда перемещаются крепления,
снаряжение и груз.

### 2. Верстак и вскрытие модуля

![Верстак Б-12 с роторами в серой геометрии](./hangar-storyboard-media/hangar-frame-03-bench.webp)

На верстаке Б-12 роторы прежде всего различаются длиной. Нужны читаемые
силуэты, маркировка на детали и посадочное место, по которому понятно,
что можно установить.

| Корпус закрыт | Корпус открыт |
| --- | --- |
| ![Закрытый силовой модуль в Б-14](./hangar-storyboard-media/hangar-frame-04-module-closed.webp) | ![Внутренние части силового модуля в Б-14](./hangar-storyboard-media/hangar-frame-05-module-open.webp) |

Боковой бокс Б-14, один ракурс со свободной камеры. Пара показывает
существующую визуализацию вскрытия силового модуля. Состояние корпуса
переключено для съёмки обработчиком игры. Для Б-12 предстоит
показать снятие одной детали в ложемент, совместимость и операцию, для
которой нужен сервисный стенд.

### 3. Отлёт, орбита и причал

![Вид на город во время набора высоты](./hangar-storyboard-media/hangar-frame-06-climb.webp)

Свободная камера рядом с кораблём во время набора высоты. Город задаёт
масштаб старта. Для игрового кадра эту связь нужно прочитать из кабины.

![Кольцо ST-400 и планета](./hangar-storyboard-media/hangar-frame-07-orbit.webp)

Свободная камера на орбитальном участке. Кольцо и планета дают масштаб.
Городские районы и связь между внешним кольцом и доступным причалом
остаются задачей следующего прототипа.

![Коридор станции и корабль у причала](./hangar-storyboard-media/hangar-frame-08-berth.webp)

Вид из хаба обратно к кораблю. На доступном маршруте уже есть причал и
грузовая точка. Следующий кадр должен из того же коридора показать вход
в сервис и путь дальше по станции.

![Грузовой подъёмник станции ST-400](./hangar-storyboard-media/hangar-frame-09-freight.webp)

Грузовой подъёмник после выполненной операции. По кадру можно найти
терминал. Путь груза и момент фиксации нужно показать в самой сцене.

### 4. Спуск и аванпост

| При заходе | С площадки |
| --- | --- |
| ![Аванпост со свободной камеры на участке спуска](./hangar-storyboard-media/hangar-frame-10-descent.webp) | ![Площадка аванпоста с уровня глаз](./hangar-storyboard-media/hangar-frame-11-outpost.webp) |

Слева свободная камера. Справа вид игрока после высадки. В текущей сцене
ориентиры ограничены площадкой и служебными объёмами. Для пары «орбита —
поверхность» нужен узнаваемый географический ориентир в обоих масштабах.

![Посадочная аппарель со стороны аванпоста](./hangar-storyboard-media/hangar-frame-12-ramp.webp)

Вид обратно на корабль. Аппарель читается по ступеням и направлению полосы.
Этот кадр пригодится как эталон читаемости при планировке Б-12.

### 5. Окна при смещении камеры

| Первый ракурс | Камера смещена |
| --- | --- |
| ![Фасад с первого ракурса](./hangar-storyboard-media/hangar-frame-13-facade-a.webp) | ![Тот же фасад после смещения камеры](./hangar-storyboard-media/hangar-frame-14-facade-b.webp) |

Один фасад со свободной камеры. Ориентир — граница геометрии здания.
У левой кромки ближней башни меняется раскладка светлых окон. Рисунок
исчисляется из `modelMatrix`, который меняется при сдвиге начала координат
в проходе отрисовки. После исправления эту же пару можно переснять для
сверки.

### 6. Возврат к верстаку

![Верстак Б-12 после рейса на ST-400](./hangar-storyboard-media/hangar-frame-15-return.webp)

После рейса на ST-400 и установки восстановленного узла. Это тот же
верстак, что на кадре 3. Для следующей итерации нужны узнаваемая маркировка
вернувшейся детали, её место хранения и видимый результат установки.

## Следующая съёмка Б-12

Решение Лёши от 15 декабря 2026 года. Постановка кадров и критерии — Codex.
Статус — план съёмки. Кадры №3–5 выше показывают исходную геометрию.

| Кадр | Что должно читаться |
| --- | --- |
| Штатная замена | С уровня глаз видны индикатор отказа, сменный узел и место посадки. После замены с того же ракурса читается готовность. Весь штатный ремонт укладывается в эту последовательность. |
| Осмотр по желанию | Игрок открывает снятый узел на том же верстаке. Один крупный план держит в кадре крышку, треснувшую и перекошенную деталь и её посадочное место. Маркировка на детали совпадает с маркировкой гнезда. |
| Возврат | После закрытия крышки видны тот же узел, его положение и результат замены. Если игрок начал с осмотра, он так же возвращается к штатной замене. |

Скрипт проверяет штатную замену без вскрытия и возврат после осмотра.
В первом прохождении отдельно проверяем, может ли игрок объяснить,
какая часть сломана, где она стоит и что делать дальше. Для проверки
визуального признака сначала снимаем в серой геометрии с штатного ракурса.

## Layout and key views

The existing hab-to-port route remains the entry. The first view from the
bay threshold lets the player identify the locker, lit bench, freight route
and ramp before walking up to a control. This is a top-down layout proposal;
the playable view remains in the character's eyes.

~~~text
Repair corridor → B-12 threshold
                    │
       [Locker + terminal]    [Lit bench + tool wall]
                    │                    │
       [Cargo waiting bay] → [Lift track / restraint] → [Ramp and cockpit]
                                                          │
                                      takeoff / dock / revisit the same bay

Orbital approach → dock collar → connector / concourse → service district
                                                        └→ view of transit and other districts
~~~

| Scene | Suggested in-engine view | What it proves or lets us critique |
| --- | --- | --- |
| Hab, lift and metro | Hab window frames the port beacon; lift landing repeats the port symbol; metro door frames the exit sign. Walk laterally past one facade bay. | The route reads in first person and the marked window stays on its facade as the view changes. |
| B-12 arrival | Wide view from the doorway at eye height. Dim general bay lighting, a working light at the bench and physical striping on the freight route. Keep the ramp in the same view. | Someone can indicate where to prepare, where to move a heavy object, and where to board. |
| B-12 in the lowered position | View across the platform lip from the player, followed by the same view on return. Show stops and path to the ramp. | Tools, cargo and fixtures visibly stay with their declared mounting location. |
| Launch and climb | Draw the city behind the ship from the seat. Atmospheric depth gives way gradually to the horizon arc and the first recognizable coastal or terrain feature. | The view communicates departure and change of scale during an actual flight. |
| Orbital approach | Show the planetary limb, station ring and rim districts at once. A spine of lights leads to the one detailed berth. Keep the same district marker through the approach. | The station feels inhabited at city scale. The arrival point stays part of the exterior. |
| Dock and station district | Ramp faces a physical collar and concourse. Use successive door frames to reveal the service bay, a transit line and activity behind glazing. One district is accessible. | The player can walk to a useful location, see where the rest of the station goes and find the way back. |
| Near the surface | Through the cockpit and then from the landing patch, look toward the same ridge or shoreline. Show foreground terrain, distant haze, sky and the grounded craft together. | Ground and orbit read as the same planet. A fixed surface point retains its identity through the detail transition. |
| Return | View from the ramp toward the familiar cargo track, bench light and personal locker. Reuse the same signage and service points. | The return path feels familiar. A stored object and an unfinished operation can be found at the expected place. |

## In-world presentation of mechanics

| Mechanic | What the player sees and does | Negative example for the engine review |
| --- | --- | --- |
| Personal storage and access | Locker door shows its owner and opening state. Terminal lists the item with its physical location and offers the actions available there. Remote stock shows a named location and the means to request it. | An item on another deck appears in the player's hands from a terminal interaction. |
| Cargo loading and unloading | Empty restraints show an outline and size marking. A heavy case has lifting points and sits in a visible queue position. The carrier closes on it, moves along the track and settles into the restraint. The hold panel changes from reserved to secured. Reverse the sequence on unload. | A blocked target still accepts the case, shows the new mass early, or loses the object during recovery. |
| Basic tools and visual disassembly | Put the module into a bench cradle. Use a visible latch, a seam and a component-shaped rest. Open the housing in place; expose one replaceable part at a time. Show the same part in the hand, on the rest and after refit. | Pieces fan out in a mouse-controlled inspection view, or appear in storage without a physical action. |
| Compatibility | Repeat a profile and code on compatible mounts. Use distinct family forms for controls, power, cooling or structure. A mismatch stays outside the socket and the bench gives one actionable reason, for example that the seat is occupied. | Completion depends on color alone or a visually similar part silently installs. |
| Fictional equipment assemblies | Show two personal game profiles on the same bench at eye height, one compact and one long. Show a ship assembly in a larger cradle with a handling aid. Reuse the same visual vocabulary for compatible parts and show the resulting game statistics on the test fixture. | An assembly has a new name in the UI while its outline, mounting and measured game behavior remain indistinguishable. |
| Advanced service (DEPTH) | Show a sealed plate or a marked test socket on the ordinary bench. The station has a different fixture with the matching socket, a loaded measurement and a stability reading. The bench explains the specific operation that fixture provides. | A generic upgrade label or rank gate is the only explanation for why the next operation is unavailable. |
| Cockpit and departure | The ship panel exposes the results of the bench and freight actions: readiness, secured mass and next berth. A port wait has a visible cause, such as the collar or transfer gear occupying its path. | The craft silently becomes ready, ignores the cargo change, or leaves while a carrier has a reservation. |
| Service in the orbital district | Put the service in view from the concourse. Its name and indicator match the requirement noticed in B-12. Finish with a status at the fixture and show the changed property when the same item returns to the ship. | The new room looks larger but gives the player no recognizable reason to go there. |
| Recovery and help | Read a rejection on the fixture and see where the object remained. Use reopened control help for bindings. On return, the bench and hold show the real item and operation states. | Guidance reports success after a refused action or clears the operation when help opens. |
| Windows and surface cues | Capture the same marked facade bay while walking sideways and vertically and while the render origin changes. Match a window corner to a seam in the geometry; repeat on an instanced panel. | The window pattern or light seed shifts relative to that seam as the viewing position changes. |

## First discussion pass

Start by comparing three views in grey geometry: the doorway to B-12, the
bench before and after one removal, and the berth-to-district corridor.
Add the orbit and surface pair to check their common landmarks. For each,
review what a player reads before touching the first control, what happens
after an error, and whether the same cue works when moving. The location
frames and physical item state supply the test data. Color and labels
reinforce the geometry. This proposal leaves the first district's service
theme and final visual style for Alex's review.
