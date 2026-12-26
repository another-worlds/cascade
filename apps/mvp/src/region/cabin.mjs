// The cab for who sits in it (ADR 0097): what is within the reach of a hand is
// taken, put back and pressed there. The diagnostic case stands between the
// seats, a long weapon hangs under the ceiling, a bottle stands in its ring:
// where a place is and what it holds says the core (cabin.rs, `R.data.cabin`,
// `R.st.cabin`), how a thing rides in it and the first shape of the holders is
// here. The finger on the dash: the parts of the two screens that are drawn as
// pressable (cars/dash.mjs draws a frame round the one under the dot) and the
// four toggles under the wide screen.
//
// Sizes of the holders are a contract with the models:
// docs/tasks/2026-12-24-cooler-and-kit-parts.md. Metres of the vehicle: x to
// the right, y up, z back.
//
//   R.cabin.pick()    what the dot is on in the cab (hands.mjs asks), or null
//   R.cabin.down()    the thing in the hand goes to its place (key X)
//   R.cabin.page(c, parts), .hot(c), .note(c)   what the dash of a vehicle shows of it
import {THREE, Kit, C, DEG, clamp, ease, once, solid, lit} from './nodes/common.mjs';
import {CASE} from './diag/kit.mjs';
import {BASE as FRONT, mapRect, works} from './cars/dash.mjs';
import {SECOND_BASE} from './cars/second.mjs';
import {ZOOM_RU} from './cars/nav.mjs';

/** How wide the pages of all the screens of a cab are written. */
const BASE = {...FRONT, ...SECOND_BASE};
import {placeMove} from './hands/moves.mjs';
import {thingSize} from './things.mjs';
import {add, sub, mad, dot, cross, qrot, qunrot, dist} from '../game/math.mjs';

/** How far a cab is furnished, m: the inside of a vehicle is drawn as near as this. */
const NEAR = 15;
/** From the eyes to a screen or a toggle, m. */
const REACH = 1.0;
const RACK = [0, 1.70, -0.33], SHELF = 1.67, RING = [0.05, 0.755, -0.27];
/** The floor of the case's holder: the core knows the middle of the case that stands in it. */
const floorOf = ([x, y, z]) => [x, y - 0.18, z];
const V = (...a) => new THREE.Vector3(...a), I = new THREE.Quaternion(), OVER = new THREE.Quaternion(0, 0, 1, 0);
/** The case stands on its edge along the vehicle: its handle up, its lid to the driver. */
const STANDS = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)));
/** How a thing rides in each place `h`: {p: under it, q, mid, r: for the dot}. */
const RIDES = {
  dock: (d, h) => { const [x, y, z] = floorOf(h.p); return {p: [x + 0.055, y + 0.014 + CASE.d / 2, z], q: STANDS, mid: [x, y + 0.24, z], r: 0.15}; },
  // On its side, the barrel to the right, the magazine ahead.
  rack: (d) => ({p: [0, SHELF + thingSize(d.kind, d)[1], RACK[2]], q: OVER, mid: RACK, r: 0.13}),
  ring: (d) => ({p: RING, q: I, mid: [RING[0], RING[1] + thingSize(d.kind, d)[1] * 0.6, RING[2]], r: 0.05}),
};

// ---- the first shapes: plain boxes in their true sizes
const SHAPES = {
  dock: () => {
    const K = new Kit(), t = 0.014;
    K.box([-0.075, 0, -0.25], [0.075, 0.012, 0.25], C.slate, 0.003);
    for (const s of [-1, 1]) { K.box([s > 0 ? 0.075 - t : -0.075, 0, -0.25], [s > 0 ? 0.075 : -0.075 + t, 0.10, 0.25], C.slate, 0.003); K.box([-0.075, 0, s > 0 ? 0.25 - t : -0.25], [0.075, 0.16, s > 0 ? 0.25 : -0.25 + t], C.slate, 0.003); }
    K.box([-0.05, 0.012, -0.2], [0.05, 0.014, 0.2], C.rubber, 0.0005);
    return K.merge();
  },
  latch: () => { const K = new Kit(); K.box([-0.02, -0.006, -0.007], [0.02, 0.07, 0.005], C.orange, 0.002); K.box([-0.02, 0.05, 0.004], [0.02, 0.068, 0.014], C.rubber, 0.001); return K.merge(); },
  arm: () => {
    const K = new Kit();
    K.box([-0.02, SHELF - 0.012, -0.455], [0.02, SHELF, -0.195], C.gun, 0.002); K.box([-0.02, SHELF - 0.012, -0.205], [0.02, 1.775, -0.193], C.gun, 0.002);
    K.box([-0.017, SHELF - 0.001, -0.45], [0.017, SHELF + 0.001, -0.2], C.rubber, 0.0004);
    return K.merge();
  },
  strap: () => { const K = new Kit(); K.box([-0.014, 0, -0.004], [0.014, 0.085, 0.002], C.rubber, 0.001); K.box([-0.016, 0.075, -0.006], [0.016, 0.092, 0.004], C.orange, 0.001); return K.merge(); },
};

const PART = {battery: 'Батарея', motor: 'Мотор', computer: 'Компьютер', cooler: 'Охлаждение', steer: 'Руль', gun: 'Привод башни'};
const MAIN = ['battery', 'motor', 'computer', 'cooler'], TOGGLES = ['light', 'engine', 'brake', 'warn'];
/** The row of toggles under the wide screen: as the models are made (apps/mvp/vehicles, `screenBox`). */
const CHIN = {truck: [0.016, 0.07], tanker: [0.016, 0.07], buggy: [0.02, 0.062]};

export function createCabin(R) {
  const ctx = R.hands?.ctx, D = R.data.cabin, {g} = R;
  if (!ctx || !D) return {pick: () => null, down: () => true, page: () => null, hot: () => null, note: () => ''};
  const {store, rig} = ctx, all = new Map(), KIT = R.data.diag?.kit.thing, nodes = R.data.forge?.nodes;
  const toSys = (c, p) => add(c.pos, qrot(c.q, p)), q0 = new THREE.Quaternion();
  const st = (id) => R.st.cabin?.cars?.[id] ?? null, isNew = (d) => d.id.startsWith('new:');

  // ---- the holders and what is in them
  function make(c, holds) {
    const root = new THREE.Group(), add1 = (name, p) => { const m = new THREE.Mesh(once(`cab:${name}`, SHAPES[name]), solid()); m.name = name; m.position.set(...p); m.userData.noCast = true; root.add(m); return m; };
    root.name = `cab-${c.id}`;
    const b = {id: c.id, group: c.m.group, holds, root, tag: `cab:${c.id}`, seen: null, let: {}, k: {dock: 0, rack: 0}, latch: null, straps: [], frame: {get q() { return c.q; }, toSys: (p) => toSys(c, p), toLocal: (p) => qunrot(c.q, sub(p, c.pos))}};
    if (holds.dock) { const [x, y, z] = floorOf(holds.dock.p); add1('dock', [x, y, z]); b.latch = add1('latch', [x - 0.03, y + 0.16, z - 0.243]); } // beside the bottle, not into it
    if (holds.rack) for (const s of [-1, 1]) { add1('arm', [s * 0.22, 0, 0]); b.straps.push(add1('strap', [s * 0.22, SHELF, -0.46])); }
    c.m.group.add(root); all.set(c.id, b);
    return b;
  }
  function drop(b) { b.root.removeFromParent(); store.unplace(b.tag); all.delete(b.id); }
  /** What the core says is in the places, drawn there. */
  function fill(b) {
    const s = st(b.id) ?? {}, items = [];
    b.seen = R.st.cabin;
    for (const hold in b.holds) {
      const d = s[hold];
      if (!d || !RIDES[hold]) continue;
      items.push({d, ...RIDES[hold](d, b.holds[hold]), f: b.frame, cab: true, may: true, take: ['cabin_take', {car: b.id, hold, ...(isNew(d) ? {was: d.id} : null)}], say: () => [ctx.describe(d), 'E — взять']});
    }
    store.place(b.tag, items);
  }
  const fits = (h, d) => h.kinds?.includes(d.kind) || h.slots?.includes(d.slot);
  /** The thing out of the hand into its place; the latch and the straps give way to it by themselves. */
  function put(b, hold) {
    const h = ctx.held, c = R.vehicles.byId(b.id);
    if (!h || rig.cur) return true;
    if (st(b.id)?.[hold]) { R.toast('Место занято', b.holds[hold].name); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    const o = RIDES[hold](h.data, b.holds[hold]), to = () => ({p: toSys(c, o.p), q: q0.set(c.q[1], c.q[2], c.q[3], c.q[0]).multiply(o.q)});
    b.let[hold] = g.t + 0.45;
    return ctx.play(placeMove(rig, {kind: h.kind, data: h.data, release: true, to, s: 0.62, run: () => {
      h.group.updateWorldMatrix(true, false);
      const m = h.group.matrixWorld.clone(), r = R.act('cabin_put', {car: b.id, hold}, toSys(c, b.holds[hold].p), D.reach);
      ctx.adopt(false); store.sync();
      if (!r.ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
      fill(b); store.settle(h.id, m, 0.16); R.sfx('hand_set', {kind: h.kind, gain: 0.6, at: toSys(c, o.p)});
    }}));
  }

  // ---- the dash
  /** Where the look meets a screen: [x, y] in the pixels of its page, or null. */
  function onScreen(r, eye, dir) {
    const s = r.s, n = cross(s.x, s.y), way = dot(dir, n), t = dot(sub(s.c, eye), n) / way;
    if (way >= 0 || !(t > 0) || t > REACH) return null;
    const v = sub(mad(eye, dir, t), s.c), u = dot(v, s.x) / s.w + 0.5, w = 0.5 - dot(v, s.y) / s.h;
    return u >= 0 && u <= 1 && w >= 0 && w <= 1 ? [u * BASE[r.id], w * r.h * BASE[r.id] / r.w] : null;
  }
  const onDash = (r, x, y) => { const s = r.s, k = BASE[r.id]; return add(s.c, add(s.x.map((v) => v * (x / k - 0.5) * s.w), s.y.map((v) => v * (0.5 - y * r.w / (k * r.h)) * s.h))); };
  const bad = (c) => { const P = R.vehicles.st(c.id)?.parts ?? {}; return Object.entries(P).filter(([, v]) => v < 60).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null; };
  const nameOf = (id) => PART[id] ?? (id.startsWith('wheel') ? 'Мотор-колесо' : id);
  /** Which side of the vehicle a unit is on, in words. */
  function where(c, id) {
    const w = nodes?.places?.[c.kind]?.[id] ?? null, p = c.m.parts[id]?.center ?? w?.p;
    if (!p) return '';
    const x = Math.abs(p[0]) < c.def.wid * 0.22 ? '' : p[0] < 0 ? 'левый борт' : 'правый борт', z = p[2] < -c.def.len * 0.22 ? 'спереди' : p[2] > c.def.len * 0.22 ? 'сзади' : x ? 'посередине' : 'в середине';
    return x ? `${x}, ${z}` : z;
  }
  /** The code of a machine under its own cover (region/diag.mjs). */
  const codeOf = (id) => R.data.diag?.codes[id.startsWith('wheel') ? 'wheel' : id] ?? null;
  /** What the small screen says of a unit. */
  function pageOf(c, id, parts) {
    const v = parts[id] ?? 100, code = v < 25 ? codeOf(id) : null, home = !!st(c.id)?.dock;
    const what = v >= 60 ? 'исправно' : code ? code.sign : v >= 25 ? 'изношено, но работает' : 'не работает';
    const todo = v >= 60 ? '' : code ? (home ? 'кейс здесь, в кабине' : 'кейса на месте нет') : 'чинят снаружи, у узла';
    return {id, v, name: nameOf(id), code: code?.code ?? '', lines: [what, where(c, id), todo].filter(Boolean)};
  }
  const open = (c, id) => { c.page = id; };
  const key = (code) => () => R.vehicles.press(code);
  const park = () => { const on = !R.vehicles.park(); R.vehicles.park(on); R.sfx('ui', {kind: 'select', gain: 0.4}); };
  /** What can be pressed on a screen now: [{id, x, y, w, h, say, run}]. */
  function zones(c, r) {
    const s = c.told, h = r.h * BASE[r.id] / r.w, out = [], put1 = (id, x, y, w, hh, say, run) => out.push({screen: r.id, id, x, y, w, h: hh, say, run});
    if (SECOND_BASE[r.id]) return R.vehicles.second.zones(c, r);
    if (!s) return out;
    if (r.id === 'main') {
      const low = Math.max(0, 323 - h), y0 = h - 58, b = bad(c);
      if (s.map) { const m = mapRect(h), n = s.map; put1('zoom', m.x, m.y, m.w, m.h, [`Карта: ${ZOOM_RU[n.step]}`, n.manual && n.step === 2 ? 'E — масштаб сам' : `E — ${ZOOM_RU[n.manual ? n.step + 1 : 0]}`], () => R.vehicles.nav.zoom()); }
      put1('park', 14, 249 - low - 46, 250, 64, ['Стояночный тормоз', R.vehicles.park() ? 'E — отпустить' : 'E — включить'], park);
      if (s.warn?.length) { if (b) put1('warn', 14, y0, 992, 50, ['Неисправность', 'E — подробно на малом экране'], () => open(c, b)); } else if (!s.good) {
        put1('light', 14, y0, 190, 50, ['Фары', s.lights ? 'E — выключить' : 'E — включить'], key('KeyL'));
        put1('engine', 208, y0, 210, 50, ['Мотор', s.engine ? 'E — выключить' : 'E — включить'], key('KeyR'));
      }
    } else if (s.mark && !s.page) put1('mark', 14, h - 62, 190, 50, ['Отметка второго', 'E — убрать'], () => R.vehicles.second.drop());
    else if (s.page) put1('back', 14, h - 62, 190, 50, ['Назад', 'E — ко всей машине'], () => open(c, null));
    else {
      const x = 459 * (c.kind === 'truck' ? 0.53 : 0.52) - 12, b = bad(c);
      const [y0, dy] = works(c.kind); MAIN.forEach((id, i) => put1(id, x, y0 + i * dy - dy * 0.72, 459 - x - 4, dy - 2, [PART[id], 'E — подробно'], () => open(c, id)));
      if (b) put1(`bad:${b}`, x, h - 66, 459 - x - 4, 58, [nameOf(b), 'E — подробно'], () => open(c, b));
    }
    return out;
  }
  /** A finger on a point of the dash: the hand that is nearer, the free one when the other holds something. */
  function finger(c, p, run) {
    if (rig.cur) return true;
    const e = g.pose.eye, side = ctx.held || p[0] < e[0] - 0.04 ? -1 : 1;
    return ctx.play(ctx.clip('press', {target: () => toSys(c, p), s: 0.4, at: 0.42, side, run: () => { run(); R.sfx('tick', {gain: 0.25}); }}));
  }
  function toggles(c, r) {
    const s = r.s, [rim, pitch] = CHIN[c.kind] ?? [0.016, 0.062], n = cross(s.x, s.y), t = c.told ?? {}, b = bad(c), on = (v) => (v ? 'E — выключить' : 'E — включить');
    const SAY = {light: ['Фары', on(t.lights)], engine: ['Мотор', on(t.engine)], brake: ['Стояночный тормоз', R.vehicles.park() ? 'E — отпустить' : 'E — включить'], warn: b ? ['Неисправность', 'E — подробно на малом экране'] : ['Неисправностей нет', '']};
    const RUN = {light: key('KeyL'), engine: key('KeyR'), brake: park, warn: () => { if (b) open(c, b); }};
    return TOGGLES.map((id, i) => ({id: `toggle:${id}`, l: mad(add(s.c, add(s.x.map((v) => v * ((i - 1.5) * pitch - 0.013)), s.y.map((v) => v * (-s.h / 2 - rim - 0.031)))), n, 0.022), say: SAY[id], run: RUN[id]}));
  }

  const touch = (c, id, l, r, say, run, hot = null) => ({kind: 'dash', id: `${c.id}:${id}`, p: toSys(c, l), r, reach: REACH + 0.05, sure: true, hot, keys: ['Mouse0'], lines: () => say, press: (k) => (k === 'KeyE' || (k === 'Mouse0' && !ctx.held) ? finger(c, l, run) : false)});
  /** What rides in a place, or the place for what the hand holds. */
  function inPlace(c, b, hold, reach, cands) {
    const h = b.holds[hold], in_ = st(c.id)?.[hold], t = in_ && store.get(in_.id);
    if (t?.where === 'placed') cands.push({kind: 'thing', e: t, p: t.mid ?? t.sys, r: t.r, reach, sure: true, lines: t.say, press: (k) => { if (k !== 'KeyE') return false; if (!rig.cur) b.let[hold] = g.t + 0.35; return ctx.soon(() => ctx.takeThing(t)); }});
    else if (!in_ && ctx.held && fits(h, ctx.held.data)) cands.push({kind: 'hold', id: `${c.id}:${hold}`, p: toSys(c, h.p), r: 0.14, reach, sure: true, lines: () => [h.name, 'E — поставить'], press: (k) => (k === 'KeyE' ? put(b, hold) : false)});
  }
  // From the open door the case is reached too: no need to sit down for it.
  ctx.addFocus((eye, cands) => {
    if (R.vehicles.riding || g.anim || g.seated || g.pose) return;
    for (const [id, b] of all) {
      const c = R.vehicles.byId(id), at = c && b.holds.dock && toSys(c, b.holds.dock.p);
      if (!at || c.driver === 1 || Math.abs(c.v) > 0.3 || c.flags & R.vehicles.FLAG.locked || dist(at, eye) > D.door) continue;
      inPlace(c, b, 'dock', D.door, cands);
    }
  });
  function pick() {
    const me = R.vehicles.riding;
    if (!me || g.anim || me.kind === undefined || R.vehicles.gunning) return null;
    const c = me.car, b = all.get(c.id), {eye, dir} = R.eyeDir(), driver = me.seat === 0, cands = [];
    const e = qunrot(c.q, sub(eye, c.pos)), d = qunrot(c.q, dir);
    for (const r of c.m.screens ?? []) {
      if (!BASE[r.id] || (r.id === 'main' && !driver) || (SECOND_BASE[r.id] && me.seat !== 1)) continue;
      const at = onScreen(r, e, d);
      if (at) { const z = zones(c, r).find((q) => at[0] >= q.x && at[0] <= q.x + q.w && at[1] >= q.y && at[1] <= q.y + q.h); return z ? {...touch(c, `${r.id}:${z.id}`, onDash(r, ...at), 0.05, z.say, z.run, z), d: 0} : null; }
      if (r.id === 'main') for (const t of toggles(c, r)) cands.push(touch(c, t.id, t.l, 0.016, t.say, t.run));
    }
    if (b) for (const hold in b.holds) inPlace(c, b, hold, D.reach, cands);
    return cands.length ? R.gaze(cands) : null;
  }

  return {
    pick, all,
    /** Key X in the cab: into the place under the dot, or into any that takes it. */
    down() {
      const me = R.vehicles.riding, b = me && all.get(me.id), f = ctx.focus;
      if (!ctx.held) return true;
      if (f?.kind === 'hold') return f.press('KeyE');
      const list = Object.keys(b?.holds ?? {}).filter((h) => fits(b.holds[h], ctx.held.data)), free = list.find((h) => !st(me.id)?.[h]);
      if (free) return put(b, free);
      R.toast(list.length ? 'Место занято' : 'В кабине этому нет места', 'G — убрать в рюкзак или на пояс'); R.sfx('ui', {kind: 'deny', gain: 0.3});
      return true;
    },
    page: (c, parts) => (c.page ? pageOf(c, c.page, parts) : null),
    hot: (c) => { const f = R.hands.focus; return f?.kind === 'dash' && f.hot && f.id.startsWith(`${c.id}:`) ? f.hot : null; },
    note: (c) => { const s = st(c.id); if ((R.st.person?.world ?? []).some((d) => d.on?.car === c.id)) return 'На машине стоит кейс: она не поедет'; return s && D.holds[c.kind]?.dock && !s.dock && ctx.held?.kind !== KIT ? 'Кейс не на месте' : ''; },
    /** A place of a cab in the system frame (the bots). */
    at: (id, hold) => { const c = R.vehicles.byId(id), h = c && D.holds[c.kind]?.[hold]; return h ? toSys(c, h.p) : null; },
    /** Where to look to press a part of a screen or a toggle: the vehicle's metres (the bots). */
    spot(id, what) {
      const c = R.vehicles.byId(id);
      for (const r of c?.m.screens ?? []) {
        if (!BASE[r.id]) continue;
        const z = zones(c, r).find((q) => `${r.id}:${q.id}` === what); if (z) return toSys(c, onDash(r, z.x + z.w / 2, z.y + z.h / 2));
        const t = r.id === 'main' && toggles(c, r).find((q) => q.id === what); if (t) return toSys(c, t.l);
      }
      return null;
    },
    step(dt) {
      const {eye} = R.eyeDir(), me = R.vehicles.riding;
      for (const c of R.vehicles.cars) {
        if (!c) continue;
        if (c.page && me?.i !== c.idx) c.page = null;
        const holds = D.holds[c.kind];
        if (!holds || !c.m?.group) continue;
        const b = all.get(c.id), near = !(c.flags & (R.vehicles.FLAG.hidden | R.vehicles.FLAG.wreck)) && dist(c.pos, eye) < NEAR;
        if (b && (!near || b.group !== c.m.group)) drop(b); else if (!b && near) make(c, holds);
      }
      for (const b of all.values()) {
        if (!R.vehicles.byId(b.id)) { drop(b); continue; }
        if (b.seen !== R.st.cabin) fill(b);
        const s = st(b.id);
        for (const hold of ['dock', 'rack']) { const shut = s?.[hold] && !(b.let[hold] > g.t); b.k[hold] = clamp(b.k[hold] + (shut ? -dt : dt) / 0.22); }
        if (b.latch) b.latch.rotation.x = -70 * DEG * ease(b.k.dock);
        for (const m of b.straps) m.rotation.x = -80 * DEG * ease(b.k.rack);
        const f = R.hands.focus, hot = f?.kind === 'hold' && f.id.startsWith(`${b.id}:`) ? f.id.slice(b.id.length + 1) : '';
        for (const m of b.root.children) m.material = hot && (hot === 'dock') === ['dock', 'latch'].includes(m.name) ? lit() : solid();
      }
    },
  };
}
