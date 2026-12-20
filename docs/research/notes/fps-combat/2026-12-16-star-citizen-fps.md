# Star Citizen: пешие FPS-бои — разбор лучшей практики (сборки Alpha 3.2x – 4.x)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/fps-combat/research/2026-12-16-star-citizen-fps.md`. Research notes behind ПВ-021. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Star Citizen: пешие FPS-бои — разбор лучшей практики (сборки Alpha 3.2x – 4.x) (полный текст)

Дата исследования: 2026-12-16. Документ для вертикального среза FPS-боя Cascade.
Документ только дополняется, не заменяется.

## Как читать этот документ

- После каждого факта стоит ссылка и метка веса:
  - **[CIG]** — слова самих разработчиков (Comm-Link, Monthly Report, патчноуты, Q&A, Letter from the Chairman);
  - **[вики]** — starcitizen.tools и похожие справочники (в основном выгрузка игровых данных, версия 4.10.x);
  - **[обзор]** — пресса и гайды (PC Gamer, MassivelyOP, The Impound, expcarry и т. п.);
  - **[игроки]** — Spectrum, Reddit, Lemmy, комментарии.
- **[не проверено]** — я не смог открыть страницу или страница не дала текста (например, страницы Spectrum и часть Comm-Link на robertsspaceindustries.com отдаются без тела статьи; для них я брал зеркало api.star-citizen.wiki, которое копирует текст Comm-Link дословно).
- **[вывод]** — наши собственные выводы, отделены от фактов.
- Цифры в Star Citizen меняются каждый патч. Если источник называет версию, она указана.
- Даты в метаданных зеркала api.star-citizen.wiki (часто «2026-05-25») — это дата загрузки в зеркало, не дата публикации. Где возможно, указана настоящая дата.

---

## 1. Оружие

### 1.1. Размеры и классы

- Размер оружия — это номер слота («порта»), а не жанр. Пистолеты — размер 1 (Arclight — S1), винтовки — S2 (P4-AR, Parallax), снайперские — S3 (Zenith), тяжёлое плечевое — S5 (Scourge). https://starcitizen.tools/Arclight_Energy_Pistol , https://starcitizen.tools/P4-AR_Assault_Rifle , https://starcitizen.tools/Zenith_Laser_Sniper_Rifle , https://starcitizen.tools/Railgun [вики]
- Внимание: в задаче рейлган Scourge назван S4, а вики (версия 4.10.3) даёт ему **Size 5**. https://starcitizen.tools/Railgun [вики]
- Слоты на броне ограничивают, что можно носить. Тяжёлый торс Citadel: 1 основной слот S2–5 и 1 вторичный S2–4, 4 метательных S1, 8 запасных магазинов S1, 2 утилитарных слота S1–2, рюкзак S1–3. https://starcitizen.tools/Citadel_Core_Base [вики]
- Лёгкий торс Field Recon: только 1 основной S2–5, 2 метательных, 4 магазина, рюкзак S1, 1 утилитарный слот. https://starcitizen.tools/Field_Recon_Suit_Core [вики]
- Классы урона в данных игры: PHY (физический), ENG (энергия), DST (дисторсия), THM (термический), BIO, STN (оглушение), IMP (удар). Это видно по таблицам сопротивлений брони. https://starcitizen.tools/Citadel_Core_Base [вики]
- Подклассы энергии: **Laser** (Arclight, Zenith) и **Electron** (Parallax от VOLT). https://starcitizen.tools/Parallax_Rifle [вики] Electron-урон и оружие Lightning Bolt Co. показали в Inside Star Citizen «Danger! High Voltage!» (2020-05-28): https://www.youtube.com/watch?v=B4BcHX38Cpo (ссылка со страницы https://starcitizen.tools/Inside_Star_Citizen) [вики]

### 1.2. Конкретные цифры (версия 4.10.x)

| Оружие | Размер / класс | Урон за выстрел | Темп | Магазин / батарея | Скорость пули | Масса |
|---|---|---|---|---|---|---|
| Arclight (пистолет, K&W) | S1, Energy (Laser) | 18 | 500 (одиночн.) / 700 (очередь) RPM | батарея 30 | 600 м/с | 1,4 кг |
| P4-AR (штурм. винтовка, Behring) | S2, Ballistic | 12 (падает до 10; точки спада 40/80/330 м) | 810 RPM | магазин 40 | 550 м/с | 2,65 кг |
| Parallax (штурм. винтовка, VOLT) | S2, Energy (Electron) | DPS 260 | 600 RPM | батарея 80 | 600 м/с | 2,6 кг |
| Zenith (снайп. винтовка) | S3, Energy (Laser) | 85 | 16,7 RPM, режим «заряд» | батарея 22 | 700 м/с | 3,82 кг |
| Scourge (рейлган, Apocalypse Arms) | S5, Ballistic, калибр .937 | 24 000 | 24 RPM, режим «заряд» | магазин 5 | 50 м/с | 12,05 кг |
| Arlington (рычажная винтовка, Hedeby) | — | DMR: 70; дробь: 8×12,5 | 85 RPM | 20 | 550 / 300 м/с | — |

Источники: https://starcitizen.tools/Arclight_Energy_Pistol , https://starcitizen.tools/P4-AR_Assault_Rifle , https://starcitizen.tools/Parallax_Rifle , https://starcitizen.tools/Zenith_Laser_Sniper_Rifle , https://starcitizen.tools/Railgun [вики]; Arlington — патч 4.10.0, https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики, пересказ патчноутов CIG].

- Цена P4-AR: 4 138–4 852 aUEC в 16 магазинах; Arclight ~1 010–1 073 в 24 магазинах. Scourge, Zenith, Parallax в магазинах не продаются — только лут и крафт. https://starcitizen.tools/P4-AR_Assault_Rifle , https://starcitizen.tools/Railgun [вики]
- Scourge — «первое личное противотехническое оружие в игре», с Alpha 3.0.0. В описании: «Equally devastating to larger threats and hostile vehicles». https://starcitizen.tools/Railgun [вики]
- У Parallax перегрев зависит от температуры окружающей среды: «It's overheat is influenced by the temperature of the environment the player is in». https://starcitizen.tools/Parallax_Rifle [вики]
- Vendetta HMG (4.10): ленточный тяжёлый пулемёт, работает только с суперхеви-бронёй BUL-H4 и рюкзаком-патронником; союзник может перезарядить рюкзак трактор-лучом. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]

### 1.3. Боеприпасы, магазины, батареи

- Баллистика ест магазины, энергия — батареи, но обе устроены одинаково: и то и другое — съёмный предмет-«магазин» размера S1 в порту оружия. https://starcitizen.tools/Parallax_Rifle , https://starcitizen.tools/P4-AR_Assault_Rifle [вики]
- Alpha 3.23 (май 2024): «ammo repooling» и **перезарядка из рюкзака**. Сначала берутся магазины с брони, затем из рюкзака — это дольше. HUD показывает, откуда будет следующая перезарядка и сколько патронов всего. Пустые магазины выбрасываются. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики, пересказ CIG]
- Зачем: «This allows you to keep in the combat, in the action, without having to go through inventory menus» — Zac Preece, systems designer. https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard [CIG через обзор]
- В 4.0 у брони уменьшили внутренний объём: ноги и торс вмещают меньше, рюкзаки — примерно на 50 % больше. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 [вики]

### 1.4. Обвесы

- Порты P4-AR: магазин S1, оптика S1–2, ствол S2, подствольник S1–2. https://starcitizen.tools/P4-AR_Assault_Rifle [вики]
- Типы обвесов на вики: дульные (35 страниц), оптика (48), подствольные (10), магазины (57), насадки мультитула (5). Числовых эффектов на категорийной странице нет. https://starcitizen.tools/Weapon_attachments [вики]
- Из патча 3.23: оптика 1x–3x увеличивает время прицеливания на 15 %, 4x — на 20 %; от 8x — блик, видимый цели; подствольный лазер снижает разброс на 12,5 %. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]

### 1.5. Отдача и управление оружием

- Процедурная отдача на всё оружие, включая лазерное (3.23). Pascal Greim, gameplay programmer: «I think you need recoil in order to balance the game and make it fun for everybody»; цель изменений — «will bring the FPS combat to AAA standard». https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard [CIG через обзор]; то же у TweakTown (у них опечатка «Alpha 2.32»): https://www.tweaktown.com/news/96753/star-citizens-first-person-shooting-gets-backpack-reloading-and-major-overhaul/index.html [обзор]
- Динамический прицел следует за стволом и требует боевого шлема; хитмаркеры различают тело, голову и убийство. В ADS разброс убран полностью. FPS-оружие больше не вызывает стаггер. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]
- Отдача в данных — это несколько параметров: Recoil Smoothness, Recoil Handling, Recoil Kick; при крафте детали (рама, приклад, ствол) сдвигают их на доли процента. https://starcitizen.tools/P4-AR_Assault_Rifle [вики]
- Ранний дизайн (2015): три стойки — Lowered, Ready, ADS; выносливость тратится на бег, перелезание и задержку дыхания; задержка дыхания до 10 с при полной выносливости и около 1 с при пустой; тяжёлая броня быстрее ест выносливость. Цитата: «Soldiers must control their breathing in order to fire more accurately». https://starcitizen.tools/Comm-Link:Design_Notes_-_FPS_Stances_%26_Breathing [CIG]
- Осечки (Monthly Report, февраль 2025): у скорострельного оружия добавлены мелкие осечки с настраиваемой паузой, на мелкие и крупные осечки — кулдауны. https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_February_2025 [CIG]
- Износ оружия обещан «в будущем», в 3.23 его нет. https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard [обзор]
- Core Gameplay работает над тем, насколько вскидывание оружия «ломает» поток боя (май 2025). https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_May_2025 [CIG]

### 1.6. Ношение оружия, инвентарь, клавиши

- Раскладка с 3.23: основное/вторичное — 1 и 2, пистолет — 3, расходники — 4, мультитул — 5, без оружия — 6, метательное — G, нож — V, кастомизация оружия — J, наклоны — Q/E. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]
- Оружие висит на броне: основное и вторичное — в слотах торса, пистолет — в своём слоте; на смерти активное оружие «автоматически убирается в кобуру». https://starcitizen.tools/Citadel_Core_Base [вики]; https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/ [обзор, пересказ CIG]
- Personal Inventory (с 3.15) «physicalizes everything owned by the player»; вес и размер ограничивают снаряжение. https://api.star-citizen.wiki/comm-links/18338 [CIG]
- Actor status: еда, питьё и температура. Jonny Jacevicius, senior FPS systems designer: «Star Citizen's not a survival game in the traditional sense». https://www.pcgamer.com/heres-how-star-citizen-is-planning-to-implement-survival-mechanics [CIG через обзор]
- С 4.10 действует крафт FPS-оружия и брони по чертежам; при обмене у Wikelo теперь выдают постоянный чертёж. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]. На CitizenCon 2955 CIG сказала, что крафтовое снаряжение может быть сильнее магазинного, а качество материала влияет на характеристики и износ. https://theimpound.com/blogs/star-citizen-news/citizencon-direct-2955-complete-guide [обзор]

### 1.7. Дисторсия против людей

- «The exact mechanics of distortion damage to players is not known». Видимые эффекты — помехи HUD и сбои EVA-двигателей. https://starcitizen.tools/Distortion_damage [вики]
- Против кораблей и компонентов работает понятная модель: ёмкость, задержка, восстановление. Задержка S1/S2/S3 — 1,5 / 3,0 / 4,5 с; щиты держат 95 % дисторсии. https://starcitizen.tools/Distortion_damage [вики]

[вывод] У SC размер оружия = порт на броне. Это прямо ложится на модульное правило Cascade: оружие — модуль, броня — шина с портами, порт ограничивает размер. Энергия и баллистика в SC различаются в основном цифрами (батарея вместо магазина, перегрев от среды), а не механикой — там есть место для нашей глубины.

---

## 2. Броня

### 2.1. Классы и снижение урона

| Класс | Пример | Снижение урона (PHY/ENG) | Температура | Масса |
|---|---|---|---|---|
| Лёгкий | Field Recon Core | 20 (STN 30, IMP 10) | −32…+62 °C | торс 3 кг |
| Средний | ORC-mkX, Artimex, Aril | ~30 % (крафт ORC — до 33 %) | ORC ~−61…+91 °C | — |
| Тяжёлый | Citadel Core, ADP-mk4, Morozov-SH | 40 (STN 60, IMP 35); ADP крафт — до 46 % | Citadel −80…+110 °C | торс 7 кг |
| Суперхеви | BUL-H4 (цельный костюм) | 78–88 по типам | −70…+100 °C | 160 кг |
| Тяжёлая утилитарная | Pembroke (жара), Novikov (холод) | ~25 % | Pembroke ~−75…+225; Novikov ~−225…+75 | — |

Источники: https://starcitizen.tools/Field_Recon_Suit_Core , https://starcitizen.tools/Citadel_Core_Base , https://starcitizen.tools/BUL-H4_Armor [вики]; средний класс, крафт и утилитарные — https://expcarry.com/star-citizen-best-armor-guide (4.10.2, 15.10.2026) [обзор].

- Защита действует только на закрытую часть тела, проценты разных деталей не суммируются. https://expcarry.com/star-citizen-best-armor-guide [обзор]
- Радиация отделена от температуры: защита ~26 000–26 800 REM, очистка 145,8 REM/с (одинаково у лёгкого торса и BUL-H4). https://starcitizen.tools/Field_Recon_Suit_Core , https://starcitizen.tools/BUL-H4_Armor [вики]
- У брони есть отрицательная перегрузочная стойкость (G resistance): лёгкий −0,125, тяжёлый −0,5. Тяжёлая броня хуже для пилота. https://starcitizen.tools/Citadel_Core_Base [вики]
- В 3.23 «naked damage multiplier» снижен на 50 %: голый игрок теперь получает меньше урона, разрыв с бронёй уменьшился. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]

### 2.2. Вес, выносливость, переносимость

- Универсального процента замедления нет: тяжёлая броня снижает ловкость и повышает расход выносливости. https://expcarry.com/star-citizen-best-armor-guide [обзор] [не проверено: точных чисел нет ни в одном открытом источнике]
- Вместимость: лёгкий торс Venture — 4 магазина, рюкзак S1; ORC-mkX — 6 магазинов, рюкзак S1–2; тяжёлый Morozov — 8 магазинов, рюкзак до S3. https://expcarry.com/star-citizen-best-armor-guide [обзор]; совпадает с вики по Citadel (8 магазинов) и Field Recon (4). [вики]
- BUL-H4 (4.10): «trades mobility for defense», носит самое тяжёлое оружие. NPC в суперхеви больше не пытаются занимать укрытия. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]; https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026 [CIG]

### 2.3. Шлемы, поддоспешники, среда

- Шлем: при надевании и снятии запускается загрузка или выключение HUD визора; без боевого шлема нет динамического прицела и хитмаркеров. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]
- Поддоспешники, торс и рюкзак могут нести EVA-двигатели; топливо EVA ограничено, а без него тягу даёт кислород скафандра; Nitroxy Pen пополняет и то и другое. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]
- Неподходящий костюм на планете вызывает гипо- или гипертермию: сначала визуальные эффекты, при бездействии — смерть. https://www.pcgamer.com/heres-how-star-citizen-is-planning-to-implement-survival-mechanics [обзор]
- Экстремальная температура ускоряет отсчёт до смерти в состоянии «выведен из строя». https://api.star-citizen.wiki/comm-links/18400 [CIG]
- В работе стелс-броня и новая тяжёлая броня (2025). https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_February_2025 , https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2025 [CIG]

[вывод] Броня в SC — это три оси одновременно: защита по типам урона, климат-радиация и вместимость (магазины, рюкзак, утилиты). Для Cascade это хороший образец «модуля с несколькими параметрами», где выбор брони — это выбор роли, а не только «больше цифр».

---

## 3. Здоровье и медицина

### 3.1. Как развивался дизайн

- 2014: 10 частей тела, «there is no “overall health”»; двуручное оружие требует обеих рук не в состоянии Ruined; полевые средства «cannot rebuild tissue», и с каждым применением лечат хуже. https://robertsspaceindustries.com/comm-link/engineering/14318-Healing-Your-Spacemen [CIG]
- 2018 (3.2): у каждой конечности свой запас, плюс общий; состояния Normal → Hurt → Damaged → Ruined; голова и торс критичны; кровотечение — урон со временем. Про MedPen той поры: «doesn't allow you to heal anyone but yourself, which is a big issue in terms of cooperative gameplay». https://robertsspaceindustries.com/comm-link/engineering/16671-The-Shipyard-Medical-Gameplay [CIG]
- 2021 (3.15 «Deadly Consequences»): раненый игрок попадает в состояние «downed», может позвать помощь и быть поднят; травмы 3 тяжестей на 6 частях тела; больницы T1–T3; Blood Drug Level. Ключевая цитата: «all body damage must eventually be healed at a medical facility». https://api.star-citizen.wiki/comm-links/18338 [CIG]; https://api.star-citizen.wiki/comm-links/18400 [CIG]
- 2025 (4.3.1): MedGel, «импринты», маяки спасения за 15 000 aUEC. Полный гайд CIG: https://api.star-citizen.wiki/comm-links/20750 [CIG]

### 3.2. Травмы по частям тела (актуально, 4.3.1+)

Нумерация обратная: **T3 = лёгкая, T2 = средняя, T1 = тяжёлая.**

| Часть | T3 (лёгкая) | T2 (средняя) | T1 (тяжёлая) |
|---|---|---|---|
| Руки | труднее целиться, слабее рукопашная | хуже бросок | «arm lock»: нельзя держать предметы и оружие |
| Ноги | медленнее движение | хромота | вынужденно лёжа: нельзя встать или присесть |
| Торс | меньше выносливости и её восстановления, хрип | кашель кровью | хромота |
| Голова | размытие, глухой звук, дольше выход из оглушения | — | хромота |

- Все травмы снижают максимальное здоровье. T3 лечится на месте или на любой медкровати; T2 можно стабилизировать на месте, вылечить — на кровати T2 или выше; T1 вылечить — только на T1. https://api.star-citizen.wiki/comm-links/20750 [CIG]
- 4.4: случайный шанс травмы убран, теперь травма — при пересечении порога; порог примерно в 1,5 раза выше. Цель CIG: травмы должны отражать время в бою и служить сигналом «пора отдохнуть». https://www.pcgamesn.com/star-citizen/alpha-4-4-update-player-injuries [обзор, пересказ CIG]
- В 4.0 шанс травм T2 и T3 немного снижен. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 [вики]

### 3.3. Выведен из строя (incapacitated) и спасение

- При 0 % здоровья игрок падает, запускается таймер; длина таймера в открытых источниках не указана [не проверено]. Таймер короче при новом уроне, кровотечении и экстремальной температуре. https://api.star-citizen.wiki/comm-links/18400 , https://api.star-citizen.wiki/comm-links/20750 [CIG]
- Поднять: MedPen (Hemozal) — до 50 % здоровья (3.15); медпушка или медицинская насадка мультитула; радиус медлуча 5 м. https://api.star-citizen.wiki/comm-links/18400 [CIG]
- Таймер вышел — смерть, регенерация в точке импринта; тело можно лутать. https://api.star-citizen.wiki/comm-links/20750 [CIG]
- Добить упавшего — значит забрать его лут. https://www.neowin.net/news/star-citizen-alpha-315-comes-with-enhanced-medical-and-looting-gameplay/ [обзор]
- Маяк спасения: клавиша M, контракт в Contracts Manager, награда автоматически 15 000 aUEC. Спасатель может стабилизировать, увезти на корабельную медкровать или сдать в Emergency Medical в медицинском ангаре. https://api.star-citizen.wiki/comm-links/20750 [CIG]
- Маяки — в числе «widely reported issues» (август 2025). https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2025 [CIG]

### 3.4. Препараты и Blood Drug Level (BDL)

| Препарат | Действие |
|---|---|
| Hemozal (MedPen) | останавливает кровь, лечит до текущего максимума, поднимает упавшего |
| Demexatrine (AdrenaPen) | усталость мышц, сотрясение |
| Roxaphen (OpioPen) | симптомы тяжёлых травм рук и ног, мешающие движению |
| Sterogen (CorticoPen) | слабость мышц, повреждения дыхания (торс) |
| Resurgera (DetoxPen) | снижает BDL, смягчает передозировку |
| Canoiodide | симптомы радиации |

https://api.star-citizen.wiki/comm-links/20750 [CIG]; названия пенов — https://www.starcitizen.tools/Blood_drug_level [вики]

- Порог передозировки **расходится по источникам**: гайд CIG к 4.3.1 — 50 % (медленнее движение, размытие, раскачка оружия, урон со временем); патчноуты 3.15 и вики — 100 %, а урон растёт от 100 до 200 %. https://api.star-citizen.wiki/comm-links/20750 [CIG, новее]; https://api.star-citizen.wiki/comm-links/18400 [CIG, 2021]; https://www.starcitizen.tools/Blood_drug_level [вики]. Алкоголь тоже поднимает BDL. [вики]
- Медпушка CureLife (ParaMed): базовый режим — Hemozal; продвинутый — дозирование пяти препаратов и диагностика травм. https://api.star-citizen.wiki/comm-links/20750 [CIG]. Показана в ISC «Sweet Child of Mine» (2020-10-22): https://www.youtube.com/watch?v=g2FhlSDG2Eg [вики]

### 3.5. Медкровати, импринты, MedGel, регенерация

| Кровать | Лечит | MedGel | Радиус регенерации |
|---|---|---|---|
| T3 | лёгкие | 200 cSCU | 50 км |
| T2 | лёгкие + средние | 400 cSCU | 8 000 км |
| T1 | все | 600 cSCU | 750 млн км (750 000 000 000 м) |

https://api.star-citizen.wiki/comm-links/20750 [CIG]; та же таблица — https://starcitizen.tools/Medical_beds [вики]. Пересказ The Impound даёт для T1 150 000 000 м — расходится с CIG. https://theimpound.com/blogs/the-impound-news/design-brief-medical-gameplay [обзор]

- Регенерация стоит 100 cSCU MedGel; лечение: лёгкая — 5, средняя — 10, тяжёлая — 20 cSCU, платится один раз по самой тяжёлой травме. Восстановление здоровья, остановка крови и стабилизация MedGel не тратят. Больницы и клиники от MedGel не зависят. https://theimpound.com/blogs/guides/star-citizen-medical-beds-regeneration-medgel-and-rescue [обзор]; https://api.star-citizen.wiki/comm-links/20750 [CIG]
- MedGel — обязательное условие регенерации: «the addition of MedGel, which will be required to allow respawning». https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2025 [CIG]
- Импринт: по умолчанию — больница у дома; можно перенести на клинику, корабль или машину с медкроватью. Если кровать уничтожена, пуста или вне радиуса — откат домой. https://api.star-citizen.wiki/comm-links/20750 [CIG]
- Корабли: Galaxy (медмодуль) — 8 кроватей; Apollo — модульные (2×T1, 4×T2 или 6×T3); Idris — T2 + 4×T3; Carrack, 890 Jump, Terrapin Medic — T2; Cutlass Red — 2×T3; Pisces C8R, Clipper — T3; наземные: Auxilia — T2, Ursa Medivac — T3. https://starcitizen.tools/Medical_beds [вики]
- Apollo Q&A (2025-09-20): «Cost is dependent on the bed, not the ship»; более низкие тиры ценны пропускной способностью регенерации, а не лечением. https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Apollo_-_2025-09-20 [CIG]
- Медкровати лечат и радиацию (май 2025). https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_May_2025 [CIG]

### 3.6. Планы и Death of a Spaceman

- «Life, Death, and Life Again Beyond 4.3.1»: несколько импринтов сразу и выбор точки регенерации; категории — посадочная зона, корабль/машина, домашняя база, временная (POI); возможные кулдауны и лимиты; права владельца кровати (только я / друзья / пати / орг); разрушаемые кровати, разрушение стирает импринты. Медицина «rightly aimed at preventing death»; это «not the comprehensive Death of a Spaceman». https://api.star-citizen.wiki/comm-links/20755 [CIG]
- Death of a Spaceman (2013, Chris Roberts): персонаж может «умереть» несколько раз — «at least half a dozen times if not more»; число скрыто; после окончательной смерти имущество уходит наследнику, репутация переходит ослабленной. «You can't have light with dark and you can't have reward without risk». Против лёгкого клонирования: «Death is just a financial and time inconvenience that has no further consequences». https://starcitizen.tools/Comm-Link:Death_of_a_Spaceman [CIG]
- В 2018 цель «show how many deaths and respawns your character has experienced» ещё подтверждалась. https://robertsspaceindustries.com/comm-link/engineering/16671-The-Shipyard-Medical-Gameplay [CIG]. Свежих подтверждений полной перманентной смерти в источниках 2025–2026 я не нашёл [не проверено].

[вывод] Сильнейшее в медицине SC — это «спасение как контракт» (маяк с наградой) и точки возрождения как ресурс (MedGel, радиус, права). Для Cascade («смерть → новое тело, снаряжение остаётся на месте смерти») это почти готовая модель: тело — это импринт, кровать — модуль, MedGel — топливо возрождения.

---

## 4. Время убийства (TTK) и темп

- Измеренного TTK в секундах я в открытых источниках не нашёл [не проверено]. Есть косвенные цифры из патча 3.23:
  - пистолет Koda: «три выстрела в грудь для среднего, четыре для тяжёлого»;
  - снайперки больше не убивают одним выстрелом в тело, у пуль сильнее снижение траектории;
  - выстрел в плечо больше не засчитывается как в голову; одна пуля больше не бьёт сразу несколько частей тела;
  - взрывы бьют по нескольким частям тела, у рейлгана урон по людям 5,5 → 10, радиус 2,5 → 8 м.
  https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]
- [вывод, на допущении, не проверено] Если запас здоровья ~100, то P4-AR (12 урона × 13,5 выстр./с) по торсу в тяжёлой броне (−40 %) убивает примерно за 14 попаданий, около 1 с непрерывного огня. Это темп «быстрого» тактического шутера, а не «медленного».
- Star Marine (с 2.6, 2016): **Elimination** — каждый сам за себя, побеждает больше всех убийств; **Last Stand** — Marines против Outlaws, удержание контрольных точек (у PCGamesN — четыре терминала). Карты — OP Station Demien и Echo Eleven; до 24 игроков; патроны и гранаты из ящиков, лечение из настенных раздатчиков MedPen. https://api.star-citizen.wiki/comm-links/16322 [CIG]; https://pcgamesn.com/star-citizen/star-citizen-star-marine-patch-26 [обзор]
- 3.18: для Last Stand нужно 2 игрока вместо 6; из Elimination убрана камера от третьего лица. https://api.star-citizen.wiki/comm-links/19126 [CIG]
- 3.20: Gun Rush (оружие меняется после каждого убийства) и Single Weapon Elimination; Kareah — первая карта, взятая из PU; переписан модуль спавна и снаряжения; удержание кнопки — летальный тейкдаун, нажатие — нелетальный. https://api.star-citizen.wiki/comm-links/19466 [CIG]
- В Arena Commander FPS-режимы: Elimination до 12 игроков, Control — две команды до 12. https://support.robertsspaceindustries.com/hc/en-us/articles/360003091714 [CIG]
- Жалобы игроков на TTK и «баллистическую мету» в 2026 году касаются в основном кораблей. Ветки Spectrum отдаются без текста, виден только заголовок: «Why the increasing TTK, Ballistic meta, and massive nerfing of fighter weaponry…» (10.07.2026). https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/why-the-increasing-ttk-ballistic-meta-and-massive- [игроки, только заголовок]; «The FPS balance developer is doing a great job» (02.03.2026). https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/the-fps-balance-developer-is-doing-a-great-job [игроки, только заголовок]
- PC Gamer о FPS в показе Squadron 42 (2023): петля «pop up from cover, hold the reticle over an enemy for a bit, and then hide and reload»; «No surprises in the first-person shooting»; плюс — разрушаемые укрытия и клин оружия. https://pcgamer.com/star-citizen-squadron-42-deep-dive-reaction [обзор]

[вывод] Официального лозунга «медленнее и тактичнее» для FPS я в открытых источниках не нашёл. Темп в SC задают не HP, а то, что вокруг: травмы, перезарядка из рюкзака, ограничение магазинов, лечение, которое требует времени и препаратов. Для Cascade лучше управлять темпом через «стоимость ошибки» (травмы, выносливость, патроны), чем через «губку для пуль».

---

## 5. Локации

### 5.1. Бункеры (UGF) и наземные базы

- Типы миссий: помочь охране (добить или отбить волны), зачистить занятый объект, зачистить с мирными, «защитить и вернуть» (довезти датапады до точки), уничтожить наркотики. Охрана может перебегать линию огня; стрельба по союзной охране срывает миссию; непроверенные предложения могут попросить атаковать законную охрану. https://theimpound.com/blogs/guides/star-citizen-bunker-missions-guide [обзор]
- Вход — лифт; турели могут стрелять по игроку; после сдачи миссии в UGF есть 15 минут, чтобы уйти. https://theimpound.com/blogs/guides/star-citizen-bunker-missions-guide [обзор]
- 3.15: в миссиях защиты 3 волны с паузами по 1 минуте; в сборе — 3 ящика. https://api.star-citizen.wiki/comm-links/18400 [CIG]
- 4.0: FPS-ИИ менее точен на дистанции и «прощает» дольше с момента, когда видел игрока; исправлено отсутствие ИИ в UGF. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 [вики]
- Карточка Hurston Dynamics Storage Facility — заглушка без планировки. https://starcitizen.tools/Hurston_Dynamics_Storage_Facility [вики]

### 5.2. Contested Zones (Pyro, Alpha 4.0, декабрь 2024)

- «free-fire PvPvE areas» на трёх станциях Pyro: Checkmate, Orbituary, Ruin Station (Ghost Arena). https://starcitizen.tools/Contested_Zones [вики]
- Chris Roberts: «Contested Zones within the major stations in Pyro—each heavily manned by a gang faction»; награды «in the depths of their vaults»; игрокам приходится «either help or battle your fellow players». https://starcitizen.tools/Comm-Link:Letter_from_the_Chairman_-_2024-12-19 [CIG]
- Как устроен поход: двери на предохранителях, цветные ключ-карты (красные Supervisor — с астероидных баз PYAM-SUPVISR-3-4/3-5, синие Security — в Checkmate и Orbituary), именные ключи Ruin; двери с расписанием; 7 «компбордов» с трёх станций; сдача в Executive Hangar PYAM-EXHANG-0-1 по зелёным и красным огням; награда — корабль одному игроку, а также FPS-оружие или компоненты класса A. https://theimpound.com/blogs/guides/star-citizen-contested-zones-guide [обзор]; https://starcitizen.tools/Contested_Zones [вики]
- Дизайн (стрим 2024): несколько входов изнутри и снаружи станции, несколько путей отхода; ключи, починка предохранителей, двери с таймером; короткая цель (войти, убить, залутать, уйти), средняя (финальная комната), длинная (несколько зон); глубже — лучше награда, умер глубоко — возвращайся за телом; ловушки — растяжки, взрывные бочки, огонь, радиация; ручные копионы у врагов; тестировали на группах 4–5, но зона вмещает 40+. Образец — «открытые» подземелья старых MMO (EverQuest), а не инстансы WoW/FFXIV. https://simulationdaily.com/news/star-citizen-contested-zones-asteroid-bases/ [обзор, пересказ CIG]
- Лор Pyro: на Ruin Station «whoever has the most guns wins». https://starcitizen.tools/Comm-Link:Galactic_Guide_-_Pyro [CIG, лор]

### 5.3. Jumptown

- Началось с бага: игроки толпой воевали за наркоприток на Yela (2019); потом стало событием. https://www.starcitizen.tools/Jumptown_(event) [вики]
- Jumptown 2.0: укрытия и огневые точки на крыше; ящик с товаром появляется раз в 30 с, но таймер стартует только после того, как предыдущий ящик забрали, — это заставляет держать точку; ящики физические, носить трактор-лучом; две стороны: законная (CrimeStat 0, сдать в LEO-порт) и незаконная (вступительный взнос, продажа на Grim HEX). https://api.star-citizen.wiki/comm-links/18464 [CIG]

### 5.4. Станции и городские бои

- Siege of Orison (3.17.2): платформы Solanki, Brushwood, Hartmoore, Admin Center, финал на грузовой барже; на каждой — лейтенант Nine Tails с кодом; локальные IFF-глушители ПВО; T3-медкровати на платформах; финал — лабиринт контейнеров. https://api.star-citizen.wiki/comm-links/18748 [CIG]
- Siege of Orison V2 (4.10, 26.08.2026): инстансная FPS-миссия до 4 игроков; медкровати-чекпоинты без MedGel и без лимита. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]; MassivelyOP называет её «a more intimate affair and a pure FPS battle». https://massivelyop.com/2026/08/27/star-citizen-revives-siege-of-orison-adds-a-new-ship-and-fixes-nearly-500-bugs-with-alpha-4-10/ [обзор]. В планах CitizenCon было 15–30 игроков. https://theimpound.com/blogs/star-citizen-news/citizencon-direct-2955-complete-guide [обзор]
- Публичный стрим Siege of Orison (05.08.2026) развалился: десинхрон, оружие, инвентарь, ИИ, прогресс миссии. ИИ — «slow, idle, frozen, or inconsistent». https://finalboss.io/star-citizens-siege-of-orison-stream-exposed-a-bigger-alpha-4-10-problem [обзор]; реакция фанатов — https://www.gamesradar.com/uk/games/mmo/star-citizen-stream-lifts-veil-on-the-usd1-billion-crowdfunded-games-buggy-state-after-14-years-in-development-and-neither-devs-nor-fans-seem-impressed-such-a-s-show/ [обзор/игроки]
- 3.18: миссия Retake Location (Kareah) — когда точку атакуют, любой может законно зачистить её и получить бонус за убийства; Platform Assault на Orison с 3 уровнями сложности (от одного до трёх зданий). https://api.star-citizen.wiki/comm-links/19126 [CIG]
- Levski «Municipal Works» — первые настоящие инстансные «подземелья» для групп с сохраняемым прогрессом. https://finalboss.io/star-citizens-2026-roadmap-instanced-raids-nyx-and [обзор]

### 5.5. Абордаж, двери, взлом, невесомость

- Взлом: криптоключ — расходник для взлома терминалов. Tigersclaw: 3 заряда, время взлома ×0,75, 50 % шанс ошибки, цена ~2 550. https://starcitizen.tools/Cryptokeys , https://starcitizen.tools/Tigersclaw [вики]. Взлом дверей кораблей в открытых источниках не описан [не проверено].
- 2017: чужой люк можно было открыть, только если владелец сам открыл какой-нибудь люк; замков не было. https://pcgamer.com/star-citizen-diary-part-3-how-hard-is-it-to-sneak-onto-other-peoples-ships [обзор, устарело]
- Миссия «Retake Boarded Vessel» (Caterpillar, 4.10.3 PTU): подлёт в EVA, враги у грузового проёма, после боя — починка реактора ремонтным инструментом; энергетическое оружие плохо стреляло сквозь щит у входа. https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide [обзор]
- Ранний абордаж: ISC «Mission Control» (2019-11-07) про миссию «Hijacked 890 Jump». https://www.youtube.com/watch?v=2MSgAlQW9NQ [вики]
- Невесомость: EVA T2 (3.23) — ограниченное топливо, внутри помещений EVA медленнее, стрейф манёвреннее. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 [вики]. Ранняя демонстрация (2014): движение «push and pull», вдохновлённое фильмом «Гравитация»; гравитацию на корабле можно отключить или повредить. https://cinemablend.com/games/Star-Citizen-FPS-Demo-Showcases-Hazards-Zero-G-Combat-68161.html [обзор]
- Внутри кораблей в 4.0 бывают пожары (тема ISC, август 2024). https://inara.cz/morps/article/38952?page=4 [обзор]

### 5.6. Обломки, ксеноугроза, вандулы

- 3.18: 30 заброшенных аванпостов, место крушения на Daymar, поселение у обломков Reclaimer; обломки кораблей в космосе; Persistent Entity Streaming — каждый динамический объект сохраняется на шарде. https://api.star-citizen.wiki/comm-links/19126 [CIG]
- XenoThreat (3.12.1, 2021): в фазе 2 — FPS-пираты на обломках с проблемами ИИ; в фазе 3 FPS и сальваж не влияли на исход. Tony Zurovec: «Players have very limited and shallow friend or foe identification systems (IFF)». Переходы между физическими сетками убивали игроков в EVA. https://api.star-citizen.wiki/comm-links/18028 [CIG]
- Tactical Strike (4.8, май 2026): космическая фаза (реле, охладители, ядро) переходит в наземный штурм станции и эскорт заложника; против систем станции энергия неэффективна, нужна баллистика. https://www.digitalcitizen.life/star-citizen-alpha-4-8-adds-a-large-co-op-rescue-mission-against-the-vanduul/ [обзор]
- Nyx (4.4, ноябрь 2025): первое появление вандулов в PU — в космосе; цепочка «Welcome to Nyx» включает наземный и абордажный бой. https://theimpound.com/blogs/star-citizen-news/citizencon-direct-2955-complete-guide [обзор]. Пешие вандулы есть только в Squadron 42 (кадры ниже, раздел 9).

[вывод] Лучшее, что можно взять из локаций SC: (1) «входов много, выходов много», (2) двери и ключи как цепочка, разнесённая по нескольким местам, (3) таймер, который заставляет держать точку (Jumptown), (4) инстанс на 4 игроков для чистого FPS-опыта.

---

## 6. Лут

- 3.15: снаряжение остаётся на месте смерти; «These dropped items can be looted by other opportunistic players»; ящики с лутом генерируются по всему миру; лутаются и NPC. https://api.star-citizen.wiki/comm-links/18338 [CIG]
- Лут на трупе лежит 2 часа; можно брать по одному предмету; от уничтоженной машины остаётся большой ящик с её грузом; содержимое ящиков, шкафчиков и коробок случайно и зависит от места. https://api.star-citizen.wiki/comm-links/18400 [CIG]
- Item Recovery T0 (4.1, март 2025): игрок возрождается в том, что было **надето** (оружие, броня, магазины, медпены); содержимое **рюкзака** остаётся на трупе и лутается; надетое видно на трупе, но взять нельзя (против дюпа); смерть в посадочной зоне — всё сохраняется. https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/ [обзор, пересказ CIG]; https://old.lemmy.world/post/26346848 [игроки, копия поста CIG]
- План T1: регистрация снаряжения за плату; надетое больше не возвращается само, его надо забирать в точке; добытое или украденное работает, пока владелец не заберёт или не заявит о краже, потом его выключает «Dead Man Switch»; CIG хочет убрать возможность «выйти из опасной ситуации, чтобы сохранить снаряжение». T2: заблокированное можно продать, разобрать на материалы или восстановить — путь для пиратства. https://old.lemmy.world/post/26346848 [игроки, копия поста CIG]
- 4.11 (октябрь 2026): пока только новый интерфейс получения через грузовой лифт; восстановление корабельных обвесов, срочные доставки и таймеры отложены. https://theimpound.com/blogs/star-citizen-news/star-citizen-4-11-item-recovery-freight-elevator-ship-loadouts [обзор]
- 4.10: оружейные тайники содержат вдвое больше; крупные обвесы — обычная находка; таблицы редкости сжаты, чтобы низкие тиры не размывали высокие; MedGel почти гарантирован в редких медконтейнерах. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]
- Contested Zones и 4.0: лут привязан к прогрессии по токенам; редкое — в самых опасных местах; добычу с корабля вывозят грузовым лифтом. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 [вики]; https://simulationdaily.com/news/star-citizen-contested-zones-asteroid-bases/ [обзор]
- Persistent Universe против Star Marine и Arena Commander: в «симуляторах» нет лута и потерь, снаряжение берётся из ящиков на карте. https://api.star-citizen.wiki/comm-links/16322 [CIG]

[вывод] «Надетое против рюкзака» — простое и сильное правило риска: в бой несёшь своё, а добыча живёт в рюкзаке и отбирается. В Cascade, где снаряжение лежит на месте смерти, тот же принцип можно сделать мягче (тело — это «сейф» на время) или жёстче (всё лежит на трупе).

---

## 7. Искусственный интеллект

- Subsumption — инструмент, в котором дизайнеры собирают поведение ИИ; в 2023 появились узлы flowgraph для всех назначений Subsumption. https://starcitizen.tools/Comm-Link:Squadron_42_Monthly_Report_-_May_2023 [CIG]
- Работа над человеческим боевым ИИ в 2025 году: управление патронами, укрытия, первая реакция — цель «stabilize and reach 'gold standard' for each»; NPC анимированно реагируют на потерю укрытия; прицел смещается на видимую часть тела (торс, потом голова); звук тейкдауна поднимает тревогу у ближних NPC; медик-NPC. https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_May_2025 [CIG]
- Февраль 2025: понятная обратная связь о состоянии тревоги, чтобы игрок мог прокрасться; сценарии «заметил — зовёт подмогу»; точность растёт с начала боя. https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_February_2025 [CIG]
- Август 2025: подготовка к выстрелу, валидатор огня для заряжаемого оружия, реакции на уничтожение уязвимых мест и на дисторсию, координация группы через лидера. https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2025 [CIG]
- Июль 2026 — список исправленных проблем показывает, что ломалось: NPC в одиночном огне копили паузу между выстрелами до 10+ с; ИИ не слышал лазерные выстрелы над головой; NPC, опустошивший магазин перед лестницей, сдавался внизу; суперхеви лезли в укрытия. https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026 [CIG]
- 4.0: ИИ менее точен издали, «прощает» дольше. https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 [вики]. 3.15: ИИ больше не стреляет сквозь других ИИ. https://api.star-citizen.wiki/comm-links/18400 [CIG]
- Главная проблема — сервер: CIG объясняет задержки реакции ИИ в основном подвисаниями серверного мешинга, особенно когда подгружается много объектов. https://massivelyop.com/2026/10/24/star-citizens-latest-qa-video-discusses-fighting-bugs-server-stutters-and-desync-problems/ [обзор, пересказ CIG]. То же в разборе XenoThreat: производительность сервера влияла на время реакции ИИ. https://api.star-citizen.wiki/comm-links/18028 [CIG]
- 4.10: ИИ застревал в комнатах спавна; бойцы Contested Zones появлялись без оружия и брони; турели не стреляли. https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 [вики]
- Ранняя работа о боевом ИИ: ISC «Enemy Mine» (2020-06-18), https://www.youtube.com/watch?v=J8hoEbs4krE ; реакции на «downed»: «Wear and Tear Affair» (2022-04-28), https://www.youtube.com/watch?v=Hhy5Ti0o7S8 [вики]

[вывод] Урок SC: ИИ ломается не в «умности», а в синхронизации с сервером и в мелких состояниях (патроны, лестницы, укрытия). Для среза Cascade ИИ рейдеров лучше строить на малом числе ясных состояний (тревога видна игроку, «зовёт подмогу», «прячется при потере укрытия») и тестировать под нагрузкой, а не только в редакторе.

---

## 8. Заявления CIG (короткие цитаты)

| Цитата | Кто, где | Ссылка | Вес |
|---|---|---|---|
| «will bring the FPS combat to AAA standard» | Pascal Greim, gameplay programmer, 2024 | https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard | [CIG] |
| «I think you need recoil in order to balance the game and make it fun for everybody» | Pascal Greim, 2024 | то же | [CIG] |
| «This allows you to keep in the combat, in the action, without having to go through inventory menus» | Zac Preece, systems designer, 2024 | то же | [CIG] |
| «Star Citizen's not a survival game in the traditional sense» | Jonny Jacevicius, senior FPS systems designer, 2020 | https://www.pcgamer.com/heres-how-star-citizen-is-planning-to-implement-survival-mechanics | [CIG] |
| «all body damage must eventually be healed at a medical facility» | Comm-Link 3.15, 2021 | https://api.star-citizen.wiki/comm-links/18338 | [CIG] |
| «rightly aimed at preventing death» / «not the comprehensive Death of a Spaceman» | Comm-Link «Life, Death, and Life Again», 2025 | https://api.star-citizen.wiki/comm-links/20755 | [CIG] |
| «You can't have light with dark and you can't have reward without risk» | Chris Roberts, 2013 | https://starcitizen.tools/Comm-Link:Death_of_a_Spaceman | [CIG] |
| «Soldiers must control their breathing in order to fire more accurately» | Design Notes, 2015 | https://starcitizen.tools/Comm-Link:Design_Notes_-_FPS_Stances_%26_Breathing | [CIG] |
| «Players have very limited and shallow friend or foe identification systems (IFF)» | Tony Zurovec, 2021 | https://api.star-citizen.wiki/comm-links/18028 | [CIG] |
| «stabilize and reach 'gold standard'» (боевой ИИ) | Monthly Report, май 2025 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_May_2025 | [CIG] |
| «either help or battle your fellow players» | Chris Roberts, Letter from the Chairman, 19.12.2024 | https://starcitizen.tools/Comm-Link:Letter_from_the_Chairman_-_2024-12-19 | [CIG] |
| «Cost is dependent on the bed, not the ship» | Q&A Apollo, 20.09.2025 | https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Apollo_-_2025-09-20 | [CIG] |

Не удалось открыть с текстом: ветки Spectrum (Patch Watch «Personal Inventory» от Wayne-CIG, 13.10.2021 — https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/alpha-3-15-patch-watch-personal-inventory-amp-i/4429423) и оригинал Comm-Link 3.15 на robertsspaceindustries.com (https://robertsspaceindustries.com/en/comm-link/transmission/18338-Deadly-Consequences-Alpha-315) — отдаются без тела статьи. [не проверено]; текст 3.15 взят из зеркала.

---

## 9. Красивые образы (только ссылки)

**Видео Inside Star Citizen (ссылки со страницы https://starcitizen.tools/Inside_Star_Citizen):**
- «Armor Bearer» (2021-04-29) — концепты наборов брони: https://www.youtube.com/watch?v=X51Nth7rRrQ
- «Report Purport» (2021-09-23) — геометрия брони, лёгкая броня RRS: https://www.youtube.com/watch?v=9gYBBb_FsCE
- «Sweet Gadget of Mine» (2021-11-04) — средняя броня Quirinus Tech: https://www.youtube.com/watch?v=_gibGORnVi8
- «Physician Admission» (2021-08-12) — больницы, клиники, медлечение: https://www.youtube.com/watch?v=sIjABTCQYiA
- «Dealing With Healing» (2021-09-09) — травмы, здоровье, лечение: https://www.youtube.com/watch?v=f47-lobg1_c
- «Favoring the Bold» (2022-03-17) — медицина и лут: https://www.youtube.com/watch?v=PFUYY7KkLUY
- «Weapon of Choice» (2021-03-18) — нелетальные инструменты, медпушка, заряд для пролома, арбалет: https://www.youtube.com/watch?v=wX2F4uw1W_c
- «Danger! High Voltage!» (2020-05-28) — electron-урон: https://www.youtube.com/watch?v=B4BcHX38Cpo
- «Mission Control» (2019-11-07) — абордаж захваченного 890 Jump: https://www.youtube.com/watch?v=2MSgAlQW9NQ
- «Player Slayer» (2021-08-12) — роль PvP в PU: https://www.youtube.com/watch?v=37KWEPIAZVg
- «Enemy Mine» (2020-06-18) — боевой ИИ: https://www.youtube.com/watch?v=J8hoEbs4krE
- «The EZ-Hab of Horror» (2019-10-31) — рукопашная, перетаскивание тел: https://www.youtube.com/watch?v=KYu9je0IQdQ
- ISC про FPS 3.23 (перезарядка, отдача, прицелы, 2024): https://www.youtube.com/watch?v=CC69vfMylL8 (ссылка с https://api.star-citizen.wiki/comm-links/19834)

**Галереи starcitizen.tools (открыты списки файлов, сами картинки не скачивались):**
- Бункеры, охранные посты, датацентры (28 файлов, например «TPF Underground Bunker, Daymar, Alpha 3.17»): https://starcitizen.tools/Category:Underground_bunker_images
- Исследовательский комплекс Onyx — 54 интерьера: атриумы, лаборатории, медотсек, реактор, план этажа: https://starcitizen.tools/Category:Onyx_Facility_images
- Pyro: Ruin Station, Orbituary, концепт-арты станций, «Contested zones.jpg»: https://starcitizen.tools/Category:Pyro_system_images
- Checkmate: внешний вид, white-box станции, карта Contested Zone: https://starcitizen.tools/Checkmate_Station
- Карты Ruin, Orbituary, Checkmate и звук зон: https://starcitizen.tools/Contested_Zones
- Рейлган Scourge — промо, на ящике с тремя магазинами, скины: https://starcitizen.tools/Category:Scourge_Railgun_images
- Вандулы — концепты воинов, оружие, кадры пешего боя из Squadron 42: https://starcitizen.tools/Category:Vanduul_images
- Squadron 42 — игрок против вандула (файл найден поиском, страницу не открывал) [не проверено]: https://starcitizen.tools/File:Squadron_42_Gameplay_Reveal_-_the_player_against_a_Vanduul.png
- EVA push/pull в Squadron 42 (найден поиском) [не проверено]: https://starcitizen.tools/File:Squadron_42_Gameplay_Reveal_-_Push_and_pull_in_EVA.png
- Медотсек Apollo, арт к Q&A 2025 (найден поиском) [не проверено]: https://starcitizen.tools/File:Q%26A_-_RSI_Apollo_-_2025-09-20_-_02.jpg
- Арт к «The Shipyard: Medical Gameplay» (найден поиском) [не проверено]: https://starcitizen.tools/File:The_Shipyard_-_Medical_Gameplay_-_01.jpg
- Apollo «To The Rescue» — брошюра, рендеры в полёте (список из 24 файлов): https://api.star-citizen.wiki/rsi/comm-links/16672
- Броня с картинками в инфобоксе: https://starcitizen.tools/BUL-H4_Armor , https://starcitizen.tools/Citadel_Core_Base , https://starcitizen.tools/Field_Recon_Suit_Core

---

## Таблица источников

Дата чтения у всех — 2026-12-16.

| Название | Автор | Опубликовано | Прочитано | URL |
|---|---|---|---|---|
| Personal weapons (категория) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Personal_weapons |
| Scourge Railgun | Star Citizen Wiki | 4.10.3 | 2026-12-16 | https://starcitizen.tools/Railgun |
| P4-AR Rifle | Star Citizen Wiki | 4.10.3 | 2026-12-16 | https://starcitizen.tools/P4-AR_Assault_Rifle |
| Parallax Energy Assault Rifle | Star Citizen Wiki | 4.10.x | 2026-12-16 | https://starcitizen.tools/Parallax_Rifle |
| Zenith Laser Sniper Rifle | Star Citizen Wiki | 4.10.x | 2026-12-16 | https://starcitizen.tools/Zenith_Laser_Sniper_Rifle |
| Arclight Pistol | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Arclight_Energy_Pistol |
| Weapon attachments (категория) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Weapon_attachments |
| Distortion damage | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Distortion_damage |
| Sidearm/Personal weapon (заглушка) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Sidearm_weapon |
| Armor (disambiguation) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Armor |
| BUL-H4 Armor | Star Citizen Wiki | 4.10.x | 2026-12-16 | https://starcitizen.tools/BUL-H4_Armor |
| Citadel Core Base | Star Citizen Wiki | 4.10.x | 2026-12-16 | https://starcitizen.tools/Citadel_Core_Base |
| Field Recon Suit Core | Star Citizen Wiki | 4.10.x | 2026-12-16 | https://starcitizen.tools/Field_Recon_Suit_Core |
| Star Citizen best armor guide | expcarry | 15.10.2026 | 2026-12-16 | https://expcarry.com/star-citizen-best-armor-guide |
| Medical beds | Star Citizen Wiki | 5.0 данные | 2026-12-16 | https://starcitizen.tools/Medical_beds |
| Blood drug level | Star Citizen Wiki | — | 2026-12-16 | https://www.starcitizen.tools/Blood_drug_level |
| The Shipyard: Medical Gameplay | CIG | 20.07.2018 | 2026-12-16 | https://robertsspaceindustries.com/comm-link/engineering/16671-The-Shipyard-Medical-Gameplay |
| Healing Your Spacemen | CIG | 21.11.2014 | 2026-12-16 | https://robertsspaceindustries.com/comm-link/engineering/14318-Healing-Your-Spacemen |
| Medical Gameplay Guide (4.3.1) | CIG (зеркало) | 2025 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20750 |
| Life, Death, and Life Again Beyond 4.3.1 | CIG (зеркало) | 2025 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20755 |
| Q&A: RSI Apollo | CIG | 20.09.2025 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Q%26A_-_RSI_Apollo_-_2025-09-20 |
| Apollo To The Rescue | CIG (зеркало) | 20.07.2018 | 2026-12-16 | https://api.star-citizen.wiki/rsi/comm-links/16672 |
| Medical Beds: Regeneration, MedGel and Rescue | The Impound | 06.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-medical-beds-regeneration-medgel-and-rescue |
| Design Brief: Medical Gameplay (пересказ) | The Impound | 07.09.2025 | 2026-12-16 | https://theimpound.com/blogs/the-impound-news/design-brief-medical-gameplay |
| Alpha 4.4 player injuries | PCGamesN | 2025 | 2026-12-16 | https://www.pcgamesn.com/star-citizen/alpha-4-4-update-player-injuries |
| Death of a Spaceman | Chris Roberts / CIG | 05.02.2013 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Death_of_a_Spaceman |
| Alpha 3.15 Deadly Consequences | CIG (зеркало) | 10.11.2021 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/18338 |
| Alpha 3.15 Deadly Consequences (оригинал, без текста) | CIG | 10.11.2021 | 2026-12-16 | https://robertsspaceindustries.com/en/comm-link/transmission/18338-Deadly-Consequences-Alpha-315 |
| Star Citizen Alpha 3.15.0 (патчноуты) | CIG (зеркало) | 2021 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/18400 |
| Alpha 3.15 Patch Watch: Personal Inventory (без текста) | Wayne-CIG | 13.10.2021 | 2026-12-16 | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/alpha-3-15-patch-watch-personal-inventory-amp-i/4429423 |
| Alpha 3.15 medical and looting | Neowin, Pulasthi Ariyasinghe | 10.11.2021 | 2026-12-16 | https://www.neowin.net/news/star-citizen-alpha-315-comes-with-enhanced-medical-and-looting-gameplay/ |
| Alpha 3.18.0 патчноуты | CIG (зеркало) | 2023 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/19126 |
| Alpha 3.20 Arena Commander Updates | CIG (зеркало) | 2023 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/19466 |
| Update: Alpha 3.23.0 | Star Citizen Wiki | 10.05.2024 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_3.23.0 |
| Update: Alpha 4.0.0 | Star Citizen Wiki | 19.12.2024 | 2026-12-16 | https://starcitizen.tools/Update%3AStar_Citizen_Alpha_4.0.0 |
| Star Citizen Alpha 4.10.0 | Star Citizen Wiki | 26.08.2026 | 2026-12-16 | https://starcitizen.tools/Star_Citizen_Alpha_4.10.0 |
| FPS: backpack reloading, procedural recoil… | PC Gamer, Jody Macgregor | 10.03.2024 | 2026-12-16 | https://pcgamer.com/games/sim/star-citizens-first-person-shooting-is-getting-backpack-reloading-dynamic-crosshairs-procedural-recoil-and-other-improvements-to-bring-the-fps-combat-to-aaa-standard |
| FPS gets backpack reloading | TweakTown, Kosta Andreadis | 10.03.2024 | 2026-12-16 | https://www.tweaktown.com/news/96753/star-citizens-first-person-shooting-gets-backpack-reloading-and-major-overhaul/index.html |
| Inside Star Citizen (FPS 3.23) | CIG (зеркало) | март 2024 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/19834 |
| Design Notes: FPS Stances & Breathing | CIG | 11.04.2015 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Design_Notes_-_FPS_Stances_%26_Breathing |
| Survival mechanics (actor status) | PC Gamer, Jody Macgregor | 01.03.2020 | 2026-12-16 | https://www.pcgamer.com/heres-how-star-citizen-is-planning-to-implement-survival-mechanics |
| Star Marine (FAQ) | CIG (зеркало) | 01.11.2019 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/16322 |
| Star Marine patch 2.6 | PCGamesN | 2016 | 2026-12-16 | https://pcgamesn.com/star-citizen/star-citizen-star-marine-patch-26 |
| Arena Commander game modes | RSI Support | — | 2026-12-16 | https://support.robertsspaceindustries.com/hc/en-us/articles/360003091714 |
| Star Marine (страница магазина, без данных) | The Impound | — | 2026-12-16 | https://theimpound.com/blogs/star-citizen-wiki/star-marine |
| Shields, Armour and TTK (только корабли) | The Impound | 06.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-combat-shields-armour-ttk-october-2026 |
| Why the increasing TTK… (заголовок) | AllegedlyAdam, Spectrum | 10.07.2026 | 2026-12-16 | https://robertsspaceindustries.com/spectrum/community/SC/forum/4/thread/why-the-increasing-ttk-ballistic-meta-and-massive- |
| The FPS balance developer is doing a great job (заголовок) | heimdelight, Spectrum | 02.03.2026 | 2026-12-16 | https://robertsspaceindustries.com/spectrum/community/SC/forum/3/thread/the-fps-balance-developer-is-doing-a-great-job |
| Squadron 42 deep dive reaction | PC Gamer, Tyler Wilde | 23.10.2023 | 2026-12-16 | https://pcgamer.com/star-citizen-squadron-42-deep-dive-reaction |
| Contested Zones | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Contested_Zones |
| Contested Zones: Locations, Compboards and Rewards | The Impound | 28.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-contested-zones-guide |
| Contested zones & asteroid bases | Simulation Daily, Giuseppe Nelva | 18.08.2024 | 2026-12-16 | https://simulationdaily.com/news/star-citizen-contested-zones-asteroid-bases/ |
| Pyro FFA PvP (тизер) | MassivelyOP via Inara | 02.08.2024 | 2026-12-16 | https://inara.cz/morps/article/38773?page=4 |
| Letter from the Chairman | Chris Roberts | 19.12.2024 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Letter_from_the_Chairman_-_2024-12-19 |
| Galactic Guide: Pyro | CIG | 06.05.2014 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Galactic_Guide_-_Pyro |
| Checkmate Station | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Checkmate_Station |
| Bunker Missions | The Impound | 28.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-bunker-missions-guide |
| Hurston Dynamics Storage Facility | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Hurston_Dynamics_Storage_Facility |
| Jumptown (event) | Star Citizen Wiki | — | 2026-12-16 | https://www.starcitizen.tools/Jumptown_(event) |
| Jumptown 2.0 | CIG (зеркало) | 2022 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/18464 |
| Siege of Orison | CIG (зеркало) | 2022 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/18748 |
| Siege of Orison в 4.10 | MassivelyOP, Chris Neal | 27.08.2026 | 2026-12-16 | https://massivelyop.com/2026/08/27/star-citizen-revives-siege-of-orison-adds-a-new-ship-and-fixes-nearly-500-bugs-with-alpha-4-10/ |
| Siege of Orison stream problem | FinalBoss, Ethan Smith | 20.08.2026 | 2026-12-16 | https://finalboss.io/star-citizens-siege-of-orison-stream-exposed-a-bigger-alpha-4-10-problem |
| Stream lifts veil on buggy state | GamesRadar, Anna Koselke | 18.08.2026 | 2026-12-16 | https://www.gamesradar.com/uk/games/mmo/star-citizen-stream-lifts-veil-on-the-usd1-billion-crowdfunded-games-buggy-state-after-14-years-in-development-and-neither-devs-nor-fans-seem-impressed-such-a-s-show/ |
| XenoThreat Postmortem | CIG / Tony Zurovec | 10.03.2021 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/18028 |
| Alpha 4.8 Vanduul rescue | Digital Citizen, Justin Nelon | 14.05.2026 | 2026-12-16 | https://www.digitalcitizen.life/star-citizen-alpha-4-8-adds-a-large-co-op-rescue-mission-against-the-vanduul/ |
| Alpha 4.8.1 asteroid defence | PC Gamer, Rick Lane | 06.06.2026 | 2026-12-16 | https://pcgamer.com/games/mmo/star-citizens-latest-alpha-patch-adds-385-asteroid-defence-missions-but-players-are-reporting-problems-with-broken-hangar-doors-and-exploding-pilots |
| Retake Boarded Vessel (Caterpillar) | The Impound | 26.10.2026 | 2026-12-16 | https://theimpound.com/blogs/guides/star-citizen-retake-boarded-vessel-caterpillar-guide |
| Star Citizen diary part 3 (абордаж) | PC Gamer, Christopher Livingston | 14.02.2017 | 2026-12-16 | https://pcgamer.com/star-citizen-diary-part-3-how-hard-is-it-to-sneak-onto-other-peoples-ships |
| Ship interiors can catch fire (тизер) | MassivelyOP via Inara | 09.08.2024 | 2026-12-16 | https://inara.cz/morps/article/38952?page=4 |
| Zero-G combat demo | CinemaBlend, Will Usher | 01.11.2014 | 2026-12-16 | https://cinemablend.com/games/Star-Citizen-FPS-Demo-Showcases-Hazards-Zero-G-Combat-68161.html |
| Cryptokeys | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Cryptokeys |
| Tigersclaw | Star Citizen Wiki | 4.10.3 | 2026-12-16 | https://starcitizen.tools/Tigersclaw |
| Item Recovery (looting changes) | Simulation Daily, Giuseppe Nelva | 05.03.2025 | 2026-12-16 | https://simulationdaily.com/news/star-citizen-devs-big-changes-looting-gear-recovery/ |
| Alpha 4.1 First Look at Item Recovery (копия) | Lemmy, пост сообщества | 05.03.2025 | 2026-12-16 | https://old.lemmy.world/post/26346848 |
| Item Recovery in 4.11 | The Impound | 22.10.2026 | 2026-12-16 | https://theimpound.com/blogs/star-citizen-news/star-citizen-4-11-item-recovery-freight-elevator-ship-loadouts |
| Monthly Report: February 2025 | CIG | 2025 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_February_2025 |
| Monthly Report: May 2025 | CIG | 2025 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_May_2025 |
| Monthly Report: August 2025 | CIG | 2025 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_August_2025 |
| Monthly Report: July 2026 | CIG | 2026 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Star_Citizen_Monthly_Report_-_July_2026 |
| Squadron 42 Monthly Report: May 2023 | CIG | 2023 | 2026-12-16 | https://starcitizen.tools/Comm-Link:Squadron_42_Monthly_Report_-_May_2023 |
| Q&A video: bugs, stutters, desync | MassivelyOP, Chris Neal | 24.10.2026 | 2026-12-16 | https://massivelyop.com/2026/10/24/star-citizens-latest-qa-video-discusses-fighting-bugs-server-stutters-and-desync-problems/ |
| CitizenCon Direct 2955 Complete Guide | The Impound | 30.10.2025 | 2026-12-16 | https://theimpound.com/blogs/star-citizen-news/citizencon-direct-2955-complete-guide |
| 2026 Roadmap: Instanced Raids, Nyx, Crafting | FinalBoss, GAIA | 14.12.2025 | 2026-12-16 | https://finalboss.io/star-citizens-2026-roadmap-instanced-raids-nyx-and |
| Как Star Citizen играется в 2026 году | DTF, ggsel.net | сентябрь 2026 | 2026-12-16 | https://dtf.ru/5301053-kak-star-citizen-igraetsya-v-2026-godu |
| This Week in Star Citizen (22.07.2024) | CIG (зеркало) | 22.07.2024 | 2026-12-16 | https://api.star-citizen.wiki/comm-links/20068 |
| Inside Star Citizen (список эпизодов) | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Inside_Star_Citizen |
| Category: Underground bunker images | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Underground_bunker_images |
| Category: Onyx Facility images | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Onyx_Facility_images |
| Category: Pyro system images | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Pyro_system_images |
| Category: Scourge Railgun images | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Scourge_Railgun_images |
| Category: Vanduul images | Star Citizen Wiki | — | 2026-12-16 | https://starcitizen.tools/Category:Vanduul_images |

Всего открыто 86 страниц. Из них около 10 дали только заголовок или почти ничего (Spectrum, оригиналы RSI, заглушки вики) — они отмечены в тексте.

---

## Что из этого взять для Cascade

- [вывод] **Порт = размер.** Оружие S1–S5 и броня с портами (основное S2–5, вторичное S2–4, магазины, утилиты, рюкзак S1–3) — готовая модульная схема. В Cascade броня — это «шина» с портами, а оружие, магазины и батареи — модули, которые в неё вставляются.
- [вывод] **Травмы по частям тела с понятным эффектом и тремя тирами, где лечение T1 требует «большой» кровати.** Это делает медотсек корабля и станции ценным модулем. Брать вместе с правилом 4.4: травма — по порогу, а не по случайности, порог — сигнал «отойди и подлечись».
- [вывод] **Возрождение как ресурс:** импринт на кровати, MedGel как топливо, радиус по тиру кровати, права владельца, разрушаемость. Это идеально совпадает с правилом Cascade «смерть → новое тело» и добавляет экономику (EVE-часть): медгель производят и возят.
- [вывод] **Спасение как контракт.** Маяк «я упал» превращается в миссию для других игроков с автоматической наградой. Простая механика, которая создаёт кооперацию на фронтире.
- [вывод] **«Надетое против рюкзака»** из Item Recovery T0. Для Cascade можно взять так: на месте смерти лежит всё (наше правило), но с «замком владельца» на время, после которого тело открыто всем. Это мягче для новичка и сохраняет риск.
- [вывод] **Перезарядка из рюкзака и HUD «откуда следующий магазин».** Дёшево сделать, и это держит игрока в бою без меню — совпадает с правилом «всегда в теле, без экранов загрузки».
- [вывод] **Contested Zone как форма боевой локации:** несколько входов и выходов, ключи, разнесённые по разным местам, дверь по расписанию, награда в глубине, «умер глубоко — иди за телом». Для рейдерских кланов с выращенной (органической) техникой — их гнездо или улей.
- [вывод] **Механика «держи точку» (Jumptown):** награда появляется только тогда, когда предыдущую забрали. Это создаёт естественный PvP-магнит на беззаконном фронтире без искусственных правил.
- [вывод] **Инстанс на 4 игроков для чистого FPS** (Siege of Orison V2) как формат вертикального среза: предсказуемая нагрузка, тестируемость, при этом бесшовный вход (лифт), без экрана загрузки.
- [вывод] **ИИ с видимой тревогой** (игрок видит, что его заметили; враг зовёт подмогу; прячется при потере укрытия) — малым набором ясных состояний.

## Что не брать и почему

- [вывод] **Энергия, которая отличается от баллистики только цифрами.** В SC лазер — та же «пушка с магазином». Для Cascade интереснее различие по механике (нагрев, питание от брони или корабля, рикошеты, поведение против органической брони рейдеров).
- [вывод] **Обратную нумерацию тиров (T1 — тяжёлая).** Она путает даже авторов гайдов (The Impound пишет об этом прямо). У нас лучше «1 — лёгкая, 3 — тяжёлая» или словами.
- [вывод] **Смешение режимов «симулятор» (Star Marine, Arena Commander) и живого мира.** Star Marine с 2016 года почти не развивается, а лучшие FPS-моменты SC случаются в PU. Отдельная арена отнимает силы у главного.
- [вывод] **Игровые события, завязанные на огромный открытый шард без запаса производительности.** XenoThreat и стрим Siege of Orison 2026 показали: ИИ и миссии ломаются от серверных подвисаний и десинхрона. Срез Cascade должен с первого дня работать в бюджете на сервер и на число сущностей.
- [вывод] **Расплывчатую систему «свой–чужой».** Zurovec сам называет IFF в SC «shallow»; в беззаконном фронтире без меток союзников FPS превращается в случайный огонь по своим. Нам нужна ясная, но внутриигровая (в теле, без UI-костылей) маркировка своих: транспондер на броне, цвета клана.
- [вывод] **Цифры, которые никто не может назвать.** Длительность «выведен из строя», точные штрафы веса брони, TTK — ни в одном открытом источнике SC их нет, игроки выясняют сами. Для Cascade лучше иметь эти числа в документе дизайна и показывать их игроку (в духе EVE).
- [вывод] **Бесконечные кровати-чекпоинты без MedGel** (как в Siege of Orison V2) — для живого мира это ломает экономику смерти. Подходит только для обучающего инстанса.
