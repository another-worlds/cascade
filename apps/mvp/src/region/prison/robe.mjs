// The robe of «Тишина» on the player's own arms: the suit's cloth, plates and
// gloves (hands/model.mjs, the wristband's arm in wrist/model.mjs) take the
// convicts' colours while the core says `robe`, and their own again with the
// suit. The pale work gloves are seen in the dark of the old working.
import * as THREE from 'three';

const C = (c) => new THREE.Color(c);
/** The suit's paint → the robe's: cloth, plates, cuff. */
const DYE = [[0x59636e, 0xb8602a], [0x6a747f, 0x3a4047], [0x363d45, 0x4b2c17]].map((p) => p.map(C));
/** The glove is painted from its back to its palm: both ends of the two gradients. */
const GLOVE = [[0x2b3037, 0x3a424b], [0x8d816c, 0x5d5547]].map((p) => p.map(C));
/** The wristband's arm: its materials by their colour. */
const BAND = [[0x4b535c, 0xa9561f], [0x23272d, 0x7f7461]];

export function createRobe(R) {
  let on = false, arms = null, band = null;
  /** The vertices of both arms that change: found once, the arms are built by then. */
  function find() {
    const out = [], mats = new Map();
    R.view.scene.traverse((o) => {
      const h = o.isMesh && o.material?.color ? o.material.color.getHex() : -1, b = BAND.find((p) => p[0] === h);
      if (b && o.frustumCulled === false && !mats.has(o.material)) mats.set(o.material, b);
      if (!o.name.startsWith('arm:') || !o.geometry?.attributes.color) return;
      const at = o.geometry.attributes.color;
      if (out.some((a) => a.at === at)) return;
      const list = [], [[a0, a1], [b0, b1]] = GLOVE, d = [a1.r - a0.r, a1.g - a0.g, a1.b - a0.b], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      for (let i = 0; i < at.count; i++) {
        const r = at.getX(i), g = at.getY(i), b = at.getZ(i), q = DYE.find(([from]) => Math.abs(r - from.r) + Math.abs(g - from.g) + Math.abs(b - from.b) < 1e-4);
        if (q) { list.push([i, q[1].r, q[1].g, q[1].b, r, g, b]); continue; }
        const t = ((r - a0.r) * d[0] + (g - a0.g) * d[1] + (b - a0.b) * d[2]) / l;
        if (t < -0.02 || t > 1.02 || Math.abs(a0.r + d[0] * t - r) + Math.abs(a0.g + d[1] * t - g) + Math.abs(a0.b + d[2] * t - b) > 1e-3) continue;
        list.push([i, b0.r + (b1.r - b0.r) * t, b0.g + (b1.g - b0.g) * t, b0.b + (b1.b - b0.b) * t, r, g, b]);
      }
      out.push({at, list});
    });
    band = [...mats];
    return out;
  }
  return {
    get on() { return on; },
    /** For checks: how much of the arms takes the dye. */
    get found() { return {arms: arms?.map((a) => a.list.length) ?? [], band: band?.length ?? 0}; },
    step(robe) {
      if (robe === on) return;
      if (!arms?.length) arms = find();
      if (!arms.length) return;
      on = robe;
      const k = on ? 1 : 4;
      for (const {at, list} of arms) { for (const v of list) at.setXYZ(v[0], v[k], v[k + 1], v[k + 2]); at.needsUpdate = true; }
      for (const [m, [own, dyed]] of band) m.color.setHex(on ? dyed : own);
    },
  };
}
