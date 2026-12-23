// The levers of the city on the test page: the hour, the cargo, the shifts, a
// bridge, a missing ship, the years. Every lever goes into the count, and every
// number and every light of the picture comes back out of it.
import {NORM} from './rules.mjs';
import {GOODS, USE, SHOCK} from './show.mjs';
import {DAYS} from './market.mjs';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = (v, d = 0) => v.toLocaleString('ru', {maximumFractionDigits: d, minimumFractionDigits: d});
const svg = (tag, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in o) e.setAttribute(k, o[k]); return e; };

export function createBoard(show, {onLayer = () => {}} = {}) {
  const root = el('div', 'calc city'), now = show.now; root.append(el('h1', '', 'Город, посчитанный от людей и груза'));
  const paint = [];                                                  // what has to be told again after a count
  let busy = null;
  /** The count takes up to half a second: one at a time, the last wish wins. */
  const ask = (o) => { busy = {...busy, ...o}; root.classList.add('busy'); clearTimeout(ask.t); ask.t = setTimeout(() => { const q = busy; busy = null; show.set(q); root.classList.remove('busy'); tell(); }, 60); };
  const slide = (name, id, min, max, step, say) => { const l = el('label', '', `${name}: `), o = el('output'), i = el('input'); i.type = 'range'; i.id = `city-${id}`; l.htmlFor = i.id; Object.assign(i, {min, max, step}); i.value = now[id]; l.append(o); i.oninput = () => { o.textContent = say(Number(i.value)); }; i.onchange = () => { ask({[id]: Number(i.value)}); i.blur(); }; paint.push(() => { i.value = now[id]; o.textContent = say(now[id]); }); root.append(l, i); };
  const pick = (name, id, list, extra = null) => { const g = el('div', 'group'), all = list.map(([v, t]) => { const b = el('button', '', t); b.onclick = () => { ask({[id]: v}); extra?.(v); b.blur(); }; g.append(b); return [v, b]; }); g.prepend(el('span', '', name)); paint.push(() => all.forEach(([v, b]) => { b.classList.toggle('on', v === now[id]); b.setAttribute('aria-pressed', v === now[id]); })); root.append(g); };
  slide('Час', 'hour', 0, 23, 1, (v) => `${v}:00${[7, 15, 23].includes(v) ? ', пересменка' : ''}`);
  pick('Смены', 'shifts', [['together', 'разом'], ['apart', 'вразбивку']]);
  slide('Груз порта', 'cargo', 0.5, 2, 0.25, (v) => `×${num(v, 2)}`);
  pick('Главный мост', 'closed', [[false, 'открыт'], [true, 'закрыт']]);
  slide('Торговле на углах, лет', 'years', 0, 10, 1, (v) => String(v));
  pick('Слой', 'layer', [['none', 'нет'], ['zones', 'зоны'], ['flow', 'движение'], ['price', 'цены']], (v) => onLayer(v));
  const legend = el('div', 'legend'); root.append(legend);
  paint.push(() => {
    const row = {zones: Object.values(USE).filter((u) => u.name).map((u) => [u.c, u.name]), flow: [['#46c98a', 'свободно'], ['#d8c83c', 'плотно'], ['#f08a2c', 'на пределе'], ['#f0402c', 'не помещаются']]}[now.layer] ?? [];
    legend.replaceChildren(...row.map(([c, t]) => { const s = el('span'), i = el('i'); i.style.background = c; s.append(i, t); return s; }));
  });
  const list = el('div', 'steps'); root.append(list);
const tiles = el('div', 'tiles'), said = el('div', 'say'); list.append(tiles, said);
  const step = (name, value, why, bad = false) => { const p = el('div', bad ? 'bad' : ''); p.title = why; p.append(el('b', '', value), el('span', '', name)); tiles.append(p); };

  // ---------- the market: forty days of one good ----------
  root.append(el('h2', '', 'Спрос и предложение'));
  pick('Событие', 'event', [[null, 'обычные дни'], ['ice', 'ледовоз не пришёл'], ['boom', 'новый заказ']]);
  pick('Товар', 'good', Object.entries(GOODS).map(([k, g]) => [k, g.name]));
  const W = 300, H = 120, L = 26, B = 18, chart = svg('svg', {viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img'}), cap = el('div', 'cap'), note = el('div', 'say'); root.append(cap, chart, note);
  const x = (d) => L + d / (DAYS - 1) * (W - L - 8), y = (p) => H - B - (p - 0.5) / 2.1 * (H - B - 8);
  let over = null;
  function market() {
    const m = show.market[now.good], P = m.line, d = over ?? now.day, q = P[d], most = P.reduce((a, r, i) => (r.price > P[a].price ? i : a), 0);
    cap.textContent = `${m.name}: цена дня к обычной, за 40 дней`; chart.setAttribute('aria-label', `${m.name}: выше всего ×${num(P[most].price, 2)} на ${most + 1}-й день`); chart.replaceChildren();
    for (const v of [1, 2]) { chart.append(svg('line', {x1: L, x2: W - 8, y1: y(v), y2: y(v), class: 'grid'})); const t = svg('text', {x: L - 5, y: y(v) + 4, 'text-anchor': 'end'}); t.textContent = `×${v}`; chart.append(t); }
    for (const v of [0, 9, 19, 29, 39]) { const t = svg('text', {x: x(v), y: H - 4, 'text-anchor': v ? (v === 39 ? 'end' : 'middle') : 'start'}); t.textContent = v ? v + 1 : 'день 1'; chart.append(t); }
    if (now.event) { chart.append(svg('line', {x1: x(SHOCK), x2: x(SHOCK), y1: 8, y2: H - B, class: 'mark'})); const t = svg('text', {x: x(SHOCK) + 4, y: 15}); t.textContent = now.event === 'ice' ? 'ледовоза нет 8 дней' : 'заказ вырос'; chart.append(t); }
    chart.append(svg('polyline', {points: P.map((r, i) => `${x(i)},${y(r.price)}`).join(' '), class: 'line'}), svg('line', {x1: x(d), x2: x(d), y1: 8, y2: H - B, class: 'cross'}), svg('circle', {cx: x(d), cy: y(q.price), r: 4.5, class: 'dot'}));
    const dear = show.facts().dear, far = dear[0], close = dear[dear.length - 1];
    note.textContent = `День ${d + 1}: цена ×${num(q.price, 2)}, запаса на ${num(q.cover, 1)} дня, нужно ${num(q.need)} т в сутки${q.short > 0.02 ? `, не хватило ${num(q.short * 100)} %` : ''}. ${d === now.day && far ? `Дороже всего ${far[0].name} (${num(far[1], 2)} за кг), дешевле ${close[0].name} (${num(close[1], 2)}): разница в дороге.` : ''}`;
  }
  const dayAt = (e) => { const r = chart.getBoundingClientRect(); return Math.max(0, Math.min(DAYS - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - 8) * (DAYS - 1)))); };
  chart.onpointermove = (e) => { over = dayAt(e); market(); }; chart.onpointerleave = () => { over = null; market(); }; chart.onclick = (e) => { ask({day: dayAt(e)}); };

  function tell() {
    const f = show.facts(); paint.forEach((q) => q()); tiles.replaceChildren();
    step('жителей', num(f.people), `от ${num(f.jobs)} рабочих мест: каждая работа приводит людей, люди приводят услуги (модель Лоури)`);
    step('машин в час', num(f.cars), `${num(f.onRoad)} сейчас на улицах; ${num(f.streets)} км улиц, ${f.bridges} мостов`);
    step('не поместились', num(f.stay), 'спрос больше, чем пропускают перекрёстки', f.stay > 50);
    step('мин: доехали 9 из 10', num(f.p90), `норма для города 500 тысяч: ${NORM.work.v} мин (СП 42.13330)`, f.p90 > NORM.work.v);
    step('светофоров', num(f.lights), `там, где поток выше порога ГОСТ Р 52289; уровень E и F: ${f.bad}`);
    step('мест торговли', num(f.stalls), `выросли сами у ${f.junctions} светофоров; предел ${num(f.most)}: 2,5 % жителей`);
    said.textContent = f.stay > 50 ? (now.shifts === 'together' ? 'Смена кончается у всех сразу, и дороги не вмещают поток. Попробуй смены вразбивку.' : 'Дороги не вмещают поток: часть поездок ждёт следующего часа.') : 'Дорог хватает.';
    market();
  }
  tell();
  return {root, tell, show(on) { root.classList.toggle('show', on); }};
}
