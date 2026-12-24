// The scenes of dev/look-bench.mjs: what stands over the rift in each of them.
import * as THREE from 'three';
import {addKit, buildKit} from '../src/kit.mjs';
import {CITY_FILES} from '../src/city/kits.mjs';
import {makePeople} from '../src/people.mjs';
import {Soup} from '../src/soup.mjs';
import {cached} from '../src/places.mjs';
import {createLine} from '../src/line.mjs';
import {LOOK} from './look-kits.mjs';

/** Where the samples hang: the middle of the main rift, 300 m wide, 490 m to its floor. */
const O = [-700, 62, 26];
/** The stations stand with their backs to the rift's sunny wall. */
const PZ = 118;
/** «Ступени» against the other one: the sun comes over the platform. */
const SZ = -102;
const at = (x, y, z) => [O[0] + x, O[1] + y, O[2] + z];

export function addLookKits() {
  for (const [n, k] of Object.entries(LOOK)) { CITY_FILES[`look-${n}`] = k.files; addKit(`look-${n}`, k.files); }
}

const glass = () => cached('mat:look-glass', () => new THREE.MeshStandardMaterial({color: 0x20282c, roughness: 0.05, metalness: 0, envMapIntensity: 0.25, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide}));

/** A point of the city in the metres of a thing that stands at f.at, turned by f.yaw; and back. */
export function local(f, p) {
  const x = p[0] - f.at[0], z = p[2] - f.at[2], c = Math.cos(f.yaw ?? 0), s = Math.sin(f.yaw ?? 0);
  return [x * c - z * s, p[1] - f.at[1], x * s + z * c];
}
export function global(f, p) {
  const c = Math.cos(f.yaw ?? 0), s = Math.sin(f.yaw ?? 0);
  return [f.at[0] + p[0] * c + p[2] * s, f.at[1] + p[1], f.at[2] - p[0] * s + p[2] * c];
}

/** A sample's kit with its panes and people in a group that may move. */
function put(group, name, p, {env, people = true, yaw = 0, name: called = name, hide = [], far = Infinity} = {}) {
  const {extra} = LOOK[name], root = new THREE.Group();
  root.name = `look:${name}`;
  root.position.set(...p); root.rotation.y = yaw;
  group.add(root);
  const kit = buildKit(`look-${name}`, root, {env});
  for (const r of kit.rooms) { if (hide.includes(r.name)) { r.moved = true; r.mesh.visible = false; } r.seen = Math.min(r.seen ?? Infinity, far); }
  if (extra.panes.length) {
    const s = new Soup();
    for (const q of extra.panes) s.quad(...q);
    const m = s.mesh(glass(), `look:${name}:glass`);
    m.renderOrder = 3; m.userData.noCast = true; m.userData.keep = true;
    root.add(m);
  }
  // Panes that belong to a room (the leaves of the train's doors) are hidden with it.
  for (const [room, list] of Object.entries(extra.own ?? {})) {
    if (hide.includes(room)) continue;
    const s = new Soup();
    for (const q of list) s.quad(...q);
    const m = s.mesh(glass(), `look:${name}:${room}`);
    m.renderOrder = 3; m.userData.noCast = true; m.userData.keep = true;
    root.add(m);
  }
  const crowd = people && (extra.stand.length || extra.strolls.length)
    ? makePeople({stand: extra.stand.map((q) => q.map((v) => v ?? undefined)), walk: extra.strolls}, root, {light: (x, y, z) => kit.light(x, y, z)}) : null;
  const walk = {name: called, at: p.slice(), yaw, walk: extra.walk};
  return {
    root, kit, walk,
    move(q, y = walk.yaw) { root.position.set(...q); root.rotation.y = y; walk.at = q.slice(); walk.yaw = y; },
    see(dt, t, eye) { const e = local(walk, eye); kit.update(dt, e); crowd?.update(t, e); },
  };
}

/** A kit of the city as it is today, some of its rooms hidden. */
function stock(group, name, p, hide, {env}) {
  const kit = buildKit(name, group, {at: p, env});
  for (const r of kit.rooms) if (hide.includes(r.name)) { r.moved = true; r.mesh.visible = false; }
  return {root: group, kit, walk: {name, at: p, walk: []}, see(dt, t, eye) { kit.update(dt, eye); }};
}

function scene(list, tick) {
  return {floors: () => list.map((s) => s.walk), update(dt, t, eye) { tick?.(dt, t, eye); }, see(dt, t, eye) { for (const s of list) s.see(dt, t, eye); }};
}

/** A stretch of the way: modules of 72 m from i0 to i1, a gate in the middle of each. */
function way(group, kind, i0, i1, o, z = 0) {
  const list = [];
  for (let i = i0; i <= i1; i++) list.push(put(group, kind, at(i * 72, 0, z), o));
  return list;
}

/** Platforms that go along the stretch and start again: s metres from its middle at the time t. */
function run(s0, v, span) { return (t) => ((s0 + v * t + span / 2) % span + span) % span - span / 2; }

// ---- the try-on: pieces of the two rings by the plan's points (docs/design/city-update/people.md, notes/city-people/rings.json)
const RINGS = {
  K1: {stop: [500, 0], points: [[500, 66, 20], [500, 66, -60], [508, 66, -120], [550, 64, -185], [640, 61, -235], [740, 58, -270], [840, 56, -315], [940, 55, -350], [1040, 55, -360], [1130, 55, -365], [1300, 56, -365], [1640, 58, 0], [1300, 58, 352], [1140, 58, 350], [1000, 58, 335], [860, 58, 290], [720, 60, 240], [610, 63, 208], [530, 65, 165], [502, 66, 105]]},
  K2: {stop: [60, -114], points: [[60, 20, -114], [24, 20.3, -114], [-16, 22, -119], [-60, 24.3, -133], [-136, 29, -160], [-230, 34.6, -184], [-340, 37.5, -197], [-480, 41.5, -199], [-600, 44.5, -182], [-720, 46.5, -158], [-840, 47, -144], [-950, 47, -136], [-1200, 47, -400], [-1000, 60, -900], [0, 64, -1100], [500, 64, -980], [636, 63, -960], [668, 61.7, -934], [681, 60.6, -880], [681, 60, -800], [676, 60, -740], [672, 59, -660], [668, 55, -580], [660, 51, -490], [640, 49, -390], [618, 45.6, -300], [566, 40, -232], [500, 35, -166], [430, 31, -122], [395, 30, -118], [370, 30, -117], [340, 29.5, -116], [250, 26.5, -115], [160, 22.8, -114.5], [100, 20.3, -114]]},
};

/** One ring near its station: gates from `a` to `b` modules, a platform that comes, stands and goes, others on the lower way. */
function ringPart(group, id, a, b, o) {
  const d = RINGS[id], l = createLine({points: d.points, stops: [{at: d.stop}], trains: 1, speed: 40, accel: 1.2, side: 1.2, dwell: 45, bank: 0});
  let s0 = 0, best = Infinity;
  for (let s = 0; s < l.length; s += 0.5) { const p = l.pose(s).p, e = Math.hypot(p[0] - d.stop[0], p[2] - d.stop[1]); if (e < best) { best = e; s0 = s; } }
  const P = (s) => l.pose(((s0 + s) % l.length + l.length) % l.length).p;
  const place = (s, half) => { const p = P(s - half), q = P(s + half); return {at: [0, 1, 2].map((i) => (p[i] + q[i]) / 2), yaw: Math.atan2(-(q[2] - p[2]), q[0] - p[0]), rise: (q[1] - p[1]) / Math.hypot(q[0] - p[0], q[2] - p[2])}; };
  const list = [];
  for (let i = a; i <= b; i++) {
    if (!i) continue;
    const c = place(Math.sign(i) * (39 + 36 + (Math.abs(i) - 1) * 72), 36), g = put(group, 'gate', c.at, {...o, yaw: c.yaw});
    // The rails follow the slope, the gate stays upright.
    g.root.updateMatrix(); g.root.matrix.multiply(new THREE.Matrix4().set(1, 0, 0, 0, c.rise, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); g.root.matrixAutoUpdate = false;
    list.push(g);
  }
  const R0 = a * 72 - 20, R1 = b * 72 + 20, V = 24, A = 1.2, D = V * V / 2 / A, STAY = 30, t1 = (-R0 - D) / V, t2 = t1 + V / A, t3 = t2 + STAY, t4 = t3 + V / A, T = t4 + (R1 - D) / V;
  // It comes, brakes, stands at the stop, goes on; at the end of the piece it starts again.
  const visit = (t) => { const u = ((t % T) + T) % T; return u < t1 ? R0 + V * u : u < t2 ? -A * (t2 - u) ** 2 / 2 : u < t3 ? 0 : u < t4 ? A * (u - t3) ** 2 / 2 : D + V * (u - t4); };
  const rafts = [{s: put(group, 'raft', d.points[0], {...o, name: id}), f: (t) => visit(t + t2 + 4), y: 0}];
  const L = R1 - R0;
  for (let k = 0; k < 2; k++) rafts.push({s: put(group, 'raft', d.points[0], {...o, name: `${id}-${k + 2}`}), f: (t) => R1 - (((L * (k * 0.5 + 0.2) + 18 * t) % L) + L) % L, y: -12});
  const go = (t) => { for (const q of rafts) { const c = place(q.f(t), 18); q.s.move([c.at[0], c.at[1] + q.y, c.at[2]], c.yaw); } };
  go(0);
  return {list: [...list, ...rafts.map((q) => q.s)], go};
}

export const SCENES = {
  rooms: {
    name: 'Поезд, версия 3 · ворота и комнаты',
    text: '<p><b>Что изменилось.</b> Трое тёмных ворот держат поезд, в них двери, лестницы и груз. Между ними восемь сменных комнат, и у каждой свой борт: чайная, зал в два этажа, комнаты с дверью, лавки, смотровая.</p><p><b>Образец.</b> CityFlight в Area18: светлый корпус крупными кусками на тёмной машине.</p><p><b>Путь.</b> Опора стоит с одной стороны, рука толще у ноги. Сторона к Расколу открыта вся.</p><p><b>Трюм.</b> Под каждыми воротами шесть ящиков города ходят по кольцу к люку.</p>',
    views: [
      {name: 'борт на солнце', eye: at(40, 4, 50), to: at(36, 1, 0), fov: 65, fly: true},
      {name: 'три четверти снизу', eye: at(80, -7, 36), to: at(38, 0, 0), fov: 58, fly: true},
      {name: 'нос в лицо', eye: at(108, 1, 9), to: at(36, 2, 0), fov: 45, fly: true},
      {name: 'ворота вблизи', eye: at(27, 2.6, 21), to: at(37, 1.2, 5), fov: 62, fly: true},
      {name: 'против света', eye: at(-4, 8, -46), to: at(36, 1, 0), fov: 62, fly: true},
      {name: 'издали', eye: at(260, 60, 120), to: at(0, -10, 0), fov: 50, fly: true},
      {name: 'в воротах', on: 'rooms', eye: [-3.3, 1.65, 4.4], to: [6, 1.3, 2.6], fov: 74},
      {name: 'чайная', on: 'rooms', eye: [-13.4, 1.65, 3.0], to: [-6, 1.2, 3.6], fov: 74},
      {name: 'зал', on: 'rooms', eye: [4.5, 1.65, 2.7], to: [12.6, 2.1, 2.2], fov: 78},
      {name: 'мост над залом', on: 'rooms', eye: [4.3, 4.6, .2], to: [13, 3.2, -2.6], fov: 76},
      {name: 'комнаты', on: 'rooms', eye: [-13.6, 4.6, .3], to: [-6, 4.2, -.4], fov: 74},
      {name: 'лавки', on: 'rooms', eye: [22.4, 1.65, 2.2], to: [28, 1.3, 1.6], fov: 76},
      {name: 'смотровая', on: 'rooms', eye: [-22.6, 1.65, .6], to: [-40, .9, 0], fov: 76},
      {name: 'салон наверху', on: 'rooms', eye: [22.5, 4.6, .4], to: [27, 4.0, 2.2], fov: 76},
      {name: 'трюм в люк', eye: at(17.2, -1.2, 9.6), to: at(18.2, -1.5, 0), fov: 60, fly: true},
      {name: 'в окно пола', on: 'rooms', eye: [1.5, 1.65, 3.0], to: [-.1, -1.2, 4.2], fov: 74},
    ],
    build(group, o) {
      const L = 72 * 9, f = run(-140, -20, L), low = put(group, 'rooms', at(0, -12, 0), {...o, name: 'rooms2'});
      return scene([put(group, 'rooms', at(36, 0, 0), o), low, ...way(group, 'leg', -4, 4, o)], (dt, t) => low.move(at(f(t), -12, 0)));
    },
  },
  berth: {
    name: 'Порт, версия 3 · трое ворот',
    text: '<p><b>Что изменилось.</b> Перрон стал тремя местами посадки против трёх ворот поезда. Между ними окна во всю комнату поезда, стойки и скамьи.</p><p><b>Груз.</b> Под перроном три рольганга к трём люкам, один длинный вдоль, полки на той же высоте и пост раздатчика напротив средних ворот.</p><p><b>Образец.</b> Платформа CityFlight в Area18: светлое тело станции крупными плитами, громада за ним тёмная. Рама порта держит оба пути: венец над ними, пята под ними, щёки сзади.</p>',
    views: [
      {name: 'с Раскола', eye: at(-52, 10, PZ - 62), to: at(4, 1, PZ + 6), fov: 62, fly: true},
      {name: 'порт вблизи', eye: at(-30, 3, PZ - 25), to: at(2, 0, PZ + 6), fov: 68, fly: true},
      {name: 'снизу', eye: at(30, -9, PZ - 26), to: at(2, -1, PZ + 6), fov: 66, fly: true},
      {name: 'перрон', on: 'berth', eye: [5.4, 1.65, 8.7], to: [24, 1.5, 7.7], fov: 70},
      {name: 'у ворот', on: 'berth', eye: [-6.6, 1.65, 9.3], to: [1.0, 1.3, 5.4], fov: 74},
      {name: 'окно в чайную', on: 'berth', eye: [-6.2, 1.65, 9.0], to: [-10.4, 1.25, 4.6], fov: 70},
      {name: 'груз: у люка', on: 'berth', eye: [-14.2, -1.75, 9.6], to: [-18.4, -2.0, 7.2], fov: 76},
      {name: 'груз: весь уровень', on: 'berth', eye: [-8.9, -1.75, 9.35], to: [1, -2.75, 10.5], fov: 74},
      {name: 'груз: пост', on: 'berth', eye: [-.7, -1.75, 15.9], to: [.1, -2.2, 8.0], fov: 84},
      {name: 'верхний ярус', on: 'berth', eye: [-10.8, 4.6, 8.3], to: [20, 3.7, 7.9], fov: 72},
      {name: 'зал у лифтов', on: 'berth', eye: [36.6, 1.65, 16.9], to: [14, 1.8, 17.3], fov: 70},
      {name: 'издали', eye: at(-190, 40, PZ - 170), to: at(6, -6, PZ), fov: 45, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, f = run(-170, 14, L), low = put(group, 'rooms', at(0, -12, PZ), {...o, name: 'rooms2'}), W = {...o, yaw: Math.PI};
      return scene([put(group, 'berth', at(0, 0, PZ), o), stock(group, 'perron', at(-14, 0, PZ + 10.9), ['gantry', 'body', 'shut', 'hull'], o), put(group, 'rooms', at(0, 0, PZ), {...o, hide: ['shut+']}), low,
        ...way(group, 'leg', -4, -1, W, PZ).map((m, i) => (m.move(at(-75 - i * 72, 0, PZ)), m)), ...way(group, 'leg', 1, 4, W, PZ).map((m, i) => (m.move(at(75 + i * 72, 0, PZ)), m))], (dt, t) => low.move(at(f(t), -12, PZ)));
    },
  },
  train: {
    name: 'Поезд, версия 2 · плотный',
    text: '<p><b>Что изменилось.</b> Зал в 12 м заменили два узких салона, между ними рабочая середина: груз, почта, чай, привод. Над ними вторая палуба, под полом контейнеры города.</p><p><b>Образец.</b> Поезд Лорвилля: жёлтые рамы через 3 м, окна в глубоких нишах, потолок 2,45 м. Из корабля Caterpillar взят открытый короб с трубами под потолком.</p><p><b>Своё.</b> Люди и груз города едут вместе, и пассажир это видит: сквозь решётку в полу, сетку и стекло привода.</p>',
    views: [
      {name: 'салон', on: 'train', eye: [-18.4, 1.65, 3.9], to: [10, 1.25, 4.0], fov: 70},
      {name: 'у чая', on: 'train', eye: [-3.3, 1.65, 4.35], to: [1.5, 1.3, 2.1], fov: 70},
      {name: 'привод за стеклом', on: 'train', eye: [14.2, 1.65, 4.3], to: [19.4, 1.25, 1.6], fov: 70},
      {name: 'проход между салонами', on: 'train', eye: [-13.5, 1.65, 4.7], to: [-13.0, 1.3, -4], fov: 74},
      {name: 'вторая палуба', on: 'train', eye: [-3.6, 4.6, 2.6], to: [8, 4.0, 3.6], fov: 72},
      {name: 'на носу', on: 'train', eye: [27.5, 1.65, 0.9], to: [60, -1.5, 0], fov: 74},
      {name: 'три четверти снизу', eye: at(64, -9, 40), to: at(30, 1, 0), fov: 62, fly: true},
      {name: 'борт на солнце', eye: at(40, 4, 50), to: at(36, 1, 0), fov: 65, fly: true},
      {name: 'борт вблизи', eye: at(47, 2.5, 21), to: at(33, 1.4, 5), fov: 65, fly: true},
      {name: 'нос в лицо', eye: at(108, 1, 9), to: at(36, 2, 0), fov: 45, fly: true},
      {name: 'против света', eye: at(-4, 8, -46), to: at(36, 1, 0), fov: 62, fly: true},
      {name: 'издали', eye: at(260, 60, 120), to: at(0, -10, 0), fov: 50, fly: true},
    ],
    build(group, o) { return scene([put(group, 'train', at(36, 0, 0), o), ...way(group, 'spine', -3, 4, o)]); },
  },
  dock: {
    name: 'Порт, версия 2 · плотный',
    text: '<p><b>Что изменилось.</b> Пустой перрон под крышей в 9 м стал улицей шириной около 3 м и высотой 2,55 м. Над ней ярус для второй палубы поезда, под полом грузовой зал. Нынешний перрон стоит на своём месте.</p><p><b>Образец.</b> CityFlight в Area18: стена нависает над головой на 2,6 м, до ближайшей вещи полтора метра. Из таможни Левски взяты ворота, через которые идут по одному.</p><p><b>Своё.</b> Под ногами сквозь решётку видно, как снимают груз с того же поезда, на котором едешь. Громада вокруг условная.</p>',
    views: [
      {name: 'перрон', on: 'port', eye: [-27.4, 1.65, 8.35], to: [10, 1.45, 8.2], fov: 70},
      {name: 'у двери поезда', on: 'port', eye: [-11.0, 1.65, 9.1], to: [-14.2, 1.35, 5], fov: 72},
      {name: 'зал у лифтов', on: 'port', eye: [36.6, 1.65, 16.9], to: [14, 1.8, 17.3], fov: 70},
      {name: 'ворота зала', on: 'port', eye: [10.7, 1.65, 12.95], to: [3.9, 1.2, 11.4], fov: 74},
      {name: 'верхний ярус', on: 'port', eye: [-28.4, 4.6, 8.35], to: [8, 3.9, 8.0], fov: 72},
      {name: 'спуск', on: 'port', eye: [34.0, 0.9, 14], to: [22, -8.8, 14], fov: 74},
      {name: 'грузовой зал', eye: at(-25.6, -2.9, PZ + 7.2), to: at(-2, -3.6, PZ + 9.6), fov: 72, fly: true},
      {name: 'из поезда на перрон', on: 'train', eye: [6.2, 1.65, 3.7], to: [3.6, 1.4, 14], fov: 74},
      {name: 'нижний ярус', on: 'port', eye: [-33.2, -10.35, 8.5], to: [6, -10.6, 8.3], fov: 70},
      {name: 'с Раскола', eye: at(-52, 10, PZ - 62), to: at(4, 1, PZ + 6), fov: 62, fly: true},
      {name: 'порт вблизи', eye: at(-24, 2, PZ - 26), to: at(4, 1, PZ + 6), fov: 70, fly: true},
      {name: 'все ярусы', eye: at(30, 14, PZ - 34), to: at(0, -1, PZ + 6), fov: 62, fly: true},
      {name: 'издали', eye: at(-190, 40, PZ - 170), to: at(6, -6, PZ), fov: 45, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, f = run(-170, 14, L), low = put(group, 'train', at(0, -12, PZ), {...o, name: 'train2'});
      return scene([put(group, 'port', at(0, 0, PZ), o), stock(group, 'perron', at(-14, 0, PZ + 10.9), ['gantry', 'body', 'shut'], o), put(group, 'train', at(0, 0, PZ), {...o, hide: ['shut+']}), low,
        ...way(group, 'spine', -4, -1, o, PZ).map((m, i) => (m.move(at(-75 - i * 72, 0, PZ)), m)), ...way(group, 'spine', 1, 4, o, PZ).map((m, i) => (m.move(at(75 + i * 72, 0, PZ)), m))], (dt, t) => low.move(at(f(t), -12, PZ)));
    },
  },
  raft: {
    name: 'Версия 1 · платформа А «Подвесная»',
    text: '<p><b>Правила.</b> Г-9: форма из работы. Г-10: размер показывают люди, двери, перила. Ц-1: тёмные корпуса, редкий янтарь.</p><p><b>Паттерн.</b> Подвесной паром в Бискайе и дорога в Вуппертале: видно, на чём всё висит (ПВ-060, П-1). Большое спокойно, мелкое собрано в щелях (П-4).</p><p><b>Почему не коробка.</b> Палуба тонкая, 42 см. Тяжёлое сверху: три горба над тележками, между ними крыша сходит на нет. Борта открыты, видно насквозь.</p>',
    views: [
      {name: 'три четверти снизу', eye: at(64, -9, 40), to: at(30, 1, 0), fov: 62, fly: true},
      {name: 'борт на солнце', eye: at(40, 4, 50), to: at(36, 1, 0), fov: 65, fly: true},
      {name: 'на палубе', on: 'raft', eye: [-24.5, 1.65, 2.6], to: [20, 1.7, 1.2]},
      {name: 'у стекла', on: 'raft', eye: [6.6, 1.65, 2.4], to: [16, 0.6, 14]},
      {name: 'на носу', on: 'raft', eye: [24.8, 1.65, 0.9], to: [60, 0, 0]},
      {name: 'против света', eye: at(-4, 8, -46), to: at(36, 1, 0), fov: 62, fly: true},
      {name: 'нос в лицо', eye: at(108, 1, 9), to: at(36, 2, 0), fov: 45, fly: true},
      {name: 'издали', eye: at(260, 60, 120), to: at(0, -10, 0), fov: 50, fly: true},
    ],
    build(group, o) { return scene([put(group, 'raft', at(36, 0, 0), o), ...way(group, 'gate', -3, 4, o)]); },
  },
  barge: {
    name: 'Платформа Б · «Палуба»',
    text: '<p><b>Правила.</b> Г-4: пассажирская палуба. Г-9: форма из работы. Г-11: под ногами дымка, над головой небо.</p><p><b>Паттерн.</b> Паром: корпус под ногами, лёгкое сверху (ПВ-060, П-5). Мачта, крыша и лампа одно целое, как опоры вокзала в Штутгарте (П-7).</p><p><b>Почему не коробка.</b> Борт расходится, как у корабля. Крылья света стоят на мачтах, опоры только с одной стороны и сходятся в тонкий коготь. На скорости здесь ураган, поэтому для быстрых колец не советую.</p>',
    views: [
      {name: 'три четверти снизу', eye: at(64, -9, 40), to: at(30, 0, 0), fov: 62, fly: true},
      {name: 'борт на солнце', eye: at(40, 4, 50), to: at(36, 0, 0), fov: 65, fly: true},
      {name: 'на палубе', on: 'barge', eye: [-24.5, 1.65, 3.2], to: [20, 1.9, 1.6]},
      {name: 'у борта', on: 'barge', eye: [6.6, 1.65, 2.8], to: [16, 0.6, 14]},
      {name: 'на носу', on: 'barge', eye: [27.9, 1.65, 2.4], to: [60, 0.8, -7]},
      {name: 'против света', eye: at(-4, 8, -46), to: at(36, 0, 0), fov: 62, fly: true},
      {name: 'нос в лицо', eye: at(108, 1, 9), to: at(36, 1, 0), fov: 45, fly: true},
      {name: 'вдоль пути', eye: at(-250, 16, 44), to: at(60, -8, -6), fov: 60, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, b = put(group, 'barge', at(36, 0, 0), o), low = put(group, 'barge', at(0, -12, 0), {...o, name: 'barge2'}), f = run(-120, -18, L);
      return scene([b, low, ...way(group, 'fin', -4, 4, o)], (dt, t) => low.move(at(f(t), -12, 0)));
    },
  },
  way: {
    name: 'Путь А · ворота над Расколом',
    text: '<p><b>Правила.</b> Г-3 и Г-11: ножки уходят в дымку раскола, дна нет. Г-7: повтор ворот до горизонта даёт масштаб.</p><p><b>Паттерн.</b> Вупперталь: повтор опоры и есть образ дороги (ПВ-060, П-2). Глубина идёт за силой, как у моста в Мидлсбро (П-3).</p><p><b>Почему не коробка.</b> Ворота это игольное ушко со срезанными углами, такими же, как у дверей порта. Между ними путь тонкий и висит на тросах.</p>',
    views: [
      {name: 'вдоль пути', eye: at(-250, 16, 34), to: at(60, -8, -6), fov: 60, fly: true},
      {name: 'снизу, из Раскола', eye: at(-60, -78, 60), to: at(60, 2, 0), fov: 70, fly: true},
      {name: 'на носу в пути', on: 'raft', eye: [27.9, 1.65, 0.3], to: [80, 1.2, 0]},
      {name: 'против света', eye: at(-120, 4, -90), to: at(20, -6, 0), fov: 60, fly: true},
      {name: 'ворота вблизи', eye: at(44, -4, 26), to: at(0, -3, 0), fov: 75, fly: true},
      {name: 'сверху', eye: at(-200, 120, 150), to: at(40, -20, 0), fov: 60, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, up = [run(-60, 18, L), run(-60 + L / 2, 18, L)], low = [run(100, -18, L), run(100 + L / 2, -18, L)];
      const rafts = [...up, ...low].map((f, i) => ({f, y: i < 2 ? 0 : -12, s: put(group, 'raft', at(0, 0, 0), {...o, name: i ? `raft${i}` : 'raft'})}));
      return scene([...rafts.map((r) => r.s), ...way(group, 'gate', -4, 4, o)], (dt, t) => { for (const r of rafts) r.s.move(at(r.f(t), r.y, 0)); });
    },
  },
  port: {
    name: 'Версия 1 · станция «Порт»',
    text: '<p><b>Правила.</b> Г-5: открытая платформа и зал внутри. Г-10: глухие стены, щели света. Г-13: квартира, лифт, зал, платформа.</p><p><b>Паттерн.</b> Станция Вестминстер и вокзал Берлина: разрез открыт, ярусы видят друг друга (ПВ-060, П-6). Стрелки у лифтов размером с этаж, как в Левски (К-28).</p><p><b>Почему не коробка.</b> Балки выходят из стены толстыми и сходят на нет, перед платформой ни одной опоры. Нынешний перрон стоит внутри на своём месте, убраны только трубы перед ним. Стена громады вокруг условная.</p>',
    views: [
      {name: 'с Раскола', eye: at(-52, 10, PZ - 62), to: at(4, 1, PZ + 6), fov: 62, fly: true},
      {name: 'с перрона', on: 'quay', eye: [-34, 1.65, 9.6], to: [10, 2.2, 5.5]},
      {name: 'платформа у дверей', on: 'quay', eye: [21.5, 1.65, 12.2], to: [6, 2.9, 0]},
      {name: 'зал лифтов', on: 'quay', eye: [37.2, 1.65, 11.7], to: [14, 2.7, 17]},
      {name: 'из колодца вниз', on: 'quay', eye: [37.4, 1.65, 15.1], to: [22, -8.0, 14.6]},
      {name: 'с платформы на станцию', on: 'raft', eye: [6.2, 1.65, 1.8], to: [12, 2.4, 16]},
      {name: 'нижний ярус', on: 'quay', eye: [-30, -10.35, 12.4], to: [6, -9.6, 5]},
      {name: 'издали', eye: at(-190, 40, PZ - 170), to: at(6, -6, PZ), fov: 45, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, f = run(-170, 14, L), low = put(group, 'raft', at(0, -12, PZ), {...o, name: 'raft2'});
      return scene([put(group, 'quay', at(0, 0, PZ), o), stock(group, 'perron', at(-14, 0, PZ + 10.9), ['gantry', 'body', 'shut'], o), put(group, 'raft', at(0, 0, PZ), o), low,
        ...way(group, 'gate', -4, -1, o, PZ).map((m, i) => (m.move(at(-75 - i * 72, 0, PZ)), m)), ...way(group, 'gate', 1, 4, o, PZ).map((m, i) => (m.move(at(75 + i * 72, 0, PZ)), m))], (dt, t) => low.move(at(f(t), -12, PZ)));
    },
  },
  steps: {
    name: 'Станция «Ступени»',
    text: '<p><b>Правила.</b> Г-5: площадь внутри здания. Г-9: пять рёбер держат крышу и оба пути. Г-7: люди на рядах показывают размер.</p><p><b>Паттерн.</b> Площадь и столб света (К-12), станция как место встречи (К-17), частые рёбра вокзала Афрагола (ПВ-060, П-7).</p><p><b>Почему не коробка.</b> Зал открыт к расколу окнами по 18 м. Ряды спускаются к дверям: сидишь и смотришь, как приходит платформа. Громада вокруг условная.</p>',
    views: [
      {name: 'с Раскола', eye: at(58, 9, SZ + 66), to: at(2, 3, SZ - 8), fov: 62, fly: true},
      {name: 'с террасы', on: 'steps', eye: [2.6, 7.95, -25.4], to: [-9, 1.8, 0]},
      {name: 'сижу на ступенях', on: 'steps', eye: [18.6, 5.7, -19.6], to: [-12, 2.8, 0]},
      {name: 'снизу на зал', on: 'steps', eye: [-1.6, 1.65, -8.4], to: [2, 7.6, -28]},
      {name: 'с платформы', on: 'raft', eye: [-10.6, 1.65, -2.2], to: [2, 5.2, -24]},
      {name: 'вдоль перрона', on: 'steps', eye: [-37, 1.65, -10.2], to: [10, 3.6, -9]},
      {name: 'нижний ярус', on: 'steps', eye: [33, -10.35, -12.6], to: [-6, -9.4, -3]},
      {name: 'издали', eye: at(180, 36, SZ + 175), to: at(0, -2, SZ), fov: 45, fly: true},
    ],
    build(group, o) {
      const L = 72 * 9, f = run(-170, -14, L), low = put(group, 'raft', at(0, -12, SZ), {...o, name: 'raft2'});
      return scene([put(group, 'steps', at(0, 0, SZ), o), put(group, 'raft', at(0, 0, SZ), o), low,
        ...[-3, -2, -1, 0].map((i) => put(group, 'gate', at(-75 + i * 72, 0, SZ), o)), ...[0, 1, 2, 3].map((i) => put(group, 'gate', at(75 + i * 72, 0, SZ), o))], (dt, t) => low.move(at(f(t), -12, SZ)));
    },
  },
  fit: {
    name: 'Примерка к городу',
    text: '<p><b>Правила.</b> Г-3, Г-7, Г-12: раскол, масштаб и движение видны из квартиры и с перрона.</p><p><b>Паттерн.</b> Линия оживляет силуэт города: сам он стоит, движутся огни (ПВ-060, П-8).</p><p><b>Почему не коробка.</b> Это примерка: город включён только на этой странице, в нём и в игре ничего не изменилось. Путь по точкам плана. В нескольких местах он ещё задевает крыши, это видно и записано.</p>',
    city: true,
    views: [
      {name: 'из окна квартиры', eye: [66, 141.65, -73], to: [470, 66, -120], fov: 50, fly: true},
      {name: 'перрон порта', on: 'quay', eye: [-34, 1.65, 9.6], to: [10, 2.4, 5]},
      {name: 'с платформы в пути', on: 'K1-2', eye: [24.8, 1.65, 0.9], to: [60, 0, 0]},
      {name: 'над Расколом', eye: [772, 80, -206], to: [575, 58, -190], fov: 60, fly: true},
      {name: 'порт с площади', eye: [150, 34, -190], to: [40, 24, -110], fov: 65, fly: true},
      {name: 'путь к порту', eye: [-300, 60, -300], to: [60, 24, -110], fov: 50, fly: true},
      {name: 'против солнца', eye: [300, 60, -260], to: [500, 60, -60], fov: 60, fly: true},
    ],
    build(group, o) {
      const k1 = ringPart(group, 'K1', -8, 8, o), k2 = ringPart(group, 'K2', -12, 8, o);
      // Today's line and what of its stop stands in the way are not drawn on this page; the city's own files do not change.
      for (const c of o.city.group.children) if (/^(tram|line)/.test(c.name)) o.off.add(c);
      const st = put(group, 'steps', [500, 66, 0], {...o, yaw: Math.PI / 2, hide: ['giant']});
      const qu = put(group, 'quay', [60, 20, -114], {...o, hide: ['giant']});
      return scene([st, qu, ...k1.list, ...k2.list], (dt, t) => { k1.go(t); k2.go(t); });
    },
  },
};
