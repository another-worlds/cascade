// The map of the strategic view («КАРТА»): a pure 2D painter, no three.js. The scene (`manager-scene.mjs`)
// builds a plain snapshot of the models each time it paints and gets back the zones of the screen the eyes can
// choose; this file draws and knows nothing else. It runs in Node under the stub canvas of `manager-check.mjs`
// and on any plain 1600 × 900 canvas.
//
// What it draws (Misha, 16.12.2026, by voice): by default the view IS a map, as in Stellaris or Civilization: a
// true top-down plan of the bench's one world that fills the screen, zoomable from the whole road (400 km) to a
// bench, with the infographics drawn ON it at the real places of things. Everything else (the passport of a
// place, the list «Стоит взглянуть», the lenses, the legend) is a drop-down or a window the player opens.
//
// The conventions of this file (its own, MAP-n; they are not rules of `docs/rules/`):
// - MAP-1, the truth of the numbers: every number on the map comes in `state`, read by the scene from the live
//   models (the shop, the district, the journey). The painter makes none up and does no arithmetic on the
//   game; it only formats, and writes each number it shows to `tools.shown` ({id, v}) so a check can set
//   them beside the model. Where the models know nothing (the city, the capital) the map says «не открыто».
// - MAP-2, how a number is known: ● the stand's model, ◌ an estimate (rounded, «≈»), ▫ not opened. Every
//   number in a badge and in the passport has its mark.
// - MAP-3, one orientation, the world's own: a TRUE top-down view, not mirrored. Up on the screen is +z (the
//   avenue runs +z from the works to the city, the capital is far along +z), right on the screen is −x.
//   screenX = W/2 − (x − cam.x)·k, screenY = H/2 − (z − cam.z)·k, k = H / cam.span.
// - MAP-4, windows are zones: a place, a preset, a lens, a card, a window's ✕ are zones this function returns
//   ({place}, {preset}, {lens}, {look}, {open}, {close}, {tab}); the scene moves the view and the windows.
//   Choosing the empty map ({map: true}) closes the windows. Nothing here changes the game.
// - MAP-5, nothing under 16 px on the 1600 × 900 canvas.
// - MAP-6, the level of detail goes by `span`, the height of the view in metres: a shop (≤ 80 m), the settlement
//   (≤ 2 km), the road to the city (≤ 60 km), the whole road to the capital. The footprints of the megacity are
//   drawn ONCE into cached offscreen canvases (`tools.makeCanvas`) and blitted; they are never looped per frame.
import { text, INK, setFont, TYPE, WIN as EW, win, tab } from './devices.mjs';

export const MAP_BG = '#070d17';          // the colour of the map; the scene's veil has the same, so side bars never show
export const PLACES = ['capital', 'city', 'town', 'shop', 'bench'];   // from the large to the small: the places a passport is written for
export const PRESETS = [['edge', 'Край'], ['capital', 'Столица'], ['city', 'Город'], ['town', 'Поселение'], ['shop', 'Цех']];
export const SPAN_MIN = 12, SPAN_MAX = 520000;   // the height of the view, m: a bench to the whole road
export const LENSES = ['overview', 'cargo', 'money', 'people'];
export const LENS_NAME = {overview: 'Обзор', cargo: 'Грузы', money: 'Деньги', people: 'Люди'};
const LENS_HINT = {overview: 'одно число на место: чем оно живёт сейчас', cargo: 'сырьё идёт вниз, модули идут вверх',
  money: 'бюджет и грант идут вниз', people: 'смена, трамвай и корабль возят людей'};
const LEVEL = {capital: 'СТОЛИЦА', city: 'ГОРОД', town: 'ПОСЕЛЕНИЕ', shop: 'ЦЕХ', bench: 'РАБОЧЕЕ МЕСТО'};
const SHORT = {capital: 'Столица', city: 'Город', town: 'Поселение', shop: 'Цех'};
const BNAME = {works: 'Сборочный завод', pool: 'Биржа труда', hall: 'Мэрия', homeW1: 'Жилой блок 1', homeW2: 'Жилой блок 2', homeE: 'Жилой блок 3', home4: 'Жилой блок 4', clinic: 'Медпункт', dock: 'Док', shuttle: 'Цех челноков', school: 'Учебный центр', market: 'Торговый ряд', hulls: 'Цех корпусов'};
const HERE = ['capital', 'capital', 'city', 'town', 'shop'];   // the place a preset looks at
let CYAN = '#4fd6ff', AMBER = INK.attention, LINE = 'rgba(150,190,235,0.30)', PANEL = 'rgba(16,28,50,0.62)', WIN = 'rgba(11,20,36,0.94)';
// the other type of the panels (?ui=eve, a proposal): colder and greyer glass, square thin frames
let themed = 'plain';
function retheme() {
  if (themed === TYPE.name) return;
  themed = TYPE.name;
  if (TYPE.name === 'eve') { CYAN = '#9fd0e2'; AMBER = INK.attention; LINE = 'rgba(205,220,228,0.26)'; PANEL = 'rgba(12,16,20,0.70)'; WIN = 'rgba(10,13,16,0.95)'; }
}

// numbers as the interface writes them: 6 000, −120
export function fmt(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const s = String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '−' : '') + s;
}
export const pc = x => Math.round(x * 100) + ' %';
const comma = x => String(x).replace('.', ',');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 1 up to `a`, 0 from `b`, between them by the logarithm
const fade = (v, a, b) => v <= a ? 1 : v >= b ? 0 : 1 - Math.log(v / a) / Math.log(b / a);

function tw(g, s, size, weight = 500) {
  setFont(g, weight, size, s);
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
  g.quadraticCurveTo(x, y + h, x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}
function box(g, x, y, w, h, o = {}) {
  const sq = TYPE.name === 'eve';
  rrect(g, x, y, w, h, sq ? Math.min(2, o.r ?? 14) : o.r ?? 14);
  g.fillStyle = o.fill ?? PANEL; g.fill();
  g.strokeStyle = o.line ?? LINE; g.lineWidth = sq ? Math.min(1.2, o.lw ?? 1.5) : o.lw ?? 1.5; g.stroke();
  if (sq && o.bar) { g.fillStyle = o.bar; g.fillRect(x, y, 3, h); }   // (the other type: a lit bar on the left of a button)
}
// the mark of how a number is known (MAP-2): ● model, ◌ estimate, ▫ not opened
function mark(g, x, y, kind) {
  g.lineWidth = 2;
  if (kind === 'm') { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fillStyle = INK.ok; g.fill(); }
  else if (kind === 'e') { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.strokeStyle = AMBER; g.stroke(); }
  else { g.strokeStyle = INK.dim; g.strokeRect(x - 4.5, y - 4.5, 9, 9); }
}
// a colour from the fatigue of a person: calm cyan, amber, red
function fatigueColor(f) {
  const a = [79, 214, 255], b = [242, 179, 61], c = [255, 90, 74], t = clamp(f, 0, 1), [p, q, u] = t < 0.5 ? [a, b, t * 2] : [b, c, (t - 0.5) * 2];
  return `rgb(${[0, 1, 2].map(i => Math.round(p[i] + (q[i] - p[i]) * u)).join(',')})`;
}

// ---------- what the passport and the badges say about each place ----------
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
const shipKm = s => s.road.ship == null ? 'корабль не летит' : `корабль ≈ ${fmt(s.road.ship)} км`;
const shipS = s => s.road.ship == null ? 'копии столицы в сборке нет' : `${fmt(s.trip.ship.T)} с`;

// the one live number on a badge for the lens in force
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
    sign: [na('что видит этаж выше'), it('city.km', 'до поселения', s.road.tram, {unit: 'км'}), it('tram.T', 'трамвай в пути', tr.tram.T, {unit: 'с'})],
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

// «Стоит взглянуть»: up to three cards from the live state, the sharpest first, the place in view before the rest.
// `at` is where the pin «!» stands on the map; `place` is the passport the card opens.
function lookCards(s, here) {
  const T = s.town, S = s.shop, tr = s.trip, G = T.goal, out = [];
  const add = (sev, tag, title, body, place, at) => out.push({sev, tag, title, body, place, at});
  const town = s.post === 'mayor' || s.post === 'deputy';   // (the deputy of the story of the bench holds the cards of the nodes)
  if (s.decisions > 0) add('warn', town ? 'РЕШЕНИЕ · ПОСЕЛЕНИЕ' : 'РЕШЕНИЕ · ЦЕХ', 'Ждёт решения', `карточек в стопке: ${s.decisions}`, town ? 'town' : 'shop', town ? 'hall' : 'office');
  if (S.goal.state === 'open' && S.lastGood != null && S.lastGood < S.goal.target)
    add('bad', 'РАСХОДИТСЯ · ЦЕХ', 'Цель и темп не сходятся', `цель ${fmt(S.goal.target)} в сутки к ${S.goal.byDay}-му дню, вчера ${fmt(S.lastGood)} (${fmt(S.lastGood - S.goal.target)})`, 'shop', 'floor');
  if (T.goal.state === 'open' && T.shipped != null && T.shipped < T.goal.target)
    add('bad', 'РАСХОДИТСЯ · ПОСЕЛЕНИЕ', 'Док вывозит меньше цели флоту', `цель ${fmt(T.goal.target)}, вчера вывезено ${fmt(T.shipped)} (${fmt(T.shipped - T.goal.target)})`, 'town', 'dock');
  if (T.dockStock >= 6)
    add('warn', 'ДОК · У ПРЕДЕЛА', 'Модули лежат у ворот цеха', `лежит ${fmt(T.dockStock)}, док вывозит ${fmt(T.dockCap)} в сутки, бригад ${T.crews}`, 'town', 'dock');
  if (S.fund < 0) add('bad', 'ДЕНЬГИ · ЦЕХ', 'Фонд цеха ниже нуля', `${fmt(S.fund)} кр: заказ сырья и зарплаты идут в долг`, 'shop', 'office');
  if (T.budget < 0) add('bad', 'ДЕНЬГИ · ПОСЕЛЕНИЕ', 'Бюджет поселения ниже нуля', `${fmt(T.budget)} кр`, 'town', 'hall');
  if (S.fatigue > 0.5) add('warn', 'ЛЮДИ · ЦЕХ', 'Люди выдохлись', `усталость ${pc(S.fatigue)}, травм ${S.injuries}, в медпункте ${T.sick}`, 'shop', 'floor');
  if (S.stock < S.order && S.order > 0) add('warn', 'ГРУЗЫ · ЦЕХ', 'Склад меньше суточного заказа', `на складе ${fmt(S.stock)}, заказ ${fmt(S.order)} в сутки`, 'shop', 'store');
  if (S.goal.state === 'done' || S.goal.state === 'failed')
    add(S.goal.state === 'done' ? 'ok' : 'warn', 'ЦЕЛЬ · ЦЕХ', S.goal.state === 'done' ? 'Цель цеха выполнена' : 'Срок цели цеха вышел', 'новую цель с новым бюджетом можно запросить у мэра', 'shop', 'office');
  if (tr.tram.run) add('info', 'В ПУТИ · ТРАМВАЙ', 'Трамвай идёт', `${tr.tram.back ? 'в поселение' : 'в город'}, пройдено ${pc(tr.tram.frac)}`, 'city', 'tram');
  if (tr.ship.run) add('info', 'В ПУТИ · КОРАБЛЬ', 'Корабль идёт', `${tr.ship.back ? 'в город' : 'в столицу'}, пройдено ${pc(tr.ship.frac)}`, 'capital', 'shuttle');
  add('edge', 'КРАЙ ЗНАНИЯ · СТОЛИЦА', 'О жизни столицы ничего не открыто', s.cap ? `известны её вид (копия города Лёши), дорога (${shipKm(s)}, ${shipS(s)}) и цель: ${goalText(G)}` : `копии столицы в сборке нет; цель: ${goalText(G)}`, 'capital', 'port');
  add('edge', 'КРАЙ ЗНАНИЯ · ГОРОД', 'О городе известна только дорога', `${fmt(s.road.tram)} км трамваем до узла; жители и рынок не открыты`, 'city', 'hub');
  const rank = {bad: 0, warn: 1, ok: 2, info: 3, edge: 4};
  return out.map((c, i) => ({...c, i})).sort((a, b) => rank[a.sev] - rank[b.sev] || (a.place === here ? -1 : 0) - (b.place === here ? -1 : 0) || a.i - b.i).slice(0, 3);
}
const SEV_COLOR = {bad: INK.danger, warn: AMBER, ok: INK.ok, info: CYAN, edge: INK.dim};

// ---------- the footprints of the megacity: drawn once into offscreen canvases ----------
// `foot` comes from the scene: {r: Float32Array of [x, z, w, d, top] per body, sorted by top, n, x1, x2, z1, z2, t0, t1} in the
// bench's metres. Two images: the whole city, and a patch round the apron. The image is already in the screen's
// orientation (right is −x, down is −z), so a blit needs no flip.
const FOOT_COL = Array.from({length: 12}, (_, i) => {
  const u = i / 11, a = [34, 62, 112], b = [168, 218, 250];
  return `rgba(${a.map((v, j) => Math.round(v + (b[j] - v) * u)).join(',')},${(0.82 + 0.16 * u).toFixed(2)})`;
});
const FOOT_CACHE = new WeakMap();
function raster(f, mk, x1, x2, z1, z2, maxPx) {
  const sc = maxPx / Math.max(x2 - x1, z2 - z1), w = Math.max(1, Math.ceil((x2 - x1) * sc)), h = Math.max(1, Math.ceil((z2 - z1) * sc));
  const cv = mk(w, h), q = cv.getContext('2d');
  let last = -1;
  const span = Math.max(1e-9, f.t1 - f.t0);
  for (let i = 0; i < f.n; i++) {
    const o = i * 5, cx = f.r[o], cz = f.r[o + 1], bw = f.r[o + 2], bd = f.r[o + 3];
    if (cx + bw / 2 < x1 || cx - bw / 2 > x2 || cz + bd / 2 < z1 || cz - bd / 2 > z2) continue;
    const b = clamp(Math.floor((f.r[o + 4] - f.t0) / span * FOOT_COL.length), 0, FOOT_COL.length - 1);
    if (b !== last) { q.fillStyle = FOOT_COL[b]; last = b; }
    q.fillRect((x2 - cx - bw / 2) * sc, (z2 - cz - bd / 2) * sc, Math.max(bw * sc, 1), Math.max(bd * sc, 1));
  }
  return {cv, x1, x2, z1, z2, w, h};
}
function footImages(f, mk, apron) {
  let c = FOOT_CACHE.get(f);
  if (c || !mk) return c || null;
  c = {over: raster(f, mk, f.x1, f.x2, f.z1, f.z2, 2048), patch: null};
  if (apron) {
    const cx = (apron.x1 + apron.x2) / 2, cz = (apron.z1 + apron.z2) / 2, R = 1200;
    c.patch = raster(f, mk, cx - R, cx + R, cz - R, cz + R, 2048);
  }
  FOOT_CACHE.set(f, c);
  return c;
}

// ---------- the painter ----------
export function paintMap(g, W, H, s, tools = {}) {
  retheme();
  const sq = TYPE.name === 'eve';   // the other type (?ui=eve)
  const shown = tools.shown, marks = tools.marks, mkCanvas = tools.makeCanvas;
  const rec = item => { if (shown && item && item.id && item.v != null) shown.push({id: item.id, v: item.v}); };
  const markAt = (id, x, y) => { if (marks) marks.push({id, x, y}); };
  const hot = z => s.hover && s.hover.label === z.label;
  const cam = s.cam, span = cam.span, k = H / span, W0 = s.world, live = s.live;
  const X = x => W / 2 - (x - cam.x) * k, Y = z => H / 2 - (z - cam.z) * k;
  const near = (sx, sy, pad = 40) => sx > -pad && sx < W + pad && sy > -pad && sy < H + pad;
  // a world rectangle on the screen
  const wr = (x1, x2, z1, z2) => ({x: X(x2), y: Y(z2), w: (x2 - x1) * k, h: (z2 - z1) * k});
  const seen = r => r.x < W && r.x + r.w > 0 && r.y < H && r.y + r.h > 0;
  const zones = {win: [], bar: [], strip: [], chip: [], pill: [], place: []};
  const open = s.win.open, passPlace = s.win.place;
  const presetNear = (() => {   // the preset the view sits on, if any: the lit one of the strip
    let best = -1, bd = 1e9;
    s.presets.forEach((p, i) => { const d = Math.abs(Math.log(span / p.span)), off = Math.hypot(cam.x - p.x, cam.z - p.z) / Math.max(span, p.span); if (d < 0.45 && off < 0.6 && d < bd) { best = i; bd = d; } });
    return best;
  })();
  const here = passPlace || HERE[presetNear >= 0 ? presetNear : (() => { let b = 0, bd = 1e9; s.presets.forEach((p, i) => { const d = Math.abs(Math.log(span / p.span)); if (d < bd) { b = i; bd = d; } }); return b; })()];
  const cards = lookCards(s, here);
  const urgent = cards.filter(c => c.sev === 'bad' || c.sev === 'warn' || c.sev === 'ok').length;

  g.fillStyle = MAP_BG; g.fillRect(0, 0, W, H);

  // ===== the geometry of the windows, first: the labels keep clear of them =====
  const BAR = 66;
  const PW = {x: W - 24 - 380, y: BAR + 12, w: 380, h: H - BAR - 12 - 46};
  const stripY = Math.round((H - (5 * 54 + 4 * 8)) / 2) + 14, stripX = 12, stripW = 126;
  const chipY = H - 76, chipH = 44, lookLabel = `Стоит взглянуть · ${urgent}`;
  const lookW = tw(g, lookLabel, 19, 700) + 40, lookX = 250, legX = lookX + lookW + 12;
  const winRects = [];
  if (passPlace) winRects.push(PW);
  // the lens button of the bar
  let tx = Math.max(262, 24 + tw(g, 'КАСКАД · КАРТА', 24, 700) + 28);   // after the title (a spaced type is wider)
  const tabBoxes = s.tabs.map(t => { const w = tw(g, t.t, 20, 600) + 32, r = {x: tx, y: 12, w, h: 42, t}; tx += w + 8; return r; });
  const lensBtn = {x: tx + 12, y: 12, w: tw(g, `Линза: ${LENS_NAME[s.lens]} ▾`, 20, 600) + 36, h: 42};
  const LM = {x: lensBtn.x, y: BAR + 4, w: 420, h: 50 + 4 * 64 + 8};
  const LK = {x: lookX, w: 520, h: 52 + cards.length * 102 + 6}; LK.y = chipY - 8 - LK.h;
  const LG = {x: lookX, w: 640, h: 456}; LG.y = chipY - 8 - LG.h;
  if (open === 'lens') winRects.push(LM); if (open === 'look') winRects.push(LK); if (open === 'legend') winRects.push(LG);
  const obstacles = [{x: 0, y: 0, w: W, h: BAR + 6}, {x: 0, y: stripY - 44, w: stripX + stripW + 8, h: 5 * 62 + 52}, {x: 236, y: chipY - 4, w: lookW + 12 + 60, h: chipH + 8},
    {x: 0, y: H - 64, w: 236, h: 64}, {x: W - 960, y: H - 36, w: 940, h: 34}, ...winRects.map(r => ({x: r.x - 6, y: r.y - 6, w: r.w + 12, h: r.h + 12}))];

  // ===== the labels and badges are placed after the map is drawn: the sharpest first, none over another =====
  const items = [];
  const label = (str, cx, cy, size, color, pri, o = {}) => {   // a small tag centred on a point; `cands` lists other places to try
    const w = tw(g, str, size, o.weight ?? 600) + 14, h = size + 9;
    const cands = (o.cands || [[0, 0]]).map(([dx, dy]) => [cx + dx - w / 2, cy + dy - h / 2]);
    items.push({pri, w, h, cands, draw: (x, y) => {
      if (o.bg !== false) { rrect(g, x, y, w, h, 7); g.fillStyle = 'rgba(7,13,23,0.74)'; g.fill(); }
      text(g, str, x + w / 2, y + h / 2 + size * 0.36, size, color, {align: 'center', weight: o.weight ?? 600});
    }});
  };
  const around = (rw, rh, gap = 6) => [[0, -(rh / 2 + gap)], [0, rh / 2 + gap], [rw / 2 + gap, 0], [-(rw / 2 + gap), 0]];   // offsets of a tag round an object of a size

  // ===== the grid and the scale =====
  {
    const steps = [10, 100, 1000, 10000, 100000], step = steps.find(v => v * k >= 64) ?? 100000;
    const x0 = cam.x - W / 2 / k, x1 = cam.x + W / 2 / k, z0 = cam.z - H / 2 / k, z1 = cam.z + H / 2 / k;
    const draw = (st, color, lw) => {
      g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
      for (let x = Math.ceil(x0 / st) * st; x <= x1; x += st) { const sx = Math.round(X(x)) + 0.5; g.moveTo(sx, 0); g.lineTo(sx, H); }
      for (let z = Math.ceil(z0 / st) * st; z <= z1; z += st) { const sy = Math.round(Y(z)) + 0.5; g.moveTo(0, sy); g.lineTo(W, sy); }
      g.stroke();
    };
    if (step / 10 * k >= 14 && step <= 100) draw(step / 10, 'rgba(120,160,215,0.045)', 1);
    draw(step, 'rgba(120,160,215,0.11)', 1);
  }

  // ===== the capital: footprints of the megacity, the apron, the way of the ship =====
  const C = s.cap, foot = C && C.foot;
  if (foot) {
    const im = footImages(foot, mkCanvas, C.apronRect);
    const blit = img => {
      const dx = X(img.x2), dy = Y(img.z2), dw = (img.x2 - img.x1) * k, dh = (img.z2 - img.z1) * k;
      const vx0 = Math.max(dx, 0), vy0 = Math.max(dy, 0), vx1 = Math.min(dx + dw, W), vy1 = Math.min(dy + dh, H);
      if (vx1 <= vx0 || vy1 <= vy0 || dw <= 0 || dh <= 0) return;
      g.imageSmoothingEnabled = dw < img.w * 1.2;
      g.drawImage(img.cv, (vx0 - dx) / dw * img.w, (vy0 - dy) / dh * img.h, (vx1 - vx0) / dw * img.w, (vy1 - vy0) / dh * img.h, vx0, vy0, vx1 - vx0, vy1 - vy0);
    };
    const fr = wr(foot.x1, foot.x2, foot.z1, foot.z2);
    if (seen(fr)) {
      g.fillStyle = 'rgba(70,110,170,0.07)'; g.fillRect(fr.x, fr.y, fr.w, fr.h);
      if (im) { blit(im.over); if (im.patch && span < 6000) blit(im.patch); }
      else { g.strokeStyle = LINE; g.lineWidth = 2; g.strokeRect(fr.x, fr.y, fr.w, fr.h); }
    }
  }
  // the way of the ship in the plan: up from the hub, the dash over the city, the run to the apron
  if (C && C.path && C.path.length > 1) {
    g.strokeStyle = 'rgba(79,214,255,0.75)'; g.lineWidth = 2.2; if (g.setLineDash) g.setLineDash([12, 9]);
    g.beginPath(); C.path.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))); g.stroke(); if (g.setLineDash) g.setLineDash([]);
  }
  if (C && C.apronRect) {   // the apron of Hangar Т-3 and the berth of the ship
    const a = C.apronRect, r = wr(a.x1, a.x2, a.z1, a.z2), px = X(C.port.x), py = Y(C.port.z);
    if (seen(r) || near(px, py, 80)) {
      g.fillStyle = 'rgba(242,179,61,0.16)'; g.strokeStyle = AMBER; g.lineWidth = 2;
      const rw = Math.max(r.w, 10), rh = Math.max(r.h, 10), rx = r.x + r.w / 2 - rw / 2, ry = r.y + r.h / 2 - rh / 2;
      g.fillRect(rx, ry, rw, rh); g.strokeRect(rx, ry, rw, rh);
      g.beginPath(); g.arc(px, py, 5, 0, Math.PI * 2); g.fillStyle = AMBER; g.fill();
      markAt('port', px, py);
      label(C.apron, px, py, 18, AMBER, 76, {cands: [[0, -24], [0, 24], [150, 0], [-150, 0]]});
    }
  }
  // without the copy the ship does not fly: the place of the capital is known, what is in it is not
  if (!C) {
    const cp = W0.capital, px = X(cp.x), py = Y(cp.z);
    if (near(px, py, 60)) {
      g.strokeStyle = INK.dim; g.lineWidth = 2; if (g.setLineDash) g.setLineDash([8, 7]); g.beginPath(); g.arc(px, py, 16, 0, Math.PI * 2); g.stroke(); if (g.setLineDash) g.setLineDash([]);
      label(`${shipKm(s)} · ${shipS(s)}`, px, py, 18, INK.text, 97, {cands: [[0, 40], [0, -40], [0, 90], [0, 140]]});
    }
  }

  // ===== the road from the settlement to the city: the avenue, the tram line, the hub, the city that is not built =====
  const T = W0.tram, HUB = W0.hub;
  {
    const ax = wr(-14, 14, W0.avenue.z1, HUB.z1);   // the avenue
    if (seen(ax)) { const w = Math.max(ax.w, 3); g.fillStyle = 'rgba(95,115,150,0.22)'; g.fillRect(ax.x + ax.w / 2 - w / 2, ax.y, w, ax.h); }
    // the tram line between the two stops
    const ty1 = Y(T.town), ty2 = Y(T.city), tx0 = X(T.x);
    g.strokeStyle = 'rgba(190,215,245,0.65)'; g.lineWidth = Math.max(2, 1.6 * k); g.beginPath(); g.moveTo(tx0, ty1); g.lineTo(tx0, ty2); g.stroke();
    // its label on the visible part of the line, with the length the scene measured
    const lo = Math.max(Math.min(ty1, ty2), 110), hi = Math.min(Math.max(ty1, ty2), H - 110);
    if (hi > lo) { rec({id: 'road.tram', v: s.road.tram}); label(`трамвай ${fmt(s.road.tram)} км`, clamp(tx0 + 76, 160, W - 400), (lo + hi) / 2, 17, INK.calm, 66, {cands: [[0, 0], [-170, 0], [0, -80], [0, 80]]}); }
    if (C && C.path && C.path.length > 1) {
      const a = C.path[0], b = C.path[C.path.length - 1], ya = Y(a.z), yb = Y(b.z), xa = X(a.x), xb = X(b.x);
      const t0 = clamp((110 - ya) / (yb - ya || 1), 0, 1), t1 = clamp((H - 110 - ya) / (yb - ya || 1), 0, 1), tm = (Math.min(t0, t1) + Math.max(t0, t1)) / 2;
      if (Math.abs(t1 - t0) > 0.02) { rec({id: 'road.ship', v: s.road.ship}); label(shipKm(s), clamp(xa + (xb - xa) * tm + 90, 160, W - 400), ya + (yb - ya) * tm, 17, CYAN, 66, {cands: [[0, 0], [-180, 0], [0, -70], [0, 70]]}); }
    } else if (!C && span < 40000) {   // at the hub: the ship stays
      const px = X(HUB.pad.x), py = Y(HUB.pad.z);
      if (near(px, py, 60)) label(`${shipKm(s)} · ${shipS(s)}`, px, py, 17, INK.dim, 66, {cands: [[0, -70], [0, 70], [230, 0]]});
    }
    // the stops
    for (const [z, nm] of [[T.town, 'остановка · поселение'], [T.city, 'остановка · город']]) {
      const r = wr(T.x + 1.6, T.x + 3.6, z - 12, z + 12);
      if (seen(r)) { g.fillStyle = 'rgba(190,215,245,0.22)'; g.fillRect(r.x, r.y, Math.max(r.w, 4), Math.max(r.h, 4)); }
      if (span < 3000) label(nm, X(T.x + 2.6) - 120, Y(z), 16, INK.dim, 38, {cands: [[0, 0], [0, -26], [0, 26]]});
    }
    // the hub: the plaza, the hall of the hub that closes the square, the pad of the ship; the city behind is not built
    const hr = wr(HUB.x1, HUB.x2, HUB.z1, HUB.z2), hall = wr(HUB.x1, HUB.x2, HUB.z2, HUB.z2 + 40);
    const city = W0.city;   // the hatched area: the city at the settlement, not built beyond the hub
    const cr = wr(city.x1, city.x2, city.z1, city.z2);
    if (seen(cr)) {
      const x0 = Math.max(cr.x, 0), y0 = Math.max(cr.y, 0), x1 = Math.min(cr.x + cr.w, W), y1 = Math.min(cr.y + cr.h, H);
      g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      g.fillStyle = 'rgba(120,150,200,0.05)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      g.strokeStyle = 'rgba(150,190,235,0.17)'; g.lineWidth = 2; g.beginPath();
      const gap = 22;
      for (let d = Math.floor((x0 + y0) / gap) * gap; d < x1 + y1; d += gap) { g.moveTo(d - y0, y0); g.lineTo(d - y1, y1); }
      g.stroke(); g.restore();
      g.strokeStyle = 'rgba(150,190,235,0.3)'; g.lineWidth = 1.5; if (g.setLineDash) g.setLineDash([10, 8]); g.strokeRect(cr.x, cr.y, cr.w, cr.h); if (g.setLineDash) g.setLineDash([]);
      if (span < 60000) label('город у поселения · дальше узла не построен', clamp(cr.x + cr.w / 2, 420, W - 420), clamp(cr.y + cr.h / 2, 150, H - 150), 18, INK.dim, 52, {cands: [[0, 0], [0, 60], [0, -60]]});
    }
    if (seen(hr) || near(X(HUB.pad.x), Y(HUB.pad.z), 60)) {
      g.fillStyle = 'rgba(95,115,150,0.18)'; g.fillRect(hr.x, hr.y, Math.max(hr.w, 5), Math.max(hr.h, 5));
      g.fillStyle = 'rgba(79,214,255,0.24)'; g.fillRect(hall.x, hall.y, Math.max(hall.w, 5), Math.max(hall.h, 5));
      g.strokeStyle = CYAN; g.lineWidth = 2; g.strokeRect(hr.x, hr.y, Math.max(hr.w, 5), Math.max(hr.h + hall.h, 5));
      const p = HUB.pad, pr = wr(p.x - 15, p.x + 15, p.z - 15, p.z + 15);
      g.strokeStyle = AMBER; g.lineWidth = 2; g.strokeRect(pr.x, pr.y, Math.max(pr.w, 4), Math.max(pr.h, 4));
      if (span < 60000) label('Пересадочный узел', X(HUB.x1 / 2 + HUB.x2 / 2), Y(HUB.z2 + 40) - 4, 18, INK.text, 74, {cands: [[0, -30], [0, 30], [150, 0], [-150, 0]]});
      if (span < 1200) label('посадка корабля', X(p.x), Y(p.z), 16, AMBER, 40, {cands: [[0, 0], [0, 34]]});
      markAt('hub', X(HUB.x1 / 2 + HUB.x2 / 2), Y(HUB.z1 / 2 + HUB.z2 / 2));
    }
  }

  // ===== the settlement =====
  const sA = fade(span, 4000, 40000);   // its details fade out; the cluster mark takes over
  const E = W0.edge;
  {
    const ed = wr(E.x1, E.x2, E.z1, E.z2);
    if (seen(ed) && span < 30000) {   // the edge of the bench: a fence with a gate for the road
      g.strokeStyle = 'rgba(150,190,235,0.28)'; g.lineWidth = 1.5; if (g.setLineDash) g.setLineDash([9, 7]);
      g.beginPath(); g.moveTo(ed.x, ed.y + ed.h); g.lineTo(ed.x, ed.y); g.lineTo(X(14), ed.y); g.moveTo(X(-14), ed.y); g.lineTo(ed.x + ed.w, ed.y); g.lineTo(ed.x + ed.w, ed.y + ed.h); g.stroke(); if (g.setLineDash) g.setLineDash([]);
    }
    const pl = wr(W0.plaza.x1, W0.plaza.x2, W0.plaza.z1, W0.plaza.z2);
    if (seen(pl)) { g.fillStyle = 'rgba(95,115,150,0.16)'; g.fillRect(pl.x, pl.y, pl.w, pl.h); if (span < 1500) label('площадь завода', X(-50), Y(26), 16, INK.dim, 30, {cands: [[0, 0], [0, -30]]}); }
    // line 1 of the settlement: two tracks down the middle of the avenue and its six stops
    const ln = W0.line;
    if (span < 2500) {
      g.strokeStyle = 'rgba(190,215,245,0.4)'; g.lineWidth = Math.max(1.2, 1.1 * k);
      for (const x of [ln.xs, ln.xn]) { g.beginPath(); g.moveTo(X(x), Y(ln.stops[0].z - 12)); g.lineTo(X(x), Y(ln.stops.at(-1).z + 12)); g.stroke(); }
      for (const st of ln.stops) {
        const r = wr(ln.xs - 2.6, ln.xn + 2.6, st.z - 1.2, st.z + 1.2);
        if (seen(r)) { g.fillStyle = 'rgba(190,215,245,0.34)'; g.fillRect(r.x, r.y, Math.max(r.w, 7), Math.max(r.h, 3)); }
        if (span < 700) label(span < 320 ? 'ост. ' + st.name : st.short, X(ln.xn + 3) - (span < 320 ? 110 : 60), Y(st.z), 16, INK.dim, 33, {cands: [[0, 0], [0, 22], [0, -22]]});
      }
    }
    // the shuttle works: the hull on the slip in the hall, by the modules already in it; the finished shuttles on the pad
    if (W0.pad && span < 2500) {
      const r = wr(W0.pad.x1, W0.pad.x2, W0.pad.z1, W0.pad.z2), pd = live.pad;
      if (seen(r) && sA > 0.02) {
        g.globalAlpha = sA; g.strokeStyle = 'rgba(79,214,255,0.5)'; g.lineWidth = 1.4; if (g.setLineDash) g.setLineDash([6, 5]); g.strokeRect(r.x, r.y, Math.max(r.w, 4), Math.max(r.h, 4)); if (g.setLineDash) g.setLineDash([]);
        // the hull in work fills from the tail (the south end of the slip) to the nose as its modules are fitted
        const f = Math.max(0, Math.min(1, pd.inHull / pd.per)), sl = W0.slip && wr(W0.slip.x1, W0.slip.x2, W0.slip.z1, W0.slip.z2);
        if (sl) { const sw = Math.max(sl.w, 3), sh = Math.max(sl.h, 6); g.fillStyle = 'rgba(79,214,255,0.10)'; g.fillRect(sl.x, sl.y, sw, sh); g.fillStyle = pd.crews ? 'rgba(79,214,255,0.6)' : 'rgba(150,175,215,0.4)'; g.fillRect(sl.x, sl.y, sw, sh * f); }
        g.globalAlpha = 1;
        if (span < 900) label(pd.crews ? `челнок: ${pd.inHull} из ${pd.per} мод.${pd.ready ? ` · готовых ${pd.ready}` : ''}${pd.back ? ` · возврат ${pd.back}` : ''}` : 'стапель: бригад нет', r.x + r.w / 2, r.y + r.h * 0.82, 16, pd.crews ? CYAN : INK.dim, 50, {cands: [[0, 0], [0, 22]]});
      }
    }
    // the buildings by their footprints
    const COL = {works: [CYAN, 'rgba(79,214,255,0.14)'], hall: [AMBER, 'rgba(242,179,61,0.18)'], dock: ['rgba(79,214,255,0.7)', 'rgba(79,214,255,0.08)'], pool: ['rgba(190,215,245,0.7)', 'rgba(150,190,235,0.10)'],
      clinic: [INK.ok, 'rgba(111,224,138,0.10)'], home: ['rgba(150,175,215,0.7)', 'rgba(110,140,200,0.10)'],
      shuttle: ['rgba(79,214,255,0.85)', 'rgba(79,214,255,0.10)'], school: ['rgba(190,215,245,0.7)', 'rgba(150,190,235,0.10)'], market: ['rgba(242,179,61,0.6)', 'rgba(242,179,61,0.07)'],
      hulls: ['rgba(79,214,255,0.85)', 'rgba(79,214,255,0.10)']};
    // the hull shop: the track of its trains beyond the fence and its yard of metal by the east wall
    if (W0.rail && span < 2500 && sA > 0.02) {
      const x = X(W0.rail.x);
      g.globalAlpha = sA; g.strokeStyle = 'rgba(190,215,245,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, Y(W0.rail.z1)); g.lineTo(x, Y(W0.rail.z2)); g.stroke();
      if (span < 900) for (let z = Math.ceil(W0.rail.z1 / 20) * 20; z <= W0.rail.z2; z += 20) { const y = Y(z); if (y < -8 || y > H + 8) continue; g.fillStyle = 'rgba(190,215,245,0.4)'; g.fillRect(x - 4, y - 0.75, 8, 1.5); }
      const m = wr(W0.metal.x1, W0.metal.x2, W0.metal.z1, W0.metal.z2);
      if (seen(m)) { g.strokeStyle = 'rgba(190,215,245,0.5)'; g.lineWidth = 1.2; if (g.setLineDash) g.setLineDash([4, 4]); g.strokeRect(m.x, m.y, Math.max(m.w, 3), Math.max(m.h, 4)); if (g.setLineDash) g.setLineDash([]); }
      g.globalAlpha = 1;
    }
    for (const b of W0.blds) {
      const r = wr(b.x1, b.x2, b.z1, b.z2); if (!seen(r) || sA <= 0.02) continue;
      const kind = b.id.startsWith('home') ? 'home' : b.id, [line, fill] = COL[kind], w = Math.max(r.w, 4), h = Math.max(r.h, 4);
      g.globalAlpha = sA; g.fillStyle = fill; g.fillRect(r.x, r.y, w, h); g.strokeStyle = line; g.lineWidth = kind === 'works' || kind === 'hall' ? 2.4 : 1.8; g.strokeRect(r.x, r.y, w, h);
      g.globalAlpha = 1;
      // the small houses of the town get a short name while the whole settlement is on the screen, and room above and below
      const small = b.id === 'school' || b.id === 'market' || b.id === 'hulls', nm = small && span > 250 ? {school: 'Уч. центр', market: 'Торг. ряд', hulls: 'Корпуса'}[b.id] : BNAME[b.id];
      if (span <= 2500 && !(b.id === 'works' && span < 150)) label(nm, r.x + w / 2, r.y + h / 2, 18, kind === 'hall' ? AMBER : INK.text, kind === 'works' || kind === 'hall' || kind === 'dock' ? 72 : small || b.id === 'shuttle' ? 62 : 60,
        {cands: [[0, 0], ...around(w, h, small ? 16 : 4)]});
    }
    // The flats of the three posts in block 4 (Миша, 17.12.2026: «чтобы было видно, где какая квартира … на карте не видно»). They
    // lie one over another, floors 2, 3 and 4: one list beside the house, the top floor on top, a dot where each one is and a thread to
    // the house; yours in amber, «ваша». The list moves as one piece (right, left, below or above the house), so its rows never part.
    // Close in, the plan of each flat is drawn in the house: yours solid, the others dashed.
    const home = W0.blds.find(b => b.id === 'home4'), FL = W0.flats || [];
    if (home && FL.length && span <= 2500 && sA > 0.02) {
      const hr = wr(home.x1, home.x2, home.z1, home.z2);
      if (seen(hr)) {
        const short = w => w === 'мэр поселения' ? 'мэр' : w, mine = FL.find(f => f.key === s.post);
        const rows = [...FL].sort((a, b) => b.floor - a.floor).filter(f => f === mine || span <= 420);
        for (const f of rows) {
          const own = f === mine, cx = X((f.x1 + f.x2) / 2), cy = Y((f.z1 + f.z2) / 2);
          if (span <= 160) {
            const r = wr(f.x1, f.x2, f.z1, f.z2);
            g.strokeStyle = own ? AMBER : 'rgba(190,215,245,0.7)'; g.lineWidth = own ? 2.4 : 1.4;
            if (!own && g.setLineDash) g.setLineDash([5, 4]); g.strokeRect(r.x, r.y, r.w, r.h); if (g.setLineDash) g.setLineDash([]);
          }
          g.beginPath(); g.arc(cx, cy, own ? 5 : 3.5, 0, Math.PI * 2); g.fillStyle = own ? AMBER : INK.text; g.fill();
          markAt('flat.' + f.key, cx, cy);
        }
        if (rows.length) {
          const lines = rows.map(f => f === mine ? `ваша квартира · кв. ${f.n}, ${f.floor} этаж` : `кв. ${f.n} · ${short(f.who)} · ${f.floor} этаж`);
          const RH = 27, w = Math.max(...lines.map((t, i) => tw(g, t, 17, rows[i] === mine ? 700 : 600))) + 22, h = rows.length * RH + 10;
          const hx = hr.x + Math.max(hr.w, 4) / 2, hy = hr.y + Math.max(hr.h, 4) / 2;
          const half = Math.max(Math.max(hr.w, 4), tw(g, BNAME.home4, 18, 600) + 14) / 2;   // clear of the name of the house
          const cands = [[hx + half + 16, hy - h / 2], [hx - half - 16 - w, hy - h / 2], [hx - w / 2, hr.y + Math.max(hr.h, 4) + 40], [hx - w / 2, hr.y - 40 - h]];
          // under the badges of the lens (93–97), over the names of the houses (60–72)
          items.push({pri: 76, w, h, cands, draw: (x, y) => {
            g.strokeStyle = 'rgba(242,179,61,0.55)'; g.lineWidth = 1.2; g.beginPath();
            g.moveTo(Math.max(x, Math.min(x + w, hx)), Math.max(y, Math.min(y + h, hy))); g.lineTo(hx, hy); g.stroke();
            rrect(g, x, y, w, h, 7); g.fillStyle = 'rgba(7,13,23,0.8)'; g.fill();
            lines.forEach((t, i) => text(g, t, x + 11, y + 5 + RH * i + RH * 0.68, 17, rows[i] === mine ? AMBER : INK.text, {weight: rows[i] === mine ? 700 : 600}));
          }});
        }
      }
    }
    // the dock: the cargo ship stands on the berth, or flies over, or is away
    const cs = live.cargo;
    if (span <= 6000) {
      const shipR = wr(cs.x1, cs.x2, cs.z1 + cs.z, cs.z2 + cs.z);
      if (cs.state !== 'away') {
        const lift = clamp(cs.y / 60, 0, 1);
        if (lift > 0) { g.fillStyle = `rgba(0,0,0,${0.3 * lift})`; g.fillRect(wr(cs.x1, cs.x2, cs.z1, cs.z2).x, wr(cs.x1, cs.x2, cs.z1, cs.z2).y, Math.max(shipR.w, 4), Math.max(shipR.h, 4)); }
        g.fillStyle = 'rgba(190,215,245,0.5)'; g.strokeStyle = CYAN; g.lineWidth = 2; g.fillRect(shipR.x, shipR.y, Math.max(shipR.w, 5), Math.max(shipR.h, 5)); g.strokeRect(shipR.x, shipR.y, Math.max(shipR.w, 5), Math.max(shipR.h, 5));
        markAt('cargoship', shipR.x + shipR.w / 2, shipR.y + shipR.h / 2);
      }
      if (span <= 1500) label(`грузовой корабль: ${s.town.shipText}`, X((cs.x1 + cs.x2) / 2), Y((cs.z1 + cs.z2) / 2), 17, INK.calm, 64, {cands: [[0, 0], [0, 36], [0, -36]]});
    }
    // the settlement as a cluster mark when it is too small to read
    if (span > 4000) {
      const px = X(40), py = Y(100);
      if (near(px, py, 60)) { g.strokeStyle = CYAN; g.lineWidth = 2; g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.stroke(); markAt('town', px, py); }
    }
  }

  // ===== the shop: walls, gates, office, benches, the store =====
  const SH = W0.shop, aShop = fade(span, 120, 420);
  {
    const sr = wr(SH.x1, SH.x2, SH.z1, SH.z2);
    if (aShop > 0.02 && seen(sr)) {
      g.globalAlpha = aShop;
      g.fillStyle = 'rgba(46,70,104,0.34)'; g.fillRect(sr.x, sr.y, sr.w, sr.h);
      const wl = Math.max(2, 0.3 * k);
      g.strokeStyle = 'rgba(190,215,245,0.85)'; g.lineWidth = wl; g.beginPath();
      const seg = (xa, za, xb, zb) => { g.moveTo(X(xa), Y(za)); g.lineTo(X(xb), Y(zb)); };
      seg(SH.x1, SH.z1, SH.x2, SH.z1); seg(SH.x1, SH.z1, SH.x1, SH.z2); seg(SH.x2, SH.z1, SH.x2, SH.z2);
      seg(SH.x1, SH.z2, SH.gate[0], SH.z2); seg(SH.gate[1], SH.z2, SH.cargo[0], SH.z2); seg(SH.cargo[1], SH.z2, SH.x2, SH.z2);
      g.stroke();
      g.lineWidth = wl * 1.6; g.strokeStyle = AMBER; g.beginPath(); seg(SH.gate[0], SH.z2, SH.gate[1], SH.z2); g.stroke();   // the people's gate
      g.strokeStyle = CYAN; g.beginPath(); seg(SH.cargo[0], SH.z2, SH.cargo[1], SH.z2); g.stroke();                       // the cargo gate
      const of = wr(SH.office.x1, SH.office.x2, SH.office.z1, SH.office.z2);
      g.fillStyle = 'rgba(242,179,61,0.16)'; g.fillRect(of.x, of.y, of.w, of.h); g.strokeStyle = 'rgba(242,179,61,0.8)'; g.lineWidth = 2; g.strokeRect(of.x, of.y, of.w, of.h);
      // the store: the pallets and the stock bar
      const st = wr(SH.store.x1, SH.store.x2, SH.store.z1, SH.store.z2);
      g.fillStyle = 'rgba(150,175,205,0.22)'; g.fillRect(st.x, st.y, st.w, st.h); g.strokeStyle = 'rgba(190,215,245,0.6)'; g.lineWidth = 1.5; g.strokeRect(st.x, st.y, st.w, st.h);
      const frac = clamp(s.shop.stock / Math.max(1, s.shop.storeCap), 0, 1), bh = Math.max(7, 0.25 * k);
      g.fillStyle = 'rgba(7,13,23,0.7)'; g.fillRect(st.x, st.y + st.h - bh, st.w, bh);
      g.fillStyle = s.shop.stock < s.shop.order ? AMBER : CYAN; g.fillRect(st.x, st.y + st.h - bh, st.w * frac, bh);
      const rk = wr(SH.rack.x - 1, SH.rack.x + 1, SH.rack.z - 0.75, SH.rack.z + 0.75);
      g.fillStyle = 'rgba(184,199,211,0.35)'; g.fillRect(rk.x, rk.y, Math.max(rk.w, 3), Math.max(rk.h, 3));
      // the benches: busy ones lit
      SH.benches.forEach((b, i) => {
        const r = wr(b.x - 1, b.x + 1, b.z - 0.4, b.z + 0.4), w = Math.max(r.w, 5), h = Math.max(r.h, 4);
        g.fillStyle = b.busy ? 'rgba(79,214,255,0.72)' : 'rgba(90,120,170,0.42)'; g.fillRect(r.x, r.y, w, h);
        g.strokeStyle = b.busy ? 'rgba(150,230,255,0.95)' : 'rgba(150,175,215,0.6)'; g.lineWidth = 1.5; g.strokeRect(r.x, r.y, w, h);
        if (s.me && s.me.bench === i) { g.strokeStyle = AMBER; g.lineWidth = 2.6; g.strokeRect(r.x - 4, r.y - 4, w + 8, h + 8); }
        if (span < 60) label(String(i + 1), r.x + w / 2, r.y + h / 2, 18, b.busy ? '#06202b' : INK.text, 50, {bg: false, weight: 700});
      });
      g.globalAlpha = 1;
      if (span < 90) {
        rec({id: 'shop.stock', v: s.shop.stock});
        label(`склад ${fmt(s.shop.stock)} из ${fmt(s.shop.storeCap)}`, st.x + st.w / 2, st.y - 14, 17, s.shop.stock < s.shop.order ? AMBER : INK.calm, 62, {cands: [[0, 0], [0, -24]]});
        label('кабинет', of.x + of.w / 2, of.y + of.h / 2 + 14, 17, AMBER, 56);
        label('проходная', X((SH.gate[0] + SH.gate[1]) / 2), Y(SH.z2) + 18, 17, AMBER, 58, {cands: [[0, 0], [0, 26]]});
        label('грузовые ворота', X((SH.cargo[0] + SH.cargo[1]) / 2) + 24, Y(SH.z2) + 18, 17, CYAN, 57, {cands: [[0, 0], [0, 26]]});
      }
      if (span < 220 && span >= 90) label('Цех 1', sr.x + sr.w / 2, sr.y + sr.h / 2, 18, INK.text, 58);
    }
  }
  // hall 1 of the works when the interior is too small to show
  if (aShop <= 0.02) {
    const sr = wr(SH.x1, SH.x2, SH.z1, SH.z2);
    if (seen(sr) && span < 8000) { g.strokeStyle = 'rgba(79,214,255,0.9)'; g.lineWidth = 2; g.strokeRect(sr.x, sr.y, Math.max(sr.w, 5), Math.max(sr.h, 5)); if (span < 1200 && sr.w > 30) label('Цех 1', sr.x + sr.w / 2, sr.y + sr.h / 2, 17, INK.text, 55); }
  }

  // ===== the flows of the lens: moving dots along the real routes =====
  const dots = (pts, color, o = {}) => {
    const sp = pts.map(p => [X(p[0]), Y(p[1])]), len = [0];
    for (let i = 1; i < sp.length; i++) len.push(len[i - 1] + Math.hypot(sp[i][0] - sp[i - 1][0], sp[i][1] - sp[i - 1][1]));
    const total = len[len.length - 1]; if (total < 6) return;
    const gapPx = Math.max(o.gap ?? 56, total / 90), n = Math.max(1, Math.floor(total / gapPx)), off = (s.t * (o.speed ?? 48)) % gapPx;
    g.globalAlpha = o.alpha ?? 1; g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 1.5;
    if (o.line) { g.globalAlpha = (o.alpha ?? 1) * 0.35; g.beginPath(); sp.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); g.globalAlpha = o.alpha ?? 1; }
    for (let i = 0; i <= n; i++) {
      const d = off + i * gapPx; if (d > total) break;
      let j = 1; while (j < len.length - 1 && len[j] < d) j++;
      const f = (d - len[j - 1]) / ((len[j] - len[j - 1]) || 1), x = sp[j - 1][0] + (sp[j][0] - sp[j - 1][0]) * f, y = sp[j - 1][1] + (sp[j][1] - sp[j - 1][1]) * f;
      if (!near(x, y, 10)) continue;
      g.beginPath(); g.arc(x, y, o.r ?? 4.5, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  };
  if (span < 3000) {
    const R = W0.routes, S = s.shop, Tn = s.town;
    if (s.lens === 'cargo') {
      if (S.order > 0) dots(R.kits, AMBER, {line: true});                       // raw kits: the truck from the city to the store
      if (S.today > 0 || Tn.dockStock > 0) dots(R.mods, CYAN, {line: true});    // modules: from the rack to the truck, to the dock, to the ship
    } else if (s.lens === 'money') {
      if (Tn.budget > 0) dots(R.budget, INK.ok, {line: true});                  // the budget of the settlement down to the shop's office
    } else if (s.lens === 'people') {
      if (S.coming > 0) dots(R.people, '#d7e6ea', {line: true});
    }
  }
  if (s.lens === 'money' && C && C.path && C.path.length > 1 && span > 600) {   // the grant from the capital: the way is not opened, so it is faint
    const rev = [...C.path].reverse().map(p => [p.x, p.z]);
    dots([...rev, [W0.tram.x, W0.tram.city], [W0.tram.x, W0.tram.town]], INK.ok, {alpha: 0.4, gap: 70, r: 4});
  }

  // ===== the live things: trams, the shuttle, trucks, the loader, people, you =====
  const rot = (cx, cz, hw, hl, yaw) => {   // a box on the ground turned by the yaw of its group: four screen corners
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    return [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([lx, lz]) => [X(cx + lx * c + lz * sn), Y(cz - lx * sn + lz * c)]);
  };
  const poly = pts => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  // the cars of line 1 at their live places: amber on the move, pale at a stop with the doors open
  if (span < 2500) for (const c of live.cars) {
    const r = wr(c.x - c.hw, c.x + c.hw, c.z - c.hl, c.z + c.hl); if (!seen(r)) continue;
    const w = Math.max(r.w, 5), h = Math.max(r.h, 7);
    g.fillStyle = c.open ? 'rgba(190,215,245,0.55)' : 'rgba(242,179,61,0.7)'; g.fillRect(r.x, r.y, w, h); g.strokeStyle = 'rgba(215,230,234,0.9)'; g.lineWidth = 1.5; g.strokeRect(r.x, r.y, w, h);
    if (span < 420) label(c.riders ? `трамвай 1 · вахта ${c.riders}` : 'трамвай 1', r.x + w / 2, r.y + h / 2, 16, c.open ? INK.text : AMBER, 44, {cands: [[78, 0], [-78, 0]]});
  }
  // the carts where they were left, and the hauler of the shuttle works on its road
  if (span < 1500) {
    for (const c of live.carts) {
      const pts = rot(c.x, c.z, 0.75, 1.3, c.yaw); poly(pts); g.fillStyle = c.on ? AMBER : '#d98a3d'; g.fill(); g.strokeStyle = 'rgba(8,16,30,0.9)'; g.lineWidth = 1; g.stroke();
      if (span < 260) label(c.on ? 'тачка · вы за рулём' : 'тачка', X(c.x), Y(c.z), 16, INK.dim, 28, {cands: [[44, 0], [-44, 0], [0, 20]]});
    }
    // a finished shuttle on the pad of the works (or on its way there), by the footprint of its hull
    for (const h of live.pad.out || []) { poly(rot(h.x + 0.75 * Math.cos(h.yaw), h.z - 0.75 * Math.sin(h.yaw), 2.6, 8.2, h.yaw + Math.PI / 2)); g.fillStyle = 'rgba(79,214,255,0.55)'; g.fill(); g.strokeStyle = 'rgba(215,230,234,0.9)'; g.lineWidth = 1.2; g.stroke(); }
    const hl = live.hauler;
    if (hl && hl.on) { const pts = rot(hl.x, hl.z, 1.15, 2.6, hl.yaw); poly(pts); g.fillStyle = '#7fb6c9'; g.fill(); g.strokeStyle = 'rgba(8,16,30,0.9)'; g.lineWidth = 1; g.stroke();
      if (span < 420) label('тягач с модулями', X(hl.x), Y(hl.z), 16, INK.dim, 30, {cands: [[0, -20], [0, 20]]}); }
  }
  // the vehicles of the works at their live places
  for (const v of live.veh) {
    if (!v.on || span > 1500) continue;
    const pts = rot(v.x, v.z, v.hw, v.hl, v.yaw), c = {supply: '#4f94c0', out: '#d9703d', fork: '#e8c43c', tug: '#5fcf98'}[v.k], cx = X(v.x), cy = Y(v.z);
    if (!near(cx, cy, 30)) continue;
    if (v.hl * 2 * k < 6) { g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fillStyle = c; g.fill(); } else { poly(pts); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(7,13,23,0.8)'; g.lineWidth = 1.5; g.stroke(); }
    if (span < 300) {
      const nm = {supply: 'машина с сырьём', out: 'машина в док', fork: 'погрузчик', tug: 'развозчик'}[v.k], ld = v.k === 'supply' || v.k === 'tug' ? 'компл.' : 'мод.';
      if (v.load > 0) rec({id: 'veh.' + v.k, v: v.load});
      label(v.load > 0 ? `${nm} · ${fmt(v.load)} ${ld}` : nm, cx, cy, 16, c, 48, {cands: [[0, -26], [0, 26], [90, 0], [-90, 0]]});
    }
  }
  // people of the shop and the settlement, where they really are; the colour is their fatigue
  if (span < 1500) {
    const r = clamp(0.5 * k, 3, 8);
    for (const p of live.people) {
      const x = X(p.x), y = Y(p.z); if (!near(x, y, 10)) continue;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fatigueColor(p.fat); g.fill(); g.strokeStyle = 'rgba(7,13,23,0.85)'; g.lineWidth = 1.2; g.stroke();
    }
  }
  // the tram to the city, the shuttle to the capital
  const car = (id, c, color, w, l, name) => {
    const x = X(c.x), y = Y(c.z);
    if (!near(x, y, 30)) return;
    const rw = Math.max(w * k, 8), rl = Math.max(l * k, 14);
    g.fillStyle = c.run ? color : 'rgba(190,215,245,0.5)'; g.strokeStyle = color; g.lineWidth = 2;
    g.fillRect(x - rw / 2, y - rl / 2, rw, rl); g.strokeRect(x - rw / 2, y - rl / 2, rw, rl);
    if (c.run) { g.beginPath(); g.arc(x, y, Math.max(rw, rl) * 0.8 + 3 * Math.sin(s.t * 7), 0, Math.PI * 2); g.strokeStyle = AMBER; g.lineWidth = 2.2; g.stroke(); }
    markAt(id, x, y);
    return [x, y];
  };
  {
    const tr = s.trip, tp = car('tram', {x: tr.tram.x, z: tr.tram.z, run: tr.tram.run}, AMBER, 2.8, 18, 'трамвай');
    if (tp && tr.tram.run) label(`трамвай в пути ${pc(tr.tram.frac)}`, tp[0], tp[1], 17, AMBER, 88, {cands: [[-130, 0], [130, 0], [0, -40], [0, 40]]});
    else if (tp && span < 3000) label(tr.tram.at === 'city' ? 'трамвай ждёт в городе' : 'трамвай ждёт', tp[0], tp[1], 16, INK.dim, 36, {cands: [[-130, 0], [130, 0], [0, -36], [0, 36]]});
    const sp = car('shuttle', {x: tr.ship.x, z: tr.ship.z, run: tr.ship.run}, CYAN, 7, 16, 'корабль');
    if (sp && tr.ship.run) label(`корабль в пути ${pc(tr.ship.frac)}`, sp[0], sp[1], 17, CYAN, 88, {cands: [[-140, 0], [140, 0], [0, -40], [0, 40]]});
    else if (sp && span < 20000 && s.road.ship != null) label(tr.ship.at === 'capital' ? 'челнок ждёт в столице' : 'челнок ждёт в городе', sp[0], sp[1], 16, INK.dim, 36, {cands: [[140, 0], [-140, 0], [0, 36], [0, -36]]});
  }
  // you: an arrow at the body's place, turned where it looks; in the tram it goes with the tram
  {
    const b = s.body, x = X(b.x), y = Y(b.z), dx = Math.sin(b.yaw), dy = Math.cos(b.yaw);   // forward on the screen
    markAt('you', x, y);
    if (near(x, y, 30)) {
      const L = 17, nx = -dy, ny = dx;
      g.beginPath(); g.arc(x, y, 22 + 3 * Math.sin(s.t * 4), 0, Math.PI * 2); g.strokeStyle = 'rgba(242,179,61,0.45)'; g.lineWidth = 2; g.stroke();
      g.beginPath(); g.moveTo(x + dx * L, y + dy * L); g.lineTo(x - dx * L * 0.75 + nx * L * 0.7, y - dy * L * 0.75 + ny * L * 0.7); g.lineTo(x - dx * L * 0.3, y - dy * L * 0.3); g.lineTo(x - dx * L * 0.75 - nx * L * 0.7, y - dy * L * 0.75 - ny * L * 0.7); g.closePath();
      g.fillStyle = AMBER; g.fill(); g.strokeStyle = '#1a1305'; g.lineWidth = 2; g.stroke();
      label(b.car ? `вы · в ${b.car === 'tram' ? 'трамвае' : 'корабле'}` : 'вы', x, y, 17, AMBER, 100, {cands: [[0, -38], [0, 38], [54, 0], [-54, 0]]});    } else {   // the body is off the screen: a pointer at the edge, toward it, with the distance
      const px = clamp(x, 190, W - 70), py = clamp(y, 110, H - 110), ang = Math.atan2(y - py, x - px), d = Math.hypot(b.x - s.cam.x, b.z - s.cam.z);
      g.save(); g.translate(px, py); g.rotate(ang);
      g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, 12); g.lineTo(-4, 0); g.lineTo(-10, -12); g.closePath();
      g.fillStyle = AMBER; g.fill(); g.strokeStyle = '#1a1305'; g.lineWidth = 2; g.stroke(); g.restore();
      const t = `вы · ${d < 1000 ? fmt(Math.round(d / 5) * 5 || 5) + ' м' : fmt(Math.round(d / 1000)) + ' км'}`, tx = px + (px > W / 2 ? -26 : 26), ty = py + (py > H / 2 ? -22 : 30);
      label(t, tx, ty, 17, AMBER, 100, {cands: [[0, 0]]});
    }
  }

  // ===== the badges of the places: one number for the lens in force, and the pins of «Стоит взглянуть» =====
  const lensNow = s.lens;
  const BAND = {capital: [1800, 700000], city: [350, 160000], town: [150, 40000], shop: [14, 1500], bench: [0, 140]};
  const pillFor = (pk, ax, az, cands, pri) => {
    const sx = X(ax), sy = Y(az), band = BAND[pk];
    if (span < band[0] || span > band[1] || !near(sx, sy, 20)) return;
    const li = lensItem(s, pk, lensNow), nm = pk === 'bench' ? `Станок ${s.me.bench + 1}` : SHORT[pk];
    const row1w = tw(g, li.text, 21, 700) + 30, row2 = `${nm} · ${li.label}`, w = Math.max(row1w, tw(g, row2, 16) + 22, 120), h = 56;
    const lit = passPlace === pk;
    items.push({pri, w, h, cands: cands(w, h).map(([dx, dy]) => [sx + dx - w / 2, sy + dy - h / 2]), draw: (x, y) => {
      rec(li);
      const z = {x, y, w, h, place: pk, label: 'место: ' + placeName(s, pk).toLowerCase()};
      zones.pill.push(z);
      g.strokeStyle = 'rgba(242,179,61,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(x + w / 2, y + h / 2); g.stroke();
      g.beginPath(); g.arc(sx, sy, 4, 0, Math.PI * 2); g.fillStyle = AMBER; g.fill();
      box(g, x, y, w, h, {fill: 'rgba(10,20,38,0.93)', line: hot(z) ? AMBER : lit ? CYAN : 'rgba(150,190,235,0.55)', r: 12, lw: hot(z) || lit ? 2.4 : 1.5});
      text(g, li.text, x + 14, y + 27, 21, li.kind === 'n' ? INK.dim : li.color || INK.text, {weight: 700});
      mark(g, x + 14 + tw(g, li.text, 21, 700) + 12, y + 21, li.kind);
      text(g, row2, x + 14, y + 47, 16, INK.dim);
      markAt('pill:' + pk, x + w / 2, y + h / 2);
    }});
  };
  const side = (dx, dy) => (w, h) => [[dx * (w / 2 + 16), dy * (h / 2 + 16)], [-dx * (w / 2 + 16), -dy * (h / 2 + 16)], [0, -(h / 2 + 18)], [0, h / 2 + 18], [w / 2 + 16, 0], [-(w / 2 + 16), 0]];
  {
    const cp = C ? C.centre : W0.capital;
    pillFor('capital', cp.x, cp.z, side(0, -1), 95);
    pillFor('city', W0.hubC.x, W0.hubC.z, side(1, 0), 93);
    pillFor('town', 40, E.z2, span > 20000 ? side(-1, 0) : side(0, 1), 94);
    pillFor('shop', 0, SH.z2, side(0, -1), 96);
    if (s.me && s.me.bench >= 0) pillFor('bench', SH.benches[s.me.bench].x, SH.benches[s.me.bench].z, side(0, -1), 97);
  }
  // the infographics of the lens on the buildings themselves
  if (span <= 2500 && lensNow === 'people') {
    const D = W0.blds.reduce((a, b) => (a[b.id] = b, a), {});
    for (const [id, v, nm] of [['pool', s.town.free, 'свободно'], ['clinic', s.town.sick, 'болеют']]) {
      const b = D[id], r = wr(b.x1, b.x2, b.z1, b.z2); if (!seen(r)) continue;
      rec({id: 'town.' + (id === 'pool' ? 'free' : 'sick'), v});
      label(`${nm} ${fmt(v)}`, r.x + r.w / 2, r.y + r.h / 2 + 22, 16, id === 'clinic' ? INK.ok : INK.calm, 42, {cands: [[0, 0], [0, 26]]});
    }
  }
  const PIN = W0.pins;
  const pinned = [];
  for (const c of cards) {
    if (c.sev === 'edge') continue;
    const a = c.at === 'tram' ? {x: s.trip.tram.x, z: s.trip.tram.z} : c.at === 'shuttle' ? {x: s.trip.ship.x, z: s.trip.ship.z} : c.at === 'port' ? (C ? C.port : W0.capital) : PIN[c.at];
    if (!a) continue;
    const sx = X(a.x), sy = Y(a.z);
    if (!near(sx, sy, 0) || sy < BAR + 40 || sy > H - 70) continue;
    if (pinned.some(([px, py]) => Math.hypot(px - sx, py - sy) < 26)) continue;
    pinned.push([sx, sy]);
    const col = SEV_COLOR[c.sev], z = {x: sx - 15, y: sy - 52, w: 30, h: 52, look: c.place, label: 'метка: ' + c.title.toLowerCase()};
    items.push({pri: 101, w: 30, h: 52, cands: [[sx - 15, sy - 52]], draw: () => {
      zones.pill.push(z);
      g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy - 24); g.stroke();
      g.beginPath(); g.arc(sx, sy - 34, 15, 0, Math.PI * 2); g.fillStyle = hot(z) ? AMBER : col; g.fill(); g.strokeStyle = '#1a1305'; g.lineWidth = 2; g.stroke();
      text(g, '!', sx, sy - 27, 21, '#1a1305', {align: 'center', weight: 700});
      markAt('pin:' + c.at, sx, sy);
    }});
  }

  // ===== the labels and badges: the sharpest first, none over another =====
  {
    const taken = obstacles.map(o => ({...o}));
    const hit = (x, y, w, h) => taken.some(o => x < o.x + o.w + 3 && x + w + 3 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
    items.sort((a, b) => b.pri - a.pri);
    for (const m of items) {
      for (const [x, y] of m.cands) {
        if (x < 0 || y < 0 || x + m.w > W || y + m.h > H || hit(x, y, m.w, m.h)) continue;
        taken.push({x, y, w: m.w, h: m.h}); m.draw(x, y); break;
      }
    }
  }

  // ===== the scale bar, bottom left =====
  {
    let L = 0; for (let e = -1; e < 7 && !L; e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (!L && v * k >= 90 && v * k <= 260) L = v; }
    if (!L) L = 10 ** Math.ceil(Math.log10(150 / k));
    const px = L * k, x0 = 24, y0 = H - 22;
    g.strokeStyle = INK.calm; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0, y0 - 7); g.lineTo(x0, y0); g.lineTo(x0 + px, y0); g.lineTo(x0 + px, y0 - 7); g.stroke();
    text(g, L >= 1000 ? `${fmt(L / 1000)} км` : `${fmt(L)} м`, x0, y0 - 14, 17, INK.calm, {weight: 600});
  }

  // ===== the thin bar at the top: the title, the tabs, the lens, the clock =====
  g.fillStyle = 'rgba(7,13,23,0.9)'; g.fillRect(0, 0, W, BAR); g.fillStyle = 'rgba(150,190,235,0.22)'; g.fillRect(0, BAR - 1, W, 1);
  if (sq) { g.fillStyle = EW.head; g.fillRect(0, 0, W, BAR); g.fillStyle = EW.lit; g.fillRect(0, 0, W, 2); }   // (the bar is the header of the map's window)
  text(g, 'КАСКАД · КАРТА', 24, 42, 24, INK.text, {weight: 700});
  for (const r of tabBoxes) {
    const cur = s.view === r.t.k, z = {x: r.x, y: r.y, w: r.w, h: r.h, tab: r.t.k, label: 'вид: ' + r.t.t.toLowerCase()};
    zones.bar.push(z);
    if (sq) { tab(g, r.t.t, r.x, r.y, r.h, cur, hot(z), 20); continue; }
    box(g, r.x, r.y, r.w, r.h, {fill: cur ? 'rgba(79,214,255,0.22)' : hot(z) ? 'rgba(242,179,61,0.28)' : 'rgba(150,190,235,0.06)', line: hot(z) ? AMBER : cur ? CYAN : LINE, r: 12, lw: cur ? 2.2 : 1.5});
    text(g, r.t.t, r.x + r.w / 2, r.y + 29, 20, cur ? INK.text : INK.calm, {align: 'center', weight: 600});
  }
  {
    const z = {...lensBtn, open: 'lens', label: 'линза: выбрать'};
    zones.bar.push(z);
    box(g, lensBtn.x, lensBtn.y, lensBtn.w, lensBtn.h, {fill: open === 'lens' ? 'rgba(215,230,234,0.16)' : hot(z) ? 'rgba(242,179,61,0.28)' : 'rgba(150,190,235,0.06)', line: hot(z) ? AMBER : open === 'lens' ? INK.text : LINE, r: 21, lw: 1.8});
    text(g, `Линза: ${LENS_NAME[s.lens]} ▾`, lensBtn.x + lensBtn.w / 2, lensBtn.y + 29, 20, INK.text, {align: 'center', weight: 600});
  }
  text(g, s.clock, W - 24, 42, 22, INK.text, {align: 'right', weight: 600});

  // ===== the strip of the scale: five presets at the left edge, the one in force lit =====
  text(g, 'МАСШТАБ', stripX + stripW / 2, stripY - 14, 16, INK.dim, {align: 'center', weight: 700});
  s.presets.forEach((p, i) => {
    const y = stripY + i * 62, lit = presetNear === i, z = {x: stripX, y, w: stripW, h: 54, preset: i, label: 'масштаб: ' + p.name.toLowerCase()};
    zones.strip.push(z);
    box(g, stripX, y, stripW, 54, {fill: lit ? (sq ? EW.sel : 'rgba(79,214,255,0.24)') : hot(z) ? 'rgba(242,179,61,0.24)' : 'rgba(10,20,38,0.82)', line: hot(z) ? AMBER : lit ? CYAN : LINE, r: 12, lw: lit ? 2.4 : 1.5,
      bar: hot(z) ? AMBER : lit ? EW.lit : null});
    text(g, p.name, stripX + stripW / 2, y + 34, 19, lit ? INK.text : INK.calm, {align: 'center', weight: 700});
  });

  // ===== the two chips at the bottom and the one dim line of keys =====
  {
    const z = {x: lookX, y: chipY, w: lookW, h: chipH, open: 'look', label: 'стоит взглянуть'};
    zones.chip.push(z);
    box(g, lookX, chipY, lookW, chipH, {fill: open === 'look' ? 'rgba(242,179,61,0.22)' : hot(z) ? 'rgba(242,179,61,0.28)' : 'rgba(10,20,38,0.88)', line: hot(z) || open === 'look' ? AMBER : urgent ? 'rgba(242,179,61,0.6)' : LINE, r: 22, lw: 1.8});
    text(g, lookLabel, lookX + lookW / 2, chipY + 30, 19, urgent ? INK.text : INK.calm, {align: 'center', weight: 700});
    const q = {x: legX, y: chipY, w: 52, h: chipH, open: 'legend', label: 'условные знаки'};
    zones.chip.push(q);
    box(g, legX, chipY, 52, chipH, {fill: open === 'legend' ? 'rgba(215,230,234,0.16)' : hot(q) ? 'rgba(242,179,61,0.28)' : 'rgba(10,20,38,0.88)', line: hot(q) ? AMBER : open === 'legend' ? INK.text : LINE, r: 22, lw: 1.8});
    text(g, '?', legX + 26, chipY + 31, 22, INK.text, {align: 'center', weight: 700});
  }
  if (s.note) text(g, s.note, W - 24, H - 14, 17, AMBER, {align: 'right', weight: 600});
  else text(g, 'колесо — масштаб · стрелки — сдвиг · 1–5 — масштабы · Пробел — пройти срез · L — линза · E — выбрать · V — свернуть', W - 24, H - 14, 16, INK.dim, {align: 'right'});

  // ===== the windows, on demand =====
  // a window: its ✕ zone comes first, then (after the rows the caller adds) the body zone, so a click inside never falls through to the map
  const shell = (r, title, what, sub) => {
    const x = {x: r.x + r.w - 46, y: r.y + 8, w: 38, h: 38, close: what, label: 'закрыть окно'};
    zones.win.push(x);
    if (!win(g, r.x, r.y, r.w, r.h, {hh: 50, body: WIN})) box(g, r.x, r.y, r.w, r.h, {fill: WIN, line: 'rgba(150,190,235,0.5)', r: 16, lw: 2});
    text(g, title, r.x + 20, r.y + 33, 16, sq ? INK.text : CYAN, {weight: 700});
    if (sub) text(g, sub, r.x + 20 + tw(g, title, 16, 700) + 14, r.y + 33, 16, INK.dim);
    if (sq) { if (hot(x)) { g.fillStyle = 'rgba(242,179,61,0.3)'; g.fillRect(x.x, x.y, x.w, x.h); } }   // (the other type: a bare ✕ in the header, as there)
    else box(g, x.x, x.y, x.w, x.h, {fill: hot(x) ? 'rgba(242,179,61,0.3)' : 'rgba(150,190,235,0.08)', line: hot(x) ? AMBER : LINE, r: 10});
    text(g, '✕', x.x + x.w / 2, x.y + 27, 20, hot(x) ? AMBER : INK.text, {align: 'center', weight: 700});
    return {x: r.x, y: r.y, w: r.w, h: r.h, win: true, label: 'окно: ' + title.toLowerCase()};
  };
  if (open === 'lens') {
    const body = shell(LM, 'ЛИНЗА', 'open', 'что показывает карта');
    LENSES.forEach((l, i) => {
      const y = LM.y + 50 + i * 64, cur = s.lens === l, z = {x: LM.x + 10, y, w: LM.w - 20, h: 58, lens: l, label: 'линза: ' + LENS_NAME[l].toLowerCase()};
      zones.win.push(z);
      box(g, z.x, z.y, z.w, z.h, {fill: cur ? 'rgba(215,230,234,0.14)' : hot(z) ? 'rgba(242,179,61,0.22)' : 'rgba(150,190,235,0.04)', line: hot(z) ? AMBER : cur ? INK.text : LINE, r: 12, lw: cur ? 2.2 : 1.5, bar: hot(z) ? AMBER : cur ? EW.lit : null});
      text(g, LENS_NAME[l], z.x + 18, z.y + 26, 21, cur ? INK.text : INK.calm, {weight: 700});
      text(g, LENS_HINT[l], z.x + 18, z.y + 48, 16, INK.dim);
    });
    zones.win.push(body);
  }
  if (open === 'look') {
    const body = shell(LK, 'СТОИТ ВЗГЛЯНУТЬ', 'open', 'выберите: карта подлетит к месту');
    cards.forEach((c, n) => {
      const y = LK.y + 50 + n * 102, col = SEV_COLOR[c.sev], z = {x: LK.x + 10, y, w: LK.w - 20, h: 94, look: c.place, label: 'карточка: ' + c.title.toLowerCase()};
      zones.win.push(z);
      box(g, z.x, z.y, z.w, z.h, {fill: hot(z) ? 'rgba(242,179,61,0.14)' : 'rgba(16,28,50,0.7)', line: hot(z) ? AMBER : col, r: 12, lw: c.sev === 'bad' ? 2.4 : 1.6, bar: hot(z) ? AMBER : col});
      text(g, c.tag, z.x + 16, z.y + 26, 16, col, {weight: 700});
      text(g, c.title, z.x + 16, z.y + 53, 20, INK.text, {weight: 700});
      lines(g, c.body, z.w - 32, 16, 1).forEach(l => text(g, l, z.x + 16, z.y + 78, 16, INK.calm));
    });
    zones.win.push(body);
  }
  if (open === 'legend') {
    zones.win.push(shell(LG, 'УСЛОВНЫЕ ЗНАКИ', 'open'));
    let y = LG.y + 74; const x = LG.x + 24, row = (draw, str, str2) => { draw(x + 14, y - 6); text(g, str, x + 44, y, 17, INK.text); if (str2) text(g, str2, x + 44, y + 21, 16, INK.dim); y += str2 ? 50 : 34; };
    row((a, b) => mark(g, a, b, 'm'), 'число из модели стенда');
    row((a, b) => mark(g, a, b, 'e'), 'оценка, округлено (≈)');
    row((a, b) => mark(g, a, b, 'n'), 'не открыто: модель этого не знает');
    row((a, b) => { g.beginPath(); g.moveTo(a + 10, b); g.lineTo(a - 8, b + 9); g.lineTo(a - 3, b); g.lineTo(a - 8, b - 9); g.closePath(); g.fillStyle = AMBER; g.fill(); }, 'вы: стрелка там, где ваше тело, носом куда оно смотрит', 'в трамвае она едет вместе с трамваем');
    row((a, b) => { g.beginPath(); g.arc(a, b, 10, 0, Math.PI * 2); g.fillStyle = AMBER; g.fill(); text(g, '!', a, b + 7, 17, '#1a1305', {align: 'center', weight: 700}); }, 'метка: у этого места есть карточка «Стоит взглянуть»');
    row((a, b) => { for (const [c, o] of [[AMBER, -9], [CYAN, 0], [INK.ok, 9]]) { g.beginPath(); g.arc(a + o, b, 4, 0, Math.PI * 2); g.fillStyle = c; g.fill(); } }, 'точки текут по настоящим путям: сырьё, модули, деньги');
    row((a, b) => { g.strokeStyle = 'rgba(150,190,235,0.5)'; g.lineWidth = 2; for (let d = -10; d <= 10; d += 7) { g.beginPath(); g.moveTo(a + d - 8, b + 8); g.lineTo(a + d + 8, b - 8); g.stroke(); } }, 'штриховка: город у поселения, дальше узла не построен');
    row((a, b) => { g.fillStyle = 'rgba(79,214,255,0.7)'; g.fillRect(a - 10, b - 5, 20, 10); }, 'станок занят', 'серый — свободен; кружки — люди, цвет — усталость');
    text(g, 'Карта — настоящий вид сверху: вверх — к городу и столице, вправо — на −x.', x, y + 6, 16, INK.dim);
    text(g, 'Колесо — масштаб к глазам; 1–5 — пять масштабов; Пробел — пройти срез.', x, y + 28, 16, INK.dim);
  }
  if (passPlace) {
    const P = passport(s, passPlace), R = PW;
    const pbody = shell(R, 'ПАСПОРТ · ' + LEVEL[passPlace], 'passport');
    text(g, placeName(s, passPlace), R.x + 20, R.y + 72, 28, INK.text, {weight: 700});
    if (s.you === passPlace) { const cw = tw(g, 'вы здесь', 16, 700) + 14; rrect(g, R.x + R.w - 20 - cw, R.y + 52, cw, 24, 8); g.fillStyle = AMBER; g.fill(); text(g, 'вы здесь', R.x + R.w - 20 - cw / 2, R.y + 70, 16, '#1a1305', {align: 'center', weight: 700}); }
    lines(g, P.sub, R.w - 40, 17, 2).forEach((l, i) => text(g, l, R.x + 20, R.y + 98 + i * 21, 17, INK.dim));
    let y = R.y + 150; const LIM = R.y + R.h - 12;
    const head = (a, b) => { text(g, a, R.x + 20, y, 16, INK.dim, {weight: 700}); if (b) text(g, b, R.x + R.w - 20, y, 16, INK.dim, {align: 'right'}); y += 7; g.fillStyle = 'rgba(150,190,235,0.22)'; g.fillRect(R.x + 20, y, R.w - 40, 1); y += 20; };
    const row = (t, x, size, col, o) => { if (y < LIM) text(g, t, x, y, size, col, o); y += 22; };
    head('ПОДПИСЬ', 'что видит этаж выше');
    for (const r of P.sign.slice(0, 4)) {
      rec(r);
      text(g, r.label, R.x + 20, y, 17, INK.dim);
      mark(g, R.x + R.w - 26, y - 6, r.kind);
      text(g, r.text, R.x + R.w - 42, y, 19, r.kind === 'n' ? INK.dim : r.color || INK.text, {align: 'right', weight: 700});
      y += 26;
    }
    y += 10; head('ЧТО ВНУТРИ');
    for (const l of lines(g, P.inside, R.w - 40, 17, 8)) row(l, R.x + 20, 17, INK.text);
    y += 10; head('СВЯЗИ');
    for (const l of P.links.flatMap(l => lines(g, l, R.w - 40, 17, 2)).slice(0, 6)) row(l, R.x + 20, 17, INK.text);
    y += 10; head('КРАЙ ЗНАНИЯ', 'чего карта не знает');
    mark(g, R.x + 28, y - 6, 'n');
    for (const l of lines(g, P.edge, R.w - 74, 17, 5)) row(l, R.x + 48, 17, INK.text);
    zones.win.push(pbody);
  }

  // ===== the zones, the nearest to the eyes first: windows, bar, strip, chips, badges, places, the empty map =====
  const placeRects = [];
  {
    const add = (pk, r, minR = 0) => { if (r.w >= 14 || r.h >= 14) placeRects.push({x: Math.max(r.x, 0), y: Math.max(r.y, 0), w: Math.min(r.x + r.w, W) - Math.max(r.x, 0), h: Math.min(r.y + r.h, H) - Math.max(r.y, 0), place: pk, label: 'место: ' + placeName(s, pk).toLowerCase(), minR}); };
    if (aShop > 0.5) SH.benches.forEach(b => { const r = wr(b.x - 1, b.x + 1, b.z - 0.4, b.z + 0.4); if (r.w >= 14) add('bench', r); });
    add('shop', wr(SH.x1, SH.x2, SH.z1, SH.z2));
    add('town', wr(E.x1, E.x2, E.z1, E.z2));
    add('city', wr(HUB.x1, HUB.x2, HUB.z1, HUB.z2 + 40));
    if (C && C.foot) add('capital', wr(C.foot.x1, C.foot.x2, C.foot.z1, C.foot.z2));
  }
  const place = placeRects.filter(z => z.w > 0 && z.h > 0).map(({minR, ...z}) => z);
  const map = {x: 0, y: 0, w: W, h: H, map: true, label: 'карта'};
  return [...zones.win, ...zones.bar, ...zones.strip, ...zones.chip, ...zones.pill, ...place, map];
}
