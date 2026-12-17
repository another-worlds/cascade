// The harness of the bench checks, for a check file that runs alone: the page (`manager-scene.mjs`) in Node,
// without a browser or a GPU, played by the body. The renderer is a stub; the 2D canvases are stubs that keep
// the text written on them, so a board or a panel can be read back.
// (`manager-check.mjs` has the same harness inline and its own state; it runs the files built on this one at
// its end, each in a process of its own.)
// The page here has no copy of the capital: these checks are about the settlement.
import * as REAL from 'three';

export async function harness() {
  function ctx2d() {
    const t = {font: '16px a', texts: [], sizes: []};   // what was written since the last clearRect, and in what sizes
    return new Proxy(t, {
      get(o, k) {
        if (k === 'fillText') return s => { o.texts.push(String(s)); o.sizes.push(parseFloat((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 16); };
        if (k === 'clearRect') return () => { o.texts.length = 0; o.sizes.length = 0; };
        if (k === 'measureText') return s => ({width: String(s).length * (parseFloat((/(\d+(\.\d+)?)px/.exec(o.font) || [])[1]) || 16) * 0.55});
        if (k in o) return o[k];
        return () => {};
      },
      set(o, k, v) { o[k] = v; return true; },
    });
  }
  const makeCanvas = (w = 0, h = 0) => { const g = ctx2d(); return {width: w, height: h, getContext: () => g}; };
  globalThis.document = {createElement: () => makeCanvas()};
  const stats = {frames: 0, draws: 0};
  class StubRenderer {
    constructor() { stats.renderer = this; this.shadowMap = {enabled: false}; this.toneMapping = 0; this.toneMappingExposure = 1; this.info = {render: {calls: 0, triangles: 0}}; }   // (what «хорошая графика» sets, kept so a check can read it back)
    getDrawingBufferSize(v) { return v.set(1280, 720); }
    setPixelRatio(v) { this.pixelRatio = v; } getPixelRatio() { return this.pixelRatio; } setSize() {}   // (the mode of the picture sets it: a check reads it back)
    render(scene, camera) {
      scene.updateMatrixWorld(); camera.updateMatrixWorld();
      let d = 0; scene.traverseVisible(o => { if (o.isMesh || o.isLine) d++; });
      stats.draws = d; stats.frames++;
    }
  }
  const THREE = {...REAL, WebGLRenderer: StubRenderer};
  const {run: runPage} = await import('./manager-scene.mjs');
  let failed = 0, page = null, A = null, now = 0;
  const dt = 1 / 60;
  const h = {
    REAL, stats,
    get A() { return A; }, get page() { return page; }, get failed() { return failed; },
    check(ok, what, detail = '') { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' — ' + detail : ''}`); if (!ok) failed++; return !!ok; },
    // a new page; the bench tool «a decision stops the time» is off unless the search asks for it
    open(search = '?speed=1') {
      page = runPage({THREE, canvas: {}, ui: {cross() {}, immerse() {}}, size: () => [1280, 720], search: /decide=/.test(search) ? search : search + '&decide=none', makeCanvas, capital: null});
      A = page.api; h.tick(3);
      return A;
    },
    tick(n = 1) { for (let i = 0; i < n; i++) { now += 1000 * dt; page.frame(now); } },
    press(code) { A.key(code, true); h.tick(); A.key(code, false); h.tick(); },
    eye: () => new REAL.Vector3(A.P.pos.x, A.P.pos.y + A.P.eye, A.P.pos.z),
    // turn the eyes to a point of the world
    aimAt(p) {
      const e = h.eye(), dx = p.x - e.x, dy = p.y - e.y, dz = p.z - e.z;
      A.P.yaw = Math.atan2(-dx, -dz);
      A.P.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      h.tick(2);
    },
    // walk on the legs through the points [x, z]; false if a point was not reached in half a minute
    walk(...points) {
      let ok = true;
      for (const [x, z] of points) {
        let i = 0;
        for (; i < 60 * 30 && Math.hypot(x - A.P.pos.x, z - A.P.pos.z) > 0.15; i++) {
          A.P.yaw = Math.atan2(-(x - A.P.pos.x), -(z - A.P.pos.z));
          A.keys.add('KeyW'); h.tick();
        }
        A.keys.delete('KeyW'); h.tick();
        if (Math.hypot(x - A.P.pos.x, z - A.P.pos.z) > 0.3) ok = false;
      }
      return ok;
    },
    at: (x, z, d = 0.3) => Math.hypot(A.P.pos.x - x, A.P.pos.z - z) < d,
    // the game clock forward by hours, in small steps, with frames drawn (the scene follows the model)
    hours(n, step = 0.05, frames = 2) { for (let t = 0; t < n - 1e-9; t += step) { A.district.advance(Math.min(step, n - t)); h.tick(frames); } },
    // frames until a condition holds; false if it never did
    until(cond, max = 3600) { for (let i = 0; i < max; i++) { if (cond()) return true; h.tick(); } return !!cond(); },
    // the text painted on a panel or a board
    texts: p => p.canvas.getContext('2d').texts.join(' | '),
    // the middle of a thing in the world
    mid: o => new REAL.Box3().setFromObject(o).getCenter(new REAL.Vector3()),
  };
  return h;
}
