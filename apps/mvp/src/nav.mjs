// Leading a body to its target. The target is picked on the wristband's map
// (wrist/apps/map.mjs) and lives there; this shell keeps everything outside
// the band in step with it: the guide signs of the target's place show a cyan
// row with the arrow, the name and the distance; the visor's second line
// keeps the arrow from the eyes (along the road, or the way through a town with
// its lifts and its trains); the way is found again when the walker leaves it,
// boards or gets off; arriving clears the target. A target survives leaving
// its place, and from another place it leads to the ship first.
import * as THREE from 'three';
import {MODE} from './game/frames.mjs';
import {dist as fmt} from './wrist/style.mjs';

const MAP_PAGE = 2;
/** Arrived: closer than this to a point, a pad or a machine, the gate of a district place, m. */
const ARRIVE = {point: 3.5, pad: 9, gate: 26};
const WIDE = new Set(['pad', 'ship', 'vehicle']);
/** Off the way by so much, m, for so long, s, it is found anew: over the district, in a town. */
const LOST = {district: [80, 3], town: [9, 1.5]};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function createNav({core, game, view, places, devices, work, region, settings}) {
  const g = game.g, wrist = devices.wrist;
  wrist.attach({core, game, view, places, devices, work, region, settings});
  const m = wrist.model, map = wrist.map;
  let routeT = 0, taskT = -9;

  // The debugger's entries of the map (debug.mjs reads the `jumps` of every part): a place, the band up on its map, a target on it.
  const start = (id, label, group, place, pad, then = null) => {
    const T = places[place]?.terminals ?? [], at = T.find((q) => q.kind === 'contracts') ?? T[0];
    return at && {id, label, group, pad, at: {place, terminal: at.id}, after: () => { wrist.toggle(true); wrist.setPage(MAP_PAGE, {byKey: true}); then?.(); }};
  };
  const lead = (place, f) => () => { const T = wrist.X.towns.get(place); if (!T) return; for (let i = 0; i < 4000 && !T.ready; i++) T.step(8); const it = map.surface.points(place).filter(f).pop(); if (it) map.lead(it); };
  region?.parts?.push({jumps: [
    start('map_city', 'Карта города: модель вокруг и «вы здесь»', 'city', 'city', ['city', 'city_pad_1']),
    start('map_train', 'Карта города: путь поездом до дальней остановки', 'city', 'city', ['city', 'city_pad_1'], lead('city', (q) => q.kind === 'stop')),
    start('map_station', 'Карта станции: порт и ночной квартал', 'station', 'station', ['station', 'station_pad_1']),
    start('map_belt', 'Карта станции пояса', 'belt', 'belt_station', ['belt_station', 'belt_pad_1']),
    start('map_far', 'Карта: из города к магазину посёлка, сначала к судну', 'city', 'city', ['city', 'city_pad_1'], () => { const t = places.settlement?.terminals?.find((q) => q.kind === 'shop'); if (t) map.setTarget(m.resolve({place: 'settlement', terminal: t.id})); }),
  ].filter(Boolean)});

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
    // To what one left where one fell the way begins at a distance: not at that very moment, not among the things.
    if (t?.src === 'fell' && (g.anim || (m.distTo(t.target) ?? 1e9) < 40)) return;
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
    const eye = game.eyeWorld(), here = t?.xz ? m.xz(eye) : null, place = placeNow();
    // Along the way: how far we are, and a new one when we have left it, boarded a train or got off.
    if (t) {
      const r = m.route, p = wrist.X.at(r), town = wrist.X.towns.get(place), train = game.tram?.riding() ? game.tram.st.train : null;
      if (r && p) {
        const a = wrist.X.routes.along(r, p, r.at ?? 0), [far, late] = LOST[r.legs ? 'town' : 'district'];
        r.at = a.i;
        if ((r.legs && r.ride !== train) || (a.d > far && g.t - routeT > late)) { routeT = g.t; map.route(); }
      } else if (g.t - routeT > 3 && !g.seated && (town ? town.ready : m.xz(eye) && (r || t.place !== place))) { routeT = g.t; map.route(); }
    }
    const next = signOf(t);
    for (const [id, b] of Object.entries(view.built)) for (const w of b.anchors?.waysigns ?? []) w.set(next && next.place === id ? next : null);
    if (!t) return;
    // Arrived?
    if (g.seated || g.anim) return;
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

  /** What the guide signs show: the target, or in a town what one goes to next (the lift, the train, the ship): {place, name, pos}. */
  function signOf(t) {
    const r = m.route, left = r?.legs ? wrist.X.rest() : null;
    if (!left) return t?.pos ? t : null;
    const leg = r.legs.slice(left.i).find((l) => l.kind === 'walk');
    if (!leg) return null;
    const e = r.pts[leg.i1], what = {lift: 'к лифту', stop: 'к поезду'}[leg.on];
    return {place: r.base, name: what ? `${r.via ? 'Судно' : t.name}: ${what}` : r.via ? 'К судну' : t.name, pos: [e[0], e[2], e[1]]};
  }
  const arrowOf = (v, f) => { const fl = Math.hypot(f[0], f[1]) || 1, a = Math.atan2(v[0] * -f[1] / fl + v[1] * f[0] / fl, v[0] * f[0] / fl + v[1] * f[1] / fl); return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; };
  /** The line on a way through a town: «◎ ↗ Магазин · 240 м · к лифту 23 м», «◎ Магазин · поезд через 0:45». */
  function townLine(t, r, p, f3) {
    const X = wrist.X, a = X.routes.along(r, p, r.at ?? 0), left = X.rest(), {leg, next, near} = left, name = r.via ? 'К судну' : t.name, A = X.towns.get(r.base).line();
    const train = game.tram?.riding() ? game.tram.st.train : null, ride = leg.kind === 'ride' ? leg : next?.kind === 'ride' && near < 5 ? next : null, lift = leg.kind === 'lift' ? leg : next?.kind === 'lift' && near < 3 ? next : null;
    if (train !== null && ride) return `◎ ${name} · выйти через ${mmss(A.line.eta(g.S.t, train, ride.stop))}: ${ride.to}`;
    if (ride) { const w = A.line.wait(g.S.t, ride.at ?? 0); return `◎ ${name} · ${w < 1 ? 'поезд стоит, входите' : `поезд через ${mmss(w)}`}`; }
    if (lift) return `◎ ${name} · на лифте ${lift.rise > 0 ? 'вверх' : 'вниз'}`;
    const to = X.routes.ahead(r, p, a.i, Math.max(1.5, Math.min(12, near))), l = g.frames[r.base].dirToLocal([f3.x, f3.y, f3.z]);
    const on = {lift: ` · к лифту ${fmt(near)}`, stop: ` · к поезду ${fmt(near)}`}[leg.on] ?? (r.via ? `, затем ${map.elsewhere(t) ?? ''}` : '');
    return `◎ ${arrowOf([to[0] - p[0], to[1] - p[1]], [l[0], l[2]])} ${name} · ${fmt(left.len)}${on}`;
  }
  /** The visor's line toward the target, from the eyes: «◎ ↗ Переработка · 85 м». */
  function visorLine() {
    const t = m.target;
    if (!t || g.seated || g.anim) return null;
    const eye = game.eyeWorld();
    const cam = game.camera(), f3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    const way = m.route, on = wrist.X.at(way);
    if (way?.legs && on) return townLine(t, way, on, f3);
    let v, f, d;
    if (t.pos && t.place === placeNow() && g.frames[t.place]) {
      const fr = g.frames[t.place], p = fr.toLocal(eye), l = fr.dirToLocal([f3.x, f3.y, f3.z]);
      v = [t.pos[0] - p[0], t.pos[2] - p[2]]; f = [l[0], l[2]]; d = Math.hypot(v[0], v[1]);
    } else {
      const here = m.xz(eye);
      if (!here || (!t.xz && !way)) { const far = map.elsewhere(t); return far ? `◎ ${t.name} · ${far}` : null; }
      f = m.heading();
      const r = way;
      if (r) {
        // The arrow looks along the road, some sixty metres ahead of the walker.
        const a = wrist.X.routes.along(r, here, r.at ?? 0);
        let i = a.i, left = 60;
        while (i + 1 < r.pts.length && left > 0) { left -= Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); i++; }
        v = [r.pts[i][0] - here[0], r.pts[i][1] - here[1]]; d = a.left + a.d;
      } else { v = [t.xz[0] - here[0], t.xz[1] - here[1]]; d = Math.hypot(v[0], v[1]); }
    }
    return `◎ ${arrowOf(v, f)} ${way?.via && on ? 'К судну' : t.name} · ${fmt(d)}`;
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
