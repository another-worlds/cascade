# ПВ-068. How is help called to a broken machine, and what does it cost (Как зовут помощь к сломанной машине и чего она стоит)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and
the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-068 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | before the missions of a repairman are built, not later than 2027-03-25 |
| Kept by | the gameplay build (branch `claude/2026-12-23-gameplay`) |
| Domain | play (игра) |
| Also | — |
| Tags | repair-and-modules, missions, economy |
| Links | [The brief](../tasks/2026-12-24-repair-in-the-world.md): Alex's words. [ADR 0106](../decisions/0106-a-repairman-on-call-and-a-shelf-that-empties.md): the decision that rests on this review. [ПВ-052](2026-12-24-field-diagnostics.md): the order in which he works too |

---

## Вопрос

Лёша: «Хотим мы, чтобы к нам условно приезжал механик со всеми запчастями по вызову». Как вызов устроен у
других: кто едет, когда называют цену, когда отказывают, что бывает без материала?

## Вывод в одну строку

Для вызова помощи берём человека, который едет сам, называет цену по частям до согласия и отказывает
сразу с причиной, а не мгновенную услугу по кнопке, чтобы дальнее место оставалось дальним; цена — ожидание.

## Сводка

1. В Star Citizen на маяк заправки прилетает корабль-NPC, называет цену и заправляет после согласия.
2. Если рядом бой, он улетает, не начав. Вызвать может только пилот без розыска.
3. Ремонт в ангаре корабля-носителя тратит материал (RMC): мало материала — ремонта нет совсем.
4. У маяков между игроками плату снимают при создании маяка и переводят исполнителю в конце.
5. В настоящей помощи грузовикам цену складывают из выезда, дороги, работы и деталей, а после осмотра уточняют.

## Разборы

**Star Citizen, вопросы и ответы о 4.8** (14 мая 2026). «an NPC ship will arrive, quote a price, and provide fuel once
accepted»; «if you are in active combat when the NPC ship arrives, it will leave without initiating the refueling
process»; о ремонте в ангаре: «If insufficient RMC is available, no repairs occur». Маяк ремонта для игроков там не описан.

**Star Citizen, маяки услуг** (вики, правка 18 апреля 2023). «Payment amount will be deducted at the time of beacon
creation»; маяк можно отменить в любой момент; возвращают ли деньги, страница не говорит.

**Помощь грузовикам на дороге, LogRock** (19 февраля 2026). Порядок: заявка, проверка, время приезда, мастер в пути, осмотр,
уточнённая смета, ремонт, чек по строкам. В глуши ждут часами. Страница советует заранее спросить о плате за отмену.

**Fuel Rats, Elite Dangerous** (PC Gamer, 22 июня 2022). Спасатели — живые игроки, которые летят сами; одна экспедиция заняла
600 часов. Прочитана часть статьи.

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| помощник едет сам и по пути его видно | WORLD-2, даль остаётся далью | Star Citizen, Fuel Rats | машина гаража | в ADR 0106 |
| цена до согласия, по строкам | понятно, за что платишь | Star Citizen, LogRock | браслет | в ADR 0106 |
| деньги в залог сразу | исполнитель не рискует | маяки Star Citizen | счёт `aid` | в ADR 0106 |
| под огнём не работает | опасное место опасно и для него | Star Citizen | отказ и разворот | в ADR 0106 |
| без материала ремонта нет | материал что-то значит | Star Citizen, RMC | полка гаража | в ADR 0106 |

## Что не берём

| Что | Почему | Откуда |
| --- | --- | --- |
| ремонт почти мгновенно | «almost instantly» убирает работу с глаз; у нас её видно | ангары Star Citizen |
| смета растёт после осмотра | неприятный сюрприз; у нас названа верхняя граница | LogRock |
| эвакуатор | машину чинят на месте, буксира в MVP нет | LogRock |

## Открытые вопросы

- [ ] Не долго ли ждать: полторы минуты у «Купола», до пяти у дальних мест. Смотреть на Лёше.
- [ ] Числа цены — догадка агента.

## Источники

| Источник | Автор или студия | Опубликован | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Q&A: Alpha 4.8 New Features & Content (первая часть) | Cloud Imperium Games, копия на Star Citizen Wiki | 2026-05-14 | 2026-12-25 | https://starcitizen.tools/Comm-Link:Q%26A_-_Alpha_4.8_New_Features_%26_Content |
| Service beacon | Star Citizen Wiki | правка 2023-04-18 | 2026-12-25 | https://starcitizen.tools/Service_beacon |
| Semi Truck Roadside Service | Daniel Summers, LogRock | 2026-02-19 | 2026-12-25 | https://www.logrock.com/commercial-truck-insurance/semi-truck-roadside-service/ |
| Meet the Fuel Rats (часть) | Wes Fenlon, PC Gamer | 2022-06-22 | 2026-12-25 | https://www.pcgamer.com/meet-the-fuel-rats-the-fearless-space-paramedics-of-elite-dangerous/ |

О вызове помощи в SnowRunner, Pacific Drive и Euro Truck Simulator 2 поиск ничего пригодного не дал.

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | сессия геймплея | создано | короткий поиск перед ремонтником на вызов |
