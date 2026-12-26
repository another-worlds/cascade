// The people of the groups (region/squads.rs) as they are drawn. The core says
// every step where each one stands, how he is turned, his pose and his speed;
// here they get knees that bend, a rifle at the shoulder and a glowing visor.
// All of them, of both sides, are one set of instanced shapes: a handful of
// draws for a whole fight.
import * as THREE from 'three';
import {dist, sub} from '../../game/math.mjs';
import {model} from '../../models.mjs';

const N = 32, TAU = Math.PI * 2;
/** Poses of the core (squads.rs, `Pose`). */
export const POSE = {inside: 0, stand: 1, walk: 2, run: 3, crouch: 4, aim: 5, aimLow: 6, down: 7, giveUp: 8, sit: 9, gunner: 10, carry: 11};
/** Plates and visors: the soldiers wear the colours of their vehicles, the raiders theirs. */
const LOOK = [
  {plate: new THREE.Color('#8b9379'), visor: new THREE.Color(0.35, 1.25, 0.95)},
  {plate: new THREE.Color('#c5532b'), visor: new THREE.Color(1.7, 0.27, 0.14)},
];
const HIT = new THREE.Color(5, 5, 5), DARK = new THREE.Color(0.05, 0.05, 0.05);

// ---------------------------------------------------------------- the shapes

/** The connected pieces of a mesh: for every vertex its piece's bounds. */
function pieces(pos, index) {
  const n = pos.count, up = new Int32Array(n).map((_, i) => i), same = new Map();
  const find = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) up[b] = a; };
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2e4)},${Math.round(pos.getY(i) * 2e4)},${Math.round(pos.getZ(i) * 2e4)}`;
    if (same.has(k)) join(same.get(k), i); else same.set(k, i);
  }
  for (let i = 0; i < index.count; i += 3) { join(index.getX(i), index.getX(i + 1)); join(index.getX(i), index.getX(i + 2)); }
  const box = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i), b = box.get(r) ?? {x0: 9, x1: -9};
    b.x0 = Math.min(b.x0, pos.getX(i)); b.x1 = Math.max(b.x1, pos.getX(i));
    box.set(r, b);
  }
  return (i) => box.get(find(i));
}
/** A piece of the rifle: thin and on the barrel's line (x 0.04), the hands and sleeves are not. */
const ofRifle = (b) => Math.abs((b.x0 + b.x1) / 2 - 0.04) < 0.012 && b.x1 - b.x0 < 0.066 || b.x1 - b.x0 < 0.01;

/** Several solids as one shape: colours, and per vertex [takes the side's colour, roughness, metalness]. */
function gather(node, keep = () => true, wantVisor = false) {
  const pos = [], nor = [], col = [], srf = [], ind = [];
  node.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material, visor = m.name === 'visor';
    if (visor !== wantVisor) return;
    const p = o.geometry.attributes.position, q = o.geometry.attributes.normal, x = o.geometry.index, of = pieces(p, x), at = new Map();
    const take = (i) => {
      if (!at.has(i)) {
        at.set(i, pos.length / 3);
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i));
        const plate = m.name === 'plate';
        col.push(...(plate || visor ? [1, 1, 1] : [m.color.r, m.color.g, m.color.b]));
        srf.push(plate ? 1 : 0, m.roughness ?? 0.6, m.metalness ?? 0);
      }
      return at.get(i);
    };
    for (let i = 0; i < x.count; i += 3) if (keep(of(x.getX(i)), m.name)) ind.push(take(x.getX(i)), take(x.getX(i + 1)), take(x.getX(i + 2)));
  });
  return shape(pos, nor, col, srf, ind);
}
export function shape(pos, nor, col, srf, ind) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSurf', new THREE.Float32BufferAttribute(srf, 3));
  g.setIndex(ind);
  return g;
}
/** Simple solids in one shape: [[geometry, colour, side 0/1, roughness, metalness], …]. */
export function solids(list) {
  const pos = [], nor = [], col = [], srf = [], ind = [], c = new THREE.Color();
  for (const [g, color, side = 0, rough = 0.6, metal = 0.1] of list) {
    const o = pos.length / 3, n = g.attributes.position.count;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    c.set(color);
    for (let i = 0; i < n; i++) { col.push(c.r, c.g, c.b); srf.push(side, rough, metal); }
    if (g.index) ind.push(...[...g.index.array].map((i) => i + o)); else for (let i = 0; i < n; i++) ind.push(o + i);
  }
  return shape(pos, nor, col, srf, ind);
}

/** One material for all of it: the vertex colours, the side's colour on the plates only. */
export function sideMaterial() {
  const m = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, metalness: 1});
  m.onBeforeCompile = (s) => {
    const was = 'vColor.rgb *= instanceColor.rgb;', chunk = THREE.ShaderChunk.color_vertex;
    if (!chunk.includes(was)) throw new Error('squads: three.js changed its colour chunk');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSurf; varying vec2 vRM;')
      .replace('#include <color_vertex>', `${chunk.replace(was, 'vColor.rgb *= mix( vec3( 1.0 ), instanceColor.rgb, aSurf.x );')}\nvRM = aSurf.yz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vRM.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vRM.y;');
  };
  m.customProgramCacheKey = () => 'squads-side';
  return m;
}

/** A crate that a man can carry, 0.62 m. */
function handCrate() {
  const s = 0.62, e = 0.05, h = s / 2 - e / 2, out = [];
  const box = (w, a, d, x, y, z) => new THREE.BoxGeometry(w, a, d).translate(x, y, z);
  out.push([box(s - 0.03, s - 0.03, s - 0.03, 0, 0, 0), '#c9cfd4', 0, 0.55, 0.05]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) out.push([box(e, e, s, a * h, b * h, 0), '#33393f', 0, 0.5, 0.3], [box(s, e, e, 0, a * h, b * h), '#33393f', 0, 0.5, 0.3], [box(e, s, e, a * h, 0, b * h), '#33393f', 0, 0.5, 0.3]);
  out.push([box(0.3, 0.09, s + 0.004, 0, 0, 0), '#e8752a', 0, 0.5, 0.05]);
  return solids(out);
}
/**
 * What a man holds when it is not the common rifle, in the frame of his arms
 * (the barrel's line x 0.04, y −0.04, the muzzle to −z): a fat short shotgun
 * with a tube under the barrel, a small gun with a tall cell, a long rifle
 * with a scope. Far away the outline tells them apart.
 */
function weapons() {
  const X = 0.04, Y = -0.04;
  const cyl = (r0, r1, z0, z1, y = 0, k = 14) => new THREE.CylinderGeometry(r1, r0, z0 - z1, k).rotateX(-Math.PI / 2).translate(X, Y + y, (z0 + z1) / 2);
  const box = (w, a, d, y, z, tilt = 0) => new THREE.BoxGeometry(w, a, d).rotateX(tilt).translate(X, Y + y, z);
  const G = '#23272c', S = '#4a5058', L = '#8c949b', W = '#ffffff';
  const grip = [box(0.036, 0.12, 0.05, -0.085, -0.06, 0.32), G, 0, 0.7, 0.1], cell = (h, z) => [box(0.036, h, 0.062, -0.04 - h / 2, z), G, 0, 0.5, 0.2];
  return [
    solids([[box(0.066, 0.092, 0.31, -0.005, -0.17), S, 0, 0.45, 0.3], [box(0.07, 0.05, 0.2, 0.0, -0.16), W, 1, 0.45, 0.1], [cyl(0.032, 0.032, -0.32, -0.80), G, 0, 0.4, 0.5], [cyl(0.041, 0.041, -0.78, -0.83), L, 0, 0.35, 0.7],
      [cyl(0.023, 0.023, -0.32, -0.72, -0.056), S, 0, 0.45, 0.4], [cyl(0.044, 0.044, -0.38, -0.54, -0.052), W, 1, 0.6, 0.05], [box(0.044, 0.085, 0.17, -0.02, 0.07, 0.12), G, 0, 0.6, 0.1], grip, cell(0.11, -0.25)]),
    solids([[box(0.058, 0.082, 0.24, 0, -0.14), S, 0, 0.45, 0.3], [box(0.062, 0.045, 0.17, 0.004, -0.14), W, 1, 0.45, 0.1], [cyl(0.027, 0.027, -0.25, -0.38), L, 0, 0.4, 0.6], [cyl(0.015, 0.015, -0.38, -0.47), G, 0, 0.4, 0.5],
      [box(0.036, 0.05, 0.035, 0.066, -0.17), G, 0, 0.5, 0.2], [box(0.034, 0.09, 0.036, -0.075, -0.33), G, 0, 0.7, 0.1], grip, cell(0.21, -0.19)]),
    solids([[box(0.052, 0.08, 0.38, 0, -0.17), S, 0, 0.45, 0.3], [box(0.056, 0.046, 0.3, 0.004, -0.17), W, 1, 0.45, 0.1], [cyl(0.038, 0.038, -0.36, -0.53), L, 0, 0.4, 0.6], [cyl(0.014, 0.013, -0.53, -1.16), G, 0, 0.4, 0.5], [cyl(0.024, 0.024, -1.10, -1.19), L, 0, 0.4, 0.6],
      [cyl(0.021, 0.021, -0.07, -0.30, 0.092), G, 0, 0.35, 0.4], [cyl(0.03, 0.021, -0.30, -0.37, 0.092), G, 0, 0.35, 0.4], [cyl(0.021, 0.028, -0.02, -0.07, 0.092), G, 0, 0.35, 0.4], [box(0.03, 0.045, 0.05, 0.058, -0.18), G, 0, 0.5, 0.2],
      [box(0.04, 0.095, 0.2, -0.02, 0.10, 0.10), W, 1, 0.5, 0.1], grip, cell(0.12, -0.27)]),
  ];
}
/** The launcher on the shoulder: −z forward, its middle at 0. */
function launcher() {
  const cyl = (r0, r1, len, z, k = 18) => new THREE.CylinderGeometry(r1, r0, len, k).rotateX(-Math.PI / 2).translate(0, 0, z);
  const box = (w, a, d, x, y, z) => new THREE.BoxGeometry(w, a, d).translate(x, y, z);
  return solids([
    [cyl(0.055, 0.055, 1.05, -0.12), '#4a5058', 0, 0.45, 0.35], [cyl(0.055, 0.075, 0.14, -0.70), '#23272c', 0, 0.5, 0.3],
    [cyl(0.095, 0.055, 0.2, 0.48), '#23272c', 0, 0.5, 0.3], [cyl(0.0575, 0.0575, 0.10, -0.42), '#ffffff', 1, 0.45, 0.1], [cyl(0.0575, 0.0575, 0.06, 0.22), '#ffffff', 1, 0.45, 0.1],
    [box(0.045, 0.13, 0.05, 0, -0.10, -0.28), '#23272c', 0, 0.6, 0.1], [box(0.045, 0.11, 0.05, 0, -0.09, 0.02), '#23272c', 0, 0.6, 0.1],
    [box(0.05, 0.075, 0.15, -0.085, 0.045, -0.30), '#2c3138', 0, 0.45, 0.3],
  ]);
}

// ---------------------------------------------------------------- the module

const ease = (a, b, k) => a + (b - a) * k;
const turnTo = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * k; };

export function createPeople(R) {
  const {g, view} = R;
  const root = new THREE.Group();
  root.name = 'squads-people';
  view.scene.add(root);
  const mat = sideMaterial(), glowMat = new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
  const {parts} = model('gunman');
  const make = (geo, n, material = mat) => {
    const im = new THREE.InstancedMesh(geo, material, n);
    im.frustumCulled = false; im.count = 0; im.castShadow = true; im.receiveShadow = true;
    im.setColorAt(0, new THREE.Color(1, 1, 1));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    root.add(im);
    return im;
  };
  const S = {
    torso: make(gather(parts.torso), N), head: make(gather(parts.head), N),
    arms: make(gather(parts.arms, (b, name) => name !== 'graphite' && !ofRifle(b)), N),
    rifle: make(gather(parts.arms, (b, name) => name === 'graphite' || ofRifle(b)), N),
    thigh: make(gather(parts.thigh), N * 2), shin: make(gather(parts.shin), N * 2),
    visor: make(gather(parts.head, () => true, true), N, glowMat),
    tube: make(launcher(), 8), box: make(handCrate(), 8),
    ...Object.fromEntries(weapons().map((w, i) => [['shotgun', 'smg', 'long'][i], make(w, 16)])),
  };
  S.visor.castShadow = S.visor.receiveShadow = false; S.visor.userData.noCast = true;
  for (const [k, im] of Object.entries(S)) im.name = `squads-${k}`;
  /** By the core's code of a man's gun (squads/fire.rs, `Gun`). */
  const GUNS = [S.rifle, S.tube, S.shotgun, S.smg, S.long];

  // One set of joints for everybody: set, read, next.
  const J = {root: new THREE.Object3D(), legs: [], upper: new THREE.Object3D(), head: new THREE.Object3D(), arms: new THREE.Object3D(), tube: new THREE.Object3D(), box: new THREE.Object3D()};
  for (const s of [-1, 1]) {
    const hip = new THREE.Object3D(), knee = new THREE.Object3D();
    hip.position.set(s * 0.105, 0.92, 0); knee.position.set(0, -0.46, 0);
    hip.rotation.order = 'YXZ';
    hip.add(knee); J.root.add(hip); J.legs.push({hip, knee, s});
  }
  J.upper.position.set(0, 0.92, 0); J.head.position.set(0, 0.66, 0); J.arms.position.set(0, 0.5, -0.05);
  J.tube.position.set(0.02, 0.10, 0.08); J.box.position.set(0, 0.16, -0.52);
  J.upper.add(J.head, J.arms, J.box); J.arms.add(J.tube); J.root.add(J.upper);
  const Q = new THREE.Quaternion(), Y = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();

  const seen = new Map(); // "group/man" → how he stands now
  let stamp = 0;
  const list = [];

  function man(key) {
    let m = seen.get(key);
    if (!m) seen.set(key, m = {key, pos: [0, 0, 0], base: new THREE.Quaternion(), baseAt: null, yaw: 0, ph: Math.random() * TAU, amp: 0, kneel: 0, both: 0, bow: 0, aim: 0, pitch: 0, fall: 0, up: 0, sit: 0, gun: 0, carry: 0, run: 0, daze: 0, turn: 0, lean: 0, side: 0, kick: 0, flinch: 0, rnd: Math.random(), stamp: 0, born: g.t});
    return m;
  }

  /**
   * Read the people out of the core's numbers (squads.rs, `squads_array`):
   * [group, man, side, x, y, z, yaw, pitch, pose, hp, speed, gun, flags, down, seat, car].
   */
  function read(a, from, n, stride) {
    const eye = R.game.eyeWorld();
    stamp++; list.length = 0;
    for (let i = 0; i < n; i++) {
      const o = from + i * stride, m = man(a[o] * 64 + a[o + 1]);
      m.fresh = m.stamp !== stamp - 1; m.stamp = stamp;
      m.group = a[o]; m.n = a[o + 1]; m.side = a[o + 2];
      m.pos[0] = a[o + 3]; m.pos[1] = a[o + 4]; m.pos[2] = a[o + 5];
      m.want = a[o + 6]; m.pitchTo = a[o + 7]; m.pose = a[o + 8]; m.hp = a[o + 9]; m.v = a[o + 10]; m.arm = a[o + 11]; m.flags = a[o + 12]; m.downT = a[o + 13]; m.seat = a[o + 14]; m.car = a[o + 15];
      m.d = dist(m.pos, eye);
      if (m.fresh) { m.yaw = m.want; settle(m, 1); m.fall = m.pose === POSE.down ? 1 : 0; }
      list.push(m);
    }
    // Soldiers that another part seats in its vehicles (the law's patrol).
    for (const q of api.guests?.() ?? []) {
      const m = Object.assign(man(q.key), q);
      m.fresh = m.stamp !== stamp - 1; m.stamp = stamp; m.d = dist(m.pos, eye);
      if (m.fresh) settle(m, 1);
      list.push(m);
    }
    if (seen.size > 90) for (const [k, m] of seen) if (m.stamp < stamp - 600) seen.delete(k);
  }

  function settle(m, k) {
    const p = m.pose, fast = Math.min(1, k * 1.5);
    const low = p === POSE.crouch || p === POSE.aimLow || p === POSE.giveUp;
    m.kneel = ease(m.kneel, low ? 1 : 0, k);
    m.both = ease(m.both, p === POSE.giveUp ? 1 : 0, k);
    m.bow = ease(m.bow, p === POSE.crouch ? 1 : 0, k);
    m.aim = ease(m.aim, p === POSE.aim || p === POSE.aimLow ? 1 : p === POSE.gunner ? 1 : p === POSE.run ? 0.28 : 0.12, fast);
    m.pitch = ease(m.pitch, m.pitchTo, fast);
    m.up = ease(m.up, p === POSE.giveUp ? 1 : 0, k);
    m.sit = ease(m.sit, p === POSE.sit ? 1 : 0, k);
    m.gun = ease(m.gun, p === POSE.gunner ? 1 : 0, k);
    m.carry = ease(m.carry, p === POSE.carry ? 1 : 0, k);
    m.daze = ease(m.daze, (m.flags & 16) && p !== POSE.down ? 1 : 0, k);
    const moving = p === POSE.walk || p === POSE.run || p === POSE.carry;
    m.amp = ease(m.amp, moving ? Math.min(1, m.v / 1.2) : 0, k);
    m.run = ease(m.run, moving ? Math.min(1, Math.max(0, (m.v - 2.2) / 2)) : 0, k);
  }

  function pose(m, dt) {
    settle(m, 1 - Math.exp(-dt * 9));
    m.yaw = turnTo(m.yaw, m.want, m.seat >= 0 ? 1 : 1 - Math.exp(-dt * 10));
    m.fall = Math.max(0, Math.min(1, m.fall + (m.pose === POSE.down ? dt * 1.5 : -dt * 2)));
    const stride = 1.45 + 1.35 * m.run;
    m.ph = (m.ph + m.v * dt / stride * TAU) % TAU;
    const e = m.fall * m.fall * (3 - 2 * m.fall);

    // Level with the ground, or with the vehicle he sits in.
    if (m.car >= 0) {
      const c = R.vehicles.cars[m.car];
      if (c) { Q.set(c.q[1], c.q[2], c.q[3], c.q[0]); Y.setFromAxisAngle(UP, m.pose === POSE.gunner ? c.turret[0] : 0); J.root.quaternion.copy(Q).multiply(Y); }
    } else {
      if (!m.baseAt || dist(m.baseAt, m.pos) > 25) { const [x, z] = R.geo.xz(m.pos), q = R.geo.level(x, z, 0); m.base.set(q[1], q[2], q[3], q[0]); m.baseAt = m.pos.slice(); }
      Y.setFromAxisAngle(UP, m.yaw + e * (m.rnd - 0.5) * 1.2);
      J.root.quaternion.copy(m.base).multiply(Y);
      if (e > 0) { Y.setFromAxisAngle(UP.set(1, 0, 0), (m.rnd > 0.42 ? 1 : -1) * e * (Math.PI / 2 - 0.06)); J.root.quaternion.multiply(Y); UP.set(0, 1, 0); }
    }
    // The hips: down on a knee, down on a seat, over the ground when lying.
    const seat = Math.max(m.sit, m.gun), kneel = m.kneel * (1 - e), bob = m.amp * (1 - kneel) * (0.012 + 0.03 * m.run) * Math.sin(m.ph * 2);
    const drop = kneel * 0.43 + 0.05 * m.run * (1 - kneel);
    const p = rel;
    J.root.position.set(p[0], p[1], p[2]);
    Y.copy(J.root.quaternion);
    off.set(0, -drop + bob + (m.car >= 0 ? -0.92 : 0), 0).applyQuaternion(Y);
    if (e > 0) lift.set(0, 0.17 * e, 0).applyQuaternion(m.base); else lift.set(0, 0, 0);
    J.root.position.add(off).add(lift);

    for (const L of J.legs) {
      const a = m.ph + (L.s > 0 ? Math.PI : 0), s = Math.sin(a), c = Math.cos(a), left = L.s < 0;
      const A = m.amp * (0.40 + 0.38 * m.run), K = m.amp * (0.75 + 0.75 * m.run);
      let hip = A * s + 0.10 * m.run + (left ? 0.10 : -0.10) * (1 - m.amp) * m.aim, knee = 0.06 + K * Math.pow(Math.max(0, c), 1.3) + 0.12 * m.amp;
      // Who stands stands on two feet, the weight now on one, now on the other.
      const still = (1 - m.amp) * (1 - e);
      let out = L.s * (0.03 + 0.075 * still);
      hip += (left ? 0.07 : -0.05) * still; knee += (0.05 + 0.05 * Math.sin(g.t * 0.31 + m.rnd * 30 + L.s)) * still;
      // On one knee: the left foot forward, the right knee on the ground. Hands up: both knees.
      const kh = left ? ease(1.42, -0.12, m.both) : -0.12, kk = left ? ease(1.50, 1.55, m.both) : 1.55;
      hip = ease(hip, kh, kneel); knee = ease(knee, kk, kneel); out = ease(out, L.s * -0.10, kneel);
      hip = ease(hip, 1.32, m.sit); knee = ease(knee, 1.05, m.sit); out = ease(out, L.s * -0.12, m.sit);
      hip = ease(hip, 0.34, m.gun); knee = ease(knee, 0.62, m.gun);
      hip = ease(hip, left ? 0.34 : 0.06, e); knee = ease(knee, left ? 0.75 : 0.18, e); out = ease(out, L.s * -0.16, e);
      L.hip.rotation.set(hip, out, 0); L.knee.rotation.x = -knee;
    }
    if (m.flags & 2) m.flinch = 1;
    m.flinch *= Math.exp(-dt * 6); m.kick *= Math.exp(-dt * 16);
    const bow = (0.06 + 0.20 * m.run) * m.amp + 0.50 * m.bow * kneel + 0.05 * m.aim - 0.06 * m.both + 0.42 * m.daze - 0.10 * m.sit - (0.30 * m.flinch + 0.03 * m.kick) * (1 - e);
    // `face`: turned to whom he speaks, radians to the left.
    m.turn = ease(m.turn, m.face ?? 0, 1 - Math.exp(-dt * 5));
    J.upper.rotation.set(-bow * (1 - e), 0.09 * m.amp * Math.sin(m.ph) * (1 - m.aim) + 0.32 * m.turn + 0.2 * m.daze * Math.sin(g.t * 2.7 + m.rnd * 9), 0.12 * m.daze * Math.sin(g.t * 1.9 + m.rnd * 5));
    const slow = Math.sin(g.t * 0.55 + m.rnd * 40) * Math.max(0, 1 - Math.abs(m.turn));
    J.head.rotation.set((bow * 0.7 + m.pitch * 0.4 * m.aim) * (1 - e) - 0.25 * m.up - 0.3 * m.daze, 0.5 * m.daze * Math.sin(g.t * 4.1 + m.rnd * 7) + (1 - m.aim) * 0.45 * slow * (1 - 0.6 * m.amp) * (1 - e) + 0.68 * m.turn, 0);
    const calm = -0.92 + 0.05 * m.amp * Math.sin(m.ph * 2);
    let arms = ease(calm, m.pitch, m.aim) + bow + 0.055 * m.kick;
    arms = ease(arms, -1.05, m.daze); arms = ease(arms, 1.45, m.up); arms = ease(arms, -0.42, m.sit); arms = ease(arms, -0.62, m.carry); arms = ease(arms, -0.18, m.gun);
    J.arms.rotation.set(ease(arms, -0.7, e), 0, 0);
    J.root.updateMatrixWorld(true);
    return e;
  }
  const off = new THREE.Vector3(), lift = new THREE.Vector3();
  let rel = [0, 0, 0];

  function put(im, o, color) {
    if (im.count >= im.instanceMatrix.count) return;
    im.setMatrixAt(im.count, o.matrixWorld);
    im.instanceColor.setXYZ(im.count, color.r, color.g, color.b);
    im.count++;
  }
  function draw(eye, dt) {
    for (const im of Object.values(S)) im.count = 0;
    let near = 0;
    for (const m of list) {
      if (m.d > 620 || S.torso.count >= N) continue;
      rel = sub(m.pos, eye);
      near++;
      const e = pose(m, dt), L = LOOK[m.side > 0.5 ? 1 : 0], hit = (m.flags & 2) !== 0;
      // Near one sees the body jerk; far away the plates flash.
      const c = hit && m.d > 45 ? HIT : L.plate;
      put(S.torso, J.upper, c); put(S.head, J.head, c); put(S.arms, J.arms, c);
      const hands = m.pose !== POSE.giveUp && m.pose !== POSE.sit && m.pose !== POSE.gunner && m.pose !== POSE.carry;
      // Flag 8: his weapon lies beside him (an empty tube stays on his back).
      if (hands && (!(m.flags & 8) || m.arm === 1)) put(GUNS[m.arm ?? 0] ?? S.rifle, m.arm === 1 ? J.tube : J.arms, c);
      if ((m.flags & 4) && m.pose === POSE.carry) put(S.box, J.box, L.plate);
      for (const G of J.legs) { put(S.thigh, G.hip, c); put(S.shin, G.knee, c); }
      tint.copy(L.visor); if (e > 0.6) tint.lerp(DARK, (e - 0.6) / 0.4); else if (m.flags & 1) tint.multiplyScalar(1.5);
      put(S.visor, J.head, tint);
    }
    for (const im of Object.values(S)) { im.visible = im.count > 0; if (im.count) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; } }
    root.visible = near > 0;
  }

  // Nobody walks through them (those who lie are stepped over).
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    let out = null;
    for (const m of list) {
      if (m.car >= 0 || m.pose === POSE.down || m.d > 60) continue;
      const p = f.toLocal(m.pos);
      if (p[0] < x0 - 1 || p[0] > x1 + 1 || p[2] < z0 - 1 || p[2] > z1 + 1) continue;
      const b = g.body.pos;
      if (g.frame === f && Math.hypot(p[0] - b[0], p[2] - b[2]) < 0.55) continue;
      (out ??= []).push({type: 'box', min: [p[0] - 0.24, p[1], p[2] - 0.24], max: [p[0] + 0.24, p[1] + (m.pose === POSE.crouch || m.pose === POSE.giveUp ? 1.2 : 1.8), p[2] + 0.24], id: 'squad'});
    }
    return out;
  });

  /** How one who fell lies (region/folk.mjs): `name` is `<the group's name>/<his number>`. */
  function lying(name) {
    const i = name.lastIndexOf('/'), G = (R.st.squads?.groups ?? []).find((q) => q.id === name.slice(0, i)), m = G && list.find((x) => x.group === G.n && x.n === +name.slice(i + 1));
    if (!m || m.pose !== POSE.down) return null;
    Y.setFromAxisAngle(UP, m.want + (m.rnd - 0.5) * 1.2);
    const z = new THREE.Vector3(0, 0, m.rnd > 0.42 ? 1 : -1).applyQuaternion(Y).applyQuaternion(m.base), y = new THREE.Vector3(0, 1, 0).applyQuaternion(m.base);
    return {feet: m.pos.slice(), to: [z.x, z.y, z.z], up: [y.x, y.y, y.z]};
  }
  /** `guests`: () => people of another part who sit in vehicles: [{key, side, pos, pose, car, seat, face, …}]. */
  const api = {read, draw, list, S, guests: null, lying};
  return api;
}
