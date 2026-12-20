# Документация Cascade

> Карта всех документов проекта. Норма (`rules/`, `decisions/`) обязательна
> для всех агентов, остальное объясняет. Каждый файл в `docs/` указан в
> `README.md` своей папки, а каждая папка указана здесь; это проверяет CI
> (`node scripts/check-docs.mjs`). Устройство карты: [ADR 0019](decisions/0019-docs-architecture.md).

Человеку: начни с «Где мы сейчас», затем «Что нельзя нарушать».
Агенту: `AGENTS.md` → этот файл → `README.md` нужной папки → документ.
Карта по-русски, остальные документы по-английски с русскими названиями в
скобках.

## Где мы сейчас

- [Вехи и статус](checkpoints.md): что сделано и что дальше
- [Конец грейбокса](plans/greybox-end.md): этапы А и Б, бесшовность, критерии (активный план, ведёт Claude)
- [Реестр ввода видения](plans/first-day-intake/README.md): что перенести из срезов в первый день; переносится только с ОК Лёши и Миши (временный, до сборки дня)
- [Задания агентам](tasks/README.md): брифы (сейчас передача проекта Claude и этап А), формат задания, передача работы

## Что нельзя нарушать

- [Правила игры](rules/README.md): BODY и WORLD приняты, DEPTH заморожен как черновик
- [Примеры к правилам](rules/examples/README.md): только пояснения, не спецификация
- [Решения (ADR)](decisions/README.md): номер, название и статус каждого решения

## Как устроена игра

- [Видение](vision.md): текущее видение, документы от 11 декабря и решения после них (источник правды с 14 декабря)
- [Первый день: обучение и визуальный язык](design/first-day-learning.md): предложение Codex; прототип откатан 15 декабря
- [Тактильный срез](design/tactile-slice.md): что проверено руками (вес, звук, путь от верстака до корабля, интерфейс в мире) и как это входит в игру; одобрен Алексом 15 декабря
- [Дизайн систем](design/README.md): как работают механики; сейчас слои глубины модуля
- [Словарь](glossary.md): слова видения и имена в коде

## Мир

- [Лор](lore/README.md): почему мир такой; сейчас стандарт модулей

## Исследования

- [Исследования](research/README.md): библиотека практик и вдохновения, разборы ПВ-NNN с источниками; разборы только пополняются ([ADR 0048](decisions/0048-a-living-library-of-practices.md))
- [Заметки исследований](research/notes/README.md): рабочие материалы за разборами (исследования, критика срезов, ревью 14 декабря, журналы решений срезов) и полные тексты страниц Claude; каждый документ Cascade лежит в репозитории целиком ([ADR 0051](decisions/0051-every-document-in-the-repository.md))
- [Картинки разборов](research/images/README.md): локальные копии картинок, на которые ссылаются ПВ, с авторством
- [Референсы](references/README.md): картинки примеров из игр и реального мира с источником и тем, что взяли

## Отложено

- [Планы и бэклог идей](plans/README.md): рюкзак с разгрузкой и другое «не сейчас»

## Что заморожено

Заморожено значит: документ не дополняем, пока грейбокс не покажет, что пора.

| Документ | Когда размораживаем |
| --- | --- |
| [Правила DEPTH](rules/depth.md), [слои глубины](design/module-depth.md) | Когда сыграны три слоя в будке Б-12 |
| [Лор](lore/README.md) | Когда грейбоксу понадобятся названия и тексты мира |

## Как проверить

Всё открывается прямо на GitHub: папка показывает свой `README.md`, ссылки
кликаются, у каждого документа под заголовком строка статуса.

| Хочу проверить | Где смотреть |
| --- | --- |
| Какое правило нарушено или затронуто | [rules/README.md](rules/README.md): таблица всех правил одной строкой, оттуда в файл группы; у каждого правила есть «Check» и «Exceptions» |
| Пример это или требование | Примеры лежат только в [rules/examples/](rules/examples/README.md) и помечены «Example, not a spec» |
| Почему принято решение | [decisions/README.md](decisions/README.md): найти номер, открыть ADR, внизу источники |
| Что значит «грейбокс готов» | [plans/greybox-end.md](plans/greybox-end.md): критерии этапов А и Б списком с галочками |
| Опирается ли PR на правила | В описании PR разделы «Rules and decisions» и «How to check it in the greybox» (шаблон [.github/pull_request_template.md](../.github/pull_request_template.md); CI их не проверяет) |
| Как изменение попадает в `main`, кто сливает, чья зона | [CONTRIBUTING.md](../CONTRIBUTING.md) и [.github/CODEOWNERS](../.github/CODEOWNERS) |
| Что поручено агенту | [tasks/](tasks/README.md): бриф с твоими словами, правилами и «Done means» |
| Не потерялся ли документ | CI-задача `docs` в PR: красная, если файл не указан в карте или ссылка битая |

## Страницы вне репозитория

С 14 декабря источник правды для видения и правил — репозиторий. Страницы
Claude ниже остаются полными версиями на русском; при расхождении главнее
репозиторий, расхождение показываем Лёше.

С 20 декабря полный текст каждой страницы Claude о Cascade тоже лежит в
репозитории ([ADR 0051](decisions/0051-every-document-in-the-repository.md)):
разборы ПВ в [research/](research/README.md), остальные страницы в
[research/notes/claude-pages/](research/notes/claude-pages/README.md). Не
копируются только игровые страницы-прототипы: их код живёт в ветках срезов.

| Страница | В репозитории |
| --- | --- |
| [Каскад: общая картина игры](https://claude.ai/artifact/1TLaWxoMBNrJPoYhJp7v6o) | [историческая выжимка](design/vision/historical-summary.md), заменена [vision.md](vision.md) |
| Концепт-документ, геймдизайн, мир и метанарратив (11 декабря) | перенесены целиком в [design/vision/](design/vision/README.md) |
| [Cascade: правила мира и примеры к ним](https://claude.ai/artifact/96muu6Qk4TvCvDJtECHzag) | [rules/](rules/README.md) |
| [Cascade: как встроить правила и примеры в документацию](https://claude.ai/artifact/K4GtJMCviViLZcwPYui4P4) | [ADR 0020](decisions/0020-game-rules-in-the-repository.md), [research](research/2026-12-14-rules-in-the-docs.md) |
| [Cascade: два базовых правила и практика индустрии](https://claude.ai/artifact/3GbbG4BUmmLmPmAGAsy3v2) | [research](research/2026-12-14-two-rules.md) |
| [Cascade: глубина слоями](https://claude.ai/artifact/Pi13kDEHwNq2rXFXvYELoD) | [research](research/2026-12-14-depth-in-layers.md) |
| [Cascade: демонстрация слоёв глубины](https://claude.ai/artifact/7EeUh1qVWGHCP4MGAgkLEA) | [design/module-depth.md](design/module-depth.md), [lore/standard-modules.md](lore/standard-modules.md) |
| [Cascade: архитектура документов](https://claude.ai/artifact/88wo36MbvRCMDre6TkpsTZ) | [ADR 0019](decisions/0019-docs-architecture.md), [research](research/2026-12-14-docs-architecture.md), эта карта |
| [Каскад: идеи 12 декабря и стандарты индустрии](https://claude.ai/artifact/JN3n9yoCHS7BPVkE1awNLj) | [research](research/2026-12-12-ideas.md) |
| [Cascade: задание Codex на ночь](https://claude.ai/artifact/EEZjGndM9WrAViCgkzvHYr) | [tasks/2026-12-12-codex-overnight.md](tasks/2026-12-12-codex-overnight.md) |

Страницы видны тому, с кем ими поделились; Codex их не открывает.
