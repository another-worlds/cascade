# 0070. The air has light in it, and the picture is made last (Воздух, свет в нём и последний проход картинки)

Date: 2026-12-23. Status: proposed by Claude inside the showcase (PR #133);
merged to `main` only with the verbal OK of Alex and Misha. Alex has not read it.
The numbers 0059–0068 are taken by the gameplay branch.

## Context

Alex, 23 December, on the city: «Слишком чистый воздух, освещение
примитивное». The page drew straight to the screen: the air was one flat colour
over distance, a lamp lit a surface but not the air under it, nothing bright
glowed, a lit ceiling was as bright everywhere as its lamps, the floor mirrored
nothing.

## Decision

1. **The scene is drawn in light, the picture is made after.** The scene goes to
   a half-float target with four samples and a depth texture; the last pass adds
   the air, the bloom, the mirror of the floor, exposure and a slight tint, and
   only then brings the light to the screen's range (ACES). `src/game/air.mjs`.
2. **The air of a room is lit by what lights the room.** At half the size, for
   each point: the dust of the closed room, up to 24 lamps with their cones, 8
   shafts of daylight, 8 leaks of steam, and the Sun marched through the page's
   own shadow maps, so the blocks cast shafts into the smog. The way to unify
   lights and air by scattering and extinction is Frostbite's (S. Hillaire,
   [SIGGRAPH 2015](https://www.ea.com/news/physically-based-unified-volumetric-rendering-in-frostbite));
   a march per point replaces their froxels, because our lamps are few.
3. **The smog of the city is one function in every material** (`airHaze()`,
   `src/game/haze.mjs`): the ground, the masses, the smoke and the sky fade into
   the same air. Its density falls with height and has a closed form; it glows
   toward the Sun (I. Quilez, [Better fog](https://iquilezles.org/articles/fog/)).
   From above it is a lid that only the tall masses stand out of.
4. **Bloom by a chain of halves, the first step weighted** against sparkles
   (J. Jimenez, [SIGGRAPH 2014](https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/)).
5. **The depth buffer is reversed and floating** in place of the logarithmic one
   (N. Reed, [Depth Precision Visualized](https://www.reedbeta.com/blog/depth-precision-visualized/)):
   the ship's panel and the planet are in one picture, and the card can throw
   away hidden points early again. `?depth=log` brings the old one back. What
   turns a point of the screen into a direction must not go through the depth.
6. **The baked light has places, not a level.** Lamps of the ceiling are shaded
   and make pools; between them it is dark. The paint of the port is darker, the
   lamps are of two temperatures, a neon tube lights the wall by it. The light is
   still baked in Blender (ADR 0058); the page gets the lamps' cones for the air.
7. **Each place has its row of numbers** (`src/game/looks.mjs`): how dusty, how
   far a lamp glows, exposure, tint. They are for the eye, chosen by pictures.

## Consequences

- The world does not change: the air is drawn, the core knows nothing of it
  (ADR 0001). The smog does not yet hide a ship from a radar or a sight.
- The frame got shorter, not longer: the reversed depth pays for the new passes.
  The numbers are in the [journal](../plans/showcase/README.md), stage 9.
- The «облегчённый режим» draws 720 lines instead of 1080 and leaves out the
  Sun's shadows and its shafts in the air; the rest stays.
- Screens of the world (`toneMapped: false`) are painted in screen values; the
  page turns them into the light that the last pass brings back unchanged.
- A material that adds light is only dimmed by the haze; the page finds such
  materials itself (`markAdditive`), or each would bring a rectangle of smog.
