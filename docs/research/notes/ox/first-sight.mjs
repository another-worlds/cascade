// From how far does a car coming the other way first show itself from behind the hills: this, not the radar, sets how far a radar is worth reaching (docs/design/things/console.md).
// Run: node first-sight.mjs HEIGHTS.bin BAKE.json    the same files as for silence-time.mjs. «Рысь» 24 m/s, eye and radar at 2.7 m; the other 18 m/s, 3.2 m high; both on one road.
import { readFileSync } from 'node:fs';
const [, , HF, BF] = process.argv, G = { x0: -6200, z0: -1200, s: 10, nx: 1221, nz: 921 }, buf = readFileSync(HF), H = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4), B = JSON.parse(readFileSync(BF)), MOON = 300e3;
const hgt = (x, z) => { const u = (x - G.x0) / G.s, v = (z - G.z0) / G.s, i = Math.max(0, Math.min(G.nx - 2, u | 0)), j = Math.max(0, Math.min(G.nz - 2, v | 0)), a = u - i, b = v - j, k = j * G.nx + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + G.nx] * (1 - a) + H[k + G.nx + 1] * a) * b; };
const see = (p, ah, q, bh) => { const D = Math.hypot(q[0] - p[0], q[1] - p[1]), A = hgt(...p) + ah, C = hgt(...q) + bh, m = Math.max(2, Math.ceil(D / G.s)); for (let i = 1; i < m; i++) { const t = i / m, s = t * D; if (hgt(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) > A + (C - A) * t - s * (D - s) / 2 / MOON) return false; } return true; };
const seen = []; // [metres, true: a hill cut the sight there, false: the road ended first, so he was seen at least that far]
for (const r of B.roads) for (const way of [r.P, [...r.P].reverse()]) for (let m = 5; m < way.length - 5; m += 5) {
  let last = 0;
  for (let t = 1; ; t++) { const a = m - Math.round(24 * t / 10), b = m + Math.round(18 * t / 10); if (a < 0 || b >= way.length) { seen.push([last, false]); break; } const d = Math.hypot(way[a][0] - way[b][0], way[a][1] - way[b][1]); if (!see(way[a], 2.7, way[b], 3.2)) { seen.push([last, true]); break; } last = d; }
}
// the share of meetings where he is in sight without a break from at least D metres; the roads that ended first are counted as far as they go (Kaplan and Meier)
seen.sort((x, y) => x[0] - y[0] || y[1] - x[1]); let S = 1; const C = seen.map(([d, cut], i) => { if (cut) S *= 1 - 1 / (seen.length - i); return [d, S]; }), at = (D) => { let v = 1; for (const [d, s] of C) if (d < D) v = s; else break; return v; }, q = (s) => (C.find((c) => c[1] <= s) ?? [Infinity])[0];
console.log(`meetings ${seen.length}, the road ended first in ${seen.filter((x) => !x[1]).length}`);
for (const D of [250, 500, 1000, 1400, 2000, 3000, 4000]) console.log(`in sight from ${D} m or farther: ${(100 * at(D)).toFixed(0)} %`);
console.log(`half of the meetings: from ${q(.5).toFixed(0)} m, that is ${(q(.5) / 42).toFixed(0)} s before; one of ten from ${q(.1).toFixed(0)} m or farther, ${(q(.1) / 42).toFixed(0)} s`);
