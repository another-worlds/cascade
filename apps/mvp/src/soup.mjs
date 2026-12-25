// Simple solids gathered into one mesh: what stands along the line of the
// trains (showcase stage 10) is hundreds of boxes, tubes and lit plates, and a
// chunk of the line has to be one draw call of each material. The colour is a
// vertex's own; for lamps it may be brighter than white.
import * as THREE from 'three';

export const mad = (p, ...l) => { const o = p.slice(); for (let i = 0; i < l.length; i += 2) for (let a = 0; a < 3; a++) o[a] += l[i][a] * l[i + 1]; return o; };
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

export class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.i = []; this.col = null; }
  /** The colour of what follows: 0xrrggbb and how bright. */
  tint(hex, k = 1) { const c = new THREE.Color(hex); this.col = [c.r * k, c.g * k, c.b * k]; return this; }
  /** Four points, counter-clockwise from the side that is seen; uv: [u0, v0, u1, v1] of a to c. */
  quad(a, b, c, d, uv = null, normal = null) {
    const n = normal ?? norm(cross(sub(b, a), sub(d, a))), o = this.p.length / 3;
    for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(...n); if (this.col) this.c.push(...this.col); }
    if (uv) this.uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** A box: its middle, three unit axes (right-handed), three half sizes. */
  box(c, X, Y, Z, hx, hy, hz) {
    const at = (x, y, z) => mad(c, X, x * hx, Y, y * hy, Z, z * hz);
    this.quad(at(1, -1, 1), at(1, -1, -1), at(1, 1, -1), at(1, 1, 1));
    this.quad(at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1));
    this.quad(at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1));
    this.quad(at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1));
    this.quad(at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1));
    this.quad(at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1));
  }
  /** A bar from a to b with its half width and half height; `up` keeps it level. */
  bar(a, b, hw, hh, up = [0, 1, 0]) {
    const Z = norm(sub(b, a)), X = norm(cross(Math.abs(Z[1]) > 0.95 ? [1, 0, 0] : up, Z)), Y = cross(Z, X);
    this.box([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], X, Y, Z, hw, hh, Math.hypot(...sub(b, a)) / 2);
  }
  /** A round bar without its ends. */
  tube(a, b, r, m = 8) {
    const Z = norm(sub(b, a)), X = norm(cross(Math.abs(Z[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], Z)), Y = cross(Z, X), o = this.p.length / 3;
    for (let i = 0; i <= m; i++) {
      const t = i / m * Math.PI * 2, n = mad(mad([0, 0, 0], X, Math.cos(t)), Y, Math.sin(t));
      for (const e of [a, b]) { this.p.push(...mad(e, n, r)); this.n.push(...n); if (this.col) this.c.push(...this.col); }
      if (i < m) { const k = o + i * 2; this.i.push(k, k + 2, k + 3, k, k + 3, k + 1); }
    }
  }
  mesh(mat, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.userData.keep = true;
    return m;
  }
}
