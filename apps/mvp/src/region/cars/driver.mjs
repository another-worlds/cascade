// A driver for the bots (and for whoever wants to watch the road): it knows
// the way along the roads and gives the same eight numbers as the keys do,
// so a run by the bot proves what a player can do. Pure pursuit of the right
// lane, slower before bends, a stop at the end.
import {sub, dot, dist, qrot, clamp, D2R} from '../../game/math.mjs';
import {createRoutes} from '../../wrist/map/route.mjs';

const HIDDEN = 512;

export function createDriver(R, {cars, byId, defs}) {
  void byId; void defs;
  const {data, geo, g} = R;
  let routes = null, job = null;

  /** The target's own approach: district points from the gate to the spot. */
  function goal(t) {
    const node = data.nodes.find((n) => n.id === t.node);
    if (t.place && t.spot) {
      const s = R.spot(t.place, t.spot);
      if (!s) throw new Error(`нет точки ${t.place}/${t.spot}`);
      const f = g.frames[t.place], to = (p) => geo.xz(f.toSys([p[0], 0, p[1]]));
      const path = s.spot.path?.map(to);
      return path?.length ? path : [...(gateOf(t.place) ? [gateOf(t.place)] : []), to([s.spot.pos[0], s.spot.pos[2]])];
    }
    if (node) return [node.gate.slice()];
    return [[t.x, t.z]];
  }
  const gateOf = (place) => data.nodes.find((n) => n.place === place)?.gate?.slice() ?? gateSpot(place);
  /** A place beside a node (the garage) has a gate of its own: straight from the road to a stand the way led past its columns. */
  function gateSpot(place) {
    const s = g.places[place]?.spots?.find((q) => q.kind === 'gate');
    return s ? geo.xz(g.frames[place].toSys([s.pos[0], 0, s.pos[2]])) : null;
  }

  /** From a point to the target: the road's middle moved into the right lane, then the approach. */
  function way(from, target, o) {
    routes ??= createRoutes({data, roadKnown: () => true});
    const end = goal(target), r = routes.find(from, end[0], {safe: !!o.safe});
    // Leave the place that one stands in by its own way out, when the caller gives it.
    const pts = [...(o.via ?? []), ...r.pts.slice(1, -1)], out = [];
    const heads = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
    pts.forEach((p, i) => {
      const near = R.roads.nearest(p[0], p[1]), w = near && near.d < 1 ? near.road.width : 0;
      const h = heads[i], off = w * 0.25;
      out.push([p[0] - h[1] * off, p[1] + h[0] * off]);
    });
    const all = [from.slice(), ...out, ...end];
    // Even steps of about 3 m, corners rounded by two passes.
    let line = [all[0]];
    for (let i = 1; i < all.length; i++) {
      const a = line[line.length - 1], b = all[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.6 && i < all.length - 1) continue;
      const n = Math.max(1, Math.round(l / 3));
      for (let k = 1; k <= n; k++) line.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    for (let pass = 0; pass < 6; pass++) line = line.map((p, i) => (i === 0 || i === line.length - 1 ? p : [(line[i - 1][0] + 2 * p[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * p[1] + line[i + 1][1]) / 4]));
    const s = [0];
    for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return {line, s, len: s[s.length - 1]};
  }

  /** The highest speed at each point: bends, then the stop looked at from its end. */
  function speeds(w, top, side, brake, stop) {
    const n = w.line.length, v = new Float64Array(n).fill(top);
    for (let i = 3; i < n - 3; i++) {
      const a = w.line[i - 3], b = w.line[i], c = w.line[i + 3];
      const h0 = Math.atan2(b[0] - a[0], b[1] - a[1]), h1 = Math.atan2(c[0] - b[0], c[1] - b[1]);
      let d = Math.abs(h1 - h0); if (d > Math.PI) d = 2 * Math.PI - d;
      const L = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2, k = d / Math.max(0.5, L);
      if (k > 1e-3) v[i] = Math.min(top, Math.max(2.2, Math.sqrt(side / k)));
    }
    if (stop) v[n - 1] = 0;
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * (w.s[i + 1] - w.s[i])));
    return v;
  }

  const api = {
    get auto() { return job ? {left: job.left, len: job.w.len, v: job.want, done: job.done, off: job.off, stuck: job.stuck} : null; },
    /** Drive the vehicle one sits in to a target. o: {speed (m/s), stop = true, via (points out of here), safe}. */
    go(target, o = {}) {
      const ride = R.vehicles.riding;
      if (!ride || ride.seat !== 0) return false;
      const c = ride.car, w = way(geo.xz(c.pos), target, o), big = c.kind === 'truck';
      const top = o.speed ?? c.def.road * (big ? 0.85 : 0.72);
      job = {c, w, v: speeds(w, top, big ? 1.7 : 2.6, big ? 1.5 : 2.4, o.stop !== false), i: 0, left: w.len, want: 0, done: false, off: 0, still: 0, stuck: 0, back: 0, stop: o.stop !== false, max: c.def.steer * D2R, base: Math.abs(c.def.wheels[0][1] - c.def.wheels[c.def.wheels.length - 1][1])};
      return true;
    },
    stop() { job = null; },
    /** Eight numbers for the core's `drive`, or null when nobody asked. */
    tick(dt, c, seat) {
      if (!job || seat !== 0 || c !== job.c) return null;
      const J = job, p = geo.xz(c.pos), L = J.w.line, S = J.w.s;
      if (J.done) return [0, 0, 1, 0, 0, 0, 1, 0];
      // The nearest point ahead of the last one.
      let bd = Infinity, bi = J.i;
      for (let i = Math.max(0, J.i - 4); i < Math.min(L.length, J.i + 26); i++) { const d = Math.hypot(L[i][0] - p[0], L[i][1] - p[1]); if (d < bd) { bd = d; bi = i; } }
      J.i = bi; J.off = bd; J.left = J.w.len - S[bi];
      const v = Math.abs(c.v), look = clamp(3.2 + v * 0.8, 4.2, 22);
      let k = bi; while (k < L.length - 1 && S[k] - S[bi] < look) k++;
      const a = geo.axes(p[0], p[1]), f = qrot(c.q, [0, 0, -1]), fe = dot(f, a[0]), fs = dot(f, a[2]), fl = Math.hypot(fe, fs) || 1;
      // Past somebody who stands in the lane: the aim moves aside (+ to the right of the way).
      const h0 = L[Math.max(0, k - 1)], h1 = L[Math.min(L.length - 1, k + 1)], hl = Math.hypot(h1[0] - h0[0], h1[1] - h0[1]) || 1, hx = (h1[0] - h0[0]) / hl, hz = (h1[1] - h0[1]) / hl;
      if (J.pass) { const o = J.pass.o; if (dot(sub(o.pos, c.pos), f) < -(o.def.len + c.def.len) / 2 - 1.5 || Math.abs(o.v) > 2 || (o.flags & HIDDEN)) J.pass = null; }
      const side = J.pass ? J.pass.side : 0;
      const dx = L[k][0] - hz * side - p[0], dz = L[k][1] + hx * side - p[1], ahead = (dx * fe + dz * fs) / fl, right = (-dx * fs + dz * fe) / fl, D2 = dx * dx + dz * dz || 1;
      // The core gives less lock the faster it goes (region/vehicle.rs): ask in its own measure.
      const lock = Math.max(0.03, Math.min(J.max, Math.atan(J.base * c.def.grip * 1.5 / Math.max(1, v * v))));
      const steer = clamp(Math.atan(2 * right / D2 * J.base) / lock * 1.08, -1, 1);
      if (J.left < 1.0 && (v < 1.2 || !J.stop)) { J.done = true; return [0, 0, 1, 0, 0, 0, J.stop ? 1 : 0, 0]; }
      let want = Math.min(J.v[bi], J.v[Math.min(L.length - 1, bi + 1)] + 0.6);
      if (bd > 3) want = Math.min(want, 7);
      if (ahead < 0) want = Math.min(want, 3.4); // the way is behind: round slowly
      if (J.pass) want = Math.min(want, 5);
      // On the open road a light vehicle passes a standing one on the move, seen from afar; a truck waits, and in a yard everybody does: it is a queue.
      // Nobody waits for ever: round one who stands nose to nose after nine seconds, round one who has forgotten himself in the way after forty.
      const open = c.kind !== 'truck' && J.left > 160 && S[bi] > 90;
      let block = null;
      // Somebody stands or goes slower in front.
      for (const o of cars) {
        if (!o || o === c || o === J.pass?.o || (o.flags & HIDDEN) || dist(o.pos, c.pos) > 60) continue;
        const l = sub(o.pos, c.pos), z = dot(l, f), x = dot(l, qrot(c.q, [1, 0, 0]));
        const bend = right / Math.max(1, ahead) * z * 0.5;
        if (z > 0 && Math.abs(x - bend) < (o.def.wid + c.def.wid) / 2 + 0.25) { const gap = z - (o.def.len + c.def.len) / 2 - 2.5; if (gap < 26 && Math.abs(o.v) < 0.4) block = o; want = Math.min(want, Math.max(0, dot(o.vel, f)) + Math.sqrt(Math.max(0, 2 * 1.6 * gap))); }
      }
      // It stands and will not go: round it by the side that is free, the left one first.
      J.wait = block ? (J.wait ?? 0) + dt : 0;
      if (J.wait > (open ? 0.6 : dot(qrot(block?.q ?? c.q, [0, 0, -1]), f) < -0.3 ? 9 : 40) && J.left > 30) {
        const lat = (o) => { const q = geo.xz(o.pos); return -(q[0] - L[bi][0]) * hz + (q[1] - L[bi][1]) * hx; }, room = (o) => (o.def.wid + c.def.wid) / 2 + 1.1;
        const at = lat(block), free = (s) => !cars.some((o) => o && o !== c && o !== block && !(o.flags & HIDDEN) && dist(o.pos, block.pos) < 16 && Math.abs(lat(o) - s) < room(o) - 0.6);
        J.pass = {o: block, side: [at - room(block), at + room(block)].find(free) ?? at - room(block)};
        J.wait = 0;
      }
      J.want = want;
      // Stuck against something: back a little, then on.
      if (J.back > 0) { J.back -= dt; return [-0.7, -steer, 0, 0, 0, 0, 0, 0]; }
      J.still = v < 0.25 && want > 1 ? J.still + dt : 0;
      if (J.still > 3) { J.still = 0; J.stuck++; J.back = 1.6; }
      const e = want - v;
      return [e > 0 ? clamp(e * 0.8 + 0.12, 0, 1) : 0, steer, e < -0.5 ? clamp(-e * 0.4, 0, 1) : 0, 0, 0, 0, 0, 0];
    },
  };
  return api;
}
