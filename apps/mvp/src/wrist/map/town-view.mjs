// What the map says and draws of a place without roads (town.mjs) besides its
// model: the list by its parts, the line with its trains, the lifts between the
// levels, the names on the floors, the way through it in its stretches. The
// marks, the labels, the camera and the cards are the map's own (apps/map.mjs),
// so a city is read exactly as the moon's district is.
import {C, T as S, icon, dist as fmt, span} from '../style.mjs';
import {Shape} from '../../ui/sheet.mjs';

/** What a point is for, in a word, and its colour. */
export const CAT = {work: 'Работа', trade: 'Лавка', water: 'Вода', rest: 'Отдых', order: 'Порядок', move: 'Транспорт'};
export const COLOR = {water: '#4fd6ff', trade: '#f2c230', work: '#ff9a4d', rest: '#b9a5ff', order: '#ff8f84', move: '#b9cdd6'};
/** Many of a kind and wanted only when one stands near: the plan of the place has them, its district leaves them out. */
const SMALL = new Set(['cargo', 'vend', 'lift', 'locker', 'machine', 'stand', 'gate']);
/** A part narrower than this on the glass, canvas units, is one mark. */
const OPEN = 230;

/** «на 120 м выше», or nothing on the same floor. */
export const levelWord = (dy) => (Math.abs(dy) < 4 ? '' : `на ${Math.abs(Math.round(dy))} м ${dy > 0 ? 'выше' : 'ниже'}`);
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The map's own hands: {view, off, label, badge, tip, take: keeps a circle from the labels}. */
export function createTownView({X, view, off, label, badge, tip, take}) {
  const {g} = X.m;

  // ---------------------------------------------------------------- the list
  /**
   * Every part with what is in it: the one the reader is in first, then the
   * main one. me: [x, y, z] of his feet there, or null. Points of a town have
   * `at` [x, z, y].
   */
  function items(T, {me, points, ship}) {
    const mine = me ? T.partOf(me) : null, all = points.filter(wanted), out = [];
    if (ship?.pos) all.unshift({...ship, part: T.partOf(ship.pos), room: T.roomAt(ship.pos)?.name ?? 'На площадке'});
    const rank = (q) => (q === mine ? -1 : q.main ? 0 : 1), many = T.parts.length > 1;
    for (const q of T.parts.slice().sort((a, b) => rank(a) - rank(b))) {
      const list = all.filter((it) => it.part === q), lead = q.pads ? null : list.find((it) => it.kind === (q.home ? 'home' : 'stop')), p = lead?.pos ?? [(q.x0 + q.x1) / 2, q.y, (q.z0 + q.z1) / 2];
      if (many) {
        const d = me ? Math.hypot(Math.max(q.x0 - me[0], 0, me[0] - q.x1), Math.max(q.z0 - me[2], 0, me[2] - q.z1), q.y - me[1]) : null, up = me ? levelWord(q.y - me[1]) : q.rise ? `уровень ${q.rise > 0 ? '+' : '−'}${Math.abs(q.rise)} м` : '';
        const what = q.pads ? `площадок: ${q.pads}` : q.stops.length ? 'остановка поезда' : q.home ? 'жильё' : '';
        out.push({id: q.id, kind: 'part', part: q, mine: q === mine, name: q.name, icon: q.icon, at: [p[0], p[2], p[1]], color: q.home ? COLOR.rest : C.text, first: lead ?? list[0] ?? null, d, up,
          body: q === mine ? 'вы здесь' : [d > 300 ? fmt(d) : '', up].filter(Boolean).join(' · ') || (d !== null && d > 0 ? fmt(d) : what)});
      }
      for (const it of list) out.push({...it, at: [it.pos[0], it.pos[2], it.pos[1]], d: me ? Math.hypot(it.pos[0] - me[0], it.pos[1] - me[1], it.pos[2] - me[2]) : null, color: it.id === 'ship' ? C.green : COLOR[it.cat] ?? C.soft,
        body: it.kind === 'stop' ? 'Остановка поезда' : it.room && it.room !== it.name ? it.room : CAT[it.cat] ?? ''});
    }
    return out;
  }
  /** Is a point one of those the district has? */
  const wanted = (it) => !SMALL.has(it.kind);
  /** Is a part wide enough on the glass for its own points? */
  const open = (T, q) => T.parts.length === 1 || view.k * Math.max(q.x1 - q.x0, q.z1 - q.z0) > OPEN;
  /** Does an item of the list stand on the map now? Seen from afar a part is one mark. */
  const shown = (T, it) => (it.kind === 'part' ? !open(T, it.part) : open(T, it.part));

  // ---------------------------------------------------------------- the line and the lifts
  function rail(ui, T) {
    const A = T.line(), c = ui.ctx;
    if (!A) return;
    const low = T.ground ? T.ground.y - 3 : -Infinity, paths = [new Shape(), new Shape()], w = Math.max(3, Math.min(6, 2.6 + view.k * 1.6));
    let was = null, pen = -1;
    for (const q of T.rail) {
      const p = view.px(...q), i = q[2] < low ? 1 : 0;
      if (off(p[0], p[1], 500)) { was = null; pen = -1; continue; }
      if (pen !== i) { if (was) paths[i].moveTo(...was); else paths[i].moveTo(...p); }
      paths[i].lineTo(...p);
      was = p; pen = i;
    }
    c.lineJoin = c.lineCap = 'round';
    for (const [i, a] of [[1, 0.42], [0, 1]]) { c.globalAlpha = a; c.strokeStyle = 'rgba(3,10,14,0.85)'; c.lineWidth = w + 4.5; c.stroke(paths[i]); c.strokeStyle = '#eaf5f9'; c.lineWidth = w; c.stroke(paths[i]); }
    c.globalAlpha = 1;
    for (const q of A.line.stops) { const [x, y] = view.px(q.origin[0], q.origin[2], q.origin[1]); if (!off(x, y)) { ui.circle(x, y, w + 4.5, '#06131a'); ui.circle(x, y, w + 2.6, '#ffffff'); ui.circle(x, y, w * 0.55, '#06131a'); } }
  }
  /** The trains where they are now; the one under the cursor says where it goes. */
  function trains(ui, T) {
    const c = ui.ctx;
    for (const t of T.trains(g.S.t)) {
      const [x, y] = view.px(...t.at);
      if (off(x, y, -8)) continue;
      const q = view.px(t.at[0] + t.way[0] * 10, t.at[1] + t.way[1] * 10, t.at[2] + t.way[2] * 10), L = Math.max(26, Math.min(70, Math.hypot(q[0] - x, q[1] - y) * 2.6)), h = Math.max(13, Math.min(20, 4 * view.k));
      const on = ui.hot({id: `train:${t.no}`, x: x - 22, y: y - 22, w: 44, h: 44, hint: 'поезд', onPress: () => {}});
      c.save(); c.translate(x, y); c.rotate(Math.atan2(q[1] - y, q[0] - x));
      c.beginPath(); c.roundRect(-L / 2, -h / 2, L, h, h * 0.42); c.fillStyle = on ? '#ffffff' : '#eaf5f9'; c.fill(); c.strokeStyle = '#06131a'; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.moveTo(L / 2 - 4, 0); c.lineTo(L / 2 - 11, -h * 0.24); c.lineTo(L / 2 - 11, h * 0.24); c.closePath(); c.fillStyle = '#06131a'; c.fill();
      c.restore();
      if (on) tip(x, y, `${T.line().data.name} · поезд ${t.no + 1}`, t.stop >= 0 ? `стоит: ${t.next.name}` : `${t.next.name} через ${mmss(t.eta)}`);
    }
  }
  /** A lift between two levels: a dashed line up, its mark in the middle; not where the way goes, which has its own. */
  function lifts(ui, T) {
    const used = X.m.route?.base === T.id ? X.m.route.legs.filter((l) => l.kind === 'lift').flatMap((l) => X.m.route.pts.slice(l.i0, l.i1 + 1)) : [];
    const c = ui.ctx, ends = new Map();
    for (const a of T.walk.anchors) if (a.kind === 'lift') ends.set(a.link, [...ends.get(a.link) ?? [], a]);
    for (const list of ends.values()) {
      list.sort((a, b) => a.car[1] - b.car[1]);
      const a = view.px(list[0].car[0], list[0].car[2], list[0].car[1]), top = list[list.length - 1], b = view.px(top.car[0], top.car[2], top.car[1]), d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d < 34 || (off(...a) && off(...b)) || used.some((p) => Math.hypot(p[0] - top.car[0], p[1] - top.car[2]) < 1)) continue;
      c.lineCap = 'butt';
      for (const [col, w, dash] of [['rgba(3,10,14,0.75)', 9, []], ['#cfe9f2', 4, [7, 5]]]) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
      c.setLineDash([]);
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, on = ui.hot({id: `up:${list[0].link}`, x: x - 20, y: y - 20, w: 40, h: 40, hint: 'лифт', onPress: () => {}});
      badge(c, x, y, 15, on ? C.text : '#cfe9f2'); icon(c, 'lift', x, y, 21, on ? C.text : '#cfe9f2', 2); take(x, y, 16);
      if (on) tip(x, y, 'Лифт', list.map((q) => q.name).filter(Boolean).join(' — '));
    }
  }
  /** What is written on the floors: the rooms and the passages no mark stands for; `flat`: on the plan, of this part alone. */
  function names(ui, T, points, part, flat = false) {
    for (const n of T.names(points)) {
      if (n.part !== part && (flat || !open(T, n.part))) continue;
      const [x, y] = view.px(n.x, n.z, n.y);
      if (!off(x, y, 0) && ui.measure(n.name, S.xs, 500) < Math.max(n.w, n.h) * view.k * (flat ? 1 : 1.5) + 40) label(ui, n.name, x, y, -14, C.soft, {sides: 'd', weight: 500});
    }
  }

  // ---------------------------------------------------------------- the way
  /** The way through it, each stretch as what it is: on foot, by a lift, by train. Returns where they join, for the marks over all. */
  function way(c, r, p) {
    const i0 = r.at ?? 0, joints = [];
    for (const l of r.legs) {
      if (l.i1 <= i0) continue;
      const from = Math.max(l.i0, i0), path = new Shape(), ride = l.kind === 'ride', lift = l.kind === 'lift';
      path.moveTo(...view.px(...(from === i0 && p ? p : r.pts[from])));
      for (let i = from + 1; i <= l.i1; i++) path.lineTo(...view.px(...r.pts[i]));
      c.lineJoin = 'round'; c.lineCap = lift ? 'butt' : 'round';
      c.strokeStyle = 'rgba(3,10,14,0.78)'; c.lineWidth = ride ? 14 : 11; c.stroke(path);
      c.strokeStyle = C.route; c.lineWidth = ride ? 9 : 6; if (lift) c.setLineDash([9, 6]); c.stroke(path); c.setLineDash([]);
      if (ride) { c.strokeStyle = '#ffe0f7'; c.lineWidth = 2.6; c.stroke(path); }
      if (l.i0 >= i0 && l.kind !== 'walk') joints.push([r.pts[l.i0], lift ? 'lift' : 'train']);
    }
    return joints;
  }
  function joints(ui, list) {
    for (const [p, ic] of list) { const [x, y] = view.px(...p); if (off(x, y, 0)) continue; badge(ui.ctx, x, y, 15, C.route); icon(ui.ctx, ic, x, y, 21, '#ffe0f7', 2); take(x, y, 16); }
  }
  /** The stretches that are left, for the strip under the target: [{icon, text}]. */
  function legs(r, left) {
    const out = [];
    r.legs.forEach((l, i) => {
      if (i < left.i) return;
      const len = i === left.i ? left.near : l.len;
      if (l.kind === 'walk') { if (len > 3 || r.legs.length === 1) out.push({icon: 'walk', text: fmt(len)}); } else if (l.kind === 'lift') out.push({icon: 'lift', text: `${l.rise > 0 ? '+' : '−'}${Math.abs(Math.round(l.rise))} м`}); else out.push({icon: 'train', text: span(i === left.i ? l.s * Math.min(1, len / Math.max(1, l.len)) : l.s)});
    });
    if (r.via === 'ship') out.push({icon: 'ship', text: X.m.placeShort(r.to.place ?? 'settlement')});
    return out;
  }
  /** The same as the rows of the target's card: [[what, how much], …]. */
  function legRows(r, left) {
    const rows = [];
    r.legs.forEach((l, i) => {
      if (i < left.i) return;
      const len = i === left.i ? left.near : l.len;
      if (l.kind === 'walk') { if (len > 3) rows.push([l.on === 'lift' ? 'До лифта' : l.on === 'stop' ? 'До поезда' : r.via === 'ship' ? 'К судну' : rows.length ? 'Дальше пешком' : 'Пешком', `${fmt(len)} · ${span(len / 3.4)}`]); } else if (l.kind === 'lift') rows.push(['На лифте', `${Math.abs(Math.round(l.rise))} м ${l.rise > 0 ? 'вверх' : 'вниз'}`]); else { if (i === left.i && l.at !== null) rows.push(['Поезд', left.stay < 1 ? 'стоит, входите' : `через ${mmss(left.stay)}`]); rows.push(['На поезде', span(i === left.i ? l.s * Math.min(1, len / Math.max(1, l.len)) : l.s)]); if ((r.legs[i + 1]?.len ?? 0) > 3) rows.push(['Выйти', l.to]); }
    });
    if (rows.length > 1) rows.push(['Всего', span(left.s)]);
    return rows;
  }
  /** When a train comes to a stop and where it goes: [[what, how much], …]. */
  function stopRows(T, it) {
    const A = T.line();
    if (!A || !Number.isFinite(it.stop)) return [];
    // The two platforms of one stop have one name: the next stop is the first of another.
    const wait = A.line.wait(g.S.t, it.stop), all = A.line.stops, next = [...all.slice(it.stop + 1), ...all.slice(0, it.stop)].find((q) => q.name !== all[it.stop].name);
    return [['Поезд', wait < 1 ? 'стоит' : `через ${mmss(wait)}`], ...(next ? [['Следующая', next.name]] : [])];
  }

  return {items, wanted, open, shown, rail, trains, lifts, names, way, joints, legs, legRows, stopRows};
}
