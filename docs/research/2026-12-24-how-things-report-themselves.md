# ПВ-055. How do real things report themselves, and when do they lie (Как настоящие вещи сообщают о себе и когда врут)

Status: draft, 2026-12-24, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-055 (never changed, never reused) |
| Created | 2026-12-24 |
| Checked | 2026-12-24 |
| Next check | before signatures and sensors go into the game, not later than 2027-03-24 |
| Kept by | the blueprint audit (branch `claude/2026-12-24-blueprint-audit`) |
| Domain | play (игра) |
| Also | interface (интерфейс), tech (техника) |
| Links | [Vision](../vision.md): «Паспорт показывает заявленное, правду даёт осмотр». [Glossary](../glossary.md): the labels «испытано, рассчитано, заявлено». [ПВ-011](2026-12-12-ideas.md): sensors as a game of knowledge. [ПВ-054](2026-12-24-operation-standards-by-level.md): which operations lead to which marks. [ПВ-056](2026-12-24-truthful-worlds-in-games.md): the same question in games. [ПВ-052](https://github.com/another-worlds/cascade/blob/f3e017b2/docs/research/2026-12-24-field-diagnostics.md): a fault code names a symptom, not the cause. [ADR 0094](https://github.com/another-worlds/cascade/blob/f3e017b2/docs/decisions/0094-a-place-sees-with-things.md): a detector has coverage, delay, accuracy, honesty |

---

## Вопрос

Лёша [А]: «мир сообщает о себе и игроку и остальному миру исходя из своих реальных
характеристик», «Метка всегда должна быть правдой». Координатор разложил это на три
канала: постоянное (форма, метка), сейчас (лампа, звук, тепло, код), на расстоянии
(сигнатура для чужих датчиков). Так ли это у настоящих вещей и где они врут?

Слово «сигнатура» здесь значит «след, по которому вещь видно издалека». В нашем
[словаре](../glossary.md) оно уже занято: там вещь — «сигнатура» для уровня выше, то
есть её паспорт. Два смысла надо развести [вывод].

## Вывод в одну строку

Для мира, где вещи сами говорят о себе, при том что настоящие метки и датчики врут, берём
правило «физика не врёт, но о многом молчит, а метка — чьё-то заявление с автором,
основанием и датой», а не «метка всегда правда», чтобы игрок мог поймать расхождение;
цена: метке нужен автор и дата, а трём каналам нужен четвёртый, «кто я».

## Сводка

1. **Вес на бумаге врал так часто, что мир ввёл обязательное взвешивание.** И после этого
   у трети проверенных контейнеров вес не сошёлся в пределах 5 %.
2. **Лампа показывает не вещь, а датчик или команду.** На атомной станции Три-Майл-Айленд
   погасшую лампу приняли за закрытый клапан. Клапан был открыт.
3. **Машина часто не знает, что с ней.** У British Airways 38 % снятых «сломанных» блоков
   оказались исправны.
4. **Человек держит примерно один сигнал в десять минут.** Больше десяти за десять минут
   это уже лавина. Поэтому в хорошей кабине исправное не светится.
5. **Имя — не физика.** Номер, флаг и ответчик вещь о себе заявляет. Их выключают,
   подделывают и копируют. Это отдельный, четвёртый канал.
6. **Тепло следует из мощности, а заметность на радаре из массы не следует.** Легковая
   машина на радаре не меньше большого авиалайнера. Масса видна издалека, только когда
   вещь ускоряется.
7. **Что внутри ящика, снаружи обычно не видно.** Видно, сколько он весит и фонит ли он.

## Разборы

### 1. Метка и настоящее состояние

- **Вес.** С контейнеровоза MSC Napoli сняли около 660 сухих контейнеров и взвесили. У 137
  (20 %) вес отличался от заявленного больше чем на 3 тонны, самая большая разница 20 тонн
  ([MAIB, 1.11](https://assets.publishing.service.gov.uk/media/547c703ced915d4c0d000087/NapoliReport.pdf)).
  Причины там же (2.9): у отправителя нет весов, или он занижает вес нарочно, ради пошлины
  и дорожных пределов.
- **Место.** Из 700 контейнеров на палубе 53 (7 %) стояли не там или были не теми
  ([там же, 1.11](https://assets.publishing.service.gov.uk/media/547c703ced915d4c0d000087/NapoliReport.pdf)).
  План погрузки не врал нарочно, просто его не догнали.
- **Правило.** С 1 июля 2016 года контейнер без проверенного веса на корабль не грузят
  ([IMO](https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx)).
- **После правила.** На Ever Smart в 2017 году взвесили 107 контейнеров: у 39 (36 %) вес
  разошёлся с «проверенным» на 5 % и больше, у одного больше чем на 50 %. Но сумма почти
  совпала: 890,14 тонны против 888,62
  ([MAIB, 1.6.4](https://assets.publishing.service.gov.uk/media/5f15a2993a6f405c0f80ac37/2020-14-EverSmart-withAnnexes.pdf)).
- **Табличка опасного груза.** Из 500 проверенных контейнеров не прошли 55 %. Среди ввозных
  с опасным грузом у 39 % были неправильные таблички, у 8 % неверно назван груз
  ([данные NCB в том же отчёте, 1.6.3](https://assets.publishing.service.gov.uk/media/5f15a2993a6f405c0f80ac37/2020-14-EverSmart-withAnnexes.pdf)).
- **Метка, которую проверяет сама вещь.** Грузовую марку, черту предельной осадки, обязаны
  нанести на оба борта ([IMO](https://www.imo.org/en/OurWork/Safety/Pages/LoadLines.aspx)).
  Вода показывает правду рядом с ней. По осадке считают груз с точностью 0,5–1 %
  ([West P&I](https://www.westpandi.com/news-and-resources/loss-prevention-bulletins/inaccuracies-in-draught-surveys/)).
- **Метка о вреде, а не о содержимом.** Пустая цистерна едет с табличкой опасности, пока её
  не отмыли ([49 CFR 172.514](https://www.law.cornell.edu/cfr/text/49/172.514)).
- **Для Cascade:** [вывод] сумма врёт меньше, чем отдельная вещь. Город может верить своему
  складу, а грузчик не должен верить каждому ящику. Лучшая метка та, рядом с которой стоит
  физика: черта и вода, вес на табличке и весы в полу.

### 2. Машина рассказывает о себе

- **Лампа о команде, а не о деле.** На Три-Майл-Айленд лампа показывала, подано ли питание
  на клапан, а не открыт ли он. Погасла, и операторы решили, что клапан закрыт. Несколько
  часов они не понимали, что происходит
  ([Википедия со ссылкой на учебник NRC](https://en.wikipedia.org/wiki/Three_Mile_Island_accident)).
- **Метка закрыла лампу.** Там же один из двух огней о закрытом клапане был накрыт жёлтой
  ремонтной биркой
  ([Physics Today](https://aip.brightspotcdn.com/PTO.v33.i2.89_1.online.pdf)).
- **Датчик обманут погодой.** У рейса AF447 трубки скорости забил лёд, и показания
  разошлись ([BEA](https://bea.aero/fileadmin/uploads/tx_elyextendttnews/presentation.rapport.final.05juillet2012.en_04.pdf)).
  Самолёт был цел, врал прибор [вывод]. Экипаж не отозвался на 54 секунды сигнала сваливания
  ([AVweb](https://avweb.com/news/air-france-flight-447-final-report/)).
- **«Неисправность не найдена».** Блок снят по жалобе самодиагностики, а в мастерской цел:
  38 % у British Airways, больше половины по одному блоку у Thai Airways. Причины: скачки
  питания, слишком чуткая проверка, одна беда, которая зажигает коды у соседей
  ([Flightglobal, 1996](https://flightglobal.com/biting-into-false-alarms/10024.article)).
  Числа старые, свежих общих не нашли.
- **Чему научились.** Правило Boeing 777: «There should not be a message unless it means
  something». Если машина не уверена, пусть покажет именно это
  ([там же](https://flightglobal.com/biting-into-false-alarms/10024.article)).
- **Лампа чужих забот.** «Check engine» в машине следит за частями, которые влияют на
  выхлоп, и по ней одной трудно понять, насколько всё плохо
  ([CARB](https://ww2.arb.ca.gov/resources/fact-sheets/board-diagnostic-ii-obd-ii-systems-fact-sheet)).
  Машина сообщает то, что её обязали сообщать.
- **Дрожь.** Состояние вращающейся машины делят на четыре зоны: новая; можно работать всегда;
  можно недолго, до ремонта; опасно
  ([Beckhoff по DIN ISO 10816-3](https://infosys.beckhoff.com/content/1033/tf3600_tc3_condition_monitoring/2708344331.html)).
  Новый номер стандарта, ISO 20816, видели только в поиске **[не проверено]**.
- **Для Cascade:** [вывод] у канала «сейчас» два слоя. Первый: след самой поломки (жар, гул,
  дрожь, капли). Он не врёт. Второй: сообщение (лампа, код, экран). Это мнение датчика, и он
  может ошибиться, опоздать или молчать. Слои расходятся редко, зато это и есть работа
  механика. Продолжает ПВ-052: код называет признак, а не деталь.

### 3. Сколько сигналов держит человек

| Что меряют | Норма | Источник |
| --- | --- | --- |
| обычная работа | меньше 1 сигнала за 10 минут хорошо, 1–2 терпимо, больше 5 слишком много, больше 10 неприемлемо | [ASM и Honeywell по EEMUA 191](https://process.honeywell.com/content/dam/process/en/documents/document-lists/doc_asm-consortium/white-papers/February%2028%202005%20-%20Acheiving%20Effective%20Alarm%20System%20Performance%20Benchmarking.pdf) |
| после аварии | до 10 за первые 10 минут; 20–100 трудно; больше 100, и человек бросает систему | [там же](https://process.honeywell.com/content/dam/process/en/documents/document-lists/doc_asm-consortium/white-papers/February%2028%202005%20-%20Acheiving%20Effective%20Alarm%20System%20Performance%20Benchmarking.pdf) |
| почему именно 10 минут | столько нужно, чтобы понять, сделать и увидеть ответ машины | [IChemE](https://www.icheme.org/media/17392/lc-0151_21-lead-process-safety-metrics-alarm-rationalisation-final.pdf) |
| лавина | началась: больше 10 за 10 минут; кончилась: меньше 5 | [Chemical Engineering](https://www.chemengonline.com/alarm-management-numbers/) |
| потолок по трём стандартам (EEMUA 191, ISA-18.2, IEC 62682) | 12 в час на человека | [там же](https://www.chemengonline.com/alarm-management-numbers/) |
| важность | низкая, средняя, высокая как 80, 15 и 5 % | [там же](https://www.chemengonline.com/alarm-management-numbers/) |
| забытые сигналы, горят сутки | меньше 5 | [IChemE](https://www.icheme.org/media/17392/lc-0151_21-lead-process-safety-metrics-alarm-rationalisation-final.pdf) |

- **На деле.** Из 37 пультов к норме для аварии приблизились 2
  ([ASM и Honeywell](https://process.honeywell.com/content/dam/process/en/documents/document-lists/doc_asm-consortium/white-papers/February%2028%202005%20-%20Acheiving%20Effective%20Alarm%20System%20Performance%20Benchmarking.pdf)).
- **Усталость.** В больницах 85–99 % сигналов не требуют действия. Люди перестают слышать,
  убавляют звук или выключают
  ([Joint Commission](https://digitalassets.jointcommission.org/api/public/content/f65e5c9df2b94000a99445e0a7877007)).
- **Тёмная кабина.** В MD-11 при обычной работе все лампы на верхней панели погашены.
  Темнота сама сообщает, что всё настроено
  ([NASA NTRS](https://ntrs.nasa.gov/citations/19910001626)).
- **Для Cascade:** [вывод] молчание — тоже сообщение, и оно главное. Норма 12 в час даёт 288
  в сутки, 1 за 10 минут даёт 144. Если каждая машина зовёт раз в сто дней **[догадка]**, один
  диспетчер держит около 14 тысяч машин. Городу хватит немногих людей, если вещи зовут по
  делу. Лавину сворачивают в одну причину, а не показывают списком.

### 4. Имя — это заявление

- **Номер на корпусе.** Номер IMO даётся кораблю один раз, не меняется со сменой флага и
  наносится на корпус так, чтобы его было видно. Введён в том числе против обмана
  ([IMO](https://www.imo.org/en/ourwork/msas/pages/imo-identification-number-scheme.aspx)).
- **Выключил ответчик.** AIS — радио, которым корабль сообщает имя и место. За 2017–2019
  годы нашли больше 55 тысяч случаев, когда рыбаки вдали от берега его, похоже, выключали.
  Так скрыто до 6 % их работы. Часть случаев законна: прячутся и от пиратов, и от соседей
  ([Welch и др.](https://escholarship.org/content/qt3xs2q931/qt3xs2q931.pdf)).
- **Чужое имя в эфире.** Почти у ста военных кораблей нашли поддельные пути. Пятнадцать
  проверили спутником: на снимке в этом месте пусто
  ([Global Fishing Watch](https://globalfishingwatch.org/data/analysis-reveals-false-vessel-tracks/)).
- **Обман поставлен на поток.** У 245 танкеров около 30 % сообщений о месте ложные
  ([Maritime Executive](https://maritime-executive.com/article/study-one-third-of-ais-transmissions-from-tankers-are-false)).
- **Имя вопреки физике.** Самолёт-невидимку F-22 мог бы увидеть любой с покупным приёмником,
  потому что ответчик ADS-B сам говорит номер, место и размеры, и без шифра
  ([Defense News](https://www.defensenews.com/air/2018/01/25/gao-fix-security-flaws-or-anyone-will-be-able-to-track-a-f-22/)).
- **«Свой» есть, «чужого» нет.** Система опознавания подтверждает только своего. Молчание не
  значит «враг»: может быть поломка или мирный самолёт. Подводным лодкам такой ответчик не
  дают вовсе, он бы их выдал
  ([Википедия](https://en.wikipedia.org/wiki/Identification_friend_or_foe)).
- **Две машины, один номер.** Вор списывает номер кузова с похожей машины, делает табличку и
  ставит на краденую ([ФБР](https://www.fbi.gov/news/stories/2007/march/carcloning_032907)).
  Обе таблички выглядят честно. Враньё видно только при сверке двух баз.
- **Для Cascade:** [вывод] «кто я» нельзя посчитать из массы и тепла. Это четвёртый канал. У
  него свои свойства: можно выключить, можно подделать, можно спросить и не получить ответа.
  Интерес рождается в сверке: ответчик говорит «зерновоз», а факел говорит «крейсер».

### 5. Физические следы: что считать и чего они не скажут

| След | Закон для игры | Опора | Чего не скажет |
| --- | --- | --- | --- |
| тепло | дальность ∝ √мощность | поток падает как квадрат расстояния: [Hafemeister, ур. 4](https://scienceandglobalsecurity.org/archive/sgs01hafemeister.pdf); [Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php) | чьё это и что внутри |
| холодный корпус | дальность ∝ √площадь × температура² | [Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php) | живой ли экипаж |
| факел двигателя | дальность ∝ √(масса × ускорение × удельный импульс) | [Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php) | груз или броня эта масса |
| масса на ходу | масса = тяга / ускорение | [Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php) | массу без тяги |
| радар | дальность ∝ ⁴√(отражающая площадь) | [академия ВВС США](https://usafa-ece.github.io/ece-495-ew/block01/L03_RadarRangeEquation_Reading.html); [ВМС США, FAS](https://man.fas.org/dod-101/navy/docs/es310/radarsys/radarsys.htm) | размер и массу |
| звук | вдвое дальше значит на 6 дБ тише; дальность ∝ √(мощность звука) | потери 20 log r: [FAS, гл. 8](https://man.fas.org/dod-101/navy/docs/fun/part08.htm) | ничего через вакуум [вывод] |
| железо (магнит) | дальность ∝ ∛масса; тонна стали заметна на 30 м | [Geometrics](https://geometrics.com/support/how-far-can-a-magnetometer-see) | не железо: титан, пластик, воду |
| излучение | есть или нет, потом разбор | [PNNL](https://www.pnnl.gov/news-media/radiation-detectors-us-ports-entry-now-operate-more-effectively-efficiently) | бомба это или плитка |

- **Тепло держит закон хорошо.** По таблицам Хафемейстера телескоп на 1,6 м видит шар с
  0,3 кВт тепла за 10 тысяч км, источник на 4,1 кВт за 40 тысяч, реактор на 2400 кВт за 800
  тысяч ([Hafemeister, табл. 1 и 4](https://scienceandglobalsecurity.org/archive/sgs01hafemeister.pdf)).
  Наша подгонка: **километры ≈ 18 000 × √киловатты**, ошибка до 25 % [вывод].
- **Тепло выдаёт режим.** По цвету излучения меряют температуру. Реактор узнают по горячему
  радиатору, 800 К. Через 20 часов после остановки радиатор остывает до 270 К, и корабль
  не отличить от обычного спутника
  ([там же](https://scienceandglobalsecurity.org/archive/sgs01hafemeister.pdf)).
  Выключенный не исчезает, он становится безликим [вывод].
- **«Видно» и «кто это» — разное.** Датчик тепла даёт яркость, температуру и то, что
  точка движется. Опознать цель он не может
  ([Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php)).
- **Радар опровергает «сигнатура из массы».** Отражающая площадь: человек 1 м², велосипед 2,
  истребитель 6, средний авиалайнер 40, большой 100, легковая машина 100–200
  ([MIT Lincoln Laboratory](https://www.ll.mit.edu/media/6956)). Решают форма, поворот и
  покрытие. Уголок с ребром 1,5 м отражает как корабль, около 20 000 м²
  ([Википедия](https://en.wikipedia.org/wiki/Radar_cross_section)). Яхтам такие отражатели
  вешают нарочно, чтобы их заметили
  ([QinetiQ](https://assets.publishing.service.gov.uk/media/547c705540f0b6024400008d/Radar_reflectors_report.pdf)).
- **Прятаться от радара дорого.** Площадь меньше в 1000 раз, а дальность только в 5,6 раза
  ([академия ВВС США](https://usafa-ece.github.io/ece-495-ew/block01/L03_RadarRangeEquation_Reading.html)).
- **Звук узнаёт лично.** По шуму винта военные определяют класс корабля, а часто и сам корабль
  ([NOAA PMEL](https://pmel.noaa.gov/acoustics/env-noise/ronbrown.html)). Из всех
  следов он ближе всего к имени, и подделать его труднее, чем радио [вывод].
- **Ворота с датчиком излучения** звенят от плитки и гранита. Новая настройка убрала 78 %
  тревог в портах, всего больше 230 тысяч в год
  ([PNNL](https://www.pnnl.gov/news-media/radiation-detectors-us-ports-entry-now-operate-more-effectively-efficiently)).
- **Для города важно.** [вывод] Масса, мощность и тепло складываются. Тепло завода равно
  сумме тепла его машин, и паспорт верхнего уровня считает это бесплатно. Отражающая площадь,
  имя, код и метка не складываются. Значит, на уровне города честно считать тепло, массу и
  поток, а метки поднимать только у своих дверей.

### 6. Прячут, подменяют, притворяются

- **Муляж без тяги.** В пустоте лёгкий шарик летит точно так же, как тяжёлая боеголовка
  ([UCS и MIT, гл. 6](https://dgi.umd.edu/sites/default/files/2019-08/2000-UCS-CM.pdf)).
  Пока вещь не толкают, её масса не видна.
- **Муляж с тягой.** Он должен иметь ту же массу и двигатель, иначе факел его выдаст. Выходит
  почти второй корабль. Лучший способ спрятаться: идти среди торговых
  ([Atomic Rockets](https://www.projectrho.com/public_html/rocket/spacewardetect.php)).
- **Чужой флаг.** Британские суда-ловушки выглядели торговцами под торговым флагом. Открывая
  огонь, они поднимали военный
  ([Smithsonian](https://www.smithsonianmag.com/history/how-britains-secret-decoy-ships-outfoxed-german-u-boats-during-world-war-i-180986044)).
  Правила морской войны запрещают атаковать под ложным флагом
  ([Lieber Institute](https://lieber.westpoint.edu/san-remo-newport-manuals-law-naval-warfare/)).
- **Поддельный документ.** Одна фирма за 2019–2023 годы продала больше 60 тысяч деталей
  авиадвигателей с поддельными свидетельствами. Их правил на домашнем компьютере один
  человек. Поймали, когда завод не узнал свою бумагу
  ([SFO](https://www.gov.uk/government/news/sfo-secures-4-year-prison-sentence-for-aircraft-parts-fraud)).
- **Настоящая метка несёт автора.** На бирке «не включать» обязано стоять имя того, кто её
  повесил ([OSHA 1910.147](https://www.law.cornell.edu/cfr/text/29/1910.147)). В записи об
  осмотре контейнера хранят дату и того, кто смотрел
  ([49 CFR 452.3](https://www.law.cornell.edu/cfr/text/49/452.3)).

**Выживает ли «метка всегда правда»?** В прямом виде нет. Ниже форма, в которой выживает
[вывод]:

| Слой | Что обещаем | Чем нарушается | Кто отвечает |
| --- | --- | --- | --- |
| **след** (жар, вес, дрожь, тяга) | не врёт никогда | ничем; датчик может ошибиться | физика |
| **черта** (опасная зона, путь, место, предел) | правда, пока цел чертёж; выводится, а не рисуется | перестройкой, которую не записали | планировка |
| **заявление** (груз, вес, дата осмотра, имя, флаг) | правда о том, **кто, когда и на каком основании** это сказал | обманом, ошибкой или событием, которое никто не записал | автор метки |
| **сообщение** (лампа, код, экран) | правда о том, что видит датчик | поломкой, помехой, лавиной | прибор |

Одной фразой: **у любой неправды в мире есть автор, след и способ проверки.** Метка, которая
врёт, потому что ошиблись мы, — баг. Метка, которая врёт, потому что соврал отправитель, —
игра. Это прямо продолжает наш принцип о паспорте и осмотре и наш
[ADR 0049](../decisions/0049-wear-is-the-history-of-events.md): стандартное портят события.

### 7. Кому что видно

- **Один паспорт, три допуска.** В ЕС у больших батарей с 18 февраля 2027 года будет
  электронный паспорт. Часть открыта всем, часть только тем, у кого законный интерес
  (ремонт, разборка), часть только надзору
  ([Регламент 2023/1542, ст. 77](https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1542)).
  Отвечает за правду тот, кто выпустил батарею. Это почти готовый образец для Cascade.
- **Номер всем, хозяин не всем.** Дрон обязан вещать номер, место и место пилота. Для
  временных номеров задумано, что связать их с хозяином смогут только надзор и полиция
  ([FAA](https://www.faa.gov/uas/getting_started/remote_id/3-RID-Remote_ID_Main)).
- **Спор о табличках.** В 2004 году в США думали снять надписи и таблички с цистерн с ядовитым
  газом, чтобы не помогать террористам
  ([Federal Register](https://www.federalregister.gov/documents/full_text/xml/2004/08/16/04-18705.xml)).
  В 2005 году решили оставить: пожарным они нужнее
  ([Progressive Railroading](https://www.progressiverailroading.com/rail_industry_trends/news/Railroads-chemical-shippers-should-continue-to-label-haz-mat-carrying-rail-cars-DHS-says--8320)).
- **Знак, который видит только прибор.** На военные машины вешают панели: в тепловой прицел
  их видно как «свой» ([Википедия](https://en.wikipedia.org/wiki/Combat_Identification_Panel)).
- **Приглушённый знак.** На камуфляже эмблему делают серой и контурной, иногда чтобы она не
  светилась в инфракрасном
  ([Википедия](https://en.wikipedia.org/wiki/Military_aircraft_insignia)).

| Кто | Что читает | Чего ему не говорят |
| --- | --- | --- |
| прохожий | опасно, нельзя, сюда, номер | что ценного внутри и кто хозяин |
| работник | место, предел, порядок | почему такой предел |
| механик | код, следы, историю ремонта | груз и маршрут |
| инспектор | номер, пломбу, вес, бумаги | он сверяет, а не верит |
| диспетчер | имя, место, очередь, просьбу | внутренние поломки, если не попросили помощи |
| враг | тепло, факел, отражение, шум | имя и груз; их он угадывает |

Таблица о ролях — наш **[вывод]** из примеров выше. Правило для метки снаружи: **опасность
пишут всегда, ценность не пишут никогда.**

## Сравнение

| Канал | Что выдаёт | Чего не выдаёт | Как далеко, закон | Кто читает | Как врёт |
| --- | --- | --- | --- | --- | --- |
| черта и форма | путь, опасность, предел | состояние | глазом, по размеру букв | все рядом | устарела после перестройки |
| ярлык, документ | груз, вес, дата, автор | правду ли написал | вплотную | работник, инспектор | обман, ошибка, подделка |
| лампа, код, экран | мнение датчика | причину | комната | оператор, механик | датчик, помеха, лавина |
| след поломки | жар, дрожь, течь | где именно началось | рядом, рукой и ухом | механик | не врёт, но путает |
| тепло | мощность, режим | имя, груз | √мощность | все с датчиком | радиатор отвернули, реактор остыл |
| факел | тягу, с ускорением массу | что это за масса | √(масса × ускорение × импульс) | все с датчиком | почти никак |
| радар | что-то есть, где, как быстро | массу, размер, имя | ⁴√площадь | тот, кто сам светит | форма, покрытие, уголок |
| звук | машину, винт, ход | груз | √мощность, −6 дБ на удвоение | на борту, в воздухе, в воде | глушат, прячут в шуме |
| имя, ответчик | кем назвался | кто на деле | как далеко слышно радио | все | выключен, подделан, скопирован |

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| четвёртый канал «кто я» | имя не выводится из физики; сверка имени и следа — это игра | AIS, IFF, номера | язык чертежа, сигнатуры | предложено |
| у заявления есть автор, дата, основание («испытано», «рассчитано», «заявлено») | «метка всегда правда» в форме, которая выживает | OSHA, контейнеры, авиадетали | паспорт, ярлык груза | предложено |
| два слоя у состояния: след и сообщение | механик ловит расхождение | Три-Майл-Айленд, AF447, BITE | машины, коды ПВ-052 | предложено |
| тёмная кабина: исправное не светится | меньше шума, видна беда | MD-11 | панели, станция, город | предложено |
| предел сигналов: 1 за 10 минут, лавина после 10, важность 80/15/5 | есть чем мерить шум | EEMUA 191, ISA-18.2 | пульты, диспетчер | предложено |
| тепло и тяга из мощности и массы, дальность через корень | честная сигнатура, считается дёшево | Hafemeister, Atomic Rockets | корабли, станции | предложено |
| радар: свой параметр у формы и покрытия, дальность через корень четвёртой степени | масса его не даёт | MIT, академия ВВС США | корабли, контейнеры | предложено |
| сверка: весы в полу, осадка, толчок буксира | правда рядом с меткой | MAIB, грузовая марка | причал, склад | предложено |
| три допуска к одному паспорту | читают одно, видят разное | паспорт батареи ЕС | паспорт вещи | предложено |

## Что не берём

| Что | Почему | Откуда |
| --- | --- | --- |
| «метка всегда правда» без оговорок | в жизни не так, и пропадают контрабанда, осмотр и ошибка | разделы 1, 4, 6 |
| «сигнатура следует из массы» | верно только для тяги; радар и имя её не слушают | раздел 5 |
| груз виден на расстоянии | снаружи видны масса и излучение, а не содержимое; врагу это лишний подарок | разделы 5, 7 |
| частая ложь ради интереса | игрок перестанет верить всему, как врачи и сёстры перестают слышать сигналы | Joint Commission |
| лампа на каждой исправной вещи | шум; темнота говорит лучше | MD-11 |
| точный расчёт отражения по форме корабля | дорого и не видно игроку; хватит одного числа на корпус [вывод] | MIT |

## Открытые вопросы

- [x] Как часто врать. Ответ Лёши, 24 декабря: почти никогда, «подавляющее количество разметки
      врать не должно» ([его слова](../design/blueprint/README.md#ответ-лёши-на-вопрос-1)).
      Наше предложение «одно заявление из двадцати» снято.
- [ ] Как игрок узнаёт, что ложь — не баг. Предложение: у каждой лжи есть второй канал,
      который её выдаёт, на расстоянии вытянутой руки [вывод].
- [ ] Масштаб дальностей. По честному закону корабль видно за сотни тысяч километров. Нужен ли
      общий множитель датчиков, решать до боя кораблей.
- [ ] Каким словом звать след на расстоянии, если «сигнатура» уже значит паспорт в словаре.
- [ ] Сеть: чужому игроку сервер шлёт только то, что видит его датчик, иначе правду прочтёт
      чит [вывод]. Не исследовано.

## Источники

Все страницы открыты 2026-12-24. Из длинных отчётов прочитаны нужные разделы.

| Источник | Автор | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Verification of the gross mass of a packed container | IMO | не указано | 2026-12-24 | https://www.imo.org/en/ourwork/safety/pages/verification-of-the-gross-mass.aspx |
| MSC Napoli, отчёт | MAIB | 2008 | 2026-12-24 | https://assets.publishing.service.gov.uk/media/547c703ced915d4c0d000087/NapoliReport.pdf |
| Ever Smart, отчёт 14/2020 | MAIB | 2020-07 | 2026-12-24 | https://assets.publishing.service.gov.uk/media/5f15a2993a6f405c0f80ac37/2020-14-EverSmart-withAnnexes.pdf |
| Load Lines, 1966 | IMO | не указано | 2026-12-24 | https://www.imo.org/en/OurWork/Safety/Pages/LoadLines.aspx |
| Inaccuracies in Draught Surveys | West P&I | не указано | 2026-12-24 | https://www.westpandi.com/news-and-resources/loss-prevention-bulletins/inaccuracies-in-draught-surveys/ |
| 49 CFR 172.514 | США, копия Cornell LII | действует | 2026-12-24 | https://www.law.cornell.edu/cfr/text/49/172.514 |
| 49 CFR 452.3 | США, копия Cornell LII | действует | 2026-12-24 | https://www.law.cornell.edu/cfr/text/49/452.3 |
| 29 CFR 1910.147 | OSHA, копия Cornell LII | действует | 2026-12-24 | https://www.law.cornell.edu/cfr/text/29/1910.147 |
| Three Mile Island accident | Википедия | живая | 2026-12-24 | https://en.wikipedia.org/wiki/Three_Mile_Island_accident |
| Заметка о докладе Кемени | Physics Today, т. 33, № 2 | 1980 | 2026-12-24 | https://aip.brightspotcdn.com/PTO.v33.i2.89_1.online.pdf |
| AF447, показ итогового отчёта | BEA | 2012-07-05 | 2026-12-24 | https://bea.aero/fileadmin/uploads/tx_elyextendttnews/presentation.rapport.final.05juillet2012.en_04.pdf |
| Air France Flight 447 Final Report | AVweb | 2012 | 2026-12-24 | https://avweb.com/news/air-france-flight-447-final-report/ |
| Biting into false alarms | Flightglobal | 1996-03-20 | 2026-12-24 | https://flightglobal.com/biting-into-false-alarms/10024.article |
| OBD II Systems Fact Sheet | CARB | 2019-09-19 | 2026-12-24 | https://ww2.arb.ca.gov/resources/fact-sheets/board-diagnostic-ii-obd-ii-systems-fact-sheet |
| Vibration assessment | Beckhoff | не указано | 2026-12-24 | https://infosys.beckhoff.com/content/1033/tf3600_tc3_condition_monitoring/2708344331.html |
| Achieving Effective Alarm System Performance | Reising, Montgomery, ASM | 2005-04 | 2026-12-24 | https://process.honeywell.com/content/dam/process/en/documents/document-lists/doc_asm-consortium/white-papers/February%2028%202005%20-%20Acheiving%20Effective%20Alarm%20System%20Performance%20Benchmarking.pdf |
| Alarm Management By the Numbers | Kim VanCamp, Chemical Engineering | 2016-03-01 | 2026-12-24 | https://www.chemengonline.com/alarm-management-numbers/ |
| Lead process safety metrics: alarm rationalisation | IChemE | 2021-11 | 2026-12-24 | https://www.icheme.org/media/17392/lc-0151_21-lead-process-safety-metrics-alarm-rationalisation-final.pdf |
| Sentinel Event Alert 50 | Joint Commission | 2013-04-08 | 2026-12-24 | https://digitalassets.jointcommission.org/api/public/content/f65e5c9df2b94000a99445e0a7877007 |
| Douglas flight deck design philosophy (аннотация) | Paul Oldale, NASA NTRS | 1990-10 | 2026-12-24 | https://ntrs.nasa.gov/citations/19910001626 |
| IMO identification number schemes | IMO | не указано | 2026-12-24 | https://www.imo.org/en/ourwork/msas/pages/imo-identification-number-scheme.aspx |
| Hot spots of unseen fishing vessels | Welch и др., Science Advances | 2022-11 | 2026-12-24 | https://escholarship.org/content/qt3xs2q931/qt3xs2q931.pdf |
| Systematic Data Analysis Reveals False Vessel Tracks | Global Fishing Watch, SkyTruth | 2021-07-29 | 2026-12-24 | https://globalfishingwatch.org/data/analysis-reveals-false-vessel-tracks/ |
| Large Share of AIS Transmissions From Tankers are False | Maritime Executive | 2026-12-15 | 2026-12-24 | https://maritime-executive.com/article/study-one-third-of-ais-transmissions-from-tankers-are-false |
| GAO: Fix security flaws… F-22 | Defense News | 2018-01-25 | 2026-12-24 | https://www.defensenews.com/air/2018/01/25/gao-fix-security-flaws-or-anyone-will-be-able-to-track-a-f-22/ |
| Identification friend or foe | Википедия | живая | 2026-12-24 | https://en.wikipedia.org/wiki/Identification_friend_or_foe |
| Remote ID, памятка | FAA | не указано | 2026-12-24 | https://www.faa.gov/uas/getting_started/remote_id/3-RID-Remote_ID_Main |
| New Auto Theft: Car Cloning | ФБР | 2007-03-29 | 2026-12-24 | https://www.fbi.gov/news/stories/2007/march/carcloning_032907 |
| Infrared Monitoring of Nuclear Power in Space | David Hafemeister, Science & Global Security | 1989 | 2026-12-24 | https://scienceandglobalsecurity.org/archive/sgs01hafemeister.pdf |
| Detection in Space Warfare | Atomic Rockets, с письмами John Schilling и Ken Burnside | живая | 2026-12-24 | https://www.projectrho.com/public_html/rocket/spacewardetect.php |
| The Radar Range Equation | академия ВВС США, курс ECE 495 | не указано | 2026-12-24 | https://usafa-ece.github.io/ece-495-ew/block01/L03_RadarRangeEquation_Reading.html |
| Radar systems, ES310 | ВМС США, копия FAS | не указано | 2026-12-24 | https://man.fas.org/dod-101/navy/docs/es310/radarsys/radarsys.htm |
| Radar Cross Section, лекция | MIT Lincoln Laboratory | не указано | 2026-12-24 | https://www.ll.mit.edu/media/6956 |
| Radar cross section | Википедия | живая | 2026-12-24 | https://en.wikipedia.org/wiki/Radar_cross_section |
| Radar reflectors report | QinetiQ для MAIB | 2007-03 | 2026-12-24 | https://assets.publishing.service.gov.uk/media/547c705540f0b6024400008d/Radar_reflectors_report.pdf |
| Fundamentals of Naval Weapons Systems, гл. 8 | ВМС США, копия FAS | не указано | 2026-12-24 | https://man.fas.org/dod-101/navy/docs/fun/part08.htm |
| Ship noise, Ronald H. Brown | NOAA PMEL | не указано | 2026-12-24 | https://pmel.noaa.gov/acoustics/env-noise/ronbrown.html |
| How far can a magnetometer see | Geometrics, продавец | 2021-07-09 | 2026-12-24 | https://geometrics.com/support/how-far-can-a-magnetometer-see |
| Radiation detectors at US ports | PNNL | 2016-01-04 | 2026-12-24 | https://www.pnnl.gov/news-media/radiation-detectors-us-ports-entry-now-operate-more-effectively-efficiently |
| Countermeasures | UCS и MIT Security Studies | 2000-04 | 2026-12-24 | https://dgi.umd.edu/sites/default/files/2019-08/2000-UCS-CM.pdf |
| Britain's secret decoy ships | Smithsonian | 2025-02-18 | 2026-12-24 | https://www.smithsonianmag.com/history/how-britains-secret-decoy-ships-outfoxed-german-u-boats-during-world-war-i-180986044 |
| San Remo and Newport Manuals | Lieber Institute | не указано | 2026-12-24 | https://lieber.westpoint.edu/san-remo-newport-manuals-law-naval-warfare/ |
| 4-year prison sentence for aircraft parts fraud | SFO | 2026-02-23 | 2026-12-24 | https://www.gov.uk/government/news/sfo-secures-4-year-prison-sentence-for-aircraft-parts-fraud |
| Регламент (ЕС) 2023/1542 о батареях, ст. 77–78 | ЕС | 2023-07 | 2026-12-24 | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1542 |
| Rail security for toxic inhalation hazard materials | DOT и DHS, Federal Register | 2004-08-16 | 2026-12-24 | https://www.federalregister.gov/documents/full_text/xml/2004/08/16/04-18705.xml |
| Keep labelling haz-mat rail cars, DHS says | Progressive Railroading | 2005-04-11 | 2026-12-24 | https://www.progressiverailroading.com/rail_industry_trends/news/Railroads-chemical-shippers-should-continue-to-label-haz-mat-carrying-rail-cars-DHS-says--8320 |
| Combat Identification Panel | Википедия | живая | 2026-12-24 | https://en.wikipedia.org/wiki/Combat_Identification_Panel |
| Military aircraft insignia | Википедия | живая | 2026-12-24 | https://en.wikipedia.org/wiki/Military_aircraft_insignia |

Не открылись и в выводы не вошли: отчёты GAO об ADS-B и о воротах с датчиками, учебник NRC о
Три-Майл-Айленд (взят пересказ), справочник ВМС США по радиоборьбе, текст руководства
Сан-Ремо, DOSITS о шуме кораблей, FHWA о взвешивании грузовиков на ходу, показ Airbus о тёмной
кабине, источники об инкассаторских машинах без надписей. Сами EEMUA 191, ISA-18.2 и ISO 20816
платные: числа взяты из статей о них.

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-24 | аудит чертежа | создано | первый разбор: метка, самодиагностика, тревоги, имя, физические следы, обман, допуск |
