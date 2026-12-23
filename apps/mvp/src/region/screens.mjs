// The district's terminals (GAMEPLAY.md): a large live screen on each kiosk
// of the kinds below, drawn with the shared canvas kit (ui/panel.mjs). The
// dot of the gaze is the cursor; E or the left button presses, the wheel
// scrolls, ↑ ↓ and Enter work too. A part gives a kind its page:
//
//   R.screen('market', {title: 'Рынок', build(ui, t, close) { … }, reach: 2.6})
//
// `t` is the terminal: {id, kind, name, place, st: {} — the page's own state}.
import * as THREE from 'three';
import {sub, add, dot, dist, norm, cross, mad} from '../game/math.mjs';
import {createPanel, COL} from '../ui/panel.mjs';

export const REGION_KINDS = new Set(['market', 'jobs', 'vend', 'garage', 'forge', 'law', 'prison', 'registry', 'plant', 'arms']);
/** Milliseconds of a frame for painting all the boards near the player. */
const PAINT = 5;
/** The canvas of a district screen; its physical size comes from the kiosk (1.28 × 0.8 m). */
export const SCREEN_PX = [1280, 800];

export function createScreens(R) {
  const {view, game, g} = R;
  const pages = {};
  const list = [];
  for (const [place, b] of Object.entries(view.built)) {
    for (const t of b.anchors?.terminals ?? []) {
      if (!REGION_KINDS.has(t.kind) || !t.screen) continue;
      const panel = createPanel({w: SCREEN_PX[0], h: SCREEN_PX[1]});
      panel.sleep(); // its real size only while somebody is near
      const tex = new THREE.CanvasTexture(panel.canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      const [sw, sh] = t.screen.size;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
      const n = norm(t.screen.normal), xa = norm(cross([0, 1, 0], n)), ya = cross(n, xa);
      const c = mad(t.screen.center, n, 0.006);
      mesh.position.set(...c);
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...xa), new THREE.Vector3(...ya), new THREE.Vector3(...n)));
      mesh.visible = false;
      mesh.name = `region-screen-${t.id}`;
      panel.onto(mesh, tex);
      b.group.add(mesh);
      list.push({id: t.id, kind: t.kind, name: t.name, place, pos: t.pos, center: c, n, xa, ya, size: [sw, sh], panel, tex, mesh, st: {}, clock: 0, note: null, awake: false});
    }
  }
  const byId = Object.fromEntries(list.map((t) => [t.id, t]));

  function sys(t) {
    const f = g.frames[t.place];
    return {c: f.toSys(t.center), n: f.dirToSys(t.n), x: f.dirToSys(t.xa), y: f.dirToSys(t.ya)};
  }
  /** The terminal under the gaze (within 3 m) and the cursor on its canvas. */
  function hit() {
    if (g.seated || g.anim || g.pose?.kind === 'ride' || g.pose?.kind === 'lie') return null;
    const {eye, dir} = R.eyeDir();
    let best = null;
    for (const t of list) {
      if (!pages[t.kind]) continue;
      const f = g.frames[t.place];
      if (dist(f.toSys(t.center), eye) > 4) continue;
      const s = sys(t);
      const dn = dot(dir, s.n);
      if (dn > -0.05) continue;
      const k = dot(sub(s.c, eye), s.n) / dn;
      if (k < 0.1 || k > 3.2) continue;
      const h = mad(eye, dir, k);
      const u = dot(sub(h, s.c), s.x) / t.size[0] + 0.5, v = 0.5 - dot(sub(h, s.c), s.y) / t.size[1];
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (!best || k < best.k) best = {t, k, cursor: [u * t.panel.w, v * t.panel.h], reach: dist(eye, f.toSys(t.pos))};
    }
    return best;
  }

  // A canvas and its copy on the card are 9 MB, and the district has 35 boards:
  // only those near the player have them.
  function size(t, on) {
    if (t.awake === on) return;
    t.awake = on;
    t.tex.dispose(); // the card's copy cannot change its size
    if (on) t.panel.wake(); else t.panel.sleep();
  }

  /** The page of a terminal as it is now: its name, the player's money, what its part draws, the word of the last press, the cursor. */
  function frame(t, cursor) {
    const page = pages[t.kind];
    return (ui) => {
      // A small board draws all of itself (region/shops/till.mjs).
      if (page.bare) { page.build(ui, t); if (cursor) ui.circle(cursor[0], cursor[1], 9, '#ffffff', false, 3); return; }
      ui.rect(0, 0, ui.w, 96, '#10303c');
      ui.rect(0, 96, ui.w, 5, COL.orange);
      const money = `${String(R.wallet()).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} кр`;
      ui.text(money, ui.w - 34, 66, 46, COL.green, {align: 'right', weight: 700});
      ui.text(typeof page.title === 'function' ? page.title(t) : page.title ?? t.name, 34, 66, 50, COL.text, {weight: 700, max: ui.w - 120 - ui.measure(money, 46, 700)});
      page.build(ui, t);
      if (t.note && g.t < t.note.until) {
        ui.rect(0, ui.h - 84, ui.w, 84, t.note.ok ? '#0f3322' : '#35200a');
        ui.text(t.note.text, 34, ui.h - 28, 42, t.note.ok ? COL.green : COL.amber, {weight: 700, max: ui.w - 68});
      }
      if (cursor) { ui.circle(cursor[0], cursor[1], 9, '#ffffff', false, 3); }
    };
  }
  /** The buttons are there at once, the picture is painted in step(). */
  function draw(t, cursor) { size(t, true); t.panel.draw(frame(t, cursor), {cursor, t: g.t, lazy: true}); }

  let focus = null;
  function step(dt) {
    focus = hit();
    const eye = game.eyeWorld();
    for (const t of list) {
      const far = pages[t.kind] ? dist(g.frames[t.place].toSys(t.center), eye) : Infinity, near = far < 14;
      t.mesh.visible = near;
      if (!near) { if (far > 20) size(t, false); continue; }
      if (!t.awake) t.clock = 0;
      t.clock -= dt;
      const hot = focus?.t === t;
      if (t.clock <= 0) { draw(t, hot ? focus.cursor : null); t.clock = hot ? 0.05 : 0.5; }
    }
    // The one that is read first; the others in what is left of the time a frame has for boards.
    const t0 = performance.now();
    for (const t of [focus?.t, ...list]) {
      if (!t?.awake || !t.panel.waits) continue;
      const left = PAINT - (performance.now() - t0);
      if (left <= 0) break;
      t.panel.paint(left);
    }
  }
  function press(code) {
    if (code === 'ArrowUp' || code === 'ArrowDown') { if (!focus) return false; focus.t.panel.move(code === 'ArrowUp' ? -1 : 1); focus.t.clock = 0; R.sfx('ui', {kind: 'select', gain: 0.35}); return true; }
    if (!['KeyE', 'Mouse0', 'Enter'].includes(code) || !focus) return false;
    const h = focus, t = h.t;
    if (h.reach > (pages[t.kind].reach ?? 2.6)) { note(t, 'Подойдите ближе'); R.sfx('ui', {kind: 'deny', gain: 0.4}); return true; }
    draw(t, h.cursor);
    const r = t.panel.press();
    if (!r) return code !== 'KeyE' ? true : false;
    R.sfx('ui', {kind: 'press', gain: 0.6});
    if (r.res?.ok === false) { note(t, r.res.reason ?? 'Нельзя'); R.sfx('ui', {kind: 'deny', gain: 0.45, delay: 0.06}); g.toast = null; }
    draw(t, h.cursor); t.clock = 0.05;
    return true;
  }
  function note(t, text, ok = false, s = 4) { t.note = {text, ok, until: g.t + s}; t.clock = 0; }

  return {
    list, byId, step, press, note,
    wheel(d) { if (!focus) return false; const r = focus.t.panel.wheel(d); focus.t.clock = 0; return r; },
    get focus() { return focus; },
    prompt() {
      if (!focus) return null;
      const h = focus.t.panel.hover;
      return h ? [`E — ${h.hint ?? 'выбрать'}`, ''] : [focus.t.name, 'E или левая кнопка — нажать · колесо — листать'];
    },
    /** Give a kind its page: {title, build(ui, t), reach?}. */
    add(kind, page) { pages[kind] = page; },
    /** The system point of a button (by its id or text) on a terminal, for the bots' gaze. */
    pointOf(id, name) {
      const t = byId[id];
      if (!t) return null;
      draw(t, null);
      const p = t.panel.find(name);
      if (!p) return null;
      const s = sys(t);
      return add(add(s.c, s.x.map((v) => v * (p[0] / t.panel.w - 0.5) * t.size[0])), s.y.map((v) => v * (0.5 - p[1] / t.panel.h) * t.size[1]));
    },
    /** The system point of a pixel of a terminal's panel. */
    pointAt(id, x, y) { const t = byId[id], s = t && sys(t); return s && add(add(s.c, s.x.map((v) => v * (x / t.panel.w - 0.5) * t.size[0])), s.y.map((v) => v * (0.5 - y / t.panel.h) * t.size[1])); },
    /** For the checks (tools/wrist-check.mjs): how many points of a board differ from the same page painted whole. */
    compare(id, cursor = null) { const t = byId[id]; if (!t || !pages[t.kind]) return null; size(t, true); return t.panel.compare(frame(t, cursor), {cursor, t: g.t}); },
    /** What a terminal shows now: the texts of its buttons. */
    buttons(id) { const t = byId[id]; if (!t) return null; draw(t, null); return t.panel.hots.map((x) => String(x.hint ?? x.id)); },
  };
}
