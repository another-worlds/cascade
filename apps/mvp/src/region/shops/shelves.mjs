// What a shop's goods stand on: the wall of hooks, the glass case, the shelves
// for packs, the pedestals and the benches of modules, trays of food. A piece
// is made in its own metres (x to the right of who faces it, y up, z to him),
// then laid at its place of mvp-shops.json; `slots` there say where a thing
// is, here is how it lies: a long weapon hangs by its side, what is flat lies
// on a wedge that leans to the eyes, the rest stands.
import * as THREE from 'three';
import {Kit, box, pull} from '../forge/kit.mjs';
import {effectOf, TARGET} from '../forge/screen.mjs';
import {thingSize, thingBox} from '../things.mjs';
import {LIE, LIE_OLD} from '../arms/shapes.mjs';
import {D2R} from '../../game/math.mjs';
import {at} from './rooms.mjs';
import {line, lines, money} from './words.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** What lies flat: how much its wedge leans to the eyes, the wedge's width and depth, how far its middle is off the place's. */
const FLAT = {pistol: [0.44, 0.30, 0.17, -0.07], multitool: [0.44, 0.38, 0.23], tester: [0.5, 0.13, 0.22], battery: [0.35, 0.17, 0.08], wrench: [0.32, 0.33, 0.12], medpen: [0.35, 0.18, 0.07], ration: [0.3, 0.2, 0.15]};
/** A short name for a small plate. */
const SHORT = {battery: 'Батарея', medpen: 'Аптечка', smoke: 'Дымовая', multitool: 'Мультитул', tester: 'Тестер', wrench: 'Ключ', pistol: 'Пистолет', guncase: 'Оружейный кейс', guncrate: 'Оружейный ящик', gunpack: 'Оружейный рюкзак', handbox: 'Ручной ящик', microbench: 'Микроверстак', ration: 'Паёк', bottle: 'Вода 0,5 л', noodles: 'Лапша', bun: 'Пирожок'};
export const shortOf = (it) => (it.module ? it.name : it.kind === 'takecup' || it.kind === 'bun' || it.kind === 'noodles' ? it.name ?? SHORT[it.kind] : SHORT[it.kind] ?? it.name ?? '');

/** From a fixture's metres into its place's. */
export const frameOf = (f) => new THREE.Matrix4().makeRotationY(f.yaw * D2R + Math.PI).setPosition(...f.at);

/** A wedge under a flat thing: `y` the height wanted for its middle, `floor` what it stands on. Returns the height it got. */
function wedgeAt(kind, y, floor) { const [a, , d] = FLAT[kind], s = Math.sin(a) * d / 2; return Math.max(y, floor + 0.008 + s); }
function wedge(k, st, kind, u, y, d, floor) {
  const [a, w, dep, off = 0] = FLAT[kind], c = Math.cos(a) * dep / 2, s = Math.sin(a) * dep / 2;
  u += off;
  k.add(pull([[-c, floor - y], [c, floor - y], [c, s - 0.005], [-c, -s - 0.005]], w, 0.002), st.dark, {p: [u, y, d], r: [0, Math.PI / 2, 0]});
  k.add(box(w - 0.012, 0.004, dep - 0.012, 0.0015), st.mat, {p: [u, y - 0.004, d], r: [a, 0, 0]});
  k.add(box(w, 0.012, 0.005, 0.0015), st.trim, {p: [u, y - s + 0.001, d + c + 0.001], r: [a, 0, 0]});
}

/** The heights of the surface things stand on, by the kind of a fixture. */
const FLOOR = {rack: 0.9965, case: 0.893, bench: 0.82, tray: 0.016, pass: 0.33, stand: 0.868, packs: 0.128, pair: 0};
/** The step of a tray's back row: its prices are seen over the cups before it. */
const RISER = 0.165;
/** A plate hangs so far under a weapon: under the eyes' height the magazine would lie over the name, so there it hangs lower. */
const under = (y) => (y > 1.7 ? 0.205 : 0.262);
/** A long weapon hangs by its middle: the grip is so far to the right of its place. */
const HANG = {rack: 0.36, pair: 0.18};

const BUILD = {
  /** A wall of hooks with a shelf and drawers under it. */
  rack(o) {
    const {k, st, f} = o, w = 2.2, top = 2.36;
    k.box([-w, 0, 0], [w, 0.09, 0.49], st.deep, 0.003); k.box([-w, 0.09, 0], [w, 0.955, 0.53], st.deep, 0.004);
    for (let i = 0; i < 5; i++) for (const [a, b] of [[0.115, 0.50], [0.512, 0.845]]) {
      const x0 = -w + i * 2 * w / 5 + 0.006, x1 = -w + (i + 1) * 2 * w / 5 - 0.006;
      k.box([x0, a, 0.526], [x1, b, 0.546], st.low, 0.005); k.box([(x0 + x1) / 2 - 0.11, b - 0.052, 0.546], [(x0 + x1) / 2 + 0.11, b - 0.038, 0.562], st.steel, 0.003);
    }
    k.box([-w - 0.01, 0.955, 0], [w + 0.01, 0.985, 0.56], st.line, 0.005); k.box([-w + 0.03, 0.985, 0.045], [w - 0.03, 0.9965, 0.535], st.mat, 0.003); k.box([-w - 0.01, 0.952, 0.556], [w + 0.01, 1.0, 0.568], st.trim, 0.003);
    k.box([-w, 1.0, 0.004], [w, top, 0.03], st.board, 0.004);
    for (let i = 0; i < 8; i++) k.box([-w + 0.02, 1.075 + i * 0.165, 0.028], [w - 0.02, 1.087 + i * 0.165, 0.034], st.line, 0.001);
    for (const x of [-w, -w / 3, w / 3, w]) k.box([x - 0.03, 0.99, 0], [x + 0.03, top + 0.02, 0.046], st.line, 0.006);
    canopy(o, w, top);
    f.slots.forEach(([u, y, d], i) => { if (y > 1.2) hooks(k, st, u + HANG.rack, y, d); else if (o.goods[i] && FLAT[o.goods[i].kind]) wedge(k, st, o.goods[i].kind, u, wedgeAt(o.goods[i].kind, y, FLOOR.rack), d, FLOOR.rack); });
    return f.slots.map(([u, y]) => (y > 1.2 ? ['row', o.plate([u + 0.37, y - under(y), 0.052], 0.64, 0.105)] : ['two', o.plate([u, 0.905, 0.584], 0.27, 0.105, 0.34)]));
  },
  /** The same without a shelf, over what stands there. */
  pair(o) {
    const {k, st, f} = o, w = 1.28, top = 2.3;
    k.box([-w, 1.27, 0.004], [w, top, 0.03], st.board, 0.004);
    for (let i = 0; i < 6; i++) k.box([-w + 0.02, 1.345 + i * 0.165, 0.028], [w - 0.02, 1.355 + i * 0.165, 0.034], st.line, 0.001);
    for (const x of [-w, w]) k.box([x - 0.03, 1.25, 0], [x + 0.03, top + 0.02, 0.046], st.line, 0.006);
    k.box([-w - 0.03, 1.24, 0], [w + 0.03, 1.275, 0.05], st.line, 0.005);
    canopy(o, w, top, 0.22);
    f.slots.forEach(([u, y, d]) => hooks(k, st, u + HANG.pair, y, d));
    return f.slots.map(([u, y]) => ['row', o.plate([u + 0.18, y - Math.min(under(y), 0.232), 0.052], 0.64, 0.105)]);
  },
  /** A glass case open from above: pads that lean to the eyes, light along the back. */
  case(o) {
    const {k, st, f, glass} = o, w = 0.85, D = 0.6, y1 = 0.88, rim = 1.065;
    k.box([-w + 0.03, 0, 0.03], [w - 0.03, 0.09, D - 0.03], st.deep, 0.003); k.box([-w + 0.008, 0.09, 0.008], [w - 0.008, y1, D - 0.008], st.deep, 0.004);
    for (let i = 0; i < 3; i++) for (const z of [[D - 0.012, D + 0.004], [-0.004, 0.012]]) k.box([-w + i * 2 * w / 3 + 0.006, 0.115, z[0]], [-w + (i + 1) * 2 * w / 3 - 0.006, y1 - 0.075, z[1]], i === 1 ? st.trim : st.low, 0.005);
    for (const s of [-1, 1]) k.box(s < 0 ? [-w - 0.002, 0.115, 0.02] : [w - 0.014, 0.115, 0.02], s < 0 ? [-w + 0.014, y1 - 0.075, D - 0.02] : [w + 0.002, y1 - 0.075, D - 0.02], st.low, 0.005);
    k.box([-w - 0.006, y1 - 0.05, -0.006], [w + 0.006, y1, D + 0.006], st.steel, 0.006); k.box([-w + 0.02, y1, 0.02], [w - 0.02, 0.893, D - 0.02], st.mat, 0.002);
    for (const [mn, mx] of [[[-w, y1, D - 0.012], [w, rim, D - 0.004]], [[-w, y1, 0.004], [w, rim, 0.012]], [[-w + 0.002, y1, 0.012], [-w + 0.01, rim, D - 0.012]], [[w - 0.01, y1, 0.012], [w - 0.002, rim, D - 0.012]]]) glass.push(box(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 0.001).translate((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2).applyMatrix4(o.M));
    for (const x of [-w + 0.008, w - 0.008]) for (const z of [0.008, D - 0.008]) k.box([x - 0.009, y1, z - 0.009], [x + 0.009, rim + 0.008, z + 0.009], st.steel, 0.002);
    for (const z of [0.008, D - 0.008]) k.box([-w, rim, z - 0.007], [w, rim + 0.012, z + 0.007], st.steel, 0.002);
    for (const x of [-w + 0.007, w - 0.007]) k.box([x - 0.007, rim, 0.008], [x + 0.007, rim + 0.012, D - 0.008], st.steel, 0.002);
    k.box([-w + 0.03, rim - 0.022, 0.016], [w - 0.03, rim - 0.006, 0.034], st.lamp, 0.002);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) o.lamp([x, rim - 0.01, 0.07], 0.09);
    const at0 = f.slots.map(([u, y, d], i) => { const kd = o.goods[i]?.kind ?? 'pistol', h = wedgeAt(kd, y - 0.02, FLOOR.case); wedge(k, st, FLAT[kd] ? kd : 'pistol', u, h, d - 0.03, FLOOR.case); return [u, h, d - 0.03]; });
    return at0.map(([u, , d]) => ['two', o.plate([u - 0.05, 0.928, d + 0.222], 0.34, 0.098, 0.85)]);
  },
  /** Shelves for packs, cases and boxes: a high bay on the left. */
  packs(o) {
    const {k, st, f} = o, w = 1.3, D = 0.55, H = 1.9, m = -0.4;
    k.box([-w, 0, 0.012], [w, 0.1, D - 0.03], st.deep, 0.003); k.box([-w, 0.1, 0], [w, 0.128, D], st.dark, 0.004);
    k.box([-w, 0.12, 0.004], [w, H, 0.024], st.board, 0.003);
    for (const x of [-w + 0.018, m, w - 0.018]) for (const z of [0.03, D - 0.02]) k.box([x - 0.018, 0, z - 0.018], [x + 0.018, H, z + 0.018], st.line, 0.005);
    for (const x of [-w + 0.018, m, w - 0.018]) for (let i = 0; i < 3; i++) k.box([x - 0.008, 0.45 + i * 0.6, 0.04], [x + 0.008, 0.47 + i * 0.6, D - 0.03], st.line, 0.003);
    const shelf = (x0, x1, y) => { k.box([x0, y - 0.03, 0.012], [x1, y, D - 0.004], st.dark, 0.004); k.box([x0, y - 0.036, D - 0.012], [x1, y + 0.004, D + 0.004], st.trim, 0.003); k.box([x0 + 0.03, y - 0.05, D - 0.06], [x1 - 0.03, y - 0.036, D - 0.035], st.lamp, 0.002); for (let x = x0 + 0.3; x < x1; x += 0.6) o.lamp([x, y - 0.06, D - 0.05], 0.055); };
    shelf(m, w, 0.74); shelf(-w, w, 1.36); shelf(-w, w, H);
    return f.slots.map(([u, y]) => ['line', y < 0.5 ? o.plate([u, 0.052, D - 0.006], 0.62, 0.085, 0.5) : o.plate([u, y - 0.055, D + 0.012], 0.62, 0.082, 0.12)]);
  },
  /** A pedestal one walks round; a screen on two posts, the same on both sides. */
  stand(o) {
    const {k, st, f} = o, w = 0.31, D = 0.56, y1 = 0.85;
    k.box([-w + 0.03, 0, 0.03], [w - 0.03, 0.08, D - 0.03], st.deep, 0.003); k.box([-w + 0.008, 0.08, 0.008], [w - 0.008, y1 - 0.045, D - 0.008], st.deep, 0.004);
    for (const z of [[-0.002, 0.012], [D - 0.012, D + 0.002]]) { k.box([-w + 0.02, 0.10, z[0]], [w - 0.02, 0.52, z[1]], st.low, 0.006); k.box([-w + 0.02, 0.535, z[0]], [w - 0.02, 0.74, z[1]], st.wall, 0.006); }
    for (const s of [-1, 1]) { const x = s < 0 ? [-w - 0.002, -w + 0.012] : [w - 0.012, w + 0.002]; k.box([x[0], 0.10, 0.02], [x[1], 0.52, D - 0.02], st.low, 0.006); k.box([x[0], 0.535, 0.02], [x[1], 0.74, D - 0.02], st.wall, 0.006); }
    k.box([-w + 0.004, 0.757, 0.004], [w - 0.004, 0.777, D - 0.004], st.lamp, 0.002);
    k.box([-w - 0.008, y1 - 0.052, -0.008], [w + 0.008, y1, D + 0.008], st.steel, 0.008); k.box([-w + 0.03, y1, 0.07], [w - 0.03, 0.868, D - 0.03], st.mat, 0.004);
    for (const x of [-0.278, 0.278]) k.box([x - 0.013, y1 - 0.02, 0.02], [x + 0.013, 1.24, 0.046], st.steel, 0.004);
    k.box([-w, 1.205, 0.012], [w, 1.635, 0.054], st.line, 0.008); k.box([-w + 0.02, 1.635, 0.022], [w - 0.02, 1.641, 0.044], st.trim, 0.002);
    const c = o.plate([0, 1.42, 0.0552], 0.585, 0.40, 0, 620); o.same(c, [0, 1.42, 0.0108], 0.585, 0.40, Math.PI);
    return f.slots.map(() => ['screen', c]);
  },
  /** A bench along a wall, over each thing a screen that says what it does. */
  bench(o) {
    const {k, st, f} = o, a = f.w / 2, D = 0.54, n = Math.max(2, Math.round(f.w / 0.85));
    k.box([-a, 0, 0], [a, 0.09, D - 0.05], st.deep, 0.003); k.box([-a, 0.09, 0], [a, 0.765, D - 0.02], st.deep, 0.004);
    for (let i = 0; i < n; i++) { const x0 = -a + i * f.w / n + 0.006, x1 = -a + (i + 1) * f.w / n - 0.006; k.box([x0, 0.115, D - 0.022], [x1, 0.735, D - 0.004], i % 3 === 1 ? st.wall : st.low, 0.006); k.box([x0 + 0.05, 0.69, D - 0.004], [x0 + 0.27, 0.704, D + 0.010], st.steel, 0.003); }
    k.box([-a, 0.742, D - 0.012], [a, 0.752, D - 0.003], st.lamp, 0.001);
    k.box([-a - 0.006, 0.765, 0], [a + 0.006, 0.80, D], st.steel, 0.007);
    k.box([-a, 0.80, 0.004], [a, 2.02, 0.022], st.board, 0.003);
    for (let i = 0; i <= n; i++) k.box([-a + i * f.w / n - 0.006, 0.80, 0.02], [-a + i * f.w / n + 0.006, 2.02, 0.028], st.line, 0.002);
    k.box([-a, 2.02, 0], [a, 2.05, 0.30], st.line, 0.006); k.box([-a + 0.04, 2.006, 0.20], [a - 0.04, 2.02, 0.245], st.lamp, 0.002);
    for (let x = -a + 0.4; x < a; x += 0.8) o.lamp([x, 1.99, 0.24], 0.20);
    const gap = Math.min(...f.slots.map(([u], i) => (i ? Math.abs(u - f.slots[i - 1][0]) : 9))), W = Math.min(0.98, gap - 0.07);
    return f.slots.map(([u, y, d], i) => {
      const kd = o.goods[i]?.kind;
      k.box([u - 0.29, 0.80, d - 0.20], [u + 0.29, 0.82, d + 0.20], st.mat, 0.003); k.box([u - 0.29, 0.80, d + 0.20], [u + 0.29, 0.818, d + 0.21], st.trim, 0.002);
      if (FLAT[kd]) wedge(k, st, kd, u, wedgeAt(kd, y, FLOOR.bench), d, FLOOR.bench);
      k.box([u - W / 2 - 0.014, 1.19, 0.02], [u + W / 2 + 0.014, 1.66, 0.046], st.line, 0.006);
      return ['screen', o.plate([u, 1.425, 0.0472], W, 0.44, 0, 620)];
    });
  },
  /** A tray on a counter: two rows, the back one higher. */
  tray(o) {
    const {k, st, f, food} = o, back = food ? 0.145 : 0.065, a = f.w / 2 + 0.03, D = Math.max(...f.slots.map((s) => s[2])) + 0.15, step = Math.abs(f.slots[1][0] - f.slots[0][0]);
    k.box([-a, 0, 0.02], [a, 0.012, D], st.steel, 0.004); k.box([-a + 0.014, 0.010, 0.05], [a - 0.014, 0.016, D - 0.03], st.mat, 0.002);
    for (const s of [-1, 1]) k.box(s < 0 ? [-a, 0, 0.02] : [a - 0.012, 0, 0.02], s < 0 ? [-a + 0.012, 0.03, D] : [a, 0.03, D], st.line, 0.003);
    k.box([-a + 0.012, 0.012, 0.05], [a - 0.012, RISER - 0.004, 0.335], st.steel, 0.004); k.box([-a + 0.02, RISER - 0.005, 0.06], [a - 0.02, RISER, 0.322], st.mat, 0.002);
    k.box([-a, 0, 0.02], [a, RISER + back, 0.036], st.line, 0.005); k.box([-a + 0.02, RISER + back - 0.025, 0.034], [a - 0.02, RISER + back - 0.009, 0.044], st.lamp, 0.002);
    k.box([-a, 0.0, D - 0.008], [a, 0.02, D + 0.004], st.trim, 0.003);
    for (let i = 0; i < 3; i++) o.lamp([(i - 1) * a * 0.7, RISER + back + 0.05, 0.10], 0.06);
    f.slots.forEach(([u, y, d], i) => { const kd = o.goods[i]?.kind, fl = d < 0.35 ? RISER : FLOOR.tray; if (FLAT[kd]) wedge(k, st, kd, u, wedgeAt(kd, y, fl), d, fl); });
    const w = Math.min(0.32, step - 0.012);
    return f.slots.map(([u, , d]) => ['flag', d < 0.35 ? o.plate([u, RISER - 0.034, 0.3485], w, 0.06, 0.38) : o.plate([u, 0.049, D - 0.026], w, 0.06, 0.75)]);
  },
  /** A raised shelf between the cook and the guest. */
  pass(o) {
    const {k, st, f} = o, a = f.w / 2, D = 0.3, y = 0.33;
    k.box([-a, y - 0.024, 0], [a, y - 0.002, D], st.steel, 0.006); k.box([-a + 0.012, y - 0.004, 0.012], [a - 0.012, y, D - 0.012], st.mat, 0.0015);
    for (const x of [-a + 0.03, -0.012, a - 0.03]) for (const z of [0.03, D - 0.05]) k.box([x - 0.012, 0, z - 0.012], [x + 0.012, y - 0.02, z + 0.012], st.steel, 0.003);
    k.box([-a + 0.04, y - 0.036, D - 0.075], [a - 0.04, y - 0.024, D - 0.045], st.lamp, 0.002);
    k.box([-a, y - 0.05, D - 0.004], [a, y - 0.002, D + 0.004], st.line, 0.002);
    for (let i = 0; i < 4; i++) o.lamp([(i - 1.5) * a * 0.55, y - 0.05, D - 0.06], 0.05);
    return f.slots.map(([u]) => ['flag', o.plate([u, y - 0.028, D + 0.0065], 0.232, 0.06, 0.12)]);
  },
};
/** A pair of hooks with a soft lip for one long weapon. */
function hooks(k, st, u, y, off) {
  for (const x of [-0.24, 0.13]) {
    k.box([u + x - 0.011, y - 0.052, 0.03], [u + x + 0.011, y - 0.034, off + 0.05], st.steel, 0.003); k.box([u + x - 0.013, y - 0.053, off + 0.04], [u + x + 0.013, y + 0.012, off + 0.056], st.trim, 0.004); k.box([u + x - 0.02, y - 0.075, 0.028], [u + x + 0.02, y - 0.012, 0.042], st.line, 0.003);
  }
}
/** The lamp over a wall of hooks. */
function canopy({k, st, lamp}, w, top, dep = 0.32) {
  k.box([-w - 0.035, top, 0], [w + 0.035, top + 0.045, dep], st.line, 0.006); k.box([-w + 0.05, top - 0.014, dep - 0.09], [w - 0.05, top, dep - 0.045], st.lamp, 0.002);
  for (const x of [-w, w]) k.add(pull([[0, 0], [dep - 0.02, 0], [dep - 0.02, -0.012], [0.02, -0.12], [0, -0.12]], 0.012, 0.0015), st.line, {p: [x, top, 0], r: [0, -Math.PI / 2, 0]});
  const n = Math.max(2, Math.round(w * 2 / 0.75));
  for (let i = 0; i < n; i++) lamp([-w + (i + 0.5) * 2 * w / n, top - 0.03, dep + 0.05], 0.22);
}

/**
 * Lay one fixture: its pieces into `k` (the place's metres), its plates into
 * `words`. Returns {paint(i, it): the plate of a place, seat(i, thing): how it lies there}.
 */
export function buildFixture(R, k, glass, words, shop, f, st, lamps) {
  const M = frameOf(f), own = new Kit(), goods = f.goods, tmp = new THREE.Matrix4();
  const o = {
    k: own, st, f, goods, glass, M, food: shop.kind === 'food',
    plate(p, w, h, lean = 0, density = 760) { return Object.assign(words.plate(tmp.multiplyMatrices(M, at(p, [0, 0, 1], lean)), w, h, density), {m: [w, h]}); },
    same(q, p, w, h, turn) { words.put(q, tmp.multiplyMatrices(M, at(p, [Math.sin(turn), 0, Math.cos(turn)])), w, h); },
    lamp(p, kk) { lamps.push({p: V(...p).applyMatrix4(M).toArray(), k: kk}); },
  };
  const plates = BUILD[f.type](o);
  for (const g of own.list) g.applyMatrix4(M);
  k.take(own);

  const B = new THREE.Matrix4(), I = new THREE.Matrix4(), T = new THREE.Matrix4();
  /** The place a shelf gives is a weapon's grip; the store lays it by the middle of its underside (things.mjs, `boxThing`). */
  const laid = (it) => { const mid = thingBox(it.kind, it)?.mid; return mid ? T.clone().multiply(I.makeTranslation(...mid)) : T.clone(); };
  /** Where a thing is laid and how it is turned in the place's metres, its middle, how large it is for the dot. */
  function seat(i, it) {
    const [u, y, d] = f.slots[i], long = LIE[it.kind] ?? LIE_OLD[it.kind], hang = (f.type === 'rack' || f.type === 'pair') && y > 1.2;
    if (hang && long) {
      // The muzzle to the left of who looks, the rail up.
      const x = u + HANG[f.type];
      B.makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)).setPosition(x + 0.02, y, d);
      T.multiplyMatrices(M, B).multiply(I.copy(long).invert());
      return {m: laid(it), mid: V(x, y + 0.02, d).applyMatrix4(M).toArray(), r: 0.2};
    }
    const size = thingSize(it.kind, it), fl = f.type === 'tray' ? (d < 0.35 ? RISER : FLOOR.tray) : FLOOR[f.type], flat = FLAT[it.kind];
    let h = Math.max(y, fl);
    if (f.type === 'packs') h = y; if (f.type === 'tray') h = fl;
    const turn = flat || ['module', 'gunpack', 'backpack', 'guncase', 'guncrate', 'handbox', 'microbench'].includes(it.kind) ? 0 : (((i * 37 + it.kind.length * 11) % 9) - 4) * 0.06;
    if (flat) { h = wedgeAt(it.kind, f.type === 'case' ? y - 0.02 : f.type === 'tray' ? 0 : y, fl); B.makeRotationX(flat[0]).setPosition(u, h - 0.001, f.type === 'case' ? d - 0.03 : d); } else B.makeRotationY(turn).setPosition(u, h, d);
    T.multiplyMatrices(M, B);
    return {m: laid(it), mid: V(0, size[1] / 2, 0).applyMatrix4(T).toArray(), r: Math.min(0.3, Math.max(0.05, Math.max(...size) * 0.42))};
  }

  const F = R.data.forge;
  /** `it`: {name, kind, module, price, state: 'on' | 'mine' | 'out' | 'free', why}. */
  function paint(i, it) {
    const [how, q] = plates[i];
    words.paint(q, `${it.state}|${it.name ?? ''}|${it.price ?? ''}|${it.why ?? ''}|${it.q ?? ''}`, (c, w, h) => LOOK[how](c, w, h, it, st, F));
  }
  return {f, seat, paint, plates};
}

const INK = {bg: '#0c1519', off: '#171d21', text: '#eef6fa', dim: '#9db2bd', price: '#6fe597', mine: '#ffc36a', grey: '#83929b'};
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const word = (it) => (it.state === 'mine' ? 'в руках' : it.state === 'free' ? '' : 'ждём груз');
function ground(c, w, h, it, st, bar = 8) { c.fillStyle = it.state === 'on' || it.state === 'mine' ? INK.bg : INK.off; c.fillRect(0, 0, w, h); c.fillStyle = it.state === 'on' ? hex(st.trim.c) : it.state === 'mine' ? INK.mine : '#39444b'; c.fillRect(0, 0, bar, h); }
const ink = (it) => (it.state === 'on' || it.state === 'mine' ? INK.text : INK.grey);
const LOOK = {
  /** One line: the name, the price at the right end. */
  row(c, w, h, it, st) {
    ground(c, w, h, it, st);
    if (it.state === 'free') { line(c, 'свободное место', 22, h / 2 + 2, h * 0.38, w - 40, INK.grey, {weight: 600}); return; }
    const right = it.state === 'on' ? money(it.price) : word(it), rw = line(c, right, w - 14, h / 2 + 2, it.state === 'on' ? h * 0.56 : h * 0.38, w * 0.46, it.state === 'on' ? INK.price : it.state === 'mine' ? INK.mine : INK.grey, {weight: 800, align: 'right'});
    line(c, it.name, 22, h / 2 + 2, h * 0.5, w - rw - 52, ink(it));
  },
  line(c, w, h, it, st) { LOOK.row(c, w, h, it, st); },
  /** Two lines: the name over the price. */
  two(c, w, h, it, st) {
    ground(c, w, h, it, st, 6);
    if (it.state === 'free') { line(c, 'свободно', 16, h / 2, h * 0.32, w - 26, INK.grey, {weight: 600}); return; }
    line(c, it.name, 16, h * 0.29, h * 0.37, w - 24, ink(it));
    line(c, it.state === 'on' ? money(it.price) : word(it), 16, h * 0.70, it.state === 'on' ? h * 0.47 : h * 0.32, w - 24, it.state === 'on' ? INK.price : it.state === 'mine' ? INK.mine : INK.grey, {weight: 800});
  },
  /** A small flag by a plate of food. */
  flag(c, w, h, it, st) {
    ground(c, w, h, it, st, 5);
    if (it.state === 'free') { line(c, 'свободно', 13, h / 2, h * 0.36, w - 22, INK.grey, {weight: 600}); return; }
    const right = it.state === 'on' ? money(it.price) : it.state === 'mine' ? '' : '—';
    if (w > 215) { const rw = line(c, right, w - 9, h / 2 + 1, h * 0.62, w * 0.4, INK.price, {weight: 800, align: 'right'}); line(c, it.name, 13, h / 2 + 1, h * 0.55, w - rw - 28, ink(it)); return; }
    line(c, it.name, 12, h * 0.29, h * 0.46, w - 18, ink(it)); line(c, right, 12, h * 0.75, h * 0.50, w - 18, INK.price, {weight: 800});
  },
  /** The screen of a module: what it is for, its name, what changes, where it is put. */
  screen(c, w, h, it, st, F) {
    const m = it.module ? F.modules[it.module.module ?? it.module] : null, on = it.state === 'on', H = h / 100, bar = hex(st.trim.c);
    c.fillStyle = on || it.state === 'mine' ? INK.bg : INK.off; c.fillRect(0, 0, w, h);
    c.fillStyle = on ? bar : '#39444b'; c.fillRect(0, 0, w, 19 * H);
    const right = on ? money(it.price) : it.state === 'free' ? '' : word(it), rw = line(c, right, w - 12, 10.5 * H, 14 * H, w * 0.5, on ? '#101418' : INK.grey, {weight: 800, align: 'right'});
    line(c, m ? TARGET[m.target].toUpperCase() : it.state === 'free' ? '' : 'ИНСТРУМЕНТ', 14, 10.5 * H, 11 * H, w - rw - 44, on ? '#101418' : INK.grey, {weight: 800});
    if (it.state === 'free') { line(c, 'свободное место', 14, h * 0.55, 13 * H, w - 28, INK.grey, {weight: 600}); return; }
    line(c, it.name, 14, 32 * H, 16.5 * H, w - 28, ink(it));
    const text = m ? m.text : it.kind === 'multitool' ? 'Режет, варит и чинит. Сменные насадки, батарея карабина.' : '';
    const n = lines(c, text, 14, 48 * H, 11 * H, w - 28, 12.5 * H, INK.dim, {most: 2});
    if (m) {
      const eff = effectOf(F, it.module.module ? it.module : {module: it.module, q: it.q}, 1);
      line(c, eff, 14, (n > 1 ? 74.5 : 69) * H, 14 * H, w - 28, on || it.state === 'mine' ? INK.price : INK.grey, {weight: 800});
      line(c, {suit: 'ставят здесь, у кассы', car: 'ставят на борт машины', ship: 'ставят в сервисный люк'}[m.target], 14, (n > 1 ? 90 : 87) * H, 10 * H, w - 28, INK.dim, {weight: 600});
    } else line(c, 'носят на поясе, клавиша 1', 14, (n > 1 ? 79 : 72) * H, 11 * H, w - 28, INK.dim, {weight: 600});
  },
};
