// The person's own stores (ADR 0089): the cabinet «Хранилище» at every hatch of
// `region().store`. A thing from the hand is laid on the rollers (E on the
// opening), the glass door slides down, the bed goes down to the belt with it.
// What is asked for at the screen comes up the same way and lies there until a
// hand takes it. The core has the things, the times and the post between the
// places (region/store.rs); drawn and played here: the cabinet
// (stores/cabinet.mjs), its screen (stores/screen.mjs), the hands.
//
// For the other parts:
//   R.stores.list    the hatches: {id, store, place, name, pos, f, G, t (its screen)}
//   R.stores.brief() what lies where, for the wristband: {rows: [{id, short, n}], way: {n, s} | null}
import * as THREE from 'three';
import {thingSize} from './things.mjs';
import {createShots} from './hands/shots.mjs';
import {placeMove, awayMove} from './hands/moves.mjs';
import {SCREEN_PX} from './screens.mjs';
import {createCabinets, SCREEN, SCREEN_Y, BED_Z, LAMP} from './stores/cabinet.mjs';
import {createStoreScreen, span, things} from './stores/screen.mjs';
import {createPanel} from '../ui/panel.mjs';
import {SHOTS, out, tone, burst} from '../audio/shots.mjs';
import {add, sub, mad, cross, dist, qmul, qrot, qunrot, qYawPitch, clamp, D2R} from '../game/math.mjs';

/** The hands reach a hatch from here (the core: person.rs, REACH). */
const REACH = 2.6;
/** Seconds: the door shuts, the bed goes its whole way; so long before a thing comes the hatch gets ready. */
const DOOR = 0.24, BED = 0.5, SOON = 1.1;
/** The share of a move in which the door shuts (away) or the empty bed goes down (up to the hand). */
const SHUT = 0.28, FETCH = 0.3;
const NEAR = 3.4, SEE = 90;
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0);

Object.assign(SHOTS, {
  /** The glass door slides: air, a soft stop. */
  store_door(E, t, o) { const d = out(E, t, o, 0.45); burst(E, d, t, 'white', 'bandpass', 620, 1500, 0.9, 0.24, 0.2, 0.04); tone(E, d, t + 0.22, 'sine', 155, 82, 0.11, 0.42, 0.003); burst(E, d, t + 0.22, 'white', 'lowpass', 1400, 500, 0.8, 0.04, 0.2, 0.002); },
  /** The bed goes down to the belt or comes up: a small motor under load. */
  store_lift(E, t, o) { const d = out(E, t, o, 1.0), a = o.up ? 1 : 1.36, b = o.up ? 1.4 : 0.95; tone(E, d, t, 'sawtooth', 64 * a, 64 * b, 0.62, 0.07, 0.06); tone(E, d, t, 'triangle', 262 * a, 262 * b, 0.62, 0.05, 0.06); burst(E, d, t, 'white', 'bandpass', 1900, 2300, 1.6, 0.6, 0.05, 0.08); tone(E, d, t + 0.6, 'sine', 118, 70, 0.10, 0.4, 0.003); },
  /** It is there: two soft notes. */
  store_ready(E, t, o) { const d = out(E, t, o, 0.9); for (const [f, at] of [[784, 0], [1175, 0.13]]) { tone(E, d, t + at, 'sine', f, f, 0.42, 0.26, 0.006); tone(E, d, t + at, 'triangle', f * 2, f * 2, 0.2, 0.05, 0.004); } },
});

export function createStores(R) {
  const F = R.data.store, {g, view} = R, ctx = R.hands?.ctx;
  if (!F?.hatches?.length || !ctx) return null;
  const cabs = createCabinets(F), [BEDY, WIDE, HIGH] = F.open, FRONT = cabs.front;
  const now = () => (R.st.t ?? 0) + Math.max(0, g.t - R.stT);
  const NONE = {lies: null, moves: null, queue: []};
  const st = () => R.st.store ?? {}, gate = (h) => st().gates?.[h.id] ?? NONE;
  const items = (s) => st().items?.[s] ?? [];

  // ---------- the cabinets and their screens ----------
  const list = [];
  for (const h of F.hatches) {
    const f = g.frames[h.place], group = view.built[h.place]?.group;
    if (!f || !group) continue;
    const a = h.yaw * D2R, n = [-Math.round(Math.sin(a)), 0, -Math.round(Math.cos(a))].map((v) => v + 0), x = cross([0, 1, 0], n), turn = qYawPitch(a + Math.PI, 0);
    const G = cabs.make(h.id);
    G.root.position.set(...h.pos);
    G.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)));
    G.root.visible = false;
    group.add(G.root);
    const H = {...h, f, n, turn, G, door: 0, k: 1, want: {door: 0, bed: 1}, hold: -1, moving: null, lamp: '', far: 1e9};
    /** A point of the cabinet's own metres in the system frame, and back. */
    H.toSys = (p) => f.toSys(add(h.pos, qrot(turn, p)));
    H.toOwn = (p) => qunrot(turn, sub(f.toLocal(p), h.pos));
    /** The bed as a frame that moves: things lie in it. */
    H.bed = {
      get q() { return qmul(f.q, turn); },
      toSys: (p) => H.toSys([p[0], p[1] + cabs.bedY(ease(H.k)), p[2] + BED_Z]),
      toLocal: (p) => { const l = H.toOwn(p); return [l[0], l[1] - cabs.bedY(ease(H.k)), l[2] - BED_Z]; },
    };
    // Its screen is one of the district's (screens.mjs): the gaze, the keys, the finger work by themselves.
    const panel = createPanel({w: SCREEN_PX[0], h: SCREEN_PX[1]}); panel.sleep();
    const tex = new THREE.CanvasTexture(panel.canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...SCREEN), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
    const center = add(mad(h.pos, n, FRONT - 0.0065), [0, SCREEN_Y, 0]);
    mesh.position.set(...mad(center, n, 0.002)); mesh.quaternion.copy(G.root.quaternion); mesh.visible = false; mesh.name = `region-screen-${h.id}`;
    panel.onto(mesh, tex); group.add(mesh);
    H.t = {id: h.id, kind: 'store', name: `Хранилище · ${F.stores[h.store].short}`, place: h.place, pos: add(mad(h.pos, n, FRONT), [0, BEDY + HIGH / 2, 0]), center, n, xa: x, ya: [0, 1, 0], size: [...SCREEN], panel, tex, mesh, st: {}, clock: 0, note: null, awake: false};
    H.mouth = () => f.toSys(H.t.pos);
    R.screens.list.push(H.t); R.screens.byId[h.id] = H.t;
    list.push(H);
  }

  // ---------- pictures of the kinds that no shop sells, and of the weapons by a passport ----------
  const shots = createShots(view.renderer), LOOK = {ingot: {good: 'alloy'}, chunk: {good: 'ore_fe'}, can: {ml: 500, ml_max: 500}, seedtray: {ml: 2300, ml_max: 2300}};
  for (const [weapon, w] of Object.entries(R.data.forge?.weapons ?? {})) LOOK[w.thing] = {name: w.name, module: {type: 'weapon', weapon, parts: Object.fromEntries(Object.entries(w.start).map(([slot, id]) => [slot, {id, q: 600, own: false}]))}};
  let own = [];
  view.prepare.later(() => {
    own = Object.entries(R.data.things ?? {}).filter(([k, d]) => d.class !== 'body' && (!(d.price > 0) || LOOK[k])).map(([k, d]) => [k, {name: d.name, ...LOOK[k]}]);
    shots.order(own);
  }, () => { for (const [k, d] of own) shots.take(k, d); shots.done(); });

  // ---------- how a thing lies on the bed ----------
  /** Its long side along the rollers, its face to the player; what stands too tall lies on its back. */
  function lieOf(kind, data) {
    const [w, h, d] = thingSize(kind, data), q = new THREE.Quaternion();
    if (h > HIGH - 0.03) { q.setFromAxisAngle(X1, -Math.PI / 2); return {p: [0, d / 2, Math.min(h / 2, cabs.deep / 2)], q, mid: [0, d / 2, 0], r: clamp(Math.max(w, h) * 0.4, 0.06, 0.3)}; }
    if (d > w * 1.05) q.setFromAxisAngle(Y1, Math.PI / 2);
    return {p: [0, 0, 0], q, mid: [0, h * 0.55, 0], r: clamp(Math.max(w, d) * 0.4, 0.05, 0.3)};
  }
  /** What moves with the bed is drawn on it; what lies there is a thing for the hand. */
  function show(h, id, moving) {
    const S = ctx.store, d = id ? items(h.store).find((x) => x.id === id) : null;
    if (h.moving && (h.moving !== id || !moving)) {
      const e = S.get(h.moving);
      if (e?.where === 'bed' && h.moving !== id) S.forget(h.moving);
      h.moving = null;
    }
    if (d && moving) {
      if (h.shown) { S.unplace(`hatch:${h.id}`); h.shown = false; }
      const e = S.entry(d), l = lieOf(d.kind, d);
      if (e.where !== 'bed' || e.group.parent !== h.G.bed) {
        e.where = 'bed'; e.settle = e.fly = null;
        h.G.bed.add(e.group); e.group.position.set(...l.p); e.group.quaternion.copy(l.q); e.group.scale.set(1, 1, 1);
      }
      h.moving = id;
      return;
    }
    if (!d) { if (h.shown) { S.unplace(`hatch:${h.id}`); h.shown = false; } return; }
    const l = lieOf(d.kind, d);
    S.place(`hatch:${h.id}`, [{d, p: l.p, q: l.q, mid: l.mid, r: l.r, f: h.bed, take: ['store_take', {hatch: h.id}], may: true}]);
    h.shown = true;
  }
  let seen = null;
  function sync() {
    if (seen === R.st) return;
    seen = R.st;
    for (const h of list) { const q = gate(h); if (q.moves || q.lies || h.moving || h.shown) show(h, q.moves?.thing ?? q.lies, !!q.moves); }
  }

  // ---------- what the screen asks ----------
  const short = (s) => F.stores[s]?.short ?? s;
  /** How a thing of this store is at this hatch: null in the vault, else {is: lies | up | down | comes, s, k}. */
  function phase(h, id) {
    const q = gate(h), t = now();
    if (q.lies === id) return {is: 'lies'};
    if (q.moves?.thing === id) return q.moves.out ? {is: 'up', s: q.moves.t1 - t, k: 1} : {is: 'down'};
    const o = q.queue.find((x) => x.thing === id);
    if (!o) return null;
    const s = Math.max(0, o.s - (t - (R.st.t ?? 0)) + F.out_s);
    return {is: 'comes', s, k: clamp(1 - s / Math.max(h.s, s), 0.02, 1)};
  }
  const nameOf = (h, id) => items(h.store).find((x) => x.id === id)?.name ?? '';
  function queue(h) {
    const q = gate(h), row = (id) => ({name: nameOf(h, id), ...phase(h, id)}), l = [];
    if (q.lies) l.push(row(q.lies));
    if (q.moves?.out) l.push(row(q.moves.thing));
    for (const o of q.queue) l.push(row(o.thing));
    return l;
  }
  const IN = {hand: 'в руке', belt: 'на поясе', hip: 'на бедре', sling: 'на креплении', back: 'на спине', pack: 'в рюкзаке'};
  /** All that the player has on him: [{d, where: {at, word}}]. */
  function carried() {
    const p = R.st.person ?? {}, l = [], put = (d, at, word = IN[at]) => { if (d?.id) l.push({id: d.id, d, where: {at, word}}); };
    put(p.hands, 'hand', 'в руках'); put(p.hand, 'hand');
    for (const d of p.belt ?? []) put(d, 'belt');
    put(p.hip, 'hip'); put(p.sling, 'sling'); put(p.sling2, 'sling');
    for (const d of p.back?.items ?? []) put(d, 'pack');
    put(p.back, 'back');
    return l;
  }
  const inside = (d) => (Array.isArray(d.items) ? d.items : st().inside?.[d.id] ?? []);
  const free = (s) => F.litres - (st().n?.[s]?.[1] ?? 0);
  /** Why a thing does not go into the hatch now, before the hand moves (the core has the last word). */
  function refuse(h, d) {
    const q = gate(h), vol = d.cap > d.vol ? d.vol + inside(d).reduce((s, x) => s + (x.vol ?? 0), 0) : d.vol ?? 0;
    if (q.lies) return [`В люке лежит: ${nameOf(h, q.lies)}`, 'сначала заберите'];
    if (q.moves) return ['Люк занят', 'одну секунду'];
    if (d.cm > F.cm) return ['Не пройдёт в люк', `длина ${d.cm} см, а люк берёт до ${F.cm} см`];
    if (vol > free(h.store) + 1e-6) return ['Хранилище полное', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(Math.max(0, free(h.store)))}`];
    return null;
  }
  const no = (why) => { R.toast(why[0], why[1]); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; };

  // ---------- the hands ----------
  /** The held thing onto the rollers. */
  function putIn(h) {
    const it = ctx.held;
    if (!it) return false;
    if (ctx.rig.cur) return true;
    const why = refuse(h, it.data);
    if (why) return no(why);
    const l = lieOf(it.kind, it.data), to = () => { const q = h.bed.q; return {p: h.bed.toSys(l.p), q: new THREE.Quaternion(q[1], q[2], q[3], q[0]).multiply(l.q)}; };
    h.hold = g.t + 1.2;
    ctx.leanFor(h.bed.toSys(l.mid), 0.9);
    return ctx.play(placeMove(ctx.rig, {
      kind: it.kind, data: it.data, release: true, to, s: ctx.two(it.kind) ? 0.9 : 0.6,
      run: () => {
        h.hold = -1;
        const r = ctx.send('store_put', {hatch: h.id}, h.mouth());
        if (!r.ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return; }
        sync(); R.sfx('hand_set', {kind: it.kind, gain: 0.6, at: to().p});
        R.screens.note(h.t, `Сдано: ${it.data.name}`, true, 3);
      },
    }));
  }
  /** A thing from the belt, the back or the pack: the hand takes it first, then lays it in. */
  function give(h, d, where) {
    if (ctx.rig.cur) return {ok: false, reason: 'Одну секунду: руки заняты'};
    const why = refuse(h, d);
    if (why) return {ok: false, reason: `${why[0]}: ${why[1]}`};
    if (where.at === 'hand') return {ok: putIn(h)};
    if (ctx.held && ctx.two(ctx.held.kind)) return {ok: false, reason: 'Руки заняты: сначала сдайте то, что держите'};
    ctx.play(awayMove(ctx.rig, {
      where: where.at === 'back' ? 'pack' : where.at, both: where.at === 'back',
      run: () => { const r = ctx.send('thing_draw', {thing: d.id}, null); if (r.ok) R.sfx('hand_stow', {where: where.at === 'back' ? 'pack' : where.at, gain: 0.45, out: true}); else R.sfx('ui', {kind: 'deny', gain: 0.3}); },
      end: () => { if (ctx.held?.id === d.id) putIn(h); },
    }));
    return {ok: true};
  }
  /** With a busy hand what lies in the hatch goes straight to its place on the body. */
  function takeAway(h) {
    if (ctx.rig.cur) return true;
    if (ctx.held && ctx.two(ctx.held.kind)) return no(['Руки заняты', 'X — поставить']);
    const p = () => h.bed.toSys([0, 0.05, 0]);
    ctx.leanFor(p(), 0.8);
    return ctx.play(ctx.clip('reach', {target: p, s: 0.6, at: 0.45, side: -1, run: () => { const r = ctx.send('store_take', {hatch: h.id, to: 'stow'}, h.mouth()); R.sfx(r.ok ? 'hand_stow' : 'ui', r.ok ? {where: 'pack', gain: 0.5} : {kind: 'deny', gain: 0.3}); sync(); }}));
  }

  // ---------- the acts of the screen ----------
  const act = (kind, h, extra) => R.act(kind, {hatch: h.id, ...extra}, h.mouth(), REACH, {quiet: true});
  const say = (h, r, words, s = 4) => { if (r.ok) R.screens.note(h.t, typeof words === 'function' ? words() : words, true, s); return r; };
  const X = {
    F, short, name: (s) => F.stores[s]?.name ?? s, stores: () => Object.keys(F.stores).filter((s) => F.hatches.some((h) => h.store === s)).map((id) => ({id, ...F.stores[id]})),
    awake: () => !!st().items, items, inside, carried, phase, queue, way: () => st().way ?? [],
    count: (s) => st().n?.[s]?.[0] ?? 0, used: (s) => st().n?.[s]?.[1] ?? 0,
    hatchOf: (t) => list.find((h) => h.t === t),
    picture: (kind) => shots.get(kind) ?? R.hands.picture(kind),
    /** A thing like a stick: its picture lies on the diagonal, so it is larger. */
    long: (kind) => { const [a, b] = [...thingSize(kind)].sort((p, q) => q - p); return a > 0.3 && a > b * 2.6; },
    where: (id) => { for (const [store, l] of Object.entries(st().items ?? {})) { const d = l.find((x) => x.id === id); if (d) return {store, d}; } return null; },
    call: (h, d) => { const r = act('store_call', h, {thing: d.id}); return say(h, r, () => `Едет: ${d.name} · ${Math.ceil(r.s)} с`, 2.5); },
    cancel: (h, d) => say(h, act('store_cancel', h, {thing: d.id}), `Не поедет: ${d.name}`, 2.5),
    give, quote: (h, id) => act('store_quote', h, {thing: id}),
    unpack: (h, d) => { const r = act('store_unpack', h, {thing: d.id}); return say(h, r, () => `Разложено по полкам: ${things(r.things)}`); },
    send: (h, d, to) => { const r = act('store_send', h, {thing: d.id, to}); return say(h, r, () => `Едет в хранилище «${short(to)}» · ${r.credits} кр · до ${span(r.s)}`, 5); },
  };
  R.screen('store', createStoreScreen(R, X));

  // ---------- the dot on the opening ----------
  /** The point of the opening that is nearest to the look, or null. */
  function aim(h, eye, dir) {
    const e = h.toOwn(eye), q = h.toOwn(add(eye, dir)), v = sub(q, e);
    if (v[2] > -0.05 || e[2] < FRONT) return null;
    const k = (FRONT - e[2]) / v[2];
    return h.toSys([clamp(e[0] + v[0] * k, -WIDE / 2 + 0.05, WIDE / 2 - 0.05), clamp(e[1] + v[1] * k, BEDY + 0.03, BEDY + HIGH - 0.03), FRONT - 0.06]);
  }
  ctx.addFocus((eye, cands) => {
    for (const h of list) {
      if (h.far > 3.2) continue;
      const q = gate(h);
      if (q.lies && !ctx.held) continue; // the thing itself is under the dot
      const p = aim(h, eye, R.eyeDir().dir);
      if (p) cands.push({kind: 'hatch', id: h.id, h, p, r: 0.12, reach: REACH - 0.1, slack: 0.6, bias: ctx.held ? -0.2 : 0.2, keys: ['KeyX'], lines: () => lines(h), press: (code) => press(h, code)});
    }
  });
  function lines(h) {
    const q = gate(h), it = ctx.held;
    if (q.lies) return [`В люке: ${nameOf(h, q.lies)}`, ctx.two(it.kind) ? 'руки заняты: X — поставить' : 'E — взять и убрать'];
    if (q.moves && !q.moves.out) return [`Уходит в хранилище: ${nameOf(h, q.moves.thing)}`, ''];
    const l = queue(h);
    if (l.length) return [`Едет к люку: ${l[0].name} · ${Math.max(1, Math.ceil(l[0].s))} с`, l.length > 1 ? `за ней ещё ${l.length - 1}` : ''];
    if (it) { const why = refuse(h, it.data); return why ?? [`E — сдать: ${it.data.name}`, `в хранилище «${short(h.store)}» · свободно ${ctx.litres(Math.round(free(h.store)))}`]; }
    return [`Хранилище «${short(h.store)}» · ${things(X.count(h.store))}`, 'достать — на экране · сдать — вещь в руку и E сюда'];
  }
  function press(h, code) {
    if (code !== 'KeyE' && code !== 'KeyX') return false;
    if (gate(h).lies && ctx.held) return takeAway(h);
    if (ctx.held) return putIn(h);
    if (code === 'KeyE') { R.toast('Выберите вещь на экране', 'или возьмите в руку ту, что хотите сдать'); return true; }
    return false;
  }

  // ---------- the machine ----------
  function move(h, dt) {
    const q = gate(h), t = now(), m = q.moves, first = q.queue[0], w = h.want;
    const soon = !m && !q.lies && first && first.s - (t - (R.st.t ?? 0)) < SOON;
    if (m) {
      const x = clamp((t - m.t0) / Math.max(0.1, m.t1 - m.t0), 0, 1);
      w.bed = m.out ? (x < FETCH ? 0 : 1) : (x < SHUT ? 1 : 0);
      w.door = m.out && x > 0.74 && h.k > 0.9 ? 1 : 0;
      // The thing that comes is on the bed only once that is down at the belt.
      if (h.moving) for (const o of h.G.bed.children) o.visible = !m.out || h.k < 0.05 || w.bed === 1;
    } else if (q.lies) { w.bed = 1; w.door = h.far < 6 ? 1 : 0; } else if (soon) { w.door = 0; w.bed = h.door < 0.1 ? 0 : 1; } else { w.bed = 1; w.door = (h.far < NEAR && h.k > 0.97) || g.t < h.hold ? 1 : 0; }
    const near = h.far < 16, at = near ? h.mouth() : null;
    if (w.door !== h.toDoor) { if (near && h.toDoor != null) R.sfx('store_door', {at, gain: 0.45}); h.toDoor = w.door; }
    if (w.bed !== h.toBed) { if (near && h.toBed != null) R.sfx('store_lift', {at, gain: 0.45, up: !!w.bed}); h.toBed = w.bed; }
    const go = (v, to, s) => (v < to ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s));
    h.door = go(h.door, w.door, DOOR); h.k = go(h.k, w.bed, BED);
    cabs.pose(h.G, ease(h.door), ease(h.k));
    // The lamp: dim — free, amber — it works, green — take it.
    const is = q.lies ? 'ready' : m || q.queue.length ? 'busy' : 'free', [r, gr, b] = LAMP[is], k = is === 'free' ? 1 : is === 'ready' ? 0.75 + 0.25 * Math.sin(g.t * 4) : 0.6 + 0.4 * Math.sin(g.t * 9);
    h.G.lamp.material.color.setRGB(r * k, gr * k, b * k);
    h.G.light.intensity = h.far < 14 ? 1.7 : 0;
  }

  // ---------- starts for the debugger ----------
  const GROUP = {city: 'city', station: 'station', belt_station: 'belt', settlement: 'moon'};
  const jumps = list.map((h) => {
    const s = mad(h.pos, h.n, FRONT + 0.72), look = add(mad(h.pos, h.n, FRONT), [0, 1.35, 0]);
    return {id: `store_${h.id}`, label: `Хранилище · ${short(h.store)}, ${h.name[0].toLowerCase()}${h.name.slice(1)}: дюжина разных вещей`, group: GROUP[h.place] ?? 'district', scenario: 'stores', stage: h.store, at: () => ({place: h.place, x: s[0], z: s[2], look, hint: h.pos[1]})};
  });

  return {
    list, F, X, putIn, give, gate, phase, jumps, sync,
    /** For the map of the wristband: where one stands before each hatch. */
    mapPoints: list.map((h) => ({id: `store:${h.id}`, place: h.place, kind: 'store', name: 'Хранилище', where: h.name, pos: mad(h.pos, h.n, FRONT + 0.6)})),
    byId: (id) => list.find((h) => h.id === id),
    /** What lies where, for the wristband. */
    brief() {
      const rows = X.stores().map((s) => ({id: s.id, short: s.short, name: s.name, n: X.count(s.id)})).filter((s) => s.n).sort((a, b) => b.n - a.n), way = X.way();
      return {rows, way: way.length ? {n: way.reduce((s, p) => s + p.things.length, 0), s: Math.min(...way.map((p) => p.s))} : null};
    },
    fact(f) {
      const d = f.data ?? {};
      if (f.kind === 'store_ready') { const h = list.find((x) => x.id === d.hatch); if (h && h.far < 20) { R.sfx('store_ready', {at: h.mouth(), gain: 0.5}); R.screens.note(h.t, `Готово: ${nameOf(h, d.thing) || 'вещь'} — в люке, под экраном`, true, 4); } }
      if (f.kind === 'store_arrived') R.toast(`Посылка на месте: ${(d.names ?? [])[0] ?? 'вещь'}${(d.names ?? []).length > 1 ? ` и ещё ${d.names.length - 1}` : ''}`, `хранилище «${d.short ?? short(d.store)}»: заберите у люка`, 6);
      if (f.kind === 'store_late') R.toast('Посылка задерживается', `${d.by ?? 'почта'} везёт её другой дорогой, вещи целы`, 5);
    },
    step(dt) {
      const eye = R.game.eyeWorld();
      sync();
      for (const h of list) {
        h.far = dist(eye, h.f.toSys(h.t.pos));
        h.G.root.visible = h.far < SEE;
        if (h.far < 40) move(h, dt);
      }
    },
  };
}
