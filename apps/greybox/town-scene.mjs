// The town the mayor keeps going, in the world (Misha's slice, a proposal): three greybox buildings in the free land
// east of the plaza, on the manager bench. The numbers are `district-model.mjs`'s (the shuttle works, the school,
// the market); the scene files only draw them and read them out on the boards.
// - «Цех челноков» with its hall, its slip, its pad, its crews and the hauler of modules is `shuttle-scene.mjs`; it is built from here
//   and its things are part of this file's answer, so the bench sees one town.
// - «Учебный центр»: a building you walk into. A lobby along the north wall (a desk, the board «Расписание»), a
//   classroom to the west (a board, twelve desks) and a training workshop to the east (four practice benches with a
//   mock of the module СМ-4, and one module laid open part by part, each part with its real name and its step of the
//   work, from `SPEC` of `works-scene.mjs`). The teachers come in at the start of the working hours and stand at
//   the board, in the workshop and in the lobby; the students are real people of the model (those hired and not yet
//   started, and the newcomers off shift whose strength is not yet known), six to a teacher.
// - «Торговый ряд»: the stalls stand outside, one for each trader. Inside is a self-service canteen (a serving line of
//   machines, four tables with benches, the menu board) and the shelves of a small shop. The visitors are real people
//   of the shop off duty, the most discontented first. The worker on the bench may buy a meal (`buyMeal` of the model).
// Each building has a sign on its wall and a board with the live numbers: staff, today's work.
// What the files share (the plan of the land `LAND`, the paints, the small builders) is `town-kit.mjs`.
//
// What the eyes and the hands do here, for the bench (`manager-scene.mjs`): everything in `pick` has
// `userData.kind === 'town'`; `label(u, near)` is the line the visor reads; `can(u)` says whether E does something
// with the thing within reach, and `use(u, P)` does it and may return a line to say; `place(name)` gives a start
// for `?place=NAME` (bench only). A seat is a pose of the body: `use` sets `P.seat`.
//
// Greybox simplifications, marked: beyond the doorway of a building nobody is drawn (a person comes out of the door and
// goes back into it); the people inside walk the nets of their building and do not meet each other; the machines of
// the canteen have no staff because the model has none; the rooms are lit by lamp strips and one point light each.
import { WAGE_TOWN, WORK_FROM, WORK_TO, MEAL_PRICE, MEAL_REST, MEAL_GAP_H } from './district-model.mjs';
import { dayOf, clockOf, windowsOf } from './manager-model.mjs';
import { SPEC } from './works-scene.mjs';
import { LAND, townKit } from './town-kit.mjs';
import { buildShuttleWorks } from './shuttle-scene.mjs';
import { buildHullShop } from './hulls-scene.mjs';
export { LAND };

const PER_TEACHER = 6, CLASS_N = 6, GUESTS_PER_STALL = 4;   // students to a teacher, how many sit in the classroom, visitors to a stall
const SCHOOL_DOOR = [82, 86], MARKET_DOOR = [165.8, 168.2], DOOR_H = 3.2;
const SKIN = 0.12, WALL_T = 0.18, CEIL = 4.2;                // the outer skin of the wall, the inner layer, the height of the ceiling
const LAMP_ON = 0xfff3dc, LAMP_OFF = 0x3a3a38, DIM = 0.42;   // the lamp strips; how dark the rooms are with nobody to work in them
const hm = h => String(Math.floor(h) % 24).padStart(2, '0') + ':00';
const kg = g => (g / 1000).toFixed(1).replace('.', ',');
const pct = x => Math.round(x * 100);

export function buildTown({THREE, scene, solids, floors, blockers, S, panel, text, INK, district, shop, camera}) {
  const K = S.kit, D = district.d;
  const {ob, deco, wall, sign, plate, OUT, NIGHT} = K;
  const pick = [];
  const TK = townKit({THREE, scene, S, pick, text, INK});
  const {M, put, box, seen, tag, crowd, walkCrowd, paintBoard, nav, walker, send, idle, stepWalker, retag} = TK;
  const ctx = {THREE, scene, solids, floors, blockers, S, panel, text, INK, district, shop, camera, TK, pick};
  const SW = buildShuttleWorks(ctx);   // the shuttle works: the hall, the pad, the crews, the hauler
  const HS = buildHullShop(ctx);       // the hull shop: the hall, the yard of metal, the rail, the transporter

  const hourNow = () => ((shop.s.t % 24) + 24) % 24;
  const isWork = h => h >= WORK_FROM && h < WORK_TO;
  const boycottNow = () => !!D.market.boycott && dayOf(shop.s.t) < D.market.boycott;
  const personOf = id => shop.s.people.find(p => p.id === id);
  const shiftText = p => { const w = windowsOf(shop.s.over)[p.shift]; return w ? `смена ${p.shift} ${hm(w[0])}–${hm(w[1])}` : `смена ${p.shift}`; };

  // ---------- paints and lamps inside one building: all lit with people at work, dim and dark with nobody ----------
  function interior() {
    const list = [], lamp = new THREE.MeshBasicMaterial({color: LAMP_ON}), light = new THREE.PointLight(0xffe2c0, 0, 26, 1.3);
    const I = {lamp, light, on: null, mat: c => { const m = K.lam(c); list.push(m); return m; },
      set(on) {
        if (on === I.on) return;
        I.on = on;
        for (const m of list) m.color.copy(m.userData.base).multiplyScalar(on ? 1 : DIM);
        lamp.color.setHex(on ? LAMP_ON : LAMP_OFF); light.intensity = on ? 11 : 0;
      }};
    scene.add(light);
    return I;
  }
  // a building you walk into: an outer skin in an outside paint, an inner layer in an inside paint, the doorway of the
  // north wall without a leaf, a ceiling and a roof; both layers are solid, so the body meets a wall where it sees one
  function shell(B, door, skin, wallPaint, ceilPaint) {
    const top = B.h - 0.3, t = SKIN, c = SKIN + WALL_T;
    K.wallRun('x', B.z1, B.z1 + t, B.x1, B.x2, 0, top, skin, [door], DOOR_H);
    K.wallRun('x', B.z2 - t, B.z2, B.x1, B.x2, 0, top, skin);
    ob(B.x1, 0, B.z1 + c, B.x1 + t, top, B.z2 - c, skin); ob(B.x2 - t, 0, B.z1 + c, B.x2, top, B.z2 - c, skin);
    K.wallRun('x', B.z1 + t, B.z1 + c, B.x1, B.x2, 0, CEIL, wallPaint, [door], DOOR_H);
    K.wallRun('x', B.z2 - c, B.z2 - t, B.x1, B.x2, 0, CEIL, wallPaint);
    ob(B.x1 + t, 0, B.z1 + c, B.x1 + c, CEIL, B.z2 - c, wallPaint); ob(B.x2 - c, 0, B.z1 + c, B.x2 - t, CEIL, B.z2 - c, wallPaint);
    deco(B.x1 + t, CEIL, B.z1 + t, B.x2 - t, CEIL + 0.2, B.z2 - t, ceilPaint);
    ob(B.x1, top, B.z1, B.x2, B.h, B.z2, skin, {solid: false});
    // the frame of the doorway and the lamp over it, on the outside
    deco(door[0] - 0.2, 0, B.z1 - 0.14, door[0], DOOR_H + 0.3, B.z1, OUT.wallDark); deco(door[1], 0, B.z1 - 0.14, door[1] + 0.2, DOOR_H + 0.3, B.z1, OUT.wallDark);
    deco(door[0] - 0.2, DOOR_H, B.z1 - 0.14, door[1] + 0.2, DOOR_H + 0.3, B.z1, OUT.wallDark);
    deco(door[0] - 0.4, DOOR_H + 0.4, B.z1 - 0.2, door[1] + 0.4, DOOR_H + 0.6, B.z1, NIGHT.lamp);
  }
  const mk = (x, y, z, w, h, d, mat, data) => { const m = put(scene, x, y, z, w, h, d, mat, data); pick.push(m); return m; };
  const many = (list, mat, data, colors) => { const m = K.many(list, mat, colors); if (data) { m.userData = {kind: 'town', ...data}; pick.push(m); } return m; };
  const lampStrip = (x, z, len = 2.4) => [x - len / 2, CEIL - 0.06, z - 0.1, x + len / 2, CEIL, z + 0.1];
  const link = (E, ...ids) => { for (let i = 0; i + 1 < ids.length; i++) E.push([ids[i], ids[i + 1]]); };

  // ---------- people: teachers inside the school, traders at the stalls ----------
  const row = Array.from({length: 3}, (_, i) => ({x1: LAND.row.x1 + i * 7.4, x2: LAND.row.x1 + i * 7.4 + 6.4, z: 50.5}));
  const traders = crowd(M.vest[2], 3, {x: 167, z: LAND.market.z1 - 1.2}, row.map(r => ({x: (r.x1 + r.x2) / 2, z: r.z + 1.7})), () => D.market.stalls, 'trader');

  // ======================================================================================================
  // the training centre
  // ======================================================================================================
  const Sc = LAND.school, Y = LAND.yard;
  const SI = {x1: Sc.x1 + SKIN + WALL_T, x2: Sc.x2 - SKIN - WALL_T, z1: Sc.z1 + SKIN + WALL_T, z2: Sc.z2 - SKIN - WALL_T};   // the inside of the walls
  const PART_Z = 58, CLS_X = 84;                                                                                            // the wall between the lobby and the rooms; the wall between the two rooms
  const IS = interior(), sm = IS.mat;
  const sWall = sm(0xcfc9ba), sCeil = sm(0xe2ddd0), sFloorL = sm(0x8a847c), sFloorC = sm(0xa0957b), sFloorW = sm(0x70767d);
  const sWood = sm(0x8a6a45), sSteel = sm(0x39424c), sSeat = sm(0x3c6f8f), sBench = sm(0x59626b), sAlu = sm(0xb4bcc4), sYellow = sm(0xe6c440), sAccent = sm(0xe0783a);
  shell(Sc, SCHOOL_DOOR, M.school, sWall, sCeil);
  deco(Sc.x1 - 0.3, Sc.h, Sc.z1 - 0.3, Sc.x2 + 0.3, Sc.h + 0.7, Sc.z2 + 0.3, OUT.wallDark);
  for (const x of [75, 79, 89, 93]) deco(x - 1, 2, Sc.z1 - 0.1, x + 1, 4.6, Sc.z1, NIGHT.cool);   // the windows of the classes, lit by night
  deco(Y.x1, -0.06, Y.z1, Y.x2, -0.01, Y.z2, M.pad);
  sign('УЧЕБНЫЙ ЦЕНТР', 16, 2.2, 84, 7.2, Sc.z1 - 0.12, 'n');
  const schoolBoard = plate(10, 3.2, 250, 90.6, 2.6, Sc.z1 - 0.12, 'n');
  ob(76.4, 0, 41, 92.6, 1.0, 41.6, M.frame);                                                  // a low bench for the lesson, along the road
  // the floors, the walls between the rooms
  deco(SI.x1, -0.02, SI.z1, SI.x2, 0.03, PART_Z - 0.1, sFloorL); deco(SI.x1, -0.02, PART_Z + 0.1, CLS_X - 0.1, 0.03, SI.z2, sFloorC); deco(CLS_X + 0.1, -0.02, PART_Z + 0.1, SI.x2, 0.03, SI.z2, sFloorW);
  const CLS_DOOR = [77.4, 79.4], WRK_DOOR = [89.0, 91.2];
  K.wallRun('x', PART_Z - 0.1, PART_Z + 0.1, SI.x1, SI.x2, 0, CEIL, sWall, [CLS_DOOR, WRK_DOOR], 2.4);
  ob(CLS_X - 0.1, 0, PART_Z + 0.1, CLS_X + 0.1, CEIL, SI.z2, sWall);
  sign('КЛАСС', 4, 0.9, 78.4, 3.05, PART_Z - 0.12, 'n'); sign('МАСТЕРСКАЯ', 6, 0.9, 90.1, 3.05, PART_Z - 0.12, 'n');

  // the net the people of the school walk (ids are the places; `c` a seat of the classroom, `p` a place at a bench)
  const SN = {}, SE = [];
  const sNode = (id, x, z, o = {}) => { SN[id] = {x, z, ...o}; return id; };
  sNode('out', 84, Sc.z1 - 0.6, {out: true}); sNode('d1', 84, Sc.z1 + 1.3); sNode('lob', 84, 56.2);
  sNode('cs0', 78.4, 56.8); sNode('cs1', 78.4, 58.9); sNode('wk0', 90.1, 56.8); sNode('wk1', 90.1, 59.0);
  sNode('tL', 76.7, 53.4, {yaw: 0, hands: 0.5});                                              // the third teacher behind the desk of the lobby
  link(SE, 'out', 'd1', 'lob'); link(SE, 'lob', 'cs0', 'cs1'); link(SE, 'lob', 'wk0', 'wk1'); link(SE, 'd1', 'tL');
  // the classroom: three rows of four desks, the aisle in the middle under the doorway; the board is on the south wall
  const XS = [74.6, 76.4, 80.4, 82.2], ZR = [61.0, 63.6, 66.2], AISLE = 78.4;
  const classSeats = [], deskRects = [], deskBoxes = [], chairBoxes = [];
  ZR.forEach((zr, r) => {
    sNode(`a${r}`, AISLE, zr - 1.64);
    XS.forEach((cx, c) => {
      sNode(`k${r}${c}`, cx, zr - 1.64); sNode(`c${r}${c}`, cx, zr - 0.8, {sit: true, yaw: 0, hands: 0.9, pyaw: Math.PI, up: `k${r}${c}`, what: 'Парта'});
      SE.push([`k${r}${c}`, `c${r}${c}`]);
      deskBoxes.push([cx - 0.75, 0.72, zr - 0.3, cx + 0.75, 0.78, zr + 0.3], [cx - 0.72, 0, zr - 0.27, cx - 0.66, 0.72, zr + 0.27], [cx + 0.66, 0, zr - 0.27, cx + 0.72, 0.72, zr + 0.27]);
      chairBoxes.push([cx - 0.25, 0.48, zr - 1.08, cx + 0.25, 0.95, zr - 1.03]);
      for (const [dx, dz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) chairBoxes.push([cx + dx - 0.02, 0, zr - 0.8 + dz - 0.02, cx + dx + 0.02, 0.44, zr - 0.8 + dz + 0.02]);
      wall(cx - 0.75, 0, zr - 0.3, cx + 0.75, 0.78, zr + 0.3);
      deskRects.push([cx, zr]);
    });
    link(SE, `a${r}`, `k${r}1`, `k${r}0`); link(SE, `a${r}`, `k${r}2`, `k${r}3`);
    if (r) link(SE, `a${r - 1}`, `a${r}`);
  });
  link(SE, 'cs1', 'a0');
  sNode('aT', AISLE, 68.4); sNode('t1', 79.9, 69.4, {yaw: Math.PI, hands: 0.6}); link(SE, 'a2', 'aT', 't1');
  for (const r of [2, 1, 0]) for (const c of [1, 2, 0, 3]) classSeats.push(`c${r}${c}`);   // the front rows fill first, the inner places first
  // the workshop: four benches, the module СМ-4 laid open on a stand by the south wall
  const BENCH = [[87.0, 62.5], [93.2, 62.5], [87.0, 66.0], [93.2, 66.0]], AIS_W = 90.1;
  sNode('w0', AIS_W, 60.2); sNode('wm', AIS_W, 63.7); sNode('ws', AIS_W, 68.4); sNode('t2', 92.6, 68.4, {yaw: -0.95, hands: 0.5});
  link(SE, 'wk1', 'w0', 'wm', 'ws', 't2');
  const benchSpots = [[], [], [], []];
  BENCH.forEach(([bx, bz], b) => {
    const north = b < 2, zc = north ? 60.2 : 63.7, zs = north ? 61.2 : 64.8, join = north ? 'w0' : 'wm', dir = bx < AIS_W ? 1 : -1;
    let prev = join;
    for (let s = 0; s < 3; s++) {
      const x = bx + dir * (0.8 - s * 0.8);
      sNode(`m${b}${s}`, x, zc); sNode(`p${b}${s}`, x, zs, {yaw: 0, hands: 1.0});
      link(SE, prev, `m${b}${s}`); SE.push([`m${b}${s}`, `p${b}${s}`]); prev = `m${b}${s}`;
      benchSpots[b].push(`p${b}${s}`);
    }
  });
  const shopSpots = [0, 1, 2].flatMap(s => [0, 1, 2, 3].map(b => benchSpots[b][s]));   // one to each bench first
  const schoolNav = nav(SN, SE);
  const teacherNodes = ['t1', 't2', 'tL'];

  // the furniture (one instanced mesh to a paint)
  const lobbyDesk = [74.0, 0, 54.2, 79.5, 0.95, 55.0];
  wall(...lobbyDesk);
  const wood = many([lobbyDesk, ...deskBoxes], sWood, {what: 'furn', where: 'school'});
  many(chairBoxes, sSteel);   // (not tagged: the eyes look through the back of a chair at its seat)
  const benchBoxes = BENCH.map(([bx, bz]) => [bx - 1.2, 0, bz - 0.45, bx + 1.2, 0.9, bz + 0.45]);
  benchBoxes.forEach(b => wall(...b));
  many([...benchBoxes, [89.3, 0, 69.6, 90.9, 0.5, 70.8]], sBench, {what: 'furn', where: 'school'});
  wall(89.3, 0, 69.6, 90.9, 0.5, 70.8);
  const mocks = many(BENCH.map(([bx, bz]) => [bx - 0.45, 0.9, bz - 0.3, bx + 0.45, 1.28, bz + 0.3]), sAlu, {what: 'mock'});
  many(BENCH.map(([bx, bz]) => [bx - 0.15, 1.28, bz - 0.1, bx + 0.15, 1.3, bz + 0.1]), sYellow, {what: 'mock'});
  // the cushions of the seats are what the eyes find and the body sits on
  const classCushions = {};
  for (const id of classSeats) { const n = SN[id]; classCushions[id] = mk(n.x, 0.44, n.z, 0.5, 0.06, 0.5, sSeat, {kind: 'town', what: 'seat', net: 'school', id}); }
  // the module laid open: each layer of `SPEC.LAYERS` in its own plate of air above the stand, drawn from its box in `SPEC.SLOT_BOX`
  const PX = 90.1, PZ = 70.2, SCALE = 1.2, LEVEL = [0.58, 0.8, 1.02, 1.24, 1.46];   // the stand, the scale and the heights of the five levels
  const LEVEL_OF = {plate: 0, stage_a: 1, stage_b: 1, stage_c: 1, caps: 1, sensor: 1, busbar: 2, driver: 3, cover: 4};
  const partPaint = {}, parts = [];
  for (const [li, L] of SPEC.LAYERS.entries()) {
    const [at, sz, name] = SPEC.SLOT_BOX[L.key], paint = partPaint[name] || (partPaint[name] = sm(SPEC.COLOR[name]));
    const h = Math.max(sz[1] * SCALE, 0.05);
    parts.push(mk(PX + at[0] * SCALE, LEVEL[LEVEL_OF[L.key]] + h / 2, PZ + at[2] * SCALE, sz[0] * SCALE, h, sz[2] * SCALE, paint, {kind: 'town', what: 'part', li}));
  }
  // the lamps
  const lamps = [[78, 55], [84, 55], [90, 55], ...[60.5, 63.1, 65.7].flatMap(z => [[75.6, z], [80.6, z]]), ...[60, 64, 68].flatMap(z => [[87, z], [93, z]])].map(([x, z]) => lampStrip(x, z));
  K.many(lamps, IS.lamp);
  IS.light.position.set(84, 3.7, 62);
  // the boards: the timetable in the lobby, the lesson in the classroom
  const timetable = plate(7.2, 3.0, 300, 91.0, 2.3, SI.z1 + 0.02, 's');
  const lessonBoard = plate(8, 2.4, 300, 78.1, 2.3, SI.z2 - 0.02, 'n');

  // the people: three teachers, and students taken from the model
  const dress = {legs: sm(0x2a2f36), skin: sm(0xc9a487)};
  const teacherFigs = Array.from({length: 3}, (_, i) => walker(sm(0x3c8fc9), 'teacher', schoolNav, 'out', dress));
  const studentFigs = Array.from({length: 20}, () => walker(sm(0x7fa05a), 'student', schoolNav, 'out', dress));
  const teachers = {list: teacherFigs, door: SN.out};

  // ======================================================================================================
  // the market row
  // ======================================================================================================
  const Mk = LAND.market, R = LAND.row;
  const MI = {x1: Mk.x1 + SKIN + WALL_T, x2: Mk.x2 - SKIN - WALL_T, z1: Mk.z1 + SKIN + WALL_T, z2: Mk.z2 - SKIN - WALL_T};
  const IM = interior(), mm = IM.mat;
  const mWall = mm(0xc8c2b2), mCeil = mm(0xe0dacd), mFloorC = mm(0x9a9078), mFloorS = mm(0x7c8288);
  const mWood = mm(0x8a6a45), mSteel = mm(0x39424c), mSeat = mm(0xb86a3a), mMachine = mm(0x5a7a8a), mAccent = mm(0xe0b83a), mShelf = mm(0x59626b), mGoods = mm(0xffffff);
  shell(Mk, MARKET_DOOR, M.booth, mWall, mCeil);
  deco(Mk.x1 - 0.3, Mk.h, Mk.z1 - 0.3, Mk.x2 + 0.3, Mk.h + 0.6, Mk.z2 + 0.3, OUT.wallDark);
  deco(R.x1, -0.06, R.z1, R.x2, -0.01, R.z2, M.pad);
  sign('ТОРГОВЫЙ РЯД', 14, 1.6, 170, 6.9, Mk.z1 - 0.12, 'n');
  const marketBoard = plate(9.5, 2.9, 250, 162, 4.5, Mk.z1 - 0.12, 'n');   // above the awnings, so the stalls do not hide it
  deco(MI.x1, -0.02, MI.z1, 169.0, 0.03, MI.z2, mFloorC); deco(169.0, -0.02, MI.z1, MI.x2, 0.03, MI.z2, mFloorS);
  sign('СТОЛОВАЯ', 6, 1, 160.5, 3.3, MI.z1 + 0.01, 's'); sign('МАГАЗИН', 5, 1, 173.5, 3.3, MI.z1 + 0.01, 's');

  // the serving line along the west wall: a counter with three machines of meals
  const counter = [156.4, 0, 60.0, 157.6, 0.95, 68.0];
  wall(156.4, 0, 60.0, 157.7, 1.8, 68.0);
  many([counter], mSteel, {what: 'meal'});
  const machines = [61.0, 64.0, 67.0].map((z0, i) => mk(157.0, 1.375, z0, 1.1, 0.85, 1.4, mMachine, {kind: 'town', what: 'meal', i}));
  many([61.0, 64.0, 67.0].flatMap(z0 => [[157.55, 1.3, z0 - 0.5, 157.62, 1.62, z0 + 0.5], [157.6, 1.0, z0 - 0.6, 158.0, 1.04, z0 + 0.6]]), mAccent, {what: 'meal'});
  const menu = plate(7, 2.2, 300, MI.x1 + 0.02, 3.0, 64, 'e');
  // the tables, the benches and the seats
  const TABLES = [[160.4, 62.0], [163.6, 62.0], [160.4, 66.0], [163.6, 66.0]], CORR = {A: 59.8, B: 64.0, C: 68.3}, VX = 165.6;
  const MN = {}, ME = [];
  const mNode = (id, x, z, o = {}) => { MN[id] = {x, z, ...o}; return id; };
  mNode('out', 167, Mk.z1 - 0.6, {out: true}); mNode('d1', 167, Mk.z1 + 1.4);
  for (const k of ['A', 'B', 'C']) mNode('v' + k, VX, CORR[k]);
  link(ME, 'd1', 'vA', 'vB', 'vC'); link(ME, 'out', 'd1');
  const seatsAt = {A: [], B: [], C: []}, tableBoxes = [], legBoxes = [], benchBoxes2 = [];
  const SLOTS = [['N', 'L'], ['S', 'R'], ['N', 'R'], ['S', 'L']];   // the order a table fills in
  const seatId = (t, side, lr) => `s${t}${side}${lr}`;
  TABLES.forEach(([tx, tz], t) => {
    const rowT = t < 2 ? 0 : 1;
    tableBoxes.push([tx - 1.0, 0.76, tz - 0.45, tx + 1.0, 0.8, tz + 0.45]); legBoxes.push([tx - 0.9, 0, tz - 0.4, tx - 0.84, 0.76, tz + 0.4], [tx + 0.84, 0, tz - 0.4, tx + 0.9, 0.76, tz + 0.4]);
    wall(tx - 1.0, 0, tz - 0.45, tx + 1.0, 0.8, tz + 0.45);
    for (const side of ['N', 'S']) {
      const bz = tz + (side === 'N' ? -0.85 : 0.85), corr = side === 'N' ? (rowT === 0 ? 'A' : 'B') : (rowT === 0 ? 'B' : 'C');
      benchBoxes2.push([tx - 1.0, 0, bz - 0.2, tx + 1.0, 0.4, bz + 0.2]); wall(tx - 1.0, 0, bz - 0.2, tx + 1.0, 0.4, bz + 0.2);
      for (const lr of ['L', 'R']) {
        const sx = tx + (lr === 'L' ? -0.5 : 0.5), cid = `k${corr}${sx.toFixed(1)}`;
        mNode(cid, sx, CORR[corr]); seatsAt[corr].push(cid);
        mNode(seatId(t, side, lr), sx, bz, {sit: true, yaw: side === 'N' ? 0 : Math.PI, hands: 0.7, pyaw: side === 'N' ? Math.PI : 0, up: cid, what: 'Место за столом'});
        ME.push([cid, seatId(t, side, lr)]);
      }
    }
  });
  for (const k of ['A', 'B', 'C']) {
    const xs = [...new Set(seatsAt[k])].sort((a, b) => MN[b].x - MN[a].x);
    link(ME, 'v' + k, ...xs);
  }
  const tableSeats = SLOTS.flatMap(([side, lr]) => TABLES.map((_, t) => seatId(t, side, lr)));
  const marketNav = nav(MN, ME);
  many(tableBoxes, mWood, {what: 'furn', where: 'market'}); many([...legBoxes, ...benchBoxes2], mSteel, {what: 'furn', where: 'market'});
  const tableCushions = {};
  for (const id of tableSeats) { const n = MN[id]; tableCushions[id] = mk(n.x, 0.42, n.z, 0.9, 0.06, 0.4, mSeat, {kind: 'town', what: 'seat', net: 'market', id}); }
  // the shelves of the shop along the east and the south wall, and an island: the goods are drawn in six lots that follow the stalls
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const UNITS = [
    ...Array.from({length: 8}, (_, i) => ({x1: 177.1, z1: 59.0 + 1.3 * i, x2: 177.7, z2: 60.2 + 1.3 * i, ax: 'z'})),
    ...Array.from({length: 5}, (_, i) => ({x1: 170.0 + 1.35 * i, z1: 69.1, x2: 171.25 + 1.35 * i, z2: 69.7, ax: 'x'})),
    {x1: 172.2, z1: 62.0, x2: 172.8, z2: 63.3, ax: 'z'}, {x1: 172.2, z1: 63.5, x2: 172.8, z2: 64.8, ax: 'z'},
  ];
  const BY = [0.12, 0.72, 1.32, 1.92], PAL = [0xc9503c, 0x3c8fc9, 0xd8b23a, 0x6aa86a, 0xb8c7d3, 0x9a6ac9];
  const shelfBoxes = [], lots = Array.from({length: 6}, () => ({list: [], cols: []}));
  UNITS.forEach((u, ui) => {
    for (const y of BY) shelfBoxes.push([u.x1, y, u.z1, u.x2, y + 0.04, u.z2]);
    if (u.ax === 'z') shelfBoxes.push([u.x1, 0, u.z1, u.x2, 1.96, u.z1 + 0.05], [u.x1, 0, u.z2 - 0.05, u.x2, 1.96, u.z2]); else shelfBoxes.push([u.x1, 0, u.z1, u.x1 + 0.05, 1.96, u.z2], [u.x2 - 0.05, 0, u.z1, u.x2, 1.96, u.z2]);
    const len = (u.ax === 'z' ? u.z2 - u.z1 : u.x2 - u.x1) - 0.14, cell = len / 4, lot = lots[ui % 6];
    for (const y of BY.slice(0, 3)) for (let k = 0; k < 4; k++) {
      const a = (u.ax === 'z' ? u.z1 : u.x1) + 0.07 + k * cell + 0.02, b = a + cell - 0.04, h = 0.2 + 0.2 * rnd(), pad = 0.06;
      lot.list.push(u.ax === 'z' ? [u.x1 + pad, y + 0.04, a, u.x2 - pad, y + 0.04 + h, b] : [a, y + 0.04, u.z1 + pad, b, y + 0.04 + h, u.z2 - pad]);
      lot.cols.push(new THREE.Color(PAL[Math.floor(rnd() * PAL.length)]));
    }
  });
  wall(177.1, 0, 59.0, 177.7, 2, 69.3); wall(170.0, 0, 69.1, 176.6, 2, 69.7); wall(172.2, 0, 62.0, 172.8, 2, 64.8);
  many(shelfBoxes, mShelf, {what: 'shelf'});
  const goodsLots = lots.map(l => many(l.list, mGoods, {what: 'goods'}, l.cols));
  const mLamps = [61, 67].flatMap(z => [159, 163, 167, 171, 175].map(x => lampStrip(x, z)));
  K.many(mLamps, IM.lamp);
  IM.light.position.set(167, 3.7, 64);
  const marketMenu = menu;
  const gDress = {legs: mm(0x2a2f36), skin: mm(0xc9a487)}, SHIRTS = [0xb86a4a, 0x6a8fb8, 0xb8a04a, 0x8a6ab8].map(c => mm(c));
  const guestFigs = Array.from({length: 14}, (_, i) => walker(SHIRTS[i % 4], 'guest', marketNav, 'out', gDress));

  // ---------- the stalls outside: a stall opens for each trader ----------
  const stalls = row.map((r, i) => {
    const g = new THREE.Group(); scene.add(g);
    box(g, [r.x1, 0, r.z, r.x2, 1.0, r.z + 1.1], M.booth);                                       // the counter
    for (const x of [r.x1, r.x2 - 0.2]) box(g, [x, 0, r.z + 2.6, x + 0.2, 2.6, r.z + 2.8], M.frame);   // the posts at the back
    for (const x of [r.x1, r.x2 - 0.2]) box(g, [x, 1.0, r.z, x + 0.2, 2.6, r.z + 0.2], M.frame);
    box(g, [r.x1 - 0.2, 2.5, r.z - 0.2, r.x2 + 0.2, 2.8, r.z + 3.0], M.awn[i]);                // the awning
    const shut = box(g, [r.x1 + 0.2, 1.0, r.z + 0.05, r.x2 - 0.2, 2.5, r.z + 0.15], M.shut);    // the shutter, down while nobody stands there
    const goods = [0, 1, 2, 3].map(k => box(g, [r.x1 + 0.5 + k * 1.4, 1.0, r.z + 0.3, r.x1 + 1.5 + k * 1.4, 1.5 + (k % 2) * 0.3, r.z + 0.9], M.crate));
    for (const m of [shut, ...goods]) m.userData = {kind: 'town', what: 'stall'};
    solids.push({x1: r.x1, x2: r.x2, y1: 0, y2: 2.6, z1: r.z, z2: r.z + 1.1});
    tag(g, 'stall');
    return {g, shut, goods};
  });

  // ---------- who is where: the people of the model in the two buildings ----------
  // students: hired and not yet started, and newcomers off shift whose strength is not yet known (never the player's own person)
  const pupilsAll = () => shop.s.people.filter(p => !p.byHand && (p.state === 'coming' || (p.isNew && p.state === 'staff' && !p.duty && !p.known))).sort((a, b) => a.id - b.id);
  const studentsNow = h => isWork(h) ? pupilsAll().slice(0, D.school.teachers * PER_TEACHER) : [];
  const residentOfFlat = () => shop.s.people.filter(p => p.state === 'staff' && !p.isNew).sort((a, b) => a.id - b.id)[0];
  const guestCap = h => isWork(h) ? Math.floor(D.market.stalls * GUESTS_PER_STALL * (boycottNow() ? 0.5 : 1)) : 0;
  // visitors: people of the shop off duty, the most discontented first (the student of the school is at school, the resident of the flat at home)
  const guestsNow = (h, studying) => {
    const res = residentOfFlat(), busy = new Set(studying.map(p => p.id));
    return shop.s.people.filter(p => p.state === 'staff' && !p.duty && !p.byHand && p !== res && !busy.has(p.id)).sort((a, b) => b.mood - a.mood || a.id - b.id).slice(0, guestCap(h));
  };
  const nets = {school: schoolNav, market: marketNav};
  const reserved = P => new Set(P && P.seat && P.seat.town ? [P.seat.town] : []);
  // put the people of a group on the places of a group: whoever has a place keeps it; a figure walking out for this person is taken back
  function placeIn(pool, people, spots, taken) {
    const ok = spots.filter(n => !taken.has(n)), used = new Set(), byPid = new Map(pool.filter(f => f.pid != null).map(f => [f.pid, f])), todo = [];
    for (const p of people) { const f = byPid.get(p.id); if (f && ok.includes(f.goal) && !used.has(f.goal)) { used.add(f.goal); f.leaving = false; } else todo.push(p); }
    for (const p of todo) {
      const node = ok.find(n => !used.has(n)); if (!node) break;
      const f = byPid.get(p.id) || pool.find(g => g.pid == null && idle(g));
      if (!f) continue;                                                       // every figure is still walking out: the person comes in a moment
      used.add(node); f.leaving = false;
      if (f.pid !== p.id) { f.pid = p.id; retag(f, {pid: p.id}); }
      send(f, node);
    }
  }
  function sendOut(pool, wanted) {
    for (const f of pool) {
      if (f.pid != null && !wanted.has(f.pid)) { f.leaving = true; send(f, f.home); }
      if (f.leaving && idle(f)) { f.pid = null; f.leaving = false; retag(f, {pid: null}); }
    }
  }
  let roster = {class: [], shop: [], guests: [], waiting: 0};
  function sync(P) {
    const h = hourNow(), work = isWork(h), taken = reserved(P);
    const stu = studentsNow(h), guests = guestsNow(h, stu);
    roster = {class: stu.slice(0, CLASS_N), shop: stu.slice(CLASS_N), guests, waiting: Math.max(0, pupilsAll().length - stu.length)};
    teacherFigs.forEach((f, i) => send(f, work && i < D.school.teachers ? teacherNodes[i] : 'out'));
    placeIn(studentFigs, roster.class, classSeats, taken); placeIn(studentFigs, roster.shop, shopSpots, taken);
    sendOut(studentFigs, new Set(stu.map(p => p.id)));
    placeIn(guestFigs, guests, tableSeats, taken);
    sendOut(guestFigs, new Set(guests.map(p => p.id)));
  }
  const walkers = [...teacherFigs, ...studentFigs, ...guestFigs];
  const occupant = id => walkers.find(f => f.goal === id && f.pid != null && !f.leaving);
  const seatTakenBy = (id, P) => (P && P.seat && P.seat.town === id) ? 'you' : occupant(id) ? 'other' : null;

  // ---------- the boards ----------
  const paintList = (p, title, rows, color) => p.paint((g, Wd, Hd) => {
    g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
    g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, Wd - 6, Hd - 6);
    const fit = (t, max) => Math.min(max, (Wd - 50) / (t.length * 0.56));
    text(g, title, 24, Hd * 0.17, fit(title, Hd * 0.13), color || INK.calm, {weight: 600});
    rows.forEach((t, i) => { if (t) text(g, t, 24, Hd * (0.34 + i * (0.6 / Math.max(rows.length, 4))), fit(t, Hd * 0.1), INK.text); });
  });
  const keys = {};
  const paintOnce = (name, key, fn) => { const k = JSON.stringify(key); if (keys[name] === k) return; keys[name] = k; fn(); };
  const work4 = ['cover', 'busbar', 'driver', 'stage_b'];
  const lessonText = work4.map((k, i) => `${i + 1} ${SPEC.LAYERS.find(l => l.key === k).name}`).join(' · ');
  function boards() {
    SW.boards();
    const sd = shop.s.days.at(-1), dd = D.days.at(-1);
    const levyDay = (sd ? sd.levy : 0) + Math.round((dd ? dd.wages : 0) * D.levy / 100);
    const news = district.newcomers(), h = hourNow(), work = isWork(h), nT = D.school.teachers;
    const nClass = roster.class.length, nShop = roster.shop.length;
    const lines = {
      school: ['УЧЕБНЫЙ ЦЕНТР', `преподавателей ${D.school.teachers} · ${D.school.teachers * WAGE_TOWN.school} кр в сутки`, `новичков в цеху ${news} · ${shop.s.learnK > 1 ? 'учатся в ' + shop.s.learnK.toFixed(1).replace('.', ',') + ' раза быстрее' : 'учатся сами'}`,
        `приходят сильнее на ${shop.s.trainK.toFixed(2).replace('.', ',')} к силе`, nClass + nShop ? `сейчас учатся: ${nClass + nShop}` : '', D.school.teachers ? INK.ok : INK.dim],
      market: ['ТОРГОВЫЙ РЯД', `лотков ${D.market.stalls} · ${D.market.stalls * WAGE_TOWN.market} кр в сутки`, shop.s.restK > 1 ? `после смены недовольство спадает в ${shop.s.restK.toFixed(1).replace('.', ',')} раза быстрее` : D.market.boycott ? `торговцы недовольны, лотки вполсилы до дня ${D.market.boycott}` : 'после смены недовольство спадает как обычно',
        `налог на зарплату ${D.levy} % · в бюджет за сутки ${levyDay} кр`, `выручка торгового ряда: ${D.market.till} кр`, D.market.boycott ? INK.attention : D.market.stalls ? INK.ok : INK.dim],
    };
    paintOnce('outside', lines, () => { paintBoard(schoolBoard, lines.school); paintBoard(marketBoard, lines.market); });
    const sched = nT
      ? [`занятия ${hm(WORK_FROM)}–${hm(WORK_TO)} · преподавателей ${nT}, на каждого до ${PER_TEACHER} учеников`,
        work ? `сейчас: в классе ${nClass}, в мастерской ${nShop}${roster.waiting ? ` · ждут своей очереди ${roster.waiting}` : ''}` : `занятия кончились, преподаватели вернутся в ${hm(WORK_FROM)}`,
        `ученики: нанятые, что ещё не вышли, и новички вне смены`,
        shop.s.learnK > 1 ? `учатся в ${shop.s.learnK.toFixed(1).replace('.', ',')} раза быстрее, приходят сильнее на ${shop.s.trainK.toFixed(2).replace('.', ',')}` : 'учатся сами', `новичков в цеху: ${news}`]
      : ['занятий нет: в центре нет преподавателей', 'новички учатся сами, у станков', `новичков в цеху: ${news}`, 'решение мэра: взять преподавателя'];
    paintOnce('timetable', [sched, work], () => paintList(timetable, 'РАСПИСАНИЕ', sched, nT ? INK.ok : INK.dim));
    const learn = nT ? [`порядок работы на модуле СМ-4: ${lessonText}`, 'обратно ставят в обратном порядке', `в классе за партами: ${nClass} из 12`, `в мастерской у станков: ${nShop} из 12`] : ['класс пуст: нет преподавателя', `порядок работы на модуле СМ-4: ${lessonText}`];
    paintOnce('lesson', [learn], () => paintList(lessonBoard, 'ТЕМА ДНЯ', learn, nT ? INK.ok : INK.dim));
    const menuRows = [`обед · ${MEAL_PRICE} кр`, `снимает ${pct(MEAL_REST)} % усталости, не чаще раза в ${MEAL_GAP_H} ч`, `касса столовой: ${D.market.till} кр`, D.market.stalls ? (boycottNow() ? 'торговцы недовольны: полки полупустые' : 'открыта') : 'закрыта: в ряду нет ни одного лотка', 'кошелёк на стенде только у рабочего'];
    paintOnce('menu', [menuRows], () => paintList(marketMenu, 'СТОЛОВАЯ', menuRows, D.market.stalls ? INK.ok : INK.dim));
  }

  // ---------- what the eyes read, what the hands do ----------
  const who = id => personOf(id);
  const studentLine = p => {
    if (!p) return 'Ученик Учебного центра';
    const when = p.state === 'coming' ? `придёт в цех: день ${dayOf(p.arrivesAt)}, ${clockOf(p.arrivesAt)}, ${shiftText(p)}` : shiftText(p);
    return `${p.name} · новичок сборочного цеха · учится · ${when}`;
  };
  const partLine = li => {
    const L = SPEC.LAYERS[li], step = work4.indexOf(L.key);
    const fix = L.n ? `крепёж: ${L.n} · ${SPEC.TOOL_NAME[L.tool]}` : 'крепежа нет';   // (kept short: the visor shrinks a long line)
    const under = L.under.length ? `закрыта: ${L.under.map(j => SPEC.LAYERS[j].name.toLowerCase()).join(', ')}` : 'ничем не закрыта';
    const job = step >= 0 ? `шаг ${step + 1} из 4 замены ключа B` : 'остаётся в корпусе';
    return `${L.name} · ${kg(L.g)} кг · ${fix} · ${under} · ${job}`;
  };
  const mealLine = near => {
    const head = `Раздача столовой: обед ${MEAL_PRICE} кр, снимает ${pct(MEAL_REST)} % усталости`;
    if (D.post !== 'worker') return `${head} · кошелёк на стенде только у рабочего`;
    const me = personOf(D.me);
    if (!me) return head;
    if (D.market.stalls < 1) return 'Столовая закрыта: в торговом ряду нет ни одного лотка';
    if (me.earned < MEAL_PRICE) return `${head} · в кошельке ${me.earned} кр: не хватает`;
    const wait = D.market.mealAt == null ? 0 : MEAL_GAP_H - (shop.s.t - D.market.mealAt);
    if (wait > 0) return `${head} · следующий обед через ${Math.ceil(wait * 60)} мин`;
    return near ? `${head} · E — взять обед` : `${head} · подойдите ближе`;
  };
  function label(u, near) {
    const t = SW.label(u, near) ?? HS.label(u, near);
    if (t != null) return t;
    switch (u.what) {
      case 'teacher': return `Преподаватель Учебного центра · ${WAGE_TOWN.school} кр в сутки · новички учатся быстрее`;
      case 'trader': case 'stall': return `Торговый ряд: лотков ${D.market.stalls} · ${WAGE_TOWN.market} кр за лоток в сутки`;
      case 'student': return studentLine(who(u.pid));
      case 'guest': { const p = who(u.pid); return p ? `${p.name} · после смены · недовольство ${pct(p.mood)} %` : 'Посетитель столовой'; }
      case 'seat': {
        const n = nets[u.net].nodes[u.id], by = seatTakenBy(u.id, curP);
        return by === 'you' ? `${n.what}: вы сидите · шаг или E — встать` : by ? `${n.what}: занято` : `${n.what} · свободно${near ? ' · E — сесть' : ''}`;
      }
      case 'part': return partLine(u.li);
      case 'mock': return `Учебный макет модуля СМ-4 на стенде · его разбирают в том же порядке: ${lessonText}`;
      case 'meal': return mealLine(near);
      case 'shelf': return 'Полки магазина торгового ряда';
      case 'goods': return D.market.stalls ? `Товар на полках магазина: ${boycottNow() ? 'вполсилы, торговцы недовольны' : 'полные'} · лотков ${D.market.stalls}` : 'Полки пусты: в торговом ряду нет ни одного лотка';
      case 'furn': return u.where === 'school' ? 'Парты, стойка приёма и верстаки Учебного центра' : 'Столы и скамьи столовой торгового ряда';
      default: return '';
    }
  }
  // the hand: a seat, a meal; a module at the racks and at the hull of the shuttle works (`shuttle-scene.mjs`)
  const can = u => u.what === 'seat' ? !seatTakenBy(u.id, curP) : u.what === 'meal' ? D.post === 'worker' : SW.can(u) || HS.can(u);
  const use = (u, P) => {
    if (u.what === 'seat') {
      const n = nets[u.net].nodes[u.id], o = nets[u.net].nodes[n.up];
      if (seatTakenBy(u.id, P)) return '';
      P.seat = {x: n.x, y: 0, z: n.z, eye: 1.2, out: {x: o.x, y: 0, z: o.z}, what: 'seat', town: u.id};
      P.yaw = n.pyaw; P.pitch = 0;
      return `${n.what}: вы сели. Шаг или E — встать.`;
    }
    if (u.what === 'meal') {
      const r = district.buyMeal();
      if (r.ok) return `Обед: −${MEAL_PRICE} кр в кассу столовой, усталость ${pct(r.from)} % → ${pct(r.to)} %`;
      return {post: 'Кошелёк на стенде только у рабочего.', stall: 'Столовая закрыта: в торговом ряду нет ни одного лотка.', money: `Не хватает: обед ${MEAL_PRICE} кр, в кошельке ${r.have} кр.`,
        gap: `Вы уже обедали: следующий обед через ${Math.ceil(r.wait * 60)} мин.`}[r.why];
    }
    return SW.use(u, P) || HS.use(u, P);
  };
  const place = name => name === 'class' ? {x: AISLE, y: 0, z: 59.8, yaw: Math.PI} : name === 'canteen' ? {x: VX, y: 0, z: 64.0, yaw: Math.PI / 2} : SW.place(name) || HS.place(name);   // bench only (?place=NAME): a start for a check or a picture

  // ---------- the loop ----------
  let tBoards = -1e9, curP = null;
  function tick({dt, pace, snap, now, P}) {
    const hour = hourNow();
    SW.tick({dt, pace, snap, now, hour, P});
    HS.tick({dt, pace, snap, now, hour, P});
    curP = P;
    IS.set(D.school.teachers > 0); IM.set(D.market.stalls > 0);
    sync(P);
    for (const f of walkers) stepWalker(f, dt, pace, snap);
    walkCrowd(traders, dt, pace, snap, hour);
    stalls.forEach((st, i) => { const open = i < D.market.stalls; seen(st.shut, !open); st.goods.forEach(m => seen(m, open)); });
    const units = D.market.stalls * (boycottNow() ? 1 : 2);
    goodsLots.forEach((m, i) => seen(m, i < units));
    if (now - tBoards > 500) { boards(); tBoards = now; }
  }
  S.sky.hour = -1;   // the sun is applied to the new paints at the next tick
  IS.set(false); IM.set(false);
  sync(null); boards();
  return {pick, tick, label, can, use, place, LAND, TK, works: SW, hullShop: HS, ROAD: SW.ROAD, hauler: SW.hauler, hulls: SW.hulls, crews: SW.crews, teachers, traders, stalls, boards,
    panels: {works: SW.board, school: schoolBoard, market: marketBoard, timetable, lesson: lessonBoard, menu: marketMenu}, palletCrates: SW.palletCrates, storeCrates: SW.storeCrates, pad: SW.pad, hauled: SW.hauled,
    // the insides, for the checks: the rooms, the doorways, the people and what they sit on
    school: {inside: SI, door: SCHOOL_DOOR, rooms: {lobby: {x1: SI.x1, x2: SI.x2, z1: SI.z1, z2: PART_Z - 0.1}, classroom: {x1: SI.x1, x2: CLS_X - 0.1, z1: PART_Z + 0.1, z2: SI.z2}, workshop: {x1: CLS_X + 0.1, x2: SI.x2, z1: PART_Z + 0.1, z2: SI.z2}},
      doors: {classroom: CLS_DOOR, workshop: WRK_DOOR}, lights: IS, nav: schoolNav, teachers: teacherFigs, students: studentFigs, classSeats, shopSpots, benches: BENCH, cushions: classCushions, parts, mocks, wood, roster: () => roster,
      boards: {timetable, lesson: lessonBoard}},
    market: {inside: MI, door: MARKET_DOOR, lights: IM, nav: marketNav, guests: guestFigs, tableSeats, cushions: tableCushions, tables: TABLES, machines, goods: goodsLots, roster: () => roster, menu: marketMenu},
    inside: {lit: () => ({school: IS.on, market: IM.on}), mealLine},
    crowd: {students: () => roster, residentOfFlat}, walkers};
}
