# ПВ-082. What a mark points at and what else gives a drawing away: aircraft, space, weapons (На что указывает метка и чем ещё выдаёт себя чертёж: самолёты, космос, оружие)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-082 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the automatic rifle is drawn, not later than 2027-03-25 |
| Kept by | the drawings of things (branch `claude/2026-12-25-ox-blueprint`) |
| Domain | look (облик) |
| Also | interface (интерфейс), process (процесс) |
| Links | [the audit of the idea](../design/things/idea-audit.md), [the hauler «Вол»](../design/things/ox.md) |

---

Пометки: ✔ страница открыта и слова на ней есть; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше мнение.
Цитаты сверены программой со скачанными текстами: 88 из 88 нашлись; ещё одна, о F-35, взята из выдержки и помечена ○. Чужих картинок в
репозитории нет.

**Зачем этот обзор.** Лёша, 25 декабря, о разметке: «это единственный видимый след чертежа, по сути, на любом объекте». «У оружия это
нагревающиеся части, также движущиеся и прочее».

## Вопрос

У вещи любого размера есть чертёж. Правда ли, что разметка на корпусе это часть паспорта, раскрытая наружу ради безопасности, и
единственный видимый след чертежа на любом объекте?

## Вывод в одну строку

Для всех вещей считаем метку следом, который написан для чужого и говорит, что делать, а форму следом для умеющего читать, чтобы метка брала
только остаток, ценой того, что форму придётся продумать раньше **[вывод]**.

## Сводка

1. **Первая половина мысли верна.** Военный стандарт США прямо велит задавать опознавательную метку в том документе, по которому сделана
   вещь.
2. **Слово «единственный» неверно.** Чертёж видно в швах литья, головках заклёпок, рёбрах под обшивкой, щитке ствола, отражателе гильз.
3. **Метки самолёта указывают на пять разных вещей:** деталь, её состояние, зону вокруг, пустое место внутри, человека или закон.
4. **«Режь здесь» пишут там, где внутри ничего нет.** Значит, правило «нет детали, нет метки» не годится.
5. **Надпись стоит последней в порядке мер:** сначала убирают опасность, потом ставят защиту, потом пишут.
6. **Метка врёт.** «Turbo» на капоте вело к заливке не того топлива; вылечила это узкая горловина, то есть форма.
7. **Оружие почти не пишет об опасности.** Жар, ход частей и вылет гильз показывает форма, а написаны предохранитель, номер и испытание.
8. **В боевой окраске метки не исчезают, а сереют.** Снимают только имена.

## Разборы

### Самолёты и вертолёты

1. **Зачем метка и где её место.** ВВС США, TO 1-1-8, изменение 26, 2019: метки дают быстро найти точку обслуживания, понять её
   вид, увидеть опасность и быстро выйти. ✔ «Hazard warning or safety precautions which will prevent injury to personnel or
   damage to equipment» https://everyspec.com/USAF/USAF-Tech-Manuals/TO_1-1-8_CHG-26_56678/ Порядок мер в MIL-STD-882E, 2012:
   убрать опасность, ослабить, поставить защиту, датчик, и только потом надпись. ✔ «For hazards assigned Catastrophic or
   Critical mishap severity categories, the use of signage, procedures, training, and PPE as the only risk reduction method
   should be avoided» https://everyspec.com/MIL-STD/MIL-STD-0800-0899/download.php?spec=MIL-STD-882E.041682.pdf
2. **NO STEP: под ногой слабая обшивка.** Армия США, TM 55-1500-345-23, 1986 с изменениями: надпись ставят рядом с дорожкой. ✔
   «Areas immediately adjacent to the walkways will be marked NO STEP»
   https://everyspec.com/ARMY/TM-Tech-Manual/TM_55-1500-345-23_5313/ Флот, MIL-STD-2161C, 2014: сотовую панель на крыле обводят
   косыми штрихами. ✔ «Honeycomb panels (thin skin) for wing upper surfaces shall be distinctly marked by a 1-1/2 inch wide
   stripe of hash marks» https://everyspec.com/MIL-STD/MIL-STD-2000-2999/MIL-STD-2161C_49692/ Где нельзя тянуть и толкать, пишут
   NO LIFT и NO PUSH: ✔ «areas of aircraft which would be subject to damage by such action» (TM).
3. **Треугольник катапульты: внутри пороховой заряд.** MIL-STD-2161C, 2014: красный треугольник у входа экипажа и с двух сторон
   фюзеляжа. ✔ «WARNING - THIS AIRCRAFT CONTAINS A CARTRIDGE-ACTUATED EMERGENCY ESCAPE SYSTEM EQUIPPED WITH EXPLOSIVE CHARGES»
   (ссылка в факте 2). У ВВС метят и шланги к катапульте, для спасателей на земле: ✔ «shall be marked for ground rescue
   purposes» (TO 1-1-8, ссылка в факте 1).
4. **Воздухозаборник: шеврон в 4 фута (1,2 м) от центра.** MIL-STD-2161C: красные полосы 3 дюйма, слова JET INTAKE, буквы 2
   дюйма, DANGER со стрелкой. ✔ «The outer points of the chevrons shall be located at a distance of 4-feet outboard along the
   leading edge of the wing» У выхлопа пишут словами: ✔ «Beware of blast». Опасного расстояния в метрах этот пункт на борту не
   требует.
5. **Метры живут в книге, а не на борту.** NTSB, отчёт DCA23LA109, 2024 (гибель человека из наземной команды у Embraer 175,
   31.12.2022): опасная зона на входе 2,5 м, выхлоп около 26 м, правило перевозчика 15 футов (4,6 м). ✔ «The inlet hazard area
   comprised a 2.5-meter (8.3-ft) radius around each engine inlet» Старший смены сказал, что 15 футов трудно оценить глазом: ✔
   «this distance could be difficult for someone to judge accurately»
   https://data.ntsb.gov/carol-repgen/api/Aviation/ReportMain/GenerateNewestReport/106517/pdf
6. **Плоскость винта: линия на борту, а опасность рядом с ней.** MIL-STD-2161C: красная полоса 3 дюйма вокруг фюзеляжа против
   винта. ✔ «That area of the fuselage which is in the plane of the propeller path shall be marked with an insignia red stripe»
   На хвостовой балке вертолёта жёлтый пояс 33 дюйма, DANGER и KEEP AWAY. Концы лопастей красят, чтобы круг был виден на ходу:
   Flight Safety Foundation, 2006. ✔ «when the propeller is in motion, this pattern results in the visual effect of concentric
   circles» https://flightsafety.org/asw/aug06/asw_aug06_p28-34.pdf
7. **«Режь здесь»: метка говорит, чего внутри нет.** Армия США, TM 55-1500-345-23: полосу кладут там, где нет силовых балок,
   кислорода, топлива, масла и проводов аккумулятора. ✔ «CUT HERE FOR EMERGENCY RESCUE» И чертежу тут не верят, место смотрят
   глазами: оборудование могли переставить так, ✔ «which would not be indicated on the installation drawing of the aircraft» В
   британском правиле 2016 года угловые метки красные или жёлтые, шаг не больше 2 м. ✔ «The colour of the markings must be red
   or yellow» https://www.legislation.gov.uk/uksi/2016/765/schedule/6/paragraph/6/made/data.html
8. **Метка состояния: видно красное, значит не закрыто.** MIL-STD-2161C: под рычагом защёлки лючка на крыле красят красным так,
   чтобы у закрытой его не было видно. ✔ «in such a manner that no red color shall show when the latches and straps are properly
   secured» Крышка бака: три чёрные риски на борту продолжают линии на крышке, только когда она заперта.
9. **Лючок, который держит борт.** TM 55-1500-345-23, AH-1: на панели у маслорадиатора буквами 1/4 дюйма написано, что без опоры
   снимать нельзя. ✔ «BEFORE REMOVING THIS PANEL THE FUSELAGE AFT JACK POINT MUST BE SUPPORTED» На OH-58 похожее: ✔ «STRUCTURAL
   PANEL REQUIRED GROUND RUN AND FLIGHT» Там же давление заправки: ✔ «MAX FILLING PRESSURE 125 PSI 8.8 Kg/cm2». По виду такую
   панель от простой крышки не отличить **[вывод]**. Панели больших самолётов нумеруют, и номер несёт зону: ✔ «panels are
   usually numbered sequentially, containing zone and subzone information in the panel number»
   https://www.aircraftsystemstech.com/p/location-numbering-systems-even-on.html
10. **Боевая окраска: метки те же, цвет серый.** MIL-STD-2161C, 2014: ✔ «All exterior markings specified in 5.2.2 and 5.2.5
    applied to aircraft possessing a tactical paint scheme shall be applied in a contrasting shade of gray» Армейский вертолёт:
    кольцо у горловины бака чёрное вместо красного. ✔ «black for tactical aircraft, red for all other paint schemes» (TM). На
    кораблях флота США так же приглушают номера: ✔ «replace white with light gray and black with ocean gray»
    https://man.fas.org/dod-101/sys/ship/weaps/paint.htm (пересказ норм у FAS, год не указан)
11. **Паспорт прямо на лопасти.** MIL-STD-2161C: на комле лопасти пишут вес, расстояние до центра тяжести и его место по хорде.
    ✔ «For example: 57.2-75.5-32.4, when the blade has a weight of 57.2 pounds with the center of gravity 75.5 inches from the
    center of rotation» Буквы от 1/2 до 1 дюйма, читают вплотную.
12. **С какого расстояния читают.** MIL-STD-1472G, 2012, таблица XXI: важная неподвижная надпись при нормальном свете 2,5–5 мм
    на 710 мм до глаза, дальше пропорционально. ✔ «Values assume a 710 mm (28 in) viewing distance (D). For other distances,
    multiply the above values by D/710 mm» https://everyspec.com/MIL-STD/MIL-STD-1400-1499/MIL-STD-1472G_39997/ **[вывод]**
    расчёт: буквы 13 мм читают с 1,8–3,6 м, 25 мм с 3,6–7,2 м, 51 мм с 7,2–14,4 м. С 26 м, где кончается выхлоп из факта 5,
    нужны буквы 92–183 мм.

### Корабли

13. **TUG: за бортом прочное место.** Port Economics, Management and Policy: знак показывает, где буксиру можно давить. ✔ «It
    represents a point of high structural integrity, such as a bulkhead»
    https://porteconomicsmanagement.org/pemp/contents/part4/terminals-and-terminal-operators/common-ship-hull-markings/ Hakai
    Magazine, 2018: знак бульба под водой, круг с крестом у подруливающего винта, предел нагрузки у кнехта. ✔ «SWL 50t means
    that the safe working load for each bitt is 50 tonnes»
    https://hakaimagazine.com/videos-visuals/the-secret-language-of-ships/ Это обзоры, не правила общества классификации.

### Космос

14. **Цвет поручня говорит, на какую нагрузку он рассчитан.** SSP 50005E, 2006: ✔ «EVA handholds/handrails and safety tether
    points shall be yellow» https://everyspec.com/NASA/NASA-JSC/NASA-SSP-PUBS/SSP_50005E_29661/ EVA-EXP-0070, 2023 (лунный
    посадочный корабль): за золотой или жёлтый можно цепляться самому, ручка блока серебряная или белая, точка от падения синяя.
    Иной цвет нужен, ✔ «so as not to misinform crew»
    https://ntrs.nasa.gov/api/citations/20230004284/downloads/EVA-EXP-0070_Rev%20D_Chg%201_Final_20230004284.pdf
15. **«Не трогать» значит, что деталь не прошла требование.** SSP 51721, НАСА, 2019. Зона NTA про поверхность: острый край, жар
    и холод, защемление. Зона KOZ про объём: излучение, струя, ход частей. ✔ «If the end item design cannot be compliant (i.e.,
    Star Tracker), non-compliant areas may be able to be operationally controlled» и дальше ✔ «by defining a No Touch Area (NTA)
    that will be used as a warning in crew procedures» На главном пути её нельзя: ✔ «NTA's are not allowed in primary
    translation paths» Предел случайного касания там же: от -180 до +235 °F (от -118 до +113 °C).
    https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/SSP%2051721-Baseline.pdf
16. **Предупреждение ставят до зоны, у руки.** SSP 50005E: наклейка не дальше 4 дюймов от поручня, за 4–6 футов (1,2–1,8 м) до
    границы опасности. ✔ «A standard hazard or warning label shall be placed within 4.0 inches of the nearest handrail 4.0 to
    6.0 feet from the outside boundary of the hazard zone» Полосы: золото и чёрный. На клапане чехла пишут, что под ним: ✔
    «labeled with the operational name of the individual contents» На главном пути есть стрелки домой, к шлюзу.
17. **Метка для машины, а не для человека.** Чёрные диски на модулях МКС: по ним камеры считали положение. Википедия, Space
    Vision System. ✔ «In photos the disks look like small black dots, and a minimum of three are needed»
    https://en.wikipedia.org/wiki/Advanced_Space_Vision_System У захвата для манипулятора форма тоже ведёт руку, три ската. ✔
    «They use three "ramps" that help guide the robotic arm correctly onto the grapple fixture»
    https://en.wikipedia.org/wiki/Grapple_fixture

### Оружие

18. **Пулемёт: жар показывает форма, предохранитель цвет.** Армия США, FM 3-22.68, 2006, M249: щиток над стволом. ✔ «Protects
    the hand from the hot barrel» Предохранитель: красное кольцо видно, можно стрелять. ✔ «Pushing the safety from right to left
    reveals the red ring, indicating that the weapon is ready to fire»
    https://webarchive.library.unt.edu/web/20130213212857/http:/armypubs.army.mil/doctrine/DR_pubs/dr_a/pdf/fm3_22x68.pdf У FN
    MAG (Бельгия, 1950-е) смену ствола выдаёт ручка на самом стволе. ✔ «Also attached to the barrel is the front sight base,
    carry handle» https://en.wikipedia.org/wiki/FN_MAG
19. **Отражатель гильз: выступ вместо надписи.** Патент США 4691615, 1987, Л. Брантон: у левши горячая гильза летит в лицо и
    шею. ✔ «the hot spent cases strike them in the face and neck, sometimes causing burns» Решение: ✔ «The deflector is a boss
    located at the rear of the ejection port» https://patents.google.com/patent/US4691615A/en У M16A2 (принята в 1983)
    отражатель есть.
20. **MP 40, Германия, 1940.** Запрос 1938 года от управления вооружений, потом нужда удешевить. Фрезерованную коробку MP 38
    сменила штамповка с точечной сваркой. ✔ «To save time and materials, and thus increase production» Упор под стволом для
    стрельбы через борт машины. ✔ «This was used to steady the weapon when firing over the side of open-top armored personnel
    carriers» Горячий ствол не закрыт и жёг руку: ✔ «The barrel lacked any form of insulation, which often resulted in burns on
    the supporting hand» https://en.wikipedia.org/wiki/MP_40
21. **StG 44, Германия, запрос апреля 1938.** Короче и не тяжелее карабина 98k, точен до 400 м, огонь очередями, темп ниже 450 в
    минуту, простая конструкция. ✔ «HWA requirements were for a rifle that was shorter and with equal or less weight to the
    Karabiner 98k and as accurate out to 400 metres (440 yd)» Под простые прессы оружие переделали: ✔ «the gun had to be
    considerably modified to allow production on simple stamping presses» https://en.wikipedia.org/wiki/StG_44
22. **АК, СССР, конкурс 1945–1947.** ✔ «высокая кучность боя, ограниченный вес и габариты оружия, безотказность в работе,
    живучесть деталей, простота устройства будущего автомата» https://lenta.ru/lib/14161615/ Рукоятка и рычаг справа, чистая
    левая сторона: ответ на требование комиссии. ✔ «расположенная слева, она при ношении оружия или перемещении по полю боя
    ползком упиралась в тело стрелка» У облегчённого АК тонкий магазин получил рёбра жёсткости.
    https://ru.wikipedia.org/wiki/Автомат_Калашникова
23. **Sten, Британия, зима 1940–41, после Дюнкерка.** Запрос: много, быстро, дёшево, без станков. ✔ «out of 47 components, only
    the barrel and bolt were machined» https://en.wikipedia.org/wiki/Sten Внешность этого не скрывает: ✔ «with a tubular
    profile, blobs of welding, and a simple skeleton stock»
    https://www.historynet.com/cheap-shot-how-the-sten-gun-saved-britain.htm
24. **M16, США, запрос 1957 года.** Вес 6 фунтов (2,7 кг) с магазином на 20, пробить каску на 500 ярдов (460 м). ✔ «The 5.56mm
    round had to penetrate a standard U.S. helmet at 500 yards (460 meters)» Отсюда алюминий и пластик. Досылатель добавила
    армия, против воли конструктора: ✔ «the Army insisted on the inclusion of a forward assist»
    https://en.wikipedia.org/wiki/M16_rifle
25. **Клеймо испытания: выстрел усиленным патроном, потом осмотр.** ✔ «it is marked with a "proof mark" to indicate that it has
    been proofed» https://en.wikipedia.org/wiki/Proof_test Расточили ствол, и клеймо уже не действует. Vintage Guns, 2019: ✔ «A
    gun is considered 'out of proof' when the barrel is materially altered or damaged» Предел: на 0,010 дюйма (0,25 мм) шире
    числа на клейме. https://www.vintageguns.co.uk/magazine/is-that-gun-in-proof- Правило Proof House: ✔ «Arms previously proven
    and bearing apparently valid proof marks are deemed out of proof if any pressure bearing component of the small arm has been
    materially weakened» https://www.gunproof.com/legislation
26. **Номер, за которым спрятана термообработка.** Винтовка M1903, США: с декабря 1917 печи стали мерить пирометром, граница
    около номера 800 000. ✔ «Lower serial numbers are known as "low-number" M1903 rifles» О риске хрупкой коробки говорит только
    номер и книга к нему **[вывод]**. https://en.wikipedia.org/wiki/M1903_Springfield

### Другие следы чертежа

27. **Литьё под давлением.** ✔ «A parting line, sprue, gate marks, and ejector pin marks are usually present on the final part»
    и ✔ «unavoidable due to the nature of the process» https://en.wikipedia.org/wiki/Injection_moulding По ним видно, как стояла
    форма.
28. **Самая мелкая деталь тоже помечена.** T.O. 1-1A-9: сплав заклёпки узнают по головке. ✔ «The rivet is identified by a dimple
    in the center of the head» Это сплав 2117. https://aviationandaccessories.tpub.com/TM-43-0106/css/TM-43-0106_163.htm
29. **«Голодная лошадь»: рёбра корабля видны сквозь обшивку.** Университет Стратклайда, 2013: тонкий лист ведёт от сварки. ✔
    «the ribs of a lean horse were perceived as stiffeners and the sagged areas between them was the plating» Верфи прячут этот
    след: ✔ «between 25,000 and 30,000 manhours to heat straighten buckled areas»
    https://strathprints.strath.ac.uk/42526/3/Galloway_AM_Pure_Thin_plate_buckling_mitigation_and_reduction_challenges_for_naval_ships_Jan_2013.pdf
    ○ На F-35 покрытием закрывают защёлки и крепёж панелей («Panels are coated to remove the latches and cover the fasteners»):
    страница ВВС США не открылась, видна только выдержка поиска.
30. **Номер на детали: сама метка есть на чертеже.** MIL-STD-130N, 2012: ✔ «All aspects of identification marking shall be
    specified directly or by reference on the document delineating the item to be marked»
    https://everyspec.com/MIL-STD/MIL-STD-0100-0299/MIL-STD-130N_CHG-1_44579/ В авиации США критичная деталь несёт свой номер,
    14 CFR 45.15. А мелкой разрешено молчать, данные кладут на ярлык или тару: ✔ «too small or otherwise impractical to mark»
    https://www.law.cornell.edu/cfr/text/14/45.15

### Чертёж изменился, а метка осталась

31. **Правило: переделал деталь, сними старый номер.** MIL-STD-130N: ✔ «The item identification shall be removed or obliterated,
    if this can be done without damage to the item, and replaced with the altered or selected item identification» Деталь с
    ресурсом уходит к другому только вместе со своей меткой или записью, 14 CFR 43.10. ✔ «must transfer with the part the mark,
    tag, or other record used to comply with this section» https://www.law.cornell.edu/cfr/text/14/43.10
32. **Два документа, две разные метки на одной защёлке.** AAIB, отчёт 1/2015, A319 G-EUOE, 24.05.2013: капоты обоих двигателей
    не закрыли, и они оторвались. Яркая краска защёлок местами стёрлась или закрашена синей. ✔ «either missing paint, or
    obscuration of the fluorescent paint by blue paint overspray» Книга ремонта и бюллетень велели красить разные места. ✔ «the
    areas of the latch to repaint differed from those defined in Service Bulletin»
    https://assets.publishing.service.gov.uk/media/55a4bdb940f0b61562000001/AAR_1-2015_G-EUOE.pdf
33. **Стрелка была на датчике, но не на плите.** «Протон-М», 2.07.2013: три датчика угловой скорости встали вверх ногами.
    RussianSpaceWeb, 2013: ✔ «the mounting plate lacked an arrow which would match the direction of an arrow on the DUS unit»
    Штифты 5 мм тоже не остановили, а в журнале стояли подписи. ✔ «All three people involved in this process did leave their
    signatures in the assembly log» http://www.russianspaceweb.com/proton_glonass49.html
34. **Новая деталь с предупреждением, старая без.** NTSB, рейс ValuJet 592, 1996: завод клеил надпись на кислородные генераторы
    с 1988 года, снятые старые её не имели. ✔ «The expired generators did not have labels or markings on them warning of the
    high temperatures generated during activation» Человек на складе увидел зелёные ярлыки и решил: пусто. ✔ «assumed that meant
    they were empty» https://www.faa.gov/sites/faa.gov/files/2022-11/ValuJet592_Accident_Report.pdf
35. **Табличка с неверным приказом.** FAA, директива на вертолёты Airbus EC225LP, 2024: на правой двери неверно написано, как её
    открыть, в аварии это мешает выйти. ✔ «This AD was prompted by a report of incorrect door opening instructions on the
    placard located on the right-hand (RH) side of the VIP flap door» Лечение: новая табличка поверх старой.
    https://www.govinfo.gov/content/pkg/FR-2024-02-15/pdf/2024-03137.pdf
36. **Слово TURBO.** NTSB, A-86-135, 1986: заводы советовали закрасить его на поршневых самолётах, чтобы не залили реактивное
    топливо. ✔ «be covered, painted, or removed»
    https://webarchive.library.unt.edu/eot2008/20080916061237/http:/ntsb.gov/Recs/letters/1986/A86_135.pdf AOPA, 2021: ✔
    «apparently FBO line personnel were confusing it with "Turbine" and pumping Jet A into the tanks» Требованием стала не новая
    надпись, а форма: узкая горловина и широкий пистолет.
    https://www.aopa.org/news-and-media/all-news/2021/july/pilot/savvy-maintenance-misfueled
37. **Закон о метке на корабле.** Британия, Merchant Shipping Act 1894, статья 7: метки судна нельзя скрывать и менять, пока не
    изменилось то, что они значат. И ещё одно исключение: ✔ «except for the purpose of escaping capture by an enemy»
    https://www.legislation.gov.uk/ukpga/Vict/57-58/60/section/7/enacted

### Что наружу не пишут

38. **Имена экипажа.** ВВС США, TO 1-1-8, 2019: перед боевой зоной снимают целиком, вместе с тенью от букв. ✔ «All exterior crew
    markings shall be completely removed from the aircraft prior to deployment to combat zones» О метках обслуживания там не
    сказано.
39. **Имя завода.** Германия, 1925–1945: сначала тайное вооружение после Версаля, потом коды из букв. Small Arms Review: ✔ «in
    April of 1940 a completely new code system was introduced consisting of up to three lower-case letters» Коды скрывали даже
    от своих: ✔ «the code identities were kept secret even from them» https://smallarmsreview.com/?p=31057
40. **Опасный груз: снять табличку или оставить.** США, 2004–2005: думали убрать ромбы с цистерн, чтобы не давать цель. Министр
    Чертофф: ✔ «we are giving people a target, or a bulls-eye» Пожарные были против, таблички оставили: ✔ «you have to know what
    it is you are facing» https://www.nbcnews.com/news/amp/wbna7425198 (Associated Press, 7.04.2005)

## Запрос, чертёж, форма, метка

| Вещь | Что было в запросе | Что из-за этого в чертеже | Что видно в форме | Что написано на корпусе | Для кого | Факт |
| --- | --- | --- | --- | --- | --- | --- |
| Крыло самолёта | не нашёл | тонкая обшивка на сотах | ровная панель, слабости не видно | косые штрихи, NO STEP | техник | 2 |
| Катапульта | не нашёл | пороховые заряды и шланги | заряда не видно | треугольник, EXPLOSIVE CHARGES | спасатель, техник | 3 |
| Воздухозаборник | не нашёл | двигатель засасывает за 2,5 м | открытый вход двигателя | шеврон, JET INTAKE, DANGER | наземная команда | 4, 5 |
| Винт | не нашёл | лопасть в этой плоскости | на ходу плохо виден | полоса на борту, концы лопастей | все у борта | 6 |
| Борт | войти, если дверь не открыть | место без балок и труб | ничего | уголки и CUT HERE | пожарный | 7 |
| Лючок на крыле | видно, заперт ли | красное под рычагом | рычаг торчит или лёг | краска без слов | техник | 8 |
| Панель AH-1 | не нашёл | без неё борт надо подпереть | как простая крышка | BEFORE REMOVING, опереть | механик | 9 |
| Лопасть вертолёта | не нашёл | вес и центр тяжести | лопасти на вид одинаковы | 57.2-75.5-32.4 | кто балансирует винт | 11 |
| Борт судна | буксиру давить без вреда | переборка в этом месте | ничего | TUG, SWL 50t | экипаж буксира | 13 |
| Поручень | держит человека | усиленное крепление | скоба на обшивке | жёлтый цвет, без слов | космонавт | 14 |
| Ручка блока | взять блок рукой | нагрузка меньше | похожа на поручень | серебро или белый | космонавт | 14 |
| M249 | не нашёл | ствол греется и снимается | щиток, ручка на стволе | красное кольцо предохранителя | стрелок | 18 |
| M16A2 | безопасно и для левши | выступ за окном гильз | бугор за окном | не нашёл | левша | 19 |
| MP 40 | быстро и дёшево, стрелять с машины | штамповка, упор | складной приклад, упор снизу | код завода (на магазинах) | приёмка, снабжение | 20, 39 |
| StG 44 | не тяжелее 98k, 400 м, просто | короткий патрон, лист под пресс | штампованная коробка | не нашёл | стрелок | 21 |
| АК | надёжность, вес, простота, слева чисто | рычаг и рукоятка справа | гладкий левый борт | не нашёл | стрелок | 22 |
| Sten | дёшево, без станков | 47 деталей, точат две | труба, капли сварки | не нашёл | стрелок | 23 |
| M16 | 2,7 кг, каска на 460 м | алюминий, пластик, малый калибр | кнопка досылателя сбоку | не нашёл | стрелок | 24 |
| Ствол ружья | не разорвёт | запас прочности | толщины не видно | клеймо и диаметр | покупатель | 25 |

На что указывает метка самолёта. Деление моё **[вывод]**, сами метки из фактов.

| Указывает на | Метка | Что за ней | Что будет, если вещь изменить |
| --- | --- | --- | --- |
| деталь | треугольник катапульты (3) | заряд и шланги под обшивкой | сняли кресло, метка врёт |
| деталь | штрихи, NO STEP, NO PUSH (2) | тонкая панель | усилили панель, метка лишняя |
| деталь | «опереть до снятия» (9), вес лопасти (11), номер (30) | эта деталь, а не соседняя | меняют вместе с деталью (31) |
| состояние детали | красное под рычагом, риски у крышки (8) | заперто или нет | видна сама, пока краска цела (32) |
| зона вокруг | шеврон (4), полоса винта (6), жёлтый пояс балки (6) | воздух, где убьёт | другой двигатель, другая граница |
| пустое место внутри | CUT HERE (7) | нет балок, труб и проводов | переставили оборудование, метка опасна |
| человек | имена экипажа (38), буква E за награду | кто летает и что заслужил | сменился экипаж, вещь та же |
| договор и закон | символы НАТО, красный крест, знак страны (TM, MIL-STD-2161C) | кому помогать, чьё это | сменилось место службы, вещь та же |

Метка вблизи. Расстояние посчитано мной по факту 12 из высоты букв **[вывод]**.

| Метка | Высота букв | Читают с | Кому и когда нужна | В боевой окраске |
| --- | --- | --- | --- | --- |
| DANGER у воздухозаборника | 51 мм | 7,2–14,4 м | наземная команда, двигатель работает | остаётся, серая |
| CUT HERE | 25–51 мм | 3,6–14,4 м | пожарный, дверь заклинило | остаётся, серая |
| Предупреждение под треугольником | 19 мм | 2,7–5,4 м | спасатель, техник у кабины | остаётся, серое |
| NO STEP на армейском вертолёте | 13 мм | 1,8–3,6 м | кто лезет на борт | чёрная краска без блеска |
| Панель у маслорадиатора AH-1 | 6 мм | 0,9–1,8 м | механик, рука уже на винте | отдельного правила не нашёл |
| Имя экипажа | не нашёл | не нашёл | свои, в мирной части | снимают вместе с тенью |

Оружие: что опасно и чем это сказано.

| Что происходит | Чем сказано | Метка есть? | Факт |
| --- | --- | --- | --- |
| Ствол горячий | щиток, цевьё, ручка на стволе | в источниках не нашёл | 18 |
| Ствол горячий, щитка нет (MP 40) | ничем, рука обжигалась | в источниках не нашёл | 20 |
| Гильза вылетает | окно и выступ за ним | в источниках не нашёл | 19 |
| Можно стрелять (M249) | красное кольцо | да, цвет без слов | 18 |
| Ствол выдержал испытание | по виду не узнать | да, клеймо и диаметр | 25 |
| Коробка из старой плавки (M1903) | по виду не узнать | только серийный номер | 26 |
| Кто сделал (Германия) | по виду не узнать | код вместо имени | 39 |

## Против мысли

- **Метка не единственный след.** Факты 18, 19, 23, 27, 28, 29. Мелкую деталь закон разрешает не метить вовсе (30), а форма у
  неё есть.
- **За мысль:** разъём, литник и просевший лист рассказывают, как делали, а не что внутри опасно и что с этим делать. Слов,
  адреса и приказа в них нет **[вывод]**. Панель AH-1 (9) без надписи обманула бы любого.
- **Метка о человеке, а не о вещи.** Тот же MIL-STD-2161C разрешает на борту награду: ✔ «Squadrons selected for the battle "E"
  are entitled to display a white» дальше про букву E. Там же имя корабля и имя пилота.
- **Метка из договора.** Символы НАТО на машинах армии США держат только там, где их прочтут: ✔ «NATO symbols will be retained
  only on aircraft assigned to NATO areas» (TM 55-1500-345-23, 7-34). Вещь та же, метки разные.
- **Метка врёт.** Turbo (36) это реклама, а не строка паспорта. Дверь EC225LP (35) подписана неверно. Клеймо на расточенном
  стволе (25) стоит на месте, но уже недействительно. Зелёный ярлык (34) прочли не так, как он задуман.
- **Метка лишняя.** Стандарт МКС велит беречь место: ✔ «Decals and placards will be designed so as to minimize visual clutter» и
  ещё ✔ «Trade names will not appear on decals or placards» (SSP 50005E). Флот разрешает убрать «STEP» и «ACCESS DOOR», если они
  мешают стрелке спасателя: ✔ «may be omitted to accommodate this marking» (MIL-STD-2161C).
- **Нужна надпись, значит форма плоха.** 99% Invisible о дверях Нормана: ✔ «design elements that give you the wrong usability
  signals to the point that special signage is needed»
  https://99percentinvisible.org/article/norman-doors-dont-know-whether-push-pull-blame-design/ Так же устроены факты 1, 15 и
  36.
- **Метка не спасла.** После G-EUOE просят не краску, а конструкцию: ✔ «therefore a design solution is necessary» (32). На
  «Протоне» не сработали ни стрелка, ни штифт, ни подпись (33).
- **Временная метка опаснее постоянной.** Aeroperú 603, 2.10.1996, 70 погибших: после мойки на приёмниках давления осталась
  лента. ✔ «The use of adhesive tape coverings alone does not attract adequate attention to ensure that the coverings are
  removed before flight» https://webarchive.library.unt.edu/eot2008/20080916060229/http:/ntsb.gov/Recs/letters/1996/A96_141.pdf
- **Заметная метка бывает некрасивой.** Полосатый винт мерцает и виден, но представитель изготовителя Hartzell говорит (мнение):
  ✔ «the appearance would probably be very unappealing to many» (источник факта 6).
- **Часть паспорта безопасности живёт не на вещи.** Метры опасной зоны в книге (5), зона NTA в процедуре экипажа (15),
  термообработка в списке номеров (26). Наружу выходит не сама строка паспорта, а ссылка на неё **[вывод]**.
- **Форма не из дела.** Чистого примера «украшение без причины» не нашёл. Ближе всего «голодная лошадь» (29): рёбра видны против
  воли строителя.

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **Пять адресатов метки:** деталь, состояние, зона, пустое место, человек или закон | правило «нет детали, нет метки» ломается на «режь здесь» | метки самолёта | [аудит мысли](../design/things/idea-audit.md) | предложено |
| **Надпись последней** | форма надёжнее | MIL-STD-882E, NASA | порядок чертежа | предложено |
| **Красное под рычагом** | видно без слов, что не закрыто | MIL-STD-2161C | малый чертёж | предложено |
| **Чистая сторона** | вещь не мешает тому, кто её несёт или чинит | АК, левая сторона | «Вол», автомат | предложено |
| **Боевая окраска гасит метки, а не стирает** | свой механик прочтёт вблизи, чужой не увидит издали | MIL-STD-2161C | автомат, «Кречет» | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Предупреждения на каждой горячей части оружия | настоящее оружие говорит формой | M249, M16A2 |
| Слово, похожее на другое слово | «Turbo» прочли как «Turbine» | NTSB, AOPA |

## Идеи для видения

- Место «режь здесь» смотрят глазами: оборудование могли переставить, и чертёж об этом не знает. Готовый случай для спасателя в игре.
- Номер, за которым спрятана плохая термообработка: знающий покупатель смотрит на номер, а не на вид.

## Открытые вопросы

- [ ] Прямого запрета писать наружу слабые места не нашли. Наш закрытый паспорт держится на словах Лёши, а не на источнике.

**Чего не нашли**

- Прямого запрета «не пиши наружу слабые места» не нашёл. Есть правила об именах, заводе и яркости (10, 38, 39). ○ Буква U в
  номере башни «Абрамса» как знак урановой брони: только форумы и журнал Frag Out!, страница открылась без текста.
- ICAO: само приложение не открыл. Выдержка поиска указывает на Приложение 6, часть I, п. 6.2.4. Взял британское правило.
- Метка положения шасси: норматива не нашёл. Вместо неё защёлка лючка и крышка бака (8).
- Опасные зоны боевых самолётов в метрах по наставлениям флота не нашёл. Метры взяты у гражданского Embraer 175.
- Советские и российские нормы на технические надписи: один поиск, ничего не дал.
- Точные требования к АК (масса, длина, номер документа) не нашёл, есть только список качеств.
- Клейма советских заводов, буквы на предохранителе АК, указатель патрона в патроннике: источника с цитатой нет. Метки момента
  на винтах: только совет AOPA красить каждый крепёж, чтобы видеть, что он повернулся.
- Что на самом деле наклеено снаружи МКС, Dragon и Cygnus, не разбирал: есть стандарт, фотографий не смотрел.
- Клеймо S на винтовке 88 года после расточки патронника: хороший случай «деталь сменили, метку добавили», но страницы закрыты,
  а в открытых об этом только комментарии. В факты не взял.
- **Спор источников.** Sten: пять часов работы у Википедии для Mk III, пять с половиной у HistoryNet для Mk II. Деталей 47 или
  48 на одной и той же странице. Aeroperú: лента малярная у NTSB, у части пересказов другая.
- MP 40, StG 44, Sten, M16, MAG, M1903 и часть АК взяты из Википедии и журналов, самих запросов на оружие не видел.

## Источники

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| MIL-STD-2161C(AS), окраска и метки самолётов флота | NAVAIR, США | 2014 | частями | https://everyspec.com/MIL-STD/MIL-STD-2000-2999/MIL-STD-2161C_49692/ |
| TM 55-1500-345-23, окраска и метки | Армия США | 1986, изм. 8 1998 | частями | https://everyspec.com/ARMY/TM-Tech-Manual/TM_55-1500-345-23_5313/ |
| TO 1-1-8, изменение 26 | ВВС США | 2019 | частями | https://everyspec.com/USAF/USAF-Tech-Manuals/TO_1-1-8_CHG-26_56678/ |
| MIL-STD-882E, безопасность систем | Минобороны США | 2012 | частями | https://everyspec.com/MIL-STD/MIL-STD-0800-0899/download.php?spec=MIL-STD-882E.041682.pdf |
| MIL-STD-1472G, эргономика | Минобороны США | 2012 | частями | https://everyspec.com/MIL-STD/MIL-STD-1400-1499/MIL-STD-1472G_39997/ |
| MIL-STD-130N, изм. 1, номера на изделиях | Минобороны США | 2012 | частями | https://everyspec.com/MIL-STD/MIL-STD-0100-0299/MIL-STD-130N_CHG-1_44579/ |
| T.O. 1-1A-9, раздел о заклёпках | ВВС США | не указан | одна страница | https://aviationandaccessories.tpub.com/TM-43-0106/css/TM-43-0106_163.htm |
| 14 CFR 45.15 | FAA, текст Cornell LII | действует | да | https://www.law.cornell.edu/cfr/text/14/45.15 |
| 14 CFR 43.10 | FAA, текст Cornell LII | действует | частями | https://www.law.cornell.edu/cfr/text/14/43.10 |
| DCA23LA109, Montgomery | NTSB | 2024 | частями | https://data.ntsb.gov/carol-repgen/api/Aviation/ReportMain/GenerateNewestReport/106517/pdf |
| Отчёт о рейсе ValuJet 592 | NTSB, копия FAA | 1997 | частями | https://www.faa.gov/sites/faa.gov/files/2022-11/ValuJet592_Accident_Report.pdf |
| Письмо A-86-135, не то топливо | NTSB | 1986 | частями | https://webarchive.library.unt.edu/eot2008/20080916061237/http:/ntsb.gov/Recs/letters/1986/A86_135.pdf |
| Письмо A-96-141, Aeroperú 603 | NTSB | 1996 | да | https://webarchive.library.unt.edu/eot2008/20080916060229/http:/ntsb.gov/Recs/letters/1996/A96_141.pdf |
| Отчёт 1/2015, G-EUOE | AAIB, Британия | 2015 | частями | https://assets.publishing.service.gov.uk/media/55a4bdb940f0b61562000001/AAR_1-2015_G-EUOE.pdf |
| Директива на EC225LP | FAA | 2024 | частями | https://www.govinfo.gov/content/pkg/FR-2024-02-15/pdf/2024-03137.pdf |
| Правило о местах вскрытия, SI 2016/765 | Британия | 2016 | да | https://www.legislation.gov.uk/uksi/2016/765/schedule/6/paragraph/6/made/data.html |
| Винты и люди, AviationSafetyWorld | Flight Safety Foundation | 2006 | частями | https://flightsafety.org/asw/aug06/asw_aug06_p28-34.pdf |
| Нумерация панелей | Aero Guide | не указан | частями | https://www.aircraftsystemstech.com/p/location-numbering-systems-even-on.html |
| Не то топливо, колонка о ремонте | AOPA | 2021 | частями | https://www.aopa.org/news-and-media/all-news/2021/july/pilot/savvy-maintenance-misfueled |
| SSP 50005E, стандарт экипажа МКС | НАСА | 2006 | частями | https://everyspec.com/NASA/NASA-JSC/NASA-SSP-PUBS/SSP_50005E_29661/ |
| SSP 51721, безопасность МКС | НАСА | 2019 | частями | https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/SSP%2051721-Baseline.pdf |
| EVA-EXP-0070 D, лунный корабль | НАСА | 2023 | частями | https://ntrs.nasa.gov/api/citations/20230004284/downloads/EVA-EXP-0070_Rev%20D_Chg%201_Final_20230004284.pdf |
| Авария «Протона», июль 2013 | RussianSpaceWeb | 2013 | частями | http://www.russianspaceweb.com/proton_glonass49.html |
| Знаки на бортах судов | Port Economics, Management and Policy | не указан | частями | https://porteconomicsmanagement.org/pemp/contents/part4/terminals-and-terminal-operators/common-ship-hull-markings/ |
| The Secret Language of Ships | Hakai Magazine | 2018 | частями | https://hakaimagazine.com/videos-visuals/the-secret-language-of-ships/ |
| Merchant Shipping Act, ст. 7 | Британия | 1894 | частями | https://www.legislation.gov.uk/ukpga/Vict/57-58/60/section/7/enacted |
| Окраска кораблей флота США | FAS | не указан | частями | https://man.fas.org/dod-101/sys/ship/weaps/paint.htm |
| Тонкий лист на военных кораблях | Университет Стратклайда | 2013 | частями | https://strathprints.strath.ac.uk/42526/3/Galloway_AM_Pure_Thin_plate_buckling_mitigation_and_reduction_challenges_for_naval_ships_Jan_2013.pdf |
| FM 3-22.68, пулемёты | Армия США | 2006 | частями | https://webarchive.library.unt.edu/web/20130213212857/http:/armypubs.army.mil/doctrine/DR_pubs/dr_a/pdf/fm3_22x68.pdf |
| Патент 4691615, отражатель гильз | Л. Брантон, США | 1987 | частями | https://patents.google.com/patent/US4691615A/en |
| Законы об испытании стволов | Birmingham Proof House | не указан | частями | https://www.gunproof.com/legislation |
| Is that gun in proof? | Vintage Guns | 2019 | частями | https://www.vintageguns.co.uk/magazine/is-that-gun-in-proof- |
| The German Secret Armament Codes | Small Arms Review | не указан | частями | https://smallarmsreview.com/?p=31057 |
| Cheap Shot, история Sten | HistoryNet | не указан | частями | https://www.historynet.com/cheap-shot-how-the-sten-gun-saved-britain.htm |
| Справка об АК | Lenta.ru | не указан | частями | https://lenta.ru/lib/14161615/ |
| Статьи Википедии: ссылки в фактах 17, 18, 20–27 | Википедия | текст на 25.12.2026 | частями | https://en.wikipedia.org/wiki/StG_44 |
| Решение о табличках на цистернах | Associated Press, NBC | 2005 | частями | https://www.nbcnews.com/news/amp/wbna7425198 |
| Двери Нормана | 99% Invisible | не указан | частями | https://99percentinvisible.org/article/norman-doors-dont-know-whether-push-pull-blame-design/ |
| Покраска F-35 вручную | AFMC, ВВС США | не указан | нет, только выдержка | https://www.afmc.af.mil/News/Article-Display/Article/2887608/hand-painting-key-to-high-tech-stealth/ |
| Номера башен «Абрамса» | Frag Out! | не указан | нет, только выдержка | https://fragout.uberflip.com/i/1446249/119 |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | чертежи вещей | создано | 40 фактов |
