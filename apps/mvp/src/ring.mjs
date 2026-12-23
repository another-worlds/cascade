// The ring of the main station (showcase stage 11, models/ring.json): where a
// place on its inner side is, how the line runs into it and round it. Pure
// geometry: the page, tools/gen-places.mjs and the checks read the same.
//
// The ring is a drum on the x axis. A point of it is an angle (0 at the
// bottom, growing toward -z), metres along x and a height over the city,
// which is counted toward the axis: up is always where the axis is.

const RAD = Math.PI / 180;

/** @param d models/ring.json */
export function createRing(d) {
  const [Y, Z] = d.centre;
  /** The place's point at angle a (degrees), x, and h metres over the city. */
  const at = (a, x, h) => { const r = d.floor - h, t = a * RAD; return [x, Y - r * Math.cos(t), Z - r * Math.sin(t)]; };
  /** Toward the axis from a point, a unit vector. */
  const up = (p) => { const y = Y - p[1], z = Z - p[2], l = Math.hypot(y, z) || 1; return [0, y / l, z / l]; };
  const radius = (p) => Math.hypot(p[1] - Y, p[2] - Z);
  /** Where a point is: angle -180..180, x, height over the city. */
  const where = (p) => ({a: Math.atan2(Z - p[2], Y - p[1]) / RAD, x: p[0], h: d.floor - radius(p)});
  /** Is the point in the air of the city? */
  const inside = (p) => { const r = radius(p); return r < d.floor && r > d.ceiling && Math.abs(p[0]) < d.half; };
  /** The middles of the sectors, in degrees: none of them stands under the quarter's middle, two meet there. */
  const sectors = Array.from({length: 360 / d.sector}, (_, i) => d.sector * (i + 0.5)).map((a) => (a > 180 ? a - 360 : a));

  // ---- the line. R: the radius it runs at; it comes in through the city's floor along a tangent.
  const R = d.floor - d.level;
  // The crossing stands in the middle of a sector, so the tangent touches the line's circle here:
  const cross = -7.5 * d.sector, touch = cross + Math.acos(R / d.floor) / RAD;
  const T = [Y - R * Math.cos(touch * RAD), Z - R * Math.sin(touch * RAD)], k = Math.tan(-touch * RAD);
  /** The tangent's height over z. */
  const tangent = (z) => T[0] + k * (z - T[1]);
  const smooth = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
  const lane = d.quarter.half[0] + 1.7;
  /** How far from the middle the line runs at angle a. */
  const side = (a) => (a < 0 ? d.tube.lane + (lane - d.tube.lane) * smooth((a + 37) / 30) : lane + (d.turn.lane - lane) * smooth((a - 8) / 36));
  function points() {
    const go = [], n = d.line.halt.at(-1)[2];
    // Down from the halt under the station's belly: the slope bends into the tangent by z -520.
    for (let z = n - 40; z > T[1] + 15; z -= z > -900 ? 60 : 24) {
      const e = d.line.halt.at(-1), w = smooth((n - z) / 220), y0 = e[1] + (z - n) * 0.265, y = y0 + (tangent(z) - y0) * w;
      go.push([radius([0, y, z]) < d.floor ? side(where([0, y, z]).a) : d.tube.lane, y, z]);
    }
    // Round the ring: under the quarter's floor the circle is straight for the length of a train.
    for (let a = touch; a <= d.turn.at + 0.01;) {
      const flat = Math.abs(a) < 2.6, p = at(a, side(a), d.level);
      go.push(flat ? [side(0), Y - R, p[2]] : p);
      a += Math.abs(a) < 12 ? 1.1 : Math.abs(a) < 50 ? 3 : 5;
    }
    const back = go.map(([x, y, z]) => [-x, y, z]).reverse(), turn = [];
    // The turn at the far end: half a circle on the drum.
    const w = d.turn.lane;
    for (let i = 1; i < 12; i++) { const t = Math.PI * i / 12; turn.push(at(d.turn.at + w * Math.sin(t) / R / RAD, w * Math.cos(t), d.level)); }
    return [...d.line.halt, ...go, ...turn, ...back];
  }
  /** The data of the line for createLine: its points, and which way is up at each of them. */
  const line = () => ({...d.line, points: points(), up: (p) => (radius(p) < d.out + 40 && Math.abs(p[0]) < d.half ? up(p) : [0, 1, 0])});
  return {data: d, at, up, where, radius, inside, sectors, cross, touch, tangent, side, line, R};
}
