# Шов «корабль → бой кораблей → абордаж → бой пешком → последствия» без загрузочных экранов

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/merge-slices/research/2026-12-17-seam-ship-boarding.md`. Research notes behind ПВ-029. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Шов «корабль → бой кораблей → абордаж → бой пешком → последствия» без загрузочных экранов (полный текст)

Исследование для Cascade (слияние срезов: грузовая петля, FPS-бой, крафт). Дата чтения всех источников: 2026-12-17.
Метки: [студия] — слова разработчика; [обзор] — пресса; [игроки] — форумы/игроки; [вики] — вики и гайды; [вывод] — наш вывод.
Каждый факт ниже взят со страницы, которая была открыта; поисковые сниппеты не использовались как источник.

---

## 1. Star Citizen / Squadron 42 (CIG)

### 1.1 Инженерия 4.5 — корабль как «живой» уровень во время боя
- Alpha 4.5 «Dawn of Engineering»: у кораблей есть компоненты (питание полёта, квантовый двигатель, оружие); инженерный терминал показывает 3D-схему корабля со здоровьем, атмосферой, состоянием дверей и целостностью корпуса по зонам; можно найти сгоревшие предохранители, чинить/менять компоненты; огонь тушат огнетушителем или стравливанием воздуха из отсека, чтобы он не перекинулся дальше; можно не дать реактору самоуничтожиться; конечный бюджет энергии — что питать (щиты или скорострельность). [обзор] Neowin, 18.12.2025, https://www.neowin.net/news/star-citizen-alpha-45-update-is-live-with-fresh-engineering-gameplay-and-vr-support/
- Цитата CIG там же: «The Engineering Gameplay package represents a fundamental evolution in how players interact with their ships»; «a living, interconnected system of components» которые можно обслуживать, чинить и менять в полёте. [студия, в пересказе Neowin]
- Официальный гайд «Engineering Gameplay Guide» (выпущен с 4.5, список кораблей «as of Alpha 4.8»; даты публикации на странице нет): [студия] https://api.star-citizen.wiki/comm-links/20935
  - пожары от неисправностей или прямого урона; тушение огнетушителем или стравливанием отсека; «Venting a compartment removes it from use temporarily»;
  - **стравливание воздуха как оружие против абордажников без шлемов** — прямо названо как приём;
  - Life Support «must always receive enough power to support the crew»; в консоли видно поток, температуру и атмосферу по комнатам, можно выбирать, каким комнатам давать воздух;
  - реле с 1–3 слотами предохранителей, работает и с одним, но хуже; совет носить запасные предохранители в рюкзаке;
  - компоненты размера 0–2 меняются в полёте, 3–4 — только в ангаре; уничтоженный компонент чинится в полёте не до полного здоровья, второй раз — только в доке;
  - «soft death» (корабль обездвижен, но цел) и «hard death» (взрыв после нуля корпуса);
  - одноместные корабли — ограниченный автоматический ремонт через MFD; на больших кораблях часть экипажа «focused on investigating the battle damage».
- Критика PTU-итераций инженерии: скрытый буфер здоровья «Ship Overkill» после обнуления всех частей; реактор взрывался слишком быстро → время до уничтожения удвоили; урон по предохранителям для одноместных отключили; износ предохранителей и оружия убрали 10 декабря; ремонт ускорили (в какой-то момент втрое). Автор боялся, что инженерия сделает соло-корабли (Cutlass Black) неиграбельными; после правок видит её как «продление живучести, а не наказание». [игроки/блог] Scopique, 17.12.2025, https://scopique.github.io/scopique_blog/posts/2025/12/17/star-citizen-what-the-hell-is-going-on-with-engineering/
- Официальный дизайн-док 4.5 «Engineering, Armor, and Ship Fire Hazards» (Wakapedia-CIG, опубл. 03.12.2025) — тело поста не загрузилось, использована только мета-информация. https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-4-5-0-engineering-design-doc/8487232

### 1.2 Squadron 42: шов внутри одной миссии (CitizenCon 2954)
Последовательность из вики-описания показа [вики] https://starcitizen.tools/Squadron_42_CitizenCon_2954_Live_Gameplay_Reveal :
1. Социальная часть на борту UEES Gauntlet: разговоры с экипажем, знакомство с другими стрелками.
2. Турель: голо-обучение → бой с вандуулами, переключение тяжёлого орудия и пулемёта, стрельба по компонентам больших кораблей и по Cleaver'ам, которые пытаются **долететь до Gauntlet** (то есть абордажные корабли видны заранее, из турели).
3. Турель уничтожена → игрок приходит в себя уже во время абордажа вандуулов.
4. Пешком: скрытность, присед, ползание, перелезание, баллистический бой, медпен, сканер, лут, миникарта.
5. Инженерия: тушение пожара в реакторном отсеке.
6. Взрыв выбрасывает игрока наружу → EVA в невесомости (push/pull), нужно найти укрытие до конца кислорода.
7. Возвращение и первый полёт на Javelin.
[вывод] Шов здесь режиссирован: смена режима мотивирована событием в мире (турель взорвана, взрыв выбросил наружу), а не меню. Каждый режим кончается физической причиной перехода в следующий.

### 1.3 Пиратство против грузовиков
- Квантовая интердикция [вики] https://starcitizen.tools/Quantum_interdiction : Mantis (QED) заряжает «snare» ~90 с, радиус 20 км, при зарядке сильно светится в ИК/ЭМ (то есть его можно заметить); корабль, вошедший в пузырь, выбрасывается из квантового полёта аварийной остановкой; демпфер (12 км у Mantis, 4–5 км у других) не даёт снова прыгнуть. Snare ловит всех, своих и чужих (сканирования маршрута нет). Штраф за интердикцию 7 500 aUEC.
- Как на практике грабят грузовики [игроки, гайд орг. Vanguard, дата не указана, по меткам картинок ~авг. 2019] https://plane-wrasse-hrg2.squarespace.com/pirates-shipjackers-and-you : выдёргивание из кванта → угроза ЭМИ/дисторшн по двигателям → требование выкупа («Cargo pilots will often be asked to pay a fee») → посадка «зайцем» через рампу/грузовой лифт, пока владелец торгует, или EVA на крышу → убийство владельца у рампы → угон корабля целиком и продажа груза у скупщиков. Советы жертве: держать корабль закрытым, быстро входить/выходить, «если заяц дошёл до кабины — дождись выхода из зоны перемирия и дерись».
- Опыт журналиста: пытался тайком сесть на чужие корабли; врезался, умирал, пилоты замечали открывающиеся двери; в итоге сел в нижнюю турель большого корабля, но из турели можно было выйти только в космос, а не внутрь, и пилот улетел. [обзор] Christopher Livingston, PC Gamer, 14.02.2017, https://www.pcgamer.com/star-citizen-diary-part-3-how-hard-is-it-to-sneak-onto-other-peoples-ships
- Грузы физические: Alpha 3.24 «Cargo Empires» — товары в ящиках, размер ящика зависит от места, большие ящики только в большие корабли; грузовые лифты (freight elevators) — грузить «by hand (or tractor beam)»; или авто-погрузка в ангаре. [студия] https://api.star-citizen.wiki/comm-links/19985 (зеркало комм-линка; на странице стоит 25.05.2026 — вероятно, дата зеркала; сам патч 3.24 — 2024 г. [вывод])
- Игроки-пираты жалуются на регресс: «Piracy gameplay has regressed to pre-3.18 levels of interaction and value» (4.8). Тело поста не загрузилось, только заголовок/описание. [игроки] Agens_Leti, 26.06.2026, https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/piracy-gameplay-has-regressed-to-pre-3-18-levels-o ; ранее «The complete death of piracy» (28.04.2020): пиратство держалось на ошибке слияния физических сеток. https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/the-complete-death-of-piracy

### 1.4 Абордаж в PvE-миссии (4.10)
- «Retake Boarded Vessel»: захваченный Caterpillar рядом с Cutlass Black; носовой грузовой проём открыт, внутри вооружённые бойцы; подлёт в EVA-костюме, бой в длинных грузовых отсеках (совет: не залипать на дальних целях, пока рядом остаются ближние), враг — абордажная группа Shattered Blade; **после боя — починить повреждённый реактор ремонт-тулом, это и завершает миссию**; груз — криокапсулы вандуулов, которые надо очистить из отсеков. [вики/гайд] The Impound, 26.10.2026, автор не указан, https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide
- [вывод] Хороший пример «последствий»: абордаж заканчивается не экраном победы, а ремонтом и разгрузкой — то есть возвращает игрока в «корабельную жизнь».

### 1.5 Повреждения и Maelstrom
- 2015: модель урона с 4 величинами (температура, прожиг, толщина, деформация) — корпус светится, краска пузырится, вмятины, **дыры в корпусе обнажают проводку и механику под обшивкой**. [обзор] Andy Chalk, PC Gamer, 09.03.2015, https://www.pcgamer.com/rsi-trashes-helpless-ships-to-show-off-new-star-citizen-damage-model
- Maelstrom (физическая разрушаемость): «технически готов в Squadron 42», в SC заменит нынешнюю броню; отрываются крыло/элерон — видимая обратная связь; расчёт по массе, скорости и типу снаряда. В SC — >200 кораблей для поддержки, сеть и баланс; даты нет. [обзор, пересказ «10 from the Community»: Rich Tyrer, Ian Leyland, Karl Chandler] The Impound, 05.10.2026, https://theimpound.com/blogs/star-citizen-news/star-citizen-s-new-flight-model-missions-2-0-and-maelstrom-all-ten-answers
- Декомпрессию как отдельную механику в открытых источниках не нашли; ближайшее — стравливание/наддув отсеков из инженерного гайда.

### 1.6 Заявленное намерение CIG
- Письмо председателя 06.12.2014 (мультикрю): Робертс просил «a system that naturally encourages cooperative play and promotes teamwork»; цель — сделать привлекательными роли штурмана и инженера, не только стрелка и пилота; Carrack можно водить одному, но с экипажем «significantly more fun». [студия] https://robertsspaceindustries.com/comm-link/transmission/14354-Letter-From-The-Chairman-Multi-Crew-Ship-Systems
- Фраз «ship as a level» / «the ship is your home» в открытых нами источниках CIG не нашли — не цитируем.
- Стыковка корабль-корабль: впервые в 3.13 (апрель 2021) — Merlin стыкуется к Constellation, «only the first iteration». [обзор] Neowin, 22.04.2021, https://neowin.net/news/star-citizen-alpha-3130-is-live-with-ship-to-ship-docking-ship-accessible-caves-and-more

---

## 2. Sea of Thieves (Rare)

- Корабли: шлюп 2 игрока / бригантина 3 / галеон 4; пушек 2/4/8; на сервере до 5 кораблей и 14 игроков. [вики] https://seaofthieves.wiki.gg/wiki/Ships
- Урон → пробоины в корпусе, вода заливает нижнюю палубу; повторные попадания в то же место **расширяют** дыру (быстрее течёт, дольше чинить); пробоины латают досками; воду вычерпывают ведром; когда вода доходит до верхней палубы — корабль тонет. Мачта/штурвал/кабестан держат 3 ядра, 1 доска на попадание. [вики] там же
- Запасы на борту — физические бочки (ядра 80–90, доски 35–40, еда); с затонувшего корабля бочки всплывают. [вики] там же
- Корабль — точка возрождения; убитые попадают на «Ferry of the Damned» и возвращаются на свой корабль. [вики] там же
- Абордаж: таран носом и прыжок, лестница по борту (её видят и могут перекрыть), **выстрел собой из пушки** («самый сложный, нельзя прицелиться изнутри»), гарпуны у носа тянут игроков и сокровища на борт. Самый эффективный способ обездвижить — **спустить чужой якорь** (экипаж отвлекается на кабестан). «Tucking» — спрятаться на вражеском корабле для засады/разведки. [вики] https://seaofthieves.wiki.gg/wiki/Naval_Combat , https://seaofthieves.wiki.gg/wiki/Ships
- Дизайн-намерение: Craig Duncan — «all those different player types playing in the world at the same time actually is what brings really emergent stories»; парус на горизонте = «another group of real players». Mike Chapman — «We give you a ship, we give you a world»; «keep players flat», без жёстких ролей: к пушке или к ремонту подходит любой. [студия] Kris Graft, Gamasutra/Game Developer, 16.06.2016, https://www.gamedeveloper.com/design/how-emotional-psychology-and-the-goonies-inspired-i-sea-of-thieves-i-
- Девиз команды «tools, not rules»; игроки ценят детали вроде сохранения залатанных пробоин на корпусе как внешнего вида. [обзор] Mark Delaney, GameSpot, 04.08.2022, https://Gamespot.com/articles/sea-of-thieves-tools-not-rules-design-keeps-it-unique-four-years-later/1100-6506144/
- Мантра «Players Creating Stories Together» (Mike Chapman); Craig Duncan: «The term ‘crew’ is already a small group of people going on adventure together». [студия] Xbox Wire, 20.03.2023, https://news.xbox.com/en-us/2023/03/20/miracle-on-the-sea-of-thieves/
- Плоская прогрессия: все корабли и оружие с начала, переменные — «you, the other pirates, and the hand of fate». [обзор/блог] Dan Norton, Filament Games, 08.04.2019, https://www.filamentgames.com/blog/sea-of-thieves-and-real-emergent-gameplay
- Проблема: потопленные экипажи быстро возрождались рядом и возвращались — бесконечные стычки у фортов, «griefing». Фикс: «Ships will now respawn outside of visible view of the ship that sank them». [обзор] Jordan Devore, Destructoid, 04.04.2018, https://www.destructoid.com/sea-of-thieves-update-addresses-stalemates-and-griefing/

---

## 3. Battlefield 2142 — режим Titan (DICE, 2006)

- Фазы [вики/гайд] gamepressure, обновл. 11.05.2016, https://www.gamepressure.com/battlefield2142/titan-mode-assumptions/z367f :
  1. захват ракетных шахт BLOC-2 (как флаги в Conquest; шахты = точки возрождения);
  2. каждая шахта пускает ракету раз в 2 минуты по щиту вражеского «Титана»; **пока щит цел, абордаж невозможен**;
  3. абордаж: посадить транспорт (Shepherd/Yastreb) на Титан или выстрелить штурмовой капсулой из БТР;
  4. внутри — 4 консоли, открывающие двери реакторной, строго по порядку; на консоль ~3 ракеты или ~150 патронов;
  5. ядро реактора — только изнутри его комнаты (стекло держит пули);
  6. бегство через главный выход и прыжок с парашютом до взрыва.
  Альтернатива: продолжать держать шахты, ракеты добьют корпус (медленнее).
- Воспоминание игрока: 30 секунд на эвакуацию после уничтожения реактора; пилоты бросали вертолёты в воздухе, чтобы спрыгнуть на Титан; узкие коридоры позволяли 6–8 защитникам держать 32 атакующих; вторая половина — «frantic, in the best way possible»; командир двигает Титан, Титан — точка возрождения. Проблемы: при возрождении в полёте «sometimes you missed the Titan»; иногда высадка = смерть, иногда — пустой Титан без защитников. [обзор/эссе] Alex Antra, SUPERJUMP, 14.12.2022, https://superjumpmagazine.com/remembering-my-favourite-battlefield-game-mode
- Внутренняя планировка: главный зал с галереями под потолком, контейнерами и пандусами к коридорам 3–4 и к реакторной; в коридорах небольшие перегородки как укрытие; защитникам советуют турели и мины. [вики/гайд] https://www.gamepressure.com/battlefield2142/fighting-inside-the-titan/za6a3

[вывод] Сила Titan — в **воротах фаз, видимых всей карте**: щит в процентах наверху экрана, отсчёт до следующей ракеты (клавиша T), понятный момент «щит упал — можно лезть». Переход от техники к пехоте — физический (вертолёт/капсула), без загрузки.

---

## 4. Assassin's Creed IV: Black Flag (Ubisoft, 2013) и Resynced (2026)

- Абордаж по шагам [вики/гайд] https://www.gamepressure.com/assassinscreediv/boarding/zb589e :
  1. довести вражеский корабль до «красного» состояния (обездвижен, палубные орудия молчат); потопить = половина груза, абордаж = весь груз;
  2. подойти вплотную без тарана → подсказка → Эдвард сам отпускает штурвал, команда бросает крюки и стягивает корабли;
  3. опционально — 5 выстрелов из вертлюжных пушек у штурвала по палубе врага;
  4. цели на палубе: убить N солдат (лезут из люков), снять наблюдателей на мачтах, взорвать бочки с порохом, сорвать флаг на средней мачте; своя команда дерётся рядом, чем раньше вступишь, тем меньше потерь;
  5. выбор судьбы корабля: починить свой Jackdaw, снизить розыск, отправить во флот;
  6. «assassin's boarding»: можно тихо перебить экипаж пешком, вернуться на свой корабль, одним выстрелом обездвижить — и абордаж засчитан сразу.
- Директор игры Ashraf Ismail: «Just trying to sail and shoot an enemy was impossible» (ранние прототипы); «the ship is an avatar»; океан «fully physics simulated but we have full control over it»; встраивание морского боя — «a very risky thing». [студия] Shaun Prescott, PC Gamer, 08.10.2013, https://www.pcgamer.com/interview-assassins-creed-iv-black-flag-game-director-ashraf-ismail
- Креативный директор Jean Guesdon: «One of the first key decisions was to reuse everything we could»; «We had a lot of teething difficulties trying to move from focused naval missions to a seamless naval experience». [студия, через Retro Gamer] Scott McCrae, GamesRadar+, 03.08.2026, https://www.gamesradar.com/games/assassin-s-creed/og-assassins-creed-black-flag-devs-had-a-lot-of-teething-difficulties-trying-to-nail-down-the-seamless-naval-experience/
- Resynced (2026): абордаж даёт ~вдвое больше добычи, чем потопление; корабль сдаётся при победе над экипажем или **падении морали**; абордажная команда несёт потери, их пополняют в тавернах/спасая заложников/подбирая потерпевших кораблекрушение; новый 4-й вариант — «Captain's Lockbox» на больших кораблях; **нет загрузок между морем и крупными городами**; форты — морской бой, затем высадка с командой и бой на суше до появления коменданта. Guilhem Marin (lead naval designer): «One of the key pillars ... was to convey the awe-inspiring power of nature». [студия] Daniel O'Connor, Ubisoft News, 26.05.2026, https://news.ubisoft.com/en-gb/article/2ld4JIABg5aOvoiUlJlUWF/assassins-creed-black-flag-resynced---deep-dive-into-the-naval-gameplay
- Контраст Skull and Bones: «All you get when you ‘board’ a ship is a 2-second cutscene and a menu asking you what you want to do with the loot»; в Black Flag палуба превращается «into a giant swordfight». [обзор] Sports Illustrated Videogames, дата и автор не указаны, https://videogames.si.com/features/skull-and-bones-vs-black-flag-naval-combat

---

## 5. Halo: Reach — «Long Night of Solace» (Bungie, 2010)

[вики] https://www.halopedia.org/Reach:Long_Night_of_Solace
1. Наземная часть: высадка на пляж, бой до стартового комплекса Sabre.
2. Запуск Sabre (ролик; отделение ступени ровно 7 с).
3. Космический бой «UPPER CUT»: защита станции Anchor 9 волнами Banshee → Seraph → Phantom; статус батарей станции озвучивается (56%, 79%).
4. Стыковка в отмеченный ангар; Jorge в невесомости переходит на Pelican с бомбой-слипспейс-двигателем.
5. Sabre выводят из строя двигатели корвета Ardent Prayer и уничтожают эскорт; посадка на верхнюю площадку.
6. Пешком внутри корвета: вход через брешь в щите, коммуникационный центр **без гравитации и жизнеобеспечения**, ангар; игрок отключает щит ангара, чтобы впустить Pelican; захват мостика, отсчёт до цели (76 → 53 с).
7. Финал: таймер бомбы повреждён, Jorge остаётся и выталкивает игрока из ангара.
- Цифры: par time 25:00 (MCC); 7 роликов — больше всех уровней Halo, только 4 пропускаемы. Позднее внутренняя команда 343 сделала прототип «Halo: Starfighter», вдохновлённый этим уровнем.
[вывод] Классический линейный шов: каждый переход завязан на конкретный физический объект (ангар, щит ангара, брешь), а ролики закрывают «стыки», где нет игры.

---

## 6. Starfield (Bethesda, 2023)

- Абордаж: снять щиты → ЭМ-оружием обездвижить (или с навыком Targeting Control Systems прицельно выбить двигатели) → стыковка → зачистка корабля по модулям → лут груза и шкафчика капитана → сесть в кресло или отправить во флот. Большие корабли — «mazes of corridors and levels, perfect for tense close-quarters combat»; ранние маленькие корабли — одна лестница и один коридор, скучно; захват мало окупается из-за платы за регистрацию. [обзор] Christopher Livingston, PC Gamer, 09.09.2023, https://pcgamer.com/for-the-best-starfield-experience-dont-blow-up-enemy-ships-board-them
- Стыковка в пределах 500 м, удержание кнопки; кражу груза при свидетелях засчитывают как воровство. [вики/гайд] Joel Franey, GamesRadar+, обновл. 30.03.2026, https://gamesradar.com/starfield-dock-board ; стыковка — короткий ролик, нельзя стыковаться, пока атакуют другие враги. [вики/гайд] Brendan Lowry, Windows Central, 07.09.2023, https://www.windowscentral.com/gaming/starfield-how-to-dock-with-ships-and-space-stations
- Загрузки: игроки перечисляют экраны загрузки при входе на свой корабль, выходе на орбиту, выборе прыжка, выборе места посадки; «total lack of trying to disguise them». [игроки через обзор] Jordan Gerblick, GamesRadar+, 01.09.2023, https://www.gamesradar.com/starfield-players-are-already-tired-of-all-the-loading-screens-im-shocked-by-how-many-there-are
[вывод] Starfield — пример, что сами шаги абордажа (обездвижить → состыковаться → зачистить → забрать корабль) могут быть верными, но экраны загрузки и ролики на швах делают их «меню-переходами».

---

## 7. Кооперативные «экипажные» игры

### Void Crew (Hutlihut Games, 2024)
- 1–4 игрока; роли Pilot / Engineer / Gunner / Scavenger; бои связаны прыжками, после боя экипаж заряжает void-drive и выбирает 1 из 3 миссий на 3D-карте. Шлюзы, разгерметизация отсеков, сборка модулей рычагами; инженер тушит пожары и чинит закоротившие провода; **пробоины корпуса чинят снаружи** (лучше инженер). Игрок вне корабля — обычно минус для экипажа; роль Scavenger «ощущается ненужной». Эсминец трудно удержать даже вчетвером. Абордаж в обзоре не упомянут. Оценка 76; после ~20 часов «видел почти всё». [обзор] Jake Tucker, PC Gamer, 25.11.2024, https://www.pcgamer.com/games/action/void-crew-review

### Pulsar: Lost Colony (Leafy Games, релиз 22.06.2021)
- 1–5 игроков; Captain, Pilot, Scientist, Weapons Specialist, Engineer; «Board enemy ships to capture them or destroy their systems»; «Teleport to other ships, planets or stations to join the away team». [студия, страница Steam] https://store.steampowered.com/app/252870
[вывод] Телепорт — дешёвый, но «разрывающий» шов: нет пространства между кораблями.

### Barotrauma (FakeFish/Undertow)
- 6 ролей (капитан, охрана против абордажников, медик, механик, инженер, ассистент); партии чаще всего кончаются затоплением, болезнью или баротравмой; на подлодку высаживаются существа и враждебные люди; PvP до 8 игроков — саботаж чужой подлодки; опциональные предатели. Минусы: неуклюжий интерфейс в авралах, непрозрачные механики, токсичность с незнакомцами. Оценка 75. [обзор] Fragnarok, NoobFeed, 21.03.2023, https://www.noobfeed.com/reviews/2037/barotrauma-pc-review

### FTL
- Постмортем GDC 2013 (через Game Developer) — про дизайн без питча и единую «путеводную идею»; про абордаж/экипаж там ничего. [студия] Simon Parkin, 26.03.2013, https://www.gamedeveloper.com/design/designing-without-a-pitch---an-em-ftl-em-postmortem

### Elite Dangerous: Odyssey (контрпример)
- Журналист: выход из корабля — «I feel that immersion dribbling away»; станции стерильны «как терминал аэропорта»; «happy just staying in my ship». Интерьеров кораблей нет — абордажа нет. [обзор] Andy Kelly, PC Gamer, 30.03.2021, https://pcgamer.com/putting-humans-in-elite-dangerous-might-have-been-a-mistake

### Титаны/техника
- GDC 2017 (Carlos Pineda, Respawn) о боях титанов в Titanfall 2: бой титанов длится минуты, обычная перестрелка ~5 с — поэтому уроки «быстрого убийства» не применимы. Про посадку/высадку в доклад-заметке ничего. [студия] 23.03.2017, https://gamedeveloper.com/design/video-how-respawn-evolved-the-titan-combat-in-i-titanfall-2-i-
- Отдельного доклада GDC именно про «бесшовный переход между режимами боя» найти не удалось.

---

## Сильные приёмы (переносимые в Cascade)

1. **Ворота фаз, видимые всем.** Абордаж возможен только после события, которое видно на HUD (щит Титана в %, таймер следующей ракеты). Игрок заранее знает, когда начнётся пешая фаза. — BF2142, https://www.gamepressure.com/battlefield2142/titan-mode-assumptions/z367f
2. **«Обездвижить, а не уничтожить» с наградой за абордаж.** Потопить = половина груза, абордаж = весь (Black Flag); Resynced — ~вдвое; Starfield — «Disable that ship, don't destroy it». — https://www.gamepressure.com/assassinscreediv/boarding/zb589e , https://news.ubisoft.com/en-gb/article/2ld4JIABg5aOvoiUlJlUWF/assassins-creed-black-flag-resynced---deep-dive-into-the-naval-gameplay , https://pcgamer.com/for-the-best-starfield-experience-dont-blow-up-enemy-ships-board-them
3. **Игра сама отпускает штурвал.** На подсказке абордажа персонаж бросает управление, команда кидает крюки — переход из «пилота» в «пешего» без меню. — Black Flag, gamepressure (там же).
4. **Цели на палубе — физические объекты, а не счётчик.** Флаг на мачте, пороховые бочки, наблюдатели на мачтах; в Resynced — мораль, после которой корабль сдаётся. — те же источники.
5. **Смена режима мотивирована событием мира.** Турель взорвана → абордаж; взрыв выбрасывает в EVA; кислород ограничивает EVA. — Squadron 42, https://starcitizen.tools/Squadron_42_CitizenCon_2954_Live_Gameplay_Reveal
6. **Угроза абордажа видна из кабины/турели заранее.** Cleaver'ы летят к Gauntlet — игрок пытается сбить их до высадки. — там же.
7. **Корабль — система, которую можно ранить изнутри.** Пожары, реле и предохранители, жизнеобеспечение по комнатам, обездвиживание («soft death») против взрыва («hard death»). — https://api.star-citizen.wiki/comm-links/20935
8. **Атмосфера как оружие защиты.** Стравить воздух в отсеке против абордажников без шлемов; то же действие тушит пожар. — там же.
9. **Последствия = работа руками.** После абордажа починить реактор и очистить отсеки (SC «Retake Boarded Vessel»); в Black Flag — пустить захваченный корабль на ремонт своего. — https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide , gamepressure.
10. **Ремонт как дыхание боя.** Дыры растут от повторных попаданий, вода поднимается, доски и ведро — простые действия, доступные любому члену экипажа («keep players flat»). — https://seaofthieves.wiki.gg/wiki/Ships , https://www.gamedeveloper.com/design/how-emotional-psychology-and-the-goonies-inspired-i-sea-of-thieves-i-
11. **Груз и запасы — физические предметы.** Бочки с досками/ядрами всплывают с затонувшего корабля (SoT); ящики разного размера, грузовой лифт и тяговый луч (SC 3.24). Добыча становится тем, что надо унести. — SoT wiki; https://api.star-citizen.wiki/comm-links/19985
12. **Много способов попасть на чужой борт.** Таран, лестница (её видно и можно перекрыть), выстрел собой из пушки, гарпун; спустить чужой якорь. — https://seaofthieves.wiki.gg/wiki/Naval_Combat
13. **Тихий абордаж как альтернатива.** Перебить экипаж пешком, затем один выстрел — корабль засчитан (Black Flag); «зайцем» через грузовой лифт/рампу (SC). — gamepressure; https://plane-wrasse-hrg2.squarespace.com/pirates-shipjackers-and-you
14. **Узкое горло внутри большого корабля.** Коридоры с консолями по порядку → реактор → 30 с на эвакуацию; 6–8 защитников держат 32 атакующих. — https://superjumpmagazine.com/remembering-my-favourite-battlefield-game-mode
15. **Корабль — точка возрождения, но далеко от обидчика.** Возрождение на своём корабле; после потопления — вне видимости потопившего (антигриф). — SoT wiki; https://www.destructoid.com/sea-of-thieves-update-addresses-stalemates-and-griefing/

## Проблемы и провалы

- **Экраны загрузки на швах** разрушают ощущение одного мира (Starfield: вход на корабль, орбита, прыжок, посадка). — GamesRadar+ 01.09.2023.
- **Абордаж-ролик вместо игры** (Skull and Bones: «2-second cutscene and a menu»). — SI Videogames.
- **Нет интерьеров — нет абордажа** (Elite Odyssey); выход из корабля «убивает погружение». — PC Gamer 30.03.2021.
- **Промах по цели высадки** и неравные исходы (BF2142: «sometimes you missed the Titan»; то смерть при посадке, то пустой Титан). — SUPERJUMP.
- **Гриф и бесконечные стычки** из-за быстрого возрождения рядом (SoT до фикса 04.04.2018). — Destructoid.
- **Перегруз экипажа и «лишняя» роль**: эсминец Void Crew трудно вести вчетвером; Scavenger не нужен; выход наружу ослабляет экипаж. — PC Gamer 25.11.2024.
- **Соло-игроки под ударом системной инженерии**: страх, что одноместные/малые корабли станут неиграбельны; скрытые буферы здоровья непрозрачны; реактор взрывался слишком быстро. — Scopique 17.12.2025.
- **Пиратство нестабильно и держится на багах**: «death of piracy» (2020, слияние физических сеток), регресс в 4.8 (2026); угон целиком вместо взаимодействия. — Spectrum.
- **Физические ошибки и клиппинг** при посадке на чужие корабли; стрелок в турели не может пройти внутрь корабля. — PC Gamer 14.02.2017; VNGD.
- **Маленькие корабли = скучный абордаж** (одна лестница, один коридор). — PC Gamer 09.09.2023.
- **Непрозрачность и неудобный интерфейс в аврале** (Barotrauma). — NoobFeed 21.03.2023.
- **Масштабирование «бесшовности» трудно даже для AAA**: Black Flag — «teething difficulties» при переходе от миссий к бесшовному морю. — GamesRadar+ 03.08.2026.

[вывод] Для Cascade (браузер, three.js): шов надо делать **физическим и видимым** (стыковка/крюки/брешь, щит в процентах, таймер), не роликом и не меню; абордаж должен быть **выгоднее** уничтожения; последствия — ремонт и перенос груза руками, что возвращает игрока в корабельную петлю.

---

## Таблица источников

| Название | Автор / студия | Опубликовано | Прочитано | URL |
|---|---|---|---|---|
| Star Citizen Alpha 4.5 update is live with fresh engineering gameplay | Pulasthi Ariyasinghe / Neowin | 2025-12-18 | 2026-12-17 | https://www.neowin.net/news/star-citizen-alpha-45-update-is-live-with-fresh-engineering-gameplay-and-vr-support/ |
| Engineering Gameplay Guide (comm-link mirror) | CIG | не указана (с 4.5, данные по 4.8) | 2026-12-17 | https://api.star-citizen.wiki/comm-links/20935 |
| Star Citizen: what the hell is going on with engineering | Scopique (блог) | 2025-12-17 | 2026-12-17 | https://scopique.github.io/scopique_blog/posts/2025/12/17/star-citizen-what-the-hell-is-going-on-with-engineering/ |
| Alpha 4.5.0 Engineering Design Doc (только мета) | Wakapedia-CIG | 2025-12-03 | 2026-12-17 | https://robertsspaceindustries.com/spectrum/community/SC/forum/190048/thread/star-citizen-alpha-4-5-0-engineering-design-doc/8487232 |
| Squadron 42 CitizenCon 2954 Live Gameplay Reveal | Star Citizen Wiki | — | 2026-12-17 | https://starcitizen.tools/Squadron_42_CitizenCon_2954_Live_Gameplay_Reveal |
| Quantum interdiction | Star Citizen Wiki | — | 2026-12-17 | https://starcitizen.tools/Quantum_interdiction |
| Pirates, Shipjackers, and you | Vanguard (орг. игроков) | ~2019 (по картинкам) | 2026-12-17 | https://plane-wrasse-hrg2.squarespace.com/pirates-shipjackers-and-you |
| Star Citizen diary, part 3 | Christopher Livingston / PC Gamer | 2017-02-14 | 2026-12-17 | https://www.pcgamer.com/star-citizen-diary-part-3-how-hard-is-it-to-sneak-onto-other-peoples-ships |
| Alpha 3.24: Cargo Empires (mirror) | CIG | 2024 (зеркало: 2026-05-25) | 2026-12-17 | https://api.star-citizen.wiki/comm-links/19985 |
| Piracy gameplay has regressed to pre-3.18 levels (мета) | Agens_Leti / Spectrum | 2026-06-26 | 2026-12-17 | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/piracy-gameplay-has-regressed-to-pre-3-18-levels-o |
| The complete death of piracy (мета) | Death_Toll007 / Spectrum | 2020-04-28 | 2026-12-17 | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/the-complete-death-of-piracy |
| Retake Boarded Vessel: Caterpillar guide | The Impound | 2026-10-26 | 2026-12-17 | https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide |
| New Flight Model, Missions 2.0 and Maelstrom: All Ten Answers | The Impound | 2026-10-05 | 2026-12-17 | https://theimpound.com/blogs/star-citizen-news/star-citizen-s-new-flight-model-missions-2-0-and-maelstrom-all-ten-answers |
| RSI trashes helpless ships to show off new damage model | Andy Chalk / PC Gamer | 2015-03-09 | 2026-12-17 | https://www.pcgamer.com/rsi-trashes-helpless-ships-to-show-off-new-star-citizen-damage-model |
| Letter From The Chairman: Multi-Crew Ship Systems | CIG / Foundry 42 | 2014-12-06 | 2026-12-17 | https://robertsspaceindustries.com/comm-link/transmission/14354-Letter-From-The-Chairman-Multi-Crew-Ship-Systems |
| Star Citizen Alpha 3.13.0 is live with ship-to-ship docking | Pulasthi Ariyasinghe / Neowin | 2021-04-22 | 2026-12-17 | https://neowin.net/news/star-citizen-alpha-3130-is-live-with-ship-to-ship-docking-ship-accessible-caves-and-more |
| Ships | Sea of Thieves Wiki | — | 2026-12-17 | https://seaofthieves.wiki.gg/wiki/Ships |
| Naval Combat | Sea of Thieves Wiki | правка 2025-02-11 | 2026-12-17 | https://seaofthieves.wiki.gg/wiki/Naval_Combat |
| How emotional psychology and The Goonies inspired Sea of Thieves | Kris Graft / Game Developer (Rare) | 2016-06-16 | 2026-12-17 | https://www.gamedeveloper.com/design/how-emotional-psychology-and-the-goonies-inspired-i-sea-of-thieves-i- |
| Sea of Thieves' tools-not-rules design | Mark Delaney / GameSpot | 2022-08-04 | 2026-12-17 | https://Gamespot.com/articles/sea-of-thieves-tools-not-rules-design-keeps-it-unique-four-years-later/1100-6506144/ |
| Miracle on the Sea of Thieves | Joe Skrebels / Xbox Wire | 2023-03-20 | 2026-12-17 | https://news.xbox.com/en-us/2023/03/20/miracle-on-the-sea-of-thieves/ |
| Sea of Thieves and Real Emergent Gameplay | Dan Norton / Filament Games | 2019-04-08 | 2026-12-17 | https://www.filamentgames.com/blog/sea-of-thieves-and-real-emergent-gameplay |
| Sea of Thieves update addresses stalemates and griefing | Jordan Devore / Destructoid | 2018-04-04 | 2026-12-17 | https://www.destructoid.com/sea-of-thieves-update-addresses-stalemates-and-griefing/ |
| Titan mode assumptions (BF2142 guide) | gamepressure | обновл. 2016-05-11 | 2026-12-17 | https://www.gamepressure.com/battlefield2142/titan-mode-assumptions/z367f |
| Fighting inside the Titan | gamepressure | — | 2026-12-17 | https://www.gamepressure.com/battlefield2142/fighting-inside-the-titan/za6a3 |
| Remembering My Favourite Battlefield Game Mode | Alex Antra / SUPERJUMP | 2022-12-14 | 2026-12-17 | https://superjumpmagazine.com/remembering-my-favourite-battlefield-game-mode |
| Boarding (AC IV guide) | gamepressure | — | 2026-12-17 | https://www.gamepressure.com/assassinscreediv/boarding/zb589e |
| Interview: AC IV director Ashraf Ismail | Shaun Prescott / PC Gamer | 2013-10-08 | 2026-12-17 | https://www.pcgamer.com/interview-assassins-creed-iv-black-flag-game-director-ashraf-ismail |
| OG Black Flag devs had teething difficulties… seamless naval | Scott McCrae / GamesRadar+ | 2026-08-03 | 2026-12-17 | https://www.gamesradar.com/games/assassin-s-creed/og-assassins-creed-black-flag-devs-had-a-lot-of-teething-difficulties-trying-to-nail-down-the-seamless-naval-experience/ |
| Black Flag Resynced: deep dive into naval gameplay | Daniel O'Connor / Ubisoft News | 2026-05-26 | 2026-12-17 | https://news.ubisoft.com/en-gb/article/2ld4JIABg5aOvoiUlJlUWF/assassins-creed-black-flag-resynced---deep-dive-into-the-naval-gameplay |
| Skull and Bones vs Black Flag naval combat | SI Videogames | не указана | 2026-12-17 | https://videogames.si.com/features/skull-and-bones-vs-black-flag-naval-combat |
| Reach: Long Night of Solace | Halopedia | — | 2026-12-17 | https://www.halopedia.org/Reach:Long_Night_of_Solace |
| For the best Starfield experience… board them | Christopher Livingston / PC Gamer | 2023-09-09 | 2026-12-17 | https://pcgamer.com/for-the-best-starfield-experience-dont-blow-up-enemy-ships-board-them |
| How to dock in Starfield and board ships | Joel Franey / GamesRadar+ | обновл. 2026-03-30 | 2026-12-17 | https://gamesradar.com/starfield-dock-board |
| Starfield: how to dock with ships and space stations | Brendan Lowry / Windows Central | 2023-09-07 | 2026-12-17 | https://www.windowscentral.com/gaming/starfield-how-to-dock-with-ships-and-space-stations |
| Starfield players are already tired of all the loading screens | Jordan Gerblick / GamesRadar+ | 2023-09-01 | 2026-12-17 | https://www.gamesradar.com/starfield-players-are-already-tired-of-all-the-loading-screens-im-shocked-by-how-many-there-are |
| Void Crew review | Jake Tucker / PC Gamer | 2024-11-25 | 2026-12-17 | https://www.pcgamer.com/games/action/void-crew-review |
| PULSAR: Lost Colony (Steam) | Leafy Games | релиз 2021-06-22 | 2026-12-17 | https://store.steampowered.com/app/252870 |
| Barotrauma PC Review | Fragnarok / NoobFeed | 2023-03-21 | 2026-12-17 | https://www.noobfeed.com/reviews/2037/barotrauma-pc-review |
| Designing Without a Pitch – FTL Postmortem | Simon Parkin / Game Developer | 2013-03-26 | 2026-12-17 | https://www.gamedeveloper.com/design/designing-without-a-pitch---an-em-ftl-em-postmortem |
| Putting humans in Elite Dangerous might have been a mistake | Andy Kelly / PC Gamer | 2021-03-30 | 2026-12-17 | https://pcgamer.com/putting-humans-in-elite-dangerous-might-have-been-a-mistake |
| How Respawn evolved the Titan combat in Titanfall 2 (GDC 2017) | Carlos Pineda / Game Developer | 2017-03-23 | 2026-12-17 | https://gamedeveloper.com/design/video-how-respawn-evolved-the-titan-combat-in-i-titanfall-2-i- |

## Таблица изображений

Скачать не удалось: сетевые настройки этой сессии закрыли все хосты с картинками (прокси ответил 403 «this session's network settings don't allow this host»). Папка refs/ создана, но пуста. Ниже — прямые ссылки на картинки, найденные на открытых страницах, чтобы скачать их из другой среды.

| # | Что показывает | Прямой URL изображения | Страница |
|---|---|---|---|
| 1 | S42: игрок приходит в себя во время абордажа Gauntlet | https://starcitizen.tools/Special:FilePath/Squadron_42_Gameplay_Reveal_-_the_player_wakes_up_during_the_boarding_of_the_Gauntlet.png | https://starcitizen.tools/Squadron_42_CitizenCon_2954_Live_Gameplay_Reveal |
| 2 | S42: игрок прячется от вандуулов внутри корабля | https://starcitizen.tools/Special:FilePath/Squadron_42_Gameplay_Reveal_-_The_player_hides_from_the_Vanduuls.png | там же |
| 3 | S42: тушение пожара в реакторном отсеке | https://starcitizen.tools/Special:FilePath/Squadron_42_Gameplay_Reveal_-_the_player_extinguishing_the_fire.png | там же |
| 4 | S42: EVA push/pull после выброса из корабля | https://starcitizen.tools/Special:FilePath/Squadron_42_Gameplay_Reveal_-_Push_and_pull_in_EVA.png | там же |
| 5 | S42: турель перед абордажем | https://starcitizen.tools/Special:FilePath/Squadron_42_Gameplay_Reveal_-_Turret_sequence.png | там же |
| 6 | BF2142: бой в коридоре с консолью внутри Титана | https://www.gamepressure.com/battlefield2142/gfx/word/625424187.jpg | https://www.gamepressure.com/battlefield2142/fighting-inside-the-titan/za6a3 |
| 7 | BF2142: комната ядра реактора Титана | https://www.gamepressure.com/battlefield2142/gfx/word/625424203.jpg | там же |
| 8 | BF2142: главный зал Титана с галереями | https://www.gamepressure.com/battlefield2142/gfx/word/625424171.jpg | там же |
| 9 | BF2142: заглавная картинка эссе о Titan | https://storage.ghost.io/c/c0/e7/c0e78dd7-e7af-4603-8ab9-09f05cab06f3/content/images/size/w2000/2022/12/battlefield2142.jpg | https://superjumpmagazine.com/remembering-my-favourite-battlefield-game-mode |
| 10 | AC IV: вертлюжная пушка перед абордажем | https://www.gamepressure.com/assassinscreediv/gfx/word/440728954.jpg | https://www.gamepressure.com/assassinscreediv/boarding/zb589e |
| 11 | AC IV: «assassin's boarding» пешком | https://www.gamepressure.com/assassinscreediv/gfx/word/440728970.jpg | там же |
| 12 | AC IV Resynced: раздел «абордаж и команда» (превью видео) | https://i.ytimg.com/vi/30R6hdv1NbE/maxresdefault.jpg | https://news.ubisoft.com/en-gb/article/2ld4JIABg5aOvoiUlJlUWF/assassins-creed-black-flag-resynced---deep-dive-into-the-naval-gameplay |
| 13 | Halo Reach: бой в ангаре корвета | https://www.halopedia.org/Special:FilePath/HR_CorvetteHangarFight.jpg | https://www.halopedia.org/Reach:Long_Night_of_Solace |
| 14 | Halo Reach: Noble Six и пилоты внутри корвета | https://www.halopedia.org/Special:FilePath/HR_CorvetteSix%26Pilots.jpg | там же |
| 15 | Sea of Thieves: морской бой (скриншот E3 2016) | https://seaofthieves.wiki.gg/images/thumb/SOT_E3_2016_Screenshot_7.png/1200px-SOT_E3_2016_Screenshot_7.png?f96f24 | https://seaofthieves.wiki.gg/wiki/Naval_Combat |
| 16 | Starfield: корабль с выбитыми двигателями перед стыковкой | https://cdn.mos.cms.futurecdn.net/8gURTqyZ3cLgkLT6Ep2AAD.jpg | https://www.windowscentral.com/gaming/starfield-how-to-dock-with-ships-and-space-stations |
| 17 | SC: модель повреждений 2015 (дыры в корпусе) | https://cdn.mos.cms.futurecdn.net/a73438fed3bfdcef922fb0b7d89bcf64.jpg | https://www.pcgamer.com/rsi-trashes-helpless-ships-to-show-off-new-star-citizen-damage-model |
| 18 | SC: Caterpillar (рендер CIG, не кадр миссии) | https://theimpound.com/cdn/shop/articles/impound-caterpillar-front.jpg?v=1793018665&width=1400 | https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide |
| 19 | Pulsar: скриншот Steam (содержимое не описано) | https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/252870/ss_39b097d7742b089423397c07e6f5c685bb413f4b.1920x1080.jpg?t=1725736810 | https://store.steampowered.com/app/252870 |

Имена файлов, которые планировались (seam_<игра>_<что>): seam_s42_boarding_wakeup.png, seam_s42_hide_from_vanduul.png, seam_s42_fire_extinguish.png, seam_s42_eva_pushpull.png, seam_s42_turret.png, seam_bf2142_titan_corridor.jpg, seam_bf2142_titan_core.jpg, seam_bf2142_titan_mainroom.jpg, seam_bf2142_superjump_header.jpg, seam_acbf_swivel_before_boarding.jpg, seam_acbf_assassin_boarding.jpg, seam_acbf_resynced_boarding.jpg, seam_halo_corvette_hangar_fight.jpg, seam_halo_corvette_six_pilots.jpg, seam_sot_naval_combat.png, seam_starfield_disabled_engines.jpg, seam_sc_damage_model_2015.jpg, seam_pulsar_steam_ss.jpg.
