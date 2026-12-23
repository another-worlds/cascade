// The robe of «Тишина» on the player's own arms: the suit's cloth and plates
// (hands/model.mjs) take the convicts' orange while the core says `robe`, and
// their own colours again with the suit.
import * as THREE from 'three';

/** The suit's paint → the robe's: cloth, plates, cuff. */
const DYE = [[0x59636e, 0xb8602a], [0x6a747f, 0x3a4047], [0x363d45, 0x4b2c17]].map((p) => p.map((c) => new THREE.Color(c)));

export function createRobe(R) {
  let on = false, arms = null;
  /** The vertices of both arms that change: found once, the arms are built by then. */
  function find() {
    const out = [];
    R.view.scene.traverse((o) => {
      if (!o.name.startsWith('arm:') || !o.geometry?.attributes.color) return;
      const at = o.geometry.attributes.color;
      if (out.some((a) => a.at === at)) return;
      const rows = DYE.map(([from, to]) => { const list = []; for (let i = 0; i < at.count; i++) if (Math.abs(at.getX(i) - from.r) + Math.abs(at.getY(i) - from.g) + Math.abs(at.getZ(i) - from.b) < 2e-3) list.push(i); return {from, to, list}; });
      out.push({at, rows});
    });
    return out;
  }
  return {
    get on() { return on; },
    step(robe) {
      if (robe === on) return;
      if (!arms?.length) arms = find();
      if (!arms.length) return;
      on = robe;
      for (const {at, rows} of arms) {
        for (const {from, to, list} of rows) { const c = on ? to : from; for (const i of list) at.setXYZ(i, c.r, c.g, c.b); }
        at.needsUpdate = true;
      }
    },
  };
}
