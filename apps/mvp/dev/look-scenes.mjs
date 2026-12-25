// The scenes of dev/look-bench.mjs: what stands over the rift in each of them.
import * as THREE from 'three';
import {addKit, buildKit} from '../src/kit.mjs';
import {CITY_FILES} from '../src/city/kits.mjs';
import {makePeople} from '../src/people.mjs';
import {Soup} from '../src/soup.mjs';
import {cached} from '../src/places.mjs';
import {createLine} from '../src/line.mjs';
import {LOOK} from './look-kits.mjs';
import {SILHOUETTES} from './look-sil.mjs';
import {MOUNTAIN} from './look-mount.mjs';
import {GROWTH} from './look-grow.mjs';
import {NET} from './look-net.mjs';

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
export function put(group, name, p, {env, people = true, yaw = 0, name: called = name, hide = [], far = Infinity} = {}) {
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
  const own = {};
  // Panes that belong to a room (the leaves of the train's doors) are hidden with it.
  for (const [room, list] of Object.entries(extra.own ?? {})) {
    if (hide.includes(room)) continue;
    const s = new Soup();
    for (const q of list) s.quad(...q);
    const m = s.mesh(glass(), `look:${name}:${room}`);
    m.renderOrder = 3; m.userData.noCast = true; m.userData.keep = true;
    root.add(m); own[room] = m;
  }
  const crowd = people && (extra.stand.length || extra.strolls.length)
    ? makePeople({stand: extra.stand.map((q) => q.map((v) => v ?? undefined)), walk: extra.strolls}, root, {light: (x, y, z) => kit.light(x, y, z)}) : null;
  const walk = {name: called, at: p.slice(), yaw, walk: extra.walk};
  return {
    root, kit, walk,
    /** A room of the kit that comes and goes: the leaves of a door. */
    show(room, on) { for (const r of kit.rooms) if (r.name === room && !!r.moved === on) { r.moved = !on; r.mesh.visible = on; } if (own[room]) own[room].visible = on; },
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

// ---- the local lines (models/look_mono.py): the ways 5 m off the middle, at a stop 10.14 m; the straight piece of a stop is 36 m each way
const WAY = {away: 5, stop: 10.14, half: 36, fan: 72, span: 48};
export const wayZ = (x) => { const f = Math.min(1, Math.max(0, (Math.abs(x) - WAY.half) / WAY.fan)); return WAY.away + (WAY.stop - WAY.away) * (1 - f * f * (3 - 2 * f)); };

/** There and back: `stay` seconds at 0, a ride of `dist` metres, `away` seconds there, the ride back. {x, still}; still: 0 at home, 1 there, -1 on the way. */
function trip({dist, v, a, stay, away, from = 0}) {
  const up = v / a, L = v * up, ride = dist > L ? 2 * up + (dist - L) / v : 2 * Math.sqrt(dist / a), T = stay + away + 2 * ride;
  const go = (u) => { const h = Math.min(up, ride / 2); if (u < h) return a * u * u / 2; if (u > ride - h) return dist - a * (ride - u) ** 2 / 2; return a * h * h / 2 + v * (u - h); };
  return (t) => {
    const u = (((t + from) % T) + T) % T;
    if (u < stay) return {x: 0, still: 0};
    if (u < stay + ride) return {x: go(u - stay), still: -1};
    if (u < stay + ride + away) return {x: dist, still: 1};
    return {x: dist - go(u - stay - ride - away), still: -1};
  };
}

/** Lights of what flies far away: from a kilometre on a shuttle is a point of light, no hull (Alex, 24.12). */
function farLights(group, n) {
  const pos = new Float32Array(n * 6), col = new Float32Array(n * 6), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({size: 4, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false}));
  m.name = 'look:far-lights'; m.frustumCulled = false; m.userData.noCast = true; m.userData.keep = true;
  group.add(m);
  // Three roads in the sky, 100 to 150 m over the roofs; on each they go one after another both ways.
  const R = Array.from({length: n}, (_, i) => ({a: i * 2.399, r: 1150 + 130 * (i % 9), y: 105 + 14 * (i % 5), s: (i % 2 ? 1 : -1) * 45, k: i}));
  return (t) => {
    R.forEach((q, i) => {
      const w = q.a + q.s * t / q.r;
      // White in front, red behind, 16 m between them: a pair that flies reads as a craft before the walls full of lights.
      const e = w - Math.sign(q.s) * 16 / q.r, on = 0.6 + 0.4 * (Math.sin(t * 5 + q.k * 1.7) > 0);
      pos.set(at(q.r * Math.cos(w), q.y, q.r * Math.sin(w)), i * 6); pos.set(at(q.r * Math.cos(e), q.y, q.r * Math.sin(e)), i * 6 + 3);
      col.set([5.0, 5.2, 5.6], i * 6); col.set([4.2 * on, 0.35 * on, 0.18 * on], i * 6 + 3);
    });
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
}

/** A car of the way s (+1, -1) at x: on the bend it looks along it. */
function carAt(car, x, s) {
  const d = (wayZ(x + 2) - wayZ(x - 2)) / 4 * s;
  car.move(at(x, 0, s * wayZ(x)), (s > 0 ? 0 : Math.PI) - Math.atan(d));
}

export const SCENES = {
  ...NET, ...GROWTH, ...MOUNTAIN, ...SILHOUETTES,
  stop: {
    name: 'Остановка на опоре',
    text: '<p><b>Что это.</b> Та же нога, что держит путь, только толстая. Она проходит сквозь крышу цеха. Наверху остров, вагоны висят с двух сторон. Под полом острова принимают ящики, за стеклом на западной стороне ходят два лифта.</p><p><b>Образец.</b> Станция CityFlight в Area18 (Star Citizen): светлое тело из плит разной глубины. Силуэт: башня Torre de Jaume I в Барселоне.</p><p><b>Пройти самому.</b> Кликни и иди (WASD). Дождись вагона, войди, он отвезёт на 200 м и вернёт. Лифт у стены «ЦЕХ 14» сам везёт вниз на галерею цеха.</p>',
    views: [
      {name: 'три четверти', eye: at(40, 9, 46), to: at(-2, -3, 0), fov: 52, fly: true},
      {name: 'снизу, с крыш', eye: at(-34, -20, 42), to: at(0, -1, 0), fov: 58, fly: true},
      {name: 'вся остановка и цех', eye: at(-92, 10, 104), to: at(-2, -22, 0), fov: 50, fly: true},
      {name: 'край острова', on: 'isle', eye: [-6.1, 1.65, 3.7], to: [4, 1.4, 5.6], fov: 74},
      {name: 'восточный край', on: 'isle', eye: [7.7, 1.65, 4.7], to: [11.4, 1.1, .2], fov: 76},
      {name: 'из лифта на остров', on: 'isle', eye: [-3.1, 1.65, 2.75], to: [1.6, 1.35, 7.5], fov: 78},
      {name: 'где ждут', on: 'isle', eye: [-6.7, 1.65, 1.5], to: [-13.6, 1.0, -.3], fov: 74},
      {name: 'груз под полом', on: 'isle', eye: [7.4, -1.75, 2.6], to: [-1.5, -2.5, .2], fov: 74},
      {name: 'в лифте', on: 'lift1', eye: [.62, 1.65, .5], to: [-9, -1.6, -2.4], fov: 84, t: 22},
      {name: 'галерея цеха', on: 'works', eye: [-5.6, -34.35, 5.2], to: [-16.5, -39.0, -1], fov: 78},
      {name: 'цех из-под крана', eye: at(8.5, -30.2, 12.2), to: at(-13, -41.5, -3), fov: 70, fly: true},
      {name: 'пол цеха', on: 'works', eye: [10.6, -44.35, 6.6], to: [-9, -41.5, -5], fov: 74},
      {name: 'из цеха вверх', on: 'works', eye: [12, -44.35, 7.6], to: [-2, -20, -1], fov: 80},
      {name: 'против света', eye: at(-30, 6, -50), to: at(0, -3, 0), fov: 52, fly: true},
      {name: 'издали', eye: at(250, 34, 150), to: at(0, -14, 0), fov: 40, fly: true},
    ],
    build(group, o) {
      const isle = put(group, 'isle', at(0, 0, 0), o), works = put(group, 'works', at(0, 0, 0), o), cars = [put(group, 'car', at(0, 0, WAY.stop), {...o, name: 'car1'}), put(group, 'car', at(0, 0, -WAY.stop), {...o, name: 'car2', yaw: Math.PI})];
      const lifts = LOOK.lift ? [put(group, 'lift', at(-3.1, 0, 1.2), {...o, name: 'lift1'}), put(group, 'lift', at(-3.1, -36, -1.2), {...o, name: 'lift2'})] : [];
      const ways = [put(group, 'fan', at(WAY.half, 0, 0), o), put(group, 'fan', at(-WAY.half, 0, 0), {...o, yaw: Math.PI}), ...[0, 1, 2, 3].flatMap((i) => [1, -1].map((e) => put(group, 'mono', at(e * (WAY.half + WAY.fan + 24 + 48 * i), 0, 0), o)))];
      const run1 = trip({dist: 215, v: 15, a: 1.2, stay: 40, away: 14}), run2 = trip({dist: 215, v: 15, a: 1.2, stay: 30, away: 26, from: 118}), ride = [trip({dist: 36, v: 2.8, a: .9, stay: 16, away: 14}), trip({dist: 36, v: 2.8, a: .9, stay: 16, away: 14, from: 38})];
      return scene([cars[0], cars[1], ...lifts, isle, works, ...ways], (dt, t) => {
        [run1(t), run2(t)].forEach((q, i) => {
          // Each way has its own side of the island; the doors on that side open only while a car stands.
          const s = i ? -1 : 1, open = q.still === 0;
          carAt(cars[i], q.x * s, s); cars[i].show('shut-', !open); isle.show(i ? 'shut-' : 'shut+', !open);
        });
        lifts.forEach((l, i) => {
          const q = ride[i](t), s = i ? '-' : '+';
          l.move(at(-3.1, -q.x, i ? -1.2 : 1.2)); l.show(`shut${s}`, q.still < 0);
          isle.show(`lift${s}`, q.still !== 0); works.show(`lift${s}`, q.still !== 1);
        });
      });
    },
  },
  shuttle: {
    name: 'Челнок смены',
    text: '<p><b>Что это.</b> Челнок возит бригаду к дальнему заводу. Посередине тёмные ворота с дверями на оба борта, спереди и сзади ряды лицом друг к другу, на корме два ящика города. Он садится в яму над решёткой, поэтому в дверь входят без ступени.</p><p><b>Образец.</b> Orison Transit Shuttle (Star Citizen, CIG): светлая оболочка поверх тёмного брюха. Нос: Genesis Starliner. Кресла: Valkyrie.</p><p><b>Полететь самому.</b> Кликни, войди с причала и подожди: челнок облетит круг над Расколом и вернётся. Дальние челноки только огни, как решил Лёша.</p>',
    views: [
      {name: 'три четверти', eye: at(20, 6, 21), to: at(0, .6, 0), fov: 50, fly: true},
      {name: 'борт', on: 'ferry', eye: [1.5, 1.6, 25], to: [.3, .5, 0], fov: 46, fly: true, t: 62},
      {name: 'нос в лицо', eye: at(26, 2.2, 5), to: at(4, .7, 0), fov: 42, fly: true},
      {name: 'корма', eye: at(-20, 4.4, 14), to: at(-3, .6, 0), fov: 50, fly: true},
      {name: 'бригада ждёт', on: 'pad', eye: [5.2, 1.65, 12.9], to: [-2.2, 1.3, 4.2], fov: 74},
      {name: 'причал к двери', on: 'pad', eye: [-1.1, 1.65, 8.2], to: [.4, 1.2, 0], fov: 74},
      {name: 'внутри, от двери', on: 'ferry', eye: [-1.3, 1.65, 1.5], to: [5, 1.2, 1.2], fov: 78},
      {name: 'внутри, между рядами', on: 'ferry', eye: [-4.5, 1.65, -1.5], to: [3, 1.0, -1.6], fov: 76},
      {name: 'место пилота', on: 'ferry', eye: [5.25, 1.65, .7], to: [9.5, .9, -.4], fov: 80},
      {name: 'в полёте', on: 'ferry', eye: [15, -5.5, 21], to: [0, .4, 0], fov: 50, fly: true, t: 62},
      {name: 'в полёте сзади', on: 'ferry', eye: [-24, 7, 15], to: [2, 0, 0], fov: 52, fly: true, t: 78},
      {name: 'крыша завода', eye: at(48, 30, 56), to: at(-6, -3, 0), fov: 52, fly: true},
      {name: 'против света', eye: at(16, 7, -26), to: at(0, 0, 0), fov: 52, fly: true},
      {name: 'издали, с огнями', eye: at(-120, 52, 46), to: at(120, 24, -4), fov: 60, fly: true},
    ],
    build(group, o) {
      const pad = put(group, 'pad', at(0, 0, 0), o), one = put(group, 'ferry', at(0, 0, 0), o), two = put(group, 'ferry', at(0, 60, 0), {...o, name: 'ferry2', hide: ['hatch-up']}), lights = farLights(group, 34);
      // The shut leaf of the stern is baked 40 m over its place (models/look_ferry.py, AWAY).
      for (const c of [one, two]) for (const m of c.kit.rooms) if (m.name === 'hatch-shut') m.mesh.position.y -= 40;
      // Up from the pit, a wide round over the rift, down again: 1 150 m at up to 24 m/s.
      const C = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 7, 0], [6, 22, 0], [60, 38, 6], [170, 50, 40], [280, 58, 20], [300, 62, -70], [200, 62, -112], [40, 60, -118], [-140, 56, -112], [-250, 50, -60], [-250, 44, 40], [-150, 36, 66], [-50, 26, 30], [-8, 18, 2], [0, 7, 0], [0, 0, 0]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
      const L = C.getLength(), f = trip({dist: L, v: 24, a: 1.4, stay: 45, away: 0}), g = run(-260, 34, 1900), e = new THREE.Vector3(), d = new THREE.Vector3();
      const lamp = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)), new THREE.PointsMaterial({size: 4, sizeAttenuation: false, color: 0xffc070, fog: false, transparent: true, depthWrite: false}));
      lamp.frustumCulled = false; lamp.userData.noCast = true; lamp.userData.keep = true; group.add(lamp);
      return scene([one, two, pad], (dt, t, eye) => {
        const q = f(t % (45 + (L - 24 * 24 / 1.4) / 24 + 2 * 24 / 1.4)), u = Math.min(1, q.x / L);
        C.getPointAt(u, e); C.getTangentAt(u, d);
        // Near the pit it keeps its nose along the pit, in the air it looks where it flies.
        const yaw = Math.min(1, Math.max(0, (e.y - 14) / 14)) * (Math.hypot(d.x, d.z) > 0.05 ? Math.atan2(-d.z, d.x) : 0);
        one.move(at(e.x, e.y, e.z), yaw);
        for (const s of ['shut+', 'shut-', 'hatch-shut']) one.show(s, q.still !== 0);
        one.show('hatch-up', q.still === 0);
        const x2 = g(t), p2 = at(x2 + 330, 34 + 26 * Math.cos(x2 / 700), 62), far = Math.hypot(p2[0] - eye[0], p2[1] - eye[1], p2[2] - eye[2]) > 1000;
        two.move(p2, 0); two.root.visible = !far; lamp.visible = far;
        lamp.geometry.attributes.position.setXYZ(0, ...p2); lamp.geometry.attributes.position.needsUpdate = true;
        lights(t);
      });
    },
  },
  car: {
    name: 'Местный вагон',
    text: '<p><b>Что это.</b> Вагон местной линии: посередине тёмные ворота с двумя дверями на борт, под ними два ящика города, по бокам две светлые комнаты. 148 человек, раз в 90 секунд.</p><p><b>Образец.</b> CityFlight в Area18: короткая машина из крупных светлых рам и тёмного стекла. Как висит, взято у подвесной дороги в Дортмунде.</p><p><b>Путь.</b> Две тонкие балки рядом, вагон держится в щели балки. Кольцо узнаётся по путям один под другим, местная линия по путям рядом.</p>',
    views: [
      {name: 'борт на солнце', eye: at(6, 2, 27), to: at(0, 1.2, 0), fov: 50, fly: true},
      {name: 'три четверти', eye: at(17, 4, 17), to: at(1, 1, 4), fov: 50, fly: true},
      {name: 'три четверти снизу', eye: at(16, -7, 17), to: at(0, .8, 4), fov: 52, fly: true},
      {name: 'нос в лицо', eye: at(24, 1.8, 7), to: at(4, 1.2, 4.6), fov: 40, fly: true},
      {name: 'ворота вблизи', eye: at(-4.5, 2.2, 15), to: at(.4, .9, 7), fov: 56, fly: true},
      {name: 'против света', eye: at(-15, 5, -24), to: at(0, 1.6, 0), fov: 50, fly: true},
      {name: 'издали', eye: at(150, 26, 95), to: at(0, -10, 0), fov: 45, fly: true},
      {name: 'в воротах', on: 'car', eye: [-2.6, 1.65, 1.9], to: [3.2, 1.2, -1.2], fov: 78},
      {name: 'комната с лавками', on: 'car', eye: [3.4, 1.65, .3], to: [8, 1.0, 0], fov: 80},
      {name: 'стоячая комната', on: 'car', eye: [-3.4, 1.65, .5], to: [-8, .9, -.5], fov: 80},
      {name: 'в окно пола', on: 'car', eye: [.9, 1.65, .4], to: [0, -.5, 1.3], fov: 74},
    ],
    build(group, o) {
      const L = 48 * 11, f = run(-150, -22, L), two = put(group, 'car', at(0, 0, -WAY.away), {...o, name: 'car2', yaw: Math.PI});
      return scene([put(group, 'car', at(0, 0, WAY.away), o), two, ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => put(group, 'mono', at(i * 48 - 24, 0, 0), o))], (dt, t) => two.move(at(f(t), 0, -WAY.away)));
    },
  },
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
