# Исследование для стандарта библиотеки практик: источники (2026-12-16)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/practices/research/2026-12-16-library-standard-sources.md`. Source notes behind the standard of the practices library and its domains. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Исследование для стандарта библиотеки практик: источники (2026-12-16) (полный текст)

Сделано тредом «стандарт библиотеки практик» 15–16 декабря 2026 (UTC 15.12, Алматы 16.12). Каждая страница ниже открыта через WebFetch, а не взята из сниппета. Где страница слабее, чем выглядела, это сказано. Это рабочие заметки для стандарта (Claude Doc https://claude.ai/artifact/LzsnSFnx2CYqMdbWv6MYQe), их только пополняют.

Не прочитано: статья ACM «Game Design Pillars: Between Concept and Practice» (не загрузилась), исходный пост Pidcock об atomic research (его пост 2022 года покрывает ту же модель), страница Condens.

## 1. Как студии ведут референсы, разборы конкурентов и вдохновение

- **Арт-библия в продакшене:** визуальные столпы на 2–3 референсах, правила силуэтов, цвета и материалов, лист референсов по категориям, раздел «так / не так» рядом, блок владельца и версий. Не работает: библию не открывают на ревью ассетов, её пишут один раз, направление остаётся прилагательными. Работает: владелец — арт-директор, обновление привязано к одобренным эталонным ассетам, история версий видна всем. Denys Zadoienyi, Nasty Rodent, 2026-07-09. https://nastyrodent.com/game-art-bible/
- **Стайлгайд и референсы — работа арт-лида,** согласование держится на регулярных встречах, «живой процесс». Ricky Baba, Game Developer, 2014-06-02. https://www.gamedeveloper.com/art/art-direction-in-video-games---a-roadmap-for-finishing-your-projects
- **Арт-библия как запись решений:** одна студия начинает с референсов настроения игры, потом добавляет ассеты и записывает, как каждый отвечает исходному видению и как оно изменилось. Форум GameDev.net, 2013-06. https://gamedev.net/forums/topic/644435-what-is-an-art-bible-and-any-tips-to-make-one-better/
- **PureRef — обычный инструмент досок референсов** (только про функции, слабый источник). Gloria Levine, 80.lv, 2024-01-03. https://80.lv/articles/learn-how-to-work-with-references-in-pureref-effectively
- **Сравнивай одну механику во многих играх, а не игры целиком:** разложи механику на элементы, таблица игра × элемент; если успешная игра делает наоборот, сначала пойми почему. Cédric Hauteville, 2011-03-15. http://technicalgamedesign.blogspot.com/2011/03/making-comparative-analysis.html
- **Матрица сравнения находит отличие игры,** а отличие потом фильтрует фичи; таблица не ловит качественных отличий. Pontus Lindgren, Game Developer, 2016-05-31. https://www.gamedeveloper.com/business/how-to-identify-the-competitive-edge-of-your-game
- **В питче: не меньше 5 конкурентов и 5 фич,** честно о том, где конкуренты сильнее. Luke Ahearn, Game Developer, 2006-07-17. https://www.gamedeveloper.com/business/the-game-proposal-part-two-the-contents
- **Relative Performance Matrix** (звёзды, бомбы, пешки, кони) — больше для маркетинга. Rocco Scandizzo, Game Developer, 2013-04-23. https://www.gamedeveloper.com/business/knights-pawns-bombs-and-stars-evaluating-your-competition-to-achieve-actionable-feedback
- **Разбор Deconstructor of Fun:** контекст → обзор → рынок → разбор ядра → мета и экономика → «как можно улучшить» → вердикт и риски. Шаг «как улучшить» делает разбор полезным для своего дизайна. Laura Taranto, 2021-03. https://www.deconstructoroffun.com/blog/2021/3/21/royal-match-the-new-king-from-turkey
- **Линзы Шелла** — 100 наборов вопросов для оценки дизайна. David Arcila, Envato Tuts+, 2013-02-06. https://code.tutsplus.com/testing-every-aspect-of-your-game-design-with-a-deck-of-lenses--gamedev-4232a

## 2. Столпы как фильтр

- **Столпы короткие, стабильные, их цитируют дословно.** Идея, поддерживающая столп, — кандидат; не поддерживающая отбрасывается «без обид». Не работает: 5+ столпов, смена столпов поздно. Charlie Cleveland (Subnautica), 2021-04-02, правка 2023-06-03. https://www.charliecleveland.com/game-pillars/
- **3–5 столпов про опыт, не про фичи;** каждую механику проверяют на столп. Max Pears, Game Developer, 2017-10-12. https://gamedeveloper.com/design/design-pillars-the-core-of-your-game
- **Столпы как маяк для каждого решения.** Janusz Tarczykowski, Game Developer, 2020-09-16. https://www.gamedeveloper.com/business/agile-game-development-part-2-design-pillars

## 3. Живые документы, вики, дневники дизайна

- **One-Page Designs (GDC 2010):** «большинство не читает дальше первой страницы»; библии не масштабируются, вики требуют постоянного ухода и прячут связи. Ответ — одна наглядная страница. Stone Librande. Слайды https://www.slideshare.net/slideshow/one-pagedesigns/13460886 ; пересказ Danielle Riendeau, Game Developer, 2026-07-16 https://www.gamedeveloper.com/design/-the-goal-of-design-is-to-efficiently-communicate-ideas-
- **Дневник дизайна Lostgarden:** концепт внизу, сверху датированные записи (заметки по игре, следующие шаги, сделанное, эксперименты), каждая на 5 минут чтения. Ближайший аналог «только пополнять». Lostgarden, 2011-05-02. http://www.lostgarden.com/2011/05/game-design-logs.html
- **Метки для записей решений** (постулат, вопрос, проблема, риск, идея, решение…), чтобы дизайнеры не решали заново уже решённое. David Bailly (Nanotale), Game Developer, 2019-01-11. https://gamedeveloper.com/design/a-simple-format-to-archive-design-decisions
- **Против большого GDD:** устаревает, его не читают; документы оставлять для сводок исследований и записей решений. James Sweatman (Jagex), MCV/DEVELOP, 2014-07-18. https://www.mcvuk.com/development-news/death-of-the-game-design-document/
- **Исследование 4 инди-студий:** GDD выживает как видение и живой документ; мелкие изменения не записывают, отсюда путаница. Colby & Colby, Communication Design Quarterly, 2019-05. https://sigdoc.acm.org/?p=1512
- **Малые модульные документы** с владельцем и журналом. Rob Sandberg, Production Alchemist, 2025-04-23. https://www.productionalchemist.com/p/why-game-design-docs-still-matter
- **«Кладбище GDD»** (вторичный источник, блог вендора). Gemma Ellison, Wayline, 2025-06-22. https://www.wayline.io/blog/lean-gdd-game-design-documentation
- **Коллекция вдохновения проваливается на поиске, а не на сборе:** «собрал идеальный swipe file и открыл ноль раз». Finn Tropy, 2026-07-10. https://finntropy.substack.com/p/i-built-a-perfect-swipe-file-i-opened

## 4. Star Citizen и другие открытые дизайн-тексты

- **Design Notes в Comm-Link существуют.** Пример «Design Notes: Cargo Interaction»: цель (физический груз вместо меню) → случаи → механики (переноска руками, точная установка, антиграв-тележки, паллеты, магнитные плиты, масса влияет на полёт) → концепт-арт. Описывает намерение, не внутреннюю спецификацию; силовых лучей нет. CIG, 2015-04-25. https://robertsspaceindustries.com/comm-link/engineering/14677-Design-Cargo-Interaction
- **Около 20 таких дизайн-постов** (добыча, ремонт, щиты, экономика…). https://starcitizen.tools/Category:Design
- **Силовой луч транспорта появился в Alpha 3.21.1,** на вики только патчноуты. https://starcitizen.tools/Tractor_Beam
- **Q&A Argo MPUV Tractor:** два луча, до трёх контейнеров, для погрузки больших кораблей. 2024-05-17. https://starcitizen.tools/Comm-Link:Q%26A_-_Argo_MPUV_Tractor
- **Публичный роадмап — про сроки, не дизайн.** RSI, 2023-06-14. https://api.star-citizen.wiki/comm-links/18532
- **Factorio Friday Facts** — нумерованный публичный дневник, объясняет «почему». https://www.factorio.com/blog/19

## 5. Форматы долгоживущих библиотек

- **ADR Найгарда:** название, контекст, решение, статус, последствия; номера не переиспользуют; отменённое решение остаётся со статусом superseded; 1–2 страницы, потому что «большие документы не обновляют». Michael Nygard, 2011-11-15. https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- **Принятые ADR не переоткрывают;** изменение — новый ADR, старый помечен со ссылкой; важное сверху. Martin Fowler. https://www.martinfowler.com/bliki/ArchitectureDecisionRecord.html
- **MADR:** обязательны название, контекст и проблема, рассмотренные варианты, итог; в шапке статус, дата, кто решал. 4.0.0, 2024-09-17. https://adr.github.io/madr
- **Y-statement:** решение одним предложением «в контексте…, перед лицом…, выбрали…, отвергли…, чтобы…, принимая…». Olaf Zimmermann, 2020-05-07. https://medium.com/olzzio/y-statements-10eb07b5a177
- **Жизненный цикл ADR,** причина отказа записывается, чтобы тему не обсуждали снова. AWS Prescriptive Guidance. https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html
- **adr-tools** проставляет ссылки «заменён» сам. Nat Pryce. https://raw.githubusercontent.com/npryce/adr-tools/master/README.md
- **Thoughtworks Radar:** лёгкие ADR в Adopt (2017–2018), хранить в репозитории, не в вики. https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records
- **Nugget:** «отмеченное наблюдение, подкреплённое доказательством». Tomer Sharon, 2018-03-16. https://tsharon.medium.com/foundations-of-atomic-research-a937d5da5fbb ; «отчёт — не атомарная единица инсайта» https://tsharon.medium.com/the-atomic-unit-of-a-research-insight-7bf13ec8fabe
- **Атомарное исследование:** эксперименты → факты → инсайты → рекомендации; «репозитории для тех, кто решает». Daniel Pidcock, 2022-07-11. https://medium.com/@danielpidcock/8-things-ive-learned-building-a-ux-knowledge-repository-10a9a24a69ea
- **Два типа репозиториев** (библиотека документов и база инсайтов), их связывают. Maria Rosala, NN/g, 2024-07-05. https://www.nngroup.com/articles/research-repositories/
- **Почему репозитории проваливаются:** нет владельца (29%), теги растут хаотично, нет ухода, вклад требует усилий. Лечение: владелец, правила тегов с запуска, регулярная уборка. Maria Rosala, NN/g, 2024-07-26. https://www.nngroup.com/articles/why-repositories-fail/
- **ResearchOps:** исследования одноразовые и в силосах; репозиторий как продукт, а не побочный проект. 2022-03-23. https://medium.com/researchops-community/research-repositories-a-researchops-community-program-of-work-811b2ba3638f
- **Теги:** по теме, не по проекту; определение на каждый тег; 1–3 хранителя; ревизия раз в квартал. Dovetail, 2026-08-18. https://dovetail.com/research/tagging-taxonomy-research-repository-scales-across-teams/
- **Evergreen notes:** по концепту, не по источнику; атомарные; плотно связанные, ссылки лучше тегов. Andy Matuschak. https://notes.andymatuschak.org/z2hQEhqWkdRLL9JUwfawZZx , https://notes.andymatuschak.org/zNUaiGAXp21eorsER1Jm9yU , https://notes.andymatuschak.org/Evergreen_notes_should_be_densely_linked
- **Zettelkasten:** у каждой ссылки причина, стабильный ID, структурные заметки как оглавление; «обычные заметки со временем раздуваются». Sascha Fast, 2020-10-27. https://zettelkasten.de/introduction/ ; https://zettelkasten.de/atomicity/
- **Ahrens (вторичный пересказ).** Imad Dabbura, 2026-02-04. https://imaddabbura.github.io/books-summaries/how-to-take-smart-notes
- **Diátaxis:** один документ — один вид. https://diataxis.fr/start-here/
- **Google:** даты свежести и напоминание через 3 месяца; у документа владелец; документы как код. Software Engineering at Google, гл. 10 (зеркало). https://github.com/xgqfrms/Software-Engineering-At-Google/blob/main/docs/ch10-documentation.md
- **GitLab handbook-first:** сначала записать; хендбук никогда не закончен; уведомления о долго не обновлявшихся страницах. https://handbook.gitlab.com/handbook/company/culture/all-remote/handbook-first/
- **Docs as code.** Write the Docs. https://www.writethedocs.org/guide/docs-as-code/
- **Дизайн-доки Google:** раздел «Рассмотренные альтернативы» — один из важнейших; правки обновляют оригинал. Malte Ubl, 2020-07-06. https://www.industrialempathy.com/posts/design-docs-at-google/
- **Шаблон Rust RFC** с разделами Prior art, Rationale and alternatives. https://raw.githubusercontent.com/rust-lang/rfcs/master/0000-template.md ; зачем Prior art и риск «N/A»: https://rust-lang.github.io/rfcs/2333-prior-art.html
- **PEP 12:** Rationale, Rejected Ideas, Open Issues, Change History; статус Superseded и поле Superseded-By. https://peps.python.org/pep-0012
- **Keep a Changelog:** новое сверху, даты ISO, отозванное помечают, а не удаляют. https://keepachangelog.com/en/1.1.0/
