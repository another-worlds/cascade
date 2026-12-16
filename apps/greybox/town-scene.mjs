// The town the mayor keeps going, in the world (Misha's slice, a proposal): three greybox buildings in the free land
// east of the plaza, on the manager bench. The numbers are `district-model.mjs`'s (the shuttle works, the school,
// the market); this file only draws them and reads them out on the boards.
// - «Цех челноков»: a hall with an open pad in front of it. The pad holds a hull that grows by stages with the
//   percent of the shuttle in work (a cradle, a keel, ribs, a deck, plates, a roof, wings, the finish); when a
//   shuttle is done it is towed to a berth and stands there until the fleet takes it at 18:00 and it lifts off.
//   Crews (two people each) stand at the hull in the working hours of the works, 06:00–22:00.
// - A small hauler drives the modules from the pallet by the shop's cargo gate to the works' store, 90 m: the trip
//   is a state of the model (`district.d.works.trip`: out loaded, back empty), so the hauler is where the clock
//   says it is, and at any bench speed it drives the way (no popping in).
// - «Учебный центр»: the teachers stand in the yard; «Торговый ряд»: a stall opens for each trader.
// Each building has a sign on its wall and a board with the live numbers: staff, today's work.
//
// Greybox simplifications, marked: the loader of the works (`works-scene.mjs`) is not drawn carrying the
// pallet's modules; the pile at the dock ramp (`S.dock.arrived`) is cut here to what the dock will carry, so the
// picture does not show more than the model ships. The insides of the buildings are not built.
import { SHUTTLE_N, CREW_PEOPLE, CREW_RATE, WAGE_TOWN, SHUTTLE_PRICE, FLEET_H, WORK_FROM, WORK_TO, HAUL_H, WORKS_STORE } from './district-model.mjs';

// the land, x east, z south: the hall and its pad, the school, the market (all inside x 70..180, z −44..74)
export const LAND = {
  pad: {x1: 104, x2: 150, z1: 18, z2: 48}, hall: {x1: 104, x2: 150, z1: 50, z2: 74, h: 14},
  school: {x1: 72, x2: 96, z1: 52, z2: 72, h: 9}, yard: {x1: 72, x2: 96, z1: 40, z2: 52},
  market: {x1: 156, x2: 178, z1: 58, z2: 70, h: 8}, row: {x1: 156, x2: 178, z1: 44, z2: 58},
  bay: {x: 30, z: 23}, berth: {x: 118, z: 33}, slots: [{x: 138, z: 24}, {x: 138, z: 41}], store: {x: 104.6, z: 21.6},
};
// the hauler's road, from the pallet by the shop's cargo gate to the store of the works
const ROAD = [[30, 19.2], [96, 19.2], [102.4, 22.6]];

export function buildTown({THREE, scene, solids, S, panel, text, INK, district, shop}) {
  const K = S.kit, V3 = THREE.Vector3, unit = K.unit, D = district.d, W = D.works;
  const {ob, deco, sign, plate, OUT, IN, NIGHT} = K;
  // the paints of this file are outside surfaces: the hour of the day dims them with the rest of the settlement
  const outMat = (name, c) => { const m = K.lam(c); K.sunlit(m); OUT[name] = m; return m; };
  const M = {
    pad: outMat('tPad', 0x5c6168), frame: outMat('tFrame', 0x39424c), plate: outMat('tPlate', 0x8d97a1), body: outMat('tBody', 0xd5dade), stripe: outMat('tStripe', 0xe0783a),
    glass: outMat('tGlass', 0x23323f), crate: outMat('tCrate', 0xb8c7d3), hall: outMat('tHall', 0x7a8691), school: outMat('tSchool', 0x8a8f7a), booth: outMat('tBooth', 0x6f7a82),
    awn: [outMat('tAwn0', 0xc9503c), outMat('tAwn1', 0x3c8fc9), outMat('tAwn2', 0xd8b23a)], shut: outMat('tShut', 0x30363d), haul: outMat('tHaul', 0x4a7a5a),
    vest: [outMat('tVestC', 0xe0783a), outMat('tVestT', 0x3c8fc9), outMat('tVestM', 0xc9503c)], legs: outMat('tLegs', 0x2a2f36), skin: outMat('tSkin', 0xc9a487),
  };
  S.sky.hour = -1;   // the sun is applied to the new paints at the next tick
  const put = (parent, x, y, z, w, h, d, mat, data) => { const m = new THREE.Mesh(unit, mat); m.scale.set(w, h, d); m.position.set(x, y, z); if (data) m.userData = data; parent.add(m); return m; };
  const box = (parent, [x1, y1, z1, x2, y2, z2], mat, data) => put(parent, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, x2 - x1, y2 - y1, z2 - z1, mat, data);
  const pick = [];
  // a hidden part of a thing must not be found by the eyes
  const noHit = () => {}, meshHit = THREE.Mesh.prototype.raycast;
  const seen = (m, on) => { m.visible = on; m.raycast = on ? meshHit : noHit; };
  const tag = (g, what) => { g.traverse(o => { o.userData = {kind: 'town', what}; }); pick.push(g); };

  // ---------- the pad, the hall, the sign and the board ----------
  const P = LAND.pad, H = LAND.hall;
  deco(P.x1, -0.06, P.z1, P.x2, -0.01, P.z2, M.pad);
  {
    const mark = [];
    for (const [x, z] of [[LAND.berth.x, LAND.berth.z], ...LAND.slots.map(s => [s.x, s.z])]) mark.push([x - 8.6, -0.012, z - 3.4, x + 10, -0.006, z - 3.25], [x - 8.6, -0.012, z + 3.25, x + 10, -0.006, z + 3.4], [x - 8.6, -0.012, z - 3.4, x - 8.45, -0.006, z + 3.4], [x + 9.85, -0.012, z - 3.4, x + 10, -0.006, z + 3.4]);
    K.many(mark, K.line);
  }
  ob(H.x1, 0, H.z1, H.x2, H.h, H.z2, M.hall);
  deco(H.x1 - 0.4, H.h, H.z1 - 0.4, H.x2 + 0.4, H.h + 0.8, H.z2 + 0.4, OUT.wallDark);
  deco(124.5, 0, H.z1 - 0.12, 131.5, 9, H.z1, OUT.wallDark);                                 // the door to the pad
  deco(124, 9.2, H.z1 - 0.2, 132, 9.5, H.z1, NIGHT.lamp);
  sign('ЦЕХ ЧЕЛНОКОВ', 24, 2.6, 127.5, 11.4, H.z1 - 0.12, 'n');
  const boardW = plate(11, 3.6, 260, 114, 3.2, H.z1 - 0.12, 'n');
  // the pallet by the cargo gate of the shop, where the modules for the works wait for the hauler, and its sign
  const B0 = LAND.bay;
  deco(B0.x - 2.2, -0.06, B0.z - 2.2, B0.x + 2.2, 0.12, B0.z + 2.2, M.frame);
  sign('МОДУЛИ ДЛЯ ЦЕХА ЧЕЛНОКОВ', 7, 0.9, B0.x, 2.7, B0.z - 2.25, 'n', INK.dim);
  deco(B0.x - 0.08, 0, B0.z - 2.3, B0.x + 0.08, 2.9, B0.z - 2.2, M.frame);
  const palletCrates = Array.from({length: 24}, (_, i) => put(scene, B0.x - 1.2 + (i % 4) * 0.85, 0.52 + Math.floor(i / 12) * 0.76, B0.z - 1.0 + (Math.floor(i / 4) % 3) * 0.85, 0.8, 0.7, 0.8, M.crate, {kind: 'town', what: 'pallet'}));
  pick.push(...palletCrates);
  // the store of the works, by the end of the hauler's road
  const St = LAND.store;
  deco(St.x - 0.4, -0.06, St.z - 0.4, St.x + 5.2, 0.1, St.z + 2.8, M.frame);
  const storeCrates = Array.from({length: WORKS_STORE}, (_, i) => put(scene, St.x + 0.4 + (i % 6) * 0.82, 0.47 + Math.floor(i / 18) * 0.76, St.z + 0.4 + (Math.floor(i / 6) % 3) * 0.85, 0.74, 0.7, 0.74, M.crate, {kind: 'town', what: 'store'}));
  pick.push(...storeCrates);
  sign('СКЛАД МОДУЛЕЙ', 5, 0.8, St.x + 2.4, 2.4, St.z - 0.45, 'n', INK.dim);
  deco(St.x + 2.32, 0, St.z - 0.5, St.x + 2.48, 2.5, St.z - 0.4, M.frame);

  // ---------- the shuttles: a hull of boxes that grows with its percent ----------
  // x along the hull, nose at +x; the parts come in the order of the work; at a percent of 1 the plates turn to the paint of the fleet
  const FRAME = 'frame', PLATE = 'plate', TOW_H = 0.5, LIFT_H = 1;   // the tow to the berth and the lift-off take this much of the model's hours
  const PARTS = [
    [0, [-6.5, 0, -2.6, 6.5, 0.8, -2.2], FRAME], [0, [-6.5, 0, 2.2, 6.5, 0.8, 2.6], FRAME],
    ...[-5, 0, 5].map(x => [0, [x - 0.2, 0, -2.6, x + 0.2, 0.8, 2.6], FRAME]),
    [0.01, [-6.5, 1.0, -0.5, 6.5, 1.5, 0.5], FRAME],
    ...[-5.5, -3.3, -1.1, 1.1, 3.3, 5.5].map(x => [0.14, [x - 0.12, 1.5, -2.1, x + 0.12, 4.0, 2.1], FRAME]),
    [0.3, [-6.5, 1.5, -2.2, 6.5, 1.7, 2.2], PLATE],
    [0.45, [-6.5, 1.7, -2.2, 6.0, 2.9, -2.1], PLATE], [0.45, [-6.5, 1.7, 2.1, 6.0, 2.9, 2.2], PLATE],
    [0.6, [-6.0, 2.9, -2.2, 5.5, 4.0, -2.1], PLATE], [0.6, [-6.0, 2.9, 2.1, 5.5, 4.0, 2.2], PLATE],
    [0.72, [-5.8, 4.0, -2.2, 5.0, 4.2, 2.2], PLATE],
    [0.84, [-3.5, 2.3, -6.2, 1.5, 2.6, -2.2], PLATE], [0.84, [-3.5, 2.3, 2.2, 1.5, 2.6, 6.2], PLATE],
    [0.92, [-6.6, 4.0, -0.15, -4.2, 6.2, 0.15], PLATE], [0.92, [-7.4, 1.8, -1.6, -6.5, 3.6, -0.4], FRAME], [0.92, [-7.4, 1.8, 0.4, -6.5, 3.6, 1.6], FRAME],
    [1, [5.5, 1.8, -1.6, 8.0, 3.8, 1.6], PLATE], [1, [8.0, 2.4, -0.8, 9.0, 3.2, 0.8], PLATE], [1, [6.0, 3.8, -1.2, 7.6, 4.2, 1.2], 'glass'], [1, [-6.0, 2.9, -2.25, 5.5, 3.2, -2.2], 'stripe'],
  ];
  const hulls = [0, 1, 2, 3].map(i => {
    const g = new THREE.Group(); scene.add(g);
    const parts = PARTS.map(([at, b, kind]) => ({at, kind, m: box(g, b, M[kind])}));
    const solid = {x1: 0, x2: 0, y1: -9, y2: -9, z1: 0, z2: 0};
    solids.push(solid);
    tag(g, 'pad');
    return {i, g, parts, solid, state: 'idle', pct: 0, t: 0, from: null, to: null, slot: -1, done: false};
  });
  function showHull(h, pct) {
    const done = pct >= 0.999;
    h.pct = pct;
    for (const p of h.parts) {
      seen(p.m, pct + 1e-9 >= p.at);
      p.m.material = done && p.kind !== 'glass' && p.kind !== 'stripe' ? (p.kind === PLATE ? M.body : p.kind === FRAME ? M.plate : M[p.kind]) : M[p.kind];
    }
  }
  function placeHull(h, x, z, y = 0) {
    h.g.position.set(x, y, z);
    const on = h.state !== 'idle' && h.g.visible && y < 8;
    Object.assign(h.solid, {x1: x - 7.5, x2: x + 9, z1: z - 2.6, z2: z + 2.6, y1: on ? 0 : -9, y2: on ? 6 : -9});
  }
  let work = hulls[0];   // the hull in work stands at the berth; the ones that are done stand at the slots
  work.state = 'work'; placeHull(work, LAND.berth.x, LAND.berth.z); showHull(work, 0);
  let seenBuilt = W.built, seenTaken = W.taken;
  const readyHulls = [];   // in the order they were finished
  const idleHull = () => hulls.find(h => h.state === 'idle');
  function sendToSlot(h, snap) {
    const used = new Set(readyHulls.map(r => r.slot)), slot = LAND.slots.findIndex((_, k) => !used.has(k));
    h.slot = slot < 0 ? LAND.slots.length - 1 : slot;
    readyHulls.push(h);
    h.from = {x: LAND.berth.x, z: LAND.berth.z}; h.to = LAND.slots[h.slot]; h.t0 = shop.s.t;
    showHull(h, 1);
    if (snap) { h.state = 'ready'; placeHull(h, h.to.x, h.to.z); } else h.state = 'tow';
  }
  function nextWork() {
    work = idleHull();
    work.state = 'work'; work.g.visible = true; showHull(work, 0); placeHull(work, LAND.berth.x, LAND.berth.z);
  }
  // the model and the pad agree: what was built and what the fleet took since the last look
  function syncPad(dt, snap) {
    while (seenBuilt < W.built) { seenBuilt++; sendToSlot(work, snap); nextWork(); }
    while (seenTaken < W.taken) {
      seenTaken++;
      const h = readyHulls.shift();
      if (h) { h.state = snap ? 'idle' : 'lift'; h.t0 = shop.s.t; if (snap) { h.g.visible = false; placeHull(h, 0, 0); } }
    }
    for (const h of hulls) {
      if (h.state === 'tow') {
        const k = Math.min(1, (shop.s.t - h.t0) / TOW_H), e = k * k * (3 - 2 * k);
        placeHull(h, h.from.x + (h.to.x - h.from.x) * e, h.from.z + (h.to.z - h.from.z) * e);
        if (k >= 1) h.state = 'ready';
      } else if (h.state === 'lift') {
        const k = Math.min(1, (shop.s.t - h.t0) / LIFT_H);
        placeHull(h, h.to.x, h.to.z, 120 * k * k);
        if (k >= 1) { h.state = 'idle'; h.g.visible = false; placeHull(h, 0, 0); }
      }
    }
    const pct = district.worksPct();
    if (work.state === 'work' && Math.abs(work.pct - pct) > 1e-6) showHull(work, pct);
  }
  // a bench started with a pad already holding shuttles (`?at=`): they stand where they should
  for (let k = 0; k < W.ready; k++) { const h = idleHull(); h.state = 'ready'; h.g.visible = true; h.slot = k; h.to = LAND.slots[k]; readyHulls.push(h); showHull(h, 1); placeHull(h, h.to.x, h.to.z); }
  if (W.ready) { work = idleHull(); work.state = 'work'; showHull(work, 0); placeHull(work, LAND.berth.x, LAND.berth.z); }
  for (const h of hulls) if (h.state === 'idle') { h.g.visible = false; placeHull(h, 0, 0); }

  // ---------- people: crews at the hull, teachers in the yard, traders at the stalls ----------
  function person(parent, color) {
    const g = new THREE.Group();
    put(g, 0, 0.41, 0, 0.32, 0.82, 0.2, M.legs);
    put(g, 0, 1.18, 0, 0.42, 0.7, 0.26, color);
    put(g, 0, 1.68, 0, 0.26, 0.26, 0.26, M.skin);
    const arms = [-1, 1].map(sx => { const a = new THREE.Group(); a.position.set(sx * 0.27, 1.42, 0); g.add(a); put(a, 0, -0.27, 0, 0.08, 0.56, 0.08, color); return a; });
    parent.add(g);
    return {g, arms, phase: 0};
  }
  // a group of people of one post: `spots` where they stand when the post works, `door` where they come from and go back to
  function crowd(color, n, door, spots, open, what) {
    const list = Array.from({length: n}, (_, i) => {
      const f = person(scene, color);
      f.g.position.set(door.x, 0, door.z); f.g.visible = false; f.at = 'home'; f.i = i; f.phase = i * 1.3;
      tag(f.g, what);
      return f;
    });
    return {list, door, spots, open, what};
  }
  const crews = crowd(M.vest[0], CREW_PEOPLE * 3, {x: 127.5, z: H.z1 - 1.2},
    [[-3, -4.2], [3, -4.2], [-3, 4.2], [3, 4.2], [-8.6, 0], [0.5, 4.6]].map(([dx, dz]) => ({x: LAND.berth.x + dx, z: LAND.berth.z + dz})),
    () => W.crews * CREW_PEOPLE, 'crew');
  const teachers = crowd(M.vest[1], 3, {x: 84, z: LAND.school.z1 - 1.2}, [[78, 45], [84, 44], [90, 45]].map(([x, z]) => ({x, z})), () => D.school.teachers, 'teacher');
  const row = Array.from({length: 3}, (_, i) => ({x1: LAND.row.x1 + i * 7.4, x2: LAND.row.x1 + i * 7.4 + 6.4, z: 50.5}));
  const traders = crowd(M.vest[2], 3, {x: 167, z: LAND.market.z1 - 1.2}, row.map(r => ({x: (r.x1 + r.x2) / 2, z: r.z + 1.7})), () => D.market.stalls, 'trader');
  function walkCrowd(c, dt, pace, snap, hour) {
    const working = hour >= WORK_FROM && hour < WORK_TO, want = c.open();
    for (const f of c.list) {
      const should = working && f.i < want, spot = c.spots[f.i], g = f.g.position;
      const goal = should ? spot : c.door;
      const dx = goal.x - g.x, dz = goal.z - g.z, d = Math.hypot(dx, dz), v = 1.4 * pace * dt;
      f.moving = false;
      if (snap) { g.x = goal.x; g.z = goal.z; } else if (d <= v) { g.x = goal.x; g.z = goal.z; } else { g.x += dx / d * v; g.z += dz / d * v; f.g.rotation.y = Math.atan2(dx, dz); f.moving = true; }
      const home = !should && Math.hypot(g.x - c.door.x, g.z - c.door.z) < 0.05;
      f.g.visible = !home;
      f.phase += dt * (f.moving ? 7 : 5) * pace;
      const busy = !f.moving && should && (c.what !== 'crew' || W.working);
      if (!f.moving && should) f.g.rotation.y = c.what === 'crew' ? Math.atan2(LAND.berth.x - g.x, LAND.berth.z - g.z) : Math.PI;   // the crew looks at the hull; the teachers and the traders face the road
      f.arms.forEach((a, k) => { a.rotation.x = f.moving ? 0.35 * Math.sin(f.phase + k * Math.PI) : busy ? -(0.9 + 0.3 * Math.sin(f.phase + k * 1.7)) : c.what === 'teacher' && should && k ? -1.4 + 0.2 * Math.sin(f.phase * 0.4) : -0.05; });
    }
  }

  // ---------- the school and the market ----------
  const Sc = LAND.school, Y = LAND.yard;
  ob(Sc.x1, 0, Sc.z1, Sc.x2, Sc.h, Sc.z2, M.school);
  deco(Sc.x1 - 0.3, Sc.h, Sc.z1 - 0.3, Sc.x2 + 0.3, Sc.h + 0.7, Sc.z2 + 0.3, OUT.wallDark);
  deco(82, 0, Sc.z1 - 0.12, 86, 3.4, Sc.z1, OUT.wallDark);
  deco(81.6, 3.5, Sc.z1 - 0.2, 86.4, 3.7, Sc.z1, NIGHT.lamp);
  for (const x of [75, 79, 89, 93]) deco(x - 1, 2, Sc.z1 - 0.1, x + 1, 4.6, Sc.z1, NIGHT.cool);   // the windows of the classes
  deco(Y.x1, -0.06, Y.z1, Y.x2, -0.01, Y.z2, M.pad);
  sign('УЧЕБНЫЙ ЦЕНТР', 16, 2.2, 84, 7.2, Sc.z1 - 0.12, 'n');
  const schoolBoard = plate(10, 3.2, 250, 90.6, 2.6, Sc.z1 - 0.12, 'n');
  ob(76.4, 0, 41, 92.6, 1.0, 41.6, M.frame);                                                  // a low bench for the lesson, along the road
  const Mk = LAND.market, R = LAND.row;
  ob(Mk.x1, 0, Mk.z1, Mk.x2, Mk.h, Mk.z2, M.booth);
  deco(Mk.x1 - 0.3, Mk.h, Mk.z1 - 0.3, Mk.x2 + 0.3, Mk.h + 0.6, Mk.z2 + 0.3, OUT.wallDark);
  deco(R.x1, -0.06, R.z1, R.x2, -0.01, R.z2, M.pad);
  sign('ТОРГОВЫЙ РЯД', 14, 1.6, 170, 6.9, Mk.z1 - 0.12, 'n');
  const marketBoard = plate(9.5, 2.9, 250, 162, 4.5, Mk.z1 - 0.12, 'n');   // above the awnings, so the stalls do not hide it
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

  // ---------- the hauler: from the pallet by the gate to the store of the works, along the road ----------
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
      if (!t.in) { const k = Math.max(0, Math.min(1, (shop.s.t - t.t0) / (t.t1 - t.t0))); s = roadLen * k; loaded = true; const a = along(s); yaw = a.yaw; }
      else { const k = Math.max(0, Math.min(1, (shop.s.t - t.t1) / (t.t2 - t.t1))); s = roadLen * (1 - k); const a = along(s); yaw = a.yaw + Math.PI; }
    }
    const a = along(s);
    hauler.position.set(a.x, 0, a.z); hauler.rotation.y = yaw;
    load.forEach((m, i) => seen(m, loaded && i < t.n));
    const c = Math.abs(Math.cos(yaw)) > 0.7, hx = c ? 1.3 : 2.6, hz = c ? 2.6 : 1.3;
    Object.assign(haulSolid, {x1: a.x - hx, x2: a.x + hx, z1: a.z - hz, z2: a.z + hz});
  }

  // ---------- the boards ----------
  let boardKey = '';
  function boards() {
    const sd = shop.s.days.at(-1), dd = D.days.at(-1);
    const pct = Math.round(district.worksPct() * 100), need = district.worksNeed();
    const road = (W.trip && !W.trip.in ? W.trip.n : 0);
    const levyDay = (sd ? sd.levy : 0) + Math.round((dd ? dd.wages : 0) * D.levy / 100);
    const news = district.newcomers();
    const lines = {
      works: ['ЦЕХ ЧЕЛНОКОВ', `бригад ${W.crews} · людей ${W.crews * CREW_PEOPLE} · ${W.crews * CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки`,
        `построено ${W.built} · ждут флот ${W.ready} · в работе ${W.inHull >= SHUTTLE_N ? 'готов, площадка занята' : pct + ' %'}`,
        `модулей в сутки: нужно ${need}, цех даёт ${D.feed}`, `склад ${W.store} · в пути ${road} · у ворот ${W.queue} · флот берёт в ${FLEET_H}:00 по ${SHUTTLE_PRICE} кр`,
        D.feed < need ? INK.attention : INK.ok],
      school: ['УЧЕБНЫЙ ЦЕНТР', `преподавателей ${D.school.teachers} · ${D.school.teachers * WAGE_TOWN.school} кр в сутки`, `новичков в цеху ${news} · ${shop.s.learnK > 1 ? 'учатся в ' + shop.s.learnK.toFixed(1).replace('.', ',') + ' раза быстрее' : 'учатся сами'}`,
        `приходят сильнее на ${shop.s.trainK.toFixed(2).replace('.', ',')} к силе`, '', D.school.teachers ? INK.ok : INK.dim],
      market: ['ТОРГОВЫЙ РЯД', `лотков ${D.market.stalls} · ${D.market.stalls * WAGE_TOWN.market} кр в сутки`, shop.s.restK > 1 ? `после смены недовольство спадает в ${shop.s.restK.toFixed(1).replace('.', ',')} раза быстрее` : D.market.boycott ? `торговцы недовольны, лотки вполсилы до дня ${D.market.boycott}` : 'после смены недовольство спадает как обычно',
        `налог на зарплату ${D.levy} % · в бюджет за сутки ${levyDay} кр`, '', D.market.boycott ? INK.attention : D.market.stalls ? INK.ok : INK.dim],
    };
    const key = JSON.stringify(lines);
    if (key === boardKey) return;
    boardKey = key;
    for (const [k, p] of [['works', boardW], ['school', schoolBoard], ['market', marketBoard]]) {
      const [title, a, b, c, e, color] = lines[k];
      p.paint((g, Wd, Hd) => {
        g.fillStyle = '#0b1117'; g.fillRect(0, 0, Wd, Hd);
        g.strokeStyle = INK.line; g.lineWidth = 3; g.strokeRect(3, 3, Wd - 6, Hd - 6);
        const fit = (t, max) => Math.min(max, (Wd - 50) / (t.length * 0.56));
        text(g, title, 24, Hd * 0.18, fit(title, Hd * 0.15), color || INK.calm, {weight: 600});
        [a, b, c, e].forEach((t, i) => { if (t) text(g, t, 24, Hd * (0.38 + i * 0.19), fit(t, Hd * 0.115), i === 2 && k === 'works' ? color : INK.text); });
      });
    }
  }

  // ---------- what the eyes read ----------
  function label(u, near) {
    const pct = Math.round(district.worksPct() * 100);
    switch (u.what) {
      case 'pad': return `Площадка цеха челноков: в работе ${W.inHull >= SHUTTLE_N ? 'готов, ждёт место' : pct + ' %'} (${W.inHull} из ${SHUTTLE_N} модулей), готовых ${W.ready}; флот берёт в ${FLEET_H}:00 по ${SHUTTLE_PRICE} кр`;
      case 'crew': return `Бригада цеха челноков · собирает ${CREW_RATE} модулей в сутки · ${WAGE_TOWN.shuttle} кр в сутки`;
      case 'teacher': return `Преподаватель Учебного центра · ${WAGE_TOWN.school} кр в сутки · новички учатся быстрее`;
      case 'trader': case 'stall': return `Торговый ряд: лотков ${D.market.stalls} · ${WAGE_TOWN.market} кр за лоток в сутки`;
      case 'pallet': return `У ворот цеха ждут вывоза для цеха челноков: ${W.queue}`;
      case 'store': return `Склад модулей цеха челноков: ${W.store} из ${WORKS_STORE}`;
      case 'hauler': return W.trip ? (W.trip.in ? 'Тягач модулей: порожний, едет к воротам цеха' : `Тягач модулей: везёт ${W.trip.n} к цеху челноков, дорога ${HAUL_H} ч`) : 'Тягач модулей: ждёт модулей у ворот цеха';
      default: return '';
    }
  }

  let tBoards = -1e9;
  function tick({dt, pace, snap, now}) {
    const hour = ((shop.s.t % 24) + 24) % 24;
    syncPad(dt * pace, snap);
    placeHauler();
    palletCrates.forEach((m, i) => seen(m, i < W.queue));
    storeCrates.forEach((m, i) => seen(m, i < W.store));
    walkCrowd(crews, dt, pace, snap, hour); walkCrowd(teachers, dt, pace, snap, hour); walkCrowd(traders, dt, pace, snap, hour);
    stalls.forEach((st, i) => { const open = i < D.market.stalls; seen(st.shut, !open); st.goods.forEach(m => seen(m, open)); });
    // the pile at the dock ramp is cut to what the dock will carry: the share of the works left the shop by another road
    if (D.feed > 0 && W.crews > 0) S.dock.arrived = Math.min(S.dock.arrived, Math.max(0, shop.s.today.made - shop.s.today.scrap + D.dock.stock - D.feed));
    if (now - tBoards > 500) { boards(); tBoards = now; }
  }
  boards();
  return {pick, tick, label, LAND, ROAD, hauler, hulls, crews, teachers, traders, stalls, boards, panels: {works: boardW, school: schoolBoard, market: marketBoard}, palletCrates, storeCrates, pad: () => ({work, ready: readyHulls.slice()}), hauled: () => ({roadLen})};
}
