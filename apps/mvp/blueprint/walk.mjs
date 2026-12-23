// Walking by the drawing's own boxes: the hall's solids and the ship's
// colliders (src/ship.mjs). A step up of a stair is taken, a wall stops, a
// floor is whatever box lies under the feet; so the trap, the hold, the ladder
// to the cabin work as they are drawn.
import {SHIP} from './hangar.mjs';

const R = 0.26, TALL = 1.72, STEP = 0.34, EYE = 1.68;
/** The ship's boxes in the hall: turned with its nose to the gate, 3.5 m over the floor. */
const inHall = (c) => ({lo: [SHIP.at[0] - c.max[0], (c.type === 'floor' ? c.y : c.min[1]) + 3.5, SHIP.at[1] - c.max[c.type === 'floor' ? 1 : 2]], hi: [SHIP.at[0] - c.min[0], (c.type === 'floor' ? c.y : c.max[1]) + 3.5, SHIP.at[1] - c.min[c.type === 'floor' ? 1 : 2]], floor: c.type === 'floor'});

export function createWalk({S, ship, more = []}) {
  const hall = [];
  for (const o of S.ops) if (o[0] === 'box') { const [, a, b, m] = o, lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i])); if (hi[1] > 0.4 && lo[1] < TALL && !m.startsWith('mark_') && Math.max(hi[0] - lo[0], hi[2] - lo[2]) < 60) hall.push({lo, hi}); }
  hall.push(...more);
  let own = [], stamp = '';
  /** The ship's doors and stairs change what stands in the way. */
  function refresh() { const s = ship.state, k = `${s.stair > 0.99}${s.cargoDoor > 0.99}${s.bayDoor > 0.99}`; if (k === stamp) return; stamp = k; own = ship.activeColliders().filter((c) => c.type !== 'floor' || c.id !== 'cockpit-nose').map(inHall); }
  /** The floor under a point: the highest top a foot can still step on. */
  function floorAt(x, z, foot) { let y = 0; for (const c of [...own, ...hall]) if (c.hi[1] <= foot + STEP && c.hi[1] > y && x > c.lo[0] && x < c.hi[0] && z > c.lo[2] && z < c.hi[2]) y = c.hi[1]; return y; }
  /** The feet stand on a floor at once; only the eyes come after them, so a stair is not lost on the way up. */
  const feet = new WeakMap(), footOf = (eye) => { const y = eye.y - EYE, g = feet.get(eye); return g !== undefined && Math.abs(y - g) < 0.6 ? g : y; };
  /** One step of a person whose eyes are at `eye`: moves them. */
  function step(eye, dx, dz) {
    refresh();
    const foot = footOf(eye); let x = eye.x + dx, z = eye.z + dz;
    for (let n = 0; n < 3; n++) for (const c of [...own, ...hall]) {
      if (c.floor || c.hi[1] <= foot + STEP || c.lo[1] >= foot + TALL) continue;
      const px = Math.max(c.lo[0], Math.min(c.hi[0], x)), pz = Math.max(c.lo[2], Math.min(c.hi[2], z)), ux = x - px, uz = z - pz, r = Math.hypot(ux, uz);
      if (r >= R) continue;
      if (r > 1e-6) { x = px + ux / r * R; z = pz + uz / r * R; }
      else { const m = [x - c.lo[0], c.hi[0] - x, z - c.lo[2], c.hi[2] - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = c.lo[0] - R; else if (i === 1) x = c.hi[0] + R; else if (i === 2) z = c.lo[2] - R; else z = c.hi[2] + R; }
    }
    eye.x = x; eye.z = z;
  }
  /** The eyes come to their height over the floor, as on a stair. */
  const settle = (eye, dt) => { refresh(); const g = floorAt(eye.x, eye.z, footOf(eye)), y = g + EYE; feet.set(eye, g); eye.y += (y - eye.y) * Math.min(1, dt * 9); };
  return {step, settle, floorAt: (x, z, foot) => { refresh(); return floorAt(x, z, foot); }};
}
