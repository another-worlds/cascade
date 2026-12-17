# Локальные проверки среза верстака v4 (компьютер Лёши, Windows)

Chromium без окна (ms-playwright), 1920×1080, видеокарта через ANGLE/D3D11. Мышь не захватывается, окна на экране нет.

Один раз: `npm i playwright-core pngjs` в папке `target/wb-tools` основного репозитория (вне git). `lib.js` находит её сам, поднимаясь по папкам; иначе укажи `WB_TOOLS`.

- `node tools/shot-v4/check-all.js <папка>` — всё сразу и параллельно: сборка и сверка `weapons.js`, `test/run.js`, `test/browserish.js`, все сценарии `cap4.js`. Печатает строку на набор и только провалы; логи, кадры и лист миниатюр `sheet.jpg` в `<папка>`. С `REPORT=report/v4` кадры для отчёта ложатся в `report/v4`.
- `node tools/shot-v4/cap4.js <папка> <сценарии>` — кадры и числовые проверки по этапам: `bench` (1, 4, 5), `arms` (2), `paths` (3), `rack` (4), `roles` (5), `frontier` (6), `passport` (8).
- `node tools/shot-v4/shots.js <папка>` — только кадры без проверок; `dbg.js "<код>"` — выполнить код в странице и вывести результат.
