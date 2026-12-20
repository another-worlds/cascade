// The shuttle works of the mayor's town, in the world (Misha's slice, a proposal). The numbers are
// `district-model.mjs`'s (`d.works`); this file only draws them, reads them out and gives the hand its part.
// - «Цех челноков» is a hall you walk into (a person door and, in the working hours, the open gate) with a pad in
//   front of it. Inside, on the slip, stands the hull in work, nose to the gate. The hull comes whole from the
//   hull shop next door (`hulls-scene.mjs`; with none on the slip the crews stand); here it is fitted by the
//   stages of the model (`STAGES`: the modules of the left side, of the right side, the wings, the tail, the
//   cabin), and under its deck are twelve bays: each module of the assembly shop that is fitted shows in its bay.
// - The way of a module: the hauler brings it from the pallet by the shop's cargo gate to the receiving door
//   (the trip is a state of the model, `d.works.trip`, so the hauler is where the clock says it is); at the door
//   it is tested; a good one goes to the racks, one with a hidden fault to the cage of returns, and from there
//   back to the gate of the assembly shop on the empty hauler; a carrier of a crew takes a good one from the rack
//   and walks it to the hull, where the crew fits it.
// - A finished shuttle is towed out through the gate to a place on the pad and stands there until the fleet
//   takes it at 18:00 and it lifts off.
// - The hand: E at the racks takes a module, E at the next empty bay fits it (`handTake`, `handFit`); it is the
//   same count the crews keep. Who may do this in the game (a job at the works) is not decided: on the bench,
//   whoever walked here.
// - The plan board on the east wall shows the stages, the bays, what the incoming test let through and when the
//   shuttle will be done; a card rises to the mayor when the cage of returns fills (`reject` in the model).
// - The people of the fleet (`WORKS_FLEET`, in blue vests, not of the crews and not on the budget) are in the hall in the
//   working hours while the works has a crew. The inspector tests at the stand while the hauler is unloaded and for an
//   hour after, stands by the nose of a finished shuttle that is towed out, and otherwise walks round the cage of
//   returns, the racks and the hull. The crane operator stands at a pendant post east of the slip and works the
//   overhead crane: what the fleet supplies (wings, tail with the engines, cabin) is lifted from its lot by the wall and
//   carried over the hull when the stage of the lot begins (by the model's clock, `CARRY_H`), and the crane goes back to rest.
// - With no hull on the slip the crews wait west of it, clear of the strip where the transporter of the hull shop backs
//   on; the carrier of the last crew meets the hauler at the receiving door and unloads it.
//
// Greybox simplifications, marked: what is hung on the hull (the wings, the tail with the engines, the cabin) lies
// staged by the east wall and is not counted by the model (it is the fleet's, in the price of the shuttle); the crane
// carries a copy of the lot, because the part itself appears on the hull with its stage, and the bench clock makes the
// carry fast (a model hour is six seconds at the pace of the bench); the crews walk at a human
// pace while the bench clock runs 600 times faster, so a carrier's trips are not counted one to one with the
// bays (the bays show the model's count); beyond the person door nobody is drawn; the loader of the assembly
// shop is not drawn carrying the pallet's modules; the pile at the dock ramp (`S.dock.arrived`) is cut here to
// what the dock will carry, so the picture does not show more than the model ships.
import { SHUTTLE_N, CREW_PEOPLE, CREW_RATE, WAGE_TOWN, SHUTTLE_PRICE, FLEET_H, HAUL_H, WORKS_STORE, STAGES, WORK_FROM, WORK_TO, WORKS_FLEET } from './district-model.mjs';
import { dayOf } from './manager-model.mjs';
import { LAND, HULL_PARTS } from './town-kit.mjs';

// the hauler's road: from the pallet by the shop's cargo gate along the north road, then down the lane between
// the training centre and the hall to the receiving door
export const ROAD = [[30, 19.2], [96, 19.2], [100.5, 24], [100.5, 60]];
const TOW_H = 1, LIFT_H = 1;   // the tow to the pad and the lift-off take this much of the model's hours
const GATE_H = 0.25;           // and the gate this much to roll up or down: it moves by the model's clock, like the tow, at any speed of the bench

export function buildShuttleWorks({THREE, scene, solids, blockers, S, text, INK, district, shop, camera, TK, pick}) {
  const K = S.kit, V3 = THREE.Vector3, D = district.d, W = D.works;
  const {ob, deco, wall, holed, many, sign, plate, OUT, NIGHT, lam, lampIn, glass} = K;
  const {M, outMat, put, box, seen, tag, paintBoard} = TK;
  const P = LAND.pad, H = LAND.hall, SL = LAND.slip, G = LAND.gate, RV = LAND.recv, PD = LAND.door;
  const T = 0.4, IX1 = H.x1 + T, IX2 = H.x2 - T, IZ1 = H.z1 + T, IZ2 = H.z2 - T, CEIL = 13.2;
  const basic = c => new THREE.MeshBasicMaterial({color: c});
  // inside paints keep their lamp light; the outside ones (`M`) follow the hour of the day
  const I = {wall: lam(0x8a949e), floor: lam(0x6c7278), steel: lam(0x4a545e), rack: lam(0x3f4850), crate: lam(0xb8c7d3), bad: lam(0xc9503c),
    frame: lam(0x39424c), plate: lam(0x8d97a1), kit: lam(0xa7b0b8), glass: lam(0x23323f), stripe: lam(0xe0783a), bench: lam(0x7a6a55),
    vest: lam(0xe0783a), fvest: lam(0x2f7fd0), fcap: lam(0xe8eef4), post: lam(0x59636d), legs: lam(0x2a2f36), skin: lam(0xc9a487), crane: lam(0xd8b23a), spark: basic(0xffe08a), slot: new THREE.MeshBasicMaterial({color: 0xf2b33d, transparent: true, opacity: 0.4}), ok: basic(0x54e08a), warn: basic(0xf2b33d), bad2: basic(0xff5a4a), off: lam(0x2a3036)};
  const gatePaint = outMat('tGate', 0x56616c);
  const set = (m, data) => { m.userData = {kind: 'town', ...data}; pick.push(m); return m; };

  // ---------- the pad, the hall you walk into, the sign and the board ----------
  deco(P.x1, -0.06, P.z1, P.x2, -0.01, P.z2, M.pad);
  {
    const mark = [];
    for (const {x, z} of LAND.slots) mark.push([x - 8.6, -0.012, z - 3.4, x + 10, -0.006, z - 3.25], [x - 8.6, -0.012, z + 3.25, x + 10, -0.006, z + 3.4], [x - 8.6, -0.012, z - 3.4, x - 8.45, -0.006, z + 3.4], [x + 9.85, -0.012, z - 3.4, x + 10, -0.006, z + 3.4]);
    for (const x of [G.x1 + 0.6, G.x2 - 0.75]) mark.push([x, -0.012, P.z1 + 14, x + 0.15, -0.006, H.z1]);   // the tow lane from the gate
    many(mark, K.line);
  }
  const holesN = [{a1: G.x1, a2: G.x2, y1: 0, y2: G.h}, {a1: PD.x1, a2: PD.x2, y1: 0, y2: 2.3}], holesW = [{a1: RV.z1, a2: RV.z2, y1: 0, y2: RV.h}];
  holed('x', H.z1, H.z1 + 0.12, H.x1, H.x2, 0, H.h, M.hall, holesN, {solid: false}); holed('x', H.z1 + 0.12, IZ1, H.x1, H.x2, 0, H.h, I.wall, holesN);
  ob(H.x1, 0, IZ2, H.x2, H.h, H.z2 - 0.12, I.wall); ob(H.x1, 0, H.z2 - 0.12, H.x2, H.h, H.z2, M.hall, {solid: false});
  holed('z', H.x1, H.x1 + 0.12, IZ1, IZ2, 0, H.h, M.hall, holesW, {solid: false}); holed('z', H.x1 + 0.12, IX1, IZ1, IZ2, 0, H.h, I.wall, holesW);
  ob(IX2, 0, IZ1, H.x2 - 0.12, H.h, IZ2, I.wall); ob(H.x2 - 0.12, 0, IZ1, H.x2, H.h, IZ2, M.hall, {solid: false});
  ob(IX1, CEIL, IZ1, IX2, H.h, IZ2, I.wall, {solid: false});                                   // the ceiling
  deco(H.x1 - 0.4, H.h, H.z1 - 0.4, H.x2 + 0.4, H.h + 0.8, H.z2 + 0.4, OUT.wallDark);          // the edge of the roof
  deco(IX1, -0.06, IZ1, IX2, -0.008, IZ2, I.floor);
  deco(G.x1 - 0.5, G.h + 0.2, H.z1 - 0.2, G.x2 + 0.5, G.h + 0.5, H.z1, NIGHT.lamp);
  deco(PD.x1 - 0.2, 2.4, H.z1 - 0.2, PD.x2 + 0.2, 2.55, H.z1, NIGHT.lamp);
  sign('ЦЕХ ЧЕЛНОКОВ', 24, 2.6, 127.5, 11.4, H.z1 - 0.12, 'n');
  const boardW = plate(11, 3.6, 260, 113, 6.0, H.z1 - 0.12, 'n');   // over the person door and clear of the gate
  // the light of the hall: strips under the ceiling and two lights, one on each side of the slip, so the sides of the hull are lit
  // (every light costs every paint of the bench: no more than these two)
  const truss = [], strip = [];
  for (let x = 110; x < IX2; x += 9) { strip.push([x - 0.25, CEIL - 0.1, IZ1 + 2, x + 0.25, CEIL, IZ2 - 2]); truss.push([x + 4.2, CEIL - 0.9, IZ1, x + 4.6, CEIL, IZ2]); }
  const strips = many(strip, lampIn);
  many(truss, I.steel);
  const hallLights = [-13, 13].map(dx => { const l = new THREE.PointLight(0xfff0dc, 0, 70, 1.0); l.position.set(SL.x + dx, 9.5, SL.z); scene.add(l); return l; });
  // the lines on the floor: round the slip, and the way from the receiving door to the racks
  many([[SL.x - 7.2, -0.007, SL.z - 9.8, SL.x + 7.2, -0.003, SL.z - 9.65], [SL.x - 7.2, -0.007, SL.z + 8.25, SL.x + 7.2, -0.003, SL.z + 8.4], [SL.x - 7.2, -0.007, SL.z - 9.8, SL.x - 7.05, -0.003, SL.z + 8.4], [SL.x + 7.05, -0.007, SL.z - 9.8, SL.x + 7.2, -0.003, SL.z + 8.4]], K.line);

  // ---------- the gate: a shutter that rolls up under the lintel ----------
  const gate = {k: 0, m: set(new THREE.Mesh(K.unit, gatePaint), {what: 'gate'}), s: {x1: G.x1, x2: G.x2, y1: 0, y2: G.h, z1: H.z1 + 0.13, z2: H.z1 + 0.27}};
  scene.add(gate.m); blockers.push(gate.m); solids.push(gate.s);
  deco(G.x1 - 0.3, G.h, IZ1, G.x2 + 0.3, G.h + 0.7, IZ1 + 0.5, I.steel);   // the box the shutter rolls into
  function placeGate() {
    const h = Math.max(0.25, G.h * (1 - gate.k));
    gate.m.scale.set(G.x2 - G.x1, h, 0.14); gate.m.position.set((G.x1 + G.x2) / 2, G.h - h / 2, H.z1 + 0.2);
    gate.s.y1 = G.h - h;   // rolled up past the head, it lets the body through
  }
  // (the gate is up in the working hours, for a tow, and while the transporter of the hull shop is on its trip to the slip and back)
  const gateWanted = hour => (W.crews > 0 && hour >= WORK_FROM && hour < WORK_TO) || hulls.some(h => h.state === 'tow') || !!D.hulls.trip;

  // ---------- the pallet by the cargo gate of the shop, where the modules for the works wait for the hauler ----------
  const B0 = LAND.bay;
  deco(B0.x - 2.2, -0.06, B0.z - 2.2, B0.x + 2.2, 0.12, B0.z + 2.2, M.frame);
  sign('МОДУЛИ ДЛЯ ЦЕХА ЧЕЛНОКОВ', 7, 0.9, B0.x, 2.7, B0.z - 2.25, 'n', INK.dim);
  deco(B0.x - 0.08, 0, B0.z - 2.3, B0.x + 0.08, 2.9, B0.z - 2.2, M.frame);
  const palletCrates = Array.from({length: 24}, (_, i) => put(scene, B0.x - 1.2 + (i % 4) * 0.85, 0.52 + Math.floor(i / 12) * 0.76, B0.z - 1.0 + (Math.floor(i / 4) % 3) * 0.85, 0.8, 0.7, 0.8, M.crate, {kind: 'town', what: 'pallet'}));
  pick.push(...palletCrates);
  // the returns of the works: the hauler brings them back and they lie here, beside the pallet
  const BK = LAND.back;
  deco(BK.x - 1.6, -0.06, BK.z - 1.6, BK.x + 1.6, 0.12, BK.z + 1.6, M.frame);
  sign('ВОЗВРАТ ЦЕХА ЧЕЛНОКОВ', 5, 0.7, BK.x, 2.4, BK.z - 1.65, 'n', INK.attention);
  deco(BK.x - 0.08, 0, BK.z - 1.7, BK.x + 0.08, 2.5, BK.z - 1.6, M.frame);
  const backCrates = Array.from({length: 18}, (_, i) => put(scene, BK.x - 0.85 + (i % 3) * 0.85, 0.52 + Math.floor(i / 9) * 0.76, BK.z - 0.85 + (Math.floor(i / 3) % 3) * 0.85, 0.8, 0.7, 0.8, M.bad, {kind: 'town', what: 'back'}));
  pick.push(...backCrates);

  // ---------- receiving: the test at the door, the racks of the store, the cage of returns ----------
  // the racks stand along the north wall, west of the gate: twelve columns, three shelves
  const RK = LAND.store, rackAt = i => ({x: RK.x + (i % 12) * 0.98, y: 0.47 + Math.floor(i / 12) * 0.92, z: RK.z});
  {
    const fr = [];
    for (let c = 0; c <= 12; c += 2) fr.push([RK.x - 0.52 + c * 0.98, 0, RK.z - 0.45, RK.x - 0.44 + c * 0.98, 2.9, RK.z + 0.45]);
    for (let l = 0; l < 3; l++) fr.push([RK.x - 0.52, 0.06 + l * 0.92, RK.z - 0.45, RK.x - 0.44 + 12 * 0.98, 0.1 + l * 0.92, RK.z + 0.45]);
    set(many(fr, I.rack), {what: 'store'});
    wall(RK.x - 0.52, 0, RK.z - 0.45, RK.x - 0.44 + 12 * 0.98, 2.9, RK.z + 0.45);
  }
  const storeCrates = Array.from({length: WORKS_STORE}, (_, i) => { const p = rackAt(i); return put(scene, p.x, p.y, p.z, 0.74, 0.7, 0.74, I.crate, {kind: 'town', what: 'store'}); });
  pick.push(...storeCrates);
  sign('СКЛАД МОДУЛЕЙ', 6, 0.8, RK.x + 5.4, 3.5, IZ1 + 0.02, 's', INK.dim);
  // the test stand by the receiving door: a bench with a frame over it, a lamp and a board on the west wall
  const TS = {x1: IX1 + 0.1, x2: IX1 + 1.3, z1: 63.2, z2: 66.2};
  set(ob(TS.x1, 0, TS.z1, TS.x2, 0.9, TS.z2, I.bench), {what: 'test'});
  for (const z of [TS.z1 + 0.1, TS.z2 - 0.2]) deco(TS.x1 + 0.5, 0.9, z, TS.x1 + 0.6, 2.2, z + 0.1, I.steel);
  deco(TS.x1 + 0.4, 2.2, TS.z1, TS.x1 + 0.7, 2.3, TS.z2, I.steel);
  const testCrate = set(put(scene, TS.x1 + 0.6, 1.25, (TS.z1 + TS.z2) / 2, 0.74, 0.7, 0.74, I.crate), {what: 'test'});
  const testLamp = set(put(scene, TS.x1 + 0.55, 2.45, (TS.z1 + TS.z2) / 2, 0.3, 0.3, 0.9, I.off), {what: 'test'});
  const testBoard = plate(3.2, 1.5, 300, IX1 + 0.02, 3.7, (TS.z1 + TS.z2) / 2, 'e');
  set(testBoard.mesh, {what: 'test'});
  sign('ВХОДНОЙ КОНТРОЛЬ', 3.2, 0.5, IX1 + 0.02, 4.8, (TS.z1 + TS.z2) / 2, 'e', INK.dim);
  // the cage of returns: what the test did not let through waits here for the way back to the assembly shop
  const CG = {x1: IX1 + 0.1, x2: IX1 + 3.1, z1: 68.6, z2: 72.6};
  {
    const fr = [];
    for (const [x, z] of [[CG.x2, CG.z1], [CG.x2, CG.z2], [CG.x1, CG.z1], [CG.x1, CG.z2]]) fr.push([x - 0.05, 0, z - 0.05, x + 0.05, 2.0, z + 0.05]);
    for (const y of [0.7, 1.4, 2.0]) fr.push([CG.x1, y - 0.03, CG.z1 - 0.03, CG.x2, y + 0.03, CG.z1 + 0.03], [CG.x1, y - 0.03, CG.z2 - 0.03, CG.x2, y + 0.03, CG.z2 + 0.03], [CG.x2 - 0.03, y - 0.03, CG.z1 + 1.1, CG.x2 + 0.03, y + 0.03, CG.z2]);
    many(fr, I.bad);
    wall(CG.x1, 0, CG.z1 - 0.05, CG.x2, 2, CG.z1 + 0.05); wall(CG.x1, 0, CG.z2 - 0.05, CG.x2, 2, CG.z2 + 0.05); wall(CG.x2 - 0.05, 0, CG.z1 + 1.1, CG.x2 + 0.05, 2, CG.z2);
  }
  const cageCrates = Array.from({length: 12}, (_, i) => set(put(scene, CG.x1 + 0.55 + (i % 3) * 0.86, 0.36 + Math.floor(i / 6) * 0.74, CG.z1 + 1.6 + (Math.floor(i / 3) % 2) * 0.9, 0.74, 0.7, 0.74, I.bad), {what: 'cage'}));
  const cageSign = sign('ВОЗВРАТ В СБОРОЧНЫЙ ЦЕХ', 3.6, 0.5, IX1 + 0.02, 2.9, (CG.z1 + CG.z2) / 2, 'e', INK.attention);
  set(cageSign.mesh, {what: 'cage'});

  // ---------- the shuttles: a hull of boxes; what is hung on it comes with the stages of the model ----------
  // the hull itself comes whole from the hull shop; the wings, the tail and the cabin come with the last three stages of
  // `STAGES`; a finished shuttle takes the paint of the fleet
  const HUNG = {wing: STAGES[3].at, tail: STAGES[4].at, cabin: STAGES[5].at};
  const PARTS = HULL_PARTS.map(([part, b, kind]) => [HUNG[part] || 0, b, kind]);
  // the twelve bays under the deck: six along the left side from the tail to the nose, then six along the right
  const BAY = Array.from({length: SHUTTLE_N}, (_, i) => ({side: i < 6 ? -1 : 1, x: -5 + (i % 6) * 2}));
  const bayWorld = i => ({x: SL.x + BAY[i].side * 1.35, z: SL.z - BAY[i].x});
  const hulls = [0, 1, 2, 3].map(i => {
    const g = new THREE.Group(); scene.add(g);
    const parts = PARTS.map(([a, b, kind]) => ({at: a, kind, m: box(g, b, I[kind])}));
    const mods = BAY.map(b => put(g, b.x, 1.15, b.side * 1.35, 0.8, 0.6, 0.8, I.crate));
    const solid = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0};
    solids.push(solid);
    tag(g, 'hull', {hull: i});
    mods.forEach((m, k) => { m.userData = {kind: 'town', what: 'bay', i: k, hull: i}; });
    return {i, g, parts, mods, solid, state: 'idle', pct: 0, n: 0, t0: 0, slot: -1, lifting: false};
  });
  const OUTSIDE = {frame: M.plate, plate: M.body, glass: M.glass, stripe: M.stripe};
  // (what the fleet supplies is hung by the crane: such a part is on the hull from the moment the crane lets it down, see `partHeld` below)
  let partHeld = () => false;
  function showHull(h, pct, n) {
    const done = pct >= 0.999;
    h.pct = pct; h.n = n;
    for (const p of h.parts) { seen(p.m, pct + 1e-9 >= p.at && !(!done && partHeld(p.at))); p.m.material = done ? OUTSIDE[p.kind] : I[p.kind]; }
    h.mods.forEach((m, k) => { seen(m, k < n); m.material = done ? M.crate : I.crate; });
  }
  // where a hull stands: nose to the north on the slip and in the gate (yaw π/2), nose to the east on the pad (yaw 0)
  function placeHull(h, x, z, y = 0, yaw = 0) {
    h.g.position.set(x, y, z); h.g.rotation.y = yaw;
    const on = h.state !== 'idle' && h.g.visible && y < 8, s = Math.abs(Math.sin(yaw));
    const b = s > 0.95 ? {x1: x - 2.6, x2: x + 2.6, z1: z - 9, z2: z + 7.5} : s < 0.05 ? {x1: x - 7.5, x2: x + 9, z1: z - 2.6, z2: z + 2.6} : {x1: x - 8, x2: x + 8, z1: z - 8, z2: z + 8};
    Object.assign(h.solid, b, {y1: on ? 0 : -9, y2: on ? 6 : -9});
  }
  let work = hulls[0];   // the hull in work stands on the slip; the ones that are done stand on the pad
  const onSlip = h => { h.state = 'work'; h.g.visible = true; showHull(h, 0, 0); placeHull(h, SL.x, SL.z, 0, Math.PI / 2); };
  onSlip(work);
  let seenBuilt = W.built, seenTaken = W.taken;
  const readyHulls = [];   // in the order they were finished
  // (four hulls are enough for the model: two on the pad, one in work, one more lifting off; should a count ever jump past
  // that, the one already in the sky is taken again rather than the scene stopping)
  const idleHull = () => hulls.find(h => h.state === 'idle') || hulls.find(h => h.state === 'lift') || readyHulls.shift() || hulls.find(h => h !== work);
  // the tow: out through the gate to the line of the place, then along it, turning the nose to the east
  function towAt(h, k) {
    // (the tug hooks on while the gate rolls up: the hull does not move for the first `GATE_H`)
    const to = LAND.slots[h.slot], a = SL.z - to.z, b = to.x - SL.x, u = Math.max(0, (k * TOW_H - GATE_H) / (TOW_H - GATE_H)), e = u * u * (3 - 2 * u), s = e * (a + b);
    if (s <= a) return {x: SL.x, z: SL.z - s, yaw: Math.PI / 2};
    const q = (s - a) / b;
    return {x: SL.x + b * q, z: to.z, yaw: Math.PI / 2 * (1 - q)};
  }
  function sendToSlot(h, snap) {
    const used = new Set(readyHulls.map(r => r.slot)), slot = LAND.slots.findIndex((_, k) => !used.has(k));
    h.slot = slot < 0 ? LAND.slots.length - 1 : slot;
    readyHulls.push(h);
    h.t0 = shop.s.t;
    showHull(h, 1, SHUTTLE_N);
    if (snap) { h.state = 'ready'; placeHull(h, LAND.slots[h.slot].x, LAND.slots[h.slot].z); } else h.state = 'tow';
  }
  // the model and the hall agree: what was built and what the fleet took since the last look
  function syncHulls(snap) {
    while (seenBuilt < W.built) { seenBuilt++; sendToSlot(work, snap); work = idleHull(); onSlip(work); }
    while (seenTaken < W.taken) {
      seenTaken++;
      const h = readyHulls.shift();
      if (!h) continue;
      if (snap) { h.state = 'idle'; h.lifting = false; h.g.visible = false; placeHull(h, 0, 0); } else if (h.state === 'tow') h.lifting = true; else { h.state = 'lift'; h.t0 = shop.s.t; }
    }
    for (const h of hulls) {
      if (h.state === 'tow') {
        const k = Math.min(1, (shop.s.t - h.t0) / TOW_H), p = towAt(h, k);
        placeHull(h, p.x, p.z, 0, p.yaw);
        if (k >= 1) { h.state = h.lifting ? 'lift' : 'ready'; h.lifting = false; h.t0 = shop.s.t; }   // (the fleet came while it was on its way)
      } else if (h.state === 'lift') {
        const k = Math.min(1, (shop.s.t - h.t0) / LIFT_H), to = LAND.slots[h.slot];
        placeHull(h, to.x, to.z, 120 * k * k);
        if (k >= 1) { h.state = 'idle'; h.g.visible = false; placeHull(h, 0, 0); }
      }
    }
    const pct = district.worksPct();
    if (work.state === 'work' && (Math.abs(work.pct - pct) > 1e-6 || work.n !== W.inHull)) showHull(work, pct, W.inHull);
    // the cradle of the next hull is rolled onto the slip when the finished shuttle has left the hall
    // (and the slip is empty until the transporter of the hull shop has brought the next hull: `W.hull`)
    const clear = W.hull === 1 && !hulls.some(h => h.state === 'tow' && h.g.position.z > H.z1 - 8);
    if (work.g.visible !== clear) { work.g.visible = clear; placeHull(work, SL.x, SL.z, 0, Math.PI / 2); }
  }
  // a bench started with a pad already holding shuttles (`?at=`): they stand where they should
  for (let k = 0; k < W.ready; k++) { const h = idleHull(); h.state = 'ready'; h.g.visible = true; h.slot = k; readyHulls.push(h); showHull(h, 1, SHUTTLE_N); placeHull(h, LAND.slots[k].x, LAND.slots[k].z); }
  if (W.ready) { work = idleHull(); onSlip(work); }
  for (const h of hulls) if (h.state === 'idle') { h.g.visible = false; placeHull(h, 0, 0); }
  // the next empty bay shows as a pale outline of a module in the hull: that is where the hand fits one
  const slot = set(put(scene, 0, 1.15, 0, 0.8, 0.6, 0.8, I.slot), {what: 'bay', i: 0});
  // the marks of the bays on the cradle: green for a fitted module, amber for the next
  const bayMarks = BAY.map((b, i) => { const w = bayWorld(i); return set(put(scene, SL.x + b.side * 2.63, 0.4, w.z, 0.06, 0.5, 0.7, I.off), {what: 'bay', i}); });
  // the empty slip: a plate on the floor the eyes can read while the next hull is on its way
  const slipPlate = set(put(scene, SL.x, 0.02, SL.z - 0.75, 5.2, 0.04, 16.5, I.off), {what: 'slip'});

  // ---------- what is hung on the hull, staged by the east wall: each lot leaves when its stage is reached ----------
  // (the lots are laid out anew for every hull that comes to the slip)
  // `drop`: where the crane lowers the lot over the hull (z from the middle of the slip, the height of the foot of the load)
  const KIT = [
    [3, 'крылья', [[138, 0.9, 67.2, 143, 1.2, 71.2], [143.6, 0.9, 67.2, 148.6, 1.2, 71.2], [138.4, 0, 68, 138.7, 0.9, 70.4], [142.3, 0, 68, 142.6, 0.9, 70.4], [144, 0, 68, 144.3, 0.9, 70.4], [147.9, 0, 68, 148.2, 0.9, 70.4]], {dz: 1, base: 2.7, n: 2}],
    [4, 'оперение и двигатели', [[145.6, 0, 57, 146.8, 1.8, 59.4], [147.2, 0, 57, 148.4, 1.8, 59.4]], {dz: 7.9, base: 3.8}], [5, 'кабина', [[146, 0, 60.4, 148.4, 0.6, 62.8], [146.2, 0.6, 60.6, 148.2, 1.5, 62.6]], {dz: -7.2, base: 4.3}],
  ].map(([st, name, boxes, drop]) => {
    const g = new THREE.Group(); scene.add(g);
    const paint = (b, k) => st === 5 && k === 1 ? I.glass : b[4] - b[1] < 0.4 || k < 2 ? I.kit : I.steel;
    boxes.forEach((b, k) => box(g, b, paint(b, k)));
    tag(g, 'kit', {st, name});
    const bb = boxes.reduce((a, b) => ({x1: Math.min(a.x1, b[0]), x2: Math.max(a.x2, b[3]), z1: Math.min(a.z1, b[2]), z2: Math.max(a.z2, b[5]), top: Math.max(a.top, b[4])}), {x1: 1e9, x2: -1e9, z1: 1e9, z2: -1e9, top: 0});
    const solid = {x1: bb.x1, x2: bb.x2, z1: bb.z1, z2: bb.z2, y1: 0, y2: bb.top}; solids.push(solid);
    // the copy the crane carries (its foot at y = 0 of its own, round the middle of the lot); shown only during the carry
    const cx = (bb.x1 + bb.x2) / 2, cz = (bb.z1 + bb.z2) / 2, load = new THREE.Group(); scene.add(load);
    boxes.forEach((b, k) => { if (k < (drop.n ?? boxes.length)) box(load, [b[0] - cx, b[1], b[2] - cz, b[3] - cx, b[4], b[5] - cz], paint(b, k)); });   // (the trestles of the wings stay behind)
    load.visible = false;
    return {st, name, g, solid, top: bb.top, cx, cz, load, drop};
  });
  sign('НАВЕСНОЕ: КРЫЛЬЯ, ОПЕРЕНИЕ, КАБИНА · ПОСТАВКА ФЛОТА', 9, 0.5, 143.2, 4.4, IZ2 - 0.02, 'n', INK.dim);

  // ---------- the foreman's corner and the plan board ----------
  ob(144.2, 0, 51.0, 147.2, 0.78, 52.2, I.bench);
  ob(145.2, 0, 52.9, 145.9, 0.5, 53.6, I.steel);
  const planBoard = plate(9.6, 4.8, 720, IX2 - 0.02, 4.1, 55.6, 'w');   // (a canvas of 1440 × 720: the third number is its height)
  set(planBoard.mesh, {what: 'plan'});
  sign('ГРАФИК СБОРКИ', 9.6, 0.7, IX2 - 0.02, 6.95, 55.6, 'w', INK.dim);

  // ---------- the bridge crane: it stands over the bay in work ----------
  many([[IX1, 10.4, IZ1, IX1 + 0.5, 10.9, IZ2], [IX2 - 0.5, 10.4, IZ1, IX2, 10.9, IZ2]], I.steel);
  // The bridge runs along z on the rails, the trolley along x on the bridge, the hook hangs on its rope under the trolley.
  // At rest the trolley is over the slip and the hook is up; a carry (below) takes the hook to a lot and to the hull and back.
  const crane = new THREE.Group(); scene.add(crane);
  box(crane, [IX1 + 0.1, 10.9, -0.45, IX2 - 0.1, 11.6, 0.45], I.crane);
  const trolley = new THREE.Group(); crane.add(trolley); trolley.position.x = SL.x;
  box(trolley, [-0.7, 10.3, -0.6, 0.7, 10.9, 0.6], I.steel);
  const REST_Y = 7.1, UP_Y = 8.8, SLING = 0.8;   // the foot of the hook block at rest and when it travels loaded; the sling from the hook to the top of a load
  const rope = put(trolley, 0, 0, 0, 0.08, 1, 0.08, I.steel);
  const hook = new THREE.Group(); trolley.add(hook);
  box(hook, [-0.25, 0, -0.25, 0.25, 0.3, 0.25], I.crane); box(hook, [-0.06, -0.35, -0.06, 0.06, 0, 0.06], I.steel);
  const sling = box(hook, [-0.03, -SLING, -0.03, 0.03, -0.35, 0.03], I.steel); sling.visible = false;
  tag(crane, 'crane');
  KIT.forEach(k => tag(k.load, 'crane', {carry: k.st}));
  crane.position.z = SL.z;
  const hookAt = y => { hook.position.y = y; const top = y + 0.3; rope.scale.y = 10.3 - top; rope.position.y = (10.3 + top) / 2; };
  hookAt(REST_Y);
  // the pendant post east of the slip, where the operator stands (clear of the wing tip, of the lots and of every way the body walks)
  const POST = {x: SL.x + 7.9, z: SL.z};
  ob(POST.x - 0.55, 0, POST.z - 0.25, POST.x - 0.3, 1.1, POST.z + 0.25, I.post);
  deco(POST.x - 0.6, 1.1, POST.z - 0.22, POST.x - 0.25, 1.4, POST.z + 0.22, I.steel);
  const postLamp = deco(POST.x - 0.62, 1.2, POST.z - 0.08, POST.x - 0.6, 1.3, POST.z + 0.08, I.off);
  // The carry: when the stage of a lot begins the lot is taken off the wall (the lot itself is hidden by the rule below, so a copy of it stands where it
  // stood), the crane goes over it, lowers the hook, lifts the load, carries it over the hull, lowers it, lets it go and goes back to rest.
  // It runs on the model's clock (`CARRY_H`, a fixed time: no jump at any speed of the bench) in seven legs, each one eased, and a bench at the
  // pace of the snap shows no carry. The part itself is on the hull from the stage on (the rule that every part is seen once the percent has reached it).
  const CARRY_H = 0.6, LEG = [0.2, 0.1, 0.08, 0.28, 0.07, 0.05, 0.22];   // the shares of the carry: to the lot, down, up, to the hull, down, up, to rest
  const carry = {lot: null, t0: 0, k: 0, wp: null, vmax: 0, load: null};   // `wp`: the points of the hook; `load`: where the load is now
  const pending = [];                                                       // lots taken off the wall that wait for the crane
  // a part of the hull that the crane has not brought yet: its lot is still on the wall at the look its stage began, waits for the crane, or hangs on the hook
  partHeld = at => { const k = KIT.find(x => STAGES[x.st].at === at); return !!k && W.hull === 1 && (k.g.visible || pending.some(p => p.lot === k && p.hull === W.built) || (carry.lot === k && k.load.visible)); };
  let restZ = crane.position.z;                                             // where the bridge stands at rest: over the bay in work
  const legAt = k => { let c = 0; for (let i = 0; i < LEG.length; i++) { if (k < c + LEG[i] || i === LEG.length - 1) return {i, u: Math.max(0, Math.min(1, (k - c) / LEG[i]))}; c += LEG[i]; } };
  function startCarry(lot) {
    const a = {x: lot.cx, y: UP_Y, z: lot.cz}, d = {x: SL.x, y: UP_Y, z: SL.z + lot.drop.dz};
    const rest = {x: SL.x, y: REST_Y, z: restZ};
    carry.wp = [rest, a, {x: lot.cx, y: lot.top + SLING, z: lot.cz}, a, d, {x: SL.x, y: lot.drop.base + lot.top + SLING, z: d.z}, d, rest];
    carry.vmax = Math.max(...LEG.map((s, i) => 1.5 * Math.hypot(carry.wp[i + 1].x - carry.wp[i].x, carry.wp[i + 1].y - carry.wp[i].y, carry.wp[i + 1].z - carry.wp[i].z) / s / CARRY_H));   // (m per model hour)
    carry.lot = lot; carry.t0 = shop.s.t; carry.k = 0;
  }
  function endCarry() {
    if (carry.lot) { carry.lot.load.visible = false; carry.lot = null; }
    sling.visible = false; carry.load = null;
    trolley.position.x = SL.x; hookAt(REST_Y);
  }
  function craneTick(dt, pace, snap) {
    // the bridge follows the bay in work at rest (a metre a second, as a person walks)
    const zc = bayWorld(Math.min(SHUTTLE_N - 1, W.inHull)).z;
    restZ += Math.max(-dt * pace, Math.min(dt * pace, zc - restZ)) * (snap ? 1e3 : 1);
    if (Math.abs(restZ - zc) < 0.02 || snap) restZ = zc;
    if (snap) { pending.length = 0; endCarry(); }
    if (carry.lot && shop.s.t - carry.t0 >= CARRY_H) endCarry();
    while (!carry.lot && pending.length) { const p = pending.shift(); if (p.hull === W.built && W.hull === 1) startCarry(p.lot); }   // (a lot of a hull that has gone is not carried)
    const lot = carry.lot;
    if (!lot) { crane.position.z = restZ; postLamp.material = I.off; return; }
    const k = carry.k = Math.max(0, Math.min(1, (shop.s.t - carry.t0) / CARRY_H)), {i, u} = legAt(k), e = u * u * (3 - 2 * u);
    const wp = carry.wp, A = i === 0 ? {x: wp[0].x, y: wp[0].y, z: restZ} : wp[i], B = i === wp.length - 2 ? {x: wp[7].x, y: wp[7].y, z: restZ} : wp[i + 1];   // (the rest of the bridge may still be moving on)
    const x = A.x + (B.x - A.x) * e, y = A.y + (B.y - A.y) * e, z = A.z + (B.z - A.z) * e;
    trolley.position.x = x; crane.position.z = z; hookAt(y);
    const L = lot.load;
    L.visible = k < LEG[0] + LEG[1] + LEG[2] + LEG[3] + LEG[4] - 1e-9 && !full();   // let go when it is down on the hull (or the hull is done: the part is on it)
    const hooked = i >= 2 && i <= 4 && L.visible;
    sling.visible = hooked;
    if (hooked) L.position.set(x, y - SLING - lot.top, z); else L.position.set(lot.cx, 0, lot.cz);
    if (!L.visible) carry.load = null; else carry.load = {x: L.position.x, y: L.position.y, z: L.position.z};
    postLamp.material = I.ok;
  }
  const craneState = () => {
    const L = carry.lot;
    return {carrying: !!L, lot: L ? L.name : null, st: L ? L.st : null, k: carry.k, load: carry.load, hooked: !!L && sling.visible, vmax: carry.vmax, hook: {x: trolley.position.x, y: hook.position.y, z: crane.position.z},
      rest: {x: SL.x, y: REST_Y, z: restZ}, atRest: !L && trolley.position.x === SL.x && hook.position.y === REST_Y && Math.abs(crane.position.z - restZ) < 1e-9 && KIT.every(k => !k.load.visible) && !sling.visible, pending: pending.length};
  };

  // ---------- the crews: a carrier walks the modules from the racks to the hull, a fitter stands at the bay ----------
  // everybody keeps to the ways of the hall: from the person door past the racks to the west side of the slip,
  // and round the nose to the east side
  const AISLE = 54.6, DOOR = {x: (PD.x1 + PD.x2) / 2, z: H.z1 - 1.0};
  const Wd = {x: DOOR.x, z: IZ1 + 0.9}, Wa = {x: DOOR.x + 0.4, z: AISLE}, Wn = {x: SL.x - 3.3, z: AISLE}, Nn = {x: SL.x - 3.3, z: 51.9}, En = {x: SL.x + 3.3, z: 51.9};
  const HOME = {kind: 'home', p: DOOR};
  const rackSt = i => ({kind: 'rack', p: {x: RK.x + ((i * 5 + 3) % 12) * 0.98, z: RK.z + 1.3}});
  const baySt = (i, dz = 0) => ({kind: 'bay', i, dz, side: BAY[i].side, p: {x: SL.x + BAY[i].side * 3.3, z: bayWorld(i).z + dz}});
  // the receiving door: the carrier of the last crew meets the hauler here; and the places where the crews wait for a hull
  // (west of the slip and clear of the strip the transporter of the hull shop backs on: x = SL.x ± 3.4, z from 53 to 69)
  const RECV = {kind: 'recv', p: {x: IX1 + 1.9, z: (RV.z1 + RV.z2) / 2}};
  const waitSt = i => ({kind: 'wait', i, p: {x: SL.x - 8.4 - (i % 2) * 1.5, z: 56.4 + (Math.floor(i / 2) % 3) * 1.5}});
  const STERN = 71.4, OUTX = SL.x + 3.9;   // the way round the stern of the hull for the ones standing east of it: out of the strip at once, then south of it
  const toSpine = s => s.kind === 'home' ? [Wd, Wa, Wn] : s.kind === 'rack' ? [{x: s.p.x, z: AISLE}, Wn] : s.side < 0 ? [Wn] : [En, Nn, Wn];
  // from a waiting place to the other station, without the spine at the corner of the slip (it lies in the strip)
  const fromWait = (o, w) => o.kind === 'home' ? [Wa, Wd] : o.kind === 'rack' ? [{x: o.p.x, z: AISLE}]
    : o.kind === 'bay' && o.side > 0 ? [{x: SL.x - 3.9, z: STERN}, {x: OUTX, z: STERN}, {x: OUTX, z: o.p.z}] : [];
  function route(a, b) {
    if (a.kind === 'wait' || b.kind === 'wait') {
      const w = b.kind === 'wait' ? b : a, o = w === b ? a : b, via = fromWait(o, w);
      return w === b ? [...via.slice().reverse(), b.p] : [...via, b.p];
    }
    if (a.kind === 'recv' || b.kind === 'recv') {
      // the receiving door lies in the open west part of the hall: straight to it, the ones east of the hull round the nose
      const r = b.kind === 'recv' ? b : a, o = r === b ? a : b, via = o.kind === 'home' ? [Wd, Wa] : o.kind === 'bay' && o.side > 0 ? [{x: OUTX, z: o.p.z}, {x: OUTX, z: 51.9}, Nn] : [];
      return r === b ? [...via, b.p] : [...via.slice().reverse(), b.p];
    }
    if ((a.kind === 'bay' && b.kind === 'bay' && a.side === b.side) || (a.kind === 'rack' && b.kind === 'rack')) return [b.p];
    const up = toSpine(a), down = toSpine(b).reverse();   // both hold the corner by the slip: `up` ends with it, `down` starts with it
    const mid = a.kind !== 'bay' && b.kind !== 'bay' ? [...up.slice(0, -1), ...down.slice(1)] : [...up, ...down.slice(1)];   // (between the door and the racks nobody goes round by the slip)
    return [...mid, b.p];
  }
  const crew = Array.from({length: CREW_PEOPLE * 3}, (_, i) => {
    const g = new THREE.Group(); scene.add(g);
    put(g, 0, 0.41, 0, 0.32, 0.82, 0.2, I.legs); put(g, 0, 1.18, 0, 0.42, 0.7, 0.26, I.vest); put(g, 0, 1.68, 0, 0.26, 0.26, 0.26, I.skin); put(g, 0, 1.85, 0, 0.3, 0.1, 0.3, I.crane);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.27, 1.42, 0); g.add(a); put(a, 0, -0.27, 0, 0.08, 0.56, 0.08, I.vest); return a; });
    const crate = put(g, 0, 1.12, 0.42, 0.6, 0.5, 0.6, I.crate);
    tag(g, 'crew', {i});
    g.position.set(DOOR.x, 0, DOOR.z); g.visible = false; seen(crate, false);
    return {i, g, arms, crate, team: Math.floor(i / CREW_PEOPLE), carrier: i % CREW_PEOPLE === 0, phase: i * 1.3, at: HOME, path: [], wait: 0, loaded: false, doing: 'дома'};
  });
  // one step along the path of a figure (a crew's or the fleet's)
  function follow(f, dt, pace, snap, speed = 1) {
    const g = f.g.position;
    f.moving = false;
    if (f.path.length) {
      if (snap) { const e = f.path.at(-1); g.x = e.x; g.z = e.z; f.path.length = 0; }
      else {
        const p = f.path[0], dx = p.x - g.x, dz = p.z - g.z, d = Math.hypot(dx, dz), v = 1.4 * speed * pace * dt;
        if (d <= v) { g.x = p.x; g.z = p.z; f.path.shift(); } else { g.x += dx / d * v; g.z += dz / d * v; f.g.rotation.y = Math.atan2(dx, dz); }
        f.moving = true;
      }
    }
  }
  // the carrier of the last working crew meets the hauler at the receiving door: he sets out when it does (`MEET_H`: the road takes as long as a man needs from the far bay),
  // stands there while its modules are tested one after another, and then goes back to carrying
  const MEET_H = HAUL_H;
  const unloadingNow = () => !!W.trip && !W.trip.in && W.trip.done != null;
  const meeting = () => W.crews > 0 && !!W.trip && !W.trip.in && shop.s.t >= W.trip.t1 - MEET_H;
  function moveCrew(dt, pace, snap, hour) {
    const hours = hour >= WORK_FROM && hour < WORK_TO, n = W.crews * CREW_PEOPLE, next = Math.min(SHUTTLE_N - 1, W.inHull);
    // (a new way starts from the station the figure was bound for, as it was; but one already west of the strip of the transporter, on its way,
    // is turned from where it stands, so that it does not go round by the corner of the slip to a place that lies west)
    const go = (f, st) => {
      const g = f.g.position, west = f.path.length > 0 && g.x < SL.x - 3.7;
      f.path = west && st.kind === 'wait' ? [st.p] : west && (st.kind === 'recv' || st.kind === 'rack' || st.kind === 'home') ? route({kind: 'rack', p: {x: g.x, z: g.z}}, st) : route(f.at, st);
      f.at = st;
    };
    const unloader = hours && meeting() ? crew[(W.crews - 1) * CREW_PEOPLE] : null, T = W.trip;
    for (const f of crew) {
      const should = hours && f.i < n, bay = Math.min(SHUTTLE_N - 1, next + f.team), hold = district.worksHold();
      f.moving = false;
      if (!should) {
        if (f.at.kind !== 'home') { f.loaded = false; f.wait = 0; f.doing = 'идёт домой'; go(f, HOME); }
      } else if (f === unloader) {
        f.loaded = false; f.wait = 0;
        if (f.at !== RECV) go(f, RECV);
        f.doing = f.path.length ? 'идёт встречать тягач' : unloadingNow() ? `разгружает тягач: ${T.done} из ${T.n}` : 'ждёт тягач у приёмной двери';
      } else if (!W.hull) {
        // no hull on the slip: the transporter of the hull shop backs on to it, nobody stands there
        f.loaded = false; f.wait = 0;
        if (f.at.kind !== 'wait' || f.at.i !== f.i) go(f, waitSt(f.i));
        f.doing = f.path.length ? 'идёт ждать корпус' : 'ждёт корпус из цеха корпусов';
      } else if (!f.carrier) {
        // the fitter stands at the bay in work, and moves on with it
        f.doing = W.working ? `ставит модуль в отсек ${bay + 1}` : 'стоит: ' + (hold || 'ждёт');
        if (f.at.kind !== 'bay' || f.at.i !== bay || f.at.dz !== 0) go(f, baySt(bay));
      } else if (!W.working) {
        // nothing to carry: the carrier waits by the hull with empty hands
        f.loaded = false; f.wait = 0;
        if (f.at.kind !== 'bay' || f.at.i !== bay) go(f, baySt(bay, 1.1));
        f.doing = f.path.length ? 'идёт к корпусу' : 'стоит: ' + (hold || 'ждёт');
      } else if (!f.path.length) {
        // the carrier: to the racks, a module in the hands, to the bay, back
        f.wait -= dt * pace;
        if (f.wait > 0) { /* takes it from the rack, or hands it over */ }
        else if (f.at.kind === 'rack' && !f.loaded) { f.loaded = true; f.wait = 1; f.doing = 'берёт модуль со склада'; }
        else if (f.at.kind === 'rack') { f.doing = `несёт модуль к отсеку ${bay + 1}`; go(f, baySt(bay, 1.1)); }
        else if (f.loaded) { f.loaded = false; f.wait = 1.5; f.doing = `подаёт модуль в отсек ${f.at.i + 1}`; }
        else { f.doing = 'идёт к складу за модулем'; go(f, rackSt(f.i + Math.floor(f.phase))); }
      }
      follow(f, dt, pace, snap);
      const home = f.at.kind === 'home' && !f.path.length;
      f.g.visible = !home;
      seen(f.crate, f.loaded && !home);
      f.phase += dt * (f.moving ? 7 : 5) * pace;
      const busy = !f.moving && should && ((W.working && f.at.kind === 'bay' && !f.carrier) || (f === unloader && f.at === RECV && unloadingNow()));
      if (!f.moving && f.at.kind === 'bay') f.g.rotation.y = f.at.side < 0 ? Math.PI / 2 : -Math.PI / 2;   // at the hull, facing it
      else if (!f.moving && (f.at.kind === 'rack' || f.at.kind === 'wait')) f.g.rotation.y = Math.PI;      // at the rack, facing it; waiting, facing the gate
      else if (!f.moving && f.at.kind === 'recv') f.g.rotation.y = -Math.PI / 2;                           // at the door, facing the hauler
      f.arms.forEach((a, k) => { a.rotation.x = f.loaded ? -1.3 : f.moving ? 0.35 * Math.sin(f.phase + k * Math.PI) : busy ? -(0.9 + 0.3 * Math.sin(f.phase + k * 1.7)) : -0.05; });
    }
  }

  // ---------- the people of the fleet: the inspector at the door, the crane operator at the pendant post ----------
  // (they are of the fleet's books: `WORKS_FLEET`; in the hall in the working hours while the works has a crew, in blue vests)
  const Pn = {x: SL.x + 6.5, z: 52.0}, W2 = {x: SL.x - 5.5, z: AISLE};   // the corner east of the nose and the end of the aisle: never through the strip of the transporter
  const FL = {
    test: {kind: 'test', west: true, face: -Math.PI / 2, p: {x: TS.x2 + 1.1, z: (TS.z1 + TS.z2) / 2}},
    cage: {kind: 'cage', west: true, face: -Math.PI / 2, p: {x: CG.x2 + 1.4, z: CG.z1 + 2.0}},
    rack: {kind: 'rackF', west: true, face: Math.PI, p: {x: RK.x + 4 * 0.98, z: RK.z + 1.3}},
    hull: {kind: 'hullF', west: true, face: Math.PI / 2, p: {x: SL.x - 7.2, z: SL.z + 1}},
    nose: {kind: 'noseF', west: true, face: Math.PI / 2, p: {x: SL.x - 7.2, z: 54.4}},
    post: {kind: 'postF', west: false, face: -Math.PI / 2, p: {x: POST.x, z: POST.z}},
  };
  const upF = s => s.kind === 'home' ? [Wd, Wa] : s.kind === 'postF' ? [Pn, En, Nn, W2] : [];
  const routeF = (a, b) => a.west && b.west ? [b.p] : [...upF(a), ...upF(b).slice().reverse(), b.p];
  const TOUR = [FL.rack, FL.hull, FL.cage];
  const tourTo = st => st === FL.rack ? 'к стеллажам' : st === FL.cage ? 'к клетке возврата' : W.hull ? 'к корпусу' : 'к пустому стапелю';
  const fleet = WORKS_FLEET.map((p, i) => {
    const g = new THREE.Group(); scene.add(g);
    put(g, 0, 0.41, 0, 0.32, 0.82, 0.2, I.legs); put(g, 0, 1.18, 0, 0.42, 0.7, 0.26, I.fvest); put(g, 0, 1.68, 0, 0.26, 0.26, 0.26, I.skin); put(g, 0, 1.85, 0, 0.3, 0.1, 0.3, I.fcap);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.27, 1.42, 0); g.add(a); put(a, 0, -0.27, 0, 0.08, 0.56, 0.08, I.fvest); return a; });
    tag(g, 'fleet', {i});
    g.position.set(DOOR.x, 0, DOOR.z); g.visible = false;
    return {i, name: p.name, role: p.role, g, arms, phase: 2 + i * 1.9, at: HOME, path: [], wait: 0, stop: 0, moving: false, doing: 'дома'};
  });
  const tourText = st => st === FL.rack ? `у стеллажей, на складе ${W.store} из ${WORKS_STORE}` : st === FL.cage ? `у клетки возврата, в ней ${W.cage}` : W.hull ? `у корпуса, в нём ${W.inHull} из ${SHUTTLE_N} модулей` : 'у пустого стапеля';
  function moveFleet(dt, pace, snap, hour) {
    const here = hour >= WORK_FROM && hour < WORK_TO && W.crews > 0, T = W.trip, L = W.lastIn, st = district.worksStage();
    for (const f of fleet) {
      const go = s => { f.path = routeF(f.at, s); f.at = s; };
      let want = null, busy = false;
      if (!here) { if (f.at !== HOME) { f.doing = 'идёт домой'; go(HOME); } }
      else if (f.i === 0) {
        // the inspector: at the stand while the hauler is unloaded (he is there as it comes) and for an hour after; by the nose of a shuttle that is towed out; else the round
        const coming = !!T && !T.in && shop.s.t >= T.t1 - MEET_H, unl = unloadingNow(), after = !!L && shop.s.t - L.t < 1;
        const tow = hulls.some(h => h.state === 'tow' && h.g.position.z > H.z1 - 2);
        if (coming || unl || after) {
          want = FL.test; busy = unl || after;
          f.doing = unl ? `проверяет модули: ${T.done} из ${T.n}` : after ? `оформляет приёмку партии: ${L.n}, в возврат ${L.rej}` : 'ждёт тягач у входного контроля';
        } else if (tow) { want = FL.nose; busy = true; f.doing = `принимает челнок № ${W.built}`; }
        else {
          if (!TOUR.includes(f.at)) { want = TOUR[f.stop]; f.wait = 4.5; }
          else if (!f.path.length) { f.wait -= dt * pace; if (f.wait <= 0) { f.stop = (f.stop + 1) % TOUR.length; want = TOUR[f.stop]; f.wait = 4.5; } }
          f.doing = 'обходит цех: ' + (f.path.length || want ? 'идёт ' + tourTo(want || f.at) : tourText(f.at));
        }
      } else {
        // the crane operator: at the post, the hands on the pendant while the crane works
        want = FL.post;
        const nxt = KIT.find(k => k.st > st), cs = craneState();
        busy = cs.carrying;
        f.doing = f.path.length ? 'идёт к пульту крана' : cs.carrying ? `ведёт кран: ${cs.lot} на стапель` : !W.hull ? 'кран стоит: корпуса на стапеле нет' : nxt ? `ждёт этапа «${STAGES[nxt.st].name}»: ${nxt.name}` : 'кран стоит: всё навесное на корпусе';
      }
      if (want && f.at !== want) go(want);
      follow(f, dt, pace, snap);
      const home = f.at === HOME && !f.path.length;
      f.g.visible = !home;
      f.phase += dt * (f.moving ? 6 : 4) * pace;
      if (!f.moving && f.at.face != null) f.g.rotation.y = f.at.face;
      busy = busy && !f.moving;
      f.arms.forEach((a, k) => { a.rotation.x = f.moving ? 0.3 * Math.sin(f.phase + k * Math.PI) : busy ? -(0.7 + 0.3 * Math.sin(f.phase + k * 1.7)) : -0.05; });
    }
  }

  // the sparks of the fitters at their bay: a small bright box that flickers while a crew works (not for the eyes to pick)
  const sparks = [0, 1, 2].map(() => { const m = put(scene, 0, 1.75, 0, 0.2, 0.2, 0.2, I.spark); m.visible = false; m.raycast = () => {}; return m; });

  // ---------- the hauler: from the pallet by the gate to the receiving door of the works, along the road ----------
  const road = ROAD.map(([x, z]) => new V3(x, 0, z));
  const legs = road.slice(1).map((p, i) => p.distanceTo(road[i]));
  const roadLen = legs.reduce((a, b) => a + b, 0);
  const hauler = new THREE.Group(); scene.add(hauler);
  put(hauler, 0, 0.95, -0.7, 2.3, 0.3, 4.4, M.frame);
  put(hauler, 0, 1.55, 1.7, 2.3, 1.7, 1.7, M.haul); put(hauler, 0, 1.95, 2.56, 1.9, 0.7, 0.06, M.glass);
  for (const z of [-2.2, -0.6, 1.9]) for (const x of [-1.05, 1.05]) put(hauler, x, 0.4, z, 0.3, 0.8, 0.8, M.legs);
  for (const x of [-0.8, 0.8]) put(hauler, x, 1.0, 2.58, 0.4, 0.2, 0.05, NIGHT.lamp);
  const load = Array.from({length: 12}, (_, i) => put(hauler, -0.65 + (i % 2) * 1.3, 1.45 + Math.floor(i / 6) * 0.76, -2.6 + Math.floor((i % 6) / 2) * 1.2, 1.1, 0.7, 1.0, M.crate, {kind: 'town', what: 'hauler'}));
  hauler.traverse(o => { if (!o.userData.kind) o.userData = {kind: 'town', what: 'hauler'}; });
  pick.push(hauler);
  const haulSolid = {x1: 0, x2: 0, y1: 0, y2: 2.4, z1: 0, z2: 0};
  solids.push(haulSolid);
  const along = s => {   // the point and the heading at s metres of the road
    let left = Math.max(0, Math.min(roadLen, s));
    for (let i = 0; i < legs.length; i++) {
      if (left <= legs[i] || i === legs.length - 1) { const k = legs[i] ? left / legs[i] : 0, a = road[i], b = road[i + 1]; return {x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z)}; }
      left -= legs[i];
    }
  };
  function placeHauler() {
    const t = W.trip;
    let s = 0, yaw = Math.atan2(road[1].x - road[0].x, road[1].z - road[0].z), loaded = false;
    if (t) {
      // (it is at the door a little before the first module is tested, and stands there while the modules leave its bed one by one:
      // `UNLOAD_H` of the model; then it turns and goes back)
      if (!t.in) { const k = Math.max(0, Math.min(1, (shop.s.t - t.t0) / (t.t1 - t.t0) / 0.95)); s = roadLen * k; loaded = true; const a = along(s); yaw = a.yaw; }
      else { const k = Math.max(0, Math.min(1, (shop.s.t - t.tu) / (t.t2 - t.tu))); s = roadLen * (1 - k); const a = along(s); yaw = a.yaw + Math.PI; }
    }
    const a = along(s);
    hauler.position.set(a.x, 0, a.z); hauler.rotation.y = yaw;
    // (out it carries the modules; back, what the cage of returns held: red crates)
    const nLoad = !t ? 0 : t.in ? t.back || 0 : t.n - (t.done || 0), red = !!t && t.in;
    load.forEach((m, i) => { seen(m, i < nLoad); const mat = red ? M.bad : M.crate; if (m.material !== mat) m.material = mat; });
    const c = Math.abs(Math.cos(yaw)) > 0.7, hx = c ? 1.3 : 2.6, hz = c ? 2.6 : 1.3;
    Object.assign(haulSolid, {x1: a.x - hx, x2: a.x + hx, z1: a.z - hz, z2: a.z + hz});
  }

  // ---------- the module in the hand ----------
  const inHand = put(camera, 0, -0.62, -0.82, 0.5, 0.4, 0.5, I.crate);   // held low before the body, so the eyes see over it
  inHand.visible = false;
  const full = () => W.inHull >= SHUTTLE_N;
  const can = u => u.what === 'store' ? (W.inHands ? W.store < WORKS_STORE : W.store > 0 && !full())
    : u.what === 'bay' && W.inHands === 1 && u.i === W.inHull && (u.hull == null || u.hull === work.i) && work.state === 'work';
  function use(u) {
    if (u.what === 'store') {
      if (W.inHands) return district.handBack() ? 'Модуль вернулся на склад.' : '';
      return district.handTake() ? `Модуль в руках: несите к отсеку ${W.inHull + 1}, у борта челнока.` : '';
    }
    if (u.what === 'bay' && W.inHands && u.i === W.inHull) {
      const n = u.i + 1;
      return district.handFit() ? `Модуль в отсеке ${n}: в корпусе ${W.inHull >= SHUTTLE_N || W.inHull === 0 ? SHUTTLE_N : W.inHull} из ${SHUTTLE_N}.` : '';
    }
    return '';
  }

  // ---------- the boards ----------
  const stageName = () => STAGES[district.worksStage()].name;
  const hhmm = t => { const h = ((t % 24) + 24) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`; };
  const etaText = () => { const hold = district.worksHold(), e = district.worksEta(); return hold && hold !== 'ночь, цех стоит до 06:00' ? `стоит: ${hold}` : e == null ? 'бригад нет' : `готовность: день ${dayOf(e)}, ${hhmm(e)}${W.store + W.inHull + W.queue + (W.trip && !W.trip.in ? W.trip.n : 0) < SHUTTLE_N ? ' — если модули придут' : ''}`; };
  let boardKey = '', planKey = '', testKey = '';
  function boards() {
    const pct = Math.round(district.worksPct() * 100), need = district.worksNeed();
    const onRoad = (W.trip && !W.trip.in ? W.trip.n - (W.trip.done || 0) : 0);
    const lines = ['ЦЕХ ЧЕЛНОКОВ', `бригад ${W.crews} · людей ${W.crews * CREW_PEOPLE} · ${W.crews * CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки`,
      `построено ${W.built} · ждут флот ${W.ready} · в работе ${W.inHull >= SHUTTLE_N ? 'готов, площадка занята' : pct + ' %'}`,
      `модулей в сутки: нужно ${need}, цех даёт ${D.feed}`, `склад ${W.store} · в пути ${onRoad} · у ворот ${W.queue} · флот берёт в ${FLEET_H}:00 по ${SHUTTLE_PRICE} кр`,
      D.feed < need ? INK.attention : INK.ok];
    const key = JSON.stringify(lines);
    if (key !== boardKey) { boardKey = key; paintBoard(boardW, lines, 2); }
    // the plan board inside: the stages, the bays, the incoming test, the forecast
    const st = district.worksStage(), plan = {n: W.built + 1, st, hull: W.inHull, store: W.store, tested: W.tested, rej: W.rejected, eta: etaText(), hand: W.byHand, hands: W.inHands};
    const pk = JSON.stringify(plan);
    if (pk !== planKey) {
      planKey = pk;
      planBoard.paint((g, Wd, Hd) => {
        g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
        g.strokeStyle = INK.line; g.lineWidth = 4; g.strokeRect(4, 4, Wd - 8, Hd - 8);
        text(g, `ЧЕЛНОК № ${plan.n} · ЭТАП: ${STAGES[st].name.toUpperCase()}`, 36, 76, 50, INK.calm, {weight: 600});
        STAGES.forEach((s, k) => {
          const x = 36 + Math.floor(k / 4) * 470, y = 150 + (k % 4) * 58, done = k < st || full();
          text(g, `${done ? '✓' : k === st ? '▶' : '·'} ${s.name}`, x, y, 36, done ? INK.ok : k === st ? INK.attention : INK.dim, {weight: k === st ? 600 : 400});
        });
        // the bays: the left side above, the right side below, the tail on the left
        text(g, 'ОТСЕКИ', 990, 130, 30, INK.dim, {weight: 600});
        for (let i = 0; i < SHUTTLE_N; i++) {
          const x = 990 + (i % 6) * 68, y = 152 + Math.floor(i / 6) * 68;
          g.fillStyle = i < plan.hull ? '#54e08a' : i === plan.hull ? '#f2b33d' : '#1d2730'; g.fillRect(x, y, 58, 58);
          text(g, String(i + 1), x + 29, y + 40, 28, i <= plan.hull ? '#0b1117' : INK.dim, {align: 'center', weight: 600});
        }
        text(g, `модулей в корпусе ${plan.hull} из ${SHUTTLE_N} · на складе ${plan.store}${plan.hand ? ` · руками поставлено ${plan.hand}` : ''}`, 36, 440, 36, INK.text);
        text(g, `входной контроль: проверено ${plan.tested}, возврат ${plan.rej}`, 36, 500, 36, plan.rej ? INK.attention : INK.text);
        text(g, plan.eta, 36, 574, 44, /^стоит|^бригад/.test(plan.eta) ? INK.attention : INK.ok, {weight: 600});
        text(g, `флот берёт готовые в ${FLEET_H}:00 · ${SHUTTLE_PRICE} кр за челнок`, 36, 650, 32, INK.dim);
      });
    }
    const L = W.lastIn, tk = JSON.stringify([W.tested, W.rejected, L]);
    if (tk !== testKey) {
      testKey = tk;
      testBoard.paint((g, Wd, Hd) => {
        const fit = (t, max) => Math.min(max, (Wd - 50) / (t.length * 0.56)), line = (t, y, c, o) => text(g, t, 24, Hd * y, fit(t, Hd * 0.15), c, o);
        g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
        g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, Wd - 6, Hd - 6);
        line(`проверено ${W.tested} · на склад ${W.tested - W.rejected}`, 0.26, INK.text, {weight: 600});
        line(`возврат ${W.rejected}: скрытый брак`, 0.52, W.rejected ? INK.attention : INK.dim, {weight: 600});
        line(L ? `последняя партия: ${L.n}, в возврат ${L.rej}` : 'партий ещё не было', 0.8, L && L.rej ? INK.attention : INK.dim);
      });
    }
  }

  // ---------- what the eyes read ----------
  const names = () => district.staffOf('shuttle');
  function label(u, near) {
    const pct = Math.round(district.worksPct() * 100), hold = district.worksHold();
    switch (u.what) {
      case 'hull': case 'bay': {
        const h = u.hull != null ? hulls[u.hull] : work;
        if (u.what === 'hull' && h !== work) return `Готовый челнок на площадке: флот заберёт в ${FLEET_H}:00 и заплатит ${SHUTTLE_PRICE} кр`;
        if (u.what === 'hull' || h !== work) return h !== work ? 'Модуль СМ-4 в отсеке готового челнока' : `Стапель: челнок № ${W.built + 1}, этап «${stageName()}», ${pct} % · модулей ${W.inHull} из ${SHUTTLE_N} · ${hold ? 'стоит: ' + hold : 'бригады работают'}`;
        if (!W.hull) return `Отсек ${u.i + 1}: корпуса на стапеле нет`;
        const n = u.i + 1;
        if (u.i < W.inHull) return `Отсек ${n}: модуль СМ-4 стоит`;
        if (u.i > W.inHull) return `Отсек ${n}: пуст, очередь после отсека ${W.inHull + 1}`;
        return W.inHands ? (near ? `Отсек ${n} · E — поставить модуль` : `Отсек ${n} — подойдите ближе`) : `Отсек ${n}: следующий. Модули — на складе у северной стены`;
      }
      case 'store': return `Склад модулей цеха челноков: ${W.store} из ${WORKS_STORE}` + (!near ? '' : W.inHands ? ' · E — вернуть модуль' : full() ? ' · корпус полон' : W.store ? ' · E — взять модуль' : '');
      case 'test': return `Входной контроль: проверено ${W.tested}, возврат ${W.rejected}` + (W.lastIn ? ` · последняя партия ${W.lastIn.n}, в возврат ${W.lastIn.rej}` : '');
      case 'slip': return `Стапель пуст: ${D.hulls.trip && !D.hulls.trip.in ? 'корпус № ' + (W.built + 1) + ' везут из цеха корпусов' : D.hulls.ready ? 'корпус готов в цехе корпусов, транспортёр выйдет в рабочие часы' : 'корпус № ' + (W.built + 1) + ' ещё в цехе корпусов, ' + Math.round(district.hullsPct() * 100) + ' %'}`;
      case 'cage': return `Возврат в сборочный цех: в клетке ${W.cage}, всего возвращено ${W.rejected}. Скрытый брак дают уставшие и неопытные руки; клетку увозит обратный рейс тягача`;
      case 'back': return `Возврат цеха челноков: ${D.dock.back} модулей со скрытым браком лежат у ворот сборочного цеха. Что с ними делать, на стенде не решено`;
      case 'crew': { const p = names()[u.i], f = crew[u.i]; return `${p ? p.name : 'Сборщик'} · бригада ${Math.floor(u.i / 2) + 1} цеха челноков · ${f.doing} · ${WAGE_TOWN.shuttle} кр в сутки`; }
      case 'kit': return `Навесное, ${u.name}: ждёт этапа «${STAGES[u.st].name}» · поставка флота, в цене челнока`;
      case 'plan': return `График сборки: челнок № ${W.built + 1}, этап «${stageName()}» · ${etaText()}`;
      case 'fleet': { const f = fleet[u.i]; return `${f.name} · ${f.role} · ${f.doing}`; }
      case 'crane': { const c = craneState(); return c.carrying ? `Кран несёт: ${c.lot} · этап «${STAGES[c.st].name}», ${c.hooked ? 'груз на крюке' : 'крюк идёт к грузу'} · навесное поставляет флот, в цене челнока` : 'Мостовой кран цеха челноков: стоит над отсеком в работе; навесное (крылья, оперение, кабину) он берёт со стены по этапам'; }
      case 'gate': return `Ворота цеха челноков: ${gate.k > 0.5 ? 'открыты' : 'закрыты'}, рабочие часы ${WORK_FROM}:00–${WORK_TO}:00 · рядом дверь для людей`;
      case 'pallet': return `У ворот цеха ждут вывоза для цеха челноков: ${W.queue}`;
      case 'hauler': return W.trip ? (W.trip.in ? (W.trip.back ? `Тягач модулей: везёт ${W.trip.back} возвратов к воротам сборочного цеха` : 'Тягач модулей: порожний, едет к воротам цеха') : W.trip.done != null ? `Тягач модулей: под разгрузкой у приёмной двери, на платформе ${W.trip.n - W.trip.done} из ${W.trip.n}` : `Тягач модулей: везёт ${W.trip.n} к цеху челноков, дорога ${HAUL_H} ч`) : 'Тягач модулей: ждёт модулей у ворот цеха';
      default: return null;
    }
  }

  let tGate = shop.s.t, kitSeen = false;
  function tick({dt, pace, snap, hour, now}) {
    syncHulls(snap);
    placeHauler();
    palletCrates.forEach((m, i) => seen(m, i < W.queue));
    storeCrates.forEach((m, i) => seen(m, i < W.store));
    cageCrates.forEach((m, i) => seen(m, i < W.cage));
    backCrates.forEach((m, i) => seen(m, i < D.dock.back));
    // the gate follows the hours of the works, and so does the light of the hall
    const want = gateWanted(hour) ? 1 : 0;
    const dH = Math.max(0, shop.s.t - tGate); tGate = shop.s.t;
    if (gate.k !== want) { const step = snap ? 1 : dH / GATE_H; gate.k = want > gate.k ? Math.min(1, gate.k + step) : Math.max(0, gate.k - step); placeGate(); }
    const lit = W.crews > 0 && hour >= WORK_FROM && hour < WORK_TO;
    for (const l of hallLights) l.intensity += ((lit ? 38 : 6) - l.intensity) * Math.min(1, snap ? 1 : dt * 2);
    const sm = lit ? lampIn : I.off;
    if (strips.material !== sm) strips.material = sm;
    moveCrew(dt, pace, snap, hour);
    moveFleet(dt, pace, snap, hour);
    // the kit that is still to be fitted: a lot leaves the wall when its stage begins, and the crane takes a copy of it (never at the first look: the bench
    // may have opened with a hull half fitted); the crane over the bay in work; the marks of the bays
    const st = district.worksStage(), done = full();
    for (const k of KIT) {
      const on = W.hull === 1 && !done && st < k.st;
      if (k.g.visible !== on) {
        if (!on && W.hull === 1 && kitSeen && !snap) { pending.push({lot: k, hull: W.built}); k.load.position.set(k.cx, 0, k.cz); }
        k.g.visible = on; k.solid.y2 = on ? k.top : -9; k.solid.y1 = on ? 0 : -9;
      }
    }
    kitSeen = true;
    craneTick(dt, pace, snap);
    if (work.state === 'work') showHull(work, district.worksPct(), W.inHull);   // (the crane has just let a part down, or taken a lot off the wall: the hull shows it in this same look)
    // the sparks at the bays the fitters work on
    sparks.forEach((m, t) => {
      const fit = crew[t * CREW_PEOPLE + 1], on = W.working && !!W.hull && t < W.crews && !fit.moving && fit.at.kind === 'bay' && fit.g.visible;
      m.visible = on;
      if (on) { const b = bayWorld(fit.at.i), s = 0.1 + 0.16 * Math.abs(Math.sin(now * 0.037 + t * 2)); m.position.set(SL.x + fit.at.side * 2.5, 1.75, b.z + 0.25 * Math.sin(now * 0.021 + t)); m.scale.set(s * 1.6, s, s * 1.6); m.visible = Math.sin(now * 0.05 + t * 1.3) > -0.55; }
    });
    bayMarks.forEach((m, i) => { m.material = !W.hull ? I.off : i < W.inHull ? I.ok : i === W.inHull ? I.warn : I.off; });
    seen(slipPlate, !W.hull);
    const open = !done && work.state === 'work' && work.g.visible;
    seen(slot, open);
    if (open) { const b = bayWorld(W.inHull); slot.position.set(b.x, 1.15, b.z); slot.userData.i = W.inHull; }
    // the lamp of the test stand: for a while after a batch it shows what the test found
    const L = W.lastIn, fresh = L && shop.s.t - L.t < 1.5;
    const lamp = fresh ? (L.rej ? I.bad2 : I.ok) : I.off;
    if (testLamp.material !== lamp) testLamp.material = lamp;
    seen(testCrate, !!fresh);
    if (fresh) testCrate.material = L.rej ? I.bad : I.crate;
    inHand.visible = W.inHands === 1;
    // the pile at the dock ramp is cut to what the dock will carry: the share of the works left the shop by another road
    if (D.feed > 0 && W.crews > 0) S.dock.arrived = Math.min(S.dock.arrived, Math.max(0, shop.s.today.made - shop.s.today.scrap + D.dock.stock - D.feed));
  }
  // bench only (?place=NAME): by the slip, at the racks
  const place = name => name === 'slip' ? {x: SL.x - 6.5, y: 0, z: SL.z + 2, yaw: -Math.PI / 2} : name === 'racks' ? {x: RK.x + 1, y: 0, z: RK.z + 1.5, yaw: 0} : null;
  placeGate();
  boards();
  return {tick, label, can, use, place, boards, board: boardW, planBoard, testBoard, ROAD, hauler, hulls, crews: {list: crew}, crew, palletCrates, storeCrates, cageCrates, backCrates, slipPlate, load, bayMarks, bayWorld, rackAt, gate, crane, kit: KIT, inHand, slot, hallLights, strips,
    fleet, craneState, partHeld: at => partHeld(at), trolley, hook, sparks, spark: sparks[0], CARRY_H, REST: {x: SL.x, y: REST_Y}, stations: {test: FL.test.p, cage: FL.cage.p, rack: FL.rack.p, hull: FL.hull.p, nose: FL.nose.p, post: FL.post.p, recv: RECV.p, wait: waitSt}, meeting, unloadingNow,
    pad: () => ({work, ready: readyHulls.slice()}), hauled: () => ({roadLen}), inside: {x1: IX1, x2: IX2, z1: IZ1, z2: IZ2}};
}
