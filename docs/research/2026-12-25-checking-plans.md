# ПВ-072. How plans are checked before anything is built (Как проверяют планы и схемы до стройки)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-072 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the measure for schemes changes, not later than 2027-03-25 |
| Kept by | the audit of the schemes (branch `claude/2026-12-25-schemes-audit`) |
| Domain | process (процесс) |
| Also | play (игра), look (облик) |
| Links | [the rules under the measure](../design/schemes-audit/rules.md) (the rules «work first», «a place for the body» and «an honest check» take their standards from here); [the measure](../design/schemes-audit/README.md) |

---

Пометки: ✔ страница открыта, цитата с неё; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше мнение.
Цитаты сверены программой со скачанными текстами: 107 из 108 нашлись, последняя стоит в файле с перемешанными колонками и
проверена глазами. Вопросы «сколько раз считать» и «когда назначать порог» взяты из учебных статей и руководств, а не из законов.

## Вопрос

Лёша просит, чтобы вопросы мерки шли от правил. Часть вопросов у нас про сам порядок работы: сначала работа, потом форма;
числа одни на всех листах; порог до прогона. Проверяем, есть ли такие правила у тех, кто строит аэропорты, больницы и корабли,
и что бывает, когда их нарушают.

## Вывод в одну строку

Для мерки схем берём порядок «сценарии работы, обычные и с поломкой, потом потребность, потом форма» и порог, назначенный до
счёта, а не оценку готового рисунка, чтобы провал находили на бумаге, ценой того, что рисунок появляется позже **[вывод]**.

## Сводка

1. **Сначала работа, потом форма.** Так пишут NASA, авиационное ведомство США и британские архитекторы, каждый своими словами.
2. **Поломка входит в сценарий сразу,** а не дописывается потом.
3. **Считают не средний и не худший час.** Берут час пик обычного загруженного дня. Для очередей этого мало: там смотрят, что
   выходит в 90 или 95 часах из ста.
4. **Место у работы меряют с инструментом, одеждой и открытой дверцей.** Перед стойкой не меньше 107 см, лаз для человека в
   толстой одежде 74 × 86 см.
5. **Ремонт должен быть быстрее вреда.** Это требование NASA, и оно лучше любого круглого числа минут **[вывод]**.
6. **Одно неверное число между листами останавливает целое.** Космический аппарат за орбитой Марса, больница на 20 месяцев
   позже: в обоих случаях документ был, а сверки не было.
7. **Один прогон ничего не доказывает,** а другие случайные числа не заменяют другого дня. Насколько строгим быть, решает тот,
   кто принимает решение, а не тот, кто считает, и решает заранее.
8. **В правилах для планов ночи нет.** Вопрос «что в три часа ночи» пришёл из слов Лёши. Нормы о самой ночной смене есть, они в
   [ПВ-070](2026-12-25-life-of-a-shift.md).

## Разборы

### 1. Сначала работа, потом форма

- **NASA, замысел работы (ConOps) раньше требований и проекта.** Он описывает, что ожидается, без ответа, как это
  сделать. Руководство NASA по системной инженерии SP-2016-6105 Rev2, США, 2016 (справочник, не норма), раздел 4.1.1.2.4.
  [NASA Systems Engineering Handbook](https://www.nasa.gov/sites/default/files/atoms/files/nasa_systems_engineering_handbook_0.pdf)
  ✔ «defining what is expected without addressing how (the design) to satisfy the need»
- **NASA, что лежит в ConOps:** фазы работы, шкала времени, сценарии, действия при отказах, объекты, снабжение и ремонт,
  число людей и их навыки. Там же.
  ✔ «integrated logistic support (resupply, maintenance, and assembly); staffing levels and required skill sets; and critical events»
- **NASA, нештатные сценарии обязательны для полного набора.** Раздел 4.1.1.2.4 и приложение S (образец оглавления).
  ✔ «The ConOps should include scenarios for all significant operational situations, including known off-nominal situations»
  ✔ приложение S, 6.2: «This would cover failures, low performance, unexpected environmental conditions, or operator errors»
- **NASA, каждому сценарию номер,** чтобы требование можно было проследить до сценария. Приложение S (советует, «good practice»).
  ✔ «label each of these scenarios to facilitate requirements traceability; e.g., [DRM-0100]»
- **FAA, порядок генплана аэропорта:** существующее положение, прогноз, потребность в объектах, варианты, потом чертёж
  (Airport Layout Plan), очереди строительства, деньги. Циркуляр AC 150/5070-6B, США, 2005 с изменениями 2007 и 2015
  (руководство, не закон).
  [AC 150/5070-6B](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_150_5070-6B_with_chg_1&2.pdf)
  ✔ «provides guidance for the preparation of master plans»
  ✔ «Assess the ability of the existing airport, both airside and landside, to support the forecast demand»
- **FAA, потребность не должна подсказывать единственный ответ.** Там же, п. 801.
  ✔ «Care should be taken that the facility requirements are not so narrowly defined that they point to a single solution»
- **FAA, расширение привязывают к уровню спроса, а не к году.** Там же, п. 801.
  ✔ «Many of the significant improvements needed at an airport are actually driven by the demand level, not a time frame or a specific year»
- **RIBA, задание не проектирование.** План работ RIBA 2020, Великобритания (профессиональная рамка, не договор и не закон).
  [RIBA Plan of Work 2020 Overview](https://www.riba.org/media/syneeeto/2020ribaplanofworkoverviewpdf.pdf)
  ✔ «It is important to recognise that Stage 1 is not a design stage»
- **RIBA, запрет идти дальше с нерешёнными связями комнат.** Там же, совет к этапу 3.
  ✔ «The project should not proceed to Stage 3 if any Spatial Requirements or room adjacencies remain inconclusive»
- **Больница: параметры помещений решает заказчик до проекта.** Промежуточный отчёт Scottish Hospitals Inquiry, 2025,
  рекомендация 3 (публичное расследование, рекомендует).
  [Interim Report](https://hospitalsinquiry.scot/sites/default/files/2025-02/Scottish%20Hospitals%20Inquiry%20Interim%20Report.pdf)
  ✔ «design should address how previously determined environmental parameters are to be achieved, not what should be achieved»
- **Больница: часы работы стоят в начале задания, раньше схемы связей и комнат.** Руководство Дубая по медицинским
  зданиям, часть B, «Health Centres», ОАЭ, 2019 (руководство органа здравоохранения). Порядок: режим работы, связи частей,
  состав помещений.
  [DHA Health Centres](https://services.dha.gov.ae/tahpi-app/HealthFacilityGuidelines/Guidelines/FileContent/Preview/DHAHFG/DHA_part_b_health_centre)
  ✔ «The Health Centre typically operates on a long day basis, Sunday to Thursday»
- **HSE: проектировать под все предвидимые режимы, с авариями.** Страница надзора за охраной труда, Великобритания
  (рекомендация).
  [HSE, Design](https://www.hse.gov.uk/humanfactors/topics/design.htm)
  ✔ «Consideration should be given to all foreseeable operating conditions including upsets and emergencies»

### 2. Уровни: целое, блок, рабочее место

- **RIBA, восемь этапов, у каждого свой итог.** Этап 1: задание принято и помещается на участок. Этап 2: замысел принят и
  отвечает заданию. Этап 3: архитектура и инженерия увязаны в пространстве. Там же, обзор 2020.
  ✔ «Project Brief approved by the client and confirmed that it can be accommodated on the site»
  ✔ «Architectural and engineering information Spatially Coordinated»
- **RIBA, этап 3 это проверка, а не новый рисунок.** Замысел по сути не меняют, а правки проводят через журнал изменений.
  ✔ «Stage 3 is fundamentally about testing and validating the Architectural Concept»
- **ISO 19650, уровень нужной информации.** Для каждой выдачи решают, сколько данных достаточно: мало данных это риск,
  много это трата. Руководство UK BIM Framework к BS EN ISO 19650, часть 1, 1-е издание, апрель 2019, Великобритания
  (пояснение к стандарту; сам стандарт платный).
  [Guidance Part 1, архивная копия](https://web.archive.org/web/2022id_/https://www.cdbb.cam.ac.uk/system/files/documents/InformationManagementaccordingtoBSENISO19650GuidancePart1Concepts.pdf)
  ✔ «It is important to avoid the delivery of too little information, which increases risk, and the delivery of too much information, which is wasteful»
- **EN 17412-1 (2020) и ISO 7817-1** делят эту информацию на три вида: геометрия, данные, документы.
  [карточка ISO 7817-1](https://www.iso.org/standard/89075.html)
  ○ видна только выдержка поиска; текст платный, сайт ISO страницу не отдал.
- **Лист данных комнаты (Room Data Sheet): задание на уровне одной комнаты.** Te Whatu Ora, Новая Зеландия, лист проверки
  проекта 8.0 (требование заказчика к своим стройкам). Типовые комнаты нужны на этапе Concept, все остальные с Preliminary.
  [Room Data Sheets, архивная копия](https://web.archive.org/web/20240525001944id_/https://www.tewhatuora.govt.nz/assets/Our-health-system/Infrastructure-and-investment/Facility-Design-Guidance-Resources/Design-Assurance-Summary-Statement-Room-Data-Sheets-pdf.pdf)
  ✔ «establish the project brief at a room-by-room level of detail»
- **Там же: протокол совещания вместо листа не принимают,** а каждую правку пишут с датой и причиной.
  ✔ «Document should record the date, amendment, and reason for the change»
- **Лист планировки комнаты: масштаб 1:50, план и не меньше четырёх развёрток стен.** Дубай, «Standard Components» (руководство).
  [DHA Standard Components](https://services.dha.gov.ae/tahpi-app/HealthFacilityGuidelines/Guidelines/FileContent/Preview/DHAHFG/Standard%20Components)
  ✔ «individual sheets incorporating typical design of rooms at 1:50 scale»

### 3. Рабочее место: тело, инструмент, дверца, снятая деталь

- **NASA-STD-3001, том 2, ред. F: место под тело, инструмент и защиту.** Технический стандарт NASA для пилотируемых
  программ, США, утверждён 14 июля 2026, требование V2 9047 («shall»).
  [NASA-STD-3001 Vol 2 Rev F](https://standards.nasa.gov/system/files/tmp/NASA-STD-3001%20Vol%202%20Rev%20F.pdf)
  ✔ «Physical work access envelopes shall accommodate the crew, required tools, and any protective equipment needed to perform maintenance»
- **Там же, V2 9050: зазор на установку и ход инструмента** для каждого места его применения.
  ✔ «The system shall provide tool clearances for tool installation and actuation for all tool interfaces»
- **Там же, V2 9045: не разбирать чужое.** Чтобы добраться до детали, нельзя снимать или отключать другие системы
  (съёмные панели не в счёт). Проверяют разбором задачи по шагам.
  ✔ «so that the maintenance task does not require the removal or disabling of other systems or components (excluding access panels)»
- **Там же, V2 9112: ремонт быстрее последствий.**
  ✔ «System repairs and/or replacements shall be designed to be completed within the time-to-effect margin»
- **Там же, V2 3006: разбор задач человека обязателен,** и он включает обычную работу, ремонт, сбои и аварии.
  ✔ «Each human spaceflight program or project shall perform a human-centered task analysis»
  ✔ «It spans all mission phases and includes nominal, maintenance, contingency, and emergency operations»
- **Чисел зазоров в этих пунктах NASA нет:** считать велено по худшему случаю для самых крупных и мелких людей.
  ✔ «Maintenance tasks are to be defined and analyzed with worst-case assumptions»
- **MIL-STD-1472F, военный стандарт США, 1999 (требования со словом «shall»; ○ по выдержке поиска заменён ред. G, 2012):**
  [MIL-STD-1472F](https://www.denix.osd.mil/soh/denix-files/sites/21/2016/03/02_MIL-STD-1472F-Human-Engineering.pdf)
  - перед стойкой до ближайшей преграды не меньше 107 см
    ✔ «Clearance from the front of the rack to the nearest facing surface or obstacle shall be not less than 107 cm (42 in)»
  - перед пультом свободный пол от 122 см, «когда выполнимо»
    ✔ «free floor space of not less than 122 cm (4 ft) shall be provided in front of each console»
  - между рядами шкафов: глубина самого глубокого ящика плюс 20 см
    ✔ «not less than 20 cm (8 in) greater than the depth of the deepest drawer or cabinet»
  - сбоку от выдвинутого блока: до 20 кг 46 см с одной стороны и 10 см с другой; от 20 кг по 46 см с обеих
    ✔ «not less than 46 cm (18 in) on each side»
  - распашная дверь: до неподвижного оборудования не меньше 8 см от дуги створки
    ✔ «Fixed equipment shall be not less than 8 cm (3 in) from the swept area of hinged doors»
  - лаз для тела сбоку: 660 × 760 мм в лёгкой одежде, 740 × 860 мм в объёмной; сверху или снизу: 330 × 580 и 410 × 690 мм
    ✔ «SIDE ACCESS 660 mm (26 in.) 740 mm (29 in.) 760 mm (30 in.) 860 mm (34 in.)»
  - круглый люк от 76 см
    ✔ «The diameter of any circular hatch shall be not less than 76 cm (30 in)»
  - проём, где нужно всё тело, подходит 95 % будущих ремонтников
    ✔ «the opening shall accommodate 95% of projected maintenance personnel»
  - открытая крышка не закрывает обзор и доступ
    ✔ «The cover in the open position shall not obstruct required visual or physical access»
- **Рабочая комната: не меньше 11 м³ на человека,** высота считается не больше 3,0 м. Одобренный свод практики L24 к
  Правилам 1992 года, Великобритания; страница HSE. Это минимум, которого может не хватить.
  [HSE, How much space](https://www.hse.gov.uk/contact/faqs/roomspace.htm)
  ✔ «should be at least 11 cubic metres»
  ✔ «The figure of 11 cubic metres per person is a minimum and may be insufficient»
- **EN 614 и ISO 6385: стандарты эргономики,** на которые ссылается HSE. Самих текстов не читал, они платные.
  [HSE, Design](https://www.hse.gov.uk/humanfactors/topics/design.htm)
  ✔ «Equipment should be designed in accordance with key ergonomics standards including EN614 Parts 1 and 2»
- **Больничная койка: чистое место 3600 × 3700 мм,** без шкафов и столешниц. Health Building Note 04-01, Англия, 2013
  («best practice» руководство NHS); число взято из эргономических исследований.
  [HBN 04-01](https://www.england.nhs.uk/wp-content/uploads/2009/12/HBN_04-01_Final.pdf)
  ✔ «most activities carried out at the bedside can be accommodated within the dimensions 3600 mm (width)»
- **Макет в натуральную величину: 15 медсестёр, 6 групп, 4 планировки, 3 задачи** (мытьё и подъёмник, реанимация, перевод
  на другую койку). До этого в больнице записали 31 вид работы. Статья Lu и Hignett, Loughborough University,
  Великобритания, после 2005 (год на странице не указан).
  [Ergonomics methods applied to healthcare architecture](https://www.irbnet.de/daten/iconda/CIB8981.pdf)
  ✔ «Three sessions were run in three days with 15 participating nurses»
- **Построенное часто меньше нормы.** Там же, замеры в 5 больницах, построенных или обновлённых за 10 лет.
  ✔ «We have found many of these dimensions are less than the HBN recommendations»
- **Предел макета, там же:** картонная техника и кукла вместо больного меняют усилие и позу.
  ✔ «mockups will never be equal to the real world»

### 4. День одного человека и пробный день целого

- **NASA, испытание «день из жизни» (DITL):** собранный аппарат живёт день по сценарию в настоящем темпе. База знаний NASA
  для малых аппаратов, США, 2021 (советы, не норма).
  [NASA SSRI, Day-in-the-Life Testing](https://s3vi.ndc.nasa.gov/ssri-kb/topics/36/)
  ✔ «verify that the complete system functions as expected in scenarios that mimic on-orbit operations»
  ✔ «Use representative time-scales/dynamics as much as possible in DITL testing»
- **Зачем:** оно ловит ошибки стыков, которые не видны до сборки. Там же.
  ✔ «integration flaws (e.g., in harnesses and interfaces) that cannot be detected prior to integration»
- **NASA, испытывать и сбои.** Справочник SP-2016-6105 Rev2.
  ✔ «Off-nominal testing as well as nominal testing should be included when planning for validation»
- **IATA, готовность аэропорта к открытию (ORAT):** испытания по частям и целиком, в условиях жизни. Рекомендация
  ассоциации авиакомпаний, год на странице не указан.
  [IATA ORAT Best Practices](https://www.iata.org/contentassets/d1d4d535bf1c4ba695f43e9beff8294f/operational-readiness-and-airport-transfer.pdf)
  ✔ «under real life scenarios, both individually and as part of an end-to-end process»
  ✔ «Airports that solely focus on engineering and construction increase the risk of an opening failure»
- **Changi T2, Сингапур: никто не работает на новом месте впервые в день открытия.** Девять недель испытаний, по
  ступеням: разбор за столом, отдельные точки, потом весь путь с добровольцами. Статья самого аэропорта.
  [Changi, роль ORAT](https://www.changiairport.com/corporate/media-centre/changijourneys/the-airport-never-sleeps/T2N-orat.html)
  ✔ «no airport staff should be using a new facility or system for the first time on opening day»
- **Perth T2, Австралия: 30 испытаний,** в обычном, сбойном и аварийном режиме; открытие 2 марта 2013. Страница Arup
  (рассказ подрядчика о себе).
  [Arup, Perth Airport T2](https://www.arup.com/projects/perth-airport-terminal-2-orat-process/)
  ✔ «able to perform under standard, irregular and emergency operating conditions»
- **Срок от готовности здания до открытия: не меньше 4 месяцев,** советует Jacobs (консультант).
  [Jacobs ORAT Factsheet](https://www.jacobs.com/sites/default/files/2022-04/Jacobs-ORAT-Factsheet-2021.pdf)
  ○ видна только выдержка, файл не открылся.

### 5. Что бывает, если день не прожили

- **Heathrow T5, 27 марта 2008.** Доклад комитета по транспорту Палаты общин HC 543, 3 ноября 2008 (официальный
  парламентский отчёт). В первый день пострадали 36 584 пассажира, 23 205 сумок разбирали руками.
  [HC 543, Introduction, архивная копия](https://web.archive.org/web/2012/http://www.publications.parliament.uk/pa/cm200708/cmselect/cmtran/543/54303.htm)
  ✔ «insufficient communication between owner and operator, and poor staff training and system testing»
- **T5, испытания были, и много:** 15 000 добровольцев, 66 испытаний, 400 000 сумок.
  [HC 543, Training and testing, архивная копия](https://web.archive.org/web/2012/http://www.publications.parliament.uk/pa/cm200708/cmselect/cmtran/543/54304.htm)
  ✔ «15,000 volunteers took part in 66 trials»
  ✔ «they failed in the ultimate objective of getting the system to a point where it worked well enough to cope with the opening successfully»
- **T5, почему не помогло, три причины там же:**
  - задержки стройки съели время освоения: ✔ «we should not have absorbed the continuing building delays by compromising the time needed»
  - пробные сумки могли быть слишком одинаковы (слова главы BAA): ✔ «It may have been that the baggage we were testing was too uniform»
  - показали здание, но не дали поработать: ✔ «what was missing was hands on training as to where the spurs were»
- **Denver, багаж.** Доклад GAO RCED-95-35BR, США, октябрь 1994 (счётная палата Конгресса). Открытие планировали на
  октябрь 1993, на октябрь 1994 система испытаний не прошла.
  [GAO/RCED-95-35BR](https://www.govinfo.gov/content/pkg/GAOREPORTS-RCED-95-35BR/html/GAOREPORTS-RCED-95-35BR.htm)
  ✔ «bags were misloaded, were misrouted, or fell out of telecarts, causing the system to jam»
- **Denver, цена:** дефицит 18–19 млн долларов в месяц, вся задержка около 360 млн при открытии в конце февраля 1995,
  запасная обычная система больше 51 млн; ради неё резали стены и заняли часть гаража. Там же.
  ✔ «the total cost of the delay will be about $360 million»
  ✔ «currently projected to cost over $51 million»
- **Berlin Brandenburg (BER).** Доклад счётной палаты земли Бранденбург, Германия, 2015 (год по имени файла; доступны
  страницы 201–250, копию выложила фракция зелёных). За июнь 2010 – февраль 2013 открытие переносили четыре раза.
  [LRH-Bericht BER, стр. 201–250](https://gruene-fraktion-brandenburg.de/uploads/documents/Website_Content/201-250-Seiten_aus_LRH-Bericht_BER_150710-3.pdf)
  ✔ «wurde die Inbetriebnahme des BER viermal verschoben»
- **BER, что нашли, там же:** дымоудаление построили не так, как разрешено; пожарная сигнализация и управление дымом не
  связывались автоматически; сложную посадку проверить было нельзя; к концу 2012 года 500 новых проблем проекта и
  20 000 замечаний.
  ✔ «Identifizierung von 500 weiteren Planungsproblemen, davon 100 mit Inbetriebnahmerelevanz»
  ✔ «keine Möglichkeit der Erprobung komplexer Boardingprozesse»
- **BER, чем хотели закрыть дыру:** до 200 охранников в смену, в три смены, чтобы открывать двери руками.
  ✔ «bis zu 200 Sicherheitskräfte pro Schicht im Dreischichtbetrieb»

### 6. Согласие между листами

- **NASA, стык записан отдельным документом (ICD),** и правки в нём идут через утверждение. Справочник SP-2016-6105 Rev2, раздел 6.3.
  [NASA Systems Engineering Handbook](https://www.nasa.gov/sites/default/files/atoms/files/nasa_systems_engineering_handbook_0.pdf)
  ✔ «This is the documentation that identifies and captures the interface information and the approved interface change requests»
- **Mars Climate Orbiter, 23 сентября 1999.** Отчёт комиссии NASA, фаза I, 10 ноября 1999 (официальное расследование).
  Документ стыка требовал ньютон-секунды, программа выдала фунт-секунды; ошибка в 4,45 раза, путь на 170 км ниже плана.
  [MCO MIB Phase I Report](https://llis.nasa.gov/llis_lib/pdf/1009464main1_0641-mr.pdf)
  ✔ «the data was reported in English units of pound-seconds (lbf-s)»
  ✔ «the spacecraft trajectory was approximately 170 kilometers lower than planned»
- **MCO: документ стыка был, его не проверили.** Там же, причина № 8.
  ✔ «was developed but not properly used in the small forces ground software development and testing»
- **MCO, лекарство:** таблица проверки на каждое требование и подпись того, кто данными пользуется. Там же, рекомендация.
  ✔ «develop a system verification matrix for all project requirements including all Interface Control Documents (ICDs)»
- **ISO 19650, сверка до передачи,** и она не заменяет согласования по ходу работы. Guidance Part 1, 2019.
  ✔ «These reviews should not be seen as a substitute for ongoing issue avoidance during design»
- **Здание: детская больница RHCYP, Эдинбург.** Таблица параметров комнат («environmental matrix», 2012) дала палатам
  реанимации 4 обмена воздуха в час вместо 10. Audit Scotland, декабрь 2019 (государственный аудит).
  [Audit Scotland, s22 NHS Lothian](https://audit.scot/uploads/docs/report/2019/s22_191218_nhs_lothian.pdf)
  ✔ «requiring four ac/hr. This was the wrong specification for this ventilation system and should have been 10 ac/hr»
- **RHCYP, причина: описка при переносе в таблицу.** Interim Report, 2025.
  [Interim Report](https://hospitalsinquiry.scot/sites/default/files/2025-02/Scottish%20Hospitals%20Inquiry%20Interim%20Report.pdf)
  ✔ «The error arose from a mistake in the transcription of information into the relevant cells of the spreadsheet»
- **RHCYP, противоречие стояло внутри одного файла.** Пояснение в начале говорило 10, строки говорили 4; позже пояснение
  подправили без отметки. Audit Scotland, 2019.
  ✔ «This addition was never flagged as a change to the NHS Lothian project team, and it is not known who was responsible»
- **RHCYP, цена.** Открытие ждали 9 июля 2019, полностью открыли 23 марта 2021. Деньги, оба числа: 16,8 млн фунтов
  (расследование, «reported») и ещё 28 млн вместе с содержанием старого здания (оценка Audit Scotland, 2019).
  ✔ «the hospital was only fully opened on 23 March 2021»
  ✔ «will cost an additional £28 million»

### 7. На какой час рассчитывают

- **FAA, аэропорт США: час пик среднего дня пикового месяца.** AC 150/5070-6B, п. 803, ред. 2015 (руководство).
  [AC 150/5070-6B](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_150_5070-6B_with_chg_1&2.pdf)
  ✔ «often based on the peak hour of the average day of the peak month»
- **FAA, почему не худший час:** хватает почти на все дни, а несколько дней с очередями приняты сознательно.
  ✔ «it is important that facilities are neither under nor overbuilt»
- **FAA, почему не среднее за год:**
  ✔ «most airports have peak periods where demand far surpasses those averages»
- **FAA, где этот час обманывает:** багаж и досмотр. Там берут 90-й или 95-й процентиль часов года.
  ✔ «can substantially understate the demand at peak times»
  ✔ «during 90 percent or 95 percent of the hours throughout the year»
- **Дороги: 30-й час года.** Руководство Oregon DOT по анализу, глава 5, США, ред. 05/2025 (методика штата, «should»;
  график взят из AASHTO Green Book 2011). Причина: на кривой часов года там перелом от крутого к пологому.
  [ODOT APM v2, Ch. 5](https://www.oregon.gov/odot/Planning/Documents/APMv2_Ch5.pdf)
  ✔ «designs are not done to the absolute highest hour of the entire year, but to design to meet most of the needs»
  ✔ «The break point between the steep and shallow regions of the curve is typically located at the 30th highest hourly volume»
- **Сколько это от суток, там же:** в городе 9–12 % среднесуточного потока, на дороге отдыха 11–25 %.
  ✔ «typically ranges from 9- to 12-percent of the Average Annual Daily Traffic (AADT)»
- **FHWA: 30-й час обычен, но не единственный;** считают и 50-й, и 100-й. Обзор данных о движении, США.
  [FHWA, архивная копия](https://web.archive.org/web/2022/https://www.fhwa.dot.gov/policyinformation/pubs/traffic-data-applications-highlights/traffic-data-for-highway-engineering.cfm)
  ✔ «K-30 is often used for design, but not always»
- **IATA, терминал: расчётный период не равен абсолютному пику года.** Уровень обслуживания, к 12-му изданию ADRM
  (рекомендация, год не указан).
  [IATA LoS Best Practice](https://www.iata.org/contentassets/d1d4d535bf1c4ba695f43e9beff8294f/iata-level-of-service-paper-best-practice.pdf)
  ✔ «This period must never equate to the absolute peak times of the year to avoid overprovision»
- **IATA, лишнее место тоже оценка «плохо»:** четыре ступени: нехватка, ниже нормы, норма, избыток.
  ✔ «Under-Provided  Sub-Optimum  Optimum  Over-Design»
- **Standard Busy Rate (Великобритания): 30-й по нагрузке час года для пассажиров.**
  [статья, Univ. of Southampton](https://eprints.soton.ac.uk/498336/2/1-s2.0-S096969972400187X-main.pdf)
  ○ видна только выдержка, сайт файл не отдал.

### 8. Порог до опыта, число прогонов, чувствительность

- **NASA, у каждого требования заранее записан признак успеха.** Приложение D справочника, таблица проверки: номер, текст
  «shall», критерий успеха, способ, место, фаза.
  ✔ «When developing requirements, it is important to identify an approach for verifying the requirements»
- **Наука, предварительная регистрация:** вопрос и план анализа до результата. Nosek и др., PNAS, 2018, США (статья).
  [The preregistration revolution](https://pmc.ncbi.nlm.nih.gov/articles/PMC5856500)
  ✔ «define the research questions and analysis plan before observing the research outcomes»
- **Почему: иначе это круг.** Там же.
  ✔ «generating a hypothesis based on observing data, and then evaluating the validity of the hypothesis based on the same data»
- **Один прогон не ответ.** A. M. Law, учебная статья Winter Simulation Conference, 2023, США. Зал с пятью клерками: среднее
  ожидание 10,37 минуты в первом прогоне и 2,17 во втором, при одних и тех же данных.
  [Law, WSC 2023](https://www.informs-sim.org/wsc23papers/124.pdf)
  ✔ «Thus, one run clearly does not produce the "answers."»
- **Пример, где 10 прогонов хватило:** завод, заказ на 2000 деталей, 33,25 ± 0,56 часа (меньше 2 %). Вчетверо больше
  прогонов сужает интервал примерно вдвое; во втором примере статьи, чтобы сузить его в 3 раза, нужно около 90 прогонов
  вместо 10. Law, WSC 2004.
  [Law, WSC 2004](https://www.informs-sim.org/wsc04papers/009.pdf)
  ✔ «will decrease by a factor of approximately 2»
  ✔ «a total of approximately 90 replications would be required»
- **FHWA: сначала 4 прогона, потом формула.** Traffic Analysis Toolbox, том III, ред. 2019 (FHWA-HOP-18-036), США
  (руководство). В их примере вышло 8,07, то есть 9 прогонов.
  [FHWA TAT III, ch. 6, архивная копия](https://web.archive.org/web/20240421164237/https://ops.fhwa.dot.gov/publications/fhwahop18036/chapter6.htm)
  ✔ «four times using different random seeds»
- **FHWA, таблица 8 (первое издание, приложение B): прогоны при доверии 95 %.** Ширина интервала в долях стандартного
  отклонения: 0,5 → 83; 1,0 → 23; 1,5 → 12; 2,0 → 8.
  [FHWA TAT III, App. B, архивная копия](https://web.archive.org/web/20240817102412/https://ops.fhwa.dot.gov/trafficanalysistools/tat_vol3/sectapp_b.htm)
  ✔ «Multiple repetitions of the same model are required because microsimulation results will vary depending on the random number seed»
- **FHWA, доверие выбирает тот, кто решает, и заранее.** Гл. 6, 2019.
  ✔ «should be determined by the decision-maker and not the analyst, prior to alternatives analysis»
- **FHWA, разные случайные числа не заменяют разных дней.** Гл. 6, 2019.
  ✔ «Variation in results from different random seeds are not indicative of first order system variation, which are determined by travel conditions»
- **FHWA, одного «обычного» дня мало:** дни делят на группы (спрос, погода, авария, работы) и берут из каждой один
  настоящий день. Гл. 2, 2019.
  [FHWA TAT III, ch. 2, архивная копия](https://web.archive.org/web/20240814223318/https://ops.fhwa.dot.gov/publications/fhwahop18036/chapter2.htm)
  ✔ «the effectiveness of each alternative will not be fully captured»
- **FHWA, пример порога точности модели.** 95 % расчётных точек внутри ±1,96 σ от наблюдений и две трети внутри ±1 σ. Гл. 5, 2019.
  [FHWA TAT III, ch. 5, архивная копия](https://web.archive.org/web/20240926234815/https://ops.fhwa.dot.gov/publications/fhwahop18036/chapter5.htm)
  ✔ «Two-thirds of the simulated results (and both critical time intervals) fall within the 1 Sigma Band»
- **FHWA, проверка неверного входа:** меняют спрос и главные параметры и смотрят, держится ли вывод. Гл. 6, 2019.
  ✔ «to determine the robustness of the conclusions from the alternatives analysis»
- **Насколько вход бывает неверен.** Flyvbjerg и др., 210 проектов, 14 стран, JAPA, 2005 (статья). У 9 из 10 железных
  дорог прогноз пассажиров завышен, в среднем на 106 %; у половины автодорог ошибка больше ±20 %.
  [arXiv 1303.6654](https://arxiv.org/abs/1303.6654)
  ✔ «average overestimation is 106 percent»

### 9. После стройки: план против факта

- **Правительство Великобритании, Government Soft Landings, 2013 (политика для центральных ведомств; сам документ
  называет себя руководством).** Итоги смотрят три года после сдачи.
  [GSL Executive Summary, архивная копия](https://web.archive.org/web/2023id_/https://www.cdbb.cam.ac.uk/system/files/documents/GovernmentSoftLandingsExecutiveSummary.pdf)
  ✔ «monitors the project outcomes three years post completion against performance and cost criteria, with lessons learnt captured for future projects»
- **RIBA, этап 7: сверка итогов входит в задачи.** План работ 2020.
  ✔ «Undertake Post Occupancy Evaluation of building performance in use»
- **RIBA, цели для этой сверки ставят на этапе 1.**
  ✔ «These outcomes and associated targets should be defined and agreed with the client during Stage 1 briefing»
- **Разрыв в энергии зданий.** Innovate UK, 2016, Великобритания (исследование). Выбросы в 3,8 раза выше расчётных, совпало
  1 здание из 49; остальные от 1,8 до 10 раз.
  [Innovate UK, At a glance](https://www.ukri.org/wp-content/uploads/2021/12/IUK-061221-NonDomesticBuildingPerformanceSummary2016.pdf)
  ✔ «only 1 of the 49 buildings had actual carbon emissions that matched the design estimate»
- **Оговорка авторов:** расчёт считает не всю энергию (без розеток и приборов), сравнение не совсем равное. Там же.
  ✔ «only includes `regulated' energy (heating, hot water, ventilation and lighting)»

## Сравнение

**Расчётный час**

| Источник | Что берут | Требует или советует | Что прямо отвергает |
| --- | --- | --- | --- |
| FAA AC 150/5070-6B, 2015 | час пик среднего дня пикового месяца | советует («often based») | среднее за год; перестройку и недостройку |
| FAA, багаж и досмотр | 90-й или 95-й процентиль часов года | советует рассмотреть | обычный расчётный час: занижает |
| ODOT, 2025 | 30-й по нагрузке час года | методика штата, «should» для большинства расчётов | самый высокий час года |
| FHWA | 30-й, 50-й или 100-й час | описывает | один ответ на все случаи |
| IATA LoS | «типично загруженный» период | советует | абсолютный пик года («must never») |

Счёт автора разбора, не источника: за 30-м часом остаётся 29 часов в году с перегрузкой, за 95-м процентилем
около 438 часов из 8760, если объект работает круглые сутки.

**Место у рабочего места**

| Что | Число | Источник и статус |
| --- | --- | --- |
| Перед стойкой до преграды | от 107 см | MIL-STD-1472F, «shall» |
| Перед пультом | от 122 см | MIL-STD-1472F, «whenever feasible» |
| Между рядами шкафов | самый глубокий ящик + 20 см | MIL-STD-1472F, «shall» |
| Сбоку от блока от 20 кг | по 46 см с двух сторон | MIL-STD-1472F, «shall» |
| Лаз сбоку, лёгкая / объёмная одежда | 660 × 760 / 740 × 860 мм | MIL-STD-1472F, рис. 33 |
| Круглый люк | от 76 см | MIL-STD-1472F, «shall» |
| Инструмент, тело, защита | без числа, по худшему случаю | NASA-STD-3001 V2 9047, 9050, «shall» |
| Койка с работой вокруг | 3600 × 3700 мм | HBN 04-01, руководство |
| Комната на одного работника | от 11 м³ | L24, одобренный свод практики |

**Сколько прогонов**

| Источник | Старт | Дальше |
| --- | --- | --- |
| Law, WSC 2004 и 2023 | в примерах 10 и 25 | столько, чтобы интервал был достаточно узким; вчетверо больше прогонов сужает его вдвое |
| FHWA TAT III, 2019 | 4 | формула; в примере 9 |
| FHWA TAT III, табл. 8, 95 % | 4 | от 8 до 83 по нужной точности |

**Что раньше чертежа**

| Источник | Порядок |
| --- | --- |
| NASA | цели → сценарии работы, обычные и нештатные → требования с критерием проверки → проект |
| FAA | что есть → прогноз → потребность в объектах → варианты → чертёж |
| RIBA | нужен ли проект → задание → замысел → увязка → рабочие чертежи |
| Больница (DHA, Шотландия) | режим работы и связи → состав помещений и параметры комнат → проект |

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **Сценарий раньше формы,** обычный и с поломкой, у каждого номер | любую линию на листе можно спросить, из какой она работы | NASA, FAA, RIBA | ПР-1; СХ-1, СХ-7, СХ-8 | предложено |
| **Расчётный час назван:** час пик обычного загруженного дня; для очередей 95 % случаев | иначе схема сходится в удобную минуту | FAA, IATA | ПР-2; СХ-2, СХ-4 | предложено |
| **Числа места для тела:** 107 см перед стойкой, 122 перед пультом, по 46 с боков тяжёлого блока, люк от 76, лаз в толстой одежде 74 × 86 | «помещается» становится проверкой | MIL-STD-1472F | ПР-9; СХ-10 | предложено |
| **Не разбирать чужое,** чтобы добраться до своего | механик не снимает трубу соседа ради насоса | NASA-STD-3001 | ПР-9; СХ-10 | предложено |
| **Ремонт быстрее вреда:** минуты починки меньше минут до беды | порог берётся из самой беды, а не с потолка | NASA-STD-3001 | ПР-4; СХ-8 | предложено |
| **Прожить день целиком,** с людьми, у которых разные дела | ловит стыки, которых не видно на отдельных листах | NASA, IATA, T5 | ПР-9; СХ-11, СХ-12 | предложено |
| **У числа один хозяин,** остальные листы на него ссылаются | Эдинбург: описка при переносе в таблицу | Audit Scotland, NASA | ПР-6; СХ-14 | предложено |
| **Порог до прогона, несколько прогонов, разные дни** | итог не случайность | FHWA, Law, Nosek | ПР-11; СХ-15 | предложено |
| **Строгость порога утверждает Лёша** | решает тот, кто отвечает за выбор, а не тот, кто считает | FHWA | все пороги мерки | предложено |
| **Построили: сверили с планом** | план ошибается почти всегда | Soft Landings, Flyvbjerg | ПР-11; СХ-15 | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Худший час года как расчётный | получается пустая громада; IATA прямо велит так не делать | IATA |
| Порядок бумаг и подписей ISO 19650 | нас трое, хватит одного хозяина у числа **[вывод]** | UK BIM Framework |
| 11 м³ на работника | это норма для контор Британии, у нас цех и скафандр **[вывод]** | HSE |
| Числа MIL-STD-1472F как закон | редакция 1999 года, есть новее, её не читали | сам стандарт |

## Идеи для видения

- Пробный день станции это готовая сцена: люди с разными делами проходят новое место до открытия, и кто-то находит, что лаз
  узкий **[вывод]**.

## Открытые вопросы

- [ ] Язык чертежа (П2) даёт перед блоком 0,9 м, военный стандарт 1,07 м. Какое число берём для стойки с выдвижным блоком?
      Предложение: 0,9 м для прохода, 1,07 м там, где блок вынимают **[вывод]**.

**Чего не нашли**

- **Масштаб чертежа по этапам RIBA.** В обзоре RIBA 2020 чисел 1:200, 1:100, 1:50 нет. Число 1:50 подтвердилось только для
  листа одной комнаты (Дубай).
- **Текст EN 17412-1, ISO 7817-1, ISO 19650, ISO 6385, EN 614.** Платные, сайт ISO страниц не отдал. Прочитано только
  пояснение UK BIM Framework и ссылка HSE. Зазоров из EN 547 и ISO 15534 тоже нет.
- **MIL-STD-1472 в действующей редакции.** Прочитана F (1999). Поиск показывает ред. G (2012), она её заменила; числа в новых
  редакциях не сверены.
- **Human Integration Design Handbook NASA** не открывал: чисел зазоров из него здесь нет.
- **Highway Capacity Manual.** Сам он платный; 30-й час взят из руководства Орегона, которое ссылается на AASHTO.
- **Таблица FAA «час пик в процентах от года»** и точное определение Standard Busy Rate у первоисточника: не открылись.
- **ACRP Synthesis 20** (○ по выдержке, опыт открытия 13 терминалов): сайт National Academies не отдал текст. Общей нормы «сколько
  испытаний нужно» не нашёл; есть только случаи: 66 у T5, 30 у Перта.
- **Доклад парламента Берлина по BER:** сайт не ответил. Взяты страницы 201–250 доклада счётной палаты Бранденбурга.
- **Отдельного правила про ночную смену** в генпланах и ConOps нет. Есть только «часы работы» в больничном задании и
  «число людей и навыки» в ConOps. Слова «ночь» в списках проверки нигде не встретил.
- **Доля ошибок, найденных на макете до стройки:** числа не нашёл.
- **Пример про поиск столкновений труб и балок (clash detection)** с официальным расследованием не нашёл. Эдинбург это
  ошибка данных между листами, а не столкновение в пространстве.
- **Где источники спорят.** Цена задержки в Эдинбурге: 16,8 млн фунтов у расследования и ещё 28 млн по оценке Audit
  Scotland, состав сумм разный. Разрыв энергии 3,8 раза авторы сами называют неровным сравнением. Макеты полезны, но их
  же исследователи пишут, что макет не равен жизни.

## Источники

Доступ 25 декабря 2026 года. «Да» значит: страница открыта и прочитаны нужные разделы, не весь документ. «Архив»: копия в
Internet Archive, потому что сайт издателя не ответил или не отдал страницу. «Выдержка»: виден только текст из поиска.

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Systems Engineering Handbook, SP-2016-6105 Rev2 (справочник) | NASA | 2016 | да | [ссылка](https://www.nasa.gov/sites/default/files/atoms/files/nasa_systems_engineering_handbook_0.pdf) |
| AC 150/5070-6B, Airport Master Plans (руководство) | FAA | 2005, изм. 2015 | да | [ссылка](https://www.faa.gov/documentLibrary/media/Advisory_Circular/AC_150_5070-6B_with_chg_1&2.pdf) |
| RIBA Plan of Work 2020 Overview (рамка профессии) | RIBA | 2020 | да | [ссылка](https://www.riba.org/media/syneeeto/2020ribaplanofworkoverviewpdf.pdf) |
| Information Management according to BS EN ISO 19650, Part 1 (пояснение) | UK BIM Alliance, CDBB, BSI | 2019 | да, архив | [ссылка](https://web.archive.org/web/2022id_/https://www.cdbb.cam.ac.uk/system/files/documents/InformationManagementaccordingtoBSENISO19650GuidancePart1Concepts.pdf) |
| ISO 7817-1 (стандарт) | ISO | не проверен | выдержка | [ссылка](https://www.iso.org/standard/89075.html) |
| Room Data Sheets, лист 8.0 (требование заказчика) | Te Whatu Ora | копия 2024 | да, архив | [ссылка](https://web.archive.org/web/20240525001944id_/https://www.tewhatuora.govt.nz/assets/Our-health-system/Infrastructure-and-investment/Facility-Design-Guidance-Resources/Design-Assurance-Summary-Statement-Room-Data-Sheets-pdf.pdf) |
| Health Facility Guidelines, Health Centres (руководство) | Dubai Health Authority | 2019 | да | [ссылка](https://services.dha.gov.ae/tahpi-app/HealthFacilityGuidelines/Guidelines/FileContent/Preview/DHAHFG/DHA_part_b_health_centre) |
| Health Facility Guidelines, Standard Components (руководство) | Dubai Health Authority | 2019 | да | [ссылка](https://services.dha.gov.ae/tahpi-app/HealthFacilityGuidelines/Guidelines/FileContent/Preview/DHAHFG/Standard%20Components) |
| NASA-STD-3001, том 2, ред. F (норма) | NASA | 2026 | да | [ссылка](https://standards.nasa.gov/system/files/tmp/NASA-STD-3001%20Vol%202%20Rev%20F.pdf) |
| MIL-STD-1472F (военный стандарт, заменён) | Минобороны США | 1999 | да | [ссылка](https://www.denix.osd.mil/soh/denix-files/sites/21/2016/03/02_MIL-STD-1472F-Human-Engineering.pdf) |
| How much space am I entitled to at work (выдержка из L24) | HSE | свод к Правилам 1992 | да | [ссылка](https://www.hse.gov.uk/contact/faqs/roomspace.htm) |
| Human factors: Design (рекомендация) | HSE | не указан | да | [ссылка](https://www.hse.gov.uk/humanfactors/topics/design.htm) |
| HBN 04-01 Adult in-patient facilities (руководство) | Department of Health, Англия | 2013 | да | [ссылка](https://www.england.nhs.uk/wp-content/uploads/2009/12/HBN_04-01_Final.pdf) |
| Ergonomics methods applied to healthcare architecture (статья) | Lu, Hignett, Loughborough | после 2005 | да | [ссылка](https://www.irbnet.de/daten/iconda/CIB8981.pdf) |
| Day-in-the-Life Testing (база знаний) | NASA SSRI | 2021 | да | [ссылка](https://s3vi.ndc.nasa.gov/ssri-kb/topics/36/) |
| ORAT Best Practices (рекомендация) | IATA | не указан | да | [ссылка](https://www.iata.org/contentassets/d1d4d535bf1c4ba695f43e9beff8294f/operational-readiness-and-airport-transfer.pdf) |
| The Role of ORAT (статья аэропорта) | Changi Airport Group | не указан | да | [ссылка](https://www.changiairport.com/corporate/media-centre/changijourneys/the-airport-never-sleeps/T2N-orat.html) |
| Perth Airport T2 ORAT (рассказ подрядчика) | Arup | не указан | да | [ссылка](https://www.arup.com/projects/perth-airport-terminal-2-orat-process/) |
| ORAT Factsheet | Jacobs | 2021 | выдержка | [ссылка](https://www.jacobs.com/sites/default/files/2022-04/Jacobs-ORAT-Factsheet-2021.pdf) |
| HC 543, The opening of Heathrow Terminal 5 (парламентский доклад) | Палата общин | 2008 | да, гл. 1–4, архив | [ссылка](https://web.archive.org/web/2012/http://www.publications.parliament.uk/pa/cm200708/cmselect/cmtran/543/54304.htm) |
| RCED-95-35BR, New Denver Airport (доклад аудита) | GAO | 1994 | да | [ссылка](https://www.govinfo.gov/content/pkg/GAOREPORTS-RCED-95-35BR/html/GAOREPORTS-RCED-95-35BR.htm) |
| Доклад о BER, стр. 201–250 (доклад аудита) | Landesrechnungshof Brandenburg | 2015 | да, только эти страницы | [ссылка](https://gruene-fraktion-brandenburg.de/uploads/documents/Website_Content/201-250-Seiten_aus_LRH-Bericht_BER_150710-3.pdf) |
| MCO Mishap Investigation Board, Phase I (расследование) | NASA | 1999 | да | [ссылка](https://llis.nasa.gov/llis_lib/pdf/1009464main1_0641-mr.pdf) |
| Interim Report, RHCYP Edinburgh (публичное расследование) | Scottish Hospitals Inquiry | 2025 | да, выводы | [ссылка](https://hospitalsinquiry.scot/sites/default/files/2025-02/Scottish%20Hospitals%20Inquiry%20Interim%20Report.pdf) |
| The 2018/19 audit of NHS Lothian (аудит) | Audit Scotland | 2019 | да | [ссылка](https://audit.scot/uploads/docs/report/2019/s22_191218_nhs_lothian.pdf) |
| Analysis Procedures Manual v2, гл. 5 (руководство штата) | Oregon DOT | 2025 | да | [ссылка](https://www.oregon.gov/odot/Planning/Documents/APMv2_Ch5.pdf) |
| Traffic data for highway engineering (обзор) | FHWA | не указан | да, архив | [ссылка](https://web.archive.org/web/2022/https://www.fhwa.dot.gov/policyinformation/pubs/traffic-data-applications-highlights/traffic-data-for-highway-engineering.cfm) |
| Level of Service Best Practice (рекомендация) | IATA | не указан | да | [ссылка](https://www.iata.org/contentassets/d1d4d535bf1c4ba695f43e9beff8294f/iata-level-of-service-paper-best-practice.pdf) |
| Статья о расчётном часе (Standard Busy Rate) | Univ. of Southampton | 2024 | выдержка | [ссылка](https://eprints.soton.ac.uk/498336/2/1-s2.0-S096969972400187X-main.pdf) |
| Statistical analysis of simulation output data (учебная статья) | A. M. Law, WSC | 2004 | да | [ссылка](https://www.informs-sim.org/wsc04papers/009.pdf) |
| Design and analysis of simulation experiments (учебная статья) | A. M. Law, WSC | 2023 | да | [ссылка](https://www.informs-sim.org/wsc23papers/124.pdf) |
| Traffic Analysis Toolbox, том III, гл. 2, 5, 6 (руководство) | FHWA | 2019 | да, архив | [ссылка](https://web.archive.org/web/20240421164237/https://ops.fhwa.dot.gov/publications/fhwahop18036/chapter6.htm) |
| Traffic Analysis Toolbox, том III, прил. B (руководство) | FHWA | 2004 | да, архив | [ссылка](https://web.archive.org/web/20240817102412/https://ops.fhwa.dot.gov/trafficanalysistools/tat_vol3/sectapp_b.htm) |
| The preregistration revolution (статья) | Nosek и др., PNAS | 2018 | да | [ссылка](https://pmc.ncbi.nlm.nih.gov/articles/PMC5856500) |
| How (In)accurate Are Demand Forecasts (статья) | Flyvbjerg и др., JAPA | 2005 | да, аннотация | [ссылка](https://arxiv.org/abs/1303.6654) |
| Government Soft Landings, Executive Summary (политика) | Cabinet Office | 2013 | да, архив | [ссылка](https://web.archive.org/web/2023id_/https://www.cdbb.cam.ac.uk/system/files/documents/GovernmentSoftLandingsExecutiveSummary.pdf) |
| Building Performance Evaluation, non-domestic (исследование) | Innovate UK | 2016 | да | [ссылка](https://www.ukri.org/wp-content/uploads/2021/12/IUK-061221-NonDomesticBuildingPerformanceSummary2016.pdf) |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | аудит схем | создано | 37 источников, 34 открыты; 108 цитат сверены со скачанными текстами |
