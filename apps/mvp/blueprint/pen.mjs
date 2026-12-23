// A pen that draws in metres on a canvas: signs, stencils, outlines of tools,
// the drawing on a bench mat. y goes down from the top left corner, as on a sheet.

export const FACE = 'Bahnschrift, "DIN Alternate", "Roboto Condensed", "Arial Narrow", Arial, sans-serif';
/** Paint and light of the signs, sRGB. Colour is a job: nothing is coloured for its looks. */
export const INK = {
  white: '#e9e9e4', yellow: '#f2b21c', red: '#c8321f', blue: '#2f7fd0', green: '#2f9a55', black: '#15171a', grey: '#8d9296', dim: '#5b6166',
  orange: '#e8702a', line: '#9fd0ff', paper: '#0f2438',
};

export class Pen {
  constructor(g, k) { this.g = g; this.k = k; }
  text(x, y, s, size, {color = INK.white, align = 'left', base = 'middle', weight = 600, wide = 'condensed', track = 0, turn = 0, max = 0} = {}) {
    const {g, k} = this;
    g.save();
    g.translate(x * k, y * k); if (turn) g.rotate(turn);
    g.font = `${weight} ${size * k * 1.36}px ${FACE}`; // size: the height of a capital
    if ('fontStretch' in g) g.fontStretch = wide;
    if ('letterSpacing' in g) g.letterSpacing = `${track * size * k}px`;
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    const w = g.measureText(s).width;
    if (max && w > max * k) g.scale(max * k / w, 1);
    g.fillText(s, 0, base === 'middle' ? size * k / 2 : base === 'top' ? size * k : 0);
    g.restore();
    return w / k;
  }
  fill(x, y, w, h, color, r = 0) { const {g, k} = this; g.fillStyle = color; g.beginPath(); g.roundRect(x * k, y * k, w * k, h * k, r * k); g.fill(); return this; }
  rect(x, y, w, h, t, color, {r = 0, dash = null} = {}) { const {g, k} = this; g.strokeStyle = color; g.lineWidth = t * k; g.setLineDash(dash ? dash.map((v) => v * k) : []); g.beginPath(); g.roundRect((x + t / 2) * k, (y + t / 2) * k, (w - t) * k, (h - t) * k, r * k); g.stroke(); g.setLineDash([]); return this; }
  line(P, t, color, {dash = null, cap = 'butt', close = false} = {}) {
    const {g, k} = this; g.strokeStyle = color; g.lineWidth = t * k; g.lineCap = cap; g.lineJoin = 'round'; g.setLineDash(dash ? dash.map((v) => v * k) : []);
    g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); if (close) g.closePath(); g.stroke(); g.setLineDash([]); return this;
  }
  poly(P, color) { const {g, k} = this; g.fillStyle = color; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.closePath(); g.fill(); return this; }
  circle(x, y, r, t, color, {fill = null, a0 = 0, a1 = 2 * Math.PI, dash = null} = {}) { const {g, k} = this; g.beginPath(); g.arc(x * k, y * k, r * k, a0, a1); if (fill) { g.fillStyle = fill; g.fill(); } if (t) { g.strokeStyle = color; g.lineWidth = t * k; g.setLineDash(dash ? dash.map((v) => v * k) : []); g.stroke(); g.setLineDash([]); } return this; }
  /** Slanted stripes in a box: a place that stays empty. */
  hatch(x, y, w, h, step, t, color) {
    const {g, k} = this; g.save(); g.beginPath(); g.rect(x * k, y * k, w * k, h * k); g.clip(); g.strokeStyle = color; g.lineWidth = t * k; g.beginPath();
    for (let c = -h - t; c < w + h; c += step * Math.SQRT2) { g.moveTo((x + c - t) * k, (y + h + t) * k); g.lineTo((x + c + h + t) * k, (y - t) * k); }
    g.stroke(); g.restore(); return this;
  }
  /** A dimension with its number, as on a drawing: from a to b. */
  dim(a, b, text, size, color, t = size * 0.09) {
    const [x0, y0] = a, [x1, y1] = b, L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, s = size * 0.5;
    this.line([a, b], t, color);
    for (const [x, y] of [a, b]) this.line([[x - (ux - uy) * s * 0.7, y - (uy + ux) * s * 0.7], [x + (ux - uy) * s * 0.7, y + (uy + ux) * s * 0.7]], t * 1.6, color);
    let turn = Math.atan2(uy, ux); if (turn > Math.PI / 2 || turn <= -Math.PI / 2) turn += Math.PI;
    const c = Math.cos(turn), q = Math.sin(turn);
    this.text((x0 + x1) / 2 + q * size, (y0 + y1) / 2 - c * size, text, size, {color, align: 'center', turn, weight: 400});
    return this;
  }
  arrow(x, y, L, w, color, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), at = (a, b) => [x + a * c - b * s, y + a * s + b * c];
    return this.poly([at(-L / 2, -w * 0.17), at(L / 2 - w * 0.62, -w * 0.17), at(L / 2 - w * 0.62, -w / 2), at(L / 2, 0), at(L / 2 - w * 0.62, w / 2), at(L / 2 - w * 0.62, w * 0.17), at(-L / 2, w * 0.17)], color);
  }
}

// ---------- ready signs ----------

/** Words on the floor. */
export const words = (s, size, o = {}) => (p, w, h) => { const l = [].concat(s), n = l.length; l.forEach((q, i) => p.text(o.align === 'left' ? 0.02 : w / 2, h / 2 + (i - (n - 1) / 2) * size * 1.5, q, size, {align: o.align ?? 'center', color: o.color ?? INK.white, weight: o.weight ?? 600, track: o.track ?? 0.04, max: w * 0.98})); };
export const arrow = (color = INK.white, turn = 0) => (p, w, h) => p.arrow(w / 2, h / 2, turn % Math.PI ? h * 0.96 : w * 0.96, turn % Math.PI ? w * 0.9 : h * 0.9, color, turn);
/** The bubble of an axis, as on a plan. */
export const axis = (s, color = INK.white) => (p, w, h) => { p.circle(w / 2, h / 2, h * 0.44, h * 0.045, color); p.text(w / 2, h / 2, s, h * 0.38, {align: 'center', color, weight: 500}); };
/** A place that must stay empty, and what for. */
export const keepClear = (color, s, size, step = 0.16) => (p, w, h) => {
  p.hatch(0, 0, w, h, step, step * 0.32, color); p.rect(0, 0, w, h, 0.05, color);
  if (s) { const l = [].concat(s), H = size * (1.5 * l.length + 0.7); p.fill(w * 0.09, h / 2 - H / 2, w * 0.82, H, 'rgba(30,32,34,1)'); l.forEach((q, i) => p.text(w / 2, h / 2 + (i - (l.length - 1) / 2) * size * 1.5, q, size, {align: 'center', color, max: w * 0.76})); }
};
/** The number of a zone in a filled round, with its name. */
export const zone = (code, name, color = INK.white, dark = '#1c1f22') => (p, w, h) => { p.circle(h / 2, h / 2, h * 0.48, 0, color, {fill: color}); p.text(h / 2, h / 2, code, h * 0.5, {align: 'center', color: dark, weight: 700}); if (name) p.text(h * 1.14, h / 2, name, h * 0.4, {color, max: w - h * 1.2, track: 0.03}); };
/** A lit plate over a station's mouth. */
export const plate = (code, name, sub, color = INK.white) => (p, w, h) => {
  p.fill(0, 0, w, h, '#0c0f12');
  p.fill(0, 0, h, h, color); p.text(h / 2, h / 2, code, h * 0.56, {align: 'center', color: '#0c0f12', weight: 700});
  p.text(h * 1.22, sub ? h * 0.36 : h / 2, name, h * (sub ? 0.36 : 0.44), {color, track: 0.05, max: w - h * 1.4});
  if (sub) p.text(h * 1.22, h * 0.76, sub, h * 0.17, {color: INK.grey, weight: 400, track: 0.04, max: w - h * 1.4});
};
/** A small plate on a thing. */
export const tag = (lines, color = INK.black, back = null, size = 0) => (p, w, h) => { if (back) p.fill(0, 0, w, h, back, Math.min(w, h) * 0.06); const l = [].concat(lines), s = size || h * 0.56 / (l.length * 1.35); l.forEach((q, i) => p.text(w / 2, h / 2 + (i - (l.length - 1) / 2) * s * 1.5, q, s, {align: 'center', color, max: w * 0.9})); };
/** What flows in a pipe, and where to. */
export const flowTag = (s, color, back) => (p, w, h) => { p.fill(0, 0, w, h, back); p.poly([[w - h * 1.0, 0], [w, h / 2], [w - h * 1.0, h]], color); p.text(h * 0.3, h / 2, s, h * 0.5, {color, max: w - h * 1.6}); };
