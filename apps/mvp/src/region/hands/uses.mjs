// F: use what is in the hand. A swallow, a bite, a bottle of air into the
// suit, an injection. The core counts (person.rs, thing_use); here it is a
// movement with its sounds, and the water really goes down in the glass.
import * as THREE from 'three';
import {drinkMove, keysMove, atLips, K} from './moves.mjs';
import {gripMatrix, holdOf, handQ, easeIO, V, POSES, grip, SMALL} from './rig.mjs';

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

  // The ration: open it, two bites, the wrapper goes.
  function eat(d) {
    const kind = d.kind, M = new THREE.Matrix4(), gi = gripMatrix(kind).invert(), p = V(), q = new THREE.Quaternion(), s = V();
    const h = holdOf(kind);
    // The near end of the bar at the lips.
    const mouth = {w: () => { M.makeBasis(V(0.94, 0.05, -0.34).normalize(), V(-0.02, 0.99, 0.10).normalize(), V().crossVectors(V(0.94, 0.05, -0.34).normalize(), V(-0.02, 0.99, 0.10).normalize())); M.setPosition(0.055, -0.125, -0.155); M.multiply(gi).decompose(p, q, s); return p; }, q: () => { return q; }};
    const pose = h.type === 'grip' ? grip(h.R) : POSES.palm;
    let n = 0;
    const bites = [0.33, 0.56, 0.78];
    return ctx.play(keysMove({
      clip: 'eat', s: 2.7, at: 0.86,
      R: [{t: 0, rest: true}, {t: 0.26, ...mouth, pose, k: 0.8}, {t: 0.40, ...mouth, pose, k: 0.8}, {t: 0.48, rest: true, k: 0.6}, {t: 0.55, ...mouth, pose, k: 0.8}, {t: 0.64, ...mouth, pose, k: 0.8}, {t: 0.71, rest: true, k: 0.6}, {t: 0.77, ...mouth, pose, k: 0.8}, {t: 0.85, ...mouth, pose, k: 0.8}, {t: 1, rest: true}],
      step: (t) => { if (n < bites.length && t > bites[n]) { n++; R.sfx('hand_bite', {gain: 0.5, k: Math.random()}); } },
      run: () => { const r = ctx.send('thing_use', {thing: d.id}, null); if (r.ok) R.toast('Вы поели', 'раны заживают быстрее'); },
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
