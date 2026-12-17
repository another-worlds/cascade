# Снимки среза в Full HD без окна

Всё только без окна (headless). Курсор не захватывается: `requestPointerLock` подменён. Сервер живёт только на время снимков.

Один раз:

```
cd slices/merged/tools/shoot && npm install
```

`shoot.js` ищет Chromium Playwright в `%LOCALAPPDATA%\ms-playwright\chromium-1234\chrome-win64\chrome.exe`; другой путь задаётся в `CHROME_EXE`. Если Chromium нет: `npx playwright-core install chromium`.

Снимок:

```
sh tools/shoot/serveshoot.sh jobs/jdock.json out
```

Задание — список страниц: `url` (обычно `http://127.0.0.1:8731/#dev`, `&cp=<точка>`), `wait` в мс, `full: true` для всего окна, `steps` с `js` (выполняется на странице) и `shot` (имя снимка). Через `#dev` доступен `window.__dev`: `tick`, `frameNow`, `camera`, `SHIP`, `SH`, `P`, `begin` и прочее (список в `src/07-hud.js`).

Поставить камеру: вызвать `__dev.tick`, затем задать `camera.position` и `lookAt`, затем `frameNow`. `window.__freeze = 1` останавливает цикл кадров. Мелкие предметы прячет проход детализации (`06h`), он обновляется раз в несколько кадров; после переноса камеры вызывай `frameNow` около 12 раз, иначе пульты и таблички могут не попасть в снимок.

Примеры в `jobs/`: `jdock.json` (оба дока), `jlock.json` (шлюз и трап), `jramp.json` (корма и рампа).
