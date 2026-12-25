# ПВ-065. How a city grows and gets districts one can tell apart (Как растёт город и откуда у него разные районы)

Status: draft, 2026-12-25; Alex has not read it. A short review for the second step of the city's look, the districts, the
business centre and the kit of landmark buildings: numbers of real cities, how game teams order the work, what fails. It adds
to ПВ-067 (the one main thing) and ПВ-048 (the city without a ground level). The text below is in Russian.

| Поле | Значение |
| --- | --- |
| ID | ПВ-065 |
| Статус | черновик |
| Создан | 2026-12-25 |
| Проверен | 2026-12-25 |
| Следующая проверка | перед чертежом районов |
| Ведёт | Claude, задача «Гора у щели и районы» |
| Домен | облик |

Метки: **[ист]** страница открыта и прочитана; **[пересказ]** открыт чужой пересказ доклада; **[счёт]** посчитано из чисел
источника; **[вывод]** наш вывод; **[догадка]** наше число.

## Настоящие города

1. **Сама по себе высота падает плавно.** В 125 городах эластичность высоты по расстоянию от центра −0,27
   [[ист]](https://personal.lse.ac.uk/ahlfeldg/WP/GA_JB_-_Skyskrapers.pdf): вдвое дальше значит на 17 % ниже **[счёт]**. Там
   же: соседи по высоте сильно разные, ровной горки не бывает.
2. **Резкий центр делает правило.** В Париже новые дома до 37 м
   [[ист]](https://www.euronews.com/2023/06/14/paris-says-non-to-tall-buildings-but-whats-behind-the-ban), а в Дефансе 61
   высотка, в среднем 76 м, самая высокая 231 [[ист]](https://en.wikipedia.org/wiki/La_D%C3%A9fense). То есть в среднем вдвое
   выше окружения, на пике вшестеро **[счёт]**.
3. **Вторые центры встают у транспорта и порта.** В Лос-Анджелесе 32 центра держат треть рабочих мест на 3 % земли,
   ближайшие в 8–20 км от главного, шесть у аэропортов и порта
   [[ист]](https://sites.socsci.uci.edu/~ksmall/SUBCEN1.pdf). В Чикаго у станции плотность мест была выше на 85 %, вдоль реки и
   канала на 58 % [[ист]](https://www.chicagofed.org/-/media/publications/economic-perspectives/2003/2qeppart1-pdf.pdf).
4. **Порт растёт в одну сторону, от старого к новому.** Роттердам шёл от старого центра к морю: Botlek после 1945, Europoort в
   1960-х, Maasvlakte в 1980-х
   [[ист]](https://porteconomicsmanagement.org/pemp/contents/part3/changing-geography-of-seaports/evolution-port-rotterdam).
   Брошенные доки становятся вторым центром: Canary Wharf [[ист]](https://en.wikipedia.org/wiki/Canary_Wharf).
5. **Низкие места бывают не случайно.** Вокруг аэропорта потолок 45 м на 4 км, дальше он поднимается на 5 %
   [[ист]](https://www.polyu.edu.hk/aae/AAEVirtualLab/modules/runway-planning/obstacles.html).
6. **Изнутри города силуэт почти не виден,** виден он с открытого места, в Роттердаме с воды
   [[ист]](https://pure.tudelft.nl/ws/portalfiles/portal/52554570/s8.pdf).

## Игры

| Кто | Как |
| --- | --- |
| Arkane, Karnaca в Dishonored 2 | гора с рудниками у подножия «помогает понять, где ты», ветер из щели несёт пыль в один район, и дома там ставят клином против ветра [[ист]](https://www.pcgamer.com/dishonored-2-concept-gallery-with-insights-from-arkanes-art-director). Ближе всего к нашей горе |
| CD Projekt Red, Night City | районы как слои истории, четыре стиля, помогал градостроитель [[ист]](https://rpgsite.net/interview/8896-cyberpunk-2077-interview-exploring-the-environment-with-senior-concept-artist-marthe-jonkers); у каждого района свой цвет и «правило контраста», местами вышло шумно [[ист]](https://80.lv/articles/interview-how-cyberpunk-2077-s-night-city-was-built-almost-entirely-by-hand/). Район узнают по плану улиц, постройкам и ориентиру; у бедных он низкий, например ворота [[пересказ]](https://www.4gamer.net/games/189/G018964/20240320011/) |
| Ubisoft, Syndicate | ориентиры ставили от реки, расстояния ужимали, стили держали каждый за своим районом [[ист]](https://www.gamedeveloper.com/design/the-world-design-of-assassin-s-creed-syndicate-full-transcript) |
| Bethesda, Бостон в Fallout 4 | порядок работы: берег и масштаб, силуэт, ориентиры, улицы, районы [[пересказ]](https://dtf.ru/gamedev/3788796-modulnyi-dizain-fallout-4) |
| Epic, City Sample | здание это объём плюс набор правил отделки; зоны высоток рисуют руками, одна главная башня поставлена руками и выталкивает всё со своего места [[ист]](https://dev.epicgames.com/documentation/unreal-engine/city-sample-pcg-for-unreal-engine?lang=en-US) |
| CIG, Lorville 3.19 | силуэт переделали «под масштаб города и его приметные здания» [[ист]](https://starcitizen.tools/3.19) |

## Наборы деталей

- Главные детали ставят «несколько раз», рядовые «сотнями и тысячами», на Skyrim хватило 7 наборов и двух художников
  [[ист]](https://gamedeveloper.com/design/skyrim-s-modular-approach-to-level-design). Размеры кратные: 256 входит в 512, а 384
  нет [[ист]](https://www.slideshare.net/slideshow/gdc2013-kit-buildingfinal/17728576).
- Сначала объём и силуэт, детали потом: так у Embark в The Finals
  [[ист]](https://www.sidefx.com/community/making-the-procedural-buildings-of-the-finals-using-houdini/).

## На чём спотыкались

- Один предел высоты на всех дал плоский силуэт, и Ванкувер разрешил исключения в семи местах
  [[ист]](https://viewpointvancouver.ca/2016/08/02/the-peak/).
- Куст высоток без формы. Лондон требует «гребни, предгорья и края»
  [[ист]](https://www.cityoflondon.gov.uk/assets/Services-Environment/strategic-views-impact-assessment-part-1.pdf).
- Ориентиры, которых не видно: низкие флаги и деревья перед ними в Ghost of Tsushima
  [[ист]](https://gamedeveloper.com/design/a-taxonomy-of-weenies-the-landmarks-that-define-i-ghost-of-tsushima-i-).

## Что из этого берём [вывод]

1. Порядок: гора и раскол, силуэт, ориентиры, пути, районы.
2. Зоны высоток рисуем руками: одна главная, одна-две вторых. В деловом центре дома в среднем не меньше чем вдвое выше
   окружения, на пике вшестеро. Остальному свой потолок.
3. Куст высоток это гребень, предгорье и край, соседи разной высоты.
4. Вторые центры у колец, у старых доков и у порта. Восемь-двенадцать километров от главного **[догадка]**: у нас весь город
   такого размера, поэтому расстояния ужмём, как Ubisoft.
5. Промышленность растёт в одну сторону: старые мелкие цеха у порта, огромные новые вдали, лентами вдоль раскола.
6. Настоящие низкие места: под путями кораблей и у раскола. С них и виден силуэт.
7. Главный ориентир один, гора. У района свой, и другого рода: башня, ворота, куст труб.
8. Стиль, крыша и свет у каждого района свои.
9. Набор: сначала объёмы, потом детали трёх уровней на одной кратной сетке; главная деталь не повторяется в одном кадре
   **[догадка]**.

## Чего не нашли

Ни у одной студии нет опубликованных расстояний между ориентирами и доли приметных зданий. Рассказов CIG о наборах для городов
из первых рук нет: статья на ArtStation не открылась, остались видео. Про безопасные расстояния вокруг печей источник тоже не
открылся. Наборы Skyrim и Fallout 4 сделаны под человеческий размер, перенос на город в 25 км наш **[вывод]**.
