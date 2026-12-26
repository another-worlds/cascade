// The racks of the armoury and of the black market: a board on the wall with
// hooks for long weapons and a shelf for what is thrown, a price under each.
// What hangs there is the real thing with its own parts; E takes it into the
// hands, E at the rack hangs it back, the desk beside takes the money
// (region/arms/shop.rs keeps the count and knows what left unpaid).
import * as THREE from 'three';
import {Kit, P, solid, print, plate, pull, FONT} from '../forge/kit.mjs';
import {add, mad, dist, sub} from '../../game/math.mjs';
import {LIE, LIE_OLD, THROWN} from './shapes.mjs';
import {thingBox} from '../things.mjs';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1);
const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** How a rack looks: the garrison's is painted and straight, the raiders' is what they had. */
const STYLE = {
  armoury: {board: {c: 0x7c8a80, r: 0.7, m: 0.1, g: 0.05}, frame: {c: 0x20262a, r: 0.5, m: 0.4}, peg: P.steel, trim: P.orange, sign: 'ОРУЖЕЙНАЯ «КОРДОНА»', sub: 'взять, осмотреть, оплатить у терминала', bg: '#141b18', fg: '#ffd9a0', lamp: {c: 0xe9f3ff, r: 0.5, g: 2.6}},
  black: {board: {c: 0x8a6548, r: 0.82, m: 0.1, g: 0.05}, frame: {c: 0x2a221c, r: 0.7, m: 0.35}, peg: {c: 0x8a6a4a, r: 0.5, m: 0.7}, trim: {c: 0xb4522a, r: 0.5}, sign: 'СТВОЛЫ', sub: 'трогать можно, уносить — за деньги', bg: '#24130c', fg: '#ffb35a', lamp: {c: 0xffb469, r: 0.5, g: 2.4}},
};

export function createRacks(R) {
  const {g} = R, D = R.data.arms, ctx = R.hands.ctx, store = R.hands.store, racks = [];
  const inPlace = (s, u, y, off) => { const {at, n} = s.rack, side = [n[2], 0, -n[0]]; return [at[0] + side[0] * u + n[0] * off, at[1] + y, at[2] + side[2] * u + n[2] * off]; };

  for (const s of D.shops) {
    const built = R.view.built[s.place];
    if (!s.rack || !built) continue;
    const st = STYLE[s.id] ?? STYLE.armoury, W = D.racks.w, n = s.rack.n, yaw = Math.atan2(n[0], n[2]);
    const root = new THREE.Group(); root.name = `rack-${s.id}`; root.position.set(...s.rack.at); root.rotation.y = yaw; root.userData.noCast = true;
    // In the rack's own axes: +x to the right of who faces it, +z to him.
    const k = new Kit(), w = W / 2;
    k.box([-w, 0.98, 0.004], [w, 2.24, 0.03], st.board, 0.004);
    k.box([-w, 0.98, 0.004], [w, 1.128, 0.045], st.board, 0.004); // over the rail of the room's wall
    for (let i = 0; i < 7; i++) k.box([-w + 0.02, 1.13 + i * 0.165, 0.029], [w - 0.02, 1.142 + i * 0.165, 0.036], st.frame, 0.001);
    for (const x of [-w, w]) k.box([x - 0.035, 0.96, 0], [x + 0.035, 2.3, 0.05], st.frame, 0.006);
    k.box([-w - 0.035, 2.24, 0], [w + 0.035, 2.3, 0.05], st.frame, 0.006); k.box([-w - 0.035, 2.3, 0], [w + 0.035, 2.315, 0.3], st.frame, 0.004);
    k.box([-w + 0.1, 2.285, 0.215], [w - 0.1, 2.3, 0.25], st.lamp, 0.002);
    for (const x of [-w + 0.05, w - 0.05]) k.add(pull([[0, 0], [0.28, 0], [0.28, -0.012], [0.02, -0.12], [0, -0.12]], 0.012, 0.0015), st.frame, {p: [x, 2.3, 0], r: [0, -Math.PI / 2, 0]});
    // Pairs of hooks with a soft lip, one pair to a weapon.
    for (const [u, y] of D.racks.guns) for (const x of [-0.24, 0.13]) {
      const off = D.racks.off;
      k.box([u + x - 0.011, y - 0.052, 0.03], [u + x + 0.011, y - 0.034, off + 0.05], st.peg, 0.003); k.box([u + x - 0.013, y - 0.053, off + 0.04], [u + x + 0.013, y + 0.012, off + 0.056], st.trim, 0.004); k.box([u + x - 0.02, y - 0.075, 0.028], [u + x + 0.02, y - 0.012, 0.042], st.frame, 0.003);
    }
    // The shelf: a mat with nests, its lip.
    k.box([-w, 0.962, 0.05], [w, 0.985, 0.55], st.frame, 0.004); k.box([-w + 0.04, 0.985, 0.07], [w - 0.04, 0.996, 0.53], P.rubber, 0.003); k.box([-w, 0.955, 0.55], [w, 1.0, 0.562], st.trim, 0.003);
    k.box([-w, 0, 0.0], [w, 0.1, 0.5], st.frame, 0.004); for (let i = 0; i < 4; i++) { const a = -w + i * W / 4 + 0.03, b = a + W / 4 - 0.06; k.box([a, 0.13, 0.53], [b, 0.93, 0.552], st.board, 0.006); k.box([(a + b) / 2 - 0.09, 0.79, 0.552], [(a + b) / 2 + 0.09, 0.81, 0.572], st.peg, 0.003); }
    k.box([-w + 0.004, 0.1, 0.02], [w - 0.004, 0.955, 0.535], st.frame, 0.002);
    k.mark(print(st.sign, {w: 1024, h: 132, bg: st.bg, fg: st.fg, weight: 800, size: 100}), 2.1, 0.27, [0, 2.56, 0.012], 'z', {c: 0xffffff, r: 0.5, g: 0.55});
    k.mark(print(st.sub, {w: 1024, h: 72, bg: st.bg, fg: '#d9e2e6', weight: 600, size: 50}), 2.1, 0.1475, [0, 2.262 + 0.004, 0.0515], 'z', {c: 0xffffff, r: 0.5, g: 0.3});
    k.box([-1.09, 2.415, 0], [1.09, 2.705, 0.01], st.frame, 0.003);
    root.add(new THREE.Mesh(k.merge(), solid()));
    // The prices: one plate a hook, one strip under the shelf's lip.
    const tags = D.racks.guns.map(([u, y]) => { const t = plate(0.62, 0.105, 744, 126); t.mesh.position.set(u + 0.4, y - 0.208, 0.045); root.add(t.mesh); return t; }); // beside the cell, under the grip and the butt
    const small = D.racks.small.map(([u]) => { const t = plate(0.25, 0.105, 300, 126); t.mesh.position.set(u, 0.905, 0.556); root.add(t.mesh); return t; });
    // What hangs is lit from the canopy: a dark weapon must be seen on its board.
    const lamp = new THREE.PointLight(st.lamp.c, 11, 7, 1.7); lamp.name = `rack-${s.id}`; lamp.position.set(0, 2.05, 1.15); root.add(lamp);
    built.group.add(root);
    racks.push({s, st, root, tags, small, key: '', near: false, tag: `rack:${s.id}`});
  }

  const shopOf = (id) => R.st.arms?.shops?.find((x) => x.id === id) ?? null;
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), I = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p0 = V(0, 0, 0), s0 = V(1, 1, 1);
  /** Where a piece of the rack is and how it is turned (system frame): long ones hang by their side, the rest stand. */
  function seat(r, it) {
    const D2 = D.racks, F = g.frames[r.s.place], n = r.s.rack.n, side = [n[2], 0, -n[0]], guns = D2.guns.length, long = it.i < guns;
    const [u, y] = long ? D2.guns[it.i] : D2.small[it.i - guns];
    const l = inPlace(r.s, u, y - (long ? 0 : 0.004), long ? D2.off : 0.3);
    if (long && (LIE[it.kind] ?? LIE_OLD[it.kind])) {
      // The muzzle to the left of who looks, the rail up.
      B.makeBasis(V(-n[0], -n[1], -n[2]), V(0, 1, 0), V(...side)).setPosition(l[0] + side[0] * 0.02, l[1], l[2] + side[2] * 0.02);
      M.multiplyMatrices(B, I.copy(LIE[it.kind] ?? LIE_OLD[it.kind]).invert());
    } else M.makeRotationY(Math.atan2(n[0], n[2]) + (it.kind === 'battery' ? 0 : -0.5)).setPosition(l[0], l[1], l[2]);
    M.decompose(p0, q0, s0);
    const own = long && thingBox(it.kind, it)?.mid; if (own) p0.add(V(...own).applyQuaternion(q0)); // the store lays it by its middle
    const f = F.q, q = new THREE.Quaternion(f[1], f[2], f[3], f[0]).multiply(q0);
    return {p: F.toSys([p0.x, p0.y, p0.z]), q, mid: F.toSys(long ? [l[0], l[1] + 0.02, l[2]] : [l[0], l[1] + 0.06, l[2]]), r: long ? 0.2 : 0.05};
  }
  const gunLine = (it) => { const w = R.data.forge.weapons[it.kind]; return w ? `качество ${Math.round(it.q ?? 500)}` : ''; };
  function tag(t, name, price, state) {
    t.draw(`${name}|${price}|${state}`, (c, w, h) => {
      c.fillStyle = state === 'out' ? '#1a2023' : '#0b1a20'; c.fillRect(0, 0, w, h); c.fillStyle = state === 'mine' ? '#5fe08a' : state === 'out' ? '#3a464c' : '#e8752a'; c.fillRect(0, 0, 10, h);
      const fit = (s, px, max) => { do { c.font = `700 ${px}px ${FONT}`; px -= 2; } while (c.measureText(s).width > max && px > 18); };
      c.textBaseline = 'middle'; c.textAlign = 'left';
      if (w > 400) {
        const pr = price == null ? '' : `${money(price)} кр`; c.font = `800 60px ${FONT}`; const pw = c.measureText(pr).width;
        c.fillStyle = '#5fe08a'; c.textAlign = 'right'; c.fillText(pr, w - 20, h / 2 + 3); c.textAlign = 'left';
        c.fillStyle = state === 'out' ? '#7b8a91' : '#eaf6ff'; fit(name, 50, w - pw - 62); c.fillText(name, 28, h / 2 + 3);
      } else {
        c.fillStyle = state === 'out' ? '#7b8a91' : '#eaf6ff'; fit(name, 40, w - 30); c.fillText(name, 22, 38);
        c.fillStyle = '#5fe08a'; c.font = `800 52px ${FONT}`; c.fillText(price == null ? '—' : `${money(price)} кр`, 22, 91);
      }
    });
  }
  const short = (it) => ({smoke: 'Дымовая', frag: 'Осколочная', stun: 'Вспышка', battery: 'Батарея'}[it.kind] ?? it.name);
  function show(r) {
    const shop = shopOf(r.s.id), F = g.frames[r.s.place], near = dist(F.toSys(r.s.rack.at), R.game.eyeWorld()) < 60;
    if (!near || !shop) { if (r.near) { store.unplace(r.tag); r.near = false; r.key = ''; } return; }
    const un = Object.entries(R.st.arms.unpaid ?? {}).filter(([, u]) => u.shop === r.s.id), h = R.hands.held?.()?.id ?? '';
    const key = `${shop.goods.map((x) => `${x.i}:${x.id}:${x.price}`).join('|')}/${un.map(([id, u]) => `${id}:${u.slot}`).join('|')}/${shop.shut ?? ''}/${h}`;
    if (key === r.key && r.near) return;
    r.key = key; r.near = true;
    const guns = D.racks.guns.length;
    store.place(r.tag, shop.goods.map((it) => ({d: {id: it.id, kind: it.kind, name: it.name, module: it.module, g: it.g, slot: null}, ...seat(r, it), take: ['arms_take', {rack: r.s.rack.id, i: it.i}],
      say: () => [`${it.name} · ${money(it.price)} кр`, shopOf(r.s.id)?.shut ?? `E — взять в руки${gunLine(it) ? ` · ${gunLine(it)}` : ''}`]})));
    const put = (i, name, price, state) => { const t = i < guns ? r.tags[i] : r.small[i - guns]; if (t) tag(t, name, price, state); };
    for (let i = 0; i < guns + D.racks.small.length; i++) {
      const it = shop.goods.find((x) => x.i === i), u = un.find(([, x]) => x.slot === i)?.[1];
      if (it) put(i, i < guns ? it.name : short(it), it.price, 'on'); else if (u) put(i, 'у вас в руках', u.price, 'mine'); else put(i, r.s.stock?.[i] ? 'продано' : 'свободно', null, 'out');
    }
  }

  // ---- hanging back what was taken
  const near = () => {
    const p = R.st.arms?.unpaid?.[R.hands.held?.()?.id ?? ''], r = p && racks.find((x) => x.s.id === p.shop);
    if (!r) return null;
    const guns = D.racks.guns, long = p.slot < guns.length, [u, y] = long ? guns[p.slot] : D.racks.small[p.slot - guns.length];
    return {r, u: p, p: g.frames[r.s.place].toSys(inPlace(r.s, u, y, long ? D.racks.off : 0.3))};
  };
  function back(x) {
    const h = R.hands.held?.();
    if (!h) return true;
    ctx.leanFor(x.p);
    R.hands.play('put', {target: x.p, s: 0.5, run: () => { const r = ctx.send('arms_put', {rack: x.r.s.rack.id}, x.p); if (r.ok) { R.sfx('armHook', {gain: 0.6, at: x.p, k: 1}); x.r.key = ''; show(x.r); } }});
    return true;
  }
  R.hands.addFocus((eye, out) => {
    const x = near();
    if (x && dist(x.p, eye) < 2.7) out.push({kind: 'rack', id: x.r.s.id, p: x.p, r: 0.42, reach: 2.45, sure: true, bias: -0.3, lines: () => ['Повесить обратно', `E — на стойку: ${x.u.name}`], press: (code) => code === 'KeyE' && ctx.soon(() => back(x))});
    else if (R.hands.held?.()) for (const r of racks) {
      if (!r.near) continue;
      const c = g.frames[r.s.place].toSys(inPlace(r.s, 0, 1.45, 0.1));
      if (dist(c, eye) < 3) out.push({kind: 'rack-full', id: r.s.id, p: c, r: 1.1, reach: 2.6, sure: true, bias: 0.6, lines: () => ['Руки заняты', 'G — убрать, тогда можно взять со стойки'], press: () => false});
    }
  });
  let clock = 0;
  return {
    racks, seat,
    /** The system point of a place of a rack, for the bots' gaze. */
    pointOf(shop, i) { const r = racks.find((x) => x.s.id === shop), n = D.racks.guns.length, [u, y] = i < n ? D.racks.guns[i] : D.racks.small[i - n]; return g.frames[r.s.place].toSys(inPlace(r.s, u, y + (i < n ? 0.01 : 0.05), i < n ? D.racks.off : 0.3)); },
    step(dt) {
      clock -= dt; if (clock > 0 && R.stT < g.t - 0.001) return; clock = 0.1;
      for (const r of racks) show(r);
      // The armoury opens its door to those with a name; whoever is in goes out freely.
      const d = R.view.built.garrison?.doors?.armoury_door, a = shopOf('armoury');
      if (d && a) { const z = D.shops[0].zone, l = g.frames.garrison.toLocal(R.game.eyeWorld()), inside = z.min.every((v, i) => l[i] > v - 0.6 && l[i] < z.max[i] + 0.6); d.lock = a.shut && !inside ? 'garrison' : null; }
    },
    fact(f) {
      if (f.kind === 'arms_taken') R.sfx('armHook', {gain: 0.55});
      if (f.kind === 'arms_paid') { R.sfx('armPaid', {gain: 0.6}); }
      if (f.kind === 'arms_stolen') R.toast('Вынесено без оплаты', 'это кража: стол записал', 5);
    },
    THROWN, sub, mad, add, ONE,
  };
}
