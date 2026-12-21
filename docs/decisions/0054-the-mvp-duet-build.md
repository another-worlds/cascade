# 0054. The MVP Duet build: a fresh app and a fresh core module (Свежая сборка MVP)

Date: 2026-12-21. Status: proposed by Claude on Alex's request; merged to
`main` only with the verbal OK of Alex and Misha. Alex has not read it.

## Context

On 21 Dec 2026 Alex asked: «Создай автономную работу с чекпоинтами по созданию
играбельного MVP на минимуме, свежего образца с неограниченными ресурсами
внутри дуэта». The 13 MVP specs of Codex (PR #116, final edit PR #118) start
with ТЗ 01, the scale of the world in flight. Alex decided to rebuild the
first day and its geometry from zero (20 Dec) and the ship «Стриж» with it
(21 Dec, ADR 0053 in PR #125). `apps/greybox/day1.html` is a hot spot of
4 300 lines that the rebuild replaces.

## Decision

1. **A new app, `apps/mvp/`,** with its own build (`build.sh`, esbuild,
   three.js 0.186.1 pinned like the greybox) and ES modules per part
   (planet, places, ship, body, devices, main). Nothing is copied from
   `day1.html` or the hangar scene.
2. **A new core module, `cascade-core::mvp`,** and its wasm wrapper
   `cascade_web::MvpWorld`. The world of the MVP lives there: bodies and
   terrain, places, beacons, the ship's pose in f64, flight, quantum travel
   and interdiction, rocks, money and masses as whole numbers, cargo,
   mining, refining, crafting, wear and repair (ADR 0001, 0003, 0004, 0049).
   The page walks the body and draws; every action carries the actor's
   position, and the core checks reach (BODY-2).
3. **One data file for places,** `crates/cascade-core/data/mvp-places.json`,
   written by `apps/mvp/tools/gen-places.mjs`: the core reads it at compile
   time and the page builds the visuals from the same data, so what a ship
   hits is what the eye sees.
4. **Floating origin in the page:** the camera stays at the scene origin;
   every anchor is placed at `anchor − camera` computed in f64.
5. **Checked in a real browser:** headless Chromium with WebGL2 (SwiftShader)
   saves Full HD pictures of each stage (`apps/mvp/tools/shot.mjs`).

## Consequences

- The old greybox and its route bot stay as they are; this build does not
  touch them. When Alex and Misha accept the MVP build, the old scenes can be
  archived by a separate decision.
- SwiftShader is slow (about 1–4 frames a second at 1080p); frame times on a
  real GPU are not measured in the cloud.
