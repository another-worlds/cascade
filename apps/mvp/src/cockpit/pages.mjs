// The cockpit's own pages for the four MFDs, in the frame and the colours of
// mfd.mjs: white data, green normal, cyan what you can set, amber attention,
// red alarm. Each page answers one question of the pilot:
//
//   left    СУДНО what holds and where the power goes · НЕИСПРАВНОСТИ what is broken, what it does, how to mend it
//   top     РАДАР who is round me · ПОСАДКА how to set the ship down (by itself near a pad)
//   right   МАРШРУТ (mfd.mjs) · ДИСПЕТЧЕР the pad, the corridor, the debts · ЦЕЛЬ
//   bottom  МОДУЛИ (mfd.mjs) · ГРУЗ what lies where, what it weighs
//
// Pure functions: (ctx, w, h, data).
import {COL, SIZE, MFD_W, drawPage, fmtDist, groups, text, fit, bar} from '../mfd.mjs';

const S = SIZE.small, T = SIZE.text;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ru = (v, n = 1) => v.toFixed(n).replace('.', ',').replace('-', '−');
const byPct = (v) => (v < 40 ? COL.red : v < 70 ? COL.amber : COL.green);
const poly = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); };
const mix = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
/** A key that sets something: a cyan cap. */
function key(c, s, x, y) {
  c.fillStyle = 'rgba(79,214,255,0.16)'; c.fillRect(x, y, 34, 34);
  c.strokeStyle = COL.cyan; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, 32, 32);
  text(c, s, x + 17, y + 28, {size: 30, color: COL.cyan, align: 'center', weight: 800});
}

/** The ship from above by sectors, the shield round it, the pips, the heat. */
export function drawSelf(ctx, w, h, d) {
  const alarm = Math.min(...d.hull) < 40 || d.hot;
  drawPage(ctx, w, h, 'СУДНО', (c) => {
    // Hull: bow, port, starboard, stern; the shield as arcs outside.
    const x = 122, y = 150;
    const part = (k, p) => {
      const v = d.hull[k], col = byPct(v), hit = d.struck.age < 1.2 && d.struck.sector === k && !d.struck.absorbed;
      poly(c, p.map(([a, b]) => [x + a, y + b]));
      c.fillStyle = hit ? COL.white : mix(col, v >= 70 ? 0.22 : 0.5); c.fill();
      c.strokeStyle = col; c.lineWidth = 3; c.stroke();
    };
    part(0, [[-14, -100], [14, -100], [36, -52], [-36, -52]]);
    part(2, [[-40, -46], [-6, -46], [-6, 58], [-62, 58], [-62, -8]]);
    part(3, [[40, -46], [6, -46], [6, 58], [62, 58], [62, -8]]);
    part(1, [[-62, 64], [62, 64], [46, 96], [-46, 96]]);
    const arcs = [[0, -Math.PI / 2], [3, 0], [1, Math.PI / 2], [2, Math.PI]];
    for (const [k, a] of arcs) {
      const v = d.shield[k], hit = d.struck.age < 1.2 && d.struck.sector === k && d.struck.absorbed;
      c.beginPath(); c.ellipse(x, y, 96, 132, 0, a - 0.62, a + 0.62);
      c.strokeStyle = COL.line; c.lineWidth = 10; c.stroke();
      if (v > 0) { c.beginPath(); c.ellipse(x, y, 96, 132, 0, a - 0.62 * v / 100, a + 0.62 * v / 100); c.strokeStyle = hit ? COL.white : v < 40 ? COL.amber : COL.cyan; c.lineWidth = 10; c.stroke(); }
    }
    // Top and belly.
    for (const [k, px, up] of [[4, 20, 1], [5, 138, 0]]) {
      c.fillStyle = byPct(d.hull[k]); poly(c, up ? [[px, 328], [px + 26, 328], [px + 13, 306]] : [[px, 306], [px + 26, 306], [px + 13, 328]]); c.fill();
      text(c, String(d.hull[k]), px + 36, 329, {size: S, color: byPct(d.hull[k])});
    }
    // Power: three columns of pips, the key above, what it gives below.
    const G = [['1', 'ДВГ', d.pips[0], d.gain.thrust, COL.cyan], ['2', 'ОРЖ', d.pips[1], d.gain.guns, COL.red], ['3', 'СИС', d.pips[2], d.gain.shield, COL.green]];
    G.forEach(([k, name, n, gain, col], i) => {
      const px = 276 + i * 80;
      key(c, k, px + 15, 8);
      for (let q = 0; q < 4; q++) {
        const on = q < n, yy = 126 - q * 26;
        c.fillStyle = on ? col : COL.panel; c.fillRect(px, yy, 64, 20);
        c.strokeStyle = on ? col : COL.line; c.lineWidth = 2; c.strokeRect(px + 1, yy + 1, 62, 18);
      }
      text(c, name, px + 32, 180, {size: S, align: 'center', color: d.lit === i ? COL.white : COL.dim});
      text(c, `×${ru(gain, gain % 0.1 > 0.04 && gain % 0.1 < 0.06 ? 2 : 1)}`, px + 32, 214, {size: S, align: 'center', color: gain > 1.001 ? COL.green : gain < 0.999 ? COL.amber : COL.dim});
    });
    c.fillStyle = COL.line; c.fillRect(268, 226, 236, 2);
    text(c, 'БУСТ', 270, 262, {size: S, color: COL.dim});
    bar(c, 372, 236, 128, 30, d.boost / 100, d.spent ? COL.red : COL.cyan);
    text(c, 'ТЕПЛО', 270, 300, {size: S, color: COL.dim});
    bar(c, 384, 274, 116, 30, d.heat / 100, d.hot ? COL.red : d.heat > 82 ? COL.amber : COL.green);
    text(c, `ТЯГА ${Math.round(d.gain.total * 100)} %`, 270, 336, {size: S, color: d.gain.total < 0.9 ? COL.amber : COL.white});
  }, {alert: alarm});
}

const EFFECT = {
  power_block: (v) => (v <= 0 ? 'нет тяги и света' : v < 60 ? 'тяга −25 %, разгон +3 с' : ''),
  thrusters: (v) => (v < 50 ? `боковая тяга −${Math.round((0.4 - 0.4 * v / 50) * 100)} %` : ''),
  shield: (v, d) => (v <= d.shieldDown ? 'щит не держится' : ''),
  gear: (v) => (v < 50 ? 'садитесь мягче 2,5 м/с' : ''),
  quantum: (v) => (v < 10 ? 'прыжок невозможен' : v < 50 ? 'разгон привода +4 с' : ''),
  laser: (v) => (v < 50 ? 'лазер не зажжётся' : ''),
  hull: (v) => (v < 40 ? 'пробоины: бьёт по частям' : ''),
};
/** What is broken, what it does and how to mend it. */
export function drawDiag(ctx, w, h, d) {
  const list = [...d.parts].sort((a, b) => a.health - b.health);
  const bad = list.filter((p) => p.health < 60);
  drawPage(ctx, w, h, 'НЕИСПРАВНОСТИ', (c) => {
    list.slice(0, 4).forEach((p, i) => {
      const y = 6 + i * 48;
      if (i % 2 === 0) { c.fillStyle = 'rgba(255,255,255,0.03)'; c.fillRect(6, y, MFD_W - 12, 46); }
      c.font = `600 ${T}px Inter, "Segoe UI", Roboto, sans-serif`;
      text(c, fit(c, p.name, 270), 16, y + 35, {size: T, color: p.health < 60 ? COL.white : COL.dim});
      bar(c, 300, y + 10, 124, 26, p.health / 100, byPct(p.health));
      text(c, p.installed ? String(p.health) : 'нет', MFD_W - 14, y + 35, {size: T, align: 'right', color: byPct(p.health)});
    });
    c.fillStyle = COL.line; c.fillRect(0, 202, MFD_W, 2);
    const p = bad[0];
    if (!p) { text(c, 'Всё в порядке', 16, 246, {size: T, color: COL.green, weight: 700}); text(c, `обслуживание ${d.cost ? `${d.cost} кр` : 'не нужно'}`, 16, 290, {size: S, color: COL.dim}); return; }
    text(c, fit(c, EFFECT[p.key]?.(p.health, d) || 'изношено', MFD_W - 32), 16, 244, {size: T, color: COL.amber, weight: 700});
    text(c, p.key === 'power_block' ? 'Новый блок — люк справа' : 'Чинят в порту: «Ремонт»', 16, 286, {size: T});
    text(c, p.key === 'power_block' ? 'выкл → замена → проверка' : `счёт сейчас ${d.cost} кр`, 16, 326, {size: S, color: COL.dim});
  }, {alert: bad.length > 0});
}

/** The dispatcher: the pad, the corridor across and along, the debts. */
export function drawComms(ctx, w, h, d) {
  const {phase} = d, held = phase === 'cleared' || phase === 'corridor' || phase === 'warned';
  const col = phase === 'warned' ? COL.amber : phase === 'withdrawn' ? COL.red : held || phase === 'landed' ? COL.green : COL.dim;
  const word = {free: 'НЕТ ЗАХОДА', cleared: 'ПОСАДКА РАЗРЕШЕНА', corridor: 'В КОРИДОРЕ', warned: `ВЕРНИТЕСЬ: ${d.left} С`, withdrawn: d.ban > 0 ? `ЗАКРЫТО ЕЩЁ ${d.banText}` : 'РАЗРЕШЕНИЕ СНЯТО', landed: 'НА ПЛОЩАДКЕ', departing: 'ВЫЛЕТ РАЗРЕШЁН'}[phase] ?? '';
  drawPage(ctx, w, h, `ДИСПЕТЧЕР ${d.number}`, (c) => {
    c.fillStyle = mix(col, 0.16); c.fillRect(4, 6, MFD_W - 8, 46); c.fillStyle = col; c.fillRect(4, 6, 6, 46);
    text(c, word, 22, 41, {size: T, color: col, weight: 700});
    // Across: the gate as a frame, the ship as a dot.
    const gx = 16, gy = 66, gw = 232, gh = 168;
    c.fillStyle = COL.panel; c.fillRect(gx, gy, gw, gh);
    const k = Math.min((gw - 90) / d.gate[0], (gh - 66) / d.gate[1]), cx = gx + gw / 2, cy = gy + gh / 2;
    c.strokeStyle = held ? col : COL.line; c.lineWidth = 4; c.strokeRect(cx - d.gate[0] * k / 2, cy - d.gate[1] * k / 2, d.gate[0] * k, d.gate[1] * k);
    c.strokeStyle = COL.line; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx, gy + 6); c.lineTo(cx, gy + gh - 6); c.moveTo(gx + 6, cy); c.lineTo(gx + gw - 6, cy); c.stroke();
    if (d.near) {
      const px = clamp(cx + d.x * k, gx + 12, gx + gw - 12), py = clamp(cy - d.v * k, gy + 12, gy + gh - 12);
      c.fillStyle = d.out > 0 ? COL.amber : COL.white; c.beginPath(); c.arc(px, py, 9, 0, 7); c.fill();
      c.strokeStyle = c.fillStyle; c.lineWidth = 3; c.beginPath(); c.moveTo(px - 20, py); c.lineTo(px + 20, py); c.stroke();
      if (d.out > 0) text(c, `вне на ${Math.round(d.out)} м`, cx, gy + gh - 8, {size: 28, color: COL.amber, align: 'center'});
    } else text(c, 'далеко', cx, cy + 12, {size: S, color: COL.dim, align: 'center'});
    // Along: from the entrance to the pad.
    const lx = 268;
    text(c, fmtDist(d.distance), lx, 100, {size: SIZE.big, weight: 700});
    text(c, 'до площадки', lx, 134, {size: 28, color: COL.dim});
    const bx = lx + 4, bw = 222, f = clamp(1 - d.s / Math.max(1, d.length), 0, 1);
    c.fillStyle = COL.line; c.fillRect(bx, 164, bw, 6);
    for (let i = 0; i <= 8; i++) { c.fillStyle = held ? col : COL.line; c.fillRect(bx + bw * i / 8 - 2, 156, 4, 22); }
    c.fillStyle = COL.white; poly(c, [[bx + bw * f + 10, 167], [bx + bw * f - 8, 155], [bx + bw * f - 8, 179]]); c.fill();
    text(c, d.violations ? `нарушений ${d.violations}/3` : 'нарушений нет', lx, 226, {size: 30, color: d.violations ? COL.amber : COL.dim});
    c.fillStyle = COL.line; c.fillRect(0, 244, MFD_W, 2);
    // What a key does now.
    const can = phase === 'cleared' || phase === 'corridor' ? 'отменить заход' : phase === 'warned' ? 'сначала к огням' : phase === 'landed' ? 'площадка ваша' : d.ban > 0 ? 'ждите' : 'запросить посадку';
    key(c, 'T', 16, 256); text(c, can, 62, 285, {size: T, color: d.ban > 0 || phase === 'landed' || phase === 'warned' ? COL.dim : COL.cyan});
    if (d.debt > 0) text(c, `долг ${groups(d.debt)} кр`, MFD_W - 14, 285, {size: S, align: 'right', color: COL.red});
    key(c, 'G', 16, 298); text(c, d.assist ? 'ведёт помощь посадки' : 'помощь посадки', 62, 327, {size: T, color: d.assist ? COL.green : held || !d.dock ? COL.cyan : COL.dim});
  }, {alert: phase === 'warned' || phase === 'withdrawn'});
}

/** The target: what it is, how far, what is left of it. */
export function drawTarget(ctx, w, h, d) {
  drawPage(ctx, w, h, 'ЦЕЛЬ', (c) => {
    const t = d.target;
    if (!t) {
      text(c, 'Враждебных нет', 16, 44, {size: T, color: COL.green, weight: 700});
      let y = 92;
      for (const q of (d.near ?? []).slice(0, 5)) { c.font = `600 ${T}px Inter, "Segoe UI", sans-serif`; text(c, fit(c, q.name, 320), 16, y, {size: T}); text(c, fmtDist(q.d), MFD_W - 14, y, {size: T, align: 'right', color: COL.dim}); y += 46; }
      return;
    }
    text(c, t.name, 16, 44, {size: T, color: COL.red, weight: 700});
    text(c, fmtDist(t.d), MFD_W - 14, 46, {size: SIZE.big, align: 'right', weight: 700});
    // Its shape with a ring of shield.
    const x = 104, y = 178;
    c.beginPath(); c.arc(x, y, 84, 0, 7); c.strokeStyle = COL.line; c.lineWidth = 9; c.stroke();
    if (t.shield > 0) { c.beginPath(); c.arc(x, y, 84, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t.shield / 100); c.strokeStyle = COL.cyan; c.lineWidth = 9; c.stroke(); }
    poly(c, [[0, -62], [10, -20], [56, 34], [14, 26], [8, 52], [-8, 52], [-14, 26], [-56, 34], [-10, -20]].map(([a, b]) => [x + a, y + b]));
    c.fillStyle = mix(byPct(t.hull), 0.35); c.fill(); c.strokeStyle = byPct(t.hull); c.lineWidth = 3; c.stroke();
    const rows = [['ЩИТ', t.shield, COL.cyan], ['КОРПУС', t.hull, byPct(t.hull)]];
    rows.forEach(([n, v, col], i) => { const q = 78 + i * 62; text(c, n, 214, q + 24, {size: S, color: COL.dim}); text(c, String(Math.round(v)), MFD_W - 14, q + 24, {size: S, align: 'right'}); bar(c, 214, q + 32, 284, 20, v / 100, col); });
    text(c, `${t.rate >= 0 ? 'сближение' : 'уходит'} ${Math.abs(t.rate).toFixed(0)} м/с`, 214, 234, {size: S, color: t.rate >= 0 ? COL.amber : COL.white});
    c.fillStyle = COL.line; c.fillRect(0, 274, MFD_W, 2);
    text(c, t.aim < 5 ? 'НОС НА УПРЕЖДЕНИИ' : `упреждение ${t.aim.toFixed(0)}° от носа`, 16, 318, {size: T, color: t.aim < 5 ? COL.green : COL.amber, weight: 700});
  }, {alert: !!d.target});
}

/** The cassette from above, masses, and what they cost in acceleration. */
export function drawCargo(ctx, w, h, d) {
  drawPage(ctx, w, h, 'ГРУЗ', (c) => {
    for (let i = 0; i < 6; i++) {
      const x = 14 + (i % 2) * 122, y = 12 + Math.floor(i / 2) * 108, it = d.cells[i];
      c.fillStyle = it ? 'rgba(95,224,138,0.18)' : COL.panel; c.fillRect(x, y, 114, 100);
      c.strokeStyle = it ? COL.green : COL.line; c.lineWidth = 3; c.strokeRect(x + 1.5, y + 1.5, 111, 97);
      if (it) { c.font = `700 ${S}px Inter, "Segoe UI", sans-serif`; text(c, fit(c, it.name, 98), x + 8, y + 40, {size: S, weight: 700}); text(c, `${it.kg} кг`, x + 8, y + 82, {size: S, color: COL.green}); } else text(c, String(i + 1), x + 57, y + 62, {size: S, color: COL.dim, align: 'center'});
    }
    const x = 270;
    text(c, 'ВСЕГО', x, 40, {size: S, color: COL.dim}); text(c, `${groups(d.kg)} кг`, x, 84, {size: SIZE.big, weight: 700});
    text(c, 'БУНКЕР', x, 134, {size: S, color: COL.dim}); bar(c, x, 146, 228, 26, d.storage / 1000, d.storage > 900 ? COL.amber : COL.green);
    text(c, `${groups(d.storage)} из 1000 кг`, x, 206, {size: S});
    c.fillStyle = COL.line; c.fillRect(x, 222, 228, 2);
    const loss = Math.round((1 - d.load) * 1000) / 10;
    text(c, 'РАЗГОН', x, 262, {size: S, color: COL.dim});
    text(c, loss < 0.1 ? 'без потерь' : `−${ru(loss)} %`, x, 306, {size: SIZE.big, weight: 700, color: loss > 5 ? COL.amber : COL.white});
  });
}

/** Who is round the ship: a disc seen from behind and above, stalks for the height. */
export function drawRadar3(ctx, w, h, d) {
  drawPage(ctx, w, h, 'РАДАР', (c) => {
    const cx = MFD_W / 2, cy = 190, rx = 226, ry = 118;
    c.lineWidth = 2;
    const g = c.createRadialGradient(cx, cy, 10, cx, cy, rx);
    g.addColorStop(0, 'rgba(79,214,255,0.10)'); g.addColorStop(1, 'rgba(79,214,255,0.02)');
    c.fillStyle = g; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, 7); c.fill();
    for (const k of [1, 0.66, 0.33]) { c.strokeStyle = k === 1 ? '#3b5662' : COL.line; c.beginPath(); c.ellipse(cx, cy, rx * k, ry * k, 0, 0, 7); c.stroke(); }
    c.strokeStyle = COL.line; c.beginPath(); c.moveTo(cx - rx, cy); c.lineTo(cx + rx, cy); c.moveTo(cx, cy - ry); c.lineTo(cx, cy + ry); c.stroke();
    // What the pilot sees through the glass.
    c.fillStyle = 'rgba(79,214,255,0.08)'; c.beginPath(); c.moveTo(cx, cy); c.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); c.closePath(); c.fill();
    const colors = {ship: COL.cyan, rock: '#b9c6cc', place: COL.green, beacon: COL.magenta, hostile: COL.red, shuttle: COL.cyan, car: COL.amber};
    const all = d.blips.map((b) => { const q = Math.hypot(b.x, b.z, b.y ?? 0), k = q > d.range ? 1 / q : 1 / d.range; return {...b, px: cx + b.x * k * rx, py: cy + b.z * k * ry, up: -(b.y ?? 0) * k * 96, far: q > d.range}; }).sort((a, b) => a.py - b.py);
    const drawShip = () => { c.fillStyle = COL.white; poly(c, [[cx, cy - 15], [cx + 10, cy + 9], [cx, cy + 4], [cx - 10, cy + 9]]); c.fill(); };
    let own = false;
    for (const b of all) {
      if (!own && b.py > cy) { drawShip(); own = true; }
      const col = colors[b.kind] ?? COL.white;
      c.globalAlpha = b.far ? 0.5 : 1;
      if (Math.abs(b.up) > 4) { c.strokeStyle = mix(col, 0.55); c.lineWidth = 2; c.beginPath(); c.moveTo(b.px, b.py); c.lineTo(b.px, b.py + b.up); c.stroke(); c.fillStyle = mix(col, 0.5); c.beginPath(); c.ellipse(b.px, b.py, 6, 3, 0, 0, 7); c.fill(); }
      const y = b.py + b.up;
      c.fillStyle = col;
      if (b.kind === 'hostile') { poly(c, [[b.px, y - 11], [b.px + 11, y], [b.px, y + 11], [b.px - 11, y]]); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(b.px, y, 18, 0, 7); c.stroke(); } else if (b.kind === 'rock' || b.kind === 'car') c.fillRect(b.px - 5, y - 5, 10, 10); else { c.beginPath(); c.arc(b.px, y, b.kind === 'shuttle' ? 5 : 8, 0, 7); c.fill(); }
      if (b.label) text(c, b.label, b.px + 24, y + 10, {size: 30, color: col});
      c.globalAlpha = 1;
    }
    if (!own) drawShip();
    text(c, fmtDist(d.range), 14, 38, {size: S, color: COL.dim});
    text(c, `${String(Math.round(d.heading) % 360).padStart(3, '0')}°`, MFD_W - 14, 38, {size: S, align: 'right'});
    if (d.count) text(c, `чужих ${d.count}`, MFD_W - 14, 330, {size: S, align: 'right', color: COL.red, weight: 700});
    else text(c, `целей ${d.blips.length}`, 14, 330, {size: S, color: COL.dim});
  }, {alert: d.count > 0});
}

/** Setting down: the pad from above in the ship's frame, the drift and where it leads, the height. */
export function drawLanding(ctx, w, h, d) {
  const tight = d.free.some((m) => m != null && m < 40);
  drawPage(ctx, w, h, d.pad ? `ПОСАДКА · ${d.pad}` : !d.gear && tight ? 'ГАБАРИТ' : 'ПОСАДКА', (c) => {
    const size = 332, cx = 6 + size / 2, cy = 4 + size / 2, span = tight || (d.height ?? 99) < 40 ? 44 : 130, k = size / span;
    c.save();
    c.beginPath(); c.rect(6, 4, size, size); c.clip();
    c.fillStyle = COL.panel; c.fillRect(6, 4, size, size);
    c.strokeStyle = '#1b2a31'; c.lineWidth = 2;
    const step = span > 60 ? 20 : 5;
    for (let q = -Math.ceil(span / step / 2) * step; q <= span / 2; q += step) { c.beginPath(); c.moveTo(cx + q * k, 4); c.lineTo(cx + q * k, 4 + size); c.moveTo(6, cy + q * k); c.lineTo(6 + size, cy + q * k); c.stroke(); }
    if (d.outline) {
      // The pad's corners in the ship's frame: x to the right, z back.
      poly(c, d.outline.map(([x, z]) => [cx + x * k, cy + z * k]));
      const on = d.inside;
      c.fillStyle = on ? 'rgba(95,224,138,0.14)' : 'rgba(255,181,61,0.10)'; c.fill();
      c.strokeStyle = on ? COL.green : COL.amber; c.lineWidth = 5; c.stroke();
      const m = d.outline.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4], [0, 0]);
      c.lineWidth = 3; c.beginPath(); c.arc(cx + m[0] * k, cy + m[1] * k, 10, 0, 7); c.moveTo(cx + m[0] * k - 18, cy + m[1] * k); c.lineTo(cx + m[0] * k + 18, cy + m[1] * k); c.moveTo(cx + m[0] * k, cy + m[1] * k - 18); c.lineTo(cx + m[0] * k, cy + m[1] * k + 18); c.stroke();
    }
    // The walls on the four sides: a line where each stands (at the edge when it is farther), its metres beside.
    const [right, left, top, , back, ahead] = d.free, tone = (m) => (m < 1.5 ? COL.amber : m < 4 ? COL.white : COL.cyan);
    const over = cy - 9 * k - 12, nose = ahead == null ? -99 : clamp(cy - Math.min((9 + ahead) * k, size / 2 - 5) + 12, 38, size - 4);
    const wall = (m, x, y, half, across) => {
      if (m == null) return;
      const lim = size / 2 - 5, at = Math.min(half * k + m * k, lim), far = half * k + m * k > lim, q = (across ? 6 : 9) * k;
      c.strokeStyle = tone(m); c.globalAlpha = far ? 0.45 : 1; c.lineWidth = far ? 4 : m < 4 ? 11 : 7;
      c.beginPath();
      if (across) { c.moveTo(cx - q, cy + y * at); c.lineTo(cx + q, cy + y * at); } else { c.moveTo(cx + x * at, cy - q); c.lineTo(cx + x * at, cy + q); }
      c.stroke(); c.globalAlpha = 1;
      // The metres stand clear of their line: beside its end, or over it at the edge of their side.
      const o = {size: 34, weight: 800, color: tone(m), align: x > 0 ? 'right' : 'left'}, s = m < 10 ? ru(m) : String(m);
      if (across) text(c, s, cx + q + 9, clamp(cy + y * at + 12, 38, size - 4), o); else text(c, s, x > 0 ? size - 6 : 18, x > 0 && Math.abs(over - nose) < 34 ? nose + 34 : over, o);
    };
    wall(right, 1, 0, 5, false); wall(left, -1, 0, 5, false); wall(ahead, 0, -1, 9, true); wall(back, 0, 1, 9, true);
    // The feet and the hull's outline.
    c.strokeStyle = COL.white; c.lineWidth = 3;
    poly(c, [[-2, -9], [2, -9], [4.6, -4], [4.6, 8], [-4.6, 8], [-4.6, -4]].map(([x, z]) => [cx + x * k, cy + z * k])); c.stroke();
    c.fillStyle = d.gear ? COL.green : COL.red;
    for (const [x, z] of [[-3.6, -4.6], [3.6, -4.6], [-3.6, 5], [3.6, 5]]) c.fillRect(cx + x * k - 6, cy + z * k - 6, 12, 12);
    // The drift: 4 m/s reach the edge; a ring runs ahead with the hand.
    const vk = size / 2 / 4, dr = Math.hypot(d.vx, d.vz), col = dr < 1 ? COL.green : dr < 2 ? COL.amber : COL.red;
    const ex = cx + clamp(d.vx, -3.9, 3.9) * vk, ey = cy + clamp(d.vz, -3.9, 3.9) * vk;
    c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(ex, ey); c.stroke();
    c.lineWidth = 4; c.beginPath(); c.arc(cx + clamp(d.vx + d.ax, -3.9, 3.9) * vk, cy + clamp(d.vz + d.az, -3.9, 3.9) * vk, 13, 0, 7); c.stroke();
    c.restore();
    // Height and sink at the right.
    const x = 352, sink = -d.vs, zone = sink <= Math.max(2, d.height / 6) ? COL.green : sink <= Math.max(4, d.height / 3) ? COL.amber : COL.red;
    text(c, d.height == null ? '—' : d.height < 10 ? ru(d.height) : String(Math.round(d.height)), MFD_W - 10, 70, {size: 74, weight: 700, align: 'right'});
    if (top == null) text(c, 'метров', MFD_W - 10, 104, {size: 28, align: 'right', color: COL.dim});
    else { text(c, 'верх', x, 106, {size: 28, color: COL.dim}); text(c, top < 10 ? ru(top) : String(top), MFD_W - 10, 106, {size: S, align: 'right', weight: 700, color: tone(top)}); }
    text(c, `${sink >= 0 ? '▼' : '▲'} ${ru(Math.abs(d.vs))}`, MFD_W - 10, 160, {size: SIZE.big, weight: 700, align: 'right', color: sink > 0 ? zone : COL.white});
    text(c, 'снос', x, 206, {size: 28, color: COL.dim}); text(c, ru(dr), MFD_W - 10, 206, {size: S, align: 'right', color: col});
    text(c, 'наклон', x, 246, {size: 28, color: COL.dim}); text(c, `${Math.round(d.tilt)}°`, MFD_W - 10, 246, {size: S, align: 'right', color: d.tilt < 10 ? COL.green : d.tilt < 15 ? COL.amber : COL.red});
    c.fillStyle = d.gear ? 'rgba(95,224,138,0.18)' : 'rgba(255,75,75,0.3)'; c.fillRect(x, 264, 150, 34);
    text(c, d.gear ? 'ШАССИ ▼' : 'ШАССИ ▲', x + 75, 291, {size: 29, align: 'center', weight: 700, color: d.gear ? COL.green : COL.red});
    if (!d.landed) text(c, d.assist ? 'помощь' : 'G помощь', x + 75, 330, {size: 28, align: 'center', color: d.assist ? COL.green : COL.cyan});
  });
}
