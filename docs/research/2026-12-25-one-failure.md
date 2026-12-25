# ПВ-071. One failure must not stop a system people live in (Одна поломка не останавливает)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-071 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | before the station or the city gets its final form, not later than 2027-03-25 |
| Kept by | the audit of the schemes (branch `claude/2026-12-25-schemes-audit`) |
| Domain | process (процесс) |
| Also | play (игра), look (облик) |
| Links | [the rules under the measure](../design/schemes-audit/rules.md) (rule ПР-4 takes its standard from here); [WORLD](../rules/world.md) (the world does not stop for the player) |

---

Пометки: ✔ страница открыта, цитата с неё; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше мнение.
«Требует» значит обязательную норму, «советует» значит рекомендацию. Английские цитаты сверены программой со скачанными текстами:
из 79 дословно нашлись 76, две составлены из строк списка и таблицы, и это сказано рядом, одна разорвана переносом строки в файле.

## Вопрос

Правило города ОГ-6 говорит: одна поломка замедляет, но не останавливает. Число к нему, ждать до 5 минут у 95 %, назначил
агент. Проверяем, как это устроено в настоящей инженерии: что считать одной поломкой, как разносят запасной путь, что обязано
работать после, через сколько секунд и на сколько часов.

## Вывод в одну строку

Для станции и города берём правило «убираем место со всем, что в нём, и сверяем список того, что обязано жить», а не «убираем
одну деталь», чтобы запас не лежал рядом с основным, ценой более длинных труб и второй дороги **[вывод]**.

## Сводка

1. **Один отказ это событие со всеми последствиями, а не сломанная деталь.** Так пишут и США для своих атомных станций, и
   МАГАТЭ. Пожар, который сжёг две копии рядом, это один отказ.
2. **Запас рядом с основным запасом не считается.** NASA говорит прямо: запасного мало, если оба кабеля идут в одном коробе.
   Для атомных станций США нужна стена на 3 часа огня, либо больше 6 метров пустого места с датчиками и тушением.
3. **Сначала пишут список, что обязано жить.** У пассажирских судов он поимённый: 14 систем и 8 услуг для людей, туалет, вода,
   еда, врач, укрытие, тепло, свет, воздух.
4. **Урезанный режим тоже число.** Вода большого города в России: не ниже 70 % до 3 суток, полный перерыв не дольше 10 минут.
5. **Запасное питание это два числа:** через сколько секунд и на сколько часов. Жизнеобеспечение от 0,5 до 15 секунд, судно
   45 секунд и 36 часов.
6. **Переключать должно само.** У Хитроу было три ввода, любых двух хватало, но руками их переключали 10–12 часов.
7. **Нормы не обещают свет каждому.** Те, кто висел на сломанном куске, могут остаться без него. Останавливаться не должно
   остальное.
8. **Нормы «ждать до 5 минут» мы не нашли.** Она остаётся нашей догадкой **[вывод]**.

## Разборы

### 1. Что считается одним отказом

- **АЭС США, закон (федеральные правила), действует.** Несколько поломок от одного события считаются одним отказом. ✔ «Multiple failures resulting from a single occurrence are considered to be a single failure.» [10 CFR 50, Appendix A](https://www.law.cornell.edu/cfr/text/10/appendix-A_to_part_50)
- **Там же: проверяют и «живые» части (насос, клапан), и «пассивные» (труба, кабель, шина).** Система годна, если ни отказ активной, ни отказ пассивной части не лишает её функции. ✔ «neither (1) a single failure of any active component … nor (2) a single failure of a passive component … results in a loss of the capability of the system to perform its safety functions» [там же](https://www.law.cornell.edu/cfr/text/10/appendix-A_to_part_50)
  - Граница: для пассивных частей жидкостных систем условия, по самому тексту, «are under development»; для электрических отказ пассивной части учитывают.
- **Что после него обязано работать (АЭС США).** Питание: своё питание площадки должно выдержать один отказ, а сеть приходит по двум физически независимым линиям. ✔ «two physically independent circuits (not necessarily on separate rights of way)». Но общая распределительная площадка разрешена: ✔ «A switchyard common to both circuits is acceptable.» [Критерий 17](https://www.law.cornell.edu/cfr/text/10/appendix-A_to_part_50)
- **МАГАТЭ SSR-2/1 (Rev. 1), 2016, международный стандарт безопасности.** Требование 25: критерий применяют к каждой группе безопасности. ✔ «A single failure is a failure that results in the loss of capability of a system or component to perform its intended safety function(s) and any consequential failure(s) that result from it.» [SSR-2/1](https://www-pub.iaea.org/MTCD/Publications/PDF/Pub1715web-46541668.pdf)
  - Ложное срабатывание тоже отказ: ✔ «Spurious action shall be considered to be one mode of failure».
  - Пассивную часть можно не учитывать, только если доказано, что отказ «very unlikely» (п. 5.40).
- **Электросети ЕС, закон (регламент), 2017.** N-1: то, что осталось в работе, держит новую ситуацию в пределах безопасности. ✔ «the elements remaining in operation within a TSO's control area after occurrence of a contingency are capable of accommodating the new operational situation without violating operational security limits» [Регламент (ЕС) 2017/1485, ст. 3(14)](https://www.legislation.gov.uk/eur/2017/1485/adopted/data.htm)
  - Несколько отказов с общей причиной там выделены отдельно: ✔ «'exceptional contingency' means the simultaneous occurrence of multiple contingencies with a common cause». Их вносят в список проверок, если погода или режим делают их заметно вероятнее или если последствия велики (ст. 33).
  - После отказа сеть надо вернуть к норме «as soon as possible» (ст. 35(3)): система снова должна быть готова к следующему отказу. Срока в часах нет.
  - Исключение: ✔ «shall not be required to comply with the (N-1) criterion as long as there are only local consequences» (ст. 35(5)), если страна не решила иначе.
  - Граница: открыта редакция «как принято», поправки 2021 года в ней не учтены.
- **Электросети Северной Америки, обязательный стандарт NERC TPL-001-5.1, в силе с 1.07.2023.** Событие P1 («Single Contingency»): потеря одного: генератора, линии, трансформатора, шунта или полюса постоянного тока. ✔ «The System shall remain stable. Cascading and uncontrolled islanding shall not occur.» [TPL-001-5.1](https://www.nerc.com/globalassets/standards/reliability-standards/tpl/tpl-001-5.1.pdf)
  - Отключать посторонних потребителей при P1 нельзя, кроме оговорённых случаев (сноска 12), и там не больше 75 МВт: ✔ «In no case can the planned Non-Consequential Load Loss under footnote 12 exceed 75 MW».
  - Потеря тех, кто висит на отказавшем элементе, допустима: ✔ «Consequential Load Loss … is acceptable as a consequence of any event excluding P0».
  - Две линии на общих опорах считаются одним событием (P7, «Common Structure»), если общий участок длиннее 1 мили.
- **Пилотируемый космос, NASA.** Обязательная процедура NPR 8705.2C (2017, с изменением 2) требует обосновать уровень стойкости к отказам, а саму норму держит в стандарте NASA-STD-8719.29. ✔ «paragraphs 4.3.1 and 4.3.2 of NASA-STD-8719.29, which require the crewed space system to be failure tolerant» [NPR 8705.2C](https://nodis3.gsfc.nasa.gov/npg_img/N_PR_8705_002C_/N_PR_8705_002C_.pdf)
  - Минимум: выдержать один отказ без катастрофы. ✔ «The space system shall provide at least single failure tolerance to catastrophic events» [NASA-STD-8719.29, 2023](https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/NASA-STD-871929-Baseline.pdf)
  - Аварийные средства (огнетушитель, маска, скафандр) в счёт не идут: ✔ «without the use of emergency equipment and systems» (4.3.2).
  - Исключены корпус, стенки баков и трубы под давлением: их берут запасом прочности и контролем (4.3.1.1).
  - Граница: файл на сайте NASA подписан как утверждённый (Baseline, 2023-12-12), но на страницах остались пометки «DRAFT».

### 2. Почему две копии в одном месте считаются одной

- **NASA, пояснение к 4.3.1.** ✔ «Redundancy alone does not meet the intent of this requirement.» Пример там же: разные по устройству запасы, чьё питание идёт в одном коробе, не переживут обрыв короба. ✔ «dissimilar redundancy where the power for all redundant capability was routed through a common conduit would not survive a failure where the conduit was severed» [NASA-STD-8719.29](https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/NASA-STD-871929-Baseline.pdf)
- **МАГАТЭ, требования 21 и 24.** Против общей причины четыре средства: разное устройство, запас, физическое разнесение, независимость. ✔ «the concepts of diversity, redundancy, physical separation and functional independence have to be applied to achieve the necessary reliability» [SSR-2/1](https://www-pub.iaea.org/MTCD/Publications/PDF/Pub1715web-46541668.pdf)
- **Насколько это съедает запас: учебный пример NRC (учебный материал, не норма).** У насосов высокого давления 10 отказов из 47 были от общей причины, доля 0,21. Без общей причины два насоса дали бы 9·10⁻⁶ на запуск. ✔ «Defeat redundancy and/or diversity»; «10 CCF ÷ 47 total failures» [NRC, Module H](https://www.nrc.gov/docs/ML1216/ML12160A320.pdf)
  - С общей причиной там же получается 6·10⁻⁴: примерно в 70 раз хуже (пересчёт).
- **Лёгкий рельс Valley Metro, США, нормы проектирования заказчика, 2020.** ✔ «Redundant paths shall not contain a common predominant failure mode.» [Design Criteria Manual](https://drupal-space.nyc3.cdn.digitaloceanspaces.com/s3fs-public/uploads/event-resources/valley_metro_design_criteria_may_2020_0.pdf)

### 3. Разнесение запаса и основного пути

- **АЭС США, 10 CFR 50 Appendix R, III.G, закон.** Если обе линии в одной пожарной зоне (вне защитной оболочки реактора), одно из трёх: ✔ «a fire barrier having a 3-hour rating»; ✔ «a horizontal distance of more than 20 feet with no intervening combustible or fire hazards» плюс датчики и автоматическое тушение; ✔ «a fire barrier having a 1-hour rating» плюс датчики и тушение. [Appendix R](https://www.law.cornell.edu/cfr/text/10/appendix-R_to_part_50)
  - Одна линия для горячего останова обязана остаться целой: «free of fire damage». Системы холодного останова разрешено чинить: ✔ «can be repaired within 72 hours». Переносной свет на пути к ним: батарея не меньше 8 ч.
  - 20 футов: это около 6,1 м (пересчёт). Расстояние одно, без тушения, вне оболочки не засчитывается.
- **Суда, аварийный генератор стоит отдельно.** Три документа говорят одно:
  - США, закон, 46 CFR 112.05-5: выше верхней сплошной палубы, вне машинной шахты, и отсек не граничит с машинным. ✔ «No compartment that has an emergency power source or its vital components may adjoin a Category A machinery space or those spaces containing the main source of electrical power» [46 CFR 112.05-5](https://www.law.cornell.edu/cfr/text/46/112.05-5)
  - ЕС, директива 2009/45/EC, внутренние рейсы: ✔ «shall not be contiguous to the boundaries of machinery spaces of category A» [приложение I](https://www.legislation.gov.uk/eudr/2009/45/annex/I/adopted?view=plain)
  - ИМО, резолюция A.325(IX), 1975, рекомендация (не конвенция): выше верхней сплошной палубы, с выходом на открытую палубу, «as far as practicable» не вплотную. [A.325(IX)](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/AssemblyDocuments/A.325(9).pdf) ✔
- **Аэродромы ЕС, спецификации EASA CS-ADR-DSN, 2025, рекомендательный тон (should).** ✔ «such supplies should be physically and electrically separate» (S.885). Второй ввод: от другой подстанции и по другой трассе, ✔ «from a substation other than the normal substation through a transmission line following a route different from the normal power supply route» [CS-ADR-DSN Issue 7](https://www.easa.europa.eu/en/downloads/141978/en)
- **Больницы Англии, HTM 06-01, 2017, руководство (советует).** Крупной больнице (больше 2 МВА) два ввода, по возможности от разных подстанций и частей сети. ✔ «with independent cable routes to the healthcare site's substations» [HTM 06-01](https://www.england.nhs.uk/wp-content/uploads/2021/05/Health_tech_memo_0601.pdf)
- **Подстанции National Grid, внутренний стандарт (Британия), порядок средств от лучшего к худшему:** расстояние, огнестойкая стена, водяное тушение. С 2024 года тушение вместо первых двух для новых площадок только как исключение. Новый трансформатор поставили примерно в 30 м от старых. ✔ «this physical separation providing a fire damage zone around SGT2» [Отчёт NESO, п. 7.11–7.14, копия](https://www.perisic.com/blog/sanfoh/wp-content/uploads/2025/07/NESO-North-Hyde-Review-Final-Report-1.pdf)
- **Лёгкий рельс Valley Metro.** Соседние тяговые подстанции питаются от разных подстанций города. ✔ «The feeders for adjacent substations are to be from different utility substations»; один ввод кормит не больше двух тяговых, и не соседних. [Design Criteria Manual, гл. 10](https://drupal-space.nyc3.cdn.digitaloceanspaces.com/s3fs-public/uploads/event-resources/valley_metro_design_criteria_may_2020_0.pdf)
- **Железнодорожные тоннели ЕС, TSI 1303/2014, закон.** Соседняя труба как безопасное место: ✔ «Cross-passages shall be provided at least every 500 m»; иначе выходы наружу «at least every 1 000 m». [TSI SRT](https://www.legislation.gov.uk/eur/2014/1303/annex/adopted?view=plain)
- **Автотоннели ЕС, директива 2004/54/EC, закон.** Между аварийными выходами не больше 500 м, проезд для спасателей между трубами не реже 1 500 м. Кабели: ✔ «a local failure, such as one due to a fire, does not affect unimpaired circuits» [приложение I](https://www.legislation.gov.uk/eudr/2004/54/annex/I/adopted?view=plain)
- **Тоннель под Ла-Маншем, как устроен (отчёт BEA-TT и RAIB, 2010).** Две путевые трубы и служебная между ними, проходы примерно через 375 м, два съезда делят каждую трубу на 3 участка. Служебную держат под большим давлением, чтобы не пустить дым. ✔ «Approximately every 375 metres, cross-passages (CP) connect the service tunnel to the rail tunnels.» [Отчёт](https://assets.publishing.service.gov.uk/media/547c900c40f0b60244000185/101122_ReportET2010_eurotunnel_eng.pdf)
  - Там же пример скрытой общей точки: две «независимые» петли связи лежат в одной оболочке. ✔ «The two fibre optic loops are independent, although they are physically installed in the same cable sheath in the service tunnel.»

### 4. Пассажирские суда: «безопасный возврат в порт» (SOLAS)

Источник текста: [резолюция ИМО MSC.216(82), 2006](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/MSCResolutions/MSC.216(82).pdf), поправка к конвенции, обязательна. Для судов, построенных с 1.07.2010, длиной от 120 м или с тремя и более главными вертикальными зонами. ✔

- **Порог аварии.** Пожар: теряется помещение до ближайших перегородок класса A, если в нём есть тушение; если нет, ещё и соседние помещения. Вода: ✔ «flooding of any single watertight compartment» (II-1/8-1).
- **Должны работать 14 пунктов (II-2/21.4):** ход, руль, навигация, топливо, связь внутри, связь наружу, пожарная магистраль, стационарное тушение, датчики огня и дыма, осушение и балласт, водонепроницаемые двери, всё для безопасных зон, датчики затопления, прочее по решению флага. ✔ «the ship shall be capable of returning to port while providing a safe area»
- **Безопасная зона даёт всем (II-2/21.5):** ✔ «sanitation; water; food; alternate space for medical care; shelter from the weather; means of preventing heat stress and hypothermia; light; and ventilation» (восемь пунктов списка собраны в строку).
- **На сколько.** В правиле числа часов нет: на весь путь до порта. Отдельно, если авария больше порога и потеряна целая зона, 6 систем для эвакуации (пожарная магистраль, связь внутри и наружу, откачка, свет, указатели) держатся ✔ «at least 3 h» (II-2/22).

Числа для зон: [циркуляр MSC.1/Circ.1369, 2010](https://www.traficom.fi/files/media/regulation/22632-MSC_1-Circ_1369_-_Tulkinta_SOLAS_II-18-1%2C_II-2-21_ja_II-2-22_SRTP.pdf), толкование (should), не закон. ✔

| Услуга | Число | Слова документа |
|---|---|---|
| Место | 2 м² на человека, если путь дольше 12 ч; 1 м², если короче | «longer than 12 h a minimum space of 2 m² per person» |
| Туалет | 1 на 50 человек | «one toilet for every 50 persons or fraction» |
| Питьевая вода | 3 л на человека в сутки, готовка и гигиена сверх | «3 litres per person per day drinking water» |
| Еда | любая, в том числе сухая; хранить в разных местах | «Storage of food should be distributed as necessary» |
| Врач | второе место в другой пожарной зоне, с основным и аварийным питанием | «be in a different Fire Zone» |
| Температура | 10–30 °C | «in the range of 10 to 30°» |
| Воздух | 4,5 м³/ч на человека | «a minimum of 4.5 m³/h per person» |
| Ход | 6 узлов против ветра 8 баллов | «A minimum speed of 6 knots while heading into Beaufort 8» |

- Польский регистр (PRS, 90/P, 2022, обязательные правила класса) повторяет эти числа со ссылкой на циркуляр. ✔ [Publication 90/P](https://prs.pl/wp-content/uploads/2024/04/p90p_en.pdf)

### 5. Аварийное питание: секунды и часы

- **Больницы США.** NFPA 110: норма, обязательна там, где её принял закон. Type: за сколько секунд вернуть питание; Class: сколько часов без дозаправки; Level 1: отказ грозит жизни. NFPA 99 требует для больниц Type 10, Class X, Level 1. Сами NFPA не открыты, пересказ инженерных статей. ✔ «A Type 10 means that power must be restored within 10 seconds» [Caterpillar о NFPA 110-2016](https://www.cat.com/en_US/by-industry/electric-power/Articles/ep-news/ep-news-nfpa-110-2016-design-considerations.html)
  - Часы для Class X норма не задаёт. Практика: ✔ «usually between 48 and 96 hours» [Consulting-Specifying Engineer](https://www.csemag.com/role-of-nfpa-110-and-interaction-with-other-codes/)
  - Генератор Level 1 в своей комнате с огнестойкостью 2 часа, без постороннего оборудования (обе статьи).
- **Больницы США, федеральные правила 42 CFR 482.15.** План обязан обеспечить людям еду, воду, лекарства, температуру, свет, пожарную защиту и канализацию, уходят они или остаются. ✔ «The provision of subsistence needs for staff and patients, whether they evacuate or shelter in place». Числа часов нет. [42 CFR 482.15](https://www.ecfr.gov/api/renderer/v1/content/enhanced/2026-12-01/title-42?part=482&section=482.15)
- **Больницы Англии, HTM 06-01, 2017, руководство.** Клиническое оборудование: перерыв до 15 с; где обрыв угрожает жизни: ✔ «must be available within 0.5 s or as a no-break supply». Топливо: бак у генератора не больше чем на 10 ч (или 750 л) и главный запас ✔ «200 h full-load running for each standby generator set». [HTM 06-01](https://www.england.nhs.uk/wp-content/uploads/2021/05/Health_tech_memo_0601.pdf)
  - Там же определение: ✔ «Single point of failure: a connection point (other than a point of use) where any upstream single fault will cause the loss of supply to the downstream parts of the distribution.»
- **Пассажирские суда.** Генератор берёт нагрузку не позже 45 с: ✔ «in no more than 45 seconds after failure of the normal source of power» [46 CFR 112.25-10, США, закон](https://www.law.cornell.edu/cfr/text/46/112.25-10). Срок работы на международном рейсе 36 ч: ✔ «36 hours» [46 CFR 112.05-5](https://www.law.cornell.edu/cfr/text/46/112.05-5). Те же 45 с и 36 ч стоят в [рекомендации ИМО 1975 года](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/AssemblyDocuments/A.325(9).pdf) ✔.
  - Внутренние рейсы ЕС, срок короче: ✔ «12 hours for class B ships … 6 hours for class C … 3 hours for class D»; пока генератор не взял нагрузку, полчаса держит батарея. [Директива 2009/45/EC](https://www.legislation.gov.uk/eudr/2009/45/annex/I/adopted?view=plain)
- **Аэродромы ЕС, EASA, таблица S-1.** Точный заход категории II/III: порог, конец и осевая полосы, зона касания, стоп-линии и ближние 300 м огней подхода 1 с; боковые огни полосы, остальной подход 15 с. Категория I: 15 с. ✔ «Runway centre line 1 second»; «Runway edge 15 seconds» [CS-ADR-DSN Issue 7](https://www.easa.europa.eu/en/downloads/141978/en)
- **Центры данных, Uptime Institute, частный стандарт.** Tier III: любую часть можно выключить для ремонта без остановки. Tier IV: любой отказ части или пути не доходит до серверов. ✔ «when individual equipment failures or distribution path interruptions occur, the effects of the events are stopped short of the IT operations» [Uptime Institute Journal](https://journal.uptimeinstitute.com/explaining-uptime-institutes-tier-classification-system/)
  - Топливо 12 ч для нагрузки N на всех уровнях: видел только в таблице оператора, не в стандарте. ✔ «Minimum of 12 hours of generator fuel» (ячейка таблицы) [Flexential](https://flexential.com/resources/data-sheet/data-center-tier-comparison-chart)
  - Проценты доступности в такой таблице не от Uptime: ✔ «The current Tier Standard of Topology does not assign availability predictions to Tier levels.»

### 6. Вода и воздух

- **Город, Россия, СП 31.13330.2021, свод правил, п. 7.4.** Больше 50 тыс. жителей: первая категория. ✔ «Допускается снижение подачи воды на хозяйственно-питьевые нужды не более 30% расчетного расхода … длительность снижения подачи не должна превышать 3 сут. Перерыв … не более чем на 10 мин.» [СП 31.13330.2021, копия](https://meganorm.ru/mega_doc/norm/klassifikator/0/sp_31_13330_2021_svod_pravil_vodosnabzhenie_naruzhnye_seti_i.html)
  - 5–50 тыс.: те же 30%, до 10 суток, перерыв до 6 ч. Меньше 5 тыс.: до 15 суток, перерыв до 24 ч.
  - При отключении одного водовода из двух и более подача падает не больше чем на 30% (п. 11.2). Всасывающих линий к насосной не меньше двух (п. 10.6).
  - Для расчёта пожара аварию водовода одновременно не учитывают (примечание к п. 7.9): два события сразу не берут.
- **Город, США и Онтарио, Ten States Standards, 2022, рекомендуемый стандарт штатов.** Насосов не меньше двух; при любом выключенном остальные дают максимум. ✔ «With any pump out of service, the remaining pump or pumps shall be capable of providing the maximum pumping system demand» (6.3). Своё питание на средние сутки (2.6). Запас воды, если сеть не тушит пожары, не меньше суток: ✔ «equal to the average daily consumption» (7.1.1); с тушением больше. [Ten States Standards](https://health.ny.gov/environmental/water/drinking/regulations/docs/2022_recommended_standards.pdf)
- **Больницы Англии, HTM 04-01 часть A, руководство.** ✔ «a nominal 12 hours' on-site storage is recommended», если подача не особенно уязвима; объём взвешивают против риска бактерий в стоячей воде. [HTM 04-01](https://www.england.nhs.uk/wp-content/uploads/2021/05/DH_HTM_0401_PART_A_acc.pdf)
- **Англия, когда труба не работает.** Закон обязывает компанию дать минимум другим путём, но числа в самой директиве нет. ✔ «in the event of an unavoidable failure of piped water supply, ensure that such minimum supply is provided by alternative means» [SEMD Direction 2022](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/1057909/water-security-emergency-measures-direction-feb2022.pdf). Число 10 л на человека в сутки в первые 24 часа ○ [Ofwat](https://ofwat.gov.uk/households/supply-and-standards/supply-interruptions/); 20 л после пяти суток ○ [Southern Water](https://www.southernwater.co.uk/help-and-support/what-happens-when-theres-an-incident).
- **МКС, воздух (доклады NASA на ICES, не требования).** Старые установки удаления CO₂ в двух разных модулях держат в запасе после прихода новых. ✔ «Both the Lab and Node 3 CDRAs will remain operational and spared in order to retain redundancy» [ICES-2024-316](https://ntrs.nasa.gov/api/citations/20240005176/downloads/ICES_2024_316_Final.pdf)
  - Скрытая зависимость: в Node 3 отказ кондиционера останавливает и очистку воздуха, ✔ «since there is not a secondary direct source of airflow». На крайний случай есть поглотители LiOH с переносным вентилятором. Воду же даёт любой из 5 осушителей. [ICES-2025-125](https://ntrs.nasa.gov/api/citations/20250003953/downloads/ICES-2025-125%20Final_Rev%20C.pdf)

### 7. Случаи: одна точка остановила всё

**Хитроу, 20–21 марта 2025.** Отчёт NESO, 30 июня 2025. Сайт NESO машину не пустил (403), читал [копию PDF на стороннем сайте](https://www.perisic.com/blog/sanfoh/wp-content/uploads/2025/07/NESO-North-Hyde-Review-Final-Report-1.pdf); два главных места сверены с [ответом правительства](https://assets.publishing.service.gov.uk/media/691b47e25a253e2c40d7062c/neso-north-hyde-report-government-response.pdf). ✔
- В 23:21 загорелся один трансформатор; второй, резервный, включился сам. Через 28 минут огонь повредил соседний, и защита отключила оба оставшихся. Без света 71 655 потребителей.
- Чего не хватило на подстанции: ✔ «standards for fire controls at substation sites prioritise distance and physical barriers between oil-filled equipment, neither of these measures were in place» (ответ правительства). Площадка 1968 года, старше этих стандартов.
- Чего не хватило в аэропорту: три независимых ввода, ✔ «Any two out of the supply points have enough capacity to supply Heathrow Airport peak demand», но ✔ «relied on manual switching», план переключения 10–12 ч.
- Время: ввод пропал в 23:49, терминалы запитаны к 10:56, вся сеть к 14:23, то есть 11 ч 07 мин и 14 ч 34 мин (пересчёт). Огни полос держали свои генераторы: посадка была возможна, а аэропорт закрыт, потому что встали терминалы и общие системы.
- Предупреждение было: высокую влажность нашли в июле 2018 года и не устранили.

**Carnival Triumph, 10 февраля 2013.** [Совместный отчёт Багам и США, 2014](https://www.bahamasmaritime.com/wp-content/uploads/2020/10/BMA-Investigation-Report-Fire-onboard-the-Carnival-Triumph.pdf). ✔
- Лопнул шланг топлива у двигателя № 6. Кабели от переднего отделения шли к щиту над двигателями № 5 и 6. ✔ «the vessel's design that routed the entire power distribution through a single and potentially hazardous location»
- Аварийный генератор 800 кВт на 11-й палубе работал, но тоже ломался: ✔ «only revealed by the prolonged operation of the system» (текло топливо, регулятор, охлаждение). Туалеты не работали, людям раздали пакеты.
- Как исправили: кабели генераторов 1, 2 и 3 развели по трём разным трассам, добавили генератор 1,825 МВт.
- Судно построено по нормам: «built in compliance» с SOLAS 1974. Старое, под правило возврата в порт (с 2010 года) не попадало (вывод из дат).

**Фукусима-1, 11 марта 2011.** [Отчёт миссии МАГАТЭ, 2011](https://www-pub.iaea.org/MTCD/meetings/PDFplus/2011/cn200/documentation/cn200_Final-Fukushima-Mission_Report.pdf). ✔
- Было 13 аварийных дизелей, ✔ «most of them are located in the lower part of the turbine building (B1F)». Защита рассчитана на волну 5,7 м, пришла больше 14 м. Остался один дизель, 6B: с воздушным охлаждением и защищённый от воды.
- Урок 9: ✔ «adequate diversity (as well as redundancy and physical separation) for essential safety functions».

**Аэропорт Атланты, 17 декабря 2017.** [Заявление Georgia Power](https://www.aviationpros.com/airport-business/airport-infrastructure-operations/press-release/12387211/georgia-power-power-restored-for-all-essential-activities-at-hartsfield-jackson-international-airport) (заявление компании, не расследование). ✔ «This fire was located adjacent to redundant circuit cables and switching mechanisms serving the airport and those cables were damaged, resulting in the outage and loss of redundant service methods.» Длилось около 11 ч ○ [Utility Dive](https://www.utilitydive.com/news/11-hour-power-outage-at-atlanta-airport-grounds-thousands-of-flights/513273).

### 8. Урезанный режим: сколько должно остаться

- **Электричество, Британия, EREC P2** (правило отрасли, обязательное по лицензии), пересказ в отчёте NESO, E.25. Узел 60–300 МВт. Первый отказ: ✔ «minus up to 20MW should be restored immediately, and all demand should be restored within 3 hours». Второй отказ (если больше 100 МВт): за 3 ч вернуть меньшее из двух, всё без 100 МВт или треть; на остальное срока нет. [Копия отчёта](https://www.perisic.com/blog/sanfoh/wp-content/uploads/2025/07/NESO-North-Hyde-Review-Final-Report-1.pdf)
- **Лёгкий рельс Valley Metro, США, 2020, нормы заказчика (shall).** Закрыт один путь: съезды так часто, чтобы по одному пути держать обычное дневное (не пиковое) расписание. ✔ «The distance between crossovers shall be between 1.0 to 1.5 miles» (1,6–2,4 км, пересчёт). Выключена каждая вторая тяговая подстанция, но не две соседние: движение идёт в час пик; если рейс из конца в конец дольше больше чем на 5 минут, считать заново. План замены (автобусы) развернуть ✔ «in no more than 30 minutes». [Design Criteria Manual](https://drupal-space.nyc3.cdn.digitaloceanspaces.com/s3fs-public/uploads/event-resources/valley_metro_design_criteria_may_2020_0.pdf)
- **Метро Чикаго, измерено, научная статья (препринт, 2022).** Закрыт один путь: интервал вырос с 7 до 17 минут, ✔ «indicating a 58.8% reduction in service frequency»; в другую сторону с 8 до 12 минут (−33,3%). Однопутное движение наладили через 49 минут. [arXiv 2201.01229](https://arxiv.org/pdf/2201.01229)
- **Тоннель под Ла-Маншем после пожара 2008 года.** Закрыт полностью на 2 дня, потом открывали по частям: сначала целая труба, потом два целых участка из трёх в повреждённой. Без съездов это было бы невозможно (вывод). Процент пропускной способности не назван. ✔ «completely closed for two days after which services were restored progressively» [Отчёт по безопасности 2009](https://www.era.europa.eu/sites/default/files/reports/ChannelTunnelASR2009.pdf)
- **Аэропорт Сан-Франциско, 2026, новость AP.** Закрыты две полосы из четырёх и изменено правило посадки: приём с 54 до 36 самолётов в час; на полосы приходится 9 из 18 потерянных. Около 25% прилётов с задержкой от 30 минут. ✔ «will go from 54 plane arrivals an hour to 36 arrivals» [WTOP/AP](https://wtop.com/national/2026/03/faa-reduces-sfo-arrivals-setting-up-delays-amid-runway-work-and-safety-concerns/) Это случай, а не норма.

## Сравнение

### Один отказ

| Где | Статус | Что считается одним отказом | Что должно работать после |
|---|---|---|---|
| АЭС США, 10 CFR 50 App. A | закон | одно событие со всеми поломками от него | функция безопасности целиком |
| МАГАТЭ SSR-2/1 | межд. стандарт | отказ и всё, что он повлёк, плюс ложное срабатывание | каждая группа безопасности |
| Сети ЕС, 2017/1485 | закон | потеря одного элемента; общая причина отдельным списком | сеть в пределах безопасности; местные потери допустимы |
| Сети США, TPL-001-5.1 | обязат. стандарт | один генератор, линия, трансформатор; общие опоры длиннее 1 мили | устойчивость без каскада; посторонних не отключать (исключение до 75 МВт) |
| NASA-STD-8719.29 | стандарт NASA | один отказ; короб с двумя запасами внутри один | нет катастрофы, аварийные средства не в счёт |
| Суда, SOLAS II-2/21, II-1/8-1 | конвенция | одно помещение (или с соседними) от огня; один отсек от воды | 14 пунктов и 8 услуг людям |

### Разнесение

| Где | Требует или советует | Мера |
|---|---|---|
| АЭС США | требует | стена 3 ч; или больше 20 футов и тушение; или оболочка 1 ч и тушение |
| Суда США, ЕС | требует | аварийный генератор выше, не вплотную к машинному |
| Ж/д тоннели ЕС | требует | проход в соседнюю трубу каждые 500 м или выход каждые 1 000 м |
| Автотоннели ЕС | требует | выходы до 500 м, проезд между трубами до 1 500 м |
| Ла-Манш | как построено | около 375 м |
| Аэродромы EASA, больницы Англии | советует | другая подстанция, другая трасса |
| National Grid | внутренний стандарт | сначала расстояние (в примере 30 м), потом стена, потом тушение |

### Резервное питание

| Где | Через сколько | На сколько | Статус |
|---|---|---|---|
| Больница США | 10 с | норма не задаёт; практика 48–96 ч | норма NFPA (по пересказу) |
| Больница Англии | 15 с; жизнь 0,5 с или без перерыва | 200 ч топлива на генератор | руководство |
| Пассажирское судно, межд. рейс | 45 с | 36 ч | закон США; те же числа у ИМО 1975 |
| Судно ЕС, внутренний рейс | до генератора батарея 0,5 ч | 12, 6 или 3 ч по классу | закон ЕС |
| Огни полосы, кат. II/III | 1 с главные, 15 с прочие | не указано | EASA, should |
| АЭС США, свет у оборудования | не указано | 8 ч | закон |
| Центр данных | не нашёл | 12 ч | по таблице оператора |
| Эвакуация с судна | не указано | 3 ч | SOLAS |

### Вода

| Где | Норма | Время |
|---|---|---|
| Город больше 50 тыс., Россия | не ниже 70% | до 3 сут; полный перерыв до 10 мин |
| Город 5–50 тыс., Россия | не ниже 70% | до 10 сут; перерыв до 6 ч |
| Город, США, Ten States | 100% максимума без одного насоса | запас на средние сутки |
| Больница Англии | вода на площадке | около 12 ч |
| Судно, безопасная зона | 3 л на человека в сутки, только питьё | весь путь до порта |
| Англия, труба не работает | 10 л, позже 20 л на человека в сутки ○ | с первых 24 ч, 20 л после 5 сут ○ |

### Урезанный режим

| Где | Сколько остаётся | За сколько |
|---|---|---|
| Сеть 60–300 МВт, Британия | всё минус 20 МВт | сразу; всё за 3 ч |
| Лёгкий рельс, один путь | дневное непиковое расписание | план за 30 мин |
| Метро Чикаго, один путь (измерено) | 41% частоты в одну сторону, 67% в другую (пересчёт) | наладили за 49 мин |
| Сан-Франциско, минус две полосы (случай) | 45 из 54 прилётов только из-за полос, 83% (пересчёт) | 6 месяцев |

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| Убираем **место целиком**: отсек, секцию, зал, а не одну трубу | иначе проверка не видит двух ниток в одном коробе | 10 CFR 50, МАГАТЭ, SOLAS | ПР-4, вопрос СХ-5 | предложено |
| Основная и запасная нитка **не проходят через один отсек**; если иначе нельзя, между ними стена и тушение | два пути рядом это один путь | Appendix R, NASA, Triumph, Атланта | ПР-4; находка С-3 станции | предложено |
| **Список, что обязано жить:** 8 услуг людям, поимённо | «ничего не остановилось» без списка не проверить | SOLAS II-2/21 | ПР-3, ПР-4; СХ-5, СХ-9 | предложено |
| **Урезанный режим числом:** вода от 70 % до 3 суток; дорога по одному пути держит обычное, не пиковое расписание | видно, насколько хуже и надолго ли | СП 31.13330, Valley Metro | стандарт ПР-4 | предложено |
| **Питание двумя числами:** жизнь до 15 секунд, остальное до 45; часов столько, сколько едет ремонт | без часов батарея ничего не обещает | HTM 06-01, 46 CFR 112 | стандарт ПР-4 | предложено |
| **Кто и как переключает,** и за сколько | запас, который включают полдня, не запас | Хитроу | СХ-8, лист «если сломалось» | предложено |
| **Маска и скафандр в счёт запаса не идут** | это спасение людей, а не работа системы | NASA-STD-8719.29 | ПР-4 | предложено |
| В длинной трубе **проход в соседнюю каждые 325–500 м** | до безопасного места доходят пешком | TSI SRT, Ла-Манш | станция, местная линия города | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Обещание «у каждого всё работает» | такого не обещает ни одна из найденных норм; воздух да, свет в сломанной секции нет **[вывод]** | NERC, ЕС |
| 20 футов как готовое число | оно для атомной станции и только вместе с тушением; у нас мера «другой отсек» **[вывод]** | Appendix R |
| Проверку двух бед сразу | нормы берут одну; двойную считаем только для людей без воздуха **[вывод]** | СП 31.13330, примечание к п. 7.9 |
| Числа NFPA и Uptime как норму | сами стандарты не открыты, только пересказ | статьи |

## Идеи для видения

- Урезанный режим это готовая работа игрока: видно, чего не хватает, сколько осталось и кто ждёт **[вывод]**.
- Случай «Триумфа» хорош как история места: два машинных зала, а кабели обоих шли над одним двигателем **[вывод]**.

## Открытые вопросы

- [ ] Сколько причалов порта обязано остаться после поломки: нормы нет, число назначаем сами.

**Чего не нашли**

- **Текст SOLAS II-1/42 в действующей редакции.** Открыты закон США, директива ЕС и рекомендация ИМО 1975 года, где 45 с и 36 ч есть. В SOLAS они, скорее всего, те же, но сам текст я не видел.
- **NFPA 110 и NFPA 99, стандарт Uptime, МЭК 60364-7-710.** Тексты платные или по регистрации; NFPA и 12 часов Uptime взяты из пересказов. Требование делить топливо и пути по отсекам (Tier IV) не подтвердил.
- **Норма для порта: сколько причалов или какой процент должен остаться.** Не нашёл ни одного документа.
- **Общая норма для метро или аэропорта.** Международного числа «столько-то процентов при закрытой линии или полосе» не нашёл. Есть нормы отдельных заказчиков и измеренные случаи. Отчёты CAA (CAP 1515, 2017) говорят о задержках, но такой нормы там не увидел (искал по словам, целиком не читал).
- **Запас воды и кислорода на МКС в сутках и официальное требование к запасу систем.** На открытых страницах числа нет.
- **Пожар на АЭС Браунс-Ферри 1975 года**, из-за которого, как обычно пишут, появился Appendix R: страница NRC открылась только в части без чисел, поэтому в фактах его нет.
- **Costa Allegra** не разбирал: хватило Carnival Triumph.
- **Полный текст Kelly Review** (Хитроу): открыт только [пресс-релиз](https://mediacentre.heathrow.com/pressrelease/detail/22887), отчёт цитируется через NESO.
- **Отчёт GAO об отключениях в аэропортах США** не открылся (403). Пересказ газеты: рейсы задержало не меньше 11% отключений. ✔ [AJC](https://www.ajc.com/news/atlanta-airport-blog/gao-studied-airport-power-outages-in-wake-of-hartsfield-jackson-blackout/LXTBMWTZ2BEGZLD3VDDSATL6Q4/)

Где источники расходятся:
- **Хитроу, потребители:** 66 919 (промежуточный отчёт, только SSEN) и 71 655 (итоговый, с 4 736 клиентами малых сетей). Верно второе.
- **Хитроу, знали ли о риске:** NESO пишет, что аэропорт понимал последствия; Kelly Review, что вне технической группы длительность знали хуже.
- **Часы для больниц США:** Caterpillar пишет, что Class X сам срока не задаёт, CSE называет обычными 48–96 ч.
- **Фукусима, дизели:** отчёт миссии говорит «13 дизелей на площадке, остался один»; [новость МАГАТЭ](https://www.iaea.org/node/3512) ○ говорит, что 13 остановились и ещё один уцелел.
- **Атланта, причина:** компания подозревала распределительный шкаф; ○ спустя полтора месяца причину всё ещё не подтвердили ([AJC](https://www.ajc.com/business/root-cause-for-airport-outage-still-mystery-for-georgia-power/FfM3v9wFF5IH1qbtzsukzJ)).

## Источники

| Источник | Кто издал | Год | Прочитан | Ссылка |
|---|---|---|---|---|
| 10 CFR 50 Appendix A | NRC, США (копия Cornell LII) | действует | ✔ нужные критерии | [открыть](https://www.law.cornell.edu/cfr/text/10/appendix-A_to_part_50) |
| 10 CFR 50 Appendix R | NRC, США (копия Cornell LII) | действует | ✔ III.G, J, L | [открыть](https://www.law.cornell.edu/cfr/text/10/appendix-R_to_part_50) |
| SSR-2/1 (Rev. 1) | МАГАТЭ | 2016 | ✔ требования 21–26 | [открыть](https://www-pub.iaea.org/MTCD/Publications/PDF/Pub1715web-46541668.pdf) |
| Регламент (ЕС) 2017/1485 | Еврокомиссия (копия legislation.gov.uk) | 2017 | ✔ ст. 3, 32–35 | [открыть](https://www.legislation.gov.uk/eur/2017/1485/adopted/data.htm) |
| TPL-001-5.1 | NERC | в силе с 2023 | ✔ таблица 1, сноски | [открыть](https://www.nerc.com/globalassets/standards/reliability-standards/tpl/tpl-001-5.1.pdf) |
| NPR 8705.2C | NASA | 2017, изм. 2 | ✔ гл. 2, определения | [открыть](https://nodis3.gsfc.nasa.gov/npg_img/N_PR_8705_002C_/N_PR_8705_002C_.pdf) |
| NASA-STD-8719.29 | NASA | 2023 | ✔ п. 4.3 | [открыть](https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/NASA-STD-871929-Baseline.pdf) |
| Учебный модуль H, отказы по общей причине | NRC | не указан | ✔ | [открыть](https://www.nrc.gov/docs/ML1216/ML12160A320.pdf) |
| Резолюция MSC.216(82) | ИМО | 2006 | ✔ II-1/8-1, II-2/21, 22 | [открыть](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/MSCResolutions/MSC.216(82).pdf) |
| MSC.1/Circ.1369 | ИМО (копия Traficom) | 2010 | ✔ толкования 18, 42–49 | [открыть](https://www.traficom.fi/files/media/regulation/22632-MSC_1-Circ_1369_-_Tulkinta_SOLAS_II-18-1%2C_II-2-21_ja_II-2-22_SRTP.pdf) |
| Publication 90/P | Польский регистр судоходства | 2022 | ✔ гл. 3 | [открыть](https://prs.pl/wp-content/uploads/2024/04/p90p_en.pdf) |
| Резолюция A.325(IX) | ИМО | 1975 | ✔ раздел об аварийном питании | [открыть](https://wwwcdn.imo.org/localresources/en/KnowledgeCentre/IndexofIMOResolutions/AssemblyDocuments/A.325(9).pdf) |
| 46 CFR 112.05-5 и 112.25-10 | Береговая охрана США (копия LII) | действует | ✔ | [112.05-5](https://www.law.cornell.edu/cfr/text/46/112.05-5), [112.25-10](https://www.law.cornell.edu/cfr/text/46/112.25-10) |
| Директива 2009/45/EC, прил. I | ЕС | 2009, как принята | ✔ II-1/D/3 | [открыть](https://www.legislation.gov.uk/eudr/2009/45/annex/I/adopted?view=plain) |
| HTM 06-01 | Минздрав Англии | 2017 | ✔ гл. 4, 7, 9 | [открыть](https://www.england.nhs.uk/wp-content/uploads/2021/05/Health_tech_memo_0601.pdf) |
| HTM 04-01, часть A | Минздрав Англии | на сайте с 2021 | ✔ гл. 8, место о запасе | [открыть](https://www.england.nhs.uk/wp-content/uploads/2021/05/DH_HTM_0401_PART_A_acc.pdf) |
| О NFPA 110-2016 | Caterpillar | после 2016 | ✔ статья | [открыть](https://www.cat.com/en_US/by-industry/electric-power/Articles/ep-news/ep-news-nfpa-110-2016-design-considerations.html) |
| Роль NFPA 110 | Consulting-Specifying Engineer | не указан | ✔ статья | [открыть](https://www.csemag.com/role-of-nfpa-110-and-interaction-with-other-codes/) |
| 42 CFR 482.15 | CMS, США (eCFR) | на 1.12.2026 | ✔ | [открыть](https://www.ecfr.gov/api/renderer/v1/content/enhanced/2026-12-01/title-42?part=482&section=482.15) |
| CS-ADR-DSN Issue 7 | EASA | 2025 | ✔ глава S | [открыть](https://www.easa.europa.eu/en/downloads/141978/en) |
| Уровни Tier | Uptime Institute Journal | обновлено 2021 | ✔ статья | [открыть](https://journal.uptimeinstitute.com/explaining-uptime-institutes-tier-classification-system/) |
| Сравнение уровней Tier | Flexential (оператор) | 2024 | ✔ таблица | [открыть](https://flexential.com/resources/data-sheet/data-center-tier-comparison-chart) |
| СП 31.13330.2021 | Минстрой России (копия meganorm) | 2021 | ✔ разд. 7, 10, 11 | [открыть](https://meganorm.ru/mega_doc/norm/klassifikator/0/sp_31_13330_2021_svod_pravil_vodosnabzhenie_naruzhnye_seti_i.html) |
| Ten States Standards | Совет штатов Великих озёр | 2022 | ✔ 2.6, 6.2–6.3, 7.1 | [открыть](https://health.ny.gov/environmental/water/drinking/regulations/docs/2022_recommended_standards.pdf) |
| SEMD Direction | Defra, Британия | 2022 | ✔ | [открыть](https://assets.publishing.service.gov.uk/government/uploads/system/uploads/attachment_data/file/1057909/water-security-emergency-measures-direction-feb2022.pdf) |
| Перебои с водой | Ofwat | не указан | ○ | [открыть](https://ofwat.gov.uk/households/supply-and-standards/supply-interruptions/) |
| ICES-2024-316, ICES-2025-125 | авторы NASA и подрядчиков | 2024, 2025 | ✔ места о запасе | [2024](https://ntrs.nasa.gov/api/citations/20240005176/downloads/ICES_2024_316_Final.pdf), [2025](https://ntrs.nasa.gov/api/citations/20250003953/downloads/ICES-2025-125%20Final_Rev%20C.pdf) |
| North Hyde Review, итоговый | NESO | 2025 | ✔ по сторонней копии; [официальный адрес](https://www.neso.energy/document/363891/download) дал 403 | [копия](https://www.perisic.com/blog/sanfoh/wp-content/uploads/2025/07/NESO-North-Hyde-Review-Final-Report-1.pdf) |
| Ответ правительства на отчёт NESO | DESNZ, Британия | 2025 | ✔ части 1 и 3 | [открыть](https://assets.publishing.service.gov.uk/media/691b47e25a253e2c40d7062c/neso-north-hyde-report-government-response.pdf) |
| Пожар на Carnival Triumph | Багамы и Береговая охрана США | 2014 | ✔ разд. 1, 2, 5–7 | [открыть](https://www.bahamasmaritime.com/wp-content/uploads/2020/10/BMA-Investigation-Report-Fire-onboard-the-Carnival-Triumph.pdf) |
| Отчёт миссии на Фукусиму | МАГАТЭ | 2011 | ✔ выводы, приложение | [открыть](https://www-pub.iaea.org/MTCD/meetings/PDFplus/2011/cn200/documentation/cn200_Final-Fukushima-Mission_Report.pdf) |
| Заявление об аварии в Атланте | Georgia Power (AviationPros) | 2017 | ✔ | [открыть](https://www.aviationpros.com/airport-business/airport-infrastructure-operations/press-release/12387211/georgia-power-power-restored-for-all-essential-activities-at-hartsfield-jackson-international-airport) |
| Пожар в тоннеле, отчёт ET2010 | BEA-TT и RAIB | 2010 | ✔ гл. 3 | [открыть](https://assets.publishing.service.gov.uk/media/547c900c40f0b60244000185/101122_ReportET2010_eurotunnel_eng.pdf) |
| Отчёт по безопасности тоннеля | Межправкомиссия, ERA | 2009 | ✔ место о пожаре | [открыть](https://www.era.europa.eu/sites/default/files/reports/ChannelTunnelASR2009.pdf) |
| TSI SRT 1303/2014 | ЕС | 2014, как принят | ✔ разд. 4.2 | [открыть](https://www.legislation.gov.uk/eur/2014/1303/annex/adopted?view=plain) |
| Директива 2004/54/EC, прил. I | ЕС | 2004, как принята | ✔ | [открыть](https://www.legislation.gov.uk/eudr/2004/54/annex/I/adopted?view=plain) |
| Design Criteria Manual | Valley Metro, США | 2020 | ✔ гл. 7, 10 | [открыть](https://drupal-space.nyc3.cdn.digitaloceanspaces.com/s3fs-public/uploads/event-resources/valley_metro_design_criteria_may_2020_0.pdf) |
| Сбои в городском транспорте | MIT и Northeastern, препринт | 2022 | ✔ разд. 4–5 | [открыть](https://arxiv.org/pdf/2201.01229) |
| Сан-Франциско, меньше прилётов | AP через WTOP | 2026 | ✔ | [открыть](https://wtop.com/national/2026/03/faa-reduces-sfo-arrivals-setting-up-delays-amid-runway-work-and-safety-concerns/) |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | аудит схем | создано | около 40 источников, 79 цитат сверены со скачанными текстами |
