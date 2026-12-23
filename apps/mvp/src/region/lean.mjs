// Leaning: on a rail, a counter, a sill, a crate, the bonnet of a car; and with
// the back against a wall, the arms folded. The hands come down on the edge and
// stay on it while the head looks round, the eyes go a little forward and over
// it (further when one looks down); any step ends it. The edge is found from
// what stops the body (`colliders`): the top of a face 0.7…1.26 m over the feet
// with free air above. It takes E only where nothing else does, and its words
// come only to somebody who stands still and looks at the edge.
//
//   R.lean.at() → the edge before the player | null; R.lean.on(edge), R.lean.off()
//   R.lean.state → 'edge' | 'wall' | null (the core knows it as mode 5, person.rs)
//   R.lean.from(fn) — named places with a view: fn() → [{place, spot: {id, pos:
//     a point of the edge, yaw: where one looks, degrees, name?}}], `place` as
//     for R.rest: a place's id, 'ship' or a frame; `top` where the drawn edge
//     lies when its solid is rougher. The places' own are `lean`
//     spots (tools/region/daily.mjs). Works in any frame with `colliders`.
import * as THREE from 'three';
import {POSES, grip, handQ, mirrorQ, V} from './hands/rig.mjs';
import {mad, dist, qYawPitch, qrot, qmul, yawPitchOf, clamp, D2R} from '../game/math.mjs';
import {eyeOf} from '../body.mjs';

/** The heights of an edge over the feet, m; under PALMS the palms lie on it, over it the forearms. */
const LOW = 0.70, HIGH = 1.26, PALMS = 0.96;
/** What nobody leans on: it runs, turns, burns, grows, or one walks on it. */
const NOT = new Set(['belt', 'arm', 'hopper', 'machine', 'stairs', 'drums', 'bed_plants', 'plants', 'furnace', 'fort']);
const WALK = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'];
const easeIO = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const near = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const QT = (q, o = new THREE.Quaternion()) => o.set(q[1], q[2], q[3], q[0]);

/**
 * The hands on an edge: the wrist of the right hand, [along to the right, up,
 * toward the body] from the middle of the edge; `s` the shoulder from the eyes
 * (down and back with the body: no open end of a sleeve comes into the view),
 * `pole` the side of the elbow.
 */
const ON = {
  /** Forearms on it, the hands one over the other. */
  arms: {R: {w: [0.050, 0.088, -0.142], q: handQ([-0.80, -0.16, -0.58], [0.06, 0.97, -0.24])}, L: {w: [0.078, 0.052, -0.112], q: handQ([-0.78, -0.10, -0.62], [0.05, 0.98, -0.14])}, s: [0.25, -0.17, 0.30], pole: [0.46, -0.85, 0.26], pose: POSES.rest},
  /** The same where the glass is close: the forearms along the sill. */
  sill: {R: {w: [0.030, 0.088, -0.030], q: handQ([-0.97, -0.08, -0.22], [0.02, 0.98, -0.18])}, L: {w: [0.060, 0.052, -0.012], q: handQ([-0.97, -0.05, -0.22], [0.02, 0.99, -0.12])}, s: [0.25, -0.20, 0.27], pole: [0.72, -0.70, -0.06], pose: POSES.rest},
  /** Palms flat on a table. */
  palms: {R: {w: [0.225, 0.030, -0.130], q: handQ([0.16, -0.10, -0.98], [0.06, 0.99, -0.10])}, s: [0.21, -0.24, 0.16], pole: [0.80, 0.05, 0.60], pose: POSES.flat},
  /** Round a thin bar. */
  bar: {R: {w: [0.255, 0.030, 0.052], q: handQ([0.05, -0.24, -0.97], [0.04, 0.96, -0.26])}, s: [0.21, -0.24, 0.16], pole: [0.75, 0.0, 0.65], pose: grip(0.022)},
  /** Folded, for the wall: from the eyes. */
  folded: {R: {w: [-0.055, -0.425, -0.185], q: handQ([-0.80, -0.10, 0.58], [-0.25, 0.62, -0.74])}, L: {w: [-0.045, -0.485, -0.130], q: handQ([-0.88, -0.10, 0.46], [-0.10, 0.85, -0.50])}, s: [0.20, -0.25, 0.10], pole: [0.72, -0.66, 0.20], pose: grip(0.045)},
};

export function createLean(R) {
  const {g, game} = R, rig = R.hands.rig;
  const st = {on: false, kind: null, phase: 'in', t: 0, s: 0.5, k: 0, over: 0, edge: null, eye0: null, yaw: 0, held: null, due: 0};

  // ---------- what one can lean on ----------
  const never = new Set();
  for (const P of Object.values(R.places)) for (const s of P?.solids ?? []) if (NOT.has(s.kind)) never.add(s.id);
  const top = (c) => (c.type === 'box' ? c.max[1] : c.y1), foot = (c) => (c.type === 'box' ? c.min[1] : c.y0);
  /** Is a point (with `r` round it, between the heights) inside something? */
  function full(cols, x, z, r, y0, y1, but = null) {
    for (const c of cols) {
      if (c === but || c.type === 'floor' || top(c) <= y0 || foot(c) >= y1) continue;
      if (c.type === 'obb') { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r) return true; } else if (x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r) return true;
    }
    return false;
  }
  /** The upright faces of a collider before a point: {p: the nearest point, n: out of it, d: how far, w: half its length, deep: its thickness}. */
  function faces(c, x, z, out) {
    const cx = c.type === 'box' ? (c.min[0] + c.max[0]) / 2 : c.x, cz = c.type === 'box' ? (c.min[2] + c.max[2]) / 2 : c.z;
    const hx = c.type === 'box' ? (c.max[0] - c.min[0]) / 2 : c.hx, hz = c.type === 'box' ? (c.max[2] - c.min[2]) / 2 : c.hz, cos = c.cos ?? 1, sin = c.sin ?? 0;
    const dx = x - cx, dz = z - cz, l = [dx * cos - dz * sin, dx * sin + dz * cos], h = [hx, hz];
    for (let a = 0; a < 2; a++) {
      const s = l[a] > 0 ? 1 : -1, d = s * l[a] - h[a], w = h[1 - a];
      if (d < 0.05 || d > 0.75 || Math.abs(l[1 - a]) > w + 0.12) continue;
      const m = w > 0.27 ? clamp(l[1 - a], -(w - 0.27), w - 0.27) : 0, q = a ? [m, s * h[1]] : [s * h[0], m], n = a ? [0, s] : [s, 0];
      out.push({c, d, w, m: a ? s * m : -s * m, deep: h[a] * 2, n: [n[0] * cos + n[1] * sin, 0, -n[0] * sin + n[1] * cos], p: [cx + q[0] * cos + q[1] * sin, top(c), cz - q[0] * sin + q[1] * cos]});
    }
  }
  const list = [];
  /** The best edge before a body at `pos` that looks along `yaw`, or null. */
  function find(f, pos, yaw) {
    const [x, y, z] = pos, cols = f.colliders?.(x - 1.3, z - 1.3, x + 1.3, z + 1.3) ?? [];
    let best = null;
    list.length = 0;
    for (const c of cols) if (c.type !== 'floor' && top(c) - y >= LOW && top(c) - y <= HIGH && top(c) - foot(c) > 0.02 && !never.has(c.id)) faces(c, x, z, list);
    for (const e of list) {
      const look = Math.sin(yaw) * e.n[0] + Math.cos(yaw) * e.n[2];
      if (e.w < 0.17 || look < 0.62) continue;
      const score = e.d + (1 - look) * 0.7 - Math.min(e.w, 0.6) * 0.1;
      if (best && score >= best.score) continue;
      const T = e.p[1] - y, a = (o, u = 0) => [e.p[0] - e.n[0] * o + e.n[2] * u, e.p[2] - e.n[2] * o - e.n[0] * u];
      // Nothing between the body and the edge (a chair before a table), air over it.
      const mid = a(-e.d * 0.5);
      if (full(cols, mid[0], mid[1], 0.10, y + 0.45, e.p[1] + 0.3, e.c)) continue;
      const eyeY = rise(T) + e.p[1];
      let off = null;
      for (const o of T < PALMS ? [-0.04, -0.10, -0.16, -0.22, -0.28] : [0.05, 0, -0.06, -0.12, -0.18, -0.25]) { const q = a(o); if (!full(cols, q[0], q[1], 0.11, e.p[1] + 0.10, eyeY + 0.12, e.c)) { off = o; break; } }
      if (off == null) continue;
      let deep = 0; for (let o = 0.04; o <= 0.36; o += 0.04) { const q = a(o), l = a(o, -0.2), r = a(o, 0.2); if (full(cols, q[0], q[1], 0.01, e.p[1] + 0.02, e.p[1] + 0.16, e.c) || full(cols, l[0], l[1], 0.01, e.p[1] + 0.02, e.p[1] + 0.16, e.c) || full(cols, r[0], r[1], 0.01, e.p[1] + 0.02, e.p[1] + 0.16, e.c)) break; deep = o; }
      if (deep < 0.08) continue;
      const far = a(0.22), more = off >= -0.04 && !full(cols, far[0], far[1], 0.11, e.p[1] + 0.10, eyeY + 0.12, e.c) ? 0.15 : 0;
      best = {...e, score, T, off, air: deep, more, eye: [e.p[0] - e.n[0] * off, eyeY, e.p[2] - e.n[2] * off], yaw: Math.atan2(e.n[0], e.n[2]), look, frame: f};
    }
    return best;
  }
  /** The eyes over the edge: straight arms on a table, over the forearms on a rail. */
  const rise = (T) => (T < PALMS ? Math.min(0.70, 1.56 - T) : Math.max(0.36, Math.min(0.50, 1.59 - T)));
  /** A wall right behind the back. */
  function behind(f, pos, yaw) {
    const [x, y, z] = pos, cols = f.colliders?.(x - 1, z - 1, x + 1, z + 1) ?? [];
    list.length = 0;
    for (const c of cols) if (c.type !== 'floor' && top(c) - y > 1.75 && foot(c) - y < 0.35) faces(c, x, z, list);
    let best = null;
    for (const e of list) if (e.d < 0.47 && e.w > 0.3 && -(Math.sin(yaw) * e.n[0] + Math.cos(yaw) * e.n[2]) > 0.72 && (!best || e.d < best.d)) best = e;
    if (!best) return null;
    return {...best, wall: true, yaw: Math.atan2(-best.n[0], -best.n[2]), eye: [best.p[0] + best.n[0] * 0.205, y + 1.605, best.p[2] + best.n[2] * 0.205], frame: f};
  }

  // ---------- named places with a view ----------
  const more = [];
  const frameOf = (place) => (place === 'ship' ? g.shipFrame : typeof place === 'string' ? g.frames[place] : place) ?? null;
  function named(eye) {
    let best = null;
    const see = (s) => { const f = frameOf(s.place); if (!f || f !== g.frame) return; const sys = s.sys ?? f.toSys(s.spot.pos), d = dist(sys, eye); if (d < 1.5 && (!best || d < best.d)) best = {...s, d}; };
    for (const s of R.spots('lean')) see(s);
    for (const fn of more) for (const s of fn() ?? []) see(s);
    return best;
  }

  // ---------- down and up ----------
  const free = () => !g.pose && !g.seated && !g.anim && g.body.grounded && !(g.crouch || g.body.crouch > 0.1) && !R.hands.full && !R.hands.busy && !R.W.tool && !R.arms?.armed && !R.vehicles?.riding && !R.devices.wrist?.open;
  /** E is somebody else's here: a screen, a button of the ship, a hatch. */
  const taken = () => !!R.hands.focus || !!R.work?.terminals?.focus || !!R.screens.focus || !!game.gazeTarget?.() || !!R.work?.prompt?.();
  function at() { return free() ? find(g.frame, g.body.pos, g.body.yaw) : null; }
  /** A little along the edge where something stands under the hands. */
  function aside(e) {
    const t = [e.n[2], 0, -e.n[0]], f = e.frame, near = [], span = (e.T < PALMS ? [[-0.225, 0.09], [0.225, 0.09]] : [[0, 0.17]]);
    const see = (sys, r) => { const l = f.toLocal(sys), d = [l[0] - e.p[0], l[2] - e.p[2]], u = d[0] * t[0] + d[1] * t[2], o = -(d[0] * e.n[0] + d[1] * e.n[2]); if (Math.abs(u) < 0.9 && o > -0.05 - r && o < 0.30 + r && Math.abs(l[1] - e.p[1]) < 0.12) near.push([u, r]); };
    for (const x of R.hands.store.list) if (x.sys && !x.fly) see(x.sys, Math.max(x.size[0], x.size[2]) / 2);
    for (const x of R.daily?.list ?? []) if (x.top && x.place === f.id) see(x.sysOf([0, 0.02, 0]), {bell: 0.07, tea: 0.16, stove: 0.27, radio: 0.13, dice: 0.18}[x.use] ?? 0.08);
    const ok = (s) => !near.some(([u, r]) => span.some(([c, w]) => Math.abs(u - s - c) < r + w)) && Math.abs(e.m + s) < e.w - 0.18 && !full(f.colliders(e.eye[0] - 1, e.eye[2] - 1, e.eye[0] + 1, e.eye[2] + 1) ?? [], e.eye[0] + t[0] * s, e.eye[2] + t[2] * s, 0.16, e.p[1] + 0.10, e.eye[1] + 0.12, e.c);
    const s = ok(0) ? 0 : [0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4, 0.5, -0.5].find(ok) ?? 0;
    return s ? {...e, p0: e.p, p: mad(e.p, t, s), eye: mad(e.eye, t, s)} : {...e, p0: e.p};
  }
  function on(e) {
    if (!e || !free()) return false;
    if (!e.wall) {
      e = aside(e);
      const s = named(game.eyeWorld()), low = s?.spot.top == null ? 0 : s.spot.top - e.p[1];
      if (low && Math.abs(low) < 0.1) e = {...e, p: mad(e.p, [0, 1, 0], low), eye: mad(e.eye, [0, 1, 0], low)};
    }
    const eye0 = eyeOf(g.body);
    if (g.lean) for (let i = 0; i < 3; i++) eye0[i] += g.lean[i];
    Object.assign(st, {on: true, kind: e.wall ? 'wall' : 'edge', phase: 'in', t: 0, s: e.wall ? 0.62 : 0.52, k: 0, over: 0, edge: e, eye0, yaw: e.yaw, due: 0.3, landed: false, since: g.t});
    g.body.vel = [0, 0, 0];
    g.head = {yaw: near(g.body.yaw - e.yaw), pitch: clamp(g.body.pitch, -1.4, 1.1)};
    g.pose = {kind: 'lean', eye: eye0.slice(), q: qYawPitch(e.yaw, 0), limits: {yaw: e.wall ? 1.5 : 1.9, up: 1.15, down: 1.42}};
    const T = e.T ?? 0;
    st.hands = e.wall ? ON.folded : T < PALMS ? (e.deep < 0.13 ? ON.bar : ON.palms) : e.air < 0.30 ? ON.sill : ON.arms;
    if (rig.brace !== brace) rig.brace = brace;
    R.sfx('rustle', {gain: 0.28});
    return true;
  }
  function off() {
    if (!st.on || st.phase === 'out') return st.on;
    st.phase = 'out'; st.t = 0; st.s = 0.26; st.k0 = st.k; st.from = g.pose.eye.slice();
    R.sfx('rustle', {gain: 0.2});
    return true;
  }
  function end(keep) {
    st.on = false; st.k = 0; rig.brace = null;
    if (!keep) return;
    g.body.yaw = near(st.yaw + g.head.yaw); g.body.pitch = clamp(g.head.pitch, -1.4, 1.4);
    g.pose = null; g.head = {yaw: 0, pitch: 0};
  }

  // ---------- the hands: fixed to the edge, whatever the head does ----------
  const mk = () => ({w: V(), q: new THREE.Quaternion(), s: V(), pole: V(), k: 0, pose: POSES.rest});
  const bR = mk(), bL = mk(), base = new THREE.Quaternion(), un = new THREE.Quaternion(), v = V();
  function brace(side) {
    if (!st.on || !g.pose) return null;
    const o = side > 0 ? bR : bL, H = st.hands, h = side > 0 ? H.R : H.L ?? H.R, e = st.edge, eye = g.pose.eye;
    o.k = st.k; o.pose = H.pose;
    // The frame of the edge: x to the right, y up, z toward the body; the eyes in it.
    const rx = Math.cos(st.yaw), rz = -Math.sin(st.yaw), bx = Math.sin(st.yaw), bz = Math.cos(st.yaw);
    const B = e.wall ? e.eye : e.p, dx = B[0] - eye[0], dy = B[1] - eye[1], dz = B[2] - eye[2], ex = dx * rx + dz * rz, ez = dx * bx + dz * bz;
    QT(qmul(g.frame.q, g.pose.q), base); un.copy(rig.camQ).invert().multiply(base);
    // On the way they come from above.
    const up = 0.07 * 4 * st.k * (1 - st.k);
    o.w.set(h.w[0] * side + ex, h.w[1] + dy + up, h.w[2] + ez).applyQuaternion(un);
    if (side > 0) o.q.copy(h.q); else mirrorQ(h.q, o.q);
    o.q.premultiply(un);
    o.s.set(H.s[0] * side, H.s[1], H.s[2]).applyQuaternion(un);
    o.pole.set(H.pole[0] * side, H.pole[1], H.pole[2]).applyQuaternion(un);
    return o;
  }

  // ---------- whom to tell ----------
  const word = {still: 0, id: null, shown: 0, times: 0, walls: 0, edge: null, back: null, spot: null, next: 0};
  const keyOf = (e) => (e ? `${Math.round(e.p[0] * 2)}:${Math.round(e.p[2] * 2)}` : null);
  function watch(dt) {
    const v2 = Math.hypot(g.body.vel[0], g.body.vel[2]);
    if (!free() || v2 > 0.25) { word.still = 0; word.edge = word.back = word.spot = null; word.shown = 0; return; }
    word.still += dt;
    if (word.still < 0.35 || g.t < word.next) return;
    word.next = g.t + 0.15;
    word.edge = at(); word.back = word.edge ? null : behind(g.frame, g.body.pos, g.body.yaw);
    word.spot = word.edge ? named(game.eyeWorld()) : null;
    const id = keyOf(word.edge ?? word.back);
    if (id !== word.id) { word.id = id; word.shown = 0; }
  }
  const api = {
    // Every other thing under the dot comes first.
    ahead: -1, find, at, on, off, st, brace,
    from(fn) { more.push(fn); },
    get state() { return st.on ? st.kind : null; },
    press(code) {
      if (st.on) {
        if (WALK.includes(code) || (code === 'KeyE' && !R.hands.focus && !R.hands.busy)) { off(); return true; }
        if (code === 'KeyI') { off(); return true; }
        return false;
      }
      if (code !== 'KeyE' || !free() || taken()) return false;
      const p = g.body.pitch, e = at();
      if (e) return p < 0.45 && p > -1.35 ? on(e) : false;
      if (word.still > 0.8 && p > -0.7) { const b = behind(g.frame, g.body.pos, g.body.yaw); if (b) return on(b); }
      return false;
    },
    prompt() {
      if (st.on) return st.phase === 'on' && g.t - st.since < 4 && !R.hands.focus && api.told < 2 ? ['E или шаг — выпрямиться', ''] : null;
      if (word.still < 0.7 || taken()) return null;
      const e = word.edge, p = g.body.pitch;
      if (e) {
        // Somebody who looks at the edge or over it; a place with a view always says so.
        const s = word.spot;
        if (p > 0.15 || p < -1.25 || e.look < 0.82) return null;
        if (!s && (word.shown > 2.6 || (word.times > 5 && word.shown === 0))) return null;
        return [s?.spot.name ?? '', 'E — облокотиться'];
      }
      if (word.back && word.still > 1.5 && word.walls < 3 && word.shown < 2.6 && p > -0.4) return ['', 'E — прислониться к стене'];
      return null;
    },
    told: 0,
    step(dt) {
      if (R.asker === api && !st.on && g.t - R.askedT < 0.2) { if (word.shown === 0) { if (word.edge) word.times++; else word.walls++; } word.shown += dt; }
      if (!st.on) { watch(dt); return; }
      if (g.pose?.kind !== 'lean' || g.frame !== st.edge.frame) { end(false); return; }
      const e = st.edge, p = g.pose;
      st.t += dt;
      const x = clamp(st.t / st.s, 0, 1);
      if (st.phase === 'in') {
        const m = easeIO(x);
        for (let i = 0; i < 3; i++) p.eye[i] = st.eye0[i] + (e.eye[i] - st.eye0[i]) * m;
        st.k = easeIO((x - 0.12) / 0.78);
        if (!st.landed && st.k > 0.93) { st.landed = true; R.sfx('hand_set', {kind: e.wall ? 'ration' : 'handbox', gain: 0.14, at: e.frame.toSys(e.p)}); }
        if (x >= 1) { st.phase = 'on'; st.t = 0; st.k = 1; }
        return;
      }
      if (st.phase === 'on') {
        // Whoever looks down leans over a little further; breath.
        const want = e.more ? easeIO((-g.head.pitch - 0.55) / 0.55) * e.more : 0, b = Math.sin((g.t - st.since) * 1.4) * 0.0022;
        st.over += (want - st.over) * (1 - Math.exp(-dt * 5));
        p.eye[0] = e.eye[0] - (e.n?.[0] ?? 0) * st.over; p.eye[2] = e.eye[2] - (e.n?.[2] ?? 0) * st.over; p.eye[1] = e.eye[1] + b - st.over * 0.35;
        // What one leans on drove away or was taken.
        if ((st.due -= dt) <= 0) { st.due = 0.3; if (!e.wall) { const n = find(e.frame, g.body.pos, st.yaw); if (!n || dist(n.p, e.p0) > 0.06) off(); } }
        return;
      }
      const m = easeIO(x), up = eyeOf({...g.body, crouch: 0});
      for (let i = 0; i < 3; i++) p.eye[i] = st.from[i] + (up[i] - st.from[i]) * m;
      st.k = st.k0 * (1 - easeIO(x * 1.25));
      if (x >= 1) { api.told++; end(true); }
    },
    jumps: [
      {id: 'lean_tower', label: 'Быт: перила на вышке Кордона, вид вниз', group: 'district', at: {place: 'garrison', x: -40, z: 36.62, look: [-40, 9.2, 20], hint: 9.3}},
      {id: 'lean_counter', label: 'Быт: облокотиться на стойку столовой «Перевала»', group: 'district', at: () => R.daily.stand('hub', 'hub_bell', 0.72)},
    ],
  };
  void yawPitchOf; void qrot; void mad;
  return api;
}
