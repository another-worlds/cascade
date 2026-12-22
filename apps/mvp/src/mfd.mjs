// MFD pages of the universal ship: pure drawing functions.
//
// Every page draws into a 2D context in a logical 512 × 384 frame (4:3, the
// shape of every MFD), whatever the canvas size: `drawPage` scales the
// context. Pages take plain data objects and never read world state, so the
// main loop feeds them what the core says (ADR 0001).
//
// Colours (ПВ-031, К-rules): white data, green normal, cyan selectable,
// amber attention, red alarm, magenta only for the route.
// Text sizes are chosen for the cockpit of ship.mjs: at the default seat view
// (fov 75°, 1920 × 1080, looking ahead) one logical pixel is about 0.6 frame
// pixels, so the smallest text here (32 px) lands at 19–20 px on the frame
// and the working text (35 px) near 21 px; zoomed (fov 40°) above 30 px.
// Measured by apps/mvp/dev/ship-bench.html?view=seat (window.__report).

export const MFD_W = 512;
export const MFD_H = 384;

export const COL = {
  bg: '#05090b',
  panel: '#0b1418',
  line: '#24363e',
  dim: '#7f939b',
  white: '#eef3f6',
  green: '#5fe08a',
  cyan: '#4fd6ff',
  amber: '#ffb53d',
  red: '#ff4b4b',
  magenta: '#ff5fd2',
};

// Smallest text 31, working text 34, big values 40 (logical px).
export const SIZE = {small: 32, text: 35, big: 40};
/** The page's place among the pages of its screen (cockpit/screens.mjs sets it). */
export const PAGING = {index: 0, count: 0};
const FAMILY = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const font = (px, weight = 600) => `${weight} ${px}px ${FAMILY}`;

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));

/** Format metres the way the devices show them: 950 м, 12,4 км, 1 250 км. */
export function fmtDist(m) {
  if (!Number.isFinite(m)) return '—';
  const a = Math.abs(m);
  if (a < 1000) return `${Math.round(m)} м`;
  if (a < 100_000) return `${(m / 1000).toFixed(1).replace('.', ',')} км`;
  return `${groups(Math.round(m / 1000))} км`;
}

/** 12 500 with thin spaces between groups. */
export function groups(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u2009');
}

/** Seconds as 0:42 or 12:05. */
export function fmtTime(s) {
  if (!Number.isFinite(s)) return '—';
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function text(ctx, str, x, y, {size = SIZE.text, color = COL.white, align = 'left', weight = 600, base = 'alphabetic'} = {}) {
  ctx.font = font(size, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

/** Shrink a string with an ellipsis until it fits `max` px at the current font. */
export function fit(ctx, str, max) {
  if (ctx.measureText(str).width <= max) return str;
  let s = str;
  while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
  return s + '…';
}

export function bar(ctx, x, y, w, h, value, color, {zones = [], marker = null} = {}) {
  ctx.fillStyle = COL.panel;
  ctx.fillRect(x, y, w, h);
  for (const z of zones) {
    ctx.fillStyle = z.color;
    ctx.globalAlpha = z.alpha ?? 0.35;
    ctx.fillRect(x + w * z.from, y, w * (z.to - z.from), h);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 3, Math.round(w * clamp01(value)), h - 6);
  ctx.strokeStyle = COL.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (marker != null) {
    const mx = x + w * clamp01(marker);
    ctx.fillStyle = COL.white;
    ctx.fillRect(mx - 2, y - 5, 4, h + 10);
  }
}

/**
 * Draw one page: clears, scales to the logical frame, draws the page name
 * with the page arrows ‹ › at the bottom (cyan: selectable), then calls the
 * page body. `page` is {title, index, count}.
 */
export function drawPage(ctx, w, h, title, body, {index = 0, count = 1, alert = null, title: override, footLeft = null} = {}) {
  if (override) title = override;
  if (PAGING.count) ({index, count} = PAGING);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.scale(w / MFD_W, h / MFD_H);
  // Footer: page name and arrows.
  const fy = MFD_H - 44;
  ctx.fillStyle = COL.panel;
  ctx.fillRect(0, fy, MFD_W, 44);
  ctx.fillStyle = COL.line;
  ctx.fillRect(0, fy, MFD_W, 2);
  text(ctx, '‹', 22, MFD_H - 11, {size: SIZE.text, color: COL.cyan, align: 'center'});
  text(ctx, '›', MFD_W - 22, MFD_H - 11, {size: SIZE.text, color: COL.cyan, align: 'center'});
  text(ctx, title, MFD_W / 2, MFD_H - 12, {size: SIZE.small, color: alert ? COL.amber : COL.dim, align: 'center', weight: 700});
  // A short note at the footer's left (e.g. the list position 2/16).
  if (footLeft) text(ctx, footLeft, 44, MFD_H - 12, {size: SIZE.small, color: COL.dim});
  // Page count: small ticks beside the right arrow.
  for (let i = 0; i < count && count > 1; i++) {
    ctx.fillStyle = i === index ? COL.cyan : COL.line;
    ctx.fillRect(MFD_W - 58 - (count - 1 - i) * 12, fy + 18, 8, 8);
  }
  ctx.beginPath();
  ctx.rect(0, 0, MFD_W, fy);
  ctx.clip();
  body(ctx);
  ctx.restore();
}

// ---------------------------------------------------------------- ship status

/**
 * Left MFD «Корабль».
 * data: {mode: 'SCM'|'NAV'|'QT'|'ПАРК', speed (m/s), altitude (m, null in
 * space), power 0..1, fuel 0..1, qtFuel 0..1, wear: [{name, value 0..1}],
 * gear: bool (down), alarm: string|null, coupled: bool (false shows СВОБ),
 * brake: bool (the space brake held: a lit ТОРМОЗ badge)}
 */
export function drawShipStatus(ctx, w, h, d = {}) {
  drawPage(ctx, w, h, 'КОРАБЛЬ', (c) => {
    // Row 1: mode and speed.
    const modeColor = d.mode === 'QT' ? COL.magenta : COL.green;
    text(c, d.mode ?? 'SCM', 16, 44, {size: SIZE.big, color: modeColor, weight: 700});
    text(c, `${groups(d.speed ?? 0)} м/с`, MFD_W - 16, 44, {size: SIZE.big, align: 'right', weight: 700});
    // Flight assist between them (SC): the space brake (X) as a lit badge,
    // otherwise decoupled flight (C) in amber; coupled shows nothing extra.
    if (d.brake) {
      c.fillStyle = COL.amber;
      c.fillRect(132, 10, 150, 44);
      text(c, 'ТОРМОЗ', 207, 44, {size: SIZE.small, color: COL.bg, align: 'center', weight: 800});
    } else if (d.coupled === false) {
      c.strokeStyle = COL.amber; c.lineWidth = 3;
      c.strokeRect(134, 12, 146, 40);
      text(c, 'СВОБ', 207, 44, {size: SIZE.small, color: COL.amber, align: 'center', weight: 700});
    }
    // Row 2: altitude and gear.
    const alt = d.altitude == null ? 'космос' : `выс ${fmtDist(d.altitude)}`;
    text(c, alt, 16, 88, {size: SIZE.text});
    text(c, d.gear ? 'шасси ▼' : 'шасси ▲', MFD_W - 16, 88, {size: SIZE.text, color: d.gear ? COL.amber : COL.dim, align: 'right'});
    // Bars: power block, shield, quantum fuel.
    const rows = [
      ['ПИТ', d.power ?? 1],
      ['ЩИТ', d.shield ?? d.fuel ?? 1],
      ['КВТ', d.qtFuel ?? 1],
    ];
    let y = 108;
    for (const [label, v] of rows) {
      const col = v < 0.6 && label !== 'КВТ' ? (v < 0.3 ? COL.red : COL.amber) : v < 0.15 ? COL.red : v < 0.3 ? COL.amber : COL.green;
      text(c, label, 16, y + 30, {size: SIZE.small, color: COL.dim});
      bar(c, 104, y + 6, 290, 28, v, col);
      text(c, `${Math.round(clamp01(v) * 100)}`, MFD_W - 16, y + 30, {size: SIZE.small, align: 'right'});
      y += 42;
    }
    // The symptom (a worn part shows in the controls), the alarm, or the worst part.
    if (d.alarm) {
      text(c, fit(c, d.alarm, MFD_W - 32), 16, 326, {size: SIZE.text, color: COL.red, weight: 700});
    }
    if (d.symptom) {
      c.font = font(SIZE.text, 700);
      text(c, fit(c, d.symptom, MFD_W - 32), 16, d.alarm ? 282 : 326, {size: SIZE.text, color: COL.amber, weight: 700});
    }
    if (!d.alarm && !d.symptom) {
      const wear = [...(d.wear ?? [])].sort((a, b) => a.value - b.value)[0];
      if (wear) {
        const col = wear.value < 0.3 ? COL.red : wear.value < 0.6 ? COL.amber : COL.green;
        c.font = font(SIZE.text);
        text(c, fit(c, `${wear.name} ${Math.round(wear.value * 100)} %`, MFD_W - 32), 16, 326, {size: SIZE.text, color: col});
      }
    }
  }, {index: 0, count: 2, alert: d.alarm || d.symptom});
}

// ---------------------------------------------------------------- route

/**
 * Right MFD «Связь и маршрут»: quantum destinations and the jump phases.
 * data: {dests: [{id, name, distance (m), ok (bool), reason?}], selected: id,
 * phase: 'idle'|'spool'|'calib'|'travel'|'done', spool 0..1, calib 0..1,
 * travel 0..1, eta (s), reason: string|null (refusal), scroll: first row,
 * armed: quantum mode on (a magenta frame, title КВАНТ)}
 */
export function drawRoute(ctx, w, h, d = {}) {
  drawPage(ctx, w, h, 'МАРШРУТ', (c) => {
    if (d.hail) drawHail(c, d.hail);
    else {
      const dests = d.dests ?? [];
      const rows = 4;
      const sel = dests.findIndex((x) => x.id === d.selected);
      let first = d.scroll ?? Math.max(0, Math.min(sel - 1, dests.length - rows));
      if (!Number.isFinite(first) || first < 0) first = 0;
      let y = 8;
      for (let i = first; i < Math.min(dests.length, first + rows); i++) {
        const x = dests[i];
        const isSel = i === sel;
        if (isSel) {
          c.fillStyle = 'rgba(255,95,210,0.16)';
          c.fillRect(4, y, MFD_W - 8, 44);
          c.fillStyle = COL.magenta;
          c.fillRect(4, y, 6, 44);
        }
        const col = isSel ? COL.magenta : x.ok === false ? COL.dim : COL.cyan;
        c.font = font(SIZE.text);
        const dist = fmtDist(x.distance);
        const dw = c.measureText(dist).width;
        text(c, fit(c, x.name, MFD_W - 50 - dw), 20, y + 34, {size: SIZE.text, color: col});
        text(c, dist, MFD_W - 14, y + 34, {size: SIZE.text, color: isSel ? COL.white : COL.dim, align: 'right'});
        y += 46;
      }
      // Quantum mode armed (B): a magenta frame round the list.
      if (d.armed) {
        c.strokeStyle = COL.magenta;
        c.lineWidth = 4;
        c.strokeRect(2, 4, MFD_W - 4, 186);
      }
    }
    c.fillStyle = COL.line;
    c.fillRect(0, 194, MFD_W, 2);
    // Mining: the laser's energy in view (the right screen is in the default seat view).
    if (d.laser) { drawLaserBar(c, d.laser, 204); return; }
    // Phases or refusal.
    if (d.reason) {
      c.font = font(SIZE.text, 700);
      const words = String(d.reason).split(' ');
      let line = '';
      let ly = 244;
      for (const wd of words) {
        const t = line ? `${line} ${wd}` : wd;
        if (c.measureText(t).width > MFD_W - 32 && line) {
          text(c, line, 16, ly, {size: SIZE.text, color: COL.amber, weight: 700});
          line = wd;
          ly += 40;
          if (ly > 330) break;
        } else line = t;
      }
      if (ly <= 330) text(c, line, 16, ly, {size: SIZE.text, color: COL.amber, weight: 700});
      return;
    }
    const phases = [
      ['РАЗГ', d.spool ?? 0, d.phase === 'spool'],
      ['КАЛ', d.calib ?? 0, d.phase === 'calib'],
      ['ПРЫЖ', d.travel ?? 0, d.phase === 'travel'],
    ];
    let py = 204;
    for (const [label, v, active] of phases) {
      const done = clamp01(v) >= 1;
      text(c, label, 16, py + 32, {size: SIZE.small, color: active ? COL.white : COL.dim});
      bar(c, 112, py + 8, 250, 28, v, done ? COL.green : COL.magenta);
      if (active && label === 'ПРЫЖ' && Number.isFinite(d.eta)) {
        text(c, fmtTime(d.eta), MFD_W - 14, py + 32, {size: SIZE.small, align: 'right'});
      } else {
        text(c, done ? 'ГОТ' : `${Math.round(clamp01(v) * 100)}`, MFD_W - 14, py + 32, {size: SIZE.small, color: done ? COL.green : COL.white, align: 'right'});
      }
      py += 40;
    }
  }, {index: 0, count: 2, alert: d.reason || (d.hail && d.hail.color === 'red'), title: d.hail ? (d.hail.color === 'cyan' ? 'СКАНЕР' : d.hail.from?.startsWith('Диспетчер') ? 'ДИСПЕТЧЕР' : 'СВЯЗЬ') : d.armed ? 'КВАНТ' : undefined,
    footLeft: (d.dests ?? []).length > 4 ? `${Math.max(1, (d.dests ?? []).findIndex((x) => x.id === d.selected) + 1)}/${d.dests.length}` : null});
}

/** The laser's energy bar: green zone 45–65, burst at 85, seconds held. */
function drawLaserBar(c, l, y) {
  const e = clamp01(l.energy ?? 0);
  const bx = 112, bw = 290, bh = 36, by = y + 10;
  text(c, 'ЛАЗ', 16, by + 28, {size: SIZE.small, color: l.on ? COL.white : COL.dim});
  c.fillStyle = COL.panel; c.fillRect(bx, by, bw, bh);
  c.fillStyle = 'rgba(95,224,138,0.35)'; c.fillRect(bx + bw * 0.45, by, bw * 0.2, bh);
  c.fillStyle = 'rgba(255,75,75,0.35)'; c.fillRect(bx + bw * 0.85, by, bw * 0.15, bh);
  const col = e >= 0.85 ? COL.red : e >= 0.45 && e <= 0.65 ? COL.green : COL.amber;
  c.fillStyle = col; c.fillRect(bx, by + 7, bw * e, bh - 14);
  c.fillStyle = COL.red; c.fillRect(bx + bw * 0.85 - 2, by - 5, 4, bh + 10);
  c.fillStyle = COL.white; c.fillRect(bx + bw * e - 2, by - 5, 4, bh + 10);
  text(c, `${Math.round(e * 100)}`, MFD_W - 14, by + 28, {size: SIZE.small, color: col, align: 'right', weight: 700});
  const g = Math.max(0, Math.min(4, l.green ?? 0));
  // Seconds in the green zone: four cells.
  text(c, 'ЗЕЛ', 16, by + 82, {size: SIZE.small, color: COL.dim});
  for (let i = 0; i < 4; i++) {
    const f = Math.max(0, Math.min(1, g - i));
    c.fillStyle = COL.panel; c.fillRect(bx + i * 74, by + 56, 66, 30);
    c.fillStyle = COL.green; c.fillRect(bx + i * 74, by + 56, 66 * f, 30);
  }
  text(c, `мощн ${Math.round(clamp01(l.power ?? 0) * 100)}`, MFD_W - 14, by + 82, {size: SIZE.small, color: COL.white, align: 'right'});
}

/** A call on the comms (the pirate's hail): who, what, how far. */
function drawHail(c, h) {
  // cyan: the scanner; green: the dispatcher (berth Д1, 22.12); red: a hostile call.
  const col = COL[h.color] ?? COL.red;
  c.fillStyle = h.color === 'cyan' ? 'rgba(79,214,255,0.10)' : h.color === 'green' ? 'rgba(95,224,138,0.12)' : h.color === 'amber' ? 'rgba(255,181,61,0.14)' : 'rgba(255,75,75,0.12)';
  c.fillRect(4, 6, MFD_W - 8, 182);
  c.fillStyle = col;
  c.fillRect(4, 6, 6, 182);
  c.font = font(SIZE.text, 700);
  text(c, fit(c, h.from ?? '', MFD_W - 40), 22, 44, {size: SIZE.text, color: col, weight: 700});
  c.font = font(SIZE.text);
  text(c, fit(c, h.text ?? '', MFD_W - 40), 22, 92, {size: SIZE.text, color: COL.white});
  text(c, h.state ?? '', 22, 138, {size: SIZE.small, color: h.color === 'green' ? COL.green : COL.amber, weight: 700});
  if (h.distance != null) text(c, fmtDist(h.distance), MFD_W - 16, 138, {size: SIZE.small, color: COL.white, align: 'right'});
  if (h.line) { c.font = font(SIZE.small); text(c, fit(c, h.line, MFD_W - 40), 22, 178, {size: SIZE.small, color: COL.dim}); }
}

// ---------------------------------------------------------------- modules

/**
 * Bottom centre MFD «Модули»: the cassette and the mining laser.
 * data: {cells: [6 × {label, fill 0..1} | null] (cell i = lane i % 2, row
 * i / 2, row 0 nearest the cockpit), laser: {on, energy 0..1 (0.45–0.65 is
 * the green zone, 0.85+ danger)}, storage: 0..1 (mining storage)}
 */
export function drawModules(ctx, w, h, d = {}) {
  drawPage(ctx, w, h, 'МОДУЛИ', (c) => {
    // Cassette 2 × 3, drawn as seen from above with the nose up.
    const cells = d.cells ?? [];
    const cw = 104, ch = 88, gx = 16;
    text(c, 'ГРУЗ', gx, 40, {size: SIZE.small, color: COL.dim});
    for (let i = 0; i < 6; i++) {
      const lane = i % 2, row = (i / 2) | 0;
      const x = gx + lane * (cw + 8);
      const y = 52 + row * (ch + 6);
      const cell = cells[i];
      c.fillStyle = COL.panel;
      c.fillRect(x, y, cw, ch);
      if (cell) {
        const f = clamp01(cell.fill ?? 1);
        c.fillStyle = 'rgba(95,224,138,0.28)';
        c.fillRect(x, y + ch * (1 - f), cw, ch * f);
        c.font = font(SIZE.small);
        text(c, fit(c, cell.label ?? '', cw - 12), x + 6, y + 38, {size: SIZE.small, color: COL.white});
        text(c, `${Math.round(f * 100)}`, x + 6, y + 76, {size: SIZE.small, color: COL.green});
      } else {
        text(c, '—', x + cw / 2, y + 58, {size: SIZE.small, color: COL.dim, align: 'center'});
      }
      c.strokeStyle = cell ? COL.green : COL.line;
      c.lineWidth = 2;
      c.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
    }
    // Mining laser energy: vertical bar, green zone 45–65, danger from 85.
    const lx = 268;
    const laser = d.laser ?? {};
    text(c, 'ЛАЗЕР', lx, 40, {size: SIZE.small, color: COL.dim});
    text(c, laser.on ? 'ВКЛ' : 'ВЫКЛ', MFD_W - 14, 40, {size: SIZE.small, color: laser.on ? COL.green : COL.dim, align: 'right'});
    const e = clamp01(laser.energy ?? 0);
    const bx = lx, by = 62, bw = 230, bh = 40;
    c.fillStyle = COL.panel;
    c.fillRect(bx, by, bw, bh);
    c.fillStyle = 'rgba(95,224,138,0.35)';
    c.fillRect(bx + bw * 0.45, by, bw * 0.2, bh);
    c.fillStyle = 'rgba(255,75,75,0.35)';
    c.fillRect(bx + bw * 0.85, by, bw * 0.15, bh);
    const ecol = e >= 0.85 ? COL.red : e >= 0.45 && e <= 0.65 ? COL.green : COL.amber;
    c.fillStyle = ecol;
    c.fillRect(bx, by + 8, bw * e, bh - 16);
    c.fillStyle = COL.white;
    c.fillRect(bx + bw * e - 2, by - 6, 4, bh + 12);
    c.strokeStyle = COL.line;
    c.lineWidth = 2;
    c.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    // The danger mark at 85.
    c.fillStyle = COL.red;
    c.fillRect(bx + bw * 0.85 - 2, by - 6, 4, bh + 12);
    text(c, `${Math.round(e * 100)} %`, lx, 140, {size: SIZE.big, color: ecol, weight: 700});
    text(c, '45–65', MFD_W - 14, 140, {size: SIZE.small, color: COL.green, align: 'right'});
    if (laser.on || laser.power != null) {
      const g = Math.max(0, Math.min(4, laser.green ?? 0));
      text(c, `мощн ${Math.round(clamp01(laser.power ?? 0) * 100)}`, lx, 180, {size: SIZE.small, color: COL.white});
      text(c, `${g.toFixed(1).replace('.', ',')} с`, MFD_W - 14, 180, {size: SIZE.small, color: g > 0 ? COL.green : COL.dim, align: 'right'});
    }
    // Mining storage.
    text(c, 'ДОБЫЧА', lx, 226, {size: SIZE.small, color: COL.dim});
    const s = clamp01(d.storage ?? 0);
    bar(c, lx, 238, 230, 28, s, s > 0.9 ? COL.amber : COL.green);
    text(c, `${Math.round(s * 1000)} кг`, lx, 300, {size: SIZE.small, color: COL.white});
  }, {index: 0, count: 2, alert: d.accept, title: d.accept ? 'F — ПРИНЯТЬ ТРЮМ' : d.mining ? 'ДОБЫЧА' : undefined});
}

// ---------------------------------------------------------------- radar

/**
 * Top centre MFD: radar, top-down with the nose up.
 * data: {range (m), blips: [{x, z (ship-local metres, −z ahead), kind:
 * 'ship'|'rock'|'place'|'beacon'|'hostile', label?}], heading (deg)}
 */
export function drawRadar(ctx, w, h, d = {}) {
  drawPage(ctx, w, h, 'РАДАР', (c) => {
    const cx = MFD_W / 2, cy = 168, r = 150;
    c.strokeStyle = COL.line;
    c.lineWidth = 2;
    for (const k of [1, 0.66, 0.33]) {
      c.beginPath();
      c.arc(cx, cy, r * k, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(cx - r, cy); c.lineTo(cx + r, cy);
    c.moveTo(cx, cy - r); c.lineTo(cx, cy + r);
    c.stroke();
    // Own ship.
    c.fillStyle = COL.white;
    c.beginPath();
    c.moveTo(cx, cy - 12); c.lineTo(cx + 8, cy + 8); c.lineTo(cx - 8, cy + 8);
    c.closePath();
    c.fill();
    const range = d.range ?? 5000;
    const colors = {ship: COL.cyan, rock: COL.white, place: COL.green, beacon: COL.magenta, hostile: COL.red};
    for (const b of d.blips ?? []) {
      let bx = b.x / range, bz = b.z / range;
      const dd = Math.hypot(bx, bz);
      const out = dd > 1;
      if (out) { bx /= dd; bz /= dd; }
      const px = cx + bx * r, py = cy + bz * r;
      c.fillStyle = colors[b.kind] ?? COL.white;
      c.globalAlpha = out ? 0.6 : 1;
      if (b.kind === 'rock') c.fillRect(px - 5, py - 5, 10, 10);
      else if (b.kind === 'hostile') {
        // A hostile contact: a red diamond in a ring, larger than the rest.
        c.beginPath();
        c.moveTo(px, py - 10); c.lineTo(px + 10, py); c.lineTo(px, py + 10); c.lineTo(px - 10, py);
        c.closePath();
        c.fill();
        c.strokeStyle = colors.hostile; c.lineWidth = 3;
        c.beginPath(); c.arc(px, py, 17, 0, Math.PI * 2); c.stroke();
      } else {
        c.beginPath();
        c.arc(px, py, 7, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }
    text(c, fmtDist(range), 14, 40, {size: SIZE.small, color: COL.dim});
    if (Number.isFinite(d.heading)) text(c, `${Math.round(d.heading)}°`, MFD_W - 14, 40, {size: SIZE.small, color: COL.white, align: 'right'});
  }, {index: 0, count: 1});
}

/** Sample data for benches and the first frame. */
export const SAMPLE = {
  ship: {mode: 'SCM', speed: 0, altitude: 2, power: 0.82, fuel: 0.64, qtFuel: 0.9, gear: true,
    wear: [{name: 'Корпус', value: 0.98}, {name: 'Шасси', value: 0.71}, {name: 'Двигатель', value: 0.92}]},
  route: {selected: 'belt_station', phase: 'spool', spool: 0.62, calib: 0, travel: 0, eta: 28,
    dests: [
      {id: 'station', name: 'Главная станция', distance: 405_000, ok: true},
      {id: 'belt_station', name: 'Станция пояса', distance: 59_700_000, ok: true},
      {id: 'settlement', name: 'Посёлок на Луне', distance: 59_800_000, ok: true},
      {id: 'frontier', name: 'Фронтир', distance: 1_250_000, ok: false},
    ]},
  modules: {cells: [{label: 'Вода', fill: 1}, null, null, {label: 'Руда', fill: 0.6}, null, null],
    laser: {on: true, energy: 0.55}, storage: 0.34},
  radar: {range: 5000, heading: 12, blips: [
    {x: 1200, z: -2600, kind: 'ship'}, {x: -2200, z: -900, kind: 'rock'}, {x: -400, z: -4200, kind: 'beacon'},
    {x: 3000, z: 1500, kind: 'place'}, {x: 7000, z: -7000, kind: 'hostile'}]},
};
