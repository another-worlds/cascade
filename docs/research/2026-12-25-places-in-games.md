# ПВ-078. Places in games that stand on rules (Места в играх, которые держатся на правилах)

Status: draft, 2026-12-25, not read by Alex. One file: this English header and the full Russian text ([README](README.md), ADR 0051).

| Field | Value |
| --- | --- |
| ID | ПВ-078 (never changed, never reused) |
| Created | 2026-12-25 |
| Checked | 2026-12-25 |
| Next check | when the list of rules changes, not later than 2027-03-25 |
| Kept by | the audit of the schemes (branch `claude/2026-12-25-schemes-audit`) |
| Domain | play (игра) |
| Also | process (процесс), look (облик) |
| Links | [the critique of the eleven rules](../design/schemes-audit/rules-critique.md) (this review is one of its four materials); [ПВ-039](2026-12-20-sc-professions.md) (professions of Star Citizen, not repeated here) |

---

Пометки: ✔ страница открыта и слова на ней есть; ○ видна только выдержка поиска, на такой факт не опираемся; **[вывод]** наше
мнение. Цитаты сверены программой со скачанными текстами: 77 из 77 нашлись.

**Зачем этот обзор.** Лёша, 25 декабря, об одиннадцати правилах для схем: «Пусть она проведет комплексный анализ правил
документации в реальном мире и в sci-fi, связанные игровые и примеры в искусстве, и сделает критический аудит».

## Вопрос

Где в играх большое место держится на потоках, запасах, поломках и планировке? Что из этого видит игрок, и где такие правила вышли
скучными, незаметными или мешали?

## Вывод в одну строку

Для правил города и станции берём видимую нехватку, поломку с последствием и редкую значимую работу руками, а не полный учёт и полную
устойчивость, чтобы в месте было во что играть, ценой того, что часть расчёта нарочно упрощаем и говорим об этом **[вывод]**.

## Сводка

1. **Полностью замкнутый круг уже пробовали, и он встал.** Рэф Костер об Ultima Online: круг был ошибкой, интересна нехватка здесь и
   сейчас.
2. **Полная устойчивость убивает игру.** Автор Against the Storm: дальше либо вытолкнуть игрока из покоя, либо дать ему заскучать.
3. **Понятное назначение помогает найти дорогу.** Так у BioShock и Dishonored 2. Но сам особняк начался с мечты, а не с работы.
4. **Радует видимый поток.** Завод в Factorio красив шестнадцатью полными лентами, а не числом.
5. **Правда хороша один раз и мучает каждый день.** Вагон в Half-Life вошёл в историю, дорога в Лорвилле на 10–20 минут надоела.
6. **Ремонт радует, когда он редкий и меняет исход.** Star Citizen ушёл от постоянной тревоги: большинству было не в радость.
7. **Туалет ценят за то, что он для игры не важен.** Он говорит: здесь живут люди.
8. **Честная пробка прятала свою причину.** Авторы Cities: Skylines подделали её, чтобы узел стал понятен.

**Поправка к обзору ПВ-056** (он в другой ветке, я его не менял). Там записано, что экологию Ultima Online сняли, потому что игроки её
не заметили. Это версия Гэрриота. Костер, который её проектировал, говорит: из-за нагрузки на сервер, а сломали её запасы у игроков.
Спор не решён, писать надо обе версии.

## Разборы

### А. Места, спроектированные как настоящие

1. **Prey, станция «Талос-1».** Рикардо Бэр, ведущий дизайнер, 2016. Команда проверяла путь каждого до работы и до туалета и
   знала, где кто спит, ест и работает. ✔ «this place doesn’t have a bathroom. Where do these people pee?» и там же «We know where everybody’s sleeping quarters are, where they eat, where they work.»
   [Building Prey's Interconnected World](https://gameinformer.com/b/features/archive/2016/12/09/building-preys-interconnected-world.aspx).
   Сколько людей в каждом отделе, тоже сперва решили, потом выдали каждому должность. ✔ «figuring out how many people worked there, before settling on the total number NPCs»
   [The making of Prey](https://www.pcgamesn.com/prey/prey-making-of) (пересказ журнала, 2018).
2. **Prey, рейсы снабжения.** Там же, пересказ журнала. Еда и воздух идут по кругу, но не до конца: недостающее привозят
   челноки раз в неделю. ✔ «it’s not a completely closed loop. Other shuttles arrive with supplemental food» и о пользе такого знания: «isn’t a huge detail, but Arkane says it’s important that they know how all of it works»
   [та же статья](https://gameinformer.com/b/features/archive/2016/12/09/building-preys-interconnected-world.aspx).
   **[вывод]** К началу игры рейсы уже прерваны. Расписание было подпоркой для авторов, а игрок узнаёт о нём из писем и вещей.
3. **BioShock, город Восторг.** Хогарт де ла Плант (художник) и Жан-Поль Лебретон (уровни), 2008. Первые уровни вышли
   случайным набором коридоров, и люди терялись. Потом ввели порядок: назначение в вымысле, форма, снова назначение, но уже для игры. ✔ «The first thing we like to think about is what is a space's fictional function.» и о первых уровнях «what we ended up with was a space-dungeony spaghetti dinner»
   [Designing Rapture To Make Sense](https://www.gamedeveloper.com/design/gamefest-designing-rapture-to-make-sense-in-i-bioshock-i-).
   Пример Лебретона про дорогу: туалеты в торговом центре ищут рядом с едой, и это знает любой.
4. **Dishonored 2, Механический особняк.** Кристоф Каррье, глава дизайна уровней Arkane, 2017. Дом с ездящими стенами начался с
   мечты о логове злодея. Назначение комнат добавили, чтобы люди не терялись. ✔ «The idea for this level first began with a fantasy of mine.» и «Rooms also had to have specific functions that the player could relate to from their real-world perspective»
   [Clockwork Mansion](https://www.gamedeveloper.com/design/level-design-deep-dive-i-dishonored-2-s-i-clockwork-mansion).
5. **Arkane о стражниках.** Харви Смит, 2020. Игрока удивляет то, что совпало с ожиданием: у стражника есть путь от жилья или
   кабака до поста. ✔ «They did not just materialize there with no walkway or path back to a plausible start point.»
   [Designing an Arkane Game Level](https://bethesda.net/en-US/news/designing-an-arkane-game-level).
6. **Half-Life, «Чёрная Меза».** Марк Лэйдлоу, писатель Valve. Уровни строили под игру, а рассказ понадобился, чтобы связать
   готовое. ✔ «The story actually stemmed from our desire to make coherent a large amount of in-game levels, which we really did design with gameplay in mind.»
   [GamesRadar](https://www.gamesradar.com/games/fps/there-was-an-arrogant-assumption-that-players-of-shooters-didnt-want-and-wouldnt-care-about-a-story-we-just-didnt-believe-this-go-behind-the-scenes-of-half-life-with-legendary-valve-designer-marc-laidlaw/).
   Знаменитая поездка в вагоне началась с проверки новой возможности движка. ✔ «pitched initially as more of a tech demo than a bit of subtle atmosphere»
   [PC Gamer, 2018](https://www.pcgamer.com/half-life-is-20-why-everything-you-liked-about-valves-classic-was-a-secret-train) (пересказ).
7. **Dead Space, «Ишимура».** Новая версия, Motive, 2022. Студия собрала из отдельных уровней целый корабль: трамвай ездит
   между настоящими местами. ✔ «we wanted our pillars to include an interconnected ship that needs to be fully traversable»
   [GamesBeat](https://gamesbeat.com/dead-space-interview-fleshing-out-the-usg-ishimura/).
   Чтобы старые планы влезли в корпус, комнаты двигали и добавляли коридоры. ✔ «having to move some rooms around and even add in new hallways»
   [GamingBolt](https://gamingbolt.com/dead-space-remake-developers-talk-about-designing-and-updating-the-usg-ishimura) (пересказ).
   **[вывод]** Значит, в 2008 году план корабля до конца не сходился, а корабль всё равно полюбили.
8. **Alien: Isolation, «Севастополь».** Кэтрин Вулли, дизайнер уровней. Станцию держали правдоподобной, но из каждой комнаты
   нужны были лишние выходы: игрока нельзя запирать. ✔ «If they accidentally trap themselves in a room, it won't be a fun experience.»
   [PC Gamer](https://www.pcgamer.com/the-making-of-horror-masterpiece-alien-isolation-it-was-a-giddy-exhausting-intense-time).
9. **Control, Старейший дом.** Remedy, 2020. Отделы придуманы такими, какие могли бы быть в ведомстве, но сам дом нарочно
   нелогичен. ✔ «they do not make a lick of literal architectural sense. Unlike other video games, that is a feature shown to players»
   [Game Developer](https://www.gamedeveloper.com/design/exploring-the-world-driven-game-design-of-i-control-i-) (слова журналиста).
   Там же Микаэл Касуринен о прошлой игре: места строили с назначением, а игрок пробегал их один раз. ✔ «But then the player blasts through them, kills everybody and moves to the next room. It was a bit of a shame.»
10. **Star Citizen, туалеты.** Майкл Барклай, тогда ведущий дизайнер уровней, 2016. Место должно быть вероятным: по нему можно
    догадаться, где кухня и где искать банку бобов. ✔ «Why do you think we stick toilets everywhere? Immersion! Making the impossible seem possible by eliminating improbability where we can.»
    [Space to Ground](https://www.gamedeveloper.com/design/space-to-ground-matters-of-scale-in-level-design).
    Рассказчики той же студии о звёздных системах, 2022: наука даёт основу, но решает не она. ✔ «what looks and plays best might sometimes win out over hard science»
    [Loremakers](https://api.star-citizen.wiki/comm-links/18574).

### Б. Игры, где правила и есть игра

11. **Factorio, ленты против летающих носильщиков.** Twinsen и kovarex, авторы, январь 2018. Носильщики сильнее, но убирают
    задачу «как провести поток». ✔ «I also believe that building belts is way more fun due to it's inherent complexities, challenges, and emergent situations»
    [FFF 224](https://www.factorio.com/blog/post/fff-224).
    kovarex о заводе без лент: ✔ «once it is achieved, the continued play feels very dull for me»
    [FFF 225](https://www.factorio.com/blog/post/fff-225). Игроки ответили бурно, 46 страниц обсуждения: многие носильщиков любят.
12. **Factorio, что красиво в большом заводе.** kovarex, там же. Красив видимый поток, а не число. ✔ «When you see a huge factory, it is cool, because there are 16 blue iron belts being filled, not because the output is X per minute.»
    [FFF 225](https://www.factorio.com/blog/post/fff-225).
13. **Factorio, «главная шина» против «спагетти».** Игроки, 2018 и позже. Согласия нет, опроса мы не нашли. За путаницу: ✔ «to me, the main bus is the most boring and brain-dead way possible to play Factorio»
    [форум](https://forums.factorio.com/viewtopic.php?p=352468).
    Осторожнее: ✔ «don't be afraid of spaghetti, it's almost inevitable to some degree in the early game anyway»
    [Steam](https://steamcommunity.com/app/427520/discussions/0/3115908227907339191).
    Другие зовут шину способом выбраться из первой путаницы (○ видно только в выдаче).
14. **Factorio, место для поезда заранее.** Блог студии, 2020. Станция считает поезда, которые на ней и в пути к ней; полна, и
    поезд ждёт у себя. ✔ «the train stop keeps track of how many trains are in the station or on their way to it, which we call a reservation»
    [FFF 361](https://www.factorio.com/blog/post/fff-361).
    Это сняло и лишние стоянки: ✔ «you can build a smaller stacker, and be certain that it will never become over-crowded».
    Но радует автора там же не порядок, а ✔ «the chaotic interaction of train stop limits and other trains».
15. **Factorio, развязка вместо перекрёстка.** Блог студии, 2023. Пути подняли на второй ярус: пропуск вырос, а часть сигналов
    стала не нужна. ✔ «It's also the fact that we don't need chain signals»
    [FFF 378](https://www.factorio.com/blog/post/fff-378).
16. **Cities: Skylines, обман с пробками.** Лехто, Морелло и Корппоо, авторы, 2015. Честная пробка разрасталась
    на весь город, и люди не могли найти её причину. Поэтому застрявшая машина исчезает и возвращается к началу, а узкое место
    остаётся видно. ✔ «the players could not locate the problem spot» и ✔ «clearly show the player which part of the road system needs to be looked at»
    [Traffic systems](https://www.gamedeveloper.com/design/game-design-deep-dive-traffic-systems-in-i-cities-skylines-i-).
    Часть игроков ставит добавку, чтобы это выключить. Там же о верном следствии, которое приняли за ошибку: ✔ «when looking at just the long line of vehicles, some players take it as a bug».
17. **Cities: Skylines II, груз, который ничего не значил.** Пресса, октябрь 2023. Магазины и заводы получали доход и без товара.
    Нашёл это игрок после выхода. ✔ «commercial and industrial buildings don't actually need the goods they're supposed to demand in order to generate income»
    [GamesRadar](https://www.gamesradar.com/cities-skylines-2s-economy-isnt-a-sham-but-it-is-bugged).
    Другие проверяли и получали разное. Студия признала ошибки, а не обман. Сломаны были стыки: службы города покупали только
    за его пределами, порт торговал в основном со складами.
18. **Cities: Skylines II, подушка безопасности.** Colossal Order, 2024. Казна покрывала любые расходы, и смысл хорошего города
    пропал. ✔ «But they also removed agency and consequences from the game.»
    [Economy 2.0](https://colossalorder.fi/news/economy-2-development-diary-1/). Пособия убрали совсем.
19. **SimCity, стоянки.** Стоун Либранде, ведущий дизайнер, 2013. Стоянка у магазина оказалась больше самого магазина. ✔ «our game was going to be really boring if it was proportional in terms of parking lots»
    [BLDGBLOG](https://bldgblog.com/2013/05/sim-city-an-interview-with-stone-librande/).
    В игре лишние стоянки «под землёй». Сайт Human Transit упрекнул игру за то, что она этим приукрашивает настоящие города
    ([критика](https://humantransit.org/2013/05/how-sim-city-greenwashes-parking.html), мнение).
20. **Against the Storm, равновесие.** Eremite Games, 2023. Город нарочно не дают достроить: смена времён года толкает игрока, а
    партия кончается до скуки. ✔ «Stability is the ultimate goal of city builders and once the player achieves it, we as designers usually have two options: we can either poke the player out of this balanced state or let them get bored.»
    [Road to the IGF](https://www.gamedeveloper.com/road-to-igf-2023/how-against-the-storm-managed-to-mix-city-building-and-roguelite-play).
21. **Oxygen Not Included, честный расчёт газа и тепла.** Йоханн Зайденц, Klei, 2017. Точно посчитать заранее нельзя, поэтому
    главное дать человеку обоснованную догадку. ✔ «Make the thing understandable enough so they feel like they have a choice»
    [Game Developer](https://www.gamedeveloper.com/design/what-makes-a-great-sim-game-i-oxygen-not-included-i-designer-weighs-in).
22. **Mini Metro, всё видно сразу.** Кёрри, один из двух братьев-авторов, 2022. ✔ «you could see how well your network was running at a glance—no submenus, no hidden statistics»
    [Game Developer](https://www.gamedeveloper.com/design/turning-road-noise-into-music-mini-motorways).
    Проигрыш там один: на станции не хватило места ждущим. Транспортник Джаррет Уокер хвалит давление растущей сети, но ругает
    остальное: ✔ «Optimizing for capacity is a very different problem than optimizing for customer utility or freedom.»
    [Human Transit](https://humantransit.org/2014/03/the-lessons-of-mini-metro.html) (мнение).
23. **Игры серии X, хозяйство без оглядки на игрока.** Бернд Лехан, глава Egosoft, 2013. Обычные игры считают от того, что видит
    игрок, и это ✔ «always a little bit fake», а здесь ✔ «each station manufactures something that another station consumes»
    [PCGamesN](https://www.pcgamesn.com/interview-egosoft-how-x-rebirth-rebooting-space-genre).
    Это о X Rebirth. Слов о том, замечают ли расчёт игроки X4, мы не нашли.
24. **Frostpunk, город вокруг печи.** Куба Стокальский, 11 bit studios, 2019. Одно правило, тепло от середины, дало и круглые
    улицы, и облик, и даже круговое меню. ✔ «Buildings are growing around the generator in circles too, streets are circular»
    [Xbox Wire](https://news.xbox.com/en-us/2019/09/20/frostpunk-console-edition-radial-driven-design-of-gameplay-and-controls/).

### В. Где честный расчёт не заметили или он мешал

25. **Ultima Online, спор о волках и овцах.** Ричард Гэрриот (пересказ у Сильвестра, 2013): ✔ «literally no-one ever noticed – ever – and we eventually just ripped it out of the game»
    [The Simulation Dream](https://tynansylvester.com/2013/06/the-simulation-dream/).
    Рэф Костер, проектировал эту систему, отвечает: память Гэрриота подвела. Отключили ✔ «because of the cost of doing radial searches followed by pathfinding», а сломалась она от накопления: ✔ «the central bank ran out of wool, and then couldn’t spawn more sheep»
    [Did players destroy the UO ecology?](https://www.raphkoster.com/?p=46439).
26. **Ultima Online, вывод автора.** Рэф Костер, 2006. О замкнутом круге: ✔ «I have come to believe they were basically a mistake. The real world offers resources that are infinite in practice for most situations; it is local scarcity that is interesting.»
    О невидимой причине: ✔ «how do I know that the dragon is hungry, and not just a random spawn?» Выход он видел в жителях, которые жалуются на пропажу
    своего, но до игры это не дошло. О проверке, в ответах под статьёй: сперва надо было прогнать всё на простых квадратиках. [UO's resource system, part 3](https://www.raphkoster.com/2006/06/05/uos-resource-system-part-3/).
27. **S.T.A.L.K.E.R., жизнь вдали от игрока.** Дмитрий Ясенев, автор A-Life, 2008. Сталкеры сами искали артефакты, торговали и
    брали задания. Чтобы игрок узнал о делах вдали, ввели новости. ✔ «To notify player about the offline activity, we used news»
    [интервью](https://www.gamedeveloper.com/pc/interview-inside-the-ai-of-i-s-t-a-l-k-e-r-i-).
    Лучшее, что он видел сам, идя следом за сталкером, до игры не дошло: ✔ «too bad this did not make it into the original game».
28. **«Мечта о симуляции».** Тинан Сильвестр, автор RimWorld, 2013. Верная копия жизни скучна, нужна сгущённая. ✔ «This means that a simulation game can’t be a faithful simulation of its subject matter!»
    Правило отбора: ✔ «Choose the minimum representation that supports the kinds of stories you want to generate.» Пример: в игре про
    тюрьму подробная еда только шумит. [The Simulation Dream](https://tynansylvester.com/2013/06/the-simulation-dream/).
29. **Уилл Райт, SimCity и The Sims.** Интервью 2001 года. Настоящая модель складывается в голове игрока. ✔ «The computer is just an incremental step»
    И предупреждение: подробность должна быть ровной, иначе человек не достраивает картину. ✔ «you have a consistent level of abstraction»
    [Game Studies](https://www.gamestudies.org/0102/pearce/).

### Г. Масштаб и удобство против правды

30. **Двери.** Бывшие и нынешние разработчики, 2021. Мешает камера и столкновения. Майк Бителл: ✔ «The doors in Gears need to be massive for the third person camera to go through»
    [GamesRadar](https://www.gamesradar.com/why-are-the-doors-so-big-in-video-games-some-developers-explain).
    Обратный случай, Dishonored 2: рост механического солдата упирался в двери в два метра, пока не выяснилось, что таких дверей
    всего две. ✔ «these are the restroom doors: the Clockwork Soldier will never go there»
    [Себастьян Миттон, PC Gamer, 2016](https://www.pcgamer.com/balancing-art-direction-and-level-design-in-dishonored-2).
31. **Размер города.** Нейтан Чивер, проектировал мир Mafia 3, 2026. ✔ «What core metric determines the overall size of a game city? It’s the speed players can move through it from one end to the other.»
    [80 Level](https://80.lv/articles/veteran-game-world-designer-explains-why-bigger-game-worlds-aren-t-always-better).
    Там же слова Юбера Корриво о Праге в Deus Ex: ✔ «We don’t want the player to walk for eight blocks of vanilla buildings that have nothing interesting to them».
32. **Зачем в играх туалеты.** PC Gamer, 2016. Томас Грип (Frictional): если в месте были люди, им надо есть и ходить в туалет. ✔ «toilets are part of the justification for having that cool laboratory»
    Стив Гейнор (Fullbright): ✔ «Toilets are valuable precisely because they have no real relevance to the game at hand»
    [What virtual toilets can teach us](https://www.pcgamer.com/what-virtual-toilets-can-teach-us-about-the-art-of-game-design).
33. **Рассказ через обстановку.** Харви Смит и Маттиас Ворч, доклад 2010 года. Обстановка сообщает, кто здесь живёт, как живёт
    и зачем это место; игрок складывает сам. ✔ «staging player-space with environmental properties that can be interpreted as a meaningful whole»
    Там же Стив Пауэрс: подсказки давать, но место для догадки оставлять. ✔ «leave them the space to imagine»
    [What Happened Here?, запись доклада](http://www.worch.com/files/gdc/What_Happened_Here_Web_Notes.pdf).

### Д. Поломка и работа руками

34. **Star Citizen, ремонт в версии 4.5.** Декабрь 2025. Ранний вариант держал экипаж в постоянной тревоге, и студия от него
    ушла. ✔ «that direction wasn’t actually fun for most players» и о щитках с предохранителями «they’re no longer catastrophic “off switches.”»
    [пересказ передачи студии, сайт магазина](https://theimpound.com/blogs/star-citizen-news/inside-star-citizen-engineering-talkin-with-thorsten).
    Документ студии: запасной третий щит включается, когда потерян основной; ремонт идёт быстрее вдвоём. ✔ «multiple players working multiple repair tools together can combine their power to speed the process up»
    [Engineering Design Doc](https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-4-5-0-engineering-design-doc).
    Мнение игрока: ✔ «Engineering risks being low-agency terminal babysitting»
    [форум](https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/engineering-in-4-5-constructive-concerns-about-gam).
35. **Star Citizen, дорога из дома на работу.** Игрок, декабрь 2018, Лорвилль. Лифт, лестницы, поезд, снова лифт. ✔ «Spawning at Lorville means a gruelling 10-20mins before you can actually fly in space»
    [форум](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/traversal-around-lorville-is-boring-as-hell-some-r).
    В той же теме другие защищают поездку как часть мира. В феврале 2019 студия писала о прямой ветке между космопортом и
    деловым центром: ✔ «bypass L19, cutting travel time for high-end shoppers»
    [отчёт студии](https://robertsspaceindustries.com/comm-link/transmission/16999-Star-Citizen-Monthly-Report-February-2019).
    Это другой участок пути, и связь с жалобой студия не называет.
36. **Hardspace: Shipbreaker, смена по часам.** 2020. Пятнадцатиминутную смену многие просили убрать, и студия добавила вид
    игры без неё. ✔ «not everyone loves the ticking clock hovering over your 15-minute work shifts»
    [PC Gamer](https://www.pcgamer.com/hardspace-shipbreaker-is-adding-a-new-mode-with-no-time-limit).
    Журналист при этом пожалел о кислороде: небольшое напряжение он любил.
37. **Sea of Thieves, FTL, Barotrauma.** Майк Чепмен (Rare), 2016: должностей нет, подошёл и делаешь. ✔ «there are no defined roles. It's up to the players.»
    [Game Developer](https://www.gamedeveloper.com/design/how-emotional-psychology-and-the-goonies-inspired-i-sea-of-thieves-i-).
    Джастин Ма (FTL), 2014: еду, настроение и бунт вырезали, оставили движение людей и ток. ✔ «The story of FTL's release could be told just in what was cut»
    [PocketGamer.biz](https://www.pocketgamer.biz/feature/58956/ftw-the-making-of-faster-than-light/).
    Barotrauma добавила в ремонт задание на ловкость, чтобы он был чуть живее (○ [список изменений](https://steamdb.info/patchnotes/7889101)).

### Е. Узлы и дорога

38. **Hitman, правила поведения вместо стен.** Метте Поденфант Андерсен, IO Interactive, 2019. Места делят на открытые, с
    правилами, рабочие и личные. Там, где всё одно и то же (уровень «Колорадо»), стало хуже. ✔ «We're designing rules of behavior» и о «Колорадо»: ✔ «We're only using half of the palette [in Colorado].»
    [PC Gamer](https://www.pcgamer.com/how-the-creators-of-hitman-use-social-science-to-design-perfect-murder-playgrounds).
    Второй приём, уровень улиткой: ✔ «There are no dead ends and you never need to backtrack, although you can.»
    [Game Developer, 2017](https://www.gamedeveloper.com/design/-i-hitman-i-dev-says-the-secret-to-expansive-level-design-is-spirals).
39. **Dark Souls, храм у костра.** Хидэтака Миядзаки и художник Дайсукэ Сатакэ, интервью из книги о создании игры. Раз это
    середина мира, её задумали местом покоя. ✔ «I initially wanted it to be a very healing place with water, greenery, soft light and subtle music» и «It was made to connect with areas in every direction. In fact, we had to remove some routes in the final game»
    [перевод](https://darksouls.wiki.fextralife.com/Dark+Souls+1+-+Design+Works+Interview) (перевод поклонников).
40. **Линч и Дисней.** Брайан Аптон (Rainbow Six), 2007, предлагает пять понятий Линча как язык для уровней и предупреждает об
    избытке узлов. ✔ «Too much happening is the same as nothing happening.»
    [Game Developer](https://www.gamedeveloper.com/game-platforms/post-gdc-i-rainbow-six-i-s-upton-talks-landscaping-game-worlds).
    Проверка на игроках (2025, разобраны ответы всего трёх человек): ✔ «only landmarks and edges came out as themes, but non-player characters (NPCs) came out as a strong new theme»
    [Wellesley](https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html).
    Скотт Роджерс о парке Диснея, 2009: замок тянет к себе, на площади видны новые приманки, а страна приключений нарочно тесная. ✔ «It is deliberately choked, thronged, and you have to push through»
    [конспект Кори Доктороу](https://craphound.com/disneylandleveldesign.txt).

## За и против одиннадцати правил

Цифры в скобках это номера фактов выше.

| Правило | Пример за | Пример против | Ссылки |
| --- | --- | --- | --- |
| 1. Сначала работа, потом форма | BioShock: в случайных коридорах люди терялись, назначение помогло (3). Dishonored 2: по назначению комнат можно пройти без меток (4) | Half-Life: сперва уровни под игру, смысл потом (6). Особняк начался с мечты (4). Дом в Control нарочно нелогичен, и игроку это показывают (9). Назначение, мимо которого пробежали, пропало зря (9) | [BioShock](https://www.gamedeveloper.com/design/gamefest-designing-rapture-to-make-sense-in-i-bioshock-i-), [Half-Life](https://www.gamesradar.com/games/fps/there-was-an-arrogant-assumption-that-players-of-shooters-didnt-want-and-wouldnt-care-about-a-story-we-just-didnt-believe-this-go-behind-the-scenes-of-half-life-with-legendary-valve-designer-marc-laidlaw/), [Control](https://www.gamedeveloper.com/design/exploring-the-world-driven-game-design-of-i-control-i-) |
| 2. Всё откуда-то берётся и куда-то уходит | Prey: рейсы раз в неделю дали письма, вещи и охрану груза (2). Серия X строит на этом всю игру (23) | Ultima Online: круг замкнули, и он встал; автор назвал это ошибкой (25, 26). Cities: Skylines II: товар ничего не значил, и это вскрыл игрок, а не студия (17). SimCity: правдивые стоянки скучны (19) | [Костер](https://www.raphkoster.com/2006/06/05/uos-resource-system-part-3/), [CS II](https://www.gamesradar.com/cities-skylines-2s-economy-isnt-a-sham-but-it-is-bugged) |
| 3. Где работает, там и живёт смену | Prey: известны койка, еда и работа каждого (1). Грип: туалет оправдывает лабораторию (32) | FTL: еду и настроение вырезали, чтобы оставить главное (37). Сильвестр: лишняя еда это шум (28). Гейнор: туалет ценен как раз тем, что для игры не важен (32) | [Туалеты](https://www.pcgamer.com/what-virtual-toilets-can-teach-us-about-the-art-of-game-design), [FTL](https://www.pocketgamer.biz/feature/58956/ftw-the-making-of-faster-than-light/) |
| 4. Одна поломка не останавливает | Star Citizen: щиток перестал быть выключателем всего корабля, есть запасной щит (34) | Against the Storm: равновесие это скука (20). Cities: Skylines II: подушка убрала последствия (18) | [Eremite](https://www.gamedeveloper.com/road-to-igf-2023/how-against-the-storm-managed-to-mix-city-building-and-roguelite-play), [Economy 2.0](https://colossalorder.fi/news/economy-2-development-diary-1/) |
| 5. Сначала право на место, потом движение | Factorio: станция бронирует место, стоянка меньше и не забита (14). Mini Metro: нет места ждущим, и игра окончена (22) | Парк Диснея: теснота нарочно (40). Лорвилль: место для ожидания есть, а ждать всё равно надоело (35). Cities: Skylines: вместо места для ждущих машину убирают, и так узел понятнее (16) | [FFF 361](https://www.factorio.com/blog/post/fff-361), [Дисней](https://craphound.com/disneylandleveldesign.txt) |
| 6. Стык это договор двух сторон | Factorio: бронь знают и поезд, и станция (14). Cities: Skylines II: порт и службы не торговали с соседями, и всё шло мимо города (17). BioShock: два отдела перебрасывали уровни через забор, вышло плохо (3) | не нашёл | [FFF 361](https://www.factorio.com/blog/post/fff-361), [BioShock](https://www.gamedeveloper.com/design/gamefest-designing-rapture-to-make-sense-in-i-bioshock-i-) |
| 7. У каждого пути есть назначение и причина | Стражник идёт от жилья к посту (5). Прага в Deus Ex: ни одного пустого квартала (31) | Alien: Isolation и Hitman: лишние ходы и круги нужны игроку, а не жителю (8, 38). Парк Диснея: боковые тропки ради радости (40) | [Arkane](https://bethesda.net/en-US/news/designing-an-arkane-game-level), [Hitman](https://www.gamedeveloper.com/design/-i-hitman-i-dev-says-the-secret-to-expansive-level-design-is-spirals) |
| 8. Скрещиваться только в узле с устройством | Factorio: поезда держатся на сигналах (15) | Там же: второй ярус лучше любого сигнала (15). Dark Souls: пути сходятся у костра, где никто ничего не решает (39). Аптон: много узлов подряд утомляют (40) | [FFF 378](https://www.factorio.com/blog/post/fff-378), [Dark Souls](https://darksouls.wiki.fextralife.com/Dark+Souls+1+-+Design+Works+Interview) |
| 9. Место для тела и своя минута | Особняк: рост машины задали двери (30) | Настоящий размер двери в игре тесен (30). Hardspace: минуты на счёт злят (36) | [Двери](https://www.gamesradar.com/why-are-the-doors-so-big-in-video-games-some-developers-explain), [Hardspace](https://www.pcgamer.com/hardspace-shipbreaker-is-adding-a-new-mode-with-no-time-limit) |
| 10. Мир слышит игрока, в каждом узле работа руками | S.T.A.L.K.E.R.: новости о делах вдали (27). Костер хотел, чтобы житель жаловался на пропажу своего, но это не сделали (26). Sea of Thieves: подошёл и чинишь (37) | Star Citizen: постоянная работа большинству не в радость (34). Аптон: слишком много событий это как ни одного (40) | [Ремонт](https://theimpound.com/blogs/star-citizen-news/inside-star-citizen-engineering-talkin-with-thorsten), [Ясенев](https://www.gamedeveloper.com/pc/interview-inside-the-ai-of-i-s-t-a-l-k-e-r-i-) |
| 11. Проверка честная | Ultima Online: авторы по-разному помнят, почему сняли экологию (25); Костер жалеет, что не прогнал её отдельно (26) | Прямого примера не нашёл. Рядом: Касуринен советует держать правила как путеводитель, а не как закон ([Control](https://www.gamedeveloper.com/design/exploring-the-world-driven-game-design-of-i-control-i-)) | [Костер](https://www.raphkoster.com/?p=46439) |
| Над всеми: красота от настоящих экономики и физики | Frostpunk: тепло от печи дало и город, и облик (24). Factorio: красив видимый поток (12) | Сильвестр: верная копия жизни скучна (28). SimCity: стоянки спрятали ради красоты (19). Star Citizen: вид и игра иногда важнее науки (10) | [Frostpunk](https://news.xbox.com/en-us/2019/09/20/frostpunk-console-edition-radial-driven-design-of-gameplay-and-controls/), [Сильвестр](https://tynansylvester.com/2013/06/the-simulation-dream/) |

**Где правила спорят друг с другом [вывод].** Четвёртое обещает, что поломка ничего не остановит. Десятое обещает, что мир
заметит работу руками. Если поломка ничего не меняет, замечать нечего. Star Citizen нашёл середину: без предохранителей корабль
живёт, но слабеет. Правило 4 стоит дописать: «не останавливает, но заметно ухудшает».

## Чего правилам не хватает

Всё ниже **[вывод]** из фактов; номера показывают, откуда.

1. **Видно ли это с места.** Правила говорят, что должно быть устроено, но не спрашивают, что из этого заметит человек без схемы.
   Предлагаемый вопрос к каждому узлу: что здесь видно, слышно или сказано о том, как он работает (12, 17, 22, 26, 27).
2. **Сколько раз человек это пройдёт.** Поездка хороша в первый раз и плоха в сотый. Нужна отметка: парадный путь или
   ежедневный, и для ежедневного предел времени (6, 35).
3. **Одно главное напряжение.** В хорошем месте чего-то не хватает: тепла, шерсти, места на станции. Одно ведущее правило дало
   Frostpunk весь облик; одиннадцать равных правил ни одного облика не дают (20, 24, 26).
4. **Слои времени.** «Талос-1» интересен тем, что ядро шестидесятых видно под роскошью новой компании
   ([Game Informer](https://gameinformer.com/b/features/archive/2016/12/21/a-deeper-look-at-preys-striking-neo-deco-design)). В правилах всё построено разом и для сегодняшней работы.
5. **Парадное и изнанка.** Hitman делит место по тому, как здесь положено себя вести. Переход из зала за кулисы и есть
   удовольствие. В правилах люди различаются работой, но не поведением (38).
6. **Середина как место покоя, а не только пересадка.** Костёр в Dark Souls сводит пути, но главное в нём свет и вода (39).
7. **Отбор.** Нет правила, что выкинуть. Сильвестр советует брать наименьшее, что ещё рождает нужный рассказ, Райт просит ровной
   подробности по всему месту (28, 29, 37).
8. **Мечта и приманка.** Особняк, замок Диснея и вагон Half-Life начались не с нужды. Правила проверяют, но не
   рождают (4, 6, 40).
9. **Случайность и лишнее.** Боковая тропка, тупичок, теснота рынка: по правилам это ошибки, а помнят именно их (13, 40).

## Что берём

| Что | Зачем | Откуда | Куда | Статус |
| --- | --- | --- | --- | --- |
| **У места видно, чего ему не хватает** | нехватка рождает работу и торговлю | Ultima Online, Frostpunk | правило «ничего из воздуха» | предложено |
| **Поломка не убивает, но её чувствуют** | есть что чинить, и это заметят | Star Citizen 4.5, Against the Storm | правило о поломке | предложено |
| **Работа руками не в каждом узле, а там, где она меняет исход** | дело не превращается в обязанность | Star Citizen, Аптон | правило о руках игрока | предложено |
| **Отметка у пути:** парадный или ежедневный | первый раз можно долго, сотый раз нельзя | Half-Life, Лорвилль | правило о потоках | предложено |
| **У места есть назначение, которое угадывают** | человек находит дорогу без меток | BioShock, Dishonored 2 | правило «видно, что здесь делают» | предложено |

## Что не берём

| Что | Почему не берём | Откуда |
| --- | --- | --- |
| Машины, которые исчезают из пробки | деньги и масса у нас не пропадают без названного стока | Cities: Skylines |
| Подушку, которая покрывает любые потери | сама студия от неё ушла | Cities: Skylines II |
| Учёт, которого никто не заметит, как цель | он нужен, только если рождает нехватку, работу или рассказ **[вывод]** | Сильвестр |

## Идеи для видения

- Житель жалуется на то, что у него пропало из-за нехватки за три района отсюда. Костер этого хотел и не успел **[вывод]**.
- Новость о чужом деле вдали, как в S.T.A.L.K.E.R. **[вывод]**

## Открытые вопросы

- [ ] Сколько минут ежедневной дороги терпит наш игрок: у Лорвилля есть жалобы, но нет замера.

**Чего не нашли**

- **Слова дизайнеров Star Citizen о порядке работы** (сначала назначение, путь игрока или вид) для Лорвилля, Орисона, Area18 и
  Grim HEX. Передачи студии есть только в видео, расшифровок не нашли. Нет и слов о поездах, ангарах и «planet tech». Есть лишь
  Барклай о туалетах (2016) и отчёты студии.
- **Ответ студии о ремонте 4.5 после выхода.** Видели только пересказ чужого ролика в выдаче, страница пустая.
- **Опрос игроков Factorio** «шина или путаница». Только мнения на форумах, поэтому «что любят больше» доказать нельзя.
- **Satisfactory, Space Engineers:** подходящих слов авторов в открытом виде нет, страницы закрыты или пусты.
- **Dwarf Fortress:** слов Тарна Адамса о подробностях, которых никто не видит, не нашли. Есть только его цель считать
  «narratively interesting» части жизни ([PC Gamer](https://www.pcgamer.com/dwarf-fortress-creator-on-how-hes-42-towards-simulating-existence)).
- **X4:** беседа с Леханом о живом космосе в GameStar закрыта для нас; взяли его слова 2013 года о прошлой игре.
- **System Shock 2:** нашли лишь отрывок. Ян Фогель говорит, что первый план Med/Sci не был похож на корабль
  ([80 Level](https://80.lv/articles/the-story-behind-system-shock-2s-iconic-level/)). О туалетах и каютах ничего.
- **Dead Space 2008 года:** слов первых авторов о трамвае и планах палуб не нашли, только авторы новой версии.
- **Туалет у каждой смены** в докладе Смита и Ворча не упомянут. Связь правила 3 с рассказом через обстановку это наш вывод.
- **Слова Уолта Диснея или Джона Хенча о «weenie»** из первых рук не нашли, только конспект доклада Роджерса.
- **Пример против правила 6** в играх не нашли.
- **Проверка пользы правил.** Ни один источник не сравнивал одинаковые места с правдивым устройством и без него. Всё это слова
  авторов о своей работе, а они склонны объяснять успех задним числом: история с Ultima Online это показывает.

## Источники

Темы форума Star Citizen страница показывает только через свой скрипт. Текст взят из открытых данных того же форума.

| Источник | Кто издал | Год | Прочитан | Ссылка |
| --- | --- | --- | --- | --- |
| Building Prey's Interconnected World | Game Informer | 2016 | да | [ссылка](https://gameinformer.com/b/features/archive/2016/12/09/building-preys-interconnected-world.aspx) |
| Prey's Striking Neo Deco Design | Game Informer | 2016 | да | [ссылка](https://gameinformer.com/b/features/archive/2016/12/21/a-deeper-look-at-preys-striking-neo-deco-design) |
| The making of Prey | PCGamesN | 2018 | да | [ссылка](https://www.pcgamesn.com/prey/prey-making-of) |
| Designing Rapture To Make Sense | Game Developer | 2008 | да | [ссылка](https://www.gamedeveloper.com/design/gamefest-designing-rapture-to-make-sense-in-i-bioshock-i-) |
| Clockwork Mansion | Game Developer | 2017 | да | [ссылка](https://www.gamedeveloper.com/design/level-design-deep-dive-i-dishonored-2-s-i-clockwork-mansion) |
| Designing an Arkane Game Level | Bethesda | 2020 | да | [ссылка](https://bethesda.net/en-US/news/designing-an-arkane-game-level) |
| Balancing art direction in Dishonored 2 | PC Gamer | 2016 | да | [ссылка](https://www.pcgamer.com/balancing-art-direction-and-level-design-in-dishonored-2) |
| Behind the scenes of Half-Life | GamesRadar | не раньше выхода Half-Life 2; дата на странице 2026 | да | [ссылка](https://www.gamesradar.com/games/fps/there-was-an-arrogant-assumption-that-players-of-shooters-didnt-want-and-wouldnt-care-about-a-story-we-just-didnt-believe-this-go-behind-the-scenes-of-half-life-with-legendary-valve-designer-marc-laidlaw/) |
| Half-Life was a secret train | PC Gamer | 2018 | да | [ссылка](https://www.pcgamer.com/half-life-is-20-why-everything-you-liked-about-valves-classic-was-a-secret-train) |
| Fleshing out the USG Ishimura | GamesBeat | 2022 | да | [ссылка](https://gamesbeat.com/dead-space-interview-fleshing-out-the-usg-ishimura/) |
| Designing and Updating the Ishimura | GamingBolt | 2022 | да | [ссылка](https://gamingbolt.com/dead-space-remake-developers-talk-about-designing-and-updating-the-usg-ishimura) |
| The making of Alien: Isolation | PC Gamer | 2022 | да | [ссылка](https://www.pcgamer.com/the-making-of-horror-masterpiece-alien-isolation-it-was-a-giddy-exhausting-intense-time) |
| World-driven design of Control | Game Developer | 2020 | да | [ссылка](https://www.gamedeveloper.com/design/exploring-the-world-driven-game-design-of-i-control-i-) |
| Space to Ground | Game Developer, М. Барклай | 2016 | да | [ссылка](https://www.gamedeveloper.com/design/space-to-ground-matters-of-scale-in-level-design) |
| Loremakers: Community Questions | Cloud Imperium, копия вики | 2022 | да | [ссылка](https://api.star-citizen.wiki/comm-links/18574) |
| Monthly Report, February 2019 | Cloud Imperium | 2019 | да | [ссылка](https://robertsspaceindustries.com/comm-link/transmission/16999-Star-Citizen-Monthly-Report-February-2019) |
| 4.5.0 Engineering Design Doc | Cloud Imperium | 2025 | да | [ссылка](https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-4-5-0-engineering-design-doc) |
| Engineering Talkin' with Thorsten | The Impound, магазин, пересказ | 2025 | да | [ссылка](https://theimpound.com/blogs/star-citizen-news/inside-star-citizen-engineering-talkin-with-thorsten) |
| Engineering in 4.5, concerns | форум игроков | 2025 | да, начало | [ссылка](https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/engineering-in-4-5-constructive-concerns-about-gam) |
| Traversal around Lorville | форум игроков | 2018 | да | [ссылка](https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/traversal-around-lorville-is-boring-as-hell-some-r) |
| Friday Facts 224, 225 | Wube | 2018 | да | [224](https://www.factorio.com/blog/post/fff-224), [225](https://www.factorio.com/blog/post/fff-225) |
| Friday Facts 361, 378 | Wube | 2020, 2023 | да | [361](https://www.factorio.com/blog/post/fff-361), [378](https://www.factorio.com/blog/post/fff-378) |
| Споры о шине | форум Factorio, Steam | 2018 и позже | да, части | [форум](https://forums.factorio.com/viewtopic.php?p=352468), [Steam](https://steamcommunity.com/app/427520/discussions/0/3115908227907339191) |
| Traffic systems in Cities: Skylines | Game Developer | 2015 | да | [ссылка](https://www.gamedeveloper.com/design/game-design-deep-dive-traffic-systems-in-i-cities-skylines-i-) |
| CS II economy isn't a sham | GamesRadar | 2023 | да | [ссылка](https://www.gamesradar.com/cities-skylines-2s-economy-isnt-a-sham-but-it-is-bugged) |
| Economy 2.0, diary 1 | Colossal Order | 2024 | да | [ссылка](https://colossalorder.fi/news/economy-2-development-diary-1/) |
| Interview with Stone Librande | BLDGBLOG | 2013 | да | [ссылка](https://bldgblog.com/2013/05/sim-city-an-interview-with-stone-librande/) |
| How Sim City greenwashes parking | Human Transit | 2013 | да, часть | [ссылка](https://humantransit.org/2013/05/how-sim-city-greenwashes-parking.html) |
| Against the Storm, Road to the IGF | Game Developer | 2023 | да | [ссылка](https://www.gamedeveloper.com/road-to-igf-2023/how-against-the-storm-managed-to-mix-city-building-and-roguelite-play) |
| What makes a great sim game? | Game Developer | 2017 | да | [ссылка](https://www.gamedeveloper.com/design/what-makes-a-great-sim-game-i-oxygen-not-included-i-designer-weighs-in) |
| Turning road noise into music | Game Developer | 2022 | да, часть | [ссылка](https://www.gamedeveloper.com/design/turning-road-noise-into-music-mini-motorways) |
| The lessons of Mini Metro | Human Transit | 2014 | да | [ссылка](https://humantransit.org/2014/03/the-lessons-of-mini-metro.html) |
| Egosoft on X Rebirth | PCGamesN | 2013 | да | [ссылка](https://www.pcgamesn.com/interview-egosoft-how-x-rebirth-rebooting-space-genre) |
| Frostpunk: Radial-Driven Design | Xbox Wire | 2019 | да | [ссылка](https://news.xbox.com/en-us/2019/09/20/frostpunk-console-edition-radial-driven-design-of-gameplay-and-controls/) |
| The Simulation Dream | Тинан Сильвестр | 2013 | да | [ссылка](https://tynansylvester.com/2013/06/the-simulation-dream/) |
| Did players destroy the UO ecology? | Рэф Костер | после 2017, точной даты не нашли | да | [ссылка](https://www.raphkoster.com/?p=46439) |
| UO's resource system, part 3 | Рэф Костер | 2006 | да | [ссылка](https://www.raphkoster.com/2006/06/05/uos-resource-system-part-3/) |
| Inside The AI Of S.T.A.L.K.E.R. | Game Developer, AIGameDev | 2008 | да | [ссылка](https://www.gamedeveloper.com/pc/interview-inside-the-ai-of-i-s-t-a-l-k-e-r-i-) |
| Sims, BattleBots, Cellular Automata... | Game Studies | 2002 | да, часть | [ссылка](https://www.gamestudies.org/0102/pearce/) |
| Why are the doors so big | GamesRadar | 2021 | да | [ссылка](https://www.gamesradar.com/why-are-the-doors-so-big-in-video-games-some-developers-explain) |
| Why bigger game worlds aren't always better | 80 Level | 2026 | да | [ссылка](https://80.lv/articles/veteran-game-world-designer-explains-why-bigger-game-worlds-aren-t-always-better) |
| What virtual toilets can teach us | PC Gamer | 2016 | да | [ссылка](https://www.pcgamer.com/what-virtual-toilets-can-teach-us-about-the-art-of-game-design) |
| What Happened Here? | Ворч и Смит | 2010 | да, первая половина | [ссылка](http://www.worch.com/files/gdc/What_Happened_Here_Web_Notes.pdf) |
| New mode with no time limit | PC Gamer | 2020 | да | [ссылка](https://www.pcgamer.com/hardspace-shipbreaker-is-adding-a-new-mode-with-no-time-limit) |
| Sea of Thieves and The Goonies | Game Developer | 2016 | да, часть | [ссылка](https://www.gamedeveloper.com/design/how-emotional-psychology-and-the-goonies-inspired-i-sea-of-thieves-i-) |
| The making of Faster Than Light | PocketGamer.biz | 2014 | да | [ссылка](https://www.pocketgamer.biz/feature/58956/ftw-the-making-of-faster-than-light/) |
| Barotrauma, список изменений | SteamDB | 2021 | нет, выдержка | [ссылка](https://steamdb.info/patchnotes/7889101) |
| Hitman and social science | PC Gamer | 2019 | да | [ссылка](https://www.pcgamer.com/how-the-creators-of-hitman-use-social-science-to-design-perfect-murder-playgrounds) |
| Hitman level design is spirals | Game Developer | 2017 | да | [ссылка](https://www.gamedeveloper.com/design/-i-hitman-i-dev-says-the-secret-to-expansive-level-design-is-spirals) |
| Dark Souls, Design Works | перевод на Fextralife | год книги не указан | да, части | [ссылка](https://darksouls.wiki.fextralife.com/Dark+Souls+1+-+Design+Works+Interview) |
| Upton Talks Landscaping Game Worlds | Game Developer | 2007 | да | [ссылка](https://www.gamedeveloper.com/game-platforms/post-gdc-i-rainbow-six-i-s-upton-talks-landscaping-game-worlds) |
| The Image of the Open World Game | Wellesley College | 2025 | да, часть | [ссылка](https://cs.wellesley.edu/~pmwh/mvmap/papers/open_world_elements/open_world_elements.html) |
| Level design from Disneyland, конспект | Кори Доктороу | 2009 | да | [ссылка](https://craphound.com/disneylandleveldesign.txt) |

## Журнал пополнений

| Дата | Кто | Тип | Что сделано |
| --- | --- | --- | --- |
| 2026-12-25 | аудит схем | создано | 40 фактов |
