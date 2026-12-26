// «Транспорт»: the ship and the machines of the district the player may use.
// The chosen one hangs over the glass as a figure of light (../holo.mjs), the
// same shape the world draws: a worn part glows amber or red on it, a part
// under the cursor lights up. Under it are the numbers that matter and every
// part with its state.
import {C, T, icon, alpha, dist as fmt, span, groups, credits, cap1} from '../style.mjs';
import {shellOf} from '../holo.mjs';

const PART = {
  wheel_fl: 'Переднее левое', wheel_fr: 'Переднее правое', wheel_rl: 'Заднее левое', wheel_rr: 'Заднее правое', wheel_ml: 'Среднее левое', wheel_mr: 'Среднее правое',
  motor: 'Мотор', battery: 'Батарея', computer: 'Компьютер', cooler: 'Охлаждение', steer: 'Рулевой привод', gun: 'Привод башни', turret: 'Башня', body: 'Корпус',
};
const ICON = {battery: 'battery', motor: 'gear', computer: 'plant', cooler: 'ice', steer: 'gear', gun: 'raid', turret: 'raid', shield: 'shield', power_block: 'bolt', quantum: 'beacon', gear: 'bench', thrusters: 'ship', laser: 'drill'};
const ORDER = ['battery', 'motor', 'computer', 'cooler', 'steer', 'gun', 'wheel_fl', 'wheel_fr', 'wheel_ml', 'wheel_mr', 'wheel_rl', 'wheel_rr'];
const rank = (id) => { const i = ORDER.indexOf(id); return i < 0 ? 99 : i; };
/** The ship: how big, how high its origin stands, and where its parts are, [point, radius] in its own metres. */
const SHIP = {
  size: [10.6, 7.2, 19], up: 3.55,
  at: {
    shield: [[[0, 2.55, 0.9], 1.5]], power_block: [[[4.0, 0, 1.0], 1.5]], laser: [[[0, -1.4, -8.4], 1.7]], quantum: [[[0, 1.2, 7.4], 2.2]],
    gear: [[[-3.5, -3.0, -5.5], 1.3], [[3.5, -3.0, -5.5], 1.3], [[-3.5, -3.0, 5.5], 1.3], [[3.5, -3.0, 5.5], 1.3]],
    thrusters: [[[-3.6, -0.4, 8.0], 1.5], [[3.6, -0.4, 8.0], 1.5]],
  },
};
/** The ship's materials that make its outside. */
const SOLID = new Set(['hull', 'hullDark', 'metal', 'accent', 'glass', 'pillar', 'landing', 'navR', 'navG']);
const ROW = 104, LEFT = 470, FIG = 396;

export function createShipsApp(X) {
  const {m} = X;
  let sel = 'ship', over = null, shown = null, shell = null, fig = null, holding = false, atFigure = false, goal = null, help = false;

  const col = (k) => (k < 0.35 ? C.red : k < 0.7 ? C.amber : C.green);
  const shipAt = () => { const S = m.game.ship; return S.mode === 0 ? (S.landedPlace >= 0 ? m.placeShort(m.g.order?.[S.landedPlace]) : 'на грунте') : S.mode === 4 ? 'квантовый прыжок' : 'в полёте'; };
  function list() {
    const S = m.game.ship, hull = (m.ws.ship?.parts ?? []).find((p) => p.key === 'hull')?.health ?? 100;
    const out = [{id: 'ship', name: 'Ваше судно', sub: shipAt(), icon: 'ship', k: hull / 100, ship: true, mine: true, xz: S.mode === 0 ? m.xz(S.pos) : null}];
    const eye = m.xz(m.game.eyeWorld()), rides = X.region?.vehicles?.riding?.id;
    for (const v of m.vehicles()) {
      if (v.wreck && !v.mine) continue;
      const d = v.xz && eye ? Math.hypot(v.xz[0] - eye[0], v.xz[1] - eye[1]) : null, here = v.id === rides;
      if (!v.mine && !here && !(d !== null && d < 400 && v.owner === 'garage')) continue;
      const who = v.mine ? (v.rented ? 'в аренде' : 'ваша') : v.owner === 'garage' ? 'сдаётся' : 'чужая';
      out.push({id: v.id, name: v.name, sub: here ? `${who} · вы внутри` : `${who}${d !== null ? ` · ${fmt(d)}` : ''}`, icon: v.icon, k: (v.hull ?? 1) / (v.hull_max || v.hull || 1), v, d, xz: v.xz, mine: v.mine, here});
    }
    return out.sort((a, b) => (b.ship ?? 0) - (a.ship ?? 0) || (b.here ?? 0) - (a.here ?? 0) || (b.mine ?? 0) - (a.mine ?? 0) || (a.d ?? 1e9) - (b.d ?? 1e9));
  }

  // ---------------------------------------------------------------- the figure
  /** The ship's outside as it is now: gear, stair and cargo door as they stand. */
  function shipShell() {
    const ship = X.view?.ship;
    if (!ship) return null;
    const st = ship.state ?? {}, key = ['gear', 'stair', 'cargoDoor'].map((k) => (st[k] > 0.5 ? 1 : 0)).join('');
    if (shell?.key !== key) { shell?.geo.dispose(); shell = {key, geo: shellOf(ship.group, (o) => o.isLight || o.isSprite || (o.isMesh && !SOLID.has(o.name)))}; }
    return shell;
  }
  const carShape = (v) => {
    const cars = X.region?.vehicles?.cars ?? [], c = cars.find((q) => q?.id === v.id) ?? cars.find((q) => q?.kind === v.kind);
    return c ? {geo: c.m.group.getObjectByName('car-ext')?.geometry ?? null, parts: c.m.parts} : null;
  };
  function figureOf(it, at) {
    const mark = (id, k, spots) => {
      const on = over === id;
      if (!on && !(k < 0.7)) return [];
      return spots.map(([p, r]) => ({p, r, color: on ? (k < 0.7 ? '#ffd9a0' : '#f2fdff') : col(k)}));
    };
    if (it.ship) {
      const s = shipShell();
      if (!s) return null;
      const parts = (m.ws.ship?.parts ?? []).flatMap((p) => mark(p.key, p.installed === false ? 0 : p.health / 100, SHIP.at[p.key] ?? []));
      return {key: 'ship', geo: s.geo, size: SHIP.size, up: SHIP.up, parts, at, color: it.k < 0.35 ? '#c65a50' : undefined};
    }
    const s = carShape(it.v), sp = it.v.spec;
    if (!s?.geo) return null;
    const parts = Object.entries(it.v.parts ?? {}).flatMap(([id, n]) => (s.parts[id] ? mark(id, n / 100, [[s.parts[id].center, id.startsWith('wheel') ? (sp.radius ?? 0.45) * 1.35 : 0.62]]) : []));
    return {key: it.id, geo: s.geo, size: [sp.wid ?? 2.2, sp.hei ?? 2, sp.len ?? 4.2], up: 0, parts, at, color: it.v.wreck ? '#c65a50' : undefined};
  }

  // ---------------------------------------------------------------- the repairman on call (ADR 0106)
  const aid = () => m.st?.aid ?? null, busy = () => !!aid() && aid().phase !== 'idle';
  /** A vehicle of the player that has something to mend, or the one he is on his way to. */
  const canAsk = (it) => !!it.v && !!aid() && (aid().job?.car === it.v.id || (it.mine && !it.v.wreck && !busy() && Object.values(it.v.parts ?? {}).some((n) => n < 60)));
  function ask() { help = true; if (!busy()) X.act('aid_ask', {}); X.sfx('select'); X.dirty(); }
  const NAMES = (parts) => parts.map((id) => (PART[id] ?? 'узел').toLowerCase()).join(', ');
  const PHASE = {ride: 'едет к вам', walk: 'приехал, идёт к узлу', work: 'чинит', back: 'закончил, идёт к своей машине', home: 'возвращается в гараж', lost: 'не отвечает'};
  function aidCard(ui, x, y, w, h) {
    const a = aid(), q = a.phase === 'idle' ? a.quote : a.job, top = X.card(ui, {x, y, w, h, title: 'Ремонтник гаража «Колесо»', icon: 'repair'});
    let ty = top + 40;
    const row = (name, value, color = C.text, weight = 600) => ui.field(x, ty - 34, w, 50, () => { const vw = ui.text(value, x + w - 30, ty, T.s, color, {align: 'right', weight}); ui.text(name, x + 28, ty, T.s, C.soft, {weight: 500, max: w - vw - 84}); });
    const line = (step = 54) => { ty += step; };
    const by = y + h - 84, half = (w - 56 - 14) / 2;
    // While he drives «К машине» stands where «Вызвать» was: a second click must not cost the call-out.
    const right = x + 28 + half + 14, back = () => X.button(ui, {id: 'aid:back', x: a.phase === 'ride' ? right : x + 28, y: by, w: half, h: 56, text: 'К машине', onPress: () => { help = false; X.sfx('select'); X.dirty(); }});
    if (a.phase !== 'idle') {
      row(a.who, PHASE[a.phase] ?? '', a.phase === 'lost' ? C.red : C.cyan); line();
      if (a.phase === 'ride' && Number.isFinite(a.eta_s)) { row('Будет через', span(a.eta_s), C.text, 650); line(); row('Осталось по дороге', fmt(a.left_m)); line(); }
      if (q?.parts?.length) { row('Чинит', NAMES(q.parts)); line(); row('Залог, не больше этого', credits(q.most), C.amber, 650); line(); }
      ui.wrap(a.phase === 'ride' ? 'Лишнее вернёт, когда закончит. Отмена сейчас стоит только выезда.' : a.phase === 'home' ? 'Новый вызов примет, когда вернётся и возьмёт детали с полки.' : 'Отойдите от узла на шаг и смотрите: он чинит тем же порядком.', x + 28, ty + 6, w - 56, T.xs, C.dim, {weight: 500});
      back();
      if (a.phase === 'ride') X.button(ui, {id: 'aid:cancel', x: x + 28, y: by, w: half, h: 56, text: `Отменить: −${credits(q?.base ?? 0)}`, onPress: () => { const r = X.act('aid_cancel', {}); if (r?.ok) X.toast('Вызов отменён', `за выезд ${credits(r.kept)}`); X.dirty(); }});
      return;
    }
    if (!q) {
      icon(ui.ctx, 'warn', x + 46, ty - 10, 34, C.amber, 2);
      ui.wrap(cap1(a.no || 'спросите цену'), x + 78, ty, w - 108, T.s, C.text, {weight: 600});
      ui.wrap('Чинить можно и самому: кейс лежит в кабине, между сиденьями.', x + 28, ty + 118, w - 56, T.xs, C.dim, {weight: 500});
      back();
      X.button(ui, {id: 'aid:ask', x: right, y: by, w: half, h: 56, text: 'Спросить ещё раз', onPress: () => ask()});
      return;
    }
    row('Чинить', NAMES(q.parts)); line();
    row('Приедет через', `${span(q.eta_s)} · ${fmt(q.metres)}`, C.text, 650); line(64);
    row('Выезд', credits(q.base)); line();
    row('Дорога', credits(q.road)); line();
    row('Работа', credits(q.work)); line();
    row('Деталь, самая дорогая из возможных', credits(q.spare)); line(62);
    row('Не больше', credits(q.most), C.amber, 700); line(50);
    ui.wrap('Деньги лежат в залоге, лишнее он вернёт на месте.', x + 28, ty, w - 56, T.xs, C.dim, {weight: 500});
    back();
    X.button(ui, {id: 'aid:call', x: right, y: by, w: half, h: 56, text: 'Вызвать', icon: 'credit', main: true, onPress: () => { const r = X.act('aid_call', {}); if (r?.ok) X.toast('Ремонтник едет', `залог ${credits(r.paid)}`); X.dirty(); }});
  }

  // ---------------------------------------------------------------- the card
  function head(ui, it, x, y, w) {
    const two = canAsk(it), mw = two ? 196 : 252, aw = 214, room = w - 88 - mw - (two ? aw + 12 : 0); ui.text(it.name, x + 26, y + 54, T.l, C.text, {weight: 650, max: room, min: T.s}); ui.text(cap1(it.sub), x + 26, y + 96, T.s, C.soft, {weight: 500, max: room});
    if (two) X.button(ui, {id: 'car:aid', x: x + w - 24 - mw - 12 - aw, y: y + 22, w: aw, h: 56, text: 'Ремонтник', icon: 'repair', main: aid()?.phase === 'idle', onPress: () => ask(it)});
    if (it.xz || it.place) X.button(ui, {id: 'car:map', x: x + w - 24 - mw, y: y + 22, w: mw, h: 56, text: 'На карте', icon: 'map', onPress: () => X.go('map', {target: it.target()})});
    // The figure's stand: it turns under the hand.
    atFigure = ui.hot({id: 'holo', x: x + 20, y: y + 110, w: w - 40, h: FIG - 104, onPress: () => { holding = true; }});
  }
  /** One big number with its bar. */
  function tile(ui, x, y, w, {name, value, unit = '', k = null, color = null, cells = null}) {
    ui.rect(x, y, w, 118, C.card, 12); ui.frame(x, y, w, 118, C.hair, 1.5, 12);
    ui.field(x, y, w, 118, () => {
      ui.text(name, x + 18, y + 36, T.xs, C.dim, {weight: 500, max: w - 30});
      const tw = ui.text(value, x + 18, y + 80, T.l, color ?? C.text, {weight: 650, max: w - 30});
      if (unit) ui.text(unit, x + 18 + tw + 8, y + 80, T.xs, C.dim, {weight: 500, max: w - 34 - tw});
      if (k !== null) ui.bar(x + 18, y + 96, w - 36, 8, k, color ?? C.cyan, C.track);
      if (cells) { const q = (w - 36 - (cells.length - 1) * 6) / cells.length; cells.forEach((on, i) => ui.rect(x + 18 + i * (q + 6), y + 94, q, 12, on ? C.green : C.track, 3)); }
    });
  }
  function partRows(ui, rows, x, y, w) {
    const cw = (w - 32) / 2;
    rows.forEach((r, i) => {
      const px = x + (i % 2) * (cw + 32), py = y + Math.floor(i / 2) * 50, c = r.k < 0.7 ? col(r.k) : C.soft;
      const hv = ui.hot({id: `part:${r.id}`, x: px - 8, y: py, w: cw + 16, h: 48, onPress: () => {}, hint: r.name});
      if (hv) { over = r.id; ui.rect(px - 8, py, cw + 16, 48, C.card2, 8); }
      ui.field(px - 8, py, cw + 16, 48, () => {
        const vw = ui.text(r.text, px + cw, py + 30, T.xs, c, {align: 'right', weight: 650});
        icon(ui.ctx, r.id.startsWith('wheel') ? 'wheel' : ICON[r.id] ?? 'gear', px + 13, py + 19, 27, r.k < 0.7 ? c : C.faint, 1.9);
        ui.text(r.name, px + 38, py + 30, T.xs, r.k < 0.7 ? C.text : C.dim, {weight: r.k < 0.7 ? 600 : 500, max: cw - vw - 52});
        ui.bar(px, py + 38, cw, 5, r.k, r.k < 0.7 ? c : alpha(C.green, 0.75), C.track);
      });
    });
  }

  function shipCard(ui, it, x, y, w, h) {
    const s = m.ws.ship ?? {}, S = m.game.ship, info = m.work?.wrist?.() ?? {}, f = m.g.order?.[S.landedPlace], fr = m.g.frames[f];
    it.place = S.mode === 0 && S.landedPlace >= 0;
    it.target = () => (fr ? {id: 'ship', name: 'Ваше судно', kind: 'ship', place: f, pos: fr.toLocal(S.pos), xz: it.xz} : {id: 'ship', name: 'Ваше судно', xz: it.xz});
    head(ui, it, x, y, w);
    const all = s.parts ?? [], hull = all.find((p) => p.key === 'hull'), g = 14, tw = (w - 48 - 3 * g) / 4, ty = y + FIG + 14, tx = (i) => x + 24 + i * (tw + g);
    const fk = (s.fuel_g ?? S.fuel ?? 0) / (s.fuel_tank_g || 160_000), used = (s.storage?.used_g ?? 0) / 1000, capk = (s.storage?.capacity_g ?? 1e6) / 1000, cells = info.cargo?.cells ?? [], full = cells.filter(Boolean).length;
    const hk = (hull?.health ?? 100) / 100;
    tile(ui, tx(0), ty, tw, {name: 'Корпус', value: String(Math.round(hk * 100)), unit: '%', k: hk, color: hk < 0.7 ? col(hk) : null});
    tile(ui, tx(1), ty, tw, {name: 'Топливо', value: String(Math.round(fk * 100)), unit: '%', k: fk, color: fk < 0.25 ? C.amber : null});
    tile(ui, tx(2), ty, tw, {name: 'Руда в баке', value: groups(used), unit: 'кг', k: used / capk});
    tile(ui, tx(3), ty, tw, {name: 'Кассета', value: `${full} / 6`, cells: [0, 1, 2, 3, 4, 5].map((i) => !!cells[i])});
    const rows = all.filter((p) => p.key !== 'hull').map((p) => ({id: p.key, name: p.name, k: p.installed === false ? 0 : p.health / 100, text: p.installed === false ? 'снят' : `${Math.round(p.health)} %`}));
    partRows(ui, rows, x + 24, ty + 134, w - 48);
    const sym = info.ship?.symptoms ?? [], sy = ty + 134 + Math.ceil(rows.length / 2) * 50 + 40;
    if (sy > y + h - 10) return;
    if (!sym.length) { icon(ui.ctx, 'check', x + 38, sy - 9, 28, C.green, 2.4); ui.text('Судно исправно', x + 64, sy, T.xs, C.green, {weight: 600}); }
    else { icon(ui.ctx, 'warn', x + 38, sy - 9, 28, C.amber, 2); ui.text(sym.slice(0, 2).join(' · '), x + 64, sy, T.xs, C.amber, {weight: 600, max: w - 96}); }
  }

  function carCard(ui, it, x, y, w, h) {
    const v = it.v, sp = v.spec, g = 14, tw = (w - 48 - 3 * g) / 4, ty = y + FIG + 14, tx = (i) => x + 24 + i * (tw + g);
    it.target = () => ({id: `v:${v.id}`, name: v.name, xz: it.xz, node: null, kind: 'vehicle'});
    head(ui, it, x, y, w);
    const e = Math.max(0, Math.min(1, (v.energy ?? 0) / 100)), cells = v.cells ?? [], room = cells.length || sp.cells?.length || 0, full = Math.max(cells.filter(Boolean).length, (v.load ?? []).filter(Boolean).length);
    tile(ui, tx(0), ty, tw, {name: `Заряд ${Math.round(e * 100)} %`, value: String(Math.round((sp.km ?? 40) * e)), unit: 'км', k: e, color: e < 0.15 ? C.red : e < 0.3 ? C.amber : null});
    tile(ui, tx(1), ty, tw, {name: 'Корпус', value: String(Math.round(it.k * 100)), unit: '%', k: it.k, color: it.k < 0.7 ? col(it.k) : null});
    tile(ui, tx(2), ty, tw, {name: 'По дороге', value: String(Math.round((sp.road ?? 0) * 3.6)), unit: 'км/ч'});
    tile(ui, tx(3), ty, tw, room ? {name: 'Ящики', value: `${full} / ${room}`, cells: Array.from({length: room}, (_, i) => i < full)} : {name: 'Места', value: String(sp.seats?.length ?? 1)});
    const rows = Object.entries(v.parts ?? {}).sort((a, b) => rank(a[0]) - rank(b[0])).map(([id, n]) => ({id, name: PART[id] ?? 'Узел', k: n / 100, text: `${Math.round(n)} %`}));
    partRows(ui, rows, x + 24, ty + 134, w - 48);
    const by = ty + 134 + Math.ceil(rows.length / 2) * 50 + 40;
    if (by > y + h - 10) return;
    if (v.wreck) ui.text('Машина разбита', x + 26, by, T.xs, C.red, {weight: 650});
    else if (!it.mine && sp.rent) ui.text(`Аренда ${credits(X.region?.law?.fair?.('kupol', sp.rent) ?? sp.rent)} в сутки: стойка гаража в «Куполе»`, x + 26, by, T.xs, C.soft, {weight: 500, max: w - 50});
    else ui.text(`По грунту до ${Math.round((sp.off ?? 0) * 3.6)} км/ч · мест: ${sp.seats?.length ?? 1}`, x + 26, by, T.xs, C.dim, {weight: 500, max: w - 50});
  }

  return {
    id: 'ships', title: 'Транспорт', icon: 'ship',
    /** At the wheel it opens on the vehicle one sits in. */
    open(o = {}) { help = !!o.aid; sel = o.id ?? X.region?.vehicles?.riding?.id ?? sel; X.dirty(); },
    /** The figure of light that hangs over the page now (index.mjs asks each frame). */
    figure: () => fig,
    drag(dx) { if (holding) X.holo.turn(dx * 0.0062); },
    release() { holding = false; },
    hints: () => (atFigure ? 'держите левую кнопку и ведите — повернуть' : null),
    draw(ui, b) {
      const rows = list(), cur = rows.find((r) => r.id === sel) ?? rows[0];
      over = null;
      ui.list('ships', b.x, b.y, LEFT, b.h, rows, ROW, (r, x, y, w, h) => {
        const on = r === cur, hv = ui.hot({id: `veh:${r.id}`, x, y: y + 4, w: w - 8, h: h - 8, onPress: () => { sel = r.id; help = false; X.sfx('select'); X.dirty(); }, hint: r.name});
        ui.rect(x, y + 4, w - 8, h - 8, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x, y + 14, 5, h - 28, C.cyan, 2);
        icon(ui.ctx, r.icon, x + 50, y + h / 2, 52, r.mine ? C.cyan : C.soft, 1.6);
        ui.field(x, y, w - 8, h, () => {
          ui.text(r.name, x + 92, y + 42, T.s, C.text, {weight: 600, max: w - 118}); ui.text(r.sub, x + 92, y + 76, T.xs, C.dim, {weight: 500, max: w - 118});
        });
        ui.bar(x + 92, y + 84, w - 124, 5, r.k, col(r.k), C.track);
      });
      const x = b.x + LEFT + 16, w = b.w - LEFT - 16;
      if (rows.length === 1) ui.wrap('Своих машин пока нет. Вездеход и грузовик сдаёт гараж в «Куполе».', b.x + 12, b.y + ROW + 46, LEFT - 30, T.xs, C.dim, {weight: 500});
      X.card(ui, {x, y: b.y, w, h: b.h});
      if (help && (!cur.v || !canAsk(cur))) help = false;
      if (help) { aidCard(ui, x, b.y, w, b.h); goal = null; fig = null; shown = ''; atFigure = false; return; }
      if (cur.ship) shipCard(ui, cur, x, b.y, w, b.h); else carCard(ui, cur, x, b.y, w, b.h);
      goal = !cur.here && (cur.xz || cur.place) ? cur.target() : null;
      // The figure is told anew only when what it shows has changed.
      const key = `${cur.id}|${over}|${cur.ship ? (m.ws.ship?.parts ?? []).map((p) => (p.installed === false ? 0 : p.health)).join() : Object.values(cur.v.parts ?? {}).join()}|${cur.v?.wreck ?? ''}|${X.view?.ship?.state?.gear > 0.5}`;
      if (key !== shown || !fig) { shown = key; fig = figureOf(cur, {x: x + 130, y: b.y + 76, w: w - 150, h: FIG - 84}); }
    },
    leadTo: () => goal,
    back() { if (help) { help = false; X.dirty(); return true; } return false; },
    sig: () => `${sel}|${help}|${aid()?.phase}|${aid()?.quote?.most}|${aid()?.no}|${Math.floor(m.t)}`,
  };
}
