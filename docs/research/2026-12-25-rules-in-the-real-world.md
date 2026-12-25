# ПВ-076. Rules where complex things are built, and where rules did harm (Правила там, где строят сложное, и где они навредили)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-076 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the list of rules changes, not later than 2027-03-25 |
| Kept by | the audit of the schemes (branch `claude/2026-12-25-schemes-audit`) |
| Domain | process (процесс) |
| Also | look (облик), vision (видение) |
| Links | [the critique of the eleven rules](../design/schemes-audit/rules-critique.md) (this review is one of its four materials); [ПВ-072](2026-12-25-checking-plans.md) and [ПВ-073](2026-12-25-joints-and-nodes.md) (not repeated here) |

---

Пометки: ✔ страница открыта и слова на ней есть; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше
мнение. Цитаты сверены программой со скачанными текстами: 59 из 59 нашлись.

**Зачем этот обзор.** Лёша, 25 декабря, об одиннадцати правилах для схем: «Пусть она проведет комплексный анализ правил
документации в реальном мире и в sci-fi, связанные игровые и примеры в искусстве, и сделает критический аудит».

## Вопрос

Как в настоящем мире из цели выходит правило, а из правила лист? Какие правила дали прекрасное место, а какие сделали его мёртвым?
Что это говорит за и против наших одиннадцати?

## Вывод в одну строку

Для правил города и станции берём мало жёстких правил, красоту отдельной строкой и деление «опасное разводим, людей сводим», а не
порядок ради порядка, чтобы место было живым и с высоты глаз, ценой того, что часть правил нельзя проверить числом **[вывод]**.

## Сводка

1. **Чужие пути насквозь это и есть жизнь улицы.** Так, каждый по своим наблюдениям, пишут Хиллиер, Александер, Джекобс и Уайт. Наше
   «сквозь чужое только если не обойти» верно для труб и вредно для людей.
2. **Но мешать всё со всем тоже нельзя.** Сам Александер: «в мусорном баке наложений полно». Его ответ: две отдельные сети, которые
   часто встречаются, и место встречи делают главным.
3. **Верхних правил держат немного:** девять или десять в трёх больших сводах. Чисел в них почти нет, числа живут ниже.
4. **Беда начинается, когда пример принимают за закон.** Так было с пособием в Гренфелле и с нормами стоянок.
5. **Красоту пишут отдельной строкой.** Витрувий, британское руководство, метро Лондона: на каждой станции хотя бы одна вещь, которая
   радует и удивляет.
6. **Лучшие города дали немного жёстких правил и свобода внутри.** Амстердам держал ширину и глубину участка, фасады вышли разные.
   Нью-Йорк держал свет на улице, силуэт вышел сам.
7. **Прекрасно сверху не значит хорошо пешком.** Ян Гейл о Бразилиа: с самолёта чудо, на ногах беда. Мы тоже рисуем сверху.
8. **Схеме верят больше, чем ногам.** Длина линии на схеме метро влияет на выбор пути вдвое сильнее настоящего времени.

## Разборы

### 1. Лестница документов

- **1. Пять ступеней северных стран.** Комитет строительных ведомств Дании, Исландии, Норвегии, Финляндии и Швеции (НКБ, 1976–1978)
  разделил нормы так: цель, требование к работе здания, проверяемое требование, способ проверки, примеры решений. Чем выше, тем
  меньше чисел. Пересказ Б. Мичема, 2021; он же пишет, что так устроены нормы большинства стран.
  [Performance-Based Codes](https://www.iccsafe.org/wp-content/uploads/PBC-Concepts-and-Trends-15-Oct-2021.pdf) ✔ «Level 5: Examples of Acceptable Solutions – supplements to the regulations with examples of solutions deemed to satisfy the requirements.»
- **2. Атомная безопасность: одна цель, десять принципов.** МАГАТЭ, 2006. Три прежних свода слили в один, а всё, что оказалось
  требованием, а не принципом, убрали на ступень ниже.
  [Fundamental Safety Principles, SF-1](https://www-pub.iaea.org/MTCD/publications/PDF/Pub1273_web.pdf) ✔ «Some of the earlier safety principles that were found to be more appropriately expressed as requirements have been established as such in Safety Requirements publications.»
- **3. NASA: правило говорит, что нужно, а не как сделать.** Справочник по системной инженерии, 2016. У каждого требования есть
  «родитель» выше и записанная причина. Лишние отсеивают одним вопросом.
  [NASA Systems Engineering Handbook](https://www.nasa.gov/sites/default/files/atoms/files/nasa_systems_engineering_handbook_0.pdf) ✔ «What is the worst that could happen if the requirement was not included?»
- **4. После Piper Alpha: цели и предписания вместе.** Британия ушла от одних предписаний к «докажи, что безопасно». Но лорд Каллен
  прямо сказал, что нужны оба вида. Пересказ П. Уилкинсона, который строил морской надзор Австралии; одни предписания, пишет он, не
  поспевали бы за техникой. [Wilkinson, Review of Leveson Paper](https://www.csb.gov/assets/1/7/Wilkinson_Review_of_Leveson_Paper.pdf) ✔ «Rulemaking could never have kept up with the significant changes in technology and would have stifled innovation including safety innovation.»
- **5. Гренфелл: пример приняли за закон.** Официальное расследование пожара, том 1, 2024. Закон требовал цели (стена не должна
  разносить огонь), пособие давало класс материала. Отрасль смотрела в пособие.
  [Grenfell Tower Inquiry, Phase 2, Volume 1](https://assets.publishing.service.gov.uk/media/66d817aa701781e1b341dbd3/CCS0923434692-004_GTI_Phase_2_Volume_1_BOOKMARKED.pdf) ✔ «the propensity of many in the industry to treat the guidance as definitive»
- **6. Одних целей тоже мало: расплывчатое правило даёт серость.** Уильям Уайт, 1980, о площадях Нью-Йорка. Город давал застройщику
  лишние этажи за площадь, но не сказал, какой она должна быть. Когда записали число (фут скамьи на 30 квадратных футов), дело
  пошло. Но, добавляет он, важна не точность числа, а то, что о сидящем подумали.
  [The Social Life of Small Urban Spaces](https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf) ✔ «Lack of guidelines does not give builders and architects more freedom. It reinforces convention.» ✔ «The exact ratio is not as important, however, as the necessity of considering the matter.»

### 2. Правила, проверенные временем

- **7. Витрувий: три, и красота отдельно.** I век до н. э., перевод М. Моргана, 1914. Прочность, удобство, красота. У красоты своё
  условие (соразмерность), она не выводится из первых двух.
  [Ten Books on Architecture, книга I, глава III](https://www.gutenberg.org/files/20239/20239.txt) ✔ «beauty, when the appearance of the work is pleasing and in good taste, and when its members are in due proportion according to correct principles of symmetry»
- **8. «A Pattern Language» Александера: 253 паттерна, и все догадки.** 1977. Запись одна: в чей круг входит, беда одной фразой,
  «поэтому» и решение, разбор, что идёт следом (это видно на странице паттерна 52, факт 15). Звёздочками отмечено, насколько авторы
  уверены. [A Pattern Language, цитата со с. xv](https://en.wikipedia.org/wiki/A_Pattern_Language) ✔ «the asterisks represent our degree of faith in these hypotheses»
- **9. Он же через двадцать лет: набора правил не хватило.** Речь Александера, 1996. По его правилам строили, отдельные места стали
  лучше, а целое живым не стало.
  [The Origins of Pattern Theory](https://www.patternlanguage.com/archive/ieee.html) ✔ «the buildings generated were okay, but not profound» ✔ «whatever was going wrong wasn't going to be corrected by writing a few more patterns or making the patterns a little bit better»
- **10. Кевин Линч: пять частей, из которых человек складывает город в голове.** 1960: пути, границы, районы, узлы, ориентиры. Это про
  то, как не потеряться, и про удовольствие. Полная ясность, по Линчу, тоже плоха.
  [The Image of the City](https://cus.ubt-uni.net/wp-content/uploads/2024/11/Kevin-Lynch-The-Image-of-the-City.pdf) ✔ «can conveniently be classified into five types of elements: paths, edges, districts, nodes, and landmarks» ✔ «the obvious image is soon boring»
- **11. Джейн Джекобс: четыре условия живой улицы.** 1961: у района больше одного главного дела, короткие кварталы, старые дома рядом с
  новыми, плотность людей. Нужны все четыре. Слова книги по конспекту лекций Сеульского университета.
  [Conditions for City Diversity](https://web.archive.org/web/2020/https://ocw.snu.ac.kr/sites/default/files/NOTE/10908.pdf) ✔ «must serve more than one primary function; preferably more than two»
- **12. Британское руководство: десять свойств хорошего места.** National Design Guide, правительство, 2019, изд. 2021: контекст, облик,
  застройка, движение, природа, общие места, занятия, дома, ресурсы, срок жизни. Над ними три старых слова.
  [National Design Guide](https://www.gov.uk/government/publications/national-design-guide/national-design-guide-accessible-version) ✔ «The long-standing, fundamental principles for good design are that it is: fit for purpose; durable; and brings delight»
- **13. Метро Лондона: девять правил, пятое называется «радость и удивление».** TfL и Studio Egret West, 2015. Сперва безопасность и
  порядок, но красота обязательна для каждой станции.
  [Station Design Idiom](https://content.tfl.gov.uk/station-design-idiom-2.pdf) ✔ «Every Underground station should include at least one moment of delight and surprise, to improve customers' journeys and the working environment for staff.»

### 3. Критика: деление потоков и «одна причина»

- **14. «Город не дерево».** Александер, 1965. В дереве каждая часть принадлежит только одному целому, в живом городе сразу нескольким.
  Его пример: светофор у аптеки. Пока ждёшь, читаешь заголовки в газетной стойке, иногда покупаешь. Никто этого не назначал.
  Такси, пишет он, живёт только потому, что люди и машины не разведены. Он же предупреждает о другом крае.
  [A City is Not a Tree](https://www.patternlanguage.com/archive/cityisnotatree.html) ✔ «the urban taxi can function only because pedestrians and vehicles are not strictly separated» ✔ «overlap alone does not give structure. It can also give chaos. A garbage can is full of overlap.»
- **15. Две сети, которые часто встречаются.** «A Pattern Language», паттерн 52, 1977. Разводить людей и машины надо ради детей и
  стариков, но полное разделение убивает улицу; пример новый город Камберноулд. Решение: пешие пути поперёк дорог, место встречи
  делают заметным. В пользу разделения: по [обзору Камберноулда](https://swov.nl/en/publicatie/cumbernauld-revisited) аварий там меньше,
  чем в среднем по стране ○.
  [Network of Paths and Cars](https://patterns-dev.github.io/patterns/clean2/apl52/apl52.htm) ✔ «the two are separate, but meet frequently, with the points where they meet recognized as focal points»
- **16. Проход насквозь кормит город.** Билл Хиллиер, 1996. В каждой поездке есть начало, конец и то, мимо чего прошёл. Третье и даёт
  лавки, встречи, безопасность. Закрытые районы, куда ходят только по делу, это отнимают.
  [Space is the Machine](https://discovery.ucl.ac.uk/id/eprint/3881/1/SITM.pdf) ✔ «Most movement is through movement, that is, the by-product of how the grid offers routes from everywhere to everywhere else.» ✔ «Enclaves are, almost by definition, destinations which are not available for natural movement.»
- **17. Люди останавливаются поговорить посреди потока.** Уайт, 1980, съёмка улиц Нью-Йорка. Ждали, что отойдут в сторону; не отошли.
  На ступенях, где идут густо, сидят охотнее всего.
  [The Social Life of Small Urban Spaces](https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf) ✔ «People didn't move out of the main pedestrian flow. They stayed in it» ✔ «Circulation and sitting, in sum, are not antithetical but complementary.»
- **18. Бразилиа: порядок вышел, город нет.** Джеймс Скотт, «Seeing Like a State», 1998. Работу, жильё и торговлю развели, пробок не
  стало, и вместе с ними пропали перекрёстки с жизнью. Строителям места в плане не дали, и к 1980 году 75 % жителей жили в
  непредусмотренных посёлках ([рецензия Reason](https://reason.com/1999/05/01/in-a-states-eye/)).
  [Seeing Like a State, глава 4](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) ✔ «The plan did eliminate traffic jams; it also eliminated the welcome and familiar pedestrian jams» ✔ «The formal scheme was parasitic on informal processes that, alone, it could not create or maintain.»
- **19. Почему делят: так легче думать, а не жить.** Скотт там же, 1998. Это честная защита правила: одна цель позволяет сравнить два
  плана. И цена: остальные цели выпали из счёта.
  [Seeing Like a State, глава 4](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) ✔ «It is far easier to plan an urban zone if it has just one purpose.» ✔ «the clarity is achieved by bracketing the many other purposes that we may want roads to serve»
- **20. Джекобс: сначала смотри, как люди ходят сейчас.** «Downtown is for People», 1958. Против островов «центр культуры тут, управа
  там»; живая улица держится на двух сменах людей, дневной и вечерней.
  [Fortune](https://fortune.com/article/downtown-is-for-people-fortune-classic-1958) ✔ «There is no logic that can be superimposed on the city; people make it, and it is to them, not buildings, that we must fit our plans.»
- **21. Ян Гейл: хорошо с самолёта, плохо пешком.** Слова из фильма «Urbanized», 2011, о Бразилиа. Мнение архитектора.
  [Clearleft, отрывок](https://clearleft.com/thinking/brasilia-an-excerpt-from-urbanized) ✔ «It looks fantastic from the airplane. But if you are down at eye level, on your feet and going from one place to another, Brasília is a disaster.»
- **22. Узел без светофора.** Ханс Мондерман, площадь Laweiplein, Драхтен. Светофоры, знаки и велодорожки убрали, вышло кольцо посреди площади, решают сами люди. Аварий
  стало с восьми в год до одной при росте машин на 30 % (диплом М. Косма, Гронинген). Журнал Works That Work
  [пишет скромнее](https://worksthatwork.com/1/shared-space): вдвое меньше. Спор остался: в английском Эшфорде пешеходы такую площадь
  обходят. [Shared space, диплом](https://frw.studenttheses.ub.rug.nl/1623/1/Maria_Kosma_master_thesis.pdf) ✔ «has reduced from an average of eight per year to one per year» ✔ «pedestrians avoid crossing freely the square and feel that they have less priority over vehicles»
- **23. Нормы стоянок: точное число из ничего.** Дональд Шуп, 1999 и 2020. Число мест требуют для всего, до кладбищ домашних животных,
  а берут его у соседнего города. Для закусочных связь с площадью почти нулевая (R² 0,038), а норма стоит с двумя знаками после
  запятой ([статья 1999](https://escholarship.org/content/qt0cz3g7wt/qt0cz3g7wt.pdf)).
  [The Pseudoscience of Parking Requirements](https://www.fairfaxcounty.gov/planningcommission/sites/planningcommission/files/Assets/Documents/PDF/Tysons/The%20Pseudoscience%20of%20Parking%20Requirements%20Article.pdf) ✔ «I have never met a city planner who could explain why any parking requirement should not be higher or lower.»
- **24. Площади «по правилу» пусты.** Джеролд Кейден, 2001. Из 503 общих мест, построенных в Нью-Йорке ради лишних этажей, 41 % людям
  ни к чему. [Harvard Gazette](https://news.harvard.edu/gazette/story/2001/02/defender-of-the-clean-well-lighted-place) ✔ «41 percent of New York's privately owned public spaces serve no public purpose»
- **25. Всё рядом с работой, и всё хозяйское: Пуллман.** Ричард Эли, 1885, о городке вагонного завода под Чикаго. Жильё, лавки, театр,
  библиотека, чисто и красиво. Дом никто домом не считал: «мы это зовём походом».
  [Pullman: A Social Study](https://web.viu.ca/davies/H321GildedAge/Pullman.SocialStudy.htm) ✔ «Nobody regards Pullman as a real home» ✔ «benevolent, well wishing feudalism, which desires the happiness of the people, but in such way as shall please the authorities»
- **26. Запас тоже может навредить.** Скотт Саган, Стэнфорд, 2004: лишняя охрана на атомных объектах способна добавить беды. Общая
  ошибка на всех и «другой присмотрит» названы в выдержке статьи ○.
  [The Problem of Redundancy Problem](https://cisac.fsi.stanford.edu/node/23790) ✔ «efforts to improve nuclear security can inadvertently backfire, increasing the risks they are designed to reduce»
- **27. Нормы обслуживания и одинаковые дворы.** РБК, 2021, разбор норм. Советская система расчёта пережила страну, и любой проект
  скатывается к одному виду. Мнение авторов колонки.
  [РБК Недвижимость](https://realty.rbc.ru/news/6087db539a7947e8f4d362bd) ✔ «различные нормативы всегда напоминают, что в итоге у них должен получиться советский микрорайон»
- **28. Вентури: против гармонии как цели.** Роберт Вентури и Дениз Скотт Браун. Мнение архитекторов: живое сложно и противоречиво.
  [NYU, 100 лучших работ](https://journalism.nyu.edu/publishing/archives/portfolio/books/book133.html) ✔ «We were calling for an architecture that promotes richness and ambiguity over unity and clarity, contradiction and redundancy over harmony and simplicity.»

### 4. Запас, рост, следы времени

- **29. Слои с разным сроком.** Стюарт Бранд, «How Buildings Learn», 1994: место, скелет, кожа, сети, перегородки, вещи. Быстрое не
  должно быть вмуровано в медленное. По конспекту Ф. Гайфорда со страницами книги.
  [Конспект](https://gyford.com/phil/writing/2004/10/24/how-buildings-le) ✔ «All buildings are predictions. All predictions are wrong.» ✔ «An adaptive building must allow slippage between each layer, or the slow layers block flow of quick, and quick layers tear up the slow.»
- **30. Временный сарай, где изобрели больше всего.** Корпус 20 в MIT, 1943, снесён в конце 1990-х. Построен под радары, потом ничей: пробивай стену,
  занимай комнату. Слова профессора Дж. Гуттага.
  [Technology Review, 2004](https://www.technologyreview.com/2004/05/01/101675/statas-symbols/) ✔ «Everyone knew it was going to come down, so you could do anything you wanted to it.»
- **31. Не угадывать, а оставить место.** Джон Хабракен, 1961, открытое строительство: город, несущий корпус и начинка, у каждой ступени
  свой хозяин. Пересказ И. Куперуса, цитата с опиской источника.
  [Open Building, сборник CIB](https://www.irbnet.de/daten/iconda/CIB11975.pdf) ✔ «We should not to forecast what will happen, but try to make provisions for the unforeseen» ✔ «Buildings can be altered or replaced, while the town fabric remains the same.»
- **32. Накагин: рост нарисовали, а стык не договорили.** Кисё Курокава, 1972, снесён в 2022. Капсулы должны были меняться раз в 20–25
  лет, [не сменили ни одной](https://scmp.com/week-asia/health-environment/article/3136160/japan-calls-time-nakagin-capsule-tower-once-futuristic). Чтобы снять одну, надо снять все над ней и получить согласие всех хозяев.
  [ABC News](https://inkl.com/news/nakagin-capsule-tower-was-the-beginning-of-tokyo-s-dream-to-become-a-lego-city-but-decades-later-it-s-slowly-being-demolished) ✔ «This meant all owners had to agree when capsules should be removed and replaced, a requirement that ultimately proved insurmountable.»
- **33. Эйфелева башня: сначала «бесполезная», потом нужная.** Разрешение на 20 лет, работу (радио, опыты) ей нашли уже после. Но и форму
  Эйфель вёл от ветра и верил, что она будет красива именно поэтому. Его ответ в газете Le Temps, 1887.
  [Письма 1887 года](https://ecampusontario.pressbooks.pub/app/uploads/sites/713/2020/02/Lettres.pdf) ✔ «Est-ce que les véritables conditions de la force ne sont pas toujours conformes aux conditions secrètes de l'harmonie ?» [History.com](https://www.history.com/articles/eiffel-tower-survival) ✔ «its creator only received a 20-year land-use permit for it»

### 5. Когда правила дали красоту, а когда красота шла первой

- **34. Нью-Йорк, 1916: силуэт из права на свет.** Закон требовал отступать назад с высотой, чтобы на улице был день. Ступенчатые башни
  вышли из закона, жадности до площади и окна не дальше 28 футов от стола.
  [The Skyscraper Museum](https://skyscraper.org/skyline/impact-of-1916-zoning/) ✔ «Because developers sought to exploit every square foot of rentable space allowed, this template for the maximum mass or "envelope" a building could fill determined the characteristic stepped-pyramid shape of the city's skyscrapers.»
- **35. Осман: балкон только ради красоты.** Париж, 1850–60-е. Высота по ширине улицы, балкон на втором этаже для богатых. На пятом
  повторили без всякой нужды. Популярное издание, не текст указа.
  [Paris ZigZag](https://www.pariszigzag.fr/insolite/histoire-insolite-paris/immeubles-haussmanniens-paris/) ✔ «Tout simplement pour une raison esthétique afin d'équilibrer la façade !»
- **36. Амстердам: жёсткая сетка, свободное лицо.** XVII век. Городские уставы держали ширину (30 футов на Херенграхт), глубину дома и
  пустой сад за ним. Купец жил, торговал и хранил товар в одном доме. Фасады все разные.
  [UNESCO, атлас](https://whc.unesco.org/en/urban-heritage-atlas/amsterdam/) ✔ «The width and depth of plots were regulated by municipal ordinances known as keuren» ✔ «characterised by a high degree of architectural diversity rather than a single, uniform typology»
- **37. Токио: запрещают вред, а не смешение.** Джо Макрейнольдс, 2022. Двенадцать ступеней «сколько можно мешать соседу», всё, что
  тише, разрешено. В жилом доме внизу может быть бар или мастерская. Нечёткость правил заставляет соседей договариваться. Цена
  честно названа: меньше парков и хуже готовность к бедствиям.
  [Understanding Tokyo's Land Use](https://www.mercatus.org/media/161176/download?attachment) ✔ «a degree of legal ambiguity is present, which drives neighbors to negotiate a mutually tolerable consensus»
- **38. Сидней: рисунок раньше расчёта.** Йорн Утзон, конкурс 1957 года. Судьи выбрали образ, который не стоял. Крышу искали годы,
  фундамент строили раньше, чем знали форму верха. Спас простой закон: все паруса вырезаны из одного шара.
  [The Institution of Structural Engineers](https://www.istructe.org/resources/case-study/sydney-opera-house-50-years-on/) ✔ «won the design competition with a design that looked good but didn't stand up» [Sydney Opera House](https://www.sydneyoperahouse.com/our-story/the-spherical-solution) ✔ «The lack of a defining geometry would make it impossible for the builders to reuse formwork»

### 6. Правила рисования

- **39. Схема Гарри Бека: неверна и понятна.** Эдвард Тафти, 2002. Бек отдал расстояния и стороны света ради порядка линий. Тафти
  называет цену вслух и предупреждает: копии в других городах не удались, схема годна под свои данные. О каше на листе он говорит, что
  виновата не сложность, а рисунок ([пересказ лекции, 2008](https://zsr.wfu.edu/inside/2008/tufte-on-analytical-design/)). Париж
  схему Бека отверг: слишком далеко от знакомого города (выдержка из статьи там же, в отзывах).
  [edwardtufte.com](https://www.edwardtufte.com/?p=528) ✔ «although geographically inaccurate, provides a coherent overview of a complex system» ✔ «The map makes 3 significant design compromises: substantial geographic distortion, a complex color code for identification, and, in small sizes, it is difficult to read.»
- **40. Схеме верят больше, чем ногам.** Чжань Го, Нью-Йоркский университет, 2010. Длина линии на схеме метро Лондона влияет на выбор
  пути вдвое сильнее настоящего времени, даже у тех, кто ездит каждый день. Исказил схему, исказил поведение.
  [Mind the Map](https://wagner.nyu.edu/files/faculty/publications/Mind_the_Map_Guo_Zhan_2010.pdf) ✔ «the tube map was about two times more influential than the actual travel time on a passenger's path choice»

## За и против одиннадцати правил

Номера в скобках это факты выше.

| Правило | Пример за | Пример против | Ссылки |
| --- | --- | --- | --- |
| 1. Сначала работа, потом форма | Джекобс: сперва смотри, что люди делают (20). Нью-Йорк: форма вышла из света, денег и окна (34) | Корпус 20: лучшее место для работы вышло ничьим и без задания (30). «Все предсказания неверны» (29). Сидней: сперва образ (38). Эйфель: работу нашли потом (33) | [Fortune](https://fortune.com/article/downtown-is-for-people-fortune-classic-1958), [Tech Review](https://www.technologyreview.com/2004/05/01/101675/statas-symbols/), [Гайфорд](https://gyford.com/phil/writing/2004/10/24/how-buildings-le) |
| 2. Всё откуда-то берётся и куда-то уходит | Бразилиа: забыли, где жить строителям, и вырос второй город (18) | Счёт видит только поток с целью. Прогулка, болтовня, взгляд в окно в него не входят, а город держится и на них (18, 19) | [Скотт](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) |
| 3. Где работает, там и живёт смену | Амстердам: дом, контора и склад под одной крышей (36). Токио: мастерская внизу жилого дома (37) | Пуллман: всё рядом и всё от хозяина, «это не дом» (25). Александер: в большом городе почти никто не работает у дома, замкнутая община выдумана (14) | [Эли](https://web.viu.ca/davies/H321GildedAge/Pullman.SocialStudy.htm), [UNESCO](https://whc.unesco.org/en/urban-heritage-atlas/amsterdam/) |
| 4. Одна поломка не останавливает | См. ПВ-071, здесь не повторяем | Саган: запасные способны добавить риска (26). Накагин: запас на рост был, а снять деталь нельзя (32) | [Саган](https://cisac.fsi.stanford.edu/node/23790), [ABC](https://inkl.com/news/nakagin-capsule-tower-was-the-beginning-of-tokyo-s-dream-to-become-a-lego-city-but-decades-later-it-s-slowly-being-demolished) |
| 5. Сначала право на место, потом движение | Уайт: люди сидят там, где есть на чём; число скамей в законе помогло (6) | Он же: разговор стоит посреди потока, а не в отведённом месте; сидеть и идти помогают друг другу (17) | [Уайт](https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf) |
| 6. Стык это договор двух сторон | Накагин погиб на недоговорённом стыке (32). Хабракен: у ступеней город, корпус, начинка свои хозяева, и верхняя даёт место нижней (31) | Газетная стойка у светофора: лучший стык никто не подписывал (14). Токио: нечёткость заставила соседей говорить (37) | [ABC](https://inkl.com/news/nakagin-capsule-tower-was-the-beginning-of-tokyo-s-dream-to-become-a-lego-city-but-decades-later-it-s-slowly-being-demolished), [Александер](https://www.patternlanguage.com/archive/cityisnotatree.html), [Токио](https://www.mercatus.org/media/161176/download?attachment) |
| 7. У пути есть причина; сквозь чужой район только если не обойти | Скотт: с одной целью план можно сравнить и посчитать (19) | **Самый сильный спор.** Хиллиер: проход насквозь и есть жизнь, закрытый район её лишён (16). Бразилиа (18). Джекобс против островов (20) | [Хиллиер](https://discovery.ucl.ac.uk/id/eprint/3881/1/SITM.pdf), [Скотт](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) |
| 8. Скрещиваться только в узле с устройством | Паттерн 52: сети разделены, а место встречи главное; в разделённом Камберноулде аварий меньше (15). Для поездов и труб см. ПВ-073 | Такси живёт встречей где угодно (14). Драхтен: светофор убрали, аварий меньше (22). Но в Эшфорде пешеходы боятся (22) | [Паттерн 52](https://patterns-dev.github.io/patterns/clean2/apl52/apl52.htm), [Косма](https://frw.studenttheses.ub.rug.nl/1623/1/Maria_Kosma_master_thesis.pdf) |
| 9. У работы есть место для тела и своя минута | Метро Лондона: удобство работников наравне с пассажирами, правило 4 (13) | Скотт: ни один завод по Тейлору не живёт без выдумки опытных рабочих вне расписания (18) | [Идиома](https://content.tfl.gov.uk/station-design-idiom-2.pdf), [Скотт, заключение](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) |
| 10. Мир слышит игрока, в узле работа руками | Джекобс: город сделан всеми, потому в нём есть всё для каждого (20). Корпус 20: можно пробить стену (30) | Прямого спора не нашёл. Рядом: Уайт пишет, что людей больше всего тянет к другим людям, а не к делу (17) | [Fortune](https://fortune.com/article/downtown-is-for-people-fortune-classic-1958), [Уайт](https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf) |
| 11. Проверка честная: порог до счёта, догадка названа | Александер ставил звёздочки веры каждому правилу (8). Стоянки: догадка без пометки стала законом (23) | Порог, назначенный заранее, может быть точным и пустым (23). Прошёл проверку и опасен: Гренфелл (5). Уайт: важно не число, а что о деле подумали (6) | [Шуп](https://escholarship.org/content/qt0cz3g7wt/qt0cz3g7wt.pdf), [Гренфелл](https://assets.publishing.service.gov.uk/media/66d817aa701781e1b341dbd3/CCS0923434692-004_GTI_Phase_2_Volume_1_BOOKMARKED.pdf) |
| Над всеми: к красоте через гармонию, её дают экономика и физика | Эйфель: сила и гармония подчинены одному закону (33). Силуэт Нью-Йорка (34) | Бразилиа была стройной и осталась неживой (18). Балкон Османа (35). Вентури против гармонии (28). Красота у Витрувия, в руководстве и в метро записана отдельно (7, 12, 13) | [Эйфель](https://ecampusontario.pressbooks.pub/app/uploads/sites/713/2020/02/Lettres.pdf), [NYU](https://journalism.nyu.edu/publishing/archives/portfolio/books/book133.html), [Витрувий](https://www.gutenberg.org/files/20239/20239.txt) |

## Чего правилам не хватает

Всё в этом разделе **[вывод]** из фактов в скобках.

1. **Наложения.** Нет вопроса «какие два дела встретились здесь без приказа?». Без него правила 7 и 8 ведут к дереву (14, 16, 18). Можно
   сказать мягче: опасное, тяжёлое и грязное разводим, людей сводим; пути людей пускаем сквозь район нарочно.
2. **Красоты отдельной строкой.** У других она стоит рядом с пользой. Самая простая форма у метро Лондона: в каждом месте хотя бы одна
   вещь, которая радует и удивляет (7, 12, 13).
3. **Как не потеряться.** Пути, границы, районы, узлы, ориентиры (10). Ни одно из одиннадцати правил не спрашивает, что человек увидит и
   запомнит.
4. **Взгляда с высоты глаз.** Схема сверху обманывает и автора, и того, кто принимает (21, 40). Рядом со схемой нужен вид из пяти мест.
5. **Ничьего места.** Дешёвого, некрасивого, без назначения, где можно пробить стену (30, 37).
6. **Времени.** Что меняется за год, за двадцать лет, никогда; что стоит от прежних хозяев; куда расти (11, 29, 31, 32).
7. **Разных часов.** Улица жива, когда на ней две смены разных людей, а не одна (11, 20).
8. **Малого числа жёстких правил и свободы внутри.** Сказать, что держим намертво (сетка, глубина, свет), а что отдаём каждому дому
   (34, 36, 37).
9. **Ступени у каждого правила.** Где цель, где проверка, где только пример. Число на своей ступени, причина рядом, и вопрос NASA «что
   худшего случится, если его убрать?» (1, 3, 5).
10. **Права схемы искажать, но вслух.** Список того, в чём лист врёт ради ясности (39, 40).

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **Опасное, тяжёлое и грязное разводим, людей сводим** | схема безопасна, а улица живая | Хиллиер, Александер, паттерн 52 | правило о потоках | предложено |
| **Одна вещь, которая радует, в каждом месте** | красота не остаётся на потом | метро Лондона, правило 5 | правило «место узнают» | предложено |
| **Не больше десяти правил, числа ступенью ниже** | правило помнят, а число можно менять | МАГАТЭ, НКБ | устройство мерки | предложено |
| **У каждого числа пометка:** цель, проверка или пример | пример не станет законом | Гренфелл, Шуп | стандарты | предложено |
| **Рядом со схемой вид с высоты глаз** | сверху обманываемся и мы, и зритель | Гейл, Го | порядок работы | предложено |
| **Лист говорит, в чём он искажает** | искажение меняет решения | Тафти, Го | порядок работы | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Полную отмену разделения | поезд и топливо не такси; у Драхтена успех не объяснить одной отменой светофоров **[вывод]** | Мондерман |
| Большую книгу паттернов | сам автор признал, что 253 правил не хватило | Александер, 1996 |
| Гармонию как единственную дорогу к красоте | Бразилиа стройная и неживая | Скотт, Гейл |

## Идеи для видения

- Корпус 20 в космосе: ничей старый отсек, где можно пробить стену **[вывод]**.
- Схема станции на стене может врать ради ясности, и опытный житель это знает **[вывод]**.

## Открытые вопросы

- [ ] Сколько общего места людям хватает в городе с тесным воздухом: земные улицы этого не говорят.

**Чего не нашли**

- Правила о том, **сколько** верхних правил держать. Числа (3, 4, 5, 9, 10, 10, 253) это подсчёт по самим сводам, довода «почему
  десять» никто не даёт.
- Полного текста книг «A Pattern Language», «Death and Life», «How Buildings Learn», «Supports» на законной открытой странице. Поэтому
  цитаты из них взяты из чужих страниц и конспектов, это отмечено.
- Слов Тафти из книги «Envisioning Information»: скан есть, но текста в нём нет, взят пересказ лекции.
- Текста указа 1859 года в Париже и статьи Дэвида Джордана: страница не открылась. По выдержке поиска он пишет, что нормы были точны, но
  не душили ○.
- Источника со словом «checkbox architecture» как термином. Есть только спор архитекторов «не раздавлено ли творчество списками
  соответствия» ([ArchitectureAU](https://architectureau.com/articles/daniel-burnett-on-architectural-excellence-in-an-age-of-compliance/)),
  это вопрос редакции, не доказательство.
- Измерения, что место, где потоки развели, стало хуже именно из-за этого. Есть наблюдения и мнения. О надземных ходах лондонского Сити
  нашли только рассказы блогеров, статью Майкла Хебберта не открыли.
- **Источники спорят** о Драхтене: восемь аварий в год до и одна после, или вдвое меньше. Площадь заодно перестроили в кольцо, поэтому
  одной отменой светофоров успех не объяснить **[вывод]**.
- **Источники спорят** о Накагине: одни пишут, что капсулу можно было снять отдельно, ABC, что только со всеми верхними. Называют и
  цену, и асбест.
- Спора с правилом 10 («мир слышит игрока») в этих источниках нет. Это не значит, что его нет вообще.
- Критики Бразилиа с другой стороны (что жители её любят) в открытом виде не достали: страница Architizer закрыта.

## Источники

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Performance-Based Codes: History, Concepts & Trends | Б. Мичем для ICC | 2021 | да | [PDF](https://www.iccsafe.org/wp-content/uploads/PBC-Concepts-and-Trends-15-Oct-2021.pdf) |
| Structure for Building Regulations, доклад 34 | НКБ | 1978 | частично, скан плохой | [PDF](https://www.iccsafe.org/wp-content/uploads/NKB_Structure_for_Building_Regulations_November_1978.pdf) |
| Fundamental Safety Principles, SF-1 | МАГАТЭ | 2006 | частично | [PDF](https://www-pub.iaea.org/MTCD/publications/PDF/Pub1273_web.pdf) |
| Systems Engineering Handbook | NASA | 2016 | раздел 4.2, приложение C | [PDF](https://www.nasa.gov/sites/default/files/atoms/files/nasa_systems_engineering_handbook_0.pdf) |
| Review of Leveson Paper | П. Уилкинсон, на сайте CSB | без даты | частично | [PDF](https://www.csb.gov/assets/1/7/Wilkinson_Review_of_Leveson_Paper.pdf) |
| Grenfell Tower Inquiry, Phase 2, Volume 1 | Расследование, Великобритания | 2024 | выборочно | [PDF](https://assets.publishing.service.gov.uk/media/66d817aa701781e1b341dbd3/CCS0923434692-004_GTI_Phase_2_Volume_1_BOOKMARKED.pdf) |
| The Social Life of Small Urban Spaces | У. Уайт | 1980 | выборочно | [PDF](https://posgradsoc.ufc.br/wp-content/uploads/2023/05/whyte-urban-spaces.pdf) |
| Ten Books on Architecture | Витрувий, Project Gutenberg | перевод 1914 | книга I, глава III | [текст](https://www.gutenberg.org/files/20239/20239.txt) |
| A Pattern Language (статья) | Википедия | открыта 2026 | да | [страница](https://en.wikipedia.org/wiki/A_Pattern_Language) |
| A Pattern Language, паттерн 52 | К. Александер и др. | 1977 | да | [страница](https://patterns-dev.github.io/patterns/clean2/apl52/apl52.htm) |
| The Origins of Pattern Theory | К. Александер | 1996 | частично | [страница](https://www.patternlanguage.com/archive/ieee.html) |
| A City is Not a Tree | К. Александер | 1965 | да | [страница](https://www.patternlanguage.com/archive/cityisnotatree.html) |
| The Image of the City | К. Линч | 1960 | выборочно | [PDF](https://cus.ubt-uni.net/wp-content/uploads/2024/11/Kevin-Lynch-The-Image-of-the-City.pdf) |
| Conditions for City Diversity, конспект | Сеульский университет | без даты | да | [архив](https://web.archive.org/web/2020/https://ocw.snu.ac.kr/sites/default/files/NOTE/10908.pdf) |
| Downtown is for People | Дж. Джекобс, Fortune | 1958 | да | [страница](https://fortune.com/article/downtown-is-for-people-fortune-classic-1958) |
| National Design Guide | Правительство Великобритании | 2021 | частично | [страница](https://www.gov.uk/government/publications/national-design-guide/national-design-guide-accessible-version) |
| Station Design Idiom | TfL, Studio Egret West | 2015 | выборочно | [PDF](https://content.tfl.gov.uk/station-design-idiom-2.pdf) |
| Space is the Machine | Б. Хиллиер | 1996, эл. 2007 | глава 4, выборочно | [PDF](https://discovery.ucl.ac.uk/id/eprint/3881/1/SITM.pdf) |
| Seeing Like a State | Дж. Скотт | 1998 | глава 4, заключение, выборочно | [текст](https://theanarchistlibrary.org/library/james-c-scott-seeing-like-a-state.muse) |
| In a State's Eye, рецензия | Reason | 1999 | частично | [страница](https://reason.com/1999/05/01/in-a-states-eye/) |
| Brasília, an excerpt from Urbanized | Clearleft, слова Я. Гейла | 2011 | да | [страница](https://clearleft.com/thinking/brasilia-an-excerpt-from-urbanized) |
| Shared space, диплом | М. Косма, Гронингенский университет | без даты | глава 3 | [PDF](https://frw.studenttheses.ub.rug.nl/1623/1/Maria_Kosma_master_thesis.pdf) |
| Space for People, Not for Cars | Works That Work | без даты | частично | [страница](https://worksthatwork.com/1/shared-space) |
| The Trouble with Minimum Parking Requirements | Д. Шуп | 1999 | частично | [PDF](https://escholarship.org/content/qt0cz3g7wt/qt0cz3g7wt.pdf) |
| The Pseudoscience of Parking Requirements | Д. Шуп, APA | 2020 | частично | [PDF](https://www.fairfaxcounty.gov/planningcommission/sites/planningcommission/files/Assets/Documents/PDF/Tysons/The%20Pseudoscience%20of%20Parking%20Requirements%20Article.pdf) |
| Defender of the clean, well-lighted place | Harvard Gazette | 2001 | частично | [страница](https://news.harvard.edu/gazette/story/2001/02/defender-of-the-clean-well-lighted-place) |
| Pullman: A Social Study | Р. Эли, Harper's | 1885 | частично | [страница](https://web.viu.ca/davies/H321GildedAge/Pullman.SocialStudy.htm) |
| The Problem of Redundancy Problem, аннотация | С. Саган, Стэнфорд | 2004 | аннотация | [страница](https://cisac.fsi.stanford.edu/node/23790) |
| Колонка о градостроительных нормах | РБК Недвижимость | 2021 | да | [страница](https://realty.rbc.ru/news/6087db539a7947e8f4d362bd) |
| Venturi, Scott Brown, 100 лучших работ | NYU | без даты | да | [страница](https://journalism.nyu.edu/publishing/archives/portfolio/books/book133.html) |
| How Buildings Learn, конспект | Ф. Гайфорд по С. Бранду | 2004 | да | [страница](https://gyford.com/phil/writing/2004/10/24/how-buildings-le) |
| Stata's Symbols | MIT Technology Review | 2004 | частично | [страница](https://www.technologyreview.com/2004/05/01/101675/statas-symbols/) |
| Open Building, сборник | CIB, И. Куперус | без даты | раздел о ступенях | [PDF](https://www.irbnet.de/daten/iconda/CIB11975.pdf) |
| Nakagin Capsule Tower | ABC News на inkl | 2022 | да | [страница](https://inkl.com/news/nakagin-capsule-tower-was-the-beginning-of-tokyo-s-dream-to-become-a-lego-city-but-decades-later-it-s-slowly-being-demolished) |
| Japan calls time on Nakagin | South China Morning Post | 2021 | начало, дальше платно | [страница](https://scmp.com/week-asia/health-environment/article/3136160/japan-calls-time-nakagin-capsule-tower-once-futuristic) |
| Cumbernauld revisited | каталог SWOV | без даты | выдержка поиска | [страница](https://swov.nl/en/publicatie/cumbernauld-revisited) |
| Lettres, протест и ответ Эйфеля | eCampusOntario | письма 1887 | частично | [PDF](https://ecampusontario.pressbooks.pub/app/uploads/sites/713/2020/02/Lettres.pdf) |
| Eiffel Tower survival | History.com | без даты | частично | [страница](https://www.history.com/articles/eiffel-tower-survival) |
| Impact of 1916 Zoning | The Skyscraper Museum | без даты | да | [страница](https://skyscraper.org/skyline/impact-of-1916-zoning/) |
| Immeubles haussmanniens | Paris ZigZag | 2024 | да | [страница](https://www.pariszigzag.fr/insolite/histoire-insolite-paris/immeubles-haussmanniens-paris/) |
| Canal Ring of Amsterdam | UNESCO, Urban Heritage Atlas | без даты | частично | [страница](https://whc.unesco.org/en/urban-heritage-atlas/amsterdam/) |
| Understanding Tokyo's Land Use | Дж. Макрейнольдс, Mercatus | 2022 | частично | [PDF](https://www.mercatus.org/media/161176/download?attachment) |
| Sydney Opera House, 50 years on | The Institution of Structural Engineers | без даты | частично | [страница](https://www.istructe.org/resources/case-study/sydney-opera-house-50-years-on/) |
| The spherical solution | Sydney Opera House | без даты | да | [страница](https://www.sydneyoperahouse.com/our-story/the-spherical-solution) |
| London Underground maps | Э. Тафти | 2002 | частично | [страница](https://www.edwardtufte.com/?p=528) |
| Tufte on analytical design | Библиотека Уэйк-Форест | 2008 | частично | [страница](https://zsr.wfu.edu/inside/2008/tufte-on-analytical-design/) |
| Mind the Map! | Чжань Го, NYU Wagner | 2010 | частично | [PDF](https://wagner.nyu.edu/files/faculty/publications/Mind_the_Map_Guo_Zhan_2010.pdf) |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | аудит схем | создано | 40 фактов |
