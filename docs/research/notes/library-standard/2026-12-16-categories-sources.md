# Делить ли документы практик на категории: заметки исследования (2026-12-16)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/practices/research/2026-12-16-categories-sources.md`. Source notes behind the standard of the practices library and its domains. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Делить ли документы практик на категории: заметки исследования (2026-12-16) (полный текст)

Глубокий поиск в сети 2026-12-16 (субагент треда «стандарт библиотеки практик»), страницы открыты и прочитаны. Здесь перечень источников с главной мыслью каждого; ссылки даны на канонические страницы. Синтез и решение: Claude Doc «Cascade: стандарт библиотеки практик», раздел «Категории» (https://claude.ai/artifact/LzsnSFnx2CYqMdbWv6MYQe), и README.md рядом, правила 12–14.

## Классификация и таксономии

- NN/g, Taxonomy 101 — https://www.nngroup.com/articles/taxonomy-101/ — таксономия нужна под задачи поиска; иерархия, фасеты и теги решают разные задачи.
- NN/g, Polyhierarchy — https://www.nngroup.com/articles/polyhierarchy/ — когда вещь законно живёт в двух местах, её показывают в обоих (кросс-листинг), а не дублируют.
- Rosenfeld & Morville, Information Architecture, гл. 9 (тезаурусы, фасеты) — фасетная классификация: несколько независимых осей вместо одного дерева.
- Weinberger, Everything Is Miscellaneous — физическая папка заставляет выбрать одно место; в цифровом мире классификаций может быть сколько угодно.
- Morville, Ambient Findability — «гибрид»: небольшой закрытый словарь плюс свободные связи.
- Barnett о «tag hell» — без закрытого списка теги расползаются в синонимы и теряют пользу.
- Andy Matuschak, «Prefer associative ontologies to hierarchical taxonomies» — https://notes.andymatuschak.org/Prefer_associative_ontologies_to_hierarchical_taxonomies — связи между заметками полезнее, чем ранние папки.
- zettelkasten.de, «A Tale of Complexity» — структура растёт снизу: обзорные заметки появляются, когда тема набрала массу.
- Nick Milo, Maps of Content — карта темы (хаб) вместо папки, когда заметок по теме около десятка.
- PARA (Forte) — https://fortelabs.com/blog/para/ — папки по действию, а не по теме; темы переезжают.
- Johnny.Decimal — https://johnnydecimal.com/ — жёсткие 10 областей × 10 категорий работают, когда структура заранее известна и стабильна.

## Документация и записи решений

- Diátaxis — https://diataxis.fr/ — делить документацию по виду (руководство, справка, пояснение), а не по предмету; Hillel Wayne критикует жёсткие четыре вида, Diátaxis сам называет себя подходом.
- PEP 1 — https://peps.python.org/pep-0001/ — у PEP одно поле Type (Standards Track, Informational, Process), а нумерация сквозная и без папок.
- Rust RFCs — https://github.com/rust-lang/rfcs — сотни RFC в одной плоской папке text/, сквозные номера.
- MADR — https://adr.github.io/madr/ — подпапки по категориям для ADR возможны, но ломают сквозную нумерацию и ссылки.
- Joel Parker Henderson, architecture-decision-record — https://github.com/joelparkerhenderson/architecture-decision-record — плоская папка с индексом — обычная практика.
- Google design docs, GitLab handbook — https://handbook.gitlab.com/ — один источник правды и ссылки вместо копий.

## Игровая разработка

- Wikipedia, Game design document; GameDev Pensieve; таксономия артефактов UW — дизайн-документы делят по дисциплинам (геймплей, арт, звук, техника), но это документы-нормы, а не разборы.
- Clinton Keith, Agile Game Development, гл. 21; выдержка о strike teams; Pidcock — разделение по дисциплинам создаёт «колодцы»: каждая дисциплина знает только свою папку, решения на стыке теряются.
- GOV.UK Design System — паттерны собраны по задаче пользователя, а не по команде-автору.

## Главное для Cascade

1. Предложение Лёши смешивает две оси. **Вид** документа (норма, решение, доказательство, видение) разделять обязательно; в репозитории игры это уже сделано (ADR 0019). **Предмет** (процесс, геймплей, облик) пересекается и лучше живёт как поле, а не как папка.
2. Одно обязательное поле «домен» с 5–7 значениями, «также» до двух, теги закрытым списком.
3. Плоская сквозная нумерация до ~150 документов; группировка индекса по доменам; хаб домена после ~10 документов.
4. Пересмотр списка доменов после каждых 10 новых документов или раз в квартал.
