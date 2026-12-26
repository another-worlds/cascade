// The second seat of the hauler (ADR 0112): who drives reads the road, who sits
// beside him reads what is round them. Two screens on the dashboard before the
// right seat: whoever is near (the name he says, his warmth, his metres) and the
// thermal glass, whose picture has as many points as the distance leaves of a
// machine, or the air: who spoke when. The set writes what has come to the
// aerial and never whether that is a foe. Metres it has only from a name; to a
// silent one the range finder measures, by a finger. One mark goes to the
// driver's small screen. Nobody in the seat: the screens are dark.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {qrot, dot, sub, len} from '../../game/math.mjs';
import {PPM, pen, faceOf} from './dash.mjs';

const TILT = [0.87, -0.492];
/** Where the two screens hang before the right seat of «Вол», metres of the vehicle. */
const PLACE = [
  {id: 'near', c: [0.435, 2.012, -3.752], turn: 0.10, w: 0.45, h: 0.245},
  {id: 'heat', c: [0.875, 2.012, -3.735], turn: -0.16, w: 0.36, h: 0.245},
];
export const SECOND_BASE = {near: 656, heat: 525};
/** The glass: points across a machine of one metre at one metre (×4). «Вол» gives 34 at 885 m. */
const POINTS = 3343;
const CLASS_AT = 14, NAME_AT = 39;
const WHAT = {truck: ['грузовик', '«Вол»'], rover: ['лёгкая машина', '«Сурок»'], apc: ['броня', '«Рысь»'], buggy: ['лёгкая машина', '«Шакал»']};
/** A machine from its side: [from, to] along it from the nose, [low, high], how warm, 0…1. Wheels: middle, height of it, radius. */
const SHAPE = {
  truck: {box: [[0.02, 0.25, 0.28, 0.98, 0.5], [0.27, 0.34, 0.2, 0.72, 1], [0.3, 1, 0.28, 0.42, 0.42], [0.36, 0.98, 0.42, 0.8, 0.26]], wheel: [[0.15, 0.16, 0.055], [0.62, 0.16, 0.055], [0.8, 0.16, 0.055]]},
  rover: {box: [[0.02, 0.98, 0.3, 0.58, 0.45], [0.02, 0.24, 0.36, 0.6, 1], [0.3, 0.68, 0.56, 1, 0.4]], wheel: [[0.18, 0.2, 0.1], [0.82, 0.2, 0.1]]},
  apc: {box: [[0, 1, 0.24, 0.72, 0.4], [0.62, 0.96, 0.4, 0.76, 1], [0.34, 0.6, 0.72, 1, 0.45]], wheel: [[0.18, 0.18, 0.09], [0.82, 0.18, 0.09]]},
  buggy: {box: [[0.05, 0.95, 0.26, 0.46, 0.45], [0.66, 0.96, 0.3, 0.62, 1], [0.3, 0.62, 0.44, 0.96, 0.4]], wheel: [[0.17, 0.2, 0.1], [0.83, 0.2, 0.1]]},
};
const RANGE_S = 12, SPAN_S = 300, MARK_S = 120;

export function createSecond(R) {
  const {g} = R, pods = new Set();
  let sel = null, page = 'heat', ranged = null, mark = null, air = new Map(), airT = -1;

  // ---- the housing: a frame, a hood, two feet, screws and the lamp of the aerial
  const mats = {
    shell: new THREE.MeshStandardMaterial({color: '#1d2126', roughness: 0.72, metalness: 0.1}),
    metal: new THREE.MeshStandardMaterial({color: '#8b9299', roughness: 0.42, metalness: 0.75}),
    lamp: new THREE.MeshBasicMaterial({color: '#1c3a30', toneMapped: false}),
  };
  function frame(P) {
    const G = new THREE.Group(), {w, h} = P, b = 0.018, put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.noCast = true; G.add(m); return m; };
    for (const s of [-1, 1]) { put(new RoundedBoxGeometry(b, h + b * 2, 0.034, 2, 0.005), mats.shell, s * (w / 2 + b / 2), 0, -0.006); put(new RoundedBoxGeometry(w + b * 2, b, 0.034, 2, 0.005), mats.shell, 0, s * (h / 2 + b / 2), -0.006); }
    put(new RoundedBoxGeometry(w + b * 2, 0.012, 0.075, 2, 0.004), mats.shell, 0, h / 2 + b + 0.002, 0.022); // the hood
    put(new RoundedBoxGeometry(w + b, h + b, 0.05, 2, 0.012), mats.shell, 0, 0, -0.043);
    put(new RoundedBoxGeometry(w * 0.62, h * 0.6, 0.07, 2, 0.014), mats.shell, 0, -0.01, -0.09);
    // It stands on a shelf that goes back into the dashboard, two struts under it.
    put(new RoundedBoxGeometry(w * 0.9, 0.014, 0.17, 2, 0.005), mats.shell, 0, -h / 2 - b - 0.004, -0.085);
    for (const s of [-1, 1]) { const f = put(new THREE.CylinderGeometry(0.008, 0.008, 0.15, 12), mats.metal, s * w * 0.3, -h / 2 - b - 0.05, -0.105); f.rotation.x = 1.05; }
    const screw = new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 10).rotateX(Math.PI / 2);
    for (const a of [-1, 1]) for (const c of [-1, 1]) put(screw, mats.metal, a * (w / 2 + b / 2), c * (h / 2 + b / 2), 0.0118);
    return G;
  }
  function fit(c) {
    if (c.pod || c.kind !== 'truck' || !c.m.body) return;
    const own = PLACE.map((P) => {
      // The screen's axes: laid back as the driver's, turned to him who sits there.
      const cs = Math.cos(P.turn), sn = Math.sin(P.turn), n = [TILT[0] * sn, -TILT[1], TILT[0] * cs], x = [cs, 0, -sn], y = [TILT[1] * sn, TILT[0], TILT[1] * cs];
      const r = {id: P.id, x: 0, y: 0, w: Math.round(P.w * PPM), h: Math.round(P.h * PPM), s: {c: P.c, x, y, w: P.w, h: P.h}};
      const cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const G = frame(P), glass = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.h), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
      glass.position.z = 0.002; G.add(glass);
      G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...n)));
      const o = c.m.body.at; G.position.set(P.c[0] - o[0], P.c[1] - o[1], P.c[2] - o[2]);
      c.m.body.node.add(G);
      return {r, G, glass, ctx: cv.getContext('2d'), tex, key: ''};
    });
    pods.add(c); c.pod = own; c.m.screens = [...c.m.screens, ...own.map((o) => o.r)];
  }

  /** Everybody near as plain lines, the silent ones first, then by metres. */
  function state(c, s) {
    const V = R.st.voice ?? {heard: [], lost: [], warm: []}, me = R.geo.xz(c.pos), f = qrot(c.q, [0, 0, -1]), [e, , so] = R.geo.axes(s.x, s.z), nose = Math.atan2(dot(f, e), -dot(f, so));
    const t = g.t, turn = (x, z) => { let a = Math.atan2(x - me[0], -(z - me[1])) - nose; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    if (t - airT > 5 || t < airT) {
      airT = t; const now = Math.floor(t / 5);
      for (const h of V.heard) { const l = air.get(h.name) ?? []; l.push(now); air.set(h.name, l.filter((k) => now - k <= SPAN_S / 5)); }
      for (const [k, l] of air) if (now - l[l.length - 1] > SPAN_S / 5) air.delete(k);
    }
    const word = (a, v, yaw) => { if (v < 0.4) return 'стоит'; const h = Math.cos(yaw + nose); return h > 0.5 ? (Math.abs(a) < 1.6 ? 'туда же' : 'едет за нами') : h < -0.5 ? (Math.abs(a) < 1.6 ? 'навстречу' : 'уехал назад') : 'поперёк'; };
    const cars = R.vehicles.cars, warm = new Map((V.warm ?? []).map((w) => [w.n, w])), out = [];
    const row = (o) => out.push({...o, sel: sel === o.key});
    for (const h of V.heard) { const n = cars.findIndex((q) => q?.id === h.id), a = turn(h.x, h.z), w = warm.get(n); warm.delete(n); row({key: h.id, n, name: h.name, sign: 'name', a, note: word(a, Math.abs(h.v), h.yaw), named: true, hot: w?.hot ?? 0, dist: Math.hypot(h.x - me[0], h.z - me[1]), xz: [h.x, h.z]}); }
    for (const w of warm.values()) {
      const q = cars[w.n]; if (!q) continue;
      const p = R.geo.xz(q.pos), a = turn(...p), key = `w${w.n}`, got = ranged?.key === key && t - ranged.t < RANGE_S ? ranged : null, fw = qrot(q.q, [0, 0, -1]), yaw = Math.atan2(-dot(fw, e), -dot(fw, so));
      row({key, n: w.n, name: 'без имени', sign: 'none', a, note: word(a, Math.abs(q.v), yaw), named: false, hot: w.hot, dist: got?.dist ?? null, xz: got?.xz ?? null});
    }
    for (const h of V.lost.slice(0, 2)) row({key: `l${h.id}`, n: -1, name: h.name, sign: 'lost', a: turn(h.x, h.z), note: `пропал ${Math.max(1, Math.round((R.st.t - h.t) / 60))} мин назад`, named: false, hot: 0, dist: Math.hypot(h.x - me[0], h.z - me[1]), xz: [h.x, h.z]});
    const rank = (o) => (o.sign === 'none' ? 0 : o.sign === 'name' ? 1 : 2);
    out.sort((p, q) => rank(p) - rank(q) || (p.dist ?? 0) - (q.dist ?? 0));
    if (!out.some((o) => o.sel)) sel = out[0]?.key ?? null;
    const one = out.find((o) => o.key === sel) ?? null, q = one && one.n >= 0 ? cars[one.n] : null;
    // The glass: how many points the machine has across it, and what may be said of it.
    let view = null;
    if (q && one.hot > 0) {
      const d = len(sub(q.pos, c.pos)), fw = qrot(q.q, [0, 0, -1]), to = sub(q.pos, c.pos).map((v) => v / Math.max(d, 1)), along = Math.abs(dot(fw, to)), side = Math.sqrt(Math.max(0, 1 - along * along));
      const wide = side * q.def.len + along * q.def.wid, px = wide / d * POINTS, W = WHAT[q.kind] ?? ['машина', 'машина'];
      view = {kind: q.kind, px, high: q.def.hei / d * POINTS, side, flip: dot(qrot(c.q, [1, 0, 0]), fw) > 0, hot: one.hot, moves: Math.abs(q.v) > 0.5, what: px >= NAME_AT ? W[1] : px >= CLASS_AT ? W[0] : 'тёплое пятно', sure: px >= NAME_AT};
    }
    return {rows: out.slice(0, 5), more: Math.max(0, out.length - 5), one, view, page, dist: one?.dist ?? null, t,
      air: [...air].map(([name, l]) => ({name, l})).sort((a, b) => b.l.length - a.l.length).slice(0, 6), now: Math.floor(t / 5), silent: out.filter((o) => o.sign === 'none').length};
  }

  const ring = () => {
    const S = R.vehicles.riding?.car.second, o = S?.one, q = o && o.n >= 0 ? R.vehicles.cars[o.n] : null;
    if (!q || !(o.hot > 0)) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
    ranged = {key: o.key, dist: len(sub(q.pos, R.vehicles.riding.car.pos)), xz: R.geo.xz(q.pos), t: g.t}; R.sfx('ui', {kind: 'confirm', gain: 0.35});
  };
  const pass = () => {
    const S = R.vehicles.riding?.car.second, o = S?.one, q = o && o.n >= 0 ? R.vehicles.cars[o.n] : null;
    if (!o) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
    const at = o.xz; // where he was heard or measured, not where he is
    mark = {name: o.name, sign: o.sign, note: o.note, dist: o.dist, a: o.a, x: at?.[0] ?? null, z: at?.[1] ?? null, t: g.t}; R.sfx('ui', {kind: 'confirm', gain: 0.45});
  };
  /** What a finger can press on them: the same list for the drawing's frame. */
  function zones(c, r) {
    const S = c.second, B = SECOND_BASE[r.id], h = r.h * B / r.w, out = [], z = (id, x, y, w, hh, say, run) => out.push({screen: r.id, id, x, y, w, h: hh, say, run});
    if (!S) return out;
    if (r.id === 'near') {
      S.rows.forEach((o, i) => z(`row:${o.key}`, 8, 48 + i * 48, B - 16, 46, [o.name, 'E — навести стекло'], () => { sel = o.key; R.sfx('tick', {gain: 0.3}); }));
      z('range', 8, h - 58, 250, 50, ['Дальномер', S.one?.hot > 0 ? 'E — измерить: короткий луч' : 'Нужно тёплое в стекле'], ring);
      z('pass', 266, h - 58, B - 274, 50, ['Отметка водителю', 'E — передать на малый экран'], pass);
    } else {
      z('heat', 8, h - 58, (B - 24) / 2, 50, ['Тепло', 'E — стекло ×4'], () => { page = 'heat'; });
      z('air', 16 + (B - 24) / 2, h - 58, (B - 24) / 2, 50, ['Эфир', 'E — кто и когда говорил'], () => { page = 'air'; });
    }
    return out;
  }
  return {
    fit, zones,
    get mark() { if (mark && (g.t - mark.t > MARK_S || g.t < mark.t)) mark = null; return mark; },
    drop() { mark = null; },
    /** Each frame: nobody sits in the others, their screens are dark; far away and on a wreck they are not there. */
    rest(own, wreck) {
      for (const c of pods) {
        for (const o of c.pod) {
          o.G.visible = c.d < 60 && !wreck(c);
          if (c !== own && o.key !== 'off') { o.key = 'off'; o.ctx.fillStyle = '#030506'; o.ctx.fillRect(0, 0, o.r.w, o.r.h); o.tex.needsUpdate = true; }
        }
      }
    },
    /** The vehicle is built anew: what hung in it goes. */
    free(c) { if (!pods.delete(c)) return; for (const o of c.pod) { o.G.removeFromParent(); o.G.traverse((m) => m.geometry?.dispose()); o.glass.material.dispose(); o.tex.dispose(); } c.pod = null; },
    /** Each frame for the truck he rides: the screens before the right seat are lit when somebody sits there. */
    step(c, s, seat, hot) {
      if (c.kind !== 'truck') return;
      fit(c);
      if (!c.pod) return;
      const on = seat === 1 && !(c.told?.dark || c.told?.hand);
      c.second = state(c, s);
      mats.lamp.color.set(on && c.second.silent ? '#ffb53d' : '#1c3a30');
      const S = c.second, C = faceOf(s.livery === 'water' ? 'tanker' : 'truck'), head = [on, S.page, S.now, hot?.screen === 'near' || hot?.screen === 'heat' ? hot.id : ''].join('|');
      for (const o of c.pod) {
        const key = on ? head + (o.r.id === 'near' ? S.rows.map((q) => `${q.key}${q.sel}${q.note}${Math.round((q.dist ?? -9) / 5)}${Math.round(q.a * 8)}`).join() : S.page === 'air' ? '' : `${S.one?.key}${Math.round(S.view?.px ?? 0)}${Math.floor(g.t * 4)}`) : 'off';
        if (key === o.key || (on && g.t - (o.t ?? -9) < 0.12)) continue;
        o.key = key; o.t = g.t;
        const {ctx, r} = o, k = r.w / SECOND_BASE[r.id];
        ctx.save(); ctx.fillStyle = on ? C.bg : '#030506'; ctx.fillRect(0, 0, r.w, r.h);
        if (on) { ctx.scale(k, k); (r.id === 'near' ? near : S.page === 'air' ? airPage : heat)(ctx, SECOND_BASE[r.id], r.h / k, S, C); if (hot?.screen === r.id) pen(ctx).frame(hot.x + 2, hot.y + 2, hot.w - 4, hot.h - 4, C.cyan, 4, 8); }
        ctx.restore(); o.tex.needsUpdate = true;
      }
    },
  };
}

const arrow = (c, x, y, a, col) => { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = col; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, -13); c.moveTo(-8, -4); c.lineTo(0, -13); c.lineTo(8, -4); c.stroke(); c.restore(); };
/** He who says his name: a triangle; a silent one: a ring; a name that was lost: the triangle struck out. */
export function sign(c, x, y, kind, col) {
  c.strokeStyle = col; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath();
  if (kind === 'none') c.arc(x, y, 11, 0, 7); else { c.moveTo(x, y - 14); c.lineTo(x + 12, y + 11); c.lineTo(x - 12, y + 11); c.closePath(); }
  c.stroke();
  if (kind === 'lost') { c.beginPath(); c.moveTo(x - 15, y + 14); c.lineTo(x + 15, y - 16); c.stroke(); }
}
const button = (p, x, y, w, s, C, on = false) => { p.box(x, y, w, 50, on ? C.line : C.panel, 8); p.frame(x + 1.5, y + 1.5, w - 3, 47, on ? C.cyan : C.line, 3, 8); p.text(s, x + w / 2, y + 36, 32, on ? C.cyan : C.text, {align: 'center', max: w - 20}); };

/** Who is near. */
function near(c, w, h, S, C) {
  const p = pen(c);
  p.text('КТО РЯДОМ', 14, 34, 28, C.dim, {weight: 700}); p.text('имя', w - 214, 34, 26, C.dim, {align: 'center'}); p.text('тепло', w - 146, 34, 26, C.dim, {align: 'center'}); p.text('метры', w - 14, 34, 26, C.dim, {align: 'right'});
  if (!S.rows.length) { p.text('никого не слышно', 14, 110, 38, C.text); p.text('и ничего тёплого не видно', 14, 154, 30, C.dim); }
  S.rows.forEach((o, i) => {
    const y = 48 + i * 48, col = o.sign === 'none' ? C.amber : o.sign === 'lost' ? C.dim : C.cyan, m = y + 23;
    if (o.sel) { p.box(8, y, w - 16, 46, C.panel, 6); p.frame(9.5, y + 1.5, w - 19, 43, C.line, 3, 6); }
    arrow(c, 28, m, o.a, C.dim); sign(c, 62, m + 1, o.sign, col);
    const n = p.text(o.name, 86, m + 11, 32, col, {weight: 700, max: 200});
    p.text(o.note, 96 + n, m + 10, 25, C.dim, {weight: 500, max: w - 250 - 96 - n});
    const lamp = (x, on, cl) => (on ? p.box(x - 9, m - 9, 18, 18, cl, 3) : p.frame(x - 8, m - 8, 16, 16, C.line, 3, 3));
    lamp(w - 214, o.named, C.cyan); lamp(w - 146, o.hot > 0, C.red);
    if (o.dist === null) p.text('—', w - 14, m + 11, 32, C.faint, {align: 'right'}); else p.dist(o.dist, w - 14, m + 11, 32, o.sign === 'lost' ? C.dim : C.text, 110, 'right');
  });
  button(p, 8, h - 58, 250, 'дальномер', C); button(p, 266, h - 58, w - 274, 'отметка водителю', C);
}

const raw = {cv: null, ctx: null};
/** The thermal picture: as many points as there are, each a square of the glass. */
function heat(c, w, h, S, C) {
  const p = pen(c), v = S.view, H = h - 118, k = 5, N = Math.floor((w - 16) / k), M = Math.floor(H / k), X = 8, Y = 8;
  raw.cv ??= document.createElement('canvas'); if (raw.cv.width !== N || raw.cv.height !== M) { raw.cv.width = N; raw.cv.height = M; raw.ctx = raw.cv.getContext('2d', {willReadFrequently: true}); }
  const img = raw.ctx.createImageData(N, M), D = img.data; let seed = Math.floor(S.t * 4) * 7919 + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, floor = Math.round(M * 0.66), at = (x, y, q) => { if (x < 0 || y < 0 || x >= N || y >= M) return; const i = (y * N + x) * 4, z = Math.max(0, Math.min(255, q)); D[i] = z; D[i + 1] = z; D[i + 2] = z * 0.96; D[i + 3] = 255; };
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) at(x, y, (y > floor ? 30 + (y - floor) * 0.35 : 8) + rnd() * 13);
  // A near machine would not fit into the glass at ×4: it takes ×2, ×1.
  let mul = 4; while (v && mul > 1 && (v.px * mul / 4 > N * 0.86 || v.high * mul / 4 > M * 0.6)) mul /= 2;
  const Vx = v ? v.px * mul / 4 : 0, Vy = v ? v.high * mul / 4 : 0;
  if (v) {
    const wide = Math.max(1, Vx), high = Math.max(1, Vy), x0 = Math.round(N / 2 - wide / 2), y0 = floor + 2, q0 = 70 + Math.min(1, v.hot / 80) * 150, sh = SHAPE[v.kind] ?? SHAPE.rover;
    // Nose on, the boxes along it fall into one; from the side one sees them all.
    const u = (a) => (v.side > 0.35 ? (v.flip ? 1 - a : a) : 0.5 + (a - 0.5) * 0.9);
    const spot = (a, b, l, t, m) => { const [i, j] = [u(a), u(b)].sort((s, z) => s - z); for (let x = Math.floor(i * wide); x < Math.max(Math.floor(i * wide) + 1, j * wide); x++) for (let y = Math.floor(l * high); y < Math.max(Math.floor(l * high) + 1, t * high); y++) at(x0 + x, y0 - y, q0 * (0.45 + 0.75 * m) + rnd() * 16); };
    for (const b of sh.box) if (b[4] < 1) spot(...b);
    for (const b of sh.box) if (b[4] >= 1) spot(...b);
    for (const [a, y, r] of sh.wheel) { const rr = r * wide * (v.side > 0.35 ? 1 : 0.5), cx = u(a) * wide, cy = y * high; for (let x = Math.floor(cx - rr); x <= cx + rr; x++) for (let z = Math.floor(cy - rr); z <= cy + rr; z++) if ((x - cx) ** 2 + (z - cy) ** 2 <= rr * rr) at(x0 + x, y0 - z, q0 * (v.moves ? 0.9 : 0.5) + rnd() * 14); }
  }
  raw.ctx.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = false; c.drawImage(raw.cv, X, Y, N * k, M * k); c.imageSmoothingEnabled = true;
  p.text(`×${mul}`, w - 22, 42, 28, C.dim, {align: 'right'});
  if (v) {
    // The corners of the glass round what it looks at.
    const a = Math.min(N * k / 2 - 12, Math.max(46, Vx * k / 2 + 22)), b = Math.min(M * k / 2 - 10, Math.max(36, Vy * k / 2 + 22)), cx = X + N * k / 2, cy = Y + (floor - Vy / 2) * k;
    c.strokeStyle = C.amber; c.lineWidth = 4;
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const y = Math.max(Y + 6, Math.min(Y + M * k - 6, cy + j * b)); c.beginPath(); c.moveTo(cx + i * a, y - j * 18); c.lineTo(cx + i * a, y); c.lineTo(cx + i * (a - 18), y); c.stroke(); }
    const y = Y + M * k + 32;
    p.text(v.what, 12, y, 32, v.sure ? C.text : C.amber, {weight: 700, max: 250});
    p.text(`${Math.round(v.px)} точек`, 290, y, 28, C.dim, {max: 130});
    if (S.dist !== null) p.dist(S.dist, w - 12, y, 32, C.text, 110, 'right'); else p.text('— м', w - 12, y, 32, C.faint, {align: 'right'});
  } else p.text(S.one ? 'тепла не видно' : 'навести не на кого', 12, Y + M * k + 32, 32, C.dim);
  tabs(p, w, h, S, C);
}
const tabs = (p, w, h, S, C) => { const b = (w - 24) / 2; button(p, 8, h - 58, b, 'тепло', C, S.page === 'heat'); button(p, 16 + b, h - 58, b, 'эфир', C, S.page === 'air'); };

/** The air: who spoke in the last five minutes; where a line ends, he fell silent. */
function airPage(c, w, h, S, C) {
  const p = pen(c), X = 158, W = w - X - 14, n = SPAN_S / 5;
  p.text('ЭФИР, 5 МИНУТ', 14, 34, 28, C.dim, {weight: 700});
  if (!S.air.length) p.text('тихо', 14, 96, 38, C.text);
  S.air.forEach((a, i) => {
    const y = 54 + i * 33, last = a.l[a.l.length - 1], off = S.now - last > 2, set = new Set(a.l);
    p.text(a.name, 14, y + 22, 26, off ? C.dim : C.text, {max: X - 22});
    p.box(X, y + 4, W, 20, C.panel, 3);
    for (let k = 0; k < n; k++) if (set.has(S.now - n + 1 + k)) p.box(X + k / n * W, y + 6, W / n * 0.66, 16, off ? C.faint : C.cyan, 1);
  });
  tabs(p, w, h, S, C);
}
