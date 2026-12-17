// The hull shop of the mayor's town, in the world (Misha's slice, a proposal). The numbers are
// `district-model.mjs`'s (`d.hulls`, `hullsPct`, `hullsStage`, `hullsHold`, `hullNo`, `metalLedger`); this file only draws
// them and reads them out. Nothing here changes the model: «Цех корпусов» has no lever and nothing to press.
// - The hall («Цех корпусов») is a room you walk into: a person door in the south wall, a gate in the west wall that rolls
//   up in the working hours and for a trip of the transporter. Inside, three hull lines lie side by side, nose to the west:
//   the jig by the south wall, where a hull grows part by part with the stages of the model (`HSTAGES`), and two places
//   for finished hulls north of it. An overhead crane carries a hull from the jig to a place, and onto the transporter.
// - The yard of metal lies between the hall and the east fence: sheets on racks, exactly as many as the model's `yard`
//   (1 sheet = 1 t). Beyond the fence runs the rail, a through line; a freight train (a locomotive and four flat wagons)
//   comes from the south at the hour the model says, stands in the stop, is unloaded by the gantry crane tonne by tonne
//   (the sheets on the wagons are the model's `train.left`), and leaves to the north.
// - The transporter is a straddle frame with a cab at the nose, open at the rear. It stands round the hull place by the
//   gate, takes a finished hull on, drives it out of the gate, west along the north road, turns at the lane of the shuttle
//   works, backs down the lane to the slip, lowers the hull there and drives home empty. It is where the model's clock
//   says it is (`d.hulls.trip`), as the hauler of the works is.
// - Seven people of `HULL_STAFF`: the foreman at his desk, the cutter, the bender, two welders at the jig, the crane
//   operator (at the pendant of the hall crane, or in the cab of the gantry while a train is unloaded) and the driver of
//   the transporter (by it, or in its cab during a trip). At the end of the working hours they walk to the person door.
//
// Greybox simplifications, marked: a sheet of the yard that the shop takes into work leaves its rack at once (the metal
// goes to the hull: the stages show it), the oldest first, so a sheet carried by the gantry always lands on a rack that
// is free; beyond the person door nobody is drawn (the crane operator goes up to the gantry, and comes down, out of sight);
// the train appears 560 m down the line at the hour the model orders it; the transporter turns at the corner and the hull
// on it swings over the edge of the bench for a moment; people walk at a human pace while the bench clock runs fast, so
// they do not keep step with the crane.
import { HULL_METAL, METAL_YARD, TRAIN_CAP, HULL_READY_MAX, HSTAGES, HULL_STAFF, WORK_FROM, WORK_TO } from './district-model.mjs';
import { dayOf } from './manager-model.mjs';
import { LAND, HULL_PARTS } from './town-kit.mjs';

// The way of a hull from the hall to the slip of the shuttle works: out of the west gate, along the north road, then
// down the lane of the gate of the shuttle works to the slip. In the hall the nose looks west; on the slip, north.
export const HULL_WAY = LAND.hway;

const PI = Math.PI;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
const mod = (a, n) => ((a % n) + n) % n;
// the box of the world a rectangle takes (local x from a to b, local z from -c to c), turned by yaw about (x, z)
const rect = (x, z, yaw, a, b, c) => {
  const co = Math.cos(yaw), si = Math.sin(yaw), r = {x1: 1e9, x2: -1e9, z1: 1e9, z2: -1e9};
  for (const lx of [a, b]) for (const lz of [-c, c]) {
    const wx = x + lx * co + lz * si, wz = z - lx * si + lz * co;
    r.x1 = Math.min(r.x1, wx); r.x2 = Math.max(r.x2, wx); r.z1 = Math.min(r.z1, wz); r.z2 = Math.max(r.z2, wz);
  }
  return r;
};
const hhmm = t => { const h = ((t % 24) + 24) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; };

// the times of the hull shop, in hours of the model's clock
const DWELL = 0.47;          // the share of the way out that the transporter stays at home, while a hull is put on it
const BACK_K = 0.8;          // the way back takes this share of the second half of the trip: home well before the end
const CRANE_V = 150;         // the overhead crane of the hall: metres in an hour
const LIFT_Y = 4.4, BLK = 4.5, HOOK_UP = LIFT_Y + BLK;   // how high a hull is carried over the others, where the block hangs
const RUN = 560;             // the train comes from, and goes to, this far down the line
const GANTRY_BACK_H = 0.06;  // the gantry goes back to its rest in this time after the last sheet
const STAGE_OF = {skid: 1, rib: 2, deck: 3, side: 4, side2: 4, roof: 5};   // the stage of `HSTAGES` from which a part of the hull is there

export function buildHullShop({THREE, scene, solids, blockers, S, text, INK, district, shop, camera, TK, pick}) {
  const K = S.kit, D = district.d, H = D.hulls, W = D.works;
  const {ob, deco, wall, holed, many, sign, plate, OUT, NIGHT, lam, lampIn} = K;
  const {M, outMat, put, box, seen, tag, personIn, paintBoard} = TK;
  const HL = LAND.hulls, YD = LAND.metal, RL = LAND.rail, JG = LAND.jig, RD = LAND.hready, GT = LAND.hgate, PD = LAND.hdoor, HR = LAND.hroad, SLIP = LAND.slip;
  const T = 0.4, IX1 = HL.x1 + T, IX2 = HL.x2 - T, IZ1 = HL.z1 + T, IZ2 = HL.z2 - T, CEIL = 10.6;
  const basic = c => new THREE.MeshBasicMaterial({color: c});
  // inside paints keep their lamp light; the outside ones (`M`, `outMat`) follow the hour of the day
  const I = {wall: lam(0x8a949e), floor: lam(0x6c7278), steel: lam(0x4a545e), frame: lam(0x39424c), plate: lam(0x8d97a1), bench: lam(0x7a6a55), crane: lam(0xd8b23a),
    stripe: lam(0xe0783a), glass: lam(0x23323f), off: lam(0x2a3036), legs: lam(0x2a2f36), skin: lam(0xc9a487), sheet: lam(0xaab4bd), spark: basic(0xffb347), mark: lam(0x59626b)};
  for (const [k, w] of [['wall', 'panels'], ['floor', 'floor'], ['steel', 'plates'], ['plate', 'plates'], ['sheet', 'plates'], ['frame', 'ribbed'], ['bench', 'planks'], ['legs', 'cloth'], ['skin', 'cloth']]) I[k].userData.gfx = w;   // (the surface each paint is, for the look of gfx.mjs; it changes nothing while that look is off)
  const O = {rail: outMat('hsRail', 0x5a5f66), ballast: outMat('hsBallast', 0x6d665b), sleeper: outMat('hsSleeper', 0x4b4338), loco: outMat('hsLoco', 0x8a3b2e), wagon: outMat('hsWagon', 0x4a545e),
    sheet: outMat('hsSheet', 0xaab4bd), gantry: outMat('hsGantry', 0xd8b23a), gate: outMat('hsGate', 0x56616c), rack: outMat('hsRack', 0x4a545e), trans: outMat('hsTrans', 0xd8b23a),
    frame: M.frame, plate: M.plate, glass: M.glass, dark: outMat('hsDark', 0x2a2f36)};
  const set = (m, data) => { m.userData = {kind: 'town', ...data}; pick.push(m); return m; };
  const tagged = (g, what, more) => { tag(g, what, more); return g; };

  // ---------- the hall: walls that are solids, a person door in the south wall, a gate in the west wall, a hatch in the east ----------
  const holesW = [{a1: GT.z1, a2: GT.z2, y1: 0, y2: GT.h}], holesS = [{a1: PD.x1, a2: PD.x2, y1: 0, y2: 2.3}], HATCH = {z1: 23.4, z2: 26.4, y1: 1.0, y2: 2.6};
  const holesE = [{a1: HATCH.z1, a2: HATCH.z2, y1: HATCH.y1, y2: HATCH.y2}];
  ob(HL.x1, 0, HL.z1 + 0.12, HL.x2, HL.h, IZ1, I.wall); ob(HL.x1, 0, HL.z1, HL.x2, HL.h, HL.z1 + 0.12, M.hall, {solid: false});
  holed('x', IZ2, HL.z2 - 0.12, HL.x1, HL.x2, 0, HL.h, I.wall, holesS); holed('x', HL.z2 - 0.12, HL.z2, HL.x1, HL.x2, 0, HL.h, M.hall, holesS, {solid: false});
  holed('z', HL.x1, HL.x1 + 0.12, HL.z1, HL.z2, 0, HL.h, M.hall, holesW, {solid: false}); holed('z', HL.x1 + 0.12, IX1, HL.z1, HL.z2, 0, HL.h, I.wall, holesW);
  holed('z', IX2, HL.x2 - 0.12, HL.z1, HL.z2, 0, HL.h, I.wall, holesE); holed('z', HL.x2 - 0.12, HL.x2, HL.z1, HL.z2, 0, HL.h, M.hall, holesE, {solid: false});
  ob(IX1, CEIL, IZ1, IX2, HL.h, IZ2, I.wall, {solid: false});                                   // the ceiling
  deco(HL.x1 - 0.4, HL.h, HL.z1 - 0.4, HL.x2 + 0.4, HL.h + 0.8, HL.z2 + 0.4, OUT.wallDark);    // the edge of the roof
  deco(IX1, -0.06, IZ1, IX2, -0.008, IZ2, I.floor);
  deco(HL.x1 - 0.2, GT.h + 0.2, GT.z1, HL.x1, GT.h + 0.5, GT.z2, NIGHT.lamp);   // the lamp over the gate
  deco(PD.x1 - 0.2, 2.4, HL.z2, PD.x2 + 0.2, 2.55, HL.z2 + 0.2, NIGHT.lamp);                    // and over the person door
  deco(HL.x2, HATCH.y1 - 0.1, HATCH.z1 - 0.1, HL.x2 + 0.15, HATCH.y1, HATCH.z2 + 0.1, OUT.wallDark);   // the sill of the hatch
  // the sign over the person door and by the gate, the live board beside the door, the board inside
  sign('ЦЕХ КОРПУСОВ · ФЛОТ', 9.5, 1.5, 157.5, 4.4, HL.z2 + 0.12, 's');
  sign('ЦЕХ КОРПУСОВ · ФЛОТ', 9.5, 1.5, HL.x1 - 0.12, 8.2, (GT.z1 + GT.z2) / 2, 'w');
  const boardOut = plate(9.5, 3.4, 300, 166.5, 4.9, HL.z2 + 0.12, 's');
  set(boardOut.mesh, {what: 'hs_board'});
  const planBoard = plate(6.6, 3.7, 500, IX1 + 0.02, 3.8, 24.5, 'e');
  set(planBoard.mesh, {what: 'hs_board'});
  sign('СКЛАД МЕТАЛЛА · 1 ЛИСТ = 1 Т', 11, 1.1, HL.x2 + 0.12, 7.2, 19.5, 'e', INK.dim);
  sign('ЛЮК ЛИСТА', 3.0, 0.5, IX2 - 0.02, 3.0, (HATCH.z1 + HATCH.z2) / 2, 'w', INK.dim);
  // the light of the hall: strips under the ceiling and one light (every light costs every paint of the bench)
  const strip = [], truss = [];
  for (const z of [16.4, 22.8, 29.2]) for (let x = 155.5; x < IX2 - 1; x += 4.5) strip.push([x - 0.25, CEIL - 0.1, z - 0.1, x + 0.25, CEIL, z + 0.1]);
  for (let x = 156; x < IX2; x += 5) truss.push([x, CEIL - 0.6, IZ1, x + 0.3, CEIL, IZ2]);
  const strips = many(strip, lampIn); many(truss, I.steel);
  const hallLight = new THREE.PointLight(0xfff0dc, 0, 70, 1.0); hallLight.position.set(162, 8.0, 23.5); scene.add(hallLight);

  // ---------- the gate: a shutter that rolls up under the lintel ----------
  const gatePaint = O.gate;
  const gate = {k: 0, m: set(new THREE.Mesh(K.unit, gatePaint), {what: 'hs_gate'}), s: {x1: HL.x1 + 0.13, x2: HL.x1 + 0.27, y1: 0, y2: GT.h, z1: GT.z1, z2: GT.z2}};
  scene.add(gate.m); blockers.push(gate.m); solids.push(gate.s);
  deco(IX1 - 0.4, GT.h, GT.z1 - 0.3, IX1 + 0.1, GT.h + 0.7, GT.z2 + 0.3, I.steel);   // the box the shutter rolls into
  function placeGate() {
    const h = Math.max(0.25, GT.h * (1 - gate.k));
    gate.m.scale.set(0.14, h, GT.z2 - GT.z1); gate.m.position.set(HL.x1 + 0.2, GT.h - h / 2, (GT.z1 + GT.z2) / 2);
    gate.s.y1 = GT.h - h;   // rolled up past the head, it lets the body through
  }
  // the gate is up in the working hours and while the transporter is on its trip to the slip and back
  const gateWanted = hour => (hour >= WORK_FROM && hour < WORK_TO) || !!H.trip;
  const GATE_H = 0.25;

  // ---------- the three hull lines, the east strip, the foreman's corner ----------
  {
    // the lines on the floor round the three hull places and the way of the transporter through the gate
    const mk = [];
    for (const z of [JG.z, RD[0].z, RD[1].z]) mk.push([154.6, -0.007, z - 3.0, 168.6, -0.003, z - 2.9], [154.6, -0.007, z + 2.9, 168.6, -0.003, z + 3.0], [168.5, -0.007, z - 3.0, 168.6, -0.003, z + 3.0]);
    many(mk, K.line);
    deco(154.6, -0.008, JG.z - 3.0, 168.6, 0.005, JG.z + 3.0, I.mark);   // the floor of the jig
  }
  const jigPlate = set(put(scene, JG.x + 0.5, 0.012, JG.z, 13.5, 0.01, 6.0, I.off), {what: 'hs_jig'});
  // the foreman's desk by the west wall, with the board over it; the post of the crane
  set(ob(IX1, 0, 24.4, IX1 + 0.7, 0.8, 26.6, I.bench), {what: 'hs_desk'});
  set(ob(154.75, 0, 21.8, 154.95, 1.3, 22.0, I.steel), {what: 'hs_crane'}); set(put(scene, 154.85, 1.4, 22.0, 0.25, 0.2, 0.12, I.stripe), {what: 'hs_crane'});
  // the east strip: the rack where a sheet comes in by the hatch, the cutting table, the bending rolls
  {
    const fr = [];
    for (const [x, z] of [[170.4, 22.9], [171.5, 22.9], [170.4, 26.7], [171.5, 26.7]]) fr.push([x - 0.06, 0, z - 0.06, x + 0.06, 2.0, z + 0.06]);
    for (const y of [0.5, 1.0, 1.5, 2.0]) fr.push([170.34, y - 0.03, 22.84, 171.56, y + 0.03, 26.76]);
    set(many(fr, O.rack), {what: 'hs_rack'});
    wall(170.34, 0, 22.84, 171.56, 2.0, 26.76);
  }
  const TABLE = {x1: 169.9, x2: 171.5, z1: 29.8, z2: 32.3};
  set(ob(TABLE.x1, 0, TABLE.z1, TABLE.x2, 0.92, TABLE.z2, I.bench), {what: 'hs_cut'});
  const tableSheet = set(put(scene, (TABLE.x1 + TABLE.x2) / 2, 0.95, (TABLE.z1 + TABLE.z2) / 2, 1.4, 0.05, 2.2, I.sheet), {what: 'hs_cut'});
  set(ob(169.7, 0, 14.0, 171.4, 0.9, 16.4, I.steel), {what: 'hs_roll'});
  for (const dz of [-0.55, 0, 0.55]) set(put(scene, 170.55, 1.2, 15.2 + dz, 1.5, 0.3, 0.3, I.crane), {what: 'hs_roll'});
  set(put(scene, 170.55, 1.7, 15.2, 0.2, 0.9, 1.5, I.stripe), {what: 'hs_roll'});
  sign('РЕЗКА ЛИСТА', 3.4, 0.5, IX2 - 0.02, 3.0, 31.0, 'w', INK.dim);
  sign('ГИБКА ПРОФИЛЯ', 3.4, 0.5, IX2 - 0.02, 3.0, 15.2, 'w', INK.dim);
  sign('СТАПЕЛЬ', 4, 0.5, 161.5, 3.2, IZ2 - 0.02, 'n', INK.dim);
  sign('ГОТОВЫЕ КОРПУСА · ТРАНСПОРТЁР', 7, 0.5, 161.5, 3.2, IZ1 + 0.02, 's', INK.dim);

  // ---------- the hulls: five, of which at most four are in the hall or on the way; a hull in the jig shows the parts of its stage ----------
  const HOME = {x: RD[1].x, z: RD[1].z, yaw: PI};
  const SLOT = RD.map(r => ({x: r.x, z: r.z, y: 0, yaw: PI})), JIGP = {x: JG.x, z: JG.z, y: 0, yaw: PI}, ONTRANS = {x: HOME.x, z: HOME.z, y: 0.25, yaw: PI};
  const hulls = [0, 1, 2, 3, 4].map(i => {
    const g = new THREE.Group(); scene.add(g);
    const parts = HULL_PARTS.filter(([p]) => STAGE_OF[p] != null).map(([p, b, kind]) => ({part: p, at: STAGE_OF[p], kind, m: box(g, b, I[kind])}));
    const solid = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0}; solids.push(solid);
    tag(g, 'hs_ready'); g.visible = false;
    return {i, g, parts, solid, role: 'idle', what: 'hs_ready', base: {...JIGP}, legs: [], inside: true, shown: 0, raise: false, pos: {...JIGP}};
  });
  const setRole = (h, role) => {
    h.role = role;
    const what = role === 'jig' ? 'hs_jig' : role === 'trip' ? 'hs_carried' : 'hs_ready';
    if (h.what !== what) { h.what = what; h.g.traverse(o => { o.userData = {kind: 'town', what}; }); }
    h.g.visible = role !== 'idle';
  };
  const showStage = (h, st) => { let n = 0; for (const p of h.parts) { const on = st >= p.at; seen(p.m, on); if (on) n++; } h.shown = n; };
  const showAll = h => showStage(h, 99);
  const setSkin = (h, inside) => { if (h.inside === inside) return; h.inside = inside; for (const p of h.parts) p.m.material = inside ? I[p.kind] : O[p.kind]; };
  const idleHull = () => hulls.find(h => h.role === 'idle') || hulls.find(h => h.role === 'ready' && !h.legs.length);
  let jigHull = null, tripHull = null;
  const slotHull = [null, null];
  let seenMade = H.made, seenTrip = H.trip;

  // ---------- the overhead crane of the hall: it runs along z on the walls, the hook is over the middle of the hulls ----------
  const crane = new THREE.Group(); scene.add(crane);
  box(crane, [IX1, 9.6, -0.55, IX2, 10.2, 0.55], I.crane);
  box(crane, [IX1, 9.3, -0.7, IX1 + 0.5, 10.3, 0.7], I.steel); box(crane, [IX2 - 0.5, 9.3, -0.7, IX2, 10.3, 0.7], I.steel);
  box(crane, [JG.x - 0.8, 9.3, -0.5, JG.x + 0.8, 9.6, 0.5], I.steel);
  const cable = box(crane, [JG.x - 0.03, 9.0, -0.03, JG.x + 0.03, 9.3, 0.03], I.steel);
  const block = box(crane, [JG.x - 0.25, 8.9, -0.25, JG.x + 0.25, 9.3, 0.25], I.stripe);
  const spreader = box(crane, [JG.x - 3.2, 0, -0.1, JG.x + 3.2, 0.12, 0.1], I.steel);
  const slings = [-3, 3].map(dx => box(crane, [JG.x + dx - 0.03, 0, -0.03, JG.x + dx + 0.03, 0.5, 0.03], I.steel));
  tag(crane, 'hs_crane');
  many([[IX1, 9.3, IZ1, IX1 + 0.5, 9.5, IZ2], [IX2 - 0.5, 9.3, IZ1, IX2, 9.5, IZ2]], I.steel);   // the runways on the walls
  let Q = [], craneEnd = -1e9, craneEndZ = 24, craneRestZ = 24;
  const craneState = {z: 24, block: HOOK_UP, hooked: false};
  // a leg: the crane runs to the hull (A), the block comes down on it and lifts it (B), the hull is carried over the others (C),
  // lowered, and the block goes up (D)
  function queueLeg(h, to, t, snap) {
    const from = h.legs.length ? h.legs.at(-1).to : h.base;
    if (snap) { h.legs.length = 0; h.base = to; craneEndZ = craneRestZ = to.z; return null; }
    const t0 = Math.max(t, craneEnd), zc0 = craneEndZ, tA = Math.max(0.003, Math.abs(zc0 - from.z) / CRANE_V), tB = 0.03, tC = Math.max(0.01, Math.abs(to.z - from.z) / CRANE_V), tD = 0.03;
    const L = {h, from, to, t0, zc0, tA, tB, tC, tD, end: t0 + tA + tB + tC + tD};
    h.legs.push(L); Q.push(L); craneEnd = L.end; craneEndZ = to.z;
    return L;
  }
  function legPose(L, t) {
    let u = t - L.t0;
    const p = {x: L.from.x, z: L.from.z, y: L.from.y, yaw: L.from.yaw}, c = {z: L.zc0, block: HOOK_UP, hooked: false};
    if (u < L.tA) { c.z = lerp(L.zc0, L.from.z, ease(u / L.tA)); return {p, c}; }
    u -= L.tA; c.z = L.from.z;
    if (u < L.tB) {
      const k = u / L.tB;
      if (k < 0.4) c.block = lerp(HOOK_UP, L.from.y + BLK, ease(k / 0.4));
      else { p.y = lerp(L.from.y, LIFT_Y, ease((k - 0.4) / 0.6)); c.block = p.y + BLK; c.hooked = true; }
      return {p, c};
    }
    u -= L.tB;
    if (u < L.tC) { const k = ease(u / L.tC); p.z = lerp(L.from.z, L.to.z, k); p.y = LIFT_Y; c.z = p.z; c.block = LIFT_Y + BLK; c.hooked = true; return {p, c}; }
    u -= L.tC; p.z = L.to.z; p.x = L.to.x; c.z = L.to.z;
    const k = clamp(u / L.tD);
    if (k < 0.6) { p.y = lerp(LIFT_Y, L.to.y, ease(k / 0.6)); c.block = p.y + BLK; c.hooked = true; }
    else { p.y = L.to.y; c.block = lerp(L.to.y + BLK, HOOK_UP, ease((k - 0.6) / 0.4)); }
    return {p, c};
  }
  // the model and the hall agree: what was made, what left for the slip
  function releaseJig(t, snap) {
    const h = jigHull; showAll(h);
    const k = slotHull[0] ? 1 : 0;
    slotHull[k] = h; setRole(h, 'ready'); h.base = {...JIGP};
    queueLeg(h, SLOT[k], t, snap);
    jigHull = idleHull(); setRole(jigHull, 'jig'); jigHull.base = {...JIGP}; jigHull.legs.length = 0; showStage(jigHull, 0);
  }
  function dropTrip() { const h = tripHull; if (!h) return; tripHull = null; h.legs.forEach(L => { Q = Q.filter(q => q !== L); }); h.legs.length = 0; h.raise = false; setRole(h, 'idle'); h.shown = 0; h.solid.y1 = h.solid.y2 = -9; }
  function startTrip(t, snap) {
    if (tripHull) dropTrip();
    const k = slotHull[1] ? 1 : slotHull[0] ? 0 : -1;
    let h;
    if (k < 0) { h = idleHull(); h.base = {...ONTRANS}; showAll(h); }   // (the hall and the model disagree: the hull stands on the transporter)
    else { h = slotHull[k]; slotHull[k] = null; }
    setRole(h, 'trip'); tripHull = h; showAll(h); h.raise = false;
    const end = h.legs.length ? h.legs.at(-1).to : h.base;
    if (end.z === ONTRANS.z && end.x === ONTRANS.x) { if (h.legs.length) h.legs.at(-1).to = {...ONTRANS}; else if (end.y < 0.1) h.raise = true; }
    else queueLeg(h, ONTRANS, t, snap);
    if (snap && h.legs.length === 0 && end.y < 0.1) { h.base = {...ONTRANS}; h.raise = false; }
  }

  // ---------- the transporter: a straddle frame, open at the rear, a cross frame and a small cab at the nose ----------
  const trans = new THREE.Group(); scene.add(trans);
  const FRAME = {x1: -6.5, x2: 8.4, c: 3.2};   // the rails stand 20 cm clear of the skids, 60 cm wide; a bit narrower than the road (6.8 m) so a shuttle on the pad is not touched
  for (const s of [-1, 1]) {
    box(trans, [-6.5, 0.1, s > 0 ? 2.8 : -3.2, 7.0, 0.7, s > 0 ? 3.2 : -2.8], O.trans);
    for (const x of [-5, 0, 5]) box(trans, [x - 0.3, 0.1, s > 0 ? 2.0 : -2.8, x + 0.3, 0.25, s > 0 ? 2.8 : -2.0], O.frame);   // the lugs under the cross beams of the skids
    for (const x of [-5.2, -1.8, 2.2, 5.6]) put(trans, x, 0.45, s * 3.0, 0.9, 0.9, 0.35, O.dark);
  }
  box(trans, [7.0, 0.2, -3.2, 8.4, 0.75, 3.2], O.trans);
  box(trans, [7.1, 0.75, -1.2, 8.3, 0.85, 1.2], O.frame);                                                              // the floor of the cab
  for (const [x, z] of [[7.1, -1.2], [8.3, -1.2], [7.1, 1.2], [8.3, 1.2]]) put(trans, x, 1.75, z, 0.1, 1.9, 0.1, O.frame);
  box(trans, [7.0, 2.7, -1.3, 8.4, 2.85, 1.3], O.trans); box(trans, [8.2, 1.0, -1.0, 8.35, 2.6, 1.0], O.glass);
  for (const z of [-0.9, 0.9]) put(trans, 8.45, 0.55, z, 0.1, 0.25, 0.3, NIGHT.lamp);
  tagged(trans, 'hs_trans');
  const transSolid = {x1: 0, x2: 0, y1: 0, y2: 2.9, z1: 0, z2: 0}; solids.push(transSolid);
  // the pose of the transporter at an hour of the model's clock: a function of the clock and of `trip` only
  const [P0, P1, P2] = LAND.hway, L1 = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), L3 = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]), LT = 5, LTOT = L1 + LT + L3;
  const D1 = [(P1[0] - P0[0]) / L1, (P1[1] - P0[1]) / L1], D3 = [(P2[0] - P1[0]) / L3, (P2[1] - P1[1]) / L3];
  const noseYaw = (dx, dz) => Math.atan2(0 - dz, dx);
  const YAW1 = noseYaw(D1[0], D1[1]), YAW3 = noseYaw(-D3[0], -D3[1]);   // out of the gate nose first; down the lane it backs: the nose looks the other way
  function along(s) {
    if (s <= L1) return {x: P0[0] + D1[0] * s, z: P0[1] + D1[1] * s, yaw: YAW1};
    if (s <= L1 + LT) return {x: P1[0], z: P1[1], yaw: lerp(YAW1, YAW3, (s - L1) / LT)};
    const q = s - L1 - LT; return {x: P1[0] + D3[0] * q, z: P1[1] + D3[1] * q, yaw: YAW3};
  }
  function transPose(t) {
    const tr = H.trip;
    if (!tr) return {x: HOME.x, z: HOME.z, yaw: HOME.yaw, s: 0, carried: 1, phase: 'home'};
    if (!tr.in) {
      const u = (t - tr.t0) / (tr.t1 - tr.t0);
      if (u <= DWELL) return {...along(0), s: 0, carried: 1, phase: 'load'};
      const v = clamp((u - DWELL) / (1 - DWELL)), s = ease(v) * LTOT;
      return {...along(s), s, carried: 1 - ease((v - 0.95) / 0.05), phase: v >= 1 ? 'slip' : 'out'};
    }
    const w = clamp((t - tr.t1) / ((tr.t2 - tr.t1) * BACK_K)), s = (1 - ease(w)) * LTOT;
    return {...along(s), s, carried: 0, phase: w >= 1 ? 'home' : 'back'};
  }
  function placeTrans(t) {
    const p = transPose(t);
    trans.position.set(p.x, 0, p.z); trans.rotation.y = p.yaw; trans.userData.pose = p;
    const r = rect(p.x, p.z, p.yaw, FRAME.x1, FRAME.x2, FRAME.c);
    Object.assign(transSolid, r);
    return p;
  }

  // ---------- the yard of metal: racks with sheets; the oldest sheet is taken into work first, so a free rack is always where the next one lands ----------
  deco(YD.x1, -0.06, YD.z1, YD.x2, -0.012, YD.z2, M.pad);
  deco(HR.x1, -0.062, HR.z1, HR.x2, -0.012, HR.z2, M.pad);                                    // the north road from the gate to the lane of the shuttle works
  deco(119.6, -0.062, HR.z2 - 0.1, 134.4, -0.012, SLIP.z - 12.0, M.pad);                        // and the lane down to the gate
  {
    const dash = [];
    for (let x = HR.x2 - 1; x > 119; x -= 6) dash.push([x - 1.5, -0.011, 16.3, x + 1.5, -0.005, 16.5]);
    for (let z = 21; z < 49; z += 6) dash.push([126.9, -0.011, z, 127.1, -0.005, z + 3]);
    many(dash, K.line);
  }
  const yardSpot = slot => { const rack = Math.floor(slot / 4), row = Math.floor(rack / 2), col = rack % 2; return {x: col ? 177.7 : 174.3, z: 15.35 + 3 * row, y: 0.28 + 0.5 * (slot % 4)}; };
  {
    const fr = [];
    for (let r = 0; r < METAL_YARD / 4; r++) {
      const c = yardSpot(r * 4), x1 = c.x - 1.1, x2 = c.x + 1.1, z1 = c.z - 1.4, z2 = c.z + 1.4;
      for (const [x, z] of [[x1, z1], [x2 - 0.12, z1], [x1, z2 - 0.12], [x2 - 0.12, z2 - 0.12]]) fr.push([x, 0, z, x + 0.12, 2.1, z + 0.12]);
      for (let l = 0; l < 4; l++) fr.push([x1, 0.14 + 0.5 * l, z1, x2, 0.2 + 0.5 * l, z2]);
      wall(x1, 0, z1, x2, 2.1, z2);
    }
    set(many(fr, O.rack), {what: 'hs_yard'});
  }
  const yardG = new THREE.Group(); scene.add(yardG);
  const yardUnits = Array.from({length: METAL_YARD}, (_, i) => { const s = yardSpot(i); return put(yardG, s.x, s.y, s.z, 2.0, 0.16, 2.6, O.sheet); });
  tagged(yardG, 'hs_yard');
  yardUnits.forEach(m => seen(m, false));

  // ---------- the rail beyond the fence and the train ----------
  deco(RL.x - 0.7, 0.06, RL.z1, RL.x - 0.62, 0.2, RL.z2, O.rail); deco(RL.x + 0.62, 0.06, RL.z1, RL.x + 0.7, 0.2, RL.z2, O.rail);
  deco(RL.x - 1.9, -0.06, -40, RL.x + 1.9, 0.06, 120, O.ballast);
  {
    const sl = [];
    for (let z = -40; z < 120; z += 0.9) sl.push([RL.x - 1.2, 0.04, z, RL.x + 1.2, 0.1, z + 0.28]);
    many(sl, O.sleeper);
  }
  const ST = RL.stop, WLEN = 6.0, WN = 4, WZ0 = ST.z1;
  const train = new THREE.Group(); scene.add(train);
  {
    const lz = WZ0 - 5.0;   // the locomotive stands north of the stop, its nose to the north
    box(train, [RL.x - 1.25, 0.7, lz, RL.x + 1.25, 3.0, lz + 3.0], O.loco); box(train, [RL.x - 1.25, 0.7, lz + 3.0, RL.x + 1.25, 3.8, lz + 4.8], O.loco);
    box(train, [RL.x - 1.3, 0.55, lz, RL.x + 1.3, 0.75, lz + 4.8], O.dark); box(train, [RL.x - 0.9, 3.8, lz + 3.1, RL.x + 0.9, 3.95, lz + 4.7], O.frame);
    box(train, [RL.x - 1.0, 2.1, lz + 3.0, RL.x + 1.0, 3.2, lz + 3.05], O.glass);
    for (const z of [lz + 0.7, lz + 2.2, lz + 3.6]) for (const s of [-1, 1]) put(train, RL.x + s * 1.1, 0.5, z, 0.35, 0.95, 0.9, O.dark);
    put(train, RL.x, 3.2, lz + 0.4, 0.5, 0.5, 0.5, O.dark); put(train, RL.x, 1.5, lz - 0.05, 1.8, 0.4, 0.1, NIGHT.lamp);
    for (let w = 0; w < WN; w++) {
      const z = WZ0 + w * WLEN;
      box(train, [RL.x - 1.4, 0.8, z, RL.x + 1.4, 1.1, z + 5.6], O.wagon);
      for (const [a, b] of [[0.5, 1.5], [4.1, 5.1]]) { box(train, [RL.x - 1.0, 0.25, z + a, RL.x + 1.0, 0.8, z + b], O.dark); for (const s of [-1, 1]) put(train, RL.x + s * 1.0, 0.4, z + (a + b) / 2, 0.3, 0.8, 0.9, O.dark); }
      for (const dz of [0.1, 5.4]) box(train, [RL.x - 1.4, 1.1, z + dz - 0.05, RL.x + 1.4, 1.5, z + dz + 0.05], O.wagon);
    }
  }
  const unitSpot = idx => { const k = idx % 6; return {x: RL.x, z: WZ0 + Math.floor(idx / 6) * WLEN + 2.8 + (k % 2 ? 1.35 : -1.35), y: 1.18 + 0.16 * Math.floor(k / 2)}; };
  const wagonUnits = Array.from({length: TRAIN_CAP}, (_, i) => { const s = unitSpot(i); return put(train, s.x, s.y, s.z, 2.0, 0.16, 2.5, O.sheet); });
  tagged(train, 'hs_train');
  train.visible = false;
  const trainShift = t => {
    const T = H.train; if (!T) return null;
    if (t < T.tc) return null;
    if (t < T.t0) return RUN * (1 - ease((t - T.tc) / (T.t0 - T.tc)));
    if (t < T.t1) return 0;
    return -RUN * ease((t - T.t1) / (T.t2 - T.t1));
  };

  // ---------- the gantry crane over the yard and the track ----------
  const GX1 = 172.4, GX2 = 189.5, GY = 9.0, TRAVEL = 6.2, PARK = {x: 179.0, z: 24.0, hy: TRAVEL};
  deco(GX1 - 0.1, 0, 12.8, GX1 + 0.1, 0.08, 38.2, O.dark); deco(GX2 - 0.1, 0, 12.8, GX2 + 0.1, 0.08, 38.2, O.dark);
  const gantry = new THREE.Group(); scene.add(gantry);
  for (const x of [GX1, GX2]) for (const dz of [-1.2, 1.2]) box(gantry, [x - 0.25, 0.08, dz - 0.25, x + 0.25, GY, dz + 0.25], O.gantry);
  for (const x of [GX1, GX2]) box(gantry, [x - 0.3, 0.08, -1.45, x + 0.3, 0.5, 1.45], O.dark);
  box(gantry, [GX1 - 0.3, GY, -0.6, GX2 + 0.3, GY + 0.7, 0.6], O.gantry);
  const trolley = box(gantry, [-0.8, GY - 0.4, -0.5, 0.8, GY, 0.5], O.dark);
  const gCable = box(gantry, [-0.03, 5, -0.03, 0.03, GY - 0.4, 0.03], O.dark);
  const gBlock = box(gantry, [-0.3, 5, -0.3, 0.3, 5.5, 0.3], O.loco);
  const gBar = box(gantry, [-1.0, 4.9, -0.08, 1.0, 5.0, 0.08], O.dark);
  const gSlings = [-0.9, 0.9].map(dx => box(gantry, [dx - 0.03, 4.1, -0.03, dx + 0.03, 4.9, 0.03], O.dark));
  // the cab hangs on the north side of the bridge, at the west end: the operator sees the wagons and the racks
  const CABX = 181.5, CABY = 6.8;
  box(gantry, [CABX - 0.9, CABY, -2.0, CABX + 0.9, CABY + 0.1, -0.6], O.dark); box(gantry, [CABX - 0.95, CABY + 1.9, -2.05, CABX + 0.95, CABY + 2.0, -0.55], O.gantry);
  for (const [x, z] of [[CABX - 0.9, -2.0], [CABX + 0.9, -2.0], [CABX - 0.9, -0.7], [CABX + 0.9, -0.7]]) put(gantry, x, CABY + 1.0, z, 0.1, 1.9, 0.1, O.gantry);
  box(gantry, [CABX - 0.9, CABY + 1.0, -0.62, CABX + 0.9, CABY + 1.5, -0.58], O.glass);
  box(gantry, [CABX - 0.1, GY - 0.1, -1.4, CABX + 0.1, GY, -0.4], O.dark);
  tagged(gantry, 'hs_gantry');
  const gSolids = [0, 1].map(() => { const s = {x1: GX1 - 0.25, x2: GX1 + 0.25, y1: 0, y2: GY, z1: 0, z2: 0}; solids.push(s); return s; });
  function gantryAt(t) {
    const Tn = H.train, park = {x: PARK.x, z: PARK.z, hy: PARK.hy, unit: null};
    if (!Tn || t < Tn.t0) return park;
    const n = Tn.n, left = Tn.left, P = (Tn.t1 - Tn.t0) / n, came = H.came;
    if (left <= 0) {
      const u = (t - Tn.t1) / GANTRY_BACK_H;
      if (u >= 1) return park;
      const q = yardSpot(mod(came - 1, METAL_YARD)), a = ease(u / 0.3), b = ease((u - 0.3) / 0.7);
      return {x: lerp(q.x, PARK.x, b), z: lerp(q.z, PARK.z, b), hy: lerp(q.y + 0.9, TRAVEL, a), unit: null};
    }
    const m = n - left, s = clamp((t - (Tn.t0 + m * P)) / P, 0, 0.99999);
    const pick = unitSpot(left - 1), drop = yardSpot(mod(came - left, METAL_YARD));
    const from = m === 0 ? PARK : (() => { const q = yardSpot(mod(came - left - 1, METAL_YARD)); return {x: q.x, z: q.z, hy: q.y + 0.9}; })();
    const hyP = pick.y + 0.9, hyD = drop.y + 0.9;
    let x, z, hy;
    if (s < 0.08) { x = from.x; z = from.z; hy = lerp(from.hy, TRAVEL, ease(s / 0.08)); }
    else if (s < 0.28) { const k = ease((s - 0.08) / 0.2); x = lerp(from.x, pick.x, k); z = lerp(from.z, pick.z, k); hy = TRAVEL; }
    else if (s < 0.40) { x = pick.x; z = pick.z; hy = lerp(TRAVEL, hyP, ease((s - 0.28) / 0.12)); }
    else if (s < 0.47) { x = pick.x; z = pick.z; hy = hyP; }
    else if (s < 0.55) { x = pick.x; z = pick.z; hy = lerp(hyP, TRAVEL, ease((s - 0.47) / 0.08)); }
    else if (s < 0.85) { const k = ease((s - 0.55) / 0.3); x = lerp(pick.x, drop.x, k); z = lerp(pick.z, drop.z, k); hy = TRAVEL; }
    else { x = drop.x; z = drop.z; hy = lerp(TRAVEL, hyD, ease((s - 0.85) / 0.15)); }
    return {x, z, hy, unit: s >= 0.47 ? left - 1 : null};
  }
  function placeGantry(t) {
    const g = gantryAt(t);
    gantry.position.z = g.z; trolley.position.x = g.x;
    const top = GY - 0.4, len = Math.max(0.05, top - (g.hy + 0.5));
    gCable.scale.set(0.06, len, 0.06); gCable.position.set(g.x, top - len / 2, 0);
    gBlock.scale.set(0.6, 0.5, 0.6); gBlock.position.set(g.x, g.hy + 0.25, 0);
    const hooked = g.unit != null;
    gBar.position.set(g.x, g.hy - 0.05, 0); gSlings.forEach((m, k) => { m.position.set(g.x + (k ? 0.9 : -0.9), g.hy - 0.45, 0); m.scale.set(0.06, 0.8, 0.06); seen(m, hooked); });
    seen(gBar, hooked);
    gSolids.forEach((s, k) => { s.z1 = g.z + (k ? 1.2 : -1.2) - 0.25; s.z2 = g.z + (k ? 1.2 : -1.2) + 0.25; });
    gantry.userData.pose = g;
    return g;
  }

  // ---------- the people: seven, from `HULL_STAFF` ----------
  // everybody comes in at the person door, keeps to the walkways and stands at the post; at the end of the day they walk back to the door
  const DOORP = {x: 153.9, z: 35.1}, IN1 = {x: 153.9, z: 33.0};
  const POSTS = [
    {route: [{x: 153.9, z: 25.5}, {x: 154.5, z: 25.5}], yaw: -PI / 2},                                               // the foreman, west of his desk
    {route: [{x: 169.2, z: 33.0}, {x: 169.2, z: 29.0}, {x: 170.7, z: 29.0}], yaw: 0},                                  // the cutter, north of the table
    {route: [{x: 169.2, z: 33.0}, {x: 169.2, z: 17.3}, {x: 170.3, z: 17.3}], yaw: PI},                                // the bender, south of the rolls
    {route: [{x: 153.9, z: 26.0}, {x: 160.2, z: 26.0}], yaw: 0},                                                      // the welder on the north walkway
    {route: [{x: 164.0, z: 33.0}, {x: 164.0, z: 32.4}], yaw: PI},                                                    // the welder on the south walkway
    {route: [{x: 153.9, z: 22.4}, {x: 154.5, z: 22.4}], yaw: PI / 2},                                                // the crane operator at the post of the crane
    {route: [{x: 154.5, z: 20.8}, {x: 153.8, z: 19.2}, {x: 153.8, z: 16.4}], yaw: PI},             // the driver, by the transporter; the cab is the last point
  ];
  const VEST = [0x3c8fc9, 0xe0783a, 0xe0783a, 0xd8b23a, 0xd8b23a, 0xc9503c, 0x4a7a5a];
  const staff = HULL_STAFF.map((p, i) => {
    const f = personIn(scene, lam(VEST[i]), I.legs, I.skin);
    f.g.position.set(DOORP.x, 0, DOORP.z); f.g.visible = false;
    tag(f.g, 'hs_staff', {i});
    const P = [DOORP, IN1, ...POSTS[i].route];
    return Object.assign(f, {i, name: p.name, role: p.role, P, node: 0, next: null, goal: 0, mode: 'hall', moving: false, until: 0, to: 'hall', doing: 'дома', yaw: POSTS[i].yaw, post: POSTS[i]});
  });
  // a step along the points of the route: the figure goes to the point `goal` of its list, and back along the same way
  function walkTo(f, goal, dt, pace, snap) {
    const g = f.g.position; let left = snap ? 1e9 : 1.4 * pace * dt;
    f.goal = goal; f.moving = false;
    for (let guard = 0; guard < 12; guard++) {
      if (f.next == null) { if (f.node === goal) break; f.next = f.node + Math.sign(goal - f.node); }
      else if ((f.next > f.node && goal <= f.node) || (f.next < f.node && goal >= f.node)) { const n = f.node; f.node = f.next; f.next = n; }
      const p = f.P[f.next], dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz);
      if (d <= left) { g.x = p.x; g.z = p.z; left -= d; f.node = f.next; f.next = null; }
      else { g.x += dx / d * left; g.z += dz / d * left; f.g.rotation.y = Math.atan2(dx, dz); f.moving = true; break; }
    }
  }
  const SEAT = {x: 7.7, y: 0.34, z: 0}, TURN_S = 0.7;   // (the seat of the driver in the transporter; the seconds between two people at the door)
  const gantryCab = () => ({x: CABX, y: CABY + 0.1 - 0.36, z: gantry.position.z - 1.3});
  const cabDuty = hours => hours && !!H.train && H.train.left > 0;
  const spotOf = f => f.i === 6 ? 2 : f.P.length - 1;   // the point of the route where the figure stands at its post (the driver: by the transporter)
  function moveStaff(dt, pace, snap, hours, t, tp) {
    for (const f of staff) {
      const i = f.i, g = f.g;
      let goal = hours ? spotOf(f) : 0;
      if (i === 6) {
        // the driver: by the transporter; in a trip he walks to the cab (the last point of his route) and rides in it
        const trip = !!H.trip;
        if (f.mode === 'cab') {
          if (!trip && tp.phase === 'home') { f.mode = 'hall'; f.node = 4; f.next = null; g.position.set(HOME.x - SEAT.x, 0, HOME.z); }
        } else {
          if (trip) goal = 4;
          if (trip && (snap || (tp.phase !== 'load' && tp.phase !== 'home') || (f.node === 4 && f.next == null))) f.mode = 'cab';   // (the transporter has started: whoever was late is in the cab)
        }
      } else if (i === 5) {
        // the crane operator: at the post of the hall crane, or in the cab of the gantry while a train is unloaded; he goes up and down out of sight
        const duty = cabDuty(hours);
        if (f.mode === 'cab') { if (!duty) { f.mode = 'transit'; f.to = 'hall'; f.until = t + 0.04; } }
        // (back from the gantry in the middle of the shift he comes in alone: he does not wait the turn of the morning at the door)
        else if (f.mode === 'transit') { if (snap || t >= f.until) { f.mode = f.to === 'cab' && duty ? 'cab' : 'hall'; f.node = 0; f.next = null; f.turn = i * TURN_S; g.position.set(DOORP.x, 0, DOORP.z); } }
        else if (duty) { goal = 0; if (f.node === 0 && f.next == null) { f.mode = 'transit'; f.to = 'cab'; f.until = t + 0.04; } }
      }
      if (f.mode === 'cab') {
        f.moving = false;
        if (i === 5) { const c = gantryCab(); g.position.set(c.x, c.y, c.z); g.rotation.y = -PI / 2 + 0.6; }
        else { const co = Math.cos(tp.yaw), si = Math.sin(tp.yaw); g.position.set(tp.x + SEAT.x * co, SEAT.y, tp.z - SEAT.x * si); g.rotation.y = tp.yaw + PI / 2; }
        g.visible = true;
      } else if (f.mode === 'transit') { f.moving = false; g.visible = false; }
      else {
        // they come in one after another and not as one figure: each waits his turn at the door
        const atDoor = f.node === 0 && f.next == null;
        if (!atDoor) f.turn = 0;
        else if (goal !== 0 && !snap) { f.turn = (f.turn || 0) + dt * pace; if (f.turn < i * TURN_S) goal = 0; }
        walkTo(f, goal, dt, pace, snap);
        g.visible = !(f.node === 0 && f.next == null);
        g.position.y = 0;
        if (!f.moving && f.node === goal && goal !== 0) g.rotation.y = f.yaw;
      }
      f.phase += dt * (f.moving ? 7 : 5) * pace;
      const busy = !f.moving && H.working && f.mode === 'hall' && (i < 3 || ((i === 3 || i === 4) && district.hullsStage() >= 1));
      f.arms.forEach((a, k) => { a.rotation.x = f.moving ? 0.35 * Math.sin(f.phase + k * PI) : f.mode === 'cab' ? -0.9 : busy ? -(0.9 + 0.3 * Math.sin(f.phase + k * 1.7)) : -0.05; });
      f.doing = doingOf(f, t);
    }
  }
  const hold = () => district.hullsHold();
  function doingOf(f, t) {
    const h = hold(), stand = h ? 'стоит: ' + h : 'ждёт', st = district.hullsStage(), no = district.hullNo();
    switch (f.i) {
      case 0: return H.working ? `ведёт корпус № ${no}: этап «${HSTAGES[st].name}»` : stand;
      case 1: return H.working ? 'режет лист на детали корпуса' : stand;
      case 2: return H.working ? 'гнёт профили для корпуса' : stand;
      case 3: case 4: return H.working ? (st >= 1 ? `варит корпус № ${no}: этап «${HSTAGES[st].name}»` : 'ждёт раскроя листа') : stand;
      case 5: {
        if (f.mode === 'cab') return H.train && t < H.train.t0 ? `в кабине козлового крана: ждёт поезд, будет в ${hhmm(H.train.t0)}` : `снимает металл с поезда: осталось ${H.train ? H.train.left : 0} т`;
        if (f.mode === 'transit') return 'идёт к козловому крану';
        return Q.length ? 'переносит корпус мостовым краном' : (H.working ? 'у пульта мостового крана: ждёт корпус' : stand);
      }
      default: {
        if (f.mode === 'cab') return H.trip && !H.trip.in ? `везёт корпус № ${H.sent + 1} к стапелю цеха челноков` : 'возвращается порожним';
        return H.trip ? 'идёт к кабине транспортёра' : (H.ready ? 'ждёт места на стапеле цеха челноков' : 'ждёт готового корпуса');
      }
    }
  }

  // ---------- the boards ----------
  const trainText = () => {
    const Tn = H.train, t = shop.s.t, day = dayOf(t);
    if (Tn) return t < Tn.t0 ? `идёт, будет в ${hhmm(Tn.t0)}` : Tn.left > 0 ? `под разгрузкой, осталось ${Tn.left} т` : 'ушёл';
    const came = H.log.some(e => /Поезд разгружен/.test(e.text) && dayOf(e.t) === day) || trainDaySeen === day;
    if (came) return 'ушёл';
    return METAL_YARD - H.yard < TRAIN_CAP ? 'сегодня не заказан: склад полон' : 'будет заказан в начале суток';
  };
  let trainDaySeen = -1;
  const stageName = () => HSTAGES[district.hullsStage()].name;
  const lines = () => {
    const pct = Math.round(district.hullsPct() * 100), h = hold();
    return {head: `корпус № ${district.hullNo()} · этап «${stageName()}», ${pct} %`, metal: `металл на складе ${H.yard} т из ${METAL_YARD} · готовых корпусов ${H.ready} из ${HULL_READY_MAX}`,
      train: `поезд: ${trainText()}`, why: h ? `стоит: ${h}` : (H.working ? 'цех работает' : 'цех ждёт'), warn: !!h};
  };
  let boardKey = '', planKey = '';
  function boards() {
    const L = lines(), key = JSON.stringify(L);
    if (key !== boardKey) { boardKey = key; paintBoard(boardOut, ['ЦЕХ КОРПУСОВ · ФЛОТ', L.head, L.metal, L.train, L.why, L.warn ? INK.attention : INK.ok], 3); }
    const st = district.hullsStage(), pk = JSON.stringify([L, st, H.work, H.sent]);
    if (pk !== planKey) {
      planKey = pk;
      planBoard.paint((g, Wd, Hd) => {
        g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
        g.strokeStyle = INK.line; g.lineWidth = 4; g.strokeRect(4, 4, Wd - 8, Hd - 8);
        text(g, `ЦЕХ КОРПУСОВ · КОРПУС № ${district.hullNo()}`, 30, 62, 44, INK.calm, {weight: 600});
        HSTAGES.forEach((s, k) => {
          const done = k < st || H.work >= HULL_METAL, x = 30 + (k > 3 ? 400 : 0), y = 125 + (k % 4) * 46;
          text(g, `${done ? '✓' : k === st ? '▶' : '·'} ${s.name}`, x, y, 32, done ? INK.ok : k === st ? INK.attention : INK.dim, {weight: k === st ? 600 : 400});
        });
        text(g, `в работе ${H.work} т из ${HULL_METAL} · ${Math.round(district.hullsPct() * 100)} %`, 30, 335, 34, INK.text);
        text(g, L.metal, 30, 385, 32, INK.text);
        text(g, L.train, 30, 435, 34, INK.text);
        text(g, L.why, 30, 485, 36, L.warn ? INK.attention : INK.ok, {weight: 600});
      });
    }
  }

  // ---------- what the eyes read ----------
  const trans0 = () => { const tr = H.trip; return tr ? (tr.in ? `возвращается порожним к цеху корпусов` : `везёт корпус № ${H.sent + 1} к стапелю цеха челноков, на месте через ${Math.max(0, Math.round((tr.t1 - shop.s.t) * 60))} мин`) : (H.ready ? 'стоит у ворот: готовый корпус ждёт места на стапеле цеха челноков' : 'стоит у ворот: ждёт готового корпуса'); };
  function label(u) {
    const pct = Math.round(district.hullsPct() * 100), h = hold();
    switch (u.what) {
      case 'hs_jig': return `Стапель цеха корпусов: корпус № ${district.hullNo()}, этап «${stageName()}», ${pct} % · в работе ${H.work} т из ${HULL_METAL} · ${h ? 'стоит: ' + h : H.working ? 'сварщики работают' : 'ждёт'}`;
      case 'hs_ready': return `Готовый корпус цеха корпусов: ждёт, пока транспортёр отвезёт его на стапель цеха челноков · готовых ${H.ready} из ${HULL_READY_MAX}${W.hull ? ' · стапель занят' : ''}`;
      case 'hs_carried': return `Корпус № ${H.sent + 1} на транспортёре: ${H.trip && !H.trip.in ? 'едет к стапелю цеха челноков' : 'доставлен'}`;
      case 'hs_yard': return `Склад металла цеха корпусов: ${H.yard} т из ${METAL_YARD} · лист на стеллаже — одна тонна`;
      case 'hs_train': return `Поезд с металлом: ${trainText()} · на вагонах ${H.train ? H.train.left : 0} т из ${H.train ? H.train.n : TRAIN_CAP}`;
      case 'hs_gantry': return `Козловой кран склада металла: ${H.train && H.train.left > 0 && shop.s.t >= H.train.t0 ? `снимает металл с поезда, осталось ${H.train.left} т` : 'стоит: поезд не разгружают'}`;
      case 'hs_trans': return `Транспортёр корпусов: ${trans0()}`;
      case 'hs_cut': return `Стол раскроя листа: ${H.working ? 'резчик режет лист на детали корпуса' : 'стоит' + (h ? ': ' + h : '')}`;
      case 'hs_roll': return `Гибочные вальцы: ${H.working ? 'гибщик гнёт профили для корпуса' : 'стоят' + (h ? ': ' + h : '')}`;
      case 'hs_rack': return 'Стеллаж листа у люка: сюда лист идёт со склада металла';
      case 'hs_desk': return `Стол мастера цеха корпусов: корпус № ${district.hullNo()}, этап «${stageName()}»`;
      case 'hs_crane': return `Мостовой кран цеха корпусов: ${Q.length ? 'переносит корпус' : 'стоит над корпусами'} · пульт у западного прохода`;
      case 'hs_gate': return `Ворота цеха корпусов: ${gate.k > 0.5 ? 'открыты' : 'закрыты'}, рабочие часы ${WORK_FROM}:00–${WORK_TO}:00 и выход транспортёра · рядом дверь для людей`;
      case 'hs_board': { const L = lines(); return `Цех корпусов: ${L.head} · ${L.metal} · ${L.train} · ${L.why}`; }
      case 'hs_staff': { const f = staff[u.i]; return f ? `${f.name} · ${f.role} · ${f.doing}` : null; }
      default: return null;
    }
  }

  // ---------- the loop ----------
  let tGate = shop.s.t, tBoards = -1e9;
  const wasAt = {};
  function syncHulls(t, snap) {
    while (seenMade < H.made) { seenMade++; releaseJig(t, snap); }
    if (H.trip !== seenTrip) { seenTrip = H.trip; if (H.trip) startTrip(t, snap); }
    if (tripHull && (!H.trip || H.trip.in)) dropTrip();
    // the legs of the crane: the finished ones are over; the one that runs sets the hook
    while (Q.length && (snap || t >= Q[0].end - 1e-9)) { const L = Q.shift(); L.h.legs.shift(); L.h.base = L.to; craneRestZ = L.to.z; }
    craneState.z = craneRestZ; craneState.block = HOOK_UP; craneState.hooked = false;
    const act = Q.find(l => t >= l.t0 && t < l.end), poses = new Map();
    if (act) { const r = legPose(act, t); poses.set(act.h, r.p); Object.assign(craneState, r.c); }
    const tp = transPose(t);
    for (const h of hulls) {
      if (h.role === 'idle') continue;
      let p;
      if (h.role === 'jig') { p = JIGP; showStage(h, district.hullsStage()); }
      else if (h.role === 'trip' && !h.legs.length) {
        const tr = H.trip, rise = h.raise && tr ? ease((t - tr.t0 - 0.04) / 0.14) : 1;
        p = {x: tp.x, z: tp.z, yaw: tp.yaw, y: 0.25 * Math.min(tp.carried, rise)};
      } else p = poses.get(h) || (h.legs.length && t >= h.legs[0].t0 ? legPose(h.legs[0], t).p : h.base);
      placeHull(h, p);
    }
    // the hook: down on the hull it carries, or up under the trolley
    crane.position.z = craneState.z;
    const bt = craneState.block, top = 9.3, len = Math.max(0.02, top - (bt + 0.4));
    block.position.set(JG.x, bt + 0.2, 0); cable.position.set(JG.x, top - len / 2 + 0.0, 0); cable.scale.set(0.06, len, 0.06); seen(cable, len > 0.05);
    const hk = craneState.hooked;
    spreader.position.set(JG.x, bt - 0.2, 0); seen(spreader, hk); slings.forEach((m, k) => { m.position.set(JG.x + (k ? 3 : -3), bt - 0.07, 0); m.scale.set(0.06, 0.16, 0.06); seen(m, hk); });
    return tp;
  }
  function placeHull(h, p) {
    h.g.position.set(p.x, p.y, p.z); h.g.rotation.y = p.yaw; h.pos = p;
    const on = h.role !== 'idle' && h.shown > 0;
    Object.assign(h.solid, rect(p.x, p.z, p.yaw, -6.5, 6.5, 2.6), {y1: on ? p.y : -9, y2: on ? p.y + 4.3 : -9});
    setSkin(h, (p.x > HL.x1 + 3 && p.x < HL.x2 && p.z > HL.z1 && p.z < HL.z2) || p.z > 50.4);
  }
  function tick({dt, pace, snap, now, hour}) {
    const t = shop.s.t, hours = hour >= WORK_FROM && hour < WORK_TO;
    if (H.train) trainDaySeen = dayOf(t);
    const tp = syncHulls(t, snap);
    placeTrans(t);
    // the train
    const sh = trainShift(t);
    train.visible = sh != null;
    if (sh != null) {
      train.position.z = sh;
      const g = placeGantry(t);
      wagonUnits.forEach((m, i) => { const s = unitSpot(i); m.position.set(s.x, s.y, s.z); seen(m, i < H.train.left); });
      if (g.unit != null) { const m = wagonUnits[g.unit]; m.position.set(g.x, g.hy - 0.9, g.z - sh); }
    } else placeGantry(t);
    // the yard: the oldest sheets are taken into work first, the new ones lie on the next free rack
    const Lg = district.metalLedger(), lo = mod(Lg.came - Lg.rail - Lg.yard, METAL_YARD);
    for (let k = 0; k < METAL_YARD; k++) { const slot = (lo + k) % METAL_YARD; seen(yardUnits[slot], k < H.yard); }
    // the gate follows the hours and the trips of the transporter, and so does the light of the hall
    const want = gateWanted(hour) ? 1 : 0, dH = Math.max(0, t - tGate); tGate = t;
    if (gate.k !== want) { const step = snap ? 1 : dH / GATE_H; gate.k = want > gate.k ? Math.min(1, gate.k + step) : Math.max(0, gate.k - step); placeGate(); }
    hallLight.intensity += ((hours ? 38 : 6) - hallLight.intensity) * Math.min(1, snap ? 1 : dt * 2);
    const sm = hours ? lampIn : I.off;
    if (strips.material !== sm) strips.material = sm;
    // the table, the sparks at the weld
    const st = district.hullsStage();
    seen(tableSheet, st === 0 && (H.work > 0 || H.acc > 0 || H.working));
    const spark = H.working && st >= 1 && Math.floor(now / 90) % 2 === 0;
    sparks.forEach((m, k) => { seen(m, spark && staff[3 + k].mode === 'hall' && staff[3 + k].node === staff[3 + k].P.length - 1 && !staff[3 + k].moving); });
    seen(jigPlate, jigHull.shown === 0);
    moveStaff(dt, pace, snap, hours, t, tp);
    if (now - tBoards > 500) { boards(); tBoards = now; }
  }
  // the sparks of the two welders: one little box at each weld, lit while the shop works
  const sparks = [[160.2, 2.2, JG.z - 2.1], [164.0, 2.2, JG.z + 2.1]].map(([x, y, z]) => put(scene, x, y, z, 0.25, 0.25, 0.25, I.spark));
  sparks.forEach(m => seen(m, false));
  // bench only (?place=NAME): inside by the person door looking at the jig, at the south end of the yard looking north
  const place = name => name === 'hulls' ? {x: 154.2, y: 0, z: 32.6, yaw: -0.9} : name === 'yard' ? {x: 176, y: 0, z: 37.0, yaw: 0} : null;
  // the start: the jig, the places and the transporter are as the model says
  jigHull = idleHull(); setRole(jigHull, 'jig'); showStage(jigHull, district.hullsStage());
  for (let k = 0; k < Math.min(2, H.ready); k++) { const h = idleHull(); slotHull[k] = h; setRole(h, 'ready'); h.base = {...SLOT[k]}; showAll(h); }
  if (H.trip && !H.trip.in) { const h = idleHull(); setRole(h, 'trip'); tripHull = h; h.base = {...ONTRANS}; showAll(h); }
  placeGate(); placeTrans(shop.s.t); placeGantry(shop.s.t); syncHulls(shop.s.t, true); boards();
  if (H.trip) { const f = staff[6]; f.mode = 'cab'; }
  return {tick, label, can: () => false, use: () => '', place, boards, WAY: HULL_WAY, hall: HL, jig: JG, ready: RD, slots: SLOT, inside: {x1: IX1, x2: IX2, z1: IZ1, z2: IZ2},
    hulls, jigPlate, jigHull: () => jigHull, tripHull: () => tripHull, readyHulls: () => hulls.filter(h => h.role === 'ready' && h.g.visible), slotHull,
    yardUnits, wagonUnits, train, trainShift, gantry, gantryAt, gantryPose: () => gantry.userData.pose, gantryCab, transporter: trans, transPose, transSolid, LTOT,
    staff, crane, craneState, craneQueue: () => Q, gate, gateWanted, board: boardOut, planBoard, tableSheet, sparks, strips, hallLight, lines, trainText, doingOf, unitSpot, yardSpot, wallsOf: () => ({gate: GT, door: PD, hatch: HATCH})};
}
