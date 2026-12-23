// The machines that move crates at the docks. Under a canopy a belt brings
// them from a hatch in the wall, and an arm of two links on the rail takes
// them off its end; in an open yard the arm stands on a column and a lift
// brings the crates up behind the truck; tankers stand under a filling arm.
// Which crate goes where and how far it is comes from the core (the loaders of
// the network's trucks: `net.trucks[].k`, the player's: `net.ops[]`): here it
// is only shown, crate by crate. Everything lies in the frame of its place,
// one instanced mesh a part, all of it built at the start (ADR 0057).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import './sounds.mjs';
import {material, P} from '../machine.mjs';
import {Lean} from './lean.mjs';
import {containers, FAR} from './crates.mjs';
import {dist} from '../../game/math.mjs';

const TAKEN = 0.4; // of a crate's time: the clamp has it (region/net.rs)
const HALF = 0.58; // a crate is 1.16 m
const L = 3.3; // a link of the arm
const GAP = 1.36, BELT_V = 4.6, LIFT_V = 2.6, ARM_V = 8.5, SEE = 320;
const STAGES = 5, STAGE = 1.5;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => { const c = clamp(x); return c * c * c * (c * (c * 6 - 15) + 10); };
/** Towards a point, at most `d` metres. */
const near = (p, to, d) => { const v = p.map((x, i) => to[i] - x), l = Math.hypot(...v); return l <= d ? to : p.map((x, i) => x + v[i] * d / l); };
/** From one point to another over the height `h`: up, across, down. */
function over(a, b, h, e) {
  const up = smooth(e / 0.24), go = smooth((e - 0.1) / 0.64), dn = smooth((e - 0.68) / 0.32);
  return [lerp(a[0], b[0], go), lerp(lerp(a[1], Math.max(h, a[1]), up), b[1], dn), lerp(a[2], b[2], go)];
}

// ---------- the parts, each around its own joint ----------

const SHAPES = {
  // Hangs under the two beams of the rail; the arm's plane is y = 0.
  trolley: () => {
    const s = new Lean();
    s.box('paint', P.orange, [0, 0.24, 0], [2.78, 0.2, 1.1], 0.03);
    for (const a of [-1.15, 1.15]) for (const b of [-0.42, 0.42]) { s.box('paint', P.slate, [a, 0.42, b], [0.46, 0.2, 0.22], 0.03); s.cyl('metal', P.iron, [a - Math.sign(a) * 0.16, 0.5, b], 0.09, 0.08, 'x'); }
    s.cyl('metal', P.steel, [0, 0.12, 0], 0.4, 0.1).cyl('paint', P.slate, [0, 0, 0], 0.36, 0.26);
    return s;
  },
  link1: () => new Lean().box('paint', P.light, [0, 0, L / 2], [0.46, 0.24, L - 0.3], 0.05).box('paint', P.orange, [0, 0.125, L / 2], [0.16, 0.012, L - 1.1], 0)
    .cyl('paint', P.slate, [0, 0, 0], 0.33, 0.3).cyl('paint', P.slate, [0, -0.15, L], 0.29, 0.58).cyl('metal', P.steel, [0, 0.16, L], 0.17, 0.06),
  link2: () => new Lean().box('paint', P.light, [0, 0, L / 2], [0.36, 0.2, L - 0.3], 0.045).box('paint', P.slate, [0, 0, L], [0.56, 0.36, 0.56], 0.06).box('paint', P.orange, [0, 0, L - 0.42], [0.42, 0.26, 0.1], 0.02),
  clamp: () => {
    const s = new Lean().box('paint', P.orange, [0, 0.07, 0], [0.86, 0.1, 0.86], 0.02).box('paint', P.slate, [0, 0.15, 0], [0.34, 0.12, 0.34], 0.03);
    for (const a of [-1, 1]) s.box('metal', P.iron, [a * 0.5, 0.06, 0], [0.32, 0.05, 0.3], 0.01);
    for (const [a, b] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]]) s.cyl('soft', P.rubber, [a, 0.012, b], 0.09, 0.024);
    return s;
  },
  jaw: () => new Lean().box('paint', P.slate, [0, -0.13, 0], [0.05, 0.42, 0.56], 0.015).box('soft', P.rubber, [-0.03, -0.24, 0], [0.02, 0.16, 0.48], 0.006),
  lamp: () => new Lean().cyl('lit', 0xffffff, [0, 0, 0], 0.07, 0.1),
  roller: () => new Lean().cyl('metal', P.steel, [0, 0, 0], 0.05, 1.2, 'x', {seg: 10, ch: 0}),
  hole: () => new Lean().box('lit', 0x05080a, [0, 0.5, 0], [1, 1, 0.02], 0),
  pit: () => new Lean().box('lit', 0x05080a, [0, 0, 0], [1.4, 0.012, 1.4], 0),
  plate: () => {
    const s = new Lean().box('metal', P.iron, [0, -0.03, 0], [1.38, 0.06, 1.38], 0.008);
    for (const a of [-1, 1]) s.box('paint', P.yellow, [a * 0.64, 0.002, 0], [0.06, 0.006, 1.3], 0);
    return s;
  },
  boom: () => new Lean().cyl('paint', P.white, [0, 0, 0.5], 0.1, 1, 'z', {seg: 18, ch: 0}),
  knee: () => new Lean().cyl('paint', P.blue, [0, 0, 0], 0.2, 0.34).cyl('metal', P.steel, [0, 0.19, 0], 0.13, 0.05),
  pipe1: () => new Lean().cyl('paint', P.blue, [0, 0, 0], 0.15, 1.1),
  pipe2: () => new Lean().cyl('metal', P.steel, [0, 0, 0], 0.115, 1.1),
  pipe3: () => new Lean().cyl('metal', P.steel, [0, 0.06, 0], 0.085, 1.0).cyl('soft', P.rubber, [0, -0.5, 0], 0.17, 0.12, 'y', {r2: 0.1}).cyl('paint', P.orange, [0, -0.38, 0], 0.13, 0.08),
};
const quill = (i) => { const w = 0.34 - i * 0.05; return new Lean().box('metal', i % 2 ? P.iron : P.steel, [0, 0, 0], [w, STAGE, w], 0.012); };

const O = new THREE.Vector3(1, 1, 1), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/** The same shape many times: one instanced mesh a material. */
class Many {
  constructor(group, name, shape, n, ball, cast = true) {
    this.n = n;
    this.meshes = [...shape.lists].map(([kind, list]) => {
      const m = new THREE.InstancedMesh(mergeGeometries(list), material(kind), n);
      m.name = `dock-${name}:${kind}`; m.boundingSphere = ball; m.userData.noCast = !cast || kind === 'lit'; m.userData.keep = true;
      for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO);
      group.add(m);
      return m;
    });
  }
  set(i, p, yaw = 0, scale = null) { this.put(i, M.compose(Vp.set(p[0], p[1], p[2]), Q.setFromAxisAngle(UP, yaw), scale ? Vs.set(...scale) : O)); }
  hide(i) { this.put(i, ZERO); }
  put(i, m) { for (const x of this.meshes) { x.setMatrixAt(i, m); x.instanceMatrix.needsUpdate = true; } }
  color(i, hex) { for (const x of this.meshes) { x.setColorAt(i, C.set(hex)); x.instanceColor.needsUpdate = true; } }
}

export function createArms(R, K) {
  const {g, view, places} = R;
  const sites = [];

  // ---------- what stands where ----------

  for (const [place, PL] of Object.entries(places)) {
    const built = view.built[place], docks = [];
    if (!built || !PL?.spots) continue;
    for (const s of PL.spots) {
      if (s.kind !== 'loader') continue;
      const bay = PL.spots.find((x) => x.id === s.dock), at = (kind) => (PL.decor ?? []).find((x) => x.kind === kind && x.id === s.id);
      if (!bay) continue;
      const tail = Math.sign(s.tail[2] - bay.pos[2]) || -1, rail = at('loader'), arm = at('fillarm'), y0 = s.drop?.[1] ?? 0;
      const d = {place, frame: g.frames[place], id: s.dock, spot: s, bay, tail, i: docks.length, seq: '', p: null, p0: null, holds: null, belt: [], open: 0, lift: {y: 0, good: null, up: true}, swing: 0, low: 0, jaw: 0, live: false, y0};
      if (s.type === 'filler') {
        if (!arm) continue;
        Object.assign(d, {kind: 'filler', joint: arm.pos, side: arm.side ?? 1});
        const stand = built.look?.parts?.[`arm_${s.id}`]; if (stand) stand.visible = false;
      } else if (rail) {
        const [x, y, z0] = rail.from, port = (PL.decor ?? []).find((q) => q.kind === 'port' && Math.abs(q.pos[0] - x) < 0.5), sill = port ? port.pos[1] - port.size[1] / 2 : 3.5;
        const top = clamp(sill + 0.1, 3.68, 4.2), ze = s.tail[2] + 0.9;
        Object.assign(d, {kind: 'rail', x, z0, ze, z1: rail.to[2], beam: y - 0.42, plane: y - 0.78, top, sill, port, hover: top + 2 * HALF + 0.26});
      } else {
        const side = Math.sign((s.drop?.[2] ?? s.pos[2]) - s.pos[2]) || tail, away = Math.sign(s.pos[0] - bay.pos[0]) || 1;
        Object.assign(d, {kind: 'jib', base: [s.pos[0], 0, s.pos[2] + side * 3], away, pit: [bay.pos[0], -0.02, s.tail[2] + tail * 1.35], plane: 5.4, hover: 4.12});
      }
      d.home = d.kind === 'rail' ? [d.x, Math.min(d.plane - 1.1, d.hover), d.ze + 1.3] : d.kind === 'jib' ? [d.base[0] + d.away * 1.3, d.hover, d.base[2] - d.tail * 0.6] : null;
      d.p = d.home?.slice() ?? null;
      docks.push(d);
    }
    if (docks.length) sites.push(site(place, built, docks));
  }

  function site(place, built, docks) {
    const group = built.group, n = docks.length, by = (k) => docks.filter((d) => d.kind === k);
    const xs = docks.map((d) => d.bay.pos[0]), zs = docks.map((d) => d.bay.pos[2]), mid = [(Math.min(...xs) + Math.max(...xs)) / 2, 3, (Math.min(...zs) + Math.max(...zs)) / 2 - 8];
    const ball = new THREE.Sphere(new THREE.Vector3(...mid), (Math.max(...xs) - Math.min(...xs)) / 2 + 36);
    const S = {place, group, docks, frame: g.frames[place], sys: g.frames[place].toSys(mid), rails: by('rail'), jibs: by('jib'), fills: by('filler')};
    const many = (name, count, cast = true) => (count ? new Many(group, `${place}-${name}`, SHAPES[name]?.() ?? quill(+name.slice(5)), count, ball, cast) : null);
    const arms = S.rails.length + S.jibs.length;
    S.rails.forEach((d, i) => { d.r = i; d.a = i; }); S.jibs.forEach((d, i) => { d.j = i; d.a = S.rails.length + i; }); S.fills.forEach((d, i) => { d.f = i; });
    S.trolley = many('trolley', S.rails.length); S.link1 = many('link1', arms); S.link2 = many('link2', arms); S.clamp = many('clamp', arms); S.jaw = many('jaw', arms * 2); S.lamp = many('lamp', arms, false);
    for (let i = 0; i < arms; i++) S.lamp.color(i, 0x3a2a18); // with colours from the start: they are another program than without
    S.quill = arms ? Array.from({length: STAGES}, (_, i) => many(`quill${i}`, arms)) : [];
    S.hole = many('hole', S.rails.length, false); S.pit = many('pit', S.jibs.length, false); S.plate = many('plate', S.jibs.length, false);
    S.boom = many('boom', S.fills.length); S.knee = many('knee', S.fills.length * 2); S.pipes = S.fills.length ? ['pipe1', 'pipe2', 'pipe3'].map((x) => many(x, S.fills.length)) : [];
    // Belts, hangers, columns: they never move.
    const F = new Lean(), rollers = [];
    for (const d of S.rails) {
      const len = d.ze - d.z0, zc = (d.ze + d.z0) / 2, y = d.top;
      for (const a of [-1, 1]) F.box('paint', P.slate, [d.x + a * 0.68, y - 0.03, zc], [0.09, 0.24, len], 0.015).box('paint', P.orange, [d.x + a * 0.727, y + 0.01, zc], [0.008, 0.05, len - 0.3], 0);
      F.box('paint', P.dark, [d.x, y - 0.13, zc], [1.3, 0.04, len - 0.02], 0);
      F.box('paint', P.yellow, [d.x, y + 0.03, d.ze - 0.03], [1.36, 0.2, 0.06], 0.012);
      for (let z = d.z0 + 0.3; z < d.ze - 0.15; z += 0.44) rollers.push([d.x, y - 0.05, z]);
      for (let z = d.ze - 5.6; z > d.z0 + 1.5; z -= 5) {
        F.box('paint', P.slate, [d.x, d.beam - 0.05, z], [2.5, 0.1, 0.14], 0.015);
        for (const a of [-1, 1]) F.box('metal', P.iron, [d.x + a * 0.78, (d.beam + y) / 2, z], [0.05, d.beam - y, 0.05], 0).box('paint', P.slate, [d.x + a * 0.74, y - 0.08, z], [0.14, 0.14, 0.16], 0.01);
      }
      if (!d.port) {
        // This hall has no hatch of its own over the bay.
        const h0 = d.sill, h = 2.1, z = d.z0 + 0.06;
        F.box('paint', P.light, [d.x, h0 + h / 2, z - 0.03], [2.4, h, 0.06], 0.005);
        for (const a of [-1, 1]) F.box('paint', P.slate, [d.x + a * 1.28, h0 + h / 2, z + 0.03], [0.18, h + 0.2, 0.2], 0.02);
        for (const b of [-0.09, h + 0.09]) F.box('paint', b < 0 ? P.yellow : P.slate, [d.x, h0 + b, z + 0.03], [2.74, 0.18, 0.2], 0.02);
      }
    }
    for (const d of S.jibs) {
      const [x, , z] = d.base, [px, , pz] = d.pit;
      F.cyl('paint', P.slate, [x, 0.06, z], 0.52, 0.18, 'y', {seg: 24}).cyl('paint', P.light, [x, d.plane / 2, z], 0.23, d.plane - 0.2, 'y', {r2: 0.19}).cyl('paint', P.orange, [x, 1.1, z], 0.236, 0.3, 'y', {r2: 0.234}).cyl('paint', P.slate, [x, d.plane - 0.22, z], 0.34, 0.2);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; F.bolt([x + Math.cos(a) * 0.42, 0.16, z + Math.sin(a) * 0.42], 0.03, 'y'); }
      for (const a of [-1, 1]) F.box('paint', P.yellow, [px + a * 0.77, 0, pz], [0.12, 0.05, 1.66], 0.008).box('paint', P.dark, [px, 0, pz + a * 0.77], [1.42, 0.05, 0.12], 0.008);
    }
    if (F.lists.size) { const m = F.build(`dock-${place}-static`); m.traverse((o) => { o.userData.keep = true; }); group.add(m); }
    if (rollers.length) { const r = new Many(group, `${place}-roller`, SHAPES.roller(), rollers.length, ball, false); rollers.forEach((p, i) => r.set(i, p)); }
    // The crates on belts, lifts and in the clamps.
    S.crates = containers(R.data.goods, Math.max(1, arms * 8), `dock-${place}-crates`);
    S.crates.ball(ball); group.add(S.crates.group);
    for (const d of docks) pose(S, d);
    return S;
  }
  // One cannot walk through a column.
  R.ground?.addColliders?.((x0, z0, x1, z1, frame) => {
    const S = sites.find((s) => s.jibs.length && s.frame === frame);
    if (!S) return null;
    return S.jibs.filter((d) => d.base[0] > x0 - 0.5 && d.base[0] < x1 + 0.5 && d.base[2] > z0 - 0.5 && d.base[2] < z1 + 0.5)
      .map((d) => ({type: 'box', min: [d.base[0] - 0.24, 0, d.base[2] - 0.24], max: [d.base[0] + 0.24, d.plane, d.base[2] + 0.24], id: `${S.place}-${d.id}-column`}));
  });

  // ---------- what every loader has to do now ----------

  const tasks = new Map();
  let readT = -1;
  function read() {
    const st = R.st.net;
    if (!st || readT === R.stT) return;
    readT = R.stT;
    tasks.clear();
    const T = R.data.traffic?.load_s_per_unit ?? 5;
    for (const t of st.trucks ?? []) {
      if (!t.dock) continue;
      const place = K.node(t.node)?.place, out = t.state === 'unload', loads = t.state === 'load', comes = t.state === 'drive' && t.from === t.node && !t.units;
      if (!place || !(out || loads || comes)) continue;
      const n = t.load.filter(Boolean).length;
      if (loads && n >= t.all) continue; // it only waits for the clamp to go up
      tasks.set(`${place}/${t.dock}`, {id: `${t.id}:${t.from}>${t.to}:${t.good}`, n: out ? -n : n, T, k: comes ? -9 : t.k, comes, good: t.good, car: t.id, from: out ? 'car' : 'store', to: out ? 'store' : 'car', left: out ? n : t.all - n, cell: out ? t.load.findLastIndex(Boolean) : t.load.findIndex((x) => !x)});
    }
    // A truck that is not the network's own: the loader empties it too.
    for (const S of sites) for (const d of K.live(K.nodeAt(S.place)?.id)?.docks ?? []) {
      const load = d.guest && d.guest_k != null ? R.vehicles.st(d.guest)?.load ?? [] : [], left = load.filter(Boolean).length, cell = load.findLastIndex(Boolean);
      if (left) tasks.set(`${S.place}/${d.id}`, {id: `guest:${d.guest}`, n: -left, T: d.guest_s ?? T, k: d.guest_k, good: load[cell], car: d.guest, from: 'car', to: 'store', left, cell});
    }
    for (const o of st.ops ?? []) tasks.set(`${o.place}/${o.dock}`, {id: `op${o.id}`, n: o.all - o.left, T: o.crate_s ?? 4, k: o.k, good: o.good, car: o.car, from: o.from, to: o.to, left: o.left, cell: o.cell, spot: o.spot, item: o.item});
  }

  /** The top of a crate in a cell of a vehicle, in the metres of the place. */
  function cellTop(S, car, cell) {
    const p = R.vehicles.cellPos(car, Math.max(0, cell));
    if (!p) return null;
    const q = S.frame.toLocal(p);
    q[1] += HALF;
    return q;
  }
  const storeTop = (d) => (d.kind === 'rail' ? [d.x, d.top + 2 * HALF, d.ze - 0.72] : [d.pit[0], 2 * HALF, d.pit[2]]);
  function ends(S, d, t) {
    let a = null, b = null;
    if (t.from === 'store') a = storeTop(d);
    else if (t.from === 'car') a = cellTop(S, t.car, t.cell);
    else {
      const it = (R.W.st.items ?? []).find((x) => x.id === t.item);
      if (it?.loc?.pos) { a = S.frame.toLocal(it.loc.pos); a[1] += HALF; d.lay = a; } else a = d.lay ?? null;
    }
    if (t.to === 'store') b = storeTop(d);
    else if (t.to === 'car') b = cellTop(S, t.car, t.cell);
    else if (t.spot) b = [t.spot[0], t.spot[1] + HALF, t.spot[2]];
    return [a, b];
  }

  // ---------- one step of a dock ----------

  /** A sound of a machine, where it is, for who stands near. */
  function snd(S, p, name, gain) {
    const at = S.frame.toSys(p), d = dist(at, R.game.eyeWorld());
    if (d < 80) R.sfx(name, {at, gain: gain * Math.min(1, 6 / d)});
  }

  function step(S, d, dt, fresh) {
    if (d.kind === 'filler') return fill(S, d, dt, fresh);
    const t = tasks.get(`${S.place}/${d.id}`) ?? null;
    const k = t ? (t.comes ? -1 : clamp(t.k + (g.t - R.stT) / t.T, -9, 1)) : 0, seq = t ? `${t.id}#${t.n}` : '';
    if (seq !== d.seq) {
      // The crate before this one is where it had to be: into the store it goes on by itself.
      if (d.holds && !fresh) snd(S, d.p, 'dockSet', d.to === 'store' ? 0.5 : 0.8);
      if (d.holds && d.to === 'store') { if (d.kind === 'rail') d.belt.push({z: d.ze - 0.72, good: d.holds, dir: -1}); else Object.assign(d.lift, {good: d.holds, y: 0, up: false}); }
      d.holds = null; d.seq = seq; d.p0 = d.p.slice(); d.ab = null;
    }
    const want = t && t.from === 'store' ? t.left - (k >= TAKEN ? 1 : 0) : 0;
    let still = !t;
    if (t && !t.comes) {
      const [a, b] = ends(S, d, t);
      d.ab = [a ?? d.ab?.[0], b ?? d.ab?.[1]];
      const [A, B] = d.ab;
      if (A && k < TAKEN) {
        if (k <= 0) { glide(d, [A[0], d.hover, A[2]], dt); d.p0 = d.p.slice(); } else d.p = near(d.p, over(d.p0, A, d.hover, k / TAKEN), ARM_V * dt);
        d.jaw = Math.max(0, d.jaw - dt * 4 * (k > TAKEN - 0.06 ? -1 : 1));
      } else if (B && k >= TAKEN) {
        if (!d.holds) { d.holds = t.good; d.to = t.to; if (t.from === 'store') taken(d); if (!fresh) snd(S, d.p, 'dockGrab', 0.6); }
        d.p = near(d.p, over(A ?? d.p, B, d.hover, (k - TAKEN) / (1 - TAKEN)), ARM_V * dt);
        d.jaw = Math.min(1, d.jaw + dt * 6);
      }
    } else {
      still = glide(d, d.home, dt) && !want && !d.belt.length;
      d.jaw = Math.max(0, d.jaw - dt * 4);
    }
    still = (d.kind === 'rail' ? belt(d, want, t?.good, dt, fresh) : lift(d, t && !t.comes ? want : 0, t?.good, dt, fresh)) && still && d.jaw === 0;
    d.busy = !!t && !t.comes;
    return still;
  }
  /** Go to a rest point without a hurry: up first, then across. */
  function glide(d, to, dt) {
    const p = d.p, far = Math.hypot(to[0] - p[0], to[2] - p[2]), q = 1 - Math.exp(-dt * 2.6), y = far > 0.4 ? Math.max(to[1], d.hover) : to[1];
    const free = clamp((p[1] - (d.hover - 0.9)) / 0.6, 0.02, 1);
    d.p = [p[0] + (to[0] - p[0]) * q * free, p[1] + clamp((y - p[1]) * 0.12, -2.6 * dt, 2.6 * dt), p[2] + (to[2] - p[2]) * q * free];
    return far < 0.02 && Math.abs(to[1] - p[1]) < 0.02;
  }
  function taken(d) {
    if (d.kind === 'rail') { const i = d.belt.findIndex((c) => c.dir > 0); if (i >= 0) d.belt.splice(i, 1); } else d.lift.good = null;
  }
  /** The belt: as many crates come as the loader still wants, what it gives back goes home. */
  function belt(d, want, good, dt, fresh) {
    const zs = d.z0 - 0.75, end = d.ze - 0.72;
    if (fresh) d.belt = Array.from({length: want}, (_, i) => ({z: Math.max(zs, end - i * GAP), good, dir: 1}));
    const out = d.belt.some((c) => c.dir < 0), inn = d.belt.filter((c) => c.dir > 0);
    if (inn.length < want && !out && (!inn.length || inn[inn.length - 1].z > zs + GAP)) { const c = {z: zs, good, dir: 1}; d.belt.push(c); inn.push(c); }
    if (inn.length > want) for (const c of inn.slice(want)) c.dir = -1;
    let to = end, moves = false;
    for (const c of d.belt) {
      if (c.dir > 0) { const z = Math.min(to, c.z + BELT_V * dt); moves ||= z > c.z + 1e-4; c.z = Math.max(c.z, z); to = c.z - GAP; } else { c.z -= BELT_V * dt; moves = true; }
    }
    d.belt = d.belt.filter((c) => c.dir > 0 || c.z > zs);
    const wide = d.belt.some((c) => c.z < d.z0 + 2.6) || inn.length < want, o = clamp(d.open + (wide ? 2.2 : -1.2) * dt);
    if (!fresh && ((d.open === 0 && o > 0) || (d.open === 1 && o < 1))) snd({frame: d.frame}, [d.x, d.sill + 1, d.z0], 'dockHatch', 0.45);
    moves ||= o !== d.open; d.open = fresh ? +wide : o;
    return !moves && !want;
  }
  /** The lift of an open dock: down for a crate, up with it, and the other way round. */
  function lift(d, want, good, dt, fresh) {
    const l = d.lift, low = -1.5;
    if (fresh) Object.assign(l, want ? {y: 0, good, up: true} : {y: 0, good: null, up: true});
    if (l.up && !l.good && want && l.y > -0.01) l.up = false; // go for the next
    if (!l.up && l.y <= low) { l.good = want ? good : null; l.up = true; }
    if (l.up && l.good && !want && l.y > -0.01 && !d.holds) l.up = false; // nobody takes it: back
    const y = clamp(l.y + (l.up ? 1 : -1) * LIFT_V * dt, low, 0), moves = y !== l.y;
    l.y = y;
    return !moves && !want;
  }
  /** The filling arm: over the tank, down into it, and back when the last litre is in. */
  function fill(S, d, dt, fresh) {
    const t = tasks.get(`${S.place}/${d.id}`), on = !!t && !t.comes && t.good === 'water';
    if (on) { const h = R.vehicles.toSys(t.car, [0, 2.95, 1.45]); if (h) d.hatch = S.frame.toLocal(h); }
    const was = [d.swing, d.low];
    if (on && !fresh && d.low > 0.96 && !d.sat) { d.sat = true; snd(S, d.hatch, 'dockValve', 0.7); } else if (!on) d.sat = false;
    if (fresh) { d.swing = d.low = +on; } else if (on) { d.swing = clamp(d.swing + dt / 1.2); if (d.swing > 0.98) d.low = clamp(d.low + dt / 0.9); } else { d.low = clamp(d.low - dt / 0.9); if (d.low < 0.02) d.swing = clamp(d.swing - dt / 1.4); }
    d.busy = on;
    return was[0] === d.swing && was[1] === d.low;
  }

  // ---------- to the matrices ----------

  function pose(S, d) {
    if (d.kind === 'filler') return posePipe(S, d);
    const p = d.p, b = d.kind === 'rail' ? [d.x, d.plane, clamp(p[2] - d.tail * 1.4, d.ze - 4.4, d.z1 - 0.2)] : [d.base[0], d.plane, d.base[2]];
    const dx = p[0] - b[0], dz = p[2] - b[2], r = clamp(Math.hypot(dx, dz), 0.05, 2 * L - 0.02), a = Math.atan2(dx, dz), w = Math.acos(r / (2 * L)) * (d.kind === 'jib' ? d.away * d.tail : 1);
    const e = [b[0] + Math.sin(a + w) * L, d.plane, b[2] + Math.cos(a + w) * L], head = d.plane - 0.33, i = d.a;
    if (d.kind === 'rail') S.trolley.set(d.r, b);
    S.link1.set(i, b, a + w);
    S.link2.set(i, [e[0], head, e[2]], a - w);
    // The mast: as many stages below the head as the clamp is deep.
    const c5 = p[1] + 0.2 + STAGE / 2, c1 = Math.max(head - 0.55, c5);
    S.quill.forEach((q, j) => q.set(i, [p[0], lerp(c1, c5, j / (STAGES - 1)), p[2]]));
    S.clamp.set(i, p);
    const o = 0.03 + (1 - d.jaw) * 0.09;
    S.jaw.set(i * 2, [p[0] + HALF + o, p[1] + 0.02, p[2]]); S.jaw.set(i * 2 + 1, [p[0] - HALF - o, p[1] + 0.02, p[2]], Math.PI);
    S.lamp.set(i, [b[0] + (d.kind === 'rail' ? 1.2 : 0), b[1] + (d.kind === 'rail' ? 0.1 : 0.22), b[2] + (d.kind === 'rail' ? 0.62 : 0)]);
    if (d.kind === 'rail') { if (d.open > 0.001) S.hole.set(d.r, [d.x, d.sill + 0.02, d.z0 + 0.13], 0, [2.3, 2.05 * d.open, 1]); else S.hole.hide(d.r); } else { S.plate.set(d.j, [d.pit[0], 0.012 + d.lift.y, d.pit[2]]); if (d.lift.y < -0.03) S.pit.set(d.j, [d.pit[0], 0.004, d.pit[2]]); else S.pit.hide(d.j); }
  }
  function posePipe(S, d) {
    const [x, y, z] = d.joint, h = d.hatch ?? [x, 2.95, d.bay.pos[2] + d.tail * 1.45], f = d.f, len = Math.max(0.8, Math.hypot(h[0] - x, h[2] - z)), to = Math.atan2(h[0] - x, h[2] - z);
    // At rest it is folded to the side of its column, clear of the bay's lane.
    const rest = Math.atan2(d.side, 0.0001), turn = Math.atan2(Math.sin(rest - to), Math.cos(rest - to)), a = to + turn * (1 - smooth(d.swing)), by = y - 0.3, e = [x + Math.sin(a) * len, by, z + Math.cos(a) * len];
    S.boom.set(f, [x, by, z], a, [1, 1, len]);
    S.knee.set(f * 2, [x, by, z]); S.knee.set(f * 2 + 1, e);
    const low = lerp(by - 0.95, h[1] - 0.1, smooth(d.low)); // the mouth of the pipe
    const c3 = low + 0.56, c1 = Math.max(by - 0.3, c3);
    S.pipes.forEach((q, j) => q.set(f, [e[0], lerp(c1, c3, j / 2), e[2]]));
  }
  /** Every crate the machines have now; the lamps blink while they work. */
  function crates(S, eye) {
    S.crates.begin();
    const e = S.frame.toLocal(S.seenFrom = eye), put = (x, y, z, good) => S.crates.add(M.makeTranslation(x, y, z), good, Math.hypot(x - e[0], y - e[1], z - e[2]) > FAR);
    for (const d of S.docks) {
      if (d.kind === 'filler') continue;
      if (d.holds) put(d.p[0], d.p[1] - HALF, d.p[2], d.holds);
      for (const c of d.belt) put(d.x, d.top + HALF, c.z, c.good);
      if (d.kind === 'jib' && d.lift.good) put(d.pit[0], d.lift.y + HALF, d.pit[2], d.lift.good);
      const lit = d.busy && Math.sin(g.t * 7) > -0.2 ? 1 : 0;
      if (lit !== d.lit) { d.lit = lit; S.lamp.color(d.a, lit ? 0xffa030 : 0x3a2a18); }
    }
    S.crates.end();
  }

  /** The nearest arm and the nearest pipe at work are heard. */
  function voices(T, ear) {
    let arm = null, pipe = null;
    for (const S of sites) for (const d of S.docks) {
      if (!d.live || !d.busy) continue;
      const at = S.frame.toSys(d.kind === 'filler' ? d.hatch ?? d.joint : d.p), far = dist(at, ear.eye);
      if (d.kind === 'filler') { if (d.low > 0.9 && (!pipe || far < pipe.far)) pipe = {at, far, d, t: tasks.get(`${S.place}/${d.id}`)}; } else if (!arm || far < arm.far) arm = {at, far, d};
    }
    const ka = arm ? ear.fall(arm.far, 5, 110) : 0, kp = pipe ? ear.fall(pipe.far, 5, 90) : 0;
    if (ka > 0.004) T.dock_arm = {gain: 0.16 * ka * (0.25 + Math.min(1, arm.d.v / 4)), pos: ear.toEar(arm.at), v: arm.d.v, load: arm.d.holds ? 1 : 0};
    if (kp > 0.004) T.dock_water = {gain: 0.3 * kp, pos: ear.toEar(pipe.at), full: clamp((pipe.t?.k ?? 0) + (g.t - R.stT) / (pipe.t?.T ?? 4))};
  }

  return {
    sites, voices,
    step(dt) {
      read();
      const eye = R.game.eyeWorld();
      for (const S of sites) {
        const seen = dist(S.sys, eye) < SEE;
        let moved = false;
        for (const d of S.docks) {
          if (!seen) { d.live = false; continue; }
          const from = d.p, rest = step(S, d, dt, !d.live), was = d.rest;
          if (from && dt > 0) d.v = (d.v ?? 0) * 0.7 + 0.3 * Math.hypot(d.p[0] - from[0], d.p[1] - from[1], d.p[2] - from[2]) / dt;
          d.rest = rest;
          if (!rest || !was || !d.live) { pose(S, d); moved = true; }
          d.live = true;
        }
        if (moved || S.docks.some((d) => d.busy) || (seen && dist(S.seenFrom ?? S.sys, eye) > 4)) crates(S, eye);
      }
    },
  };
}
