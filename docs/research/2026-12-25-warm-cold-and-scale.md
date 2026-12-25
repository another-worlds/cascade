# ПВ-066. Warm against cold light, and how to show kilometres (Тёплый и холодный свет, и как показать километры)

Status: draft, 2026-12-25; Alex has not read it. A short review for [the mountain by the cleft](../design/city-update/mountain.md):
what cinematographers and game artists say about warm and cold light, about size, and which haze is cheap to draw. It adds to
ПВ-067 (the silhouette) and ПВ-050 (pictures in numbers). The text below is in Russian.

| Поле | Значение |
| --- | --- |
| ID | ПВ-066 |
| Статус | черновик |
| Создан | 2026-12-25 |
| Проверен | 2026-12-25 |
| Следующая проверка | когда свет горы пойдёт в игру |
| Ведёт | Claude, задача «Гора у щели» |
| Домен | облик, свет |

Метки: **[ист]** страница открыта и прочитана; **[счёт]** посчитано из чисел источника; **[вывод]** наш вывод.

## Тёплое и холодное

1. **Холодное это постель, тёплое это удар.** Greig Fraser на «Изгое-один» держал над площадкой вечный сумрак: 30 приборов на
   11 000 К и дым, а общий свет опускал, «чтобы посадочные огни выделялись»
   [[ист]](https://theasc.com/blog/the-film-book/rogue-one-set-visit-with-greig-fraser-asc-acs-part-2).
2. **Насколько темнее.** Hoyte van Hoytema в «Спектре»: рассеянный свет на 1,5–2 ступени ниже ярких мест, темно, но кадр ещё
   можно рассмотреть [[ист]](https://theasc.com/blog/the-film-book/lighting-spectre). Это в 2,8–4 раза **[счёт]**.
3. **Тепло и холод что-то значат.** У Roger Deakins холодная лампа «менее уютна» и спорит с тёплым домом, куда идёт герой
   [[ист]](https://www.rogerdeakins.com/?p=214719).
4. **Поровну не бывает.** Числа от операторов нет, есть учение о цвете: две части синего на одну оранжевого спокойно, а тонкая
   оранжевая черта в синем «выделяется сильнее всего»
   [[ист]](https://archive.bridgesmathart.org/2006/bridges2006-517.pdf).
5. **Одноцветной дымке тоже нужна лестница.** В «Бегущем по лезвию 2049» янтарь внизу гуще, вверху светлее
   [[ист]](https://theasc.com/articles/uncanny-valley-blade-runner-2049); в Мордоре красные тени, рыжая середина, жёлтые света
   [[ист]](https://www.slashfilm.com/1042524/the-rings-of-power-cinematographer-on-creating-hell-on-earth-and-making-night-scenes-watchable-exclusive-interview).
6. **Ближе всего к нам** гидростанция James Scanlon на UE4: низкое солнце красит небо, а свет солнца в дымке он сделал
   бледно-голубым [[ист]](https://80.lv/articles/off-world-hydro-plant-building-a-unique-world-in-ue4).

## Как показать километры

1. **Дымка одна не спасёт.** В опытах туман прибавлял к расстоянию 20–30 % днём
   [[ист]](https://pmc.ncbi.nlm.nih.gov/articles/PMC8277830). Нам нужно втрое-вчетверо: чужие давали нашей громаде 450–700 м
   вместо двух километров **[счёт]**.
2. **Цепочка известных размеров.** Gareth Edwards: размер виден «только рядом с тем, что больше». Сначала истребитель, потом
   корабль, потом станция, и «маленький человек» дорисован
   [[ист]](https://www.ilm.com/gareth-edwards-looks-back-on-directing-rogue-one-a-star-wars-story/).
3. **Один предмет дважды, близко и далеко; длинный объектив; громада выходит за край кадра; цвет вдали нейтральный.** Wayne Haag
   [[ист]](https://www.creativebloq.com/how-to/achieve-scale-in-your-paintings).
4. **Домики у подножия, туман слоями, силуэт против света, птицы вдоль башен.** Raphael Lacoste
   [[ист]](https://creativebloq.com/illustration/how-create-epic-environment-designs-51620543).
5. **Мостики вместо мелочи.** Scanlon заменил средние детали мостками, «чтобы продать масштаб» (ссылка выше).
6. **Размытие и сочные цвета делают из города игрушку** [[ист]](https://pmc.ncbi.nlm.nih.gov/articles/PMC3088122).
7. **Сколько дымки.** Видимость 20 км оставляет на 2 км 68 % контраста, на 5 км 38 %; видимость 10 км только 46 и 14
   [[ист]](https://en.wikipedia.org/wiki/Visibility) **[счёт]**.

## Дешёвая дымка

| Приём | Откуда | Цена |
| --- | --- | --- |
| цвет дымки по углу к солнцу, тёплый к нему и холодный от него | [[ист]](https://iquilezles.org/articles/fog/) Inigo Quilez | «почти ничего» |
| дымка по высоте по формуле, без шагов по лучу | [[ист]](https://www.advances.realtimerendering.com/s2006/Chapter6-Real-time%20Atmospheric%20Effects%20in%20Games.pdf) Carsten Wenzel, Crytek | 18 команд |
| сияние точечного света в тумане, одна формула с арктангенсом | [[ист]](https://ijdykeman.github.io/graphics/simple_fog_shader) Isaac Dykeman | десяток строк на огонь |
| туманный шар с мягким краем | [[ист]](https://iquilezles.org/articles/spheredensity/) Quilez | несколько действий, нужна глубина |

## На чём спотыкались

- Светится без причины [[ист]](https://gamedeveloper.com/art/digitanks---the-late-bloomer).
- Окна не того размера: глаз считает, что окно обычное, и громада сжимается
  [[ист]](https://www.shamusyoung.com/twentysidedtale?p=53830). У нас это уже было.
- Деталь на каждом метре: мастер моделей ILM Fon Davis зовёт это одной из самых больших ошибок
  [[ист]](https://www.denofgeek.com/movies/greebles-how-tiny-details-make-a-huge-star-wars-universe/).

## Что из этого берём [вывод]

1. Холодному площадь: небо, тень, дымка от солнца. Тёплому удар: печи и край под солнцем.
2. Дымка тёплая к солнцу и к печам, холодная от них, внизу гуще, вверху светлее. Видимость начинаем с 20 км.
3. Всё рядом с печами темнее, чтобы печи победили.
4. Один и тот же корабль на трёх расстояниях: у камеры, в щели, у головы.
5. Поезд, мостки и огни настоящего размера, рядами, между ними тихая стена.
6. Есть кадр длинным объективом, где гора выходит за край.

## Чего не нашли

Доли тёплого и холодного в кадре из первых рук нет ни у операторов, ни у художников игр; поэтому пороги горы взяты
[замером кадров Lorville](../design/city-update/mountain.md). Замысел света Lorville и ArcCorp не открылся. Опытов о том, как люди
угадывают высоту километровых построек, нет. Цену приёмов в нашем движке никто не мерил.
