# 0075. The start screen is there at once, and a panel paints only what changed (Экран начала появляется сразу, а приборы перерисовывают только то, что изменилось)

Date: 2026-12-23. Status: proposed by Claude inside the gameplay build (branch
`claude/2026-12-23-gameplay`), Alex has not read it.

## Context

Two places where the build answered late, both measured on the day of the first
playable district:

- The start screen waited for the whole world: about half a minute of a dead page,
  with stops of up to several seconds, in which a click was lost.
- A page of the wristband is a canvas of 1600 × 1000 points. It was painted whole
  at every change: 20 ms for the processor and 15 for the way to the card. So the
  picture stumbled at each row that the cursor touched.

## Decision

1. **The start screen comes first, the world is made behind it.** The page answers
   after about 0.4 s: a story can be chosen, the keys read, a setting changed. A
   small line says how far the world is. A story chosen early starts by itself when
   the world is ready. This is EX-2, the first launch; nothing in the world waits
   for the player later (WORLD-3).
2. **The work of the start is cut into short pieces.** Every part of the page is
   made with pauses between its steps, so the browser can answer in between
   ([Optimize long tasks](https://web.dev/articles/optimize-long-tasks)).
3. **Programs of the card are ordered early and used late.** All are handed over as
   soon as their material exists, and a part is drawn for the first time only when
   its programs are ready (`game/prepare.mjs`), as Khronos and Mozilla advise
   ([KHR_parallel_shader_compile](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/),
   [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)).
4. **A page of a panel is a list of calls.** A page still draws itself whole, which
   is short to write and never out of date. But the calls are only written down
   (`ui/sheet.mjs`), each with its box and a number of what it paints. The list is
   compared with the last one, the boxes that differ are painted again, and only
   they go to the card. Browsers do the same with their own pages
   ([How cc works](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/how_cc_works.md)).
5. **A large change is spread over frames**, at most about 5 ms a frame. The panel
   under the cursor goes first.
6. **A check compares the two ways.** `tools/wrist-check.mjs` paints every page of
   the wristband and every kind of terminal by parts and whole, and fails when the
   pictures differ by more than the soft edge of a curve.

## Consequences

- A redraw in which one row changes costs 2 to 3 ms in place of 30 to 40.
- A shape kept by a page is a `new Shape()` and not a `new Path2D()`, and a canvas
  drawn on a page tells its version in `canvas.version`. Without them a page is
  still right, but it is painted whole every time.
- A part of the page made at the start must be able to wait: its maker is `async`
  and breathes between heavy steps.
- The canvases stay with the processor (`willReadFrequently`): they are read back
  for the card at every change.

## How it was checked

- `tools/live-start.mjs` clicks each of the six cards before the world is ready and
  plays from there.
- `tools/wrist-check.mjs` as above, with the measured size and contrast of every
  text.
