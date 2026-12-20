# Cascade: текущее видение игры по репозиторию (срез 2026-12-14, 19:21 UTC)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/review/notes/2026-12-14-vision-repo.md`. The project review of 14 December: findings, solutions, the plan, the vision analysis, and working notes. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Cascade: текущее видение игры по репозиторию (срез 2026-12-14, 19:21 UTC) (полный текст)

Только чтение. Репозиторий another-worlds/cascade, все ветки получены `git fetch` в 2026-12-14 ~19:30 UTC. Текст из репозитория, коммитов и PR приведён как данные.

## 0. Что нового в репозитории

- **Один новый коммит после 1084713** на `codex/hangar-architecture`:
  `2145425` · Codex <codex@openai.com> · 2026-12-14 19:21:14 UTC (00:21 по Алматы, 15 дек) · «Keep B-12 repair simple and make inspection optional» · файлы `docs/design/hangar-and-orbital-hub.md` (+28/−3), `docs/design/hangar-engine-storyboard.md` (+16). Это запись нового решения владельца по ремонту в Б-12 (см. § 2.4). Описание PR #10 про этот коммит не обновлено (там всё ещё «Коммит `1bc0131`»).
- **Новых PR нет** (последний — #10). Новых веток нет. Другие ветки после 1084713 не менялись.
- **Комментарии владельца в PR: нет ни одного собственного.** Единственный комментарий с аккаунта another-worlds (PR #2, 2026-12-12 18:16 UTC) прямо подписан как «Ревью от Claude (Лёша попросил меня…)». В PR #6–#10 нет ни обсуждений, ни ревью; в #1 и #3 только бот Codex Review.
- Ветка `codex/hangar-architecture` — надмножество всех открытых веток Codex (#3 → #6 → #7 → #8 → #9 → #10 стопкой). Вне её только `c27b815` (PR #4, отдельные страницы, заменён ADR 0021) и `web-build` (сборка бота для main).

### Состояние PR

| PR | Ветка | Голова | Статус | Последнее обновление (UTC) |
| --- | --- | --- | --- | --- |
| #10 Ангар и станция-город — аудит и раскадровка | codex/hangar-architecture | 2145425 | open, база codex/day-one-learning | 2026-12-14 19:21 |
| #9 Справка по Escape и правила PLAY | codex/day-one-learning | 5db02c8 | open, база #8 | 14:16 |
| #8 Локальный отладчик «Первого дня» | codex/greybox-debugger | 9a15a6d | open, база #7 | 13:25 |
| #7 Грейбокс Б (бой) | codex/greybox-stage-b | a4c83f6 | open, база #6 | 12:02 |
| #6 Грейбокс А (без боя) | codex/greybox-stage-a | 1e48e7f | open, база #3 | 12:02 |
| #5 Документы в репозитории (Claude) | claude/2026-12-14-docs-map | 50bebca | merged → main d376da1 | 11:11 |
| #4 Связанные страницы ангара | codex/hangar-sandboxes | c27b815 | open, фактически заменён ADR 0021 | 2026-12-13 02:42 |
| #3 Ядро мастерской | codex/workshop-core | dafaa34 | open | 2026-12-13 02:35 |
| #1, #2 | — | — | closed/merged | 12-10, 12-12 |

Коммиты стопки после main (UTC): dafaa34 (12-13 02:33, автор another-worlds, но это работа Codex из PR #3) · dcdc007 merge main (12-14 11:23, «Алексей Егоршев») · 1e48e7f A (11:44) · b07ecab Б бой (11:57) · a4c83f6 (12:00) · 9a15a6d отладчик (13:24) · 5db02c8 PLAY и справка (14:15) · 1bc0131 ангар, ADR 0024–0025 (15:19) · 1084713 кадры раскадровки (16:11) · **2145425 ремонт Б-12 (19:21)**.

## 1. Источники

Самая новая версия каждого документа — на `codex/hangar-architecture` @ 2145425, если не сказано иное. «main» — последний коммит файла на main (d376da1).

| Файл | Ветка / sha последней правки | Автор | Дата (UTC) | На main |
| --- | --- | --- | --- | --- |
| docs/design/hangar-and-orbital-hub.md | hangar-architecture / 2145425 | Codex | 12-14 19:21 | нет |
| docs/design/hangar-engine-storyboard.md | hangar-architecture / 2145425 (кадры 1084713) | Codex | 12-14 19:21 | нет |
| docs/decisions/0024-hangar-actions-and-assembly.md | 1bc0131 | Codex | 12-14 15:19 | нет |
| docs/decisions/0025-city-scale-location-frames.md | 1bc0131 | Codex | 12-14 15:19 | нет |
| docs/research/2026-12-14-hangar-architecture-audit.md | 1bc0131 | Codex | 12-14 15:19 | нет |
| docs/design/first-day-learning.md | 1bc0131 | Codex | 12-14 15:19 | нет |
| docs/README.md (карта) | 1bc0131 | Codex | 12-14 15:19 | 50bebca (Claude) |
| CODEX.md | 1bc0131 | Codex | 12-14 15:19 | cb71e12 |
| docs/vision.md | 5db02c8 | Codex (правка статуса) | 12-14 14:15 | 83d7202 (Claude) |
| docs/rules/playability.md (PLAY) | 5db02c8 | Codex | 12-14 14:15 | нет |
| docs/rules/README.md | 5db02c8 | Codex | 12-14 14:15 | 5e2953f (Claude) |
| docs/decisions/0023-playability-evidence.md | 5db02c8 | Codex | 12-14 14:15 | нет |
| docs/plans/greybox-end.md | 5db02c8 | Codex (заметка) поверх Claude | 12-14 14:15 | 50bebca |
| AGENTS.md | 5db02c8 | Codex | 12-14 14:15 | 5e2953f |
| docs/tasks/README.md | 5db02c8 | Codex | 12-14 14:15 | 50bebca |
| docs/decisions/0022-combat-on-the-day-one-route.md | b07ecab | Codex | 12-14 11:57 | нет |
| docs/decisions/0021-day-one-seamless-route.md | 1e48e7f | Codex | 12-14 11:44 | нет |
| docs/decisions/0017-workshop-inventory.md | dafaa34 | Codex (под аккаунтом another-worlds) | 12-13 02:33 | нет |
| docs/tasks/2026-12-14-codex-stage-a.md, -stage-b.md | 50bebca (одинаково на main) | Claude | 12-14 11:10 | да |
| docs/rules/body.md, world.md, examples/* | 83d7202 (одинаково) | Claude | 12-14 10:56 | да |
| docs/rules/depth.md, design/module-depth.md, lore/standard-modules.md | 5e2953f (одинаково) | Claude | 12-14 11:08 | да |
| docs/decisions/0019, 0020 | 5e2953f / 83d7202 | Claude | 12-14 | да |
| docs/tasks/2026-12-12-codex-overnight.md | 83d7202 | Claude (бриф утверждён Лёшей) | 12-14 10:56 | да |
| docs/plans/backlog.md, checkpoints.md, glossary.md, README.md, research/2026-12-12-ideas.md | 83d7202 | Claude | 12-14 10:56 | да |
| PR #6–#10, описания | — | Codex (от аккаунта another-worlds) | 12-14 | — |
| PR #5, описание | — | Claude | 12-14 10:57 | — |

## 2. Текущее видение по темам

Метки происхождения:
**(i)** слова владельца (дословная цитата в документе или PR; собственных комментариев владельца в PR нет, поэтому все (i) — это цитаты, приведённые агентом);
**(ii)** формулировка Codex, заявленная как отражение решения владельца;
**(iii)** более старый текст Claude (в т. ч. пересказ решений владельца Claude-ом).

### 2.1 Жанр и масштаб

- «A first-person MMO in a living interstellar civilization of the 25th century» — AGENTS.md (main и ветка), vision.md. **(iii)**. На ветке vision.md получил статус «historical summary, revision requested by Alex, 2026-12-14» **(ii)**, но формулировка жанра в AGENTS.md осталась.
- Игрок появляется «в середине» каскада, в безопасном городе молодой системы, идёт вниз (в детали) или вверх (экономика и политика) — vision.md **(iii)**, теперь помечено историческим.
- Прототип фактически однопользовательский: «This is a single-player exercise, with no cover simulation or network authority» (ADR 0022), «The single-player slice can use the one existing actor… multiplayer authority needs a separate implementation» (ADR 0024) **(ii, техническое решение Codex)**. CODEX.md: «Сетевой масштаб ещё предстоит доказать… Серверный план по его просьбе отложен» **(ii)**.
- Масштаб с первого дня и тесты под нагрузкой — принцип Лёши в ADR 0009 **(iii)**; «no separate 2D game. The 3D game is the main project» (ADR 0009, решение Alex 11 дек) **(iii)**.

### 2.2 Основные правила (BODY, WORLD, PLAY, DEPTH)

- BODY и WORLD приняты владельцем 2026-12-14 («accepted by Alex», rules/README, ADR 0020) **(iii)**; текст правил — Claude, принятие — слово владельца. ADR 0020 передаёт просьбу владельца «so that there are no mistakes about the vision behind them» (пересказ по-английски, **iii**).
  - BODY-1 камера всегда в глазах тела; BODY-2 любое изменение мира делает тело или инструмент; BODY-3 у каждого интерфейса есть носитель в мире или на теле.
  - WORLD-1 без загрузочных экранов («travel hides it»); WORLD-2 «Accelerate as much as you like; never teleport»; WORLD-3 мир не на паузе; WORLD-4 один мир, одна система координат, реальный масштаб.
  - Исключения EX-1…EX-4; смерть — «waking in a new body».
- **PLAY-1…4 (новое, ветка):** «Players can discover actions and understand outcomes» — урок и восстановление, находимая справка, визуальный язык, доказательства (скрипт и наблюдение новичка отдельно). Статус «proposed» **(ii)**: «Author: Codex, from Alex's request to turn tutorial and visual reviews into permanent rules». Основание (i) в PR #9: «Чтобы вот эти вот обсуждения… мы это вывели в постоянные правила … проверяй все системы, желательно вообще скриптами на интуитивность и визуальную comprehensiveness».
- DEPTH-1…3 — «frozen draft» до игры трёх слоёв в Б-12 **(iii)**. Новое решение по Б-12 (§ 2.4) сужает рутину и фактически влияет на DEPTH, хотя DEPTH формально не тронут.
- Модульность и разборка: «Everything is built from standard modules with standard connectors, so any object comes apart into parts» (vision.md **iii**, историческое); лор стандарта (спасение, совместимость, «пломба») — frozen **(iii)**. В новых документах Codex: «readable disassembly», «recognizable assemblies» **(ii)**.
- Каскад уровней (три оси: вещи, места, люди и власть; свёртка/развёртка с сохранением запасов) — vision.md, glossary, README **(iii)**; CODEX.md § 4 повторяет со ссылкой «Лёша, 12 декабря. Один из механизмов скачка масштаба — агрегация симуляции» **(ii)**.

### 2.3 Демо / конец грейбокса

- **Текущее (план, active):** два этапа. Бриф Claude цитирует владельца **(i)**: «Давай ему просто дадим, как мы планировали, прототип А и прототип Б, то есть без боя и с боем» (Лёша, 14 декабря).
  - А: хаб → лифт → метро → космопорт → Б-12 (ремонт питания, замена ротора, замер тяги, покупка, погрузка) → взлёт → ST-400 (пешком, грузовой лифт 480 кг) → обратно в Б-12 (PR #6, ADR 0021) **(ii реализация, iii план)**.
  - Б: поверх А — ST-400 → аванпост, бой от первого лица с дозорным, лут в рюкзак, засада перехватчика на обратном пути, манипулятор приносит ротор, ремонт и установка в Б-12 меняют разгон (PR #7, ADR 0022) **(ii)**.
  - «Alex's vision of the end ("the whole overnight plan")» = «connected systems playable» (greybox-end, **iii** с короткой цитатой владельца).
  - Критерии выхода: BODY/WORLD автопроверками на маршруте, бюджет кадра на компьютере Лёши и телефоне («numbers to set»), новичок проходит без подсказок, масса сохраняется **(iii)**.
- **Следующий фокус (новое):** ангар как промежуточный хаб. «Alex chose the hangar as an intermediate hub with personal and cargo access, basic tools and readable disassembly» (hangar-and-orbital-hub, «direction accepted by Alex») **(ii)**. Петля ангара: войти, прочитать состояние корабля и отсека, личное снаряжение, выбрать операцию, подготовить груз, улететь; при возврате выгрузить. «Show and validate the round trip before adding more equipment or districts» **(ii)**.
- first-day-learning: «Alex selected the hangar as the intermediate hub and starting point for the next design pass»; доставка Б-12 → ST-400 — «candidate», «a hypothesis»; «The initial scene, role, economic consequence and place of combat are creative decisions for Alex» **(ii)**. То есть стартовая сцена и первая мотивация не решены.
- Старое демо (пробуждение в клинике, очиститель воды 94→98 %, взгляд вверх до сети прыжков, патруль и лицензия, пороги плейтеста 4 из 5) — vision.md, теперь «Historical demo proposal» **(iii, помечено ii)**.

### 2.4 Ремонт в Б-12 (решение от 15 дек по Алматы — новейшее)

hangar-and-orbital-hub.md, раздел «B-12 repair scope (Уточнение по ремонту)», и storyboard «Следующая съёмка Б-12»:
- «Decision by Alex, 2026-12-15. Design and acceptance notes by Codex.» / «Решение Лёши от 15 декабря 2026 года. Постановка кадров и критерии — Codex.» **(ii)**.
- «Alex uses Star Citizen as a ceiling for the complexity of the routine in B-12.» **(ii)** — самое близкое к словам владельца, но без кавычек.
- Штатный ремонт: прочитать индикатор отказа, заменить доступный узел, проверить готовность — «one short job». «Opening the failed unit for inspection is optional.» **(ii)**
- Осмотр по желанию: на том же верстаке открыть крышку, увидеть «one layer of parts in place», закрыть и вернуться к рутине **(ii)**.
- Пример треснувшего картриджа с асимметричным профилем — явно «Visual example proposed by Codex» (не решение владельца).
- Граница: Б-12 = замена, осмотр, базовая проверка; станционный стенд нужен только сверх этого (замер под нагрузкой) **(ii)**.

### 2.5 Бой

- Старое: «Combat and other star systems are not in the prototype; they stay a final shot marked vision» (vision.md, теперь «Historical prototype scope») **(iii)**.
- Новое: бой в этапе Б по слову владельца (i, цитата выше). Реализация: короткие бои с неподвижными противниками, мгновенные импульсы с ограничением дистанции, урон как «strain» рамы, лут = содержимое контейнеров противника, поражение = потеря сознания и новое тело (EX-4) — ADR 0022, PR #7 **(ii, собственный выбор Codex: «Я выбрал короткие бои…»)**.
- Требование «никакой отдельной таблицы урона; разница следует из модулей» — бриф Б **(iii)**, из видения Лёши в overnight-брифе.
- Корабельный бой: засада удерживает корабль в точке маршрута, бой стационарный **(ii)**. Свободный полёт и баллистика — вне грейбокса.

### 2.6 Путешествия: квантовый прыжок, ангар, станция, планета

- Квантовый прыжок как «acceleration, and while it runs the destination loads» (greybox-end, world examples) **(iii)**; шаги 7–8 overnight-брифа (зум карты от кабины до системы, квантовый прыжок, стыковка) — идеи Лёши «для вдохновения» **(iii)**.
- Реализация: «assisted corridor» между двумя причалами, «fictional boosted acceleration… the flight is not an orbital mechanics model», корабль останавливается на смене направления, станция строится по расстоянию во время перелёта (ADR 0021) **(ii)**. Карты-зума нет.
- Станция-город: «Applies Alex's direction for a city-scale station, coherent planet and stable facades» (ADR 0025) **(ii)**. Кольцо ST-400 (радиус 30 км) сохранить, дать один доступный район со службой, остальные — ориентиры **(ii)**. Аудит нашёл разрыв ~469 м между причалом и кольцом и смещение ~0,94 м площадки под сферу **(ii, расчёт)**.
- Одна планета: орбита, спуск, посадка с одним датумом **(ii)**.
- Ангар: личный шкафчик и терминал (удалённые предметы видны, но переносятся руками или видимым исполнителем), верстак, грузовая площадка с ассистированным носителем, кабина **(ii)**.

### 2.7 Экономика и политика

- Новых документов нет. Всё — старое: мир генерирует работу; репутация от реальных последствий; влияние идёт вверх через агрегаты медленно (vision.md **iii**, историческое). Узлы прыжков создают географию, города, пошлины и пиратов **(iii)**.
- Рынок с инерцией, перевозки, высшие акторы (ADR 0008, checkpoint 3.5 done) **(iii)**.
- Идеи 12 дек: игра знания через сенсоры и метки доверия, «беззаконие как равновесие», разные стартовые миры по правилам, а не декорациям — research, архив **(iii)**.
- В прототипе экономика сведена к покупке на прилавке и грузу; «A paid delivery with a visible recipient update… are design proposals» (first-day-learning) **(ii)**. CODEX.md: «Лира, страховка, суда и условия поставок были локальными допущениями» — не переносить в требования **(ii)**.

### 2.8 Интерфейс: визор, PLAY, справка

- Визор/проекция на сетчатке — только пример к BODY-3 («Example, not a spec») **(iii)**. В новых документах визор упоминается как один из носителей инструкций (first-day-learning) **(ii)**.
- Справка: Escape и «Управление» открывают справку с текущей задачей; системное меню по EX-1, мир не встаёт на паузу (WORLD-3) — PR #9, ADR 0023 **(ii)**.
- Визуальный язык по дистанциям (вход, на длине руки, у прибора, в движении), цвет только в паре с формой/надписью — first-day-learning, PLAY-3 **(ii)**.
- CODEX.md § 5: «Лёша, 12 декабря. На каждом масштабе нужна глубина игры, для которой это главное занятие»; ориентиры X4, XCOM, Avorion; Spore — антипример; «Лёша не принял прототипы с семью масштабами и девятью режимами как модель интерфейса» **(ii)**.

### 2.9 Архитектура

- Мир живёт в ядре (Rust), движок только рисует; сохраняемые величины целые, позиции 64-битные float; каждое изменение — факт (ADR 0001–0005) **(iii, приняты)**.
- Грейбокс в браузере на Three.js + WASM (ADR 0010, просьба Alex 11 дек) **(iii)**; Godot отложен.
- Новое: один писатель и стабильные идентичности предметов; права и возможности явные; переносы в процессе — часть состояния мира с резервированием; сборка через слоты и возможности стендов (ADR 0024, proposed) **(ii)**.
- Явные локальные системы координат, плавающее начало, фасадный рисунок привязан к стабильным координатам (баг дрейфа окон), район как часть станции, единый планетарный датум (ADR 0025, proposed) **(ii)**.
- Сеть: «server mesh» в vision.md **(iii)**; в новых ADR сеть явно вне рамок **(ii)**.

### 2.10 Название и лор

- Двойной смысл названия: катастрофа (каскад отказов, разрушивший общую сеть миров) и мир уровней — research 12 дек **(iii)**, архив.
- XXV век, технологии «roughly as in Star Citizen», ядро-империя, молодые миры, фронтир, пришельцы на краях — vision.md **(iii)**, историческое.
- Лор стандарта модулей — frozen **(iii)**. Новых лор-документов нет.

### 2.11 Роли и приоритеты

- Порядок власти: «Alex's word, then `rules/`, then `decisions/`, then everything else» (ADR 0019) **(iii)**.
- AGENTS.md (ветка): «When the vision summary is under revision, use Alex's latest product decisions and keep creative proposals marked as such» **(ii)**.
- CODEX.md: «Уточнение Лёши, 14 декабря 2026. Выжимка видения устарела… Замысел первого опыта согласовывать с Лёшей» **(ii)**; «Авторство… По просьбе Лёши явно указываю авторство Codex» **(ii)**.
- Ближайшие приоритеты (по документам Codex, ii): 1) фасад: исправить дрейф окон; 2) ангар: шкафчик → верстак → замена и проверка, отдельно осмотр, погрузка машиной, занятый и несовместимый слот; 3) пункт назначения: от рампы до службы и обратно, ориентир между районами, планета с орбиты и с площадки; 4) ревью: маршрут A/B зелёный, наблюдение новичка по PLAY.
- Открытые творческие развилки для владельца: первая служба станции, ограничения семейств снаряжения, арт-дирекция планеты, стартовая сцена, роль, место боя, числа бюджета кадра **(ii)**.
- Бэклог: рюкзак с разгрузкой как одна wow-модель — «не сейчас»; цитата **(i)**: «1 вещь хватит вообще, типа, с лишком. Давай это оставим на попозже».

## 3. Противоречия

| # | Что расходится | Где | Что новее |
| --- | --- | --- | --- |
| 1 | Источник истины для видения. AGENTS.md (main и ветка): «The doc is the source of truth for the vision» (страница Claude). CODEX.md, vision.md (ветка): выжимка «устарела», правят «Alex's latest product decisions». Новой сводки видения нет; решения разбросаны по design/ADR Codex. | AGENTS.md vs CODEX.md, vision.md (ветка) | Ветка 5db02c8/1bc0131, но AGENTS.md так и не перестал называть страницу источником истины |
| 2 | Бой: «not in the prototype… final shot marked vision» vs этап Б с боем на ногах и кораблей | vision.md (main) vs stage-b, ADR 0022 | Б (12-14, слово владельца); на ветке vision.md помечен историческим, на main — нет |
| 3 | Демо: клиника, очиститель воды, взгляд вверх, патруль и лицензия vs хаб → метро → Б-12 → ST-400 → аванпост → Б-12; дальше ангар как хаб | vision.md vs greybox-end, ADR 0021/0022, hangar-and-orbital-hub | Ангар (12-14 15:19 и 19:21 UTC); стартовая сцена официально не решена |
| 4 | Глубина Б-12: три слоя (пользователь / техник с тестером и принтером / инженер со стендом и пломбой) vs «routine = swap + readiness check», вскрытие необязательно, «Star Citizen as a ceiling» | module-depth.md, depth.md (frozen) vs hangar-and-orbital-hub § B-12 (2145425) | 2145425; DEPTH и module-depth не обновлены и не помечены |
| 5 | ADR 0024 п. 4: «A basic bench supports opening, removing/refitting, closing and checking» (вскрытие — часть базовой операции); таблица механик в storyboard («Open the housing in place…») vs решение 15 дек: вскрытие по желанию | ADR 0024, storyboard (1bc0131) vs 2145425 | 2145425; ADR 0024 не правлен |
| 6 | Квантовый прыжок и зум карты (overnight-шаги 7–8, примеры WORLD) vs «assisted corridor», «not an orbital mechanics model», карты нет | overnight-бриф, examples vs ADR 0021 | ADR 0021 (proposed) |
| 7 | PLAY «proposed», но ветка уже требует его в AGENTS.md, шаблоне PR и формате брифа как обязательный процесс | rules/README vs AGENTS.md (5db02c8) | одновременно; статус не принят владельцем |
| 8 | Брифы А и Б: «Не трогать docs/rules/, AGENTS.md» — Codex изменил оба (PLAY) по просьбе владельца из PR #9 | tasks/stage-a vs 5db02c8 | 5db02c8; конфликт не записан в брифе |
| 9 | Роли: vision.md «Claude is the producer and technical director» vs CODEX.md «Claude и Codex должны уметь подхватить работу друг друга»; сам CODEX.md признаёт различие | vision.md vs CODEX.md | CODEX.md (12-12, уточнено 12-14) |
| 10 | MMO в заголовке vs однопользовательский срез без сетевого авторитета; «Серверный план… отложен» | AGENTS.md, vision.md vs ADR 0022/0024, CODEX.md | Ветка; это сужение рамок, а не отказ от MMO |
| 11 | rules/README на main: «Automatic checks… not written yet»; на ветке: маршрут A/B проверяет BODY/WORLD | main vs ветка | Ветка |
| 12 | ADR 0017: координата корабля `i64` vs ADR 0003 «positions are 64-bit floats» (P1 от бота Codex Review в PR #3, не разрешено в обсуждении) | ADR 0017 vs ADR 0003 | Не разрешено; ADR 0021 говорит, что позу корабля даёт Rust-перелёт |
| 13 | Индекс checkpoints: 2.4 «later», стадии А/Б «proposed 2026-12-14», хотя план активен и А/Б собраны в PR | checkpoints.md (main и ветка) vs greybox-end | greybox-end; checkpoints ведёт Claude, не обновлён |
| 14 | Описание PR #10 не упоминает 2145425 («Коммит `1bc0131`») | PR #10 body vs ветка | Ветка |
| 15 | Отображения ролей и глоссарий: в glossary нет PLAY, ангара, коридора, ST-400 | glossary vs новые документы | Новые документы |

## 4. Что изменилось относительно docs/vision.md на main

Текст vision.md на ветке почти тот же; изменились статус и смысл:

1. Статус: «summary… The page is the source of truth… If they differ, ask Alex» → «historical summary, revision requested by Alex, 2026-12-14… Alex's latest product decisions govern the revision» (Codex, 5db02c8).
2. «The demo scene: the first day in the starting city» → «Historical demo proposal (starting city)»; «Bounds of the prototype and the plan» → «Historical prototype scope».
3. Ссылки уводят к активному плану А/Б и к first-day-learning как «current design proposal».
4. Карта docs/README.md: «Видение: замысел игры одной страницей» → «историческая выжимка, первое впечатление требует пересмотра»; добавлены четыре документа Codex (обучение, ангар, раскадровка, аудит).

По существу, вне vision.md поверх старого замысла:
- бой вошёл в грейбокс (этап Б);
- демо-цепочка стала маршрутом хаб → Б-12 → корабль → ST-400 → аванпост → Б-12, а не «очиститель воды → взгляд вверх»;
- следующий дизайн-шаг — ангар как хаб и станция-город с одним живым районом;
- ремонт упрощён до «замена + проверка», вскрытие по желанию, потолок сложности — Star Citizen;
- появились требования к обучаемости и читаемости (PLAY, справка, визуальный язык);
- экономическая и политическая часть, «волна наверх», «взгляд вверх» и сеть прыжков в новых документах не развиваются (остаются только в исторической выжимке);
- новой сводной страницы видения нет; пересмотр vision.md запрошен, но не сделан.
