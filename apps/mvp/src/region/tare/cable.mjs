// The cable from a rack of batteries to the charging socket of a vehicle: it
// is there while the current runs (region/tare.mjs).
import * as THREE from 'three';
import {add, sub, qrot, qunrot, clamp} from '../../game/math.mjs';

export function createCable(scene) {
  // A first shape, so that the card knows it before the first frame.
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0.1, 0)), 2, 0.01, 6), new THREE.MeshStandardMaterial({color: 0x23282d, roughness: 0.6}));
  mesh.name = 'tare:cable'; mesh.visible = false; mesh.frustumCulled = false; mesh.userData.keep = true;
  scene.add(mesh);
  let on = null, from = null;
  /** The way of the cable in the vehicle's own metres, from the rack's socket `l`. */
  function way(c, l) {
    const A = c.m?.anchors?.charge, w = (c.def.wid ?? 2) / 2, L = (c.def.len ?? 4) / 2;
    if (A && l[0] * A[0] > 0) {
      // The same side: a loop that hangs outside the flank.
      const s = Math.sign(A[0]), low = Math.min(l[1], A[1]) - 0.2 - Math.min(0.35, Math.abs(l[2] - A[2]) * 0.12), out = Math.max(Math.abs(l[0]), Math.abs(A[0])) + 0.12;
      return [l, [l[0] + s * 0.1, l[1] - 0.05, l[2]], [s * out, low, (l[2] + A[2]) / 2], [A[0] + s * 0.12, A[1] - 0.04, A[2]], A];
    }
    if (A && Math.abs(l[0]) < w + 0.3 && l[1] > 1.1) {
      // It rides in the bed with its door to the other side: over the load.
      const top = l[1] + 0.34, s = Math.sign(A[0]);
      return [l, [l[0] * 1.08, l[1] + 0.12, l[2]], [l[0] * 0.7, top, l[2] + (A[2] - l[2]) * 0.25], [A[0] * 0.6, top, A[2]], [A[0] + s * 0.14, A[1] + 0.12, A[2]], A];
    }
    // On the ground on the far side: to the nearest point of the flank.
    const end = Math.abs(l[0]) / w > Math.abs(l[2]) / L ? [Math.sign(l[0]) * w, 0.75, clamp(l[2], -L * 0.7, L * 0.7)] : [clamp(l[0], -w * 0.7, w * 0.7), 0.75, Math.sign(l[2]) * L];
    return [l, [(l[0] + end[0]) / 2, (l[1] + end[1]) / 2 - 0.3, (l[2] + end[2]) / 2], end];
  }
  return {
    /** `want`: {from — system point, car — the drawn vehicle}, or nothing. */
    step(want) {
      if (!want?.car) { on = null; return; }
      if (on === want.car.id) return;
      on = want.car.id; from = want.from;
      const c = want.car, pts = way(c, qunrot(c.q, sub(from, c.pos))).map((p) => new THREE.Vector3(...sub(add(c.pos, qrot(c.q, p)), from)));
      mesh.geometry.dispose();
      mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 44, 0.014, 8);
    },
    draw(eye) { mesh.visible = !!on; if (on) mesh.position.set(from[0] - eye[0], from[1] - eye[1], from[2] - eye[2]); },
  };
}
