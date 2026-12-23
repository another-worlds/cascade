// Deep repair in the hands: every broken part of a vehicle has a service box
// on it. Its screen says what is wrong and shows the two readings, two sockets
// take the probe of the tester, a lever cuts the power, the cover falls down
// as a tray, inside sit three units: one of them is burnt, torn or dead, and
// looks so. A table on the inside of the cover says which readings mean which
// unit. The bad one comes out, a new one goes in, the cover shuts, the power
// comes back, a test tells the truth; the screen says the next move all the
// way, and the place of it blinks. The player goes down on one knee
// before the box and gets up with a step. Beside the deep way: a wrap of
// tape (twenty seconds, 40 %) and, in a workshop, a whole new unit.
// What is broken and what the readings are is in the core
// (crates/cascade-core/src/mvp/region/forge/repair.rs, `R.st.forge.repairs`).
import * as THREE from 'three';
import {dist, qYawPitch} from '../../game/math.mjs';
import {eyeOf} from '../../body.mjs';
import {Kit, P, solid, lit, plate, once, low, FONT} from './kit.mjs';
import {W, H, DEEP, SEAT, BOLTS, SOCK, LEVER, SCREEN, KEYS, bodyGeo, coverGeo, leverGeo, boltGeo, keyGeo, probeGeo, bandGeo, unitGeo} from './box.mjs';

const PI = Math.PI, FALL = 1.92;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);
const unitOf = (id, bad) => once(`fr:unit:${id}:${bad ? 1 : 0}`, () => unitGeo(id, bad));
const text = (c, s, x, y, px, col, {w = 700, max = 1e9, align = 'left'} = {}) => {
  c.font = `${w} ${px}px ${FONT}`;
  while (c.measureText(s).width > max && px > 18) { px -= 2; c.font = `${w} ${px}px ${FONT}`; }
  c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
};

export function createRepair(R) {
  const {g} = R, data = R.data.forge;
  const boxes = new Map(); // id → the box
  const lamp = new THREE.PointLight(0xfff0d8, 0, 1.5, 2);
  let look = null, act = null, cur = null;
  const list = () => R.st.forge?.repairs ?? [];
  const now = () => (R.st.forge?.t ?? 0) + Math.max(0, g.t - R.stT);
  const caseOf = (id) => list().find((r) => r.id === id) ?? null;
  const UP = new THREE.Vector3(0, 1, 0);

  /** The box of a broken part, on the vehicle's own group. */
  function make(r) {
    const car = R.vehicles?.byId?.(r.car), p = car?.m?.parts?.[r.part], m = data.machines[r.machine];
    if (!p || !car.m.group || !m) return null;
    const root = new THREE.Group();
    root.name = `forge-box-${r.id}`;
    root.userData.noCast = true;
    // Out from the part along its normal, the face leaning back to the eyes.
    const n = new THREE.Vector3(...p.normal), flat = new THREE.Vector3(n.x, 0, n.z);
    if (flat.lengthSq() < 0.01) flat.set(-1, 0, 0);
    flat.normalize();
    root.position.set(p.center[0] + flat.x * 0.07, p.center[1] + (r.machine === 'wheel' ? 0.12 : 0.02), p.center[2] + flat.z * 0.07);
    root.quaternion.setFromAxisAngle(UP, Math.atan2(flat.x, flat.z));
    const lean = new THREE.Group();
    lean.rotation.x = -0.3;
    root.add(lean);
    const add = (geo) => { const x = new THREE.Mesh(geo, solid()); lean.add(x); return x; };
    const b = {id: r.id, r, m, car: r.car, part: r.part, root, lean, open: r.open ? 1 : 0, lever: r.live ? 1 : 0, units: new Map(), done: null, spark: 1, probe: null, press: null, d: 99};
    b.body = add(once('fr:body', bodyGeo));
    b.cover = add(once('fr:cover', coverGeo)); b.cover.position.set(0, -H - 0.006, DEEP + 0.001);
    b.lv = add(once('fr:lever', leverGeo)); b.lv.position.set(...LEVER);
    b.keys = {
      test: add(once('fr:k1', () => keyGeo('ПРОВЕРКА', '#1f5f3c', '#eafff2'))),
      patch: add(once('fr:k2', () => keyGeo('СКРУТКА', '#7a5d10', '#fff4d6'))),
      swap: add(once('fr:k3', () => keyGeo('НОВЫЙ УЗЕЛ', '#1d4f7c', '#e8f4ff'))),
    };
    for (const k of Object.keys(KEYS)) b.keys[k].position.set(...KEYS[k]);
    b.bolts = BOLTS.map(([x, y]) => { const q = add(once('fr:bolt', boltGeo)); q.position.set(x, y, 0.07); return {m: q, k: 1, x, y}; });
    b.tape = add(once('fr:tape', bandGeo)); b.tape.visible = false;
    b.wand = add(once('fr:probe', probeGeo)); b.wand.visible = false;
    b.led = [0, 1].map((i) => {
      const q = add(once(`fr:led${i}`, () => { const k = new Kit(); k.z([[0, 0], [0.008, 0], [0.008, 0.005], [0, 0.005]], i ? {c: 0xff5a48, r: 0.4, g: 2.6} : P.on, 0); return k.merge(); }));
      q.position.set(LEVER[0], 0.075, 0.05);
      return q;
    });
    b.screen = plate(SCREEN.w, SCREEN.h, 1240, 450);
    b.screen.mesh.position.set(...SCREEN.p); b.screen.mesh.rotation.x = SCREEN.tilt;
    lean.add(b.screen.mesh);
    // The table of causes, on the inside of the cover: read when it lies open.
    b.table = plate(0.5, 0.235, 1000, 470);
    b.table.mesh.position.set(0, 0.165, -0.0058); b.table.mesh.rotation.x = PI; b.table.mesh.material.color.setScalar(0.74);
    b.cover.add(b.table.mesh);
    b.table.draw('', (c, w, h) => drawTable(c, w, h, m));
    b.ring = add(once('fr:hint', () => { const k = new Kit(); k.z([[0.034, 0], [0.04, 0], [0.04, 0.003], [0.034, 0.003], [0.034, 0]], P.cyan, 0); return k.merge(); })); b.ring.visible = false;
    m.units.forEach((u, i) => {
      const mesh = add(unitOf(u.id, r.cause === u.id && r.units[u.id] !== 'new'));
      b.units.set(u.id, {u, i, mesh, at: [...SEAT[i]], show: 0, turn: 0, flat: 0, bad: null});
      mesh.position.set(...SEAT[i]);
    });
    car.m.group.add(root);
    boxes.set(r.id, b);
    return b;
  }
  function drop(b) {
    if (lamp.parent === b.lean) lamp.removeFromParent();
    b.root.removeFromParent();
    for (const s of [b.screen.mesh, b.table.mesh]) { s.material.map.dispose(); s.material.dispose(); s.geometry.dispose(); }
    boxes.delete(b.id);
    if (cur === b) cur = null;
  }

  const M = new THREE.Matrix4(), V3 = new THREE.Vector3();
  /** A point of the box in the system frame. */
  function toSys(b, p) {
    const c = R.vehicles?.byId?.(b.car);
    if (!c) return null;
    b.root.updateMatrix(); b.lean.updateMatrix();
    V3.set(...p).applyMatrix4(M.multiplyMatrices(b.root.matrix, b.lean.matrix));
    return R.vehicles.toSys(c, [V3.x, V3.y, V3.z]);
  }

  // ------------------------------------------------------------ what the dot is on
  const need = (r) => Math.max(0, ...data.machines[r.machine].units.map((u) => u.bolts));
  const leverPoint = (r) => [LEVER[0], LEVER[1] + (r?.live ?? true ? 0.05 : -0.05), LEVER[2] + 0.04];
  const TRAY = [0, -H - 0.04, DEEP + 0.2];
  function candidates(b, r) {
    const c = [], at = (p, rad, x) => { const s = toSys(b, p); if (s) c.push({p: s, r: rad, reach: 2.9, b, at: p, ...x}); };
    if (!r.seen) { at([0, 0.08, 0.1], 0.3, {what: 'see'}); return c; }
    if (r.patch || r.test) { at([0, 0.08, 0.1], 0.32, {what: 'wait'}); return c; }
    at(SOCK.a, 0.035, {what: 'probe', which: 'a'}); at(SOCK.b, 0.035, {what: 'probe', which: 'b'});
    at(leverPoint(r), 0.05, {what: 'lever'});
    if (!r.open) {
      at([0, 0, DEEP + 0.02], 0.13, {what: 'cover', bias: 0.06});
      at(KEYS.test, 0.05, {what: 'test'});
      if (!r.patched && r.health < data.repair.patch_to) at(KEYS.patch, 0.05, {what: 'patch'});
      if (r.shop) at(KEYS.swap, 0.05, {what: 'swap'});
      return c;
    }
    const nb = need(r);
    let out = false;
    for (const u of b.units.values()) {
      const gone = r.units[u.u.id] === 'out';
      out ||= gone;
      if (!gone && u.u.bolts > r.bolts) {
        for (let i = r.bolts; i < nb; i++) at([BOLTS[i][0], BOLTS[i][1], 0.078], 0.02, {what: 'bolt', i, bias: -0.1});
        at(SEAT[u.i], 0.05, {what: 'held', unit: u.u.id});
      } else at(SEAT[u.i], 0.055, {what: gone ? 'put' : 'pull', unit: u.u.id});
    }
    if (!out) at(TRAY, 0.12, {what: 'close', bias: 0.05});
    return c;
  }

  /** The next move at a box in at most eight words; `at` is the place that blinks. */
  function nextOf(b, r) {
    const m = b.m, n = Object.values(r.units).filter((x) => x === 'new').length, fresh = n > (r.passed === false ? b.tried ?? 0 : 0), out = m.units.find((u) => r.units[u.id] === 'out');
    if (!r.seen) return {say: 'Осмотрите узел: клавиша E'};
    if (r.test) return {say: 'Идёт проверка: три секунды'};
    if (r.patch) return {say: `Скрутка схватывается: ещё ${Math.max(0, Math.ceil(r.patch - now()))} с`};
    if (r.open) {
      if (out) return {say: b.units.get(out.id).bad === false ? 'Узел целый: верните его на место' : `Поставьте новый: ${low(out.name)}`};
      return {say: fresh ? 'Закройте крышку' : 'Сверьте приборы с таблицей на крышке'};
    }
    if (fresh) return r.live ? {say: 'Нажмите кнопку «Проверка»', at: 'test'} : {say: 'Верните питание рычагом справа', at: 'lever'};
    const miss = r.a == null ? 'a' : r.b == null ? 'b' : null;
    if (miss) return r.live ? {say: `Вставьте щуп в гнездо ${miss === 'a' ? 'А' : 'Б'} слева`, at: miss} : {say: 'Верните питание: без него приборы молчат', at: 'lever'};
    return r.live ? {say: 'Снимите питание рычагом справа', at: 'lever'} : {say: 'Откройте крышку за ручку', at: 'cover'};
  }

  // ------------------------------------------------------------ on one knee
  // The eyes go down to the box and stay there while the hands work; a step
  // brings them back to where the feet stand.
  let knee = null; // {b, pose, from, to, k, s, turn, tip, head, out}
  const wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
  function kneel(b, aim) {
    if (knee || g.pose || g.anim || g.seated) return false;
    const F = g.frame, from = eyeOf(g.body), at = toSys(b, [0, 0.2, 0.92]), look1 = toSys(b, aim ?? [0, 0.13, 0.06]);
    if (!at || !look1) return false;
    const to = F.toLocal(at), a = F.toLocal(look1);
    to[1] = clamp(to[1], g.body.pos[1] + 0.86, from[1]);
    if (dist(from, to) > 2.7) return false;
    const yaw = Math.atan2(to[0] - a[0], to[2] - a[2]), tip = Math.atan2(a[1] - to[1], Math.hypot(a[0] - to[0], a[2] - to[2]));
    g.body.vel = [0, 0, 0];
    g.head = {yaw: 0, pitch: g.body.pitch};
    g.pose = {kind: 'kneel', eye: from.slice(), q: qYawPitch(g.body.yaw, 0), limits: {yaw: 1.35, up: 0.95, down: 1.3}};
    knee = {b, pose: g.pose, from, to, k: 0, s: 0.45 + 0.2 * dist(from, to), yaw: g.body.yaw, turn: wrap(yaw - g.body.yaw), tip: tip - g.body.pitch, out: false};
    R.sfx('rustle', {gain: 0.35});
    return true;
  }
  function rise() {
    if (!knee || knee.out) return;
    act = null;
    Object.assign(knee, {out: true, from: knee.pose.eye.slice(), to: eyeOf(g.body), k: 0, s: 0.5, turn: 0, tip: 0});
    R.sfx('rustle', {gain: 0.3});
  }
  function kneeStep(dt) {
    if (!knee) return;
    const p = knee.pose;
    if (g.pose !== p) { knee = null; return; }
    if (knee.k < 1) {
      const e0 = ease(knee.k); knee.k = Math.min(1, knee.k + dt / knee.s);
      const e = ease(knee.k);
      for (let i = 0; i < 3; i++) p.eye[i] = lerp(knee.from[i], knee.to[i], e);
      knee.yaw += knee.turn * (e - e0); p.q = qYawPitch(knee.yaw, 0);
      g.head.pitch = clamp(g.head.pitch + knee.tip * (e - e0), -1.4, 1.3);
      if (knee.k < 1) return;
      if (knee.out) {
        g.body.yaw = knee.yaw + g.head.yaw; g.body.pitch = clamp(g.head.pitch, -1.4, 1.4);
        g.head = {yaw: 0, pitch: 0}; g.pose = null; knee = null;
        R.sfx('step', {surface: 'dust', gain: 0.3, k: 0.4});
      }
    } else if (!boxes.has(knee.b.id)) rise();
  }

  const go = (b, kind, extra = {}) => R.act(kind, {id: b.id, ...extra}, toSys(b, [0, 0, 0.1]), 3.2);
  /** Work of the hands: E held for `s` seconds, then `run`. */
  const begin = (b, s, run) => { act = {what: look.what, i: look.i, unit: look.unit, which: look.which, b, s, run, t: 0}; g.toast = null; return true; };

  function press(code) {
    if (knee && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC'].includes(code)) { rise(); return true; }
    if (knee && (knee.out || knee.k < 1)) return true;
    if (code === 'KeyE' && knee && !look) { rise(); return true; }
    if (code !== 'KeyE' || !look) return false;
    const {b, what} = look, r = caseOf(b.id), at = look.p, T = data.repair;
    if (!r) return true;
    // Down to it first: the hands begin when the eyes are there.
    if (!knee && what !== 'see' && kneel(b, look.at)) { knee.go = true; return true; }
    switch (what) {
      case 'see': {
        const v = go(b, 'forge_repair_look');
        if (v.ok) { R.sfx('forgeCheck', {gain: 0.4, at}); R.toast(v.symptom, 'два прибора скажут, почему', 5); kneel(b); }
        return true;
      }
      case 'probe': {
        const which = look.which;
        return begin(b, T.touch_s, () => {
          const v = go(b, 'forge_repair_measure', {at: which});
          if (!v.ok) return;
          R.sfx('forgeProbe', {gain: 0.5, at, bad: v.value !== v.norm});
          if (!v.live) R.toast('Прибор молчит', 'питание снято', 2.5);
        });
      }
      case 'lever': return begin(b, T.power_s, () => { const v = go(b, 'forge_repair_power', {on: !r.live}); if (v.ok) { R.sfx('forgeSeat', {gain: 0.8, at}); if (v.on) R.sfx('forgeCheck', {gain: 0.25, at}); } });
      case 'cover':
        // The hand meets the voltage first: a spark and a word, no more.
        if (r.live) { go(b, 'forge_repair_open', {open: true}); R.sfx('forgeSpark', {gain: 0.6, at}); sparks(b, 6); return true; }
        return begin(b, T.open_s, () => { const v = go(b, 'forge_repair_open', {open: true}); if (v.ok) R.sfx('forgeLatch', {gain: 0.8, at}); });
      case 'close': return begin(b, T.open_s * 0.8, () => { const v = go(b, 'forge_repair_open', {open: false}); if (v.ok) R.sfx('forgeLatch', {gain: 0.8, at}); });
      case 'bolt': return begin(b, T.bolt_s, () => { const v = go(b, 'forge_repair_bolt'); if (v.ok) R.sfx('forgeClutch', {gain: 0.6, at}); });
      case 'held': R.toast('Держат болты', `отдайте ещё ${need(r) - r.bolts}`, 2); return true;
      case 'pull': {
        const u = b.units.get(look.unit);
        return begin(b, u.u.s, () => {
          const v = go(b, 'forge_repair_pull', {unit: u.u.id});
          if (!v.ok) return;
          u.bad = v.bad; u.show = 1; u.mesh.geometry = unitOf(u.u.id, v.bad);
          R.sfx('forgeTake', {gain: 0.8, at});
          R.toast(v.bad ? `${v.name}: вот причина` : `${v.name}: целый`, v.bad ? 'поставьте новый' : 'верните на место', 3.5);
        });
      }
      case 'put': {
        const u = b.units.get(look.unit), how = u.bad === false ? 'old' : 'new';
        return begin(b, u.u.s * 0.7, () => {
          const v = go(b, 'forge_repair_put', {unit: u.u.id, how});
          if (!v.ok) return;
          u.mesh.geometry = unitOf(u.u.id, false); u.bad = null;
          if (v.new) {
            u.at = [0.2, -H - 0.02, DEEP + 0.32];
            if (v.paid) R.toast(`${u.u.name}: ${v.paid} кр`, 'со склада мастерской', 3); else R.toast(u.u.name, v.from === 'own' ? 'ваша деталь' : 'из ремкомплекта машины', 3);
          }
          R.sfx('forgeSeat', {gain: 0.7, at});
        });
      }
      case 'test': { const v = go(b, 'forge_repair_test'); b.press = {k: 'test', t: g.t}; if (v.ok) R.sfx('forgeStart', {gain: 0.45, at}); return true; }
      case 'patch': { const v = go(b, 'forge_repair_patch'); b.press = {k: 'patch', t: g.t}; if (v.ok) R.sfx('forgeServo', {gain: 0.5, at}); return true; }
      case 'swap': return begin(b, 1.2, () => { const v = go(b, 'forge_repair_swap'); b.press = {k: 'swap', t: g.t}; if (v.ok) { R.sfx('forgeSeat', {gain: 0.9, at}); R.toast('Стоит новый узел', `${v.paid} кр`, 4); } });
      default: return true;
    }
  }

  function prompt() {
    if (!look) return knee && knee.k === 1 && !knee.out ? ['Шаг или E — встать', ''] : null;
    const {b, what} = look, r = caseOf(b.id), m = b.m;
    if (!r) return null;
    const bar = act && act.b === b ? R.squares(clamp(act.t / act.s)) : null, name = (id) => low(b.units.get(id).u.name);
    switch (what) {
      case 'see': return [`E — осмотреть: ${low(m.name)}`, `исправность ${r.health} %`];
      case 'wait': return r.test ? ['Идёт проверка', R.squares(clamp(1 - (r.test - now()) / data.repair.test_s))] : ['Скрутка схватывается', `ещё ${Math.max(0, Math.ceil(r.patch - now()))} с`];
      case 'probe': { const q = m[look.which]; return [`Держите E — щуп в гнездо ${look.which === 'a' ? 'А' : 'Б'}`, bar ?? `${low(q.name)}, норма ${q.norm} ${q.unit}`]; }
      case 'lever': return [r.live ? 'Держите E — снять питание' : 'Держите E — вернуть питание', bar ?? (!r.live && r.open ? 'сначала закройте крышку' : '')];
      case 'cover': return r.live ? ['Крышка под напряжением', 'сначала снимите питание рычагом'] : ['Держите E — открыть крышку', bar ?? ''];
      case 'close': return ['Держите E — закрыть крышку', bar ?? ''];
      case 'bolt': return [`Держите E — болт ${r.bolts + 1} из ${need(r)}`, bar ?? ''];
      case 'held': return [b.units.get(look.unit).u.name, `держат болты: ${need(r) - r.bolts}`];
      case 'pull': return [`Держите E — вынуть: ${name(look.unit)}`, bar ?? (r.units[look.unit] === 'new' ? 'этот уже новый' : '')];
      case 'put': {
        const u = b.units.get(look.unit);
        if (u.bad === false) return [`Держите E — вернуть: ${name(look.unit)}`, bar ?? 'он целый'];
        return [`Держите E — новый: ${name(look.unit)}`, bar ?? (r.shop ? `${u.u.price} кр со склада` : r.kit > 0 ? `в ремкомплекте ещё ${r.kit}` : 'нужна деталь: ремкомплект пуст')];
      }
      case 'test': return r.live ? ['E — проверка, три секунды', ''] : ['Сначала верните питание', 'рычаг справа'];
      case 'patch': return ['E — скрутка: 20 секунд, держит 40 %', 'до мастерской доедет'];
      case 'swap': return [`Держите E — новый узел целиком, ${m.swap} кр`, bar ?? 'быстро и дорого'];
      default: return null;
    }
  }

  // ------------------------------------------------------------ each step
  function sparks(b, n = 3) {
    const p = toSys(b, [0.1 - Math.random() * 0.2, 0.05, 0.12]), o = toSys(b, [0, 0.4, 0.9]), z = toSys(b, [0, 0, 0]);
    if (p && R.dust?.emit) R.dust.emit({p, v: [0, 1, 2].map((i) => (o[i] - z[i]) * 1.6), n, spread: 1.1, size: 0.02, life: 0.5, kind: 'spark'});
  }
  function drawScreen(b, r, t) {
    const m = b.m, d = b.done;
    const phase = d ? 'done' : !r.seen ? 'new' : r.test ? `t${Math.floor((r.test - t) * 6)}` : r.patch ? `p${Math.ceil(r.patch - t)}` : `${r.live}|${r.open}|${r.a}|${r.b}|${r.passed}|${b.tried ?? 0}|${[...b.units.values()].map((u) => u.bad)}|${r.health}|${JSON.stringify(r.units)}|${r.patched}`;
    b.screen.draw(phase, (c, w, h) => {
      c.fillStyle = '#071218'; c.fillRect(0, 0, w, h);
      const ok = !!d, bad = !d && r.passed === false && !r.test;
      c.fillStyle = ok ? '#0f3a26' : bad ? '#46201b' : '#10303c'; c.fillRect(0, 0, w, 158);
      text(c, m.name, 34, 74, 62, '#eaf6ff', {max: w - 300}); text(c, `${d ? d.health : r.health} %`, w - 34, 78, 66, ok ? '#5fe08a' : r.patched ? '#ffd08a' : '#ff8a7a', {align: 'right'});
      const line = ok ? 'приборы в норме' : !r.seen ? 'неисправность' : bad ? 'не помогло: причина в другом узле' : r.patched ? 'скрутка держит до мастерской' : low(r.symptom ?? '');
      text(c, line, 34, 136, 46, ok ? '#5fe08a' : bad ? '#ff8a7a' : '#ffd08a', {w: 600, max: w - 68});
      // The next move, the largest line of the screen.
      text(c, ok ? 'Исправно. Можно ехать' : nextOf(b, r).say, 34, 224, 60, ok ? '#5fe08a' : '#7fe0ff', {max: w - 68});
      // The two readings against their norms.
      [['a', 'А', '#f2c230'], ['b', 'Б', '#6fc3ff']].forEach(([k, tag, col], i) => {
        const x = 34 + i * 592, q = m[k], v = ok ? q.norm : r.test ? null : r[k], off = v != null && v !== q.norm;
        c.fillStyle = '#0c1c24'; c.beginPath(); c.roundRect(x, 250, 580, 184, 16); c.fill();
        c.lineWidth = 5; c.strokeStyle = v == null ? '#28505e' : off ? '#ff8a7a' : '#5fe08a'; c.stroke();
        text(c, tag, x + 26, 326, 64, col); text(c, q.name, x + 92, 322, 52, '#8fb3c2', {max: 270});
        text(c, `норма ${q.norm} ${q.unit}`, x + 26, 404, 50, '#8fb3c2', {max: 300});
        text(c, r?.test ? '· · ·' : v == null ? '—' : `${v}`, x + 552, 382, 118, v == null ? '#3f6170' : off ? '#ff8a7a' : '#5fe08a', {align: 'right', max: 230});
      });
    });
  }

  /** What the readings mean: a printed plate, three rows. */
  function drawTable(c, w, h, m) {
    c.fillStyle = '#eef2f4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#26323a'; c.fillRect(0, 0, w, 96);
    text(c, 'А', 30, 70, 62, '#f2c230'); text(c, m.a.name, 84, 66, 42, '#eaf1f5', {max: 190}); text(c, 'Б', 290, 70, 62, '#6fc3ff'); text(c, m.b.name, 344, 66, 42, '#eaf1f5', {max: 160}); text(c, 'Что менять', 530, 68, 50, '#ffffff');
    m.causes.forEach((x, i) => {
      const y = 96 + i * 124, u = m.units.find((q) => q.id === x.id);
      if (i % 2) { c.fillStyle = '#dfe6ea'; c.fillRect(0, y, w, 124); }
      text(c, `${x.a} ${m.a.unit}`, 30, y + 82, 60, '#1b2024', {max: 230}); text(c, `${x.b} ${m.b.unit}`, 290, y + 82, 60, '#1b2024', {max: 220}); text(c, u.name, 530, y + 80, 54, '#a83a10', {max: w - 556});
    });
  }

  const spring = (v, to, k, dt) => v + (to - v) * (1 - Math.exp(-dt * k));
  /** A place on the open cover: x along it, `up` from its hinge. */
  const trayAt = (b, x, up) => { const a = b.open * FALL; return [x, -H - 0.006 + Math.cos(a) * up, DEEP + Math.sin(a) * up + 0.03]; };
  function show(b, r, dt, t) {
    const doing = act && act.b === b ? act : null, k = doing ? clamp(doing.t / doing.s) : 0, on = (x) => look?.b === b && look.what === x;
    b.open = spring(b.open, !r ? 0 : doing?.what === 'cover' ? k * 0.25 : doing?.what === 'close' ? 1 - k * 0.5 : r.open ? 1 : 0, 9, dt);
    b.cover.rotation.x = b.open * FALL;
    const live = r ? r.live : true;
    b.lever = spring(b.lever, doing?.what === 'lever' ? lerp(live ? 1 : 0, live ? 0 : 1, ease(k)) : live ? 1 : 0, 24, dt);
    b.lv.rotation.x = lerp(2.25, 0.5, b.lever);
    b.lv.material = on('lever') ? lit() : solid();
    b.table.mesh.visible = b.open > 0.06;
    // The place of the next move blinks.
    const hint = r && !doing && b.d < 4 && !b.done ? nextOf(b, r).at : null, q0 = !hint ? null : SOCK[hint] ?? (hint === 'lever' ? leverPoint(r) : hint === 'test' ? KEYS.test : [0, 0.1025, DEEP + 0.034]);
    b.ring.visible = !!q0 && Math.sin(t * 6) > -0.35;
    if (q0) { const wide = hint === 'test' ? [2.75, 0.95] : hint === 'cover' ? [2.35, 0.62] : [1, 1]; b.ring.position.set(q0[0], q0[1], q0[2] + (hint === 'lever' ? 0.012 : 0.004)); b.ring.scale.set(wide[0], wide[1], 1); }
    b.cover.material = on('cover') || on('close') || on('see') ? lit() : solid();
    b.led[0].visible = !!b.done; b.led[1].visible = !!r && r.live && Math.sin(t * 7) > -0.3;
    for (const key of Object.keys(KEYS)) {
      const q = b.keys[key];
      q.visible = key === 'test' || !!r && (key === 'swap' ? r.shop : !r.patched);
      q.position.z = KEYS[key][2] - (b.press?.k === key && g.t - b.press.t < 0.18 ? 0.007 : 0);
      q.material = on(key) ? lit() : solid();
    }
    // The bolts come out and lie on the tray.
    const nb = need(r ?? b.r), out = r ? r.bolts : 0;
    b.bolts.forEach((x, i) => {
      x.m.visible = i < nb && (b.open > 0.05);
      x.k = spring(x.k, i < out ? 0 : 1, 10, dt);
      if (!x.m.visible) return;
      const spin = doing?.what === 'bolt' && doing.i === i ? k : 0, tr = trayAt(b, 0.2 + (i % 2) * 0.04, 0.09 + Math.floor(i / 2) * 0.045), e = 1 - x.k, s = ease(e);
      x.m.position.set(lerp(x.x, tr[0], s), lerp(x.y, tr[1], s) + Math.sin(e * PI) * 0.05, lerp(0.07 + spin * 0.03, tr[2], s) + Math.sin(e * PI) * 0.06);
      x.m.rotation.z = spin * 22;
      x.m.material = on('bolt') && look.i === i ? lit() : solid();
    });
    // The units: in the seat, before the eyes for a moment, on the tray.
    for (const u of b.units.values()) {
      const gone = r?.units[u.u.id] === 'out', held = u.show > 0;
      if (held) u.show = Math.max(0, u.show - dt / 1.4);
      const to = !gone ? SEAT[u.i] : held ? [SEAT[u.i][0] * 0.6, 0.02, 0.3] : trayAt(b, -0.17 + u.i * 0.15, 0.15);
      for (let i = 0; i < 3; i++) u.at[i] = spring(u.at[i], to[i], gone ? 8 : 13, dt);
      const pulled = doing?.what === 'pull' && doing.unit === u.u.id ? k : 0;
      u.turn = spring(u.turn, gone && held ? 0.35 : 0, 8, dt); u.flat = spring(u.flat, gone && !held ? 1 : 0, 7, dt);
      u.mesh.position.set(u.at[0] + (pulled ? Math.sin(t * 46) * 0.0016 : 0), u.at[1], u.at[2] + pulled * 0.034);
      u.mesh.rotation.set(-u.flat * 1.2, u.turn, 0);
      u.mesh.visible = b.open > 0.03 || gone;
      u.mesh.material = (on('pull') || on('held') || on('put')) && look.unit === u.u.id ? lit() : solid();
    }
    // The probe goes into its socket while E is held.
    if (doing?.what === 'probe') b.probe = {which: doing.which, k: Math.min(1, (b.probe?.k ?? 0) + dt * 6)}; else if (b.probe && (b.probe.k -= dt * 6) <= 0) b.probe = null;
    b.wand.visible = !!b.probe;
    if (b.probe) { const s = SOCK[b.probe.which], e = ease(clamp(b.probe.k)); b.wand.position.set(s[0] + (1 - e) * 0.05, s[1] - (1 - e) * 0.06, s[2] - 0.012 + (1 - e) * 0.16); b.wand.rotation.set(0.35, 0.25, 0); }
    // The tape goes round, turn by turn.
    const tape = r?.patch ? clamp(1 - (r.patch - t) / data.repair.patch_s) : r?.patched && !r.open ? 1 : 0;
    b.tape.visible = tape > 0.02; b.tape.scale.set(1, Math.max(0.05, tape), 1); b.tape.position.y = -0.1 * (1 - tape);
    // Trouble under power spits.
    b.spark -= dt;
    if (r && r.live && !r.patched && b.d < 14 && b.spark <= 0) { b.spark = 2.2 + Math.random() * 3.5; sparks(b, 3); if (b.d < 7) R.sfx('forgeSpark', {gain: 0.22, at: toSys(b, [0, 0, 0.1])}); }
  }

  function step(dt) {
    look = null;
    const v = R.vehicles;
    if (!v?.byId) return;
    const {eye} = R.eyeDir(), t = now(), free = !g.seated && !g.anim && (!g.pose || (!!knee && knee.k === 1 && !knee.out)) && !R.screens.focus && !v.riding;
    for (const r of list()) if (r.car !== 'ship' && !boxes.has(r.id)) make(r);
    const cands = [];
    let best = null;
    for (const b of [...boxes.values()]) {
      const p = toSys(b, [0, 0, 0.05]);
      if (!p) { drop(b); continue; }
      const r = caseOf(b.id);
      b.d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]);
      if (r) { b.r = r; b.done = null; } else b.done ??= {health: 100};
      if (b.d > 48 || (b.done && b.d > 30)) { drop(b); continue; }
      if (r && free && b.d < 3.4) cands.push(...candidates(b, r));
      if (b.d < 9 && (!best || b.d < best.d)) best = b;
      if (b.d < 18) drawScreen(b, r, t);
    }
    if (cands.length) look = R.gaze(cands);
    kneeStep(dt);
    // E held all the way down goes on as the work.
    if (knee?.go && knee.k === 1) { if (!g.keys.has('KeyE')) knee.go = false; else if (look) { knee.go = false; press('KeyE'); } }
    // The work of the hands goes on while E is held and the dot stays.
    if (act) {
      const same = look && look.b === act.b && ['what', 'i', 'unit', 'which'].every((k) => look[k] === act[k]);
      if (!g.keys.has('KeyE') || !same) act = null; else if ((act.t += dt) >= act.s) { const a = act; act = null; a.run(); }
    }
    for (const b of boxes.values()) if (b.d < 30) show(b, caseOf(b.id), dt, t);
    // One lamp for the box in the hands.
    const l = best && best.d < 4 ? best : null;
    if (l && lamp.parent !== l.lean) { l.lean.add(lamp); lamp.position.set(0, 0.32, 0.42); }
    lamp.intensity = l ? 0.55 + 0.35 * l.open : 0;
    cur = best;
  }
  function fact(f) {
    const x = f.data ?? f, b = boxes.get(x.id);
    if (!b) return;
    const at = toSys(b, [0, 0, 0.1]);
    if (f.kind === 'repair_done') {
      if (x.how !== 'patch') b.done = {how: x.how, health: x.health};
      R.sfx('forgeFine', {gain: 0.7, at});
      R.toast(x.how === 'patch' ? 'Скрутка держит' : `${b.m.name}: исправно`, x.how === 'patch' ? '40 %, до мастерской доедет' : 'приборы в норме', 5);
    } else if (f.kind === 'repair_tested' && !x.ok) {
      b.tried = Object.values(caseOf(x.id)?.units ?? {}).filter((v) => v === 'new').length;
      R.sfx('forgeProbe', {gain: 0.7, at, bad: true});
      R.toast('Не помогло', 'причина в другом узле: сверьте приборы', 4);
    }
  }

  return {
    step, press, prompt, fact, boxes,
    voices(T, ear) {
      if (act?.what === 'bolt') T.forgeDriver = {gain: 0.15, k: clamp(act.t / act.s)};
      if (cur && !cur.done && cur.d < 8 && caseOf(cur.id)?.live && !T.forgeStandHum) T.forgeStandHum = {gain: 0.05 * ear.fall(cur.d, 1, 8), pos: ear.toEar(toSys(cur, [0, 0, 0]))};
    },
    get look() { return look; }, get act() { return act; }, get knee() { return knee; }, rise,
    /** The next move at a box: {say, at?}. */
    next(id) { const b = boxes.get(id), r = caseOf(id); return b && r ? nextOf(b, r) : null; },
    /** For the bots: a point of a box in the system frame. */
    pointOf(id, what, k = 0) {
      const b = boxes.get(id), r = caseOf(id);
      if (!b) return null;
      const p = SOCK[what] ?? KEYS[what] ?? {lever: leverPoint(r), cover: [0, 0, DEEP + 0.02], close: TRAY, bolt: [BOLTS[k]?.[0], BOLTS[k]?.[1], 0.078], unit: SEAT[b.m.units.findIndex((u) => u.id === k)]}[what] ?? [0, 0.08, 0.1];
      return toSys(b, p);
    },
  };
}
