// Living in the ship (ADR 0072): the points of its inside that work under the
// hand, at rest and in flight. The world does not stop (WORLD-3) and the frame
// is the ship's: every point here is given in the ship's own metres and turned
// into the system's anew each frame. The core keeps what is where and how much
// (mvp/hab.rs, data/mvp-hab.json). The model is the showcase's
// (models/make_cabin.py): what can be opened or taken is cut out of its mesh
// with its own vertices and baked light, so nothing looks other than it did.
//
//   R.aboard.points — every point: {id: 'ship/…', lp: its place in the ship}
//   R.aboard.at(id) — its system point now; R.aboard.use(id) — what E does
import * as THREE from 'three';
import {Kit, bbox, cyl, tube, ring, solidMaterial, syncThing, thingSize, P} from './things.mjs';
import {takeMove, placeMove} from './hands/moves.mjs';
import {createLay} from './hands/lay.mjs';
import {V} from './hands/rig.mjs';
import {dist, qYawPitch, clamp, D2R} from '../game/math.mjs';

const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
const quat = (deg) => { const q = qYawPitch(deg * D2R, 0); return new THREE.Quaternion(q[1], q[2], q[3], q[0]); };
/** A thing on the starboard and on the port wall looks into the room. */
const STBD = quat(270), PORT = quat(90);
const UP = -0.2, LOW = -2.5;
/** The shelves of the locker over the deck, m: the one before the eyes first; the room over each. */
const SHELF = [1.105, 0.635, 1.60, 0.10], ROOM = [0.42, 0.42, 0.22, 0.48], CAP = 120;
const HOME = {air: 1, battery: 1, canteen: 1, extinguisher: 1, tester: 2, wrench: 2, medpen: 2};
/** The spout over the drip shelf of the dispenser. */
const NOZZLE = [1.868, 0.982, -3.037], GRATE = [1.868, 0.656, -3.037];
const CUPS = [-2.218, -2.113, -2.008, -1.903].map((z) => [2.016, 0.66, z]);
const PLATE = [1.955, 0.903, -2.637], TOGGLE = [1.990, 0.82, -0.766];
const comma = (v, n = 1) => v.toFixed(n).replace('.', ',');

export function createAboard(R) {
  const {g, view, game} = R, D = R.data.hab, ctx = R.hands.ctx, {rig, store} = ctx, f = g.shipFrame, water = R.daily.water;
  const SPOT = {};
  for (const s of D.spots) SPOT[s.id] = {...s, arg: {place: 'ship', spot: s.id}};
  const rooms = Object.fromEntries(view.ship.cabin.rooms.map((r) => [r.name, r.mesh]));
  const sys = (p) => f.toSys(p), at = (id) => sys(SPOT[id].pos);
  const turned = (q) => new THREE.Quaternion(f.q[1], f.q[2], f.q[3], f.q[0]).multiply(q);
  /** On the feet (or in the bunk) inside the ship. */
  const here = () => g.frame === f && !g.seated && !g.anim;
  const hab = () => R.st.hab ?? {}, daily = () => R.st.daily ?? {}, items = (id) => R.st.person?.lockers?.[`ship/${id}`] ?? [];

  // ---------- helpers of the hands ----------
  const full = () => !!ctx.held && ctx.two(ctx.held.kind), side = () => (ctx.held ? -1 : 1);
  const deny = () => { R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; };
  const busy = () => { R.toast('Руки заняты', 'X — поставить'); return deny(); };
  const send = (kind, id, more = {}, o) => ctx.send(kind, {...SPOT[id].arg, ...more}, at(id), o);
  /** A finger or a hand to a point of the ship, then `run`. */
  const reach = (clip, lp, run, o = {}) => { ctx.leanFor(sys(lp), 0.7); return ctx.play(ctx.clip(clip, {target: () => sys(lp), side: side(), run, ...o})); };
  const drink = () => (ctx.held?.data.ml_max ? ctx.held : null);
  const dry = (text) => { R.sfx('hand_cough', {gain: 0.6, at: sys(NOZZLE)}); R.toast('Бак судна пуст', text ?? '', 3.5); };
  /** Put the held thing at a place of the ship; `done` after the core agreed. */
  function lay(to, run, s = 0.62) {
    const h = ctx.held;
    ctx.leanFor(sys(to.p), 0.8);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, s, to: () => ({p: sys(to.p), q: turned(to.q)}),
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone();
        if (run(h)) store.settle(h.id, m, 0.1); else deny();
      },
    }));
  }

  // ---------- pieces of the model ----------
  const box = (a, b) => (x, y, z) => x > a[0] && x < b[0] && y > a[1] && y < b[1] && z > a[2] && z < b[2];
  /**
   * Cut out of a room's mesh the triangles whose three corners a test accepts:
   * {name: test} → {name: mesh}, each a child of the room, so it is seen when
   * the room is. The order inside a triangle stays: its last corner carries the
   * flat texel of an edge (kit.mjs).
   */
  function cut(room, wants) {
    const mesh = rooms[room], G = mesh.geometry, ix = G.index.array, p = G.attributes.position.array;
    const names = Object.keys(wants), tests = Object.values(wants), out = names.map(() => []), rest = [];
    const ok = (t, i) => t(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    for (let i = 0; i < ix.length; i += 3) {
      const j = tests.findIndex((t) => ok(t, ix[i]) && ok(t, ix[i + 1]) && ok(t, ix[i + 2]));
      (j < 0 ? rest : out[j]).push(ix[i], ix[i + 1], ix[i + 2]);
    }
    const own = (list) => {
      const o = new THREE.BufferGeometry(), b = new THREE.Box3(), v = V();
      for (const [k, a] of Object.entries(G.attributes)) o.setAttribute(k, a);
      o.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
      for (const i of list) b.expandByPoint(v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]));
      o.boundingBox = b; o.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); o.userData = {...G.userData};
      return o;
    };
    mesh.geometry = own(rest);
    return Object.fromEntries(names.map((k, j) => {
      const m = new THREE.Mesh(own(out[j]), mesh.material);
      m.name = `aboard:${k}`; m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.userData.noCast = mesh.userData.noCast;
      mesh.add(m);
      return [k, m];
    }));
  }
  const bottle = (s, z) => box([s * 2 - 0.08, -0.18, z - 0.08], [s * 2 + 0.08, 0.35, z + 0.08]);
  const cab = cut('upper', {
    door1: box([1.40, -0.12, -0.2895], [1.4905, 1.76, 0.2895]), door2: box([1.40, -0.12, 0.3105], [1.4905, 1.76, 0.8895]),
    // The face of the body behind the doors: gone when one of them is open.
    face: box([1.468, -0.19, -0.29], [1.472, 1.79, 0.89]),
    ...Object.fromEntries(CUPS.map((c, i) => [`cup${i}`, box([1.97, 0.655, c[2] - 0.045], [2.06, 0.755, c[2] + 0.045])])),
  });
  const pit = cut('cockpit', {fire1: bottle(1, -5.86), fire2: bottle(-1, -5.86), air1: bottle(1, -5.68), air2: bottle(-1, -5.68)});
  const hall = cut('corridor', {wrench: box([1.51, -1.26, -1.92], [1.57, -0.79, -1.872])});

  // ---------- what is new: the inside of the locker, a spout, a warm plate ----------
  const mat = solidMaterial({key: 'locker'});
  const mount = (room, geo, name) => { const m = new THREE.Mesh(geo, mat); m.name = `aboard:${name}`; m.castShadow = false; m.receiveShadow = true; m.userData.noCast = true; rooms[room].add(m); return m; };
  const niche = (() => {
    const k = new Kit(), S = {c: 0x8b96a0, r: 0.55, m: 0.05}, E = {c: 0x59636c, r: 0.5}, L = {c: 0xfff1d8, r: 0.4, g: 2.4};
    const b = (a, c, paint) => k.add(bbox(c[0] - a[0], c[1] - a[1], c[2] - a[2], 0.003), paint, {p: [0, 1, 2].map((i) => (a[i] + c[i]) / 2)});
    // Its top is lower than the body's: the cove of the ceiling goes through the body up there.
    b([1.850, -0.19, -0.29], [1.862, 1.65, 0.89], S);
    b([1.488, -0.19, -0.296], [1.862, 1.65, -0.286], S); b([1.488, -0.19, 0.886], [1.862, 1.65, 0.896], S);
    b([1.488, -0.196, -0.29], [1.862, -0.184, 0.89], S); b([1.480, 1.640, -0.29], [1.862, 1.652, 0.89], S);
    b([1.474, 1.640, -0.292], [1.486, 1.792, 0.892], S); b([1.474, -0.19, 0.288], [1.862, 1.645, 0.312], E);
    for (const z of [0, 0.6]) {
      for (const s of SHELF) { b([1.502, UP + s - 0.026, z - 0.284], [1.850, UP + s - 0.010, z + 0.284], S); b([1.498, UP + s - 0.036, z - 0.284], [1.506, UP + s - 0.008, z + 0.284], E); }
      for (const y of [SHELF[0], SHELF[1], SHELF[2], 1.878]) b([1.518, UP + y - 0.042, z - 0.22], [1.530, UP + y - 0.036, z + 0.22], L);
    }
    return mount('upper', k.merge(), 'niche');
  })();
  niche.visible = false;
  for (const [m, z] of [[cab.door1, 0], [cab.door2, 0.6]]) {
    // The back of a door: a lining, three bars, two hooks.
    const k = new Kit();
    k.add(bbox(0.006, 1.80, 0.545, 0.002), {c: 0x8b96a0, r: 0.6, m: 0.05}, {p: [1.4935, 0.82, z]});
    for (const y of [0.25, 0.80, 1.25]) k.add(bbox(0.010, 0.022, 0.48, 0.003), {c: 0x6a747d, r: 0.5, m: 0.2}, {p: [1.500, y, z]});
    for (const s of [-1, 1]) k.add(bbox(0.030, 0.010, 0.012, 0.003), P.steel, {p: [1.512, 1.52, z + s * 0.12]});
    const back = new THREE.Mesh(k.merge(), mat);
    back.name = 'aboard:door-back'; back.castShadow = false; back.receiveShadow = true; back.userData.noCast = true; m.add(back);
  }
  {
    const k = new Kit(), z = NOZZLE[2];
    k.add(bbox(0.010, 0.030, 0.060, 0.003), P.steel, {p: [1.923, 1.000, z]});
    k.add(tube([[1.923, 1.002, z], [1.892, 1.005, z], [1.873, 1.002, z], [1.868, 0.990, z]], 0.008, 16, 10), P.steel);
    k.add(cyl(0.0105, 0.012, 0.002, 16), P.dark, {p: [1.868, 0.982, z]});
    // A small shelf folded out of the counter's edge: a cup or a flask stands on it.
    k.add(bbox(0.100, 0.010, 0.150, 0.004), P.steel, {p: [1.848, 0.650, z]}); k.add(bbox(0.006, 0.013, 0.152, 0.002), P.orange, {p: [1.797, 0.650, z]});
    for (let i = 0; i < 5; i++) k.add(bbox(0.084, 0.0015, 0.010, 0.0005), P.dark, {p: [1.848, 0.6553, z - 0.050 + i * 0.025]});
    mount('upper', k.merge(), 'spout');
  }
  const glow = (() => { const k = new Kit(); k.add(bbox(0.080, 0.003, 0.200, 0.001), {c: 0xff5a1f, r: 0.5, g: 2.2}, {p: [1.965, 0.9012, PLATE[2]]}); return mount('upper', k.merge(), 'heat'); })();
  glow.visible = false;
  /** An empty clamp: two rings and their rail. */
  const clampGeo = (() => { const k = new Kit(); for (const y of [0.086, 0.296]) k.add(ring(0.062, 0.073, 0.028, 0.003, 24), P.dark, {p: [0, y, 0]}); k.add(bbox(0.020, 0.34, 0.050, 0.004), P.dark, {p: [0, 0.205, -0.080]}); return k.merge(); })();

  // ---------- the panel of the life support ----------
  const W = 1002, H = 660, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c2 = canvas.getContext('2d', {willReadFrequently: true}), tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.668, 0.44), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
  panel.position.set(1.9635, 1.2, -0.946); panel.rotation.y = -Math.PI / 2; panel.name = 'aboard:panel'; panel.userData.noCast = true;
  rooms.upper.add(panel);
  let shown = '', wait = 0, inside = false;
  function drawPanel(dt) {
    wait -= dt;
    if (wait > 0) return;
    wait = 0.2;
    const s = hab(), l = s.line ?? {}, w = (s.water_g ?? 0) / 1000, o = (s.oxy_g ?? 0) / 1000;
    const row = [comma(w, valve.on ? 1 : 0), comma(o), l.price ? `линия площадки: ${l.price} кр за 10 л` : l.why ?? '', valve.on ? `идёт вода: +${comma((s.got_g ?? 0) / 1000)} л` : brim() ? 'баки полные' : l.price ? 'держать тумблер E: долить' : ''];
    const key = row.join('|');
    if (key === shown) return;
    shown = key;
    const T = (t, x, y, px, color, weight = 600, align = 'left') => { c2.font = `${weight} ${px}px ${FONT}`; c2.fillStyle = color; c2.textAlign = align; c2.fillText(t, x, y); };
    c2.fillStyle = '#071015'; c2.fillRect(0, 0, W, H);
    c2.fillStyle = '#0e2831'; c2.fillRect(0, 0, W, 86);
    T('ЖИЗНЕОБЕСПЕЧЕНИЕ', 34, 61, 50, '#9fdcee', 700);
    const bar = (y, name, val, of, k, color) => {
      T(name, 34, y, 46, '#8fa3ab'); T(val, 640, y + 6, 92, '#eef6f8', 700, 'right'); T(of, 658, y + 4, 46, '#8fa3ab');
      c2.fillStyle = '#15252c'; c2.fillRect(34, y + 32, W - 68, 34); c2.fillStyle = k < 0.15 ? '#ffb53d' : color; c2.fillRect(34, y + 32, (W - 68) * clamp(k, 0, 1), 34);
    };
    bar(186, 'Вода', row[0], `из ${Math.round(D.tank_g / 1000)} л`, w * 1000 / D.tank_g, '#54d6ff');
    bar(362, 'Кислород', row[1], `из ${comma(D.oxy_g / 1000)} кг`, o * 1000 / D.oxy_g, '#5fe08a');
    c2.fillStyle = '#1b3038'; c2.fillRect(34, 470, W - 68, 3);
    T(row[2], 34, 540, 43, l.price ? '#eef6f8' : '#ffb53d'); T(row[3], 34, 608, 43, valve.on ? '#5fe08a' : '#54d6ff', 700);
    tex.needsUpdate = true;
  }

  // ---------- the tank: the toggle is held, the pad's line runs ----------
  const valve = {on: false, due: 0}, brim = () => hab().water_g >= D.tank_g && hab().oxy_g >= D.oxy_g;
  function fillTank() {
    const l = hab().line ?? {};
    if (brim()) { R.toast('Баки полные', `${Math.round(D.tank_g / 1000)} л воды`); return deny(); }
    if (!l.price) { R.toast('Бак не долить', l.why ?? ''); return deny(); }
    valve.on = true; valve.due = 0.15;
    R.sfx('daily_switch', {on: true, gain: 0.5, at: sys(TOGGLE)});
    return reach('press', TOGGLE, null, {s: 0.5, at: 0.4, loop: () => valve.on});
  }
  function shut() { if (!valve.on) return; valve.on = false; wait = 0; R.sfx('daily_switch', {on: false, gain: 0.4, at: sys(TOGGLE)}); }
  function stepValve(dt) {
    if (!valve.on) return;
    if (!here() || !g.keys.has('KeyE') || dist(at('ship_valve'), game.eyeWorld()) > 2.5) { shut(); return; }
    if ((valve.due -= dt) > 0) return;
    valve.due = 0.12;
    const r = R.act('hab_water', SPOT.ship_valve.arg, at('ship_valve'), 2.5, {quiet: true});
    if (!r.ok) { R.toast(r.reason[0].toUpperCase() + r.reason.slice(1)); shut(); } else if (r.full) { R.toast('Бак судна полон', `${Math.round(r.water_g / 1000)} л воды, ${comma(r.oxy_g / 1000)} кг кислорода`); shut(); }
  }

  // ---------- tea ----------
  const cups = () => clamp(daily().cups?.['ship/ship_tea'] ?? 4, 0, 4), cupQ = quat(305);
  const stepCups = () => { const n = cups(); for (let i = 0; i < 4; i++) cab[`cup${i}`].visible = i < n; };
  /** The water in it as drawn starts from nothing (the core has filled it already). */
  function blank(id, ml = 0) { const e = store.get(id); if (e) { e.ml = ml; syncThing(e.group, {...e.data, ml}); } }
  function tea() {
    if (full()) return busy();
    const v = drink();
    if (v && v.data.ml < v.data.ml_max) return pour();
    if (v) { R.toast(v.data.tea ? 'Чай ещё не выпит' : 'Полная', 'F — пить'); return true; }
    if (ctx.held) return ctx.stow({then: () => { if (!ctx.held) cup(); }});
    return cup();
  }
  function cup() {
    const n = cups();
    if (!n) { R.toast('Кружек нет', 'верните пустую на место: G'); return deny(); }
    const p = CUPS[n - 1];
    let got = null;
    ctx.leanFor(sys(p), 0.8);
    return ctx.play(takeMove(rig, {
      kind: 'cup', data: {kind: 'cup', ml: 0}, up: V(...ctx.upHere()), at: () => ({p: sys(p), q: turned(cupQ)}), s: 0.58,
      run: () => {
        const r = send('use_tea', 'ship_tea');
        if (!r.ok) { deny(); return; }
        if (r.dry) { dry(r.text); return; }
        got = r; blank(r.thing); stepCups(); R.sfx('clink', {gain: 0.35, at: sys(p)});
      },
      end: () => { if (got) pour(got); },
    }));
  }
  function pour(got = null) {
    const h = ctx.held;
    if (!h) return true;
    const was = got ? 0 : h.data.ml ?? 0, tall = thingSize(h.kind, h.data)[1];
    let r = got, over = false, clock = 0, need = 0;
    ctx.leanFor(sys(GRATE), 0.8);
    return ctx.play(placeMove(rig, {
      clip: 'fill', kind: h.kind, data: h.data, s: 1.0, share: 0.45, to: () => ({p: sys(GRATE), q: turned(STBD)}),
      loop: () => !over && ctx.held?.id === h.id,
      step: (p, dt) => {
        if (p < 0.44) { if (got) blank(h.id); return; }
        if (over) { water.stop(); return; }
        if (!r) {
          r = send('use_tea', 'ship_tea');
          if (!r.ok || r.dry) { over = true; if (r.dry) dry(r.text); else deny(); return; }
          blank(h.id, was);
        }
        if (!need) { need = (r.ml ?? 0) / 260 + 0.12; R.sfx('hand_squeak', {gain: 0.12, at: sys(NOZZLE)}); }
        clock += dt;
        water.st.full = clock / need;
        water.run(sys(NOZZLE), f, Math.max(0.03, NOZZLE[1] - GRATE[1] - tall * 0.45), {tea: true});
        if (clock >= need) { over = true; water.stop(); }
      },
      end: () => { water.stop(); if (r?.ok && !r.dry) { R.sfx('clink', {gain: 0.15}); R.toast('Чай', 'F — пить, пока горячий', 3); } },
    }));
  }
  function rack() {
    if (ctx.held?.kind !== 'cup') return false;
    return lay({p: CUPS[clamp(cups(), 0, 3)], q: cupQ}, (h) => {
      const r = send('use_rack', 'ship_tea');
      if (r.ok) { store.forget(h.id); stepCups(); R.sfx('clink', {gain: 0.4, at: sys(CUPS[0])}); }
      return r.ok;
    });
  }

  // ---------- the warm plate over the heater ----------
  const food = () => (ctx.held?.data.class === 'food' ? ctx.held : null), COOK = R.data.daily?.stove?.cook_s ?? 8;
  const onPlate = () => daily().stove?.['ship/ship_heater']?.[0] ?? null;
  let plateSeen = null, rang = null;
  function heat() {
    const o = onPlate(), h = food();
    if (o) { if (ctx.held) { R.toast('Плита занята', 'освободите руку: G'); return deny(); } const e = store.get(o.thing.id); return e ? ctx.takeThing(e) : true; }
    if (!h) { R.toast('Плита', 'нужен паёк в руке'); return true; }
    if (h.data.hot) { R.toast('Паёк ещё горячий', 'F — есть'); return true; }
    return lay({p: PLATE, q: STBD}, () => {
      const r = send('use_stove', 'ship_heater');
      if (r.ok) { plateSeen = null; stepPlate(); R.sfx('hand_set', {kind: 'ration', gain: 0.5, at: sys(PLATE)}); R.sfx('daily_switch', {on: true, gain: 0.25, at: sys(PLATE), delay: 0.12}); }
      return r.ok;
    });
  }
  function stepPlate() {
    const d = daily();
    if (plateSeen === d) return;
    plateSeen = d;
    const o = onPlate();
    glow.visible = !!o;
    store.place('ship:plate', o ? [{d: o.thing, f, p: PLATE, q: STBD, mid: [PLATE[0], PLATE[1] + 0.03, PLATE[2]], r: 0.09, take: ['use_stove', {...SPOT.ship_heater.arg, thing: o.thing.id}]}] : []);
    if (o && o.s >= COOK && rang !== o.thing.id) { rang = o.thing.id; R.sfx('daily_beep', {gain: 0.5, at: sys(PLATE)}); }
    if (!o) rang = null;
  }

  // ---------- the locker: two doors, four shelves behind each ----------
  const lockers = [
    {id: 'ship_locker_1', mid: 0, hinge: -0.288, turn: -1, grip: [1.415, 0.8, 0.238], m: cab.door1},
    {id: 'ship_locker_2', mid: 0.6, hinge: 0.888, turn: 1, grip: [1.415, 0.8, 0.362], m: cab.door2},
  ].map((l) => ({...l, want: 0, open: 0, last: 0, seen: null, known: false, shelfOf: new Map(), lays: SHELF.map(() => createLay(0.53, 0.31, {layers: 2}))}));
  const ease = (x) => x * x * (3 - 2 * x), Y = V(0, 1, 0), angle = (l) => l.turn * ease(l.open) * 1.83;
  /** A point of the door where the door is now. */
  const swung = (l, p) => { const a = angle(l), x = p[0] - 1.45, z = p[2] - l.hinge; return [1.45 + x * Math.cos(a) + z * Math.sin(a), p[1], l.hinge - x * Math.sin(a) + z * Math.cos(a)]; };
  function poseDoor(l) { const o = V(1.45, 0, l.hinge); l.m.quaternion.setFromAxisAngle(Y, angle(l)); l.m.position.copy(o).sub(o.clone().applyQuaternion(l.m.quaternion)); }
  const used = (l) => items(l.id).reduce((s, t) => s + (t.vol ?? 0), 0);
  /** Each thing keeps its shelf; a new one takes the first with room, `want` before the others. */
  function shelve(l, its, want = 0) {
    const ids = new Set(its.map((t) => t.id));
    for (const id of l.shelfOf.keys()) if (!ids.has(id)) l.shelfOf.delete(id);
    for (const t of its) {
      if (l.shelfOf.has(t.id)) continue;
      let to = null;
      for (const s of new Set([l.known ? want : HOME[t.kind] ?? 0, 0, 1, 2, 3])) {
        l.lays[s].sync([...its.filter((x) => l.shelfOf.get(x.id) === s), t]);
        const a = l.lays[s].at.get(t.id);
        if (a && a.layer === 0 && a.f.h <= ROOM[s]) { to = s; break; }
      }
      l.shelfOf.set(t.id, to ?? want);
    }
    l.lays.forEach((y, s) => y.sync(its.filter((t) => l.shelfOf.get(t.id) === s)));
    l.known = true;
  }
  const P0 = {p: V(), q: new THREE.Quaternion()};
  /** Where a thing stands behind the door, in the ship (a shelf's +z looks at the viewer: −x of the ship). */
  function stands(l, id) {
    const s = l.shelfOf.get(id), o = l.lays[s]?.pose(id, P0);
    if (!o) return null;
    const put = (v) => [1.672 - v.z, UP + SHELF[s] - 0.010 + v.y, l.mid + v.x];
    return {p: put(o.p), q: STBD.clone().multiply(o.q), mid: put(o.mid), r: o.r};
  }
  function show(l) {
    if (l.seen === R.st.person) return;
    l.seen = R.st.person;
    const its = items(l.id);
    shelve(l, its, l.last);
    store.place(`ship:${l.id}`, its.map((t) => ({d: t, f, ...stands(l, t.id)})));
  }
  function toggle(l, on) { l.want = on ? 1 : 0; if (on) l.seen = null; R.sfx('hand_latch', {gain: 0.45, at: sys(l.grip)}); R.sfx('hand_hinge', {gain: 0.35, at: sys(l.grip), delay: 0.08}); }
  function pull(l, on) {
    if (full()) return busy();
    return ctx.play(ctx.clip('reach', {target: () => sys(swung(l, l.grip)), s: on ? 0.62 : 0.5, at: 0.4, side: side(), grab: 0.011, run: () => toggle(l, on)}));
  }
  /** How high over the deck the look meets the locker. */
  function lookY() {
    const {eye, dir} = R.eyeDir(), o = f.toLocal(eye), d = f.dirToLocal(dir);
    return d[0] < 0.05 ? 1.1 : clamp(o[1] + d[1] * (1.47 - o[0]) / d[0] - UP, 0.2, 1.8);
  }
  function putIn(l) {
    const h = ctx.held;
    if (!h) return false;
    if (full()) return busy();
    const vol = h.data.vol ?? 0, y = lookY();
    if (used(l) + vol > CAP) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(Math.max(0, CAP - used(l)))}`); return deny(); }
    l.last = SHELF.map((s, i) => [Math.abs(s + 0.12 - y), i]).sort((a, b) => a[0] - b[0])[0][1];
    shelve(l, [...items(l.id), h.data], l.last);
    const to = stands(l, h.id);
    return lay(to, () => {
      const r = send('thing_put', l.id, {thing: h.id});
      if (r.ok) { l.seen = null; show(l); R.sfx('hand_set', {kind: h.kind, gain: 0.5, at: sys(to.p)}); } else shelve(l, items(l.id), l.last);
      return r.ok;
    }, 0.6);
  }
  function stepLockers(dt) {
    let any = false;
    for (const l of lockers) {
      if (l.want && (!here() || dist(sys([1.45, 0.8, l.mid]), game.eyeWorld()) > 3.2)) toggle(l, false);
      if (l.open !== l.want) {
        const d = dt / (l.want ? 0.6 : 0.45);
        l.open = l.want ? Math.min(1, l.open + d) : Math.max(0, l.open - d);
        poseDoor(l);
        if (!l.open) { store.unplace(`ship:${l.id}`); l.seen = null; R.sfx('daily_shut', {k: 0.35, gain: 0.4, at: sys(l.grip)}); }
      }
      if (l.open > 0) { any = true; show(l); }
    }
    if (niche.visible !== any) { niche.visible = any; cab.face.visible = !any; }
  }

  // ---------- clamps: bottles in the cockpit, a tool on the board ----------
  const upright = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  const clamps = [
    {id: 'ship_fire_1', p: [2, -0.17, -5.86], q: STBD, m: pit.fire1}, {id: 'ship_fire_2', p: [-2, -0.17, -5.86], q: PORT, m: pit.fire2},
    {id: 'ship_air_1', p: [2, -0.17, -5.68], q: STBD, m: pit.air1}, {id: 'ship_air_2', p: [-2, -0.17, -5.68], q: PORT, m: pit.air2},
    {id: 'ship_wrench', p: [1.560, -1.02, -1.896], q: upright, m: hall.wrench, flat: true}, {id: 'ship_tester', p: [1.5, LOW + 0.92, -2.1], q: STBD, m: null, flat: true},
  ];
  for (const x of clamps) {
    // Until it is taken for the first time the model's own piece is what one sees.
    x.fresh = !!x.m; x.seen = null; x.mid = x.flat ? [x.p[0] - 0.015, x.p[1] + 0.02, x.p[2]] : [x.p[0], x.p[1] + 0.25, x.p[2]];
    if (!x.flat) { x.rings = mount('cockpit', clampGeo, 'clamp'); x.rings.position.set(...x.p); x.rings.quaternion.copy(x.q); x.rings.visible = false; }
  }
  function stepClamp(x) {
    if (x.fresh || x.seen === R.st.person) return;
    x.seen = R.st.person;
    store.place(`ship:${x.id}`, items(x.id).slice(0, 1).map((t) => ({d: t, f, p: x.p, q: x.q, mid: x.mid, r: 0.11})));
  }
  function unclamp(x) {
    const d = items(x.id)[0];
    if (x.fresh) { x.fresh = false; x.m.visible = false; if (x.rings) x.rings.visible = true; x.seen = null; stepClamp(x); }
    const e = d && store.get(d.id);
    return e ? ctx.takeThing(e) : true;
  }
  const clamped = (x) => lay({p: x.p, q: x.q}, (h) => {
    const r = send('thing_put', x.id, {thing: h.id});
    if (r.ok) { x.seen = null; stepClamp(x); R.sfx('hand_latch', {gain: 0.4, at: sys(x.p)}); }
    return r.ok;
  }, 0.7);

  // ---------- the suits on their racks ----------
  const min = (s) => Math.round((s ?? 0) / 60);
  const suit = (id) => (full() ? busy() : reach('insert', SPOT[id].pos, () => {
    const r = send('hab_suit', id);
    if (!r.ok) return deny();
    R.sfx('hand_hiss', {gain: 0.4, s: 0.9, at: at(id)}); R.toast('Баллоны скафандра полные', `${min(r.air_s)} мин · кислорода на борту ${ctx.kg(r.oxy_g)}`);
  }, {s: 0.95, at: 0.5}));

  // ---------- what is under the dot ----------
  const points = [];
  const point = (id, kind, lp, r, o) => points.push({id: `ship/${id}`, kind, lp, r, reach: 2.4, bias: 0, slack: 0.5, ...o});
  point('ship_tea', 'use:tea', [1.99, 0.72, -2.06], 0.17, {
    keys: ['KeyG'],
    lines: () => { const v = drink(), some = v && v.data.ml < v.data.ml_max; return [`Кружки и чай${(hab().water_g ?? 1e9) < D.dry_g ? ' · бак пуст' : ''}`, `${v && !some ? 'F — пить' : some ? `E — налить чаю в «${v.data.name}»` : cups() ? 'E — взять кружку и налить' : 'кружек нет'}${v?.kind === 'cup' ? ' · G — кружку на место' : ''}`]; },
    press: (code) => (code === 'KeyE' ? tea() : code === 'KeyG' && rack()),
  });
  point('ship_heater', 'use:stove', [1.95, 0.89, PLATE[2]], 0.15, {
    // The plate says how long is left: its words come before those of what lies on it.
    biasOf: () => (onPlate() ? -0.6 : 0),
    lines: () => { const o = onPlate(), left = o ? COOK - o.s : 0; return [!o ? 'Плита' : left > 0 ? `Паёк греется: ${Math.ceil(left)} с` : o.s > 60 ? 'Паёк вот-вот подгорит' : 'Паёк горячий', o ? (ctx.held ? 'освободите руку: G' : 'E — взять') : food() && !food().data.hot ? 'E — разогреть паёк' : 'нужен паёк в руке']; },
    press: (code) => code === 'KeyE' && heat(),
  });
  point('ship_valve', 'valve', TOGGLE, 0.17, {
    lines: () => { const s = hab(), l = s.line ?? {}; return [`Бак воды · ${Math.round((s.water_g ?? 0) / 1000)} из ${Math.round(D.tank_g / 1000)} л`, valve.on ? `идёт вода: +${comma((s.got_g ?? 0) / 1000)} л` : brim() ? 'полный' : l.price ? `держать E — долить · ${l.price} кр за 10 л` : l.why ?? '']; },
    press: (code) => code === 'KeyE' && (full() ? busy() : R.hold('ship_valve', 0.22, fillTank, {tap: () => (brim() ? fillTank() : R.toast('Держите E', 'вода идёт, пока тумблер прижат', 2))})),
  });
  for (const id of ['ship_suit_1', 'ship_suit_2']) point(id, 'suit', SPOT[id].pos, 0.24, {
    lines: () => { const p = R.st.person ?? {}, low = (p.air_max_s ?? 0) - (p.air_s ?? 0) > 5; return [`Скафандр · воздуха ${min(p.air_s)} из ${min(p.air_max_s)} мин`, low ? 'E — наполнить баллоны' : 'баллоны полные']; },
    press: (code) => code === 'KeyE' && suit(id),
  });
  // (The walls of the cockpit are straight boxes for the body, sloped for the eyes: the bottles hang inside of the boxes.)
  for (const x of clamps) point(x.id, 'clamp', x.mid, x.flat ? 0.13 : 0.12, {
    slack: x.flat ? 0.4 : 1.2,
    when: () => (items(x.id).length ? x.fresh : ctx.held?.kind === SPOT[x.id].holds),
    lines: () => { const d = items(x.id)[0]; return d ? [ctx.describe(d), 'E — взять'] : [SPOT[x.id].name, 'E — вернуть на место']; },
    press: (code) => code === 'KeyE' && (items(x.id).length ? unclamp(x) : clamped(x)),
  });
  for (const l of lockers) point(l.id, 'locker', () => [l.want ? 1.56 : 1.45, UP + lookY(), l.mid], 0.25, {
    reach: 2.45, slack: 0.7, keys: ['KeyX', 'KeyG'],
    // An open shelf before a full hand is a place to put it; else what lies on it comes first.
    biasOf: () => (l.want && ctx.held ? -0.3 : 0.45),
    lines: () => { const n = `Шкаф · ${ctx.litres(used(l))} из ${CAP} л`; return !l.want ? [n, 'E — открыть'] : [n, ctx.held ? 'E — положить сюда' : 'E — закрыть']; },
    press: (code) => { if (code === 'KeyE') return !l.want ? pull(l, true) : ctx.held ? putIn(l) : pull(l, false); return (code === 'KeyX' || code === 'KeyG') && !!l.want && !!ctx.held && putIn(l); },
  });
  // An open leaf: by it the locker is shut, whatever stands on the shelves.
  for (const l of lockers) point(`${l.id}_door`, 'locker', () => {
    const {eye, dir} = R.eyeDir(), o = f.toLocal(eye), d = f.dirToLocal(dir), c = swung(l, [1.45, 0, l.mid]);
    return [c[0], clamp(o[1] + d[1] / Math.max(0.2, Math.hypot(d[0], d[2])) * Math.hypot(c[0] - o[0], c[2] - o[2]), 0, 1.6), c[2]];
  }, 0.24, {when: () => l.want === 1 && l.open === 1, slack: 0.7, lines: () => ['Дверь шкафа', 'E — закрыть'], press: (code) => code === 'KeyE' && pull(l, false)});
  for (const x of points) { const press = x.press; x.press = (code) => (rig.cur ? code === 'KeyE' : press(code)); }
  const where = (x) => (typeof x.lp === 'function' ? x.lp() : x.lp);
  R.hands.addFocus((eye, out) => {
    if (!here()) return;
    const e = f.toLocal(eye);
    for (const x of points) {
      const p = where(x);
      if (Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]) > 2.7 || (x.when && !x.when())) continue;
      x.p = sys(p); if (x.biasOf) x.bias = x.biasOf();
      out.push(x);
    }
  });

  // ---------- water at the spout: the taps' own work, only its points fly ----------
  R.hands.taps.list.push({
    id: 'ship/ship_tap', place: 'ship', spot: SPOT.ship_tap, f, yaw: -Math.PI / 2,
    get sys() { return at('ship_tap'); }, get out() { return f.dirToSys([-1, 0, 0]); }, get up() { return f.dirToSys([0, 1, 0]); },
    get nozzle() { return sys(NOZZLE); }, get grate() { return sys(GRATE); },
  });

  // ---------- the bunk and its edge ----------
  const BEDS = [
    {place: 'ship', kind: 'lie', spot: {id: 'ship_bunk', pos: [-1.0, 0.38, 1.0], yaw: 90, exit: [-0.75, UP, 0.2], gaze: {lift: 0.10, yaw: 30, pitch: 14}}, lines: () => ['Койка', 'E — лечь']},
    {place: 'ship', kind: 'sit', spot: {id: 'ship_nook', pos: [-0.42, 0.38, 0.72], yaw: 0, exit: [-0.42, UP, 0.18]}, lines: () => ['Край койки', 'E — сесть']},
  ];
  R.rest.from(() => (here() ? BEDS : null));

  // ---------- what one leans on: lean.mjs finds the edges, here are their names ----------
  const RAIL = {top: 0.77, name: 'Перила трапа'}, DASH = {name: 'Пульт у стекла'}; // the rail's solid is 3 cm higher than its tube
  const EDGES = [
    ...[-2.9, -2.1, -1.3].map((z, i) => ({place: 'ship', spot: {...RAIL, id: `ship_rail_${i + 1}`, pos: [-0.47, 0.77, z], yaw: 90}})),
    {place: 'ship', spot: {...RAIL, id: 'ship_rail_4', pos: [-0.95, 0.77, -3.33], yaw: 180}},
    ...[-1.1, 1.1].map((x, i) => ({place: 'ship', spot: {...DASH, id: `ship_dash_${i + 1}`, pos: [x, 0.72, -6.15], yaw: 0}})),
  ];
  R.lean?.from(() => (here() ? EDGES : null));

  const pad = ['station', 'station_pad_1'];
  return {
    points, lockers, clamps, valve, cups, panel: () => shown, here,
    at: (id) => { const x = points.find((q) => q.id === `ship/${id}`); return x ? sys(where(x)) : SPOT[id] ? at(id) : null; },
    use: (id) => points.find((q) => q.id === `ship/${id}`)?.press('KeyE') ?? false,
    jumps: [
      {id: 'ship_galley', label: 'Корабль: кран, чай, плита, бак воды', group: 'space', at: {aboard: [0.95, UP, -2.3], look: [2.0, 0.85, -2.3], pad}},
      {id: 'ship_bunk', label: 'Корабль: койка и шкаф', group: 'space', at: {aboard: [0.35, UP, 0.1], look: [1.45, 0.8, 0.3], pad}},
      {id: 'ship_suits', label: 'Корабль: скафандры и инструмент внизу', group: 'space', at: {aboard: [0.4, LOW, -4.2], look: [1.5, -1.2, -6.1], pad}},
    ],
    step(dt) {
      // Who comes aboard with little air is told once where it is filled.
      const now = here(), air = R.st.person?.air_s ?? 1e9;
      if (now && !inside && air < 600) R.toast(`Воздуха в скафандре ${min(air)} мин`, 'стойка скафандра — внизу, у трапа', 6);
      inside = now;
      stepValve(dt); stepCups(); stepPlate(); stepLockers(dt);
      for (const x of clamps) stepClamp(x);
      if (here()) drawPanel(dt);
    },
    draw() { const o = onPlate(); if (o?.s > 3 && dist(sys(PLATE), game.eyeWorld()) < 5) water.steam(sys([PLATE[0], PLATE[1] + 0.04, PLATE[2]]), 0.20, 0.07, 0.12 + Math.min(0.2, (o.s - 3) * 0.03)); },
    voices(T, ear) { if (valve.on) T.daily_stream = {gain: 0.09, pos: ear.toEar(sys([2.0, 0.6, -0.77])), full: (hab().water_g ?? 0) / D.tank_g}; },
    fact(x) { if (x.kind === 'burnt' && rang && (x.data ?? x).thing === rang && g.frame === f) { R.sfx('hand_cough', {gain: 0.3, at: sys(PLATE)}); R.toast('Паёк подгорел', 'есть ещё можно', 3); } },
  };
}
