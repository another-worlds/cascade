// Walk check for the ship's colliders: a 1.8 m body (0.6 m wide, steps up
// at most 0.36 m) walks the paths stair → seat and seat → cassette through
// the colliders of ship.mjs, and a few walks that must be blocked.
// Run: node apps/mvp/dev/ship-walk.mjs (prints a report; in a browser bundle
// it logs the same to the console).
import {shipColliders, shipAnchors, filterColliders, GEAR_Y} from '../src/ship.mjs';

const BODY = {half: 0.3, height: 1.8, step: 0.36};

function supportAt(cols, x, z, feet) {
  // Highest top under the footprint that the body can stand on from `feet`.
  let best = GEAR_Y; // the ground under the landed ship
  for (const c of cols) {
    const [x0, z0, x1, z1, top] = c.type === 'floor'
      ? [c.min[0], c.min[1], c.max[0], c.max[1], c.y]
      : [c.min[0], c.min[2], c.max[0], c.max[2], c.max[1]];
    if (x + BODY.half <= x0 || x - BODY.half >= x1 || z + BODY.half <= z0 || z - BODY.half >= z1) continue;
    if (top <= feet + BODY.step + 1e-6 && top > best) best = top;
  }
  return best;
}

function blockedBy(cols, x, z, feet) {
  for (const c of cols) {
    if (c.type !== 'box') continue;
    if (x + BODY.half <= c.min[0] || x - BODY.half >= c.max[0] || z + BODY.half <= c.min[2] || z - BODY.half >= c.max[2]) continue;
    if (c.max[1] <= feet + BODY.step + 1e-6) continue; // a step
    if (c.min[1] >= feet + BODY.height) continue; // overhead
    return c;
  }
  return null;
}

/** Walk through waypoints [x, z]; returns {ok, at, feet, by, maxStep, minHead}. */
export function walk(cols, start, points) {
  let [x, feet, z] = start;
  feet = supportAt(cols, x, z, feet);
  let maxStep = 0;
  for (const [tx, tz] of points) {
    for (let i = 0; i < 2000; i++) {
      const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
      if (d < 1e-3) break;
      const s = Math.min(0.02, d);
      const nx = x + dx / d * s, nz = z + dz / d * s;
      const by = blockedBy(cols, nx, nz, feet);
      if (by) return {ok: false, at: [+nx.toFixed(2), +feet.toFixed(2), +nz.toFixed(2)], by: by.id, maxStep};
      const nf = supportAt(cols, nx, nz, feet);
      maxStep = Math.max(maxStep, nf - feet);
      x = nx; z = nz; feet = nf;
    }
  }
  return {ok: true, at: [+x.toFixed(2), +feet.toFixed(2), +z.toFixed(2)], maxStep: +maxStep.toFixed(3)};
}

const A = shipAnchors();
const all = shipColliders();
const landed = filterColliders(all, {stair: 1, cargoDoor: 1, bayDoor: 1, gear: 1});
const closed = filterColliders(all, {stair: 0, cargoDoor: 0, bayDoor: 1, gear: 1});
const toSeat = [[0, -6.6], [0.6, -5.2], [0.45, -3.6], [-0.95, -3.45], [-0.95, -0.45], [0.4, -0.45], [0.68, -4.3], A.seatExit.slice(0, 1).concat(A.seatExit[2])];
const toBay = [[0.68, -4.3], [0.4, -0.45], [-0.95, -0.45], [-0.95, -3.45], [0.45, -3.6], [0.1, 1.0], [0.0, 1.95], [1.8, 1.95], [1.8, 7.9]];
const report = {
  stairToSeat: walk(landed, A.stairBottom, toSeat),
  seatToCassette: walk(landed, A.seatExit, toBay),
  mustBlock: {
    vestibuleThroughWall: walk(landed, [0, -2.5, -5.5], [[2.0, -5.5]]),
    groundIntoClosedDoor: walk(closed, A.stairBottom, [[0, -6.6]]),
    upperDeckThroughCanopyWall: walk(landed, [0.4, -0.2, -2.0], [[2.3, -2.0]]),
    groundUnderBelly: walk(landed, [1.5, -3.5, -9.5], [[1.5, -6.0]]),
    // The cargo door is 1.6 m tall (core): an upright 1.8 m body does not fit.
    uprightThroughCargoDoor: walk(landed, [0, -2.5, 7.9], [[0, 9.6]]),
  },
};
for (const [k, r] of Object.entries(report.mustBlock)) r.expectBlocked = !r.ok;
const text = JSON.stringify(report, null, 1);
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('ship-walk.mjs')) {
  console.log(text);
}
export default report;
