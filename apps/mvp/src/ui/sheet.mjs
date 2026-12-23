// A canvas that paints only what changed.
//
// A page of a panel draws itself whole every time (panel.mjs): short to write
// and never out of date. But 1600 × 1000 points painted by the processor take
// 20 ms and their way to the card 15 more, so the picture stumbled at every
// row the cursor touched (measured 23.12). Here the calls of a page are only
// written down. The list is compared with the last one; what differs is painted
// again inside its own boxes, and only these boxes go to the card. Window
// systems call it damage.
//
//   const s = createSheet(w, h)       s.canvas, s.ctx: looks like a 2D context, pages draw with it
//   s.begin(); page(s.ctx); s.end()   what has to be painted is known now
//   s.paint(ms)                       paint it, at most about `ms`; true when all is painted
//   s.send(renderer, texture)         the card gets the boxes painted since the last time
//
// A shape kept and drawn often is a `new Shape()`: a Path2D that knows its box
// and its number. A picture drawn on a page tells its version in
// `canvas.version`; without one it counts as new every time (right, but slow).

// ---------- numbers for what is drawn: two mixes, 53 bits together ----------
let ha = 0, hb = 0, serial = 0;
const names = new Map();
function nameOf(s) {
  let i = names.get(s);
  if (i === undefined) { if (names.size > 60_000) names.clear(); names.set(s, i = ++serial); }
  return i;
}
const start = () => { ha = 0x811c9dc5 | 0; hb = 0x9e3779b9 | 0; };
const mix = (v) => { ha = Math.imul(ha ^ v, 16777619); hb = Math.imul(hb ^ (v + 0x7ed55d16), 0x5bd1e995); hb ^= hb >>> 15; };
const num = (x) => mix(Math.round(x * 1024));
const total = () => (ha >>> 0) * 2097152 + (hb >>> 11);
const paintNo = (p) => { if (typeof p === 'string') mix(nameOf(p)); else if (p?.a !== undefined) { mix(p.a); mix(p.b); } else mix(++serial); };

// ---------- shapes ----------
const none = () => {};
/** Outside a browser (the unit checks) a shape only keeps its box and its number. */
const Path = globalThis.Path2D ?? class {};
for (const k of ['moveTo', 'lineTo', 'closePath', 'rect', 'roundRect', 'arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo', 'addPath']) if (!Path.prototype[k]) Path.prototype[k] = none;
const ids = new WeakMap();
const idOf = (o) => { let i = ids.get(o); if (!i) ids.set(o, i = ++serial); return i; };

/** A Path2D that knows its box [x0, y0, x1, y1] and its number. From a string `d` it needs the box told. */
export class Shape extends Path {
  constructor(d, box = null) {
    if (d === undefined) super(); else super(d);
    this.a = 0x811c9dc5 | 0; this.b = 0x9e3779b9 | 0;
    this.x0 = this.y0 = Infinity; this.x1 = this.y1 = -Infinity;
    /** The one rectangle this shape is, [x, y, w, h, corner radius], or null: a clip by it is left out where it cuts nothing. */
    this.one = null; this.parts = 0; this.used = false;
    if (d instanceof Shape) { for (const k of ['a', 'b', 'x0', 'y0', 'x1', 'y1', 'one', 'parts']) this[k] = d[k]; } else if (d !== undefined) {
      this.no(nameOf(String(d)));
      [this.x0, this.y0, this.x1, this.y1] = box ?? [-Infinity, -Infinity, Infinity, Infinity];
    }
  }
  no(v) { this.a = Math.imul(this.a ^ v, 16777619); this.b = Math.imul(this.b ^ (v + 0x7ed55d16), 0x5bd1e995); this.b ^= this.b >>> 15; }
  xy(k, x, y) { this.no(k); this.no(Math.round(x * 1024)); this.no(Math.round(y * 1024)); this.parts++; }
  at(x, y) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
  moveTo(x, y) { super.moveTo(x, y); this.xy(1, x, y); this.at(x, y); }
  lineTo(x, y) { super.lineTo(x, y); this.xy(2, x, y); this.at(x, y); }
  closePath() { super.closePath(); this.no(3); this.parts++; }
  rect(x, y, w, h) { super.rect(x, y, w, h); this.xy(4, x, y); this.xy(0, w, h); this.at(x, y); this.at(x + w, y + h); this.one = this.parts === 2 ? [x, y, w, h, 0] : null; }
  roundRect(x, y, w, h, r = 0) {
    super.roundRect(x, y, w, h, r);
    this.xy(5, x, y); this.xy(0, w, h);
    for (const v of Array.isArray(r) ? r : [r]) this.no(Math.round((v?.x ?? v) * 1024));
    this.at(x, y); this.at(x + w, y + h);
    this.one = this.parts === 2 && typeof r === 'number' ? [x, y, w, h, r] : null;
  }
  arc(x, y, r, a0, a1, back = false) { super.arc(x, y, r, a0, a1, back); this.xy(6, x, y); this.xy(back ? 1 : 0, r, a0 * 16); this.no(Math.round(a1 * 16384)); this.at(x - r, y - r); this.at(x + r, y + r); }
  ellipse(x, y, rx, ry, turn, a0, a1, back = false) {
    super.ellipse(x, y, rx, ry, turn, a0, a1, back);
    this.xy(7, x, y); this.xy(back ? 1 : 0, rx, ry); this.xy(0, turn * 16, a0 * 16); this.no(Math.round(a1 * 16384));
    const r = Math.max(rx, ry); this.at(x - r, y - r); this.at(x + r, y + r);
  }
  arcTo(x1, y1, x2, y2, r) { super.arcTo(x1, y1, x2, y2, r); this.xy(8, x1, y1); this.xy(0, x2, y2); this.no(Math.round(r * 1024)); this.at(x1, y1); this.at(x2, y2); }
  quadraticCurveTo(cx, cy, x, y) { super.quadraticCurveTo(cx, cy, x, y); this.xy(9, cx, cy); this.xy(0, x, y); this.at(cx, cy); this.at(x, y); }
  bezierCurveTo(ax, ay, bx, by, x, y) { super.bezierCurveTo(ax, ay, bx, by, x, y); this.xy(10, ax, ay); this.xy(0, bx, by); this.xy(0, x, y); this.at(ax, ay); this.at(bx, by); this.at(x, y); }
}

// ---------- the context that writes down ----------
const CLEAR = 1, RECT = 2, FRAME = 3, FILL = 4, STROKE = 5, TEXT = 6, OUTLINE = 7, IMAGE = 8;
const STATE = {
  fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', miterLimit: 10, lineDashOffset: 0,
  font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', letterSpacing: '0px', globalAlpha: 1, globalCompositeOperation: 'source-over',
  shadowColor: 'rgba(0, 0, 0, 0)', shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, filter: 'none', imageSmoothingEnabled: true, imageSmoothingQuality: 'low',
  _m: [1, 0, 0, 1, 0, 0], _dash: [], _clip: null,
};
const KEYS = Object.keys(STATE);
const times = (p, q) => [p[0] * q[0] + p[2] * q[1], p[1] * q[0] + p[3] * q[1], p[0] * q[2] + p[2] * q[3], p[1] * q[2] + p[3] * q[3], p[0] * q[4] + p[2] * q[5] + p[4], p[1] * q[4] + p[3] * q[5] + p[5]];
const back = (m) => { const d = 1 / (m[0] * m[3] - m[1] * m[2]); return [m[3] * d, -m[1] * d, -m[2] * d, m[0] * d, (m[2] * m[5] - m[3] * m[4]) * d, (m[1] * m[4] - m[0] * m[5]) * d]; };
const same = (p, q) => p === q || (p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3] && p[4] === q[4] && p[5] === q[5]);
/** The box of [x0, y0, x1, y1] under the matrix m. */
function under(m, x0, y0, x1, y1) {
  if (m[1] === 0 && m[2] === 0) {
    const a = m[0] * x0 + m[4], b = m[0] * x1 + m[4], c = m[3] * y0 + m[5], d = m[3] * y1 + m[5];
    return [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)];
  }
  if (![x0, y0, x1, y1].every(Number.isFinite)) return [-Infinity, -Infinity, Infinity, Infinity];
  const X = [m[0] * x0 + m[2] * y0, m[0] * x1 + m[2] * y0, m[0] * x0 + m[2] * y1, m[0] * x1 + m[2] * y1], Y = [m[1] * x0 + m[3] * y0, m[1] * x1 + m[3] * y0, m[1] * x0 + m[3] * y1, m[1] * x1 + m[3] * y1];
  return [Math.min(...X) + m[4], Math.min(...Y) + m[5], Math.max(...X) + m[4], Math.max(...Y) + m[5]];
}

class Writer {
  constructor(real, w, h) {
    Object.assign(this, STATE);
    this.canvas = real.canvas; this.real = real; this.w = w; this.h = h;
    this.ops = []; this.stack = []; this.path = new Shape(); this.pathM = null;
    this.sizes = new Map(); // font and text → its measures
  }
  /** A new list. Every page starts with the same styles, so that nothing on it hangs on what was drawn before. */
  begin() { Object.assign(this, STATE); this.ops = []; this.stack.length = 0; this.path = new Shape(); this.pathM = null; }

  save() { const s = {}; for (const k of KEYS) s[k] = this[k]; this.stack.push(s); }
  restore() { const s = this.stack.pop(); if (s) Object.assign(this, s); }
  setTransform(a, b, c, d, e, f) { this._m = typeof a === 'object' ? [a.a, a.b, a.c, a.d, a.e, a.f] : [a, b, c, d, e, f]; }
  resetTransform() { this._m = STATE._m; }
  getTransform() { return new DOMMatrix(this._m); }
  transform(a, b, c, d, e, f) { this._m = times(this._m, [a, b, c, d, e, f]); }
  translate(x, y) { const m = this._m; this._m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  scale(x, y) { const m = this._m; this._m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]]; }
  rotate(t) { const c = Math.cos(t), s = Math.sin(t); this._m = times(this._m, [c, s, -s, c, 0, 0]); }
  setLineDash(d) { this._dash = d.slice(); }
  getLineDash() { return this._dash.slice(); }

  // ---- the path in work
  beginPath() { this.path = new Shape(); this.pathM = null; }
  /** The path to add to: its own copy if a call already keeps it, and in the axes of now. */
  way() {
    if (this.pathM && !same(this.pathM, this._m)) this.path = this.turned(this.path, this.pathM, this._m);
    else if (this.path.used) this.path = new Shape(this.path);
    this.pathM = this._m;
    return this.path;
  }
  /** The same line on the canvas, written in the axes `to`. */
  turned(p, from, to) {
    const m = times(back(to), from), q = new Shape();
    q.addPath(p, new DOMMatrix(m));
    q.no(p.a); q.no(p.b); for (const v of m) q.no(Math.round(v * 65536));
    [q.x0, q.y0, q.x1, q.y1] = under(m, p.x0, p.y0, p.x1, p.y1); q.parts = p.parts + 9;
    return q;
  }
  moveTo(x, y) { this.way().moveTo(x, y); }
  lineTo(x, y) { this.way().lineTo(x, y); }
  closePath() { this.way().closePath(); }
  rect(x, y, w, h) { this.way().rect(x, y, w, h); }
  roundRect(x, y, w, h, r) { this.way().roundRect(x, y, w, h, r); }
  arc(...a) { this.way().arc(...a); }
  ellipse(...a) { this.way().ellipse(...a); }
  arcTo(...a) { this.way().arcTo(...a); }
  quadraticCurveTo(...a) { this.way().quadraticCurveTo(...a); }
  bezierCurveTo(...a) { this.way().bezierCurveTo(...a); }
  /** The path of a call: the given one or the one in work, in the axes of now. */
  pick(p) {
    if (p) return p;
    if (this.pathM && !same(this.pathM, this._m)) return this.turned(this.path, this.pathM, this._m);
    this.path.used = true;
    return this.path;
  }

  // ---- calls
  /** Write a call down: its box in the axes of now, `pad` round it. Null when nothing of it can be seen. */
  put(kind, x0, y0, x1, y1, pad = 0) {
    const m = this._m, c = this._clip, b = under(m, x0 - pad, y0 - pad, x1 + pad, y1 + pad), glow = this.shadowBlur || this.shadowOffsetX || this.shadowOffsetY;
    if (glow) { const s = this.shadowBlur * 1.6 + 1; b[0] += Math.min(0, this.shadowOffsetX) - s; b[1] += Math.min(0, this.shadowOffsetY) - s; b[2] += Math.max(0, this.shadowOffsetX) + s; b[3] += Math.max(0, this.shadowOffsetY) + s; }
    const X0 = Math.max(c ? c.x0 : 0, Math.floor(b[0]) - 1), Y0 = Math.max(c ? c.y0 : 0, Math.floor(b[1]) - 1), X1 = Math.min(c ? c.x1 : this.w, Math.ceil(b[2]) + 1), Y1 = Math.min(c ? c.y1 : this.h, Math.ceil(b[3]) + 1);
    if (!(X0 < X1 && Y0 < Y1)) return null;
    start(); mix(kind);
    for (let i = 0; i < 4; i++) mix(Math.round(m[i] * 65536));
    mix(Math.round(m[4] * 256)); mix(Math.round(m[5] * 256));
    if (c) { mix(c.a); mix(c.b); }
    if (kind !== CLEAR) {
      mix(Math.round(this.globalAlpha * 4096)); if (this.globalCompositeOperation !== 'source-over') mix(nameOf(this.globalCompositeOperation)); if (this.filter !== 'none') mix(nameOf(this.filter));
      if (glow) { mix(nameOf(this.shadowColor)); num(this.shadowBlur); num(this.shadowOffsetX); num(this.shadowOffsetY); }
    }
    const op = {
      kind, n: 0, x0: X0, y0: Y0, x1: X1, y1: Y1, m, clip: c, alpha: Math.max(0, Math.min(1, this.globalAlpha)), mode: this.globalCompositeOperation, filter: this.filter,
      glow: glow ? [this.shadowColor, this.shadowBlur, this.shadowOffsetX, this.shadowOffsetY] : null, paint: null, pen: null, p: null, q: null, rule: 'nonzero', font: null,
    };
    this.ops.push(op);
    return op;
  }
  /** The stroke's own numbers. */
  pen(op) {
    op.paint = this.strokeStyle; paintNo(op.paint);
    op.pen = [this.lineWidth, this.lineCap, this.lineJoin, this.miterLimit, this._dash, this.lineDashOffset];
    num(this.lineWidth); mix(nameOf(this.lineCap)); mix(nameOf(this.lineJoin));
    if (this._dash.length) { for (const d of this._dash) num(d); num(this.lineDashOffset); }
  }
  clearRect(x, y, w, h) { const op = this.put(CLEAR, x, y, x + w, y + h); if (op) { op.q = [x, y, w, h]; num(x); num(y); num(w); num(h); op.n = total(); } }
  fillRect(x, y, w, h) { const op = this.put(RECT, x, y, x + w, y + h); if (op) { op.q = [x, y, w, h]; num(x); num(y); num(w); num(h); op.paint = this.fillStyle; paintNo(op.paint); op.n = total(); } }
  strokeRect(x, y, w, h) { const op = this.put(FRAME, x, y, x + w, y + h, this.lineWidth); if (op) { op.q = [x, y, w, h]; num(x); num(y); num(w); num(h); this.pen(op); op.n = total(); } }
  /** A path's number: a Shape's own, or that a Path2D from elsewhere got when it was first seen (it must not change after). */
  shapeNo(p) { if (p.a !== undefined) { mix(p.a); mix(p.b); } else mix(idOf(p)); }
  fill(p, rule) {
    if (typeof p === 'string') { rule = p; p = undefined; }
    p = this.pick(p);
    const known = p.x0 !== undefined, op = this.put(FILL, known ? p.x0 : -Infinity, known ? p.y0 : -Infinity, known ? p.x1 : Infinity, known ? p.y1 : Infinity);
    if (op) { op.p = p; op.rule = rule ?? 'nonzero'; if (rule === 'evenodd') mix(7); this.shapeNo(p); op.paint = this.fillStyle; paintNo(op.paint); op.n = total(); }
  }
  stroke(p) {
    p = this.pick(p);
    const known = p.x0 !== undefined, pad = this.lineWidth * (this.lineJoin === 'miter' && !p.one ? 2.2 : 0.75);
    const op = this.put(STROKE, known ? p.x0 : -Infinity, known ? p.y0 : -Infinity, known ? p.x1 : Infinity, known ? p.y1 : Infinity, pad);
    if (op) { op.p = p; this.shapeNo(p); this.pen(op); op.n = total(); }
  }
  clip(p, rule) {
    if (typeof p === 'string') { rule = p; p = undefined; }
    p = this.pick(p);
    const up = this._clip, m = this._m, known = p.x0 !== undefined, b = known ? under(m, p.x0, p.y0, p.x1, p.y1) : [-Infinity, -Infinity, Infinity, Infinity];
    start(); mix(99); if (up) { mix(up.a); mix(up.b); }
    for (const v of m) mix(Math.round(v * 4096));
    this.shapeNo(p); if (rule === 'evenodd') mix(7);
    this._clip = {
      up, p, m, rule: rule ?? 'nonzero', a: ha, b: hb, one: p.one && m[1] === 0 && m[2] === 0 ? under(m, p.one[0], p.one[1], p.one[0] + p.one[2], p.one[1] + p.one[3]).concat(p.one[4] * Math.abs(m[0])) : null,
      x0: Math.max(up ? up.x0 : 0, Math.floor(b[0])), y0: Math.max(up ? up.y0 : 0, Math.floor(b[1])), x1: Math.min(up ? up.x1 : this.w, Math.ceil(b[2])), y1: Math.min(up ? up.y1 : this.h, Math.ceil(b[3])),
    };
  }
  measureText(s) {
    s = String(s);
    let of = this.sizes.get(this.font);
    if (!of) { if (this.sizes.size > 200) this.sizes.clear(); this.sizes.set(this.font, of = new Map()); }
    let t = of.get(s);
    if (!t) {
      const r = this.real;
      r.save(); r.font = this.font; r.textAlign = 'left'; r.textBaseline = 'alphabetic';
      const q = r.measureText(s);
      r.restore();
      if (of.size > 4000) of.clear();
      of.set(s, t = {width: q.width, actualBoundingBoxLeft: q.actualBoundingBoxLeft ?? 0, actualBoundingBoxRight: q.actualBoundingBoxRight ?? q.width, actualBoundingBoxAscent: q.actualBoundingBoxAscent ?? 40, actualBoundingBoxDescent: q.actualBoundingBoxDescent ?? 12, fontBoundingBoxAscent: q.fontBoundingBoxAscent ?? 40, fontBoundingBoxDescent: q.fontBoundingBoxDescent ?? 12});
    }
    return t;
  }
  words(kind, s, x, y, max) {
    s = String(s);
    if (!s) return;
    const t = this.measureText(s), off = this.textAlign === 'center' ? -t.width / 2 : this.textAlign === 'right' || this.textAlign === 'end' ? -t.width : 0;
    const plain = this.textBaseline === 'alphabetic', up = plain ? t.actualBoundingBoxAscent : t.fontBoundingBoxAscent * 1.3, low = plain ? t.actualBoundingBoxDescent : t.fontBoundingBoxAscent * 1.3;
    const op = this.put(kind, x + off - t.actualBoundingBoxLeft, y - up, x + off + t.actualBoundingBoxRight, y + low, kind === OUTLINE ? this.lineWidth * 1.5 + 1 : 1);
    if (!op) return;
    op.q = [s, x, y, max]; op.font = [this.font, this.textAlign, this.textBaseline, this.letterSpacing];
    mix(nameOf(s)); num(x); num(y); if (max !== undefined) num(max);
    mix(nameOf(this.font)); mix(nameOf(this.textAlign)); mix(nameOf(this.textBaseline));
    if (kind === OUTLINE) this.pen(op); else { op.paint = this.fillStyle; paintNo(op.paint); }
    op.n = total();
  }
  fillText(s, x, y, max) { this.words(TEXT, s, x, y, max); }
  strokeText(s, x, y, max) { this.words(OUTLINE, s, x, y, max); }
  drawImage(img, ...q) {
    const [x, y, w, h] = q.length === 8 ? q.slice(4) : [q[0], q[1], q[2] ?? img.width, q[3] ?? img.height];
    const op = this.put(IMAGE, Math.min(x, x + w), Math.min(y, y + h), Math.max(x, x + w), Math.max(y, y + h));
    if (!op) return;
    op.p = img; op.q = q; op.pen = [this.imageSmoothingEnabled, this.imageSmoothingQuality];
    mix(idOf(img)); mix(img.version ?? ++serial); for (const v of q) num(v);
    mix(this.imageSmoothingEnabled ? nameOf(this.imageSmoothingQuality) : 0);
    op.n = total();
  }
  tone(g, ...from) {
    start(); for (const v of from) num(v);
    g.a = ha; g.b = hb;
    const add = g.addColorStop;
    g.addColorStop = (o, c) => { add.call(g, o, c); ha = g.a; hb = g.b; num(o); mix(nameOf(c)); g.a = ha; g.b = hb; };
    return g;
  }
  createLinearGradient(...q) { return this.tone(this.real.createLinearGradient(...q), 1, ...q); }
  createRadialGradient(...q) { return this.tone(this.real.createRadialGradient(...q), 2, ...q); }
}

// ---------- what differs ----------
/** Boxes of the calls that are only in one of the lists, or stand in another order. */
function changes(A, B) {
  const out = [], n = Math.min(A.length, B.length);
  let i = 0, a = A.length - 1, b = B.length - 1;
  while (i < n && A[i].n === B[i].n) i++;
  while (a >= i && b >= i && A[a].n === B[b].n) { a--; b--; }
  if (a < i && b < i) return out;
  const where = new Map(), kept = new Uint8Array(Math.max(0, a - i + 1));
  for (let k = i; k <= a; k++) { const q = where.get(A[k].n); if (q) q.push(k); else where.set(A[k].n, [k]); }
  let last = i - 1;
  for (let k = i; k <= b; k++) {
    const q = where.get(B[k].n);
    let j = -1;
    while (q?.length && (j = q.shift()) <= last) j = -1;
    if (j > last) { last = j; kept[j - i] = 1; } else out.push(B[k]);
  }
  for (let k = i; k <= a; k++) if (!kept[k - i]) out.push(A[k]);
  return out;
}
const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
/** Few boxes that hold all of them: two become one when little is painted for nothing. */
function gather(list, out = []) {
  for (const o of list) {
    let r = [o.x0 ?? o[0], o.y0 ?? o[1], o.x1 ?? o[2], o.y1 ?? o[3]];
    for (let i = 0; i < out.length; i++) {
      const q = out[i], u = [Math.min(q[0], r[0]), Math.min(q[1], r[1]), Math.max(q[2], r[2]), Math.max(q[3], r[3])];
      if (area(u) <= area(q) + area(r) + (out.length > 12 ? 60_000 : 5_000)) { r = u; out.splice(i, 1); i = -1; }
    }
    out.push(r);
  }
  return out;
}
/** Large boxes in tiles: painted a few at a time, and only the corners meet the round clip of the glass. */
const TILE = [400, 250];
function* tiles(r) {
  if (area(r) < TILE[0] * TILE[1] * 1.6) { yield r; return; }
  for (let y = r[1]; y < r[3];) { const Y = Math.min(r[3], (Math.floor(y / TILE[1]) + 1) * TILE[1]); for (let x = r[0]; x < r[2];) { const X = Math.min(r[2], (Math.floor(x / TILE[0]) + 1) * TILE[0]); yield [x, y, X, Y]; x = X; } y = Y; }
}

// ---------- the sheet ----------
export function createSheet(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const real = canvas.getContext('2d', {willReadFrequently: true}), ctx = new Writer(real, w, h);
  let list = null, awake = true;
  const wait = [], done = [], sent = new WeakMap(); // boxes to paint, boxes to send; the textures that have the whole picture

  function cut(c, r) {
    if (c.up) cut(c.up, r);
    if (c.one) {
      const [x0, y0, x1, y1, k] = c.one, inX = r[0] >= x0 && r[2] <= x1, inY = r[1] >= y0 && r[3] <= y1;
      if (inX && inY && (!k || (r[0] >= x0 + k && r[2] <= x1 - k) || (r[1] >= y0 + k && r[3] <= y1 - k))) return;
    }
    real.setTransform(...c.m); real.clip(c.p, c.rule);
  }
  function call(o) {
    const c = real, m = o.m, q = o.q;
    c.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    if (o.kind === CLEAR) { c.clearRect(q[0], q[1], q[2], q[3]); return; }
    c.globalAlpha = o.alpha; c.globalCompositeOperation = o.mode;
    if (o.filter !== 'none' || o.glow) { c.save(); c.filter = o.filter; if (o.glow) [c.shadowColor, c.shadowBlur, c.shadowOffsetX, c.shadowOffsetY] = o.glow; }
    if (o.kind === IMAGE) { [c.imageSmoothingEnabled, c.imageSmoothingQuality] = o.pen; c.drawImage(o.p, ...q); } else {
      if (o.font) [c.font, c.textAlign, c.textBaseline, c.letterSpacing] = o.font;
      if (o.pen) { const p = o.pen; c.strokeStyle = o.paint; c.lineWidth = p[0]; c.lineCap = p[1]; c.lineJoin = p[2]; c.miterLimit = p[3]; c.setLineDash(p[4]); c.lineDashOffset = p[5]; } else c.fillStyle = o.paint;
      if (o.kind === RECT) c.fillRect(q[0], q[1], q[2], q[3]);
      else if (o.kind === FILL) c.fill(o.p, o.rule);
      else if (o.kind === STROKE) c.stroke(o.p);
      else if (o.kind === FRAME) c.strokeRect(q[0], q[1], q[2], q[3]);
      else if (o.kind === TEXT) { if (q[3] === undefined) c.fillText(q[0], q[1], q[2]); else c.fillText(q[0], q[1], q[2], q[3]); } else if (q[3] === undefined) c.strokeText(q[0], q[1], q[2]); else c.strokeText(q[0], q[1], q[2], q[3]);
    }
    if (o.filter !== 'none' || o.glow) c.restore();
  }
  function paintBox(r) {
    const c = real;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); c.clip();
    c.clearRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    let clip = null;
    for (const o of list) {
      if (o.x0 >= r[2] || o.x1 <= r[0] || o.y0 >= r[3] || o.y1 <= r[1]) continue;
      if (o.clip !== clip) { if (clip) c.restore(); clip = o.clip; if (clip) { c.save(); cut(clip, r); } }
      call(o);
    }
    if (clip) c.restore();
    c.restore();
  }

  const S = {
    canvas, ctx, w, h,
    /** Calls in the last list, boxes painted in all, points painted in all (the checks read them). */
    stats: {calls: 0, boxes: 0, points: 0},
    begin() { ctx.begin(); },
    end() {
      const was = list;
      list = ctx.ops; S.stats.calls = list.length;
      const news = was ? gather(changes(was, list), wait.splice(0)) : [[0, 0, w, h]];
      for (const r of news) wait.push(...tiles(r));
    },
    /** Paint what waits, for about `ms`. True: nothing waits any more. */
    paint(ms = Infinity) {
      if (!awake) return true;
      const t0 = performance.now();
      while (wait.length) {
        const r = wait.shift();
        paintBox(r); done.push(r);
        S.stats.boxes++; S.stats.points += area(r);
        if (performance.now() - t0 > ms) break;
      }
      return !wait.length;
    },
    get waits() { return wait.length; },
    /** The painted boxes to the card. The first time a texture gets the whole canvas the usual way. */
    send(renderer, tex) {
      if (!done.length) return;
      const has = renderer.properties?.get(tex), gl = renderer.getContext(), st = renderer.state;
      if (!has?.__webglTexture || sent.get(tex) !== has.__webglTexture || has.__version !== tex.version) {
        tex.needsUpdate = true; renderer.initTexture(tex);
        sent.set(tex, renderer.properties.get(tex).__webglTexture); done.length = 0;
        return;
      }
      st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, has.__webglTexture);
      st.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, tex.flipY); st.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, tex.premultiplyAlpha); st.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      for (const r of gather(done.splice(0))) {
        const W = r[2] - r[0], H = r[3] - r[1], im = real.getImageData(r[0], r[1], W, H);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, r[0], tex.flipY ? h - r[3] : r[1], W, H, gl.RGBA, gl.UNSIGNED_BYTE, im.data);
      }
      if (tex.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
    },
    /** A canvas nobody is near takes no memory: one point until it is woken, then the whole picture is painted anew. */
    sleep() { if (!awake) return; awake = false; canvas.width = canvas.height = 1; list = null; wait.length = done.length = 0; },
    wake() { if (awake) return; awake = true; canvas.width = w; canvas.height = h; list = null; },
    get awake() { return awake; },
    /**
     * For the checks: the page drawn the plain way on a canvas of its own, and
     * how many points differ from the sheet by more than `by` (0…255).
     */
    compare(page, by = 6) {
      S.paint();
      const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
      const c = c2.getContext('2d', {willReadFrequently: true});
      page(c);
      const p = real.getImageData(0, 0, w, h).data, q = c.getImageData(0, 0, w, h).data;
      let bad = 0, far = 0, most = 0, box = [w, h, 0, 0];
      const some = [];
      for (let i = 0; i < p.length; i += 4) {
        // Colours of points nearly clear mean nothing: compare them as they are seen on black.
        const a = p[i + 3] / 255, b = q[i + 3] / 255, d = Math.max(Math.abs(p[i + 3] - q[i + 3]), Math.abs(p[i] * a - q[i] * b), Math.abs(p[i + 1] * a - q[i + 1] * b), Math.abs(p[i + 2] * a - q[i + 2] * b));
        if (d > most) most = d;
        if (d > 96) far++;
        if (d > by) {
          bad++; const x = (i >> 2) % w, y = Math.floor((i >> 2) / w); box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
          if (some.length < 400) some.push([x, y, Math.round(d)]);
        }
      }
      return {bad, far, most: Math.round(most), box: bad ? box : null, some, whole: c2};
    },
  };
  return S;
}
