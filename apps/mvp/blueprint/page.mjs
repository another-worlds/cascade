// The page of the experiment «мир из чертежа»: one hangar built from one
// drawing. The same modules give Blender the solids, the floor its paint and
// this page the drawing that opens over the picture.
//
// Address: ?view=<name> · ?eye=x,y,z&yaw=&pitch= (degrees) · ?draw=0|1|2 (off,
// over the picture, the sheet) · ?set=eye (the places set by eye) · ?marks=0 · ?cut=3.4 · ?t=12 (time stands) · ?ui=0
import * as THREE from 'three';
import {loadModels} from '../src/models.mjs';
import {loadKits} from '../src/kit.mjs';
import {buildShip} from '../src/ship.mjs';
import {loadPeople, makePeople} from '../src/people.mjs';
import {patchAir, markAdditive, airUniform, HAZE_GLSL} from '../src/game/haze.mjs';
import {createShadows} from '../src/game/shadows.mjs';
import {createLightPool} from '../src/game/lights.mjs';
import {createAir} from '../src/game/air.mjs';
import {N} from './norms.mjs';
import {solve, drawing, cost, BY_EYE, HALL, STEP, LETTERS, SHIP} from './hangar.mjs';
import {buildHall, frameOf} from './hall.mjs';
import {loadBaked, buildBaked} from './bkit.mjs';
import {createSheet, patchLast} from './sheet.mjs';
import {createPanel} from './panel.mjs';
import {createOutside} from './outside.mjs';
import {WORLDS} from './yard-model.mjs';
import binUrl from './bp_hall_parts.bin';
import webpUrl from './bp_hall_light.webp';
import head from './bp_hall_parts.json';
import binEye from './bp_eye_parts.bin';
import webpEye from './bp_eye_light.webp';
import headEye from './bp_eye_parts.json';

const Q = new URLSearchParams(location.search), rad = Math.PI / 180;
const SUN = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
const note = Q.has('perf') ? (s) => console.log(`perf: ${s} ${(performance.now() / 1000).toFixed(2)} s`) : () => {};
note('script starts');

const EYE = Q.get('set') === 'eye', found = solve(), plan = EYE ? {...found, ...cost(BY_EYE), at: BY_EYE} : found, D = drawing(plan.at), S = buildHall(D);
const shopAt = frameOf(S, plan.at.repair);
note('drawing solved');

// ---------- the renderer: as the game's (src/game/view.mjs) ----------

const DEPTH = document.createElement('canvas').getContext('webgl2')?.getExtension('EXT_clip_control') ? {reversedDepthBuffer: true} : {logarithmicDepthBuffer: true};
const renderer = new THREE.WebGLRenderer({antialias: false, ...DEPTH, preserveDrawingBuffer: Q.has('t')});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const camera = new THREE.PerspectiveCamera(Number(Q.get('fov') ?? 68), 16 / 9, 0.05, 1e12);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0, 0, 0);
scene.fog = new THREE.FogExp2(0x000000, 0);
patchAir();
{ const A = airUniform.value; A.set([0, 1, 0, 0, SUN.x, SUN.y, SUN.z, 350, 0.150, 0.150, 0.160, 1 / 2400, 0.46, 0.29, 0.15, 25, 900, 0, 0, 0]); }

await Promise.all([loadModels(['ship']), loadKits(['cabin']), loadPeople()]);
const kit = await (EYE ? loadBaked(binEye, webpEye, headEye) : loadBaked(binUrl, webpUrl, head));
note('files loaded');

const world = new THREE.Group();       // stands at −eye: the camera stays at the origin, as in the game
scene.add(world);

const box = (a, b, at) => ({lo: new THREE.Vector3(...a), hi: new THREE.Vector3(...b), at: new THREE.Vector3(...at)});
const boxes = {hall: box([HALL.x0, 0, HALL.z0], [HALL.x1, HALL.h, HALL.z1], [-11, 3.2, 27])};
for (const [id, slot] of Object.entries(plan.at)) {
  const F = frameOf(S, slot), p = F.p(0, 0, 0), q = F.p(12, 4.2, 8), at = F.p(6, 1.7, 4.4);
  boxes[id] = box(p.map((v, i) => Math.min(v, q[i])), p.map((v, i) => Math.max(v, q[i])), at);
}
const hall = buildBaked(kit, world, {inks: S.inks, boxes});
note('hall built');

// Where the plan cuts the walls they are filled, as on any plan.
const CUT = 3.6, section = (() => {
  const p = [], idx = [];
  for (const o of S.ops) if (o[0] === 'box') { const [, a, b] = o, lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i])); if (lo[1] < CUT - 0.3 && hi[1] > CUT + 0.02 && Math.min(hi[0] - lo[0], hi[2] - lo[2]) > 0.05) { const n = p.length / 3; p.push(lo[0], 0, lo[2], lo[0], 0, hi[2], hi[0], 0, hi[2], hi[0], 0, lo[2]); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: 0x050505, fog: false})); m.visible = false; m.frustumCulled = false; m.userData.noCast = true; world.add(m);
  return m;
})();

// ---------- the sky and the ground outside ----------

const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, toneMapped: true, uniforms: {uSun: {value: SUN}, uAir: airUniform},
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; uniform vec3 uSun;
  ${HAZE_GLSL}
  void main() {
    vec3 d = normalize(vP); float h = max(d.y, 0.0), c = max(dot(d, uSun), 0.0);
    vec3 col = mix(vec3(0.42, 0.36, 0.33), vec3(0.07, 0.13, 0.26), pow(h, 0.42));
    col += vec3(1.0, 0.58, 0.26) * (0.16 * pow(c, 5.0) + 0.5 * pow(c, 40.0) + 14.0 * smoothstep(0.99988, 0.99996, c));
    vec4 a = airHaze(d * 9000.0);          // the same smog that hides the far city
    gl_FragColor = vec4(col * a.a + a.rgb, 1.0);
  }`}));
sky.renderOrder = -10; sky.frustumCulled = false; sky.userData.noCast = true;
scene.add(sky);
// Behind every wall and floor it is dark: a joint shows a shadow, not the sky.
const dark = (() => {
  const g = new THREE.BufferGeometry(), a = [-34, -0.05, -10], b = [34, 16, 37.2], P = (x, y, z) => [x ? b[0] : a[0], y ? b[1] : a[1], z ? b[2] : a[2]];
  const q = [[P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)], [P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)], [P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)], [P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)], [P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0)]];
  for (const s of [-1, 1]) q.push([[s * 12.2, -0.05, 37.2], [s * 34, -0.05, 37.2], [s * 34, 16, 37.2], [s * 12.2, 16, 37.2]]);
  q.push([[-34, 10.9, 37.2], [34, 10.9, 37.2], [34, 16, 37.2], [-34, 16, 37.2]]);
  g.setAttribute('position', new THREE.Float32BufferAttribute(q.flatMap(([p, r, s, t]) => [...p, ...r, ...s, ...p, ...s, ...t]), 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: 0x020202, side: THREE.DoubleSide, fog: false})); m.userData.noCast = true; m.frustumCulled = false; world.add(m);
  return m;
})();

// ---------- light: the evening sun of the game's city ----------

const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.74, 0.48), 3.4);
sun.position.copy(SUN).multiplyScalar(1000);
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbcd0ea, 0x6a5a48, 0.35);
scene.add(hemi);
const shadows = createShadows({renderer, scene, sun, SUN: SUN.toArray()});
const lamps = createLightPool(scene);

// ---------- the ship and the people ----------

const ship = buildShip();
ship.group.position.set(SHIP.at[0], 3.5, SHIP.at[1]);
ship.group.rotation.y = Math.PI;
world.add(ship.group);
const shipState = {stair: 1, cargoDoor: 1, gear: 1, landingLights: 0, interiorLights: 1, thrust: {main: 0, vtol: 0}, cells: [true, false, true, false, false, true]};
ship.set(shipState);

const at = (F, t, d) => { const p = F.p(t, 0, d); return [p[0], p[2]]; };
const face = (dx, dz) => Math.atan2(-dx, -dz);
const F = Object.fromEntries(Object.entries(plan.at).map(([id, s]) => [id, frameOf(S, s)]));
const back = (f) => face(-f.n[0], -f.n[1]), front = (f) => face(f.n[0], f.n[1]);
const people = makePeople({
  stand: [
    [...at(F.repair, 5.5, 1.42), back(F.repair), 'work', 'mechanic'],
    [...at(F.repair, 9.6, 1.62), back(F.repair), 'tablet'],
    [...at(F.lift, 4.2, 9.2), front(F.lift), 'tablet', 'docker'],
    [...at(F.crew, 5.2, 5.2), front(F.crew), 'talk'], [...at(F.crew, 6.1, 5.9), back(F.crew), 'stand'],
    [1.7, 28.4, face(-1, 0.1), 'talk'], [0.55, 28.6, face(1, -0.1), 'folded'],
    [...at(F.store, 7.4, 3.4), back(F.store), 'stand', 'docker'],
    [-14.6, 50.6, face(0.3, 1), 'tablet', 'docker'], [-13.5, 51.2, face(-0.6, 1), 'folded'],
  ],
  walk: [
    {a: [-13.4, 9], b: [-13.4, 33], n: 1, v: 1.25}, {a: [-30, 45.8], b: [24, 45.8], n: 2, v: 1.3}, {a: [13.6, 31], b: [13.6, 7], n: 1, v: 1.35}, {a: at(F.store, 9, 9.6), b: at(F.repair, 3.2, 9.4), n: 1, v: 1.1, figure: 'mechanic'},
  ],
}, world, {y: 0, light: (x, y, z) => (z > 37.4 ? {c: [0.42, 0.42, 0.45], d: [0, 0.05, 0], sun: 1} : hall.light(x, y, z))});

lamps.adopt(scene);
shadows.apply(scene);
for (const r of hall.rooms) { r.mesh.castShadow = !!r.sun; r.mesh.receiveShadow = true; for (const q of [r.words, r.lines]) if (q) { q.castShadow = false; q.receiveShadow = true; } }
markAdditive(scene);

const air = createAir({renderer, camera, lamps});
const paper = patchLast(air);
const axes = [];
for (let i = 0; i <= 8; i++) { const x = HALL.x0 + i * STEP; axes.push({a: [x, 0.02, -9.6], b: [x, 0.02, HALL.z1 + 2.4], s: String(i + 1)}); }
for (let i = 0; i <= 6; i++) axes.push({a: [-33.8, 0.02, i * STEP], b: [33.8, 0.02, i * STEP], s: LETTERS[i]});
const sheet = createSheet(air, S.draw, {axes, norms: N});

// ---------- the port outside: counted from the day's cargo ----------

const flow = {boxes: Number(Q.get('boxes') ?? 100), world: Q.get('world') in WORLDS ? Q.get('world') : 'core'};
const port = createOutside({head, glow: {day: 6, day2: 2.2, warm: 2, window: 1.2, red: 4, cyan: 3, amber: 3}, cut: hall.cut, world, air, shadows});
note('people, air'); port.set(flow);
// A second ship of the same make waits on the next table.
const guest = buildShip(); guest.group.rotation.y = 0.0; guest.set({stair: 0, cargoDoor: 0, gear: 1, landingLights: 0, interiorLights: 1, thrust: {main: 0, vtol: 0}, cells: [true, true, true, true, true, true]});
const seat = () => { const p = port.now.P.pads[1]; guest.group.visible = !!p; if (p) guest.group.position.set(p[0], 3.5, p[1]); };
seat(); world.add(guest.group); shadows.apply(guest.group); lamps.adopt(guest.group);
note('port built');

function resize() {
  const lines = Number(Q.get('lines') ?? 1080);
  renderer.setPixelRatio(lines / innerHeight); renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); air.resize();
}
addEventListener('resize', resize); resize();

// ---------- where to stand ----------

const shopEye = (t, y, d, dt = 0, pitch = -8) => { const p = shopAt.p(t, y, d); return {eye: p, yaw: Math.atan2(shopAt.n[0], shopAt.n[1]) / rad + dt, pitch}; };
export const VIEWS = {
  bench: {...shopEye(7.55, 1.66, 3.7, 27, -11), name: 'Рабочее место'},
  shop: {...shopEye(6.2, 1.72, 8.8, 0, -5), name: 'Мастерская'},
  hand: {...shopEye(4.62, 1.66, 1.5, -34, -30), name: 'Верстак вблизи'},
  hangar: {eye: [-17.4, 1.72, 32.6], yaw: -40, pitch: 3, fov: 56, name: 'Ангар'},
  service: {eye: [-14.2, 1.72, 9.6], yaw: 226, pitch: 2, name: 'Обслуживание корабля'},
  above: {eye: [21.6, 9.2, 33.5], yaw: 42, pitch: -22, name: 'Сверху'},
  plan: {eye: [0, 178, 15.2], yaw: 0, pitch: -89.9, cut: 3.6, fov: 17, name: 'План ангара'},
  gate: {eye: [6.6, 1.75, 30.6], yaw: 171, pitch: 3, name: 'Из ангара в порт', port: true},
  apron: {eye: [-26.5, 1.75, 93], yaw: 187, pitch: 5, name: 'Порт с земли', port: true},
  tower: {eye: [-22, 31.7, 86.3], yaw: 186, pitch: -13, name: 'Порт с башни', port: true},
  general: {eye: [0, 1150, 150], yaw: 180, pitch: -89.9, fov: 17, name: 'Генплан порта', port: true},
};

// ---------- moving about ----------

const eye = new THREE.Vector3(), look = {yaw: 0, pitch: 0}, keys = new Set();
const FOV = camera.fov, lens = (v) => { camera.fov = v; camera.updateProjectionMatrix(); };
let cut = Q.has('cut') ? Number(Q.get('cut')) : 1e3, fly = null, view = null;
function go(name, soft = true) {
  const v = VIEWS[name]; if (!v) return;
  view = name; keys.clear();
  if (!soft) { eye.set(...v.eye); look.yaw = v.yaw * rad; look.pitch = v.pitch * rad; cut = v.cut ?? 1e3; lens(v.fov ?? FOV); fly = null; return; }
  let turn = v.yaw * rad - look.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  fly = {t: 0, from: eye.clone(), to: new THREE.Vector3(...v.eye), yaw: look.yaw, turn, pitch: look.pitch, tilt: v.pitch * rad - look.pitch, cut: v.cut ?? 1e3, was: cut, fov: camera.fov, lens: (v.fov ?? FOV) - camera.fov};
}
// What a person cannot walk through: the drawing's own boxes, and the ship.
const solid = [];
for (const o of S.ops) if (o[0] === 'box') { const [, a, b, m] = o, lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i])); if (hi[1] > 0.4 && lo[1] < 1.6 && !m.startsWith('mark_')) solid.push([lo[0], lo[2], hi[0], hi[2]]); }
solid.push([-2.4, 11, 2.4, 23]); for (const [x, z] of SHIP.gear) solid.push([x - 0.35, z - 0.45, x + 0.35, z + 0.45]);
function stop(x, z) {
  const list = z > 37.4 ? port.now.feet : solid;
  for (let n = 0; n < 3; n++) for (const b of list) {
    const px = Math.max(b[0], Math.min(b[2], x)), pz = Math.max(b[1], Math.min(b[3], z)), dx = x - px, dz = z - pz, r = Math.hypot(dx, dz), R = 0.26;
    if (r >= R) continue;
    if (r > 1e-6) { x = px + dx / r * R; z = pz + dz / r * R; }
    else { const m = [x - b[0], b[2] - x, z - b[1], b[3] - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = b[0] - R; else if (i === 1) x = b[2] + R; else if (i === 2) z = b[1] - R; else z = b[3] + R; }
  }
  return [x, z];
}
function move(dt) {
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / 1.5);
    const k = fly.t * fly.t * (3 - 2 * fly.t);
    eye.lerpVectors(fly.from, fly.to, k); look.yaw = fly.yaw + fly.turn * k; look.pitch = fly.pitch + fly.tilt * k; if (fly.lens) lens(fly.fov + fly.lens * k);
    if (fly.cut < 100 || fly.was < 100) cut = fly.cut < 100 ? Math.max(fly.cut, 15 - 14 * k) : Math.min(15, fly.was + 14 * k);
    if (fly.t >= 1) { cut = fly.cut; fly = null; }
    return;
  }
  const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), s = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  if (!f && !s) return;
  const v = (keys.has('ShiftLeft') ? 5 : 2.2) * dt / Math.hypot(f, s), c = Math.cos(look.yaw), n = Math.sin(look.yaw);
  let x = eye.x + (-n * f + c * s) * v, z = eye.z + (-c * f - n * s) * v;
  if (cut > 100) { [x, z] = stop(x, z); eye.y += (1.68 - eye.y) * Math.min(1, dt * 4); }
  eye.x = Math.max(-128, Math.min(128, x)); eye.z = Math.max(-9, Math.min(port.now.P.end + 50, z));
}
{
  let drag = null;
  const el = renderer.domElement;
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = 0.0032; look.yaw += (e.clientX - drag[0]) * k; look.pitch = Math.max(-1.56, Math.min(1.4, look.pitch + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY];
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });
}

// ---------- the drawing: off, over the picture, the sheet ----------

const draw = {want: Number(Q.get('draw') ?? 0), open: 0, full: 0};
let marks = Q.get('marks') !== '0';
const setMarks = (v) => { marks = v; for (const r of hall.rooms) for (const q of [r.words, r.lines]) if (q) q.visible = v; };
setMarks(marks);
const REACH = 900;
if (draw.want) { draw.open = REACH; draw.full = draw.want === 2 ? 1 : 0; }

const panel = createPanel({
  views: VIEWS, plan: found, game: {...cost(BY_EYE), at: BY_EYE}, eye: EYE, swap: () => { Q.set('set', EYE ? 'plan' : 'eye'); Q.set('view', panel.now.view ?? 'hangar'); Q.set('draw', draw.want); location.search = Q; }, count: S.count, inks: S.inks.length, draw: S.draw, norms: N,
  flow, worlds: WORLDS, chain: () => port.now.P.c, setFlow: (o) => { Object.assign(flow, o); port.set(flow); seat(); panel.calc(); },
  go: (n) => go(n), setDraw: (v) => { if (v && !draw.want) draw.open = 0; draw.want = v; panel.set({draw: v}); }, setMarks: (v) => { setMarks(v); panel.set({marks: v}); },
});
if (Q.get('ui') === '0') panel.root.style.display = 'none';
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^\d$/.test(e.key) ? Object.keys(VIEWS)[(Number(e.key) || 10) - 1] : null;
  if (n) { go(n); panel.set({view: n}); } else if (e.code === 'Minus') { go('general'); panel.set({view: 'general'}); } else if (e.code === 'KeyB') panel.act.draw((draw.want + 1) % 3); else if (e.code === 'KeyM') panel.act.marks(!marks);
  else { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

go(Q.get('view') ?? 'bench', false);
if (Q.has('eye')) eye.set(...Q.get('eye').split(',').map(Number));
if (Q.has('yaw')) look.yaw = Number(Q.get('yaw')) * rad;
if (Q.has('pitch')) look.pitch = Number(Q.get('pitch')) * rad;
if (Q.has('cut')) cut = Number(Q.get('cut'));
panel.set({view, draw: draw.want, marks});

// ---------- the pictures the rooms reflect ----------

function capture() {
  const pm = new THREE.PMREMGenerator(renderer), out = {};
  for (const key of [...hall.keys(), 'port']) {
    const b = key === 'port' ? {at: new THREE.Vector3(4, 7, 62)} : boxes[key], rt = new THREE.WebGLCubeRenderTarget(256, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
    rt.texture.colorSpace = THREE.LinearSRGBColorSpace; rt.isXRRenderTarget = true;
    const cam = new THREE.CubeCamera(0.05, 5000, rt);
    world.position.copy(b.at).negate(); world.updateMatrixWorld(true);
    lamps.update(); shadows.update(b.at.toArray(), 2, -1);
    cam.update(renderer, scene); shadows.after();
    out[key] = pm.fromCubemap(rt.texture).texture; rt.dispose();
  }
  for (const [k, t] of Object.entries(out)) hall.reflect(k, t);
  port.light(out.port); guest.cabin.material.envMap = out.port;
  scene.environment = out.hall; scene.environmentIntensity = 0.9;
  ship.cabin.material.envMap = out.hall;
  pm.dispose();
}

// ---------- the frame ----------

const quat = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), frame = {x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1]};
let hold = false, last = null, frames = 0, still = Q.has('t') ? Number(Q.get('t')) : null;
function place(t, dt) {
  camera.quaternion.setFromAxisAngle(ay, look.yaw).multiply(quat.setFromAxisAngle(ax, look.pitch)); camera.updateMatrixWorld();
  world.position.copy(eye).negate(); world.updateMatrixWorld(true);
  const e = eye.toArray(), room = hall.at(...e), inHall = !room || room.sun;
  people.update(t, e);
  for (const r of hall.rooms) { const u = [r.mesh].map((q) => q.material.userData.own.uKitEye.value); u.forEach((v) => v.copy(eye)); }
  lamps.update();
  const c = hall.light(e[0], 1.4, e[2])?.c ?? [0.2, 0.2, 0.2], out = eye.z > HALL.z1 + 1, up = cut < 100;
  const l = Math.max(0.03, 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]), g = Math.min(0.26, Math.max(0.05, l)) / l * 0.8;
  const want = {exposure: 1, bloom: 0.07, vignette: 0.2, contrast: 1.05, shade: [0.92, 0.98, 1.07], room: out || up ? [0, 0, 0, 0] : [c[0] * g, c[1] * g, c[2] * g, inHall ? 0.0032 : 0.002], lampAir: inHall ? 0.007 : 0.006, sun: inHall && !up ? 0.5 : 0};
  airUniform.value[3] = e[1]; airUniform.value[11] = e[1] > 300 ? 0 : 1 / 2400;
  air.gather({frame, eye: e, group: world}, want, {box: [[-32, 0, -8], [32, HALL.h, HALL.z1 + 0.6]], room: room?.name, beams: [], jets: []}, dt, t);
  hall.cut.value = cut; section.visible = up; dark.visible = !up;
  section.position.y = cut - 0.002; section.material.color.setRGB(...(draw.want === 2 ? [0.5, 0.75, 1] : [0.012, 0.013, 0.015]));
  sky.position.set(0, 0, 0);
  shadows.update(e, Math.min(e[1], 190), t);
}
function tick(now) {
  const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000), t = still ?? now / 1000;
  last = now;
  move(dt);
  const D2 = draw.want ? 1 : 0;
  if (draw.want) draw.open = Math.min(REACH, draw.open + dt * (3 + draw.open * 2.2)); else draw.open = Math.max(0, draw.open - dt * (6 + draw.open * 4));
  draw.full += ((draw.want === 2 ? 1 : 0) - draw.full) * (dt ? 1 - Math.exp(-dt * 5) : 1);
  place(t, dt);
  renderer.info.reset();
  paper.uBp.value.set(draw.open, draw.full * (draw.open > 0 ? 1 : 0), eye.y > 300 ? 33 : STEP, 0); paper.uBpEye.value.copy(eye);
  const wide = eye.z > 37.2 || eye.y > 300, high = eye.y > 300, both = !wide && eye.z > 18 && Math.cos(look.yaw) < -0.3; paper.uBpFar.value = high ? 9 : wide || both ? 3.5 : 1;
  hall.gloss.value = 1 - draw.full * 0.8;
  air.render(scene, {after: shadows.after});
  const on = D2 || draw.open > 0 ? 1 : 0;
  if (!wide) sheet.render(renderer, camera, eye.toArray(), draw.open, on, t, cut < 100 ? 1e4 : 40);
  if (wide || both) port.now.sheet.render(renderer, camera, eye.toArray(), draw.open, on, t, high ? 1e4 : 400);
  frames++;
  if (frames < 6) note(`frame ${frames}`);
  if (!hold) requestAnimationFrame(tick);
}
renderer.info.autoReset = false;
place(still ?? 0, 0);
capture();
note('reflections captured');
window.__bp = {tick, set hold(v) { hold = v; if (!v) requestAnimationFrame(tick); }, port, flow, eye, look, go, draw, setMarks, hall, S, plan, renderer, get frames() { return frames; }, info: () => ({calls: renderer.info.render.calls, tris: renderer.info.render.triangles, scale: hall.sheet.scale}), sheet: hall.sheet, scene, camera, set cut(v) { cut = v; }};
document.body.dataset.ready = '1'; if (still !== null) document.body.dataset.still = '1';
requestAnimationFrame(tick);
