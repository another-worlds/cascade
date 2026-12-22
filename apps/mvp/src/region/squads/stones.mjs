// The stones of the ambush places (data/mvp-squads.json, `sites`): the same
// boxes that stop bullets, wheels and people in the core, as grey boulders;
// small ones lie round them for the eye only.
import * as THREE from 'three';
import {sub} from '../../game/math.mjs';
import {std} from '../../places.mjs';

/** A boulder that fills a unit box: x and z −0.5 … 0.5, its top at 1, a third sunk under 0. */
function boulder(seed) {
  const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, v = new THREE.Vector3();
  let s = seed * 7919 + 131;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const cuts = Array.from({length: 15}, () => ({n: new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.6 - 0.8, rnd() * 2 - 1).normalize(), d: 0.68 + rnd() * 0.24}));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // Squarer than a ball, so that it fills its box.
    const m = Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
    v.multiplyScalar(1 + 0.32 * (1 / m - 1));
    for (const c of cuts) { const over = v.dot(c.n) - c.d; if (over > 0) v.addScaledVector(c.n, -over * 0.9); }
    v.multiplyScalar(1 + 0.022 * Math.sin(v.x * 9 + seed) * Math.cos(v.z * 11 - v.y * 7));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeBoundingBox();
  const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3());
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (p.getX(i) - c.x) / d.x, (p.getY(i) - b.min.y) / d.y * 1.33 - 0.33, (p.getZ(i) - c.z) / d.z);
  g.computeVertexNormals();
  return g;
}

export function createStones(R) {
  const {view, data} = R, sites = [];
  const shapes = [1, 2, 3].map(boulder), mat = std('moonstone', 0xb4b2ae, 0.95, 0);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), C = new THREE.Color();
  for (const s of data.squads?.sites ?? []) {
    let k = Math.round(Math.abs(s.at) * 10) + 17;
    const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
    const mid = s.rocks.reduce((a, r) => [a[0] + r[0] / s.rocks.length, a[1] + r[1] / s.rocks.length], [0, 0]);
    const origin = R.geo.point(mid[0], mid[1]), [e, u, w] = R.geo.axes(mid[0], mid[1]), q = R.geo.level(mid[0], mid[1], 0);
    const group = new THREE.Group();
    group.name = `stones-${s.id}`; group.visible = false; group.quaternion.set(q[1], q[2], q[3], q[0]);
    const local = (x, z) => { const d = sub(R.geo.point(x, z), origin); return [d[0] * e[0] + d[1] * e[1] + d[2] * e[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * w[0] + d[1] * w[1] + d[2] * w[2]]; };
    const lists = shapes.map(() => []);
    s.rocks.forEach((r, i) => lists[i % 3].push({p: local(r[0], r[1]), s: [r[2], r[4], r[3]], yaw: (Math.floor(rnd() * 2)) * Math.PI, k: 0.86 + 0.2 * rnd()}));
    // Chips round every boulder.
    for (const r of s.rocks) {
      for (let j = 0; j < 5; j++) {
        const a = rnd() * 6.28, d = Math.max(r[2], r[3]) * (0.55 + 0.75 * rnd()), h = 0.08 + 0.26 * rnd() ** 2;
        lists[Math.floor(rnd() * 3)].push({p: local(r[0] + Math.cos(a) * d, r[1] + Math.sin(a) * d), s: [h * (1.3 + rnd()), h, h * (1.2 + rnd())], yaw: rnd() * 6.28, k: 0.75 + 0.3 * rnd()});
      }
    }
    lists.forEach((list, n) => {
      const im = new THREE.InstancedMesh(shapes[n], mat, list.length);
      list.forEach((o, i) => {
        M.compose(P.set(...o.p), Q.setFromEuler(E.set(0, o.yaw, 0)), Sc.set(...o.s));
        im.setMatrixAt(i, M); im.setColorAt(i, C.setScalar(o.k));
      });
      im.computeBoundingSphere(); im.name = `stones-${s.id}-${n}`; im.castShadow = im.receiveShadow = true;
      group.add(im);
    });
    view.scene.add(group);
    sites.push({id: s.id, mid, origin, group, r: 90, boxes: s.rocks.map((r) => { const p = local(r[0], r[1]); return {p, h: [r[2] / 2, r[4], r[3] / 2]}; }), q});
  }
  // The body walks round them.
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    let out = null;
    for (const s of sites) {
      if (!s.group.visible || s.d > 160) continue;
      const o = f.toLocal(s.origin), cx = (x0 + x1) / 2 - o[0], cz = (z0 + z1) / 2 - o[2], r = Math.hypot(x1 - x0, z1 - z0) / 2 + 5;
      if (Math.hypot(cx, cz) > s.r + r) continue;
      for (const b of s.boxes) {
        if (Math.abs(b.p[0] - cx) > r || Math.abs(b.p[2] - cz) > r) continue;
        // Both frames are level here: they differ by a hair.
        (out ??= []).push({type: 'box', min: [o[0] + b.p[0] - b.h[0], o[1] + b.p[1] - 0.6, o[2] + b.p[2] - b.h[2]], max: [o[0] + b.p[0] + b.h[0], o[1] + b.p[1] + b.h[1], o[2] + b.p[2] + b.h[2]], id: `rock:${s.id}`});
      }
    }
    return out;
  });
  return {
    sites,
    draw(eye) {
      for (const s of sites) {
        const p = sub(s.origin, eye);
        s.d = Math.hypot(...p);
        s.group.visible = s.d < 3200;
        if (s.group.visible) s.group.position.set(p[0], p[1], p[2]);
      }
    },
  };
}
