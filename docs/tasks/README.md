# Tasks for agents (Задания агентам)

Status: index and the formats. Briefs that Alex or Claude give to an agent,
and how work is handed over. Names: `YYYY-MM-DD-topic.md`. Only open briefs live
here. A brief that is done is deleted, and its text stays in the git history;
what it decided goes to an ADR or to the plan, and what waits for someone goes to
[«Сейчас»](../checkpoints.md). A brief that other files still link to becomes a
short note marked «закрыто».

| Brief | For | Status |
| --- | --- | --- |
| [2026-12-20-mvp-specs-review.md](2026-12-20-mvp-specs-review.md) | Codex (Astra): Claude's review of the MVP specification set (#115, #116), Alex's rulings of 20 Dec and what to detail in briefs 02–13 (Russian) | open, 2026-12-20 |
| [2026-12-15-claude-takeover.md](2026-12-15-claude-takeover.md) | Claude: take over the project, roll back Codex's work, greybox stage А (Russian) | **closed**, 2026-12-22; a short note |

## How a brief is written

Alex sets the product request; he does not need to say how the code is done. The
agent decides the how, inside the vision, the rules and the decisions. A brief is
at most two pages and has these parts, in this order. A task that does not change
the game writes "none" in parts 2, 3 and 6.

1. **The product request in Alex's words.** Quote him; do not retell. Add what the
   player or Alex gets when it is done.
2. **The pillar and the scene.** The pillar of [../vision.md](../vision.md) the
   work moves, and the answer to its question. Then the scene in 3 to 5 sentences:
   what the player does by hand and what they see happen.
3. **The links to the world.** Where the thing came from, where the result goes,
   who else will notice, and by what the player sees the result: a device, a
   sound, behaviour. If nobody notices, the work is not connected yet: say so.
4. **What the agent decides,** and what goes to Alex: only what argues with the
   vision or is hard to undo.
5. **Rules and decisions that apply.** Rule codes (BODY-n, WORLD-n, EX-n) from
   [../rules/](../rules/README.md) and ADRs in force from
   [../decisions/](../decisions/README.md).
6. **Practice.** Up to three reviews (ПВ-NNN) from
   [../research/](../research/README.md), each with one to three lines of its «what
   we take» and «what we do not take». Whoever does the task reads these lines, not
   the whole review. An example is inspiration, never a spec. A new kind of thing
   also names its samples: [Samples](#samples-образцы) below. Its drawing and marks have
   [three levels](#three-levels-of-the-drawing-and-the-marks-макро-мезо-микро). A new place follows
   [its order](#a-place-grows-from-the-world-место-вырастает-из-мира), and whatever is seen passes
   [the test of the century](#it-looks-like-our-century-the-25th-вид-нашего-века).
7. **Done means.** What can be checked: the checks of `AGENTS.md`, the rule checks,
   and how Alex can check it (a page, a place on the route, what to try).
8. **Do not touch.** Files, branches and hot spots that are out of scope.
9. **If stuck.** Who answers, or that nobody does, and what to do then.

Template:

```markdown
YYYY-MM-DD · Author · Status: open

# Task: <title>

## The product request
> Alex's words.
What the player or Alex gets.

## The pillar and the scene
Pillar: … Its question: … Our answer: …
The scene: …

## The links to the world
From: … To: … Who notices: … How the player sees the result: …

## What the agent decides
You: … Alex: …

## Rules and decisions
- BODY-…, WORLD-… (why each applies). ADR ….

## Practice
- ПВ-…: we take … we do not take …
- Main sample: <link, author>: we take … sizes, or steps and time: …
- For details, two to four: <link, author>: we take …
- We avoid: … Our own: …

## Done means
- The checks of AGENTS.md and the rule checks pass.
- How Alex checks it: …

## Do not touch
- …

## If stuck
- …
```

## Samples (Образцы)

Accepted by Alex on 2026-12-24 («Супер, тогда давай берем ее. Правила.»), in the
wording of the art session. The text is kept in Russian as it was accepted.

1. Новый вид вещи начинается с одного главного образца и двух-четырёх на детали.
   Повторы и мелочи без разбора.
2. О каждом одна фраза: что берём. У главного ещё размеры, а в игре и интерфейсе
   шаги и время.
3. Две строки в конце: чего избегаем и что тут своё. Если «своё» пусто, работу не
   начинать.
4. До вида известно, что человек здесь делает, откуда смотрит и что трогает.
5. Черновик кладём рядом с главным образцом и пишем, чем он хуже. Потом показываем.

**Point 4 is part 2 of the brief,** «The pillar and the scene»
([How a brief is written](#how-a-brief-is-written)): write it there once, and add
where the person looks from.

**Where it is written:** the samples of a thing live in its brief, part 6; work that
goes without a brief of its own writes them in its plan.
[../references/](../references/README.md) lists only the examples an ADR leans on.
Other people's pictures come only as a link with the author, never as a file.

**Not proven yet:** the rule grew out of the work on the look. For gameplay and sound
it has not been tried; whoever uses it there first writes in the pull request what
helped and what did not.

**Examples.** Alex called these «абсолютно крутейшие вещи». They are older than the
rule, so they show the result and not every line of the form. They are not in `main`:
the links lead to fixed commits of the working branches.

- Three rooms of «Перевал»: [the sorting hall](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L578), [the entrance](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L649) and
  [the canteen](https://github.com/another-worlds/cascade/blob/7a99569879d6222c63709044422fc0970707af3c/docs/plans/showcase/README.md?plain=1#L691). The canteen says what is taken from its samples.
- The new city: [ПВ-050](https://github.com/another-worlds/cascade/blob/48d1a0f1fb8dd857cd4f2d5954ffc47f6a81dfdf/docs/research/2026-12-23-lorville-walking-path.md), our walk set beside Lorville's, with what we take, what
  we do not take and where ours is worse.

## A thing has a history (У вещи есть история)

Accepted by Alex on 2026-12-25. The thought is his: «у вещи есть история. То есть кем, когда она создавалась и изменялась, в чем ее цель
была или есть для конкретной ситуации. Но мне кажется, что это и есть спрос». The four points are Claude's wording, corrected by him.

1. **У вещи есть история:** кто и когда её создал, кто и как менял, если менял, какой была или есть её цель в конкретной ситуации. Эта
   цель и есть спрос. Ситуация сменилась, и спрос стал другим: запиши обе. Если просили несколько человек, запиши, в чём они не сошлись.
2. **Чертёж отвечает на эту цель:** что внутри, что по вещи течёт, с какой стороны к ней подходят. Чем ближе подходит игрок, тем подробнее.
3. **Историю видно на самой вещи.** Новая вещь вся новая. Чужие и заменённые детали есть, только если её правда чинили или переделывали.
   Сначала форма, метка последней: она говорит то, чего форма не сказала, и известно, кто её поставил и кому она помогает. За деталью
   снаружи всегда что-то стоит внутри.
4. **Чертёж ищет ошибки в том, что уже есть.** Сверь его с вещью в игре, с рисунком или с образцом и запиши, что не сходится. Пример: у
   «Вола» в игре две трубы, похожие на выхлоп, но моторы у него электрические, а на Луне нет воздуха. Значит, трубы лишние.

**Not proven yet:** tried on one thing, the hauler «Вол»: [the drawing](https://github.com/another-worlds/cascade/blob/d33c91f67e9ec684e971d976d9adaf74f3b10509/docs/design/things/ox.md), [the war and the two lives](https://github.com/another-worlds/cascade/blob/d33c91f67e9ec684e971d976d9adaf74f3b10509/docs/design/things/ox-war.md). There the
drawing argued with the truck of the game nine times, and people who had not read the request were played by models, not by players. The
reasons, and what practice says against it, are in [the audit of the idea](https://github.com/another-worlds/cascade/blob/d33c91f67e9ec684e971d976d9adaf74f3b10509/docs/design/things/idea-audit.md).

**A vehicle or a ship has one more passport:** what it tells of itself by its name, its heat and its radar echo, and what silence costs. The form and what Alex
decided: [../design/signals.md](../design/signals.md).

## A place grows from the world (Место вырастает из мира)

The order is Alex's, 25 December 2026; the explanations after the bold words are Claude's.

> «сначала делаем чертежи модели экономики, всего мира. Делаем их живыми и адекватными. Дальше берем различные срезы этого мира и превращаем их в
> историю. Исходя из реального контекста этих мест.» 22:04

> «На основе чертежа территории и ее референса и значения относительно всей системы сделать кастомизированную историю к ней на основе агентного пути
> каждого участника сцены этого региона с работой которая с ним связана. В соответствии с ней детализировать и кастомизировать окружение. Больше,
> сильно больше разметки где она нужна.» 21:13

1. **Чертёж места** на [трёх уровнях](#three-levels-of-the-drawing-and-the-marks-макро-мезо-микро): что где стоит, пути людей и грузов, на чём всё держится.
2. **Образец:** по правилам [Samples](#samples-образцы).
3. **Значение для всей системы:** что сюда приходит, что уходит, кто первым заметит, если место встанет. Числа берут из [модели мира](https://github.com/another-worlds/cascade/blob/b436b2bc/docs/world/README.md).
4. **История через путь каждого:** кто здесь есть, откуда пришёл, что делает и чья работа зависит от его работы. История берётся из того, что в мире
   случилось. Придуманная заранее годится только как вдохновение.
5. **Окружение по этой истории:** вещи стоят там, где их оставила работа. Одинаковых панелей везде нет, Лёша назвал это «Копипаст ощущение».
6. **Метки** последними, на тех же [трёх уровнях](#three-levels-of-the-drawing-and-the-marks-макро-мезо-микро). Их много там, где они кому-то нужны, и у каждой известно, кто её читает.

**Not proven yet:** tried on [«Поперечная»](https://github.com/another-worlds/cascade/blob/7e4147cf843e1c1fd411513c9e295697352ce8b0/docs/design/main-station/places.md) of the station and on the doors and the market of the city, on sheets only. No place made in this order
stands in the game.

## Three levels of the drawing and the marks (Макро, мезо, микро)

The three levels, and that they run from a part to a city, are Alex's; the table and the points below it are Claude's wording.

> «Идея была в том, чтобы совместить микро-мезо-макро уровни соответствующими стандартами реальных операций, достигнув уровня разметки на деталях-оружии-кораблях-ангарах/площадях-станциях-городах естественным способом, то есть исходя из планировки. То что я упомянул - примеры.» 24 December 2026, 07:26

Then of the station:

> «конкретно упоминай микро, мезо и макро уровни разметки, исходя из функционала и задачи» 25 December 2026, 11:00

> «Хочу также больше микро, мезо разметки и макроразметки.» 25 December 2026, 15:55

The day before he turned down the first frames of the stations: «Нету мезо и микросхематики. Видно, что это как будто широкими мазками нарисованная макросхема».

| Уровень | Чертёж показывает | Кто читает метку | Что он делает иначе |
| --- | --- | --- | --- |
| **Макро:** место целиком, вещь издалека | куда что идёт, откуда берётся, на какие части делится | пилот или водитель издалека, диспетчер | выбирает, куда лететь или ехать |
| **Мезо:** участок, двор, зал, борт вещи | пути людей, машин и груза, очередь, где что стыкуется | пилот у ворот, водитель тягача, человек, который идёт через зал | встаёт на своё место, ждёт, объезжает |
| **Микро:** рабочее место, узел под рукой | что внутри, что к чему подключено, до чего дотянется рука | тот, кто чинит, грузит, открывает | берётся за нужное и не трогает опасное |

1. **Сделаны все три.** Одна макросхема это набросок, одни мелочи это свалка деталей.
2. **У каждой метки есть читатель и действие.** Никто не сделает иначе, значит, метки нет.
3. **Имя у места одно** на всех расстояниях: крупно издалека, мелко у руки.
4. **Уровни сходятся.** Место внизу это точка на чертеже выше, вес и число мест складываются. Подвинули вещь, и метка ушла с ней.

**Examples,** in working branches: [the marks of «Ворота»](https://github.com/another-worlds/cascade/blob/0a6b3c9a49ebea1b5c97a148e9fa372c4061ec59/docs/design/main-station/marks.md), every one with its reader and what he does; [the services of the station on three levels](https://github.com/another-worlds/cascade/blob/0a6b3c9a49ebea1b5c97a148e9fa372c4061ec59/docs/design/main-station/services.md);
[how the levels nest for a thing, a ship and a city](https://github.com/another-worlds/cascade/blob/6211140e00d8e9fb94581c263c0b44eec3e114b1/docs/design/blueprint/language.md#как-уровни-вкладываются), a draft.

## It looks like our century, the 25th (Вид нашего века)

Alex said it of several works. On 25 December, of a truck and suits: «Мне кажется, что не хватает сайфайного лука.» On 26 December, of the mine
«Рудный-7», which he liked as a whole: «То есть сайфай не чувствуется от слова совсем. Это вполне может быть пещера из 19 века.» The points are Claude's wording.

1. **Век видно по форме,** а не по табличке и не по костюму. Проба: вещь чёрным силуэтом. Спутал её с земной, и деталями уже не поможешь.
2. **Физика не оправдывает земной вид.** Объяснил, почему вещь выглядит по-земному, значит, ищи другую форму для того же дела. Пример: в пещере
   «Рудного-7» стенам нечего держать, и дома сделали из реек и ткани. Объяснение верное, а вышел старый рудник.
3. **Восемь признаков** помогают найти форму. Они сняты с техники, скафандров и площадки Star Citizen, все сразу не обязательны:
   тёмный скелет, на нём цветные панцири со щелью; срезанные углы и кромка в две ступени; пустоты в силуэте; свет полосой или щелью, а не круглой
   лампой; внутрь видно, там тепло и человек за делом; неровность по делу; разбитое показывает устройство; вдали виден мир. Образцы и земные
   привычки вместо каждого признака: [страница арта](https://github.com/another-worlds/cascade/blob/cfa68cf74fa9382ace1a9971b73016587d410a96/docs/design/moon-by-demand/form.md#восемь-признаков).
4. **Настоящая форма вместо нарисованной.** Кромки и дырки сделаны геометрией, грязь и потёртости картинкой не рисуем: «Текстуры на Лоу роли
   смотрятся всегда крайне дешево» (Лёша, 25 декабря).
5. **Проверка на черновике,** до чистовой работы. Помощник, который этого не строил, видит черновой кадр рядом с двумя принятыми, [«Обозом»](https://github.com/another-worlds/cascade/blob/cfa68cf74fa9382ace1a9971b73016587d410a96/docs/design/moon-by-demand/look/post-haul.jpg) и
   [«Поперечной»](https://github.com/another-worlds/cascade/blob/7e4147cf843e1c1fd411513c9e295697352ce8b0/docs/design/main-station/rush-cross.jpg), и не знает, где чей. Вопросы: какой это век и что его выдаёт; зачем это место; обжито ли оно и на чём держится;
   что хуже всего. Назвал прошлый век, не понял зачем или видит пустоту: меняй форму, а не детали.

**Not proven yet:** two helpers judged five frames blind and agreed with Alex's words 8 times of 8, but the frames were few and the questions were written after his remarks.

## Handing work over

Claude and Codex must be able to pick up each other's work from a clean
session. When a task stops before it is merged, leave in its pull request:

- **Goal and limits:** what the player or Alex gets, what is out of scope.
- **State:** the branch, the last commit that passed the checks, what is
  unfinished.
- **Basis:** the rules, ADRs, tests and Alex's words the work rests on.
- **Evidence:** what was run and where, what was not checked and why.
- **Next:** the next check to run, the open risk, who decides what is left.
