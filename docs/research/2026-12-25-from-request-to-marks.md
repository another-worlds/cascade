# ПВ-080. From the customer's request to the marks on a real truck (Как у настоящего грузовика запрос становится формой, а деталь меткой)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-080 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the next machine is drawn, not later than 2027-03-25 |
| Kept by | the drawings of things (branch `claude/2026-12-25-ox-blueprint`) |
| Domain | process (процесс) |
| Also | look (облик), play (игра) |
| Links | [the audit of the idea](../design/things/idea-audit.md), [the hauler «Вол»](../design/things/ox.md) |

---

Пометки: ✔ страница открыта и слова на ней есть; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше мнение.
Цитаты сверены программой со скачанными текстами: 74 из 74 нашлись. Чужих картинок в репозитории нет, только ссылки.

**Зачем этот обзор.** Лёша, 25 декабря: «Нам нужно иметь базовый чертеж, исходящий из базовых потребностей». Первым он выбрал «Вола».

## Вопрос

Как у настоящих машин строка из запроса заказчика становится деталью формы, а деталь внутри становится меткой снаружи? Что из этого годится
шестиколёсному грузовику на Луне, которым правит гражданский, а чинят его на дороге руками?

## Вывод в одну строку

Для «Вола» берём главным образцом HEMTT, а от лунохода Apollo берём пыль и скафандр, чтобы форма следовала из места и руки, ценой того, что
радиатор работает на стоянке, а не в пути **[вывод]**.

## Сводка

1. **Самая близкая машина уже есть: HEMTT.** Короткая кабина впереди, мотор за ней, дальше платформа или цистерна; на одной раме живут
   грузовик, цистерна, кран и тягач.
2. **Форму прижимают к делу пять вещей:** чем машину везут к месту работы, сколько она может весить, угол съезда, рука и рост человека,
   грязь **[вывод]**.
3. **Запрос меняется под машиной.** Предел массы джипа армия сама признала неразумным и подняла в 1,7 раза.
4. **Метка чаще говорит о том, чего снаружи не видно:** давление под крышкой, горячее под панелью, масса. Но почти столько же меток говорят
   о владельце, гарантии и законе.
5. **На настоящей цистерне 52 места с метками и ещё 11 на агрегатах.** Суд, дорожный стандарт и опыты сходятся: каждая лишняя ослабляет
   остальные.
6. **На Луне пыль стирает метку раньше всего.** На «Аполлоне-16» на наклейках лежало 6 мм пыли. Форма и ощупь там важнее слов **[вывод]**.
7. **Радиаторы лунохода работали только на стоянке:** в езде их закрывали крышками от пыли.
8. **Иногда наружу выносят сам чертёж:** схему труб, силуэт с центром тяжести, лист для спасателей.

## Разборы

Метки: ✔ страница открыта, слова на ней есть, сверено программой. ○ видна только выдержка поиска. **[вывод]** моя мысль или мой
счёт.

### Запрос и что из него вышло в форме

1. **Джип, запрос армии США, 11 июля 1940.** Разослан 135 фирмам, ответ за 11 дней. Откидное стекло, прямоугольный кузов, три
   сиденья, база 75 дюймов, масса не больше 1300 фунтов (590 кг), груз 660 фунтов (300 кг) с пулемётом. ASME, 1991. ✔
   https://www.asme.org/wwwasmeorg/media/ResourceFiles/AboutASME/Who%20We%20Are/Engineering%20History/Landmarks/152-Jeep-Model-MB-1947.pdf
   Цитата: «It also required a rectangular body, a fold-down windshield, three seats, and blackout lighting. Original weight
   restrictions were a low 1,300 pounds.»
2. **Джип, ответ на строку о массе, 1940–1941.** Willys разобрал машину, укоротил болты, оставил один слой краски и прошёл предел
   на семь унций (200 г). Потом армия сама подняла предел до 2160 фунтов (980 кг). ASME, 1991, та же ссылка. ✔
   Цитата: «Bolts that were longer than necessary were trimmed, and other modifications were made. For example, just one coat of
   paint was applied. The refined vehicle made the weight restriction by seven ounces.»
   Цитата: «the original weight requirement was neither sound nor realistic. The new weight requirement was 2,160 pounds.»
3. **HEMTT, заказ армии США, 1978–1982.** Сначала опрос рынка: есть ли готовое. Потом приглашены 14 фирм, предложения дали
   четыре, выбрали Oshkosh: дешевле. Ответ на строку «готовое»: много серийных узлов. Defense Archives, 2024 (обзор, не документ
   армии). ✔
   https://defensearchives.com/editorials/the-usas-heavy-mover-hemtt/
   Цитата: «which boasted an “extreme” level of offroad mobility while also incorporating a high number of off-the-shelf parts,
   reducing expected maintenance costs.»
4. **HEMTT, ответ формой.** Нужда: возить топливо и снаряды там же, где идут танки, обычный 6x6 не поспевал. Ответ: мотор за
   короткой двухместной кабиной, машина низкая, кабина вынесена вперёд. GlobalSecurity. ✔
   https://www.globalsecurity.org/military/systems/ground/hemtt.htm
   Цитата: «The engine sits behind a short two-seat cab, which keeps the vehicle low and the cab well forward over the front
   axle, and the two front axles steer.»
   Цитата: «Their fuel and ammunition had to move across the same ground as the combat vehicles, and a conventional 6x6 truck
   could not keep up.»
5. **HEMTT-цистерна M978, числа формы, 2009.** Ширина 2,44 м, высота 2,85 м, а для перевозки 2,59 м. Угол съезда спереди 41°,
   сзади 45°, просвет 610 мм. Руководство армии TM 9-2320-429-10. ✔
   https://www.nsndepot.com/Files/library/TM/HEMTT/TM-9-2320-429-10/TM-9-2320-429-10.pdf
   Цитата: «Height (reduced for shipping): 102 in. (2 591 mm)»
   Цитата: «Approach Angle: 41 degrees»
   Для самолёта с цистерны снимают лестницу, поручни, зеркала. TM 55-2320-279-14, 1987. ✔
   https://www.nsndepot.com/Files/library/TM/HEMTT/TM-55-2320-279-14/TM-55-2320-279-14.pdf
   Цитата: «The ladder, handrails, mirrors, cover, and vent rollover rail must be removed from the M978»
6. **MTVR морской пехоты США, шесть колёс, с 2001.** Запрос: 70% пути без дорог, 7,1 тонны там и 15 тонн по дороге. Ответ:
   независимая подвеска всех колёс, подкачка шин. Кабина складывается до 98 дюймов (2,49 м) ради самолёта, около 30 минут.
   GlobalSecurity. ✔
   https://www.globalsecurity.org/military/systems/ground/mtvr.htm
   Цитата: «had a mission profile of 70 percent off road and 30 percent on-road, increased payload (7.1 tons off road and 15 tons
   on road)»
   Цитата: «Then the entire aft portion of the cab folded up into the roof, which then folded forward over windshield»
7. **Луноход Apollo LRV, 1969–1971: объём и скафандр.** Дали 35 кубических футов (1 м³) в борту посадочного модуля, а база нужна
   широкая: машину сложили. В скафандре руль не повернуть: вместо него Т-образная ручка между сиденьями. С. Мореа, NASA. ✔
   https://space.nss.org/wp-content/uploads/Lunar-Bases-conference-2-706-Lunar-Roving-Vehicle.pdf
   Цитата: «The small limited storage volume of 35 ft3 available to carry the LRV to the Moon»
   Цитата: «a conventional steering wheel was ruled out in favor of a T-shaped hand controller positioned in front of and between
   the astronauts»
8. **Луноход Apollo LRV: пыль и радиаторы.** Из строки «пыль опасна» вышли крылья, запаянные приводы колёс и три крышки над
   радиаторами. В езде тепло копили батареи и баки с воском, на стоянке крышки поднимали. Расчётная тень: от −200 до −250 °F
   (−129…−157 °C). Мореа. ✔
   Цитата: «The radiators had to be totally covered during LRV operation to prevent dust accumulations, which would effectively
   destroy the radiation properties of the mirror.»
   Цитата: «lift three dust covers from the forward chassis, exposing fused silica second-surface mirrors that were the heat
   radiating surfaces»
9. **Новый открытый луноход LTV, запрос NASA 2021.** 800 кг груза, 20 км без зарядки, 10 лет, ночь до 50 K (−223 °C). Ответ в
   проекте NASA: короб в коробе, батареи и электроника греют друг друга, люк в сторону от солнца, маленькие радиаторы у каждого
   узла. 2023. ✔
   https://ntrs.nasa.gov/api/citations/20230002802/downloads/LTV_Thermal_Challenges__TFAWS.pdf
   Цитата: «The vehicle should be able to carry a total payload mass of at least 800 kg for as much as 20 km without needing to
   charge the batteries»
   Цитата: «a hatch would be added to the external box that could open at a view away from the sun and allow a view to space»
10. **Закрытый луноход JAXA и Toyota, требования.** До 18 т, груз до 3 т, 15 км/ч, уклон ±20°, 10 000 км за жизнь. Авторы сами пишут, что числа предварительные. JAXA. ✔ https://humans-in-space.jaxa.jp/en/biz-lab/news/item/004354/Appendix.pdf
    Цитата: «Information contained herein this material are still notional and reference only.»
    Цитата: «18,000 kg @ crewed mission (14days resupply)»
11. **Аэродромная пожарная машина, образец запроса FAA, 2011.** Углы съезда не меньше 19° у малых классов и 30° у больших.
    Горловину топлива человек достаёт с земли. Предел буксировки пишут на панели и у самого буксира. AC 150/5220-10E. ✔
    https://www.faa.gov/documentLibrary/media/Advisory_Circular/150_5220_10e.pdf
    Цитата: «The fully loaded vehicle will have angles of approach and departure of not less than 30°.»
    Цитата: «Each tank will have a fill opening readily accessible to personnel standing on the ground»
    Цитата: «will be labeled on the vehicle dash board and at the towing device location.»

### Чем машина стала потом и что осталось от прежнего

12. **HEMTT M977 стал M1120, с конца 1990-х.** С вернувшихся грузовиков сняли кузов и кран и поставили крюковой погрузчик. Рама, кабина и мотор остались. Пересказ Википедии на everything.explained.today. ✔ https://everything.explained.today/M1120/
    Цитата: «returned M977 Cargo variants have their cargo bodies and materials handling cranes removed, to be replaced by a
    Multilift Mark 5»
13. **Карьерный самосвал стал водовозом, Caterpillar.** Завод продаёт раму без кузова, с цилиндрами подъёма или без них. Бак
    ставят другие фирмы, на места крепления цилиндров. ✔
    https://www.cat.com/en_AU/products/new/equipment/off-highway-trucks/off-highway-trucks-bare-chassis/114101.html
    Цитата: «Bare chassis trucks can be ordered with or without hoist cylinders, and most product options are identical to those
    available on dump truck models.»
    https://www.cat.com/en_AU/products/new/equipment/off-highway-trucks/water-trucks/110600.html
    Цитата: «Hoist cylinder mounting on all tank offerings enhances serviceability.»
14. **Unimog, 1945.** Колея первых чертежей 1270 мм: ровно две гряды картофеля. Потом машина стала пожарной, коммунальной, военной. Daimler Truck, 2024. ✔ https://www.daimlertruck.com/en/newsroom/pressrelease/75-years-ago-today-delivery-of-the-first-series-produced-unimog-52637810
    Цитата: «with a track width of 1,270 millimeters were produced, a dimension corresponding to exactly to two rows of potatoes»
15. **HEMTT: чего не было в первом запросе.** Ранние машины вышли без точек подъёма. У цистерны задние точки спрятаны под
    панелями на крыше насосного отсека и требуют особых скоб. TM 55-2320-279-14, 1987. ✔
    Цитата: «Early model HEMTT vehicles did not have lifting provision.»
    Цитата: «The M978 rear lift points are reached by opening access panels on top of the pump and reel compartment and require
    special shackles»
16. **Водовоз на другой планете, замысел NASA, 2024.** Вода 5 м³ на съёмном поддоне, шасси от тележки Chariot, до 7,1 т. Три
    быстрых разъёма: вода, газ, ток. Одно крепление у всех поддонов. Это Марс, не Луна. ✔
    https://ntrs.nasa.gov/api/citations/20230018535/downloads/2024_AIAA_Scitech_Mars_Surf%20H2O_Transpo_PRESENT1.pdf
    Цитата: «Water transportation pallets aboard MT chassis alternate delivering 5t water»
17. **Урал-375, СССР, 1958–1964.** Первые машины вышли с брезентовым верхом кабины по требованию военных. С 1964 кабина стальная. Колёса.ру, 2021. ✔ https://www.kolesa.ru/article/uralskiy-tvorcheskiy-proryv-istoriya-tekhnika-i-modifikatsii-ural-375
    Цитата: «По настоянию военных для маскировки и защиты от поражающих факторов ядерного оружия»
   «За рулём» объясняет тот же
    верх иначе, высотой для самолёта. ✔
    https://www.zr.ru/content/articles/933727-udivitelnye-osobennosti-zname/
    Цитата: «Для погрузки в самолеты нужны были предельно низкие машины.»

### Что написано на корпусе и на что оно указывает

18. **Цистерна M978, полный список меток, 2009.** По шести таблицам: дверь 11, перёд 3, кабина 8, левый борт 9, правый 7, корма
    14, вместе 52 места, и ещё 11 на мостах, моторе и коробках. Счёт мой, повторы одной надписи не считал **[вывод]**. TM
    9-2320-429-10. ✔
    Цитата: «Most of these signs and stencils contain cautions or information needed to operate the vehicle safely.»
    Цитата: «"WARNING OPEN SLOWLY TO RELIEVE»
    Цитата: «(multiple on exhaust and engine access panels)»
    Цитата: «Fuel Routing Diagram Plate»
19. **Подъём и крепление, военный стандарт США MIL-STD-209K, 2005.** Надпись у точки не ниже 1 дюйма (25 мм), видна стоящему на
    земле. На табличке перевозки силуэт машины, центр тяжести, массы и все точки. Похожее на точку подъёма пометить «нельзя». ✔
    https://vehicularfurnitureaccessories.emilspec.com/MIL-STD-209/page30.html
    Цитата: «in characters not less than 1 inch in height, and visible to a person standing on the ground»
    Цитата: «Accessories resembling provisions for lifting or tiedown shall be located or designed to avoid mistaken use and
    marked as unacceptable for lifting or tiedown.»
20. **Давление в шинах, армия США, TB 43-0209, 1990.** Буквы TP и число над каждым колесом и на панели, 1 дюйм (25 мм). ✔
    https://automotiveaccessories.tpub.com/TB-43-0209/TB-43-02090024.htm
    Цитата: «fenders above each wheel or, if fenders are not used, to the body or frame immediately above each wheel»
21. **Опасный груз, ДОПОГ (ADR), глава 5.3.** Оранжевая табличка 40 на 30 см, цифры 100 мм, читается после 15 минут в огне. ✔
    https://ati.su/documents/htmldocs/laws/DOPOG/Part5_A.pdf
    Цитата: «оставаться разборчивыми после пребывания в огне в течение 15 минут»
    Цитата: «черного цвета высотой 100 мм и толщиной линий 15 мм»
22. **Размер буквы и расстояние, ANSI Z535.4 (США), 2011.** Дальше 20 футов: расстояние в футах делить на 28,6, будет высота в
    дюймах. В плохих условиях: футы умножить на 0,084. Нижний предел совета: 2 мм. ✔
    https://law.resource.org/pub/us/cfr/ibr/inc/ansi/ansi.nema.z535.4.2011.pdf
    Цитата: «Over 20 Feet: Viewing Distance (ft.)/ 28.6»
    Цитата: «Viewing Distance (ft.) x .084»
    **[вывод]** Буква 25 мм читается с 8,7 м в хороших условиях и с 3,6 м в плохих. Цифра ДОПОГ 100 мм: 34 м и 14 м.
23. **Имя владельца по закону, США, 49 CFR 390.21.** Название перевозчика на обоих бортах, читается с 15 м. ✔
    https://www.law.cornell.edu/cfr/text/49/390.21
    Цитата: «Be readily legible, during daylight hours, from a distance of 50 feet (15.24 meters) while the CMV is stationary»
24. **Питьевая вода отдельно от прочей.** Новая Шотландия (Канада): надпись и на баке, и на шлангах. Техас: бак из-под другого под питьё не годится вовсе. ✔ https://novascotia.ca/nse/water/docs/potable-water-haulers-best-practices.pdf
    Цитата: «Both the tank and hoses should be clearly marked POTABLE WATER so everyone knows the equipment is only for drinking
    water.»
    https://www.tceq.texas.gov/goto/hauler-guide ✔
    Цитата: «Tanks which have been used previously for purposes other than transporting potable liquids must not be used for
    hauling drinking water.»
25. **Место для разреза у электрогрузовика, Renault Trucks, 2024.** Петля низкого напряжения справа и слева, за боковым фонарём,
    который сперва снимают отвёрткой. На петле метка. Разрез любой гасит высокое напряжение. Силовые кабели оранжевые. ✔
    https://www.renault-trucks.com/sites/corporate/files/2024-04/RIGID%20-%20ENG-GB.pdf
    Цитата: «The emergency cut-off loop is in the right and left-hand sides of the truck, behind the side marker lamp (front).»
    Цитата: «Traction voltage cables are orange in colour for easy identification.»
26. **Где не поднимать, Freightliner eM2, 2025.** Не поднимать за батареи. Место разреза ниже и позади каждой двери. ✔
    https://dtnacontent-dtna.prd.freightliner.com/content/dam/public/emergency-response-guides/eM2%20Emergency%20Response%20Guide.pdf
    Цитата: «Do not lift the vehicle from the batteries, eCarrier, or frontbox.»
    Цитата: «A cable cut point is located below and toward the back of each cab door»
27. **Чертёж для спасателей, ADAC (Германия).** Лист с местами разреза лежит за козырьком водителя, наклейка на стекле говорит: лист здесь. ✔ https://www.adac.de/rund-ums-fahrzeug/unfall-schaden-panne/rettungskarte/
    Цитата: «Befestigen Sie die Rettungskarte nur hinter der Fahrersonnenblende, denn dieser Ort wurde für Rettungskräfte
    international kommuniziert.»

### Форма, которая говорит без надписи

28. **Разъём, который не вставить не туда, NASA-STD-3001, том 2, ред. F, 2026.** Порядок предпочтения: разный размер корпуса, потом разный ключ, потом разные контакты. Надпись только в помощь. ✔ https://standards.nasa.gov/system/files/tmp/NASA-STD-3001%20Vol%202%20Rev%20F.pdf
    Цитата: «Connectors shall have physical features to preclude incorrect mating and mismating.»
29. **Питьевой и сточный шланг у самолёта, FDA (США).** Питьевой не толще 3/4 дюйма (19 мм), сточный не тоньше дюйма (25 мм). Спутать трудно и без надписи **[вывод]**. ✔ https://www.fda.gov/interstate-carriers-and-support-facilities-guidelines
    Цитата: «shall be of a different size or type than those used for servicing lavatory facilities on the aircraft and shall be
    3/4 inch in diameter, or less»
30. **Воздух к прицепу: форма и цвет.** Головки рабочей и аварийной линий разные по форме, синяя и красная. Есть и «общая» без ключа и цвета. Продавец Del City. ✔ https://delcity.net/store/Standard-Gladhands/p_822173.h_822178
    Цитата: «Service and emergency configurations are polarized and come in the standard blue and red colors. The universal
    gladhand is non-polarized, and is not colored.»
31. **Жёлтые точки обслуживания, Ford Contour, 2000.** Всё, что владелец трогает сам, жёлто-чёрное. ✔
    https://manualsdir.com/manuals/602560/ford-2000-contour.html?page=167
    Цитата: «all filler caps and the engine oil dipstick are marked yellow/black»
32. **Рука в перчатке и цвет, NASA.** Органы, которые берут не глядя, различают ощупью. На цвет и картинку отвечают быстрее, чем
    на надпись. NASA-STD-3001, том 2, та же ссылка. ✔
    Цитата: «the control can be identified with a pressurized gloved hand without line of sight»
    Цитата: «operators react more quickly to simple coding such as colors and pictures than they do to written labels» Поручни
    для выхода в космос жёлтые, чтобы отличались от белого и серебра. Музей авиации и космоса США. ✔
    https://artsandculture.google.com/asset/handrail-extravehicular-activity-eva/hQECzliUx2A6Dw
    Цитата: «They are yellow to be easily visible against the white, silver, and black materials normally used on spacecraft and
    payloads.»

### Сколько меток, и когда их слишком много

33. **Суд США, дело Cotton против Buckeye Gas, 1988.** Истец хотел ещё четыре надписи на баллоне. Суд отказал: внимание не
    бесплатно. ✔
    https://law.resource.org/pub/us/case/reporter/F2/840/840.F2d.935.87-7072.html
    Цитата: «The inclusion of each extra item dilutes the punch of every other item. Given short attention spans, items crowd
    each other out»
34. **Опыт с этикетками, 957 покупателей, 1988.** Чем больше об опасности, тем хуже помнят, как пользоваться. Перегруженная
    этикетка не работает. Это бытовая химия, не машины. Magat, Viscusi, Huber. ✔
    https://people.duke.edu/~jch8/bio/Papers/Magat%20Viscusi%20Huber%201988%20JoRU.pdf
    Цитата: «Overloading consumers with risk information obscured the»
35. **Правила, которые велят убирать лишнее.** Дорожные знаки США: ставить скупо. ✔
    https://www.roads.maryland.gov/mmutcd/2011_Chapters_02A.pdf
    Цитата: «Regulatory and warning signs should be used conservatively because these signs, if used to excess, tend to lose
    their effectiveness.»
   Козырёк автомобиля с меткой о подушке: ничего другого на той же стороне. 49 CFR 571.208. ✔
    https://www.law.cornell.edu/cfr/text/49/571.208
    Цитата: «no other information shall appear on the same side of the sun visor to which the sun visor air bag warning label is
    affixed»
36. **Картинки понимают не все, Италия, 2019.** 37 рабочих, четыре знака ISO 11684 с сельхозмашин. Верно поняли от 16,2% до 78,4%, порог ISO и ANSI 85% не взял ни один. ✔ https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6862054/
    Цитата: «None of the four pictorials investigated obtained a comprehension level over 85%»

### Луна: пыль, свет, перчатка

37. **Метки под пылью, «Аполлон-16», 1972.** У лунохода отвалилось заднее крыло. К концу третьего выхода панель и наклейки пуска,
    остановки и закрытия покрыл слой в четверть дюйма (6 мм). Отчёт экипажа в сборнике NASA. ✔
    https://nasa.gov/wp-content/uploads/static/history/alsj/WOTM/WOTM-LRVPerformance.html
    Цитата: «The instrument panel and the start, stop, and closeout decals had 1/4 inch of dust over them at the completion of
    the third extravehicular activity.»
38. **Пыль и приборы, NASA, Дж. Гейер, 2005, ред. 2007.** Стёкла приборов исцарапаны до нечитаемости. Батареи лунохода на
    «Аполлонах-16 и 17» вышли за предел температуры, чистка щёткой почти не помогла, хотя опыты на Земле обещали обратное. ✔
    https://ntrs.nasa.gov/api/citations/20070021819/downloads/20070021819.pdf
    Цитата: «Gauge dials were so scratched up during the Apollo 16 mission as to be unreadable.»
    Цитата: «on Apollo 16 and 17 the LRV batteries exceeded operational temperature limits because of dust accumulation and the
    inability to effectively brush off the dust»
39. **Починка руками, «Аполлон-17», 1972.** Крыло сбили молотком. Клейкая лента на пыльном не держит, крыло отпало через час.
    Новое сделали из карт, ленты и зажимов, и оно дослужило. Отчёт экипажа, та же ссылка, что у 37. ✔
    Цитата: «tape does not hold well when placed over dusty surfaces»
    Цитата: «a temporary fender was made from maps and taped andd clamped into position, where it worked satisfactorily»
40. **Свет и буква у полюса Луны, NASA.** Солнце не выше 7°, тень длиннее предмета примерно в 27 раз. Издали машину узнают по материалу поверхностей и подсвеченным контурам. ✔ https://nasa.gov/centers-and-facilities/nesc/characterizing-the-visual-experience-of-astronauts-at-the-lunar-south-pole
    Цитата: «the highest possible elevation is 7°»
    https://www.nasa.gov/wp-content/uploads/2023/03/artemis-lighting-considerations-overview-technical-brief-ochmo.pdf ✔
    Цитата: «shadow length that is approximately 27 times the height of the object»
    Цитата: «illumination of these same surfaces can create luminous shapes that can be used for identification, even when
    sunlight is not available»
   Буква не меньше 0,4° глаза (NASA-STD-3001, том 2). ✔
    Цитата: «The system shall provide labels that have a minimum font height of 12-point or 0.4 degrees in expected operating
    positions.»
    **[вывод]** 0,4° это 7 мм на каждый метр. Армейская буква 25 мм годится до 3,6 м, ровно как у ANSI для плохих условий.

## Запрос, чертёж, форма, метка

| Вещь | Что было в запросе | Что из-за этого в чертеже | Что видно в форме | Что написано на корпусе | Для кого | Факт |
| --- | --- | --- | --- | --- | --- | --- |
| Джип | лёгкий, низкий, три человека | короткие болты, один слой краски | откидное стекло, прямой кузов | не нашёл | разведка | 1, 2 |
| HEMTT | за танком, из готовых узлов | мотор за кабиной, 8 колёс | низкая кабина впереди | TIE DOWN, SLING POINT | водитель, такелажник | 3, 4, 18 |
| Цистерна M978 | топливо, перевозка самолётом | съёмные лестница и поручни | скосы 41° и 45° | FLAMMABLE, OPEN SLOWLY, NO STEP | заправщик, прохожий | 5, 18 |
| MTVR | 70% без дорог, самолёт | независимая подвеска, подкачка шин | кабина складывается | не нашёл | морская пехота | 6 |
| Луноход, объём | влезть в 35 куб. футов | рама на петлях | складная машина, Т-ручка | наклейки пуска и остановки | экипаж | 7, 37 |
| Луноход, пыль | пыль губит радиатор | батареи и воск копят тепло | крылья, три крышки | не нашёл | экипаж | 8 |
| LTV | ночь 50 K, 10 лет | короб в коробе | люк в сторону от солнца | не нашёл | экипаж | 9 |
| Пожарная FAA | съезд 30°, заправка с земли | бак защищён от удара и жара | скосы, горловина на высоте рук | топливо, предел буксира | пожарный | 11 |
| Водовоз Cat | вода на готовую раму | бак на местах цилиндров | бак вместо кузова | не нашёл | карьер | 13 |
| Питьевой водовоз | только питьё | свой бак, свои шланги | разъём другого размера | POTABLE WATER на баке и шланге | все | 24, 29 |
| Электрогрузовик | спасатель гасит ток | петля низкого напряжения | не видна: за фонарём | метка на петле, оранжевый кабель | спасатель | 25, 26 |

**Метки: где стоит, кому, на что внутри, размер, расстояние**

| Метка | Где | Кому | На что внутри | Размер | С какого расстояния | Факт |
| --- | --- | --- | --- | --- | --- | --- |
| Подъём, крепление | у самой точки | такелажнику | силовая рама | от 25 мм | с земли; 3,6–8,7 м **[вывод]** | 19, 22 |
| Табличка перевозки | за кабиной слева или в двери | погрузке | центр тяжести, массы | буквы от 2,4 мм | вплотную | 19 |
| Давление TP | над каждым колесом, на панели | водителю | шина | 25 мм | 3,6–8,7 м **[вывод]** | 20, 22 |
| NO STEP | панели мотора и выхлопа | тому, кто лезет | горячее, тонкое **[вывод]** | не нашёл | не нашёл | 18 |
| OPEN SLOWLY | защёлка люка бака | заправщику | давление под крышкой | не нашёл | с руки **[вывод]** | 18 |
| Буксир | у буксира и на панели | водителю | предел рамы | не нашёл | не нашёл | 11 |
| Опасный груз | спереди и сзади | пожарному, полиции | что в баке | цифры 100 мм | 14–34 м **[вывод]** | 21, 22 |
| Питьевая вода | бак и каждый шланг | всем | чистый бак | не нашёл | не нашёл | 24 |
| Место разреза | за боковым фонарём, за дверью | спасателю | цепь батареи | не нашёл | вплотную | 25, 26 |
| Владелец | оба борта | инспектору | ни на что | не задан | с 15 м | 23 |

**Чем форма прижата к делу [вывод].** Объём и высота перевозки (5, 6, 7). Масса (2). Угол съезда (5, 11). Рука и рост: горловина
с земли, Т-ручка (7, 11). Пыль и тепло: крылья, крышки, короб (8, 9). Чистота груза: свой размер разъёма (24, 29). Чужая рама:
места крепления от прежнего дела (13). Всё, что не держится ни за одну из этих строк, надо проверять по следующему разделу.

## Против мысли

Мысль: чертёж есть у каждой вещи, а наружу от него видны только форма и разметка. Вот где она ломается.

**Сам чертёж вынесен наружу.** Это сильнейшее возражение. На корме цистерны висит схема топливных труб (18), на табличке
перевозки силуэт с центром тяжести (19), за козырьком лежит лист для спасателей (27). Есть третий путь между формой и меткой:
**чертёж для чужого** **[вывод]**.

**Форма не из дела.**
- Нос пикапа GMC Sierra HD 2020 делали страшным нарочно. Слова дизайнера К. Мурджани в пересказе Indie Auto. ✔
  https://www.indieauto.org/2022/11/28/designer-of-2020-gmc-sierra-hd-strived-for-a-pissed-off-feel/
  Цитата: «we spent a lot of time making sure that when you stand in front of this thing it looks like it’s going to come get you»
- Ложные воздухозаборники: дешёвая пластина вместо канала. Motor1. ✔ https://www.motor1.com/features/813246/why-cars-have-fake-vents/
  Цитата: «A molded plastic insert can achieve a similar visual effect at a lower price»
- Закон меняет форму: в США кабина над мотором ушла, когда в 1982 перестали мерить тягач вместе с прицепом. Jalopnik. ✔
  https://jalopnik.com/2172093/why-cab-over-semi-trucks-went-away/
  Цитата: «Rather, it disappeared because the rules changed»
- Решётка джипа: девять щелей стали семью, вероятно, из-за фар крупнее. Теперь это знак марки. Мнение Jalopnik, споры есть. ✔
  https://jalopnik.com/1921355/why-do-jeeps-have-a-seven-slot-grille-theories/
  Цитата: «The most likely reason the grille went from nine slots to seven is because of the headlights.»
- Брезентовая кабина Урала: строка запроса умерла, форму убрали, а причину два издания называют разную (17).

**Метка не из чертежа.**
- На водяном баке Load King больше всего наклеек с именем фирмы (3) и «не для питья» (3). Без наклеек пропадает гарантия: это язык юристов. Руководство, 2018. ✔ https://www.customtruck.com/wp-content/uploads/2019/03/2000-Gallon-Operators-Manual.pdf
  Цитата: «Operating the unit with illegible or missing safety labels is a direct violation of the intended use of the unit and
  voids the warranty.»
- Имя перевозчика требует закон (23). На M978 рядом с «не наступать» стоят «U.S. ARMY», звезда, гарантия и пометка о краске (18).

**Метка врёт или чертёж врёт о метке.**
- ДОПОГ велит снимать или закрывать оранжевые таблички, если они не о том, что в баке: значит, старые остаются. ✔ ссылка у 21
  Цитата: «Маркировка оранжевого цвета, не относящаяся к перевозимым опасным грузам или их остаткам, должна быть снята или
  покрыта.»
- Руководство HEMTT 1986 признаёт, что на живой машине метки смешаны из двух образцов. TM 9-2320-279-10-1. ✔
  https://www.nsndepot.com/Files/library/TM/HEMTT/TM-9-2320-279-10-1/TM-9-2320-279-10-1.pdf
  Цитата: «any individual HEMTT may have some markings depicted as Model A and some as Model B»
- Деталь похожа на точку подъёма, а поднимать за неё нельзя: форма врёт, и метка её поправляет (19).

**Метка есть, но не видна.** Петля разреза спрятана за фонарём (25), точки подъёма под панелью (15), наклейки лунохода под пылью
(37).

**Метка лишняя.** Факты 33, 34, 35. Продавец наклеек Clarion пишет о том же (мнение заинтересованной стороны). ✔
https://www.clarionsafety.com/blog/how-to-avoid-over-warning
Цитата: «the operator or user is left confused as to which one is actually important»

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **Раскладка HEMTT:** кабина, блок, сменный верх на одной раме | машина остаётся низкой, верх меняют | HEMTT, M978, M1120 | [чертёж «Вола»](../design/things/ox.md) | предложено |
| **Крышки над радиатором** | пыль его губит | луноход Apollo | то же | предложено |
| **Петля отключения на обоих бортах** | спасатель не выбирает сторону | Renault Trucks | то же | предложено |
| **Табличка с самим чертежом** | чужой механик разберётся | M978, MIL-STD-209K, ADAC | то же | предложено |
| **Высота букв от расстояния** | метку прочтут там, где она нужна | ANSI Z535.4 | метки всех вещей | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Полсотни меток на машине | лишняя ослабляет остальные | M978, суд, MUTCD |
| Надпись «питьевая» вместо своего разъёма | спутают, форма надёжнее | FDA, NASA |
| Ложные решётки и воздухозаборники | воздуха нет, и у нас всё открывается **[вывод]** | Motor1 |

## Идеи для видения

- Починка лунохода картами и зажимами: крыло, сделанное руками из того, что было, дослужило до конца. Такая вещь у нас должна быть возможна.

## Открытые вопросы

- [ ] Текста самих запросов на джип и HEMTT не нашли, только пересказы. Для вывода о порядке шагов этого хватает, для чисел нет.

**Чего не нашли**

- Сам текст запроса на джип и исследование Рифкинда 1943 года. Источники спорят: предел массы 1275 или 1300 фунтов, высота 36 или
  40 дюймов.
- Документ армии с требованиями к HEMTT. Есть только обзоры. Проверка Пентагона 90-021 не открылась (отказ сервера).
- Полный запрос NASA на LTV с подъёмом, поручнями и метками. Есть пересказ запроса 2021 года в статье NASA.
- Полные тексты ISO 11684, ISO 3864, ISO 9244: платные. Числа взяты из ANSI, ДОПОГ и стандартов США. MIL-STD-130 не открылся.
- Опыт, где считали бы метки именно на грузовике и мерили, с какого числа их перестают читать. Есть суд, этикетки и дорожные
  знаки.
- Метки на горячие части, защемление и вращение с размером и местом на настоящем грузовике. На M978 видны только пружинная дверь
  и лебёдка.
- Размер надписи «питьевая вода» у военных. В выдержке поиска Калифорния требует 4 дюйма на обоих бортах ○ (страница не
  открылась).
- Российские правила для водовоза и разметки военных машин. Карьерный самосвал: список меток не нашёл.
- Правила меток на МКС (SSP 50005, JSC 27260): не открылись. Предел касания в перчатке скафандра в градусах не подтверждён.
- Лунный водовоз: готового проекта нет, ближайший замысел для Марса (16).
- Спор о пыли: у Гейера щётка почти не помогла (38), а экипаж «Аполлона-17» пишет, что крышки батарей чистили на каждой остановке
  и они остались чистыми. **[вывод]** Разница в том, чистили крышку до езды или зеркало после.
- Jalopnik пишет, что закон 1982 года разрешил прицепы 53 фута. В выдержке FHWA стоит 48 футов как нижняя граница ○.

## Источники

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| The Jeep MB, landmark | ASME | 1991 | да | asme.org, факт 1 |
| The USA's heavy mover, HEMTT | Defense Archives | 2024 | частями | defensearchives.com, факт 3 |
| Oshkosh HEMTT; MTVR | GlobalSecurity | 2026 | да | globalsecurity.org, факты 4, 6 |
| TM 9-2320-429-10 | армия США | 2009 | частями | nsndepot.com, факты 5, 18 |
| TM 9-2320-279-10-1 | армия США | 1986 с правками | частями | nsndepot.com, «Против мысли» |
| TM 55-2320-279-14 | армия США | 1987 | частями | nsndepot.com, факты 5, 15 |
| TB 43-0209 | армия США | 1990 | частями | tpub.com, факт 20 |
| MIL-STD-209K | Минобороны США | 2005 | частями | emilspec.com, факт 19 |
| Lunar Roving Vehicle, S. Morea | NASA | доклад 1988 | частями | space.nss.org, факты 7, 8 |
| LTV: Thermal Challenges | NASA | 2023 | да | ntrs.nasa.gov, факт 9 |
| Pressurized Rover, Appendix | JAXA | не указан | частями | jaxa.jp, факт 10 |
| AC 150/5220-10E | FAA | 2011 (отменён) | частями | faa.gov, факт 11 |
| M1120 | everything.explained.today | не указан | частями | факт 12 |
| 777 Bare chassis; 777 Water Truck | Caterpillar | 2026 | частями | cat.com, факт 13 |
| 75 years Unimog | Daimler Truck | 2024 | частями | daimlertruck.com, факт 14 |
| Surface Water Transportation on Mars | NASA | 2024 | да | ntrs.nasa.gov, факт 16 |
| Урал-375 | Колёса.ру; «За рулём» | 2021; не указан | частями | факт 17 |
| ДОПОГ, часть 5 | ЕЭК ООН, копия ati.su | не указан | частями | факт 21 |
| ANSI Z535.4-2011 | NEMA | 2011 | частями | law.resource.org, факт 22 |
| 49 CFR 390.21; 571.208 | США, копия Cornell | 2026 | частями | факты 23, 35 |
| Potable water haulers | Новая Шотландия | не указан | да | факт 24 |
| Water hauler guide | TCEQ, Техас | не указан | частями | факт 24 |
| Rescue guide, rigid | Renault Trucks | 2024 | частями | факт 25 |
| eM2 Emergency Response Guide | Freightliner | 2025 | да | факт 26 |
| Rettungskarte | ADAC | не указан | да | факт 27 |
| NASA-STD-3001, том 2, ред. F | NASA | 2026 | частями | факты 28, 32, 40 |
| Interstate carriers guidelines | FDA | не указан | частями | факт 29 |
| Gladhands | Del City | не указан | да | факт 30 |
| Contour manual, с. 167 | Ford | 2000 | одна страница | факт 31 |
| EVA handrail | музей авиации и космоса США | не указан | да | факт 32 |
| Cotton v. Buckeye, 840 F.2d 935 | суд США | 1988 | частями | факт 33 |
| Consumer processing of hazard warnings | Magat, Viscusi, Huber | 1988 | частями | факт 34 |
| MUTCD, глава 2A | Мэриленд | 2011 | частями | факт 35 |
| Safety pictorials, migrant workers | Bagagiolo и др. | 2019 | частями | факт 36 |
| LRV Performance, сборник отчётов | NASA | отчёты 1971–1973 | частями | факты 37, 39 |
| Effects of Lunar Dust on EVA Systems | NASA, J. Gaier | 2005, ред. 2007 | частями | факт 38 |
| Lighting brief; NESC | NASA | 2022; не указан | частями | факт 40 |
| Load King 2000 Gallon Manual | Custom Truck | 2018 | да | «Против мысли» |
| Sierra HD; fake vents; cabover; grille | Indie Auto, Motor1, Jalopnik | 2022–2026 | да | «Против мысли» |
| Over-warning | Clarion Safety | не указан | да | «Против мысли» |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | чертежи вещей | создано | 40 фактов |
