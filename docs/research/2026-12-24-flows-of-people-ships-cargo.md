# ПВ-057. One scheme for flows of people, ships and cargo (Одна схема потоков для людей, кораблей и груза)

Status: draft, 2026-12-24, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-057 (never changed, never reused) |
| Created | 2026-12-24 |
| Checked | 2026-12-24 |
| Next check | before ship flows go into the city or the station, not later than 2027-03-24 |
| Kept by | the blueprint audit (branch `claude/2026-12-24-blueprint-audit`) |
| Domain | play (игра) |
| Also | look (облик), tech (техника) |
| Links | extends the roads and queues of the [main station](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/README.md) (branch `claude/2026-12-23-station-structure`), does not redo them; next to [ПВ-037](2026-12-20-sc-world-scale.md) (stations and cities of Star Citizen); compares with the port dispatcher of [ADR 0045](../decisions/0045-the-port-dispatcher-on-the-radio.md) and with [ADR 0060](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0060-the-supply-network.md), [0085](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0085-drivers-have-manners.md) and [0086](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0086-an-estimate-between-the-ports.md) of the gameplay branch |

---

Пометки: **[вывод]** — наше мнение или расчёт; **[догадка]** — число без источника; **[не
проверено]** — видели только в выдаче поиска, страницу не открыли; [вики], [игроки], [обзор],
[CIG], [студия] — кто говорит, если это не документ.

## Вопрос

Лёша просит заменить потоки машин потоками кораблей и ждёт, что схема будет «универсально для
людей, кораблей для потоков и схем от аванпостов и заводов до городов и станций». Правда ли одна
схема годится для людей, кораблей и груза на всех уровнях? Из чего она состоит, где ломается и
что из неё берёт игра?

## Вывод в одну строку

Схема одна: «сначала право на место, потом движение»; у людей, кораблей и груза она отличается
числами и тем, что происходит при отказе, а небо оживляют не дороги, а площадки. **[вывод]**

## Сводка

1. **Семь общих частей** есть во всех трёх потоках: ворота, коридор, ожидание, очередь, класс
   места, обслуживание, отказ.
2. **Закон один.** Внутри столько, сколько приходит в минуту × сколько минут остаются. Это
   [закон Литтла](https://en.wikipedia.org/wiki/Little%27s_law) [вики]: он верен для зала, рейда и склада.
3. **Лучшие порты и аэропорты прячут очередь до старта.** Самолёт [держат на земле](https://www.faa.gov/air%5Ftraffic/publications/atpubs/aip_html/part2_enr_section_1.9.html), судну дают
   место в очереди [по времени выхода](https://mxsocal.org/assets/pdf/pacmms-vessel-queuing-process-faqs.pdf), а не по времени прихода.
4. **Схема ломается в трёх местах.** Толпа сжимается, а корабли нет. Корабль нельзя просто
   остановить. Груз сам ничего не решает и останавливает то, что стоит до него. **[вывод]**
5. **Потоки вложены.** Корабль — это пачка людей и ящиков. Место у причала свободно, только
   когда выгружен груз. Поэтому очередь кораблей лечат кранами и лифтами, а не диспетчером.
   **[вывод]**
6. **Живое небо стоит площадок.** Чтобы над городом постоянно было 30 кораблей, нужно 80–100
   площадок. Город с 12 ангарами честно даёт пять. **[вывод]**
7. **В игре все части уже написаны, но порознь.** У игрока есть коридор и отказ, но нет очереди.
   У лодок есть запись, но нет полёта. У грузовиков есть доки и очередь.

## Одна схема

| Элемент | Люди | Корабли | Груз |
| --- | --- | --- | --- |
| **Ворота**: где решают, пускать ли | Дверь. Ширина от числа людей: [1050 мм на 220 человек](https://ww3.rics.org/uk/en/journals/built-environment-journal/fire-evacuation-exit-advice-building-control-surveyors.html) | [Точка входа в коридор](https://www.faa.gov/sites/faa.gov/files/Urban%20Air%20Mobility%20%28UAM%29%20Concept%20of%20Operations%202.0_0.pdf); у станции — только [с разрешением](https://ntrs.nasa.gov/api/citations/20205011555/downloads/AAS-21-439_Orion_GNC_Sequencing_for_Off_Nominal_RPOD_v2.pdf) | Карточка канбан: [число карточек ограничивает](https://www.allaboutlean.com/kanban-formula/) груз в пути |
| **Коридор**: путь с правилом разъезда | [1,2–1,8 человека в секунду](https://ar5iv.labs.arxiv.org/html/0802.1620) на метр ширины | Полоса [в одну сторону](https://www.ecfr.gov/current/title-33/section-83.10), поток [до 600 в час](https://ntrs.nasa.gov/api/citations/20220017597/downloads/TheoreticalMaxCapacity_SciTech2023.pdf) | Лента, лифт или рейс; темп задаёт самое узкое место **[вывод]** |
| **Ожидание**: где стоять безопасно | Зал. Тесно, когда на человека [меньше 1,4 м²](https://www.nyc.gov/assets/planning/download/pdf/plans/transportation/td_pedloschaptertwo.pdf) | [Точка остановки](https://arxiv.org/pdf/2505.17251), [круг ожидания со сроком](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html) | Буфер: [полон — станок до него встаёт](https://www.win.tue.nl/~iadan/4t400/h13.pdf) |
| **Очередь**: кто следующий | По приходу или по времени посадки **[вывод]** | [По приходу, беда вперёд](https://www.faa.gov/air_traffic/publications/atpubs/atc_html/chap2_section_1.html); лучше [по выходу](https://mxsocal.org/assets/pdf/pacmms-vessel-queuing-process-faqs.pdf) | По заказу того, кто потребляет: [канбан](https://www.allaboutlean.com/kanban-formula/) |
| **Класс места** | Роль и допуск: пассажир, экипаж, рабочий **[вывод]** | [По размаху, от A до F](https://www.bazl.admin.ch/dam/en/sd-web/PzvzqQpFptul/an14_v1_cons.pdf); у нас [от S до XL](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/README.md) | По размеру ящика и по опасности **[вывод]** |
| **Обслуживание**: сколько занимает место | Проверка, посадка, лифт **[вывод]** | Контейнеровоз — [обычно до суток](https://www.mpa.gov.sg/media-centre/details/strong-growth-momentum-for-maritime-singapore); такси — [минуты](https://ntrs.nasa.gov/api/citations/20205001421/downloads/AIAA_Vertiport_Analysis_final_20200507.pdf) | У нас [3,6 с на ящик](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/region/net.rs), 40 с на лодку [из шести ящиков](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/lanes.rs) |
| **Отказ** | Не войти сейчас; больного [направляют в другой порт](https://jus.uio.no/english/services/library/treaties/03/3-01/int_health_reg.html) | [Отойти и повторить](https://ntrs.nasa.gov/api/citations/20205011555/downloads/AAS-21-439_Orion_GNC_Sequencing_for_Off_Nominal_RPOD_v2.pdf), уйти на запасной | Не отправлять; рейс [пропускает порт](https://mykn.kuehne-nagel.com/news/article/port-congestion-and-vessel-backlogs-trigger-m-13-Jun-2024) |

**Где схема ломается.** **[вывод]**

- **Люди.** Свободный шаг [1,34 м/с](https://arxiv.org/pdf/physics/0506170), но толпа сжимается и идёт медленнее. Каждому слот не
  выдашь: люди устают, садятся, идут группами. При эвакуации все потоки разворачиваются наружу.
  Человек видит знак, а не диспетчера.
- **Корабли.** Они не сжимаются: просвет зависит от пары «кто впереди, кто сзади». Их нельзя
  остановить где угодно: самолёт жжёт топливо, а на орбите ждать — значит лететь по пути,
  который сам уводит от станции. Отказ без срока и запасного места опасен.
- **Груз.** Ждёт даром, но занимает место и держит причал. Сам не просит и не уходит. Его
  очередь — это просто запас.
- **Волны.** Простые формулы считают приходы случайными, а пересадочный порт принимает
  [волнами](https://en.wikipedia.org/wiki/Airline_hub) [вики]. Там считают по минутам, сколько пришло и сколько ушло.

**Лестница отказов, общая для всех.** Идём вниз, только если прошлая ступень не помогла.

| Ступень | Люди | Корабли | Груз |
| --- | --- | --- | --- |
| 0. Ждать дома | «Посадка с 14:20» **[вывод]** | [Задержка на земле](https://www.faa.gov/air%5Ftraffic/publications/atpubs/aip_html/part2_enr_section_1.9.html) | Нет карточки — [не делать](https://www.allaboutlean.com/kanban-formula/) |
| 1. Замедлиться в пути | Длинный обход, лента **[вывод]** | Heathrow замедляет [за 350 миль](https://www.adsgroup.org.uk/knowledge/industry-member-news/heathrow-holding-times-decline-thanks-to-new-tech/) | Идти к сроку, [когда причал готов](https://greenvoyage2050.imo.org/wp-content/uploads/2021/01/GIA-just-in-time-hires.pdf) |
| 2. Ждать в назначенном месте | Зал, накопитель **[вывод]** | Круг [с временем, когда ждать ответа](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html) | Буфер, рейд |
| 3. Другое место | Другая дверь **[вывод]** | [Запасная стоянка](https://www.bristolairport.co.uk/media/jmefrfzz/brs-osi-go-006-stand-allocation-and-operating-procedures-version-i.pdf), что закрывает соседей | Другой док или склад **[вывод]** |
| 4. Прервать и повторить | Вернуться в зал **[вывод]** | [Уход на второй круг](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_4.html); Dragon пришёл [через сутки](https://spacepolicyonline.com/news/spacexs-dragon-arrives-at-iss-on-second-try-russias-progress-due-tomorrow/) | Снять с погрузки **[вывод]** |
| 5. Уйти на запасной | [Другой пункт въезда](https://jus.uio.no/english/services/library/treaties/03/3-01/int_health_reg.html) | Суда [обходят забитый Чарлстон](https://mykn.kuehne-nagel.com/news/article/port-congestion-and-vessel-backlogs-trigger-m-13-Jun-2024) | Перевалка дальше **[вывод]** |
| 6. Закрыто | Карантин, эвакуация **[вывод]** | [Полная остановка вылетов](https://www.faa.gov/air_traffic/publications/atpubs/foa_html/chap18_section_10.html) | Запрет на груз **[вывод]** |

Поверх лестницы два правила. Беда идёт первой: самолёт в бедствии [имеет право первым](https://www.faa.gov/air_traffic/publications/atpubs/atc_html/chap2_section_1.html). А кто
занял место и не уходит, тот платит: [плата за простой](https://www.ecfr.gov/current/title-46/section-545.5) нужна как раз затем, чтобы груз
двигался.

## Разборы

### 1. Настоящие корабли и самолёты

- **Полосы.** На морской дороге судно идёт в общую сторону, [входит под малым углом, пересекает
  поперёк](https://www.ecfr.gov/current/title-33/section-83.10) и не встаёт на якорь у концов. Малые суда могут идти ближе к берегу и не должны
  мешать.
- **Просвет зависит от пары.** За самым тяжёлым самолётом лёгкому надо [8 миль или 4 минуты](https://en.wikipedia.org/wiki/Wake_turbulence_category),
  тяжёлому за тяжёлым — 4 мили [вики]. Причина честная: воздушный вихрь. Поэтому смешанная
  полоса работает хуже, чем две отдельные. **[вывод]**
- **Ожидание.** Вместе с приказом ждать диспетчер называет [время следующего слова](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html). У Heathrow
  четыре круга; среднее ожидание упало [с 8,5 до 7,5 минуты](https://www.adsgroup.org.uk/knowledge/industry-member-news/heathrow-holding-times-decline-thanks-to-new-tech/), а небольшой запас ждущих нужен,
  чтобы полоса не простаивала. В среднем это меньше двух самолётов в кругах сразу. **[вывод]**
- **«Торопись и жди».** Суда теряют на ожидание порта [5–10 % времени](https://greenvoyage2050.imo.org/wp-content/uploads/2021/01/GIA-just-in-time-hires.pdf). В пробе Роттердама с
  ранним сроком они сожгли на 23 % меньше топлива. У Лос-Анджелеса место в очереди давала [линия
  в 20 милях](https://mxsocal.org/assets/pdf/pacmms-vessel-queuing-process-faqs.pdf), и суда мчались к ней, чтобы встать; теперь его даёт время выхода из прошлого
  порта. Рекорд ожидания был [114 судов против обычных 17](https://www.kongsberg.com/news/stories/2023/10/JIT-Queuing-System/).
- **Кто решает.** Морская служба движения советует, но [судно ведёт капитан](https://www.imo.org/en/OurWork/Safety/Pages/VesselTrafficServices.aspx). Верный тон и для
  игрока. **[вывод]**
- **Стоянки.** Нет места — самолёт [ждёт на рулёжке](https://www.bristolairport.co.uk/media/jmefrfzz/brs-osi-go-006-stand-allocation-and-operating-procedures-version-i.pdf); запасная стоянка перекрывает соседние.
  Кто пришёл вовремя, [важнее опоздавшего](https://www.cairnsairport.com.au/assets/Uploads/1007-TO-Apron-Parking-Protocols-SOP-V5.pdf). Среди общих отметок рейса есть [«готов» и «можно
  запускать»](https://www.eurocontrol.int/sites/default/files/publication/files/airport-cdm-manual-2017.PDF).

### 2. Полёты над городом

- **Коридор.** По замыслу FAA это объём [с точками входа и выхода](https://www.faa.gov/sites/faa.gov/files/Urban%20Air%20Mobility%20%28UAM%29%20Concept%20of%20Operations%202.0_0.pdf), а лишний аппарат ждёт на
  земле.
- **Сколько влезает.** Полоса при 60 м/с и просвете 370 м даёт [600 в час](https://ntrs.nasa.gov/api/citations/20220017597/downloads/TheoreticalMaxCapacity_SciTech2023.pdf). Перекрёсток даёт
  424. Вся сеть в пробе дала 45 % от формулы. Встречные по одной полосе — почти ноль.
- **Узкое место — площадка.** Порт аэротакси пропускает столько, сколько позволяет [меньшее из
  двух: посадочные круги или стоянки](https://ntrs.nasa.gov/api/citations/20205001421/downloads/AIAA_Vertiport_Analysis_final_20200507.pdf). На круг нужно [от двух до девяти стоянок](https://link.springer.com/article/10.1007/s13272-023-00650-5). Большие
  машины помогают лучше дорог: с 4 до 8 мест задержка падает [с 29,7 до 3,6 минуты](https://arxiv.org/abs/2404.01316).
- **Разметка из полёта.** FAA просит [больше одного подхода, не ближе 135° друг к другу](https://www.faa.gov/airports/engineering/engineering_briefs/eb_105a_vertiports).
  Стрелка к центру — «сюда садятся», от центра — «отсюда взлетают». Где сдувает людей, место
  отмечают. EASA просит писать лишнее [только при нужде](https://www.easa.europa.eu/en/downloads/136259/en), чтобы знаков не стало слишком много.
- **Цена для города.** Над плотным городом держатся [на 1000 футов выше крыш](https://www.law.cornell.edu/cfr/text/14/91.119) и так, чтобы
  сесть при отказе мотора. Европейцы в целом за (83 %), но [боятся за безопасность и шум](https://www.easa.europa.eu/sites/default/files/dfu/uam-short-report.pdf).

### 3. Космические корабли

- **Зоны вложены.** У МКС эллипсоид [4×2 км и запретная сфера 200 м](https://www.planetary.org/space-images/international-space-station). У лунной станции [10 км,
  1 км и 200 м](https://arxiv.org/pdf/2505.17251), четыре точки решения и остановка на 500 м.
- **Главное правило.** Корабль летит так, что с мёртвыми моторами он [сутки не столкнётся со
  станцией](https://ntrs.nasa.gov/api/citations/20150018591/downloads/20150018591.pdf). Заранее ясно, кто сейчас главный: корабль, станция или Земля.
- **Отказ разложен по шагам.** Orion при сбое [отходит к точке остановки, пробует в тот же день,
  потом на следующий](https://ntrs.nasa.gov/api/citations/20205011555/downloads/AAS-21-439_Orion_GNC_Sequencing_for_Off_Nominal_RPOD_v2.pdf) или уходит домой. Cygnus прервал подход [из-за разного счёта времени](https://www.nasaspaceflight.com/2013/09/cygnus-cots-graduation-iss-berthing/) и
  ждал за кораблём с людьми. Dragon сам нашёл у себя неверное число и [пришёл через сутки](https://spacepolicyonline.com/news/spacexs-dragon-arrives-at-iss-on-second-try-russias-progress-due-tomorrow/).
- **Перепарковка и тип причала.** 21 декабря 2026 года Dragon [переставили на другой порт](https://www.nasa.gov/blogs/spacestation/2026/12/21/crew-redocks-dragon-spacecraft-to-different-station-port/),
  чтобы освободить место следующему. Корабль, который ставит рука, быстро уйти [не может](https://en.wikipedia.org/wiki/Docking_and_berthing_of_spacecraft)
  [вики], поэтому пассажирам нужна стыковка своим ходом. **[вывод]**
- **Станция готовится видимо.** Струи моторов портят панели, поэтому их [поворачивают до прихода
  корабля](https://ntrs.nasa.gov/api/citations/20100019171/downloads/20100019171.pdf). Готовый правдивый знак: панели пошли — ждут большого. **[вывод]**

### 4. Люди и груз на заводе: формулы простыми словами

| Формула | Словами | Пример | Источник |
| --- | --- | --- | --- |
| Литтл | Внутри = приход в минуту × минуты внутри | 10 в минуту × 6 минут = 60 человек | [статья](https://en.wikipedia.org/wiki/Little%27s_law) [вики] |
| Кингман | Чем ближе загрузка к 100 %, тем резче растёт ожидание; разнобой ухудшает | 80 % загрузки, работа 8 минут — ждать [около 22](https://www.allaboutlean.com/kingman-formula/) | [разбор](https://www.allaboutlean.com/kingman-formula/) |
| Канбан | Карточек столько, сколько съедят, пока везут новое, плюс запас | Съедают 2 в минуту, везут 10 минут — 20 карточек и запас | [разбор](https://www.allaboutlean.com/kanban-formula/) |
| Простой и затор | Машина стоит, если нечего брать или некуда класть | Буфер разделяет беды соседей | [лекция](https://www.win.tue.nl/~iadan/4t400/h13.pdf) |
| Проход | Людей в минуту = ширина × 60 × [1,2–1,8](https://ar5iv.labs.arxiv.org/html/0802.1620) | Проём 3 м, 200 человек — около минуты **[вывод]** | [обзор](https://ar5iv.labs.arxiv.org/html/0802.1620) |
| Места | Ждать не больше 30 % от времени обслуживания | Одно место: загрузка до 25 %, 24 места: до 90 % **[вывод]** | [таблица портов](https://repository.tudelft.nl/file/File_d44a8c70-71fc-4524-8f0d-8f53c40ce500) |

**Почему большой общий парк лучше.** При загрузке 80 % ожидание на 4 местах в 17 раз больше, чем
на 24 (расчёт для случайных приходов, **[вывод]**). Отсюда правило: малый корабль может занять
большое место, если оно пустует. Дробить порт на мелкие классы дорого.

### 5. Отказ и сбой

- **«Мало топлива» — ещё не беда.** Пилот предупреждает, но [приоритета это не даёт](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_5.html); нужен
  приоритет — объявляй аварию.
- **Опасного гостя не прогоняют в пустоту.** Правила ВОЗ разрешают направить судно [в ближайшее
  подходящее место](https://jus.uio.no/english/services/library/treaties/03/3-01/int_health_reg.html). Порт-убежище для аварийного судна — [каждый раз отдельное решение](https://www.imo.org/en/OurWork/Safety/Pages/PlacesOfRefuge.aspx): риск
  судну против риска берегу.
- **Затор уходит к соседям.** Когда в Чарлстоне ждали почти 6 суток, [линии стали его
  пропускать](https://mykn.kuehne-nagel.com/news/article/port-congestion-and-vessel-backlogs-trigger-m-13-Jun-2024). Так один сбой становится волной. **[вывод]**
- **Каждый отказ говорит четыре вещи:** почему, до какого времени, где ждать, что можно вместо.
  **[вывод]** из практик выше.

### 6. Игры

- **Star Citizen.** Диспетчер даёт место [по размеру и типу, может поставить в очередь](https://support.robertsspaceindustries.com/hc/en-us/articles/360020925254) [CIG].
  Над городом запретная зона: предупреждение, потом корабль изымают. С версии 3.24 ангары личные
  и [физически стоят стопкой в одном месте](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.24.0) [вики]. Глазами уже не увидеть, занято ли место.
  **[вывод]** Раньше диспетчер ошибочно отвечал, что [всё занято, хотя ангары пусты](https://api.star-citizen.wiki/comm-links/19456) [CIG].
- **Elite Dangerous** [игроки]. Отказ приходит [без понятной причины](https://steamcommunity.com/app/359320/discussions/0/2948125678367051896). Круг выглядит пустым, а
  хозяин [стоит в гараже под ним](https://steamcommunity.com/app/359320/discussions/0/3111395750231052284). При этом смотреть, как прилетают и улетают, [людям
  нравится](https://steamcommunity.com/app/359320/discussions/0/1750142242510260664).
- **Oolite** [вики]. Сесть без разрешения или с истёкшим — [штраф 5 % от счёта, но не больше
  5000](https://wiki.alioth.net/index.php/Docking_Clearance_Protocol_%28v1.72_or_later%29); в беде разрешения не надо.
- **X4** [игроки]. «Вы в очереди», но [какой длины — неизвестно](https://steamcommunity.com/app/392160/discussions/0/603025512082737589). Большие корабли [сгоняют с
  причала](https://steamcommunity.com/app/392160/discussions/0/3133919455861379815) ради следующих.
- **Freelancer.** Дорога из ворот — [«космическое шоссе»](https://en.wikipedia.org/wiki/Freelancer_%28video_game%29) [вики]; её [ломают и ждут в засаде](https://www.cheatbook.de/wfiles/freelanceradvanced.htm)
  [игроки].
- **Factorio** [студия]. Станция имеет [лимит поездов вместе с теми, кто в пути](https://factorio.com/blog/post/fff-361). Пробовали
  снимать поезд с маршрута при смене лимита и бросили: он вставал посреди главной дороги. Поезд
  с записью всегда доезжает. Выключенная станция теперь [просто имеет лимит ноль](https://factorio.com/blog/post/fff-395).
- **OpenTTD** [вики]. Зелёный дают, только если [свободен путь до следующего безопасного
  места](https://wiki.openttd.org/en/Manual/Signals). На перекрёстке не ждут, иначе [всё запирается](https://wiki.openttd.org/en/Manual/Deadlock); в Transport Fever 2 поезда так и
  [застревают](https://steamcommunity.com/app/1066780/discussions/0/4146194424449801562) [игроки].
- **EVE.** Рынок Jita когда-то закрыли [на 1024 пилотах](https://www.engadget.com/2008/09/22/eve-online-implements-temporary-population-control-measures/). Потом вместо отказа [замедлили время
  для всех](https://www.eveonline.com/news/view/introducing-time-dilation-tidi) и честно об этом пишут [студия].

### 7. Масштаб и цена

Кораблей в виду = движений в минуту × минут в виду. Наша станция по [прежнему чертежу](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/README.md)
принимает 817 кораблей в сутки. С вылетами это движение раз в 53 секунды. Если корабль виден
10–20 минут **[догадка]**, в кадре их 11–23, а в час пик до 37 уже при 10 минутах. Этого
хватает, рисовать лишних не нужно. **[вывод]**

| Город на 0,7 млн, если летать как… | Движений в сутки | Что в небе **[вывод]** |
| --- | --- | --- |
| Сан-Паулу: [290 движений вертолётов в сутки](https://www.icao.int/sites/default/files/sp-files/SAM/Documents/H-SAFETY-EFF/5_APRESENTA%C3%87%C3%83O%20%C3%80%20ICAO%20LIMA%20pdf.pdf) на [20 млн человек](https://ainonline.com/aviation-news/business-aviation/2008-10-27/sao-paulo-worlds-helicopter-capital) | около 10 | Пусто |
| [О'Хара](https://en.wikipedia.org/wiki/List_of_busiest_airports_by_aircraft_movements), 860 тыс. движений в год [вики] | около 175 | Один-два корабля |
| наши 12 ангаров по 30 минут **[догадка]** | до 1150 | Около пяти |
| прогноз [NASA на 2030 год](https://ntrs.nasa.gov/api/citations/20190001190/downloads/20190001190.pdf), 23 тыс. машин на [15 агломераций](https://en.wikipedia.org/wiki/Metropolitan_statistical_area) | около 4200 рейсов | Около 60 при 20 минутах полёта **[догадка]** |

«Воздушные реки» над городом пока живут только в прогнозах. **[вывод]**

**Как честно не считать всё.** В X4 полностью считается [только сектор игрока](https://www.pcgameshardware.de/X4-Foundations-Spiel-61270/Specials/Timelines-DLC-Update-Vulkan-Tech-Test-Release-1449923/3/) [обзор]. В Star
Citizen считали, что системе хватит [100 тысяч точек-жителей](https://robertsspaceindustries.com/comm-link/transmission/17821-Star-Citizen-Birthday-AMA-Recap), которые двигают цены и встречи
[CIG]; житель [становится видимым рядом с игроком](https://www.altchar.com/game-news/star-citizen-quanta-npcs-more-interesting-than-players-a7ZbD5Y39fmi) [обзор]. Похоже, это [ещё не вышло](https://starcitizen.tools/StarSim) [вики].
В Flight Simulator небо берёт [настоящие рейсы](https://flightaware.com/news/article/Announcing-FlightAware-and-Microsoft-Flight-Simulator-Partnership/1477) [студия].

Нам хватит одной ведомости. **[вывод]** Рейс — это строка: откуда, куда, когда вышел, что везёт,
какое место за ним. Положение считается из времени, поэтому все игроки видят один корабль в
одной точке, а сервер шлёт только редкие события. Вблизи строка становится настоящим кораблём,
вдали остаётся огнём. Уничтожили корабль — строка закрылась, груз не дошёл.

## Что уже есть в игре

- **Корабль игрока** ([код диспетчера](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/atc.rs)): просить место можно с 15 км, дают ближе 3 км. Есть
  коридор огней, 8 секунд на возврат, штрафы, запрет посадки на 5 минут с причиной и временем.
  Нет ответа «занято», очереди, других кораблей, аварийного приоритета и запасного места: код
  знает только первый причал.
- **14 челноков** там же летят по кругу на равных просветах. Они ничего не везут и никуда не
  садятся. Это украшение, а не поток.
- **Лодки между портами** ([код](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/lanes.rs), [ADR 0086](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0086-an-estimate-between-the-ports.md)): десять лодок, по шесть ящиков, честная
  ведомость. Лодка считает обещанное и не везёт больше, чем влезет. Полёта никто не видит,
  причалы не ограничены.
- **Грузовики** ([код](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/region/net.rs), [ADR 0060](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0060-the-supply-network.md)): узел принимает не больше, чем у него доков; один док
  оставлен игроку; вода и еда важнее при нехватке. Чужие [ждут перед воротами](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/region/net/guests.rs). Водители
  [уступают и сдают назад](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/docs/decisions/0085-drivers-have-manners.md). Эти правила можно перенести на корабли почти целиком. **[вывод]**
- **Станция на бумаге.** Лёша выбрал [«Якорь»](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/demo-stations.md), а из [прежнего чертежа](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/README.md) остаются дороги, пять
  классов мест и ожидание в три шага: дома, на рейде, у мола. Аварийный проход всегда свободен.
  Это уже почти вся схема.

## Паттерны

| Приём | Где | Почему работает | Цена |
| --- | --- | --- | --- |
| Запись до вылета с лимитом «там + в пути» | [Factorio](https://factorio.com/blog/post/fff-361), [задержка на земле](https://www.faa.gov/air%5Ftraffic/publications/atpubs/aip_html/part2_enr_section_1.9.html) | Очередь не доходит до узла | Нужен учёт обещанного; у лодок он есть |
| Ехать только до безопасного места | [OpenTTD](https://wiki.openttd.org/en/Manual/Signals), [точки остановки](https://arxiv.org/pdf/2505.17251) | Перекрёсток не запирается | Продумать, где стоять |
| Место в очереди по выходу | [Лос-Анджелес](https://mxsocal.org/assets/pdf/pacmms-vessel-queuing-process-faqs.pdf) | Незачем гнать, чтобы ждать | Верить времени выхода |
| Ждать со сроком и причиной | [FAA](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html) | Игрок решает: ждать или уйти | Честный прогноз занятости |
| Общий парк: малый встаёт и на большое место | расчёт в разделе 4 | В разы меньше ожидания | Большому нужен приоритет, [как в Кэрнсе](https://www.cairnsairport.com.au/assets/Uploads/1007-TO-Apron-Parking-Protocols-SOP-V5.pdf) |
| Плата за простой | [правило США](https://www.ecfr.gov/current/title-46/section-545.5) | Место освобождают сами | Нужен льготный срок |
| Одна ведомость, две точности | [X4](https://www.pcgameshardware.de/X4-Foundations-Spiel-61270/Specials/Timelines-DLC-Update-Vulkan-Tech-Test-Release-1449923/3/), [замысел CIG](https://robertsspaceindustries.com/comm-link/transmission/17821-Star-Citizen-Birthday-AMA-Recap) | Мир большой и дешёвый | Чистый переход вблизи |
| Знак из полёта: стрелки, поворот панелей | [FAA](https://www.faa.gov/airports/engineering/engineering_briefs/eb_105a_vertiports), [МКС](https://ntrs.nasa.gov/api/citations/20100019171/downloads/20100019171.pdf) | Планировка сама говорит правду | Подходы считать до рисунка |
| Дорога как место событий | [Freelancer](https://www.cheatbook.de/wfiles/freelanceradvanced.htm) | Засада, помощь, объезд | Нужна охрана и объезд |

## Антипаттерны

| Приём | Где | Почему плохо | Цена |
| --- | --- | --- | --- |
| Отказ без причины | [Elite](https://steamcommunity.com/app/359320/discussions/0/2948125678367051896) | Кажется поломкой | Игроки ищут обход |
| Невидимый хозяин места | [Elite](https://steamcommunity.com/app/359320/discussions/0/3111395750231052284) | Глаза говорят «пусто», диспетчер — «занято» | Метка врёт |
| Ложное «всё занято» | [Star Citizen 3.20](https://api.star-citizen.wiki/comm-links/19456) | Диспетчер и ангар знают разное | Нужна одна правда о месте |
| Ангары стопкой в одной точке | [Star Citizen 3.24](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.24.0) | Очереди нет, но нет и места | Спорит с [WORLD-4](../rules/world.md), один мир |
| Очередь без длины | [X4](https://steamcommunity.com/app/392160/discussions/0/603025512082737589) | Нельзя решить, ждать ли | Игрок улетает или злится |
| Застрявшие исчезают | [Cities: Skylines](https://steamcommunity.com/sharedfiles/filedetails/comments/407335588) [игроки] | Затор перестаёт что-то значить | Груз пропадает из мира |
| Снимать с пути посреди дороги | [Factorio, брошенная проба](https://factorio.com/blog/post/fff-361) | Стоит на общей полосе | Запирает всех |
| Потолок на входе в узел | [EVE, Jita](https://www.engadget.com/2008/09/22/eve-online-implements-temporary-population-control-measures/) | Отказ по вине сервера | Игрок не попал к друзьям |
| Наказание переносом | [Star Citizen 3.11](https://api.star-citizen.wiki/comm-links/17817) [CIG] | Игрок оказывается в порту без пути | Спорит с [WORLD-2](../rules/world.md) |
| Корабли-карусель для вида | наш [код](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/atc.rs) | Не везут и не садятся | Метка мира неправда |

## Числа для сцены

| Что | Число | Откуда |
| --- | --- | --- |
| Приход на станцию | 817 в сутки, 34 в час | [прежний чертёж](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/README.md), наша **[догадка]** |
| Для сравнения | Heathrow: [до 480 тыс. движений в год](https://www.heathrow.com/company/local-community/noise/data/operational-data); Сингапур: [361 судно в сутки](https://data.gov.sg/datasets/d_08a69bc2a6b804d0ac7a27230f0d5517/view) | источник |
| Час пик | 13,5 % суток, в три раза гуще среднего | [Preis](https://link.springer.com/article/10.1007/s13272-023-00650-5) |
| Дорога с планеты, 500 в сутки | в пик 68 в час; одна дорога при 60 с держит 60, значит нужны две: челноки и малые | **[вывод]** |
| Просвет между кораблями | 60 с между малыми, 2–4 минуты за тяжёлым | [Gatwick](https://infrastructure.planninginspectorate.gov.uk/wp-content/ipc/uploads/projects/TR020005/TR020005-001850-10.7%20Capacity%20and%20Operations%20Summary%20Paper.pdf), [пары](https://en.wikipedia.org/wiki/Wake_turbulence_category); для космоса **[догадка]** |
| Просвет в городской полосе | 300–370 м при 60 м/с; на 3 км видно до 10 | [NASA](https://ntrs.nasa.gov/api/citations/20220017597/downloads/TheoreticalMaxCapacity_SciTech2023.pdf) и **[вывод]** |
| Стоянка | малый в городе 30 минут, челнок 40–60 минут | **[догадка]** |
| Загрузка мест, чтобы не ждать | 1 место 25 %, 2 — 50 %, 4 — 65 %, 12 — 85 %, 24 — 90 % | **[вывод]**, правило [30 %](https://repository.tudelft.nl/file/File_d44a8c70-71fc-4524-8f0d-8f53c40ce500) |
| Отказ у одного среднего места | занято 40 % времени — откажут четырём из десяти | **[вывод]** |
| Небо города | 12 ангаров дают 5 кораблей; для 30 нужно 280 движений в час, 70 занятых мест и 80–100 площадок | **[вывод]** |
| Выход с челнока | 200 человек через 3 м за минуту | [поток](https://ar5iv.labs.arxiv.org/html/0802.1620) и **[вывод]** |

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Семь частей как общий словарь | Одна схема от аванпоста до станции | этот разбор | «Язык чертежа» | предложено |
| Право на место до движения | Нет заторов на перекрёстке | [Factorio](https://factorio.com/blog/post/fff-361), [OpenTTD](https://wiki.openttd.org/en/Manual/Signals) | Корабли, лодки, грузовики | предложено |
| Лестница отказов 0–6 | Отказ становится ходом, а не стеной | [FAA](https://www.faa.gov/air%5Ftraffic/publications/atpubs/aip_html/part2_enr_section_1.9.html), [Orion](https://ntrs.nasa.gov/api/citations/20205011555/downloads/AAS-21-439_Orion_GNC_Sequencing_for_Off_Nominal_RPOD_v2.pdf) | Диспетчер, двери, склады | предложено |
| Отказ с причиной, сроком, местом и заменой | «Метка всегда правда» | [FAA](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html) | Радио и табло | предложено |
| Десять лодок вместо 14 челноков | «Занято» станет правдой; самый дешёвый первый шаг | [лодки](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/lanes.rs), [диспетчер](https://github.com/another-worlds/cascade/blob/f3e017b2bb2d6ff16fa73806941ee3aa69ebf654/crates/cascade-core/src/mvp/atc.rs) | Причалы первого порта | предложено |
| Малый встаёт и на большое место | Меньше ждать | расчёт в разделе 4 | Станция [«Якорь»](https://github.com/another-worlds/cascade/blob/c8cfcdc018238c94e705acb91862936f0d7909e1/docs/design/main-station/demo-stations.md) | предложено |
| Небо от числа площадок | Живо и честно | раздел 7 | План города | предложено |
| Панели поворачиваются к приходу | Знак издалека | [МКС](https://ntrs.nasa.gov/api/citations/20100019171/downloads/20100019171.pdf) | Облик станции | предложено |

## Что не берём

- **Полосу машин, перенесённую в небо.** Встречные на одной полосе дают [почти ноль](https://ntrs.nasa.gov/api/citations/20220017597/downloads/TheoreticalMaxCapacity_SciTech2023.pdf), а стоять
  в пробке корабль не может.
- **Замедление времени.** [Честно в EVE](https://www.eveonline.com/news/view/introducing-time-dilation-tidi), но у нас мир не ставят на паузу ([WORLD-3](../rules/world.md)).
- **Личные ангары стопкой.** Удобно, но это не одно место. Если они понадобятся, нужен номер
  исключения.
- **Полный счёт каждого корабля вдали.** Дорого и не видно; хватит ведомости.
- **Сотни кораблей для красоты.** Без площадок это неправда. Густоту даёт ярмарка, эвакуация или
  авария. **[вывод]**
- **Формулы дорожной пробки для кораблей.** Они про тех, кто сжимается. **[вывод]**

## Открытые вопросы

1. Сколько минут игрок согласен ждать? Про Star Citizen и Elite есть рассказы об очереди до
   восьми кораблей и 10 минутах на посадку **[не проверено]**. Нужна проба на людях.
2. Имеет ли игрок право первым? В грузовой сети ему оставлен док. Для кораблей решено 24
   декабря: порт держит один срочный причал, игрок может на него сесть
   ([слова Лёши](../design/blueprint/README.md#ответы-лёши-на-вопросы-5-6-и-7)).
3. Городское небо: честные пять кораблей или больше площадок? Это выбор облика города.
4. Какой просвет нужен за факелом двигателя в вакууме? Наши 60–120 секунд — **[догадка]**.
5. Что видит враг в расписании? Честное табло прихода груза помогает и засаде. Кому показывать,
   решает допуск.

## Источники

| Источник | Автор | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Правило 10 морских дорог, 33 CFR 83.10 | Береговая охрана США | живая страница | 2026-12-24 | [ссылка](https://www.ecfr.gov/current/title-33/section-83.10) |
| Задержка и остановка вылетов; справочник пилота 5-3, 5-4, 5-5; правила диспетчера 2-1 | FAA | живые страницы | 2026-12-24 | [1](https://www.faa.gov/air%5Ftraffic/publications/atpubs/aip_html/part2_enr_section_1.9.html), [2](https://www.faa.gov/air_traffic/publications/atpubs/foa_html/chap18_section_10.html), [3](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_3.html), [4](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_4.html), [5](https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap5_section_5.html), [6](https://www.faa.gov/air_traffic/publications/atpubs/atc_html/chap2_section_1.html) |
| Высоты над городом, 14 CFR 91.119; плата за простой, 46 CFR 545.5 | FAA (копия Cornell); FMC | живые страницы | 2026-12-24 | [1](https://www.law.cornell.edu/cfr/text/14/91.119), [2](https://www.ecfr.gov/current/title-46/section-545.5) |
| Замысел городских полётов 2.0; правила вертипортов EB 105A | FAA | 2023; б/д | 2026-12-24 | [1](https://www.faa.gov/sites/faa.gov/files/Urban%20Air%20Mobility%20%28UAM%29%20Concept%20of%20Operations%202.0_0.pdf), [2](https://www.faa.gov/airports/engineering/engineering_briefs/eb_105a_vertiports) |
| Правила вертипортов PTS-VPT-DSN; опрос о городских полётах | EASA | 2022; 2021 | 2026-12-24 | [1](https://www.easa.europa.eu/en/downloads/136259/en), [2](https://www.easa.europa.eu/sites/default/files/dfu/uam-short-report.pdf) |
| Приход точно в срок; служба движения; места убежища | IMO | 2020; живые страницы | 2026-12-24 | [1](https://greenvoyage2050.imo.org/wp-content/uploads/2021/01/GIA-just-in-time-hires.pdf), [2](https://www.imo.org/en/OurWork/Safety/Pages/VesselTrafficServices.aspx), [3](https://www.imo.org/en/OurWork/Safety/Pages/PlacesOfRefuge.aspx) |
| Очередь Лос-Анджелеса и Лонг-Бич | PacMMS; Kongsberg | б/д; 2023 | 2026-12-24 | [1](https://mxsocal.org/assets/pdf/pacmms-vessel-queuing-process-faqs.pdf), [2](https://www.kongsberg.com/news/stories/2023/10/JIT-Queuing-System/) |
| Ожидание у Heathrow; его годовой потолок | ADS Group; Heathrow | 2016; живая страница | 2026-12-24 | [1](https://www.adsgroup.org.uk/knowledge/industry-member-news/heathrow-holding-times-decline-thanks-to-new-tech/), [2](https://www.heathrow.com/company/local-community/noise/data/operational-data) |
| Совместные решения в аэропорту | Eurocontrol | 2017 | 2026-12-24 | [ссылка](https://www.eurocontrol.int/sites/default/files/publication/files/airport-cdm-manual-2017.PDF) |
| Правила стоянок и пропускная способность | аэропорты Бристоль, Кэрнс, Gatwick | б/д | 2026-12-24 | [1](https://www.bristolairport.co.uk/media/jmefrfzz/brs-osi-go-006-stand-allocation-and-operating-procedures-version-i.pdf), [2](https://www.cairnsairport.com.au/assets/Uploads/1007-TO-Apron-Parking-Protocols-SOP-V5.pdf), [3](https://infrastructure.planninginspectorate.gov.uk/wp-content/ipc/uploads/projects/TR020005/TR020005-001850-10.7%20Capacity%20and%20Operations%20Summary%20Paper.pdf) |
| Приложение 14, классы самолётов | ICAO (копия BAZL) | б/д | 2026-12-24 | [ссылка](https://www.bazl.admin.ch/dam/en/sd-web/PzvzqQpFptul/an14_v1_cons.pdf) |
| Предел воздушных полос; анализ вертипорта; рынок полётов | NASA; для рынка — Crown и McKinsey | 2023; 2020; 2018 | 2026-12-24 | [1](https://ntrs.nasa.gov/api/citations/20220017597/downloads/TheoreticalMaxCapacity_SciTech2023.pdf), [2](https://ntrs.nasa.gov/api/citations/20205001421/downloads/AIAA_Vertiport_Analysis_final_20200507.pdf), [3](https://ntrs.nasa.gov/api/citations/20190001190/downloads/20190001190.pdf) |
| Площадь вертипортов; сеть аэротакси | Preis; arXiv 2404.01316 | 2023; 2024 | 2026-12-24 | [1](https://link.springer.com/article/10.1007/s13272-023-00650-5), [2](https://arxiv.org/abs/2404.01316) |
| Очереди у причалов | UNCTAD (копия TU Delft) | б/д | 2026-12-24 | [ссылка](https://repository.tudelft.nl/file/File_d44a8c70-71fc-4524-8f0d-8f53c40ce500) |
| Вертолёты Сан-Паулу | доклад для ICAO; AIN | 2012; 2008 | 2026-12-24 | [1](https://www.icao.int/sites/default/files/sp-files/SAM/Documents/H-SAFETY-EFF/5_APRESENTA%C3%87%C3%83O%20%C3%80%20ICAO%20LIMA%20pdf.pdf), [2](https://ainonline.com/aviation-news/business-aviation/2008-10-27/sao-paulo-worlds-helicopter-capital) |
| Подход к МКС; Orion при сбоях; струи моторов; Dragon сменил порт | NASA | 2015; 2021; 2010; 2026-12-21 | 2026-12-24 | [1](https://ntrs.nasa.gov/api/citations/20150018591/downloads/20150018591.pdf), [2](https://ntrs.nasa.gov/api/citations/20205011555/downloads/AAS-21-439_Orion_GNC_Sequencing_for_Off_Nominal_RPOD_v2.pdf), [3](https://ntrs.nasa.gov/api/citations/20100019171/downloads/20100019171.pdf), [4](https://www.nasa.gov/blogs/spacestation/2026/12/21/crew-redocks-dragon-spacecraft-to-different-station-port/) |
| Зоны МКС; подход к лунной станции | Planetary Society; arXiv 2505.17251 | б/д; 2025 | 2026-12-24 | [1](https://www.planetary.org/space-images/international-space-station), [2](https://arxiv.org/pdf/2505.17251) |
| Cygnus; Dragon CRS-10 | NASASpaceflight; SpacePolicyOnline | 2013; 2017 | 2026-12-24 | [1](https://www.nasaspaceflight.com/2013/09/cygnus-cots-graduation-iss-berthing/), [2](https://spacepolicyonline.com/news/spacexs-dragon-arrives-at-iss-on-second-try-russias-progress-due-tomorrow/) |
| Шаг и плотность; обзор потоков толпы | Seyfried и др.; arXiv 0802.1620 | 2005; 2008 | 2026-12-24 | [1](https://arxiv.org/pdf/physics/0506170), [2](https://ar5iv.labs.arxiv.org/html/0802.1620) |
| Удобство пешеходов; ширина выходов | город Нью-Йорк; RICS | б/д | 2026-12-24 | [1](https://www.nyc.gov/assets/planning/download/pdf/plans/transportation/td_pedloschaptertwo.pdf), [2](https://ww3.rics.org/uk/en/journals/built-environment-journal/fire-evacuation-exit-advice-building-control-surveyors.html) |
| Формула Кингмана; карточки; буферы | AllAboutLean; TU Eindhoven | б/д | 2026-12-24 | [1](https://www.allaboutlean.com/kingman-formula/), [2](https://www.allaboutlean.com/kanban-formula/), [3](https://www.win.tue.nl/~iadan/4t400/h13.pdf) |
| Медико-санитарные правила | ВОЗ (копия университета Осло) | 2005 | 2026-12-24 | [ссылка](https://jus.uio.no/english/services/library/treaties/03/3-01/int_health_reg.html) |
| Затор в Чарлстоне; суда Сингапура | Kuehne+Nagel; data.gov.sg; MPA | 2024; 2025; б/д | 2026-12-24 | [1](https://mykn.kuehne-nagel.com/news/article/port-congestion-and-vessel-backlogs-trigger-m-13-Jun-2024), [2](https://data.gov.sg/datasets/d_08a69bc2a6b804d0ac7a27230f0d5517/view), [3](https://www.mpa.gov.sg/media-centre/details/strong-growth-momentum-for-maritime-singapore) |
| Спутный след; узловой аэропорт; закон Литтла; агломерации США; самые загруженные аэропорты; стыковка; Freelancer | Википедия | живые страницы | 2026-12-24 | [1](https://en.wikipedia.org/wiki/Wake_turbulence_category), [2](https://en.wikipedia.org/wiki/Airline_hub), [3](https://en.wikipedia.org/wiki/Little%27s_law), [4](https://en.wikipedia.org/wiki/Metropolitan_statistical_area), [5](https://en.wikipedia.org/wiki/List_of_busiest_airports_by_aircraft_movements), [6](https://en.wikipedia.org/wiki/Docking_and_berthing_of_spacecraft), [7](https://en.wikipedia.org/wiki/Freelancer_%28video_game%29) |
| Star Citizen: посадка; 3.20; 3.11; жители-точки | CIG (версии в копии вики) | 2020–2023 | 2026-12-24 | [1](https://support.robertsspaceindustries.com/hc/en-us/articles/360020925254), [2](https://api.star-citizen.wiki/comm-links/19456), [3](https://api.star-citizen.wiki/comm-links/17817), [4](https://robertsspaceindustries.com/comm-link/transmission/17821-Star-Citizen-Birthday-AMA-Recap) |
| Star Citizen: 3.24; StarSim; жители-точки | вики; AltChar | 2024; живая; 2020 | 2026-12-24 | [1](https://starcitizen.tools/Update:Star_Citizen_Alpha_3.24.0), [2](https://starcitizen.tools/StarSim), [3](https://www.altchar.com/game-news/star-citizen-quanta-npcs-more-interesting-than-players-a7ZbD5Y39fmi) |
| Обсуждения Elite, X4, Transport Fever 2, Cities: Skylines | игроки в Steam | б/д | 2026-12-24 | [1](https://steamcommunity.com/app/359320/discussions/0/2948125678367051896), [2](https://steamcommunity.com/app/359320/discussions/0/3111395750231052284), [3](https://steamcommunity.com/app/359320/discussions/0/1750142242510260664), [4](https://steamcommunity.com/app/392160/discussions/0/603025512082737589), [5](https://steamcommunity.com/app/392160/discussions/0/3133919455861379815), [6](https://steamcommunity.com/app/1066780/discussions/0/4146194424449801562), [7](https://steamcommunity.com/sharedfiles/filedetails/comments/407335588) |
| Посадка в Oolite; сигналы и затор OpenTTD; засады Freelancer | вики игр; Cheatbook | живые; б/д | 2026-12-24 | [1](https://wiki.alioth.net/index.php/Docking_Clearance_Protocol_%28v1.72_or_later%29), [2](https://wiki.openttd.org/en/Manual/Signals), [3](https://wiki.openttd.org/en/Manual/Deadlock), [4](https://www.cheatbook.de/wfiles/freelanceradvanced.htm) |
| EVE: потолок Jita; замедление времени | Engadget; CCP | 2008; 2011 | 2026-12-24 | [1](https://www.engadget.com/2008/09/22/eve-online-implements-temporary-population-control-measures/), [2](https://www.eveonline.com/news/view/introducing-time-dilation-tidi) |
| X4: две точности; настоящие рейсы в Flight Simulator | PC Games Hardware; FlightAware | 2024; 2020-07-02 | 2026-12-24 | [1](https://www.pcgameshardware.de/X4-Foundations-Spiel-61270/Specials/Timelines-DLC-Update-Vulkan-Tech-Test-Release-1449923/3/), [2](https://flightaware.com/news/article/Announcing-FlightAware-and-Microsoft-Flight-Simulator-Partnership/1477) |
| Factorio FFF-361 и FFF-395 | Wube | 2020; 2024 | 2026-12-24 | [1](https://factorio.com/blog/post/fff-361), [2](https://factorio.com/blog/post/fff-395) |

**Не открылось или закрыто:** Skybrary, NATS, NBAA, TCRP 165, статистика Атланты, документация
Flight Simulator, вики и форум Elite, форум Egosoft, темы Spectrum, вики Transport Fever 2.
Взяли другие страницы. Морские правила читали в американском тексте для внутренних вод.

## Журнал пополнений

- 2026-12-24: создан для аудита «чертежа». Часть страниц про вертипорты и полосы открыли раньше,
  для чертежа мира (ПВ-051); числа сверены по сохранённым текстам. Расчёты ожидания сделаны для
  случайных приходов.
