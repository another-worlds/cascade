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
// - The stack of decisions on a lectern by the table: the goal from the station council on top («raise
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
// Bench only, marked: the time speed (T: ×1, ×5, ×20, ×60; from ×5 on the floor is a time-lapse: people do not
// walk, they are where they should be) and ?at=HOURS, ?seed=N. Who gets the strategic
// view (a grade or a post) is an open question; here the button is simply there.
import { panel, text, INK } from './devices.mjs';
import { createShop, BENCHES, REGIME_NAME, clockOf, dayOf } from './manager-model.mjs';

export function run({THREE, canvas, ui, size, search = '', pixelRatio = 1, makeCanvas}) {
  const Q = new URLSearchParams(search);
  const shop = createShop(Number(Q.get('seed')) || 7);
  const SPEEDS = [1, 5, 20, 60];
  let speed = SPEEDS.includes(Number(Q.get('speed'))) ? Number(Q.get('speed')) : 1;
  const HOUR_S = 6;                      // real seconds in a game hour at ×1
  if (Number(Q.get('at')) > 0) shop.advance(Number(Q.get('at')));
  let tNow = 0;

  // ---------- renderer, scene, camera ----------
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setPixelRatio(Math.min(2, pixelRatio));
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f141b);
  const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.03, 400);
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
  // the south wall with the gate (проходная) in the middle; a turnstile keeps the body in
  box(X1, 0, Z2, -1.6, HALL_H, Z2 + 0.3, M.wall);
  box(1.6, 0, Z2, X2, HALL_H, Z2 + 0.3, M.wall);
  deco(-1.6, 3, Z2, 1.6, HALL_H, Z2 + 0.3, M.wall);
  box(-1.6, 0, Z2 - 0.4, 1.6, 1.0, Z2 - 0.3, M.steel);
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
  const TB = {x: 0, z: -8.5, r: 1.15, top: OF.y + 0.95};
  const tbody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.9, 32), M.table);
  tbody.position.set(TB.x, OF.y + 0.45, TB.z); scene.add(tbody); blockers.push(tbody);
  const ttop = new THREE.Mesh(new THREE.CylinderGeometry(TB.r, TB.r, 0.06, 48), M.dark);
  ttop.position.set(TB.x, TB.top - 0.03, TB.z); scene.add(ttop); blockers.push(ttop);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(TB.r, 0.012, 6, 64), M.holo);
  rim.rotation.x = Math.PI / 2; rim.position.set(TB.x, TB.top, TB.z); scene.add(rim);
  solids.push({x1: TB.x - 1.05, x2: TB.x + 1.05, y1: OF.y, y2: TB.top, z1: TB.z - 1.05, z2: TB.z + 1.05});
  const holoLight = new THREE.PointLight(0x4fd6ff, 2, 3.5, 1.5);
  holoLight.position.set(TB.x, TB.top + 0.4, TB.z); scene.add(holoLight);

  // the hologram of the shop at 1:25, turned as the shop itself
  const HS = 1 / 25;
  const holo = new THREE.Group();
  holo.position.set(TB.x, TB.top + 0.12, TB.z);
  scene.add(holo);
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
  beam.position.set(TB.x, TB.top + 0.06, TB.z); scene.add(beam);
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
  for (const [k, a] of Object.entries(SECTOR)) {
    const sh = new THREE.Shape(), h = SPAN[k] / 2;
    sh.absarc(0, 0, 1.12, a - h, a + h, false);
    sh.absarc(0, 0, 0.8, a + h, a - h, true);
    const g = new THREE.ShapeGeometry(sh, 16); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: SECTOR_COLOR[k], transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false}));
    m.position.set(TB.x, TB.top + 0.004, TB.z); scene.add(m);
  }
  const sectorLabels = {};
  for (const [k, a] of Object.entries(SECTOR)) {
    const p = panel(THREE, 0.36, 0.08, 90, {depthTest: true, order: 3});
    p.mesh.position.set(TB.x + Math.cos(a) * 0.96, TB.top + 0.24, TB.z + Math.sin(a) * 0.96);
    scene.add(p.mesh); sectorLabels[k] = p;
  }
  const figGeo = new THREE.CapsuleGeometry(0.022, 0.05, 3, 8);
  const figs = new Map();   // person id → figurine

  // ---------- where you start, and the stack of decisions on a lectern by the table ----------
  const START = {x: -0.2, z: -10.75};
  const LEC = {x: -1.5, z: -9.75};
  deco(LEC.x - 0.05, OF.y, LEC.z - 0.05, LEC.x + 0.05, OF.y + 1.05, LEC.z + 0.05, M.steel);
  solids.push({x1: LEC.x - 0.3, x2: LEC.x + 0.3, y1: OF.y, y2: OF.y + 1.2, z1: LEC.z - 0.3, z2: LEC.z + 0.3});
  const cardPanel = panel(THREE, 0.9, 0.62, 640, {depthTest: true, order: 3});
  const lectern = new THREE.Group();
  lectern.position.set(LEC.x, OF.y + 1.22, LEC.z);
  lectern.rotation.order = 'YXZ';
  lectern.rotation.set(-0.6, Math.atan2(START.x - LEC.x, START.z - LEC.z), 0);
  lectern.add(cardPanel.mesh);
  // the cards under the top one: the thicker the stack, the more waits
  const stackMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.58, 1), new THREE.MeshLambertMaterial({color: 0x2f5560, emissive: 0x0a2a33}));
  lectern.add(stackMesh);
  scene.add(lectern);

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
  const people = new Map();   // id → figure on the floor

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

  const proj = {on: false, k: 0, cx: 0.5, cy: 0.5, zones: [], hover: null, opened: 0, closed: 0, why: ''};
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
      text(g, o.label, bx + 12, by + 34 * k, 26 * k, hot ? INK.attention : INK.calm, {weight: 600});
      const after = wrap(g, '+ ' + o.pros, bx + 12, by + 64 * k, bw - 24, 23 * k, 19 * k, INK.ok);
      wrap(g, '− ' + o.cons, bx + 12, cols ? Math.max(after, by + 110 * k) : after, bw - 24, 23 * k, 19 * k, '#ff9a8a');
      zones.push({x: bx, y: by, w: bw, h: bh, card: c.id, key: o.key, label: o.label});
    });
    return cols ? yy + bh : yy + c.options.length * (bh + 10);
  }
  let cardZones = [], cardHover = null;
  function paintCard() {
    cardZones = [];
    cardPanel.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.88)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
      const open = shop.openCards();
      if (!open.length) {
        text(g, 'СТОПКА РЕШЕНИЙ', 30, 50, 24, INK.dim, {weight: 600});
        text(g, 'Решений нет. Новые карточки приходят сверху и из цеха.', 30, 110, 26, INK.text);
      } else {
        drawCard(g, open.at(-1), 30, 14, W - 60, cardZones, cardHover, 'cols', 1.3);
        text(g, open.length > 1 ? `в стопке ещё ${open.length - 1}` : 'последняя в стопке', W - 30, H - 24, 20, INK.dim, {align: 'right'});
      }
      const f = shop.s.inForce.at(-1);
      text(g, f ? `В силе: ${f.title}, с дня ${f.day}` : 'В силе: ' + REGIME_NAME[shop.s.regime], 30, H - 24, 20, INK.calm);
    });
    const thick = Math.max(0.002, 0.012 * shop.openCards().length);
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
      text(g, `/ ${s.goal.target}`, 960, 190, 60, INK.dim, {weight: 600});
      const sr = s.today.scrap / Math.max(1, s.today.made);
      text(g, `брак ${Math.round(sr * 100)} %`, 760, 250, 32, sr > 0.1 ? INK.danger : INK.dim);
      text(g, 'ВЧЕРА', 1300, 70, 34, INK.dim, {weight: 600});
      text(g, d ? String(d.good) : '—', 1300, 190, 120, INK.text, {weight: 600});
      const on = shop.staff().filter(p => p.duty), wait = on.filter(p => p.bench < 0).length;
      text(g, `на смене ${on.length}${wait ? ', ждут станка ' + wait : ''}`, 1300, 250, 32, wait ? INK.attention : INK.dim);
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
          scene.add(m); figs.set(p.id, m);
        }
        m.material.color.set(p.state === 'coming' ? 0x5d8794 : p.isNew ? 0xd9822b : 0x8fd3e0).lerp(new THREE.Color(0xff5a4a), p.fatigue * 0.8);
        m.userData.mark.visible = !!(p.planShift || p.planOff);
        if (held && held.id === p.id) return;
        const rows = n > 7 ? 2 : 1, per = Math.ceil(n / rows), row = Math.floor(i / per), j = i % per;
        const spread = Math.min(SPAN[k] - 0.1, per * 0.1);
        const ang = a - spread / 2 + (j + 0.5) * spread / per;
        const rr = rows === 1 ? 0.96 : (row ? 1.04 : 0.88);
        m.position.set(TB.x + Math.cos(ang) * rr, TB.top + 0.047, TB.z + Math.sin(ang) * rr);
      });
    }
    for (const [id, m] of figs) if (!seen.has(id)) { scene.remove(m); figs.delete(id); }
  }
  function paintProjection() {
    proj.zones = [];
    const s = shop.s;
    sv.paint((g, W, H) => {
      g.fillStyle = 'rgba(6,14,20,0.74)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(6, 6, W - 12, H - 12);
      text(g, 'СТРАТЕГИЧЕСКИЙ ВИД', 30, 52, 32, INK.calm, {weight: 700});
      text(g, 'проекция визора · сборочный цех · средний уровень', 430, 52, 21, INK.dim);
      text(g, `День ${shop.day()} · ${shop.clock()} · ×${speed} · фонд ${s.fund} кр`, W - 30, 52, 25, s.fund < 0 ? INK.danger : INK.text, {align: 'right'});
      g.fillStyle = INK.line; g.fillRect(24, 72, W - 48, 2);
      // the goal and the week
      text(g, s.goal.from.toUpperCase() + ' · ЦЕЛЬ', 30, 112, 19, INK.dim, {weight: 600});
      text(g, `${s.goal.target} ${s.goal.what} к ${s.goal.byDay}-му дню`, 30, 148, 29, INK.text, {weight: 600});
      const st = {open: 'цель открыта', done: 'цель выполнена', failed: 'цель не выполнена'}[s.goal.state];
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
        const end = drawCard(g, open[0], 500, 118, 500, proj.zones, proj.hover, 'rows');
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
          proj.zones.push({x: bx, y: by, w: bwid, h: bhgt, person: p.id, shift: key, label: `${p.name}: ${key === 'rest' ? 'отдых' : 'смена ' + key} с завтрашних 06:00`});
        });
      });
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
      text(g, `ВИЗОР · день ${shop.day()} · ${shop.clock()} · ×${speed}`, 18, H * 0.7, 36, INK.calm, {weight: 600});
      text(g, `цель ${s.goal.target} к дню ${s.goal.byDay} · вчера ${d ? d.good : '—'} · сегодня ${s.today.made - s.today.scrap}`, W - 18, H * 0.7, 34, INK.text, {align: 'right'});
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
    const t = (tableY - o.y) / d.y;
    if (t < 0 || t > REACH + 0.6) return null;
    return o.clone().addScaledVector(d, t);
  }
  function sectorAt(x, z) {
    const dx = x - TB.x, dz = z - TB.z, r = Math.hypot(dx, dz);
    if (r < 0.7 || r > 1.2) return null;
    const a = Math.atan2(dz, dx);
    for (const [k, c] of Object.entries(SECTOR)) if (Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) <= SPAN[k] / 2 + 0.05) return k;
    return null;
  }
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
      const sec = sectorAt(held.m.position.x, held.m.position.z);
      paintLabel(sec ? `E — поставить: ${sec === 'rest' ? 'отдых' : 'смена ' + sec}, с завтрашних 06:00` : 'E — вернуть фигурку на место');
      return;
    }
    ray.setFromCamera(center, camera);
    const targets = [cardPanel.mesh, ...figs.values(), ...[...people.values()].map(f => f.g), ...blockers];
    const hit = ray.intersectObjects(targets, true)[0];
    const near = hit && hit.distance <= REACH;
    if (hit && hit.object === cardPanel.mesh && hit.uv) {
      const x = hit.uv.x * cardPanel.W, y = (1 - hit.uv.y) * cardPanel.H;
      const z = cardZones.find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (z && near) { hover = z; gazeHit = {kind: 'option', z}; paintLabel(`E — выбрать: ${z.label}`); }
      else paintLabel(near ? 'Стопка решений' : 'Стопка решений — подойдите ближе');
    } else if (hit && hit.object.userData && hit.object.userData.id) {
      const u = hit.object.userData, p = shop.s.people.find(q => q.id === u.id);
      if (u.kind === 'fig') {
        gazeHit = near ? {kind: 'fig', id: p.id, m: hit.object} : null;
        paintLabel(`${p.name} · смена ${p.shift}${p.planShift ? ' → ' + p.planShift : ''} · ${where(p)}${near ? ' · E — взять фигурку' : ''}`);
      } else paintLabel(`${p.name} · ${where(p)} · усталость ${pct(p.fatigue)} · недовольство ${pct(p.mood)} · ${starText(p)}`);
    } else paintLabel('');
    if ((hover && hover.label) !== (cardHover && cardHover.label)) { cardHover = hover; dirty.card = true; }
  }
  function dropFigure(sec) {
    const h = held; held = null;
    if (h && sec) {
      shop.plan(h.id, sec);
      const p = shop.s.people.find(q => q.id === h.id);
      say(`${p.name}: ${sec === 'rest' ? 'выходной' : 'смена ' + sec} с завтрашних 06:00.`);
    }
    layoutFigures(); paintRing(); dirty.proj = true;
  }
  function decide(card, key, label) {
    if (shop.decide(card, key)) say(`Решение: ${label}.`);
    dirty.card = dirty.proj = true;
  }
  function use() {
    if (proj.on) {
      const z = proj.hover;
      if (!z) return;
      if (z.card) decide(z.card, z.key, z.label);
      else if (z.person) { shop.plan(z.person, z.shift); say(z.label + '.'); layoutFigures(); paintRing(); dirty.proj = true; }
      return;
    }
    if (held) { dropFigure(sectorAt(held.m.position.x, held.m.position.z)); return; }
    if (!gazeHit) return;
    if (gazeHit.kind === 'option') decide(gazeHit.z.card, gazeHit.z.key, gazeHit.z.label);
    else if (gazeHit.kind === 'fig') held = {id: gazeHit.id, m: gazeHit.m};
  }

  // ---------- the floor follows the model ----------
  const dirty = {card: true, proj: true};
  function handle(e) {
    if (e.type === 'made') {
      const B = BENCH[e.bench]; if (!B) return;
      const m = B.tray[B.count % 10];
      m.material = e.scrap ? M.scrap : M.module; m.visible = true; B.count++;
    } else if (e.type === 'card') { const c = shop.s.cards.find(x => x.id === e.id); if (c && c.id !== 'goal') say(`Новая карточка в стопке: ${c.title}.`, 8); dirty.card = dirty.proj = true; }
    else if (e.type === 'log') say(e.text, 7);
    else if (e.type === 'decided' || e.type === 'plan') dirty.card = dirty.proj = true;
  }
  let firstFloor = true;
  function updatePeople(dt) {
    const pace = Math.min(speed, 4);
    let waitN = 0;
    for (const p of shop.s.people) {
      let f = people.get(p.id);
      const want = p.state === 'staff' && p.duty ? (p.bench >= 0 ? 'bench' : 'wait') : 'none';
      if (!f && want === 'none') continue;
      if (!f) { f = figure(p); people.set(p.id, f); f.g.position.copy(GATE_IN).add(lane(p.id)).setZ(GATE_IN.z + (p.id % 4) * 0.8); }
      if (p.isNew && !f.isNew) { f.isNew = true; f.base.set(0xd9822b); }
      const target = want === 'bench' ? 'b' + p.bench : want === 'wait' ? 'w' : 'out';
      if (target !== f.target) {
        f.target = target;
        const o = lane(p.id);
        if (want === 'bench') f.path = f.state === 'none' ? pathTo(p.bench, p.id) : [new THREE.Vector3(f.g.position.x, 0, 4).add(o), ...pathTo(p.bench, p.id).slice(2)];
        else if (want === 'wait') f.path = [GATE.clone().add(o), new THREE.Vector3(-13.6, 0, 4).add(o), waitSpot(waitN)];
        else f.path = [new THREE.Vector3(f.g.position.x, 0, 4).add(o), new THREE.Vector3(0, 0, 4).add(o), GATE.clone().add(o), GATE_IN.clone().add(o)];
        if ((firstFloor || speed >= 5) && want !== 'none') { f.g.position.copy(f.path.at(-1)); f.path = []; }
        if (speed >= 5 && want === 'none') f.path = [GATE_IN.clone()], f.g.position.copy(GATE_IN);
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
        if (!f.path.length && want === 'none') { scene.remove(f.g); people.delete(p.id); continue; }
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
      f.g.position.y = moving ? Math.abs(Math.sin(f.phase)) * 0.03 : 0;
      f.tint.color.copy(f.base).lerp(new THREE.Color(0x6a6a6a), fat * 0.6);
      drawFace(f, p);
      // the body's own signal: a person close by folds the projection
      if (proj.on && Math.abs(P.pos.y - f.g.position.y) < 1 && Math.hypot(P.pos.x - f.g.position.x, P.pos.z - f.g.position.z) < 1.1) closeProjection(`Сигнал тела: рядом ${p.name} — проекция свёрнута.`);
      // the hologram mirrors the floor
      let dot = holoDots.get(p.id);
      if (!dot) { dot = new THREE.Mesh(holoFig, new THREE.MeshBasicMaterial({color: 0x8fd3e0})); holo.add(dot); holoDots.set(p.id, dot); }
      dot.position.set(f.g.position.x * HS, 0.036, f.g.position.z * HS);
      dot.material.color.set(p.isNew ? 0xd9822b : 0x8fd3e0).lerp(new THREE.Color(0xff5a4a), fat);
    }
    firstFloor = false;
    for (const [id, dot] of holoDots) if (!people.has(id)) { holo.remove(dot); holoDots.delete(id); }
    youDot.position.set(P.pos.x * HS, 0.05 + P.pos.y * HS, P.pos.z * HS);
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
    const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000); last = now;
    shop.advance(dt * speed / HOUR_S);
    for (const e of shop.drain()) handle(e);
    moveBody(dt);
    updatePeople(dt);
    for (const p of Object.values(sectorLabels)) p.mesh.quaternion.copy(camera.quaternion);
    gaze();
    if (dirty.card || now - tCard > 1000) { paintCard(); dirty.card = false; tCard = now; }
    if (now - tBoard > 500) { paintBoard(); paintVisor(); tBoard = now; }
    if (now - tRing > 700) { layoutFigures(); paintRing(); tRing = now; }
    proj.k += ((proj.on ? 1 : 0) - proj.k) * (dt ? Math.min(1, dt * 10) : 1);
    veil.material.opacity = 0.6 * proj.k;
    veil.visible = sv.mesh.visible = proj.k > 0.02;
    sv.mesh.material.opacity = proj.k;
    if (proj.on && (dirty.proj || now - tProj > 150)) { paintProjection(); dirty.proj = false; tProj = now; }
    renderer.render(scene, camera);
  }

  resize();
  moveBody(0);
  ui.cross(true);
  layoutFigures(); paintRing(); paintCard(); paintBoard(); paintVisor();
  const api = {shop, P, camera, proj, figs, people, BENCH, TB, LEC, START, OF, keys, cardPanel, cardZones: () => cardZones,
    key, look, use, openProjection, closeProjection, say,
    get speed() { return speed; }, set speed(x) { speed = x; },
    get held() { return held; }, get gazeHit() { return gazeHit; }, get label() { return labelText; },
    sectorAt, place, zones: () => proj.zones,
    stats: () => ({solids: solids.length, blockers: blockers.length, figs: figs.size, people: people.size})};
  return {api, frame, resize};
}
