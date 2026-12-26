// The scale of an intake: a pan on the edge of the hopper, a big board that
// shows the weight, the purity and the pay of every piece, a green button.
// Pressed, the pan tips the ore into the hopper and the little printer puts
// out a receipt. The core weighs, pays and counts the norm (region/labour.rs).
import * as THREE from 'three';
import {add, dist, clamp} from '../../game/math.mjs';
import {Build, M, lamp, Screen, plate, chunkMesh} from './kit.mjs';

const PAN = [0, 0.13, -0.34], PAN_W = 0.94, PAN_D = 0.5;
const BUTTON = [0.72, 0.17, 0.0], PRINTER = [-0.72, 0.16, -0.02];
const BOARD_Y = 0.93, BOARD_Z = -0.86;
const near = (a, b, dt, k) => a + (b - a) * Math.min(1, dt * k);

function statics() {
  const base = new THREE.Group(), pan = new THREE.Group();
  const shell = M.shell(), gra = M.graphite(), dark = M.dark(), steel = M.steel(), org = M.orange(), br = M.brushed(), yel = M.yellow();
  let b = new Build();
  // Brackets over the hopper's edge and the load cell under the pan.
  b.box(gra, [1.74, 0.05, 0.1], [0, 0.03, -0.02], [0, 0, 0], 0.014, 2);
  b.box(yel, [1.7, 0.014, 0.012], [0, 0.058, 0.028], [0, 0, 0], 0.004, 1);
  for (const x of [-0.34, 0.34]) { b.box(gra, [0.07, 0.05, 0.86], [x, 0.03, -0.4], [0, 0, 0], 0.014, 2); b.box(steel, [0.09, 0.05, 0.12], [x, 0.075, -0.34], [0, 0, 0], 0.012, 2); }
  b.box(gra, [0.5, 0.05, 0.2], [0, 0.066, -0.34], [0, 0, 0], 0.016, 2);
  b.cyl(steel, 0.018, 0.018, 0.92, [0, 0.105, -0.585], [0, 0, Math.PI / 2], 16);
  // The board on two posts.
  for (const x of [-0.5, 0.5]) { b.box(gra, [0.06, 0.62, 0.06], [x, 0.33, BOARD_Z], [0, 0, 0], 0.014, 2); b.box(gra, [0.1, 0.03, 0.12], [x, 0.05, BOARD_Z], [0, 0, 0], 0.008, 2); }
  b.box(gra, [1.3, 0.74, 0.07], [0, BOARD_Y, BOARD_Z], [-0.1, 0, 0], 0.024, 3);
  b.box(shell, [1.34, 0.04, 0.1], [0, BOARD_Y + 0.38, BOARD_Z - 0.04], [-0.1, 0, 0], 0.016, 3);
  b.box(org, [0.3, 0.008, 0.102], [-0.44, BOARD_Y + 0.402, BOARD_Z - 0.042], [-0.1, 0, 0], 0.003, 1);
  b.bolts(steel, [[-0.63, BOARD_Y - 0.33, BOARD_Z + 0.075], [0.63, BOARD_Y - 0.33, BOARD_Z + 0.075]], 0.009);
  // The button's head on its post, the printer.
  b.box(shell, [0.17, 0.15, 0.17], [BUTTON[0], BUTTON[1] - 0.065, BUTTON[2]], [0.0, 0, 0], 0.024, 3);
  b.cyl(steel, 0.062, 0.066, 0.014, [BUTTON[0], BUTTON[1] + 0.014, BUTTON[2]], [0, 0, 0], 32);
  b.box(shell, [0.2, 0.17, 0.19], [PRINTER[0], PRINTER[1] - 0.05, PRINTER[2]], [0, 0, 0], 0.022, 3);
  b.box(dark, [0.13, 0.012, 0.03], [PRINTER[0], PRINTER[1] + 0.032, PRINTER[2] + 0.02], [0, 0, 0], 0.003, 1);
  b.box(gra, [0.2, 0.03, 0.05], [PRINTER[0], PRINTER[1] - 0.12, PRINTER[2] + 0.09], [0, 0, 0], 0.01, 2);
  b.into(base, {name: 'scale:base'});
  const l1 = plate('СДАТЬ', 0.13, 0.04, {fg: '#1d2329', size: 0.85, w: 256}); l1.position.set(BUTTON[0], BUTTON[1] - 0.075, BUTTON[2] + 0.0862); base.add(l1);
  const l2 = plate('ЧЕК', 0.09, 0.034, {fg: '#1d2329', size: 0.85, w: 256}); l2.position.set(PRINTER[0], PRINTER[1] - 0.06, PRINTER[2] + 0.0962); base.add(l2);

  // The pan: a brushed trough with a lip open to the back, its hinge at the origin.
  b = new Build();
  const z0 = 0.245;
  b.box(br, [PAN_W, 0.016, PAN_D], [0, 0.0, z0], [0, 0, 0], 0.006, 2);
  b.box(br, [PAN_W, 0.085, 0.016], [0, 0.04, z0 + PAN_D / 2], [0.16, 0, 0], 0.006, 2);
  for (const s of [-1, 1]) b.box(br, [0.016, 0.085, PAN_D], [s * PAN_W / 2, 0.04, z0], [0, 0, s * -0.16], 0.006, 2);
  for (const x of [-0.3, 0, 0.3]) b.box(steel, [0.018, 0.006, PAN_D - 0.06], [x, 0.011, z0], [0, 0, 0], 0.002, 1);
  b.box(org, [0.24, 0.012, 0.02], [0, 0.088, z0 + PAN_D / 2 + 0.007], [0, 0, 0], 0.004, 2);
  b.into(pan, {name: 'scale:pan'});
  return {base, pan};
}

/** The strip of the receipt: a canvas that grows out of the printer. */
class Paper {
  constructor(parent) {
    this.cv = document.createElement('canvas'); this.cv.width = 300; this.cv.height = 620;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const g = this.geo = new THREE.PlaneGeometry(0.115, 0.24, 1, 12);
    this.base = Float32Array.from(g.attributes.position.array);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({map: this.tex, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.18}));
    this.mesh.position.set(PRINTER[0], PRINTER[1] + 0.035, PRINTER[2] + 0.022); this.mesh.visible = false; this.mesh.userData.noCast = true;
    parent.add(this.mesh); this.k = 0; this.t = 1e9; this.last = -1;
  }
  print(r, name, held) {
    const x = this.cv.getContext('2d', {willReadFrequently: true}), F = (s, w = 600) => { x.font = `${w} ${s}px Inter, "Segoe UI", Roboto, Arial, sans-serif`; };
    x.fillStyle = '#f7f6f1'; x.fillRect(0, 0, 300, 620);
    x.fillStyle = '#15181b'; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
    F(30, 800); x.fillText('ЧЕК № ' + r.n, 150, 46); F(22); x.fillText(name, 150, 78);
    x.fillRect(20, 92, 260, 2);
    let y = 126;
    for (const l of r.lines.slice(0, 9)) {
      x.textAlign = 'left'; F(24); x.fillText(`${(l.g / 1000).toFixed(1).replace('.', ',')} кг · ${l.q}`, 20, y);
      x.textAlign = 'right'; F(24, 800); x.fillText(held ? '—' : `${l.pay} кр`, 280, y); y += 34;
    }
    if (r.lines.length > 9) { x.textAlign = 'left'; F(22); x.fillText(`и ещё ${r.lines.length - 9}`, 20, y); y += 34; }
    x.fillRect(20, y - 16, 260, 2); y += 22;
    x.textAlign = 'left'; F(30, 800); x.fillText(`${(r.g / 1000).toFixed(1).replace('.', ',')} кг`, 20, y);
    x.textAlign = 'right'; x.fillText(r.merit_s > 0 ? `−${r.merit_s} с` : `${r.pay} кр`, 280, y);
    this.tex.needsUpdate = true; this.t = 0; this.mesh.visible = true; this.last = r.n;
  }
  step(dt) {
    this.t += dt;
    if (!this.mesh.visible) return;
    if (this.t > 26) { this.mesh.visible = false; return; }
    // Grows in short steps of the printer, and bends over with its own weight.
    const k = Math.min(1, Math.floor(this.t / 0.055) * 0.075), L = 0.24 * k, p = this.geo.attributes.position, b = this.base;
    if (this.kWas === k) return;
    this.kWas = k;
    for (let i = 0; i < p.count; i++) {
      const v = (b[i * 3 + 1] + 0.12) / 0.24, s = v * L, a = s * 3.1;
      p.setXYZ(i, b[i * 3], Math.sin(a) / 3.1, (1 - Math.cos(a)) / 3.1);
    }
    const uv = this.geo.attributes.uv;
    for (let i = 0; i < p.count; i++) { const v = (b[i * 3 + 1] + 0.12) / 0.24; uv.setY(i, 1 - (1 - v) * k); }
    p.needsUpdate = true; uv.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

export function createScales(R, L) {
  const {g, view, game} = R;
  const S = statics();
  const buy = L.def.buy;
  const list = [];
  for (const s of R.spots('intake')) {
    if (s.spot.machine) continue;
    const st = L.station(s.place, s.spot.id);
    if (st) list.push(build(s, st));
  }
  function build(s, st) {
    const root = new THREE.Group();
    root.name = `scale:${s.spot.id}`;
    // Its own frame: z to the one who weighs, x to his right.
    const yaw = (s.spot.yaw + 180) * Math.PI / 180;
    root.position.set(...s.spot.pos); root.rotation.y = yaw;
    const G = view.built[s.place]?.group; (G?.children.find((c) => c.name === 'detail') ?? G ?? view.scene).add(root);
    root.add(S.base.clone(true));
    const pan = new THREE.Group(); pan.position.set(PAN[0], PAN[1], PAN[2] - 0.245); pan.add(S.pan.clone(true)); root.add(pan);
    const load = new THREE.Group(); pan.add(load);
    const X = {s, st, place: s.place, id: s.spot.id, root, pan, load, ids: '', shown: 0, tip: 0, tipT: 9, pieces: [], f: R.frameOf(s.place), pushT: -9};
    const c = Math.cos(yaw), q = Math.sin(yaw);
    X.sysOf = (p) => X.f.toSys(add(s.spot.pos, [p[0] * c + p[2] * q, p[1], -p[0] * q + p[2] * c]));
    X.sys = X.sysOf([0, 0.2, 0]);
    X.screen = new Screen(1024, 560, 1.22, 0.667, '#071218'); X.screen.mesh.position.set(0, BOARD_Y, BOARD_Z + 0.0375); X.screen.mesh.rotation.x = -0.1; X.screen.mesh.translateZ(0.002); root.add(X.screen.mesh);
    X.btnMat = new THREE.MeshStandardMaterial({color: 0x4fbf74, roughness: 0.35, metalness: 0.05, emissive: 0x2fbf62, emissiveIntensity: 0.2});
    X.btn = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.028, 32), X.btnMat); X.btn.position.set(BUTTON[0], BUTTON[1] + 0.03, BUTTON[2]); root.add(X.btn);
    X.lampM = lamp(0x4fd6ff, 0.8); const lm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.012), X.lampM); lm.position.set(PRINTER[0], PRINTER[1] - 0.115, PRINTER[2] + 0.118); lm.userData.noCast = true; root.add(lm);
    X.paper = new Paper(root); X.paper.last = st.receipt?.n ?? -1;
    const node = R.data.nodes.find((n) => n.id === s.place);
    X.name = node?.name ?? 'Весы'; X.title = s.spot.name ?? 'Весы';
    X.goods = (s.spot.goods ?? []).map((id) => {
      const G = R.data.goods[id];
      const kg = id === 'crystal' ? null : buy.by_weight * G.base / G.unit_kg;
      return {id, name: G.short, color: G.color, per: id === 'crystal' ? `${buy.crystal} кр за целый` : `${(kg * 10).toFixed(1).replace('.', ',')} кр за 10 кг`};
    });
    // Room for the pieces that slide into the hopper: they are the same meshes.
    return X;
  }
  // A place for each piece in the pan: two rows, then a second layer.
  const bed = (i) => { const l = Math.floor(i / 8), k = i % 8; return [-0.33 + (k % 4) * 0.22 + (l ? 0.06 : 0), 0.012 + l * 0.1, 0.13 + Math.floor(k / 4) * 0.22 + (l ? 0.02 : 0)]; };

  const ore = (X) => { const out = []; for (const t of L.things()) { if ((t.kind === 'chunk' || t.kind === 'crystal') && X.st.goods.includes(t.good ?? 'crystal')) out.push(t); for (const q of t.items ?? []) if ((q.kind === 'chunk' || q.kind === 'crystal') && X.st.goods.includes(q.good ?? 'crystal')) out.push(q); } return out; };
  function here() { const eye = game.eyeWorld(); let best = null, d = 3.6; for (const X of list) { const k = dist(X.sys, eye); if (k < d) { d = k; best = X; } } return best; }
  function cands(X) {
    const my = ore(X), on = X.st.load, held = R.st.labour?.held, g0 = on.reduce((a, t) => a + t.g, 0), pay = on.reduce((a, t) => a + t.pay, 0);
    return [
      {id: 'pan', p: X.sysOf([PAN[0], PAN[1] + 0.08, PAN[2]]), r: 0.34, reach: 2.6,
        l1: my.length ? `E — на весы · ${L.kg(my[0].g)} кг` : on.length ? 'E — снять последний кусок' : 'Весы: куски из рук или ранца',
        l2: my.length > 1 ? `держать E — все ${my.length}` : my.length ? null : on.length ? 'сдать — зелёная кнопка справа' : X.goods.map((q) => q.name).join(', ')},
      {id: 'sell', p: X.sysOf([BUTTON[0], BUTTON[1] + 0.03, BUTTON[2]]), r: 0.09, reach: 2.6, bias: -0.1,
        l1: on.length ? (held ? `E — сдать ${L.kg(g0)} кг в счёт срока` : `E — сдать ${L.kg(g0)} кг за ${pay} кр`) : 'Сдать: сначала положите руду', l2: null},
    ];
  }
  const pick = (X) => R.gaze(cands(X));
  function press(code) {
    if (code !== 'KeyE') return false;
    const X = here();
    const c = X && pick(X);
    if (!c) return false;
    const at = {place: X.place, spot: X.id};
    if (c.id === 'pan') {
      const my = ore(X);
      if (my.length) {
        const put = (all) => () => {
          const r = L.act('labour_weigh', all ? {...at, all: true} : {...at, thing: ore(X)[0]?.id}, c.p, 2.6);
          if (r.ok) { R.sfx('lbThud', {gain: 0.55, k: 0.8, steel: true, at: c.p}); R.hands?.play?.('put', {target: c.p, s: 0.5}); X.bump = 1; }
        };
        return R.hold(`weigh:${X.id}`, 0.55, put(true), {tap: put(false)});
      }
      if (X.st.load.length) { const r = L.act('labour_unweigh', at, c.p, 2.6); if (r.ok) R.sfx('lbThud', {gain: 0.3, k: 0.5, at: c.p}); return true; }
      R.toast('Нет подходящей руды', `берут: ${X.goods.map((q) => q.name).join(', ')}`);
      return true;
    }
    X.pushT = g.t; R.sfx('lbClick', {gain: 0.7, f: 180, at: c.p}); R.hands?.play?.('press', {target: c.p});
    if (!X.st.load.length) { R.toast('На весах пусто'); return true; }
    X.keepIds = X.ids;
    const r = L.act('labour_sell', at, c.p, 2.6);
    if (r.ok) sold(X, r);
    return true;
  }
  function sold(X, r) {
    // The pan tips, the pieces slide into the hopper, the printer runs.
    X.tipT = 0; X.paper.print(r, X.title, r.merit_s > 0);
    X.pieces = X.load.children.slice().map((m, i) => ({m, v: 0, d: 0, w: 0.06 * (i % 4)}));
    X.ids = 'tip';
    R.sfx('lbPrint', {gain: 0.6, at: X.sysOf(PRINTER)});
    R.toast(r.merit_s > 0 ? `Зачтено: срок −${r.merit_s} с` : `Сдано ${L.kg(r.g)} кг · ${r.pay} кр`, r.merit_s > 0 ? `${L.kg(r.g)} кг руды` : 'чек на печати', 3.5);
  }

  function paint(X) {
    const on = X.st.load, held = R.st.labour?.held, pay = on.reduce((a, t) => a + t.pay, 0), my = X.d < 4 ? ore(X).length : 0, r = X.st.receipt;
    const rec = !on.length && X.paper.mesh.visible ? r : null;
    X.screen.draw(`${X.ids}|${Math.round(X.shown / 50)}|${pay}|${held}|${my}|${rec?.n ?? ''}`, g.t, (ui) => {
      const {COL} = ui;
      ui.rect(0, 0, 1024, 74, '#0c1c24'); ui.text(X.title, 26, 52, 42, COL.text, {weight: 800, max: 620}); ui.text(held ? 'счёт срока' : 'оплата сразу', 998, 52, 38, held ? COL.amber : COL.green, {align: 'right', weight: 700});
      ui.text(L.kg(X.shown), 560, 236, 168, on.length || rec ? COL.text : '#38505c', {align: 'right', weight: 800}); ui.text('кг', 580, 236, 76, COL.dim, {weight: 700});
      if (held) ui.text(on.length ? `−${on.length * buy.merit} с` : '', 998, 236, 84, COL.amber, {align: 'right', weight: 800}); else ui.text(on.length || rec ? `${rec ? rec.pay : pay} кр` : '', 998, 236, 96, COL.green, {align: 'right', weight: 800});
      ui.rect(26, 262, 972, 3, COL.line);
      if (rec) {
        ui.text('СДАНО. ЧЕК СЛЕВА', 512, 380, 64, COL.green, {align: 'center', weight: 800});
        ui.text(rec.merit_s > 0 ? `срок короче на ${rec.merit_s} с` : `${rec.pay} кр на счёте`, 512, 450, 46, COL.text, {align: 'center'});
        return;
      }
      if (!on.length) {
        ui.text('Берём:', 26, 320, 38, COL.dim, {weight: 700});
        X.goods.forEach((q, i) => { const x = 26 + (i % 2) * 492, y = 376 + Math.floor(i / 2) * 62; ui.circle(x + 16, y - 13, 15, q.color); ui.text(q.name, x + 44, y, 40, COL.text, {weight: 700}); ui.text(held ? 'в счёт срока' : q.per, x + 470, y, 34, COL.dim, {align: 'right'}); });
        ui.text(my ? `КЛАДИТЕ НА ВЕСЫ: ${my} ${my === 1 ? 'КУСОК' : my < 5 ? 'КУСКА' : 'КУСКОВ'}` : 'РУДА С ЖИЛЫ — НА ВЕСЫ', 512, 526, 42, my ? COL.cyan : COL.faint, {align: 'center', weight: 800});
        return;
      }
      on.slice(-4).forEach((t, i) => { const y = 318 + i * 53, G = R.data.goods[t.good] ?? {}; ui.circle(42, y - 15, 16, G.color ?? COL.dim); ui.text(G.short ?? t.name, 72, y, 45, COL.text, {weight: 700, max: 240}); ui.text(`${L.kg(t.g)} кг`, 478, y, 45, COL.text, {align: 'right'}); ui.text(`чистота ${t.q}`, 790, y, 42, t.q >= 600 ? COL.green : t.q < 350 ? COL.red : COL.dim, {align: 'right'}); ui.text(held ? `−${buy.merit} с` : `${t.pay} кр`, 998, y, 45, held ? COL.amber : COL.green, {align: 'right', weight: 800}); });
      ui.text(on.length > 4 ? `всего кусков: ${on.length} · ЖМИТЕ СДАТЬ` : 'ЖМИТЕ СДАТЬ', 512, 532, 46, COL.green, {align: 'center', weight: 800});
    });
  }

  function step(dt) {
    const eye = game.eyeWorld();
    for (const X of list) {
      X.d = dist(X.sys, eye); X.root.visible = X.d < 160;
      const st = L.station(X.place, X.id); if (st) X.st = st;
      if (X.d > 45) continue;
      const on = X.st.load, ids = on.map((t) => t.id).join();
      // What lies in the pan (after a tip, once the pan is back).
      X.tipT += dt;
      if (X.tipT > 1.7 && ids !== X.ids) {
        X.ids = ids; X.load.clear(); X.pieces = [];
        on.forEach((t, i) => { const m = chunkMesh({...t, kind: t.good === 'crystal' ? 'crystal' : 'chunk'}); m.position.set(...bed(i)); m.rotation.y = i * 2.1; X.load.add(m); });
      }
      const goal = on.reduce((a, t) => a + t.g, 0) || (X.paper.mesh.visible && X.tipT < 26 && X.st.receipt ? X.st.receipt.g : 0);
      if (Math.abs(goal - X.shown) > 1) {
        const was = X.shown; X.shown = Math.abs(goal - X.shown) < 40 ? goal : near(X.shown, goal, dt, 6);
        if (X.shown === goal && was !== goal && goal > 0 && X.tipT > 1.7) R.sfx('lbWeigh', {gain: 0.5, at: X.sys});
      }
      if (X.d < 20) paint(X);
    }
  }
  function animate(dt) {
    for (const X of list) {
      if (!X.root.visible || X.d > 45) continue;
      const k = X.tipT < 0.4 ? X.tipT / 0.4 : X.tipT < 1.15 ? 1 : X.tipT < 1.7 ? 1 - (X.tipT - 1.15) / 0.55 : 0;
      X.bump = Math.max(0, (X.bump ?? 0) - dt * 4);
      X.pan.rotation.x = -0.85 * k * k * (3 - 2 * k); X.pan.position.y = PAN[1] - 0.012 * (X.bump ?? 0) * Math.sin((X.bump ?? 0) * 9);
      if (X.tipT < 1.7) for (const q of X.pieces) if (X.tipT > 0.25 + q.w) { q.v += dt * 2.3; q.d += q.v * dt; q.m.position.z -= q.v * dt; q.m.rotation.x -= dt * 2.2; if (q.d > 0.55) { q.m.position.y -= (q.d - 0.55) * 0.9 * dt * 9; q.m.visible = q.d < 1.25; } if (q.d > 0.7 && !q.hit) { q.hit = true; R.sfx('lbThud', {gain: 0.35, k: 0.8, steel: true, at: X.sys}); } }
      X.btn.position.y = BUTTON[1] + (g.t - X.pushT < 0.18 ? 0.02 : 0.03);
      X.btnMat.emissiveIntensity = X.st.load.length ? 0.6 + 0.4 * Math.sin(g.t * 4) : 0.12;
      X.lampM.set(X.tipT < 2 ? 0xffb53d : 0x4fd6ff, 0.9);
      X.paper.step(dt);
    }
  }
  return {
    list, press, step, animate,
    prompt() { const X = here(), c = X && pick(X); if (!c) return null; const k = R.holdK(`weigh:${X.id}`); return [c.l1, k > 0 ? R.squares(k) : c.l2]; },
    points: {PAN, BUTTON}, point: (X, id) => cands(X).find((c) => c.id === id)?.p ?? null,
    clamp,
  };
}
