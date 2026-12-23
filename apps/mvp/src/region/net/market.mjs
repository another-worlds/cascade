// The market's terminal: what this node sells and buys, how much of it lies
// in the store, who on the roads pays more, and the crates themselves: bought
// ones come out of the store by the dock's loader, into the vehicle that
// stands there or down into the yard; sold ones are taken from both.
import {COL, icon, goodIcon, groups, credits, metres, crates, cap1, DANGER_COL} from './kit.mjs';

const LX = 24, TOP = 170, LW = 566, ROW = 98, PX = 632, PW = 596;

export function marketPage(R, K) {
  const {g} = R;
  /** The rows: what is worth carrying from here comes first, what the player brought before all. */
  function rows(node, s, at) {
    const out = [];
    for (const id of Object.keys(R.data.goods)) {
      if (!(s.cap?.[id] > 0)) continue;
      const o = at?.offers?.[id], to = o?.to ?? [], mine = at?.mine?.[id] ?? 0, worn = at?.worn?.[id] ?? [];
      out.push({id, G: K.good(id), have: s.stock?.[id] ?? 0, cap: s.cap[id], price: s.price?.[id] ?? K.good(id).base, buy: s.buy?.[id] ?? 0, mine, worn, to, gain: o?.n > 0 ? to[0]?.gain ?? -1 : -1e6});
    }
    return out.sort((a, b) => (b.mine > 0) - (a.mine > 0) || b.gain - a.gain || a.price - b.price);
  }

  function row(ui, t, r, x, y, w, h, on) {
    const hot = ui.hot({id: `good:${r.id}`, x, y: y + 4, w: w - 6, h: h - 8, onPress: () => { t.st.good = r.id; }, hint: r.G.name});
    ui.rect(x, y + 4, w - 6, h - 8, on ? COL.panel2 : hot ? COL.hot : COL.panel, 10);
    ui.rect(x, y + 14, 7, h - 28, on ? COL.orange : r.G.color, 3);
    icon(ui.ctx, goodIcon(r.id), x + 44, y + h / 2, 46, r.G.color, 1.9);
    ui.text(r.G.name, x + 80, y + 45, 37, COL.text, {weight: 650, min: 30, max: w - 80 - 180});
    K.stock(ui, r.have, r.cap, x + 80, y + 80, 150, 13, 30);
    const p = K.price(ui, r.price, r.G.base, x + w - 26, y + 46, 38);
    if (r.mine) ui.text(r.worn.length ? `у вас ${r.mine} · ${Math.min(...r.worn.map((q) => q.cond))} %` : `у вас ${r.mine}`, x + w - 26, y + 82, 30, r.worn.length ? COL.amber : COL.cyan, {align: 'right', weight: 700});
    else if (p.sign) ui.text(`${p.sign} ${Math.round(Math.abs(p.k) * 100)} %`, x + w - 26, y + 82, 29, p.col, {align: 'right', weight: 600});
  }

  /** Why the player's crates of a good are worth less than whole ones (region/tare.rs): the worst of them. */
  function worst(r, black) {
    const q = r.worn.reduce((a, b) => (!a || b.share < a.share ? b : a), null);
    if (!q) return null;
    const why = [];
    if (q.foreign) why.push('чужой ящик');
    if (q.cut && !black) why.push('пломба сорвана');
    if (q.cond < 100) why.push(`состояние ${q.cond} %`);
    if (q.g < q.full_g) why.push(`полон на ${Math.round(100 * q.g / q.full_g)} %`);
    return why.length ? cap1(why.join(', ')) : null;
  }

  function detail(ui, t, node, r, at) {
    ui.rect(604, TOP, 652, 606, COL.panel, 12);
    icon(ui.ctx, goodIcon(r.id), PX + 26, TOP + 42, 56, r.G.color, 1.8);
    ui.text(r.G.name, PX + 66, TOP + 58, 48, COL.text, {weight: 700, min: 38, max: PW - 250});
    ui.text(`ящик ${groups(r.G.unit_kg)} кг`, PX + PW, TOP + 56, 32, COL.dim, {align: 'right', weight: 500});
    // The price here and the store.
    const y1 = TOP + 152;
    const p = K.price(ui, r.price, r.G.base, PX, y1, 60, {align: 'left'});
    if (p.sign) ui.text(p.sign, PX + p.w + 14, y1 - 4, 34, p.col);
    ui.text(p.sign ? `Цена, обычно ${groups(r.G.base)}` : 'Цена как обычно', PX, y1 - 56, 30, COL.dim, {weight: 500, min: 26, max: 350});
    ui.text('Склад', PX + 372, y1 - 56, 30, COL.dim, {weight: 500});
    K.stock(ui, r.have, r.cap, PX + 372, y1 - 6, 88, 16, 30);
    // Where to carry it: the price there, the best batch and what it brings in all.
    const y2 = y1 + 40, C = [PX + 312, PX + 408, PX + 464];
    ui.line([[PX, y2 - 18], [PX + PW, y2 - 18]], COL.line, 2);
    ui.text(!r.to.length ? 'Сейчас этот товар никому не нужен' : r.to[0].gain > 0 ? 'Куда везти' : 'Везти невыгодно', PX, y2 + 20, 30, COL.dim, {weight: 500});
    if (r.to.length) [['там', C[1]], ['ящ.', C[2]], ['выгода', PX + PW]].forEach(([q, x]) => ui.text(q, x, y2 + 20, 30, COL.dim, {align: 'right', weight: 500}));
    r.to.forEach((b, i) => {
      const y = y2 + 66 + i * 48, way = K.way(node.id, b.node);
      ui.text(K.short(b.node), PX, y, 34, COL.text, {weight: 650, min: 27, max: 222});
      ui.text(metres(way?.len), C[0], y, 30, DANGER_COL[way?.danger] ?? COL.dim, {align: 'right', weight: 500});
      ui.text(groups(b.buy), C[1], y, 36, COL.text, {align: 'right', weight: 650});
      ui.text(b.n ? `${b.n}` : '—', C[2], y, 36, b.n ? COL.text : COL.faint, {align: 'right', weight: 650});
      ui.text(b.gain > 0 ? `+${groups(b.gain)}` : '—', PX + PW, y, 38, b.gain > 0 ? COL.green : COL.faint, {align: 'right', weight: 700});
    });
    // Buying.
    const offer = at?.offers?.[r.id] ?? null, y3 = TOP + 318, tw = (PW - 24) / 3, load = !!at?.car && at.free > 0 && t.st.load !== false;
    if (!offer) { ui.wrap('Склад не отвечает: товар отпускают только здесь, у своих доков.', PX, y3 + 50, PW, 34, COL.dim); return; }
    [1, 3, 6].forEach((n, i) => {
      const sum = offer.buy[i] + (load ? Math.min(n, at.free) * at.fee : 0), few = offer.n < n, poor = R.wallet() < sum;
      K.tile(ui, {id: `buy${n}`, x: PX + i * (tw + 12), y: y3, w: tw, top: `Купить ${n}`, low: few ? 'мало' : credits(sum), lowColor: poor ? COL.red : COL.green, disabled: few || poor,
        hint: `Купить: ${r.G.short}, ${crates(n)}`,
        onPress: () => {
          t.st.good = r.id;
          const q = act(t, 'net_buy', {good: r.id, units: n, load});
          if (q.ok) { R.sfx('ui', {kind: 'ok', gain: 0.5}); R.screens.note(t, q.car ? `Погрузчик ставит в машину: ${crates(q.car)}${q.yard ? `, во двор: ${q.yard}` : ''}` : `${K.dockName(q.dock)}: погрузчик выносит ${crates(q.yard)}`, true, 5); }
          return q;
        }});
    });
    // Selling.
    const y4 = y3 + 114;
    if (r.mine > 0) {
      const sell = (n) => () => { const q = act(t, 'net_sell', {good: r.id, units: n}); if (q.ok) { R.sfx('ui', {kind: 'ok', gain: 0.5}); R.screens.note(t, `Погрузчик забирает ${crates(q.units)}: ${credits(q.credits)}`, true, 5); } return q; };
      // Two buttons share the row by what they have to say: no word is cut.
      const one = ['Продать 1', credits(offer.sell1 ?? r.buy)], all = [`Все ${r.mine}`, credits(offer.sell)], pad = 20;
      const need = (q, size) => ui.measure(q[0], size) + ui.measure(q[1], size) + 24 + pad * 1.6 + 6;
      let size = 36;
      while (r.mine > 1 && size > 28 && need(one, size) + need(all, size) + 12 > PW) size -= 2;
      const w1 = r.mine > 1 ? (PW - 12) * need(one, size) / (need(one, size) + need(all, size)) : PW;
      ui.button({id: 'sell1', x: PX, y: y4, w: w1, h: 76, text: one[0], right: one[1], size, pad, accent: true, hint: `Продать: ${r.G.short}, 1 ящик`, onPress: sell(1)});
      if (r.mine > 1) ui.button({id: 'sellall', x: PX + w1 + 12, y: y4, w: PW - 12 - w1, h: 76, text: all[0], right: all[1], size, pad, accent: true, hint: `Продать: ${r.G.short}, все ${r.mine}`, onPress: sell(r.mine)});
    } else {
      ui.rect(PX, y4, PW, 76, '#0a171e', 10);
      ui.text(`Ваш ящик взяли бы за ${credits(r.buy)}`, PX + 24, y4 + 50, 34, COL.dim, {weight: 500, min: 27, max: PW - 40});
    }
    // Where the crates go, or what the loader does now.
    const y5 = y4 + 92, op = (R.st.net?.ops ?? []).find((o) => o.node === node.id && ['buy', 'sell', 'shift', 'return'].includes(o.why));
    if (op) {
      const word = op.to === 'store' ? 'забирает' : op.to === 'car' ? 'грузит в машину' : 'выносит во двор', n = op.all - op.left + 1;
      ui.text(`${K.dockName(op.dock)}: ${word}`, PX, y5 + 32, 32, COL.cyan, {weight: 600, min: 26, max: PW - 130});
      ui.text(`${n} из ${op.all}`, PX + PW, y5 + 32, 32, COL.cyan, {align: 'right', weight: 700});
      ui.bar(PX, y5 + 48, PW, 16, Math.max(0, op.all - op.left + op.k) / op.all, COL.cyan);
    } else if (at?.car && at.free > 0) {
      const w = 246, bad = r.mine > 0 && worst(r, at.black);
      if (bad) ui.wrap(`${bad}: ${r.mine > 1 ? 'худший ' : ''}дешевле целого`, PX, y5 + 30, PW - w - 24, 31, COL.amber, {lines: 2, lh: 1.2});
      else ui.wrap(load ? `Встанут в машину, ${K.dockName(at.dock).toLowerCase()}: +${at.fee} кр за ящик` : 'Ящики выложат во двор у дока, дальше лучом', PX, y5 + 30, PW - w - 24, 31, COL.dim, {lines: 2, lh: 1.2});
      ui.button({id: 'where', x: PX + PW - w, y: y5 + 2, w, h: 64, text: load ? 'Во двор' : 'В машину', size: 34, onPress: () => { t.st.load = !load; }, hint: load ? 'выложить во двор' : 'ставить в машину'});
    } else if (r.mine > 0 && worst(r, at?.black)) ui.wrap(`${worst(r, at?.black)}: ${r.mine > 1 ? 'худший ' : ''}дешевле целого.`, PX, y5 + 30, PW, 31, COL.amber, {lines: 2, lh: 1.2});
    else ui.wrap(at?.car ? 'В машине нет свободных ячеек: ящики выложат во двор.' : 'Поставьте машину в док, и погрузчик сам её нагрузит. Без машины ящики выложат во двор.', PX, y5 + 30, PW, 31, COL.dim, {lines: 2, lh: 1.2});
  }
  const act = (t, kind, o) => R.act(kind, o, g.frames[t.place].toSys(t.pos), 2.8, {quiet: true});

  return {
    title: (t) => t.name,
    build(ui, t) {
      const node = K.nodeAt(t.place), s = node && K.live(node.id);
      if (!s) { ui.text('Сеть округа не отвечает', 34, 220, 44, COL.amber, {weight: 700}); return; }
      const here = R.st.net.here, at = here?.node === node.id ? here : null, [word, col] = K.status(node.id);
      ui.circle(46, 137, 11, col);
      const w = ui.text(s.why ? cap1(s.why) : word, 70, 149, 34, col, {weight: 600, min: 27, max: 640});
      const note = at?.car ? `Ваша машина: ${K.dockName(at.dock).toLowerCase()}, свободно ${at.free}` : 'Вашей машины в доках нет';
      ui.text(note, ui.w - 30, 149, 34, at?.car ? COL.cyan : COL.dim, {align: 'right', weight: 500, min: 27, max: ui.w - 130 - w});
      const list = rows(node, s, at);
      if (!list.length) { ui.text('Здесь ничем не торгуют', 34, 260, 44, COL.dim); return; }
      // Until the player picks one, the most worth carrying is open.
      const sel = list.find((r) => r.id === t.st.good) ?? list[0];
      const foreign = at?.foreign ?? 0, lh = ui.h - TOP - 24 - (foreign ? 92 : 0);
      ui.list('goods', LX, TOP, LW, lh, list, ROW, (r, x, y, rw, h) => row(ui, t, r, x, y, rw, h, r === sel));
      if (foreign) ui.button({id: 'return', x: LX, y: ui.h - 104, w: LW - 6, h: 80, text: `Вернуть чужие ящики: ${foreign}`, right: 'награда', size: 34, accent: true, hint: 'Вернуть чужие ящики',
        onPress: () => { const q = act(t, 'net_return', {}); if (q.ok) R.screens.note(t, `Спасибо. За возврат: ${credits(q.credits)}`, true, 5); return q; }});
      detail(ui, t, node, sel, at);
    },
  };
}
