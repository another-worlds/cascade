// The video card builds its programs while the page still makes the rest of
// the world. three.js hands a program over when a thing is drawn (or compiled)
// for the first time, and the page then stands still until the card is done:
// a third of the first start was that wait (measured 23.12: 12 s of geometry
// with an idle card, then 13 s of waiting for it). So each new part of the
// world gives its programs at once, and warm() (view.mjs) finds them ready.
//
// It also asks once per kind of thing. renderer.compile() asks for every
// object; five thousand objects share a few hundred kinds, and the questions
// alone took 3 s.

/**
 * Let the page answer and show it: the frame is painted, then the work goes on
 * (a hidden page paints nothing, so 60 ms are enough for it). What was drawn on
 * canvases in this turn is really drawn now, so a slow canvas shows up here and
 * not where it was made.
 */
export const breathe = () => new Promise((go) => {
  const c = new MessageChannel(), late = setTimeout(() => c.port2.postMessage(0), 60);
  c.port1.onmessage = () => { clearTimeout(late); c.port1.close(); go(); };
  requestAnimationFrame(() => c.port2.postMessage(0));
});

/** The card has done what it was given (4 s at most). Asked now and then, so the page answers and paints meanwhile. */
export async function cardDone(gl) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now();
  gl.flush();
  while (gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t0 < 4000) await new Promise((r) => setTimeout(r, 4));
  gl.deleteSync(mark);
}

/** What in an object decides its program besides the material (three's WebGLPrograms.getParameters). */
function kindOf(o) {
  const g = o.geometry, a = g?.attributes ?? {}, m = g?.morphAttributes ?? {};
  return (o.isInstancedMesh ? 1 : 0) + (o.instanceColor ? 2 : 0) + (o.morphTexture ? 4 : 0) + (o.isBatchedMesh ? 8 : 0) + (o.isSkinnedMesh ? 16 : 0) + (o.isPoints ? 32 : 0)
    + (a.normal ? 64 : 0) + (a.position ? 128 : 0) + (a.color?.itemSize === 4 ? 256 : 0) + (a.tangent ? 512 : 0) + (a.uv ? 1024 : 0) + (m.position ? 2048 : 0) + (m.normal ? 4096 : 0) + (m.color ? 8192 : 0)
    + 16384 * (m.position ?? m.normal ?? m.color ?? []).length;
}

/**
 * `adopt(root)`: lamps of new things become sources first (lights.mjs), or the
 * count of lights in every program is wrong. `target`: what the scene is drawn
 * into (air.mjs); a program for the screen is another one.
 */
export function createPrepare({renderer, scene, camera, adopt, target = null}) {
  const seen = new Map(); // material and kind → the material's version when its program was asked for
  const asked = new WeakSet(), after = [];
  const gl = renderer.getContext();

  /**
   * Ask the programs that are finished for their lists of numbers, for `ms` at
   * most. three.js does it at the first draw, and there each question waits for
   * all that was drawn before it: 4 s of the first picture were such waits.
   */
  function settle(ms = 80) {
    const t0 = performance.now();
    for (const p of renderer.info.programs) {
      if (asked.has(p) || !p.isReady()) continue;
      asked.add(p); p.getUniforms(); p.getAttributes();
      if (performance.now() - t0 > ms) return;
    }
  }

  /** Hand over the programs of everything new under `root` and go on without waiting. */
  function prepare(root = scene) {
    adopt?.(root);
    const fresh = [], keys = [];
    root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
      const kind = kindOf(o);
      let is = false;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const k = `${m.id}:${kind}`;
        if (seen.get(k) === m.version) continue;
        is = true; seen.set(k, m.version); keys.push([k, m]);
      }
      if (is) fresh.push(o);
    });
    if (!fresh.length) { settle(); return 0; }
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.compile({traverse: (f) => fresh.forEach(f), traverseVisible() {}}, camera, scene);
    renderer.setRenderTarget(was);
    for (const [k, m] of keys) seen.set(k, m.version); // compile() itself marks two-sided glass as changed
    settle();
    gl.flush();
    return fresh.length;
  }
  /** Something to draw once, before the first picture, when all programs are there (the pictures of goods). `order()` hands its programs over now. */
  prepare.later = (order, draw) => { order?.(); after.push(draw); };

  /**
   * Everything that is left, and the card is done with it; the page stays
   * alive meanwhile. When nothing new is ready for a second, the picture
   * itself will wait for the rest.
   */
  prepare.all = async () => {
    prepare();
    const left = new Set(renderer.info.programs);
    let news = performance.now();
    while (left.size && performance.now() - news < 1000) {
      await breathe();
      const n = left.size, live = new Set(renderer.info.programs);
      for (const p of left) if (!live.has(p) || p.isReady()) left.delete(p); // one that is thrown away meanwhile has no answer
      if (left.size < n) news = performance.now();
      settle(30);
    }
    for (const draw of after.splice(0)) { draw(); await breathe(); }
    return left.size;
  };
  return prepare;
}
