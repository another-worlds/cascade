// F: use what is in the hand. A swallow, a bite, a bottle of air into the
// suit, an injection. The core counts (person.rs, thing_use); here it is a
// movement with its sounds, and the water really goes down in the glass.
import * as THREE from 'three';
import {drinkMove, keysMove, atLips, K} from './moves.mjs';
import {gripMatrix, handQ, easeIO, V, POSES, SMALL} from './rig.mjs';
import {canOpen} from '../things.mjs';

const WORD = {drink: 'пить', food: 'есть', med: 'уколоть', air: 'в скафандр', ammo: 'в запас'};
const ONE = V(1, 1, 1);

export function createUses(ctx) {
  const {R, rig, g} = ctx;
  let stop = false;

  function drink(d) {
    if (d.ml <= 0) { R.toast('Пусто', 'наполните из крана'); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    if ((R.st.person?.water ?? 0) > 99) { R.toast('Пить не хочется'); return true; }
    stop = false;
    const can = d.kind === 'can', full = can && !canOpen(d);
    const id = d.id, now = () => (ctx.held?.id === id ? ctx.held.data : null);
    const held = () => g.keys.has('KeyF') || (g.keys.has('Mouse0') && !R.W.tool);
    return ctx.play(drinkMove(rig, {
      kind: d.kind, each: 0.55,
      tilt: () => 1 - (now()?.ml ?? 0) / Math.max(1, d.ml_max ?? 500),
      more: () => !stop && held() && (now()?.ml ?? 0) > 0 && (R.st.person?.water ?? 100) <= 99,
      sip: (n) => {
        const r = ctx.send('thing_use', {thing: id}, null, {quiet: n > 1});
        if (r.ok && full && n === 1) R.sfx('can_open', {gain: 0.5});
        if (r.ok) R.sfx('hand_gulp', {gain: 0.55, k: Math.random()}); else stop = true;
      },
      end: () => { const left = now()?.ml ?? 0; R.sfx(left > 0 ? 'clink' : 'rustle', {gain: 0.12}); if (left <= 0) R.toast(`${can ? 'Банка' : d.name.split(' ')[0]} пуста`, can ? 'X — поставить · держать X — бросить' : 'наполните из крана · X — поставить', 2.5); },
    }));
  }

  // The ration: the tray before the chest, the other hand folds the film back
  // over the far edge, takes a bar by its near end and brings it to the mouth,
  // three bites; then the tray goes down and away.
  const HINGE = V(0, 0.0366, -0.060), TAB = V(-0.062, 0, 0.126), FOLD = 3.45, BAR = 0.084;
  // Where the thumb meets the index in the pinch (left hand's own frame) and how the bar sticks out of it.
  const TIPS = V(0.034, -0.073, -0.110), OUT = V(0, -0.70, -0.714), TOP = V(0, 0.714, -0.70), FREE = 0.072;
  const IN_HAND = new THREE.Matrix4().makeBasis(V(1, 0, 0), TOP, OUT.clone().negate()), QH = new THREE.Quaternion().setFromRotationMatrix(IN_HAND).invert();
  function eat(d) {
    const kind = d.kind, u = ctx.held.group.userData.thing;
    const up = V(0.04, 0.84, 0.54).normalize(), ax = V(0.97, 0, -0.10); ax.addScaledVector(up, -ax.dot(up)).normalize();
    const az = V().crossVectors(ax, up), T = new THREE.Matrix4().makeBasis(ax, up, az).setPosition(0.034, -0.212, -0.350), W0 = V(), Q0 = new THREE.Quaternion(), s0 = V();
    T.clone().multiply(gripMatrix(kind).invert()).decompose(W0, Q0, s0);
    const tray = {w: W0, q: Q0, pose: POSES.palm, k: 0.7}, down = K([0.24, -0.62, -0.18], [-0.30, -0.35, -0.9], [0.10, -0.95, -0.25]);
    const wrist = (p, q) => V().copy(TIPS).applyQuaternion(q).negate().add(p);
    /** The hand's turn when the bar in it points along `to`, its upper side along `top`. */
    const holds = (to, top) => { const z = to.clone().normalize().negate(), y = top.clone(); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)).multiply(QH); };
    let film = 0, eaten = 0, inHand = false, n = 0, peeled = false;
    const tab = () => { const a = film * FOLD; return V(TAB.x, HINGE.y + TAB.z * Math.sin(a), HINGE.z + TAB.z * Math.cos(a)).applyMatrix4(T); };
    const A = V(0.05, 0.42, 0.906).normalize(), qTab = handQ([0.75, 0.15, -0.62], [-0.2, 0.6, 0.75]), qBar = holds(az.clone().negate(), up), qLips = holds(A, V(1, 0.04, -0.07));
    const bar = V(-0.0285, 0.0175, 0.030).applyMatrix4(T), lips = V(0.006, -0.072, -0.122);
    const atMouth = () => V().copy(A).multiplyScalar(-Math.max(0.012, FREE - BAR * eaten)).add(lips);
    const pose = POSES.pinch, atLipsNow = {w: () => wrist(atMouth(), qLips), q: qLips, pose, k: 0.7}, low = {w: wrist(V(-0.035, -0.195, -0.235), qLips), q: qLips, pose, k: 0.7}, onTab = {w: () => wrist(tab(), qTab), q: qTab, pose, k: 0.7};
    const bites = [0.47, 0.62, 0.77];
    const B = new THREE.Matrix4(), G = new THREE.Matrix4(), one = V();
    const back = () => { if (u.lid) u.lid.rotation.x = 0; if (u.bite) { u.bite.matrixAutoUpdate = true; u.bite.visible = true; u.bite.updateMatrix(); } };
    return ctx.play(Object.assign(keysMove({
      clip: 'eat', s: 3.9, at: 0.93,
      R: [{t: 0, rest: true}, {t: 0.11, ...tray}, {t: 0.84, ...tray}, {t: 0.93, ...down, pose: POSES.palm, k: SMALL}, {t: 1, rest: true}],
      L: [{t: 0, rest: true}, {t: 0.12, ...onTab, pose: POSES.pinch}, {t: 0.26, ...onTab}, {t: 0.35, w: wrist(bar, qBar), q: qBar, pose, k: 0.7},
        {t: 0.45, ...atLipsNow}, {t: 0.49, ...atLipsNow}, {t: 0.54, ...low}, {t: 0.60, ...atLipsNow}, {t: 0.64, ...atLipsNow}, {t: 0.69, ...low}, {t: 0.75, ...atLipsNow}, {t: 0.79, ...atLipsNow}, {t: 0.92, rest: true}],
      step: (t) => {
        film = easeIO((t - 0.13) / 0.12);
        if (!peeled && t > 0.14) { peeled = true; R.sfx('rustle', {gain: 0.4}); }
        if (!inHand && t >= 0.352) { inHand = true; R.sfx('tick', {gain: 0.08}); }
        if (n < bites.length && t > bites[n]) { n++; eaten = n / 3; R.sfx('hand_bite', {gain: 0.5, k: Math.random()}); }
      },
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast(d.hot ? 'Горячее' : 'Вы поели', d.hot ? 'сил больше, сытость дольше' : 'раны заживают быстрее'); else back(); },
      end: () => { if (ctx.held?.id === d.id) back(); },
    }), {
      placed: () => {
        if (u.lid) u.lid.rotation.x = -film * FOLD;
        if (!u.bite || !inHand) return;
        const left = 1 - eaten;
        u.bite.visible = left > 0.02; u.bite.matrixAutoUpdate = false;
        // Its near end stays between the fingers, the bitten one comes nearer to them.
        one.copy(TIPS).addScaledVector(OUT, FREE - BAR / 2 - eaten * BAR / 2).addScaledVector(TOP, -0.0175);
        B.copy(rig.L.H).multiply(G.copy(IN_HAND).setPosition(one)).scale(one.set(1, 1, Math.max(0.02, left)));
        u.bite.matrix.copy(G.copy(rig.holder.matrix).invert()).multiply(B);
      },
    }));
  }

  // The bottle of air goes to the port on the suit's chest: in, a turn, a hiss.
  function air(d) {
    const p = R.st.person;
    if (p.air_s >= p.air_max_s - 30) { R.toast('Воздуха в скафандре достаточно'); return true; }
    const at = K([0.02, -0.300, -0.235], [-0.92, -0.08, 0.38], [0.32, 0.28, -0.90]), out = K([0.12, -0.235, -0.36], [-0.75, 0.05, -0.66], [0.62, 0.1, -0.78]);
    const twist = {w: at.w, q: at.q.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(V(0.1, 0.2, 1).normalize(), 0.5))};
    let hiss = false, click = false;
    return ctx.play(keysMove({
      clip: 'air', s: 2.2, at: 0.78,
      R: [{t: 0, rest: true}, {t: 0.24, ...out, k: 0.7}, {t: 0.36, ...at, k: 0.85}, {t: 0.52, ...twist, k: 0.85}, {t: 0.76, ...twist, k: 0.85}, {t: 0.86, ...out, k: 0.7}, {t: 1, rest: true}],
      step: (t) => { if (!click && t > 0.36) { click = true; R.sfx('lock', {gain: 0.35}); } if (!hiss && t > 0.5) { hiss = true; R.sfx('hand_hiss', {gain: 0.5, s: 0.9}); } },
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast('Воздух в скафандре', `на ${Math.round(r.air_s / 60)} мин`); },
    }));
  }

  // The injector: the left arm comes up, the pen to its inner side, a click.
  function med(d) {
    if ((R.st.person?.health ?? 0) >= 100) { R.toast('Вы здоровы'); return true; }
    const L = K([-0.075, -0.205, -0.330], [0.95, 0.10, -0.28], [0.05, 0.60, 0.80]);
    const up = K([0.075, -0.075, -0.340], [-0.55, -0.35, -0.75], [0.55, 0.45, -0.70]), at = K([0.045, -0.128, -0.318], [-0.55, -0.45, -0.70], [0.55, 0.42, -0.72]);
    let done = false;
    return ctx.play(keysMove({
      clip: 'med', s: 2.0, at: 0.62,
      L: [{t: 0, rest: true}, {t: 0.30, ...L, pose: POSES.rest, k: 0.7}, {t: 0.80, ...L, pose: POSES.fist, k: 0.7}, {t: 1, rest: true}],
      R: [{t: 0, rest: true}, {t: 0.34, ...up, k: 0.7}, {t: 0.46, ...at, k: 0.7}, {t: 0.76, ...at, k: 0.7}, {t: 1, rest: true}],
      step: (t) => { if (!done && t > 0.46) { done = true; R.sfx('hand_inject', {gain: 0.55}); } },
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast('Укол сделан', `здоровье ${r.health}`); },
    }));
  }

  function ammo(d) {
    return ctx.play(keysMove({
      clip: 'ammo', s: 0.6, at: 0.55, R: [{t: 0, rest: true}, {t: 0.55, ...K([0.20, -0.56, -0.10], [-0.2, -0.8, -0.5], [0.95, -0.1, -0.2])}, {t: 1, rest: true}],
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) { R.sfx('hand_stow', {where: 'belt', gain: 0.5}); R.toast('Батарея в запасе', `запасных: ${r.spares} · R — перезарядить карабин`); } },
    }));
  }

  return {
    word: (d) => (d.kind === 'extinguisher' ? 'тушить' : WORD[d.class] ?? null),
    use(d, code) {
      if (d.kind === 'extinguisher') return R.daily.fire.start();
      const own = R.tare?.use(d) ?? R.shops?.use?.(d);
      if (own != null) return own;
      if (d.class === 'drink') return drink(d);
      if (d.class === 'food') return eat(d);
      if (d.class === 'air') return air(d);
      if (d.class === 'med') return med(d);
      if (d.class === 'ammo') return ammo(d);
      if (code === 'Mouse0') return false;
      R.toast(d.class === 'good' ? `${d.name}: сырьё для приёмника или рынка` : `${d.name}: используйте у нужного места`);
      return true;
    },
    /** The cap of the vessel in the hand: the thumb flips it open on the way to the mouth or the tap, and shut after. */
    step(dt) {
      const u = ctx.held?.group.userData.thing, m = u?.model.cap;
      if (!m) return;
      const c = rig.cur, p = c ? c.t / c.s : 1, was = u.capT ?? 0;
      const want = c && ((c.clip === 'drink' && m.sip) || c.clip === 'fill') && p > 0.05 && p < 0.84 ? 1 : 0;
      if (was === want) return;
      u.capT = Math.max(0, Math.min(1, was + (want ? dt : -dt) / 0.16));
      u.cap.rotation.z = easeIO(u.capT) * (m.turn ?? 2.1);
      if (want ? was === 0 : u.capT === 0) R.sfx('tick', {gain: want ? 0.10 : 0.16});
    },
    atLips, easeIO, handQ, ONE, SMALL,
  };
}
