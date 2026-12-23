// F: use what is in the hand. A swallow, a bite, a bottle of air into the
// suit, an injection. The core counts (person.rs, thing_use); here it is a
// movement with its sounds, and the water really goes down in the glass.
import * as THREE from 'three';
import {drinkMove, keysMove, atLips, K} from './moves.mjs';
import {gripMatrix, handQ, easeIO, V, POSES, grip, SMALL, PALM_Y} from './rig.mjs';

const WORD = {drink: 'пить', food: 'есть', med: 'уколоть', air: 'в скафандр', ammo: 'в запас'};
const ONE = V(1, 1, 1);

export function createUses(ctx) {
  const {R, rig, g} = ctx;
  let stop = false;

  function drink(d) {
    if (d.ml <= 0) { R.toast('Пусто', 'наполните из крана'); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    if ((R.st.person?.water ?? 0) > 99) { R.toast('Пить не хочется'); return true; }
    stop = false;
    const id = d.id, now = () => (ctx.held?.id === id ? ctx.held.data : null);
    const held = () => g.keys.has('KeyF') || (g.keys.has('Mouse0') && !R.W.tool);
    return ctx.play(drinkMove(rig, {
      kind: d.kind, each: 0.55,
      tilt: () => 1 - (now()?.ml ?? 0) / Math.max(1, d.ml_max ?? 500),
      more: () => !stop && held() && (now()?.ml ?? 0) > 0 && (R.st.person?.water ?? 100) <= 99,
      sip: (n) => {
        const r = ctx.send('thing_use', {thing: id}, null, {quiet: n > 1});
        if (r.ok) R.sfx('hand_gulp', {gain: 0.55, k: Math.random()}); else stop = true;
      },
      end: () => { const left = now()?.ml ?? 0; R.sfx(left > 0 ? 'clink' : 'rustle', {gain: 0.12}); if (left <= 0) R.toast('Бутылка пуста'.replace('Бутылка', d.name.split(' ')[0]), 'наполните из крана · X — поставить', 2.5); },
    }));
  }

  // The ration: the tray before the chest, the other hand peels the film,
  // takes the bar out and brings it to the mouth, three bites; then the tray
  // goes down and away.
  const HINGE = V(-0.085, 0.0366, 0), FILM = 0.165, BAR = 0.084;
  function eat(d) {
    const kind = d.kind, u = ctx.held.group.userData.thing;
    const up = V(0.04, 0.84, 0.54).normalize(), ax = V(0.97, 0, -0.10); ax.addScaledVector(up, -ax.dot(up)).normalize();
    const az = V().crossVectors(ax, up), T = new THREE.Matrix4().makeBasis(ax, up, az).setPosition(0.030, -0.232, -0.335), W0 = V(), Q0 = new THREE.Quaternion(), s0 = V();
    T.clone().multiply(gripMatrix(kind).invert()).decompose(W0, Q0, s0);
    const tray = {w: W0, q: Q0, pose: POSES.palm, k: 0.7}, down = K([0.24, -0.62, -0.18], [-0.30, -0.35, -0.9], [0.10, -0.95, -0.25]);
    // The left fist holds a bar along its own x, the thumb's side at +x.
    const rb = 0.0125, inFist = V(0, PALM_Y - rb, -0.066), qm = new THREE.Matrix4(), v = V();
    const fist = (thumb, back) => { const x = thumb.clone().normalize(), y = back.clone(); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(qm.makeBasis(x, y, V().crossVectors(x, y))); };
    const wrist = (c, q) => v.copy(inFist).applyQuaternion(q).negate().add(c).clone();
    let film = 0, eaten = 0, inHand = false, n = 0, peeled = false;
    const tab = () => V(HINGE.x + FILM * Math.cos(film * 2.45), HINGE.y + FILM * Math.sin(film * 2.45) + 0.004, 0.030).applyMatrix4(T);
    const qTab = fist(az.clone().addScaledVector(up, 0.1), up.clone().addScaledVector(ax, -0.5)), qBar = fist(az, up.clone().addScaledVector(ax, -0.25)), qLips = fist(V(0.12, 0.52, 0.84), V(-0.55, 0.62, -0.45));
    const bar = V(-0.0285, 0.030, 0.006).applyMatrix4(T), lips = V(0.004, -0.090, -0.108);
    // The bar gets shorter from the end that is bitten; its middle in the fist stays.
    const atMouth = () => V(0.12, 0.52, 0.84).normalize().multiplyScalar(-(BAR / 2 - BAR * eaten) - 0.002).add(lips);
    const pose = grip(rb), lift = {q: qLips, pose, k: 0.7}, low = V(-0.05, -0.200, -0.215);
    const bites = [0.45, 0.61, 0.77];
    const B = new THREE.Matrix4(), RY = new THREE.Matrix4().makeRotationY(Math.PI / 2), G = new THREE.Matrix4(), one = V();
    const back = () => { if (u.lid) u.lid.rotation.z = 0; if (u.bite) { u.bite.matrixAutoUpdate = true; u.bite.visible = true; u.bite.updateMatrix(); } };
    return ctx.play(Object.assign(keysMove({
      clip: 'eat', s: 3.9, at: 0.93,
      R: [{t: 0, rest: true}, {t: 0.11, ...tray}, {t: 0.84, ...tray}, {t: 0.93, ...down, pose: POSES.palm, k: SMALL}, {t: 1, rest: true}],
      L: [{t: 0, rest: true}, {t: 0.13, w: () => wrist(tab(), qTab), q: qTab, pose: POSES.pinch, k: 0.7}, {t: 0.24, w: () => wrist(tab(), qTab), q: qTab, pose: POSES.pinch, k: 0.7}, {t: 0.32, w: wrist(bar, qBar), q: qBar, pose, k: 0.7},
        {t: 0.42, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.47, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.53, w: wrist(low, qLips), ...lift}, {t: 0.58, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.63, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.69, w: wrist(low, qLips), ...lift}, {t: 0.74, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.79, w: () => wrist(atMouth(), qLips), ...lift}, {t: 0.92, rest: true}],
      step: (t) => {
        film = easeIO((t - 0.13) / 0.11);
        if (!peeled && t > 0.14) { peeled = true; R.sfx('rustle', {gain: 0.4}); }
        if (!inHand && t >= 0.325) { inHand = true; R.sfx('tick', {gain: 0.08}); }
        if (n < bites.length && t > bites[n]) { n++; eaten = n / 3; R.sfx('hand_bite', {gain: 0.5, k: Math.random()}); }
      },
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast('Вы поели', 'раны заживают быстрее'); else back(); },
      end: () => { if (ctx.held?.id === d.id) back(); },
    }), {
      placed: () => {
        if (u.lid) u.lid.rotation.z = film * 2.45;
        if (!u.bite || !inHand) return;
        const left = 1 - eaten;
        u.bite.visible = left > 0.02; u.bite.matrixAutoUpdate = false;
        // In the fist, its bitten end toward the thumb: the middle of what is left goes the other way.
        B.copy(rig.L.H).multiply(G.makeTranslation(-(1 - left) * BAR / 2, PALM_Y - rb - 0.0175, -0.066)).multiply(RY).scale(one.set(1, 1, Math.max(0.02, left)));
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
    word: (d) => WORD[d.class] ?? null,
    use(d, code) {
      if (d.class === 'drink') return drink(d);
      if (d.class === 'food') return eat(d);
      if (d.class === 'air') return air(d);
      if (d.class === 'med') return med(d);
      if (d.class === 'ammo') return ammo(d);
      if (code === 'Mouse0') return false;
      R.toast(d.class === 'good' ? `${d.name}: сырьё для приёмника или рынка` : `${d.name}: используйте у нужного места`);
      return true;
    },
    step() {},
    atLips, easeIO, handQ, ONE, SMALL,
  };
}
