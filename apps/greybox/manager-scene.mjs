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
//   (BODY-1); the world goes on behind it (WORLD-3); the eyes run over the projection with the mouse while
//   the head stays; a step or another person close by folds it (the body is still in the world).
//   Turning it on is an act of the body: the right hand comes up to the temple of the visor and presses it,
//   the eyelids shut, the hand drops, the lids open onto the map; closing runs through the lids again
//   (`proj.phase`: off, raise, shut, live, closing).
//   FULL IMMERSION is Миша's decision for this bench (16.12.2026): in 'live' the projection covers the whole
//   field of view, nothing of the world shows (the veil is opaque, the colour of the map), and every other
//   interface is hidden: the lens strip, the message, the gaze label, the DOM crosshair and key hints.
//   It still has to be squared with rule BODY-3 (an interface lives on a device, not over the view): here the
//   whole view is the device, and the way out is the body's (a step, a person close, V).
//   The first tab is the map «КАРТА» (`visor-map.mjs`): the places and how they relate, for every post.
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
// The levers, the works and the way out (`works-scene.mjs`, `journey-scene.mjs`):
// - East of where you stand is a console with the levers that are always there: the pace of work, the hours
//   over eight, the daily order of kits, and the request for a new goal with a new budget when the old one's
//   day has come. The mayor's console holds his own: the dock crews, the medics. The same levers are in the visor.
// - The mayor keeps a small town going (`town-scene.mjs`, the model in `district-model.mjs`): the shuttle works
//   that eats the modules of the shop (a hauler drives them there), a training centre, a market row. His console
//   has their levers (modules to the works, its crews, teachers, stalls) and the policies (a cap on overtime, the
//   levy on wages); the same levers are in the visor on the tab «ПОСЕЛЕНИЕ». Four more cards come to his stack.
// - A third post, a worker: you clock in at the gate and make modules with your own hands at your own bench.
// - On the floor the manager can do what only a body next to a person can: stand by a newcomer and see his
//   strength, send a worn-out person home.
// - Kits come by truck, modules leave by truck to the cargo ship in the dock; a tram runs to the city and a
//   ship from there to the capital. A car carries the body: you walk inside it while it goes.
// - Getting about (`transit-scene.mjs`): the tram of the settlement runs along the avenue by itself, line 1,
//   with stops at the works gate, the labour exchange and clinic, the town hall, the dock, the housing blocks
//   and «В город»; you step in at a stop and out at another. By the works gate and the town hall stands a cart
//   (тачка): look at the seat, E, and drive it (W S A D, Space the handbrake, E to get out).
//
// Bench only, marked: which post you hold is a button of the start menu (?post=mayor, ?post=worker with
// ?boss=push|care|smart); ?place=NAME starts the body elsewhere, for checks and pictures; the time speed (T: ×1, ×5, ×20, ×60; from ×5 on the floor is a time-lapse: people do not
// walk, they are where they should be) and ?at=HOURS, ?seed=N. Who gets the strategic
// view (a grade or a post) is an open question; here the button is simply there.
import { panel, text, INK, setFont, ticks, win, grid, tab, eve, WIN } from './devices.mjs';
import { BENCHES, LEVERS, KIT_FEE, STORE_CAP, WAGE, clockOf, dayOf } from './manager-model.mjs';
import { paintMap, MAP_BG, PRESETS, LENSES, SPAN_MIN, SPAN_MAX } from './visor-map.mjs';
import { createDistrict, SHUTTLE_N, CREWS_MAX, MEDICS_MAX, CREW_FEE, MEDIC_FEE, FEED_MAX, FEED_STEP, CREWS_SH_MAX, TEACH_MAX, STALL_MAX, CREW_PEOPLE, WAGE_TOWN, BOOKS, CAPS, LEVIES, NODE_LEVERS } from './district-model.mjs';
import { buildSettlement } from './settlement-scene.mjs';
import { buildWorks } from './works-scene.mjs';
import { buildJourney } from './journey-scene.mjs';
import { buildHomes } from './homes-scene.mjs';
import { buildTown, LAND } from './town-scene.mjs';
import { buildTransit } from './transit-scene.mjs';
import { createStory, PREMISE } from './story.mjs';
import { POLICIES, EDICTS, PROJECTS, MARKET, RES_BOOKS, STAB, AMEN, INF_EARLY } from './colony-model.mjs';

export function run({THREE, canvas, ui, size, search = '', pixelRatio = 1, makeCanvas, capital}) {
  const Q = new URLSearchParams(search);
  const district = createDistrict(Number(Q.get('seed')) || 7);
  const shop = district.shop, D = district.d;
  const mayor = () => D.post === 'mayor', worker = () => D.post === 'worker', boss = () => D.post === 'shop', deputy = () => D.post === 'deputy';
  // ?story=1: the story of the bench (`story.mjs`): the player starts as a worker and rises to the mayor
  if (Q.get('post') === 'mayor') district.setPost('mayor');
  else if (Q.get('post') === 'worker' || Q.get('story') === '1') district.setPost('worker', {boss: Q.get('boss') || 'push'});
  // The speed of the bench clock (a bench tool, WORLD-3: never a pause, ×1 is the least). T steps through four of them as
  // before; + and − (or ] and [) step up and down one at a time (Миша, 16.12.2026: «время ускорять хоткеями и обратно»).
  const SPEEDS = [1, 2, 5, 10, 20, 60], T_STEPS = [1, 5, 20, 60];
  let story = null, kitWant = null;   // the story of the bench and where its office furniture is to stand (see `startStory`)
  let speed = SPEEDS.includes(Number(Q.get('speed'))) ? Number(Q.get('speed')) : 1;
  // «A decision stops the time» (Misha, 16.12.2026: at a high speed the decisions fly past). A new card for the
  // player's post holds the bench clock until the card is answered, or T lets the time go on. Key P switches the
  // setting: 'stop' (default), 'slow' (the speed falls back to ×1), 'none'; ?decide=stop|slow|none sets it.
  // A BENCH TOOL, like the time speed itself: the game has no pause (WORLD-3), and what the game does instead
  // of it (a decision that waits for its day, a level that runs at its own pace) is not decided.
  const DECIDE = ['stop', 'slow', 'none'], DECIDE_NAME = {stop: 'новое решение останавливает время стенда', slow: 'новое решение сбрасывает время стенда на ×1', none: 'новое решение время не трогает'};
  let dMode = DECIDE.includes(Q.get('decide')) ? Q.get('decide') : 'stop', dStop = null, frames = 0;
  const eff = () => dStop ? 0 : speed;                                  // the speed the clock really has
  const speedText = () => dStop ? '⏸ ждёт решения' : `×${speed}`;
  // real seconds in a game hour at ×1. It was 6 until Миша played the bench on 17.12.2026: «играется слишком быстро…
  // модуль не успеваю собрать даже за смену… раза в 3-5». Now a shift of 8 hours is 4 minutes at ×1, and the old pace is ×5.
  // People and vehicles move at their real speed whatever this is; it sets only how fast the clock of the model runs.
  const HOUR_S = 30;
  // Bench only (?live=1): the town already at work, on the morning of its second day. The mayor before you opened the
  // shuttle works the evening before (two crews, 12 modules a day), so the whole chain shows at once: the train with
  // metal, the hull shop, the hauler with modules, the crews at the hull. The page asks for it unless the address says
  // ?live=0 (`manager.mjs`); the checks open the bench without it.
  if (Q.get('live') === '1') { district.advance(23.75); district.setShCrews(2, true); district.setFeed(12, true); district.advance(0.25); }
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
  // the south wall east of the people's gate, with the cargo gate the loader uses
  box(1.6, 0, Z2, S.CARGO.x1, HALL_H, Z2 + 0.3, M.wall); box(S.CARGO.x2, 0, Z2, X2, HALL_H, Z2 + 0.3, M.wall); deco(S.CARGO.x1, S.CARGO.h, Z2, S.CARGO.x2, HALL_H, Z2 + 0.3, M.wall);
  // the reader at the gate: a worker opens and closes the shift here
  const reader = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.1), new THREE.MeshLambertMaterial({color: 0x2f7f86, emissive: 0x0d3a40}));
  reader.position.set(1.25, 1.16, Z2 - 0.375); reader.userData = {kind: 'clock'}; scene.add(reader);

  // ---------- the benches ----------
  const BX = [-10.5, -3.5, 3.5, 10.5], BZ = [1, 7];
  const BENCH = Array.from({length: BENCHES}, (_, b) => {
    const x = BX[b % 4], z = BZ[Math.floor(b / 4)];
    box(x - 1, 0, z - 0.4, x + 1, 0.86, z + 0.4, M.bench);
    deco(x - 1.02, 0.86, z - 0.42, x + 1.02, 0.9, z + 0.42, M.benchTop);
    const tray = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.14), M.module);
      m.position.set(x + 0.25 + (i % 5) * 0.15, 0.95, z - 0.08 + Math.floor(i / 5) * 0.17);
      m.visible = false; scene.add(m); tray.push(m);
    }
    return {x, z, stand: new THREE.Vector3(x, 0, z - 0.85), tray, count: 0, who: 0};
  });

  // ---------- the works round the benches; the way to the city and the capital ----------
  const works = buildWorks({THREE, scene, solids, S, shop, district, BENCH, camera});
  const J = buildJourney({THREE, scene, solids, floors, blockers, S, panel, text, INK, camera, ui, capital});
  // the house of the three posts: a flat for the mayor, the shop manager and the worker (`homes-scene.mjs`)
  const nameOf = id => { const p = shop.s.people.find(q => q.id === id); return p ? p.name : ''; };
  const HM = buildHomes({THREE, scene, solids, floors, blockers, S, panel, text, INK, shop, district, camera, post: () => D.post,
    names: () => ({mayor: mayor() ? 'вы' : 'мэр поселения', shop: boss() ? 'вы' : D.chair ? nameOf(D.chair) : 'не назначен', worker: worker() ? 'вы' : 'рабочий цеха'})});
  const T = buildTown({THREE, scene, solids, floors, blockers, S, panel, text, INK, district, shop, camera});   // the shuttle works, the training centre, the market row
  // the tram of the settlement along the avenue and the cart you drive (`transit-scene.mjs`)
  const TR = buildTransit({THREE, scene, solids, floors, blockers, S, panel, text, INK});
  const CARS = [...J.cars, ...TR.cars];   // the cars that carry the body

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
  // The shop manager's table stands in the office over the shop, the mayor's in the town hall, on its roof 14.4 m up (150 m until 17.12.2026).
  // Both are there always; the live part (hologram, ring, figurines, lever, the stack) hangs in `kit`,
  // which stands in the office of the post you hold. Inside the kit the numbers are those of the shop office.
  const TB = {x: 0, z: -8.5, r: 1.15, top: OF.y + 0.95};
  const LEC = {x: -1.5, z: -9.75}, LEV = {x: 1.1, z: -9.75};   // the stack of decisions; the console of levers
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
    for (const L of [LEC, LEV]) {
      deco(L.x - 0.05 + o.x, OF.y + o.y, L.z - 0.05 + o.z, L.x + 0.05 + o.x, OF.y + 1.05 + o.y, L.z + 0.05 + o.z, M.steel);
      solids.push({x1: L.x - 0.3 + o.x, x2: L.x + 0.3 + o.x, y1: OF.y + o.y, y2: OF.y + 1.2 + o.y, z1: L.z - 0.3 + o.z, z2: L.z + 0.3 + o.z});
    }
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
  dblock(LAND.pad, holoDim, 1); dblock(LAND.hall, holoBright(0xb07cff)); dblock(LAND.school, holoBright(0x6fe08a)); dblock(LAND.market, holoBright(0xe0783a));   // the town's three: the works with its pad, the school, the market
  {
    const p = [], seg = (x1, z1, x2, z2) => { const a = onPlan(x1, z1), b = onPlan(x2, z2); p.push(a[0], 0.004, a[1], b[0], 0.004, b[1]); };
    seg(-14, 40, -14, 250); seg(14, 40, 14, 250); seg(S.B.works.x1, 40, -14, 40); seg(14, 40, S.B.works.x2, 40);   // the avenue and the plaza
    seg(0, 250, 0, 300);                                                                                              // on to the city
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    dholo.add(new THREE.LineSegments(g, M.holoLine));
  }
  // what the dock did not take, as a column by the shop gate; the trucks and the loader; you
  const dPile = dblock({x1: 3, x2: 11, z1: 14, z2: 22, h: 4}, holoBright(0xf2b33d));
  const dCarts = works.vehicles.map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.014), new THREE.MeshBasicMaterial({color: 0xffffff})); dholo.add(m); return m; });
  const dYou = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({color: 0xffffff}));
  dholo.add(dYou);
  // The names of the nodes over the plan: [block, height of the label over the table, shift east]. Nine names
  // over a plan of a metre: the heights are stepped so that no two names cover one another from the places the
  // mayor looks from (the chair, the console of levers, the lectern, the sides of the table); the steps were
  // found by projecting the names from those places, and a thin leader ties each name to its block.
  const NODE = {shop: [{x1: X1, x2: X2, z1: Z1, z2: Z2, h: S.B.works.h + 2}, 0.24, -0.05], dock: [S.B.dock, 0.55, 0.05], home: [S.B.homeE, 0.263, 0], pool: [S.B.pool, 0.081, 0], clinic: [S.B.clinic, 0.069, 0], hall: [S.B.hall, 0.405, 0],
    shuttle: [LAND.hall, 0.42, 0.12], school: [LAND.school, 0.26, 0.11], market: [LAND.market, 0.07, 0]};
  const dNodeLabels = {};
  for (const [k, [b, y, dx]] of Object.entries(NODE)) {
    const big = k === 'shop' || k === 'dock';   // two lines for the nodes that are simulated, a name for the rest
    const small = k === 'shuttle' || k === 'school' || k === 'market';
    const p = panel(THREE, big ? 0.46 : small ? 0.25 : 0.3, big ? 0.127 : 0.066, big ? 110 : 60, {depthTest: true, order: 3});
    const [x, z] = onPlan((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2);
    p.mesh.position.set(TB.x + x + dx, TB.top + 0.12 + y, TB.z + z);
    p.mesh.visible = false; kit.add(p.mesh); dNodeLabels[k] = p;
  }
  {
    const p = [];
    for (const [k, [b]] of Object.entries(NODE)) {
      const [x, z] = onPlan((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2), m = dNodeLabels[k].mesh;
      p.push(x, Math.max(0.006, b.h * PLAN.ky), z, m.position.x - dholo.position.x, m.position.y - dholo.position.y - m.geometry.parameters.height / 2, m.position.z - dholo.position.z);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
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
  // the console of levers on its own stand, east of where you stand: what is always in the hands of the post
  const leverPanel = panel(THREE, 0.9, 0.62, 640, {depthTest: true, order: 3});
  const consoleG = new THREE.Group();
  consoleG.position.set(LEV.x, OF.y + 1.22, LEV.z);
  consoleG.rotation.order = 'YXZ';
  consoleG.rotation.set(-0.6, Math.atan2(START.x - LEV.x, START.z - LEV.z), 0);
  consoleG.add(leverPanel.mesh);
  { const back = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.66, 0.03), M.dark); back.position.z = -0.02; consoleG.add(back); }
  kit.add(consoleG);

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
  // outside the gate: the platform of the tram at the works gate, which takes the shifts to the housing blocks
  const wayIn = p => [TR.platform(p.id), TR.gateWay.clone(), GATE_IN.clone().add(lane(p.id))];
  const wayOut = p => [GATE_IN.clone().add(lane(p.id)), TR.gateWay.clone(), TR.platform(p.id)];
  const inShop = v => Math.abs(v.x) < X2 + 0.4 && v.z < Z2 + 0.4 && v.y < HALL_H;
  const people = new Map();   // id → figure on the floor
  // what a cart must not drive through and cannot see in the solids: the people on the ground and the dockers
  const obstacles = () => {
    const o = [];
    for (const f of people.values()) if (f.g.position.y < 1) o.push({x: f.g.position.x, z: f.g.position.z, r: 0.35});
    for (const crew of S.dock.crews) for (const w of crew) if (w.g.visible) o.push({x: w.g.position.x, z: w.g.position.z, r: 0.35});
    return o;
  };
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
  const P = {pos: new THREE.Vector3(START.x, OF.y, START.z), vy: 0, yaw: 2.72, pitch: -0.3, car: null, local: new THREE.Vector3(), eye: 1.65};
  const R = 0.3, EYE = 1.65, WALK = 2.6, RUN = 5.2, REACH = 2.1;
  const keys = new Set();
  function groundAt(x, z, feet) {
    let g = -Infinity;
    for (const f of floors) if (x >= f.x1 && x <= f.x2 && z >= f.z1 && z <= f.z2) { const y = f.h(x, z); if (y <= feet + 0.55 && y > g) g = y; }
    return g === -Infinity ? 0 : g;
  }
  function collide(p, feet, list = solids) {
    for (const s of list) {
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
  // A seat is a pose of the body a scene file sets (`P.seat = {x, y, z, eye, out: {x, y, z}, what}`): where it sits or
  // lies, how high its eyes are, and where it stands when it gets up.
  function stand() {
    const s = P.seat; if (!s) return;
    P.seat = null; P.eye = EYE; P.pos.set(s.out.x, s.out.y, s.out.z); P.vy = 0;
  }
  // In a car (the tram, the ship) the body stands on the car's floor, meets only the car's own walls and
  // goes where the car goes; it steps in and out through the open door like through any other.
  function moveBody(dt) {
    const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
    if ((f || s) && proj.on) closeProjection(TR.seat.cart ? 'Руль — проекция свёрнута.' : 'Шаг — проекция свёрнута.');
    if (P.seat) {   // on a chair, a bench or a bed (a scene file put the body there): it stays until a step or E stands it up
      if (f || s) stand();
      else { P.pos.set(P.seat.x, P.seat.y, P.seat.z); P.vy = 0; P.eye = P.seat.eye; camera.position.set(P.pos.x, P.pos.y + P.eye, P.pos.z); camera.rotation.set(P.pitch, P.yaw, 0); return; }
    }
    if (TR.seat.cart) {   // in the seat of the cart: it is the cart that moves, the body only sits and looks
      TR.step(dt, P, {f, s, brake: keys.has('Space')}, tNow);
      camera.position.set(P.pos.x, P.pos.y + P.eye, P.pos.z);
      camera.rotation.set(P.pitch, P.yaw, 0);
      return;
    }
    const sp = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN : WALK;
    const len = Math.hypot(f, s) || 1;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    const dx = (fx * f + rx * s) / len * sp * dt, dz = (fz * f + rz * s) / len * sp * dt;
    if (P.car) {
      const c = P.car, l = P.local, n = {x: l.x + dx, z: l.z + dz};
      collide(n, l.y, c.solids);
      l.set(n.x, c.floor, n.z); P.vy = 0;
      P.pos.set(c.pos.x + l.x, c.pos.y + l.y, c.pos.z + l.z);
      if (!c.inside(l.x, l.y, l.z)) P.car = null;
    } else {
      const n = {x: P.pos.x + dx, z: P.pos.z + dz};
      collide(n, P.pos.y);
      const g = groundAt(n.x, n.z, P.pos.y);
      P.pos.x = n.x; P.pos.z = n.z;
      if (g >= P.pos.y - 0.02) { P.pos.y = g; P.vy = 0; }
      else { P.vy -= 9.81 * dt; P.pos.y = Math.max(g, P.pos.y + P.vy * dt); if (P.pos.y === g) P.vy = 0; }
      for (const c of CARS) if (!c.run && c.inside(P.pos.x - c.pos.x, P.pos.y - c.pos.y, P.pos.z - c.pos.z)) { P.car = c; P.local.copy(P.pos).sub(c.pos); }
    }
    camera.position.set(P.pos.x, P.pos.y + P.eye, P.pos.z);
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
  // the story of the bench (`story.mjs`): the step to do, at the top of the visor; the whole story is a tab of the strategic view
  const quest = panel(THREE, 0.36, 0.03, 120, {order: 1700});
  quest.mesh.position.set(0, 0.172, -0.3); visor.add(quest.mesh); quest.mesh.visible = false;
  let noteText = '', noteUntil = 0, labelText = null, noteShown = '';
  const say = (t, s = 6) => { noteText = t; noteUntil = tNow + s * 1000; };

  // The strategic view as an act of the body. `on` means «the view is asked for» (true right after V);
  // `phase` is where the act is: raise (the hand comes up and presses the temple), shut (the lids close, the hand
  // drops), live (the lids open onto the map; the map is drawn and takes input only here), closing (the lids
  // shut, the map goes, the lids open onto the world). `lid` is how shut the eyes are, 0 open .. 1 shut.
  const T_RAISE = 0.45, T_PRESS = 0.3, T_SHUT = 0.14, T_OPEN = 0.22, T_CLOSE = 0.12, T_OPEN_BACK = 0.2, T_DROP = 0.3;
  const proj = {on: false, paints: 0, phase: 'off', pt: 0, stage: 0, lid: 0, hand: 0, k: 0, cx: 0.5, cy: 0.5, zones: [], hover: null, opened: 0, closed: 0, why: '', view: 'shop'};
  // The map's own state. `view` is what the screen shows: {x, z, span}, the centre in the bench's metres and the height of the
  // view in metres; it eases toward `to` (`fl` is the flight under way). `open` is the drop-down or window open (lens, look, legend),
  // `place` the place whose passport is open, `walk` «пройти срез».
  const mp = {view: {x: 0, z: 0, span: 40}, to: {x: 0, z: 0, span: 40}, fl: null, lens: LENSES[0], open: null, place: null, walk: null,
    you: () => worker() ? 'bench' : mayor() || deputy() ? 'town' : 'shop', startAt: () => worker() || boss() ? 4 : 3};   // a post opens the map on its own scale: the shop at the shop, the mayor at the settlement
  const COVER = new THREE.Color(MAP_BG);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({color: COVER, transparent: true, opacity: 1, depthTest: false, depthWrite: false}));
  veil.renderOrder = 1500; veil.position.z = -0.2; veil.visible = false; visor.add(veil);
  const PW = 1600, PH = 900;
  const sv = panel(THREE, 16 / 9, 1, PH, {order: 1600});
  sv.mesh.position.z = -0.32; sv.mesh.visible = false; visor.add(sv.mesh);
  // The panel fills the view and is never seen from afar: no mipmaps, which cost the upload of every repaint a third more
  // (Миша, 17.12.2026: «в меню на V … пиздец лагает» on his integrated Radeon; an upload of 1600 × 900 took 20 ms there, 12 without).
  sv.tex.generateMipmaps = false; sv.tex.minFilter = THREE.LinearFilter;
  // The point of the eyes is its own small plane over the panel, moved every frame: the panel is not repainted to move it
  // (until 17.12.2026 it was drawn into the panel, and so it jumped at the rate of the repaints, 7 to 14 times a second).
  const eyeDot = panel(THREE, 48 / PH, 48 / PH, 48, {order: 1650});
  eyeDot.paint((g, W) => {
    const c = W / 2; g.strokeStyle = INK.attention; g.lineWidth = 2;
    g.beginPath(); g.arc(c, c, 10, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(c - 18, c); g.lineTo(c - 6, c); g.moveTo(c + 6, c); g.lineTo(c + 18, c); g.stroke();
  });
  eyeDot.mesh.position.z = 0.001; sv.mesh.add(eyeDot.mesh);
  const placeEyes = () => eyeDot.mesh.position.set((proj.cx - 0.5) * 16 / 9, 0.5 - proj.cy, 0.001);
  // the eyelids: two black planes from the top and the bottom, in front of everything
  const lidMat = new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 1, depthTest: false, depthWrite: false});
  const LID_Z = 0.15;
  const lids = [1, -1].map(side => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 1), lidMat);
    m.renderOrder = 1800; m.frustumCulled = false; m.visible = false; m.userData.side = side;
    m.position.z = -LID_Z; visor.add(m);
    return m;
  });
  // the right hand: a forearm in a sleeve and a hand from boxes, a child of the visor so it is in the first-person view.
  // The arm's own axis is +y from the elbow to the fingertips; the fingertips are the point of pressing.
  // lit a little by the scene and never black; drawn over the world (no depth test) in the order of the parts, so a wall close by cannot swallow it
  const handMat = (color, glow) => new THREE.MeshLambertMaterial({color, emissive: glow, depthTest: false, depthWrite: false});
  const skinMat = handMat(0xc9a487, 0x7a5a40), sleeveMat = handMat(0x3a4c60, 0x1a2430), cuffMat = handMat(0x7c8fa4, 0x303c4a);
  const hand = new THREE.Group(); hand.visible = false; visor.add(hand);
  let partN = 0;
  const part = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.renderOrder = 1400 + partN++; m.frustumCulled = false; hand.add(m); return m; };
  part(0.056, 0.34, 0.05, sleeveMat, 0, -0.19, 0);       // the forearm
  part(0.062, 0.03, 0.056, cuffMat, 0, -0.02, 0);        // the cuff
  part(0.058, 0.07, 0.034, skinMat, 0, 0.035, 0);        // the palm
  for (let i = 0; i < 4; i++) part(0.012, 0.052 - (i === 0 || i === 3 ? 0.008 : 0), 0.016, skinMat, -0.02 + i * 0.0135, 0.095, 0);
  { const th = part(0.014, 0.04, 0.016, skinMat, 0.036, 0.042, 0); th.rotation.z = -0.7; }
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshBasicMaterial({color: 0x4fd6ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false}));
  glint.position.set(0, 0.13, 0.0); glint.renderOrder = 1440; glint.visible = false; hand.add(glint);
  const HAND = {x0: 0.33, y0: -0.3, x1: 0.26, y1: -0.04, z: -0.4};   // where it comes from and where it presses; set to the view in resize()
  function placeHand() {
    const e = proj.hand * proj.hand * (3 - 2 * proj.hand);   // smoothstep
    hand.visible = proj.hand > 0.001;
    hand.position.set(HAND.x0 + (HAND.x1 - HAND.x0) * e, HAND.y0 + (HAND.y1 - HAND.y0) * e, HAND.z);
    hand.rotation.set(0.25 * (1 - e), 0, 0.35 * (1 - e) - 0.5 * e);   // the fingertips lean to the temple
    const press = proj.phase === 'raise' && proj.pt > T_PRESS;
    glint.visible = press; if (press) glint.scale.setScalar(0.8 + 0.6 * Math.sin((proj.pt - T_PRESS) * 40) ** 2);
  }
  let hh = 0.109;   // half of the height of the view at the lids
  function placeLids() {
    for (const m of lids) {
      m.visible = proj.lid > 0.001;
      const edge = hh * (1 - proj.lid) - (proj.lid >= 1 ? 0.004 : 0);   // where the lid's inner edge is: at the rim of the view when open, over the middle when shut
      m.position.y = m.userData.side * (edge + 0.5);
    }
  }
  function resize() {
    const [w, h] = size();
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // contain, 16:9: the map fills the view as far as the shape of the window allows; the veil is the colour of the map
    const visH = 2 * 0.32 * Math.tan(camera.fov * Math.PI / 360), visW = visH * camera.aspect;
    const s = Math.min(visH, visW / (16 / 9));
    sv.mesh.scale.set(s, s, 1);
    hh = LID_Z * Math.tan(camera.fov * Math.PI / 360);
    const hw = hh * camera.aspect * (-HAND.z) / LID_Z, hy = (-HAND.z) * Math.tan(camera.fov * Math.PI / 360);
    HAND.x0 = hw * 0.95; HAND.x1 = hw * 0.62; HAND.y0 = -hy * 1.5; HAND.y1 = -hy * 0.5;
    placeLids(); placeHand();
  }
  // the interface the body does not carry in the eyes: hidden while the eyes are shut and the map covers the view
  let covered = false;
  function setCovered(on) {
    if (on === covered) return;
    covered = on;
    if (ui.immerse) ui.immerse(on);
    if (!on && !proj.on) ui.cross(true);
  }
  function openProjection() {
    if (proj.on) return;
    if (held) dropFigure(null);
    proj.on = true; proj.cx = 0.5; proj.cy = 0.5; proj.opened++; setCovered(false); ui.cross(false);   // (asked again while the lids were still shutting: the interface waits for the next cover)
    proj.phase = 'raise'; proj.pt = 0; proj.stage = 0;
    proj.view = 'map';
    mp.lens = LENSES[0]; mp.walk = null; mp.open = null; mp.place = null; mp.fl = null;
    mp.view = {...presets()[mp.startAt()]}; mp.to = {...mp.view};
    dirty.proj = true;
  }
  function closeProjection(why) {
    if (!proj.on) return;
    proj.on = false; proj.hover = null; proj.closed++; proj.why = why || '';
    mp.walk = null; mp.fl = null;
    if (proj.phase === 'raise') { proj.phase = 'off'; if (!covered) ui.cross(true); }   // the map never showed: only the hand goes down
    else { proj.phase = 'closing'; proj.stage = 0; }
    if (why) say(why);
  }
  // one step of the act, by dt (WORLD-3: the world is not stopped for it)
  function stepProjection(dt) {
    const ph = proj.phase;
    proj.hand = ph === 'raise' ? Math.min(1, proj.hand + dt / T_PRESS) : Math.max(0, proj.hand - dt / T_DROP);
    if (ph === 'raise') {
      proj.pt += dt; proj.lid = Math.max(0, proj.lid - dt / T_OPEN_BACK);
      if (proj.pt >= T_RAISE) { proj.phase = 'shut'; proj.pt = 0; }
    } else if (ph === 'shut') {
      setCovered(true);
      proj.lid = Math.min(1, proj.lid + dt / T_SHUT);
      if (proj.lid >= 1) { proj.phase = 'live'; proj.pt = 0; dirty.proj = true; paintProjection(); tProj = tNow; }
    } else if (ph === 'live') {
      proj.pt += dt; proj.lid = Math.max(0, proj.lid - dt / T_OPEN);
    } else if (ph === 'closing') {
      if (proj.stage === 0) { proj.lid = Math.min(1, proj.lid + dt / T_CLOSE); if (proj.lid >= 1) { proj.stage = 1; setCovered(false); } }
      else { proj.lid = Math.max(0, proj.lid - dt / T_OPEN_BACK); if (proj.lid <= 0) { proj.phase = 'off'; proj.stage = 0; } }
    } else proj.lid = Math.max(0, proj.lid - dt / T_OPEN_BACK);
    // the map is on the retina from the moment the lids are shut in 'live' to the moment they are shut in 'closing'
    const show = proj.phase === 'live' || (proj.phase === 'closing' && proj.stage === 0 && covered);
    proj.k = show ? 1 : 0;
    veil.visible = sv.mesh.visible = show;
    veil.material.opacity = sv.mesh.material.opacity = 1;
    lens.mesh.visible = !covered; quest.mesh.visible = !!story && !covered;
    note.mesh.visible = tNow < noteUntil && !covered; label.mesh.visible = !!labelText && !covered;
    placeLids(); placeHand();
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
    if (p.state === 'clinic') return 'в медпункте до дня ' + dayOf(p.healAt);
    if (p.state === 'coming') return 'в пути';
    if (p.off) return 'выходной';
    if (p.duty) return p.bench >= 0 ? 'у станка ' + (p.bench + 1) : 'ждёт станка';
    return 'дома';
  }
  const place = p => p.planOff ? 'rest' : p.planShift ? p.planShift : p.off ? 'rest' : p.shift;
  const onBooks = p => p.state === 'staff' || p.state === 'coming' || p.state === 'clinic';   // the people of the shop, at the bench or not
  const shipText = () => ({docked: 'грузится, вылет в 06:00', leaving: 'взлетает', away: 'в рейсе, следующий сядет в 16:00', arriving: 'садится'})[S.SHIP.state];
  function wrap(g, s, x, y, w, lh, size, color) {
    let line = '', yy = y;
    for (const word of String(s).split(' ')) {
      const t = line ? line + ' ' + word : word;
      setFont(g, 500, size, t);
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
      g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = hot ? 3 : 2; g.strokeRect(bx, by, bw, bh); ticks(g, bx, by, bw, bh);
      text(g, o.label, bx + 12, by + 34 * k, Math.min(26 * k, (bw - 24) / (o.label.length * 0.6)), hot ? INK.attention : INK.calm, {weight: 600});
      const after = wrap(g, '+ ' + o.pros, bx + 12, by + 64 * k, bw - 24, 23 * k, 19 * k, INK.ok);
      wrap(g, '− ' + o.cons, bx + 12, cols ? Math.max(after, by + 110 * k) : after, bw - 24, 23 * k, 19 * k, '#ff9a8a');
      zones.push({x: bx, y: by, w: bw, h: bh, card: c.id, key: o.key, label: o.label});
    });
    return cols ? yy + bh : yy + c.options.length * (bh + 10);
  }
  // ---------- the levers: always in the hands of the post, on the console by the table and in the visor ----------
  const steps = L => Array.from({length: Math.round((L.max - L.min) / L.step) + 1}, (_, i) => Math.round((L.min + i * L.step) * 10) / 10);
  const LEVER = {
    pace: {name: 'Темп работы', cells: steps(LEVERS.pace), cur: () => shop.s.pace, show: v => Math.round(v * 100) + ' %', can: () => true,
      note: () => 'быстрее: больше модулей и больше травм'},
    over: {name: 'Переработка', cells: steps(LEVERS.over), cur: () => shop.s.over, show: v => v ? '+' + v + ' ч' : 'нет', can: v => v <= shop.s.overMax,
      note: () => shop.s.overMax ? 'больше модулей и травм; падают настроение и руки' : 'запрещена правилом поселения'},
    order: {name: 'Заказ сырья', cells: steps(LEVERS.order), cur: () => shop.s.order, show: v => String(v), can: () => true,
      note: () => `комплектов в сутки · ${shop.s.order * KIT_FEE} кр · на складе ${shop.s.stock}`},
    crews: {name: 'Бригады дока', cells: [1, 2, 3].slice(0, CREWS_MAX), cur: () => D.dock.crews, show: v => String(v), can: v => v === D.dock.crews + 1 && D.dock.crewAt == null,
      note: () => D.dock.crewAt != null ? `ещё одна выйдет в день ${dayOf(D.dock.crewAt)}` : `ещё одна: ${CREW_FEE} кр, через двое суток`},
    medics: {name: 'Медики', cells: [1, 2, 3].slice(0, MEDICS_MAX), cur: () => D.clinic.medics, show: v => String(v), can: () => true,
      note: () => `сверх первого — ${MEDIC_FEE} кр в сутки; лечат быстрее`},
    // the town: the shuttle works, the services, the policies of the settlement
    feed: {name: 'Модули челнокам', cells: steps({min: 0, max: FEED_MAX, step: FEED_STEP}), cur: () => D.feed, show: v => String(v), can: () => true,
      note: () => `в сутки · бригадам нужно ${district.worksNeed()}, остальное доку`},
    shcrews: {name: 'Бригады челноков', cells: [0, 1, 2, 3].slice(0, CREWS_SH_MAX + 1), cur: () => D.works.crews, show: v => String(v), can: () => true,
      note: () => `по ${CREW_PEOPLE} чел., ${CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки каждая`},
    teachers: {name: 'Преподаватели', cells: [0, 1, 2, 3].slice(0, TEACH_MAX + 1), cur: () => D.school.teachers, show: v => String(v), can: () => true,
      note: () => `${WAGE_TOWN.school} кр в сутки; новички сильнее`},
    stalls: {name: 'Торговые лотки', cells: [0, 1, 2, 3].slice(0, STALL_MAX + 1), cur: () => D.market.stalls, show: v => String(v), can: () => true,
      note: () => `${WAGE_TOWN.market} кр в сутки; недовольство спадает`},
    cap: {name: 'Переработка до', cells: CAPS, cur: () => D.cap, show: v => v === 0 ? 'нет' : 'до ' + v + ' ч', can: () => true,
      note: () => 'потолок для цеха; рычаг начальника ниже него'},
    levy: {name: 'Налог на зарплату', cells: LEVIES, cur: () => D.levy, show: v => v + ' %', can: () => true,
      note: () => `в бюджет ~${Math.round((shop.s.days.at(-1) ? shop.s.days.at(-1).wages : 480) * D.levy / 100)} кр в сутки; недовольство`},
  };
  const TOWN_ROWS = ['crews', 'medics', 'feed', 'shcrews', 'teachers', 'stalls', 'cap', 'levy'];
  // the rows of the post `who` ('shop' or 'district') with their notches, then the standing goal; `live`: the notches answer
  // `fs` caps the size of the type when the rows are packed (the mayor's console, the visor): the rows grow, the words do not
  function drawRows(g, x, y, w, zones, hover, k, live, rows, fs = 999) {
    const rh = 58 * k;
    rows.forEach((key, r) => {
      const theirs = deputy() && !NODE_LEVERS.includes(key);   // (a lever of the mayor, seen by his deputy)
      const L = LEVER[key], cur = L.cur(), yy = y + r * rh, note = theirs ? 'решает мэр' : L.note(), ns = Math.min(19 * k, fs), nameW = L.name.length * ns * 0.58;
      text(g, L.name, x, yy + Math.min(20 * k, ns * 1.05), ns, theirs ? INK.dim : INK.text, {weight: 600});
      text(g, note, x + w, yy + Math.min(20 * k, ns * 1.05), Math.min(14 * k, fs * 0.72, (w - nameW - 12) / (note.length * 0.52)), INK.dim, {align: 'right'});
      const cw = w / L.cells.length;
      L.cells.forEach((v, i) => {
        const bx = x + i * cw, by = yy + 27 * k, bw = cw - 4, bh = 24 * k;
        const on = Math.abs(v - cur) < 1e-6, can = live && L.can(v) && !theirs, hot = hover && hover.lever === key && Math.abs(hover.v - v) < 1e-6;
        g.fillStyle = on ? INK.calm : hot ? 'rgba(242,179,61,0.45)' : can ? 'rgba(143,211,224,0.14)' : 'rgba(143,211,224,0.04)';
        g.fillRect(bx, by, bw, bh);
        if (hot) { g.strokeStyle = INK.attention; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh); }
        text(g, L.show(v), bx + bw / 2, by + bh * 0.74, Math.min(15 * k, bw * 0.36, fs * 0.8), on ? '#0b1117' : can ? INK.text : INK.dim, {align: 'center', weight: 600});
        if (can && !on) zones.push({x: bx, y: by, w: bw, h: bh, lever: key, v, label: `${L.name.toLowerCase()}: ${L.show(v)}`});
      });
    });
    return y + rows.length * rh;
  }
  function drawLevers(g, x, y, w, zones, hover, k, live, who) {
    const rows = who === 'district' ? ['crews', 'medics'] : ['pace', 'over', 'order'];
    return drawAsk(g, x, drawRows(g, x, y, w, zones, hover, k, live, rows) + 4 * k, w, zones, hover, k, live, who);
  }
  // the request for a new goal with a new budget, under the rows
  function drawAsk(g, x, yy, w, zones, hover, k, live, who) {
    const G = who === 'district' ? D.goal : shop.s.goal, up = who === 'district' ? 'губернатора' : 'мэра', bh = 34 * k;
    const ready = live && (G.state === 'done' || G.state === 'failed') && G.asked == null;
    const t = G.state === 'none' ? 'Цель ещё не спущена' : G.state === 'open' ? `Цель ${G.n || 1}: ${G.target} в сутки к дню ${G.byDay} · новую можно запросить после срока`
      : G.asked != null ? `Запрос у ${up}: ответ придёт через пару часов` : `Цель ${G.state === 'done' ? 'выполнена' : 'не выполнена'} · запросить у ${up} новую цель и бюджет`;
    const hot = hover && hover.ask;
    g.fillStyle = ready ? (hot ? 'rgba(242,179,61,0.4)' : 'rgba(242,179,61,0.16)') : 'rgba(143,211,224,0.05)'; g.fillRect(x, yy, w, bh);
    g.strokeStyle = ready ? INK.attention : INK.line; g.lineWidth = 2; g.strokeRect(x, yy, w, bh); ticks(g, x, yy, w, bh);
    text(g, t, x + w / 2, yy + bh * 0.68, Math.min(18 * k, (w - 20) / (t.length * 0.54)), ready ? INK.attention : INK.dim, {align: 'center', weight: 600});
    if (ready) zones.push({x, y: yy, w, h: bh, ask: true, label: `запросить у ${up} новую цель и бюджет`});
    return yy + bh;
  }
  function pull(z) {
    if (z.ask) { if (mayor()) district.requestGoal(); else if (boss()) shop.requestGoal(); }
    else if (z.lever === 'crews') district.hireCrew();
    else if (z.lever === 'medics') district.setMedics(z.v);
    else if (['feed', 'shcrews', 'teachers', 'stalls', 'cap', 'levy'].includes(z.lever)) district.setLever(z.lever, z.v);
    else if (!boss()) return;
    else if (z.lever === 'pace') shop.setPace(z.v);
    else if (z.lever === 'over') shop.setOver(z.v);
    else if (z.lever === 'order') shop.setOrder(z.v);
    dirty.lever = dirty.proj = dirty.card = true;
  }
  let leverZones = [], leverHover = null;
  function paintLevers() {
    leverZones = [];
    leverPanel.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.88)'; g.fillRect(0, 0, W, H);
      if (!win(g, 3, 3, W - 6, H - 6, {hh: 66, body: 'rgba(0,0,0,0)'})) { g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6); }
      text(g, mayor() ? 'РЫЧАГИ МЭРА · всегда под рукой' : worker() ? 'РЫЧАГИ НАЧАЛЬНИКА ЦЕХА · только смотреть' : 'РЫЧАГИ НАЧАЛЬНИКА ЦЕХА · всегда под рукой', 30, 50, 26, INK.head, {weight: 600});
      let end;
      if (mayor()) {   // two columns of four: the dock and the clinic, the shuttle works; the school, the market and the policies
        const cw = (W - 90) / 2, k = 1.9, fs = 26;
        drawRows(g, 30, 70, cw, leverZones, leverHover, k, true, TOWN_ROWS.slice(0, 4), fs);
        drawRows(g, 60 + cw, 70, cw, leverZones, leverHover, k, true, TOWN_ROWS.slice(4), fs);
        end = drawAsk(g, 30, 70 + 4 * 58 * k + 2, W - 60, leverZones, leverHover, 1.1, true, 'district');
      } else end = drawLevers(g, 30, 70, W - 60, leverZones, leverHover, 1.75, boss(), 'shop');
      const s = shop.s, cash = mayor() ? D.budget : s.fund;
      text(g, mayor() ? `бюджет поселения ${cash} кр · у ворот цеха ${D.dock.stock} · на бирже свободно ${district.free()} · в медпункте ${s.people.filter(p => p.state === 'clinic').length}`
        : `фонд цеха ${cash} кр · травм сегодня ${s.today.injuries}, всего ${s.injuries} · станки стояли ${Math.round(s.today.idleH)} ч`, 30, end + (mayor() ? 40 : 46), mayor() ? 20 : 24, cash < 0 ? INK.danger : INK.text);
    });
  }
  // what the manager says when the mayor comes down and asks: each tells it his own way
  function report(p) {
    const c = district.cand.find(q => q.id === p.id), s = shop.s, d = s.days.at(-1), fat = district.avg('fatigue'), who = (p.name.split(' ')[1] || p.name) + ': ';
    if (!d) return who + 'первый день, цифр ещё нет.';
    if (c && c.style === 'push') return who + `вчера ${d.good}. Темп ${pct(s.pace)}, смены ${shop.regimeName()}. План важнее.`;
    if (c && c.style === 'care') return who + `вчера ${d.good}. Усталость ${pct(fat)}, травм ${s.injuries}. Людей берегу, быстрее не будет.`;
    return who + `вчера ${d.good}, брак ${d.scrap}, травм ${s.injuries}, на складе ${s.stock}. ${D.dock.stock ? 'У ворот лежит ' + D.dock.stock + ': нужен док.' : 'Док успевает.'}`;
  }
  const stack = () => mayor() || deputy() ? district : shop;   // the stack of the post you hold
  let cardZones = [], cardHover = null;
  function paintCard() {
    cardZones = [];
    cardPanel.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.88)'; g.fillRect(0, 0, W, H);
      if (!win(g, 3, 3, W - 6, H - 6, {hh: 56, body: 'rgba(0,0,0,0)'})) { g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6); }
      const open = stack().openCards();
      if (!open.length) {
        text(g, 'СТОПКА РЕШЕНИЙ', 30, 50, 24, INK.head, {weight: 600});
        text(g, mayor() ? 'Решений нет. Новые карточки приходят от губернатора и из узлов поселения.' : 'Решений нет. Новые карточки приходят сверху и из цеха.', 30, 110, 26, INK.text);
      } else {
        drawCard(g, open.at(-1), 30, 14, W - 60, cardZones, cardHover, 'cols', 1.3);
        text(g, open.length > 1 ? `в стопке ещё ${open.length - 1}` : 'последняя в стопке', W - 30, H - 24, 20, INK.dim, {align: 'right'});
      }
      const f = (mayor() ? D : shop.s).inForce.at(-1);
      text(g, f ? `В силе: ${f.title}, с дня ${f.day}` : mayor() ? `В силе: док вывозит ${D.dock.cap} в сутки` : 'В силе: ' + shop.regimeName(), 30, H - 24, 20, INK.calm);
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
      text(g, `${shop.regimeName().toUpperCase()} · ТЕМП ${Math.round(s.pace * 100)} %`, 40, 230, 34, s.over > 0 || s.pace > 1 ? INK.attention : INK.dim, {weight: 600});
      text(g, 'СЕГОДНЯ', 760, 70, 34, INK.dim, {weight: 600});
      text(g, `${s.today.made - s.today.scrap}`, 760, 190, 120, INK.text, {weight: 600});
      text(g, s.goal.state === 'none' ? '/ —' : `/ ${s.goal.target}`, 960, 190, 60, INK.dim, {weight: 600});
      const sr = s.today.scrap / Math.max(1, s.today.made);
      text(g, `брак ${Math.round(sr * 100)} % · склад ${s.stock}${D.dock.stock ? ' · у ворот ' + D.dock.stock : ''}`, 760, 250, 32, sr > 0.1 ? INK.danger : D.dock.stock || s.stock < 6 ? INK.attention : INK.dim);
      text(g, 'ВЧЕРА', 1300, 70, 34, INK.dim, {weight: 600});
      text(g, d ? String(d.good) : '—', 1300, 190, 120, INK.text, {weight: 600});
      const on = shop.staff().filter(p => p.duty), wait = on.filter(p => p.bench < 0).length;
      text(g, `на смене ${on.length}${wait ? ', ждут станка ' + wait : ''}`, 1300, 250, 32, wait ? INK.attention : INK.dim);
    });
  }
  // the boards on the nodes of the settlement: the same numbers the mayor sees, on the wall of each node
  function paintNodes() {
    const dd = D.days.at(-1), fat = district.avg('fatigue'), sick = shop.s.people.filter(p => p.state === 'clinic').length;
    S.paintBoards({
      dock: [`ДОК · ВЫВОЗИТ ${D.dock.cap} В СУТКИ`, `вчера вывезено ${dd ? dd.shipped : '—'} · у ворот цеха ${D.dock.stock} · бригад ${D.dock.crews}${D.dock.crewAt != null ? ', ещё одна с дня ' + dayOf(D.dock.crewAt) : ''}`,
        `грузовой корабль: ${shipText()}`, D.dock.stock >= 6 ? INK.attention : INK.dim],
      pool: ['БИРЖА ТРУДА', `свободно ${district.free()} человек`, shop.s.quits ? `из сборочного цеха ушли: ${shop.s.quits}` : 'из сборочного цеха никто не уходил', shop.s.quits ? INK.attention : INK.dim],
      clinic: ['МЕДПУНКТ', sick ? `лежат с травмой: ${sick}` : fat > 0.5 ? 'идут из сборочного цеха' : 'жалоб нет', `медиков ${D.clinic.medics} · травм в цеху всего ${shop.s.injuries} · усталость ${pct(fat)}`, sick || fat > 0.5 ? INK.attention : INK.dim],
    });
  }
  function paintRing() {
    const count = {A: 0, B: 0, C: 0, rest: 0};
    for (const p of shop.s.people) if (onBooks(p)) count[place(p)]++;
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
      shuttle: [`Челноки · ${D.works.built}`, '', D.works.crews ? INK.ok : INK.dim], school: ['Школа', '', D.school.teachers ? INK.ok : INK.dim], market: ['Торг. ряд', '', D.market.stalls ? INK.ok : INK.dim],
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
    for (const p of shop.s.people) if (onBooks(p)) groups[place(p)].push(p);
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
        m.material.color.set(p.state === 'clinic' ? 0x8a3a34 : p.state === 'coming' ? 0x5d8794 : p.isNew ? 0xd9822b : 0x8fd3e0).lerp(new THREE.Color(0xff5a4a), p.fatigue * 0.8);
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
  // the windows of a view in the other type: one for each part, its title in the band of its header
  const wins = (g, list, hh) => { if (eve()) for (const [x, y, w, h] of list) win(g, x, y, w, h, {hh}); };
  function paintShopView(g, W, H, zones, live) {
    const s = shop.s;
    wins(g, [[16, 90, 462, 348], [16, 440, 462, 220], [16, 664, 462, 194], [488, 90, 526, 768], [1018, 90, 566, 768]]);
    // the goal and the week
    text(g, s.goal.from.toUpperCase() + ' · ЦЕЛЬ', 30, 112, 19, INK.head, {weight: 600});
    text(g, `${s.goal.target} ${s.goal.what} к ${s.goal.byDay}-му дню`, 30, 148, 29, INK.text, {weight: 600});
    const st = {open: 'цель открыта', done: 'цель выполнена', failed: 'цель не выполнена', none: 'цель цеху ещё не спущена'}[s.goal.state];
    text(g, st, 30, 180, 21, s.goal.state === 'done' ? INK.ok : s.goal.state === 'failed' ? INK.danger : INK.attention);
    const cx = 30, cy = 410, ch = 190, cw = 430, max = 44;
    g.strokeStyle = INK.line; g.lineWidth = eve() ? 1 : 2; g.strokeRect(cx, cy - ch, cw, ch); grid(g, cx, cy - ch, cw, ch);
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
    text(g, 'РЫЧАГИ · всегда под рукой', 30, 462, 19, INK.head, {weight: 600});
    drawLevers(g, 30, 468, 430, zones, proj.hover, 0.9, live, 'shop');
    text(g, 'ЖУРНАЛ', 30, 686, 19, INK.head, {weight: 600});
    let yy = 714;
    for (const l of s.log.slice(-5).reverse()) { yy = wrap(g, `д${dayOf(l.t)} ${clockOf(l.t)} ${l.text}`, 30, yy, 440, 22, 17, INK.text) + 2; if (yy > 850) break; }
    // the stack of decisions
    text(g, 'СТОПКА РЕШЕНИЙ', 500, 112, 19, INK.head, {weight: 600});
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
    text(g, 'ЛЮДИ · СМЕНЫ · с завтрашних 06:00', 1030, 112, 19, INK.head, {weight: 600});
    text(g, 'устал.', 1290, 132, 15, INK.dim); text(g, 'недов.', 1348, 132, 15, INK.dim); text(g, 'мотив.', 1406, 132, 15, INK.dim);
    const list = s.people.filter(onBooks);
    const rh = Math.min(40, 720 / Math.max(1, list.length));
    list.forEach((p, i) => {
      const y = 142 + i * rh;
      if (eve() && i % 2) { g.fillStyle = WIN.zebra; g.fillRect(1019, y, 564, rh); }
      text(g, p.name, 1030, y + rh * 0.52, Math.min(19, rh * 0.48), p.isNew ? '#f0a35e' : INK.text, {weight: 600});
      text(g, `${p.planOff ? 'отдых завтра' : p.planShift ? p.shift + ' → ' + p.planShift : 'смена ' + p.shift} · ${where(p)}`, 1030, y + rh * 0.92, Math.min(14, rh * 0.36), INK.dim);
      text(g, starText(p), 1206, y + rh * 0.6, Math.min(15, rh * 0.38), p.known ? INK.attention : INK.dim);
      bar(g, 1290, y + rh * 0.34, 52, rh * 0.3, p.fatigue, heat(p.fatigue));
      bar(g, 1348, y + rh * 0.34, 52, rh * 0.3, p.mood, heat(p.mood));
      bar(g, 1406, y + rh * 0.34, 52, rh * 0.3, p.drive, heat(1 - p.drive));   // motivation: full and calm is good, low is red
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
  function paintWorkerView(g) {
    const s = shop.s, p = works.me(), hm = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
    if (!p) return;
    wins(g, [[16, 90, 462, 282], [16, 380, 462, 478], [488, 90, 526, 302], [488, 398, 526, 460], [1018, 90, 566, 350]]);
    const w = shop.window(p.shift), chief = s.people.find(q => q.id === D.chair);
    text(g, 'МОЯ СМЕНА', 30, 112, 19, INK.head, {weight: 600});
    text(g, `Смена ${p.shift} · ${hm(w[0])}–${hm(w[1])}`, 30, 148, 29, INK.text, {weight: 600});
    const st = p.state === 'clinic' ? `больничный до дня ${dayOf(p.healAt)}` : p.duty ? (works.H.clocked ? `на смене, станок ${p.bench + 1}` : `станок ${p.bench + 1} · отметьтесь у ворот цеха`) : 'не на смене';
    text(g, st, 30, 180, 21, p.state === 'clinic' ? INK.danger : p.duty && !works.H.clocked ? INK.attention : INK.calm);
    text(g, `Сдано модулей: ${p.pieces} · сдельно ${p.earned} кр`, 30, 226, 21, INK.text);
    text(g, `ставка ${WAGE} кр в сутки · сдельно за свои модули`, 30, 252, 16, INK.dim);
    text(g, 'усталость', 30, 292, 17, INK.dim); bar(g, 150, 278, 300, 16, p.fatigue, heat(p.fatigue));
    text(g, 'недовольство', 30, 322, 17, INK.dim); bar(g, 150, 308, 300, 16, p.mood, heat(p.mood));
    text(g, 'мотивация', 470, 292, 17, INK.dim); bar(g, 570, 278, 200, 16, p.drive, heat(1 - p.drive));
    text(g, `винт T20: ${works.turnS(false, 'torx_t20').toFixed(2).replace('.', ',')} с, ключ 10: ${works.turnS(false, 'socket10').toFixed(2).replace('.', ',')} с · уставшие руки медленнее`, 30, 354, 17, INK.dim);
    // the same order as the screen «Техкарта СМ-4» over the bench (`works.guide`, `works.steps`), with the next act on top
    text(g, 'ПОРЯДОК РАБОТЫ · техкарта над верстаком', 30, 402, 19, INK.head, {weight: 600});
    let wy = wrap(g, `Сейчас: ${works.guide().now}`, 30, 430, 450, 21, 16, INK.attention) + 6;
    for (const [i, [t, ok, cur]] of works.steps().entries()) wy = wrap(g, `${ok ? '✓' : i + 1}  ${t}`, 30, wy, 450, 18, 14, ok ? INK.ok : cur ? INK.attention : INK.text) + 3;
    wy = wrap(g, works.handLine(), 30, wy + 4, 450, 20, 15, INK.calm);
    wrap(g, 'Q — инструмент на пояс · 1–4 — с пояса · полная разборка — на техкарте', 30, wy + 4, 450, 20, 14, INK.dim);
    text(g, 'ЧТО РЕШИЛ НАЧАЛЬНИК ЦЕХА', 500, 112, 19, INK.head, {weight: 600});
    text(g, chief ? chief.name : '—', 500, 148, 27, INK.text, {weight: 600});
    drawLevers(g, 500, 170, 500, [], null, 1, false, 'shop');
    text(g, 'ОБЪЯВЛЕНИЯ В ЦЕХУ', 500, 420, 19, INK.head, {weight: 600});
    let yy = 450;
    for (const l of s.log.slice(-8).reverse()) { yy = wrap(g, `д${dayOf(l.t)} ${clockOf(l.t)} ${l.text}`, 500, yy, 500, 22, 17, INK.text) + 2; if (yy > 840) break; }
    text(g, 'ЦЕХ СЕГОДНЯ', 1030, 112, 19, INK.head, {weight: 600});
    text(g, String(s.today.made - s.today.scrap), 1030, 216, 96, INK.text, {weight: 600});
    [`цель: ${s.goal.state === 'none' ? 'ещё не спущена' : s.goal.target + ' в сутки к дню ' + s.goal.byDay}`, `склад: ${s.stock} комплектов · заказ ${s.order} в сутки`,
      `травм сегодня ${s.today.injuries}, всего ${s.injuries} · в медпункте ${s.people.filter(q => q.state === 'clinic').length}`,
      `на смене ${shop.staff().filter(q => q.duty).length} · станков ${BENCHES}`, `грузовой корабль: ${shipText()}`]
      .forEach((t, i) => text(g, t, 1030, 268 + i * 32, 21, INK.text));
  }
  function paintDistrictView(g, W, H, zones, live) {
    const me = mayor(), S = shop.s;
    wins(g, [[16, 90, 462, 366], [16, 460, 462, 234], [488, 90, 526, 604], [1018, 90, 566, 604], [16, 698, 1568, 170]]);
    text(g, D.goal.from.toUpperCase() + ' · ЦЕЛЬ', 30, 112, 19, INK.head, {weight: 600});
    text(g, `${D.goal.target} ${D.goal.what}`, 30, 148, 27, INK.text, {weight: 600});
    const st = me ? {open: `к ${D.goal.byDay}-му дню · цель открыта`, done: 'цель выполнена', failed: 'цель не выполнена'}[D.goal.state] : 'цель поселения ведёт мэр';
    text(g, st, 30, 178, 21, D.goal.state === 'done' ? INK.ok : D.goal.state === 'failed' ? INK.danger : INK.attention);
    const cx = 30, cy = 330, ch = 130, cw = 430, max = 48;
    g.strokeStyle = INK.line; g.lineWidth = eve() ? 1 : 2; g.strokeRect(cx, cy - ch, cw, ch); grid(g, cx, cy - ch, cw, ch);
    const line = (v, color, t) => {
      const y = cy - ch * v / max;
      g.strokeStyle = color; if (g.setLineDash) g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + cw, y); g.stroke(); if (g.setLineDash) g.setLineDash([]);
      text(g, t, cx + cw - 6, y - 6, 16, color, {align: 'right'});
    };
    line(D.goal.target, INK.route, `цель ${D.goal.target}`);
    if (D.dock.cap !== D.goal.target) line(D.dock.cap, INK.attention, `док ${D.dock.cap}`);
    const days = D.days.slice(-7), bw = cw / 8;
    days.forEach((d, i) => {
      const bx = cx + 7 + i * bw, half = (bw - 14) / 2;
      g.fillStyle = 'rgba(143,211,224,0.4)'; g.fillRect(bx, cy - ch * d.made / max, half, ch * d.made / max);
      g.fillStyle = d.shipped >= D.goal.target ? INK.ok : INK.calm; g.fillRect(bx + half, cy - ch * d.shipped / max, half, ch * d.shipped / max);
      text(g, String(d.shipped), bx + half * 1.5, cy - ch * d.shipped / max - 5, 16, INK.text, {align: 'center'});
      text(g, 'д' + d.day, bx + half, cy + 20, 15, INK.dim, {align: 'center'});
    });
    text(g, 'бледное — дал цех · яркое — вывез док флоту', cx, cy + 40, 15, INK.dim);
    // the money has names: where each credit of the budget came from and went to, since the start
    const bk = Object.entries(D.books).filter(([, v]) => v).map(([k, v]) => `${BOOKS[k].split(': ').at(-1).toLowerCase()} ${v > 0 ? '+' : '−'}${Math.abs(v)}`);
    text(g, `док вывозит ${D.dock.cap} в сутки · грузовой корабль: ${shipText()}`, cx, cy + 62, 16, INK.calm);
    wrap(g, bk.length ? 'деньги с начала: ' + bk.join(' · ') : 'деньги с начала: движений нет', cx, cy + 86, 440, 19, 14, INK.dim);
    // the chair of the shop and the people who can take it
    text(g, 'КРЕСЛО ЦЕХА · кто может его занять', 30, 482, 18, INK.head, {weight: 600});
    district.cand.forEach((c, i) => {
      const p = S.people.find(q => q.id === c.id), seat = district.seat(c.id), y = 490 + i * 52;
      const gone = p.state === 'pool';
      text(g, c.name, 30, y + 22, 20, seat === 'chair' ? INK.attention : gone ? INK.dim : INK.text, {weight: 600});
      text(g, gone ? 'уволился' : seat === 'bench' ? `${where(p)} · смена ${p.shift} · ${starText(p)}` : seatName[seat], 30, y + 42, 14, INK.dim);
      if (seat !== 'bench' || gone) return;
      const bx = 320, by = y + 4, bwid = 150, bh = 36, hot = proj.hover && proj.hover.appoint === c.id;
      g.fillStyle = hot ? 'rgba(242,179,61,0.3)' : 'rgba(143,211,224,0.1)'; g.fillRect(bx, by, bwid, bh);
      g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = 2; g.strokeRect(bx, by, bwid, bh); ticks(g, bx, by, bwid, bh);
      text(g, 'Назначить', bx + bwid / 2, by + 26, 19, hot ? INK.attention : INK.calm, {align: 'center', weight: 600});
      zones.push({x: bx, y: by, w: bwid, h: bh, appoint: c.id, label: `${c.name}: назначить начальником цеха`});
    });
    text(g, 'ЖУРНАЛ ПОСЕЛЕНИЯ', 30, 662, 16, INK.dim, {weight: 600});
    let yy = 682;
    for (const l of D.log.slice(-3).reverse()) { yy = wrap(g, `д${dayOf(l.t)} ${clockOf(l.t)} ${l.text}`, 30, yy, 440, 17, 14, INK.text); if (yy > 684) break; }
    // the mayor's stack
    text(g, deputy() ? 'СТОПКА ЗАМЕСТИТЕЛЯ · карточки узлов' : 'СТОПКА РЕШЕНИЙ МЭРА', 500, 112, 19, INK.head, {weight: 600});
    const open = district.openCards().slice().reverse();
    if (!me && !deputy()) wrap(g, 'Стопку поселения ведёт мэр. К вам его решения приходят карточками на ваш пюпитр.', 500, 160, 480, 32, 23, INK.text);
    else if (!open.length) text(g, 'Решений нет: всё, что пришло, решено.', 500, 160, 23, INK.text);
    else {
      const end = drawCard(g, open[0], 500, 118, 500, zones, proj.hover, 'rows', 0.86);
      if (open.length > 1) {
        text(g, `ЕЩЁ В СТОПКЕ: ${open.length - 1}`, 500, end + 26, 17, INK.dim, {weight: 600});
        open.slice(1, 3).forEach((c, i) => text(g, `${c.title} · ${c.from}`, 500, end + 52 + i * 24, 18, INK.text));
      }
    }
    // the nodes of the district and the people who run them
    text(g, 'УЗЛЫ ПОСЕЛЕНИЯ', 1030, 112, 19, INK.head, {weight: 600});
    const sd = S.days.at(-1), dd = D.days.at(-1), staff = shop.staff(), coming = S.people.filter(p => p.state === 'coming').length;
    const fat = district.avg('fatigue'), mood = district.avg('mood'), Wk = D.works, pctW = Math.round(district.worksPct() * 100), need = district.worksNeed();
    // a node: its name, one or two lines under it, a rule below; returns where the next one starts
    const node = (y, name, a, b, color = INK.dim, extra = 0) => {
      text(g, name, 1030, y + 22, 21, INK.text, {weight: 600});
      text(g, a, 1030, y + 44, 16, INK.dim);
      if (b) text(g, b, 1030, y + 65, 16, color);
      const end = y + (b ? 76 : 54) + extra;
      g.fillStyle = INK.line; g.fillRect(1030, end, 540, 1);
      return end;
    };
    let ny = node(124, 'Сборочный цех', `начальник: ${D.chair ? S.people.find(p => p.id === D.chair).name : me || deputy() ? (D.next ? 'назначен, примет дела' : 'кресло пусто') : 'вы'} · вчера ${sd ? sd.good : '—'}`,
      `людей ${staff.length}${coming ? ', в пути ' + coming : ''}${S.quits ? ', уволились ' + S.quits : ''} · ${shop.regimeName()} · темп ${pct(S.pace)}`, INK.dim, 24);
    text(g, 'усталость', 1030, ny - 10, 14, INK.dim); bar(g, 1100, ny - 20, 150, 11, fat, heat(fat));
    text(g, 'недовольство', 1290, ny - 10, 14, INK.dim); bar(g, 1386, ny - 20, 150, 11, mood, heat(mood));
    ny = node(ny, 'Док', `вывозит ${D.dock.cap} в сутки · вчера ${dd ? dd.shipped : '—'} · бригад ${D.dock.crews}${D.dock.crewAt != null ? ', ещё одна с дня ' + dayOf(D.dock.crewAt) : ''}`,
      D.dock.stock ? `у ворот цеха лежит ${D.dock.stock}` : 'у ворот цеха пусто', D.dock.stock >= 6 ? INK.attention : INK.dim);
    ny = node(ny, 'Цех челноков', `бригад ${Wk.crews} · построено ${Wk.built} · ждут флот ${Wk.ready} · в работе ${Wk.inHull >= SHUTTLE_N ? 'готов, площадка занята' : pctW + ' %'}`,
      `модулей нужно ${need} в сутки · цех даёт ${D.feed} (вчера ${dd ? dd.toWorks : '—'}) · склад ${Wk.store}`, Wk.crews && D.feed < need ? INK.attention : INK.dim);
    // (the hull shop is the fleet's: the mayor sees it and has no lever for it)
    { const Hs = D.hulls, hold = district.hullsHold(), tr = Hs.train;
      ny = node(ny, 'Цех корпусов · флот', `корпус № ${district.hullNo()}: ${Math.round(district.hullsPct() * 100)} % · готовых ${Hs.ready} · металл ${Hs.yard} т${tr ? tr.left ? ` · поезд, осталось ${tr.left} т` : ' · поезд разгружен' : ''}${hold ? ' · стоит: ' + hold : ''}`, ''); }
    ny = node(ny, 'Биржа труда', `свободно ${district.free()} человек`, '');
    ny = node(ny, 'Медпункт', `медиков ${D.clinic.medics} · лежат с травмой ${S.people.filter(p => p.state === 'clinic').length} · травм всего ${S.injuries}`, '');
    ny = node(ny, 'Учебный центр', `преподавателей ${D.school.teachers} · новичков в цеху ${district.newcomers()}`,
      S.learnK > 1 ? `учатся в ${S.learnK.toFixed(1).replace('.', ',')} раза быстрее · приходят сильнее на ${S.trainK.toFixed(2).replace('.', ',')}` : 'учатся сами', S.learnK > 1 ? INK.ok : INK.dim);
    node(ny, 'Торговый ряд', `лотков ${D.market.stalls} · налог на зарплату ${D.levy} % · в бюджет за сутки ${(sd ? sd.levy : 0) + Math.round((dd ? dd.wages : 0) * D.levy / 100)} кр`,
      D.market.boycott ? `торговцы недовольны: лотки вполсилы до дня ${D.market.boycott}` : S.restK > 1 ? `после смены недовольство спадает в ${S.restK.toFixed(1).replace('.', ',')} раза быстрее` : 'недовольство спадает как обычно', D.market.boycott ? INK.attention : INK.dim);
    // the levers of the post, in a band under the columns (the same notches as on the console)
    if (!eve()) { g.fillStyle = INK.line; g.fillRect(24, 698, W - 48, 1); }
    text(g, deputy() ? 'РЫЧАГИ ЗАМЕСТИТЕЛЯ · узлы поселения; док, потолок переработки и налог — у мэра' : 'РЫЧАГИ МЭРА · всегда под рукой · те же, что на пульте у стола', 30, 718, 17, INK.head, {weight: 600});
    const col = 530, k = 0.84;
    drawRows(g, 30, 726, 490, zones, proj.hover, k, live, TOWN_ROWS.slice(0, 3), 17);
    drawRows(g, 30 + col, 726, 490, zones, proj.hover, k, live, TOWN_ROWS.slice(3, 6), 17);
    drawRows(g, 30 + 2 * col, 726, 490, zones, proj.hover, k, live, TOWN_ROWS.slice(6), 17);
    drawAsk(g, 30 + 2 * col, 726 + 2 * 58 * k + 4, 490, zones, proj.hover, k * 0.9, live && mayor(), 'district');   // (the governor's goal is asked by the mayor)
  }

  // ---------- the economy of the settlement (colony-model.mjs, a proposal, 17.12.2026): the bar of the resources as in Stellaris,
  // the slots of the policies by post as in Civilization, the edicts, the market of the fleet and the projects ----------
  const econ = {sel: 'energy'};
  const num = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const mwh = v => (v / 1000).toFixed(1).replace('.', ',');
  const signed = (v, f = num) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));
  const fitW = (t, w, max) => Math.min(max, w / (Math.max(1, t.length) * 0.55));
  function econRes() {
    const K = district.colony, C = K.C, am = K.amenities(), E = C.res.energy, F = C.res.food, I = C.res.inf;
    return [
      {k: 'cr', name: 'Кредиты', v: num(D.budget) + ' кр', net: K.net('cr'), f: num, bad: D.budget < 0},
      {k: 'energy', name: 'Энергия', v: `${mwh(E.stock)} из ${mwh(E.cap)}`, net: K.net('energy'), f: v => mwh(v) + ' МВт·ч', bad: C.short > 0 || C.cold},
      {k: 'food', name: 'Провизия', v: `${num(F.stock)} из ${num(F.cap)}`, net: K.net('food'), f: v => num(v) + ' пайков', bad: C.hungry},
      {k: 'home', name: 'Жильё', v: `${K.residents()} из ${K.places()}`, net: null, note: K.residents() > K.places() ? 'тесно' : `свободно ${K.places() - K.residents()}`, bad: K.residents() > K.places()},
      {k: 'amen', name: 'Удобства', v: `${am.have} на ${String(am.need).replace('.', ',')}`, net: null, note: am.bal < 0 ? 'не хватает' : 'хватает', bad: am.bal < 0},
      {k: 'stab', name: 'Стабильность', v: String(C.stab), net: null, note: C.stab >= STAB.high ? 'подъём: руки +5 %' : C.stab < STAB.low ? 'спад: руки −10 %' : 'ровно', bad: C.stab < STAB.low},
      {k: 'inf', name: 'Влияние', v: `${I.stock} из ${I.cap}`, net: K.net('inf'), f: num, bad: false},
    ];
  }
  function econBreakdown(g, x, y, w) {
    const K = district.colony, C = K.C, k = econ.sel;
    const head = {cr: 'КРЕДИТЫ', energy: 'ЭНЕРГИЯ', food: 'ПРОВИЗИЯ', home: 'ЖИЛЬЁ', amen: 'УДОБСТВА', stab: 'СТАБИЛЬНОСТЬ', inf: 'ВЛИЯНИЕ'}[k];
    text(g, head + ' · ОТКУДА И КУДА', x, y, 19, INK.calm, {weight: 700});
    const rows = [], line = (t, v, col) => rows.push([t, v, col]);
    const books = (b, names, f) => { const e = Object.entries(b || {}).filter(([, v]) => v).sort((a, c) => c[1] - a[1]); if (!e.length) line('пока ничего', '', INK.dim); for (const [n, v] of e) line(names[n] || n, signed(v, f), v > 0 ? INK.ok : INK.danger); };
    const when = (yd) => yd ? 'за вчерашние сутки' : 'с начала суток';
    if (k === 'cr') { line(when(D.booksYday), '', INK.dim); books(D.booksYday || D.booksDay, BOOKS, num); }
    else if (k === 'energy' || k === 'food' || k === 'inf') {
      const R = C.res[k]; line(when(R.yday), '', INK.dim);
      books(R.yday || R.today, RES_BOOKS[k], k === 'energy' ? v => mwh(v) + ' МВт·ч' : num);
      if (k === 'energy') line(C.short > 0 ? `сейчас цеха получают ${Math.round(C.powerK * 100)} %` : C.cold ? 'сейчас в квартирах холодно' : 'сейчас энергии хватает', '', C.short > 0 || C.cold ? INK.danger : INK.dim);
      if (k === 'food') line(`еда в 08, 14 и 20 · поезд в 07:00${C.inbound ? ' привезёт ' + C.inbound : ''}${C.outbound ? ' увезёт ' + C.outbound : ''}`, '', C.hungry ? INK.danger : INK.dim);
    } else if (k === 'home') {
      line('жители бенча: цех, биржа, службы', String(shop.s.people.length), INK.text);
      line('семьи и остальной посёлок', String(C.folk), INK.text);
      line('мест в жилых модулях', String(K.places()), INK.text);
      if (C.arrived) line('приехали поездом', String(C.arrived), INK.ok);
    } else if (k === 'amen') {
      const am = K.amenities(), NAMES = {park: 'Парк и аллеи', canteen: 'Столовая', stalls: 'Лотки торгового ряда', medics: 'Медпункт', fest: 'Праздник смены', cold: 'Холодные квартиры', save: 'Экономия энергии'};
      for (const [n, v] of Object.entries(am.parts)) if (v) line(NAMES[n], signed(v), v > 0 ? INK.ok : INK.danger);
      line(`нужно: один на ${AMEN.per} жителей`, '−' + String(am.need).replace('.', ','), INK.danger);
    } else {
      line('50 — ровно; выше 70 руки быстрее, ниже 25 медленнее', '', INK.dim);
      line('сутки ниже 20 — забастовка', '', INK.dim);
      const P = C.pol;
      if (P.ration !== 'normal') line('паёк ' + (P.ration === 'lean' ? 'экономный' : 'усиленный'), P.ration === 'lean' ? '−10' : '+5', P.ration === 'lean' ? INK.danger : INK.ok);
      if (C.hungry) line('голод', '−20', INK.danger);
      if (C.cold) line('холодные квартиры', '−10', INK.danger);
      if (D.levy) line('налог на зарплату', '−' + D.levy / 2, INK.danger);
      if (K.edictOn('fest')) line('праздник смены', '+10', INK.ok);
      if (K.edictOn('storm')) line('аврал', '−10', INK.danger);
      if (C.calmTo > shop.s.t) line('мэр вышел к людям', '+' + STAB.calm, INK.ok);
      line('и недовольство людей у станков, удобства, теснота', '', INK.dim);
    }
    rows.slice(0, 14).forEach(([t, v, col], i) => {
      const yy = y + 34 + i * 30;
      text(g, t, x, yy, fitW(t, v ? w - 130 : w, 18), col === INK.dim ? INK.dim : INK.text);
      if (v) text(g, v, x + w, yy, 18, col, {align: 'right', weight: 600});
    });
  }
  // a button of the economy: `z` goes to the zones when it can be pressed
  function econBtn(g, x, y, w, h, t, state, z, zones) {
    const hot = z && proj.hover && proj.hover.econ === z.econ && proj.hover.k === z.k && proj.hover.v === z.v;
    g.fillStyle = state === 'on' ? INK.calm : hot ? 'rgba(242,179,61,0.45)' : z ? 'rgba(143,211,224,0.14)' : 'rgba(143,211,224,0.04)';
    g.fillRect(x, y, w, h);
    if (hot) { g.strokeStyle = INK.attention; g.lineWidth = 2; g.strokeRect(x, y, w, h); }
    text(g, t, x + w / 2, y + h * 0.68, fitW(t, w - 10, 15), state === 'on' ? '#0b1117' : z ? INK.text : INK.dim, {align: 'center', weight: 600});
    if (z) zones.push({x, y, w, h, ...z});
  }
  function paintEconView(g, W, H, zones, live) {
    const K = district.colony, C = K.C, t = shop.s.t;
    // the bar: seven resources; the eyes choose one, its books open below
    const tiles = econRes(), tw = (W - 60 - 6 * 8) / 7;
    tiles.forEach((r, i) => {
      const x = 30 + i * (tw + 8), y = 92, h = 84, hot = proj.hover && proj.hover.econ === 'res' && proj.hover.k === r.k, cur = econ.sel === r.k;
      g.fillStyle = cur ? 'rgba(79,214,255,0.2)' : hot ? 'rgba(242,179,61,0.22)' : 'rgba(143,211,224,0.07)'; g.fillRect(x, y, tw, h);
      g.strokeStyle = r.bad ? INK.danger : cur ? INK.calm : INK.line; g.lineWidth = 2; g.strokeRect(x, y, tw, h);
      text(g, r.name, x + 10, y + 22, 16, INK.dim, {weight: 600});
      text(g, r.v, x + 10, y + 52, fitW(r.v, tw - 20, 25), r.bad ? INK.danger : INK.text, {weight: 700});
      const n = r.net == null ? r.note : `${signed(r.net, r.f)} за сутки`;
      text(g, n, x + 10, y + 75, fitW(n, tw - 20, 15), r.net == null ? (r.bad ? INK.danger : INK.dim) : r.net < 0 ? INK.danger : r.net > 0 ? INK.ok : INK.dim);
      zones.push({x, y, w: tw, h, econ: 'res', k: r.k, label: 'хозяйство: ' + r.name.toLowerCase()});
    });
    g.fillStyle = INK.line; g.fillRect(24, 188, W - 48, 1);
    econBreakdown(g, 30, 220, 470);
    // the policies, by post: one option in each slot
    let y = 220;
    const px = 540, pw = 500;
    for (const [who, head] of [['shop', 'ПРАВИЛА ЦЕХА'], ['mayor', 'ПОЛИТИКА ПОСЕЛЕНИЯ']]) {
      const mine = live && K.canPost(who);
      text(g, head, px, y, 19, INK.calm, {weight: 700});
      text(g, mine ? 'ваши: ' + (who === 'shop' ? 'начальник цеха' : 'мэр') : who === 'shop' ? 'решает начальник цеха' : 'решает мэр', px + pw, y, 15, mine ? INK.dim : INK.attention, {align: 'right'});
      y += 14;
      for (const [k, P] of Object.entries(POLICIES).filter(([, P]) => P.post === who)) {
        const lock = K.lockedTill(k), cur = C.pol[k], o = P.opts.find(o => o.k === cur);
        text(g, P.name, px, y + 22, 17, INK.text, {weight: 600});
        const note = lock ? (who === 'mayor' ? `до дня ${dayOf(lock)} · досрочно ${INF_EARLY} влияния` : `держится до дня ${dayOf(lock)}`) : 'можно сменить';
        text(g, note, px + pw, y + 22, 14, lock ? INK.attention : INK.dim, {align: 'right'});
        const bw = pw / P.opts.length;
        P.opts.forEach((op, i) => {
          const can = mine && op.k !== cur && (!lock || who === 'mayor');
          econBtn(g, px + i * bw, y + 30, bw - 4, 30, op.name, op.k === cur ? 'on' : '', can ? {econ: 'policy', k, v: op.k, label: `${P.name.toLowerCase()}: ${op.name.toLowerCase()} — ${op.what}`} : null, zones);
        });
        text(g, o.what, px, y + 80, fitW(o.what, pw, 15), INK.dim);
        y += 94;
      }
      y += 16;
    }
    // the edicts, the market of the fleet, the projects
    const rx = 1080, rw = W - 30 - rx;
    let ry = 220;
    text(g, 'УКАЗЫ · НА СУТКИ', rx, ry, 19, INK.calm, {weight: 700}); ry += 12;
    for (const [k, E] of Object.entries(EDICTS)) {
      const st = C.edict[k], inForce = st && st.until > t, cool = st && st.coolTo > t, mine = live && K.canPost(E.post);
      const cost = [E.cr && E.cr + ' кр', E.food && E.food + ' пайков', E.inf && E.inf + ' влияния'].filter(Boolean).join(' · ') || 'даром';
      const lab = inForce ? `в силе до ${clockOf(st.until)}` : cool ? `снова с дня ${dayOf(st.coolTo)}` : `${E.name} · ${cost}`;
      econBtn(g, rx, ry + 8, rw, 32, lab, inForce ? 'on' : '', mine && !cool ? {econ: 'edict', k, v: k, label: `указ: ${E.name.toLowerCase()} — ${E.what}`} : null, zones);
      ry = wrap(g, (inForce ? E.name + ': ' : '') + E.what + (E.post === 'mayor' ? ' · даёт мэр' : ' · дают заместитель и мэр'), rx, ry + 60, rw, 18, 14, INK.dim) - 6;
    }
    ry += 14;
    text(g, 'РЫНОК ФЛОТА · ЦЕНА ОТ СДЕЛОК', rx, ry, 19, INK.calm, {weight: 700}); ry += 12;
    const trader = live && K.canPost('deputy');
    for (const k of ['food', 'energy']) {
      const M = MARKET[k], buy = Math.round(M.lot * C.price[k] * 1.1), sell = Math.round(M.lot * C.price[k] * 0.9), lot = k === 'food' ? M.lot + ' пайков' : mwh(M.lot) + ' МВт·ч';
      const half = (rw - 6) / 2;
      econBtn(g, rx, ry + 8, half, 32, `Купить ${lot} · ${buy} кр`, '', trader ? {econ: 'trade', k, v: 1, label: `рынок флота: купить ${lot} за ${buy} кр`} : null, zones);
      econBtn(g, rx + half + 6, ry + 8, half, 32, `Продать ${lot} · ${sell} кр`, '', trader ? {econ: 'trade', k, v: -1, label: `рынок флота: продать ${lot} за ${sell} кр`} : null, zones);
      ry += 44;
    }
    text(g, trader ? 'каждая сделка двигает цену; флот берёт десятую долю' : 'торгуют заместитель мэра и мэр', rx, ry + 12, 14, INK.dim);
    ry += 38;
    text(g, 'СТРОЙКА', rx, ry, 19, INK.calm, {weight: 700}); ry += 12;
    for (const [k, P] of Object.entries(PROJECTS)) {
      const b = C.building.find(b => b.k === k), done = C.built[k], full = done >= P.max, mine = live && K.canPost('mayor');
      const lab = b ? `${P.name}: ${Math.round(100 * (t - b.from) / (b.at - b.from))} %` : full ? `${P.name}: построено ${done}` : `${P.name} · ${P.cr} кр · ${P.days} сут.${done ? ' · есть ' + done : ''}`;
      econBtn(g, rx, ry + 8, rw, 30, lab, b ? 'on' : '', mine && !b && !full ? {econ: 'build', k, v: k, label: `стройка: ${P.name.toLowerCase()} — ${P.what}`} : null, zones);
      ry += 38;
    }
  }
  function econUse(z) {
    const n = D.log.length;
    if (z.econ === 'res') econ.sel = z.k;
    else if (z.econ === 'policy') district.setPolicy(z.k, z.v);
    else if (z.econ === 'edict') district.edict(z.k);
    else if (z.econ === 'trade') district.trade(z.k, z.v);
    else if (z.econ === 'build') district.build(z.k);
    if (D.log.length > n) say(D.log.at(-1).text, 7);
    dirty.proj = dirty.lever = true;
  }
  // the tabs of the strategic view, КАРТА first for every post; their widths are fixed so the header keeps its shape
  const TAB_W = {map: 110, me: 160, shop: 90, district: 150, econ: 160, story: 110};
  const tabsOf = () => [['map', 'КАРТА'], ...(worker() ? [['me', 'МОЯ СМЕНА']] : []), ['shop', 'ЦЕХ'], ['district', 'ПОСЕЛЕНИЕ'], ['econ', 'ХОЗЯЙСТВО'], ...(story ? [['story', 'СЮЖЕТ']] : [])].map(([k, t]) => ({k, t, w: TAB_W[k]}));
  // ---------- the map: the world it draws, and the snapshot of the live models it gets (MAP-1) ----------
  const clampSpan = v => Math.max(SPAN_MIN, Math.min(SPAN_MAX, v));
  // The footprints of the megacity in the bench's metres, ONCE: the solid boxes of the copy (`J.cap.boxes` indexes the page's
  // floats `J.cap.f`; a point of the page is at (CAP.x − x, CAP.z − z) here), sorted by their top so the painter can shade by
  // height. The stars of the page and the slabs larger than 3 km are not a city; the far 0.4 % at each end are cut from the bounds.
  let footC;
  function footprints() {
    if (footC !== undefined) return footC;
    const c = J.cap, Cp = S.CAP, rows = [];
    footC = null;
    if (!c) return footC;
    const f = c.f;
    for (const k of c.boxes) {
      const cy = f[k + 1], w = f[k + 3], d = f[k + 5];
      if (cy > 1e5 || w > 3000 || d > 3000 || !(w > 0) || !(d > 0)) continue;
      rows.push([Cp.x - f[k], Cp.z - f[k + 2], w, d, cy + f[k + 4] / 2]);
    }
    if (!rows.length) return footC;
    const q = (a, t) => a[Math.min(a.length - 1, Math.max(0, Math.floor(t * a.length)))];
    const xs = rows.map(r => r[0]).sort((u, v) => u - v), zs = rows.map(r => r[1]).sort((u, v) => u - v);
    const x1 = q(xs, 0.004), x2 = q(xs, 0.996), z1 = q(zs, 0.004), z2 = q(zs, 0.996);
    const keep = rows.filter(r => r[0] >= x1 && r[0] <= x2 && r[1] >= z1 && r[1] <= z2).sort((u, v) => u[4] - v[4]);
    const r = new Float32Array(keep.length * 5); keep.forEach((v, i) => r.set(v, i * 5));
    footC = {r, n: keep.length, x1, x2, z1, z2, t0: keep[Math.floor(keep.length * 0.02)][4], t1: keep[Math.floor(keep.length * 0.98)][4]};
    return footC;
  }
  // what the world already has, in one place: the buildings, the shop and its store, the road, the hub, the routes the dots follow
  let worldC = null;
  function worldStatic() {
    if (worldC) return worldC;
    const E = S.EDGE, B = S.B, hub = J.HUB, N = works.N, DR = S.DOOR, m4 = new THREE.Matrix4();
    let sx1 = 1e9, sx2 = -1e9, sz1 = 1e9, sz2 = -1e9;   // the store: where the works placed its pallets (read from its instanced kits)
    for (let i = 0; i < STORE_CAP; i++) { works.kits.getMatrixAt(i, m4); const e = m4.elements; sx1 = Math.min(sx1, e[12]); sx2 = Math.max(sx2, e[12]); sz1 = Math.min(sz1, e[14]); sz2 = Math.max(sz2, e[14]); }
    const store = {x1: sx1 - 0.21, x2: sx2 + 0.21, z1: sz1 - 0.31, z2: sz2 + 0.31};
    const mid = r => ({x: (r.x1 + r.x2) / 2, z: (r.z1 + r.z2) / 2});
    const hubC = {x: (hub.x1 + hub.x2) / 2, z: (hub.z1 + hub.z2) / 2}, depth = S.CITY.z - (hub.z2 + 40);
    const pt = v => [v.x, v.z];
    worldC = {
      edge: {x1: E.x1, x2: E.x2, z1: B.works.z1, z2: E.z2},
      blds: [...Object.entries(B).map(([id, b]) => ({id, ...b})), {id: 'home4', ...HM.BX}, {id: 'shuttle', ...LAND.hall}, {id: 'school', ...LAND.school}, {id: 'market', ...LAND.market}, {id: 'hulls', ...LAND.hulls}],
      // the flats of the three posts in block 4, one over another (homes-scene.mjs): their plan, floor, number and holder
      flats: Object.values(HM.FLATS).map(f => ({key: f.key, n: f.n, floor: f.floor, who: f.who, x1: f.x1, x2: f.x2, z1: f.z1, z2: f.z2})),
      rail: LAND.rail, metal: LAND.metal, hway: LAND.hway,   // the hull shop: the track of its trains, its yard of metal, the way of a hull to the slip
      pad: LAND.pad, slip: {x1: LAND.slip.x - 2.6, x2: LAND.slip.x + 2.6, z1: LAND.slip.z - 9, z2: LAND.slip.z + 7.5},
      shop: {x1: X1, x2: X2, z1: Z1, z2: Z2, office: {x1: OF.x1, x2: OF.x2, z1: OF.z1, z2: OF.z2}, gate: [-1.6, 1.6], cargo: [S.CARGO.x1, S.CARGO.x2], store,
        rack: {x: N.rack.x, z: N.rack.z}, benches: BENCH.map(b => ({x: b.x, z: b.z}))},
      plaza: {x1: B.works.x1, x2: B.works.x2, z1: 12.3, z2: 40},
      avenue: {z1: 12.3},
      line: {xs: TR.XS, xn: TR.XN, stops: TR.STOPS.map(q => ({name: q.name, short: q.short, z: q.z}))},   // line 1 of the settlement: two tracks, six stops
      tram: {x: S.TRAM.x, town: J.STOP.town, city: J.STOP.city},
      hub, hubC, city: {x1: hubC.x - depth, x2: hubC.x + depth, z1: hub.z2 + 40, z2: S.CITY.z},   // the city at the settlement: only its edge is built
      capital: {x: S.CAP.x, z: S.CAP.z},
      // the lanes of the trucks and the loader's points, read from the scene that drives them (works.lanes, works.N)
      routes: {
        kits: [[works.lanes.supply.gate.x, E.z2], pt(works.lanes.supply.stop), pt(N.sup), pt(N.lane), pt(N.gout), pt(N.gin), pt(N.a1), pt(N.a2), pt(N.store)],
        mods: [pt(N.rack), pt(N.lane), pt(N.mod), pt(works.lanes.out.park), ...works.lanes.out.dock.map(pt), [60, 135]],
        budget: [[B.hall.x2, mid(B.hall).z], [0, mid(B.hall).z], [0, Z2], [0, OF.z2]],
        people: [[DR.homeW1.x, DR.homeW1.z], [0, DR.homeW1.z], [0, Z2]],
      },
      pins: {office: mid(OF), store: mid(store), floor: {x: 0, z: 2}, dock: mid(B.dock), hall: mid(B.hall), hub: hubC},
    };
    return worldC;
  }
  // the cargo ship in the dock: its footprint in the frame of its group, read from the boxes it was built of
  let shipBoxC = null;
  function cargoBox() {
    if (shipBoxC) return shipBoxC;
    const b = {x1: 1e9, x2: -1e9, z1: 1e9, z2: -1e9};
    for (const m of S.SHIP.g.children) if (m.geometry === S.kit.unit) {
      b.x1 = Math.min(b.x1, m.position.x - m.scale.x / 2); b.x2 = Math.max(b.x2, m.position.x + m.scale.x / 2);
      b.z1 = Math.min(b.z1, m.position.z - m.scale.z / 2); b.z2 = Math.max(b.z2, m.position.z + m.scale.z / 2);
    }
    return shipBoxC = b;
  }
  // The five scales of the strip: the whole road, the capital, the city at the settlement (the hub), the settlement, the shop.
  let presetC = null;
  function presets() {
    if (presetC) return presetC;
    const f = footprints(), E = S.EDGE, B = S.B, hub = J.HUB, asp = PW / PH;
    const cap = f ? {x: (f.x1 + f.x2) / 2, z: (f.z1 + f.z2) / 2, span: Math.max(f.z2 - f.z1, (f.x2 - f.x1) / asp) * 1.12} : {x: S.CAP.x, z: S.CAP.z, span: 28000};
    const zLo = B.works.z1, zHi = f ? f.z2 : S.CAP.z;
    return presetC = [{x: S.CAP.x / 2, z: (zLo + zHi) / 2, span: (zHi - zLo) * 1.2}, cap, {x: (hub.x1 + hub.x2) / 2, z: hub.z1 + 60, span: 1800},
      {x: (E.x1 + E.x2) / 2, z: (B.works.z1 + E.z2) / 2, span: (E.z2 - B.works.z1) * 1.25}, {x: 0, z: 0, span: 40}]
      .map((q, i) => ({k: PRESETS[i][0], name: PRESETS[i][1], x: q.x, z: q.z, span: clampSpan(q.span)}));
  }
  const mapShown = [], mapMarks = [];
  // the snapshot of the live models for the map (MAP-1: every number is read here, from the objects the scene holds)
  function mapState() {
    const s = shop.s, sd = s.days.at(-1), dd = D.days.at(-1), me = works.me(), staff = shop.staff();
    const run = (c, T) => ({at: c.at, run: !!c.run, back: !!(c.run && c.run.back), frac: c.run ? Math.max(0, Math.min(1, c.run.t / T)) : 0, T, x: c.pos.x, z: c.pos.z});
    const tram = {...run(J.tram, J.tramLeg.T), trips: J.state.tramTrips};
    // without the copy of the capital there is no flight (journey-scene.mjs): the map says so and does not guess a road
    const ship = {...run(J.ship, J.FLIGHT ? J.FLIGHT.total : 1), T: J.FLIGHT ? J.FLIGHT.total : null, trips: J.state.flights, y: J.ship.pos.y};
    const km = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z) / 1000);
    const road = {tram: km(J.tramLeg.a, J.tramLeg.b), ship: J.PORT ? km(J.HUB.pad, J.PORT) : null};
    road.all = road.ship == null ? null : road.tram + road.ship;   // from the settlement to the capital
    const f = footprints();
    const path = J.FLIGHT ? [...J.FLIGHT.legs.map(l => l[1].a), J.FLIGHT.legs.at(-1)[1].b].map(v => ({x: v.x, z: v.z})).filter((v, i, a) => !i || v.x !== a[i - 1].x || v.z !== a[i - 1].z) : null;
    const cap = J.cap ? {things: J.cap.drawn, signs: J.cap.signs, apron: J.cap.apron ? J.cap.apron.name : 'космопорт', hall: J.cap.hall, foot: f, path,
      apronRect: J.cap.apron ? {x1: J.cap.apron.x1, x2: J.cap.apron.x2, z1: J.cap.apron.z1, z2: J.cap.apron.z2} : null, port: J.PORT ? {x: J.PORT.x, z: J.PORT.z} : null,
      centre: f ? {x: (f.x1 + f.x2) / 2, z: (f.z1 + f.z2) / 2} : {x: S.CAP.x, z: S.CAP.z}} : null;
    const byId = new Map(s.people.map(q => [q.id, q]));
    const folks = []; for (const [id, fg] of people) { const q = byId.get(id); folks.push({x: fg.g.position.x, z: fg.g.position.z, fat: q ? q.fatigue : 0}); }
    return {
      post: D.post, lens: mp.lens, view: proj.view, tabs: tabsOf(), hover: proj.hover, t: tNow / 1000,
      cam: mp.view, presets: presets(), win: {open: mp.open, place: mp.place}, flying: !!mp.fl, decisions: worker() ? 0 : stack().openCards().length,
      body: {x: P.pos.x, z: P.pos.z, yaw: P.yaw, car: P.car ? P.car.name : null},
      clock: `День ${shop.day()} · ${shop.clock()} · ${speedText()}`, note: tNow < noteUntil ? noteText : '', you: mp.you(),
      dims: {shopW: X2 - X1, shopD: Z2 - Z1, benchW: 2, benchD: 0.8, townW: S.EDGE.x2 - S.EDGE.x1, townD: S.EDGE.z2 - S.B.works.z1},
      world: {...worldStatic(), shop: {...worldStatic().shop, benches: worldStatic().shop.benches.map((bq, i) => ({...bq, busy: staff.some(q => q.duty && q.bench === i)}))}},
      live: {people: folks,
        cars: TR.cars.map(c => ({x: c.pos.x, z: c.pos.z, hw: TR.HX, hl: TR.HZ, open: c.open > 0.5, riders: c.riders})),
        carts: TR.carts.map(c => ({x: c.x, z: c.z, yaw: c.yaw, on: c.occupied})),
        hauler: {x: T.hauler.position.x, z: T.hauler.position.z, yaw: T.hauler.rotation.y, on: T.hauler.visible},
        pad: {inHull: D.works.inHull, per: SHUTTLE_N, ready: D.works.ready, built: D.works.built, store: D.works.store, crews: D.works.crews, pct: district.worksPct(), back: D.works.rejected,
          out: T.hulls.filter(h => h.state === 'tow' || h.state === 'ready').map(h => ({x: h.g.position.x, z: h.g.position.z, yaw: h.g.rotation.y}))},
        veh: works.vehicles.map((m, i) => ({k: ['supply', 'out', 'fork', 'tug'][i], x: m.g.position.x, z: m.g.position.z, yaw: m.g.rotation.y, hw: m.half[0], hl: m.half[1], on: m.g.visible, load: [m.left, m.load, m.carry, m.stage === 'run' ? m.load.reduce((a, x) => a + x.k, 0) : 0][i] || 0})),
        cargo: {state: S.SHIP.state, y: S.SHIP.y, z: S.SHIP.z, ...cargoBox()}},
      shop: {fund: s.fund, goal: {state: s.goal.state, target: s.goal.target, byDay: s.goal.byDay}, lastGood: sd ? sd.good : null, today: s.today.made - s.today.scrap,
        stock: s.stock, storeCap: STORE_CAP, order: s.order, pace: s.pace, people: staff.length, onShift: staff.filter(q => q.duty).length, benches: BENCHES,
        busy: staff.filter(q => q.duty && q.bench >= 0).length, fatigue: district.avg('fatigue'), injuries: s.injuries, quits: s.quits,
        coming: s.people.filter(q => q.state === 'coming').length, wage: WAGE, scrap: s.today.scrap, regime: shop.regimeName()},
      town: {budget: D.budget, dockCap: D.dock.cap, dockStock: D.dock.stock, crews: D.dock.crews, free: district.free(), medics: D.clinic.medics,
        sick: s.people.filter(q => q.state === 'clinic').length, shipped: dd ? dd.shipped : null, shipText: shipText(),
        goal: {state: D.goal.state, target: D.goal.target, byDay: D.goal.byDay, from: D.goal.from}},
      me: me ? {bench: me.bench, pieces: me.pieces, earned: me.earned, fatigue: me.fatigue, turn: works.turnS(false)} : null,
      trip: {tram, ship}, road, cap,
    };
  }
  function paintProjection() {
    proj.zones = []; proj.paints++;
    sv.paint((g, W, H) => {
      if (proj.view === 'map') {
        mapShown.length = 0; mapMarks.length = 0;
        proj.zones = paintMap(g, W, H, mapState(), {shown: mapShown, marks: mapMarks, makeCanvas});
      } else {
        g.fillStyle = MAP_BG; g.fillRect(0, 0, W, H);
        if (!win(g, 6, 6, W - 12, H - 12, {hh: 76, body: 'rgba(0,0,0,0)'})) { g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(6, 6, W - 12, H - 12); }
        const view = proj.view, mine = view === 'econ' ? !worker() : view === (mayor() || deputy() ? 'district' : worker() ? 'me' : 'shop');
        text(g, 'СТРАТЕГИЧЕСКИЙ ВИД', 30, 52, 32, INK.calm, {weight: 700});
        let bx = Math.max(400, 30 + (g.measureText ? g.measureText('СТРАТЕГИЧЕСКИЙ ВИД').width : 0) + 36);   // (a spaced type is wider)
        for (const t of tabsOf()) {
          const by = 24, bh = 38, cur = view === t.k, hot = proj.hover && proj.hover.tab === t.k;
          if (eve()) {   // the other type: a word with a line under it, as the tabs there
            const w = tab(g, t.t, bx, 24, 44, cur, hot, 20);
            proj.zones.push({x: bx, y: 24, w, h: 44, tab: t.k, label: 'вид: ' + t.t.toLowerCase()});
            bx += w + 6; continue;
          }
          g.fillStyle = cur ? 'rgba(79,214,255,0.28)' : hot ? 'rgba(242,179,61,0.3)' : 'rgba(143,211,224,0.08)'; g.fillRect(bx, by, t.w, bh);
          g.strokeStyle = hot ? INK.attention : INK.line; g.lineWidth = 2; g.strokeRect(bx, by, t.w, bh);
          text(g, t.t, bx + t.w / 2, by + 27, Math.min(21, (t.w - 12) / (t.t.length * 0.62)), cur ? INK.text : INK.calm, {align: 'center', weight: 600});
          proj.zones.push({x: bx, y: by, w: t.w, h: bh, tab: t.k, label: 'вид: ' + t.t.toLowerCase()});
          bx += t.w + 10;
        }
        const cash = view === 'district' || view === 'econ' ? D.budget : shop.s.fund;
        text(g, `День ${shop.day()} · ${shop.clock()} · ${speedText()} · ${view === 'district' || view === 'econ' ? 'бюджет' : 'фонд цеха'} ${cash} кр`, W - 30, 52, 19, cash < 0 ? INK.danger : INK.text, {align: 'right'});
        if (view !== 'story') text(g, mine ? 'ваша должность' : 'чужая: только смотреть', W - 30, 72, 17, mine ? INK.dim : INK.attention, {align: 'right'});
        if (!eve()) { g.fillStyle = INK.line; g.fillRect(24, 80, W - 48, 2); }
        const zones = mine ? proj.zones : [];
        if (view === 'district') paintDistrictView(g, W, H, zones, mine); else if (view === 'econ') paintEconView(g, W, H, zones, mine); else if (view === 'me') paintWorkerView(g); else if (view === 'story') paintStoryView(g, W); else paintShopView(g, W, H, zones, mine);
        const fy = eve() ? H - 11 : H - 20;   // (the other type: a status line under the windows)
        if (tNow < noteUntil) text(g, noteText, W / 2, fy, eve() ? 18 : 22, INK.attention, {align: 'center', weight: 600});
        else text(g, 'Глаза — мышь · E или клик — выбрать · V — свернуть · шаг или человек рядом сворачивают проекцию · тело остаётся в мире, время идёт', W / 2, fy, eve() ? 15 : 18, INK.dim, {align: 'center'});
      }
    });
  }
  // The view of the map: it eases toward `mp.to`. A flight goes by the logarithm of the span (so 400 km → 30 m reads as one
  // swoop) and the centre by the same share of the way as the span: the point that stays still on the screen is the same all along,
  // as in a zoom toward a point. The eyes (proj.cx, proj.cy) are that point for the wheel.
  function flyTo(to, dur = 0.6) {
    to = {x: to.x, z: to.z, span: clampSpan(to.span)};
    mp.to = to;
    if (dur <= 0) { mp.view = {...to}; mp.fl = null; } else mp.fl = {a: {...mp.view}, b: to, t: 0, dur};
    dirty.proj = true;
  }
  function stepView(dt) {
    const f = mp.fl; if (!f) return;
    f.t += dt;
    const u = Math.min(1, f.t / f.dur), e = u * u * (3 - 2 * u);
    const span = Math.exp(Math.log(f.a.span) + (Math.log(f.b.span) - Math.log(f.a.span)) * e), d = f.a.span - f.b.span;
    const r = Math.abs(d) > 1e-6 * f.a.span ? (span - f.b.span) / d : 1 - e;
    mp.view = {x: f.b.x + (f.a.x - f.b.x) * r, z: f.b.z + (f.a.z - f.b.z) * r, span};
    if (u >= 1) { mp.view = {...f.b}; mp.fl = null; }
    dirty.proj = true;
  }
  const panBy = (dx, dz) => flyTo({x: mp.to.x - dx * mp.to.span * PW / PH / 3, z: mp.to.z + dz * mp.to.span / 3, span: mp.to.span}, 0.25);   // → moves the view to the right, which is −x
  function zoomAt(factor) {   // toward the point under the eyes: it stays where it is on the screen
    const t = mp.to, span = clampSpan(t.span * factor), sx = proj.cx * PW, sy = proj.cy * PH, k0 = PH / t.span, k1 = PH / span;
    const px = t.x - (sx - PW / 2) / k0, pz = t.z - (sy - PH / 2) / k0;
    flyTo({x: px + (sx - PW / 2) / k1, z: pz + (sy - PH / 2) / k1, span}, 0.18);
  }
  function wheel(dy) {   // true when the map took it (the page then must not scroll)
    if (!proj.on || proj.phase !== 'live' || proj.view !== 'map') return false;
    stopWalk();
    zoomAt(Math.exp(dy * 0.0022));
    return true;
  }
  const cycleLens = () => { mp.lens = LENSES[(LENSES.indexOf(mp.lens) + 1) % LENSES.length]; dirty.proj = true; };
  const PLACE_PRESET = {capital: 1, city: 2, town: 3, shop: 4};
  function flyToPlace(k) { if (PLACE_PRESET[k] != null) flyTo(presets()[PLACE_PRESET[k]], 0.7); }
  // «пройти срез»: the five scales one after another, from the whole road down to the shop
  const WALK_S = 1.7;
  function startWalk() { mp.walk = {i: 0, t: 0}; flyTo(presets()[0], 0.6); say('Пройти срез: от края дороги к цеху.', 4); }
  function stopWalk() { if (mp.walk) { mp.walk = null; dirty.proj = true; } }
  function stepWalk(dt) {
    if (!mp.walk) return;
    mp.walk.t += dt;
    if (mp.walk.t >= WALK_S) {
      mp.walk.t -= WALK_S; mp.walk.i++;
      if (mp.walk.i >= PRESETS.length) { mp.walk = null; return; }
      flyTo(presets()[mp.walk.i], 0.6);
    }
  }
  function paintVisor() {
    const s = shop.s, d = s.days.at(-1);
    lens.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.55)'; g.fillRect(0, 0, W, H);
      if (eve()) { g.fillStyle = WIN.lit; g.fillRect(0, 0, W, 3); }   // (the other type: the lit top edge of a window)
      const left = `ВИЗОР · ${mayor() ? 'мэр · ' : deputy() ? 'заместитель мэра · ' : worker() ? 'рабочий · ' : ''}день ${shop.day()} · ${shop.clock()} · ${speedText()}`;
      text(g, left, 18, H * 0.7, 36, dStop ? INK.attention : INK.calm, {weight: 600});
      const me = worker() ? works.me() : null;
      const dd = D.days.at(-1);
      const right = me ? (me.state === 'clinic' ? `больничный до дня ${dayOf(me.healAt)}` : me.duty ? `станок ${me.bench + 1}` : `смена ${me.shift} ${shiftWindow(me.shift)}`) + ` · сдано ${me.pieces} · ${me.earned} кр · усталость ${pct(me.fatigue)}`
        : mayor() ? `флоту ${D.goal.target} к дню ${D.goal.byDay} · вчера вывезено ${dd ? dd.shipped : '—'} · у ворот ${D.dock.stock}`
        : deputy() ? `челноков построено ${D.works.built} · флот забрал ${D.works.taken} · на бирже ${district.free()} · бюджет ${D.budget} кр`
        : s.goal.state === 'none' ? `вчера ${d ? d.good : '—'} · сегодня ${s.today.made - s.today.scrap}`
        : `цель ${s.goal.target} к дню ${s.goal.byDay} · вчера ${d ? d.good : '—'} · сегодня ${s.today.made - s.today.scrap}`;
      // the two halves of the line never run into each other: the right one shrinks to the room the left one leaves
      const wide = (t, px, wt) => { if (!g.measureText) return t.length * px * 0.5; setFont(g, wt, px, t); const m = g.measureText(t); return m && m.width ? m.width : t.length * px * 0.5; };
      const room = W - 36 - wide(left, 36, 600) - 28, rw = wide(right, 34, 500);
      text(g, right, W - 18, H * 0.7, rw > room ? Math.max(20, 34 * room / rw) : 34, INK.text, {align: 'right'});
    });
    const t = tNow < noteUntil ? noteText : '';
    note.mesh.visible = !!t && !covered;
    if (t) note.paint((g, W, H) => { g.fillStyle = 'rgba(30,22,8,0.72)'; g.fillRect(0, 0, W, H); if (eve()) { g.fillStyle = INK.attention; g.fillRect(0, 0, W, 3); } text(g, t, W / 2, H * 0.7, fit(t, W, 32), INK.attention, {align: 'center', weight: 600}); });
  }
  function paintLabel(t) {
    if (t === labelText) return;
    labelText = t;
    label.mesh.visible = !!t && !covered;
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
    let hover = null, lhover = null;
    if (proj.on) {   // the eyes choose only on the live map; before that and after, nothing is there to choose
      const x = proj.cx * PW, y = proj.cy * PH;
      const h = proj.phase === 'live' ? proj.zones.find(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) || null : null;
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
    const targets = [cardPanel.mesh, leverPanel.mesh, knob, reader, ...(scale === 'shop' ? figs : dfigs).values(), ...crates.filter(m => m.visible), ...[...people.values()].map(f => f.g),
      ...S.pick.filter(m => m.visible), ...works.pick.filter(m => m.visible), ...T.pick.filter(m => m.visible), ...J.pick, ...HM.pick, ...(mayorFig.g.visible ? [mayorFig.g] : []), ...blockers];
    // in the seat of the cart the eyes see the cart's own parts from inside: only its screen is asked
    const hit = ray.intersectObjects(TR.seat.cart ? [...targets.filter(m => !(m.userData && (m.userData.kind === 'cart' || m.userData.kind === 'cartdash'))), ...TR.targets()] : targets, true)[0];
    const near = hit && hit.distance <= REACH, u = hit && hit.object.userData || {};
    if (hit && hit.object === cardPanel.mesh && hit.uv) {
      const x = hit.uv.x * cardPanel.W, y = (1 - hit.uv.y) * cardPanel.H;
      const z = cardZones.find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (z && near && !worker()) { hover = z; gazeHit = {kind: 'option', z}; paintLabel(`E — выбрать: ${z.label}`); }
      else paintLabel(worker() ? 'Стопка решений начальника цеха' : near ? 'Стопка решений' : 'Стопка решений — подойдите ближе');
    } else if (hit && hit.object === leverPanel.mesh && hit.uv) {
      const x = hit.uv.x * leverPanel.W, y = (1 - hit.uv.y) * leverPanel.H;
      const z = leverZones.find(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
      if (z && near) { lhover = z; gazeHit = {kind: 'lever', z}; paintLabel(`E — ${z.label}`); }
      else paintLabel(worker() ? 'Рычаги начальника цеха' : !near ? 'Рычаги — подойдите ближе' : mayor() ? 'Рычаги мэра: док, медики, цех челноков, школа, торговый ряд, потолок переработки, налог' : 'Рычаги: темп, переработка, заказ сырья, новая цель');
    } else if (hit && hit.object === knob) {
      gazeHit = near ? {kind: 'knob'} : null;
      paintLabel(`Рычаг масштаба стола${near ? ': E — ' + (scale === 'shop' ? 'поселение' : 'цех, 1:25') : ' — подойдите ближе'}`);
    } else if (u.kind === 'town') {
      gazeHit = near && T.can(u) ? {kind: 'town', u} : null;
      paintLabel(T.label(u, near));
    } else if (u.kind === 'pile') {
      paintLabel(`У ворот лежит ${D.dock.stock}: док вывозит ${D.dock.cap} в сутки`);
    } else if (u.kind === 'lift') {
      gazeHit = near ? {kind: 'lift', id: u.id} : null;
      paintLabel(S.liftLabel(u.id, near));
    } else if (u.kind === 'mayor') {
      paintLabel('Мэр поселения · цель цеху прислал он, ему её прислал губернатор из столицы');
    } else if (u.kind === 'docker') {
      paintLabel(`Докер · ${u.crew ? 'вторая' : 'первая'} бригада дока · грузовой корабль: ${shipText()}`);
    } else if (u.kind === 'cart') {
      gazeHit = near && !TR.seat.cart ? {kind: 'cart', id: u.id} : null;
      paintLabel(TR.label(u, near));
    } else if (u.kind === 'cartdash' || u.kind === 'board' || u.kind === 'transit') {
      paintLabel(TR.label(u, near));
    } else if (u.kind === 'dockpile') {
      paintLabel(`У трапа ${S.dock.arrived}: бригады грузят грузовой корабль, вылет в 06:00`);
    } else if (u.kind === 'clock') {
      gazeHit = near && worker() ? {kind: 'clock'} : null;
      paintLabel(!worker() ? 'Проходная: считыватель пропусков рабочих' : !near ? 'Считыватель — подойдите ближе' : works.H.clocked ? 'Проходная: E — закрыть смену' : 'Проходная: E — отметиться, открыть смену');
    } else if (['wp', 'store', 'rack', 'fork', 'truck', 'tug'].includes(u.kind)) {
      gazeHit = near && u.kind === 'wp' ? {kind: 'wp', u} : null;
      paintLabel(works.label(u, near));
    } else if (['jpanel', 'portscreen', 'info'].includes(u.kind)) {
      gazeHit = near && u.kind !== 'info' ? {kind: 'journey', u} : null;
      paintLabel(J.label(u, near, P));
    } else if (HM.owns(u)) {
      gazeHit = near && HM.can(u) ? {kind: 'homes', u} : null;
      paintLabel(HM.label(u, near));
    } else if (u.id) {
      const p = shop.s.people.find(q => q.id === u.id);
      if (u.kind === 'fig') {
        const can = near && boss();
        gazeHit = can ? {kind: 'fig', id: p.id, m: hit.object} : null;
        paintLabel(`${p.name} · смена ${p.shift}${p.planShift ? ' → ' + p.planShift : ''} · ${where(p)}${!boss() ? ' · смены ставит начальник цеха' : near ? ' · E — взять фигурку' : ''}`);
      } else if (u.kind === 'dfig') {
        const seat = district.seat(p.id), can = near && mayor() && seat === 'bench';
        gazeHit = can ? {kind: 'dfig', id: p.id, m: hit.object} : null;
        paintLabel(`${p.name} · ${seatName[seat]}${!mayor() ? ' · назначает мэр' : can ? ' · E — взять фигурку' : ''}`);
      } else {
        // on the floor, next to the person: what the post can do only with its body here
        let act = '';
        const atWork = near && p.state === 'staff' && p.duty;
        if (atWork && boss() && !p.known && p.bench >= 0) { gazeHit = {kind: 'watch', id: p.id}; act = ' · E — постоять рядом, посмотреть на руки'; }
        else if (atWork && boss() && p.fatigue > 0.5) { gazeHit = {kind: 'home', id: p.id}; act = ' · E — отпустить домой до завтра'; }
        else if (near && mayor() && p.state === 'manager') { gazeHit = {kind: 'report', id: p.id}; act = ' · E — спросить, как дела в цеху'; }
        paintLabel(`${p.name} · ${where(p)} · усталость ${pct(p.fatigue)} · недовольство ${pct(p.mood)} · мотивация ${pct(p.drive)} · ${starText(p)}${act}`);
      }
    } else paintLabel('');
    if ((lhover && lhover.label) !== (leverHover && leverHover.label)) { leverHover = lhover; dirty.lever = true; }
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
      if (proj.phase !== 'live') return;
      stopWalk();
      const z = proj.hover;
      if (!z) return;
      if (z.tab) { proj.view = z.tab; proj.hover = null; dirty.proj = true; }
      else if (z.close) { if (z.close === 'passport') mp.place = null; else mp.open = null; dirty.proj = true; }
      else if (z.open) { mp.open = mp.open === z.open ? null : z.open; dirty.proj = true; }
      else if (z.preset != null) flyTo(presets()[z.preset], 0.6);
      else if (z.lens) { mp.lens = z.lens; mp.open = null; dirty.proj = true; }
      else if (z.look) { mp.place = z.look; mp.open = null; flyToPlace(z.look); dirty.proj = true; }   // a card or a pin: the map flies to the place and its passport opens
      else if (z.place) { mp.place = z.place; mp.open = null; dirty.proj = true; }
      else if (z.map) { mp.open = null; mp.place = null; dirty.proj = true; }                            // the empty map closes the windows
      else if (z.win) { /* the body of a window: nothing falls through it */ }
      else if (z.appoint) { district.appoint(z.appoint); layoutDistrict(); dirty.proj = dirty.card = true; }
      else if (z.card) decide(z.card, z.key, z.label);
      else if (z.person) { shop.plan(z.person, z.shift); say(z.label + '.'); layoutFigures(); paintRing(); dirty.proj = true; }
      else if (z.lever || z.ask) pull(z);
      else if (z.econ) econUse(z);
      dirty.proj = true;   // whatever E did shows at once, not at the next slow repaint
      return;
    }
    if (held) { dropFigure(heldSector()); return; }
    if (TR.seat.cart) { const t = TR.leave(P); if (t) say(t); return; }
    if (P.seat) { stand(); moveBody(0); return; }
    if (!gazeHit) return;
    if (gazeHit.kind === 'cart') { const t = TR.enter(gazeHit.id, P); if (t) say(t); return; }
    if (gazeHit.kind === 'option') decide(gazeHit.z.card, gazeHit.z.key, gazeHit.z.label);
    else if (gazeHit.kind === 'knob') setScale(scale === 'shop' ? 'district' : 'shop');
    else if (gazeHit.kind === 'lift') { const t = S.useLift(gazeHit.id); if (t) say(t); }
    else if (gazeHit.kind === 'fig' || gazeHit.kind === 'dfig') held = {id: gazeHit.id, m: gazeHit.m, kind: gazeHit.kind};
    else if (gazeHit.kind === 'lever') pull(gazeHit.z);
    else if (gazeHit.kind === 'wp') { const t = works.use(gazeHit.u); if (t) say(t); }
    else if (gazeHit.kind === 'clock') { const t = works.clock(); if (t) say(t); }
    else if (gazeHit.kind === 'homes') { const t = HM.use(gazeHit.u, P); if (t) say(t); }
    else if (gazeHit.kind === 'town') { const t = T.use(gazeHit.u, P); if (t) say(t); }
    else if (gazeHit.kind === 'journey') { const t = J.use(gazeHit.u, P); if (t) say(t); }
    else if (gazeHit.kind === 'watch') shop.watch(gazeHit.id);
    else if (gazeHit.kind === 'home') shop.sendHome(gazeHit.id);
    else if (gazeHit.kind === 'report') say(report(shop.s.people.find(q => q.id === gazeHit.id)), 10);
  }

  // ---------- the floor follows the model ----------
  const dirty = {card: true, proj: true, lever: true};
  function handle(e) {
    works.onEvent(e);
    if (e.type === 'made') {
      const B = BENCH[e.bench]; if (!B) return;
      const m = B.tray[B.count % 10];
      m.material = e.scrap ? M.scrap : M.module; m.visible = true; B.count++;
      return;
    }
    if (e.type === 'card') { const c = shop.s.cards.find(x => x.id === e.id); if (c && c.id !== 'goal' && boss()) say(`Новая карточка в стопке: ${c.title}.`, 8); if (boss()) decisionCame('shop', c); }
    else if (e.type === 'log') { if (!mayor()) say(e.text, 7); }   // the manager and the worker hear the shop; the mayor reads his own journal
    dirty.card = dirty.proj = dirty.lever = true;
  }
  // what reaches the mayor: the cards and the journal of the district, not the talk of the shop
  // a new card for the player's post: the bench clock waits for it, by the setting
  function decisionCame(who, c) {
    if (!c || c.state !== 'open' || frames === 0 || dMode === 'none') return;   // the cards the bench starts with hold nothing
    if (dMode === 'slow') { if (speed > 1) { speed = 1; say(`Новое решение: «${c.title}». Время стенда снова ×1 (P — настройка).`, 10); } return; }
    if (!dStop) { dStop = {who, id: c.id}; say(`Новое решение: «${c.title}». Время стенда стоит, пока оно не принято. T — пустить время, P — настройка.`, 14); }
    dirty.proj = true;
  }
  const heldOpen = () => dStop && (dStop.who === 'shop' ? shop.s.cards : D.cards).some(c => c.id === dStop.id && c.state === 'open');
  function handleDistrict(e) {
    if (mayor() || deputy()) {
      if (e.type === 'card') { const c = D.cards.find(x => x.id === e.id); if (c && c.kind !== 'gov' && c.kind !== 'chair') say(`Новая карточка в стопке: ${c.title}.`, 8); decisionCame('district', c); }
      else if (e.type === 'log') say(e.text, 7);
    }
    dirty.card = dirty.proj = dirty.lever = true;
    layoutDistrict();
  }
  let firstFloor = true;
  function updatePeople(dt) {
    const pace = Math.min(eff(), 4);
    let waitN = 0;
    for (const p of shop.s.people) {
      if (p.id === D.me) continue;   // you are not a figure: your body is the camera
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
        if ((firstFloor || eff() >= 5) && want !== 'none' && want !== 'office') { f.g.position.copy(f.path.at(-1)); f.path = []; }
        if (eff() >= 5 && want === 'none') f.path = [f.g.position.clone()];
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
      // at the platform: gets on if a car stands there with its doors open, waits for the next one if not
      if (!f.path.length && want === 'none') {
        if (eff() >= 5 || TR.board(TR.worksCar())) { scene.remove(f.g); people.delete(p.id); continue; }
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
    if (proj.on && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)) closeProjection(TR.seat.cart ? 'Руль — проекция свёрнута.' : 'Шаг — проекция свёрнута.');
    if (proj.on && proj.phase === 'live' && proj.view === 'map') {   // the map: arrows pan by a third of the view, 1–5 the scales, L the lens, Space walks the slice
      const pan = {ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[code];
      if (pan) { stopWalk(); panBy(pan[0], pan[1]); return; }
      if (/^Digit[1-5]$/.test(code)) { stopWalk(); flyTo(presets()[Number(code[5]) - 1], 0.6); return; }
      if (code === 'KeyL') { stopWalk(); cycleLens(); return; }
      if (code === 'Space') { if (mp.walk) stopWalk(); else startWalk(); return; }
    }
    if (proj.on && code !== 'KeyV') stopWalk();   // any other input stops the walk (the mouse eyes do not: they only look)
    if (code === 'KeyE') use();
    if ((code === 'KeyQ' || /^Digit[1-4]$/.test(code)) && worker() && !proj.on) { const t = works.press(code); if (t) say(t); }   // the belt: Q hangs the tool, 1–4 draw one
    if (code === 'KeyV') { if (proj.on) closeProjection('Проекция свёрнута.'); else openProjection(); }
    if (code === 'KeyT') {
      if (dStop) { dStop = null; say(`Время стенда пущено, ×${speed}. Решение ждёт в стопке.`); }
      else { speed = T_STEPS.find(v => v > speed) || T_STEPS[0]; say(`Время стенда ×${speed} (только для проверки).`); }
      dirty.proj = true;
    }
    const faster = ['Equal', 'NumpadAdd', 'BracketRight'].includes(code), slower = ['Minus', 'NumpadSubtract', 'BracketLeft'].includes(code);
    if (faster || slower) setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + (faster ? 1 : -1)))]);
    if (code === 'KeyP') { dMode = DECIDE[(DECIDE.indexOf(dMode) + 1) % DECIDE.length]; if (dMode !== 'stop') dStop = null; say(`Настройка стенда: ${DECIDE_NAME[dMode]}.`, 8); dirty.proj = true; }
  }
  // a new speed of the bench clock; a decision that held the clock lets it go, as T does
  function setSpeed(v) {
    if (!SPEEDS.includes(v)) return false;
    const held = !!dStop; dStop = null; speed = v;
    say(`Время стенда ×${speed}${held ? '. Решение ждёт в стопке' : ''} · + и − меняют скорость.`);
    dirty.proj = true;
    return true;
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
  let last = null, tCard = -1e9, tBoard = -1e9, tProj = -1e9, tRing = -1e9, tLever = -1e9;
  function frame(now) {
    tNow = now;
    const dt = last === null ? 0 : Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;   // a clock that steps back moves nothing
    district.advance(dt * eff() / HOUR_S);
    for (const e of shop.drain()) { handle(e); if (story) story.event('shop', e); }
    for (const e of district.drain()) { handleDistrict(e); if (story) story.event('district', e); }
    if (dStop && !heldOpen()) { dStop = null; say('Решение принято: время стенда снова идёт.', 5); dirty.proj = true; }
    frames++;
    const pace = Math.min(eff(), 4), snap = eff() >= 5;
    S.tick({dt, now, hour: shop.s.t % 24, pace, snap, P, crew: D.dock.crew});
    works.tick({dt, pace, snap});
    for (const t of works.notes.splice(0)) say(t, 8);
    J.tick({dt, pace, now});
    HM.tick({dt, now, P, pace, snap, hour: ((shop.s.t % 24) + 24) % 24});
    T.tick({dt, pace, snap, now, P});
    TR.tick({dt, pace, now, P, obstacles: obstacles()});
    moveBody(dt);
    updatePeople(dt);
    for (const p of [...Object.values(sectorLabels), ...Object.values(dLabels), ...Object.values(dNodeLabels)]) p.mesh.quaternion.copy(camera.quaternion);
    if (scale === 'district') {   // the trucks, the loader and you, where they are in the settlement
      dCarts.forEach((m, i) => { const c = works.vehicles[i].g, [x, z] = onPlan(c.position.x, c.position.z); m.position.set(x, 0.01, z); m.visible = c.visible; });
      const [x, z] = onPlan(P.pos.x, P.pos.z); dYou.position.set(x, 0.012 + P.pos.y * PLAN.ky, z);
    }
    gaze();
    works.hold(gazeHit && gazeHit.kind === 'wp' ? gazeHit.u : null, keys.has('KeyE') && !proj.on, dt);
    if (dirty.card || now - tCard > 1000) { paintCard(); dirty.card = false; tCard = now; }
    if (dirty.lever || now - tLever > 1000) { paintLevers(); dirty.lever = false; tLever = now; }
    if (now - tBoard > 500) { if (story) story.tick(storyFacts()); paintBoard(); paintVisor(); paintNodes(); paintQuest(); tBoard = now; }
    if (kitWant && !kit.position.equals(kitWant) && !inOffice(P.pos) && !inTower(P.pos)) kit.position.copy(kitWant);   // the desk moves only unseen
    if (now - tRing > 700) { layoutFigures(); paintRing(); layoutDistrict(); if (scale === 'district') paintDistrictTable(); tRing = now; }
    stepProjection(dt);
    if (proj.phase === 'live') {
      stepWalk(dt); stepView(dt);
      const map = proj.view === 'map';
      // a change repaints at once (a choice, the eyes on another zone, a flight of the map); otherwise what moves by itself
      // (the trams on the map, the clock and the numbers of a tab) five and two times a second; until 17.12.2026 14 and 7
      const noteNow = tNow < noteUntil ? noteText : '';
      if (noteNow !== noteShown) { noteShown = noteNow; dirty.proj = true; }   // a message at the foot of the view comes and goes at once
      if (dirty.proj || now - tProj > (map ? 200 : 500)) { paintProjection(); dirty.proj = false; tProj = now; }
      placeEyes();
    }
    if (blind()) seeOnlyVisor(); else renderer.render(scene, camera);
  }
  // While the map or the shut lids cover the whole view, the world behind them is not drawn: only the visor is. On Миша's
  // integrated Radeon the world took 35–60 ms a frame behind an opaque veil (17.12.2026). The world goes on: only its picture waits.
  const blind = () => (veil.visible && veil.material.opacity >= 1) || proj.lid >= 1;
  const hidden = [];
  function seeOnlyVisor() {
    for (const o of scene.children) if (o !== camera && o.visible && !o.isLight) { o.visible = false; hidden.push(o); }   // the lights stay: no shader is rebuilt
    renderer.render(scene, camera);
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  }

  // Bench only: which chair you hold. Who gets it in the game (a grade or a post) is not decided.
  // The mayor starts in his office in the town hall, the lift waits at his floor; the shop manager, in the office over the shop.
  function seat() {
    kit.position.copy(mayor() ? KO : new THREE.Vector3());
    mayorFig.g.visible = !mayor(); idle[0].visible = mayor(); idle[1].visible = !mayor();
    if (worker()) { P.pos.set(6.9, 0, 24); P.yaw = -0.41; P.pitch = 0; return; }   // off the tram, at the platform of the works gate
    if (!mayor()) return;
    P.pos.set(START.x, OF.y, START.z).add(KO);
    S.setLift(S.L.top);
    setScale('district');
  }
  function setPost(post, o) {
    if (!district.setPost(post, o)) return false;
    seat(); moveBody(0);
    dirty.card = dirty.proj = dirty.lever = true;
    return true;
  }
  // Bench only (?place=NAME), for checks and pictures: where the body starts. Not a way to travel.
  const PLACES = {floor: [0, 0, 9, 0], store: [5.2, 0, -3.6, 0.75], plaza: [0, 0, 27, 0], gate: [-3, 0, 16, -0.3], dock: [30, 0, 118, -1.2], town: [127, 0, 14, Math.PI], pad: [127, 0, 15.5, Math.PI], school: [84, 0, 30, Math.PI], market: [167, 0, 36, Math.PI]};
  function goPlace(name) {
    const a = PLACES[name], p = a ? {x: a[0], y: a[1], z: a[2], yaw: a[3]} : HM.place(name) || T.place(name) || J.place(name) || TR.place(name);
    if (!p) return false;
    TR.release(P); stand();
    P.pos.set(p.x, p.y, p.z); P.yaw = p.yaw; P.pitch = 0; P.vy = 0; P.car = null;
    for (const c of CARS) { c.sync(); if (c.inside(p.x - c.pos.x, p.y - c.pos.y, p.z - c.pos.z)) { P.car = c; P.local.copy(P.pos).sub(c.pos); } }
    moveBody(0);
    return true;
  }

  // ---------- the story of the bench (?story=1 or the menu, `story.mjs`) ----------
  // The body is the same all along: a new post changes the plan, not the place (WORLD-2). The office furniture of the bench
  // is one set (the desk, the lectern, the console): it moves to the office of the new post only while the eyes are in
  // neither office, so nobody sees it go (a seam of the bench: one desk for two offices).
  const inOffice = v => v.y > OF.y - 0.6 && v.y < OF.top && v.x > OF.x1 && v.x < OF.x2 && v.z > OF.z1 && v.z < OF.z2;
  const inTower = v => v.y > S.OFF.y - 1 && v.x > S.B.hall.x1 && v.x < S.B.hall.x2 && v.z > S.B.hall.z1 && v.z < S.B.hall.z2;
  const inBox = (v, b, m = 0, top = 16) => v.y < top && v.x > b.x1 - m && v.x < b.x2 + m && v.z > b.z1 - m && v.z < b.z2 + m;
  function storyFacts() {
    const v = P.pos, near = (a, r) => a && Math.hypot(v.x - a.x, v.z - a.z) < r;
    return {t: shop.s.t, clocked: works.H.everClocked, handed: works.H.total, benchBusy: !!works.wp.mod,
      tab: proj.on && proj.phase === 'live' ? proj.view : null,
      at: {office: inOffice(v), tower: inTower(v), works: inBox(v, LAND.hall), hulls: inBox(v, LAND.hulls), school: inBox(v, LAND.school, 6) || inBox(v, LAND.yard),
        market: inBox(v, LAND.market, 6) || inBox(v, LAND.row), clinic: inBox(v, S.B.clinic, 8), dock: inBox(v, S.B.dock, 0, 30),
        hub: J.tram.at === 'city' && !J.tram.run && (P.car === J.tram || near({x: v.x, z: J.STOP.city}, 400)),
        apron: J.ship.at === 'capital' && !J.ship.run && !!J.PORT && near(J.PORT, 600)},
      shopGoal: shop.s.goal, govGoal: D.goal, taken: D.works.taken, ready: D.works.ready, medics: D.clinic.medics, free: district.free()};
  }
  function promoted() {
    kitWant = mayor() ? KO.clone() : new THREE.Vector3();
    mayorFig.g.visible = !mayor(); idle[0].visible = mayor(); idle[1].visible = !mayor();
    if (mayor()) { S.setLift(S.L.top); setScale('district'); }
    if (proj.on && !tabsOf().some(t => t.k === proj.view)) proj.view = 'story';
    layoutFigures(); paintRing(); layoutDistrict();
    dirty.card = dirty.proj = dirty.lever = true;
  }
  function startStory() {
    if (story) return false;
      if (!worker()) { if (!district.setPost('worker', {boss: Q.get('boss') || 'push'})) return false; seat(); moveBody(0); }
    story = createStory({say: t => say(t, 12), promote: post => { const why = district.promote(post); if (!why) promoted(); return why; }});
    // the settlement is closed: the tram out and the ship from the hub go only with the pass
    J.setGate(c => story && !story.pass && ((c === J.tram && J.tram.at === 'town') || (c === J.ship && J.ship.at === 'city'))
      ? 'Пропуск выдаёт мэрия: его дают мэру, когда губернатор зовёт его в столицу' : '');
    kitWant = kit.position.clone();
    dirty.proj = true;
    return true;
  }
  function paintQuest() {
    if (!story) return;
    const v = story.view(storyFacts());
    quest.paint((g, W, H) => {
      g.fillStyle = 'rgba(8,18,24,0.62)'; g.fillRect(0, 0, W, H);
      g.fillStyle = v.end ? INK.ok : INK.attention; g.fillRect(0, 0, 8, H);
      const head = `СЮЖЕТ · ${['I', 'II', 'III', 'IV', 'V'][v.n - 1]} из ${v.of} · ${v.title.toUpperCase()} · ${v.sub}`;
      text(g, head, 24, H * 0.32, fit(head, W * 0.9, 30), INK.calm, {weight: 600});
      const line = v.line + (v.hint ? ' — ' + v.hint : '');
      text(g, line, 24, H * 0.78, fit(line, W - 48, 38), v.end ? INK.ok : INK.text, {weight: 600});
    });
  }
  // the tab СЮЖЕТ of the strategic view: the five acts, the steps of this one, what was said
  function paintStoryView(g, W) {
    const v = story.view(storyFacts());
    wins(g, [[16, 90, 646, 768], [686, 90, 898, 768]], 50);
    text(g, 'ПРОПУСК · от станка до столицы', 30, 128, 30, INK.text, {weight: 600});
    let y = 160;
    y = wrap(g, PREMISE, 30, y, 600, 28, 21, INK.dim) + 14;
    v.acts.forEach((a, i) => {
      const c = a.state === 'done' ? INK.ok : a.state === 'now' ? INK.attention : INK.dim;
      text(g, `${['I', 'II', 'III', 'IV', 'V'][i]}. ${a.title}`, 30, y + 30, 26, c, {weight: 600});
      text(g, a.state === 'done' ? 'пройдено' : a.state === 'now' ? 'сейчас' : a.sub, 330, y + 30, 19, c);
      y += 46;
    });
    text(g, v.pass ? 'Пропуск на выезд: выписан' : 'Пропуск на выезд: нет', 30, y + 34, 22, v.pass ? INK.ok : INK.attention, {weight: 600});
    text(g, `${v.title.toUpperCase()} · ${v.sub}`, 700, 128, 26, INK.attention, {weight: 600});
    let yy = wrap(g, story.act().intro, 700, 160, 860, 26, 20, INK.dim) - 10;
    for (const st of v.steps) {
      text(g, st.done ? '✓' : '○', 700, yy + 30, 26, st.done ? INK.ok : INK.dim, {weight: 700});
      yy = wrap(g, st.text, 740, yy + 30, 820, 28, 22, st.done ? INK.dim : INK.text) + 8;
    }
    if (v.hint) { text(g, 'ПОДСКАЗКА', 700, yy + 26, 17, INK.dim, {weight: 600}); yy = wrap(g, v.hint, 700, yy + 54, 860, 26, 21, INK.calm) + 6; }
    text(g, 'СКАЗАНО', 700, yy + 34, 17, INK.dim, {weight: 600});
    yy += 62;
    for (const t of story.s.log.slice(-5)) { if (yy > 820) break; yy = wrap(g, t, 700, yy, 860, 24, 18, INK.dim) + 6; }
  }

  // ---------- the menu of the debug (bench only, Миша 16.12.2026: «меню вызывать какие-то ивенты для дебага») ----------
  // Outside the game, like the system menu (EX-1) and the bench clock: each line opens a door the day itself uses (the
  // truck, the train, the fleet, an injury) now instead of at its hour, or moves the bench clock on. The places are the
  // ones of ?place=, a jump of the bench, not a way to travel. Nothing appears outside the books: the truck is paid from
  // the fund, the metal is the train's, the fleet pays for what it takes.
  function debugMenu() {
    const nextMorning = () => { const h = shop.s.t % 24; return (h < 6 ? 6 - h : 30 - h); };
    const jump = h => { if (h > 0.01) district.advance(h); say(`Отладка: время стенда +${Math.round(h * 10) / 10} ч, день ${shop.day()}, ${shop.clock()}.`, 8); return ''; };
    const need = () => story ? '' : 'сюжет не начат';
    const A = [
      ['Время', 'h1', '+1 час', () => jump(1)],
      ['Время', 'h6', '+6 часов', () => jump(6)],
      ['Время', 'morning', 'до 06:00 следующего утра', () => jump(nextMorning())],
      ['Время', 'x1', 'скорость ×1', () => (setSpeed(1), '')],
      ['Время', 'x20', 'скорость ×20', () => (setSpeed(20), '')],
      ['Время', 'x60', 'скорость ×60', () => (setSpeed(60), '')],
      ['События', 'truck', 'машина с сырьём к цеху', () => shop.debug.truck()],
      ['События', 'injury', 'травма у станка', () => shop.debug.injure()],
      ['События', 'train', 'поезд с металлом к цеху корпусов', () => district.debug.train()],
      ['События', 'fleet', 'флот забирает готовый челнок', () => district.debug.fleet()],
      ['Сюжет', 'story', 'начать сюжет «Пропуск»', () => story ? 'сюжет уже идёт' : startStory() ? '' : 'сюжет начинается только с начала стенда: должность уже выбрана'],
      ['Сюжет', 'step', 'отметить текущий шаг', () => need() || (story.skipStep(storyFacts()), '')],
      ['Сюжет', 'act', 'пройти акт (повышение)', () => need() || (story.skipAct(storyFacts()), story.s.wait)],
      ['Сюжет', 'pass', 'выдать пропуск на выезд', () => need() || (story.s.pass ? 'пропуск уже есть' : (story.s.pass = true, say('Отладка: пропуск выдан.', 8), ''))],
      ...[['floor', 'цех'], ['store', 'склад цеха'], ['plaza', 'площадь у цеха'], ['gate', 'проходная'], ['dock', 'док'], ['town', 'городок'], ['pad', 'площадка челноков'],
        ['school', 'учебный центр'], ['market', 'торговый ряд'], ['hulls', 'цех корпусов'], ['stop', 'остановка трамвая'], ['city', 'пересадочный узел'], ['port', 'космопорт столицы']]
        .map(([n, t]) => ['Места', 'go:' + n, t, () => goPlace(n) ? '' : 'нет такого места']),
    ].map(([g, id, t, run]) => ({g, id, t, run}));
    return {
      list: () => A.map(({g, id, t}) => ({g, id, t})),
      run(id) {
        const a = A.find(x => x.id === id);
        if (!a) return 'нет такого действия';
        const why = a.run() || '';
        dirty.proj = dirty.card = dirty.lever = true;
        if (why) say('Отладка: ' + why, 6);
        return why;
      },
    };
  }

  resize();
  moveBody(0);
  ui.cross(true);
  layoutFigures(); paintRing(); layoutDistrict(); paintCard(); paintLevers(); paintBoard(); paintVisor(); paintNodes();
  seat(); moveBody(0);
  if (Q.get('story') === '1') startStory();
  if (Q.get('place')) goPlace(Q.get('place'));
  const api = {shop, district, S, works, J, H: HM, T, TR, kit, KO, mayorFig, P, camera, proj, figs, dfigs, people, crates, knob, reader, BENCH, TB, LEC, LEV, START, OF, MGR, keys, cardPanel, cardZones: () => cardZones,
    leverPanel, leverZones: () => leverZones, pull, goPlace, solids, floors,
    key, look, use, wheel, openProjection, closeProjection, say, setPost, setScale, frame, setSpeed, startStory, storyFacts, debug: debugMenu(),
    get story() { return story; }, quest,
    visor: {veil, sv, eye: eyeDot, lens, note, label, lids, hand, glint}, map: mp, mapNumbers: () => mapShown, mapMarks: () => mapMarks, mapState, presets, covered: () => covered,
    get scale() { return scale; },
    get speed() { return speed; }, set speed(x) { speed = x; },
    get waiting() { return dStop; }, get decide() { return dMode; }, set decide(x) { if (DECIDE.includes(x)) { dMode = x; if (x !== 'stop') dStop = null; } },
    get held() { return held; }, get gazeHit() { return gazeHit; }, get label() { return labelText; }, get note() { return noteText; },
    sectorAt, place, zones: () => proj.zones,
    stats: () => ({solids: solids.length, blockers: blockers.length, figs: figs.size, people: people.size})};
  return {api, frame, resize};
}
