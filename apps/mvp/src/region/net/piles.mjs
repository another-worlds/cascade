// The goods that stand in piles on the floors and yards of the places are the
// same containers as on the trucks, the belts and in the beam (crates.mjs):
// one set of draws for the place round the eyes, hung into its group. Full
// bodies a room's length away, the plain copies with their names further on.
import * as THREE from 'three';
import {containers, FAR, H} from './crates.mjs';
import {isPile, STEP} from './pile.mjs';

/** Full bodies up to here, m; beyond this the place shows no piles at all. */
const FULL = 16, SEEN = 900;

export function createPiles(R) {
  const {view} = R, sites = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), One = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  for (const [place, P] of Object.entries(R.places)) {
    const list = [];
    for (const s of P.solids ?? []) if (isPile(s) && R.data.goods[s.good] && !s.hidden) {
      const x = (s.min[0] + s.max[0]) / 2, z = (s.min[2] + s.max[2]) / 2;
      // Set down by a loader, not drawn with a ruler: a side of its own each, a hair out of line.
      for (let i = 0; i < (s.n ?? 1); i++) { const k = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + i * 37.719)) * 43758.5453 % 1; list.push({p: [x + (k - 0.5) * 0.03, s.min[1] + i * STEP + H, z + ((k * 7) % 1 - 0.5) * 0.03], yaw: Math.floor(k * 4) * Math.PI / 2 + ((k * 13) % 1 - 0.5) * 0.02, good: s.good}); }
    }
    if (list.length) sites.push({place, f: R.frameOf(place), list});
  }
  const stock = containers(R.data.goods, Math.max(1, ...sites.map((s) => s.list.length)), 'piles');
  let now = null, seen = null;
  return {
    sites,
    draw(eye) {
      let best = null, d = SEEN;
      for (const s of sites) { const o = s.f.origin, q = Math.hypot(o[0] - eye[0], o[1] - eye[1], o[2] - eye[2]); if (q < d) { d = q; best = s; } }
      if (best !== now) { now = best; seen = null; stock.group.removeFromParent(); if (now) view.built[now.place].group.add(stock.group); }
      if (!now) return;
      const e = now.f.toLocal(eye);
      // They stand still: which of them are full is asked again after a step.
      if (seen && Math.hypot(e[0] - seen[0], e[1] - seen[1], e[2] - seen[2]) < 0.8) return;
      seen = e;
      stock.begin();
      for (const c of now.list) {
        const q = Math.hypot(c.p[0] - e[0], c.p[1] - e[1], c.p[2] - e[2]);
        stock.add(M.compose(at.set(...c.p), Q.setFromAxisAngle(UP, c.yaw), One), c.good, q > FULL, q < FAR);
      }
      stock.end();
    },
  };
}
