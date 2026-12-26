// District coordinates on the page, the same as the core's region/geo.rs:
// [x, z] are metres on the plane that touches the settlement's ground (x
// east, z south), carried onto the ground along the line from the moon's
// centre. Heights are above the moon's radius.
import {add, sub, dot, cross, norm, scale, len, mad, qFromBasis} from '../game/math.mjs';
import {MOON_C, R_M} from '../game/frames.mjs';

export function createGeo(frame, moon) {
  const F = frame; // {origin, x, y, z} of the settlement
  const r0 = len(sub(F.origin, MOON_C));
  const geo = {
    frame: F, r0,
    dir(x, z) { return norm(sub(add(F.origin, add(scale(F.x, x), scale(F.z, z))), MOON_C)); },
    xz(p) { const d = sub(p, MOON_C), k = r0 / dot(d, F.y); return [dot(d, F.x) * k, dot(d, F.z) * k]; },
    /** The ground's height above the moon's radius. */
    height(x, z) { return moon.surfaceHeightAt(geo.dir(x, z)); },
    atHeight(x, z, h) { return mad(MOON_C, geo.dir(x, z), R_M + h); },
    point(x, z, above = 0) { const d = geo.dir(x, z); return mad(MOON_C, d, R_M + moon.surfaceHeightAt(d) + above); },
    heightOf(p) { return len(sub(p, MOON_C)) - R_M; },
    /** Level axes there: east, up, south. */
    axes(x, z) {
      const up = geo.dir(x, z);
      const e = norm(sub(F.x, scale(up, dot(F.x, up))));
      return [e, up, cross(e, up)];
    },
    /** The rotation of a level thing turned by yaw (0 north, + left). */
    level(x, z, yaw = 0) {
      const [e, u, s] = geo.axes(x, z), c = Math.cos(yaw), n = Math.sin(yaw);
      return qFromBasis(add(scale(e, c), scale(s, -n)), u, add(scale(e, n), scale(s, c)));
    },
  };
  return geo;
}
