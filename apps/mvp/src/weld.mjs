// The arc in the welding booth of the works «Север» (models/make_fitters.py
// builds the booth and its arm): a hard blue point, what it throws on the orange
// film, on the back of the booth and on the floor before the gap, and the sparks
// that fall from it. The numbers are in models/fitters.json (`weld`).
//
//   buildWeld(group) → {group, update(dt, eye)}
//
// It is no lamp of the page's pool (ADR 0057): sheets of light laid over what the
// bake has already drawn. The point itself shivers, the large sheets hardly do:
// nobody has to look at a flashing wall.
import * as THREE from 'three';
import PLAN from '../models/fitters.json';
import {cached} from './places.mjs';

const {tip: TIP, gap: GAP} = PLAN.weld, [BX0, , BZ0, BX1, HIGH, BZ1] = PLAN.bodies.fit_booth;
const LIGHT = {transparent: true, depthWrite: false, blending: THREE.AdditiveBlending};
/** From here on the booth is a small orange box: its light is in the bake. */
const FAR = 48;
/** One round: the seams of a frame, seconds from and to, then the part is changed. */
const SEAMS = [[0.4, 2.6], [3.1, 4.7], [5.2, 8.1], [8.5, 9.6]], ROUND = 14;
const SPARKS = 44, LIFE = 0.75;

/** A soft round spot: how the light of a point falls off on a sheet. */
function spot() {
  const n = 64, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + 0.5) / n * 2 - 1, y = (Math.floor(i / n) + 0.5) / n * 2 - 1, r2 = x * x + y * y, k = Math.max(0, 1 - Math.sqrt(r2)) / (1 + 7 * r2);
    d.set([255 * k, 255 * k, 255 * k, 255], i * 4);
  }
  const t = new THREE.DataTexture(d, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** A number between 0 and 1 that belongs to i. */
const dice = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

export function buildWeld(parent) {
  const group = new THREE.Group();
  group.name = 'weld';
  parent.add(group);
  const map = cached('tex:weld', spot);
  /** Flat pieces with corners in the metres of the place; the light's middle is `c`, it reaches `r`. */
  const sheet = (name, color, quads) => {
    const p = [], uv = [], ix = [];
    for (const {at, c, r} of quads) {
      const o = p.length / 3, flat = [0, 1, 2].filter((i) => Math.abs(at[0][i] - at[2][i]) > 1e-6);
      for (const q of at) { p.push(...q); uv.push(...flat.map((i) => 0.5 + (q[i] - c[i]) / r / 2)); }
      ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const m = new THREE.Mesh(g, cached(`mat:weld-${name}`, () => new THREE.MeshBasicMaterial({...LIGHT, map, color: new THREE.Color(...color), side: THREE.DoubleSide})));
    m.userData.noCast = true;
    m.renderOrder = 3;
    group.add(m);
    return m;
  };
  const [x, y, z] = TIP, p = 0.12, lo = 0.24, hi = HIGH - 0.45, front = BZ1 - 0.036, west = BX0 + 0.036, back = BZ0 + 0.105;
  const wall = (x0, x1, zz) => [[x0, lo, zz], [x1, lo, zz], [x1, hi, zz], [x0, hi, zz]];
  const film = sheet('film', [1.5, 0.42, 0.05], [
    {at: wall(BX0 + p, GAP[0], front), c: [x, y, front], r: 2.3},
    {at: wall(GAP[1], BX1 - p, front), c: [x, y, front], r: 2.3},
    {at: [[west, lo, BZ0 + p], [west, lo, BZ1 - p], [west, hi, BZ1 - p], [west, hi, BZ0 + p]], c: [west, y, z], r: 2.6},
  ]);
  const inside = sheet('inside', [0.30, 0.46, 0.62], [
    {at: wall(BX0 + p, BX1 - p, back), c: [x, y, back], r: 2.4},
    {at: [[GAP[0] - 0.35, 0.014, BZ1 - 1.2], [GAP[1] + 0.35, 0.014, BZ1 - 1.2], [GAP[1] + 0.35, 0.014, BZ1 + 1.9], [GAP[0] - 0.35, 0.014, BZ1 + 1.9]], c: [x, 0, BZ1 - 0.3], r: 2.2},
  ]);
  // The point: two sheets across each other, bright from every side.
  const cross = (s) => [{at: [[x - s, y - s, z], [x + s, y - s, z], [x + s, y + s, z], [x - s, y + s, z]], c: TIP, r: s}, {at: [[x, y - s, z - s], [x, y - s, z + s], [x, y + s, z + s], [x, y + s, z - s]], c: TIP, r: s}];
  const halo = sheet('halo', [0.85, 1.35, 2.2], cross(0.42)), core = sheet('core', [7, 8.5, 10], cross(0.085));

  // Sparks: each has its own throw, they start again by turns.
  const pos = new Float32Array(SPARKS * 3), col = new Float32Array(SPARKS * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.Points(geo, cached('mat:weld-sparks', () => new THREE.PointsMaterial({...LIGHT, vertexColors: true, size: 0.016, sizeAttenuation: true})));
  sparks.frustumCulled = false;
  sparks.userData.noCast = true;
  sparks.renderOrder = 3;
  group.add(sparks);

  let t = 0, warm = 0;
  const update = (dt, eye) => {
    group.visible = !eye || Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) < FAR;
    if (!group.visible) return;
    t += dt;
    const q = t % ROUND, on = SEAMS.some(([a, b]) => q > a && q < b) ? 1 : 0;
    // The film and the walls answer a little late, so that a seam begins and ends without a jolt.
    warm += (on - warm) * Math.min(1, dt * 9);
    const shiver = 0.72 + 0.28 * dice(Math.floor(t * 21)), slow = 0.94 + 0.06 * Math.sin(t * 5.3);
    core.material.opacity = on * shiver;
    halo.material.opacity = warm * (0.62 + 0.38 * shiver);
    film.material.opacity = warm * slow;
    inside.material.opacity = warm * slow;
    for (let i = 0; i < SPARKS; i++) {
      const u = t / LIFE + i / SPARKS, n = Math.floor(u), age = u - n, born = (t - age * LIFE) % ROUND;
      const lit = SEAMS.some(([a, b]) => born > a && born < b), a = dice(i * 7 + n * 13) * Math.PI * 2, v = 0.35 + 0.9 * dice(i * 3 + n * 29), s = age * LIFE;
      pos[i * 3] = x + Math.cos(a) * v * s; pos[i * 3 + 1] = Math.max(0.02, y + (0.5 + 1.1 * dice(i + n * 17)) * s - 4.9 * s * s); pos[i * 3 + 2] = z + Math.sin(a) * v * s;
      const k = lit ? (1 - age) ** 1.5 * 3.2 : 0;
      col[i * 3] = k; col[i * 3 + 1] = k * (0.62 - 0.3 * age); col[i * 3 + 2] = k * (0.30 - 0.28 * age);
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  };
  return {group, update};
}
