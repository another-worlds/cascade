// The light test mode of «Первый день» (ADR 0037): a draw distance, a haze at its edge, and
// nothing drawn outside the view, the moving traffic included. Off, it changes nothing.
//
// On from the system menu (EX-1), or from the address: ?lite is 1 km, ?lite=2500 is 2.5 km.
// The slider in the menu sets the distance from 100 m to 89 km, and its last step is «без
// границы» (the far plane of the page, the sky and the stars back). While playing, [ and ]
// step the distance down and up, and the visor says the new value.

const STEPS = 60;                                   // the slider: 20 steps a decade; STEPS is «без границы»
const MIN = 100, MAX = 100 * Math.pow(10, (STEPS - 1) / 20);
const toMetres = v => v >= STEPS ? Infinity : 100 * Math.pow(10, v / 20);
const toStep = m => !Number.isFinite(m) ? STEPS : Math.max(0, Math.min(STEPS - 1, Math.round(20 * Math.log10(m / 100))));
const BACKDROP_R = 1e5;                             // a sky-sized thing: the sky dome and the stars

export function metresText(m) {
  if (!Number.isFinite(m)) return 'без границы';
  if (m < 1000) return `${Math.round(m / 10) * 10} м`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} км`;
}

// THREE: the page's three.js. scene, haze: the scene and its haze colour. search: location.search.
// menu: the box of the system menu, where the control goes before its button. say: a message on the visor.
export function createDrawRange({THREE, scene, haze, search, menu, say}) {
  const q = new URLSearchParams(search || '');
  const asked = Number(q.get('lite'));
  let on = q.has('lite');
  let radius = asked > 0 ? Math.max(MIN, Math.min(MAX, asked)) : 1000;

  // the city's tiles are cut once, at load (ADR 0014): with ?lite, twice the radius, 1 to 4 km, so the
  // border drops whole tiles; turned on later from the menu, the tiles stay at 4 km
  const tile = on ? Math.max(1000, Math.min(4000, 2 * radius)) : 4000;

  const pageFog = scene.fog, pageBackground = scene.background;
  const fog = new THREE.Fog(haze, 0, 1);
  const background = new THREE.Color(haze);
  const farOf = new Map();                          // each camera's own far plane, to give back
  let backdrop = null;                              // the sky and the stars, found once
  let applied = null;                               // the radius now in the scene (null: page as it is)

  const frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), sphere = new THREE.Sphere();

  function findBackdrop() {
    backdrop = [];
    scene.traverse(o => {
      if (!o.geometry || !o.material || o.material.fog !== false || !o.frustumCulled) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const s = o.isInstancedMesh ? (o.computeBoundingSphere(), o.boundingSphere) : o.geometry.boundingSphere;
      if (s && s.radius >= BACKDROP_R) backdrop.push(o);
    });
  }

  // Put the radius into the scene: the camera's far plane, a linear haze that ends at it, the
  // haze as the background, and the sky hidden. Off or without a border: the page as it was.
  function apply(cam) {
    const want = on ? radius : null;
    if (!farOf.has(cam)) farOf.set(cam, cam.far);
    const far = want !== null && Number.isFinite(want) ? want : farOf.get(cam);
    if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }
    if (want === applied) return;
    // every other camera the page has used goes back to its own far plane, or takes the new one
    for (const [c, own] of farOf) if (c !== cam) { c.far = want !== null && Number.isFinite(want) ? want : own; c.updateProjectionMatrix(); }
    const border = want !== null && Number.isFinite(want);
    if (border) {
      fog.near = want * 0.55; fog.far = want * 0.98;
      scene.fog = fog; scene.background = background;
    } else { scene.fog = pageFog; scene.background = pageBackground; }
    if (border && !backdrop) findBackdrop();
    if (backdrop) for (const o of backdrop) o.visible = !border;
    applied = want;
  }

  // ---------- the control, in the system menu (EX-1) ----------
  let ui = null;
  try {
    if (menu && typeof document !== 'undefined') {
      const box = document.createElement('div');
      box.className = 'range';
      box.innerHTML = `
<label class="rangeOn"><input type="checkbox" id="rangeOn"> Облегчённый режим для теста</label>
<div class="rangeRow"><span>Дальность прорисовки</span><b id="rangeVal"></b></div>
<input type="range" id="rangeSlider" min="0" max="${STEPS}" step="1">
<p class="small" id="rangeNote">Дальше границы — дымка, вне взгляда ничего не рисуется. В игре: <kbd>[</kbd> ближе, <kbd>]</kbd> дальше.</p>
<p class="small" id="rangeStats"></p>`;
      menu.insertBefore(box, menu.querySelector('#go'));
      const style = document.createElement('style');
      style.textContent = `.range{margin:0 0 18px;padding:12px 14px;border:1px solid var(--line);border-radius:10px}
.range .rangeOn{display:flex;gap:8px;align-items:center;font-size:15px;cursor:pointer}
.range .rangeRow{display:flex;justify-content:space-between;margin:10px 0 2px;font-size:15px;color:var(--muted)}
.range .rangeRow b{color:var(--ink);font:500 14px "IBM Plex Mono",monospace}
.range input[type=range]{width:100%;accent-color:var(--signal)}
.range .small{margin:6px 0 0}
.range kbd{font:500 12px "IBM Plex Mono",monospace;border:1px solid var(--line);border-radius:4px;padding:0 5px}
.range.off .rangeRow,.range.off input[type=range],.range.off #rangeNote,.range.off #rangeStats{opacity:.45}`;
      document.head.appendChild(style);
      ui = {box, check: box.querySelector('#rangeOn'), slider: box.querySelector('#rangeSlider'),
        val: box.querySelector('#rangeVal'), stats: box.querySelector('#rangeStats')};
      ui.check.addEventListener('change', () => { on = !!ui.check.checked; show(); });
      ui.slider.addEventListener('input', () => { on = true; radius = toMetres(Number(ui.slider.value)); show(); });
    }
  } catch (e) { ui = null; }

  function show() {
    if (!ui) return;
    ui.check.checked = on;
    ui.slider.value = String(toStep(radius));
    ui.val.textContent = metresText(radius);
    ui.box.classList.toggle('off', !on);
    if (!on) ui.stats.textContent = '';
  }
  show();

  // [ and ] while playing: two steps of the slider, about a quarter nearer or farther
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', e => {
      if (!on || e.repeat || (e.code !== 'BracketLeft' && e.code !== 'BracketRight')) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const v = Math.max(0, Math.min(STEPS, toStep(radius) + (e.code === 'BracketRight' ? 2 : -2)));
      radius = toMetres(v);
      show();
      if (say) say('Дальность прорисовки: ' + metresText(radius));
    });
  }

  // what a frame cost, for the menu: draw calls and triangles of the last frame, frames a second
  let frames = 0, since = 0, fps = 0, shownAt = 0;
  return {
    tile,
    get on() { return on; },
    get radius() { return on ? radius : Infinity; },
    set(m, enabled = true) { on = enabled; if (m !== undefined) radius = m === Infinity ? Infinity : Math.max(MIN, Math.min(MAX, m)); show(); },
    // before anything looks at the camera in a frame: the radius into the scene, and the view as it is now
    begin(cam) {
      apply(cam);
      if (!on) return;
      cam.updateWorldMatrix(true, false);   // the hall's camera hangs in a group
      frustum.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    },
    // whether a moving thing at p with radius r is drawn: in the light mode, only inside the view and the radius
    sees(p, r) {
      if (!on) return true;
      sphere.center.copy(p); sphere.radius = r;
      return frustum.intersectsSphere(sphere);
    },
    // after the frame is drawn
    end(renderer, now) {
      if (!on || !ui || !renderer || !renderer.info) return;
      frames++;
      if (!since) since = now;
      if (now - since >= 1000) { fps = frames * 1000 / (now - since); frames = 0; since = now; }
      if (now - shownAt < 250) return;
      shownAt = now;
      const r = renderer.info.render;
      ui.stats.textContent = `Последний кадр: ${r.calls} вызовов отрисовки, ${Math.round(r.triangles / 1000)} тыс. треугольников, ${Math.round(fps)} кадров/с.`;
    }
  };
}
