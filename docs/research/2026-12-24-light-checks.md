# ПВ-053. How to keep the checks of a connected game light and still trust them (Как держать проверки связной игры лёгкими и всё же им верить)

Status: draft, 2026-12-24, not read by Alex. One file: this header in English,
the full text in Russian ([template-ru](template-ru.md)). What is taken is
decided in [ADR 0100](../decisions/0100-one-command-for-the-checks.md).

| Поле | Значение |
| --- | --- |
| ID | ПВ-053 (номер не меняется и не переиспользуется) |
| Статус | черновик |
| Создан | 2026-12-24 |
| Проверен | 2026-12-24 |
| Следующая проверка | когда полный набор перестанет укладываться в свой срок, не позже 2027-03-24 |
| Ведёт | сессия лёгких проверок (ветка `claude/2026-12-24-light-checks`) |
| Домен | процесс (process) |
| Также | техника (tech) |
| Теги | process-and-agents, tech |
| Связи | [ADR 0065](../decisions/0065-bots-play-the-page-in-node.md): боты играют страницу в Node, на этом всё стоит. [ADR 0009](../decisions/0009-scale-and-tests-from-day-one.md): тесты с первого дня. [ПВ-002](2026-12-14-one-simulation-architecture.md): мир в одном ядре, поэтому его можно проверять без картинки. [ПВ-005](2026-12-15-handoff-practices.md): что нужно новой сессии агента |

## Вопрос

Пять сессий агентов работают на одном компьютере, каждая в своей ветке, и после
каждой мелочи прогоняют почти всё. Слова Лёши [А]: «излишнюю проверку тоже не
надо делать ... максимально сократим без значительной потери точности». Как
сильные команды решают, какая проверка идёт когда, и что из этого подходит игре,
где системы связаны и поломка вылезает не там, где правили?

## Вывод в одну строку

Для игры с детерминированным ядром и ботами, при пяти сессиях на одной машине,
берём выбор проверок по изменению, полный набор на слитой ветке и общий на
машину предел, а не «всё после каждой правки», чтобы ответ приходил за минуты,
ценой того, что ошибка на стыке систем может прожить до полного прогона.

## Сводка

1. **Почти все прогоны ничего не находят.** У Google из 5,5 млн затронутых тестов
   за время наблюдения хоть раз упали 63 тысячи, а настоящую поломку или починку
   показали 1,23 % [G1]. Повторять всё после мелочи значит платить за тишину.
2. **Выбирать по изменению безопасно, только если полный прогон остаётся.** Так
   делают Stripe, Shopify, Slack и Mozilla: малая доля до слияния, всё остальное
   пачкой после [S1] [S2] [S3] [S4].
3. **Чем крупнее тест, тем он капризнее и дороже.** У Google шатаются 0,5 % малых,
   1,6 % средних и 14 % больших тестов [G2]. Rare опустила большинство проверок на
   уровень ниже: 70 % «тестов актёра», 5 % сквозных [R1].
4. **Сквозной бот нужен один на историю.** Крайние случаи проверяет ядро. У Rare на
   один сквозной тест примерно двенадцать тестов актёра [R1].
5. **Медленный набор обычно держат один-два теста** [M2]. Сначала чинят их, потом
   ищут инструменты.
6. **Агенту нужен короткий ответ.** Длинный вывод тратит его внимание и ведёт к
   повторным прогонам [A1] [A2] [A3].
7. **Удалять «лишние» тесты насовсем опаснее, чем реже их запускать.** Урезанные
   навсегда наборы пропускали ошибки в сборках, доходя до 52,2 % упавших [G4].
8. **Больше ботов сразу не значит быстрее** (наш замер 24 декабря). Бот каждый кадр
   обходит сцену в полгигабайта, и узкое место у него память, а не ядра: один идёт
   8 с, десять рядом по 23 с, двадцать восемь по 65 с. За минуту восемь и двадцать
   восемь проходят одинаково, поэтому мест на машину восемь.

## Разборы

### Rare, Sea of Thieves: средний уровень вместо сквозных карт

- **Что смотрели:** доклад Роберта Маселлы на GDC 2019, слайды с заметками [R1].
- **Как устроено:** юнит-тест занимал до десятой доли секунды, сквозной около 20
  секунд, и разработчики ждали проверку «half a day or more» при цели меньше часа.
  Ввели «тесты актёра»: собрать крошечный мир, поставить состояние, сделать один
  шаг, проверить. Стало чуть больше 23 тысяч тестов, из них 70 % такие и 5 %
  сквозные. Перед отправкой идёт «a subset of tests that are related», остальное
  на ферме. Упавший тест повторяют один раз; кто падает постоянно, уходит в
  карантин, а не починенный в срок удаляется. Снимки экрана и замеры скорости
  держат «as sparingly as possible».
- **Почему работает:** [вывод] дешёвый тест можно писать на каждый крайний случай,
  дорогой только на главный путь.
- **Для Cascade:** [вывод] наш «тест актёра» уже есть, это тесты ядра
  (`region/*/tests.rs`). Повтор упавшего нам не нужен: ядро детерминированное, и
  мигающий бот означает ошибку, а не случайность.

### Factorio: тяжёлая проверка отдельным режимом

- **Что смотрели:** FFF-60 (2014), FFF-315 (2019), FFF-366 (2021) [F1] [F2] [F3].
- **Как устроено:** сквозной тест строит маленькую карту, крутит шаги и сверяет
  контрольную сумму. Тяжёлый режим сохраняет и загружает игру на каждом шаге, шёл
  около 530 секунд на 10 ядрах, и его вынесли на сервер после каждого коммита, чтобы
  никто не гонял его у себя. Тесты знают порядок зависимости: сотня красных сразу
  бесполезна.
- **Для Cascade:** [вывод] полный набор запускает один человек или одна сессия на
  слитой ветке. Он же должен говорить, что было красным и до правки.

### Боты в больших играх

- **Croteam:** бот проходит The Talos Principle за 20 минут вместо 4–5 часов, без
  рисования [B1]. **The Division:** боты-клиенты идут по «golden path», задания
  гоняют по ночам [B2]. **Star Citizen:** карты-проверки механик «run each day and
  print out reports» [B3]. **Riot:** около 5500 проверок за 18 минут на сборку,
  сначала малый набор-заслон, нагрузка делится по среднему времени прошлых прогонов,
  «We expose no form of pure sleep» [B4].
- **Для Cascade:** [вывод] в двух ближайших примерах с названным расписанием боты по
  целому содержанию идут раз в день, а не на каждую правку. Наши боты уже ждут
  условия, а не время.

### Детерминированная симуляция

- **FoundationDB** ночью проигрывает десятки тысяч симуляций [D1], **TigerBeetle**
  держит случайный поиск отдельно и круглосуточно, а каждой подсистеме даёт свой
  прицельный [D2]. **Antithesis** и работа Go-Explore начинают с сохранённого
  состояния, а не с начала [D3] [D4].
- **Для Cascade:** [вывод] наши входы отладчика и есть сохранённые состояния: часть
  бота (`--only=…`) начинается сразу у места. Целый путь без разрезов оставляем один
  на историю. Для игровых студий замеров «до и после» такого разреза мы не нашли.

### Какие проверки когда

- **Google TAP:** до слияния только «fast, reliable ones», их успех значит «95%+»
  вероятности успеха остальных [G3]. **Stripe** пишет, какие файлы открыл тест, и
  гоняет около 5 % набора; что нельзя проследить, обязательно [S1]. **Shopify:** на
  8360 коммитов пять пропущенных падений, «99.94% recall», полный набор при каждой
  выкладке [S2]. **Slack:** меньше 1 % сквозных до слияния, остальное пачками, без
  заметного роста поломок [S3]. **Adyen:** около 6 тысяч тестов на сборку вместо 190
  тысяч, полный набор после слияния [S5].
- **Против выбора:** в данных 2025 года он «may miss up to 55% of failures», а
  пачки изменений ускоряли ответ, не теряя ничего [S6]. [вывод] Поэтому у нас
  оба: выбор во время работы и полный набор на пачку, то есть на слитую ветку.
- **Карта «файл → тест», написанная рукой,** стареет: «insufficiently, inexactly,
  and incorrectly grouped» [S7]. [вывод] Лекарства три: неизвестный файл значит
  «общий», бот без строки в таблице роняет запуск, полный набор ловит остальное.

### Скорость набора на Rust

- **Уровень оптимизации.** Похожий проект с симуляцией: прогон 977 → 120 секунд при
  `opt-level = 1`, но сборка с нуля 143 → 287 секунд; уровни 2 и 3 не быстрее [C1].
  Профиль `test` наследует `dev`, где оптимизации нет [C2].
- **Обратный случай:** в другом проекте CI на Windows стал дольше, 4,6 → 7,6 минуты,
  потому что тестов мало, а сборка дорогая [C3]. [вывод] Мерить надо сборку вместе с
  прогоном.
- **cargo test гоняет наборы по одному,** «each test binary is run serially»;
  nextest запускает процесс на тест и на Linux быстрее в 1,37–3,38 раза, а на Windows
  платит за каждый процесс [C4] [C5].
- **Один бинарник тестов вместо многих** ускорил сборку тестов самого Cargo втрое [M1].
- **Общая папка сборки на несколько рабочих копий** даёт проверить чужой код: копии
  пишут в одни файлы, а замок держится только на время сборки [C6].

### Агенты и проверки

- Агенты запускают тесты в среднем 8,8 раза на задачу; запрет запуска почти не
  снизил успех на малых починках и сэкономил больше половины токенов [A4]. [вывод]
  Это довод за редкие прогоны, а не за их отсутствие: задачи там не игра.
- Anthropic, 16 параллельных агентов: печатать несколько строк, остальное в файл,
  причину ошибки одной строкой рядом со словом ERROR, по умолчанию быстрый режим [A1].
- Подсказка, какие тесты под угрозой, снизила поломки с 6,08 % до 1,82 %, а голое
  «сначала тест» подняло их до 9,94 % [A5] (малые модели, 100 и 25 задач).

### Как проверить сам набор

- Google: у 70 % из 1502 важных ошибок подсаженная ошибка того же рода была бы видна
  в том изменении, что их внесло; у 30 % нет [G5]. [вывод] Подсаженные ошибки дают
  честную, но не полную оценку. Наш замер этим способом в
  [ADR 0100](../decisions/0100-one-command-for-the-checks.md).

## Сравнение

| Элемент | Rare | Factorio | Stripe, Shopify | Cascade до 24 декабря | Cascade теперь |
| --- | --- | --- | --- | --- | --- |
| Во время работы | связанные тесты | свои тесты | около 5 % набора | кто что вспомнит, часто всё | `check`: части тронутых систем |
| Перед отправкой | связанные, цель до часа | свои тесты | выбор по изменению | `cargo test` целиком и боты по одному | `check push`: тронутое целиком, по одной части от каждой системы |
| Всё | ферма, постоянно | сервер, на каждый коммит | при выкладке | никто и никогда целиком | `check full` на слитой ветке |
| Капризный тест | карантин, срок, удаление | порядок зависимости | обязательный список | неизвестно, что было красным раньше | старая краснота отделена от новой |

## Что берём

| Что | Зачем | Откуда | Куда в Cascade | Статус |
| --- | --- | --- | --- | --- |
| Три ступени с разным сроком | быстрый ответ, полный набор остаётся | [G3] [S2] [R1] | `scripts/check.mjs` | в ADR 0100 |
| Таблица «файлы → боты» текстом в репозитории; незнакомый файл значит «общий» | не потерять связь систем | [S1] [S7] | `scripts/checks.mjs` | в ADR 0100 |
| Полный набор раз на пачку слияний, одной сессией | ошибки стыков | [F2] [S3] [S6] | ветка геймплея | в ADR 0100 |
| Не повторять прошедшее на той же сборке | пять сессий не платят за одно пять раз | [S8] | общая память машины | в ADR 0100 |
| Общий предел одновременных ботов | компьютер остаётся живым | [C7] | места в общей папке | в ADR 0100 |
| Короткий вывод, журнал в файл | внимание агента | [A1] [A2] | `check.mjs` | в ADR 0100 |
| Крайние случаи в тесты ядра, бот один на историю | дешевле и точнее | [R1] | правило для новых проверок | в ADR 0100 |
| Наборы ядра до конца, а не до первого красного | cargo прячет остальное | наш замер | `check.mjs` | в ADR 0100 |
| Подсаженные ошибки как экзамен набора | знать цену сокращения | [G5] | раз в месяц и при смене таблицы | в ADR 0100 |

## Что не берём

| Что | Почему | Откуда |
| --- | --- | --- |
| Повтор упавшего бота | ядро детерминированное: повтор спрячет ошибку | [R1] |
| Удалить редкие тесты насовсем | пропуски до 52,2 % упавших сборок | [G4] |
| Выбор обученной моделью | нужна большая история прогонов, у нас её нет | [S9] |
| Общую папку сборки на все копии | проверяется чужой код | [C6] |
| nextest, sccache, другой компоновщик | после починки одного теста выигрыш мал, а ставить их надо в каждую копию | [C5] [C8] |
| Очередь слияний GitHub | ветки геймплея сливает одна сессия, скрипта хватает | [S10] |
| Эталонные картинки | дорого держать: у Frostbite 32 849 эталонов, «Long-term pain» | [B5] |
| Контрольные суммы мира как эталон | правила меняются каждый день, сумма краснеет на каждой нужной правке; проверяем исход и сохранение денег и массы | [вывод] из [F1] [B6] |

## Идеи для видения

Пока нет: разбор о процессе.

## Открытые вопросы

- [ ] Полный набор по ночам на сервере GitHub, когда геймплей окажется в `main`:
  расписание Actions работает только из основной ветки. Лимиты не проверяли.
- [ ] Один бинарник для тестов ядра (`tests/it/main.rs`): выигрыш в сборке, но
  правит файлы всех сессий. Делать, когда ветки сольются.

## Источники

Все страницы открыты 2026-12-24 тремя сессиями поиска. Знак † значит: число или
цитата видны только в пересказе страницы, с её текстом не сверены.

| Метка | Источник | Автор или студия | Опубликован | Ссылка |
| --- | --- | --- | --- | --- |
| R1 | Automated Testing of Gameplay Features in Sea of Thieves | Rare, GDC | 2019-03 | https://media.gdcvault.com/gdc2019/presentations/Masella_Robert_AutomatedTestingOf.pdf |
| F1 | Friday Facts 60 | Wube | 2014-11-14 | https://direct.factorio.com/blog/post/fff-60 |
| F2 | Friday Facts 315 | Wube | 2019-10-04 | https://direct.factorio.com/blog/post/fff-315 |
| F3 | Friday Facts 366 | Wube | 2021-06-18 | https://direct.factorio.com/blog/post/fff-366 |
| B1 | Designing AI to test a game about AI † | Croteam | 2015-09-25 | https://blog.playstation.com/2015/09/25/the-talos-principle-on-ps4-designing-ai-to-test-a-game-about-ai/ |
| B2 | The secret AI testers inside The Division † | Ubisoft | 2020-03-04 | https://www.gamedeveloper.com/design/the-secret-ai-testers-inside-tom-clancy-s-the-division |
| B3 | Monthly Report, November & December 2021 † | CIG | 2022 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_November_%26_December_2021 |
| B4 | Automated Testing for League of Legends † | Riot | 2016-02-26 | https://www.riotgames.com/en/news/automated-testing-league-legends |
| B5 | Testing Rendering Code at Frostbite | EA | 2024 | https://enginearchitecture.org/downloads/Testing_Rendering_Code_at_Frostbite-REAC.pdf |
| B6 | Determinism in League of Legends † | Riot | 2018-05-01 | https://www.riotgames.com/en/news/determinism-league-legends-fixing-divergences |
| D1 | Simulation and Testing † | FoundationDB | без даты | https://apple.github.io/foundationdb/testing.html |
| D2 | A Tale of Four Fuzzers † | TigerBeetle | 2025-11-28 | https://tigerbeetle.com/blog/2025-11-28-tale-of-four-fuzzers/ |
| D3 | Gradius † | Antithesis | 2025-02-21 | https://antithesis.com/blog/2025/gradius/ |
| D4 | First return, then explore | Uber AI, OpenAI | 2021-09-16 | https://arxiv.org/pdf/2004.12919 |
| G1 | Taming Google-Scale Continuous Testing | Google | 2017 | https://huang.isis.vanderbilt.edu/cs8395-f23/paper/google-testing-icse-seip-17.pdf |
| G2 | Where do our flaky tests come from? | Google | 2017-04 | https://testing.googleblog.com/2017/04/where-do-our-flaky-tests-come-from.html |
| G3 | Software Engineering at Google, гл. 23 | Google | 2020 | https://abseil.io/resources/swe-book/html/ch23.html |
| G4 | Evaluating Test-Suite Reduction in Real Software Evolution | Shi, Gyori и др. | 2018 | https://mir.cs.illinois.edu/gyori/pubs/issta18.pdf |
| G5 | Does mutation testing improve testing practices? | Google | 2021 | https://arxiv.org/pdf/2103.07189 |
| S1 | Selective test execution at Stripe | Stripe | 2026-04-09 | https://stripe.dev/blog/selective-test-execution-at-stripe-fast-ci-for-a-50m-line-ruby-monorepo |
| S2 | Spark Joy by Running Fewer Tests | Shopify | 2020 | https://shopify.engineering/spark-joy-by-running-fewer-tests |
| S3 | Balancing Safety and Velocity in CI/CD † (доли) | Slack | 2022 | https://slack.engineering/balancing-safety-and-velocity-in-ci-cd-at-slack/ |
| S4 | Testing Firefox more efficiently with machine learning | Mozilla | 2020-07 | https://hacks.mozilla.org/2020/07/testing-firefox-more-efficiently-with-machine-learning/ |
| S5 | Test selection at Adyen † | Adyen | 2024-09-23 | https://www.adyen.com/en_SG/knowledge-hub/test-selection-at-adyen |
| S6 | Selection and batching at scale (EMSE) | Concordia | 2025 | https://mcislab.github.io/publications/2025/emse_scale.pdf |
| S7 | The Rise of Test Impact Analysis | Hammant | 2017 | https://martinfowler.com/articles/rise-test-impact-analysis.html |
| S8 | Caching † | Turborepo | без даты | https://turborepo.dev/docs/crafting-your-repository/caching |
| S9 | Predictive test selection † | Meta | 2018-11-21 | https://engineering.fb.com/2018/11/21/developer-tools/predictive-test-selection/ |
| S10 | Managing a merge queue | GitHub | без даты | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue |
| M1 | Delete Cargo Integration Tests | matklad | 2021-02-27 | https://matklad.github.io/2021/02/27/delete-cargo-integration-tests.html |
| M2 | How to Test | matklad | 2021-05-31 | https://matklad.github.io/2021/05/31/how-to-test.html |
| C1 | world-simulator, замер профилей | ISibboI | 2026-12 | https://raw.githubusercontent.com/ISibboI/world-simulator/main/notes/issue-294/results.md |
| C2 | The Cargo Book, Profiles | Rust | 1.100 | https://doc.rust-lang.org/cargo/reference/profiles.html |
| C3 | rust-dos, PR 225 | dividebysandwich | 2026-10-26 | https://github.com/dividebysandwich/rust-dos/pull/225 |
| C4 | How nextest works | nextest | без даты | https://nexte.st/docs/design/how-it-works/ |
| C5 | nextest on Windows | nextest | 2025-11-17 | https://nexte.st/docs/installation/windows/ |
| C6 | bstack, issue 153 | bstack | 2026-11-26 | https://github.com/benjamin-carrasco-inno/bstack/issues/153 |
| C7 | taskboard, PR 129 | mrgnhnt96 | 2026-10-09 | https://github.com/mrgnhnt96/taskboard/pull/129 |
| C8 | sccache, Rust | Mozilla | без даты | https://raw.githubusercontent.com/mozilla/sccache/HEAD/docs/Rust.md |
| A1 | Building a C compiler with parallel Claudes | Anthropic | 2026-02-05 | https://www.anthropic.com/engineering/building-c-compiler |
| A2 | Context-efficient backpressure | HumanLayer | 2025-12-09 | https://www.humanlayer.dev/blog/context-efficient-backpressure |
| A3 | Your AI coding agents are slow because your tools talk too much † | teppana88 | 2026-02-07 | https://dev.to/teppana88/your-ai-coding-agents-are-slow-because-your-tools-talk-too-much-24h6 |
| A4 | Исследование запусков тестов агентами | arXiv 2606.26978 | 2026-06 | https://arxiv.org/abs/2606.26978 |
| A5 | Исследование подсказок о тестах под угрозой † | arXiv 2603.17973 | 2026-03 | https://arxiv.org/abs/2603.17973 |

**Не нашли:** замера ровно нашего случая (параллельные агенты, один компьютер, боты
без браузера); сравнения nextest и cargo на Windows; чисел «до и после» для начала
с сохранённого состояния у игровых студий.

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-24 | сессия лёгких проверок | создано | три исследования: Rust, игровые студии, выбор проверок |
