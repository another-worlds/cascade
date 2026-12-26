// A node's control desk (`plant` terminals): what its lines do now and why
// they stand, what lies in its store, which trucks are in its docks and what
// came and went last. It only shows: the lines are started and mended at the
// machines themselves.
import {COL, icon, goodIcon, credits, clock, crates, guestOf, metres} from './kit.mjs';

const X0 = 24, TOP = 196, W = 1232;
const STATE = {run: ['Работает', COL.green], no_input: ['Ждёт сырьё', COL.amber], full: ['Ждёт заказ', COL.cyan], broken: ['Сломано', COL.red], captured: ['Захвачено', COL.red]};
const TRUCK = {idle: ['ждёт рейса', COL.dim], drive: ['подъезжает', COL.cyan], load: ['грузят', COL.cyan], unload: ['разгружают', COL.green], stopped: ['остановлен', COL.red]};

export function plantPage(R, K) {
  function lines(ui, node, s) {
    const rec = new Map((node.recipes ?? []).map((r) => [r.id, r])), list = s.lines ?? [], n = Math.min(4, list.length), h = n > 3 ? 143 : 176;
    ui.list('lines', X0, TOP, W, ui.h - TOP - 20, list, h, (l, x, y, w, hh) => {
      const r = rec.get(l.id), [word, col] = STATE[l.state] ?? [l.state, COL.dim], cy = y + hh / 2 + 4;
      ui.rect(x, y + 6, w - 6, hh - 12, COL.panel, 12);
      ui.rect(x, y + 18, 8, hh - 36, col, 3);
      ui.text(l.name, x + 34, cy - 18, 44, COL.text, {weight: 700, min: 35, max: 420});
      ui.circle(x + 46, cy + 24, 11, col);
      const need = (l.need ?? []).map((g) => K.good(g).short).join(', ');
      ui.text(l.state === 'no_input' && need ? `Нет: ${need}` : word, x + 70, cy + 37, 36, col, {weight: 650, min: 29, max: 380});
      if (r) {
        let cx = x + 480;
        const per = r.per_min ?? 0;
        if (Object.keys(r.in ?? {}).length) { cx += K.goodsRow(ui, r.in, cx, cy - 18, 34, per); icon(ui.ctx, 'right', cx + 14, cy - 30, 36, COL.dim, 2.4); cx += 48; }
        cx += K.goodsRow(ui, r.out, cx, cy - 18, 34, per);
        ui.text('в минуту', cx, cy - 18, 30, COL.dim, {weight: 500});
        ui.text('Загрузка за час', x + 480, cy + 36, 32, COL.dim, {weight: 500});
        ui.bar(x + 748, cy + 14, 296, 24, l.k, col);
        ui.text(`${Math.round(l.k * 100)} %`, x + 1064, cy + 37, 36, COL.text, {weight: 650});
      }
    });
  }

  function store(ui, node, s) {
    const goods = Object.keys(R.data.goods).filter((id) => s.cap?.[id] > 0).map((id) => ({id, k: (s.stock[id] ?? 0) / s.cap[id]})), rows = [];
    for (let i = 0; i < goods.length; i += 2) rows.push(goods.slice(i, i + 2));
    const cw = (W - 14) / 2, h = Math.min(104, Math.max(82, (ui.h - TOP - 20) / rows.length));
    ui.list('store', X0, TOP, W, ui.h - TOP - 20, rows, h, (pair, x, y, w, hh) => pair.forEach((q, i) => {
      const G = K.good(q.id), px = x + i * (cw + 14);
      void w;
      ui.rect(px, y + 5, cw, hh - 10, COL.panel, 10);
      icon(ui.ctx, goodIcon(q.id), px + 42, y + hh / 2, 46, G.color, 1.9);
      ui.text(G.name, px + 80, y + hh / 2 + 12, 34, COL.text, {weight: 650, min: 27, max: 222});
      K.stock(ui, s.stock[q.id] ?? 0, s.cap[q.id], px + 312, y + hh / 2 + 8, 124, 16, 32);
      if (s.price?.[q.id]) ui.text(credits(s.price[q.id]), px + cw - 18, y + hh / 2 + 12, 34, COL.text, {align: 'right', weight: 650});
    }));
  }

  function docks(ui, node, s) {
    const st = R.st.net, list = s.docks ?? [], h = Math.max(72, Math.min(110, Math.floor((ui.h - TOP - 20) / Math.max(1, list.length))));
    if (!list.length) { ui.text('Доков для грузовиков здесь нет', 34, TOP + 80, 40, COL.dim); return; }
    ui.list('docks', X0, TOP, W, ui.h - TOP - 20, list, h, (d, x, y, w, hh) => {
      const cy = y + hh / 2 + 13, T = d.truck ? st.trucks.find((q) => q.id === d.truck) : null, mine = st.here?.node === node.id && st.here.dock === d.id, V = T ? null : guestOf(R, d);
      ui.rect(x, y + 4, w - 6, hh - 8, mine ? COL.panel2 : COL.panel, 10);
      ui.rect(x, y + 14, 7, hh - 28, T || V ? COL.cyan : mine ? COL.orange : COL.line, 3);
      ui.text(K.dockName(d.id), x + 30, cy, 38, COL.text, {weight: 700});
      if (V) {
        icon(ui.ctx, 'truck', x + 210, cy - 13, 44, COL.dim, 2);
        ui.text(V.name, x + 244, cy, 36, COL.text, {weight: 650, min: 28, max: 300});
        V.load.forEach((q, i) => { ui.rect(x + 566 + i * 40, cy - 30, 34, 34, q ? K.good(q).color : '#16262e', 5); });
        ui.text('приехал с грузом', x + 826, cy, 32, COL.dim, {weight: 500, min: 26, max: w - 850});
        return;
      }
      if (!T) { ui.text(mine ? 'Ваша машина' : 'Свободен', x + 190, cy, 36, mine ? COL.orange : COL.dim, {weight: 600}); return; }
      const [word, col] = T.tank && T.state === 'idle' ? ['ждёт воду', COL.amber] : TRUCK[T.state] ?? [T.state, COL.dim];
      icon(ui.ctx, 'truck', x + 210, cy - 13, 44, T.tank ? K.good('water').color : COL.dim, 2);
      ui.text(`№ ${T.id.slice(2)}`, x + 244, cy, 36, COL.text, {weight: 650});
      ui.text(word, x + 340, cy, 34, col, {weight: 600, min: 27, max: 210});
      T.load.forEach((q, i) => { ui.rect(x + 566 + i * 40, cy - 30, 34, 34, q ? K.good(q).color : '#16262e', 5); });
      const G = T.good && T.state !== 'idle' ? K.good(T.good).short : '', what = !G ? '' : T.state === 'unload' || T.to === node.id ? `${G} из «${K.short(T.from)}»` : `${G} в «${K.short(T.to)}»`;
      ui.text(what, x + 826, cy, 32, COL.dim, {weight: 500, min: 26, max: w - 850});
    });
  }

  function trips(ui, node) {
    const list = (R.st.net.trips ?? []).filter((x) => x[1] === node.id || x[2] === node.id);
    if (!list.length) { ui.text('За последний час рейсов не было', 34, TOP + 80, 40, COL.dim); return; }
    ui.list('trips', X0, TOP, W, ui.h - TOP - 20, list, 74, ([t, from, to, good, n], x, y, w, hh) => {
      const cy = y + hh / 2 + 12, inn = to === node.id, G = K.good(good);
      ui.rect(x, y + 4, w - 6, hh - 8, COL.panel, 10);
      ui.text(clock(t), x + 24, cy, 34, COL.dim, {weight: 600});
      ui.text(inn ? 'пришло' : 'ушло', x + 150, cy, 34, inn ? COL.green : COL.cyan, {weight: 650});
      icon(ui.ctx, goodIcon(good), x + 322, cy - 12, 40, G.color, 2);
      ui.text(`${G.name}, ${crates(n)}`, x + 356, cy, 36, COL.text, {weight: 650, min: 29, max: 440});
      ui.text(inn ? `из «${K.short(from)}»` : `в «${K.short(to)}»`, x + 816, cy, 34, COL.dim, {weight: 500, min: 27, max: 240});
      ui.text(metres(K.way(from, to)?.len), x + w - 34, cy, 32, COL.dim, {align: 'right', weight: 500});
    });
  }

  const TABS = {lines: 'Линии', store: 'Склад', docks: 'Доки', trips: 'Рейсы'};
  return {
    title: (t) => t.name,
    build(ui, t) {
      const node = K.nodeAt(t.place), s = node && K.live(node.id);
      if (!s) { ui.text('Связи с узлом нет', 34, 220, 44, COL.amber, {weight: 700}); return; }
      const ids = [...(s.lines?.length ? ['lines'] : []), 'store', 'docks', 'trips'];
      if (!ids.includes(t.st.tab)) t.st.tab = t.id.includes('dock') ? 'docks' : ids[0];
      const n = (R.st.net.trucks ?? []).filter((q) => q.to === node.id && q.state === 'drive' && q.units).length;
      ui.tabs(X0, 114, 760, 66, ids.map((id) => ({id, label: TABS[id]})), t.st.tab, (id) => { t.st.tab = id; }, 36);
      const [word, col] = K.status(node.id);
      ui.circle(826, 148, 11, col);
      ui.text(s.status === 'ok' ? (n ? `Работает, сюда едут: ${n}` : word) : s.why ? s.why[0].toUpperCase() + s.why.slice(1) : word, 850, 160, 32, col, {weight: 600, min: 26, max: ui.w - 874});
      ({lines, store, docks, trips})[t.st.tab](ui, node, s);
    },
  };
}
