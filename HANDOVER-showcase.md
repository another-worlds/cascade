# Передача витрины Cascade на ПК Лёши

22.12.2026. Ветка `claude/2026-12-22-showcase`, черновой PR #133 поверх PR #126
(сборка MVP, ветка `claude/2026-12-21-mvp-duet-fresh`). План и журнал:
[docs/plans/showcase/README.md](docs/plans/showcase/README.md).

## Рамки

- В `main` не сливать: только по устному «да» Лёши и Миши. Витрина живёт своим
  PR поверх #126.
- Слова Лёши о цели: «скорее в вау-факторе, а не в жесткой привязке к видению и
  архитектуре»; пятиминутный маршрут средней глубины, остальное широко и малой
  глубины. Город — по образцу Лорвилля.
- Никаких грязных металлических текстур. Текст под Full HD (20–24 px, без
  крупного текста поверх обзора, без наложений). Мелочи решать как в Star
  Citizen и записывать «решено агентом, Лёша не смотрел».
- Не трогать судно, квантовый прыжок, масштаб станции, указатели — их Лёша
  хвалил.
- Каждый документ — в репозиторий (ADR 0051).

## Готово (этапы 1–4, коммиты до 1177cf5, CI зелёный)

1. **Квартира** (`apps/mvp/src/home.mjs`): пробуждение, окно на город, кофе на
   E, экран новостей, дверь, коридор, стеклянный лифт 120 м вниз.
2. **Город по образцу Лорвилля** (`src/lorville.mjs`, `tools/gen-places.mjs`):
   стена 185 м, «Башня Каскад» 1 км, промышленные кварталы, метро с поездом,
   транспорт, люди, оранжевая дымка, улица 188 м до зала «Терминал 1» и
   «Площадки 1».
3. **Причал Д1** (`src/dock.mjs`, `berthD1()` в gen-places): диспетчер на правом
   экране ближе 3 км, зелёные огни захода, пилоны, башня, палубная команда,
   стеклянный переход и галерея над планетой.
4. **Звук** (`src/audio/*`, `src/sound.mjs`): всё синтезом WebAudio, директор
   читает состояние игры; проверка `tools/audio-check.mjs`.

Кадры: `docs/plans/showcase/shots/`.

## Готово: этап 5 (22.12, на ПК Лёши)

Луна вблизи и тени Солнца, аванпост «Рудный-7» с пешим боем, бой с пиратом
пушками судна, модели из Blender, экраны кабины без рывков. Что сделано, что
решено агентом и что плохо — журнал в
[плане](docs/plans/showcase/README.md), решения —
[ADR 0056](docs/decisions/0056-models-by-script-and-the-sun-shadows.md).

## Готово: этап 6 (22.12, на ПК Лёши)

Маршрут квартира → город → взлёт → прыжок → причал Д1 → галерея целиком: 4 мин
47 с вживую, без остановок картинки на секунды. Отчёт — журнал в
[плане](docs/plans/showcase/README.md), решение о лампах и прогреве —
[ADR 0057](docs/decisions/0057-a-fixed-set-of-lights-and-the-warm-up.md).

## Идёт: этап 7, плотные места (23.12, на ПК Лёши)

Слова Лёши: места должны быть камерными и насыщенными, как в Star Citizen,
«внутри большой работающей машины». Заново сделаны город, главная станция,
станция пояса, «Купол», все ангары, предметы и люди. Что сделано и что плохо —
журнал в [плане](docs/plans/showcase/README.md), как это устроено —
[ADR 0058](docs/decisions/0058-dense-rooms-baked-in-blender.md) и раздел
«Плотные места внутри машины» в [apps/mvp/README.md](apps/mvp/README.md).

## Что осталось

- Аванпост «Рудный-7» и его командный модуль: тот же уровень, не сдвигая укрытия
  и стрелков.
- Детали ремонта (`partMesh` в `src/work/props.mjs`), сиденья, машины.
- Вынести модели и свет из `main.js` в отдельные файлы (сейчас страница 34 МБ).
- Слово Лёши о большом облике города и станции: варианты А, Б, В предложены
  22.12, ответа пока нет.

## Известные проблемы

- Первая загрузка страницы около 11 с: прогрев всех шейдеров и моделей.
- Вызовов отрисовки на маршруте до 359, при норме около 300.
- Луна не видна из галереи Д1 (она с другой стороны).
- Звук никто не слушал живьём.
- Вызовов отрисовки у аванпоста до 810, у площадки «Купола» до 660 (тени), при
  норме около 300.
- Blender: полный свет одного места считается 10–40 минут; менять план
  (`models/<место>.json`) и не запустить оба скрипта — стены и картинка разойдутся.

## Сборка и проверка на Windows

Подробно: [apps/mvp/README.md](apps/mvp/README.md), разделы «Собрать игру» и
«Как обновить сборку у себя». Коротко (PowerShell, из корня репозитория):

```powershell
git checkout claude/2026-12-22-showcase
git pull
cargo build -p cascade-web --release --target wasm32-unknown-unknown
wasm-bindgen target\wasm32-unknown-unknown\release\cascade_web.wasm --target web --no-typescript --out-dir apps\mvp\dist\pkg
cd apps\mvp
npm ci
npx esbuild src/main.mjs --bundle --format=esm --minify --target=es2022 --loader:.glb=binary --outfile=dist/main.js
copy index.html dist\
npx --yes http-server dist -p 8000 -c-1
```

Открыть http://localhost:8000/index.html (Ctrl+F5). Отладчик:
`index.html?debug`, Esc — список мест и этапов; `?debug&jump=<id>` — сразу в
точку.

Проверки (bash или Git Bash):

```sh
cargo fmt --all --check && cargo clippy --all-targets -- -D warnings && cargo test --all
node scripts/check-docs.mjs
sh apps/sim2d/build.sh /tmp/s && sh apps/mvp/build.sh /tmp/b /tmp/s/pkg
node apps/mvp/tools/jumps.mjs /tmp/b /tmp/j --shots=0      # все точки отладчика
node apps/mvp/tools/route.mjs /tmp/b /tmp/r1 --shots=0     # маршрут масштаба
node apps/mvp/tools/route-work.mjs /tmp/b /tmp/r2 --shots=0 # профессии и пират
node apps/mvp/tools/route-fight.mjs /tmp/b /tmp/r3 --shots=0 # аванпост, смерть, пират
node apps/mvp/tools/audio-check.mjs /tmp/b                 # звук
node apps/mvp/tools/frame-time.mjs /tmp/b                  # время кадра на этой видеокарте
node apps/mvp/tools/route-showcase.mjs /tmp/b /tmp/r4 --live # маршрут витрины в реальном времени (5 минут)
```

Роботам нужен Playwright с его Chromium (`npx playwright install chromium`) или
переменные `PLAYWRIGHT` и `CHROME`.
