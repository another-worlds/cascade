// The backpack, opened for real (key I), there and as one is: who stands takes
// it over the shoulder into his hands, the left one holds it by its side, and
// draws the front panel up; who is down (C), who has a long bag, or no room
// before his chest goes on a knee and has it on the lap; who sits at a table
// puts it on the table and leans over it, who sits on a bench or at a table
// where things stand has it on the lap (turned on the seat to the free side),
// who lies sits up in the bed and has it over the knees: it opens on every
// seat and every bed. The things in it are the same things, seen from above.
// The world goes on (BODY-1, WORLD-3). Its own small screen in the lid says
// litres and kilograms (BODY-3).
import * as THREE from 'three';
import {Kit, bbox, tube, extr, solidMaterial, thingSize, P} from '../things.mjs';
import {placeMove} from './moves.mjs';
import {createLay} from './lay.mjs';
import {createSeatHands} from '../cars/arms.mjs';
import {FONT, COL} from '../../ui/panel.mjs';
import {surfaceBelow} from './ray.mjs';
import {eyeOf} from '../../body.mjs';
import {goes} from '../../game/frames.mjs';
import {add, mad, clamp, qmul, qrot, qYawPitch, yawPitchOf} from '../../game/math.mjs';

const WALL = 0.018, TILT = 0.34;
/** The open bag from above: width, depth, height. One for long weapons lies across the knees. */
const BAGS = {backpack: {W: 0.43, D: 0.52, H: 0.15}, gunpack: {W: 1.12, D: 0.30, H: 0.13}};
/** The bag that is open now. */
let {W, D, H} = BAGS.backpack;
/** From the eyes to the middle of its floor: down, forward. */
const DOWN = 0.56, AHEAD = 0.45, KNEEL = 1.02;
/** In the hands of one who stands: a little nearer and higher than on the lap, and laid toward him. */
const HOLD = {down: 0.53, ahead: 0.45, tilt: 0.62, lid: 1.62};
/** Who sits at a table straightens up and leans over the pack: the eyes go up and forward. */
const OVER = {up: 0.17, ahead: 0.19};
const easeIO = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const F = {c: 0x434d58, r: 0.92}, F2 = {c: 0x37404a, r: 0.92}, IN = {c: 0x707b86, r: 0.95}, IN2 = {c: 0x5e6974, r: 0.95};

// ---------------------------------------------------------------- the long bag for weapons
function longTray() {
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2;
  k.add(bbox(w, 0.03, d, 0.012), F2, {p: [0, -0.012, 0]});
  k.add(bbox(W + 0.004, 0.006, D + 0.004, 0.002), IN, {p: [0, 0.002, 0]});
  for (const s of [-1, 1]) {
    k.add(bbox(WALL, H, d, 0.008), F, {p: [s * (W / 2 + WALL / 2), H / 2 - 0.004, 0]});
    k.add(bbox(w, H, WALL, 0.008), F, {p: [0, H / 2 - 0.004, s * (D / 2 + WALL / 2)]});
    k.add(bbox(0.004, H - 0.02, D, 0.0015), IN2, {p: [s * (W / 2 - 0.001), H / 2, 0]});
    k.add(bbox(W, H - 0.02, 0.004, 0.0015), IN2, {p: [0, H / 2, s * (D / 2 - 0.001)]});
    // Side pockets and the straps that hung on the shoulders.
    k.add(bbox(0.045, 0.10, 0.22, 0.018), F2, {p: [s * (w / 2 + 0.02), 0.055, 0.02]});
    k.add(bbox(0.032, 0.012, 0.024, 0.004), P.orange, {p: [s * (w / 2 + 0.022), 0.108, 0.02]});
    k.add(tube([[s * 0.13, 0.02, d / 2 + 0.004], [s * 0.15, 0.005, d / 2 + 0.05], [s * 0.21, -0.004, d / 2 + 0.035], [s * 0.235, 0.03, d / 2 + 0.004]], 0.012, 16, 8), P.strap);
  }
  // The zip runs round the edge.
  for (const s of [-1, 1]) { k.add(bbox(0.007, 0.005, d - 0.02, 0.002), P.steel, {p: [s * (W / 2 + WALL / 2), H - 0.002, 0]}); }
  k.add(bbox(w - 0.02, 0.005, 0.007, 0.002), P.steel, {p: [0, H - 0.002, D / 2 + WALL / 2]});
  k.add(bbox(0.014, 0.008, 0.034, 0.003), P.orange, {p: [W / 2 - 0.06, H + 0.001, D / 2 + WALL + 0.010], r: [0.7, 0, 0]});
  return k.merge();
}
function longLid() {
  // Hinge at the far edge: the lid lies over the tray toward the viewer (+z).
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2;
  k.add(bbox(w, 0.05, d, 0.022), F, {p: [0, 0.026, d / 2]});
  k.add(bbox(w - 0.12, 0.030, 0.17, 0.012), F2, {p: [0, 0.056, d * 0.66]});
  k.add(bbox(w - 0.10, 0.026, 0.09, 0.010), F2, {p: [0, 0.055, d * 0.24]});
  for (const s of [-1, 1]) k.add(bbox(0.024, 0.006, d - 0.05, 0.0025), P.strap, {p: [s * 0.17, 0.073, d / 2]});
  // The inner side: a net pocket and the screen's frame.
  k.add(bbox(W, 0.004, D, 0.0015), IN, {p: [0, 0.0, d / 2]});
  k.add(bbox(W - 0.05, 0.008, 0.012, 0.003), P.strap, {p: [0, -0.004, d * 0.52]});
  for (let i = 0; i < 9; i++) k.add(bbox(0.003, 0.003, 0.17, 0.001), P.strap, {p: [-W / 2 + 0.045 + i * (W - 0.09) / 8, -0.003, d * 0.73]});
  for (let i = 0; i < 4; i++) k.add(bbox(W - 0.06, 0.003, 0.003, 0.001), P.strap, {p: [0, -0.003, d * 0.58 + i * 0.045]});
  k.add(bbox(0.330, 0.016, 0.130, 0.006), P.dark, {p: [0, -0.007, d * 0.27]});
  return k.merge();
}

// ---------------------------------------------------------------- the rucksack of cloth
/** The rucksack's outline from above: the shoulders round, the bottom nearly square; +y is its top (the far end). */
function outline(w, d, top, low, n = 9) {
  const out = [], arc = (cx, cy, r, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(w / 2 - top, d / 2 - top, top, 0); arc(-w / 2 + top, d / 2 - top, top, Math.PI / 2); arc(-w / 2 + low, -d / 2 + low, low, Math.PI); arc(w / 2 - low, -d / 2 + low, low, Math.PI * 1.5);
  return out;
}
const UP = {r: [-Math.PI / 2, 0, 0]}; // an outline (x, y) pulled along z lies down: its top looks away, −z
const TOP = 0.135, LOW = 0.05;
/** Which part of it is what: the main room, and by its side two pockets for what is small. */
const ROOMS = () => { const w = W - 0.02, main = w * 0.62, side = w - main - 0.012; return {main: {x: -w / 2 + main / 2, z: 0, w: main, d: D - 0.05}, near: {x: w / 2 - side / 2, z: (D - 0.05) * 0.26, w: side, d: (D - 0.05) * 0.46}, far: {x: w / 2 - side / 2, z: -(D - 0.05) * 0.235, w: side, d: (D - 0.05) * 0.43}}; };
const CLOTH = {c: 0x44525f, r: 0.95}, CLOTH2 = {c: 0x3a4651, r: 0.95}, LINING = {c: 0x98a1a6, r: 0.96}, LINING2 = {c: 0x828b91, r: 0.96}, NET = {c: 0x20262b, r: 0.9};
const rim = (o, y, r, n = 90) => tube(o.map(([x, z]) => [x, y, -z]), r, n, 7, true);
function trayGeo() {
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2, big = outline(w, d, TOP + WALL, LOW + WALL), hole = outline(W, D, TOP, LOW), lin = outline(W - 0.006, D - 0.006, TOP - 0.003, LOW - 0.003);
  // The back with its padding, the soft wall round it, the lining of another colour.
  k.add(extr(big, 0.026, 0.008), CLOTH2, {p: [0, -0.014, 0], ...UP});
  k.add(extr(lin, 0.004, 0.001), LINING, {p: [0, 0.002, 0], ...UP});
  k.add(extr(big, H, 0.007, [hole.slice().reverse()]), CLOTH, {p: [0, H / 2, 0], ...UP});
  k.add(extr(hole, H - 0.012, 0.001, [lin.slice().reverse()]), LINING2, {p: [0, H / 2 - 0.003, 0], ...UP});
  // Piping on its seams, the zip on its rim, two pullers of cord.
  k.add(rim(outline(w + 0.002, d + 0.002, TOP + WALL, LOW + WALL), 0.018, 0.0042), CLOTH2); k.add(rim(outline(w + 0.003, d + 0.003, TOP + WALL, LOW + WALL), H * 0.72, 0.0034), CLOTH2);
  k.add(rim(outline(W + WALL, D + WALL, TOP + WALL / 2, LOW + WALL / 2), H + 0.001, 0.0036), P.steel);
  for (const q of [-1, 1]) { k.add(bbox(0.012, 0.007, 0.022, 0.003), P.steel, {p: [q * (W / 2 + WALL / 2), H + 0.004, D / 2 - 0.07]}); k.add(tube([[q * (W / 2 + WALL / 2), H + 0.005, D / 2 - 0.058], [q * (W / 2 + 0.03), H - 0.004, D / 2 - 0.035], [q * (W / 2 + 0.032), H - 0.03, D / 2 - 0.03]], 0.0034, 12, 6), P.orange); }
  // The handle at its top, the shoulder straps that hang under it, the belt.
  k.add(tube([[-0.055, H * 0.62, -d / 2 + 0.004], [-0.045, H * 0.72, -d / 2 - 0.042], [0.045, H * 0.72, -d / 2 - 0.042], [0.055, H * 0.62, -d / 2 + 0.004]], 0.0105, 20, 9), P.strap);
  for (const q of [-1, 1]) {
    k.add(tube([[q * 0.07, -0.022, -d / 2 + 0.05], [q * 0.13, -0.085, -d * 0.22], [q * 0.17, -0.115, d * 0.10], [q * 0.19, -0.05, d / 2 - 0.05]], 0.016, 26, 8), P.strap, {s: [1, 0.9, 1]});
    k.add(bbox(0.03, 0.013, 0.03, 0.004), P.orange, {p: [q * 0.17, -0.105, d * 0.12]});
    // A pocket on each side: cloth with a rubber edge, and the strap that draws the side in.
    k.add(bbox(0.044, 0.100, 0.17, 0.021), CLOTH, {p: [q * (w / 2 + 0.010), 0.046, d * 0.24]}); k.add(bbox(0.047, 0.010, 0.172, 0.005), P.orange, {p: [q * (w / 2 + 0.010), 0.098, d * 0.24]});
    k.add(bbox(0.006, 0.020, 0.16, 0.002), P.strap, {p: [q * (w / 2 + 0.004), H * 0.5, -d * 0.12]}); k.add(bbox(0.012, 0.026, 0.034, 0.004), P.dark, {p: [q * (w / 2 + 0.008), H * 0.5, -d * 0.10]});
  }
  // The walls inside: the main room on the left, two pockets on the right with rubber edges.
  const R0 = ROOMS(), x = R0.main.x + R0.main.w / 2 + 0.006, L = D - 0.03, z = (R0.near.z - R0.near.d / 2 + R0.far.z + R0.far.d / 2) / 2;
  k.add(bbox(0.007, H * 0.70, L, 0.003), LINING2, {p: [x, H * 0.35, 0]}); k.add(tube([[x, H * 0.70, -L / 2 + 0.004], [x, H * 0.685, 0], [x, H * 0.70, L / 2 - 0.004]], 0.0048, 20, 7), P.orange);
  k.add(bbox(R0.near.w + 0.008, H * 0.60, 0.007, 0.003), LINING2, {p: [R0.near.x, H * 0.30, z]}); k.add(tube([[R0.near.x - R0.near.w / 2, H * 0.60, z], [R0.near.x, H * 0.575, z], [R0.near.x + R0.near.w / 2, H * 0.60, z]], 0.0045, 14, 7), P.orange);
  // Loops along the main room, a clip for keys in the near pocket.
  for (let i = 0; i < 5; i++) k.add(bbox(0.0035, 0.016, 0.030, 0.0012), P.strap, {p: [-W / 2 + 0.005, H * 0.60, -D * 0.30 + i * D * 0.15]});
  k.add(tube([[W / 2 - 0.006, H * 0.62, R0.near.z], [W / 2 - 0.022, H * 0.50, R0.near.z + 0.01], [W / 2 - 0.02, H * 0.38, R0.near.z]], 0.0024, 12, 6), P.orange);
  return k.merge();
}
function lidGeo() {
  // The front panel: its hinge is the top of the rucksack, it lies over the rooms toward the viewer (+z).
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2, at = (o) => ({p: [0, 0, d / 2], ...o});
  k.add(extr(outline(w, d, TOP + WALL, LOW + WALL), 0.030, 0.011), CLOTH, at({p: [0, 0.016, d / 2], ...UP}));
  // Outside: a deep pocket with its own zip, a small one over it, the straps with their buckles.
  k.add(extr(outline(w * 0.72, d * 0.42, 0.04, 0.045), 0.034, 0.013), CLOTH2, {p: [0, 0.042, d * 0.70], ...UP}); k.add(tube([[-w * 0.30, 0.060, d * 0.525], [0, 0.063, d * 0.518], [w * 0.30, 0.060, d * 0.525]], 0.0034, 16, 6), P.steel);
  k.add(extr(outline(w * 0.56, d * 0.20, 0.05, 0.03), 0.026, 0.010), CLOTH2, {p: [0, 0.038, d * 0.30], ...UP}); k.add(tube([[-w * 0.22, 0.052, d * 0.225], [0, 0.054, d * 0.218], [w * 0.22, 0.052, d * 0.225]], 0.003, 16, 6), P.steel);
  for (const q of [-1, 1]) { k.add(bbox(0.022, 0.005, d - 0.12, 0.002), P.strap, {p: [q * w * 0.36, 0.034, d * 0.52]}); k.add(bbox(0.032, 0.013, 0.040, 0.004), P.dark, {p: [q * w * 0.36, 0.040, d * 0.50]}); }
  // Inside: the lining, a net pocket held by a rubber edge, the frame of its small screen.
  k.add(extr(outline(W - 0.004, D - 0.004, TOP, LOW), 0.005, 0.001), LINING, {p: [0, 0.0, d / 2], ...UP});
  const nw = W - 0.07, n0 = d * 0.52, n1 = d * 0.90;
  k.add(tube([[-nw / 2, -0.010, n0], [0, -0.016, n0 + 0.006], [nw / 2, -0.010, n0]], 0.0045, 18, 7), P.orange);
  for (let i = 0; i <= 12; i++) k.add(bbox(0.0022, 0.0022, n1 - n0, 0.0008), NET, {p: [-nw / 2 + i * nw / 12, -0.008, (n0 + n1) / 2]});
  for (let i = 1; i <= 7; i++) k.add(bbox(nw, 0.0022, 0.0022, 0.0008), NET, {p: [0, -0.008, n0 + (n1 - n0) * i / 7]});
  k.add(bbox(0.330, 0.016, 0.130, 0.006), P.dark, {p: [0, -0.007, d * 0.27]});
  return k.merge();
}

/** The things of the rucksack in its rooms: the small ones find a pocket, the others the main room. */
function createRooms() {
  const R0 = ROOMS(), lays = Object.fromEntries(Object.entries(R0).map(([k, r]) => [k, createLay(r.w, r.d, {low: true, layers: 3})])), of = new Map();
  const SMALL = /^(?:medpen|bandage|ration|can|bun|noodles|bottle|canteen|cup|takecup)/;
  const pocket = (t) => { const z = thingSize(t.kind, t), m = Math.max(...z); return m > 0.19 || z[0] * z[2] > 0.013 ? null : SMALL.test(t.kind) ? 'near' : 'far'; };
  return {
    w: W - 0.02, d: D - 0.02, rooms: R0,
    /** Which room a thing lies in: main, near, far. */
    room: (id) => of.get(id) ?? null,
    sync(items) {
      const ids = new Set(items.map((t) => t.id));
      for (const id of of.keys()) if (!ids.has(id)) of.delete(id);
      for (const t of items) if (!of.has(t.id)) { const q = pocket(t); of.set(t.id, q && lays[q].free([...items.filter((x) => of.get(x.id) === q), t]) ? q : 'main'); }
      for (const [k, l] of Object.entries(lays)) l.sync(items.filter((t) => of.get(t.id) === k));
    },
    pose(id, out) { const k = of.get(id), o = k && lays[k].pose(id, out); if (!o) return null; o.p.x += R0[k].x; o.p.z += R0[k].z; o.mid.x += R0[k].x; o.mid.z += R0[k].z; return o; },
  };
}

export function createPack(ctx) {
  const {R, rig, store, g, game} = ctx;
  const root = new THREE.Group(), tray = new THREE.Group(), hinge = new THREE.Group();
  root.name = 'things:pack'; root.visible = false; root.add(tray);
  R.view.scene.add(root);
  const mat = solidMaterial({key: 'pack'});
  const FORM = Object.fromEntries(Object.entries(BAGS).map(([kind, b]) => { ({W, D, H} = b); const long = kind !== 'backpack'; return [kind, {...b, tray: long ? longTray() : trayGeo(), lid: long ? longLid() : lidGeo(), lay: long ? createLay(W - 0.02, D - 0.02, {low: true, layers: 3}) : createRooms()}]; }));
  const base = new THREE.Mesh(FORM.backpack.tray, mat), lid = new THREE.Mesh(FORM.backpack.lid, mat);
  base.name = 'pack:tray'; lid.name = 'pack:lid'; base.receiveShadow = lid.receiveShadow = true; base.castShadow = lid.castShadow = true;
  hinge.add(lid); tray.add(base, hinge);
  // The screen in the lid.
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 288;
  const cx = cv.getContext('2d', {willReadFrequently: true}), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.312, 0.117), new THREE.MeshStandardMaterial({color: 0x000000, roughness: 0.25, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.25}));
  scr.rotation.set(Math.PI / 2, 0, 0); scr.name = 'pack:screen';
  hinge.add(scr);
  let lay = null;
  /** The bag on the back takes its form. */
  function form(kind) {
    const F0 = FORM[kind] ?? FORM.backpack;
    if (F0.lay === lay) return;
    ({W, D, H, lay} = F0);
    base.geometry = F0.tray; lid.geometry = F0.lid;
    hinge.position.set(0, H + 0.002, -(D / 2 + WALL)); scr.position.set(0, -0.0155, (D + WALL * 2) * 0.27);
  }
  form('backpack');
  let drawn = '';
  function face() {
    const p = R.st.person, over = ctx.focus?.e?.where === 'placed' && ctx.focus.e.tag === 'pack' ? ctx.focus.e.data : null;
    const key = JSON.stringify([Math.round((p.vol ?? 0) * 10), p.vol_max, Math.round((p.mass_g ?? 0) / 100), over?.id, over?.ml]);
    if (key === drawn) return;
    drawn = key;
    const c = cx, w = cv.width, h = cv.height, t = (s, x, y, px, col, wt = 600, al = 'left') => { c.font = `${wt} ${px}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
    c.fillStyle = '#07141b'; c.fillRect(0, 0, w, h);
    const used = p.vol ?? 0, max = p.vol_max || 32, k = clamp(used / max, 0, 1);
    t(`${ctx.litres(used)}`, 28, 84, 76, '#eaf6fb', 700); const lw = c.measureText(`${ctx.litres(used)}`).width;
    t(`из ${ctx.litres(max)}`, 28 + lw + 18, 84, 42, '#8fb0bd');
    t(`на вас ${ctx.kg(p.mass_g ?? 0)}`, w - 28, 84, 44, (p.mass_g ?? 0) > 40000 ? '#ffb35c' : '#c9dde6', 600, 'right');
    c.fillStyle = '#15303d'; c.fillRect(28, 112, w - 56, 22); c.fillStyle = k > 0.92 ? '#ffb35c' : '#4fc6f5'; c.fillRect(28, 112, (w - 56) * k, 22);
    if (over) { t(over.name, 28, 196, 46, '#ffffff', 700); const bits = [ctx.kg(over.g ?? 0), ctx.litres(over.vol ?? 0)]; if (over.ml_max > 0) bits.push(`${over.ml} мл`); if (over.quality) bits.push(`качество ${Math.round(over.quality)}`); if (over.kind === 'battery') bits.push(`заряд ${Math.round(over.charge)} %`); t(bits.join('  ·  '), 28, 256, 42, '#9fd4e8'); } else t('наведите точку на вещь', 28, 216, 40, '#6f929f', 500);
    tex.needsUpdate = true;
  }
  void COL;

  const st = {on: false, k: 0, phase: 'shut', t: 0, eye: null, yaw: 0, own: false, kind: 'kneel', bed: null, how: null, from: null, lidK: 0, end: null, tilt: TILT, off: [0, 0, 0], head: null, table: false};
  let seen = null, frame = null;

  /** Where the pack's floor is for eyes at `eye` looking along `yaw` (the frame's own metres). */
  const spotOf = (eye, yaw, h = null) => add(eye, [-Math.sin(yaw) * (h?.ahead ?? AHEAD), -(h?.down ?? DOWN), -Math.cos(yaw) * (h?.ahead ?? AHEAD)]);
  /** The chair or the sofa one sits in, when it is one solid with its back: straight ahead the knees are in it; to the sides are its arms. */
  const under = (c) => {
    const s = g.pose?.kind === 'sit' ? R.rest.spot?.pos : null;
    return !!s && s[0] > c.min[0] && s[0] < c.max[0] && s[2] > c.min[2] && s[2] < c.max[2] && s[1] > c.min[1] && s[1] < c.max[1] && c.max[1] < s[1] + 0.8;
  };
  /** Does a solid cross this box? (`colliders` answers by its grid: more than what is there.) */
  const crossed = (f, x0, z0, x1, z1, y0, y1, lap = false) => (f.colliders(x0, z0, x1, z1) ?? []).some((c) => (c.type === 'box' && c.min[1] < y1 && c.max[1] > y0 && c.min[0] < x1 && c.max[0] > x0 && c.min[2] < z1 && c.max[2] > z0 && !(lap && under(c)))
    || (c.type === 'obb' && c.y0 < y1 && c.y1 > y0 && Math.hypot(c.x - (x0 + x1) / 2, c.z - (z0 + z1) / 2) < Math.max(c.hx, c.hz) + (x1 - x0) / 2));
  const empty = (x, z, r, y0, y1, lap) => !crossed(g.frame, x - r, z - r, x + r, z + r, y0, y1, lap);
  /** Is the floor of the pack free there, and (lid) the air where its lid stands? */
  function clear(eye, yaw, lidToo, lap, h = null) {
    const p = spotOf(eye, yaw, h), far = W / 2 - 0.26;
    // A long one asks for its whole length.
    for (const s of far > 0.1 ? [-far, 0, far] : [0]) {
      const x = p[0] + Math.cos(yaw) * s, z = p[2] - Math.sin(yaw) * s;
      if (!empty(x, z, 0.30, p[1] - 0.05, p[1] + 0.35, lap)) return false;
      if (lidToo && !empty(x - Math.sin(yaw) * 0.36, z - Math.cos(yaw) * 0.36, 0.22, p[1] + 0.12, p[1] + 0.55, lap)) return false;
    }
    return true;
  }
  /**
   * A free place for it on the table before the one who sits: {at, yaw},
   * {busy} when things stand there, null when there is no table.
   */
  function onTable(yaw) {
    const f = g.frame, eye = g.pose.eye, fw = [-Math.sin(yaw), 0, -Math.cos(yaw)], rt = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const hw = W / 2 + WALL + 0.012, hd = D / 2 + WALL + 0.012;
    let busy = false;
    for (const s of [0, 0.08, -0.08, 0.16, -0.16, 0.24, -0.24, 0.32, -0.32, 0.42, -0.42]) for (const d of [0.48, 0.53, 0.58, 0.64, 0.70, 0.78]) {
      const c = mad(mad(eye, fw, d), rt, s), h = surfaceBelow(f, c, -0.26, 0.5);
      if (h == null) continue;
      const corner = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => mad(mad(c, rt, a * hw), fw, b * hd));
      if (corner.some((p) => { const y = surfaceBelow(f, p, -0.26, 0.5); return y == null || Math.abs(y - h) > 0.012; })) continue;
      const xs = corner.map((p) => p[0]), zs = corner.map((p) => p[2]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const stands = crossed(f, x0, z0, x1, z1, h + 0.03, h + 0.4)
        || R.st.person.world.some((t) => { if (!t.pos) return false; const p = f.toLocal(t.pos); if (Math.abs(p[1] - h) > 0.15) return false; const q = [p[0] - c[0], 0, p[2] - c[2]], z = store.get(t.id)?.size, r = z ? Math.max(z[0], z[2]) / 2 : 0.05; return Math.abs(q[0] * rt[0] + q[2] * rt[2]) < hw + r && Math.abs(q[0] * fw[0] + q[2] * fw[2]) < hd + r; });
      if (stands) { busy = true; continue; }
      return {at: [c[0], h + 0.028, c[2]], yaw};
    }
    return busy ? {busy} : null;
  }
  const no = (a, b) => { R.toast(a, b); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; };
  const TURNS = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI];
  /** The turns on a seat: before the body, then to the sides as far as the head goes. */
  const SIDES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.55, -1.55, 1.85, -1.85];
  /**
   * Where the pack of one who sits or lies opens: {how: 'table' | 'lap' |
   * 'side' | 'tight' | 'bed', eye, at: the middle of its floor, yaw, tilt}.
   * There is always a place: a table with half a metre free; the lap, straight
   * or turned to the free side; the knees and the edge of the table; in a bed
   * one sits up as far as the bunk above lets one.
   */
  function where() {
    const p = g.pose, eye = p.eye;
    if (p.kind === 'lie') {
      const s = R.rest.spot, a = (s.yaw ?? 0) * Math.PI / 180, h = [-Math.sin(a), 0, -Math.cos(a)], b = s.pos;
      const o = mad(b, h, 0.46), up = [0.66, 0.60, 0.54, 0.48, 0.42].find((u) => empty(o[0], o[2], 0.12, b[1] + 0.3, b[1] + u + 0.13)) ?? 0.42;
      return {how: 'bed', eye: [o[0], b[1] + up, o[2]], at: [b[0] + h[0] * 0.01, b[1] + Math.max(0.05, up - DOWN), b[2] + h[2] * 0.01], yaw: a + Math.PI, tilt: TILT};
    }
    const yaw = yawPitchOf(qrot(p.q, [0, 0, -1])).yaw, t = onTable(yaw);
    if (t?.at) return {how: 'table', eye: add(eye, [-Math.sin(yaw) * OVER.ahead, OVER.up, -Math.cos(yaw) * OVER.ahead]), at: t.at, yaw, tilt: 0};
    for (const lid of [true, false]) for (const a of SIDES) if (clear(eye, yaw + a, lid, !a)) return {how: a ? 'side' : 'lap', eye, at: spotOf(eye, yaw + a), yaw: yaw + a, tilt: TILT};
    return {how: 'tight', eye: add(eye, [0, 0.10, 0]), at: add(eye, [-Math.sin(yaw) * 0.36, -0.44, -Math.cos(yaw) * 0.36]), yaw, tilt: 0.12};
  }

  function open() {
    if (st.on) return close();
    const p = R.st.person;
    if (!p.back) { R.toast('Рюкзака на спине нет', 'его можно купить или найти'); return true; }
    if (rig.cur) return true;
    if (ctx.held && ctx.two(ctx.held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    if (g.pose?.kind === 'ride') { R.toast('В кабине рюкзак не разложить', 'G — убрать в него то, что в руке'); return true; }
    if (g.pose?.kind === 'lean') { R.lean.off(); return true; }
    if (g.pose && !(['sit', 'lie'].includes(g.pose.kind) && ['sit', 'lie'].includes(R.rest.state))) return true; // on the way down or up
    if (!g.pose && !g.body.grounded) return true;
    form(p.back.kind);
    // Who sits or lies: `where`; who stands has it in his hands, turned to where there is room; else on a knee.
    let yaw = g.body.yaw;
    const low = [g.body.pos[0], g.body.pos[1] + KNEEL, g.body.pos[2]], w = g.pose ? where() : null, up = eyeOf(g.body);
    const down = g.crouch || (g.body.crouch ?? 0) > 0.4, free = (x) => clear(up, g.body.yaw + x, false, false, HOLD), tall = !w && !down && p.back.kind === 'backpack' ? TURNS.find((x) => clear(up, g.body.yaw + x, true, false, HOLD)) ?? TURNS.find(free) : undefined;
    if (w) yaw = w.yaw; else if (tall !== undefined) yaw += tall; else {
      const a = TURNS.find((x) => clear(low, g.body.yaw + x, true)) ?? TURNS.find((x) => clear(low, g.body.yaw + x));
      if (a === undefined) return no('Здесь тесно', 'рюкзак некуда поставить: отойдите на шаг');
      yaw += a;
    }
    ctx.tools.rest();
    frame = g.frame;
    st.on = true; st.phase = 'in'; st.t = 0; seen = null;
    st.how = w?.how ?? (tall !== undefined ? 'hands' : 'knee'); st.table = st.how === 'table'; st.tilt = w?.tilt ?? (st.how === 'hands' ? HOLD.tilt : TILT); st.off = [0, 0, 0]; st.yaw = yaw; st.kind = g.pose?.kind ?? 'kneel'; st.bed = null;
    if (w) {
      st.own = false; st.eye = w.eye; st.off = [0, 1, 2].map((i) => w.eye[i] - g.pose.eye[i]); st.end = w.at;
      if (w.how === 'bed') st.bed = {q: g.pose.q.slice(), limits: g.pose.limits};
      // The eyes turn to it; when it shuts they go back to where they looked.
      const v0 = [st.end[0] - st.eye[0], 0, st.end[2] - st.eye[2]];
      st.head = {from: {...g.head}, to: {yaw: near(Math.atan2(-v0[0], -v0[2]) - (st.bed ? yaw : yawPitchOf(qrot(g.pose.q, [0, 0, -1])).yaw)), pitch: -0.78}, back: {...g.head}};
    } else {
      const eye = eyeOf(g.body), hands = st.how === 'hands';
      st.own = true; st.eye = hands ? up.slice() : low; st.end = spotOf(st.eye, yaw, hands ? HOLD : null); st.from = {eye, q: qYawPitch(g.body.yaw, g.body.pitch)};
      g.head = {yaw: 0, pitch: 0}; g.crouch = false; g.body.vel = [0, 0, 0];
      g.pose = {kind: 'kneel', eye: eye.slice(), q: st.from.q, limits: {yaw: 0.6, up: 0.5, down: 0.5}};
    }
    R.sfx('rustle', {gain: 0.4});
    // The right hand brings it over the shoulder, then draws the zip.
    const h = 1.0;
    if (!ctx.held) ctx.play(ctx.keys({
      clip: 'pack', s: h, at: 0.62, R: [{t: 0, rest: true}, {t: 0.14, ...ctx.K([0.30, 0.02, 0.10], [-0.35, 0.35, 0.87], [0.85, 0.35, 0.2])}, {t: 0.50, w: () => hand([W / 2 - 0.02, H + 0.05, 0.02]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 0.62, w: () => hand([-0.05, H + 0.05, D / 2 + 0.03]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 0.74, w: () => hand([W / 2 - 0.05, H + 0.05, D / 2 + 0.02]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 1, rest: true}],
      run: () => R.sfx('hand_zip', {gain: 0.35, s: 0.30}),
    }));
    return true;
  }
  /** Where the left hand has it: the soft edge of its left side. */
  const side = {o: new THREE.Object3D(), r: 0.016}, left = createSeatHands(() => rig);
  side.o.position.set(-(BAGS.backpack.W / 2 + WALL * 0.5), BAGS.backpack.H - 0.012, -0.03); side.o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)));
  tray.add(side.o);
  const v = new THREE.Vector3();
  /** A point of the pack in the camera's frame. */
  const hand = (p) => rig.toCam(sysOf(p), v.clone()).add(new THREE.Vector3(0.02, 0.05, 0.10));

  function close() {
    if (!st.on || st.phase === 'out') return true;
    st.phase = 'out'; st.t = 0;
    if (st.own) { const p = g.pose, q = qmul(p.q, qYawPitch(g.head.yaw, g.head.pitch)); st.from = {eye: p.eye.slice(), q}; g.head = {yaw: 0, pitch: 0}; p.q = q; } else st.head.from = {...g.head};
    R.sfx('hand_zip', {gain: 0.3, s: 0.16, shut: true}); R.sfx('rustle', {gain: 0.35, delay: 0.12});
    return true;
  }

  // ---- the pack's frame: a system point and a turn, moving while it opens
  const at = {p: [0, 0, 0], q: new THREE.Quaternion()};
  const qx = new THREE.Quaternion(), qy = new THREE.Quaternion(), qf = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  function pose() {
    const f = frame ?? g.frame, k = easeIO(st.k), eye = st.eye, yaw = st.yaw;
    const end = st.end;
    // Behind the right shoulder → in an arc over it → the lap or the table.
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)], fw = [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const a = add(eye, [right[0] * 0.42 - fw[0] * 0.30, -0.10, right[2] * 0.42 - fw[2] * 0.30]), b = add(eye, [right[0] * 0.52 + fw[0] * 0.30, -0.22, right[2] * 0.52 + fw[2] * 0.30]);
    const u = 1 - k, p = [0, 1, 2].map((i) => u * u * a[i] + 2 * u * k * b[i] + k * k * end[i]);
    at.p = f.toSys(p);
    qf.set(f.q[1], f.q[2], f.q[3], f.q[0]);
    qb.setFromAxisAngle(Y, yaw).multiply(qx.setFromAxisAngle(X, st.tilt));
    at.q.copy(qf).multiply(qb).multiply(qy.setFromAxisAngle(X, u * 1.2));
  }
  const sysOf = (p) => { v.set(p[0], p[1], p[2]).applyQuaternion(at.q); return [at.p[0] + v.x, at.p[1] + v.y, at.p[2] + v.z]; };
  const items = () => R.st.person?.back?.items ?? [];
  const P0 = {p: new THREE.Vector3(), q: new THREE.Quaternion()};
  function standsAt(id) { const o = lay.pose(id, P0); return o && {p: sysOf([o.p.x, o.p.y + 0.006, o.p.z]), q: new THREE.Quaternion().copy(at.q).multiply(o.q), mid: sysOf([o.mid.x, o.mid.y, o.mid.z]), r: o.r}; }
  function sync(force) {
    if (!st.on) return;
    if (!force && seen === R.st.person) return;
    seen = R.st.person;
    const it = items();
    lay.sync(it);
    // In a ship, a vehicle or a wagon the things go with the frame.
    const f = goes(frame) ? frame : null, turn = f && new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).invert();
    const stand = (id) => { const s = standsAt(id); return f && s ? {...s, f, p: f.toLocal(s.p), q: turn.clone().multiply(s.q), mid: f.toLocal(s.mid)} : s; };
    if (st.lidK > 0.12) store.place('pack', it.map((t) => ({d: t, ...stand(t.id), take: ['thing_draw', {thing: t.id}]})));
    else store.unplace('pack');
  }

  /** Put the held thing in by hand. */
  function putIn() {
    const h = ctx.held;
    if (!h || rig.cur) return !!h;
    const p = R.st.person, vol = h.data.vol ?? 0;
    if (h.data.slot === 'back' || ctx.two(h.kind)) return no('Это в рюкзак не положить');
    const why = ctx.wrong(h.data, p.back);
    if (why) return no(...why);
    if ((p.vol ?? 0) + vol > (p.vol_max ?? 0) + 1e-6) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(p.vol_max - p.vol)}`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    lay.sync([...items(), h.data]);
    const to = standsAt(h.id);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to: () => to, s: 0.52,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_stow', {to: 'pack', thing: h.id}, null);
        if (r.ok) { ctx.away(h.id); sync(true); store.settle(h.id, m, 0.1); R.sfx('hand_set', {kind: h.kind, gain: 0.35}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }
  ctx.addFocus((eye, out) => {
    if (!st.on || st.phase !== 'on' || !ctx.held) return;
    out.push({kind: 'pack', id: 'pack', p: sysOf([0, 0.05, 0]), r: 0.24, reach: 2, bias: -0.4, sure: true, keys: ['KeyX', 'KeyG'], lines: () => [`Рюкзак · ${ctx.litres(R.st.person.vol ?? 0)} из ${ctx.litres(R.st.person.vol_max ?? 0)}`, 'E — положить'], press: () => putIn()});
  });

  const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion();
  const Q = (q, o) => o.set(q[1], q[2], q[3], q[0]);
  return {
    st, open, close, putIn, items, where,
    get lay() { return lay; },
    get on() { return st.on; },
    press(code) {
      if (code === 'KeyI') return open();
      if (!st.on) return false;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'Escape'].includes(code)) { close(); return true; }
      if (code === 'KeyE' && !ctx.focus && !rig.cur) return close();
      return false;
    },
    prompt() { return st.on && st.phase === 'on' && !ctx.focus ? ['Рюкзак открыт', 'точка на вещь: E — взять · I или шаг — закрыть'] : null; },
    step(dt) {
      // The left hand holds it by the side while one stands; it lets go for what needs two.
      left.hold(st.on && st.how === 'hands' && st.phase !== 'out' && st.k > 0.55 ? [side, null] : null, dt);
      if (!st.on) return;
      if (g.frame !== frame || g.pose?.kind !== st.kind || !R.st.person?.back) {
        // Taken away by something stronger (a jump, a death): it is on the back again.
        st.on = false; st.k = st.lidK = 0; store.unplace('pack'); root.visible = false;
        R.rest.off = [0, 0, 0];
        if (g.pose?.kind === 'kneel') g.pose = null;
        return;
      }
      st.t += dt;
      if (!st.own) sitting();
      if (st.phase === 'in') {
        st.k = clamp((st.t - 0.10) / 0.42, 0, 1); st.lidK = easeIO((st.t - 0.62) / 0.34);
        if (st.own) { const k = easeIO(st.t / 0.55); for (let i = 0; i < 3; i++) g.pose.eye[i] = st.from.eye[i] + (st.eye[i] - st.from.eye[i]) * k; Q(st.from.q, tq).slerp(Q(qYawPitch(st.yaw, -0.84), tq2), k); g.pose.q = [tq.w, tq.x, tq.y, tq.z]; }
        if (st.t >= 0.98) { st.phase = 'on'; if (st.own) { const a = yawPitchOf(qrot(qmul(g.pose.q, qYawPitch(g.head.yaw, g.head.pitch)), [0, 0, -1])); g.pose.q = qYawPitch(st.yaw, 0); g.head = {yaw: clamp(near(a.yaw - st.yaw), -1.6, 1.6), pitch: a.pitch}; g.pose.limits = {yaw: 1.75, up: 1.2, down: 1.35}; } }
      } else if (st.phase === 'out') {
        st.lidK = 1 - easeIO(st.t / 0.14); st.k = 1 - clamp((st.t - 0.10) / 0.24, 0, 1);
        if (st.own) { const k = easeIO((st.t - 0.06) / 0.30), up = eyeOf({...g.body, crouch: 0}), a = yawPitchOf(qrot(st.from.q, [0, 0, -1])); for (let i = 0; i < 3; i++) g.pose.eye[i] = st.from.eye[i] + (up[i] - st.from.eye[i]) * k; Q(st.from.q, tq).slerp(Q(qYawPitch(a.yaw, clamp(a.pitch, -0.6, 0.6)), tq2), k); g.pose.q = [tq.w, tq.x, tq.y, tq.z]; if (st.t >= 0.36) { const e = yawPitchOf(qrot(qmul(g.pose.q, qYawPitch(g.head.yaw, g.head.pitch)), [0, 0, -1])); g.body.yaw = e.yaw; g.body.pitch = clamp(e.pitch, -1.4, 1.4); g.body.crouch = 0; g.body.grounded = true; g.pose = null; g.head = {yaw: 0, pitch: 0}; } }
        if (st.t >= 0.36) { st.on = false; store.unplace('pack'); root.visible = false; return; }
      }
      pose();
      sync(st.phase !== 'on' || seen !== R.st.person);
      face();
    },
    draw(eye) {
      root.visible = st.on && st.k > 0.02;
      if (!root.visible) return;
      root.position.set(at.p[0] - eye[0], at.p[1] - eye[1], at.p[2] - eye[2]); root.quaternion.copy(at.q);
      hinge.rotation.x = -st.lidK * (st.how === 'hands' ? HOLD.lid : 1.95);
    },
  };
  /** Who sits: the eyes over the pack while it is open, back when it shuts. */
  function sitting() {
    const out = st.phase === 'out', k = out ? 1 - easeIO(st.t / 0.34) : st.phase === 'on' ? 1 : easeIO(st.t / 0.55);
    R.rest.off = st.off.map((v) => v * k);
    if (st.bed) {
      // Up in the bed and down on the pillow again: the back rises, the head is free while it is up.
      Q(st.bed.q, tq).slerp(Q(qYawPitch(st.yaw, 0), tq2), k); g.pose.q = [tq.w, tq.x, tq.y, tq.z];
      g.pose.limits = out && st.t >= 0.30 ? st.bed.limits : {yaw: 1.7, up: 1.1, down: 1.35};
      if (out && st.t >= 0.34) g.pose.q = st.bed.q;
    }
    const h = st.head, m = out ? easeIO(st.t / 0.34) : st.t < 0.6 ? easeIO(st.t / 0.55) : -1;
    if (m < 0 || (st.phase === 'on')) return;
    const b = out ? h.back : h.to;
    g.head = {yaw: h.from.yaw + (b.yaw - h.from.yaw) * m, pitch: h.from.pitch + (b.pitch - h.from.pitch) * m};
  }
  function near(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
}
