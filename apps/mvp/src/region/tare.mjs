// Containers with character (ADR 0069; the core's side is region/tare.rs).
//   net/crates.mjs     the seven bodies and their doors
//   tare/panels.mjs    the displays in the headers
//   tare/things.mjs    the canister, the thermal bag, the hard case
//   tare/cable.mjs     the cable from a rack to a vehicle
//   tare/blast.mjs     a box of charges goes off
//   tare/sounds.mjs    bolts, the seal, the fuse
// Here: what the dot finds on a container, E held at its door, the real
// things on its shelves, the tap of a tank, the socket of a rack, a box of
// charges that is about to go off. What a container holds and is worth, who
// saw a broken seal and what a blast does is decided by the core.
//
// For the other parts: `R.tare.put(item, p, q, eye)` draws a container where
// work/items.mjs says it is, `R.tare.note(id)` — one short line about its
// state (market, board, wristband), `R.tare.title(state)` — its name.
import * as THREE from 'three';
import {containers, openCase, packOf, roomOf, FAR, PULL, TAP, SOCKET, H} from './net/crates.mjs';
import {createPanels} from './tare/panels.mjs';
import {createCable} from './tare/cable.mjs';
import {createBlast} from './tare/blast.mjs';
import {CANISTER} from './tare/things.mjs';
import './tare/sounds.mjs';
import {thingSize} from './things.mjs';
import {placeMove} from './hands/moves.mjs';
import {plural} from './net/kit.mjs';
import {add, sub, dist, mad, qrot, qunrot, qmul, clamp} from '../game/math.mjs';

const Q4 = (q) => new THREE.Quaternion(q[1], q[2], q[3], q[0]);
const comma = (x, n = 1) => x.toFixed(n).replace('.', ',');
const temp = (t) => `${t > 0 ? '+' : ''}${comma(t / 10)} °C`;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mass = (g) => (g >= 1e6 ? `${comma(g / 1e6, 2)} т` : `${Math.round(g / 1000)} кг`);
const cap = (t) => t[0].toUpperCase() + t.slice(1);
/** A point of a side (along it, up, out of it) in the container's own axes, and back. */
const SIN = [0, 1, 0, -1], COS = [1, 0, -1, 0];
const onSide = (n, [u, y, d]) => [d * SIN[n] + u * COS[n], y, d * COS[n] - u * SIN[n]];
const offSide = (n, [x, y, z]) => [x * COS[n] - z * SIN[n], y, x * SIN[n] + z * COS[n]];
const turnOf = (n) => [Math.cos(n * Math.PI / 4), 0, Math.sin(n * Math.PI / 4), 0];

export function createTare(R) {
  const {g, view, game} = R, D = R.data.tare, goods = R.data.goods, ctx = R.hands.ctx, {store, rig} = ctx;
  const REACH = D.reach;
  const panels = createPanels(view.scene), cable = createCable(view.scene), blast = createBlast(R);
  const root = new THREE.Group();
  root.name = 'tare'; view.scene.add(root);
  const st = () => R.st.tare ?? {list: {}, hand: {}};
  const list = () => st().list ?? {};
  const cases = new Map(); // item id → {C, k, side, cut, serial: [], ids: []}
  // Closed ones in a few draws; an open one is a copy of its own, taken from
  // the spare ones, which all exist before the first frame (ADR 0057).
  const closed = containers(goods, 96, 'yard-loads', {shaded: true}), spare = new Map();
  view.scene.add(closed.group);
  function take(good, cut) { const l = spare.get(`${good}|${cut}`); return l?.pop() ?? openCase(goods, good, cut); }
  function store0(C) { const k = `${C.good}|${C.cut}`; C.group.visible = false; if (!spare.has(k)) spare.set(k, []); spare.get(k).push(C); }
  for (const id in goods) { const k = packOf(goods, id); if (D.packs[k].open_s > 0) for (const cut of k === 'sealed' ? [false, true] : [false]) { const C = openCase(goods, id, cut); root.add(C.group); store0(C); } }
  const M4 = new THREE.Matrix4(), Pv = new THREE.Vector3(), Qv = new THREE.Quaternion(), One = new THREE.Vector3(1, 1, 1);
  const near = []; // by the hands this step: {id, it, s, p, q, d}

  // ---- words
  const pack = (s) => D.packs[s.pack] ?? {name: 'Ящик'};
  const good = (s) => goods[s.good] ?? {short: s.good};
  const pieces = (s) => { const x = D.inside[s.good]; return x ? `${s.n} ${plural(s.n, x.one, x.few, x.many)}` : ''; };
  /** «Термоконтейнер: еда · 93 % · +4,0 °C». */
  function title(s) {
    const bits = [`${pack(s).name}: ${good(s).short}`, `${s.cond} %`];
    if (s.pack === 'cold') bits.push(temp(s.temp));
    if (s.pack === 'tank') bits.push(`${Math.round(s.g / 1000)} л`);
    if (s.pack === 'rack' && s.juice < 99.5) bits.push(`заряд ${Math.round(s.juice)} %`);
    if (s.owner) bits.push('чужое');
    return bits.join(' · ');
  }
  /** One short line about the state: what is wrong, or what this kind needs. */
  function note(id, s = list()[id]) {
    if (!s) return '';
    if (s.fuse != null) return 'сейчас взорвётся';
    const bits = [];
    if (s.cond < 100) bits.push(`${s.cond} %${s.why ? `: ${s.why}` : ''}`);
    if (s.pack === 'cold') bits.push(s.temp > D.cold.warm ? `нагрелся: ${temp(s.temp)}` : s.fed ? temp(s.temp) : `${temp(s.temp)}, холод ещё ${clock(s.power_s)}`);
    if (s.pack === 'sealed') bits.push(s.cut ? 'пломба сорвана' : 'пломба цела');
    if (s.pack === 'charge') bits.push('не бить');
    if (s.pack === 'rack' && s.juice < 99.5) bits.push(`заряд ${Math.round(s.juice)} %`);
    if (s.g < s.full_g * 0.995) bits.push(`${Math.round(100 * s.g / s.full_g)} % груза`);
    return bits.join(' · ');
  }
  /** The same in three or four words, for a narrow line on the wristband. */
  function brief(s) {
    if (s.fuse != null) return 'сейчас взорвётся';
    if (s.pack === 'cold') return s.temp > D.cold.warm ? `нагрелся: ${temp(s.temp)}` : `${temp(s.temp)} · ${s.fed ? 'питание есть' : `холод ${clock(s.power_s)}`}`;
    if (s.cut) return 'пломба сорвана';
    if (s.cond < 100 && s.why) return s.why;
    if (s.pack === 'rack') return `заряд ${Math.round(s.juice)} %`;
    if (s.pack === 'sealed') return 'пломба цела';
    if (s.pack === 'charge') return 'не бить';
    return s.g < s.full_g * 0.995 ? `осталось ${mass(s.g)}` : `полный, ${mass(s.g)}`;
  }
  /** What its display says (tare/panels.mjs). */
  function words(s) {
    const {AMBER, RED, GREEN, ICE} = panels.COLORS;
    if (s.fuse != null) return {cond: s.cond, alarm: true, a: 'ОТОЙДИТЕ', b: `взрыв через ${Math.max(0, Math.ceil(s.fuse))} с`};
    const w = {cond: s.cond, a: mass(s.g), b: s.g < s.full_g * 0.995 ? `из ${mass(s.full_g)}` : 'полный'};
    if (s.pack === 'cold') {
      const hot = s.temp > D.cold.warm;
      w.a = temp(s.temp); w.ac = hot ? RED : ICE;
      w.b = hot ? 'нагрелся' : s.fed ? 'питание есть' : s.power_s > 0 ? `холод ещё ${clock(s.power_s)}` : 'батарея села'; w.bc = hot ? RED : s.fed ? GREEN : s.power_s < 90 ? RED : AMBER;
    } else if (s.pack === 'sealed') { w.a = `№ ${s.seal}`; w.b = s.cut ? 'пломба сорвана' : 'пломба цела'; w.bc = s.cut ? RED : GREEN; } else if (s.pack === 'rack') { w.a = `${Math.round(s.juice)} %`; w.ac = s.juice > 30 ? GREEN : AMBER; w.b = 'заряд, розетка'; } else if (s.pack === 'charge') { w.b = 'не бить'; w.bc = AMBER; } else if (s.pack === 'tank') { w.a = `${Math.round(s.g / 1000)} л`; w.ac = ICE; w.b = 'питьевая'; }
    return w;
  }

  /** Freight with character: {name, line — its rule, icon, col, now — how it is at the moment, bad}, or null. */
  const CARE = {cold: ['ice', '#8fdcff'], fragile: ['glass', '#ffb27a'], danger: ['warn', '#ff8a7d']};
  function care(j) {
    const c = D.care[j?.care];
    if (!c) return null;
    const [icon, col] = CARE[j.care], here = j.status !== 'open' && (j.aboard > 0 || j.home > 0 || j.cond < 100), hot = j.temp != null && j.temp > D.cold.warm;
    return {name: c.name, line: c.line, icon, col, now: here ? `${j.cond} %${j.temp != null ? ` · ${temp(j.temp)}` : ''}` : null, bad: hot || j.cond < D.pay.whole, pay: j.pay_now};
  }
  /** The containers of the player and of his freight, the nearest first: {id, name, good, cond, note, bad, d}; `note` is short: the wristband shows it. */
  function cargo() {
    const eye = game.eyeWorld(), out = [];
    for (const it of items()) {
      const s = list()[it.id];
      if (!s || !(s.mine || String(it.contract ?? '').startsWith('net:'))) continue;
      const o = poseOf(it);
      out.push({id: it.id, name: cap(good(s).short), good: s.good, cond: s.cond, note: brief(s), bad: s.cond < D.pay.whole || (s.pack === 'cold' && s.temp > D.cold.warm) || s.cut || s.fuse != null, d: o ? dist(o.p, eye) : 1e9});
    }
    return out.sort((a, b) => a.d - b.d);
  }

  // ---- where they are
  const items = () => R.W.st.items ?? [];
  const poseOf = (it) => R.W.items?.poseOf(it) ?? null;
  const toS = (c, l) => add(c.p, qrot(c.q, l)), toL = (c, p) => qunrot(c.q, sub(p, c.p));
  function survey() {
    near.length = 0;
    const eye = game.eyeWorld(), L = list();
    for (const it of items()) {
      const s = L[it.id], at = it.loc?.at;
      if (!s || (at !== 'place' && at !== 'car' && at !== 'cell')) continue;
      if (at === 'car' && R.vehicles.byId(it.loc.car)?.livery === 'water') continue; // it is in the tanker
      const o = poseOf(it), d = o ? dist(o.p, eye) : 99;
      if (d < 7) near.push({id: it.id, it, s, p: o.p, q: o.q, d});
    }
    near.sort((a, b) => a.d - b.d);
  }
  /** Where the look meets a container: {t, l — in its own axes} or null. */
  function meet(c, eye, dir) {
    const o = toL(c, eye), v = qunrot(c.q, dir);
    let a = 0, b = 6;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(v[i]) < 1e-6) { if (Math.abs(o[i]) > H) return null; continue; }
      const k = Math.sign(v[i]) * H;
      a = Math.max(a, (-k - o[i]) / v[i]); b = Math.min(b, (k - o[i]) / v[i]);
      if (a > b) return null;
    }
    return a > 0 ? {t: a, l: mad(o, v, a)} : null;
  }
  /** The side that looks at the eyes, as the core counts it (tare.rs, `tare_side`). */
  function sideTo(c, eye = game.eyeWorld()) { const l = toL(c, eye); return Math.abs(l[0]) > Math.abs(l[2]) ? (l[0] > 0 ? 1 : 3) : l[2] > 0 ? 0 : 2; }
  const now = (id) => near.find((c) => c.id === id) ?? null;
  const looksAt = (id) => { const c = now(id), {eye, dir} = R.eyeDir(); return !!c && dist(c.p, eye) < REACH + H && !!meet(c, eye, dir); };

  // ---- the open ones: a door that moves and what lies behind it
  function drop(id) { const K = cases.get(id); if (K) store0(K.C); cases.delete(id); }
  function sync(dt) {
    const L = list();
    for (const [id, K] of cases) {
      const s = L[id];
      if (!s || !!s.cut !== K.cut) { drop(id); continue; }
      K.k = clamp(K.k + (s.open ? dt / 0.75 : -dt / 0.5), 0, 1);
      if (s.open) { K.side = s.side; K.shut = false; } else if (K.k <= 0) {
        if (!K.shut) { K.shut = true; const c = now(id); if (c) R.sfx('tareShut', {gain: 0.45, at: c.p}); }
        if (!s.cut) { drop(id); continue; }
      }
      K.C.set(K.k * K.k * (3 - 2 * K.k), K.side);
    }
    for (const id in L) {
      const s = L[id];
      if ((!s.open && !s.cut) || cases.has(id)) continue;
      const C = take(s.good, !!s.cut);
      root.add(C.group); C.group.visible = false;
      cases.set(id, {C, k: 0, side: s.side, cut: !!s.cut, shut: !s.open, serial: [], ids: []});
      C.set(0, s.side);
    }
  }

  /** Where the things of a front row stand, in the axes of the open side. */
  const rows = new Map();
  function rowOf(s, d) {
    const key = `${s.pack}|${d.kind}|${d.name}`;
    let r = rows.get(key);
    if (r) return r;
    const M = roomOf(s.pack), [w, h, dd] = thingSize(d.kind, d), wide = 2 * M.x - 0.04, nc = Math.max(1, Math.min(4, Math.floor(wide / (w + 0.02)))), step = wide / nc;
    r = {at: [], depth: M.z1 - dd - 0.05, h};
    for (const [y, top] of [[M.shelf, M.y1], [M.y0, M.shelf - 0.03]]) if (h < top - y) for (let i = 0; i < nc; i++) r.at.push([(i - (nc - 1) / 2) * step, y, M.z1 - dd / 2 - 0.02]);
    rows.set(key, r);
    return r;
  }
  /** On the heap of a bin: three pieces at the side of the eyes. */
  const heap = {at: [[-0.27, 0.485, 0.27], [0.03, 0.51, 0.3], [0.3, 0.48, 0.25]], depth: 0, h: 0.14};
  const bins = new Map(), passports = new Map();
  /** The passport of a drawn thing: one object a slot, so nothing is dressed again. */
  function thing(d, id) {
    const k = `${d.kind}|${d.name}|${d.quality}`;
    let x = passports.get(id);
    if (x?.k !== k) { if (passports.size > 200) passports.clear(); passports.set(id, x = {k, d: {...d, id}}); }
    return x.d;
  }
  let placed = '';
  function contents() {
    const eye = game.eyeWorld(), out = [];
    let key = '';
    for (const c of near) {
      const s = c.s, d = s.next, bin = s.pack === 'bin';
      if (!d || s.n < 1 || c.d > 4.6 || g.seated) continue;
      let K = cases.get(c.id);
      if (bin) {
        if (c.it.loc.at !== 'place' || c.d > 3.4) { bins.delete(c.id); continue; }
        if (!bins.has(c.id)) bins.set(c.id, {serial: [], ids: [], side: sideTo(c, eye)});
        K = bins.get(c.id);
      } else if (!K || K.k < 0.12) continue;
      const row = bin ? heap : rowOf(s, d), side = K.side, n = Math.min(row.at.length, s.n), q = Q4(qmul(c.q, turnOf(side)));
      if (!bin) K.C.fill((s.n - row.at.length) / Math.max(1, s.full_g / D.inside[s.good].g - row.at.length), row.depth);
      for (let i = 0; i < n; i++) {
        // Taken: the next one is pushed forward into its place.
        let fresh = false;
        K.serial[i] ??= 0;
        if (K.ids[i] && !store.get(K.ids[i])) { K.serial[i]++; fresh = !bin; }
        const id = K.ids[i] = `tare:${c.id}:${i}:${K.serial[i]}`, [u, y, z] = row.at[i], p = toS(c, onSide(side, [u, y, z]));
        out.push({d: thing(d, id), p, q, mid: toS(c, onSide(side, [u, y + row.h / 2, z])), r: 0.055, take: ['tare_take', {item: c.id, was: id}], shut: bin ? null : () => shut(c.id), foreign: !!s.owner, from: fresh ? toS(c, onSide(side, [u, y, z - 0.24])) : null});
        key += `${id}@${p.map((x) => x.toFixed(2)).join()};`;
      }
    }
    if (key === placed) return;
    placed = key;
    store.place('tare', out);
    for (const o of out) if (o.from) { const e = store.get(o.d.id); if (e) e.settle = {from: o.from, q: o.q.clone(), k: 1, t: 0, s: 0.45}; }
  }

  // ---- acts
  const deny = (a, b = '') => { R.toast(a, b); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; };
  const holds = (hid) => R.holdState.id === hid && !R.holdState.done && g.keys.has('KeyE');
  function open(c) {
    if (ctx.held && ctx.two(ctx.held.kind)) return deny('Руки заняты', 'X — поставить');
    if (R.W.tool) R.W.tool = null;
    const hid = `tare-open:${c.id}`, at = toS(c, onSide(sideTo(c), [PULL.x, PULL.y, PULL.z])), cuts = c.s.pack === 'sealed' && !c.s.cut;
    ctx.leanFor(at, 0.8);
    const m = ctx.clip('hold', {target: at, s: 0.9, at: 0.42, loop: () => holds(hid), side: ctx.held ? -1 : 1});
    m.says = () => [`${cuts ? 'Срываете пломбу' : 'Открываете'}: ${good(c.s).short}`, R.squares(R.holdK(hid))];
    ctx.play(m);
    return R.hold(hid, pack(c.s).open_s, () => {
      const r = R.act('tare_open', {item: c.id}, at, REACH);
      if (!r.ok) return;
      if (r.cut) R.sfx('tareSeal', {gain: 0.6, at});
      R.sfx('tareOpen', {gain: 0.5, at, cold: c.s.pack === 'cold', delay: r.cut ? 0.12 : 0});
    }, {keep: () => looksAt(c.id)});
  }
  function shut(id) {
    const c = now(id);
    if (!c || rig.cur) return true;
    const at = toS(c, onSide(c.s.side, [0.5, 0.05, 0.62]));
    ctx.leanFor(at, 0.6);
    return ctx.play(ctx.clip('reach', {target: at, s: 0.5, at: 0.45, side: ctx.held ? -1 : 1, run: () => R.act('tare_shut', {item: id}, at, REACH)}));
  }
  /** Came the thing in the hand out of such a container? */
  const fits = (s, h) => { const x = D.inside[s.good]; return !!h && !!x && h.data.module?.from === 'crate' && h.kind === x.thing && (!h.data.good || h.data.good === s.good) && (!x.name || x.name === h.data.name); };
  function putBack(c) {
    const h = ctx.held, bin = c.s.pack === 'bin', side = bin ? sideTo(c) : c.s.side, row = bin ? heap : rowOf(c.s, c.s.next ?? h.data), p = toS(c, onSide(side, row.at[clamp(c.s.n, 0, row.at.length - 1)])), q = Q4(qmul(c.q, turnOf(side)));
    ctx.leanFor(p, 0.9);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to: () => ({p, q}), s: 0.6,
      run: () => { const r = ctx.send('tare_put', {item: c.id, thing: h.id}, p); if (r.ok) { placed = ''; R.sfx('hand_set', {kind: h.kind, gain: 0.45, at: p}); } else R.sfx('ui', {kind: 'deny', gain: 0.3}); },
    }));
  }
  /** The nearest thing of the row, for E beside the things. */
  function takeOne(c) {
    let e = null, d = 1e9;
    for (const x of store.placed) if (x.tag === 'tare' && x.take?.[1]?.item === c.id) { const q = dist(x.sys, game.eyeWorld()); if (q < d) { d = q; e = x; } }
    return e ? ctx.soon(() => ctx.takeThing(e)) : deny(c.s.n > 0 ? 'Подойдите ближе' : 'Пусто');
  }

  /** The thermal bag held at the open door takes the cold in. */
  function cool(c, l) {
    if (rig.cur) return true;
    const h = ctx.held, at = toS(c, onSide(c.s.side, [clamp(l[0], -0.3, 0.3), 0, 0.5]));
    ctx.leanFor(at, 0.7);
    return ctx.play(ctx.clip('hold', {target: at, s: 1.6, at: 0.5, two: true, run: () => { const r = ctx.send('tare_cool', {item: c.id, thing: h.id}, at); if (r.ok) { R.sfx('tareOpen', {gain: 0.3, at, cold: true}); R.toast('Термосумка охлаждена', `холода на ${Math.round((D.hand.coolbag.cold_s ?? 0) / 60)} минут`, 4); } }}));
  }

  // ---- the tap of a tank
  const neck = (kind) => (kind === 'canister' ? CANISTER.neck[0] : 0);
  function fill(c) {
    const h = ctx.held, d = h.data, side = sideTo(c), Q = Q4(qmul(c.q, turnOf(side))), big = d.ml_max >= 5000;
    if ((d.ml ?? 0) >= d.ml_max) return deny('Полная');
    const tap = {id: `tank:${c.id}`, nozzle: toS(c, onSide(side, TAP.nozzle)), grate: toS(c, onSide(side, TAP.foot)), up: qrot(c.q, [0, 1, 0]), f: {dirToSys: (v) => qrot(c.q, v)}};
    const foot = toS(c, onSide(side, [TAP.foot[0] - neck(h.kind), TAP.foot[1], TAP.foot[2]])), fall = TAP.nozzle[1] - TAP.foot[1] - (h.group.userData.thing.size[1] ?? 0.2) * 0.7;
    let over = false, t = 0, first = true;
    ctx.leanFor(tap.nozzle, 0.8);
    const m = placeMove(rig, {
      clip: 'fill', kind: h.kind, data: d, s: big ? 1.4 : 1.0, share: 0.45, to: () => ({p: foot, q: Q}),
      loop: () => !over && g.keys.has('KeyE') && ctx.held === h,
      step: (p, dt) => {
        if (p < 0.44 || over) { if (over) ctx.taps.open(tap, false); return; }
        if (!g.keys.has('KeyE')) { over = true; return; }
        ctx.taps.open(tap, true, fall, big ? 1.9 : 1.2);
        t += dt;
        if (t < 0.12) return;
        t = 0;
        const r = ctx.send('tare_fill', {item: c.id, thing: h.id}, tap.nozzle, {quiet: !first});
        first = false;
        if (!r.ok) { over = true; return; }
        ctx.taps.st.full = r.ml / r.max;
        if (r.full) { over = true; R.toast(`${d.name}: ${big ? `${Math.round(r.max / 1000)} л` : `${r.max} мл`}`, big ? 'X — поставить · отдать можно у сухого крана' : 'F — пить · G — убрать', 3); }
      },
      end: () => { ctx.taps.open(tap, false); R.sfx('clink', {gain: 0.15}); },
    });
    m.says = () => { const v = ctx.held?.data; return v?.ml_max ? [`${v.name}: ${big ? `${comma((v.ml ?? 0) / 1000)} из ${Math.round(v.ml_max / 1000)} л` : `${v.ml ?? 0} из ${v.ml_max} мл`}`, R.squares((v.ml ?? 0) / v.ml_max)] : null; };
    return ctx.play(m);
  }

  // ---- the socket of a rack
  let feed = null; // {car, k, at}
  const carName = (id) => { const c = R.vehicles.byId(id); return c?.def?.short ?? 'машина'; };
  /** Does the carbine want a battery? */
  const gunLow = () => { const f = R.W.fight?.data?.fighter; return !!f && f.battery < 36; };
  function charge(c, side, gun) {
    const at = toS(c, onSide(side, SOCKET));
    ctx.leanFor(at, 0.6);
    if (gun) return ctx.play(ctx.clip('insert', {target: at, s: 0.9, at: 0.5, run: () => { const r = R.act('tare_charge', {item: c.id, gun: true}, at, REACH); if (r.ok) { R.sfx('tarePlug', {gain: 0.5, at}); R.toast('Батарея карабина полна', `${r.battery} выстрелов`); } }}));
    let t = 1, over = false, first = true;
    const m = ctx.clip('insert', {
      target: at, s: 1.1, at: 0.42, side: ctx.held ? -1 : 1, loop: () => !over && g.keys.has('KeyE'),
      step: (p, dt) => {
        if (p < 0.4 || over) return;
        if (!g.keys.has('KeyE') || !looksAt(c.id)) { over = true; feed = null; return; }
        t += dt;
        if (t < 0.12) return;
        t = 0;
        const r = R.act('tare_charge', {item: c.id}, at, REACH, {quiet: !first});
        if (first && r.ok) R.sfx('tarePlug', {gain: 0.5, at});
        first = false;
        if (!r.ok) { over = true; feed = null; return; }
        feed = {car: r.car, k: r.energy / 100, at};
        if (r.energy >= 99.9) { over = true; feed = null; R.sfx('ui', {kind: 'ok', gain: 0.5}); }
      },
      end: () => { feed = null; },
    });
    m.says = () => (feed ? [`Заряд: ${carName(feed.car)} · ${Math.round(feed.k * 100)} %`, R.squares(feed.k)] : null);
    return ctx.play(m);
  }

  // ---- what the dot finds
  function face(c, m, eye) {
    const s = c.s, side = sideTo(c, eye), h = ctx.held, out = {kind: 'tare', id: c.id, p: toS(c, m.l), r: 0.12, reach: REACH, slack: 0.7};
    const E = (run) => (code) => (code !== 'KeyE' ? false : rig.cur ? true : run());
    if (s.fuse != null) return {...out, lines: () => ['Заряды греются', 'отойдите: сейчас взорвётся'], press: () => true};
    if (s.pack === 'tank') {
      const v = h?.data.ml_max ? h.data : null;
      return {...out, p: toS(c, onSide(side, [TAP.nozzle[0], TAP.nozzle[1], 0.55])), r: 0.62, bias: 0.1, lines: () => [title(s), !v ? 'кран: нужна фляга или канистра' : v.ml < v.ml_max ? `держать E — налить: ${v.name.toLowerCase()}` : `${v.name}: полная`], press: E(() => (v ? fill(c) : deny('Не во что налить', 'фляга и канистра есть в автоматах')))};
    }
    if (s.pack === 'bin') {
      if (c.it.loc.at !== 'place') return null;
      if (h) return fits(s, h) ? {...out, lines: () => [title(s), 'E — положить обратно'], press: E(() => putBack(c))} : null;
      return {...out, bias: 0.9, lines: () => [`${title(s)} · ${pieces(s)}`, s.owner ? 'E — взять (это кража)' : 'E — взять кусок'], press: E(() => takeOne(c))};
    }
    const l = offSide(side, m.l);
    if (s.pack === 'rack' && Math.hypot(l[0] - SOCKET[0], l[1] - SOCKET[1]) < 0.13) {
      const gun = gunLow() && s.open;
      return {...out, id: `${c.id}:socket`, p: toS(c, onSide(side, SOCKET)), r: 0.09, lines: () => [`Розетка стойки · заряд ${Math.round(s.juice)} %`, s.car ? `держать E — зарядить: ${carName(s.car)}` : gun ? 'E — зарядить карабин' : R.vehicles.near(c.p, 5.5).length ? 'машина рядом уже заряжена' : 'подгоните машину ближе 5 м'], press: E(() => (s.car ? charge(c, side, false) : gun ? charge(c, side, true) : deny('Рядом нет машины, которой нужен заряд')))};
    }
    if (!s.open) {
      const cuts = s.pack === 'sealed' && !s.cut, job = c.it.contract && !s.owner;
      return {...out, lines: () => [title(s), cuts ? (s.owner ? 'держать E — сорвать пломбу (это преступление)' : 'держать E — сорвать пломбу: цена ниже на 40 %') : `держать E — открыть${job ? ' · груз наряда' : ''}`], press: E(() => open(c))};
    }
    const back = fits(s, h);
    if (s.pack === 'cold' && h?.kind === 'coolbag') return {...out, bias: 0.9, keys: ['KeyF'], lines: () => [`${title(s)} · ${pieces(s)}`, 'E — охладить сумку · F — закрыть'], press: (code) => (code === 'KeyF' ? shut(c.id) : code === 'KeyE' ? cool(c, l) : false)};
    return {...out, bias: 0.9, keys: ['KeyF'], lines: () => [`${title(s)} · ${pieces(s)}`, h ? (back ? 'E — положить обратно · F — закрыть' : 'F — закрыть') : s.n > 0 ? `E — взять${s.owner ? ' (это кража)' : ''} · F — закрыть` : 'пусто · F — закрыть'], press: (code) => {
      if (code === 'KeyF') return shut(c.id);
      if (code !== 'KeyE') return false;
      if (rig.cur || (cases.get(c.id)?.k ?? 0) < 0.3) return true;
      return h ? (back ? putBack(c) : false) : takeOne(c);
    }};
  }
  ctx.addFocus((eye, out) => {
    if (!near.length || near[0].d > REACH + H + 0.4) return;
    const {dir} = R.eyeDir();
    let best = null, at = null;
    for (const c of near) { if (c.d > REACH + H + 0.4) break; const m = meet(c, eye, dir); if (m && (!best || m.t < at.t)) { best = c; at = m; } }
    if (!best || R.net.panel?.()) return;
    const f = face(best, at, eye);
    if (f) out.push(f);
  });
  /** A flask in the hand and a canister on the ground: poured over. */
  ctx.addFocus((eye, out) => {
    const v = ctx.held?.data;
    if (!v?.ml_max || v.kind === 'canister' || v.ml >= v.ml_max) return;
    for (const e of store.list) if (e.kind === 'canister' && e.data.ml > 0 && e.sys && dist(e.sys, eye) < 2.6) {
      const p = add(e.sys, qrot([e.q.w, e.q.x, e.q.y, e.q.z], [0, 0.18, 0]));
      out.push({kind: 'pour', id: e.id, p, r: 0.24, reach: 2.4, bias: -1.1, lines: () => [`Канистра · ${comma(e.data.ml / 1000)} л`, `E — налить: ${v.name.toLowerCase()}`], press: (code) => (code === 'KeyE' ? pour(e.id, v, p) : false)});
    }
  });
  /** Out of the canister into a flask while the key is down: the canister stands (`at`), or both hands tilt it. */
  function pour(from, flask, at = null) {
    if (rig.cur) return true;
    const key = at ? 'KeyE' : 'KeyF';
    let over = false, t = 1, got = null, first = true;
    const o = {
      loop: () => !over && g.keys.has(key),
      step: (p, dt) => {
        if (p < 0.4 || over) return;
        if (!g.keys.has(key)) { over = true; return; }
        t += dt;
        if (t < 0.12) return;
        t = 0;
        const r = ctx.send('tare_pour', {from, thing: flask.id}, at, {quiet: !first});
        if (first && r.ok) R.sfx('hand_gulp', {gain: 0.4, k: 0.2});
        first = false;
        if (!r.ok) { over = true; return; }
        got = r;
        if (r.full || r.left <= 0) { over = true; R.toast(`${flask.name}: ${r.ml} мл`, `в канистре ${comma(r.left / 1000)} л`); }
      },
      end: () => R.sfx('clink', {gain: 0.12}),
    };
    let m;
    if (at) { ctx.leanFor(at, 0.9); m = ctx.clip('hold', {target: at, s: 1.0, at: 0.45, ...o}); } else {
      const h = ctx.held;
      m = placeMove(rig, {clip: 'tilt', kind: h.kind, data: h.data, s: 1.1, share: 0.45, ...o, to: () => { const {eye, dir} = R.eyeDir(), up = game.frameUp(g.frame), q = qmul(g.frame.q, qmul([Math.cos(g.body.yaw / 2), 0, Math.sin(g.body.yaw / 2), 0], [Math.cos(0.5), 0, 0, -Math.sin(0.5)])); return {p: mad(mad(eye, dir, 0.55), up, -0.48), q: Q4(q)}; }});
    }
    m.says = () => (got ? [`${flask.name}: ${got.ml} из ${got.max} мл`, R.squares(got.ml / got.max)] : null);
    return ctx.play(m);
  }
  /** A vessel on the belt or in the pack that is not full. */
  function flaskOf() { const p = R.st.person ?? {}; return [...(p.belt ?? []), ...(p.back?.items ?? [])].find((t) => t && t.ml_max > 0 && t.kind !== 'canister' && t.ml < t.ml_max) ?? null; }

  // ---- a box of charges that is about to go off
  let puff = 0, beep = 0;
  const lit = new Map(); // where the boxes stood that are about to go off: {up, low}
  function fuses(dt) {
    puff += dt; beep -= dt;
    const L = list(), eye = game.eyeWorld();
    for (const it of items()) {
      const s = L[it.id];
      if (s?.fuse == null) continue;
      const o = poseOf(it);
      if (!o || dist(o.p, eye) > 90) continue;
      const up = qrot(o.q, [0, 1, 0]), k = clamp(1 - s.fuse / D.blast.fuse_s, 0, 1);
      lit.set(it.id, {up, low: it.loc.at === 'car' ? 1.9 : 0.6});
      if (puff > 0.07) for (const n of [0, 1, 2, 3]) {
        const p = add(o.p, qrot(o.q, onSide(n, [(Math.random() - 0.5) * 0.8, 0.28 - Math.random() * 0.7, 0.56]))), v = qrot(o.q, onSide(n, [0, 0.4, 0.8]));
        R.dust.emit({p, v, n: 1, spread: 0.3, size: 0.12 + 0.16 * k, life: 0.9, kind: 'smoke', jitter: 0.03});
        if (Math.random() < 0.3 + 0.5 * k) R.dust.emit({p, v: add(v, up.map((x) => x * 1.4)), n: 1, spread: 1.2, size: 0.03, life: 0.4, kind: 'spark', jitter: 0.02});
      }
      if (beep <= 0) { beep = 0.55 - 0.42 * k; R.sfx('tareFuse', {gain: clamp(7 / (3 + dist(o.p, eye)), 0.05, 0.7), at: o.p, k}); }
    }
    if (puff > 0.07) puff = 0;
  }

  // Freight with character says its rule once, when it is aboard.
  const told = new Set();
  function rules() {
    for (const j of R.st.net?.jobs ?? []) {
      const c = j.status === 'taken' && j.aboard > 0 && !told.has(j.id) && care(j);
      if (!c) continue;
      told.add(j.id);
      R.toast(`${c.name}: ${c.line}`, `${cap(good(j).short)}: ${c.now}`, 6);
    }
  }
  let said = -1e9;
  const quiet = () => { if (g.t - said < 2.5 && g.t >= said) return true; said = g.t; return false; };
  const nameOf = (id) => cap(goods[list()[id]?.good ?? items().find((x) => x.id === id)?.good]?.short ?? 'Груз');
  const hum = {p: null, d: 1e9};
  /** Does it stand on a floor, a bed: one that hangs in a beam or stands on another container shades nothing under it. */
  const stands = (it, p, d) => {
    if (d > 45 || !['place', 'car'].includes(it.loc?.at)) return false;
    const up = game.frameUp(g.frame);
    for (const o of items()) if (o.id !== it.id && o.loc?.at === 'place' && it.loc.at === 'place') { const v = sub(p, o.loc.pos), h = v[0] * up[0] + v[1] * up[1] + v[2] * up[2]; if (h > 0.9 && h < 1.4 && Math.hypot(...v.map((x, i) => x - up[i] * h)) < 1.1) return false; }
    return true;
  };
  const look = (h) => { const q = h; return {place: 'hub', x: q[0], z: q[1], look: [q[0], q[2] ?? 0.7, -6.4]}; };
  return {
    D, note, title, words, care, cargo, list, temp, cases, panels, closed, neck, pour, gunLow,
    near: () => near,
    /** The bodies of a frame: work/items.mjs knows where each stands, `put` draws it there. */
    frame() { closed.begin(); panels.begin(); for (const K of cases.values()) K.C.group.visible = false; },
    put(it, p, q, eye) {
      const d = dist(p, eye);
      if (d > 3000) return;
      M4.compose(Pv.set(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), Qv.set(q[1], q[2], q[3], q[0]), One);
      const C = cases.get(it.id)?.C, s = d < 9 && list()[it.id];
      if (C && d < FAR) { C.group.position.copy(Pv); C.group.quaternion.copy(Qv); C.group.visible = true; closed.stand(M4, stands(it, p, d)); } else closed.add(M4, it.good, d > FAR, d <= FAR, stands(it, p, d));
      if (s) panels.add(it.id, words(s), M4, d);
    },
    shown(dt) { closed.end(); panels.end(dt); },
    /** F with a canister in both hands: into the flask at the belt or in the pack. */
    use(d) { if (d.kind !== 'canister') return null; const v = flaskOf(); return !(d.ml > 0) ? deny('Канистра пуста', 'наполните у крана или у бака с водой') : v ? pour(d.id, v) : deny('Перелить некуда', 'нужна неполная фляга на поясе или в рюкзаке'); },
    /** A tap whose place is short of water, and a canister in the hands: it goes into the tank behind the tap. */
    giveAt(tap) {
      const h = ctx.held, s = st().hand?.short?.[tap.place];
      if (h?.kind !== 'canister' || !(h.data.ml > 0) || !s) return null;
      return {lines: [`Крану не хватает воды · в канистре ${comma(h.data.ml / 1000)} л`, `E — отдать воду: ${Math.max(1, Math.round(s.pay * h.data.ml / h.data.ml_max))} кр`], run: () => {
        if (rig.cur) return true;
        ctx.leanFor(tap.grate, 0.7);
        return ctx.play(ctx.clip('hold', {target: tap.grate, s: 1.8, at: 0.5, two: true, run: () => { const r = ctx.send('tare_give', {place: tap.place, spot: tap.spot.id, thing: h.id}, tap.sys); if (r.ok) { R.sfx('hand_gulp', {gain: 0.5, k: 0}); R.toast('Вода отдана', `+${r.credits ?? 0} кр · вас здесь запомнили`, 4); } }}));
      }};
    },
    step(dt) {
      survey(); sync(dt); contents(); fuses(dt); rules();
      hum.p = null;
      for (const c of near) if (c.s.pack === 'cold' && (c.s.fed || c.s.power_s > 0)) { hum.p = c.p; hum.d = c.d; break; }
      cable.step(feed && {from: feed.at, car: R.vehicles.byId(feed.car)});
      blast.step(dt);
    },
    draw(eye) { cable.draw(eye); blast.draw(eye); },
    voices(T, ear) {
      if (hum.p) T.tare_cold = {gain: 0.06 * clamp(1.4 - hum.d / 6, 0, 1), pos: ear.toEar(hum.p)};
      if (feed) T.tare_charge = {gain: 0.10, pos: ear.toEar(feed.at), k: feed.k};
    },
    fact(f) {
      const d = f.data ?? f, k = f.kind;
      if (k === 'tare_open' && d.cut) R.toast('Пломба сорвана', 'за такой кейс дают меньше', 4);
      if (k === 'tare_worse') {
        const ours = list()[d.item]?.mine || items().find((x) => x.id === d.item)?.contract, p = now(d.item)?.p ?? null;
        if (d.why !== 'согрелся' && (p || R.vehicles.riding)) R.sfx('tareKnock', {gain: 0.35, ...(p ? {at: p} : {})});
        // Warmth takes one by one: a line at the first per cent, then at every ten.
        const tell = d.why !== 'согрелся' || d.cond + d.lost >= 100 || Math.ceil(d.cond / 10) < Math.ceil((d.cond + d.lost) / 10);
        if (ours && tell && !quiet()) R.toast(`${nameOf(d.item)}: ${d.cond} %`, `${d.why ?? 'повреждение'}, −${d.lost} %`, 3.5);
      }
      if (k === 'tare_fuse') R.toast('Заряды греются', `отойдите на ${Math.ceil(D.blast.r)} м: взрыв через ${Math.round(d.s)} с`, 4);
      if (k === 'tare_blast' && d.at) {
        const far = dist(d.at, game.eyeWorld()), o = lit.get(d.item);
        lit.delete(d.item); said = g.t; // what it did to the crates beside it is on their displays
        if (far < 900) blast.boom(d.at, o?.up ?? game.frameUp(g.frame), o?.low);
        if (far < 400) R.sfx('explosion', {gain: clamp(12 / (6 + far), 0.05, 1), at: d.at});
        if (far < 60) R.toast('Ящик зарядов взорвался', `пропало ${mass(d.lost_g)}`, 4);
      }
      if (k === 'tare_charged') R.toast('Машина заряжена', '100 %', 3);
      if (k === 'thing_worse' && !quiet()) R.toast(`${d.name ?? 'Вещь'}: качество ${Math.round(d.quality)}`, 'упала без кейса', 3);
    },
    jumps: [
      {id: 'cargo_yard', label: 'Семь контейнеров в ряд: открыть, взять, налить, зарядить', group: 'district', scenario: 'cargo', stage: 'yard', at: look([-13.1, -2.2])},
      {id: 'cargo_truck', label: 'Грузовик с хрупким и холодным: довезти на 100 %', group: 'district', scenario: 'cargo', stage: 'truck', at: {car: 'v_truck2', seat: 0}},
      {id: 'cargo_warm', label: 'Нагретые медикаменты рядом с холодной едой', group: 'district', scenario: 'cargo', stage: 'warm', at: look([-14.2, -3.6])},
      {id: 'cargo_charge', label: 'Ящик зарядов: выстрел, четыре секунды, взрыв', group: 'district', scenario: 'cargo', stage: 'charge', at: look([-13.1, 6.0, 0.6])},
      {id: 'cargo_seal', label: 'Чужой кейс под пломбой на глазах у грузчика', group: 'district', scenario: 'cargo', stage: 'seal', at: {place: 'hub', x: -45.0, z: 15.2, look: [-43.4, 0.4, 15.2]}},
      {id: 'cargo_hand', label: 'Канистра, термосумка и кейс у контейнеров', group: 'district', scenario: 'cargo', stage: 'hand', at: {place: 'hub', x: -13.1, z: -2.9, look: [-13.1, 0.2, -4.9]}},
    ],
  };
}
