// The pictures on the vehicles' own screens (BODY-3: everything the driver
// reads is on a device in front of him). Pages are pure drawings from plain
// data. A canvas pixel is about 0.57 of a frame pixel from the driver's eyes
// (1080 lines, field of view 75°): the smallest words are 40 px here, 23 px
// on the frame; the speed is 150 px here, 62 px tall digits on the frame.

import {drawNav, drawTurn, navKey} from './nav.mjs';
import {sign} from './second.mjs';

export const PPM = 1700; // canvas pixels to a metre of screen
const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
export const COL = {bg: '#04080b', panel: '#0b161c', line: '#1e323c', text: '#eef6fa', dim: '#8fa5b0', faint: '#4d626c', cyan: '#4fd6ff', green: '#5fe08a', amber: '#ffb53d', red: '#ff5a50', blue: '#2f6f8f'};

/** Each machine has its own face: the maker's colour of what is not a warning. */
const FACE = {
  truck: {cyan: '#8fb6ff', panel: '#0c1220', line: '#212c45', bg: '#04060c'},
  tanker: {cyan: '#43e0cf', panel: '#081a1a', line: '#17393a', bg: '#030a0b'},
  apc: {cyan: '#b9e06a', green: '#8fd45f', text: '#eef5e2', dim: '#9aa889', faint: '#56624a', panel: '#12180c', line: '#2b3620', bg: '#060903'},
  buggy: {cyan: '#ff7f52', text: '#ffeee2', dim: '#b89a8a', faint: '#6e5548', panel: '#1f0f0a', line: '#47281c', bg: '#0b0504'},
};
const FACES = Object.fromEntries(Object.entries(FACE).map(([k, v]) => [k, {...COL, ...v}]));

export const faceOf = (kind) => FACES[kind] ?? COL;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
const health = (v) => (v >= 60 ? COL.green : v >= 25 ? COL.amber : COL.red);
export const PART_RU = {wheel_fl: 'колесо ПЛ', wheel_fr: 'колесо ПП', wheel_rl: 'колесо ЗЛ', wheel_rr: 'колесо ЗП', wheel_ml: 'колесо СЛ', wheel_mr: 'колесо СП', battery: 'батарея', motor: 'мотор', computer: 'компьютер', cooler: 'охладитель', steer: 'руль', gun: 'привод башни'};

/** Metres as the devices say them: the number and its unit. */
const far = (m) => (!Number.isFinite(m) ? ['—', ''] : m < 995 ? [String(Math.round(m / 5) * 5), 'м'] : [m < 99500 ? (m / 1000).toFixed(1).replace('.', ',') : String(Math.round(m / 1000)), 'км']);
/** Who stands in the gun's glass: {foe} true, false, or not known. A colour, a word. */
const SIDE = (C, t) => (t.foe === true ? [C.red, 'ВРАГ'] : t.foe === false ? [C.green, 'СВОЙ'] : [C.amber, 'НЕЯСНО']);

export function pen(c) {
  const p = {
    c,
    font(size, weight = 600) { c.font = `${weight} ${size}px ${FONT}`; },
    text(s, x, y, size, color = COL.text, {weight = 600, align = 'left', max = 1e9} = {}) {
      p.font(size, weight); c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
      s = String(s);
      let w = c.measureText(s).width;
      if (w > max) {
        // First a little narrower, then smaller (words down to 36 px); only
        // words are cut at last: a number with its tail cut off is a lie.
        const words = !/\d/.test(s), k = max / w, sx = Math.max(k, 0.86), least = Math.min(1, 36 / size), sy = words ? Math.max(k / sx, least) : k / sx;
        c.save(); c.translate(x, y); c.scale(sx * sy, sy);
        const room = max / (sx * sy);
        if (w > room + 0.5) { while (s.length > 1 && c.measureText(s + '…').width > room) s = s.slice(0, -1); s = s.trimEnd() + '…'; }
        w = c.measureText(s).width * sx * sy;
        c.fillText(s, 0, 0); c.restore();
        return w;
      }
      c.fillText(s, x, y);
      return w;
    },
    /** A distance: a large number, a small unit, always whole within `max`. */
    dist(m, x, y, size, color, max = 1e9, align = 'left') {
      const [n, u] = far(m), us = Math.max(36, size * 0.56);
      p.font(us, 600); const uw = u ? c.measureText(u).width + size * 0.16 : 0;
      p.font(size, 700); const nw = c.measureText(n).width, k = Math.min(1, max / (nw + uw));
      const x0 = align === 'right' ? x - (nw + uw) * k : x;
      p.text(n, x0, y, size * k, color, {weight: 700});
      if (u) p.text(u, x0 + (nw + size * 0.16) * k, y, us * k, color);
      return (nw + uw) * k;
    },
    box(x, y, w, h, color, r = 6) { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
    frame(x, y, w, h, color, lw = 3, r = 6) { c.strokeStyle = color; c.lineWidth = lw; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); },
    bar(x, y, w, h, k, color, back = '#13222a') { p.box(x, y, w, h, back, h / 2); if (k > 0.01) p.box(x, y, Math.max(h, w * clamp(k)), h, color, h / 2); },
    chip(s, x, y, color, size = 40, ink = '#04080b') { p.font(size, 800); const w = c.measureText(s).width + size * 0.8; p.box(x, y - size * 0.93, w, size * 1.24, color, 8); p.text(s, x + size * 0.4, y, size, ink, {weight: 800}); return w; },
  };
  return p;
}

/** How the machine stands on the slope: its side and its back, turned as they are. */
function lean(c, p, C, x, y, s, kind) {
  const big = kind === 'truck' || kind === 'tanker';
  const one = (X, a, draw) => {
    const hot = Math.abs(a ?? 0) > 0.35;
    c.strokeStyle = C.line; c.lineWidth = 5;
    c.beginPath(); c.arc(X, y, 62, Math.PI * 0.86, Math.PI * 2.14); c.stroke();
    for (const k of [-20, 0, 20]) { const q = (k - 90) * Math.PI / 180; c.beginPath(); c.moveTo(X + Math.cos(q) * 56, y + Math.sin(q) * 56); c.lineTo(X + Math.cos(q) * 68, y + Math.sin(q) * 68); c.stroke(); }
    c.save(); c.translate(X, y); c.rotate(-(a ?? 0)); c.fillStyle = hot ? C.amber : C.cyan; draw(); c.restore();
    p.text(signed(a), X, y + 62, 42, hot ? C.amber : C.text, {align: 'center'});
  };
  const wheel = (a, b, r) => { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); };
  // The nose looks to the right: up the hill it goes up.
  one(x, s.pitch, () => {
    c.beginPath();
    for (const [a, b] of big ? [[-46, 6], [-46, -4], [8, -4], [8, -30], [34, -30], [44, -12], [44, 6]] : [[-40, 6], [-40, -8], [-18, -8], [-12, -26], [12, -26], [22, -10], [42, -6], [42, 6]]) c.lineTo(a, b);
    c.closePath(); c.fill();
    for (const a of big ? [-34, -14, 30] : [-26, 27]) wheel(a, 9, big ? 9 : 11);
  });
  one(x + 172, s.roll, () => {
    c.beginPath(); for (const [a, b] of [[-28, 6], [-28, -8], [-20, -28], [20, -28], [28, -8], [28, 6]]) c.lineTo(a, b); c.closePath(); c.fill();
    c.beginPath(); c.roundRect(-36, -4, 14, 24, 4); c.roundRect(22, -4, 14, 24, 4); c.fill();
  });
}

/** Where the map lies on the driver's page, for the drawing and for the finger (cabin.mjs). */
export const mapRect = (h) => ({x: 268, y: 10, w: 492, h: h - 78});

/** A long name by what stands in its quotes: Литейная «Горн» → «Горн». */
const named = (n) => (n?.length > 13 ? n.match(/«[^»]+»/)?.[0] ?? n : n ?? '');

/** The driver's wide screen with the navigator: his speed, the map, the way on. */
function way(c, w, h, s, kind, C) {
  const p = pen(c), M = s.map, r = mapRect(h), low = Math.max(0, 323 - h);
  const kmh = Math.round(Math.abs(s.speed ?? 0) * 3.6), lim = Math.round((s.limit ?? 0) * 3.6), over = lim > 0 && kmh > lim + 2;
  // ---- the speed, on the left, under the driver's nose
  p.text(kmh, 176, 128 - low * 0.3, 138, over ? C.amber : C.text, {weight: 700, align: 'right', max: 160});
  p.text('км/ч', 184, 128 - low * 0.3, 32, C.dim);
  const top = kind === 'truck' || kind === 'tanker' ? 90 : 120, by = 150 - low * 0.4, bw = 232;
  p.box(18, by, bw, 14, C.line, 7); p.box(18, by, Math.max(14, bw * clamp(kmh / top)), 14, over ? C.amber : C.cyan, 7);
  if (lim > 0) p.box(18 + bw * clamp(lim / top) - 3, by - 7, 6, 28, C.text, 2);
  if (lim > 0) p.text(`до ${lim}`, 250, by + 48, 34, over ? C.amber : C.dim, {align: 'right'});
  const mode = s.handbrake ? ['СТОЯНКА', C.amber] : !s.engine ? ['ВЫКЛ', C.faint] : s.reverse ? ['НАЗАД', C.amber] : ['ХОД', C.green];
  p.chip(mode[0], 18, 249 - low, mode[1], 38);
  // ---- the map
  drawNav(c, p, r, M, C);
  // ---- the way on, on the right
  const X = r.x + r.w + 18, W = w - 16 - X, d = s.dest;
  if (d) {
    const t = d.next ?? {}, bend = t.dir === 'left' || t.dir === 'right', soon = bend && t.in < 200;
    drawTurn(c, X + 34, 48, 62, t.dir ?? 'ahead', t.angle, soon ? C.amber : C.cyan);
    p.dist(bend ? t.in : d.dist, X + 78, 66, 62, soon ? C.amber : C.text, W - 80);
    p.text(bend ? M.turnRoad ?? 'поворот' : t.dir === 'arrive' ? 'место рядом' : s.road || 'прямо', X, 106, 32, C.dim, {max: W, weight: 500});
    c.fillStyle = C.line; c.fillRect(X, 122, W, 3);
    p.text(named(d.name), X, 160, 36, C.cyan, {max: W});
    const min = M.eta === null ? null : Math.max(1, Math.round(M.eta / 60)), mw = min === null ? 0 : p.text(`${min} мин`, w - 16, 200, 36, C.text, {align: 'right', weight: 700});
    p.dist(d.dist, X, 200, 42, C.text, W - mw - 14);
  } else {
    p.text('Цели нет', X, 54, 42, C.text, {max: W, weight: 700});
    p.text('задаёт браслет', X, 92, 30, C.dim, {max: W, weight: 500});
    c.fillStyle = C.line; c.fillRect(X, 112, W, 3);
    if (M.near) { p.text(M.near.name, X, 154, 36, C.cyan, {max: W}); p.dist(M.near.dist, X, 198, 42, C.text, W); }
  }
  // The charge, and how much of it the way takes: a mark that must stay left of its end.
  const e = clamp((s.energy ?? 0) / 100), col = !M.enough ? C.red : e > 0.3 ? C.cyan : e > 0.12 ? C.amber : C.red, y = h - 88;
  const n = p.text(`${Math.round(e * 100)}`, w - 16, y + 16, 36, col === C.cyan ? C.text : col, {align: 'right', weight: 700});
  const bx = W - n - 14;
  p.bar(X, y, bx, 14, e, col, C.line);
  if (d && M.need > 0) p.box(X + bx * clamp(M.need / 100) - 3, y - 7, 6, 28, C.text, 2);
}

/** The driver's wide screen. */
function drive(c, w, h, s, kind, C) {
  if (s.map) { way(c, w, h, s, kind, C); words(c, w, h, s, kind, C); return; }
  const COL = C, p = pen(c);
  const kmh = Math.round(Math.abs(s.speed ?? 0) * 3.6), lim = Math.round((s.limit ?? 0) * 3.6);
  const over = lim > 0 && kmh > lim + 2;
  // ---- the speed, on the left, under the driver's nose
  const A = w * 0.315, low = Math.max(0, 323 - h); // the truck's screen is a little lower
  p.text(kmh, A - 102, 152 - low * 0.3, 158, over ? COL.amber : COL.text, {weight: 700, align: 'right', max: A - 120});
  p.text('км/ч', A - 91, 152 - low * 0.3, 40, COL.dim);
  const top = kind === 'truck' || kind === 'tanker' ? 90 : 120;
  const bw = A - 34;
  const by = 176 - low * 0.6;
  p.box(22, by, bw, 16, '#13222a', 8);
  p.box(22, by, Math.max(16, bw * clamp(kmh / top)), 16, over ? COL.amber : COL.cyan, 8);
  if (lim > 0) { const x = 22 + bw * clamp(lim / top); p.box(x - 3, by - 8, 6, 32, COL.text, 2); }
  // What the wheels do.
  const mode = s.handbrake ? ['СТОЯНКА', COL.amber] : !s.engine ? ['ВЫКЛ', COL.faint] : s.reverse ? ['НАЗАД', COL.amber] : ['ХОД', COL.green];
  const cw = p.chip(mode[0], 22, 249 - low, mode[1], 42);
  if (lim > 0) p.text(`до ${lim}`, 22 + cw + 22, 249 - low, 42, COL.dim, {max: A - 22 - cw - 40});
  // ---- the way, in the middle
  const B0 = w * 0.342, B1 = w * 0.728;
  c.fillStyle = COL.line; c.fillRect(B0 - 14, 18, 3, h - 88); c.fillRect(B1 + 6, 18, 3, h - 88);
  const d = s.dest;
  if (d) {
    // The arrow to the target.
    const cx = B0 + 58, cy = 78, a = (d.turn ?? 0) * Math.PI / 180;
    c.save(); c.translate(cx, cy);
    c.strokeStyle = COL.line; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.stroke();
    c.rotate(a);
    c.fillStyle = COL.cyan; c.beginPath(); c.moveTo(0, -46); c.lineTo(30, 25); c.lineTo(0, 9); c.lineTo(-30, 25); c.closePath(); c.fill();
    c.restore();
    p.dist(d.dist, cx + 74, 106, 82, COL.text, B1 - cx - 82);
    p.text(d.name ?? '', B0 + 4, 186 - low * 0.4, 44, COL.cyan, {max: B1 - B0 - 12});
    p.text(s.road || 'вне дороги', B0 + 4, 240 - low * 0.8, 40, COL.dim, {max: B1 - B0 - 12, weight: 500});
  } else {
    // No target: the road and how the machine stands (the course is in the line below).
    p.text(s.road || 'Вне дороги', B0 + 4, 60, 46, COL.cyan, {max: B1 - B0 - 14});
    lean(c, p, C, B0 + 104, 178, s, kind);
  }
  // ---- energy and body, on the right
  const C0 = B1 + 28, C1 = w - 22, CW = C1 - C0;
  const e = clamp((s.energy ?? 0) / 100), hu = clamp((s.hull ?? 0) / 100);
  const row = (y, name, k, col) => {
    p.text(name, C0, y, 40, COL.dim, {max: CW - 110});
    p.text(`${Math.round(k * 100)}`, C1, y, 48, col === COL.green ? COL.text : col, {align: 'right', weight: 700});
    p.bar(C0, y + 14, CW, 16, k, col);
  };
  row(56, 'Заряд', e, e > 0.3 ? COL.cyan : e > 0.12 ? COL.amber : COL.red);
  row(140, 'Корпус', hu, health(hu * 100));
  const deg = Number.isFinite(s.temp) ? `${Math.round(s.temp)} °C` : '';
  if (kind === 'truck' || kind === 'tanker') p.text(`${(s.cargo_t ?? 0).toFixed(1).replace('.', ',')} т`, C0, 236 - low * 0.8, 42, COL.text);
  else if (s.turret?.target) p.dist(s.turret.target.dist, C0, 236 - low * 0.8, 44, SIDE(COL, s.turret.target)[0], CW - 116);
  else if (s.turret) {
    const y = 236 - low * 0.8, hot = clamp(s.turret.heat ?? 0), col = hot > 0.85 ? COL.red : hot > 0.6 ? COL.amber : COL.cyan;
    p.box(C0, y - 27, 40, 26, COL.dim, 5); p.box(C0 + 40, y - 20, 62, 12, '#13222a', 3);
    if (hot > 0.02) p.box(C0 + 40, y - 20, 62 * hot, 12, col, 3);
    p.box(C0 + 102, y - 24, 9, 20, COL.dim, 2);
  }
  if (deg) p.text(deg, C1, 236 - low * 0.8, 42, (s.temp ?? 0) > 95 ? COL.red : (s.temp ?? 0) > 75 ? COL.amber : COL.dim, {align: 'right'});
  words(c, w, h, s, kind, C);
}
/** The line of words at the bottom: what is wrong, or the lamps. */
function words(c, w, h, s, kind, C) {
  const COL = C, p = pen(c), d = s.dest;
  const y0 = h - 58;
  const warn = (s.warn ?? []).filter(Boolean);
  if (warn.length) {
    const i = Math.floor((s.t ?? 0) / 2.4) % warn.length, blink = Math.floor((s.t ?? 0) * 2) % 2;
    p.box(14, y0, w - 28, 50, blink ? '#5a3a10' : '#3a270c', 8);
    c.fillStyle = COL.amber; c.beginPath(); c.moveTo(48, y0 + 8); c.lineTo(70, y0 + 43); c.lineTo(26, y0 + 43); c.closePath(); c.fill();
    p.text('!', 48, y0 + 41, 30, '#241703', {align: 'center', weight: 800});
    p.text(warn[i], 88, y0 + 40, 42, COL.amber, {max: w - 200, weight: 700});
    if (warn.length > 1) p.text(`${i + 1}/${warn.length}`, w - 34, y0 + 40, 40, COL.amber, {align: 'right'});
  } else if (s.good) { // what was mended a moment ago
    p.box(14, y0, w - 28, 50, '#0f3a26', 8);
    p.text(s.good, 34, y0 + 40, 42, COL.green, {max: w - 68, weight: 700});
  } else {
    p.box(14, y0, w - 28, 50, COL.panel, 8);
    const lamp = (x, name, on, col) => { p.box(x, y0 + 17, 26, 16, on ? col : '#24343c', 4); p.text(name, x + 38, y0 + 40, 40, on ? COL.text : COL.faint, {weight: 500}); };
    lamp(34, 'фары', !!s.lights, COL.cyan);
    lamp(222, 'мотор', !!s.engine, COL.green);
    const steep = d && Math.max(Math.abs(s.pitch ?? 0), Math.abs(s.roll ?? 0)) > 0.35, course = ((Math.round(s.heading ?? 0) % 360) + 360) % 360;
    if (s.note && Math.floor((s.t ?? 0) / 3) % 3 === 0) p.text(s.note, w - 34, y0 + 40, 40, COL.amber, {align: 'right', weight: 500, max: w - 470}); // now and then what is not in its place
    else p.text(d ? `уклон ${signed(s.pitch)}  крен ${signed(s.roll)}` : `курс ${String(course).padStart(3, '0')}°`, w - 34, y0 + 40, 40, steep ? COL.amber : COL.dim, {align: 'right', weight: 500});
  }
}
/** Pitch and roll arrive in radians; the screen says whole degrees. */
const signed = (r) => { const d = Math.round((r ?? 0) * 180 / Math.PI); return `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}°`; };

/** The small screen, a unit under the finger: how it is, where it is and what to do (cabin.mjs says it). */
function unit(c, w, h, s, C) {
  const p = pen(c), u = s.page, col = health(u.v);
  const cw = u.code ? p.chip(u.code, w - 14 - (p.font(40, 800), c.measureText(u.code).width + 32), 50, C.amber, 40) + 14 : 0;
  p.text(u.name, 16, 50, 46, C.text, {weight: 700, max: w - 32 - cw});
  c.fillStyle = C.line; c.fillRect(14, 68, w - 28, 3);
  u.lines.slice(0, 3).forEach((l, i) => p.text(l, 16, 114 + i * 47, 40, i ? C.dim : u.v < 60 ? C.amber : C.green, {max: w - 32, weight: i ? 500 : 700}));
  p.box(14, h - 62, 190, 50, C.panel, 8); p.text('‹ назад', 34, h - 23, 40, C.cyan);
  p.text(`${Math.round(u.v)} %`, w - 16, h - 23, 48, col, {align: 'right', weight: 700});
}

/** What the second one has passed over to the driver: one mark, large. */
function told(c, w, h, m, C) {
  const p = pen(c), col = m.sign === 'name' ? C.cyan : m.sign === 'lost' ? C.dim : C.amber;
  p.text('ОТ ВТОРОГО', 16, 40, 34, C.dim, {weight: 700}); p.text(`${m.age} с`, w - 16, 40, 34, C.dim, {align: 'right'});
  c.fillStyle = C.line; c.fillRect(14, 54, w - 28, 3);
  c.save(); c.translate(56, 112); c.scale(2, 2); sign(c, 0, 0, m.sign, col); c.restore();
  p.text(m.name, 104, 106, 44, col, {weight: 700, max: w - 120}); p.text(`${side(m.a)}, ${m.note}`, 104, 146, 32, C.dim, {weight: 500, max: w - 120});
  if (m.dist !== null) p.dist(m.dist, 16, h - 84, 74, C.text, w - 32); else p.text('метры не измерены', 16, h - 92, 38, C.text, {max: w - 32});
  p.box(14, h - 62, 190, 50, C.panel, 8); p.text('убрать', 40, h - 24, 38, C.cyan);
}
/** Where from the nose, in a word. */
const side = (a) => { const d = Math.abs(a) * 180 / Math.PI; return d < 25 ? 'впереди' : d > 150 ? 'сзади' : a < 0 ? (d < 70 ? 'впереди слева' : 'слева') : d < 70 ? 'впереди справа' : 'справа'; };

/** Where the four machines stand on the small screen, for the drawing and for the finger (cabin.mjs): [the first line, the step, the size]. */
export const works = (kind) => (kind === 'truck' || kind === 'tanker' ? [158, 35, 33] : [56, 58, 41]);

/** The small screen: the vehicle from above with its parts, the cargo in its cells. */
function plan(c, w, h, s, kind, C, yaw) {
  if (s.page) { unit(c, w, h, s, C); return; }
  if (s.mark) { told(c, w, h, s.mark, C); return; }
  const COL = C, p = pen(c);
  const P = s.parts ?? {};
  const truck = kind === 'truck' || kind === 'tanker';
  const X = truck ? w * 0.27 : w * 0.3, Y = h / 2, S = truck ? 29 : 60;
  const at = (x, z) => [X + x * S, Y + z * S];
  // The outline.
  const L = truck ? 4.5 : kind === 'apc' ? 2.8 : 1.9, W = truck ? 1.35 : kind === 'apc' ? 1.15 : 0.78;
  const Z = truck ? 1 : kind === 'apc' ? 0.72 : 1.0;
  c.save(); c.translate(X, Y); c.scale(Z, Z); c.translate(-X, -Y);
  const [x0, y0] = at(-W, -L), [x1, y1] = at(W, L);
  c.fillStyle = COL.panel; c.strokeStyle = COL.faint; c.lineWidth = 3;
  c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, truck ? 10 : 22); c.fill(); c.stroke();
  // Wheels.
  const wh = truck ? [['fl', -1.4, -3.1], ['fr', 1.4, -3.1], ['ml', -1.4, 1], ['mr', 1.4, 1], ['rl', -1.4, 2.6], ['rr', 1.4, 2.6]]
    : kind === 'apc' ? [['fl', -1.3, -1.75], ['fr', 1.3, -1.75], ['rl', -1.3, 1.7], ['rr', 1.3, 1.7]] : [['fl', -0.98, -1.25], ['fr', 0.98, -1.25], ['rl', -0.98, 1.25], ['rr', 0.98, 1.25]];
  const ww = truck ? 15 : 22, hh = truck ? 36 : 54;
  for (const [n, x, z] of wh) { const v = P['wheel_' + n] ?? 100; const [a, b] = at(x, z); p.box(a - ww / 2, b - hh / 2, ww, hh, health(v), 5); }
  if (truck) {
    // The cells with their goods.
    const cg = s.cargo ?? [];
    for (let i = 0; i < 6; i++) { const [a, b] = at(i % 2 ? 0.66 : -0.66, 0.1 + ((i / 2) | 0) * 1.35); const q = 34; if (cg[i]) p.box(a - q / 2, b - q / 2, q, q, cg[i], 5); else p.frame(a - q / 2 + 1.5, b - q / 2 + 1.5, q - 3, q - 3, COL.faint, 3, 5); }
    p.box(...at(-1.1, -4.2), 2.2 * S, 1.9 * S, COL.line, 6);
  } else {
    p.box(...at(-0.55, -0.95), 1.1 * S, 1.25 * S, COL.line, 10);
    if (s.turret) {
      // Where the gun looks.
      const [a, b] = at(0, kind === 'apc' ? 0.45 : 0.85);
      c.save(); c.translate(a, b); c.rotate(-yaw); c.fillStyle = COL.cyan;
      c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.fillRect(-5, -86, 10, 80);
      c.restore();
    }
    const cg = s.cargo ?? [];
    if (kind === 'rover') { const [a, b] = at(-0.42, 0.62); if (cg[0]) p.box(a, b, 0.84 * S, 0.84 * S, cg[0], 6); else p.frame(a + 1.5, b + 1.5, 0.84 * S - 3, 0.84 * S - 3, COL.faint, 3, 6); }
  }
  c.restore();
  // The four works, each with its lamp and a number when it is not whole.
  const x = w * (truck ? 0.53 : 0.52);
  if (truck) {
    // How far the charge carries it, what lies on it, its body.
    [['хватит', s.range === null || s.range === undefined ? '—' : `${s.range} км`, (s.energy ?? 0) < 12 ? COL.red : COL.text], ['груз', `${(s.cargo_t ?? 0).toFixed(1).replace('.', ',')} т`, COL.text], ['корпус', `${Math.round(s.hull ?? 0)}`, health(s.hull ?? 0) === COL.green ? COL.text : health(s.hull ?? 0)]].forEach(([a, b, col], i) => {
      const y = 38 + i * 36; p.text(a, x, y, 33, COL.dim, {weight: 500}); p.text(b, w - 14, y, 36, col, {align: 'right', weight: 700});
    });
    c.fillStyle = COL.line; c.fillRect(x, 122, w - x - 14, 3);
  }
  [['battery', 'батарея'], ['motor', 'мотор'], ['computer', 'компьютер'], ['cooler', 'охлажд.']].forEach(([id, name], i) => {
    const [y0, dy, size] = works(kind), v = P[id] ?? 100, y = y0 + i * dy, col = health(v);
    p.box(x, y - size * 0.66, 14, size * 0.73, col, 4);
    p.text(name, x + 26, y, size, v >= 60 ? COL.text : col, {weight: 500, max: w - x - 34});
  });
  const worst = Object.entries(P).filter(([, v]) => v < 60).sort((a, b) => a[1] - b[1])[0];
  p.text(worst ? `${PART_RU[worst[0]] ?? worst[0]} ${Math.round(worst[1])} %` : kind === 'buggy' ? 'живём' : 'всё цело', x, h - (truck ? 12 : 26), truck ? 35 : 41, worst ? health(worst[1]) : COL.green, {weight: 700, max: w - x - 8});
}

/** The gunner's glass: only lines and digits, the world is seen through it. */
function sight(c, w, h, s, kind, C, yaw) {
  const p = pen(c), T = s.turret ?? {heat: 0}, X = w / 2, Y = h / 2;
  // His own are green, an enemy is red, a stranger yellow; the shape of the
  // bracket and a word say the same for who does not tell the colours apart.
  const tg = T.target, col = COL.green, [tc, word] = tg ? SIDE(COL, tg) : [];
  c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'butt';
  const l = (a, b, d, e) => { c.beginPath(); c.moveTo(X + a, Y + b); c.lineTo(X + d, Y + e); c.stroke(); };
  l(-120, 0, -30, 0); l(30, 0, 120, 0); l(0, 30, 0, 100); l(0, -30, 0, -56);
  for (let i = 1; i <= 3; i++) l(-12 + i * 1.5, 30 + i * 22, 12 - i * 1.5, 30 + i * 22);
  c.fillStyle = col; c.beginPath(); c.arc(X, Y, 4, 0, 7); c.fill();
  if (tg) {
    const q = 74; c.lineWidth = 5; c.strokeStyle = tc;
    if (tg.foe === false) { for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(X, Y, q + 8, (i + 0.18) * Math.PI / 2, (i + 0.82) * Math.PI / 2); c.stroke(); } }
    else for (const a of [-1, 1]) for (const b of [-1, 1]) { c.beginPath(); c.moveTo(X + a * q, Y + b * (q - 26)); c.lineTo(X + a * q, Y + b * q); c.lineTo(X + a * (q - 26), Y + b * q); c.stroke(); }
    const x = X + 104, room = w - 78 - x, name = tg.name ?? '';
    p.dist(tg.dist, x, Y - 26, 54, tc, room);
    p.text(word, x, Y + 52, 42, tc, {weight: 800, max: room});
    if (name && name.toUpperCase() !== word) p.text(name, x, Y + 100, 42, tc, {max: room});
  }
  // The barrel's heat on the right, the course of the turret on top.
  const k = clamp(T.heat ?? 0), hc = k > 0.85 ? COL.red : k > 0.6 ? COL.amber : COL.green;
  p.frame(w - 66, h * 0.2, 30, h * 0.6, hc, 4, 6);
  p.box(w - 60, h * 0.2 + 6 + (h * 0.6 - 12) * (1 - k), 18, Math.max(2, (h * 0.6 - 12) * k), hc, 3);
  p.text('НАГРЕВ', w - 24, h * 0.2 - 18, 40, hc, {align: 'right', weight: 700});
  p.text('ДАЛЬНОСТЬ', 24, h * 0.2 - 18, 40, col, {weight: 700});
  p.dist(tg ? tg.dist : 420, 24, h * 0.2 + 36, 54, tc ?? col);
  // The hull under the gun: the barrel always looks up, the hull turns.
  c.save(); c.translate(82, h - 84); c.strokeStyle = col; c.lineWidth = 4;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -52); c.stroke();
  c.rotate(yaw);
  c.beginPath(); for (const [a, b] of [[-24, 34], [-24, -24], [-12, -38], [12, -38], [24, -24], [24, 34]]) c.lineTo(a, b); c.closePath(); c.stroke();
  c.restore();
  if (k > 0.98) { p.box(X - 130, h - 82, 260, 58, COL.red, 8); p.text('ПЕРЕГРЕВ', X, h - 38, 46, '#1a0503', {align: 'center', weight: 800}); }
}

const PAGES = {main: drive, side: plan, sight};
/** How wide the pages are written. */
export const BASE = {main: 1020, side: 459};

/** A dying computer: now and then the picture slips sideways in bands. Between the fits it reads well. */
const sick = (s) => (s.parts?.computer ?? 100) < 25;
function slip(ctx, r, s) {
  const n = Math.floor((s.t ?? 0) * 7), rnd = (i) => { const q = Math.sin((n * 7.13 + i * 3.71 + r.y) * 12.9898) * 43758.5453; return q - Math.floor(q); };
  if (rnd(0) > (s.parts.computer > 0 ? 0.3 : 0.5)) return;
  for (let i = 1; i <= 3; i++) {
    const h = Math.round(r.h * (0.05 + 0.12 * rnd(i))), y = Math.round((r.h - h) * rnd(i + 5)), dx = Math.round((rnd(i + 9) - 0.5) * r.w * 0.16);
    ctx.drawImage(ctx.canvas, r.x, r.y + y, r.w, h, dx, y, r.w, h);
    ctx.fillStyle = i % 2 ? 'rgba(255,90,80,.16)' : 'rgba(79,214,255,.14)'; ctx.fillRect(0, y, r.w, h);
  }
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(0, Math.round(r.h * rnd(14)), r.w, 3);
}

/** Draw a screen's page into its rectangle of the picture. */
export function drawScreen(ctx, id, r, s, kind, yaw = 0) {
  // No current: black glass. No computer: the screens say that one drives by hand.
  if (s.dark || (s.hand && id !== 'sight')) { ctx.save(); ctx.translate(r.x, r.y); if (id === 'sight') ctx.clearRect(0, 0, r.w, r.h); else { ctx.fillStyle = '#020303'; ctx.fillRect(0, 0, r.w, r.h); if (!s.dark) { ctx.font = `700 ${Math.round(Math.min(r.h * 0.16, r.w * 0.075))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = COL.amber; ctx.fillText('РУЧНОЙ ХОД', r.w / 2, r.h * 0.42); ctx.fillStyle = COL.dim; ctx.fillText('нет бортового блока', r.w / 2, r.h * 0.66); } } ctx.restore(); return; }
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.beginPath(); ctx.rect(0, 0, r.w, r.h); ctx.clip();
  if (id === 'sight') ctx.clearRect(0, 0, r.w, r.h);
  else { ctx.fillStyle = (FACES[kind] ?? COL).bg; ctx.fillRect(0, 0, r.w, r.h); }
  // Pages are written for screens 1020 (459) wide; another size is scaled to
  // its width. The sight is not: its words keep their size on a small glass.
  const base = BASE[id] ?? r.w;
  const k = r.w / base;
  ctx.save();
  ctx.scale(k, k);
  PAGES[id]?.(ctx, base, r.h / k, s, kind, FACES[kind] ?? COL, yaw);
  // What the finger would press: a frame round it.
  if (s.hot?.screen === id) { const q = s.hot; pen(ctx).frame(q.x + 2, q.y + 2, q.w - 4, q.h - 4, (FACES[kind] ?? COL).cyan, 4, 10); }
  ctx.restore();
  if (id !== 'sight' && sick(s)) slip(ctx, r, s);
  ctx.restore();
}
/** What a parked vehicle's screens show: only its name, dim. */
export function drawIdle(ctx, r, name, kind) {
  ctx.save(); ctx.translate(r.x, r.y);
  ctx.fillStyle = '#020405'; ctx.fillRect(0, 0, r.w, r.h);
  ctx.font = `700 ${Math.round(r.h * 0.2)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = (FACES[kind] ?? COL).line; ctx.fillText(name, r.w / 2, r.h / 2);
  ctx.restore();
}

/** What of the state a redraw depends on: numbers as coarse as they are shown. */
export function dashKey(s) {
  const q = (v, k) => Math.round((v ?? 0) * k);
  const warn = (s.warn ?? []).length ? Math.floor((s.t ?? 0) * 2) : 0;
  const near = s.dest ? (s.dest.dist < 995 ? Math.round(s.dest.dist / 5) : 1000 + Math.round(s.dest.dist / 100)) : -1;
  if (s.dark || s.hand) return s.dark ? 'dark' : 'hand';
  return [navKey(s.map), s.mark ? `${s.mark.name}${s.mark.age}${Math.round((s.mark.dist ?? 0) / 5)}` : '', s.range, q(s.speed, 3.6), q(s.limit, 3.6), q(s.energy, 1), q(s.hull, 1), Object.values(s.parts ?? {}).map((v) => Math.round(v / 5)).join(), !!s.reverse, !!s.handbrake, !!s.lights, !!s.engine,
    q(s.pitch, 57.3), q(s.roll, 57.3), s.dest ? 0 : q(s.heading, 0.5), s.road, s.dest?.name, near, s.map && s.dest?.next ? `${s.dest.next.dir}${Math.round((s.dest.next.in ?? 0) / (s.dest.next.in > 995 ? 100 : 5))}` : '', s.dest ? Math.round(s.dest.turn / 4) : 0, (s.cargo ?? []).join(), q(s.cargo_t, 10), q(s.temp, 0.5),
    s.turret ? q(s.turret.heat, 25) + (s.turret.target ? `${s.turret.target.name}${s.turret.target.foe}${Math.round(s.turret.target.dist / 5)}` : '') : '', (s.warn ?? []).join('|'), warn, s.good || (s.note ? `${s.note}${Math.floor((s.t ?? 0) / 3) % 3 === 0}` : ''), sick(s) ? Math.floor((s.t ?? 0) * 7) : '', s.hot ? `${s.hot.screen}${s.hot.id}` : '', s.page ? `${s.page.id}${Math.round(s.page.v)}${s.page.lines.join()}` : ''].join(';');
}
