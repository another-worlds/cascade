// «Карта»: one map from the whole system to the room you stand in. Three
// scales share one camera: the system (quantum destinations), the district as
// a model (over the moon its relief, roads, nodes and trucks; the city and the
// stations their blocks, levels, line and trains, ADR 0087), a place (its plan
// and points). The wheel zooms to the cursor and goes on through the edge of a
// scale into the next; the tabs open any district from anywhere; the list on
// the right names everything the scale shows, and the arrow of a row leads
// there (E). The route it draws is `wrist.route`.
import {C, T, RAIL, HEAD, FOOT, PW, PH, alpha, tone, icon, nodeIcon, goodIcon, dist as fmt, span, groups, plural, cap1} from '../style.mjs';
import {createSurface, FILTERS, DANGER} from '../map/surface.mjs';
import {createSystemMap, GAP, FLAT, lean as slope, plane, near} from '../map/system.mjs';
import {createRelief, EXTENT} from '../map/relief.mjs';
import {createMini} from '../map/mini.mjs';
import {createVolume} from '../map/volume.mjs';
import {createTownView, CAT, levelWord} from '../map/town-view.mjs';
import {MODE} from '../../game/frames.mjs';
import {qrot} from '../../game/math.mjs';
import {Shape} from '../../ui/sheet.mjs';

const SIDE = 462;
const RECT = {x: RAIL, y: HEAD, w: PW - RAIL - SIDE, h: PH - HEAD - FOOT};
const COLUMN = {x: PW - SIDE, y: HEAD, w: SIDE, h: RECT.h};
const LIMIT = {system: [0.11, 2.2], district: [0.052, 9], place: [0.32, 13]};
const LAYERS = [['traffic', 'truck', 'Движение'], ['stock', 'stock', 'Запасы'], ['danger', 'danger', 'Опасность'], ['work', 'jobs', 'Работа']];
const STATUS = {ok: 'работает', short: 'нехватка', stopped: 'стоит', captured: 'захвачен'};
const DANGER_WORD = ['спокойно', 'бывают засады', 'опасно', 'очень опасно'];
/** Label sides that keep the district's names apart (right, left, up, down). */
const SIDES = {settlement: 'rlud', raiders: 'rdlu', hub: 'lrdu', smelter: 'lrdu', outpost: 'lrdu', icework: 'udlr', works: 'urld', farm: 'uldr', camp: 'udlr', garrison: 'dlru', prison: 'durl'};
/** A row of the list: two lines in the system, one elsewhere. */
const ROW = 60, ROW2 = 82;
/** Quantum destinations that are places with a plan of their own. */
const DEST_PLACE = {city_approach: 'city', station: 'station', belt_station: 'belt_station', settlement: 'settlement', outpost: 'outpost'};
const DEST_ICON = {city_approach: 'settlement', station: 'station', belt_station: 'station', settlement: 'settlement', outpost: 'pick'};

export function createMapApp(X) {
  const {m, dev} = X, {g, game, R} = m;
  const relief = R?.geo ? createRelief({core: m.core, geo: R.geo}) : null;
  const towns = X.towns, town = (id = cam.base) => towns.get(id); // the places without roads: the city, the stations
  const surface = createSurface({m, relief, towns});
  const system = createSystemMap({core: m.core});
  const mini = createMini({m, relief, towns});
  const volume = createVolume({band: dev.band, relief, rect: RECT, boxes: relief ? surface.boxes() : []});
  const lean = {on: true, t: 0, drawn: false, turned: -9}; // the district as a model: is it wanted, how far it leans now
  const tilted = () => lean.t > 0;
  const cam = {base: null, part: null, cx: 0, cz: 0, k: 1, kT: 1, a: null, pan: null, follow: true, moved: -9}; // part: the part of a town one looks at (its level)
  let ware = null; // the good the stock layer shows at every node, or null: what each lacks
  let layer = 'traffic', filter = 'all', items = [], itemsKey = '', lastScale = '', sel = -1, itemsT = -9;
  let trans = null, drag = null, snap = null, safe = false, pin = null, here = null;
  let listRect = {x: 0, y: 0, w: 0, h: 0}, revealSel = false, occ = [], covers = [], tipNow = null, stripW = 620, wayW = 0, tabsRow = 0, tabsW = 440;
  const view = {
    base: null, cx: 0, cz: 0, k: 1, rect: RECT,
    /** A point of the base (and its height over the map's plane: km in the system) → canvas units, and back for the plane. */
    px: (x, z, up = 0) => { if (tilted()) return volume.px(x, z, up); let u = x - view.cx, v = z - view.cz; if (cam.base === 'system') [u, v] = slope(u, v, up); return [RECT.x + RECT.w / 2 + u * view.k, RECT.y + RECT.h / 2 + v * view.k]; },
    inv: (sx, sy) => { if (tilted()) return volume.inv(sx, sy); let u = (sx - RECT.x - RECT.w / 2) / view.k, v = (sy - RECT.y - RECT.h / 2) / view.k; if (cam.base === 'system') [u, v] = plane(u, v); return [view.cx + u, view.cz + v]; },
  };

  // ---------------------------------------------------------------- where the reader is
  function look() {
    const w = m.where(), over = w.place || w.xz ? null : overTown(w.eye), id = over ?? w.place;
    here = {...w, over, head: m.heading()};
    if (id && g.frames[id]) {
      const f = g.frames[id], l = f.toLocal(w.eye);
      const camq = game.camera().q, d = f.dirToLocal(qrot([camq.w, camq.x, camq.y, camq.z], [0, 0, -1]));
      const n = Math.hypot(d[0], d[2]);
      here.local = l; here.feet = l[1] - 1.7; if (n > 0.05) here.lhead = [d[0] / n, d[2] / n];
    }
    return here;
  }
  /** The town he flies over (or by the station) now: close enough to stand on its map. */
  function overTown(eye) {
    let best = null, bd = 9000;
    for (const id of towns.ids) {
      const l = g.frames[id].toLocal(eye), E = town(id).extent, d = Math.hypot(Math.max(E.x0 - l[0], 0, l[0] - E.x1), Math.max(E.z0 - l[2], 0, l[2] - E.z1), l[1]);
      if (d < bd) { bd = d; best = id; }
    }
    return best;
  }
  /** Where he stands in a town, [x, y, z] of his feet, or null when he is elsewhere. */
  const feetIn = (id) => (here?.place === id && here.local ? [here.local[0], here.feet, here.local[2]] : null);
  const inMoon = (place) => surface.isDistrict(place);
  /** The place of the district the camera looks at from close. */
  function placeAt(x, z) {
    let best = null, bd = Infinity;
    for (const id of Object.keys(m.places)) {
      if (!inMoon(id)) continue;
      const [px, pz] = surface.toBase(id, 'district', 0, 0), r = m.places[id].flatten?.radius ?? m.places[id].radius ?? 200;
      const d = Math.hypot(px - x, pz - z);
      if (d < r * 1.25 + 60 && d < bd) { bd = d; best = id; }
    }
    return best;
  }
  /** Which scale the camera is in now. */
  const scale = () => {
    if (cam.base === 'system') return 'system';
    if (cam.base === 'district') return cam.kT >= 0.72 && placeAt(cam.cx, cam.cz) ? 'place' : 'district';
    return town()?.ready && cam.kT < cam.part.flatK ? 'district' : 'place'; // from there on a part is its flat plan, no longer its model
  };
  const curPlace = () => (cam.base === 'district' ? placeAt(cam.cx, cam.cz) : cam.base === 'system' ? null : cam.base);

  // ---------------------------------------------------------------- the camera
  function limit(base = cam.base) {
    const e = town(base)?.ready ? town(base).extent : null; // a whole town fits into the picture, but it gets no smaller than the moon's district
    return e ? [Math.max(LIMIT.district[0], Math.min(0.32, 620 / Math.max(e.x1 - e.x0, e.z1 - e.z0))), Math.max(LIMIT.place[1], Math.min(24, (cam.part?.fitK ?? 0) * 1.5))] : LIMIT[base] ?? LIMIT.place;
  }
  /** Look at a part of the town: its level lies open. */
  function setPart(q, now = false) { if (q) { cam.part = q; volume.focus(cam.base, q, now); } }
  function setCam(base, cx, cz, k, {animate = true, zoomIn = null, part = null} = {}) {
    if (cam.base !== null && base !== cam.base && dev.open) trans = {t: 0, zoomIn: zoomIn ?? k > cam.k, shot: snapshot()};
    const same = base === cam.base;
    cam.base = base; cam.a = null; volume.use(base);
    if (!same) { cam.part = null; if (!volume.has(base)) lean.t = 0; }
    if (town(base)?.ready) setPart(part ?? cam.part ?? town(base).main, !same);
    const [lo, hi] = limit();
    k = Math.max(lo, Math.min(hi, k));
    if (same && animate) cam.pan = {x: cx, z: cz, k};
    else { cam.cx = cx; cam.cz = cz; cam.k = k; cam.pan = null; }
    cam.kT = k; cam.moved = g.t; itemsT = -9;
    X.dirty();
  }
  /** Look at points of the current base at once. */
  function frame(pts, {pad = 90, max = 5, min = 0} = {}) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const k = Math.max(min, Math.min(max, (RECT.w - pad * 2) / Math.max(1, x1 - x0), (RECT.h - pad * 2) / Math.max(1, z1 - z0)));
    setCam(cam.base, (x0 + x1) / 2, (z0 + z1) / 2, k);
  }
  function myPoint(base = cam.base) {
    if (!here) look();
    if (base === 'system') return under(system.flat(here.eye));
    if (base === 'district') return here.xz;
    const p = feetIn(base);
    if (!p && here.over === base && town(base).ready) return [here.local[0], here.local[2], town(base).main.y]; // over it: the mark lies on the level one flies to
    return p && [p[0], p[2], p[1]];
  }
  /** The point of the system's plane that the picture shows where it shows `p`. */
  const under = (p) => { const [u, v] = plane(...slope(...p)); return [u, v]; };
  const openSystem = (at = null) => { const [x, y] = plane(1660, 200); setCam('system', at?.[0] ?? x, at?.[1] ?? y, at?.[2] ?? 0.176, {zoomIn: false}); };
  /** The whole district: every known node inside the part of the map that nothing covers. */
  function openDistrict(o = {}) {
    if (o.x !== undefined) { setCam('district', o.x, o.z, o.k ?? 0.42, o); return; }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const n of m.nodes()) { x0 = Math.min(x0, n.pos[0]); x1 = Math.max(x1, n.pos[0]); z0 = Math.min(z0, n.pos[1]); z1 = Math.max(z1, n.pos[1]); }
    if (x0 > x1) { setCam('district', -100, 3350, 0.082, o); return; }
    if (lean.on && volume.has('district')) { fit(m.nodes().map((n) => n.pos), o); return; }
    const M = {l: 78, r: 128, t: 104, b: 118}, k = Math.min((RECT.w - M.l - M.r) / (x1 - x0), (RECT.h - M.t - M.b) / (z1 - z0));
    setCam('district', (x0 + x1) / 2 + (M.r - M.l) / 2 / k, (z0 + z1) / 2 + (M.b - M.t) / 2 / k, k, o);
  }
  /** The same for the model: the camera that has these points inside what the controls leave free. */
  function fit(pts, {base = 'district', min = limit(base)[0], max = 0.55, ...o} = {}) {
    const far = base !== 'district', M = {l: 92, r: 150, t: m.target ? 196 : 150, b: far ? 96 : 156}, box = [RECT.x + M.l, RECT.y + M.t, RECT.x + RECT.w - M.r, RECT.y + RECT.h - M.b];
    let cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cz = pts.reduce((s, p) => s + p[1], 0) / pts.length, k = far ? Math.min(max, 1) : 0.09;
    volume.use(base);
    if (o.part) volume.focus(base, o.part, base !== cam.base);
    for (let i = 0; i < (far ? 16 : 9); i++) {
      volume.aim(cx, cz, k, lean.on ? 1 : 0, true);
      const q = pts.map((p) => volume.px(...p)), x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), y0 = Math.min(...q.map((p) => p[1])), y1 = Math.max(...q.map((p) => p[1]));
      const c0 = volume.inv(RECT.x + RECT.w / 2, RECT.y + RECT.h / 2), c1 = volume.inv(RECT.x + RECT.w / 2 + (x0 + x1 - box[0] - box[2]) / 2, RECT.y + RECT.h / 2 + (y0 + y1 - box[1] - box[3]) / 2);
      cx += (c1[0] - c0[0]) * 0.85; cz += (c1[1] - c0[1]) * 0.85;
      k = Math.max(min, Math.min(max, k * Math.min((box[2] - box[0]) / Math.max(1, x1 - x0), (box[3] - box[1]) / Math.max(1, y1 - y0)) ** 0.8));
    }
    setCam(base, cx, cz, k, o);
  }
  const corners = (q) => [[q.x0, q.z0, q.y], [q.x1, q.z0, q.y], [q.x0, q.z1, q.y], [q.x1, q.z1, q.y]];
  /** What a part is looked at by: what one goes to in it, or its corners when that is little. */
  function gist(id, q) {
    const p = surface.points(id).filter((it) => it.part === q && townView.wanted(it)).map((it) => [it.pos[0], it.pos[2], it.pos[1]]);
    return p.length > 3 ? p : corners(q);
  }
  /**
   * A town as a model. By itself: the part the reader is in, with the main one
   * when it hangs over it; else the main part. `part`: that one; `at`: the
   * point [x, y, z] and the reader; `whole`: everything.
   */
  function openTown(id, {part = null, at = null, whole = false, ...o} = {}) {
    const t = town(id), me = feetIn(id);
    if (!t.ready) { openPlace(id, {...o, at: at && [at[0], at[2]]}); return; }
    const own = part ?? (at ? t.partOf(at) : me ? t.partOf(me) : t.main), q = part ?? t.root(own), wide = whole ? t.main : q, over = part ? [] : t.parts.filter((p) => p !== q && t.root(p) === q);
    const pts = whole ? t.parts.flatMap(corners) : at ? [[at[0], at[2], at[1]], ...(me ? [[me[0], me[2], me[1]]] : gist(id, q))] : [...gist(id, q), ...over.flatMap(corners)];
    // A small part (a stop, a tier) is shown with what stands round it.
    fit(pts, {base: id, part: wide, max: at ? 2.4 : q.cells > 2500 ? q.flatK * 0.92 : 2.2, ...o});
  }
  /** Any district from anywhere: the moon's, or a town. */
  function openBase(id) {
    look(); sel = -1; cam.follow = false;
    if (id === 'district') openDistrict({zoomIn: true}); else openTown(id, {zoomIn: true});
    refresh(true); X.dirty();
  }
  /** The district the reader is in; from space, the one nearest to him. */
  function homeBase() {
    if (town(here.place ?? here.over)) return here.place ?? here.over;
    if (here.xz) return 'district';
    const D = (p) => Math.hypot(p[0] - here.eye[0], p[1] - here.eye[1], p[2] - here.eye[2]), all = towns.ids.map((id) => [id, D(g.frames[id].origin)]);
    if (R?.geo) all.push(['district', D(R.geo.frame.origin)]);
    return all.sort((a, b) => a[1] - b[1])[0]?.[0] ?? 'district';
  }
  function openPlace(id, o = {}) {
    const me = here?.place === id ? here.local : null, t = town(id);
    if (t?.ready) { // the flat plan of one of its parts, the reader's own if he is there
      const q = o.part ?? (me ? t.partOf(feetIn(id)) : t.main), mine = me && t.partOf(feetIn(id)) === q, k = q.fitK > 8 ? q.fitK : mine ? 3.1 : Math.min(q.fitK, 6); // a tier of a few rooms is seen whole
      setCam(id, mine ? me[0] : (q.x0 + q.x1) / 2, mine ? me[2] : (q.z0 + q.z1) / 2, Math.max(q.flatK * 1.02, k), {...o, part: q});
      return;
    }
    const b = surface.plan(id, surface.levelOf(id, here?.place, here?.feet)).bounds;
    const c = o.at ?? (me ? [me[0], me[2]] : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]);
    const k = o.k ?? (me ? 3.1 : Math.min(RECT.w / (b[2] - b[0] + 40), RECT.h / (b[3] - b[1] + 40), 6));
    if (inMoon(id)) { const p = surface.toBase(id, 'district', c[0], c[1]); setCam('district', p[0], p[1], Math.max(0.75, k), o); } else setCam(id, c[0], c[1], k, o);
  }
  /** The scale that fits where the reader is: the place, the district, or the system. */
  function openHere() {
    look(); cam.follow = !town(here.place); sel = -1;
    const flying = here.aboard && game.ship.mode !== MODE.landed;
    if (town(here.place)) openTown(here.place, {zoomIn: true, animate: false});
    else if (here.over && town(here.over).ground) openTown(here.over, {zoomIn: true, animate: false}); // low over the city, as over the moon's district
    else if (here.place) openPlace(here.place, {zoomIn: true, animate: false});
    else if (here.xz && !(flying && game.ship.altitude > 20_000)) openDistrict({x: here.xz[0], z: here.xz[1], k: 0.42, animate: false});
    else openSystem();
    cam.opened = cam.moved; // nobody has touched it yet
    refresh(true);
  }
  function centre() {
    look();
    const p = myPoint();
    if (!p) { openHere(); return; }
    if (town()?.ready) { // his own level, close enough to see what is round him
      const f = feetIn(cam.base), q = f ? town().partOf(f) : town().main, near = cam.kT >= 1.6 && cam.part === q;
      setCam(cam.base, p[0], p[1], Math.max(cam.kT, 1.6), {part: near ? q : town().root(q)});
      return;
    }
    cam.follow = true;
    setCam(cam.base, p[0], p[1], Math.max(cam.kT, cam.base === 'system' ? 0.3 : cam.base === 'district' ? 0.42 : 2.4));
  }
  function setScale(s) {
    look();
    const t = town();
    if (s === scale()) { if (s === 'district') { if (t) openTown(cam.base, {whole: true}); else openDistrict(); } else if (s === 'system') openSystem(); else centre(); return; }
    sel = -1;
    if (s === 'system') openSystem();
    else if (s === 'district') {
      cam.follow = false;
      const id = cam.base === 'system' ? homeBase() : cam.base;
      if (town(id)) openTown(id, {part: t && cam.part === t.root(cam.part) ? cam.part : null, zoomIn: cam.base === 'system'}); else openDistrict({zoomIn: cam.base === 'system'});
    } else if (t && cam.base !== here.place) openPlace(cam.base, {part: cam.part, zoomIn: true});
    else if (here.place) { cam.follow = true; openPlace(here.place, {zoomIn: true}); } else openPlace(curPlace() ?? (here.near && m.places[here.near.id] ? here.near.id : 'settlement'), {zoomIn: true});
    refresh(true);
    X.dirty();
  }

  /** The wheel over the map: one notch is 1.25, the point under the cursor stays. */
  function zoom(d, at) {
    const [lo, hi] = limit();
    const out = d > 0;
    if (out && cam.kT <= lo * 1.02) {
      if (g.t - cam.moved < 0.25 || cam.base === 'system') return true;
      const d = g.dests.find((q) => q.id === m.destOf(cam.base)); // the point of the system this place is
      sel = -1; openSystem(d ? [...under(system.flat(d.pos)), 1.0] : [GAP, 0, 1.2]); refresh(true);
      return true;
    }
    if (!out && cam.base === 'system') {
      const near = items.filter((i) => i.place).map((i) => { const [x, y] = view.px(...i.at); return {i, d: Math.hypot(x - at[0], y - at[1])}; }).sort((a, b) => a.d - b.d)[0];
      // At the edge of the scale the wheel goes on into the place nearest to the cursor.
      if (near && ((cam.kT >= 0.95 && near.d < 70) || cam.kT >= hi * 0.98)) { enter(near.i.place); return true; }
    }
    const w = view.inv(at[0], at[1]);
    cam.kT = Math.max(lo, Math.min(hi, cam.kT * (out ? 1 / 1.25 : 1.25)));
    cam.a = {x: w[0], z: w[1], sx: at[0], sy: at[1]}; cam.pan = null; cam.follow = false; cam.moved = g.t;
    if (town()?.ready) nearPart(w, out);
    X.dirty();
    return true;
  }
  /** Which part of a town the wheel goes to: the one under the cursor; away from a tier, the part it hangs over. */
  function nearPart(w, out) {
    const t = town(), q = cam.part, away = (r) => Math.hypot(Math.max(r.x0 - w[0], 0, w[0] - r.x1), Math.max(r.z0 - w[1], 0, w[1] - r.z1));
    if (out) { if (q !== t.root(q) && cam.kT * Math.max(q.x1 - q.x0, q.z1 - q.z0) < 130) setPart(t.root(q)); return; }
    if (away(q) < 30) return;
    const near = t.parts.filter((r) => away(r) < 90).sort((a, b) => away(a) - away(b))[0];
    if (near) setPart(near);
  }
  function enter(place) {
    look();
    sel = -1; cam.follow = false;
    if (inMoon(place)) { const [x, z] = surface.toBase(place, 'district', 0, 0); openDistrict({x, z, k: 0.16, zoomIn: true}); } else if (town(place)) openTown(place, {zoomIn: true}); else openPlace(place, {zoomIn: true});
    refresh(true);
  }
  /** The map's picture as it is now, for the passage between two bases. */
  function snapshot() {
    const cv = snap ??= document.createElement('canvas');
    cv.width = Math.round(RECT.w / 2); cv.height = Math.round(RECT.h / 2);
    const s = X.panel.canvas.width / PW;
    X.panel.paint(); cv.version = (cv.version ?? 0) + 1;
    cv.getContext('2d', {willReadFrequently: true}).drawImage(X.panel.canvas, RECT.x * s, RECT.y * s, RECT.w * s, RECT.h * s, 0, 0, cv.width, cv.height);
    return cv;
  }

  /** Each frame while the panel is open: the camera. True: draw again. */
  function animate(dt) {
    let moving = false;
    if (trans) { trans.t += dt / 0.28; moving = true; if (trans.t >= 1) trans = null; }
    if (cam.pan) {
      const f = 1 - Math.exp(-dt * 9);
      cam.cx += (cam.pan.x - cam.cx) * f; cam.cz += (cam.pan.z - cam.cz) * f; cam.k *= (cam.pan.k / cam.k) ** f;
      if (Math.abs(cam.k / cam.pan.k - 1) < 0.004 && Math.hypot(cam.pan.x - cam.cx, cam.pan.z - cam.cz) * cam.k < 0.6) { cam.cx = cam.pan.x; cam.cz = cam.pan.z; cam.k = cam.pan.k; cam.pan = null; }
      moving = true;
    } else if (Math.abs(cam.k / cam.kT - 1) > 0.002) {
      cam.k *= (cam.kT / cam.k) ** (1 - Math.exp(-dt * 16));
      if (Math.abs(cam.k / cam.kT - 1) < 0.004) cam.k = cam.kT;
      if (cam.a && tilted()) { volume.aim(cam.cx, cam.cz, cam.k, lean.t); const q = volume.inv(cam.a.sx, cam.a.sy); cam.cx += cam.a.x - q[0]; cam.cz += cam.a.z - q[1]; } else if (cam.a && cam.base === 'system') { const q = plane((cam.a.sx - RECT.x - RECT.w / 2) / cam.k, (cam.a.sy - RECT.y - RECT.h / 2) / cam.k); cam.cx = cam.a.x - q[0]; cam.cz = cam.a.z - q[1]; } else if (cam.a) { cam.cx = cam.a.x - (cam.a.sx - RECT.x - RECT.w / 2) / cam.k; cam.cz = cam.a.z - (cam.a.sy - RECT.y - RECT.h / 2) / cam.k; }
      moving = true;
    } else if (cam.a) cam.a = null;
    if (cam.follow && !cam.pan && !drag && cam.base !== 'system') {
      const p = myPoint();
      if (p && Math.hypot(p[0] - cam.cx, p[1] - cam.cz) * cam.k > 3) { cam.cx = p[0]; cam.cz = p[1]; moving = true; }
    }
    // The district leans over into its model, and lies flat again close to a place.
    const t = town(), can = cam.base !== 'system' && volume.has(cam.base), want = lean.on && can && (t ? scale() === 'district' : cam.kT < 0.62) ? 1 : 0;
    if (!can) lean.t = 0; else if (lean.t !== want) { lean.t = Math.max(0, Math.min(1, lean.t + (want ? dt : -dt) / 0.55)); moving = true; }
    if (volume.animate(dt)) moving = true;
    if (g.t - lean.turned < 0.12) moving = true;
    const E = cam.base === 'district' ? EXTENT : t?.ready ? t.extent : null;
    if (E) { cam.cx = Math.max(E.x0, Math.min(E.x1, cam.cx)); cam.cz = Math.max(E.z0, Math.min(E.z1, cam.cz)); }
    return moving;
  }
  /** Prepare the pictures a little each frame, open or not; true when they got better. */
  function prepare(ms) {
    // First the town one is in, and at once when its map is open already.
    const id = g.frame.kind === 'place' ? g.frame.id : g.frame.place ?? (game.ship.mode === MODE.landed ? g.order?.[game.ship.landedPlace] : null), mine = town(id);
    if (mine && !mine.broken && !volume.has(id)) return townStep(mine, dev.open && cam.base === id ? 8 : ms);
    if (relief && !relief.done && !(cam.base === 'system' && dev.open && !system.done)) return relief.step(ms);
    if (!system.done) return system.step(ms);
    if (volume.has('district') && volume.paint()) return true; // the model's ground, once, before anyone looks
    const next = [town(cam.base), ...towns.ids.map(town)].find((q) => q && !q.broken && !volume.has(q.id));
    return next ? townStep(next, dev.open && next.id === cam.base ? 8 : ms) : volume.send(X.view?.renderer) && false;
  }
  /** A little of a town, then its model; its programs go to the card at once. True when what is on the map got better. */
  function townStep(t, ms) {
    if (!t.step(ms)) return false;
    volume.add(t); X.view?.prepare?.(volume.group);
    if (cam.base !== t.id) return false;
    if (cam.moved === cam.opened) openHere(); else setPart(cam.part ?? t.main, true);
    return true;
  }

  // ---------------------------------------------------------------- the list of a scale
  function shipItem(base) {
    const S = game.ship;
    if (S.mode !== MODE.landed) return null;
    const place = S.landedPlace >= 0 ? g.order?.[S.landedPlace] ?? null : null;
    if (base !== 'district' && place !== base) return null;
    const f = place ? g.frames[place] : null;
    const it = {id: 'ship', kind: 'ship', icon: 'ship', name: 'Ваше судно', cat: 'move', color: C.green, place, pos: f ? f.toLocal(S.pos) : null, xz: m.xz(S.pos)};
    if (f) { const d = f.dirToLocal(qrot(S.q, [0, 0, -1])); it.yaw = Math.atan2(d[0], -d[2]); }
    return it.pos || it.xz ? it : null;
  }
  /** What was left where the player fell (state.mjs, `fellTask`). */
  const fellItems = () => m.tasks().filter((t) => t.src === 'fell' && t.target).map((t) => ({id: t.target.id, kind: 'fell', icon: 'things', name: 'Ваши вещи', cat: 'order', color: C.route, place: t.target.place, pos: t.target.pos, xz: t.target.xz, room: 'там, где вы упали', text: t.text}));
  /** «Планета · северный маяк» → «Северный маяк»: the body stands on the second line. */
  const beaconName = (s) => cap1(String(s).replace(/^(Планета|Луна)\s*[·:]\s*/, '').replace('экваториальный ', '').replace(/ \(.*\)$/, ''));
  function build() {
    const s = scale(), out = [];
    if (s === 'system') {
      const S = game.ship, known = Object.keys(DEST_PLACE);
      for (const d of g.dests) {
        const p = system.flat(d.pos), isPlace = !!DEST_PLACE[d.id];
        out.push({id: d.id, kind: isPlace ? 'dest' : 'beacon', dest: d.id, name: isPlace ? system.names[d.id] : beaconName(d.name), icon: DEST_ICON[d.id] ?? 'beacon', place: DEST_PLACE[d.id] ?? null, at: p, color: isPlace ? C.text : C.dim, sys: d.pos,
          body: d.pos[1] > 30_000_000 ? 'Луна' : 'Планета', d: Math.hypot(d.pos[0] - S.pos[0], d.pos[1] - S.pos[1], d.pos[2] - S.pos[2])});
      }
      out.sort((a, b) => (known.indexOf(a.id) + 1 || 99) - (known.indexOf(b.id) + 1 || 99));
    } else if (s === 'district' && town()) return townView.items(town(), {me: feetIn(cam.base), points: [...fellItems().filter((f) => f.place === cam.base && f.pos).map((f) => ({...f, part: town().partOf(f.pos)})), ...surface.points(cam.base)], ship: shipItem(cam.base)}); else if (s === 'district') {
      const me = here?.xz;
      for (const n of m.nodes()) out.push({id: n.id, kind: 'node', node: n, name: n.short, icon: nodeIcon(n), xz: n.pos, goal: n.gate ?? n.pos, color: tone(!n.status || n.status === 'ok' ? 'info' : n.status), status: n.status});
      for (const sp of m.data.subplaces ?? []) if (sp.node !== 'settlement' && m.nodeKnown(sp)) out.push({id: sp.id, kind: 'sub', name: sp.short, icon: nodeIcon(sp), xz: sp.pos, goal: sp.gate ?? sp.pos, color: C.soft});
      const ship = shipItem('district');
      if (ship?.xz) out.push({...ship, pos: null, goal: ship.xz});
      for (const v of m.vehicles()) if (v.mine && v.xz) out.push({id: `v:${v.id}`, kind: 'vehicle', vehicle: v, name: v.spec.short ?? v.name, icon: v.icon, xz: v.xz, goal: v.xz, color: C.green});
      for (const r of m.raids()) if (r.live) out.push({id: `raid:${r.id}`, kind: 'raid', raid: r, name: r.name, icon: 'raid', xz: r.xz, goal: r.xz, color: C.red});
      for (const f of fellItems()) if (f.xz) out.push({...f, place: null, pos: null, goal: f.xz});
      for (const it of out) it.d = me ? Math.hypot(it.xz[0] - me[0], it.xz[1] - me[1]) : null;
      out.sort((a, b) => (b.kind === 'raid') - (a.kind === 'raid') || (b.kind === 'fell') - (a.kind === 'fell') || (me ? a.d - b.d : 0));
    } else {
      const id = curPlace();
      if (!id) return out;
      const list = surface.points(id), ship = shipItem(id);
      if (ship?.pos) list.unshift(ship);
      list.unshift(...fellItems().filter((f) => f.place === id && f.pos));
      const me = here?.place === id ? here.local : null, t = town(id)?.ready ? town(id) : null;
      for (const it of list) {
        if (t && t.partOf(it.pos) !== cam.part) continue; // the plan is of one level
        if (filter !== 'all' && it.cat !== filter && !(filter === 'water' && it.kind === 'vend')) continue;
        it.name = it.name.replace(` «${m.placeShort(id)}»`, '') || it.name;
        it.at = surface.toBase(id, cam.base, it.pos[0], it.pos[2]);
        it.d = me ? Math.hypot(it.pos[0] - me[0], it.pos[2] - me[2]) : null;
        it.color = it.id === 'ship' ? C.green : it.kind === 'fell' ? C.route : {water: '#4fd6ff', trade: '#f2c230', work: '#ff9a4d', rest: '#b9a5ff', order: '#ff8f84', move: '#b9cdd6'}[it.cat] ?? C.soft;
        out.push(it);
      }
      const v = (q) => (t && q.kind === 'vend' ? 1 : 0); // a town has many machines: the nearest first, after all else
      out.sort((a, b) => v(a) - v(b) || (v(a) && me ? a.d - b.d : 0));
    }
    return out;
  }
  function refresh(force = false) {
    if (cam.base === null) return;
    const s = scale(), key = `${s}|${cam.base}|${s === 'place' ? curPlace() : ''}|${s === 'place' ? cam.part?.i ?? '' : ''}|${filter}`;
    if (!force && key === itemsKey && g.t - itemsT < 0.5 && g.t >= itemsT) return;
    const keep = s === lastScale ? items[sel]?.id : null;
    if (key !== itemsKey) X.panel.resetScroll('map');
    items = build(); itemsKey = key; itemsT = g.t; lastScale = s;
    sel = keep ? items.findIndex((i) => i.id === keep) : -1;
  }

  // ---------------------------------------------------------------- choosing and leading
  const cur = () => items[sel] ?? null;
  const pointOf = (it) => it.at ?? it.xz;
  function choose(i, {move = true} = {}) {
    sel = i;
    const it = cur();
    if (it && move) {
      cam.follow = false;
      const p = pointOf(it), me = myPoint(), s = scale();
      if (s === 'system') {
        const [x, y] = view.px(...p);
        if (Math.abs(x - RECT.x - RECT.w / 2) > RECT.w * 0.42 || Math.abs(y - RECT.y - RECT.h / 2) > RECT.h * 0.42) setCam('system', ...under(p), cam.kT);
      } else if (it.kind === 'part') openTown(cam.base, {part: it.part});
      else if (s === 'district' && town()) openTown(cam.base, {at: [p[0], p[2], p[1]]});
      else if (me && s === 'district' && lean.on && volume.has('district')) fit([p, me], {min: 0.07, max: 0.42});
      else if (me && (s === 'district' || here.place === curPlace())) frame([p, me], s === 'place' ? {pad: 130, max: 4.2, min: cam.base === 'district' ? 0.76 : 0} : {pad: 150, max: 0.42, min: 0.07});
      else setCam(cam.base, p[0], p[1], cam.kT);
    }
    X.dirty();
  }
  const isTarget = (it) => !it.dest && m.target?.id === it.id;
  /** Lead to a list item, or stop leading to it. */
  function lead(it) {
    if (!it) return false;
    if (it.dest) return quantum(it);
    if (it.kind === 'part') return lead(it.first);
    if (isTarget(it)) { clearTarget(); return true; }
    setTarget(it.pos ? {place: it.place, id: it.id, kind: it.kind, name: it.name, pos: it.pos.slice(), xz: inMoon(it.place) ? surface.toBase(it.place, 'district', it.pos[0], it.pos[2]) : null}
      : {id: it.id, kind: it.kind, name: it.node?.name ?? it.name, place: null, pos: null, xz: (it.goal ?? it.xz).slice(), node: it.kind === 'node' ? it.id : null});
    return true;
  }
  function setTarget(t, {quiet = false} = {}) {
    m.target = t;
    route();
    X.dirty();
    if (quiet) return;
    const r = m.route, away = elsewhere(t);
    if (away) aimShip(t);
    X.toast(`Цель: ${t.name}`, away ? `${away}: ${r?.via ? `сначала к судну, ${fmt(r.len)}` : here.aboard ? 'лететь судном' : `нужно судно, оно ${shipWhere()}`}` : cutOff(t) ? 'пешком отсюда не пройти' : r && r.len > 150 ? `${fmt(r.len)} · ${span(r.eta)}` : 'указатели ведут к ней');
    X.sfx('press'); X.dirty();
  }
  /** A target in the town one is in that the legs cannot reach from here: no floor, no lift and no train joins the two. */
  function cutOff(t) {
    const T = town(here.place);
    return !!t.pos && t.place === here.place && !m.route && !!T?.ready && !!here.local && T.walk.on([here.local[0], here.feet, here.local[2]]);
  }
  /** The name of the place of a target one can only fly to, or null when it is a walk or a ride away. */
  function elsewhere(t) {
    look();
    if (t.xz) return here.xz ? null : 'Луна';
    const id = t.place ?? DEST_PLACE[t.dest] ?? null;
    return id && id !== here.place ? m.placeName(id) : null;
  }
  /** The ship's drive takes the way there too, as from its own screen (quietly; the jump itself is the pilot's). */
  function aimShip(t) {
    if (![MODE.flight, MODE.landed].includes(game.ship.mode)) return;
    game.loadDests();
    const near = (id) => { const f = g.frames[DEST_PLACE[id]], p = f && m.xz(f.origin); return p && t.xz ? Math.hypot(p[0] - t.xz[0], p[1] - t.xz[1]) : Infinity; };
    const id = t.xz ? Object.keys(DEST_PLACE).sort((a, b) => near(a) - near(b))[0] : t.dest ?? m.destOf(t.place), r = id ? game.selectById(id) : null;
    if (r) m.jump = {...r, id};
  }
  /** «на площадке: Главная станция», «в полёте». */
  const shipWhere = () => { const S = game.ship, id = S.mode === MODE.landed && S.landedPlace >= 0 ? g.order?.[S.landedPlace] : null; return id ? `стоит: ${m.placeName(id)}` : S.mode === MODE.landed ? 'стоит в другом месте' : 'в полёте'; };
  function clearTarget(quiet = false) {
    if (!m.target) return;
    m.target = null; m.route = null;
    if (!quiet) X.toast('Цель снята', '');
    X.dirty();
  }
  /**
   * The way to the target from here: over the moon's district by the roads,
   * in a town on foot, by its lifts and its trains (map/route.mjs); when the
   * target is elsewhere, the way to the ship that stands here.
   */
  function route() {
    let t = m.target;
    m.route = null;
    if (!t) return;
    look();
    if (here.aboard && game.ship.mode !== MODE.landed) return;
    const S = game.ship, at = S.mode === MODE.landed && S.landedPlace >= 0 ? g.order?.[S.landedPlace] ?? null : null;
    if (town(here.place)) {
      m.route = X.routes.through(t, here, {ride: game.tram?.riding() ? {train: game.tram.st.train} : null, ship: at === here.place && !here.aboard ? g.frames[at].toLocal(S.pos) : null});
      return;
    }
    if (!here.xz || !R?.geo) return;
    const goal = t, away = !t.xz && !!(t.pos || t.dest);
    if (away) { const xz = S.mode === MODE.landed && !here.aboard ? m.xz(S.pos) : null; if (!xz) return; t = {...t, place: at, xz}; }
    if (!t.xz) return;
    if (t.place && t.place === here.place && Math.hypot(t.xz[0] - here.xz[0], t.xz[1] - here.xz[1]) < 600) return;
    // The quick way, and the one round the bad roads when there is such a choice.
    const fast = X.routes.find(here.xz, t.xz), calm = fast.danger >= 2 ? X.routes.find(here.xz, t.xz, {safe: true}) : null;
    const pair = calm && calm.danger < fast.danger ? [fast, calm] : null, r = pair && safe ? calm : fast;
    const other = pair && (safe ? fast : calm);
    m.route = {base: 'district', legs: null, via: away ? 'ship' : null, choice: other ? {safe, len: other.len, ground: other.off > other.len * 0.6, pts: other.pts} : null, to: goal, pts: r.pts, len: r.len, eta: X.routes.time(r, X.riding()), off: r.off, roads: r.roads, danger: r.danger, at: 0, foot: X.routes.time(r, null), rover: X.routes.time(r, m.data.vehicles?.rover ?? null)};
  }
  /** Choose a quantum destination: the ship's drive takes it as from its own screen. */
  function quantum(it) {
    if (g.seated && !g.qtMode && [MODE.flight, MODE.landed].includes(game.ship.mode)) game.toggleQt(); else game.loadDests();
    const r = game.selectById(it.dest);
    m.jump = r ? {...r, id: it.dest} : null;
    const no = r?.ok === false;
    X.toast(no ? `Квант: ${r.reason}` : `Квант: ${it.name}`, no ? '' : g.seated ? 'удерживайте B — прыжок' : 'цель стоит на приборах судна');
    X.sfx(no ? 'deny' : 'press'); X.dirty();
    return true;
  }
  /** Show a target of a task or a message on the map. */
  function show(t) {
    if (!t) return false;
    look(); cam.follow = false; pin = null;
    if (t.pos && town(t.place)?.ready) {
      openTown(t.place, {at: t.pos, zoomIn: true, animate: false}); refresh(true);
      const id = String(t.id).split(':').pop(); sel = items.findIndex((i) => i.id === id || i.id === t.id);
    } else if (t.pos && t.place) {
      openPlace(t.place, {at: [t.pos[0], t.pos[2]], k: 2.6, zoomIn: true, animate: false}); refresh(true);
      const id = String(t.id).split(':').pop(); sel = items.findIndex((i) => i.id === id || i.id === t.id);
    } else if (t.xz) {
      openDistrict({x: t.xz[0], z: t.xz[1], k: 0.24, zoomIn: true, animate: false}); refresh(true);
      sel = items.findIndex((i) => i.id === t.node || i.id === t.id); if (sel < 0) pin = {at: t.xz, name: t.name};
    } else if (t.place && town(t.place)) { openTown(t.place, {zoomIn: true, animate: false}); refresh(true); } else if (t.dest) { openSystem(); refresh(true); sel = items.findIndex((i) => i.id === t.dest); } else return false;
    return true;
  }

  // ---------------------------------------------------------------- drawing: labels and marks
  const free = (r) => r[0] > RECT.x + 6 && r[2] < RECT.x + RECT.w - 6 && r[1] > RECT.y + 8 && r[3] < RECT.y + RECT.h - 8 && !occ.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
  function label(ui, s, x, y, gap, color, {sides = 'rldu', size = T.xs, weight = 600, force = false} = {}) {
    // A mark at the very edge or under the controls says nothing of itself.
    if (force && (off(x, y, -12) || covers.some((o) => x > o[0] && x < o[2] && y > o[1] && y < o[3]))) force = false;
    const w = ui.measure(s, size, weight), h = size, q = gap * 0.72;
    const at = {r: [x + gap, y - h * 0.62], l: [x - gap - w, y - h * 0.62], u: [x - w / 2, y - gap - h * 1.12], d: [x - w / 2, y + gap],
      1: [x + q, y - q - h], 2: [x + q, y + q - h * 0.2], 3: [x - q - w, y - q - h], 4: [x - q - w, y + q - h * 0.2]}; // and the four corners, for a name that must be there
    const box = (k) => { const p = at[k]; return [p[0] - 5, p[1] - 2, p[0] + w + 5, p[1] + h * 1.2]; };
    let pick = null;
    for (const k of force ? `${sides}rlud1234` : sides) if (free(box(k))) { pick = k; break; }
    if (pick === null) {
      if (!force) return false;
      // No free side: the one that covers least, the controls and the edges count most.
      const lap = (r, o) => Math.max(0, Math.min(r[2], o[2]) - Math.max(r[0], o[0])) * Math.max(0, Math.min(r[3], o[3]) - Math.max(r[1], o[1]));
      let least = Infinity;
      for (const k of `${sides}rlud1234`) {
        const r = box(k), all = (r[2] - r[0]) * (r[3] - r[1]);
        let a = (all - lap(r, [RECT.x + 6, RECT.y + 8, RECT.x + RECT.w - 6, RECT.y + RECT.h - 8])) * 6;
        for (const o of occ) a += lap(r, o);
        for (const o of covers) a += lap(r, o) * 5;
        if (a < least - 1) { least = a; pick = k; }
      }
    }
    const p = at[pick], r = box(pick);
    occ.push(r);
    ui.rect(r[0], r[1], r[2] - r[0], r[3] - r[1], 'rgba(5,14,19,0.62)', 5);
    ui.text(s, p[0], p[1] + h * 0.88, size, color, {weight});
    return true;
  }
  const off = (x, y, e = 30) => x < RECT.x - e || y < RECT.y - e || x > RECT.x + RECT.w + e || y > RECT.y + RECT.h + e;
  function me(ui, p, head, r = 15) {
    const c = ui.ctx, [x, y] = view.px(...p);
    if (off(x, y, 20)) return;
    let a = head ? Math.atan2(head[1], head[0]) : -Math.PI / 2;
    if (head && tilted()) {
      const far = (q) => view.px(p[0] + Math.cos(q) * 96 / view.k, p[1] + Math.sin(q) * 96 / view.k, p[2]), h0 = a, tip2 = far(h0);
      a = Math.atan2(tip2[1] - y, tip2[0] - x);
      const cone = c.createRadialGradient(x, y, 6, x, y, 96);
      cone.addColorStop(0, 'rgba(88,217,255,0.5)'); cone.addColorStop(1, 'rgba(88,217,255,0)');
      c.fillStyle = cone; c.beginPath(); c.moveTo(x, y); for (let i = -3; i <= 3; i++) c.lineTo(...far(h0 + i * 0.2)); c.closePath(); c.fill();
    } else if (head) {
      const cone = c.createRadialGradient(x, y, 6, x, y, 96);
      cone.addColorStop(0, 'rgba(88,217,255,0.42)'); cone.addColorStop(1, 'rgba(88,217,255,0)');
      c.fillStyle = cone; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 96, a - 0.62, a + 0.62); c.closePath(); c.fill();
    }
    c.save(); c.translate(x, y); c.rotate(a + Math.PI / 2);
    c.beginPath(); c.moveTo(0, -r * 1.25); c.lineTo(r * 0.86, r * 0.92); c.lineTo(0, r * 0.42); c.lineTo(-r * 0.86, r * 0.92); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = 'rgba(3,12,17,0.9)'; c.stroke(); c.fillStyle = C.cyan; c.fill();
    c.restore();
    occ.push([x - r * 1.4, y - r * 1.4, x + r * 1.4, y + r * 1.4]);
  }
  /** The reader's own mark keeps its room from the labels. */
  function mineAt(p) { if (p) { const [x, y] = view.px(...p); occ.push([x - 19, y - 19, x + 19, y + 19]); } }
  function badge(c, x, y, r, col, fill = 'rgba(5,14,19,0.9)', lw = 2.4) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); }
  /** An item's area on the map: true while the cursor is on it. */
  function hotItem(ui, i, x, y, r) {
    return ui.hot({id: `at:${items[i].id}`, x: x - r, y: y - r, w: r * 2, h: r * 2, onPress: () => { choose(i, {move: false}); revealSel = true; X.sfx('select'); }, hint: 'выбрать'});
  }
  const tip = (x, y, a, b = '') => { tipNow = {x, y, a, b}; };
  function drawTip(ui) {
    if (!tipNow) return;
    const {x, y, a, b} = tipNow; tipNow = null;
    const w = Math.min(600, Math.max(ui.measure(a, T.xs, 650), b ? ui.measure(b, T.xs, 500) : 0) + 38), h = b ? 86 : 50;
    const px = Math.max(RECT.x + 10, Math.min(RECT.x + RECT.w - w - 10, x - w / 2)), py = y - h - 30 > RECT.y + 80 ? y - h - 30 : y + 30;
    ui.rect(px, py, w, h, 'rgba(8,22,30,0.97)', 8); ui.frame(px, py, w, h, C.cyanLine, 1.5, 8);
    ui.field(px, py, w, h, () => { ui.text(a, px + 18, py + 35, T.xs, C.text, {weight: 650, max: w - 34}); if (b) ui.text(b, px + 18, py + 70, T.xs, C.soft, {weight: 500, max: w - 34}); });
  }

  const townView = createTownView({X, view, off, label, badge, tip, take: (x, y, r) => occ.push([x - r, y - r, x + r, y + r])});

  // ---------------------------------------------------------------- drawing: the system
  function drawSystem(ui) {
    const c = ui.ctx, S = game.ship;
    system.drawStill(ui, view, g.t);
    // Their names stand over the globes, beside the stem of the pole.
    for (const [x0, n] of [[0, 'Планета'], [GAP, 'Луна']]) {
      const [x, y] = view.px(x0, 0), ty = y - system.bodyOf(x0).R * view.k - 30, w = ui.measure(n, T.s, 600), box = [x - 34 - w, ty - 34, x - 14, ty + 10];
      if (off(x, ty, -20) || !free(box)) continue;
      ui.text(n, x - 24, ty, T.s, C.soft, {align: 'right', weight: 600}); occ.push(box);
    }
    const mine = system.flat(here.eye), at = view.px(...mine);
    mineAt(mine);
    const picked = items.find((i) => i.dest === g.dests[g.sel]?.id), cu = cur();
    // The way of the jump: to the chosen destination, and to the one being read.
    // Marks that would cover each other (or the reader) step aside on a thin leader.
    const order = items.map((it, i) => {
      const [tx, ty] = view.px(...it.at), b = system.bodyOf(it.at[0]), dx = it.at[0] - b.x, dy = it.at[1], z = it.at[2], [bx, by] = view.px(b.x, 0);
      return {it, i, tx, ty, x: tx, y: ty, b, dx, dy, z, hid: near(dx, dy, z) < 0 && Math.hypot(tx - bx, ty - by) < b.R * view.k * 0.98};
    }).sort((a, b) => (a.it.kind === 'beacon') - (b.it.kind === 'beacon'));
    const big = order.filter((o) => o.it.kind !== 'beacon');
    for (let n = 0; n < 6; n++) big.forEach((o, i) => {
      const push = (x, y, min, ux, uy) => {
        let dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
        if (d >= min) return;
        if (d < 3) { dx = ux; dy = uy; d = Math.hypot(dx, dy); }
        o.x = x + dx / d * min; o.y = y + dy / d * min;
      };
      push(at[0], at[1], 48, -0.8, 0.5);
      for (let j = 0; j < i; j++) push(big[j].x, big[j].y, 60, 0.35, 0.95);
    });
    // What stands off the plane stands on a stem: from the plane, or from the pole of its globe.
    for (const o of order) {
      if (Math.abs(o.z) < 60 || off(o.tx, o.ty, 0)) continue;
      const far = Math.hypot(o.dx, o.dy), pole = far < o.b.R, foot = view.px(pole ? o.b.x + o.dx * o.b.R / Math.hypot(far, o.z) : o.it.at[0], pole ? o.dy * o.b.R / Math.hypot(far, o.z) : o.it.at[1], pole ? o.z * o.b.R / Math.hypot(far, o.z) : 0);
      if (Math.hypot(o.tx - foot[0], o.ty - foot[1]) < 10) continue;
      c.strokeStyle = 'rgba(150,215,238,0.34)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(...foot); c.lineTo(o.tx, o.ty); c.stroke();
      if (!pole) { c.beginPath(); c.ellipse(foot[0], foot[1], 6, 6 * FLAT, 0, 0, Math.PI * 2); c.stroke(); }
    }
    const spotOf = (it) => { const o = order.find((q) => q.it === it); return [o.x, o.y]; };
    // The freight boats between the four ports, as the ports' own boards tell of them.
    const boats = m.W?.lanes?.();
    if (boats?.on) system.lanes(c, Object.fromEntries(order.filter((o) => o.it.place && !off(o.x, o.y, 400)).map((o) => [o.it.place, [o.x, o.y]])), boats, (q) => m.good(q).color);
    if (cu && cu !== picked) system.jump(c, at, spotOf(cu), alpha(C.soft, 0.5), [3, 12]);
    if (picked && X.jumping()) system.jump(c, at, spotOf(picked), C.route, [16, 12], S.mode === MODE.travel ? g.t : 0);
    // The beacons first, so that a station covers a beacon behind it.
    for (const {it, i, x, y, tx, ty, hid} of order.slice().reverse()) {
      if (off(x, y)) continue;
      if (Math.hypot(x - tx, y - ty) > 6) { c.strokeStyle = 'rgba(190,226,240,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.stroke(); ui.circle(tx, ty, 4.5, C.text); }
      const small = it.kind === 'beacon' && view.k < 0.5;
      const r = small ? 11 : it.kind === 'beacon' ? 17 : 24;
      const on = hotItem(ui, i, x, y, Math.max(22, r)) || i === sel;
      if (it === picked && X.jumping()) { c.strokeStyle = C.route; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r + 8, 0, Math.PI * 2); c.stroke(); }
      if (small && !on) { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.strokeStyle = hid ? alpha(C.dim, 0.4) : C.dim; c.lineWidth = 2; c.strokeRect(-6, -6, 12, 12); c.restore(); } else system.mark(c, it.icon, x, y, r, it.color, on);
      if (on && i !== sel) tip(x, y, it.name, `${it.body} · ${fmt(it.d)}`);
      occ.push([x - r, y - r, x + r, y + r]);
    }
    for (const {it, i, x, y} of order) {
      if (off(x, y, 0)) continue;
      const on = i === sel || (it === picked && X.jumping());
      if (it.kind === 'beacon' && !on && view.k < 0.62) continue;
      label(ui, it.name, x, y, it.kind === 'beacon' ? 24 : 31, on ? C.cyan : it.kind === 'beacon' ? C.dim : C.text, {sides: {settlement: 'lud', outpost: 'dlr', station: 'udr', city_approach: 'dlr', belt_station: 'dlu'}[it.id] ?? 'rldu', force: on || it.kind !== 'beacon', weight: it.kind === 'beacon' ? 500 : 600});
    }
    me(ui, mine, null, 13);
  }

  // ---------------------------------------------------------------- drawing: the ground
  /** One line about a node under the cursor: the trouble, or its lowest stock, or how far it is. */
  function nodeTip(it) {
    if (it.raid) return `${it.raid.word} · ${fmt(it.d)}`;
    const n = it.node, low = n?.stocks.find((s) => s.need);
    if (n?.why) return cap1(n.why);
    if (layer === 'stock' && ware && n) { const w = wareAt(n); return w ? `${cap1(m.good(ware).short)}: ${Math.round(w.have)} из ${Math.round(w.cap)}${w.ask ? ` · отдают ${w.ask}, берут ${w.bid}` : ''}` : `${cap1(m.good(ware).short)}: не держат`; }
    if (layer === 'stock' && low) return `${cap1(m.good(low.good).short)}: ${Math.round(low.have)} из ${Math.round(low.cap)}`;
    if (layer === 'work' && n?.jobs.length) return n.jobs[0].title;
    return Number.isFinite(it.d) ? fmt(it.d) : '';
  }
  /** What a node holds of the chosen good and its prices, or null when it does not deal in it. */
  function wareAt(n) {
    const s = n.stocks.find((q) => q.good === ware);
    return s ? {...s, ask: n.live?.price?.[ware] ?? null, bid: n.live?.buy?.[ware] ?? null} : null;
  }
  /** Under a node: its stock of the chosen good and the price it asks, else three small bars of what it is short of. */
  function drawStocks(ui, x, y, n) {
    if (ware) {
      const s = wareAt(n);
      if (!s) return;
      const col = s.k < 0.15 ? C.red : s.k < 0.4 ? C.amber : C.green, a = `${Math.round(s.have)} / ${Math.round(s.cap)}`, base = m.good(ware).base || 1, b = s.ask ? `${s.ask < base * 0.94 ? '▼ ' : s.ask > base * 1.06 ? '▲ ' : ''}${s.ask} кр` : '';
      const w = Math.max(ui.measure(a, T.xs, 650), b ? ui.measure(b, T.xs, 550) : 0) + 24, h = b ? 78 : 44;
      ui.rect(x - w / 2, y + 30, w, h, 'rgba(5,14,19,0.9)', 8); ui.rect(x - w / 2 + 8, y + 30 + h - 9, (w - 16) * Math.min(1, s.k), 5, col, 2);
      ui.text(a, x, y + 58, T.xs, col, {align: 'center', weight: 650}); if (b) ui.text(b, x, y + 91, T.xs, C.text, {align: 'center', weight: 550});
      occ.push([x - w / 2, y + 30, x + w / 2, y + 30 + h]);
      return;
    }
    const list = n.stocks.filter((s) => s.need || s.k < 0.25).slice(0, 3), w = 92;
    list.forEach((s, i) => {
      const yy = y + 34 + i * 15, col = s.k < 0.15 ? C.red : s.k < 0.4 ? C.amber : C.green;
      ui.rect(x - w / 2 - 3, yy - 3, w + 6, 14, 'rgba(5,14,19,0.86)');
      ui.rect(x - w / 2, yy, w, 8, 'rgba(140,205,228,0.22)');
      ui.rect(x - w / 2, yy, Math.max(3, w * Math.min(1, s.k)), 8, col);
    });
    if (list.length) occ.push([x - w / 2 - 4, y + 28, x + w / 2 + 4, y + 36 + list.length * 15]);
  }
  function drawRoute(c, p, tp) {
    if (m.route?.legs && m.route.base === cam.base) return townView.way(c, m.route, p);
    if (m.route && m.route.base === cam.base) {
      const pts = m.route.pts, i0 = m.route.at ?? 0, st = Math.max(1, Math.floor(1.5 / (view.k * 8))), other = m.route.choice?.pts;
      if (other) {
        c.beginPath(); other.forEach((q0, i) => { if (i % st && i !== other.length - 1) return; const q = view.px(...q0); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
        c.lineJoin = c.lineCap = 'round'; c.strokeStyle = alpha(C.route, 0.5); c.lineWidth = 4; c.setLineDash([3, 11]); c.stroke(); c.setLineDash([]);
      }
      const a = p ? view.px(p[0], p[1]) : view.px(...pts[i0]);
      c.lineJoin = c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]);
      for (let i = i0 + 1; i < pts.length; i++) if ((i - i0) % st === 0 || i === pts.length - 1) { const q = view.px(...pts[i]); c.lineTo(q[0], q[1]); }
      c.strokeStyle = 'rgba(3,10,14,0.75)'; c.lineWidth = 11; c.stroke();
      c.strokeStyle = C.route; c.lineWidth = 6; c.stroke();
    } else if (tp && p && !town()) {
      const a = view.px(...p), b = view.px(...tp);
      c.strokeStyle = C.route; c.lineWidth = 4; c.lineCap = 'round'; c.setLineDash([4, 12]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]);
    }
  }
  /** What lies on the model's ground: the places' yards and the roads, each point at its height. */
  function drawGround(ui) {
    const c = ui.ctx, st = Math.max(1, Math.round(22 / (view.k * 8)));
    for (const q of surface.spots()) {
      c.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, [x, y] = view.px(q.x + Math.cos(a) * q.r, q.z + Math.sin(a) * q.r); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.fillStyle = 'rgba(88,217,255,0.07)'; c.fill(); c.strokeStyle = 'rgba(120,215,245,0.34)'; c.lineWidth = 1.6; c.stroke();
    }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of m.data.roads ?? []) {
      if (!m.roadKnown(r)) continue;
      const {w, color, dash} = surface.roadLook(r, view.k, layer), path = new Shape();
      let pen = false;
      for (let i = 0; i < r.pts.length; i++) {
        if (i % st && i !== r.pts.length - 1) continue;
        const [x, y] = view.px(r.pts[i][0], r.pts[i][1]);
        if (off(x, y, 260)) { pen = false; continue; }
        if (pen) path.lineTo(x, y); else path.moveTo(x, y);
        pen = true;
      }
      c.strokeStyle = 'rgba(3,10,14,0.72)'; c.lineWidth = w + 3.4; c.stroke(path);
      c.strokeStyle = color; c.lineWidth = w; c.globalAlpha = 0.92;
      if (dash) c.setLineDash([w * 2.2, w * 1.9]);
      c.stroke(path); c.setLineDash([]); c.globalAlpha = 1;
    }
  }
  function drawSurface(ui) {
    const c = ui.ctx, s = scale(), t = g.t, city = town()?.ready ? town() : null;
    if (tilted() && !city) drawGround(ui);
    if (!tilted()) surface.drawStill(ui, view, {layer: s === 'district' ? layer : 'traffic', part: cam.part?.i, here: here.place, y: here.feet, level: here.place ? surface.levelOf(here.place, here.place, here.feet) : 0, settled: !cam.pan && Math.abs(cam.k / cam.kT - 1) < 0.003, known: (m.data.roads ?? []).filter(m.roadKnown).length});
    const line = city && (s === 'district' || cam.part.stops.length > 0); // a plan is of one level: the line only where it stops
    if (line) townView.rail(ui, city);
    if (city && tilted()) townView.lifts(ui, city);
    const p = myPoint(), T0 = m.target;
    mineAt(p);
    // A target elsewhere: here it is the ship one goes to first.
    const ship = m.route?.via && m.route.base === cam.base ? m.route.pts[m.route.pts.length - 1] : null;
    const tp = ship ?? (T0 ? (cam.base === 'district' ? T0.xz : T0.place === cam.base && T0.pos ? [T0.pos[0], T0.pos[2], T0.pos[1]] : null) : null);
    const joints = drawRoute(c, p, tp);
    if (line) townView.trains(ui, city);
    if (tp && tilted()) { const [x, y] = view.px(...tp), ry = 36 * volume.squash; occ.push([x - 36, y - ry, x + 36, y + ry]); }
    const hits = [];
    // On the model a mark stands on a stem over its point.
    const lift = tilted() && s === 'district' ? 46 * lean.t : 0;
    const hid = (x, y) => covers.some((o) => x > o[0] - 9 && x < o[2] + 9 && y > o[1] - 9 && y < o[3] + 9); // half a mark from under the controls says nothing: a shorter stem, or none of it
    const alone = city && s === 'district' && cur() && cur().kind !== 'part' && !townView.open(city, cur().part) ? cur().part : null; // the chosen thing stands for its part
    items.forEach((it, i) => { if (city && s === 'district' && i !== sel && (!townView.shown(city, it) || it.part === alone)) return; if (it.kind === 'part' && !townView.shown(city, it)) return; const [x, y] = view.px(...pointOf(it)); if (off(x, y)) return; let up = lift; if (city) { while (up > 0 && hid(x, y - up)) up -= lift / 2; if (i !== sel && hid(x, y - up)) return; } hits.push([it, i, x, y - up, y]); });
    const own = lift ? null : hits.find((h) => h[0].id === 'ship'); // on the flat map the ship hides the pad it stands on
    if (own) for (let k = hits.length; k--;) { const h = hits[k]; if (h[0].kind === 'pad' && h[1] !== sel && Math.hypot(h[2] - own[2], h[3] - own[3]) < 30) hits.splice(k, 1); }
    if (lift) {
      // Marks that would hide each other stand one over the other, the nodes lowest.
      const rank = (h) => (h[0].kind === 'node' || h[0].kind === 'part' ? 0 : h[0].kind === 'raid' ? 1 : 2), set = [];
      for (const h of [...hits].sort((a, b) => rank(a) - rank(b))) { for (let n = 0; n < 4 && set.some((q) => Math.hypot(q[2] - h[2], q[3] - h[3]) < 45 * lean.t); n++) h[3] -= 47; set.push(h); }
    }
    if (lift) for (const [it, i, x, y, foot] of hits) {
      const col = i === sel ? C.cyan : it.color;
      c.strokeStyle = alpha(col, 0.85); c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, foot); c.stroke();
      c.beginPath(); c.ellipse(x, foot, 11, 11 * volume.squash, 0, 0, Math.PI * 2); c.fillStyle = alpha(col, 0.28); c.fill(); c.lineWidth = 2; c.stroke();
    }
    if (s === 'district') {
      for (const [it, , x, y] of hits) { const r = it.kind === 'node' ? 26 : 20; occ.push([x - r, y - r, x + r, y + r]); }
      const quiet = (it) => layer === 'stock' && ware && it.kind === 'node' && !wareAt(it.node);
      if (view.k > 0.14 && !city) roadNames(ui);
      for (const [it, i, x, y] of hits) {
        const node = it.kind === 'node' || it.kind === 'part', r = node ? 25 : it.kind === 'raid' ? 21 : 19;
        const over = hotItem(ui, i, x, y, Math.max(24, r + 3)), on = over || i === sel;
        if (over && i !== sel) tip(x, y, it.node?.name ?? it.name, city ? [it.body, it.kind !== 'part' && Number.isFinite(it.d) ? fmt(it.d) : ''].filter(Boolean).join(' · ') : nodeTip(it));
        if (it.kind === 'raid') { const q = (t * 0.7) % 1; c.strokeStyle = alpha(C.red, 0.75 * (1 - q)); c.lineWidth = 4; c.beginPath(); c.arc(x, y, r + 30 * q, 0, Math.PI * 2); c.stroke(); }
        if (it.status === 'captured' || it.status === 'stopped') badge(c, x, y, r + 8, alpha(C.red, 0.35 + 0.25 * Math.sin(t * 3)), 'rgba(0,0,0,0)', 5);
        c.globalAlpha = quiet(it) && !on ? 0.4 : 1;
        badge(c, x, y, r, i === sel ? C.cyan : on ? C.text : it.color);
        icon(c, it.icon, x, y, r * 1.36, i === sel ? C.cyan : node ? C.text : it.color, 1.9);
        c.globalAlpha = 1;
        if (layer === 'stock' && it.node) drawStocks(ui, x, y, it.node);
        if (layer === 'work' && it.node?.jobs.length) { ui.circle(x + r * 0.95, y - r * 0.85, 18, C.green); ui.text(String(it.node.jobs.length), x + r * 0.95, y - r * 0.85 + 10, T.xs, C.ink, {align: 'center', weight: 700}); occ.push([x + r * 0.95 - 18, y - r * 0.85 - 18, x + r * 0.95 + 18, y - r * 0.85 + 18]); }
      }
      if (city) townView.joints(ui, joints ?? []);
      if (layer === 'traffic' && !city) movers(ui);
      if (!city) events(ui);
      const big = (it) => it.kind === 'node' || it.kind === 'part';
      for (const [it, i, x, y] of hits) if (!quiet(it) || i === sel) label(ui, it.kind === 'part' && it.up && view.k > 0.24 ? `${it.name} · ${it.up}` : it.name, x, y, big(it) ? 31 : 25, i === sel ? C.cyan : it.status === 'captured' || it.kind === 'raid' ? '#ffb0a8' : big(it) || city ? C.text : C.soft, {sides: SIDES[it.id] ?? 'rldu', force: i === sel || big(it) || it.kind === 'raid', weight: big(it) ? 650 : 500});
      if (city && view.k > 1.1) townView.names(ui, city, surface.points(cam.base), cam.part);
    } else {
      const id = curPlace();
      const pl = id && !city ? surface.plan(id, surface.levelOf(id, here.place, here.feet)) : null;
      const boxes = [];
      for (const h of [...hits].sort((a, b) => (b[1] === sel) - (a[1] === sel))) {
        const [it, i, x, y] = h, r = 19, own = [x - r, y - r, x + r, y + r];
        const small = i !== sel && it.kind !== 'pad' && boxes.some((o) => own[0] < o[2] + 2 && own[2] > o[0] - 2 && own[1] < o[3] + 2 && own[3] > o[1] - 2);
        h[4] = small;
        const on = hotItem(ui, i, x, y, small ? 11 : 23) || i === sel;
        if (small) { ui.circle(x, y, 9, 'rgba(5,14,19,0.92)'); ui.circle(x, y, on ? 7.5 : 6, on ? C.text : it.color); if (on) tip(x, y, it.count > 1 ? `${it.name} × ${it.count}` : it.name, Number.isFinite(it.d) ? fmt(it.d) : ''); occ.push([x - 9, y - 9, x + 9, y + 9]); continue; }
        if (it.kind === 'pad' && view.k * it.size[0] > 70) { ui.text(it.number ?? '', x, y + 16, 46, on ? C.cyan : '#d5e8f0', {align: 'center', weight: 700}); occ.push([x - 26, y - 26, x + 26, y + 26]); continue; }
        ui.rect(x - r, y - r, r * 2, r * 2, 'rgba(5,14,19,0.92)', 9);
        ui.frame(x - r, y - r, r * 2, r * 2, i === sel ? C.cyan : on ? C.text : alpha(it.color, 0.9), i === sel ? 3.4 : 2.2, 9);
        icon(c, it.icon, x, y, 27, i === sel ? C.cyan : it.color, 1.9);
        occ.push(own); boxes.push(own);
      }
      if (cam.base === 'district') { movers(ui); events(ui); }
      for (const [it, i, x, y, small] of hits) if (!small) label(ui, it.count > 1 ? `${it.name} × ${it.count}` : it.name, x, y, 25, i === sel ? C.cyan : C.text, {force: i === sel, weight: 550});
      if (city) { townView.joints(ui, joints ?? []); townView.names(ui, city, surface.points(cam.base), cam.part, true); }
      if (pl && view.k > 1.5) for (const q of pl.named) {
        const [x, y] = view.px(...surface.toBase(id, cam.base, q.x, q.z));
        if (!off(x, y, 0) && ui.measure(q.name, T.xs, 500) < q.w * view.k + 60) label(ui, q.name, x, y, -14, C.soft, {sides: 'd', weight: 500});
      }
    }
    if (tp) {
      const [x, y] = view.px(...tp);
      const r = 31 + 3 * Math.sin(t * 4);
      c.strokeStyle = C.route; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, r, tilted() ? r * volume.squash : r, 0, 0, Math.PI * 2); c.stroke();
    }
    if (pin && cam.base === 'district') { const [x, y] = view.px(...pin.at); if (!off(x, y)) { c.strokeStyle = C.amber; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 34, 0, Math.PI * 2); c.stroke(); } }
    if (p) me(ui, p, cam.base === 'district' ? here.head : here.lhead);
  }
  /** Names of the roads along their straightest visible stretch. */
  function roadNames(ui) {
    const c = ui.ctx;
    for (const r of m.data.roads ?? []) {
      if (!m.roadKnown(r) || (r.len ?? 0) * view.k < 210) continue;
      const w = ui.measure(r.name, T.xs, 500) + 24, step = Math.max(4, Math.round(w / view.k / 16));
      let best = null;
      for (let i = step; i < r.pts.length - step; i += Math.max(3, step >> 1)) {
        const a = view.px(...r.pts[i - step]), b = view.px(...r.pts[i + step]), q = view.px(...r.pts[i]);
        if (off(a[0], a[1], -30) || off(b[0], b[1], -30)) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, hx = w / 2 * Math.abs(b[0] - a[0]) / L + 14, hy = w / 2 * Math.abs(b[1] - a[1]) / L + 32;
        const box = [q[0] - hx, q[1] - hy, q[0] + hx, q[1] + hy];
        if (!free(box)) continue;
        const bend = Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / L;
        const score = bend + Math.abs(i / r.pts.length - 0.5) * 14;
        if (!best || score < best.score) best = {score, q, a, b, box};
      }
      if (!best || best.score > 30) continue;
      let ang = Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]);
      if (ang > Math.PI / 2) ang -= Math.PI; else if (ang < -Math.PI / 2) ang += Math.PI;
      c.save(); c.translate(best.q[0], best.q[1]); c.rotate(ang);
      ui.font(T.xs, 500); c.textAlign = 'center'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = 'rgba(6,16,22,0.9)';
      c.strokeText(r.name, 0, -20); c.fillStyle = '#a9c0ca'; c.fillText(r.name, 0, -20); // clear of the trucks on it
      c.restore();
      occ.push(best.box);
    }
  }
  /** Trucks with their goods, patrols, and the raiders that are known. */
  function movers(ui) {
    const c = ui.ctx, net = m.st.net ?? {}, far = scale() === 'district';
    const marks = far ? items.filter((i) => i.kind === 'node').map((i) => view.px(...i.xz)) : [];
    for (const tr of net.trucks ?? []) {
      if (!Number.isFinite(tr.x) || tr.state === 'lost') continue;
      const [x, y] = view.px(tr.x, tr.z);
      // From afar a truck in a yard would only cover the yard's own mark.
      if (off(x, y) || marks.some((q) => Math.hypot(q[0] - x, q[1] - y) < 42)) continue;
      const gd = tr.units > 0 && tr.good ? m.good(tr.good) : null, col = gd?.color ?? C.dim;
      const on = ui.hot({id: `tr:${tr.id}`, x: x - 20, y: y - 20, w: 40, h: 40, hint: 'грузовик', onPress: () => X.go('net', {good: tr.good})});
      ui.rect(x - 16, y - 13, 32, 26, 'rgba(5,14,19,0.92)', 7); ui.frame(x - 16, y - 13, 32, 26, on ? C.text : col, 2.2, 7);
      icon(c, 'truck', x, y, 23, col, 2);
      occ.push([x - 17, y - 14, x + 17, y + 14]);
      if (on) tip(x, y, gd ? `${gd.name} · ${groups(tr.units)} ед.` : 'Пустой грузовик', `${m.node(tr.from)?.short ?? ''} — ${m.node(tr.to)?.short ?? ''}${Number.isFinite(tr.eta_s) ? ` · ${span(tr.eta_s)}` : ''}`);
    }
    for (const q of m.st.squads?.groups ?? []) {
      if (!Number.isFinite(q.x)) continue;
      const bad = q.side === 'rust' || q.side === 'raiders';
      // Raiders are seen on the map only where a raid is known to go on.
      if (q.alive === 0 || (bad && (far || !m.raids().some((r) => r.live && Math.hypot(r.xz[0] - q.x, r.xz[1] - q.z) < 500)))) continue;
      const [x, y] = view.px(q.x, q.z);
      if (off(x, y) || marks.some((k) => Math.hypot(k[0] - x, k[1] - y) < 38)) continue;
      const col = bad ? C.red : C.green, n = q.alive ?? q.members?.length ?? 0, unit = (m.st.squads?.patrols ?? []).find((p) => p.group === q.id);
      badge(c, x, y, 17, col); icon(c, bad ? 'skull' : 'shield', x, y, 23, col, 2);
      const on = ui.hot({id: `sq:${q.id}`, x: x - 20, y: y - 20, w: 40, h: 40, hint: 'отряд', onPress: () => {}});
      occ.push([x - 18, y - 18, x + 18, y + 18]);
      if (on) tip(x, y, bad ? '«Ржавые»' : unit?.name ?? (q.kind === 'convoy' ? 'Охрана конвоя' : 'Патруль гарнизона'), [n ? `${n} ${plural(n, 'человек', 'человека', 'человек')}` : '', unit ? {drive: 'едет по дороге', stop: 'стоит у ворот', call: 'едет на вызов'}[unit.phase] : ''].filter(Boolean).join(' · '));
    }
    for (const q of m.st.squads?.convoy?.trucks ?? []) {
      if (!Number.isFinite(q.x) || q.docked) continue;
      const [x, y] = view.px(q.x, q.z);
      if (off(x, y) || marks.some((k) => Math.hypot(k[0] - x, k[1] - y) < 38)) continue;
      const col = q.wreck ? C.red : q.hurt ? C.amber : C.green, on = ui.hot({id: `cv:${q.car}`, x: x - 20, y: y - 20, w: 40, h: 40, hint: 'конвой', onPress: () => {}});
      ui.rect(x - 16, y - 13, 32, 26, 'rgba(5,14,19,0.92)', 7); ui.frame(x - 16, y - 13, 32, 26, on ? C.text : col, 2.2, 7); icon(c, 'truck', x, y, 23, col, 2);
      occ.push([x - 17, y - 14, x + 17, y + 14]);
      if (on) tip(x, y, `Конвой: ${q.name}`, q.wreck ? 'разбит' : `${q.crates} ${plural(q.crates, 'ящик', 'ящика', 'ящиков')}${q.hurt ? ' · колесо пробито' : ''}`);
    }
  }
  function events(ui) {
    const c = ui.ctx;
    for (const e of m.st.net?.events ?? []) {
      if (!Number.isFinite(e.x) || !(['raid', 'lost', 'found', 'convoy'].includes(e.kind) || (e.kind === 'broken' && e.road)) || (Number.isFinite(e.until) && e.until < g.t)) continue;
      const [x, y] = view.px(e.x, e.z);
      if (off(x, y)) continue;
      const col = e.kind === 'raid' ? C.red : e.kind === 'found' ? C.cyan : C.amber, k = (g.t * 0.7) % 1;
      if (e.kind === 'raid') { c.strokeStyle = alpha(col, 0.7 * (1 - k)); c.lineWidth = 4; c.beginPath(); c.arc(x, y, 20 + 30 * k, 0, Math.PI * 2); c.stroke(); }
      badge(c, x, y, 20, col); icon(c, e.kind === 'raid' ? 'raid' : e.kind === 'found' ? 'pin' : e.kind === 'broken' ? 'repair' : 'warn', x, y, 27, col, 2);
      const on = ui.hot({id: `ev:${e.id}`, x: x - 22, y: y - 22, w: 44, h: 44, hint: 'событие', onPress: () => X.go('comm', {key: `e:${e.id}`})});
      occ.push([x - 21, y - 21, x + 21, y + 21]);
      if (on) tip(x, y, e.text);
    }
  }

  // ---------------------------------------------------------------- the controls over the map
  const GLASS = 'rgba(6,17,23,0.92)';
  function chips(ui) {
    const x0 = RECT.x + 16, y0 = RECT.y + 16, s = scale();
    const names = [['system', 'Система'], ['district', 'Округ'], ['place', 'Место']];
    ui.rect(x0, y0, 3 * 142 + 8, 52, GLASS, 10); ui.frame(x0, y0, 3 * 142 + 8, 52, C.line, 1.5, 10);
    names.forEach(([id, n], i) => {
      const on = id === s, x = x0 + 4 + i * 142;
      const hv = ui.hot({id: `scale:${id}`, x, y: y0 + 4, w: 142, h: 44, onPress: () => { setScale(id); X.sfx('select'); }, hint: n});
      if (on || hv) ui.rect(x, y0 + 4, 142, 44, on ? C.cyanHot : C.card2, 7);
      ui.text(n, x + 71, y0 + 36, T.s, on ? C.cyan : hv ? C.text : C.soft, {align: 'center', weight: on ? 700 : 600});
    });
    const bx = RECT.x + RECT.w - 64, mid = [RECT.x + RECT.w / 2, RECT.y + RECT.h / 2];
    [['plus', () => zoom(-1, mid), 'ближе'], ['minus', () => zoom(1, mid), 'дальше'], ['me', () => { centre(); X.sfx('select'); }, 'где я']].forEach(([ic, run, hint], i) => {
      const y = RECT.y + 16 + i * 56;
      const hv = ui.hot({id: `zoom:${ic}`, x: bx, y, w: 48, h: 48, onPress: run, hint});
      ui.rect(bx, y, 48, 48, hv ? '#123b49' : GLASS, 9); ui.frame(bx, y, 48, 48, C.line, 1.5, 9);
      icon(ui.ctx, ic, bx + 24, y + 24, 28, ic === 'me' || hv ? C.cyan : C.soft, 2.2);
    });
    if (s === 'district') tabs(ui, x0 + 3 * 142 + 8, y0);
    if (s === 'district') {
      // The model or the flat map; the needle shows north and turns the model back to it.
      const y = RECT.y + 184, on = lean.on, hv = ui.hot({id: 'zoom:lean', x: bx, y, w: 48, h: 48, onPress: () => { lean.on = !lean.on; X.sfx('select'); X.dirty(); }, hint: on ? 'плоская карта' : 'объёмная карта'});
      ui.rect(bx, y, 48, 48, on ? '#123b49' : hv ? '#10242d' : GLASS, 9); ui.frame(bx, y, 48, 48, on || hv ? C.cyanLine : C.line, 1.5, 9);
      ui.text('3D', bx + 24, y + 34, T.xs, on ? C.cyan : C.soft, {align: 'center', weight: 700});
      if (tilted()) {
        const ny = y + 56, hn = ui.hot({id: 'zoom:north', x: bx, y: ny, w: 48, h: 48, onPress: () => { volume.cam.yaw = 0; lean.turned = g.t; X.sfx('select'); X.dirty(); }, hint: 'север вверх'}), c = ui.ctx;
        ui.rect(bx, ny, 48, 48, hn ? '#10242d' : GLASS, 9); ui.frame(bx, ny, 48, 48, hn ? C.cyanLine : C.line, 1.5, 9);
        c.save(); c.translate(bx + 24, ny + 24); c.rotate(volume.yaw);
        c.fillStyle = C.red; c.beginPath(); c.moveTo(0, -17); c.lineTo(7, 0); c.lineTo(-7, 0); c.closePath(); c.fill();
        c.fillStyle = C.soft; c.beginPath(); c.moveTo(0, 17); c.lineTo(7, 0); c.lineTo(-7, 0); c.closePath(); c.fill(); c.restore();
      }
    }
    if (s === 'district' && cam.base === 'district') {
      let x = RECT.x + 16;
      const y = RECT.y + RECT.h - 64;
      for (const [id, ic, n] of LAYERS) {
        const on = id === layer, w = ui.measure(n, T.xs, 650) + 62;
        const hv = ui.hot({id: `layer:${id}`, x, y, w, h: 48, onPress: () => { layer = id; X.sfx('select'); X.dirty(); }, hint: n});
        ui.rect(x, y, w, 48, on ? '#123b49' : hv ? '#10242d' : GLASS, 9); ui.frame(x, y, w, 48, on ? C.cyanLine : C.line, 1.5, 9);
        icon(ui.ctx, ic, x + 28, y + 24, 27, on ? C.cyan : C.dim, 2);
        ui.text(n, x + 48, y + 34, T.xs, on ? C.text : C.soft, {weight: on ? 650 : 550});
        x += w + 10;
      }
      if (layer === 'stock') {
        // The goods: one press shows that good at every node, the next brings back what each lacks.
        const list = Object.keys(m.data.goods ?? {}), w = 48, gx = RECT.x + 16, gy = y - 60;
        ui.rect(gx - 4, gy - 4, list.length * w + 8, 56, GLASS, 10); ui.frame(gx - 4, gy - 4, list.length * w + 8, 56, C.line, 1.5, 10);
        list.forEach((id, i) => {
          const gd = m.good(id), on = ware === id, hv = ui.hot({id: `ware:${id}`, x: gx + i * w, y: gy, w, h: 48, onPress: () => { ware = on ? null : id; X.sfx('select'); X.dirty(); }, hint: gd.name});
          if (on || hv) ui.rect(gx + i * w + 2, gy + 2, w - 4, 44, on ? '#17495a' : '#10242d', 8);
          if (on) ui.rect(gx + i * w + 10, gy + 43, w - 20, 3, C.cyan, 1);
          icon(ui.ctx, goodIcon(id), gx + (i + 0.5) * w, gy + 23, 29, on ? C.text : gd.color, 2);
          if (hv) tip(gx + (i + 0.5) * w, gy + 6, gd.name);
        });
        drawTip(ui);
      }
      if (layer === 'danger') {
        const ws = DANGER_WORD.map((q) => ui.measure(q, T.xs, 500)), gy = y - 60, w = ws.reduce((a, b) => a + b + 66, 0) + 4;
        ui.rect(RECT.x + 12, gy - 4, w, 56, GLASS, 10); ui.frame(RECT.x + 12, gy - 4, w, 56, C.line, 1.5, 10);
        let lx = RECT.x + 28;
        DANGER.forEach((col, i) => { ui.rect(lx, gy + 21, 30, 7, col, 3); ui.text(DANGER_WORD[i], lx + 40, gy + 34, T.xs, C.soft, {weight: 500}); lx += ws[i] + 66; });
      }
    }
    if (s !== 'system' && !tilted()) {
      const L = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((q) => q * view.k > 60) ?? 5000, w = L * view.k;
      const x1 = RECT.x + RECT.w - 26, y = RECT.y + RECT.h - 24;
      ui.rect(x1 - w - 14, y - 44, w + 28, 56, GLASS, 9);
      ui.line([[x1 - w, y - 8], [x1 - w, y], [x1, y], [x1, y - 8]], C.soft, 2.4);
      ui.text(fmt(L), x1 - w / 2, y - 12, T.xs, C.soft, {align: 'center', weight: 600});
    } else if (tilted()) { // a square of the model's grid
      const word = town() && view.k > 0.3 ? '100 м' : '1 км', c = ui.ctx, w = ui.measure(word, T.xs, 600) + 82, x = RECT.x + RECT.w - 16 - w, y = RECT.y + RECT.h - 64;
      ui.rect(x, y, w, 48, GLASS, 9);
      c.strokeStyle = C.cyan; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 28, y + 14); c.lineTo(x + 52, y + 14); c.lineTo(x + 44, y + 34); c.lineTo(x + 14, y + 34); c.closePath(); c.stroke();
      ui.text(word, x + 66, y + 34, T.xs, C.soft, {weight: 600});
    }
  }
  /** Whose district it is: every one of them opens from anywhere; the reader's arrow stands on his own. */
  function tabs(ui, x1, y0) {
    const mine = here.xz ? 'district' : town(here.place) ? here.place : here.over, list = [...towns.ids.map((id) => [id, town(id).tab]), ...(relief ? [['district', 'Луна']] : [])];
    const ws = list.map(([id, n]) => ui.measure(n, T.xs, 700) + (id === mine ? 26 : 0)), room = RECT.x + RECT.w - 76 - x1 - 12 - 8, sum = ws.reduce((a, b) => a + b, 0);
    const pad = Math.min(15, (room - sum) / list.length / 2), row2 = pad < 6, p = row2 ? 14 : pad, y = row2 ? y0 + 58 : y0;
    let x = row2 ? RECT.x + 16 : x1 + 12;
    const w = sum + list.length * p * 2 + 8;
    ui.rect(x, y, w, 52, GLASS, 10); ui.frame(x, y, w, 52, C.line, 1.5, 10);
    x += 4;
    list.forEach(([id, n], i) => {
      const on = id === cam.base, bw = ws[i] + p * 2, hv = ui.hot({id: `base:${id}`, x, y: y + 4, w: bw, h: 44, onPress: () => { openBase(id); X.sfx('select'); }, hint: `карта: ${n}`}), col = on ? C.cyan : hv ? C.text : C.soft;
      if (on || hv) ui.rect(x, y + 4, bw, 44, on ? C.cyanHot : C.card2, 7);
      if (id === mine) icon(ui.ctx, 'me', x + p + 9, y + 26, 22, C.cyan, 2.2);
      ui.text(n, x + p + (id === mine ? 26 : 0), y + 36, T.xs, col, {weight: on ? 700 : 600});
      x += bw;
    });
    tabsRow = row2 ? 58 : 0; tabsW = w;
  }
  /** What the band leads to now, on the map. */
  function targetStrip(ui) {
    const t = m.target;
    if (!t || scale() === 'system') return;
    const y = RECT.y + 82 + (scale() === 'district' ? tabsRow : 0), x = RECT.x + 16, rest = X.rest();
    const ride = X.riding(), d = rest && !m.route.via ? `${fmt(rest.len)} · ${ride || m.route.legs ? '' : 'пешком '}${span(rest.s)}` : fmt(m.distTo(t) ?? NaN);
    const dw = ui.measure(d, T.xs, 550), w = Math.min(RECT.w - 112, ui.measure(t.name, T.xs, 650) + dw + 152);
    stripW = w; wayW = 0;
    ui.rect(x, y, w, 50, GLASS, 10); ui.frame(x, y, w, 50, alpha(C.route, 0.55), 1.5, 10);
    icon(ui.ctx, 'target', x + 27, y + 25, 28, C.route, 2);
    ui.field(x, y, w, 50, () => {
      ui.text(t.name, x + 52, y + 35, T.xs, C.text, {weight: 650, max: w - 134 - dw});
      ui.text(d, x + w - 62, y + 35, T.xs, C.soft, {align: 'right', weight: 550});
    });
    const ch = X.onWay() ? m.route.choice : null;
    if (ch && scale() === 'district') {
      const s = ch.safe ? `Дорогой ${fmt(ch.len)}, но опасно` : `Безопаснее ${ch.ground ? 'по грунту' : 'в обход'}: ${fmt(ch.len)}`, cw = ui.measure(s, T.xs, 600) + 74, cy = y + 58, ic = ch.safe ? 'danger' : 'shield', col = ch.safe ? C.amber : C.green;
      wayW = cw;
      const on = ui.hot({id: 'target:way', x, y: cy, w: cw, h: 46, onPress: () => { safe = !safe; route(); X.sfx('select'); X.dirty(); }, hint: s});
      ui.rect(x, cy, cw, 46, on ? '#123b49' : GLASS, 9); ui.frame(x, cy, cw, 46, on ? col : alpha(col, 0.5), 1.5, 9);
      icon(ui.ctx, ic, x + 28, cy + 23, 27, col, 2); ui.text(s, x + 52, cy + 33, T.xs, on ? C.text : C.soft, {weight: 600});
    }
    if (rest && m.route.legs && (rest.leg?.kind !== 'walk' || m.route.legs.length - rest.i > 1 || m.route.via)) {
      // The way in its stretches: on foot, a lift, a train, the ship.
      const list = townView.legs(m.route, rest), ws = list.map((q) => ui.measure(q.text, T.xs, 600) + 44), cw = ws.reduce((a, b) => a + b, 0) + (list.length - 1) * 26 + 26, cy = y + 56;
      wayW = cw;
      ui.rect(x, cy, cw, 46, GLASS, 9); ui.frame(x, cy, cw, 46, alpha(C.route, 0.35), 1.5, 9);
      let lx = x + 14;
      list.forEach((q, i) => {
        icon(ui.ctx, q.icon, lx + 15, cy + 23, 27, i ? C.soft : C.route, 2); ui.text(q.text, lx + 35, cy + 33, T.xs, i ? C.soft : C.text, {weight: 600}); lx += ws[i];
        if (i < list.length - 1) { ui.line([[lx + 5, cy + 16], [lx + 12, cy + 23], [lx + 5, cy + 30]], C.dim, 2.2); lx += 26; }
      });
    }
    const hv = ui.hot({id: 'target:clear', x: x + w - 50, y: y + 3, w: 46, h: 44, onPress: () => clearTarget(), hint: 'снять цель'});
    icon(ui.ctx, 'cross', x + w - 27, y + 25, 24, hv ? C.text : C.dim, 2.4);
  }

  // ---------------------------------------------------------------- the column: the list and the card
  function column(ui) {
    const {x, y, w, h} = COLUMN, s = scale();
    ui.rect(x, y, w, h, 'rgba(7,18,25,0.72)'); ui.line([[x, y], [x, y + h]], C.line, 1.5);
    const it = cur(), px = x + 20, pw = w - 40, place = s === 'place' ? curPlace() : null, city = town()?.ready ? town() : null;
    ui.field(x, y, w, h, () => {
      ui.text(s === 'system' ? 'Система' : city ? (s === 'place' && city.parts.length > 1 ? cam.part.name : city.name) : s === 'district' ? 'Округ «Купол»' : place ? m.placeName(place) : 'Место', px, y + 46, T.m, C.text, {weight: 700, max: pw, min: 29});
      let ly = y + 66;
      if (s === 'place') {
        const cw = pw / FILTERS.length;
        FILTERS.forEach(([id, n], i) => {
          const on = id === filter, bx = px + i * cw;
          const hv = ui.hot({id: `filter:${id}`, x: bx, y: ly, w: cw - 6, h: 46, onPress: () => { filter = id; sel = -1; refresh(true); X.sfx('select'); X.dirty(); }, hint: n});
          ui.rect(bx, ly, cw - 6, 46, on ? '#123b49' : hv ? C.card2 : C.card, 8);
          icon(ui.ctx, {all: 'layers', work: 'jobs', trade: 'shop', water: 'water', rest: 'bed', move: 'rover'}[id], bx + (cw - 6) / 2, ly + 23, 29, on ? C.cyan : hv ? C.text : C.dim, 2);
        });
        ly += 58;
      } else {
        const mine = s === 'district' && (city ? here.place === cam.base : !!here.xz), w0 = here.place === cam.base && here.room ? here.room : here.sub;
        // Where the reader is, and only if it is here.
        if (s === 'system') ui.text('Цели квантового прыжка', px, ly + 24, T.xs, C.dim, {weight: 500, max: pw});
        else if (mine && !city) ui.text(statusLine(), px, ly + 24, T.xs, C.dim, {weight: 500, max: pw});
        else if (mine) { icon(ui.ctx, 'me', px + 11, ly + 14, 24, C.cyan, 2.2); ui.text(`Вы здесь: ${w0}`, px + 32, ly + 24, T.xs, C.cyan, {weight: 600, max: pw - 32, min: 29}); } else ui.text(here.over && here.over === cam.base ? `Вы в полёте · ${here.sub.split(' · ')[1] ?? 'рядом'}` : `Вы: ${here.place || here.xz ? m.placeName(here.place ?? 'settlement') : here.title.toLowerCase()}`, px, ly + 24, T.xs, C.dim, {weight: 500, max: pw});
        ly += 42;
      }
      const cardH = it ? cardHeight(it) : 0, lh = y + h - ly - (cardH ? cardH + 14 : 12);
      if (!items.length) ui.wrap(s === 'place' && filter !== 'all' ? `«${FILTERS.find((f) => f[0] === filter)[1]}»: здесь такого нет.` : 'Здесь нет отмеченных мест.', px, ly + 36, pw, T.xs, C.dim);
      const rh0 = s === 'system' || (s === 'district' && city) ? ROW2 : ROW;
      if (revealSel && sel >= 0) { ui.reveal('map', sel * rh0, rh0, lh); revealSel = false; }
      listRect = {x: x + 8, y: ly, w: w - 16, h: lh};
      ui.list('map', x + 8, ly, w - 16, lh, items, rh0, (r, rx, ry, rw, rh, i) => row(ui, r, rx, ry, rw, rh, i));
      if (it) card(ui, it, x + 12, y + h - cardH - 4, w - 24, cardH);
    });
  }
  function statusLine() {
    const n = items.filter((i) => i.kind === 'node'), bad = n.filter((i) => i.status && i.status !== 'ok').length;
    return bad ? `Неблагополучно: ${bad} ${plural(bad, 'узел', 'узла', 'узлов')}` : `${n.length} ${plural(n.length, 'узел', 'узла', 'узлов')} на связи`;
  }
  /** A part of a town in its list: what follows is in it. */
  function partRow(ui, it, x, y, w, h, i) {
    const on = i === sel, hv = ui.hot({id: `row:${it.id}`, x, y: y + 2, w, h: h - 4, onPress: () => { choose(i); X.sfx('select'); }, hint: 'показать'});
    ui.rect(x, y + 5, w, h - 10, on ? C.cyanSoft : hv ? C.card2 : 'rgba(140,205,228,0.075)', 9);
    if (on) ui.rect(x, y + 12, 5, h - 24, C.cyan, 2);
    icon(ui.ctx, it.icon, x + 32, y + h / 2, 34, it.mine || on ? C.cyan : C.text, 1.9);
    ui.field(x, y, w, h, () => {
      ui.text(it.name, x + 60, y + 38, T.s, C.text, {weight: 700, max: w - 74, min: 28});
      ui.text(it.body, x + 60, y + 69, T.xs, it.mine ? C.cyan : C.dim, {weight: it.mine ? 650 : 500, max: w - 74});
    });
  }
  function row(ui, it, x, y, w, h, i) {
    if (it.kind === 'part') { partRow(ui, it, x, y, w, h, i); return; }
    const on = i === sel, isT = isTarget(it) || (it.dest && X.jumping() && it.dest === g.dests[g.sel]?.id);
    const hv = ui.hot({id: `row:${it.id}`, x, y: y + 2, w: w - 62, h: h - 4, onPress: () => { choose(i); X.sfx('select'); }, hint: 'показать'});
    const bx = x + w - 56, go = ui.hot({id: `go:${it.id}`, x: bx, y: y + 6, w: 52, h: h - 12, onPress: () => { sel = i; lead(it); }, hint: isT ? 'снять цель' : it.dest ? 'цель прыжка' : 'вести'});
    // The arrow comes with the cursor: twelve of them would only be noise, and take the room of the names.
    const arrow = on || hv || go || isT, edge = arrow ? 68 : 18;
    if (on || hv || go) ui.rect(x, y + 2, w, h - 4, on ? C.cyanSoft : C.card, 9);
    if (on) ui.rect(x, y + 10, 5, h - 20, C.cyan, 2);
    icon(ui.ctx, it.icon, x + 32, y + h / 2, 31, isT ? C.route : on ? C.cyan : it.color, 1.9);
    const has = layer === 'stock' && ware && it.kind === 'node' && scale() === 'district' ? wareAt(it.node) : undefined;
    const d = has ? `${Math.round(has.have)} / ${Math.round(has.cap)}` : has === null ? '—' : Number.isFinite(it.d) ? fmt(it.d) : '', dw = d ? ui.measure(d, T.xs, 500) + 14 : 0;
    ui.field(x, y, w - edge + 6, h, () => {
      if (h > ROW) {
        ui.text(it.name, x + 60, y + 36, T.s, isT ? '#ff9fe4' : it.kind === 'beacon' && !on ? C.soft : C.text, {weight: on ? 650 : 550, max: w - 128, min: 28.4});
        const dw2 = d ? ui.measure(d, T.xs, 500) + 24 : 0, room = w - (arrow ? 128 : 78);
        ui.text(it.body, x + 60, y + 69, T.xs, C.dim, {weight: 500, max: room - dw2});
        if (d) ui.text(d, x + 60 + room, y + 69, T.xs, C.dim, {align: 'right', weight: 500});
        return;
      }
      const name = it.count > 1 ? `${it.name} × ${it.count}` : it.name, bold = on ? 650 : 550, room = w - 60 - edge, tight = arrow && !has && ui.measure(name, 28.4, bold) > room - dw;
      ui.text(name, x + 60, y + h / 2 + 11, T.s, isT ? '#ff9fe4' : it.kind === 'beacon' && !on ? C.soft : C.text, {weight: bold, max: tight ? room : room - dw, min: 28.4});
      if (d && !tight) ui.text(d, x + w - edge, y + h / 2 + 11, T.xs, C.dim, {align: 'right', weight: 500});
    });
    if (!arrow) return;
    if (go) ui.rect(bx, y + 6, 52, h - 12, C.cyanHot, 8);
    icon(ui.ctx, isT && !it.dest ? 'cross' : 'right', bx + 26, y + h / 2, 28, isT ? C.route : go ? C.cyan : on ? C.soft : C.faint, 2.2);
  }

  /** What the card of an item says; its height is its content. */
  function cardOf(it) {
    const out = {title: it.name, sub: '', rows: [], buttons: [], text: null, status: null, stocks: null, warn: null, danger: null};
    if (it.dest) {
      const j = m.jump?.id === it.dest ? m.jump : null;
      out.sub = it.kind === 'beacon' ? 'Маяк' : it.place === 'station' || it.place === 'belt_station' ? 'Станция' : it.place === 'outpost' ? 'Рудник' : 'Поселение';
      out.rows.push(['Расстояние', fmt(it.d)]);
      if (j?.ok) out.rows.push(['В пути', span(j.eta_s)], ['Топливо', `${(j.fuel_g / 1000).toFixed(1).replace('.', ',')} кг`]);
      else if (j) out.warn = cap1(j.reason);
      out.buttons.push(['Цель прыжка', () => quantum(it), true, 'quantum']);
      const boats = m.W?.lanes?.(), port = boats?.on ? boats.ports.find((p) => p.id === it.place) : null;
      if (port) {
        const n = boats.boats.filter((b) => b.goal === port.id && b.phase === 'fly').length, dry = port.needs.filter((q) => port.stock[q] < port.cap[q] * 0.15).map((q) => m.good(q).short);
        if (n) out.rows.push(['Рейсов сюда', String(n)]);
        if (dry.length) out.rows.push(['Кончается', dry.slice(0, 2).join(', ')]);
      }
      if (it.place) out.buttons.push(['Открыть', () => enter(it.place), false, 'enter']);
    } else if (it.kind === 'part') {
      const q = it.part;
      out.sub = it.mine ? 'Вы здесь' : it.up ? cap1(it.up) : 'На вашем уровне';
      if (!it.mine && !it.up) out.sub = q.pads ? 'Причалы и залы' : 'Часть места';
      if (!it.mine && it.d > 1) out.rows.push(['Отсюда', fmt(it.d)]);
      if (q.pads) out.rows.push(['Площадок', String(q.pads)]);
      if (it.first?.kind === 'stop' && !isTarget(it.first)) out.rows.push(...townView.stopRows(town(), it.first));
      if (it.first && !it.mine) out.buttons.push([isTarget(it.first) ? 'Снять цель' : 'Вести', () => lead(it.first), true, 'lead']);
      out.buttons.push(['План', () => { openPlace(cam.base, {part: q, zoomIn: true}); refresh(true); X.dirty(); }, !out.buttons.length, 'plan']);
    } else if (it.kind === 'node') {
      const n = it.node;
      out.title = n.name; out.sub = `${m.org(n.org).short}${n.people ? ` · ${n.people} ${plural(n.people, 'человек', 'человека', 'человек')}` : ''}`;
      out.status = n.status; out.why = n.why;
      out.stocks = n.stocks.slice(0, 4);
      if (!out.stocks.length) out.text = n.text;
      const made = [...new Set((n.recipes ?? []).flatMap((r) => Object.keys(r.out ?? {})))].map((q) => m.good(q).short), all = made.length;
      while (made.length > 1 && made.join(', ').length > 20) made.pop();
      if (all) out.rows.push(['Делает', made.join(', ') + (made.length < all ? ` +${all - made.length}` : '')]);
      if (n.jobs.length) out.rows.push(['Работа', `${n.jobs.length} ${plural(n.jobs.length, 'заказ', 'заказа', 'заказов')}`]);
      out.buttons.push([isTarget(it) ? 'Снять цель' : 'Проложить путь', () => lead(it), true, 'lead']);
      if (n.live) out.buttons.push(['Цены', () => X.go('net', {node: n.id}), false, 'prices']);
    } else if (it.kind === 'raid') {
      const r = it.raid;
      out.title = r.name; out.sub = r.road || 'Налёт на дороге'; out.status = 'bad'; out.why = r.word;
      if (r.to) out.rows.push(['Груз ждут', m.placeShort(r.to)]);
      if (r.foes) out.rows.push(['Налётчиков', String(r.foes)]);
      out.rows.push(['Патруль', r.help ? 'уже там' : 'поднят']);
      out.buttons.push([isTarget(it) ? 'Снять цель' : 'Проложить путь', () => lead(it), true, 'lead']);
    } else if (it.kind === 'vehicle') {
      const v = it.vehicle;
      out.title = v.name; out.sub = v.spec.class === 'combat' ? 'Боевая машина' : v.rented ? 'Взята в аренду' : 'Ваша машина';
      if (Number.isFinite(v.energy)) out.rows.push(['Заряд', `${Math.round(v.energy)} %`]);
      if (Number.isFinite(v.hull)) out.rows.push(['Корпус', `${Math.round(v.hull)} из ${Math.round(v.hull_max ?? v.hull)}`]);
      out.buttons.push([isTarget(it) ? 'Снять цель' : 'Проложить путь', () => lead(it), true, 'lead']);
    } else {
      if (it.kind === 'fell') out.text = it.text;
      out.sub = it.kind === 'fell' ? 'Там, где вы упали' : it.kind === 'sub' ? 'Место округа' : it.id === 'ship' ? 'Стоит на площадке' : CAT[it.cat] ?? '';
      if (Number.isFinite(it.d) && !(isTarget(it) && X.onWay())) out.rows.push(['Отсюда', fmt(it.d)]);
      if (it.pos && here?.place === it.place && Number.isFinite(here.feet) && !(isTarget(it) && X.onWay())) { const dy = it.pos[1] - here.feet; if (Math.abs(dy) > 4) out.rows.push(['Уровень', `${Math.abs(Math.round(dy))} м ${dy > 0 ? 'выше' : 'ниже'}`]); }
      if (town(it.place)?.ready) {
        if (it.kind === 'stop') out.sub = 'Остановка поезда'; else if (it.room && it.room !== it.name && it.id !== 'ship') out.sub = it.room;
        if (it.kind === 'stop' && !isTarget(it)) out.rows.push(...townView.stopRows(town(it.place), it));
        if (here.place !== it.place) out.rows.push(['Добраться', 'судном']); else if (isTarget(it) && cutOff(it)) out.warn = 'Пешком отсюда не пройти';
      }
      out.buttons.push([isTarget(it) ? 'Снять цель' : 'Вести', () => lead(it), true, 'lead']);
    }
    if (isTarget(it) && X.onWay() && m.route.legs) { if (!m.route.via) out.rows.push(...townView.legRows(m.route, X.rest())); } else if (isTarget(it) && X.onWay() && !m.route.via) {
      const ride = X.riding(), car = ride ? m.vehicles().find((v) => v.id === X.region?.vehicles?.riding?.id) : null;
      const way = `${fmt(m.route.len)} · `;
      if (ride) {
        // In a machine: its own time, and whether the charge is enough.
        const need = ride.km ? Math.ceil(m.route.len / 10 / ride.km) : null, have = car?.energy ?? null;
        out.rows.push(['На машине', way + span(X.routes.time(m.route, ride))]);
        if (need !== null && have !== null) { if (need * 1.1 > have) out.warn = `Заряда не хватит: нужно ${need} %, есть ${Math.round(have)} %`; else out.rows.push(['Заряда уйдёт', `${need} из ${Math.round(have)} %`]); }
      } else out.rows.push(['Пешком', way + span(m.route.foot)], ['На вездеходе', span(m.route.rover)]);
      out.danger = m.route.danger;
    }
    return out;
  }
  const textLines = (s) => Math.min(3, Math.ceil(s.length / 25));
  function cardHeight(it) {
    const c = cardOf(it);
    return 176 + (c.status ? 46 : 0) + (c.stocks?.length ? c.stocks.length * 42 + 8 : 0) + (c.text ? textLines(c.text) * 37 + 6 : 0) + c.rows.length * 40 + (c.warn ? 76 : 0) + (c.danger !== null ? 42 : 0);
  }
  function card(ui, it, x, y, w, h) {
    const c = cardOf(it), g2 = ui.ctx;
    ui.rect(x, y, w, h, '#0c212b', 12); ui.frame(x, y, w, h, C.cyanLine, 1.5, 12);
    ui.hot({id: 'card', x, y, w, h, hint: ''});
    const px = x + 20, pw = w - 40, right = x + w - 20;
    ui.field(x, y, w, h, () => {
      icon(g2, it.icon, px + 18, y + 42, 38, C.cyan, 1.8);
      ui.text(c.title, px + 50, y + 44, T.s, C.text, {weight: 700, max: pw - 50, min: 28});
      ui.text(c.sub, px + 50, y + 82, T.xs, C.dim, {weight: 500, max: pw - 50});
      let ly = y + 104;
      if (c.status) {
        const col = tone(c.status);
        ui.circle(px + 9, ly + 20, 8, col);
        ui.text(cap1(c.why || STATUS[c.status] || c.status), px + 28, ly + 30, T.xs, col, {weight: 600, max: pw - 28});
        ly += 46;
      }
      if (c.text) { ui.wrap(c.text, px, ly + 26, pw, T.xs, C.soft, {weight: 450, lines: 3, lh: 1.26}); ly += textLines(c.text) * 37 + 6; }
      if (c.stocks?.length) {
        for (const s of c.stocks) {
          const col = s.k < 0.15 ? C.red : s.k < 0.4 ? C.amber : C.green;
          icon(g2, goodIcon(s.good), px + 13, ly + 20, 25, C.soft, 1.9);
          ui.text(cap1(m.good(s.good).short), px + 36, ly + 30, T.xs, C.soft, {weight: 500, max: 156});
          ui.bar(px + 200, ly + 15, 100, 11, s.k, col, C.track);
          ui.text(`${Math.round(s.have)} / ${Math.round(s.cap)}`, right, ly + 30, T.xs, col, {align: 'right', weight: 600});
          ly += 42;
        }
        ly += 8;
      }
      for (const [a, b] of c.rows) { ui.text(a, px, ly + 28, T.xs, C.dim, {weight: 500}); ui.text(b, right, ly + 28, T.xs, C.text, {align: 'right', weight: 600, max: pw - ui.measure(a, T.xs, 500) - 16, min: 27.6}); ly += 40; }
      if (c.danger !== null) { icon(g2, 'danger', px + 13, ly + 18, 26, DANGER[c.danger], 2); ui.text(`Дорога: ${DANGER_WORD[c.danger]}`, px + 36, ly + 28, T.xs, DANGER[c.danger], {weight: 600, max: pw - 36}); ly += 42; }
      if (c.warn) ui.wrap(c.warn, px, ly + 28, pw, T.xs, C.amber, {weight: 550, lines: 2, lh: 1.2});
      const by = y + h - 64, two = c.buttons.length > 1, w1 = two ? pw * (c.buttons[1][0].length > 5 ? 0.58 : 0.64) : pw;
      c.buttons.forEach(([s, run, main, id], i) => X.button(ui, {id: `card:${id}`, x: i ? px + w1 + 10 : px, y: by, w: i ? pw - w1 - 10 : w1, h: 50, text: s, main, onPress: run}));
    });
  }

  function draw(ui) {
    if (cam.base === null) openHere();
    look(); refresh();
    if (cam.base === 'district' && relief && !relief.ready) relief.step(30);
    if (town() && !town().ready) townStep(town(), 8);
    const c = ui.ctx;
    volume.use(cam.base);
    view.base = cam.base; view.cx = cam.cx; view.cz = cam.cz; view.k = cam.k;
    if (tilted()) { if (cam.base === 'district') volume.paint(); volume.aim(cam.cx, cam.cz, cam.k, lean.t); volume.commit(); }
    lean.drawn = tilted();
    // What lies over the map (the chips, the buttons, the strip, the layers, the scale) is taken for the labels.
    const R1 = RECT.x + RECT.w, B1 = RECT.y + RECT.h, sc = scale(), sy = sc === 'district' ? tabsRow : 0;
    occ = [[RECT.x, RECT.y, sc === 'district' && !tabsRow ? RECT.x + 470 + tabsW : RECT.x + 458, RECT.y + 78], [R1 - 74, RECT.y, R1, RECT.y + (sc === 'district' ? (tilted() ? 300 : 242) : 188)]];
    if (sy) occ.push([RECT.x, RECT.y + 74, RECT.x + tabsW + 26, RECT.y + 74 + sy]);
    if (m.target && sc !== 'system') { occ.push([RECT.x, RECT.y + 76 + sy, RECT.x + stripW + 26, RECT.y + sy + 140]); if (wayW && m.route) occ.push([RECT.x, RECT.y + sy + 134, RECT.x + wayW + 26, RECT.y + sy + 198]); }
    if (sc === 'district' && cam.base === 'district') { occ.push([RECT.x, B1 - 74, RECT.x + 800, B1]); if (layer === 'stock' || layer === 'danger') occ.push([RECT.x, B1 - 136, RECT.x + (layer === 'stock' ? 760 : 920), B1 - 70]); }
    if (sc !== 'system') occ.push([R1 - (tilted() ? 160 : 190), B1 - 74, R1, B1]);
    covers = occ.slice();
    if (tilted()) c.clearRect(RECT.x, RECT.y, RECT.w, RECT.h); // the model is under the glass
    c.save(); c.beginPath(); c.rect(RECT.x, RECT.y, RECT.w, RECT.h); c.clip();
    ui.hot({id: 'map', ...RECT, onPress: () => { drag = {moved: 0}; }, hint: ''});
    if (cam.base === 'system') drawSystem(ui); else drawSurface(ui);
    if (trans) {
      const e = 1 - (1 - trans.t) ** 2, z = trans.zoomIn ? 1 + e * 0.9 : 1 - e * 0.34;
      c.globalAlpha = Math.max(0, 1 - e); c.drawImage(trans.shot, RECT.x + RECT.w / 2 * (1 - z), RECT.y + RECT.h / 2 * (1 - z), RECT.w * z, RECT.h * z); c.globalAlpha = 1;
    }
    drawTip(ui);
    c.restore();
    chips(ui);
    targetStrip(ui);
    column(ui);
  }

  // ---------------------------------------------------------------- input
  const inside = (r, p) => p && p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h;
  function move(d) {
    const n = items.length;
    if (!n) return;
    choose(sel < 0 ? (d > 0 ? 0 : n - 1) : ((sel + d) % n + n) % n);
    revealSel = true;
    X.park(`go:${items[sel].id}`);
  }
  return {
    id: 'map', title: 'Карта', icon: 'map', fast: true,
    draw, prepare, animate,
    /** The still picture's signature: when it changes the page is drawn again. */
    sig() {
      if (cam.base === null) return '';
      look();
      const pt = cam.base === 'system' ? [0, 0] : myPoint() ?? [0, 0], k = cam.base === 'system' ? 0 : cam.k;
      const busy = m.target || (cam.base === 'district' && ((m.st.net?.trucks ?? []).length || m.raids().length)) || !!town()?.line();
      const h = (cam.base === 'district' ? here.head : here.lhead) ?? [0, -1];
      return `${Math.round(pt[0] * k)}|${Math.round(pt[1] * k)}|${pt[2] === undefined ? '' : Math.round(pt[2])}|${Math.round(Math.atan2(h[1], h[0]) * 25)}|${Math.floor(g.t * (busy && cam.base !== 'system' ? 8 : 1))}|${relief?.version}|${system.version}`;
    },
    /** Opened by its key: the scale of where you are, the cursor on the list. */
    open(o = {}) {
      drag = null; pin = null;
      game.loadDests();
      if (o.ware) { ware = o.ware; layer = 'stock'; look(); sel = -1; cam.follow = false; openDistrict({animate: false}); } else if (o.target) { if (!show(o.target)) openHere(); } else if (cam.base === null || !o.keep) { openHere(); X.panel.resetScroll('map'); }
      refresh(true);
      if (o.byKey && sel < 0 && town() && scale() === 'district') { // the whole list stays in sight, the cursor on the first thing that is not beside him
        const it = items.find((q) => q.kind !== 'part' && !(q.d < 15));
        X.park(it ? `go:${it.id}` : null);
      } else if (o.byKey) { if (sel < 0 && items.length) sel = 0; revealSel = true; X.park(items[sel] ? `go:${items[sel].id}` : null); }
    },
    wheel(d, cursor) {
      if (inside(listRect, cursor)) { move(d); return true; }
      if (inside(RECT, cursor)) return zoom(d, cursor);
      return true;
    },
    press(code) {
      if (code === 'ArrowDown' || code === 'ArrowUp') { move(code === 'ArrowDown' ? 1 : -1); return true; }
      if (code === 'KeyF') { centre(); return true; }
      if (code === 'KeyR') { if (cur()) lead(cur()); return true; }
      return false;
    },
    /** The cursor moved with the button held: the map goes with it. */
    drag(dx, dy) {
      if (!drag) return false;
      drag.moved += Math.hypot(dx, dy);
      if (drag.moved > 6 && tilted() && drag.slide) {
        // The ground goes with the cursor.
        volume.aim(cam.cx, cam.cz, cam.k, lean.t);
        const p = X.dev.cursor, a = volume.inv(p[0] - dx, p[1] - dy), b = volume.inv(p[0], p[1]);
        cam.cx += a[0] - b[0]; cam.cz += a[1] - b[1]; cam.follow = false; cam.pan = null; cam.a = null; cam.kT = cam.k; lean.turned = g.t; X.dirty();
      } else if (drag.moved > 6 && tilted()) { volume.turn(dx * 0.0042, dy * 0.0034); lean.turned = g.t; X.dirty(); } else if (drag.moved > 6) { const [u, v] = cam.base === 'system' ? plane(dx / cam.k, dy / cam.k) : [dx / cam.k, dy / cam.k]; cam.cx -= u; cam.cz -= v; cam.follow = false; cam.pan = null; cam.a = null; cam.kT = cam.k; X.dirty(); }
      return true;
    },
    release() { if (drag && !drag.slide && drag.moved <= 6 && sel >= 0) { sel = -1; pin = null; X.dirty(); } drag = null; },
    /** The right button over the map takes hold of it; let go without a move it is «back» (false). */
    grip(at) { if (!inside(RECT, at) || !/^(map|at:|tr:|sq:|cv:|ev:|train:|up:)/.test(X.panel.at(at)?.id ?? '')) return false; drag = {moved: 0, slide: true}; return true; },
    ungrip() { const moved = (drag?.moved ?? 0) > 6; drag = null; return moved; },
    back() {
      if (sel >= 0) { sel = -1; pin = null; X.dirty(); return true; }
      if (scale() === 'place' && (cam.base === 'district' || town()?.ready)) { setScale('district'); return true; }
      return false;
    },
    hints: () => (scale() === 'system' ? 'E — цель прыжка · колесо — масштаб' : tilted() ? 'левая — повернуть · правая — сдвинуть · колесо — масштаб · F — где я' : 'E — вести · колесо — масштаб · F — где я'),
    /** The model under the glass follows what is drawn on it; k: how far the panel is up, 0 when another page is open. */
    stage(k) { volume.show(k > 0 && lean.drawn ? k : 0); },
    // ---- for the shell (nav.mjs), the checks and the other apps
    get items() { refresh(); return items; }, get sel() { return sel; }, set sel(i) { sel = i; },
    mini, lead, setTarget, clearTarget, route, show, setScale, scale, zoom, enter, openBase, openPlace, cam, view, surface, relief, system, towns, look, centre, choose, openHere, elsewhere, shipWhere,
    get here() { return here ?? look(); }, get layer() { return layer; }, set layer(v) { layer = v; X.dirty(); },
    get ware() { return ware; }, set ware(v) { ware = v; X.dirty(); },
    get lean() { return lean.on; }, set lean(v) { lean.on = !!v; X.dirty(); }, volume,
    get filter() { return filter; }, set filter(v) { filter = v; refresh(true); X.dirty(); },
    rect: RECT,
  };
}
