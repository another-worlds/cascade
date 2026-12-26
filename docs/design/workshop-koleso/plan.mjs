// The bench of simple units in the garage «Колесо»: numbers, checks, drawings.
//
//   node plan.mjs GAME_COPY            checks only
//   node plan.mjs GAME_COPY --write    checks, then writes plan.json, plan.svg, units.svg, eye.svg
//
// GAME_COPY is a folder with paths of the game's branch, taken read-only:
//   git archive origin/claude/2026-12-23-gameplay apps/mvp/tools/region crates/cascade-core/data | tar -x -C GAME_COPY
// Walls, the table, the machines, their units, prices and shares are read from the game; what is new is
// put into the place and goes through the game's own check of places (kit.mjs, checkPlace).
//
// Axes: x east, y up, z south, metres of the place «garage». The mender stands north of the table and
// looks south, so his right hand is at the smaller x.
import {writeFileSync, readFileSync} from 'node:fs';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const GAME = pathToFileURL(resolve(process.argv[2] ?? '.') + '/');
const R = new URL('apps/mvp/tools/region/', GAME), D = (f) => JSON.parse(readFileSync(new URL(`crates/cascade-core/data/${f}.json`, GAME), 'utf8'));
const {checkPlace} = await import(new URL('kit.mjs', R)), {dress, dressed} = await import(new URL('daily.mjs', R)), {bodies} = await import(new URL('bodies.mjs', R));
const {build} = await import(new URL('garage.mjs', R));
const forge = D('mvp-forge'), diag = D('mvp-diag'), aid = D('mvp-aid'), calls = D('mvp-calls'), region = D('mvp-region');
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000, sum = (l) => l.reduce((a, b) => a + b, 0);

// ---------- the numbers ----------

/** The table as it stands in the game. */
const TOP = {min: [11.3, 0, -5.7], max: [13.9, 0.9, -4.7]}, Y = 0.9;
const MAN = {pos: [12.6, 0, -6.05], yaw: 180, eye: 1.65, pitch: -22, fov: 64, reach: 0.85, shoulder: [0.2, 1.42, 0.12]};
const box = (id, name, min, max, more = {}) => ({id, name, min, max, ...more});

/** What stands on the table. */
const HOLDER = box('holder', 'Держатель', [12.46, Y, -5.54], [12.74, 1.12, -5.3], {work: [12.6, 1.1, -5.42], opens: 0.17, does: 'что в губках, то и в работе; губки дают ток и газ, другого гнезда для пробы нет'});
const LEVER = box('lever', 'Рычаг «Проба»', [12.38, Y, -5.4], [12.44, 1.06, -5.3], {hand: [12.41, 1.05, -5.35], does: 'держать E: полторы секунды тока или газа'});
const DIAL = box('dial', 'Стрелка', [12.48, Y, -5.08], [12.72, 1.16, -4.96], {face: [12.6, 1.04, -5.09], round: 0.16, tilt: 20, does: 'лежит, дрожит, сползает или стоит в зелёном'});
const HOLE = {id: 'hole', name: 'Дыра «Лом»', at: [12.3, Y, -5.6], round: 0.11, bucket: box('bucket', 'Ведро под столом', [12.12, 0.05, -5.68], [12.48, 0.4, -5.36])};
const DRAWER = box('drawer', 'Ящик малых деталей', [11.82, Y, -5.67], [12.22, 0.97, -5.43], {cols: 4, rows: 2, cell: [0.1, 0.12]});
const RACK = box('rack', 'Рейка с инструментом', [11.82, Y, -5.42], [12.22, 1.15, -5.34], {step: 0.12});
const PAINT = box('paint', 'Метка мастера', [12.77, Y, -5.65], [12.83, 1.0, -5.58], {hand: [12.8, 0.98, -5.61], does: 'белая эмаль на годном узле: кто за него поручился', signs: {garage_fitter: 'точка', aid: 'две точки', player: 'черта'}});
const CARD = box('card', 'Памятка', [12.18, Y, -5.06], [12.42, 1.04, -4.98], {size: [0.24, 0.14], text: ['лежит: не проходит', 'дрожит: не касается', 'сползает: не держит']});
const SLOT = box('slot', 'Направляющие лотка', [12.9, Y, -5.69], [13.26, 0.91, -4.73], {does: 'лоток въезжает с юга, со двора, мастер тянет его к себе'});
const TRAY = {size: [0.36, 0.42, 0.07], cols: 2, rows: 3, nest: [0.165, 0.125], carried: 'в двух руках', places: {work: [12.9, Y, -5.68], next: [12.9, Y, -5.17]}};
const LAMP = {id: 'lamp', name: 'Лампа', post: box('lamp_post', 'Стойка лампы', [11.4, Y, -4.82], [11.44, 2.0, -4.78]), arm: [[11.42, 1.98, -4.8], [12.6, 1.98, -5.2]], head: box('lamp_head', 'Лампа', [12.35, 1.93, -5.26], [12.85, 1.98, -5.14]), lit: 'пока в лотке есть снятые узлы'};
const NORTH = box('north_box', 'Ящик «На «Север»»', [11.35, 0, -4.65], [11.95, 0.45, -4.25], {does: 'сложные узлы: их здесь не чинят'});
const THINGS = [HOLDER, LEVER, DIAL, DRAWER, RACK, PAINT, CARD, SLOT];

/** The small parts. `needle`: what the needle does while this one is dead. `cap`: how many the drawer holds, `start`: how many lie there on the first morning. */
const PARTS = {
  insert: {name: 'Вставка', needle: 'lies', cap: 15, start: 10, look: 'стеклянная трубочка с нитью', dead: 'нить порвана, стекло чёрное', cells: 2},
  copper: {name: 'Медь', needle: 'shakes', cap: 12, start: 8, look: 'пара медных губок', dead: 'края в копоти, ямки', cells: 1},
  spring: {name: 'Пружина', needle: 'slips', cap: 4, start: 3, look: 'виток стали', dead: 'посинела и села', cells: 1},
  mesh: {name: 'Сетка', needle: 'lies', cap: 4, start: 3, look: 'кассета с сеткой', dead: 'забита серой пылью', cells: 1},
  tube: {name: 'Трубка', needle: 'lies', cap: 3, start: 2, look: 'кусок шланга в оплётке', dead: 'лопнула, края наружу', cells: 1},
  ring: {name: 'Кольцо', needle: 'slips', cap: 2, start: 1, look: 'жёлтое кольцо', dead: 'сплющено, трещина', cells: 1},
  coal: {name: 'Угли', needle: 'shakes', cap: 2, start: 1, look: 'два чёрных бруска', dead: 'стёрты до держателя', cells: 1},
};
const NEEDLE = {
  lies: {name: 'лежит', means: 'не проходит: ни ток, ни газ'},
  shakes: {name: 'дрожит', means: 'не касается: то есть, то нет'},
  slips: {name: 'сползает', means: 'не держит: встала и поехала вниз'},
  green: {name: 'стоит в зелёном', means: 'годен'},
};
/** The cells of the drawer: from the holder outwards, the row at the tools first (as the drawing shows them). */
const CELLS = ['insert', 'insert', 'copper', 'spring', 'mesh', 'tube', 'ring', 'coal'];
/** The tray of the first morning: one unit for each word of the needle, and only the parts of the first step. */
const FIRST = [{key: 'wheel/fuse', dead: 'insert', needle: 'lies'}, {key: 'motor/contact', dead: 'copper', needle: 'shakes'}, {key: 'battery/contact', dead: 'spring', needle: 'slips'}];
/** The five kinds of simple units. `share`: how often each of the two parts is the dead one, percent (a guess). */
const KINDS = {
  fuse: {name: 'Предохранитель', open: {how: 'повернуть колпачок на четверть', s: 0.8}, tool: null, parts: {insert: 75, copper: 25}, probe: 'ток'},
  contact: {name: 'Разъём', open: {how: 'два винта отвёрткой', s: 1.5}, tool: 'driver', parts: {copper: 65, spring: 35}, probe: 'ток'},
  filter: {name: 'Фильтр', open: {how: 'отвести крючком две защёлки', s: 1.0}, tool: 'hook', parts: {mesh: 80, ring: 20}, probe: 'газ'},
  hose: {name: 'Шланг', open: {how: 'свернуть гайку ключом', s: 1.5}, tool: 'wrench', parts: {tube: 75, ring: 25}, probe: 'газ'},
  brush: {name: 'Щётки', open: {how: 'оттянуть скобу крючком', s: 1.0}, tool: 'hook', parts: {coal: 70, spring: 30}, probe: 'ток'},
};
const TOOLS = {
  driver: {name: 'Отвёртка', len: 0.2, for: 'винты разъёма'},
  hook: {name: 'Крючок', len: 0.18, for: 'защёлки фильтра и скоба щёток'},
  wrench: {name: 'Ключ', len: 0.2, for: 'гайка шланга'},
};
/** Motions, seconds that E is held; between two of them the eyes and the dot need AIM. */
const AIM = 0.7;
/** `tool`: the hand takes the tool off the rail and puts it back by itself, inside the motion that needs it. */
const MOVE = {take: 0.5, clamp: 0.6, test: forge.repair.test_s, tool: 0.4, out: 0.6, drop: 0.4, part: 0.5, press: 0.6, mark: 0.5, back: 0.6};

/** Lying in a nest or in the holder: sizes of the units as the page draws them, millimetres (nodes/*.mjs, measured with three.js, 42059380). */
const MM = {
  'wheel/fuse': [88, 25, 46], 'wheel/contact': [62, 76, 46], 'battery/fuse': [40, 88, 74], 'battery/contact': [68, 99, 129], 'motor/fuse': [92, 29, 47], 'motor/contact': [63, 66, 52],
  'cooler/filter': [150, 57, 77], 'cooler/fuse': [58, 58, 30], 'computer/fuse': [28, 32, 30], 'computer/contact': [49, 59, 45], 'steer/hose': [148, 77, 35], 'steer/fuse': [52, 32, 37], 'gun/brush': [42, 71, 29], 'gun/fuse': [27, 60, 40],
};

const WAYS = {
  about: 'x, z на полу гаража; ширина прохода от 0,3 м в каждую сторону от линии',
  player: {name: 'к верстаку со двора', pts: [[9.6, 9.5], [9.6, -4.2], [10.6, -6.2], [12.6, -6.05]]},
  shelf: {name: 'с лотком к полке запасных', pts: [[12.6, -6.05], [10.6, -6.6], [9.6, -8.4], [-4.8, -8.2], [-7.1, -8.1]]},
  aid: {name: 'Рем Дорош с лотком снятых', pts: [[-6, 15.4], [10.2, 10.6], [10.2, -2.2], [13.17, -2.2], [13.17, -4.3]]},
};
const PEOPLE = [
  {id: 'player', name: 'игрок', at: [12.6, 0, -6.05], yaw: 180, pose: 'work', does: 'чинит; его руки, его метка'},
  {id: 'garage_fitter', name: 'Юля Таран', at: [-5.6, 0, -4.4], yaw: 90, pose: 'work', does: 'стоит, где стоит сейчас; к верстаку подходит, когда лоток полон, а у него никого', then: [12.6, 0, -6.05]},
  {id: 'aid', name: 'Рем Дорош', at: [13.17, 0, -4.3], yaw: 0, pose: 'stand', does: 'вернулся с вызова: вдвигает лоток со двора, сложный узел кладёт в ящик «На «Север»»'},
  {id: 'garage_seat', name: 'водитель на табурете', at: [12.6, 0.46, -3.9], yaw: 0, pose: 'sit', does: 'табурет уже стоит лицом к верстаку: ждёт машину и смотрит на руки'},
  {id: 'garage_master', name: 'Гоша Колесо', at: [12.9, 0, 0.4], yaw: 120, pose: 'tablet', does: 'на своём месте; платит за то, что легло на полку'},
];
/** What must leave the table: the look of the place (looks/garage.mjs, the lines about S.garage_bench). */
const AWAY = [
  {what: 'оранжевый ящик', at: [11.4, 11.9, -5.62, -5.3], to: 'на стеллаж «Инструмент»: на его месте ящик деталей и рейка'},
  {what: 'бирюзовый ящичек и стальная труба', at: [12.7, 13.35, -5.62, -5.32], to: 'убрать: здесь лоток'},
  {what: 'кружка', at: [13.5, 13.6, -5.55, -5.45], to: 'остаётся'},
];

// ---------- what follows from them ----------

// The core picks the dead unit evenly out of the three of a machine (forge/repair.rs, repair_cause); the priors of mvp-diag.json are only the adviser's.
const simple = [];
for (const [m, c] of Object.entries(diag.codes)) for (const [u, x] of Object.entries(c.causes)) {
  const unit = forge.machines[m].units.find((q) => q.id === u), knocks = sum(calls.knocks.filter((k) => (k.part.startsWith('wheel') ? 'wheel' : k.part) === m).map((k) => k.w)), all = sum(calls.knocks.map((k) => k.w));
  simple.push({key: `${m}/${u}`, machine: forge.machines[m].name, unit: u, name: unit.name, price: unit.price, share: knocks / all / Object.keys(c.causes).length, simple: !!KINDS[u]});
}
const easy = simple.filter((q) => q.simple), BREAKS = 13; // an hour over the district, ADR 0107
const shareEasy = sum(easy.map((q) => q.share)), quarter = aid.shelf.units / (aid.shelf.gives * 4), quarterPrice = r2(quarter * region.goods.parts.base);
const PART_PRICE = Math.round(quarterPrice), pay = (p) => Math.floor(p / 2), tradeIn = (p) => pay(p) + PART_PRICE;
const need = Object.fromEntries(Object.keys(PARTS).map((p) => [p, BREAKS * sum(easy.map((q) => q.share * (KINDS[q.unit].parts[p] ?? 0) / 100))]));
const steps = (k) => {
  const K = KINDS[k], l = [['взять узел из лотка', MOVE.take], ['вложить в губки', MOVE.clamp], ['рычаг: что скажет стрелка', MOVE.test]];
  const turn = r2(K.open.s + (K.tool ? 2 * MOVE.tool : 0));
  l.push([K.open.how, turn], ['вынуть мёртвую деталь', MOVE.out], ['в дыру', MOVE.drop], ['взять новую из ящика', MOVE.part], ['вставить', MOVE.press], ['закрыть', turn]);
  l.push(['рычаг: стоит в зелёном', MOVE.test], ['метка мастера', MOVE.mark], ['обратно в лоток', MOVE.back]);
  return l;
};
const timeOf = (k) => { const l = steps(k); return {motions: l.length, hands_s: r2(sum(l.map((q) => q[1]))), all_s: Math.round(sum(l.map((q) => q[1])) + AIM * (l.length - 1))}; };
const mean = (f) => sum(easy.map((q) => q.share * f(q))) / shareEasy;
const partsNow = BREAKS * aid.shelf.units / aid.shelf.gives, partsThen = BREAKS * ((1 - shareEasy) * aid.shelf.units / aid.shelf.gives + shareEasy * quarter);
const wayLen = (pts) => sum(pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])));
const first = sum(easy.filter((q) => ['fuse', 'contact'].includes(q.unit)).map((q) => q.share)) / shareEasy;
const commonest = [...easy].sort((a, b) => b.share - a.share)[0];
const COUNT = {
  breaks_h: BREAKS, simple_share: r3(shareEasy), simple_h: r2(BREAKS * shareEasy), first_piece_share: r3(first),
  tray_fills_min: Math.round(6 / (BREAKS * shareEasy) * 60), unit_s: Math.round(mean((q) => timeOf(q.unit).all_s)), tray_s: Math.round(6 * mean((q) => timeOf(q.unit).all_s)),
  pay_unit: r2(mean((q) => pay(q.price))), pay_tray: Math.round(6 * mean((q) => pay(q.price))), pay_h_all: Math.round(BREAKS * shareEasy * mean((q) => pay(q.price))),
  parts_h_now: r3(partsNow), parts_h_with_bench: r3(partsThen), saved_share: r3(1 - partsThen / partsNow),
  commonest: commonest.key, shelf_lasts_h: r2(aid.shelf.start / (BREAKS * commonest.share)), drawer_lasts_h: r2(Math.min(...Object.keys(PARTS).filter((p) => need[p] > 0.001).map((p) => PARTS[p].cap / need[p]))),
  need_h: Object.fromEntries(Object.entries(need).map(([k, v]) => [k, r2(v)])), way_to_shelf_m: r2(wayLen(WAYS.shelf.pts)),
};

// ---------- the checks ----------

const tests = [], ok = (name, good, say = '') => tests.push({name, good: !!good, say});
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.005);
const P = build(), sol = (id) => P.solids.find((s) => s.id === id), spot = (id) => P.spots.find((s) => s.id === id);
const over = (a, b, g = 0) => a.min[0] < b.max[0] + g && a.max[0] > b.min[0] - g && a.min[1] < b.max[1] && a.max[1] > b.min[1] && a.min[2] < b.max[2] + g && a.max[2] > b.min[2] - g;
const table = sol('garage_bench_top');
ok('стол в игре там, где в плане', table && same(table.min, TOP.min) && same(table.max, TOP.max));
ok('табурет стоит лицом к верстаку', same(spot('garage_seat').pos, [12.6, 0.46, -3.9]) && Math.abs(spot('garage_seat').yaw % 360) < 1);
ok('полка запасных там же', same(spot('garage_spares').pos, [-7.1, 0, -8.98]));
for (const id of ['garage_master', 'garage_fitter']) { const q = PEOPLE.find((p) => p.id === id); ok(`${id} на своём месте`, same(spot(id).pos, q.at)); }

for (const t of THINGS) ok(`${t.name}: на столе`, t.min[0] >= TOP.min[0] && t.max[0] <= TOP.max[0] && t.min[2] >= TOP.min[2] && t.max[2] <= TOP.max[2] && t.min[1] === Y);
const list = [...THINGS, LAMP.post];
for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (over(list[i], list[j])) ok(`${list[i].name} и ${list[j].name} не пересекаются`, false);
ok('вещи на столе не пересекаются', !tests.some((t) => !t.good && / не пересекаются$/.test(t.name)), `${list.length} вещей`);
const h = HOLE.round / 2, holeBox = {min: [HOLE.at[0] - h, Y, HOLE.at[2] - h], max: [HOLE.at[0] + h, Y + 0.01, HOLE.at[2] + h]};
ok('дыра не под вещами', THINGS.every((t) => !over(holeBox, t)));
ok('ведро под столом', HOLE.bucket.min[0] >= TOP.min[0] && HOLE.bucket.max[1] < Y - 0.1 && HOLE.at[0] - h > HOLE.bucket.min[0] && HOLE.at[0] + h < HOLE.bucket.max[0] && HOLE.at[2] - h >= HOLE.bucket.min[2] && HOLE.at[2] + h <= HOLE.bucket.max[2]);
const trayBox = (k) => { const p = TRAY.places[k]; return {min: p, max: [p[0] + TRAY.size[0], p[1] + TRAY.size[2], p[2] + TRAY.size[1]]}; };
ok('два лотка встают друг за другом', !over(trayBox('work'), trayBox('next')) && trayBox('next').max[2] <= SLOT.max[2] + 0.021 && trayBox('work').min[2] >= SLOT.min[2]);
ok('гнёзда помещаются в лоток', TRAY.nest[0] * TRAY.cols <= TRAY.size[0] && TRAY.nest[1] * TRAY.rows <= TRAY.size[1]);
ok('ячейки помещаются в ящик', DRAWER.cell[0] * DRAWER.cols <= DRAWER.max[0] - DRAWER.min[0] + 1e-9 && DRAWER.cell[1] * DRAWER.rows <= DRAWER.max[2] - DRAWER.min[2] + 1e-9 && sum(Object.values(PARTS).map((p) => p.cells)) === DRAWER.cols * DRAWER.rows, `${DRAWER.cols * DRAWER.rows} ячеек`);
ok('инструмент помещается на рейке', Object.keys(TOOLS).length * RACK.step <= RACK.max[0] - RACK.min[0] && Object.values(TOOLS).every((t) => t.len <= RACK.max[1] - Y));

ok('все простые узлы известны и измерены', easy.length === 14 && easy.every((q) => MM[q.key]), `${easy.length} из ${simple.length}`);
for (const q of easy) { const s = [...MM[q.key]].sort((a, b) => b - a); if (s[0] > TRAY.nest[0] * 1000 || s[1] > TRAY.nest[1] * 1000 || s[1] > HOLDER.opens * 1000) ok(`${q.key} входит в гнездо и в губки`, false, s.join('×')); }
ok('каждый узел входит в гнездо лотка и в губки', !tests.some((t) => !t.good && /губки$/.test(t.name)), `самый длинный ${Math.max(...Object.values(MM).flat())} мм`);

const [sx, sy, sz] = MAN.shoulder, dist = (p) => Math.min(...[-1, 1].map((k) => Math.hypot(p[0] - MAN.pos[0] - k * sx, p[1] - sy, p[2] - MAN.pos[2] - sz)));
const HANDS = {holder: HOLDER.work, lever: LEVER.hand, hole: HOLE.at, paint: PAINT.hand};
for (let c = 0; c < DRAWER.cols; c++) for (let r = 0; r < DRAWER.rows; r++) HANDS[`cell_${r * DRAWER.cols + c + 1}`] = [r3(DRAWER.max[0] - (c + 0.5) * DRAWER.cell[0]), 0.95, r3(DRAWER.max[2] - (r + 0.5) * DRAWER.cell[1])];
for (let c = 0; c < TRAY.cols; c++) for (let r = 0; r < TRAY.rows; r++) HANDS[`nest_${r * TRAY.cols + c + 1}`] = [r3(12.9 + 0.015 + (c + 0.5) * TRAY.nest[0]), 0.95, r3(-5.68 + 0.02 + (r + 0.5) * TRAY.nest[1])];
Object.keys(TOOLS).forEach((t, i) => { HANDS[`tool_${t}`] = [r3(RACK.max[0] - 0.07 - i * RACK.step), 1.08, -5.38]; });
const far = Object.entries(HANDS).map(([k, p]) => [k, r2(dist(p))]).sort((a, b) => b[1] - a[1]);
ok('до всего достаёт рука, не сходя с места', far[0][1] <= MAN.reach, `дальше всего ${far[0][0]}: ${far[0][1]} м`);

const eye = [MAN.pos[0], MAN.eye, MAN.pos[2]], angle = (p) => Math.atan2(p[1] - eye[1], Math.hypot(p[0] - eye[0], p[2] - eye[2])) * 180 / Math.PI, top = MAN.pitch + MAN.fov / 2, low = MAN.pitch - MAN.fov / 2;
ok('горизонт в кадре, когда смотришь на держатель', top >= 6, `верх кадра на ${top}° выше горизонта`);
ok('держатель и стрелка в кадре', [HOLDER.work, DIAL.face].every((p) => angle(p) > low + 6 && angle(p) < top), `держатель ${Math.round(angle(HOLDER.work))}°, стрелка ${Math.round(angle(DIAL.face))}°, низ кадра ${low}°`);
const ray = (p, z) => eye[1] + (p[1] - eye[1]) * (z - eye[2]) / (p[2] - eye[2]);
ok('узел в губках не закрывает стрелку', ray([12.6, DIAL.face[1] - DIAL.round / 2, DIAL.face[2]], HOLDER.max[2]) > HOLDER.work[1] + 0.05 || ray(DIAL.face, HOLDER.max[2]) > HOLDER.work[1] + 0.07, `луч к стрелке над держателем на ${Math.round((ray(DIAL.face, HOLDER.max[2]) - HOLDER.work[1]) * 100)} см`);
ok('на столе ничто не закрывает двор', THINGS.every((t) => t.max[1] < ray([t.max[0], 0.3, 2.9], t.max[2])), 'всё ниже луча к полу у края навеса');
ok('лампа выше кадра', angle(LAMP.head.min.map((v, i) => (i === 2 ? LAMP.head.max[2] : v))) > top || Math.atan2(LAMP.head.min[1] - eye[1], LAMP.head.max[2] - eye[2]) * 180 / Math.PI > top, `${Math.round(Math.atan2(LAMP.head.min[1] - eye[1], LAMP.head.max[2] - eye[2]) * 180 / Math.PI)}°`);

for (const q of easy) if (q.price - PART_PRICE - pay(q.price) < 1) ok(`${q.key}: гаражу остаётся хоть что-то`, false);
ok('гаражу остаётся с каждого узла', !tests.some((t) => !t.good && /хоть что-то$/.test(t.name)), easy.map((q) => q.price).filter((v, i, l) => l.indexOf(v) === i).sort((a, b) => a - b).map((p) => `${p}: детали ${PART_PRICE}, руки ${pay(p)}, гаражу ${p - PART_PRICE - pay(p)}`).join('; '));
ok('четверть запасной стоит целое число', Math.abs(quarterPrice - PART_PRICE) < 0.001, `${quarterPrice} кр`);
ok('починенная своя не дороже новой', easy.every((q) => tradeIn(q.price) < q.price), `в зачёт ${easy.map((q) => q.price).filter((v, i, l) => l.indexOf(v) === i).sort((a, b) => a - b).map((p) => `${p} → ${tradeIn(p)}`).join(', ')}`);
ok('утренний лоток: три слова, детали первого шага', new Set(FIRST.map((q) => q.needle)).size === 3 && FIRST.every((q) => easy.some((e) => e.key === q.key) && KINDS[q.key.split('/')[1]].parts[q.dead] && PARTS[q.dead].needle === q.needle && ['fuse', 'contact'].includes(q.key.split('/')[1])));
ok('ячейки и детали сходятся', Object.keys(PARTS).every((p) => CELLS.filter((c) => c === p).length === PARTS[p].cells) && Object.values(PARTS).every((p) => p.start <= p.cap), `утром ${sum(Object.values(PARTS).map((p) => p.start))} из ${sum(Object.values(PARTS).map((p) => p.cap))}`);
ok('доли причин складываются в сто', Object.values(KINDS).every((k) => sum(Object.values(k.parts)) === 100));
ok('у двух деталей одного узла стрелка разная', Object.values(KINDS).every((k) => { const l = Object.keys(k.parts).map((p) => PARTS[p].needle); return new Set(l).size === l.length; }));
ok('ящик вмещает ящик деталей с биржи', sum(Object.values(PARTS).map((p) => p.cap)) >= aid.shelf.gives * 4, `${sum(Object.values(PARTS).map((p) => p.cap))} мест, в ящике ${aid.shelf.gives * 4}`);

// The place with the new things: the game's own check, and the ways.
P.solid('body', NORTH.min, NORTH.max, {id: 'garage_north_box', style: 'none', hidden: true});
P.spot('use', 'garage_work', HOLDER.work, {yaw: 180});
const about = {flat: P.walkable ?? P.flat, roads: [], sizes: {}, quiet: true};
let whole = ''; try { if (dressed('garage')) dress(P, checkPlace(P, about)); bodies(P, 'garage'); checkPlace(P, about); } catch (e) { whole = e.message; }
ok('место с новыми вещами проходит проверку игры', !whole, whole.slice(0, 300));
const walls = P.solids.filter((s) => s.max[1] > 0.4 && s.min[1] < 1.7 && !s.ghost);
const blocked = (pts, r) => { const hit = new Set(); pts.slice(1).forEach((b, i) => { const a = pts[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (const s of walls) { const dx = Math.max(s.min[0] - x, 0, x - s.max[0]), dz = Math.max(s.min[2] - z, 0, z - s.max[2]); if (Math.hypot(dx, dz) < r - 1e-6) hit.add(s.id); } } }); return [...hit]; };
for (const [id, w] of Object.entries(WAYS)) if (w.pts) { const hit = blocked(w.pts, 0.3); ok(`путь: ${w.name}`, !hit.length, hit.length ? hit.join(', ') : `${r2(wayLen(w.pts))} м`); }

for (const t of tests) console.log(`${t.good ? 'ok  ' : 'FAIL'} ${t.name}${t.say ? ` (${t.say})` : ''}`);
const failed = tests.filter((t) => !t.good).length; console.log(`${tests.length - failed} of ${tests.length} passed`);
if (process.argv.includes('--count')) { console.log(JSON.stringify(COUNT, null, 1)); for (const k of Object.keys(KINDS)) console.log(k, JSON.stringify(timeOf(k))); console.log(easy.map((q) => `${q.key} ${(q.share * 100).toFixed(1)}%`).join(', ')); }
if (!process.argv.includes('--write')) process.exit(failed ? 1 : 0);

// ---------- the drawings ----------

const INK = '#1f2a30', SOFT = '#6b7880', PAPER = '#f6f3ec', LINE = '#c9c4b8', OR = '#d9701c', RED = '#c8402f', GREEN = '#3b8f5a', BLUE = '#2f7fb8', STEEL = '#aab4ba';
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const T = (x, y, t, o = {}) => `<text x="${r2(x)}" y="${r2(y)}" font-size="${o.s ?? 16}" fill="${o.c ?? INK}" text-anchor="${o.a ?? 'start'}"${o.w ? ` font-weight="${o.w}"` : ''}${o.r ? ` transform="rotate(${o.r} ${r2(x)} ${r2(y)})"` : ''}>${esc(t)}</text>`;
const B = (x, y, w, hh, o = {}) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(hh)}" rx="${o.r ?? 0}" fill="${o.f ?? 'none'}" stroke="${o.s ?? INK}" stroke-width="${o.w ?? 1.5}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`;
const L = (pts, o = {}) => `<polyline points="${pts.map((p) => `${r2(p[0])},${r2(p[1])}`).join(' ')}" fill="${o.f ?? 'none'}" stroke="${o.s ?? INK}" stroke-width="${o.w ?? 1.5}" stroke-linejoin="round" stroke-linecap="round"${o.d ? ` stroke-dasharray="${o.d}"` : ''}${o.o ? ` opacity="${o.o}"` : ''}/>`;
const G = (pts, o = {}) => `<polygon points="${pts.map((p) => `${r2(p[0])},${r2(p[1])}`).join(' ')}" fill="${o.f ?? 'none'}" stroke="${o.s ?? 'none'}" stroke-width="${o.w ?? 1}" stroke-linejoin="round"/>`;
const O = (x, y, r, o = {}) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${o.f ?? 'none'}" stroke="${o.s ?? INK}" stroke-width="${o.w ?? 1.5}"${o.d ? ` stroke-dasharray="${o.d}"` : ''}/>`;
const page = (w, hh, body, bg = PAPER) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" font-family="Segoe UI, Arial, sans-serif">\n<rect width="${w}" height="${hh}" fill="${bg}"/>\n${body.join('\n')}\n</svg>\n`;
const tip = (a, b, o = {}) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]), q = (k) => [b[0] - 11 * Math.cos(d + k), b[1] - 11 * Math.sin(d + k)]; return L([a, b], o) + G([b, q(0.4), q(-0.4)], {f: o.s ?? INK}); };
const dim = (a, b, t, o = {}) => { const v = Math.abs(a[0] - b[0]) < 1; return L([a, b], {s: SOFT, w: 1}) + [a, b].map((p) => (v ? L([[p[0] - 5, p[1]], [p[0] + 5, p[1]]], {s: SOFT, w: 1}) : L([[p[0], p[1] - 5], [p[0], p[1] + 5]], {s: SOFT, w: 1}))).join('') + (v ? T(a[0] + (o.dx ?? 8), (a[1] + b[1]) / 2 + 5, t, {s: 14, c: SOFT, a: o.a}) : T((a[0] + b[0]) / 2, a[1] + (o.dy ?? -8), t, {s: 14, c: SOFT, a: 'middle'})); };
/** A dial with its needle: what it says while a part is dead. */
const dialAt = (x, y, r, how, o = {}) => {
  const p = (deg, k) => [x + r * k * Math.cos(deg * Math.PI / 180), y - r * k * Math.sin(deg * Math.PI / 180)], arc = (a, b, k, c, w) => { const s = p(a, k), e = p(b, k); return `<path d="M ${r2(s[0])} ${r2(s[1])} A ${r2(r * k)} ${r2(r * k)} 0 0 1 ${r2(e[0])} ${r2(e[1])}" fill="none" stroke="${c}" stroke-width="${w}"/>`; };
  const l = [O(x, y, r, {f: '#fbfaf6', s: INK, w: o.w ?? 2}), arc(200, 70, 0.8, LINE, r * 0.09), arc(68, 22, 0.8, GREEN, r * 0.13)], n = (deg, c = INK, d = null) => L([[x, y], p(deg, 0.74)], {s: c, w: r * 0.05 + 0.6, d});
  if (how === 'lies') l.push(n(196)); if (how === 'green') l.push(n(45));
  if (how === 'shakes') l.push(n(150, SOFT, '3 3'), n(92, SOFT, '3 3'), n(121));
  if (how === 'slips') l.push(n(45, SOFT, '3 3'), n(135), L([p(60, 0.5), p(90, 0.52), p(118, 0.5)], {s: OR, w: 2}), G([p(128, 0.5), p(116, 0.42), p(114, 0.6)], {f: OR}));
  l.push(O(x, y, r * 0.08, {f: INK}));
  return l.join('');
};
const files = {};

// ----- plan.svg: the corner, the table from above, the section
{
  const l = [T(40, 52, 'Верстак простых узлов в гараже «Колесо»', {s: 30, w: 700}), T(40, 80, 'План угла, стол глазами мастера и разрез. Метры гаража: x на восток, z на юг. Серое стоит в игре, цветное новое.', {s: 16, c: SOFT})];
  // The corner.
  const s = 62, X = (x) => 40 + (x - 3.6) * s, Z = (z) => 120 + (z + 9.8) * s;
  l.push(T(40, 112, '1. Угол гаража', {s: 18, w: 700}));
  l.push(B(X(3.6), Z(-9), (14.4 - 3.6) * s, 18 * s, {f: '#ece8de', s: 'none'}));
  const grey = {f: '#cfd2d0', s: '#8b9498', w: 1};
  for (const q of build().solids) { if (q.max[0] < 3.6 || q.min[0] > 15.2 || q.min[2] > 9 || q.kind === 'canopy' || (q.kind === 'body')) continue; const x0 = Math.max(3.6, q.min[0]); l.push(B(X(x0), Z(q.min[2]), (q.max[0] - x0) * s, (q.max[2] - q.min[2]) * s, grey)); }
  l.push(B(X(4.6), Z(-6.1), 2.8 * s, 9 * s, {s: SOFT, d: '7 5', w: 1.2, r: 8}), T(X(6), Z(-1.2), 'место park_3', {a: 'middle', s: 14, c: SOFT}), T(X(6), Z(-1.2) + 19, '«Вол» носом во двор', {a: 'middle', s: 14, c: SOFT}));
  l.push(T(X(12.2), Z(-8.62), 'стеллаж «Инструмент»', {a: 'middle', s: 13, c: INK}), T(X(14.36), Z(-6.6), 'шкафы', {a: 'end', s: 13, c: SOFT}), T(X(14.3), Z(-3.15), 'чай', {a: 'end', s: 13, c: SOFT}), T(X(14.3), Z(-1.1), 'аренда', {a: 'end', s: 13, c: SOFT}));
  const col = {player: OR, shelf: GREEN, aid: BLUE};
  for (const [id, w] of Object.entries(WAYS)) if (w.pts) { const pts = w.pts.filter((p) => p[0] >= 3).map((p) => [X(Math.max(3.7, p[0])), Z(Math.min(9.0, p[1]))]); if (id === 'shelf') pts.push([X(3.7), Z(-8.35)]); const q = pts.filter((p) => p[1] <= Z(9.05) + 60); l.push(L(q.slice(0, -1), {s: col[id], w: 2.5, d: '9 6'}), tip(q[q.length - 2], q[q.length - 1], {s: col[id], w: 2.5})); }
  l.push(B(X(TOP.min[0]), Z(TOP.min[2]), 2.6 * s, 1 * s, {f: '#ffffff', s: INK, w: 2}));
  for (const t of [HOLDER, DRAWER, RACK, SLOT, DIAL]) l.push(B(X(t.min[0]), Z(t.min[2]), (t.max[0] - t.min[0]) * s, (t.max[2] - t.min[2]) * s, {f: t === HOLDER ? OR : '#f0c79f', s: OR, w: 1}));
  l.push(B(X(NORTH.min[0]), Z(NORTH.min[2]), 0.6 * s, 0.4 * s, {f: '#cfe0ec', s: BLUE}), T(X(11.3), Z(-3.85), 'ящик «На «Север»»', {s: 13, c: BLUE, a: 'end'}));
  const man = (x, z, yaw, c, name, dx, dy, a) => { const d = [-Math.sin(yaw * Math.PI / 180), -Math.cos(yaw * Math.PI / 180)]; return O(X(x), Z(z), 0.24 * s, {f: '#fff', s: c, w: 2.5}) + L([[X(x), Z(z)], [X(x + d[0] * 0.42), Z(z + d[1] * 0.42)]], {s: c, w: 2.5}) + T(X(x) + dx, Z(z) + dy, name, {s: 14, c, a, w: 600}); };
  l.push(man(12.6, -6.05, 180, OR, 'мастер', 0, -22, 'middle'), man(12.6, -3.9, 0, SOFT, 'водитель ждёт', -20, 24, 'end'), man(12.9, 0.4, 120, SOFT, 'Гоша', 22, 5), man(13.17, -4.3, 0, BLUE, 'Рем', 20, 6));
  l.push(G([[12.6, -6.05], [7.4, -2.8], [7.4, 2.9], [3.9, 9], [15.2, 9], [14.4, 2], [14.4, -3.75]].map((p) => [X(p[0]), Z(p[1])]), {f: '#d9701c18'}), T(X(11.2), Z(4.6), 'что видит мастер', {a: 'middle', s: 14, c: OR}));
  l.push(T(X(3.7), Z(-9.2) + 4, 'к полке запасных: ' + String(Math.round(COUNT.way_to_shelf_m)) + ' м', {s: 14, c: GREEN, w: 600}), T(X(9.4), Z(6.6), 'игрок', {s: 14, c: OR, a: 'end', w: 600}), T(X(10.4), Z(8.3), 'Рем с лотком снятых', {s: 14, c: BLUE, w: 600}), T(X(9.4), Z(9) + 22, 'край навеса, дальше двор и дорога', {a: 'middle', s: 14, c: SOFT}));
  l.push(dim([X(10.95), Z(-5.7)], [X(10.95), Z(-8.4)], '2,7', {dx: -8, a: 'end'}), dim([X(11.3), Z(-6.95)], [X(13.9), Z(-6.95)], '2,6'));
  // The table, the mender's eyes: south is up, his right hand is on the right.
  const k = 372, bx = 770, by = 150, U = (x) => bx + (13.9 - x) * k, W = (z) => by + (-4.7 - z) * k;
  const top_ = (t, o) => B(U(t.max[0]), W(t.max[2]), (t.max[0] - t.min[0]) * k, (t.max[2] - t.min[2]) * k, o);
  l.push(T(bx, 112, '2. Стол глазами мастера: юг сверху, правая рука справа', {s: 18, w: 700}), T(bx + 2.6 * k, 112, 'край столешницы 0,9 м от пола', {s: 14, c: SOFT, a: 'end'}));
  l.push(B(bx, by, 2.6 * k, 1.0 * k, {f: '#e3e6e5', s: INK, w: 2, r: 4}));
  l.push(top_(SLOT, {f: '#d5dad9', s: SOFT, w: 1}));
  for (const id of ['work', 'next']) { const t = trayBox(id); l.push(B(U(t.max[0]), W(t.max[2]), TRAY.size[0] * k, TRAY.size[1] * k, {f: id === 'work' ? '#ffffff' : '#f3f5f4', s: id === 'work' ? INK : SOFT, w: 2, r: 5})); for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) l.push(B(U(t.max[0]) + (0.018 + c * TRAY.nest[0]) * k, W(t.max[2]) + (0.024 + r * TRAY.nest[1]) * k, (TRAY.nest[0] - 0.008) * k, (TRAY.nest[1] - 0.008) * k, {f: '#e9ecea', s: '#9aa4a8', w: 1, r: 4})); }
  const tb = trayBox('work'), nestU = (c, r) => [U(tb.max[0]) + (0.018 + (c + 0.5) * TRAY.nest[0]) * k, W(tb.max[2]) + (0.024 + (r + 0.5) * TRAY.nest[1]) * k];
  const unitMark = (c, r, w, hh, done) => { const [x, y] = nestU(c, r); return B(x - w / 2 * k, y - hh / 2 * k, w * k, hh * k, {f: done ? '#e9b98a' : '#4a423b', s: INK, w: 1, r: 3}) + (done ? L([[x + w / 2 * k - 13, y - hh / 2 * k + 6], [x + w / 2 * k - 4, y - hh / 2 * k + 6]], {s: INK, w: 6}) + L([[x + w / 2 * k - 13, y - hh / 2 * k + 6], [x + w / 2 * k - 4, y - hh / 2 * k + 6]], {s: '#fff', w: 4}) : ''); };
  l.push(unitMark(0, 0, 0.088, 0.046, true), unitMark(1, 0, 0.076, 0.062, true), unitMark(0, 1, 0.148, 0.077, false), unitMark(1, 1, 0.088, 0.046, false), unitMark(0, 2, 0.066, 0.063, false));
  l.push(top_(HOLDER, {f: '#c4cccf', s: INK, w: 2, r: 5}), B(U(12.6) - 0.075 * k, W(-5.42) - 0.03 * k, 0.15 * k, 0.06 * k, {f: '#4a423b', r: 3}), B(U(12.6) - 0.1 * k, W(-5.42) - 0.045 * k, 0.022 * k, 0.09 * k, {f: OR}), B(U(12.6) + 0.078 * k, W(-5.42) - 0.045 * k, 0.022 * k, 0.09 * k, {f: OR}));
  l.push(top_(LEVER, {f: OR, s: INK, r: 3}), dialAt(U(12.6), W(-5.02), 0.075 * k, 'shakes'), top_(DIAL, {s: SOFT, w: 1}));
  l.push(O(U(HOLE.at[0]), W(HOLE.at[2]), HOLE.round / 2 * k, {f: '#20262a', w: 3, s: SOFT}), O(U(12.8), W(-5.615), 0.03 * k, {f: '#fff'}));
  const put = CELLS.map((n, i) => ({n, x: U(DRAWER.max[0] - (i % 4) * DRAWER.cell[0]), y: W(DRAWER.max[2]) + Math.floor(i / 4) * 0.12 * k}));
  put.forEach((c, i) => { l.push(B(c.x, c.y, 0.1 * k, 0.12 * k, {f: '#fff', s: INK, w: 1.2, r: 2}), part(c.n, c.x + 0.05 * k, c.y + 0.05 * k, 0.6, false), T(c.x + 0.05 * k, c.y + 0.112 * k, PARTS[c.n].name.toLowerCase(), {s: 8.5, a: 'middle', c: INK})); });
  l.push(top_(RACK, {f: '#8f999e', s: INK, w: 1, r: 3})); Object.entries(TOOLS).forEach(([id], i) => { const x = U(RACK.max[0] - 0.07 - i * RACK.step); l.push(O(x, W(-5.38), 7, {f: OR, w: 1})); });
  l.push(top_(CARD, {f: '#c9b27a', s: INK, w: 1, r: 2}), T(U(12.3), W(-5.02) + 5, 'памятка', {s: 12, a: 'middle'}));
  l.push(B(U(12.11), W(-4.92), 0.22 * k, 0.16 * k, {f: '#fdfdf6', s: SOFT, w: 1}), T(U(12.0), W(-5.0) + 4, 'записка', {s: 11, a: 'middle', c: SOFT}), B(U(13.64), W(-5.44), 0.25 * k, 0.12 * k, {f: '#cfd2d0', s: SOFT, w: 1, r: 3}), T(U(13.515), W(-5.5) + 4, 'радио', {s: 11, a: 'middle', c: SOFT}), O(U(13.5), W(-5.0), 13, {f: '#cfd2d0', s: SOFT, w: 1}), O(U(11.42), W(-4.8), 7, {f: '#f0c040', w: 1.2}), L([[U(11.42), W(-4.8)], [U(12.6), W(-5.2)]], {s: '#d0a020', w: 2, d: '6 5'}), B(U(12.85), W(-5.14), 0.5 * k, 0.12 * k, {s: '#d0a020', d: '6 5', w: 1.6}));
  // Names: a number on the thing, the words under the table.
  const yb = by + k + 40, NAMES = [
    [13.21, -5.215, 'Лоток на шесть узлов', '0,36 × 0,42; въезжает со двора, уходит на полку'], [12.7, -5.33, 'Держатель', 'губки до 0,17 м; центр на высоте 1,1'], [12.3, -5.6, 'Дыра «Лом»', '⌀ 0,11, ведро под столом'],
    [11.77, -5.55, 'Ящик малых деталей', 'восемь ячеек 0,1 × 0,12, 42 места'], [11.77, -5.38, 'Рейка', 'отвёртка, крючок, ключ; не выше 1,15'], [12.41, -5.25, 'Рычаг «Проба»', 'держать полторы секунды'],
    [12.76, -5.02, 'Стрелка', '⌀ 0,16, наклон 20°, высота 1,04'], [12.8, -5.53, 'Метка мастера', 'белой эмалью на годном узле: чья рука'], [11.52, -4.86, 'Лампа', 'горит, пока есть что чинить; низ 1,93'],
  ];
  NAMES.forEach(([x, z, t, u], i) => { const badge = (px, py) => O(px, py, 12, {f: INK, s: '#fff', w: 1.5}) + T(px, py + 5, String(i + 1), {s: 14, c: '#fff', a: 'middle', w: 700}), tx = bx + 14 + (i % 3) * 335, ty = yb + Math.floor(i / 3) * 50; l.push(badge(U(x), W(z)), badge(tx, ty), T(tx + 20, ty, t, {s: 15, w: 600}), T(tx + 20, ty + 18, u, {s: 13, c: SOFT})); });
  // The section.
  const q = 178, cx = 800, cy = 1218, SX = (z) => cx + (z + 6.7) * q, SY = (y) => cy - y * q;
  l.push(T(bx, 760, '3. Разрез: мастер смотрит на юг, во двор', {s: 18, w: 700}));
  l.push(L([[SX(-6.7), SY(0)], [SX(-1.55), SY(0)]], {w: 2}), B(SX(-5.7), SY(0.9), 1.0 * q, 0.06 * q, {f: '#d5dad9'}), L([[SX(-5.62), SY(0.84)], [SX(-5.62), SY(0)]], {s: SOFT}), L([[SX(-4.78), SY(0.84)], [SX(-4.78), SY(0)]], {s: SOFT}));
  const sec = (t, f) => B(SX(t.min[2]), SY(t.max[1]), (t.max[2] - t.min[2]) * q, (t.max[1] - t.min[1]) * q, {f, s: INK, w: 1.2}); l.push(sec(HOLDER, OR), sec(DIAL, '#fff'), sec(LAMP.head, '#f0c040'), sec(HOLE.bucket, '#8f999e'), L([[SX(-4.8), SY(0.9)], [SX(-4.8), SY(1.98)], [SX(-5.2), SY(1.98)]], {w: 2}));
  const fig = (z, eyeY, dir) => [O(SX(z), SY(eyeY + 0.02), 0.13 * q, {f: '#fff', w: 2}), L([[SX(z), SY(eyeY - 0.11)], [SX(z), SY(eyeY - 0.75)]], {w: 9, s: '#d8d2c4'}), L([[SX(z), SY(eyeY - 0.75)], [SX(z - 0.05), SY(0)]], {w: 8, s: '#d8d2c4'}), L([[SX(z), SY(eyeY - 0.23)], [SX(z + dir * 0.28), SY(eyeY - 0.5)], [SX(z + dir * 0.58), SY(1.12)]], {w: 5, s: '#b9b2a2'})];
  const E0 = [-6.05, 1.65], to = (deg, len) => [SX(E0[0] + Math.cos(deg * Math.PI / 180) * len), SY(E0[1] + Math.sin(deg * Math.PI / 180) * len)];
  l.push(G([[SX(E0[0]), SY(E0[1])], to(top, 4.57), [SX(-1.55), SY(0)], to(low, 2.04)], {f: '#d9701c18'}), L([[SX(E0[0]), SY(E0[1])], to(top, 4.6)], {s: OR, w: 1.2, d: '6 5'}), L([[SX(E0[0]), SY(E0[1])], to(low, 2.04)], {s: OR, w: 1.2, d: '6 5'}), L([[SX(E0[0]), SY(E0[1])], to(0, 4.5)], {s: SOFT, w: 1, d: '3 5'}), ...fig(-6.05, 1.65, 1));
  l.push(T(SX(-1.6), SY(1.65) - 6, 'горизонт', {s: 13, c: SOFT, a: 'end'}), T(SX(-1.6), to(top, 4.4)[1] - 8, `верх кадра: ${top}° над горизонтом`, {s: 14, c: OR, a: 'end'}), T(SX(-3.35), SY(1.2), 'лоток, стрелка и двор видны вместе', {s: 14, c: INK}));
  l.push(B(SX(-4.12), SY(0.46), 0.44 * q, 0.46 * q, {f: '#e3e6e5', s: SOFT, w: 1}), T(SX(-3.9), SY(0.2), 'табурет', {s: 13, a: 'middle', c: SOFT}));
  l.push(dim([SX(-6.05), SY(-0.09)], [SX(-5.7), SY(-0.09)], '0,35', {dy: 20}), dim([SX(-5.7), SY(-0.09)], [SX(-4.7), SY(-0.09)], '1,0', {dy: 20}), dim([SX(-4.62), SY(0)], [SX(-4.62), SY(0.9)], '0,9'), T(SX(-5.0), SY(2.06), 'лампа 1,93', {s: 13, c: SOFT, a: 'middle'}));
  files['plan.svg'] = page(1780, 1290, l);
}

/** A small part, about 40 px wide at k = 1; dead ones are black and hurt. */
function part(id, x, y, k = 1, dead = false) {
  const c = (a, b) => (dead ? b : a), q = [], p = (l) => l.map(([a, b]) => [x + a * k, y + b * k]), w = 1.2 * Math.min(1.6, Math.max(0.8, k));
  if (id === 'insert') { q.push(B(x - 20 * k, y - 7 * k, 40 * k, 14 * k, {f: c('#dff1f4', '#5a534c'), r: 3 * k, w}), B(x - 24 * k, y - 8 * k, 9 * k, 16 * k, {f: c('#d8a24a', '#6b5b45'), r: 2 * k, w}), B(x + 15 * k, y - 8 * k, 9 * k, 16 * k, {f: c('#d8a24a', '#6b5b45'), r: 2 * k, w})); q.push(dead ? L(p([[-14, 0], [-5, -2]]), {s: '#ffa24a', w: 1.6 * k}) + L(p([[14, 0], [6, 3]]), {s: '#ffa24a', w: 1.6 * k}) : L(p([[-15, 0], [-7, -3], [0, 3], [7, -3], [15, 0]]), {s: '#c05a20', w: 1.6 * k})); }
  if (id === 'copper') for (const s of [-1, 1]) q.push(G(p([[s * 5, -15], [s * 17, -15], [s * 17, 6], [s * 11, 15], [s * 5, 6]]), {f: c('#d98442', '#6d4a30'), s: INK, w}), dead ? O(x + s * 8 * k, y - 4 * k, 3 * k, {f: '#14100d', w: 0.6}) + O(x + s * 13 * k, y + 4 * k, 2.2 * k, {f: '#14100d', w: 0.6}) : '');
  if (id === 'spring') { const n = dead ? 4 : 6, hh = dead ? 14 : 30; const pts = []; for (let i = 0; i <= n * 2; i++) pts.push([(i % 2 ? 1 : -1) * 10, -hh / 2 + hh * i / (n * 2)]); q.push(L(p(pts), {s: c('#7d8a92', '#3f4f78'), w: 3.2 * k})); }
  if (id === 'mesh') { q.push(B(x - 18 * k, y - 15 * k, 36 * k, 30 * k, {f: c('#eef3f3', '#8d8378'), w: w * 1.6, r: 2 * k})); if (!dead) for (let i = 1; i < 6; i++) q.push(L(p([[-18 + i * 6, -15], [-18 + i * 6, 15]]), {s: '#9fb0b5', w: 0.9}), i < 5 ? L(p([[-18, -15 + i * 6], [18, -15 + i * 6]]), {s: '#9fb0b5', w: 0.9}) : ''); else for (const [a, b, r] of [[-8, -5, 6], [5, 3, 8], [-5, 8, 5], [9, -8, 4]]) q.push(O(x + a * k, y + b * k, r * k, {f: '#6f655a', s: 'none'})); }
  if (id === 'tube') { q.push(B(x - 22 * k, y - 6 * k, 44 * k, 12 * k, {f: c('#3a4147', '#2a2320'), r: 6 * k, w})); for (let i = -3; i <= 3; i++) q.push(L(p([[i * 6 - 2, -6], [i * 6 + 2, 6]]), {s: c('#a9b4ba', '#5c5148'), w: 1.4})); if (dead) q.push(G(p([[-5, -7], [-9, -15], [0, -9], [6, -16], [6, -7], [2, 0]]), {f: '#c9743a', s: INK, w: 1})); }
  if (id === 'ring') q.push(`<ellipse cx="${r2(x)}" cy="${r2(y)}" rx="${r2(14 * k)}" ry="${r2(c(14, 9) * k)}" fill="none" stroke="${c('#e0b020', '#8a7430')}" stroke-width="${r2(5 * k)}"/>`, dead ? L(p([[9, -10], [13, -2]]), {s: PAPER, w: 3.4 * k}) : '');
  if (id === 'coal') for (const s of [-1, 1]) q.push(B(x + (s * 9 - 6) * k, y - 15 * k, 12 * k, 9 * k, {f: '#c99a4a', w}), B(x + (s * 9 - 6) * k, y - 6 * k, 12 * k, c(20, 4 + s * 1.5) * k, {f: '#2b2b2d', w}));
  return q.join('');
}

// ----- units.svg: five kinds, how each opens, which of the two parts is dead
{
  const l = [T(40, 54, 'Пять узлов: чем открыть и что внутри', {s: 30, w: 700}), T(40, 82, 'В каждом две малые детали, мёртвая одна. Какая, говорит стрелка ещё до того, как узел открыт, и следы, когда открыт.', {s: 16, c: SOFT})];
  // The language of the needle.
  let x = 40; for (const id of ['lies', 'shakes', 'slips', 'green']) { l.push(dialAt(x + 52, 160, 50, id), T(x + 118, 146, NEEDLE[id].name, {s: 20, w: 700}), T(x + 118, 170, NEEDLE[id].means.split(': ')[0], {s: 15, c: SOFT}), T(x + 118, 190, NEEDLE[id].means.split(': ')[1] ?? '', {s: 15, c: SOFT})); x += 425; }
  l.push(L([[40, 238], [1740, 238]], {s: LINE}));
  const w = 340, y0 = 262;
  Object.entries(KINDS).forEach(([id, K], i) => {
    const x0 = 40 + i * w, cx = x0 + (w - 24) / 2, l2 = easy.filter((q) => q.unit === id), t = timeOf(id);
    l.push(B(x0, y0, w - 24, 716, {f: '#fffdf8', s: LINE, r: 10}), T(x0 + 18, y0 + 34, K.name, {s: 22, w: 700}), T(x0 + w - 42, y0 + 33, `${l2.length} из 14`, {s: 14, c: SOFT, a: 'end'}));
    // Shut.
    const yy = y0 + 120; l.push(shut(id, cx, yy));
    l.push(T(x0 + 18, y0 + 212, 'Открыть', {s: 13, c: SOFT}), T(x0 + 18, y0 + 233, K.open.how, {s: 15}), T(x0 + 18, y0 + 253, `${K.tool ? `${TOOLS[K.tool].name}, рука берёт сама` : 'рукой'}`, {s: 14, c: OR}));
    // Two parts, whole and dead, with what the needle does.
    Object.entries(K.parts).forEach(([p, share], j) => { const yp = y0 + 282 + j * 186, D_ = PARTS[p]; l.push(B(x0 + 12, yp, w - 48, 176, {f: '#f4f1e8', s: 'none', r: 8}), T(x0 + 26, yp + 26, D_.name, {s: 17, w: 700}), T(x0 + w - 50, yp + 26, `мёртвая в ${share} из 100`, {s: 13, c: SOFT, a: 'end'}), part(p, x0 + 66, yp + 78, 1.45, false), tip([x0 + 110, yp + 78], [x0 + 134, yp + 78], {s: SOFT}), part(p, x0 + 178, yp + 78, 1.45, true), dialAt(x0 + 262, yp + 78, 30, D_.needle), T(x0 + 262, yp + 126, NEEDLE[D_.needle].name, {s: 14, w: 600, a: 'middle'}), T(x0 + 26, yp + 137, D_.look, {s: 13, c: SOFT}), T(x0 + 26, yp + 158, D_.dead, {s: 13, c: RED})); });
    l.push(T(x0 + 18, y0 + 676, `${t.motions} движений, около ${t.all_s} секунд`, {s: 15, w: 600}), T(x0 + 18, y0 + 698, `проба: ${K.probe}`, {s: 14, c: SOFT}));
  });
  files['units.svg'] = page(1780, 1006, l);
}
function shut(id, x, y) {
  const q = [];
  if (id === 'fuse') q.push(B(x - 60, y - 26, 120, 52, {f: '#ece5d6', r: 6, w: 2}), B(x - 80, y - 14, 24, 28, {f: '#d98442', w: 1.6}), B(x + 56, y - 14, 24, 28, {f: '#d98442', w: 1.6}), O(x, y, 21, {f: OR, w: 2}), B(x - 4, y - 21, 8, 42, {f: '#b7580f', w: 1}), `<path d="M ${x - 30} ${y - 44} A 50 50 0 0 1 ${x + 30} ${y - 44}" fill="none" stroke="${INK}" stroke-width="2"/>`, G([[x + 38, y - 36], [x + 23, y - 40], [x + 32, y - 51]], {f: INK}));
  if (id === 'contact') q.push(B(x - 52, y - 32, 104, 60, {f: '#e08a3a', r: 10, w: 2}), B(x - 58, y - 8, 116, 12, {f: '#39424a', r: 3}), B(x - 30, y + 28, 18, 22, {f: '#d98442'}), B(x + 12, y + 28, 18, 22, {f: '#d98442'}), O(x - 36, y - 20, 7, {f: '#d5dad9'}), O(x + 36, y - 20, 7, {f: '#d5dad9'}), L([[x - 41, y - 20], [x - 31, y - 20]]), L([[x + 31, y - 20], [x + 41, y - 20]]), L([[x, y - 32], [x + 8, y - 54], [x + 40, y - 62]], {w: 13, s: '#c56f22'}));
  if (id === 'filter') q.push(B(x - 86, y - 34, 172, 68, {f: '#d5dad9', r: 6, w: 2}), B(x - 58, y - 24, 116, 48, {f: '#eef3f3', w: 1.4}), ...[-1, 1].map((s) => B(x + s * 74 - 9, y - 15, 18, 30, {f: OR, r: 4, w: 1.6}))); if (id === 'filter') for (let i = 1; i < 10; i++) q.push(L([[x - 58 + i * 11.6, y - 24], [x - 58 + i * 11.6, y + 24]], {s: '#9fb0b5', w: 1}));
  if (id === 'hose') q.push(`<path d="M ${x - 70} ${y + 30} C ${x - 66} ${y - 60}, ${x + 66} ${y - 60}, ${x + 70} ${y + 30}" fill="none" stroke="#2f353a" stroke-width="20"/>`, `<path d="M ${x - 70} ${y + 30} C ${x - 66} ${y - 60}, ${x + 66} ${y - 60}, ${x + 70} ${y + 30}" fill="none" stroke="#a9b4ba" stroke-width="20" stroke-dasharray="2 8" opacity=".7"/>`, ...[-1, 1].map((s) => B(x + s * 70 - 17, y + 26, 34, 22, {f: '#d8a24a', r: 3, w: 1.8})), L([[x - 70, y + 26], [x - 70, y + 48]], {w: 1}), L([[x + 70, y + 26], [x + 70, y + 48]], {w: 1}));
  if (id === 'brush') q.push(B(x - 48, y - 24, 96, 40, {f: '#d8a24a', r: 5, w: 2}), B(x - 34, y + 16, 26, 26, {f: '#2b2b2d'}), B(x + 8, y + 16, 26, 26, {f: '#2b2b2d'}), L([[x - 26, y - 24], [x - 26, y - 44], [x + 26, y - 44], [x + 26, y - 24]], {w: 7, s: OR}));
  return q.join('');
}

// ----- eye.svg: a rough look with the mender's eyes, to check the background
{
  const Wd = 1600, Ht = 900, f = Ht / 2 / Math.tan(MAN.fov / 2 * Math.PI / 180);
  const look = (turnDeg, pitchDeg) => {
  const turn = turnDeg * Math.PI / 180, pt = pitchDeg * Math.PI / 180;
  const cam = (p) => { const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2]; const fz = dz * Math.cos(turn) - dx * Math.sin(turn), rx = -(dx * Math.cos(turn) + dz * Math.sin(turn)); return [rx, dy * Math.cos(pt) - fz * Math.sin(pt), fz * Math.cos(pt) + dy * Math.sin(pt)]; };
  const clip = (l) => { const n = 0.12, o = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; if (a[2] > n) o.push(a); if ((a[2] > n) !== (b[2] > n)) { const t = (n - a[2]) / (b[2] - a[2]); o.push(a.map((v, j) => v + (b[j] - v) * t)); } }); return o; };
  const scr = (c) => [Wd / 2 + c[0] / c[2] * f, Ht / 2 - c[1] / c[2] * f];
  const poly = (l, fill, s = 'none', w = 1) => { const c = clip(l.map(cam)); return c.length > 2 ? G(c.map(scr), {f: fill, s, w}) : ''; };
  const at = (p) => scr(cam(p)), shade = (hex, k) => `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('')}`;
  const cube = (a, b, c, line = '#00000055') => { const [x0, y0, z0] = a, [x1, y1, z1] = b, q = []; const F = [];
    if (eye[1] > y1) F.push([[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], 1.12]); if (eye[1] < y0) F.push([[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 0.45]);
    if (eye[0] > x1) F.push([[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 0.82]); if (eye[0] < x0) F.push([[[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], 0.72]);
    if (eye[2] < z0) F.push([[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0.95]);
    for (const [p, k] of F) q.push(poly(p, shade(c, k), line, 1)); return q.join(''); };
  const person = (x, z, c, sit = 0) => { const d = Math.hypot(x - eye[0], z - eye[2]), p = at([x, 1.62 - sit, z]), b = at([x, sit ? 0.5 : 0.05, z]), k = f / d; return L([[b[0], b[1]], [p[0], p[1] + 0.3 * k]], {s: c, w: 0.42 * k}) + O(p[0], p[1], 0.15 * k, {f: shade(c, 1.25), s: 'none'}) + B(p[0] - 0.1 * k, p[1] - 0.06 * k, 0.2 * k, 0.1 * k, {f: '#1c2a33', s: 'none', r: 3}); };
  const l = [];
  const hz = at([eye[0], eye[1], 4000]); l.push(B(-10, hz[1], Wd + 20, Ht, {f: '#8a8882', s: 'none'}));
  l.push(poly([[-200, 0, 9], [200, 0, 9], [200, 0, 400], [-200, 0, 400]], '#97958f'), poly([[-3.5, 0.01, 32], [3.5, 0.01, 32], [-60, 0.01, 240], [-90, 0.01, 240]], '#6d6c68'), poly([[-30, 0.01, 13.4], [30, 0.01, 13.4], [30, 0.01, 33.4], [-30, 0.01, 33.4]], '#7d7c77'));
  for (const [x, z, r] of [[30, 60, 5], [14, 90, 9], [-8, 70, 3], [40, 140, 14], [-40, 120, 8]]) { const p = at([x, 0, z]), k = f / Math.hypot(x - eye[0], z - eye[2]); l.push(`<ellipse cx="${r2(p[0])}" cy="${r2(p[1])}" rx="${r2(r * k)}" ry="${r2(r * k * 0.09)}" fill="#6f6d68"/>`); }
  l.push(poly([[-15, 0.02, -9], [14.4, 0.02, -9], [14.4, 0.02, 9], [-15, 0.02, 9]], '#4b4a45')); for (let z = -4; z < 9; z += 2.4) l.push(poly([[-15, 0.025, z], [14.4, 0.025, z], [14.4, 0.025, z + 0.03], [-15, 0.025, z + 0.03]], '#3b3a36')); for (const x of [3.2, 7.8]) l.push(poly([[x - 0.06, 0.03, -6.4], [x + 0.06, 0.03, -6.4], [x + 0.06, 0.03, 6.6], [x - 0.06, 0.03, 6.6]], '#c9a02a')); l.push(poly([[-14.4, 0.03, 8.4], [14.4, 0.03, 8.4], [14.4, 0.03, 8.8], [-14.4, 0.03, 8.8]], '#c9a02a'));
  l.push(cube([10.5, 0, 19.9], [10.7, 9, 20.1], '#8b9498'), cube([6.6, 1.2, 26.9], [8.2, 2.6, 27.1], '#d9701c'), person(3, 10.4, '#b9a55a'));
  // The rescue rover, the columns, the truck.
  l.push(cube([-7.9, 0.45, 16], [-4.2, 1.3, 18], '#e6e2d6'), cube([-7.2, 1.3, 16.2], [-5.6, 1.95, 17.8], '#39424a'));
  l.push(cube([4.4, 0, 7.6], [5, 6.4, 8.2], '#5a6268'), cube([14.4, 0, 7.6], [15, 6.4, 8.2], '#5a6268'));
  const wheel = (z) => { const p = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * Math.PI; p.push([7.42, 0.62 + 0.62 * Math.sin(a), z + 0.62 * Math.cos(a)]); } const h2 = p.map((q) => [7.43, 0.62 + (q[1] - 0.62) * 0.5, z + (q[2] - z) * 0.5]); return poly(p, '#23272a', '#0008') + poly(h2, '#b9c0c4'); };
  l.push(cube([4.6, 0.75, -6.1], [7.4, 3.2, 0.3], '#d9d4c6'), cube([4.7, 0.6, 0.35], [7.4, 3.3, 2.9], '#e9e5da'), poly([[7.41, 1.9, 0.9], [7.41, 2.95, 0.9], [7.41, 2.95, 2.5], [7.41, 1.9, 2.75]], '#1e2a33'), poly([[7.41, 1.45, 0.35], [7.41, 1.6, 0.35], [7.41, 1.6, 2.9], [7.41, 1.45, 2.9]], '#e8a13a'), poly([[7.41, 1.0, -2.0], [7.41, 2.0, -2.0], [7.41, 2.0, -0.1], [7.41, 1.0, -0.1]], '#2c363d'), wheel(1.5), wheel(-2.6), wheel(-4.2));
  // The right wall with the poster, the desk, the tea; the people of the hall.
  l.push(poly([[14.4, 0, -9], [14.4, 6.4, -9], [14.4, 6.4, 2], [14.4, 0, 2]], '#70777a'), poly([[14.39, 1.2, -5.25], [14.39, 2.4, -5.25], [14.39, 2.4, -4.35], [14.39, 1.2, -4.35]], '#c8783a'), poly([[14.38, 1.0, -1.8], [14.38, 1.9, -1.8], [14.38, 1.9, -0.6], [14.38, 1.0, -0.6]], '#173240'), cube([13.52, 0, -3.6], [13.98, 1.5, -2.8], '#8f999e'));
  l.push(person(12.9, 0.4, '#4d86a8'), poly([[-15.6, 6.4, 9], [15.6, 6.4, 9], [15.6, 7.3, 9], [-15.6, 7.3, 9]], '#4c545a'));
  l.push(cube([12.38, 0, -4.12], [12.82, 0.46, -3.68], '#6a7278'), person(12.6, -3.9, '#c9c2b2', 0.42));
  // The table and all that stands on it, the far things first.
  l.push(cube(TOP.min.map((v, i) => (i === 1 ? 0.84 : v)), TOP.max, '#aeb6b9'), cube([11.9, Y, -5.08], [12.1, 0.91, -4.92], '#fdfdf6'), cube([13.44, Y, -5.06], [13.56, 1.0, -4.94], '#e8e8e4'));
  const tray3 = (id, units) => { const t = trayBox(id), q = [cube([t.min[0], Y, t.min[2]], [t.max[0], Y + 0.02, t.max[2]], '#d8dcda'), cube([t.min[0], Y, t.max[2] - 0.01], [t.max[0], Y + 0.07, t.max[2]], '#c3c9c7')]; for (let r = 2; r >= 0; r--) for (let c = 0; c < 2; c++) { const u = units[r * 2 + c]; if (!u) continue; const cx = t.max[0] - 0.015 - (c + 0.5) * TRAY.nest[0], cz = t.min[2] + 0.02 + (r + 0.5) * TRAY.nest[1]; q.push(cube([cx - u[0] / 2, Y + 0.02, cz - u[2] / 2], [cx + u[0] / 2, Y + 0.02 + u[1], cz + u[2] / 2], u[3])); if (u[4]) { const d = at([cx, Y + 0.022 + u[1], cz - u[2] / 4]); q.push(L([[d[0] - 8, d[1]], [d[0] + 8, d[1]]], {s: INK, w: 7}), L([[d[0] - 8, d[1]], [d[0] + 8, d[1]]], {s: '#fff', w: 5})); } } q.push(cube([t.min[0], Y, t.min[2]], [t.max[0], Y + 0.07, t.min[2] + 0.01], '#e2e6e4')); return q.join(''); };
  l.push(tray3('next', [[0.09, 0.03, 0.05, '#4a423b'], null, [0.06, 0.05, 0.05, '#4a423b']]));
  l.push(cube(DIAL.min, DIAL.max, '#5d676c')); { const c = at(DIAL.face), k = f / cam(DIAL.face)[2]; l.push(dialAt(c[0], c[1], DIAL.round / 2 * k, 'shakes')); }
  { const c = at([12.3, 0.97, -5.05]), k = f / cam([12.3, 0.97, -5.05])[2]; l.push(cube(CARD.min, [CARD.max[0], CARD.max[1], CARD.max[2]], '#c9b27a')); CARD.text.forEach((t, i) => l.push(T(c[0], c[1] - 0.03 * k + i * 0.036 * k, t, {s: r2(0.0215 * k), a: 'middle'}))); }
  l.push(cube(RACK.min, [RACK.max[0], 0.98, RACK.max[2]], '#6f7a80')); Object.values(TOOLS).forEach((t, i) => { const x = RACK.max[0] - 0.07 - i * RACK.step; l.push(cube([x - 0.006, 0.98, -5.386], [x + 0.006, 1.04, -5.374], '#d5dad9'), cube([x - 0.014, 1.04, -5.394], [x + 0.014, 1.14, -5.366], '#e07a1f')); });
  l.push(tray3('work', [null, [0.066, 0.05, 0.063, '#4a423b'], [0.148, 0.035, 0.077, '#4a423b'], [0.088, 0.025, 0.046, '#4a423b'], [0.088, 0.03, 0.046, '#e6c39a', 1], [0.076, 0.045, 0.062, '#e08a3a', 1]]));
  l.push(cube(DRAWER.min, [DRAWER.max[0], 0.92, DRAWER.max[2]], '#dfe3e1')); CELLS.forEach((n, i) => { const x = DRAWER.max[0] - (i % 4 + 0.5) * DRAWER.cell[0], z = DRAWER.max[2] - (Math.floor(i / 4) + 0.5) * 0.12, c = at([x, 0.94, z]), k = f / cam([x, 0.94, z])[2]; l.push(poly([[x - 0.047, 0.925, z - 0.056], [x + 0.047, 0.925, z - 0.056], [x + 0.047, 0.925, z + 0.056], [x - 0.047, 0.925, z + 0.056]], '#f6f7f5', '#7f8a8f'), part(n, c[0], c[1], 0.0017 * k)); });
  { const c = at(HOLE.at), k = f / cam(HOLE.at)[2]; l.push(`<ellipse cx="${r2(c[0])}" cy="${r2(c[1])}" rx="${r2(0.055 * k)}" ry="${r2(0.042 * k)}" fill="#15191c" stroke="#6f7a80" stroke-width="5"/>`); }
  l.push(cube([12.5, Y, -5.5], [12.7, 1.02, -5.34], '#7d888e'), cube(LEVER.min, [LEVER.max[0], 0.94, LEVER.max[2]], '#7d888e'), cube([12.4, 0.94, -5.36], [12.42, 1.06, -5.34], '#e07a1f'));
  l.push(cube([12.5, 1.02, -5.46], [12.52, 1.12, -5.38], '#e07a1f'), cube([12.68, 1.02, -5.46], [12.7, 1.12, -5.38], '#e07a1f'), cube([12.535, 1.05, -5.445], [12.665, 1.11, -5.395], '#e08a3a')); { const c = at([12.6, 1.112, -5.42]), k = f / cam([12.6, 1.112, -5.42])[2]; for (const s2 of [-1, 1]) l.push(O(c[0] + s2 * 0.03 * k, c[1], 0.011 * k, {f: '#d5dad9', w: 1})); }
  l.push(cube(PAINT.min, PAINT.max, '#f2f2ee'));
  return `<rect width="${Wd}" height="${Ht}" fill="#07090b"/>` + l.join('\n');
  };
  const frame = (y, body, words) => `<svg x="0" y="${y}" width="${Wd}" height="${Ht}" viewBox="0 0 ${Wd} ${Ht}">${body}</svg>` + T(20, y + Ht + 29, words, {s: 17, c: '#dfe7ec'});
  files['eye.svg'] = page(Wd, 2 * Ht + 88, [frame(0, look(10, MAN.pitch), 'Работа: глаза 1,65 м, взгляд вниз 22° и вправо 10°, угол зрения 64°. Двор, водитель и борт «Вола» в кадре. Форма вещей условная, место и размеры из plan.json.'), frame(Ht + 44, look(0, -42), 'Взгляд вниз 42°: видно всё, до чего идёт рука: лоток, метка, держатель, рычаг, дыра, ящик, рейка.')], '#101417');
}

// ----- plan.json
files['plan.json'] = `${JSON.stringify({
  about: 'The bench of simple units in the garage «Колесо» (place garage, metres: x east, y up, z south). Made by plan.mjs, which checks it against the game (42059380). A proposal of the schemes session, 2026-12-26; Alex has not looked.',
  table: {solid: 'garage_bench_top', ...TOP, keep: true}, man: {...MAN, spot: 'garage_work'}, things: THINGS, tray: TRAY, hole: HOLE, lamp: LAMP, north_box: NORTH, hands: HANDS, away: AWAY,
  kinds: KINDS, parts: PARTS, cells: CELLS, first_tray: FIRST, needle: NEEDLE, tools: TOOLS, moves_s: {...MOVE, aim: AIM}, steps: Object.fromEntries(Object.keys(KINDS).map((k) => [k, {...timeOf(k), list: steps(k)}])),
  units: easy.map((q) => ({key: q.key, name: `${q.name}, ${q.machine.toLowerCase()}`, price: q.price, part_price: PART_PRICE, pay: pay(q.price), trade_in: tradeIn(q.price), share: r3(q.share), mm: MM[q.key]})), north: simple.filter((q) => !q.simple).map((q) => q.key),
  people: PEOPLE, ways: WAYS, count: COUNT,
}, null, 1)}\n`;
for (const [n, t] of Object.entries(files)) writeFileSync(join(here, n), t);
console.log(`written: ${Object.keys(files).join(', ')}`);
