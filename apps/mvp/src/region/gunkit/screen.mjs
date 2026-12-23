// The screen in the lid of the micro-bench: in big words the next step, on top,
// where no scope in the clamps covers it; under it the weapon from its left
// side, as it lies below, every unit a shape of its own (the drawn part itself,
// seen from the side), lit when it is in its place. It shows what the core
// says, it has no buttons.
import {plate, FONT} from '../forge/kit.mjs';
import {unitOf, piecesOf, lookOf} from './shapes.mjs';

const W = 1000, H = 620, PPM = 900;
const C = {bg: '#071218', line: '#1a3440', text: '#eaf6ff', dim: '#9db2bd', cyan: '#4fd6ff', green: '#5fe08a', amber: '#ffb53d', on: '#c8dbe4', body: '#8ea6b3', bar: '#e8752a'};
const SIL = new Map();
/** The outline of a unit from the weapon's left, drawn once: {c, x, y, w, h} (metres: x along the muzzle→butt, y down). */
function side(D, L, slot, piece) {
  const u = unitOf(D, L, slot, piece), key = u.geo.uuid;
  if (!SIL.has(key)) {
    const b = u.geo.boundingBox, x0 = b.min.z - 0.004, y0 = -b.max.y - 0.004, w = b.max.z - b.min.z + 0.008, h = b.max.y - b.min.y + 0.008, c = document.createElement('canvas');
    c.width = Math.max(2, Math.ceil(w * PPM)); c.height = Math.max(2, Math.ceil(h * PPM));
    const g = c.getContext('2d', {willReadFrequently: true}), p = u.geo.attributes.position, ix = u.geo.index, n = ix ? ix.count : p.count;
    g.fillStyle = '#ffffff'; g.beginPath();
    for (let i = 0; i < n; i += 3) {
      const [a, q, r] = [0, 1, 2].map((k) => { const j = ix ? ix.getX(i + k) : i + k; return [(p.getZ(j) - x0) * PPM, (-p.getY(j) - y0) * PPM]; });
      // Only the faces that look here: all of one winding, so their union has no holes of its own making.
      if ((q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0]) <= 0.02) continue;
      g.moveTo(a[0], a[1]); g.lineTo(q[0], q[1]); g.lineTo(r[0], r[1]);
    }
    g.fill();
    SIL.set(key, {c, x: x0, y: y0, w, h});
  }
  const s = SIL.get(key);
  return {...s, at: u.at};
}
let paint = null;
/** A shape in a colour: its own small canvas is tinted and put where the unit is. */
function put(g, s, k, x0, y0, colour, alpha = 1) {
  paint ??= document.createElement('canvas');
  const w = Math.max(1, Math.round(s.w * k)), h = Math.max(1, Math.round(s.h * k));
  if (paint.width < w || paint.height < h) { paint.width = Math.max(paint.width, w); paint.height = Math.max(paint.height, h); }
  const t = paint.getContext('2d', {willReadFrequently: true});
  t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, paint.width, paint.height); t.drawImage(s.c, 0, 0, w, h);
  t.globalCompositeOperation = 'source-in'; t.fillStyle = colour; t.fillRect(0, 0, w, h);
  g.globalAlpha = alpha; g.drawImage(paint, 0, 0, w, h, Math.round(x0 + (s.at[2] + s.x) * k), Math.round(y0 + (-s.at[1] + s.y) * k), w, h); g.globalAlpha = 1;
}
function fit(g, text, size, weight, max) { let s = size; do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (s > 40 && g.measureText(text).width > max); return s; }

export function createBenchScreen(D, w, h) {
  const p = plate(w, h, W, H);
  /** `s`: {gun, name, tag, fits — the tag is good, tone, say, sub, next, have: Set of slots carried, lamps 0…3, dark}. */
  p.show = (s) => p.draw(s.dark ? 'dark' : JSON.stringify([s.gun?.module, s.gun?.kind, s.name, s.tag, s.say, s.sub, s.next, [...(s.have ?? [])], s.lamps, s.blink, s.fits]), (g) => {
    g.fillStyle = s.dark ? '#05090b' : C.bg; g.fillRect(0, 0, W, H);
    if (s.dark) return;
    g.textBaseline = 'middle'; g.textAlign = 'left';
    // The bar of the step at the left edge.
    const good = s.tone === 'good';
    g.fillStyle = good ? C.green : s.tone === 'warn' ? C.amber : C.bar; g.fillRect(0, 26, 16, 168);
    g.fillStyle = good ? C.green : C.text; fit(g, s.say, 98, 800, W - 90); g.fillText(s.say, 46, 78);
    // At its right: how long the weapon is now, or the three lamps of the check.
    let tw = 0;
    if (s.lamps != null) { tw = 200; for (let i = 0; i < 3; i++) { g.fillStyle = i < s.lamps ? C.green : '#23414d'; g.beginPath(); g.arc(W - 170 + i * 58, 166, 21, 0, 7); g.fill(); } } else if (s.tag) { g.font = `700 72px ${FONT}`; tw = g.measureText(s.tag).width + 30; g.textAlign = 'right'; g.fillStyle = s.fits ? C.green : C.amber; g.fillText(s.tag, W - 40, 166); g.textAlign = 'left'; }
    g.fillStyle = C.dim; fit(g, s.sub ?? '', 68, 600, W - 90 - tw); g.fillText(s.sub ?? '', 46, 166);
    g.fillStyle = C.line; g.fillRect(46, 214, W - 86, 3);
    weapon(g, s);
    g.fillStyle = C.dim; g.textAlign = 'left'; fit(g, s.name, 60, 700, W - 90); g.fillText(s.name, 46, 566);
  });
  function weapon(g, s) {
    if (!s.gun) {
      // Nothing in the clamps: where it goes.
      g.strokeStyle = C.cyan; g.lineWidth = 6; g.setLineDash([26, 16]); g.strokeRect(150, 286, W - 300, 130); g.setLineDash([]);
      g.fillStyle = C.cyan; for (const x of [330, 670]) { g.fillRect(x - 26, 262, 52, 26); g.fillRect(x - 26, 414, 52, 26); }
      return;
    }
    const L = lookOf(D, s.gun), full = lookOf(D, {kind: s.gun.kind, module: {parts: Object.fromEntries(D.forge.weapons[s.gun.kind].slots.map((q) => [q.slot, L.ps.find((p2) => p2.slot === q.slot) ?? (D.forge.weapons[s.gun.kind].factory[q.slot] ? {id: D.forge.weapons[s.gun.kind].factory[q.slot]} : {})]))}});
    const list = piecesOf(full).filter((q) => q.piece !== 'legs' && q.piece !== 'back').map((q) => ({...q, s: side(D, full, q.slot, q.piece), unit: q.piece === 'stock' && full.butt ? 'stock' : q.slot}));
    const x0 = Math.min(...list.map((q) => q.s.at[2] + q.s.x)), x1 = Math.max(...list.map((q) => q.s.at[2] + q.s.x + q.s.w)), y0 = Math.min(...list.map((q) => -q.s.at[1] + q.s.y)), y1 = Math.max(...list.map((q) => -q.s.at[1] + q.s.y + q.s.h));
    const k = Math.min((W - 90) / (x1 - x0), 272 / (y1 - y0)), ox = (W - (x1 - x0) * k) / 2 - x0 * k, oy = 372 - (y0 + y1) / 2 * k;
    const on = (u) => (u === 'stock' ? !L.off : L.on(u));
    for (const q of [...list].sort((a, b) => on(b.unit) - on(a.unit))) {
      const here = on(q.unit), next = s.next === q.unit;
      if (here) put(g, q.s, k, ox, oy, next ? C.cyan : q.unit === 'body' ? C.body : C.on);
      else put(g, q.s, k, ox, oy, s.have?.has(q.unit) || next ? C.cyan : C.amber, next ? (s.blink ? 1 : 0.5) : 0.42);
    }
  }
  return p;
}
