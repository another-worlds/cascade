# 0018. One workshop journal across three independent greyboxes

Status: proposed for the overnight assignment, 2026-12-13.

**Superseded** on 2026-12-15 by [ADR 0028](0028-roll-back-the-codex-chain.md): the code it describes was rolled back. The text below is kept as a record; the tag `archive/codex-2026-12-14` holds the code.

## Problem

A player needs to compare a real refit, move the same objects into nested
containers and feel the effect on approach. Each experiment also needs a
direct URL and a repeatable test. Day One is the introduction and has its
own route and performance budget.

## Decision

Build sandboxes.html, workshop.html, freight.html and flight.html beside the
existing pages. The latter three instantiate the same WASM Hangar from
[0017](0017-workshop-inventory.md). Only the selected object, camera, dry-fit
preview, terminal and destination selection are local UI state. Commands go
to Rust. Read the fresh snapshot after acceptance. A preview shows the
candidate against the gauge. A test always measures the installed assembly.

Use a versioned localStorage key for one training shift per browser origin.
Store the accepted command journal. On a fresh navigation replay the journal,
and reload stale pages after history restoration or a change in another tab.
Concurrent writers are unsupported. If storage is blocked, play is limited
to one page. A malformed journal stays untouched. Clearing the shift from
the log requires confirmation. A future catalog or rules change that breaks
replay needs a migration or a new key. Never use this as multiplayer storage.

The orbit camera, exploded assembly and cargo comparison are inspection views.
The bench enlarges small parts for selection. The cargo panel shows the
containment chain even when objects are separated visually. Approach compresses
distance to keep the ring in frame. Trust the numeric readings for dimensions,
distance and speed. There is no walkable station or free-flight physics here.

## Verification

From the repository root with the normal Cargo target directory, Node 22,
the WASM target and wasm-bindgen-cli 0.2.130 installed, run

```sh
sh apps/sim2d/build.sh
sh apps/greybox/build.sh "$PWD/apps/greybox/dist" "$PWD/apps/sim2d/dist/pkg"
node apps/greybox/measure-yard.mjs apps/greybox/dist
```

Serve the second output over HTTP and open sandboxes.html. The Node check
loads the built page modules and real WASM with a tiny document substitute.
It checks the catalog, dry fit, refusal, purchase, cargo, return and repair,
including a second trip for a forgotten pack. It cannot verify pointer hits,
layout or GPU rendering. Also run the existing measure.mjs for Day One.

## Basis

- [Overnight brief](https://github.com/another-worlds/cascade/blob/3f82f922fd6d6a29d6959545976e9f37362992e8/docs/tasks/2026-12-12-codex-overnight.md)
- [0009. Scale and tests](0009-scale-and-tests-from-day-one.md)
- [0010. Browser greybox](0010-the-greybox-runs-in-the-browser.md)
- [0014. Frame budget](0014-keep-the-greybox-frame-light.md)
- [MDN on localStorage and origin restrictions](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
- [Three.js Raycaster](https://threejs.org/docs/#api/en/core/Raycaster)
