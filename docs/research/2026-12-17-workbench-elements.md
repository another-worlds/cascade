# ПВ-030. The workbench element by element, with references (Верстак по элементам)

Status: draft, 2026-12-17; copied into the repository 2026-12-20. Not reviewed by Alex (Лёша не смотрел). Source: the Claude Doc https://claude.ai/artifact/K6Gix5iqWwe3wB9DSCQu9Y; the Doc may grow, and a later addition is copied here too. The text below is the full Russian text, unchanged except for the pictures: links to their sources, and the credits in [images/pv-030](images/pv-030/README.md). Explanation, not norm: rules live in [../rules/](../rules/README.md), decisions in [../decisions/](../decisions/README.md); «what we take» is a proposal until Alex's word or an ADR ([README](README.md), rule 6).

**Картинки, 2026-12-24.** Репозиторий открытый, поэтому чужих картинок в нём нет (Лёша: «Да, убирай картинки»). На месте каждой стоит ссылка на источник. Слова «копия» и имена файлов ниже относятся к копиям, которые теперь хранятся вне репозитория; чья картинка и откуда, записано в папке, на которую ссылается текст.

| Field | Value |
| --- | --- |
| ID | ПВ-030 |
| Created | 2026-12-17 |
| Domain | look |
| Also | play, interface |
| Tags | body-and-hands, repair-and-modules, feel, visual-style, interface-and-help |
| In one line | A bench top with a grid of sockets, an arm from a socket for each loose part, holograms only as outlines; Alex's decision of 17 December on the gradient of automation from the core worlds to the frontier |

---

## ПВ-030. Верстак по элементам: что держит, что подсказывает, что оставить из исходного среза (полный текст)

| Поле | Значение |
| --- | --- |
| ID | ПВ-030 |
| Статус | черновик, не просмотрено Лёшей |
| Создан | 2026-12-17 |
| Проверен | 2026-12-17 |
| Следующая проверка | перед переделкой верстака |
| Ведёт | тред «создание оружия на верстаках» |
| Домен | облик |
| Также | игра, интерфейс |
| Теги | тело-и-руки, ремонт-и-модули, ощущение, визуальный-стиль, интерфейс-и-справка |
| Связи | ПВ-022 (крафт оружия, исходный срез: что сработало); ПВ-025 (референсник облика: общий стиль); ПВ-027 (хранение у верстака: стойка и склады); ПВ-028 (тактильность сборки: касание и тиски) |

## Вопрос

Как устроить верстак, чтобы сборка оставалась тактильной: изделие и детали держатся физически, руки-манипуляторы выезжают под каждую деталь, голограмма только подсказывает. Вопрос встал 17 декабря на звонке: Лёша дал пункты по стойке, стенду моделей, ролям оружия и обучению \[А 17.12, 15:03–15:07\], затем уточнил про тактильность и манипулятор \[А 17.12, 15:20\] и про руки из гнёзд \[А 17.12, 15:23\]. Он просил разобрать каждый элемент: свои пункты, выводы исходного верстака и последний комментарий, и к каждому дать референсы \[А 17.12, 15:21\].

## Вывод в одну строку

Для верстака Cascade, где деталей может быть сколько угодно, берём столешницу с сеткой гнёзд, из которых под каждую свободную деталь выезжает своя рука, а не одну фиксированную трёхрукую машину и не левитацию, чтобы всё держалось по-настоящему, ценой загромождения кадра, которое решаем правилами раскладки и отводом рук.

## Про картинки

Сначала сеть этой рабочей среды не дала скачать картинки напрямую. 17 декабря я снял их облачным браузером, а потом докачал недостающие. Теперь картинка стоит под всеми 38 референсами (36 разных файлов, часть повторяется у одного источника), с подписью, ссылкой на страницу и автором. Шесть картинок с ArtStation заменены полноразмерными оригиналами вместо скриншотов. Копии лежат в images/pv-030/ с описью index.md, чтобы картинки не пропали, когда страницы исчезнут. Две оговорки: для POGO на странице SAE картинки нет, поэтому стоит патентный чертёж такой же переставляемой оснастки; ячейка Kawasaki снята со страницы самой Kawasaki, потому что журнал assemblymag.com отказал браузеру. Каждую картинку я посмотрел и сверил с подписью. Метки \[не проверено глазами\] остались от первой версии.

## Сводка

- Сетка гнёзд в столешнице с выезжающими руками \[А 15:23\] имеет прямые реальные прообразы: столы с сеткой отверстий под оснастку (Siegmund), авиационная оснастка POGO из автоматически переставляемых стоек, матрица штифтов, которая запоминает форму детали и держит её.
- Голограмма-подсказка в реальном производстве привязана к самой детали и только показывает куда и что: HoloLens Guides у Toyota, световые подсказки LightGuide.
- «Ничего не телепортируется» хорошо показано в сцене снятия костюма из «Мстителей» (2012): каждая рука откручивает одну часть и уносит её под платформу.
- Реальные оружейники держат длинное изделие в двух точках, мягкая люлька и жёсткие тиски для момента это разные вещи (Real Avid, Tipton). Это стоит сохранить у рук.
- Из исходного среза сохраняем то, что Лёше понравилось: винты с моментом, кабели и цепочки, пробу и клеймо, паспорт, разнос V, спокойный цех и свет, камеру как предметную съёмку. Главный конфликт с новыми пунктами: корпус больше не задаёт роль оружия.

## Часть 1. Пункты Лёши со звонка 17 декабря

### А1. Без пустот по бокам, полупульт вместо верстака XIX века

- **Что:** по бокам верстака сейчас пусто, а сам он выглядит как из XIX века. Нужен футуристический полупульт с продвинутой рабочей системой \[А 15:03\].
- **Зачем:** рабочее место должно выглядеть как машина, которая помогает собирать, а не как стол.
- **Референсы:**
  - [Оружейный верстак Southwest Solutions](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/): за изделием стальная перфопанель с шагом 1 дюйм, на ней стойки на 6 винтовок и 5 пистолетов, полки, лотки; столешница глубиной 76 см, высота 107 см стоя. Берём: боковые и задние зоны заняты хранением, а не пустые.

    [Картинка у источника: Armorer bench, Southwest Solutions Group](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/)

    *Armorer bench, Southwest Solutions Group. Источник: [страница](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/), снято 17.12.2026, копия в images/pv-030/A1-1\_southwest-armorer-bench.jpg*
  - [Стол Treston WB815](https://uk.rs-online.com/web/p/workbenches/2840477) и [рейка Treston для света и подвесов](https://www.treston.com/accessories/lighting-and-tool-support/light-and-balancer-rail-esd-m12001200): высота столешницы 700–1100 мм на электроприводе, над столом рейка 1200 мм под свет и инструмент. Берём: стол как машина с приводами, а не мебель.

    [Картинка у источника: Treston WB815 electric height-adjustable workbench, RS Components](https://uk.rs-online.com/web/p/workbenches/2840477)

    *Treston WB815 electric height-adjustable workbench, RS Components. Источник: [страница](https://uk.rs-online.com/web/p/workbenches/2840477), снято 17.12.2026, копия в images/pv-030/A1-2\_treston-wb815.jpg*

    [Картинка у источника: Treston light and balancer rail ESD M1200, Treston](https://www.treston.com/accessories/lighting-and-tool-support/light-and-balancer-rail-esd-m12001200)

    *Treston light and balancer rail ESD M1200, Treston. Источник: [страница](https://www.treston.com/accessories/lighting-and-tool-support/light-and-balancer-rail-esd-m12001200), снято 17.12.2026, копия в images/pv-030/A1-3\_treston-light-balancer-rail.jpg*
  - [Fenrisulfr’s Armory, Bryan Koh](https://bryankohwr.artstation.com/projects/eRLqK6) \[не проверено глазами\]: концепт оружейного хаба по мотивам Cyberpunk 2077, Mass Effect и Metro Exodus, с модельным листом зон. Берём: раскладку места на зоны ремонта, апгрейда и хранения.

    [Картинка у источника: Fenrisulfr's Armory, final composition, Bryan Koh (ArtStation)](https://bryankohwr.artstation.com/projects/eRLqK6)

    *Fenrisulfr’s Armory, final composition, Bryan Koh (ArtStation). Источник: [страница](https://bryankohwr.artstation.com/projects/eRLqK6), снято 17.12.2026, копия в images/pv-030/A1-4\_bryan-koh-fenrisulfr-armory.jpg*
  - [Spaceship Repair Mechanic Bay, Kim Boustead](https://kimboustead.artstation.com/projects/qANexa) \[не проверено глазами\]: компактный отсек ремонта оружия с роборукой. Берём: как sci-fi отсек занимает стены оснасткой.

    [Картинка у источника: Spaceship Repair Mechanic Bay, render, Kimberly Boustead (ArtStation)](https://kimboustead.artstation.com/projects/qANexa)

    *Spaceship Repair Mechanic Bay, render, Kimberly Boustead (ArtStation); нижняя полоса с контактом автора обрезана. Источник: [страница](https://kimboustead.artstation.com/projects/qANexa), снято 17.12.2026, копия в images/pv-030/A1-5\_kim-boustead-repair-bay.jpg*

### А2. Слева стенд готовых проверенных моделей

- **Что:** слева стоят готовые модели, собранные и проверенные. Клик раскладывает модель на детали на стойку или превращает её в голографический чертёж, по которому собираешь \[А 15:04\].
- **Зачем:** быстрый вход: сначала готовая вещь, потом её устройство.
- **Референсы:**
  - [Half-Life: Alyx, фабрикатор Combine](https://combineoverwiki.net/wiki/Combine_Fabricator) \[не проверено глазами\]: игрок кладёт оружие в люльку, которая его держит, экран показывает только выбор, смолу закладывают рукой в выдвижной слот. Берём: готовую модель снимают со стенда и кладут в держатель руками.

    [Картинка у источника: Half-Life: Alyx, Combine fabricator, screen INSERT WEAPON IN CRADLE](https://half-life.fandom.com/wiki/Combine_Fabricator)

    *Half-Life: Alyx, фабрикатор Combine: экран просит вставить оружие в люльку, рядом счётчик смолы, люлька открыта. Скриншот Valve через Half-Life Wiki (Fandom). Источник: [страница](https://half-life.fandom.com/wiki/Combine_Fabricator), снято 17.12.2026, копия в images/pv-030/A2-1\_hla-combine-fabricator-cradle.jpg*
  - [Real Avid AR-15 Master Bench Block](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/): у каждой детали своё подписанное гнездо, мелочь держат магниты. Берём: модель раскладывается не в кучу, а по своим гнёздам.

    [Картинка у источника: Real Avid AR-15 Master Bench Block, Shooting Illustrated](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/)

    *Real Avid AR-15 Master Bench Block, Shooting Illustrated. Источник: [страница](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/), снято 17.12.2026, копия в images/pv-030/A2-2\_real-avid-ar15-bench-block.jpg*
  - [ABB YuMi на заводе Hawa](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa): камера на захвате сверяет собранный узел с эталоном. Берём: готовая модель на стенде служит эталоном для сверки.

    [Картинка у источника: ABB YuMi at Hawa, ABB news](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa)

    *ABB YuMi at Hawa, ABB news. Источник: [страница](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa), снято 17.12.2026, копия в images/pv-030/A2-3\_abb-yumi-hawa.jpg*

### А3. Стойка стопкой к игроку, детали в порядке установки, варианты в ячейке

- **Что:** стойка работает кнопками и визуально, стопкой к игроку, так что при любом размере оружия видно и оружие, и стойку. Детали лежат в порядке установки: ствол, затвор и так далее. В ячейке не одна деталь на роль, а несколько вариантов по размеру, физике и материалу, например голографической проекцией \[А 15:05\].
- **Зачем:** выбор детали не уводит взгляд от изделия.
- **Референсы:**
  - [Лотки Southwest Solutions на перфопанели](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/): контейнеры висят на уровне глаз и снимаются. Берём: детали в пределах вытянутой руки, но вне зоны изделия.

    [Картинка у источника: Armorer bench parts bins on louvered panel, Southwest Solutions Group](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/)

    *Armorer bench parts bins on louvered panel, Southwest Solutions Group. Источник: [страница](https://www.southwestsolutions.com/divisions/public-safety/law-enforcement-furniture/armorer-benches-for-law-enforcement/), снято 17.12.2026, копия в images/pv-030/A3-1\_southwest-parts-bins.jpg*
  - [Ряды лотков Treston на стойках](https://www.treston.com/pdf/node/237): глубина 100 мм, верхние ряды выносят кронштейнами вперёд, чтобы они не уходили от рук. Берём: ступенчатую стопку, наклонённую к игроку, как в ПВ-027.

    [Картинка у источника: Treston bin rails on uprights, Treston product sheet](https://www.treston.com/pdf/node/237)

    *Рейки для лотков на стойках, Treston (первая страница каталожного листа). Источник: [PDF](https://www.treston.com/pdf/node/237), снято 17.12.2026, копия в images/pv-030/A3-2\_treston-bin-rails.jpg*
  - [Real Avid Master Gun Workstation](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/): магнитный лоток и стойки для инструмента встроены в основание держателя. Берём: стойка живёт на одной базе с изделием.

    [Картинка у источника: Real Avid Master Gun Workstation, Brownells product page](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/)

    *Real Avid Master Gun Workstation, Brownells product page. Источник: [страница](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/), снято 17.12.2026, копия в images/pv-030/A3-3\_real-avid-master-gun-workstation.jpg*

### А4. Ролей оружия нет, корпус делается под собранные детали

- **Что:** корпус, который задаёт роль, слабая идея. Ролей (пистолет, дробовик, снайперская винтовка) нет, роль дают компоненты. Хват, длина затвора и прочее уходят в корпус, который делается после деталей \[А 15:05\].
- **Зачем:** свобода конструкции: оружие получается из того, что собрал.
- **Референсы:**
  - [Tipton Best Gun Vise](https://www.primaryarms.com/tipton-best-gun-vise-181181): по алюминиевому швеллеру ездят независимые опоры, одна база держит болтовую винтовку, переломное ружьё, AR-15 и пистолет. Берём: держатель не знает роли оружия, он подстраивается под детали.

    [Картинка у источника: Tipton Best Gun Vise, Primary Arms product page](https://www.primaryarms.com/tipton-best-gun-vise-181181)

    *Tipton Best Gun Vise, Primary Arms product page. Источник: [страница](https://www.primaryarms.com/tipton-best-gun-vise-181181), снято 17.12.2026, копия в images/pv-030/A4-1\_tipton-best-gun-vise.jpg*
  - [Metro Exodus, интервью с арт-директором](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx): 4A хотели, чтобы оружие можно было собрать в реальном мире, и сделали чистку частью игры. Берём: корпус как оболочка вокруг реально работающей механики.

    [Картинка у источника: Metro Exodus weapon, Game Informer feature (4A Games)](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx)

    *Metro Exodus weapon, Game Informer feature (4A Games). Источник: [страница](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx), снято 17.12.2026, копия в images/pv-030/A4-2\_metro-exodus-gun.jpg*
  - Пробел: реального или игрового примера «корпус формуется вокруг уже собранной механики» я не нашёл, это стоит поискать отдельно.

### А5. Три пути к интересному

- **Что:** по порядку: пострелять из готового и потрогать; собрать готовую модель по деталям или чертежу; собрать с нуля что хочешь \[А 15:06\].
- **Зачем:** игрок быстрее доходит до интересного.
- **Референсы:**
  - [HoloLens 2 и Dynamics 365 Guides у Toyota](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/): шаги записывают и проигрывают голографической инструкцией, обучение короче на 20–50%. Берём: второй путь как проигрывание готовой сборки по шагам.

    [Картинка у источника: HoloLens 2 object understanding at Toyota, Microsoft Source](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/)

    *HoloLens 2 object understanding at Toyota, Microsoft Source. Источник: [страница](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/), снято 17.12.2026, копия в images/pv-030/A5-1\_hololens2-toyota-object-understanding.jpg*
  - [Gunsmith Simulator](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/) \[не проверено глазами\]: заказы на ремонт и кастомизацию готового оружия. Берём: начинать с готовой вещи, а не с пустого стола.

    [Картинка у источника: Gunsmith Simulator, Steam store page art (Accept orders)](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/)

    *Gunsmith Simulator, Steam store page art (Accept orders). Источник: [страница](https://store.steampowered.com/app/1101120/Gunsmith_Simulator/), снято 17.12.2026, копия в images/pv-030/A5-2\_gunsmith-simulator-orders.jpg*
  - [Half-Life: Alyx, фабрикатор](https://combineoverwiki.net/wiki/Combine_Fabricator): улучшение начинается с готового оружия в руках. Берём: первый путь «взял и потрогал» до любой сборки.

### А6. Детали не ложатся друг на друга

- **Что:** при любом размере и числе деталей всё видно. На игре несколько принесённых деталей легли друг на друга. Детали всегда раскладываются по ролям, иначе по порядку установки. Друг на друга можно там, где это логично, например планка Пикатинни на планку \[А 15:07\].
- **Зачем:** куча скрывает детали и ломает выбор.
- **Референсы:**
  - [Советы TFB по оружейному столу](https://www.thefirearmblog.com/blog/2021/11/28/tfb-armorers-bench-general-bench-setup-quick-tips/): магнитные лотки держат мелкую сталь, штифты временно держат лентой, мягкий коврик бережёт деталь. Берём: у каждой мелочи своё место.

    [Картинка у источника: TFB Armorer's Bench: General Bench Setup Quick Tips, TheFirearmBlog](https://www.thefirearmblog.com/blog/2021/11/28/tfb-armorers-bench-general-bench-setup-quick-tips/)

    *TFB Armorer’s Bench: General Bench Setup Quick Tips, TheFirearmBlog. Источник: [страница](https://www.thefirearmblog.com/blog/2021/11/28/tfb-armorers-bench-general-bench-setup-quick-tips/), снято 17.12.2026, копия в images/pv-030/A6-1\_tfb-bench-setup-tips.jpg*
  - [Матрица штифтов, которая запоминает форму](https://arxiv.org/pdf/2005.09968): штифты принимают контур детали и держат её; если зоны двух деталей перекрываются, общие штифты не держат ни одну. Берём: правило минимального зазора между зонами деталей, иначе держание ломается.

    [Картинка у источника: Shape-memorable adaptive pin array fixture, Fig. 11, arXiv 2005.09968](https://arxiv.org/pdf/2005.09968)

    *Рис. 11 статьи: робот кладёт детали в матрицу штифтов, которая запомнила их форму. Shi, Hu, Nagata, Wan, Domae, Harada, «Development of a Shape-memorable Adaptive Pin Array Fixture». Источник: [arXiv 2005.09968](https://arxiv.org/pdf/2005.09968), снято 17.12.2026, копия в images/pv-030/A6-2\_pin-array-fixture-fig11.jpg*
  - [Real Avid Master Bench Block](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/): подписанное гнездо под каждую деталь. Берём: гнездо по роли.

    [Картинка у источника: Real Avid AR-15 Master Bench Block, Shooting Illustrated](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/)

    *Real Avid AR-15 Master Bench Block, Shooting Illustrated. Источник: [страница](https://www.shootingillustrated.com/content/first-look-real-avid-ar-15-master-bench-block/), снято 17.12.2026, копия в images/pv-030/A2-2\_real-avid-ar15-bench-block.jpg*

## Часть 2. Выводы исходного верстака, которые сработали

Лёше исходный верстак тоже нравится \[А 15:21\]. Ниже то, на чём он стоял (ПВ-022 и решения среза).

### Б1. Чертежей нет, оружие = то, что встало в гнёзда

- **Что и зачем:** имя и числа оружия выводятся из деталей, рецептов нет (решения 1 и 6). Это совпадает с пунктом А4 и усиливается им.
- **Референсы:** [Metro Exodus](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx): реалистичная собираемость; [Tipton](https://www.primaryarms.com/tipton-best-gun-vise-181181): держатель без «типа» оружия.

  [Картинка у источника: Metro Exodus weapon, Game Informer feature (4A Games)](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx)

  *Metro Exodus weapon, Game Informer feature (4A Games). Источник: [страница](https://www.gameinformer.com/b/features/archive/2018/02/14/the-secret-details-behind-metro-exodus-new-guns.aspx), снято 17.12.2026, копия в images/pv-030/A4-2\_metro-exodus-gun.jpg*

  [Картинка у источника: Tipton Best Gun Vise, Primary Arms product page](https://www.primaryarms.com/tipton-best-gun-vise-181181)

  *Tipton Best Gun Vise, Primary Arms product page. Источник: [страница](https://www.primaryarms.com/tipton-best-gun-vise-181181), снято 17.12.2026, копия в images/pv-030/A4-1\_tipton-best-gun-vise.jpg*

### Б2. Пять цепочек и кабели руками

- **Что и зачем:** крепёж, подача, энергия, сигнал, тепло видны до выстрела, кабели прокладывает игрок (решения 3 и 4).
- **Референсы:** [роборука Aliens: Dark Descent, Axel Martin](https://axel2048.artstation.com/projects/rJZZaE) \[не проверено глазами\]: гидравлика и открытые шарниры; [Yaskawa SDA10F](https://yaskawa.eu.com/robotics/robots/handling-mounting/productdetail/product/sda10f_714): кабели проложены внутри рук. Берём: руки не должны путаться с кабелями изделия, свои кабели прячут внутрь.

  [Картинка у источника: Aliens: Dark Descent mech arms, Axel Martin (ArtStation)](https://axel2048.artstation.com/projects/rJZZaE)

  *Aliens: Dark Descent mech arms, Axel Martin (ArtStation), (c) 2023 20th Century Studios, Tindalos Interactive. Источник: [страница](https://axel2048.artstation.com/projects/rJZZaE), снято 17.12.2026, копия в images/pv-030/B2-1\_axel-martin-aliens-mech-arms.jpg*

  [Картинка у источника: Yaskawa Motoman SDA10F, Yaskawa product page](https://yaskawa.eu.com/robotics/robots/handling-mounting/productdetail/product/sda10f_714)

  *Yaskawa Motoman SDA10F, Yaskawa product page. Источник: [страница](https://yaskawa.eu.com/robotics/robots/handling-mounting/productdetail/product/sda10f_714), снято 17.12.2026, копия в images/pv-030/B2-2\_yaskawa-sda10f.jpg*

### Б3. Винты с моментом

- **Что и зачем:** держишь ЛКМ до зелёной зоны, щелчок отрыва биты (решение 7). Это главный тактильный жест среза.
- **Референсы:** [обзор Real Avid MGW](https://www.thefirearmblog.com/blog/2023/07/16/tfb-armorers-bench-new-real-avid-master-gun-workstation-review/): пластиковая люлька не годится под большой момент, нужны стальные тиски; [ячейка Kawasaki в авиасборке](https://www.assemblymag.com/articles/99368-robots-coordinate-for-aerospace-assembly): одна рука держит основу, вторая прижимает гайку, пока идёт клёпка. Берём: у руки два режима, люлька и жёсткий хват под момент.

  [Картинка у источника: TFB Armorer's Bench: Real Avid Master Gun Workstation Review, Sam.S, TheFirearmBlog](https://www.thefirearmblog.com/blog/2023/07/16/tfb-armorers-bench-new-real-avid-master-gun-workstation-review/)

  *TFB Armorer’s Bench: Real Avid Master Gun Workstation Review, Sam.S, TheFirearmBlog. Источник: [страница](https://www.thefirearmblog.com/blog/2023/07/16/tfb-armorers-bench-new-real-avid-master-gun-workstation-review/), снято 17.12.2026, копия в images/pv-030/B3-1\_tfb-real-avid-mgw-review.jpg*

### Б4. Картинка в картинке и линза

- **Что и зачем:** линза у винта показывает момент, окно пробы показывает выстрел (решение 11).
- **Референсы:** [da Vinci, тележка с руками](https://collection.sciencemuseumgroup.org.uk/objects/co8606522/patient-side-cart-from-da-vinci-classic-surgical-system-robotic-surgery-unit): одна из рук держит камеру. Берём: линза может быть камерой на отдельной руке, а не окном из ниоткуда.

  [Картинка у источника: da Vinci Classic patient-side cart and console, Science Museum Group Collection](https://collection.sciencemuseumgroup.org.uk/objects/co8606522/patient-side-cart-from-da-vinci-classic-surgical-system-robotic-surgery-unit)

  *da Vinci Classic patient-side cart and console, Science Museum Group Collection. Источник: [страница](https://collection.sciencemuseumgroup.org.uk/objects/co8606522/patient-side-cart-from-da-vinci-classic-surgical-system-robotic-surgery-unit), снято 17.12.2026, копия в images/pv-030/B4-1\_da-vinci-cart-science-museum.jpg*

### Б5. Проба, клеймо, паспорт, кадр героя

- **Что и зачем:** проба 125% называет слабую деталь, клеймо и паспорт делают изделие вещью (решения 13, 22, 23, 36).
- **Референсы:** [YuMi на Hawa](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa): годное съезжает вправо, брак уходит в контейнер слева. Берём: видимый маршрут готового изделия после пробы.

  [Картинка у источника: ABB YuMi at Hawa, ABB news](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa)

  *ABB YuMi at Hawa, ABB news. Источник: [страница](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa), снято 17.12.2026, копия в images/pv-030/A2-3\_abb-yumi-hawa.jpg*

### Б6. Спокойный цех, материалы и свет

- **Что и зачем:** приглушённые цвета, оранжевый только на опасном, тёмная сталь, полимер и медь, тёплый ключевой свет (решения 18–25, 32, 35).
- **Референсы:** [Precision Axis, Alejandro Méndez](https://alejandro_xyz.artstation.com/projects/EYLNe4) \[не проверено глазами\]: хром и матовый чёрный у точного инструмента, мягкий рассеянный свет; [TLOU2 Gunsmith Workbench, Pavel Sushchenko](https://crazy_mind.artstation.com/projects/3ER9PY) \[не проверено глазами\]: макросвет и потёртое железо. Берём: руки чище и точнее оружия, это читается материалом.

  [Картинка у источника: Precision Axis, Alejandro Méndez (ArtStation)](https://alejandro_xyz.artstation.com/projects/EYLNe4)

  *Precision Axis, Alejandro Méndez (ArtStation). Источник: [страница](https://alejandro_xyz.artstation.com/projects/EYLNe4), снято 17.12.2026, копия в images/pv-030/B6-1\_alejandro-mendez-precision-axis.jpg*

  [Картинка у источника: TLOU2 Gunsmith Workbench fan art, Pavel Sushchenko (ArtStation)](https://crazy_mind.artstation.com/projects/3ER9PY)

  *TLOU2 Gunsmith Workbench fan art, Pavel Sushchenko (ArtStation). Источник: [страница](https://crazy_mind.artstation.com/projects/3ER9PY), снято 17.12.2026, копия в images/pv-030/B6-2\_pavel-sushchenko-tlou2-workbench.jpg*

### Б7. Разнос V

- **Что и зачем:** детали расходятся вдоль осей гнёзд с номерами порядка сборки (решения 27 и 42).
- **Референсы:** [позиционер ABB IRP L](https://www.abb.com/global/en/areas/robotics/products/equipment/workpiece-positioners/irp-l): изделие поворачивают к инструменту между двумя бабками. Берём: при руках разнос можно делать самими руками, каждая отводит свою деталь, без левитации.

  [Картинка у источника: ABB IRP L workpiece positioner, ABB](https://www.abb.com/global/en/areas/robotics/products/equipment/workpiece-positioners/irp-l)

  *ABB IRP L workpiece positioner, ABB. Источник: [страница](https://www.abb.com/global/en/areas/robotics/products/equipment/workpiece-positioners/irp-l), снято 17.12.2026, копия в images/pv-030/B7-1\_abb-irp-l.jpg*

### Б8. Камера как предметная съёмка

- **Что и зачем:** длинный объектив 34°, оружие крупно в свободной зоне экрана (решение 41).
- **Референсы:** [Precision Axis](https://alejandro_xyz.artstation.com/projects/EYLNe4): студийная подача. Берём: тот же язык кадра, только теперь в кадре и руки.

  [Картинка у источника: Precision Axis, Alejandro Méndez (ArtStation)](https://alejandro_xyz.artstation.com/projects/EYLNe4)

  *Precision Axis, Alejandro Méndez (ArtStation). Источник: [страница](https://alejandro_xyz.artstation.com/projects/EYLNe4), снято 17.12.2026, копия в images/pv-030/B6-1\_alejandro-mendez-precision-axis.jpg*

## Часть 3. Последний комментарий: тактильность и руки

### В1. Маленькое локальное тактильное пространство

- **Что:** в верстаке нравится, что это маленькое локальное пространство, где инструмент и детали реально за что-то держатся \[А 15:20\].
- **Референсы:**
  - [Часовой верстак Otto Frei](https://www.ottofrei.com/collections/otto-frei/products/maple-otto-frei-super-deluxe-adjustable-armrest-double-bank-watchmakers-workbench): высота около 102 см, чтобы мелочь была ближе к глазам, мягкие подлокотники, лоток на ткани ловит упавшее. Берём: свет и инструмент растут из одной мачты, под зоной сборки ловушка.

    [Картинка у источника: Otto Frei Super Deluxe watchmaker's workbench, Otto Frei](https://www.ottofrei.com/collections/otto-frei/products/maple-otto-frei-super-deluxe-adjustable-armrest-double-bank-watchmakers-workbench)

    *Otto Frei Super Deluxe watchmaker’s workbench, Otto Frei. Источник: [страница](https://www.ottofrei.com/collections/otto-frei/products/maple-otto-frei-super-deluxe-adjustable-armrest-double-bank-watchmakers-workbench), снято 17.12.2026, копия в images/pv-030/V1-1\_otto-frei-watchmakers-bench.jpg*
  - [Real Avid Master Gun Workstation](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/): около 85 × 29 × 21 см, вся оснастка на одной базе. Берём: компактность.

    [Картинка у источника: Real Avid Master Gun Workstation, Brownells product page](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/)

    *Real Avid Master Gun Workstation, Brownells product page. Источник: [страница](https://www.brownells.com/tools-cleaning/gun-tools/fixtures-blocks/master-gun-workstation/), снято 17.12.2026, копия в images/pv-030/A3-3\_real-avid-master-gun-workstation.jpg*

### В2. Манипулятор держит конструкцию

- **Что:** условный роботический мультиманипулятор держит конструкцию \[А 15:20\].
- **Референсы:**
  - [Ячейка Kawasaki в авиасборке](https://www.assemblymag.com/articles/99368-robots-coordinate-for-aerospace-assembly): один робот держит и сверлит основу, второй подносит и прижимает гайку, третий наносит герметик, цикл 39 с. Берём: держит одна рука, подносит другая.

    [Картинка у источника: Kawasaki vision-guided aerospace nutplate assembly cell](https://kawasakirobotics.com/case-studies/one-of-a-kind-vision-guided-assembly-cell/)

    *Три робота Kawasaki в ячейке сборки анкерных гаек для авиастроения, интегратор SYSTEMATIX. Это та же ячейка, что в статье assemblymag.com, снятая со страницы Kawasaki. Источник: [страница](https://kawasakirobotics.com/case-studies/one-of-a-kind-vision-guided-assembly-cell/), снято 17.12.2026, копия в images/pv-030/V2-1\_kawasaki-aero-assembly-cell.jpg*

    [Картинка у источника: Kawasaki RS010L and RS080N heads meeting to install a rivet](https://kawasakirobotics.com/case-studies/one-of-a-kind-vision-guided-assembly-cell/)

    *Там же: головы двух роботов сходятся в одной точке, один держит, другой ставит заклёпку. Копия в images/pv-030/V2-1b\_kawasaki-heads-marry.jpg*
  - [Kawasaki duAro](https://www.automate.org/robotics/news/kawasaki-robotics-releases-the-duaro-a-first-of-its-kind-collaborative-robot-for-north-american-market/anc): досягаемость 760 мм, 2 кг на руку, место одного человека. Берём: масштаб рук под человека.

    [Картинка у источника: Kawasaki duAro dual-arm cobot, Kawasaki Robotics / A3](https://www.automate.org/robotics/news/kawasaki-robotics-releases-the-duaro-a-first-of-its-kind-collaborative-robot-for-north-american-market/anc)

    *Kawasaki duAro dual-arm cobot, Kawasaki Robotics / A3 automate.org. Источник: [страница](https://www.automate.org/robotics/news/kawasaki-robotics-releases-the-duaro-a-first-of-its-kind-collaborative-robot-for-north-american-market/anc), снято 17.12.2026, копия в images/pv-030/V2-2\_kawasaki-duaro.jpg*
  - [QuadHands](https://kk.org/cooltools/?p=30729): руки на магнитах ставятся в любое место стальной базы, зажимы поворачиваются на 360°. Берём: рука крепится где нужно, а не в фиксированной точке.

    [Картинка у источника: QuadHands helping hands, Cool Tools](https://kk.org/cooltools/?p=30729)

    *QuadHands helping hands, Cool Tools (kk.org). Источник: [страница](https://kk.org/cooltools/?p=30729), снято 17.12.2026, копия в images/pv-030/V2-3\_quadhands.jpg*
  - [Trinity-type Space Handler, Sergio Botero](https://sboterod.artstation.com/projects/28gxxx) \[не проверено глазами\]: точные руки, ловкие кисти и сменные инструменты. Берём: sci-fi язык такой машины.

    [Картинка у источника: Trinity handler concept, Sergio Botero (ArtStation)](https://sboterod.artstation.com/projects/28gxxx)

    *Trinity handler concept, Sergio Botero (ArtStation). Источник: [страница](https://sboterod.artstation.com/projects/28gxxx), снято 17.12.2026, копия в images/pv-030/V2-4\_sergio-botero-trinity-handler.jpg*

### В3. Голограмма только подсказка

- **Что:** голография для гайдлайнов, не для самих вещей \[А 15:20\].
- **Референсы:**
  - [HoloLens 2 у Toyota](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/): подсказка привязана к самой детали, стрелка на болте остаётся на болте с любого ракурса. Берём: призрак и стрелка висят на реальной детали в руке.

    [Картинка у источника: HoloLens 2 object understanding at Toyota, Microsoft Source](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/)

    *HoloLens 2 object understanding at Toyota, Microsoft Source. Источник: [страница](https://news.microsoft.com/source/features/innovation/hololens-2-industrial-metaverse/), снято 17.12.2026, копия в images/pv-030/A5-1\_hololens2-toyota-object-understanding.jpg*
  - [Half-Life: Alyx, фабрикатор](https://combineoverwiki.net/wiki/Combine_Fabricator): экран только показывает выбор, всё остальное делают руки. Берём: интерфейс рядом с вещью, а не вместо неё.
  - Световые подсказки LightGuide и OPS Light Guide (контур на месте детали, шаг засчитывается только когда камера видит деталь на месте) описаны в заметках refs-030/b\_notes.md, картинок со светом на детали не нашлось.

    [Картинка у источника: Light Guide Systems projecting an instruction onto a bumper assembly](https://www.engineering.com/first-look-cut-on-the-dotted-line-projected-augmented-reality/)

    *Light Guide Systems (OPS Solutions) проецирует на сборку бампера подсказку «проверь, что клипса на месте». Кадр из видео Light Guide Systems. Источник: [engineering.com](https://www.engineering.com/first-look-cut-on-the-dotted-line-projected-augmented-reality/), снято 17.12.2026, копия в images/pv-030/V3-1\_lightguide-bumper.jpg*

    [Картинка у источника: Light Guide on HP Sprout projecting a pick instruction onto a work mat](https://www.engineering.com/first-look-cut-on-the-dotted-line-projected-augmented-reality/)

    *Там же: Light Guide на HP Sprout проецирует на коврик «возьми таблетку, 6 штук», courtesy OPS Solutions. Копия в images/pv-030/V3-2\_lightguide-sprout.jpg*

### В4. Ничего не телепортируется и не левитирует

- **Что:** система не упрощает до телепортации или левитации, она проводит с объектами манипуляции \[А 15:20\].
- **Референсы:**
  - [«Мстители» (2012), снятие костюма, разбор Sci-fi Interfaces](https://scifiinterfaces.com/2015/09/29/the-mechanized-squire/): кольцо с руками поднимается вокруг героя, каждая рука откручивает свою часть и уносит её на хранение под платформу. Берём: детали уходят и приходят руками, по одной.

    [Картинка у источника: The Avengers (2012), кадр снятия костюма](https://scifiinterfaces.com/2015/09/29/the-mechanized-squire/)

    *The Avengers (2012), кадр снятия костюма, via Sci-fi Interfaces, CC BY-SA 3.0 (кадр фильма © Marvel Studios). Источник: [страница](https://scifiinterfaces.com/2015/09/29/the-mechanized-squire/), снято 17.12.2026, копия в images/pv-030/V4-1\_avengers-suit-off.jpg*
  - [YuMi на Hawa](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa): каждая рука берёт свою деталь и несёт её. Берём: путь детали виден от стойки до гнезда.

    [Картинка у источника: ABB YuMi at Hawa, ABB news](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa)

    *ABB YuMi at Hawa, ABB news. Источник: [страница](https://new.abb.com/news/detail/67898/abbs-yumi-robot-at-hawa), снято 17.12.2026, копия в images/pv-030/A2-3\_abb-yumi-hawa.jpg*

### В5. Руки выезжают из гнёзд, по одной на деталь

- **Что:** руки выезжают новые для каждой детали, чтобы не было ограничения в числе деталей. В столешнице колпачки или отверстия, из них выезжает столько рук, сколько объектов, и каждая держит свой \[А 15:23\].
- **Референсы:**
  - [Siegmund, система зажимов на столе с отверстиями](https://www.siegmund.com/en-us/Product-Information/Product-Information/Clamping-system): зажимы, угольники, упоры и призмы ставятся в отверстия стола по единой сетке, оснастку собирают быстро и разбирают. Берём: сетка гнёзд как стандарт, в любое гнездо встаёт держатель.

    [Картинка у источника: Siegmund clamping system on a hole-grid table, Bernd Siegmund GmbH](https://www.siegmund.com/en-us/Product-Information/Product-Information/Clamping-system)

    *Siegmund clamping system: стойки в столе с сеткой отверстий, Bernd Siegmund GmbH. Источник: [страница](https://www.siegmund.com/en-us/Product-Information/Product-Information/Clamping-system), снято 17.12.2026, копия в images/pv-030/V5-1\_siegmund-clamping-system.jpg*
  - [POGO, универсальная оснастка в авиастроении](https://saemobilus.sae.org/papers/pogo-flexible-tooling-universal-holding-fixture-cutting-drilling-assembly-aerospace-industry-961887): переставляется автоматически и подходит под следующие программы. Берём: стойки сами встают под форму изделия.

    [Картинка у источника: US5249785 Fig. 1, reconfigurable bed-of-nails holding fixture](https://patents.google.com/patent/US5249785)

    *Патент US5249785 (Boeing, 1993), фиг. 1: стол-оснастка из отдельно выдвигаемых стоек с присосками. На странице SAE про POGO картинки нет, это чертёж такой же переставляемой оснастки, не сам продукт POGO. Источник: [Google Patents](https://patents.google.com/patent/US5249785), снято 17.12.2026, копия в images/pv-030/V5-2\_bed-of-nails-patent-us5249785.jpg*
  - [Матрица штифтов, запоминающая форму](https://arxiv.org/pdf/2005.09968): штифты встают под контур и держат деталь; зоны разных деталей не должны перекрываться. Берём: число рук не ограничено, но у каждой зоны есть минимальный зазор.

    [Картинка у источника: Shape-memorable adaptive pin array fixture, Fig. 11, arXiv 2005.09968](https://arxiv.org/pdf/2005.09968)

    *Та же картинка, что в А6: матрица штифтов держит детали по их форме. Копия в images/pv-030/A6-2\_pin-array-fixture-fig11.jpg*
  - [inFORM, MIT Media Lab](https://tangible.media.mit.edu/project/inform): стол из подвижных штифтов меняет форму и двигает предметы по поверхности. Берём: выезд из столешницы как живая поверхность, а не набор отдельных роботов.

    [Картинка у источника: inFORM dynamic shape display, MIT Media Lab Tangible Media Group](https://tangible.media.mit.edu/project/inform/)

    *inFORM dynamic shape display, Leithinger, Follmer, Olwal, Hogge, Ishii, MIT Media Lab Tangible Media Group. Источник: [страница](https://tangible.media.mit.edu/project/inform/), снято 17.12.2026, копия в images/pv-030/V5-4\_mit-inform-shape-display.jpg*

## Конфликты между элементами

1. **Корпус без роли (А4) против корпуса с гнёздами (Б1, решение 2).** Если корпус делается последним, до него детали держатся только руками. Значит руки хранят взаимное положение деталей, а корпус потом формируется вокруг этой конфигурации. Решения 2 и 3 среза придётся переписать.
2. **Бесконечные руки (В5) против читаемости и правила «3D не меньше 75% кадра».** Двадцать рук закроют оружие. Нужны правила: рука держит только деталь, которая ещё ни к чему не прикреплена; закреплённая деталь отпускается, рука уходит в гнездо; руки тонкие и заходят снизу и сзади, не со стороны камеры.
3. **Голограмма только подсказка (В3) против голографического чертежа и вариантов голограммами (А2, А3).** Совместимо, если чертёж это контур на местах, где руки будут держать детали, а вариант в ячейке это превью, тогда как сама деталь приезжает со стойки физически.
4. **Ничего не телепортируется (В4) против «клик раскладывает модель на стойку» (А2).** Клик запускает работу рук и перенос, это занимает секунды, и это надо показать, а не скрыть.
5. **Маленькое пространство (В1) против десятков деталей и складов (А3, ПВ-027).** Склады остаются за пределами верстака, у верстака только стойка; детали со склада приезжают на стойку подачей, а не в руки игрока.
6. **Футуристический пульт (А1) против спокойного реального цеха (Б6), который Лёше тоже нравится.** Будущее в механике рук и столешницы, а цвет, материалы и свет оставить спокойными.
7. **Винты с моментом (Б3) против мягких рук.** Под затяжку рука переходит в жёсткий хват, это видно и слышно (щелчок фиксации).
8. **Стойка стопкой к игроку (А3) против узкого объектива 34° (Б8).** При 34° стойка выходит из кадра (ПВ-027), нужен расчёт кадра, где видны и оружие, и стойка, при любом размере оружия.

## Выводы для верстака

- Столешница с сеткой гнёзд; из гнезда выезжает рука под каждую свободную деталь, после крепления деталь отпускается и рука уходит.
- Длинную деталь держат две руки в двух точках, как в оружейных люльках; под момент рука переходит в жёсткий хват.
- Голограмма только контур, стрелка или призрак на реальной детали; выбор варианта на стойке показывается превью, сама деталь приезжает физически.
- Готовая модель слева: её снимают и кладут в руки, а разбор и сборка идут руками, по одной детали.
- Корпус в конце формируется вокруг того, что держат руки; роль оружия выводится из деталей.
- Из исходного среза сохраняем винты с моментом, кабели и цепочки, пробу, клеймо и паспорт, разнос V (теперь руками), спокойный цвет и свет, камеру как предметную съёмку.
- Раскладка на стойке по ролям, иначе по порядку установки; наложение только для деталей, которые друг на друга ставятся по смыслу.

## Решение Лёши, 17 дек

Это записано со звонка 17 декабря (время UTC). Раздел добавлен к документу, ничего выше не заменено. Ни в репозиторий, ни в срезы это пока не идёт.

**Что он сказал о старом верстаке \[А 16:16\].** Сильные стороны: тактильность и глубина процесса. Слабые: неудобство и работа с большим числом деталей, «вайб не верстака, а вайб завода». Панель, где голограмма переносит детали, он отклонил, потому что пропадает тактильность. Руки тактильность сохраняют и объясняют голограммы как подсказки. Его вопрос: «руки могут все собирать сами ... тогда зачем там нужен человек?» Его же мысль: разные верстаки для разного уровня развития мира, на фронтире ближе к исходному ручному, в основных мирах продвинутее, руки где-то посередине.

**Принцип, который ему понравился \[А 16:25, «Мне нравится»\].** На звонке я предложил: руки только держат, как тиски или «третья рука» (подают деталь, держат под углом, поворачивают). Вставляет, защёлкивает и подгоняет всегда человек. Голограммы показывают, куда. Механическая обработка спрятана в закрытом фабрикаторе, но фабрикатор остаётся только идеей (разбор в отдельном ПВ-032).

**Его решение \[А 16:27\].** «Да, давай сделаем градиент от основных миров до фронтира. У нас будет уменьшающийся уровень автоматизации. Закрепим это так.»

**Набросок уровней (мой, не просмотрено Лёшей):**

- **Основные миры:** умные руки выезжают из гнёзд в столешнице под каждую деталь, держат и поворачивают её, голограммы-подсказки показывают место и порядок. Собирает человек.
- **Середина:** меньше рук и они проще (одна-две, без смены под деталь), подсказки беднее, часть фиксации вручную в зажимах. Собирает человек.
- **Фронтир:** тиски, лампа, ручной инструмент, без рук и голограмм. Собирает человек, всё держит и проверяет сам.

Во всех уровнях человек собирает руками. Меняется только то, сколько ему помогает держать и подсказывать верстак.

Идея Лёши о закрытом мультифабрикаторе для заготовок (не вводим) разобрана отдельно: [ПВ-032](https://claude.ai/artifact/5oLcEHxDbWbAvhtLYToJvW).

## Градиент автоматизации: насколько сходится с видением, практиками и моим мнением

Лёша спросил на звонке \[А 16:28\]: «Предложи, насколько это сходится с общим видением проекта, общими практиками, и твоим экспертным мнением.» Ниже ответ. Сам градиент — его решение; разбор, уровни и предложения — мои, не просмотрено Лёшей.

**Коротко.** Сходится хорошо. Почти все игры с уровнями станций делают так же, как он решил: действие игрока одинаковое на всех уровнях, меняется только помощь, скорость и доступные рецепты. Главных рисков два: верхний уровень обесценивает нижний, и ручной фронтир превращается в рутину. Ответ на оба один: у каждого уровня должна быть своя причина существовать, а не только «медленнее или быстрее».

### Что делают другие

- **RimWorld:** ручной швейный стол работает «на 50% скорости» электрического, но ему не нужно электричество, поэтому он нужен до электричества и как второй стол для тренировки навыка. Действие то же. Урок: нижний уровень живёт тем, что ему не нужна инфраструктура. [Electric tailor bench](https://rimworldwiki.com/wiki/Electric_tailor_bench)
- **Space Engineers:** стартовый комплект собирает на 30% скорости и короткий список, базовый сборщик ограничен, полный сборщик с модулями до 400%. Ручные инструменты тоже по уровням. Действие то же, растёт пропускная способность. [Survival Kit](https://spaceengineerswiki.com/Survival_Kit)
- **Factorio:** сборщик 1 медленнее игрока и без модулей, сборщик 3 — «единственный, кто крафтит быстрее игрока». Уровни отличаются сразу по трём осям: скорость, модули, классы рецептов. [Assembling machine 3](https://wiki.factorio.com/Assembling_machine_3)
- **Satisfactory:** руками на верстаке выходит быстрее одной машины, но машины работают без игрока, параллельно и делают рецепты, которые верстак не берёт. Урок: автоматизация окупается свободным вниманием и особыми рецептами, а не скоростью. [Crafting Bench](https://satisfactory.wiki.gg/wiki/Crafting_Bench)
- **Valheim:** верстак повышает уровень, когда рядом ставят колоду, дубильную раму, тесло и полку инструментов. Уровень виден как реквизит вокруг станции. [PC Gamer](https://www.pcgamer.com/valheim-workbench-upgrade-level)
- **Escape from Tarkov:** уровни верстака в убежище — это логистика (дешевле ремонт, таймеры крафта до суток), а сборка оружия руками живёт отдельно и от уровня не зависит. [Workbench](https://tarkovforge.com/hideout/workbench)
- **Kingdom Come: Deliverance:** алхимия и точильный камень полностью ручные. После навыка можно автоматически варить то, что уже варил руками. Урок: автоматизация заслуживается ручным мастерством, по рецепту. [Alchemy](https://kingdomcomedeliverance.wiki.gg/wiki/Alchemy)
- **Fallout 4:** уровень сидит в перках игрока (Gun Nut 1–4), а не в станке, все верстаки одинаковые, поэтому место перестаёт иметь значение. Это обратный нашему подход. [Gun Nut](<https://fallout.wiki/wiki/Gun_Nut_(Fallout_4)>)
- **Subnautica:** вторая станция добавляет новый глагол (улучшить модуль), а не быструю копию первой. [Upgrade Modules](https://subnautica.fandom.com/wiki/Upgrade_Modules)
- **Star Citizen 4.7:** уровней фабрикатора нет, качество предмета задаёт качество сырья (0–1000). Переменная — сырьё, а не станок. [Comm-link](https://api.star-citizen.wiki/comm-links/19652)

[Картинка у источника: RimWorld: низкотехнологичная колония](https://store.steampowered.com/app/294100/)

*RimWorld, низкий уровень: костры, дерево, грядки. Источник: страница игры в Steam, Ludeon Studios.*

[Картинка у источника: RimWorld: высокотехнологичная колония](https://store.steampowered.com/app/294100/)

*RimWorld, высокий уровень: колония вокруг корабля-реактора. Та же игра, те же действия, другая техника. Steam, Ludeon Studios.*

[Картинка у источника: Valheim: мастерская обрастает реквизитом](https://store.steampowered.com/app/892970/)

*Valheim: станок, полка инструментов, наковальня, котёл. Уровень станции читается по реквизиту вокруг. Steam, Iron Gate.*

[Картинка у источника: Escape from Tarkov: уровни модулей убежища](https://store.steampowered.com/app/3932890/)

*Escape from Tarkov: схема убежища, у каждого модуля номер уровня. Steam, Battlestate Games.*

### Как это выглядит в кино и сериалах

- **Firefly:** центральные планеты под Альянсом, окраины похожи на Дикий Запад, «люди обходятся самыми простыми технологиями». Корабль снимали как «бродячий пароход на фронтире космоса», лампы старили грязью. [Wikipedia](<https://en.wikipedia.org/wiki/Firefly_(TV_series)>) · [American Cinematographer](https://theasc.com/magazine/feb03/firefly/page2.html)
- **The Expanse:** корабли Пояса в коричневых, зелёных и жёлтых тонах, Марс серо-красный и упорядоченный, ООН в цветах ВМС США. Стиль Пояса, по словам художника по костюмам, вырос «в противовес» Земле. [Inverse](https://www.inverse.com/article/27137-the-expanse-ships-design-season-2) · [Daily Dot](https://www.dailydot.com/unclick/expanse-costume-design-interview-joanne-hansen/)
- **Star Citizen, Grim HEX:** выдолбленный астероид, плохо обслуживается, половина коридоров без давления и гравитации. [starcitizen.tools](https://starcitizen.tools/Grim_HEX)
- **Cyberpunk 2077:** Виктор чинит в подвальной клинике за магазином, корпоративные клиники похожи на «интерьер корабля, скрещённый с дзен-комнатой». [Wiki](https://cyberpunk.fandom.com/wiki/Viktor)

[Картинка у источника: Cyberpunk 2077: механик варит машину в гараже](https://store.steampowered.com/app/1091500/)

*Cyberpunk 2077: тёмный гараж, работа руками. Похоже на наш фронтирный верстак. Steam, CD Projekt Red.*

[Картинка у источника: Cyberpunk 2077: окраина и небоскрёбы](https://store.steampowered.com/app/1091500/)

*Cyberpunk 2077: затопленная окраина на фоне корпоративных башен. Контраст центра и края в одном кадре. Steam, CD Projekt Red.*

### Подводные камни у других

1. **Уровни читаются как рутина.** Игрок Space Engineers: «tiered tools are just another level of tedium». [Форум Keen](https://support.keenswh.com/spaceengineers/pc/topic/remove-tiered-tools)
2. **Верхний уровень обесценивает нижний.** В Astroneer старым модулям пришлось дать уникальные выходы, чтобы они «не стали лишними». [Game Developer](https://gamedeveloper.com/design/how-system-era-overcame-creative-paralysis-to-fix-i-astroneer-s-i-crafting-system)
3. **Ожидание вместо игры.** Игроки Tarkov жаловались на долгие таймеры, в декабре 2025 крафт ускорили на 25%. [ixbt.games](https://ixbt.games/en/news/2025/12/18/v-escape-from-tarkov-uskorili-kraft-i-progressiiu.html)
4. **Пустая награда наверху.** Игрок прокачал Gun Nut 4 в Fallout 4 и нашёл один новый мод. [Steam](https://steamcommunity.com/app/377160/discussions/0/494632768632347226)
5. **Неясная связь реквизита и уровня.** В Valheim верстак не поднимался, потому что рама стояла «на несколько дюймов» дальше. [Steam](https://steamcommunity.com/app/892970/discussions/0/3046108212598272096)
6. **Ручная мини-игра плохо учит.** PC Gamer про алхимию Kingdom Come 2: игра «очень плохо объясняет». [PC Gamer](https://pcgamer.com/games/rpg/after-75-hours-i-finally-cracked-what-i-was-doing-wrong-in-kingdom-come-deliverance-2s-terribly-explained-alchemy-system)

### Как это ложится на наше видение

- **Профили установки по отсекам (ADR 0050, это решение о том, как ставятся модули корабля в разных местах):** центр — луч и защёлка, порт — тележка и магнит без болтов, фронтир — болты и кран. Градиент верстаков продолжает ту же лестницу, поэтому мир говорит одним языком: чем дальше от центра, тем больше работы руками. Сходится полностью.
- **Принцип Лёши про ежедневную работу (стандартные компоненты ставятся быстро и понятно, как в Star Citizen):** сборка оружия не ежедневная работа, покупное оружие стандартное и готовое, крафт по желанию. Не противоречит. Но отсюда следует, что даже на фронтире установка готового стандартного оружия в корабль остаётся быстрой, а ручная глубина начинается только там, где игрок сам решил собирать своё.
- **База в поясе (бедная, своими руками, как Grim HEX):** фронтирный верстак становится частью её облика: тиски, лампа, самодельные стеллажи. Это то же, что Пояс в The Expanse и подвал Виктора в Cyberpunk.
- **Тактильный верстак ПВ-030 (руки держат, человек собирает):** градиент меняет только то, кто держит и сколько подсказок, поэтому навык игрока переносится между уровнями. Это совпадает с тем, что работает у RimWorld и Space Engineers.

### Моё мнение и риски

- **Плюс:** уровень верстака становится способом рассказать о месте без текста. Игрок видит руки из гнёзд и понимает, что он в центре, видит тиски и лампу и понимает, что он на краю.
- **Риск 1, центр обесценивает фронтир.** Если в центре всё лучше, на фронтир за крафтом никто не полетит. Предложение: фронтир даёт то, чего нет в центре: оружие без регистрации, ремонт чего угодно из местных деталей, работа на заказ для других (см. ниже «Зачем крафтить»).
- **Риск 2, ручной фронтир как рутина.** Ручная работа должна быть глубже, а не длиннее: больше решений, которые что-то меняют (подгонка, допуски, выбор детали), и никаких таймеров ожидания. Урок Tarkov.
- **Риск 3, «зачем тут человек» в центре.** Решено принципом: руки только держат. Добавлю: в центре человек нужен ещё и потому, что подпись мастера и проверка сборки на нём.
- **Риск 4, одинаковость действий.** Вставить, защёлкнуть, подогнать должны работать одинаково на всех уровнях, иначе игрок переучивается при каждом перелёте. Различаются только держание, подсказки и заготовки.
- **Риск 5, обучение.** Учить лучше там, где больше всего помощи, то есть на верстаке с руками и подсказками, а фронтир давать как «то же самое, но сам держишь».
- **Идея на потом:** как в Kingdom Come, сборку, которую игрок уже сделал руками, на центральном верстаке можно повторить по записи. Это снимает рутину повтора, но первый раз всегда руками.

### Уровни (набросок, не просмотрено Лёшей)

| Уровень | Кто держит | Подсказки | Заготовки | Где и как выглядит |
| --- | --- | --- | --- | --- |
| Центр | Умные руки из гнёзд, новая под каждую деталь | Голограммы места и порядка | Из закрытого фабрикатора (идея, ПВ-032) | Чистые станции, как Area18 или Земля в The Expanse |
| Середина | Одна-две руки на рельсе | Простая подсветка | Часть покупная, часть своя | Порты, станции попроще |
| Фронтир | Тиски, зажимы, сам игрок | Нет, только лампа и глаз | Своё, местное, снятое с обломков | Пояс, Grim HEX, своими руками |

Во всех трёх собирает человек.

### Зачем крафтить на каждом уровне

Слова Лёши со звонка \[А 16:33–16:35\]:

- «собирать оружие и собирать модуль ему, собственно, не обязательно ... он может это не делать»
- «оружие, которое можно купить, оно всегда будет либо стандартным ... скрафтить свое оружие будет обязательно интересно»
- «для фронтира крафт будет обязательной частью, то есть люди будут крафтить даже не только для себя, а для других, потому что там рынка нормального не будет ... А в центре надо подумать»
- «плюс это будет еще серый, черный рынок там для пиратов и прочих ... в центральных и в основных системах»

На вопрос, записать ли это как мотивацию уровней, он ответил «Да».

Предложения (не просмотрено Лёшей):

- **Везде крафт по желанию.** Покупное оружие стандартное и рабочее, крафт нужен тем, кто хочет своё.
- **Фронтир: крафт как профессия.** Нормального рынка нет, поэтому мастер собирает и чинит для других. Это работа и заработок, а не только хобби. Здесь живут заказы, обмен деталями и репутация мастера.
- **Центр: своё вместо серийного.** Как гаражный тюнинг: можно купить серийное, но уникальное собирают сами или заказывают у мастера.
- **Центр: серый и чёрный рынок.** В центре оружие зарегистрировано и с серийными номерами. Пиратам нужно чистое, без номеров, и его собирают в подпольных мастерских. Поэтому центральный верстак несёт риск проверки, а подпольный — свой облик: та же техника центра, но спрятанная и собранная кое-как.

## Пункты звонка 15:03–15:07, сведённые с видением, практиками и критикой (просмотрено Лёшей 17 дек, его решения ниже)

Лёша на звонке \[А 16:47\]: «мы же хотели их синтезировать с анализом видения и критикой». Ниже каждый из пяти пунктов, которые я ему перечислил, сведён с видением (градиент автоматизации от центра к фронтиру, руки только держат, человек собирает, зачем крафтить на каждом уровне, профили установки ADR 0050), с практиками из Части 1 и нового поиска и с моей критикой. Пункты 1–5 соответствуют А1, А2+А3, А4, А5, А6 из Части 1.

| № | Пункт | Вердикт |
| --- | --- | --- |
| 1 | Полупульт без пустот по бокам | оставить с изменением: облик зависит от уровня |
| 2 | Стенд готовых моделей и стойка стопкой | оставить с изменением: без «клика-раскладки», варианты лежат физически |
| 3 | Ролей нет, корпус под детали | пересмотреть частично: роль не выбирают, но игра её вычисляет и показывает; класс размера остаётся |
| 4 | Три пути к интересному | оставить, третий путь начинать и с чужой модели |
| 5 | Детали не ложатся друг на друга | оставить как есть |

### Решения Лёши по вердиктам, 17 дек 17:04

Лёша на звонке, голосом (распознавание могло ошибиться): «Первое согласен, второе зависит от автоматизации. Третье, согласен. Четвертое, согласен. Условно. Пятое, давай.» Уточнение по пункту 4 там же: «Не-не, все норм, оставь так же, как бы.»

| № | Пункт | Решение Лёши |
| --- | --- | --- |
| 1 | Полупульт, облик по уровню, одна раскладка зон | принято |
| 2 | Стенд моделей: снять руками и положить в тиски, без клика-раскладки | зависит от уровня автоматизации: следует градиенту от центральных миров к фронтиру, закреплённому в 16:27. В центрах может быть больше автоматики, на фронтире руками. Мой вердикт «без клика-раскладки» верен для фронтира, для центра не обязателен |
| 3 | Роль не выбирают, игра вычисляет её и пишет в паспорт; класс размера и крепления остаётся | принято |
| 4 | Три пути, третий и с нуля, и от чужой модели | принято без условий, как в вердикте: третий путь можно начинать и с нуля, и с чужой модели (уточнил на звонке: «Не-не, все норм, оставь так же») |
| 5 | Детали по ролям без наложения, ряды стойки = роли | принято |

В репозиторий не внесено: по правилу реестра ввода видения нужно согласие Лёши и Миши.

Ниже разбор по пунктам, на котором основаны вердикты.

### 1. Полупульт без пустот

- **Видение.** Пункт сформулирован до решения о градиенте, поэтому он про центр. На фронтире «футуристический полупульт» спорит с бедной базой своими руками (Grim HEX, Пояс в The Expanse). Пустоты по бокам надо убирать везде, а чем их заполнять, зависит от уровня.
- **Практики.** Оружейный стол Southwest Solutions и Treston: бока и задняя стенка заняты хранением, светом и подвесами. Концепт Bryan Koh делит место на зоны ремонта, апгрейда и хранения (А1).
- **Критика.** Чем богаче бока, тем больше они спорят с оружием в кадре. Пункт 5 требует, чтобы всё было видно, поэтому за изделием нужна спокойная тёмная зона, а насыщенность уходит в бока и вниз.
- **Вердикт: оставить с изменением.** Центр: полупульт с гнёздами рук, стенд моделей, панели. Середина: тот же каркас, проще и старше. Фронтир: та же раскладка зон, но собрана из стеллажей, тисков, лампы и сварных полок. Раскладка зон одна на всех уровнях, чтобы руки игрока помнили, где что.

### 2. Стенд готовых моделей и стойка стопкой к игроку

- **Видение.** Лёша против телепорта и левитации (В4), а голограммы у нас только для подсказок (В3). «Клик раскладывает модель на стойку» это телепорт. Голографический чертёж как подсказка сборки сходится.
- **Практики.** В Tarkov сборку сохраняют как пресет: игра докупает недостающие детали и собирает по нему, а при клике на слот показывает только подходящие детали ([гайд по пресетам](https://gamerjournalist.com/build-weapons-using-presets-in-escape-from-tarkov/), [список модов по слотам](https://escapefromtarkov.fandom.com/wiki/Weapon_mods)). В Alyx оружие кладут в люльку руками. ABB YuMi сверяет узел с эталоном (А2). Treston выносит верхние ряды лотков вперёд к рукам (А3).
- **Критика.** Первое: «в порядке установки» (пункт 2) и «по ролям» (пункт 5) спорят. Решение: ряды стойки это роли, а ряды идут в порядке установки, тогда верно и то и другое. Второе: варианты в ячейке голограммами нарушают правило «голограмма только подсказка». Варианты должны лежать физически, 2–3 в ячейке, остальные в выдвижном ящике; голограмма показывает только контур, как вариант сядет на оружие. Третье: если со стенда всё раскладывается в один клик, сборка с нуля теряет смысл.
- **Вердикт: оставить с изменением.** Модель снимают со стенда руками и кладут в тиски. Разбирает в центре рука из гнезда, она держит, а игрок снимает деталь, на фронтире всё руками. Детали уходят на стойку по ролям. Чертёж модели остаётся подсказкой поверх реального оружия. По градиенту: в центре стенд это серийные зарегистрированные модели, на фронтире это стена того, что есть под рукой, с потёртостями.

### 3. Ролей нет, корпус под собранные детали

- **Видение.** Сходится с тем, что крафт ради своего, а не серийного (его слова 16:33–16:35). Но покупное оружие у него «стандартное», а стандарт на рынке продают под понятными названиями. Значит, роли есть хотя бы как язык рынка.
- **Практики.** Mothergunship собирает оружие из соединителей, стволов и насадок, класса нет вообще ([Wikipedia](https://en.wikipedia.org/wiki/Mothergunship)). Тиски Tipton держат любое оружие, не зная его роли (А4). Обратная сторона: Riot про Valorant пишут, что у каждого оружия должен быть «уникальный визуальный маркер, который сразу говорит игроку, что это», начиная с силуэта ([Riot](https://playvalorant.com/en-gb/news/dev/how-the-valorant-arsenal-was-built/)). Примера «корпус формуется вокруг собранной механики» я так и не нашёл ни в играх, ни в жизни.
- **Критика.** Без ролей страдает пеший бой (ПВ-021): противник по силуэту не поймёт, что у тебя в руках. Кобура, место на спине и крепление на корабле требуют класса размера. Корпус после деталей это новое и потому рискованное.
- **Вердикт: пересмотреть частично.** Роль игрок не выбирает, а игра вычисляет её из деталей и пишет в паспорт («короткоствольное, дробовое»). Класс размера и крепления остаётся как физическое ограничение. Корпус делается под детали: в центре его формует закрытая машина (идея ПВ-032), на фронтире его собирают из пластин и рамы. Силуэт обязан читаться, это требование к корпусу.

### 4. Три пути к интересному

- **Видение.** Сходится с тем, что крафт по желанию, и с градиентом: первый путь одинаков везде, второй в центре идёт по голочертежу с руками, на фронтире по образцу на глаз.
- **Практики.** Alyx начинает с оружия в руках, Gunsmith Simulator с заказа на готовое, HoloLens Guides у Toyota проигрывают сборку по шагам и сокращают обучение на 20–50%, пресеты Tarkov дают собрать по чужой сборке (А5).
- **Критика.** Пустой стол на третьем пути пугает. Мостик между вторым и третьим путём это «взять любую модель и менять».
- **Вердикт: оставить**, добавив, что третий путь можно начинать и с чужой модели, а не только с пустого стола.

### 5. Детали не ложатся друг на друга

- **Видение.** Сходится со всем, это основа тактильности.
- **Практики.** У Real Avid подписанное гнездо под каждую деталь, у TFB магнитные лотки, у матрицы штифтов правило зазора между зонами деталей (А6). У нас уже есть правило зазора при разносе (DECISIONS 42).
- **Критика.** Спорил только с порядком установки, это снято в пункте 2. «Логично друг на друга» стоит определить строго: только то, что физически крепится одно на другое.
- **Вердикт: оставить как есть.**

## Источники

Все ссылки стоят у референсов выше. Полные заметки по 33 кандидатам (адреса картинок, размеры, что брать) лежат в cascade/practices/refs-030/a\_notes.md и b\_notes.md.
