// Small geometry helpers of the cockpit's modules: painted boxes and
// cylinders gathered into one mesh with vertex colours (one draw call).
import * as THREE from 'three';

/** Gathers painted pieces; `build()` gives one BufferGeometry with colours. */
export function painter() {
  const pos = [], nor = [], col = [];
  const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  function add(geo, color, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...rot)), new THREE.Vector3(...scale));
    g.applyMatrix4(m);
    c.set(color);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    return api;
  }
  const api = {
    add,
    box: (color, size, at, rot) => add(new THREE.BoxGeometry(...size), color, at, rot),
    /** A box with its long edges cut (a clean chamfer catches the light). */
    slab(color, [w, h, d], at, rot, cut = Math.min(w, h) * 0.18) {
      const s = new THREE.Shape();
      const x = w / 2, y = h / 2;
      s.moveTo(-x + cut, -y); s.lineTo(x - cut, -y); s.lineTo(x, -y + cut); s.lineTo(x, y - cut);
      s.lineTo(x - cut, y); s.lineTo(-x + cut, y); s.lineTo(-x, y - cut); s.lineTo(-x, -y + cut); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: false});
      g.translate(0, 0, -d / 2); g.computeVertexNormals();
      return add(g, color, at, rot);
    },
    cyl: (color, r0, r1, len, at, rot, n = 20) => add(new THREE.CylinderGeometry(r0, r1, len, n), color, at, rot),
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeBoundingSphere();
      return g;
    },
  };
  return api;
}
