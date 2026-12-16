// The map of the strategic view («КАРТА»): a pure 2D painter, no three.js. The scene (`manager-scene.mjs`)
// builds a plain snapshot of the models each time it paints and gets back the zones of the screen the eyes can
// choose; this file draws and knows nothing else. It runs in Node under the stub canvas of `manager-check.mjs`
// and on any plain 1600 × 900 canvas.
//
// Modelled on the product screens «Каскад · срез» of the creative director: the ladder of places at the left,
// a stack of tilted plates joined by one line in the centre, the passport of the place in focus at the right,
// «Стоит взглянуть» at the bottom, the legend of how a number is known in the footer.
//
// The conventions of this file (its own, MAP-n; they are not rules of `docs/rules/`):
// - MAP-1, the truth of the numbers: every number on the map comes in `state`, read by the scene from the live
//   models (the shop, the district, the journey). The painter makes none up and does no arithmetic on the
//   game; it only formats, and writes each number it shows to `tools.shown` ({id, v}) so a check can set
//   them beside the model. Where the models know nothing (the city, the capital) the map says «не открыто».
// - MAP-2, how a number is known: ● the stand's model, ◌ an estimate (rounded, «≈»), ▫ not opened. Every
//   number on a plate, in the passport and on a link has its mark. The small plans on the plates are schemes, not measurements, and say so in the footer.
// - MAP-3, one orientation: on every plate the way out and up (the gate of the shop, the settlement's edge to the
//   city, the city's edge to the capital) is at the top, the same way the line runs.
// - MAP-4, the ladder is a ladder of zones: choosing a rung, a lens, a tab or a card is a zone this function
//   returns ({rung}, {lens}, {tab}, {look}: a card of «Стоит взглянуть» points at a rung); the scene moves the focus. Nothing here changes the game.
// - MAP-5, nothing under 16 px on the 1600 × 900 canvas.
import { text, INK } from './devices.mjs';

export const MAP_BG = '#070d17';          // the colour of the map; the scene's veil has the same, so side bars never show
export const RUNGS = ['capital', 'city', 'town', 'shop', 'bench'];   // from the large to the small
export const LENSES = ['overview', 'cargo', 'money', 'people'];
export const LENS_NAME = {overview: 'Обзор', cargo: 'Грузы', money: 'Деньги', people: 'Люди'};
const LENS_HINT = {overview: 'одно число на этаж: чем он живёт сейчас', cargo: 'сырьё идёт вниз, модули идут вверх',
  money: 'бюджет и грант идут вниз', people: 'трамвай и корабль возят людей'};
const LEVEL = {capital: 'СТОЛИЦА', city: 'ГОРОД', town: 'ПОСЕЛЕНИЕ', shop: 'ЦЕХ', bench: 'РАБОЧЕЕ МЕСТО'};
const CYAN = '#4fd6ff', AMBER = INK.attention, LINE = 'rgba(150,190,235,0.30)', PANEL = 'rgba(16,28,50,0.62)';
const FONT = '"IBM Plex Sans", "Segoe UI", Arial, sans-serif';

// numbers as the interface writes them: 6 000, −120
export function fmt(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '−' : '') + s;
}
export const pc = x => Math.round(x * 100) + ' %';
const comma = x => String(x).replace('.', ',');

function tw(g, s, size, weight = 500) {
  g.font = `${weight} ${size}px ${FONT}`;
  return g.measureText ? g.measureText(s).width : String(s).length * size * 0.55;
}
// lines of a text inside a width; the last line is cut with «…» when there are more than `max`
function lines(g, s, w, size, max = 9, weight = 500) {
  const out = []; let line = '';
  for (const word of String(s).split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (tw(g, t, size, weight) > w && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].replace(/\s*\S*$/, '') + '…'; }
  return out;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function box(g, x, y, w, h, o = {}) {
  rrect(g, x, y, w, h, o.r ?? 14);
  g.fillStyle = o.fill ?? PANEL; g.fill();
  g.strokeStyle = o.line ?? LINE; g.lineWidth = o.lw ?? 1.5; g.stroke();
}
// the mark of how a number is known (MAP-2): ● model, ◌ estimate, ▫ not opened
function mark(g, x, y, kind) {
  g.lineWidth = 2;
  if (kind === 'm') { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fillStyle = INK.ok; g.fill(); }
  else if (kind === 'e') { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.strokeStyle = AMBER; g.stroke(); }
  else { g.strokeStyle = INK.dim; g.strokeRect(x - 4.5, y - 4.5, 9, 9); }
}

// ---------- what the passport and the plates say about each place ----------
// One item: {id, label, v (the raw number), text (as written), kind}. `na` is a thing the models do not know.
const it = (id, label, v, o = {}) => ({id, label, v, text: o.text ?? fmt(v) + (o.unit ? ' ' + o.unit : ''), kind: o.kind ?? 'm', color: o.color});
const na = label => ({id: null, label, v: null, text: 'не открыто', kind: 'n'});
const goalText = G => G.state === 'none' ? 'не спущена' : `${fmt(G.target)} к ${G.byDay}-му дню`;

export function placeName(s, k) {
  if (k === 'capital') return 'Столица';
  if (k === 'city') return 'Город у поселения';
  if (k === 'town') return 'Поселение';
  if (k === 'shop') return 'Сборочный цех';
  return s.me && s.me.bench >= 0 ? `Ваш станок ${s.me.bench + 1}` : 'Рабочее место';
}
const above = (s, k) => ({capital: 'не открыто', city: 'Столица', town: 'Город', shop: 'Поселение', bench: 'Цех'})[k];
const shipKm = s => s.road.ship == null ? 'корабль не летит' : `корабль ≈ ${fmt(s.road.ship)} км`;
const shipS = s => s.road.ship == null ? 'копии столицы в сборке нет' : `${fmt(s.trip.ship.T)} с`;
const sizeOf = (s, k) => ({capital: s.road.ship == null ? 'дорога не открыта' : `≈ ${fmt(s.road.all)} км отсюда`, city: `${fmt(s.road.tram)} км трамваем`, town: `≈ ${fmt(s.dims.townW)} × ${fmt(s.dims.townD)} м`,
  shop: `${fmt(s.dims.shopW)} × ${fmt(s.dims.shopD)} м`, bench: `${fmt(s.dims.benchW)} × ${comma(s.dims.benchD)} м`})[k];
const decides = k => ({capital: 'губернатор', city: 'не открыто', town: 'мэр', shop: 'начальник цеха', bench: 'рабочий'})[k];

// the one live number on a plate for the lens in force
function lensItem(s, k, lens) {
  const T = s.town, S = s.shop, tr = s.trip, G = T.goal;
  if (k === 'capital') {
    if (lens === 'overview') return G.state === 'none' ? na('цель вниз') : it('goal.target', 'цель вниз', G.target, {unit: 'в сутки'});
    if (lens === 'people') return it('ship.trips', 'рейсов корабля', tr.ship.trips);
    return na(lens === 'cargo' ? 'грузы' : 'деньги');
  }
  if (k === 'city') {
    if (lens === 'overview') return it('city.km', 'до поселения', s.road.tram, {unit: 'км'});
    if (lens === 'people') return it('tram.trips', 'рейсов трамвая', tr.tram.trips);
    return na(lens === 'cargo' ? 'грузы' : 'деньги');
  }
  if (k === 'town') {
    if (lens === 'cargo') return it('town.dockStock', 'у ворот цеха', T.dockStock, {color: T.dockStock >= 6 ? AMBER : null});
    if (lens === 'money') return it('town.budget', 'бюджет', T.budget, {unit: 'кр', color: T.budget < 0 ? INK.danger : null});
    if (lens === 'people') return it('town.free', 'на бирже труда', T.free, {unit: 'чел'});
    return it('town.shipped', 'вывезено вчера', T.shipped, {text: T.shipped == null ? '—' : fmt(T.shipped)});
  }
  if (k === 'shop') {
    if (lens === 'cargo') return it('shop.stock', 'склад', S.stock, {unit: 'компл.'});
    if (lens === 'money') return it('shop.fund', 'фонд', S.fund, {unit: 'кр', color: S.fund < 0 ? INK.danger : null});
    if (lens === 'people') return it('shop.onShift', 'на смене', S.onShift, {text: `${S.onShift} из ${S.people}`});
    return it('shop.today', 'сегодня', S.today, {unit: 'мод.'});
  }
  if (lens === 'money') return s.me ? it('me.earned', 'заработано', s.me.earned, {unit: 'кр'}) : it('shop.wage', 'ставка в сутки', S.wage, {unit: 'кр'});
  if (lens === 'people') return s.me ? it('me.fatigue', 'усталость', Math.round(s.me.fatigue * 100), {text: pc(s.me.fatigue)}) : it('shop.onShift', 'на смене', S.onShift, {text: `${S.onShift} из ${S.people}`});
  if (lens === 'cargo') return it('shop.today', 'сделано сегодня', S.today, {unit: 'мод.'});
  return it('shop.busy', 'станков занято', S.busy, {text: `${S.busy} из ${S.benches}`});
}

// the passport: what the floor above sees (2–4 numbers), what is inside, the links, the edge of knowledge
function passport(s, k) {
  const T = s.town, S = s.shop, tr = s.trip, G = T.goal;
    if (k === 'capital') return {
    sub: 'мегагород «Первого дня» · губернатор',
    sign: [na('что видит этаж выше'), G.state === 'none' ? na('цель, спущенная вниз') : it('goal.target', 'цель, спущенная вниз', G.target, {unit: 'в сутки'}),
      G.state === 'none' ? na('срок цели') : it('goal.byDay', 'срок цели', G.byDay, {text: `к ${G.byDay}-му дню`})],
    inside: s.cap ? `Город Лёши, снятый со страницы «Первый день»: тел ${fmt(s.cap.things)}, вывесок ${fmt(s.cap.signs)}. Корабль садится в космопорте: ${s.cap.apron}${s.cap.hall ? '' : ' (зал ангара в этой сборке не снят)'}.` : 'Копии столицы в этой сборке нет: её снимают со страницы «Первый день» при сборке.',
    links: [`город: ${shipKm(s)}, ${shipS(s)}`, 'поселение: цель и бюджет карточкой'],
    edge: 'население, деньги и власть столицы; другие поселения; как губернатор выбирает цель',
  };
  if (k === 'city') return {
    sub: `похож на столицу, но свой · ${fmt(s.road.tram)} км от поселения`,
    sign: [na('что видит этаж выше'), it('city.km', 'до поселения', 10, {unit: 'км'}), it('tram.T', 'трамвай в пути', tr.tram.T, {unit: 'с'})],
    inside: 'На краю города пересадочный узел: оттуда корабль уходит в столицу. Город виден как силуэт, войти в него на стенде нельзя.',
    links: [`поселение: трамвай, рейсов ${tr.tram.trips}`, `столица: корабль, рейсов ${tr.ship.trips}`],
    edge: 'жители, власть, рынок; откуда приходит сырьё для цеха. Модель знает дорогу, не город',
  };
  if (k === 'town') return {
    sub: `≈ ${fmt(s.dims.townW)} × ${fmt(s.dims.townD)} м · живёт мэр`,
    sign: [it('town.shipped', 'вывезено вчера', T.shipped, {text: T.shipped == null ? '—' : fmt(T.shipped)}), it('town.budget', 'бюджет поселения', T.budget, {unit: 'кр', color: T.budget < 0 ? INK.danger : null}),
      T.goal.state === 'none' ? na('цель флоту') : it('town.goal', 'цель флоту', T.goal.target, {text: `${fmt(T.goal.target)} к ${T.goal.byDay}-му дню`}),
      it('town.dockStock', 'у ворот цеха лежит', T.dockStock, {color: T.dockStock >= 6 ? AMBER : null})],
    inside: `Цех: людей ${S.people}, вчера ${S.lastGood == null ? '—' : S.lastGood}. Док вывозит ${T.dockCap} в сутки, бригад ${T.crews}. Биржа: свободно ${T.free}; в медпункте ${T.sick}, медиков ${T.medics}.`,
    links: [`город: трамвай ${fmt(s.road.tram)} км, рейсов ${tr.tram.trips}`, 'цех: ворота, сырьё машиной в 07:00', `флот: грузовой корабль, ${T.shipText}`],
    edge: 'что город знает о поселении; откуда берётся сырьё; куда грузовой корабль идёт дальше',
  };
  if (k === 'shop') return {
    sub: `${fmt(s.dims.shopW)} × ${fmt(s.dims.shopD)} м · цех 1 · начальник цеха`,
    sign: [it('shop.lastGood', 'вчера', S.lastGood, {text: S.lastGood == null ? '—' : fmt(S.lastGood)}), it('shop.today', 'сегодня', S.today), S.goal.state === 'none' ? na('цель') : it('shop.goal', 'цель', S.goal.target, {text: `${fmt(S.goal.target)} к ${S.goal.byDay}-му дню`}),
      it('shop.fund', 'фонд цеха', S.fund, {unit: 'кр', color: S.fund < 0 ? INK.danger : null})],
    inside: `Людей ${S.people}, на смене ${S.onShift}, станков ${S.benches}; ${S.regime}. Склад ${S.stock} из ${S.storeCap} комплектов, заказ ${S.order} в сутки. Усталость ${pc(S.fatigue)}, травм ${S.injuries}.`,
    links: ['поселение: ворота, модули в док', 'мэр: цель и бюджет по запросу', 'станок: смены A, B, C; проходная'],
    edge: 'бюджет поселения и то, как мэр решает о доке: виден только итог, у ворот цеха лежит столько-то',
  };
  const me = s.me;
  return {
    sub: `${fmt(s.dims.benchW)} × ${comma(s.dims.benchD)} м · рабочий`,
    sign: me ? [it('me.pieces', 'сдано мной', me.pieces), it('me.earned', 'заработано', me.earned, {unit: 'кр'}), it('me.turn', 'один винт', me.turn, {text: comma(me.turn.toFixed(1)) + ' с'})]
      : [it('shop.busy', 'станков занято', S.busy, {text: `${S.busy} из ${S.benches}`}), it('shop.today', 'сделано цехом сегодня', S.today), it('shop.wage', 'ставка в сутки', S.wage, {unit: 'кр'})],
    inside: `Модуль собирают руками: корпус, плата, блок питания, радиатор, крышка, четыре винта. Брак сегодня ${S.scrap}.`,
    links: ['цех: смена и комплекты со склада', 'проходная: отметка у считывателя'],
    edge: 'выработка по станкам не ведётся: модель считает по людям',
  };
}

// «Стоит взглянуть»: up to three cards from the live state, the sharpest first, the focused place before the rest
function lookCards(s) {
  const T = s.town, S = s.shop, tr = s.trip, G = T.goal, out = [];
  const add = (sev, tag, title, body, rung) => out.push({sev, tag, title, body, rung});
  if (S.goal.state === 'open' && S.lastGood != null && S.lastGood < S.goal.target)
    add('bad', 'РАСХОДИТСЯ · ЦЕХ', 'Цель и темп не сходятся', `цель ${fmt(S.goal.target)} в сутки к ${S.goal.byDay}-му дню, вчера ${fmt(S.lastGood)} (${fmt(S.lastGood - S.goal.target)})`, 'shop');
  if (T.goal.state === 'open' && T.shipped != null && T.shipped < T.goal.target)
    add('bad', 'РАСХОДИТСЯ · ПОСЕЛЕНИЕ', 'Док вывозит меньше цели флоту', `цель ${fmt(T.goal.target)}, вчера вывезено ${fmt(T.shipped)} (${fmt(T.shipped - T.goal.target)})`, 'town');
  if (T.dockStock >= 6)
    add('warn', 'ДОК · У ПРЕДЕЛА', 'Модули лежат у ворот цеха', `лежит ${fmt(T.dockStock)}, док вывозит ${fmt(T.dockCap)} в сутки, бригад ${T.crews}`, 'town');
  if (S.fund < 0) add('bad', 'ДЕНЬГИ · ЦЕХ', 'Фонд цеха ниже нуля', `${fmt(S.fund)} кр: заказ сырья и зарплаты идут в долг`, 'shop');
  if (T.budget < 0) add('bad', 'ДЕНЬГИ · ПОСЕЛЕНИЕ', 'Бюджет поселения ниже нуля', `${fmt(T.budget)} кр`, 'town');
  if (S.fatigue > 0.5) add('warn', 'ЛЮДИ · ЦЕХ', 'Люди выдохлись', `усталость ${pc(S.fatigue)}, травм ${S.injuries}, в медпункте ${T.sick}`, 'shop');
  if (S.stock < S.order && S.order > 0) add('warn', 'ГРУЗЫ · ЦЕХ', 'Склад меньше суточного заказа', `на складе ${fmt(S.stock)}, заказ ${fmt(S.order)} в сутки`, 'shop');
  if (S.goal.state === 'done' || S.goal.state === 'failed')
    add(S.goal.state === 'done' ? 'ok' : 'warn', 'ЦЕЛЬ · ЦЕХ', S.goal.state === 'done' ? 'Цель цеха выполнена' : 'Срок цели цеха вышел', 'новую цель с новым бюджетом можно запросить у мэра', 'shop');
  if (tr.tram.run) add('info', 'В ПУТИ · ТРАМВАЙ', 'Трамвай идёт', `${tr.tram.back ? 'в поселение' : 'в город'}, пройдено ${pc(tr.tram.frac)}`, 'city');
  if (tr.ship.run) add('info', 'В ПУТИ · КОРАБЛЬ', 'Корабль идёт', `${tr.ship.back ? 'в город' : 'в столицу'}, пройдено ${pc(tr.ship.frac)}`, 'capital');
  add('edge', 'КРАЙ ЗНАНИЯ · СТОЛИЦА', 'О жизни столицы ничего не открыто', s.cap ? `известны её вид (копия города Лёши), дорога (${shipKm(s)}, ${shipS(s)}) и цель: ${goalText(G)}` : `копии столицы в сборке нет; цель: ${goalText(G)}`, 'capital');
  add('edge', 'КРАЙ ЗНАНИЯ · ГОРОД', 'О городе известна только дорога', `${fmt(s.road.tram)} км трамваем до узла; жители и рынок не открыты`, 'city');
  const rank = {bad: 0, warn: 1, ok: 2, info: 3, edge: 4};
  return out.map((c, i) => ({...c, i})).sort((a, b) => rank[a.sev] - rank[b.sev] || (a.rung === s.focus ? -1 : 0) - (b.rung === s.focus ? -1 : 0) || a.i - b.i).slice(0, 3);
}
const SEV_COLOR = {bad: INK.danger, warn: AMBER, ok: INK.ok, info: CYAN, edge: INK.dim};

// ---------- the painter ----------
export function paintMap(g, W, H, s, tools = {}) {
  const Z = [], shown = tools.shown;
  const rec = item => { if (shown && item.id && item.v != null) shown.push({id: item.id, v: item.v}); };
  const hot = z => s.hover && s.hover.label === z.label;
  const zone = z => { Z.push(z); return z; };

  g.fillStyle = MAP_BG; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(150,190,235,0.16)'; g.lineWidth = 2; g.strokeRect(5, 5, W - 10, H - 10);

  // ----- the top: title, the chip of the place in focus, the tabs, the clock -----
  text(g, 'КАСКАД · СРЕЗ', 30, 50, 27, INK.text, {weight: 700});
  box(g, 262, 14, 450, 60, {fill: 'rgba(79,214,255,0.08)', line: 'rgba(79,214,255,0.55)', r: 22});
  g.beginPath(); g.arc(288, 44, 7, 0, Math.PI * 2); g.fillStyle = CYAN; g.fill();
  text(g, LEVEL[s.focus], 306, 36, 16, CYAN, {weight: 700});
  text(g, placeName(s, s.focus), 306, 62, 22, INK.text, {weight: 700});
  text(g, 'этаж выше', 696, 36, 16, INK.dim, {align: 'right'});
  text(g, above(s, s.focus), 696, 62, 20, s.focus === 'capital' ? INK.dim : INK.text, {align: 'right', weight: 600});
  let tx = 734;
  for (const t of s.tabs) {
    const w = tw(g, t.t, 20, 600) + 32, cur = s.view === t.k;
    const z = zone({x: tx, y: 22, w, h: 44, tab: t.k, label: 'вид: ' + t.t.toLowerCase()});
    box(g, tx, 22, w, 44, {fill: cur ? 'rgba(79,214,255,0.22)' : hot(z) ? 'rgba(242,179,61,0.28)' : 'rgba(150,190,235,0.06)', line: hot(z) ? AMBER : cur ? CYAN : LINE, r: 12, lw: cur ? 2.2 : 1.5});
    text(g, t.t, tx + w / 2, 51, 20, cur ? INK.text : INK.calm, {align: 'center', weight: 600});
    tx += w + 8;
  }
  text(g, s.clock, W - 30, 50, 22, INK.text, {align: 'right', weight: 600});

  // ----- the row of lenses -----
  let lx = 30;
  for (const k of LENSES) {
    const w = tw(g, LENS_NAME[k], 20, 600) + 40, cur = s.lens === k;
    const z = zone({x: lx, y: 90, w, h: 40, lens: k, label: 'линза: ' + LENS_NAME[k].toLowerCase()});
    box(g, lx, 90, w, 40, {fill: cur ? 'rgba(215,230,234,0.14)' : hot(z) ? 'rgba(242,179,61,0.28)' : 'rgba(150,190,235,0.05)', line: hot(z) ? AMBER : cur ? INK.text : LINE, r: 20, lw: cur ? 2.4 : 1.5});
    text(g, LENS_NAME[k], lx + w / 2, 117, 20, cur ? INK.text : INK.calm, {align: 'center', weight: 600});
    lx += w + 10;
  }
  text(g, LENS_HINT[s.lens], lx + 14, 117, 18, INK.dim);

  // ----- the ladder (left) -----
  const LX = 24, LW = 262, TOP = 146, BOT = 738;
  box(g, LX, TOP, LW, BOT - TOP);
  text(g, 'ЛЕСТНИЦА', LX + 18, TOP + 30, 17, INK.dim, {weight: 700});
  text(g, 'этаж — это зона: выберите её', LX + 18, TOP + 54, 16, INK.dim);
  const RY = TOP + 72, RH = 102;
  g.strokeStyle = 'rgba(150,190,235,0.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(LX + 30, RY + 24); g.lineTo(LX + 30, RY + 24 + 4 * RH); g.stroke();
  RUNGS.forEach((k, i) => {
    const y = RY + i * RH, cur = s.focus === k;
    const z = zone({x: LX + 8, y, w: LW - 16, h: RH - 8, rung: k, label: 'этаж: ' + placeName(s, k).toLowerCase()});
    if (cur || hot(z)) box(g, LX + 8, y, LW - 16, RH - 8, {fill: cur ? 'rgba(79,214,255,0.12)' : 'rgba(242,179,61,0.14)', line: cur ? CYAN : AMBER, r: 12, lw: 2});
    g.beginPath(); g.arc(LX + 30, y + 24, cur ? 10 : 7, 0, Math.PI * 2);
    g.fillStyle = cur ? CYAN : MAP_BG; g.fill(); g.strokeStyle = cur ? CYAN : 'rgba(150,190,235,0.6)'; g.lineWidth = 2.5; g.stroke();
    text(g, LEVEL[k][0] + LEVEL[k].slice(1).toLowerCase(), LX + 56, y + 30, 22, cur ? INK.text : INK.calm, {weight: 700});
    text(g, sizeOf(s, k), LX + 56, y + 56, 16, INK.dim);
    text(g, 'решает: ' + decides(k), LX + 56, y + 80, 16, k === 'city' ? INK.dim : INK.text);
    if (s.you === k) {
      const cw = tw(g, 'вы здесь', 16, 700) + 14;
      rrect(g, LX + LW - 26 - cw, y - 11, cw, 22, 8); g.fillStyle = AMBER; g.fill();
      text(g, 'вы здесь', LX + LW - 26 - cw / 2, y + 5, 16, '#1a1305', {align: 'center', weight: 700});
    }
  });

  // ----- the stack of plates (centre) -----
  const PX = 584, PWID = 316, SK = 48, PH = 84, CY0 = 192, STEP = 118;
  const cy = i => CY0 + i * STEP;
  const anchorU = [0.5, 0.62, 0.42, 0.58, 0.5];
  const anchor = i => [PX + anchorU[i] * PWID + SK / 2, cy(i)];
  // a point of a plate from its own coordinates (u across, v from the top edge down), the plate tilted by SK
  const at = (i, u, v) => [PX + u * PWID + (1 - v) * SK, cy(i) - PH / 2 + v * PH];
  const quad = (i, u1, v1, u2, v2, lift = 0) => [at(i, u1, v1), at(i, u2, v1), at(i, u2, v2), at(i, u1, v2)].map(([x, y]) => [x, y - lift]);
  const poly = (g2, pts) => { g2.beginPath(); pts.forEach(([x, y], j) => j ? g2.lineTo(x, y) : g2.moveTo(x, y)); g2.closePath(); };
  // a block of a scheme: the base, the walls, the roof raised by `h` pixels
  function block(i, u1, v1, u2, v2, h, col, roof) {
    const b = quad(i, u1, v1, u2, v2), t = quad(i, u1, v1, u2, v2, h);
    g.fillStyle = col; poly(g, [b[3], b[2], t[2], t[3]]); g.fill();                  // the front wall
    g.fillStyle = 'rgba(0,0,0,0.28)'; poly(g, [b[1], b[2], t[2], t[1]]); g.fill();   // the side wall
    g.fillStyle = roof || 'rgba(190,215,245,0.55)'; poly(g, t); g.fill();
  }
  const scheme = {
    capital: i => {   // towers; the centre one is the highest
      const rnd = n => { const x = Math.sin(n * 91.7) * 4375.5; return x - Math.floor(x); };
      const list = [];
      for (let n = 0; n < 15; n++) list.push([0.07 + (n % 5) * 0.18 + rnd(n) * 0.04, 0.34 + Math.floor(n / 5) * 0.22, 5 + rnd(n + 9) * 14]);
      list.sort((a, b) => b[1] - a[1]).forEach(([u, v, h]) => block(i, u, v, u + 0.1, v + 0.15, h, 'rgba(90,120,170,0.8)'));
      block(i, 0.45, 0.45, 0.56, 0.66, 30, 'rgba(110,150,210,0.95)', 'rgba(150,230,255,0.9)');
    },
    city: i => {
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) if ((a + b) % 4 !== 1) block(i, 0.06 + a * 0.18, 0.2 + b * 0.24, 0.06 + a * 0.18 + 0.12, 0.2 + b * 0.24 + 0.15, 4 + ((a * 5 + b * 3) % 4) * 3, 'rgba(90,120,170,0.75)');
      block(i, 0.38, 0.06, 0.62, 0.17, 5, 'rgba(79,214,255,0.7)', 'rgba(150,230,255,0.9)');   // the transfer node on the near edge
    },
    town: i => {
      const p = s.plan.town, E = s.plan.edge;
      const u = x => (x - E.x1) / (E.x2 - E.x1), v = z => 1 - (z - E.z1) / (E.z2 - E.z1);   // MAP-3: the road to the city is up
      for (const b of p) {
        const col = b.k === 'works' ? 'rgba(79,214,255,0.8)' : b.k === 'hall' ? 'rgba(242,179,61,0.8)' : 'rgba(90,120,170,0.75)';
        block(i, u(b.x1), v(b.z2), u(b.x2), v(b.z1), Math.max(3, Math.min(26, b.h / 6)), col, b.k === 'works' ? 'rgba(150,230,255,0.9)' : b.k === 'hall' ? 'rgba(255,215,140,0.9)' : null);
      }
      g.strokeStyle = 'rgba(190,215,245,0.4)'; g.lineWidth = 1.5; g.beginPath();
      const a = at(i, u(0), v(E.z1)), b2 = at(i, u(0), v(E.z2)); g.moveTo(a[0], a[1]); g.lineTo(b2[0], b2[1]); g.stroke();   // the avenue
    },
    shop: i => {
      const sh = s.plan.shop, u = x => (x - sh.x1) / (sh.x2 - sh.x1), v = z => 1 - (z - sh.z1) / (sh.z2 - sh.z1);
      g.strokeStyle = 'rgba(190,215,245,0.5)'; g.lineWidth = 1.5; poly(g, quad(i, 0, 0, 1, 1)); g.stroke();
      block(i, u(sh.office.x1), v(sh.office.z2), u(sh.office.x2), v(sh.office.z1), 8, 'rgba(242,179,61,0.55)', 'rgba(255,215,140,0.8)');
      for (const b of sh.benches) block(i, u(b.x - 1.5), v(b.z + 0.9), u(b.x + 1.5), v(b.z - 0.9), 4, b.busy ? 'rgba(79,214,255,0.85)' : 'rgba(90,120,170,0.6)', b.busy ? 'rgba(150,230,255,0.95)' : null);
      const gt = [at(i, u(-1.6), 0), at(i, u(1.6), 0)]; g.strokeStyle = AMBER; g.lineWidth = 3; g.beginPath(); g.moveTo(gt[0][0], gt[0][1]); g.lineTo(gt[1][0], gt[1][1]); g.stroke();   // the gate
    },
    bench: i => {
      block(i, 0.22, 0.38, 0.78, 0.7, 9, 'rgba(90,120,170,0.8)');
      for (let n = 0; n < 3; n++) block(i, 0.28 + n * 0.1, 0.46, 0.35 + n * 0.1, 0.6, 12, 'rgba(79,214,255,0.7)', 'rgba(150,230,255,0.9)');
      block(i, 0.66, 0.46, 0.74, 0.6, 14, 'rgba(242,179,61,0.7)', 'rgba(255,215,140,0.9)');
    },
  };
  // the line through the anchors, under the plates' labels, over the plates
  RUNGS.forEach((k, i) => {
    const cur = s.focus === k, [ax, ay] = anchor(i);
    const z = zone({x: 300, y: cy(i) - 54, w: 700, h: 108, rung: k, label: 'этаж: ' + placeName(s, k).toLowerCase()});
    // the plate
    poly(g, quad(i, 0, 0, 1, 1));
    if (cur) { g.save(); g.shadowColor = CYAN; g.shadowBlur = 22; g.fillStyle = 'rgba(79,214,255,0.20)'; g.fill(); g.restore(); }
    g.fillStyle = cur ? 'rgba(79,214,255,0.16)' : hot(z) ? 'rgba(242,179,61,0.12)' : 'rgba(110,140,200,0.10)'; g.fill();
    g.strokeStyle = cur ? CYAN : hot(z) ? AMBER : 'rgba(170,200,235,0.40)'; g.lineWidth = cur ? 3.2 : 1.6; g.stroke();
    scheme[k](i);
    // the label at the left: level, place, the one live number of the lens
    const col = cur ? INK.text : INK.calm;
    text(g, `${LEVEL[k]} · ${sizeOf(s, k).toUpperCase()}`, 312, cy(i) - 16, 16, cur ? CYAN : INK.dim, {weight: 700});
    text(g, placeName(s, k), 312, cy(i) + 9, 22, col, {weight: 700});
    const li = lensItem(s, k, s.lens);
    rec(li);
    text(g, li.label, 312, cy(i) + 34, 16, INK.dim);
    const lw = tw(g, li.label, 16) + 8;
    text(g, li.text, 312 + lw, cy(i) + 34, 19, li.kind === 'n' ? INK.dim : li.color || INK.text, {weight: 700});
    mark(g, 312 + lw + tw(g, li.text, 19, 700) + 14, cy(i) + 28, li.kind);
    if (s.you === k) {   // the post you hold, on its plate
      const w = tw(g, 'вы здесь', 16, 700) + 14;
      rrect(g, PX + 12 + SK * 0.2, cy(i) - PH / 2 - 8, w, 22, 8); g.fillStyle = AMBER; g.fill();
      text(g, 'вы здесь', PX + 12 + SK * 0.2 + w / 2, cy(i) - PH / 2 + 9, 16, '#1a1305', {align: 'center', weight: 700});
    }
  });
  // the line itself, with its anchors
  g.strokeStyle = 'rgba(79,214,255,0.85)'; g.lineWidth = 2.6; g.beginPath();
  RUNGS.forEach((k, i) => { const [x, y] = anchor(i); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  RUNGS.forEach((k, i) => {
    const [x, y] = anchor(i), cur = s.focus === k;
    g.beginPath(); g.arc(x, y, cur ? 9 : 6, 0, Math.PI * 2); g.fillStyle = cur ? CYAN : MAP_BG; g.fill(); g.strokeStyle = CYAN; g.lineWidth = 2.5; g.stroke();
  });
  // the pulse of «пройти срез»: a bright bead sliding down the line
  if (s.pulse != null) {
    const i = Math.max(0, Math.min(3, Math.floor(s.pulse))), f = Math.min(1, s.pulse - i), [x1, y1] = anchor(i), [x2, y2] = anchor(i + 1);
    const x = x1 + (x2 - x1) * f, y = y1 + (y2 - y1) * f;
    g.save(); g.shadowColor = '#ffffff'; g.shadowBlur = 26; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.restore();
  }

  // ----- the links between plates: named by what really joins the two; dots move by the lens -----
  const T = s.town, S = s.shop, tr = s.trip, kinds = {m: 'из модели', e: 'оценка', n: 'не открыто'};
  const bead = (i, f, color, r = 4.5, a = 1) => { const [x1, y1] = anchor(i), [x2, y2] = anchor(i + 1); g.globalAlpha = a; g.beginPath(); g.arc(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, r, 0, Math.PI * 2); g.fillStyle = color; g.fill(); g.globalAlpha = 1; };
  // `n` beads on link i; down: from the upper plate to the lower; up: the other way; they move with the clock `s.t`
  const flow = (i, n, down, color, a = 1) => { for (let b = 0; b < n; b++) { const f = ((s.t * 0.22 + b / n) % 1 + 1) % 1; bead(i, down ? f : 1 - f, color, 4.5, a); } };
  const lens = s.lens;
  if (lens === 'cargo') {
    if (S.order > 0) flow(2, 3, true, AMBER);                      // the kits ordered come down through the gate
    if (S.today > 0 || T.dockStock > 0) flow(2, 3, false, CYAN);    // the modules go up to the dock
    if (S.order > 0) flow(3, 2, true, AMBER);
    if (S.today > 0) flow(3, 2, false, CYAN);
  } else if (lens === 'money') {
    flow(0, 2, true, INK.ok, 0.4); flow(1, 2, true, INK.ok, 0.4);   // the governor's grant: the way is not opened, so it is faint
    if (T.budget > 0) flow(2, 3, true, INK.ok);                     // the district's money to the shop
  } else if (lens === 'people') {
    if (S.coming > 0) flow(2, Math.min(4, S.coming), true, '#d7e6ea');
  }
  const linkText = [
    [shipKm(s), lens === 'people' ? `рейсов ${tr.ship.trips} · ${tr.ship.run ? 'в пути' : tr.ship.at === 'city' ? 'ждёт в городе' : 'ждёт в столице'}` : lens === 'overview' ? `узел на краю города · ${shipS(s)}` : 'не открыто', lens === 'money' ? 'грант: путь не открыт' : '', lens === 'people' ? 'm' : lens === 'overview' ? 'e' : 'n'],
    [`трамвай ${fmt(s.road.tram)} км`, lens === 'people' ? `рейсов ${tr.tram.trips} · ${tr.tram.run ? 'в пути' : tr.tram.at === 'city' ? 'ждёт в городе' : 'ждёт на остановке'}` : lens === 'overview' ? `${fmt(tr.tram.T)} с в пути` : 'не открыто', lens === 'money' ? 'грант: путь не открыт' : '', lens === 'people' || lens === 'overview' ? 'm' : 'n'],
    ['ворота', lens === 'cargo' ? `сырьё ↓ ${fmt(S.order)} в сутки` : lens === 'money' ? 'грант цеху ↓' : lens === 'people' ? `идут к смене: ${S.coming}` : 'цех ↔ поселение', lens === 'cargo' ? `модули ↑ ${fmt(S.today)} сегодня` : '', 'm'],
    ['проходная', lens === 'cargo' ? 'комплекты ↓ модули ↑' : lens === 'people' ? `на смене ${S.onShift} из ${S.people}` : 'смена · станок', '', 'm'],
  ];
  linkText.forEach(([name, a, b, kind], i) => {
    const my = (cy(i) + cy(i + 1)) / 2, [x1] = anchor(i), [x2] = anchor(i + 1), mx = (x1 + x2) / 2, LXL = 966;
    g.strokeStyle = 'rgba(150,190,235,0.35)'; g.lineWidth = 1.2; if (g.setLineDash) g.setLineDash([4, 5]);
    g.beginPath(); g.moveTo(mx + 8, my); g.lineTo(LXL - 8, my); g.stroke(); if (g.setLineDash) g.setLineDash([]);
    let ty = my - 18;
    text(g, name, LXL, ty, 18, INK.text, {weight: 700});
    mark(g, LXL + tw(g, name, 18, 700) + 14, ty - 6, kind);   // how the link's own line is known
    for (const t of [a, b]) if (t) for (const l of lines(g, t, 184, 16, 2)) { ty += 19; text(g, l, LXL, ty, 16, /не открыт/.test(t) ? INK.dim : INK.calm); }
  });
  // the car runs between the upper plate (the city for the tram, the capital for the ship) and the lower one;
  // `back` is a run towards the lower plate; `frac` is how much of the run is done
  const rider = (i, car, atUpper, label) => {
    if (!car.run && lens !== 'people') return;
    const pos = car.run ? (car.back ? car.frac : 1 - car.frac) : atUpper ? 0 : 1;   // 0 at the upper plate, 1 at the lower
    const [x1, y1] = anchor(i), [x2, y2] = anchor(i + 1), x = x1 + (x2 - x1) * pos, y = y1 + (y2 - y1) * pos;
    if (car.run) { g.beginPath(); g.arc(x, y, 14 + 3 * Math.sin(s.t * 7), 0, Math.PI * 2); g.strokeStyle = AMBER; g.lineWidth = 2.5; g.stroke(); }
    rrect(g, x - 9, y - 6, 18, 12, 4); g.fillStyle = car.run ? AMBER : INK.calm; g.fill();
    if (car.run) text(g, `${label} в пути ${pc(car.frac)}`, x - 24, y + 6, 16, AMBER, {align: 'right', weight: 700});
  };
  rider(0, tr.ship, tr.ship.at === 'capital', 'корабль');
  rider(1, tr.tram, tr.tram.at === 'city', 'трамвай');
  text(g, 'планы на пластинах — схемы, не измерения', 312, 726, 16, INK.dim);

  // ----- the passport (right) -----
  const RX = 1160, RW = W - 24 - RX, P = passport(s, s.focus);
  box(g, RX, TOP, RW, BOT - TOP);
  text(g, 'ПАСПОРТ · В ФОКУСЕ', RX + 20, TOP + 28, 16, CYAN, {weight: 700});
  text(g, placeName(s, s.focus), RX + 20, TOP + 62, 30, INK.text, {weight: 700});
  lines(g, P.sub, RW - 40, 17, 1).forEach(l => text(g, l, RX + 20, TOP + 88, 17, INK.dim));
  let y = TOP + 116;
  const LIM = BOT - 12;
  // a section head: its name, a rule; the next line starts under it
  const head = (a, b) => { text(g, a, RX + 20, y, 16, INK.dim, {weight: 700}); if (b) text(g, b, RX + RW - 20, y, 16, INK.dim, {align: 'right'}); y += 7; g.fillStyle = 'rgba(150,190,235,0.22)'; g.fillRect(RX + 20, y, RW - 40, 1); y += 18; };
  const row = (t, x, size, col, o) => { if (y < LIM) text(g, t, x, y, size, col, o); y += 21; };
  head('ПОДПИСЬ', 'что видит этаж выше');
  for (const r of P.sign.slice(0, 4)) {
    rec(r);
    text(g, r.label, RX + 20, y, 17, INK.dim);
    mark(g, RX + RW - 26, y - 6, r.kind);
    text(g, r.text, RX + RW - 42, y, 19, r.kind === 'n' ? INK.dim : r.color || INK.text, {align: 'right', weight: 700});
    y += 25;
  }
  y += 10; head('ЧТО ВНУТРИ');
  for (const l of lines(g, P.inside, RW - 40, 17, 4)) row(l, RX + 20, 17, INK.text);
  y += 10; head('СВЯЗИ');
  const ll = P.links.flatMap(l => lines(g, l, RW - 40, 17, 2)).slice(0, 5);
  for (const l of ll) row(l, RX + 20, 17, INK.text);
  y += 10; head('КРАЙ ЗНАНИЯ', 'чего срез не знает');
  mark(g, RX + 28, y - 6, 'n');
  for (const l of lines(g, P.edge, RW - 74, 17, 3)) row(l, RX + 48, 17, INK.text);

  // ----- «Стоит взглянуть» -----
  const CYB = 750, CH = 92;
  text(g, 'Стоит', 30, CYB + 40, 24, INK.text, {weight: 700});
  text(g, 'взглянуть', 30, CYB + 68, 24, INK.text, {weight: 700});
  const cards = lookCards(s), CX0 = 190, CW = (W - 24 - CX0 - 2 * 14) / 3;
  cards.forEach((c, n) => {
    const x = CX0 + n * (CW + 14), col = SEV_COLOR[c.sev];
    const z = zone({x, y: CYB, w: CW, h: CH, look: c.rung, label: 'карточка: ' + c.title.toLowerCase()});
    box(g, x, CYB, CW, CH, {fill: hot(z) ? 'rgba(242,179,61,0.12)' : 'rgba(16,28,50,0.7)', line: hot(z) ? AMBER : col, r: 12, lw: c.sev === 'bad' ? 2.4 : 1.6});
    text(g, c.tag, x + 16, CYB + 26, 16, col, {weight: 700});
    text(g, c.title, x + 16, CYB + 52, 20, INK.text, {weight: 700});
    lines(g, c.body, CW - 32, 16, 2).forEach((l, j) => text(g, l, x + 16, CYB + 74 + j * 19, 16, INK.calm));
  });

  // ----- the footer: the legend and the hints -----
  g.fillStyle = 'rgba(150,190,235,0.18)'; g.fillRect(24, 852, W - 48, 1);
  let fx = 30;
  for (const [k, t] of [['m', 'из модели стенда'], ['e', 'оценка'], ['n', 'не открыто']]) {
    mark(g, fx + 6, 878, k); text(g, t, fx + 20, 884, 17, INK.calm); fx += 20 + tw(g, t, 17) + 26;
  }
  if (s.note) text(g, s.note, W - 30, 884, 17, AMBER, {align: 'right', weight: 600});
  else text(g, '↑↓ этаж · ←→ линза · Пробел: пройти срез · E или клик: выбрать · V свернуть', W - 30, 884, 17, INK.dim, {align: 'right'});
  return Z;
}
