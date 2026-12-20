# The standard of the practices library (Стандарт библиотеки практик)

Status: copy, 2026-12-20, of the Claude Doc «Cascade: стандарт библиотеки практик», https://claude.ai/artifact/LzsnSFnx2CYqMdbWv6MYQe: the reasons and sources behind [ADR 0048](../decisions/0048-a-living-library-of-practices.md) and the rules in [README.md](README.md). Where they differ, the README and the ADR are what agents follow. Source notes: [notes/library-standard/](notes/library-standard/README.md).

---

## Cascade: стандарт библиотеки практик (полный текст)

Dec 16, 2026 · @Alex

## Коротко

С 16 декабря каждый разбор практик и вдохновения для Cascade — отдельный документ «ПВ-номер», названный вопросом дизайна, который только пополняют; все они собраны в одном индексе. Стандарт уже внедрён: индекс, шаблон и правила лежат в общей папке проекта, в `cascade/practices/`, туда же занесены 9 ранних разборов и документ про подъём груза (ПВ-010).

Стандарт собран из трёх проверенных практик: записи решений в разработке (ADR), репозитории исследований в UX и дневники дизайна игровых студий. От каждой взято то, что не даёт библиотеке стать свалкой.

## Как это обычно делают

Единого стандарта «библиотеки вдохновения» в игровой индустрии нет: студии собирают его из пяти привычных форм, и у каждой своя сильная сторона.

| Форма | Кто так делает | Главная идея | Что взяли в стандарт |
| --- | --- | --- | --- |
| Сравнение одной механики в разных играх | геймдизайнеры, [Hauteville](http://technicalgamedesign.blogspot.com/2011/03/making-comparative-analysis.html), [Lindgren](https://www.gamedeveloper.com/business/how-to-identify-the-competitive-edge-of-your-game) | Разложить механику на элементы, таблица «игра × элемент»; если успешная игра делает наоборот, сначала понять почему | Документ называется вопросом, а не игрой; раздел «Сравнение» |
| Разбор с выводом для себя | [Deconstructor of Fun](https://www.deconstructoroffun.com/blog/2021/3/21/royal-match-the-new-king-from-turkey) | После описания идёт «как можно улучшить» и вердикт: так разбор становится полезным для своего дизайна | «Вывод в одну строку», «Для Cascade» в каждом разборе |
| Столпы как фильтр | [Cleveland, Subnautica](https://www.charliecleveland.com/game-pillars/), [Pears](https://gamedeveloper.com/design/design-pillars-the-core-of-your-game) | Идею, не поддерживающую столп, отбрасывают «без обид»; столпы цитируют дословно | «Что берём» ссылается на правило (например BODY) или опыт игрока |
| Дневник дизайна | [Lostgarden](http://www.lostgarden.com/2011/05/game-design-logs.html), [Bailly](https://gamedeveloper.com/design/a-simple-format-to-archive-design-decisions), [Factorio FFF](https://www.factorio.com/blog/19) | Датированные записи поверх исходного замысла, ничего не переписывают; метки «вопрос, риск, решение», чтобы не решать решённое | Журнал пополнений, метки \[А\], \[вывод\], \[не проверено\] |
| Арт-библия и референсы | [Nasty Rodent](https://nastyrodent.com/game-art-bible/), [Baba](https://www.gamedeveloper.com/art/art-direction-in-video-games---a-roadmap-for-finishing-your-projects) | Референсы сгруппированы по цели, рядом «так / не так», у библии владелец и история версий | Раздел «Что не берём»; поле «Ведёт» |

Вне игр тот же вопрос давно решён тремя форматами:

- **Записи решений (ADR)** — короткая запись одного решения: контекст, решение, статус, последствия. Принятую запись не переписывают, а заменяют новой со ссылкой; номер не переиспользуют ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [Fowler](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html), [MADR](https://adr.github.io/madr)). Отказ записывают с причиной, «чтобы тему не обсуждали снова» ([AWS](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html)).
- **Репозитории исследований в UX (атомарное исследование):** единица знания — не отчёт, а наблюдение с доказательством ([Sharon](https://tsharon.medium.com/the-atomic-unit-of-a-research-insight-7bf13ec8fabe)); слои «факты → выводы → рекомендации» не смешивают ([Pidcock](https://medium.com/@danielpidcock/8-things-ive-learned-building-a-ux-knowledge-repository-10a9a24a69ea)).
- **Шаблоны предложений** в Rust и Python: разделы «Prior art» (как это сделали другие, хорошее и плохое) и «Rejected ideas» (что отвергли и почему) ([Rust RFC](https://raw.githubusercontent.com/rust-lang/rfcs/master/0000-template.md), [PEP 12](https://peps.python.org/pep-0012)). Это прямой аналог «берём / не берём».

Star Citizen публикует открытые дизайн-заметки, около двадцати ([список](https://starcitizen.tools/Category:Design)). Например, «[Design Notes: Cargo Interaction](https://robertsspaceindustries.com/comm-link/engineering/14677-Design-Cargo-Interaction)» (2015) идёт по схеме «цель → случаи → механики → концепт-арт» и описывает намерение, а не внутреннюю спецификацию. Силовой луч появился позже, в Alpha 3.21.1, и описан только в патчноутах и [Q&A по Argo MPUV](https://starcitizen.tools/Comm-Link:Q%26A_-_Argo_MPUV_Tractor) (2024).

## Почему библиотеки превращаются в свалку и что помогает

Библиотеки чаще всего умирают не на сборе, а на поиске: материал копят, но перед решением в него не заглядывают. Автор «идеального swipe file» открыл его ноль раз ([Tropy](https://finntropy.substack.com/p/i-built-a-perfect-swipe-file-i-opened)), а арт-библию, которую не открывают на ревью, «на деле не существует» ([Nasty Rodent](https://nastyrodent.com/game-art-bible/)).

| Что ломается | Как это лечат | Правило в нашем стандарте |
| --- | --- | --- |
| В библиотеку не заглядывают перед решением | Ищут в ней перед каждым обсуждением и цитируют ([Tropy](https://finntropy.substack.com/p/i-built-a-perfect-swipe-file-i-opened)) | 1. Сначала ищи в библиотеке |
| Заметки по источнику расползаются, синтеза нет | Документ про понятие, а не про источник ([Matuschak](https://notes.andymatuschak.org/z2hQEhqWkdRLL9JUwfawZZx)) | 2. Один документ — один вопрос дизайна |
| Большой документ никто не дочитывает и не обновляет | 1–2 страницы, главное сверху ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [Librande](https://www.slideshare.net/slideshow/one-pagedesigns/13460886)) | Шапка, вывод в одну строку и сводка в начале |
| Исправления стирают историю, спор начинается заново | Старое помечают «заменено», а не удаляют ([Fowler](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html), [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)) | 4. Только пополнять |
| Мнения выдаются за факты | Факты со ссылкой отдельно от выводов ([Pidcock](https://medium.com/@danielpidcock/8-things-ive-learned-building-a-ux-knowledge-repository-10a9a24a69ea)) | 5. Источник — открытая страница |
| Нет владельца, теги растут как попало | Владелец, словарь тегов с определениями, ревизия раз в квартал ([NN/g](https://www.nngroup.com/articles/why-repositories-fail/), [Dovetail](https://dovetail.com/research/tagging-taxonomy-research-repository-scales-across-teams/)) | 9. Один автор за раз; теги только из списка |
| Документы тихо устаревают | Дата проверки и напоминание через 3 месяца ([Google](https://github.com/xgqfrms/Software-Engineering-At-Google/blob/main/docs/ch10-documentation.md), [GitLab](https://handbook.gitlab.com/handbook/company/culture/all-remote/handbook-first/)) | 10. Проверка и уборка |
| Выводы не доходят до решений | Ссылки между исследованием и решением в обе стороны ([MADR](https://adr.github.io/madr)) | 8. Связь с ADR в обе стороны |

Один риск стоит держать в голове: раздел «как это сделали другие» в шаблоне Rust часто заполняют пустым «N/A», и пример другой игры сам по себе ничего не доказывает ([Rust RFC 2333](https://rust-lang.github.io/rfcs/2333-prior-art.html)). Поэтому у каждого «берём» стоит причина из нашего видения, а не только ссылка на игру.

## Шаблон документа практик

Каждый документ — отдельный Claude Doc с названием «ПВ-номер. Вопрос дизайна» и одиннадцатью разделами в одном порядке; полный текст шаблона лежит в `cascade/practices/TEMPLATE.md`. Пустой раздел не выкидывают, а пишут «пока нет».

| Раздел | Что в нём | Откуда идея |
| --- | --- | --- |
| Шапка | ID (номер не меняется), статус, создан, проверен, следующая проверка, кто ведёт, теги, связи с правилами, видением, ADR и другими ПВ; у каждой связи пол-строки «почему» | MADR, PEP, даты свежести Google, связи zettelkasten |
| Вопрос | 1–3 предложения: какой вопрос дизайна Cascade закрываем и почему сейчас | Rust RFC «Motivation» |
| Вывод в одну строку | «Для …, при …, берём …, а не …, чтобы …, ценой …» | Y-statement Циммермана |
| Сводка | 3–7 пунктов, главное сверху | Найгард, Librande |
| Разборы | Подраздел на игру или практику: что смотрели, как устроено (факты со ссылкой), почему работает, для Cascade | Hauteville, Deconstructor of Fun |
| Сравнение | Таблица «элемент механики × игры × Cascade сейчас» | Hauteville, Lindgren |
| Что берём | Приём, какое правило или опыт игрока он поддерживает, откуда, куда в Cascade, статус (предложено / принято \[А\] / в ADR) | столпы Cleveland, PEP «Rationale» |
| Что не берём | Приём и причина отказа, обязательно | PEP «Rejected ideas», Google «Alternatives considered» |
| Идеи для видения | Гипотезы с пометкой, чьи: \[А\] или \[вывод\] | дневник Lostgarden |
| Открытые вопросы | Список с галочками | PEP «Open issues», метки Bailly |
| Источники и журнал | Источники с датой публикации и датой прочтения; журнал пополнений, новое сверху, с типом записи | Keep a Changelog |

Метки в тексте те же, что уже приняты в разборах видения: **\[А\]** — слова Лёши с датой, **\[вывод\]** — наше мнение, **\[не проверено\]** — факт без прочитанного источника, **\[устарело дата → где новое\]** — зачёркнутый текст вместо удаления.

## Индекс и правила пополнения

Индекс — `cascade/practices/README.md` в общей папке проекта: по строке на документ (ID, вопрос, вывод в одну строку, статус, теги, дата проверки, где лежит), словарь из 15 тегов с определениями, одиннадцать правил и журнал индекса. Индекс — оглавление, а не склад: тексты живут в своих документах.

Сейчас в индексе 10 документов. ПВ-001…009 — разборы, написанные 14–15 декабря до стандарта: в них есть ссылки на источники, но нет шапки, «Что не берём» и журнала. Их не переписываем, а при следующем пополнении темы переносим в документ по шаблону со ссылкой назад. ПВ-010 — подъём и установка груза, первый документ по стандарту.

Правила пополнения:

1. **Сначала ищи в библиотеке.** Тред, который обсуждает или решает вопрос дизайна, читает индекс и ссылается на подходящие ПВ.
2. **Один документ — один вопрос дизайна.** Та же тема — пополняем существующий документ.
3. **Новый документ** получает следующий свободный номер, пишется по шаблону и в тот же день попадает в индекс.
4. **Только пополнять.** Чужой текст не удаляем: устаревшее зачёркиваем с пометкой. Если меняется главный вывод, создаём новый документ, а старый получает статус «заменён ПВ-номер».
5. **Источник — открытая страница,** у факта ссылка, у источника дата прочтения; факты и выводы раздельно.
6. **Каждое пополнение оставляет след:** строка в журнале, дата «Проверен», строка индекса.
7. **«Что не берём» обязателен,** у отказа причина.
8. **«Что берём» — предложение,** пока нет слова Лёши или ADR; после решения связь пишется в обе стороны.
9. **Один автор за раз,** его тред назван в поле «Ведёт»; другие оставляют комментарии в Doc.
10. **Проверка и уборка:** «действующий» документ сверяют перед решением по теме и не реже раза в три месяца; раз в квартал объединяем дубли и уводим мёртвые в архив.
11. **Язык русский,** цитаты можно на языке оригинала.

Как тред работает с библиотекой:

1. Читает README, ищет вопрос среди ПВ.
2. Если документ есть — ставит себя в «Ведёт», пополняет нужные разделы, пишет строку журнала, снимает себя с «Ведёт».
3. Если документа нет — берёт следующий номер, создаёт Claude Doc по шаблону, добавляет строку в индекс.
4. В отчёте Лёше называет номер ПВ, что добавлено и какие «берём» ждут его решения.

## Решения по умолчанию, которые можно поменять

Спорные места я решила сама, чтобы стандарт заработал сразу. Любое из них меняется одним словом.

- [ ] **Префикс ПВ, а не PR.** «ПВ» — «практики и вдохновение». PR в проекте уже значит pull request (запрос на слияние кода), и два PR рядом путали бы.
- [ ] **Ранним разборам выданы номера ПВ-001…009 по дате.** Они остаются как есть, со статусом «до стандарта». Четыре разбора тактильного среза (ПВ-006…009) пересекаются; их можно позже свести в один документ по шаблону.
- [ ] **Документы живут в Claude Docs, индекс — в общей папке проекта.** Агенты в репозитории игры (Codex, локальный Claude Code) Claude Docs не видят. Индустрия советует держать такие записи в репозитории рядом с кодом ([Thoughtworks](https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records)). Предлагаю позже положить README и шаблон в `docs/practices/` репозитория; пока репозиторий не трогала.
- [ ] **«Что берём» ссылается на правила BODY, WORLD и другие,** потому что столпов опыта (3–5 фраз о том, что игрок должен чувствовать) у Cascade пока нет. Студии фильтруют референсы именно столпами ([Cleveland](https://www.charliecleveland.com/game-pillars/)); стоит ли их завести — вопрос видения, не этого стандарта.
- [ ] **Пометки веса источника** из ПВ-010 (\[CIG\], \[Обзор\], \[Игроки\], \[Вики\]) вошли в шаблон как необязательные: они хорошо показывают, насколько верить факту.

## Категории: делить или нет

Лёша спросил 16 декабря, стоит ли делить такие документы на категории, например стандарты документов, геймплея и дизайна, и какие доводы против. Ниже критика обоих подходов и итог. Источники собраны глубоким поиском 16 декабря: `cascade/practices/research/2026-12-16-categories-sources.md`.

### Две оси, которые легко спутать

- **Вид документа:** правило (норма), решение (ADR), разбор практик (ПВ, то есть доказательства), видение, дизайн механики. Виды надо держать раздельно. Так советует Diátaxis, и репозиторий Cascade уже так устроен: по ADR 0019 норма лежит в `rules/` и `decisions/`, пояснения в `design/` и `research/`.
- **Предмет:** документы и процесс, геймплей, облик, интерфейс, техника. Предметы пересекаются: разбор подъёма груза одновременно про руки, корабли и ангары.

«Стандарты документов против стандартов геймплея» делят по предмету. Но ПВ сам не стандарт: это доказательства, из которых стандарт потом выводят. Стандарты Cascade уже отделены: правила BODY (игрок действует только через тело), WORLD (мир один и не останавливается), PLAY (игрок может узнать, что делать) и DEPTH (глубина открывается слоями), плюс ADR.

### Критика подхода Лёши: папки по категориям

Что верно. Человеку нужна полка, куда смотреть первым делом; плоский список из 50 строк читать трудно. Студии делят дизайн-документы по дисциплинам, и у самого Cascade картинки-референсы уже разложены по папкам тем (`docs/references/`).

Что против.

1. **Один документ, несколько категорий.** Папка заставляет выбрать одно место (Вайнбергер; NN/g о полииерархии). ПВ-010 про груз пришлось бы класть то в геймплей, то в дизайн, и второй читатель его не найдёт.
2. **Колодцы дисциплин.** Когда документы разложены по дисциплинам, решения на стыке теряются (Клинтон Кит, «Agile Game Development», гл. 21). У нас почти все интересные вопросы на стыке: тело, груз, интерфейс.
3. **Рано.** При 19 документах границы категорий придумываются наугад. Потом документы переезжают, ссылки ломаются, а подпапки ломают сквозную нумерацию (опыт шаблона MADR).
4. **Категория «прочее».** Её заводят на второй неделе, и через месяц там половина библиотеки.

### Критика моего подхода: плоский список, один вопрос, теги

Что верно. Сквозные номера и одна папка держатся годами у Rust RFC и Python PEP; ссылки не ломаются.

Что против.

1. **Нет главной оси.** 15 тегов без одного главного поля дают тот же беспорядок, что и папки: теги расползаются в синонимы (Барнетт о «tag hell»).
2. **Нет полки.** Тут Лёша прав: группировка для человека нужна.
3. **Я не учёл репозиторий.** В нём уже есть `docs/research/` с копиями ПВ-004, ПВ-006…009 и ПВ-011…016. Отдельная папка `docs/practices/` дублировала бы её и была бы десятым разделом, а по ADR 0019 новый раздел требует нового ADR.

### Итог

1. **По виду делим жёстко**, как уже в репозитории. ПВ — доказательство, его место в `docs/research/`.
2. **По предмету — одно обязательное поле «домен»**: видение, игра, облик, интерфейс, техника, процесс. До двух доменов «также» и теги из закрытого списка. Индекс группируется по домену таблицей, а не папками. Это категории Лёши без переезда файлов.
3. **Папок нет до \~150 документов.** Когда в домене больше 10 ПВ, у него появляется обзорный документ, карта домена. Список доменов пересматривают после каждых 10 новых ПВ или раз в квартал.
4. **Картинки остаются в папках тем** (`docs/references/`): у картинки одна тема, и папка там работает.

### Что решает Лёша

- [ ] Названия доменов. Особенно «облик» (как мир выглядит, звучит и ощущается) или «дизайн», и не значит ли «дизайн» для тебя интерфейс.
- [ ] Место в репозитории: предлагаю `docs/research/` без нового раздела. Если нужен отдельный `docs/practices/`, это десятый раздел и отдельный ADR.
- [ ] `docs/research/` сейчас «архив, не обновляется», а ты сказал «только пополнять». Предлагаю ADR: разбор пополняется дописыванием с журналом, а главный вывод не меняется; новый вывод — новый файл. Это совмещает оба правила.
- [ ] Язык копии в репозитории: по ADR 0019 английский с русским названием в скобках, полный русский текст остаётся в Claude Doc.

## Источники

Все страницы открыты 15–16 декабря 2026. Полные заметки с датами публикации и краткими выводами по каждому источнику — в `cascade/practices/research/2026-12-16-library-standard-sources.md`.

- Игровые студии: [Nasty Rodent, арт-библия](https://nastyrodent.com/game-art-bible/) · [Baba, арт-дирекшн](https://www.gamedeveloper.com/art/art-direction-in-video-games---a-roadmap-for-finishing-your-projects) · [Hauteville, сравнительный анализ](http://technicalgamedesign.blogspot.com/2011/03/making-comparative-analysis.html) · [Lindgren, отличие игры](https://www.gamedeveloper.com/business/how-to-identify-the-competitive-edge-of-your-game) · [Deconstructor of Fun, Royal Match](https://www.deconstructoroffun.com/blog/2021/3/21/royal-match-the-new-king-from-turkey) · [Cleveland, столпы Subnautica](https://www.charliecleveland.com/game-pillars/) · [Pears, столпы](https://gamedeveloper.com/design/design-pillars-the-core-of-your-game) · [Librande, One-Page Designs](https://www.slideshare.net/slideshow/one-pagedesigns/13460886) · [Lostgarden, дневник дизайна](http://www.lostgarden.com/2011/05/game-design-logs.html) · [Bailly, архив решений](https://gamedeveloper.com/design/a-simple-format-to-archive-design-decisions) · [Sweatman, смерть GDD](https://www.mcvuk.com/development-news/death-of-the-game-design-document/) · [Colby & Colby, документы инди-студий](https://sigdoc.acm.org/?p=1512) · [Tropy, swipe file](https://finntropy.substack.com/p/i-built-a-perfect-swipe-file-i-opened)
- Star Citizen и другие открытые тексты: [Design Notes: Cargo Interaction](https://robertsspaceindustries.com/comm-link/engineering/14677-Design-Cargo-Interaction) · [список дизайн-заметок](https://starcitizen.tools/Category:Design) · [Q&A Argo MPUV Tractor](https://starcitizen.tools/Comm-Link:Q%26A_-_Argo_MPUV_Tractor) · [Factorio Friday Facts](https://www.factorio.com/blog/19)
- Записи решений: [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) · [Fowler](https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html) · [MADR](https://adr.github.io/madr) · [Zimmermann, Y-statements](https://medium.com/olzzio/y-statements-10eb07b5a177) · [AWS, процесс ADR](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html) · [Thoughtworks Radar](https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records)
- Репозитории исследований: [Sharon, атомарная единица](https://tsharon.medium.com/the-atomic-unit-of-a-research-insight-7bf13ec8fabe) · [Pidcock](https://medium.com/@danielpidcock/8-things-ive-learned-building-a-ux-knowledge-repository-10a9a24a69ea) · [NN/g, репозитории](https://www.nngroup.com/articles/research-repositories/) · [NN/g, почему проваливаются](https://www.nngroup.com/articles/why-repositories-fail/) · [ResearchOps](https://medium.com/researchops-community/research-repositories-a-researchops-community-program-of-work-811b2ba3638f) · [Dovetail, теги](https://dovetail.com/research/tagging-taxonomy-research-repository-scales-across-teams/)
- Заметки и свежесть документов: [Matuschak](https://notes.andymatuschak.org/z2hQEhqWkdRLL9JUwfawZZx) · [zettelkasten.de](https://zettelkasten.de/introduction/) · [Diátaxis](https://diataxis.fr/start-here/) · [Software Engineering at Google, гл. 10](https://github.com/xgqfrms/Software-Engineering-At-Google/blob/main/docs/ch10-documentation.md) · [GitLab handbook-first](https://handbook.gitlab.com/handbook/company/culture/all-remote/handbook-first/) · [Design Docs at Google](https://www.industrialempathy.com/posts/design-docs-at-google/) · [Rust RFC template](https://raw.githubusercontent.com/rust-lang/rfcs/master/0000-template.md) · [Rust RFC 2333](https://rust-lang.github.io/rfcs/2333-prior-art.html) · [PEP 12](https://peps.python.org/pep-0012) · [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)

## Журнал стандарта

| Дата | Кто | Что сделано |
| --- | --- | --- |
| 2026-12-16 | тред «стандарт библиотеки практик» | Добавлен раздел «Категории»: домен как обязательное поле, папок нет, пересмотр после 10 ПВ. Индекс пополнен ПВ-011…019 из истории чатов и документов проекта, шаблон версии 2 (поля «Домен», «Также»). |
| 2026-12-16 | тред «стандарт библиотеки практик» | Стандарт создан и внедрён: индекс, шаблон версии 1, 11 правил, 15 тегов, 10 документов в индексе. |
