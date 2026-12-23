// «Порты»: the level over the district as the core counts it (mvp/lanes.rs,
// ADR 0086): what each of the four ports holds and asks for, and the freight
// boats between them with the minutes they still need. An estimate of the
// system's trade, and the same numbers as on the ports' own terminals.
import {C, T, icon, goodIcon, groups, plural, cap1} from '../style.mjs';

/** Minutes and seconds left. */
export const left = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PORT_ICON = {city: 'settlement', station: 'station', belt_station: 'station', settlement: 'settlement'};
const ROW = 56, LINE = 44;

/**
 * What a boat means for a port, in one short line, or null when it has nothing
 * to do with it: {what, way: 'in' | 'out' | 'here', s, tone}.
 */
export function flightAt(b, port, name, good) {
  const load = b.good ? `${good(b.good)} ${b.n}` : '';
  if (b.phase === 'load' && b.at === port) return {what: `грузит: ${load} → ${name(b.to)}`, way: 'here', s: b.left_s, tone: 'text'};
  if (b.phase === 'unload' && b.at === port) return {what: `разгружает: ${load}`, way: 'here', s: b.left_s, tone: 'ok'};
  if (b.phase === 'fly' && b.goal === port) return b.robbed ? {what: `← ${name(b.at)}: ограблен`, way: 'in', s: b.left_s, tone: 'bad'} : {what: `← ${name(b.at)}: ${load}`, way: 'in', s: b.left_s, tone: 'text'};
  if (b.phase === 'fly' && b.at === port) return {what: `→ ${name(b.goal)}: ${load}`, way: 'out', s: b.left_s, tone: 'soft'};
  if (b.phase === 'come' && b.goal === port) return {what: `← ${name(b.at)}: пустой`, way: 'in', s: b.left_s, tone: 'soft'};
  if (b.phase === 'rest' && b.at === port) return {what: 'ждёт груза', way: 'here', s: null, tone: 'dim'};
  return null;
}
/** The flights of a port: those that stand here, then those that come, then those that left. */
export function flightsOf(l, port, good) {
  const name = (id) => l.ports.find((p) => p.id === id)?.short ?? '', rank = {here: 0, in: 1, out: 2};
  return l.boats.map((b) => { const f = flightAt(b, port, name, good); return f && {...f, name: b.name}; }).filter(Boolean)
    .sort((a, b) => (a.s === null) - (b.s === null) || rank[a.way] - rank[b.way] || a.s - b.s);
}

export function createPorts(X, {leftList, price, stock, head}) {
  const {m} = X;
  let port = null;
  const data = () => { const l = m.W?.lanes?.(); return l?.on ? l : null; };
  const good = (id) => m.good(id).short;

  function news(ui, l, x, y, w, h) {
    const short = (id) => l.ports.find((p) => p.id === id)?.short ?? '';
    const quiet = l.safe_s > 0;
    X.card(ui, {x, y, w: w - 8, h: 104});
    icon(ui.ctx, quiet ? 'check' : 'danger', x + 34, y + 52, 32, quiet ? C.green : C.amber, 2);
    ui.text('Путь Станция — Пояс', x + 66, y + 44, T.xs, C.text, {weight: 650, max: w - 90});
    ui.text(quiet ? `чисто ещё ${left(l.safe_s)}` : 'грабят 1 рейс из 5', x + 66, y + 80, T.xs, quiet ? C.green : C.amber, {weight: 550, max: w - 90});
    const y0 = y + 124, list = l.log.slice(0, Math.max(0, Math.floor((h - 190) / LINE)));
    if (!list.length) return;
    ui.text('Только что', x + 8, y0 + 30, T.xs, C.dim, {weight: 600}); ui.line([[x, y0 + 46], [x + w - 8, y0 + 46]], C.line, 1.5);
    list.forEach((n, i) => {
      const ry = y0 + 52 + i * LINE, gd = m.good(n.good), bad = n.kind === 'robbed', yours = n.kind === 'yours';
      icon(ui.ctx, bad ? 'danger' : goodIcon(n.good), x + 24, ry + 20, 26, bad ? C.red : gd.color, 1.9);
      ui.text(bad ? `${cap1(gd.short)} ${n.n}: отняли` : `${cap1(gd.short)} ${n.n} → ${short(n.to)}`, x + 48, ry + 30, T.xs, bad ? C.red : yours ? C.green : C.soft, {weight: yours ? 650 : 550, max: w - 62});
    });
  }

  function table(ui, l, p, x, y, w, h) {
    ui.field(x, y, w, h, () => {
      icon(ui.ctx, PORT_ICON[p.id] ?? 'ship', x + 26, y + 30, 46, C.cyan, 1.7);
      ui.text(p.name, x + 66, y + 46, T.l, C.text, {weight: 650, max: w - 340});
      X.button(ui, {id: 'ports:map', x: x + w - 250, y: y + 2, w: 250, h: 52, text: 'На карте', icon: 'map', onPress: () => X.go('map', {scale: 'system'})});
      const c = [x + 8, x + 300, x + 652, x + 790, x + w - 12], ty = y + 92;
      head(ui, x, ty, w, [['Товар', c[0]], ['Запас', c[1]], ['Отдают', c[2], 'right'], ['Берут', c[3], 'right'], ['В пути', c[4], 'right']]);
      const goods = l.goods.filter((g) => p.cap[g]).sort((a, b) => p.makes.includes(b) - p.makes.includes(a));
      goods.forEach((g, i) => {
        const ry = ty + 22 + i * ROW, gd = m.good(g), makes = p.makes.includes(g);
        ui.rect(x, ry + 2, w, ROW - 4, C.card, 9);
        icon(ui.ctx, goodIcon(g), c[0] + 24, ry + ROW / 2, 29, gd.color, 1.9);
        ui.text(cap1(gd.short), c[0] + 52, ry + ROW / 2 + 11, T.s, makes ? C.text : C.soft, {weight: 600, max: 232});
        stock(ui, p.stock[g], p.cap[g], c[1], ry + ROW / 2 + 12, 120);
        price(ui, p.ask[g] ?? null, gd.base, c[2], ry + ROW / 2 + 11, false); price(ui, p.bid[g] ?? null, gd.base, c[3], ry + ROW / 2 + 11, true);
        const due = l.boats.filter((b) => b.to === p.id && b.good === g && !b.robbed && ['load', 'fly', 'unload'].includes(b.phase)), n = due.reduce((s, b) => s + b.n, 0);
        ui.text(n ? `+${n}` : makes ? 'делают' : '—', c[4], ry + ROW / 2 + 10, T.xs, n ? C.green : C.faint, {align: 'right', weight: 550});
      });
      const fy = ty + 22 + goods.length * ROW + 40, room = Math.floor((y + h - fy - 26) / LINE), list = flightsOf(l, p.id, good).slice(0, Math.max(0, room));
      if (!list.length) return;
      ui.text('Рейсы порта', x + 8, fy, T.xs, C.dim, {weight: 600}); ui.line([[x, fy + 16], [x + w, fy + 16]], C.line, 1.5);
      list.forEach((f, i) => {
        const ry = fy + 20 + i * LINE, col = {text: C.text, soft: C.soft, dim: C.dim, ok: C.green, bad: C.red}[f.tone];
        icon(ui.ctx, 'ship', x + 26, ry + 22, 26, col, 1.9);
        ui.text(`«${f.name}»`, x + 52, ry + 32, T.xs, col, {weight: 650, max: 190});
        ui.text(f.what, x + 250, ry + 32, T.xs, col, {weight: 550, max: w - 400});
        if (f.s !== null) ui.text(left(f.s), x + w - 12, ry + 32, T.xs, C.soft, {align: 'right', weight: 550});
      });
    });
  }

  return {
    open(id) { if (id) port = id; },
    draw(ui, x, y, w, h, LEFT) {
      const l = data();
      if (!l) { ui.text('Порты молчат', x + 8, y + 60, T.l, C.text, {weight: 650}); return; }
      const here = m.where?.().place;
      port ??= l.ports.some((p) => p.id === here) ? here : l.ports[0].id;
      const rows = l.ports.map((p) => {
        const dry = p.needs.filter((g) => p.stock[g] < p.cap[g] * 0.15).length;
        return {id: p.id, name: p.short, icon: PORT_ICON[p.id] ?? 'ship', color: C.cyan, right: dry ? `пусто: ${dry}` : '', rightColor: C.amber};
      });
      const lh = rows.length * ROW + 8;
      leftList(ui, x, y, lh, rows, port, (id) => { port = id; }, 'p');
      news(ui, l, x, y + lh + 12, LEFT - 16, h - lh - 12);
      table(ui, l, l.ports.find((p) => p.id === port) ?? l.ports[0], x + LEFT + 24, y, w - LEFT - 24, h);
    },
    get port() { return port; },
    sig: () => `${port}|${Math.floor(m.t)}`,
    words: (n) => `${groups(n)} ${plural(n, 'ящик', 'ящика', 'ящиков')}`,
  };
}
