# The test page (Стенд: что тянет браузер)

Status: index. Written by Claude (the art session), 2026-12-25. Not the game and not a part of it: it answers one question, how many
triangles and pieces a browser carries. The numbers are in [form.md](../form.md#сколько-в-этом-граней).

| File | What it does |
| --- | --- |
| [export.py](export.py) | takes a train out of the scripts at one level of detail, lightens it, writes two files; its head lists the levels |
| [index.html](index.html) | draws these files with the three.js of the project (r186), counts the milliseconds of a frame |
| [run.mjs](run.mjs) | opens the page in a headless browser on the real graphics card, prints the numbers, keeps a picture |

One folder outside the repository holds the page, the files of `export.py`, `js/` (`three.module.js`, `three.core.js`, `RoomEnvironment.js` with its
import pointed at `./three.module.js`) and `ink/` (the pictures of [ink.py](../ink.py)). Then `node run.mjs FOLDER SHOTS.json CHROME`.

**How a frame is counted:** 1920 × 1080, 40 frames in a row and a wait for the card, five times, the middle one. The sun throws a shadow, the lamps do not, there is
no light baked and no effect over the picture. The game has more to do in a frame, so these numbers are the lower bound.
