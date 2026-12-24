// Frames the body can stand in: a place frame (fixed in the system frame) or
// the ship frame (moving with the core's ship pose). Every frame has an
// origin and a rotation in the system frame, a gravity along its −y, a set
// of walk colliders and an optional ground (ARCHITECTURE.md, frames).
import {add, sub, qrot, qunrot, qFromBasis, norm, dot} from './math.mjs';
import {colliderGrid} from '../places.mjs';

export const R_P = 1_000_000;
export const R_M = 300_000;
export const MOON_C = [0, 60_000_000, 0];

/** The ship array (58 numbers, `cascade_web::MvpWorld::ship`) as named fields. */
export function readShip(a) {
  return {
    pos: [a[0], a[1], a[2]], q: [a[3], a[4], a[5], a[6]], vel: [a[7], a[8], a[9]], w: [a[10], a[11], a[12]],
    mode: a[13], spool: a[14], spoolTotal: a[15], calib: a[16], aligned: a[17] > 0.5, progress: a[18],
    qtSpeed: a[19], fuel: a[20], body: a[21], altitude: a[22], speed: a[23], nav: a[24] > 0.5,
    landedPlace: a[25], power: a[26], thrust: a[27], laserEnergy: a[28], laserGreen: a[29],
    t: a[30], real: a[31], storage: a[32], powerOn: a[33] > 0.5,
    acc: [a[34], a[35], a[36]], limitFwd: a[37], limitOther: a[38], clear: a[39], over: a[40],
    // The ship's systems (mvp/systems.rs): the boost's store, the heat, flags, seconds to the end of the
    // cockpit's start (−1: off), the pips, the guns' charge, the engines' share.
    boost: a[41], heat: a[42], boosting: (a[43] & 1) > 0, spent: (a[43] & 2) > 0, hot: (a[43] & 4) > 0, awake: (a[43] & 8) > 0, assist: (a[43] & 16) > 0,
    start: a[44], pips: [Math.floor(a[45] / 100), Math.floor(a[45] / 10) % 10, a[45] % 10], gunEnergy: a[46], push: a[47],
    // What stands near the hull (mvp/near.rs): the free metres right, left, up, down (of the gear), back, ahead
    // (999: nothing near), the strike ahead (−1: none), the help's flags, the nearest solid.
    free: [a[48], a[49], a[50], a[51], a[52], a[53]], strikeT: a[54], strikeV: a[55],
    holds: (a[56] & 1) > 0, wedged: (a[56] & 2) > 0, touch: (a[56] >> 3) & 63, blocked: (a[56] >> 9) - 1, gap: a[57],
  };
}
export const MODE = {landed: 0, flight: 1, spool: 2, calib: 3, travel: 4, exit: 5};
export const MODE_NAME = ['landed', 'flight', 'spool', 'calib', 'travel', 'exit'];

/** A frame: system position of a local point and back. */
export function makeFrame(id, kind, origin, q, extra = {}) {
  return {
    id, kind, origin, q,
    toSys(p) { return add(this.origin, qrot(this.q, p)); },
    toLocal(p) { return qunrot(this.q, sub(p, this.origin)); },
    dirToSys(d) { return qrot(this.q, d); },
    dirToLocal(d) { return qunrot(this.q, d); },
    ...extra,
  };
}

/** Does a frame go through the world with what is in it: the ship, a vehicle, a wagon of the line? */
export const goes = (f) => f.kind === 'ship' || f.kind === 'car';

/**
 * Place frames with their walk colliders and ground.
 * bodies: {planet, moon} from planet.mjs createBody (for heights), or null.
 */
export function placeFrames(places, built, bodies) {
  const out = {};
  for (const [id, P] of Object.entries(places)) {
    if (!P || typeof P !== 'object' || !P.frame) continue;
    const F = P.frame;
    const q = qFromBasis(F.x, F.y, F.z);
    const cols = built?.[id]?.colliders ?? [];
    const query = colliderGrid(cols, 32);
    const onPlanet = id === 'city';
    const onMoon = Math.hypot(F.origin[0] - MOON_C[0], F.origin[1] - MOON_C[1], F.origin[2] - MOON_C[2]) < R_M + 50_000;
    const frame = makeFrame(id, 'place', F.origin.slice(), q, {
      name: P.name, data: P, gravity: P.gravity ?? 9.81, staticQuery: query, extra: [],
      colliders(x0, z0, x1, z1) {
        const a = query(x0, z0, x1, z1);
        // extra: the landed ship's colliders; dynamic: moving things of the place (the lift, a door).
        const out = this.extra.length ? a.concat(this.extra) : a;
        return this.dynamic?.length ? out.concat(this.dynamic) : out;
      },
      ground: null,
    });
    const body = onPlanet ? bodies?.planet : onMoon ? bodies?.moon : null;
    if (body) {
      const centre = body.body.center;
      const Rb = body.body.radius;
      const cuts = P.cuts?.length || P.holes?.length ? [...P.cuts ?? [], ...P.holes ?? []] : null; // a way down: no ground of the body there
      frame.ground = (x, z) => {
        if (cuts?.some((c) => x > c[0] && x < c[2] && z > c[1] && z < c[3])) return -Infinity;
        // The drawn surface under (x, z): sample the core's height along the radial.
        const p = frame.toSys([x, 0, z]);
        const up = norm(sub(p, centre));
        const h = body.surfaceHeightAt(up);
        const s = [centre[0] + up[0] * (Rb + h), centre[1] + up[1] * (Rb + h), centre[2] + up[2] * (Rb + h)];
        return frame.toLocal(s)[1];
      };
    }
    out[id] = frame;
  }
  return out;
}

/** Sorted place ids: the core's index order in ship()[25]. */
export function placeOrder(places) {
  return Object.keys(places).filter((k) => places[k] && typeof places[k] === 'object' && places[k].frame).sort();
}

/** The ship-local up of a system direction, for gravity checks. */
export function upOf(frame) { return qrot(frame.q, [0, 1, 0]); }
export {dot};
