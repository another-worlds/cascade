# Revised hangar storyboard frames

Art pass, staging and Three.js capture by Codex, 2026-12-15. See the
[storyboard](../../hangar-engine-storyboard.md) for captions and limitations.

The [scene source](../../../../apps/greybox/storyboard/scene.mjs) and
[viewer](../../../../apps/greybox/storyboard/index.html) reproduce these shots.
Install the pinned dependencies with `npm ci` in `apps/greybox`. To browse the
scene, serve that directory on loopback and open `/storyboard/`. To regenerate
the images from the repository root, run the capture script with absolute
paths to a Playwright Core entry point and Chromium:

```text
node apps/greybox/storyboard/capture.mjs PLAYWRIGHT_MODULE CHROMIUM
```

The capture script uses its own temporary loopback server. An optional third
argument chooses an output directory.
