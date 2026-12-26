// What the sheets of the places share: a plan in metres, words, marks, paths.
import fs from 'node:fs';
export const C = { ink: '#1b2733', soft: '#5b6b7a', paper: '#f6f4ef', box: '#fff', yard: '#e7e3da', road: '#d6d0c4', hatch: '#b98a1a', steel: '#c9d2da', red: '#b5362b', water: '#2f7fb8', rock: '#cfc4b0', dash: '#6b6255' };
export const n = (x, k = 0) => Number(x).toFixed(k).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const len = p => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
export class Sheet {
  constructor({ w, h, title, sub, name, k, x0, z0, dx = 0, dy = 0, colours = {} }) {
    Object.assign(this, { w, h, name, k, out: [] }); this.X = x => (x + x0) * k + dx; this.Z = z => (z + z0) * k + dy;
    const tips = { ...colours, road: C.dash };
    this.out.push(`<defs><pattern id="h" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f3e3b4"/><rect width="5" height="10" fill="${C.hatch}"/></pattern>${Object.entries(tips).map(([id, c]) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${c}"/></marker>`).join('')}</defs><rect width="${w}" height="${h}" fill="${C.paper}"/>`);
    this.text(28, 36, title, { s: 24, b: 1 }); this.text(28, 57, sub, { c: C.soft });
  }
  text(x, y, s, o = {}) { this.out.push(`<text x="${(+x).toFixed(1)}" y="${(+y).toFixed(1)}" font-size="${o.s || 14}" fill="${o.c || C.ink}"${o.b ? ' font-weight="700"' : ''}${o.a ? ` text-anchor="${o.a}"` : ''}>${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`); }
  at(x, z, s, o) { this.text(this.X(x), this.Z(z), s, o); }
  raw(x, y, w, h, o = {}) { this.out.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${o.f || 'none'}" stroke="${o.l || 'none'}" stroke-width="${o.w || 1}"${o.r ? ` rx="${o.r}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}${o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`); }
  rect(a, b, o) { this.raw(this.X(a[0]), this.Z(a[1]), (b[0] - a[0]) * this.k, (b[1] - a[1]) * this.k, o); }
  solid(s, o) { this.rect([s.min[0], s.min[2]], [s.max[0], s.max[2]], o); }
  circle(x, z, r, o = {}) { this.out.push(`<circle cx="${this.X(x).toFixed(1)}" cy="${this.Z(z).toFixed(1)}" r="${(r * this.k).toFixed(1)}" fill="${o.f || 'none'}" stroke="${o.l || 'none'}" stroke-width="${o.w || 1.5}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`); }
  path(px, o = {}) { this.out.push(`<path d="M${px.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')}${o.z ? 'Z' : ''}" fill="${o.f || 'none'}" stroke="${o.c || 'none'}" stroke-width="${o.w || 2}" stroke-linejoin="round" stroke-linecap="round"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.m ? ` marker-end="url(#${o.m})"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`); }
  line(p, o) { this.path(p.map(q => [this.X(q[0]), this.Z(q[1])]), o); }
  lane(p, w = 24) { this.line(p, { c: C.road, w }); this.line(p, { c: C.dash, w: 2, d: '10 6', m: 'road' }); }
  /** The ways of the people: {key: [who, name, colour, points, words]} with letters. */
  walks(P) { const on = []; Object.entries(P).forEach(([k, p], i) => { this.line(p[3], { c: '#fff', w: 6, o: 0.8 }); this.line(p[3], { c: p[2], w: 3, m: k }); const j = Math.min(p[5] ?? 2, p[3].length - 1), q = p[3][j], r = p[3][j - 1]; on.push([this.X((q[0] + r[0]) / 2), this.Z((q[1] + r[1]) / 2), 'АБВГДЕЖЗ'[i], p[2]]); }); for (const b of on) this.badge(...b); /* the letters lie over all the lines */ }
  badge(x, y, s, c) { this.out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${c}"/>`); this.text(x, y + 5, s, { s: 14, a: 'middle', b: 1, c: '#fff' }); }
  tag(x, y, s) { this.raw(x - 11, y - 10, 22, 20, { f: '#fff6da', l: C.hatch, w: 1.8, r: 4 }); this.text(x, y + 5, s, { s: 13, a: 'middle', b: 1 }); }
  marks(M) { for (const m of M) this.tag(this.X(m[1]), this.Z(m[2]), m[0]); }
  // the column of words
  column(x, y, max) { this.cx = x; this.cy = y; this.max = max; }
  head(s) { this.cy += 12; this.text(this.cx, this.cy, s, { s: 18, b: 1 }); this.cy += 24; }
  static wrap(s, m) { const o = ['']; for (const q of s.split(' ')) { if ((o.at(-1) + ' ' + q).length > m) o.push(q); else o[o.length - 1] = (o.at(-1) + ' ' + q).trim(); } return o; }
  words(list, o = {}) { for (const s of list) for (const r of Sheet.wrap(s, this.max)) { this.text(this.cx, this.cy, r, { s: 15, ...o }); this.cy += 21; } }
  who(P, speed) { Object.values(P).forEach((p, i) => { this.badge(this.cx + 10, this.cy - 5, 'АБВГДЕЖЗ'[i], p[2]); const m = len(p[3]); this.text(this.cx + 30, this.cy, `${p[0]}${p[1] ? ` (${p[1]})` : ''}, ${n(m)} м, ${n(m / speed)} с`, { s: 15, b: 1 }); this.cy += 18; for (const s of Sheet.wrap(p[4], this.max)) { this.text(this.cx + 30, this.cy, s, { c: C.soft }); this.cy += 18; } this.cy += 4; }); }
  legend(M) { for (const m of M) { this.tag(this.cx + 11, this.cy - 5, m[0]); this.text(this.cx + 30, this.cy, m[3] + (m[6] && m[6] !== '–' ? `, буква ${m[6]}` : ''), { b: 1 }); this.cy += 17; this.text(this.cx + 30, this.cy, `${m[4]}; ${m[5]} м`, { s: 13, c: C.soft }); this.cy += 21; } }
  pairs(list, indent = 110) { for (const [a, b] of list) { this.text(this.cx, this.cy, a, { b: 1 }); const r = Sheet.wrap(b, this.max - Math.round(indent / 8)); r.forEach((s, i) => this.text(this.cx + indent, this.cy + i * 18, s, { c: C.soft })); this.cy += r.length * 18 + 4; } }
  save(url, label) { fs.writeFileSync(url, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" font-family="'Segoe UI', 'Noto Sans', Arial, sans-serif" role="img" aria-label="${label}">\n${this.out.join('\n')}\n</svg>\n`); console.log(this.name, 'column ends at', Math.round(this.cy), 'of', this.h); }
}
