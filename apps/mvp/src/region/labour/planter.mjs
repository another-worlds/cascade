// The planting post of the greenhouses: a cassette of seedlings from the cart
// under the tap, water up to the green mark by a held lever, the cassette
// into the rack under the lamps. Six make a rack; the core changes it and
// grows the greens (region/labour/shop.rs). The water in the cassette and in
// the sight glass is the core's count of millilitres.
import * as THREE from 'three';
import {add, dist, clamp} from '../../game/math.mjs';
import {thingMesh} from '../things.mjs';
import {TRAY} from './carry.mjs';
import {Build, M, lamp, Screen, plate} from './kit.mjs';

const TW = TRAY.w, TD = TRAY.d;
const near = (a, b, dt, k) => a + (b - a) * Math.min(1, dt * k);

export function createPlanter(R, L) {
  const {g, view, game, core} = R;
  const def = L.def.plant;
  const s = R.spots('machine').find((x) => x.spot.type === 'planter' && L.station(x.place, x.spot.id));
  if (!s) return {press: () => false, prompt: () => null};
  const f = R.frameOf(s.place), P0 = s.spot.pos;
  const sysOf = (p) => f.toSys(add(P0, p));
  const at = {place: s.place, spot: s.spot.id};
  const say = (extra) => JSON.parse(core.act(JSON.stringify({kind: 'labour_plant', actor_pos: game.eyeWorld(), ...at, ...extra})));
  const root = new THREE.Group(); root.name = 'planter'; root.position.set(...P0);
  const G = view.built[s.place]?.group; (G?.children.find((c) => c.name === 'detail') ?? G ?? view.scene).add(root);
  const solids = R.places[s.place].solids;
  const deskS = solids.find((q) => /planter_desk/.test(q.id)), outS = solids.find((q) => /seed_out/.test(q.id));
  const DESK = deskS ? [(deskS.min[0] + deskS.max[0]) / 2 - P0[0], deskS.max[1], (deskS.min[2] + deskS.max[2]) / 2 - P0[2]] : [0, 1.05, -0.05];
  const RACK = outS ? [(outS.min[0] + outS.max[0]) / 2 - P0[0], outS.max[1], (outS.min[2] + outS.max[2]) / 2 - P0[2]] : [3.6, 0.9, 0.2];
  const CART = [-2.7, 0, 1.75];
  const BENCH = [DESK[0] - 0.36, DESK[1] + 0.045, DESK[2] + 0.06], TAP = [BENCH[0], BENCH[1] + 0.44, BENCH[2] - 0.02];
  const HANDLE = [DESK[0] + 0.12, DESK[1] + 0.36, DESK[2] - 0.1];
  const GLASS = [DESK[0] + 0.62, DESK[1] + 0.05, DESK[2] - 0.12], GH = 0.46;

  const shell = M.shell(), gra = M.graphite(), dark = M.dark(), steel = M.steel(), org = M.orange(), br = M.brushed(), yel = M.yellow(), rub = M.rubber();
  const water = new THREE.MeshStandardMaterial({color: 0x3fb0d8, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.72, emissive: 0x0f4a63, emissiveIntensity: 0.55});
  const green = new THREE.MeshStandardMaterial({color: 0x5fa84a, roughness: 0.42, metalness: 0.1});

  // ---- a cassette (labour/carry.mjs) with the water that stands between its plugs
  const waterGeo = new THREE.PlaneGeometry(TW - 0.024, TD - 0.024).rotateX(-Math.PI / 2);
  function tray() {
    const n = thingMesh('seedtray'); n.children[0].castShadow = true; n.children[0].receiveShadow = true;
    const w = new THREE.Mesh(waterGeo, water); w.position.y = 0.012; w.visible = false; w.userData.noCast = true; n.add(w);
    n.userData.water = w;
    return n;
  }
  const fill = (n, ml) => { const w = n.userData.water; w.visible = ml > 40; w.position.y = 0.01 + 0.039 * Math.min(1.12, ml / def.full); };

  // ---- the post: a bench on the desk, the tap, the lever, the sight glass, the screen
  let b = new Build();
  b.box(gra, [1.52, 0.03, 0.6], [DESK[0], DESK[1] + 0.012, DESK[2]], [0, 0, 0], 0.01, 2); b.box(shell, [1.56, 0.03, 0.045], [DESK[0], DESK[1] + 0.012, DESK[2] + 0.31], [0, 0, 0], 0.012, 2);
  b.box(steel, [TW + 0.12, 0.014, TD + 0.1], [BENCH[0], BENCH[1] - 0.01, BENCH[2]], [0, 0, 0], 0.005, 1); for (let i = 0; i < 9; i++) b.box(dark, [0.012, 0.004, TD + 0.02], [BENCH[0] - 0.24 + i * 0.06, BENCH[1] - 0.002, BENCH[2]], [0, 0, 0], 0.001, 1);
  for (const q of [-1, 1]) b.box(green, [0.02, 0.05, 0.08], [BENCH[0] + q * (TW / 2 + 0.035), BENCH[1] + 0.02, BENCH[2]], [0, 0, 0], 0.006, 2);
  // The tap's column and its arched spout.
  const cx = DESK[0] + 0.12;
  b.box(shell, [0.17, 0.42, 0.13], [cx, DESK[1] + 0.21, DESK[2] - 0.2], [0, 0, 0], 0.024, 3); b.box(gra, [0.2, 0.04, 0.16], [cx, DESK[1] + 0.03, DESK[2] - 0.2], [0, 0, 0], 0.012, 2);
  b.tube(steel, [[cx, DESK[1] + 0.4, DESK[2] - 0.2], [cx - 0.02, DESK[1] + 0.56, DESK[2] - 0.17], [cx - 0.2, TAP[1] + 0.13, TAP[2] - 0.05], [TAP[0] + 0.05, TAP[1] + 0.1, TAP[2]], [TAP[0], TAP[1] + 0.05, TAP[2]], [TAP[0], TAP[1], TAP[2]]], 0.0165, 60);
  b.cyl(green, 0.026, 0.03, 0.05, [TAP[0], TAP[1] + 0.005, TAP[2]], [0, 0, 0], 28); b.cyl(steel, 0.034, 0.034, 0.05, [cx, HANDLE[1], HANDLE[2] - 0.03], [Math.PI / 2, 0, 0], 28);
  // The sight glass: a tube between two fittings, a scale with the green zone.
  for (const y of [0, GH]) b.cyl(gra, 0.042, 0.042, 0.04, [GLASS[0], GLASS[1] + y, GLASS[2]], [0, 0, 0], 28);
  b.box(shell, [0.1, GH + 0.06, 0.016], [GLASS[0] + 0.02, GLASS[1] + GH / 2, GLASS[2] - 0.045], [0, 0, 0], 0.006, 1);
  b.tube(rub, [[GLASS[0], GLASS[1] - 0.02, GLASS[2]], [GLASS[0] - 0.02, GLASS[1] - 0.03, GLASS[2] + 0.02], [GLASS[0] - 0.2, GLASS[1] - 0.028, GLASS[2] - 0.02], [cx + 0.08, DESK[1] + 0.05, DESK[2] - 0.18]], 0.011, 30);
  for (let i = 0; i <= 4; i++) b.box(dark, [0.03, 0.004, 0.006], [GLASS[0] + 0.052, GLASS[1] + 0.02 + (GH - 0.04) * i * 500 / def.over, GLASS[2] - 0.034], [0, 0, 0], 0.001, 1);
  // The rack's posts and lamps over the steel table.
  const cell = (i) => [RACK[0] + (i % 3 - 1) * 0.66, RACK[1] + 0.02, RACK[2] + (i < 3 ? 0.2 : -0.24)];
  for (const x of [-1.05, 1.05]) for (const z of [-0.46, 0.42]) b.box(gra, [0.045, 0.82, 0.045], [RACK[0] + x, RACK[1] + 0.41, RACK[2] + z], [0, 0, 0], 0.01, 2);
  b.box(shell, [2.2, 0.05, 1.0], [RACK[0], RACK[1] + 0.84, RACK[2] - 0.02], [0, 0, 0], 0.016, 3); b.box(green, [2.2, 0.02, 0.014], [RACK[0], RACK[1] + 0.84, RACK[2] + 0.486], [0, 0, 0], 0.005, 1);
  for (let i = 0; i < 6; i++) { const p = cell(i); b.box(gra, [TW + 0.08, 0.016, TD + 0.06], [p[0], RACK[1] + 0.008, p[2]], [0, 0, 0], 0.006, 1); b.box(steel, [TW + 0.02, 0.005, TD + 0.0], [p[0], RACK[1] + 0.018, p[2]], [0, 0, 0], 0.002, 1); }
  // The cart with cassettes.
  for (const x of [-0.3, 0.3]) for (const z of [-0.21, 0.21]) { b.cyl(steel, 0.014, 0.014, 1.02, [CART[0] + x, 0.6, CART[2] + z], [0, 0, 0], 12); b.cyl(rub, 0.05, 0.05, 0.026, [CART[0] + x, 0.05, CART[2] + z], [0, 0, Math.PI / 2], 20); }
  for (const y of [0.16, 0.5, 0.84]) { b.box(shell, [0.66, 0.02, 0.48], [CART[0], y, CART[2]], [0, 0, 0], 0.008, 2); b.box(green, [0.66, 0.024, 0.01], [CART[0], y + 0.004, CART[2] + 0.243], [0, 0, 0], 0.003, 1); }
  b.tube(steel, [[CART[0] + 0.3, 1.1, CART[2] - 0.21], [CART[0] + 0.42, 1.14, CART[2] - 0.2], [CART[0] + 0.44, 1.14, CART[2]], [CART[0] + 0.42, 1.14, CART[2] + 0.2], [CART[0] + 0.3, 1.1, CART[2] + 0.21]], 0.012, 30);
  b.into(root, {name: 'planter:still'});
  const l1 = plate('РАССАДА', 0.42, 0.075, {bg: '#5fa84a', fg: '#0c1f08', size: 0.72, w: 512}); l1.position.set(CART[0], 0.72, CART[2] + 0.249); root.add(l1);
  const lampStrips = lamp(0xffd9f0, 1.7); for (const z of [-0.26, 0.2]) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.012, 0.09), lampStrips); m.position.set(RACK[0], RACK[1] + 0.812, RACK[2] + z); m.userData.noCast = true; root.add(m); }
  const grow = new THREE.PointLight(0xffd6ee, 2.6, 4.2, 1.8); grow.position.set(RACK[0], RACK[1] + 0.7, RACK[2] + 0.1); root.add(grow);
  const slotLamps = [], slotTrays = [];
  for (let i = 0; i < 6; i++) {
    const p = cell(i), m = lamp(0x2b3a40, 1), k = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.01, 0.01), m); k.position.set(p[0], RACK[1] + 0.012, p[2] + TD / 2 + 0.036); k.userData.noCast = true; root.add(k); slotLamps.push(m);
    const t = tray(); t.position.set(...p); t.visible = false; root.add(t); slotTrays.push(t);
  }
  const cartTrays = []; for (const y of [0.17, 0.51, 0.85]) { const t = tray(); t.position.set(CART[0], y, CART[2]); root.add(t); cartTrays.push(t); }
  const benchTray = tray(); benchTray.position.set(...BENCH); benchTray.visible = false; root.add(benchTray);
  // The lever, the glass with its water, the stream.
  const lever = new THREE.Group(); lever.position.set(cx, HANDLE[1], HANDLE[2]); root.add(lever);
  b = new Build(); b.box(steel, [0.022, 0.022, 0.03], [0, 0, 0.012], [0, 0, 0], 0.005, 2); b.box(green, [0.17, 0.03, 0.026], [0.06, 0, 0.032], [0, 0, 0], 0.012, 3); b.into(lever, {name: 'planter:lever'});
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, GH, 28, 1, true), new THREE.MeshStandardMaterial({color: 0xcfefff, transparent: true, opacity: 0.16, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false})); tube.position.set(GLASS[0], GLASS[1] + GH / 2, GLASS[2]); tube.userData.noCast = true; tube.renderOrder = 3; root.add(tube);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.0255, 0.0255, 1, 24).translate(0, 0.5, 0), water); col.position.set(GLASS[0], GLASS[1] + 0.02, GLASS[2]); col.userData.noCast = true; root.add(col);
  const zoneM = lamp(0x5fe08a, 1.0), zone = new THREE.Mesh(new THREE.BoxGeometry(0.02, (GH - 0.04) * (def.good[1] - def.good[0]) / def.over, 0.006), zoneM); zone.position.set(GLASS[0] + 0.052, GLASS[1] + 0.02 + (GH - 0.04) * (def.good[0] + def.good[1]) / 2 / def.over, GLASS[2] - 0.033); zone.userData.noCast = true; root.add(zone);
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0065, 1, 12, 1, true).translate(0, -0.5, 0), water); jet.position.set(TAP[0], TAP[1] - 0.02, TAP[2]); jet.visible = false; jet.userData.noCast = true; root.add(jet);
  // The screen over the desk.
  b = new Build(); b.box(gra, [0.8, 0.46, 0.04], [DESK[0] - 0.36, DESK[1] + 0.83, DESK[2] - 0.27], [-0.05, 0, 0], 0.018, 3); b.box(shell, [0.83, 0.028, 0.055], [DESK[0] - 0.36, DESK[1] + 1.066, DESK[2] - 0.284], [-0.05, 0, 0], 0.011, 2); b.box(gra, [0.05, 0.62, 0.04], [DESK[0] - 0.36, DESK[1] + 0.33, DESK[2] - 0.285], [0, 0, 0], 0.012, 2); b.into(root, {name: 'planter:screen'});
  const screen = new Screen(840, 470, 0.75, 0.4196); screen.mesh.position.set(DESK[0] - 0.36, DESK[1] + 0.831, DESK[2] - 0.2485); screen.mesh.rotation.x = -0.05; root.add(screen.mesh);

  R.ground?.addColliders?.((x0, z0, x1, z1, fr) => {
    if (fr !== f) return null;
    const min = add(P0, [CART[0] - 0.36, 0, CART[2] - 0.27]), max = add(P0, [CART[0] + 0.46, 1.1, CART[2] + 0.27]);
    return max[0] > x0 && min[0] < x1 && max[2] > z0 && min[2] < z1 ? [{type: 'box', min, max}] : null;
  });

  const X = {st: L.station(s.place, s.spot.id), d: 99, valve: null, ml: 0, open: 0, jet: 0, lastMade: 0};
  X.lastMade = X.st.made;
  const inHand = () => (L.held()?.kind === 'seedtray' ? L.held() : null);
  const have = () => inHand() ?? {ml: 0};
  const good = (ml) => ml >= def.good[0] && ml <= def.good[1];
  const word = (ml) => (ml < def.good[0] ? 'мало воды' : ml > def.good[1] ? 'перелив' : 'по черте');
  function cands() {
    const st = X.st, c = [], have = inHand();
    if (!have) c.push({id: 'cart', p: sysOf([CART[0], 0.9, CART[2]]), r: 0.3, reach: 2.6, l1: 'E — взять кассету рассады', l2: '24 ростка, воды в ней нет'});
    if (have && !st.bench) c.push({id: 'bench', p: sysOf([BENCH[0], BENCH[1] + 0.05, BENCH[2]]), r: 0.28, reach: 2.6, l1: 'E — поставить под кран', l2: have.ml > 100 ? `в ней ${Math.round(have.ml)} мл` : null});
    if (st.bench) {
      if (!have) c.push({id: 'lift', p: sysOf([BENCH[0], BENCH[1] + 0.05, BENCH[2]]), r: 0.24, reach: 2.6, l1: 'E — забрать кассету', l2: `${Math.round(X.ml)} мл: ${word(X.ml)}`});
      c.push({id: 'valve', p: sysOf([HANDLE[0] + 0.05, HANDLE[1], HANDLE[2] + 0.03]), r: 0.13, reach: 2.6, bias: -0.05, l1: 'Держать E — лить воду', l2: 'отпустите в зелёной зоне стекла'});
    }
    if (have) st.slots.forEach((q, i) => { if (!q) c.push({id: 'rack', i, p: sysOf(add(cell(i), [0, 0.05, 0])), r: 0.24, reach: 2.6, l1: have.ml < 200 ? 'Сначала вода: кран на посту' : 'E — поставить на стеллаж', l2: have.ml < 200 ? null : `${Math.round(have.ml)} мл: ${word(have.ml)}`}); });
    return c;
  }
  const pick = () => (X.d < 6.5 ? R.gaze(cands()) : null);
  function press(code) {
    if ((code !== 'KeyE' && code !== 'Mouse0') || X.d > 6.5) return false;
    const c = pick();
    if (!c) return false;
    if (c.id === 'valve') { X.valve = code; R.sfx('lbClick', {gain: 0.4, f: 320, at: c.p}); R.hands?.play?.('hold', {target: () => sysOf([HANDLE[0] + 0.08, HANDLE[1], HANDLE[2] + 0.04]), s: 1.4, keep: () => !!X.valve}); return true; }
    if (code === 'Mouse0') return false;
    const go = {cart: {do: 'take'}, bench: {do: 'bench'}, lift: {do: 'lift'}, rack: {do: 'rack', i: c.i}}[c.id];
    if (c.id === 'rack' && !(have().ml >= 200)) return true;
    const spot = {cart: [CART[0], 0.85, CART[2]], bench: BENCH, lift: BENCH, rack: c.i != null ? cell(c.i) : null}[c.id], to = () => ({p: sysOf(spot), q: L.turn(f)});
    const run = () => {
      const r = L.act('labour_plant', {...at, ...go}, c.p, 2.6);
      if (!r.ok) return;
      R.sfx('lbThud', {gain: 0.35, k: 0.5, at: c.p});
      if (c.id === 'rack') R.toast(r.good ? `Кассета принята · ${r.pay} кр` : `Принято хуже: ${word(r.ml)}`, r.good ? null : `${r.pay} кр, норма такую не считает`, 2.4);
    };
    return c.id === 'cart' || c.id === 'lift' ? L.fetch({kind: 'seedtray'}, f, to, run) : L.place(inHand(), f, to, run);
  }
  function release(code) { if (X.valve === code) { X.valve = null; say({do: 'valve', on: false}); R.refresh(); } }

  function step(dt) {
    X.d = dist(sysOf([0, 1.2, 0.4]), game.eyeWorld()); root.visible = X.d < 140;
    const st = L.station(s.place, s.spot.id); if (st) X.st = st;
    if (X.d > 50) return;
    if (X.valve && (!g.keys.has(X.valve) || !X.st.bench)) release(X.valve);
    if (X.valve && g.t - (X.t ?? -9) > 0.07) {
      X.t = g.t;
      const r = say({do: 'valve', on: true});
      if (r.ok) X.mlC = r.ml; else { R.toast(r.reason); X.valve = null; }
    } else if (!X.valve) X.mlC = X.st.bench ? X.st.ml : 0;
    X.ml = X.valve ? Math.min(def.over, Math.max(X.ml, X.mlC - 60) + def.flow * dt) : near(X.ml, X.mlC ?? 0, dt, 12);
    if (X.valve && X.ml >= def.good[0] && !X.ding) { X.ding = true; R.sfx('tick', {gain: 0.6, f: 1300}); } else if (X.ml < def.good[0]) X.ding = false;
    if (X.d < 16) paint();
  }
  function paint() {
    const st = X.st, job = R.st.labour?.jobs?.find((j) => j.id === 'farm_trays'), ml = Math.round(X.ml / 20) * 20, n = st.slots.filter(Boolean).length;
    screen.draw([st.state, ml, n, st.made, !!inHand(), X.valve, job?.have, job?.status, inHand()?.ml].join('|'), g.t, (ui) => {
      const {COL} = ui, col = !st.bench ? COL.faint : good(X.ml) ? COL.green : X.ml > def.good[1] ? COL.red : COL.cyan;
      ui.rect(0, 0, 840, 66, '#0c1c24'); ui.text('ПОСАДОЧНЫЙ ПОСТ', 22, 47, 40, COL.text, {weight: 800}); ui.text(`${n} из 6`, 818, 47, 40, COL.green, {align: 'right', weight: 800});
      ui.text(st.bench ? String(ml) : '—', 420, 190, 130, col, {align: 'right', weight: 800}); ui.text('мл', 440, 190, 60, COL.dim, {weight: 700});
      const x0 = 24, w = 792, y = 226, k = (v) => x0 + w * v / def.over;
      ui.rect(x0, y, w, 46, '#14262e', 8); ui.rect(k(def.good[0]), y, k(def.good[1]) - k(def.good[0]), 46, '#1f7a45'); if (st.bench) ui.rect(x0, y + 9, Math.max(2, k(Math.min(def.over, X.ml)) - x0), 28, col, 6);
      ui.text('черта', (k(def.good[0]) + k(def.good[1])) / 2, y + 84, 32, COL.green, {align: 'center', weight: 700});
      if (job?.status === 'active') ui.text(`Норма: ${job.have} из ${job.need} · +${job.pay} кр`, 24, 356, 38, COL.cyan, {weight: 700}); else ui.text(`За кассету ${def.pay} кр · воду даёт «Ледник»`, 24, 356, 36, COL.dim);
      const h = inHand(), t = X.valve ? (good(X.ml) ? 'ОТПУСКАЙТЕ' : X.ml > def.good[1] ? 'ПЕРЕЛИВ' : 'ЛЬЁТСЯ') : st.bench ? (good(X.ml) ? 'НА СТЕЛЛАЖ СПРАВА' : X.ml < def.good[0] ? 'ДЕРЖИТЕ РУЧКУ КРАНА' : 'ПЕРЕЛИЛИ: ПРИМУТ ХУЖЕ') : h ? (h.ml > 200 ? 'НА СТЕЛЛАЖ СПРАВА' : 'КАССЕТУ ПОД КРАН') : 'КАССЕТА НА ТЕЛЕЖКЕ СЛЕВА';
      ui.rect(0, 392, 840, 78, '#0c1c24'); ui.text(t, 420, 446, 44, col === COL.faint ? COL.cyan : col, {align: 'center', weight: 800, max: 800});
    });
  }
  function animate(dt) {
    if (!root.visible || X.d > 50) return;
    const st = X.st;
    X.open = near(X.open, X.valve ? 1 : 0, dt, 12); lever.rotation.z = -1.25 * X.open;
    benchTray.visible = !!st.bench; if (st.bench) fill(benchTray, X.ml);
    col.scale.y = Math.max(0.002, (GH - 0.04) * Math.min(1, X.ml / def.over));
    zoneM.set(good(X.ml) ? 0x8dffb0 : 0x3f9d63, good(X.ml) ? 1.6 : 1);
    // The jet falls slowly here: 0.4 m in 0.7 s.
    X.jet = X.valve ? Math.min(1, X.jet + dt / 0.62) : 0; X.tail = X.valve ? 0 : Math.min(1, (X.tail ?? 1) + dt / 0.62);
    const len = TAP[1] - 0.02 - (BENCH[1] + 0.02);
    if (X.valve) { jet.visible = true; jet.position.y = TAP[1] - 0.02; jet.scale.set(1 + 0.08 * Math.sin(g.t * 31), len * X.jet * X.jet, 1); X.dripT = 0; } else if (X.tail < 1 && jet.visible) { const k = X.tail * X.tail; jet.position.y = TAP[1] - 0.02 - len * k; jet.scale.y = len * (1 - k); } else jet.visible = false;
    if (X.valve && X.jet >= 1 && R.dust) { X.owe = (X.owe ?? 0) + dt * 26; while (X.owe > 1) { X.owe--; R.dust.emit({kind: 'water', p: sysOf([TAP[0], BENCH[1] + 0.05, TAP[2]]), v: f.dirToSys([0, 0.35, 0]), n: 1, spread: 0.22, size: 0.012, life: 0.5, jitter: 0.012}); } }
    st.slots.forEach((q, i) => { slotTrays[i].visible = !!q; if (q) { fill(slotTrays[i], q.ml); slotTrays[i].scale.y = 1; } slotLamps[i].set(q ? (q.good ? 0x5fe08a : 0xffb53d) : 0x2b4650, q ? 1.5 : 1); });
    cartTrays[2].visible = !inHand();
  }
  return {
    X, press, release, step, animate, sysOf, cell, points: {CART, BENCH, HANDLE}, point: (id) => cands().find((c) => c.id === id)?.p ?? null,
    prompt() { if (X.valve) return ['Вода льётся, пока держите E', 'отпустите в зелёной зоне стекла']; const c = pick(); return c?.l1 ? [c.l1, c.l2] : null; },
    voices(T, ear) { if (X.valve && X.d < 30) T.lbWater = {gain: 0.4 / (1 + (X.d / 4) ** 2), pos: ear.toEar(sysOf(TAP)), f: 700 + 900 * clamp(X.ml / def.over, 0, 1)}; },
  };
}
