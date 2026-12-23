// Leading a body to its target. The target is picked on the wristband's map
// (wrist/apps/map.mjs) and lives there; this shell keeps everything outside
// the band in step with it: the guide signs of the target's place show a cyan
// row with the arrow, the name and the distance; the visor's second line
// keeps the arrow from the eyes (along the road when there is one); the way
// is found again when the walker leaves it; arriving clears the target. A
// target survives leaving its place.
import * as THREE from 'three';
import {MODE} from './game/frames.mjs';
import {dist as fmt} from './wrist/style.mjs';

const MAP_PAGE = 2;
/** Arrived: closer than this to a point, a pad or a machine, the gate of a district place, m. */
const ARRIVE = {point: 3.5, pad: 9, gate: 26};
const WIDE = new Set(['pad', 'ship', 'vehicle']);

export function createNav({core, game, view, places, devices, work, region, settings}) {
  const g = game.g, wrist = devices.wrist;
  wrist.attach({core, game, view, places, devices, work, region, settings});
  const m = wrist.model, map = wrist.map;
  let routeT = 0, taskT = -9;

  /** The place the body is in, or the place the ship stands at with the body aboard. */
  function placeNow() {
    if (g.frame.kind === 'place') return g.frame.id;
    if (g.frame.place) return g.frame.place; // a wagon of the city's line
    const S = game.ship;
    if (S.mode === MODE.landed && S.landedPlace >= 0) return g.order[S.landedPlace] ?? null;
    return null;
  }
  const st = {
    get sel() { return map.sel; }, set sel(i) { map.sel = i; },
    get target() { return m.target; }, set target(t) { if (t) map.setTarget(t); else map.clearTarget(true); },
    get list() { return map.items; },
    get place() { return placeNow(); },
  };

  /**
   * The tracked task leads by itself: at every new step the band's target is
   * the step's, unless the player leads somewhere else by hand. A target he
   * cleared or reached comes back only with the next step.
   */
  function followTask() {
    if (g.t - taskT < 0.5 && g.t >= taskT) return;
    taskT = g.t;
    const t = m.trackedTask(), on = t && t.group === 'active' && t.src !== 'work' && t.src !== 'contract';
    const key = on ? `${t.id}|${t.now?.id ?? t.now?.text ?? ''}` : null;
    if (key === m.autoKey) return;
    const by = m.target?.task;
    m.autoKey = key;
    if (m.target && !by) return;
    if (!on || !t.target) { if (by) map.clearTarget(true); return; }
    map.setTarget({...t.target, task: t.id}, {quiet: true});
  }

  /** Each frame: the band's messages, the way, the signs, arrival. */
  function step() {
    wrist.step();
    followTask();
    const t = m.target;
    // The target follows the ship and the machines it stands for.
    if (t?.id === 'ship') { const S = game.ship; if (S.mode === MODE.landed) { t.xz = m.xz(S.pos); if (t.place && g.frames[t.place]) t.pos = g.frames[t.place].toLocal(S.pos); } }
    if (t?.car) { const v = m.vehicles().find((x) => x.id === t.car); if (v?.xz) t.xz = v.xz; }
    for (const [id, b] of Object.entries(view.built)) for (const w of b.anchors?.waysigns ?? []) w.set(t?.pos && t.place === id ? t : null);
    if (!t) return;
    const eye = game.eyeWorld(), here = t.xz ? m.xz(eye) : null;
    // Along the road: how far we are, and a new way when we have left it.
    if (here && m.route) {
      const a = wrist.X.routes.along(m.route, here, m.route.at ?? 0);
      m.route.at = a.i;
      if (a.d > 80 && g.t - routeT > 3) { routeT = g.t; map.route(); }
    } else if (here && !m.route && g.t - routeT > 3 && !g.seated && t.place !== placeNow()) { routeT = g.t; map.route(); }
    // Arrived?
    if (g.seated || g.anim) return;
    const place = placeNow();
    let d = Infinity, near = ARRIVE.gate;
    if (t.pos) {
      if (t.place !== place || !g.frames[place]) return;
      const p = g.frames[place].toLocal(eye);
      d = Math.hypot(p[0] - t.pos[0], p[2] - t.pos[2]); near = WIDE.has(t.kind) ? ARRIVE.pad : ARRIVE.point;
      if (Math.abs(p[1] - 1.7 - t.pos[1]) > 4.5) return;
    } else if (t.xz && here) {
      d = Math.hypot(here[0] - t.xz[0], here[1] - t.xz[1]);
      near = WIDE.has(t.kind) || t.car ? ARRIVE.pad : t.kind === 'point' ? 14 : ARRIVE.gate;
    }
    if (d < near) { map.clearTarget(true); game.toast(`На месте: ${t.name.replace(': ', ' · ')}`, ''); wrist.X.sfx('press'); }
  }

  /** The visor's line toward the target, from the eyes: «◎ ↗ Переработка · 85 м». */
  function visorLine() {
    const t = m.target;
    if (!t || g.seated || g.anim) return null;
    const eye = game.eyeWorld();
    const cam = game.camera(), f3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    let v, f, d;
    if (t.pos && t.place === placeNow() && g.frames[t.place]) {
      const fr = g.frames[t.place], p = fr.toLocal(eye), l = fr.dirToLocal([f3.x, f3.y, f3.z]);
      v = [t.pos[0] - p[0], t.pos[2] - p[2]]; f = [l[0], l[2]]; d = Math.hypot(v[0], v[1]);
    } else {
      const here = t.xz ? m.xz(eye) : null;
      if (!here) return null;
      f = m.heading();
      const r = m.route;
      if (r) {
        // The arrow looks along the road, some sixty metres ahead of the walker.
        const a = wrist.X.routes.along(r, here, r.at ?? 0);
        let i = a.i, left = 60;
        while (i + 1 < r.pts.length && left > 0) { left -= Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); i++; }
        v = [r.pts[i][0] - here[0], r.pts[i][1] - here[1]]; d = a.left + a.d;
      } else { v = [t.xz[0] - here[0], t.xz[1] - here[1]]; d = Math.hypot(v[0], v[1]); }
    }
    const fl = Math.hypot(f[0], f[1]) || 1, a = Math.atan2(v[0] * -f[1] / fl + v[1] * f[0] / fl, v[0] * f[0] / fl + v[1] * f[1] / fl);
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    return `◎ ${arrow} ${t.name} · ${fmt(d)}`;
  }

  return {
    map, st, step, visorLine, placeNow,
    press: (code) => wrist.press(code), wheel: (d) => wrist.wheel(d), pick: (it) => map.lead(it), drawMap() { /* the band draws its own map */ },
    get target() { return m.target; },
    /** Pick by id (tests and bots): the same as moving the choice there and pressing E. */
    pickId(id) { const i = map.items.findIndex((x) => x.id === id); if (i < 0) return false; map.sel = i; return map.lead(map.items[i]); },
    clear() { map.clearTarget(true); },
    /** The cyan rows the signs show now (for checks). */
    signs() { const out = []; for (const [id, b] of Object.entries(view.built)) for (const w of b.anchors?.waysigns ?? []) if (w.text) out.push({place: id, pos: w.pos, text: w.text}); return out; },
  };
}
export {MAP_PAGE};
