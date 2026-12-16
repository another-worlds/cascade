// The shuttle works of the mayor's town, in the world (Misha's slice, a proposal). The numbers are
// `district-model.mjs`'s (`d.works`); this file only draws them and reads them out.
// - «Цех челноков»: a hall with an open pad in front of it. The pad holds a hull that grows by stages with the
//   percent of the shuttle in work (a cradle, a keel, ribs, a deck, plates, a roof, wings, the finish); when a
//   shuttle is done it is towed to a berth and stands there until the fleet takes it at 18:00 and it lifts off.
//   Crews (two people each) stand at the hull in the working hours of the works, 06:00–22:00.
// - A small hauler drives the modules from the pallet by the shop's cargo gate to the works' store, 90 m: the trip
//   is a state of the model (`district.d.works.trip`: out loaded, back empty), so the hauler is where the clock
//   says it is, and at any bench speed it drives the way (no popping in).
//
// Greybox simplifications, marked: the loader of the works (`works-scene.mjs`) is not drawn carrying the
// pallet's modules; the pile at the dock ramp (`S.dock.arrived`) is cut here to what the dock will carry, so the
// picture does not show more than the model ships.
import { SHUTTLE_N, CREW_PEOPLE, CREW_RATE, WAGE_TOWN, SHUTTLE_PRICE, FLEET_H, HAUL_H, WORKS_STORE } from './district-model.mjs';
import { LAND } from './town-kit.mjs';

// the hauler's road, from the pallet by the shop's cargo gate to the store of the works
const ROAD = [[30, 19.2], [96, 19.2], [102.4, 22.6]];


export function buildShuttleWorks({THREE, scene, solids, S, text, INK, district, shop, TK, pick}) {
  const K = S.kit, V3 = THREE.Vector3, D = district.d, W = D.works;
  const {ob, deco, sign, plate, OUT, NIGHT} = K;
  const {M, put, box, seen, tag, crowd, walkCrowd, paintBoard} = TK;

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

  // ---------- the crews at the hull ----------
  const crews = crowd(M.vest[0], CREW_PEOPLE * 3, {x: 127.5, z: H.z1 - 1.2},
    [[-3, -4.2], [3, -4.2], [-3, 4.2], [3, 4.2], [-8.6, 0], [0.5, 4.6]].map(([dx, dz]) => ({x: LAND.berth.x + dx, z: LAND.berth.z + dz})),
    () => W.crews * CREW_PEOPLE, 'crew', {busy: () => W.working, look: g => Math.atan2(LAND.berth.x - g.x, LAND.berth.z - g.z)});   // the crew looks at the hull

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

  // ---------- the board ----------
  let boardKey = '';
  function boards() {
    const pct = Math.round(district.worksPct() * 100), need = district.worksNeed();
    const onRoad = (W.trip && !W.trip.in ? W.trip.n : 0);
    const lines = ['ЦЕХ ЧЕЛНОКОВ', `бригад ${W.crews} · людей ${W.crews * CREW_PEOPLE} · ${W.crews * CREW_PEOPLE * WAGE_TOWN.shuttle} кр в сутки`,
      `построено ${W.built} · ждут флот ${W.ready} · в работе ${W.inHull >= SHUTTLE_N ? 'готов, площадка занята' : pct + ' %'}`,
      `модулей в сутки: нужно ${need}, цех даёт ${D.feed}`, `склад ${W.store} · в пути ${onRoad} · у ворот ${W.queue} · флот берёт в ${FLEET_H}:00 по ${SHUTTLE_PRICE} кр`,
      D.feed < need ? INK.attention : INK.ok];
    const key = JSON.stringify(lines);
    if (key === boardKey) return;
    boardKey = key;
    paintBoard(boardW, lines, 2);
  }

  // ---------- what the eyes read ----------
  function label(u) {
    const pct = Math.round(district.worksPct() * 100);
    switch (u.what) {
      case 'pad': return `Площадка цеха челноков: в работе ${W.inHull >= SHUTTLE_N ? 'готов, ждёт место' : pct + ' %'} (${W.inHull} из ${SHUTTLE_N} модулей), готовых ${W.ready}; флот берёт в ${FLEET_H}:00 по ${SHUTTLE_PRICE} кр`;
      case 'crew': return `Бригада цеха челноков · собирает ${CREW_RATE} модулей в сутки · ${WAGE_TOWN.shuttle} кр в сутки`;
      case 'pallet': return `У ворот цеха ждут вывоза для цеха челноков: ${W.queue}`;
      case 'store': return `Склад модулей цеха челноков: ${W.store} из ${WORKS_STORE}`;
      case 'hauler': return W.trip ? (W.trip.in ? 'Тягач модулей: порожний, едет к воротам цеха' : `Тягач модулей: везёт ${W.trip.n} к цеху челноков, дорога ${HAUL_H} ч`) : 'Тягач модулей: ждёт модулей у ворот цеха';
      default: return null;
    }
  }

  function tick({dt, pace, snap, hour}) {
    syncPad(dt * pace, snap);
    placeHauler();
    palletCrates.forEach((m, i) => seen(m, i < W.queue));
    storeCrates.forEach((m, i) => seen(m, i < W.store));
    walkCrowd(crews, dt, pace, snap, hour);
    // the pile at the dock ramp is cut to what the dock will carry: the share of the works left the shop by another road
    if (D.feed > 0 && W.crews > 0) S.dock.arrived = Math.min(S.dock.arrived, Math.max(0, shop.s.today.made - shop.s.today.scrap + D.dock.stock - D.feed));
  }
  boards();
  return {tick, label, boards, board: boardW, ROAD, hauler, hulls, crews, palletCrates, storeCrates, pad: () => ({work, ready: readyHulls.slice()}), hauled: () => ({roadLen})};
}
