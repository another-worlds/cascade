// The order of the paint on a floor. A mark is one thing with its rule: it says
// what is true here, and it is drawn from the thing it speaks of. The marks are
// laid by what a mistake costs: граница, запрет, место, путь, слово. What comes
// later gives way: a line is cut where it would meet a stronger one, a word goes
// to the nearest free spot. So nothing lies on anything (paint-check.mjs).
import {INK} from './pen.mjs';

export const RANKS = ['граница', 'запрет', 'место', 'путь', 'слово'];
const GAP = 0.07, EPS = 1e-6;
const hit = (a, b, g = 0) => a[0] < b[2] + g - EPS && a[2] > b[0] - g + EPS && a[1] < b[3] + g - EPS && a[3] > b[1] - g + EPS;
const norm = ([a, b, c, d]) => [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];

export class Paint {
  constructor(F) { this.F = F; this.taken = []; this.ways = []; this.rules = []; this.lost = []; this.rank = 0; }
  /** From here on the marks are of this rank; the order is not turned back. */
  stage(name) { const k = RANKS.indexOf(name); if (k < this.rank) throw new Error(`paint: ${name} after ${RANKS[this.rank]}`); this.rank = k; return this; }
  /** The rule a mark stands for: who may not do what here, and when. */
  rule(name, says, r, o = {}) { this.rules.push({name, says, r: norm(r), rank: RANKS[this.rank], ...o}); return this; }
  /** Kept for a mark that somebody else draws, or for a thing that stands there. */
  keep(...r) { this.taken.push(norm(r)); return this; }
  free(r, gap = GAP) { return !this.taken.some((q) => hit(r, q, gap)); }

  /** A strip, cut where a stronger mark lies. */
  strip(t0, t1, d0, d1, mat, {min = 0.2, gap = GAP} = {}) {
    const r = norm([t0, d0, t1, d1]), along = r[2] - r[0] > r[3] - r[1] ? 0 : 1, own = [];
    let bits = [[r[along], r[along + 2]]];
    for (const q of this.taken) if (hit(r, q, gap)) bits = bits.flatMap(([a, b]) => [[a, Math.min(b, q[along] - gap)], [Math.max(a, q[along + 2] + gap), b]].filter(([x, y]) => y - x > EPS));
    for (const [a, b] of bits) { if (b - a < min && bits.length > 1) continue; const s = along ? [r[0], a, r[2], b] : [a, r[1], b, r[3]]; this.F.line(s[0], s[2], s[1], s[3], mat); own.push(s); }
    this.taken.push(...own); return this;
  }
  frame(t0, t1, d0, d1, w, mat) { const own = [[t0, t1, d0, d0 + w], [t0, t1, d1 - w, d1], [t0, t0 + w, d0 + w, d1 - w], [t1 - w, t1, d0 + w, d1 - w]]; for (const [a, b, c, e] of own) { this.F.line(a, b, c, e, mat); } for (const [a, b, c, e] of own) this.taken.push([a, c, b, e]); return this; }
  corners(t0, t1, d0, d1, w, L, mat) {
    this.F.corners(t0, t1, d0, d1, w, L, mat);
    for (const [t, s] of [[t0, 1], [t1, -1]]) for (const [d, e] of [[d0, 1], [d1, -1]]) this.keep(t, d, t + s * L, d + e * w).keep(t, d, t + s * w, d + e * L);
    return this;
  }
  /** A ring of dashes; a dash that would touch a stronger mark is left out. */
  ring(t, d, r0, r1, a0, a1, mat, {dash = 0, gap = 0, y} = {}) {
    const n = dash ? Math.max(1, Math.round(r1 * Math.abs(a1 - a0) / (dash + gap))) : Math.max(8, Math.round(r1 * Math.abs(a1 - a0) / 0.4)), fill = dash ? dash / (dash + gap) : 1, own = [];
    for (let i = 0; i < n; i++) {
      const b0 = a0 + (a1 - a0) * i / n, b1 = b0 + (a1 - a0) / n * fill, P = [b0, (b0 + b1) / 2, b1].flatMap((a) => [r0, r1].map((r) => [t + Math.cos(a) * r, d + Math.sin(a) * r]));
      const r = [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))];
      if (!this.free(r, 0.03)) continue;
      this.F.arc(t, d, r0, r1, b0, b1, mat, {y}); own.push(r);
    }
    this.taken.push(...own); return this;
  }
  /** Hatch or a plate at its own place: it does not move, so a clash is an error of the plan. */
  plate(t, d, w, h, art, o = {}) { const r = this.box(t, d, w, h, o.turn); if (!this.free(r, 0)) this.lost.push(`${o.say ?? 'plate'} at ${t.toFixed(2)} ${d.toFixed(2)}`); this.F.ink(t, o.y ?? 0, d, w, h, 'floor', art, o); this.taken.push(r); return this; }
  box(t, d, w, h, turn = 0) { const [a, b] = turn % 2 ? [h, w] : [w, h]; return [t - a / 2, d - b / 2, t + a / 2, d + b / 2]; }
  /** Words: the first spot of the list, [t, d, turn], where nothing lies yet. */
  word(say, spots, w, h, art, o = {}) {
    for (const [t, d, turn = 0] of spots) { const r = this.box(t, d, w, h, turn); if (!this.free(r, o.gap ?? 0.05)) continue; this.F.ink(t, o.y ?? 0, d, w, h, 'floor', art, {...o, turn, say}); this.taken.push(r); return [t, d, turn]; }
    this.lost.push(say); return null;
  }

  // ---- ways: a band with two edges; where bands of one kind meet they are one band

  /** A way along straight legs; `kind`: people or carts. The edges are drawn by layWays(). */
  way(kind, pts, w, o = {}) {
    const h = w / 2, N = pts.length - 1;
    for (let i = 1; i <= N; i++) {
      const [a, b] = [pts[i - 1], pts[i]], v = Math.abs(a[0] - b[0]) < EPS, k = v ? 1 : 0, r = norm([...a, ...b]);
      r[1 - k] -= h; r[3 - k] += h;
      const back = i > 1 ? h : 0, ahead = i < N ? h : 0, up = a[k] < b[k];      // a corner is a full square
      r[k] -= up ? back : ahead; r[k + 2] += up ? ahead : back;
      this.ways.push({kind, w, v, a, b, first: i === 1, last: i === N, r, ...o});
    }
    return this;
  }
  /**
   * The edges of all ways. Carts give way to people: their band stops at a line
   * before the people's band, and the people's edges open into bars over it.
   */
  layWays({people = 'mark_g', carts = 'mark_w', t = 0.1} = {}) {
    const cross = [];
    for (const c of this.ways) if (c.kind === 'carts') for (const p of this.ways) if (p.kind === 'people' && hit(c.r, p.r)) cross.push({c, p, r: [Math.max(c.r[0], p.r[0]), Math.max(c.r[1], p.r[1]), Math.min(c.r[2], p.r[2]), Math.min(c.r[3], p.r[3])]});
    for (const {c, p, r} of cross) {
      const L = c.v ? r[2] - r[0] : r[3] - r[1], n = Math.max(2, Math.round(L / 0.44));      // bars lie along the carts' way
      for (let i = 0; i < n; i++) { const a = (i + 0.25) * L / n, b = (i + 0.75) * L / n; c.v ? this.strip(r[0] + a, r[0] + b, p.r[1] + 0.02, p.r[3] - 0.02, people) : this.strip(p.r[0] + 0.02, p.r[2] - 0.02, r[1] + a, r[1] + b, people); }
      const g = 0.28, s = 0.2, one = this.ways.filter((q) => q.kind === 'carts' && hit(q.r, r, 1));
      for (const q of one) for (const e of [-1, 1]) {
        if (c.v) { const y = e < 0 ? p.r[1] - g - s : p.r[3] + g; if (y > c.r[1] && y + s < c.r[3]) this.strip(c.r[0] + t + 0.05, c.r[2] - t - 0.05, y, y + s, carts); }
        else { const x = e < 0 ? p.r[0] - g - s : p.r[2] + g; if (x > c.r[0] && x + s < c.r[2]) this.strip(x, x + s, c.r[1] + t + 0.05, c.r[3] - t - 0.05, carts); }
      }
    }
    for (const kind of ['people', 'carts']) for (const w of this.ways) {
      if (w.kind !== kind) continue;
      const [x0, z0, x1, z1] = w.r, edges = w.v ? [[x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]] : [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1]];
      if (!w.first) edges.push(...(w.v ? [[x0, w.a[1] < w.b[1] ? z0 : z1 - t, x1, w.a[1] < w.b[1] ? z0 + t : z1]] : [[w.a[0] < w.b[0] ? x0 : x1 - t, z0, w.a[0] < w.b[0] ? x0 + t : x1, z1]]));
      if (!w.last) edges.push(...(w.v ? [[x0, w.a[1] < w.b[1] ? z1 - t : z0, x1, w.a[1] < w.b[1] ? z1 : z0 + t]] : [[w.a[0] < w.b[0] ? x1 - t : x0, z0, w.a[0] < w.b[0] ? x1 : x0 + t, z1]]));
      for (const e of edges) {
        const k = e[2] - e[0] > e[3] - e[1] ? 0 : 1;
        let bits = [[e[k], e[k + 2]]];
        // An edge is not drawn inside another band: of its kind (one way) or, for carts, of the people.
        for (const q of this.ways) if (q !== w && (q.kind === kind || kind === 'carts' || cross.some((c) => c.c === q && c.p === w))) {
          const g = q.kind === kind ? -t - EPS : kind === 'carts' ? 0.24 : 0, b = [q.r[0] - g, q.r[1] - g, q.r[2] + g, q.r[3] + g];
          if (hit(e, b)) bits = bits.flatMap(([a, c]) => [[a, Math.min(c, b[k])], [Math.max(a, b[k + 2]), c]].filter(([x, y]) => y - x > 0.2));
        }
        for (const [a, b] of bits) {
          const n = Math.max(1, Math.round((b - a + 0.45) / (w.solid ? b - a + 0.45 : 1.35))), step = (b - a + 0.45) / n;
          for (let i = 0; i < n; i++) { const s = a + step * i, r = k ? [e[0], s, e[2], s + step - 0.45] : [s, e[1], s + step - 0.45, e[3]]; if (this.free(r, w.solid ? 0 : 0.05)) { this.F.line(r[0], r[2], r[1], r[3], kind === 'people' ? people : carts); this.taken.push(r); } else this.strip(r[0], r[2], r[1], r[3], kind === 'people' ? people : carts); }
        }
      }
    }
    return this;
  }
}

/** Spots along an axis, from the wanted place outwards. */
export const near = (want, lo, hi, make, step = 0.1) => { const out = []; for (let v = lo; v <= hi + EPS; v += step) out.push(v); return out.sort((a, b) => Math.abs(a - want) - Math.abs(b - want)).map(make); };
export {INK};
