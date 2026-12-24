// The screen of the ship terminals (ADR 0099): the pilot's ships as cards with
// filters and an order, one of them opened with its picture, fuel, plating,
// cargo and what needs care; three buttons that say how long each way takes;
// a live plan of the deep hangar and the storey, where the room and the pallets go. Everything it says is the
// core's (`own_ships()`), an order needs a hand at the screen (BODY-2).
import * as THREE from 'three';
import PLAN from '../../../../crates/cascade-core/data/mvp-hangars.json';
import STOREY from '../../models/storey.json';
import {COL, createPanel} from '../ui/panel.mjs';
import {SCREEN_PX} from '../region/screens.mjs';
import {createShots} from '../region/hands/shots.mjs';
import {buildShell} from '../ship.mjs';
import DEEP from '../../models/deep.json';
import {HOME, OWN, SCREEN, STAND} from './own.mjs';

const X0 = 16, LW = 508, RX = X0 + LW + 14, RW = 1280 - X0 - RX, TOP = 176, FOOT = 712, CH = 170;
const clock = (s) => `${Math.floor(Math.max(0, Math.round(s)) / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, '0')}`;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
const pc = (k) => `${Math.round(k * 100)} %`;
const tone = (k) => (k < 0.25 ? COL.red : k < 0.6 ? COL.amber : COL.green);
/** A refusal of the core in two words, for a button; the whole of it is in the hint and in the note. */
const brief = (s) => (/^уже/.test(s) ? 'уже там' : /полёте/.test(s) ? 'судно в полёте' : /снаружи/.test(s) ? 'судно снаружи' : s);
/** The three ways: what the button says, where the ship goes, in words. */
const GOALS = [['stand', 'В ангар', 'в личный ангар'], ['top', 'Наверх', 'наверх, к воротам'], ['store', 'Убрать', 'в хранилище']];
const WAY = Object.fromEntries(GOALS.map(([id, , w]) => [id, w]));
const FILTERS = [
  ['all', 'Все', () => true], ['here', 'В порту', (s) => s.here], ['ready', 'Готовы', (s) => !s.care.length], ['care', 'Внимание', (s) => s.care.length > 0], ['cargo', 'С грузом', (s) => s.cargo.length > 0 || s.ore_kg > 0],
];
/** How near a ship is to the pilot: on the stand, on the deck, on its way, in the store, outside. */
const near = (s) => (s.at === 'box' ? 0 : s.at === 'pallet' ? 1 : s.at === 'roll' || s.at === 'wait' ? 2 : s.at === 'stow' ? 3 : 4);
const SORTS = [['near', 'ближе', (a, b) => near(a) - near(b)], ['fuel', 'топливо', (a, b) => b.fuel - a.fuel], ['name', 'имя', (a, b) => a.name.localeCompare(b.name, 'ru')]];

export function createTerminals({core, game, view, region: R, poses, port}) {
  const {g} = game, frame = g.frames.city, group = view.built.city.group;
  if (!R?.screens) return null;
  const X = {data: JSON.parse(core.own_ships()), at: -9};
  /** The ships as they are now, a few times a second. */
  function fresh(every) { if (g.t - X.at > every || g.t < X.at) { X.at = g.t; X.data = JSON.parse(core.own_ships()); } return X.data; }
  const again = () => { X.at = -9; return fresh(0); };

  // ---------- the pictures of the ships, taken once ----------
  const shots = createShots(view.renderer, 512), pics = [];
  view.prepare.later(() => { X.shells = HOME.own.map((o) => { const s = buildShell(); s.paint(o.hull, o.accent); s.group.position.y = 3.5; const q = new THREE.Group(); q.add(s.group); return q; }); }, () => {
    for (const s of X.shells) pics.push(shots.snap(s, [10, 6.4, 18.4], Math.PI - 0.72, 0.3));
    X.shells = null; shots.done();
  });
  /** A ship in a box of w × h: the middle band of its picture. */
  function picture(ui, k, x, y, w, h, on = false, dim = false) {
    const c = ui.ctx, gr = c.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, on ? '#2a6478' : '#17394a'); gr.addColorStop(1, on ? '#1b4a5a' : '#0c1f29');
    ui.rect(x, y, w, h, gr, 10);
    if (!pics[k]) return;
    const sw = 512, sh = sw * h / w;
    c.save(); if (dim) c.globalAlpha = 0.5;
    c.beginPath(); c.roundRect(x, y, w, h, 10); c.clip();
    c.drawImage(pics[k], 0, Math.max(0, 256 - sh / 2 + 6), sw, Math.min(512, sh), x, y, w, h);
    c.restore();
  }

  // ---------- the acts ----------
  const send = (kind, extra = {}) => { const r = R.act(kind, extra, null, 2.6, {quiet: true}); again(); return r.ok ? r : {ok: false, reason: cap(r.reason)}; };
  function order(t, k, goal) {
    const r = send('hangar_order', {ship: k, goal});
    if (r.ok) { t.st.view = 'map'; R.screens.note(t, `«${X.data.ships[k].name}» ${WAY[goal]} · ${clock(r.wait_s)}`, true, 2.2); }
    return r;
  }
  const stop = (t) => { const r = send('hangar_stop'); if (r.ok) R.screens.note(t, 'Заказ снят: паллета доедет до своего места', true, 2.6); return r; };

  // ---------- the parts of the page ----------
  function bar(ui, x, y, w, word, k, text, color, size = 28) {
    ui.text(text, x + w, y, size + 2, color, {align: 'right', weight: 700});
    ui.text(word, x, y, size, COL.dim, {max: w - ui.measure(text, size + 2, 700) - 10, min: 20});
    ui.bar(x, y + 12, w, 10, k, color);
  }
  function head(ui, t, d) {
    let x = X0;
    for (const [id, word, test] of FILTERS) {
      const n = d.ships.filter(test).length, s = `${word} ${n}`, w = ui.measure(s, 31, 600) + 38, on = (t.st.filter ?? 'all') === id;
      ui.button({id: `filter:${id}`, x, y: 110, w, h: 56, text: s, size: 31, pad: 6, align: 'center', on, disabled: !n && id !== 'all', hint: `показать: ${word.toLowerCase()}`, onPress: () => { t.st.filter = id; t.panel.resetScroll('ships'); }});
      x += w + 10;
    }
    const i = Math.max(0, SORTS.findIndex(([id]) => id === t.st.sort)), s = `сначала: ${SORTS[i][1]}`;
    ui.button({id: 'sort', x: 1280 - X0 - 300, y: 110, w: 300, h: 56, text: s, size: 31, pad: 6, align: 'center', hint: `сначала: ${SORTS[(i + 1) % SORTS.length][1]}`, onPress: () => { t.st.sort = SORTS[(i + 1) % SORTS.length][0]; }});
    const map = t.st.view === 'map';
    ui.tabs(690, 18, 330, 62, [{id: 'ship', label: 'Судно'}, {id: 'map', label: 'Схема'}], map ? 'map' : 'ship', (id) => { t.st.view = id; }, 36);
  }
  function card(ui, x, y, w, d, s, k, t) {
    const pick = t.st.ship === k, on = ui.hot({id: `ship:${k}`, x, y, w, h: CH - 10, hint: s.name, onPress: () => { t.st.ship = k; t.st.view = 'ship'; }}), goes = d.order?.ship === k;
    ui.rect(x, y, w, CH - 10, on ? COL.hot : pick ? COL.panel2 : COL.panel, 14);
    picture(ui, k, x + 8, y + 8, 166, CH - 26, on || pick, !s.here);
    const tx = x + 186, r = x + w - 16;
    ui.text(s.name, tx, y + 44, 40, COL.text, {weight: 700, max: r - tx - 34});
    ui.circle(r - 9, y + 32, 9, s.care.length ? COL.amber : COL.green);
    ui.text(cap(s.where), tx, y + 80, 28, goes ? COL.amber : s.at === 'box' ? COL.green : COL.cyan, {max: r - tx, min: 24});
    const half = (r - tx - 18) / 2;
    bar(ui, tx, y + 120, half, 'бак', s.fuel, pc(s.fuel), tone(s.fuel), 26);
    bar(ui, tx + half + 18, y + 120, half, 'корпус', s.worst / 100, `${s.worst}`, tone(s.worst / 100 - 0.12), 26);
    if (pick || on) ui.frame(x + 1.5, y + 1.5, w - 3, CH - 13, on ? COL.cyan : COL.orange, 3, 14);
  }
  function list(ui, t, d) {
    const test = FILTERS.find(([id]) => id === (t.st.filter ?? 'all'))[2], sort = (SORTS.find(([id]) => id === t.st.sort) ?? SORTS[0])[2];
    const rows = d.ships.map((s, k) => ({s, k})).filter(({s}) => test(s)).sort((a, b) => sort(a.s, b.s) || a.k - b.k);
    ui.list('ships', X0, TOP, LW, FOOT - TOP, rows, CH + 4, ({s, k}, x, y, w) => card(ui, x, y, w, d, s, k, t));
  }
  /** One ship: its picture, what is in it, what wants care. */
  function ship(ui, s, k) {
    picture(ui, k, RX, TOP, 330, 200, true);
    const tx = RX + 350, w = 1280 - X0 - tx;
    ui.text(s.name, tx, TOP + 42, 48, COL.text, {weight: 700, max: w});
    ui.text(s.note, tx, TOP + 80, 30, COL.dim, {max: w, min: 25});
    ui.text(cap(s.where), tx, TOP + 122, 34, s.at === 'box' ? COL.green : COL.cyan, {weight: 700, max: w, min: 26});
    ui.text(`${s.water_l} л воды · груз ${s.cargo.length} из 6${s.ore_kg ? ` · руда ${s.ore_kg} кг` : ''}`, tx, TOP + 162, 30, COL.text, {max: w, min: 25});
    // The six cells of the hold, as they lie.
    for (let i = 0; i < 6; i++) { const full = s.cargo.find((c) => c.cell === i); ui.rect(tx + i * 34, TOP + 176, 28, 24, full ? COL.orange : COL.panel2, 5); if (!full) ui.frame(tx + i * 34 + 1, TOP + 177, 26, 22, COL.line, 2, 5); }
    if (s.cargo.length) ui.text(s.cargo.map((c) => c.name).join(', '), tx + 214, TOP + 198, 26, COL.dim, {max: w - 214});
    const y = TOP + 240, q = (RW - 24) / 2;
    bar(ui, RX, y, q, 'Топливо', s.fuel, `${s.fuel_kg} кг · ${pc(s.fuel)}`, tone(s.fuel));
    bar(ui, RX + q + 24, y, q, 'Обшивка', s.worst / 100, s.worst < 100 ? `от ${s.worst} %` : 'целая', tone(s.worst / 100 - 0.12));
    // The parts: a short bar each, the worn ones by name first.
    const parts = s.parts.slice().sort((a, b) => a.health - b.health).slice(0, 6), pw = (RW - 2 * 16) / 3;
    parts.forEach((p, i) => {
      const x = RX + (i % 3) * (pw + 16), py = y + 56 + Math.floor(i / 3) * 50, c = tone(p.health / 100 - 0.1);
      ui.text(cap(p.name.toLowerCase()), x, py, 27, p.health < 70 ? COL.text : COL.dim, {max: pw - 62, min: 22});
      ui.text(`${p.health}`, x + pw, py, 28, c, {align: 'right', weight: 700});
      ui.bar(x, py + 10, pw, 7, p.health / 100, c);
    });
    // Why nothing can be asked of it, else what wants care.
    const held = GOALS.every(([id]) => s.can[id].why) && s.can.stand.why;
    ui.text(held ? cap(held) : s.care.length ? `Внимание: ${s.care.join(', ')}` : 'Готов к вылету', RX, y + 162, 32, held || s.care.length ? COL.amber : COL.green, {weight: 700, max: RW, min: 22});
  }

  // ---------- the live plan: the deep hangar on the left, the storey with its lifts on the right ----------
  const E = PLAN.grid.edges, colX = (c) => PLAN.grid.x0 + (c - PLAN.grid.col0) * PLAN.grid.pitch, V = HOME.vault;
  const ROOM = HOME.room, DZ = PLAN.grid.rows[HOME.stand[1]], DOCK = DZ - ROOM.along, ROW = V.row - ROOM.along, LANE = V.lane - ROOM.along, HALL = DEEP.hall;
  const area = {z0: HALL[1] - 1, z1: 99, x0: HALL[0] - 1, x1: HALL[2] + 1}, MH = 422, K = Math.min(RW / (area.z1 - area.z0), MH / (area.x1 - area.x0)), mx = RX + (RW - K * (area.z1 - area.z0)) / 2, my = TOP + (MH - K * (area.x1 - area.x0)) / 2;
  /** City metres to the screen: south goes right, east goes up. */
  const at = (x, z) => [mx + (z - area.z0) * K, my + (area.x1 - x) * K];
  const block = (ui, x0, z0, x1, z1, color, line = null, r = 4) => { const [a, b] = at(x1, z0), w = (z1 - z0) * K, h = (x1 - x0) * K; ui.rect(a, b, w, h, color, r); if (line) ui.frame(a, b, w, h, line, 2, r); };
  function hull(ui, x, z, yaw, half, fill, edge, big) {
    const c = ui.ctx, [px, py] = at(x, z), L = half[2] * K, W = half[0] * K;
    c.save(); c.translate(px, py); c.rotate(-yaw + Math.PI); // nose to −z is to the left of the plan
    c.beginPath(); c.moveTo(L, 0); c.lineTo(L * 0.45, W * 0.5); c.lineTo(L * 0.2, W); c.lineTo(-L * 0.9, W); c.lineTo(-L, W * 0.5); c.lineTo(-L, -W * 0.5); c.lineTo(-L * 0.9, -W); c.lineTo(L * 0.2, -W); c.lineTo(L * 0.45, -W * 0.5); c.closePath();
    c.fillStyle = fill; c.fill(); c.strokeStyle = edge; c.lineWidth = big ? 4 : 2; c.stroke();
    c.restore();
  }
  function map(ui, t, d) {
    ui.rect(RX, TOP, RW, MH, '#081820', 10);
    const P = poses(), nG = P[0], nH = P[1], hG = (i, k) => P[2 + i * 12 + k], hH = (i, k) => P[2 + nG * 12 + i * 14 + k], tail = 2 + nG * 12 + nH * 14, front = P[tail] ?? 0, back = P[tail + 1] ?? 0, down = P[tail + 3] ?? 0, along = P[tail + 4] ?? 0;
    ui.ctx.save(); ui.ctx.beginPath(); ui.ctx.roundRect(RX, TOP, RW, MH, 10); ui.ctx.clip();
    // The floors.
    block(ui, HALL[0], HALL[1], HALL[2], HALL[3], '#1a3a34', '#3f8f6a');
    block(ui, DEEP.field[0], DEEP.field[1], DEEP.field[2], DEEP.field[3], 'rgba(217,163,34,0.07)', '#4c6a4a', 3);
    block(ui, OWN.line, E[0], colX(HOME.hall[0]) + STOREY.half, OWN.wall[0], '#0f2a36', COL.line);
    // The way of the room: down the shaft and into the bay.
    { const [a, b] = at(STAND, DZ), [c] = at(STAND, DOCK); ui.line([[a, b], [c, b]], '#2c5560', 3, [4, 7]); block(ui, STAND - ROOM.half[0], DOCK - ROOM.half[1], STAND + ROOM.half[0], DOCK + ROOM.half[1], '#0b1f29', COL.line, 3); block(ui, STAND - ROOM.half[0], DZ - ROOM.half[1], STAND + ROOM.half[0], DZ + ROOM.half[1], '#0b1f29', COL.line, 3); }
    block(ui, area.x0, E[1] + 0.6, area.x1, E[2], '#0f2630');
    for (let c = 0; c < PLAN.grid.cols; c++) {
      const x = colX(c), mine = c === HOME.stand[0] || c === HOME.hall[0];
      if (x < area.x0 - 12 || x > area.x1 + 12) continue;
      if (!mine && !PLAN.grid.solid.some(([a, r]) => a === c && r === 0)) block(ui, x - STOREY.half, E[0], x + STOREY.half, E[1], '#0c1f28');
      if (!PLAN.gates.some((q) => q.col === c)) block(ui, x - STOREY.half, E[2], x + STOREY.half, E[3], '#0c1f28');
    }
    V.berths.forEach((x, i) => {
      block(ui, x - 5.3, ROW - 9.3, x + 5.3, ROW + 9.3, '#0b1f29', COL.line, 3);
      const [a, b] = at(x, ROW + 9.3); ui.text(`С${i + 1}`, a + 6, b + 8, 22, COL.dim);
    });
    // The room where it is, and how deep.
    {
      const z = DZ - along, still = down === 0 || (down === ROOM.down && along === ROOM.along), c = still ? COL.green : COL.amber, [a, b] = at(STAND - ROOM.half[0], z - ROOM.half[1]);
      block(ui, STAND - ROOM.half[0], z - ROOM.half[1], STAND + ROOM.half[0], z + ROOM.half[1], still ? '#17403a' : '#3a2a0c', c, 4);
      ui.text(still ? 'платформа' : `платформа · −${Math.round(down)} м`, a + 2, b + 24, 23, c, {weight: 700});
    }
    PLAN.gates.forEach((q, i) => {
      const down = hG(i, 0) < PLAN.top + 0.3, [a, b] = at(q.x + PLAN.platform.w / 2, q.z - PLAN.platform.l / 2), w = PLAN.platform.l * K, h = PLAN.platform.w * K;
      ui.rect(a, b, w, h, down ? '#16323d' : '#0a1a21', 4); ui.frame(a, b, w, h, down ? COL.cyan : COL.faint, 2, 4);
      const k = (hG(i, 0) - PLAN.top) / (PLAN.deck - PLAN.top);
      ui.text(q.name, a + w - 6, b + 26, 26, COL.text, {align: 'right', weight: 700});
      ui.text(k > 0.99 ? 'наверху' : k < 0.01 ? 'внизу' : `${Math.round((1 - k) * (PLAN.deck - PLAN.top))} м вниз`, a + 6, b + h - 8, 21, down ? COL.cyan : COL.dim);
    });
    // The gates of the storey and of the room: green open, amber on their way.
    for (const [z, k] of [[HOME.front, front], [DZ - along - ROOM.half[1], back]]) { const [a, b] = at(STAND + HOME.gate.w / 2, z), h = HOME.gate.w * K, c = k > 0.98 ? COL.green : k > 0.02 ? COL.amber : COL.faint; ui.rect(a - 3, b, 6, h * (1 - k) + 0.01, c, 2); if (k > 0.02) { ui.rect(a - 5, b - 4, 10, 5, c); ui.rect(a - 5, b + h - 1, 10, 5, c); } }
    // Pallets and ships of the port, the pilot's own over them.
    const yaw = (i) => 2 * Math.atan2(hH(i, 5), hH(i, 4)), mine = port.own(), pick = t.st.ship;
    for (let i = 1; i < nH; i++) {
      const a = hH(i, 0);
      if (a < 2 || a > 5 || port.kind(i) === 'own') continue;
      const up = hH(i, 2) > PLAN.deck - 1;
      hull(ui, hH(i, 1), hH(i, 3), yaw(i), port.half(i), up ? '#1c2b33' : '#33464f', up ? '#30434c' : '#5d7480', false);
    }
    d.ships.forEach((s, k) => {
      const q = mine[k];
      if (!s.here || !q) return;
      const p = frame.toLocal(q.pos), a = frame.toLocal(q.pos.map((v, i) => v + q.fwd[i])), o = HOME.own[k];
      block(ui, p[0] - 5.3, p[2] - 9.3, p[0] + 5.3, p[2] + 9.3, 'rgba(217,163,34,0.10)', k === pick ? COL.orange : '#6b5a24', 3);
      hull(ui, p[0], p[2], Math.atan2(p[0] - a[0], p[2] - a[2]), [4.6, 3.5, 8.8], o.hull, o.accent, true);
      const [px, py] = at(p[0], p[2]), hot = ui.hot({id: `map:${k}`, x: px - 9.3 * K, y: py - 5.3 * K, w: 18.6 * K, h: 10.6 * K, hint: s.name, onPress: () => { t.st.ship = k; }});
      if (hot) ui.frame(px - 9.3 * K, py - 5.3 * K, 18.6 * K, 10.6 * K, COL.cyan, 3, 3);
      const goes = d.order?.ship === k;
      // In a berth the name is on the side of the lane, else under the ship.
      if (p[1] < 0 && p[2] < 0 && p[0] < STAND - 12) ui.text(s.name, px - 9.3 * K - 8 - ui.measure(s.name, 24, 700), py + 8, 24, goes ? COL.amber : COL.text, {weight: 700});
      else ui.text(s.name, px, py + 5.3 * K + 24, 24, goes ? COL.amber : COL.text, {align: 'center', weight: 700});
    });
    // Where the one that is asked for goes: a dashed way to its end.
    if (d.order) {
      const q = mine[d.order.ship], p = q && frame.toLocal(q.pos), end = d.order.goal === 'store' ? null : [STAND, DOCK];
      if (p && end && Math.hypot(p[0] - end[0], p[2] - end[1]) > 6 && p[2] < 20) { const pts = p[2] < HALL[3] && p[0] < STAND - 6 ? [[p[0], p[2]], [p[0], LANE], [STAND, LANE], end] : [[p[0], p[2]], end]; ui.line(pts.map(([x, z]) => at(x, z)), COL.amber, 3, [10, 8]); }
    }
    // The pilot.
    const e = frame.toLocal(game.eyeWorld()), [ex, ey] = at(e[0], e[2]);
    if (e[0] > area.x0 && e[0] < area.x1 && e[2] > area.z0 && e[2] < area.z1) { ui.circle(ex, ey, 8, COL.cyan); ui.circle(ex, ey, 12, COL.cyan, false, 2); ui.text(e[1] > 0 ? 'вы, наверху' : e[1] < PLAN.floor - 2 && e[2] > HALL[3] ? 'вы, в пути' : 'вы', ex + 18, ey + 8, 24, COL.cyan, {weight: 700}); }
    { const [a, b] = at(HALL[2], HALL[1]); ui.text('Личный ангар, −140 м', a + 10, b + 30, 25, COL.green, {weight: 700}); const [c, e2] = at(colX(HOME.hall[0]) + STOREY.half + 1.6, E[0]); ui.text('Холл', c, e2, 23, COL.dim); }
    ui.ctx.restore();
  }
  function buttons(ui, t, d, s, k) {
    const w = (RW - 24) / 3, y = FOOT - 104;
    GOALS.forEach(([goal, word, where], i) => {
      const c = s.can[goal], on = d.order?.ship === k && d.order.goal === goal, x = RX + i * (w + 12);
      const hot = ui.hot({id: `go:${goal}`, x, y, w, h: 96, hint: c.why ?? `«${s.name}» ${where}`, onPress: () => (on ? stop(t) : c.why ? {ok: false, reason: cap(c.why)} : order(t, k, goal))});
      ui.rect(x, y, w, 96, hot ? COL.hot : on ? '#3a2a0c' : c.why ? COL.panel : '#123744', 12);
      ui.frame(x + 1.5, y + 1.5, w - 3, 93, hot ? COL.cyan : on ? COL.amber : c.why ? COL.line : '#2f7c98', 3, 12);
      ui.text(word, x + w / 2, y + 44, 40, on ? COL.amber : c.why ? COL.faint : COL.text, {align: 'center', weight: 700, max: w - 20});
      ui.text(on ? 'едет · снять' : c.why ? brief(c.why) : `за ${clock(c.s)}`, x + w / 2, y + 80, 28, on ? COL.amber : c.why ? COL.faint : COL.green, {align: 'center', weight: 600, max: w - 18, min: 19});
    });
  }
  function foot(ui, t, d) {
    ui.rect(0, FOOT + 4, 1280, 84, '#0b1a21'); ui.rect(0, FOOT + 4, 1280, 2, COL.line);
    const o = d.order;
    if (o) {
      const s = d.ships[o.ship], k = o.for_s / Math.max(1, o.for_s + o.wait_s), held = d.why;
      ui.text(held ? `Стоим: ${held}` : `«${s.name}» ${WAY[o.goal]} · ещё ${clock(o.wait_s)}`, 30, FOOT + 50, 38, held ? COL.red : COL.amber, {weight: 700, max: 970, min: 26});
      ui.bar(30, FOOT + 66, 970, 10, k, held ? COL.red : COL.amber);
      ui.button({id: 'stop', x: 1030, y: FOOT + 13, w: 234, h: 66, text: 'Отменить', size: 36, align: 'center', onPress: () => stop(t)});
      return;
    }
    const free = d.berths.filter((b) => b === null).length, now = port.gates();
    ui.text(`Свободно мест: ${free} из ${d.berths.length}`, 30, FOOT + 58, 34, COL.text);
    ui.text(now.map((q) => `${q.name}: ${q.word}`).join('  ·  '), 1250, FOOT + 58, 32, COL.dim, {align: 'right', max: 800, min: 24});
  }

  R.screen('ships', {
    title: (t) => `Мои суда · ${t.where}`, reach: 2.6,
    build(ui, t) {
      const d = fresh(0.2);
      if (!d.ships.length) { ui.text('Порт не отвечает', 640, 400, 46, COL.dim, {align: 'center'}); return; }
      if (t.st.ship == null || !d.ships[t.st.ship]) t.st.ship = d.ships.map((s, k) => [near(s), k]).sort((a, b) => a[0] - b[0])[0][1];
      const k = t.st.ship, s = d.ships[k];
      head(ui, t, d); list(ui, t, d);
      if (t.st.view === 'map') map(ui, t, d); else ship(ui, s, k);
      buttons(ui, t, d, s, k); foot(ui, t, d);
    },
  });

  // ---------- the screens in the world ----------
  const tl = HOME.posts.map((q) => {
    const n = q.face, x = [n[2], 0, -n[0]], c = q.pos.map((v, i) => v + n[i] * 0.004);
    const panel = createPanel({w: SCREEN_PX[0], h: SCREEN_PX[1]}); panel.sleep();
    const tex = new THREE.CanvasTexture(panel.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...SCREEN), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
    mesh.position.set(...c); mesh.rotation.y = Math.atan2(n[0], n[2]); mesh.visible = false; mesh.name = `region-screen-ships-${q.id}`; mesh.userData = {keep: true, under: true};
    panel.onto(mesh, tex); group.add(mesh);
    const t = {id: `ships_${q.id}`, kind: 'ships', name: `Терминал кораблей · ${q.name}`, where: q.name, place: 'city', pos: q.pos.slice(), center: c, n, xa: x, ya: [0, 1, 0], size: [...SCREEN], panel, tex, mesh, st: {}, clock: 0, note: null, awake: false};
    R.screens.list.push(t); R.screens.byId[t.id] = t;
    return t;
  });
  return {
    list: tl, fresh,
    get data() { return X.data; },
    /** While something rolls the plan on a screen nearby goes with it. */
    step() { if (X.data.order) for (const t of tl) if (t.awake) t.clock = Math.min(t.clock, 0.1); },
  };
}
