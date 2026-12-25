# 0056. Models written by a Blender script, sun shadows and a generated ground (Модели скриптом, тени Солнца, грунт Луны)

Date: 2026-12-22. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.

## Context

Stage 5 of the showcase ([plan](../plans/showcase/README.md)) brings the player
down to the moon and into a fight on foot. Close up, the moon's ground was a
flat grey, nothing cast a shadow, and the carbine, the gunmen and the
interceptor were boxes. Alex allowed Blender (22 Dec 2026) and forbade dirty
metal textures. The world must stay in the core; the page only draws (ADR 0001).

## Decision

1. **Models are source code.** `apps/mvp/models/make_models.py` builds the
   carbine, the gunman and the interceptor «Скат» in Blender without a window
   and writes three `.glb` files (10–12 thousand triangles, 250–295 KB each).
   The files are in git, so a build needs no Blender; a change goes into the
   script and the files are written again. No texture images: clean materials
   with bevels, by colour and roughness.
2. **The models are inside the page's bundle** (`esbuild --loader:.glb=binary`),
   so there is no second load and no loading screen. (Since
   [ADR 0058](0058-dense-rooms-baked-in-blender.md) they are files beside it,
   read before the first frame.)
3. **The sun casts shadows by two maps** (`src/game/shadows.mjs`): a near one
   (±45 m, 2048 px) every frame, a far one (±600 to ±4 000 m, 4096 px) only
   when the camera has moved or every half second. The moon's own shader reads
   the same maps. The light mode («Облегчённый режим») draws no shadows.
4. **The moon's ground is generated** (`src/regolith.mjs`): one 1024² tile of
   craters and pebbles, laid from three sides at 16, 128 and 1 024 m.
5. **A cockpit screen is drawn only when its data changed**, one screen a
   frame.

## Consequences

- The page's bundle grows by about 0.8 MB.
- Shadows add draw calls: 470–810 at the outpost and the settlement, against
  the budget of about 300 from the earlier stages. Frames are still 9–17 ms on
  an RTX 3070 Ti Laptop at 1920 × 1080; weaker cards were not measured, and
  the light mode is for them. If a weaker card matters, merging the places'
  small parts comes first.
- The three models are the first in the project that are not written in
  three.js; the ship stays as it was.
