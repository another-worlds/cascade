// The backpack, opened for real (key I): the body goes down on a knee, the
// pack comes over the shoulder onto the lap and opens; the things in it are
// the same things, seen from above. The world goes on (BODY-1, WORLD-3). Its
// own small screen in the lid says litres and kilograms (BODY-3).
import * as THREE from 'three';
import {Kit, bbox, tube, solidMaterial, P} from '../things.mjs';
import {placeMove} from './moves.mjs';
import {createLay} from './lay.mjs';
import {FONT, COL} from '../../ui/panel.mjs';
import {surfaceBelow} from './ray.mjs';
import {eyeOf} from '../../body.mjs';
import {add, clamp, qmul, qrot, qYawPitch, yawPitchOf} from '../../game/math.mjs';

const W = 0.56, D = 0.40, H = 0.15, WALL = 0.018, TILT = 0.34;
/** From the eyes to the middle of its floor: down, forward. */
const DOWN = 0.56, AHEAD = 0.45, KNEEL = 1.02;
const easeIO = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const F = {c: 0x434d58, r: 0.92}, F2 = {c: 0x37404a, r: 0.92}, IN = {c: 0x707b86, r: 0.95}, IN2 = {c: 0x5e6974, r: 0.95};

function trayGeo() {
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2;
  k.add(bbox(w, 0.03, d, 0.012), F2, {p: [0, -0.012, 0]});
  k.add(bbox(W + 0.004, 0.006, D + 0.004, 0.002), IN, {p: [0, 0.002, 0]});
  for (const s of [-1, 1]) {
    k.add(bbox(WALL, H, d, 0.008), F, {p: [s * (W / 2 + WALL / 2), H / 2 - 0.004, 0]});
    k.add(bbox(w, H, WALL, 0.008), F, {p: [0, H / 2 - 0.004, s * (D / 2 + WALL / 2)]});
    k.add(bbox(0.004, H - 0.02, D, 0.0015), IN2, {p: [s * (W / 2 - 0.001), H / 2, 0]});
    k.add(bbox(W, H - 0.02, 0.004, 0.0015), IN2, {p: [0, H / 2, s * (D / 2 - 0.001)]});
    // Side pockets and the straps that hung on the shoulders.
    k.add(bbox(0.045, 0.10, 0.22, 0.018), F2, {p: [s * (w / 2 + 0.02), 0.055, 0.02]});
    k.add(bbox(0.032, 0.012, 0.024, 0.004), P.orange, {p: [s * (w / 2 + 0.022), 0.108, 0.02]});
    k.add(tube([[s * 0.13, 0.02, d / 2 + 0.004], [s * 0.15, 0.005, d / 2 + 0.05], [s * 0.21, -0.004, d / 2 + 0.035], [s * 0.235, 0.03, d / 2 + 0.004]], 0.012, 16, 8), P.strap);
  }
  // The zip runs round the edge.
  for (const s of [-1, 1]) { k.add(bbox(0.007, 0.005, d - 0.02, 0.002), P.steel, {p: [s * (W / 2 + WALL / 2), H - 0.002, 0]}); }
  k.add(bbox(w - 0.02, 0.005, 0.007, 0.002), P.steel, {p: [0, H - 0.002, D / 2 + WALL / 2]});
  k.add(bbox(0.014, 0.008, 0.034, 0.003), P.orange, {p: [W / 2 - 0.06, H + 0.001, D / 2 + WALL + 0.010], r: [0.7, 0, 0]});
  return k.merge();
}
function lidGeo() {
  // Hinge at the far edge: the lid lies over the tray toward the viewer (+z).
  const k = new Kit(), w = W + WALL * 2, d = D + WALL * 2;
  k.add(bbox(w, 0.05, d, 0.022), F, {p: [0, 0.026, d / 2]});
  k.add(bbox(w - 0.12, 0.030, 0.17, 0.012), F2, {p: [0, 0.056, d * 0.66]});
  k.add(bbox(w - 0.10, 0.026, 0.09, 0.010), F2, {p: [0, 0.055, d * 0.24]});
  for (const s of [-1, 1]) k.add(bbox(0.024, 0.006, d - 0.05, 0.0025), P.strap, {p: [s * 0.17, 0.073, d / 2]});
  // The inner side: a net pocket and the screen's frame.
  k.add(bbox(W, 0.004, D, 0.0015), IN, {p: [0, 0.0, d / 2]});
  k.add(bbox(W - 0.05, 0.008, 0.012, 0.003), P.strap, {p: [0, -0.004, d * 0.52]});
  for (let i = 0; i < 9; i++) k.add(bbox(0.003, 0.003, 0.17, 0.001), P.strap, {p: [-W / 2 + 0.045 + i * (W - 0.09) / 8, -0.003, d * 0.73]});
  for (let i = 0; i < 4; i++) k.add(bbox(W - 0.06, 0.003, 0.003, 0.001), P.strap, {p: [0, -0.003, d * 0.58 + i * 0.045]});
  k.add(bbox(0.330, 0.016, 0.130, 0.006), P.dark, {p: [0, -0.007, d * 0.27]});
  return k.merge();
}

export function createPack(ctx) {
  const {R, rig, store, g, game} = ctx;
  const root = new THREE.Group(), tray = new THREE.Group(), hinge = new THREE.Group();
  root.name = 'things:pack'; root.visible = false; root.add(tray);
  R.view.scene.add(root);
  const mat = solidMaterial({key: 'pack'});
  const base = new THREE.Mesh(trayGeo(), mat), lid = new THREE.Mesh(lidGeo(), mat);
  base.name = 'pack:tray'; lid.name = 'pack:lid'; base.receiveShadow = lid.receiveShadow = true; base.castShadow = lid.castShadow = true;
  hinge.position.set(0, H + 0.002, -(D / 2 + WALL)); hinge.add(lid); tray.add(base, hinge);
  // The screen in the lid.
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 288;
  const cx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.312, 0.117), new THREE.MeshStandardMaterial({color: 0x000000, roughness: 0.25, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.25}));
  scr.position.set(0, -0.0155, (D + WALL * 2) * 0.27); scr.rotation.set(Math.PI / 2, 0, 0); scr.scale.set(1, 1, 1); scr.name = 'pack:screen';
  hinge.add(scr);
  let drawn = '';
  function face() {
    const p = R.st.person, over = ctx.focus?.e?.where === 'placed' && ctx.focus.e.tag === 'pack' ? ctx.focus.e.data : null;
    const key = JSON.stringify([Math.round((p.vol ?? 0) * 10), p.vol_max, Math.round((p.mass_g ?? 0) / 100), over?.id, over?.ml]);
    if (key === drawn) return;
    drawn = key;
    const c = cx, w = cv.width, h = cv.height, t = (s, x, y, px, col, wt = 600, al = 'left') => { c.font = `${wt} ${px}px ${FONT}`; c.fillStyle = col; c.textAlign = al; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
    c.fillStyle = '#07141b'; c.fillRect(0, 0, w, h);
    const used = p.vol ?? 0, max = p.vol_max || 32, k = clamp(used / max, 0, 1);
    t(`${ctx.litres(used)}`, 28, 84, 76, '#eaf6fb', 700); const lw = c.measureText(`${ctx.litres(used)}`).width;
    t(`из ${ctx.litres(max)}`, 28 + lw + 18, 84, 42, '#8fb0bd');
    t(`на вас ${ctx.kg(p.mass_g ?? 0)}`, w - 28, 84, 44, (p.mass_g ?? 0) > 40000 ? '#ffb35c' : '#c9dde6', 600, 'right');
    c.fillStyle = '#15303d'; c.fillRect(28, 112, w - 56, 22); c.fillStyle = k > 0.92 ? '#ffb35c' : '#4fc6f5'; c.fillRect(28, 112, (w - 56) * k, 22);
    if (over) { t(over.name, 28, 196, 46, '#ffffff', 700); const bits = [ctx.kg(over.g ?? 0), ctx.litres(over.vol ?? 0)]; if (over.ml_max > 0) bits.push(`${over.ml} мл`); if (over.quality) bits.push(`качество ${Math.round(over.quality)}`); if (over.kind === 'battery') bits.push(`заряд ${Math.round(over.charge)} %`); t(bits.join('  ·  '), 28, 256, 42, '#9fd4e8'); } else t('наведите точку на вещь', 28, 216, 40, '#6f929f', 500);
    tex.needsUpdate = true;
  }
  void COL;

  const lay = createLay(W - 0.02, D - 0.02, {low: true, layers: 3});
  const st = {on: false, k: 0, phase: 'shut', t: 0, eye: null, yaw: 0, own: false, from: null, lidK: 0};
  let seen = null, frame = null;

  /** Where the pack's floor is for eyes at `eye` looking along `yaw` (the frame's own metres). */
  const spotOf = (eye, yaw) => add(eye, [-Math.sin(yaw) * AHEAD, -DOWN, -Math.cos(yaw) * AHEAD]);
  function clear(eye, yaw) {
    const p = spotOf(eye, yaw), r = 0.30;
    return !(g.frame.colliders(p[0] - r, p[2] - r, p[0] + r, p[2] + r) ?? []).some((c) => (c.type === 'box' && c.min[1] < p[1] + 0.35 && c.max[1] > p[1] - 0.05) || (c.type === 'obb' && c.y0 < p[1] + 0.35 && c.y1 > p[1] - 0.05 && Math.hypot(c.x - p[0], c.z - p[2]) < Math.max(c.hx, c.hz) + r));
  }

  function open() {
    if (st.on) return close();
    const p = R.st.person;
    if (!p.back) { R.toast('Рюкзака на спине нет', 'его можно купить или найти'); return true; }
    if (rig.cur) return true;
    if (ctx.held && ctx.two(ctx.held.kind)) { R.toast('Руки заняты', 'X — поставить'); return true; }
    if (g.pose && g.pose.kind !== 'sit') { R.toast('Лёжа рюкзак не открыть', 'E — встать'); return true; }
    if (!g.pose && !g.body.grounded) return true;
    if (R.W.tool) R.W.tool = null;
    frame = g.frame;
    st.on = true; st.phase = 'in'; st.t = 0; seen = null;
    if (g.pose) {
      // On the lap of the one who sits.
      st.own = false; st.eye = g.pose.eye.slice(); st.yaw = Math.atan2(...yawOfLook());
    } else {
      const eye = eyeOf(g.body), f = g.frame, floor = g.body.pos[1];
      const low = [g.body.pos[0], floor + KNEEL, g.body.pos[2]];
      let yaw = g.body.yaw;
      for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI]) if (clear(low, g.body.yaw + a)) { yaw = g.body.yaw + a; break; }
      st.own = true; st.eye = low; st.yaw = yaw; st.from = {eye, q: qYawPitch(g.body.yaw, g.body.pitch)};
      g.head = {yaw: 0, pitch: 0}; g.crouch = false; g.body.vel = [0, 0, 0];
      g.pose = {kind: 'kneel', eye: eye.slice(), q: st.from.q, limits: {yaw: 0.6, up: 0.5, down: 0.5}};
      void f; void surfaceBelow;
    }
    R.sfx('rustle', {gain: 0.4});
    // The right hand brings it over the shoulder, then draws the zip.
    const h = 1.0;
    if (!ctx.held) ctx.play(ctx.keys({
      clip: 'pack', s: h, at: 0.62, R: [{t: 0, rest: true}, {t: 0.14, ...ctx.K([0.30, 0.02, 0.10], [-0.35, 0.35, 0.87], [0.85, 0.35, 0.2])}, {t: 0.50, w: () => hand([W / 2 - 0.02, H + 0.05, 0.02]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 0.62, w: () => hand([-0.05, H + 0.05, D / 2 + 0.03]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 0.74, w: () => hand([W / 2 - 0.05, H + 0.05, D / 2 + 0.02]), q: () => ctx.handQ([-0.25, -0.75, -0.6], [0.3, 0.6, -0.75]), k: 1}, {t: 1, rest: true}],
      run: () => R.sfx('hand_zip', {gain: 0.35, s: 0.30}),
    }));
    return true;
  }
  const yawOfLook = () => { const f = qrot(qmul(g.pose.q, qYawPitch(g.head.yaw, 0)), [0, 0, -1]); return [-f[0], -f[2]]; };
  const v = new THREE.Vector3();
  /** A point of the pack in the camera's frame. */
  const hand = (p) => rig.toCam(sysOf(p), v.clone()).add(new THREE.Vector3(0.02, 0.05, 0.10));

  function close() {
    if (!st.on || st.phase === 'out') return true;
    st.phase = 'out'; st.t = 0;
    if (st.own) { const p = g.pose, q = qmul(p.q, qYawPitch(g.head.yaw, g.head.pitch)); st.from = {eye: p.eye.slice(), q}; g.head = {yaw: 0, pitch: 0}; p.q = q; }
    R.sfx('hand_zip', {gain: 0.3, s: 0.16, shut: true}); R.sfx('rustle', {gain: 0.35, delay: 0.12});
    return true;
  }

  // ---- the pack's frame: a system point and a turn, moving while it opens
  const at = {p: [0, 0, 0], q: new THREE.Quaternion()};
  const qx = new THREE.Quaternion(), qy = new THREE.Quaternion(), qf = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  function pose() {
    const f = frame ?? g.frame, k = easeIO(st.k), eye = st.eye, yaw = st.yaw;
    const end = spotOf(eye, yaw);
    // Behind the right shoulder → in an arc over it → the lap.
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)], fw = [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const a = add(eye, [right[0] * 0.42 - fw[0] * 0.30, -0.10, right[2] * 0.42 - fw[2] * 0.30]), b = add(eye, [right[0] * 0.52 + fw[0] * 0.30, -0.22, right[2] * 0.52 + fw[2] * 0.30]);
    const u = 1 - k, p = [0, 1, 2].map((i) => u * u * a[i] + 2 * u * k * b[i] + k * k * end[i]);
    at.p = f.toSys(p);
    qf.set(f.q[1], f.q[2], f.q[3], f.q[0]);
    qb.setFromAxisAngle(Y, yaw).multiply(qx.setFromAxisAngle(X, TILT));
    at.q.copy(qf).multiply(qb).multiply(qy.setFromAxisAngle(X, u * 1.2));
  }
  const sysOf = (p) => { v.set(p[0], p[1], p[2]).applyQuaternion(at.q); return [at.p[0] + v.x, at.p[1] + v.y, at.p[2] + v.z]; };
  const items = () => R.st.person?.back?.items ?? [];
  const P0 = {p: new THREE.Vector3(), q: new THREE.Quaternion()};
  function standsAt(id) { const o = lay.pose(id, P0); return o && {p: sysOf([o.p.x, o.p.y + 0.006, o.p.z]), q: new THREE.Quaternion().copy(at.q).multiply(o.q), mid: sysOf([o.mid.x, o.mid.y, o.mid.z]), r: o.r}; }
  function sync(force) {
    if (!st.on) return;
    if (!force && seen === R.st.person) return;
    seen = R.st.person;
    const it = items();
    lay.sync(it);
    if (st.lidK > 0.12) store.place('pack', it.map((t) => ({d: t, ...standsAt(t.id), take: ['thing_draw', {thing: t.id}]})));
    else store.unplace('pack');
  }

  /** Put the held thing in by hand. */
  function putIn() {
    const h = ctx.held;
    if (!h || rig.cur) return !!h;
    const p = R.st.person, vol = h.data.vol ?? 0;
    if (h.kind === 'backpack' || ctx.two(h.kind)) { R.toast('Это в рюкзак не положить'); return true; }
    if ((p.vol ?? 0) + vol > (p.vol_max ?? 0) + 1e-6) { R.toast('Не помещается', `нужно ${ctx.litres(vol)}, свободно ${ctx.litres(p.vol_max - p.vol)}`); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    lay.sync([...items(), h.data]);
    const to = standsAt(h.id);
    return ctx.play(placeMove(rig, {
      kind: h.kind, data: h.data, release: true, to: () => to, s: 0.52,
      run: () => {
        h.group.updateWorldMatrix(true, false);
        const m = h.group.matrixWorld.clone(), r = ctx.send('thing_stow', {to: 'pack', thing: h.id}, null);
        if (r.ok) { ctx.away(h.id); sync(true); store.settle(h.id, m, 0.1); R.sfx('hand_set', {kind: h.kind, gain: 0.35}); } else R.sfx('ui', {kind: 'deny', gain: 0.3});
      },
    }));
  }
  ctx.addFocus((eye, out) => {
    if (!st.on || st.phase !== 'on' || !ctx.held) return;
    out.push({kind: 'pack', id: 'pack', p: sysOf([0, 0.05, 0]), r: 0.24, reach: 2, bias: -0.4, sure: true, keys: ['KeyX', 'KeyG'], lines: () => [`Рюкзак · ${ctx.litres(R.st.person.vol ?? 0)} из ${ctx.litres(R.st.person.vol_max ?? 0)}`, 'E — положить'], press: () => putIn()});
  });

  const tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion();
  const Q = (q, o) => o.set(q[1], q[2], q[3], q[0]);
  return {
    st, open, close, putIn, items, lay,
    get on() { return st.on; },
    press(code) {
      if (code === 'KeyI') return open();
      if (!st.on) return false;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyC', 'Escape'].includes(code)) { close(); return true; }
      if (code === 'KeyE' && !ctx.focus && !rig.cur) return close();
      return false;
    },
    prompt() { return st.on && st.phase === 'on' && !ctx.focus ? ['Рюкзак открыт', 'точка на вещь: E — взять · I или шаг — закрыть'] : null; },
    step(dt) {
      if (!st.on) return;
      if (g.frame !== frame || g.pose?.kind !== (st.own ? 'kneel' : 'sit') || !R.st.person?.back) {
        // Taken away by something stronger (a jump, a death): it is on the back again.
        st.on = false; st.k = st.lidK = 0; store.unplace('pack'); root.visible = false;
        if (g.pose?.kind === 'kneel') g.pose = null;
        return;
      }
      st.t += dt;
      if (st.phase === 'in') {
        st.k = clamp((st.t - 0.10) / 0.42, 0, 1); st.lidK = easeIO((st.t - 0.62) / 0.34);
        if (st.own) { const k = easeIO(st.t / 0.55); for (let i = 0; i < 3; i++) g.pose.eye[i] = st.from.eye[i] + (st.eye[i] - st.from.eye[i]) * k; Q(st.from.q, tq).slerp(Q(qYawPitch(st.yaw, -0.84), tq2), k); g.pose.q = [tq.w, tq.x, tq.y, tq.z]; }
        if (st.t >= 0.98) { st.phase = 'on'; if (st.own) { const a = yawPitchOf(qrot(qmul(g.pose.q, qYawPitch(g.head.yaw, g.head.pitch)), [0, 0, -1])); g.pose.q = qYawPitch(st.yaw, 0); g.head = {yaw: clamp(near(a.yaw - st.yaw), -1.6, 1.6), pitch: a.pitch}; g.pose.limits = {yaw: 1.75, up: 1.2, down: 1.35}; } }
      } else if (st.phase === 'out') {
        st.lidK = 1 - easeIO(st.t / 0.14); st.k = 1 - clamp((st.t - 0.10) / 0.24, 0, 1);
        if (st.own) { const k = easeIO((st.t - 0.06) / 0.30), up = eyeOf({...g.body, crouch: 0}), a = yawPitchOf(qrot(st.from.q, [0, 0, -1])); for (let i = 0; i < 3; i++) g.pose.eye[i] = st.from.eye[i] + (up[i] - st.from.eye[i]) * k; Q(st.from.q, tq).slerp(Q(qYawPitch(a.yaw, clamp(a.pitch, -0.6, 0.6)), tq2), k); g.pose.q = [tq.w, tq.x, tq.y, tq.z]; if (st.t >= 0.36) { const e = yawPitchOf(qrot(qmul(g.pose.q, qYawPitch(g.head.yaw, g.head.pitch)), [0, 0, -1])); g.body.yaw = e.yaw; g.body.pitch = clamp(e.pitch, -1.4, 1.4); g.body.crouch = 0; g.body.grounded = true; g.pose = null; g.head = {yaw: 0, pitch: 0}; } }
        if (st.t >= 0.36) { st.on = false; store.unplace('pack'); root.visible = false; return; }
      }
      pose();
      sync(st.phase !== 'on' || seen !== R.st.person);
      face();
    },
    draw(eye) {
      root.visible = st.on && st.k > 0.02;
      if (!root.visible) return;
      root.position.set(at.p[0] - eye[0], at.p[1] - eye[1], at.p[2] - eye[2]); root.quaternion.copy(at.q);
      hinge.rotation.x = -st.lidK * 1.95;
    },
  };
  function near(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
}
