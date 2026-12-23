// The hand that builds a scene from a drawing: boxes with cut edges, tubes,
// balls, soft sheets, lamps and paint, in the frame of the place that is being
// built. Blender lights the list (make_blueprint.py), the page reads the same
// list for its paint and its drawing layer, so there is one source for all.
//
// A Frame is a place on the plan: `t` runs to the right of a person who looks
// at its back wall, `y` up, `d` from the back wall towards that person. The
// stations are built in their frames; where a frame stands is up to the solver.

const PI = Math.PI;
const mul = ([ax, ay, az, aw], [bx, by, bz, bw]) => [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
/** Turns about x, then y, then z, as in kit.py. */
export const quat = (rx = 0, ry = 0, rz = 0) => mul([0, 0, Math.sin(rz / 2), Math.cos(rz / 2)], mul([0, Math.sin(ry / 2), 0, Math.cos(ry / 2)], [Math.sin(rx / 2), 0, 0, Math.cos(rx / 2)]));
const turn = ([x, y, z, w], v) => {
  const c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const t = c([x, y, z], v).map((q) => 2 * q), u = c([x, y, z], t);
  return v.map((q, i) => q + w * t[i] + u[i]);
};

export class Solids {
  constructor(name, seed = 7) {
    this.name = name; this.ops = []; this.rooms = []; this.inks = []; this.dens = 14; this.s = seed;
    this.world = new Frame(this, {o: [0, 0], u: [1, 0], n: [0, 1]});
    this.count = {};
    /** The drawing over the scene: dimensions, zones, ways, each with the number it stands on (norms.mjs). */
    this.draw = {dims: [], zones: [], flows: []};
  }
  /** A steady stream of chance, for what may differ from piece to piece. */
  rnd(a = 0, b = 1) { this.s = (this.s * 16807) % 2147483647; return a + (b - a) * (this.s / 2147483647); }
  pick(l) { return l[Math.floor(this.rnd() * l.length)]; }
  room(name, {dens = 14, sun = 0, eyes = []} = {}) { this.dens = dens; this.rooms.push({name, dens, sun, eyes}); this.ops.push(['room', name, dens, sun, eyes]); }
  op(...a) { this.ops.push(a); this.count[a[0]] = (this.count[a[0]] ?? 0) + 1; }
  frame(o) { return new Frame(this, o); }
  toJSON() {
    const r = (v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : Array.isArray(v) ? v.map(r) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([, q]) => typeof q !== 'function').map(([k, q]) => [k, r(q)])) : v);
    return {name: this.name, ops: r(this.ops), inks: this.inks.length};
  }
}

export class Frame {
  constructor(S, {o, u, n, y = 0}) {
    this.S = S; this.o = o; this.u = u; this.n = n; this.y = y;
    this.q = [0, Math.sin(Math.atan2(-u[1], u[0]) / 2), 0, Math.cos(Math.atan2(-u[1], u[0]) / 2)];
    if (Math.abs(this.q[1]) < 1e-9) this.q = [0, 0, 0, 1];
  }
  /** A point of the frame in the hall. */
  p(t, y, d) { return [this.o[0] + t * this.u[0] + d * this.n[0], this.y + y, this.o[1] + t * this.u[1] + d * this.n[1]]; }
  v(t, y, d) { return [t * this.u[0] + d * this.n[0], y, t * this.u[1] + d * this.n[1]]; }
  /** A frame inside this one: its corner and the same way of looking, or turned (`right`: the wall on the right hand, `left`: on the left). */
  sub(t, d, y = 0, way = 'same') {
    const [x, , z] = this.p(t, 0, d), {u, n} = this;
    const q = {same: [u, n], right: [n, [-u[0], -u[1]]], left: [[-n[0], -n[1]], u], back: [[-u[0], -u[1]], [-n[0], -n[1]]]}[way];
    return new Frame(this.S, {o: [x, z], u: q[0], n: q[1], y: this.y + y});
  }
  box(t0, t1, y0, y1, d0, d1, mat, cut = 0.012, dens = 0) { this.S.op('box', this.p(t0, y0, d0), this.p(t1, y1, d1), mat, cut, dens); return this; }
  /** A box turned in its own place: rz leans it in the wall's plane, rx towards the person, ry about the plumb line. */
  tilt(t, y, d, w, h, dd, mat, {rx = 0, ry = 0, rz = 0, cut = 0.012, dens = 0} = {}) { this.S.op('qbox', this.p(t, y, d), [w, h, dd], mat, mul(this.q, quat(rx, ry, rz)), cut, dens); return this; }
  tube(a, b, r, mat, n = 12, {r2 = null, caps = true, dens = 0} = {}) { this.S.op('tube', this.p(...a), this.p(...b), r, mat, n, r2, caps, dens); return this; }
  ball(c, r, mat, n = 12) { this.S.op('ball', this.p(...c), Array.isArray(r) ? this.v(...r).map(Math.abs) : [r, r, r], mat, n); return this; }
  /** A hose or a cable through the points, soft at the bends. */
  hose(pts, r, mat, n = 8, step = 0.12) {
    const P = smoothLine(pts, step).map((q) => this.p(...q));
    for (let i = 1; i < P.length; i++) { this.S.op('tube', P[i - 1], P[i], r, mat, n, null, false, 0); if (i < P.length - 1) this.S.op('ball', P[i], [r * 0.995, r * 0.995, r * 0.995], mat, n); }
    return this;
  }
  /** A flat ring sector lying on the floor (a crane's reach): r0..r1, from a0 to a1 (radians, 0 along t, towards d), dashed. */
  arc(t, d, r0, r1, a0, a1, mat, {dash = 0, gap = 0, y = 0.0025} = {}) {
    const L = r1 * Math.abs(a1 - a0), n = dash ? Math.max(1, Math.round(L / (dash + gap))) : 1, fill = dash ? dash / (dash + gap) : 1;
    for (let i = 0; i < n; i++) {
      const b0 = a0 + (a1 - a0) * i / n, b1 = b0 + (a1 - a0) / n * fill, k = Math.max(1, Math.ceil(r1 * Math.abs(b1 - b0) / 0.12));
      const row = (r) => Array.from({length: k + 1}, (_, j) => { const a = b0 + (b1 - b0) * j / k; return this.p(t + Math.cos(a) * r, y, d + Math.sin(a) * r); });
      // Seen from above whatever way the frame is turned.
      const up = (a1 > a0);
      this.S.op('sheet', up ? [row(r0), row(r1)] : [row(r1), row(r0)], mat, 0);
    }
    return this;
  }
  lamp(t, y, d, color, power, reach) { this.S.op('lamp', this.p(t, y, d), color, power, reach); return this; }
  spot(a, b, color, power, {angle = 80, soft = 0.7, reach = null, air = 1, radius = 0.08} = {}) { this.S.op('spot', this.p(...a), this.p(...b), color, power, angle, soft, reach, air, radius); return this; }
  /** A flat light nobody sees: at the point, shining along `to` of the frame, w along t, h across. */
  area(t, y, d, to, w, h, color, power, spread = 180) { this.S.op('area', this.p(t, y, d), this.v(...to), w, h, color, power, spread); return this; }
  probe(t, y, d) { this.S.op('probe', this.p(t, y, d)); return this; }
  thing(type, t0, t1, y0, y1, d0, d1) {
    const a = this.p(t0, y0, d0), b = this.p(t1, y1, d1), lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i]));
    const f = this.n[0] ? (this.n[0] > 0 ? '+x' : '-x') : this.n[1] > 0 ? '+z' : '-z';
    this.S.op('thing', type, [...lo, ...hi], f); return this;
  }

  // ---- the drawing layer: seen when the drawing is laid over the scene

  dim(a, b, why = null, text = null) {
    const A = this.p(...a), B = this.p(...b), L = Math.hypot(...A.map((v, i) => B[i] - v));
    this.S.draw.dims.push({a: A, b: B, text: text ?? String(Math.round(L * 1000)).replace(/(\d)(?=(\d{3})+$)/g, '$1 '), why}); return this;
  }
  zone(kind, name, t0, t1, d0, d1, {y0 = 0, y1 = 0, why = null, label = null} = {}) {
    const a = this.p(t0, y0, d0), b = this.p(t1, y1, d1);
    this.S.draw.zones.push({kind, name, min: a.map((v, i) => Math.min(v, b[i])), max: a.map((v, i) => Math.max(v, b[i])), why, label: label && this.p(...label)}); return this;
  }
  flow(kind, name, pts, n = 1) { this.S.draw.flows.push({kind, name, n, pts: pts.map((q) => this.p(...q))}); return this; }

  // ---- paint: a thin strip lies on a surface and takes its light

  /** A strip of paint on the floor. */
  line(t0, t1, d0, d1, mat, y = 0) { return this.box(t0, t1, y, y + 0.0025, d0, d1, mat, 0); }
  /** The outline of a place on the floor, w wide, inside the edge. */
  frameLine(t0, t1, d0, d1, w, mat) { this.line(t0, t1, d0, d0 + w, mat); this.line(t0, t1, d1 - w, d1, mat); this.line(t0, t0 + w, d0 + w, d1 - w, mat); this.line(t1 - w, t1, d0 + w, d1 - w, mat); return this; }
  /** Only the corners: the place of a thing that comes and goes. */
  corners(t0, t1, d0, d1, w, L, mat) {
    for (const [t, s] of [[t0, 1], [t1, -1]]) for (const [d, e] of [[d0, 1], [d1, -1]]) {
      this.line(Math.min(t, t + s * L), Math.max(t, t + s * L), Math.min(d, d + e * w), Math.max(d, d + e * w), mat);
      this.line(Math.min(t, t + s * w), Math.max(t, t + s * w), Math.min(d + e * w, d + e * L), Math.max(d + e * w, d + e * L), mat);
    }
    return this;
  }
  /** A dashed strip along t or d. */
  dashes(t0, t1, d0, d1, dash, gap, mat) {
    const along = Math.abs(t1 - t0) > Math.abs(d1 - d0), L = along ? t1 - t0 : d1 - d0, n = Math.max(1, Math.round((Math.abs(L) + gap) / (dash + gap))), step = (L + Math.sign(L) * gap) / n, k = step - Math.sign(L) * gap;
    for (let i = 0; i < n; i++) along ? this.line(t0 + step * i, t0 + step * i + k, d0, d1, mat) : this.line(t0, t1, d0 + step * i, d0 + step * i + k, mat);
    return this;
  }

  /**
   * What is written or drawn on a surface. `art(g, w, h)`: draws it in metres,
   * from the top left corner; `on`: 'floor' (read by a person who looks at the
   * back wall), 'wall', or [u, v] of the frame; o.turn: quarter turns on the
   * floor; o.glow: it shines (a screen, a lit sign), o.ppm: texels a metre.
   */
  ink(t, y, d, w, h, on, art, o = {}) {
    let u, v;
    if (on === 'floor') { [u, v] = [[[1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0]], [[-1, 0, 0], [0, 0, 1]], [[0, 0, -1], [-1, 0, 0]]][o.turn ?? 0]; }
    else if (on === 'wall') [u, v] = [[1, 0, 0], [0, 1, 0]];
    else [u, v] = on;
    const U = this.v(...u), V = this.v(...v), c = this.p(t, y, d);
    const n = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const p0 = c.map((q, i) => q - U[i] * w / 2 - V[i] * h / 2);
    const id = this.S.inks.length;
    this.S.inks.push({id, p0, u: U, v: V, n, w, h, art, glow: o.glow ?? 0, ppm: o.ppm ?? 256, rough: o.rough ?? 0.5, say: o.say});
    const lift = o.lift ?? 0.0014, q = p0.map((a, i) => a + U[i] * w + V[i] * h + n[i] * lift);
    this.S.op('ink', p0, q, n.map(Math.round), id, o.dens ?? 0);
    return this;
  }
}

/** A line through the points with round bends (Catmull-Rom), a point every `step`. */
export function smoothLine(P, step = 0.12) {
  if (P.length < 3) return P;
  const at = (i) => P[Math.max(0, Math.min(P.length - 1, i))], out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)], L = Math.hypot(...b.map((v, k) => c[k] - v)), n = Math.max(2, Math.ceil(L / step));
    for (let j = 0; j < n; j++) { const s = j / n; out.push(b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * s + (2 * a[k] - 5 * v + 4 * c[k] - e[k]) * s * s + (3 * v - a[k] - 3 * c[k] + e[k]) * s ** 3))); }
  }
  out.push(P[P.length - 1]);
  return out;
}
export {PI};
