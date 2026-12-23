// The vending machines outside the district: in the port, on the stations, in
// the ring's night city, in the moon town, at the outpost (ADR 0084). They stand
// in the showcase's models; tools/gen-furniture.mjs finds them and the core sells
// (region/machines.rs). One looks at a shelf: a light runs under it, the screen of
// the machine says what stands there and what it costs. E: the can is pushed off
// the shelf and falls into the tray; from there the hand takes it like any thing.
//
// The machine is the model's (models/dress.py, t_vending: its numbers are repeated
// below). Drawn here: the tray, the words on the screen, and in the machines that
// one comes near to the cans as they are sold, over the model's own.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, solidMaterial, canOf, P} from './things.mjs';
import {COL, FONT} from '../ui/panel.mjs';
import {SHOTS, out, tone, burst} from '../audio/shots.mjs';
import {add, mad, dot, D2R, clamp} from '../game/math.mjs';

/** The machine's front: the lowest shelf over the floor, their step and number; the screen's heights; the middle of the cans behind the front. */
const SHELF = 0.56, STEP = (2.1 - 0.78) / 5, ROWS = 5, COLS = 5, GLASS = [1.3, 1.5], CANS = -0.055;
/** The tray: its floor (the core lays the cans there: machines.rs) and how far it stands out. */
const TRAY = 0.18, LIP = 0.095;
/** The core sells to eyes this near; the can's push off the shelf, s, and its fall, m/s² (the spring of a slow flap). */
const REACH = 2.6, PUSH = 0.26, FALL = 7.5;
/** Real cans stand on the shelves within so many metres, in at most so many machines. */
const NEAR = 9, FULL = 3;
const SHELL = {c: 0xd3d6d4, r: 0.5, m: 0.02}, MAT = {c: 0x3c454c, r: 0.85}, BEZEL = {c: 0x14181b, r: 0.45, m: 0.1};
const HIGH = GLASS[1] - GLASS[0], MID = (GLASS[0] + GLASS[1]) / 2;

Object.assign(SHOTS, {
  /** The spiral turns and pushes the can to the edge. */
  can_push(E, t, o) { const d = out(E, t, o, 0.2); tone(E, d, t, 'sawtooth', 128, 152, 0.28, 0.05, 0.03); burst(E, d, t, 'white', 'bandpass', 900, 1200, 2, 0.28, 0.10, 0.03); tone(E, d, t + 0.27, 'square', 640, 520, 0.02, 0.06, 0.001); },
  /** Tin on the mat of the tray. */
  can_land(E, t, o) { const d = out(E, t, o, 0.25); tone(E, d, t, 'sine', 210, 92, 0.12, 0.55, 0.002); for (const [f, k, s] of [[1180, 0.14, 0.10], [2090, 0.07, 0.07], [3320, 0.04, 0.05]]) tone(E, d, t, 'triangle', f, f * 0.985, s, k, 0.001); burst(E, d, t, 'white', 'lowpass', 1700, 400, 0.8, 0.05, 0.3, 0.001); },
  /** The ring of a can: a click and the gas. */
  can_open(E, t, o) { const d = out(E, t, o, 0.03); burst(E, d, t, 'white', 'highpass', 2600, 2200, 0.8, 0.012, 0.5, 0.001); tone(E, d, t, 'square', 1900, 900, 0.02, 0.12, 0.001); burst(E, d, t + 0.05, 'white', 'highpass', 5200, 3400, 0.7, 0.34, 0.24, 0.01); },
});

/** A small painted board: its canvas, its pen, its texture. */
function board(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', {willReadFrequently: true}), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return {c, t, w, h};
}

export function createVending(R) {
  const {g, view} = R, D = R.data.machines, ctx = R.hands.ctx, GOODS = (D?.goods ?? []).slice(0, ROWS), list = [];
  for (const [place, l] of Object.entries(D?.at ?? {})) {
    const f = g.frames[place];
    if (!f || !view.built[place]?.group) continue;
    l.forEach(([x, y, z, yaw, W, side, fx, fz], n) => {
      const a = yaw * D2R, o = [-Math.sin(a), 0, -Math.cos(a)];
      list.push({
        id: `${place}/${n}`, place, n, f, W, side, pos: [x, y, z], out: o, right: [o[2], 0, -o[0]], feet: [fx, y, fz],
        /** Along the front from its middle towards the shelves' end: the shelves, the tray, the screen. */
        shelves: [-0.18 * W, 0.5 * W - 0.07], slot: [-0.18 * W + 0.06, 0.5 * W - 0.1], glass: [-0.5 * W + 0.1, -0.18 * W - 0.08],
        sys: f.toSys([x, y + 1.2, z]), root: null,
      });
    });
  }
  /** A point of a machine in its place's metres: `u` towards the shelves' end, `y` over the floor, `d` out of the front. */
  const at = (m, u, y, d) => add(mad(mad(m.pos, m.right, u * m.side), m.out, d), [0, y, 0]);
  /** The machine's own metres (x the right hand of who looks at it, y up, z out of the front) into the place's. */
  const basis = (m) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...m.right), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...m.out)).setPosition(...m.pos);
  /** The uppermost shelf is row 0. */
  const shelfY = (row) => SHELF + (ROWS - 1 - row) * STEP;
  const col = (W, j) => W / 2 - 0.15 - j * (0.68 * W - 0.26) / (COLS - 1);

  // ---- what is added to the models
  const mat = solidMaterial({key: 'vend'});
  function trayOf(m) {
    const k = new Kit(), [a, b] = m.slot, w = b - a + 0.05, x = m.side * (a + b) / 2, back = CANS + 0.005, d = LIP - back, z = (LIP + back) / 2;
    k.add(bbox(w, 0.018, d, 0.005), SHELL, {p: [x, TRAY - 0.012, z]});
    k.add(bbox(w - 0.03, 0.004, d - 0.03, 0.001), MAT, {p: [x, TRAY - 0.002, z - 0.004]});
    k.add(bbox(w, 0.062, 0.014, 0.005), SHELL, {p: [x, TRAY + 0.020, LIP]});
    for (const s of [-1, 1]) k.add(bbox(0.014, 0.062, d, 0.005), SHELL, {p: [x + s * (w / 2 - 0.007), TRAY + 0.020, z]});
    k.add(bbox(w - 0.04, 0.006, 0.008, 0.002), P.orange, {p: [x, TRAY + 0.053, LIP]});
    // A dark frame shuts the model's own bright screen in: ours lies on it.
    const [g0, g1] = m.glass;
    k.add(bbox(g1 - g0 + 0.034, HIGH + 0.028, 0.0125, 0.003), BEZEL, {p: [m.side * (g0 + g1) / 2, MID, -0.0437]});
    return k.merge().applyMatrix4(basis(m));
  }
  const still = board(540, 200), live = board(400, 300);
  {
    const {c, w, h} = still;
    c.fillStyle = COL.panel; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = COL.text; c.font = `800 46px ${FONT}`; c.fillText('НАПИТКИ', w / 2, 78);
    c.fillStyle = COL.amber; c.font = `700 36px ${FONT}`; c.fillText(`от ${Math.min(...GOODS.map((q) => q.price))} кр`, w / 2, 134);
  }
  /** The words of rest on its screen. One picture for screens of any width: a narrow one shows its middle. */
  function glassOf(m) {
    const [a, b] = m.glass, w = b - a, q = new THREE.PlaneGeometry(w + 0.004, HIGH + 0.004), k = Math.min(1, w / HIGH / (still.w / still.h)), uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * k);
    return q.applyMatrix4(new THREE.Matrix4().makeTranslation(m.side * (a + b) / 2, MID, -0.0366)).applyMatrix4(basis(m));
  }
  const face = new THREE.MeshBasicMaterial({map: still.t, toneMapped: false}), groups = [];
  for (const place of new Set(list.map((m) => m.place))) {
    // Inside the ring only the ring is drawn, outside only the station (view.mjs, `sealed`).
    for (const ring of [false, true]) {
      const own = list.filter((m) => m.place === place && (m.pos[1] < -300) === ring);
      if (!own.length) continue;
      const G = new THREE.Group(), body = new THREE.Mesh(mergeGeometries(own.map(trayOf)), mat);
      G.name = `vending:${place}`; body.receiveShadow = true;
      if (ring) { G.userData.ring = 'in'; G.visible = false; }
      G.add(body, new THREE.Mesh(mergeGeometries(own.map(glassOf)), face)); view.built[place].group.add(G); groups.push(G);
      for (const m of own) m.root = G;
    }
  }
  /** The cans as they are sold, a kind on a shelf, in the machine's own metres; a little lit by the lamp over them. */
  const kinds = new Map();
  function rowsOf(m) {
    const key = `${m.W}/${m.side}`;
    let q = kinds.get(key);
    if (!q) {
      const k = new Kit();
      GOODS.forEach((d, row) => {
        // A little larger than the model's, which stand in the same places.
        for (let j = 0; j < COLS; j++) { const x = m.side * col(m.W, j), mid = m.side * (m.shelves[0] + m.shelves[1]) / 2; k.list.push(...canOf(d.id, {low: true, g: 0.22}).all({p: [x, shelfY(row) + 0.0142, CANS], r: [0, (mid - x) * 0.6 + ((row * 7 + j * 5) % 5 - 2) * 0.05, 0], s: [1.09, 1.005, 1.09]}).list); }
      });
      kinds.set(key, q = k.merge());
    }
    return q;
  }
  for (const m of list) rowsOf(m);
  const shown = [];
  for (let i = 0; i < Math.min(FULL, list.length); i++) { const o = new THREE.Mesh(rowsOf(list[0]), mat); o.name = 'vending:cans'; o.visible = false; o.matrixAutoUpdate = false; o.receiveShadow = true; groups[0].add(o); shown.push({o, m: null}); }
  // The one that the player looks at: its own words, and a light under the shelf.
  const words = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: live.t, toneMapped: false}));
  const light = new THREE.Mesh(new THREE.BoxGeometry(1, 0.010, 0.006), new THREE.MeshBasicMaterial({color: new THREE.Color(0.75, 1.5, 1.9), toneMapped: false}));
  words.visible = light.visible = false; words.name = 'vending:words'; light.name = 'vending:light';
  groups[0]?.add(words, light);

  const S = {m: null, row: 2, col: 2, t: -1e9, painted: '', busy: 0, bought: 0, land: null, sold: null, look: 0};
  function paint(m) {
    const q = GOODS[S.row], sold = S.sold?.m === m && S.sold.row === S.row && g.t - S.sold.t < 4 && g.t >= S.sold.t, poor = R.wallet() < q.price, key = `${m.id}/${S.row}/${sold}/${poor}`;
    if (S.painted === key) return;
    S.painted = key;
    const {c, w: W, h: H} = live, [a, b] = m.glass, w = b - a, k = HIGH / w * (W / H), wide = W / k - 36;
    const say = (s, px, y, col, weight = 800) => { do c.font = `${weight} ${px}px ${FONT}`; while (c.measureText(s).width > wide && --px > 24); c.fillStyle = col; c.fillText(s, 0, y); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = sold ? '#0f3322' : COL.panel; c.fillRect(0, 0, W, H);
    // The plane is stretched to the screen: the letters keep their shape.
    c.translate(W / 2, 0); c.scale(k, 1); c.textAlign = 'center'; c.textBaseline = 'middle';
    say(q.name, 84, 76, COL.text);
    if (sold) {
      say('в лотке', 74, 168, COL.green);
      c.fillStyle = COL.green; c.beginPath(); c.moveTo(-34, 224); c.lineTo(34, 224); c.lineTo(0, 268); c.fill();
    } else {
      say(`${q.price} кр`, 104, 176, poor ? COL.red : COL.amber);
      say(poor ? 'не хватает' : q.hot ? 'горячий' : 'холодный', 42, 256, poor ? COL.red : q.hot ? COL.orange : COL.cyan, 700);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    live.t.needsUpdate = true;
    for (const x of [words, light]) if (x.parent !== m.root) m.root.add(x);
    words.quaternion.setFromRotationMatrix(basis(m)); light.quaternion.copy(words.quaternion);
    words.scale.set(w + 0.004, HIGH + 0.004, 1); words.position.set(...at(m, (a + b) / 2, MID, -0.0355));
    const [s0, s1] = m.shelves;
    light.scale.set(s1 - s0 - 0.06, 1, 1); light.position.set(...at(m, (s0 + s1) / 2, shelfY(S.row) + 0.006, -0.031));
  }

  // ---- the dot
  /** What of a machine's front the dot is on, over the tray: {m, u, y, d}, or null. */
  function look(eye, dir) {
    let best = null;
    for (const m of list) {
      if (m.f !== g.frame) continue;
      const e = m.f.toLocal(eye), v = m.f.dirToLocal(dir), dn = dot(v, m.out);
      if (dn > -0.15) continue;
      const d = ((m.pos[0] - e[0]) * m.out[0] + (m.pos[2] - e[2]) * m.out[2]) / dn;
      if (d < 0.1 || d > REACH || (best && best.d < d)) continue;
      const p = mad(e, v, d), u = ((p[0] - m.pos[0]) * m.right[0] + (p[2] - m.pos[2]) * m.right[2]) * m.side, y = p[1] - m.pos[1];
      if (Math.abs(u) < m.W / 2 && y > SHELF - 0.06 && y < 2.05) best = {m, u, y, d};
    }
    return best;
  }
  ctx.addFocus((eye, cands) => {
    const {dir} = R.eyeDir(), q = GOODS.length ? look(eye, dir) : null;
    if (!q) return;
    const {m, u, y} = q;
    if (u > m.shelves[0] - 0.02 && y < SHELF + ROWS * STEP) {
      const row = clamp(ROWS - 1 - Math.floor((y - SHELF + 0.03) / STEP), 0, GOODS.length - 1);
      if ((row !== S.row || S.m !== m) && g.t - S.t < 1) R.sfx('tick', {gain: 0.05});
      S.row = row;
      S.col = clamp(Math.round((m.W / 2 - 0.15 - u) / ((0.68 * m.W - 0.26) / (COLS - 1))), 0, COLS - 1);
    }
    S.m = m; S.t = g.t;
    cands.push({
      kind: 'machine', id: `${m.id}/${S.row}`, p: mad(eye, dir, q.d), r: 0.05, reach: REACH, slack: 0.3, m, row: S.row,
      lines: () => { const x = GOODS[S.row]; return [`${x.name}${x.hot ? ' · горячий' : ''} · ${x.price} кр`, `E — купить${S.bought < 2 ? ' · другие напитки на других полках' : ''}`]; },
      press: (code) => code === 'KeyE' && buy(m, S.row, S.col),
    });
  });

  function buy(m, row, j) {
    if (S.busy > g.t && S.busy < g.t + 5) return true;
    const r = R.act('vend_buy', {machine: [m.place, m.n], row}, m.sys, REACH);
    if (!r.ok) { R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    ctx.adopt(false); ctx.store.sync();
    const e = ctx.store.get(r.thing);
    if (!e?.sys) return true;
    // From its shelf to the edge, down along the front, a small hop on the mat.
    const to = m.f.toLocal(e.sys), v = [to[0] - m.pos[0], to[1] - m.pos[1], to[2] - m.pos[2]], u1 = dot(v, m.right) * m.side, d1 = dot(v, m.out), y1 = v[1];
    const y0 = shelfY(row) + 0.015, u0 = col(m.W, j), fall = Math.sqrt(2 * (y0 - y1) / FALL), hop = 0.16, all = PUSH + fall + hop, dt = 1 / 60, n = Math.round(all / dt), path = [], ease = (x) => x * x * (3 - 2 * x);
    for (let i = 0; i <= n; i++) {
      const s = i / n * all, a = ease(clamp(s / PUSH, 0, 1)), b = clamp((s - PUSH) / fall, 0, 1), c = clamp((s - PUSH - fall) / hop, 0, 1);
      path.push(m.f.toSys(at(m, u0 + (u1 - u0) * ease(b), c > 0 ? y1 + 0.02 * Math.sin(Math.PI * c) : y0 - (y0 - y1) * b * b, CANS + (d1 - CANS) * a)));
    }
    S.busy = g.t + all; S.bought++; S.land = {t: g.t + PUSH + fall, p: e.sys}; S.sold = {m, row, t: g.t + PUSH + fall};
    R.sfx('can_push', {at: m.f.toSys(at(m, u0, y0, 0)), gain: 0.5});
    ctx.store.fly(r.thing, path, dt, () => { if (S.bought <= 2) R.toast(`${r.name} в лотке`, 'посмотрите вниз: E — взять'); }, {spin: 0});
    return true;
  }

  /** Real cans into the nearest machines. */
  function dress() {
    const e = g.seated ? null : R.game.eyeWorld(), far = (m) => Math.hypot(m.sys[0] - e[0], m.sys[1] - e[1], m.sys[2] - e[2]);
    const near = e ? list.filter((m) => m.f === g.frame && far(m) < NEAR).sort((a, b) => far(a) - far(b)).slice(0, shown.length) : [];
    for (const x of shown) if (x.m && !near.includes(x.m)) { x.m = null; x.o.visible = false; }
    for (const m of near) {
      if (shown.some((x) => x.m === m)) continue;
      const x = shown.find((q) => !q.m);
      x.m = m; x.o.geometry = rowsOf(m); x.o.matrix.copy(basis(m)); x.o.matrixWorldNeedsUpdate = true; x.o.visible = true;
      if (x.o.parent !== m.root) m.root.add(x.o);
    }
  }

  // ---- starts for the debugger
  const start = (id, label, group, pad, place, x, y, z) => {
    const far = (q) => Math.hypot(q.pos[0] - x, q.pos[2] - z), m = list.filter((q) => q.place === place && Math.abs(q.pos[1] - y) < 2).sort((a, b) => far(a) - far(b))[0];
    return m ? {id, label, group, pad, at: () => ({place, x: m.feet[0], z: m.feet[2], look: at(m, (m.shelves[0] + m.shelves[1]) / 2, shelfY(2) + 0.08, 0), hint: m.feet[1]})} : null;
  };

  return {
    list, goods: GOODS, S, shown,
    /** The point on the front that chooses a shelf, and the middle of the tray (for the bots). */
    pointOf: (m, row) => m.f.toSys(at(m, (m.shelves[0] + m.shelves[1]) / 2, shelfY(row) + 0.09, 0)),
    jumps: [
      start('can_port', 'Автомат в порту: банка падает в лоток', 'city', null, 'city', 32, 20, -43),
      start('can_ring', 'Автомат в ночном городе кольца', 'station', ['station', 'station_pad_1'], 'station', 20, -370, -1579),
      start('can_town', 'Автомат на галерее ствола', 'moon', ['settlement', 'settlement_pad_1'], 'settlement', -9.5, 0, 355),
    ].filter(Boolean),
    step() {
      if (!list.length) return;
      if (g.t > S.look || S.look > g.t + 1) { S.look = g.t + 0.25; dress(); }
      const on = !!S.m && g.t >= S.t && g.t - S.t < 0.15;
      if (on) paint(S.m);
      words.visible = light.visible = on;
      if (S.land && g.t >= S.land.t) { R.sfx('can_land', {at: S.land.p, gain: 0.7}); S.land = null; }
    },
    /** The hum of the nearest one. */
    voices(T, ear) {
      if (g.seated) return;
      const e = R.game.eyeWorld();
      let r = 7, p = null;
      for (const m of list) if (m.f === g.frame) { const d = Math.hypot(m.sys[0] - e[0], m.sys[1] - e[1], m.sys[2] - e[2]); if (d < r) { r = d; p = m.sys; } }
      if (p) T.place_cooler = {gain: 0.075 * ear.fall(r, 0.9, 7), pos: ear.toEar(p), tc: 0.15};
    },
  };
}
