# Hangar and orbital route storyboard (Визуализации в движке)

Status: discussion proposal, 2026-12-14. Author: Codex. This is an
in-engine staging brief for review. See [design](hangar-and-orbital-hub.md),
[architecture audit](../research/2026-12-14-hangar-architecture-audit.md),
and the proposals [0024](../decisions/0024-hangar-actions-and-assembly.md)
and [0025](../decisions/0025-city-scale-location-frames.md).

## Раскадровка для следующей итерации

Арт-проход, постановка и съёмка — Codex, 15 декабря 2026. Штатный ремонт
и необязательный осмотр следуют решению Лёши по Б‑12. Кадры сняты
в отдельной сцене Three.js размером 1440 × 810. Положение объектов, состояния,
полёт и результат встречи выставлены для съёмки. Интеграция с ядром и
прохождение игроком проверяются отдельно. Кадры текущего игрового маршрута
[сохранены в исходной ревизии](https://github.com/another-worlds/cascade/blob/108471373faff4b9edb394dc775ef3ddfe2593e5/docs/design/hangar-engine-storyboard.md).

### Б‑12 · услышать цель и увидеть действие

![С порога Б‑12 видны статус привода, личный шкафчик, верстак и колея к аппарели](./hangar-storyboard-media/revision/01-arrival.webp)

Отказ привода даёт причину подойти к верстаку. Шкафчик узнаётся по дверцам
и подписи. Рабочий свет показывает верстак, напольная колея — грузовой маршрут.

| Отказ | Замена | Готовность |
| --- | --- | --- |
| ![Повреждённая кассета в гнезде, исправная слева](./hangar-storyboard-media/revision/02-fault.webp) | ![Свободное гнездо и исправная кассета](./hangar-storyboard-media/revision/03-swap.webp) | ![Исправная кассета установлена, привод готов](./hangar-storyboard-media/revision/04-ready.webp) |

Один ракурс и одно обозначение К‑7 связывают три состояния. Свет рабочей
лампы, форма ложемента и надписи на столе показывают последовательность
слева направо. Прибор справа подтверждает результат галочкой и надписью.

![Открытая К‑7 с радиатором, схемой под крышкой и разломом вставки](./hangar-storyboard-media/revision/05-inspect.webp)

| Исправная кассета в том же ракурсе | Повреждённая при нейтральном свете |
| --- | --- |
| ![Цельная вставка в открытой исправной К‑7](./hangar-storyboard-media/revision/22-inspect-intact.webp) | ![Разлом и смещение вставки в серой геометрии](./hangar-storyboard-media/revision/21-inspect-gray.webp) |

Осмотр остаётся добровольным. Раскладка на крышке повторяет положение
радиатора и вставки. У повреждённой вставки разошлись края и обнажилось
посадочное место. Следующий тест с новым игроком проверит, может ли он
показать сломанную часть до дополнительной подсказки.

![Справка по Escape повторяет задачу у верстака](./hangar-storyboard-media/revision/20-escape.png)

По Escape открывается текущая цель. В макете закрытие возвращает
к тому же кадру и восстанавливает фокус. Продолжение игрового времени
относится к проверке рабочего маршрута «Первый день».

### Тяжёлый груз · от площадки до крепления и обратно

| На тележке | Подъём | Крепление | Выгрузка |
| --- | --- | --- | --- |
| ![Груз на низкой тележке](./hangar-storyboard-media/revision/06-cargo-stage.webp) | ![Груз поднят тележкой у аппарели](./hangar-storyboard-media/revision/07-cargo-lift.webp) | ![Груз на креплении корабля](./hangar-storyboard-media/revision/08-cargo-secure.webp) | ![Груз опущен на площадку Б‑12](./hangar-storyboard-media/revision/18-cargo-unload.webp) |

Один ракурс сохраняет направление движения, один кофр с табличкой
«480 кг» связывает все состояния. Видны рычаги тележки и фиксаторы.
Снимки задают позиции для проверки плавности и обратимости в будущем
интерактивном прототипе.

### ST‑400 · причал, район и причина сходить с корабля

![Из кабины видны районы кольца, подход к причалу и кривизна планеты](./hangar-storyboard-media/revision/09-orbit.webp)

На кольце читаются жилые объёмы, линия сообщения и выдвинутый причал.
Метка D4 в кабине продолжается на самом причале. В коридоре луч света и
цветная линия ведут к открытой двери, за которой виден верстак; справа
перрон и вагон обозначают транзит и дают ощущение масштаба.

| С причала | У стенда | Вернувшись в Б‑12 |
| --- | --- | --- |
| ![Коридор к сервису D4 и к транзиту](./hangar-storyboard-media/revision/10-concourse.webp) | ![Стенд D4 с закреплённой кассетой и показанием под нагрузкой](./hangar-storyboard-media/revision/16-d4-load.webp) | ![У верстака виден сохранённый замер D4](./hangar-storyboard-media/revision/17-return.webp) |

Замер под нагрузкой нужен игроку, который решил проверить работу
кассеты глубже. Результат виден на том же верстаке, с которого началась
история. Штатная готовность привода уже показана перед вылетом.

### Поверхность · посадка и смысл встречи

| Заход | После посадки |
| --- | --- |
| ![Кабина при заходе на площадку R7 на фоне воды и рельефа](./hangar-storyboard-media/revision/11-descent.webp) | ![Маяк R7, рельеф и корабль с уровня глаз](./hangar-storyboard-media/revision/12-ground.webp) |

Мачта R7, берег и двойная гряда остаются ориентирами при заходе и с земли.
Ограждение и стойки показывают, как площадка опирается на склон. География этого участка пока связана между двумя нижними
ракурсами. Привязка участка к орбитальной карте требует следующего прохода.

| Дозор закрывает проход | Доступ к данным маяка открыт |
| --- | --- |
| ![Активный дозор и закрытый вход маяка](./hangar-storyboard-media/revision/19-threat.webp) | ![Отключённый дозор, доступ к устройству маяка открыт](./hangar-storyboard-media/revision/13-aftermath.webp) |

Два состояния объясняют, что меняется после встречи. Путь к данным маяка
открывается в самой сцене. Темп, читаемость действий и варианты выхода
из встречи остаются предметом проверки в движении.

### Фасад · контрольный ракурс

| Первый вид | Камера правее |
| --- | --- |
| ![Окна относительно шва фасада F‑04](./hangar-storyboard-media/revision/14-facade-a.webp) | ![Те же окна относительно шва при смещении камеры](./hangar-storyboard-media/revision/15-facade-b.webp) |

Окна в отдельной сцене закреплены на геометрии фасада. Автосъёмка сравнивает
пиксель внутри одного и того же окна после смены ракурса. Это образец
ожидаемого результата. Регрессию шейдера рабочего грейбокса следует проверять
на исходном здании и при сдвиге начала координат.

### Разбор референсов и изменения расстановки

Разбор и постановка — Codex, 15 декабря 2026.
[Предыдущая постановка для сравнения](https://github.com/another-worlds/cascade/blob/e4645c160c6f4089baa733fac161b6444ece7e4c/docs/design/hangar-engine-storyboard.md).

| Референс | Что делает сцену выразительной | Что изменилось в Cascade |
| --- | --- | --- |
| Dead Space, Motive | Рабочее место помогает рассказать, кто здесь работал. Местный источник света, узнаваемые инструменты и следы работы придают оборудованию характер. Функции устройства читаются на нём самом. | В предыдущей версии главным объектом стала большая надпись над одинаковыми блоками. Теперь свет и линия столешницы ведут к ложементу. Экран встроен сбоку, инструменты вынесены за рабочую зону, под крышкой видны радиатор, керамическая вставка и их схема. |
| Hardspace: Shipbreaker, Blackbird Interactive | На общем плане видно, как более крупное оборудование держит предмет и куда он переместится. Материалы, соединения и маркировка дают масштаб. | Порог, грузовая колея и аппарель выстроены на одной оси. Стойки обрамляют место погрузки. У тележки видны ходовая часть и рычаги; у кофра — рама и крепления. Для четырёх состояний сохранён один ракурс. |
| Star Citizen, Orison и New Babbage | Orison связывает производственные, жилые и транспортные зоны, а в New Babbage указатель выхода встречает сразу после выхода с поезда. Масштаб складывается из назначения зон и пути между ними. | На подлёте причал обозначен на ближней стороне кольца. После выхода из корабля светлая дверь D4 ведёт к видимому стенду, а перрон справа узнаётся по навигации, ограждению и виду вагона. |
| Subnautica, доклад Unknown Worlds, и направляющие среды Valve | Узнаваемые формы дают ориентир издалека. Поток или линия движения на поверхности помогает довести игрока до цели вблизи. | При заходе на R7 читаются двойная гряда, берег и сигнальная мачта. С площадки они остаются в том же порядке. У входа в маяк закрытый и открытый проход сняты с одной точки. |

Источники по верстаку и грузовой зоне — [разбор арт-производства Motive](https://www.ea.com/ea-studios/motive/news/art-developer-livestream), [описание сцены у верстака в Dead Space](https://blog.playstation.com/?p=370678), [Lynx Salvage Bay и оборудование, портфолио художника Мигеля Гальярдо](https://nikamigi.artstation.com/projects/Je61rZ), [доклад Blackbird о внутримировых интерфейсах](https://media.gdcvault.com/GDC%2B2021/GDC_Vidhi_backup%282%29.pdf).

Источники по маршрутам и масштабу — [районы Orison](https://robertsspaceindustries.com/en/comm-link/transmission/18231-Discover-More-Of-Orison), [гид по выходу из поезда в New Babbage](https://support.robertsspaceindustries.com/hc/en-us/articles/360048403193-Now-Leaving-New-Babbage), [доклад о дизайне Subnautica](https://www.gdcvault.com/play/1025745/The-Design-of-Subnauticann), [эксперимент Valve с направлением течения](https://cdn.akamai.steamstatic.com/apps/valve/2010/siggraph2010_vlachos_waterflow.pdf#page=7).

Критерий для следующей проверки — игрок сначала замечает ключевой объект,
подходит к месту работы и может показать нужную деталь или проход до
дополнительной подсказки. Красота кадра, направление первого взгляда и
успешное прохождение требуют разных наблюдений.

### Проверка постановки

- Видимый статус, узнавание вместо запоминания и диагностика ошибки на месте
  применены в маркировке К‑7 и в паре «отказ → готовность».
  [Эвристики Nielsen Norman Group](https://www.nngroup.com/articles/ten-usability-heuristics/)
- Съёмка проверяет 22 кадра с воспроизводимой геометрией, клавиатурную навигацию, Escape и
  стабильность контрольного окна в постановке. По PLAY‑4 выводы об
  интуитивности требуют наблюдения за первым прохождением.
  [Правила PLAY](../rules/playability.md)

Исходники постановки и команда повторной съёмки указаны в
[каталоге кадров](hangar-storyboard-media/revision/README.md).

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
