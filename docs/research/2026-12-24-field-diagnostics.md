# ПВ-052. How does a person find and mend a fault with their own hands, with a program that advises (Как человек сам находит и чинит поломку, а программа советует)

Status: draft, 2026-12-24, not read by Alex. One file: this English header and
the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-052 (never changed, never reused) |
| Created | 2026-12-24 |
| Checked | 2026-12-24 |
| Next check | before the next machines are moved to repair by hand, not later than 2027-03-24 |
| Kept by | the gameplay build (branch `claude/2026-12-23-gameplay`) |
| Domain | play (игра) |
| Also | interface (интерфейс) |
| Tags | repair-and-modules, body-and-hands, interface-and-help |
| Links | [The brief](../tasks/2026-12-24-field-diagnostics.md): Alex's words. [ADR 0097](../decisions/0097-the-machine-says-and-the-hands-mend.md): the decision that rests on this review. [ADR 0093](../decisions/0093-every-unit-opens-in-its-own-way.md): the eight ways to open a unit. [ПВ-006](2026-12-15-tactile-assembly-weapons.md): Pacific Drive, the damage that hints at its repair. [ПВ-028](2026-12-17-workbench-handling.md): a thing is taken where one looks and pulled along its way. [ПВ-049](2026-12-23-gameplay-layer.md): repair in Star Citizen |

---

## Вопрос

Лёша, 24.12 [А]: «при нажатии "E" починка происходит полностью автономно»;
«Экспертная система диагностического ноутбука»; «основывайся на паттернах и
антипаттернах». Как устроить поломку, чтобы искал и чинил человек, а программа помогала
и не делала за него?

Это первый из трёх вопросов задания. Рюкзак и экраны экипажа здесь не разобраны.

## Вывод в одну строку

Для поломки в поле, при том что игрок не механик, берём код-признак, один вопрос глазам,
два измерения и совет с причиной, а руки ведёт мышь; не берём ни автопочинку по клавише,
ни программу, которая сразу называет деталь. Цена: поломка занимает около минуты
вместо десяти секунд.

## Сводка

1. **Код называет признак, а не деталь.** Так говорят и автосервису, и водителю.
2. **Менять детали наугад — известная болезнь сервиса.** У неё есть имя: «пушка
   запчастями». В игре это не запрет, а цена: запасная деталь ушла, код остался.
3. **После починки проверяют.** В авиации поломку сначала подтверждают, потом
   идут по шагам, пока её не станет.
4. **Совету верят, когда он объяснён.** Это вывод работ об экспертных системах с 1970-х.
5. **Ручка, которую ведёт мышь, хороша для вещей и плоха для боя.** Поэтому ведём
   рычаги и детали, а не удары, и показываем направление стрелкой.

## Разборы

### Автосервис

- **Код.** «A code tells you where to start looking, not what to replace»
  [Motor Age](https://www.vehicleservicepros.com/service-repair/article/55412967/priced-at-zero-why-shops-keep-firing-the-parts-cannon).
  То же у [ALLDATA](https://www.alldata.com/diy-us/en/diy-tips/common-obdii-codes): код
  ведёт к системе и не называет сломавшуюся часть.
- **Догадка.** Замену по догадке без проверки там же зовут «parts cannon» и ругают.
  [Mitchell 1](https://mitchell1.com/shopconnection/diagnostics-dont-jump-to-the-wrong-conclusion)
  просит не бросать порядок проверки ради быстрого вывода: можно заменить то, что
  сломалось, и не тронуть то, почему.
- **Для Cascade:** [вывод] панель и крышка пишут «О-21 · Перегрев охлаждения», причину
  дают только глаза и щупы.

### Авиация

- **Порядок.** Сначала поломку подтверждают, потом идут по шагам поиска, «until the
  failure has been resolved». Перемежающаяся поломка возвращается, если её не нашли
  [Airbus](https://www.aircraft.airbus.com/en/newsroom/news/2022-12-intermittent-repetitive-failure).
- **Для Cascade:** [вывод] последнее слово у машины: закрыл, включил, она проверяет себя
  три секунды, и только это снимает код.

### Экспертные системы

- **MYCIN** отвечал на вопросы о том, как и почему он пришёл к решению. Авторы пишут, что
  программу скорее примут и знатоки, и новички, если она объясняет свои действия
  [Scott, Clancey, Davis, Shortliffe](https://people.dbmi.columbia.edu/~ehs7001/Buchanan-Shortliffe-1984/Chapter-18.pdf).
- **Обзор 2008 года** пересказывает опыты: советам с объяснением следуют охотнее, и
  решения становятся лучше
  [Darlington](https://www.scitepress.org/Papers/2008/10418/10418.pdf).
- **Для Cascade:** [вывод] у каждой причины доля и короткая фраза «почему»; доля меняется
  после каждого ответа, так что видно, чем он помог.

### Игры

- **Penumbra: Overture.** Предметы тянут мышью, и обзор хвалит: «Interaction is where
  Penumbra really succeeds». Удары мышью в том же обзоре названы неуклюжими
  [VideoGamer](https://www.videogamer.com/reviews/penumbra-overture-review).
- **Star Citizen, 4.5.** Инженер носит запасные предохранители, видит состояние систем на
  экране корабля и чинит узлы инструментом в руках
  [The Impound](https://theimpound.com/blogs/star-citizen-news/engineering-gameplay-guide)
  [обзор].
- **Для Cascade:** [вывод] берём запасное, которое носят с собой, и ручки под мышью; держать
  луч на детали, пока растёт полоска, не берём: это та же автопочинка.

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| код-признак, один на панель, крышку и ноутбук | искать начинают в нужном месте; BODY-3 | автосервис | `mvp-diag.json` | в ADR 0097 |
| вопрос глазам, потом два измерения | человек смотрит на машину, а не на полоску | автосервис, авиация | ноутбук | в ADR 0097 |
| доля и «почему» у каждой причины | совет, а не приказ | MYCIN | ноутбук | в ADR 0097 |
| проверка машиной после починки | ясный конец | авиация | узел | в ADR 0097 |
| ручку ведёт мышь, стрелка показывает куда | BODY-2: делает тело | Penumbra | руки | в ADR 0097 |

## Что не берём

| Что | Почему | Откуда |
| --- | --- | --- |
| починка идёт, пока держат клавишу | слова Лёши; человек только ждёт | наш ADR 0093, луч в Star Citizen |
| программа сразу называет деталь | щупы и глаза становятся не нужны | [вывод] |
| запрет чинить без диагностики | догадка — тоже игра, у неё есть цена | [вывод] |
| удары и бой жестом мыши | неуклюже даже там, где вещи тянуть приятно | Penumbra |

## Открытые вопросы

- [ ] Не долго ли: у робота починка с дорогой от сиденья и обратно заняла 42 секунды,
      человеку нужно больше. Мерить на Лёше.
- [ ] Числа совета (доли, веса ответов) — догадка агента.
- [ ] Pacific Drive смотрели раньше (ПВ-006), заново не проверяли.

## Источники

Все страницы открыты 2026-12-24.

| Источник | Автор или студия | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Priced at Zero: Why Shops Keep Firing the Parts Cannon | Noah Nelson, Motor Age | 2026-12-01 | 2026-12-24 | https://www.vehicleservicepros.com/service-repair/article/55412967/priced-at-zero-why-shops-keep-firing-the-parts-cannon |
| What Common OBD-II Codes Really Mean | James Elkins, ALLDATA | 2026-07-17 | 2026-12-24 | https://www.alldata.com/diy-us/en/diy-tips/common-obdii-codes |
| Diagnostics: Don't Jump to the Wrong Conclusion | Mitchell 1 | не указано | 2026-12-24 | https://mitchell1.com/shopconnection/diagnostics-dont-jump-to-the-wrong-conclusion |
| Intermittent repetitive failure | Airbus, FAST | 2022-12-15 | 2026-12-24 | https://www.aircraft.airbus.com/en/newsroom/news/2022-12-intermittent-repetitive-failure |
| Methods for Generating Explanations, глава 18 (прочитано начало) | Scott, Clancey, Davis, Shortliffe | 1977, в книге 1984 | 2026-12-24 | https://people.dbmi.columbia.edu/~ehs7001/Buchanan-Shortliffe-1984/Chapter-18.pdf |
| Using Explanation Facilities in Healthcare Expert Systems (прочитано начало) | Keith Darlington | 2008 | 2026-12-24 | https://www.scitepress.org/Papers/2008/10418/10418.pdf |
| Penumbra: Overture Review | Tom Orry, VideoGamer | 2007-04-05 | 2026-12-24 | https://www.videogamer.com/reviews/penumbra-overture-review |
| Star Citizen Engineering Gameplay Explained (часть прочитана в пересказе) | The Impound | 2025-12-17 | 2026-12-24 | https://theimpound.com/blogs/star-citizen-news/engineering-gameplay-guide |

Не открылись и в выводы не вошли: Brake & Front End, Destructoid о Penumbra, блог
Scopique о жалобах на инженерное дело в 4.5.

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-24 | сессия геймплея | создано | первый вопрос задания: диагностика руками и программа-советчик |
