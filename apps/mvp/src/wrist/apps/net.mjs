// «Сеть»: the living trade of the district as the core counts it. Three
// readings of one table: a good over the nodes, a node over its goods, and
// the best runs for this wallet and this machine; and the level over it, the
// four ports of the system (ports.mjs). Prices: «отдают» is what a
// node asks for a unit, «берут» what it pays; ▼ below the usual price, ▲
// above it, always with the number.
import {C, T, icon, goodIcon, nodeIcon, tone, alpha, credits, groups, dist as fmt, span, ago, plural, cap1} from '../style.mjs';
import {createPorts} from './ports.mjs';

const TABS = [['good', 'По товару'], ['node', 'По узлу'], ['runs', 'Выгодные рейсы'], ['ports', 'Порты']];
const STATUS = {ok: 'работает', short: 'нехватка', stopped: 'стоит', captured: 'захвачен'};
const LINE = {run: ['идёт', 'ok'], no_input: ['нет сырья', 'warn'], full: ['склад полон', 'dim'], broken: ['поломка', 'bad'], captured: ['захвачено', 'bad']};
const DANGER_WORD = ['спокойно', 'бывают засады', 'опасно', 'очень опасно'];
const LEFT = 432, ROW = 56;

export function createNetApp(X) {
  const {m} = X;
  let tab = 'good', good = 'water', node = null, run = 0;

  const ORDER = ['water', 'food', 'meds', 'ice', 'ore_fe', 'ore_ti', 'ore_cu', 'ore_li', 'crystal', 'metal', 'alloy', 'parts', 'cells', 'modules', 'ammo'];
  const goods = () => { const all = Object.keys(m.data.goods ?? {}), r = (g) => { const i = ORDER.indexOf(g); return i < 0 ? 99 : i; }; return all.sort((a, b) => r(a) - r(b)); };
  /** Every node that trades a good: price it asks, price it pays, stock. */
  function market(id) {
    const out = [];
    for (const n of m.nodes()) {
      const s = n.live;
      if (!s) continue;
      const cap = s.cap?.[id], price = s.price?.[id], buy = s.buy?.[id];
      if (!Number.isFinite(cap) && !Number.isFinite(price) && !Number.isFinite(buy)) continue;
      const have = s.stock?.[id] ?? 0;
      out.push({n, have, cap: cap ?? 0, price: num(price), buy: num(buy), k: cap ? have / cap : 0, makes: (n.recipes ?? []).some((r) => r.out?.[id]), needs: m.isNeed(n, id), inn: flow(id, null, n.id), outw: flow(id, n.id, null)});
    }
    return out;
  }
  const num = (x) => (Number.isFinite(x) ? x : null);
  const flow = (g, from, to) => (m.st.net?.flows ?? []).filter((f) => f.good === g && (from ? f.from === from : f.to === to)).reduce((a, f) => a + (f.per_h ?? 0), 0);

  /** The best runs as the core counts them: crate by crate, for each one moves both prices, and only what the wallet pays for. */
  function runs() {
    return (m.st.net?.runs ?? []).map((r) => {
      const a = m.node(r.from), b = m.node(r.to);
      if (!a || !b) return null;
      const w = way(a, b);
      return {g: r.good, a, b, p: r.price, s: r.buy, units: r.n, cost: r.cost, total: r.gain, len: w.len, danger: w.danger, eta: w.eta};
    }).filter(Boolean).slice(0, 7);
  }
  const ways = new Map();
  function way(a, b) {
    const k = `${a.id}>${b.id}`;
    if (!ways.has(k)) { const r = X.routes.find(a.gate ?? a.pos, b.gate ?? b.pos); ways.set(k, {len: r.len, danger: r.danger, eta: X.routes.time(r, m.data.vehicles?.truck ?? null)}); }
    return ways.get(k);
  }
  let runsT = -9, runsList = [];
  function bestRuns() { if (m.t - runsT > 3 || m.t < runsT) { runsT = m.t; runsList = runs(); } return runsList; }

  const priceTone = (p, base, buying) => { const k = p / Math.max(1, base); return Math.abs(k - 1) < 0.06 ? C.text : (k < 1) === !buying ? C.green : C.amber; };
  /** A price with its sign against the usual one. */
  function price(ui, p, base, x, y, buying) {
    if (p === null) { ui.text('—', x, y, T.s, C.faint, {align: 'right', weight: 500}); return; }
    const k = p / Math.max(1, base), col = priceTone(p, base, buying);
    const w = ui.text(groups(p), x, y, T.s, col, {align: 'right', weight: 650});
    if (Math.abs(k - 1) >= 0.06) ui.text(k < 1 ? '▼' : '▲', x - w - 8, y - 1, T.xs, col, {align: 'right', weight: 600});
  }
  function stock(ui, have, cap, x, y, w) {
    const k = cap ? have / cap : 0, col = k < 0.15 ? C.red : k < 0.4 ? C.amber : C.green;
    ui.bar(x, y - 16, w, 11, k, col, C.track);
    ui.text(`${Math.round(have)} / ${Math.round(cap)}`, x + w + 118, y - 1, T.xs, col, {align: 'right', weight: 600});
  }

  function leftList(ui, x, y, h, rows, cur, pick, label) {
    ui.list(`net:${label}`, x, y, LEFT, h, rows, ROW, (r, rx, ry, rw, rh) => {
      const on = r.id === cur, hv = ui.hot({id: `net:${label}:${r.id}`, x: rx, y: ry + 2, w: rw - 6, h: rh - 4, onPress: () => { pick(r.id); X.sfx('select'); X.dirty(); }, hint: r.name});
      if (on || hv) ui.rect(rx, ry + 2, rw - 6, rh - 4, on ? C.cyanSoft : C.card, 9);
      if (on) ui.rect(rx, ry + 10, 5, rh - 20, C.cyan, 2);
      icon(ui.ctx, r.icon, rx + 32, ry + rh / 2, 30, r.color, 1.9);
      ui.field(rx, ry, rw, rh, () => {
        const rtw = r.right ? ui.text(r.right, rx + rw - 22, ry + rh / 2 + 10, T.xs, r.rightColor ?? C.dim, {align: 'right', weight: 550}) + 16 : 0;
        ui.text(r.name, rx + 60, ry + rh / 2 + 11, T.s, on ? C.text : C.soft, {weight: on ? 650 : 550, max: rw - 80 - rtw});
      });
    });
  }

  /** raw → made → need: where a good comes from and what it goes into. */
  function chain(ui, id, x, y, w) {
    const from = [], into = [];
    for (const n of m.data.nodes ?? []) for (const r of n.recipes ?? []) {
      if (r.out?.[id]) for (const g of Object.keys(r.in ?? {})) if (!from.includes(g)) from.push(g);
      if (r.in?.[id]) for (const g of Object.keys(r.out ?? {})) if (!into.includes(g)) into.push(g);
    }
    const users = (m.data.nodes ?? []).filter((n) => n.uses?.[id] && m.nodeKnown(n)).length;
    let cx = x;
    const chip = (g, main) => {
      const gd = m.good(g), s = cap1(gd.short), tw = ui.measure(s, T.xs, 600), cw = tw + 64;
      if (cx + cw > x + w) return;
      const hv = ui.hot({id: `chain:${g}`, x: cx, y, w: cw, h: 48, onPress: () => { good = g; X.sfx('select'); X.dirty(); }, hint: gd.name});
      ui.rect(cx, y, cw, 48, main ? alpha(gd.color, 0.22) : hv ? C.card2 : C.card, 10); ui.frame(cx, y, cw, 48, main ? gd.color : hv ? C.cyanLine : C.line, 1.5, 10);
      icon(ui.ctx, goodIcon(g), cx + 28, y + 24, 27, gd.color, 1.9); ui.text(s, cx + 50, y + 34, T.xs, C.text, {weight: 600});
      cx += cw + 10;
    };
    const arrow = () => { icon(ui.ctx, 'right', cx + 14, y + 24, 26, C.dim, 2.2); cx += 38; };
    if (from.length) { from.slice(0, 3).forEach((g) => chip(g)); arrow(); }
    chip(id, true);
    if (into.length) { arrow(); into.slice(0, 3).forEach((g) => chip(g)); } else if (users) { arrow(); ui.text(`нужно людям: ${users} ${plural(users, 'узел', 'узла', 'узлов')}`, cx, y + 34, T.xs, C.soft, {weight: 550, max: x + w - cx}); }
  }

  /** What really went over the roads, newest first, in the room a table leaves: `test` picks the trips, a node's list names the good. */
  function trips(ui, x, y, w, h, test, byNodeId = null) {
    const list = (m.st.net?.trips ?? []).filter(([, a, b, g]) => test(a, b, g)).slice(0, Math.min(4, Math.floor((h - 78) / 44)));
    if (!list.length) return;
    const y0 = y + h - 62 - list.length * 44;
    ui.text('Последние рейсы', x + 8, y0 + 34, T.xs, C.dim, {weight: 600}); ui.line([[x, y0 + 50], [x + w, y0 + 50]], C.line, 1.5);
    list.forEach(([t, a, b, g, n], i) => {
      const ry = y0 + 56 + i * 44, gd = m.good(g), from = m.node(a)?.short ?? '', to = m.node(b)?.short ?? '';
      icon(ui.ctx, byNodeId ? goodIcon(g) : 'truck', x + 32, ry + 20, 27, gd.color, 1.9);
      const when = ago(m.t - t), ww = ui.text(when, x + w - 34, ry + 30, T.xs, C.dim, {align: 'right', weight: 500});
      const load = `${groups(n)} ${plural(n, 'ящик', 'ящика', 'ящиков')}`;
      if (byNodeId) { ui.text(`${cap1(gd.short)}: ${load}`, x + 60, ry + 30, T.xs, C.text, {weight: 600, max: 340}); ui.text(b === byNodeId ? `привезли: ${from}` : `увезли: ${to}`, x + 418, ry + 30, T.xs, b === byNodeId ? C.green : C.soft, {weight: 500, max: w - 470 - ww}); } else { ui.text(`${from} — ${to}`, x + 60, ry + 30, T.xs, C.text, {weight: 600, max: 340}); ui.text(load, x + 418, ry + 30, T.xs, C.soft, {weight: 500, max: w - 470 - ww}); }
    });
  }

  function head(ui, x, y, w, cols) { for (const [s, cx, al] of cols) ui.text(s, cx, y, T.xs, C.dim, {align: al ?? 'left', weight: 500}); ui.line([[x, y + 16], [x + w, y + 16]], C.line, 1.5); }

  function byGood(ui, x, y, w, h) {
    const gd = m.good(good), mk = market(good).sort((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, goodIcon(good), x + 26, y + 30, 48, gd.color, 1.7);
      const tw = ui.text(gd.name, x + 66, y + 46, T.l, C.text, {weight: 650, max: 480});
      ui.text(`обычно ${credits(gd.base)} · ящик ${gd.unit_kg} кг`, x + 66 + tw + 24, y + 44, T.xs, C.dim, {weight: 500, max: w - 300 - tw});
      X.button(ui, {id: 'net:ware', x: x + w - 200, y: y + 2, w: 200, h: 52, text: 'На карте', icon: 'map', onPress: () => X.go('map', {ware: good})});
      chain(ui, good, x, y + 72, w);
      const ty = y + 168, c = [x + 8, x + 288, x + 640, x + 768, x + w - 34];
      head(ui, x, ty, w, [['Узел', c[0]], ['Запас', c[1]], ['Отдают', c[2], 'right'], ['Берут', c[3], 'right'], ['В час', c[4], 'right']]);
      if (!mk.length) { ui.wrap(m.st.net?.nodes ? 'Этим товаром узлы сейчас не торгуют.' : 'Сеть округа молчит: ретранслятор не отвечает.', x + 8, ty + 70, w, T.s, C.soft); return; }
      const room = h - (ty + 24 - y), full = mk.length * 62;
      if (room - full > 160) trips(ui, x, ty + 24 + full, w, room - full, (a, b, g) => g === good);
      ui.list('net:rows', x, ty + 24, w, room - full > 160 ? full : room, mk, 62, (r, rx, ry, rw, rh) => {
        const hv = ui.hot({id: `net:at:${r.n.id}`, x: rx, y: ry + 2, w: rw, h: rh - 4, onPress: () => { node = r.n.id; tab = 'node'; X.sfx('select'); X.dirty(); }, hint: r.n.name});
        ui.rect(rx, ry + 2, rw, rh - 4, hv ? C.card2 : C.card, 9);
        icon(ui.ctx, nodeIcon(r.n), c[0] + 24, ry + rh / 2, 31, tone(r.n.status === 'ok' ? 'info' : r.n.status), 1.9);
        ui.text(r.n.short, c[0] + 52, ry + rh / 2 + 11, T.s, C.text, {weight: 600, max: 222});
        stock(ui, r.have, r.cap, c[1], ry + rh / 2 + 12, 120);
        price(ui, r.price, gd.base, c[2], ry + rh / 2 + 11, false); price(ui, r.buy, gd.base, c[3], ry + rh / 2 + 11, true);
        const f = r.inn - r.outw;
        ui.text(f ? `${f > 0 ? '+' : '−'}${Math.abs(Math.round(f * 10) / 10).toString().replace('.', ',')}` : '—', c[4], ry + rh / 2 + 10, T.xs, f > 0 ? C.green : f < 0 ? C.soft : C.faint, {align: 'right', weight: 550});
      });
    });
  }

  function byNode(ui, x, y, w, h) {
    const n = m.nodes().find((q) => q.id === node) ?? m.nodes()[0];
    if (!n) return;
    const s = n.live, col = tone(n.status);
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, nodeIcon(n), x + 26, y + 30, 48, n.status === 'ok' ? C.cyan : col, 1.7);
      ui.text(n.name, x + 66, y + 46, T.l, C.text, {weight: 650, max: w - 340});
      X.button(ui, {id: 'net:map', x: x + w - 250, y: y + 2, w: 250, h: 52, text: 'На карте', icon: 'map', onPress: () => X.go('map', {target: m.resolve({node: n.id})})});
      ui.circle(x + 12, y + 88, 8, col);
      ui.text(`${cap1(STATUS[n.status] ?? 'нет связи')}${n.why ? `: ${n.why}` : ''}`, x + 32, y + 98, T.xs, col, {weight: 600, max: w - 40});
      let ly = y + 124;
      const lines = s?.lines ?? [];
      if (lines.length) {
        const cw = (w - 12 * (Math.min(4, lines.length) - 1)) / Math.min(4, lines.length);
        lines.slice(0, 4).forEach((l, i) => {
          const lx = x + i * (cw + 12), [word, st] = LINE[l.state] ?? [l.state, 'dim'], lc = tone(st);
          ui.rect(lx, ly, cw, 92, C.card2, 12);
          ui.field(lx, ly, cw, 92, () => {
            ui.text(l.name, lx + 18, ly + 38, T.xs, C.text, {weight: 600, max: cw - 32});
            const need = (l.need ?? []).map((g) => m.good(g).short).join(', ');
            ui.circle(lx + 26, ly + 67, 7, lc); ui.text(l.state === 'no_input' && need ? `ждёт: ${need}` : word, lx + 44, ly + 76, T.xs, lc, {weight: 550, max: cw - 58});
          });
        });
        ly += 112;
      }
      const c = [x + 8, x + 330, x + 700, x + 850], sells = Object.keys(s?.price ?? {}).length > 0;
      head(ui, x, ly + 24, w, [['Товар', c[0]], ['Запас', c[1]], ...(sells ? [['Отдают', c[2], 'right'], ['Берут', c[3], 'right']] : [['Рынка нет, возят по нарядам', x + w - 24, 'right']])]);
      const rows = n.stocks;
      if (!rows.length) { ui.wrap(n.text ?? '', x + 8, ly + 90, w - 20, T.s, C.soft); return; }
      const room = h - (ly + 48 - y), full = rows.length * 58;
      if (room - full > 160) trips(ui, x, ly + 48 + full, w, room - full, (a, b) => a === n.id || b === n.id, n.id);
      ui.list('net:goods', x, ly + 48, w, room - full > 160 ? full : room, rows, 58, (r, rx, ry, rw, rh) => {
        const gd = m.good(r.good), hv = ui.hot({id: `net:good:${r.good}`, x: rx, y: ry + 2, w: rw, h: rh - 4, onPress: () => { good = r.good; tab = 'good'; X.sfx('select'); X.dirty(); }, hint: gd.name});
        ui.rect(rx, ry + 2, rw, rh - 4, hv ? C.card2 : C.card, 9);
        icon(ui.ctx, goodIcon(r.good), c[0] + 24, ry + rh / 2, 29, gd.color, 1.9);
        ui.text(gd.name, c[0] + 52, ry + rh / 2 + 11, T.s, C.text, {weight: 600, max: 262});
        stock(ui, r.have, r.cap, c[1], ry + rh / 2 + 12, 120);
        if (sells) { price(ui, num(s?.price?.[r.good]), gd.base, c[2], ry + rh / 2 + 11, false); price(ui, num(s?.buy?.[r.good]), gd.base, c[3], ry + rh / 2 + 11, true); }
      });
    });
  }

  function byRuns(ui, x, y, w, h) {
    const list = bestRuns();
    ui.field(x, y, w, h, () => {
      ui.text(`Счёт ${credits(m.wallet)}, грузовик «Вол» на 6 мест. Каждый ящик двигает цену: столько везти выгоднее всего.`, x + 4, y + 30, T.xs, C.dim, {weight: 500, max: w});
      if (!list.length) {
        X.card(ui, {x, y: y + 56, w, h: 180});
        ui.text(m.st.net?.nodes ? 'Сейчас выгодных рейсов нет' : 'Сеть округа молчит', x + 32, y + 124, T.l, C.text, {weight: 650});
        ui.text(m.st.net?.nodes ? 'Цены сравнялись. Нехватка или налёт быстро это изменят.' : 'Цены придут, когда ответит ретранслятор.', x + 32, y + 176, T.s, C.soft, {weight: 450, max: w - 64});
        return;
      }
      run = Math.min(run, list.length - 1);
      const rh = 104;
      ui.list('net:runs', x, y + 52, w, h - 52, list, rh, (r, rx, ry, rw, rhh, i) => {
        const gd = m.good(r.g), hv = ui.hot({id: `run:${i}`, x: rx, y: ry + 4, w: rw - 250, h: rhh - 8, onPress: () => { good = r.g; tab = 'good'; X.sfx('select'); X.dirty(); }, hint: gd.name});
        ui.rect(rx, ry + 4, rw, rhh - 8, hv ? C.card2 : C.card, 12);
        icon(ui.ctx, goodIcon(r.g), rx + 44, ry + rhh / 2, 46, gd.color, 1.7);
        ui.field(rx, ry, rw - 588, rhh, () => {
          ui.text(`${r.a.short} — ${r.b.short}`, rx + 86, ry + 44, T.s, C.text, {weight: 650, max: rw - 684});
          ui.text(`${gd.name}: ${groups(r.p)} → ${groups(r.s)}`, rx + 86, ry + 82, T.xs, C.soft, {weight: 500, max: rw - 684});
        });
        const mx = rx + rw - 584;
        ui.text(`${fmt(r.len)} · ${span(r.eta)}`, mx, ry + 44, T.xs, C.soft, {weight: 550, max: 230});
        ui.text(DANGER_WORD[r.danger], mx, ry + 82, T.xs, [C.green, C.soft, C.amber, C.red][r.danger], {weight: 550, max: 230});
        ui.text(`+${credits(r.total)}`, rx + rw - 88, ry + 44, T.s, r.units > 0 ? C.green : C.dim, {align: 'right', weight: 700});
        ui.text(r.units > 0 ? `${r.units} ${plural(r.units, 'ящик', 'ящика', 'ящиков')} за ${groups(r.cost)}` : `нужно ${credits(r.cost)}`, rx + rw - 88, ry + 82, T.xs, r.units > 0 ? C.dim : C.amber, {align: 'right', weight: 500, max: 252});
        const go = ui.hot({id: `run:go:${i}`, x: rx + rw - 72, y: ry + 16, w: 60, h: rhh - 32, onPress: () => { X.dev.map.setTarget({...m.resolve({node: r.a.id}), kind: 'node'}); }, hint: `вести: ${r.a.short}`});
        ui.rect(rx + rw - 72, ry + 16, 60, rhh - 32, go ? C.cyanHot : C.card2, 10); icon(ui.ctx, 'route', rx + rw - 42, ry + rhh / 2, 32, C.cyan, 2);
      });
    });
  }

  const ports = createPorts(X, {leftList, price, stock, head});

  return {
    id: 'net', title: 'Сеть', icon: 'net',
    open(o = {}) {
      if (o.port) { ports.open(o.port); tab = 'ports'; }
      if (o.good) { good = o.good; tab = 'good'; }
      if (o.node) { node = o.node; tab = 'node'; }
      node ??= m.where().node?.id ?? 'settlement';
      X.dirty();
    },
    draw(ui, b) {
      const tw = b.w / TABS.length;
      TABS.forEach(([id, name], i) => {
        const on = id === tab, x = b.x + i * tw;
        const hv = ui.hot({id: `tab:${id}`, x, y: b.y, w: tw - 10, h: 58, onPress: () => { tab = id; X.sfx('select'); X.dirty(); }, hint: name});
        ui.rect(x, b.y, tw - 10, 58, on ? C.cyanSoft : hv ? C.card2 : C.card, 12);
        if (on) ui.rect(x + 18, b.y + 53, tw - 46, 4, C.cyan, 2);
        ui.text(name, x + (tw - 10) / 2, b.y + 39, T.s, on ? C.text : C.soft, {align: 'center', weight: on ? 650 : 550});
      });
      const y = b.y + 80, h = b.h - 80, rx = b.x + LEFT + 24, rw = b.w - LEFT - 24;
      if (tab === 'good') {
        leftList(ui, b.x, y, h, goods().map((id) => {
          const gd = m.good(id), mk = market(id), ps = mk.map((q) => q.price).filter((q) => q !== null), lo = Math.min(...ps), hi = Math.max(...ps);
          const need = mk.some((q) => q.needs && q.k < 0.15);
          return {id, name: cap1(gd.short), icon: goodIcon(id), color: gd.color, right: ps.length ? (lo === hi ? groups(lo) : `${groups(lo)}–${groups(hi)}`) : '', rightColor: need ? C.amber : C.dim};
        }), good, (id) => { good = id; X.panel.resetScroll('net:rows'); }, 'g');
        byGood(ui, rx, y, rw, h);
      } else if (tab === 'node') {
        leftList(ui, b.x, y, h, m.nodes().map((n) => ({id: n.id, name: n.short, icon: nodeIcon(n), color: n.status && n.status !== 'ok' ? tone(n.status) : C.cyan, right: n.status && n.status !== 'ok' ? STATUS[n.status] : '', rightColor: tone(n.status)})), node, (id) => { node = id; X.panel.resetScroll('net:goods'); }, 'n');
        byNode(ui, rx, y, rw, h);
      } else if (tab === 'ports') ports.draw(ui, b.x, y, b.w, h, LEFT); else byRuns(ui, b.x, y, b.w, h);
    },
    /** The node being read, or where the best run begins. */
    leadTo: () => (tab === 'node' && node ? m.resolve({node}) : tab === 'runs' && bestRuns()[0] ? m.resolve({node: bestRuns()[0].a.id}) : null),
    back() { if (tab !== 'good') { tab = 'good'; X.dirty(); return true; } return false; },
    sig: () => `${tab}|${good}|${node}|${ports.port}|${Math.floor(m.t)}`,
  };
}
