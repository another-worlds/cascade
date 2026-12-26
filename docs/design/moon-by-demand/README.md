# The Moon by its demand (Луна по спросу)

Status: draft by Claude (the art session), 2026-12-25. Alex asked for samples of roads, works, vehicles and weapons drawn from
real demand; he has not read this page. Nothing is built in the game. The brief is
[2026-12-25-samples-by-demand.md](../../tasks/2026-12-25-samples-by-demand.md).

| Document | What it is |
| --- | --- |
| this page | the demand of the district and what comes out of it for the four families |
| [road.md](road.md) | the first family: the ore road and the post «17», sixth draft |
| [train.md](train.md) | the second family: the ore train «Обоз», Alex likes it; the visor is off, the cab is new |
| [haul.md](haul.md) | the long «Обоз»: the same train with a room to live in, and the driver's break in it; Alex took its form |
| [gorn.md](gorn.md) | the third family: the receiving yard of «Горн», where slag becomes tiles for the roads, first draft |
| [series.md](series.md) | **five sheets that show one another:** the box «Ток», the «Обоз», the mine, the whole base, the base and the station; each with its own history |
| [rudny.md](rudny.md) | the main outpost, second version: the town «Подвес» hung in a sealed cave of lava under the yard of the mine «Рудный-7»; 29 rooms, nine caves, five stages of its own, what goes in and out and who pays |
| [rudny-people.md](rudny-people.md) | twenty people of the mine for the model of the world: work, need, debt, one decision each; who owes whom |
| [rudny-yard.md](rudny-yard.md) | the yard above it, from the first version: the headframe, the command module, the people in the picture, the tag no. 11 |
| [arms.md](arms.md) | the rifle «Попутчик» as a model: nine parts that move, the sight, the armoury of the post «Кордон» |
| [rudny-look.md](rudny-look.md) | why «Рудный-7» looked like the nineteenth century, the new look of the town, the lift «Диск», the yard grown to the edge of the crater, the marks; [rudny-top.svg](rudny-top.svg) is its plan |
| [rudny-bubble.md](rudny-bubble.md) | the cave «Пузырь» as a working place: the store on twelve legs, the wheel of cassettes, who holds it |
| [rudny-dangers.md](rudny-dangers.md) | workings that open and fall in by themselves, and a sheet of dangers: the sign before, what the hand does, what it costs |
| [rudny-around.md](rudny-around.md) | nine small places round the mine, each explains something in it; [rudny-around.svg](rudny-around.svg) is their map, by [around_map.py](around_map.py) |
| [rudny-fixed.md](rudny-fixed.md) | what does not change in «Рудный-7» while its look is made anew: the cave, the shaft, the streets, in metres of the game; [rudny-plan.json](rudny-plan.json) is the same for a script |
| [marks.md](marks.md) | marks by danger and need, screens that work, the modules by X-ray and taken apart |
| [method.md](method.md) | how the «Обоз» was made, step by step, for a session that was not there: the silhouette, what is worth its triangles, the budget, the check before showing |
| [form.md](form.md) | what makes a thing science fiction: eight marks, the test by a black shape, the quality one can play in and what a browser carries, what stands far away |
| [look/](look/README.md) | our own draft pictures |

Scripts: [demand.py](demand.py) counts the flows, [schemes.py](schemes.py) draws the sheets, [make_post17.py](make_post17.py) builds the scenes from
[parts.py](parts.py), [people.py](people.py), [soil.py](soil.py), [train.py](train.py),
[haul.py](haul.py), [wreck.py](wreck.py) and [far.py](far.py); [study.py](study.py) shows one thing alone and its black shape, [finish.py](finish.py) adds the glow of a
lens, [label_stages.py](label_stages.py) writes the names on the drawings; [ink.py](ink.py) draws the marks and the screens, [fittings.py](fittings.py) the small
working parts, [ox.py](ox.py) lays marks on the «Вол», [modules.py](modules.py) lists the modules, [xray.py](xray.py) and
[label_modules.py](label_modules.py) show them; [gorn.py](gorn.py) builds the yard, [borrow.py](borrow.py) lends it the builders of the post; [rudny.py](rudny.py), [rudny_room.py](rudny_room.py), [label_rudny.py](label_rudny.py) and [rudny_map.py](rudny_map.py) make the yard of the mine; [rudny_top.py](rudny_top.py), [town_top.py](town_top.py), [top_plan.py](top_plan.py), [label_top.py](label_top.py) and [rudny_plan.py](rudny_plan.py) make its new top and the plan for the game, [rudny-yard.json](rudny-yard.json) keeps the game's boxes they are checked against; [town.py](town.py), [town_kit.py](town_kit.py), [caves.py](caves.py) with [cave_bubble.py](cave_bubble.py), [cave_things.py](cave_things.py) and [cave_short.py](cave_short.py), [label_bubble.py](label_bubble.py), [label_short.py](label_short.py), [town_rooms.py](town_rooms.py), [town_bar.py](town_bar.py), [town_data.py](town_data.py), [town_plan.py](town_plan.py), [caves.py](caves.py), [town_people.py](town_people.py) and [label_town.py](label_town.py) make the town under it; [series.py](series.py) and [label_series.py](label_series.py) make the five sheets; [arms.py](arms.py), [arms_rack.py](arms_rack.py), [arms_ink.py](arms_ink.py) and [label_arms.py](label_arms.py) make the rifle;
[cabin.py](cabin.py) is the cab of both trains, [soft.py](soft.py) the pads, belts and chairs, [body.py](body.py) a man with a face, ten fingers and clothes that fall as cloth, from the open
data that [make_body.py](make_body.py) reads; [bench/](bench/README.md) carries a train to a test page and counts the milliseconds.

---

Метки: **[данные]** записано в ядре игры, **[счёт]** посчитано из этих данных, **[ист]** есть источник, **[догадка]** решил Клод.

## Спрос

![Что везут дороги округа](road-macro.svg)

Считали при полной мощности: «Рудный-7» освобождён, все цеха работают. Данные ядра взяты из ветки геймплея
(`mvp-region.json`, `7c904abd`).

| Что вышло | Откуда | Что из этого следует |
| --- | --- | --- |
| По Рудной дороге едет 100 тонн в час, это треть всех перевозок округа. Объезда нет, на ней нападают | [счёт] | первая дорога, и к ней первая машина |
| «Горн» берёт 94 тонны руды в час, отдаёт 49 тонн металла. Остальные 45 тонн это шлак: у печей стоит его куча, никто её не вывозит | [данные], [счёт] | из шлака льют плиты для дорог, их надо делать и возить |
| Разбитый грузовик через 8 минут возвращается сам, целым. Это спорит с правилом WORLD-2 (ничего не прыгает), о чём сказано и в ADR 0060 | [данные] | нужен тягач, который его привезёт |
| Дорог 35 километров, вне дороги машина держится хуже. Дороги никто не чинит | [данные] | нужен дорожник |
| На «Леднике» добывают 84 тонны льда в час. На карьере стоят одна установка и два человека | [данные] | нужна карьерная машина |
| 489 человек живут в одиннадцати местах, но кто куда ездит на смену, не записано | [данные] | вахтовку спрос пока не доказывает |

**Не сходится, это к геймплею:** ящик льда весит 700 кг, а ящик воды, который из него выходит, 800 кг. На «Леднике» так
появляется около 10 тонн в час из ничего. У «Севера» наоборот: около 60 тонн в час входит и нигде не выходит, стружка и обрезь
не записаны.

## Как росла база

Лёша, 25 декабря: «учтет историю развития лунной базы и какие элементы строились первыми, вторыми и третьими […] тогда мы можем
объяснить некую неоптимальность в системе».

![Как росла база](growth.svg)

Четыре очереди предложил агент, Лёша их принял 25 декабря («3, да», ответ на третий вопрос шестого черновика). Опора в принятом [лоре](../vision/world.md): стандарт модулей ввели во время войны. Значит, всё, что
старше войны, ни к чему не подходит, и на стыке стоит переходник. Сколько лет прошло, лор не решил, поэтому лет нет и здесь.

**У места могут быть свои эпохи.** Лёша, 26 декабря: «не обязательно первые война, мир сейчас […]. Там должна быть именно история […] исходя из контекста
определенного места». Первый пример [«Рудный-7»](rudny.md#история-места): дыра, ствол, воздух, город, осада. Четыре цвета и время под ними остаются общими, чтобы чертежи читались
вместе; пятый, фиолетовый, у рудника свой.

**Как этим пользоваться.** У каждой новой вещи сначала очередь, потом вид. И у каждого нового места или машины свой чертёж сверху, где
цвет показывает очередь: такой чертёж поста Лёше понравился больше всего.

| Очередь | Как узнать на глаз |
| --- | --- |
| **1. Первые** | обломки их корабля: вырванная обшивка, рёбра, светлый обгоревший металл; наполовину засыпано |
| **2. Война** | стандартные ячейки, белое с армейским зелёным, тонкие полевые мачты, плиты наспех |
| **3. Мир** | белые и рыжие панцири на тёмном скелете, всё висит под хребтами: радио, зарядка, «Обоз» |
| **4. Сейчас** | чужие плиты, щиты, переходники, чёрное стекло шлака, заплаты |

## Четыре семейства

Берём по одному. Всё в таблицах предложение агента, Лёша не выбирал.

### 1. Дороги: Рудная, от «Горна» до «Рудного-7»

Разобрана целиком: [road.md](road.md). Остальные дороги берут от неё вал, мачты и пост, а ширину, плиту и очередь каждая считает
от своего груза и своего времени.

### 2. Новая техника

| Машина | Спрос | Что в ней своё |
| --- | --- | --- |
| **[Рудный состав «Обоз»](train.md):** тягач и четыре бункера, черновик готов | 15 гружёных «Волов» в час заменяют четыре состава. Он той же ширины, 2,8 м, поэтому дорогу расширять не надо | ток и тормоза идут по проводке через сцепки: перебили кабель, хвост встал |
| **Тягач с мастерской** | нападают раз в 8–10 минут, а ремонтник сейчас приезжает на легковом «Сурке» | кран, лебёдка, запасные узлы и бухты проводки на борту |
| **Дорожник** | 35 километров дорог, плиты из шлака | сам кладёт плиту за плитой, за ним остаётся новая чёрная полоса |
| **Ледоруб** для карьера «Ледника» | 84 тонны льда в час | работает на краю уступа, рядом стоят люди |

Первым беру рудный состав: он ходит по первой дороге и задаёт ворота первому цеху. Узлы каждой машины ложатся в отсеки кузова
([ADR 0102](https://github.com/another-worlds/cascade/blob/claude/2026-12-24-node-look/docs/decisions/0102-a-machine-lies-in-a-bay-of-the-body.md)),
проводка рисуется сразу, а не потом. Урон по узлам считает геймплей: от меня места узлов, толщина борта и путь кабелей.

### 3. Цеха

| Цех | Спрос | Что в нём своё |
| --- | --- | --- |
| **[Приёмный двор «Горна»](gorn.md),** черновик готов | 94 тонны руды в час приходят, 49 тонн металла и 45 тонн шлака уходят | состав проезжает насквозь и сыплет руду в щель под собой, не останавливаясь |
| **Литьё плит** там же | 45 тонн шлака в час | раскалённая полоса плит остывает под открытым небом, её видно с дороги |
| **Прессовый зал «Севера»** | около 72 тонн в час приходит, 12 уходит вещами | обрезь видна и куда-то едет |

Первым беру приёмный двор. «Колесо» сейчас ведёт геймплей, его не трогаю.

### 4. Новое оружие

Спрос здесь это бои на дорогах. Стреляют с сотен метров, по людям и по машинам. Снаряд у солдат сейчас летит 260–300 м/с, у башен
320–380, у винтовки 620 [данные]. На 300 метрах он идёт целую секунду, и «Вол» за это время проезжает 20 метров. При 800 м/с
останется 7,5 метра [счёт].

| Оружие | Кому нужно | Откуда задержка, и её видно |
| --- | --- | --- |
| **Автомат,** около 650 выстрелов в минуту, около 800 м/с | патрулю «Кордона», 26 человек | смена магазина, сброс затвора с задержки, взгляд на остаток патронов |
| **Винтовка с ручным затвором,** около 950 м/с | тому, кто бьёт машине в узел через борт | затвор после каждого выстрела, гильза вылетает |
| **Помповое ружьё** | шлюзы и коридоры | цевьё на себя и вперёд, патроны по одному |
| **Станковый пулемёт** на «Рысь» и состав | охране груза: у нынешних башен 190–300 выстрелов в минуту | лента и смена горячего ствола |

Скорости и темп взяты из слов Лёши, как их записала сессия геймплея. Стрельбу считает геймплей, от меня вид, движения и места
деталей. Звук отдельно: образцов для него ещё нет.

## Порядок

1. Рудная дорога и пост «17»: вид Лёше нравится, шестой черновик он посмотрел, замечаний к нему не было.
2. Рудный состав «Обоз»: вид Лёше нравится.
3. Дальний «Обоз» с жилой секцией, разметка, экраны и рентген модулей: Лёша попросил убрать крылья и козырёк, поднять качество и
   полигоны, убрать текстуры. Лёша принял форму в 23:32, основной стала облегчённая версия. [Способ](method.md) берём на вооружение.
4. Тем же способом пост «17», двор «Горна» и звенья состава, у каждого своя конструкция.
5. Приёмный двор «Горна» с литьём плит: первый черновик, ждёт взгляда.
6. Рудник [«Рудный-7»](rudny.md), главный аванпост. Первую версию Лёша отклонил: мало и просто. Вторую, город в пещере под двором, он посмотрел в 03:38:
   рудник и схема понравились, вид, вход и пустой верх нет. [Новый вид](rudny-look.md) ждёт взгляда.
7. Автомат [«Попутчик»](arms.md): первая модель по листам сессии схем, ждёт взгляда. Потом винтовка.

Каждую вещь показываю отдельно, не дожидаясь остальных.
