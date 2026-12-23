// The sorting line of «Перевал» (GAMEPLAY.md, the story «Смена на Перевале»):
// real parcels ride in on the rollers, pass the scanner, stop on the scales
// at the light and wait for a hand: a button of the console sends them on (the
// arm over the table pushes them to belt А or В, Б goes straight), the odd
// ones are taken in both hands and carried to a belt or to the table of
// returns. Every parcel, count and credit is the core's
// (`region_state().shift.line`); this part draws them and asks by acts at the
// touched point (`shift_start`, `shift_send`, `shift_grab`, `shift_place`).
// What does not move is built in region/sorter-body.mjs.
import * as THREE from 'three';
import {dist} from '../game/math.mjs';
import {FONT} from '../places.mjs';
import {ease, clamp, num, material} from './machine.mjs';
import {copyOf, quat} from './carry.mjs';
import {thingSize} from './things.mjs';
import {plug} from '../depot.mjs';
import {sorterBody, sorterParts, prizeBody, leakWater, SIZES, LANES, TOP, labelGeo, labelMat} from './sorter-body.mjs';

const TURN_IN = 2.3, TURN_OUT = 1.9; // the way over the turntable, as in the core
const MAX = 18;
const K = ['a', 'b', 'c'];
const kg = (g) => num(g / 1000, 1);

export function createSorter(R, carry) {
  const {g, view} = R;
  const d = R.data.shift?.line;
  const built = d && view.built[d.place];
  if (!built) return null;
  const root = built.group.getObjectByName('detail') ?? built.group;
  const group = new THREE.Group();
  group.name = 'sorter';
  root.add(group);
  const F = () => R.frameOf(d.place);
  const B = d.belts, T = d.table;
  const nodes = Object.fromEntries((R.data.nodes ?? []).map((n) => [n.id, n]));
  const short = (id) => nodes[id]?.short ?? id;
  const at = (k, l, side = 0, y = 0) => { const b = B[k]; return [b.from[0] + b.dir[0] * l - b.dir[2] * side, y, b.from[2] + b.dir[2] * l + b.dir[0] * side]; };
  const along = (k) => (B[k].dir[0] ? 'x' : 'z');
  const gx = d.turn[0], gz = d.turn[2], zs = B.in.from[2] - d.stop, sz = B.in.from[2] - d.scan;
  const body = sorterBody({d, group, at, along, short, K});
  const {caps, SC, way} = body;
  const {rubber, arm, paddle, screen, scale, curtain, veil, lamps, boxes} = sorterParts({d, group, at, K, MAX, SC, zs, sz, gx, gz});

  const slots = [...Array(MAX)].map((_, i) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 304;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mesh = new THREE.Mesh(labelGeo(0), labelMat(tex));
    mesh.name = 'sorter-label'; mesh.visible = false; mesh.renderOrder = 1; group.add(mesh);
    return {i, cv, tex, mesh, id: null, key: '', size: 0, p: new THREE.Vector3(), s0: 0, t0: 0, v: 0, at: '', wet: 0, pool: 0, d: null, open: null, to: null};
  });
  // The parcels ride over the table of the control room too (holo.mjs).
  plug({moving: () => slots.filter((o) => o.id != null && o.at !== 'hands' && o.at !== 'back').map((o) => [o.p.x, o.p.y, o.p.z, 0])});

  const water = leakWater(MAX);
  /** The same runs on the box in the hands; one waits unseen, so that its shader is ready. */
  const runsOn = (i) => { const m = new THREE.Mesh(water.runs.geometry, water.runs.material); m.scale.set(...SIZES[i]); m.renderOrder = 2; return m; };
  const unseen = runsOn(0); unseen.visible = false;
  group.add(water.runs, water.pool, unseen);

  // In the hands and on the floor a parcel is the same box: its long side
  // across, the label to the player. The one without a label is a dark case.
  const SIDE = Math.PI / 2, prize = prizeBody();
  prize.visible = false; group.add(prize);
  carry.body((m, data) => {
    const [w, h] = thingSize('parcel', data);
    if (m.prize) { const small = w / 0.5; return {inner: copyOf(prize), small, hold: [0, h - 0.29 * small, 0], size: [0.5, 0.29, 0.36]}; }
    const o = m.line == null ? null : slots.find((x) => x.id === m.line);
    if (!o?.d) return null;
    const [x, y, z] = SIZES[o.size], small = w / z, inner = new THREE.Group(), paint = material('paint').clone();
    paint.color.set(o.d.color ?? '#9aa2aa');
    inner.add(new THREE.Mesh(boxes[o.size].body.geometry, material('paint')), new THREE.Mesh(boxes[o.size].band.geometry, paint), new THREE.Mesh(labelGeo(o.size), o.mesh.material));
    inner.children[2].renderOrder = 1; inner.rotation.y = SIDE;
    if (o.d.kind === 'leak') inner.add(runsOn(o.size));
    return {inner, small, hold: [0, h - y * small, 0], size: [z, y, x]};
  });
  /** The turn of a parcel's thing when its box stands as the line carries it. */
  const lineQ = () => quat(F().q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -SIDE));

  /** The label as it is printed: where to, what, how much. */
  function drawLabel(o, p) {
    const gg = o.cv.getContext('2d', {willReadFrequently: true}), W = 512, H = 304;
    gg.clearRect(0, 0, W, H);
    gg.save();
    if (p.kind === 'torn' && !p.open) {
      // Torn across: what is left holds no address.
      gg.beginPath(); gg.moveTo(0, 0); gg.lineTo(210, 0);
      for (const q of [[190, 40], [226, 74], [178, 108], [214, 150], [170, 186], [204, 226], [150, 262], [176, 304]]) gg.lineTo(...q);
      gg.lineTo(0, H); gg.closePath(); gg.clip();
    }
    gg.fillStyle = '#fbfcfc'; gg.beginPath(); gg.roundRect(0, 0, W, H, 14); gg.fill();
    gg.fillStyle = '#14181c'; gg.fillRect(0, 0, W, 46);
    gg.fillStyle = '#ffffff'; gg.font = `700 32px ${FONT}`; gg.textBaseline = 'middle'; gg.textAlign = 'left'; gg.fillText('КУДА', 18, 25);
    gg.textAlign = 'right'; gg.fillText('ПЕРЕВАЛ', W - 18, 25);
    gg.fillStyle = '#14181c'; gg.textAlign = 'center';
    const name = (p.to ?? 'КУП').toUpperCase(); let px = 128; gg.font = `800 ${px}px ${FONT}`;
    const w = gg.measureText(name).width; if (w > W - 30) gg.font = `800 ${px * (W - 30) / w}px ${FONT}`;
    gg.fillText(name, W / 2, 122);
    gg.textAlign = 'left'; gg.font = `600 40px ${FONT}`; gg.fillText(p.good ?? '', 18, 212);
    gg.textAlign = 'right'; gg.font = `800 50px ${FONT}`; gg.fillText(`${kg(p.label_g)} кг`, W - 18, 212);
    for (let x = 18, i = 0; x < W - 20; i++) { const b = 3 + ((p.id * 7 + i * 13) % 5) * 1.7; if (i % 2 === 0) gg.fillRect(x, 246, b, 44); x += b; }
    if (p.back) { gg.fillStyle = 'rgba(216,54,38,0.94)'; gg.translate(W / 2, 270); gg.rotate(-0.03); gg.fillRect(-W, -25, W * 2, 50); gg.fillStyle = '#ffffff'; gg.textAlign = 'center'; gg.font = `800 42px ${FONT}`; gg.fillText('ВЕРНУЛАСЬ', 0, 1); }
    gg.restore();
    o.tex.needsUpdate = true;
  }

  // ------------------------------------------------------------- the state
  const st = {l: null, snap: null, now: null, next: null, key: '', scaleKey: '', armX: 1.32, lift: 1, down: false, stage: null, laid: null, flash: 0, beeped: new Set(), lastT: -1, prize: false, prizeT: -99, lamp: {a: 0, b: 0, c: 0}};
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), col = new THREE.Color();
  let live = false, focus = null;
  const sizeOf = (p) => (p.heavy ? 2 : p.g > 9000 ? 1 : 0);
  /** Where a parcel stands: metres of the place. */
  function whereIs(p, l, out) {
    if (p.at === 'in') return out.set(gx, TOP, B.in.from[2] - l);
    if (p.at === 'turn') {
      const a = clamp(l / TURN_IN), c = clamp((l - TURN_IN) / TURN_OUT), b = B[p.dest ?? 'b'];
      const z = zs + (gz - zs) * a;
      return out.set(gx + (b.from[0] + b.dir[0] * 0.3 - gx) * c, TOP, z + (b.from[2] + b.dir[2] * 0.3 - gz) * c);
    }
    if (B[p.at]) return out.set(B[p.at].from[0] + B[p.at].dir[0] * l, TOP, B[p.at].from[2] + B[p.at].dir[2] * l);
    return out.set(0, -20, 0);
  }
  /** The first one read that has no road yet, and the one behind it. */
  function current(l) {
    const q = l.parcels.filter((p) => p.at === 'in' && !p.dest).sort((a, b) => b.s - a.s);
    st.now = q[0]?.scanned ? q[0] : null;
    st.next = st.now && q[1]?.scanned ? q[1] : null;
  }
  const inHand = () => { const p = R.st.person; return p?.hands?.id ? p.hands : p?.hand?.id ? p.hand : null; };
  const held = () => { const h = inHand(); return h ? st.l?.parcels.find((p) => p.at === 'hands' && p.thing === h.id) ?? null : null; };
  const isPrize = () => { const h = inHand(); return !!h && h.id === st.l?.prize; };
  const laneOf = (to) => K.find((k) => B[k].to.some((id) => short(id) === to));
  const offMass = (p) => Math.abs(p.g - p.label_g) > 400;

  function drawScreen(l) {
    screen.paint((gg, W, H) => {
      const text = (t, x, y, px, c, align = 'left', max = 0, w = 700) => { gg.font = `${w} ${px}px ${FONT}`; if (max) { const m = gg.measureText(t).width; if (m > max) gg.font = `${w} ${px * max / m}px ${FONT}`; } gg.fillStyle = c; gg.textAlign = align; gg.textBaseline = 'middle'; gg.fillText(t, x, y); };
      gg.fillStyle = '#08141b'; gg.fillRect(0, 0, W, H);
      gg.fillStyle = '#10303c'; gg.fillRect(0, 0, W, 104);
      if (l.halt) {
        gg.fillStyle = '#5a1f18'; gg.fillRect(0, 0, W, H);
        text('ЧЕЛОВЕК НА ЛЕНТЕ', W / 2, 270, 190, '#ffffff', 'center', W - 80, 800);
        text('линия стоит, пока вы не сойдёте', W / 2, 480, 92, '#ffc9bd', 'center', W - 80);
      } else if (l.stage === 'work') {
        text(`${l.ok} из ${l.norm}`, 36, 54, 72, '#ffffff');
        for (let i = 0; i < l.norm; i++) { gg.fillStyle = i < l.ok ? '#5fe08a' : '#1d4654'; gg.fillRect(360 + i * 36, 30, 28, 46); }
        text(`${num(l.due, 0)} кр`, W - 36, 54, 72, '#5fe08a', 'right');
        const p = st.now;
        if (p) {
          const off = offMass(p);
          if (p.kind === 'torn' && !p.to) {
            text('ЯРЛЫК ПОРВАН', W / 2, 262, 170, '#ffb53d', 'center', W - 80, 800);
            text('возьмите в руки: второй ярлык под клапаном', W / 2, 428, 76, '#eaf6ff', 'center', W - 80);
          } else {
            text((p.to ?? '').toUpperCase(), W / 2, 256, 210, '#ffffff', 'center', W - 80, 800);
            text(p.good ?? '', 60, 428, 76, '#9fb4bf', 'left', 560);
            text(`ярлык ${kg(p.label_g)} кг`, W / 2 + 60, 428, 72, '#eaf6ff', 'center');
            text(`весы ${kg(p.g)} кг`, W - 60, 428, 72, off ? '#ff6a4e' : '#5fe08a', 'right');
          }
          if (p.kind === 'leak') text('ТЕЧЬ · на стол возврата, руками', W / 2, 546, 84, '#ff6a4e', 'center', W - 80);
          else if (off) text('МАССА НЕ СХОДИТСЯ · на стол возврата', W / 2, 546, 84, '#ff6a4e', 'center', W - 80);
          else if (p.heavy) text('тяжёлая: двигает только лента', W / 2, 546, 68, '#7f98a4', 'center', W - 80);
          else if (st.next) text(`следом: ${st.next.to ?? 'ярлык порван'}`, W / 2, 546, 68, '#7f98a4', 'center', W - 80);
        } else text('ждём посылку от сканера', W / 2, 300, 96, '#6d8793', 'center', W - 80);
        const fresh = l.last && g.t - l.last.t < 5;
        if (fresh) { gg.fillStyle = l.last.ok ? '#154a2b' : '#5a1f18'; gg.fillRect(0, H - 112, W, 112); text(l.last.text, W / 2, H - 54, 76, '#ffffff', 'center', W - 80); } else if (l.bad) text(`ошибок: ${l.bad}`, W / 2, H - 54, 66, '#ff9a86', 'center'); else text('без ошибок', W / 2, H - 54, 66, '#5d7480', 'center');
      } else if (l.stage === 'done') {
        text('НОРМА СДЕЛАНА', 36, 54, 72, '#5fe08a');
        text(`${num(l.due, 0)} кр`, W / 2, 290, 230, '#ffffff', 'center', 0, 800);
        text(l.clean ? 'чистая смена: премия внутри' : `ошибок: ${l.bad}`, W / 2, 470, 82, l.clean ? '#5fe08a' : '#ffb53d', 'center');
        text('расчёт: доска нарядов в проходной', W / 2, 600, 76, '#eaf6ff', 'center', W - 80);
      } else {
        text('ПОСТ СОРТИРОВКИ', 36, 54, 72, '#4fd6ff');
        text(`Смена: ${l.norm} посылок`, W / 2, 230, 140, '#ffffff', 'center', W - 80, 800);
        text(`${d.pay} кр за верную · руками ${d.pay_hand} · без ошибок +${d.clean}`, W / 2, 400, 76, '#eaf6ff', 'center', W - 80);
        text('зелёная кнопка — начать', W / 2, 570, 84, '#5fe08a', 'center', W - 80);
      }
    });
  }
  function redraw(l) {
    const p = st.now, fresh = l.last && g.t - l.last.t < 5 ? l.last.t : 0;
    const key = [l.halt, l.stage, l.ok, l.bad, l.due, p?.id, p?.to, st.next?.id, fresh].join('|');
    if (key !== st.key) { st.key = key; drawScreen(l); }
    // The scales: what stands on the deck.
    const on = l.parcels.find((x) => x.at === 'in' && Math.abs(x.s - d.stop) < 0.35), sk = on ? `${on.id}` : '-';
    if (sk !== st.scaleKey) {
      st.scaleKey = sk;
      scale.paint((gg, W, H) => { gg.fillStyle = '#0a1210'; gg.fillRect(0, 0, W, H); gg.fillStyle = !on ? '#3d5a4b' : offMass(on) ? '#ff6a4e' : '#5fe08a'; gg.font = `700 ${H * 0.72}px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText(on ? `${kg(on.g)} кг` : '0,0 кг', W / 2, H * 0.55); });
      if (on) R.sfx('soft', {gain: 0.35, at: F().toSys([gx, 1, zs])});
    }
  }

  // --------------------------------------------------------- what is touched
  const RECT = {in: [5.36, 6.64, -31.5, -10.2], a: [-15, 4.3, -33.84, -32.56], b: [5.36, 6.64, -53, -34.9], c: [7.7, 16, -33.84, -32.56], table: [-1.8, 0.6, -29.8, -28.6]};
  /** The point of a belt or of the table under the gaze. */
  function under() {
    const {eye, dir} = R.eyeDir(), f = F(), e = f.toLocal(eye), v = f.toLocal([eye[0] + dir[0], eye[1] + dir[1], eye[2] + dir[2]]).map((x, i) => x - e[i]);
    let best = null;
    if (v[1] > -0.02) return null;
    for (const [k, [x0, x1, z0, z1]] of Object.entries(RECT)) {
      const h = k === 'table' ? T[1] : TOP, q = (h - e[1]) / v[1];
      if (q < 0.1 || q > 4) continue;
      const x = e[0] + v[0] * q, z = e[2] + v[2] * q, m = 0.25;
      if (x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m) continue;
      const p = [clamp(x, x0, x1), h, clamp(z, z0, z1)];
      if (k !== 'table') { if (along(k) === 'z') p[0] = B[k].from[0]; else p[2] = B[k].from[2]; }
      const sys = f.toSys(p), far = dist(sys, eye);
      if (far < 2.5 && (!best || far < best.far)) best = {kind: 'spot', to: k, p: sys, r: 0.3, reach: 2.5, far};
    }
    return best;
  }
  /** Who a parcel or the pay goes through: a face within an arm. */
  function people(l) {
    const out = [];
    const add = (kind, place, id) => { const x = R.spot(place, id); if (x) out.push({kind, p: R.frameOf(place).toSys([x.spot.pos[0], (x.spot.pos[1] ?? 0) + 1.35, x.spot.pos[2]]), r: 0.45, reach: 2.5}); };
    if (isPrize()) { add('giveback', 'hub', 'hub_parcel_man'); add('fence', 'raiders', 'raiders_fence'); }
    if (l.stage === 'done') add('pay', 'hub', 'hub_clerk');
    return out;
  }
  function targets(l) {
    const f = F(), out = people(l);
    if (!live || held()) return out;
    if (l.stage === 'free' || l.stage === 'taken') out.push({kind: 'start', p: f.toSys(caps.start.at), r: 0.12, reach: 2.5});
    if (l.stage !== 'work') return out;
    for (const k of K) out.push({kind: 'send', k, p: f.toSys(caps[k].at), r: 0.15, reach: 2.5});
    if (!R.st.person?.hands?.id) for (const o of slots) if (o.id != null && o.d && ['in', 'a', 'b', 'c'].includes(o.at) && o.d.verdict !== true) out.push({kind: 'parcel', id: o.id, box: o.d, p: f.toSys([o.p.x, o.p.y + 0.22, o.p.z]), r: 0.32, reach: 2.45});
    return out;
  }

  /** What is inside answers to a shake: a good by its voice, a leak, too little or too much of it. */
  const INSIDE = {parts: 'Гремит железо', meds: 'Тихо звенит стекло', cells: 'Перекатывается тяжёлое', ammo: 'Сухо стучит, как горох', modules: 'Внутри что-то пискнуло в ответ', food: 'Шуршат пакеты'};
  function shake() {
    const p = held(), prize = isPrize();
    if (!carry.shake()) return true;
    const goods = R.data.goods, id = prize ? d.prize.good : Object.keys(goods).find((k) => goods[k].name === p.good), wet = p?.kind === 'leak', load = p?.kind === 'mass' ? Math.sign(p.g - p.label_g) : 0;
    R.sfx('shake', {good: id, leak: wet, load, gain: 0.6});
    if (wet) R.toast('Внутри плещется', 'что-то разбилось: на стол возврата');
    else if (load) R.toast(load < 0 ? 'Болтается: внутри полупусто' : 'Не шелохнётся: набито доверху', 'вес не тот, что на ярлыке: на стол возврата');
    else R.toast(INSIDE[id] ?? 'Внутри тихо', prize ? 'модуль для корабля, и он ещё живой' : `внутри ${goods[id]?.name.toLowerCase() ?? 'непонятно что'}`);
    return true;
  }

  function press(code) {
    if ((code === 'KeyF' || code === 'Mouse0') && st.l && (held() || isPrize())) return shake();
    if (code !== 'KeyE' || !focus || !st.l) return false;
    const t = focus, l = st.l, snd = (n, o = {}) => R.sfx(n, {gain: 0.7, at: t.p, ...o});
    const deny = () => snd('ui', {kind: 'deny'});
    switch (t.kind) {
      case 'start': {
        caps.start.down = 1.5; carry.hand('press', t.p, {s: 0.42, at: 0.32});
        const r = R.act('shift_start', {}, t.p);
        snd('big_button'); if (r.ok) { snd('line_start', {delay: 0.1, gain: 0.8}); R.toast('Смена началась', `читайте ярлык и жмите ленту: ${l.norm} посылок`, 5); } else deny();
        return true;
      }
      case 'send': {
        caps[t.k].down = 1.5; carry.hand('press', t.p, {s: 0.4, at: 0.3});
        const r = R.act('shift_send', {to: t.k}, t.p);
        snd('big_button', {gain: 0.8}); if (!r.ok) deny();
        return true;
      }
      case 'parcel': {
        const o = slots.find((x) => x.id === t.id);
        carry.grab({p: F().toSys([o.p.x, o.p.y, o.p.z]), q: lineQ(), at: t.p, two: true, act: () => {
          const r = R.act('shift_grab', {parcel: t.id}, t.p);
          if (r.ok) { snd('hand_grab', {kind: 'parcel', gain: 0.7}); news(); } else deny();
          return r;
        }});
        return true;
      }
      case 'spot': {
        const id = held()?.id, l0 = F().toLocal(t.p);
        carry.lay({p: t.p, q: lineQ(), act: () => {
          st.laid = {id, p: l0};
          const r = R.act('shift_place', {to: t.to, pos: t.p}, t.p);
          if (r.ok) { snd('box_down', {gain: 0.7, table: t.to === 'table'}); if (t.to === 'table') snd(r.right ? 'lane_right' : 'lane_wrong', {gain: 0.5, delay: 0.2}); } else { st.laid = null; deny(); }
          news();
        }});
        return true;
      }
      case 'giveback': { carry.hand('put', t.p, {two: true, s: 0.6, at: 0.4}); const r = R.act('shift_return', {}, t.p); if (r.ok) { snd('ui', {kind: 'confirm'}); R.toast('Посылка вернётся хозяину', 'доверие «Перевала» выросло', 5); } return true; }
      case 'fence': { carry.hand('put', t.p, {two: true, s: 0.6, at: 0.4}); const r = R.act('shift_fence', {}, t.p); if (r.ok) snd('ui', {kind: 'confirm'}); return true; }
      case 'pay': { const r = R.act('shift_pay', {job: 'sort'}, t.p); if (r.ok) snd('ui', {kind: 'confirm'}); return true; }
      default: return false;
    }
  }
  const HINT = {
    start: (l) => ['Пост сортировки', `E — начать смену: ${l.norm} посылок`],
    send: (l, t) => { const p = st.now, b = B[t.k]; return [`Лента ${b.mark} · ${b.road}`, !p ? 'сканер ещё читает' : p.to ? `E — отправить: ${p.to}` : 'ярлык порван: сначала прочтите в руках']; },
    parcel: (l, t) => { const p = t.box; return p.heavy ? [`${p.to ?? 'Ярлык порван'} · ${kg(p.g)} кг`, 'тяжёлая: двигает только лента'] : [p.to ? `${p.to} · ${kg(p.label_g)} кг` : 'Ярлык порван', p.at !== 'in' ? 'E — снять с ленты' : p.kind === 'leak' ? 'течёт · E — взять и отнести на стол' : 'E — взять в руки']; },
    spot: (l, t) => { const p = held(); if (!p) return null; if (t.to === 'table') return ['Стол возврата', 'E — положить']; if (t.to === 'in') return ['Ролики к весам', 'E — положить обратно']; return [`Лента ${B[t.to].mark} · ${B[t.to].road}`, laneOf(p.to) === t.to ? 'E — положить' : `E — положить · «${p.to}» едет не отсюда`]; },
    giveback: () => ['Тим Рохо: посылка без ярлыка', 'E — вернуть'],
    fence: () => ['Мадам Зейн берёт такие', `E — продать за ${d.prize.fence} кр`],
    pay: (l) => [`Вера Лис: расчёт ${num(l.due, 0)} кр`, 'E — получить'],
  };
  function prompt() {
    const l = st.l;
    if (!l) return null;
    if (focus) return HINT[focus.kind]?.(l, focus) ?? null;
    const p = held();
    if (!p) return isPrize() && g.t - st.prizeT < 8 ? ['Посылка без ярлыка', 'чья она, никто не знает · F — потрясти'] : null;
    return [`В руках: ${p.to} · ${kg(p.g)} кг`, `${p.kind === 'mass' || p.kind === 'leak' ? 'на стол возврата' : `лента ${B[laneOf(p.to)]?.mark ?? '?'} или обратно на ролики`} · F — потрясти`];
  }

  // -------------------------------------------------------------- each frame
  const loose = (id) => { const s = carry.seenAt(id); return s && F().toLocal(s); };
  /** A new word of the core: every parcel has its slot. */
  function take(l) {
    const ids = new Set(l.parcels.map((p) => p.id));
    for (const o of slots) if (o.id != null && !ids.has(o.id)) { o.id = null; o.d = null; o.mesh.visible = false; o.key = ''; o.at = ''; o.open = null; }
    for (const p of l.parcels) {
      let o = slots.find((x) => x.id === p.id);
      const fresh = !o;
      if (!o) { o = slots.find((x) => x.id == null); if (!o) continue; o.id = p.id; o.at = ''; }
      // A torn label is read once in the hands: the inner one stays out.
      if (p.at === 'hands' && p.kind === 'torn') { o.open = p.id; o.to = p.to; }
      p.open = o.open === p.id;
      if (p.open && !p.to) p.to = o.to;
      const dt = g.t - o.t0, moved = o.at !== p.at;
      o.v = !moved && dt > 0.02 ? clamp((p.s - o.s0) / dt, 0, 3) : p.at === 'in' ? l.speed : p.at === 'turn' ? 2 : p.v;
      if (moved && !fresh) {
        const here = F().toSys([o.p.x, 1, o.p.z]);
        if (o.at === 'turn') R.sfx('box_down', {gain: 0.3, at: here, heavy: p.heavy});
      }
      const jumped = fresh || (moved && ['hands', 'back', 'table'].some((x) => x === o.at || x === p.at));
      // From the hands it goes on from where they set it down or let it go.
      const from = !moved || o.at !== 'hands' ? null : st.laid?.id === p.id ? st.laid.p : loose(o.d?.thing);
      o.at = p.at; o.s0 = p.s; o.t0 = g.t; o.d = p; o.size = sizeOf(p);
      if (from && p.at !== 'back' && p.at !== 'hands') { o.p.set(from[0], p.at === 'table' ? T[1] + 0.005 : Math.max(TOP, from[1]), from[2]); if (p.at === 'table') { o.p.x = clamp(o.p.x, T[0] - 1.0, T[0] + 1.0); o.p.z = clamp(o.p.z, T[2] - 0.3, T[2] + 0.3); } st.laid = null; } else if (jumped) { if (p.at === 'table') { const i = slots.filter((x) => x.id != null && x.at === 'table' && x !== o).length; o.p.set(T[0] + 0.75 - (i % 3) * 0.62, T[1] + 0.005, T[2] + 0.02); } else whereIs(p, p.s, o.p); }
      const key = [p.id, p.to, p.back, p.open, o.size].join('|');
      if (key !== o.key) { o.key = key; drawLabel(o, p); o.mesh.geometry = labelGeo(o.size); }
    }
    current(l);
    const last = l.last;
    if (last && last.t !== st.lastT) {
      if (st.lastT >= 0) {
        const p = l.parcels.find((x) => x.id === last.parcel), k = p && K.includes(p.at) ? p.at : null;
        if (k) st.lamp[k] = last.ok ? 1.6 : -4;
        const where = F().toSys(k ? at(k, d.reader, 0, 2) : SC);
        if (k || !last.ok) R.sfx(last.ok ? 'lane_right' : 'lane_wrong', {gain: last.ok ? 0.5 : 0.8, at: where});
      }
      st.lastT = last.t;
    } else if (!last) st.lastT = 0;
  }

  function news() { if (R.st === st.snap || !R.st.shift?.line) return; st.snap = R.st; st.newsT = g.t; st.l = R.st.shift.line; take(st.l); }
  /** Any other thing on a running belt: drawn by the hands' store at the core's word, carried on between. */
  function ride() {
    const k = Math.min(0.5, g.t - st.newsT);
    for (const r of st.l.rides ?? []) {
      const e = R.hands?.store?.get(r.thing);
      if (!e || e.where !== 'world' || e.fly || e.settle) continue;
      const v = F().dirToSys(r.v);
      e.group.position.x += v[0] * k; e.group.position.y += v[1] * k; e.group.position.z += v[2] * k;
    }
  }
  /** Whoever stands on a running belt rides with it. */
  function carryBody(l, dt) {
    const b = g.body, f = F();
    if (l.halt || g.seated || g.pose || g.anim || g.frame !== f || !b.grounded || b.pos[1] < 0.8 || b.pos[1] > 1.0) return;
    const [x, , z] = b.pos, on = (k, q, s) => q > -0.1 && q < B[k].len + 0.1 && Math.abs(s) < 0.72;
    if (Math.abs(x - gx) < 1.5 && z < gz + 1.62 && z > gz - 1.62) { b.pos[2] -= 1.6 * dt; return; }
    for (const k of ['in', ...K]) {
      const c = B[k], q = (x - c.from[0]) * c.dir[0] + (z - c.from[2]) * c.dir[2], s = (x - c.from[0]) * c.dir[2] - (z - c.from[2]) * c.dir[0];
      if (!on(k, q, s)) continue;
      const v = (k === 'in' ? l.speed : d.out_speed) * dt;
      b.pos[0] += c.dir[0] * v; b.pos[2] += c.dir[2] * v;
      return;
    }
  }
  function step(dt) {
    const l = R.st.shift?.line;
    if (!l) return;
    st.l = l;
    if (isPrize() !== st.prize) { st.prize = !st.prize; st.prizeT = g.t; }
    carryBody(l, dt);
    const D = dist(F().toSys(d.console), R.game.eyeWorld());
    live = D < 60; group.visible = D < 170;
    if (live) news();
    focus = null;
    if (!g.seated && !g.anim && !g.pose) { focus = R.gaze(targets(l)); if (!focus && live && held()) focus = under(); }
    if (!live) return;
    if (st.stage === 'work' && l.stage === 'done') { R.sfx('shift_over', {gain: 0.8, at: F().toSys(SC)}); R.toast('Норма сделана', 'расчёт: доска нарядов в проходной', 6); }
    st.stage = l.stage;
    if (l.halt !== st.halt) { if (l.halt) R.sfx('trip', {gain: 0.7, at: F().toSys([gx, 1.6, sz])}); else if (st.halt) R.sfx('line_start', {gain: 0.6, at: F().toSys([gx, 1, sz])}); st.halt = l.halt; }
    redraw(l);
    // The scanner reads: a beep and a flash once for each.
    for (const p of l.parcels) {
      if (!p.scanned) st.beeped.delete(p.id);
      else if (p.at === 'in' && !st.beeped.has(p.id)) { st.beeped.add(p.id); if (p.s < d.scan + 1.5) { st.flash = 0.35; R.sfx('scanned', {gain: 0.45, bad: p.kind === 'torn', at: F().toSys([gx, 1.6, sz])}); } }
    }
    if (st.beeped.size > 200) st.beeped = new Set(l.parcels.map((p) => p.id));
    // A leaking one drips where it stands, and from the hands that carry it.
    for (const o of slots) if (o.id != null && o.d?.kind === 'leak' && o.at !== 'back') {
      o.wet -= dt;
      if (o.at === 'hands') {
        const h = R.hands?.held?.();
        if (o.wet > 0 || !h || h.id !== o.d.thing) continue;
        o.wet = 0.24; h.group.getWorldPosition(v3).multiplyScalar(1 / (R.hands.rig?.k ?? 1));
        const c = R.game.camera().eye;
        R.dust?.emit?.({p: [c[0] + v3.x, c[1] + v3.y, c[2] + v3.z], v: F().dirToSys([0, -0.4, 0]), n: 2, spread: 0.1, size: 0.05, life: 0.8, kind: 'water', jitter: 0.12});
        if (Math.random() < 0.3) R.sfx('drip', {gain: 0.16});
        continue;
      }
      if (o.wet <= 0) { o.wet = 0.16; const h = SIZES[o.size]; R.dust?.emit?.({p: F().toSys([o.p.x - h[0] / 2 - 0.01, o.p.y + 0.06, o.p.z + h[2] * 0.3]), v: F().dirToSys([-0.25, -0.2, 0]), n: 3, spread: 0.12, size: 0.05, life: 0.7, kind: 'water', jitter: 0.04}); if (Math.random() < 0.3) R.sfx('drip', {gain: 0.22, at: F().toSys([o.p.x, o.p.y, o.p.z])}); }
    }
  }

  function animate(dt) {
    if (!group.visible || !st.l) return;
    // The line on the floor leads to the post, and with the norm done back to the board.
    way.run(st.l.stage === 'taken' ? 1 : st.l.stage === 'done' ? -1 : 0); way.tick(dt);
    if (!live) return;
    const l = st.l, ago = (o) => Math.min(0.5, g.t - o.t0);
    if (!l.halt) rubber.offset.y -= dt * d.out_speed / 1.24;
    ride();
    for (const k of [...K, 'start']) {
      const c = caps[k];
      c.down = Math.max(0, c.down - dt * 5);
      c.o.position.copy(c.base).addScaledVector(c.n, -Math.sin(Math.min(1, c.down) * Math.PI) * 0.022);
      const on = k === 'start' ? l.stage === 'free' || l.stage === 'taken' : l.stage === 'work' && !!st.now;
      const hot = focus && (k === 'start' ? focus.kind === 'start' : focus.kind === 'send' && focus.k === k);
      c.mat.emissiveIntensity = ease(c.mat.emissiveIntensity, on ? (hot ? 0.95 : 0.5) : 0.04, dt, 12);
    }
    // Parcels: the core's word 5 times a second, carried on between.
    const n = [0, 0, 0];
    let wet = 0;
    let turning = null;
    for (const o of slots) {
      const p = o.d, show = o.id != null && p && o.at !== 'hands' && o.at !== 'back';
      o.mesh.visible = !!show;
      if (!show) continue;
      if (o.at !== 'table') {
        const s1 = o.s0 + o.v * ago(o);
        whereIs(p, o.at === 'in' ? Math.min(s1, d.stop) : s1, v3);
        o.p.lerp(v3, o.p.distanceTo(v3) > 3 ? 1 : 1 - Math.exp(-dt * 16));
      }
      if (o.at === 'turn') turning = o;
      const i = n[o.size]++, bx = boxes[o.size];
      m4.makeTranslation(o.p.x, o.p.y, o.p.z);
      bx.body.setMatrixAt(i, m4); bx.band.setMatrixAt(i, m4); bx.band.setColorAt(i, col.set(p.color ?? '#9aa2aa'));
      o.mesh.position.copy(o.p);
      if (p.kind === 'leak') {
        // The pool comes where it stands: under the light, on the table.
        const h = SIZES[o.size], still = o.at === 'table' || (o.at === 'in' && o.s0 >= d.stop - 0.05);
        o.pool = clamp(o.pool + (still ? dt / 5 : -dt * 3));
        const k = 0.52 + 0.48 * Math.sqrt(o.pool), deep = o.at === 'table' ? Math.min(k, (0.6 - Math.abs(o.p.z - T[2])) / (0.86 * h[2])) : k;
        water.runs.setMatrixAt(wet, m4.makeScale(h[0], h[1], h[2]).setPosition(o.p.x, o.p.y, o.p.z));
        water.pool.setMatrixAt(wet++, m4.makeScale(h[0] * k, 1, h[2] * deep).setPosition(o.p.x, o.p.y + 0.007, o.p.z));
      } else o.pool = 0;
    }
    for (const m of [water.runs, water.pool]) { m.count = wet; m.visible = wet > 0; if (wet) m.instanceMatrix.needsUpdate = true; }
    boxes.forEach((b, i) => { b.body.count = b.band.count = n[i]; b.body.instanceMatrix.needsUpdate = b.band.instanceMatrix.needsUpdate = b.band.instanceColor.needsUpdate = true; });
    // The arm waits on the side it will push from, comes down behind the parcel and goes with it.
    const first = turning?.d ?? l.parcels.filter((p) => p.at === 'in' && p.dest).sort((a, b) => b.s - a.s)[0];
    const side = first?.dest === 'a' ? 1 : first?.dest === 'c' ? -1 : 0;
    let to = side ? side * 1.32 : st.armX > 0 ? 1.32 : -1.32, down = false;
    if (turning && side) {
      const s1 = turning.s0 + turning.v * ago(turning);
      down = s1 > TURN_IN * 0.72;
      if (s1 > TURN_IN) to = turning.p.x - gx + side * (SIZES[turning.size][0] / 2 + 0.07);
    }
    if (down && !st.down) R.sfx('pusher', {gain: 0.5, at: F().toSys([gx + st.armX, 1.5, gz])});
    st.down = down;
    if (st.lift > 0.8 || Math.sign(to) === Math.sign(st.armX) || down) st.armX = ease(st.armX, to, dt, down ? 30 : 9);
    st.lift = ease(st.lift, down ? 0 : 1, dt, down ? 16 : 11);
    arm.position.x = gx + st.armX; paddle.position.y = -1.16 + st.lift * 0.95;
    // The scanner, the lights.
    st.flash = Math.max(0, st.flash - dt);
    const green = st.flash > 0 && !l.halt;
    curtain.position.y = 1.0 + (Math.sin(g.t * 5.2) * 0.5 + 0.5) * 1.06;
    curtain.material.color.set(green ? 0x5fe08a : 0xff4a3a); veil.material.color.copy(curtain.material.color); veil.material.opacity = green ? 0.26 : l.halt ? 0.2 : 0.07;
    let wait = false;
    for (const p of l.parcels) if (p.at === 'in' && !p.dest && p.s > d.stop - 0.3) wait = true;
    const blink = Math.sin(g.t * 14) > 0;
    col.set(wait ? 0xff4130 : 0x3a2422); lamps.setColorAt(0, col); lamps.setColorAt(2, col);
    col.set(wait ? 0x20352a : 0x46d977); lamps.setColorAt(1, col); lamps.setColorAt(3, col);
    K.forEach((k, i) => {
      const v = st.lamp[k]; st.lamp[k] = v > 0 ? Math.max(0, v - dt) : Math.min(0, v + dt);
      lamps.setColorAt(4 + i, col.set(l.halt ? (blink ? 0xff4130 : 0x50201b) : v > 0 ? 0x46d977 : v < 0 ? (blink ? 0xff4130 : 0x50201b) : LANES[LANE[i]].dim));
    });
    lamps.instanceColor.needsUpdate = true;
  }
  drawScreen({stage: 'free', norm: d.norm, parcels: [], ok: 0, bad: 0, due: 0});

  return {
    step, animate, press, prompt, group, held, laneOf,
    /** The rollers and belts by the post. */
    voices(T, ear) {
      if (!live || !st.l) return;
      const e = F().toLocal(ear.eye), z = clamp(e[2], -31, -10), at = F().toSys([gx, 0.8, z]);
      T.line_run = {gain: (st.l.halt ? 0.03 : 0.17) * ear.fall(dist(at, ear.eye), 2.4, 46), pos: ear.toEar(at), speed: st.l.halt ? 0.2 : st.l.speed};
    },
    get focus() { return focus; },
    get now() { return st.now; },
    /** For the bots: the system point of a button, of a parcel, of a belt or of the table. */
    point(what, id) {
      if (what === 'table') return F().toSys([T[0] + 0.4, T[1], T[2]]);
      if (what === 'belt') return F().toSys(at(id, 1.6, 0, TOP));
      if (what === 'parcel') { const o = slots.find((x) => x.id === id); return F().toSys(o ? [o.p.x, o.p.y + 0.22, o.p.z] : [0, 0, 0]); }
      return F().toSys(caps[what].at);
    },
  };
}
const LANE = K;
