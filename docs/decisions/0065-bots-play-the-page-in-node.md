# 0065. Bots play the page in Node, without a browser (Боты играют страницу в Node, без браузера)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

## Context

Every story must be played to its end by a bot, or nobody knows that it can be
played. Until now a bot needed a headless browser, and a browser with our page
takes much memory and the only video card. In the night of 23 December a
dozen branches needed their bots at the same time, and there was room for one
browser, later for two.

Most of what a bot proves has nothing to do with the picture: does the hand reach,
is the way open, does the step close, is the money right.

## Decision

1. **The built page runs in Node as it is** (`apps/mvp/tools/node-page.mjs`, 136
   lines). The core (wasm) and the page's code are the real ones. Only the
   surroundings are stand-ins: a document, a 2D and a WebGL context that say yes to
   everything and draw nothing.
2. **The old bots run without a change.** With `NOBROWSER=1` in the environment
   `tools/browser.mjs` gives them this page in place of a browser. The newer ones
   take `--node`.
3. **The bot plays as a player does:** it walks, turns its eyes, holds keys, turns
   the wheel and reads the visor (`tools/region-bot.mjs`, `tools/story-kit.mjs`).
   Only where the eyes do not catch a small thing it asks the core by itself, within
   the same reach, and the report lists such acts (`by_core`).
4. **What needs a picture stays in a browser,** headless:

| Question | Who answers |
| --- | --- |
| Rules, reach (BODY-2), ways, whole stories, the sum of money, errors of the page | bots in Node |
| Does a thing stand where it should | `tools/node-shot.mjs`: a small renderer in Node draws the shapes in flat colours, without textures, shadows, screens and what our own shaders draw, the moon's ground too |
| Does every shader compile and link | `tools/shaders.mjs` takes the texts of the page's programs in Node at the debugger's entries, `tools/shaders.py` compiles them with Mesa, without a window. A browser's own compiler may still be stricter |
| The look, light, texts on the screens | a browser: `pic.mjs`, `jumps.mjs`, `wrist-check.mjs` |
| Frame time, a stop on the way | a browser on a real card: `frame-time.mjs`, `route-showcase.mjs --live`, `live-start.mjs` |

## Consequences

- Several bots run side by side on one machine, and they need no video card. The
  convoy, 391 s of play, took 177 s.
- **A green bot in Node says nothing about the picture.** The stand-in calls every
  shader good, so a shader that does not compile passes a bot: `tools/shaders.mjs`
  with `shaders.py` is the check for that. Text is measured by a
  guess (0.56 of its height for a letter), so a word that is cut passes as well.
  Nobody hears the sound or takes the mouse.
- So a story counts as checked when its bot passed in Node and somebody has looked
  at its starts in a browser.
- The stand-in knows only the calls that the page makes today. A new call of the
  browser can stop all bots at once until a line is added to `node-page.mjs`.
- These bots are not in the CI of the repository yet.

## How it was checked

- The convoy, the forge and the way `serve` of the prison passed in Node, with the
  checks for reach, money and errors (05:06, 05:43 and 04:53, ADR 0064).
- The bots find real faults. In the prison a way up was walled in and a stair had a
  slit (commit `78a187a`). A car over the cells was thrown into the sky (commit
  `b531634`).
- What they miss is real too. At 06:05 `live-start.mjs` opened the page in a
  browser on the video card: the start screen came after 51 s on a busy machine,
  the free day began, the menu and a second story in a new world worked. But the
  shader of the crates did not compile (`src/region/net/crates.mjs`, since commit
  `938c95a` of 05:25), so a browser cannot draw their bodies. No bot in Node had
  seen it.
- **The five story cards have not been opened in a browser in real time yet.** The
  pictures and the frame times of 05:07 and 05:17 come from the debugger's starts.
