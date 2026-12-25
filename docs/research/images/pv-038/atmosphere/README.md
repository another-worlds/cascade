# ПВ-038 pictures: atmosphere (картинки и авторство)

**Картинок здесь нет с 2026-12-24.** Репозиторий открытый, чужие картинки из него убраны (Лёша: «Да, убирай картинки»). Осталась опись: что было на картинке, чья она и адрес источника. Слова про копии и файлы ниже относятся к копиям вне репозитория.

Status: credits for the pictures of [ПВ-038](../../../2026-12-20-planet-rendering.md), 2026-12-20, not read by Alex; copied from the Claude project folder (there the file is CREDITS.md). Pictures reduced to at most 1600 px.


Скачано 2026-12-20 для внутреннего исследования (референсы, не ассеты игры). Каждый файл проверен командой `file` (настоящий JPEG/PNG).

| Файл | Что показывает | Страница-источник | Автор / студия | Дата | URL картинки | Лицензия |
|---|---|---|---|---|---|---|
| takram-iss-orbit.jpg | Рендер в браузере (three.js + @takram/three-atmosphere): МКС на орбите, под ней Земля с голубой дымкой у лимба — то, как атмосфера выглядит «с орбиты» в WebGL | https://cdn.jsdelivr.net/npm/@takram/three-atmosphere@0.18.0/README.md | Takram (проект three-geospatial) | ~2025 | https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/main/packages/atmosphere/docs/iss.jpg | Репозиторий MIT; отдельная лицензия на картинки не указана |
| takram-manhattan-aerial.jpg | Рендер в браузере: Манхэттен с воздушной перспективой (дальние кварталы уходят в дымку) — пример aerial perspective на городе | то же | Takram | ~2025 | .../packages/atmosphere/docs/manhattan.jpg | MIT (репо); город, вероятно, из Google 3D Tiles — только как референс |
| takram-fuji.jpg | Рендер в браузере: Фудзи, небо и дымка на рельефе | то же | Takram | ~2025 | .../packages/atmosphere/docs/fuji.jpg | MIT (репо); рельеф, вероятно, из внешних 3D-тайлов — только как референс |
| takram-moon-lunar-radiance-5.jpg | Рендер в браузере: сумеречное небо с Луной (параметр lunarRadianceScale = 5) — как выглядит Луна в небе после заката | то же | Takram | ~2025 | .../packages/atmosphere/docs/lunar-radiance-scale-5.jpg | MIT (репо) |
| takram-clouds-tokyo.jpg | Рендер в браузере (@takram/three-clouds): объёмные облака над Токио | https://cdn.jsdelivr.net/npm/@takram/three-clouds@0.7.4/README.md | Takram | ~2025 | https://media.githubusercontent.com/media/takram-design-engineering/three-geospatial/main/packages/clouds/docs/tokyo.jpg | MIT (репо); город — внешние 3D-тайлы, только как референс |
| wwwtyro-glsl-atmosphere.png | Небо из одного GLSL-шейдера (Рэлей + Ми, лучевой марш): закат у горизонта | https://github.com/wwwtyro/glsl-atmosphere | wwwtyro (GitHub) | не указана | https://raw.githubusercontent.com/wwwtyro/glsl-atmosphere/master/images/atmosphere.png | Unlicense |
| nasa-iss013-top-of-atmosphere.jpg | Фото с МКС (экспедиция 13): слои атмосферы на лимбе Земли — оранжевая тропосфера, голубая стратосфера, чёрный космос | https://commons.wikimedia.org/wiki/File:Top_of_Atmosphere.jpg | NASA Earth Observatory / экипаж ISS013 (кадр ISS013-E-54329) | 2006-07-20 | https://upload.wikimedia.org/wikipedia/commons/b/be/Top_of_Atmosphere.jpg | Public domain (NASA) |
| nasa-thin-line-atmosphere-setting-sun.jpg | Фото с МКС: тонкая голубая линия атмосферы и заходящее Солнце над ночной Землёй — главный референс «лимба» и солнца из космоса | https://en.wikipedia.org/wiki/File:Thin_Line_of_Earth%27s_Atmosphere_and_the_Setting_Sun.jpg (страница файла не открылась, метаданные не проверены) | NASA, экипаж МКС | не проверено | https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/Thin_Line_of_Earth%27s_Atmosphere_and_the_Setting_Sun.jpg/1920px-Thin_Line_of_Earth%27s_Atmosphere_and_the_Setting_Sun.jpg | Фото NASA, на Commons обычно Public domain; проверить на странице файла |

Не удалось скачать (хосты закрыты сетью этой сессии): иллюстрации GPU Gems 2 (developer.download.nvidia.com), картинки Брюнетона (ebruneton.github.io), карты NASA SVS Deep Star Maps (svs.gsfc.nasa.gov), карта неба Gaia (media.esa.int), скриншоты Astrolith (uploads.gamedev.net), скриншоты Star Citizen (robertsspaceindustries.com, media.starcitizen.tools). Wikimedia ограничивал частоту запросов, поэтому ещё одно фото МКС («Sunset from the ISS») не скачалось.
