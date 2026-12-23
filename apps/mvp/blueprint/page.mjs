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
import {drawing, cost, BY_EYE, HALL, STEP, LETTERS, SHIP} from './hangar.mjs';
import found from './plan.json';
import {buildHall, frameOf} from './hall.mjs';
import {loadBaked, buildBaked} from './bkit.mjs';
import {createSheet, patchLast} from './sheet.mjs';
import {createPanel} from './panel.mjs';
import {createOutside} from './outside.mjs';
import {createTown, MODELS, KITS, toCity, HALL_AT} from './town.mjs';
import {createBoard} from './city/board.mjs';
import {markShip} from './ship-marks.mjs';
import {createWalk} from './walk.mjs';
import {buildFacade} from './facade.mjs';
import {createState, STATES} from './ship-state.mjs';
import {CELLS} from './ship-plan.mjs';
import {loadCases, whole, dress} from '../src/cases.mjs';
import {WORLDS} from './yard-model.mjs';
import {cardOf, createQuality, setQuality, plainEnv} from './quality.mjs';
import binUrl from './bp_hall_parts.bin';
import webpUrl from './bp_hall_light.webp';
import head from './bp_hall_parts.json';
import binEye from './bp_eye_parts.bin';
import webpEye from './bp_eye_light.webp';
import headEye from './bp_eye_parts.json';

const Q = new URLSearchParams(location.search), rad = Math.PI / 180, still0 = Q.has('t') ? Number(Q.get('t')) : null;
const SUN = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
const note = Q.has('perf') ? (s) => console.log(`perf: ${s} ${(performance.now() / 1000).toFixed(2)} s`) : () => {};
note('script starts');
const wait = document.querySelector('.wait'), say = (t) => { wait.textContent = t; };

const EYE = Q.get('set') === 'eye', plan = EYE ? {...found, ...cost(BY_EYE), at: BY_EYE} : found, D = drawing(plan.at), S = buildHall(D);
const shopAt = frameOf(S, plan.at.repair);
note('drawing solved');

// ---------- the renderer: as the game's (src/game/view.mjs) ----------

const DEPTH = (() => { const gl = document.createElement('canvas').getContext('webgl2'), ok = !!gl?.getExtension('EXT_clip_control'); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return ok ? {reversedDepthBuffer: true} : {logarithmicDepthBuffer: true}; })();
const renderer = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance', ...DEPTH, preserveDrawingBuffer: Q.has('t')});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const card = cardOf(renderer);
// The browser may take the picture away when the card is overloaded: the page opens again, lighter.
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); document.body.dataset.lost = '1';
  say('Видеокарта сбросила картинку. Открываю сцену ещё раз, легче…');
  Q.set('step', Math.min(5, Number(Q.get('step') ?? (card.weak ? 2 : 0)) + 2)); setTimeout(() => { location.search = Q; }, 1500);
});
const camera = new THREE.PerspectiveCamera(Number(Q.get('fov') ?? 68), 16 / 9, 0.05, 1e12);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0, 0, 0);
scene.fog = new THREE.FogExp2(0x000000, 0);
patchAir();
{ const A = airUniform.value; A.set([0, 1, 0, 0, SUN.x, SUN.y, SUN.z, 350, 0.150, 0.150, 0.160, 1 / 2400, 0.46, 0.29, 0.15, 25, 900, 0, 0, 0]); }

// Outside the gate stands the game's own city; ?out=yard: the port counted from the day's cargo, on level ground.
const YARD = Q.get('out') === 'yard';
await Promise.all([loadModels(YARD ? ['ship'] : ['ship', ...MODELS]), loadKits(YARD ? ['cabin'] : ['cabin', ...KITS]), loadPeople(), loadCases()]);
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
const env0 = plainEnv(renderer);
scene.environment = env0; scene.environmentIntensity = 0.9;
const hall = buildBaked(kit, world, {inks: S.inks, boxes, env: env0, px: card.weak ? 3072 : 4096});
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
  vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);' + (DEPTH.reversedDepthBuffer ? ' gl_Position.z = 0.0;' : '') + ' }',      // on the far plane, so it is drawn last and only where nothing stands
  fragmentShader: `varying vec3 vP; uniform vec3 uSun;
  ${HAZE_GLSL}
  void main() {
    vec3 d = normalize(vP); float h = max(d.y, 0.0), c = max(dot(d, uSun), 0.0);
    vec3 col = mix(vec3(0.42, 0.36, 0.33), vec3(0.07, 0.13, 0.26), pow(h, 0.42));
    col += vec3(1.0, 0.58, 0.26) * (0.16 * pow(c, 5.0) + 0.5 * pow(c, 40.0) + 14.0 * smoothstep(0.99988, 0.99996, c));
    vec4 a = airHaze(d * 9000.0);          // the same smog that hides the far city
    gl_FragColor = vec4(col * a.a + a.rgb, 1.0);
  }`}));
sky.renderOrder = DEPTH.reversedDepthBuffer ? 5 : -10; sky.frustumCulled = false; sky.userData.noCast = true;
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
const lamps = createLightPool(scene, {points: 3, cones: 2, spots: 1});

// ---------- the ship and the people ----------

const ship = buildShip();
ship.group.position.set(SHIP.at[0], 3.5, SHIP.at[1]);
ship.group.rotation.y = Math.PI;
world.add(ship.group); ship.cabin.material.envMap = env0;
// Two boxes are aboard: the lamp of a cell burns only where a box stands.
const LOADED = [1, 4];
ship.set({stair: 1, cargoDoor: 1, bayDoor: 1, gear: 1, landingLights: 0, interiorLights: 1, thrust: {main: 0, vtol: 0}, cells: CELLS.map((_, i) => LOADED.includes(i))});
{ const m = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.5, metalness: 0.06})); for (const i of LOADED) { const q = new THREE.Mesh(whole(i === 1 ? 'crate' : 'sealed'), m), b = q.geometry.boundingBox; q.position.set(CELLS[i].x, -2.5 - b.min.y, CELLS[i].z); q.rotation.y = CELLS[i].x > 0 ? -Math.PI / 2 : Math.PI / 2; ship.group.add(q); } }
const skin = markShip(ship, {owner: Q.get('owner') ?? 'teal'});
const state = createState({world, ship});
state.set(Q.get('state') in STATES ? Q.get('state') : 'stand'); state.update(0, 0, true);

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
    ...(YARD ? [[-14.6, 50.6, face(0.3, 1), 'tablet', 'docker'], [-13.5, 51.2, face(-0.6, 1), 'folded']] : []),
  ],
  walk: [
    {a: [-13.4, 9], b: [-13.4, 33], n: 1, v: 1.25}, ...(YARD ? [{a: [-30, 45.8], b: [24, 45.8], n: 2, v: 1.3}] : []), {a: [13.6, 31], b: [13.6, 7], n: 1, v: 1.35}, {a: at(F.store, 9, 9.6), b: at(F.repair, 3.2, 9.4), n: 1, v: 1.1, figure: 'mechanic'},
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
note('people, air');
const port = YARD ? createOutside({head, glow: {day: 6, day2: 2.2, warm: 2, window: 1.2, red: 4, cyan: 3, amber: 3}, cut: hall.cut, world, air, shadows}) : null;
const town = YARD ? null : createTown({world, env: env0, weak: card.weak});
if (town) { const f = buildFacade({world: town.root, weak: card.weak}); f.position.set(...HALL_AT); }
if (port) { port.now.env = env0; port.set(flow); } else { shadows.apply(town.root); lamps.adopt(town.root); markAdditive(town.root); }
// A second ship of the same make waits on the next table.
const guest = buildShip(); guest.group.rotation.y = 0.0; guest.set({stair: 0, cargoDoor: 0, gear: 1, landingLights: 0, interiorLights: 1, thrust: {main: 0, vtol: 0}, cells: [true, true, true, true, true, true]});
const seat = () => { const p = port?.now.P.pads[1]; guest.group.visible = !!p; if (p) guest.group.position.set(p[0], 3.5, p[1]); };
seat(); world.add(guest.group); guest.cabin.material.envMap = env0; shadows.apply(guest.group); lamps.adopt(guest.group);
note('outside built');

const quality = createQuality({renderer, card, fixed: Q.has('lines') ? Number(Q.get('lines')) : null, start: Q.has('step') ? Number(Q.get('step')) : null, apply: () => { resize(); panel?.speed(); }});
let panel = null;
const resize = () => setQuality(quality.now(), {renderer, camera, air, shadows});
addEventListener('resize', resize); resize();

// ---------- where to stand ----------

const shopEye = (t, y, d, dt = 0, pitch = -8) => { const p = shopAt.p(t, y, d); return {eye: p, yaw: Math.atan2(shopAt.n[0], shopAt.n[1]) / rad + dt, pitch}; };
export const VIEWS = {
  bench: {...shopEye(7.55, 1.66, 3.7, 27, -11), name: 'Рабочее место', group: 'Ангар'},
  shop: {...shopEye(6.2, 1.72, 8.8, 0, -5), name: 'Мастерская', group: 'Ангар'},
  hand: {...shopEye(4.62, 1.66, 1.5, -34, -30), name: 'Верстак вблизи', group: 'Ангар'},
  hangar: {eye: [-17.4, 1.72, 32.6], yaw: -40, pitch: 3, fov: 56, name: 'Ангар', group: 'Ангар'},
  service: {eye: [-14.2, 1.72, 9.6], yaw: 226, pitch: 2, name: 'Обслуживание', group: 'Ангар'},
  above: {eye: [21.6, 9.2, 33.5], yaw: 42, pitch: -22, name: 'Сверху', group: 'Ангар'},
  plan: {eye: [0, 178, 15.2], yaw: 0, pitch: -89.9, cut: 3.6, fov: 17, name: 'План', group: 'Ангар'},
  side: {eye: [-11.4, 1.7, 21.4], yaw: -57, pitch: 11, fov: 60, name: 'Борт', group: 'Корабль'},
  podtop: {eye: [-7.9, 6.3, 23.4], yaw: -28, pitch: -27, fov: 60, name: 'Верх гондолы', group: 'Корабль'},
  nose: {eye: [3.3, 1.7, 33.2], yaw: 21, pitch: 5, fov: 56, name: 'Нос и трап', group: 'Корабль'},
  tail: {eye: [-3.4, 1.7, 1.6], yaw: 201, pitch: 9, name: 'Корма', group: 'Корабль'},
  hold: {eye: [0.2, 2.68, 9.5], yaw: 180, pitch: -15, fov: 74, name: 'Трюм', group: 'Корабль'},
  corridor: {eye: [0.1, 2.68, 24.4], yaw: 2, pitch: -13, fov: 74, name: 'Коридор', group: 'Корабль'},
  living: {eye: [-0.45, 4.98, 17.1], yaw: 199, pitch: -9, fov: 74, name: 'Каюта', group: 'Корабль'},
  ...(YARD ? {
  gate: {eye: [6.6, 1.75, 30.6], yaw: 171, pitch: 3, name: 'Из ангара в порт', port: true, group: 'Порт'},
  apron: {eye: [-26.5, 1.75, 93], yaw: 187, pitch: 5, name: 'Порт с земли', port: true, group: 'Порт'},
  tower: {eye: [-22, 31.7, 86.3], yaw: 186, pitch: -13, name: 'Порт с башни', port: true, group: 'Порт'},
  general: {eye: [0, 1150, 150], yaw: 180, pitch: -89.9, fov: 17, name: 'Генплан порта', port: true, group: 'Порт'},
  } : {
  gate: {eye: [6.6, 1.75, 30.6], yaw: 171, pitch: 3, name: 'Из ангара', city: true, group: 'Город'},
  front: {eye: [21, 3.4, 74], yaw: 28, pitch: 4, name: 'Ворота снаружи', city: true, group: 'Город'},
  cross: {eye: [244, 58.4, -450], yaw: 75, pitch: -9, name: 'Перекрёсток', city: true, group: 'Город'},
  trade: {eye: [225.4, 53.6, -447.5], yaw: 262, pitch: -5, name: 'Торговля у светофора', city: true, group: 'Город'},
  bridge: {eye: [160, 66, 388], yaw: -40, pitch: -12, name: 'Мост к порту', city: true, group: 'Город'},
  air: {eye: [-420, 420, 1060], yaw: -34, pitch: -20, name: 'Порт с воздуха', city: true, group: 'Город'},
  high: {eye: [-2600, 2600, 5200], yaw: -38, pitch: -28, name: 'Город с высоты', city: true, group: 'Город'},
  city: {eye: [3800, 28400, -62], yaw: 0, pitch: -89.9, fov: 48, name: 'Генплан', city: true, group: 'Город'},
  }),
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
// What a person cannot walk through, and what is a floor: the drawing's own boxes (walk.mjs).
const walk = createWalk({S, ship, more: LOADED.map((i) => ({lo: [-CELLS[i].x - 0.55, 1, 18 - CELLS[i].z - 0.55], hi: [-CELLS[i].x + 0.55, 2.2, 18 - CELLS[i].z + 0.55]}))});
function stop(x, z) {      // the port's own boxes, on level ground
  for (let n = 0; n < 3; n++) for (const b of port.now.feet) {
    const px = Math.max(b[0], Math.min(b[2], x)), pz = Math.max(b[1], Math.min(b[3], z)), dx = x - px, dz = z - pz, r = Math.hypot(dx, dz), R = 0.26;
    if (r < R && r > 1e-6) { x = px + dx / r * R; z = pz + dz / r * R; } else if (r < R) { const m = [x - b[0], b[2] - x, z - b[1], b[3] - z], i = m.indexOf(Math.min(...m)); if (i === 0) x = b[0] - R; else if (i === 1) x = b[2] + R; else if (i === 2) z = b[1] - R; else z = b[3] + R; }
  }
  return [x, z];
}
let told = null;           // the rule that has just worked on the person
const was = new THREE.Vector3();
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
  if (!f && !s) { if (cut > 100 && eye.y < 8 && eye.z < 37.4) { was.copy(eye); told = state.act(eye, was, dt); } return; }
  was.copy(eye);
  const v = (keys.has('ShiftLeft') ? 5 : 2.2) * dt / Math.hypot(f, s), c = Math.cos(look.yaw), n = Math.sin(look.yaw);
  const dx = (-n * f + c * s) * v, dz = (-c * f - n * s) * v;
  if (cut <= 100) { eye.x = Math.max(-40, Math.min(40, eye.x + dx)); eye.z = Math.max(-14, Math.min(50, eye.z + dz)); return; }
  if (port && eye.z > 37.4) { [eye.x, eye.z] = stop(eye.x + dx, eye.z + dz); eye.x = Math.max(-128, Math.min(128, eye.x)); eye.z = Math.min(port.now.P.end + 50, eye.z); eye.y += (1.68 - eye.y) * Math.min(1, dt * 4); told = null; return; }
  if (eye.y > 14 || eye.z > 60) { const k = Math.max(1, eye.y / 12); eye.x += dx * k; eye.z += dz * k; told = null; return; }      // over the city the eyes fly level
  walk.step(eye, dx, dz); eye.z = Math.max(-9, eye.z); if (!port) eye.z = Math.min(town.edge, eye.z);
  told = state.act(eye, was, dt); walk.settle(eye, dt);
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

const draw = {want: Number(Q.get('draw') ?? (Q.get('view') === 'city' ? 2 : 0)), open: 0, full: 0};
// The general plan is a drawing: its view opens with the drawing on, and gives it back when left.
let lent = !Q.has('draw') && draw.want > 0;
function visit(n) { go(n); panel.set({view: n}); const l = lent; if (n === 'city' && !draw.want) { panel.act.draw(2); lent = true; } else if (n !== 'city' && l) panel.act.draw(0); }
let marks = Q.get('marks') !== '0';
const setMarks = (v) => { marks = v; for (const r of hall.rooms) for (const q of [r.words, r.lines]) if (q) q.visible = v; skin.show(v); };
setMarks(marks);
const REACH = 900;
if (draw.want) { draw.open = REACH; draw.full = draw.want === 2 ? 1 : 0; }

if (town) { const o = {}; for (const k of ['hour', 'cargo', 'years', 'day']) if (Q.has(k)) o[k] = Number(Q.get(k)); for (const k of ['shifts', 'layer', 'good', 'event']) if (Q.has(k)) o[k] = Q.get(k); if (Q.has('closed')) o.closed = Q.get('closed') !== '0'; if (Object.keys(o).length) town.show.set(o); }
panel = createPanel({
  board: town && createBoard(town.show, {onLayer: (v) => { if (v === 'price') { visit('city'); if (draw.want !== 2) panel.act.draw(2); } }}),
  views: VIEWS, plan: found, game: {...cost(BY_EYE), at: BY_EYE}, eye: EYE, swap: () => { Q.set('set', EYE ? 'plan' : 'eye'); Q.set('view', panel.now.view ?? 'hangar'); Q.set('draw', draw.want); location.search = Q; }, count: S.count, inks: S.inks.length, draw: S.draw, norms: N,
  flow, worlds: WORLDS, chain: port && (() => port.now.P.c), setFlow: (o) => { Object.assign(flow, o); port.set(flow); seat(); panel.calc(); },
  speed: () => `Рисует ${card.name}, ${quality.now().lines} строк.${card.weak ? ' Это слабая карта. Если в ноутбуке есть вторая, быстрая: Параметры Windows → Система → Дисплей → Графика → добавить браузер → «Высокая производительность», потом перезапустить браузер.' : ''}`,
  states: STATES, state: state.now, setState: (s) => { state.set(s); }, go: (n) => visit(n), setDraw: (v) => { lent = false; if (v && !draw.want) draw.open = 0; draw.want = v; panel.set({draw: v}); }, setMarks: (v) => { setMarks(v); panel.set({marks: v}); },
});
if (Q.get('ui') === '0') { panel.root.style.display = 'none'; document.querySelector('.tip').style.display = 'none'; }
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const n = /^\d$/.test(e.key) ? Object.keys(VIEWS)[(Number(e.key) || 10) - 1] : null;
  if (n) visit(n); else if (e.code === 'Minus') visit(YARD ? 'general' : 'city'); else if (e.code === 'KeyB') panel.act.draw((draw.want + 1) % 3); else if (e.code === 'KeyM') panel.act.marks(!marks);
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

const pm = new THREE.PMREMGenerator(renderer), cube = new THREE.WebGLCubeRenderTarget(256, {type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
cube.texture.colorSpace = THREE.LinearSRGBColorSpace; cube.isXRRenderTarget = true;
const shots = [...hall.keys(), 'port'], light = (t) => { (port ?? town).light(t); guest.cabin.material.envMap = t; };
/** One room's picture; the page takes one every few frames, so nothing stands still. */
function capture(key) {
  const b = key === 'port' ? {at: new THREE.Vector3(4, 7, 62)} : boxes[key], cam = new THREE.CubeCamera(0.05, 5000, cube);
  world.position.copy(b.at).negate(); world.updateMatrixWorld(true);
  lamps.update(); shadows.update(b.at.toArray(), 2, -1);
  cam.update(renderer, scene); shadows.after();
  const t = pm.fromCubemap(cube.texture).texture;
  if (key !== 'port') hall.reflect(key, t);
  if (key === 'port') light(t);
  if (key === 'hall') { scene.environment = t; ship.cabin.material.envMap = t; }
}

// ---------- the frame ----------

const quat = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0), ay = new THREE.Vector3(0, 1, 0), frame = {x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1]};
/** What is written where the person looks, or what holds where the person stands: every mark is one thing with a rule. */
const ways = new THREE.Vector3(), zero = new THREE.Vector3(), cityEye = new THREE.Vector3();
function readRule() {
  if (cut < 100) return null;
  if (town && (eye.z > HALL.z1 || eye.y > HALL.h + 2 || eye.z < -11 || Math.abs(eye.x) > 35)) return eye.y > 9000 ? null : town.show.seen(cityEye.set(...toCity(eye.toArray())), camera.getWorldDirection(ways));
  if (!marks || eye.y > 12) return null;
  const m = skin.seen(zero, camera.getWorldDirection(ways)); if (m) return m;
  if (eye.y > 2.2) return null;
  const on = (S.rules ?? []).filter((q) => q.r && eye.x > q.r[0] && eye.x < q.r[2] && eye.z > q.r[1] && eye.z < q.r[3]).sort((a, b) => (a.r[2] - a.r[0]) * (a.r[3] - a.r[1]) - (b.r[2] - b.r[0]) * (b.r[3] - b.r[1]))[0];
  return on ? {say: on.name, rule: on.says, from: null} : null;
}
// The page opens with the hall alone when the eyes are in it: the city is a hundred programs and buffers more, and comes a little later.
const LATE = !!town && still0 === null && !VIEWS[view]?.city && eye.y < HALL.h && Math.abs(eye.x) < 35 && eye.z < HALL.z1 && cut > 100; let townUp = !LATE;
if (LATE) world.remove(town.root);
/** Nothing of the city is in sight: the eyes are inside and the gate is not in the picture. */
const GATE = new THREE.Box3(), sight = new THREE.Frustum(), toEye = new THREE.Matrix4();
const shut = () => { if (eye.z > HALL.z1 || eye.y > HALL.h || eye.y < 0 || eye.z < -11 || Math.abs(eye.x) > 35) return false; GATE.min.set(-12.3, -1, 37).sub(eye); GATE.max.set(12.3, 11, 38).sub(eye); return !sight.setFromProjectionMatrix(toEye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth).intersectsBox(GATE); };
// What is out of sight still throws its shadow in through the gate.
if (town) { const draw_ = renderer.shadowMap.render.bind(renderer.shadowMap); renderer.shadowMap.render = (...a) => { const v = town.root.visible; town.root.visible = townUp && cut > 100; draw_(...a); town.root.visible = v; }; }
let hold = false, last = null, frames = 0, still = still0;
function place(t, dt) {
  camera.quaternion.setFromAxisAngle(ay, look.yaw).multiply(quat.setFromAxisAngle(ax, look.pitch)); camera.updateMatrixWorld();
  world.position.copy(eye).negate(); world.updateMatrixWorld(true);
  const e = eye.toArray(), room = hall.at(...e), inHall = !room || room.sun;
  people.update(t, e); state.update(dt, t, still !== null); town?.update(dt, e, t, still !== null);
  if (town) town.root.visible = townUp && cut > 100 && !shut();
  for (const r of hall.rooms) { const u = [r.mesh].map((q) => q.material.userData.own.uKitEye.value); u.forEach((v) => v.copy(eye)); }
  lamps.update();
  const c = hall.light(e[0], 1.4, e[2])?.c ?? [0.2, 0.2, 0.2], out = eye.z > HALL.z1 + 1 || eye.z < -11 || eye.y > HALL.h + 2 || Math.abs(eye.x) > 35, up = cut < 100;
  const l = Math.max(0.03, 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]), g = Math.min(0.26, Math.max(0.05, l)) / l * 0.8;
  const want = {exposure: 1, bloom: 0.07, vignette: 0.2, contrast: 1.05, shade: [0.92, 0.98, 1.07], room: out || up ? [0, 0, 0, 0] : [c[0] * g, c[1] * g, c[2] * g, inHall ? 0.0032 : 0.002], lampAir: inHall ? 0.007 : 0.006, sun: inHall && !up ? 0.5 : 0};
  airUniform.value[3] = e[1]; airUniform.value[11] = port ? (e[1] > 300 ? 0 : 1 / 2400) : e[1] > 9000 ? 0 : 1 / 3200;
  hemi.intensity += ((town && out ? 0.85 : 0.35) - hemi.intensity) * (still === null ? Math.min(1, dt * 3) : 1);
  town?.show.size(air.target.width, air.target.height);
  air.gather({frame, eye: e, group: world}, want, {box: [[-32, 0, -8], [32, HALL.h, HALL.z1 + 0.6]], room: room?.name, beams: [], jets: []}, dt, t);
  hall.cut.value = cut; section.visible = up; dark.visible = !up;
  section.position.y = cut - 0.002; section.material.color.setRGB(...(draw.want === 2 ? [0.5, 0.75, 1] : [0.012, 0.013, 0.015]));
  sky.position.set(0, 0, 0);
  shadows.update(e, Math.min(e[1], 190), t);
}
function tick(now) {
  const dt = last === null ? 0 : Math.max(0, Math.min(0.1, (now - last) / 1000)), t = still ?? now / 1000;
  last = Math.max(last ?? 0, now);      // the browser's time of a frame may lie behind the clock the first frames took
  move(dt);
  const D2 = draw.want ? 1 : 0;
  if (draw.want) draw.open = Math.min(REACH, draw.open + dt * (3 + draw.open * 2.2)); else draw.open = Math.max(0, draw.open - dt * (6 + draw.open * 4));
  draw.full += ((draw.want === 2 ? 1 : 0) - draw.full) * (dt ? 1 - Math.exp(-dt * 5) : 1);
  place(t, dt);
  renderer.info.reset();
  const over = town && eye.y > 9000 ? Math.min(1, draw.open / 60) : 0; town?.show.sheet.set(over * (0.72 + 0.28 * draw.full));      // from high above the sheet is the general plan of the city
  paper.uBp.value.set(over ? 0 : draw.open, draw.full * (draw.open > 0 ? 1 : 0), eye.y > 300 ? 33 : STEP, 0); paper.uBpEye.value.copy(eye);
  const wide = eye.z > 37.2 || eye.y > 300, high = eye.y > 300, both = !wide && eye.z > 18 && Math.cos(look.yaw) < -0.3; paper.uBpFar.value = high ? 9 : wide || both ? 3.5 : 1;
  hall.gloss.value = 1 - draw.full * 0.8;
  air.render(scene, {after: shadows.after});
  const on = D2 || draw.open > 0 ? 1 : 0;
  if (!wide) sheet.render(renderer, camera, eye.toArray(), draw.open, on, t, cut < 100 ? 1e4 : 40);
  if (port && (wide || both)) port.now.sheet.render(renderer, camera, eye.toArray(), draw.open, on, t, high ? 1e4 : 400);
  frames++;
  if (frames % 6 === 0) panel.tip(!townUp && (eye.z > HALL.z1 || eye.y > HALL.h) ? {say: 'Город ещё собирается', rule: 'Несколько секунд, и он появится'} : told ?? readRule());
  if (frames < 6) note(`frame ${frames}`);
  if (shots.length && townUp && (frames % 4 === 0 || still !== null)) { capture(shots.shift()); if (!shots.length) { cube.dispose(); pm.dispose(); note('reflections captured'); } }
  if (!hold) { quality.frame(shots.length || !townUp ? 0 : dt * 1000); requestAnimationFrame(tick); }
}
renderer.info.autoReset = false;
place(still ?? 0, 0);
const warmTri = new THREE.BufferGeometry(); warmTri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
// Every program is built before the first picture, by all threads of the driver at once; the page stays alive meanwhile.
{
  say('Собираю шейдеры…');
  renderer.setRenderTarget(air.target);
  const jobs = [renderer.compileAsync(scene, camera)];
  for (const [k, m] of Object.entries(air.materials)) { const s = new THREE.Scene(); s.add(new THREE.Mesh(warmTri, m)); renderer.setRenderTarget(k === 'last' ? null : air.half); jobs.push(renderer.compileAsync(s, camera)); }
  renderer.setRenderTarget(null);
  note('programs asked');
  await Promise.all(jobs);
  note(`programs ready: ${renderer.info.programs.length}`);
  // The first draw of a thing sends it to the card: one thing at a time, in a corner of the target, with a breath between them.
  const things = []; scene.traverse((o) => { if (o.isMesh && o.visible) things.push([o, o.frustumCulled]); });
  for (const [o] of things) o.visible = false;
  let since = performance.now(), n = 0;
  air.target.viewport.set(0, 0, 32, 18);
  renderer.setRenderTarget(air.target); renderer.render(scene, camera); shadows.after();      // the empty shadow maps
  renderer.shadowMap.autoUpdate = false;
  for (const [o, f] of things) {
    o.visible = true; o.frustumCulled = false; renderer.setRenderTarget(air.target); renderer.render(scene, camera); shadows.after(); o.visible = false; o.frustumCulled = f; n++;
    if (performance.now() - since > 30) { say(`Готовлю картинку: ${Math.round(n / things.length * 100)} %`); renderer.getContext().flush(); await new Promise((q) => setTimeout(q)); since = performance.now(); }
  }
  air.target.viewport.set(0, 0, air.target.width, air.target.height); air.finish();
  for (const [o] of things) o.visible = true;
  renderer.shadowMap.autoUpdate = true;
  note('sent to the card');
}
/** The city after the first pictures: a program at a time, then a few things a frame, so the page never stands still. */
async function bringTown() {
  const seen = new Set(), jobs = [], rest = () => new Promise((q) => setTimeout(q, 12)), list = [];
  town.root.traverse((o) => { if (!o.isMesh) return; if (o.visible) list.push(o); const k = [].concat(o.material).map((m) => m.uuid).join() + o.isInstancedMesh + !!o.instanceColor + !!o.geometry.attributes.color + o.receiveShadow; if (!seen.has(k)) { seen.add(k); jobs.push(o); } });
  const done = []; for (const o of jobs) { renderer.setRenderTarget(air.target); done.push(renderer.compileAsync(o, camera, scene)); renderer.setRenderTarget(null); await rest(); }
  await Promise.all(done); note(`city programs ready: ${renderer.info.programs.length}`);
  for (const o of list) o.visible = false; world.add(town.root); townUp = true; 
  // Off the picture, a thing at a time: the card gets its buffers.
  while (list.length) { for (let i = 0; i < 14 && list.length; i++) { list.pop().visible = true; } await new Promise((q) => requestAnimationFrame(q)); }
  note('city stands');
}
window.__bp = {tick, visit, walk, skin, ship, tip: () => readRule(), get cityUp() { return townUp; }, town, show: town?.show, quality, card, air, tri: warmTri, set hold(v) { hold = v; if (!v) requestAnimationFrame(tick); }, port, flow, eye, look, go, draw, setMarks, hall, S, plan, renderer, get frames() { return frames; }, info: () => ({calls: renderer.info.render.calls, tris: renderer.info.render.triangles, scale: hall.sheet.scale}), sheet: hall.sheet, scene, camera, set cut(v) { cut = v; }};
if (still !== null) while (shots.length) tick(performance.now());
document.body.dataset.ready = '1'; if (still !== null) document.body.dataset.still = '1';
requestAnimationFrame(tick);
if (LATE) bringTown();
