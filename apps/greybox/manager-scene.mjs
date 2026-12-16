// The middle level, a test bench (Misha's slice; vision proposal of PR #67). The page `manager.html` and
// its entry `manager.mjs` load this module; `manager-check.mjs` plays it in Node. One shop at real scale:
// the assembly floor with eight benches and, over it, the manager's office, a glazed mezzanine with the
// holotable. The model of people and shifts is `manager-model.mjs`.
//
// What the player sees and does, and the rule each part keeps:
// - The holotable (BODY-3: a carrier in the world). Over it a 1:25 hologram of the shop, live: who stands
//   where, how tired. Around it a ring of four sectors, shifts A, B, C and «Отдых», with a figurine for
//   every person. Take a figurine by hand (E) and put it in another sector: the plan changes now, the
//   person works the new shift from the next 06:00 (BODY-2, the planning exception: hands change the plan,
//   people do the work).
// - The stack of decisions on a lectern by the table: the goal from the post above on top («raise
//   output»), the options on the card; later cards come from the shop itself (the shift master, the
//   people). Look at an option and press E (BODY-2: within reach).
// - The strategic view (V): a retinal projection of the visor, anywhere. The camera stays in the eyes
//   (BODY-1); the world dims but stays and goes on (WORLD-3); the eyes run over the projection with the
//   mouse while the head stays; a step or another person close by folds it (the body is still in the
//   world, BODY-3).
// - The result is down on the floor, after game time: slow arms and bent backs at the benches, drooping
//   eyelids, scrap in the trays, new people in orange vests at the gate. From the office you see backs;
//   to see faces, walk down the stairs (WORLD-4: one place, no mode).
//
// One post above (the mayor of the district, `district-model.mjs`): the same three carriers at another scale.
// - A lever on the edge of the table turns the hologram from the shop to the district: the shop, the dock,
//   the housing, the labour exchange, the clinic. The ring then holds the manager's chair and the people who
//   can take it; a figurine put on the chair is an appointment, and the person takes over in an hour.
// - The lectern and the visor show the stack of the post you hold. The visor has both views; the view of a
//   post that is not yours is for looking only.
// - The mayor's result is on the same floor: the manager he chose stands at the table in the office, and
//   what the dock did not take lies in crates by the gate.
//
// Bench only, marked: which post you hold is a button of the start menu (?post=mayor); the time speed (T: ×1, ×5, ×20, ×60; from ×5 on the floor is a time-lapse: people do not
// walk, they are where they should be) and ?at=HOURS, ?seed=N. Who gets the strategic
// view (a grade or a post) is an open question; here the button is simply there.
import { panel, text, INK } from './devices.mjs';
import { BENCHES, REGIMES, REGIME_NAME, clockOf, dayOf } from './manager-model.mjs';
import { createDistrict } from './district-model.mjs';
import { buildSettlement } from './settlement-scene.mjs';

export function run({THREE, canvas, ui, size, search = '', pixelRatio = 1, makeCanvas}) {
  const Q = new URLSearchParams(search);
  const district = createDistrict(Number(Q.get('seed')) || 7);
  const shop = district.shop, D = district.d;
  const mayor = () => D.post === 'mayor';
  if (Q.get('post') === 'mayor') district.setPost('mayor');
  const SPEEDS = [1, 5, 20, 60];
  let speed = SPEEDS.includes(Number(Q.get('speed'))) ? Number(Q.get('speed')) : 1;
  const HOUR_S = 6;                      // real seconds in a game hour at ×1
  if (Number(Q.get('at')) > 0) district.advance(Number(Q.get('at')));
  let tNow = 0;

  // ---------- renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, logarithmicDepthBuffer: true});   // as «Первый день»: 3 cm to 600 km in one view
  renderer.setPixelRatio(Math.min(2, pixelRatio));
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f141b);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.03, 6e5);   // far enough for the megacity and the station over it
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // ---------- materials and helpers ----------
  const lam = c => new THREE.MeshLambertMaterial({color: c});
  const M = {
    floor: lam(0x4f555c), wall: lam(0x39414a), office: lam(0x2b333c), slab: lam(0x313840), steel: lam(0x6b7177),
    bench: lam(0x5d6268), benchTop: lam(0x8c9196), yellow: lam(0xd8b23a), dark: lam(0x1d2329), table: lam(0x232a31),
    glass: new THREE.MeshBasicMaterial({color: 0x8fd3e0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide}),
    holo: new THREE.MeshBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false}),
    holoLine: new THREE.LineBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false}),
    module: lam(0xb8c7d3), scrap: lam(0xd8533f), skin: lam(0xc9a487), legs: lam(0x2a2f36),
  };
  const solids = [];   // boxes the body cannot enter: {x1,x2,y1,y2,z1,z2}
  const floors = [];   // walkable tops: {x1,x2,z1,z2,h(x,z)}
  const blockers = []; // meshes that stop the eyes
  function box(x1, y1, z1, x2, y2, z2, mat, o = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1), mat);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    scene.add(m);
    if (o.collide !== false) solids.push({x1, x2, y1, y2, z1, z2});
    blockers.push(m);
    return m;
  }
  const deco = (x1, y1, z1, x2, y2, z2, mat) => box(x1, y1, z1, x2, y2, z2, mat, {collide: false});

  // ---------- the shop: 30 × 24 m, 9 m high ----------
  const X1 = -15, X2 = 15, Z1 = -12, Z2 = 12, HALL_H = 9;
  deco(X1, -0.2, Z1, X2, 0, Z2, M.floor);
  floors.push({x1: X1, x2: X2, z1: Z1, z2: Z2 + 2, h: () => 0});
  box(X1 - 0.3, 0, Z1, X1, HALL_H, Z2, M.wall);
  box(X2, 0, Z1, X2 + 0.3, HALL_H, Z2, M.wall);
  box(X1, 0, Z1 - 0.3, X2, HALL_H, Z1, M.wall);
  // the south wall with the gate (проходная) in the middle: two posts and a passage out to the settlement
  box(X1, 0, Z2, -1.6, HALL_H, Z2 + 0.3, M.wall);
  box(1.6, 0, Z2, X2, HALL_H, Z2 + 0.3, M.wall);
  deco(-1.6, 3, Z2, 1.6, HALL_H, Z2 + 0.3, M.wall);
  box(-1.6, 0, Z2 - 0.45, -0.9, 1.0, Z2 - 0.3, M.steel);
  box(0.9, 0, Z2 - 0.45, 1.6, 1.0, Z2 - 0.3, M.steel);
  deco(X1, HALL_H, Z1, X2, HALL_H + 0.2, Z2, M.dark);
  // yellow walkway lines: the aisle between the rows and the path to the gate
  deco(-13, 0.005, 3.9, 13, 0.012, 4.1, M.yellow);
  deco(-0.1, 0.005, 4, 0.1, 0.012, 11.6, M.yellow);

  // ---------- the office: a glazed mezzanine over the north of the floor ----------
  const OF = {x1: -6, x2: 6, z1: Z1, z2: -5, y: 4, top: 7.2};
  deco(OF.x1, OF.y - 0.3, OF.z1, OF.x2, OF.y, OF.z2, M.slab);
  deco(OF.x1, OF.y - 0.002, OF.z1, OF.x2, OF.y + 0.004, OF.z2, M.office);
  floors.push({x1: OF.x1, x2: OF.x2, z1: OF.z1, z2: OF.z2, h: () => OF.y});
  deco(OF.x1, OF.top, OF.z1, OF.x2, OF.top + 0.2, OF.z2, M.slab);
  box(OF.x1 - 0.2, OF.y, OF.z1, OF.x1, OF.top, OF.z2, M.office);                 // the west wall
  box(OF.x2, OF.y, OF.z1, OF.x2 + 0.2, OF.top, -11.4, M.office);                 // the east wall, a door at z −11.4..−10.2
  box(OF.x2, OF.y, -10.2, OF.x2 + 0.2, OF.top, OF.z2, M.office);
  deco(OF.x2, 6.4, -11.4, OF.x2 + 0.2, OF.top, -10.2, M.office);
  // the glass front over the floor, with mullions and a rail
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(OF.x2 - OF.x1, OF.top - OF.y), M.glass);
  glass.position.set(0, (OF.y + OF.top) / 2, OF.z2); scene.add(glass);
  solids.push({x1: OF.x1, x2: OF.x2, y1: OF.y, y2: OF.top, z1: OF.z2 - 0.05, z2: OF.z2 + 0.05});
  for (let x = OF.x1; x <= OF.x2 + 0.01; x += 3) deco(x - 0.04, OF.y, OF.z2 - 0.04, x + 0.04, OF.top, OF.z2 + 0.04, M.steel);
  deco(OF.x1, OF.y + 1.0, OF.z2 - 0.05, OF.x2, OF.y + 1.06, OF.z2 + 0.05, M.steel);
  for (const x of [OF.x1, 0, OF.x2]) box(x - 0.2, 0, OF.z2 - 0.4, x + 0.2, OF.y - 0.3, OF.z2, M.steel);
  // the landing and the stairs down along the north wall
  floors.push({x1: 6, x2: 8, z1: Z1, z2: -9.6, h: () => OF.y});
  deco(6, OF.y - 0.3, Z1, 8, OF.y, -9.6, M.slab);
  box(6, OF.y, -9.65, 8, OF.y + 1.05, -9.55, M.steel);
  box(7.95, OF.y, -10.6, 8.05, OF.y + 1.05, -9.6, M.steel);
  const ST = {x1: 8, x2: 14, z1: Z1, z2: -10.6};
  floors.push({x1: ST.x1, x2: ST.x2, z1: ST.z1, z2: ST.z2, h: x => Math.max(0, OF.y * (1 - (x - ST.x1) / (ST.x2 - ST.x1)))});
  for (let i = 0; i < 20; i++) {
    const xa = ST.x1 + i * 0.3, y = OF.y * (1 - (i + 1) / 20);
    deco(xa, 0, ST.z1, xa + 0.3, Math.max(0.02, y + 0.2), ST.z2, M.slab);
  }
  box(ST.x1, 0, ST.z2 - 0.05, 13.2, OF.y + 1.05, ST.z2 + 0.05, M.steel);
  // the board under the office, for the floor: time, output, scrap, regime
  const board = panel(THREE, 7, 1.1, 300, {depthTest: true, order: 2});
  board.mesh.position.set(0, 3.05, OF.z2 + 0.06);
  scene.add(board.mesh);

  // ---------- everything outside the gate: the settlement, the town hall, the megacity on the horizon ----------
  const S = buildSettlement({THREE, scene, solids, floors, blockers, panel, text, INK, camera, makeCanvas});

  // ---------- the benches ----------
  const BX = [-10.5, -3.5, 3.5, 10.5], BZ = [1, 7];
  const BENCH = Array.from({length: BENCHES}, (_, b) => {
    const x = BX[b % 4], z = BZ[Math.floor(b / 4)];
    box(x - 1, 0, z - 0.4, x + 1, 0.86, z + 0.4, M.bench);
    deco(x - 1.02, 0.86, z - 0.42, x + 1.02, 0.9, z + 0.42, M.benchTop);
    deco(x - 0.5, 0.9, z + 0.2, x - 0.1, 1.15, z + 0.38, M.steel);          // a fixture
    const tray = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), M.module);
      m.position.set(x + 0.25 + (i % 5) * 0.15, 0.95, z - 0.08 + Math.floor(i / 5) * 0.17);
      m.visible = false; scene.add(m); tray.push(m);
    }
    return {x, z, stand: new THREE.Vector3(x, 0, z - 0.85), tray, count: 0, who: 0};
  });

  // ---------- lights: the floor goes dark when nobody works ----------
  scene.add(new THREE.HemisphereLight(0xc9d8e6, 0x3a3e44, 1.6));
  const hallLights = [];
  for (const x of [-7, 7]) for (const z of [1, 7]) {
    const l = new THREE.PointLight(0xfff1dc, 14, 26, 1.2);
    l.position.set(x, 8.2, z); scene.add(l); hallLights.push(l);
    deco(x - 1.5, 8.6, z - 0.15, x + 1.5, 8.7, z + 0.15, new THREE.MeshBasicMaterial({color: 0xfff1dc}));
  }
  const officeLight = new THREE.PointLight(0xffd9a8, 10, 14, 1.4);
  officeLight.position.set(0, 6.8, -8.5); scene.add(officeLight);

  // ---------- the holotable ----------
  // The shop manager's table stands in the office over the shop, the mayor's in the town hall, 150 m up.
  // Both are there always; the live part (hologram, ring, figurines, lever, the stack) hangs in `kit`,
  // which stands in the office of the post you hold. Inside the kit the numbers are those of the shop office.
  const TB = {x: 0, z: -8.5, r: 1.15, top: OF.y + 0.95};
  const LEC = {x: -1.5, z: -9.75};
  const KO = new THREE.Vector3(S.OFF.x - TB.x, S.OFF.y - OF.y, S.OFF.z - TB.z);   // from the shop office to the mayor's
  const kit = new THREE.Group(); scene.add(kit);
  for (const o of [new THREE.Vector3(), KO]) {
    const tbody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 32), M.table);
    tbody.position.set(TB.x, OF.y + 0.45, TB.z).add(o); scene.add(tbody); blockers.push(tbody);
    const ttop = new THREE.Mesh(new THREE.CylinderGeometry(TB.r, TB.r, 0.06, 48), M.dark);
    ttop.position.set(TB.x, TB.top - 0.03, TB.z).add(o); scene.add(ttop); blockers.push(ttop);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(TB.r, 0.012, 6, 64), M.holo);
    rim.rotation.x = Math.PI / 2; rim.position.set(TB.x, TB.top, TB.z).add(o); scene.add(rim);
    solids.push({x1: TB.x - 1.05 + o.x, x2: TB.x + 1.05 + o.x, y1: OF.y + o.y, y2: TB.top + o.y, z1: TB.z - 1.05 + o.z, z2: TB.z + 1.05 + o.z});
    deco(LEC.x - 0.05 + o.x, OF.y + o.y, LEC.z - 0.05 + o.z, LEC.x + 0.05 + o.x, OF.y + 1.05 + o.y, LEC.z + 0.05 + o.z, M.steel);
    solids.push({x1: LEC.x - 0.3 + o.x, x2: LEC.x + 0.3 + o.x, y1: OF.y + o.y, y2: OF.y + 1.2 + o.y, z1: LEC.z - 0.3 + o.z, z2: LEC.z + 0.3 + o.z});
  }
  const holoLight = new THREE.PointLight(0x4fd6ff, 2, 3.5, 1.5);
  holoLight.position.set(TB.x, TB.top + 0.4, TB.z); kit.add(holoLight);

  // the hologram of the shop at 1:25, turned as the shop itself
  const HS = 1 / 25;
  const holo = new THREE.Group();
  holo.position.set(TB.x, TB.top + 0.12, TB.z);
  kit.add(holo);
  function holoRect(x1, z1, x2, z2, y = 0) {
    const p = [[x1, z1], [x2, z1], [x2, z1], [x2, z2], [x2, z2], [x1, z2], [x1, z2], [x1, z1]].flatMap(([x, z]) => [x * HS, y, z * HS]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    holo.add(new THREE.LineSegments(g, M.holoLine));
  }
  holoRect(X1, Z1, X2, Z2);
  holoRect(X1, Z1, X2, Z2, HALL_H * HS * 0.5);
  {
    const p = [];
    for (const [x, z] of [[X1, Z1], [X2, Z1], [X2, Z2], [X1, Z2]]) p.push(x * HS, 0, z * HS, x * HS, HALL_H * HS * 0.5, z * HS);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    holo.add(new THREE.LineSegments(g, M.holoLine));
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.12, 40, 1, true), new THREE.MeshBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  beam.position.set(TB.x, TB.top + 0.06, TB.z); kit.add(beam);
  holoRect(OF.x1, OF.z1, OF.x2, OF.z2, OF.y * HS);
  holoRect(-1.6, Z2 - 0.2, 1.6, Z2 + 0.6);
  holoRect(ST.x1, ST.z1, ST.x2, ST.z2, 0.05);
  for (const b of BENCH) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2 * HS, 0.035, 0.8 * HS), M.holo);
    m.position.set(b.x * HS, 0.018, b.z * HS); holo.add(m);
  }
  const youDot = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}));
  holo.add(youDot);
  const holoDots = new Map();
  const holoFig = new THREE.CapsuleGeometry(0.011, 0.05, 2, 6);

  // the ring of shifts on the rim: A, B, C on the side where you stand, «Отдых» on the far side.
  // Angles are on the table, x = cos a, z = sin a; the office door and you are at −z.
  const SECTOR = {A: -Math.PI * 0.75 - 0.08, B: -Math.PI / 2, C: -Math.PI * 0.25 + 0.08, rest: Math.PI / 2};
  const SPAN = {A: 0.68, B: 0.68, C: 0.68, rest: 1.6};
  const SECTOR_COLOR = {A: 0xf2b33d, B: 0x4fd6ff, C: 0xb07cff, rest: 0x6fe08a};
  const hex = k => '#' + SECTOR_COLOR[k].toString(16).padStart(6, '0');
  const ringShop = new THREE.Group(); kit.add(ringShop);
  for (const [k, a] of Object.entries(SECTOR)) {
    const sh = new THREE.Shape(), h = SPAN[k] / 2;
    sh.absarc(0, 0, 1.12, a - h, a + h, false);
    sh.absarc(0, 0, 0.8, a + h, a - h, true);
    const g = new THREE.ShapeGeometry(sh, 16); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: SECTOR_COLOR[k], transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false}));
    m.position.set(TB.x, TB.top + 0.004, TB.z); ringShop.add(m);
  }
  const sectorLabels = {};
  for (const [k, a] of Object.entries(SECTOR)) {
    const p = panel(THREE, 0.36, 0.08, 90, {depthTest: true, order: 3});
    p.mesh.position.set(TB.x + Math.cos(a) * 0.96, TB.top + 0.24, TB.z + Math.sin(a) * 0.96);
    kit.add(p.mesh); sectorLabels[k] = p;
  }
  const figGeo = new THREE.CapsuleGeometry(0.022, 0.05, 3, 8);
  const figs = new Map();   // person id → figurine

  // ---------- the same table one post above: the settlement ----------
  // The plan of the settlement at 1:300, turned as the settlement itself; heights at 1:500.
  let scale = 'shop';
  const dholo = new THREE.Group();
  dholo.position.copy(holo.position); dholo.visible = false;
  kit.add(dholo);
  const PLAN = {cx: 38, cz: 99, k: 1 / 300, ky: 1 / 500};
  const onPlan = (x, z) => [(x - PLAN.cx) * PLAN.k, (z - PLAN.cz) * PLAN.k];
  const holoBright = c => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false});
  const holoDim = new THREE.MeshBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false});
  function dblock(b, mat = M.holo, h = b.h) {
    const [x, z] = onPlan((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2), hh = Math.max(0.006, h * PLAN.ky);
    const m = new THREE.Mesh(new THREE.BoxGeometry((b.x2 - b.x1) * PLAN.k, hh, (b.z2 - b.z1) * PLAN.k), mat);
    m.position.set(x, hh / 2, z); dholo.add(m);
    return m;
  }
  dblock(S.B.works, holoDim);
  dblock({x1: X1, x2: X2, z1: Z1, z2: Z2, h: S.B.works.h + 2}, holoBright(0x4fd6ff));
  dblock(S.B.dock);
  const dCrew = dblock({x1: S.B.dock.x1 + 6, x2: S.B.dock.x1 + 30, z1: S.B.dock.z1 + 62, z2: S.B.dock.z1 + 78, h: S.B.dock.h + 8}, holoBright(0x6fe08a));
  for (const k of ['homeW1', 'homeW2', 'homeE']) dblock(S.B[k], holoDim);
  dblock(S.B.pool); dblock(S.B.clinic);
  dblock(S.B.hall, holoBright(0xf2b33d));
  {
    const p = [], seg = (x1, z1, x2, z2) => { const a = onPlan(x1, z1), b = onPlan(x2, z2); p.push(a[0], 0.004, a[1], b[0], 0.004, b[1]); };
    seg(-14, 40, -14, 250); seg(14, 40, 14, 250); seg(S.B.works.x1, 40, -14, 40); seg(14, 40, S.B.works.x2, 40);   // the avenue and the plaza
    seg(0, 250, 0, 300);                                                                                              // on to the city
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    dholo.add(new THREE.LineSegments(g, M.holoLine));
  }
  // what the dock did not take, as a column by the shop gate; the loaders on the avenue; you
  const dPile = dblock({x1: 3, x2: 11, z1: 14, z2: 22, h: 4}, holoBright(0xf2b33d));
  const dCarts = S.dock.carts.map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.014), new THREE.MeshBasicMaterial({color: 0xffffff})); dholo.add(m); return m; });
  const dYou = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}));
  dholo.add(dYou);
  // the names of the nodes over the plan: [block, height of the label over the table, shift east]
  const NODE = {shop: [{x1: X1, x2: X2, z1: Z1, z2: Z2}, 0.24, -0.05], dock: [S.B.dock, 0.17, 0.05], home: [S.B.homeE, 0.253, 0], pool: [S.B.pool, 0.081, 0], clinic: [S.B.clinic, 0.069, 0], hall: [S.B.hall, 0.345, 0]};
  const dNodeLabels = {};
  for (const [k, [b, y, dx]] of Object.entries(NODE)) {
    const big = k === 'shop' || k === 'dock';   // two lines for the nodes that are simulated, a name for the rest
    const p = panel(THREE, big ? 0.46 : 0.3, big ? 0.127 : 0.066, big ? 110 : 60, {depthTest: true, order: 3});
    const [x, z] = onPlan((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2);
    p.mesh.position.set(TB.x + x + dx, TB.top + 0.12 + y, TB.z + z);
    p.mesh.visible = false; kit.add(p.mesh); dNodeLabels[k] = p;
  }
  {
    const [x, z] = onPlan(0, 0), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([x, (S.B.works.h + 2) * PLAN.ky, z, x - 0.05, 0.24 - 0.066, z], 3));
    dholo.add(new THREE.LineSegments(g, M.holoLine));
  }
  // the ring at this scale: the manager's chair and the people at the benches who can take it
  const DSECTOR = {chair: -Math.PI / 2, cand: -Math.PI * 0.75 - 0.08}, DSPAN = {chair: 0.5, cand: 0.68};
  const DCOLOR = {chair: 0xf2b33d, cand: 0x4fd6ff};
  const ringDistrict = new THREE.Group(); ringDistrict.visible = false; kit.add(ringDistrict);
  const dLabels = {};
  for (const [k, a] of Object.entries(DSECTOR)) {
    const sh = new THREE.Shape(), h = DSPAN[k] / 2;
    sh.absarc(0, 0, 1.12, a - h, a + h, false);
    sh.absarc(0, 0, 0.8, a + h, a - h, true);
    const g = new THREE.ShapeGeometry(sh, 16); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: DCOLOR[k], transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false}));
    m.position.set(TB.x, TB.top + 0.004, TB.z); ringDistrict.add(m);
    const p = panel(THREE, 0.36, 0.08, 90, {depthTest: true, order: 3});
    p.mesh.position.set(TB.x + Math.cos(a) * 0.96, TB.top + 0.24, TB.z + Math.sin(a) * 0.96);
    p.mesh.visible = false; kit.add(p.mesh); dLabels[k] = p;
  }
  const dfigs = new Map();   // candidate id → figurine at the district scale
  for (const c of district.cand) {
    const m = new THREE.Mesh(figGeo, new THREE.MeshLambertMaterial({color: 0x8fd3e0, emissive: 0x0b2a33}));
    m.userData = {kind: 'dfig', id: c.id};
    const mark = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.012, 0.03, 4), new THREE.MeshBasicMaterial({color: 0xf2b33d}));
    mark.position.y = 0.075; mark.rotation.x = Math.PI; mark.visible = false; mark.raycast = () => {};
    m.add(mark); m.userData.mark = mark; m.visible = false;
    kit.add(m); dfigs.set(c.id, m);
  }
  // the lever on the edge of the table, on your side: the scale of the hologram
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.09), new THREE.MeshLambertMaterial({color: 0xf2b33d, emissive: 0x5a3c08}));
  knob.position.set(TB.x, TB.top - 0.05, TB.z - TB.r - 0.03);
  knob.userData = {kind: 'knob'};
  kit.add(knob);

  // ---------- where you start, and the stack of decisions on a lectern by the table ----------
  const START = {x: -0.2, z: -10.75};
  const cardPanel = panel(THREE, 0.9, 0.62, 640, {depthTest: true, order: 3});
  const lectern = new THREE.Group();
  lectern.position.set(LEC.x, OF.y + 1.22, LEC.z);
  lectern.rotation.order = 'YXZ';
  lectern.rotation.set(-0.6, Math.atan2(START.x - LEC.x, START.z - LEC.z), 0);
  lectern.add(cardPanel.mesh);
  // the cards under the top one: the thicker the stack, the more waits
  const stackMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.58, 1), new THREE.MeshLambertMaterial({color: 0x2f5560, emissive: 0x0a2a33}));
  lectern.add(stackMesh);
  kit.add(lectern);

  // ---------- people on the floor ----------
  const FACE = 64;
  function figure(p) {
    const g = new THREE.Group();
    const tint = new THREE.MeshLambertMaterial({color: p.isNew ? 0xd9822b : 0x4a6a8a});
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.82, 0.2), M.legs); legs.position.y = 0.41; g.add(legs);
    const hip = new THREE.Group(); hip.position.y = 0.82; g.add(hip);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.36, 4, 10), tint); torso.position.y = 0.36; hip.add(torso);
    const head = new THREE.Group(); head.position.y = 0.82; hip.add(head);
    head.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), M.skin));
    const fc = makeCanvas(FACE, FACE);
    const ftex = new THREE.CanvasTexture(fc); if (THREE.SRGBColorSpace) ftex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({map: ftex, transparent: true}));
    face.position.set(0, 0, 0.128); head.add(face);
    const arms = [-1, 1].map(sx => {
      const a = new THREE.Group(); a.position.set(sx * 0.25, 0.6, 0); hip.add(a);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), tint); m.position.y = -0.27; a.add(m);
      return a;
    });
    g.userData = {kind: 'worker', id: p.id};
    g.traverse(o => { o.userData = g.userData; });
    scene.add(g);
    return {g, hip, head, arms, tint, fc, ftex, faceKey: '', path: [], state: 'none', target: '', phase: p.id * 1.3,
      isNew: p.isNew, base: new THREE.Color(p.isNew ? 0xd9822b : 0x4a6a8a)};
  }
  function drawFace(f, p) {
    const key = `${Math.round(p.fatigue * 5)}-${Math.round(p.mood * 4)}`;
    if (key === f.faceKey) return;
    f.faceKey = key;
    const g = f.fc.getContext && f.fc.getContext('2d');
    if (!g || !g.clearRect) return;
    const lid = Math.min(0.85, p.fatigue * 1.05), sad = p.mood;
    g.clearRect(0, 0, FACE, FACE);
    for (const x of [22, 42]) {
      g.fillStyle = '#f4f1ea'; g.beginPath(); g.ellipse(x, 27, 6.5, 4.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(x, 27.5, 2.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#b8906f'; g.fillRect(x - 7, 22, 14, 9 * lid);               // the eyelid comes down with fatigue
      if (p.fatigue > 0.45) { g.strokeStyle = `rgba(90,60,110,${p.fatigue * 0.8})`; g.lineWidth = 1.6; g.beginPath(); g.arc(x, 31, 5, 0.2, Math.PI - 0.2); g.stroke(); }
      g.strokeStyle = '#3a2a20'; g.lineWidth = 2;                                  // the brows tilt with discontent
      const d = x < 32 ? 1 : -1;
      g.beginPath(); g.moveTo(x - 6, 19 + d * sad * 3); g.lineTo(x + 6, 19 - d * sad * 3); g.stroke();
    }
    g.strokeStyle = '#5a2e28'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(23, 46); g.quadraticCurveTo(32, 46 + (0.35 - sad) * 16, 41, 46); g.stroke();
    f.ftex.needsUpdate = true;
  }
  const GATE_IN = new THREE.Vector3(0, 0, Z2 + 1.4), GATE = new THREE.Vector3(0, 0, Z2 - 0.8);
  // each person keeps a little to one side of the line, so a crowd at the gate does not walk as one body
  const lane = id => new THREE.Vector3(((id * 7) % 5 - 2) * 0.28, 0, ((id * 3) % 5 - 2) * 0.22);
  function pathTo(b, id) {
    const B = BENCH[b], o = lane(id);
    const via = B.z < 4
      ? [GATE, new THREE.Vector3(0, 0, 4), new THREE.Vector3(B.x + 1.35, 0, 4), new THREE.Vector3(B.x + 1.35, 0, B.stand.z)]
      : [GATE, new THREE.Vector3(0, 0, 4), new THREE.Vector3(B.x, 0, 4)];
    return [...via.map(v => v.clone().add(o)), B.stand.clone()];
  }
  const waitSpot = i => new THREE.Vector3(-13.6 + (i % 2) * 0.7, 0, -3 + Math.floor(i / 2) * 0.9);
  // outside the gate: the platform of the shift tram, which takes the shifts to the housing blocks and back
  const wayIn = p => [S.stopAt(p.id), GATE_IN.clone().add(lane(p.id))];
  const wayOut = p => [GATE_IN.clone().add(lane(p.id)), S.stopAt(p.id)];
  const inShop = v => Math.abs(v.x) < X2 + 0.4 && v.z < Z2 + 0.4 && v.y < HALL_H;
  const people = new Map();   // id → figure on the floor
  // the manager the mayor appointed stands at the table, on its east side
  const MGR = {x: TB.x + 1.75, z: TB.z + 0.2};
  // The post you do not hold is still held by someone: the mayor stands at his table in the town hall when
  // you run the shop (the manager you appointed stands at the shop table when you are the mayor). Over a
  // table that is not yours hangs only a dim outline: its hologram answers to its own post.
  const mayorFig = figure({id: 900, isNew: false});
  mayorFig.g.userData = {kind: 'mayor'}; mayorFig.g.traverse(o => { o.userData = mayorFig.g.userData; });
  mayorFig.g.position.set(MGR.x, OF.y, MGR.z).add(KO); mayorFig.g.rotation.y = Math.atan2(TB.x - MGR.x, TB.z - MGR.z);
  mayorFig.tint.color.set(0x9a7430); mayorFig.hip.rotation.x = 0.04;
  mayorFig.arms.forEach(a => { a.rotation.x = -0.1; });
  drawFace(mayorFig, {fatigue: 0.1, mood: 0.1});
  const idle = [new THREE.BoxGeometry((X2 - X1) * HS, HALL_H * HS, (Z2 - Z1) * HS), new THREE.BoxGeometry(0.5, 0.1, 0.19)].map((g, i) => {
    const m = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.35}));
    m.position.set(TB.x, TB.top + 0.12 + g.parameters.height / 2, TB.z); if (i) m.position.add(KO);
    scene.add(m);
    return m;
  });
  // what the dock did not take lies in crates inside the gate, east of the walkway
  const crates = [];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), M.module);
    m.position.set(2.8 + (i % 5) * 0.46, 0.15 + Math.floor(i / 10) * 0.31, 10.2 + (Math.floor(i / 5) % 2) * 0.46);
    m.userData = {kind: 'pile'}; m.visible = false;
    scene.add(m); crates.push(m);
  }

  // ---------- the body ----------
  const P = {pos: new THREE.Vector3(START.x, OF.y, START.z), vy: 0, yaw: 2.72, pitch: -0.3};
  const R = 0.3, EYE = 1.65, WALK = 2.6, RUN = 5.2, REACH = 2.1;
  const keys = new Set();
  function groundAt(x, z, feet) {
    let g = -Infinity;
    for (const f of floors) if (x >= f.x1 && x <= f.x2 && z >= f.z1 && z <= f.z2) { const y = f.h(x, z); if (y <= feet + 0.55 && y > g) g = y; }
    return g === -Infinity ? 0 : g;
  }
  function collide(p, feet) {
    for (const s of solids) {
      if (s.y2 <= feet + 0.35 || s.y1 >= feet + 1.8) continue;
      const cx = Math.max(s.x1, Math.min(p.x, s.x2)), cz = Math.max(s.z1, Math.min(p.z, s.z2));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-6) { p.x = cx + dx / d * R; p.z = cz + dz / d * R; }
      else {
        const pen = [[p.x - s.x1 + R, -1, 0], [s.x2 - p.x + R, 1, 0], [p.z - s.z1 + R, 0, -1], [s.z2 - p.z + R, 0, 1]].sort((a, b) => a[0] - b[0])[0];
        p.x += pen[1] * pen[0]; p.z += pen[2] * pen[0];
      }
    }
  }
  function moveBody(dt) {
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    if ((f || s) && proj.on) closeProjection('Шаг — проекция свёрнута.');
    const sp = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK;
    const len = Math.hypot(f, s) || 1;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const n = {x: P.pos.x + (fx * f + rx * s) / len * sp * dt, z: P.pos.z + (fz * f + rz * s) / len * sp * dt};
    collide(n, P.pos.y);
    const g = groundAt(n.x, n.z, P.pos.y);
    P.pos.x = n.x; P.pos.z = n.z;
    if (g >= P.pos.y - 0.02) { P.pos.y = g; P.vy = 0; }
    else { P.vy -= 9.81 * dt; P.pos.y = Math.max(g, P.pos.y + P.vy * dt); if (P.pos.y === g) P.vy = 0; }
    camera.position.set(P.pos.x, P.pos.y + EYE, P.pos.z);
    camera.rotation.set(P.pitch, P.yaw, 0);
  }

  // ---------- the visor: the lens line, the gaze label, the strategic view ----------
  const visor = new THREE.Group(); camera.add(visor);
  const lens = panel(THREE, 0.36, 0.022, 90, {order: 1700});
  lens.mesh.position.set(0, -0.19, -0.3); visor.add(lens.mesh);
  const note = panel(THREE, 0.36, 0.02, 80, {order: 1700});
  note.mesh.position.set(0, -0.165, -0.3); visor.add(note.mesh);
  const label = panel(THREE, 0.32, 0.02, 80, {order: 1700});
  label.mesh.position.set(0, -0.07, -0.3); visor.add(label.mesh);
  let noteText = '', noteUntil = 0, labelText = null;
  const say = (t, s = 6) => { noteText = t; noteUntil = tNow + s * 1000; };

  const proj = {on: false, k: 0, cx: 0.5, cy: 0.5, zones: [], hover: null, opened: 0, closed: 0, why: '', view: 'shop'};
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({color: 0x02060a, transparent: true, opacity: 0, depthTest: false, depthWrite: false}));
  veil.renderOrder = 1500; veil.position.z = -0.2; veil.visible = false; visor.add(veil);
  const PW = 1600, PH = 900;
  const sv = panel(THREE, 16 / 9, 1, PH, {order: 1600});
  sv.mesh.position.z = -0.32; sv.mesh.visible = false; visor.add(sv.mesh);
  function resize() {
    const [w, h] = size();
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const visH = 2 * 0.32 * Math.tan(camera.fov * Math.PI / 360), visW = visH * camera.aspect;
    const s = Math.min(visH * 0.92, visW * 0.95 / (16 / 9));
    sv.mesh.scale.set(s, s, 1);
  }
  function openProjection() {
    if (proj.on) return;
    if (held) dropFigure(null);
    proj.on = true; proj.cx = 0.5; proj.cy = 0.5; proj.opened++; ui.cross(false);
    proj.view = mayor() ? 'district' : 'shop';
    dirty.proj = true;
    say('Стратегический вид: проекция визора на сетчатку.');
  }
  function closeProjection(why) {
    if (!proj.on) return;
    proj.on = false; proj.hover = null; proj.closed++; proj.why = why || ''; ui.cross(true);
    if (why) say(why);
  }

  // ---------- painting ----------
  const pct = x => Math.round(x * 100) + ' %';
  const fit = (t, W, max) => Math.min(max, (W - 40) / (t.length * 0.56));   // a font size that keeps one line inside the panel
  function bar(g, x, y, w, h, v, color) {
    g.fillStyle = 'rgba(143,211,224,0.12)'; g.fillRect(x, y, w, h);
    g.fillStyle = color; g.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h);
  }
  const heat = v => v > 0.66 ? INK.danger : v > 0.4 ? INK.attention : INK.calm;
  function starText(p) { const n = shop.stars(p); return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '? пробная'; }
  function shiftWindow(k) {
    const w = shop.window(k); if (!w) return '';
    return `${String(w[0] % 24).padStart(2, '0')}–${String(w[1] % 24).padStart(2, '0')}`;
  }
  function where(p) {
    if (p.state === 'manager') return 'начальник цеха, в кабинете';
    if (p.state === 'coming') return 'в пути';
    if (p.off) return 'выходной';
    if (p.duty) return p.bench >= 0 ? 'у станка ' + (p.bench + 1) : 'ждёт станка';
    return 'дома';
  }
  const place = p => p.planOff ? 'rest' : p.planShift ? p.planShift : p.off ? 'rest' : p.shift;
  function wrap(g, s, x, y, w, lh, size, color) {
    let line = '', yy = y;
    for (const word of String(s).split(' ')) {
      const t = line ? line + ' ' + word : word;
      g.font = `500 ${size}px "IBM Plex Sans", "Segoe UI", Arial, sans-serif`;
      const wide = g.measureText ? g.measureText(t).width : t.length * size * 0.5;
      if (wide > w && line) { text(g, line, x, yy, size, color); line = word; yy += lh; } else line = t;
    }
    if (line) text(g, line, x, yy, size, color);
    return yy + lh;
  }
  // a card with its options; registers the zones of its buttons. cols: options side by side; rows: one under another
  function drawCard(g, c, x, y, w, zones, hover, mode, k = 1) {
    text(g, c.from.toUpperCase(), x, y + 26 * k, 20 * k, INK.dim, {weight: 600});
    text(g, c.title, x, y + 64 * k, 36 * k, INK.text, {weight: 600});
    const yy = wrap(g, c.text, x, y + 100 * k, w, 30 * k, 23 * k, INK.text) + 4 * k;
    const cols = mode === 'cols', bh = (cols ? 178 : 112) * k;
    c.options.forEach((o, i) => {
      const bw = cols ? (w - 16 * (c.options.length - 1)) / c.options.length : w;
      const bx = cols ? x + i * (bw + 16) : x, by = cols ? yy : yy + i * (bh + 10);
      const hot = hover && hover.card === c.id && hover.key === o.key;
      g.fillStyle = hot ? 'rgba(242,179,61,0.22)' : 'rgba(143,211,224,0.08)'; g.fillRect(bx, by, bw, bh);
      g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = hot ? 3 : 2; g.strokeRect(bx, by, bw, bh);
      text(g, o.label, bx + 12, by + 34 * k, Math.min(26 * k, (bw - 24) / (o.label.length * 0.6)), hot ? INK.attention : INK.calm, {weight: 600});
      const after = wrap(g, '+ ' + o.pros, bx + 12, by + 64 * k, bw - 24, 23 * k, 19 * k, INK.ok);
      wrap(g, '− ' + o.cons, bx + 12, cols ? Math.max(after, by + 110 * k) : after, bw - 24, 23 * k, 19 * k, '#ff9a8a');
      zones.push({x: bx, y: by, w: bw, h: bh, card: c.id, key: o.key, label: o.label});
    });
    return cols ? yy + bh : yy + c.options.length * (bh + 10);
  }
  const stack = () => mayor() ? district : shop;   // the stack of the post you hold
  let cardZones = [], cardHover = null;
  function paintCard() {
    cardZones = [];
    cardPanel.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.88)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      const open = stack().openCards();
      if (!open.length) {
        text(g, 'СТОПКА РЕШЕНИЙ', 30, 50, 24, INK.dim, {weight: 600});
        text(g, mayor() ? 'Решений нет. Новые карточки приходят от губернатора и из узлов поселения.' : 'Решений нет. Новые карточки приходят сверху и из цеха.', 30, 110, 26, INK.text);
      } else {
        drawCard(g, open.at(-1), 30, 14, W - 60, cardZones, cardHover, 'cols', 1.3);
        text(g, open.length > 1 ? `в стопке ещё ${open.length - 1}` : 'последняя в стопке', W - 30, H - 24, 20, INK.dim, {align: 'right'});
      }
      const f = (mayor() ? D : shop.s).inForce.at(-1);
      text(g, f ? `В силе: ${f.title}, с дня ${f.day}` : mayor() ? `В силе: док вывозит ${D.dock.cap} в сутки` : 'В силе: ' + REGIME_NAME[shop.s.regime], 30, H - 24, 20, INK.calm);
    });
    const thick = Math.max(0.002, 0.012 * stack().openCards().length);
    stackMesh.scale.z = thick;
    stackMesh.position.z = -thick / 2 - 0.003;
  }
  function paintBoard() {
    const s = shop.s, d = s.days.at(-1);
    board.paint((g, W, H) => {
      g.fillStyle = '#0b1117'; g.fillRect(0, 0, W, H);
      text(g, 'СБОРОЧНЫЙ ЦЕХ', 40, 70, 46, INK.calm, {weight: 600});
      text(g, `ДЕНЬ ${shop.day()} · ${shop.clock()}`, 40, 150, 58, INK.text, {weight: 600});
      text(g, REGIME_NAME[s.regime].toUpperCase(), 40, 230, 34, s.regime === '2x12' ? INK.attention : INK.dim, {weight: 600});
      text(g, 'СЕГОДНЯ', 760, 70, 34, INK.dim, {weight: 600});
      text(g, `${s.today.made - s.today.scrap}`, 760, 190, 120, INK.text, {weight: 600});
      text(g, s.goal.state === 'none' ? '/ —' : `/ ${s.goal.target}`, 960, 190, 60, INK.dim, {weight: 600});
      const sr = s.today.scrap / Math.max(1, s.today.made);
      text(g, `брак ${Math.round(sr * 100)} %${D.dock.stock ? ' · у ворот ' + D.dock.stock : ''}`, 760, 250, 32, sr > 0.1 ? INK.danger : D.dock.stock ? INK.attention : INK.dim);
      text(g, 'ВЧЕРА', 1300, 70, 34, INK.dim, {weight: 600});
      text(g, d ? String(d.good) : '—', 1300, 190, 120, INK.text, {weight: 600});
      const on = shop.staff().filter(p => p.duty), wait = on.filter(p => p.bench < 0).length;
      text(g, `на смене ${on.length}${wait ? ', ждут станка ' + wait : ''}`, 1300, 250, 32, wait ? INK.attention : INK.dim);
    });
  }
  // the boards on the nodes of the settlement: the same numbers the mayor sees, on the wall of each node
  function paintNodes() {
    const dd = D.days.at(-1), fat = district.avg('fatigue');
    S.paintBoards({
      dock: [`ДОК · ВЫВОЗИТ ${D.dock.cap} В СУТКИ`, `вчера вывезено ${dd ? dd.shipped : '—'} · у ворот цеха ${D.dock.stock}`,
        `вторая бригада: ${D.dock.crew ? 'работает' : D.dock.crewAt != null ? 'выйдет в день ' + dayOf(D.dock.crewAt) : 'нет'}`, D.dock.stock >= 6 ? INK.attention : INK.dim],
      pool: ['БИРЖА ТРУДА', `свободно ${district.free()} человек`, shop.s.quits ? `из сборочного цеха ушли: ${shop.s.quits}` : 'из сборочного цеха никто не уходил', shop.s.quits ? INK.attention : INK.dim],
      clinic: ['МЕДПУНКТ', fat > 0.5 ? 'идут из сборочного цеха' : 'жалоб нет', `средняя усталость в цеху ${pct(fat)}`, fat > 0.5 ? INK.attention : INK.dim],
    });
  }
  function paintRing() {
    const count = {A: 0, B: 0, C: 0, rest: 0};
    for (const p of shop.s.people) if (p.state === 'staff' || p.state === 'coming') count[place(p)]++;
    for (const k of Object.keys(SECTOR)) sectorLabels[k].paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.72)'; g.fillRect(0, 0, W, H);
      text(g, k === 'rest' ? 'Отдых' : `${k} · ${shiftWindow(k) || '—'}`, 14, H * 0.7, 44, hex(k), {weight: 600});
      text(g, `${count[k]} чел`, W - 14, H * 0.7, 40, INK.text, {align: 'right'});
    });
  }
  const seatName = {chair: 'начальник цеха', next: 'назначен, примет дела через час', bench: 'у станка'};
  function paintDistrictTable() {
    const sd = shop.s.days.at(-1);
    const boss = D.chair ? shop.s.people.find(p => p.id === D.chair).name.split(' ')[1] : 'кресло пусто';
    const fat = district.avg('fatigue');
    const lines = {
      shop: ['Цех', `${boss} · вчера ${sd ? sd.good : '—'}`, heat(fat)],
      dock: [`Док · ${D.dock.cap} в сутки`, D.dock.stock ? `у ворот цеха ${D.dock.stock}` : 'у ворот пусто', D.dock.stock >= 6 ? INK.attention : INK.calm],
      home: ['Жильё'], pool: [`Биржа · ${district.free()}`], clinic: ['Медпункт', '', fat > 0.5 ? INK.attention : INK.text], hall: ['Мэрия'],
    };
    for (const [k, [a, b, c]] of Object.entries(lines)) dNodeLabels[k].paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.72)'; g.fillRect(0, 0, W, H);
      if (b) { text(g, a, W / 2, 44, fit(a, W, 40), INK.text, {align: 'center', weight: 600}); text(g, b, W / 2, 92, fit(b, W, 34), c, {align: 'center', weight: 600}); }
      else text(g, a, W / 2, H * 0.72, fit(a, W, 36), c || INK.text, {align: 'center', weight: 600});
    });
    dLabels.chair.paint((g, W, H) => { g.fillStyle = 'rgba(8,18,24,0.72)'; g.fillRect(0, 0, W, H); text(g, 'Кресло цеха', W / 2, H * 0.7, 44, '#f2b33d', {align: 'center', weight: 600}); });
    dLabels.cand.paint((g, W, H) => { g.fillStyle = 'rgba(8,18,24,0.72)'; g.fillRect(0, 0, W, H); text(g, 'У станков', W / 2, H * 0.7, 44, '#4fd6ff', {align: 'center', weight: 600}); });
    dCrew.visible = D.dock.crew;
    const ph = Math.max(0.004, Math.min(0.3, D.dock.stock * 0.008));
    dPile.visible = D.dock.stock > 0; dPile.scale.y = ph / (4 * PLAN.ky); dPile.position.y = ph / 2;
  }
  function layoutDistrict() {
    const groups = {chair: [], cand: []};
    for (const c of district.cand) groups[district.seat(c.id) === 'bench' ? 'cand' : 'chair'].push(c);
    for (const [k, list] of Object.entries(groups)) list.forEach((c, i) => {
      const m = dfigs.get(c.id), seat = district.seat(c.id), p = shop.s.people.find(q => q.id === c.id);
      m.visible = scale === 'district' && p.state !== 'pool';
      m.material.color.set(seat === 'chair' ? 0xf2b33d : 0x8fd3e0);
      m.userData.mark.visible = seat === 'next';
      if (held && held.id === c.id && held.kind === 'dfig') return;
      const spread = Math.min(DSPAN[k] - 0.1, list.length * 0.16);
      const ang = DSECTOR[k] - spread / 2 + (i + 0.5) * spread / list.length;
      m.position.set(TB.x + Math.cos(ang) * 0.96, TB.top + 0.047, TB.z + Math.sin(ang) * 0.96);
    });
    crates.forEach((m, i) => { m.visible = i < D.dock.stock; });
  }
  function setScale(k) {
    if (held) dropFigure(null);
    scale = k;
    const sh = k === 'shop';
    holo.visible = ringShop.visible = sh;
    dholo.visible = ringDistrict.visible = !sh;
    for (const p of Object.values(sectorLabels)) p.mesh.visible = sh;
    for (const p of [...Object.values(dLabels), ...Object.values(dNodeLabels)]) p.mesh.visible = !sh;
    layoutFigures(); paintRing(); layoutDistrict(); paintDistrictTable();
    say(sh ? 'Стол: цех, 1:25. Люди и смены.' : 'Стол: поселение, 1:300. Узлы и те, кто их ведёт.');
  }
  function layoutFigures() {
    const groups = {A: [], B: [], C: [], rest: []};
    for (const p of shop.s.people) if (p.state === 'staff' || p.state === 'coming') groups[place(p)].push(p);
    const seen = new Set();
    for (const [k, list] of Object.entries(groups)) {
      const a = SECTOR[k], n = list.length;
      list.forEach((p, i) => {
        seen.add(p.id);
        let m = figs.get(p.id);
        if (!m) {
          m = new THREE.Mesh(figGeo, new THREE.MeshLambertMaterial({color: 0x8fd3e0, emissive: 0x0b2a33}));
          m.userData = {kind: 'fig', id: p.id};
          const mark = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.012, 0.03, 4), new THREE.MeshBasicMaterial({color: 0xf2b33d}));
          mark.position.y = 0.075; mark.rotation.x = Math.PI; mark.visible = false; mark.raycast = () => {};
          m.add(mark); m.userData.mark = mark;
          kit.add(m); figs.set(p.id, m);
        }
        m.material.color.set(p.state === 'coming' ? 0x5d8794 : p.isNew ? 0xd9822b : 0x8fd3e0).lerp(new THREE.Color(0xff5a4a), p.fatigue * 0.8);
        m.userData.mark.visible = !!(p.planShift || p.planOff);
        m.visible = scale === 'shop';
        if (held && held.id === p.id && held.kind !== 'dfig') return;
        const rows = n > 7 ? 2 : 1, per = Math.ceil(n / rows), row = Math.floor(i / per), j = i % per;
        const spread = Math.min(SPAN[k] - 0.1, per * 0.1);
        const ang = a - spread / 2 + (j + 0.5) * spread / per;
        const rr = rows === 1 ? 0.96 : (row ? 1.04 : 0.88);
        m.position.set(TB.x + Math.cos(ang) * rr, TB.top + 0.047, TB.z + Math.sin(ang) * rr);
      });
    }
    for (const [id, m] of figs) if (!seen.has(id)) { kit.remove(m); figs.delete(id); }
  }
  function paintShopView(g, W, H, zones) {
    const s = shop.s;
    // the goal and the week
    text(g, s.goal.from.toUpperCase() + ' · ЦЕЛЬ', 30, 112, 19, INK.dim, {weight: 600});
    text(g, `${s.goal.target} ${s.goal.what} к ${s.goal.byDay}-му дню`, 30, 148, 29, INK.text, {weight: 600});
    const st = {open: 'цель открыта', done: 'цель выполнена', failed: 'цель не выполнена', none: 'цель цеху ещё не спущена'}[s.goal.state];
    text(g, st, 30, 180, 21, s.goal.state === 'done' ? INK.ok : s.goal.state === 'failed' ? INK.danger : INK.attention);
    const cx = 30, cy = 410, ch = 190, cw = 430, max = 44;
    g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(cx, cy - ch, cw, ch);
    const ty = cy - ch * s.goal.target / max;
    g.strokeStyle = INK.route; if (g.setLineDash) g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(cx, ty); g.lineTo(cx + cw, ty); g.stroke(); if (g.setLineDash) g.setLineDash([]);
    text(g, `цель ${s.goal.target}`, cx + cw - 6, ty - 8, 17, INK.route, {align: 'right'});
    const days = s.days.slice(-7), bw = cw / 8;
    days.forEach((d, i) => {
      const h = ch * d.good / max, bx = cx + 7 + i * bw;
      g.fillStyle = d.good >= s.goal.target ? INK.ok : INK.calm; g.fillRect(bx, cy - h, bw - 14, h);
      text(g, String(d.good), bx + (bw - 14) / 2, cy - h - 6, 17, INK.text, {align: 'center'});
      text(g, 'д' + d.day, bx + (bw - 14) / 2, cy + 22, 16, INK.dim, {align: 'center'});
    });
    const today = s.today.made - s.today.scrap, hn = ch * today / max, ix = Math.min(7, days.length), tx = cx + 7 + ix * bw;
    g.fillStyle = 'rgba(242,179,61,0.6)'; g.fillRect(tx, cy - hn, bw - 14, hn);
    text(g, 'сейчас', tx + (bw - 14) / 2, cy + 22, 16, INK.attention, {align: 'center'});
    text(g, 'В СИЛЕ', 30, 474, 19, INK.dim, {weight: 600});
    let yy = 506;
    text(g, '• ' + REGIME_NAME[s.regime], 30, yy, 21, INK.text); yy += 30;
    for (const x of s.inForce.slice(-3)) { text(g, `• ${x.title}, с дня ${x.day}`, 30, yy, 19, INK.calm); yy += 28; }
    text(g, 'ЖУРНАЛ', 30, 668, 19, INK.dim, {weight: 600});
    yy = 698;
    for (const l of s.log.slice(-5).reverse()) { yy = wrap(g, `д${dayOf(l.t)} ${clockOf(l.t)} ${l.text}`, 30, yy, 440, 22, 17, INK.text) + 2; if (yy > 850) break; }
    // the stack of decisions
    text(g, 'СТОПКА РЕШЕНИЙ', 500, 112, 19, INK.dim, {weight: 600});
    const open = shop.openCards().slice().reverse();
    if (!open.length) text(g, 'Решений нет: всё, что пришло, решено.', 500, 160, 23, INK.text);
    else {
      const end = drawCard(g, open[0], 500, 118, 500, zones, proj.hover, 'rows');
      if (open.length > 1) {
        text(g, 'ЕЩЁ В СТОПКЕ', 500, end + 30, 19, INK.dim, {weight: 600});
        open.slice(1, 4).forEach((c, i) => text(g, `${c.title} · ${c.from}`, 500, end + 60 + i * 28, 20, INK.text));
      }
    }
    // people
    text(g, 'ЛЮДИ · СМЕНЫ · с завтрашних 06:00', 1030, 112, 19, INK.dim, {weight: 600});
    text(g, 'усталость', 1300, 132, 15, INK.dim); text(g, 'недовольство', 1380, 132, 15, INK.dim);
    const list = s.people.filter(p => p.state === 'staff' || p.state === 'coming');
    const rh = Math.min(40, 720 / Math.max(1, list.length));
    list.forEach((p, i) => {
      const y = 142 + i * rh;
      text(g, p.name, 1030, y + rh * 0.52, Math.min(19, rh * 0.48), p.isNew ? '#f0a35e' : INK.text, {weight: 600});
      text(g, `${p.planOff ? 'отдых завтра' : p.planShift ? p.shift + ' → ' + p.planShift : 'смена ' + p.shift} · ${where(p)}`, 1030, y + rh * 0.92, Math.min(14, rh * 0.36), INK.dim);
      text(g, starText(p), 1206, y + rh * 0.6, Math.min(15, rh * 0.38), p.known ? INK.attention : INK.dim);
      bar(g, 1300, y + rh * 0.34, 70, rh * 0.3, p.fatigue, heat(p.fatigue));
      bar(g, 1380, y + rh * 0.34, 70, rh * 0.3, p.mood, heat(p.mood));
      ['A', 'B', 'C', 'О'].forEach((k, j) => {
        const key = k === 'О' ? 'rest' : k, bx = 1462 + j * 27, by = y + rh * 0.12, bwid = 24, bhgt = rh * 0.74;
        const cur = place(p) === key;
        const hot = proj.hover && proj.hover.person === p.id && proj.hover.shift === key;
        g.fillStyle = cur ? hex(key) : hot ? 'rgba(242,179,61,0.45)' : 'rgba(143,211,224,0.12)';
        g.fillRect(bx, by, bwid, bhgt);
        if (hot) { g.strokeStyle = INK.attention; g.lineWidth = 2; g.strokeRect(bx, by, bwid, bhgt); }
        text(g, k, bx + bwid / 2, by + bhgt * 0.74, Math.min(15, rh * 0.4), cur ? '#0b1117' : INK.text, {align: 'center', weight: 600});
        zones.push({x: bx, y: by, w: bwid, h: bhgt, person: p.id, shift: key, label: `${p.name}: ${key === 'rest' ? 'отдых' : 'смена ' + key} с завтрашних 06:00`});
      });
    });
  }
  function paintDistrictView(g, W, H, zones) {
    const me = mayor(), S = shop.s;
    text(g, D.goal.from.toUpperCase() + ' · ЦЕЛЬ', 30, 112, 19, INK.dim, {weight: 600});
    text(g, `${D.goal.target} ${D.goal.what}`, 30, 148, 27, INK.text, {weight: 600});
    const st = me ? {open: `к ${D.goal.byDay}-му дню · цель открыта`, done: 'цель выполнена', failed: 'цель не выполнена'}[D.goal.state] : 'цель поселения ведёт мэр';
    text(g, st, 30, 180, 21, D.goal.state === 'done' ? INK.ok : D.goal.state === 'failed' ? INK.danger : INK.attention);
    const cx = 30, cy = 410, ch = 190, cw = 430, max = 48;
    g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(cx, cy - ch, cw, ch);
    const line = (v, color, t) => {
      const y = cy - ch * v / max;
      g.strokeStyle = color; if (g.setLineDash) g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + cw, y); g.stroke(); if (g.setLineDash) g.setLineDash([]);
      text(g, t, cx + cw - 6, y - 8, 17, color, {align: 'right'});
    };
    line(D.goal.target, INK.route, `цель ${D.goal.target}`);
    if (D.dock.cap !== D.goal.target) line(D.dock.cap, INK.attention, `док ${D.dock.cap}`);
    const days = D.days.slice(-7), bw = cw / 8;
    days.forEach((d, i) => {
      const bx = cx + 7 + i * bw, half = (bw - 14) / 2;
      g.fillStyle = 'rgba(143,211,224,0.4)'; g.fillRect(bx, cy - ch * d.made / max, half, ch * d.made / max);
      g.fillStyle = d.shipped >= D.goal.target ? INK.ok : INK.calm; g.fillRect(bx + half, cy - ch * d.shipped / max, half, ch * d.shipped / max);
      text(g, String(d.shipped), bx + half * 1.5, cy - ch * d.shipped / max - 6, 17, INK.text, {align: 'center'});
      text(g, 'д' + d.day, bx + half, cy + 22, 16, INK.dim, {align: 'center'});
    });
    text(g, 'бледное — дал цех · яркое — вывез док', cx, cy + 46, 16, INK.dim);
    text(g, 'В СИЛЕ', 30, 494, 19, INK.dim, {weight: 600});
    let yy = 524;
    text(g, `• док вывозит ${D.dock.cap} в сутки${D.dock.crewAt != null ? ', вторая бригада выйдет в день ' + dayOf(D.dock.crewAt) : ''}`, 30, yy, 19, INK.text); yy += 28;
    for (const x of D.inForce.slice(-3)) { text(g, `• ${x.title}, с дня ${x.day}`, 30, yy, 19, INK.calm); yy += 28; }
    text(g, 'ЖУРНАЛ ПОСЕЛЕНИЯ', 30, 668, 19, INK.dim, {weight: 600});
    yy = 698;
    for (const l of D.log.slice(-5).reverse()) { yy = wrap(g, `д${dayOf(l.t)} ${clockOf(l.t)} ${l.text}`, 30, yy, 440, 22, 17, INK.text) + 2; if (yy > 850) break; }
    // the mayor's stack
    text(g, 'СТОПКА РЕШЕНИЙ МЭРА', 500, 112, 19, INK.dim, {weight: 600});
    const open = district.openCards().slice().reverse();
    if (!me) wrap(g, 'Стопку поселения ведёт мэр. К вам его решения приходят карточками на ваш пюпитр.', 500, 160, 480, 32, 23, INK.text);
    else if (!open.length) text(g, 'Решений нет: всё, что пришло, решено.', 500, 160, 23, INK.text);
    else {
      const end = drawCard(g, open[0], 500, 118, 500, zones, proj.hover, 'rows');
      if (open.length > 1) {
        text(g, 'ЕЩЁ В СТОПКЕ', 500, end + 30, 19, INK.dim, {weight: 600});
        open.slice(1, 4).forEach((c, i) => text(g, `${c.title} · ${c.from}`, 500, end + 60 + i * 28, 20, INK.text));
      }
    }
    // the nodes of the district and the people who run them
    text(g, 'УЗЛЫ ПОСЕЛЕНИЯ', 1030, 112, 19, INK.dim, {weight: 600});
    const sd = S.days.at(-1), dd = D.days.at(-1), staff = shop.staff(), coming = S.people.filter(p => p.state === 'coming').length;
    const fat = district.avg('fatigue'), mood = district.avg('mood');
    // a node: its name, one or two lines under it, a rule below; returns where the next one starts
    const node = (y, name, a, b, color = INK.dim, extra = 0) => {
      text(g, name, 1030, y + 24, 23, INK.text, {weight: 600});
      text(g, a, 1030, y + 50, 17, INK.dim);
      if (b) text(g, b, 1030, y + 74, 17, color);
      const end = y + (b ? 88 : 64) + extra;
      g.fillStyle = INK.line; g.fillRect(1030, end, 540, 1);
      return end;
    };
    let ny = node(132, 'Сборочный цех', `начальник: ${D.chair ? S.people.find(p => p.id === D.chair).name : me ? 'кресло пусто' : 'вы'} · вчера ${sd ? sd.good : '—'}`,
      `людей ${staff.length}${coming ? ', в пути ' + coming : ''}${S.quits ? ', уволились ' + S.quits : ''} · ${REGIME_NAME[S.regime]}`, INK.dim, 26);
    text(g, 'усталость', 1030, ny - 12, 15, INK.dim); bar(g, 1110, ny - 23, 150, 12, fat, heat(fat));
    text(g, 'недовольство', 1290, ny - 12, 15, INK.dim); bar(g, 1396, ny - 23, 150, 12, mood, heat(mood));
    ny = node(ny, 'Док', `вывозит ${D.dock.cap} в сутки · вчера ${dd ? dd.shipped : '—'} · вторая бригада: ${D.dock.crew ? 'работает' : D.dock.crewAt != null ? 'выйдет в день ' + dayOf(D.dock.crewAt) : 'нет'}`,
      D.dock.stock ? `у ворот цеха лежит ${D.dock.stock}` : 'у ворот цеха пусто', D.dock.stock >= 6 ? INK.attention : INK.dim);
    ny = node(ny, 'Биржа труда', `свободно ${district.free()} человек`, '');
    node(ny, 'Медпункт', fat > 0.5 ? 'идут из сборочного цеха' : 'жалоб нет', '');
    text(g, 'КРЕСЛО ЦЕХА · кто может его занять', 1030, 516, 19, INK.dim, {weight: 600});
    district.cand.forEach((c, i) => {
      const p = S.people.find(q => q.id === c.id), seat = district.seat(c.id), y = 536 + i * 76;
      const gone = p.state === 'pool';
      text(g, c.name, 1030, y + 28, 22, seat === 'chair' ? INK.attention : gone ? INK.dim : INK.text, {weight: 600});
      text(g, gone ? 'уволился' : seat === 'bench' ? `${where(p)} · смена ${p.shift} · ${starText(p)}` : seatName[seat], 1030, y + 54, 16, INK.dim);
      if (seat !== 'bench' || gone) return;
      const bx = 1410, by = y + 8, bwid = 160, bh = 46, hot = proj.hover && proj.hover.appoint === c.id;
      g.fillStyle = hot ? 'rgba(242,179,61,0.3)' : 'rgba(143,211,224,0.1)'; g.fillRect(bx, by, bwid, bh);
      g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = 2; g.strokeRect(bx, by, bwid, bh);
      text(g, 'Назначить', bx + bwid / 2, by + 31, 21, hot ? INK.attention : INK.calm, {align: 'center', weight: 600});
      zones.push({x: bx, y: by, w: bwid, h: bh, appoint: c.id, label: `${c.name}: назначить начальником цеха`});
    });
  }
  function paintProjection() {
    proj.zones = [];
    sv.paint((g, W, H) => {
      g.fillStyle = 'rgba(6,14,20,0.74)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(6, 6, W - 12, H - 12);
      const view = proj.view, mine = view === (mayor() ? 'district' : 'shop');
      text(g, 'СТРАТЕГИЧЕСКИЙ ВИД', 30, 52, 32, INK.calm, {weight: 700});
      [['shop', 'ЦЕХ'], ['district', 'ПОСЕЛЕНИЕ']].forEach(([k, t], i) => {
        const bx = 430 + i * 122, by = 24, bw = i ? 160 : 112, bh = 38, cur = view === k, hot = proj.hover && proj.hover.tab === k;
        g.fillStyle = cur ? 'rgba(79,214,255,0.28)' : hot ? 'rgba(242,179,61,0.3)' : 'rgba(143,211,224,0.08)'; g.fillRect(bx, by, bw, bh);
        g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
        text(g, t, bx + bw / 2, by + 27, 21, cur ? INK.text : INK.calm, {align: 'center', weight: 600});
        proj.zones.push({x: bx, y: by, w: bw, h: bh, tab: k, label: 'вид: ' + t.toLowerCase()});
      });
      text(g, mine ? 'ваша должность' : 'чужая: только смотреть', 728, 52, 20, mine ? INK.dim : INK.attention);
      const cash = view === 'district' ? D.budget : shop.s.fund;
      text(g, `День ${shop.day()} · ${shop.clock()} · ×${speed} · ${view === 'district' ? 'бюджет поселения' : 'фонд цеха'} ${cash} кр`, W - 30, 52, 23, cash < 0 ? INK.danger : INK.text, {align: 'right'});
      g.fillStyle = INK.line; g.fillRect(24, 72, W - 48, 2);
      const zones = mine ? proj.zones : [];
      if (view === 'district') paintDistrictView(g, W, H, zones); else paintShopView(g, W, H, zones);
      if (tNow < noteUntil) text(g, noteText, W / 2, H - 20, 22, INK.attention, {align: 'center', weight: 600});
      else text(g, 'Глаза — мышь · E или клик — выбрать · V — свернуть · шаг или человек рядом сворачивают проекцию · тело остаётся в мире, время идёт', W / 2, H - 20, 18, INK.dim, {align: 'center'});
      // the point of the eyes
      const ex = proj.cx * W, ey = proj.cy * H;
      g.strokeStyle = INK.attention; g.lineWidth = 2;
      g.beginPath(); g.arc(ex, ey, 10, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(ex - 18, ey); g.lineTo(ex - 6, ey); g.moveTo(ex + 6, ey); g.lineTo(ex + 18, ey); g.stroke();
    });
  }
  function paintVisor() {
    const s = shop.s, d = s.days.at(-1);
    lens.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.55)'; g.fillRect(0, 0, W, H);
      text(g, `ВИЗОР · ${mayor() ? 'мэр · ' : ''}день ${shop.day()} · ${shop.clock()} · ×${speed}`, 18, H * 0.7, 36, INK.calm, {weight: 600});
      const dd = D.days.at(-1);
      const right = mayor() ? `флоту ${D.goal.target} к дню ${D.goal.byDay} · вчера вывезено ${dd ? dd.shipped : '—'} · у ворот ${D.dock.stock}`
        : s.goal.state === 'none' ? `вчера ${d ? d.good : '—'} · сегодня ${s.today.made - s.today.scrap}`
        : `цель ${s.goal.target} к дню ${s.goal.byDay} · вчера ${d ? d.good : '—'} · сегодня ${s.today.made - s.today.scrap}`;
      text(g, right, W - 18, H * 0.7, 34, INK.text, {align: 'right'});
    });
    const t = tNow < noteUntil ? noteText : '';
    lens.mesh.visible = !proj.on;
    note.mesh.visible = !!t && !proj.on;
    if (t) note.paint((g, W, H) => { g.fillStyle = 'rgba(30,22,8,0.72)'; g.fillRect(0, 0, W, H); text(g, t, W / 2, H * 0.7, fit(t, W, 32), INK.attention, {align: 'center', weight: 600}); });
  }
  function paintLabel(t) {
    if (t === labelText) return;
    labelText = t;
    label.mesh.visible = !!t;
    if (t) label.paint((g, W, H) => { g.fillStyle = 'rgba(8,18,24,0.72)'; g.fillRect(0, 0, W, H); text(g, t, W / 2, H * 0.7, fit(t, W, 36), INK.text, {align: 'center'}); });
  }

  // ---------- gaze and hands ----------
  const ray = new THREE.Raycaster();
  const center = new THREE.Vector2(0, 0);
  let held = null, gazeHit = null;
  const tableY = TB.top + 0.047;
  function pointOnTable() {
    ray.setFromCamera(center, camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    const t = (tableY + kit.position.y - o.y) / d.y;
    if (t < 0 || t > REACH + 0.6) return null;
    return o.clone().addScaledVector(d, t).sub(kit.position);
  }
  function sectorAt(x, z, sectors = SECTOR, span = SPAN) {
    const dx = x - TB.x, dz = z - TB.z, r = Math.hypot(dx, dz);
    if (r < 0.7 || r > 1.2) return null;
    const a = Math.atan2(dz, dx);
    for (const [k, c] of Object.entries(sectors)) if (Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) <= span[k] / 2 + 0.05) return k;
    return null;
  }
  const heldSector = () => held.kind === 'dfig' ? sectorAt(held.m.position.x, held.m.position.z, DSECTOR, DSPAN) : sectorAt(held.m.position.x, held.m.position.z);
  function gaze() {
    gazeHit = null;
    let hover = null;
    if (proj.on) {
      const x = proj.cx * PW, y = proj.cy * PH;
      const h = proj.zones.find(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) || null;
      if ((h && h.label) !== (proj.hover && proj.hover.label)) dirty.proj = true;
      proj.hover = h;
      paintLabel('');
      return;
    }
    if (held) {
      const p = pointOnTable();
      if (p) {
        const dx = p.x - TB.x, dz = p.z - TB.z, r = Math.hypot(dx, dz) || 1, k = Math.min(1, 1.12 / r);
        held.m.position.set(TB.x + dx * k, TB.top + 0.09, TB.z + dz * k);
      }
      const sec = heldSector();
      if (held.kind === 'dfig') paintLabel(sec === 'chair' ? 'E — назначить начальником цеха: примет дела через час' : 'E — вернуть фигурку на место');
      else paintLabel(sec ? `E — поставить: ${sec === 'rest' ? 'отдых' : 'смена ' + sec}, с завтрашних 06:00` : 'E — вернуть фигурку на место');
      return;
    }
    ray.setFromCamera(center, camera);
    const targets = [cardPanel.mesh, knob, ...(scale === 'shop' ? figs : dfigs).values(), ...crates.filter(m => m.visible), ...[...people.values()].map(f => f.g), ...S.pick.filter(m => m.visible), ...(mayorFig.g.visible ? [mayorFig.g] : []), ...blockers];
    const hit = ray.intersectObjects(targets, true)[0];
    const near = hit && hit.distance <= REACH;
    if (hit && hit.object === cardPanel.mesh && hit.uv) {
      const x = hit.uv.x * cardPanel.W, y = (1 - hit.uv.y) * cardPanel.H;
      const z = cardZones.find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (z && near) { hover = z; gazeHit = {kind: 'option', z}; paintLabel(`E — выбрать: ${z.label}`); }
      else paintLabel(near ? 'Стопка решений' : 'Стопка решений — подойдите ближе');
    } else if (hit && hit.object === knob) {
      gazeHit = near ? {kind: 'knob'} : null;
      paintLabel(`Рычаг масштаба стола${near ? ': E — ' + (scale === 'shop' ? 'поселение' : 'цех, 1:25') : ' — подойдите ближе'}`);
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'pile') {
      paintLabel(`У ворот лежит ${D.dock.stock}: док вывозит ${D.dock.cap} в сутки`);
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'lift') {
      gazeHit = near ? {kind: 'lift', id: hit.object.userData.id} : null;
      paintLabel(S.liftLabel(hit.object.userData.id, near));
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'mayor') {
      paintLabel('Мэр поселения · цель цеху прислал он, ему её прислал губернатор');
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'docker') {
      paintLabel(`Докер · ${hit.object.userData.crew ? 'вторая' : 'первая'} бригада дока`);
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'tram') {
      paintLabel('Вахтовый трамвай: возит смены между заводом и жилыми блоками');
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'cart') {
      paintLabel('Погрузчик: возит модули от ворот цеха в док');
    } else if (hit && hit.object.userData && hit.object.userData.kind === 'dockpile') {
      paintLabel(`У трапа с утра ${S.dock.arrived}: док грузит транспорт флота`);
    } else if (hit && hit.object.userData && hit.object.userData.id) {
      const u = hit.object.userData, p = shop.s.people.find(q => q.id === u.id);
      if (u.kind === 'fig') {
        const can = near && !mayor();
        gazeHit = can ? {kind: 'fig', id: p.id, m: hit.object} : null;
        paintLabel(`${p.name} · смена ${p.shift}${p.planShift ? ' → ' + p.planShift : ''} · ${where(p)}${mayor() ? ' · смены ставит начальник цеха' : near ? ' · E — взять фигурку' : ''}`);
      } else if (u.kind === 'dfig') {
        const seat = district.seat(p.id), can = near && mayor() && seat === 'bench';
        gazeHit = can ? {kind: 'dfig', id: p.id, m: hit.object} : null;
        paintLabel(`${p.name} · ${seatName[seat]}${!mayor() ? ' · назначает мэр' : can ? ' · E — взять фигурку' : ''}`);
      } else paintLabel(`${p.name} · ${where(p)} · усталость ${pct(p.fatigue)} · недовольство ${pct(p.mood)} · ${starText(p)}`);
    } else paintLabel('');
    if ((hover && hover.label) !== (cardHover && cardHover.label)) { cardHover = hover; dirty.card = true; }
  }
  function dropFigure(sec) {
    const h = held; held = null;
    if (h && h.kind === 'dfig') { if (sec === 'chair') district.appoint(h.id); }
    else if (h && sec) {
      shop.plan(h.id, sec);
      const p = shop.s.people.find(q => q.id === h.id);
      say(`${p.name}: ${sec === 'rest' ? 'выходной' : 'смена ' + sec} с завтрашних 06:00.`);
    }
    layoutFigures(); paintRing(); layoutDistrict(); dirty.proj = dirty.card = true;
  }
  function decide(card, key, label) {
    if (stack().decide(card, key)) say(`Решение: ${label}.`);
    layoutDistrict();
    dirty.card = dirty.proj = true;
  }
  function use() {
    if (proj.on) {
      const z = proj.hover;
      if (!z) return;
      if (z.tab) { proj.view = z.tab; proj.hover = null; dirty.proj = true; }
      else if (z.appoint) { district.appoint(z.appoint); layoutDistrict(); dirty.proj = dirty.card = true; }
      else if (z.card) decide(z.card, z.key, z.label);
      else if (z.person) { shop.plan(z.person, z.shift); say(z.label + '.'); layoutFigures(); paintRing(); dirty.proj = true; }
      return;
    }
    if (held) { dropFigure(heldSector()); return; }
    if (!gazeHit) return;
    if (gazeHit.kind === 'option') decide(gazeHit.z.card, gazeHit.z.key, gazeHit.z.label);
    else if (gazeHit.kind === 'knob') setScale(scale === 'shop' ? 'district' : 'shop');
    else if (gazeHit.kind === 'lift') { const t = S.useLift(gazeHit.id); if (t) say(t); }
    else if (gazeHit.kind === 'fig' || gazeHit.kind === 'dfig') held = {id: gazeHit.id, m: gazeHit.m, kind: gazeHit.kind};
  }

  // ---------- the floor follows the model ----------
  const dirty = {card: true, proj: true};
  function handle(e) {
    if (e.type === 'made') {
      const B = BENCH[e.bench]; if (!B) return;
      const m = B.tray[B.count % 10];
      m.material = e.scrap ? M.scrap : M.module; m.visible = true; B.count++;
    } else if (e.type === 'card') { const c = shop.s.cards.find(x => x.id === e.id); if (c && c.id !== 'goal' && !mayor()) say(`Новая карточка в стопке: ${c.title}.`, 8); dirty.card = dirty.proj = true; }
    else if (e.type === 'log') { if (!mayor()) say(e.text, 7); }
    else if (e.type === 'decided' || e.type === 'plan') dirty.card = dirty.proj = true;
  }
  // what reaches the mayor: the cards and the journal of the district, not the talk of the shop
  function handleDistrict(e) {
    if (e.type === 'card') { const c = D.cards.find(x => x.id === e.id); if (c && c.kind !== 'gov' && c.kind !== 'chair') say(`Новая карточка в стопке: ${c.title}.`, 8); }
    else if (e.type === 'log') say(e.text, 7);
    dirty.card = dirty.proj = true;
    layoutDistrict();
  }
  let firstFloor = true;
  function updatePeople(dt) {
    const pace = Math.min(speed, 4);
    let waitN = 0;
    for (const p of shop.s.people) {
      let f = people.get(p.id);
      const want = p.state === 'manager' ? 'office' : p.state === 'staff' && p.duty ? (p.bench >= 0 ? 'bench' : 'wait') : 'none';
      if (!f && want === 'none') continue;
      let came = null;
      if (!f) { f = figure(p); people.set(p.id, f); came = wayIn(p); f.g.position.copy(came[0]); }
      if (p.isNew && !f.isNew) { f.isNew = true; f.base.set(0xd9822b); }
      const target = want === 'office' ? 'o' : want === 'bench' ? 'b' + p.bench : want === 'wait' ? 'w' : 'out';
      if (target !== f.target) {
        f.target = target;
        const o = lane(p.id);
        if (f.state === 'office') { f.state = 'none'; f.g.position.copy(GATE_IN); }   // back from the office: in through the gate
        if (want === 'office') { f.path = []; f.g.position.set(MGR.x, 0, MGR.z); f.g.rotation.y = Math.atan2(TB.x - MGR.x, TB.z - MGR.z); f.state = want; }
        else
        if (want === 'bench') f.path = f.state === 'none' ? [...(came || []), ...pathTo(p.bench, p.id)] : [new THREE.Vector3(f.g.position.x, 0, 4).add(o), ...pathTo(p.bench, p.id).slice(2)];
        else if (want === 'wait') f.path = [...(f.state === 'none' && came || []), GATE.clone().add(o), new THREE.Vector3(-13.6, 0, 4).add(o), waitSpot(waitN)];
        else f.path = inShop(f.g.position) ? [new THREE.Vector3(f.g.position.x, 0, 4).add(o), new THREE.Vector3(0, 0, 4).add(o), GATE.clone().add(o), ...wayOut(p)] : wayOut(p).slice(-1);
        if ((firstFloor || speed >= 5) && want !== 'none' && want !== 'office') { f.g.position.copy(f.path.at(-1)); f.path = []; }
        if (speed >= 5 && want === 'none') f.path = [f.g.position.clone()];
        f.state = want;
      }
      if (want === 'wait') waitN++;
      let moving = false;
      if (f.path.length) {
        const goal = f.path[0], pos = f.g.position;
        const dx = goal.x - pos.x, dz = goal.z - pos.z, d = Math.hypot(dx, dz);
        const v = 1.35 * (0.88 + (p.id * 37 % 25) / 100) * (1 - 0.4 * p.fatigue) * pace * dt;
        if (d <= v) { pos.x = goal.x; pos.z = goal.z; f.path.shift(); }
        else { pos.x += dx / d * v; pos.z += dz / d * v; f.g.rotation.y = Math.atan2(dx, dz); moving = true; }
      }
      // at the platform: gets on if the tram stands there, waits for it if it is away
      if (!f.path.length && want === 'none') {
        if (S.TRAM.here || speed >= 5) { scene.remove(f.g); people.delete(p.id); continue; }
        f.g.rotation.y = -Math.PI / 2;
      }
      const work = want === 'bench' && !moving && !f.path.length;
      if (work) {
        f.g.rotation.y = 0;
        const B = BENCH[p.bench];
        if (B.who !== p.id) { B.who = p.id; B.count = 0; for (const m of B.tray) m.visible = false; }
      }
      if (want === 'wait' && !moving && !f.path.length) f.g.rotation.y = Math.PI / 2;
      // posture: fatigue bends the back and the head and slows the hands; discontent is in the face
      const fat = p.fatigue;
      f.hip.rotation.x = (work ? 0.12 : 0.02) + 0.38 * fat;
      f.head.rotation.x = 0.55 * fat;
      f.phase += dt * (moving ? 7 : 5.5 * (1 - 0.6 * fat * fat)) * pace;
      f.arms.forEach((a, i) => { a.rotation.x = work ? -(0.95 + (0.32 - 0.18 * fat) * Math.sin(f.phase + i * 1.7)) : moving ? 0.35 * Math.sin(f.phase + i * Math.PI) : -0.05 - 0.15 * fat; });
      f.g.position.y = want === 'office' ? OF.y : moving ? Math.abs(Math.sin(f.phase)) * 0.03 : 0;
      if (want === 'office') f.tint.color.set(0x2f7f86); else f.tint.color.copy(f.base).lerp(new THREE.Color(0x6a6a6a), fat * 0.6);
      drawFace(f, p);
      // the body's own signal: a person close by folds the projection
      if (proj.on && Math.abs(P.pos.y - f.g.position.y) < 1 && Math.hypot(P.pos.x - f.g.position.x, P.pos.z - f.g.position.z) < 1.1) closeProjection(`Сигнал тела: рядом ${p.name} — проекция свёрнута.`);
      // the hologram mirrors the floor
      let dot = holoDots.get(p.id);
      if (!dot) { dot = new THREE.Mesh(holoFig, new THREE.MeshBasicMaterial({color: 0x8fd3e0})); holo.add(dot); holoDots.set(p.id, dot); }
      dot.position.set(f.g.position.x * HS, 0.036 + f.g.position.y * HS, f.g.position.z * HS);
      dot.visible = inShop(f.g.position);
      dot.material.color.set(p.isNew ? 0xd9822b : 0x8fd3e0).lerp(new THREE.Color(0xff5a4a), fat);
    }
    firstFloor = false;
    for (const [id, dot] of holoDots) if (!people.has(id)) { holo.remove(dot); holoDots.delete(id); }
    youDot.position.set(P.pos.x * HS, 0.05 + P.pos.y * HS, P.pos.z * HS);
    youDot.visible = inShop(P.pos);
    const on = shop.staff().some(p => p.duty);
    for (const l of hallLights) l.intensity += ((on ? 14 : 1.5) - l.intensity) * Math.min(1, dt * 2);
  }

  // ---------- input from the page ----------
  function key(code, down) {
    if (!down) { keys.delete(code); return; }
    if (keys.has(code)) return;
    keys.add(code);
    if (proj.on && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) closeProjection('Шаг — проекция свёрнута.');
    if (code === 'KeyE') use();
    if (code === 'KeyV') { if (proj.on) closeProjection('Проекция свёрнута.'); else openProjection(); }
    if (code === 'KeyT') { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; say(`Время стенда ×${speed} (только для проверки).`); }
  }
  function look(dx, dy) {
    if (proj.on) {   // the eyes run over the projection; the head stays
      proj.cx = Math.max(0, Math.min(1, proj.cx + dx / 1100));
      proj.cy = Math.max(0, Math.min(1, proj.cy + dy / 620));
      return;
    }
    P.yaw -= dx * 0.0022;
    P.pitch = Math.max(-1.45, Math.min(1.45, P.pitch - dy * 0.0022));
  }

  // ---------- the loop ----------
  let last = null, tCard = -1e9, tBoard = -1e9, tProj = -1e9, tRing = -1e9;
  function frame(now) {
    tNow = now;
    const dt = last === null ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;   // a clock that steps back moves nothing
    district.advance(dt * speed / HOUR_S);
    for (const e of shop.drain()) handle(e);
    for (const e of district.drain()) handleDistrict(e);
    S.tick({dt, now, t: shop.s.t, hour: shop.s.t % 24, pace: Math.min(speed, 4), P, crew: D.dock.crew,
      bounds: Object.values(REGIMES[shop.s.regime]).map(w => w[0] % 24),
      rate: Math.min(D.dock.cap, Math.max(1, (shop.s.days.at(-1) ? shop.s.days.at(-1).good : 24) + D.dock.stock))});
    moveBody(dt);
    updatePeople(dt);
    for (const p of [...Object.values(sectorLabels), ...Object.values(dLabels), ...Object.values(dNodeLabels)]) p.mesh.quaternion.copy(camera.quaternion);
    if (scale === 'district') {   // the loaders and you, where they are in the settlement
      dCarts.forEach((m, i) => { const c = S.dock.carts[i].g.position, [x, z] = onPlan(c.x, c.z); m.position.set(x, 0.01, z); m.visible = S.dock.carts[i].dir !== 0; });
      const [x, z] = onPlan(P.pos.x, P.pos.z); dYou.position.set(x, 0.012 + P.pos.y * PLAN.ky, z);
    }
    gaze();
    if (dirty.card || now - tCard > 1000) { paintCard(); dirty.card = false; tCard = now; }
    if (now - tBoard > 500) { paintBoard(); paintVisor(); paintNodes(); tBoard = now; }
    if (now - tRing > 700) { layoutFigures(); paintRing(); layoutDistrict(); if (scale === 'district') paintDistrictTable(); tRing = now; }
    proj.k += ((proj.on ? 1 : 0) - proj.k) * (dt ? Math.min(1, dt * 10) : 1);
    veil.material.opacity = 0.6 * proj.k;
    veil.visible = sv.mesh.visible = proj.k > 0.02;
    sv.mesh.material.opacity = proj.k;
    if (proj.on && (dirty.proj || now - tProj > 150)) { paintProjection(); dirty.proj = false; tProj = now; }
    renderer.render(scene, camera);
  }

  // Bench only: which chair you hold. Who gets it in the game (a grade or a post) is not decided.
  // The mayor starts in his office in the town hall, the lift waits at his floor; the shop manager, in the office over the shop.
  function seat() {
    kit.position.copy(mayor() ? KO : new THREE.Vector3());
    mayorFig.g.visible = !mayor(); idle[0].visible = mayor(); idle[1].visible = !mayor();
    if (!mayor()) return;
    P.pos.set(START.x, OF.y, START.z).add(KO);
    S.setLift(S.L.top);
    setScale('district');
  }
  function setPost(post) {
    if (!district.setPost(post)) return false;
    seat(); moveBody(0);
    dirty.card = dirty.proj = true;
    return true;
  }

  resize();
  moveBody(0);
  ui.cross(true);
  layoutFigures(); paintRing(); layoutDistrict(); paintCard(); paintBoard(); paintVisor(); paintNodes();
  seat(); moveBody(0);
  const api = {shop, district, S, kit, KO, mayorFig, P, camera, proj, figs, dfigs, people, crates, knob, BENCH, TB, LEC, START, OF, MGR, keys, cardPanel, cardZones: () => cardZones,
    key, look, use, openProjection, closeProjection, say, setPost, setScale, frame,
    get scale() { return scale; },
    get speed() { return speed; }, set speed(x) { speed = x; },
    get held() { return held; }, get gazeHit() { return gazeHit; }, get label() { return labelText; },
    sectorAt, place, zones: () => proj.zones,
    stats: () => ({solids: solids.length, blockers: blockers.length, figs: figs.size, people: people.size})};
  return {api, frame, resize};
}
