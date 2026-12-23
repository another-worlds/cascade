// The cable from a rack of batteries to the flank of a vehicle: it is there
// while the current runs (region/tare.mjs).
import * as THREE from 'three';
import {add, sub, dist, mad, qrot, qunrot, clamp} from '../../game/math.mjs';

export function createCable(scene) {
  // A first shape, so that the card knows it before the first frame.
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.1, 0)), 2, 0.01, 6), new THREE.MeshStandardMaterial({color: 0x23282d, roughness: 0.6}));
  mesh.name = 'tare:cable'; mesh.visible = false; mesh.frustumCulled = false; mesh.userData.keep = true;
  scene.add(mesh);
  let on = null, from = null;
  return {
    /** `want`: {from — system point, car — the drawn vehicle}, or nothing. */
    step(want) {
      if (!want?.car) { on = null; return; }
      if (on === want.car.id) return;
      on = want.car.id; from = want.from;
      // To the nearest point of the vehicle's flank, at the height of its battery.
      const c = want.car, l = qunrot(c.q, sub(from, c.pos)), w = (c.def.wid ?? 2) / 2, L = (c.def.len ?? 4) / 2;
      const end = Math.abs(l[0]) / w > Math.abs(l[2]) / L ? [Math.sign(l[0]) * w, 0.75, clamp(l[2], -L * 0.7, L * 0.7)] : [clamp(l[0], -w * 0.7, w * 0.7), 0.75, Math.sign(l[2]) * L];
      const to = add(c.pos, qrot(c.q, end)), up = qrot(c.q, [0, 1, 0]), V = (p) => new THREE.Vector3(...sub(p, from));
      const mid = mad(add(from, sub(to, from).map((x) => x / 2)), up, -Math.min(0.55, dist(from, to) * 0.22));
      mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(from), V(mid), V(to)]), 28, 0.014, 8);
    },
    draw(eye) { mesh.visible = !!on; if (on) mesh.position.set(from[0] - eye[0], from[1] - eye[1], from[2] - eye[2]); },
  };
}
