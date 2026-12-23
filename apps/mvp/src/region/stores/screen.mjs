// The screen over the hatch (ADR 0089): what lies here as cards with pictures,
// one press sends a thing up; what the player has on him, one press lays it in;
// what lies in his other stores; what is on its way. The arrow of a card opens
// the thing: where it can be sent, for how much and how soon, and for a bag
// what is in it.
//
// `X` is the part (stores.mjs): the state of things and hatches, the acts.
import {COL} from '../../ui/panel.mjs';

/** A card, the gaps, the first column. */
const CW = 402, CH = 206, GAP = 12, X0 = (1280 - 3 * CW - 2 * GAP) / 2;
/** The field between the tabs and the strip at the foot. */
const TABS = 114, FOOT = 716;
/** The filters: classes of things under one word. */
const GROUPS = [
  ['gun', 'Оружие', ['weapon', 'ammo', 'throw']], ['care', 'Припасы', ['food', 'drink', 'med', 'air']], ['tool', 'Инструмент', ['tool', 'key']],
  ['bag', 'Сумки', ['bag', 'box']], ['wear', 'Одежда', ['wear']], ['raw', 'Сырьё и детали', ['ore', 'ingot', 'part', 'module', 'goods']],
];
const ORDER = GROUPS.flatMap(([, , l]) => l);
const groupOf = (d) => GROUPS.find(([, , l]) => l.includes(d.class))?.[0] ?? 'raw';
const spaced = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
export const things = (n) => `${n} ${plural(n, 'вещь', 'вещи', 'вещей')}`;
/** «6 с», «3 мин». */
export const span = (s) => (s < 100 ? `${Math.max(1, Math.round(s))} с` : `${Math.round(s / 60)} мин`);
/** «2:40». */
export const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export function createStoreScreen(R, X) {
  const {ctx} = R.hands, kg = ctx.kg, litres = ctx.litres;

  /** The one thing that tells how a thing is: [words, colour]. */
  function state(d, inside) {
    if (d.cap) return inside?.length ? [`внутри ${inside.length}`, COL.cyan] : ['пусто', COL.faint];
    if (d.ml_max) return d.ml > 0 ? [d.ml >= 1000 ? litres(d.ml / 1000) : `${d.ml} мл`, d.ml < d.ml_max * 0.2 ? COL.amber : COL.cyan] : ['пусто', COL.faint];
    if (d.charge != null && ['weapon', 'ammo', 'tool', 'air'].includes(d.class)) return [`заряд ${Math.round(d.charge)}`, d.charge < 1 ? COL.red : d.charge < 25 ? COL.amber : COL.green];
    if (d.quality) return [`кач. ${Math.round(d.quality)}`, d.quality >= 700 ? COL.green : COL.text];
    return null;
  }
  const grams = (d, inside) => (inside ?? []).reduce((s, x) => s + (x.g ?? 0), d.g ?? 0);

  function arrow(ui, x, y, k, color) {
    ui.line([[x - 15 * k, y], [x + 15 * k, y]], color, 5 * k);
    ui.line([[x + 3 * k, y - 12 * k], [x + 16 * k, y], [x + 3 * k, y + 12 * k]], color, 5 * k);
  }
  function picture(ui, kind, x, y, s, on, dim) {
    const gr = ui.ctx.createLinearGradient(0, y, 0, y + s);
    gr.addColorStop(0, on ? '#2a6478' : '#17394a'); gr.addColorStop(1, on ? '#1b4a5a' : '#0f2530');
    ui.rect(x, y, s, s, gr, 10);
    const pic = X.picture(kind), c = ui.ctx, long = X.long(kind), half = (s / 2 - 5) * (long ? 1.36 : 1);
    if (!pic) return;
    c.save(); if (dim) c.globalAlpha = 0.45;
    c.translate(x + s / 2, y + s / 2); if (long) c.rotate(0.54);
    c.drawImage(pic, -half, -half, half * 2, half * 2); c.restore();
  }
  /**
   * One thing: its picture, weight, litres, how it is, its name. `o`: `hint`
   * and `run` of a press on it, `more` of the arrow, `mark` [words, colour,
   * share done] instead of how it is, `where` the place on the body it is worn at.
   */
  function card(ui, x, y, d, o) {
    const inside = X.inside(d), on = ui.hot({id: `${o.id}:${d.id}`, x, y, w: CW, h: CH, hint: o.hint, onPress: o.run});
    const over = on && !(o.more && ui.cursor && ui.cursor[0] > x + CW - 104 && ui.cursor[1] < y + 96 && ui.cursor[1] > y);
    ui.rect(x, y, CW, CH, over ? COL.hot : COL.panel, 14);
    picture(ui, d.kind, x + 8, y + 8, 146, over, o.dim);
    const st = o.mark ?? state(d, inside), tx = x + 170, room = CW - 182, w = kg(grams(d, inside)), l = litres(d.l ?? d.vol ?? 0);
    ui.text(o.where ? `${w} · ${l}` : w, tx, y + 46, 38, COL.text, {weight: 700, max: o.more ? room - 96 : room, min: 28});
    ui.text(o.where ?? l, tx, y + 92, 36, o.where ? COL.cyan : COL.dim, {max: o.more ? room - 96 : room, min: 28});
    if (st) ui.text(st[0], tx, y + 140, 36, st[1], {weight: 700, max: room, min: 27});
    ui.text(d.name, x + 16, y + 190, 38, o.dim ? COL.dim : COL.text, {weight: 700, max: CW - 32, min: 30});
    if (o.mark && o.mark[2] != null) ui.bar(x + 10, y + CH - 9, CW - 20, 6, o.mark[2], o.mark[1]);
    if (o.mark || over) ui.frame(x + 1.5, y + 1.5, CW - 3, CH - 3, over ? COL.cyan : o.mark[1], 3, 14);
    if (o.more) {
      const bx = x + CW - 100, hv = ui.hot({id: `more:${d.id}`, x: bx, y: y + 8, w: 92, h: 82, hint: `отправить: ${d.name}`, onPress: o.more});
      ui.rect(bx, y + 8, 92, 82, hv ? COL.hot : COL.panel2, 10);
      if (hv) ui.frame(bx + 1.5, y + 9.5, 89, 79, COL.cyan, 3, 10);
      arrow(ui, bx + 46, y + 49, 1.35, hv ? COL.cyan : COL.dim);
    }
  }
  /** Cards three in a row from `y0` on; returns the height they take. */
  const rowsOf = (n) => Math.ceil(n / 3) * (CH + GAP);
  function grid(ui, list, y0, top, bottom, draw) {
    list.forEach((d, i) => {
      const x = X0 + (i % 3) * (CW + GAP), y = y0 + Math.floor(i / 3) * (CH + GAP);
      if (y > bottom || y + CH < top) return;
      draw(d, x, y);
    });
  }
  function empty(ui, a, b) {
    ui.text(a, 640, 380, 48, COL.text, {align: 'center', weight: 700});
    ui.text(b, 640, 440, 38, COL.dim, {align: 'center', max: 1200});
  }

  // ---------- what lies here ----------
  function here(ui, t, h) {
    const all = X.items(h.store).slice().sort((a, b) => ORDER.indexOf(a.class) - ORDER.indexOf(b.class) || a.name.localeCompare(b.name, 'ru') || (a.id < b.id ? -1 : 1));
    if (!all.length) return empty(ui, 'Здесь пока ничего нет', 'Возьмите вещь в руку, посмотрите на люк и нажмите E');
    const groups = GROUPS.filter(([id]) => all.some((d) => groupOf(d) === id));
    let top = 190;
    if (all.length > 6 && groups.length > 1) {
      const words = [['all', 'Всё'], ...groups];
      let x = X0, size = 34, pad = 44;
      while (size > 28 && words.reduce((s, [, word]) => s + ui.measure(word, size, 600) + pad + 10, -10) > 1280 - 2 * X0) { size -= 2; pad -= 6; }
      for (const [id, word] of words) {
        const w = ui.measure(word, size, 600) + pad, on = (t.st.group ?? 'all') === id;
        ui.button({id: `group:${id}`, x, y: 188, w, h: 56, text: word, size, pad: 8, align: 'center', on, hint: `показать: ${word.toLowerCase()}`, onPress: () => { t.st.group = id; t.panel.resetScroll('here'); }});
        x += w + 10;
      }
      top = 254;
    } else t.st.group = 'all';
    const list = t.st.group === 'all' || !t.st.group ? all : all.filter((d) => groupOf(d) === t.st.group);
    if (!list.length) t.st.group = 'all';
    ui.scroll('here', 0, top, 1280, FOOT - top - 4, rowsOf(list.length), (y0) => grid(ui, list, y0 + 2, top, FOOT, (d, x, y) => {
      const s = X.phase(h, d.id);
      card(ui, x, y, d, {
        id: 'call', more: () => open(t, h, d), dim: s?.is === 'down',
        mark: s && (s.is === 'lies' ? ['в люке', COL.green, 1] : s.is === 'down' ? ['уходит', COL.dim, null] : [`едет · ${Math.max(1, Math.ceil(s.s))} с`, COL.amber, s.k]),
        hint: s?.is === 'comes' ? `не везти: ${d.name}` : s?.is === 'lies' ? `уже в люке: ${d.name}` : `выдать: ${d.name}`,
        run: () => (s?.is === 'comes' ? X.cancel(h, d) : X.call(h, d)),
      });
    }), CH + GAP);
  }

  // ---------- what the player has on him ----------
  function onMe(ui, t, h) {
    const list = X.carried();
    if (!list.length) return empty(ui, 'При себе ничего нет', 'Руки, пояс и рюкзак пусты');
    ui.scroll('me', 0, 190, 1280, FOOT - 194, rowsOf(list.length), (y0) => grid(ui, list, y0 + 2, 190, FOOT, ({d, where}, x, y) => {
      card(ui, x, y, d, {id: 'give', where: where.word, hint: `сдать: ${d.name}`, run: () => X.give(h, d, where)});
    }), CH + GAP);
  }

  // ---------- the other stores ----------
  function others(ui, t, h) {
    const stores = X.stores().filter((s) => s.id !== h.store && X.items(s.id).length);
    if (!stores.length) return empty(ui, 'В других местах пусто', 'Что сдадите там, увидите здесь — и сможете прислать');
    const blocks = stores.map((s) => ({s, list: X.items(s.id), h: 62 + rowsOf(X.items(s.id).length)}));
    ui.scroll('others', 0, 190, 1280, FOOT - 194, blocks.reduce((a, b) => a + b.h, 0), (y0) => {
      let y = y0;
      for (const b of blocks) {
        if (y < FOOT && y + 62 > 190) {
          const w = ui.text(b.s.name, X0 + 4, y + 44, 40, COL.text, {weight: 700, max: 820});
          ui.text(things(b.list.length), X0 + 24 + w, y + 44, 36, COL.dim);
        }
        grid(ui, b.list, y + 62, 190, FOOT, (d, x, cy) => card(ui, x, cy, d, {id: 'bring', hint: `прислать сюда: ${d.name}`, run: () => open(t, h, d)}));
        y += b.h;
      }
    }, CH + GAP);
  }

  // ---------- on the way ----------
  function onWay(ui) {
    const list = X.way();
    if (!list.length) return empty(ui, 'Ничего не едет', 'Стрелка на карточке вещи: отправить её в другое хранилище');
    ui.list('way', X0, 190, 1280 - X0 - 6, FOOT - 194, list, 132, (p, x, y, w) => {
      ui.rect(x, y + 2, w, 120, COL.panel, 14);
      const n = Math.min(3, p.things.length);
      p.things.slice(0, n).forEach((d, i) => picture(ui, d.kind, x + 10 + i * 108, y + 12, 100, false));
      const tx = x + 26 + n * 108, right = x + w - 24;
      const tw = ui.text(p.s > 0 ? clock(p.s) : 'вот-вот', right, y + 56, 46, p.late ? COL.amber : COL.cyan, {align: 'right', weight: 700});
      ui.text(p.things.map((d) => d.name).join(', '), tx, y + 50, 38, COL.text, {weight: 700, max: right - tx - tw - 24, min: 32});
      ui.text(`${X.short(p.from)} → ${X.short(p.to)} · ${p.late ? 'задержка: ' : ''}${p.by}`, tx, y + 94, 34, p.late ? COL.amber : COL.dim, {max: right - tx, min: 28});
      ui.bar(tx, y + 108, right - tx, 6, p.k, p.late ? COL.amber : COL.cyan);
    });
  }

  // ---------- one thing: where to, for how much ----------
  function open(t, h, d) {
    t.st.open = {id: d.id, at: -1e9, quote: null};
    ask(t, h);
  }
  /** The post's price list, asked again while it is read: a truck may have left. */
  function ask(t, h) {
    const o = t.st.open;
    if (R.g.t - o.at < 4) return;
    o.at = R.g.t;
    const r = X.quote(h, o.id);
    o.quote = r.ok ? r : null; o.why = r.ok ? null : r.reason;
  }
  function detail(ui, t, h) {
    const o = t.st.open, at = X.where(o.id), d = at?.d;
    if (!d) { t.st.open = null; return false; }
    ask(t, h);
    const mine = at.store === h.store, inside = X.inside(d), s = mine ? X.phase(h, d.id) : null;
    ui.button({id: 'back', x: X0, y: 118, w: 210, h: 66, text: '← Назад', size: 38, align: 'center', onPress: () => { t.st.open = null; }});
    ui.text(d.name, X0 + 236, 166, 48, COL.text, {weight: 700, max: 990});
    const st = state(d, inside), bag = inside.length > 0, w = kg(grams(d, inside)), l = litres(d.l ?? d.vol ?? 0);
    picture(ui, d.kind, X0, 204, bag ? 220 : 300, true);
    if (bag) {
      // What is in it, by names, under the picture.
      ui.text(w, X0 + 242, 250, 40, COL.text, {weight: 700}); ui.text(l, X0 + 242, 302, 38, COL.dim); if (st) ui.text(st[0], X0 + 242, 354, 38, st[1], {weight: 700});
      const seen = new Map(); for (const q of inside) seen.set(q.name, (seen.get(q.name) ?? 0) + 1);
      const rows = [...seen], fit = rows.length > 4 ? 3 : 4;
      rows.slice(0, fit).forEach(([name, n], i) => ui.text(`${name}${n > 1 ? ` × ${n}` : ''}`, X0 + 4, 468 + i * 42, 34, COL.text, {max: 470, min: 26}));
      if (rows.length > fit) ui.text(`и ещё ${rows.length - fit}`, X0 + 4, 468 + fit * 42, 34, COL.dim);
    } else {
      ui.text(`${w} · ${l}`, X0 + 4, 554, 38, COL.text, {weight: 600});
      if (st) ui.text(st[0], X0 + 4, 602, 38, st[1], {weight: 700});
    }
    if (mine && !(s && s.is !== 'comes')) {
      const comes = s?.is === 'comes';
      ui.button({id: 'take', x: X0, y: 634, w: bag ? 216 : 300, h: 66, text: comes ? 'Не везти' : 'Выдать', size: 38, align: 'center', accent: !comes, hint: `${comes ? 'не везти' : 'выдать'}: ${d.name}`, onPress: () => (comes ? X.cancel(h, d) : done(t, X.call(h, d)))});
      if (bag) ui.button({id: 'unpack', x: X0 + 228, y: 634, w: 250, h: 66, text: 'Разложить', size: 38, align: 'center', hint: `вынуть всё на полки: ${d.name}`, onPress: () => X.unpack(h, d)});
    }
    const lx = X0 + 500, lw = 1280 - X0 - lx;
    if (s && s.is !== 'comes') { ui.text(s.is === 'lies' ? 'Вещь в люке: заберите её' : 'Вещь уходит в хранилище', lx, 250, 40, COL.dim); return true; }
    if (!o.quote) { ui.wrap(o.why ?? 'Почта считает…', lx, 250, lw, 40, COL.dim); return true; }
    if (!mine) {
      const q = o.quote.to.find((x) => x.store === h.store);
      ui.text(`Лежит: ${X.name(at.store)}`, lx, 244, 40, COL.text, {weight: 600, max: lw, min: 30});
      if (q) {
        const can = !q.why && q.credits <= R.wallet();
        ui.button({id: 'send:here', x: lx, y: 280, w: lw, h: 120, text: 'Прислать сюда', size: 48, accent: true, disabled: !can, right: `${spaced(q.credits)} кр`, rightColor: can ? COL.green : COL.red, hint: `прислать сюда за ${q.credits} кр`, onPress: () => done(t, X.send(h, d, h.store, q))});
        ui.wrap(q.why ? `Нельзя: ${q.why}` : q.credits > R.wallet() ? 'Не хватает денег' : `Будет здесь не позже чем через ${span(q.s)}`, lx + 4, 452, lw, 38, q.why || !can ? COL.amber : COL.dim);
      }
      return true;
    }
    ui.text('Отправить в хранилище', lx, 244, 42, COL.text, {weight: 700});
    const col = (lw - GAP) / 2;
    o.quote.to.forEach((q, i) => {
      const x = lx + (i % 2) * (col + GAP), by = 262 + Math.floor(i / 2) * 110, poor = q.credits > R.wallet(), can = !q.why && !poor;
      const on = ui.hot({id: `send:${q.store}`, x, y: by, w: col, h: 100, hint: can ? `отправить в хранилище «${q.short}» за ${q.credits} кр` : q.why ?? 'не хватает денег', onPress: () => (can ? done(t, X.send(h, d, q.store, q)) : {ok: false, reason: q.why ?? 'Не хватает денег'})});
      ui.rect(x, by, col, 100, on ? COL.hot : COL.panel, 12);
      if (on) ui.frame(x + 1.5, by + 1.5, col - 3, 97, COL.cyan, 3, 12);
      ui.text(q.short, x + 20, by + 44, 38, can ? COL.text : COL.faint, {weight: 700, max: col - 40});
      if (q.why) ui.text(q.why.startsWith('хранилище') ? 'мест нет' : 'не пройдёт', x + 20, by + 86, 34, COL.amber);
      else { const w = ui.text(`${spaced(q.credits)} кр`, x + 20, by + 86, 36, poor ? COL.red : COL.green, {weight: 700}); ui.text(`до ${span(q.s)}`, x + 40 + w, by + 86, 34, COL.dim, {max: col - 60 - w}); }
    });
    return true;
  }
  function done(t, r) { if (r.ok) t.st.open = null; return r; }

  return {
    title: (t) => `Хранилище · ${X.short(X.hatchOf(t).store)}`, reach: 2.6,
    build(ui, t) {
      const h = X.hatchOf(t);
      if (!X.awake()) { ui.text('Хранилище просыпается…', 640, 400, 46, COL.dim, {align: 'center'}); return; }
      if (t.st.open && detail(ui, t, h)) { foot(ui, h); return; }
      const n = X.items(h.store).length, m = X.carried().length, o = X.stores().reduce((a, s) => a + (s.id === h.store ? 0 : X.count(s.id)), 0), w = X.way().length;
      const tab = t.st.tab ?? 'here';
      ui.tabs(X0, TABS, 1280 - 2 * X0 + 6, 64, [{id: 'here', label: `Здесь · ${n}`}, {id: 'me', label: `При себе · ${m}`}, {id: 'others', label: `Другие · ${o}`}, {id: 'way', label: `В пути · ${w}`}], tab, (id) => { t.st.tab = id; }, 38);
      if (tab === 'me') onMe(ui, t, h); else if (tab === 'others') others(ui, t, h); else if (tab === 'way') onWay(ui); else here(ui, t, h);
      foot(ui, h);
    },
  };

  /** How full the store is; when something comes up, what and when. */
  function foot(ui, h) {
    ui.rect(0, FOOT, 1280, 84, '#0b1a21'); ui.rect(0, FOOT, 1280, 2, COL.line);
    const q = X.queue(h), used = X.used(h.store), all = X.F.litres;
    if (q.length) {
      ui.text(q[0].is === 'lies' ? `В люке: ${q[0].name}${q.length > 1 ? ` · за ней ещё ${q.length - 1}` : ''}` : `К люку: ${q.slice(0, 3).map((x) => `${x.name} ${Math.max(1, Math.ceil(x.s))} с`).join(' · ')}${q.length > 3 ? ` · ещё ${q.length - 3}` : ''}`, 34, FOOT + 55, 40, q[0].is === 'lies' ? COL.green : COL.amber, {weight: 700, max: 1212, min: 30});
      return;
    }
    const k = used / all, w = ui.text('Занято', 34, FOOT + 55, 40, COL.text);
    ui.bar(52 + w, FOOT + 29, 330, 26, k, k > 0.95 ? COL.red : k > 0.8 ? COL.amber : COL.cyan);
    ui.text(`${Math.round(used)} из ${spaced(all)} л`, 402 + w, FOOT + 55, 40, k > 0.8 ? COL.amber : COL.text, {weight: 700});
    ui.text('вещь до 1,5 м', 1246, FOOT + 55, 38, COL.dim, {align: 'right'});
  }
}
