// The works around the benches, for the manager bench (Misha's slice, a proposal): where the kits come
// from, how a module is made, where it goes.
// - A truck brings the daily order of kits from the city to the plaza; a loader carries them through the
//   cargo gate to the store under the office, four pallets a trip. A runner on an electric tug takes kits
//   from the store to the crate beside each bench where someone works (Миша: «детали именно к рабочему
//   столу»); a bench eats kits only from its own crate.
// - On every bench lies the module in work: Alex's power module СМ-4 of Hangar Т-3 (`hangar-scene.mjs`), the
//   same look, built from the same numbers (the spec below; `manager-check.mjs` binds it to his file). It comes
//   from the kit closed, with everything inside but the power stage B, which lies in the tray of the kit. At the
//   benches of other people it follows their progress in the model. At your own bench (the post of a worker)
//   you work it with Alex's hands, tools and rules: the screwdriver T20 from the shadow board, the 8 screws of
//   the cover (hold E on each), the cover onto the stand, the key 10 for the 4 nuts of the busbar, the busbar
//   and the driver board off, the stage B into its slot and its 2 screws, everything back in the opposite
//   order, then E on the test panel of the bench; the module goes on to the rack. Every step also goes
//   backwards: the same steps in reverse take the stage out again, and the kit goes back to the stand.
//   A tool or a part is in the hand, never both; the belt takes tools (Q hangs, 1–4 draw).
// - Since 17.12.2026 (Миша: «сделай подробный гайд в игре как все разбирается и собирается, проверь чтобы можно
//   было до всего дотянуться и просто») the whole module comes apart at the bench, as in Alex's hall: all nine
//   layers in his order and with his tools, each onto its own tier of the stand (a tier for each layer of the
//   core's `depth`, the outer one at the top, as on his stand); and a screen «Техкарта СМ-4» over the bench says
//   the next act for the hands, the order of the work of a shift and of the whole teardown, and shows the module
//   from above with the fasteners of the step. Everything is in sight and in reach from the mat in front of the module.
// - The loader carries finished modules from the rack by the cargo gate to a truck; the truck takes them
//   to the dock, to the pile by the ramp of the cargo ship.
//
// Greybox simplifications, marked. The numbers (the store, the kits, the modules) are the model's; the
// loader and the trucks are a picture of them that runs in bench seconds, while an hour of the bench is thirty
// seconds: the truck that came at 07:00 is unloaded in the morning, and the store on the floor fills later than the
// number on the board. With the bench time at ×5 and more the vehicles stand and the
// counts jump. A kit is one crate here. The work on the module is a JS stand-in for the rules of the world
// core (`crates/cascade-core/src/service.rs`: `turn`, `take_out`, `put_in`, `covered`, `module_problems`):
// the core is not on this page, so the page repeats its rules and its words; the numbers are checked
// against Alex's files by `manager-check.mjs`. The layers that stay in the hull (stages A and C, caps,
// sensor, cold plate) are drawn and their screws are real, but the bench does not take them out.
import { PALLET, STORE_CAP, KIT_FEE, SUPPLY_H, PIECE, CRATE } from './manager-model.mjs';
import { panel, text, INK } from './devices.mjs';

// ---------- Alex's module СМ-4: the spec ----------
// Copied from `hangar-scene.mjs` (inside the closure of `run`, so it cannot be imported). When he changes his
// module the check in `manager-check.mjs` («Alex's module changed in hangar-scene.mjs: update the bench») fails.
export const MOD = {w: 0.9, d: 0.6, h: 0.4};   // hangar-scene.mjs `MOD`: origin at the bottom centre, x along 0.9 m, z across, y up
export const SLOT_BOX = {   // hangar-scene.mjs `SLOT_BOX`: [x, y, z] centre, [sx, sy, sz], material
  cover: [[0, 0.41, 0], [0.9, 0.02, 0.6], 'alu'],
  driver: [[-0.13, 0.19, -0.065], [0.5, 0.012, 0.17], 'pcb'],
  busbar: [[-0.08, 0.15, -0.2], [0.62, 0.02, 0.06], 'copper'],
  stage_a: [[-0.26, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
  stage_b: [[-0.08, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
  stage_c: [[0.10, 0.105, -0.12], [0.15, 0.05, 0.2], 'black'],
  caps: [[0.31, 0.17, 0.02], [0.2, 0.18, 0.4], 'blue'],
  sensor: [[-0.33, 0.11, 0.16], [0.1, 0.06, 0.08], 'black'],
  plate: [[0, 0.06, 0], [0.84, 0.04, 0.54], 'alu']
};
export const FASTEN = {   // hangar-scene.mjs `FASTEN`: fastener positions on top of each slot, module frame
  cover: [[-0.42, 0.42, -0.27], [0, 0.42, -0.27], [0.42, 0.42, -0.27], [0.42, 0.42, 0], [0.42, 0.42, 0.27], [0, 0.42, 0.27], [-0.42, 0.42, 0.27], [-0.42, 0.42, 0]],
  driver: [],
  busbar: [[-0.34, 0.16, -0.2], [-0.14, 0.16, -0.2], [0.06, 0.16, -0.2], [0.2, 0.16, -0.2]],
  stage_a: [[-0.26, 0.13, -0.2], [-0.26, 0.13, -0.04]],
  stage_b: [[-0.08, 0.13, -0.2], [-0.08, 0.13, -0.04]],
  stage_c: [[0.10, 0.13, -0.2], [0.10, 0.13, -0.04]],
  caps: [[0.31, 0.09, -0.2], [0.31, 0.09, 0.24]],
  sensor: [[-0.33, 0.14, 0.16]],
  plate: [[-0.4, 0.08, -0.25], [0.4, 0.08, -0.25], [0.4, 0.08, 0.25], [-0.4, 0.08, 0.25]]
};
export const HEAD = {socket8: 0.0075, socket10: 0.009, socket13: 0.0115, torx_t20: 0.0075};   // hangar-scene.mjs `HEAD`: head radii, drawn 1.5 × real
export const TOOL_NAME = {socket8: 'Ключ 8', socket10: 'Ключ 10', socket13: 'Ключ 13', torx_t20: 'Отвёртка T20'};   // hangar-scene.mjs `TOOL_NAME` (his tester and probe stay in the hall: nothing is charged here, nothing to diagnose)
export const TOOL_SPEED = {socket8: 0.55, socket10: 0.7, socket13: 0.95, torx_t20: 0.45};   // hangar-scene.mjs `TOOL_SPEED`: seconds per fastener; loosening takes ×1.2
// service.rs `MODULE_SLOTS` (the layers in his order: key, name, tool, fasteners, `under`, `depth`: 1 the outer layer)
// and `Kind::own_g` (grams)
export const LAYERS = [
  {key: 'cover', name: 'Крышка', tool: 'torx_t20', n: 8, under: [], depth: 1, g: 3200},
  {key: 'driver', name: 'Плата драйверов', tool: null, n: 0, under: [0], depth: 2, g: 400},
  {key: 'busbar', name: 'Шина постоянного тока', tool: 'socket10', n: 4, under: [0], depth: 2, g: 2600},
  {key: 'stage_a', name: 'Силовой ключ A', tool: 'torx_t20', n: 2, under: [1, 2], depth: 3, g: 1100},
  {key: 'stage_b', name: 'Силовой ключ B', tool: 'torx_t20', n: 2, under: [1, 2], depth: 3, g: 1100},
  {key: 'stage_c', name: 'Силовой ключ C', tool: 'torx_t20', n: 2, under: [1, 2], depth: 3, g: 1100},
  {key: 'caps', name: 'Конденсаторная батарея', tool: 'socket13', n: 2, under: [2], depth: 3, g: 6500},
  {key: 'sensor', name: 'Датчик тока', tool: 'torx_t20', n: 1, under: [2], depth: 3, g: 300},
  {key: 'plate', name: 'Плита охлаждения', tool: 'socket10', n: 4, under: [3, 4, 5, 6], depth: 4, g: 9000},
];
// the words of the techcard: a layer as the object of a verb, and the fasteners of a layer
const ACC = {cover: 'крышку', driver: 'плату драйверов', busbar: 'шину', stage_a: 'силовой ключ A', stage_b: 'силовой ключ B', stage_c: 'силовой ключ C',
  caps: 'конденсаторную батарею', sensor: 'датчик тока', plate: 'плиту охлаждения'};
const GEN = {cover: 'крышки', busbar: 'шины', stage_a: 'ключа A', stage_b: 'ключа B', stage_c: 'ключа C', caps: 'батареи', sensor: 'датчика тока', plate: 'плиты'};
const UNIT = t => t === 'torx_t20' ? ['винты', 'винте', 'винт', 'винта', 'винтов'] : ['гайки', 'гайке', 'гайка', 'гайки', 'гаек'];   // many, on one, 1, 2–4, 5 and more
const TOOL_ACC = {socket8: 'ключ 8', socket10: 'ключ 10', socket13: 'ключ 13', torx_t20: 'отвёртку T20'}, TOOL_LOW = {socket8: 'ключ 8', socket10: 'ключ 10', socket13: 'ключ 13', torx_t20: 'отвёртка T20'};
export const HEAD_TEXT = {socket8: 'головка 8 мм', socket10: 'головка 10 мм', socket13: 'головка 13 мм', torx_t20: 'шлиц T20'};   // service.rs `Tool::head`: what a refusal says
export const MODULE_G = 18000;   // service.rs `Kind::own_g`, PowerModule
// the colours of his materials (hangar-scene.mjs `M`)
export const COLOR = {steel: 0x56616c, black: 0x24282d, alu: 0xb4bcc4, copper: 0xc27a45, pcb: 0x2f7d4f, blue: 0x3f6fb0, yellow: 0xe6c440, red: 0xc8402e, accent: 0xe0783a, foam: 0x30363d, ledOff: 0x3a2a2a};
export const SPEC = {MOD, SLOT_BOX, FASTEN, HEAD, TOOL_NAME, TOOL_SPEED, LAYERS, HEAD_TEXT, MODULE_G, COLOR};

// every layer comes out at the bench and goes back (until 17.12.2026 only the cover, the driver board, the busbar and the
// stage B did; the others were «Заводской узел»)
const KI = Object.fromEntries(LAYERS.map((l, i) => [l.key, i])), SB = KI.stage_b, WORK = LAYERS.map((_, i) => i);
export const TOOLS = ['socket8', 'socket10', 'socket13', 'torx_t20'];   // the shadow board of the bench: his four tools with a head to turn
const YAW = 0;                     // the module stands as in its own frame: the rows of the work (busbar, stages) on the side of the worker, the nameplates away
const MX = -0.5;                   // the centre of the module along the bench, from the middle of the bench
// The module in work, as a state: where each layer is ('mod' in the hull, 'stand', 'kit', 'hand', 'none') and which
// screws are tight (per slot, as in the core). The same for a bench of the model and for your hands.
const blank = () => ({mod: false, at: LAYERS.map(() => 'none'), tight: LAYERS.map(l => Array(l.n).fill(false))});
const kitState = () => ({mod: true, at: LAYERS.map((_, i) => i === SB ? 'kit' : 'mod'), tight: LAYERS.map((l, i) => Array(l.n).fill(i !== SB))});
const isKit = s => s.mod && s.at.every((w, i) => w === (i === SB ? 'kit' : 'mod')) && s.tight.every((t, i) => t.every(x => x === (i !== SB)));
const clone = s => ({mod: s.mod, at: [...s.at], tight: s.tight.map(t => [...t])});
// The steps of a piece, in order: the people of the model follow them by their progress, your hands do them one by one.
const STEPS = [];
for (let n = 0; n < 8; n++) STEPS.push(['t', KI.cover, n]);
STEPS.push(['at', KI.cover, 'stand']);
for (let n = 0; n < 4; n++) STEPS.push(['t', KI.busbar, n]);
STEPS.push(['at', KI.busbar, 'stand'], ['at', KI.driver, 'stand'], ['at', SB, 'mod'], ['t', SB, 0], ['t', SB, 1], ['at', KI.driver, 'mod'], ['at', KI.busbar, 'mod']);
for (let n = 0; n < 4; n++) STEPS.push(['t', KI.busbar, n]);
STEPS.push(['at', KI.cover, 'mod']);
for (let n = 0; n < 8; n++) STEPS.push(['t', KI.cover, n]);
const STATES = [kitState()];
export const PIECE_TURNS = {n: 0, s: 0};   // fastener turns in one piece, and their seconds with rested hands at ×1
for (const [k, i, v] of STEPS) {
  const s = clone(STATES.at(-1));
  if (k === 't') { PIECE_TURNS.n++; PIECE_TURNS.s += TOOL_SPEED[LAYERS[i].tool] * (s.tight[i][v] ? 1.2 : 1); s.tight[i][v] = !s.tight[i][v]; } else s.at[i] = v;
  STATES.push(s);
}
const BLANK = blank();

export function buildWorks({THREE, scene, solids, S, shop, district, BENCH, camera}) {
  const V3 = THREE.Vector3, unit = S.kit.unit, D = district.d;
  const lam = c => new THREE.MeshLambertMaterial({color: c});
  const M = {hull: lam(0x9aa7b3), dark: lam(0x1d2329), pallet: lam(0x7a5a3a), fork: lam(0xd8b23a), truck: lam(0x3f6f8f), truckOut: lam(0xb8552a),
    glass: lam(0x1a2630), crate: lam(0xb8c7d3), kit: lam(0x7d8a5c), tug: lam(0x3f8f6a), hit: new THREE.MeshBasicMaterial({visible: false}), ledOff: lam(COLOR.ledOff)};
  for (const k of ['steel', 'black', 'alu', 'copper', 'pcb', 'blue', 'yellow', 'red', 'accent', 'foam']) M[k] = lam(COLOR[k]);
  // a box by its centre and size, under `parent`
  const put = (parent, x, y, z, w, h, d, mat, data) => { const m = new THREE.Mesh(unit, mat); m.scale.set(w, h, d); m.position.set(x, y, z); if (data) m.userData = data; parent.add(m); return m; };
  const pick = [];   // what the eyes can find
  // a group is seen and aimed at together: the raycaster does not look at the flag of a parent
  const show = (g, on) => { g.visible = on; g.traverse(o => { o.visible = on; }); };

  // ---------- the store under the office: 14 pallets of 6 kits ----------
  const palletAt = i => [-4.2 + (i % 7) * 1.4, i < 7 ? -10.9 : -9.3];
  const kitAt = k => { const [x, z] = palletAt(Math.floor(k / PALLET)), j = k % PALLET; return [x + (j % 3 - 1) * 0.37, 0.27 + Math.floor(j / 3) * 0.31, z]; };
  for (let i = 0; i < STORE_CAP / PALLET; i++) {
    const [x, z] = palletAt(i);
    put(scene, x, 0.06, z, 1.15, 0.12, 0.62, M.pallet);
    solids.push({x1: x - 0.58, x2: x + 0.58, y1: 0, y2: 0.75, z1: z - 0.31, z2: z + 0.31});
  }
  const kits = new THREE.InstancedMesh(unit, M.hull, STORE_CAP);
  {
    const t = new THREE.Object3D();
    for (let k = 0; k < STORE_CAP; k++) { t.position.set(...kitAt(k)); t.scale.set(0.34, 0.3, 0.5); t.updateMatrix(); kits.setMatrixAt(k, t.matrix); }
    kits.userData = {kind: 'store'}; kits.count = 0; kits.frustumCulled = false; scene.add(kits); pick.push(kits);
  }
  S.kit.sign('СКЛАД · КОРПУСА И ДЕТАЛИ', 6, 0.6, 0, 3.25, -11.9, 's', '#9db3bf');
  // finished modules wait for the truck on a rack inside the cargo gate
  const RACK = {x: 11, z: 10.9, n: 24};
  put(scene, RACK.x, 0.06, RACK.z, 2.0, 0.12, 1.5, M.pallet);
  solids.push({x1: RACK.x - 1, x2: RACK.x + 1, y1: 0, y2: 0.9, z1: RACK.z - 0.75, z2: RACK.z + 0.75});
  const rackBoxes = Array.from({length: RACK.n}, (_, i) => {
    const m = put(scene, RACK.x - 0.72 + (i % 4) * 0.48, 0.28 + Math.floor(i / 12) * 0.34, RACK.z - 0.48 + (Math.floor(i / 4) % 3) * 0.48, 0.42, 0.3, 0.42, M.crate, {kind: 'rack'});
    m.visible = false; pick.push(m);
    return m;
  });

  // ---------- the benches: what each is fed from, and the module in work on it ----------
  // The frame of a bench (`g`): the middle of the bench, y 0 at the top of its top; the worker stands at z −0.85 and
  // looks to +z. To his right hand (west) are the stand of the taken-off layers and the crate of kits; the east end is free.
  const modPt = ([x, y, z]) => [MX + x * Math.cos(YAW) + z * Math.sin(YAW), y, -x * Math.sin(YAW) + z * Math.cos(YAW)];
  // The stand of the taken-off layers, to the right hand of the one who works: as the stand of Alex's hall, a tier for
  // each layer of the module (the core's `depth`), the outer layer at the top. Here the tiers step down toward the
  // worker, each lower one reaching further out under the one above, so that from the mat in front of the module
  // every part lies in sight and within reach (BODY-2). The top of each board and its front edge; all end at z 1.04.
  // (Until 17.12.2026 the stand was a table and a shelf for the cover, the busbar, the driver board and the stage B.)
  const SX = -1.52, SW = 0.96, SZ = 1.04;
  const TIER = [{y: 0.47, z: 0.42}, {y: 0.17, z: 0.12}, {y: -0.13, z: -0.16}, {y: -0.43, z: -0.42}];
  // where a layer lies on its tier: the centre of its box, and its yaw (the capacitor bank lies across)
  const onTier = (li, x, z, yaw = 0) => [[x, TIER[LAYERS[li].depth - 1].y + SLOT_BOX[LAYERS[li].key][1][1] / 2 + (LAYERS[li].key === 'plate' ? 0.035 - 0.02 : 0), z], yaw];
  const STAND = {
    [KI.cover]: onTier(KI.cover, SX, 0.73),
    [KI.busbar]: onTier(KI.busbar, SX, 0.18), [KI.driver]: onTier(KI.driver, SX, 0.33),
    // the tall bank by the bench, the low stages further out: a low part close to the bench is hidden by the module
    [KI.caps]: onTier(KI.caps, -1.28, -0.05, Math.PI / 2),
    [KI.stage_a]: onTier(KI.stage_a, -1.57, -0.05), [SB]: onTier(SB, -1.73, -0.05), [KI.stage_c]: onTier(KI.stage_c, -1.89, -0.05), [KI.sensor]: onTier(KI.sensor, -1.73, 0.15),
    [KI.plate]: onTier(KI.plate, SX, -0.15)};
  const TIER_TEXT = ['крышка', 'шина и плата драйверов', 'ключи A, B, C, батарея, датчик', 'плита охлаждения'];
  // where the worker stands: the mat in front of the module (the people of the model stand at the middle of the bench)
  const MAT = [MX, -0.85];
  const KITAT = [0.88, 0.045, -0.23];    // the stage B in the tray of the kit
  // hangar-scene.mjs: the magnetic tray, a cell for each place in the module
  const trayAt = (li, n) => [0.15 + (li % 3) * 0.2 + (n % 4) * 0.025, 0.027, -0.33 + Math.floor(li / 3) * 0.13 + Math.floor(n / 4) * 0.03];
  const headGeo = new THREE.CylinderGeometry(1, 1, 1, 6), hitGeo = new THREE.SphereGeometry(0.03, 6, 4), capGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 12);
  // Where the eyes find a fastener: a ball round its head; for the heads low in the hull (the cold plate by the wall) and
  // behind the tall capacitor bank, a column over the head as high as the tool comes in from above.
  const colGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 8);
  const HIT_UP = {plate: 0.12, caps: 0.22};
  // one layer of the module, as `buildPart` of Alex's hall draws it: the box of the slot and what is on it
  function buildLayer(li, u) {
    const L = LAYERS[li], [, s, mat] = SLOT_BOX[L.key], g = new THREE.Group();
    const add = (sx, sy, sz, x, y, z, m) => { const o = put(g, x, y, z, sx, sy, sz, m, u); if (u) pick.push(o); return o; };
    add(s[0], s[1], s[2], 0, 0, 0, M[mat]);
    if (L.key === 'cover') add(0.3, 0.004, 0.1, 0.2, 0.012, 0.1, M.yellow);
    if (L.key === 'caps') for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(capGeo, M.alu); c.position.set(-0.05 + (i % 2) * 0.1, 0.1, -0.13 + Math.floor(i / 2) * 0.13); if (u) { c.userData = u; pick.push(c); } g.add(c); }
    if (L.key.startsWith('stage')) { add(0.15, 0.006, 0.02, 0, 0.028, -0.08, M.copper); add(0.15, 0.006, 0.02, 0, 0.028, 0.08, M.copper); }
    if (L.key === 'driver') for (let i = 0; i < 5; i++) add(0.04, 0.01, 0.03, -0.18 + i * 0.09, 0.01, 0.03, M.black);
    if (L.key === 'busbar') add(0.06, 0.02, 0.06, 0.28, 0, 0, M.copper);
    if (L.key === 'plate') { for (let i = 0; i < 6; i++) add(0.8, 0.02, 0.012, 0, -0.025, -0.2 + i * 0.08, M.alu); add(0.04, 0.03, 0.04, 0.44, 0, 0.2, M.blue); add(0.04, 0.03, 0.04, 0.44, 0, -0.2, M.red); }
    return g;
  }
  // a tool, as `buildTool` of his hall draws it
  function buildTool(tool, u) {
    const g = new THREE.Group();
    const add = (geo, mat, x, y, z, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; if (u) { m.userData = u; pick.push(m); } g.add(m); return m; };
    if (tool.startsWith('socket')) {
      const s = {socket8: 0.8, socket10: 0.9, socket13: 1.0}[tool];
      add(new THREE.BoxGeometry(0.022, 0.016, 0.2 * s), M.red, 0, 0, 0.09 * s);
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12), M.steel, 0, 0, 0);
      add(new THREE.CylinderGeometry(0.011 * s + 0.004, 0.011 * s + 0.004, 0.045, 12), M.alu, 0, -0.03, 0);
    } else {
      add(new THREE.CylinderGeometry(0.014, 0.016, 0.1, 10), M.yellow, 0, 0, 0.05, Math.PI / 2);
      add(new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6), M.steel, 0, 0, -0.05, Math.PI / 2);
    }
    return g;
  }
  // a small plate with a line on it (a sign of the bench)
  const sign = (t, w, h, x, y, z, face, size = 0.5, color = '#d9dde0', bg = 'rgba(11,17,23,0.92)') => {
    const p = S.kit.plate(w, h, 96, x, y, z, face);
    p.paint((g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = color; g.font = `600 ${Math.round(H * size)}px "IBM Plex Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, H / 2); });
    return p;
  };

  const benchKit = BENCH.map((B, b) => {
    const u = what => ({kind: 'wp', b, what});
    const g = new THREE.Group(); g.position.set(B.x, 0.9, B.z); scene.add(g);
    const at = (w, h, d, x, y, z, mat, what) => { const m = put(g, x, y, z, w, h, d, mat, what ? u(what) : undefined); if (what) pick.push(m); return m; };
    // the back board of the bench: the test panel over the module, the shadow board of tools to the east
    at(2.0, 0.9, 0.04, 0, 0.45, 0.4, M.foam);
    sign('ВЕРСТАК · СТЕНД ПРОВЕРКИ', 1.1, 0.12, B.x - 0.3, 1.0 + 0.9 - 0.14, B.z + 0.378, 'n', 0.45);
    at(0.34, 0.2, 0.02, MX, 0.56, 0.37, M.black, 'test');
    const button = at(0.07, 0.07, 0.03, MX, 0.6, 0.35, M.accent, 'test');
    at(0.88, 0.5, 0.016, 0.58, 0.45, 0.372, M.dark, 'board');
    sign('ЩИТ ИНСТРУМЕНТА', 0.7, 0.06, B.x + 0.58, 0.9 + 0.76, B.z + 0.378, 'n', 0.55);
    const board = TOOLS.map((tool, i) => {
      const x = 0.2 + i * 0.2, ut = u('T' + tool);
      const outline = put(g, x, 0.5, 0.362, 0.17, 0.3, 0.004, M.black, ut); pick.push(outline);   // the outline painted on the board
      const model = buildTool(tool, ut); model.position.set(x, 0.58, 0.345); model.rotation.x = Math.PI / 2; g.add(model);
      sign(TOOL_NAME[tool], 0.18, 0.04, B.x + x, 0.9 + 0.27, B.z + 0.3615, 'n', 0.55);
      return {tool, outline, model};
    });
    // the fixture where the module lies, the tray of screws, the tray of the kit
    const spot = at(0.98, 0.008, 0.66, MX, 0.004, 0, M.dark, 'mod');
    const tray = at(0.6, 0.02, 0.4, 0.4, 0.01, -0.18, M.black, 'tray');
    const ktray = at(0.24, 0.02, 0.32, KITAT[0], 0.01, KITAT[2], M.dark, 'ktray');
    // the module: the hull as `buildPart` draws a power module, the layers each on its own
    const modG = new THREE.Group(); modG.position.set(MX, 0, 0); modG.rotation.y = YAW; g.add(modG);
    const hull = (sx, sy, sz, x, y, z, mat, what) => { const m = put(modG, x, y, z, sx, sy, sz, mat, what ? u(what) : undefined); if (what) pick.push(m); return m; };
    hull(MOD.w, 0.04, MOD.d, 0, 0.02, 0, M.steel, 'mod');
    hull(MOD.w, 0.12, 0.02, 0, 0.1, -MOD.d / 2 + 0.01, M.steel, 'mod'); hull(MOD.w, 0.12, 0.02, 0, 0.1, MOD.d / 2 - 0.01, M.steel, 'mod');
    hull(0.02, 0.12, MOD.d - 0.04, -MOD.w / 2 + 0.01, 0.1, 0, M.steel, 'mod'); hull(0.02, 0.12, MOD.d - 0.04, MOD.w / 2 - 0.01, 0.1, 0, M.steel, 'mod');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) hull(0.04, MOD.h - 0.04, 0.04, x * (MOD.w / 2 - 0.02), 0.22, z * (MOD.d / 2 - 0.02), M.steel);
    for (const sx of [-1, 1]) { hull(0.03, 0.03, 0.22, sx * 0.47, 0.14, 0, M.black); hull(0.03, 0.06, 0.03, sx * 0.47, 0.14, -0.1, M.black); hull(0.03, 0.06, 0.03, sx * 0.47, 0.14, 0.1, M.black); }
    for (const [t, x] of [['СМ-4', 0.2], ['600 В ⚡', -0.2]]) { const p = sign(t, 0.24, 0.06, 0, 0, 0, 's', 0.5, '#1a1a1a', '#d9dde0'); p.mesh.position.set(x, 0.1, MOD.d / 2 + 0.002); modG.add(p.mesh); }
    hull(0.02, 0.02, 0.01, 0, 0.1, MOD.d / 2 + 0.005, M.ledOff);
    const layers = LAYERS.map((_, li) => { const lg = buildLayer(li, u('L' + li)); g.add(lg); return lg; });
    const heads = LAYERS.map((L, li) => Array.from({length: L.n}, (_, n) => {
      const mesh = new THREE.Mesh(headGeo, L.tool === 'torx_t20' ? M.black : M.steel), r = HEAD[L.tool];
      mesh.scale.set(r, r * 0.8, r); g.add(mesh);
      const up = HIT_UP[L.key] || 0, hit = new THREE.Mesh(up ? colGeo : hitGeo, M.hit);
      if (up) hit.scale.y = up + 0.06;
      hit.userData = u(`F${li}.${n}`); g.add(hit); pick.push(hit);
      return {mesh, hit, up, spin: 0, lift: 0, busy: false, cur: null};
    }));
    // the empty place of the stage B: the eyes find it when it is empty
    const hole = new THREE.Mesh(unit, M.hit); hole.scale.set(...SLOT_BOX.stage_b[1]); hole.scale.y = 0.05; hole.userData = u('hole' + SB); g.add(hole); pick.push(hole);
    // the stand of the taken-off layers: four tiers stepping down toward the worker, a sign on the edge of each
    const tiers = TIER.map((T, d) => {
      const board = at(SW, 0.03, SZ - T.z, SX, T.y - 0.015, (T.z + SZ) / 2, M.alu, 'stand' + (d + 1));
      const below = d < 3 ? TIER[d + 1].y : -0.9;
      for (const x of [SX - SW / 2 + 0.02, SX + SW / 2 - 0.02]) put(g, x, (below + T.y - 0.03) / 2, T.z + 0.02, 0.04, T.y - 0.03 - below, 0.04, M.steel);
      sign(`СЛОЙ ${d + 1} · ${TIER_TEXT[d].toUpperCase()}`, 0.7, 0.03, B.x + SX, 0.9 + T.y - 0.015, B.z + T.z - 0.003, 'n', 0.7, '#9db3bf');
      return board;
    });
    for (const x of [SX - SW / 2 + 0.02, SX + SW / 2 - 0.02]) put(g, x, (-0.9 + 0.47) / 2, SZ - 0.02, 0.04, 0.9 + 0.47, 0.04, M.steel);
    put(g, SX, 0.62, SZ + 0.01, SW, 0.3, 0.02, M.foam);
    sign('СТЕНД РАЗБОРКИ', 0.6, 0.06, B.x + SX, 0.9 + 0.68, B.z + SZ - 0.002, 'n', 0.55);
    solids.push({x1: B.x + SX - SW / 2, x2: B.x + SX + SW / 2, y1: 0, y2: 1.4, z1: B.z + TIER[3].z, z2: B.z + SZ + 0.02});
    // the mat where the worker stands, in front of the module
    put(g, MAT[0], -0.897, MAT[1], 0.7, 0.006, 0.5, M.yellow);
    put(g, MAT[0], -0.893, MAT[1], 0.62, 0.006, 0.42, M.dark);
    // the crate of kits on its pallet
    put(g, -1.4, -0.84, -0.8, 1.0, 0.12, 0.7, M.pallet);
    const crate = at(0.9, 0.45, 0.6, -1.4, -0.555, -0.8, M.kit, 'kit');
    // the kits the runner brought lie on the crate, one box each (as many as the model has in it)
    const inCrate = Array.from({length: CRATE}, (_, i) => at(0.26, 0.2, 0.4, -1.4 + (i - 1) * 0.29, -0.23, -0.8, M.hull, 'kit'));
    sign('КОМПЛЕКТ СМ-4', 0.5, 0.1, B.x - 0.947, 0.9 - 0.55, B.z - 0.8, 'e', 0.5);
    solids.push({x1: B.x - 1.9, x2: B.x - 0.9, y1: 0, y2: 0.6, z1: B.z - 1.15, z2: B.z - 0.45});
    return {g, spot, tray, ktray, button, tiers, modG, layers, heads, hole, board, crate, inCrate, last: null};
  });
  // a layer: where it lies, in the frame of the bench (position, yaw), or null
  const layerPose = (li, w) => w === 'mod' ? [modPt(SLOT_BOX[LAYERS[li].key][0]), YAW] : w === 'stand' ? STAND[li] : w === 'kit' ? [KITAT, 0] : null;
  // draw the module in work on a bench from its state; `own`: your bench, the screws run to their places
  function draw(b, st, dt, own) {
    const K = benchKit[b], on = st.mod, k = 1 - Math.exp(-dt * 10), fresh = on && !K.on;   // a module that has just come is all in its places
    K.on = on;
    show(K.modG, on);
    LAYERS.forEach((L, li) => {
      const pose = on ? layerPose(li, st.at[li]) : null, lg = K.layers[li];
      show(lg, !!pose);
      if (pose) { lg.position.set(...pose[0]); lg.rotation.y = pose[1]; }
      K.heads[li].forEach((f, n) => {
        const hole = modPt(FASTEN[L.key][n]), tight = st.tight[li][n], occupied = on && st.at[li] === 'mod';
        const to = tight || f.busy ? hole : trayAt(li, n);   // a screw being driven is in its hole
        if (!f.cur || !own || fresh) f.cur = [...to]; else for (let i = 0; i < 3; i++) f.cur[i] += (to[i] - f.cur[i]) * k;
        f.mesh.visible = on; f.mesh.position.set(f.cur[0], f.cur[1] + f.lift, f.cur[2]); f.mesh.rotation.y = f.spin;
        f.hit.visible = occupied; f.hit.position.set(hole[0], hole[1] + f.up / 2, hole[2]);
      });
    });
    K.hole.visible = on && st.at[SB] !== 'mod'; K.hole.position.set(...modPt(SLOT_BOX.stage_b[0]));
  }
  // the module in work, as a state: a person of the model at a bench: the progress of his module shows as its steps
  const stageOf = p => !p || !p.kit ? BLANK : STATES[Math.min(STATES.length - 1, Math.floor(p.acc * STATES.length))];

  // ---------- your own hands at your own bench (the post of a worker) ----------
  const me = () => D.me ? shop.s.people.find(p => p.id === D.me) : null;
  const mine = () => { const p = me(); return p && p.state === 'staff' && p.duty && p.bench >= 0 ? p.bench : -1; };
  const wp = blank();   // the module in your hands
  // The hands: a tool (`tool`) or a part (`hand`, the layer, in `wp.at`), never both; the belt takes the tools.
  const H = {tool: null, at: Object.fromEntries(TOOLS.map(t => [t, 'board'])), turn: 0, lock: false, clocked: false, made: 0, serial: 0, total: 0, everClocked: false, dir: {},
    get hand() { const i = wp.at.indexOf('hand'); return i < 0 ? null : i; },
    get belt() { return TOOLS.filter(t => H.at[t] === 'belt'); }};
  // in the first-person view: the part in the hand (scaled to a hand), the tool in the hand, the tools on the belt
  const inHand = new Map(WORK.map(li => {
    const g = buildLayer(li), [, s] = SLOT_BOX[LAYERS[li].key], k = Math.min(1, 0.42 / Math.max(...s));
    g.scale.setScalar(k); g.position.set(0.2, -0.3, -0.7); g.rotation.x = 0.2; camera.add(g); show(g, false);
    return [li, g];
  }));
  const carried = Object.fromEntries(TOOLS.map(t => { const g = buildTool(t); camera.add(g); show(g, false); return [t, g]; }));
  const turnS = (loosen, tool = H.tool || 'torx_t20') => TOOL_SPEED[tool] * (loosen ? 1.2 : 1) * (1 + (me()?.fatigue || 0));
  const hm = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
  const kg = g => (g / 1000).toFixed(1).replace('.', ',');
  const pname = li => `${LAYERS[li].name} (№${H.serial})`;
  const modName = () => `Силовой модуль СМ-4 №${H.serial}`;
  // what covers a layer (the core's `covered`), what the refusal of a turn says
  const coveredWhy = li => { const j = LAYERS[li].under.find(x => wp.at[x] === 'mod'); return j === undefined ? null : `сначала снимите: ${pname(j)}`; };
  const turnWhy = li => {
    const L = LAYERS[li];
    if (!H.tool) return 'нужен инструмент в руке';
    if (H.tool !== L.tool) return `${TOOL_NAME[H.tool]} не садится: тут ${HEAD_TEXT[L.tool]}`;
    if (wp.at[li] !== 'mod') return `в месте «${L.name}» пусто`;
    return coveredWhy(li);
  };
  const putWhy = li => !wp.mod ? 'на верстаке нет модуля' : (coveredWhy(li) || '').replace('сначала снимите', 'мешает') || null;
  const takeWhy = li => {
    if (wp.at[li] !== 'mod') return null;
    const cov = coveredWhy(li); if (cov) return cov;
    const left = wp.tight[li].filter(Boolean).length; if (left) return `держит крепёж: ещё ${left}`;
    return null;
  };
  const held = () => H.tool ? TOOL_NAME[H.tool] : H.hand !== null ? pname(H.hand) : 'пусто';
  const modMass = () => MODULE_G + LAYERS.reduce((a, L, i) => a + (wp.at[i] === 'mod' ? L.g : 0), 0);
  // what the eyes read on a thing of a bench, and whether E does something there
  function label(u, near) {
    if (u.kind === 'store') return `Склад: ${shop.s.stock} комплектов · заказ ${shop.s.order} в сутки, машина в ${hm(SUPPLY_H)} · комплект ${KIT_FEE} кр`;
    if (u.kind === 'rack') return `Готовые модули ждут машину в док: ${W.rack}`;
    if (u.kind === 'fork') return W.fork.carry ? `Погрузчик: везёт ${W.fork.what === 'kits' ? 'комплекты на склад' : 'модули к машине'}` : 'Погрузчик';
    if (u.kind === 'tug') return tug.load.length ? `Развозчик: везёт ${tug.load.reduce((a, x) => a + x.k, 0)} комплектов к станкам ${tug.load.map(x => x.bench + 1).join(', ')}` : `Развозчик комплектов: раз в час подвозит со склада к станкам, где работают · привёз за всё время ${shop.s.fed}`;
    if (u.kind === 'wp' && u.what === 'card') return u.b === mine() && H.clocked ? `Техкарта СМ-4 · Сейчас: ${guide().now}` : 'Техкарта СМ-4: как модуль разбирается и собирается, по шагам';
    if (u.kind === 'wp' && u.what === 'kit' && (!me() || u.b !== mine())) return `Ящик у станка ${u.b + 1}: ${crateSeen(u.b)} из ${CRATE} комплектов · развозчик подвозит со склада`;
    if (u.kind === 'truck') return u.out ? `Машина в док: в кузове ${W.out.load} модулей` : `Машина с сырьём: в кузове ${W.supply.left} комплектов`;
    const p = me(), b = mine(), who = shop.staff().find(q => q.duty && q.bench === u.b && !q.byHand);
    if (!p) return who ? `Станок ${u.b + 1}: ${who.name}, модуль готов на ${Math.round(who.acc * 100)} %` : `Станок ${u.b + 1}`;
    if (p.state === 'clinic') return `Станок ${u.b + 1}: у вас больничный до дня ${Math.floor((p.healAt - 6) / 24) + 1}`;
    if (b < 0) { const w = shop.window(p.shift); return `Станок ${u.b + 1}: ваша смена ${p.shift}, ${hm(w[0])}–${hm(w[1])}`; }
    if (u.b !== b) return who ? `Станок ${u.b + 1}: ${who.name}. Ваш станок — ${b + 1}` : `Станок ${u.b + 1}. Ваш станок — ${b + 1}`;
    if (!H.clocked) return 'Ваш станок. Сначала отметьтесь на проходной';
    if (!near) return 'Ваш станок — подойдите ближе';
    const w = u.what, h = H.hand;
    if (w === 'kit') {
      if (H.tool || h !== null) return `Комплекты СМ-4 · рука занята: ${held()}`;
      if (!wp.mod) return shop.s.stock < 1 && shop.s.crate[b] < 1 && !p.kit ? 'Комплекты СМ-4: ящик пуст, на складе пусто' : `Ящик у станка: ${shop.s.crate[b]} из ${CRATE}. Комплекты СМ-4: E — подать комплект на верстак (корпус закрыт, силовой ключ B в лотке)`;
      return isKit(wp) ? 'Комплект СМ-4 собран как пришёл: E — вернуть на стойку' : 'Комплекты СМ-4 · на верстаке модуль в работе';
    }
    if (w === 'test') return 'Кнопка «Тест» стенда верстака · Проверяет модуль на верстаке под нагрузкой';
    if (w === 'board') return `Щит инструмента · У каждого инструмента свой контур: видно, чего не хватает${H.tool ? ` · повесьте ${TOOL_NAME[H.tool]} на его контур` : ''}`;
    if (w[0] === 'T') {
      const t = w.slice(1), at = H.at[t];
      return at === 'board' ? `${TOOL_NAME[t]} · ${H.tool || h !== null ? 'рука занята' : 'E — взять'}` : `Контур: ${TOOL_NAME[t]} · ${at === 'hand' ? 'E — повесить на место' : `на поясе: ${H.belt.indexOf(t) + 1}`}`;
    }
    if (w === 'tray') return 'Магнитный лоток · Сюда падают выкрученные винты';
    if (w === 'ktray') return `Лоток комплекта · ${wp.at[SB] === 'kit' ? `В нём ${pname(SB)}` : 'Пусто'}${h === SB ? ' · E — положить обратно' : ''}`;
    if (w.startsWith('stand')) return `Стенд разборки, слой ${w.slice(5)}: ${TIER_TEXT[Number(w.slice(5)) - 1]}${h !== null ? ` · E — положить: ${pname(h)} (слой ${LAYERS[h].depth})` : ''}`;
    if (w[0] === 'F') {
      const [li, n] = w.slice(1).split('.').map(Number), L = LAYERS[li];
      const free = h === null && !H.tool && wp.at[li] === 'mod' && !takeWhy(li);
      return `${L.name}: крепёж ${n + 1} из ${L.n} · ${TOOL_NAME[L.tool].replace('Ключ', 'под ключ').replace('Отвёртка', 'под')} · ${wp.tight[li][n] ? 'затянут' : 'выкручен'}${free ? ` · E — снять: ${pname(li)}` : ''}`;
    }
    const i = w[0] === 'L' ? Number(w.slice(1)) : w.startsWith('hole') ? Number(w.slice(4)) : -1;
    if (h !== null && i >= 0 && wp.at[i] === 'stand') return `Стенд разборки · E — положить: ${pname(h)} (слой ${LAYERS[h].depth})`;
    if (h !== null && i >= 0 && wp.at[i] === 'kit') return h === SB ? `Лоток комплекта · E — положить: ${pname(h)}` : 'Лоток комплекта · в нём только силовой ключ';
    if (h !== null) return putWhy(h) || `E — поставить на место: ${pname(h)}`;
    if (w === 'mod' || w.startsWith('hole')) {
      if (!wp.mod) return 'Место модуля на верстаке: комплект — на стойке справа';
      return w.startsWith('hole') ? `Место «${LAYERS[SB].name}»: пусто` : `${modName()} · ${kg(modMass())} кг`;
    }
    if (i >= 0) {
      const L = LAYERS[i], turn = wp.at[i] === 'mod' && H.tool && H.tool === L.tool && !coveredWhy(i) && nextOn(i);
      const state = wp.at[i] === 'mod' ? (takeWhy(i) ? ` · ${takeWhy(i)}` : ' · свободна, можно снять') + (turn ? ` · держите E: ${wp.tight[i][turn[1]] ? 'выкрутить' : 'затянуть'} крепёж` : '') : '';
      return `${pname(i)} · ${kg(LAYERS[i].g)} кг${state}`;
    }
    return '';
  }
  // E on a thing of your bench; returns a line for the visor, or ''
  function use(u) {
    const p = me(), b = mine();
    if (u.kind !== 'wp' || !p || u.b !== b || !H.clocked) return '';
    const w = u.what, h = H.hand;
    if (w === 'kit') {
      if (H.tool) return `рука занята: ${TOOL_NAME[H.tool]} — повесьте на пояс или на щит`;
      if (h !== null) return `рука занята: ${pname(h)}`;
      if (!wp.mod) {
        if (!shop.takeKit(p.id)) return 'Комплектов нет: ящик у станка и склад пусты. Машина с сырьём приходит в 07:00.';
        Object.assign(wp, kitState()); H.serial = (b + 1) * 100 + p.pieces + 1;
        return '';
      }
      if (!isKit(wp)) return 'Комплект возвращают таким, каким он пришёл: корпус закрыт, силовой ключ B в лотке.';
      shop.putBack(p.id); Object.assign(wp, blank());
      return '';
    }
    if (w === 'test') {
      if (!wp.mod) return 'на верстаке нет модуля';
      const bad = [];
      LAYERS.forEach((L, i) => { if (wp.at[i] !== 'mod') bad.push(`нет: ${L.name.toLowerCase()}`); else if (wp.tight[i].some(t => !t)) bad.push(`не затянуто: ${L.name.toLowerCase()}`); });
      if (bad.length) return `Стенд верстака: не годен — ${bad.join('; ')}`;
      if (!shop.handMade(p.id)) return '';
      const name = modName(); Object.assign(wp, blank()); H.made++; H.total++;   // (`total`: all the modules your hands made, for the story of the bench)
      return `Стенд верстака: ${name} — выход 100 %, годен. Модуль сдан. За смену: ${H.made}.`;
    }
    if (w === 'board') return H.tool ? `Повесьте ${TOOL_NAME[H.tool]} на его контур.` : '';
    if (w[0] === 'T') {
      const t = w.slice(1);
      if (H.tool === t) { H.tool = null; H.at[t] = 'board'; return ''; }
      if (H.tool) return `Это место для: ${TOOL_NAME[t]}. В руке ${TOOL_NAME[H.tool]}.`;
      if (h !== null) return 'Рука занята деталью.';
      if (H.at[t] !== 'board') return `${TOOL_NAME[t]} не на щите: он на поясе.`;
      H.tool = t; H.at[t] = 'hand';
      return '';
    }
    if (w === 'tray') return '';
    if (w === 'card') return '';
    if (w.startsWith('stand') || w === 'ktray') {
      if (h === null) return '';
      if (w === 'ktray' && h !== SB) return 'Лоток комплекта: в нём только силовой ключ.';
      wp.at[h] = w === 'ktray' ? 'kit' : 'stand';   // a part goes onto its own tier, whichever tier the hand put it on
      return '';
    }
    if (w[0] === 'F') {
      const li = Number(w.slice(1).split('.')[0]);
      if (h === null && !H.tool && wp.at[li] === 'mod' && !takeWhy(li)) { wp.at[li] = 'hand'; return ''; }   // the part is free: the hand takes it where the eyes are
      return turnWhy(li) || '';
    }
    // a layer, the hull or the empty place
    const i = w[0] === 'L' ? Number(w.slice(1)) : w.startsWith('hole') ? Number(w.slice(4)) : -1;
    if (h !== null) {
      if (i >= 0 && wp.at[i] === 'stand') wp.at[h] = 'stand';
      else if (i >= 0 && wp.at[i] === 'kit') { if (h !== SB) return 'Лоток комплекта: в нём только силовой ключ.'; wp.at[h] = 'kit'; }
      else { const why = putWhy(h); if (why) return why; wp.at[h] = 'mod'; }
      return '';
    }
    if (i < 0) return '';
    if (H.tool) return `В руке ${TOOL_NAME[H.tool]}: повесьте на пояс (Q), чтобы взять деталь.`;
    const why = takeWhy(i); if (why) return why;
    wp.at[i] = 'hand';
    return '';
  }
  // Q hangs the tool on the belt; 1–4 draw one from it (the hand lets go of the other first)
  function press(code) {
    if (!me() || mine() < 0 || !H.clocked) return '';
    if (code === 'KeyQ') {
      if (!H.tool) return H.hand !== null ? 'Деталь не вешают на пояс: положите её.' : '';
      H.at[H.tool] = 'belt'; H.tool = null;
      return '';
    }
    const t = H.belt[Number(code.slice(5)) - 1];
    if (!t) return 'На поясе в этом кармане пусто.';
    if (H.hand !== null) return `рука занята: ${pname(H.hand)}`;
    if (H.tool) H.at[H.tool] = 'belt';
    H.tool = t; H.at[t] = 'hand';
    return '';
  }
  // The fastener E works on a part held in the eyes with its own tool in the hand: the next one in the way the hand already
  // goes on this part (out when all are driven, in when all are out). So a head hidden from the place of the worker (the
  // far nut of the capacitor bank, behind the bank) is turned too: the hand finds it on the part, not by the eye.
  function nextOn(li) {
    const t = wp.tight[li], dir = t.every(Boolean) ? 'out' : t.every(x => !x) ? 'in' : H.dir[li] || 'out';
    const n = t.findIndex(x => x === (dir === 'out'));
    return n < 0 ? null : [li, n];
  }
  // E held on a fastener: the tool turns it for TOOL_SPEED × (tight ? 1 : 1.2) seconds; let go early and the turn is lost
  function hold(u, down, dt) {
    const reset = () => { for (const row of benchKit[Math.max(0, mine())].heads) for (const f of row) { f.busy = false; f.lift = 0; } };
    if (!down) { H.lock = false; H.turn = 0; reset(); return; }
    const own = u && u.kind === 'wp' && u.b === mine() && H.clocked, li0 = own && /^L\d+$/.test(u.what) ? Number(u.what.slice(1)) : -1;
    const F = own && /^F\d+\.\d+$/.test(u.what) ? u.what.slice(1).split('.').map(Number)
      : li0 >= 0 && wp.at[li0] === 'mod' && H.tool && H.tool === LAYERS[li0].tool ? nextOn(li0) : null;
    if (!F || H.lock || turnWhy(F[0])) { H.turn = 0; reset(); return; }
    const [li, n] = F, tight = wp.tight[li][n], f = benchKit[u.b].heads[li][n];
    H.turn += dt / turnS(tight);
    f.busy = true; f.spin += dt * (tight ? -14 : 14); f.lift = (tight ? H.turn : 1 - H.turn) * 0.012;
    if (H.turn >= 1) { wp.tight[li][n] = !tight; H.dir[li] = tight ? 'out' : 'in'; H.turn = 0; H.lock = true; f.busy = false; f.lift = 0; }
  }
  // the gate: the shift starts and ends at the reader
  function clock() {
    const p = me(); if (!p) return '';
    if (H.clocked) { H.clocked = false; return `Смена закрыта. Собрано модулей: ${H.made}, сдельно ${H.made * PIECE} кр.`; }
    if (p.state === 'clinic') return 'У вас больничный: в цех пока нельзя.';
    H.clocked = true; H.made = 0; H.everClocked = true;
    return p.duty ? `Смена открыта. Ваш станок — ${p.bench + 1}.` : `Отмечено. Ваша смена ${p.shift} начнётся в ${hm(shop.window(p.shift)[0])}.`;
  }
  const handLine = () => `В руке: ${held()} · Пояс: ${H.belt.map((t, i) => `${i + 1} ${TOOL_NAME[t]}`).join(' · ') || 'пусто'}`;

  // ---------- the techcard: the next act for the hands, the order of a shift, the whole teardown ----------
  // The order of the work of a shift (the kit lacks the stage B): the long words for the screen over the bench, the short
  // ones for the card «Моя смена» of the visor.
  const SHIFT = [
    ['Отметиться на проходной: считыватель у ворот цеха', 'Отметка на проходной'],
    ['Комплект из ящика: модуль на верстак, ключ B в лотке', 'Комплект на верстак'],
    ['Отвёртка T20 со щита: выкрутить 8 винтов крышки', 'T20: выкрутить 8 винтов крышки'],
    ['Отвёртку на пояс (Q), крышку — на стенд, слой 1', 'Крышку на стенд, слой 1'],
    ['Ключ 10 со щита: открутить 4 гайки шины', 'Ключ 10: открутить 4 гайки шины'],
    ['Ключ на пояс (Q), шину и плату драйверов — на стенд, слой 2', 'Шину и плату на стенд, слой 2'],
    ['Силовой ключ B из лотка комплекта — в его гнездо', 'Ключ B из лотка в гнездо'],
    ['Отвёртка T20 (с пояса): затянуть 2 винта ключа B', 'T20: затянуть 2 винта ключа B'],
    ['Плату драйверов и шину со стенда — на место', 'Плату и шину на место'],
    ['Ключ 10: затянуть 4 гайки шины', 'Ключ 10: затянуть 4 гайки шины'],
    ['Крышку со стенда — на место', 'Крышку на место'],
    ['Отвёртка T20: затянуть 8 винтов крышки', 'T20: затянуть 8 винтов крышки'],
    [`Кнопка «Тест» над модулем: годен — модуль сдан, ${PIECE} кр`, 'Кнопка «Тест»']];
  const inHull = li => wp.at[li] === 'mod';
  const byDepth = [...LAYERS.keys()].sort((a, b) => LAYERS[b].depth - LAYERS[a].depth || a - b);   // the deepest layer first
  // the first layer over this one that is in the hull; of two, the one still held by its fasteners (the work of one tool together)
  const coverOf = li => { const c = LAYERS[li].under.filter(inHull); return c.find(x => wp.tight[x].some(Boolean)) ?? c[0]; };
  // What the module needs next on its way to the test, by the core's rules (a layer goes in and out only when nothing
  // covers it, and only with its fasteners out): the deepest layer that is missing goes back first; what covers its
  // place comes off before it; a layer that it will cover is driven tight before it goes in.
  function plan() {
    const free = li => { const c = coverOf(li); if (c !== undefined) return free(c); return wp.tight[li].some(Boolean) ? {do: 'loosen', li} : {do: 'off', li}; };
    const m = byDepth.find(li => !inHull(li));
    if (m !== undefined) {
      const c = coverOf(m);
      if (c !== undefined) return free(c);
      const below = byDepth.find(li => inHull(li) && LAYERS[li].under.includes(m) && wp.tight[li].some(t => !t));
      return below !== undefined ? {do: 'tighten', li: below} : {do: 'on', li: m};
    }
    const l = byDepth.find(li => wp.tight[li].some(t => !t));
    if (l === undefined) return {do: 'test'};
    const c = coverOf(l);
    return c !== undefined ? free(c) : {do: 'tighten', li: l};
  }
  // the step of the shift's order that an act belongs to (−1: outside the work of a shift, a deeper teardown)
  const STEP = {clock: 0, kit: 1, test: 12, loosen: {0: 2, 2: 4}, off: {0: 3, 1: 5, 2: 5}, on: {0: 10, 1: 8, 2: 8, [SB]: 6}, tighten: {0: 11, 2: 9, [SB]: 7}};
  const stepOf = (k, li) => typeof STEP[k] === 'number' ? STEP[k] : STEP[k] && li in STEP[k] ? STEP[k][li] : -1;
  // The next act for the hands, in words: what the plan wants, after what the hands hold now.
  function guide() {
    const tool = t => TOOL_ACC[t], d = li => LAYERS[li].depth;
    const G = {now: '', cur: -1, li: -1, want: null, count: ''};
    if (!H.clocked) return Object.assign(G, {now: 'Отметьтесь на проходной: E на считывателе у ворот цеха', cur: 0});
    if (!wp.mod) return Object.assign(G, {cur: 1, now: H.tool ? `Повесьте ${tool(H.tool)} на пояс (Q): комплект берут свободной рукой` : 'Возьмите комплект: E на ящике у стенда разборки'});
    const P = plan(), h = H.hand;
    G.cur = stepOf(P.do, P.li); G.li = P.li ?? -1;
    if (h !== null) {
      G.li = h;
      if (P.do === 'on' && P.li === h) return Object.assign(G, {cur: stepOf('on', h), now: `Поставьте ${ACC[LAYERS[h].key]} на место: E на модуле`});
      return Object.assign(G, {cur: stepOf('off', h), now: `Положите ${ACC[LAYERS[h].key]} на стенд, слой ${d(h)}: E на стенде${h === SB ? ' (или в лоток комплекта)' : ''}`});
    }
    if (P.do === 'test') return Object.assign(G, {now: 'Модуль собран: нажмите «Тест» на стенде проверки над модулем (E)'});
    const L = LAYERS[P.li], name = ACC[L.key];
    if (P.do === 'loosen' || P.do === 'tighten') {
      const want = P.do === 'tighten', U = UNIT(L.tool), done = wp.tight[P.li].filter(t => t === want).length;
      Object.assign(G, {want: want ? 'tight' : 'loose', count: `${done} из ${L.n}`});
      if (H.tool === L.tool) return Object.assign(G, {now: `${U[0][0].toUpperCase() + U[0].slice(1)} ${GEN[L.key]}: ${want ? 'затянуто' : 'выкручено'} ${done} из ${L.n} — держите E на ${U[1]} или на самой детали`});
      if (H.at[L.tool] === 'belt') return Object.assign(G, {now: `Возьмите ${tool(L.tool)} с пояса: клавиша ${H.belt.indexOf(L.tool) + 1}`});
      if (H.tool) return Object.assign(G, {now: `Повесьте ${tool(H.tool)} на пояс (Q): дальше — ${TOOL_LOW[L.tool]}`});
      return Object.assign(G, {now: `Возьмите ${tool(L.tool)} со щита инструмента: E на его контуре`});
    }
    if (H.tool) return Object.assign(G, {now: `Повесьте ${tool(H.tool)} на пояс (Q): чтобы ${P.do === 'off' ? 'снять' : 'взять'} ${name}, нужна свободная рука`});
    if (P.do === 'off') return Object.assign(G, {now: `Снимите ${name}: E на детали${L.n ? '' : ' (она на защёлках)'}`});
    return Object.assign(G, {now: wp.at[P.li] === 'kit' ? `Возьмите ${name} из лотка комплекта: E` : `Возьмите ${name} со стенда, слой ${d(P.li)}: E`});
  }
  // the shift's order with the marks, for the visor: [short words, done, now]
  const steps = () => { const G = guide(); return SHIFT.map(([, t], i) => [t, G.cur >= 0 && i < G.cur, i === G.cur]); };

  // The screen «Техкарта СМ-4» over each bench, on a mast over its back board. The bench of your hands has a screen of
  // its own that follows your work; the others share one screen painted once (the order, no marks): two textures in all.
  const CARD = {w: 1.1, h: 0.62, x: -0.4, y: 1.26, z: 0.42, px: 720};
  function paintCard(g, W, H0, G, b) {
    const k = H0 / 720, sz = n => Math.round(n * k), line = INK.line;
    g.fillStyle = 'rgba(11,17,23,0.95)'; g.fillRect(0, 0, W, H0);
    g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(3, 3, W - 6, H0 - 6);
    text(g, 'ТЕХКАРТА · СИЛОВОЙ МОДУЛЬ СМ-4', sz(26), sz(46), sz(30), INK.calm, {weight: 700});
    text(g, G ? `станок ${b + 1} · ваш` : 'порядок работы на верстаке', W - sz(26), sz(46), sz(22), INK.dim, {align: 'right'});
    // the next act
    g.fillStyle = G ? 'rgba(242,179,61,0.16)' : 'rgba(143,211,224,0.08)'; g.fillRect(sz(16), sz(64), W - sz(32), sz(78));
    text(g, G ? 'СЕЙЧАС' : 'КАК ЧИТАТЬ', sz(30), sz(92), sz(17), G ? INK.attention : INK.dim, {weight: 700});
    fitLines(g, G ? G.now + (G.count && !G.now.includes(G.count) ? ` · ${G.count}` : '') : 'Подойдите к своему станку на коврик перед модулем: всё на верстаке и на стенде в пределах руки',
      sz(30), sz(126), W - sz(60), sz(30), 1, G ? INK.attention : INK.text, 600);
    // the work of a shift
    const cx2 = Math.round(W * 0.53);
    text(g, 'СБОРКА — РАБОТА СМЕНЫ', sz(26), sz(180), sz(19), INK.dim, {weight: 700});
    let y = sz(212);
    SHIFT.forEach(([t], i) => {
      const done = G && G.cur >= 0 && i < G.cur, cur = G && i === G.cur;
      if (cur) { g.fillStyle = 'rgba(242,179,61,0.18)'; g.fillRect(sz(16), y - sz(22), cx2 - sz(30), sz(31)); }
      text(g, done ? '✓' : String(i + 1), sz(44), y, sz(19), done ? INK.ok : cur ? INK.attention : INK.dim, {align: 'right', weight: 700});
      fitLines(g, t + (cur && G.count ? ` · ${G.count}` : ''), sz(56), y, cx2 - sz(80), sz(19), 1, done ? INK.ok : cur ? INK.attention : INK.text, cur ? 700 : 500);
      y += sz(35);
    });
    text(g, 'E — взять, положить, нажать · держать E — крутить · Q — на пояс · 1–4 — с пояса', sz(26), H0 - sz(20), sz(16), INK.dim);
    // the whole teardown, by Alex's tiers
    text(g, 'ПОЛНАЯ РАЗБОРКА — ПО ЖЕЛАНИЮ, КАК В АНГАРЕ Т-3', cx2, sz(180), sz(19), INK.dim, {weight: 700});
    y = sz(210);
    for (let dd = 1; dd <= 4; dd++) {
      const ls = WORK.filter(li => LAYERS[li].depth === dd);
      text(g, `СЛОЙ ${dd}`, cx2, y, sz(17), INK.calm, {weight: 700});
      const rows = [];
      const stages = ls.filter(li => LAYERS[li].key.startsWith('stage'));
      for (const li of ls) {
        if (stages.length > 1 && li !== stages[0] && stages.includes(li)) continue;
        const L = LAYERS[li], many = stages.length > 1 && li === stages[0];
        const what = many ? 'Ключи A, B, C' : L.name, how = L.tool ? `${TOOL_LOW[L.tool]}, ${many ? 'по ' : ''}${L.n} ${UNIT(L.tool)[L.n === 1 ? 2 : L.n < 5 ? 3 : 4]}` : 'на защёлках, без инструмента';
        // out: none of them in the hull (the stage B of a kit lies in its tray); off: taken off onto the stand or held
        const set = many ? stages : [li], off = G ? set.filter(x => wp.at[x] === 'stand' || wp.at[x] === 'hand').length : 0, hot = G && set.includes(G.li);
        const out = G && set.every(x => !inHull(x)), word = many ? 'сняты' : L.key === 'sensor' ? 'снят' : 'снята';
        rows.push([`${what} — ${how}${out ? ` · ${word}` : off ? ` · снято ${off} из ${set.length}` : ''}`, hot ? INK.attention : out ? INK.ok : INK.text, hot]);
      }
      for (const [t, c, hot] of rows) { fitLines(g, t, cx2 + sz(78), y, W - cx2 - sz(100), sz(17), 1, c, hot ? 700 : 500); y += sz(25); }
      y += sz(6);
    }
    fitLines(g, 'Снимать сверху вниз, слой за слоем: деталь ложится на ярус стенда своего слоя. Собирать — в обратном порядке. Комплект сдают таким, каким он пришёл.',
      cx2, y + sz(4), W - cx2 - sz(26), sz(15), 3, INK.dim, 500);
    // the module from above, as the worker sees it: the far side up, his right hand (west) to the right
    const px = sz(290), ox = cx2 + (W - cx2) / 2, oy = H0 - sz(120);
    const P2 = (x, z) => [ox - x * px, oy - z * px];
    g.strokeStyle = INK.dim; g.lineWidth = 2; { const [a, c] = P2(MOD.w / 2, MOD.d / 2), [b2, d2] = P2(-MOD.w / 2, -MOD.d / 2); g.strokeRect(a, c, b2 - a, d2 - c); }
    const colour = {alu: '#b4bcc4', pcb: '#2f7d4f', copper: '#c27a45', black: '#3a4048', blue: '#3f6fb0'};
    for (const li of byDepth) {
      const L = LAYERS[li], [[x, , z], [sx, , sz2], mat] = SLOT_BOX[L.key], here = !G || inHull(li);
      if (!here || L.key === 'cover') continue;
      const [a, c] = P2(x + sx / 2, z + sz2 / 2), [b2, d2] = P2(x - sx / 2, z - sz2 / 2);
      g.globalAlpha = 0.75; g.fillStyle = colour[mat] || '#56616c'; g.fillRect(a, c, b2 - a, d2 - c); g.globalAlpha = 1;
      if (G && li === G.li) { g.strokeStyle = INK.attention; g.lineWidth = 3; g.strokeRect(a, c, b2 - a, d2 - c); }
    }
    if (!G || inHull(KI.cover)) { const [a, c] = P2(MOD.w / 2 - 0.01, MOD.d / 2 - 0.01), [b2, d2] = P2(-MOD.w / 2 + 0.01, -MOD.d / 2 + 0.01); g.strokeStyle = G && G.li === KI.cover ? INK.attention : INK.calm; g.lineWidth = 2; g.setLineDash && g.setLineDash([6, 5]); g.strokeRect(a, c, b2 - a, d2 - c); g.setLineDash && g.setLineDash([]); }
    for (const li of WORK) {
      if (G && !inHull(li)) continue;
      FASTEN[LAYERS[li].key].forEach((f, n) => {
        const [x, y2] = P2(f[0], f[2]), tight = !G || wp.tight[li][n], hot = G && li === G.li && G.want && (G.want === 'tight') !== tight;
        g.beginPath(); g.arc(x, y2, hot ? sz(7) : sz(4), 0, Math.PI * 2);
        if (tight) { g.fillStyle = hot ? INK.attention : INK.text; g.fill(); } else { g.strokeStyle = hot ? INK.attention : INK.dim; g.lineWidth = 2; g.stroke(); }
      });
    }
    text(g, 'ВИД СВЕРХУ · ● затянут  ○ выкручен', ox, oy + sz(MOD.d / 2 * 290) + sz(26), sz(14), INK.dim, {align: 'center'});
  }
  // a line, cut to `n` lines in `w` (the rest with an ellipsis)
  function fitLines(g, s, x, y, w, size, n, color, weight) {
    g.font = `${weight} ${size}px "Segoe UI", "IBM Plex Sans", Inter, Arial, sans-serif`;
    const out = []; let cur = '';
    for (const word of String(s).split(' ')) { const t = cur ? cur + ' ' + word : word; if (g.measureText(t).width > w && cur) { out.push(cur); cur = word; } else cur = t; }
    if (cur) out.push(cur);
    if (out.length > n) { out.length = n; out[n - 1] += ' …'; }
    out.forEach((t, i) => text(g, t, x, y + i * size * 1.25, size, color, {weight}));
    return y + out.length * size * 1.25;
  }
  const cardMat = (() => { const p = panel(THREE, CARD.w, CARD.h, CARD.px, {depthTest: true, order: 2}); p.paint((g, W, H0) => paintCard(g, W, H0, null, -1)); return p.mesh.material; })();
  const live = panel(THREE, CARD.w, CARD.h, CARD.px, {depthTest: true, order: 2});
  live.mesh.rotation.y = Math.PI; scene.add(live.mesh); live.mesh.visible = false;
  const cards = benchKit.map((K, b) => {
    const m = new THREE.Mesh(live.mesh.geometry, cardMat); m.renderOrder = 2; m.frustumCulled = false;
    m.position.set(BENCH[b].x + CARD.x, 0.9 + CARD.y, BENCH[b].z + CARD.z); m.rotation.y = Math.PI; m.userData = {kind: 'wp', b, what: 'card'};
    scene.add(m); pick.push(m);
    put(K.g, CARD.x, 0.9 + 0.05, CARD.z + 0.03, 0.05, 0.1, 0.04, M.steel);   // the mast from the top of the back board
    put(K.g, CARD.x, CARD.y, CARD.z + 0.02, CARD.w + 0.04, CARD.h + 0.04, 0.02, M.dark);   // the frame of the screen
    return m;
  });
  let cardSig = '', cardAt = -1;
  // the screen of your bench follows your hands: painted again only when something of the work changed
  function paintLive() {
    const b = mine(), on = b >= 0 && !!me();
    if (b !== cardAt) {
      cards.forEach((m, i) => { m.visible = !(on && i === b); });
      cardAt = b; cardSig = '';
      if (on) { live.mesh.position.copy(cards[b].position); live.mesh.userData = cards[b].userData; }
      live.mesh.visible = on;
      const i = pick.indexOf(live.mesh); if (on && i < 0) pick.push(live.mesh); else if (!on && i >= 0) pick.splice(i, 1);
    }
    if (!on) return;
    const sig = [H.clocked, wp.mod, wp.at.join(), wp.tight.map(t => t.map(Number).join('')).join('/'), H.tool, H.belt.join(), H.hand].join('|');
    if (sig === cardSig) return;
    cardSig = sig; live.paints = (live.paints || 0) + 1;
    live.paint((g, W, H0) => paintCard(g, W, H0, guide(), b));
  }

  // ---------- the loader and the two trucks ----------
  const P2 = (x, z) => new V3(x, 0, z);
  function mover(g, v, half) {
    const solid = {x1: 0, x2: 0, y1: 0, y2: 2.4, z1: 0, z2: 0};
    solids.push(solid);
    return {g, v, half, solid, path: [], carry: 0};
  }
  // one step along the path; true when the last point is reached
  function go(m, dt) {
    let left = m.v * dt;
    while (m.path.length && left > 0) {
      const a = m.g.position, b = m.path[0], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > 1e-6) m.g.rotation.y = Math.atan2(dx, dz);
      if (d <= left) { a.x = b.x; a.z = b.z; left -= d; m.path.shift(); } else { a.x += dx / d * left; a.z += dz / d * left; left = 0; }
    }
    place(m);
    return !m.path.length;
  }
  function place(m) {
    const along = Math.abs(Math.cos(m.g.rotation.y)) > 0.7, hx = along ? m.half[0] : m.half[1], hz = along ? m.half[1] : m.half[0], p = m.g.position, on = m.g.visible;
    Object.assign(m.solid, {x1: p.x - hx, x2: p.x + hx, z1: p.z - hz, z2: p.z + hz, y1: on ? 0 : -9, y2: on ? 2.4 : -9});
  }
  function truck(mat, len, data) {
    const g = new THREE.Group(); g.userData = data; scene.add(g);
    put(g, 0, 1.0, -1.15, 2.4, 0.3, len - 2.3, M.steel);
    put(g, 0, 1.6, len / 2 - 1.1, 2.4, 2.2, 2.2, mat); put(g, 0, 2.1, len / 2 - 0.02, 2.0, 0.8, 0.06, M.glass);
    for (const z of [len / 2 - 1.2, -len / 2 + 1.2, -len / 2 + 2.6]) for (const x of [-1.05, 1.05]) put(g, x, 0.45, z, 0.35, 0.9, 0.9, M.dark);
    for (const x of [-0.8, 0.8]) put(g, x, 1.0, len / 2 + 0.02, 0.4, 0.2, 0.05, S.kit.NIGHT.lamp);
    g.traverse(o => { o.userData = data; });
    pick.push(g);
    return g;
  }
  // the truck with kits: from the city up the east lane to the plaza, and round the plaza back
  const SUP = {gate: P2(11.5, 252), stop: P2(11.5, 23), away: [P2(11.5, 16), P2(20, 16), P2(20, 36), P2(12.2, 44), P2(12.2, 252)]};
  const supply = mover(truck(M.truck, 9, {kind: 'truck'}), 14, [1.25, 4.6]);
  const supLoad = Array.from({length: 10}, (_, i) => put(supply.g, -0.6 + (i % 2) * 1.2, 1.53, -3.7 + Math.floor(i / 2) * 1.25, 1.1, 0.75, 0.62, M.hull, {kind: 'truck'}));
  Object.assign(supply, {state: 'none', left: 0}); supply.g.visible = false; supply.g.position.copy(SUP.gate);
  // The truck to the dock: down the avenue, in at the dock door, round inside the dock and back up the lane of the
  // supply truck (both go north there). Its lanes keep east of line 1 of the tram (`transit-scene.mjs`: the
  // northbound track to x 5,8, the platform of the works gate to x 7,7 and z 37,5): it stands south of that
  // platform, goes down x 7,6 and comes back up x 11,5; before the tram line it stood on the place of the platform
  // and came back up x 3,5, where the northbound track now lies.
  const OUT = {park: P2(7.6, 46), dock: [P2(7.6, 134), P2(26, 134), P2(30.5, 136)], back: [P2(30.5, 150), P2(26, 154), P2(11.5, 154), P2(11.5, 44), P2(9.6, 40), P2(7.6, 43), P2(7.6, 46)]};
  const out = mover(truck(M.truckOut, 9, {kind: 'truck', out: true}), 14, [1.25, 4.6]);
  const outLoad = Array.from({length: 24}, (_, i) => put(out.g, -0.7 + (i % 3) * 0.7, 1.38 + Math.floor(i / 12) * 0.44, -3.9 + (Math.floor(i / 3) % 4) * 1.25, 0.6, 0.42, 0.5, M.crate, {kind: 'truck', out: true}));
  Object.assign(out, {state: 'parked', load: 0, idle: 0}); out.g.position.copy(OUT.park); out.g.rotation.y = 0;
  // the loader
  const forkG = new THREE.Group(); forkG.userData = {kind: 'fork'}; scene.add(forkG);
  put(forkG, 0, 0.75, -0.3, 1.1, 1.1, 1.5, M.fork); put(forkG, 0, 1.75, -0.5, 1.0, 0.1, 1.0, M.dark);
  for (const x of [-0.4, 0.4]) { put(forkG, x, 1.3, 0.55, 0.1, 2.5, 0.1, M.steel); put(forkG, x, 0.12, 1.0, 0.12, 0.06, 0.9, M.steel); }
  const forkLoad = {kits: put(forkG, 0, 0.92, 1.05, 1.1, 1.5, 0.62, M.hull), mods: put(forkG, 0, 0.75, 1.05, 1.3, 1.2, 0.9, M.crate)};
  forkG.traverse(o => { o.userData = forkG.userData; }); pick.push(forkG);
  const N = {home: P2(8.9, 9.3), gin: P2(7, 10.5), gout: P2(7, 14.5), lane: P2(9.25, 17.5), sup: P2(9.25, 23), mod: P2(10.1, 46), a1: P2(7, -3.2), a2: P2(3.2, -3.2), store: P2(3.2, -6.4), rack: P2(9.3, 10.9)};
  const fork = mover(forkG, 5, [0.6, 1.3]);
  Object.assign(fork, {job: null, what: '', wait: 0}); forkG.position.copy(N.home); forkG.rotation.y = Math.PI;
  // the runner's tug: a small electric tractor with a flat trailer; it waits by the store, loads there and drives the
  // lanes in front of the benches (row 1 at z −0.9, row 2 at z 5.0, joined by the aisle at x −7), stopping by each
  // crate it brings kits to. Off the ways the body walks (the gate, the aisle at z 4, the stairs).
  const tugG = new THREE.Group(); tugG.userData = {kind: 'tug'}; scene.add(tugG);
  put(tugG, 0, 0.45, 0.45, 0.8, 0.6, 0.7, M.tug); put(tugG, 0, 1.0, 0.25, 0.7, 0.05, 0.5, M.dark); put(tugG, 0, 0.7, 0.62, 0.5, 0.35, 0.05, M.glass);
  put(tugG, 0, 0.3, -0.45, 0.8, 0.08, 1.0, M.steel);
  for (const [x, z] of [[-0.38, 0.55], [0.38, 0.55], [-0.38, -0.7], [0.38, -0.7]]) put(tugG, x, 0.16, z, 0.1, 0.32, 0.32, M.dark);
  const tugLoad = Array.from({length: 6}, (_, i) => put(tugG, -0.2 + (i % 2) * 0.4, 0.5, -0.8 + Math.floor(i / 2) * 0.32, 0.36, 0.3, 0.28, M.hull));
  tugG.traverse(o => { o.userData = tugG.userData; }); pick.push(tugG);
  const T = {home: P2(-1.6, -7.2), load: P2(-1.6, -8.2), lane1: -0.9, lane2: 5.0, cross: -7};
  const tug = mover(tugG, 3, [0.45, 0.95]);
  Object.assign(tug, {queue: [], load: [], wait: 0, stage: 'home'});
  tugG.position.copy(T.home); tugG.rotation.y = Math.PI;
  const pend = Array(BENCH.length).fill(0);   // kits the model put in a crate that the tug has not brought yet
  const crateSeen = b => Math.max(0, shop.s.crate[b] - pend[b]);
  const crateAt = b => P2(BENCH[b].x - 1.4, b < 4 ? T.lane1 : T.lane2);
  // a loop from the store past the crates of `load` (row 1 west to east, then row 2) and back to the store
  function tugRoute(load) {
    const r1 = load.filter(x => x.bench < 4).sort((a, b) => BENCH[a.bench].x - BENCH[b.bench].x), r2 = load.filter(x => x.bench >= 4).sort((a, b) => BENCH[a.bench].x - BENCH[b.bench].x);
    const legs = [];
    let at = P2(T.home.x, T.lane1);
    legs.push({path: [at.clone()], drop: null});
    for (const x of r1) { const p = crateAt(x.bench); legs.push({path: [p], drop: x}); at = p; }
    if (r2.length) {
      legs.push({path: [P2(T.cross, T.lane1), P2(T.cross, T.lane2)], drop: null});
      for (const x of r2) { const p = crateAt(x.bench); legs.push({path: [p], drop: x}); }
      legs.push({path: [P2(T.cross, T.lane2), P2(T.cross, T.lane1)], drop: null});
    }
    legs.push({path: [P2(T.home.x, T.lane1), T.home.clone()], drop: null});
    return legs;
  }
  function moveTug(dt) {
    if (tug.wait > 0) { tug.wait -= dt; return; }
    if (tug.stage === 'home') {
      if (!tug.queue.length) return;
      tug.stage = 'loading'; tug.path = [T.load.clone()]; return;
    }
    if (tug.stage === 'loading') {
      if (!go(tug, dt)) return;
      tug.load = tug.queue.splice(0, tug.queue.length); tug.legs = tugRoute(tug.load); tug.stage = 'run'; tug.path = tug.legs[0].path.map(v => v.clone()); tug.wait = 0.6; return;
    }
    if (!go(tug, dt)) return;
    const leg = tug.legs.shift();
    if (leg.drop) { pend[leg.drop.bench] = Math.max(0, pend[leg.drop.bench] - leg.drop.k); tug.load = tug.load.filter(x => x !== leg.drop); tug.wait = 0.5; W.feeds++; }
    if (tug.legs.length) tug.path = tug.legs[0].path.map(v => v.clone());
    else { tug.stage = 'home'; tugG.rotation.y = Math.PI; }
  }
  const W = {rack: 0, pending: 0, supply, out, fork, tug, trips: 0, runs: 0, loaders: 0, feeds: 0};
  const notes = [];   // lines for the visor of a worker: the bell of the shift
  const cp = list => list.map(v => v.clone());
  // what the loader does next: kits first, then modules to the truck, then home
  function nextJob() {
    if (supply.state === 'parked' && supply.left > 0) return [
      [cp([N.gin, N.gout, N.lane, N.sup]), () => { const k = Math.min(4 * PALLET, supply.left); supply.left -= k; fork.carry = k; fork.what = 'kits'; }],
      [cp([N.lane, N.gout, N.gin, N.a1, N.a2, N.store]), () => { W.pending -= fork.carry; fork.carry = 0; W.trips++; }],
      [cp([N.a2, N.a1, N.gin]), null]];
    // `what` is 'mods' from the start of a run with modules to their drop on the truck, and the truck waits for it; until
    // 17.12.2026 it stayed 'mods' after the drop, and the truck then went only full (24), which at a game hour of 30 s is
    // not before the evening: it went at all only when the kits came between two runs of modules
    if (out.state === 'parked' && W.rack >= 6 && out.load < 24) return fork.what = 'mods', [
      [cp([N.rack]), () => { const k = Math.min(12, W.rack, 24 - out.load); W.rack -= k; fork.carry = k; fork.what = 'mods'; }],
      [cp([N.gin, N.gout, N.lane, N.mod]), () => { out.load += fork.carry; fork.carry = 0; fork.what = ''; out.idle = 0; W.loaders++; }],
      [cp([N.lane, N.gout, N.gin]), null]];
    if (fork.g.position.distanceTo(N.home) > 0.1) return [[cp([N.home]), () => { fork.g.rotation.y = Math.PI; }]];
    return null;
  }
  function moveFork(dt) {
    if (fork.wait > 0) { fork.wait -= dt; return; }
    if (!fork.job) { fork.job = nextJob(); if (!fork.job) return; fork.path = fork.job[0][0]; }
    if (!go(fork, dt)) return;
    const done = fork.job.shift();
    if (done[1]) { done[1](); fork.wait = 0.6; }
    if (fork.job.length) fork.path = fork.job[0][0]; else fork.job = null;
  }
  function moveTrucks(dt) {
    if (supply.state === 'coming' && go(supply, dt)) supply.state = 'parked';
    else if (supply.state === 'parked' && supply.left <= 0 && !fork.carry) { supply.state = 'leaving'; supply.path = cp(SUP.away); }
    else if (supply.state === 'leaving' && go(supply, dt)) { supply.state = 'none'; supply.g.visible = false; place(supply); }
    if (out.state === 'parked') {
      out.idle += dt;
      if (out.load >= 24 || (out.load > 0 && out.idle > 8 && fork.what !== 'mods')) { out.state = 'out'; out.path = cp(OUT.dock); }
    } else if (out.state === 'out' && go(out, dt)) { S.dock.arrived = Math.min(48, S.dock.arrived + out.load); out.load = 0; out.state = 'back'; out.path = cp(OUT.back); W.runs++; }
    else if (out.state === 'back' && go(out, dt)) { out.state = 'parked'; out.idle = 0; out.g.rotation.y = 0; }
  }
  // what the shop model says happened
  function onEvent(e) {
    if (e.type === 'truck') {
      W.pending += e.n;
      Object.assign(supply, {state: 'coming', left: e.n, path: [SUP.stop.clone()]});
      supply.g.visible = true; supply.g.position.copy(SUP.gate); supply.g.rotation.y = Math.PI;
    } else if (e.type === 'made' && !e.scrap) W.rack++;
    else if (e.type === 'feed') { pend[e.bench] += e.k; const q = tug.queue.find(x => x.bench === e.bench); if (q) q.k += e.k; else tug.queue.push({bench: e.bench, k: e.k}); }
  }
  let lastDay = -1;
  function tick({dt, pace, snap}) {
    const day = shop.day();
    if (day !== lastDay) { lastDay = day; W.rack = 0; }   // what the truck did not take by 06:00 is in the count of the dock
    if (snap) {   // a time-lapse: the vehicles stand, the counts are the model's
      W.pending = 0; supply.left = 0; fork.carry = 0; fork.what = ''; fork.job = null; fork.g.position.copy(N.home);
      pend.fill(0); tug.queue = []; tug.load = []; tug.legs = []; tug.path = []; tug.stage = 'home'; tug.wait = 0; tugG.position.copy(T.home); tugG.rotation.y = Math.PI;
      if (supply.state !== 'none') { supply.state = 'none'; supply.g.visible = false; }
      if (out.state !== 'parked') { out.state = 'parked'; out.g.position.copy(OUT.park); out.g.rotation.y = 0; }
      S.dock.arrived = S.SHIP.state === 'docked' ? Math.min(48, D.dock.cap, shop.s.today.made - shop.s.today.scrap) : 0;
      out.load = 0; W.rack = 0;
      place(supply); place(out); place(fork); place(tug);
    } else { moveFork(dt * pace); moveTrucks(dt * pace); moveTug(dt * pace); }
    kits.count = Math.max(0, Math.min(STORE_CAP, shop.s.stock - W.pending));
    rackBoxes.forEach((m, i) => { m.visible = i < W.rack; });
    supLoad.forEach((m, i) => { m.visible = i < Math.ceil(supply.left / PALLET); });
    outLoad.forEach((m, i) => { m.visible = i < out.load; });
    forkLoad.kits.visible = fork.carry > 0 && fork.what === 'kits'; forkLoad.mods.visible = fork.carry > 0 && fork.what === 'mods';
    const onTug = tug.stage === 'run' ? tug.load.reduce((a, x) => a + x.k, 0) : 0;
    tugLoad.forEach((m, i) => { m.visible = i < Math.min(6, onTug); });
    // the crates by the benches: as high as the kits in them (an empty one is a low tray the eyes still find)
    benchKit.forEach((K, b) => { const n = crateSeen(b); K.inCrate.forEach((m, i) => { m.visible = i < n; }); });
    const p = me();
    if (p) {
      const on = p.state === 'staff' && p.duty;
      if (on !== H.on) {
        if (on) notes.push(`Ваша смена ${p.shift} началась: станок ${p.bench + 1}.${H.clocked ? '' : ' Отметьтесь на проходной.'}`);
        else if (H.on !== undefined) notes.push(p.state === 'clinic' ? 'Травма: вы в медпункте. Смена для вас кончилась.' : `Смена кончилась.${H.clocked ? ' Отметьтесь на проходной на выходе.' : ''}`);
        H.on = on;
      }
    }
    // the benches: the people of the model, and your own hands
    const at = {}; for (const p of shop.staff()) if (p.duty && p.bench >= 0 && !p.byHand) at[p.bench] = p;
    const b = mine();
    BENCH.forEach((_, i) => {
      const K = benchKit[i], own = i === b, st = own ? wp : stageOf(at[i]);
      if (own || st !== K.last) draw(i, st, dt, own);
      K.last = own ? null : st;
      for (const t of K.board) show(t.model, !(own && H.at[t.tool] !== 'board'));   // the tool you took is off its board
    });
    paintLive();
    // what your hands hold, in the first-person view
    for (const [li, g] of inHand) show(g, H.hand === li);
    const belt = H.belt;
    for (const t of TOOLS) {
      const g = carried[t], at = b >= 0 ? H.at[t] : 'board';
      show(g, at !== 'board');
      if (at === 'hand') { g.position.set(0.24, -0.26, -0.5); g.rotation.set(0.2 - H.turn * 0.6, 0, H.turn * 6); }
      else if (at === 'belt') { g.position.set(-0.3 + belt.indexOf(t) * 0.08, -0.3, -0.55); g.rotation.set(-Math.PI / 2.4, 0, 0); }
    }
  }
  return {W, H, wp, LAYERS, pick, notes, label, use, press, hold, clock, onEvent, tick, benchKit, me, mine, turnS, steps, handLine, guide, plan, SHIFT, live, cards,
    STAND, TIER, MAT, lanes: {supply: SUP, out: OUT}, vehicles: [supply, out, fork, tug], N, kits, stageOf, crateSeen};
}
