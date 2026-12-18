// Cascade slice «Оружейный верстак», версия 2: свободная сборка без чертежей.
// Small bench builds hand weapons, the cradle builds ship guns, both from the same parts and the same physics.
// Plain three.js r149 (UMD), Web Audio synthesis. Reasoning: ПВ-022, sections 11–16.
{
const T = THREE;
const TEST = !!window.__SLICE_TEST;
if (T.ColorManagement) T.ColorManagement.legacyMode = false;
const $ = id => TEST ? null : document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const backOut = t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
let seed = 12345;
const rand = TEST ? () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 : Math.random;
const fmt = (v, d = 0) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('.', ',');
const fmtE = j => j >= 1e6 ? fmt(j / 1e6, 2) + ' МДж' : j >= 1e3 ? fmt(j / 1e3, j >= 1e5 ? 0 : 1) + ' кДж' : fmt(j) + ' Дж';
const fmtP = kw => kw >= 1000 ? fmt(kw / 1000, 2) + ' МВт' : fmt(kw, 1) + ' кВт';

// ---------- materials: one table drives strength, conduction, heat and wear ----------
// strength: what a pressure part holds, MPa. cond: electrical (rails, emitter, coil). heat: thermal (cooler fins). wear: rail and bore life.
const MATS = {
  steel: { name: 'Сталь', in: 'стали', color: 0x737b86, metal: .85, rough: .36, strength: 420, cond: .55, heat: .35, wear: 1, rho: 7.8 },
  comp: { name: 'Композит', in: 'композита', color: 0x30353b, metal: .15, rough: .72, strength: 170, cond: 0, heat: .05, wear: .5, rho: 1.7 },
  copper: { name: 'Медь', in: 'меди', color: 0xc0703f, metal: 1, rough: .3, strength: 210, cond: 1, heat: 1, wear: .35, rho: 8.9 },
  ceram: { name: 'Керамика', in: 'керамики', color: 0xdcd6c9, metal: 0, rough: .42, strength: 300, cond: 0, heat: .1, wear: 1.2, rho: 3.2 },
  wcu: { name: 'Вольфрам-медь', in: 'вольфрам-меди', color: 0x86604a, metal: .9, rough: .3, strength: 520, cond: .85, heat: .8, wear: 1.6, rho: 15 },
};
const MAT_ORDER = ['steel', 'comp', 'copper', 'ceram', 'wcu'];
const GRADES = [
  { q: 310, name: 'рядовой', tag: '#9aa1a9', lim: Infinity },
  { q: 540, name: 'стандарт', tag: '#ece7dc', lim: Infinity },
  { q: 860, name: 'отборный', tag: '#f2c14e', lim: 4 },
];
// quality 500 = shop baseline. Q860 adds about 20% to what the material gives, Q310 takes about 10% off.
const eff = q => (q - 500) / 360 * .2;
const qf = q => 1 + eff(q);
const HEAVY_KG = 25;       // above this a part goes on the hoist, not in the hands (ПВ-010)
const HAND_KG = 25;        // what the hands carry at once

// machines: kind decides which part types they make; big ones make ship-scale parts
const MACHINES = {
  lathe_s: { name: 'Токарный станок', short: 'токарный', scale: 'hand', kind: 'lathe', makes: ['barrel', 'rails', 'brake', 'lens'] },
  mill_s: { name: 'Фрезерный станок', short: 'фрезерный', scale: 'hand', kind: 'mill', makes: ['housing', 'action', 'cooler', 'stock'] },
  wind_s: { name: 'Намоточный станок', short: 'намоточный', scale: 'hand', kind: 'wind', makes: ['emitter', 'cap', 'coil', 'logic'] },
  lathe_b: { name: 'Крупный станочный центр', short: 'крупный центр', scale: 'ship', kind: 'lathe', makes: ['housing', 'barrel', 'rails', 'action', 'cooler', 'brake', 'lens'] },
  wind_b: { name: 'Крупный намоточный станок', short: 'крупный намоточный', scale: 'ship', kind: 'wind', makes: ['emitter', 'cap', 'coil', 'logic'] },
};

// ---------- textures ----------
function mkCanvas(w, h) { if (TEST) return null; const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function canvasTex(c) { if (!c) return null; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }
function dataTex(w, h, fn, srgb, rep) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3] === undefined ? 255 : c[3]; }
  const t = new T.DataTexture(d, w, h); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.encoding = T.sRGBEncoding; if (rep) t.repeat.set(rep[0], rep[1]); t.needsUpdate = true; return t;
}
function noise2(s, cells) { const g = []; let k = s; for (let i = 0; i < cells * cells; i++) { k = (k * 1664525 + 1013904223) >>> 0; g.push(k / 4294967296); }
  return (u, v) => { const x = u * cells, y = v * cells, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, at = (a, b) => g[((b % cells + cells) % cells) * cells + ((a % cells + cells) % cells)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); return lerp(lerp(at(x0, y0), at(x0 + 1, y0), sx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), sx), sy); }; }
const concrete = (() => { const a = noise2(3, 6), b = noise2(8, 28); return dataTex(256, 256, (x, y) => { const k = .5 + (a(x / 256, y / 256) - .5) * .3 + (b(x / 256, y / 256) - .5) * .14; return [k * 98, k * 102, k * 106]; }, true, [8, 6]); })();
const brushed = (() => { const n = noise2(5, 64); return dataTex(128, 128, (x, y) => { const v = clamp(.45 + (n(x / 512, y / 128) - .5) * .5, 0, 1) * 255; return [v, v, v]; }); })();
const spriteTex = dataTex(64, 64, (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5) / 32, a = clamp(1 - d, 0, 1); return [255, 255, 255, Math.round(Math.pow(a, 2) * 255)]; });

// ---------- materials ----------
const std = o => new T.MeshStandardMaterial(o);
const M = {
  floor: std({ color: 0x8c8a84, map: concrete, roughness: .86, metalness: .05 }),
  wall: std({ color: 0x8fa89b, roughness: .9, metalness: 0 }),
  wallLow: std({ color: 0x5f7d6e, roughness: .85, metalness: 0 }),
  baffle: std({ color: 0x2f3133, roughness: .95, metalness: 0 }),
  wallDark: std({ color: 0x2a3138, roughness: .85, metalness: .2 }),
  frame: std({ color: 0x4b5561, roughness: .5, metalness: .7, roughnessMap: brushed }),
  paint: std({ color: 0x6b7175, roughness: .55, metalness: .55 }),
  bench: std({ color: 0x2f3a33, roughness: .9, metalness: .05 }),
  mat: std({ color: 0x2c3530, roughness: 1, metalness: 0 }),   // a grey-green gunsmith mat: the dark weapon reads against it (critique §4.5)
  wood: std({ color: 0x6b4d33, roughness: .75, metalness: 0 }),
  yellow: std({ color: 0xf9a900, roughness: .5, metalness: .15 }),
  orange: std({ color: 0xd05d29, roughness: .5, metalness: .2 }),
  safeRed: std({ color: 0x9b2423, roughness: .5, metalness: .2 }),
  black: std({ color: 0x15181c, roughness: .6, metalness: .3 }),
  rubber: std({ color: 0x1a1c1f, roughness: .95, metalness: 0 }),
  glass: std({ color: 0x9fd7e6, roughness: .05, metalness: .1, transparent: true, opacity: .25, emissive: 0x3a7d8f, emissiveIntensity: .5 }),
  plate: std({ color: 0x5d6168, roughness: .45, metalness: .85 }),
  lampW: new T.MeshBasicMaterial({ color: 0xfff1d6 }),
  lampC: new T.MeshBasicMaterial({ color: 0xd6ecff }),
  lampO: new T.MeshBasicMaterial({ color: 0xff9a3c }),
  red: std({ color: 0xc23a2e, roughness: .4, metalness: .2, emissive: 0x501008, emissiveIntensity: .6 }),
  stdPaint: std({ color: 0x5f6b3f, roughness: .6, metalness: .25 }),
  ghost: new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: .16, depthWrite: false }),
  ghostEdge: new T.LineBasicMaterial({ color: 0x8fd3e0, transparent: true, opacity: .55 }),
  hit: new T.MeshBasicMaterial({ color: 0x0e0f10 }),
  scorch: new T.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: .9 }),
};
const HIDE = new T.MeshBasicMaterial({ visible: false });
const nodeMat = {};
function matFor(key, q) {
  const k = key + ':' + (q || 0);
  if (nodeMat[k]) return nodeMat[k];
  let m;
  if (key === 'std') m = M.stdPaint;
  else if (key === 'glass') m = std({ color: 0x7fd6ff, emissive: 0x3aa8ff, emissiveIntensity: 1.4, roughness: .1, metalness: .2 });
  else if (key === 'lamp') m = std({ color: 0x7fd8a0, emissive: 0x4fd88a, emissiveIntensity: 1.6 });
  else if (key === 'aper') m = std({ color: 0xff3b30, emissive: 0xff3b30, emissiveIntensity: 1.3, roughness: .1, metalness: .1 });
  else if (key === 'railgap') return new T.MeshBasicMaterial({ color: 0xd9c8ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
  else if (key === 'pcb') m = std({ color: 0x1f5a3a, roughness: .5, metalness: .2 });
  else if (M[key]) m = M[key];
  else {
    const d = MATS[key]; const c = new T.Color(d.color);
    // better material has a cleaner finish: slightly brighter and smoother
    const f = q ? (q - 500) / 1000 : 0; c.offsetHSL(0, 0, f * .08);
    m = std({ color: c, metalness: d.metal, roughness: clamp(d.rough - f * .15, .08, 1), roughnessMap: d.metal > .5 ? brushed : null });
  }
  nodeMat[k] = m; return m;
}

// ---------- renderer, scene ----------
const scene = new T.Scene();
scene.background = new T.Color(0x070a0f);
scene.fog = new T.FogExp2(0x0b1119, .012);
const camera = new T.PerspectiveCamera(62, 16 / 9, .02, 2000);
camera.rotation.order = 'YXZ';
scene.add(camera);
let renderer = null;
const canvas = $('view');
if (!TEST) {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const room = new T.Scene();
  room.add(new T.Mesh(new T.BoxGeometry(14, 7, 14), new T.MeshBasicMaterial({ color: new T.Color(.03, .04, .055), side: T.BackSide })));
  const pn = (w, h, d, x, y, z, c) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); room.add(m); };
  pn(2, .1, 2, -2, 3.3, 0, new T.Color(8, 6.4, 4.4)); pn(.1, 2, 5, 6.9, 1, 0, new T.Color(1.2, 1.6, 2.2)); pn(5, 1.5, .1, 0, 1.5, -6.9, new T.Color(1, 1.2, 1.5)); pn(.1, 1, 2, -6.9, 1.4, 2, new T.Color(2, 1, .45));
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, .03).texture;
}
const pickables = [];
function pickable(o, id, pri = 1) { o.userData.pick = id; o.userData.pri = pri; pickables.push(o); return o; }
function unpick(o) { o.traverse(c => { const i = pickables.indexOf(c); if (i >= 0) pickables.splice(i, 1); }); }
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; } parent.add(m); return m;
}
function cyl(r, len, mat, x = 0, y = 0, z = 0, axis = 'y', parent = scene, seg = 20, r2) {
  const g = new T.CylinderGeometry(r, r2 === undefined ? r : r2, len, seg);
  if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2);
  const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
// a flat sign with canvas text; redraw(fn) repaints it. All boards draw once the game state exists.
const boards = [];
function board(w, h, px, draw, parent = scene) {
  const c = mkCanvas(Math.round(w * px), Math.round(h * px)); const tex = canvasTex(c);
  const mat = new T.MeshBasicMaterial({ map: tex, toneMapped: false, color: TEST ? 0x222222 : 0xffffff });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); parent.add(m);
  m.userData.redraw = (fn = draw) => { if (!c) return; const g = c.getContext('2d'); g.save(); fn(g, c.width, c.height); g.restore(); tex.needsUpdate = true; };
  boards.push(m); return m;
}
const FONT = '"IBM Plex Sans Condensed", "Arial Narrow", sans-serif', MONO = '"IBM Plex Mono", monospace';
function signDraw(text, sub, fg = '#e9e4d8', bg = '#1b222b', accent = '#f08a4b') {
  return (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = accent; g.fillRect(0, 0, h * .12, h);
    g.fillStyle = fg; g.font = `600 ${h * (sub ? .42 : .55)}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(text, h * .32, sub ? h * .36 : h * .52);
    if (sub) { g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .26}px ${FONT}`; g.fillText(sub, h * .32, h * .74); } };
}
function sign(text, sub, w, h, x, y, z, ry = 0, accent) { const b = board(w, h, 256, signDraw(text, sub, undefined, undefined, accent)); b.position.set(x, y, z); b.rotation.y = ry; return b; }

const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
// ---------- links between parts: mount and feed by socket, the rest by cable ----------
const LINKS = {
  power: { name: 'питание', col: 0xd8452f, css: '#e0644a', r: .0026 },
  heat: { name: 'тепло', col: 0x3d8fd8, css: '#5aa8e8', r: .0034 },
  signal: { name: 'сигнал', col: 0xe6c440, css: '#f2c14e', r: .0015 },
};

// ---------- scales: the same rules, different units ----------
// hand: a person's weapon on the small bench. ship: a gun on the cradle, parts over 25 kg, all moved by the hoist.
const SC = {
  hand: {
    id: 'hand', u: 1, cal: [5.7, 9, 12.7], calM: [.002, .0075, .042], vInf: [1100, 620, 1150], Lc: [.14, .09, .32], P: [320, 240, 370],
    barrel: [.06, 1.1, .02], rails: [.3, 1.1, .05], stock: [.12, .36, .02], capU: 25e3, slugM: .02, emitU: 1.2, coolU: .22, heat0: 4, coilU: [400, 1200],
    rate: [45, 320, 700], torque: .9, spreadAt: 25, chamber: .035, railTau: .4, life: 8000, railLife: 160, size: ['малая', 'средняя', 'большая'],   // v4: a frame has a size class, not a role
  },
  ship: {
    id: 'ship', u: 4, cal: [20, 30, 40], calM: [.1, .36, .9], vInf: [1100, 1150, 1100], Lc: [.9, 1.3, 1.8], P: [300, 330, 380],
    barrel: [.8, 4.4, .1], rails: [1.2, 4.6, .2], stock: [0, 0, 0], capU: 4e6, slugM: 2, emitU: 150, coolU: 30, heat0: 600, coilU: [60e3, 200e3],
    rate: [30, 180, 600], torque: .6, spreadAt: 300, chamber: .3, railTau: 1.6, life: 12000, railLife: 120, size: ['S1', 'S2', 'S3'],
  },
};
const calName = (sc, i) => fmt(SC[sc].cal[i], SC[sc].cal[i] % 1 ? 1 : 0) + ' мм';

// ---------- standard modules: bought, Q500, snap in ----------
const STD = {
  mag57: { name: 'Магазин СТ-М5,7', scale: 'hand', slot: 'feed', cal: 0, cap: 30, kg: .2 },
  mag9: { name: 'Магазин СТ-М9', scale: 'hand', slot: 'feed', cal: 1, cap: 17, kg: .15 },
  mag127: { name: 'Магазин СТ-М12,7', scale: 'hand', slot: 'feed', cal: 2, cap: 5, kg: .35 },
  magS: { name: 'Кассета болванок СТ-КБ', scale: 'hand', slot: 'feed', slug: true, cap: 8, kg: .4 },
  cell: { name: 'Ячейка питания СТ-ЯП', scale: 'hand', slot: 'power', rate: 12, kg: .6 },
  cell2: { name: 'Ячейка питания СТ-ЯП2', scale: 'hand', slot: 'power', rate: 40, kg: 1.6 },
  scope: { name: 'Прицел СТ-4', scale: 'hand', slot: 'optic', zoom: 4, kg: .35 },
  scope8: { name: 'Прицел СТ-8', scale: 'hand', slot: 'optic', zoom: 8, kg: .7 },
  belt: { name: 'Патронный короб СТ-К', scale: 'ship', slot: 'feed', cal: -1, cap: 120, kg: 140 },
  cass: { name: 'Кассета болванок СТ-КБ3', scale: 'ship', slot: 'feed', slug: true, cap: 24, kg: 180 },
  cellS: { name: 'Ячейка питания СТ-ЯП3', scale: 'ship', slot: 'power', rate: 4000, kg: 90 },
  cellS2: { name: 'Ячейка питания СТ-ЯП4', scale: 'ship', slot: 'power', rate: 12000, kg: 220 },
  dir: { name: 'Директор наводки СТ-Д', scale: 'ship', slot: 'optic', zoom: 12, kg: 40 },
  // v4: the shroud is fitted last and takes its length and shape from what already stands in the frame (ТЗ 4.5)
  shroud: { name: 'Кожух СТ-К', scale: 'hand', slot: 'shroud', kg: .3 },
};
const STD_HAND = ['mag57', 'mag9', 'mag127', 'magS', 'cell', 'cell2', 'scope', 'scope8'], STD_SHIP = ['belt', 'cass', 'cellS', 'cellS2', 'dir'];

// ---------- housings: the frame decides which sockets exist and where ----------
// sockets: pos in housing space, the weapon points to -z; app = the direction a part comes in from.
const H_LAYOUT = {
  1: { dims: [.03, .045, .16], grip: [.045, .11], max: .26, trig: [.017, -.035, .022], so: {
    barrel: [0, .016, -.08, 0, 0, -1], action: [0, .036, -.01, 0, 1, 0], feed: [0, -.06, .045, 0, -1, 0], power: [0, -.024, -.05, 0, -1, 0],
    logic: [.017, -.002, .025, 1, 0, 0], optic: [0, .052, -.045, 0, 1, 0] } },
  2: { dims: [.045, .06, .44], grip: [.06, .12], max: .75, trig: [.025, -.045, .035], so: {
    barrel: [0, .02, -.22, 0, 0, -1], action: [0, .045, -.07, 0, 1, 0], feed: [0, -.03, -.06, 0, -1, 0], power: [0, -.03, .12, 0, -1, 0],
    cap: [0, -.03, -.17, 0, -1, 0], cool: [0, .03, -.16, 0, 1, 0], logic: [.0235, 0, .02, 1, 0, 0], optic: [0, .062, .03, 0, 1, 0], stock: [0, 0, .22, 0, 0, 1] } },
  3: { dims: [.06, .08, .72], grip: [.1, .13], max: 1.15, trig: [.032, -.055, .075], so: {
    barrel: [0, .025, -.36, 0, 0, -1], action: [0, .055, -.12, 0, 1, 0], feed: [0, -.04, -.13, 0, -1, 0], power: [0, -.04, .2, 0, -1, 0],
    cap: [0, -.04, -.29, 0, -1, 0], aux: [0, -.04, -.01, 0, -1, 0], cool: [0, .04, -.27, 0, 1, 0], logic: [.031, 0, .03, 1, 0, 0],
    optic: [0, .082, .02, 0, 1, 0], stock: [0, 0, .36, 0, 0, 1] } },
};
const SHIP_K = { 1: 3.2, 2: 3.9, 3: 4.6 };
const SOCK = {
  barrel: { name: 'гнездо ствола', acc: ['barrel', 'emitter', 'rails'] }, action: { name: 'гнездо затвора', acc: ['action'] },
  feed: { name: 'гнездо подачи', acc: ['feed'] }, power: { name: 'гнездо питания', acc: ['power'] }, cap: { name: 'гнездо накопителя', acc: ['cap'] },
  aux: { name: 'нижнее гнездо', acc: ['cap', 'cooler'] }, cool: { name: 'гнездо радиатора', acc: ['cooler'] }, logic: { name: 'гнездо платы', acc: ['logic'] },
  optic: { name: 'гнездо прицела', acc: ['optic'] }, stock: { name: 'гнездо приклада', acc: ['stock'] }, muzzle: { name: 'дульное гнездо', acc: ['brake', 'coil', 'lens'] },
  shroud: { name: 'гнездо кожуха', acc: ['shroud'] },
};
function housingDef(scale, size) {
  if (scale === 'hand') { const L = H_LAYOUT[size]; return { k: 1, dims: L.dims, grip: L.grip, max: L.max, trig: L.trig, so: Object.assign({}, L.so, { shroud: [0, L.dims[1] / 2, 0, 0, 1, 0] }) }; }
  const L = H_LAYOUT[3], k = SHIP_K[size], so = {};
  for (const id in L.so) if (id !== 'stock') { const s = L.so[id]; so[id] = [s[0] * k, s[1] * k, s[2] * k, s[3], s[4], s[5]]; }
  return { k, dims: L.dims.map(v => v * k), grip: null, max: SC.ship.barrel[1], trig: L.trig.map(v => v * k), so };
}

// ---------- made parts ----------
// p = params. Every type knows its name, mass, machine time, geometry, screws, ports and what socket it sits in.
const TYPES = {
  housing: { name: 'Рама', slot: null, params: [{ k: 'size', name: 'Размер', opts: [1, 2, 3] }], unlock: 1 },
  barrel: { name: 'Ствол', slot: 'barrel', params: [{ k: 'cal', name: 'Калибр', opts: [0, 1, 2] }, { k: 'len', name: 'Длина', range: 'barrel' }], unlock: 3 },
  action: { name: 'Затвор', slot: 'action', params: [{ k: 'kind', name: 'Тип', opts: [0, 1, 2] }], unlock: 3 },
  brake: { name: 'Дульный тормоз', slot: 'muzzle', params: [{ k: 'ports', name: 'Окна', min: 2, max: 6, step: 1 }], unlock: 4 },
  stock: { name: 'Приклад', slot: 'stock', params: [{ k: 'len', name: 'Длина', range: 'stock' }], unlock: 4 },
  emitter: { name: 'Эмиттер', slot: 'barrel', params: [{ k: 'turns', name: 'Витков', min: 2, max: 8, step: 1 }], unlock: 5 },
  cooler: { name: 'Радиатор', slot: 'cooler', params: [{ k: 'fins', name: 'Рёбер', min: 2, max: 10, step: 1 }], unlock: 5 },
  lens: { name: 'Фокусер', slot: 'muzzle', params: [], unlock: 5 },
  logic: { name: 'Плата управления', slot: 'logic', params: [], unlock: 5 },
  cap: { name: 'Конденсатор', slot: 'cap', params: [{ k: 'size', name: 'Секций', min: 1, max: 6, step: 1 }], unlock: 6 },
  rails: { name: 'Рельсы', slot: 'barrel', params: [{ k: 'len', name: 'Длина', range: 'rails' }], unlock: 6 },
  coil: { name: 'Катушка-ускоритель', slot: 'muzzle', params: [{ k: 'turns', name: 'Витков', min: 2, max: 6, step: 1 }], unlock: 9 },
};
const ACTION_NAMES = ['ручной', 'полуавтомат', 'автомат'];
function optLabel(type, k, v, scale) {
  if (type === 'housing') return SC[scale].size[v - 1];
  if (k === 'cal') return calName(scale, v);
  if (k === 'kind') return ACTION_NAMES[v];
  return String(v);
}
function paramRange(type, prm, scale) {
  if (prm.range) { const r = SC[scale][prm.range]; return { min: r[0], max: r[1], step: r[2] }; }
  return { min: prm.min, max: prm.max, step: prm.step };
}
function defaultParams(type, scale) {
  const p = {};
  for (const prm of TYPES[type].params) { if (prm.opts) p[prm.k] = prm.opts[type === 'housing' ? 0 : 1] ; else { const r = paramRange(type, prm, scale); p[prm.k] = prm.range === 'barrel' ? (scale === 'hand' ? .12 : 2.6) : prm.range === 'rails' ? (scale === 'hand' ? .8 : 3.4) : prm.range === 'stock' ? .28 : Math.round((r.min + r.max) / 2); } }
  if (type === 'barrel') p.cal = 1; if (type === 'action') p.kind = 1;
  return p;
}
function partName(type, p, scale) {
  const len = v => scale === 'hand' ? Math.round(v * 100) + ' см' : fmt(v, 1) + ' м';
  switch (type) {
    case 'housing': return scale === 'hand' ? `Рама Р-${p.size}, ${SC.hand.size[p.size - 1]}` : `Лафет ${SC.ship.size[p.size - 1]}`;
    case 'barrel': return `Ствол ${calName(scale, p.cal)}, ${len(p.len)}`;
    case 'action': return `Затвор ${ACTION_NAMES[p.kind]}`;
    case 'emitter': return `Эмиттер, ${p.turns} витк${p.turns < 5 ? 'а' : 'ов'}`;
    case 'rails': return `Рельсы ${len(p.len)}`;
    case 'cap': return `Конденсатор ${fmtE(capEnergy({ type: 'cap', p, mat: 'copper', q: 500 }, scale))}`;
    case 'cooler': return `Радиатор, ${p.fins} рёбер`;
    case 'logic': return 'Плата управления';
    case 'stock': return `Приклад ${len(p.len)}`;
    case 'brake': return `Дульный тормоз, ${p.ports} окна`;
    case 'coil': return `Катушка-ускоритель, ${p.turns} витк${p.turns < 5 ? 'а' : 'ов'}`;
    case 'lens': return 'Фокусер луча';
  }
  return TYPES[type].name;
}
function partKg(type, p, mat, scale) {
  const rho = MATS[mat].rho, s = scale === 'ship';
  switch (type) {
    case 'housing': return (s ? [14, 24, 38][p.size - 1] : [.08, .25, .55][p.size - 1]) * rho;
    case 'barrel': { const c = SC[scale].cal[p.cal] / 1000, ro = c * 1.2, ri = c / 2; return Math.PI * (ro * ro - ri * ri) * p.len * rho * 1000 + (s ? 30 : .04) * rho / 7.8; }
    case 'action': return (s ? 7 : .03) * rho * [.8, 1, 1.25][p.kind];
    case 'emitter': return (s ? 1.3 : .02) * p.turns * rho;
    case 'rails': return (s ? 5.8e-3 : 3.64e-4) * p.len * rho * 1000;
    case 'cap': return (s ? 60 : .45) * p.size * (rho / 8.9);
    case 'cooler': return (s ? 6 : .009) * p.fins * rho;
    case 'logic': return s ? 4 : .08;
    case 'stock': return p.len * rho * .9;
    case 'brake': return (s ? 3 : .008) * (2 + p.ports) * rho / 7.8;
    case 'coil': return (s ? 4 : .022) * p.turns * rho / 8.9;
    case 'lens': return s ? 6 : .08;
  }
  return 1;
}
function machineTime(type, p, scale) {
  const base = { housing: 5, barrel: 4, action: 4, emitter: 5, rails: 5, cap: 4, cooler: 3, logic: 4, stock: 3, brake: 3, coil: 4, lens: 3 }[type] || 4;
  let t = base + (type === 'barrel' || type === 'rails' ? p.len / SC[scale].barrel[1] * 4 : 0) + (type === 'housing' ? p.size : 0);
  return Math.round(t * (scale === 'ship' ? 1.6 : 1));
}
function matNote(type, mat) {
  // honest words about a material choice, shown on the machine panel before the cut
  const M_ = MATS[mat];
  if (['barrel', 'action'].includes(type)) return mat === 'comp' || mat === 'copper' ? `${M_.name} держит ${M_.strength} МПа: давление выстрела её разорвёт на пробе.` : `${M_.name} держит ${M_.strength} МПа × качество.`;
  if (type === 'emitter' || type === 'coil') return M_.cond === 0 ? `${M_.name} не проводит ток: обмотка не заработает.` : `Проводимость ${fmt(M_.cond * 100)}% от меди.`;
  if (type === 'rails') return M_.cond === 0 ? `${M_.name} не проводит ток: рельсы не заработают.` : `Проводимость ${fmt(M_.cond * 100)}%, износостойкость ×${fmt(M_.wear, 1)}, прочность ${M_.strength} МПа.`;
  if (type === 'cooler') return `Теплопроводность ${fmt(M_.heat * 100)}% от меди.`;
  if (type === 'housing' || type === 'stock') return `Плотность ${fmt(M_.rho, 1)} г/см³: от неё зависит масса и баланс.`;
  if (type === 'lens') return mat === 'ceram' ? 'Керамика с оптическим окном: подходит.' : 'Нужна керамика: из этого материала окно мутное, луч рассеется.';
  if (type === 'cap') return mat === 'ceram' ? 'Керамический диэлектрик: на 15% больше энергии.' : mat === 'copper' ? 'Медные обкладки: базовая ёмкость.' : 'Слабый диэлектрик: ёмкость ниже.';
  return '';
}

// ---------- geometry ----------
// specs: ['b', w,h,d, x,y,z, mat?] box; ['c', r,len, x,y,z, axis, mat?] cylinder; ['t', R,r, x,y,z, axis, mat?] torus. Units are metres.
function partGeo(type, p, scale, std) {
  const u = SC[scale].u, g = [];
  if (std) {
    const d = STD[std];
    if (d.slot === 'feed') { const h = (d.slug ? .09 : .05 + Math.min(d.cap, 30) * .0018) * u * (scale === 'ship' ? .5 : 1); g.push(['b', .022 * u * (scale === 'ship' ? 2.4 : 1), h, .034 * u * (scale === 'ship' ? 2 : 1), 0, -h / 2, 0, 'std']); if (d.slug) g.push(['b', .024 * u, .008 * u, .036 * u, 0, -h * .2, 0, 'copper']); }
    else if (d.slot === 'shroud') { for (let i = 0; i < 3; i++) g.push(['b', .05, .009, .15 - i * .02, 0, .0045 + i * .011, 0, i === 1 ? 'black' : 'std']); }   // folded: three panel sets, it opens out on the frame
    else if (d.slot === 'power') { const big = std === 'cell2' || std === 'cellS2', w = (big ? .055 : .045) * u, h = (big ? .06 : .05) * u, l = (big ? .12 : .09) * u; g.push(['b', w, h, l, 0, -h / 2, 0, 'std'], ['b', w * .6, .004 * u, l * .25, 0, -h - .001 * u, -l * .2, 'lamp']); }
    else { const l = (std === 'scope8' ? .2 : .14) * u * (scale === 'ship' ? .9 : 1), r = (scale === 'ship' ? .05 : .013 * u); g.push(['c', r, l, 0, r + .012 * u, 0, 'z', 'black'], ['c', r * 1.3, .03 * u, 0, r + .012 * u, -l / 2, 'z', 'black'], ['b', .01 * u, .014 * u, .01 * u, 0, .007 * u, -l * .25, 'steel'], ['b', .01 * u, .014 * u, .01 * u, 0, .007 * u, l * .25, 'steel'], ['c', r * .9, .003 * u, 0, r + .012 * u, -l / 2 - .016 * u, 'z', 'glass']); }
    return g;
  }
  switch (type) {
    case 'housing': {
      const H = housingDef(scale, p.size), [w, h, l] = H.dims;
      g.push(['b', w, h, l, 0, 0, 0]);
      if (scale === 'hand') {
        g.push(['b', w * .9, H.grip[1], .038, 0, -h / 2 - H.grip[1] / 2 + .01, H.grip[0] + .008]);
        g.push(['t', .016, .0026, 0, -h / 2 - .014, H.grip[0] - .028, 'x', 'steel']);
        g.push(['b', .004, .016, .004, 0, -h / 2 - .008, H.grip[0] - .026, 'steel']);
        if (p.size > 1) { for (let i = 0; i < Math.round(l * 30); i++) g.push(['b', w * .55, .004, .006, 0, h / 2 + .002, -l * .35 + i * (l * .7) / Math.round(l * 30), 'steel']); }
      } else {
        g.push(['c', w * .45, h * 1.2, 0, -h * 1.1, l * .1, 'y', 'steel'], ['b', w * 1.6, h * .3, l * .5, 0, -h * 1.8, l * .1, 'steel']);
        g.push(['t', w * .5, w * .06, 0, -h * .5, l * .1, 'y', 'black']);
        for (const z of [-l * .3, l * .3]) g.push(['t', w * .12, w * .035, 0, h / 2 + w * .1, z, 'x', 'yellow']);
      }
      g.push(['b', w * 1.02, h * .14, l * .98, 0, -h * .2, 0, 'black']);
      return g;
    }
    case 'barrel': {
      const c = SC[scale].cal[p.cal] / 1000, ro = c * 1.2 + (scale === 'hand' ? .002 : .01), ch = Math.min(SC[scale].chamber, p.len * .35);
      g.push(['c', ro, p.len, 0, 0, -p.len / 2, 'z'], ['c', ro * 1.45, ch, 0, 0, -ch / 2, 'z'], ['t', ro * .82, ro * .16, 0, 0, -p.len, 'z', 'black']);
      return g;
    }
    case 'action': {
      const L = .07 * u, k = p.kind;
      g.push(['b', .026 * u, .026 * u, L, 0, 0, 0], ['c', .0035 * u, .022 * u, .02 * u, .002 * u, .014 * u, 'x', 'steel'], ['b', .008 * u, .008 * u, .008 * u, .032 * u, .002 * u, .014 * u, 'black']);
      if (k === 2) g.push(['c', .004 * u, .05 * u, 0, .017 * u, -.04 * u, 'z', 'steel']);
      if (k === 0) g.push(['c', .006 * u, .006 * u, .032 * u, .002 * u, .014 * u, 'x', 'black']);
      return g;
    }
    case 'emitter': {
      const len = emitterLen(p, scale);
      g.push(['c', .015 * u, len, 0, 0, -len / 2, 'z', 'steel']);
      for (let i = 0; i < p.turns; i++) g.push(['t', .019 * u, .0042 * u, 0, 0, -(.014 * u + i * (len - .028 * u) / Math.max(1, p.turns - 1)), 'z']);
      g.push(['c', .02 * u, .012 * u, 0, 0, -len + .006 * u, 'z', 'black'], ['c', .01 * u, .002 * u, 0, 0, -len - .001 * u, 'z', 'aper']);
      for (let i = 0; i < 8; i++) g.push(['b', .0016 * u, .01 * u, len * .4, (i - 3.5) * .0032 * u, .026 * u, -len * .3, 'black']);
      return g;
    }
    case 'rails': {
      const L = p.len;
      g.push(['b', .05 * u, .04 * u, .03 * u, 0, 0, -.015 * u, 'steel']);
      for (const x of [-.014, .014]) g.push(['b', .007 * u, .026 * u, L, x * u, 0, -L / 2]);
      g.push(['b', .018 * u, .018 * u, L * .98, 0, 0, -L / 2, 'railgap']);
      for (let z = .12 * u; z < L - .02 * u; z += .16 * u) g.push(['b', .048 * u, .036 * u, .012 * u, 0, 0, -z, 'ceram']);
      return g;
    }
    case 'cap': {
      const n = p.size, span = n * .024 * u;
      g.push(['b', .05 * u, .005 * u, span + .01 * u, 0, 0, 0, 'steel']);
      for (let i = 0; i < n; i++) g.push(['c', .0105 * u, .042 * u, 0, -.013 * u, (i - (n - 1) / 2) * .024 * u, 'x']);
      g.push(['b', .046 * u, .003 * u, span, 0, -.025 * u, 0, 'black'], ['b', .002 * u, .008 * u, Math.min(span * .5, .03 * u), .0255 * u, -.003 * u, 0, 'yellow']);
      return g;
    }
    case 'cooler': {
      g.push(['b', .062 * u, .006 * u, .075 * u, 0, 0, 0]);
      for (let i = 0; i < p.fins; i++) g.push(['b', .044 * u, .0028 * u, .072 * u, 0, (.006 + i * .0062) * u, 0]);
      return g;
    }
    case 'logic': {
      g.push(['b', .004 * u, .046 * u, .064 * u, .002 * u, 0, 0, 'pcb'], ['b', .003 * u, .012 * u, .016 * u, .005 * u, .006 * u, .012 * u, 'black'], ['b', .003 * u, .008 * u, .01 * u, .005 * u, -.008 * u, -.004 * u, 'black']);
      return g;
    }
    case 'stock': {
      const L = p.len;
      g.push(['b', .02 * u, .02 * u, L, 0, .004 * u, L / 2], ['b', .02 * u, .016 * u, L * .9, 0, -.04 * u, L / 2 + L * .05], ['b', .024 * u, .095 * u, .016 * u, 0, -.02 * u, L, 'rubber']);
      return g;
    }
    case 'brake': {
      const l = (.026 + p.ports * .006) * u, r = .014 * u;
      g.push(['c', r, l, 0, 0, -l / 2, 'z']);
      for (let i = 0; i < p.ports; i++) g.push(['b', r * 2.08, r * .55, .0035 * u, 0, 0, -(.008 * u + i * (l - .014 * u) / Math.max(1, p.ports - 1)), 'black']);
      return g;
    }
    case 'coil': {
      const l = coilLen(p, scale);
      g.push(['c', .009 * u, l, 0, 0, -l / 2, 'z', 'steel']);
      for (let i = 0; i < p.turns; i++) g.push(['t', .02 * u, .0055 * u, 0, 0, -(.008 * u + i * (l - .016 * u) / Math.max(1, p.turns - 1)), 'z']);
      return g;
    }
    case 'lens': {
      g.push(['c', .02 * u, .036 * u, 0, 0, -.018 * u, 'z'], ['c', .015 * u, .004 * u, 0, 0, -.037 * u, 'z', 'glass'], ['t', .02 * u, .003 * u, 0, 0, -.03 * u, 'z', 'black']);
      return g;
    }
  }
  return g;
}
const emitterLen = (p, scale) => (.05 + p.turns * .018) * SC[scale].u;
const coilLen = (p, scale) => (.016 + p.turns * .012) * SC[scale].u;
// where the muzzle socket sits on a barrel-slot part
function muzzleZ(part) {
  if (!part) return 0;
  if (part.type === 'barrel' || part.type === 'rails') return -part.p.len;
  if (part.type === 'emitter') return -emitterLen(part.p, part.scale);
  return 0;
}
function partLen(part) { // forward extent from the socket, for the muzzle of the whole weapon
  if (!part) return 0;
  if (part.type === 'brake') return (.026 + part.p.ports * .006) * SC[part.scale].u;
  if (part.type === 'coil') return coilLen(part.p, part.scale);
  if (part.type === 'lens') return .04 * SC[part.scale].u;
  return -muzzleZ(part);
}
// screws: [x,y,z, nx,ny,nz] in part space; normal = the way the screw head faces
function partScrews(type, p, scale, std) {
  const u = SC[scale].u;
  if (std) return STD[std].slot === 'optic' ? [[0, .006 * u, 0, 0, 1, 0]] : [];
  switch (type) {
    case 'barrel': { const c = SC[scale].cal[p.cal] / 1000, ro = (c * 1.2 + (scale === 'hand' ? .002 : .01)) * 1.45, ch = Math.min(SC[scale].chamber, p.len * .35); return [[0, ro, -ch * .25, 0, 1, 0], [0, ro, -ch * .75, 0, 1, 0]]; }
    case 'action': return [[-.008 * u, .013 * u, -.026 * u, 0, 1, 0], [-.008 * u, .013 * u, .026 * u, 0, 1, 0]];
    case 'emitter': return [[-.007 * u, .016 * u, -.006 * u, 0, 1, 0], [.007 * u, .016 * u, -.006 * u, 0, 1, 0]];
    case 'rails': return [.2, .45, .7, .92].map(f => [0, .018 * u, -p.len * f, 0, 1, 0]);
    case 'cap': { const span = p.size * .024 * u; return [[.021 * u, .003 * u, span / 2, 0, 1, 0], [.021 * u, .003 * u, -span / 2, 0, 1, 0]]; }
    case 'cooler': return [[.026 * u, .003 * u, .03 * u, 0, 1, 0], [-.026 * u, .003 * u, -.03 * u, 0, 1, 0]];
    case 'logic': return [[.004 * u, .019 * u, .028 * u, 1, 0, 0], [.004 * u, -.019 * u, -.028 * u, 1, 0, 0]];
    case 'stock': return [[0, .015 * u, .012 * u, 0, 1, 0], [0, .015 * u, .04 * u, 0, 1, 0]];
    case 'brake': return [[0, .014 * u, -.008 * u, 0, 1, 0]];
    case 'coil': return [[0, .026 * u, -.004 * u, 0, 1, 0], [0, -.026 * u, -.004 * u, 0, -1, 0]];
    case 'lens': return [[0, .02 * u, -.01 * u, 0, 1, 0]];
  }
  return [];
}
// ports: id -> [link, dir, x,y,z] in part space
function partPorts(type, p, scale, std) {
  const u = SC[scale].u;
  if (std) { const d = STD[std]; if (d.slot === 'power') { const big = std === 'cell2' || std === 'cellS2'; return { pout: ['power', 'out', (big ? .03 : .025) * u, -.02 * u, -.02 * u] }; } return {}; }
  switch (type) {
    case 'emitter': { const len = emitterLen(p, scale); return { pin: ['power', 'in', 0, -.022 * u, -.01 * u], sig: ['signal', 'in', .021 * u, 0, -.012 * u], hout: ['heat', 'out', 0, .023 * u, -len * .55] }; }
    case 'rails': return { pin: ['power', 'in', 0, -.024 * u, -.012 * u], hout: ['heat', 'out', 0, .022 * u, -p.len * .32] };
    case 'cap': { const span = p.size * .024 * u; return { pin: ['power', 'in', 0, -.016 * u, span / 2 + .01 * u], pout: ['power', 'out', 0, -.016 * u, -span / 2 - .01 * u], sig: ['signal', 'in', .028 * u, -.012 * u, 0] }; }
    case 'cooler': return { hin: ['heat', 'in', 0, .003 * u, .042 * u] };
    case 'logic': return { sin: ['signal', 'in', .006 * u, -.014 * u, .026 * u], sout: ['signal', 'out', .006 * u, -.014 * u, -.026 * u] };
    case 'coil': return { pin: ['power', 'in', 0, -.028 * u, -.01 * u], sig: ['signal', 'in', .028 * u, 0, -.01 * u] };
  }
  return {};
}
const slotOf = part => part.std ? STD[part.std].slot : (part.type === 'cooler' ? 'cooler' : TYPES[part.type].slot);
function accepts(sock, part) { return SOCK[sock] && SOCK[sock].acc.includes(part.std ? STD[part.std].slot : part.type === 'cooler' ? 'cooler' : part.type === 'cap' ? 'cap' : part.type); }

// ---------- physics: everything the weapon does follows from its parts ----------
function capEnergy(cap, scale) { const mf = { copper: 1, ceram: 1.15, steel: .6, comp: .8, wcu: .9 }[cap.mat]; return SC[scale].capU * cap.p.size * mf * qf(cap.q); }
const ETA = { copper: .36, wcu: .31, steel: .2, comp: 0, ceram: 0 };
const RAILK = { wcu: 1, copper: .9, steel: .6, comp: 0, ceram: 0 };
function cableTo(w, uid, port) { for (const c of w.cables) { if (c.a[0] === uid && c.a[1] === port) return c.b; if (c.b[0] === uid && c.b[1] === port) return c.a; } return null; }
const partByUid = (w, uid) => { if (w.housing && w.housing.uid === uid) return w.housing; for (const s in w.parts) if (w.parts[s].uid === uid) return w.parts[s]; return null; };
// where a power input draws from: a cell directly, or a capacitor that is itself fed by a cell
function powerFrom(w, part, port = 'pin') {
  const e = cableTo(w, part.uid, port); if (!e) return null; const src = partByUid(w, e[0]); if (!src) return null;
  if (src.std && STD[src.std].slot === 'power' && e[1] === 'pout') return { cell: src, rate: STD[src.std].rate };
  if (src.type === 'cap' && e[1] === 'pout') { const up = powerFrom(w, src, 'pin'); return { cap: src, cell: up && up.cell, rate: up ? up.rate : 0 }; }
  return null;
}
// where a signal input comes from: the trigger, or a logic board that hears the trigger
function signalFrom(w, part, port = 'sig') {
  const e = cableTo(w, part.uid, port); if (!e) return null; const src = partByUid(w, e[0]); if (!src) return null;
  if (src === w.housing && e[1] === 'trig') return { trig: true };
  if (src.type === 'logic' && e[1] === 'sout') { const up = signalFrom(w, src, 'sin'); return up ? { trig: true, logic: src } : { logic: src, dead: true }; }
  return null;
}
function heatTo(w, part) { const e = cableTo(w, part.uid, 'hout'); if (!e) return null; const c = partByUid(w, e[0]); return c && c.type === 'cooler' && e[1] === 'hin' ? c : null; }
function screwState(part) {
  if (!part.screws.length) return 'ok';
  const st = part.screws.map(s => s.state);
  if (st.every(x => x === 'ok')) return 'ok';
  if (st.every(x => x === 'out')) return 'out';
  return 'loose';
}
function railAlign(part) { // rails are aligned by even torque on their four screws
  const t = part.screws.filter(s => s.state !== 'out').map(s => s.t); if (!t.length) return 0;
  const dev = t.reduce((a, x) => a + Math.abs(x - .87), 0) / part.screws.length + (part.screws.length - t.length) * .25;
  return clamp(1 - dev / .32, 0, 1);
}
function compute(w) {
  const sc = SC[w.scale], P = w.parts, H = w.housing, out = { mode: null, chains: {}, issues: [], st: {}, kg: 0 };
  const chain = (id, state, text) => { out.chains[id] = { state, text }; };
  if (!H) { chain('mount', 'na', 'нет корпуса'); return out; }
  const all = [H].concat(Object.values(P));
  // mass and centre of mass (along the weapon)
  let m = 0, mz = 0; const def = housingDef(w.scale, H.p.size);
  for (const s in P) { const pt = P[s], so = socketPos(w, s); if (!so) continue; const c = so[2] + (pt.type === 'barrel' || pt.type === 'rails' ? -pt.p.len / 2 : pt.type === 'stock' ? pt.p.len / 2 : 0); m += pt.kg; mz += pt.kg * c; }
  m += H.kg; out.kg = m; const comZ = m ? mz / m : 0; out.comZ = comZ;
  // mount chain
  const bad = Object.values(P).filter(p => screwState(p) !== 'ok');
  const out_ = bad.filter(p => screwState(p) === 'out');
  if (out_.length) chain('mount', 'fail', `не закреплено: ${out_.map(p => lc(p.name)).join(', ')}`);
  else if (bad.length) chain('mount', 'warn', `винты не в зелёной зоне: ${bad.map(p => lc(p.name)).join(', ')}`);
  else chain('mount', 'ok', `${all.length} узлов, крепёж в норме`);
  const loose = bad.length > 0;
  const B = P.barrel, A = P.action, F = P.feed, MZ = P.muzzle, L = P.logic;
  const coolers = ['cool', 'aux'].map(s => P[s]).filter(p => p && p.type === 'cooler');
  if (!B) { chain('feed', 'na', 'нет ствола, эмиттера или рельс'); out.mode = null; return out; }
  out.mode = B.type === 'barrel' ? (MZ && MZ.type === 'coil' ? 'hyb' : 'kin') : B.type === 'emitter' ? 'beam' : 'rail';
  const mode = out.mode, st = out.st;
  st.kg = m;
  if (w.scale === 'hand') {
    const d = Math.abs(comZ - def.grip[0]); out.balance = comZ - def.grip[0];
    st.ergo = clamp(100 - 3.2 * m - 90 * d + (P.stock ? 12 : 0) - (H.p.size === 1 && m > 2.5 ? 20 : 0), 5, 100);
  }
  const strengthOf = p => MATS[p.mat].strength * qf(p.q);
  // ----- kinetic and hybrid -----
  if (mode === 'kin' || mode === 'hyb') {
    const ci = B.p.cal, mb = sc.calM[ci];
    if (!A) chain('feed', 'fail', 'нет затвора: патрону не во что встать');
    else if (!F) chain('feed', 'fail', 'нет магазина');
    else if (STD[F.std].slug) chain('feed', 'fail', 'в гнезде подачи кассета болванок: ствол стреляет патронами');
    else if (STD[F.std].cal >= 0 && STD[F.std].cal !== ci) chain('feed', 'fail', `магазин под ${calName(w.scale, STD[F.std].cal)}, а ствол ${calName(w.scale, ci)}`);
    else chain('feed', 'ok', `${STD[F.std].name}, ${STD[F.std].cap} шт · затвор ${ACTION_NAMES[A.p.kind]}`);
    let v = sc.vInf[ci] * (1 - Math.exp(-B.p.len / sc.Lc[ci])) * (.96 + .04 * qf(B.q));
    st.v0 = v; let rate = A ? sc.rate[A.p.kind] * Math.sqrt(qf(A.q)) : 0;
    if (mode === 'hyb') {
      const pf = powerFrom(w, MZ), sf = signalFrom(w, MZ), cond = MATS[MZ.mat].cond;
      if (!pf || !pf.rate) chain('power', 'fail', 'катушка без питания: подведи кабель от ячейки или конденсатора');
      else chain('power', 'ok', pf.cap ? `конденсатор → катушка, ${fmtE(capEnergy(pf.cap, w.scale))}` : 'ячейка → катушка напрямую: слабый импульс');
      if (!sf || sf.dead) chain('signal', 'warn', 'катушка не знает, когда пуля в ней: нужен сигнал, лучше через плату');
      else chain('signal', 'ok', sf.logic ? 'спуск → плата → катушка, импульс в такт пуле' : 'спуск → катушка напрямую: такт неточный');
      if (pf && pf.rate && sf && !sf.dead && cond > 0) {
        const Eb = (pf.cap ? Math.min(sc.coilU[1] * MZ.p.turns, capEnergy(pf.cap, w.scale)) : sc.coilU[0] * MZ.p.turns) * qf(MZ.q) * cond;
        const eta = sf.logic ? .35 : .15; v = Math.sqrt(v * v + 2 * Eb * eta / mb); st.boost = v - st.v0;
        st.charge = Eb / (pf.rate * 1000); rate = Math.min(rate || 9999, 60 / Math.max(st.charge, .05));
      } else st.boost = 0;
      if (cond === 0) out.issues.push(['fail', `${MZ.name} из ${MATS[MZ.mat].in}: не проводит, катушка мёртвая`]);
    } else { chain('power', 'na', 'кинетике питание не нужно'); chain('signal', 'na', 'спуск механический'); }
    if (L && mode === 'kin') out.issues.push(['info', 'плата стоит, но кинетике без катушки она не нужна']);
    if (A && A.p.kind === 2 && L && signalFrom(w, L, 'sin') && w.logic.mode < 2) rate = Math.min(rate, w.logic.mode === 0 ? sc.rate[1] : rate);
    chain('heat', 'na', 'нагрев ствола в пределах');
    const E = .5 * mb * v * v; st.vel = v; st.energy = E; if (w.scale === 'hand') st.dmg = 1.4 * Math.sqrt(E); st.pierce = .28 * Math.sqrt(E) * (w.scale === 'hand' ? 1 : .5);
    st.rate = rate; st.auto = A && A.p.kind === 2 && !(L && w.logic.mode === 0 && signalFrom(w, L, 'sin'));
    st.burst = A && A.p.kind === 2 && L && w.logic.mode === 1 && !!signalFrom(w, L, 'sin');
    let J = mb * v * 1.7 * (MZ && MZ.type === 'brake' ? 1 - .06 * MZ.p.ports : 1); st.recoil = J / m * (P.stock ? .7 : 1);
    st.spread = (w.scale === 'hand' ? (2.2 + 9 / (1 + B.p.len * 8)) : (14 + 60 / (1 + B.p.len))) * (1.12 - .12 * qf(B.q)) * (loose ? 1.5 : 1) * (MZ && MZ.type === 'brake' ? .95 : 1);
    st.mag = F && !STD[F.std].slug ? STD[F.std].cap : 0;
    const Pd = sc.P[ci]; st.pNeed = Pd * 1.25; st.pB = strengthOf(B); st.pA = A ? strengthOf(A) : null;
    st.life = Math.round(sc.life * MATS[B.mat].wear * Math.pow(clamp(st.pB / st.pNeed, .4, 1.6), 2));
    if (st.pB < st.pNeed) out.issues.push(['warn', `ствол держит ${fmt(st.pB)} МПа, а проба даст ${fmt(st.pNeed)}: на пробе его раздует`]);
    if (A && st.pA < st.pNeed) out.issues.push(['warn', `затвор держит ${fmt(st.pA)} МПа, проба даст ${fmt(st.pNeed)}: треснет`]);
  }
  // ----- beam -----
  if (mode === 'beam') {
    const pf = powerFrom(w, B), sf = signalFrom(w, B), hc = heatTo(w, B), eta = ETA[B.mat] * (.96 + .04 * qf(B.q));
    chain('feed', 'na', 'лучу подача не нужна');
    if (!pf || !pf.rate) chain('power', 'fail', pf && pf.cap ? 'конденсатор не заряжается: нет кабеля от ячейки' : 'эмиттер без питания: кабель от ячейки к его входу');
    else chain('power', 'ok', `${pf.cap ? 'ячейка → конденсатор → эмиттер' : 'ячейка → эмиттер'}, ${fmtP(pf.rate)}`);
    if (!sf || sf.dead) chain('signal', 'fail', sf && sf.dead ? 'плата не слышит спуск: кабель от спуска к её входу' : 'эмиттер не получает сигнал: кабель от спуска');
    else chain('signal', 'ok', sf.logic ? `спуск → плата → эмиттер, отсечка ${w.logic.cut ? w.logic.cut + '%' : 'выкл'}` : 'спуск → эмиттер');
    if (eta === 0) out.issues.push(['fail', `${B.name} из ${MATS[B.mat].in}: материал не проводит, генерации не будет`]);
    const rated = sc.emitU * B.p.turns * qf(B.q), Pin = pf && pf.rate ? Math.min(rated, pf.rate) : 0, beam = Pin * eta, heat = Pin - beam;
    let diss = sc.coolU * .6; let fins = 0;
    if (hc) { diss += sc.coolU * hc.p.fins * MATS[hc.mat].heat * qf(hc.q); fins = hc.p.fins; chain('heat', 'ok', `эмиттер → радиатор, отвод ${fmtP(diss)}`); }
    else chain('heat', coolers.length ? 'warn' : 'warn', coolers.length ? 'радиатор стоит, но шланг не подведён' : 'тепло никуда не уходит: перегрев быстрый');
    const Hc = sc.heat0 * (1 + B.p.turns * .15 + fins * .12);
    st.rated = rated; st.pin = Pin; st.beam = beam; st.heatKw = heat; st.diss = diss; st.hcap = Hc;
    st.over = heat > diss ? Hc / (heat - diss) : Infinity;
    if (pf && pf.rate && pf.rate < rated) out.issues.push(['info', `ячейка отдаёт ${fmtP(pf.rate)}, эмиттер взял бы ${fmtP(rated)}: упор в питание`]);
    if (pf && pf.rate && pf.rate > rated * 1.5) out.issues.push(['info', `эмиттер берёт только ${fmtP(rated)}: больше витков дадут мощнее луч`]);
    const lens = MZ && MZ.type === 'lens' && MZ.mat === 'ceram';
    st.spread = (lens ? 1.4 : 9) * (w.scale === 'hand' ? 1 : 6) * (loose ? 1.5 : 1); st.lens = lens;
    if (w.scale === 'hand') st.dps = beam * 9 * (lens ? 1 : .45);
    st.cut = sf && sf.logic && !sf.dead ? w.logic.cut : 0;
  }
  // ----- rails -----
  if (mode === 'rail') {
    const pf = powerFrom(w, B), hc = heatTo(w, B), align = railAlign(B); st.align = align;
    if (!A) chain('feed', 'fail', 'нет затвора: болванку некому дослать');
    else if (!F) chain('feed', 'fail', 'нет кассеты болванок');
    else if (!STD[F.std].slug) chain('feed', 'fail', 'в гнезде подачи патронный магазин: рельсам нужна кассета болванок');
    else chain('feed', 'ok', `${STD[F.std].name}, ${STD[F.std].cap} шт`);
    let cap = null;
    if (!pf) chain('power', 'fail', 'рельсы без питания: кабель от конденсатора к их входу');
    else if (!pf.cap) chain('power', 'fail', 'ячейка не отдаёт такой ток сразу: между ней и рельсами нужен конденсатор');
    else if (!pf.rate) { chain('power', 'fail', 'конденсатор не заряжается: кабель от ячейки к его входу'); cap = pf.cap; }
    else { cap = pf.cap; chain('power', 'ok', `ячейка ${fmtP(pf.rate)} → конденсатор ${fmtE(capEnergy(cap, w.scale))} → рельсы`); }
    const sf = cap ? signalFrom(w, cap) : null;
    if (!cap) chain('signal', 'fail', 'нет конденсатора: разряжать нечего');
    else if (!sf || sf.dead) chain('signal', 'fail', sf && sf.dead ? 'плата не слышит спуск' : 'конденсатор не получает команду разряда: кабель от спуска к нему');
    else chain('signal', 'ok', sf.logic ? `спуск → плата → конденсатор${w.logic.auto ? ', автоспуск на полном заряде' : ''}` : 'спуск → конденсатор');
    if (hc) chain('heat', 'ok', 'рельсы → радиатор'); else chain('heat', 'warn', 'рельсы без отвода: износ втрое быстрее');
    const Ecap = cap ? capEnergy(cap, w.scale) : 0, rk = RAILK[B.mat];
    const eta = .24 * (1 - Math.exp(-B.p.len / sc.railTau)) * rk * align * (.96 + .04 * qf(B.q));
    const Em = Ecap * eta; st.ecap = Ecap; st.energy = Em; st.vel = Math.sqrt(2 * Em / sc.slugM); st.pierce = .28 * Math.sqrt(Em) * (w.scale === 'hand' ? 1 : .5);
    st.charge = pf && pf.rate ? Ecap / (pf.rate * 1000) : Infinity; st.rate = 60 / (st.charge + .4);
    if (w.scale === 'hand') st.dmg = 1.4 * Math.sqrt(Em);
    st.spread = ((w.scale === 'hand' ? 1.2 : 8) + (w.scale === 'hand' ? 5 : 40) * (1 - align) + (B.p.len < sc.rails[0] * 1.6 ? (w.scale === 'hand' ? .8 : 6) : 0)) * (loose ? 1.5 : 1);
    st.railLife = Math.round(sc.railLife * MATS[B.mat].wear * (hc ? 1 : .35) * (.4 + .6 * align));
    st.recoil = sc.slugM * st.vel * 1.1 / m * (P.stock ? .7 : 1);
    st.stress = 300 * Ecap / (sc.capU * 5); st.pNeed = st.stress * 1.25; st.pB = strengthOf(B);
    st.auto = !!(sf && sf.logic && !sf.dead && w.logic.auto);
    if (rk === 0) out.issues.push(['fail', `${B.name} из ${MATS[B.mat].in}: не проводит, ток не пойдёт`]);
    if (st.pB < st.pNeed) out.issues.push(['warn', `рельсы держат ${fmt(st.pB)} МПа, а разряд на пробе даст ${fmt(st.pNeed)}: их поведёт`]);
    if (cap && cap.q < 350) out.issues.push(['warn', `конденсатор Q${cap.q}: на пробе 125% вздуется`]);
    if (align < .8 && B.screws.some(s => s.state !== 'out')) out.issues.push(['warn', `сведение рельс ${fmt(align, 2)}: тяни винты ровно, в зелёную зону`]);
    st.mag = F && STD[F.std].slug ? STD[F.std].cap : 0;
  }
  if (mode === 'kin' || mode === 'hyb') { if (!out.chains.power) chain('power', 'na', ''); }
  // arcade flight speed of the projectile (Alex, 18 Dec: SC-like arcade weapons; lasers are bolts too, rails much faster):
  // what the screens draw the trajectory with. Bullets keep their speed; a laser bolt 1200–1500 m/s by the emitter's turns;
  // a rail slug twice and a half its muzzle speed
  if (mode) st.projV = mode === 'beam' ? 1200 + 40 * (B.p.turns || 0) : mode === 'rail' ? (st.vel || 0) * 2.5 : st.vel;
  out.ready = Object.values(out.chains).every(c => c.state !== 'fail') && !out.issues.some(i => i[0] === 'fail');
  return out;
}
// what to show for each mode, in order: [key, label, formatter]
function statRows(c, scale) {
  const s = c.st, h = scale === 'hand', r = [];
  const add = (k, label, v, better) => r.push([k, label, v, better]);
  add('kg', 'Масса', fmt(s.kg, s.kg < 10 ? 2 : 0) + ' кг');
  if (h && s.ergo != null) add('ergo', 'Эргономика', fmt(s.ergo) + ' из 100');
  if (c.mode === 'kin' || c.mode === 'hyb') {
    add('vel', 'Скорость пули', fmt(s.vel) + ' м/с' + (s.boost ? ` (+${fmt(s.boost)} катушка)` : ''));
    add('energy', 'Энергия', fmtE(s.energy)); if (h) add('dmg', 'Урон', fmt(s.dmg));
    add('pierce', 'Пробитие стали', fmt(s.pierce) + ' мм');
    add('rate', 'Темп', fmt(s.rate) + ' выстр/мин' + (s.auto ? ', авто' : s.burst ? ', очередь 3' : ''));
    add('spread', 'Кучность', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
    add('recoil', 'Отдача', fmt(s.recoil, 2) + ' м/с');
    add('mag', 'Магазин', s.mag ? s.mag + ' шт' : '—');
    add('press', 'Давление на пробе', `${fmt(s.pNeed)} из ${fmt(Math.min(s.pB, s.pA || 1e9))} МПа`);
    add('life', 'Ресурс ствола', s.life + ' выстр');
  } else if (c.mode === 'beam') {
    add('beam', 'Мощность луча', fmtP(s.beam)); if (h) add('dps', 'Урон в секунду', fmt(s.dps));
    add('heatkw', 'Нагрев', `${fmtP(s.heatKw)}, отвод ${fmtP(s.diss)}`);
    add('over', 'До перегрева', s.over === Infinity ? 'не перегреется' : fmt(s.over, 1) + ' с');
    add('spread', 'Пятно', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
  } else if (c.mode === 'rail') {
    add('energy', 'Энергия выстрела', fmtE(s.energy) + ` из ${fmtE(s.ecap)}`);
    add('vel', 'Скорость болванки', fmt(s.vel) + ' м/с'); add('pierce', 'Пробитие стали', fmt(s.pierce) + ' мм');
    add('charge', 'Заряд', s.charge === Infinity ? '—' : fmt(s.charge, 2) + ' с' + (s.auto ? ', автоспуск' : ''));
    add('spread', 'Кучность', fmt(s.spread, 1) + ` см на ${SC[scale].spreadAt} м`);
    add('align', 'Сведение рельс', fmt(s.align, 2));
    add('press', 'Нагрузка на пробе', `${fmt(s.pNeed)} из ${fmt(s.pB)} МПа`);
    add('life', 'Ресурс рельс', s.railLife + ' выстр');
  }
  return r;
}
// ---------- the role comes from the parts (ТЗ 4.5, решение Лёши 3): nobody chooses it, the frame does not set it ----------
// What decides: the way it shoots (bullet, beam, slug on rails, coil-boosted bullet), the barrel's length and bore, the
// action, a stock, the optic. The frame keeps only its size class and mounting: how many sockets and how long a barrel.
const ROLE_NOUN = { 'Короткоствольное': 'Пистолет', 'Пистолет-пулемёт': 'Пистолет-пулемёт', 'Штурмовое': 'Автомат', 'Карабинное': 'Карабин', 'Снайперское': 'Винтовка', 'Пулемётное': 'Пулемёт', 'Дробовое': 'Дробовик' };
function weaponRole(w, c) {
  c = c || compute(w); const P = w.parts, B = P.barrel; if (!c.mode || !B) return null;
  if (w.scale === 'ship') return { kin: 'Автопушка', hyb: 'Гаусс-пушка', beam: 'Лазерная батарея', rail: 'Рельсовое орудие' }[c.mode];
  const L = B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len, stock = !!P.stock, zoom = P.optic ? STD[P.optic.std].zoom : 0;
  if (c.mode === 'beam') return 'Лучевое';
  if (c.mode === 'rail') return L >= .5 ? 'Рельсовое длинное' : 'Рельсовое короткое';
  if (c.mode === 'hyb') return 'Гаусс';
  const auto = P.action && P.action.p.kind === 2;
  if (L < .22 && !stock) return auto ? 'Пистолет-пулемёт' : 'Короткоствольное';
  if (B.p.cal === 2 && L <= .4) return 'Дробовое';
  if (L >= .55 || zoom >= 8) return auto ? 'Пулемётное' : 'Снайперское';
  if (auto) return L < .3 ? 'Пистолет-пулемёт' : 'Штурмовое';
  return 'Карабинное';
}
function weaponClass(w, c) {
  const H = w.housing, B = w.parts.barrel, h = w.scale === 'hand', sz = H ? H.p.size : 1;
  if (!c.mode) return h ? 'Заготовка' : 'Лафет';
  if (!h) return { kin: `Автопушка ${SC.ship.size[sz - 1]} ${calName('ship', B.p.cal)}`, hyb: `Гаусс-пушка ${SC.ship.size[sz - 1]}`, beam: `Лазерная батарея ${SC.ship.size[sz - 1]}`, rail: `Рельсовое орудие ${SC.ship.size[sz - 1]}` }[c.mode];
  const role = weaponRole(w, c), long = !!w.parts.stock || (B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len) >= .4;
  if (c.mode === 'beam') return long ? 'Лазерный карабин' : 'Лазерный пистолет';
  if (c.mode === 'rail') return B.p.len >= .8 ? 'Рельсотрон' : long ? 'Рельсовый карабин' : 'Рельсовый пистолет';
  if (c.mode === 'hyb') return (long ? 'Гаусс-карабин ' : 'Гаусс-пистолет ') + calName('hand', B.p.cal);
  return ROLE_NOUN[role] + ' ' + calName('hand', B.p.cal);
}
// The shroud: grip panels always, and a fore part that the role shapes: a slide over a short barrel, a handguard on an
// assault gun, a slim one with folded bipod legs on a long rifle, a pump on a big-bore short gun, a heat jacket on a beam,
// slab sides along rails, rings along a coil gun. Lengths follow the barrel now in the frame; specs are in frame space.
function shroudSpec(w) {
  const H = housingDef('hand', w.housing.p.size), [fw, fh, fl] = H.dims, out = [], role = weaponRole(w) || 'Карабинное', B = w.parts.barrel;
  out.push(['b', fw * 1.25, H.grip[1] * .8, .05, 0, -fh / 2 - H.grip[1] * .5 + .006, H.grip[0] + .008]);   // grip panels
  out.push(['b', fw * 1.08, .006, fl * .7, 0, fh / 2 + .004, -fl * .05]);   // top cover over the frame, low: the action stays reachable
  if (!B) return { role, specs: out };
  const so = H.so.barrel, c = SC.hand.cal[B.p.cal] / 1000, ro = B.type === 'barrel' ? c * 1.2 + .002 : .02, L = B.type === 'emitter' ? emitterLen(B.p, 'hand') : B.p.len;
  const z0 = so[2] - Math.min(SC.hand.chamber, L * .35) - .006, y = so[1];
  const tube = (r, f, at = 0) => { const zs = z0 - at * L, len = Math.max(.01, L * f - (so[2] - z0) - at * L); out.push(['c', r, len, 0, y, zs - len / 2, 'z']); };
  const boxL = (w2, h2, f, dy = 0) => { const len = Math.max(.01, L * f - (so[2] - z0)); out.push(['b', w2, h2, len, 0, y + dy, z0 - len / 2]); };
  switch (role) {
    case 'Короткоствольное': boxL(fw * 1.02, ro * 2.6, 1.0, ro * .35); break;
    case 'Пистолет-пулемёт': tube(ro * 2.5, .62); out.push(['b', .014, .05, .018, 0, y - ro * 2.5 - .025, z0 - L * .22]); break;
    case 'Штурмовое': boxL(fw * 1.12, ro * 3.2, .72); for (let z = z0 - .01; z > z0 - (L * .72 - (so[2] - z0)) + .01; z -= .016) out.push(['b', fw * .5, .004, .006, 0, y + ro * 1.6 + .002, z]); break;
    case 'Карабинное': boxL(fw * 1.05, ro * 2.8, .6); break;
    case 'Снайперское': tube(ro * 1.9, .85); for (const s of [-1, 1]) out.push(['b', .004, .004, .14, s * .009, y - ro * 1.9 - .004, z0 - L * .6]); break;
    case 'Пулемётное': tube(ro * 2.7, .9); out.push(['b', .01, .04, .006, 0, y + ro * 2.7 + .02, z0 - .02], ['b', .01, .006, .11, 0, y + ro * 2.7 + .04, z0 - .075], ['b', .01, .04, .006, 0, y + ro * 2.7 + .02, z0 - .13]); break;
    case 'Дробовое': tube(ro * 1.15, .82, .06); { const len = L * .34, zc = so[2] - L * .48; out.push(['c', ro * 2.9, len, 0, y - ro * .3, zc, 'z']); } break;
    case 'Лучевое': { const len = L; out.push(['b', .05, .05, len * .96, 0, y, so[2] - len * .5]); for (const dx of [-.014, 0, .014]) out.push(['b', .004, .022, len * .8, dx, y + .036, so[2] - len * .5]); } break;
    // rails: a tall slab-sided box, open on top, a brace at the muzzle: a long flat rectangle from the side
    case 'Рельсовое длинное': case 'Рельсовое короткое': { const len = L * .95; for (const s of [-1, 1]) out.push(['b', .005, .1, len, s * .031, y - .012, so[2] - len / 2 - .01]); out.push(['b', .062, .005, len, 0, y - .062, so[2] - len / 2 - .01], ['b', .066, .11, .012, 0, y - .012, so[2] - len - .01]); } break;
    // coil gun: big rings strung on a spine over the barrel, a stepped outline from the side
    case 'Гаусс': { const run = L - (so[2] - z0); out.push(['b', .008, .008, run, 0, y + .036, z0 - run / 2]); for (let i = 0; i < 5; i++) out.push(['t', .032 - i * .003, .006, 0, y, z0 - run * (.1 + i * .2), 'z']); } break;
  }
  return { role, specs: out };
}
// proof at 125%: every way it can fail names the part
function proofEval(w, c) {
  for (const p of Object.values(w.parts)) if (screwState(p) !== 'ok') return { ok: false, why: `${lc(p.name)} сорвало с креплений`, uid: p.uid };
  const s = c.st, P = w.parts;
  if (c.mode === 'kin' || c.mode === 'hyb') {
    if (s.pB < s.pNeed) return { ok: false, why: `ствол раздуло: держал ${fmt(s.pB)} МПа из ${fmt(s.pNeed)}`, uid: P.barrel.uid };
    if (P.action && s.pA < s.pNeed) return { ok: false, why: `затвор треснул: держал ${fmt(s.pA)} МПа из ${fmt(s.pNeed)}`, uid: P.action.uid };
    if (c.mode === 'hyb' && P.muzzle.q < 350) return { ok: false, why: 'катушку пробило: обмотка из рядового материала', uid: P.muzzle.uid };
  }
  if (c.mode === 'rail') {
    if (s.align < .35) return { ok: false, why: `рельсы разошлись: сведение было ${fmt(s.align, 2)}`, uid: P.barrel.uid };
    if (s.pB < s.pNeed) return { ok: false, why: `рельсы повело: держали ${fmt(s.pB)} МПа из ${fmt(s.pNeed)}`, uid: P.barrel.uid };
    const cap = powerFrom(w, P.barrel); if (cap && cap.cap && cap.cap.q < 350) return { ok: false, why: 'конденсатор вздулся: Q ниже 350', uid: cap.cap.uid };
  }
  if (c.mode === 'beam') {
    if (P.barrel.q < 350) return { ok: false, why: 'обмотку эмиттера пробило: Q ниже 350', uid: P.barrel.uid };
    if (!c.st.cut && c.st.over < 2.5) return { ok: false, why: 'эмиттер перегрелся на пробе: нет отсечки и слабый отвод тепла', uid: P.barrel.uid };
  }
  return { ok: true };
}
function socketPos(w, sock) {
  if (!w.housing) return null; const H = housingDef(w.scale, w.housing.p.size);
  if (sock === 'muzzle') { const b = w.parts.barrel, s = H.so.barrel; return b ? [s[0], s[1], s[2] + muzzleZ(b), 0, 0, -1] : null; }
  return H.so[sock] || null;
}
function socketsOf(w) { if (!w.housing) return []; const ids = Object.keys(housingDef(w.scale, w.housing.p.size).so); if (w.parts.barrel) ids.push('muzzle'); return ids; }

// ---------- meshes ----------
// boxes of a weapon get a 45° chamfer on every edge (critique §4.5, ПВ-023 п. 4): a hard edge catches a highlight line,
// which is most of what makes a machined part read as machined. Geometry is cached by size, so a hundred bolts share one.
const chamferCache = new Map();
function chamferBox(w, h, d) {
  const k = [w, h, d].map(v => v.toFixed(4)).join(','); if (chamferCache.has(k)) return chamferCache.get(k);
  const r = Math.min(w, h, d) * .14; let g;
  if (r < .0006) g = new T.BoxGeometry(w, h, d);
  else {
    const sh = new T.Shape(); sh.moveTo(-w / 2 + r, -h / 2 + r); sh.lineTo(w / 2 - r, -h / 2 + r); sh.lineTo(w / 2 - r, h / 2 - r); sh.lineTo(-w / 2 + r, h / 2 - r); sh.closePath();
    g = new T.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 1, curveSegments: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  chamferCache.set(k, g); return g;
}
const cylCache = new Map();
function cylGeo(r, len, axis) { const k = r.toFixed(4) + ',' + len.toFixed(4) + axis; if (cylCache.has(k)) return cylCache.get(k); const g = new T.CylinderGeometry(r, r, len, 18); if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2); cylCache.set(k, g); return g; }
function geoMesh(s, mat) {
  let m;
  if (s[0] === 'b') { m = new T.Mesh(chamferBox(s[1], s[2], s[3]), mat); m.position.set(s[4], s[5], s[6]); }
  else if (s[0] === 'c') { m = new T.Mesh(cylGeo(s[1], s[2], s[6]), mat); m.position.set(s[3], s[4], s[5]); }
  else { const g = new T.TorusGeometry(s[1], s[2], 8, 22); if (s[6] === 'x') g.rotateY(Math.PI / 2); else if (s[6] === 'y') g.rotateX(Math.PI / 2); m = new T.Mesh(g, mat); m.position.set(s[3], s[4], s[5]); }
  const big = s[0] === 'b' ? Math.max(s[1], s[2], s[3]) : s[0] === 'c' ? Math.max(s[1] * 2, s[2]) : s[1] * 2;
  m.castShadow = big > .02; m.receiveShadow = true; return m;   // pins and screw-sized bits under 2 cm cast no shadow: a shadow pass each for nothing visible
}
// the last string in a spec names a fixed material (steel trim, black, glass); else the part's own material
function specMat(s) { const last = s[s.length - 1]; return typeof last === 'string' && s.length > 7 ? last : null; }
// A weapon wears three materials and its lamps (critique §4.5, ПВ-023 п. 8): dark parkerized steel, a matte polymer
// for grips, magazines and standard parts, and one accent for copper and tungsten-copper. Grade shows in the stats, not the paint.
const WM = {
  steel: std({ color: 0x3a3d40, metalness: 1, roughness: .38, roughnessMap: brushed, envMapIntensity: 2.4 }),
  poly: std({ color: 0x1e1f21, metalness: 0, roughness: .85, envMapIntensity: 1.4 }),
  accent: std({ color: 0x9a5a34, metalness: 1, roughness: .32, envMapIntensity: 2 }),
};
function weaponMat(key) {
  if (key === 'steel' || key === 'frame') return WM.steel;
  if (key === 'comp' || key === 'black' || key === 'std' || key === 'ceram' || key === 'pcb') return WM.poly;
  if (key === 'copper' || key === 'wcu') return WM.accent;
  return matFor(key);
}
function buildPartMesh(type, scale, stdId, p, mat, q, ghost) {
  const g = new T.Group();
  for (const s of partGeo(type, p, scale, stdId)) {
    const fixed = specMat(s), m = geoMesh(s, ghost ? M.ghost : weaponMat(fixed || (stdId ? 'std' : mat)));
    if (ghost) { m.castShadow = false; m.receiveShadow = false; }
    if (fixed === 'railgap' && !ghost) { m.userData.gap = 1; m.castShadow = false; m.receiveShadow = false; }
    g.add(m);
  }
  return g;
}
function sizeOf(o) { const b = new T.Box3().setFromObject(o), v = new T.Vector3(); b.getSize(v); return v; }
// put an object down so that its lowest point sits at height y (object must have no parent transform yet)
function restOn(o, x, y, z) { o.position.set(0, 0, 0); o.updateMatrixWorld(true); const b = new T.Box3().setFromObject(o); o.position.set(x - (b.min.x + b.max.x) / 2, y - b.min.y + .002, z - (b.min.z + b.max.z) / 2); return o; }
// build the fitted shroud on its part mesh: the old panels go, the new ones follow the frame and what is in it
const SHROUD_M = { panel: std({ color: 0x2a2d31, metalness: .15, roughness: .7, envMapIntensity: 1.4 }), slide: std({ color: 0x33373c, metalness: .7, roughness: .42, envMapIntensity: 2 }) };
function refitShroud(w, pt, ghostMat) {
  pt = pt || w.parts.shroud; if (!pt || !w.housing) return null; const { role, specs } = shroudSpec(w), so = housingDef('hand', w.housing.p.size).so.shroud;
  for (const c of [...pt.mesh.children]) if (c.isMesh && !c.userData.fixture) pt.mesh.remove(c);
  specs.forEach((s, i) => { const m = geoMesh(s, ghostMat || (role === 'Короткоствольное' && i === 2 ? SHROUD_M.slide : SHROUD_M.panel)); if (s[0] === 't') m.position.set(s[3] - so[0], s[4] - so[1], s[5] - so[2]); else if (s[0] === 'c') m.position.set(s[3] - so[0], s[4] - so[1], s[5] - so[2]); else m.position.set(s[4] - so[0], s[5] - so[1], s[6] - so[2]); m.userData.shroud = 1; if (ghostMat) { m.castShadow = false; m.receiveShadow = false; } pt.mesh.add(m); });
  pt.role = role; pt._ext = null; return role;
}
// ---------- the passport's record of where and how a thing was made (ТЗ 4.8; принцип 7 — мотивация, без экономики) ----------
// At the centre a build gets the station's registry number; at the frontier, or once a registered thing is rebuilt at
// the frontier, it has none: «без номера». The record is all there is: no market, no price, no reputation.
function passportMeta(it) {
  const w = it.w, H = w && w.housing, sc = it.scale || 'hand';
  return { role: it.role || (w ? weaponRole(w) : null) || '—', frame: H ? (sc === 'hand' ? `Р-${H.p.size}, ${SC.hand.size[H.p.size - 1]}` : `лафет ${SC.ship.size[H.p.size - 1]}`) : '—',
    made: it.tier === 'frontier' ? 'фронтир' : 'центр, станция «Каскад-4»', serial: it.serial || null, why: it.offReg || (it.tier === 'frontier' ? 'собрано на фронтире' : '') };
}
// role colours and the yardsticks of the hand scale, shared by the bench's screens and the stand's cards
const ROLE_COL = { 'Короткоствольное': '#8fd3e0', 'Пистолет-пулемёт': '#6fb0e8', 'Штурмовое': '#9bb85a', 'Карабинное': '#c9b36a', 'Снайперское': '#d98b5f', 'Пулемётное': '#c96a6a', 'Дробовое': '#b58ad6', 'Лучевое': '#e06c9f', 'Рельсовое длинное': '#7f9cff', 'Рельсовое короткое': '#7f9cff', 'Гаусс': '#5fd3b0' };
const roleColor = role => ROLE_COL[role] || '#56626e';
const STAT_REF = { ergo: [0, 100], vel: [0, 2000], energy: [2, 5.5, 'log'], dmg: [0, 120], pierce: [0, 60], rate: [0, 900], spread: [12, 0], recoil: [6, 0], beam: [0, 20], dps: [0, 200], over: [0, 12], charge: [6, 0], align: [0, 1], heatkw: [20, 0] };
// the ship scale's yardsticks: a 30–40 mm gun's numbers against what ship guns do, not against a pistol
const STAT_REF_S = { vel: [0, 1500], energy: [4, 8, 'log'], pierce: [0, 120], rate: [0, 700], spread: [80, 0], beam: [0, 4000], over: [0, 12], charge: [6, 0], align: [0, 1], heatkw: [4000, 0] };
function statFrac(key, v, sc) { const R = (sc === 'ship' ? STAT_REF_S : STAT_REF)[key]; if (!R || typeof v !== 'number' || !isFinite(v)) return null; const x = R[2] === 'log' ? Math.log10(Math.max(1, v)) : v; return clamp((x - R[0]) / (R[1] - R[0]), 0, 1); }

// ---------- lights ----------
scene.add(new T.HemisphereLight(0xa9bccf, 0x2b2621, .42));
const shadowSpots = [];
function spot(color, inten, p, t, angle, shadow, dist = 26, pen = .5) {
  const s = new T.SpotLight(color, inten, dist, angle, pen, 1.6); s.position.set(p[0], p[1], p[2]); s.target.position.set(t[0], t[1], t[2]);
  scene.add(s); scene.add(s.target);
  if (shadow && !TEST) { s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0004; s.shadow.normalBias = .02; shadowSpots.push(s); }
  return s;
}
{ const bl = spot(0xffd9a8, 8, [-6, 3.3, -.9], [-6, .9, -1.6], .35, true, 12); bl.shadow.camera.near = .3; bl.shadow.camera.far = 3; }            // watchmaker lamp, small bench
spot(0xd8e8ff, 60, [6.5, 5.6, 1.4], [6.5, 1, 0], .75, true, 16);           // cradle
spot(0xe6eef8, 30, [0, 5.4, -3.5], [0, 1, -6.4], .8, false, 14);             // rack and shelves
spot(0xe6eef8, 26, [-6, 5.4, -3.6], [-6, 1, -5.6], .8, false, 12);           // small machines
spot(0xe6eef8, 34, [4.5, 5.6, -3.8], [4.5, .8, -5.6], .8, false, 14);        // big machines
spot(0xfff0dc, 26, [-9.5, 4.4, 5], [-9.5, .8, 7], .9, false, 10);            // proof and stamp
spot(0xfff0dc, 18, [-9, 4.4, -4.5], [-11.5, 1.4, -4.6], .9, false, 9);       // rack and passports
spot(0xf2f6ff, 22, [8.6, 4.6, 4.5], [9.2, .9, 2.4], .7, false, 9);           // the cradle's rack front
const rangeLight = spot(0xf6f0e2, 40, [-15, 2.9, 3], [-40, .6, 3], .55, false, 70, .8);
for (const x of [-22, -36, -52]) { const l = new T.PointLight(0xffe9c8, 4, 9, 1.8); l.position.set(x, 2.8, 3); scene.add(l); }
const sunMat = (c) => new T.MeshBasicMaterial({ color: c, fog: false });

// ---------- room ----------
const colliders = [];
function solid(x0, x1, z0, z1) { colliders.push({ x0, x1, z0, z1 }); }
const ROOM = { x0: -12, x1: 12, z0: -9, z1: 9, h: 6.6 };
box(24, .1, 18, M.floor, 0, -.05, 0).receiveShadow = true;
box(24, .2, 18, M.wallDark, 0, ROOM.h + .1, 0, scene, false);
// back and front walls
box(24, ROOM.h, .3, M.wall, 0, ROOM.h / 2, -9.15); box(24, ROOM.h, .3, M.wall, 0, ROOM.h / 2, 9.15);
// left wall with the range opening z 1..5, height 0..3.1
box(.3, ROOM.h, 10, M.wall, -12.15, ROOM.h / 2, -4); box(.3, ROOM.h, 4, M.wall, -12.15, ROOM.h / 2, 7); box(.3, ROOM.h - 3.1, 4, M.wall, -12.15, 3.1 + (ROOM.h - 3.1) / 2, 3);
// right wall with the bay door z -4..3, height 0..5
box(.3, ROOM.h, 5, M.wall, 12.15, ROOM.h / 2, -6.5); box(.3, ROOM.h, 6, M.wall, 12.15, ROOM.h / 2, 6); box(.3, ROOM.h - 5, 7, M.wall, 12.15, 5 + (ROOM.h - 5) / 2, -.5);
// wall ribs, ceiling beams and light strips
for (let x = -10.5; x <= 10.5; x += 3) { box(.16, ROOM.h, .16, M.frame, x, ROOM.h / 2, -8.95); box(.16, ROOM.h, .16, M.frame, x, ROOM.h / 2, 8.95); }
for (let z = -7.5; z <= 7.5; z += 3) { if (z < 1 || z > 5) box(.16, ROOM.h, .16, M.frame, -11.95, ROOM.h / 2, z); if (z < -4 || z > 3) box(.16, ROOM.h, .16, M.frame, 11.95, ROOM.h / 2, z); }
for (let z = -7.5; z <= 7.5; z += 3) { box(24, .3, .2, M.frame, 0, ROOM.h - .15, z, scene, false); box(18, .05, .14, M.lampC, 0, ROOM.h - .32, z, scene, false); }
box(24, .25, .5, M.paint, 0, 1.1, -8.95); // a dado band
// floor markings
function floorLine(x0, x1, z0, z1, mat = M.yellow) { const w = Math.abs(x1 - x0) || .07, d = Math.abs(z1 - z0) || .07; box(w, .006, d, mat, (x0 + x1) / 2, .004, (z0 + z1) / 2, scene, false); }
floorLine(3.6, 10.6, -1.4, -1.4); floorLine(3.6, 10.6, 1.8, 1.8); floorLine(3.6, 3.6, -1.4, 1.8); floorLine(10.6, 10.6, -1.4, 1.8);
floorLine(-11.9, -11.9, 1, 5); floorLine(8, 12, -4, -4); floorLine(8, 12, 3, 3);
sign('ОРУЖЕЙНАЯ МАСТЕРСКАЯ', 'станция «Каскад-4» · цех 2', 4.6, .7, 0, 4.6, -8.83);   // in front of the wall columns, not behind them (critique §4.10)

// ---------- small bench: the vise; the console around it is built in 03a-bench.js ----------
const SB = { x: -6, z: -1.5, y: .92 };
// the vise: a swivel base, a post, two jaws; the build group sits in the jaws (grip down, muzzle to -x)
const VISE = { x: -5.95, z: -1.42, y: SB.y + .38 };
const viseBase = cyl(.11, .03, M.frame, VISE.x, SB.y + .05, VISE.z, 'y', scene, 24), visePost = cyl(.035, .26, M.plate, VISE.x, SB.y + .19, VISE.z);
const viseHead = new T.Group(); viseHead.position.set(VISE.x, VISE.y, VISE.z); scene.add(viseHead);
// v4.3: a cross slide between the swivel and the jaws: before a turn it brings the weapon's middle over the axis (05-game.js «стол»)
box(.34, .012, .03, M.plate, 0, -.088, 0, viseHead);
const viseSlide = new T.Group(); viseHead.add(viseSlide);
const viseBlock = box(.09, .05, .12, M.frame, 0, -.06, 0, viseSlide);
const jawL = box(.016, .05, .1, M.black, -.03, -.03, 0, viseSlide), jawR = box(.016, .05, .1, M.black, .03, -.03, 0, viseSlide);
const viseHandle = cyl(.006, .16, M.plate, .07, -.06, 0, 'x', viseSlide, 8);
const benchSmall = new T.Group(); viseSlide.add(benchSmall); benchSmall.rotation.y = Math.PI / 2;
pickable(box(2.6, .3, 1.3, HIDE, SB.x - .05, SB.y + .2, SB.z - .2, scene, false), 'bench_small', 0);
// v3's rubber mat is gone: parts lie on the rack (03a-bench.js); traySpot stays only for the ship buffer below
const traySpot = {};
// torque driver: lies on the console's front ledge, flies to the screw while torquing
const driver = new T.Group(); scene.add(driver);
cyl(.012, .11, std({ color: 0xd9a628, roughness: .4 }), 0, .055, 0, 'y', driver, 12); cyl(.004, .08, M.plate, 0, -.04, 0, 'y', driver, 8);
const driverRest = new T.Vector3(SB.x + .62, SB.y + .02, SB.z + .36); driver.position.copy(driverRest); driver.rotation.z = Math.PI / 2;
const lampSet = [];   // v3's swing lamp is replaced by the light beam over the console; nothing slides aside in the exploded view
// scrap bin by the bench
const SCRAP = { x: -8.3, z: -.2 };
cyl(.32, .7, M.paint, SCRAP.x, .35, SCRAP.z, 'y', scene, 18); cyl(.33, .04, M.yellow, SCRAP.x, .7, SCRAP.z, 'y', scene, 18);
pickable(cyl(.34, .8, HIDE, SCRAP.x, .4, SCRAP.z, 'y', scene, 8), 'scrap', 0); solid(SCRAP.x - .35, SCRAP.x + .35, SCRAP.z - .35, SCRAP.z + .35);
sign('ЛОМ', 'материал обратно на стеллаж', .7, .2, SCRAP.x, 1.05, SCRAP.z + .34);

// ---------- medium bench: the cradle (стапель) and its buffer table ----------
const CR = { x: 6.5, z: .2, y: 1.28 };   // v4.3: 1.2 m further from the backdrop, so a 6 m gun turns a full circle
box(4.6, .18, 1.4, M.yellow, CR.x, .09, CR.z); box(4.4, .12, 1.2, M.black, CR.x, .24, CR.z, scene, false);
for (const dx of [-1.6, 0, 1.6]) { box(.22, .62, 1.1, M.frame, CR.x + dx, .58, CR.z); box(.5, .08, .9, M.rubber, CR.x + dx, .92, CR.z, scene, false); }
// a turntable clamp in the middle
const cradleHead = new T.Group(); cradleHead.position.set(CR.x, .96, CR.z); scene.add(cradleHead);
cyl(.45, .06, M.frame, 0, .03, 0, 'y', cradleHead, 28);
// v4.3: a lifting column and a cross slide: the gun rises clear of the cradle's pads and turns about its own middle
const cradleCol = cyl(.2, 1, M.plate, 0, .5, 0, 'y', cradleHead, 20); cradleCol.scale.y = .001; cradleCol.visible = false;
const cradleSlide = new T.Group(); cradleHead.add(cradleSlide);
box(1.2, .04, .1, M.frame, 0, .08, 0, cradleSlide);
const benchMed = new T.Group(); cradleSlide.add(benchMed); benchMed.rotation.y = -Math.PI / 2;
pickable(box(4.6, 1.6, 1.6, HIDE, CR.x, .8, CR.z, scene, false), 'cradle', 0);
solid(CR.x - 2.3, CR.x + 2.3, CR.z - .7, CR.z + .7);
const BUF = { x: 5.6, z: 1.65 };
// v4 medium bench: the buffer table is gone, heavy parts lie on the cradle's rack (03e-cradle.js)
traySpot.ship = i => new T.Vector3(BUF.x - 1.35 + (i % 3) * 1.35, .76, BUF.z - .18 + Math.floor(i / 3) * .36);

// ---------- machines ----------
const machines = {};
function machineDisplay(id, w, h) { return board(w, h, 600, (g, W, H) => drawMachine(g, W, H, id)); }
function buildSmallMachine(id, x) {
  const kind = MACHINES[id].kind, g = new T.Group(); g.position.set(x, 0, -5.6); scene.add(g);
  box(1.5, 1.0, .75, M.paint, 0, .5, 0, g); box(1.52, .04, .77, M.frame, 0, 1.0, 0, g);
  const spin = new T.Group(); g.add(spin); let work;
  if (kind === 'lathe') {
    box(1.1, .1, .3, M.frame, 0, 1.08, -.05, g); box(.3, .32, .34, M.paint, -.52, 1.2, -.05, g); box(.18, .2, .2, M.paint, .48, 1.16, -.05, g);
    spin.position.set(-.33, 1.21, -.05); const chuck = cyl(.09, .08, M.plate, 0, 0, 0, 'x', spin); for (let i = 0; i < 3; i++) { const j = box(.03, .05, .02, M.black, .02, 0, 0, spin); j.position.set(.02, Math.cos(i * 2.1) * .07, Math.sin(i * 2.1) * .07); }
    work = cyl(.03, .55, M.plate, .3, 0, 0, 'x', spin);
  } else if (kind === 'mill') {
    box(.2, .9, .2, M.paint, 0, 1.45, -.27, g); box(.3, .26, .36, M.paint, 0, 1.62, -.12, g);
    spin.position.set(0, 1.42, -.05); cyl(.025, .12, M.plate, 0, 0, 0, 'y', spin); for (let i = 0; i < 4; i++) { const f = box(.008, .07, .03, M.plate, 0, -.04, 0, spin); f.rotation.y = i * Math.PI / 2; f.position.set(Math.cos(i * Math.PI / 2) * .02, -.04, Math.sin(i * Math.PI / 2) * .02); }
    work = box(.24, .06, .14, M.plate, 0, 1.06, -.05, g);
  } else {
    box(.12, .4, .3, M.paint, -.42, 1.2, -.05, g); box(.12, .4, .3, M.paint, .42, 1.2, -.05, g);
    spin.position.set(0, 1.22, -.05); cyl(.12, .7, std({ color: 0xb06433, metalness: 1, roughness: .28 }), 0, 0, 0, 'x', spin, 28);
    for (let i = 0; i < 9; i++) { const r = box(.004, .245, .008, M.black, -.3 + i * .075, 0, 0, spin, false); r.position.z = .121; }
    work = cyl(.01, .4, std({ color: 0xc07a46, metalness: 1, roughness: .3 }), 0, 1.5, .1, 'y', g);
  }
  const shield = box(1.2, .55, .015, M.glass, 0, 1.32, .2, g, false);
  const tray = box(.9, .05, .32, M.frame, 0, .9, .52, g); box(.9, .08, .02, M.frame, 0, .93, .68, g);
  const disp = machineDisplay(id, .62, .36); disp.position.set(.46, 1.65, .08); g.add(disp); disp.rotation.x = -.15;
  const lamp = box(.05, .05, .05, M.lampO, -.68, 1.62, .1, g, false);
  pickable(box(1.5, 1.7, .9, HIDE, 0, .85, .05, g, false), 'mach:' + id, 0);
  solid(x - .8, x + .8, -6, -5.1);
  sign(MACHINES[id].name.toUpperCase(), kind === 'lathe' ? 'точит валы, стволы, рельсы' : kind === 'mill' ? 'фрезерует корпуса и механику' : 'мотает обмотки и батареи', 1.3, .26, x, 2.25, -5.98);
  machines[id] = { id, g, spin, work, tray, disp, lamp, job: null, out: [], trayPos: (i) => new T.Vector3(x - .3 + i * .3, 1.0, -5.6 + .52), kind };
}
buildSmallMachine('lathe_s', -8.4); buildSmallMachine('mill_s', -6.4); buildSmallMachine('wind_s', -4.4);
function buildBigMachine(id, x) {
  const kind = MACHINES[id].kind, g = new T.Group(); g.position.set(x, 0, -6.4); scene.add(g);
  const spin = new T.Group(); g.add(spin); let work;
  if (kind === 'lathe') {
    box(2.6, .9, .9, M.paint, 0, .45, 0, g); box(2.4, .14, .5, M.frame, 0, .97, 0, g); box(.6, .9, .8, M.paint, -1.05, 1.35, 0, g); box(.4, .5, .5, M.paint, 1.05, 1.2, 0, g);
    spin.position.set(-.7, 1.38, 0); cyl(.22, .14, M.plate, 0, 0, 0, 'x', spin, 24); work = cyl(.09, 1.6, M.plate, .85, 0, 0, 'x', spin);
  } else {
    box(2.2, .7, 1.1, M.paint, 0, .35, 0, g); box(.25, 1.0, .5, M.paint, -.9, 1.2, 0, g); box(.25, 1.0, .5, M.paint, .9, 1.2, 0, g);
    spin.position.set(0, 1.35, 0); cyl(.32, 1.5, std({ color: 0xb06433, metalness: 1, roughness: .28 }), 0, 0, 0, 'x', spin, 32);
    for (let i = 0; i < 14; i++) { const r = box(.006, .65, .01, M.black, -.7 + i * .108, 0, 0, spin, false); r.position.z = .322; }
    work = cyl(.02, .9, std({ color: 0xc07a46, metalness: 1, roughness: .3 }), 0, 2.2, .3, 'y', g);
  }
  const disp = machineDisplay(id, .9, .5); disp.position.set(.5, 2.15, .3); g.add(disp);
  const lamp = box(.08, .08, .08, M.lampO, -1.2, 2.1, .3, g, false);
  // output pallet in front
  box(1.6, .14, 1.0, M.wood, 0, .07, 1.35, g);
  const tray = box(1.6, .02, 1.0, M.wood, 0, .15, 1.35, g, false);
  pickable(box(2.6, 2.2, 1.2, HIDE, 0, 1.1, 0, g, false), 'mach:' + id, 0);
  solid(x - 1.35, x + 1.35, -7, -5.75); solid(x - .8, x + .8, -5.6, -4.5);
  sign(MACHINES[id].name.toUpperCase(), kind === 'lathe' ? 'крупные стволы, казённики, рельсы' : 'батареи, приводы, контроллеры', 1.8, .3, x, 3.05, -6.9);
  machines[id] = { id, g, spin, work, tray, disp, lamp, job: null, out: [], trayPos: (i) => new T.Vector3(x - .45 + (i % 2) * .9, .32, -6.4 + 1.2 + Math.floor(i / 2) * .5), kind };
}
buildBigMachine('lathe_b', 2.7); buildBigMachine('wind_b', 7.0);

// ---------- material rack and standard shelf ----------
const bins = {};
const rackG = new T.Group(); rackG.position.set(0, 0, -7.6); scene.add(rackG);
box(2.6, 2.1, .7, M.frame, 0, 1.05, -.25, rackG); solid(-1.35, 1.35, -8.3, -7.1);
for (let gi = 0; gi < 3; gi++) box(2.6, .04, .7, M.paint, 0, .35 + gi * .62, 0, rackG);
MAT_ORDER.forEach((mk, mi) => GRADES.forEach((gr, gi) => {
  const x = -1.04 + mi * .52, y = .38 + (2 - gi) * .62;
  const ing = new T.Group(); ing.position.set(x, y, .1); rackG.add(ing);
  const n = gi === 2 ? 3 : 5;
  for (let k = 0; k < n; k++) { const b = box(.34, .07, .12, matFor(mk, gr.q), 0, .04 + Math.floor(k / 2) * .075, (k % 2) * .13 - .06, ing); b.rotation.y = (k * .07) % .1; }
  const tag = board(.42, .16, 512, (g, w, h) => drawBinTag(g, w, h, mk, gi)); tag.position.set(x, y - .07, .36); rackG.add(tag);
  pickable(box(.46, .5, .5, HIDE, x, y + .2, .1, rackG, false), `bin:${mk}:${gi}`, 0);
  bins[mk + ':' + gi] = { ing, tag };
}));
sign('МАТЕРИАЛ', 'сорт = качество узла', 1.6, .3, 0, 2.5, -7.6 + .12);
function drawBinTag(g, w, h, mk, gi) {
  const gr = GRADES[gi]; g.fillStyle = '#151a20'; g.fillRect(0, 0, w, h); g.fillStyle = gr.tag; g.fillRect(0, 0, w * .06, h);
  g.fillStyle = '#ece7dc'; g.font = `600 ${h * .38}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(MATS[mk].name, w * .1, h * .32);
  g.fillStyle = gr.tag; g.font = `600 ${h * .32}px ${MONO}`; const left = stockLeft(mk, gi);
  g.fillText(`Q${gr.q} ${gr.name}${left === Infinity ? '' : ' · ' + left + ' шт'}`, w * .1, h * .74);
}
const shelfG = new T.Group(); shelfG.position.set(-2.9, 0, -7.6); scene.add(shelfG); solid(-4.15, -1.65, -8.3, -7.1);
box(2.5, 1.9, .6, M.stdPaint, 0, .95, -.2, shelfG); box(2.5, .04, .6, M.frame, 0, 1.0, 0, shelfG); box(2.5, .04, .6, M.frame, 0, 1.5, 0, shelfG);
const stdShelfMesh = {};
STD_HAND.forEach((sid, i) => {
  const x = -.9 + (i % 4) * .6, y = i < 4 ? 1.04 : 1.54; const g = new T.Group(); g.position.set(x, y, .05); shelfG.add(g);
  for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sid); restOn(m, 0, 0, k * .1 - .1); g.add(m); }
  pickable(box(.5, .4, .5, HIDE, x, y + .15, .05, shelfG, false), 'shelf:' + sid, 0);
  const tag = board(.5, .12, 512, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), null, '#ece7dc', '#20281c', '#9bb85a')); tag.position.set(x, y - .07, .31); shelfG.add(tag);
  stdShelfMesh[sid] = g;
});
sign('СТАНДАРТ', 'готовые модули, Q500', 1.3, .3, -2.9, 2.15, -7.6 - .45);

// heavy standard modules on a pallet for the hoist
const heavyG = new T.Group(); heavyG.position.set(10.3, 0, -7.2); scene.add(heavyG); solid(8.8, 11.8, -8.6, -5.9);
box(3.0, .14, 2.6, M.wood, 0, .07, 0, heavyG);
const heavyPos = i => new T.Vector3(-1.15 + i * .575, .14, -.3);
STD_SHIP.forEach((sid, i) => {
  const p = heavyPos(i), m = buildPartMesh(null, 'ship', sid); restOn(m, p.x, p.y, p.z); heavyG.add(m);
  const t = board(.55, .16, 512, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), STD[sid].kg + ' кг', '#ece7dc', '#20281c', '#9bb85a')); t.position.set(p.x, .9, .25); heavyG.add(t);
  pickable(box(.55, 1.2, 1.2, HIDE, p.x, .6, -.2, heavyG, false), 'hstd:' + sid, 0);
});
sign('СТАНДАРТ · ТЯЖЁЛОЕ', 'больше 25 кг поднимает таль', 2.4, .36, 10.3, 2.2, -8.83);

// ---------- course boards: the lesson in the room ----------
const courseBoard = board(2.6, 1.5, 420, (g, w, h) => drawCourse(g, w, h)); courseBoard.position.set(SB.x, 3.15, SB.z - .62);
box(.03, 1.2, .03, M.frame, SB.x - 1.25, 3.8, SB.z - .65, scene, false); box(.03, 1.2, .03, M.frame, SB.x + 1.25, 3.8, SB.z - .65, scene, false);
const courseBoard2 = board(2.2, 1.27, 420, (g, w, h) => drawCourse(g, w, h)); courseBoard2.position.set(CR.x, 3.2, -3.6);
box(.03, 1.2, .03, M.frame, CR.x - 1.05, 4.0, -3.63, scene, false); box(.03, 1.2, .03, M.frame, CR.x + 1.05, 4.0, -3.63, scene, false);
sign('МАЛЫЙ ВЕРСТАК', 'ручное оружие: свободная сборка', 2.2, .32, SB.x, 4.1, SB.z - .62);
sign('СРЕДНИЙ ВЕРСТАК · СТАПЕЛЬ', 'корабельные орудия, модули стандарта', 2.4, .32, CR.x, 4.05, -3.6);

// ---------- bridge crane (таль) ----------
const crane = { hx: 9.5, hz: -1, hy: 4.6, load: null, anim: null, park: [9.8, 1.0] };
box(10.5, .25, .25, M.yellow, 6.5, 5.7, -7.4, scene, false); box(10.5, .25, .25, M.yellow, 6.5, 5.7, 4.2, scene, false);
const craneBridge = box(.3, .32, 11.8, M.yellow, 9.5, 5.55, -1.6); const craneTrolley = box(.6, .3, .5, M.black, 9.5, 5.3, -1);
const craneCable = cyl(.012, 1, M.black, 9.5, 5, -1, 'y', scene, 6); const craneHook = new T.Group(); scene.add(craneHook);
box(.22, .12, .1, M.yellow, 0, 0, 0, craneHook); cyl(.05, .02, M.frame, 0, -.1, 0, 'x', craneHook, 12, .05);
const craneLoad = new T.Group(); craneHook.add(craneLoad); craneLoad.position.y = -.2;
const pendant = cyl(.006, 1.8, M.black, 0, 0, 0, 'y', scene, 4); const pendantBox = box(.08, .16, .06, M.yellow, 0, 0, 0, scene, false);

// v4.3: the ship pult and its tablo moved into the test bay's control booth (03f-bay.js)

// ---------- bay door, space, the target hulk ----------
// v4.3: the gate into the test bay is armoured glass in a frame: the player watches the test through it; it rises for the
// transfer cart and for walking in, and is down whenever the gun fires (03f-bay.js, 05e-bay.js)
const GLASS_M = new T.MeshStandardMaterial({ color: 0xa9cbd8, roughness: .06, metalness: .1, transparent: true, opacity: .16, depthWrite: false });
const bayDoor = new T.Group(); bayDoor.position.set(12.05, 2.5, -.5); scene.add(bayDoor);
box(.04, 4.9, 6.9, GLASS_M, 0, 0, 0, bayDoor, false);
for (const z of [-3.45, 3.45]) box(.14, 5, .1, M.frame, 0, 0, z, bayDoor, false);
for (const y of [-2.45, 2.45]) box(.14, .1, 7, M.frame, 0, y, 0, bayDoor, false);
box(.16, .22, 7, M.yellow, 0, -2.28, 0, bayDoor, false);
const shieldMat = new T.MeshBasicMaterial({ color: 0x6db3c0, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
const bayShield = new T.Mesh(new T.PlaneGeometry(5.4, 4.4), shieldMat); bayShield.rotation.y = Math.PI / 2; bayShield.position.set(27.35, 2.5, -.5); scene.add(bayShield);
sign('СТВОР · ИСПЫТАНИЯ', 'стенд-гнездо, ворота-хронограф; цель: остов «Борей», 320 м', 3.0, .34, 11.95, 5.55, -.5, -Math.PI / 2);
{
  const n = TEST ? 10 : 2200, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = rand() * 2 - 1, a = rand() * 6.283, r = 1200; const s = Math.sqrt(1 - u * u); pos[i * 3] = Math.abs(Math.cos(a) * s * r) + 200; pos[i * 3 + 1] = u * r; pos[i * 3 + 2] = Math.sin(a) * s * r; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, fog: false })));
  const planet = new T.Mesh(new T.SphereGeometry(500, 48, 24), new T.MeshStandardMaterial({ color: 0x2b4a63, roughness: .9, fog: false, emissive: 0x0a1622, emissiveIntensity: .6 }));
  planet.position.set(1600, -700, 900); scene.add(planet);
}
const HULK = { x: 320, y: 1.3, z: -1 };
const hulk = new T.Group(); hulk.position.set(HULK.x, HULK.y, HULK.z); scene.add(hulk);
const hulkMat = std({ color: 0x59616b, roughness: .7, metalness: .6, fog: false }), hulkDark = std({ color: 0x2a2f36, roughness: .8, metalness: .4, fog: false });
const hulkFace = new T.Mesh(new T.BoxGeometry(2, 18, 46), hulkMat); hulk.add(hulkFace);
[[0, 9, 0, 6, 4, 30], [4, -6, 8, 8, 6, 14], [-2, 2, -18, 5, 10, 8], [3, -2, 20, 4, 8, 10]].forEach(([x, y, z, w, h, d]) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), hulkDark); m.position.set(x, y, z); hulk.add(m); });
const hulkSun = new T.DirectionalLight(0xfff2dc, 1.2); hulkSun.position.set(200, 300, -200); hulkSun.target = hulk; scene.add(hulkSun);
const hulkMarks = new T.Group(); hulk.add(hulkMarks);

// ---------- range ----------
const RG = { lineX: -13.6, z0: 1, z1: 5 };
box(58, .1, 6, M.floor, -41, -.05, 3); box(58, .2, 6, M.wallDark, -41, 3.3, 3, scene, false);
box(58, 3.3, .3, M.wall, -41, 1.65, -.15); box(58, 3.3, .3, M.wall, -41, 1.65, 6.15);
for (let x = -16; x > -70; x -= 4) { box(.12, 3.2, .1, M.frame, x, 1.6, .05, scene, false); box(.12, 3.2, .1, M.frame, x, 1.6, 5.95, scene, false); box(.4, .6, 6, M.wallDark, x, 3.0, 3, scene, false); }
const backstop = box(.6, 3.2, 6, std({ color: 0x5d4a36, roughness: 1 }), -70, 1.6, 3); // sand berm
box(.6, 1.05, 4, M.wood, -14.4, .53, 3); box(.66, .05, 4.06, M.black, -14.4, 1.07, 3, scene, false); // firing counter
box(2.4, 2.6, .08, M.paint, -13.2, 1.3, 1.0); box(2.4, 2.6, .08, M.paint, -13.2, 1.3, 5.0);
solid(-14.8, -14.1, 1, 5);
const rangeHit = [];
function plate(id, x, z, r, label) {
  cyl(.03, 1.3, M.frame, x + .06, .65, z, 'y'); const p = cyl(r, .03, std({ color: 0xd37a3a, metalness: .5, roughness: .5 }), x, 1.4, z, 'x', scene, 32);
  p.userData.target = id; rangeHit.push(p); const s = board(.6, .2, 512, signDraw(label)); s.position.set(x + .1, .3, z); s.rotation.y = Math.PI / 2;
  return p;
}
const plates = { p10: plate('p10', -23.6, 1.6, .15, '10 м'), p25: plate('p25', -38.6, 3.0, .2, '25 м · кучность'), p50: plate('p50', -63.6, 2.2, .3, '50 м') };
const steelWall = box(.04, 1.6, 1.2, M.plate, -28.6, 1.4, 4.5); steelWall.userData.target = 'wall'; rangeHit.push(steelWall);
box(.3, .8, 1.2, M.frame, -28.6, .4, 4.5); const sw = board(.9, .2, 512, signDraw('СТАЛЬ 40 мм', 'рейлган: только полный заряд')); sw.position.set(-28.55, 2.4, 4.5); sw.rotation.y = Math.PI / 2;
const witness = box(.01, 1.4, 1.0, std({ color: 0xc9c2b4, roughness: .8 }), -32, 1.4, 4.5); witness.userData.target = 'witness'; rangeHit.push(witness);
backstop.userData.target = 'backstop'; rangeHit.push(backstop);
// chronograph frame just downrange
const chrono = new T.Group(); chrono.position.set(-16.2, 0, 3); scene.add(chrono);
for (const z of [-1.3, 1.3]) cyl(.02, 1.6, M.frame, 0, .8, z, 'y', chrono); cyl(.015, 2.6, M.frame, 0, 1.6, 0, 'z', chrono); cyl(.015, 2.6, M.frame, -.4, 1.6, 0, 'z', chrono);
const chronoLed = box(.02, .06, .3, M.lampO, .02, 1.62, 0, chrono, false);
const rangeTablo = board(2.6, 1.0, 600, (g, w, h) => drawRangeTablo(g, w, h)); rangeTablo.position.set(-15.4, 2.65, 3); rangeTablo.rotation.y = Math.PI / 2;
sign('ОГНЕВОЙ РУБЕЖ', 'стрельба только отсюда', 2.2, .32, -11.98, 3.4, 3, Math.PI / 2);

// ---------- proof chamber and stamp press ----------
const PC = { x: -10.4, z: 7.3 };
// a hollow armoured box: the proof shot happens inside, a camera in the corner films it (critique ПВ-024 §4.3)
const pcSteel = std({ color: 0x3b444e, metalness: .7, roughness: .45 }), pcInner = std({ color: 0x5a6068, metalness: .3, roughness: .7 });
{ const cx = PC.x, cy = 1.15, cz = PC.z + .2, w = 1.8, h = 2.3, d = 1.6, t = .06;
  box(w, h, t, pcSteel, cx, cy, cz + d / 2 - t / 2); box(t, h, d, pcSteel, cx - w / 2 + t / 2, cy, cz); box(t, h, d, pcSteel, cx + w / 2 - t / 2, cy, cz);
  box(w, t, d, pcSteel, cx, h - t / 2, cz); box(w, t, d, pcSteel, cx, t / 2, cz);
  box(.3, h, t, pcSteel, cx - .75, cy, cz - d / 2 + t / 2); box(.3, h, t, pcSteel, cx + .75, cy, cz - d / 2 + t / 2); box(1.2, .6, t, pcSteel, cx, 2.0, cz - d / 2 + t / 2); box(1.2, .6, t, pcSteel, cx, .3, cz - d / 2 + t / 2);
  // inside: pale liner, a backstop with a bullet trap, a strip light under the ceiling
  box(w - .14, h - .14, .02, pcInner, cx, cy, cz + d / 2 - t - .01, scene, false); box(.9, .9, .12, M.black, cx, 1.25, cz + d / 2 - .16, scene, false);
  box(1.2, .03, .05, M.lampC, cx, h - .1, cz + .1, scene, false);
  box(.5, .08, .4, M.frame, cx, 1.1, PC.z - .1, scene, false); }
solid(PC.x - .95, PC.x + .95, PC.z - .7, PC.z + 1.1);
const pcDoor = box(1.2, 1.4, .06, M.frame, PC.x, 1.3, PC.z - .62); const pcWin = box(.5, .3, .02, M.glass, PC.x, 1.7, PC.z - .66, scene, false);
const pcMount = new T.Group(); pcMount.position.set(PC.x, 1.25, PC.z - .1); pcMount.rotation.y = Math.PI / 2; scene.add(pcMount);
// the chamber light lives inside and reaches no further than its walls; the shot itself flashes it up
const pcFlash = new T.PointLight(0xffe2c4, 2.2, 1.9, 2); pcFlash.position.set(PC.x - .4, 1.9, PC.z + .3); scene.add(pcFlash);
pickable(box(1.9, 2.3, 1.8, HIDE, PC.x, 1.15, PC.z + .1, scene, false), 'proof', 0);
// the control desk stands 2.5 m from the door behind a blast shield with a viewing slit (MIL-STD style test cell);
// the status lamp on the shield: green ready, red while the chamber is under pressure
const PCD = { x: PC.x + 1.95, z: PC.z - 2.25 };
const pcDesk = new T.Group(); pcDesk.position.set(PCD.x, 0, PCD.z); pcDesk.rotation.y = Math.atan2(PC.x - PCD.x, (PC.z - .62) - PCD.z); scene.add(pcDesk);
{ const g = pcDesk, z = .5, t = .14, sh = std({ color: 0x4a5058, metalness: .6, roughness: .5 });
  box(.4, 2.1, t, sh, -.5, 1.05, z, g); box(.4, 2.1, t, sh, .5, 1.05, z, g); box(.6, 1.42, t, sh, 0, .71, z, g); box(.6, .48, t, sh, 0, 1.86, z, g);
  box(.62, .22, .03, M.glass, 0, 1.53, z, g, false);
  for (const x of [-.3, .3]) box(.04, .22, t + .02, M.safeRed || M.red, x, 1.53, z, g, false);
  box(.9, .8, .45, sh, 0, .4, -.05, g); const top = box(.95, .04, .5, M.black, 0, .82, -.05, g); top.rotation.x = -.2; }
const proofBtn = cyl(.055, .05, M.red, 0, .87, -.02, 'y', pcDesk); pickable(proofBtn, 'proofbtn');
const pcDeskLamp = box(.12, .12, .05, M.lampO, .5, 1.53, .41, pcDesk, false);   // beside the slit, where the eye already is
solid(PCD.x - .9, PCD.x, PCD.z - .2, PCD.z + .9); solid(PCD.x - .1, PCD.x + .45, PCD.z - .55, PCD.z + .2);
{ const b = board(.62, .12, 512, signDraw('ПУЛЬТ ПРОБЫ')); b.position.set(0, 1.74, .43); b.rotation.y = Math.PI; pcDesk.add(b); }
sign('КАМЕРА ПРОБЫ', 'выстрел 125%: держит ли узел давление', 1.9, .32, PC.x, 2.6, PC.z - .63);
const SP = { x: -7.9, z: 7.8 };
box(.9, .9, .7, M.paint, SP.x, .45, SP.z); box(.2, 1.6, .5, M.paint, SP.x, 1.6, SP.z + .25); box(.9, .25, .6, M.paint, SP.x, 2.3, SP.z); solid(SP.x - .5, SP.x + .5, SP.z - .4, SP.z + .5);
const stampRam = box(.16, .4, .16, M.plate, SP.x, 1.85, SP.z - .05); box(.5, .05, .4, M.black, SP.x, .92, SP.z - .05, scene, false);
pickable(box(1, 2.5, .9, HIDE, SP.x, 1.25, SP.z, scene, false), 'stamp', 0);
sign('КЛЕЙМО СТ-К', 'после пробы: вещь стандарта', 1.6, .3, SP.x, 2.75, SP.z - .32);

// ---------- weapon rack (pyramid) and passport board ----------
const rackSlots = [];
const wr = new T.Group(); wr.position.set(-11.55, 0, -2.6); scene.add(wr); solid(-12, -11.1, -4.4, -.8);
box(.5, .12, 3.4, M.wood, 0, .5, 0, wr); box(.5, .1, 3.4, M.wood, 0, 1.9, 0, wr); box(.08, 2, 3.4, M.wood, -.2, 1.0, 0, wr);
for (let i = 0; i < 6; i++) {
  const z = -1.4 + i * .56; box(.3, .04, .08, M.frame, .05, 1.88, z, wr, false);
  const anchor = new T.Group(); anchor.position.set(.08, 1.1, z); anchor.rotation.set(Math.PI / 2, 0, 0); wr.add(anchor);
  pickable(box(.4, 1.5, .5, HIDE, .1, 1.2, z, wr, false), 'rack:' + i, 0); rackSlots.push(anchor);
}
sign('ПИРАМИДА', 'готовое оружие', 1.4, .28, -11.97, 2.45, -2.6, Math.PI / 2);
const passBoard = board(3.4, 1.8, 440, (g, w, h) => drawPassports(g, w, h)); passBoard.position.set(-11.96, 2.0, -6.4); passBoard.rotation.y = Math.PI / 2;
sign('ПАСПОРТА ВЕЩЕЙ', 'заявлено → измерено → проба → клеймо', 2.4, .3, -11.96, 3.15, -6.4, Math.PI / 2);

// ---------- the small bench as a half-console (ТЗ v4, раздел 4.1; решение Лёши 1) ----------
// One layout of zones for every tier, seen from the player: the model stand on the left wing, the vise on its swivel
// base and the socket grid in the middle, the parts rack stepped toward the player on the right wing, a beam with light
// and tools above, the variants drawer and a catch tray below, and a calm backdrop behind the work so the dark weapon
// reads against it. The tier (центр / фронтир, раздел 4.6) changes only the look and who holds the parts.
// Wings turn toward the player's place at the bench, the way a cockpit console wraps around the seat (Star Citizen
// pilot seats, ref. A1-5 Kim Boustead repair bay): from the bench camera they fill the sides of the frame.
const BENCH = { tier: 'center', g: null, stand: null, rack: null, grid: [], drawer: null, backdrop: null, standSlots: [], rows: [], built: {} };
const EYE = { x: -6.05, z: -.35 };   // where the player stands at the bench (the camera framing does not depend on it)
const BM = {
  // centre: graphite panels, light grey trim, cool light strips; orange stays only on things to touch
  center: {
    panel: std({ color: 0x272d35, roughness: .62, metalness: .45 }), trim: std({ color: 0x8c949c, roughness: .38, metalness: .8 }),
    top: std({ color: 0x343b44, roughness: .78, metalness: .25 }), dark: std({ color: 0x15191e, roughness: .7, metalness: .3 }),
    glow: new T.MeshBasicMaterial({ color: 0x8fd3e0 }), cap: std({ color: 0x4a525c, roughness: .35, metalness: .85 }),
    back: std({ color: 0x5f6873, roughness: .95, metalness: 0, emissive: 0x2a3340, emissiveIntensity: .55 }),
    // the stand's plate is backlit, a light box behind dark steel: every model reads as a silhouette (Tarkov weapon wall)
    standBack: std({ color: 0x77828d, roughness: .9, metalness: 0, emissive: 0x4a5866, emissiveIntensity: .8 }),
    peg: std({ color: 0x2a3038, roughness: .7, metalness: .3, map: null }),
  },
  // frontier: welded angle iron with old paint, a scarred steel top, plywood, a bare lamp; no light strips, no sockets
  frontier: {
    panel: std({ color: 0x4a4038, roughness: .85, metalness: .35 }), trim: std({ color: 0x6e5a46, roughness: .7, metalness: .6 }),
    top: std({ color: 0x5b5650, roughness: .62, metalness: .7, roughnessMap: null }), dark: std({ color: 0x2b2622, roughness: .9, metalness: .2 }),
    glow: std({ color: 0x3a332c, roughness: .9, metalness: .1 }), cap: std({ color: 0x5b5650, roughness: .6, metalness: .7 }),
    back: std({ color: 0x8b7a62, roughness: .95, metalness: 0, emissive: 0x2a2018, emissiveIntensity: .45 }),
    standBack: std({ color: 0x9a8668, roughness: .95, metalness: 0, emissive: 0x30241a, emissiveIntensity: .5 }),
    peg: std({ color: 0x6e5a46, roughness: .7, metalness: .6 }), weld: std({ color: 0x3e3631, roughness: .5, metalness: .8 }),
  },
};
// a pegboard texture: dark holes on a 25 mm grid
function pegMat(w, h) { const t = dataTex(64, 64, (x, y) => { const d = Math.hypot((x % 16) - 8, (y % 16) - 8); return d < 3 ? [14, 17, 20] : [52, 59, 68]; }, true); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / .1, h / .1); return std({ map: t, roughness: .8, metalness: .3 }); }
// elegant bodies (Alex, 18 Dec: «корпуса элегантнее»): a softly rounded box (radius 1.2 cm, bevelled, so the edge catches
// a highlight), a recessed seam a third of the way down, and a thin light line along the top front edge in the centre tier
const _rbCache = new Map();
function rbox(w, h, d, mat, x, y, z, parent, opt = {}) {
  const r = Math.min(opt.r || .012, w / 4, h / 4), key = [w, h, d, r].map(v => v.toFixed(3)).join(); let geo = _rbCache.get(key);
  if (!geo) { const sh = new T.Shape(), a = w / 2 - r, b = h / 2 - r; sh.moveTo(-a, -h / 2); sh.lineTo(a, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); sh.lineTo(w / 2, b); sh.quadraticCurveTo(w / 2, h / 2, a, h / 2); sh.lineTo(-a, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); sh.lineTo(-w / 2, -b); sh.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
    geo = new T.ExtrudeGeometry(sh, { depth: d - r * .8, bevelEnabled: true, bevelThickness: r * .4, bevelSize: r * .4, bevelSegments: 2, curveSegments: 4 }); geo.translate(0, 0, -(d - r * .8) / 2); geo.computeVertexNormals(); _rbCache.set(key, geo); }
  const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m);
  const B = BM[BENCH.tier] || BM.center;
  if (opt.seam !== false) { const sm = new T.Mesh(new T.BoxGeometry(w * .94, .003, .002), B.dark); sm.position.set(x, y + h * .18, z + d / 2 + .0005); parent.add(sm); }
  if (opt.glow && BENCH.tier === 'center') { const gl = new T.Mesh(new T.BoxGeometry(w * .9, .0025, .003), B.glow); gl.position.set(x, y + h / 2 - .006, z + d / 2 + .0008); parent.add(gl); }
  return m;
}
// a box in a parent, with the material of the tier
function bbox(w, h, d, mat, x, y, z, parent, shadow = true) { return box(w, h, d, mat, x, y, z, parent, shadow); }

// The stand: models hang in profile on pegs, one above another, each under its own light strip, a tag under it.
// The panel faces the player; slot 0 is the top one.
const STAND = { slots: 6, w: 1.34, y0: 1.95, dy: .185, x: -7.75, z: -1.38, yaw: .98 };   // v4.3: the wings stand .45 m further out, so a rifle turns clear
// The rack: rows are roles in install order, the first (frames) nearest the player and lowest, each next one a step
// back and up, a tray tilted toward the player (ПВ-027, «Геометрия многоуровневого верстака»; Treston bin rails).
const RACK_ROWS = [
  ['frame', 'Рамы', .23], ['barrel', 'Стволы', .062], ['action', 'Затворы', .06], ['feed', 'Подача', .07], ['power', 'Питание', .075],
  ['cool', 'Охлаждение', .08], ['logic', 'Логика', .06], ['optic', 'Оптика', .06], ['stock', 'Приклады', .1], ['muzzle', 'Дульные', .06], ['shroud', 'Кожухи', .07],
];
const RACK = { x: -4.47, z: -1.3, yaw: -.62, w: .9, rise: .04, y0: .96, tilt: .26, gap: .014 };
const STDCAB = { x: -3.57, z: -1.2, yaw: -1.0 };

function buildBench(tier) {
  const B = BM[tier] || BM.center, g = new T.Group(); g.name = 'bench-' + tier; scene.add(g); BENCH.g = g;
  // ---- the desk: a top, a slanted front fascia, a plinth; legs hidden behind the fascia ----
  // v4.3: 2.4 × 1.3 m (was 1.5 × 0.9): a 1.8 m rifle lies clear of the wings and turns a full circle on the vise
  const X0 = -7.25, X1 = -4.85, Z0 = -2.35, Z1 = -1.05, W = X1 - X0, CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2; BENCH.Z0 = Z0;
  bbox(W, .06, Z1 - Z0, B.top, CX, SB.y - .03, CZ, g);
  bbox(W + .02, .02, .03, B.trim, CX, SB.y - .005, Z1 + .005, g, false);   // front edge trim
  { const f = bbox(W, .36, .04, B.panel, CX, SB.y - .24, Z1 - .06, g); f.rotation.x = -.22; BENCH.apron = f; }
  rbox(W - .1, .52, .7, B.panel, CX, .26, CZ - .05, g, { glow: true });
  // the variants drawer under the desk front: a face, a handle, a cool strip; it slides out (stage 4)
  { const d = new T.Group(); d.position.set(CX + .35, .52, Z1 - .16); g.add(d); BENCH.drawer = d;
    bbox(.78, .16, .5, B.panel, 0, 0, -.25, d); bbox(.8, .17, .02, B.trim, 0, 0, .005, d); bbox(.22, .018, .03, B.dark, 0, .03, .025, d, false); bbox(.5, .006, .01, B.glow, 0, -.055, .017, d, false);
    pickable(bbox(.8, .18, .1, HIDE, 0, 0, 0, d, false), 'drawer', 1); }
  // the catch tray under the vise: a shallow lip tray, anything dropped lands here, not on the floor
  bbox(.5, .012, .3, B.dark, VISE.x, SB.y + .006, VISE.z + .08, g, false); for (const s of [-1, 1]) bbox(.5, .03, .01, B.trim, VISE.x, SB.y + .02, VISE.z + .08 + s * .15, g, false);
  // ---- the socket grid: 50 mm pitch, capped holes, behind and beside the vise (Siegmund D16 tables, ref. V5-1) ----
  BENCH.grid = []; if (tier !== 'center') { frontierClutter(g, B, X0, X1, Z0, Z1); } else { const capGeo = new T.CylinderGeometry(.011, .011, .004, 12), ringGeo = new T.CylinderGeometry(.015, .015, .002, 14);
  const cells = []; for (let x = X0 + .075; x < X1 - .05; x += .05) for (let z = Z0 + .06; z < Z1 - .08; z += .05) { if (Math.hypot(x - VISE.x, z - VISE.z) < .16) continue; cells.push([x, z]); }
  const caps = new T.InstancedMesh(capGeo, B.cap, cells.length), rings = new T.InstancedMesh(ringGeo, B.dark, cells.length), mm = new T.Matrix4();
  cells.forEach(([x, z], i) => { mm.makeTranslation(x, SB.y + .002, z); rings.setMatrixAt(i, mm); mm.makeTranslation(x, SB.y + .004, z); caps.setMatrixAt(i, mm); BENCH.grid.push({ x, z, i, used: false }); });
  caps.receiveShadow = true; rings.receiveShadow = true; g.add(rings); g.add(caps); BENCH.caps = caps; }
  // ---- the backdrop: a calm matte panel curving into the desk, lit softly, lighter than the dark steel in front of it ----
  { const bd = new T.Group(); g.add(bd); BENCH.backdrop = bd;
    bbox(W + .3, 1.12, .03, B.back, CX, SB.y + .56 + .06, Z0 - .01, bd, false);
    const cyc = new T.Mesh(new T.CylinderGeometry(.12, .12, W + .3, 16, 1, true, 0, Math.PI / 2), B.back); cyc.rotation.z = Math.PI / 2; cyc.rotation.y = 0; cyc.position.set(CX, SB.y + .12, Z0 + .11); cyc.material.side = T.DoubleSide; bd.add(cyc);
    for (const s of [-1, 1]) bbox(.03, 1.25, .06, B.trim, CX + s * (W / 2 + .15), SB.y + .62, Z0 - .02, bd); }
  // ---- the beam: light bar, a tool rail with tools hanging in their outlines ----
  { const y = 2.3, z = -2.0; bbox(4.2, .09, .14, B.panel, -6.0, y, z, g); if (tier === 'center') bbox(4.1, .012, .05, B.glow, -6.0, y - .05, z + .02, g, false);
    else { cyl(.004, .5, B.dark, VISE.x - .15, y - .25, z + .1, 'y', g, 6); cyl(.09, .07, B.panel, VISE.x - .15, y - .53, z + .1, 'y', g, 16, .05); bbox(.05, .03, .05, std({ color: 0xffe2b0, emissive: 0xffc070, emissiveIntensity: 1.6 }), VISE.x - .15, y - .575, z + .1, g, false); }
    for (const x of [-8.05, -3.95]) bbox(.06, y - .9, .06, B.trim, x, (y + .9) / 2, -2.3, g);
    bbox(2.2, .03, .02, B.trim, -6.0, y - .1, z + .08, g, false);
    const tool = (x, len, r, mat) => { cyl(.004, .05, B.trim, x, y - .13, z + .08, 'y', g, 6); cyl(r, len, mat, x, y - .16 - len / 2, z + .08, 'y', g, 10); };
    tool(-6.85, .16, .008, M.plate); tool(-6.75, .12, .011, B.dark); tool(-5.25, .2, .006, M.plate); tool(-5.15, .09, .013, M.yellow); }
  // ---- left wing: the model stand ----
  { const st = new T.Group(); st.position.set(STAND.x, 0, STAND.z); st.rotation.y = STAND.yaw; g.add(st); BENCH.stand = st;
    rbox(STAND.w + .06, .86, .5, B.panel, 0, .43, -.12, st, { glow: true }); rbox(STAND.w + .08, .03, .52, B.top, 0, .875, -.12, st, { r: .008, seam: false });
    bbox(STAND.w + .06, 1.24, .04, B.panel, 0, 1.5, -.36, st); bbox(STAND.w - .02, 1.16, .01, B.standBack, 0, 1.5, -.335, st, false);
    for (const s of [-1, 1]) bbox(.04, 1.26, .06, B.trim, s * (STAND.w / 2 + .03), 1.5, -.32, st);
    BENCH.standSlots = [];
    for (let i = 0; i < STAND.slots; i++) {
      const y = STAND.y0 - i * STAND.dy, a = new T.Group(); a.position.set(0, y - .045, -.27); st.add(a);
      bbox(STAND.w - .04, .004, .012, B.glow, 0, y + .06, -.315, st, false);     // its own light strip over each model
      for (const x of [-.32, .32]) bbox(.012, .012, .05, B.trim, x, y - .075, -.29, st, false);   // two pegs
      BENCH.standSlots.push({ i, anchor: a, item: null, tag: null, y });
    }
    // the stand's own button: «Разобрать» lays the model in the vise apart onto the rack (path 2, centre)
    const btn = cyl(.03, .02, std({ color: 0xF08A4B, emissive: 0xF08A4B, emissiveIntensity: .35, roughness: .4 }), .5, .9, .08, 'y', st); pickable(btn, 'strip_model', 2); BENCH.stripBtn = btn;
    const lab = board(.26, .05, 512, signDraw('РАЗОБРАТЬ', null, '#e9e4d8', '#15191e', '#F08A4B'), st); lab.position.set(.3, .892, .08); lab.rotation.x = -Math.PI / 2;
  }
  // ---- right wing: the parts rack, rows stepped toward the player ----
  { const rk = new T.Group(); rk.position.set(RACK.x, 0, RACK.z); rk.rotation.y = RACK.yaw; g.add(rk); BENCH.rack = rk;
    let z = .42; const rows = []; BENCH.rows = rows;
    RACK_ROWS.forEach(([role, name, d], i) => {
      const y = RACK.y0 + i * RACK.rise, zc = z - d / 2, row = new T.Group(); row.position.set(0, y, zc); row.rotation.x = RACK.tilt * (i ? .6 : .3); rk.add(row);
      bbox(RACK.w, .012, d - .006, i % 2 ? B.top : B.panel, 0, -.006, 0, row);
      bbox(RACK.w, .022, .006, B.trim, 0, .005, d / 2 - .003, row, false);          // the front lip the parts lean on
      const strip = bbox(RACK.w * .98, .003, .004, B.glow, 0, .017, d / 2 - .001, row, false); strip.material = strip.material.clone(); strip.material.color.setHex(0x3c5a63);
      const tag = board(.12, .024, 900, signDraw(name, null, '#e9e4d8', '#15191e', '#8fd3e0'), row); tag.position.set(-RACK.w / 2 + .064, -.008, d / 2 + .0035);
      // the riser down to the next lower row
      bbox(RACK.w, RACK.rise + .02, .01, B.dark, 0, -(RACK.rise + .02) / 2 - .01, -d / 2, row);
      rows.push({ role, name, i, d, g: row, strip, tag, items: [] });
      z -= d + RACK.gap;   // a clear strip between rows: two parts in neighbouring rows never come closer than a centimetre
    });
    rbox(RACK.w + .04, RACK.y0 - .02, .42 - z, B.panel, 0, (RACK.y0 - .02) / 2, (z + .42) / 2, rk, { glow: true });   // the cabinet under the rows
    // a pegboard behind the top row, 25 mm pitch (ПВ-027 «щит-тень»): cable spools, a meter, the tools in outline
    { const top = RACK.y0 + RACK_ROWS.length * RACK.rise, h = 2.0 - top, pz = z - .02;
      bbox(RACK.w + .04, h, .02, B.panel, 0, top + h / 2, pz, rk); const pb = bbox(RACK.w - .04, h - .06, .004, pegMat(RACK.w - .04, h - .06), 0, top + h / 2, pz + .012, rk, false);
      // the «Цепи» screen takes the left of the board (05d-mfd.js); the cable spools stand in a column on the right, each
      // with its word: the legend of the cable colours the player wires with (v4.1: no screen that means nothing)
      BENCH.pegZ = pz; bbox(.63, .44, .025, B.dark, -.13, top + h * .5, pz + .004, rk);
      [['power', 'ПИТАНИЕ'], ['signal', 'СИГНАЛ'], ['heat', 'ТЕПЛО']].forEach(([k, word], i) => { const c = LINKS[k].col, y = top + h * (.78 - i * .25); cyl(.036, .045, std({ color: c, roughness: .5, metalness: .1 }), .3, y, pz + .04, 'z', rk, 18); cyl(.01, .06, B.trim, .3, y, pz + .03, 'z', rk, 8);
        const t = board(.14, .03, 900, signDraw(word, null, '#e9e4d8', '#15191e', LINKS[k].css), rk); t.position.set(.3, y - .055, pz + .015); });
    }
    for (const s of [-1, 1]) bbox(.02, .44, .42 - z, B.trim, s * (RACK.w / 2 + .012), RACK.y0 + .2, (z + .42) / 2, rk);
  }
  // ---- beyond the rack: a cabinet of standard modules within reach (ПВ-027: the shelf 6,5 m away moves to the bench's
  // right end; the shop's own shelf stays). It closes the right side of the frame the way the stand closes the left.
  { const cb = new T.Group(); cb.position.set(STDCAB.x, 0, STDCAB.z); cb.rotation.y = STDCAB.yaw; g.add(cb); BENCH.stdCab = cb;
    rbox(.74, 2.04, .42, B.panel, 0, 1.02, -.21, cb, { r: .02, glow: true }); bbox(.7, 1.96, .01, B.standBack, 0, 1.04, -.405, cb, false);
    for (const s of [-1, 1]) bbox(.03, 2.06, .44, B.trim, s * .37, 1.03, -.2, cb);
    BENCH.stdSlots = [];
    STD_HAND.forEach((sid, i) => { const y = 1.78 - Math.floor(i / 2) * .3, x = (i % 2 ? .17 : -.17); bbox(.32, .012, .3, B.top, x, y - .012, -.15, cb); bbox(.3, .003, .006, B.glow, x, y - .004, .005, cb, false);
      const tag = board(.28, .04, 900, signDraw(STD[sid].name.replace(/^.*?(СТ-\S+)/, '$1'), null, '#e9e4d8', '#15191e', '#9bb85a'), cb); tag.position.set(x, y - .04, .006);
      BENCH.stdSlots.push({ sid, x, y }); pickable(bbox(.32, .26, .3, HIDE, x, y + .12, -.12, cb, false), 'shelf:' + sid, 1); });
    const t = board(.6, .07, 900, signDraw('СТАНДАРТ', 'модули Q500, на защёлке', '#e9e4d8', '#15191e', '#9bb85a'), cb); t.position.set(0, 1.97, .006); }
  // colliders: the player does not walk through the wings
  solid(-8.45, -7.25, -2.1, -1.0); solid(-4.85, -3.85, -1.95, -.85); solid(-3.85, -3.25, -1.55, -.8); solid(-7.25, -4.85, -2.4, -1.05);
  return g;
}
// the frontier bench's own things: a rubber pad by the vise where parts wait, C-clamps, rags, a can of bolts, weld beads
function frontierClutter(g, B, X0, X1, Z0, Z1) {
  bbox(X1 - X0 - .04, .004, Z1 - Z0 - .06, B.top, (X0 + X1) / 2, SB.y + .002, (Z0 + Z1) / 2, g, false);
  BENCH.pad = { x: VISE.x - .05, z: VISE.z + .28 }; bbox(.9, .008, .2, M.rubber, VISE.x - .05, SB.y + .006, VISE.z + .28, g, false);
  for (const [x, z] of [[X0 + .15, Z0 + .12], [X1 - .2, Z0 + .1]]) { bbox(.07, .09, .02, B.trim, x, SB.y + .05, z, g); bbox(.012, .1, .012, B.dark, x + .03, SB.y + .07, z, g); }   // C-clamps
  bbox(.16, .02, .12, std({ color: 0x7a2e22, roughness: 1 }), X1 - .3, SB.y + .01, Z1 - .2, g, false);   // a rag
  cyl(.04, .09, B.trim, X0 + .35, SB.y + .045, Z0 + .14, 'y', g, 12);   // a can of bolts
  for (const x of [X0, X1]) for (const z of [Z0, Z1]) bbox(.03, .03, .03, B.weld, x, SB.y - .04, z, g, false);   // weld beads at the corners
}
buildBench('center');
// the stand's slot anchors in world space (the model hangs muzzle-left in profile, like v3's pyramid hangs it upright)
function standPos(i) { const s = BENCH.standSlots[i]; s.anchor.updateMatrixWorld(true); return s.anchor.getWorldPosition(new T.Vector3()); }
// the rack row's local frame: a part lies along the row (local x), its thin side up, centred at local z = 0
function rackRow(role) { return BENCH.rows.find(r => r.role === role) || BENCH.rows[BENCH.rows.length - 1]; }
// points that the bench camera keeps in the frame besides the weapon: the inner part of the stand, the whole rack
function benchFramePts() {
  const out = [], v = new T.Vector3();
  if (BENCH.stand) { BENCH.stand.updateMatrixWorld(true); for (const x of [STAND.w / 2 - .02, STAND.w * .12]) for (const y of [.95, STAND.y0 + .08]) out.push(BENCH.stand.localToWorld(v.set(x, y, -.3)).clone()); }
  if (BENCH.rack) { BENCH.rack.updateMatrixWorld(true); const zf = .42, zb = .42 - RACK_ROWS.reduce((a, r) => a + r[2] + RACK.gap, 0); for (const x of [-RACK.w / 2, RACK.w / 2]) for (const [y, z] of [[RACK.y0, zf], [RACK.y0 + RACK_ROWS.length * RACK.rise + .03, zb]]) out.push(BENCH.rack.localToWorld(v.set(x, y, z)).clone()); }
  return out;
}

// ---------- look (ПВ-023): Birren calm background, ISO 3864 safety colours only where they mean something,
// a warm work light with a cool fill and a rim, functional markings, data plates, proof marks, exploded view ----------
const LOOK = { explode: 0, xT: 0, motes: null, moteV: null, shafts: [], proofLamp: null, sodium: [] };

// hazard stripes: yellow and black at 45°, a stripe about as wide as the edge it marks
const hazardTex = dataTex(64, 64, (x, y) => (Math.floor((x + y) / 16) % 2 ? [0x2b, 0x2b, 0x2c] : [0xf9, 0xa9, 0x00]), true);
function hazardMat(rx, ry) { const t = hazardTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return std({ map: t, roughness: .6, metalness: .1 }); }
function hazardStrip(len, x, z, alongX, wid = .12) { const m = hazardMat(Math.max(1, Math.round(len / wid / 2)), 1); const b = box(alongX ? len : wid, .007, alongX ? wid : len, m, x, .006, z, scene, false); if (!alongX && m.map) { m.map.repeat.set(1, Math.max(1, Math.round(len / wid / 2))); } return b; }

// a stencil: plain capitals on a field, the way hardware is marked (no decoration)
function stencil(text, w, h, fg = '#2b2b2c', bg = '#f9a900', parent = scene) {
  return board(w, h, 512, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.font = `700 ${H * .62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * .54); }, parent);
}
// a cluster of small grey panels on a third of a surface, the rest left calm
function greebles(parent, x, y, z, w, h, n, seedK, face = 'z') {
  let k = seedK; const r = () => ((k = (k * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const gw = w * (.12 + r() * .3), gh = h * (.1 + r() * .35), d = .008 + r() * .018, px = x + (r() - .5) * (w - gw), py = y + (r() - .5) * (h - gh);
    const mat = r() < .15 ? M.black : r() < .3 ? M.frame : M.paint;
    if (face === 'z') box(gw, gh, d, mat, px, py, z + d / 2, parent, false); else box(d, gh, gw, mat, z + d / 2, py, px, parent, false);
  }
}

// ---------- room: lower band of the walls darker (Birren: light above eye level, darker band below) ----------
box(24, 1.2, .04, M.wallLow, 0, .6, -8.99, scene, false); box(24, 1.2, .04, M.wallLow, 0, .6, 8.99, scene, false);
box(.04, 1.2, 10, M.wallLow, -11.99, .6, -4, scene, false); box(.04, 1.2, 4, M.wallLow, -11.99, .6, 7, scene, false);
box(.04, 1.2, 5, M.wallLow, 11.99, .6, -6.5, scene, false); box(.04, 1.2, 6, M.wallLow, 11.99, .6, 6, scene, false);

// ---------- crane: trolley orange (moving danger), hook block striped, capacity stencilled on the bridge ----------
craneTrolley.material = M.orange;
craneHook.children[0].material = hazardMat(2, 1);
{ const cap = stencil('5 Т', .5, .24, '#2b2b2c', '#f9a900', craneBridge); cap.position.set(-.16, 0, 1.5); cap.rotation.y = -Math.PI / 2;
  const cap2 = stencil('5 Т', .5, .24, '#2b2b2c', '#f9a900', craneBridge); cap2.position.set(-.16, 0, -3.5); cap2.rotation.y = -Math.PI / 2; }
hazardStrip(7, 11.7, -.5, false, .16); // threshold of the bay door

// ---------- proof chamber: red frame, bolted face, relief louvres, status lamp ----------
{
  const z = PC.z - .64;
  box(1.36, .07, .05, M.safeRed, PC.x, 2.03, z, scene, false); box(1.36, .07, .05, M.safeRed, PC.x, .57, z, scene, false);
  box(.07, 1.5, .05, M.safeRed, PC.x - .65, 1.3, z, scene, false); box(.07, 1.5, .05, M.safeRed, PC.x + .65, 1.3, z, scene, false);
  for (let i = 0; i < 6; i++) for (const y of [.3, 2.18]) cyl(.018, .02, M.frame, PC.x - .75 + i * .3, y, z - .005, 'z', scene, 8);
  for (let i = 0; i < 4; i++) box(1.4, .035, .14, M.black, PC.x, 2.24 + i * .02, PC.z + .2 - .45 + i * .3, scene, false); // relief louvres on top
  LOOK.proofLamp = box(.09, .09, .05, matFor('lamp'), PC.x + .78, 2.12, z - .01, scene, false);
  const d = stencil('ОПАСНО · ДАВЛЕНИЕ', .9, .13, '#ececE7', '#9b2423'); d.position.set(PC.x, 1.92, z - .035);
  hazardStrip(1.5, PC.x, PC.z - .82, true, .12);
}
const lampReady = new T.MeshBasicMaterial({ color: 0x237f52 }), lampBusy = new T.MeshBasicMaterial({ color: 0x9b2423 });
function lookProofLamp(busy) { if (LOOK.proofLamp) LOOK.proofLamp.material = busy ? lampBusy : lampReady; pcDeskLamp.material = busy ? lampBusy : lampReady; }
lookProofLamp(false);

// ---------- stamp press: orange ram, light curtain, two-hand buttons, a striped floor zone ----------
stampRam.material = M.orange;
{
  const curtainMat = std({ color: 0x2b2b2c, roughness: .6, metalness: .3 }), diode = std({ color: 0x9b2423, emissive: 0xff2a20, emissiveIntensity: 1.2 });
  for (const dx of [-.42, .42]) { box(.04, 1.1, .04, curtainMat, SP.x + dx, 1.5, SP.z - .38, scene, false); for (let i = 0; i < 8; i++) box(.012, .012, .01, diode, SP.x + dx + (dx < 0 ? .022 : -.022), 1.05 + i * .12, SP.z - .38, scene, false); }
  for (const dx of [-.62, .62]) { box(.08, .85, .08, M.frame, SP.x + dx, .43, SP.z - .55, scene, false); cyl(.045, .04, M.red, SP.x + dx, .88, SP.z - .55, 'y', scene, 16); }
  hazardStrip(1.5, SP.x, SP.z - .72, true, .12); hazardStrip(1.2, SP.x - .76, SP.z - .1, false, .12); hazardStrip(1.2, SP.x + .76, SP.z - .1, false, .12);
}

// ---------- machines: a cluster of panels, a high-voltage tag on the winders ----------
for (const id in machines) {
  const m = machines[id], big = id.endsWith('_b');
  greebles(m.g, big ? -.5 : -.35, big ? .45 : .55, big ? .45 : .38, big ? .8 : .5, .35, 7, id.length * 977 + (big ? 3 : 1));
  if (m.kind === 'wind') { const t = stencil('ВЫСОКОЕ НАПРЯЖЕНИЕ', big ? .9 : .6, big ? .12 : .09); t.position.set(big ? .5 : .32, big ? .55 : .62, big ? .56 : .39); m.g.add(t); }
  if (big) { const t = stencil('ТОЧКА СТРОПОВКИ', .7, .1); t.position.set(-.6, .82, .46); m.g.add(t); }
}

// ---------- range: dark absorbing baffles, lane number, light only on the line and the targets ----------
{
  const baf = M.baffle;
  for (let x = -18; x > -68; x -= 4) { box(.5, 2.4, .12, baf, x, 1.3, .2, scene, false); box(.5, 2.4, .12, baf, x, 1.3, 5.8, scene, false); }
  const lane = board(.9, .9, 256, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#ecece7'; g.font = `700 ${H * .8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', W / 2, H / 2); });
  lane.material.transparent = true; lane.rotation.x = -Math.PI / 2; lane.rotation.z = Math.PI / 2; lane.position.set(-15.6, .012, 3);
}

// ---------- light: bench key 5000 K with a cool fill and a warm rim; sodium practicals at the bay door; visible shafts ----------
{
  const fill = new T.PointLight(0x9db8d9, 2.2, 6, 2); fill.position.set(SB.x + 1.6, 2.2, SB.z + 1.8); scene.add(fill);
  const rim = new T.SpotLight(0xffb46b, 9, 6, .5, .7, 1.6); rim.position.set(SB.x - .4, 1.7, SB.z - 1.3); rim.target.position.set(VISE.x, VISE.y, VISE.z); scene.add(rim); scene.add(rim.target);
  const rim2 = new T.SpotLight(0xffb46b, 18, 10, .55, .7, 1.6); rim2.position.set(CR.x + 2.6, 3.2, CR.z - 2.6); rim2.target.position.set(CR.x, 1.4, CR.z); scene.add(rim2); scene.add(rim2.target);
  for (const z of [-4.2, 3.2]) {
    const l = new T.PointLight(0xff9e3d, 5, 9, 1.8); l.position.set(11.6, 4.4, z); scene.add(l); LOOK.sodium.push(l);
    box(.12, .18, .36, M.frame, 11.9, 4.4, z, scene, false); box(.04, .1, .3, M.lampO, 11.83, 4.4, z, scene, false);
  }
  // fake volumetric shafts: additive cones that the fog would light up
  const shaftMat = new T.MeshBasicMaterial({ color: 0xffe9d6, transparent: true, opacity: .045, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const cone = (top, r, h, x, y, z, col) => { const g = new T.CylinderGeometry(top, r, h, 24, 1, true); const m = new T.Mesh(g, col ? shaftMat.clone() : shaftMat); if (col) m.material.color.setHex(col); m.position.set(x, y, z); scene.add(m); LOOK.shafts.push(m); return m; };
  cone(.1, .62, 1.9, SB.x - .38, SB.y + .7 - .95 + .05, SB.z - .2);
  cone(.3, 1.9, 4.6, CR.x, 5.6 - 2.3, CR.z + .5, 0xd8e8ff);
  cone(.25, 1.4, 3.8, -9.5, 4.4 - 1.9, 6.2, 0xfff0dc);
  // dust in the bench light
  const n = TEST ? 4 : 140, pos = new Float32Array(n * 3); LOOK.moteV = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * .5; pos[i * 3] = SB.x - .38 + Math.cos(a) * r; pos[i * 3 + 1] = SB.y + .1 + rand() * 1.4; pos[i * 3 + 2] = SB.z - .2 + Math.sin(a) * r; LOOK.moteV[i] = .02 + rand() * .05; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
  LOOK.motes = new T.Points(g, new T.PointsMaterial({ color: 0xffe9d6, size: .009, map: spriteTex, alphaTest: .04, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false }));
  scene.add(LOOK.motes);
}

// ---------- data plate (MFR, P/N, S/N, a Data Matrix square) and the proof mark on the housing ----------
function drawDataPlate(g, W, H, it) {
  g.fillStyle = '#c9ccc8'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6b7175'; g.lineWidth = H * .04; g.strokeRect(H * .03, H * .03, W - H * .06, H - H * .06);
  g.fillStyle = '#2b2b2c'; g.textBaseline = 'top'; g.font = `700 ${H * .16}px ${FONT}`; g.fillText('MFR  КАСКАД-4 · ЦЕХ 2', H * .1, H * .1);
  g.font = `600 ${H * .14}px ${MONO}`; g.fillText('P/N  ' + (it.name || '').toUpperCase().slice(0, 22), H * .1, H * .36); g.fillText(`S/N  ${it.serial || 'БЕЗ НОМЕРА'} · РЕД ${it.rev}`, H * .1, H * .58);
  g.fillText(`${fmt(it.kg || 0, 2)} КГ`, H * .1, H * .78);
  // a 10×10 matrix from the serial: an L-finder on two sides, cells from a hash
  const s = H * .74 / 10, ox = W - H * .86, oy = H * .13; let k = it.no * 2654435761 >>> 0;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { k = (k * 1664525 + 1013904223) >>> 0; const on = x === 0 || y === 9 || (y === 0 && x % 2 === 0) || (x === 9 && y % 2 === 1) || (x > 0 && y < 9 && k % 2); if (on) g.fillRect(ox + x * s, oy + y * s, s, s); }
}
function drawProofMark(g, W, H, it) {
  g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(26,28,30,.92)'; g.fillStyle = 'rgba(26,28,30,.92)'; g.lineWidth = H * .07;
  g.beginPath(); g.ellipse(W / 2, H / 2, W / 2 - H * .06, H / 2 - H * .06, 0, 0, 6.283); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${H * .3}px ${MONO}`; g.fillText('СТ-К ◆ +25%', W / 2, H * .38); g.font = `600 ${H * .24}px ${MONO}`; g.fillText(`№${pad(it.no)} · 26`, W / 2, H * .7);
}
function housingSide(w) { const H = housingDef(w.scale, w.housing.p.size); return H.dims; }
function putPlate(it) {
  const w = it.w; if (!w || !w.housing) return; const mesh = w.housing.mesh, [dw, dh, dl] = housingSide(w);
  if (mesh.userData.plate) { mesh.remove(mesh.userData.plate); mesh.userData.plate = null; }
  const pw = Math.min(dl * .36, w.scale === 'hand' ? .06 : .5), ph = Math.min(pw * .42, dh * .55);
  const p = board(pw, ph, w.scale === 'hand' ? 4200 : 900, (g, W, H) => drawDataPlate(g, W, H, it), mesh); boards.splice(boards.indexOf(p), 1);
  p.position.set(-dw / 2 - .0006, dh * .08, dl * .22); p.rotation.y = -Math.PI / 2; p.userData.redraw(); mesh.userData.plate = p;
}
function putProofMark(it) {
  const w = it.w; if (!w || !w.housing) return; const mesh = w.housing.mesh, [dw, dh, dl] = housingSide(w);
  if (mesh.userData.mark) mesh.remove(mesh.userData.mark);
  const pw = Math.min(dl * .2, w.scale === 'hand' ? .034 : .3), ph = pw * .5;
  const p = board(pw, ph, w.scale === 'hand' ? 6000 : 1100, (g, W, H) => drawProofMark(g, W, H, it), mesh); boards.splice(boards.indexOf(p), 1);
  p.material.transparent = true; p.position.set(-dw / 2 - .0007, dh * .1, -dl * .2); p.rotation.y = -Math.PI / 2; p.scale.setScalar(.2); p.userData.redraw(); mesh.userData.mark = p;
  LOOK.markAnim = { p, t: 0 };
}

// ---------- gauss: coils light one after another, rear to front ----------
function coilRipple(it) {
  const pt = Object.values(it.w.parts).find(p => p.type === 'coil'); if (!pt) return;
  const rings = []; pt.mesh.traverse(x => { if (x.isMesh && x.geometry.type === 'TorusGeometry') rings.push(x); });
  rings.sort((a, b) => b.position.z - a.position.z);
  rings.forEach((r, i) => {
    if (!r.userData.own) { r.material = r.material.clone(); r.userData.own = 1; }
    after(i * .018, () => { r.material.emissive.setHex(0x8fd3ff); r.material.emissiveIntensity = 2.6; after(.09, () => { r.material.emissiveIntensity = 0; }); });
  });
}
// rails: the gap between the rails glows violet as the capacitor charges
function railGap(it, c) { const pt = it.w.parts.barrel; if (!pt || pt.type !== 'rails') return; pt.mesh.traverse(x => { if (x.userData.gap) x.material.opacity = c * .9; }); }

// ---------- exploded view on the bench: parts move out along their sockets ----------
function toggleExplode() { LOOK.explode = LOOK.explode ? 0 : 1; BV.hy = 0; BV.hp = 0; sfx('detent'); flag('explode'); explodeArms(LOOK.explode); say(LOOK.explode ? 'Разнесённый вид: детали разошлись по осям гнёзд. V — собрать.' : 'Собрано.'); mark('bench'); }
function lookTick(dt) {
  const tgt = S.mode ? LOOK.explode : 0, was = LOOK.xT;
  LOOK.xT += clamp(tgt - LOOK.xT, -dt * 3, dt * 3);
  if (LOOK.xT !== was || LOOK.xT > 0) for (const sc of ['hand', 'ship']) {
    const w = S.wpn[sc]; if (!w.housing || w.anim.length) continue; const u = U(sc), k = ease(LOOK.xT);
    let n = 0;
    if (explodeLayout(w) !== false && w._xoKey !== w._liftKey) { w._liftKey = w._xoKey; if (w._gy0 === undefined) w._gy0 = w.group.position.y; w.group.position.y = w._gy0; w.group.updateMatrixWorld(true); w._lift = explodeLift(w); }
    if (w._gy0 !== undefined) { w.group.position.y = w._gy0 + k * (w._lift || 0); w.group.updateMatrixWorld(true); if (k === 0) { w._gy0 = undefined; w._liftKey = null; } }
    for (const sock in w.parts) { const pt = w.parts[sock], s = socketPos(w, sock); if (!s) continue; n++; const o0 = seatOff(pt) * u, o = k * (pt._xo || 0), d = pt._xd || new T.Vector3(s[3], s[4], s[5]); pt.mesh.position.set(s[0] + s[3] * o0 + d.x * o, s[1] + s[4] * o0 + d.y * o, s[2] + s[5] * o0 + d.z * o); explodeTag(pt, n, k); }
    if (k >= .35) explodeTagsPlace(w);
    if (LOOK.xT !== was) rebuildCables(w);
  }
  { const k = ease(S.mode === 'hand' ? LOOK.xT : 0); for (const [m, x0] of lampSet) m.position.x = x0 - k * 1.3; }   // the bench lamp slides along the bench out of the frame: its pole crossed the barrel and its head sat dark behind the top parts
  if (LOOK.markAnim) { const a = LOOK.markAnim; a.t += dt; a.p.scale.setScalar(Math.min(1, .2 + a.t * 8)); if (a.t > .2) LOOK.markAnim = null; }
  if (LOOK.motes && !TEST) { const p = LOOK.motes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + LOOK.moteV[i] * dt; if (y > SB.y + 1.5) y = SB.y + .1; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(S.clock * .7 + i) * .0006); } p.needsUpdate = true; }
  if (LOOK.shafts[0]) LOOK.shafts[0].visible = !S.mode;   // the bench light cone washed the whole bench view from inside (critique §4.5)
  for (const l of LOOK.sodium) l.intensity = 5 + Math.sin(S.clock * 50 + l.position.z) * .08;
}
// Exploded view, critique ПВ-024 §4.7 as the second acceptance read it: the gap between neighbouring parts is at least
// the width (thinnest side) of the smaller of the two, and the housing takes part in the layout. A part is not pushed by
// its own size: the spread stays compact and the camera can come close (ref. Teardown/Gunsmith exploded views).
// Parts go out along their socket axes in install order; each stops at the first offset where it keeps that gap
// from the housing and from every part already placed.
const _eb = new T.Box3(), _ev = new T.Vector3();
function partExtent(pt, s) {
  if (!pt._ext) { _eb.makeEmpty(); pt.mesh.updateMatrixWorld(true); const inv = pt.mesh.matrixWorld.clone().invert(); pt.mesh.traverse(o => { if (o.isMesh && o.geometry && !o.userData.tag) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv); _eb.union(b); } }); pt._ext = _eb.isEmpty() ? new T.Vector3(.02, .02, .02) : _eb.getSize(new T.Vector3()); }
  const e = pt._ext; return Math.abs(s[3]) * e.x + Math.abs(s[4]) * e.y + Math.abs(s[5]) * e.z;
}
const _xb = new T.Box3(), _xq = new T.Box3();
function partBox(pt, out) { out.makeEmpty(); pt.mesh.updateMatrixWorld(true); pt.mesh.traverse(o => { if (o.isMesh && o.geometry && o.visible !== false && !o.userData.tag && !(o.userData && o.userData.ring)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); _xq.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); out.union(_xq); } }); return out; }
const thin = b => { const v = b.getSize(_ev); return Math.min(v.x, v.y, v.z); };
const vol = b => { const v = b.getSize(_ev); return v.x * v.y * v.z; };
// the width that sets the gap: the thin side of the smaller of the two parts (a magazine against the housing: the magazine's)
const gapNeed = (a, b) => thin(vol(a) <= vol(b) ? a : b);
// the clear distance between two boxes: the largest separation along any axis (0 if they touch or overlap)
const boxGap = (a, b) => Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y, a.min.z - b.max.z, b.min.z - a.max.z);
// the gap the eye sees in the side view: only the frame plane (world x and y) counts, a part moved toward the camera stays on top of its neighbour
const planeGap = (a, b) => Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y);
// the way a part moves out, in the weapon's own frame: its socket axis, unless that axis points at the camera (world z);
// then it moves up or down in the frame plane, away from the housing's middle (third acceptance, item 7)
const _xdirQ = new T.Quaternion();
function explodeDir(w, s, pt) {
  const d = new T.Vector3(s[3], s[4], s[5]).normalize(); (pt.mesh.parent || w.group).getWorldQuaternion(_xdirQ); const dw = d.clone().applyQuaternion(_xdirQ);
  if (Math.abs(dw.z) < .6) return d;
  const hb = partBox(w.housing, new T.Box3()), pb = partBox(pt, new T.Box3()), up = (pb.min.y + pb.max.y) >= (hb.min.y + hb.max.y) - .001;
  return new T.Vector3(0, up ? 1 : -1, 0).applyQuaternion(_xdirQ.invert()).normalize();
}
function explodeLayout(w) {
  const key = w.housing.uid + ':' + Object.keys(w.parts).map(k => k + w.parts[k].uid).join(',');
  if (w._xoKey === key) return; w._xoKey = key;
  const u = U(w.scale || 'hand'), save = [];
  for (const sock in w.parts) { const pt = w.parts[sock]; save.push([pt, pt.mesh.position.clone()]); }
  const placed = [partBox(w.housing, new T.Box3())];   // the housing stays where it is and counts as a neighbour
  for (const sock in w.parts) {
    const pt = w.parts[sock], s = socketPos(w, sock); if (!s) { pt._xo = 0; continue; }
    const p0 = new T.Vector3(s[0], s[1], s[2]); pt.mesh.position.copy(p0); const d = pt._xd = explodeDir(w, s, pt);
    let o = 0; const b = new T.Box3();
    for (let it = 0; it < 120; it++) {
      pt.mesh.position.set(p0.x + d.x * o, p0.y + d.y * o, p0.z + d.z * o); partBox(pt, b);
      let need = 0; for (const q of placed) { const g = gapNeed(b, q) * 1.4; need = Math.max(need, g - planeGap(b, q)); }
      if (need <= 0) break; o += Math.max(.002 * u, need * .6);
    }
    pt._xo = o; placed.push(b.clone());
  }
  for (const [pt, p] of save) { pt.mesh.position.copy(p); pt.mesh.updateMatrixWorld(true); }
}
// for the test: the clear gap between every pair (housing included) against the smaller part's width, in millimetres
function explodeReport(w) {
  const bx = [['housing', partBox(w.housing, new T.Box3())]];
  for (const sock in w.parts) bx.push([sock, partBox(w.parts[sock], new T.Box3())]);
  const pairs = [];
  for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i][1], b = bx[j][1], g = planeGap(a, b), t = gapNeed(a, b); pairs.push({ a: bx[i][0], b: bx[j][0], gapMm: +(g * 1000).toFixed(1), widthMm: +(t * 1000).toFixed(1), ratio: +(g / (t + 1e-9)).toFixed(2) }); }
  return pairs;
}
const tagTex = {};
function tagTexture(n) {
  if (tagTex[n]) return tagTex[n]; const c = mkCanvas(64, 64); if (!c) return null; const g = c.getContext('2d');
  g.fillStyle = '#F08A4B'; g.beginPath(); g.arc(32, 32, 28, 0, 6.283); g.fill(); g.fillStyle = '#16181a'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 32, 34);
  return (tagTex[n] = canvasTex(c));
}
const tagMats = {}, TAG_S = .042;
let _leadMat = null;
function explodeTag(pt, n, k) {
  if (TEST) return;
  if (k < .35 || LOOK.hideTags) { if (pt._tag) pt._tag.visible = false; if (pt._lead) pt._lead.visible = false; return; }   // hideTags: the image test shoots the parts without their numbers
  if (!pt._tag || pt._tagN !== n) {
    if (pt._tag) pt.mesh.remove(pt._tag);
    const t = tagTexture(n); if (!t) return;
    const m = tagMats[n] || (tagMats[n] = new T.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, sizeAttenuation: false }));
    const sp = new T.Sprite(m); sp.userData.tag = 1; sp.renderOrder = 10; pt.mesh.add(sp); pt._tag = sp; pt._tagN = n;
  }
  if (!pt._lead) {
    _leadMat = _leadMat || new T.LineBasicMaterial({ color: 0xF08A4B, depthTest: false, depthWrite: false, transparent: true });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
    const l = new T.Line(g, _leadMat); l.userData.tag = 1; l.renderOrder = 9; l.frustumCulled = false; pt.mesh.add(l); pt._lead = l;
  }
  pt._tag.visible = true; pt._lead.visible = true; pt._tag.scale.setScalar(TAG_S * (.6 + .4 * k));
}
// Numbers sit beside their part, never on it (second acceptance: tag 5 hid the muzzle brake, tag 2 the bolt).
// Worked on screen: a tag goes out from the middle of the spread, past the part's outermost corner in that direction,
// with a thin leader line from that corner; if that spot leaves the free part of the screen or touches a tag already
// placed, the next direction round the part is tried. Tags keep one size on screen (about 54 px at 900 px tall).
const _tp = new T.Vector3(), _tq = new T.Box3(), _tn = new T.Vector2(), _trc = new T.Raycaster();
function explodeTagsPlace(w) {
  if (TEST || typeof camera === 'undefined') return;
  camera.updateMatrixWorld();
  const key = camera.matrixWorld.elements.map(v => v.toFixed(3)).join() + ':' + LOOK.xT.toFixed(3) + ':' + w._xoKey + ':' + (typeof innerWidth !== 'undefined' ? innerWidth + 'x' + innerHeight : '');
  if (w._tagKey === key) return; w._tagKey = key;
  const list = [];
  for (const sock in w.parts) { const pt = w.parts[sock]; if (pt._tag && pt._tag.visible) list.push({ pt }); }
  if (!list.length) return;
  camera.updateMatrixWorld();
  const VW = (typeof innerWidth !== 'undefined' && innerWidth) || 1600, VH = (typeof innerHeight !== 'undefined' && innerHeight) || 900;
  const th = Math.tan(camera.fov * Math.PI / 360), r = .875 * (list[0].pt._tag.scale.x / th) * VH / 4;
  const toS = v => { _tp.copy(v).project(camera); return [(_tp.x + 1) / 2 * VW, (1 - _tp.y) / 2 * VH, _tp.z]; };
  const z = BV.fit && BV.fit.z, X0 = (z ? z.x0 : 0) + r + 6, X1 = (z ? z.x1 : VW) - r - 6, Y0 = (z ? z.y0 : 0) + r + 6, Y1 = (z ? z.y1 : VH) - r - 6;
  let mx = 0, my = 0, mn = 0;
  for (const q of list) {
    q.pts = []; q.pt.mesh.updateMatrixWorld(true);
    q.pt.mesh.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.tag || o.userData.ring) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) q.pts.push(toS(_tp.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld))); });
    partBox(q.pt, _tq); q.c = toS(_tq.getCenter(new T.Vector3())); mx += q.c[0]; my += q.c[1]; mn++;
  }
  { const hb = partBox(w.housing, new T.Box3()), hc = toS(hb.getCenter(new T.Vector3())); mx += hc[0]; my += hc[1]; mn++; }
  mx /= mn; my /= mn;
  // a number must not sit on the weapon: a few rays through its circle must miss every part, the housing and the cables
  const obs = []; w.group.traverse(o => { if (o.isMesh && o.visible !== false && !o.userData.tag) obs.push(o); });
  const onGun = (x, y) => { for (const [ox, oy] of [[0, 0], [r * .7, 0], [-r * .7, 0], [0, r * .7], [0, -r * .7]]) { _tn.set((x + ox) / VW * 2 - 1, 1 - (y + oy) / VH * 2); _trc.setFromCamera(_tn, camera); if (_trc.intersectObjects(obs, false).length) return true; } return false; };
  const done = [];
  for (const q of list) {
    let a0 = Math.atan2(q.c[1] - my, q.c[0] - mx); if (Math.hypot(q.c[0] - mx, q.c[1] - my) < 4) a0 = -Math.PI / 2;
    { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of q.pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      if (x1 - x0 > 1.8 * (y1 - y0)) a0 = q.c[1] <= my + 10 ? -Math.PI / 2 : Math.PI / 2; }   // a long part (barrel, stock) gets its number over or under its middle, not at its end next to a neighbour's
    let best = null;
    for (const da of [0, .5, -.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI]) {
      const a = a0 + da, dx = Math.cos(a), dy = Math.sin(a);
      let e = -1e9, ax = q.c[0], ay = q.c[1]; for (const p of q.pts) { const d = (p[0] - q.c[0]) * dx + (p[1] - q.c[1]) * dy; if (d > e) { e = d; ax = p[0]; ay = p[1]; } }
      const tx = q.c[0] + dx * (e + r + 14), ty = q.c[1] + dy * (e + r + 14);
      const inside = tx > X0 && tx < X1 && ty > Y0 && ty < Y1, free = done.every(t => Math.hypot(t[0] - tx, t[1] - ty) > 2 * r + 8);
      const cand = { tx, ty, ax: ax + dx * 2, ay: ay + dy * 2, dx, dy };
      if (inside && free && !onGun(tx, ty)) { best = cand; break; }
      if (inside && free && (!best || !best.ok)) { best = cand; best.ok = 1; } else if (!best) best = cand;
    }
    done.push([best.tx, best.ty]);
    const un = (x, y) => new T.Vector3(x / VW * 2 - 1, 1 - y / VH * 2, q.c[2]).unproject(camera);
    const inv = q.pt.mesh.matrixWorld.clone().invert();
    q.pt._tag.position.copy(un(best.tx, best.ty).applyMatrix4(inv));
    const p0 = un(best.ax, best.ay).applyMatrix4(inv), p1 = un(best.tx - best.dx * r, best.ty - best.dy * r).applyMatrix4(inv);
    const at = q.pt._lead.geometry.attributes.position; at.setXYZ(0, p0.x, p0.y, p0.z); at.setXYZ(1, p1.x, p1.y, p1.z); at.needsUpdate = true;
  }
}
// The pistol and carbine sit in the vise by the grip, so a magazine going down its socket ends up inside the jaws.
// The exploded view lifts the whole weapon out of the jaws, just enough that the lowest part clears them by its width.
function explodeLift(w) {
  if (w.scale !== 'hand' || typeof jawL === 'undefined') return 0;
  const jb = new T.Box3().setFromObject(jawL).union(new T.Box3().setFromObject(jawR)), top = jb.max.y;
  let lo = 1e9, gap = .01; const save = [];
  for (const sock in w.parts) { const pt = w.parts[sock], s = socketPos(w, sock); if (!s) continue; save.push([pt, pt.mesh.position.clone()]); const d = pt._xd || new T.Vector3(s[3], s[4], s[5]); pt.mesh.position.set(s[0] + d.x * pt._xo, s[1] + d.y * pt._xo, s[2] + d.z * pt._xo); const b = partBox(pt, new T.Box3()); if (b.min.y < lo) { lo = b.min.y; gap = thin(b); } }
  { const b = partBox(w.housing, new T.Box3()); if (b.min.y < lo) { lo = b.min.y; gap = thin(b) * .3; } }
  for (const [pt, p] of save) { pt.mesh.position.copy(p); pt.mesh.updateMatrixWorld(true); }
  return Math.max(0, top - lo + gap);
}
function lookCollapse(w) {
  if (!w || !w.housing) return;
  for (const sock in w.parts) { const pt = w.parts[sock]; if (pt._tag) pt._tag.visible = false; if (pt._lead) pt._lead.visible = false; }
  const u = U(w.scale);
  for (const sock in w.parts) { const s = socketPos(w, sock), pt = w.parts[sock]; if (!s) continue; const o = seatOff(pt) * u; pt.mesh.position.set(s[0] + s[3] * o, s[1] + s[4] * o, s[2] + s[5] * o); }
  rebuildCables(w);
}
// how proud of its socket a part sits: a loose part stands a hair above (the same rule as the screw look)
function seatOff(pt) { const st = screwState(pt); return st === 'ok' ? 0 : st === 'out' ? .006 : .003; }

// ---------- draw-call budget (critique §4.12): static shop meshes merged by material; shadows only inside lamp cones ----------
// A mesh joins a batch only if it hangs straight off the scene, nothing picks or shoots it, and it keeps still.
// The originals stay in the scene on a hidden layer; if the game ever moves, swaps or hides one, its batch dissolves
// back into the originals on the next frame, so a forgotten moving part can never freeze in place.
const BATCH = { buckets: [], merged: 0, hidden: 31, casters: 0 };
function inShadowCone(m) {
  if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  const c = m.geometry.boundingSphere.center.clone().applyMatrix4(m.matrixWorld), r = m.geometry.boundingSphere.radius * m.scale.x;
  for (const s of shadowSpots) {
    const p = s.position, t = s.target.position, ax = t.clone().sub(p).normalize(), v = c.clone().sub(p), d = v.dot(ax);
    const far = s.shadow.camera.far < 400 ? s.shadow.camera.far : (s.distance || 30);
    if (d < -r || d > far + r) continue;
    const off = Math.sqrt(Math.max(0, v.lengthSq() - d * d)); if (off - r <= Math.tan(s.angle) * Math.max(d, 0) + .05) return true;
  }
  return false;
}
function mergeGeos(list) {
  let nv = 0, ni = 0; for (const m of list) { const g = m.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  const v = new T.Vector3(), nm = new T.Matrix3(); let ov = 0, oi = 0;
  for (const m of list) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U2 = g.attributes.uv; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.set([v.x, v.y, v.z], (ov + i) * 3);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (ov + i) * 3);
      if (U2) { uv[(ov + i) * 2] = U2.getX(i); uv[(ov + i) * 2 + 1] = U2.getY(i); }
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov; else for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov;
    ov += P.count; oi += g.index ? g.index.count : P.count;
  }
  const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2)); out.setIndex(new T.BufferAttribute(idx, 1));
  out.computeBoundingBox(); out.computeBoundingSphere(); return out;
}
function batchChain(m) { const a = []; for (let o = m; o && o !== scene; o = o.parent) a.push(o); return a; }
function chainVisible(ch) { for (const o of ch) if (!o.visible) return false; return true; }
// The environment's warm ceiling panel lit every upward matte surface from above and washed the shop to cream.
// Reflections matter on metal; matte paint, wood and the mat take half (the mat a quarter) of the ambient image.
function dimMatteEnv() {
  const seen = new Set();
  scene.traverse(o => { const m = o.material; if (!m || Array.isArray(m) || seen.has(m) || !m.isMeshStandardMaterial) return; seen.add(m); if (m.metalness < .5 && m.envMapIntensity === 1) m.envMapIntensity = m === M.mat ? .25 : .5; });
}
function batchStatics() {
  if (TEST) return;
  dimMatteEnv();
  scene.updateMatrixWorld(true);
  const skip = new Set([...pickables, ...rangeHit]), groups = new Map();
  scene.traverse(m => {
    if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.children.length || Array.isArray(m.material)) return;
    const ch = batchChain(m); if (ch[ch.length - 1].parent !== scene) return;
    if (!chainVisible(ch) || ch.some(o => skip.has(o) || o.userData.noBatch || o.isCamera)) return;
    const g = m.geometry, mat = m.material; if (!g || !g.attributes.position || !g.attributes.normal || Object.keys(g.attributes).some(k => !['position', 'normal', 'uv'].includes(k))) return;
    if (mat.transparent || mat.userData.noBatch || m.renderOrder || m.layers.mask !== 1) return;
    const cast = m.castShadow && inShadowCone(m), key = mat.uuid + (cast ? 'c' : '') + (m.receiveShadow ? 'r' : '');
    if (!groups.has(key)) groups.set(key, { mat, cast, recv: m.receiveShadow, list: [] }); groups.get(key).list.push(m);
  });
  for (const b of groups.values()) {
    if (b.list.length < 2) { if (b.list[0].castShadow && !b.cast) b.list[0].castShadow = false; continue; }
    const mesh = new T.Mesh(mergeGeos(b.list), b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.userData.batch = 1; scene.add(mesh);
    b.mesh = mesh; b.chains = b.list.map(batchChain); b.snap = b.list.map(m => m.matrixWorld.elements.slice()); b.mats = b.list.map(m => m.material);
    for (const m of b.list) m.layers.set(BATCH.hidden);
    BATCH.buckets.push(b); BATCH.merged += b.list.length;
  }
  // whatever still draws alone casts a shadow only inside a shadow lamp's cone
  scene.traverse(o => { if (o.isMesh && o.castShadow && !o.userData.batch && o.layers.mask === 1 && o.parent === scene && !skip.has(o) && !inShadowCone(o)) o.castShadow = false; });
  scene.traverse(o => { if (o.isMesh && o.castShadow && o.layers.mask === 1) BATCH.casters++; });
}
// runs after the game logic each frame: any move, hide, material swap or re-parent of an original (or of a group above it) dissolves its batch
function batchWatch() {
  scene.updateMatrixWorld();
  for (const b of BATCH.buckets) {
    if (!b.mesh) { batchRetry(b); continue; }
    for (let i = 0; i < b.list.length; i++) {
      const m = b.list[i], ch = b.chains[i], s = b.snap[i], e = m.matrixWorld.elements;
      let moved = m.material !== b.mats[i] || ch[ch.length - 1].parent !== scene || ch[0].parent !== (ch[1] || scene) || !chainVisible(ch);
      for (let k = 0; !moved && k < 16; k++) if (Math.abs(e[k] - s[k]) > 1e-6) moved = true;
      if (moved) { batchDissolve(b); break; }
    }
  }
}
// A dissolved batch comes back once all its originals have kept still, visible and on their materials for 2 s
// (a machine finishes its job, a door stops): the shop returns to its budget instead of staying split for good.
function batchRetry(b) {
  let still = b.list.every((m, i) => m.material === b.mats[i] && chainVisible(b.chains[i]) && b.chains[i][b.chains[i].length - 1].parent === scene && m.parent === (b.chains[i][1] || scene));
  if (still && b.prev) for (let i = 0; still && i < b.list.length; i++) { const e = b.list[i].matrixWorld.elements, p = b.prev[i]; for (let k = 0; k < 16; k++) if (Math.abs(e[k] - p[k]) > 1e-6) { still = false; break; } }
  b.prev = b.list.map(m => m.matrixWorld.elements.slice());
  b.still = still ? (b.still || 0) + 1 : 0;
  if (b.still < 120) return;
  const mesh = new T.Mesh(mergeGeos(b.list), b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; mesh.userData.batch = 1; scene.add(mesh);
  b.mesh = mesh; b.snap = b.prev; b.prev = null; b.still = 0; for (const m of b.list) m.layers.set(BATCH.hidden); BATCH.merged += b.list.length; BATCH.dirty = true; BATCH.rebatched = (BATCH.rebatched || 0) + 1;
}
function batchDissolve(b) { BATCH.dirty = true; scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; for (const m of b.list) m.layers.set(0); BATCH.merged -= b.list.length; }
// Shadows redraw only where they can change. Each shadow lamp keeps its last map until something under it moves:
// the player walks into its pool, a weapon on a bench shifts (signature of the weapon groups), or a batch dissolves.
function weaponSig(w) {
  let h = 0; if (!w || !w.group) return 0;
  w.group.traverse(o => { if (o.isMesh && o.visible) { const e = o.matrixWorld.elements; h += e[12] * 1.3 + e[13] * 2.1 + e[14] * 3.7 + e[0] + e[5] * .7 + e[10] * .3 + 1; } });
  return Math.round(h * 1e4);
}
const _sw = new T.Vector3(), _sb = new T.Box3();
// A part's shadow is its silhouette: its big pieces cast, the fins, coil turns, pins and cables inside it don't. On the
// laser carbine 61 meshes cast and a lamp redraw cost 105 draw calls; the shape of the shadow on the mat is the same.
function trimShadows(w) {
  if (!w || !w.housing) return;
  for (const pt of [w.housing, ...Object.values(w.parts)]) {
    if (!pt || !pt.mesh || pt._shTrim === pt.mesh.children.length) continue; pt._shTrim = pt.mesh.children.length;
    const list = []; let big = 0;
    pt.mesh.traverse(o => { if (!o.isMesh || !o.geometry || o.userData.tag || o.userData.ring) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateMatrixWorld(true); _sb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); const v = _sb.getSize(_sw), d = Math.max(v.x, v.y, v.z); list.push([o, d]); big = Math.max(big, d); });
    for (const [o, d] of list) if (o.castShadow && d < big * .6) o.castShadow = false;
  }
}
function shadowTick() {
  if (TEST) return;
  renderer.shadowMap.autoUpdate = true;
  // a change on a weapon redraws only the lamps that light that weapon (within 3.5 m of it), not every lamp near the
  // camera: the laser bench had 250 draw calls in a frame where all nearby shadows redrew (v3 report, 17 Dec)
  const c = camera.position, near = []; BATCH.sigs = BATCH.sigs || {};
  for (const k of ['hand', 'ship']) { const w = S.wpn[k]; const sig = weaponSig(w); if (sig !== BATCH.sigs[k]) { BATCH.sigs[k] = sig; trimShadows(w); if (w && w.group) near.push(w.group.getWorldPosition(new T.Vector3())); } }
  for (const s of shadowSpots) {
    s.shadow.autoUpdate = false; const t = s.target.position;
    const walk = (c.x - t.x) ** 2 + (c.z - t.z) ** 2 < 25 && !S.mode && BATCH.lastCam && (Math.abs(c.x - BATCH.lastCam.x) + Math.abs(c.z - BATCH.lastCam.z)) > 1e-4;
    const lit = near.some(p => (p.x - t.x) ** 2 + (p.z - t.z) ** 2 < 12.25);
    if (!s.userData.once || BATCH.dirty || walk || lit) { s.shadow.needsUpdate = true; s.userData.once = true; }
  }
  BATCH.dirty = false; BATCH.lastCam = c.clone();
}
// Small canvas labels are unreadable past 9 m; they stop drawing there (checked every 10 frames).
const LABELS = { list: null, k: 0 };
function labelCull() {
  if (TEST) return;
  if (!LABELS.list) {
    LABELS.list = []; const skip = new Set([...pickables, ...rangeHit]);
    scene.traverse(o => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.map && !skip.has(o) && o.layers.mask === 1 && !o.userData.batch) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius * o.getWorldScale(new T.Vector3()).x; if (r < .6) LABELS.list.push(o); } });
  }
  if (++LABELS.k % 10) return;
  const c = camera.position, v = new T.Vector3();
  for (const o of LABELS.list) { o.getWorldPosition(v); const far = v.distanceToSquared(c) > 81; o.layers.set(far ? BATCH.hidden : 0); }
}

// ---------- arms from the table's sockets (ТЗ v4, 4.2; принципы Лёши 3–5) ----------
// Every free part at the centre bench gets its own arm: it rises from the nearest free socket of the 50 mm grid behind
// the weapon, takes the part from below and behind, and only holds it: it brings it to its socket, holds it at an angle,
// turns it, the way a vise or a third hand would. Inserting, snapping in and torquing stay the player's (the answer to
// Alex's «зачем там тогда человек»). A long part (barrel, rails, frame, stock) is held at two points by two arms.
// When the player torques a screw the arm goes rigid (a collar lights, a clamp clicks); once the part is fixed it lets
// go and sinks back into its socket, and the cap closes. Refs: Kawasaki assembly cell (one holds, another brings),
// the Avengers suit-off arms (one arm per piece), MIT inFORM (the table as a living surface), Botero's Trinity handler.
// The arm is a telescoping column, a telescoping boom from the shoulder to the wrist and a two-finger gripper: plain
// geometry, so the pose follows the part every frame without a solver that can fail.
const ARMS = { list: [], log: [], on: true };
const ARM_M = {
  // light satin metal against the dark weapon and the grey backdrop: the arm reads as a tool, not as part of the gun
  body: std({ color: 0xc3cad1, roughness: .32, metalness: .55 }), dark: std({ color: 0x59636d, roughness: .45, metalness: .6 }),
  joint: std({ color: 0x7c8792, roughness: .35, metalness: .7 }), collar: new T.MeshBasicMaterial({ color: 0x4f7c88 }), lock: new T.MeshBasicMaterial({ color: 0x9fe9f7 }),
};
const ARM_G = { col: new T.CylinderGeometry(.01, .013, 1, 12), boomO: new T.CylinderGeometry(.0085, .0085, 1, 12), boomI: new T.CylinderGeometry(.0058, .0058, 1, 10), ball: new T.SphereGeometry(.016, 14, 10), finger: new T.BoxGeometry(.005, .009, .034), collar: new T.CylinderGeometry(.012, .012, .016, 14) };
// the holes an arm may use: behind the weapon (further from the camera than the vise), so it never comes between
// v4.3: not right under the vise either, so a boom never passes through its base
function armHoles(sc = 'hand') { return sc === 'ship' ? CRB.grid.map(h => (h.sc = 'ship', h)) : BENCH.grid.filter(h => h.z < VISE.z - .09 && Math.hypot(h.x - VISE.x, h.z - VISE.z) > .3 && Math.abs(h.x - VISE.x) < .7); }
// the cradle's arms are the same tool four times the size: industrial manipulators from the floor (v4.3, С2)
const ARM_GS = { col: new T.CylinderGeometry(.04, .055, 1, 14), boomO: new T.CylinderGeometry(.034, .034, 1, 14), boomI: new T.CylinderGeometry(.023, .023, 1, 12), ball: new T.SphereGeometry(.065, 14, 10), finger: new T.BoxGeometry(.02, .036, .14), collar: new T.CylinderGeometry(.048, .048, .064, 14) };
function makeArm(sc = 'hand') {
  const g = new T.Group(); g.visible = false; scene.add(g); const G = sc === 'ship' ? ARM_GS : ARM_G;
  const col = new T.Mesh(G.col, ARM_M.body), sh = new T.Mesh(G.ball, ARM_M.joint), bo = new T.Mesh(G.boomO, ARM_M.dark), bi = new T.Mesh(G.boomI, ARM_M.body);
  const wr = new T.Group(), co = new T.Mesh(G.collar, ARM_M.collar), f1 = new T.Mesh(G.finger, ARM_M.dark), f2 = new T.Mesh(G.finger, ARM_M.dark);
  co.rotation.x = Math.PI / 2; wr.add(co); wr.add(f1); wr.add(f2); [col, sh, bo, bi].forEach(m => g.add(m)); g.add(wr);
  for (const m of [col, sh, bo, bi, co, f1, f2]) { m.castShadow = false; m.receiveShadow = false; m.userData.arm = 1; }
  return { g, col, sh, bo, bi, wr, co, f1, f2, hole: null, pt: null, at: 0, k: 0, state: 'idle', lock: false, grip: new T.Vector3(), open: 1, t: 0, sc };
}
// take arms for a part (two for a long one); the grip points sit on the part's far side, a little below its middle
// `dest`: where the part will be held (a pose in a parent), so the arm comes up from the hole nearest the work, not the rack
function armTake(pt, why, dest) {
  const sc = pt.scale || 'hand'; if (BENCH.tier !== 'center' || (sc === 'ship' && !CRB.grid.length)) return [];
  armRelease(pt, true);
  const b = localBox(pt.mesh), sz = b.getSize(new T.Vector3()), long = Math.max(sz.x, sz.y, sz.z) > (sc === 'ship' ? .9 : .22) && (pt.type === 'barrel' || pt.type === 'rails' || pt.type === 'housing' || pt.type === 'stock');
  const zs = long ? [b.min.z + sz.z * .22, b.min.z + sz.z * .78] : [(b.min.z + b.max.z) / 2], out = [];
  const used = new Set(ARMS.list.filter(a => a.pt).map(a => a.hole));
  pt.mesh.updateMatrixWorld(true);
  for (const z of zs) {
    // the grip on the part's far side from the player: local +x at the vise, local -x at the cradle (its build group faces the other way)
    const gl = new T.Vector3(sc === 'ship' ? b.min.x - .002 : b.max.x + .002, b.min.y + sz.y * .35, z), gw = dest ? (dest.parent.updateMatrixWorld(true), dest.parent.localToWorld(gl.clone().applyQuaternion(dest.q || new T.Quaternion()).add(dest.p))) : gl.clone().applyMatrix4(pt.mesh.matrixWorld);
    let best = null, bd = 1e9; for (const h of armHoles(sc)) { if (used.has(h)) continue; const d = Math.hypot(h.x - gw.x, h.z - gw.z) + (sc === 'hand' ? Math.max(0, h.z - (VISE.z - .15)) * 2 : 0); if (d < bd) { bd = d; best = h; } }
    if (!best) break; used.add(best);
    let a = ARMS.list.find(x => !x.pt && x.state === 'idle' && x.sc === sc); if (!a) { a = makeArm(sc); ARMS.list.push(a); }
    a.pt = pt; a.hole = best; a.grip.copy(gl); a.state = 'rise'; a.t = 0; a.k = 0; a.open = 1; a.lock = false; a.why = why || ''; a.near = undefined; a.g.visible = true;
    capOpen(best, true); out.push(a);
  }
  if (out.length) { sfx('slide', .35); ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'take', n: out.length }); armsTick(0); }   // posed at once: no frame drawn in an old pose
  return out;
}
// let the part go: fingers open, the arm sinks into its socket, the cap closes behind it
function armRelease(pt, quiet) {
  for (const a of ARMS.list) if (a.pt === pt) { a.state = 'sink'; a.t = 0; a.lock = false; a.wasPt = pt; a.pt = null; if (!quiet) ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'release' }); }
}
function armsOf(pt) { return ARMS.list.filter(a => a.pt === pt); }
// rigid grip under the screwdriver: the collar lights and a clamp clicks, once
function armLock(pt, on) {
  let any = false; for (const a of ARMS.list) if (a.pt === pt && a.lock !== on) { a.lock = on; any = true; }
  if (any && on) { sfx('vise'); ARMS.log.push({ t: S.clock, uid: pt.uid, ev: 'lock' }); }
}
function capOpen(h, open) {
  const caps = h.sc === 'ship' ? CRB.caps : BENCH.caps; if (!caps) return; const m = new T.Matrix4(); h.used = open;
  if (h.sc === 'ship') m.makeTranslation(h.x + (open ? .07 : 0), open ? .002 : .006, h.z); else m.makeTranslation(h.x + (open ? .016 : 0), SB.y + (open ? .002 : .004), h.z); caps.setMatrixAt(h.i, m); caps.instanceMatrix.needsUpdate = true;
}
const _aw = new T.Vector3(), _as = new T.Vector3(), _ad = new T.Vector3(), _ay = new T.Vector3(0, 1, 0), _aq = new T.Quaternion();
// place a cylinder of unit height between two points
function armSeg(m, a, b, r) { _ad.subVectors(b, a); const l = Math.max(_ad.length(), 1e-4); m.position.copy(a).addScaledVector(_ad, .5); m.quaternion.setFromUnitVectors(_ay, _ad.multiplyScalar(1 / l)); m.scale.set(1, l, 1); }
function armsTick(dt) {
  for (const a of ARMS.list) {
    if (a.state === 'idle') continue; a.t += dt;
    const h = a.hole, ship = a.sc === 'ship', floor = ship ? -.05 : SB.y - .02, base = _as.set(h.x, floor, h.z);
    if (a.state === 'rise') { a.k = Math.min(1, a.t / .3); if (a.k >= 1) { a.state = 'hold'; a.t = 0; } }
    else if (a.state === 'sink') { a.k = Math.max(0, 1 - a.t / .35); if (a.k <= 0) { a.state = 'idle'; a.g.visible = false; capOpen(h, false); continue; } }
    // the wrist goes to the grip point on the part (or, sinking, back down to its hole)
    const pt = a.pt || a.wasPt; let gw;
    if (pt && pt.mesh) { pt.mesh.updateMatrixWorld(true); gw = _aw.copy(a.grip).applyMatrix4(pt.mesh.matrixWorld); } else gw = _aw.set(h.x, floor + (ship ? .4 : .12), h.z);
    // v4.3: an arm reaches only so far from its socket (hand 0.6 m, cradle 2.4 m): a part further away (still on the rack,
    // or on its way there) travels alone and the arm waits in its socket, then meets it; no boom across the rack's walls
    const far = Math.hypot(gw.x - h.x, gw.z - h.z) > (ship ? 2.4 : .6) || gw.y < floor + (ship ? .3 : .05); a.near = (a.near === undefined ? (far ? 0 : 1) : a.near); a.near += ((far ? 0 : 1) - a.near) * Math.min(1, dt * 9);
    const kk = a.k * a.near; a.g.visible = kk > .02;
    // by the vise the shoulder rises over the jaws, so the boom comes down onto the part instead of through the jaws
    const byVise = !ship && Math.hypot(gw.x - VISE.x, gw.z - VISE.z) < .3, shoulderY = ship ? Math.min(gw.y - .3, 1.1) : byVise ? Math.max(gw.y + .04, VISE.y + .06) : Math.min(gw.y - .05, SB.y + .26), top = new T.Vector3(h.x, floor + (shoulderY - floor) * kk, h.z);
    const wrist = gw.clone().add(ship ? new T.Vector3(0, -.05, -.14) : new T.Vector3(0, -.012, -.034));
    const reach = top.clone().lerp(wrist, ease(byVise ? clamp((kk - .5) * 2, 0, 1) : kk));   // by the vise: up first, then in
    armSeg(a.col, base, top, .008); a.sh.position.copy(top);
    const mid = top.clone().lerp(reach, .45); armSeg(a.bo, top, mid, .0065); armSeg(a.bi, mid, reach, .0042);
    a.wr.position.copy(reach); a.wr.lookAt(gw); a.open += ((a.state === 'hold' && a.k >= 1 ? 0 : 1) - a.open) * Math.min(1, dt * 12);
    const fu = ship ? 4 : 1; a.f1.position.set((-.006 - .006 * a.open) * fu, 0, .02 * fu); a.f2.position.set((.006 + .006 * a.open) * fu, 0, .02 * fu);
    a.co.material = a.lock ? ARM_M.lock : ARM_M.collar;
  }
}
// for the test: how many arms are out, how many parts they hold
function armsReport() { const out = ARMS.list.filter(a => a.state !== 'idle'); return { out: out.length, parts: new Set(out.filter(a => a.pt).map(a => a.pt.uid)).size, holes: out.map(a => [+a.hole.x.toFixed(3), +a.hole.z.toFixed(3)]) }; }
// the exploded view at the centre: every part in its own arm while the parts stand apart (ТЗ 3: «детали в разносе держат руки»)
function explodeArms(on) {
  const w = S.wpn[S.mode]; if (!S.mode || !w || !w.housing) return;
  for (const k in w.parts) { const pt = w.parts[k]; if (on) { if (!armsOf(pt).length) armTake(pt, 'explode'); } else if (armsOf(pt).some(a => a.why === 'explode')) after(.36, () => { if (!LOOK.explode) armRelease(pt); }); }
}

// ---------- the medium bench: the cradle as a half-console for ship guns (v4.3, Alex 18 Dec: «повторим цикл для среднего верстака») ----------
// The same zones as the small bench, at ship scale: on the left a wall of ship-gun models turned to the player, in the
// middle the cradle on its turntable over a floor of sockets for heavy arms with a calm backdrop behind, on the front right
// a low rack of heavy parts stepped toward the player (the gun fires over it into the bay), the hoist over it all.
// Parts here are two to four metres long and up to 220 kg, so a rack row holds a group of roles in install order:
// frames; barrels; actions and feed; power, heat and logic; aiming and muzzle.
const CRB = { g: null, stand: null, standSlots: [], rack: null, rows: [], grid: [], backdrop: null, bay: null };
const STAND_S = { x: 2.55, z: -.5, yaw: Math.PI / 2 - .42, w: 5.8, levels: [1.0, 2.05, 3.1] };
const RACK_S_ROWS = [['frame', 'Лафеты', .42], ['barrel', 'Стволы', .34], ['mech', 'Затворы · подача', .42], ['energy', 'Питание · тепло · логика', .42], ['top', 'Наводка · дульные', .36]];
const RACK_S = { x: CR.x + .7, z: 2.85, yaw: 0, w: 5.2, rise: .17, y0: .22, gap: .06, tilt: .12 };   // in front of the cradle, low: the player looks over it at the gun
const ROW_OF_S = { frame: 'frame', barrel: 'barrel', action: 'mech', feed: 'mech', power: 'energy', cool: 'energy', logic: 'energy', optic: 'top', muzzle: 'top', shroud: 'top', stock: 'top' };
function buildCradle(tier) {
  const B = BM[tier] || BM.center, g = new T.Group(); g.name = 'cradle-' + tier; scene.add(g); CRB.g = g;
  // the backdrop behind the cradle: a tall calm panel, lit from the beam, lighter than the dark gun in front of it
  // a darker variant of the small bench's backdrop: the cradle's own lamp is seven times stronger
  const back = tier === 'center' ? std({ color: 0x47505a, roughness: .95, metalness: 0, emissive: 0x1a2028, emissiveIntensity: .4 }) : B.back;
  { const bd = new T.Group(); g.add(bd); CRB.backdrop = bd; bbox(7.6, 3.6, .06, back, CR.x + .4, 2.0, -3.05, bd, false); for (const s of [-1, 1]) bbox(.08, 3.7, .1, B.trim, CR.x + .4 + s * 3.84, 2.0, -3.0, bd); bbox(7.8, .12, .14, B.panel, CR.x + .4, 3.86, -3.0, bd); }
  // the socket floor behind the gun: 25 cm pitch, capped; heavy arms rise from it (С2)
  { const cells = []; for (let x = CR.x - 2.6; x <= CR.x + 3.4; x += .25) for (let z = -1.45; z <= -.65; z += .25) cells.push([x, z]);
    const caps = new T.InstancedMesh(new T.CylinderGeometry(.05, .05, .012, 14), B.cap, cells.length), mm = new T.Matrix4(); CRB.grid = [];
    cells.forEach(([x, z], i) => { mm.makeTranslation(x, .006, z); caps.setMatrixAt(i, mm); CRB.grid.push({ x, z, i, used: false }); }); caps.receiveShadow = true; g.add(caps); CRB.caps = caps;
    rbox(6.4, .02, 1.0, B.top, CR.x + .4, .0, -1.05, g, { r: .006, seam: false }); }
  // left: the ship models' wall, three levels, each a pair of cradle arms and a light strip; turned toward the player
  { const st = new T.Group(); st.position.set(STAND_S.x, 0, STAND_S.z); st.rotation.y = STAND_S.yaw; g.add(st); CRB.stand = st;
    rbox(STAND_S.w + .1, .5, .7, B.panel, 0, .25, .05, st, { glow: true }); rbox(STAND_S.w + .1, 3.4, .1, B.panel, 0, 2.15, -.3, st, { r: .02 }); bbox(STAND_S.w - .1, 3.2, .02, B.standBack, 0, 2.15, -.24, st, false);
    CRB.standSlots = STAND_S.levels.map((y, i) => { const a = new T.Group(); a.position.set(0, y, -.05); st.add(a); for (const x of [-1.6, 1.6]) { bbox(.08, .16, .3, B.trim, x, y - .2, -.1, st); } bbox(STAND_S.w - .3, .006, .02, B.glow, 0, y + .55, -.22, st, false); return { i, anchor: a, item: null, tag: null, y }; }); }
  // front right: the heavy rack, rows stepped up away from the player, low enough for the gun to fire over it
  { const rk = new T.Group(); rk.position.set(RACK_S.x, 0, RACK_S.z); rk.rotation.y = RACK_S.yaw; g.add(rk); CRB.rack = rk; let z = 1.15; CRB.rows = [];
    RACK_S_ROWS.forEach(([role, name, d], i) => { const y = RACK_S.y0 + i * RACK_S.rise, row = new T.Group(); row.position.set(0, y, z - d / 2); row.rotation.x = RACK_S.tilt; rk.add(row);
      rbox(RACK_S.w, .05, d - .02, i % 2 ? B.top : B.panel, 0, -.025, 0, row, { r: .01, seam: false }); bbox(RACK_S.w, .06, .02, B.trim, 0, .01, d / 2 - .01, row, false);
      const strip = bbox(RACK_S.w * .98, .008, .01, B.glow, 0, .045, d / 2 - .002, row, false); strip.material = strip.material.clone ? strip.material.clone() : strip.material;
      const tag = board(.7, .09, 600, signDraw(name, null, '#e9e4d8', '#15191e', '#8fd3e0'), row); tag.position.set(-RACK_S.w / 2 + .4, -.02, d / 2 + .012);
      bbox(RACK_S.w, RACK_S.rise + .05, .03, B.dark, 0, -(RACK_S.rise + .05) / 2 - .02, -d / 2, row);
      CRB.rows.push({ role, name, i, d, g: row, strip, tag, items: [] }); z -= d + RACK_S.gap; });
    rbox(RACK_S.w + .1, RACK_S.y0, 1.2 - z, B.panel, 0, RACK_S.y0 / 2, (z + 1.15) / 2, rk, { glow: true });
    // the bay: a marked floor pallet at the rack's right end for what does not fit a row (the ship scale's drawer)
    const bay = new T.Group(); bay.position.set(RACK_S.w / 2 + .9, 0, .2); rk.add(bay); CRB.bay = bay; bbox(1.4, .1, 1.8, M.wood, 0, .05, 0, bay); }
  // the light over it all: two long panels under the crane girders
  for (const x of [CR.x - 1.5, CR.x + 2.0]) { bbox(2.4, .05, .3, B.panel, x, 4.9, 0, g, false); bbox(2.3, .012, .22, B.glow.isMeshBasicMaterial ? new T.MeshBasicMaterial({ color: 0xe8f2ff }) : B.glow, x, 4.87, 0, g, false); }
  solid(STAND_S.x - .6, STAND_S.x + .6, STAND_S.z - 2.8, STAND_S.z + 2.8); solid(RACK_S.x - 2.5, RACK_S.x + 2.5, RACK_S.z - 1.0, RACK_S.z + 1.0);
  return g;
}
buildCradle('center');
// points the cradle's camera keeps in the frame besides the gun: the inner end of the stand, the whole rack
function cradleFramePts() {
  const out = [], v = new T.Vector3(); CRB.stand.updateMatrixWorld(true); CRB.rack.updateMatrixWorld(true);
  for (const y of [.6, 3.4]) out.push(CRB.stand.localToWorld(v.set(STAND_S.w / 2 - .2, y, 0)).clone());
  const zb = 1.15 - RACK_S_ROWS.reduce((a, r) => a + r[2] + RACK_S.gap, 0); for (const x of [-RACK_S.w / 2, RACK_S.w / 2]) for (const [y, z] of [[RACK_S.y0, 1.2], [RACK_S.y0 + RACK_S_ROWS.length * RACK_S.rise, zb]]) out.push(CRB.rack.localToWorld(v.set(x, y, z)).clone());
  return out;
}

// ---------- the test bay (створ) behind the right gate: the ship gun's own range (v4.3) ----------
// Alex: «сделай стенд теста для среднего оружия; в данный момент его нету». A hall 14.7 × 8.2 m behind the glass gate:
// a transfer cart on floor rails carries the gun from the cradle (the hoist sets it on) to its firing place, where it
// sits in a standard socket ring the way it will sit on a ship; two light gates downrange measure the shot's speed, the
// port at the far end opens onto space and the hulk «Борей» 320 m out. The pult and the tablo are in an armoured glass
// booth inside the bay: the gun fires only with the gate down and nobody in the open bay (refs: naval gun proof ranges, the ballistic
// chronograph gates of test ranges; Star Citizen's hangar and its ship weapon hardpoints for the look).
const BAY = { x0: 12.3, x1: 27, z0: -4.6, z1: 3.6, h: 6.6, park: 17.2, load: 10.9, z: -.5, gates: [21.2, 23.6], y: 1.4, gy: 2.05, cartX: 17.2, flash: [0, 0] };
const BAY_M = {
  baffle: std({ color: 0x20262c, roughness: .95, metalness: .05 }), rail: std({ color: 0x8d969e, roughness: .3, metalness: .85 }),
  cart: std({ color: 0x3a4148, roughness: .55, metalness: .5 }), ring: std({ color: 0xc9a14a, roughness: .35, metalness: .6, emissive: 0x6b5520, emissiveIntensity: .3 }),
  gate: std({ color: 0x1b2a30, roughness: .4, metalness: .3, emissive: 0x4fd1e8, emissiveIntensity: .35 }), fire: new T.MeshBasicMaterial({ color: 0xb8342a }),
};
{
  const L = BAY.x1 - BAY.x0, cx = (BAY.x0 + BAY.x1) / 2, cz = (BAY.z0 + BAY.z1) / 2, W = BAY.z1 - BAY.z0, H = BAY.h;
  box(L + .5, .1, W, M.floor, cx - .25, -.05, cz).receiveShadow = true;   // under the gate too: no gap to space box(L, .2, W, M.wallDark, cx, H + .1, cz, scene, false);
  box(L, H, .3, M.wallDark, cx, H / 2, BAY.z0 - .15); box(L, H, .3, M.wallDark, cx, H / 2, BAY.z1 + .15);
  // the far wall with the port, 5.4 × 4.4 m, and the port's armoured leaf that rises for a shot
  const px = BAY.x1 + .15, p0 = -3.2, p1 = 2.2, py0 = .3, py1 = 4.7;
  box(.3, H, p0 - BAY.z0, M.wallDark, px, H / 2, (BAY.z0 + p0) / 2); box(.3, H, BAY.z1 - p1, M.wallDark, px, H / 2, (p1 + BAY.z1) / 2);
  box(.3, H - py1, p1 - p0, M.wallDark, px, (H + py1) / 2, (p0 + p1) / 2); box(.3, py0, p1 - p0, M.wallDark, px, py0 / 2, (p0 + p1) / 2);
  BAY.port = new T.Group(); BAY.port.position.set(px - .25, (py0 + py1) / 2, (p0 + p1) / 2); scene.add(BAY.port);
  box(.2, py1 - py0, p1 - p0, M.frame, 0, 0, 0, BAY.port); for (let i = 0; i < 6; i++) box(.24, .06, p1 - p0, M.yellow, 0, -1.9 + i * .76, 0, BAY.port, false);
  // dark baffles on the side walls, ribs, light strips under the ceiling
  for (let x = BAY.x0 + 1.2; x < BAY.x1 - .5; x += 1.6) for (const z of [BAY.z0 + .05, BAY.z1 - .05]) { box(1.3, 3.2, .08, BAY_M.baffle, x, 2.1, z, scene, false); box(.14, H, .2, BAY_M.cart, x + .8, H / 2, z); }
  for (const z of [-2.6, -.5, 1.6]) box(L - 1, .05, .14, M.lampC, cx, H - .3, z, scene, false);
  // the cart's lane and the line of fire on the floor
  for (const s of [-1, 1]) box(BAY.park + 1.4 - 10.3, .05, .08, BAY_M.rail, (10.3 + BAY.park + 1.4) / 2, .025, BAY.z + s * .55, scene, false);
  box(BAY.x1 - BAY.park - 1.5, .006, .1, BAY_M.fire, (BAY.park + 1.5 + BAY.x1) / 2, .004, BAY.z, scene, false);
  for (const s of [-1, 1]) box(L, .006, .07, M.yellow, cx, .004, BAY.z + s * 1.9, scene, false);
}
// the transfer cart: a platform on wheels, a column, and the standard socket ring the gun sits in, as on a ship
{
  const c = new T.Group(); c.position.set(BAY.cartX, 0, BAY.z); scene.add(c); BAY.cart = c;
  box(2.6, .26, 1.5, BAY_M.cart, 0, .23, 0, c); box(2.62, .05, 1.52, M.yellow, 0, .37, 0, c, false);
  for (const x of [-1, 1]) for (const z of [-.55, .55]) cyl(.13, .1, M.black, x, .13, z, 'z', c, 16);
  cyl(.3, BAY.y - .4, BAY_M.cart, 0, .4 + (BAY.y - .4) / 2, 0, 'y', c, 20); cyl(.42, .08, M.frame, 0, BAY.y - .04, 0, 'y', c, 28);
  const ring = new T.Mesh(new T.TorusGeometry(.55, .045, 10, 40), BAY_M.ring); ring.rotation.x = Math.PI / 2; ring.position.y = BAY.y; c.add(ring);
  BAY.mount = new T.Group(); BAY.mount.position.y = BAY.y; BAY.mount.rotation.y = -Math.PI / 2; c.add(BAY.mount);   // the same frame as the cradle's build group
  // the pylon from the ring up to the gun: its height follows the gun set on it (05e-bay.js)
  BAY.pylon = box(.34, 1, .8, BAY_M.cart, 0, BAY.y + .5, 0, c); BAY.pylon.scale.y = .001; BAY.pylon.visible = false;
  const t = board(.9, .14, 512, signDraw('ГНЕЗДО S1–S3', 'стандарт Q500'), c); t.position.set(-1.31, .24, 0); t.rotation.y = -Math.PI / 2;
}
// the chronograph: two light gates downrange; a shot through each lights it, the time between gives the speed
BAY.gateRings = BAY.gates.map((x, i) => {
  const g = new T.Group(); g.position.set(x, BAY.gy, BAY.z); scene.add(g); const m = new T.Mesh(new T.TorusGeometry(1.05, .06, 10, 48), BAY_M.gate.clone()); m.rotation.y = Math.PI / 2; g.add(m);
  box(.12, BAY.gy - 1.05, .12, M.frame, x, (BAY.gy - 1.05) / 2, BAY.z, scene); box(.6, .05, .6, M.frame, x, .025, BAY.z, scene, false);
  const t = board(.7, .12, 512, signDraw(`ВОРОТА ${i + 1}`, `${(x - BAY.park).toFixed(1).replace('.', ',')} м от гнезда`)); t.position.set(x - .02, BAY.gy - 1.25, BAY.z); t.rotation.y = -Math.PI / 2; scene.add(t);
  return m;
});
// the control booth inside the bay, by its side wall: an armoured glass box the player walks into through the gate; from
// it the gun on the stand is seen side-on, the gates and the port downrange. The pult runs along its front glass.
const BOOTH = { x0: 14.6, x1: 17.9, z0: 1.95, z1: BAY.z1 - .02, h: 2.7 };
{
  const B = BOOTH, cx = (B.x0 + B.x1) / 2, L = B.x1 - B.x0, D = B.z1 - B.z0;
  box(L, 1.0, .12, BAY_M.cart, cx, .5, B.z0); box(.12, 1.0, D, BAY_M.cart, B.x1, .5, (B.z0 + B.z1) / 2);   // low armoured walls: front and the downrange end
  // the entry end stays open: a person (0.6 m) walks in behind the pult
  box(L, B.h - 1.0, .04, GLASS_M, cx, 1.0 + (B.h - 1.0) / 2, B.z0, scene, false); box(.04, B.h - 1.0, D, GLASS_M, B.x1, 1.0 + (B.h - 1.0) / 2, (B.z0 + B.z1) / 2, scene, false);
  for (const x of [B.x0, B.x1]) box(.1, B.h, .1, M.frame, x, B.h / 2, B.z0); box(.1, B.h, .1, M.frame, B.x1, B.h / 2, B.z1);
  box(L + .1, .12, D + .1, M.frame, cx, B.h + .06, (B.z0 + B.z1) / 2); box(L - .2, .03, .12, M.lampC, cx, B.h - .02, (B.z0 + B.z1) / 2, scene, false);
  solid(B.x0 - .06, B.x1 + .06, B.z0 - .08, B.z0 + .08); solid(B.x1 - .08, B.x1 + .08, B.z0, B.z1);
  const t = board(1.2, .16, 512, signDraw('ПОСТ ИСПЫТАНИЙ', 'стрельба только при опущенном стекле'), scene); t.position.set(B.x0 - .07, 2.25, (B.z0 + B.z1) / 2 + .2); t.rotation.y = -Math.PI / 2;
}
const PU = { x: BOOTH.x0 + .5 + 1.2, z: BOOTH.z0 + .32 };
box(2.4, .9, .5, M.paint, PU.x, .45, PU.z); { const top = box(2.46, .05, .56, M.black, PU.x, .93, PU.z + .02); top.rotation.x = .3; } solid(PU.x - 1.25, PU.x + 1.25, PU.z - .28, PU.z + .28);
const pultBtns = {};
[['pult_mount', 'НА СТЕНД', 0x4f7c88], ['pult_test', 'ИСПЫТАНИЕ', 0x3c8c5a], ['pult_proof', 'ПРОБА 125%', 0xc23a2e], ['pult_stamp', 'КЛЕЙМО', 0xc9a14a], ['pult_back', 'НА СТАПЕЛЬ', 0x6b7a86]].forEach(([id, label, col], i) => {
  const x = PU.x - .96 + i * .48; const m = cyl(.055, .05, std({ color: col, metalness: .3, roughness: .35, emissive: col, emissiveIntensity: .25 }), x, .99, PU.z + .02);
  m.rotation.x = .3; pickable(m, id); pultBtns[id] = m; const b = board(.36, .07, 512, signDraw(label)); b.position.set(x, .96, PU.z + .2); b.rotation.x = -Math.PI / 2 + .3; scene.add(b);
});
// a spare pult outside the gate, in the shop: the same five buttons, for testing without walking into the bay
{ const x = 11.45, z = -3.5; box(.5, 1.0, 1.5, M.paint, x, .5, z); { const top = box(.56, .05, 1.56, M.black, x - .02, 1.02, z); top.rotation.z = .3; } solid(x - .3, x + .3, z - .78, z + .78);
  [['pult_mount', 0x4f7c88], ['pult_test', 0x3c8c5a], ['pult_proof', 0xc23a2e], ['pult_stamp', 0xc9a14a], ['pult_back', 0x6b7a86]].forEach(([id, col], i) => {
    const m = cyl(.045, .05, std({ color: col, metalness: .3, roughness: .35, emissive: col, emissiveIntensity: .25 }), x - .04, 1.06, z + .56 - i * .28); m.rotation.z = .3; pickable(m, id); });
  const t = board(.5, .12, 512, signDraw('ЗАПАСНОЙ ПУЛЬТ', 'стенд · испытание · проба · клеймо · стапель'), scene); t.position.set(x - .26, .82, z); t.rotation.y = -Math.PI / 2; }
// the tablo hangs under the booth's roof over the front glass, facing the player at the pult
const shipTablo = board(1.7, .62, 620, (g, w, h) => drawShipTablo(g, w, h)); shipTablo.position.set(PU.x, 2.3, BOOTH.z0 + .1);
// light: the stand, the gates, the booth
spot(0xe8f0ff, 40, [BAY.park - 1, 6.2, 1.2], [BAY.park, 1.2, BAY.z], .6, true, 14); spot(0xd8ecff, 22, [22.4, 6.2, -2.4], [22.4, 1.6, BAY.z], .6, false, 12);

// ---------- audio: everything synthesized, no files ----------
const AU = { ctx: null, master: null, verb: null, on: false };
function audioInit() {
  if (TEST || AU.ctx) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  const ctx = AU.ctx = new C(); AU.master = ctx.createGain(); AU.master.gain.value = .55; AU.master.connect(ctx.destination);
  const conv = ctx.createConvolver(), len = ctx.sampleRate * 1.6, buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  conv.buffer = buf; AU.verb = ctx.createGain(); AU.verb.gain.value = .25; AU.verb.connect(conv); conv.connect(AU.master);
  // room tone: ventilation hum
  const n = noiseSrc(true), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const g = AU.room = ctx.createGain(); g.gain.value = .05; n.connect(lp); lp.connect(g); g.connect(AU.master); n.start();
  AU.on = true;
}
let noiseBuf = null;
function noiseSrc(loop) { const ctx = AU.ctx; if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop; return s; }
function out(node, wet = .3, vol = 1) { const g = AU.ctx.createGain(); g.gain.value = vol; node.connect(g); g.connect(AU.master); if (wet) { const w = AU.ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(AU.verb); } return g; }
function env(param, t, a, peak, d, end = .0001) { param.cancelScheduledValues(t); param.setValueAtTime(.0001, t); param.exponentialRampToValueAtTime(peak, t + a); param.exponentialRampToValueAtTime(end, t + a + d); }
function burst(t, f, q, type, peak, dur, wet, vol, rate = 1) {
  const ctx = AU.ctx, n = noiseSrc(); n.playbackRate.value = rate; const bp = ctx.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
  const g = ctx.createGain(); n.connect(bp); bp.connect(g); out(g, wet, vol); env(g.gain, t, .002, peak, dur); n.start(t); n.stop(t + dur + .05);
}
function tone(t, f0, f1, type, peak, dur, wet, vol, a = .003) {
  const ctx = AU.ctx, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); o.connect(g); out(g, wet, vol); env(g.gain, t, a, peak, dur); o.start(t); o.stop(t + dur + a + .05);
}
function sfx(name, v = 1) {
  if (!AU.on) return; const t = AU.ctx.currentTime + .005;
  switch (name) {
    case 'click': burst(t, 3200, 4, 'bandpass', .5 * v, .03, .1, .6); break;
    case 'clack': burst(t, 2400, 3, 'bandpass', .9 * v, .05, .25, .7); tone(t, 1900, 1700, 'sine', .25 * v, .12, .3, .5); burst(t + .035, 1500, 3, 'bandpass', .5 * v, .04, .2, .6); break;
    case 'thud': tone(t, 90, 45, 'sine', .9 * v, .25, .2, .9); burst(t, 400, 1, 'lowpass', .6 * v, .12, .2, .7); break;
    case 'ratchet': for (let i = 0; i < 6; i++) burst(t + i * .045, 2800, 5, 'bandpass', .35 * v, .02, .1, .5); break;
    case 'shot': burst(t, 1400, .7, 'bandpass', 1, .09, .5, 1); burst(t, 220, 1, 'lowpass', 1, .16, .4, .9); tone(t, 140, 60, 'sine', .8, .12, .3, .7); burst(t + .08, 900, .6, 'bandpass', .25, .5, .8, .5); break;
    case 'crack': burst(t, 6000, .5, 'highpass', 1, .05, .4, 1); tone(t, 70, 30, 'sine', 1, .5, .3, 1); tone(t, 3100, 2200, 'triangle', .35, .9, .6, .5); burst(t + .02, 1800, .8, 'bandpass', .6, .7, .9, .6); break;
    case 'dud': burst(t, 600, 1, 'lowpass', .7, .15, .3, .7); tone(t, 300, 120, 'sine', .3, .2, .2, .5); break;
    case 'ap': burst(t, 700, .6, 'bandpass', 1, .1, .5, 1); tone(t, 75, 38, 'sine', 1, .22, .4, 1); break;
    case 'boom': tone(t, 55, 24, 'sine', 1, 1.4, .5, 1.2); burst(t, 3500, .4, 'highpass', .9, .08, .6, .9); burst(t, 260, .7, 'lowpass', 1, 1.1, .9, 1); tone(t, 2400, 1500, 'triangle', .3, 1.6, .8, .4); break;
    case 'stamp': tone(t, 110, 55, 'sine', 1, .3, .3, 1); burst(t, 2600, 6, 'bandpass', .8, .04, .4, .7); tone(t, 2600, 2550, 'sine', .3, 1.1, .6, .4); tone(t, 3900, 3880, 'sine', .15, .9, .6, .3); break;
    case 'hiss': burst(t, 4500, .6, 'highpass', .5 * v, .6, .3, .6); break;
    case 'beep': tone(t, 880, 880, 'sine', .3, .12, .2, .6); break;
    case 'ok': tone(t, 660, 660, 'sine', .3, .12, .2, .6); tone(t + .13, 990, 990, 'sine', .3, .2, .3, .6); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .1, f, f, 'triangle', .25, .35, .5, .6)); break;
    case 'error': tone(t, 240, 170, 'square', .15, .22, .1, .5); break;
    case 'spark': for (let i = 0; i < 4; i++) burst(t + i * .03 * Math.random(), 5000 + Math.random() * 3000, 3, 'bandpass', .25, .03, .3, .5); break;
    case 'pick': burst(t, 1800, 2, 'bandpass', .35 * v, .05, .1, .6); tone(t, 600, 900, 'sine', .08, .06, .1, .4); break;
    case 'heavy': tone(t, 60, 40, 'sine', 1, .4, .3, 1); burst(t, 300, 1, 'lowpass', .8, .3, .4, .8); burst(t + .05, 1200, 4, 'bandpass', .5, .2, .5, .6); break;
    case 'fail': tone(t, 50, 22, 'sine', 1, 1.2, .5, 1.1); burst(t, 1500, .5, 'bandpass', 1, .5, .8, 1); tone(t + .1, 600, 90, 'sawtooth', .3, .7, .6, .5); break;
    case 'slide': burst(t, 1200 + 800 * v, 2, 'bandpass', .25, .18, .1, .5, .6); break;
    case 'snap_mount': burst(t, 2600, 4, 'bandpass', .9 * v, .04, .25, .8); tone(t, 520, 380, 'triangle', .35 * v, .09, .3, .6); burst(t + .05, 900, 2, 'bandpass', .5 * v, .06, .2, .6); break;
    case 'snap_heavy': tone(t, 80, 50, 'sine', 1, .35, .3, 1); burst(t, 1800, 3, 'bandpass', .8, .06, .4, .8); burst(t + .08, 600, 2, 'bandpass', .5, .12, .4, .7); break;
    case 'snap_power': burst(t, 3800, 6, 'bandpass', .7 * v, .02, .1, .7); tone(t + .02, 100, 100, 'sawtooth', .12, .18, .1, .5); tone(t + .02, 50, 50, 'sine', .25, .2, .1, .6); break;
    case 'snap_heat': burst(t, 700, 1.5, 'bandpass', .5, .08, .15, .6); burst(t + .05, 5000, .7, 'highpass', .25, .25, .2, .5); break;
    case 'snap_signal': burst(t, 5200, 8, 'bandpass', .6 * v, .015, .05, .6); tone(t, 2400, 2400, 'sine', .08, .05, .05, .4); break;
    case 'unplug': burst(t, 2000, 3, 'bandpass', .5, .03, .1, .6); tone(t, 900, 500, 'sine', .1, .06, .05, .4); break;
    case 'stop': burst(t, 4200, 9, 'bandpass', .8, .012, .04, .6); burst(t + .018, 1800, 4, 'bandpass', .5, .02, .06, .5); break;   // the driver's breakaway click at green
    case 'grind': for (let i = 0; i < 9; i++) burst(t + i * .033, 900 + i * 140 + Math.random() * 300, 2.5, 'bandpass', .55 - i * .04, .04, .05, .5); break;   // 300 ms of thread tearing
    case 'tick': burst(t, 2600 + 2400 * v, 7, 'bandpass', .45, .012, .05, .5); break;
    case 'seat': burst(t, 3400, 5, 'bandpass', .7, .02, .1, .7); tone(t, 1500, 1500, 'sine', .18, .07, .1, .5); break;
    case 'strip': burst(t, 1500, .8, 'bandpass', .9, .18, .2, .8); for (let i = 0; i < 5; i++) burst(t + .02 + i * .025, 4000, 3, 'bandpass', .35, .015, .1, .5); break;
    case 'dry': burst(t, 3000, 5, 'bandpass', .7, .015, .05, .7); burst(t + .03, 1400, 4, 'bandpass', .3, .02, .05, .6); break;
    case 'vise': for (let i = 0; i < 4; i++) burst(t + i * .06, 1900, 4, 'bandpass', .35, .03, .1, .6); tone(t + .26, 300, 200, 'sine', .3, .1, .2, .6); break;
    case 'detent': burst(t, 2200, 6, 'bandpass', .5, .02, .1, .6); tone(t, 1300, 1200, 'sine', .08, .05, .1, .4); break;
    case 'reload': burst(t, 1600, 3, 'bandpass', .5, .05, .1, .6); burst(t + .35, 2400, 4, 'bandpass', .8, .04, .2, .7); tone(t + .35, 700, 600, 'triangle', .2, .08, .2, .5); break;
    case 'whine': tone(t, 400, 4000, 'sine', .12, .5, .2, .4); break;
    case 'zap': burst(t, 3000, 1, 'bandpass', .5, .08, .2, .6); tone(t, 1800, 400, 'sawtooth', .15, .1, .2, .4); break;
  }
}
// a sustained sound with a handle: set(p) moves pitch and level, stop() fades out
function loop(kind) {
  if (!AU.on) return { set() {}, stop() {} };
  const ctx = AU.ctx, t = ctx.currentTime, g = ctx.createGain(); g.gain.value = .0001; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000; lp.connect(g); out(g, .25, 1);
  const oscs = []; let noise = null;
  const osc = (type, f, vol) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = f; og.gain.value = vol; o.connect(og); og.connect(lp); o.start(t); oscs.push(o); return o; };
  let base = 1, target = .2;
  if (kind === 'lathe') { osc('sawtooth', 110, .2); osc('sine', 330, .2); noise = noiseSrc(true); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3500; bp.Q.value = 2; const ng = ctx.createGain(); ng.gain.value = .25; noise.connect(bp); bp.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 4000; target = .12; }
  else if (kind === 'mill') { osc('sawtooth', 160, .25); osc('square', 480, .05); noise = noiseSrc(true); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 1; const ng = ctx.createGain(); ng.gain.value = .3; noise.connect(bp); bp.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 3000; target = .1; }
  else if (kind === 'wind') { osc('triangle', 90, .4); osc('sine', 180, .2); lp.frequency.value = 900; target = .14; }
  else if (kind === 'charge') { osc('sawtooth', 120, .25); osc('sine', 240, .4); lp.frequency.value = 700; target = .2; }
  else if (kind === 'laser') { osc('sawtooth', 190, .3); osc('sine', 2300, .08); osc('square', 95, .1); lp.frequency.value = 2600; target = .16; }
  else if (kind === 'hoist') { osc('sawtooth', 70, .3); osc('sine', 420, .15); lp.frequency.value = 900; target = .12; }
  else if (kind === 'door') { osc('sawtooth', 48, .4); noise = noiseSrc(true); const ng = ctx.createGain(); ng.gain.value = .3; noise.connect(ng); ng.connect(lp); noise.start(t); lp.frequency.value = 400; target = .25; }
  base = oscs.map(o => o.frequency.value);
  g.gain.exponentialRampToValueAtTime(target, t + .15);
  return {
    set(p, vol) { const now = ctx.currentTime; oscs.forEach((o, i) => o.frequency.setTargetAtTime(base[i] * (1 + p * (kind === 'charge' ? 9 : 1.5)), now, .05)); if (kind === 'charge') lp.frequency.setTargetAtTime(700 + p * 5000, now, .05); if (vol !== undefined) g.gain.setTargetAtTime(Math.max(.0001, target * vol), now, .05); },
    stop() { const now = ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(.0001, now, .08); oscs.forEach(o => o.stop(now + .5)); if (noise) noise.stop(now + .5); },
  };
}

// gamepad rumble (critique §4.8): latch 40 ms 0.3, seat 25 ms 0.5, strip 120 ms 0.9; silent where there is no pad
function rumble(ms, k) {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
  for (const g of navigator.getGamepads()) { const a = g && g.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: Math.min(1, k * 1.2) }).catch(() => {}); }
}

// a touch ducks the room tone for half a second, so the click of the hand is heard first (tactile slice)
function duck() { if (!AU.on || !AU.room) return; const t = AU.ctx.currentTime, g = AU.room.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.018, t + .03); g.linearRampToValueAtTime(.05, t + .6); }

// ---------- state ----------
const S = {
  hand: [], stock: {}, uid: 1, serial: 1, items: [], rack: [null, null, null, null, null, null],
  tray: { hand: [], ship: [] }, mode: null, grab: null, cable: null, hold: null, trig: null,
  proof: { item: null, busy: false }, range: null, ship: null, allOpen: false, slow: 1, slowT: 0,
  skill: { good: 0, screw: false }, flags: {}, course: { i: 0, doneT: 0, track: 'small' }, example: false, pip: true,
  door: 0, doorT: 0, timers: [], clock: 0, log: [], loose: {}, recoil: 0, shake: 0, scope: false,
};
MAT_ORDER.forEach(m => { S.stock[m + ':2'] = GRADES[2].lim; });
function stockLeft(mk, gi) { return GRADES[gi].lim === Infinity ? Infinity : (S.stock[mk + ':' + gi] || 0); }
const after = (sec, fn) => S.timers.push({ t: S.clock + sec, fn });
const pad = n => String(n).padStart(4, '0');
const dirty = new Set();
const mark = (...b) => b.forEach(x => dirty.add(x));
const STD_UNLOCK = { mag9: 3, shroud: 3, mag57: 4, mag127: 4, scope: 4, scope8: 4, cell: 5, cell2: 6, magS: 6, belt: 9, cass: 9, cellS: 9, cellS2: 9, dir: 9 };   // v4: by the new lessons; the ship after the course
// v4.3: the course has tracks (small bench, cradle, both); the cradle's course opens what the cradle needs from its start
const courseLevel = () => S.course.track === 'medium' ? 99 : S.course.i + 1;
const typeOpen = t => S.allOpen || TYPES[t].unlock <= courseLevel();
const stdOpen = sid => S.allOpen || STD_UNLOCK[sid] <= courseLevel();
const shipOpen = () => S.allOpen || courseLevel() >= 9;
// a flag keeps the time it was last raised: a lesson counts only what happened after it began
// the bench's log (v4.1): a few flags become events with a short line, for the log screen on the stand's base
const EV_TEXT = { installed: f => 'деталь в гнезде: ' + (f.split('_')[1] || ''), screwed: () => 'узел затянут', cable: f => 'кабель: ' + ({ power: 'питание', signal: 'сигнал', heat: 'тепло' }[f.split('_')[1]] || ''), took_off: () => 'оружие снято с тисков', stripped_model: () => 'модель разобрана', measured: f => 'замер на рубеже', shroud: () => 'кожух на раме', tier_frontier: () => 'верстак: фронтир', tier_center: () => 'верстак: центр', stamped: () => 'клеймо', proof_any: () => 'проба 125%' };
function flag(f) { S.flags[f] = S.clock || 1e-6; mark('course', 'goal');
  const key = Object.keys(EV_TEXT).find(k => f === k || (f.startsWith(k + '_') && (k === 'installed' || k === 'cable')));
  if (key && !(key === 'installed' && f === 'installed') && !(key === 'cable' && f === 'cable')) { (S.events = S.events || []).push({ kind: key.split('_')[0] === 'took' ? 'took' : key.split('_')[0] === 'stripped' ? 'strip' : key.split('_')[0], text: EV_TEXT[key](f), t: S.clock }); if (S.events.length > 30) S.events.shift(); mark('bench'); } }

// ---------- messages ----------
let sayTimer = 0;
function say(text, kind = 'info') {
  S.log.push(text); if (TEST) return;
  const el = $('say'); el.textContent = text; el.className = 'say show ' + kind; sayTimer = 7 + text.length / 40;
  if (kind === 'error') sfx('error');
}
function journal(text) {
  if (TEST) return; const ul = $('journal'); if (!ul) return; const li = document.createElement('li');
  const d = new Date(); li.innerHTML = `<b>${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}</b> ${text}`; ul.prepend(li);
}

// ---------- parts ----------
// a made part remembers its material, grade and parameters; a standard module only its id
function makePart(type, p, mat, gi, scale) {
  const q = GRADES[gi].q, part = { uid: S.uid++, type, p: Object.assign({}, p), mat, gi, q, scale, std: null };
  part.name = partName(type, p, scale); part.kg = Math.round(partKg(type, p, mat, scale) * 100) / 100;
  part.mesh = buildPartMesh(type, scale, null, p, mat, q);
  part.screws = partScrews(type, p, scale).map(s => ({ pos: s, t: 0, state: 'out', mesh: null }));
  part.ports = partPorts(type, p, scale); return part;
}
function makeStd(sid) {
  const d = STD[sid], part = { uid: S.uid++, type: d.slot, std: sid, p: {}, mat: null, gi: 1, q: 500, scale: d.scale, name: d.name, kg: d.kg };
  part.mesh = buildPartMesh(null, d.scale, sid); part.screws = partScrews(null, {}, d.scale, sid).map(s => ({ pos: s, t: 0, state: 'out', mesh: null }));
  part.ports = partPorts(null, {}, d.scale, sid); return part;
}
const partLine = pt => pt.std ? `${pt.name}, стандарт Q500` : `${pt.name}, ${lc(MATS[pt.mat].name)} Q${pt.q}`;

// ---------- hands: a stack, up to 25 kg ----------
const handG = new T.Group(); camera.add(handG);
const handTop = () => S.hand[S.hand.length - 1] || null;
const handKg = () => S.hand.reduce((a, h) => a + (h.kind === 'ingot' ? 1 : h.kind === 'part' ? h.part.kg : h.item.kg), 0);
const handWeapon = () => { const t = handTop(); return t && t.kind === 'weapon' ? t.item : null; };
function handView() {
  while (handG.children.length) handG.remove(handG.children[0]);
  const h = handTop();
  if (h) {
    let m;
    if (h.kind === 'ingot') { m = new T.Mesh(new T.BoxGeometry(.24, .055, .09), matFor(h.mat, GRADES[h.gi].q)); m.position.set(.19, -.19, -.42); m.rotation.set(.2, -.3, .1); }
    else if (h.kind === 'part') {
      const pm = h.part.mesh; pm.position.set(0, 0, 0); pm.rotation.set(0, 0, 0); pm.scale.setScalar(1);
      const s = sizeOf(pm), k = clamp(.26 / Math.max(s.x, s.y, s.z, .01), .02, 3); pm.scale.setScalar(k);
      m = new T.Group(); m.add(pm); m.position.set(.2, -.19, -.45); m.rotation.set(.15, .5, 0);
    } else { m = h.item.group; poseInHand(h.item); }
    handG.add(m);
  }
  if (!TEST) { const el = $('hand'); el.innerHTML = S.hand.length ? handLabel() : ''; el.className = S.hand.length ? 'hand show' : 'hand'; }
  mark('goal', 'range');
}
function handLabel() {
  const name = h => h.kind === 'ingot' ? `${MATS[h.mat].name}, Q${GRADES[h.gi].q}` : h.kind === 'part' ? h.part.name : `${h.item.name} №${h.item.no}`;
  const top = handTop(), rest = S.hand.slice(0, -1);
  return `<b>В руке: ${name(top)}</b>${rest.length ? `<span>ещё ${rest.length}: ${rest.map(name).join(', ')}</span>` : ''}<span>${fmt(handKg(), 1)} из ${HAND_KG} кг</span>`;
}
function canCarry(kg) {
  if (handWeapon()) { say('В руках оружие: сначала положи его (Q кладёт в пирамиду).', 'error'); return false; }
  if (S.hand.length >= 6) { say('Руки заняты: шесть предметов за раз. Q кладёт верхний на место.', 'error'); return false; }
  if (handKg() + kg > HAND_KG) { say(`Тяжело: в руках ${fmt(handKg(), 1)} кг, а это ещё ${fmt(kg, 1)}. Руками до ${HAND_KG} кг.`, 'error'); return false; }
  return true;
}
function handPush(h) { S.hand.push(h); handView(); }
function returnHand() {
  const h = S.hand.pop(); if (!h) return say('В руках пусто.');
  if (h.kind === 'ingot') { if (h.gi === 2) S.stock[h.mat + ':2']++; mark('bins'); sfx('pick'); say(`${MATS[h.mat].name} вернулась на стеллаж.`); }
  else if (h.kind === 'part') {
    if (h.part.std) { sfx('pick'); say(`${h.part.name} вернулся на полку стандарта.`); }
    else if (trayAdd(h.part.scale, h.part)) { sfx('pick'); say(`${h.part.name} лежит ${h.part.scale === 'hand' ? 'на стойке у малого верстака' : 'на стеллаж стапеляе у стапеля'}.`); }
    else { S.hand.push(h); return say('Лоток верстака полон: освободи место или сдай деталь в лом.', 'error'); }
  } else if (h.item.model && STANDING.indexOf(h.item) >= 0 && !BENCH.standSlots[STANDING.indexOf(h.item)].item) {
    const i = STANDING.indexOf(h.item); standHang(i, h.item); BENCH.standSlots[i].left = null; sfx('clack'); say(`${h.item.name} снова на стенде моделей.`);
  } else {
    const free = S.rack.indexOf(null); if (free < 0) { S.hand.push(h); return say('Пирамида полна.', 'error'); }
    rackPut(free, h.item); say(`${h.item.name} №${h.item.no} в пирамиде, ячейка ${free + 1}.`);
  }
  handView();
}

// ---------- material, standard shelf, scrap ----------
function takeBin(mk, gi) {
  if (stockLeft(mk, gi) <= 0) return say(`Отборная ${lc(MATS[mk].name)} кончилась: ${GRADES[2].lim} слитка на смену.`, 'error');
  if (!canCarry(1)) return;
  if (gi === 2) S.stock[mk + ':2']--; mark('bins'); sfx('pick'); flag('took_ingot');
  handPush({ kind: 'ingot', mat: mk, gi });
  const M_ = MATS[mk];
  say(`${M_.name}, Q${GRADES[gi].q} ${GRADES[gi].name}. Прочность ${M_.strength} МПа, ток ${fmt(M_.cond * 100)}%, тепло ${fmt(M_.heat * 100)}%, ${fmt(M_.rho, 1)} г/см³. Неси на станок.`);
}
function takeShelf(sid) {
  if (!stdOpen(sid)) return say(`${STD[sid].name} откроется позже по курсу. Галочка «Открыть всё» снимает ограничения.`, 'error');
  const pt = makeStd(sid); if (!canCarry(pt.kg)) return;
  handPush({ kind: 'part', part: pt }); sfx('pick'); flag('took_std');
  say(`${pt.name}: модуль стандарта, Q500. Ставится без винтов, как в Star Citizen (решение 10).`);
}
function takeHeavyStd(sid) {
  if (!shipOpen()) return say('Корабельный масштаб открывается восьмым уроком курса.', 'error');
  if (craneBusy()) return say('Таль занята: дождись, пока она закончит.', 'error');
  const pt = makeStd(sid), p = heavyG.localToWorld(heavyPos(STD_SHIP.indexOf(sid)).clone()); p.y += .6;
  craneToBuffer(pt, p); say(`${pt.name}: ${pt.kg} кг, это больше 25 кг для рук. Таль несёт на стеллаж стапеля у стапеля.`);
}
function scrapAct() {
  if (!S.hand.length) return say('Лом принимает детали и оружие: материал вернётся на стеллаж.');
  const h = S.hand.pop(); let back = [];
  const scrapPart = pt => { if (!pt.std) { if (pt.gi === 2) S.stock[pt.mat + ':2']++; back.push(`${lc(MATS[pt.mat].name)} Q${pt.q}`); } };
  if (h.kind === 'ingot') { if (h.gi === 2) S.stock[h.mat + ':2']++; back.push(lc(MATS[h.mat].name)); }
  else if (h.kind === 'part') scrapPart(h.part);
  else { const w = h.item.w; if (w.housing) scrapPart(w.housing); Object.values(w.parts).forEach(scrapPart); h.item.where = 'в ломе'; mark('pass'); journal(`${h.item.name} №${h.item.no} сдан в лом.`); }
  sfx('heavy'); mark('bins'); handView();
  say(back.length ? `В лом. На стеллаж вернулось: ${back.join(', ')}.` : 'Модуль стандарта сдан обратно на склад.');
}

// ---------- machines ----------
function machineTray(m) { return m.out; }
function openMachine(mid) {
  const mc = MACHINES[mid], m = machines[mid];
  if (mc.scale === 'ship' && !shipOpen()) return say(`${mc.name} делает корабельные детали: откроется восьмым уроком.`, 'error');
  if (m.job) return say(`${mc.name} занят: ${lc(m.job.name)}, ещё около ${Math.ceil(m.job.dur - m.job.t)} с. Руки свободны.`);
  const h = handTop();
  if (!h || h.kind !== 'ingot') return say(`${mc.name} делает: ${mc.makes.map(t => lc(TYPES[t].name)).join(', ')}. Принеси материал со стеллажа.`);
  if (m.out.length >= (mc.scale === 'ship' ? 4 : 3)) return say('Лоток станка полон: забери готовое.', 'error');
  const types = mc.makes.filter(typeOpen);
  if (!types.length) return say(`${mc.name}: по курсу его детали ещё впереди.`, 'error');
  S.panel = { mid, type: types.includes(S.panel && S.panel.type) ? S.panel.type : types[0], p: null };
  S.panel.p = defaultParams(S.panel.type, mc.scale);
  if (!TEST) showMachinePanel();
}
function runMachine(mid, type, p) {
  const mc = MACHINES[mid], m = machines[mid], h = handTop();
  if (!h || h.kind !== 'ingot') return say('Нужен материал в руке.', 'error');
  if (!mc.makes.includes(type) || !typeOpen(type)) return say('Этот станок такое не делает.', 'error');
  if (m.job) return say('Станок занят.', 'error');
  S.hand.pop(); handView();
  const params = Object.assign(defaultParams(type, mc.scale), p || {});
  const dur = machineTime(type, params, mc.scale), q = GRADES[h.gi].q;
  m.job = { type, p: params, mat: h.mat, gi: h.gi, q, t: 0, dur, name: partName(type, params, mc.scale), snd: loop(m.kind) };
  m.work.material = matFor(h.mat, q); m.work.visible = true;
  sfx('click'); mark('mach_' + mid, 'goal'); S.panel = null; if (!TEST) hideMachinePanel();
  say(`${mc.name}: ${lc(m.job.name)} из ${MATS[h.mat].in}, Q${q}. Около ${dur} с. Пока станок работает, руки свободны.`);
}
function machinesTick(dt) {
  for (const id in machines) {
    const m = machines[id], j = m.job; if (!j) continue;
    j.t += dt; m.spin.rotation[m.kind === 'mill' ? 'y' : 'x'] += dt * (m.kind === 'wind' ? 9 : 30);
    if (m.kind === 'mill') m.work.position.x = Math.sin(S.clock * 1.3) * .2;
    if (m.kind === 'lathe' && !TEST && rand() < dt * 12) spark(m.g.localToWorld(new T.Vector3(id.endsWith('_s') ? .1 : .3, id.endsWith('_s') ? 1.25 : 1.45, .05)), 1, 0xffc070, true);
    m.lamp.material = (S.clock * 2 % 1) < .5 ? M.lampO : M.black;
    if (Math.floor(j.t * 4) !== Math.floor((j.t - dt) * 4)) mark('mach_' + id);
    if (j.t >= j.dur) {
      j.snd.stop(); m.job = null; m.lamp.material = M.lampO; m.work.visible = m.kind !== 'wind';
      const pt = makePart(j.type, j.p, j.mat, j.gi, MACHINES[id].scale); putOnMachine(m, pt); sfx('ok');
      flag('made_' + j.type); if (pt.scale === 'ship') flag('made_ship_' + j.type);
      mark('mach_' + id, 'goal');
      if (Math.hypot(P.x - m.g.position.x, P.z - m.g.position.z) < 9) say(`${MACHINES[id].name}: ${lc(pt.name)} готово, на лотке.`);
    }
  }
}
function putOnMachine(m, pt) {
  const i = m.out.length; m.out.push(pt); pt.where = m.id;
  const pos = m.trayPos(i); pt.mesh.rotation.set(0, Math.PI / 2, 0); pt.mesh.scale.setScalar(1); scene.add(pt.mesh); restOn(pt.mesh, pos.x, pos.y, pos.z);
  pt.hit = new T.Mesh(new T.BoxGeometry(1, 1, 1), HIDE); scene.add(pt.hit); pickable(pt.hit, 'mpart:' + pt.uid, 2);
  const s = sizeOf(pt.mesh); pt.hit.scale.set(Math.max(s.x, .25), Math.max(s.y, .2), Math.max(s.z, .25)); pt.hit.position.copy(pt.mesh.position);
  S.loose[pt.uid] = pt; mark('mach_' + m.id);
}
function offMachine(pt) {
  const m = machines[pt.where]; if (m) { m.out.splice(m.out.indexOf(pt), 1); m.out.forEach((q, i) => { const pos = m.trayPos(i); restOn(q.mesh, pos.x, pos.y, pos.z); q.hit.position.copy(q.mesh.position); }); mark('mach_' + m.id); }
  scene.remove(pt.mesh); if (pt.hit) { scene.remove(pt.hit); unpick(pt.hit); pt.hit = null; } delete S.loose[pt.uid]; pt.where = null;
}
function takeMachinePart(uid) {
  const pt = S.loose[uid]; if (!pt) return;
  if (pt.kg > HEAVY_KG) {
    if (craneBusy()) return say('Таль занята: дождись, пока она закончит.', 'error');
      const src = pt.mesh.position.clone(); offMachine(pt); craneToBuffer(pt, src);
    return say(`${pt.name}: ${pt.kg} кг. Руками до 25 кг, дальше таль: несёт на стеллаж стапеля у стапеля.`);
  }
  if (!canCarry(pt.kg)) return;
  offMachine(pt); handPush({ kind: 'part', part: pt }); sfx('pick');
  say(`${partLine(pt)}, ${fmt(pt.kg, 2)} кг. Неси на ${pt.scale === 'hand' ? 'малый верстак' : 'стапель'}.`);
}

// ---------- the hoist ----------
function craneBusy() { return !!(crane.anim && crane.anim.length) || !!crane.load; }
function craneGrab(pt) { crane.load = pt; const mm = pt.mesh; mm.position.set(0, 0, 0); mm.rotation.set(0, Math.PI / 2, 0); craneLoad.add(mm); const s = sizeOf(mm); mm.position.y = -s.y / 2 - .05; sfx('heavy'); }
function craneToBuffer(pt, src) {
  // the hoist lowers the new part straight into its place on the rack (or the bay), worked out before it moves
  S.tray.ship.push(pt); pt.reserved = true; const dst = layoutShip({ dry: true }).get(pt) || new T.Vector3(CR.x, .5, 2); S.tray.ship.splice(S.tray.ship.indexOf(pt), 1);
  crane.anim = [
    { x: src.x, z: src.z, y: 4.6 }, { x: src.x, z: src.z, y: src.y + .6, then: () => craneGrab(pt) },
    { x: src.x, z: src.z, y: 4.2 }, { x: dst.x, z: dst.z, y: 3.4 },
    { x: dst.x, z: dst.z, y: dst.y + .9, then: () => { craneLoad.remove(pt.mesh); crane.load = null; pt.reserved = false; scene.add(pt.mesh); pt.mesh.position.copy(dst); trayAdd('ship', pt); sfx('thud'); mark('goal'); } },
    { x: dst.x, z: dst.z, y: 4.4 },
  ];
  mark('goal');
}
function craneToRack(pt) {
  pt.mesh.updateMatrixWorld(true); const src = pt.mesh.getWorldPosition(new T.Vector3()); scene.attach(pt.mesh);
  S.tray.ship.push(pt); pt.reserved = true; const dst = layoutShip({ dry: true }).get(pt) || new T.Vector3(CR.x, .5, 2); S.tray.ship.splice(S.tray.ship.indexOf(pt), 1);
  crane.anim = [{ x: src.x, z: src.z, y: 4.4 }, { x: src.x, z: src.z, y: src.y + .6, then: () => { scene.remove(pt.mesh); craneGrab(pt); } }, { x: src.x, z: src.z, y: 4.2 }, { x: dst.x, z: dst.z, y: 3.4 },
    { x: dst.x, z: dst.z, y: dst.y + .9, then: () => { craneLoad.remove(pt.mesh); crane.load = null; pt.reserved = false; scene.add(pt.mesh); pt.mesh.position.copy(dst); trayAdd('ship', pt); sfx('thud'); } }, { x: dst.x, z: dst.z, y: 4.4 }];
  mark('goal');
}
function craneTick(dt) {
  if (crane.anim && crane.anim.length) {
    const w = crane.anim[0], dx = w.x - crane.hx, dz = w.z - crane.hz, dy = w.y - crane.hy, d = Math.hypot(dx, dz, dy), st = dt * 2.6;
    if (!crane.snd) crane.snd = loop('hoist');
    if (d <= st) { crane.hx = w.x; crane.hz = w.z; crane.hy = w.y; crane.anim.shift(); if (w.then) w.then(); if (!crane.anim.length) { crane.snd.stop(); crane.snd = null; } }
    else { crane.hx += dx / d * st; crane.hz += dz / d * st; crane.hy += dy / d * st; }
  }
  craneBridge.position.x = crane.hx; craneTrolley.position.set(crane.hx, 5.3, crane.hz);
  const cl = 5.15 - crane.hy; craneCable.scale.y = Math.max(.01, cl); craneCable.position.set(crane.hx, 5.15 - cl / 2, crane.hz); craneHook.position.set(crane.hx, crane.hy, crane.hz);
  pendant.position.set(crane.hx + .3, 4.2, crane.hz); pendantBox.position.set(crane.hx + .3, 3.25, crane.hz);
}

// ---------- benches: the build on the vise or the cradle ----------
const benchPick = [];
function bpick(o, id, pri) { o.traverse(c => { if (c.isMesh) { c.userData.pick = id; c.userData.pri = pri; benchPick.push(c); } }); return o; }
function bunpick(o) { o.traverse(c => { const i = benchPick.indexOf(c); if (i >= 0) benchPick.splice(i, 1); }); }
function newBuild(scale) {
  const w = { scale, housing: null, parts: {}, cables: [], logic: { mode: 1, cut: 0, auto: false }, group: new T.Group(), item: null, rings: {}, anim: [] };
  (scale === 'hand' ? benchSmall : benchMed).add(w.group); return w;
}
S.wpn = { hand: newBuild('hand'), ship: newBuild('ship') };
const U = sc => SC[sc].u;
// The hand scale has no mat any more: parts lie on the rack, a row per role in install order, 2–3 a row; the rest go
// to the variants drawer under the desk (ТЗ v4, 4.4). The ship scale keeps v3's buffer table at the cradle.
const ROW_OF = { housing: 'frame', barrel: 'barrel', emitter: 'barrel', rails: 'barrel', action: 'action', feed: 'feed', power: 'power', cap: 'power', cooler: 'cool', logic: 'logic', optic: 'optic', stock: 'stock', brake: 'muzzle', coil: 'muzzle', lens: 'muzzle', shroud: 'shroud' };
const roleOf = pt => ROW_OF[pt.std ? STD[pt.std].slot : pt.type] || 'shroud';
const ROW_SHOW = 3, ROW_GAP = .012;
function trayAdd(sc, pt) {
  const t = S.tray[sc];   // v4.3: no cap at the cradle either: what does not fit a rack row lies on the bay pallet
  t.push(pt); pt.where = 'tray'; pt.mesh.scale.setScalar(1); layoutTray(sc); mark('bench', 'goal'); return true;
}
function trayRemove(pt) { const t = S.tray[pt.scale], i = t.indexOf(pt); if (i >= 0) t.splice(i, 1); bunpick(pt.mesh); if (pt.scale === 'ship' && pt.mesh.parent) pt.mesh.parent.remove(pt.mesh); pt.drawer = false; pt.held = false; layoutTray(pt.scale); pt.where = null; }
// the part's own box, in its mesh's space (no parent transform)
function localBox(o) { const b = new T.Box3(), q = new T.Box3(), m = new T.Matrix4(); o.updateMatrix(); const inv = o.matrix.clone().invert(); o.updateMatrixWorld(true); const iw = o.matrixWorld.clone().invert();
  o.traverse(c => { if (c.isMesh && c.geometry && !(c.userData && (c.userData.tag || c.userData.ring))) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); m.multiplyMatrices(iw, c.matrixWorld); q.copy(c.geometry.boundingBox).applyMatrix4(m); b.union(q); } }); return b; }
// lie a part along the row: longest side along the row, thinnest side up (a magazine on its flat, a frame on its side)
function lieFlat(pt) {
  const m = pt.mesh; m.rotation.set(0, 0, 0); m.position.set(0, 0, 0); const b = localBox(m), sz = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3());
  const ax = [[0, sz.x], [1, sz.y], [2, sz.z]].sort((a, b) => b[1] - a[1]), E = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
  const L = E[ax[0][0]], Mi = E[ax[1][0]], Th = E[ax[2][0]], R = new T.Matrix4().set(L.x, L.y, L.z, 0, Th.x, Th.y, Th.z, 0, Mi.x, Mi.y, Mi.z, 0, 0, 0, 0, 1);
  if (R.determinant() < 0) R.set(L.x, L.y, L.z, 0, Th.x, Th.y, Th.z, 0, -Mi.x, -Mi.y, -Mi.z, 0, 0, 0, 0, 1);
  m.quaternion.setFromRotationMatrix(R); const rc = c.clone().applyMatrix4(R);
  pt._lie = { len: ax[0][1], th: ax[2][1], dep: ax[1][1], rc };
}
// ---------- flights: nothing teleports (ТЗ 4.2, принцип 3) ----------
// Every move of a part runs along a visible arc in 0.3–0.8 s: rack to socket, socket to rack, hands to rack, a row to
// the drawer. The move is worked in world space each frame, so a parent that turns (the swivel vise) carries the target.
// Each finished move goes to S.moveLog with its duration; the test asserts none is shorter than 0.3 s.
S.flights = []; S.moveLog = [];
const _fw = new T.Vector3(), _fp = new T.Quaternion();
function rooted(o) { for (let x = o; x; x = x.parent) if (x === scene) return true; return false; }
function handPoint() { camera.updateMatrixWorld(true); return camera.localToWorld(new T.Vector3(.16, -.2, -.42)); }
function flyPart(pt, parent, p1, q1, s1, o = {}) {
  const m = pt.mesh, list = o.list || S.flights;
  // a new move of a part already on its way replaces that move, and keeps what was to happen when it arrived
  for (const L of [S.flights, S.wpn.hand.anim]) { const i = L.findIndex(f => f.fly && f.pt === pt); if (i >= 0) { if (L[i].done && !o.done) o = Object.assign({}, o, { done: L[i].done }); L.splice(i, 1); } }
  let w0, q0, s0; if (rooted(m)) { m.updateMatrixWorld(true); w0 = m.getWorldPosition(new T.Vector3()); q0 = m.getWorldQuaternion(new T.Quaternion()); s0 = m.getWorldScale(new T.Vector3()).x; } else { w0 = o.from || handPoint(); q0 = camera.getWorldQuaternion(new T.Quaternion()); s0 = s1; }
  if (m.parent !== parent) parent.add(m);
  parent.updateMatrixWorld(true); const wT = parent.localToWorld(p1.clone()), d = w0.distanceTo(wT);
  const dur = o.dur || clamp(.3 + d * .45, .3, .8), f = { fly: 1, pt, parent, w0, q0, s0, p1: p1.clone(), q1: q1.clone(), s1, t: -(o.delay || 0), dur, arc: o.arc === undefined ? Math.min(.12, .03 + d * .12) : o.arc, done: o.done, kind: o.kind || '' };
  list.push(f); stepFlight(f, 0); return f;
}
function stepFlight(f, dt) {
  f.t += dt; const m = f.pt.mesh, P = f.parent; P.updateMatrixWorld(true);
  const k = ease(clamp(f.t / f.dur, 0, 1)), wT = P.localToWorld(_fw.copy(f.p1)); P.getWorldQuaternion(_fp);
  const qT = _fp.clone().multiply(f.q1), pos = f.w0.clone().lerp(wT, k); pos.y += f.arc * Math.sin(Math.PI * k);
  const q = f.q0.clone().slerp(qT, k); m.position.copy(P.worldToLocal(pos)); m.quaternion.copy(_fp.invert().multiply(q)); m.scale.setScalar(lerp(f.s0, f.s1, k));
  if (f.t >= f.dur) { m.position.copy(f.p1); m.quaternion.copy(f.q1); m.scale.setScalar(f.s1); S.moveLog.push({ uid: f.pt.uid, dur: +f.dur.toFixed(3), kind: f.kind }); if (f.done) f.done(); return true; }
  return false;
}
function flightsTick(dt) { for (let i = S.flights.length - 1; i >= 0; i--) if (stepFlight(S.flights[i], dt)) S.flights.splice(i, 1); }
// lay a part at a local pose of a parent: by flight if it is somewhere else now, at once if it was nowhere (a fresh part)
function placeAt(pt, parent, p1, q1, s1, o = {}) {
  const m = pt.mesh, was = rooted(m) || o.fromHands;
  if (!was) { if (m.parent !== parent) parent.add(m); m.position.copy(p1); m.quaternion.copy(q1); m.scale.setScalar(s1); if (o.done) o.done(); return; }
  const go = S.flights.find(f => f.pt === pt);
  if (!go && m.parent === parent && m.position.distanceTo(p1) < .004) { m.quaternion.copy(q1); m.scale.setScalar(s1); if (o.done) o.done(); return; }
  if (go && go.parent === parent && go.p1.distanceTo(p1) < .004) { if (o.done) go.done = o.done; return; }   // already on its way there
  flyPart(pt, parent, p1, q1, s1, o);
}
function layoutTray(sc, o = {}) {
  if (sc === 'ship') return layoutShip(o);
  const byRow = {}; for (const pt of S.tray.hand) { if (pt === S.grab || pt.held) continue; (byRow[roleOf(pt)] = byRow[roleOf(pt)] || []).push(pt); }
  let dn = 0;
  for (const row of BENCH.rows) {
    const list = byRow[row.role] || []; let x = -RACK.w / 2 + .13; row.items = [];
    for (const pt of list) {
      const keepQ = pt.mesh.quaternion.clone(), keepP = pt.mesh.position.clone(), keepS = pt.mesh.scale.x; lieFlat(pt); const q1 = pt.mesh.quaternion.clone();
      pt.mesh.quaternion.copy(keepQ); pt.mesh.position.copy(keepP); pt.mesh.scale.setScalar(keepS);
      const L = pt._lie, fits = row.items.length < ROW_SHOW && x + L.len <= RACK.w / 2 - .01 && L.dep <= row.d + .03, done = pt._onRack; pt._onRack = null;
      bunpick(pt.mesh);
      if (fits) { placeAt(pt, row.g, new T.Vector3(x + L.len / 2 - L.rc.x, L.th / 2 - L.rc.y + .001, -L.rc.z - .004), q1, 1, { fromHands: o.fromHands && o.fromHands.has(pt), kind: 'rack', done }); x += L.len + ROW_GAP; row.items.push(pt); pt.drawer = false; }
      else drawerPut(pt, dn++, q1, Object.assign({}, o, { done }));
      if (!pt.drawer || BENCH.drawerOpen) bpick(pt.mesh, 'tray:' + pt.uid, 2);
    }
  }
  BENCH.drawerN = dn; mark('bench'); if (BENCH.drawer) BENCH.drawer.userData.open = !!BENCH.drawerOpen; rackLights();
}
// the cradle's rack (v4.3): the same rules at ship scale: a row per group of roles, parts on their side along the row with
// a gap, up to four a row; what does not fit lies on the bay pallet at the rack's end. With `dry` it only says where each
// part would go (the hoist uses it to lower a new part straight into its place).
function layoutShip(o = {}) {
  const byRow = {}, out = new Map(); for (const pt of S.tray.ship) { if (pt === S.grab || pt.held || (pt.reserved && !o.dry)) continue; const r = ROW_OF_S[roleOf(pt)] || 'top'; (byRow[r] = byRow[r] || []).push(pt); }
  let bn = 0;
  for (const row of CRB.rows) {
    let x = -RACK_S.w / 2 + .9; if (!o.dry) row.items = [];
    for (const pt of byRow[row.role] || []) {
      const keepQ = pt.mesh.quaternion.clone(), keepP = pt.mesh.position.clone(), keepS = pt.mesh.scale.x; lieFlat(pt); const q1 = pt.mesh.quaternion.clone(); pt.mesh.quaternion.copy(keepQ); pt.mesh.position.copy(keepP); pt.mesh.scale.setScalar(keepS);
      const L = pt._lie, fits = (o.dry ? 0 : row.items.length) < 4 && x + L.len <= RACK_S.w / 2 - .05 && L.dep <= row.d + .05;
      let parent, p1; if (fits) { parent = row.g; p1 = new T.Vector3(x + L.len / 2 - L.rc.x, L.th / 2 - L.rc.y + .002, -L.rc.z); x += L.len + .08; if (!o.dry) row.items.push(pt); pt.drawer = false; }
      else { parent = CRB.bay; p1 = new T.Vector3(-.45 + (bn % 3) * .45 - L.rc.x, .1 + L.th / 2 - L.rc.y, -.6 + Math.floor(bn / 3) * .4 - L.rc.z); bn++; pt.drawer = true; }
      if (o.dry) { parent.updateMatrixWorld(true); out.set(pt, parent.localToWorld(p1.clone())); continue; }
      const done = pt._onRack; pt._onRack = null; bunpick(pt.mesh); placeAt(pt, parent, p1, q1, 1, { kind: 'rack', done }); bpick(pt.mesh, 'tray:' + pt.uid, 2);
    }
  }
  if (!o.dry) mark('bench'); return out;
}
// the variants drawer: parts that do not fit their row lie in it on a grid, one layer, never on top of each other
function drawerPut(pt, n, q1, o = {}) {
  const d = BENCH.drawer; pt.drawer = true;
  const L = pt._lie, col = n % 4, rw = Math.floor(n / 4), sc = Math.min(1, .17 / Math.max(L.len, .01));
  placeAt(pt, d, new T.Vector3(-.29 + col * .19, .082 + (L.th * sc) / 2, -.06 - (rw % 4) * .11), q1 || pt.mesh.quaternion, sc, { fromHands: o.fromHands && o.fromHands.has(pt), kind: 'drawer', done: o.done });
}

// put whatever of this scale is in the hands onto the bench tray
function unloadHands(sc) {
  let n = 0, left = [];
  const fresh = new Set(S.hand.filter(h => h.kind === 'part' && h.part.scale === sc).map(h => h.part));
  for (const h of S.hand) { if (h.kind === 'part' && h.part.scale === sc && true) { S.tray[sc].push(h.part); h.part.where = 'tray'; n++; } else left.push(h); }
  S.hand = left; handView(); if (n) { if (sc === 'hand') { for (const pt of fresh) if (pt.mesh.parent) pt.mesh.parent.remove(pt.mesh); layoutTray('hand', { fromHands: fresh }); } else layoutTray(sc); mark('bench', 'goal'); } return n;
}
function benchAct(sc) {
  if (sc === 'ship' && onStand()) return say('Орудие в створе, на стенде. В посту испытаний — «НА СТАПЕЛЬ».');
  if (sc === 'ship' && !shipOpen()) return say('Стапель для корабельных орудий: откроется восьмым уроком курса.', 'error');
  const it = handWeapon();
  if (it) {
    if (it.scale !== sc) return say('Это оружие другого масштаба.', 'error');
    const w = S.wpn[sc]; if (w.housing) return say('Тиски заняты: сними текущую сборку или сдай её детали.', 'error');
    S.hand.pop(); handView(); mountItem(it);
  }
  const wrong = S.hand.filter(h => h.kind === 'part' && h.part.scale !== sc).length;
  const n = unloadHands(sc);
  if (n) { sfx('clack'); say(`${n === 1 ? 'Деталь' : n + ' детали'} на ${sc === 'hand' ? 'коврике' : 'стеллаж стапеляе'}.${wrong ? ' Детали другого масштаба остались в руках.' : ''}`); }
  enterBench(sc);
}
function bufferAct() {
  if (!shipOpen()) return say('Стеллаж стапеля для деталей стапеля: откроется восьмым уроком.', 'error');
  const n = unloadHands('ship'); if (n) { sfx('heavy'); say(`${n === 1 ? 'Деталь' : n + ' детали'} на стеллаж стапеляе. Нажми на стапель, чтобы собирать.`); } else say('Стеллаж стапеля: сюда таль кладёт тяжёлые детали стапеля, сюда же кладутся лёгкие из рук.');
}
// ---------- bench mode: the camera goes to the work, the cursor is free ----------
const BV = { yaw: 0, pitch: .42, dist: .6, swivel: 0, target: new T.Vector3(), saved: null, zoom: 1, fit: null, fitT: 0, off: 0, hy: 0, hp: 0, zk: 1 };
// The camera frames the weapon itself, not the vise: the box of the housing and its parts, fitted into the part of the
// screen that panels leave free (critique ПВ-024 §4.2: the pistol filled 9% of the frame, the vise and the shop the rest).
function weaponBox(w) {
  const b = new T.Box3(); if (!w.housing) return b; w.group.updateMatrixWorld(true);
  b.expandByObject(w.housing.mesh); for (const k in w.parts) b.expandByObject(w.parts[k].mesh); return b;
}
// v4 fix (Alex, 18 Dec: «камера прыгает направо, винт теряется из фокуса»): the frame no longer follows panels that come
// and go. The lens opened over a hovered screw, the free zone shrank, the camera re-centred and slid the screw out from
// under the cursor, the lens closed, the camera slid back. The zone is now the canvas less the fixed bottom reserve
// of the bench; nothing that appears on hover can move the frame.
function freeZone() {
  const st = TEST ? null : $('stage'); const W = st ? st.clientWidth : 1600, Hh = st ? st.clientHeight : 900;
  if (!(W > 10) || !(Hh > 10)) return { W: 1600, H: 900, x0: 0, x1: 1600, y0: 0, y1: 844 };
  return { W, H: Hh, x0: 0, x1: W, y0: 0, y1: Hh - BENCH_RESERVE() };
}
function freeZones() { return [freeZone()]; }
const BENCH_RESERVE = () => 56;   // v4.1: the bench's readout lives on its screens; only the message line keeps the bottom strip
function H_ZONE_BOTTOM(Hh) { return Hh - 56; } // the say line lives in the bottom strip
const fitCam = new T.PerspectiveCamera(62, 16 / 9, .01, 100);
// distance at which the box spans `fw` of the screen width or `fh` of its height, whichever comes first
function fitDistance(b, dir, fw, fh, aspect, fov) {
  const c = new T.Vector3(); b.getCenter(c); fitCam.fov = fov || camera.fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
  let d = Math.max(.15, b.getSize(new T.Vector3()).length() * 1.2);
  for (let it = 0; it < 3; it++) {
    fitCam.position.copy(c).addScaledVector(dir, d); fitCam.lookAt(c); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const v = new T.Vector3();
    for (const X of [b.min.x, b.max.x]) for (const Y of [b.min.y, b.max.y]) for (const Z of [b.min.z, b.max.z]) { v.set(X, Y, Z).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const sw = (x1 - x0) / 2, sh = (y1 - y0) / 2; d *= Math.max(sw / fw, sh / fh);
  }
  return { d, c };
}
// The frame is fitted to what is drawn, not to a box: points sampled from the visible meshes of the weapon (socket rings,
// tags, sprites and hidden helpers left out). A box's corners project far outside a long, thin weapon seen at an angle,
// so the box said 32% of the frame where the pixels said 13% (acceptance of v3, 17 Dec).
const _wp = new T.Vector3();
function drawn(c) { const m = c.material; return c.isMesh && c.geometry && c.geometry.attributes && c.geometry.attributes.position && !(c.userData && (c.userData.tag || c.userData.ring)) && !(m && !Array.isArray(m) && (m.visible === false || m.transparent || m.depthTest === false)); }   // socket rings and ghosts are see-through: they are hints, not the weapon
function weaponPts(w, root) {
  const out = []; const roots = root ? [root] : w.housing ? [w.housing.mesh, ...Object.values(w.parts).map(p => p.mesh)] : [];
  for (const r of roots) { r.updateMatrixWorld(true); r.traverse(c => {
    if (!drawn(c)) return; for (let o = c; o && o !== r.parent; o = o.parent) if (!o.visible || o.userData.ring || o.userData.tag) return;
    const pa = c.geometry.attributes.position, step = Math.max(1, Math.floor(pa.count / 160));
    for (let i = 0; i < pa.count; i += step) out.push(_wp.fromBufferAttribute(pa, i).applyMatrix4(c.matrixWorld).clone());
  }); }
  // the grip clamped in the vise jaws does not show in the frame, so it must not widen the fit
  if (!root && w.scale === 'hand') { const jb = new T.Box3().setFromObject(jawL).union(new T.Box3().setFromObject(jawR)).expandByScalar(.004); return out.filter(v => !jb.containsPoint(v)); }
  return out;
}
// distance and aim point at which the drawn points span `fw` of the screen width or `fh` of its height, whichever comes
// first, with the rectangle of the points (not the box centre) in the middle of the view
function fitPoints(pts, dir, fw, fh, aspect, fov) {
  if (!pts.length) return null;
  const c = new T.Vector3(); for (const v of pts) c.add(v); c.multiplyScalar(1 / pts.length);
  fitCam.fov = fov || camera.fov; fitCam.aspect = aspect; fitCam.updateProjectionMatrix();
  let r = 0; for (const v of pts) r = Math.max(r, v.distanceTo(c)); let d = Math.max(.15, r * 2.4);
  const v = new T.Vector3(), right = new T.Vector3(), up = new T.Vector3(); let a = 0;
  for (let it = 0; it < 5; it++) {
    fitCam.position.copy(c).addScaledVector(dir, d); fitCam.lookAt(c); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of pts) { v.copy(p).project(fitCam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const th = Math.tan(fitCam.fov * Math.PI / 360); right.setFromMatrixColumn(fitCam.matrixWorld, 0); up.setFromMatrixColumn(fitCam.matrixWorld, 1);
    c.addScaledVector(right, (x0 + x1) / 2 * d * th * aspect).addScaledVector(up, (y0 + y1) / 2 * d * th);
    const k = Math.max((x1 - x0) / 2 / fw, (y1 - y0) / 2 / fh); d *= k; a = (x1 - x0) * (y1 - y0) / 4 / (k * k);
  }
  return { d, c, a };
}
function camDir() { return new T.Vector3(Math.sin(BV.yaw) * Math.cos(BV.pitch), Math.sin(BV.pitch), Math.cos(BV.yaw) * Math.cos(BV.pitch)); }
// The bench looks through a longer lens than the walking camera (34° instead of 62°), the way product and inspect
// shots do: from further back the near end of a long gun no longer swells and the far end no longer shrinks.
// the small bench looks through a long lens; the cradle, nine metres of console in a twenty-four metre shop, through a wider
// one, or the camera would stand behind the front wall (v4.3)
const BENCH_FOV_HAND = 34, BENCH_FOV_SHIP = 55;
function benchFov() { return S.mode === 'ship' ? BENCH_FOV_SHIP : BENCH_FOV_HAND; }
// v4: at the small bench the frame holds the weapon and the whole half-console around it, the stand on the left and
// the rack on the right (ТЗ 4.1 and 4.4: weapon and rack seen together for every size of weapon); Z or the wheel
// still closes in on the weapon alone, the way v3 framed it.
function benchFit(now) {
  const sc = S.mode, w = S.wpn[sc], own = weaponPts(w), whole = !LOOK.explode;
  const pts = whole ? own.concat(sc === 'hand' ? benchFramePts() : cradleFramePts(), sc === 'hand' ? [new T.Vector3(VISE.x, VISE.y, VISE.z)] : [new T.Vector3(CR.x, 1.4, CR.z)]) : own;
  if (!pts.length) { BV.fit = null; return; }
  let z = null, f = null;
  // an exploded view leaves room on each side only for the numbered tags beside the parts (about 84 px: at 72 the pistol spread sat at 68–73% of the frame depending on dust and shadow noise in the pixel mask), so the
  // camera comes as close as the spread allows (second acceptance: the camera stood too far back on the spread)
  const ex = LOOK.explode || LOOK.xT > .01, padPx = 84;
  for (const q of freeZones()) { const zw = q.x1 - q.x0, zh = q.y1 - q.y0, mw = ex ? Math.max(.5, 1 - 2 * padPx / zw) : whole ? .95 : .99, mh = ex ? Math.max(.5, 1 - 2 * padPx / zh) : whole ? .9 : .92;
    const g = fitPoints(pts, camDir(), zw / q.W * mw, zh / q.H * mh, q.W / q.H, benchFov()); if (g && (!f || g.d < f.d * .97)) { f = g; z = q; } }
  if (!f) { BV.fit = null; return; }
  BV.fit = { d: f.d, c: f.c, off: ((z.x0 + z.x1) / 2 - z.W / 2), offY: ((z.y0 + z.y1) / 2 - z.H / 2), W: z.W, H: z.H, z };
  if (now) { BV.target.copy(f.c); BV.dist = f.d * BV.zoom; }
  return f.a;
}
function benchCenter(sc) {
  if (BV.fit) return BV.fit.c;
  const w = S.wpn[sc]; const c = new T.Vector3();
  if (sc === 'hand') { c.set(VISE.x, VISE.y + .02, VISE.z); if (w.housing) { const H = housingDef('hand', w.housing.p.size); c.x += H.so.barrel[2] * .3; } }
  else c.set(CR.x, 1.9, CR.z);
  return c;
}
// the exploded view is seen almost square from the side (pitch 0.12), like a parts sheet: gaps along the barrel,
// up to the scope and down to the magazine show at their true length. A higher camera (0.38, 0.55 were tried) lays each
// part's depth over the gap below it and ate the vertical gaps in the frame (third acceptance); the bench lamp
// (its head sat dark behind the top parts, its pole crossed the barrel) slides aside out of the frame (lookTick). A three-quarter view (second acceptance)
// foreshortened the muzzle brake gap to a few pixels.
const yawKeyOf = w => w.housing ? Object.keys(w.parts).length + ':' + w.housing.p.size + (LOOK.explode ? ':x' : '') : '';
function pickYaw(now) {
  const w = S.wpn[S.mode]; if (!w) return; BV.yawKey = yawKeyOf(w);
  const keep = BV.yaw; let best = 0, by = 0;
  for (const yw of LOOK.explode || S.mode === 'hand' || S.mode === 'ship' ? [0] : S.mode === 'ship' ? [0, .25, -.25, .4, -.4, .55, -.55, .75, -.75] : [0, .25, -.25, .4, -.4, .55, -.55]) { BV.yaw = yw; const a = benchFit(false) || 0; if (a > best * (yw ? 1.06 : 1)) { best = a; by = yw; } }
  BV.yawT = by; BV.yaw = now ? by : keep; BV.fit = null;
}
function enterBench(sc) {
  S.mode = sc; S.grab = null; S.cable = null; BV.saved = { x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch };
  const w = S.wpn[sc], size = w.housing ? w.housing.p.size : 1;
  BV.dist = sc === 'hand' ? [.5, .75, 1.05][size - 1] : [5.5, 6.5, 7.5][size - 1]; BV.yaw = 0; BV.pitch = sc === 'hand' ? .34 : .46; BV.zoom = 1;
  showRings(); mark('bench', 'goal', 'course');
  // the mouse stays with the view at the bench too (tactile slice): the head looks around the vise, Tab gives a hand cursor
  // v4 (Alex): the bench opens with the free cursor; the right button turns the head
  BV.hy = 0; BV.hp = 0; BV.zk = 1; BV.zw = 1; WORK.on = true; WORK.rmb = false; mouse.x = AIM.x; mouse.y = AIM.y;
  if (!TEST) { $('stage').classList.add('atbench'); $('stage').classList.toggle('work', locked); }
  // a long thin gun seen square from the side is a line across the screen: a three-quarter view, the way a gunsmith
  // or an inspect screen shows a rifle, fills more of the frame. Turn only when it gains at least 6% of area.
  BV.yawUser = false; BV.pitch0 = undefined; pickYaw(true); BV.fit = null; BV.target.set(0, 0, 0); benchFit(true); BV.fitT = 0;
  flag('bench_' + sc);
}
function exitBench() {
  if (!S.mode) return; const sc = S.mode;
  if (S.grab) { layoutTray(sc); S.grab = null; }
  hoverChain(null); HI.row = null;
  S.mode = null; S.cable = null; S.hold = null; hideRings(S.wpn[sc]); driverHome(); if (LOOK.explode || LOOK.xT) { LOOK.explode = 0; LOOK.xT = 0; lookCollapse(S.wpn[sc]); }
  if (BV.saved) { P.x = BV.saved.x; P.z = BV.saved.z; P.yaw = BV.saved.yaw; P.pitch = BV.saved.pitch; }
  BV.hy = 0; BV.hp = 0; BV.zk = 1; BV.zw = 1; WORK.on = false; WORK.rmb = false; ZH.held = false; if (!TEST) $('stage').classList.remove('work');
  if (!TEST) { $('stage').classList.remove('atbench'); $('stage').classList.remove('work'); }
  BV.fit = null; BV.off = 0; if (camera.view) camera.clearViewOffset(); camera.fov = 62; camera.updateProjectionMatrix();
  mark('bench', 'goal');
}
// frame-rate independent smoothing: half the way every `hl` seconds
const ease2 = (dt, hl) => 1 - Math.pow(2, -dt / hl);
function benchCamera(dt) {
  const sc = S.mode;
  BV.fitT -= dt; if (BV.fitT <= 0) { const w = S.wpn[sc]; if (w && w.housing && !BV.yawUser && BV.yawKey !== yawKeyOf(w)) pickYaw(false); benchFit(false); BV.fitT = .25; }
  if (BV.yawT !== undefined) BV.yaw += (BV.yawT - BV.yaw) * ease2(dt, .2);
  // the parts-sheet pitch for the exploded view; the player's own pitch comes back when the parts are put together
  if (LOOK.explode && !BV.yawUser && BV.pitch0 === undefined) BV.pitch0 = BV.pitch;
  if (BV.pitch0 !== undefined) { const pT = LOOK.explode && !BV.yawUser ? .12 : BV.pitch0; BV.pitch += (pT - BV.pitch) * ease2(dt, .2); if (!LOOK.explode && Math.abs(BV.pitch - pT) < .002) { BV.pitch = pT; BV.pitch0 = undefined; } }
  const c = benchCenter(sc); BV.target.lerp(c, BV.target.lengthSq() ? ease2(dt, .12) : 1);
  const want = BV.fit ? BV.fit.d * BV.zoom : BV.dist * BV.zoom; BV.dist += (want - BV.dist) * ease2(dt, .15);
  const fovT = benchFov() / (BV.zk || 1); if (Math.abs(camera.fov - fovT) > .01) { camera.fov += (fovT - camera.fov) * Math.min(1, ease2(dt, .1) * 1.5); camera.updateProjectionMatrix(); }
  const d = BV.dist, x = BV.target.x + Math.sin(BV.yaw) * Math.cos(BV.pitch) * d, y = BV.target.y + Math.sin(BV.pitch) * d, z = BV.target.z + Math.cos(BV.yaw) * Math.cos(BV.pitch) * d;
  camera.position.set(x, y, z); camera.lookAt(BV.target);
  // the head: the mouse turns the view around the eye within a reach, the crosshair goes over the parts
  if (BV.hy || BV.hp) { camera.rotateY(BV.hy); camera.rotateX(BV.hp); }
  if (S.shake > 0) { const q = S.shake * S.shake * .02 * d, c = S.clock * 31; camera.position.x += (Math.sin(c) + Math.sin(c * 1.73 + 1.3)) * .25 * q; camera.position.y += (Math.sin(c * 1.31 + .7) + Math.sin(c * 2.07 + 2.1)) * .25 * q; }   // trauma², smooth noise (critique §4.8)
  // centre the weapon in the free zone between the panels, not in the middle of the whole window
  if (BV.fit && !TEST) { const f = BV.fit; BV.off += (-f.off - BV.off) * ease2(dt, .12); BV.offY = (BV.offY || 0) + (-f.offY - (BV.offY || 0)) * ease2(dt, .12); camera.setViewOffset(f.W, f.H, BV.off, BV.offY, f.W, f.H); }
  camera.updateMatrixWorld();
  tableTick(sc, dt);
}
// ---------- the turn table (v4.3): the weapon turns about its own middle and never through the console ----------
// Alex: a long weapon passed through the console when it turned. Now a cross slide first brings the weapon's middle over
// the axis (the turn circle is half its length, not the whole length from the grip), the cradle's column lifts the gun
// clear of its pads, and every 3° of the way is checked against the boxes of the console (exact box-box test, SAT).
// Where the weapon would touch, the table does not move: a hard stop with a clunk, as on a machine's travel limit.
const TABLE = { hand: { s: new T.Vector3(), a: 0 }, ship: { s: new T.Vector3(), a: 0 }, step: Math.PI / 12, log: [] };
const tableHead = sc => sc === 'hand' ? viseHead : cradleHead, tableSlide = sc => sc === 'hand' ? viseSlide : cradleSlide;
// a box: centre, three unit axes, three half sizes
function obbOf(m, inv, pad) {
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, mw = inv ? new T.Matrix4().multiplyMatrices(inv, m.matrixWorld) : m.matrixWorld;
  const c = bb.getCenter(new T.Vector3()).applyMatrix4(mw), h = bb.getSize(new T.Vector3()).multiplyScalar(.5), e = mw.elements, ax = [];
  for (let i = 0; i < 3; i++) { const v = new T.Vector3(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]), l = v.length() || 1; ax.push(v.divideScalar(l)); h.setComponent(i, h.getComponent(i) * l + pad); }
  return { c, ax, h: [h.x, h.y, h.z] };
}
// the separating axis test of two boxes (Gottschalk et al. 1996, «OBBTree»): 15 axes; true when they overlap
function obbHit(A, B) {
  const t = new T.Vector3().subVectors(B.c, A.c), R = [], AR = [];
  for (let i = 0; i < 3; i++) { R[i] = []; AR[i] = []; for (let j = 0; j < 3; j++) { R[i][j] = A.ax[i].dot(B.ax[j]); AR[i][j] = Math.abs(R[i][j]) + 1e-6; } }
  const ta = [t.dot(A.ax[0]), t.dot(A.ax[1]), t.dot(A.ax[2])], a = A.h, b = B.h;
  for (let i = 0; i < 3; i++) if (Math.abs(ta[i]) > a[i] + b[0] * AR[i][0] + b[1] * AR[i][1] + b[2] * AR[i][2]) return false;
  for (let j = 0; j < 3; j++) if (Math.abs(ta[0] * R[0][j] + ta[1] * R[1][j] + ta[2] * R[2][j]) > a[0] * AR[0][j] + a[1] * AR[1][j] + a[2] * AR[2][j] + b[j]) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const i1 = (i + 1) % 3, i2 = (i + 2) % 3, j1 = (j + 1) % 3, j2 = (j + 2) % 3;
    if (Math.abs(ta[i2] * R[i1][j] - ta[i1] * R[i2][j]) > a[i1] * AR[i2][j] + a[i2] * AR[i1][j] + b[j1] * AR[i][j2] + b[j2] * AR[i][j1]) return false;
  }
  return true;
}
const TABLE_WORD = () => [[BENCH.backdrop, 'задник'], [BENCH.rack, 'стеллаж деталей'], [BENCH.stand, 'стенд моделей'], [BENCH.stdCab, 'шкаф стандарта'], [BENCH.g, 'консоль верстака'],
  [CRB.backdrop, 'задник стапеля'], [CRB.stand, 'стенд моделей'], [CRB.rack, 'стеллаж стапеля'], [CRB.g, 'консоль стапеля']];
function tableWord(m) { const W = TABLE_WORD(); for (let o = m; o; o = o.parent) for (const [g, w] of W) if (g && o === g) return w; return 'стойку цеха'; }
// what the weapon may not pass through: every visible mesh within reach of the axis, but the weapon, the table itself, the arms
function tableObstacles(sc, R) {
  const head = tableHead(sc), ax = head.getWorldPosition(new T.Vector3()), skip = new Set(), merged = new Set(BATCH.buckets.map(b => b.mesh));
  head.traverse(o => skip.add(o)); for (const a of ARMS.list) a.g.traverse(o => skip.add(o));
  if (sc === 'hand') { skip.add(viseBase); skip.add(visePost); }
  for (const pt of S.tray[sc]) if (pt.held || pt === S.grab) pt.mesh.traverse(o => skip.add(o));
  for (const f of S.flights || []) if (f.pt && f.pt.mesh) f.pt.mesh.traverse(o => skip.add(o));
  scene.updateMatrixWorld(); const out = [], wb = new T.Box3();
  scene.traverse(o => {
    if (!o.isMesh || skip.has(o) || merged.has(o) || !o.geometry || !o.geometry.attributes.position || o.isInstancedMesh) return;
    const mt = o.material; if (!mt || mt.visible === false || (mt.transparent && mt.opacity < .6)) return;
    for (let a = o; a; a = a.parent) if (!a.visible || skip.has(a)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); wb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const sz = wb.getSize(new T.Vector3()); if (Math.max(sz.x, sz.z) > 9 || Math.hypot(Math.max(wb.min.x - ax.x, 0, ax.x - wb.max.x), Math.max(wb.min.z - ax.z, 0, ax.z - wb.max.z)) > R) return;
    out.push({ m: o, B: obbOf(o, null, 0), wb: wb.clone() });
  });
  return out;
}
// the weapon's boxes in the head's frame with the slide taken out: the shape the table carries
function tableShape(sc) {
  const w = S.wpn[sc], head = tableHead(sc), sl = tableSlide(sc); if (!w || !w.housing) return null;
  head.updateMatrixWorld(true); const inv = new T.Matrix4().copy(head.matrixWorld).invert(), pad = sc === 'hand' ? .004 : .02, list = [], bb = new T.Box3();
  w.group.traverse(o => { if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || !o.visible || (o.material && o.material.visible === false)) return; const B = obbOf(o, inv, pad); B.c.sub(sl.position);
    B.r = Math.hypot(B.h[0], B.h[1], B.h[2]); if (B.r < .012 * U(sc)) return; list.push(B);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [-1, 1]) bb.expandByPoint(B.c.clone().addScaledVector(B.ax[0], sx * B.h[0]).addScaledVector(B.ax[1], sy * B.h[1]).addScaledVector(B.ax[2], sz * B.h[2])); });
  if (!list.length) return null;
  const mid = bb.getCenter(new T.Vector3()); let R = 0; for (const B of list) R = Math.max(R, Math.hypot(B.c.x - mid.x, B.c.z - mid.z) + Math.hypot(B.h[0], B.h[1], B.h[2]));
  return { list, mid, R, low: bb.min.y, high: bb.max.y };
}
// the first obstacle the shape touches with the table at angle a, the slide at s; null when clear
function tableHit(sc, shape, obs, a, s) {
  const head = tableHead(sc), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), hp = head.getWorldPosition(new T.Vector3());
  const moved = shape.list.map(B => ({ c: B.c.clone().add(s).applyQuaternion(q).add(hp), ax: B.ax.map(v => v.clone().applyQuaternion(q)), h: B.h, r: B.r }));
  for (const o of obs) { const wb = o.wb;
    for (const B of moved) { const c = B.c, r = B.r; if (c.x + r < wb.min.x || c.x - r > wb.max.x || c.y + r < wb.min.y || c.y - r > wb.max.y || c.z + r < wb.min.z || c.z - r > wb.max.z) continue; if (obbHit(B, o.B)) return o.m; } }
  return null;
}
// a planned move from the slide at s0 and angle a0 to s and a1; the order is the plan's: 'together' (the slide follows the
// turn), 'slide' (slide out, then turn), 'turn' (turn, then slide). Returns the first obstacle on the way, or null.
function tablePath(sc, shape, obs, pl) {
  const n = Math.max(2, Math.ceil(Math.abs(pl.a1 - pl.a0) / (Math.PI / 60))), m = 4, seq = [];
  if (pl.mode === 'together') for (let k = 1; k <= n; k++) seq.push([pl.s0.clone().lerp(pl.s, k / n), pl.a0 + (pl.a1 - pl.a0) * k / n]);
  else if (pl.mode === 'slide') { for (let k = 1; k <= m; k++) seq.push([pl.s0.clone().lerp(pl.s, k / m), pl.a0]); for (let k = 1; k <= n; k++) seq.push([pl.s, pl.a0 + (pl.a1 - pl.a0) * k / n]); }
  else { for (let k = 1; k <= n; k++) seq.push([pl.s0, pl.a0 + (pl.a1 - pl.a0) * k / n]); for (let k = 1; k <= m; k++) seq.push([pl.s0.clone().lerp(pl.s, k / m), pl.a1]); }
  for (const [sk, ak] of seq) { const hit = tableHit(sc, shape, obs, ak, sk); if (hit) return hit; }
  return null;
}
// where the slide goes for a turn: the weapon's middle over the axis, the column up by `lift` (ship only)
const tableMid = (shape, lift) => new T.Vector3(-shape.mid.x, lift, -shape.mid.z);
// at rest the slide is home; at the cradle the column holds the gun's lowest point above the carriage plate (10 cm)
// a gun too long for its place slides back toward its middle until it is clear of the door and the stand (S3 with a 4.4 m barrel)
function tableRest(sc, shape, obs, a = 0) {
  const y = sc === 'ship' && shape ? Math.max(0, .12 - shape.low) : 0; if (!shape || sc === 'hand') return new T.Vector3(0, y, 0);   // the vise holds the grip: it never slides at rest
  obs = obs || tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05);
  for (let k = 0; k <= 8; k++) { const s = new T.Vector3(-shape.mid.x * k / 8, y, -shape.mid.z * k / 8); if (!tableHit(sc, shape, obs, a, s)) return s; }
  return new T.Vector3(0, y, 0);
}
function tableLog(e) { TABLE.log.push(e); if (TABLE.log.length > 200) TABLE.log.shift(); }
function swivel(dir) {
  const sc = S.mode; if (!sc) return; const T0 = TABLE[sc], shape = tableShape(sc), head = tableHead(sc), sl = tableSlide(sc);
  // a full circle counts as home: the angles are taken back into one turn so they never pile up
  const TAU = Math.PI * 2; if (Math.abs(BV.swivel) > TAU - 1e-6 && Math.abs(head.rotation.y - BV.swivel) < 1e-3) { BV.swivel -= Math.sign(BV.swivel) * TAU; head.rotation.y = BV.swivel; }
  let a1 = Math.round((BV.swivel + dir * TABLE.step) / TABLE.step) * TABLE.step; const a0 = head.rotation.y, s0 = sl.position.clone(), home = Math.abs(a1 % TAU) < 1e-6;
  if (!shape) { T0.pl = { mode: 'turn', s0, s: new T.Vector3(), a0, a1 }; BV.swivel = a1; sfx('detent'); flag('swivel'); return; }
  const obs = tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05), rest = tableRest(sc, shape, obs, a1), plans = [];
  if (home) plans.push(...['together', 'turn', 'slide'].map(mode => ({ mode, s0, s: rest, a0, a1 })));
  else for (const lift of sc === 'ship' ? [rest.y, rest.y + .15, rest.y + .3, rest.y + .5, rest.y + .8, rest.y + 1.1] : [0]) {
    // the slide goes to the middle, or only as far toward it as this angle needs (a gun longer than the bay), or stays
    const s = tableMid(shape, lift), sr = rest.clone().setY(lift); plans.push({ mode: 'together', s0, s, a0, a1 }, { mode: 'slide', s0, s, a0, a1 }, { mode: 'turn', s0, s: new T.Vector3(s0.x, Math.max(s0.y, lift), s0.z), a0, a1 });
    if (sr.distanceTo(s) > .01) plans.push({ mode: 'together', s0, s: sr, a0, a1 }, { mode: 'slide', s0, s: sr, a0, a1 });
  }
  // the way back is always the way it came: the move that brought the table here, reversed, is tried first
  const h = T0.hist && T0.hist[T0.hist.length - 1];
  if (h && Math.abs(h.a - a1) < 1e-6 && Math.abs(h.to - a0) < 1e-3) plans.unshift({ mode: { together: 'together', slide: 'turn', turn: 'slide' }[h.mode], s0, s: h.s.clone(), a0, a1, back: true });
  let why = null;
  for (const pl of plans) { const hit = tablePath(sc, shape, obs, pl); if (!hit) return tableGo(sc, pl, a1); why = why || hit; }
  // home is always allowed: it is the pose the weapon was put in
  if (home) return tableGo(sc, plans[0], a1, 'forced');
  tableLog({ sc, a: a1, ok: false, why: tableWord(why) }); sfx('stop'); flag('swivel_stop');
  say(`Упор: дальше оружие задело бы ${tableWord(why)}. Длинное поворачивается не на полный круг; обойти его можно взглядом (мышь).`, 'error');
}
function tableGo(sc, pl, a1, note) {
  const T0 = TABLE[sc]; T0.hist = T0.hist || [];
  if (pl.back) T0.hist.pop(); else if (Math.abs(a1 % (Math.PI * 2)) < 1e-6) T0.hist = []; else { T0.hist.push({ a: pl.a0, s: pl.s0.clone(), mode: pl.mode, to: a1 }); if (T0.hist.length > 30) T0.hist.shift(); }
  T0.pl = pl; BV.swivel = a1; sfx('detent'); flag('swivel'); flag('swivel_' + sc); let n = 0; S.wpn[sc].group.traverse(o => { if (o.isMesh) n++; }); T0.n = n;
  tableLog({ sc, a: a1, lift: pl.s.y, mode: pl.mode, ok: true, note });
}
// the table moves the way it was planned; the slide's place follows the turn's progress, so the path is the checked one
function tableTick(sc, dt) {
  const head = tableHead(sc), sl = tableSlide(sc), T0 = TABLE[sc], k = Math.min(1, dt * 10);
  if (!T0.pl) T0.pl = { mode: 'slide', s0: sl.position.clone(), s: sl.position.clone(), a0: head.rotation.y, a1: head.rotation.y };
  const pl = T0.pl;
  const span = pl.a1 - pl.a0, f = () => Math.abs(span) < 1e-9 ? 1 : clamp((head.rotation.y - pl.a0) / span, 0, 1), turn = () => { head.rotation.y = lerp(head.rotation.y, pl.a1, k); if (Math.abs(head.rotation.y - pl.a1) < .002) head.rotation.y = pl.a1; };
  if (pl.mode === 'together') { turn(); sl.position.copy(pl.s0).lerp(pl.s, f()); }
  else if (pl.mode === 'slide') { sl.position.lerp(pl.s, k); if (sl.position.distanceTo(pl.s) < .002 * U(sc)) { sl.position.copy(pl.s); turn(); } }
  else { turn(); if (head.rotation.y === pl.a1) { sl.position.lerp(pl.s, k); if (sl.position.distanceTo(pl.s) < .001) sl.position.copy(pl.s); } }
  if (sc === 'ship') { const y = Math.max(.001, sl.position.y); cradleCol.scale.y = y; cradleCol.visible = y > .01; }
  // a part added while the table is turned can make the weapon reach the console: then the table goes home by itself;
  // at home the column follows the gun's lowest point as parts come and go
  T0.t = (T0.t || 0) - dt; if (T0.t > 0 || head.rotation.y !== pl.a1) return; T0.t = .5;
  let n = 0; S.wpn[sc].group.traverse(o => { if (o.isMesh) n++; }); if (n === T0.n) return; T0.n = n;
  const shape = tableShape(sc), s0 = sl.position.clone(), a0 = head.rotation.y, rest = tableRest(sc, shape, null, Math.round(a0 / (Math.PI * 2)) * Math.PI * 2);
  if (Math.abs(BV.swivel % (Math.PI * 2)) < 1e-6) { if (s0.distanceTo(rest) > .005) T0.pl = { mode: 'slide', s0, s: rest, a0, a1: a0 }; return; }
  if (!shape) return; const obs = tableObstacles(sc, shape.R + Math.hypot(shape.mid.x, shape.mid.z) + .05);
  if (!tableHit(sc, shape, obs, a0, s0)) return;
  const aH = Math.round(a0 / (Math.PI * 2)) * Math.PI * 2, cand = ['together', 'turn', 'slide'].map(mode => ({ mode, s0, s: rest, a0, a1: aH }));
  T0.pl = cand.find(c => !tablePath(sc, shape, obs, c)) || cand[0]; BV.swivel = aH; T0.hist = []; sfx('detent');
  say('Стол вернулся в ноль: с новой деталью оружие на этом угле задело бы консоль.');
}
// ---------- hovering a chain row lights its parts on the model (critique §4.6, ref. Gunsmith/Teardown highlights) ----------
// one accent, #F08A4B, on the parts and cables of that chain; empty sockets of the chain show as thin outlines
const CHAIN_SOCKS = { mount: null, feed: ['feed', 'action'], power: ['power'], signal: ['logic'], heat: ['cool', 'barrel'] };
const HI = { key: null, sc: null, swaps: [], rings: [], uids: [] };
const hiMat = std({ color: 0x4a3a30, metalness: .6, roughness: .4, emissive: 0xf08a4b, emissiveIntensity: .55 });
const hiCable = std({ color: 0xf08a4b, roughness: .4, metalness: .1, emissive: 0xf08a4b, emissiveIntensity: .6 });
const hiRingMat = new T.MeshBasicMaterial({ color: 0xf08a4b, transparent: true, opacity: .75, depthTest: false });
function chainUids(w, key) {
  const out = new Set(), socks = CHAIN_SOCKS[key];
  for (const k in w.parts) if (!socks || socks.includes(k)) out.add(w.parts[k].uid);
  if (key === 'power' || key === 'signal' || key === 'heat') for (const c of w.cables) if (c.link === key) { out.add(c.a[0]); out.add(c.b[0]); }
  if (key === 'signal' && w.housing) for (const c of w.cables) if (c.a[0] === w.housing.uid || c.b[0] === w.housing.uid) out.add(w.housing.uid);
  return [...out];
}
function hoverChain(key) {
  if (HI.key === key && HI.sc === S.mode) return;
  for (const [m, mat] of HI.swaps) m.material = mat; HI.swaps = [];
  for (const r of HI.rings) { r.parent && r.parent.remove(r); } HI.rings = []; HI.uids = [];
  HI.key = key; HI.sc = S.mode; if (!key || !S.mode) { HI.key = null; return; }
  const w = S.wpn[S.mode]; if (!w.housing) return;
  HI.uids = chainUids(w, key);
  for (const uid of HI.uids) { const pt = partByUid(w, uid); if (!pt || pt === w.housing) continue; pt.mesh.traverse(c => { if (c.isMesh && !c.userData.tag) { HI.swaps.push([c, c.material]); c.material = hiMat; } }); }
  for (const c of w.cables) if (c.link === key && c.mesh) { HI.swaps.push([c.mesh, c.mesh.material]); c.mesh.material = hiCable; }
  const socks = CHAIN_SOCKS[key] || socketsOf(w), u = U(w.scale);
  for (const sock of socks) {
    if (w.parts[sock]) continue; const s = socketPos(w, sock); if (!s) continue;
    const r = new T.Mesh(new T.TorusGeometry(.02 * u, .0012 * u, 6, 32), hiRingMat); r.renderOrder = 6;
    r.position.set(s[0] + s[3] * .008 * u, s[1] + s[4] * .008 * u, s[2] + s[5] * .008 * u); r.lookAt(new T.Vector3(s[3], s[4], s[5]).add(r.position));
    w.group.add(r); HI.rings.push(r);
  }
  sfx('tick', .7);
}
// screen point of a chain's first part, for the callout line from the panel row
function chainScreen() {
  if (!HI.key || !S.mode) return null; const w = S.wpn[S.mode];
  const pt = HI.uids.map(u => partByUid(w, u)).find(p => p && p !== w.housing) || (HI.rings[0] && { mesh: HI.rings[0] });
  if (!pt) return null; const v = pt.mesh.getWorldPosition(new T.Vector3()).project(camera);
  return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, empty: !HI.uids.length };
}
// sockets show as rings when a part in the hand fits them
function ringMesh(w, sock) {
  const u = U(w.scale), s = socketPos(w, sock); if (!s) return null;
  const g = new T.Group(), r = new T.Mesh(new T.TorusGeometry(.016 * u, .0022 * u, 6, 28), new T.MeshBasicMaterial({ color: 0x8fd3e0, transparent: true, opacity: .8, depthTest: false }));
  r.renderOrder = 5; g.add(r); r.visible = w.scale !== 'hand' || BENCH.tier === 'center';   // frontier: the socket answers a click, nothing glows
  const hit = new T.Mesh(new T.SphereGeometry(.03 * u, 8, 6), HIDE); g.add(hit);
  g.position.set(s[0] + s[3] * .01 * u, s[1] + s[4] * .01 * u, s[2] + s[5] * .01 * u); r.lookAt(new T.Vector3(s[3], s[4], s[5]).add(r.position));
  hit.userData.pick = 'sock:' + sock; hit.userData.pri = 4; benchPick.push(hit); g.userData.ring = r; return g;
}
function hideRings(w) { for (const k in w.rings) { bunpick(w.rings[k]); const hit = w.rings[k].children[1]; const i = benchPick.indexOf(hit); if (i >= 0) benchPick.splice(i, 1); w.group.remove(w.rings[k]); } w.rings = {}; }
function showRings() {
  const sc = S.mode; if (!sc) return; const w = S.wpn[sc]; hideRings(w);
  if (!w.housing) return;
  // nothing in hand at the hand bench: every empty socket shows a dim ring to pick, the chosen one a bright one (ТЗ 4.4)
  if (!S.grab) { if (sc !== 'hand') return; for (const sock of socketsOf(w)) { if (w.parts[sock]) continue; const g = ringMesh(w, sock); if (!g) continue; g.userData.ring.material.color.setHex(S.selSock === sock ? 0xF08A4B : 0x5f8f9b); g.userData.dim = S.selSock !== sock; w.group.add(g); w.rings[sock] = g; } return; }
  for (const sock of socketsOf(w)) { if (w.parts[sock] || !accepts(sock, S.grab)) continue; const g = ringMesh(w, sock); if (g) { w.group.add(g); w.rings[sock] = g; } }
}
// which rack rows can fill a socket: the roles of what the socket accepts
const ACC_ROW = { barrel: 'barrel', emitter: 'barrel', rails: 'barrel', action: 'action', feed: 'feed', power: 'power', cap: 'power', cooler: 'cool', logic: 'logic', optic: 'optic', stock: 'stock', brake: 'muzzle', coil: 'muzzle', lens: 'muzzle', shroud: 'shroud' };
function rowsFor(sock) { return [...new Set((SOCK[sock] ? SOCK[sock].acc : []).map(a => ACC_ROW[a]).filter(Boolean))]; }
// Kardex pick-to-light: the chosen socket lights its rows on the rack and dims the rest; the parts that fit it get a lamp
function selectSocket(sock) {
  S.selSock = S.selSock === sock ? null : sock; sfx('tick', .8); rackLights(); showRings(); mark('bench', 'goal');
  if (!S.selSock) return say('Гнездо снято с выбора.');
  const w = S.wpn.hand, fit = S.tray.hand.filter(p => !p.held && accepts(sock, p) && (sock !== 'barrel' || !(p.type === 'barrel' || p.type === 'rails') || p.p.len <= housingDef('hand', w.housing.p.size).max + 1e-6));
  say(`${SOCK[sock].name[0].toUpperCase() + SOCK[sock].name.slice(1)}: на стойке горят ряды «${rowsFor(sock).map(r => rackRow(r).name).join('», «')}», подходят ${fit.length} ${fit.length === 1 ? 'деталь' : fit.length < 5 && fit.length ? 'детали' : 'деталей'}${fit.some(p => p.drawer) ? ', часть в ящике' : ''}. Нажми на деталь — рука поднесёт её сюда.`);
}
const ROW_LIT = new T.MeshBasicMaterial({ color: 0x9fe9f7 }), ROW_DIM = new T.MeshBasicMaterial({ color: 0x3c5a63 }), ROW_OFF = new T.MeshBasicMaterial({ color: 0x1b2328 });
const FIT_LAMP = new T.MeshBasicMaterial({ color: 0xF08A4B, transparent: true, opacity: .85, depthWrite: false });
function rackLights() {
  if (BENCH.tier !== 'center') return;   // the frontier rack has no lights: the player reads the rows by their labels
  const sel = S.mode === 'hand' && S.selSock ? rowsFor(S.selSock) : null;
  for (const r of BENCH.rows) r.strip.material = !sel ? ROW_DIM : sel.includes(r.role) ? ROW_LIT : ROW_OFF;
  for (const pt of S.tray.hand) { const fit = sel && !pt.held && accepts(S.selSock, pt); if (fit && !pt._lamp) { const l = new T.Mesh(new T.PlaneGeometry(.018, .006), FIT_LAMP); l.userData.tag = 1; l.rotation.x = -Math.PI / 2; pt._lamp = l; } if (pt._lamp) { if (fit && pt.mesh.parent && !pt.drawer) { const row = pt.mesh.parent; if (pt._lamp.parent !== row) row.add(pt._lamp); pt._lamp.position.set(pt.mesh.position.x, .0125, (row === pt.mesh.parent ? rackRow(roleOf(pt)).d / 2 : 0) - .002); pt._lamp.visible = true; } else pt._lamp.visible = false; } }
}
// hovering a part on the rack: its contour shows on the weapon where it would sit (ТЗ 4.4: голограмма — только контур посадки)
let rackGhost = null, rackGhostFor = null;
function rackHover(id) {
  const w = S.wpn.hand, pt = id && id.startsWith('tray:') && S.mode === 'hand' && !S.grab && BENCH.tier === 'center' ? S.tray.hand.find(p => p.uid === +id.slice(5)) : null;
  const sock = pt && !pt.held && w.housing ? (S.selSock && !w.parts[S.selSock] && accepts(S.selSock, pt) ? S.selSock : socketsOf(w).find(s => !w.parts[s] && accepts(s, pt))) : null;
  const key = pt && sock ? pt.uid + ':' + sock : null; if (key === rackGhostFor) return;
  if (rackGhost) { rackGhost.parent && rackGhost.parent.remove(rackGhost); rackGhost = null; } rackGhostFor = key; if (!key) return;
  rackGhost = pt.std ? buildPartMesh(null, 'hand', pt.std, {}, null, 500, true) : buildPartMesh(pt.type, 'hand', null, pt.p, pt.mat, pt.q, true);
  rackGhost.traverse(c => { if (c.isMesh) c.material = GHOST_M; }); const s = socketPos(w, sock); rackGhost.position.set(s[0], s[1], s[2]); w.group.add(rackGhost); sfx('tick', .9);
}
// for the test: the smallest clear gap between any two parts lying on the rack, worked in the rack's own frame
function rackGap() {
  const inv = new T.Matrix4().copy(BENCH.rack.matrixWorld).invert(), q = new T.Box3(), m = new T.Matrix4(); BENCH.rack.updateMatrixWorld(true);
  const bx = S.tray.hand.filter(p => !p.held && !p.drawer && p.mesh.parent && BENCH.rows.some(r => r.g === p.mesh.parent)).map(p => { const b = new T.Box3(); p.mesh.updateMatrixWorld(true); p.mesh.traverse(c => { if (c.isMesh && c.geometry && !c.userData.tag) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); m.multiplyMatrices(inv, c.matrixWorld); q.copy(c.geometry.boundingBox).applyMatrix4(m); b.union(q); } }); return [p, b]; });
  let min = 1e9, pair = null; for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) { const a = bx[i][1], b = bx[j][1], g = Math.max(a.min.x - b.max.x, b.min.x - a.max.x, a.min.y - b.max.y, b.min.y - a.max.y, a.min.z - b.max.z, b.min.z - a.max.z); if (g < min) { min = g; pair = [bx[i][0].name, bx[j][0].name]; } }
  return { n: bx.length, min: +(min * 1000).toFixed(1), pair };
}
// the drawer slides out toward the player and its variants can be picked; closed, nothing inside answers a click
function drawerAct() {
  BENCH.drawerOpen = !BENCH.drawerOpen; sfx('slide', .5); layoutTray('hand'); mark('bench');
  say(BENCH.drawerOpen ? `Ящик вариантов открыт: ${BENCH.drawerN || 0} ${(BENCH.drawerN || 0) === 1 ? 'деталь' : 'деталей'}. Нажми на деталь — она встанет в свой ряд стойки, лишняя из ряда уйдёт в ящик.` : 'Ящик закрыт.');
}
// a variant from the drawer goes to the front of its row: the row's last one makes room and goes into the drawer
function fromDrawer(pt) {
  const L = S.tray.hand, i = L.indexOf(pt); L.splice(i, 1); const first = L.findIndex(p => roleOf(p) === roleOf(pt)); L.splice(first < 0 ? L.length : first, 0, pt);
  sfx('pick'); layoutTray('hand'); say(`${pt.name} на стойке, в ряду «${rackRow(roleOf(pt)).name}».`);
}
// ---------- installing ----------
// ТЗ 4.2: at the hand bench taking a part from the rack sends it to the weapon by its own arm (centre) and holds it
// at its socket, a few centimetres out along the way it goes in; the player inserts it. Several parts may wait at
// once, each in its own arm. A click on a waiting part sends it back to the rack.
function presentPose(w, pt, sock) { const s = socketPos(w, sock), u = U(w.scale); return new T.Vector3(s[0], s[1], s[2]).add(new T.Vector3(s[3], s[4], s[5]).multiplyScalar(.075 * u)); }
function backToRack(pt) { pt.held = false; pt.presentSock = null; if (S.grab === pt) S.grab = null; pt._onRack = () => armRelease(pt); layoutTray('hand'); showRings(); hoverGhost(null); mark('bench', 'goal'); }
function benchClickTray(uid) {
  const sc = S.mode, pt = S.tray[sc].find(p => p.uid === uid); if (!pt) return;
  // a variant from the drawer: with the drawer shut (a script) it is taken straight from it; open, a click puts it in its row
  if (sc === 'hand' && pt.drawer && BENCH.drawerOpen && !S.selSock) return fromDrawer(pt);
  if (sc === 'hand' && pt.held) { if (S.grab === pt) return backToRack(pt); S.grab = pt; showRings(); sfx('tick', .6); return say(`${pt.name}: снова в работе. Нажми на кольцо гнезда.`); }
  if (S.grab === pt) { S.grab = null; layoutTray(sc); showRings(); return; }
  if (S.grab && sc !== 'hand') layoutTray(sc);
  const w = S.wpn[sc];
  if (pt.type === 'housing' && !pt.std) {
    if (w.housing) return say('В тисках уже есть корпус. Сними его сборку целиком, чтобы поставить другой.', 'error');
    trayRemove(pt); return installHousing(w, pt);
  }
  if (!w.housing) return say(`Сначала корпус: ${sc === 'hand' ? 'фрезерный станок' : 'крупный центр'}. Без корпуса деталям не во что вставать.`, 'error');
  if (sc === 'hand') {
    const free = socketsOf(w).filter(s => !w.parts[s] && accepts(s, pt) && !S.tray.hand.some(q => q !== pt && q.held && q.presentSock === s));
    if (!free.length) { S.grab = pt; showRings(); S.grab = null; const sock = slotOf(pt); return say(socketsOf(w).some(s => accepts(s, pt)) ? `Гнездо для «${lc(pt.name)}» уже занято или к нему уже поднесена деталь.` : sock === 'muzzle' ? 'Дульное гнездо появится, когда встанет ствол.' : `В этой раме нет гнезда для «${lc(pt.name)}»: ${sock === 'stock' ? 'у пистолетной нет приклада' : sock === 'cap' || sock === 'cooler' ? 'нужна рама крупнее' : 'возьми другую раму'}.`, 'error'); }
    const sock = S.selSock && free.includes(S.selSock) ? S.selSock : free[0];
    pt.held = true; pt.presentSock = sock; S.grab = pt; sfx('pick'); armTake(pt, 'bring', { parent: w.group, p: presentPose(w, pt, sock) }); layoutTray('hand');
    if (BENCH.tier === 'center') flyPart(pt, w.group, presentPose(w, pt, sock), new T.Quaternion(), 1, { list: w.anim, delay: .3, kind: 'present' });
    else { lieFlat(pt); const q1 = pt.mesh.quaternion.clone(), L = pt._lie, n = S.tray.hand.filter(q => q.held && q !== pt).length; pt.mesh.quaternion.identity(); flyPart(pt, scene, new T.Vector3(BENCH.pad.x - .3 + (n % 4) * .2 - L.rc.x, SB.y + .01 + L.th / 2 - L.rc.y, BENCH.pad.z - L.rc.z), q1, 1, { list: w.anim, kind: 'present' }); }
    showRings(); mark('bench');
    return say(`${pt.name}: ${BENCH.tier === 'center' ? 'рука подносит к гнезду' : 'кладу у тисков'} (${SOCK[sock].name}). Вставь: нажми на кольцо.`);
  }
  S.grab = pt; sfx('pick'); pt.mesh.position.y += .035 * U(sc); showRings();
  const fit = Object.keys(w.rings);
  if (!fit.length) { const sock = slotOf(pt); say(socketsOf(w).some(s => accepts(s, pt)) ? `Гнездо для «${lc(pt.name)}» уже занято.` : sock === 'muzzle' ? 'Дульное гнездо появится, когда встанет ствол.' : `В этом корпусе нет гнезда для «${lc(pt.name)}»: ${sock === 'stock' ? 'у пистолетного нет приклада' : sock === 'cap' || sock === 'cooler' ? 'нужен корпус крупнее' : 'возьми другой корпус'}.`, 'error'); }
  else say(`${pt.name}: подходит в ${fit.map(s => SOCK[s].name).join(', ')}. Наведи на кольцо и нажми.`);
  mark('bench');
}
function installHousing(w, pt) {
  w.housing = pt; pt.where = 'bench';
  const H = housingDef(w.scale, pt.p.size);
  if (w.scale === 'hand') w.group.position.set(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008); else w.group.position.set(0, H.dims[1] * 1.95, 0);
  if (w.scale === 'hand') { armTake(pt, 'frame', { parent: w.group, p: new T.Vector3() }); flyPart(pt, w.group, new T.Vector3(), new T.Quaternion(), 1, { list: w.anim, delay: BENCH.tier === 'center' ? .3 : 0, kind: 'vise', done: () => { sfx('vise'); after(.15, () => armRelease(pt)); } }); }
  else { pt.mesh.rotation.set(0, 0, 0); pt.mesh.scale.setScalar(1); w.group.add(pt.mesh); pt.mesh.position.set(0, .8, 0); w.anim.push({ pt, from: pt.mesh.position.clone(), to: new T.Vector3(), t: 0, dur: .8, done: () => sfx('snap_heavy') }); }
  pt.ports = Object.assign({ trig: ['signal', 'out', H.trig[0], H.trig[1], H.trig[2]] }, pt.ports);
  addFixtures(w, pt); bpick(pt.mesh, 'inst:' + pt.uid, 1); refixPick(pt);
  flag('vise_' + w.scale); mark('bench', 'goal', 'course'); showRings();
  say(`${pt.name} ${w.scale === 'hand' ? 'зажат в тисках' : 'на стапеле'}. Гнёзда: ${socketsOf(w).map(s => SOCK[s].name.replace('гнездо ', '')).join(', ')}. Длина ствола до ${w.scale === 'hand' ? Math.round(H.max * 100) + ' см' : fmt(H.max, 1) + ' м'}.`);
}
function installTo(sock) {
  const sc = S.mode, w = S.wpn[sc], pt = S.grab; if (sc === 'hand' && !pt) return w.housing && socketsOf(w).includes(sock) && !w.parts[sock] ? selectSocket(sock) : undefined;
  if (!pt || !w.rings[sock]) return;
  const s = socketPos(w, sock), H = housingDef(w.scale, w.housing.p.size);
  if (sock === 'barrel' && (pt.type === 'barrel' || pt.type === 'rails') && pt.p.len > H.max + 1e-6) return say(`Не влезет: ${lc(pt.name)} длиннее, чем держит ${lc(w.housing.name)} (${w.scale === 'hand' ? Math.round(H.max * 100) + ' см' : fmt(H.max, 1) + ' м'}). Нужен корпус крупнее.`, 'error');
  if (sock === 'shroud' && !w.parts.barrel) return say('Кожух ставится последним: он снимает мерку с того, что стоит в раме. Сначала ствол, эмиттер или рельсы.', 'error');
  if (sock === 'barrel' && pt.type === 'rails' && w.scale === 'hand' && w.housing.p.size < 2) return say('Рельсы не встанут в пистолетный корпус: им нужно гнездо накопителя. Карабинный или тяжёлый.', 'error');
  const src0 = pt.mesh.position.clone(); S.grab = null; pt.held = false; pt.presentSock = null; trayRemove(pt); hideRings(w); hoverGhost(null); S.selSock = null;
  if (pt.kg > HEAVY_KG) return craneInstall(w, pt, sock, src0);
  seat(w, pt, sock);
}
function seat(w, pt, sock) {
  const s = socketPos(w, sock), u = U(w.scale);
  w.parts[sock] = pt; pt.where = 'bench'; pt.sock = sock;
  const to = new T.Vector3(s[0], s[1], s[2]), from = to.clone().add(new T.Vector3(s[3], s[4], s[5]).multiplyScalar(.12 * u));
  const link = sock === 'power' ? 'snap_power' : w.scale === 'ship' ? 'snap_heavy' : sock === 'feed' ? 'clack' : 'snap_mount';
  // the hand bench: the part goes in from where it is now (the arm's hold, or the rack) along its socket's way in
  if (w.scale === 'hand' && rooted(pt.mesh)) { sfx('slide', .5); if (!armsOf(pt).length) armTake(pt, 'seat'); flyPart(pt, w.group, to, new T.Quaternion(), 1, { list: w.anim, kind: 'seat', arc: 0, done: () => { sfx(link); rumble(40, .3); if (pt.std && pt.screws.length === 0) flag('snap_std'); if (!pt.screws.length) after(.15, () => armRelease(pt)); if (pt.screws.length) screwLook(pt, 0); rebuildCables(w); } }); }
  else { pt.mesh.rotation.set(0, 0, 0); pt.mesh.scale.setScalar(1); w.group.add(pt.mesh); pt.mesh.position.copy(from); sfx('slide', .5);
    w.anim.push({ pt, from, to, t: 0, dur: w.scale === 'hand' ? .32 : .7, done: () => { sfx(link); rumble(40, .3); if (pt.std && pt.screws.length === 0) flag('snap_std'); } }); }
  if (pt.std && !pt.screws.length) pt.screws = [];
  addFixtures(w, pt); bpick(pt.mesh, 'inst:' + pt.uid, 1); refixPick(pt);
  // a part above the muzzle socket moves if the barrel changes; a new barrel keeps its muzzle part attached
  if (sock === 'barrel' && w.parts.muzzle) placeMuzzle(w);
  flag('installed'); flag('installed_' + (pt.std ? STD[pt.std].slot : pt.type)); showRings();
  if (w.scale === 'hand' && w.parts.shroud) { const r = refitShroud(w); if (sock === 'shroud') { flag('shroud'); say(`Кожух раскрылся по раме: роль — ${lc(r)}. Её считает игра по деталям, в паспорт она попадёт при снятии.`); } }
  mark('bench', 'goal', 'course');
  const c = compute(w), hint = c.mode ? '' : '';
  say(`${pt.name} в гнезде.${pt.screws.length ? ` ${pt.screws.length} винт${pt.screws.length > 1 ? (pt.screws.length < 5 ? 'а' : 'ов') : ''}: держи ЛКМ на винте и отпусти в зелёной зоне.` : ' Стандарт встаёт защёлкой, без винтов.'}${hint}`);
}
function placeMuzzle(w) { const m = w.parts.muzzle, s = socketPos(w, 'muzzle'); if (m && s) { m.mesh.position.set(s[0], s[1], s[2]); rebuildCables(w); } }
function craneInstall(w, pt, sock, src) {
  if (craneBusy()) { trayAdd('ship', pt); return say('Таль занята.', 'error'); }
  const s = socketPos(w, sock); w.group.updateMatrixWorld(true);
  const dst = w.group.localToWorld(new T.Vector3(s[0], s[1], s[2])); src = rooted(pt.mesh) ? pt.mesh.getWorldPosition(new T.Vector3()) : src;
  scene.attach(pt.mesh);
  crane.anim = [{ x: src.x, z: src.z, y: 3.4 }, { x: src.x, z: src.z, y: src.y + .6, then: () => { scene.remove(pt.mesh); craneGrab(pt); } }, { x: src.x, z: src.z, y: 3.6 }, { x: dst.x, z: dst.z, y: 3.6 },
    { x: dst.x, z: dst.z, y: dst.y + 1.2, then: () => { craneLoad.remove(pt.mesh); crane.load = null; seat(w, pt, sock); } }, { x: dst.x, z: dst.z, y: 4.4 }];
  say(`${pt.name}, ${pt.kg} кг: таль поднимает с стеллаж стапеляа и опускает в ${SOCK[sock].name}.`); mark('goal');
}
// screws, ports: little meshes on the part, pickable at the bench
function addFixtures(w, pt) {
  const u = U(w.scale);
  pt.screws.forEach((s, i) => {
    if (s.mesh) pt.mesh.remove(s.mesh);
    const g = new T.Group(), head = cyl(.0036 * u, .0035 * u, matFor('steel', 860), 0, 0, 0, 'y', g, 6); cyl(.0008 * u, .0036 * u, M.black, 0, .0018 * u, 0, 'x', g, 4);
    g.position.set(s.pos[0], s.pos[1], s.pos[2]); const n = new T.Vector3(s.pos[3], s.pos[4], s.pos[5]); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n);
    g.userData.base = g.position.clone(); g.userData.n = n; s.mesh = g; pt.mesh.add(g); screwLook(pt, i);
  });
  for (const pid in pt.ports) {
    const [link, dir, x, y, z] = pt.ports[pid], m = new T.Mesh(new T.SphereGeometry((dir === 'out' ? .0042 : .0036) * u, 10, 8), PORT_MAT[link] || (PORT_MAT[link] = new T.MeshStandardMaterial({ color: LINKS[link].col, roughness: .35, metalness: .3, emissive: LINKS[link].col, emissiveIntensity: .25 })));
    m.position.set(x, y, z); pt.mesh.add(m); (pt.portMesh = pt.portMesh || {})[pid] = m;
  }
}
function refixPick(pt) {
  pt.screws.forEach((s, i) => { bunpick(s.mesh); bpick(s.mesh, `screw:${pt.uid}:${i}`, 3); });
  for (const pid in (pt.portMesh || {})) { bunpick(pt.portMesh[pid]); bpick(pt.portMesh[pid], `port:${pt.uid}:${pid}`, 3); }
}
const SCREW_COL = { out: 0x9aa1a9, loose: 0xf2b45a, ok: 0x7fc89a, strip: 0xe0644a }, SCREW_MAT = {}, PORT_MAT = {};
function screwLook(pt, i) {
  const s = pt.screws[i], g = s.mesh, u = U(pt.scale); if (!g) return;
  const lift = s.state === 'out' ? .006 : s.state === 'strip' ? .003 : clamp(1 - s.t / .87, 0, 1) * .005;
  g.position.copy(g.userData.base).addScaledVector(g.userData.n, lift * u); g.rotation.y = 0; g.rotateY(s.t * 9);
  // one material per state (and bench on or off) shared by every screw: a clone per screw was a draw call per screw
  const head = g.children[0], mk = s.state + (S.mode ? ':b' : ':o');
  head.material = SCREW_MAT[mk] || (SCREW_MAT[mk] = (() => { const m = matFor('steel', 860).clone(); m.emissive = new T.Color(SCREW_COL[s.state]); m.emissiveIntensity = S.mode ? .55 : 0; return m; })());
  // a loose part sits a hair proud of its socket: the eye sees it before the panel says it
  if (pt.sock && pt.where === 'bench') { const w = S.wpn[pt.scale], so = socketPos(w, pt.sock); if (so && !w.anim.some(a => a.pt === pt)) { const off = seatOff(pt) + (S.mode ? LOOK.xT * .07 : 0); pt.mesh.position.set(so[0] + so[3] * off * u, so[1] + so[4] * off * u, so[2] + so[5] * off * u); } }
}
function partByUidAny(uid) { for (const sc of ['hand', 'ship']) { const w = S.wpn[sc]; if (w.housing && w.housing.uid === uid) return w.housing; for (const k in w.parts) if (w.parts[k].uid === uid) return w.parts[k]; } return null; }
// ---------- screws: torque by hand ----------
const TORQ = { ok0: .78, ok1: .96, strip: 1.04 };
function screwPress(uid, i, dir, all) {
  const pt = partByUidAny(uid); if (!pt) return; const s = pt.screws[i];
  if (dir > 0 && s.state === 'strip') return say('Резьба сорвана. Выкрути винт (держи ПКМ): возьму новый из ящика.', 'error');
  if (dir > 0 && S.skill.screw) {
    if (pt !== S.wpn[pt.scale].housing && BENCH.tier === 'center') { if (!armsOf(pt).length) armTake(pt, 'torque'); armLock(pt, true); }
    const list = all ? pt.screws.map((x, k) => k).filter(k => pt.screws[k].state !== 'strip') : [i];
    list.forEach((k, n) => after(n * .12, () => { const x = pt.screws[k]; x.t = .87 + (rand() - .5) * .03; x.state = 'ok'; screwLook(pt, k); sfx('seat'); driverTo(pt, k); afterScrew(pt); }));
    return;
  }
  if (dir < 0 && all) { pt.screws.forEach((x, k) => after(k * .1, () => { x.t = 0; x.state = 'out'; screwLook(pt, k); sfx('tick', .2); afterScrew(pt); })); return; }
  S.hold = { kind: 'screw', pt, i, dir, t: 0, tick: 0 }; driverTo(pt, i); mark('bench');
  // under the driver the part is held rigid: the arm that brought it, or a fresh one if it had already let go
  if (pt !== S.wpn[pt.scale].housing && BENCH.tier === 'center') { if (!armsOf(pt).length) armTake(pt, 'torque'); armLock(pt, true); }
}
// The screw resists (critique §4.8): it runs free up to 60% of the moment, then turns at 35% of the speed, so the green
// zone lasts about 0.57 s instead of 0.2 s. The ratchet clicks faster as the moment builds (90 → 35 ms), and the thread
// can only strip after 1.6 s of holding: a slip is a choice to keep pushing, not a frame missed.
const TORQ_KNEE = .6, TORQ_SLOW = .35;
function torqueRate(scale, t, dir) { const b = SC[scale].torque; return dir < 0 ? b * 2 : t < TORQ_KNEE ? b : b * TORQ_SLOW; }
function holdFor(scale, target) { const b = SC[scale].torque; return target <= TORQ_KNEE ? target / b : TORQ_KNEE / b + (target - TORQ_KNEE) / (b * TORQ_SLOW); }
function screwTick(dt) {
  const h = S.hold, s = h.pt.screws[h.i];
  s.t = clamp(s.t + h.dir * torqueRate(h.pt.scale, s.t, h.dir) * dt, 0, 1.2); h.t += dt;
  if (s.state === 'out' && s.t > 0) s.state = 'loose';
  const k = clamp((s.t - TORQ_KNEE) / (TORQ.ok1 - TORQ_KNEE), 0, 1), gap = h.dir < 0 ? .07 : .09 - .055 * k;
  h.clk = (h.clk || 0) + dt; if (h.clk >= gap) { h.clk = 0; sfx('tick', s.t); (h.clicks || (h.clicks = [])).push(h.t); }
  // the driver breaks away once at the green line: a sharper click, a 2 mm nudge of the bit, a short rumble
  if (h.dir > 0 && !h.stop && s.t >= TORQ.ok0) { h.stop = true; sfx('stop'); rumble(25, .5); const off = new T.Vector3(0, -.002 * U(h.pt.scale), 0).applyQuaternion(driver.quaternion); driver.position.add(off); after(.08, () => driver.position.sub(off)); }
  if (h.dir > 0 && s.t > TORQ.strip && h.t >= 1.6) { S.shake = .3; s.state = 'strip'; s.t = .4; S.hold = null; sfx('strip'); sfx('grind'); rumble(120, .9); screwLook(h.pt, h.i); afterScrew(h.pt); flag('stripped'); return say('Хруст: резьба сорвана. Перетянул. Выкрути винт (держи ПКМ), поставлю новый.', 'error'); }
  if (h.dir < 0 && s.t <= 0) { s.state = 'out'; S.hold = null; sfx('unplug'); screwLook(h.pt, h.i); afterScrew(h.pt); return; }
  screwLook(h.pt, h.i); mark('lens');
}
function screwRelease() {
  const h = S.hold; S.hold = null; S.lastClicks = h.clicks || []; const s = h.pt.screws[h.i];
  if (h.dir < 0) { if (s.state === 'strip') { s.state = 'out'; s.t = 0; say('Сорванный винт выкручен, новый из ящика на полке.'); } afterScrew(h.pt); return; }
  if (s.t < .05) { s.state = 'out'; s.t = 0; }
  else if (s.t < TORQ.ok0) { s.state = 'loose'; say(`Недотянут: ${Math.round(s.t * 100)}%. Зелёная зона 78–96%.`); }
  else { s.state = 'ok'; sfx('seat'); S.shake = Math.max(S.shake, .14); if (s.t > TORQ.ok1) say(`Перетянут: ${Math.round(s.t * 100)}%. Держит, но для рельс неровно.`); else { S.skill.good++; if (S.skill.good === 6 && !S.skill.screw) { S.skill.screw = true; sfx('win'); flag('screw_skill'); say('Рука запомнила момент. Теперь клик довинчивает в зелёную зону сразу, Shift+клик — все винты узла, X — быстрая разборка.'); } } }
  screwLook(h.pt, h.i); afterScrew(h.pt);
}
function afterScrew(pt) {
  if (pt.screws.length && pt.screws.every(s => s.state === 'ok')) { flag('screwed'); flag('screwed_' + pt.scale); if (armsOf(pt).length && !(S.hold && S.hold.pt === pt)) { armLock(pt, false); after(.2, () => { if (screwState(pt) === 'ok' && pt.where === 'bench') armRelease(pt); }); } }
  if (S.mode) { const w = S.wpn[S.mode]; const c = compute(w); if (c.chains.mount && c.chains.mount.state === 'ok' && Object.keys(w.parts).length) flag('mount_ok'); if (c.mode === 'rail' && c.st.align >= .8) flag('aligned'); }
  if (pt.where === 'bench') rebuildCables(S.wpn[pt.scale]); driverHomeSoon(); mark('bench', 'course', 'goal');
}
let driverT = 0;
function driverTo(pt, i) { const s = pt.screws[i]; if (!s.mesh) return; s.mesh.updateMatrixWorld(true); const p = s.mesh.localToWorld(new T.Vector3(0, .085 * U(pt.scale), 0)); driver.position.copy(p); driver.quaternion.copy(s.mesh.getWorldQuaternion(new T.Quaternion())); driver.scale.setScalar(U(pt.scale)); driverT = 0; }
function driverHomeSoon() { driverT = 1.2; }
function driverHome() { driver.position.copy(driverRest); driver.rotation.set(0, 0, Math.PI / 2); driver.scale.setScalar(1); }
// ---------- removing ----------
function benchClickPart(uid) {
  const sc = S.mode, w = S.wpn[sc];
  if (S.grab) return say('В руке деталь: наведи на кольцо гнезда или нажми на неё на коврике, чтобы положить.', 'error');
  const pt = w.housing && w.housing.uid === uid ? w.housing : Object.values(w.parts).find(p => p.uid === uid); if (!pt) return;
  if (pt === w.housing) {
    if (Object.keys(w.parts).length) return say('Рама выйдет из тисков последней: сначала сними детали.', 'error');
    if (sc === 'hand') { armTake(pt, 'off'); pt._onRack = () => armRelease(pt); } else w.group.remove(pt.mesh);
    bunpick(pt.mesh); w.housing = null; w.cables.forEach(c => { w.group.remove(c.mesh); c.mesh.geometry.dispose(); }); w.cables = []; delete pt.ports.trig; if (pt.portMesh && pt.portMesh.trig) { pt.mesh.remove(pt.portMesh.trig); delete pt.portMesh.trig; }
    w.item = null; trayAdd(sc, pt); sfx('vise'); return say(`${pt.name} снят с ${sc === 'hand' ? 'тисков' : 'стапеля'}.`);
  }
  if (w.parts.shroud && pt !== w.parts.shroud) return say('Сначала сними кожух: он закрывает детали рамы.', 'error');
  if (pt.screws.some(s => s.state !== 'out')) return say(`${pt.name} держат винты: выкрути их (держи ПКМ на винте${S.skill.screw ? ', Shift+ПКМ — все' : ''}).`, 'error');
  if (pt.sock === 'barrel' && w.parts.muzzle) return say(`На стволе стоит ${lc(w.parts.muzzle.name)}: сначала сними его.`, 'error');
  uninstall(w, pt); sfx('slide', .3);
}
function uninstall(w, pt) {
  delete w.parts[pt.sock]; w.cables = w.cables.filter(c => { const keep = c.a[0] !== pt.uid && c.b[0] !== pt.uid; if (!keep) { w.group.remove(c.mesh); c.mesh.geometry.dispose(); } return keep; });
  bunpick(pt.mesh); pt.sock = null;
  if (w.scale === 'hand') { armTake(pt, 'off'); armLock(pt, false); pt._onRack = () => armRelease(pt); }
  // a heavy part leaves the cradle on the hoist, into its place on the rack; nothing over 25 kg floats (ТЗ принцип 3, ПВ-010)
  if (pt.kg > HEAVY_KG && !craneBusy()) craneToRack(pt); else if (pt.kg > HEAVY_KG) { scene.attach(pt.mesh); trayAdd('ship', pt); } else trayAdd(w.scale, pt);
  mark('bench', 'goal'); showRings(); if (w.scale === 'hand' && w.parts.shroud) refitShroud(w); if (pt.std === 'shroud') { for (const c of [...pt.mesh.children]) if (c.userData.shroud) pt.mesh.remove(c); for (const s of partGeo(null, {}, 'hand', 'shroud')) pt.mesh.add(geoMesh(s, weaponMat(specMat(s) || 'std'))); pt._lie = null; }
}
function quickStrip() {
  if (!S.mode) return; if (!S.skill.screw) return say('Быстрая разборка откроется, когда рука запомнит момент: шесть винтов в зелёную зону.', 'error');
  const w = S.wpn[S.mode], order = ['muzzle', ...Object.keys(w.parts).filter(k => k !== 'muzzle')];
  order.forEach(k => { const pt = w.parts[k]; if (!pt) return; pt.screws.forEach(s => { s.t = 0; s.state = 'out'; }); uninstall(w, pt); });
  sfx('ratchet'); say('Разобрано: все детали на коврике, корпус в тисках.');
}
// ---------- cables ----------
function portClick(uid, pid) {
  const sc = S.mode, w = S.wpn[sc], pt = partByUid(w, uid); if (!pt) return;
  const [link, dir] = pt.ports[pid];
  if (!S.cable) {
    // a connected input gets unplugged first
    const had = w.cables.filter(c => (c.a[0] === uid && c.a[1] === pid) || (c.b[0] === uid && c.b[1] === pid));
    if (had.length && dir === 'in') { had.forEach(c => removeCable(w, c)); sfx('unplug'); }
    S.cable = { uid, pid, link, dir }; sfx('click');
    return say(`${LINKS[link].name[0].toUpperCase() + LINKS[link].name.slice(1)}: ${dir === 'out' ? 'выход' : 'вход'} «${lc(pt.name)}». Нажми на ${dir === 'out' ? 'вход' : 'выход'} того же цвета.`);
  }
  const a = S.cable; S.cable = null;
  if (a.uid === uid && a.pid === pid) return say('Отменил.');
  if (a.link !== link) return say(`Цвета не совпадают: ${LINKS[a.link].name} и ${LINKS[link].name}. Красный к красному, синий к синему, жёлтый к жёлтому.`, 'error');
  if (a.dir === dir) return say(`Оба порта — ${dir === 'out' ? 'выходы' : 'входы'}. Кабель идёт от выхода (крупный шар) ко входу (малый).`, 'error');
  if (a.uid === uid) return say('Кабель на самого себя ничего не даст.', 'error');
  const from = a.dir === 'out' ? [a.uid, a.pid] : [uid, pid], to = a.dir === 'out' ? [uid, pid] : [a.uid, a.pid];
  w.cables.filter(c => c.b[0] === to[0] && c.b[1] === to[1]).forEach(c => removeCable(w, c));
  const c = { a: from, b: to, link, mesh: null }; w.cables.push(c); cableMesh(w, c);
  sfx('snap_' + link); flag('cable_' + link); flag('cable'); mark('bench', 'goal', 'course');
  const ch = compute(w).chains, key = link === 'power' ? 'power' : link === 'heat' ? 'heat' : 'signal';
  say(`Кабель ${LINKS[link].name}: ${lc(partByUid(w, from[0]).name)} → ${lc(partByUid(w, to[0]).name)}. ${ch[key] ? ch[key].text : ''}`);
}
function removeCable(w, c) { w.cables.splice(w.cables.indexOf(c), 1); bunpick(c.mesh); w.group.remove(c.mesh); c.mesh.geometry.dispose(); rebuildCables(w); mark('bench', 'course'); }
function portPos(w, uid, pid) { const pt = partByUid(w, uid), [, , x, y, z] = pt.ports[pid]; return new T.Vector3(x, y, z).add(pt.mesh.position); }
// cables read as cables (critique §4.9): 2.5× thicker, routed in an arc over the housing, not through it, with a plug at each end.
// One material per kind of link, made once; the old tube is freed when the cable is rebuilt.
const cableMats = {}, plugGeo = new T.CylinderGeometry(1, 1, 1, 10); plugGeo.rotateX(Math.PI / 2);
const plugMat = std({ color: 0x1e1f21, roughness: .6, metalness: .4 });
function cableMesh(w, c) {
  if (c.mesh) { bunpick(c.mesh); w.group.remove(c.mesh); c.mesh.geometry.dispose(); }
  const u = U(w.scale), a = portPos(w, c.a[0], c.a[1]), b = portPos(w, c.b[0], c.b[1]), d = a.distanceTo(b), r = LINKS[c.link].r * 2.5 * u;
  // the arc rises over the top of the housing: half its height plus a little, more for long runs
  const H = w.housing ? housingDef(w.scale, w.housing.p.size) : null, top = H ? H.dims[1] / 2 : 0;
  const side = c.link === 'power' ? 1 : c.link === 'heat' ? -1 : .4, lift = Math.max(top + .012 * u, Math.max(a.y, b.y) + .01 * u + d * .12);
  const a1 = a.clone(), b1 = b.clone(); a1.y += .012 * u; b1.y += .012 * u;
  const m1 = a.clone().lerp(b, .3), m2 = a.clone().lerp(b, .7); m1.y = m2.y = lift; m1.x += side * .014 * u; m2.x += side * .014 * u;
  const curve = new T.CatmullRomCurve3([a, a1, m1, m2, b1, b], false, 'centripetal'), geo = new T.TubeGeometry(curve, 40, r, 8, false);
  const mat = cableMats[c.link] || (cableMats[c.link] = new T.MeshStandardMaterial({ color: LINKS[c.link].col, roughness: .5, metalness: .05 }));
  c.mesh = new T.Mesh(geo, mat); c.mesh.castShadow = false;   // the plug and the arc read without a shadow; four tubes were four draw calls in every lamp redraw
  for (const [p, q] of [[a, a1], [b, b1]]) { const pl = new T.Mesh(plugGeo, plugMat); pl.scale.set(r * 1.9, r * 1.9, .012 * u); pl.position.copy(p).lerp(q, .5); pl.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), q.clone().sub(p).normalize()); c.mesh.add(pl); }
  w.group.add(c.mesh); bpick(c.mesh, 'cable:' + w.cables.indexOf(c), 2);
}
function rebuildCables(w) { w.cables.forEach(c => cableMesh(w, c)); }
function cableClick(i) { const w = S.wpn[S.mode], c = w.cables[i]; if (!c) return; removeCable(w, c); sfx('unplug'); say('Кабель снят.'); }
function setLogic(k, v) { const w = S.wpn[S.mode || 'hand']; w.logic[k] = v; sfx('detent'); if (k === 'cut' && v) flag('logic_cut'); if (k === 'auto' && v) flag('logic_auto'); if (k === 'mode') flag('logic_mode'); mark('bench', 'course'); }
// ---------- the example from the course: ghosts on the sockets ----------
let ghostG = null;
function showExample(on) {
  S.example = on; const sc = S.mode || 'hand', w = S.wpn[sc];
  if (ghostG) { ghostG.parent && ghostG.parent.remove(ghostG); ghostG = null; }
  const ex = lessonExample(); if (!on || !ex || ex.scale !== sc || (sc === 'hand' && BENCH.tier !== 'center')) { if (on && sc === 'hand' && BENCH.tier !== 'center') say('На фронтире голограмм нет: образец висит на стенде.'); mark('bench'); return; }
  ghostG = new T.Group(); w.group.add(ghostG);
  const size = w.housing ? w.housing.p.size : ex.size, tmp = { scale: sc, housing: { p: { size } }, parts: {} };
  if (!w.housing) ghostG.add(buildPartMesh('housing', sc, null, { size }, 'steel', 500, true));
  for (const [sock, type, p, sid] of ex.parts) {
    if (w.parts[sock]) continue;
    let s; if (sock === 'muzzle') { const bx = ex.parts.find(x => x[0] === 'barrel'); tmp.parts.barrel = w.parts.barrel || { type: bx[1], p: bx[2], scale: sc }; s = socketPos(tmp, 'muzzle'); } else s = socketPos(tmp, sock); if (!s) continue;
    const m = sid ? buildPartMesh(null, sc, sid, {}, null, 500, true) : buildPartMesh(type, sc, null, p || defaultParams(type, sc), 'steel', 500, true); m.position.set(s[0], s[1], s[2]); ghostG.add(m);
  }
  mark('bench');
}
// ---------- taking the build off the bench: it becomes a weapon with a passport ----------
const signature = w => JSON.stringify([w.housing && [w.housing.uid], Object.keys(w.parts).sort().map(k => [k, w.parts[k].uid, w.parts[k].screws.map(s => s.state)]), w.cables.map(c => [c.a, c.b]), w.logic]);
function takeOff() {
  const sc = S.mode || 'hand', w = S.wpn[sc];
  if (!w.housing) return say('На тисках пусто.', 'error');
  const c = compute(w);
  if (!c.mode) return say('Стрелять нечем: в гнезде ствола пусто (ствол, эмиттер или рельсы).', 'error');
  if (S.grab) { layoutTray(sc); S.grab = null; }
  hideRings(w); if (ghostG) showExample(false);
  let it = w.item; const sig = signature(w);
  if (!it) { it = { no: S.serial++, scale: sc, rev: 1, sig, log: [] }; S.items.push(it); }
  else if (it.sig !== sig) { it.rev++; it.sig = sig; it.measured = null; it.proof = null; it.stamp = null; it.broken = null; journal(`${it.name} №${it.no}: изменена сборка, редакция ${it.rev}.`); }
  it.w = w; it.c = c; it.kg = c.kg; it.name = weaponClass(w, c); it.role = weaponRole(w, c); it.plan = snapPlan(w);
  // the registry: a centre build gets the station's number once; a frontier build has none, and a registered thing changed at the frontier loses it
  if (!it.model) { const t = sc === 'ship' ? 'center' : BENCH.tier; if (t === 'frontier') { if (it.serial) { it.offReg = 'изменено на фронтире'; journal(`${it.name} №${it.no}: собран заново на фронтире, номер снят.`); } it.serial = null; it.tier = 'frontier'; } else if (!it.tier || it.tier === 'center') { it.tier = 'center'; if (!it.serial && !it.offReg) it.serial = 'КС4-' + pad(it.no); } } it.rows = statRows(c, sc); it.declared = JSON.parse(JSON.stringify(c.st)); it.mode = c.mode;
  it.parts = [w.housing, ...Object.values(w.parts)].map(partLine);
  it.mag = c.st.mag || 0; it.ammo = it.ammo === undefined || it.sig !== sig ? it.mag : Math.min(it.ammo, it.mag); it.wear = it.wear || 0;
  w.item = it; it.group = w.group; mark('pass'); lookCollapse(w); putPlate(it);
  if (sc === 'ship') { S.shipItem = it; sfx('ok'); flag('ship_accepted'); say(`${it.name} №${it.no} принято: заявленные характеристики в паспорте. Пост испытаний в створе за правыми воротами: ИСПЫТАНИЕ.`); mark('ship', 'goal'); return it; }
  if (S.hand.length && !canCarry(c.kg)) return;
  // the build leaves the vise with its group; a fresh build takes its place
  benchSmall.remove(w.group); S.wpn.hand = newBuild('hand'); it.where = 'в руках';
  exitBench(); handPush({ kind: 'weapon', item: it }); sfx('clack'); flag('took_off'); if (BENCH.tier !== 'center' && !it.model) flag('took_off_frontier');
  const bad = Object.values(c.chains).find(x => x.state === 'fail');
  say(`${it.name} №${it.no}${it.rev > 1 ? ', ред. ' + it.rev : ''}: ${fmt(c.kg, 2)} кг. ${bad ? 'Внимание: ' + bad.text + '. На рубеже будет сухой щелчок.' : 'Огневой рубеж за проёмом в левой стене.'}`);
  return it;
}
function mountItem(it) {
  const w = it.w; benchSmall.remove(S.wpn.hand.group); S.wpn.hand = w; it.where = 'на тисках';
  // from the hands into the jaws along a visible path (ТЗ принцип 3), not a jump
  const H = housingDef('hand', w.housing.p.size), to = new T.Vector3(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008);
  w.group.updateMatrixWorld(true); flyPart({ mesh: w.group, uid: 'item' + it.no, screws: [] }, benchSmall, to, new T.Quaternion(), 1, { list: w.anim, kind: 'item', done: () => sfx('vise') });
  for (const p of [w.housing, ...Object.values(w.parts)]) { bunpick(p.mesh); bpick(p.mesh, 'inst:' + p.uid, 1); refixPick(p); } w.cables.forEach(c => cableMesh(w, c)); say(`${it.name} №${it.no} снова в тисках. Изменишь сборку — паспорт получит новую редакцию.`);
}
function poseInHand(it) {
  const w = it.w, H = housingDef('hand', w.housing.p.size), g = it.group;
  g.position.set(.13, -.15 + H.dims[1] / 2 + H.grip[1] * .5 - .05, -.34 - H.grip[0]); g.rotation.set(0, .02, 0); g.scale.setScalar(1); it.hold = g.position.clone();
}
function muzzleLocal(w) { const b = w.parts.barrel, s = socketPos(w, 'barrel'); return new T.Vector3(s[0], s[1], s[2] + muzzleZ(b) - (w.parts.muzzle ? partLen(w.parts.muzzle) : 0)); }
function muzzleWorld(it) { it.group.updateMatrixWorld(true); return it.group.localToWorld(muzzleLocal(it.w)); }

// ---------- weapon rack ----------
function rackAct(i) {
  const it = S.rack[i], hw = handWeapon();
  if (it) { if (S.hand.length) return say('Руки заняты.', 'error'); rackSlots[i].remove(it.group); S.rack[i] = null; it.where = 'в руках'; handPush({ kind: 'weapon', item: it }); sfx('pick'); return say(`${it.name} №${it.no}.`); }
  if (hw) { S.hand.pop(); rackPut(i, hw); handView(); return say(`${hw.name} №${hw.no} в пирамиде.`); }
  say('Ячейка пустая.');
}
function rackPut(i, it) { S.rack[i] = it; it.group.position.set(0, 0, -.2); it.group.rotation.set(0, 0, 0); it.group.scale.setScalar(1); rackSlots[i].add(it.group); it.where = 'в пирамиде'; sfx('clack'); mark('goal'); }

// ---------- range ----------
const P = { x: -1.2, z: 5.2, yaw: .86, pitch: -.06, bob: 0 };   // v4: at the door the stand, the range opening and the bench are in view together
function inBooth() { return P.x < -12.05 && P.z > RG.z0 && P.z < RG.z1; }
const ray = new T.Raycaster();
function rangeFor(it) {
  if (!S.range || S.range.item !== it || S.range.rev !== it.rev) S.range = { item: it, rev: it.rev, shots: 0, hits: { p10: 0, p25: 0, p50: 0 }, pts25: [], vels: [], beam: 0, heat: 0, over: 0, cold: true, contT: 0, heatMeas: null, full: 0, energy: [], pierced: 0, misses: 0, done: !!it.measured, last: '', reload: 0 };
  return S.range;
}
const fwd = () => { const v = new T.Vector3(0, 0, -1); v.applyQuaternion(camera.quaternion); return v; };
function aimDir(radius) { const d = fwdFree(); if (radius > 0) { const r = Math.sqrt(rand()) * radius, a = rand() * 6.283, up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), rt = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion); d.addScaledVector(up, Math.sin(a) * r).addScaledVector(rt, Math.cos(a) * r).normalize(); } return d; }
function castRange(origin, dir) { ray.set(origin, dir); ray.far = 120; return ray.intersectObjects(rangeHit, false); }
// spread at 25 m plus what the hands add: heavy and badly balanced weapons sway
function spreadRad(it) { const st = it.c.st, sway = Math.max(0, 55 - (st.ergo || 60)) / 60; return st.spread * (1 + sway) * (S.scope ? .85 : 1) / 100 / 25 / 2; }
function dryFire(it) {
  sfx('dry'); const c = it.c, bad = Object.entries(c.chains).find(([k, x]) => x.state === 'fail') || [null, { text: (c.issues.find(i => i[0] === 'fail') || [0, 'сборка не готова'])[1] }];
  const names = { mount: 'КРЕПЁЖ', feed: 'ПОДАЧА', power: 'ЭНЕРГИЯ', heat: 'ТЕПЛО', signal: 'СИГНАЛ' };
  say(`Сухой щелчок. ${bad[0] ? names[bad[0]] + ': ' : ''}${bad[1].text}. Верни оружие на тиски: нажми на верстак с ним в руках.`, 'error'); flag('dry');
}
function trigDown() {
  const it = handWeapon(); if (!it) return;
  if (it.broken) return say(`${it.name} №${it.no} — брак после пробы (${it.broken}). Не стреляет.`, 'error');
  const R = rangeFor(it), c = it.c;
  if (R.reload > 0) return;
  if (!c.ready) return dryFire(it);
  if (c.mode === 'kin' || c.mode === 'hyb') { S.trig = { kind: 'gun', n: c.st.burst ? 3 : c.st.auto ? 999 : 1, next: 0 }; return; }
  if (c.mode === 'beam') { if (R.over > 0) return say('Перегрев: эмиттер остывает.', 'error'); S.trig = { kind: 'beam', snd: loop('laser') }; R.cold = R.heat < .05; R.contT = 0; return; }
  if (c.mode === 'rail') { if (!it.ammo) return reloadHint(it); S.trig = { kind: 'charge', c: 0, snd: loop('charge') }; }
}
function trigUp() {
  const tr = S.trig; if (!tr) return; const it = handWeapon();
  if (tr.kind === 'gun') { if (tr.n === 999) S.trig = null; return; }
  S.trig = null; if (tr.snd) tr.snd.stop(); if (!it) return;
  if (tr.kind === 'charge') { coilGlow(it, 0); if (tr.c < .15) { sfx('dud'); return say('Заряд слишком мал: держи до полного.'); } fireRail(it, rangeFor(it), tr.c); }
  if (tr.kind === 'beam') beamFx(null);
}
function reloadHint(it) { sfx('dry'); say('Пусто. R — перезарядка.'); }
function reload() {
  const it = handWeapon(); if (!it || !it.mag) return; const R = rangeFor(it); if (R.reload > 0 || it.ammo === it.mag) return;
  R.reload = 1.4; sfx('reload'); after(1.4, () => { it.ammo = it.mag; R.reload = 0; mark('range'); }); mark('range');
}
function gunTick(dt) {
  const tr = S.trig, it = handWeapon(); if (!it) return; const R = rangeFor(it), st = it.c.st;
  tr.next -= dt; if (tr.next > 0) return;
  if (!it.ammo) { S.trig = null; return reloadHint(it); }
  fireBullet(it, R); tr.n--; tr.next = 60 / st.rate;
  if (tr.n <= 0) S.trig = null;
}
// bullet holes share two geometries and stay at most 60 on the range: the oldest fades first, so a long session never grows memory
const HOLE = { geo: [new T.CircleGeometry(.012, 10), new T.CircleGeometry(.03, 10)], list: [] };
function hitMark(pt, big, col) {
  const m = new T.Mesh(HOLE.geo[big ? 1 : 0], col ? M.scorch : M.hit); m.userData.shared = true; m.position.copy(pt); m.position.x += .025; m.rotation.y = Math.PI / 2; scene.add(m);
  const f = { o: m, life: 600, t: 0 }; fx.push(f); HOLE.list.push(f); if (HOLE.list.length > 60) { const old = HOLE.list.shift(); old.t = old.life; } return m;
}
function registerHit(R, h) {
  const id = h.object.userData.target;
  if (R.hits[id] !== undefined) {
    R.hits[id]++;
    if (id === 'p25') { const c = plates.p25.position; R.pts25.push([(h.point.z - c.z) * 100, (h.point.y - c.y) * 100]); }
    plates[id].material.emissive = new T.Color(0xffa040); plates[id].material.emissiveIntensity = .9; after(.12, () => { plates[id].material.emissiveIntensity = 0; });
    if (!TEST) setTimeout(() => sfx('clack', .5), Math.abs(h.point.x - P.x) / 340 * 1000);
  } else R.misses++;
  return id;
}
const LAST = { p10: 'попадание 10 м', p25: 'попадание 25 м', p50: 'попадание 50 м' };
function fireBullet(it, R) {
  const st = it.c.st, origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it));
  let hits = castRange(origin, dir), text = 'мимо', end = origin.clone().addScaledVector(dir, 110);
  R.shots++; it.ammo--; it.wear++; const vel = st.vel * (1 + (rand() - .5) * .016); R.vels.push(vel); R.energy.push(.5 * SC.hand.calM[it.w.parts.barrel.p.cal] * vel * vel);
  for (const h of hits) {
    const id = h.object.userData.target; end = h.point.clone();
    if (id === 'wall') { hitMark(h.point, false, st.pierce < 40); if (st.pierce >= 40) { R.pierced++; text = `пробил 40 мм (${fmt(st.pierce)} мм)`; continue; } text = `не пробил 40 мм: пули хватает на ${fmt(st.pierce)} мм`; break; }
    if (id === 'witness') { hitMark(h.point, false); continue; }
    const rid = registerHit(R, h); hitMark(h.point, false); text = LAST[rid] || 'в вал'; break;
  }
  R.last = text; const mz = muzzleWorld(it);
  if (it.c.mode === 'hyb') { tracer(mz, end, 0x7fd0ff, .006, .12); muzzleFlash(mz, .5, 0x9fdcff); coilGlow(it, 1); after(.08, () => coilGlow(it, 0)); coilRipple(it); sfx('crack', .6); }
  else { muzzleFlash(mz, it.w.parts.muzzle && it.w.parts.muzzle.type === 'brake' ? .9 : .6, 0xffc070); sfx('shot'); }
  S.recoil = clamp(st.recoil / 3.5, .25, 2.6); chronoBlink(); flag('shot');
  if (text.startsWith('пробил')) { flag('pierced'); flag('pierced_' + it.c.mode); }
  mark('range', 'pass'); checkTest(it, R);
}
function fireRail(it, R, c) {
  const st = it.c.st, origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it));
  const full = c >= .98, pierce = st.pierce * Math.sqrt(c); let hits = castRange(origin, dir), end = origin.clone().addScaledVector(dir, 110), text = 'мимо';
  R.shots++; it.ammo--; it.wear++; if (full) { R.full++; R.energy.push(st.energy * (1 + (rand() - .5) * .02)); R.vels.push(st.vel * (1 + (rand() - .5) * .01)); }
  for (const h of hits) {
    const id = h.object.userData.target; end = h.point.clone();
    if (id === 'wall') { hitMark(h.point, true, pierce < 40); if (pierce >= 40) { R.pierced++; text = `пробил 40 мм (${fmt(pierce)} мм)`; continue; } text = `не пробил: ${fmt(pierce)} мм из 40, заряд ${Math.round(c * 100)}%`; break; }
    if (id === 'witness') { hitMark(h.point, true); continue; }
    const rid = registerHit(R, h); hitMark(h.point, true); text = LAST[rid] || 'в вал'; break;
  }
  R.last = text; const mz = muzzleWorld(it); tracer(mz, end, 0x7fd0ff, .02 + .02 * c, .5); muzzleFlash(mz, 1.2 * c + .3, 0x9fdcff);
  sfx(full ? 'crack' : 'zap'); S.recoil = clamp(st.recoil / 2 * c, .3, 2.8); S.shake = .25 * c; chronoBlink(); flag('shot');
  if (text.startsWith('не пробил')) say(`Не пробил: ${text.slice(11)}.`);
  if (text.startsWith('пробил')) { flag('pierced'); flag('pierced_rail'); say(`Пробил сталь 40 мм: ${fmt(pierce)} мм. Свидетель за плитой пробит.`); }
  mark('range', 'pass'); checkTest(it, R);
}
function beamTick(it, R, dt) {
  const st = it.c.st; let heatRate = st.heatKw > st.diss ? (st.heatKw - st.diss) / st.hcap : 0;
  R.heat += dt * heatRate; R.beam += dt; R.contT += dt; it.wear += dt * 5;
  if (S.trig.snd) S.trig.snd.set(R.heat * .4);
  const origin = camera.getWorldPosition(new T.Vector3()), dir = aimDir(spreadRad(it) * .6), hits = castRange(origin, dir), h = hits[0];
  const end = h ? h.point : origin.clone().addScaledVector(dir, 100);
  if (h) { const id = h.object.userData.target; R.last = ({ p10: 'луч на 10 м', p25: 'луч на 25 м', p50: 'луч на 50 м', wall: 'луч на стали' })[id] || 'луч мимо'; if (plates[id]) { plates[id].material.emissive = new T.Color(0xff6a2a); plates[id].material.emissiveIntensity = 1.2; after(.1, () => { plates[id].material.emissiveIntensity = 0; }); } }
  beamFx(muzzleWorld(it), end, st.beam);
  const cut = st.cut ? st.cut / 100 : 1;
  if (R.heat >= cut) {
    if (R.cold) R.heatMeas = R.contT; S.trig.snd.stop(); S.trig = null; beamFx(null);
    if (st.cut) { R.heat = cut; R.over = .6; sfx('beep'); say(`Отсечка ${st.cut}%: плата сняла сигнал через ${fmt(R.contT, 1)} с. Эмиттер цел.${R.beam < 4 && !it.measured ? " Отпусти и нажми снова: стенду нужно 4 с луча." : ""}`); (it.model || flag('cutoff_fired')); }
    else { R.heat = 1; R.over = 2.4; sfx('hiss'); say(`Перегрев через ${fmt(R.contT, 1)} с непрерывного луча. Эмиттер остывает.`); }
  }
  flag('beam'); if (R.contT >= 10 && R.heat < .99) flag('beam10'); mark('range'); checkTest(it, R);
}
function checkTest(it, R) {
  if (R.done || it.measured) return;
  const st = it.c.st, n = (x, k = .01) => x * (1 + (rand() - .5) * 2 * k), avg = a => a.reduce((s, x) => s + x, 0) / a.length;
  const grp = () => { let m = 0; const p = R.pts25; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) m = Math.max(m, Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1])); return m; };
  let meas = null; const md = it.c.mode;
  if ((md === 'kin' || md === 'hyb') && R.shots >= 5 && R.hits.p25 >= 3) meas = { vel: avg(R.vels), energy: avg(R.energy), rate: n(st.rate), spread: Math.max(grp(), 1) };
  if (md === 'beam' && R.beam >= 4) meas = { beam: n(st.beam), over: R.heatMeas || (st.over === Infinity ? Infinity : n(st.over, .03)), spread: n(st.spread, .04) };
  if (md === 'rail' && R.shots >= 3 && R.full >= 1) meas = { energy: avg(R.energy), vel: avg(R.vels), charge: n(st.charge), spread: R.pts25.length >= 3 ? Math.max(grp(), .8) : n(st.spread, .04) };
  if (meas) {
    // a model from the stand counts for lesson 1 only: the course's own steps need the player's own build
    it.measured = meas; R.done = true; sfx('win'); if (it.model) flag('measured_model'); else { flag('measured'); flag('measured_' + md); if (it.w.housing.p.size >= 2) flag('measured_' + md + '_2'); if (it.w.parts.logic && md === 'beam' && st.cut) flag('measured_beam_logic'); if (it.tier === 'frontier') flag('measured_frontier'); }
    const k = md === 'beam' ? 'beam' : 'vel', dev = Math.abs(meas[k] / (md === 'beam' ? st.beam : st.vel) - 1) * 100;
    mark('pass', 'range', 'goal'); say(`Испытание пройдено. Стенд намерил ${md === 'beam' ? fmtP(meas.beam) : fmt(meas.vel) + ' м/с'}, предсказание ${md === 'beam' ? fmtP(st.beam) : fmt(st.vel) + ' м/с'}: расхождение ${fmt(dev, 1)}%. Дальше камера пробы у левой стены.`);
    journal(`${it.name} №${it.no}: испытание на стенде пройдено.`);
  }
}

// ---------- proof chamber ----------
function proofAct() {
  const it = S.proof.item, hw = handWeapon();
  if (S.proof.busy) return say('Идёт проба.');
  if (hw) {
    if (it) return say('В камере уже стоит оружие.', 'error');
    if (hw.broken) return say('Это брак: верни его на тиски и замени сгоревшую деталь.', 'error');
    if (!hw.measured) return say(`Сначала испытание на стенде: проба идёт после замеров.`, 'error');
    if (hw.proof && hw.proof.ok) return say(`${hw.name} №${hw.no} уже прошёл пробу.`);
    S.hand.pop(); handView(); S.proof.item = hw; hw.group.position.set(0, 0, 0); hw.group.rotation.set(0, 0, 0); pcMount.add(hw.group); hw.where = 'в камере пробы';
    sfx('clack'); flag('proof_loaded'); mark('goal'); return say('Закреплено в камере. Пульт за щитом, в двух шагах: красная кнопка, выстрел на 125% давления. Смотри в щель или в картинку камеры.');
  }
  if (S.hand.length) return say('Руки заняты.', 'error');
  if (!it) return say('Камера пуста. Принеси оружие после испытания на стенде.');
  if (!it.proof) return say('Оружие в камере ждёт пробы: красная кнопка на пульте за щитом.');
  pcMount.remove(it.group); S.proof.item = null; it.where = 'в руках'; handPush({ kind: 'weapon', item: it }); sfx('pick');
  say(it.broken ? `Брак: ${it.broken}. Верни на тиски, выкрути сгоревшую деталь и поставь новую. Паспорт получит новую редакцию.` : 'Проба выдержана. Дальше клеймо: пресс справа от камеры.');
}
const burnt = std({ color: 0x2a1a14, roughness: .9, metalness: .3, emissive: 0x401006, emissiveIntensity: .8 });
function burnPart(it, uid) { const pt = partByUid(it.w, uid); if (!pt) return; pt.mesh.traverse(c => { if (c.isMesh) c.material = burnt; }); pt.mesh.scale.setScalar(1.08); pt.burnt = true; }
function proofFire() {
  const it = S.proof.item;
  if (!it) return say('Камера пуста.', 'error');
  if (S.proof.busy) return;
  if (it.proof) return say('Проба уже была: забери оружие из камеры.');
  S.proof.busy = true; sfx('hiss'); mark('goal', 'pip'); S.pipProof = 3.2; lookProofLamp(true);
  [.5, 1, 1.5].forEach(t => after(t, () => sfx('beep')));
  after(2, () => {
    const r = proofEval(it.w, it.c); it.proof = r; S.proof.busy = false; it.wear++; after(1.2, () => lookProofLamp(false));
    S.slow = .2; S.slowT = 1.1; sfx(r.ok ? 'boom' : 'fail'); if (!TEST) { pcFlash.intensity = 40; after(.15, () => { pcFlash.intensity = 2.2; }); }
    S.shake = .2; flag('proof_any');
    const mz = muzzleWorld(it); muzzleFlash(mz, 1.4, 0xffb070);
    if (r.ok) { sfx('ok'); flag('proof_ok'); say(`Проба 125%: выдержал. Забери ${it.name} №${it.no} и неси под клеймо.`); journal(`${it.name} №${it.no}: проба 125% выдержана.`); }
    else { it.broken = r.why; burnPart(it, r.uid); spark(pcMount.getWorldPosition(new T.Vector3()), 14, 0xffa040); say(`Брак: ${r.why}. Проба называет деталь: замени её и испытай снова.`, 'error'); journal(`${it.name} №${it.no}: брак на пробе, ${r.why}.`); flag('proof_fail'); }
    mark('pass', 'goal');
  });
}
function stampAct() {
  const it = handWeapon();
  if (!it) return say('Под клеймо кладут оружие после пробы.', 'error');
  if (it.stamp) return say(`Уже стоит клеймо ${it.stamp}.`);
  if (!it.proof) return say(`Клеймо ставят только после пробы 125%. ${it.measured ? 'Камера пробы рядом.' : 'Сначала стенд, потом проба.'}`, 'error');
  if (!it.proof.ok) return say('Брак клеймо не получает.', 'error');
  stampRam.position.y = 1.25; after(.25, () => { stampRam.position.y = 1.85; });
  grantStamp(it); sfx('stamp'); say(`Клеймо ${it.stamp}. ${it.name} №${it.no} теперь вещь стандарта: паспорт на доске у пирамиды.`);
}
function grantStamp(it) { it.stamp = 'СТ-К-' + pad(it.no); putProofMark(it); HERO.wait = .2; HERO.at = typeof performance !== 'undefined' && !TEST ? performance.now() + 200 : 0; HERO.next = it; flag('stamped'); if (it.scale === 'ship') { flag('ship_stamp'); flag('ship_stamp_' + it.mode); } mark('pass', 'goal'); journal(`${it.name} №${it.no}: клеймо ${it.stamp}.`); }

// ---------- ship guns: test, proof, stamp from the pult ----------
function shipGun() { const w = S.wpn.ship, it = w.item; return it && it.sig === signature(w) ? it : null; }
function doorTo(open, then) {
  if (S.door === (open ? 1 : 0)) return then && then();
  const snd = loop('door'); S.doorT = open ? 1 : 0; sfx('hiss');
  after(2.4, () => { snd.stop(); S.door = S.doorT; sfx('thud'); if (then) then(); });
}
function shipMuzzle() { const w = S.wpn.ship; w.group.updateMatrixWorld(true); return w.group.localToWorld(muzzleLocal(w)); }
function pultAct(id) {
  if (S.ship && S.ship.busy) return say('Идёт работа с орудием: дождись конца.');
  if (S.bayBusy) return say('Створ занят: дождись конца переноса.');
  if (id === 'pult_mount') return bayMount();
  if (id === 'pult_back') return bayBack();
  const w = S.wpn.ship, it = shipGun();
  // v4.3: the test and the proof happen on the test bay's stand; a gun still on the cradle goes there first
  if (it && (id === 'pult_test' || id === 'pult_proof') && !onStand() && !(id === 'pult_test' && it.measured) && !(id === 'pult_proof' && (!it.measured || it.proof))) return bayMount(() => pultAct(id));
  if ((id === 'pult_test' || id === 'pult_proof') && it && onStand() && inBay()) return say('Стреляют только из поста испытаний или из цеха, при опущенном стекле: зайди в пост или выйди из створа.', 'error');
  if (!it) return say(w.housing ? (w.item ? 'Сборка изменилась после приёмки: войди в стапель и нажми «Принять орудие» заново.' : 'Орудие не принято: войди в стапель и нажми «Принять орудие».') : 'На стапеле нет орудия.', 'error');
  const c = it.c, st = c.st;
  if (id === 'pult_test') {
    if (it.broken) return say('Это брак после пробы: замени деталь на стапеле.', 'error');
    if (it.measured) return say('Испытание уже пройдено: замеры в паспорте. Дальше ПРОБА 125%.');
    if (!c.ready) { sfx('dry'); const bad = Object.values(c.chains).find(x => x.state === 'fail'); return say(`Орудие не готово: ${bad ? bad.text : 'есть ошибка в сборке'}.`, 'error'); }
    S.ship = { item: it, busy: true, pts: [], vels: [], energy: [], shots: 0, beam: 0, phase: 'Открываю створ' }; mark('ship'); S.pipShip = 1;
    say(`Испытание ${it.name}: открываю створ, цель — остов «Борей» в 320 м.`);
    bayFire(() => shipSalvo(it, () => { doorTo(false);
      const R = S.ship, avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; let g = 0;
      for (let i = 0; i < R.pts.length; i++) for (let j = i + 1; j < R.pts.length; j++) g = Math.max(g, Math.hypot(R.pts[i][0] - R.pts[j][0], R.pts[i][1] - R.pts[j][1]));
      it.measured = c.mode === 'beam' ? { beam: st.beam * (1 + (rand() - .5) * .02), over: st.over, spread: st.spread } : { energy: avg(R.energy), vel: avg(R.vels), rate: st.rate, charge: st.charge, spread: Math.max(g * 300 / HULK.x, 1) };
      R.busy = false; R.phase = 'Испытание пройдено'; S.pipShip = 0; sfx('win'); flag('ship_measured'); mark('ship', 'pass', 'goal');
      say(`Испытание пройдено: ${R.shots || 1} ${c.mode === 'beam' ? 'импульс' : 'выстрелов'}. Дальше ПРОБА 125%.`); journal(`${it.name} №${it.no}: испытание у створа пройдено.`);
    }));
    return;
  }
  if (id === 'pult_proof') {
    if (!it.measured) return say('Сначала ИСПЫТАНИЕ: проба идёт после замеров.', 'error');
    if (it.proof) return say(it.proof.ok ? 'Проба уже выдержана. Дальше КЛЕЙМО.' : 'Проба не выдержана: замени деталь на стапеле.');
    S.ship = Object.assign(S.ship || {}, { item: it, busy: true, phase: 'Проба 125%' }); mark('ship');
    say('Проба 125%: один выстрел усиленным зарядом в улавливатель за створом.');
    [.4, .8, 1.2].forEach(t => after(t, () => sfx('beep')));
    bayFire(() => after(1.6, () => { after(1.2, () => doorTo(false));
      const r = proofEval(w, c); it.proof = r; S.ship.busy = false; muzzleFlash(shipMuzzle(), 4, 0xffc070); sfx(r.ok ? 'boom' : 'fail'); S.shake = .35; S.slow = .25; S.slowT = .8;
      if (r.ok) { flag('ship_proof_ok'); S.ship.phase = 'Проба выдержана'; say('Проба 125%: выдержало. Дальше КЛЕЙМО.'); journal(`${it.name} №${it.no}: проба 125% выдержана.`); }
      else { S.ship.phase = 'Брак'; it.broken = r.why; burnPart(it, r.uid); spark(shipMuzzle(), 20, 0xffa040); say(`Брак: ${r.why}. Замени деталь на стапеле и прими орудие заново.`, 'error'); journal(`${it.name} №${it.no}: брак на пробе, ${r.why}.`); }
      mark('ship', 'pass', 'goal');
    }));
    return;
  }
  if (id === 'pult_stamp') {
    if (it.stamp) return say(`Клеймо уже стоит: ${it.stamp}.`);
    if (!it.proof || !it.proof.ok) return say('Клеймо ставят только после выдержанной пробы.', 'error');
    grantStamp(it); sfx('stamp'); crateUp(it); if (S.ship) S.ship.phase = 'Модуль стандарта'; mark('ship');
    say(`Клеймо ${it.stamp}. «${it.name}» в упаковке модуля стандарта: на корабле его ставят в гнездо ${SC.ship.size[w.housing.p.size - 1]} так же быстро, как любой модуль (решение 10).`);
  }
}
function shipSalvo(it, done) {
  const c = it.c, st = c.st, R = S.ship;
  if (c.mode === 'kin' || c.mode === 'hyb') { R.phase = 'Очередь'; mark('ship'); const dt = 60 / Math.min(st.rate, 600), n = 10; for (let i = 0; i < n; i++) after(.5 + i * dt, () => shipShot(it)); after(.5 + n * dt + 1.2, done); }
  else if (c.mode === 'rail') {
    let t = .3; const n = 3, ch = Math.min(st.charge, 12);
    for (let i = 0; i < n; i++) { after(t, () => { R.phase = `Заряд ${i + 1} из 3`; R.charging = { t0: S.clock, dur: ch, snd: loop('charge') }; mark('ship'); }); t += ch; after(t, () => { R.charging.snd.stop(); R.charging = null; shipShot(it); }); t += .7; }
    after(t + .6, done);
  } else {
    R.phase = 'Луч'; const dur = Math.min(3, st.over === Infinity ? 3 : st.over); const snd = loop('laser'); R.beamOn = true;
    after(dur, () => { snd.stop(); R.beamOn = false; beamFx(null); R.shots = 1; done(); });
  }
}
function shipShot(it) {
  const st = it.c.st, R = S.ship, mz = shipMuzzle();
  const rad = (st.spread / 100) / 300 / 2, r = Math.sqrt(rand()) * rad, a = rand() * 6.283;
  const dy = Math.sin(a) * r * HULK.x, dz = Math.cos(a) * r * HULK.x; R.pts.push([dz * 100, dy * 100]);
  const hit = new T.Vector3(HULK.x - 1.1, mz.y + dy, mz.z + dz), rail = it.c.mode === 'rail';
  R.shots++; it.wear++; R.vels.push(st.vel * (1 + (rand() - .5) * .016)); R.energy.push(st.energy * (1 + (rand() - .5) * .02));
  tracer(mz, hit, rail || it.c.mode === 'hyb' ? 0x7fd0ff : 0xffb060, rail ? .09 : .04, rail ? .7 : .25); bayGates(st.vel, mz);
  muzzleFlash(mz, 3, rail ? 0x9fdcff : 0xffc070); it.group.position.x -= 0; sfx(rail ? 'boom' : 'ap'); S.shake = rail ? .3 : .08;
  after(HULK.x / st.vel, () => hulkImpact(hit, rail ? 3 : 1.4)); mark('ship');
}
function hulkImpact(p, s) {
  if (TEST) return; const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: 0xffd090, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  sp.position.copy(p); sp.scale.setScalar(s * 6); scene.add(sp); fx.push({ o: sp, life: .7, t: 0, grow: 1.5 });
  const scar = new T.Mesh(new T.CircleGeometry(s * .35, 12), new T.MeshBasicMaterial({ color: 0x1a120d, fog: false })); scar.position.copy(p); scar.position.x -= .01; scar.rotation.y = -Math.PI / 2; scene.add(scar);
}
const crateMat = std({ color: 0x55663a, roughness: .7, metalness: .2 }), crateShell = new T.MeshBasicMaterial({ color: 0x9bb85a, transparent: true, opacity: .06, depthWrite: false });
function crateUp(it) {
  const w = it.w; w.group.updateMatrixWorld(true); const b = new T.Box3().setFromObject(w.group), s = new T.Vector3(); b.getSize(s); const c = new T.Vector3(); b.getCenter(c); w.group.worldToLocal(c);
  const g = new T.Group(); g.position.copy(c); const L = Math.max(s.x, s.z), H = s.y;
  // a transport frame, not a debug box (critique §4.10): twelve painted rails and a faint shell, so it reads as a crate
  const X = Math.min(s.x, s.z) + .3, Y = H + .3, Z = L + .3, t = .05;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    box(t, Y, t, crateMat, a * X / 2, 0, b * Z / 2, g, false); box(X, t, t, crateMat, 0, a * Y / 2, b * Z / 2, g, false); box(t, t, Z, crateMat, a * X / 2, b * Y / 2, 0, g, false);
  }
  const shell = new T.Mesh(new T.BoxGeometry(X, Y, Z), crateShell); shell.renderOrder = 2; g.add(shell);
  const lab = board(1.3, .32, 512, signDraw(`МОДУЛЬ СТ · ${it.name}`, `№${it.no} · клеймо ${it.stamp}`, '#ece7dc', '#20281c', '#9bb85a'));
  lab.position.set(0, H / 2 + .3, 0); lab.rotation.y = Math.PI / 2; g.add(lab); lab.userData.redraw();
  w.group.add(g); it.crate = g;
}
function shipBeamTick() {
  const R = S.ship; if (!R || !R.beamOn) return; const mz = shipMuzzle(), end = new T.Vector3(HULK.x - 1.1, mz.y, mz.z); beamFx(mz, end, R.item.c.st.beam); if (!TEST && rand() < .2) hulkImpact(end, .6);
}

// ---------- effects ----------
const fx = [];
// one flash light for every shot, made once: adding a light per shot recompiles every shader in the scene (critique §4.12)
const flashLight = new T.PointLight(0xffc070, 0, 8, 2); scene.add(flashLight); let flashFx = null;
function muzzleFlash(p, k, col) {
  if (TEST) return; flashLight.color.setHex(col); flashLight.distance = 6 + 4 * k; flashLight.position.copy(p);
  if (flashFx) { flashFx.t = 0; flashFx.light = 14 * k; } else { flashFx = { o: flashLight, life: .06, t: 0, light: 14 * k, keep: 1 }; fx.push(flashFx); }
  const sp = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: col, blending: T.AdditiveBlending, depthWrite: false })); sp.position.copy(p); sp.scale.setScalar(.18 * k + .06); scene.add(sp); fx.push({ o: sp, life: .07, t: 0 });
}
function tracer(a, b, col, r, life) {
  if (TEST) return; const len = a.distanceTo(b), g = new T.CylinderGeometry(r, r, len, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -len / 2);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  m.position.copy(a); m.lookAt(b); m.rotateY(Math.PI); scene.add(m); fx.push({ o: m, life, t: 0, fade: 1 });
}
let beamMesh = null, beamSpot = null;
function beamFx(a, b, kw) {
  if (TEST) return;
  if (!beamMesh) {
    const g = new T.CylinderGeometry(1, 1, 1, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -.5);
    beamMesh = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false })); scene.add(beamMesh);
    beamSpot = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: 0xff7a3a, blending: T.AdditiveBlending, depthWrite: false, fog: false })); scene.add(beamSpot);
    beamSpot.add(new T.PointLight(0xff6a2a, 3, 3, 2));
  }
  beamMesh.visible = beamSpot.visible = !!a; if (!a) return;
  const r = clamp(.003 + Math.sqrt(kw || 3) * .0015, .003, .12);
  beamMesh.position.copy(a); beamMesh.lookAt(b); beamMesh.rotateY(Math.PI); beamMesh.scale.set(r, r, a.distanceTo(b)); beamSpot.position.copy(b); beamSpot.scale.setScalar((.18 + rand() * .12) * (1 + r * 20));
}
function coilGlow(it, c) {
  railGap(it, c);
  const pt = it.w.parts.cap || it.w.parts.aux && it.w.parts.aux.type === 'cap' && it.w.parts.aux || it.w.parts.muzzle; if (!pt) return;
  pt.mesh.traverse(x => { if (x.isMesh && x.material.emissive) { if (!x.userData.own) { x.material = x.material.clone(); x.userData.own = 1; } x.material.emissive.setHex(0x3aa8ff); x.material.emissiveIntensity = c * 2.2; } });
}
function spark(p, n, col, quiet) {
  if (TEST) return; for (let i = 0; i < n; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: spriteTex, color: col, blending: T.AdditiveBlending, depthWrite: false })); s.position.copy(p); s.scale.setScalar(.03); scene.add(s); fx.push({ o: s, life: .35 + rand() * .3, t: 0, v: new T.Vector3((rand() - .5) * 2, rand() * 2, (rand() - .5) * 2), g: 1 }); }
  if (!quiet) sfx('spark');
}
function chronoBlink() { chronoLed.material = M.lampC; after(.08, () => { chronoLed.material = M.lampO; }); }

// ---------- hero shot after the stamp (critique §4.11, ref bench_gunsmith_job_complete_hero): ----------
// two seconds on the finished piece in a dark studio, its stamp in large type, then back to the shop.
// A separate scene, so the studio lights never touch the shop's shaders.
const heroScene = new T.Scene(), heroCam = new T.PerspectiveCamera(32, 16 / 9, .01, 200);
heroScene.background = new T.Color(0x0b0c0e);
{
  const key = new T.SpotLight(0xffe2c4, 26, 12, .5, .6, 1.4); key.position.set(-1.4, 2.2, 1.6); heroScene.add(key); heroScene.add(key.target);
  const rim = new T.DirectionalLight(0x9fc8ff, 1.6); rim.position.set(1.5, 1.2, -2.5); heroScene.add(rim);
  heroScene.add(new T.HemisphereLight(0x30363d, 0x0a0a0b, .5));
  const floor = new T.Mesh(new T.CircleGeometry(6, 48), new T.MeshLambertMaterial({ color: 0x0d0e10 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.001; heroScene.add(floor);
}
const HERO = { it: null, t: 0, len: 2.2, obj: null, box: null, wait: 0, next: null };
function heroStart(it) {
  if (!it || !it.group) return;
  if (HERO.obj) heroScene.remove(HERO.obj);
  // three.js copies userData through JSON on clone, and the weapon's nodes carry their game objects there: on a slow
  // machine the copy took 10 to 35 s (acceptance of v3: the third stamp's hero never came). Clone with userData stripped.
  const saved = []; it.group.traverse(c => { saved.push([c, c.userData]); c.userData = { tag: c.userData.tag, ring: c.userData.ring }; });
  let o; try { o = it.group.clone(true); } finally { for (const [c, u] of saved) c.userData = u; }
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.visible = true;
  // the studio copy keeps only what is drawn: tags, socket rings, sprites and hidden helpers go, so the framing box is the weapon itself
  const drop = []; o.traverse(c => { const m = c.material; if (c !== o && (c.isSprite || !c.visible || (c.userData && (c.userData.tag || c.userData.ring)) || (m && !Array.isArray(m) && (m.visible === false || (m.transparent && m.opacity < .05))))) drop.push(c); });
  for (const c of drop) if (c.parent) c.parent.remove(c);
  heroScene.add(o); o.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(o); o.position.y -= b.min.y - .002; o.position.x -= (b.min.x + b.max.x) / 2; o.position.z -= (b.min.z + b.max.z) / 2; o.updateMatrixWorld(true);
  HERO.box = new T.Box3().setFromObject(o); HERO.pts = weaponPts(null, o); HERO.obj = o; HERO.it = it; HERO.t = 0; heroScene.environment = scene.environment;
  heroCard(it); heroAim(0);
}
function heroAim(k) {
  if (!HERO.box) return;
  const sz = HERO.box.getSize(new T.Vector3()), base = sz.x >= sz.z ? 0 : Math.PI / 2;   // look across the weapon's longest horizontal side
  const a = base - .16 + k * .32, dir = new T.Vector3(Math.sin(a), .18, Math.cos(a)).normalize();   // near profile, slow turn: the silhouette reads, depth doesn't eat the frame
  const vw = typeof innerWidth === 'number' ? innerWidth : 1600, vh = typeof innerHeight === 'number' ? innerHeight : 900;
  heroCam.aspect = vw / vh; heroCam.updateProjectionMatrix();
  const f = (HERO.pts && HERO.pts.length ? fitPoints(HERO.pts, dir, .9, .8, heroCam.aspect, heroCam.fov) : null) || fitDistance(HERO.box, dir, .9, .8, heroCam.aspect, heroCam.fov), d = f.d * (1.04 - .04 * k);
  heroCam.position.copy(f.c).addScaledVector(dir, d); heroCam.lookAt(f.c); heroCam.updateMatrixWorld();
}
function heroCard(it) {
  if (typeof document === 'undefined') return; const el = document.getElementById('heroCard'); if (!el) return;
  el.innerHTML = `<div class="hk">Клеймо</div><div class="hs">${it.stamp}</div><div class="hn">${it.name} · ${it.role || ''} · №${it.no} · ред. ${it.rev || 1} · ${it.serial || 'без номера'}</div><div class="hp">проба 125% выдержана · паспорт на доске у пирамиды</div>`;
  el.classList.add('show'); const st = el.parentElement; if (st) st.classList.add('heroon');
}
function heroTick(dt) {
  // real time, not slowed shop time; in the browser the 0.2 s pause runs on the wall clock, because a frame's dt is capped
  // at 50 ms and on a slow machine four frames can take seconds (acceptance of v3: the third stamp's shot never came)
  if (HERO.next) { HERO.wait -= dt; const due = HERO.at && typeof performance !== 'undefined' ? performance.now() >= HERO.at : HERO.wait <= 0; if (due || HERO.wait <= 0) { const it = HERO.next; HERO.next = null; HERO.at = 0; try { heroStart(it); } catch (e) { heroEnd(); } } return; }
  if (!HERO.it) return;
  HERO.t += dt; heroAim(Math.min(1, HERO.t / HERO.len));
  if (HERO.t >= HERO.len) heroEnd();
}
function heroEnd() {
  if (HERO.obj) heroScene.remove(HERO.obj); HERO.obj = null; HERO.it = null; HERO.box = null;
  if (typeof document !== 'undefined') { const el = document.getElementById('heroCard'); if (el) { el.classList.remove('show'); if (el.parentElement) el.parentElement.classList.remove('heroon'); } }
}
const heroOn = () => !!HERO.it;

// ---------- the model stand: ready, tested models in profile on the left wing (ТЗ 4.3, решения 2 и 4) ----------
// A model is an ordinary weapon item, built from the same parts a player makes, every screw at torque, every cable in.
// Path 1: take it and go to the range. Path 2: put it in the vise and lay it apart (centre: the arms, frontier: by hand),
// then put it back together. Path 3: start from any model or an empty vise and change what you like.
// Models carry their own numbers (М-1…) so the serials of what the player builds still start at №1.
const MODELS = [
  { key: 'pistol', no: 101, size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['shroud', null, null, 'shroud']] },
  { key: 'smg', no: 102, size: 2, parts: [['barrel', 'barrel', { cal: 1, len: .2 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag9'], ['muzzle', 'brake', { ports: 3 }], ['shroud', null, null, 'shroud']] },
  { key: 'automat', no: 103, size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .42 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope'], ['shroud', null, null, 'shroud']] },
  { key: 'marksman', no: 104, size: 3, parts: [['barrel', 'barrel', { cal: 2, len: .62 }, 'steel', 2], ['action', 'action', { kind: 0 }, 'steel', 2], ['feed', null, null, 'mag127'], ['stock', 'stock', { len: .34 }], ['muzzle', 'brake', { ports: 6 }], ['optic', null, null, 'scope8'], ['shroud', null, null, 'shroud']] },
  { key: 'laser', no: 105, size: 2, parts: [['barrel', 'emitter', { turns: 6 }, 'copper'], ['cool', 'cooler', { fins: 8 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['power', null, null, 'cell'], ['muzzle', 'lens', {}, 'ceram'], ['shroud', null, null, 'shroud']],
    cables: [['power', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'barrel', 'sig'], ['barrel', 'hout', 'cool', 'hin']], logic: { cut: 80 } },
  { key: 'rail', no: 106, size: 2, parts: [['barrel', 'rails', { len: .6 }, 'wcu'], ['action', 'action', { kind: 1 }], ['feed', null, null, 'magS'], ['cap', 'cap', { size: 3 }, 'copper', 2], ['power', null, null, 'cell2'], ['cool', 'cooler', { fins: 6 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['stock', 'stock', { len: .3 }], ['shroud', null, null, 'shroud']],
    cables: [['power', 'pout', 'cap', 'pin'], ['cap', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'cap', 'sig'], ['barrel', 'hout', 'cool', 'hin']] },
];
const STANDING = [];   // the models, by stand slot
function buildModel(spec, sc = 'hand') {
  const w = { scale: sc, housing: null, parts: {}, cables: [], logic: Object.assign({ mode: 1, cut: 0, auto: false }, spec.logic || {}), group: new T.Group(), item: null, rings: {}, anim: [] };
  const hs = makePart('housing', { size: spec.size }, 'steel', 1, sc); w.housing = hs; hs.where = 'bench'; w.group.add(hs.mesh);
  const H = housingDef(sc, spec.size); hs.ports = Object.assign({ trig: ['signal', 'out', H.trig[0], H.trig[1], H.trig[2]] }, hs.ports); addFixtures(w, hs);
  for (const [sock, type, p, x, gi] of spec.parts) {
    const pt = type ? makePart(type, p, x || 'steel', gi === undefined ? 1 : gi, sc) : makeStd(x);
    pt.screws.forEach(s => { s.state = 'ok'; s.t = .87; });
    w.parts[sock] = pt; pt.where = 'bench'; pt.sock = sock; w.group.add(pt.mesh); const so = socketPos(w, sock); pt.mesh.position.set(so[0], so[1], so[2]); addFixtures(w, pt);
  }
  if (w.parts.barrel && w.parts.muzzle) { const so = socketPos(w, 'muzzle'); w.parts.muzzle.mesh.position.set(so[0], so[1], so[2]); }
  if (w.parts.shroud) refitShroud(w);
  for (const [a, ap, b, bp] of spec.cables || []) { const A = a === '$trig' ? hs : w.parts[a], Bp = w.parts[b]; const c = { a: [A.uid, ap], b: [Bp.uid, bp], link: (A.ports[ap] || [])[0], mesh: null }; w.cables.push(c); cableMesh(w, c); }
  const c = compute(w), it = { no: spec.no, model: spec.key, scale: sc, rev: 1, sig: signature(w), log: [], w, c, kg: c.kg, name: weaponClass(w, c), role: weaponRole(w, c), rows: statRows(c, sc), declared: JSON.parse(JSON.stringify(c.st)), mode: c.mode, group: w.group };
  it.parts = [w.housing, ...Object.values(w.parts)].map(partLine); it.mag = c.st.mag || 0; it.ammo = it.mag; it.wear = 0;
  it.plan = snapPlan(w); it.proof = { ok: true, model: true }; it.stamp = (sc === 'ship' ? 'СТ-К-СМ' : 'СТ-К-М') + (spec.no % 100); it.where = 'на стенде'; it.tier = 'center'; it.serial = (sc === 'ship' ? 'КС4-СМ' : 'КС4-М') + (spec.no % 100); w.item = it;
  return it;
}
// a model hangs in profile, muzzle to the left, its middle on the slot's anchor
function standHang(i, it) {
  const s = BENCH.standSlots[i]; s.item = it; STANDING[i] = it; const g = it.group, q1 = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0));
  const was = rooted(g) && g.parent !== s.anchor, keepP = g.position.clone(), keepQ = g.quaternion.clone(), keepPar = g.parent;
  g.scale.setScalar(1); g.position.set(0, 0, 0); g.quaternion.identity(); const rc = localBox(g).getCenter(new T.Vector3()).applyQuaternion(q1), p1 = new T.Vector3(-rc.x, -rc.y, .012);
  g.position.copy(keepP); g.quaternion.copy(keepQ);
  // from the hands or the vise back onto the peg along a visible path; at start-up straight onto it
  if (was) { flag('model_hung'); if (keepPar) keepPar.add(g); flyPart({ mesh: g, uid: 'model' + it.no, screws: [] }, s.anchor, p1, q1, 1, { kind: 'stand' }); }
  else { s.anchor.add(g); g.position.copy(p1); g.quaternion.copy(q1); }
  it.where = 'на стенде'; standTag(i); mark('goal');
}
function standTag(i) {
  const s = BENCH.standSlots[i], it = s.item || s.left;
  if (!s.tag) { s.tag = board(.34, .044, 900, (g, w, h) => drawStandTag(g, w, h, i), BENCH.stand); s.tag.position.set(STAND.w / 2 - .2, s.y - .1, -.315); }
  s.tag.userData.redraw();
}
// the model's card: its role's colour, three bars of what it does (hit, rate, accuracy), the name and calibre small
function drawStandTag(g, w, h, i) {
  const s = BENCH.standSlots[i], it = s.item || s.left; g.fillStyle = '#10161c'; g.fillRect(0, 0, w, h); if (!it) return;
  const col = roleColor(it.role), st = it.c.st, cal = it.w.parts.barrel && it.w.parts.barrel.type === 'barrel' ? calName('hand', it.w.parts.barrel.p.cal) : it.mode === 'beam' ? 'луч' : 'болванка';
  g.fillStyle = s.item ? col : '#33404c'; g.fillRect(0, 0, h * .14, h);
  const bars = [statFrac('energy', st.energy || (st.beam || 0) * 1000), statFrac('rate', st.rate || 0), statFrac('spread', st.spread)];
  bars.forEach((f, j) => { const y = h * (.18 + j * .27); g.fillStyle = '#26303b'; g.fillRect(w * .62, y, w * .34, h * .16); g.fillStyle = s.item ? col : '#56626e'; g.fillRect(w * .62, y, w * .34 * (f || 0), h * .16); });
  g.fillStyle = s.item ? '#e9e4d8' : '#7d8a95'; g.font = `600 ${h * .3}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(it.name, h * .3, h * .34);
  g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .22}px ${MONO}`; g.fillText(`${it.role} · ${cal}`, h * .3, h * .72);
}
// the role a model has in its passport; stage 5 fills it from the parts (weaponRole), until then the class name
function roleName(it) { return weaponRole(it.w, it.c) || ''; }
function buildStand() { MODELS.forEach((spec, i) => standHang(i, buildModel(spec))); standDress(); }
// what a freshly built console needs from the game: click targets on the stand, the button, the drawer, the cabinet's modules
function standDress() {
  BENCH.standSlots.forEach((s, i) => { const hit = box(STAND.w - .1, STAND.dy * .92, .12, HIDE, 0, s.y - .045, -.26, BENCH.stand, false); pickable(hit, 'stand:' + i, 1); bpick(hit, 'stand:' + i, 1); standTag(i); });
  bpick(BENCH.stripBtn, 'strip_model', 3); BENCH.drawer.children.filter(c => c.userData.pick === 'drawer').forEach(c => bpick(c, 'drawer', 1));
  for (const sl of BENCH.stdSlots) for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sl.sid); m.rotation.y = Math.PI / 2; BENCH.stdCab.add(m); const lb = localBox(m); m.position.set(sl.x + (k - 1) * .095, sl.y - lb.min.y + .002, -.14); }
}
// ---------- the tier: centre or frontier (ТЗ 4.6, принцип 6) ----------
// One shop, one switch in the slice's menu: the console is rebuilt in the other tier's look and everything on it moves
// over: the models onto the new pegs, the parts onto the new rack, the build stays in the vise. The player's actions do
// not change; at the frontier nothing holds a part but the vise and the pad, and no hologram hints anything.
function setTier(t) {
  if (t === BENCH.tier) return; if (STRIP.on) return say('Дождись конца разбора.', 'error');
  for (const a of ARMS.list) if (a.state !== 'idle') { if (a.hole) capOpen(a.hole, false); a.pt = null; a.wasPt = null; a.state = 'idle'; a.g.visible = false; }
  const old = BENCH.g, inOld = m => { for (let o = m; o; o = o.parent) if (o === old) return true; return false; };
  for (const b of BATCH.buckets) if (b.mesh && b.list.some(inOld)) batchDissolve(b);
  for (const s of BENCH.standSlots) if (s.item) s.anchor.remove(s.item.group);
  for (const pt of S.tray.hand) if (pt.mesh.parent && inOld(pt.mesh)) pt.mesh.parent.remove(pt.mesh);
  S.flights = S.flights.filter(f => !inOld(f.parent)); unpick(old); bunpick(old); scene.remove(old);
  const keep = BENCH.standSlots.map(s => [s.item, s.left]); BENCH.tier = t; BENCH.drawerOpen = false; buildBench(t);
  keep.forEach(([it, left], i) => { const s = BENCH.standSlots[i]; s.left = left; if (it) standHang(i, it); }); standDress();
  if (S.grab) { S.grab = null; } for (const pt of S.tray.hand) { pt.held = false; pt.presentSock = null; } clearModelGhosts(); if (t !== 'center') STRIP.plan = null; if (ghostG) showExample(false);
  // the cradle's console in the same tier: its models onto the new wall, its parts onto the new rack
  { const oldC = CRB.g, inC = m => { for (let o = m; o; o = o.parent) if (o === oldC) return true; return false; };
    for (const b of BATCH.buckets) if (b.mesh && b.list.some(inC)) batchDissolve(b);
    const keepS = CRB.standSlots.map(s2 => [s2.item, s2.left]); for (const s2 of CRB.standSlots) if (s2.item) s2.anchor.remove(s2.item.group);
    for (const pt of S.tray.ship) if (pt.mesh.parent && inC(pt.mesh)) pt.mesh.parent.remove(pt.mesh);
    S.flights = S.flights.filter(f => !inC(f.parent)); unpick(oldC); bunpick(oldC); scene.remove(oldC); CRB.desk = null; buildCradle(t);
    keepS.forEach(([it, left], i) => { const s2 = CRB.standSlots[i]; s2.left = left; if (it) shipHang(i, it); }); shipDress(); layoutShip(); }
  layoutTray('hand'); rackLights(); showRings(); rackHover(null); buildMfds(); mark('bench', 'goal', 'course'); flag('tier_' + t); BV.fitT = 0;
  if (typeof document !== 'undefined' && !TEST) { const b = $('tierBtn'); if (b) b.textContent = t === 'center' ? 'Верстак: центр' : 'Верстак: фронтир'; }
  say(t === 'center' ? 'Центральный мир: руки из гнёзд держат детали, голограммы показывают место и порядок.' : 'Фронтир: тиски, зажимы, лампа и твои руки. Рук и голограмм нет, всё остальное то же.');
}
// take a model off the stand into the hands, or hang the one in the hands back on its own peg
function standAct(i) {
  const s = BENCH.standSlots[i], hw = handWeapon();
  if (S.mode === 'hand') return standToVise(i);
  if (hw && hw.model) {
    const home = STANDING.indexOf(hw) >= 0 ? STANDING.indexOf(hw) : i; if (BENCH.standSlots[home].item) return say('Это место на стенде занято.', 'error');
    S.hand.pop(); handView(); standHang(home, hw); BENCH.standSlots[home].left = null; sfx('clack'); return say(`${hw.name} снова на стенде.`);
  }
  if (!s.item) return say(s.left ? `${s.left.name}: сейчас ${s.left.where}.` : 'Пустое место на стенде.');
  if (S.hand.length) return say('Руки заняты: положи то, что держишь (Q).', 'error');
  const it = s.item; s.anchor.remove(it.group); s.item = null; s.left = it; it.where = 'в руках'; standTag(i);
  handPush({ kind: 'weapon', item: it }); sfx('pick'); flag('took_model');
  say(`${it.name}: готовая проверенная модель. Огневой рубеж в левом проёме — стреляй сразу. На верстаке её можно разобрать и собрать.`);
}
// at the bench a click on a model sends it from its peg into the empty vise: the arms carry it at the centre
function standToVise(i) {
  const s = BENCH.standSlots[i], it = s.item, w = S.wpn.hand;
  if (!it) return say(s.left ? `${s.left.name}: сейчас ${s.left.where}.` : 'Пустое место на стенде.');
  if (w.housing) return say('Тиски заняты: сними текущую сборку (рама снимается последней) или выйди и положи её в пирамиду.', 'error');
  if (S.grab) backToRack(S.grab);
  s.anchor.updateMatrixWorld(true); benchSmall.remove(w.group); S.wpn.hand = it.w; s.item = null; s.left = it; it.where = 'на тисках'; standTag(i);
  const H = housingDef('hand', it.w.housing.p.size), to = new T.Vector3(0, H.dims[1] / 2 + H.grip[1] * .55 - .03, -H.grip[0] - .008);
  const ghost = { mesh: it.group, uid: 'model' + it.no, screws: [] };
  if (BENCH.tier === 'center') armTake(ghost, 'model', { parent: benchSmall, p: to });
  flyPart(ghost, benchSmall, to, new T.Quaternion(), 1, { list: it.w.anim, kind: 'model', delay: BENCH.tier === 'center' ? .3 : 0, dur: .8, done: () => { sfx('vise'); armRelease(ghost); } });
  for (const k in it.w.parts) bpick(it.w.parts[k].mesh, 'inst:' + it.w.parts[k].uid, 1); bpick(it.w.housing.mesh, 'inst:' + it.w.housing.uid, 1); for (const k in it.w.parts) refixPick(it.w.parts[k]); refixPick(it.w.housing);
  it.w.cables.forEach(c => cableMesh(it.w, c)); flag('model_in_vise'); mark('bench', 'goal', 'course'); BV.fitT = 0;
  say(`${it.name} со стенда в тисках. ${BENCH.tier === 'center' ? '«Разобрать» у стенда — руки разложат детали по стойке.' : 'Разбирай руками: винты, потом детали.'} Или меняй, что хочешь: это путь 3.`);
}
buildStand();
// ---------- the cradle's models (v4.3): three ship guns on the wall left of the cradle; the hoist sets one on the cradle ----------
// A ship gun is not carried in the hands: at the cradle a click on a model sends the hoist for it; on the cradle it is
// accepted as it is, so the pult's ИСПЫТАНИЕ fires it at the hulk at once (path 1); «разобрать» lays it on the rack (path 2).
const SHIP_MODELS = [
  { key: 'cannon', no: 201, size: 1, parts: [['barrel', 'barrel', { cal: 1, len: 2.6 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'belt']] },
  { key: 'battery', no: 202, size: 2, parts: [['barrel', 'emitter', { turns: 6 }, 'copper'], ['cool', 'cooler', { fins: 8 }, 'copper'], ['logic', 'logic', {}, 'copper'], ['power', null, null, 'cellS2'], ['muzzle', 'lens', {}, 'ceram']],
    cables: [['power', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'barrel', 'sig'], ['barrel', 'hout', 'cool', 'hin']], logic: { cut: 80 } },
  { key: 'railgun', no: 203, size: 2, parts: [['barrel', 'rails', { len: 3.0 }, 'wcu'], ['action', 'action', { kind: 1 }], ['feed', null, null, 'cass'], ['cap', 'cap', { size: 3 }, 'copper', 2], ['power', null, null, 'cellS2'], ['cool', 'cooler', { fins: 6 }, 'copper'], ['logic', 'logic', {}, 'copper']],
    cables: [['power', 'pout', 'cap', 'pin'], ['cap', 'pout', 'barrel', 'pin'], ['$trig', 'trig', 'logic', 'sin'], ['logic', 'sout', 'cap', 'sig'], ['barrel', 'hout', 'cool', 'hin']] },
];
const SHIP_STANDING = [];
function shipHang(i, it) {
  const s = CRB.standSlots[i]; s.item = it; SHIP_STANDING[i] = it; const g = it.group, q1 = new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0));
  g.scale.setScalar(1); g.position.set(0, 0, 0); g.quaternion.identity(); const rc = localBox(g).getCenter(new T.Vector3()).applyQuaternion(q1);
  if (g.parent) g.parent.remove(g); s.anchor.add(g); g.position.set(-rc.x, -rc.y, .2); g.quaternion.copy(q1); it.where = 'на стенде у стапеля'; mark('goal');
}
function shipStandAct(i) {
  const s = CRB.standSlots[i], it = s.item;
  if (!it) return say(s.left ? `${s.left.name}: сейчас ${s.left.where}.` : 'Пустое место на стенде.');
  if (S.mode !== 'ship') return say(`${it.name}: ${fmt(it.kg)} кг, руками не унести. Нажми на стапель, потом на модель — таль поставит её.`);
  const w = S.wpn.ship; if (w.housing) return say('Стапель занят: разбери орудие или прими его и сними.', 'error');
  if (craneBusy()) return say('Таль занята.', 'error');
  s.anchor.updateMatrixWorld(true); const src = it.group.getWorldPosition(new T.Vector3()); s.item = null; s.left = it; it.where = 'на тали';
  const ghost = { mesh: it.group }; scene.attach(it.group);
  crane.anim = [{ x: src.x, z: src.z, y: 4.6 }, { x: src.x, z: src.z, y: src.y + 1.0, then: () => { scene.remove(it.group); craneGrab(ghost); } }, { x: src.x, z: src.z, y: 4.6 }, { x: CR.x, z: CR.z, y: 4.6 },
    { x: CR.x, z: CR.z, y: 3.2, then: () => { craneLoad.remove(it.group); crane.load = null; shipMount(it); } }, { x: CR.x, z: CR.z, y: 4.6 }];
  say(`${it.name}: таль снимает модель со стенда и ставит на стапель.`); mark('goal');
}
function shipMount(it) {
  const w = it.w; benchMed.remove(S.wpn.ship.group); S.wpn.ship = w; it.where = 'на стапеле';
  const H = housingDef('ship', w.housing.p.size); w.group.position.set(0, H.dims[1] * 1.95, 0); w.group.rotation.set(0, 0, 0); w.group.scale.setScalar(1); benchMed.add(w.group);
  for (const p of [w.housing, ...Object.values(w.parts)]) { bunpick(p.mesh); bpick(p.mesh, 'inst:' + p.uid, 1); refixPick(p); } w.cables.forEach(c => cableMesh(w, c));
  w.item = it; it.sig = signature(w); S.shipItem = it; sfx('snap_heavy'); flag('ship_model_on'); mark('bench', 'goal', 'ship', 'course'); BV.fitT = 0;
  say(`${it.name} на стапеле и принят: в посту испытаний за правыми воротами — ИСПЫТАНИЕ по остову. Или «разобрать» на пульте стапеля.`);
}
// click targets and tags of the cradle's wall; called again when the console is rebuilt for another tier
function shipDress() { CRB.standSlots.forEach((s, i) => { const hit = box(STAND_S.w - .3, .9, .6, HIDE, 0, s.y + .1, 0, CRB.stand, false); pickable(hit, 'sstand:' + i, 1); bpick(hit, 'sstand:' + i, 1);
  s.tag = board(1.2, .16, 600, (g, w, h) => { const it2 = s.item || s.left; g.fillStyle = '#10161c'; g.fillRect(0, 0, w, h); if (!it2) return; g.fillStyle = roleColor(it2.role); g.fillRect(0, 0, h * .14, h); g.fillStyle = '#e9e4d8'; g.font = `600 ${h * .32}px ${FONT}`; g.textBaseline = 'middle'; g.fillText(it2.name, h * .3, h * .35); g.fillStyle = '#9fb0bd'; g.font = `500 ${h * .22}px ${MONO}`; g.fillText(`${fmt(it2.kg)} кг · ${s.item ? 'на стенде' : it2.where}`, h * .3, h * .72); }, CRB.stand); s.tag.position.set(STAND_S.w / 2 - .7, s.y - .42, -.22); s.tag.userData.redraw(); }); }
SHIP_MODELS.forEach((spec, i) => shipHang(i, buildModel(spec, 'ship'))); shipDress();
// the three ways in, written where they are (ТЗ 4.3: видны в мире, без меню на весь экран)
{   const b = sign('2 · СОБРАТЬ МОДЕЛЬ  ·  3 · С НУЛЯ', 'модель в тиски и «Разобрать» · или своя сборка от станков', 1.7, .2, -6.05, 2.5, -1.7, 0, '#8fd3e0'); }
// the standard cabinet holds three of each module, standing on its shelf the way the shop's shelf shows them
for (const sl of BENCH.stdSlots) for (let k = 0; k < 3; k++) { const m = buildPartMesh(null, 'hand', sl.sid); m.rotation.y = Math.PI / 2; BENCH.stdCab.add(m); const lb = localBox(m); m.position.set(sl.x + (k - 1) * .095, sl.y - lb.min.y + .002, -.14); }

// ---------- path 2 at the centre: «Разобрать» lays the model in the vise apart, one part at a time ----------
// The automation unclips the cables, the driver takes the screws out, and each part's own arm carries it to its row on
// the rack, about 0.85 s a part: a model of 8 parts takes about 7 s and the player watches every move (ТЗ 4.3: 5–10 s).
// The frame stays in the vise. Behind each part the socket keeps a hologram contour of what stood there (ТЗ принцип 2:
// голограмма только подсказывает место), so the player can put the model back together by hand.
const STRIP = { on: false, q: [], t: 0, t0: 0, dur: 0, step: .85, ghosts: null };
// v4.2 (Alex, 18 Dec: «нужен способ обратно всё собрать… кнопка полного разбора и полного отката»): «разобрать» works on any
// build, not only a model; `full` takes the frame out of the vise too. At the frontier it is the player's own hands, slower.
function stripModel(full) {
  const sc = S.mode, w = S.wpn[sc]; STRIP.sc = sc;
  if (!sc) return say('Сначала положи сборку в тиски или на стапель.', 'error');
  if (!w.housing || (!full && !Object.keys(w.parts).length)) return say('В тисках нечего разбирать.', 'error');
  if (STRIP.on || REV.on) return; STRIP.full = !!full; STRIP.step = sc === 'ship' ? 1.2 : BENCH.tier === 'center' ? .85 : 1.2;
  if (w.item && w.item.plan) S.lastPlan = { item: w.item, plan: w.item.plan };
  if (S.grab) backToRack(S.grab);
  // remember what stood where, for the contours: the part, its socket and the cables between parts
  STRIP.plan = { parts: Object.keys(w.parts).map(k => [k, w.parts[k]]), cables: w.cables.map(c => ({ a: [...c.a], b: [...c.b], link: c.link })), housing: w.housing.uid };
  const first = { shroud: -2, muzzle: -1 }, order = Object.keys(w.parts).sort((a, b) => (first[a] || 0) - (first[b] || 0) || SOCK_ORDER.indexOf(b) - SOCK_ORDER.indexOf(a));
  STRIP.q = order; STRIP.on = true; STRIP.t = .25; STRIP.t0 = S.clock; LOOK.explode = 0; flag('strip_model'); sfx('detent');
  say(`Разбираю: ${order.length} ${order.length < 5 ? 'детали' : 'деталей'}, по одной, на стойку по рядам. Рама остаётся в тисках.`);
}
const SOCK_ORDER = ['barrel', 'action', 'feed', 'power', 'cap', 'aux', 'cool', 'logic', 'optic', 'stock', 'muzzle', 'shroud'];   // install order: the shroud last, so it comes off first
function stripTick(dt) {
  // at the cradle the hoist carries each heavy part to the rack: the next one waits until it is free
  if (!STRIP.on) return; const w = S.wpn[STRIP.sc || 'hand']; STRIP.t -= dt; if (STRIP.t > 0 || (STRIP.sc === 'ship' && craneBusy())) return;
  const sock = STRIP.q.shift();
  if (!sock && STRIP.full && w.housing) { STRIP.full = false; benchClickPart(w.housing.uid); STRIP.t = STRIP.step; return; }
  if (!sock) { STRIP.on = false; STRIP.dur = S.clock - STRIP.t0; flag('stripped_model'); flag('stripped_model_' + STRIP.sc); showModelGhosts(); say(`Разобрано за ${fmt(STRIP.dur, 1)} с. Контуры на раме показывают, куда вернуть каждую деталь. Собирай: нажми на деталь на стойке.`); mark('bench', 'goal', 'course'); return; }
  const pt = w.parts[sock]; if (!pt) { STRIP.t = 0; return; }
  for (const c of [...w.cables]) if (c.a[0] === pt.uid || c.b[0] === pt.uid) removeCable(w, c);
  pt.screws.forEach((s, i) => after(i * .1, () => { s.t = 0; s.state = 'out'; screwLook(pt, i); driverTo(pt, i); sfx('tick', .3); }));
  after(pt.screws.length * .1 + .05, () => { if (w.parts[sock] === pt) { uninstall(w, pt); driverHomeSoon(); sfx('slide', .3); } });
  STRIP.t = STRIP.step;
}
// ---------- «откат»: back to how the build was when it last left the vise (a model: as it hangs on the stand) ----------
// The item keeps a plan at every take-off: which part in which socket, the cables, the board's settings. The undo takes
// the parts that do not belong out, brings the plan's own parts back from the rack or the drawer one by one (flights,
// arms at the centre), tightens them to the green zone, wires them as they were. A part that is gone (scrapped, or in
// another weapon) is named, and the rest is still put back.
const REV = { on: false, q: [], t: 0 };
function snapPlan(w) { return { housing: w.housing, parts: Object.keys(w.parts).map(k => [k, w.parts[k]]), cables: w.cables.map(c => [c.a[0], c.a[1], c.b[0], c.b[1], c.link]), logic: Object.assign({}, w.logic) }; }
function revertPlan(sc) { const w = S.wpn[sc || S.mode || 'hand']; return (w.item && w.item.plan && { item: w.item, plan: w.item.plan }) || (!w.housing && S.lastPlan) || null; }
function revertBuild() {
  const sc = S.mode, w = sc && S.wpn[sc], R = sc && revertPlan(sc); if (!sc) return; if (STRIP.on || REV.on) return; REV.sc = sc;
  if (!R) return say('Откатывать не к чему: эта сборка ещё не снималась с тисков.', 'error');
  const P = R.plan; if (w.housing && w.housing !== P.housing) return say('В тисках другая рама: сначала разбери всё (кнопка «всё»).', 'error');
  if (S.grab) backToRack(S.grab); clearModelGhosts(); STRIP.plan = null;
  const q = [], step = sc === 'ship' ? .6 : BENCH.tier === 'center' ? .45 : .8, tray = S.tray[sc];
  if (!w.housing) q.push(() => { if (!tray.includes(P.housing)) return say('Рамы этой сборки нет на стойке.', 'error'); trayRemove(P.housing); if (sc === 'ship') { scene.attach(P.housing.mesh); } installHousing(w, P.housing); if (R.item) { w.item = R.item; } });
  q.push(() => { for (const k of Object.keys(w.parts)) { const pt = w.parts[k]; if (!P.parts.some(([s, p]) => s === k && p === pt)) { for (const c of [...w.cables]) if (c.a[0] === pt.uid || c.b[0] === pt.uid) removeCable(w, c); pt.screws.forEach(s => { s.t = 0; s.state = 'out'; }); uninstall(w, pt); } } });
  const missing = [];
  for (const [sock, pt] of P.parts.filter(x => x[0] !== 'shroud').concat(P.parts.filter(x => x[0] === 'shroud'))) q.push(() => {
    if (w.parts[sock] === pt) return; if (!tray.includes(pt)) { missing.push(lc(pt.name)); return; }
    pt.held = false; pt.presentSock = null; if (sc === 'ship' && pt.kg > HEAVY_KG) { const src = pt.mesh.getWorldPosition(new T.Vector3()); trayRemove(pt); craneInstall(w, pt, sock, src); pt.screws.forEach(s => { s.t = .87; s.state = 'ok'; }); return; } trayRemove(pt); seat(w, pt, sock); pt.screws.forEach((s, i) => { s.t = .87; s.state = 'ok'; after(.4 + i * .08, () => { screwLook(pt, i); sfx('seat', .4); }); }); after(.6, () => armRelease(pt)); });
  q.push(() => { for (const [a, ap, b, bp, link] of P.cables) { const A = partByUid(w, a), B = partByUid(w, b); if (!A || !B || w.cables.some(c => c.a[0] === a && c.a[1] === ap && c.b[0] === b && c.b[1] === bp)) continue; const c = { a: [a, ap], b: [b, bp], link, mesh: null }; w.cables.push(c); cableMesh(w, c); } Object.assign(w.logic, P.logic); if (!w.item && R.item) w.item = R.item; sfx('ok'); flag('reverted'); flag('reverted_' + (STRIP.sc || S.mode || 'hand')); mark('bench', 'goal', 'course');
    say(missing.length ? `Откат: всё на месте, кроме ${missing.join(', ')} — этих деталей нет у верстака.` : `Откат готов: сборка как была${R.item ? ` (${R.item.name}${R.item.model ? ', со стенда' : ' №' + R.item.no})` : ''}.`); });
  REV.q = q; REV.on = true; REV.t = .1; REV.step = step; say('Откат: возвращаю сборку, как она была при последнем снятии с тисков.');
}
function revTick(dt) { if (!REV.on) return; REV.t -= dt; if (REV.t > 0 || (REV.sc === 'ship' && craneBusy())) return; const f = REV.q.shift(); if (!f) { REV.on = false; return; } f(); REV.t = REV.step; }
// contours of what stood in each empty socket: the part's own shape, flat cyan, no shadow; gone once the socket is filled
function showModelGhosts() {
  clearModelGhosts(); const sc = STRIP.sc || 'hand', w = S.wpn[sc], P = STRIP.plan; if (!P || !w.housing || w.housing.uid !== P.housing) return;
  const g = new T.Group(); g.userData.ghosts = 1; w.group.add(g); STRIP.ghosts = { g, by: {} };
  for (const [sock, pt] of P.parts) {
    if (w.parts[sock]) continue; let m = pt.std ? buildPartMesh(null, sc, pt.std, {}, null, 500, true) : buildPartMesh(pt.type, sc, null, pt.p, pt.mat, pt.q, true);
    if (sock === 'shroud') { m = new T.Group(); refitShroud({ scale: sc, housing: w.housing, parts: Object.fromEntries(P.parts), cables: P.cables, logic: w.logic }, { mesh: m }, GHOST_M); }
    m.traverse(c => { if (c.isMesh) c.material = GHOST_M; });
    const s = sock === 'muzzle' ? ghostMuzzle(w, P) : socketPos(w, sock); if (!s) continue; m.position.set(s[0], s[1], s[2]); m.userData.ghost = sock; g.add(m); STRIP.ghosts.by[sock] = m;
  }
  mark('bench');
}
function ghostMuzzle(w, P) { const bar = P.parts.find(x => x[0] === 'barrel'); if (!bar) return null; const tmp = { scale: w.scale, housing: w.housing, parts: { barrel: w.parts.barrel || bar[1] } }; return socketPos(tmp, 'muzzle'); }
function clearModelGhosts() { if (STRIP.ghosts) { STRIP.ghosts.g.parent && STRIP.ghosts.g.parent.remove(STRIP.ghosts.g); STRIP.ghosts = null; } }
// each frame: a filled socket drops its contour; with every part back the contours are gone
function ghostsTick() {
  const G = STRIP.ghosts; if (!G) return; const w = S.wpn[STRIP.sc || 'hand'];
  if (!w.housing || !STRIP.plan || w.housing.uid !== STRIP.plan.housing) return clearModelGhosts();
  for (const sock in G.by) { const m = G.by[sock]; m.visible = !w.parts[sock]; if (sock === 'muzzle' && m.visible) { const s = ghostMuzzle(w, STRIP.plan); if (s) m.position.set(s[0], s[1], s[2]); } }
  if (Object.keys(G.by).every(k => w.parts[k])) { clearModelGhosts(); flag('model_rebuilt'); flag('model_rebuilt_' + w.scale); say('Все детали на месте. Подключи кабели, как было, и затяни винты.'); }
}
// the cables the model had and the rebuilt one does not: a dashed hologram line between the two ports
// the contour: cyan, see-through, additive, a hint of the place and never the thing itself (ТЗ принцип 2)
const GHOST_M = new T.MeshBasicMaterial({ color: 0x6fd6ea, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending });
const GHOST_LINE = new T.LineDashedMaterial({ color: 0x8fd3e0, dashSize: .006, gapSize: .004, transparent: true, opacity: .8, depthTest: false });
function cableHints() {
  const w = S.wpn.hand, P = BENCH.tier === 'center' ? STRIP.plan : null; if (S.cableHints) { for (const l of S.cableHints) l.parent && l.parent.remove(l); S.cableHints = null; }
  if (!P || !w.housing || w.housing.uid !== P.housing || S.mode !== 'hand') return; S.cableHints = [];
  for (const c of P.cables) {
    const A = partByUid(w, c.a[0]), B = partByUid(w, c.b[0]); if (!A || !B || (A !== w.housing && !A.sock) || !B.sock) continue;
    if (w.cables.some(x => x.a[0] === c.a[0] && x.a[1] === c.a[1] && x.b[0] === c.b[0] && x.b[1] === c.b[1])) continue;
    const g = new T.BufferGeometry().setFromPoints([portPos(w, c.a[0], c.a[1]), portPos(w, c.b[0], c.b[1])]), l = new T.Line(g, GHOST_LINE); l.computeLineDistances(); l.renderOrder = 7; l.userData.tag = 1; w.group.add(l); S.cableHints.push(l);
  }
}

// ---------- the bench's screens: the interface moves onto the console (v4.1, решение Лёши 18 дек: «максимально на MFD») ----------
// Star Citizen keeps a ship's state on its MFDs and the interaction label at the pointer, not in a strip across the view.
// The bench does the same. «Цепи» on the pegboard over the rack: the five chains, a row lit lights its parts on the weapon.
// «Изделие» on the backdrop over the vise: name, role, mass and balance, the side schema, the bench's prediction and the
// numbers. The control strip on the desk's front apron: take off, explode, lay apart, example, leave, and the logic board's
// settings when a board stands in the frame. A screen answers the hand cursor by the region under it (the ray's uv).
// Line height on the final frame is held to the text norm of ПВ-026 (18–24 px); the test measures it.
const MFD = { list: [], by: {} };
const MFD_INK = { center: { bg: '#0c1218', bar: '#16202a', ink: '#e9e4d8', dim: '#8fa0ad', acc: '#8fd3e0', line: 'rgba(110,160,190,.12)' },
  frontier: { bg: '#15110c', bar: '#221a12', ink: '#f0c98a', dim: '#a38a66', acc: '#f2b45a', line: 'rgba(200,150,90,.12)' } };
const mfdInk = () => MFD_INK[BENCH.tier] || MFD_INK.center;
// text that never runs past its cell: the size comes down until it fits (but not below 85%, the line norm is checked on the frame)
function txtFit(g, s, x, y, size, maxW, color, weight = 500, font = FONT, align = 'left') { g.font = `${weight} ${size}px ${font}`; const w = g.measureText(s).width; let z = size; if (w > maxW) z = Math.max(size * .85, size * maxW / w); g.font = `${weight} ${z}px ${font}`; let t = s; while (g.measureText(t).width > maxW && t.length > 3) t = t.slice(0, -2) + '…'; txt(g, t, x, y, z, color, weight, font, align); }
function mfdMake(key, parent, w, h, ppm, draw, pos, rot, minFont, sc = 'hand', page = key, kf) {
  const K = kf || (sc === 'ship' ? 1.35 : 1);
  const b = board(w, h, ppm, (g, W, H) => { const r = [], c0 = MFD.cur, k0 = MFD.curKey, kk = MFD.k; MFD.cur = sc; MFD.curKey = page; MFD.k = K; draw(g, W, H, r); MFD.cur = c0; MFD.curKey = k0; MFD.k = kk; m.regions = r; }, parent); b.position.copy(pos); if (rot) b.rotation.copy(rot);
  const m = { key, board: b, w, h, regions: [], draw, minFont: minFont * K, sc }; b.userData.mfd = key; MFD.list.push(m); MFD.by[key] = m; bpick(b, 'mfd:' + key, 3); return m;
}
// a region is [x0, y0, x1, y1] in 0..1 of the canvas (y down), an id and the cursor's words for it
const reg = (r, W, H, x0, y0, x1, y1, id, words) => r.push({ x0: x0 / W, y0: y0 / H, x1: x1 / W, y1: y1 / H, id, words });
function mfdRegion(key, uv) { const m = MFD.by[key]; if (!m || !uv) return null; const x = uv.x, y = 1 - uv.y; return m.regions.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1) || null; }
// ---- one picture at every distance (Alex, 18 Dec): the drawing carries the real state and reads from the overview; the words
// are small and come readable when the player leans in (wheel or Z). Text sizes are fractions of the canvas, about 10 px on
// the overview frame and 25–50 px at 2.5–5× zoom.
const ST_COL = { ok: '#7fc89a', warn: '#f2b45a', fail: '#e0644a', na: '#3d4853' };
const SHORT = { housing: 'рама', barrel: 'ствол', emitter: 'эмиттер', rails: 'рельсы', action: 'затвор', feed: 'подача', power: 'ячейка', cap: 'конденсатор', cooler: 'радиатор', logic: 'плата', optic: 'прицел', stock: 'приклад', brake: 'тормоз', coil: 'катушка', lens: 'фокусер', shroud: 'кожух' };
const shortOf = p => p ? (p.std ? SHORT[STD[p.std].slot] || STD[p.std].name : SHORT[p.type] || p.type) : '';
// the parts of a chain in the order the energy, the round or the heat goes through them; null = a place with nothing in it yet
function chainNodes(w, key) {
  const P = w.parts, B = P.barrel, cool = P.cool || (P.aux && P.aux.type === 'cooler' ? P.aux : null), cons = P.muzzle && P.muzzle.type === 'coil' ? P.muzzle : B;
  if (key === 'mount') return [w.housing, ...Object.values(P)];
  if (key === 'feed') return [P.feed || null, P.action || null, B || null];
  if (key === 'power') return [P.power || null, ...(P.cap ? [P.cap] : []), cons || null];
  if (key === 'signal') return [{ trig: true }, ...(P.logic ? [P.logic] : []), (B && B.type === 'rails' ? P.cap : cons) || null];
  if (key === 'heat') return [B || null, cool || null];
  return [];
}
const linked = (w, a, b) => !!(a && b && w.cables.some(c => { const A = a.trig ? w.housing.uid : a.uid; return (c.a[0] === A && c.b[0] === b.uid) || (c.b[0] === A && c.a[0] === b.uid); }));
function pageChains(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  const w = S.wpn[MFD.cur || 'hand'], c = w.housing ? compute(w) : null, fs = H * .055 * (MFD.k || 1);
  txt(g, 'ЦЕПИ', W * .03, H * .06, fs, k.dim, 700); g.fillStyle = c ? (c.ready ? ST_COL.ok : ST_COL.fail) : ST_COL.na; g.fillRect(W * .2, H * .045, W * .77, H * .03);
  txt(g, c ? (c.ready ? 'стреляет' : 'не стреляет') : 'рамы нет', W * .97, H * .1, fs * .85, k.dim, 500, FONT, 'right');
  const rh = H * .165;
  CHAIN_NAMES.forEach(([key, name], i) => {
    const y = H * .15 + i * rh, cy = y + rh * .5, ch = c && c.chains[key], st = ch ? ch.state : 'na', col = ST_COL[st];
    g.fillStyle = HI.key === key ? 'rgba(240,138,75,.16)' : 'rgba(255,255,255,.025)'; g.fillRect(W * .02, y + rh * .08, W * .96, rh * .84);
    g.fillStyle = col; g.fillRect(W * .02, y + rh * .08, W * .012, rh * .84);
    txt(g, name, W * .045, y + rh * .26, fs * .8, k.dim, 600);
    const nodes = c ? chainNodes(w, key) : [], x0 = W * .06, x1 = W * .95;
    if (key === 'mount') {   // every part a square, coloured by its screws: the fastening at a glance
      const n = Math.max(1, nodes.length), sw = Math.min(W * .06, (x1 - x0) / n * .7);
      nodes.forEach((p, j) => { const x = x0 + (j + .5) * (x1 - x0) / n, ss = p ? screwState(p) : 'out'; g.fillStyle = ss === 'ok' ? ST_COL.ok : ss === 'loose' ? ST_COL.warn : '#56626e'; g.fillRect(x - sw / 2, cy - sw * .35, sw, sw * .7); txt(g, shortOf(p), x, cy + sw * .55, fs * .75, k.dim, 500, FONT, 'center'); });
    } else if (st !== 'na' && nodes.length) {   // the path: a node per part, a line per cable, hollow where a part is missing
      const n = nodes.length, xs = nodes.map((_, j) => x0 + W * .05 + j * (x1 - x0 - W * .1) / Math.max(1, n - 1));
      for (let j = 0; j < n - 1; j++) { const ok = key === 'feed' ? !!(nodes[j] && nodes[j + 1]) : linked(w, nodes[j], nodes[j + 1]); g.strokeStyle = ok ? col : '#3d4853'; g.lineWidth = H * (ok ? .012 : .006); g.setLineDash(ok ? [] : [H * .02, H * .015]); g.beginPath(); g.moveTo(xs[j], cy); g.lineTo(xs[j + 1], cy); g.stroke(); g.setLineDash([]); }
      nodes.forEach((p, j) => { g.beginPath(); g.arc(xs[j], cy, H * .026, 0, 7); if (p) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = '#56626e'; g.lineWidth = H * .006; g.stroke(); } txt(g, p && p.trig ? 'спуск' : p ? shortOf(p) : 'нет', xs[j], cy + H * .055, fs * .75, p ? k.dim : '#56626e', 500, FONT, 'center'); });
    } else txt(g, ch ? 'не нужна этому оружию' : '—', W * .5, cy, fs * .7, '#56626e', 500, FONT, 'center');
    reg(r, W, H, 0, y, W, y + rh, 'chain:' + key, [name[0] + name.slice(1).toLowerCase() + ': ' + (ch ? { ok: 'норма', warn: 'замечание', fail: 'не работает', na: 'не нужна' }[st] : 'нет рамы'), (ch ? ch.text : '') + ' · нажми: подсветить детали цепи']);
  });
}
// ---- «Изделие»: the weapon from the side, its centre of mass against the grip, and its numbers as bars against a yardstick
function pageSchema(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], fs = H * .055 * (MFD.k || 1); g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  if (!w.housing) { g.strokeStyle = '#3d4853'; g.setLineDash([H * .03, H * .02]); g.lineWidth = H * .008; g.strokeRect(W * .05, H * .3, W * .4, H * .3); g.setLineDash([]); txt(g, 'тиски пусты: рама со стойки, модель со стенда или своя сборка', W * .5, H * .85, fs, k.dim, 500, FONT, 'center'); reg(r, W, H, 0, 0, W, H, 'item', ['Экран «Изделие»', 'покажет оружие, когда в тисках будет рама']); return; }
  const c = compute(w), role = weaponRole(w, c);
  // the role as a coloured band across the top: one colour per role, the same as on the stand's tags
  g.fillStyle = roleColor(role); g.fillRect(0, 0, W, H * .035);
  txt(g, weaponClass(w, c), W * .02, H * .1, fs * 1.15, k.ink, 700); txt(g, (role || 'без ствола') + ' · рама Р-' + w.housing.p.size + ' · ' + fmt(c.kg, c.kg < 10 ? 2 : 0) + ' кг', W * .53, H * .1, fs * .9, k.dim, 500, FONT, 'right');
  g.save(); g.translate(W * .01, H * .16); drawSchema(g, W * .53, H * .8); g.restore();
  // bars: what the bench predicts, against the yardstick of the hand scale
  const rows = c.mode ? statRows(c, 'hand').filter(q => q[0] !== 'kg' && STAT_REF[q[0]]) .slice(0, 7) : [], bx = W * .57, bw = W * .4, rh2 = H * .8 / Math.max(5, rows.length);
  rows.forEach((q, i) => { const y = H * .17 + i * rh2, f = statFrac(q[0], c.st[q[0] === 'heatkw' ? 'heatKw' : q[0] === 'energy' && c.mode === 'rail' ? 'energy' : q[0]]);
    txt(g, q[1], bx, y + rh2 * .25, fs * .78, k.dim, 500); txt(g, q[2], bx + bw, y + rh2 * .25, fs * .78, k.ink, 600, MONO, 'right');
    g.fillStyle = '#1f2a35'; g.fillRect(bx, y + rh2 * .52, bw, rh2 * .28); if (f != null) { g.fillStyle = f > .66 ? ST_COL.ok : f > .33 ? k.acc : ST_COL.warn; g.fillRect(bx, y + rh2 * .52, bw * f, rh2 * .28); } });
  if (!c.mode) txt(g, 'нет ствола: стрелять нечем', bx, H * .5, fs, ST_COL.warn, 600);
  if (c.issues.length) { g.fillStyle = c.issues[0][0] === 'fail' ? ST_COL.fail : ST_COL.warn; g.beginPath(); g.arc(W * .97, H * .1, H * .03, 0, 7); g.fill(); }
  const pr = predictLine(w);
  reg(r, W, H, 0, 0, W, H, 'item', [weaponClass(w, c) + (role ? ' · ' + role : ''), (pr ? 'расчёт верстака: ' + pr + '. ' : '') + (c.issues.length ? '! ' + c.issues[0][1] : 'стенд проверит расчёт')]);
}
// ---- the control strip: a pictogram per action, the key under it small; the logic board's settings as switches
const MFD_BTNS = [['off', 'снять', 'E'], ['xp', 'разнос', 'V'], ['model', 'разобрать', ''], ['all', 'всё', ''], ['undo', 'откат', ''], ['ex', 'пример', 'H'], ['exit', 'выйти', 'Q']];
function icon(g, id, x, y, s, col) {
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * .12; g.lineCap = 'round'; g.beginPath();
  if (id === 'off') { g.moveTo(x, y + s * .5); g.lineTo(x, y - s * .45); g.moveTo(x - s * .35, y - s * .1); g.lineTo(x, y - s * .45); g.lineTo(x + s * .35, y - s * .1); }
  else if (id === 'xp') { for (const [dx, dy] of [[-.45, -.3], [.45, -.3], [-.45, .3], [.45, .3]]) g.rect(x + dx * s - s * .14, y + dy * s - s * .14, s * .28, s * .28); }
  else if (id === 'model') { g.moveTo(x - s * .5, y - s * .2); g.lineTo(x + s * .5, y - s * .2); g.moveTo(x - s * .5, y + s * .2); g.lineTo(x + s * .1, y + s * .2); g.moveTo(x + s * .2, y + s * .05); g.lineTo(x + s * .45, y + s * .35); }
  else if (id === 'ex') { g.setLineDash([s * .12, s * .1]); g.rect(x - s * .45, y - s * .25, s * .9, s * .5); }
  else if (id === 'all') { for (const dy of [-.3, 0, .3]) { g.moveTo(x - s * .45, y + dy * s); g.lineTo(x + s * .45, y + dy * s); } g.moveTo(x + s * .25, y - s * .5); g.lineTo(x + s * .45, y - s * .3); }
  else if (id === 'undo') { g.arc(x, y, s * .38, Math.PI * 1.1, Math.PI * 2.6); g.moveTo(x - s * .38, y - s * .13); g.lineTo(x - s * .5, y + s * .1); g.moveTo(x - s * .38, y - s * .13); g.lineTo(x - s * .15, y - s * .05); }
  else if (id === 'exit') { g.rect(x - s * .3, y - s * .45, s * .45, s * .9); g.moveTo(x + s * .05, y); g.lineTo(x + s * .55, y); g.moveTo(x + s * .35, y - s * .2); g.lineTo(x + s * .55, y); g.lineTo(x + s * .35, y + s * .2); }
  g.stroke(); g.setLineDash([]);
}
function drawControls(g, W, H, r) {
  // the legend plate over the real controls: each pictogram stands right above its button, the logic board's three
  // controls on the right with their state drawn small; clicking the plate works like the button under it
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], L = w.parts.logic, Wm = 1.36; g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  const fx = x => (x + Wm / 2) / Wm * W, fs = H * .15 * (MFD.k || 1), live = mechLive(w);
  const nb = MFD_BTNS.length; MFD_BTNS.forEach(([id, label, key], i) => { const cx = fx(-Wm / 2 + (i + .5) * (Wm * .62 / nb) + .01), bw = W * .62 / nb, hot = MFD.hot === id, on = id === 'xp' && LOOK.explode;
    icon(g, id, cx, H * .38, H * .34, !live[id] ? '#3d4853' : on || hot ? '#F08A4B' : k.ink); txt(g, label + (key ? ' · ' + key : ''), cx, H * .8, fs, live[id] ? k.dim : '#3d4853', 500, FONT, 'center');
    reg(r, W, H, cx - bw / 2, 0, cx + bw / 2, H, 'btn:' + id, [label[0].toUpperCase() + label.slice(1) + (key ? ` (${key})` : ''), live[id] ? 'нажми (или кнопку под надписью)' : 'сейчас нечего']); });
  const lx = Wm * .5 - Wm * .19; g.strokeStyle = '#2a3642'; g.lineWidth = 2; g.strokeRect(fx(lx - .15), H * .06, fx(lx + .2) - fx(lx - .15), H * .88);
  if (!L) { txt(g, 'плата управления не установлена', fx(lx + .02), H * .5, fs, '#56626e', 500, FONT, 'center'); return; }
  [['l:mode', lx - .1, 'режим', ['один', 'очередь 3', 'авто'][w.logic.mode]], ['l:cut', lx + .04, 'отсечка', w.logic.cut ? w.logic.cut + '% нагрева' : 'выкл'], ['l:auto', lx + .15, 'автоспуск', w.logic.auto ? 'вкл' : 'выкл']].forEach(([id, x, label, val]) => {
    const cx = fx(x); txt(g, label, cx, H * .3, fs, k.dim, 600, FONT, 'center'); txt(g, val, cx, H * .55, fs, k.acc, 600, MONO, 'center');
    reg(r, W, H, cx - W * .05, 0, cx + W * .05, H, 'btn:' + id, ['Плата: ' + label + ' — ' + val, 'нажми, чтобы переключить']); });
}
// ---- the stand's header: six places, each a tile in its role's colour; on the peg, in the hands, in the vise, at a glance
function drawStandHead(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const n = BENCH.standSlots.length, tw = W / n, fs = H * .2 * (MFD.k || 1);
  BENCH.standSlots.forEach((s, i) => { const it = s.item || s.left, x = i * tw, where = s.item ? 'на стенде' : it ? it.where : 'пусто', col = it ? roleColor(it.role) : '#33404c';
    g.fillStyle = s.item ? col : 'rgba(255,255,255,.05)'; g.fillRect(x + tw * .06, H * .14, tw * .88, H * .42); if (!s.item && it) { g.strokeStyle = col; g.lineWidth = H * .04; g.strokeRect(x + tw * .06, H * .14, tw * .88, H * .42); }
    txt(g, it ? it.role : '—', x + tw / 2, H * .7, fs, k.ink, 600, FONT, 'center'); txt(g, where, x + tw / 2, H * .88, fs * .85, s.item ? k.dim : '#f2b45a', 500, FONT, 'center');
    reg(r, W, H, x, 0, x + tw, H, 'slot:' + i, [it ? it.name + ' · ' + it.role : 'Пустое место', s.item ? 'на стенде · нажми на модель: взять или в тиски' : it ? 'сейчас: ' + where : '']); });
}
// ---- the bench's log on the stand's base, bottom left: the last things done, a glyph each, the words small
const EV_ICON = { installed: ['+', '#8fd3e0'], screwed: ['◎', '#7fc89a'], cable: ['~', '#f2c14e'], took: ['↑', '#F08A4B'], strip: ['⇶', '#c9b36a'], measured: ['◉', '#7fc89a'], shroud: ['▭', '#9bb85a'], tier: ['◆', '#b58ad6'], stamped: ['✦', '#2f8fd8'], proof: ['!', '#e0644a'] };
function drawLog(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const fs = H * .075 * (MFD.k || 1), L = (S.events || []).slice(-6).reverse();
  txt(g, 'журнал верстака', W * .03, H * .09, fs, k.dim, 600);
  L.forEach((e, i) => { const y = H * .25 + i * H * .125, [ic, col] = EV_ICON[e.kind] || ['·', k.dim]; g.fillStyle = col; g.globalAlpha = 1 - i * .12; g.fillRect(W * .03, y - H * .05, H * .1, H * .1); g.globalAlpha = 1;
    txt(g, ic, W * .03 + H * .05, y, H * .085, k.bg, 700, FONT, 'center'); txt(g, e.text, W * .03 + H * .15, y, fs, k.dim, 500); });
  if (!L.length) txt(g, 'пока пусто', W * .03, H * .3, fs, '#56626e', 500);
  reg(r, W, H, 0, 0, W, H, 'log', ['Журнал верстака', L.length ? L.map(e => e.text).join(' · ') : 'что сделано у верстака']);
}
// ---- under the rack, bottom right: how many parts each row holds, on the rack and in the drawer, a bar per role
function drawRackStock(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const rows = BENCH.rows, n = rows.length, bw = W * .92 / n, fs = H * .08 * (MFD.k || 1);
  const cnt = {}; for (const p of S.tray.hand) { const ro = roleOf(p); cnt[ro] = cnt[ro] || [0, 0]; cnt[ro][p.drawer ? 1 : 0]++; }
  const max = Math.max(4, ...Object.values(cnt).map(v => v[0] + v[1]));
  txt(g, 'на стойке · в ящике', W * .04, H * .09, fs, k.dim, 600); txt(g, `всего ${S.tray.hand.length}`, W * .96, H * .09, fs, k.dim, 600, FONT, 'right');
  rows.forEach((ro, i) => { const [a, b] = cnt[ro.role] || [0, 0], x = W * .04 + i * bw, base = H * .82, hh = H * .6, lit = S.selSock && rowsFor(S.selSock).includes(ro.role);
    g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + bw * .12, base - hh, bw * .76, hh);
    g.fillStyle = lit ? '#F08A4B' : k.acc; g.fillRect(x + bw * .12, base - hh * a / max, bw * .76, hh * a / max);
    g.fillStyle = '#56626e'; g.fillRect(x + bw * .12, base - hh * (a + b) / max, bw * .76, hh * b / max);
    txt(g, ro.name.slice(0, 4).toLowerCase(), x + bw / 2, H * .91, fs * .8, k.dim, 500, FONT, 'center');
    reg(r, W, H, x, 0, x + bw, H, 'row:' + ro.role, [ro.name + `: ${a} на стойке, ${b} в ящике`, 'ряд стойки']); });
}

// ======== v4.1b: the screens become instruments (Alex: «намного сильнее усложним экраны, визуализации и кнопки… удиви») ========
// Each big screen sits in a bezel with physical soft-keys down its sides, the way a fighter's or a Star Citizen ship's MFD
// pages: a key's label is drawn on the glass next to it, its lamp lit on the page in view. Every page draws the weapon's
// real numbers; the words are small and come readable when leaning in.
MFD.page = { item: 'overview', chains: 'chains', itemS: 'overview', chainsS: 'chains' };
const PAGES = { item: [['overview', 'ОБЗОР'], ['ballistics', 'БАЛЛИСТИКА'], ['schema', 'СХЕМА'], ['passport', 'ПАСПОРТ']], chains: [['chains', 'ЦЕПИ'], ['energy', 'ЭНЕРГИЯ'], ['heat', 'ТЕПЛО'], ['torque', 'КРЕПЁЖ']] }; PAGES.itemS = PAGES.item; PAGES.chainsS = PAGES.chains;
const SLOT_COL = { housing: '#9fb3c2', barrel: '#8fd3e0', action: '#c9b36a', feed: '#9bb85a', power: '#e0644a', cap: '#e0644a', cool: '#5aa8e8', aux: '#5aa8e8', logic: '#f2c14e', optic: '#b58ad6', stock: '#8a96a2', muzzle: '#6fb0e8', shroud: '#56626e' };
function grid(g, x, y, w, h, step, col) { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (let i = x; i <= x + w + .1; i += step) { g.moveTo(i, y); g.lineTo(i, y + h); } for (let j = y; j <= y + h + .1; j += step) { g.moveTo(x, j); g.lineTo(x + w, j); } g.stroke(); }
// the soft-key labels along an edge: a tab on the glass by each key, the page in view lit
function softLabels(g, W, H, key, side, colW) {
  // vertical tabs in their own column along the edge, as the legends of a real MFD's option keys: never over the content
  const k = mfdInk(), P = PAGES[key], cw = colW || W * .05, fs = Math.min(cw * .42, H * .045);
  g.fillStyle = '#0a0f14'; g.fillRect(side === 'L' ? 0 : W - cw, 0, cw, H);
  P.forEach(([id, label], i) => { const y = H * (.2 + i * .2), on = MFD.page[key] === id, x = side === 'L' ? 0 : W - cw;
    g.fillStyle = on ? k.acc : '#2a3642'; g.fillRect(x, y - H * .085, cw * .12, H * .17);
    g.save(); g.translate(x + cw * .58, y); g.rotate(-Math.PI / 2); txt(g, label, 0, 0, fs, on ? k.acc : '#6c7884', 700, FONT, 'center'); g.restore(); });
}
// a 240° arc gauge with ticks, a value arc, the value and its label small
function arcGauge(g, cx, cy, R, f, col, val, label, fs) {
  const a0 = Math.PI * .75, a1 = Math.PI * 2.25, k = mfdInk(); g.lineCap = 'butt';
  g.strokeStyle = '#22303c'; g.lineWidth = R * .16; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
  if (f != null) { g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, R, a0, a0 + (a1 - a0) * f); g.stroke(); }
  g.strokeStyle = '#4a5866'; g.lineWidth = 1.2; for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10, r0 = R * (i % 5 ? .7 : .62); g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * R * .78, cy + Math.sin(a) * R * .78); g.stroke(); }
  txt(g, val, cx, cy, fs, k.ink, 600, MONO, 'center'); txt(g, label, cx, cy + R * .95, fs * .85, k.dim, 500, FONT, 'center');
}
// the weapon as a point cloud from its own drawn geometry, each part in its socket's colour: a hologram of the real thing
function pointCloud(g, x0, y0, w0, h0, w) {
  // the weapon from the side in its own triangles, each part a translucent fill and a fine edge in its socket's colour:
  // a blueprint hologram of the real geometry, not a drawing of it
  const tris = []; w.group.updateMatrixWorld(true); const inv = w.group.matrixWorld.clone().invert(), _v = new T.Vector3(), mm = new T.Matrix4();
  const add = (pt, col) => { pt.mesh.updateMatrixWorld(true); pt.mesh.traverse(m => { if (!drawn(m)) return; mm.multiplyMatrices(inv, m.matrixWorld); const pa = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : pa.count, st = Math.max(1, Math.floor(n / 3 / 500)) * 3;
    for (let i = 0; i + 2 < n; i += st) { const t = []; for (let j = 0; j < 3; j++) { _v.fromBufferAttribute(pa, ix ? ix.getX(i + j) : i + j).applyMatrix4(mm); t.push(_v.z, _v.y); } tris.push([t, col]); } }); };
  add(w.housing, SLOT_COL.housing); for (const s in w.parts) add(w.parts[s], SLOT_COL[s] || '#8fa0ad');
  if (!tris.length) return null; let z0 = 1e9, z1 = -1e9, ya = 1e9, yb = -1e9; for (const [t] of tris) for (let j = 0; j < 6; j += 2) { z0 = Math.min(z0, t[j]); z1 = Math.max(z1, t[j]); ya = Math.min(ya, t[j + 1]); yb = Math.max(yb, t[j + 1]); }
  const k = Math.min(w0 / (z1 - z0 || 1), h0 / (yb - ya || 1)) * .96, ox = x0 + w0 / 2 - (z0 + z1) / 2 * k, oy = y0 + h0 / 2 + (ya + yb) / 2 * k, X = z => ox + z * k, Y = y => oy - y * k;
  g.lineWidth = .6; for (const [t, col] of tris) { g.beginPath(); g.moveTo(X(t[0]), Y(t[1])); g.lineTo(X(t[2]), Y(t[3])); g.lineTo(X(t[4]), Y(t[5])); g.closePath(); g.fillStyle = col; g.globalAlpha = .07; g.fill(); g.strokeStyle = col; g.globalAlpha = .22; g.stroke(); } g.globalAlpha = 1;
  return { X, Y, k };
}
function pageOverview(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), role = weaponRole(w, c), fs = H * .056 * (MFD.k || 1), L = W * .065, R2 = W * .985;
  g.fillStyle = roleColor(role); g.fillRect(L, 0, R2 - L, H * .025);
  txt(g, weaponClass(w, c), L + W * .01, H * .08, fs * 1.2, k.ink, 700); txt(g, `${role || 'без ствола'} · ${w.scale === 'ship' ? 'лафет ' + SC.ship.size[w.housing.p.size - 1] : 'рама Р-' + w.housing.p.size} · ${fmt(c.kg, c.kg < 10 ? 2 : 0)} кг`, R2 - W * .01, H * .08, fs, k.dim, 500, FONT, 'right');
  const bx = L + W * .005, by = H * .15, bw = (R2 - L) * .56, bh = H * .62; grid(g, bx, by, bw, bh, H * .05, 'rgba(110,160,190,.07)');
  const pc = pointCloud(g, bx, by, bw, bh, w);
  if (pc && c.comZ != null) { const H0 = housingDef(w.scale, w.housing.p.size), gx = w.scale === 'hand' ? pc.X(H0.grip[0]) : pc.X(0), cx = pc.X(c.comZ), yb = by + bh - H * .03;
    g.strokeStyle = '#6f8696'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(gx, by + H * .02); g.lineTo(gx, yb); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e6c440'; g.beginPath(); g.moveTo(cx, yb - H * .045); g.lineTo(cx - H * .025, yb); g.lineTo(cx + H * .025, yb); g.fill(); txt(g, 'ЦТ', cx, yb + H * .03, fs * .8, '#e6c440', 700, FONT, 'center'); txt(g, 'рукоять', gx, by + H * .03, fs * .75, '#6f8696', 500, FONT, 'center'); }
  // six arc gauges: what the weapon does, against the yardstick of the hand scale
  const rows = c.mode ? statRows(c, w.scale).filter(q => STAT_REF[q[0]] && q[0] !== 'kg').slice(0, 6) : [], gx0 = L + (R2 - L) * .6, gw = (R2 - gx0) / 3, R = Math.min(gw * .32, H * .13);
  rows.forEach((q, i) => { const cx = gx0 + (i % 3 + .5) * gw, cy = by + H * .14 + Math.floor(i / 3) * H * .34, f = statFrac(q[0], c.st[q[0] === 'heatkw' ? 'heatKw' : q[0]], w.scale);
    arcGauge(g, cx, cy, R, f, f == null ? '#56626e' : f > .66 ? ST_COL.ok : f > .33 ? k.acc : ST_COL.warn, q[2].split(' ')[0], q[1], fs * .9); });
  // the strip of chain lamps and the prediction under the hologram
  CHAIN_NAMES.forEach(([key, name], i) => { const ch = c.chains[key], x = bx + i * bw / 5; g.fillStyle = ST_COL[ch ? ch.state : 'na']; g.fillRect(x + 2, by + bh + H * .04, bw / 5 - 4, H * .025); txt(g, name.toLowerCase(), x + bw / 10, by + bh + H * .1, fs * .75, k.dim, 500, FONT, 'center'); });
  const pr = predictLine(w); if (pr) txt(g, 'расчёт: ' + pr, gx0, H * .93, fs * .78, k.acc, 500, MONO);
  reg(r, W, H, L, 0, R2, H, 'item', [weaponClass(w, c) + (role ? ' · ' + role : ''), (pr ? 'расчёт верстака: ' + pr + '. ' : '') + (c.issues.length ? '! ' + c.issues[0][1] : 'стенд проверит расчёт')]);
}
// ballistics, arcade (SC-like): the projectile's drop over range, time of flight at 25/50/100 m, the spread cone; the model
// of the same role on the stand drawn dashed as the yardstick
function pageBallistics(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .055 * (MFD.k || 1), L = W * .065, R2 = W * .985; txt(g, 'БАЛЛИСТИКА · снаряд', L + W * .01, H * .07, fs * 1.1, k.ink, 700);
  if (!c.mode) { txt(g, 'нет ствола', W * .5, H * .5, fs, ST_COL.warn, 600, FONT, 'center'); return; }
  const v = c.st.projV || 1, role = weaponRole(w, c), ref = STANDING.find(it => it && it.role === role && it.w !== w);
  txt(g, `${fmt(v)} м/с${c.mode === 'beam' ? ' · лазерный снаряд' : c.mode === 'rail' ? ' · болванка' : ''}`, R2 - W * .01, H * .07, fs, k.acc, 600, MONO, 'right');
  const px = L + W * .05, py = H * .16, pw = (R2 - L) * .62, ph = H * .62, D = w.scale === 'ship' ? 600 : 150, maxDrop = Math.max(.05, 4.905 * (D / v) ** 2 * 1.25, ref && ref.c.st.projV ? 4.905 * (D / ref.c.st.projV) ** 2 * 1.1 : 0), X = d => px + d / D * pw, Y = dr => py + dr / maxDrop * ph;
  grid(g, px, py, pw, ph, pw / 6, 'rgba(110,160,190,.08)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  for (const d of [0, 1, 2, 3, 4, 5, 6].map(i => i * D / 6)) txt(g, d + ' м', X(d), py + ph + H * .04, fs * .75, k.dim, 500, FONT, 'center');
  for (let i = 0; i <= 4; i++) { const dr = maxDrop * i / 4; txt(g, fmt(dr * 100, dr < .1 ? 1 : 0) + ' см', px - W * .008, Y(dr), fs * .75, k.dim, 500, FONT, 'right'); }
  const curve = (vv, col, dash) => { g.strokeStyle = col; g.lineWidth = 2.2; g.setLineDash(dash || []); g.beginPath(); for (let d = 0; d <= D; d += 2) { const t = d / vv, dr = Math.min(maxDrop, 4.905 * t * t); d ? g.lineTo(X(d), Y(dr)) : g.moveTo(X(d), Y(dr)); } g.stroke(); g.setLineDash([]); };
  // the spread cone around the line of sight: the bench's spread at 25 m, opening linearly
  g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
  const sp = (c.st.spread || 0) / 100, cone = d => sp * d / 25; g.fillStyle = 'rgba(143,211,224,.08)'; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(D), Y(0) - cone(D) / maxDrop * ph / 2); g.lineTo(X(D), Y(0) + cone(D) / maxDrop * ph / 2); g.fill();
  if (ref && ref.c.st.projV) curve(ref.c.st.projV, '#6c7884', [6, 5]); curve(v, k.acc); g.restore();
  for (const d of (w.scale === 'ship' ? [100, 320, 600] : [25, 50, 100])) { const t = d / v; g.fillStyle = k.ink; g.beginPath(); g.arc(X(d), Y(Math.min(maxDrop, 4.905 * t * t)), 3.5, 0, 7); g.fill(); txt(g, `${fmt(t * 1000)} мс`, X(d), Y(Math.min(maxDrop, 4.905 * t * t)) - H * .04, fs * .75, k.ink, 600, MONO, 'center'); }
  // the right column: hits per magazine, energy at range (arcade falloff to 60% at 150 m), the yardstick's name
  const cx = px + pw + W * .04; let y = py + H * .02;
  const row = (a, b) => { txt(g, a, cx, y, fs * .8, k.dim, 500); txt(g, b, R2 - W * .01, y, fs * .85, k.ink, 600, MONO, 'right'); y += H * .085; };
  row('скорость', fmt(v) + ' м/с'); row('до 100 м', fmt(100 / v * 1000) + ' мс'); row('падение на 100 м', fmt(Math.min(999, 4.905 * (100 / v) ** 2 * 100)) + ' см'); row('кучность', fmt(c.st.spread || 0, 1) + ' см/25 м');
  if (c.st.energy) { row('энергия у дула', fmtE(c.st.energy)); row('на 150 м', fmtE(c.st.energy * .6)); }
  txt(g, ref ? `пунктир: ${ref.name} со стенда` : 'эталона этой роли на стенде нет', cx, H * .92, fs * .75, '#6c7884', 500);
  reg(r, W, H, L, 0, R2, H, 'item', ['Баллистика: ' + fmt(v) + ' м/с', `до 100 м за ${fmt(100 / v * 1000)} мс, падение ${fmt(4.905 * (100 / v) ** 2 * 100)} см; пунктир — модель этой роли со стенда`]);
}
function pagePassport(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .055 * (MFD.k || 1), L = W * .065, R2 = W * .985, it = w.item;
  txt(g, 'ПАСПОРТ', L + W * .01, H * .07, fs * 1.1, k.ink, 700);
  const pm = it ? passportMeta(it) : { role: weaponRole(w, c) || '—', frame: `Р-${w.housing.p.size}`, made: BENCH.tier === 'frontier' ? 'фронтир' : 'центр', serial: null, why: 'ещё не снято с тисков' };
  const box = (x, y, ww, label, val, col) => { g.strokeStyle = '#2a3642'; g.strokeRect(x, y, ww, H * .13); txt(g, label, x + W * .008, y + H * .035, fs * .75, k.dim, 500); txt(g, val, x + W * .008, y + H * .09, fs * .95, col || k.ink, 600, MONO); };
  const cw = (R2 - L - W * .02) / 3;
  box(L + W * .01, H * .14, cw - W * .01, 'номер', pm.serial || 'без номера', pm.serial ? k.ink : ST_COL.warn); box(L + W * .01 + cw, H * .14, cw - W * .01, 'роль', pm.role); box(L + W * .01 + 2 * cw, H * .14, cw - W * .01, 'собрано', pm.made.split(',')[0]);
  box(L + W * .01, H * .3, cw - W * .01, 'редакция', it ? 'ред. ' + it.rev : '—'); box(L + W * .01 + cw, H * .3, cw - W * .01, 'проба', it && it.proof ? (it.proof.ok ? '125% выдержал' : 'брак') : '—', it && it.proof && !it.proof.ok ? ST_COL.fail : null); box(L + W * .01 + 2 * cw, H * .3, cw - W * .01, 'клеймо', it && it.stamp || '—');
  // the parts as a table: socket, part, material and grade, mass
  let y = H * .5; txt(g, 'узлы', L + W * .01, y, fs * .8, k.dim, 600); y += H * .06;
  for (const p of [w.housing, ...Object.values(w.parts)].slice(0, 7)) { const sock = p === w.housing ? 'рама' : SOCK[p.sock] ? SOCK[p.sock].name.replace('гнездо ', '') : ''; g.fillStyle = SLOT_COL[p === w.housing ? 'housing' : p.sock] || '#8fa0ad'; g.fillRect(L + W * .01, y - H * .015, W * .008, H * .03);
    txt(g, sock, L + W * .025, y, fs * .75, k.dim, 500); txt(g, p.name, L + W * .15, y, fs * .75, k.ink, 500); txt(g, p.std ? 'стандарт Q500' : `${lc(MATS[p.mat].name)} Q${p.q}`, L + W * .55, y, fs * .75, k.dim, 500, MONO); txt(g, fmt(p.kg, 2) + ' кг', R2 - W * .01, y, fs * .75, k.ink, 500, MONO, 'right'); y += H * .055; }
  reg(r, W, H, L, 0, R2, H, 'item', ['Паспорт: ' + (pm.serial || 'без номера'), `${pm.role} · рама ${pm.frame} · ${pm.made}`]);
}
function drawItem(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand']; g.fillStyle = k.bg; g.fillRect(0, 0, W, H);
  if (!w.housing) { const L = W * .06; g.strokeStyle = '#3d4853'; g.setLineDash([H * .03, H * .02]); g.lineWidth = H * .008; g.strokeRect(W * .2, H * .3, W * .6, H * .3); g.setLineDash([]); txt(g, 'тиски пусты: рама со стойки, модель со стенда или своя сборка', W * .5, H * .78, H * .05, k.dim, 500, FONT, 'center'); reg(r, W, H, L, 0, W - L, H, 'item', ['Экран «Изделие»', 'покажет оружие, когда в тисках будет рама']); }
  else { const pg = MFD.page[MFD.curKey || 'item']; if (pg === 'ballistics') pageBallistics(g, W, H, r); else if (pg === 'schema') { g.save(); g.translate(W * .07, H * .06); drawSchema(g, W * .86, H * .9); g.restore(); reg(r, W, H, W * .06, 0, W * .94, H, 'item', ['Схема сбоку', 'гнёзда, детали, кабели, центр тяжести']); } else if (pg === 'passport') pagePassport(g, W, H, r); else pageOverview(g, W, H, r); }
  softLabels(g, W, H, MFD.curKey || 'item', 'L', W * .05);
}
// ---- the chains screen's other pages: the power bus with the capacitor's charge, heat under fire, the torque of every screw
function pageEnergy(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'ЭНЕРГИЯ', L, H * .07, fs * 1.1, k.ink, 700);
  const B = w.parts.barrel, cons = w.parts.muzzle && w.parts.muzzle.type === 'coil' ? w.parts.muzzle : B, pf = cons && powerFrom(w, cons), cell = w.parts.power, cap = w.parts.cap;
  if (!c.mode || c.mode === 'kin') { txt(g, c.mode ? 'кинетике питание не нужно: энергию даёт патрон' : 'нет ствола', W * .55, H * .5, fs * .9, k.dim, 500, FONT, 'center'); reg(r, W, H, L, 0, W, H, 'page', ['Энергия', 'питание не нужно']); return; }
  // the bus: cell → (capacitor) → consumer, a block each with its power or energy, the links lit if wired
  const blocks = [[cell, cell ? fmtP(STD[cell.std].rate) : 'нет ячейки', '#e0644a'], ...(cap ? [[cap, fmtE(capEnergy(cap, 'hand')), '#e0644a']] : []), [cons, c.mode === 'beam' ? fmtP(c.st.rated || 0) : c.mode === 'rail' ? fmtE(c.st.energy || 0) : '', '#8fd3e0']];
  const bw = (W - L * 1.3) / blocks.length;
  blocks.forEach(([p, val, col], i) => { const x = L + i * bw, y = H * .17; g.strokeStyle = p ? col : '#3d4853'; g.lineWidth = 2; g.strokeRect(x + W * .01, y, bw - W * .05, H * .18); txt(g, p ? shortOf(p) : '—', x + W * .02, y + H * .05, fs * .8, k.ink, 600); txt(g, val, x + W * .02, y + H * .12, fs * .75, k.dim, 500, MONO);
    if (i) { const on = linked(w, blocks[i - 1][0], p); g.strokeStyle = on ? col : '#3d4853'; g.setLineDash(on ? [] : [5, 4]); g.beginPath(); g.moveTo(x - W * .04 + W * .01, y + H * .09); g.lineTo(x + W * .01, y + H * .09); g.stroke(); g.setLineDash([]); } });
  // the capacitor's charge, 1 − e^(−t/τ), with the charge time marked; or the beam's draw against the cell's limit
  const px = L, py = H * .45, pw = W * .82, ph = H * .38; grid(g, px, py, pw, ph, pw / 8, 'rgba(110,160,190,.07)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  if (c.mode === 'rail' || (c.mode === 'hyb' && cap)) { const T5 = Math.max(.5, (c.st.charge || 1) * 1.6), tau = (c.st.charge || 1) / 3; g.strokeStyle = '#e0644a'; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * T5, q = 1 - Math.exp(-t / tau); const X = px + i / 60 * pw, Y = py + ph - q * ph; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
    const xc = px + (c.st.charge || 0) / T5 * pw; g.strokeStyle = k.acc; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(xc, py); g.lineTo(xc, py + ph); g.stroke(); g.setLineDash([]); txt(g, `заряд ${fmt(c.st.charge || 0, 2)} с`, xc + W * .01, py + H * .05, fs * .75, k.acc, 600, MONO); txt(g, 'время, с', px + pw, py + ph + H * .05, fs * .7, k.dim, 500, FONT, 'right'); }
  else { const lim = cell ? STD[cell.std].rate : 0, want = c.st.rated || 0, mx = Math.max(lim, want) * 1.2 || 1; [['ячейка отдаёт', lim, '#e0644a'], ['эмиттер берёт', want, '#8fd3e0'], ['в снаряд', c.st.beam || 0, '#7fc89a']].forEach(([lab, val, col], i) => { const y = py + H * .07 + i * H * .11; g.fillStyle = '#22303c'; g.fillRect(px + W * .25, y - H * .03, pw * .7, H * .06); g.fillStyle = col; g.fillRect(px + W * .25, y - H * .03, pw * .7 * val / mx, H * .06); txt(g, lab, px + W * .01, y, fs * .75, k.dim, 500); txt(g, fmtP(val), px + pw - W * .01, y, fs * .72, k.ink, 600, MONO, 'right'); }); }
  reg(r, W, H, L, 0, W, H, 'page', ['Энергия', c.chains.power ? c.chains.power.text : '']);
}
function pageHeat(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], c = compute(w), fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'ТЕПЛО · непрерывный огонь', L, H * .07, fs * 1.1, k.ink, 700);
  if (!c.mode) { txt(g, 'нет ствола', W * .55, H * .5, fs, k.dim, 500, FONT, 'center'); return; }
  const px = L, py = H * .16, pw = W * .82, ph = H * .6, T = 12; grid(g, px, py, pw, ph, pw / 12, 'rgba(110,160,190,.07)'); g.strokeStyle = '#3d4853'; g.strokeRect(px, py, pw, ph);
  // heat as a share of the limit: beam from its own numbers; a gun warms by its rate, sheds through its cooler
  const st = c.st, rise = c.mode === 'beam' ? (st.heatKw - st.diss) / (st.hcap || 1) : (st.rate || 0) / 6000 - (w.parts.cool ? .04 : .015), cut = (st.cut || 0) / 100;
  g.strokeStyle = ST_COL.fail; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, py); g.lineTo(px + pw, py); g.stroke(); txt(g, 'перегрев', px + pw - W * .01, py + H * .04, fs * .7, ST_COL.fail, 600, FONT, 'right');
  if (cut) { const yc = py + ph - cut * ph; g.strokeStyle = '#f2c14e'; g.beginPath(); g.moveTo(px, yc); g.lineTo(px + pw, yc); g.stroke(); txt(g, `отсечка ${st.cut}%`, px + W * .01, yc - H * .035, fs * .7, '#f2c14e', 600); } g.setLineDash([]);
  g.strokeStyle = '#e0644a'; g.lineWidth = 2.4; g.beginPath(); let h = 0, over = null;
  for (let i = 0; i <= 120; i++) { const t = i / 120 * T; if (i) h = clamp(h + rise * T / 120, 0, 1); if (cut && h >= cut) h = cut; if (h >= 1 && over == null) over = t; const X = px + t / T * pw, Y = py + ph - h * ph; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke();
  for (let s = 0; s <= T; s += 2) txt(g, s + ' с', px + s / T * pw, py + ph + H * .045, fs * .7, k.dim, 500, FONT, 'center');
  txt(g, over != null ? `перегрев через ${fmt(over, 1)} с` : cut ? 'отсечка держит ниже перегрева' : 'не перегреется', L, H * .92, fs * .8, over != null ? ST_COL.warn : ST_COL.ok, 600);
  reg(r, W, H, L, 0, W, H, 'page', ['Тепло', c.chains.heat ? c.chains.heat.text : '']);
}
function pageTorque(g, W, H, r) {
  const k = mfdInk(), w = S.wpn[MFD.cur || 'hand'], fs = H * .05 * (MFD.k || 1), L = W * .1; txt(g, 'КРЕПЁЖ · момент винтов', L, H * .07, fs * 1.1, k.ink, 700);
  const parts = Object.values(w.parts).filter(p => p.screws.length), n = parts.reduce((a, p) => a + p.screws.length, 0);
  if (!n) { txt(g, 'винтов нет: стандарт на защёлке', W * .55, H * .5, fs * .9, k.dim, 500, FONT, 'center'); return; }
  const px = L, py = H * .15, pw = W * .84, ph = H * .62, bw = pw / n; let i = 0;
  // the green zone as a band across all screws, each screw a bar of its torque, the parts marked underneath
  const Y = t => py + ph - t / 1.2 * ph; g.fillStyle = 'rgba(127,200,154,.14)'; g.fillRect(px, Y(.96), pw, Y(.78) - Y(.96)); g.strokeStyle = 'rgba(224,100,74,.6)'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, Y(1.04)); g.lineTo(px + pw, Y(1.04)); g.stroke(); g.setLineDash([]);
  for (const p of parts) { const x0 = px + i * bw; p.screws.forEach(s => { const x = px + i * bw, col = { ok: ST_COL.ok, loose: ST_COL.warn, out: '#56626e', strip: ST_COL.fail }[s.state]; g.fillStyle = col; g.fillRect(x + bw * .2, Y(s.t), bw * .6, py + ph - Y(s.t)); i++; });
    txt(g, shortOf(p), (x0 + px + i * bw) / 2, py + ph + H * .05, fs * .7, k.dim, 500, FONT, 'center'); g.strokeStyle = '#3d4853'; g.beginPath(); g.moveTo(px + i * bw, py); g.lineTo(px + i * bw, py + ph); g.stroke(); }
  txt(g, 'зелёная зона 78–96%', L, H * .92, fs * .75, ST_COL.ok, 600); txt(g, 'срыв 104%', W * .92, H * .92, fs * .75, ST_COL.fail, 600, FONT, 'right');
  reg(r, W, H, L, 0, W, H, 'page', ['Крепёж', parts.map(p => shortOf(p) + ' ' + p.screws.map(s => Math.round(s.t * 100) + '%').join('/')).join(' · ')]);
}
function drawChains(g, W, H, r) {
  const k = mfdInk(); g.fillStyle = k.bg; g.fillRect(0, 0, W, H); const pg = MFD.page[MFD.curKey || 'chains'];
  g.save(); g.translate(W * .1, 0); const W2 = W * .9;
  if (pg === 'energy') pageEnergy(g, W2, H, r); else if (pg === 'heat') pageHeat(g, W2, H, r); else if (pg === 'torque') pageTorque(g, W2, H, r); else pageChains(g, W2, H, r);
  g.restore(); for (const q of r) { q.x0 = .1 + q.x0 * .9; q.x1 = .1 + q.x1 * .9; } softLabels(g, W, H, MFD.curKey || 'chains', 'L', W * .09);
}
// the bezel and its soft-keys: a frame around the glass, four keys down the left side, each a pick that turns the page
function bezel(key, parent, cx, cy, cz, w, h, side) {
  const B = BM[BENCH.tier] || BM.center, u = Math.max(1, h / .42); rbox(w + .07 * u, h + .06 * u, .02 * u, B.dark, cx, cy, cz - .012 * u, parent, { r: .01 * u, seam: false });
  PAGES[key].forEach(([id, label], i) => { const y = cy + h / 2 - h * (.2 + i * .2), x = side === 'L' ? cx - w / 2 - .022 : cx + w / 2 + .022;
    const x2 = side === 'L' ? cx - w / 2 - .022 * u : cx + w / 2 + .022 * u, b = rbox(.024 * u, .03 * u, .012 * u, B.trim, x2, y, cz - .002 * u, parent, { r: .004 * u, seam: false }); b.userData.osb = key + ':' + id; bpick(b, 'osb:' + key + ':' + id, 4);
    const led = new T.Mesh(new T.BoxGeometry(.004 * u, .016 * u, .002 * u), new T.MeshBasicMaterial({ color: 0x2a3642 })); led.position.set(x2 + (side === 'L' ? -.008 : .008) * u, y, cz + .005 * u); parent.add(led); (MFD.leds = MFD.leds || []).push([key, id, led]); });
}
// ---- the apron's mechanics: a lit push button under each pictogram, and for a logic board a rotary mode selector with three
// detents, a slide for the cut-off and a toggle for the auto-release; with no board a blank cover plate. Each answers a click
// and moves: the button sinks, the knob turns to its detent, the slide runs, the lever flips.
function buildMechanics(ap = BENCH.apron, sc = 'hand') {
  MFD.mechs = MFD.mechs || {}; const B = BM[BENCH.tier] || BM.center, W = 1.36, w = S.wpn[sc], old = MFD.mechs[sc]; if (old) { for (const o of old.all) { bunpick(o); if (o.parent) o.parent.remove(o); } }
  const all = [], capM = std({ color: 0x2b333c, roughness: .4, metalness: .6 }), ringOff = new T.MeshBasicMaterial({ color: 0x2a3642 }), ringOn = new T.MeshBasicMaterial({ color: 0x8fd3e0 });
  const M3 = { btn: {}, ring: {}, ringOn, ringOff, all };
  const items = MFD_BTNS.map(b => b[0]);
  items.forEach((id, i) => { const x = -W / 2 + (i + .5) * (W * .62 / items.length) + .01, y = -.085;
    const base = cyl(.024, .008, B.trim, x, y, .024, 'z', ap, 20); const cap = cyl(.019, .012, capM, x, y, .032, 'z', ap, 20); const ring = new T.Mesh(new T.TorusGeometry(.021, .0018, 6, 24), ringOff); ring.position.set(x, y, .03); ap.add(ring);
    bpick(cap, 'btn3d:' + id, 4); cap.userData.sc = sc; M3.btn[id] = cap; M3.ring[id] = ring; all.push(base, cap, ring); });
  // the logic board's controls on the right third
  const lx = W * .5 - W * .19;
  const knob = new T.Group(); knob.position.set(lx - .1, -.085, .03); ap.add(knob); cyl(.026, .016, capM, 0, 0, 0, 'z', knob, 24); box(.004, .02, .006, M.yellow, 0, .01, .009, knob, false); bpick(knob, 'btn3d:l:mode', 4); all.push(knob); M3.knob = knob;
  for (let j = 0; j < 3; j++) { const a = -.6 + j * .6, d = box(.003, .003, .002, B.glow, lx - .1 + Math.sin(a) * .034, -.085 + Math.cos(a) * .034, .025, ap, false); all.push(d); }
  const track = box(.1, .008, .006, B.dark, lx + .04, -.085, .024, ap, false), slide = box(.014, .022, .012, capM, lx, -.085, .03, ap); bpick(slide, 'btn3d:l:cut', 4); bpick(track, 'btn3d:l:cut', 3); all.push(track, slide); M3.slide = slide; M3.track = lx + .04;
  const lever = new T.Group(); lever.position.set(lx + .15, -.085, .026); ap.add(lever); cyl(.008, .008, B.trim, 0, 0, 0, 'z', lever, 12); const arm = cyl(.0035, .03, M.plate, 0, .012, .008, 'y', lever, 8); arm.rotation.x = .5; bpick(lever, 'btn3d:l:auto', 4); all.push(lever); M3.lever = lever;
  const cover = box(.42, .06, .004, B.dark, lx + .02, -.085, .026, ap, false); all.push(cover); M3.cover = cover;
  M3.sc = sc; MFD.mechs[sc] = M3; mechSync();
}
// the mechanics follow the state: lamps of the buttons that act now, the knob on its detent, the slide at the cut-off, the lever
// which buttons act now: their rings light, their pictograms are drawn bright
function mechLive(w) { const R = revertPlan(w.scale); return { off: !!w.housing, xp: !!w.housing, model: !!w.housing && Object.keys(w.parts).length > 0, all: !!w.housing, undo: !!R && !(w.item && w.item.sig === signature(w)), ex: BENCH.tier === 'center', exit: true }; }
function mechSync() { for (const sc in MFD.mechs || {}) mechSyncOne(MFD.mechs[sc]); }
function mechSyncOne(M3) {
  const w = S.wpn[M3.sc], L = !!w.parts.logic, live = mechLive(w);
  for (const id in M3.ring) { M3.ring[id].material = live[id] ? (MFD.hot === id || (id === 'xp' && LOOK.explode) ? M3.ringOn : M3.ringOn) : M3.ringOff; M3.ring[id].visible = live[id]; }
  M3.knob.visible = M3.slide.visible = M3.lever.visible = L; M3.cover.visible = !L;
  if (L) { M3.knob.rotation.z = .6 - w.logic.mode * .6; M3.slide.position.x = M3.track - .045 + .09 * (w.logic.cut / 95); M3.lever.rotation.z = w.logic.auto ? -.6 : .6; }
}
function mechPress(id) {
  const M3 = MFD.mechs && MFD.mechs[S.mode || 'hand'], cap = M3 && M3.btn[id]; if (cap) { cap.position.z -= .004; after(.12, () => { cap.position.z += .004; }); }
  sfx(id.startsWith('l:') ? 'detent' : 'click'); const w = S.wpn[S.mode || 'hand'];
  if (id === 'off') takeOff(); else if (id === 'xp') toggleExplode(); else if (id === 'model') stripModel(); else if (id === 'all') stripModel(true); else if (id === 'undo') revertBuild(); else if (id === 'ex') showExample(!S.example); else if (id === 'exit') exitBench();
  else if (id === 'l:mode' && w.parts.logic) setLogic('mode', (w.logic.mode + 1) % 3); else if (id === 'l:cut' && w.parts.logic) setLogic('cut', [0, 60, 80, 95][([0, 60, 80, 95].indexOf(w.logic.cut) + 1) % 4]); else if (id === 'l:auto' && w.parts.logic) setLogic('auto', !w.logic.auto);
  mechSync(); mark('bench');
}
function osbPress(key, id) { MFD.page[key] = id; sfx('click'); tap && tap(); for (const [k2, id2, led] of MFD.leds || []) led.material.color.setHex(MFD.page[k2] === id2 ? 0x8fd3e0 : 0x2a3642); mark('bench'); }
function buildMfds() {
  for (const m of MFD.list) { bunpick(m.board); if (m.board.parent) m.board.parent.remove(m.board); const i = boards.indexOf(m.board); if (i >= 0) boards.splice(i, 1); } MFD.list = []; MFD.by = {};
  const top = RACK.y0 + RACK_ROWS.length * RACK.rise, h = 2.0 - top, pz = BENCH.pegZ;
  MFD.leds = []; mfdMake('chains', BENCH.rack, .6, .42, 1100, drawChains, new T.Vector3(-.11, top + h * .5, pz + .022), null, .055 * .75, 'hand', 'chains', 1.12); bezel('chains', BENCH.rack, -.11, top + h * .5, pz + .022, .6, .42, 'L');
  mfdMake('item', BENCH.backdrop, 1.5, .5, 900, drawItem, new T.Vector3(-6.05, SB.y + .88, BENCH.Z0 + .02), null, .055 * .75); bezel('item', BENCH.backdrop, -6.05, SB.y + .88, BENCH.Z0 + .02, 1.5, .5, 'L');   // v4.3: on the backdrop, which stands 40 cm further back
  // the cradle's screens on its backdrop and its control desk at the rack's left end (v4.3)
  if (typeof CRB !== 'undefined' && CRB.backdrop) {
    mfdMake('itemS', CRB.backdrop, 3.0, 1.0, 400, drawItem, new T.Vector3(CR.x - 1.3, 2.62, -2.99), null, .055 * .75, 'ship', 'itemS', 1.6); bezel('itemS', CRB.backdrop, CR.x - 1.3, 2.62, -2.99, 3.0, 1.0, 'L');
    mfdMake('chainsS', CRB.backdrop, 1.6, 1.12, 420, drawChains, new T.Vector3(CR.x + 2.45, 2.62, -2.99), null, .055 * .75, 'ship', 'chainsS'); bezel('chainsS', CRB.backdrop, CR.x + 2.45, 2.62, -2.99, 1.6, 1.12, 'L');
    if (!CRB.desk) { const d = new T.Group(); d.position.set(RACK_S.x - RACK_S.w / 2 - .85, 0, RACK_S.z + .55); d.rotation.y = .35; CRB.g.add(d); const B = BM[BENCH.tier] || BM.center; rbox(1.46, .95, .5, B.panel, 0, .475, 0, d, { glow: true });
      const top = new T.Group(); top.position.set(0, 1.02, .05); top.rotation.x = -.55; d.add(top); rbox(1.46, .38, .05, B.dark, 0, 0, -.03, top, { r: .01, seam: false }); CRB.desk = top; }
    mfdMake('controlsS', CRB.desk, 1.36, .15, 1100, drawControls, new T.Vector3(0, .07, .0215), null, .16, 'ship', 'controlsS'); buildMechanics(CRB.desk, 'ship');
  }
  osbPress('item', MFD.page.item); osbPress('chains', MFD.page.chains); if (MFD.by.itemS) { osbPress('itemS', MFD.page.itemS); osbPress('chainsS', MFD.page.chainsS); } buildMechanics();
  mfdMake('standHead', BENCH.stand, 1.3, .12, 1000, drawStandHead, new T.Vector3(0, 2.2, -.33), null, .2 * .85);
  mfdMake('log', BENCH.stand, .9, .26, 1000, drawLog, new T.Vector3(.1, .68, .131), null, .075);
  mfdMake('rackStock', BENCH.rack, .8, .26, 1000, drawRackStock, new T.Vector3(0, .76, .422), null, .064, 'hand', 'rackStock', 1.12);
  const ap = BENCH.apron; mfdMake('controls', ap, 1.36, .15, 1100, drawControls, new T.Vector3(0, .07, .0215), null, .16);   // the legend over the buttons below
}
function mfdDraw() { for (const m of MFD.list) m.board.userData.redraw(); }
// a press on a screen: the region under the cursor decides
function mfdPress(key, uv) {
  const q = mfdRegion(key, uv); if (!q) return; const [k, a] = q.id.split(':'), w = S.wpn[S.mode || 'hand'];
  if (k === 'btn') return mechPress(q.id.slice(4));
  if (k === 'chain') { hoverChain(HI.key === a ? null : a); say(q.words.join('. ')); }
  else if (k === 'btn') {
    sfx('click'); tap && tap();
    if (a === 'off') takeOff(); else if (a === 'xp') toggleExplode(); else if (a === 'model') stripModel(); else if (a === 'ex') showExample(!S.example); else if (a === 'exit') exitBench();
    else if (a === 'l') { const s = q.id.split(':')[2]; if (s === 'mode') setLogic('mode', (w.logic.mode + 1) % 3); if (s === 'cut') setLogic('cut', [0, 60, 80, 95][([0, 60, 80, 95].indexOf(w.logic.cut) + 1) % 4]); if (s === 'auto') setLogic('auto', !w.logic.auto); }
  }
  mark('bench');
}
// what the cursor says over a screen, and the chain row it lights while it rests there
function mfdHover(id, uv) {
  if (!id || !id.startsWith('mfd:')) { if (MFD.hot) { MFD.hot = null; mark('bench'); } if (HI.fromMfd) { HI.fromMfd = false; hoverChain(null); } return null; }
  const q = mfdRegion(id.slice(4), uv); const hot = q ? q.id.replace(/^btn:/, '') : null; if (hot !== MFD.hot) { MFD.hot = hot; mark('bench'); }
  if (q && q.id.startsWith('chain:')) { const ch = q.id.slice(6); if (HI.key !== ch) { hoverChain(ch); HI.fromMfd = true; mark('bench'); } } else if (HI.fromMfd) { HI.fromMfd = false; hoverChain(null); mark('bench'); }
  return q ? q.words : null;
}
buildMfds();

// ---------- the test bay's moves (v4.3): the glass gate, the cart, the hoist between the cradle and the cart ----------
// «НА СТЕНД»: the gate rises, the cart rolls to the shop, the hoist lifts the accepted gun off the cradle onto the cart's
// socket ring, the cart rolls to its firing place, the gate comes down. «НА СТАПЕЛЬ» is the same way back. A test or a
// proof asked for while the gun is on the cradle runs «НА СТЕНД» first. The gun fires only with the gate down, nobody in
// the bay, and the port open; the port closes after the shot.
S.shutter = 0; S.shutterT = 0; S.shutterView = 0;
const onStand = () => { const w = S.wpn.ship; return !!(w && w.group && w.group.parent === BAY.mount); };
const inPost = () => P.x > BOOTH.x0 && P.x < BOOTH.x1 && P.z > BOOTH.z0 && P.z < BOOTH.z1;
const inBay = () => P.x > ROOM.x1 - .6 && !inPost();   // in the bay or in the gate's way
function shutterTo(open, then) {
  const t = open ? 1 : 0; if (S.shutter === t && S.shutterT === t) return then && then();
  S.shutterT = t; sfx('hiss'); const snd = loop('door'); after(1.3, () => { snd.stop(); S.shutter = t; sfx('thud'); if (then) then(); });
}
function cartTo(x, then) { BAY.go = { x, then }; if (!BAY.snd) BAY.snd = loop('hoist'); }
function bayTick(dt) {
  const c = BAY.go;
  if (c) { const d = c.x - BAY.cartX, st = dt * 1.8; if (Math.abs(d) <= st) { BAY.cartX = c.x; BAY.go = null; if (BAY.snd) { BAY.snd.stop(); BAY.snd = null; } sfx('thud'); if (c.then) c.then(); } else BAY.cartX += Math.sign(d) * st; BAY.cart.position.x = BAY.cartX; }
  for (let i = 0; i < BAY.gateRings.length; i++) { BAY.flash[i] = Math.max(0, BAY.flash[i] - dt * 2.5); BAY.gateRings[i].material.emissiveIntensity = .35 + BAY.flash[i] * 4; }
  // the gate opens for a person walking up to it, from either side, when nothing is moving or firing in the bay
  if (!S.bayBusy && !(S.ship && S.ship.busy) && !BAY.go && !S.doorT && S.shutter === S.shutterT) { const near = Math.abs(P.x - 12.05) < 2.6 && P.z > -3.9 && P.z < 2.9; if (near !== (S.shutterT === 1)) shutterTo(near); }
  S.shutterView = lerp(S.shutterView, S.shutterT, Math.min(1, dt * 3)); bayDoor.position.y = 2.5 + S.shutterView * 4.95;
  BAY.port.position.y = 2.5 + (S.doorView || 0) * 4.3;
}
// the hoist carries the whole gun: it takes it where it stands and sets it in `parent` at local `p`, then goes back up
function hoistGun(w, parent, p, done) {
  const g = w.group; g.updateMatrixWorld(true); const src = g.getWorldPosition(new T.Vector3()), top = 4.6;
  crane.anim = [{ x: src.x, z: src.z, y: top }, { x: src.x, z: src.z, y: Math.min(top, src.y + 1.2), then: () => {
    craneLoad.attach(g); crane.load = { mesh: g, gun: true }; sfx('snap_heavy'); bayPylon();
    const off = g.getWorldPosition(new T.Vector3()).sub(craneHook.position); parent.updateMatrixWorld(true); const to = parent.localToWorld(p.clone());
    crane.anim.push({ x: src.x, z: src.z, y: top }, { x: to.x - off.x, z: to.z - off.z, y: top }, { x: to.x - off.x, z: to.z - off.z, y: to.y - off.y, then: () => {
      parent.attach(g); g.position.copy(p); g.rotation.set(0, 0, 0); g.scale.setScalar(1); crane.load = null; sfx('snap_heavy'); bayPylon();
      crane.anim.push({ x: to.x - off.x, z: to.z - off.z, y: top, then: done }); } });
  } }];
}
// the pylon reaches from the socket ring to the gun's lowest point
function bayPylon() { const on = onStand(); BAY.pylon.visible = on; if (!on) return; const g = S.wpn.ship.housing.mesh; g.updateMatrixWorld(true); const b = new T.Box3().setFromObject(g), h = Math.max(.05, b.min.y - BAY.y - .01); BAY.pylon.scale.y = h; BAY.pylon.position.y = BAY.y + h / 2; }
const gunRest = w => new T.Vector3(0, housingDef('ship', w.housing.p.size).dims[1] * 1.95, 0);
function bayMount(then) {
  const w = S.wpn.ship, it = shipGun();
  if (onStand()) return then ? then() : say('Орудие уже на стенде створа: ИСПЫТАНИЕ.');
  if (S.bayBusy || craneBusy()) return say('Створ занят: дождись конца переноса.', 'error');
  if (!w.housing) return say('На стапеле нет орудия: собери его или поставь модель со стенда.', 'error');
  if (!it) return say(w.item ? 'Сборка изменилась после приёмки: войди в стапель и нажми «Принять орудие» заново.' : 'Орудие не принято: войди в стапель и нажми «Принять орудие».', 'error');
  if (STRIP.on || REV.on) return say('Дождись конца разбора или отката.', 'error');
  if (S.mode === 'ship') exitBench();
  // the table goes home before the hoist takes the gun
  BV.swivel = 0; cradleHead.rotation.y = 0; TABLE.ship.pl = null; TABLE.ship.hist = [];
  S.bayBusy = true; S.ship = Object.assign(S.ship || {}, { item: it, busy: false, phase: 'Перенос на стенд' }); it.where = 'на тали'; mark('ship');
  say(`${it.name}: таль переносит орудие на тележку створа.`);
  shutterTo(true, () => cartTo(BAY.load, () => hoistGun(w, BAY.mount, gunRest(w), () => cartTo(BAY.park, () => shutterTo(false, () => {
    S.bayBusy = false; it.where = 'на стенде створа'; S.ship.phase = 'На стенде'; flag('ship_on_stand'); mark('ship', 'course', 'goal');
    say(`${it.name} в гнезде стенда, как на корабле. Стекло опущено. ИСПЫТАНИЕ — огонь по остову.`); if (then) then(); })))));
}
function bayBack() {
  const w = S.wpn.ship, it = w.item;
  if (!onStand()) return say('На стенде створа нет орудия.');
  if (S.bayBusy || craneBusy() || (S.ship && S.ship.busy)) return say('Створ занят: дождись конца.', 'error');
  S.bayBusy = true; if (S.ship) S.ship.phase = 'Перенос на стапель'; mark('ship'); say('Таль возвращает орудие на стапель.');
  shutterTo(true, () => cartTo(BAY.load, () => hoistGun(w, benchMed, gunRest(w), () => cartTo(BAY.park, () => shutterTo(false, () => {
    S.bayBusy = false; bayPylon(); if (it) it.where = 'на стапеле'; if (S.ship) S.ship.phase = 'На стапеле'; TABLE.ship.n = -1; flag('ship_back'); mark('ship', 'goal'); say('Орудие на стапеле.'); })))));
}
// a shot: the gate is down, nobody in the bay, the port opens; `fire` runs with the port open, the port closes after
function bayFire(fire) {
  if (inBay()) return say('Стреляют только из поста испытаний или из цеха, при опущенном стекле: зайди в пост или выйди из створа.', 'error'), false;
  shutterTo(false, () => doorTo(true, fire)); return true;
}
// the light gates light up as the shot passes them
function bayGates(vel, mz) { BAY.gates.forEach((x, i) => after(Math.max(.02, (x - mz.x) / Math.max(vel, 300)) + i * .03, () => { BAY.flash[i] = 1; })); }

// ---------- the master's course: eight lessons, then a free workshop ----------
// Each lesson says why, lists steps the game checks by itself, can show a ghost example on the sockets (H),
// and names a number the bench predicts before the range measures it.
// A step counts once and for ever: work done before the lesson started (with «Открыть всё» or out of order) is credited,
// and a step never «un-ticks» when the weapon leaves the vise. Steps marked as hints never hold a lesson back.
const since = f => S.flags[f] !== undefined;
const HW = () => S.wpn.hand;
const sigVia = (w, part) => { const sf = part && signalFrom(w, part); return sf && !sf.dead ? sf : null; };
function railPowerOk(w) { const B = w.parts.barrel; if (!B || B.type !== 'rails') return false; const pf = powerFrom(w, B); return !!(pf && pf.cap && pf.rate); }
// v4 (ТЗ 4.7): the course starts where there is most help and ends where there is none: a ready model to shoot (path 1),
// a model laid apart and rebuilt at the centre (path 2), an own build from the machines (path 3), then the depth of the
// old course, and last the frontier bench: «the same, but you hold it yourself».
const modelBack = () => { const w = HW(); return !!(w.item && w.item.model && w.housing && compute(w).ready && !STRIP.ghosts); };
const HAND_LESSONS = [
  { title: 'Готовое в руки', scale: 'hand',
    why: 'Самое быстрое интересное: готовая проверенная модель. Слева от верстака стенд: на каждой бирке имя, роль и калибр. Возьми любую и стреляй, ничего не собирая.',
    steps: [
      ['Подойди к стенду моделей слева от верстака и возьми модель', () => since('took_model')],
      ['Огневой рубеж в левом проёме: стреляй по плитам', () => since('measured_model')],
      ['Q вешает модель обратно на её место на стенде', () => since('model_hung'), 'hint'],
    ], ex: null },
  { title: 'Модель: разобрать и собрать', scale: 'hand',
    why: 'Устройство видно, когда готовая вещь разложена по деталям. В центральных мирах верстак разбирает модель сам: руки снимают детали по одной и несут на стойку, ряды стоят в порядке установки. Собираешь обратно ты: контуры на раме показывают, куда.',
    steps: [
      ['У верстака нажми на модель на стенде: она встанет в тиски', () => since('model_in_vise')],
      ['Кнопка «Разобрать» на крыле стенда: смотри, куда уходит каждая деталь', () => since('stripped_model')],
      ['Верни детали по контурам: деталь на стойке, потом кольцо гнезда', () => since('model_rebuilt')],
      ['Винты в зелёную зону, кабели как были (пунктир)', () => modelBack() || since('model_hung')],
      ['Сними модель (E) и повесь на стенд (Q)', () => since('model_hung') && since('stripped_model')],
    ], ex: null },
  { title: 'С нуля: рама и первый выстрел', scale: 'hand', mode: 'kin',
    why: 'Своё оружие начинается с рамы: она решает только класс размера, гнёзда и длину ствола, роль даёт то, что в неё встанет. Ствол, затвор и магазин — самая короткая цепочка выстрела. Кожух ставится последним и снимает мерку с рамы.',
    steps: [
      ['Слиток стали со стеллажа, фрезерный станок МФ: «Рама», малая', () => since('made_housing')],
      ['Рама на стойке справа от тисков: нажми, рука поставит её в тиски', () => since('vise_hand')],
      ['Ствол 9 мм на малом токарном, затвор на фрезерном', () => since('made_barrel') && since('made_action')],
      ['Магазин СТ-М9 из шкафа стандарта у стойки', () => since('installed_feed')],
      ['Ствол и затвор: деталь на стойке, рука подносит, клик по кольцу', () => since('installed_barrel') && since('installed_action')],
      ['Винты в зелёную зону: держи ЛКМ на винте, отпусти на 78–96%', () => since('mount_ok')],
      ['Кожух СТ-К последним: он раскроется по раме', () => since('shroud')],
      ['Сними оружие (E): роль в паспорте посчитает игра. Огневой рубеж', () => since('measured_kin')],
    ], ex: { scale: 'hand', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: .12 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['shroud', null, null, 'shroud']] } },
  { title: 'Длина и баланс', scale: 'hand', mode: 'kin',
    why: 'Длинный ствол дольше разгоняет пулю, но тянет центр тяжести вперёд. Приклад и дульный тормоз возвращают управляемость, прицел показывает кучность. Можно начать с чужой модели: положи «Автомат 5,7» в тиски и меняй, что хочешь.',
    steps: [
      ['Средняя рама (Р-2) в тисках', () => (HW().housing && HW().housing.p.size >= 2) || since('measured_kin_2')],
      ['Ствол длиннее 40 см: смотри, как сдвигается баланс на панели', () => (HW().parts.barrel && HW().parts.barrel.type === 'barrel' && HW().parts.barrel.p.len >= .4) || since('measured_kin_2')],
      ['Приклад и дульный тормоз', () => since('installed_stock') && since('installed_brake')],
      ['Прицел СТ-4 или СТ-8', () => since('installed_optic')],
      ['Стенд: замер карабина. Прицел: ПКМ или Z', () => since('measured_kin_2')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'barrel', { cal: 0, len: .5 }], ['action', 'action', { kind: 2 }], ['feed', null, null, 'mag57'], ['stock', 'stock', { len: .28 }], ['muzzle', 'brake', { ports: 4 }], ['optic', null, null, 'scope']] } },
  { title: 'Энергия, тепло и логика', scale: 'hand', mode: 'beam',
    why: 'Лазеру нужны ток, команда и отвод тепла: эти связи проводишь ты. Красный кабель — питание, жёлтый — сигнал, синий — тепло, от выхода (крупный шар) ко входу (малый). Плата между спуском и эмиттером снимает сигнал раньше перегрева.',
    steps: [
      ['Эмиттер на намоточном станке, радиатор на фрезерном', () => since('made_emitter') && since('made_cooler')],
      ['Средняя рама: эмиттер в гнездо ствола, ячейка СТ-ЯП в питание, радиатор сверху', () => since('installed_emitter') && since('installed_power') && since('installed_cooler')],
      ['Красный: ячейка → эмиттер; синий: эмиттер → радиатор', () => since('cable_power') && since('cable_heat')],
      ['Плата управления в боковое гнездо: жёлтый спуск → плата → эмиттер', () => { const w = HW(), B = w.parts.barrel, sf = sigVia(w, B); return !!(sf && sf.logic) || since('measured_beam_logic'); }],
      ['Отсечка 80% на панели верстака', () => since('logic_cut')],
      ['Стенд: держи луч, пока плата не снимет сигнал', () => since('cutoff_fired') && since('measured_beam_logic')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'emitter', { turns: 6 }], ['power', null, null, 'cell'], ['cool', 'cooler', { fins: 8 }], ['logic', 'logic', {}], ['muzzle', 'lens', {}]] } },
  { title: 'Конденсатор и рельсы', scale: 'hand', mode: 'rail',
    why: 'Рельсам нужен удар тока, которого ячейка не даёт сразу. Конденсатор копит заряд и отдаёт его разом. Сведение рельс — это ровная затяжка четырёх винтов: криво затянул — болванка уходит в сторону и теряет энергию.',
    steps: [
      ['Рельсы (вольфрам-медь лучше всего) и конденсатор на 5–6 секций', () => since('made_rails') && since('made_cap')],
      ['Корпус от карабинного: рельсы, затвор, кассета СТ-КБ, конденсатор, ячейка СТ-ЯП2', () => since('installed_rails') && since('installed_cap') && since('installed_feed')],
      ['Красный: ячейка → конденсатор → рельсы', () => railPowerOk(HW()) || since('measured_rail')],
      ['Жёлтый: спуск → конденсатор, можно через плату', () => { const w = HW(), B = w.parts.barrel; const pf = B && B.type === 'rails' && powerFrom(w, B); return !!(pf && pf.cap && sigVia(w, pf.cap)) || since('measured_rail'); }],
      ['Сведение 0,80 и выше: все четыре винта ровно в зелёной зоне', () => since('aligned')],
      ['Пробей сталь 40 мм полным зарядом', () => since('pierced_rail')],
      ['Стенд: 3 выстрела, один полным зарядом', () => since('measured_rail')],
    ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'rails', { len: .7 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'magS'], ['cap', 'cap', { size: 6 }], ['power', null, null, 'cell2'], ['cool', 'cooler', { fins: 6 }], ['logic', 'logic', {}]] } },
  { title: 'Проба и паспорт', scale: 'hand', mode: 'any',
    why: 'Проба стреляет на 125% давления. Если узел не выдержит, сгорит именно он, и паспорт назовёт его. Клеймо СТ-К ставят только после пробы: тогда оружие становится вещью стандарта с историей.',
    steps: [
      ['Неси испытанное оружие в камеру пробы у левой стены', () => since('proof_loaded')],
      ['Пульт за щитом, красная кнопка: проба 125%', () => since('proof_any')],
      ['Брак? Верни на тиски, замени названную деталь, испытай снова', () => since('proof_ok')],
      ['Клеймо на прессе рядом', () => since('stamped')],
    ], ex: null },
  { title: 'Фронтир: держишь сам', scale: 'hand', mode: 'any',
    why: 'Чем дальше от центра, тем меньше помогает верстак. На фронтире нет рук и голограмм: тиски, зажимы, лампа, коврик у тисков. Нормального рынка нет, мастера собирают и для себя, и для других. Действия те же.',
    steps: [
      ['Меню среза вверху: «Верстак: фронтир»', () => since('tier_frontier')],
      ['Собери оружие, которое стреляет: деталь со стойки ляжет на коврик у тисков', () => since('took_off_frontier')],
      ['Огневой рубеж: замер. В паспорте: «собрано на фронтире, без номера»', () => since('measured_frontier')],
    ], ex: null },
];
// v4.3: the cradle's own course (Alex: «переключалка для среднего или малого верстака для обучения»): the same three
// paths at ship scale (a ready model, a model laid apart and put back, an own S1 build), then the test bay
const SHIP_LESSONS = [
  { title: 'Стапель: готовое орудие', scale: 'ship',
    why: 'Средний верстак — стапель для корабельных орудий S1–S3. Детали тяжелее 25 кг носит таль, держат их большие руки из пола. Начни с готовой модели со стенда у стапеля и проверь её в испытательном створе.',
    steps: [
      ['Подойди к стапелю справа и нажми на него', () => since('bench_ship')],
      ['Нажми на модель на стенде у стапеля: таль поставит её', () => since('ship_model_on')],
      ['Поверни стол: A и D. Колонна поднимет орудие, каретка выведет середину на ось', () => since('swivel_ship')],
      ['«Принять орудие» на пульте стапеля: заявленное ляжет в паспорт', () => since('ship_accepted')],
      ['Створ за правыми воротами, пост испытаний: «НА СТЕНД», потом «ИСПЫТАНИЕ»', () => since('ship_measured')],
    ], ex: null },
  { title: 'Модель: разобрать и откатить', scale: 'ship',
    why: 'Корабельное орудие разбирается так же, как ручное, только тяжелее: руки снимают детали, таль уносит то, что тяжелее 25 кг, ряды стеллажа стоят в порядке установки. «Откат» возвращает всё как было: детали, винты, кабели.',
    steps: [
      ['Модель на стапеле: на пульте стапеля «разобрать» или «всё»', () => since('stripped_model_ship')],
      ['Смотри, куда уходит каждая деталь: ряды стеллажа, поддон, таль', () => since('stripped_model_ship'), 'hint'],
      ['«Откат»: детали вернутся на места, с винтами и кабелями', () => since('reverted_ship') || since('model_rebuilt_ship')],
    ], ex: null },
  { title: 'Своё орудие S1', scale: 'ship',
    why: 'Своё корабельное орудие начинается с рамы S1 на большом токарном станке. Ствол 30 мм и затвор — там же, ленту СТ-Л даёт склад у тали. Каждую деталь подносит таль или рука, винты тянешь ты.',
    steps: [
      ['Большой токарный станок: рама S1', () => since('made_ship_housing')],
      ['Там же ствол 30 мм и затвор', () => since('made_ship_barrel') && since('made_ship_action')],
      ['Рама на стапель: нажми на неё на стеллаже стапеля', () => since('vise_ship')],
      ['Ствол, затвор и лента СТ-Л со склада у тали', () => { const w = S.wpn.ship; return !!(w.housing && !(w.item && w.item.model) && w.parts.barrel && w.parts.action && w.parts.feed) || since('ship_own_accepted'); }],
      ['Винты в зелёную зону: рука стапеля держит деталь, пока тянешь', () => since('screwed_ship')],
      ['«Принять орудие»', () => since('ship_own_accepted')],
    ], ex: { scale: 'ship', size: 1, parts: [['barrel', 'barrel', { cal: 1, len: 2.6 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'belt']] } },
  { title: 'Створ: испытание, проба, клеймо', scale: 'ship', mode: 'any',
    why: 'Корабельное орудие испытывают в створе: таль ставит его в гнездо стенда, как на корабле, ворота измеряют скорость снаряда, остов «Борей» в 320 м показывает кучность. Проба идёт на 125%; клеймо делает орудие модулем стандарта.',
    steps: [
      ['Своё орудие на стенд, «ИСПЫТАНИЕ»: скорость в воротах, кучность по остову', () => since('ship_own_measured')],
      ['«ПРОБА 125%»: если узел не выдержит, паспорт назовёт его', () => since('ship_proof_ok')],
      ['«КЛЕЙМО»: орудие становится модулем стандарта', () => since('ship_stamp')],
    ], ex: null },
];
const TRACKS = { small: HAND_LESSONS, medium: SHIP_LESSONS, both: HAND_LESSONS.concat(SHIP_LESSONS) };
const TRACK_NAME = { small: 'малый верстак', medium: 'средний верстак', both: 'оба подряд' };
let LESSONS = TRACKS[S.course.track] || HAND_LESSONS;
// the course switch: a new track starts at its first lesson; what was already done stays credited (steps read the flags)
function setTrack(t) {
  if (!TRACKS[t] || t === S.course.track) return; S.course.track = t; LESSONS = TRACKS[t]; S.course.i = 0; S.course.doneT = 0; S.course.t0 = S.clock; S.course.got = {};
  if (S.example) showExample(false); sfx('ok'); mark('course', 'goal', 'cards', 'shelf');
  say(`Курс: ${TRACK_NAME[t]}. Урок 1: ${LESSONS[0].title}.`); journal(`Курс мастера: ${TRACK_NAME[t]}.`);
}
const FREE = { title: 'Свободная мастерская', scale: 'hand',
  why: 'Чертежей нет: любая сборка, которую держат гнёзда и физика. Катушка-ускоритель и стапель открыты. Испытания ниже — для тех, кто хочет проверить руку.',
  steps: [
    ['Гаусс: ствол, катушка на дуле, конденсатор, плата', () => !!S.flags.measured_hyb],
    ['Лазер, который держит луч 10 с без перегрева', () => !!S.flags.beam10],
    ['Кинетика, которая пробивает сталь 40 мм', () => !!S.flags.pierced_kin],
    ['Стапель: корабельная автопушка S1 с клеймом (таль носит детали больше 25 кг)', () => !!S.flags.ship_stamp],
    ['Корабельный рельсотрон или лазерная батарея с клеймом', () => !!(S.flags.ship_stamp_rail || S.flags.ship_stamp_beam)],
  ], ex: { scale: 'hand', size: 2, parts: [['barrel', 'barrel', { cal: 1, len: .4 }], ['action', 'action', { kind: 1 }], ['feed', null, null, 'mag9'], ['muzzle', 'coil', { turns: 4 }], ['cap', 'cap', { size: 3 }], ['power', null, null, 'cell2'], ['logic', 'logic', {}]] }, free: true };
S.course.t0 = 0;
const lesson = () => LESSONS[S.course.i] || FREE;
const lessonExample = () => lesson().ex;
S.course.got = {};
function stepOk(L, i) {
  const key = (L.free ? 'F' : S.course.i) + ':' + i; if (S.course.got[key]) return true;
  let ok = false; try { ok = !!L.steps[i][1](); } catch (e) { ok = false; }
  if (ok) S.course.got[key] = S.clock; return ok;
}
const isHint = s => s[2] === 'hint';
function firstOpen(L) { const i = L.steps.findIndex((s, k) => !isHint(s) && !stepOk(L, k)); return i; }
function lessonStep() { const L = lesson(); if (L.free) return null; const i = firstOpen(L); return i >= 0 ? L.steps[i][0] : null; }
function courseTick() {
  const L = lesson(); if (L.free) return;
  L.steps.forEach((s, k) => stepOk(L, k));
  if (firstOpen(L) < 0) {
    if (!S.course.doneT) { S.course.doneT = S.clock; sfx('win'); say(`Урок «${L.title}» пройден.`); mark('course'); }
    else if (S.clock - S.course.doneT > 1.6) nextLesson();
  }
}
function nextLesson() {
  S.course.i++; S.course.doneT = 0; S.course.t0 = S.clock; if (S.example) showExample(false);
  const L = lesson(); sfx('ok'); mark('course', 'goal', 'cards');
  say(L.free ? 'Курс пройден. Мастерская свободна: катушка-ускоритель открыта, испытания на доске.' : `Урок ${S.course.i + 1}: ${L.title}. ${L.why.split('. ')[0]}.`);
  journal(L.free ? 'Курс мастера пройден.' : `Урок ${S.course.i + 1}: ${L.title}.`);
}
function skipLesson() { if (S.course.i < LESSONS.length) nextLesson(); }
// the number the bench predicts, in one line; the range then measures it
function predictLine(w) {
  const c = compute(w); if (!c.mode) return null; const s = c.st;
  if (c.mode === 'kin' || c.mode === 'hyb') return `скорость ${fmt(s.vel)} м/с, пробитие ${fmt(s.pierce)} мм, кучность ${fmt(s.spread, 1)} см`;
  if (c.mode === 'beam') return `луч ${fmtP(s.beam)}, до перегрева ${s.over === Infinity ? 'не перегреется' : fmt(s.over, 1) + ' с'}${s.cut ? `, отсечка ${s.cut}%` : ''}`;
  return `энергия ${fmtE(s.energy)}, пробитие ${fmt(s.pierce)} мм, сведение ${fmt(s.align, 2)}`;
}
function coursePredict() {
  const L = lesson(); if (L.free) return null; const want = L.mode; if (!want) return null;
  const hw = handWeapon(), w = hw ? hw.w : S.wpn[L.scale]; if (!w || !w.housing) return null;
  const m = compute(w).mode; if (!m || (want !== 'any' && m !== want)) return null; return predictLine(w);
}
function drawCourse(g, w, h) {
  const L = lesson(), n = LESSONS.length;
  panel(g, w, h, L.free ? 'СВОБОДНАЯ МАСТЕРСКАЯ' : `КУРС · ${TRACK_NAME[S.course.track].toUpperCase()} · УРОК ${S.course.i + 1} ИЗ ${n}`, '#9bb85a', L.free ? 'чертежей нет' : L.title);
  // progress pips
  const pw = w * .94 / n; for (let i = 0; i < n; i++) { g.fillStyle = i < S.course.i ? '#7fc89a' : i === S.course.i ? '#f2b45a' : '#2c3640'; g.fillRect(w * .03 + i * pw, h * .16, pw * .86, h * .018); }
  if (!L.free) txt(g, L.title, w * .03, h * .25, h * .065, INK, 600);
  // why, wrapped
  g.font = `500 ${h * .038}px ${FONT}`; const words = L.why.split(' '); let line = '', y = L.free ? h * .26 : h * .33; const lines = [];
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (g.measureText(t).width > w * .94) { lines.push(line); line = wd; } else line = t; } lines.push(line);
  lines.slice(0, 4).forEach(l => { txt(g, l, w * .03, y, h * .038, '#b9c2ca'); y += h * .05; });
  y += h * .02;
  const first = firstOpen(L);
  L.steps.forEach((s, i) => { const ok = stepOk(L, i); const col = ok ? GREEN : i === first ? AMBER : GREY; txt(g, ok ? '✓' : i === first ? '▸' : '○', w * .03, y, h * .045, col, 700); txt(g, s[0], w * .07, y, h * .04, ok ? '#8fa0ad' : i === first ? INK : '#9aa6b0', i === first ? 600 : 500); y += h * .062; });
  const pr = coursePredict(); if (pr && !L.free) { g.fillStyle = '#1a222c'; g.fillRect(w * .02, h * .9, w * .96, h * .08); txt(g, 'Расчёт верстака: ' + pr, w * .04, h * .94, h * .036, '#8fd3e0', 600); }
  else if (S.course.doneT) { g.fillStyle = '#24402f'; g.fillRect(w * .02, h * .9, w * .96, h * .08); txt(g, 'Урок пройден', w * .5, h * .94, h * .045, GREEN, 700, FONT, 'center'); }
}
function courseHtml() {
  if (TEST) return; const el = $('course'); if (!el) return; const L = lesson(), first = firstOpen(L);
  const pr = coursePredict();
  const tr = Object.keys(TRACKS).map(t => `<button data-c="track:${t}" class="${S.course.track === t ? 'on' : ''}">${t === 'small' ? 'Малый' : t === 'medium' ? 'Средний' : 'Оба'}</button>`).join('');
  el.innerHTML = `<div class="ch"><b>${L.free ? 'Свободная мастерская' : `Урок ${S.course.i + 1} из ${LESSONS.length} · ${L.title}`}</b><button data-c="min">${S.courseMin ? '▾' : '▴'}</button></div>`
    + (S.courseMin ? '' : `<div class="tr">Курс: ${tr}</div>`)
    + (S.courseMin ? '' : `<p class="why">${L.why}</p><ol>${L.steps.map((s, i) => `<li class="${stepOk(L, i) ? 'ok' : i === first ? 'now' : isHint(s) ? 'hint' : ''}">${s[0]}${isHint(s) ? ' <i>по желанию</i>' : ''}</li>`).join('')}</ol>`
    + (pr ? `<p class="pr">Расчёт верстака: ${pr}. Стенд проверит.</p>` : '')
    + `<div class="cb">${L.ex ? `<button data-c="ex">${S.example ? 'Скрыть пример' : 'Пример на гнёздах'} (H)</button>` : ''}${L.free ? '' : '<button data-c="skip">Пропустить урок</button>'}</div>`);
}

// ---------- drawing the boards ----------
function txt(g, s, x, y, size, color = '#d9d4c8', weight = 500, font = FONT, align = 'left') { g.fillStyle = color; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); g.textAlign = 'left'; }
function panel(g, w, h, title, accent = '#f08a4b', sub) {
  g.fillStyle = '#0f151c'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a222c'; g.fillRect(0, 0, w, h * .13); g.fillStyle = accent; g.fillRect(0, 0, w * .012, h);
  txt(g, title, w * .03, h * .066, h * .075, '#ece7dc', 600); if (sub) txt(g, sub, w * .97, h * .066, h * .05, '#8fa0ad', 500, FONT, 'right');
}
function bar(g, x, y, w, h, p, col = '#f08a4b') { g.fillStyle = '#26303b'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, w * clamp(p, 0, 1), h); }
const GREEN = '#7fc89a', AMBER = '#f2b45a', GREY = '#7d8a96', RED = '#e0644a', INK = '#ece7dc';
// declared against measured, per mode: [key, label, format, better]
const CMP = {
  kin: [['vel', 'Скорость, м/с', v => fmt(v), 1], ['energy', 'Энергия', fmtE, 1], ['rate', 'Темп, выстр/мин', v => fmt(v), 1], ['spread', 'Кучность, см', v => fmt(v, 1), -1]],
  beam: [['beam', 'Луч', fmtP, 1], ['over', 'До перегрева, с', v => v === Infinity ? '∞' : fmt(v, 1), 1], ['spread', 'Пятно, см', v => fmt(v, 1), -1]],
  rail: [['energy', 'Энергия', fmtE, 1], ['vel', 'Скорость, м/с', v => fmt(v), 1], ['charge', 'Заряд, с', v => fmt(v, 2), -1], ['spread', 'Кучность, см', v => fmt(v, 1), -1]],
};
CMP.hyb = CMP.kin;
const cmpOk = (row, d, m) => m == null ? null : row[3] > 0 ? m >= d * .97 : m <= d * 1.03;
function drawMachine(g, w, h, id) {
  const m = machines[id], mc = MACHINES[id]; panel(g, w, h, mc.short.toUpperCase(), '#6db3c0', m && m.out.length ? `лоток: ${m.out.length}` : '');
  if (!m) return; const L = h * .16;
  if (m.job) { txt(g, m.job.name, w * .05, h * .32, L * .55, INK, 600); txt(g, `${MATS[m.job.mat].name} Q${m.job.q}`, w * .05, h * .52, L * .5, '#b9c2ca'); bar(g, w * .05, h * .66, w * .9, h * .1, m.job.t / m.job.dur, AMBER); txt(g, `ещё ${Math.ceil(m.job.dur - m.job.t)} с`, w * .95, h * .86, L * .45, AMBER, 500, MONO, 'right'); }
  else if (m.out.length) { txt(g, 'Готово', w * .05, h * .34, L * .7, GREEN, 600); txt(g, 'забери с лотка', w * .05, h * .56, L * .5, '#b9c2ca'); }
  else { txt(g, mc.scale === 'ship' && !shipOpen() ? 'Урок 8' : 'Свободен', w * .05, h * .34, L * .7, GREY, 600); txt(g, mc.makes.map(t => lc(TYPES[t].name)).join(', '), w * .05, h * .56, L * .4, '#8fa0ad'); txt(g, 'материал в руке → нажми', w * .05, h * .76, L * .4, '#8fa0ad'); }
}
function drawRangeTablo(g, w, h) {
  const it = handWeapon() || (S.range && S.range.item), R = it && rangeFor(it);
  panel(g, w, h, 'СТЕНД · ' + (it ? `${it.name} №${it.no}` : 'возьми оружие в руки и встань на рубеж'), '#f2c14e', it ? (it.measured ? 'ИСПЫТАНИЕ ПРОЙДЕНО' : 'идёт испытание') : '');
  if (!it) { txt(g, 'Кинетика: 5 выстрелов, из них 3 в плиту 25 м.', w * .04, h * .3, h * .06); txt(g, 'Лазер: 4 секунды луча. Рельсы: 3 выстрела, хотя бы один полным зарядом.', w * .04, h * .42, h * .06); txt(g, 'Сталь 40 мм справа: пробитие. Свидетель за ней покажет дыру.', w * .04, h * .54, h * .06); return; }
  const m = it.measured, L = h * .1, md = it.mode; let y = h * .24;
  const row = (k, a, b, col = INK) => { txt(g, k, w * .04, y, L * .55, '#b9c2ca'); txt(g, a, w * .38, y, L * .6, col, 600, MONO, 'right'); if (b) txt(g, b, w * .41, y, L * .45, GREY); y += L; };
  if (md === 'kin' || md === 'hyb') { row('Выстрелов', String(R.shots), it.mag ? `в магазине ${it.ammo}/${it.mag}` : ''); row('Хронограф', R.vels.length ? fmt(R.vels[R.vels.length - 1]) : '—', 'м/с'); row('Плиты 10 / 25 / 50 м', `${R.hits.p10} / ${R.hits.p25} / ${R.hits.p50}`); row('Сталь 40 мм', R.pierced ? `пробита ×${R.pierced}` : 'цела'); row('Последний', R.last || '—'); }
  if (md === 'beam') { row('Луч всего', fmt(R.beam, 1), 'с'); row('Нагрев', Math.round(R.heat * 100) + '%', R.over > 0 ? 'остывает' : '', R.heat > .8 ? RED : INK); row('Непрерывно', fmt(R.contT, 1), 'с'); row('Перегрев от холодного', R.heatMeas ? fmt(R.heatMeas, 1) : '—', 'с'); row('Последний', R.last || '—'); }
  if (md === 'rail') { const c = S.trig && S.trig.kind === 'charge' ? S.trig.c : 0; row('Заряд', Math.round(c * 100) + '%', c >= .98 ? 'ПОЛНЫЙ' : '', c >= .98 ? '#7fd0ff' : INK); row('Выстрелов / полных', `${R.shots} / ${R.full}`, `кассета ${it.ammo}/${it.mag}`); row('Хронограф', R.vels.length ? fmt(R.vels[R.vels.length - 1]) : '—', 'м/с'); row('Сталь 40 мм', R.pierced ? `пробита ×${R.pierced}` : 'цела'); row('Последний', R.last || '—'); }
  const cx = w * .58, cy = h * .58, r = h * .3; g.strokeStyle = '#3c4753'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  txt(g, 'плита 25 м, Ø40 см', cx, cy + r + h * .06, h * .045, GREY, 500, FONT, 'center');
  for (const p of R.pts25) { g.fillStyle = AMBER; g.beginPath(); g.arc(cx + p[0] / 20 * r, cy - p[1] / 20 * r, h * .014, 0, 7); g.fill(); }
  let y2 = h * .24; txt(g, 'заявлено', w * .86, h * .17, h * .04, GREY, 500, FONT, 'right'); txt(g, 'измерено', w * .97, h * .17, h * .04, GREY, 500, FONT, 'right');
  for (const row of CMP[md]) { const dv = it.declared[row[0]], mv = m && m[row[0]], ok = cmpOk(row, dv, mv); txt(g, row[1], w * .69, y2, h * .04, '#b9c2ca'); txt(g, dv == null ? '—' : row[2](dv), w * .86, y2, h * .043, INK, 500, MONO, 'right'); txt(g, mv == null ? '—' : row[2](mv), w * .97, y2, h * .043, ok == null ? GREY : ok ? GREEN : AMBER, 600, MONO, 'right'); y2 += h * .075; }
  const need = md === 'beam' ? `нужно: 4 с луча (${fmt(Math.min(R.beam, 4), 1)}/4)` : md === 'rail' ? `нужно: 3 выстрела (${Math.min(R.shots, 3)}/3), один полным зарядом (${Math.min(R.full, 1)}/1)` : `нужно: 5 выстрелов (${Math.min(R.shots, 5)}/5), 3 в плиту 25 м (${Math.min(R.hits.p25, 3)}/3)`;
  g.fillStyle = m ? '#24402f' : '#1a222c'; g.fillRect(w * .02, h * .88, w * .96, h * .1); txt(g, m ? 'Замеры в паспорте. Дальше: камера пробы у левой стены.' : need, w * .5, h * .93, h * .05, m ? GREEN : AMBER, 600, FONT, 'center');
}
function drawShipTablo(g, w, h) {
  const it = S.wpn.ship.item, R = S.ship && S.ship.item === it ? S.ship : null;
  panel(g, w, h, 'СТВОР · ' + (it ? `${it.name} №${it.no}` : 'на стапеле нет принятого орудия'), '#6db3c0', R ? R.phase : '');
  if (!it) { txt(g, 'Собери орудие на стапеле и нажми «Принять орудие».', w * .04, h * .3, h * .055); txt(g, 'Пульт ниже: испытание у створа, проба 125%,', w * .04, h * .4, h * .055); txt(g, 'клеймо и упаковка в модуль стандарта.', w * .04, h * .5, h * .055); return; }
  const m = it.measured; let y = h * .24;
  txt(g, 'заявлено', w * .5, h * .17, h * .04, GREY, 500, FONT, 'right'); txt(g, 'измерено', w * .64, h * .17, h * .04, GREY, 500, FONT, 'right');
  for (const row of CMP[it.mode]) { const dv = it.declared[row[0]], mv = m && m[row[0]], ok = cmpOk(row, dv, mv); txt(g, row[1], w * .03, y, h * .045, '#b9c2ca'); txt(g, dv == null ? '—' : row[2](dv), w * .5, y, h * .05, INK, 500, MONO, 'right'); txt(g, mv == null ? '—' : row[2](mv), w * .64, y, h * .05, ok == null ? GREY : ok ? GREEN : AMBER, 600, MONO, 'right'); y += h * .085; }
  if (R && R.charging) bar(g, w * .03, h * .7, w * .61, h * .05, (S.clock - R.charging.t0) / R.charging.dur, '#7fd0ff');
  [['Испытание', !!m], ['Проба 125%', it.proof ? (it.proof.ok ? 'ok' : 'брак') : null], ['Клеймо', it.stamp]].forEach(([k, ok], i) => { const x = w * .03 + i * w * .21; txt(g, (ok === 'брак' ? '✕ ' : ok ? '✓ ' : '○ ') + k, x, h * .85, h * .05, ok === 'брак' ? RED : ok ? GREEN : GREY, 600); });
  const cx = w * .83, cy = h * .52, r = h * .3; g.strokeStyle = '#3c4753'; g.lineWidth = 3; g.strokeRect(cx - r * 1.3, cy - r * .7, r * 2.6, r * 1.4); g.beginPath(); g.arc(cx, cy, r * .5, 0, 7); g.stroke();
  txt(g, 'остов «Борей», 320 м · круг 1 м', cx, cy + r * .9, h * .04, GREY, 500, FONT, 'center');
  if (R && R.pts) for (const p of R.pts) { g.fillStyle = it.mode === 'rail' ? '#7fd0ff' : AMBER; g.beginPath(); g.arc(cx + p[0] / 100 * r, cy - p[1] / 100 * r, h * .016, 0, 7); g.fill(); }
}
function lifeOf(it) { const s = it.declared; return it.mode === 'rail' ? [s.railLife, 'выстрелов рельс'] : it.mode === 'beam' ? [null, ''] : [s.life, 'выстрелов']; }
function drawPassport(g, x, y, w, h, it) {
  g.fillStyle = it.broken ? '#e3d3cc' : '#ebe5d6'; g.fillRect(x, y, w, h); g.strokeStyle = '#b9ae96'; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
  const dk = '#262320', L = h * .07; txt(g, 'ПАСПОРТ ВЕЩИ' + (it.rev > 1 ? ` · РЕД. ${it.rev}` : ''), x + w * .05, y + L * .9, L * .45, '#7a6f5c', 600);
  const pm = passportMeta(it); txt(g, `${it.name} №${it.no}`, x + w * .05, y + L * 1.8, L * .62, dk, 700); txt(g, `${pm.role} · ${pm.serial || 'БЕЗ НОМЕРА'} · ${it.tier === 'frontier' ? 'фронтир' : 'центр'}`, x + w * .05, y + L * 2.6, L * .45, pm.serial ? '#5c5446' : '#a5601c', pm.serial ? 500 : 700);
  const sx = x + w * .84, sy = y + L * 1.8; g.save(); g.translate(sx, sy); g.rotate(-.2);
  if (it.stamp) { g.strokeStyle = '#2f5ea8'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, L * 1.1, 0, 7); g.stroke(); txt(g, 'СТ-К', 0, -L * .3, L * .5, '#2f5ea8', 700, FONT, 'center'); txt(g, pad(it.no), 0, L * .35, L * .45, '#2f5ea8', 600, MONO, 'center'); }
  else if (it.broken) { g.strokeStyle = '#b03a2a'; g.lineWidth = 4; g.strokeRect(-L * 1.3, -L * .5, L * 2.6, L); txt(g, 'БРАК', 0, 0, L * .6, '#b03a2a', 700, FONT, 'center'); }
  else txt(g, 'без клейма', 0, 0, L * .45, '#8a8170', 600, FONT, 'center');
  g.restore();
  let yy = y + L * 3.6; txt(g, 'заявлено', x + w * .7, yy, L * .4, '#7a6f5c', 600, FONT, 'right'); txt(g, 'измерено', x + w * .95, yy, L * .4, '#7a6f5c', 600, FONT, 'right'); yy += L * .8;
  for (const row of CMP[it.mode]) {
    const dv = it.declared[row[0]], mv = it.measured && it.measured[row[0]], ok = cmpOk(row, dv, mv);
    txt(g, row[1], x + w * .05, yy, L * .45, dk); txt(g, dv == null ? '—' : row[2](dv), x + w * .7, yy, L * .46, dk, 500, MONO, 'right');
    txt(g, mv == null ? '—' : row[2](mv), x + w * .95, yy, L * .46, ok == null ? '#8a8170' : ok ? '#2e7a4a' : '#a5601c', 600, MONO, 'right'); yy += L * .72;
  }
  yy += L * .2; g.fillStyle = '#c9bea6'; g.fillRect(x + w * .05, yy - L * .4, w * .9, 1.5);
  txt(g, 'Проба: ' + (it.proof ? (it.proof.ok ? '125% · выдержал' : 'брак, ' + it.proof.why) : '—'), x + w * .05, yy, L * .43, it.proof && !it.proof.ok ? '#b03a2a' : dk); yy += L * .65;
  const [life, unit] = lifeOf(it); txt(g, life ? `Износ: ${Math.round(it.wear)} из ${life} ${unit} · только от событий` : `Износ: ${Math.round(it.wear)} условных единиц луча · только от событий`, x + w * .05, yy, L * .4, dk); yy += L * .65;
  txt(g, `Узлов ${it.parts.length}: ${it.parts.slice(1, 4).map(s => s.split(',')[0]).join(', ')}${it.parts.length > 4 ? '…' : ''}`, x + w * .05, yy, L * .4, '#5c5446');
}
function drawPassports(g, w, h) {
  g.fillStyle = '#5b4a36'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a573f'; for (let i = 0; i < 60; i++) g.fillRect((i * 97) % w, (i * 53) % h, 3, 3);
  const list = S.items.slice().reverse().slice(0, 6);
  if (!list.length) { txt(g, 'Паспорта появятся здесь, когда снимешь первую сборку с тисков.', w / 2, h / 2, h * .045, '#e9dcc4', 500, FONT, 'center'); return; }
  const cw = w / 3, ch = h / 2; list.forEach((it, i) => { const x = (i % 3) * cw, y = Math.floor(i / 3) * ch; drawPassport(g, x + 10, y + 10, cw - 20, ch - 20, it); g.fillStyle = '#b8b2a6'; g.beginPath(); g.arc(x + cw / 2, y + 18, 6, 0, 7); g.fill(); });
}
function passportsHtml() {
  if (TEST) return; const el = $('paslist'); if (!el) return;
  if (!S.items.length) { el.innerHTML = '<p class="muted">Пока пусто: паспорт появится, когда снимешь первую сборку с тисков.</p>'; return; }
  el.innerHTML = S.items.slice().reverse().map(it => {
    const rows = CMP[it.mode].map(r => { const dv = it.declared[r[0]], mv = it.measured && it.measured[r[0]]; return `<tr><td>${r[1]}</td><td>${dv == null ? '—' : r[2](dv)}</td><td>${mv == null ? '—' : r[2](mv)}</td></tr>`; }).join('');
    const status = it.stamp ? `<span class="tag ok">клеймо ${it.stamp}</span>` : it.broken ? `<span class="tag bad">брак: ${it.broken}</span>` : '<span class="tag">без клейма</span>';
    const [life, unit] = lifeOf(it);
    const pm = passportMeta(it);
    return `<div class="pass"><h4>${it.name} №${it.no}${it.rev > 1 ? ` · ред. ${it.rev}` : ''} ${status} ${pm.serial ? `<span class="tag">${pm.serial}</span>` : '<span class="tag bad">без номера</span>'}</h4><p>Роль: <b>${pm.role}</b> · рама ${pm.frame} · собрано: ${pm.made}${pm.serial ? '' : ` · <b>без номера</b> (${pm.why})`}</p><p class="muted">${fmt(it.kg, it.kg < 10 ? 2 : 0)} кг · ${it.where} · износ ${Math.round(it.wear)}${life ? ' из ' + life + ' ' + unit : ''}</p><table><tr><th></th><th>заявлено</th><th>измерено</th></tr>${rows}</table><p class="muted">Узлы: ${it.parts.join('; ')}.</p><p class="muted">Проба: ${it.proof ? (it.proof.ok ? '125%, выдержал' : 'брак, ' + it.proof.why) : '—'}</p></div>`;
  }).join('');
}

// ---------- what the player looks at ----------
const SCREW_WORD = { out: 'не вкручен', loose: 'недотянут', ok: 'в норме', strip: 'резьба сорвана' };
function describe(id) {
  if (!id) return ['', '']; const [k, a, b] = id.split(':'), top = handTop();
  if (k === 'bin') return [`${MATS[a].name}, Q${GRADES[b].q} ${GRADES[b].name}`, `прочность ${MATS[a].strength} МПа · ток ${fmt(MATS[a].cond * 100)}% · тепло ${fmt(MATS[a].heat * 100)}% · нажми: взять`];
  if (k === 'shelf') return [STD[a].name + ' · стандарт Q500', stdOpen(a) ? 'нажми: взять' : 'откроется по курсу'];
  if (k === 'hstd') return [STD[a].name + ` · ${STD[a].kg} кг`, shipOpen() ? 'нажми: таль несёт на ложемент' : 'откроется восьмым уроком'];
  if (k === 'mach') { const m = machines[a]; return [MACHINES[a].name, m.job ? `работает: ${lc(m.job.name)}` : top && top.kind === 'ingot' ? 'нажми: выбрать деталь и параметры' : `делает: ${MACHINES[a].makes.map(t => lc(TYPES[t].name)).join(', ')}`]; }
  if (k === 'mpart') { const p = S.loose[a]; return p ? [`${p.name}, ${lc(MATS[p.mat].name)} Q${p.q}, ${fmt(p.kg, p.kg < 10 ? 2 : 0)} кг`, p.kg > HEAVY_KG ? 'нажми: таль несёт на ложемент' : 'нажми: взять'] : ['', '']; }
  if (k === 'mfd') { const q = mfdRegion(a, S.pickUv); return q ? q.words : ['Экран верстака', '']; }
  if (k === 'btn3d') { const m = id.slice(6), L = { off: 'Снять оружие (E)', xp: 'Разнос (V)', model: 'Разобрать модель', ex: 'Пример (H)', exit: 'Выйти (Q)', 'l:mode': 'Плата: режим огня', 'l:cut': 'Плата: отсечка по нагреву', 'l:auto': 'Плата: автоспуск' }[m]; return [L || m, m.startsWith('l:') ? 'нажми: переключить' : 'нажми']; }
  if (k === 'osb') { const pg = (PAGES[a] || []).find(p => p[0] === b); return [`Кнопка экрана: ${pg ? pg[1] : b}`, MFD.page[a] === b ? 'эта страница на экране' : 'нажми: открыть страницу']; }
  if (k === 'sstand') { const sl = CRB.standSlots[a], it = sl && (sl.item || sl.left); return [it ? `${it.name} · ${it.role}` : 'Стенд корабельных моделей', sl && sl.item ? (S.mode === 'ship' ? 'нажми: таль поставит на стапель' : 'нажми на стапель, потом на модель') : it ? 'сейчас: ' + it.where : 'пусто']; }
  if (k === 'stand') { const sl = BENCH.standSlots[a], it = sl && (sl.item || sl.left); return [it ? it.name + (roleName(it) ? ' · ' + roleName(it) : '') : 'Стенд моделей', sl && sl.item ? (S.hand.length ? 'руки заняты' : 'нажми: взять и пострелять') : handWeapon() && handWeapon().model ? 'нажми: повесить обратно' : it ? 'модель взята: ' + it.where : 'пусто']; }
  if (k === 'rack') { const it = S.rack[a]; return [it ? `${it.name} №${it.no}` : `Пирамида, ячейка ${+a + 1}`, it ? 'нажми: взять' : handWeapon() ? 'нажми: положить' : 'пусто']; }
  if (k === 'tray') { const pt = S.tray[S.mode].find(p => p.uid === +a); return pt ? [partLine(pt) + `, ${fmt(pt.kg, pt.kg < 10 ? 2 : 0)} кг`, pt.drawer ? 'нажми: на стойку, в свой ряд' : S.grab === pt ? 'нажми: вернуть на стойку' : pt.held ? 'ждёт у гнезда · нажми: сделать текущей' : pt.type === 'housing' && !pt.std ? 'нажми: в тиски' : 'нажми: взять'] : ['', '']; }
  if (k === 'sock') return [SOCK[a].name[0].toUpperCase() + SOCK[a].name.slice(1), S.grab ? `нажми: вставить ${lc(S.grab.name)}` : S.selSock === a ? 'нажми: снять выбор' : 'нажми: подсветить подходящие ряды стойки'];
  if (k === 'screw') { const pt = partByUidAny(+a), s = pt && pt.screws[+b]; return s ? [`Винт ${+b + 1} из ${pt.screws.length} · ${lc(pt.name)}: ${SCREW_WORD[s.state]}${s.state !== 'out' ? ', ' + Math.round(s.t * 100) + '%' : ''}`, S.skill.screw ? 'клик: в зелёную зону · Shift: все винты узла · ПКМ: выкрутить' : 'держи ЛКМ: затянуть · держи ПКМ: выкрутить'] : ['', '']; }
  if (k === 'port') {
    const w = S.wpn[S.mode], pt = partByUid(w, +a); if (!pt) return ['', '']; const [link, dir] = pt.ports[b], to = cableTo(w, +a, b), other = to && partByUid(w, to[0]);
    return [`${LINKS[link].name[0].toUpperCase() + LINKS[link].name.slice(1)}, ${dir === 'out' ? 'выход' : 'вход'} · ${b === 'trig' ? 'спуск корпуса' : lc(pt.name)}`, other ? `соединён: ${lc(other.name)}` : S.cable ? 'нажми: соединить' : 'нажми: начать кабель'];
  }
  if (k === 'cable') { const w = S.wpn[S.mode], c = w.cables[+a]; return c ? [`Кабель: ${LINKS[c.link].name}`, 'нажми: снять'] : ['', '']; }
  if (k === 'inst') { const pt = partByUidAny(+a); if (!pt) return ['', '']; const w = S.wpn[S.mode]; return [partLine(pt), pt === w.housing ? (Object.keys(w.parts).length ? 'корпус снимается последним' : 'нажми: снять с тисков') : pt.screws.some(s => s.state !== 'out') ? 'держат винты: выкрути их, чтобы снять' : 'нажми: снять на коврик']; }
  switch (id) {
    case 'strip_model': return ['Кнопка «Разобрать»', S.mode === 'hand' && S.wpn.hand.housing ? 'нажми: руки разложат модель по стойке' : 'положи модель в тиски, потом нажми'];
    case 'drawer': return ['Ящик вариантов', (BENCH.drawerN || 0) + ' деталей'];
    case 'bench_small': return ['Малый верстак: тиски', handWeapon() ? 'нажми: вернуть оружие в тиски' : S.hand.length ? 'нажми: выложить детали и собирать' : 'нажми: собирать'];
    case 'cradle': return ['Стапель', shipOpen() ? 'нажми: собирать орудие' : 'откроется восьмым уроком'];
    case 'buffer': return ['Ложемент у стапеля', S.hand.length ? 'нажми: выложить детали' : `деталей: ${S.tray.ship.length}`];
    case 'scrap': return ['Ящик лома', S.hand.length ? 'нажми: сдать верхний предмет, материал вернётся' : 'пусто в руках'];
    case 'proof': return ['Камера пробы', handWeapon() ? 'нажми: закрепить' : S.proof.item ? 'нажми: забрать' : 'пусто'];
    case 'proofbtn': return ['Пуск пробы 125%', 'нажми'];
    case 'stamp': return ['Пресс клейма СТ-К', handWeapon() ? 'нажми: поставить клеймо' : 'нужно оружие после пробы'];
    case 'pult_mount': return ['Пульт: НА СТЕНД', 'таль и тележка переносят принятое орудие в створ'];
    case 'pult_back': return ['Пульт: НА СТАПЕЛЬ', 'вернуть орудие со стенда створа'];
    case 'pult_test': return ['Пульт: ИСПЫТАНИЕ', 'стекло вниз, порт открыт, огонь по остову через ворота'];
    case 'pult_proof': return ['Пульт: ПРОБА 125%', 'нажми'];
    case 'pult_stamp': return ['Пульт: КЛЕЙМО', 'клеймо и упаковка в модуль'];
  }
  return [id, ''];
}
function maxDist(id) { return id === 'cradle' || id === 'buffer' || id.startsWith('hstd') || id.startsWith('mpart') ? 5 : 4; }
const pickRay = new T.Raycaster(), ndc = new T.Vector2();
let locked = false; const mouse = { x: 0, y: 0 };
function pick() {
  if (S.mode) {
    // only what is in the scene answers: a build that left the vise keeps its socket rings in the list, and their stale
    // matrices once caught the cursor over a screw of the new build (v4.1 fix)
    ndc.set(mouse.x, mouse.y); pickRay.setFromCamera(ndc, camera); const hits = pickRay.intersectObjects(benchPick, false).filter(h => rooted(h.object)); if (!hits.length) { S.pickUv = null; return null; }
    let best = hits[0]; const near = hits[0].distance, tol = .015 * U(S.mode);
    for (const h of hits) { if (h.distance > near + tol) break; if ((h.object.userData.pri || 0) > (best.object.userData.pri || 0)) best = h; }
    S.pickUv = best.uv || null; return best.object.userData.pick;
  }
  if ((locked && !workMode()) || TEST) ndc.set(0, 0); else ndc.set(mouse.x, mouse.y);
  pickRay.setFromCamera(ndc, camera); const hits = pickRay.intersectObjects(pickables, false); if (!hits.length) return null;
  let best = hits[0]; const near = hits[0].distance;
  for (const h of hits) { if (h.distance > near + .7) break; if ((h.object.userData.pri || 0) > (best.object.userData.pri || 0)) best = h; }
  const id = best.object.userData.pick; return best.distance <= maxDist(id) ? id : null;
}

// ---------- the next step, always on screen ----------
function goal() {
  if (S.mode) {
    if (S.grab) return `В руке: ${lc(S.grab.name)}. Светящиеся кольца — гнёзда, куда она встанет. Нажми на кольцо.`;
    if (S.cable) return `Кабель ${LINKS[S.cable.link].name}: нажми на порт того же цвета (${S.cable.dir === 'out' ? 'вход' : 'выход'}).`;
    const st = lessonStep(); return st ? 'Курс: ' + st : 'Сборка свободная. E — снять оружие, Q — выйти.';
  }
  const hw = handWeapon();
  if (hw) {
    if (hw.broken) return 'Брак после пробы: нажми на верстак, оружие вернётся в тиски для замены детали.';
    if (!hw.measured) { if (!inBooth()) return 'Испытание: огневой рубеж за проёмом в левой стене.'; return hw.mode === 'beam' ? 'Держи ЛКМ: луч 4 секунды.' : hw.mode === 'rail' ? 'Держи ЛКМ: заряд. Отпусти на полном. Сталь 40 мм справа.' : 'Стреляй по плитам: 5 выстрелов, 3 в плиту 25 м. R — перезарядка.'; }
    if (!hw.proof) return 'Проба: камера у левой стены возле проёма, потом красная кнопка.';
    if (!hw.stamp) return hw.proof.ok ? 'Клеймо: пресс справа от камеры пробы.' : 'Брак: верни на тиски и замени деталь.';
    const st = lessonStep(); return st ? 'Курс: ' + st : 'Готово. Стреляй на рубеже или положи в пирамиду (Q).';
  }
  if (S.proof.item) return S.proof.busy ? 'Идёт проба…' : S.proof.item.proof ? 'Забери оружие из камеры пробы.' : 'Камера пробы: красная кнопка на пульте за щитом.';
  const top = handTop();
  if (top && top.kind === 'ingot') return 'Неси материал на станок: нажми на станок, выбери деталь и параметры.';
  if (top && top.kind === 'part') return `Неси ${lc(top.part.name)} на ${top.part.scale === 'hand' ? 'малый верстак' : 'стапель или ложемент'}.`;
  const st = lessonStep(); return st ? 'Курс: ' + st : 'Свободная мастерская: собирай что хочешь.';
}

// ---------- actions ----------
function act(id) {
  if (!id) return; const [k, a, b] = id.split(':');
  if (k === 'bin') return takeBin(a, +b);
  if (k === 'shelf') return takeShelf(a);
  if (k === 'hstd') return takeHeavyStd(a);
  if (k === 'mach') return openMachine(a);
  if (k === 'mpart') return takeMachinePart(+a);
  if (k === 'rack') return rackAct(+a);
  if (k === 'sstand') return shipStandAct(+a);
  if (k === 'stand') return standAct(+a);
  switch (id) {
    case 'bench_small': return benchAct('hand'); case 'cradle': return benchAct('ship'); case 'buffer': return bufferAct(); case 'scrap': return scrapAct();
    case 'strip_model': return stripModel(); case 'drawer': return drawerAct();
    case 'proof': return proofAct(); case 'proofbtn': return proofFire(); case 'stamp': return stampAct();
    case 'pult_test': case 'pult_proof': case 'pult_stamp': case 'pult_mount': case 'pult_back': return pultAct(id);
  }
}
function benchPress(id, shift, dir = 1) {
  if (!id) { if (S.cable) { S.cable = null; say('Кабель отменён.'); } return; }
  const [k, a, b] = id.split(':');
  if (dir < 0) { if (k === 'screw') screwPress(+a, +b, -1, shift); return; }
  if (k === 'tray') return benchClickTray(+a);
  if (k === 'sock') return installTo(a);
  if (k === 'screw') return screwPress(+a, +b, 1, shift);
  if (k === 'port') return portClick(+a, b);
  if (k === 'cable') return cableClick(+a);
  if (k === 'inst') return benchClickPart(+a);
  if (k === 'mfd') return mfdPress(a, S.pickUv);
  if (k === 'osb') return osbPress(a, b);
  if (k === 'btn3d') return mechPress(id.slice(6));
  if (k === 'stand') return standAct(+a);
  if (k === 'sstand') return shipStandAct(+a);
  if (id === 'strip_model') return stripModel();
  if (id === 'drawer') return drawerAct();
}
function press(id, shift) {
  if (S.panel) return;
  if (S.mode) return benchPress(id, shift);
  if (handWeapon() && inBooth()) return trigDown();
  act(id);
}
function release() { if (S.hold && S.hold.kind === 'screw') screwRelease(); trigUp(); }

// ---------- bench panel, schematic, machine panel (HTML) ----------
const CHAIN_NAMES = [['mount', 'КРЕПЁЖ'], ['feed', 'ПОДАЧА'], ['power', 'ЭНЕРГИЯ'], ['signal', 'СИГНАЛ'], ['heat', 'ТЕПЛО']];
const CHAIN_ICON = { ok: ['✓', 'ok'], warn: ['!', 'warn'], fail: ['✕', 'fail'], na: ['·', 'na'] };
function benchHtml() {
  if (TEST) return; const el = $('benchInfo'); if (!el) return;
  if (!S.mode) { $('bench').className = 'bench'; return; }
  $('bench').className = 'bench show m-' + S.mode;
  const sc = S.mode, w = S.wpn[sc], c = compute(w), h = sc === 'hand';
  let html = `<div class="bh"><b>${w.housing ? weaponClass(w, c) : h ? 'Тиски пусты' : 'Стапель пуст'}</b><span>${w.housing ? `${fmt(c.kg, c.kg < 10 ? 2 : 0)} кг` + (h && c.balance != null ? ` · центр тяжести ${c.balance < 0 ? fmt(-c.balance * 100) + ' см перед' : fmt(c.balance * 100) + ' см за'} рукоятью` : '') : 'нажми на корпус на ' + (h ? 'коврике' : 'ложементе')}</span></div>`;
  if (w.housing) {
    html += '<div class="chains">' + CHAIN_NAMES.map(([k, n]) => { const ch = c.chains[k]; if (!ch) return ''; const [ic, cl] = CHAIN_ICON[ch.state]; return `<div class="ch ${cl}" data-chain="${k}"><i>${ic}</i><b>${n}</b><span>${ch.text}</span></div>`; }).join('') + '</div>';
    if (c.mode) html += '<div class="st">' + statRows(c, sc).map(r => `<div><span>${r[1]}</span><b>${r[2]}</b></div>`).join('') + '</div>';
    html += '<div class="col4">';
    if (c.issues.length) html += '<ul class="iss">' + c.issues.map(i => `<li class="${i[0]}">${i[1]}</li>`).join('') + '</ul>';
    if (w.parts.logic) html += `<div class="logic"><b>Плата</b>
      <label>Режим <select data-l="mode">${['одиночный', 'очередь 3', 'авто'].map((t, i) => `<option value="${i}"${w.logic.mode === i ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Отсечка <select data-l="cut">${[0, 60, 80, 95].map(v => `<option value="${v}"${w.logic.cut === v ? ' selected' : ''}>${v ? v + '% нагрева' : 'выкл'}</option>`).join('')}</select></label>
      <label><input type="checkbox" data-l="auto"${w.logic.auto ? ' checked' : ''}> автоспуск на полном заряде</label></div>`;
    const pr = predictLine(w); if (pr) html += `<p class="pr">Расчёт: ${pr}</p>`;
  } else html += '<div class="col4">';
  html += `<div class="bb">${w.housing ? `<button data-b="off">${h ? 'Снять оружие' : 'Принять орудие'} <kbd>E</kbd></button>` : ''}${S.skill.screw && w.housing ? '<button data-b="strip">Разобрать <kbd>X</kbd></button>' : ''}${w.housing ? '<button data-b="xp">' + (LOOK.explode ? 'Собрать' : 'Разнести') + ' <kbd>V</kbd></button>' : ''}${w.housing && Object.keys(w.parts).length && BENCH.tier === 'center' ? '<button data-b="model">Разобрать модель</button>' : ''}<button data-b="ex">Пример <kbd>H</kbd></button><button data-b="exit">Выйти <kbd>Q</kbd></button></div></div>`;
  el.innerHTML = html; drawSchema();
}
function drawSchema(g0, W0, H0) {
  if (TEST) return; const cv = g0 ? null : $('schema'); if (!g0 && (!cv || !S.mode)) return; const g = g0 || cv.getContext('2d'), W = g0 ? W0 : cv.width, Hh = g0 ? H0 : cv.height, w = g0 ? S.wpn[MFD.cur || 'hand'] : S.wpn[S.mode];
  g.fillStyle = '#0c1218'; g.fillRect(0, 0, W, Hh); g.strokeStyle = 'rgba(110,160,190,.09)'; g.lineWidth = 1; for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, Hh); g.stroke(); } for (let y = 0; y < Hh; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  txt(g, 'СХЕМА · вид сбоку', 8, 10, 10, '#6f8696', 600);
  if (!w.housing) { txt(g, 'нет корпуса', W / 2, Hh / 2, 12, GREY, 500, FONT, 'center'); return; }
  const H = housingDef(w.scale, w.housing.p.size), socks = socketsOf(w);
  // extent along z: housing, barrel tip, stock
  let z0 = -H.dims[2] / 2, z1 = H.dims[2] / 2; const B = w.parts.barrel; if (B) z0 = Math.min(z0, H.so.barrel[2] + muzzleZ(B) - (w.parts.muzzle ? partLen(w.parts.muzzle) : 0)); if (w.parts.stock) z1 = Math.max(z1, H.so.stock[2] + w.parts.stock.p.len);
  const y0 = -H.dims[1] * 1.6, y1 = H.dims[1] * 1.4, k = Math.min((W - 30) / (z1 - z0), (Hh - 34) / (y1 - y0)), ox = 15 - z0 * k, oy = 22 + y1 * k;
  const X = z => ox + z * k, Y = y => oy - y * k;
  g.strokeStyle = '#9fb3c2'; g.lineWidth = 1.5; g.strokeRect(X(-H.dims[2] / 2), Y(H.dims[1] / 2), H.dims[2] * k, H.dims[1] * k);
  const col = pt => ({ ok: GREEN, loose: AMBER, out: '#8a96a2' })[screwState(pt)] || GREEN;
  for (const s of socks) {
    const so = socketPos(w, s); if (!so) continue; const pt = w.parts[s];
    if (!pt) { g.setLineDash([3, 3]); g.strokeStyle = S.grab && accepts(s, S.grab) ? '#8fd3e0' : '#4a5864'; g.beginPath(); g.arc(X(so[2]), Y(so[1]), 6, 0, 7); g.stroke(); g.setLineDash([]); continue; }
    g.strokeStyle = col(pt); g.fillStyle = 'rgba(255,255,255,.04)';
    const len = pt.type === 'barrel' || pt.type === 'rails' ? pt.p.len : pt.type === 'emitter' ? emitterLen(pt.p, pt.scale) : s === 'muzzle' ? partLen(pt) : 0;
    if (len) { const zs = s === 'stock' ? so[2] : so[2] - len, zl = s === 'stock' ? pt.p.len : len; g.fillRect(X(zs), Y(so[1]) - 5, zl * k, 10); g.strokeRect(X(zs), Y(so[1]) - 5, zl * k, 10); }
    else if (s === 'stock') { g.strokeRect(X(so[2]), Y(so[1]) - 7, pt.p.len * k, 14); }
    else { g.fillRect(X(so[2]) - 9, Y(so[1]) - 6, 18, 12); g.strokeRect(X(so[2]) - 9, Y(so[1]) - 6, 18, 12); }
    txt(g, (pt.std ? STD[pt.std].name.replace(/^.*?(СТ-\S+)/, '$1') : TYPES[pt.type].name).slice(0, 14), X(so[2]), Y(so[1]) + (so[4] < 0 ? 16 : -14), 9, '#b9c8d4', 500, FONT, 'center');
  }
  // cables
  const portXY = (uid, pid) => { const pt = partByUid(w, uid); const [, , x, y, z] = pt.ports[pid]; const base = pt === w.housing ? [0, 0, 0] : socketPos(w, pt.sock); return [X(base[2] + z), Y(base[1] + y)]; };
  for (const c of w.cables) { const a = portXY(c.a[0], c.a[1]), b = portXY(c.b[0], c.b[1]); g.strokeStyle = LINKS[c.link].css; g.lineWidth = 2.4; g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 18, b[0], b[1]); g.stroke(); }
  // trigger
  const tp = portXY(w.housing.uid, 'trig'); g.fillStyle = LINKS.signal.css; g.beginPath(); g.arc(tp[0], tp[1], 3.5, 0, 7); g.fill(); txt(g, 'спуск', tp[0] + 6, tp[1] + 8, 9, '#c9b36a');
  // centre of mass vs grip
  if (w.scale === 'hand') { const c = compute(w); g.fillStyle = '#e6c440'; g.beginPath(); g.moveTo(X(c.comZ), Y(y0 * .7)); g.lineTo(X(c.comZ) - 5, Y(y0 * .7) + 8); g.lineTo(X(c.comZ) + 5, Y(y0 * .7) + 8); g.fill(); txt(g, 'ЦТ', X(c.comZ), Y(y0 * .7) + 15, 9, '#e6c440', 600, FONT, 'center'); g.strokeStyle = '#6f8696'; g.beginPath(); g.moveTo(X(H.grip[0]), Y(-H.dims[1] / 2)); g.lineTo(X(H.grip[0]), Y(-H.dims[1] / 2 - H.grip[1])); g.stroke(); }
}
function showMachinePanel() {
  if (TEST) return; const pn = S.panel, mc = MACHINES[pn.mid], h = handTop(), el = $('mpanel');
  if (document.pointerLockElement) document.exitPointerLock();
  const t = TYPES[pn.type];
  let html = `<div class="mh"><b>${mc.name}</b><span>материал: ${MATS[h.mat].name}, Q${GRADES[h.gi].q}</span></div><div class="types">`
    + mc.makes.map(ty => `<button data-t="${ty}" class="${ty === pn.type ? 'on' : ''}"${typeOpen(ty) ? '' : ' disabled title="откроется по курсу"'}>${TYPES[ty].name}</button>`).join('') + '</div><div class="prm">';
  for (const prm of t.params) {
    if (prm.opts) html += `<div class="row"><span>${prm.name}</span><div class="opts">${prm.opts.map(v => `<button data-o="${prm.k}:${v}" class="${pn.p[prm.k] === v ? 'on' : ''}">${optLabel(pn.type, prm.k, v, mc.scale)}</button>`).join('')}</div></div>`;
    else { const r = paramRange(pn.type, prm, mc.scale); html += `<div class="row"><span>${prm.name}</span><input type="range" data-r="${prm.k}" min="${r.min}" max="${r.max}" step="${r.step}" value="${pn.p[prm.k]}"><em id="rv_${prm.k}"></em></div>`; }
  }
  html += '</div><div id="mprev" class="prev"></div><div class="mb"><button data-go="1" class="go">Запустить станок</button><button data-x="1">Отмена <kbd>Esc</kbd></button></div>';
  el.innerHTML = html; el.className = 'mpanel show'; mpanelPreview();
}
function mpanelPreview() {
  const pn = S.panel, mc = MACHINES[pn.mid], h = handTop(); if (!pn || !h) return;
  for (const prm of TYPES[pn.type].params) { const e = $('rv_' + prm.k); if (e) e.textContent = prm.range ? (mc.scale === 'hand' ? Math.round(pn.p[prm.k] * 100) + ' см' : fmt(pn.p[prm.k], 1) + ' м') : pn.p[prm.k]; }
  const kg = partKg(pn.type, pn.p, h.mat, mc.scale), note = matNote(pn.type, h.mat);
  $('mprev').innerHTML = `<b>${partName(pn.type, pn.p, mc.scale)}</b><span>${fmt(kg, kg < 10 ? 2 : 0)} кг · ${machineTime(pn.type, pn.p, mc.scale)} с${kg > HEAVY_KG ? ' · больше 25 кг: понесёт таль' : ''}</span>${note ? `<p>${note}</p>` : ''}`;
}
function hideMachinePanel() { if (TEST) return; $('mpanel').className = 'mpanel'; S.panel = null; if (typeof relock === 'function') relock(); }
let relock = null;

// ---------- picture in picture ----------
const pipCam = new T.PerspectiveCamera(30, 4 / 3, .004, 3000); pipCam.rotation.order = 'YXZ';
let hoverG = null, hoverFor = null;
function hoverGhost(sock) {
  if (!sock || !S.grab || !S.mode) { if (hoverG) { hoverG.parent && hoverG.parent.remove(hoverG); hoverG = null; hoverFor = null; } return; }
  if (hoverFor === S.grab.uid + ':' + sock) return; hoverGhost(null);
  const w = S.wpn[S.mode], s = socketPos(w, sock); if (!s) return; const pt = S.grab;
  hoverG = pt.std ? buildPartMesh(null, pt.scale, pt.std, {}, null, 500, true) : buildPartMesh(pt.type, pt.scale, null, pt.p, pt.mat, pt.q, true);
  hoverG.traverse(c => { if (c.isMesh) { c.material = c.material.clone(); c.material.opacity = .4; c.material.color.setHex(0x9fe6f2); } });
  hoverG.position.set(s[0], s[1], s[2]); w.group.add(hoverG); hoverFor = pt.uid + ':' + sock; sfx('tick', .9);
}
function lensTarget() {
  if (!S.mode) return null; let obj = null, n = null, gauge = null;
  const sid = S.hold && S.hold.kind === 'screw' ? `screw:${S.hold.pt.uid}:${S.hold.i}` : focusId;
  if (!sid) return null; const [k, a, b] = sid.split(':');
  if (k === 'screw') { const pt = partByUidAny(+a); const s = pt && pt.screws[+b]; if (!s || !s.mesh) return null; obj = s.mesh; n = s.mesh.userData.n.clone(); gauge = s; }
  else if (k === 'port') { const pt = partByUid(S.wpn[S.mode], +a); obj = pt && pt.portMesh && pt.portMesh[b]; }
  else if (k === 'sock') { const r = S.wpn[S.mode].rings[a]; obj = r; }
  if (!obj) return null; return { obj, n, gauge, label: describe(sid)[0] };
}
const _v = new T.Vector3(), _q = new T.Quaternion();
// the camera in the chamber's corner frames the weapon on its mount: it fills about half the picture (critique §4.3: ≥40%)
function proofLook() {
  const it = S.proof.item; pipCam.fov = 50; pipCam.near = .02; const dir = new T.Vector3(.35, .3, .89).normalize();
  if (!it) { pcMount.getWorldPosition(_v); pipCam.position.copy(_v).addScaledVector(dir, .8); pipCam.lookAt(_v); return; }
  const b = weaponBox(it.w), f = fitDistance(b, dir, .78, .7, 4 / 3, 50), d = Math.min(f.d, .9);
  pipCam.position.copy(f.c).addScaledVector(dir, d); pipCam.lookAt(f.c);
}
function pipList() {
  const L = [];
  if (!S.pip) return L;
  if (S.mode) { const t = lensTarget(); if (t) L.push({ el: 'pipLens', label: t.label, set: () => {
    t.obj.getWorldPosition(_v); const u = U(S.mode), dir = camera.getWorldDirection(new T.Vector3());
    const off = (t.n ? t.n.clone().applyQuaternion(t.obj.parent.getWorldQuaternion(_q)) : dir.clone().negate()).multiplyScalar(.07 * u).add(dir.clone().negate().multiplyScalar(.05 * u)).add(new T.Vector3(0, .02 * u, 0));
    pipCam.position.copy(_v).add(off); pipCam.lookAt(_v); pipCam.fov = 34; pipCam.near = .002 * u; }, gauge: t.gauge }); return L; }
  const hw = handWeapon();
  if (hw && S.scope && hw.w.parts.optic) { const z = STD[hw.w.parts.optic.std].zoom; L.push({ el: 'pipScope', label: `Прицел ×${z}`, set: () => { pipCam.position.copy(camera.getWorldPosition(_v)); const d = fwdFree(); pipCam.lookAt(_v.clone().add(d)); pipCam.fov = 62 / z; pipCam.near = .1; } }); }
  if (hw && inBooth()) L.push({ el: 'pipCam', label: 'Плита 25 м · камера стенда', set: () => { const p = plates.p25.position; pipCam.position.set(p.x + 2.6, p.y + .5, p.z + .9); pipCam.lookAt(p); pipCam.fov = 22; pipCam.near = .05; } });
  else if (S.pipProof > 0 || (S.proof.item && Math.hypot(P.x - PCD.x, P.z - PCD.z) < 3.2)) L.push({ el: 'pipCam', label: S.pipProof > 0 ? 'Камера пробы · замедление' : 'Камера пробы · внутри', set: proofLook });
  else if (S.pipShip > 0) L.push({ el: 'pipCam', label: 'Остов «Борей», 320 м', set: () => { pipCam.position.set(HULK.x - 60, HULK.y + 6, HULK.z + 18); pipCam.lookAt(HULK.x, HULK.y, HULK.z); pipCam.fov = 32; pipCam.near = .5; } });
  return L;
}
let pipShown = '';
// the callout: a thin accent line from the hovered panel row to the part it names
function drawCallout() {
  const svg = $('callout'); if (!svg) return; const p = HI.row && S.mode ? chainScreen() : null;
  if (!p || !HI.row.isConnected) { if (svg.style.display !== 'none') svg.style.display = 'none'; return; }
  const st = $('stage').getBoundingClientRect(), r = HI.row.getBoundingClientRect(), x0 = r.right - st.left, y0 = r.top + r.height / 2 - st.top, x1 = p.x * st.width, y1 = p.y * st.height;
  svg.style.display = 'block'; svg.setAttribute('viewBox', `0 0 ${st.width} ${st.height}`);
  svg.innerHTML = `<polyline points="${x0},${y0} ${x0 + 24},${y0} ${x1},${y1}" fill="none" stroke="#F08A4B" stroke-width="1.5"/><circle cx="${x1}" cy="${y1}" r="${p.empty ? 7 : 4}" fill="${p.empty ? 'none' : '#F08A4B'}" stroke="#F08A4B" stroke-width="1.5"/><circle cx="${x0}" cy="${y0}" r="2.5" fill="#F08A4B"/>`;
}
// hovering a port lights the cable that runs from it, end to end (critique §4.9)
let glowC = null;
function portGlow(id) {
  if (glowC) { if (glowC.mesh && glowC.mesh.material === hiCable) glowC.mesh.material = cableMats[glowC.link]; glowC = null; }
  if (!id || !S.mode || !String(id).startsWith('port:')) return;
  const [, uid, pid] = id.split(':'), w = S.wpn[S.mode];
  const c = w.cables.find(c => (String(c.a[0]) === uid && c.a[1] === pid) || (String(c.b[0]) === uid && c.b[1] === pid));
  if (c && c.mesh && !HI.key) { c.mesh.material = hiCable; glowC = c; }
}
function renderPips() {
  const L = pipList(), names = L.map(p => p.el).join(',');
  if (names !== pipShown) { ['pipLens', 'pipScope', 'pipCam'].forEach(id => { $(id).className = 'pip ' + id + (L.some(p => p.el === id) ? ' show' : ''); }); pipShown = names; const lensOn = L.some(p => p.el === 'pipLens'), stg = $('stage'); if (stg) stg.classList.toggle('lensOn', lensOn); }
  if (!L.length) return;
  const cr = canvas.getBoundingClientRect(); handG.visible = false; renderer.setScissorTest(true);
  for (const p of L) {
    const el = $(p.el), r = el.getBoundingClientRect(), x = r.left - cr.left, y = cr.bottom - r.bottom, w = r.width, h = r.height;
    el.querySelector('.lab').textContent = p.label; p.set(); pipCam.aspect = w / h; pipCam.updateProjectionMatrix();
    renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.render(scene, pipCam);
    if (p.el === 'pipLens') drawGauge(p.gauge);
  }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, cr.width, cr.height); handG.visible = !S.mode;
}
function drawGauge(s) {
  const cv = $('gauge'); if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  if (!s) { cv.style.display = 'none'; return; } cv.style.display = 'block';
  const cx = W / 2, cy = H * .9, r = H * .72, a0 = Math.PI * 1.1, a1 = Math.PI * 1.9, ang = v => a0 + (a1 - a0) * clamp(v / 1.2, 0, 1);
  g.lineWidth = 9; const seg = (v0, v1, c) => { g.strokeStyle = c; g.beginPath(); g.arc(cx, cy, r, ang(v0), ang(v1)); g.stroke(); };
  seg(0, .78, 'rgba(242,180,90,.55)'); seg(.78, .96, '#7fc89a'); seg(.96, 1.04, 'rgba(127,200,154,.45)'); seg(1.04, 1.2, '#e0644a');
  const a = ang(s.t); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 1.05, cy + Math.sin(a) * r * 1.05); g.stroke();
  txt(g, `${Math.round(s.t * 100)}%`, cx, cy - r * .35, 16, s.state === 'strip' ? RED : s.t >= .78 && s.t <= 1.04 ? GREEN : AMBER, 700, MONO, 'center');
  txt(g, SCREW_WORD[s.state], cx, cy - r * .1, 11, '#b9c2ca', 500, FONT, 'center');
}

// ---------- frame update ----------
const keys = {};
function free(x, z) {
  const r = .3, inRoom = x > ROOM.x0 + r && x < ROOM.x1 - r && z > ROOM.z0 + r && z < ROOM.z1 - r;
  const inBoothA = x <= ROOM.x0 + r && x > -14.1 + r && z > RG.z0 + r && z < RG.z1 - r;
  // the bay inside is free to walk; the gate's line only while the glass is up
  const inBayZone = x < BAY.x1 - r && z > BAY.z0 + r && z < BAY.z1 - r && (x > ROOM.x1 + .35 || (x >= ROOM.x1 - r - .01 && S.shutterView > .8 && z > -3.9 && z < 2.9));
  if (!inRoom && !inBoothA && !inBayZone) return false;
  for (const c of colliders) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false;
  return true;
}
function walk(dt) {
  let f = 0, s = 0; if (keys.KeyW || keys.ArrowUp) f++; if (keys.KeyS || keys.ArrowDown) f--; if (keys.KeyD || keys.ArrowRight) s++; if (keys.KeyA || keys.ArrowLeft) s--;
  if (!f && !s) return; const len = Math.hypot(f, s); f /= len; s /= len;
  const sp = (keys.ShiftLeft || keys.ShiftRight ? 4.4 : 2.6) * (handKg() > 12 ? .7 : 1);
  const dx = (-Math.sin(P.yaw) * f + Math.cos(P.yaw) * s) * sp * dt, dz = (-Math.cos(P.yaw) * f - Math.sin(P.yaw) * s) * sp * dt;
  if (free(P.x + dx, P.z)) P.x += dx; if (free(P.x, P.z + dz)) P.z += dz; P.bob += dt * sp * 2.2;
}
let boardT = 0, pickT = 0, focusId = null, tempCable = null;
function update(rdt) {
  if (S.slowT > 0) S.slowT -= rdt; const dt = rdt * (S.slowT > 0 ? S.slow : 1);
  S.clock += dt; heroTick(rdt); if (BATCH.buckets.length) batchWatch(); shadowTick(); labelCull();
  for (let i = S.timers.length - 1; i >= 0; i--) if (S.timers[i].t <= S.clock) { const t = S.timers.splice(i, 1)[0]; t.fn(); }
  S.recoil = Math.max(0, S.recoil - rdt * 7); S.shake = Math.max(0, S.shake - rdt);
  lookTick(rdt); aimTick(rdt);
  if (S.mode) benchCamera(rdt);
  else {
    if (!S.panel) walk(rdt);
    // what the hands carry pulls the eye down a little: 25 kg is 7 cm lower (tactile slice: weight you can see)
    camera.position.set(P.x + (rand() - .5) * S.shake * .05, 1.66 - Math.min(.07, handKg() * .0028) + Math.sin(P.bob) * .018 + (rand() - .5) * S.shake * .05, P.z);
    camera.rotation.set(P.pitch + S.recoil * .02, P.yaw, 0); camera.updateMatrixWorld();
  }
  handG.visible = !S.mode;
  const hw = handWeapon(); if (hw && hw.hold) { hw.group.position.z = hw.hold.z + S.recoil * .05; hw.group.rotation.x = S.recoil * .12; hw.group.position.y = hw.hold.y - (S.scope ? .02 : 0); }
  if (S.hold && S.hold.kind === 'screw') screwTick(dt);
  // slide-in animations on both benches
  flightsTick(rdt); for (const sc of ['hand', 'ship']) { const w = S.wpn[sc]; for (let i = w.anim.length - 1; i >= 0; i--) { const a = w.anim[i]; if (a.fly) { if (stepFlight(a, rdt)) { w.anim.splice(i, 1); if (a.pt.screws.length && a.pt.sock) screwLook(a.pt, 0); rebuildCables(w); } continue; } a.t += rdt; const k = clamp(a.t / a.dur, 0, 1); a.pt.mesh.position.lerpVectors(a.from, a.to, backOut(k)); if (k >= 1) { w.anim.splice(i, 1); if (a.done) a.done(); if (a.pt.screws.length) screwLook(a.pt, 0); rebuildCables(w); } } }
  armsTick(rdt); stripTick(rdt); revTick(rdt); if (BENCH.drawer) { const d = BENCH.drawer, z0 = d.userData.z0 === undefined ? (d.userData.z0 = d.position.z) : d.userData.z0; d.position.z += (z0 + (BENCH.drawerOpen ? .3 : 0) - d.position.z) * Math.min(1, rdt * 8); } ghostsTick(); if ((S.cableT = (S.cableT || 0) - rdt) <= 0) { S.cableT = .25; cableHints(); }
  if (driverT > 0) { driverT -= rdt; if (driverT <= 0 && !S.hold) driverHome(); }
  machinesTick(dt); craneTick(dt);
  // trigger
  if (S.trig && hw) {
    const R = rangeFor(hw);
    if (S.trig.kind === 'gun') gunTick(dt);
    else if (S.trig.kind === 'beam') beamTick(hw, R, dt);
    else if (S.trig.kind === 'charge') { S.trig.c = Math.min(1, S.trig.c + dt / hw.c.st.charge); S.trig.snd.set(S.trig.c); coilGlow(hw, S.trig.c); mark('range'); if (S.trig.c >= 1 && hw.c.st.auto) { flag('auto_release'); trigUp(); } }
  } else if (S.trig) { if (S.trig.snd) S.trig.snd.stop(); S.trig = null; beamFx(null); }
  if (S.range) { const R = S.range; if (R.reload > 0) R.reload = Math.max(0, R.reload - dt); if (R.over > 0) { R.over -= dt; R.heat = Math.max(0, R.heat - dt / 2.2); if (R.over <= 0) { R.over = 0; R.heat = Math.min(R.heat, .3); } mark('range'); } else if (!S.trig || S.trig.kind !== 'beam') { if (R.heat > 0) { R.heat = Math.max(0, R.heat - dt / 2.5); mark('range'); } } }
  S.doorView = lerp(S.doorView || 0, S.doorT, Math.min(1, dt * 1.2)); shieldMat.opacity = .12 * S.doorView; bayTick(dt);
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i]; e.t += dt; const k = e.t / e.life;
    if (k >= 1) { if (e.keep) { e.o.intensity = 0; if (e === flashFx) flashFx = null; } else fxDispose(e.o); fx.splice(i, 1); continue; }
    if (e.light) e.o.intensity = e.light * (1 - k);
    if (e.fade) e.o.material.opacity = .9 * (1 - k);
    if (e.grow) e.o.scale.multiplyScalar(1 + dt * e.grow);
    if (e.v) { e.v.y -= dt * 4; e.o.position.addScaledVector(e.v, dt); }
    if (e.o.isSprite && !e.grow && !e.v) e.o.material.opacity = 1 - k;
  }
  if (S.ship && S.ship.charging) mark('ship'); shipBeamTick();
  if (S.pipProof > 0) S.pipProof -= rdt;
  // rings breathe; the grabbed part's ghost follows the hovered ring
  if (S.mode) { const w = S.wpn[S.mode]; for (const k in w.rings) w.rings[k].userData.ring.material.opacity = .55 + .35 * Math.sin(S.clock * 6); hoverGhost(focusId && focusId.startsWith('sock:') && (S.mode !== 'hand' || BENCH.tier === 'center') ? focusId.slice(5) : null); }
  cableDangle();
  courseTick();
  pickT -= rdt; if (pickT <= 0) { pickT = .05; const nf = (hw && inBooth() && !S.mode) ? null : pick(); const mw = S.mode === 'hand' ? mfdHover(nf, S.pickUv) : null; if (nf !== focusId || (mw && mw[0] !== S._mfdW)) { S._mfdW = mw && mw[0]; focusId = nf; showFocus(); portGlow(focusId); rackHover(focusId); } }
  boardT -= rdt; if (boardT <= 0) { boardT = .12; flush(); }
  if (TEST) return;
  if (sayTimer > 0) { sayTimer -= rdt; if (sayTimer <= 0) $('say').className = 'say'; }
  const hr = $('hold'); if (S.hold && S.hold.kind === 'screw') { const s = S.hold.pt.screws[S.hold.i]; hr.style.setProperty('--p', (s.t / 1.2 * 100).toFixed(1)); hr.className = 'hold show ' + (s.t > TORQ.strip ? 'bad' : s.t >= TORQ.ok0 && s.t <= TORQ.ok1 ? 'good' : ''); } else hr.className = 'hold';
  const mt = $('meter');
  if (S.trig && S.trig.kind === 'charge') { mt.className = 'meter show'; mt.style.setProperty('--p', (S.trig.c * 100).toFixed(0)); mt.dataset.l = S.trig.c >= .98 ? 'ПОЛНЫЙ ЗАРЯД' : 'заряд ' + Math.round(S.trig.c * 100) + '%'; }
  else if (S.range && hw && hw.mode === 'beam' && inBooth()) { mt.className = 'meter show heat'; mt.style.setProperty('--p', (S.range.heat * 100).toFixed(0)); mt.dataset.l = S.range.over > 0 ? 'перегрев' : 'нагрев ' + Math.round(S.range.heat * 100) + '%' + (hw.c.st.cut ? ` · отсечка ${hw.c.st.cut}%` : ''); }
  else if (S.range && hw && S.range.reload > 0) { mt.className = 'meter show'; mt.style.setProperty('--p', ((1 - S.range.reload / 1.4) * 100).toFixed(0)); mt.dataset.l = 'перезарядка'; }
  else if (hw && hw.mag && inBooth()) { mt.className = 'meter show ammo'; mt.style.setProperty('--p', (hw.ammo / hw.mag * 100).toFixed(0)); mt.dataset.l = `${hw.ammo} / ${hw.mag}`; }
  else mt.className = 'meter';
}
// a cable being laid hangs from its port to the cursor
function cableDangle() {
  if (!S.mode || !S.cable || TEST) { if (tempCable) { tempCable.parent && tempCable.parent.remove(tempCable); tempCable = null; } return; }
  const w = S.wpn[S.mode], pt = partByUid(w, S.cable.uid); if (!pt) return; w.group.updateMatrixWorld(true);
  const a = w.group.localToWorld(portPos(w, S.cable.uid, S.cable.pid)); pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera);
  const b = pickRay.ray.origin.clone().addScaledVector(pickRay.ray.direction, a.distanceTo(camera.position) * .92), mid = a.clone().lerp(b, .5); mid.y -= .03 * U(S.mode);
  const geo = new T.TubeGeometry(new T.QuadraticBezierCurve3(a, mid, b), 16, LINKS[S.cable.link].r * 2.5 * U(S.mode), 6, false);
  if (!tempCable) { tempCable = new T.Mesh(geo, new T.MeshStandardMaterial({ color: LINKS[S.cable.link].col, roughness: .5, emissive: LINKS[S.cable.link].col, emissiveIntensity: .3 })); scene.add(tempCable); }
  else { tempCable.geometry.dispose(); tempCable.geometry = geo; tempCable.material.color.setHex(LINKS[S.cable.link].col); tempCable.material.emissive.setHex(LINKS[S.cable.link].col); }
}
function flush() {
  if (!dirty.size) return;
  for (const d of dirty) {
    if (d.startsWith('mach_')) { const m = machines[d.slice(5)]; if (m) m.disp.userData.redraw(); }
    else if (d === 'bins') { for (const k in bins) { bins[k].tag.userData.redraw(); const [mk, gi] = k.split(':'); if (gi === '2') bins[k].ing.children.forEach((c, i) => { c.visible = i < stockLeft(mk, 2); }); } }
    else if (d === 'range') rangeTablo.userData.redraw(); else if (d === 'ship') shipTablo.userData.redraw();
    else if (d === 'pass') { passBoard.userData.redraw(); passportsHtml(); }
    else if (d === 'course') { courseBoard.userData.redraw(); courseBoard2.userData.redraw(); courseHtml(); }
    else if (d === 'bench') { benchHtml(); if (S.mode || S.flags.bench_hand) { mfdDraw(); mechSync(); } }
    else if (d === 'cards') { for (const id in machines) machines[id].disp.userData.redraw(); }
    else if (d === 'goal' && !TEST) { $('goal').textContent = goal(); keysHtml(); }
  }
  dirty.clear();
}
function showFocus() {
  if (TEST) return; const el = $('focus');
  if (!focusId) { el.className = 'focus'; return; }
  const [n, a] = describe(focusId); el.innerHTML = `<b>${n}</b>${a ? `<span>${a}</span>` : ''}`; el.className = 'focus show' + (S.mode ? ' bench' : '');
}
// effects own their geometry and material (the sprite texture is shared and stays): free them, or the GPU keeps them
function fxDispose(o) { scene.remove(o); if (o.userData.shared) return; if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) o.material.dispose(); }
function keysHtml() {
  if (TEST) return; const el = $('keys'); if (!el) return; if (el.classList.contains('hide')) { el.innerHTML = ''; return; }
  el.innerHTML = S.mode
    ? '<b>Верстак</b><span>Мышь: курсор руки · <kbd>ПКМ</kbd> обзор головой и обратно</span><span><kbd>ЛКМ</kbd> взять, вставить, затянуть (держать)</span><span><kbd>ПКМ</kbd> на винте: выкрутить (держать)</span><span>Колесо: ближе к точке под курсором · <kbd>C</kbd> вернуть взгляд</span><span><kbd>A</kbd><kbd>D</kbd> повернуть тиски · <kbd>V</kbd> разнос · <kbd>E</kbd> снять · <kbd>Q</kbd> выйти</span>'
    : '<b>Мастерская</b><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> идти · <kbd>Shift</kbd> быстрее</span><span><kbd>ЛКМ</kbd> действие, выстрел · <kbd>ПКМ</kbd> или <kbd>Z</kbd> прицел</span><span><kbd>Q</kbd> положить верхний предмет · <kbd>R</kbd> перезарядка · <kbd>Tab</kbd> курсор руки</span><span><kbd>P</kbd> картинка в картинке · <kbd>J</kbd> паспорта и журнал · <kbd>K</kbd> скрыть подсказку</span>';
}

// ---------- the mouse, from the tactile slice ----------
// Locked (the default): the mouse turns the view and a dot is the crosshair; a click acts on what is under the dot.
// At the bench the head turns around the eye within a reach (55° to the sides, 20° up, 26° down); past the reach the
// body steps around the vise. Tab (or holding the right button) gives a hand cursor that stays inside the screen; resting
// it at an edge turns the view slowly. Z held looks closer, toward the cursor; the wheel with Z changes how much.
const WORK = { on: false, rmb: false }, AIM = { x: 0, y: 0 }, ZH = { held: false, lv: 3, ty: null, said: false }, HEAD = { yaw: .95, up: .35, down: .45 };
const workMode = () => locked && (WORK.on || WORK.rmb);
// the crosshair sits where the weapon is framed: the middle of the free zone between the panels, not of the window
function aimPoint() {
  if (S.mode && BV.fit && BV.fit.z) { const z = BV.fit.z; AIM.x = (z.x0 + z.x1) / z.W - 1; AIM.y = 1 - (z.y0 + z.y1) / z.H; } else { AIM.x = 0; AIM.y = 0; }
}
// the bench lens is narrower (34° against 62°), so the head turns slower per pixel: the dot crosses the screen as fast as when walking
const benchK = () => .0022 * (benchFov() / 62) / (BV.zk || 1);
function benchLook(dx, dy) {
  const k = benchK(); let hy = BV.hy - dx * k, hp = BV.hp - dy * k;
  const oy = hy - clamp(hy, -HEAD.yaw, HEAD.yaw), op = hp - clamp(hp, -HEAD.down, HEAD.up); BV.hy = hy - oy; BV.hp = hp - op;
  if (oy) { BV.yaw += oy; BV.yawT = undefined; BV.yawUser = true; }
  if (op) { BV.pitch = clamp(BV.pitch - op, -.2, 1.45); BV.pitch0 = undefined; BV.yawUser = true; }
}
function walkLook(dx, dy) { const k = .0022 / (S.scope ? 3 : 1) / (1 + handKg() / 25); P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.35, 1.35); }
function cursorBy(dx, dy) { const r = canvas.getBoundingClientRect(); mouse.x = clamp(mouse.x + dx / (r.width / 2), -.98, .98); mouse.y = clamp(mouse.y - dy / (r.height / 2), -.98, .98); }
function setWork(on) {
  WORK.on = on; if (on || WORK.rmb) { mouse.x = AIM.x; mouse.y = AIM.y; }
  if (!TEST) $('stage').classList.toggle('work', workMode());
}
// the wheel at the bench narrows the view toward what is under the cursor, the way a map zooms to the pointer: the head
// turns by the share of the angle that keeps that point under the cursor, 1× to 5×
function wheelZoom(r) {
  const z0 = BV.zw || 1, z1 = clamp(z0 * r, 1, 5); if (z1 === z0) return; BV.zw = z1;
  if (workMode()) { pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); const d = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    pickRay.setFromCamera(new T.Vector2(AIM.x, AIM.y), camera); const c = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    const ty = Math.atan2(-d.x, -d.z) - Math.atan2(-c.x, -c.z), tp = Math.asin(clamp(d.y, -1, 1)) - Math.asin(clamp(c.y, -1, 1)), f = 1 - z0 / z1, k = benchK(); benchLook(-ty * f / k, -tp * f / k); }
  if (!S._wheelSaid) { S._wheelSaid = true; say('Колесо: ближе к точке под курсором и обратно. C — вернуть взгляд.'); }
}
function zoomStart() {
  if (!S.mode || ZH.held) return; ZH.held = true; ZH.ty = null;
  if (workMode() && Math.hypot(mouse.x - AIM.x, mouse.y - AIM.y) > .02) {
    // turn the head to the point under the cursor while the view narrows; the cursor rides back to the crosshair
    pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); const d = pickRay.ray.direction.clone().transformDirection(camera.matrixWorldInverse);
    ZH.ty = Math.atan2(-d.x, -d.z); ZH.tp = Math.asin(clamp(d.y, -1, 1)); ZH.done = 0;
  }
  if (!ZH.said) { ZH.said = true; say('Z: смотреть ближе. Колесо при зажатой Z: сильнее или слабее.'); }
}
function aimTick(dt) {
  if (TEST) return;
  aimPoint(); const wk = workMode();
  if (locked && !wk) { mouse.x = AIM.x; mouse.y = AIM.y; }
  if (S.mode) {
    const want = ZH.held ? ZH.lv : (BV.zw || 1); BV.zk += (want - BV.zk) * (1 - Math.exp(-dt * 9)); if (Math.abs(BV.zk - want) < .002) BV.zk = want;
    if (ZH.held && ZH.ty !== null) {
      const e = 1 - Math.exp(-dt * 10), a = ZH.ty * e, b = ZH.tp * e; ZH.ty -= a; ZH.tp -= b; const k = benchK(); benchLook(-a / k, -b / k);
      mouse.x += (AIM.x - mouse.x) * e; mouse.y += (AIM.y - mouse.y) * e; if (Math.abs(ZH.ty) < .002 && Math.abs(ZH.tp) < .002) ZH.ty = null;
    }
  } else if (BV.zk !== 1) BV.zk = 1;
  // the hand cursor resting at an edge turns the view slowly, faster the deeper it sits
  if (wk && !S.mode && !(ZH.held && ZH.ty !== null)) {
    const ex = Math.abs(mouse.x) > .88 ? Math.sign(mouse.x) * (Math.abs(mouse.x) - .88) / .1 : 0, ey = Math.abs(mouse.y) > .85 ? Math.sign(mouse.y) * (Math.abs(mouse.y) - .85) / .13 : 0;
    if (ex || ey) { if (S.mode) { const k = benchK(); benchLook(ex * .8 * dt / k, -ey * .5 * dt / k); } else { P.yaw -= ex * .9 * dt; P.pitch = clamp(P.pitch + ey * .6 * dt, -1.35, 1.35); } }
  }
  const st = $('stage'), r = canvas.getBoundingClientRect(), px = v => ((v + 1) / 2 * r.width).toFixed(0) + 'px', py = v => ((1 - v) / 2 * r.height).toFixed(0) + 'px';
  const ax = px(AIM.x), ay = py(AIM.y), hx = px(mouse.x), hy = py(mouse.y), key = ax + ay + hx + hy;
  if (st._aim !== key) { st._aim = key; st.style.setProperty('--ax', ax); st.style.setProperty('--ay', ay); st.style.setProperty('--hx', locked || S.mode ? hx : ax); st.style.setProperty('--hy', locked || S.mode ? hy : ay); }
}
// the panels are in the window, not in the world, so the hand cursor presses them too: what is under it gets the click
function domAt() {
  if (TEST || !workMode()) return null; const r = canvas.getBoundingClientRect();
  const el = document.elementFromPoint(r.left + (mouse.x + 1) / 2 * r.width, r.top + (1 - mouse.y) / 2 * r.height);
  return el && el !== canvas && $('stage').contains(el) ? el : null;
}
function domClick() {
  const el = domAt(); if (!el) return false;
  const sel = el.closest('select'); if (sel) { sel.selectedIndex = (sel.selectedIndex + 1) % sel.options.length; sel.dispatchEvent(new Event('change', { bubbles: true })); return true; }
  const lab = el.closest('label'), inp = el.closest('input') || (lab && lab.querySelector('input'));
  if (inp) { inp.click(); return true; }
  const b = el.closest('button,[data-chain],.keys'); if (b) { b.click(); return true; }
  return !!el.closest('.bench,.course,.mpanel,.ledger,.keys,.tools,.pip');
}
function domHover() {
  const el = domAt(), row = el ? el.closest('.ch[data-chain]') : null;
  if (row !== HI.row) { hoverChain(row ? row.dataset.chain : null); HI.row = row; }
}
// a touch shows in the same frame as it sounds: the crosshair or the hand cursor pulses
function tap() { if (TEST) return; duck(); const st = $('stage'); st.classList.remove('tap'); void st.offsetWidth; st.classList.add('tap'); }

// ---------- input ----------
if (!TEST) {
  const stage = $('stage'), start = $('start');
  let started = false, rmb = false, rmbMoved = 0, lockFailed = false, lastX = 0, lastY = 0;
  const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  window.addEventListener('resize', resize); resize();
  $('keys').addEventListener('click', e => { e.stopPropagation(); $('keys').classList.toggle('hide'); keysHtml(); });
  // raw mouse where the browser offers it (no OS acceleration), plain lock otherwise; give up only if it never worked
  let everLocked = false, lockLost = 0;
  const lockFail = () => { if (!everLocked) { lockFailed = true; stage.classList.add('free'); } };
  const tryLock = () => {
    if (lockFailed || !canvas.requestPointerLock || S.panel || ledgerOpen() || locked) return;
    const plain = () => { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(lockFail); } catch (e) { lockFail(); } };
    try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(e => { if (e && e.name === 'NotSupportedError') plain(); else lockFail(); }); } catch (e) { plain(); }
  };
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; WORK.on = !!S.mode; WORK.rmb = false; ZH.held = false; if (locked) everLocked = true; else lockLost = performance.now(); stage.classList.toggle('work', workMode()); stage.classList.toggle('locked', locked); if (!locked) { release(); S.scope = false; Object.keys(keys).forEach(k => keys[k] = false); } });
  document.addEventListener('pointerlockerror', lockFail); relock = tryLock;
  $('go').addEventListener('click', e => { e.stopPropagation(); { const r = document.querySelector && document.querySelector('#track input:checked'); if (r && r.value !== S.course.track) { S.course.track = r.value; LESSONS = TRACKS[r.value]; } } audioInit(); started = true; start.classList.add('gone'); if (stage.scrollIntoView) stage.scrollIntoView({ block: 'nearest' }); tryLock(); mark('goal', 'bins', 'range', 'ship', 'pass', 'course', 'cards'); say(`Урок 1: ${LESSONS[0].title}. Слева от входа — материал, за ним станки. Карточка курса справа подскажет каждый шаг.`); });
  const setMouse = e => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) / r.width * 2 - 1; mouse.y = -(e.clientY - r.top) / r.height * 2 + 1; };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('mousedown', e => {
    if (!started) return; if (heroOn() && (e.code === 'Escape' || e.code === 'Space' || e.code === 'KeyE')) { heroEnd(); e.preventDefault(); return; } audioInit(); if (!locked) setMouse(e);
    if (S.panel) return;
    if (e.button === 2) {
      if (S.mode) { const id = pick(); if (id && id.startsWith('screw:')) return benchPress(id, e.shiftKey, -1); }
      if (locked && !S.mode && handWeapon() && handWeapon().w.parts.optic) { S.scope = true; return; }
      // v4 (Alex): at the bench the right button switches between the free cursor and turning the head, one press each way
      if (locked && S.mode) { setWork(!WORK.on); if (!WORK.on) say('Обзор головой: мышь поворачивает взгляд. ПКМ — снова курсор.'); return; }
      if (locked) { WORK.rmb = true; if (!WORK.on) { mouse.x = AIM.x; mouse.y = AIM.y; } stage.classList.add('work'); return; }
      rmb = true; rmbMoved = 0; lastX = e.clientX; lastY = e.clientY; return;
    }
    if (e.button !== 0) return;
    // the first click takes the mouse for the view (at the bench too); it does not press anything
    if (!locked && !lockFailed) { tryLock(); return; }
    if (workMode() && domClick()) { tap(); return; }
    tap();
    press(S.mode ? pick() : locked || (handWeapon() && inBooth()) ? focusId : pick(), e.shiftKey);
  });
  window.addEventListener('mouseup', e => { if (e.button === 2) { rmb = false; if (WORK.rmb) { WORK.rmb = false; if (!WORK.on) mouse.x = AIM.x, mouse.y = AIM.y; stage.classList.toggle('work', workMode()); } if (S.scope && locked) S.scope = false; if (S.hold) release(); } if (e.button === 0) release(); });
  window.addEventListener('mousemove', e => {
    if (locked) { const dx = clamp(e.movementX, -300, 300), dy = clamp(e.movementY, -300, 300); if (workMode()) { cursorBy(dx, dy); domHover(); } else if (S.mode) benchLook(dx, dy); else walkLook(dx, dy); return; }
    setMouse(e);
    if (rmb) {
      const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; rmbMoved += Math.abs(dx) + Math.abs(dy);
      if (S.mode) { BV.yaw -= dx * .006; BV.yawT = undefined; BV.yawUser = true; BV.pitch0 = undefined; BV.pitch = clamp(BV.pitch + dy * .005, -.2, 1.45); }
      else { P.yaw -= dx * .004; P.pitch = clamp(P.pitch - dy * .004, -1.35, 1.35); }
    }
  });
  // The wheel never scrolls the page while playing: a panel scrolls itself until its end, then the wheel stops at the stage.
  // On the bench it moves the camera closer, in the shop it switches the scope on a weapon with an optic.
  stage.addEventListener('wheel', e => {
    if (!started) return;
    const box = e.target && e.target.closest ? e.target.closest('.course,.bench,.mpanel,.ledger') : null;
    if (box && box.scrollHeight > box.clientHeight + 1 && (e.deltaY < 0 ? box.scrollTop > 0 : box.scrollTop + box.clientHeight < box.scrollHeight - 1)) return;
    e.preventDefault();
    if (box || S.panel) return;
    if (!S.mode) { const hw = handWeapon(); if (hw && hw.w.parts.optic) S.scope = e.deltaY < 0; return; }
    if (ZH.held) { ZH.lv = clamp(ZH.lv * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 1.5, 6); return; }
    if (S.mode === 'hand') return wheelZoom(e.deltaY < 0 ? 1.18 : 1 / 1.18);
    BV.zoom = clamp(BV.zoom * (e.deltaY > 0 ? 1.1 : .9), .3, 3);
  }, { passive: false });
  window.addEventListener('keydown', e => {
    if (!started) return; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyJ' && !e.repeat) { toggleLedger(); return; }
    if (ledgerOpen() && e.code === 'Escape') { toggleLedger(false); return; }
    if (S.panel) { if (e.code === 'Escape') hideMachinePanel(); return; }
    if (S.mode) {
      if (e.repeat) return;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') swivel(1); if (e.code === 'KeyD' || e.code === 'ArrowRight') swivel(-1);
      if (e.code === 'KeyW' || e.code === 'ArrowUp') BV.pitch = clamp(BV.pitch + .15, -.2, 1.45); if (e.code === 'KeyS' || e.code === 'ArrowDown') BV.pitch = clamp(BV.pitch - .15, -.2, 1.45);
      // Tab: the hand cursor on and off (or takes the mouse back after Esc). Q leaves the bench; Esc too, unless that
      // same Esc only gave the mouse back to the browser
      if (e.code === 'Tab') { if (locked) setWork(!WORK.on); else tryLock(); }
      if (e.code === 'KeyQ' || (e.code === 'Escape' && !locked && performance.now() - lockLost > 400)) exitBench();
      if (e.code === 'KeyZ') zoomStart();
      if (e.code === 'KeyC') { BV.zw = 1; BV.hy = 0; BV.hp = 0; BV.yawUser = false; BV.pitch0 = undefined; pickYaw(false); }
      if (e.code === 'KeyE' || e.code === 'Space') takeOff();
      if (e.code === 'KeyX') quickStrip();
      if (e.code === 'KeyH') showExample(!S.example);
      if (e.code === 'KeyV') toggleExplode();
      if (e.code === 'KeyP') togglePip();
      if (e.code === 'KeyK' || e.key === '?') { $('keys').classList.toggle('hide'); keysHtml(); }
      return;
    }
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyQ') returnHand();
    if (e.code === 'Tab' && locked) setWork(!WORK.on);
    if (e.code === 'KeyR') reload();
    if (e.code === 'KeyZ') S.scope = !S.scope && !!(handWeapon() && handWeapon().w.parts.optic);
    if (e.code === 'KeyP') togglePip();
    if (e.code === 'KeyH') { S.example = !S.example; say(S.example ? 'Пример покажется на гнёздах, когда подойдёшь к верстаку.' : 'Пример скрыт.'); }
    if (e.code === 'KeyK' || e.key === '?') { $('keys').classList.toggle('hide'); keysHtml(); }
    if (e.code === 'KeyF' && !locked) press(pick(), e.shiftKey);
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyZ') { ZH.held = false; ZH.ty = null; } if (e.code === 'KeyF') release(); });
  window.addEventListener('blur', () => { Object.keys(keys).forEach(k => keys[k] = false); release(); });
  // passports and the shop journal live in the game now (J), the docs are a separate page
  $('ledgerBtn').addEventListener('click', e => { e.stopPropagation(); toggleLedger(); });
  $('tierBtn').addEventListener('click', e => { e.stopPropagation(); setTier(BENCH.tier === 'center' ? 'frontier' : 'center'); });
  $('ledgerX').addEventListener('click', e => { e.stopPropagation(); toggleLedger(false); });
  $('all').addEventListener('change', e => { S.allOpen = e.target.checked; mark('course', 'cards', 'goal'); say(S.allOpen ? 'Всё открыто: станки, модули, стапель. Курс идёт дальше, но не держит.' : 'Детали снова открываются по курсу.'); });
  $('nopip').addEventListener('change', e => { S.pip = !e.target.checked; pipShown = 'x'; });
  $('bench').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.b; if (k === 'off') takeOff(); if (k === 'strip') quickStrip(); if (k === 'model') stripModel(); if (k === 'ex') showExample(!S.example); if (k === 'xp') toggleExplode(); if (k === 'exit') exitBench(); });
  $('bench').addEventListener('mouseover', e => { const r = e.target.closest('.ch[data-chain]'); hoverChain(r ? r.dataset.chain : null); HI.row = r; });
  $('bench').addEventListener('mouseleave', () => { hoverChain(null); HI.row = null; });
  $('bench').addEventListener('change', e => { const k = e.target.dataset.l; if (!k) return; setLogic(k, k === 'auto' ? e.target.checked : +e.target.value); });
  $('course').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.c; if (k === 'min') { S.courseMin = !S.courseMin; courseHtml(); } if (k === 'ex') { if (S.mode) showExample(!S.example); else { S.example = !S.example; courseHtml(); } } if (k === 'skip') skipLesson(); if (k && k.startsWith('track:')) { setTrack(k.slice(6)); courseHtml(); } });
  $('mpanel').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !S.panel) return; const pn = S.panel, sc = MACHINES[pn.mid].scale;
    if (b.dataset.t) { pn.type = b.dataset.t; pn.p = defaultParams(pn.type, sc); sfx('detent'); showMachinePanel(); }
    if (b.dataset.o) { const [k, v] = b.dataset.o.split(':'); pn.p[k] = +v; sfx('detent'); showMachinePanel(); }
    if (b.dataset.go) runMachine(pn.mid, pn.type, pn.p);
    if (b.dataset.x) hideMachinePanel();
  });
  $('mpanel').addEventListener('input', e => { const k = e.target.dataset.r; if (!k || !S.panel) return; S.panel.p[k] = +e.target.value; sfx('tick', .3 + e.target.value / e.target.max * .6); mpanelPreview(); });
}
let ledgerShown = false;
function ledgerOpen() { return ledgerShown; }
function toggleLedger(on) {
  ledgerShown = on === undefined ? !ledgerShown : !!on; if (TEST) return;
  $('ledger').classList.toggle('show', ledgerShown); $('ledgerBtn').classList.toggle('on', ledgerShown);
  if (ledgerShown) { passportsHtml(); if (document.pointerLockElement) document.exitPointerLock(); }
}
function togglePip() { S.pip = !S.pip; pipShown = 'x'; if (!TEST) $('nopip').checked = !S.pip; say(S.pip ? 'Картинка в картинке включена.' : 'Картинка в картинке выключена.'); }
// showExample from the course card outside the bench applies when the bench opens
const _enterBench = enterBench;
// with no pointer lock, aim through the cursor
function fwdFree() { if (locked || TEST || S.mode) return fwd(); pickRay.setFromCamera(new T.Vector2(mouse.x, mouse.y), camera); return pickRay.ray.direction.clone(); }

// ---------- boot ----------
camera.position.set(P.x, 1.66, P.z);
scene.updateMatrixWorld(true);
boards.forEach(b => b.userData.redraw());
batchStatics();
mark('goal', 'pass', 'course');
let last = 0;
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; update(dt);
  if (S.mode && S.example && !ghostG) showExample(true);
  if (heroOn()) renderer.render(heroScene, heroCam); else { renderer.render(scene, camera); renderPips(); } drawCallout(); requestAnimationFrame(frame);
}
if (!TEST) { $('loading').remove(); requestAnimationFrame(frame); }

// ---------- test hooks (node, no renderer) ----------
window.__SLICE = {
  toggleExplode, setTrack, TRACKS, BAY, onStand, bayMount, bayBack, benchMed, lessonNow: () => lesson(), LOOK, S, P: P, CRB, SHIP_STANDING, shipStandAct, osbPress, revertBuild, REV, MFD, mfdRegion, passportMeta, passportsHtml, setTier, selectSocket, rackGap: () => rackGap(), rackGhostNow: () => rackGhostFor, rackLit: () => BENCH.rows.filter(r => r.strip.material === ROW_LIT).map(r => r.role), drawerAct, rackHover, rowsFor, camera, scene, pick, STRIP, stripModel, MODELS, ARMS, armsReport, armTake, armRelease, BENCH, STANDING, standAct, layoutTray, benchFramePts, roleOf, focus: () => focusId, mouse, machines, crane, LESSONS, act, press, release, update, goal, describe, inBooth, returnHand, compute, lesson, lessonStep, predictLine, stepOk, firstOpen,
  takeBin, takeShelf, takeHeavyStd, runMachine, openMachine, takeMachinePart, benchAct, bufferAct, enterBench, exitBench, benchClickTray, installTo, benchClickPart,
  portClick, cableClick, setLogic, takeOff, quickStrip, trigDown, trigUp, reload, proofAct, proofFire, stampAct, pultAct, rackAct, scrapAct, showExample, swivel, skipLesson, ledgerOpen, toggleLedger,
  tick(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) update(step); },
  // hold the driver on a screw for sec seconds, then let go (dir -1 unscrews)
  torque(uid, i, sec, dir = 1) { screwPress(uid, i, dir, false); for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); if (S.hold) release(); },
  aim(x, y, z) { const dx = x - P.x, dy = y - 1.66, dz = z - P.z; P.yaw = Math.atan2(-dx, -dz); P.pitch = Math.atan2(dy, Math.hypot(dx, dz)); update(0); },
  go(x, z) { P.x = x; P.z = z; update(0); },
  fwdFree, walkFree: free, keysDown: keys, BV, TABLE, tableShape, tableObstacles, tableHit, obbHit, obbOf, BATCH, portGlow, rebuildCables, hoverChain: k => { hoverChain(k); HI.row = k && typeof document !== 'undefined' ? document.querySelector(`.ch[data-chain="${k}"]`) : null; }, HI, holdFor, heroTarget: () => HERO.obj, heroCam, heroEnd, HERO, weaponBox, freeZone, freeZones, weaponPts, fitPoints, camDir, explodeReport, proofLook,
  // the operator's place behind the blast shield, looking through the slit at the chamber door
  standAtDesk() { const dx = PC.x - PCD.x, dz = (PC.z - .62) - PCD.z, l = Math.hypot(dx, dz); P.x = PCD.x - dx / l * 1.15; P.z = PCD.z - dz / l * 1.15; P.yaw = Math.atan2(-dx, -dz); P.pitch = -.2; update(0); },
};
}
