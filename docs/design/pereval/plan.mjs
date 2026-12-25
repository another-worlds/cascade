// The plan of «Перевал» with two crews and the dispatcher's board: numbers, checks, drawings.
//
//   node plan.mjs GAME_COPY            checks only
//   node plan.mjs GAME_COPY --write    checks, then writes plan.json, plan.svg, screen.svg
//
// GAME_COPY is a folder with two paths of the game's branch, taken read-only:
//   git archive origin/claude/2026-12-23-gameplay apps/mvp/tools/region crates/cascade-core/data | tar -x -C GAME_COPY
// The walls, docks, posts and seats are read from the game (hub.mjs) and compared with what the plan
// leans on; the finished place then goes through the game's own check of places (kit.mjs, checkPlace).
import {writeFileSync, readFileSync} from 'node:fs';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {dirname, join, resolve} from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const GAME = pathToFileURL(resolve(process.argv[2] ?? '.') + '/');
const R = new URL('apps/mvp/tools/region/', GAME);
const {checkPlace} = await import(new URL('kit.mjs', R)), {dress, dressed} = await import(new URL('daily.mjs', R)), {bodies} = await import(new URL('bodies.mjs', R));
const build = (await import(new URL('hub.mjs', R))).build;
const r2 = (v) => Math.round(v * 100) / 100;

// ---------- the numbers ----------

const N = 8, X = (i) => -31.5 + 9 * (i - 1); // docks 1…8, all at z 26
const TRUCK = {len: 9, wid: 2.8, hei: 3.3}, Z = 26, NOSE = Z + 4.5, TAIL = Z - 4.5;
const CELLS = [25.9, 24.55, 23.2]; // three rows of two crates, from the cab to the tail
const SIDE = 2.15; // the yellow line the game paints beside a truck
const WALK = {z: 33.7, band: [33.0, 34.4], from: -41, to: 37.2};
const V = 1.15; // m/s, how people of the game walk (pieces.mjs, people: v)
const HOUR = {crate_s: 15, settle_s: 4, clear_s: 10, walk_m_s: V};

const crewAt = (home, id, name, bars, color, docks, people) => ({
  id, name, bars, color, docks,
  rail: {id: `${id}_rail`, min: [home - 0.9, 0.16, 28.8], max: [home - 0.6, 1.26, 30.6]},
  post: {id: `${id}_post`, min: [home - 0.86, 0.16, 30.64], max: [home - 0.64, 3.4, 30.84], plate: String(bars), plate_y: [2.7, 3.3]},
  people: people.map((p, i) => ({...p, home: [r2(home - 0.28), 0.16, r2(29.1 + i * 0.65)], yaw: -90, pose: 'lean'})),
});
const CREWS = [
  crewAt(-18, 'crew_1', 'Первая бригада', 1, '#43e0c0', [1, 2, 3, 4], [
    {id: 'hub_loader_man', name: 'Штефан Борн', role: 'бригадир', job: 'foreman'},
    {id: 'crew_1_west', name: 'Лида Карр', role: 'грузчица', job: 'west'},
    {id: 'crew_1_east', name: 'Отто Сорин', role: 'грузчик', job: 'east'}]),
  crewAt(18, 'crew_2', 'Вторая бригада', 2, '#ffb53d', [5, 6, 7, 8], [
    {id: 'crew_2_foreman', name: 'Инга Дрозд', role: 'бригадир', job: 'foreman'},
    {id: 'hub_loader_man_2', name: 'Кай Лунд', role: 'грузчик', job: 'west'},
    {id: 'crew_2_east', name: 'Павел Мок', role: 'грузчик', job: 'east'}]),
];

/** Where the three stand at a truck, dx from the middle of the dock; the way there from the walk. */
const JOBS = {
  foreman: {stand: [4.6, 0.16, 26.75], yaw: 90, in: [[5.2, WALK.z], [5.2, 27.3], [4.6, 26.75]], does: 'ведёт кран с пульта дока, сверяет ярлык'},
  west: {stand: [-SIDE, 0, CELLS[1]], yaw: -90, in: [[-SIDE, WALK.z], [-SIDE, CELLS[1]]], does: 'два замка ящика со своей стороны', along: CELLS},
  east: {stand: [SIDE, 0, CELLS[1]], yaw: 90, in: [[SIDE, WALK.z], [SIDE, CELLS[1]]], does: 'два замка ящика со своей стороны', along: CELLS},
};
const PLAYER_AT_POST = [4.6, 0.16, 25.2];

const outOf = (p) => { const x = r2(p.home[0] + 1.05); return [[p.home[0], p.home[2]], [x, p.home[2]], [x, WALK.z]]; };
const wayTo = (c, p, i) => [...outOf(p), ...JOBS[p.job].in.map(([d, z]) => [r2(X(i) + d), z])];
const between = (p, a, b) => [...JOBS[p.job].in].reverse().map(([d, z]) => [r2(X(a) + d), z]).concat(JOBS[p.job].in.map(([d, z]) => [r2(X(b) + d), z]));
const len = (w) => w.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - w[i][0], q[1] - w[i][1]), 0);

const AWAY = {spots: ['park_2', 'park_3'], why: 'в вездеходе два места, а бригада втроём', way: [[-41, WALK.z], [-61.6, WALK.z], [-61.6, 25.4]]};
const SHIFT = [[-55.4, -4], [-44, 14], [-41, WALK.z]];

// The column of light: on the canopy's own column at z 36, east of its dock.
const COLUMN = {
  of: (i) => `canopy_c${i}_36`, x: (i) => r2(X(i) + 4.5), z: 36, half: 0.35,
  number: {y: [5.75, 6.35], what: 'номер дока'},
  strip: {y: [1.6, 5.6], w: 0.14, full_s: 600, color: '#eaf6ff', what: 'горит снизу вверх, пока машина стоит без бригады: 0,4 м за минуту, 10 минут и больше: вся'},
  crew: {y: [1.0, 1.4], bar: [0.5, 0.12], what: 'одна или две полоски цвета бригады: ровно, она работает здесь; мигает, она сюда идёт; нет, никого'},
  faces: ['S', 'W', 'E'],
};

const PX = {w: 1280, x0: 24, area: [1232, 584], head: [0, 34], row: {y: 38, h: 62, n: 6}, crews: {y: 418, h: 62, w: 610, gap: 12}, buttons: {y: 492, h: 84, w: 400, gap: 16},
  cols: {dock: 16, truck: 92, cargo: 330, lasts_right: 960, strip: 1010, waits_right: 1216}, size: {head: 26, row: 34, min: 29}};
const SCREEN = {
  first: {what: 'вкладка «Очередь» на стенде, который уже стоит', terminal: 'hub_plant', pos: [-58, 5.85, -39.7], stand: [-58, 4.4, -38.6], px: [1280, 800], content_y: 196, new_solids: 0},
  desk: {what: 'живой экран на столе у свободного кресла; там уже нарисован неживой', seat: 'control_seat_2', center: [-49.76, 5.68, -28], normal: 'W', lean_rad: 0.1, size: [1.22, 0.66], px: [1280, 692], content_y: 100, eye: [-51.2, 5.6, -28], replaces: 'make_control.py, post(): screen «plan» у z −28'},
  camera: {what: 'двор глазами камеры на мачте, которая уже стоит', mast: 'mast_-46_52', at: [-46, 14, 52], look: [2, 1, 30], fov_deg: 36,
    screen: {center: [-49.9, 5.63, -27.02], turn_rad: -0.52, lean_rad: 0.1, size: [0.66, 0.52], px: [660, 520], replaces: 'make_control.py, post(): правый экран «cams» у z −28'},
    first: 'схема двора сверху из тех же полей: восемь доков, полосы, полоски бригад', later: 'настоящая картинка 660 × 520, четыре раза в секунду и только пока игрок сидит во втором кресле'},
  yuna: {id: 'hub_dispatcher', name: 'Юна Ковач', seat: 'control_seat_1', at: [-51.2, 4.4, -32.4], stays: true},
  px: PX,
};

// What happens in the cases that will surely come. The page gives the reasons.
const RULES = {
  queue: 'net.hub.order[]: по времени остановки в доке; при равном времени меньший номер дока',
  who_goes: 'свободная бригада берёт первого в очереди; свободны обе: идёт та, которой до дока ближе по дорожке',
  zones: 'доки 1–4 и 5–8 это только место перил; работает бригада в любом доке',
  home: 'очередь пуста: идёт к перилам; пришла машина: поворачивает с того места, где идёт',
  sent_while_walking: 'сразу поворачивает', sent_while_working: 'кончает ящик, что в кране, и уходит', sent_while_clearing: 'сначала уходит с полосы машины',
  left_truck: 'ящики остаются как есть, погрузка продолжится с того же места; wait_s снова с нуля, в очереди она последняя',
  empty_dock: 'приказ не принят: «в доке пусто»',
  held: 'свой признак trucks[].held, не stopped: stopped ставят налёт и пост на дороге, и «Отпустить» сняло бы их; догрузили, бригада уходит, машина стоит; разгрузку не держат',
  no_haul: 'машина без рейса в очередь не встаёт и столб не зажигает',
  others: 'своя машина игрока и чужие (guests) грузятся как сейчас, 4,0 и 3,6 с на ящик, без бригады; в очереди и на столбе их нет',
  hurt: 'ранен один из троих: бригада не работает, пока его не сменят (mvp-folk.json, next_s), доделывает вторая',
  unseen: 'пока никого рядом нет (dream в net.rs), очередь, бригады и held считаются так же, дорога по ways; вошёл игрок: бригада там, где её застал счёт',
  owner: 'где бригада, решает ядро: state, dock, from, k (доля дороги); страница только ведёт людей по этим путям',
};

const ORDERS = [
  {id: 'first', button: 'Поставить раньше', needs: 'выбрана строка, и она не первая', act: {kind: 'hub_first', truck: 'tr6'}, does: 'строка переходит наверх, к ней пойдёт бригада, что освободится раньше; начатую погрузку не бросают', journal: '{час} {кто}: «{машина}» вперёд. Обошла: {кого}', off: 'выберите машину'},
  {id: 'crew', button: 'Послать бригаду', needs: 'выбраны бригада и строка: нажать на ту и на другую', act: {kind: 'hub_crew', crew: 'crew_1', dock: 'dock_3'}, does: 'бригада кончает ящик, что в кране, и идёт к выбранному доку; брошенная машина снова ждёт', journal: '{час} {кто}: {бригада} к доку {n}. Осталась ждать: «{машина}», ещё {k} ящ.', off: 'выберите бригаду'},
  {id: 'hold', button: 'Придержать рейс', on: 'Отпустить', needs: 'выбрана строка с погрузкой', act: {kind: 'hub_hold', truck: 'tr9', on: true}, does: 'машину загрузят, и она не уедет, пока не отпустят; строка уходит вниз со словом «придержан», док занят', journal: '{час} {кто}: «{машина}» стоит. {получатель} ждёт: {груз}, там на {мин} мин', off: 'выберите машину с погрузкой'},
];

const FIELDS = [
  {screen: 'строки сверху вниз', from: 'net.hub.order[]: сверху тот, кого возьмут следующим; ниже придержанные', is: 'нет', none: 'по wait_s'},
  {screen: 'док', from: 'net.nodes.hub.docks[].id', is: 'есть', none: '–'},
  {screen: 'машина', from: 'net.trucks[].id и .tank: tr1…tr4 «Водовоз N», остальные «Вол N»', is: 'есть', none: 'строки нет'},
  {screen: 'что с грузом', from: 'net.trucks[].good, .all, .units, .to, .state', is: 'есть', none: 'ждёт рейса'},
  {screen: 'там хватит на', from: 'net.trucks[].lasts_min: как minutes в dispatch() (net.rs), для получателя рейса, но без груза этой самой машины; получатель товар не тратит: «не тратят»', is: 'похожее считается внутри, наружу не выходит', none: 'нет связи'},
  {screen: 'стоит уже', from: 'net.trucks[].wait_s: секунды с остановки в доке, пока нет бригады', is: 'нет', none: '–'},
  {screen: 'бригада', from: 'net.hub.crews[]: id, state (home, walk, work, clear, away), dock, from, k, left (ящиков), back_s', is: 'нет', none: 'бригада N: нет связи'},
  {screen: 'придержан', from: 'net.trucks[].held', is: 'нет', none: '–'},
  {screen: 'журнал', from: 'net.hub.log[]: t, who, kind, truck, crew, text; последние 40', is: 'нет', none: 'пусто'},
];

// A real minute of the count (crews.rs, a_moment: start 5700, minute 20): the second crew has been away for 20 minutes.
const EXAMPLE = {
  about: 'минута из счёта с 20 секундами на ящик; вторую бригаду отпустили на час, прошло 20 минут; строки в порядке очереди',
  selected: 'tr6',
  rows: [
    {dock: 1, truck: 'tr1', name: 'Водовоз 1', cargo: 'вода ×6 в «Оранжереи»', lasts_min: 9, wait_s: 543},
    {dock: 3, truck: 'tr6', name: 'Вол 6', cargo: 'соль ×4 в «Мехцех»', lasts_min: 8, wait_s: 537},
    {dock: 2, truck: 'tr2', name: 'Водовоз 2', cargo: 'вода ×2 в «Горн»', lasts_min: 36, wait_s: 468},
    {dock: 7, truck: 'tr5', name: 'Вол 5', cargo: 'снять: тит. руда ×2', lasts_min: 0, wait_s: 372},
    {dock: 8, truck: 'tr9', name: 'Вол 9', cargo: 'еда ×6 в «Купол»', lasts_min: 47, wait_s: 63},
    {dock: 4, truck: 'tr10', name: 'Вол 10', cargo: 'снять: жел. руда ×5', lasts_min: 1, wait_s: 55}],
  crews: [{id: 'crew_1', state: 'work', dock: 5, left: 2, text: 'док 5, снимает сплав, ещё 2'}, {id: 'crew_2', state: 'away', back_s: 2400, text: 'в отъезде, вернётся через 40 мин'}],
};

// ---------- the checks ----------

const bad = [], ok = [];
const must = (what, good, got = '') => { (good ? ok : bad).push(good ? what : `${what}: ${JSON.stringify(got)}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const P = build(), solid = (id) => P.solids.find((s) => s.id === id), spot = (id) => P.spots.find((s) => s.id === id), term = (id) => P.terminals.find((s) => s.id === id);

for (let i = 1; i <= N; i++) {
  must(`dock_${i} там же`, same(spot(`dock_${i}`)?.pos, [X(i), 0, Z]), spot(`dock_${i}`)?.pos);
  must(`пульт дока ${i} там же`, same(spot(`loader_${i}`)?.pos, [r2(X(i) + 3.5), 0.16, Z]), spot(`loader_${i}`)?.pos);
  const c = solid(COLUMN.of(i)); must(`колонна дока ${i} там же`, c && same([c.min[0], c.max[0], c.min[2], c.max[2]], [r2(COLUMN.x(i) - 0.35), r2(COLUMN.x(i) + 0.35), 35.65, 36.35]) && c.max[1] === 8.4, c);
}
must('кресло Юны там же', same(spot('control_seat_1')?.pos.filter((_, k) => k !== 1), [-51.2, -32.4]), spot('control_seat_1'));
must('свободное кресло там же', same(spot('control_seat_2')?.pos.filter((_, k) => k !== 1), [-51.2, -28]), spot('control_seat_2'));
must('стенд «Пульт РЦ» там же', same(term('hub_plant')?.pos, SCREEN.first.pos), term('hub_plant'));
const desk = solid('control_desk'); must('экран стоит на столе', desk.min[0] < SCREEN.desk.center[0] && desk.max[0] > SCREEN.desk.center[0] && desk.max[1] < SCREEN.desk.center[1] - SCREEN.desk.size[1] / 2 + 0.01, [desk.min, desk.max]);
const far = Math.hypot(...SCREEN.desk.center.map((v, k) => v - SCREEN.desk.eye[k])); must('экран на расстоянии руки из кресла (до 2,6 м)', far <= 2.6, far);

// The new things and the people in the place, then the game's own check of the finished place.
const about = {flat: P.flat, quiet: true};
P.spots = P.spots.filter((s) => !['hub_loader_man', 'hub_loader_man_2'].includes(s.id));
const NEW = CREWS.flatMap((c) => [c.rail, c.post]);
for (const a of NEW) for (const s of P.solids) if (!s.ghost && [0, 1, 2].every((k) => a.min[k] < s.max[k] - 0.005 && a.max[k] > s.min[k] + 0.005)) must(`${a.id} ничего не задевает`, false, s.id);
for (const c of CREWS) {
  P.solid('rail', c.rail.min, c.rail.max, {id: c.rail.id, style: 'rail'}); P.solid('column', c.post.min, c.post.max, {id: c.post.id, style: 'column'});
  for (const p of c.people) { P.ids?.delete?.(`spot:${p.id}`); P.spots.push({id: p.id, kind: 'npc', pos: p.home, yaw: p.yaw, pose: p.pose, role: p.role, name: p.name, suit: true}); }
}
const stands = []; for (let i = 1; i <= N; i++) { for (const j of Object.values(JOBS)) stands.push([r2(X(i) + j.stand[0]), j.stand[1], j.stand[2]]); stands.push([r2(X(i) + PLAYER_AT_POST[0]), 0.16, PLAYER_AT_POST[2]]); }
P.reach = [...(P.reach ?? []), ...stands, [WALK.from, 0, WALK.z], [AWAY.way.at(-1)[0], 0, AWAY.way.at(-1)[1]]];
let whole = ''; try { if (dressed('hub')) dress(P, checkPlace(P, about)); bodies(P, 'hub'); checkPlace(P, about); } catch (e) { whole = e.message; }
must('место со всем новым проходит проверку мест из игры', !whole, whole);

// Every way of every person, with eight trucks standing in the docks and one on the first park.
const trucks = Array.from({length: N}, (_, k) => ({id: `truck ${k + 1}`, min: [X(k + 1) - TRUCK.wid / 2, 0, TAIL], max: [X(k + 1) + TRUCK.wid / 2, TRUCK.hei, NOSE]}));
const parks = [['park_1', TRUCK.wid, TRUCK.len], ['park_2', 2.1, 3.7], ['park_3', 2.1, 3.7]].map(([id, w, l]) => { const s = spot(id).pos; return {id, min: [s[0] - w / 2, 0, s[2] - l / 2], max: [s[0] + w / 2, 2, s[2] + l / 2]}; });
const stops = [...P.solids.filter((s) => !s.ghost && s.max[1] > 0.6 && s.min[1] < 1.9), ...trucks, ...parks];
const BODY = 0.3; let steps = 0;
function clear(name, w) {
  for (let k = 0; k + 1 < w.length; k++) { const [a, b] = [w[k], w[k + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.1));
    for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n; steps++;
      const s = stops.find((s) => { const dx = Math.max(s.min[0] - x, 0, x - s.max[0]), dz = Math.max(s.min[2] - z, 0, z - s.max[2]); return Math.hypot(dx, dz) < BODY; });
      if (s) { must(name, false, [s.id, r2(x), r2(z)]); return; } } }
}
let ways = 0; const dist = {home: [], next: []};
for (const c of CREWS) for (const p of c.people) {
  for (let i = 1; i <= N; i++) { const w = wayTo(c, p, i); clear(`${p.id} к доку ${i}`, w); ways++; dist.home.push(len(w)); for (let j = 1; j <= N; j++) if (i !== j) { const w2 = between(p, i, j); clear(`${p.id} от дока ${i} к ${j}`, w2); ways++; dist.next.push(len(w2)); } }
  clear(`${p.id} на выезд`, [[p.home[0], p.home[2]], [p.home[0] + 1.05, p.home[2]], [p.home[0] + 1.05, WALK.z], ...AWAY.way]); clear(`${p.id} со смены`, [...SHIFT, [p.home[0] + 1.05, WALK.z]]); ways += 2;
}
must(`${ways} путей шести человек проходимы при восьми стоящих машинах`, !bad.length, bad.slice(0, 3));

// Trucks: whoever comes in never crosses the walk; whoever leaves crosses it once.
for (let i = 1; i <= N; i++) { const s = spot(`dock_${i}`), on = ([x, z]) => z > WALK.band[0] && z < WALK.band[1] && x > WALK.from - 1.4 && x < WALK.to + 1.4;
  const side = (w) => w.slice(1).filter((q, k) => { const a = w[k], d = 40; for (let n = 0; n <= d; n++) if (on([a[0] + (q[0] - a[0]) * n / d, a[1] + (q[1] - a[1]) * n / d])) return true; return false; });
  must(`въезд в док ${i} не пересекает дорожку`, side(s.path).length === 0, side(s.path)); const o = side(s.out); must(`выезд из дока ${i} пересекает дорожку у своего носа`, o.length > 0 && o.every((q) => Math.abs(q[0] - X(i)) < 0.6), o); }
must('дорожка идёт перед носами, не ближе 2 м', WALK.band[0] - NOSE >= 2, WALK.band[0] - NOSE);
// The camera on the mast sees the light of every column: nothing between them, the canopy and the trucks included.
{ const cam = SCREEN.camera, m = P.solids.find((t) => t.id === cam.mast) ?? P.solids.find((t) => t.min[0] <= -46 && t.max[0] >= -46 && t.min[2] <= 52 && t.max[2] >= 52); must('мачта камеры стоит там же и не ниже камеры', !!m && m.max[1] >= cam.at[1], m);
  const deg = (v) => Math.atan2(v[0], -v[2]) * 180 / Math.PI, tilt = (v) => Math.atan2(v[1], Math.hypot(v[0], v[2])) * 180 / Math.PI, eye = cam.look.map((v, k) => v - cam.at[k]), up = cam.fov_deg / 2, wide = Math.atan(Math.tan(up * Math.PI / 180) * cam.screen.px[0] / cam.screen.px[1]) * 180 / Math.PI;
  for (let i = 1; i <= N; i++) for (const y of [1.2, 1.7, 5.6, 6.3]) { const to = [COLUMN.x(i), y, 36.4], d = to.map((v, k) => v - cam.at[k]), L = Math.hypot(...d); let hit = null;
    for (let q = 1; q < L && !hit; q += 0.2) { const p = cam.at.map((v, k) => v + d[k] * q / L); hit = [...P.solids.filter((t) => !t.ghost && t !== m), ...trucks].find((t) => [0, 1, 2].every((k) => p[k] > t.min[k] && p[k] < t.max[k])); }
    if (hit) must(`камера видит столб ${i} на высоте ${y}`, false, hit.id); if (Math.abs(deg(d) - deg(eye)) > wide - 1 || Math.abs(tilt(d) - tilt(eye)) > up - 1) must(`столб ${i} в кадре камеры`, false, [deg(d) - deg(eye), tilt(d) - tilt(eye)]); }
  must('камера видит полосы всех восьми столбов', !bad.some((b) => /камер/.test(b))); }
must('грузчик сбоку не под ящиком', SIDE - 0.22 > 0.68 + 0.58, SIDE);

// The board: nothing leaves its place, nothing lies on another.
must('пример: строки в порядке очереди', EXAMPLE.rows.every((r, k, l) => !k || l[k - 1].wait_s >= r.wait_s));
{ const b = [[0, PX.head[0], PX.area[0], PX.head[1]]]; for (let k = 0; k < PX.row.n; k++) b.push([0, PX.row.y + k * PX.row.h, PX.area[0], PX.row.h]); for (let k = 0; k < 2; k++) b.push([k * (PX.crews.w + PX.crews.gap), PX.crews.y, PX.crews.w, PX.crews.h]); for (let k = 0; k < 3; k++) b.push([k * (PX.buttons.w + PX.buttons.gap), PX.buttons.y, PX.buttons.w, PX.buttons.h]);
  must('экран: всё внутри поля', b.every((q) => q[0] + q[2] <= PX.area[0] && q[1] + q[3] <= PX.area[1])); must('экран: ничего не налезает', b.every((q, i) => b.every((o, j) => i === j || q[0] >= o[0] + o[2] || o[0] >= q[0] + q[2] || q[1] >= o[1] + o[3] || o[1] >= q[1] + q[3])));
  for (const s of [SCREEN.first, SCREEN.desk]) must(`экран ${s.px.join('×')}: поле помещается`, s.content_y + PX.area[1] <= s.px[1], s.content_y + PX.area[1]); }
{ const text = readFileSync(new URL('crates/cascade-core/data/mvp-region-places.json', GAME), 'utf8'); for (const n of CREWS.flatMap((c) => c.people).filter((p) => !p.id.startsWith('hub_')).map((p) => p.name)) must(`имя «${n}» не занято`, !text.includes(n)); }

const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const WAYS = {home_to_dock_m: {mean: r2(mean(dist.home)), min: r2(Math.min(...dist.home)), max: r2(Math.max(...dist.home))}, dock_to_dock_m: {mean: r2(mean(dist.next)), min: r2(Math.min(...dist.next)), max: r2(Math.max(...dist.next))}};
console.log(`${ok.length} проверок прошло, ${bad.length} нет; шагов по путям ${steps}`); for (const b of bad.slice(0, 20)) console.log('  НЕТ', b.slice(0, 900));
console.log('пешком, м:', JSON.stringify(WAYS), `секунд при ${V} м/с: ${Math.round(WAYS.home_to_dock_m.mean / V)} и ${Math.round(WAYS.dock_to_dock_m.mean / V)}`);
if (bad.length) process.exit(1);

// ---------- plan.json ----------

const walls = P.solids.filter((s) => s.kind === 'wall' && s.min[1] < 0.5 && s.max[2] > -45 && s.min[0] < 76).map((s) => ({id: s.id, min: s.min, max: s.max}));
const plan = {
  about: 'РЦ «Перевал» with two crews and the dispatcher\'s board, metres of the place «hub» (x east, y up, z south). Made by plan.mjs; a proposal of the schemes session, nothing of it is in the game.',
  source: {branch: 'claude/2026-12-23-gameplay', commit: '42059380', file: 'apps/mvp/tools/region/hub.mjs'},
  numbers: {...HOUR, crews: 2, people_in_crew: 3, crate_steps_s: {crane: 5, locks: 7, label: 2, step: 1}, crane_k: {load: 'min(1, 3k)', unload: 'max(0, 3k − 2)'}, player_crate_s: 4.0, guest_crate_s: 3.6},
  docks: Array.from({length: N}, (_, k) => { const i = k + 1; return {id: `dock_${i}`, x: X(i), z: Z, nose_z: NOSE, tail_z: TAIL, stand: Object.fromEntries(Object.entries(JOBS).map(([j, q]) => [j, {at: [r2(X(i) + q.stand[0]), q.stand[1], q.stand[2]], yaw: q.yaw, in: q.in.map(([d, z]) => [r2(X(i) + d), z])}])), player: [r2(X(i) + PLAYER_AT_POST[0]), 0.16, PLAYER_AT_POST[2]], column: {solid: COLUMN.of(i), x: COLUMN.x(i), z: COLUMN.z}}; }),
  jobs: Object.fromEntries(Object.entries(JOBS).map(([k, j]) => [k, {does: j.does, along_z: j.along}])),
  crews: CREWS.map((c) => ({...c, people: c.people.map((p) => ({...p, out: outOf(p)}))})), rules: RULES, walk: {...WALK, stripes: [{min: [WALK.from, 32.94], max: [WALK.to, 33.06]}, {min: [WALK.from, 34.34], max: [WALK.to, 34.46]}], rule: 'машина не трогается, пока кто-то стоит в её полосе: x дока ± 1,7, z от 30,5 до 36'},
  away: AWAY, shift: SHIFT, column: {...COLUMN, of: undefined, x: undefined}, ways: WAYS,
  screen: SCREEN, orders: ORDERS, fields: FIELDS, example: EXAMPLE,
  moved: [{id: 'hub_loader_man', from: [-26.9, 0.16, 22.4], to: CREWS[0].people[0].home, tests: ['apps/mvp/demo/scenes/law.mjs: gun-by-a-truck', 'apps/mvp/tools/route-watch.mjs: yard']}, {id: 'hub_loader_man_2', from: [9.2, 0.16, 30.4], to: CREWS[1].people[1].home}],
  walls,
};

// ---------- drawings ----------

const INK = '#22303a', PALE = '#8b979d', PAPER = '#f4f1ea', ORA = '#d9641c', TEAL = '#0f8f7c', AMB = '#b06f00', FILL = '#e3ded2', BLUE = '#2f6f9f';
const CC = [TEAL, AMB];
const f1 = (v) => (Math.round(v * 10) / 10).toString(), ru = (v) => String(v).replace('.', ',');
function sheet(W, H, bg = PAPER) {
  const L = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif"><rect width="${W}" height="${H}" fill="${bg}"/>`];
  const s = {
    rect: (x, y, w, h, fill, o = '') => L.push(`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${fill}" ${o}/>`),
    line: (p, c = INK, w = 1.5, o = '') => L.push(`<polyline points="${p.map((q) => q.map(f1).join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" ${o}/>`),
    dot: (x, y, r, c, o = '') => L.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" fill="${c}" ${o}/>`),
    text: (x, y, t, z = 17, c = INK, a = 'start', b = false, o = '') => L.push(`<text x="${f1(x)}" y="${f1(y)}" font-size="${z}" fill="${c}" text-anchor="${a}"${b ? ' font-weight="700"' : ''} ${o}>${String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`),
    end: () => L.join('\n') + '\n</svg>\n',
  };
  s.dim = (x0, y0, x1, y1, t, off = 0) => { const v = Math.abs(x1 - x0) < 0.1; s.line([[x0, y0], [x1, y1]], BLUE, 1.2); for (const [x, y] of [[x0, y0], [x1, y1]]) s.line(v ? [[x - 5, y], [x + 5, y]] : [[x, y - 5], [x, y + 5]], BLUE, 1.2); if (v) s.text(x0 + 7 + off, (y0 + y1) / 2 + 5, t, 15, BLUE); else s.text((x0 + x1) / 2, y0 - 6 + off, t, 15, BLUE, 'middle'); };
  return s;
}
/** The part of the place [x0, z0, x1, z1] at (ox, oy), k pixels a metre. */
const view = (s, ox, oy, k, x0, z0) => { const q = (x, z) => [ox + (x - x0) * k, oy + (z - z0) * k]; return {q, box: (a, b, fill, o) => { const [x, y] = q(a[0], a[2] ?? a[1]), [u, v] = q(b[0], b[2] ?? b[1]); s.rect(x, y, u - x, v - y, fill, o); }, way: (w, c, ww, o) => s.line(w.map(([x, z]) => q(x, z)), c, ww, o), dot: (x, z, r, c, o) => s.dot(...q(x, z), r, c, o), text: (x, z, t, z_, c, a, b, o) => s.text(...q(x, z), t, z_, c, a, b, o), dim: (a, b, t, off) => s.dim(...q(...a), ...q(...b), t, off)}; };

function drawPlan() {
  const s = sheet(1720, 2420);
  s.text(40, 62, '«Перевал»: две бригады и пульт', 38, INK, 'start', true); s.text(40, 94, 'План для строителя. Метры места «hub»: x вправо, z вниз. Серое уже стоит в игре, цветное новое.', 19, PALE);
  // A. The yard.
  const k = 13.2, x0 = -78, z0 = -45, v = view(s, 40, 120, k, x0, z0), X1 = 46, Z1 = 42, clip = [X1, Z1];
  s.rect(40, 120, (X1 - x0) * k, (Z1 - z0) * k, '#fbf9f4', 'stroke="#c9c2b3"');
  for (const t of P.solids) { if (t.ghost || t.hidden || t.min[1] > 3 || t.max[2] < z0 || t.min[2] > Z1 || t.min[0] > X1 || t.max[0] < x0 || ['canopy', 'kerb'].includes(t.style)) continue; const a = [Math.max(t.min[0], x0), Math.max(t.min[2], z0)], b = [Math.min(t.max[0], clip[0]), Math.min(t.max[2], clip[1])]; if (NEW.some((n) => n.id === t.id)) continue; v.box(a, b, t.kind === 'wall' ? '#7d878c' : '#cfcabd', ''); }
  for (let i = 0; i <= N; i++) v.box([-37.1 + i * 9, 14], [-34.9 + i * 9, 37], FILL, 'stroke="#c9c2b3" stroke-width="0.8"');
  for (let i = 0; i <= N; i++) for (const z of [15, 36]) v.box([-36.35 + i * 9, z - 0.35], [-35.65 + i * 9, z + 0.35], '#7d878c');
  v.box([-62.4, -40], [-48.4, -22.6], '#dfe9ee', 'stroke="#2f6f9f" stroke-dasharray="6 4"'); v.text(-61.6, -37.6, 'рубка, на 4,4 м выше', 17, BLUE); v.text(-61.6, -36, 'окно на восток, в зал', 15, BLUE);
  v.dot(-51.2, -32.4, 6, INK); v.text(-52, -32, 'Юна', 16, INK, 'end'); v.dot(-51.2, -28, 6, ORA); v.text(-52, -27.6, 'игрок', 16, ORA, 'end'); v.box([-50.4, -35], [-49.5, -25], '#b9c7ce');
  v.text(-61.6, -14.5, 'проходная', 17, PALE); v.text(-20, -38, 'зал', 22, PALE); v.text(-26, -11, 'глухая стена: ворот к докам нет', 16, PALE);
  v.way([[42, 0], [-31.5, 0]], '#b9b2a2', 2, 'stroke-dasharray="14 9"'); v.text(8, -1.2, '← машины заезжают отсюда, сзади', 16, PALE, 'middle');
  v.box([WALK.from, WALK.band[0]], [WALK.to, WALK.band[1]], ORA, 'fill-opacity="0.18"'); for (const z of WALK.band) v.way([[WALK.from, z], [WALK.to, z]], ORA, 1.6);
  for (let i = 1; i <= N; i++) { v.box([X(i) - 1.4, TAIL], [X(i) + 1.4, NOSE], '#ffffff', 'stroke="#22303a" stroke-width="1.6"'); v.box([X(i) - 1.4, NOSE - 2], [X(i) + 1.4, NOSE], '#d5dadc', 'stroke="#22303a" stroke-width="1"'); v.text(X(i), 25.6, i, 26, INK, 'middle', true); v.box([X(i) + 3.55, 25.6], [X(i) + 4.05, 26.4], '#7d878c'); v.box([COLUMN.x(i) - 0.35, 35.65], [COLUMN.x(i) + 0.35, 36.35], INK); }
  CREWS.forEach((c, n) => { v.box(c.rail.min, c.rail.max, CC[n]); v.box(c.post.min, c.post.max, INK); for (const p of c.people) v.dot(p.home[0], p.home[2], 4.5, CC[n]); const i = n ? 8 : 3; for (const p of c.people) { v.way(wayTo(c, p, i), CC[n], 2, 'stroke-dasharray="7 4"'); const e = JOBS[p.job].stand; v.dot(X(i) + e[0], e[2], 5.5, CC[n]); } v.text(n ? 18 : -18, 39.6, `${c.name}, ближе к докам ${c.docks[0]}–${c.docks[3]}`, 18, CC[n], 'middle', true); });
  v.way(AWAY.way, AMB, 2, 'stroke-dasharray="7 4"'); v.way(SHIFT, PALE, 2, 'stroke-dasharray="3 5"'); v.text(-46.2, 6, 'со смены', 16, PALE);
  for (const [n, id] of ['park_1', 'park_2', 'park_3', 'park_4'].entries()) { const p = spot(id).pos, w = n ? [1.05, 1.85] : [1.4, 4.5]; v.box([p[0] - w[0], p[2] - w[1]], [p[0] + w[0], p[2] + w[1]], n === 1 || n === 2 ? '#f3dcb4' : '#e9e5da', `stroke="${n === 1 || n === 2 ? AMB : PALE}" stroke-width="1.4"`); v.text(p[0], p[2] - w[1] - 0.6, n + 1, 15, PALE, 'middle'); }
  v.text(-61.6, 36.4, 'два вездехода бригады', 16, AMB, 'middle');
  v.text(-76.4, 39.6, 'камера: мачта на 10 м ниже края листа, x −46, z 52, высота 14 м', 16, ORA);
  v.dim([X(1), 11.4], [X(2), 11.4], '9 м'); v.dim([WALK.from, 41], [WALK.to, 41], `дорожка ${ru(r2(WALK.to - WALK.from))} м`, -2); v.dim([43.2, -8], [43.2, 14], '22 м', -46);
  // B. One dock.
  const oy = 1330; s.text(40, oy, 'Док вблизи, любой из восьми', 24, INK, 'start', true);
  const kb = 38, d = view(s, 60, oy + 24, kb, -5.4, 13), ct = '#fbf9f4'; s.rect(60, oy + 24, 12 * kb, 25 * kb, ct, 'stroke="#c9c2b3"');
  for (const e of [-1, 1]) d.box([Math.max(-5.4, e * 4.5 - 1.1), 14], [Math.min(6.6, e * 4.5 + 1.1), 37], FILL); for (const e of [-1, 1]) for (const z of [15, 36]) d.box([e * 4.5 - 0.35, z - 0.35], [e * 4.5 + 0.35, z + 0.35], '#7d878c');
  for (const e of [-1, 1]) d.way([[e * SIDE, 18.5], [e * SIDE, 33]], '#d8a400', 5); d.way([[-2.1, 31.6], [2.1, 31.6]], '#d8a400', 9);
  d.box([-5.4, WALK.band[0]], [6.6, WALK.band[1]], ORA, 'fill-opacity="0.18"'); for (const z of WALK.band) d.way([[-5.4, z], [6.6, z]], ORA, 3);
  d.box([-1.4, TAIL], [1.4, NOSE], '#ffffff', 'stroke="#22303a" stroke-width="2.4"'); d.box([-1.4, NOSE - 2.1], [1.4, NOSE], '#d5dadc', 'stroke="#22303a" stroke-width="1.4"'); d.text(0, 29.7, 'кабина', 16, INK, 'middle');
  for (const z of CELLS) for (const e of [-0.68, 0.68]) d.box([e - 0.58, z - 0.58], [e + 0.58, z + 0.58], '#e7c9ae', 'stroke="#22303a" stroke-width="1"');
  d.way([[0, 13.2], [0, 21.4]], PALE, 2, 'stroke-dasharray="10 7"'); d.text(0.25, 15.6, 'кран несёт', 15, PALE); d.text(0.25, 16.1, 'ящик сзади', 15, PALE);
  d.box([3.55, 25.6], [4.05, 26.4], '#7d878c'); d.dot(PLAYER_AT_POST[0], PLAYER_AT_POST[2], 9, 'none', `stroke="${ORA}" stroke-width="3"`);
  for (const [n, j] of Object.entries(JOBS)) { d.way(j.in, TEAL, 2.4, 'stroke-dasharray="8 5"'); d.dot(j.stand[0], j.stand[2], 9, TEAL); if (j.along) for (const z of CELLS) if (z !== j.stand[2]) d.dot(j.stand[0], z, 5, 'none', `stroke="${TEAL}" stroke-width="2"`); void n; }
  d.dim([-1.4, 20.6], [1.4, 20.6], '2,8 м'); d.dim([-3.0, TAIL], [-3.0, NOSE], '9 м', -44); d.dim([0, NOSE], [0, WALK.band[0]], '2,5 м'); d.dim([-SIDE, 19.3], [SIDE, 19.3], '4,3 м'); d.dim([-4.95, WALK.band[0]], [-4.95, WALK.band[1]], '1,4 м'); d.dim([-3.4, 18], [3.4, 18], 'между островами 6,8 м');
  const nb = 60 + 12 * kb + 16; const lines = [[26.75, 'бригадир у пульта дока', TEAL], [25.2, 'место игрока у того же пульта', ORA], [23.6, 'двое по бокам, на жёлтых', TEAL], [24.1, 'линиях; кружки: три ряда ящиков', TEAL], [31.7, 'стоп-линия и жёлтые линии', '#a87f00'], [32.2, 'уже нарисованы игрой', '#a87f00'], [33.6, 'дорожка: между доками', ORA], [34.1, 'ходят только перед носами', ORA], [35.9, 'колонна дока со столбом света', INK]];
  for (const [z, t, c] of lines) s.text(nb, d.q(0, z)[1] + 6, t, 16.5, c);
  // C. The control room.
  const cx = 900; s.text(cx, oy, 'Рубка', 24, INK, 'start', true); const kc = 34, r = view(s, cx, oy + 24, kc, -62.9, -40.5); s.rect(cx, oy + 24, 16 * kc, 18.4 * kc, ct, 'stroke="#c9c2b3"');
  r.box([-62.4, -40], [-48.4, -22.6], '#e9f0f3'); for (const t of P.solids) if (t.id?.startsWith('ctrl_') || t.id === 'control_desk' || t.id === 'server') if (t.min[0] > -63 && !t.id.includes('strut')) r.box(t.min, t.max, '#c3ccd0', 'stroke="#8b979d" stroke-width="0.8"');
  r.box([-48.4, -40], [-47.4, -35.5], '#7d878c'); r.box([-48.4, -24.5], [-47.4, -22.6], '#7d878c'); r.box([-48.4, -35.5], [-47.4, -24.5], '#a9cfe2'); r.text(-47.9, -30, 'окно 11 м в зал', 15, BLUE, 'middle', false, `transform="rotate(-90 ${r.q(-47.9, -30).map(f1).join(' ')})"`);
  r.box([-48.4, -39.1], [-47.4, -37.7], '#ffffff'); r.text(-48.6, -38.2, 'дверь', 15, PALE, 'end');
  const c = SCREEN.desk.center; r.way([[c[0], c[2] - 0.61], [c[0], c[2] + 0.61]], ORA, 7); r.way([[-50.06, -27.31], [-49.74, -26.73]], ORA, 7); r.dot(-51.2, -28, 11, ORA); r.dot(-51.2, -32.4, 11, INK); r.text(-51.7, -32.2, 'Юна Ковач', 17, INK, 'end', true); r.text(-51.7, -27.8, 'игрок, кресло 2', 17, ORA, 'end', true);  
  r.way([[-58.64, -39.65], [-57.36, -39.65]], ORA, 8); r.text(-58, -38.8, '«Пульт РЦ», с него начать', 16, ORA, 'middle'); r.text(-56.3, -31, 'стол с залом', 14, PALE, 'middle');
  s.text(cx, oy + 24 + 18.4 * kc + 30, 'Экран в кресле 2: центр x −49,76, y 5,68, z −28; 1,22 × 0,66 м.', 16); s.text(cx, oy + 24 + 18.4 * kc + 54, 'Глаза в 1,44 м от него. Косой экран справа: камера двора.', 16);
  // C2. The place of a crew.
  const hy = 2075, kh = 42, h = view(s, cx, hy + 22, kh, -21, 27.6), c1 = CREWS[0]; s.text(cx, hy, 'Место бригады, на острове у второго дока', 24, INK, 'start', true); s.rect(cx, hy + 22, 6.4 * kh, 7 * kh, ct, 'stroke="#c9c2b3"');
  h.box([-19.1, 27.6], [-16.9, 34.6], FILL); h.box([-21, WALK.band[0]], [-14.6, WALK.band[1]], ORA, 'fill-opacity="0.18"'); h.box(c1.rail.min, c1.rail.max, TEAL); h.box(c1.post.min, c1.post.max, INK);
  for (const p of c1.people) { h.way([[p.home[0], p.home[2]], [-17.23, p.home[2]], [-17.23, WALK.z]], TEAL, 2, 'stroke-dasharray="7 4"'); h.dot(p.home[0], p.home[2], 9, TEAL); }
  { const u = cx + 6.4 * kh + 18; [[29.0, 'перила 1,8 м, высота 1,1 м: на них облокачиваются'], [29.8, c1.people.map((p) => p.name).join(', ')], [30.75, 'столбик 3,4 м, на нём табличка «1» и одна полоска'], [31.5, 'у второй бригады всё то же на острове у шестого дока, x + 36'], [33.7, 'дорожка']].forEach(([z, t]) => s.text(u, h.q(0, z)[1] + 6, t, 16.5, z > 33 ? ORA : INK)); }
  // D. The column of light.
  const ex = 1490, ek = 62, ey = oy + 24 + 8.9 * ek, y = (h) => ey - h * ek; s.text(ex - 24, oy, 'Столб света', 24, INK, 'start', true); s.line([[ex - 24, ey], [ex + 200, ey]], INK, 2);
  s.rect(ex, y(8.4), 0.7 * ek, 8.24 * ek, '#4a555b'); s.rect(ex + 0.35 * ek - 5, y(5.6), 10, 4 * ek, '#2b3439'); s.rect(ex + 0.35 * ek - 5, y(5.2), 10, 3.6 * ek, '#ffffff'); s.text(ex + 0.35 * ek, y(5.87), '1', 34, '#ffffff', 'middle', true); s.rect(ex + 0.1 * ek, y(1.4), 0.5 * ek, 0.12 * ek, '#43e0c0');
  s.dim(ex + 62, y(5.6), ex + 62, y(1.6), '4 м = 10 минут'); s.dim(ex + 62, y(6.35), ex + 62, y(5.75), 'номер, 0,6 м'); s.dim(ex + 62, y(1.4), ex + 62, y(1.0), 'бригада'); s.text(ex + 74, y(8.1), 'верх 8,4 м', 15, BLUE);
  s.rect(ex + 146, y(1.78), 14, 1.78 * ek, PALE, 'rx="6"'); s.text(ex + 128, y(1.78) - 8, 'человек', 14, PALE);
  s.text(ex - 24, ey + 34, 'белая полоса: сколько', 16); s.text(ex - 24, ey + 56, 'машина стоит без рук', 16); s.text(ex - 24, ey + 88, 'пример: док 1, 9 минут', 16, PALE); s.text(ex - 24, ey + 120, 'светит на юг, запад', 16); s.text(ex - 24, ey + 142, 'и восток', 16);
  return s.end();
}

function drawScreen() {
  const C = {bg: '#071218', panel: '#0c1c24', panel2: '#12303c', text: '#eaf6ff', dim: '#93a9b3', faint: '#5d7480', cyan: '#4fd6ff', amber: '#ffb53d', red: '#ff6a5e', orange: '#e8752a'};
  const s = sheet(1360, 1590, '#dcd7cb'); const span = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  const page = (oy, dead) => {
    const ox = 40, H = SCREEN.desk.px[1]; s.rect(ox, oy, 1280, H, C.bg, 'rx="8"'); s.text(ox + 24, oy + 60, 'Доки: кого сначала', 46, C.text, 'start', true); s.text(ox + 500, oy + 58, 'сверху следующий', 30, C.dim); s.text(ox + 1256, oy + 58, dead ? 'нет связи с 04:09' : '04:12', 34, dead ? C.amber : C.dim, 'end');
    const X0 = ox + PX.x0, Y0 = oy + SCREEN.desk.content_y, c = PX.cols, Q = PX.size;
    s.text(X0 + c.dock, Y0 + 26, 'ДОК', Q.head, C.dim); s.text(X0 + c.truck, Y0 + 26, 'МАШИНА', Q.head, C.dim); s.text(X0 + c.cargo, Y0 + 26, 'ГРУЗ', Q.head, C.dim); s.text(X0 + c.lasts_right, Y0 + 26, 'ТАМ ХВАТИТ НА', Q.head, C.dim, 'end'); s.text(X0 + c.waits_right, Y0 + 26, 'СТОИТ УЖЕ', Q.head, C.dim, 'end');
    const most = Math.max(...EXAMPLE.rows.map((r) => r.wait_s));
    EXAMPLE.rows.forEach((r, k) => { const y = Y0 + PX.row.y + k * PX.row.h, by = y + 43, on = r.truck === EXAMPLE.selected, down = r.cargo.startsWith('снять');
      s.rect(X0, y + 3, PX.area[0], PX.row.h - 6, on ? C.panel2 : C.panel, 'rx="8"'); if (on) s.rect(X0, y + 3, 7, PX.row.h - 6, C.orange);
      s.text(X0 + c.dock + 14, by, r.dock, Q.row, C.text, 'start', true); s.text(X0 + c.truck, by, r.name, Q.row, C.text, 'start', true); s.text(X0 + c.cargo, by, r.cargo, Q.row, down ? C.dim : C.text);
      const m = r.lasts_min; s.text(X0 + c.lasts_right, by, dead && !down ? 'нет связи' : m === 0 ? 'нет на складе' : `${m} мин`, dead && !down ? Q.min : Q.row, dead && !down ? C.amber : m < 10 ? C.red : m < 40 ? C.amber : C.text, 'end', true);
      const h = 44 * Math.min(1, r.wait_s / 600); s.rect(X0 + c.strip, y + 9, 8, 44, '#1f3640'); s.rect(X0 + c.strip, y + 53 - h, 8, h, C.text); s.text(X0 + c.waits_right, by, span(r.wait_s), Q.row, r.wait_s === most ? C.text : C.dim, 'end', r.wait_s === most); });
    CREWS.forEach((q, k) => { const x = X0 + k * (PX.crews.w + PX.crews.gap), y = Y0 + PX.crews.y; s.rect(x, y, PX.crews.w, PX.crews.h, C.panel, 'rx="8"'); for (let n = 0; n < q.bars; n++) s.rect(x + 18, y + 20 + n * 14 - (q.bars - 1) * 1, 34, 8, q.color); s.text(x + 72, y + 42, dead && k ? 'в отъезде, нет связи' : EXAMPLE.crews[k].text, 31, dead && k ? C.amber : C.text); });
    ORDERS.forEach((o, k) => { const x = X0 + k * (PX.buttons.w + PX.buttons.gap), y = Y0 + PX.buttons.y; const live = k !== 1; s.rect(x, y, PX.buttons.w, PX.buttons.h, live ? '#123744' : C.panel, `rx="8" stroke="${live ? '#28627a' : '#16262e'}" stroke-width="2"`); s.text(x + PX.buttons.w / 2, y + 40, o.button, 36, live ? C.cyan : C.faint, 'middle', true); s.text(x + PX.buttons.w / 2, y + 71, ['Вол 6 станет первым', o.off, 'загрузят и оставят'][k], 26, C.dim, 'middle'); });
  };
  s.text(40, 42, 'Экран очереди, 1280 × 692. Выбрана машина в третьем доке', 26, INK, 'start', true); page(62, false);
  s.text(40, 812, 'То же без связи с округом: свои доки видны, чужие запасы нет', 26, INK, 'start', true); page(832, true); s.text(40, 1562, 'Белая полоска справа та же, что на столбе у дока: выше полоса, дольше ждёт.', 22, INK);
  return s.end();
}

if (process.argv.includes('--write')) {
  // One line for every short list or thing: a person reads this file too.
  const show = (v, pad = '') => { const flat = JSON.stringify(v); if (flat === undefined) return 'null'; if (flat.length <= 150 || typeof v !== 'object') return flat; const inn = pad + '  '; return Array.isArray(v) ? `[\n${v.map((q) => inn + show(q, inn)).join(',\n')}\n${pad}]` : `{\n${Object.entries(v).filter(([, q]) => q !== undefined && typeof q !== 'function').map(([k, q]) => `${inn}${JSON.stringify(k)}: ${show(q, inn)}`).join(',\n')}\n${pad}}`; };
  const text = show(JSON.parse(JSON.stringify(plan))) + '\n'; JSON.parse(text);
  writeFileSync(join(here, 'plan.json'), text); writeFileSync(join(here, 'plan.svg'), drawPlan()); writeFileSync(join(here, 'screen.svg'), drawScreen());
  console.log('plan.json, plan.svg, screen.svg');
}
