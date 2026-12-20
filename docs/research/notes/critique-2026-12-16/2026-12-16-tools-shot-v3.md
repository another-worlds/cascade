# Съёмка и проверка среза верстака (волна v3, доводка по приёмке 17 дек)

Status: notes, copied 2026-12-20 from the Claude project folder, `cascade/critique-2026-12-16/tools/shot-v3/README.md`. The critique of three slices of 16 December. Explanation, not norm: working material in Russian (some in English) with sources; the reviews in [docs/research](../../README.md) are what to cite.

---

## Съёмка и проверка среза верстака (волна v3, доводка по приёмке 17 дек) (полный текст)

Chromium без экрана (puppeteer-core + @sparticuz/chromium, программный WebGL), 1600×900.

- `node serve.js` — раздаёт /mnt/project-files/cascade/slices на 127.0.0.1:8765.
- `node cap.js <v2|v3> <папка> <префикс> [сценарии]` — кадры и числа в `<префикс>metrics.json`.
  Сценарии: entry, pistol, torque, exploded_pistol, range, proof, carbine, laser, herolaser, hero3, ship, mem.
  На v2 шаг, которому нужна функция только из v3, записывает ошибку в log, а прогон идёт дальше.
- Площадь оружия — методом приёмки: кадр с оружием и без него (`*_nogun.png`), разница ярче 24 из 255 даёт маску
  (`*_mask.png`), прямоугольник маски без 0,5% хвостов по каждой оси и площадь силуэта.
- `node check.js <metrics.json> [--regress папка префикс папка_эталонов]` — 21 числовая проверка. Эталонные кадры
  (если заданы) — только проверка на регресс, в счёт не идут: прежние эталоны совпадали с кадрами v3 и доказывали ничего.
- `node compose.js <папка кадров> <префикс>` — тройки «до (кадр критики v2) / после / ориентир» в slices/weapons/v3/report/.
- Полный прогон ~20 мин, браузер один за раз.

## xpix.js (third acceptance, item 7)
Measures the exploded view in the pixels of the final frame. In one page evaluate it hides objects by layer (not by
`.visible`, so the camera does not refit), turns weapon shadows off, paints the kept meshes flat magenta, renders by hand
and reads the pixels back: a mask for the whole weapon, the housing and each part. In Node it cleans specks, takes the
clear distance between every pair of masks and compares it with the thin side of the smaller part (by volume) in pixels
at its depth. check.js item 7 passes when, for every part, the gap to its nearest neighbour (housing included) is at
least that width, in pixels and in 3D, the numbers 1…N stand beside the parts (≤10% of a circle on the weapon) and the
spread takes ≤70% of the frame. cap.js calls `xp()` after the pistol, rifle and laser carbine exploded shots.
