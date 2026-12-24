# Proposals to other documents (Предложения к документам)

Status: draft, 2026-12-24. Nothing here is applied: the audit
([ПВ-058](../../research/2026-12-24-blueprint-audit.md)) changes no rule, no vision and no
code. Each line waits for the one who decides.

---

## Решает Лёша

| Документ | Сейчас | Предложение | Зачем |
| --- | --- | --- | --- |
| [vision.md](../../vision.md), принципы | «Паспорт показывает заявленное, правду даёт осмотр» | дописать: «Механика не врёт. Метка помогает: её ставят, чтобы сообщить миру нужное, и почти всегда она честная. Соврать может только тот, у кого есть интерес» | смысл решил Лёша 24 декабря ([его слова](README.md#ответ-лёши-на-вопрос-1)); в само видение строку вносим только с его ОК |
| [rules/world.md](../../rules/world.md) | правила нет | новое правило, текст ниже: «Никто не знает больше своих датчиков» | сейчас пират знает груз без прибора. Смысл совпадает с [ответом 4](signatures.md#ответ-лёши-на-вопрос-4), сам текст правила Лёша не видел |
| [rules/world.md](../../rules/world.md) | правила нет | новое правило, текст ниже: «Кто летит, тот по делу» | 108 видимых судов ничего не везут. Смысл решён [ответом 2](README.md#ответы-лёши-на-вопросы-2-3-и-4), сам текст правила Лёша не видел |
| [plans/mvp-minimum.md](../../plans/mvp-minimum.md) | рейса воды нет | добавить [первый разрез](plan.md) или решить, что он позже | это новая работа в плане |

Текст правил на английском, как в папке `rules/`:

> **WORLD-5. Nobody knows more than their senses.** Every actor (a player, a guard, a
> pirate, a dispatcher, a machine) MUST act only on what its eyes, instruments or papers
> could tell it. **Check.** The code that decides for an actor reads its perceptions, never
> the state of another thing. Test: hide the cargo from every sensor, and the pirate's
> choice does not change with the cargo.

> **WORLD-6. What moves has an errand.** A ship, a cart or a person that the player can
> reach or follow MUST have a real trip, load or purpose in the core. Far scenery that
> nobody can reach MAY be a picture and MUST be marked so in the data. **Check.** Every
> moving thing within reach names its trip.

## Решает технический директор (Claude), после слова Лёши об идее

| Документ | Предложение | Зачем |
| --- | --- | --- |
| новый ADR | «Метка знает, откуда её слова»: место из планировки, у слов источник (планировка, свойство, человек, событие), у огня датчик | на корабле 132 метки поставлены числами вручную |
| новый ADR, вместе с [сигнатурами](signatures.md) | «След считается из деталей»: руками числа пишем только у детали, выше сумма; поправка корпуса только с причиной в мире | в Star Citizen заметность для радара вписана руками ([ПВ-056](../../research/2026-12-24-truthful-worlds-in-games.md)) |
| новый ADR | «Ядро отдаёт экрану только то, что можно узнать» | в сетевой игре иначе не спрятать; переделывать потом дорого |
| [glossary.md](../../glossary.md) | добавить слова: работа, место, метка, след, заявление, сводка, читатель | одни слова в документах и коде |
| [ADR 0005](../../decisions/0005-the-passport-is-the-contract.md) | проверить, может ли `Passport` нести «занято, ждут, отказы» | это сводка узла потока, в паспорте её пока нет |

## Решают хозяева других веток

| Ветка | Что нашли | Предложение |
| --- | --- | --- |
| чертёж, [ПВ-051](https://github.com/another-worlds/cascade/blob/d292a29b/docs/research/2026-12-23-world-from-a-drawing.md) | «Убери узел, и метка уйдёт вместе с ним» для корабля не работает: убрали модуль, ушло 0 меток из 4 | поправить строку и дописать журнал пополнений |
| геймплей, [ADR 0086](https://github.com/another-worlds/cascade/blob/f3e017b2/docs/decisions/0086-an-estimate-between-the-ports.md) | в тексте восемь судов, в данных десять имён | поправить число |
| геймплей, `atc.rs` | 14 челноков летают по кругу для вида; диспетчер знает один причал, ответа «занято» и очереди нет | заменить челноки десятью судами из `lanes.rs`; отказ говорит почему, до какого времени, где ждать и что можно вместо ([ПВ-057](../../research/2026-12-24-flows-of-people-ships-cargo.md)) |
| геймплей, `pirate.rs` | маяк пирата включается по функции `carries_cargo()` | решать по следу: вес, тепло, ход |
| геймплей, [ADR 0094](https://github.com/another-worlds/cascade/blob/f3e017b2/docs/decisions/0094-a-place-sees-with-things.md) | рамка узнаёт оружие по записи «класс: оружие» | рамка сообщает «плотный металл, 3 кг», решает сторож |
| станция, [отчёт](https://github.com/another-worlds/cascade/blob/c8cfcdc0/docs/design/main-station/README.md) | «Длина очереди говорит, как дела у порта» верно только при перегрузке: в обычный день очередь пустая у здорового порта и у порта, которому скоро станет плохо | главным знаком считать мачту со свободными местами, она у станции уже придумана; очередь вторым числом |
| город, модель движения | машины заменить кораблями целиком нельзя | кораблями сделать груз и челноки, внутри города шаг, лифты и поезда; сначала считать площадки, потом небо: 30 судов над городом просят 80–100 мест |
