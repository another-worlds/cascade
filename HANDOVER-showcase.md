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

## Этап 5 — незаконченный (коммит WIP)

Агент был остановлен посреди работы. Написано, но не доведено и не проверено в
странице:

| Файл | Что там |
| --- | --- |
| `crates/cascade-core/src/mvp/fight.rs` (новый, 937 строк) | бой в ядре: здоровье и броня игрока и NPC, попадания лучом по капсуле (`ray_capsule`) с проверкой стен (`ray_solids`), награда |
| `crates/cascade-core/src/mvp/{pirate,economy,debug,mod,places,quantum}.rs`, `cascade-web/src/mvp.rs` | пушки судна против пирата, отладочные этапы боя, проводка в wasm |
| `crates/cascade-core/tests/mvp.rs` | +210 строк тестов боя |
| `apps/mvp/src/outpost.mjs` (новый) | аванпост на Луне: модули, мачта, огни |
| `apps/mvp/src/work/fight.mjs`, `work/guns.mjs` (новые) | пеший бой с карабином (2, ЛКМ, ПКМ, R), пушки судна |
| `apps/mvp/src/{debug,devices,nav,places}.mjs`, `game/{frames,play}.mjs`, `work/{index,pirate,terminals}.mjs`, `audio/{director,shots}.mjs` | подключение боя, точки отладчика, звуки выстрелов |
| `apps/mvp/tools/gen-places.mjs`, `crates/cascade-core/data/mvp-places.json` | место аванпоста |

**Проверено на этом коммите:** `cargo fmt --all --check`, `cargo clippy
--all-targets -- -D warnings`, `cargo test --all` (вместе с новыми тестами
боя), `node scripts/check-docs.mjs`, сборка страницы — проходят.

**Не проходит:** страница не доходит до готовности. `node apps/mvp/tools/jumps.mjs`
падает на старте (`page.waitForFunction: Timeout 120000ms`), то есть `window.__mvp`
не появляется — скорее всего ошибка в новом JS боя при загрузке. Роботы
`route.mjs`, `route-work.mjs` на этом коммите не запускались. Кадров этапа 5 нет.

## Что осталось

1. Починить загрузку страницы (открыть консоль браузера, найти ошибку в
   `work/fight.mjs`, `work/guns.mjs`, `outpost.mjs` или их подключении).
2. Этап 5, малая глубина: Луна и добыча (есть), аванпост на Луне с коротким
   пешим боем (контракт «Освободить аванпост», 2–4 NPC, награда 180 кр,
   смерть — пробуждение в посёлке), бой с пиратом пушками судна или уход.
   Робот `tools/route-fight.mjs`, точки отладчика, звук.
3. Этап 6: пятиминутный маршрут целиком (квартира → город → взлёт → прыжок →
   станция) с кадрами и отчётом в `docs/plans/showcase/README.md`.

## Известные проблемы

- С 500 м у берегов реки видны ступеньки из блоков набережной (`P.solid('bank')`
  на сетке 16 м в gen-places).
- Холл лифта: 296 вызовов отрисовки из 300.
- Пешком улица ~95 с (бегом 40 с).
- Луна не видна из галереи Д1 (она с другой стороны).
- Звук никто не слушал живьём; вся графика проверена только в SwiftShader.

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
npx esbuild src/main.mjs --bundle --format=esm --minify --target=es2022 --outfile=dist/main.js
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
node apps/mvp/tools/audio-check.mjs /tmp/b                 # звук
```

Роботам нужен Playwright с его Chromium (`npx playwright install chromium`) или
переменные `PLAYWRIGHT` и `CHROME`.
