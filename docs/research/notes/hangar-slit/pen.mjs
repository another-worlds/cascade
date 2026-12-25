// A small pen for the sheets of the slit: SVG by hand, Russian labels, one look for all.
import {readFileSync} from 'node:fs';
export const C = {paper: '#f6f4ef', ink: '#1d2329', dim: '#6b7178', rock: '#d9d3c6', rock2: '#c6beae', air: '#fbfaf7', wall: '#aeb4b8', dark: '#4a5259', ship: '#2f6db3', cargo: '#c77700', people: '#2e7d4f', red: '#c23b2b', node: '#7a4fb5', warm: '#f3d9a8', steel: '#8d969c', pale: '#e6e9ea'};
const f = (v) => (Math.round(v * 10) / 10).toString(), esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const st = ({fill = 'none', stroke = 'none', w = 1.5, dash, op, cap}) => `fill="${fill}" stroke="${stroke}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}${op != null ? ` opacity="${op}"` : ''}${cap ? ` stroke-linecap="${cap}"` : ''}`;

export class Sheet {
  constructor(n, title, sub, w, h) { Object.assign(this, {w, h, n, title, b: []}); this.text(48, 62, `${n}. ${title}`, {size: 38, bold: true}); String(sub).split('\n').forEach((s, i) => this.text(48, 98 + i * 28, s, {size: 22, color: C.dim})); }
  add(s) { this.b.push(s); return this; }
  rect(x, y, w, h, o = {}) { if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } return this.add(`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${o.r ? ` rx="${o.r}"` : ''} ${st(o)}/>`); }
  line(p, o = {}) { return this.add(`<polyline points="${p.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" ${st({stroke: C.ink, ...o, fill: 'none'})} stroke-linejoin="round"${o.arrow ? ` marker-end="url(#a${o.arrow === true ? 'ink' : o.arrow})"` : ''}${o.both ? ` marker-start="url(#a${o.arrow === true ? 'ink' : o.arrow})"` : ''}/>`); }
  poly(p, o = {}) { return this.add(`<polygon points="${p.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" ${st(o)} stroke-linejoin="round"/>`); }
  circle(x, y, r, o = {}) { return this.add(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" ${st(o)}/>`); }
  text(x, y, s, {size = 20, color = C.ink, bold, al = 'start', rot, halo} = {}) { return this.add(`<text x="${f(x)}" y="${f(y)}" font-size="${size}" fill="${color}"${bold ? ' font-weight="700"' : ''}${al !== 'start' ? ` text-anchor="${al}"` : ''}${rot ? ` transform="rotate(${rot} ${f(x)} ${f(y)})"` : ''}${halo ? ` stroke="${halo === true ? C.paper : halo}" stroke-width="6" paint-order="stroke" stroke-linejoin="round"` : ''}>${esc(s)}</text>`); }
  lines(x, y, a, o = {}) { const s = o.size ?? 20; a.forEach((t, i) => this.text(x, y + i * s * 1.32, t, o)); return this; }
  /** A size between two points; `off` px aside. */
  dim(x0, y0, x1, y1, s, {off = 0, size = 20, color = C.ink, side = 1} = {}) {
    const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, nx = -uy, ny = ux, a = [x0 + nx * off, y0 + ny * off], b = [x1 + nx * off, y1 + ny * off];
    if (off) for (const [p, q] of [[[x0, y0], a], [[x1, y1], b]]) this.line([p, [q[0] + nx * 6 * Math.sign(off), q[1] + ny * 6 * Math.sign(off)]], {stroke: color, w: 1});
    this.line([a, b], {stroke: color, w: 1.6});
    for (const [x, y] of [a, b]) this.line([[x - (ux + nx) * 6, y - (uy + ny) * 6], [x + (ux + nx) * 6, y + (uy + ny) * 6]], {stroke: color, w: 2.4});
    const v = Math.abs(uy) > 0.7, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    return v ? this.text(mx + (side > 0 ? 10 : -10), my + size * 0.35, s, {size, color, al: side > 0 ? 'start' : 'end', halo: true, bold: true}) : this.text(mx, my + (side > 0 ? -9 : size + 6), s, {size, color, al: 'middle', halo: true, bold: true});
  }
  /** A note with a thin line to what it speaks of. */
  note(x, y, tx, ty, a, {size = 20, color = C.ink, al = 'start', bold} = {}) { const s = Array.isArray(a) ? a : [a], w = s[0].length * size * 0.56 + 8; this.line([[x, y], [tx + (al === 'end' ? 8 : al === 'middle' ? 0 : x > tx + w ? w : -8), ty - size * 0.35]], {stroke: color, w: 1.3}); this.circle(x, y, 4, {fill: color}); s.forEach((t, i) => this.text(tx, ty + i * size * 1.3, t, {size, color, al, halo: true, bold: bold && !i})); return this; }
  node(x, y, s) { this.circle(x, y, 21, {fill: C.node, stroke: '#fff', w: 3}); return this.text(x, y + 7, s, {size: 20, color: '#fff', bold: true, al: 'middle'}); }
  person(x, y, h, color = C.people) { return this.circle(x, y - h * 0.88, h * 0.12, {fill: color}).rect(x - h * 0.13, y - h * 0.74, h * 0.26, h * 0.74, {fill: color, r: 1}); }
  /** A small ship from above, nose along `rot` degrees (0: up). */
  ship(x, y, L, W, {rot = 0, fill = C.ship, op = 1} = {}) { const p = [[0, -.5], [.13, -.34], [.15, -.05], [.5, .16], [.5, .36], [.2, .34], [.17, .5], [-.17, .5], [-.2, .34], [-.5, .36], [-.5, .16], [-.15, -.05], [-.13, -.34]], a = rot * Math.PI / 180; return this.poly(p.map(([u, v]) => [x + u * W * Math.cos(a) - v * L * Math.sin(a), y + u * W * Math.sin(a) + v * L * Math.cos(a)]), {fill, stroke: '#fff', w: 1, op}); }
  /** The same ship from the side: x, y is the ground under its middle, the nose to `dir`. */
  side(x, y, L, H, {dir = 1, fill = C.ship} = {}) { const p = [[.5, .42], [.28, .62], [.1, .74], [-.12, .78], [-.3, .8], [-.42, 1], [-.48, 1], [-.42, .7], [-.5, .62], [-.5, .34], [-.3, .24], [.3, .24]]; this.poly(p.map(([u, v]) => [x + u * L * dir, y - v * H]), {fill, stroke: '#fff', w: 1}); for (const u of [-.28, .28]) this.line([[x + u * L, y - H * .25], [x + u * L, y]], {stroke: fill, w: Math.max(1.5, H * .05)}); return this; }
  /** A line drawing taken from the model (views/): w metres wide on px pixels; gives back the pen's place of a point, metres from the middle of the view. */
  view(name, x, y, px, w, at = import.meta.url) { const b = readFileSync(new URL(`./views/${name}.png`, at)), W = b.readUInt32BE(16), H = b.readUInt32BE(20), h = px * H / W, k = px / w; this.add(`<image x="${f(x)}" y="${f(y)}" width="${f(px)}" height="${f(h)}" href="data:image/png;base64,${b.toString('base64')}"/>`); return Object.assign((u, v) => [x + px / 2 + u * k, y + h / 2 - v * k], {k, h, x, y, px}); }
  /** The number of a mark on a drawing. */
  mark(x, y, s, tx = x, ty = y) { if (tx !== x || ty !== y) { this.line([[x, y], [tx, ty]], {stroke: C.red, w: 1.6}); this.circle(x, y, 4, {fill: C.red}); } const w = 16 + s.length * 11; this.rect(tx - w / 2, ty - 15, w, 30, {fill: C.red, stroke: '#fff', w: 2, r: 8}); return this.text(tx, ty + 6.5, s, {size: 18, color: '#fff', bold: true, al: 'middle'}); }
  legend(y, items, x = 48) { for (const [c, s] of items) { this.rect(x, y - 15, 26, 16, {fill: c, r: 3}); this.text(x + 34, y, s, {size: 20}); x += 34 + s.length * 10.6 + 34; } return this; }
  svg() {
    const heads = {ink: C.ink, ship: C.ship, cargo: C.cargo, people: C.people, red: C.red, node: C.node, dim: C.dim};
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" font-family="Segoe UI, Helvetica, Arial, sans-serif">\n<title>${esc(this.title)}</title>\n<defs>${Object.entries(heads).map(([k, c]) => `<marker id="a${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('')}<pattern id="rock" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="16" height="16" fill="${C.rock}"/><path d="M0 0V16" stroke="${C.rock2}" stroke-width="2.4"/></pattern><linearGradient id="haze" x1="0" x2="1"><stop offset="0" stop-color="${C.ship}" stop-opacity=".05"/><stop offset="1" stop-color="${C.ship}" stop-opacity=".34"/></linearGradient></defs>\n<rect width="${this.w}" height="${this.h}" fill="${C.paper}"/>\n${this.b.join('\n')}\n</svg>\n`;
  }
}
