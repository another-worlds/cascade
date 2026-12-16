// The works around the benches, for the manager bench (Misha's slice, a proposal): where the kits come
// from, how a module is made, where it goes.
// - A truck brings the daily order of kits from the city to the plaza; a loader carries them through the
//   cargo gate to the store under the office, four pallets a trip. The benches eat kits from the store.
// - On every bench lies the module in work: a hull, then a board, a power unit and a cooler in it, then a
//   cover on four screws. At the benches of other people it follows their progress in the model. At your
//   own bench (the post of a worker) you make it by hand: take a hull, put it in the fixture, mount the
//   parts, close the cover, drive the screws with the driver (hold E), hand the module in. Every step
//   also goes backwards: screws out, cover off, parts out. This is the way of Hangar T-3, where a module
//   is taken apart with tools layer by layer (BODY-2: every action is by a hand within reach).
// - The loader carries finished modules from the rack by the cargo gate to a truck; the truck takes them
//   to the dock, to the pile by the ramp of the cargo ship.
//
// Greybox simplifications, marked. The numbers (the store, the kits, the modules) are the model's; the
// loader and the trucks are a picture of them that runs in bench seconds, while an hour of the bench is six
// seconds: the truck that came at 07:00 is unloaded by noon, and the store on the floor fills later than the
// number on the board. With the bench time at ×5 and more the vehicles stand and the
// counts jump. A kit is one box here: the hull and its three parts are not counted apart.
import { PALLET, STORE_CAP, KIT_FEE, SUPPLY_H, PIECE } from './manager-model.mjs';

export const PARTS = [
  {name: 'плата', color: 0x2f8f5b, size: [0.42, 0.03, 0.28], at: [0, 0.095, 0]},
  {name: 'блок питания', color: 0xd8b23a, size: [0.14, 0.11, 0.2], at: [-0.12, 0.165, 0]},
  {name: 'радиатор', color: 0x7fb7d9, size: [0.2, 0.09, 0.2], at: [0.1, 0.155, 0]},
];
export const TURN_S = 0.5;   // seconds to drive one screw with rested hands; loosening takes 1.2 of it, as in Hangar T-3

export function buildWorks({THREE, scene, solids, S, shop, district, BENCH, camera}) {
  const V3 = THREE.Vector3, unit = S.kit.unit, D = district.d;
  const lam = c => new THREE.MeshLambertMaterial({color: c});
  const M = {hull: lam(0x9aa7b3), cover: lam(0xc4cdd6), dark: lam(0x1d2329), steel: lam(0x6b7177), pallet: lam(0x7a5a3a), part: PARTS.map(p => lam(p.color)),
    tight: lam(0xe9eef3), loose: lam(0xf2b33d), tool: lam(0xe0783a), fork: lam(0xd8b23a), truck: lam(0x3f6f8f), truckOut: lam(0xb8552a), glass: lam(0x1a2630), crate: lam(0xb8c7d3)};
  // a box by its centre and size, under `parent`
  const put = (parent, x, y, z, w, h, d, mat, data) => { const m = new THREE.Mesh(unit, mat); m.scale.set(w, h, d); m.position.set(x, y, z); if (data) m.userData = data; parent.add(m); return m; };
  const pick = [];   // what the eyes can find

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
  const benchKit = BENCH.map((B, b) => {
    const u = what => ({kind: 'wp', b, what});
    const g = new THREE.Group(); g.position.set(B.x - 0.45, 0.9, B.z - 0.05); scene.add(g);
    const spot = put(g, 0, 0.004, 0, 0.58, 0.008, 0.42, M.dark, u('spot'));
    const hull = put(g, 0, 0.04, 0, 0.5, 0.08, 0.34, M.hull, u('hull'));
    const parts = PARTS.map((p, i) => put(g, p.at[0], p.at[1], p.at[2], ...p.size, M.part[i], u('part' + i)));
    const cover = put(g, 0, 0.19, 0, 0.52, 0.22, 0.36, M.cover, u('cover'));
    const bolts = [[-0.21, -0.13], [0.21, -0.13], [-0.21, 0.13], [0.21, 0.13]].map(([x, z], i) => put(g, x, 0.312, z, 0.045, 0.03, 0.045, M.loose, u('bolt' + i)));
    // a stand at the west end, to the right of the one who works: empty hulls on its far half, covers on the
    // near one; on the bench top, three bins of parts on a riser behind the fixture, and the driver on its holder
    put(scene, B.x - 1.42, 0.4, B.z - 0.3, 0.6, 0.8, 0.9, M.steel); solids.push({x1: B.x - 1.72, x2: B.x - 1.12, y1: 0, y2: 1.1, z1: B.z - 0.75, z2: B.z + 0.15});   // within reach from where you work
    const hulls = [0, 1, 2].map(i => put(scene, B.x - 1.42, 0.84 + i * 0.085, B.z - 0.08, 0.5, 0.08, 0.34, M.hull, u('hulls')));
    put(scene, B.x - 0.58, 0.96, B.z + 0.27, 0.86, 0.12, 0.24, M.steel);   // a riser, so the module in work does not hide the bins
    const bins = PARTS.map((p, i) => [put(scene, B.x - 0.86 + i * 0.28, 1.075, B.z + 0.27, 0.24, 0.11, 0.22, M.dark, u('bin' + i)), put(scene, B.x - 0.86 + i * 0.28, 1.14, B.z + 0.27, 0.18, 0.03, 0.16, M.part[i], u('bin' + i))]).flat();
    const covers = put(scene, B.x - 1.42, 0.91, B.z - 0.52, 0.52, 0.22, 0.36, M.cover, u('covers'));
    const holder = put(scene, B.x + 0.02, 0.93, B.z - 0.3, 0.1, 0.06, 0.1, M.steel, u('tool'));
    const tool = put(scene, B.x + 0.02, 1.07, B.z - 0.3, 0.04, 0.22, 0.04, M.tool, u('tool'));
    pick.push(spot, hull, ...parts, cover, ...bolts, ...hulls, ...bins, covers, tool, holder);
    return {g, spot, hull, parts, cover, bolts, tool, hulls, bins, covers};
  });
  // the module in work, as a state: the same for a bench of the model and for your hands
  const blank = () => ({hull: false, parts: [false, false, false], cover: false, tight: [false, false, false, false]});
  function draw(b, st) {
    const k = benchKit[b];
    k.hull.visible = st.hull; k.cover.visible = st.cover;
    k.parts.forEach((m, i) => { m.visible = st.parts[i]; });
    k.bolts.forEach((m, i) => { m.visible = st.cover; m.material = st.tight[i] ? M.tight : M.loose; m.position.y = st.tight[i] ? 0.306 : 0.318; });
  }
  // a person of the model at a bench: the progress of his module shows as its steps
  const stageOf = p => !p || !p.kit ? blank() : {hull: true, parts: [p.acc > 0.2, p.acc > 0.42, p.acc > 0.62], cover: p.acc > 0.8, tight: [0.84, 0.88, 0.92, 0.96].map(x => p.acc > x)};

  // ---------- your own hands at your own bench (the post of a worker) ----------
  const me = () => D.me ? shop.s.people.find(p => p.id === D.me) : null;
  const mine = () => { const p = me(); return p && p.state === 'staff' && p.duty && p.bench >= 0 ? p.bench : -1; };
  const wp = blank();
  const H = {hand: null, tool: false, turn: 0, lock: false, clocked: false, made: 0};   // hand: null, 'hull', 'cover' or a part number
  const handG = new THREE.Group(); handG.position.set(0.25, -0.27, -0.6); camera.add(handG);
  const inHand = {hull: put(handG, 0, 0, 0, 0.5, 0.08, 0.34, M.hull), cover: put(handG, 0, 0.05, 0, 0.52, 0.22, 0.36, M.cover), 0: put(handG, 0, 0, 0, ...PARTS[0].size, M.part[0]), 1: put(handG, 0, 0, 0, ...PARTS[1].size, M.part[1]), 2: put(handG, 0, 0, 0, ...PARTS[2].size, M.part[2])};
  const belt = put(camera, -0.3, -0.3, -0.55, 0.03, 0.16, 0.03, M.tool); belt.rotation.z = 0.5;
  const full = () => wp.parts.every(Boolean), allTight = () => wp.tight.every(Boolean), noneTight = () => !wp.tight.some(Boolean);
  const turnS = (loosen) => TURN_S * (loosen ? 1.2 : 1) * (1 + (me()?.fatigue || 0));
  const hm = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:00`;
  // what the eyes read on a thing of a bench, and whether E does something there
  function label(u, near) {
    if (u.kind === 'store') return `Склад: ${shop.s.stock} комплектов · заказ ${shop.s.order} в сутки, машина в ${hm(SUPPLY_H)} · комплект ${KIT_FEE} кр`;
    if (u.kind === 'rack') return `Готовые модули ждут машину в док: ${W.rack}`;
    if (u.kind === 'fork') return W.fork.carry ? `Погрузчик: везёт ${W.fork.what === 'kits' ? 'комплекты на склад' : 'модули к машине'}` : 'Погрузчик';
    if (u.kind === 'truck') return u.out ? `Машина в док: в кузове ${W.out.load} модулей` : `Машина с сырьём: в кузове ${W.supply.left} комплектов`;
    const p = me(), b = mine(), who = shop.staff().find(q => q.duty && q.bench === u.b && !q.byHand);
    if (!p) return who ? `Станок ${u.b + 1}: ${who.name}, модуль готов на ${Math.round(who.acc * 100)} %` : `Станок ${u.b + 1}`;
    if (p.state === 'clinic') return `Станок ${u.b + 1}: у вас больничный до дня ${Math.floor((p.healAt - 6) / 24) + 1}`;
    if (b < 0) { const w = shop.window(p.shift); return `Станок ${u.b + 1}: ваша смена ${p.shift}, ${hm(w[0])}–${hm(w[1])}`; }
    if (u.b !== b) return who ? `Станок ${u.b + 1}: ${who.name}. Ваш станок — ${b + 1}` : `Станок ${u.b + 1}. Ваш станок — ${b + 1}`;
    if (!H.clocked) return 'Ваш станок. Сначала отметьтесь на проходной';
    if (!near) return 'Ваш станок — подойдите ближе';
    const w = u.what, h = H.hand;
    if (w === 'hulls') return h === 'hull' ? 'E — вернуть корпус в стопку' : h !== null ? 'Корпуса · рука занята' : wp.hull ? 'Корпус уже в оснастке' : shop.s.stock < 1 && !p.kit ? 'Корпусов нет: склад пуст' : 'E — взять пустой корпус';
    if (w === 'tool') return H.tool ? 'E — повесить отвёртку на место' : 'Отвёртка: E — взять на пояс';
    if (w === 'covers') return h === 'cover' ? 'E — положить крышку обратно' : h !== null ? 'Крышки · рука занята' : 'Крышка: E — взять';
    if (w.startsWith('bin')) { const i = Number(w[3]); return h === i ? `E — положить обратно: ${PARTS[i].name}` : h !== null ? `${PARTS[i].name} · рука занята` : wp.parts[i] ? `${PARTS[i].name} уже в корпусе` : `E — взять деталь: ${PARTS[i].name}`; }
    if (w === 'spot' || w === 'hull') {
      if (!wp.hull) return h === 'hull' ? 'E — поставить корпус в оснастку' : 'Оснастка пуста: возьмите корпус со стойки справа';
      if (typeof h === 'number') return i0(h) ? `Сначала плата, потом ${PARTS[h].name}` : `E — поставить в корпус: ${PARTS[h].name}`;
      if (h === 'cover') return full() ? 'E — закрыть крышкой' : `Сначала детали: не хватает ${PARTS.filter((_, i) => !wp.parts[i]).map(x => x.name).join(', ')}`;
      return !wp.parts.some(Boolean) ? 'E — вынуть корпус из оснастки' : `Корпус: деталей ${wp.parts.filter(Boolean).length} из 3`;
    }
    if (w.startsWith('part')) { const i = Number(w[4]); return h !== null ? label({...u, what: 'hull'}, near) : i === 0 && (wp.parts[1] || wp.parts[2]) ? 'Плата держит блок и радиатор: сначала снимите их' : `E — снять деталь: ${PARTS[i].name}`; }
    if (w.startsWith('bolt')) { const i = Number(w[4]); return !H.tool ? 'Винт: нужна отвёртка, она на держателе слева' : `Винт ${i + 1} ${wp.tight[i] ? 'затянут' : 'не затянут'}: держите E — ${wp.tight[i] ? 'выкрутить' : 'затянуть'}`; }
    if (w === 'cover') return allTight() ? 'Модуль собран: E — сдать на тележку' : noneTight() ? (h === null ? 'E — снять крышку · винты: держите E на каждом' : 'Крышка · рука занята') : `Не затянуто: винтов ${wp.tight.filter(x => !x).length}`;
    return '';
  }
  const i0 = i => i > 0 && !wp.parts[0];
  // E on a thing of your bench; returns a line for the visor, or ''
  function use(u) {
    const p = me(), b = mine();
    if (u.kind !== 'wp' || !p || u.b !== b || !H.clocked) return '';
    const w = u.what, h = H.hand;
    if (w === 'tool') { H.tool = !H.tool; return H.tool ? 'Отвёртка на поясе.' : ''; }
    if (w === 'hulls') {
      if (h === 'hull') { H.hand = null; p.kit = false; shop.s.stock++; return ''; }
      if (h !== null || wp.hull) return '';
      if (!shop.takeKit(p.id)) return 'Корпусов нет: склад пуст. Машина с сырьём приходит в 07:00.';
      H.hand = 'hull'; return '';
    }
    if (w === 'covers') { if (h === 'cover') H.hand = null; else if (h === null) H.hand = 'cover'; return ''; }
    if (w.startsWith('bin')) { const i = Number(w[3]); if (h === i) H.hand = null; else if (h === null && !wp.parts[i]) H.hand = i; return ''; }
    if (w === 'spot' || w === 'hull' || (w.startsWith('part') && h !== null)) {
      if (!wp.hull) { if (h === 'hull') { wp.hull = true; H.hand = null; } return ''; }
      if (typeof h === 'number') { if (i0(h)) return 'Сначала плата: блок и радиатор стоят на ней.'; wp.parts[h] = true; H.hand = null; return ''; }
      if (h === 'cover') { if (!full()) return 'Сначала все три детали.'; wp.cover = true; H.hand = null; return ''; }
      if (h === null && !wp.parts.some(Boolean)) { wp.hull = false; H.hand = 'hull'; }
      return '';
    }
    if (w.startsWith('part')) { const i = Number(w[4]); if (i === 0 && (wp.parts[1] || wp.parts[2])) return 'Сначала снимите блок и радиатор.'; wp.parts[i] = false; H.hand = i; return ''; }
    if (w === 'cover') {
      if (allTight()) {
        if (!shop.handMade(p.id)) return '';
        Object.assign(wp, blank()); H.made++;
        return `Модуль сдан. За смену: ${H.made}.`;
      }
      if (noneTight() && h === null) { wp.cover = false; H.hand = 'cover'; return ''; }
      return 'Не затянуто: модуль не сдать.';
    }
    return '';
  }
  // E held on a screw: the driver turns it; let go early and the turn is lost
  function hold(u, down, dt) {
    if (!down) { H.lock = false; H.turn = 0; return; }
    const i = u && u.kind === 'wp' && u.b === mine() && H.clocked && H.tool && wp.cover && u.what.startsWith('bolt') ? Number(u.what[4]) : -1;
    if (i < 0 || H.lock) { H.turn = 0; return; }
    H.turn += dt / turnS(wp.tight[i]);
    benchKit[u.b].bolts[i].rotation.y += dt * 14;
    if (H.turn >= 1) { wp.tight[i] = !wp.tight[i]; H.turn = 0; H.lock = true; }
  }
  // the gate: the shift starts and ends at the reader
  function clock() {
    const p = me(); if (!p) return '';
    if (H.clocked) { H.clocked = false; return `Смена закрыта. Собрано модулей: ${H.made}, сдельно ${H.made * PIECE} кр.`; }
    if (p.state === 'clinic') return 'У вас больничный: в цех пока нельзя.';
    H.clocked = true; H.made = 0;
    return p.duty ? `Смена открыта. Ваш станок — ${p.bench + 1}.` : `Отмечено. Ваша смена ${p.shift} начнётся в ${hm(shop.window(p.shift)[0])}.`;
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
  // the truck to the dock: down the avenue, in at the dock door, round inside the dock and back up the next lane
  const OUT = {park: P2(7, 31), dock: [P2(7, 134), P2(26, 134), P2(30.5, 136)], back: [P2(30.5, 150), P2(26, 154), P2(3.5, 154), P2(3.5, 21), P2(5.2, 17), P2(7, 20), P2(7, 31)]};
  const out = mover(truck(M.truckOut, 9, {kind: 'truck', out: true}), 14, [1.25, 4.6]);
  const outLoad = Array.from({length: 24}, (_, i) => put(out.g, -0.7 + (i % 3) * 0.7, 1.38 + Math.floor(i / 12) * 0.44, -3.9 + (Math.floor(i / 3) % 4) * 1.25, 0.6, 0.42, 0.5, M.crate, {kind: 'truck', out: true}));
  Object.assign(out, {state: 'parked', load: 0, idle: 0}); out.g.position.copy(OUT.park); out.g.rotation.y = 0;
  // the loader
  const forkG = new THREE.Group(); forkG.userData = {kind: 'fork'}; scene.add(forkG);
  put(forkG, 0, 0.75, -0.3, 1.1, 1.1, 1.5, M.fork); put(forkG, 0, 1.75, -0.5, 1.0, 0.1, 1.0, M.dark);
  for (const x of [-0.4, 0.4]) { put(forkG, x, 1.3, 0.55, 0.1, 2.5, 0.1, M.steel); put(forkG, x, 0.12, 1.0, 0.12, 0.06, 0.9, M.steel); }
  const forkLoad = {kits: put(forkG, 0, 0.92, 1.05, 1.1, 1.5, 0.62, M.hull), mods: put(forkG, 0, 0.75, 1.05, 1.3, 1.2, 0.9, M.crate)};
  forkG.traverse(o => { o.userData = forkG.userData; }); pick.push(forkG);
  const N = {home: P2(8.9, 9.3), gin: P2(7, 10.5), gout: P2(7, 14.5), lane: P2(9.25, 17.5), sup: P2(9.25, 23), mod: P2(9.25, 31), a1: P2(7, -3.2), a2: P2(3.2, -3.2), store: P2(3.2, -6.4), rack: P2(9.3, 10.9)};
  const fork = mover(forkG, 5, [0.6, 1.3]);
  Object.assign(fork, {job: null, what: '', wait: 0}); forkG.position.copy(N.home); forkG.rotation.y = Math.PI;
  const W = {rack: 0, pending: 0, supply, out, fork, trips: 0, runs: 0, loaders: 0};
  const notes = [];   // lines for the visor of a worker: the bell of the shift
  const cp = list => list.map(v => v.clone());
  // what the loader does next: kits first, then modules to the truck, then home
  function nextJob() {
    if (supply.state === 'parked' && supply.left > 0) return [
      [cp([N.gin, N.gout, N.lane, N.sup]), () => { const k = Math.min(4 * PALLET, supply.left); supply.left -= k; fork.carry = k; fork.what = 'kits'; }],
      [cp([N.lane, N.gout, N.gin, N.a1, N.a2, N.store]), () => { W.pending -= fork.carry; fork.carry = 0; W.trips++; }],
      [cp([N.a2, N.a1, N.gin]), null]];
    if (out.state === 'parked' && W.rack >= 6 && out.load < 24) return [
      [cp([N.rack]), () => { const k = Math.min(12, W.rack, 24 - out.load); W.rack -= k; fork.carry = k; fork.what = 'mods'; }],
      [cp([N.gin, N.gout, N.lane, N.mod]), () => { out.load += fork.carry; fork.carry = 0; out.idle = 0; W.loaders++; }],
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
  }
  let lastDay = -1;
  function tick({dt, pace, snap}) {
    const day = shop.day();
    if (day !== lastDay) { lastDay = day; W.rack = 0; }   // what the truck did not take by 06:00 is in the count of the dock
    if (snap) {   // a time-lapse: the vehicles stand, the counts are the model's
      W.pending = 0; supply.left = 0; fork.carry = 0; fork.job = null; fork.g.position.copy(N.home);
      if (supply.state !== 'none') { supply.state = 'none'; supply.g.visible = false; }
      if (out.state !== 'parked') { out.state = 'parked'; out.g.position.copy(OUT.park); out.g.rotation.y = 0; }
      S.dock.arrived = S.SHIP.state === 'docked' ? Math.min(48, D.dock.cap, shop.s.today.made - shop.s.today.scrap) : 0;
      out.load = 0; W.rack = 0;
      place(supply); place(out); place(fork);
    } else { moveFork(dt * pace); moveTrucks(dt * pace); }
    kits.count = Math.max(0, Math.min(STORE_CAP, shop.s.stock - W.pending));
    rackBoxes.forEach((m, i) => { m.visible = i < W.rack; });
    supLoad.forEach((m, i) => { m.visible = i < Math.ceil(supply.left / PALLET); });
    outLoad.forEach((m, i) => { m.visible = i < out.load; });
    forkLoad.kits.visible = fork.carry > 0 && fork.what === 'kits'; forkLoad.mods.visible = fork.carry > 0 && fork.what === 'mods';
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
      draw(i, i === b ? wp : stageOf(at[i]));
      benchKit[i].tool.visible = !(i === b && H.tool);                              // the driver is on your belt
      benchKit[i].hulls[2].visible = !(i === b && (wp.hull || H.hand === 'hull'));   // the hull you took is off the stack
    });
    for (const [k, m] of Object.entries(inHand)) m.visible = String(H.hand) === k;
    belt.visible = H.tool;
  }
  return {W, H, wp, PARTS, pick, notes, label, use, hold, clock, onEvent, tick, benchKit, me, mine, turnS,
    vehicles: [supply, out, fork], N, kits, stageOf};
}
