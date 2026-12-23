// The shade under a landed ship. A hangar's light is baked without the ship in
// it, so the ship would hang over a bright floor; here the hull itself is
// measured once from below and the share of the sky it hides from every spot
// of the pad is kept as a small picture under the gear.
import * as THREE from 'three';
import {GEAR_Y} from '../ship.mjs';

const X = 9, Z = 13, STEP = 0.4;

/** The lowest solid over every cell of the pad, m over the gear's feet. */
function underside(ship, nx, nz) {
  const low = new Float32Array(nx * nz).fill(1e9);
  ship.group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(ship.group.matrixWorld).invert();
  const m = new THREE.Matrix4(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const put = (i, j, y) => { if (i >= 0 && j >= 0 && i < nx && j < nz && y > 0 && y < low[j * nx + i]) low[j * nx + i] = y; };
  ship.group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.name.startsWith('kit:') || o.material.transparent || !o.geometry.attributes.position) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const p = o.geometry.attributes.position, ix = o.geometry.index;
    for (let k = 0, n = ix ? ix.count : p.count; k + 2 < n; k += 3) {
      for (let q = 0; q < 3; q++) v[q].fromBufferAttribute(p, ix ? ix.getX(k + q) : k + q).applyMatrix4(m);
      const u = v.map((a) => [(a.x + X) / STEP, (a.z + Z) / STEP, a.y - GEAR_Y]);
      for (const a of u) put(Math.floor(a[0]), Math.floor(a[1]), a[2]);
      const d = (u[1][0] - u[0][0]) * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * (u[1][1] - u[0][1]);
      if (Math.abs(d) < 1e-6) continue;
      const i0 = Math.max(0, Math.floor(Math.min(u[0][0], u[1][0], u[2][0]))), i1 = Math.min(nx - 1, Math.max(u[0][0], u[1][0], u[2][0]));
      const j0 = Math.max(0, Math.floor(Math.min(u[0][1], u[1][1], u[2][1]))), j1 = Math.min(nz - 1, Math.max(u[0][1], u[1][1], u[2][1]));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i + 0.5 - u[0][0], z = j + 0.5 - u[0][1];
        const b = (x * (u[2][1] - u[0][1]) - (u[2][0] - u[0][0]) * z) / d, c = ((u[1][0] - u[0][0]) * z - x * (u[1][1] - u[0][1])) / d;
        if (b >= 0 && c >= 0 && b + c <= 1) put(i, j, u[0][2] + b * (u[1][2] - u[0][2]) + c * (u[2][2] - u[0][2]));
      }
    }
  });
  return low;
}

export function shipContact(ship) {
  const nx = Math.round(2 * X / STEP), nz = Math.round(2 * Z / STEP);
  const low = underside(ship, nx, nz);
  const data = new Uint8Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    // The form factor of every cell of the hull seen from this spot of the floor.
    let s = 0;
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const y = low[b * nx + a];
      if (y > 50) continue;
      const h = Math.max(y, 0.25), r2 = ((a - i) ** 2 + (b - j) ** 2) * STEP * STEP;
      s += h * h * STEP * STEP / (Math.PI * (h * h + r2) ** 2);
    }
    const edge = Math.min(1, Math.min(i, nx - 1 - i, j, nz - 1 - j) / 4);
    data[(j * nx + i) * 4 + 3] = Math.round(255 * 0.82 * Math.min(1, s) * edge);
  }
  const tex = new THREE.DataTexture(data, nx, nz);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(2 * X, 2 * Z).rotateX(-Math.PI / 2);
  // Row 0 of the picture is z = −Z, the plane's v runs the other way.
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - uv.getY(k));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}));
  mesh.name = 'ship-contact';
  mesh.position.y = GEAR_Y + 0.045;
  mesh.userData.noCast = true;
  mesh.userData.lodFar = 300;
  mesh.visible = false;
  ship.group.add(mesh);
  return {
    /** Only on the ground: in flight there is no floor to darken. */
    set(landed) { if (!landed) mesh.visible = false; },
  };
}
