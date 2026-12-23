// The line a car of the city rides: a closed smooth curve through the points
// of the place's data, how fast one may go where, and where the car is at any
// moment. Pure arithmetic of the clock: the same time gives the same place, so
// nothing has to be saved and nothing can drift apart (showcase stage 10).
//
//   pose(s)      where the line is at s metres: point, forward, up (banked)
//   at(t, k)     train k at time t: metres along the line, speed, the stop it
//                stands at (or -1), how far its doors are open 0..1, time left

const wrap = (i, n) => ((i % n) + n) % n;

const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** What is up for something that goes along f: u without its part along f. */
const upright = (u, f) => { const k = dot3(u, f); return unit(u.map((v, i) => v - f[i] * k)); };

/**
 * @param d {points: [[x, y, z]...], stops: [{at: [x, z]} or {p: [x, y, z]}...], trains, speed, accel, side, dwell, bank,
 *   up: p => the way up at a point; without it up is the place's own (the ring of the station has its own, ring.mjs)}
 */
export function createLine(d) {
  const P = d.points, N = P.length;
  // ---- the curve: centripetal Catmull-Rom, sampled every metre or so
  const raw = [];
  for (let i = 0; i < N; i++) {
    const p = [-1, 0, 1, 2].map((k) => P[wrap(i + k, N)]);
    const dt = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])));
    const t0 = 0, t1 = t0 + dt(p[0], p[1]), t2 = t1 + dt(p[1], p[2]), t3 = t2 + dt(p[2], p[3]);
    const n = Math.max(2, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1], p[2][2] - p[1][2])));
    const mix = (a, b, ta, tb, t) => a.map((v, j) => (v * (tb - t) + b[j] * (t - ta)) / (tb - ta));
    for (let k = 0; k < n; k++) {
      const t = t1 + (t2 - t1) * k / n;
      const a1 = mix(p[0], p[1], t0, t1, t), a2 = mix(p[1], p[2], t1, t2, t), a3 = mix(p[2], p[3], t2, t3, t);
      raw.push(mix(mix(a1, a2, t0, t2, t), mix(a2, a3, t1, t3, t), t1, t2, t));
    }
  }
  // Even steps along it.
  const M = raw.length, acc = [0];
  for (let i = 0; i < M; i++) { const a = raw[i], b = raw[(i + 1) % M]; acc.push(acc[i] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); }
  const length = acc[M], n = Math.round(length), ds = length / n;
  const pos = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = i * ds;
    while (acc[j + 1] < s) j++;
    const f = (s - acc[j]) / (acc[j + 1] - acc[j]), a = raw[j], b = raw[(j + 1) % M];
    pos.push(a.map((v, k) => v + (b[k] - v) * f));
  }
  // A stop given by its point: the metres round it are moved along the curve (by half a metre at most), so a car stands there to the millimetre.
  for (const q of d.stops) if (q.p) {
    const far = (p) => Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]);
    let b = 0; pos.forEach((p, i) => { if (far(p) < far(pos[b])) b = i; });
    const on = (s) => { const x = wrap(s, length); let lo = 0, hi = M; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (acc[m] <= x) lo = m; else hi = m; } const f = (x - acc[lo]) / (acc[lo + 1] - acc[lo]), u = raw[lo], w = raw[(lo + 1) % M]; return u.map((v, k) => v + (w[k] - v) * f); };
    let e = 0; for (let k = -600; k <= 600; k++) if (far(on(b * ds + k / 1000)) < far(on(b * ds + e))) e = k / 1000;
    for (let k = -40; k <= 40; k++) pos[wrap(b + k, n)] = on((b + k) * ds + e * (0.5 + 0.5 * Math.cos(Math.PI * k / 41)));
  }
  // ---- how it bends: the heading's change per metre, smoothed over 25 m
  const heading = pos.map((p, i) => { const a = pos[wrap(i - 1, n)], b = pos[wrap(i + 1, n)]; return Math.atan2(b[2] - a[2], b[0] - a[0]); });
  // On a drum the heading has no meaning: the way itself and its own up at every metre.
  const way = d.up && (() => {
    const t0 = pos.map((p, i) => { const a = pos[wrap(i - 1, n)], b = pos[wrap(i + 1, n)]; return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); });
    const f = t0.map((_, i) => { const s = [0, 0, 0]; for (let k = -6; k <= 6; k++) { const q = t0[wrap(i + k, n)]; for (let j = 0; j < 3; j++) s[j] += q[j]; } return unit(s); });
    const u = f.map((q, i) => upright(d.up(pos[i]), q));
    return {f, u, bend: f.map((q, i) => { const a = f[wrap(i - 1, n)], b = f[wrap(i + 1, n)]; return dot3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], cross3(q, u[i])) / (2 * ds); })};
  })();
  const bend0 = way ? way.bend : heading.map((h, i) => { let e = heading[wrap(i + 1, n)] - heading[wrap(i - 1, n)]; if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; return e / (2 * ds); });
  const smooth = (v, r) => { let q = 0; for (let k = -r; k <= r; k++) q += v[wrap(k, n)]; return v.map((_, i) => { const o = q / (2 * r + 1); q += v[wrap(i + r + 1, n)] - v[wrap(i - r, n)]; return o; }); };
  const bend = smooth(smooth(bend0, 12), 12);
  // ---- the stops: the nearest metre of the line
  const stops = d.stops.map((q, k) => { let b = 0, bd = Infinity; pos.forEach((p, i) => { const e = q.p ? Math.hypot(p[0] - q.p[0], p[1] - q.p[1], p[2] - q.p[2]) : Math.hypot(p[0] - q.at[0], p[2] - q.at[1]); if (e < bd) { bd = e; b = i; } }); return {...q, i: k, m: b, s: b * ds}; });
  // ---- the speed: the line's limit, the bends, a stop; then what the motors and the brakes can do
  const v = bend.map((k) => Math.min(d.speed, Math.sqrt(d.side / Math.max(1e-6, Math.abs(k)))));
  for (const q of stops) v[q.m] = 0;
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < n; i++) { const j = wrap(i + 1, n); v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * d.accel * ds)); }
    for (let i = n - 1; i >= 0; i--) { const j = wrap(i + 1, n); v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * d.accel * ds)); }
  }
  // The time at which each metre is passed, from the first stop on; a stop holds for `dwell`.
  const from = stops[0].m, when = new Float64Array(n + 1), hold = new Float64Array(n + 1);
  for (let k = 0; k < n; k++) {
    const i = wrap(from + k, n), j = wrap(i + 1, n);
    hold[k] = stops.some((q) => q.m === i) ? d.dwell : 0;
    when[k + 1] = when[k] + hold[k] + 2 * ds / Math.max(0.05, v[i] + v[j]);
  }
  const period = when[n];
  // The bank: as much of the sideways push as the seats should not feel.
  const lean = bend.map((k, i) => { const a = Math.atan(v[i] * v[i] * k / 9.81) * 0.75; return Math.max(-d.bank, Math.min(d.bank, a)); });
  const roll = smooth(smooth(lean, 15), 15);
  const slope = smooth(pos.map((p, i) => { const a = pos[wrap(i - 1, n)], b = pos[wrap(i + 1, n)]; return (b[1] - a[1]) / Math.max(1e-6, Math.hypot(b[0] - a[0], b[2] - a[2])); }), 6);

  /** Where the line is at s metres: p, f forward, u up, r right (all in the place), roll. */
  function pose(s) {
    const x = wrap(s / ds, n), i = Math.floor(x) % n, j = (i + 1) % n, f = x - Math.floor(x);
    const p = pos[i].map((q, k) => q + (pos[j][k] - q) * f);
    if (way) {
      const mix = (l) => l[i].map((q, k) => q + (l[j][k] - q) * f), F = unit(mix(way.f)), U0 = upright(mix(way.u), F), R0 = cross3(F, U0), a = roll[i] + (roll[j] - roll[i]) * f, c = Math.cos(a), t = Math.sin(a);
      return {p, f: F, r: R0.map((q, k) => q * c - U0[k] * t), u: U0.map((q, k) => q * c + R0[k] * t), roll: a};
    }
    let dh = heading[j] - heading[i]; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI;
    const h = heading[i] + dh * f, g = Math.atan(slope[i] + (slope[j] - slope[i]) * f), a = roll[i] + (roll[j] - roll[i]) * f;
    const cg = Math.cos(g), F = [Math.cos(h) * cg, Math.sin(g), Math.sin(h) * cg];
    const R0 = [-Math.sin(h), 0, Math.cos(h)];
    const U0 = [R0[1] * F[2] - R0[2] * F[1], R0[2] * F[0] - R0[0] * F[2], R0[0] * F[1] - R0[1] * F[0]];
    // A bend to the right (heading grows) leans the car to the right.
    const c = Math.cos(a), t = Math.sin(a);
    const r = R0.map((q, k) => q * c - U0[k] * t), u = U0.map((q, k) => q * c + R0[k] * t);
    return {p, f: F, u, r, roll: a};
  }
  /** Metres along the line from the first stop at the time e of its round, 0..period. */
  function along(e) {
    let a = 0, b = n;
    while (b - a > 1) { const m = (a + b) >> 1; if (when[m] <= e) a = m; else b = m; }
    const i = wrap(from + a, n), j = wrap(i + 1, n);
    const w = e - when[a] - hold[a];
    if (w <= 0) return {s: i * ds, v: 0, i, left: -w, stood: e - when[a]};
    // Even acceleration between two metres.
    const v0 = v[i], v1 = v[j], T = when[a + 1] - when[a] - hold[a], ac = (v1 - v0) / T;
    return {s: i * ds + Math.min(ds, v0 * w + 0.5 * ac * w * w), v: v0 + ac * w, i: -1, left: 0, stood: 0};
  }
  const DOOR = 1.0;
  function at(t, k = 0) {
    const o = along(wrap(t + k * period / d.trains, period));
    const stop = o.i >= 0 ? stops.findIndex((q) => q.m === o.i) : -1;
    const doors = stop < 0 ? 0 : Math.max(0, Math.min(1, (o.stood - 0.6) / DOOR, (o.left - 0.8) / DOOR));
    return {s: o.s, v: o.v, stop, doors, left: o.left, stood: o.stood};
  }
  /** Seconds until some car opens its doors at a stop (0: it stands there). */
  function wait(t, stop) {
    const k0 = wrap(stops[stop].m - from, n);
    let best = Infinity;
    for (let k = 0; k < d.trains; k++) {
      const e = wrap(t + k * period / d.trains, period), w = wrap(when[k0] - e, period);
      if (e >= when[k0] && e < when[k0] + d.dwell - 2) return 0;
      best = Math.min(best, w);
    }
    return best;
  }
  /** Seconds until train k stands at a stop (0: it stands there). */
  function eta(t, k, stop) {
    const w = wrap(when[wrap(stops[stop].m - from, n)] - wrap(t + k * period / d.trains, period), period);
    return w > period - d.dwell ? 0 : w;
  }
  /** Seconds on the way to a stop from the one before it. */
  function leg(stop) {
    const q = stops[wrap(stop - 1, stops.length)], a = when[wrap(q.m - from, n)] + d.dwell;
    return wrap(when[wrap(stops[stop].m - from, n)] - a, period);
  }
  /** The next stop after s, and the metres to it. */
  function next(s) {
    let best = null;
    stops.forEach((q, i) => { const m = wrap(q.s - s - 0.5, length); if (!best || m < best.m) best = {i, m}; });
    return best;
  }
  return {length, period, stops, pose, at, wait, eta, leg, next, samples: n, ds, speedAt: (s) => v[Math.floor(wrap(s / ds, n))], when: (s) => when[wrap(Math.round(s / ds) - from, n)]};
}

/** A stop's own metres: x along its platform, z from the edge into it; it may be turned by `yaw` (quarters of a circle). */
export function stopPlace(q) {
  const c = Math.round(Math.cos(q.yaw ?? 0)), s = Math.round(Math.sin(q.yaw ?? 0)), o = q.origin;
  const out = ([x, y, z]) => [o[0] + x * c + z * s, o[1] + y, o[2] - x * s + z * c];
  return {
    out, in: (p) => { const x = p[0] - o[0], z = p[2] - o[2]; return [x * c - z * s, p[1] - o[1], x * s + z * c]; },
    /** Which way its z looks, in the place. */
    z: [s, 0, c],
    box(min, max) { const a = out(min), b = out(max); return {min: a.map((v, i) => Math.min(v, b[i])), max: a.map((v, i) => Math.max(v, b[i]))}; },
  };
}
