// The shared Shape with few triangles, for what stands in the district by the
// dozen (crates, the docks' arms): a box with cut edges has 44 instead of 300.
// The normals of a cut run from face to face, so it shines as a round edge.
import * as THREE from 'three';
import {Shape} from '../machine.mjs';

const S = [-1, 1];

/** A box round the origin with its edges cut by `r`. */
function cut(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [];
  // A corner has three points, one on each of its faces: [the corner's signs, the face].
  const point = ([s, f]) => s.map((q, i) => q * (i === f ? H[i] : H[i] - r));
  const tri = (a, b, c) => {
    const [A, B, C] = [a, b, c].map(point), u = B.map((v, i) => v - A[i]), v = C.map((x, i) => x - A[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = n.reduce((q, x, i) => q + x * (A[i] + B[i] + C[i]), 0) > 0;
    for (const p of out ? [a, b, c] : [a, c, b]) { pos.push(...point(p)); nor.push(...p[0].map((q, i) => (i === p[1] ? q : 0))); }
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  const corner = (i, x, j, y, k, z) => { const s = [0, 0, 0]; s[i] = x; s[j] = y; s[k] = z; return s; };
  for (let f = 0; f < 3; f++) {
    const a = (f + 1) % 3, b = (f + 2) % 3;
    for (const q of S) { const c = (x, y) => [corner(f, q, a, x, b, y), f]; quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)); }
    // The four edges along this axis.
    for (const x of S) for (const y of S) { const c = (z, face) => [corner(f, z, a, x, b, y), face]; quad(c(-1, a), c(1, a), c(1, b), c(-1, b)); }
  }
  for (const x of S) for (const y of S) for (const z of S) tri([[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export class Lean extends Shape {
  box(kind, color, c, s, r = 0.012, rot = null) {
    const rr = Math.min(r, Math.min(...s) * 0.45);
    return this.put(kind, color, rr > 0.0045 ? cut(...s, rr) : new THREE.BoxGeometry(...s), c, rot);
  }
  cyl(kind, color, c, r, h, axis = 'y', o = {}) {
    const seg = o.seg ?? Math.max(10, Math.min(20, Math.round(8 + r * 36)));
    return super.cyl(kind, color, c, r, h, axis, {...o, seg});
  }
}
