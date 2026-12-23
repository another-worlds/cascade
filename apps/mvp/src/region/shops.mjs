// The shops of the city and of the main station (ADR 0092): weapons, modules
// and food in the port, in the works and in the ring's night quarter. What a
// shelf holds is a real thing: E takes it into the hand, there it is looked
// at, the till on the counter takes the money, E at its place puts it back.
// Carried out unpaid it is a theft. The core keeps the count, the stock and
// the prices (crates/cascade-core/src/mvp/region/shops.rs); the data of the
// shops, their walls and their shelves is mvp-shops.json.
//
//   shops/rooms.mjs    walls, windows, fronts, lamps and the light they lay
//   shops/shelves.mjs  hooks, cases, pedestals, benches, trays, their plates
//   shops/till.mjs     the screen on the counter
//   shops/food.mjs     noodles, pies, cups and how they are eaten
//   shops/words.mjs    signs and prices on one picture a shop
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, solid, glass as glassMat} from './forge/kit.mjs';
import {numbersOf, effectOf} from './forge/screen.mjs';
import {makePeople, crowds} from '../people.mjs';
import {dist, D2R} from '../game/math.mjs';
import {SHOTS, out, tone} from '../audio/shots.mjs';
import {placeMove} from './hands/moves.mjs';
import {STYLE, SIGNS, WAYS, buildRoom, buildWay, bake, signOf, hallOf, at} from './shops/rooms.mjs';
import {buildFixture, shortOf} from './shops/shelves.mjs';
import {buildTill, tillPages} from './shops/till.mjs';
import {createEating} from './shops/food.mjs';
import {createWords, money} from './shops/words.mjs';

/** Goods are drawn from so near, m; so many new ones a tenth of a second. */
const NEAR = 46, STEP = 2;
/** Who will be over the edge of a shop in so many seconds hears what is owed. */
const AHEAD = 0.9;
const num = (v, d = 0) => (+v).toFixed(d).replace('.', ',');

Object.assign(SHOTS, {
  /** A few words over a counter: a voice without words. */
  shop_word(E, t, o) { const d = out(E, t, o, 0.10), f = 118 + 60 * (o?.k ?? 0.3); for (let i = 0; i < 5; i++) { const s = t + i * 0.135 + (i % 2) * 0.03, b = f * (1 + 0.16 * Math.sin(i * 2.3)); tone(E, d, s, 'sawtooth', b, b * 0.94, 0.10, 0.045, 0.02); tone(E, d, s, 'sine', b * 4.1, b * 3.6, 0.09, 0.03, 0.02); } },
});

export function createShops(R) {
  const D = R.data.shops;
  if (!D?.shops || !R.hands || !R.data.forge) return {};
  const {g, view} = R, ctx = R.hands.ctx, store = R.hands.store, F = R.data.forge, all = [], ways = [];
  const eating = createEating(R), pages = tillPages(R);
  const live = (id) => R.st.shops?.list?.find((x) => x.id === id) ?? null, unpaid = () => R.st.shops?.unpaid ?? {};
  /** What a person calls a kind that is not on its shelf now. */
  const nameOf = (gd) => (gd.kind === 'module' ? F.modules[gd.module]?.name : null) ?? gd.name ?? D.things[gd.kind]?.name ?? F.weapons[gd.kind]?.name ?? null;

  // ---------- what stands
  for (const s of D.shops) {
    const built = view.built[s.place];
    if (!built?.group) continue;
    const st = STYLE[s.id] ?? STYLE.city_arms, ring = s.till.at[1] < -300, room = s.kind !== 'food' && s.id !== 'ring_old', floor = s.till.at[1] - (room ? 1.04 : 1.08);
    const G = new THREE.Group(); G.name = `shop:${s.id}`;
    // Inside the ring only the ring is drawn, outside only the station (view.mjs, `sealed`).
    if (ring) { G.userData.ring = 'in'; G.visible = false; }
    const k = new Kit(), glass = [], lamps = [], words = createWords(1024, 1), solids = (D.places[s.place]?.solids ?? []).filter((q) => q.shop === s.id);
    const paints = [buildRoom(k, glass, words, s, solids, st, lamps)];
    for (const q of SIGNS) if (q.shop === s.id) paints.push(sign(k, words, q, st, s));
    const fixtures = s.fixtures.map((f) => buildFixture(R, k, glass, words, s, {...f, slots: f.slots ?? D.layouts[f.layout]}, st, lamps));
    const till = buildTill(R, s, k, st, G);
    if (k.list.length) { const m = new THREE.Mesh(bake(k.merge(), lamps, {sky: room ? 0.10 : 0.03, y: room ? floor : -1e9}), solid()); m.name = `shop:${s.id}:room`; m.receiveShadow = true; m.userData.noCast = true; G.add(m); }
    if (glass.length) { const m = new THREE.Mesh(mergeGeometries(glass), glassMat()); m.renderOrder = 2; m.name = `shop:${s.id}:glass`; m.userData.noCast = true; G.add(m); }
    G.add(words.done(`shop:${s.id}:words`));
    for (const p of paints) p();
    // Lamps for what lies here and for hands; the room itself is lit by its paint.
    const roof = solids.find((q) => q.look === 'roof');
    if (roof) {
      const [x0, , z0] = roof.min, [x1, top, z1] = roof.max, wide = x1 - x0 > z1 - z0;
      roofed(built.group, roof, top);
      for (const e of [0.27, 0.73]) lamp(G, st.light, 6.5, 7.5, wide ? [x0 + (x1 - x0) * e, floor + 2.22, (z0 + z1) / 2] : [(x0 + x1) / 2, floor + 2.22, z0 + (z1 - z0) * e]);
    } else for (const f of s.fixtures) { const M = new THREE.Matrix4().makeRotationY(f.yaw * D2R + Math.PI).setPosition(...f.at); lamp(G, st.light, 2.6, 3.4, new THREE.Vector3(0, f.type === 'pair' ? 2.35 : 0.72, f.type === 'pair' ? 0.9 : 0.42).applyMatrix4(M).toArray()); }
    const q = s.seller, people = q?.at ? makePeople({stand: [[q.at[0], q.at[1], q.yaw * D2R, q.pose ?? 'stand', q.figure]], walk: []}, G, {y: floor, light: () => ({c: [st.light >> 16 & 255, st.light >> 8 & 255, st.light & 255].map((c) => (c / 255) ** 2.2 * 0.62), d: [0.1, 0.95, 0.3], sun: 0})}) : null;
    built.group.add(G);
    // A person like any other of the place: can be hurt, falls, and somebody else comes (folk.mjs).
    if (people) R.folk?.add?.(s.place, `${s.place}/seller_${s.id}`, people.list[0], floor, null, crowds.at(-1));
    const f0 = g.frames[s.place];
    all.push({s, st, G, words, fixtures, till, people, floor, walls: solids.filter((b) => b.min[1] < floor + 1.2 && b.max[1] > floor + 0.5), F: f0, tag: `shop:${s.id}`, sys: f0.toSys(s.till.at), key: '', n: 0, near: false, seats: new Map(), says: 0, saidT: -1e9, was: 1e9});
  }
  /** A lamp of the hall that hangs over a shop shines on its roof, not on the goods under it: lights know no walls, so its reach ends there. */
  function roofed(group, {min, max}, top) {
    const p = new THREE.Vector3(), inv = new THREE.Matrix4();
    group.updateMatrixWorld(true); inv.copy(group.matrixWorld).invert();
    group.traverse((o) => {
      if (!o.isPointLight || !o.userData.air?.dir) return;
      o.getWorldPosition(p).applyMatrix4(inv);
      if (p.x > min[0] && p.x < max[0] && p.z > min[2] && p.z < max[2] && p.y > top) o.distance = Math.min(o.distance, p.y - top + 0.05);
    });
  }
  function lamp(G, c, power, far, p) { const l = new THREE.PointLight(c, power, far, 1.7); l.name = G.name; l.position.set(...p); G.add(l); }
  /** Large words over a front or on a side wall. */
  function sign(k, words, q, st, s) {
    const [x, y, z] = q.pos, t = q.n[0] ? 0 : 2, l = 2 - t, mn = [x, y - q.h / 2 - 0.035, z], mx = [x, y + q.h / 2 + 0.035, z];
    mn[l] -= q.w / 2 + 0.035; mx[l] += q.w / 2 + 0.035; mn[t] -= 0.03; mx[t] += 0.03;
    k.box(mn, mx, st.line, 0.01);
    if (q.feet != null) for (const e of [-0.36, 0.36]) { const a = [x, q.feet, z], b = [x, mn[1] + 0.01, z]; a[l] += e * q.w - 0.03; b[l] += e * q.w + 0.03; a[t] -= 0.024; b[t] += 0.024; k.box(a, b, st.line, 0.005); }
    const c = words.plate(at([x + q.n[0] * 0.0325, y, z + q.n[2] * 0.0325], q.n), q.w, q.h, Math.min(200, 1000 / q.w));
    return () => words.paint(c, 'big', (cx, W, H) => (q.hall ? hallOf(cx, W, H, q.big) : signOf(cx, W, H, st.sign, s.kind, q.big, q.small)));
  }
  // The boards at the forks, one mesh and one picture a place.
  for (const place of new Set(WAYS.map((w) => w.place))) {
    const built = view.built[place]; if (!built?.group) continue;
    const k = new Kit(), words = createWords(1024, 1.1), G = new THREE.Group(); G.name = `shop-ways:${place}`;
    const paints = WAYS.filter((w) => w.place === place).map((w) => buildWay(k, words, w, D.shops)), m = new THREE.Mesh(k.merge(), solid());
    m.userData.noCast = true; G.add(m, words.done(`shop-ways:${place}:words`)); paints.forEach((p) => p()); built.group.add(G); ways.push(G);
  }

  // ---------- what lies on the shelves
  /** The place `i` of the shelf `f` (its id in the data) in the system's frame. */
  const shelf = (x, f) => x.fixtures.find((q) => q.f.id === f);
  function seat(x, f, i, it) {
    const o = shelf(x, f).seat(i, it), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), w = x.F.q;
    o.m.decompose(p, q, s);
    return {p: x.F.toSys(p.toArray()), q: new THREE.Quaternion(w[1], w[2], w[3], w[0]).multiply(q), mid: x.F.toSys(o.mid), r: o.r};
  }
  /** The second line of the visor: what it is good for, short. */
  function good(it) {
    const w = F.weapons[it.kind];
    if (w) { const n = numbersOf(F, it.kind, it.module?.parts ?? null); return `${num(n.range)} м · урон ${n.pellets > 1 ? `${num(n.pellets)}×` : ''}${num(Math.max(n.damage, n.charge_dmg))}${it.used ? ' · подержанный' : ''}`; }
    if (it.module?.type === 'module') return effectOf(F, it.module, 1);
    const own = {battery: 'запас для карабина и винтовки', medpen: 'F — укол, здоровье', smoke: 'дым на 26 секунд', gunpack: 'длинное оружие и карманы, 34 л', guncase: 'одно или два длинных', guncrate: 'пять стволов, в двух руках', backpack: '32 л на спину', handbox: '55 л, в двух руках', multitool: 'режет, варит, чинит', tester: 'находит неисправный узел', wrench: 'колёса и крепёж', microbench: 'верстак, который носят с собой'}[it.kind];
    return own ?? (it.hot ? 'горячее' : it.ml ? `${it.ml} мл` : '');
  }
  const data = (it) => ({id: it.id, kind: it.kind, name: it.name, module: it.module, g: it.g, ml: it.ml ?? undefined, ml_max: it.ml ?? undefined, tea: it.tea, hot: it.hot, quality: it.q, slot: null});
  function show(x) {
    const S = live(x.s.id), far = dist(x.sys, R.game.eyeWorld());
    x.far = far;
    if (!S || far > NEAR) { if (x.near && far > NEAR + 4) { store.unplace(x.tag); x.near = false; x.key = ''; x.n = 0; x.words.rest(); } return; }
    const mine = Object.entries(unpaid()).filter(([, u]) => u.shop === x.s.id), key = `${S.goods.map((q) => `${q.f}:${q.i}:${q.id}:${q.price}`).join('|')}/${mine.map(([id, u]) => `${id}:${u.f}:${u.i}`).join('|')}/${Object.keys(S.empty ?? {}).join()}/${S.shut ?? ''}/${R.hands.held?.()?.id ?? ''}`;
    if (key === x.key && x.near && x.n >= S.goods.length) return;
    const fresh = key !== x.key; x.key = key; x.near = true;
    // A thing a step: to make a rifle's shape takes a while, and nobody sees the shelf from there yet.
    if (x.n < S.goods.length) x.n = far < 8 ? S.goods.length : x.n + STEP;
    store.place(x.tag, S.goods.slice(0, x.n).map((it) => ({d: data(it), ...seat(x, it.f, it.i, it), take: ['shop_take', {shop: x.s.id, f: it.f, i: it.i}],
      say: () => { const now = live(x.s.id); return [`${it.name} · ${money(now?.goods.find((q) => q.id === it.id)?.price ?? it.price)}`, now?.shut ?? `E — взять в руки${good(it) ? ` · ${good(it)}` : ''}`]; }})));
    if (!fresh) return;
    for (const q of x.fixtures) q.f.slots.forEach((_, i) => {
      const f = q.f.id;
      const it = S.goods.find((y) => y.f === f && y.i === i), u = mine.find(([, y]) => y.f === f && y.i === i)?.[1], gd = q.f.goods?.[i], why = S.empty?.[`${f}#${i}`];
      if (it) q.paint(i, {state: 'on', name: shortOf(it), kind: it.kind, module: it.module?.type === 'module' ? it.module : null, price: it.price, q: it.q});
      else if (u) q.paint(i, {state: 'mine', name: gd ? shortOf({...gd, name: u.name}) : u.name, kind: gd?.kind, module: gd?.module, price: u.price});
      else if (gd && nameOf(gd)) q.paint(i, {state: 'out', name: shortOf({...gd, name: nameOf(gd)}), kind: gd.kind, module: gd.module, q: gd.q, why});
      else q.paint(i, {state: 'free'});
    });
  }

  // ---------- putting back, hands that are busy
  /** The place of what is in the hand, if it came from a shelf here. */
  function home() {
    const h = R.hands.held?.(), u = h && unpaid()[h.id], x = u && all.find((y) => y.s.id === u.shop);
    return x ? {x, u, h, seat: seat(x, u.f, u.i, {...h.data, kind: h.kind})} : null;
  }
  function putBack(o) {
    const {x, h, seat: to} = o;
    ctx.leanFor(to.p);
    return ctx.play(placeMove(ctx.rig, {
      kind: h.kind, data: h.data, release: true, to: () => ({p: to.p, q: to.q}),
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('shop_put', {}, to.p);
        if (r.ok) { R.sfx(F.weapons[h.kind] ? 'armHook' : 'clink', {gain: F.weapons[h.kind] ? 0.6 : 0.18, at: to.p, k: 1}); x.key = ''; show(x); store.settle(h.id, m, 0.1); }
      },
    }));
  }
  R.hands.addFocus((eye, cands) => {
    const o = home();
    if (o && dist(o.seat.mid, eye) < 2.7) cands.push({kind: 'shop', id: o.x.s.id, p: o.seat.mid, r: Math.max(0.16, o.seat.r), reach: 2.45, sure: true, bias: -0.3, lines: () => ['Положить обратно', `E — на место: ${o.u.name}`], press: (code) => code === 'KeyE' && ctx.soon(() => { const q = home(); return q ? putBack(q) : true; })});
    if (!R.hands.held?.()) return;
    for (const x of all) if (x.near && x.far < 9) for (const e of store.placed) if (e.tag === x.tag && dist(e.mid ?? e.sys, eye) < 2.6) {
      const it = live(x.s.id)?.goods.find((q) => q.id === e.id);
      if (it) cands.push({kind: 'shop-full', id: e.id, p: e.mid ?? e.sys, r: e.r ?? 0.1, reach: 2.45, sure: true, bias: 0.4, lines: () => [`${it.name} · ${money(it.price)}`, `руки заняты: G — убрать${good(it) ? ` · ${good(it)}` : ''}`], press: () => false});
    }
  });

  // ---------- the people behind the counters
  const VOICE = {city_arms: 0.1, city_modules: 0.7, city_food: 0.9, station_arms: 0, station_modules: 1, station_food: 0.2, ring_noodle: 0.3, ring_bar: 0.05, ring_old: 0.15};
  /** The words on the visor now: gone as soon as the eyes are on a thing or on a screen. */
  let said = null;
  const looks = () => !!(R.hands.focus || R.screens.focus || R.hands.busy);
  function speak(x, line) {
    x.saidT = g.t; x.says++;
    R.toast(live(x.s.id)?.who ?? x.s.seller.name, line, 4.5); said = g.toast;
    const at0 = x.s.seller?.at ?? x.s.seller?.old;
    R.sfx('shop_word', {gain: 0.30, k: VOICE[x.s.id] ?? 0.3, at: at0 ? x.F.toSys([at0[0], x.floor + 1.55, at0[1]]) : x.sys});
  }
  function talk(x) {
    const says = x.s.seller?.says; if (!says?.length || g.seated || g.t < g.toast?.until || live(x.s.id)?.alone) return;
    const e = x.F.toLocal(R.game.eyeWorld()), a = x.s.stand.at, d = Math.hypot(e[0] - a[0], e[2] - a[1]), near = d < 2.3 && Math.abs(e[1] - x.floor - 1.6) < 1;
    // A word when one comes up, another one on the next visit.
    if (near && !x.here && g.t - x.saidT > 60) { if (looks()) return; speak(x, says[x.says % says.length]); }
    x.here = near || (x.here && d < 6);
  }

  // ---------- the threshold
  /** Does the way from `a` along `v` meet a box before the share `t1` of it? */
  const meets = (a, v, b, t1) => {
    let t0 = 0;
    for (const i of [0, 2]) {
      if (Math.abs(v[i]) < 1e-6) { if (a[i] < b.min[i] || a[i] > b.max[i]) return false; continue; }
      const p = (b.min[i] - a[i]) / v[i], q = (b.max[i] - a[i]) / v[i];
      t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    }
    return t0 <= t1;
  };
  /** Is one at the edge of a shop, or over it in a moment at this pace, with no wall in between? */
  function leaving(x) {
    const {min, max} = x.s.zone, e = x.F.toLocal(R.game.eyeWorld()), v = g.seated ? [0, 0, 0] : x.F.dirToLocal(g.frame.dirToSys(g.body.vel));
    let t = AHEAD;
    for (const i of [0, 2]) {
      if (Math.min(e[i] - min[i], max[i] - e[i]) < 0.75) return true;
      if (Math.abs(v[i]) > 0.5) t = Math.min(t, ((v[i] > 0 ? max[i] : min[i]) - e[i]) / v[i]);
    }
    return t < AHEAD && !x.walls.some((b) => meets(e, v, b, t));
  }
  /** Unpaid goods on the way out of their shop: what is owed. */
  function edge() {
    const owed = Object.values(unpaid()), out = all.filter((x) => owed.some((u) => u.shop === x.s.id) && leaving(x));
    return out.length ? {sum: owed.reduce((a, u) => a + (out.some((x) => x.s.id === u.shop) ? u.price : 0), 0)} : null;
  }

  let clock = 0, warn = null;
  const jump = (id, label, stage, hint) => {
    const x = all.find((y) => y.s.id === stage), s = x?.s; if (!s) return null;
    const station = s.place === 'station', where = {place: s.place, x: s.stand.at[0], z: s.stand.at[1], look: s.stand.look, ...(hint != null ? {hint} : {})};
    return {id, label, group: station ? 'station' : 'city', pad: station ? ['station', 'station_pad_1'] : null, at: () => where, after: () => R.act('debug_setup', {scenario: 'shops', stage: id === 'shop-sell' ? 'sell' : stage, name: id})};
  };
  return {
    ahead: 1, all, pages, eating, ways,
    /** For the wristband's map; the canteen and the ring's counters are there by the names of their rooms. */
    mapPoints: () => all.filter((x) => x.s.seller?.at || x.s.id === 'city_food').map(({s, floor}) => ({id: `shop:${s.id}`, place: s.place, kind: {arms: 'arms', modules: 'shop', food: 'eat'}[s.kind], name: `«${s.name}» · ${s.what}`, pos: [s.stand.at[0], floor, s.stand.at[1]]})),
    /** F and the left button with a thing in the hand: null when it is not of a shop (hands/uses.mjs). */
    use(d) {
      const u = unpaid()[d.id];
      if (u && ['food', 'drink', 'med', 'air', 'ammo'].includes(d.class ?? D.things[d.kind]?.class)) { R.toast('Сначала оплатите', `${d.name}: ${money(u.price)} у кассы`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
      return eating.use(d);
    },
    /** The system point of a place of a shelf, for the bots' gaze: by shop, fixture and place. */
    pointOf(id, f, i) { const x = all.find((y) => y.s.id === id), it = live(id)?.goods.find((q) => q.f === f && q.i === i); return x ? seat(x, f, i, it ?? {kind: shelf(x, f).f.goods?.[i]?.kind ?? 'battery'}).mid : null; },
    step(dt) {
      if (said) { if (g.toast !== said) said = null; else if (looks()) { g.toast = null; said = null; } }
      clock -= dt;
      if (clock <= 0 || R.stT >= g.t - 0.001) { clock = 0.1; for (const x of all) { show(x); if (x.near && x.far < 12) talk(x); } warn = Object.keys(unpaid()).length ? edge() : null; }
    },
    draw(eye) {
      // Who is hurt goes down, who is killed lies there: folk.mjs says it, here they are only drawn.
      for (const x of all) if (x.people) { const on = x.far < 80 && x.G.visible !== false; x.people.root && (x.people.root.visible = on); if (on) x.people.update(g.t, x.F.toLocal(eye)); }
    },
    /** The till's own words first, then the shelf that the eyes are on, then what is owed; a weapon's keys (arms.mjs, forge.mjs) wait until it is paid for. */
    prompt() {
      if (R.hands.busy || R.screens.focus) return null;
      const f = R.hands.focus, h = R.hands.held?.(), u = h && unpaid()[h.id];
      if (f?.kind === 'shop' || f?.kind === 'shop-full') return f.lines();
      if (warn) return [`Не оплачено: ${money(warn.sum)}`, 'касса на прилавке · вынести — это кража'];
      return u && !f && F.weapons[h.kind] ? [`${u.name} · ${money(u.price)}`, 'платят у кассы · E у полки — положить обратно'] : null;
    },
    fact(f) {
      const x = f.data?.shop && all.find((y) => y.s.id === f.data.shop); if (!x) return;
      if (f.kind === 'shop_taken') { if (F.weapons[f.data.kind]) R.sfx('armHook', {gain: 0.5}); x.key = ''; }
      if (f.kind === 'shop_paid') { R.sfx('armPaid', {gain: 0.6}); x.key = ''; }
      if (f.kind === 'shop_sold') { R.sfx('armPaid', {gain: 0.6}); x.key = ''; }
      if (f.kind === 'shop_stolen') { R.toast('Вынесено без оплаты', `это кража: ${money(f.data.price)}, порт записал`, 5); x.key = ''; }
      if (f.kind === 'shop_back') x.key = '';
    },
    jumps: [
      jump('shop-city-arms', 'Город · «Калибр»: оружие, витрина, касса', 'city_arms', 20),
      jump('shop-city-modules', 'Город · «Резьба»: модули на стойках', 'city_modules', 20),
      jump('shop-city-food', 'Город · «Лапша у колодца»: взять, оплатить, съесть', 'city_food', 20),
      jump('shop-sell', 'Город · «Калибр»: продать своё оружие', 'city_arms', 20),
      jump('shop-station-arms', 'Станция · «Затвор»: оружие в ремонтном цехе', 'station_arms', 0),
      jump('shop-station-modules', 'Станция · «Форсаж»: модули', 'station_modules', 0),
      jump('shop-station-food', 'Станция · столовая «Орбита»: еда с подноса', 'station_food', 0),
      jump('shop-ring-noodle', 'Кольцо · «Ким и дочери»: купить лапшу', 'ring_noodle', -370),
      jump('shop-ring-bar', 'Кольцо · «Второй пилот»: кружка и сэндвич', 'ring_bar', -370),
      jump('shop-ring-old', 'Кольцо · лавка старых вещей: купить и продать', 'ring_old', -370),
    ].filter(Boolean),
  };
}
