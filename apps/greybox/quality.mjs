// The modes of the picture on the manager bench (Миша, 17.12.2026: «режим производительности, режим
// сбалансированный, режим качества», for a weak computer). A mode changes only how the world is drawn, never
// the world: the same meshes, the same clock, the same gaze. What it sets:
// - the sharpness: pixels of the picture per pixel of the page (the cost of every lit pixel);
// - the small things far away: a thing whose radius on screen is under a few pixels is not drawn, as in
//   «Первый день» (ADR 0014); the things in reach of the hands are always drawn, and the eyes still find
//   a hidden thing (the gaze tests every layer);
// - the draw distance: past it nothing is drawn and a haze hides the edge, as in the light mode of
//   «Первый день» (ADR 0037);
// - the look of `gfx.mjs`: off, on without the sun's shadows (the shadows draw the world twice), or whole;
// - the forest round the settlement: whole, or only its belt along the fence, with no groves further off;
// - how often the boards, the visor and the strategic view are painted anew.
// Off (no mode chosen), the page is drawn as before. The checks in Node choose none.

export const MODES = {
  perf: {name: 'Производительность', scale: 0.75, cullPx: 3, range: 1500, look: 'off', slow: 2, groves: false,
    note: 'чёткость 75 %, мелочь вдали не рисуется, дальность 1,5 км, без фактур, теней и дальних рощ'},
  balance: {name: 'Баланс', scale: 1, cullPx: 1.5, range: 0, look: 'lite', slow: 1,
    note: 'чёткость 100 %, фактуры и облака без теней, мелочь дальше пары пикселей не рисуется'},
  quality: {name: 'Качество', scale: 2, cullPx: 0, range: 0, look: 'full', slow: 1,
    note: 'полная чёткость экрана, фактуры, облака и тени, рисуется всё'},
};
export const ORDER = ['perf', 'balance', 'quality'];
const FAR_LAYER = 7;   // a thing too small to see: not drawn (the camera sees layer 0)
const NEAR = 2.5;      // metres: what is this near is drawn whatever its size, the hands work on it
const SLOW_FPS = 22;   // under this a few seconds long, the visor says once that a lighter mode is there

export function makeQuality({THREE, renderer, scene, camera, pixelRatio = 1, resize, setGfx, gfx, say, store, forest = null}) {
  const pageFog = scene.fog, pageFar = camera.far;
  const haze = new THREE.Fog(pageFog ? pageFog.color.getHex() : 0x2e2a35, 0, 1);
  let mode = null, cullPx = 0, things = [], tList = -1e9, tCull = -1e9;
  const c = new THREE.Vector3(), eye = new THREE.Vector3(), buf = new THREE.Vector2();

  // the things that may be left out: drawn meshes with bounds, not the hands, the visor or the sky (they are
  // never frustum-culled), and not the instanced crowds (they are one draw each)
  function list() {
    things = [];
    scene.traverse(o => {
      if (!(o.isMesh || o.isLine) || o.isInstancedMesh || !o.frustumCulled || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere && Number.isFinite(o.geometry.boundingSphere.radius)) things.push(o);
    });
  }
  function cull() {
    if (!cullPx) { for (const o of things) if (o.layers.mask !== 1) o.layers.set(0); return; }
    camera.getWorldPosition(eye);
    renderer.getDrawingBufferSize(buf);
    const k = buf.y / 2 / Math.tan(camera.fov * Math.PI / 360);   // pixels of a metre seen from a metre away
    for (const o of things) {
      const bs = o.geometry.boundingSphere;
      c.copy(bs.center).applyMatrix4(o.matrixWorld);
      const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis(), d = c.distanceTo(eye) - r;
      const small = d > NEAR && r / d * k < cullPx;
      const L = small ? FAR_LAYER : 0;
      if (o.layers.mask !== 1 << L) o.layers.set(L);
    }
  }
  function range(m) {
    const far = m && m.range ? m.range : pageFar;
    if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }
    if (m && m.range) {
      haze.near = m.range * 0.55; haze.far = m.range * 0.98;
      if (scene.fog !== haze) { if (pageFog) haze.color.copy(pageFog.color); scene.fog = haze; }   // (the settlement paints the haze the colour of the horizon, hour by hour)
    } else if (scene.fog === haze) { if (pageFog) pageFog.color.copy(haze.color); scene.fog = pageFog; }
  }
  // look: false keeps the look of `gfx.mjs` as it is (the address asked for it)
  function set(name, {look = true} = {}) {
    const m = MODES[name];
    if (!m) return false;
    mode = name;
    renderer.setPixelRatio(m.scale >= 2 ? Math.min(2, pixelRatio) : m.scale);
    resize();
    range(m);
    cullPx = m.cullPx; tCull = -1e9;
    if (forest) forest.groves(m.groves !== false);
    if (look) {
      if (m.look === 'off') setGfx(false);
      else {
        const shadows = m.look === 'full';
        if (gfx()) gfx().state.shadows = shadows;
        setGfx(true);
        if (gfx().state.shadows !== shadows) { gfx().state.shadows = shadows; gfx().set(true); }   // (made just now, with shadows)
      }
    }
    try { if (store) store.setItem('cascade.manager.quality', name); } catch { /* no storage in this frame */ }
    return true;
  }
  const next = () => { const i = ORDER.indexOf(mode); set(ORDER[(i + 1) % ORDER.length]); return mode; };

  // the frames a second, and once, a word when they are few
  let lastNow = null, sumMs = 0, nMs = 0, fps = 0, slowFor = 0, told = false;
  function tick(now) {
    if (lastNow !== null) { const ms = now - lastNow; if (ms > 0 && ms < 1000) { sumMs += ms; nMs++; } }
    lastNow = now;
    if (sumMs >= 1000) {
      fps = Math.round(1000 * nMs / sumMs); sumMs = 0; nMs = 0;
      slowFor = fps < SLOW_FPS && mode !== 'perf' ? slowFor + 1 : 0;
      if (slowFor >= 4 && !told && say) { told = true; say(`Кадров мало: ${fps} в секунду. G — режим попроще (сейчас «${MODES[mode || 'quality'].name}»).`, 8); }
    }
    if (!mode) return;
    if (now - tList > 3000) { tList = now; list(); }   // things made later (a visitor, a crate) are counted too
    if (now - tCull > 200) { tCull = now; cull(); }
  }
  const slow = () => (mode ? MODES[mode].slow : 1);
  const stats = () => ({mode, fps, hidden: things.filter(o => o.layers.mask !== 1).length, things: things.length,
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, pixelRatio: renderer.getPixelRatio()});
  return {set, next, tick, slow, stats, mode: () => mode, MODES, ORDER};
}
