// Dice on a table: the hand takes two, shakes them and lets go over the tray;
// they fall, jump and stop, then his two fall. What they show came from the
// core (use_dice), the page only plays how they got there.
import * as THREE from 'three';
import {die, dieUp, material} from './models.mjs';
import {keysMove} from '../hands/moves.mjs';
import {POSES, handQ, V} from '../hands/rig.mjs';
import {add} from '../../game/math.mjs';

const S = 0.018, G = 1.62 * 2.6; // the tray is soft: they settle a little faster than they would by the moon alone
const Y0 = 0.0112 + S / 2;
const E = new THREE.Euler();
const upQ = (n, spin) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spin).multiply(new THREE.Quaternion().setFromEuler(E.set(...dieUp[n])));

export function createDice(R, all) {
  const list = all.filter((x) => x.use === 'dice');
  const mats = material();
  for (const x of list) {
    x.dice = [false, false, true, true].map((dark, i) => {
      const m = new THREE.Mesh(die(dark), mats);
      m.name = 'daily:die'; m.castShadow = true;
      x.group.add(m);
      const d = {m, dark, p: V(dark ? -0.055 - (i % 2) * 0.045 : 0.05 + (i % 2) * 0.05, Y0, dark ? -0.03 + (i % 2) * 0.05 : 0.035 - (i % 2) * 0.05), q: upQ([4, 2, 6, 1][i], i * 1.1), fly: null};
      place(x, d); return d;
    });
  }
  const tq = new THREE.Quaternion();
  function place(x, d) { const p = x.at([d.p.x, d.p.y, d.p.z]); d.m.position.set(...p); d.m.quaternion.set(x.q[1], x.q[2], x.q[3], x.q[0]).multiply(d.q); }
  /** From a point of the tray's frame a die flies to its place and shows `n`. */
  function roll(d, from, to, n, wait) {
    const T1 = 0.34 + Math.random() * 0.06, T2 = 0.24, T3 = 0.14, axis = V(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5).normalize();
    d.fly = {t: -wait, from, to, q1: upQ(n, Math.random() * 6.28), T: [T1, T2, T3], axis, w: 15 + Math.random() * 7, all: T1 + T2 + T3, hid: true};
  }
  const mid = (a, b, k) => a + (b - a) * k;
  function throwIt(x, ctx, done) {
    const side = ctx.held ? -1 : 1, over = () => ctx.rig.toCam(x.sysOf([0.075, 0.15, 0.06]), V()), grab = () => ctx.rig.toCam(x.sysOf([0.075, 0.035, 0.012]), V());
    const q0 = handQ([-0.15 * side, -0.55, -0.82], [0.25 * side, 0.80, -0.50]), q1 = handQ([-0.30 * side, -0.25, -0.92], [0.80 * side, 0.55, 0.1]), off = (q) => V(-0.012 * side, -0.055, -0.095).applyQuaternion(q);
    let shook = false, res = null, ph = 0;
    const shake = () => over().sub(off(q1)).add(V(Math.sin(ph * 41) * 0.010, Math.sin(ph * 53 + 1) * 0.013 + 0.02, 0));
    x.dice.slice(0, 2).forEach((d) => { d.hold = false; });
    ctx.leanFor(x.sys, 0.6);
    return ctx.play(keysMove({
      clip: 'dice', s: 1.55, at: 0.66,
      [side > 0 ? 'R' : 'L']: [{t: 0, rest: true}, {t: 0.20, w: () => grab().sub(off(q0)), q: q0, pose: POSES.pinch, k: 1}, {t: 0.26, w: () => grab().sub(off(q0)), q: q0, pose: POSES.fist, k: 1}, {t: 0.38, w: shake, q: q1, pose: POSES.fist, k: 1}, {t: 0.62, w: shake, q: q1, pose: POSES.fist, k: 1}, {t: 0.70, w: () => over().sub(off(q0)).add(V(0, -0.02, -0.03)), q: q0, pose: POSES.open, k: 1}, {t: 1, rest: true}],
      step: (p, dt) => {
        ph += dt;
        if (p > 0.24) for (const d of x.dice.slice(0, 2)) if (!d.fly) d.m.visible = false;
        if (!shook && p > 0.36) { shook = true; R.sfx('daily_shake', {gain: 0.6}); }
      },
      run: () => {
        res = R.act('use_dice', {place: x.place, spot: x.spot.id}, x.sys, 2.6);
        const mine = x.dice.slice(0, 2), his = x.dice.slice(2);
        if (!res.ok) { mine.forEach((d) => { d.m.visible = true; }); done(res); return; }
        const jig = () => (Math.random() - 0.5) * 0.018;
        mine.forEach((d, i) => roll(d, V(0.075 + i * 0.022, 0.13, 0.05), V(0.045 + i * 0.062 + jig(), Y0, (i ? -0.045 : 0.038) + jig()), res.mine[i], 0));
        his.forEach((d, i) => roll(d, V(-0.09 - i * 0.02, 0.16, -0.10), V(-0.050 - i * 0.060 + jig(), Y0, (i ? 0.042 : -0.034) + jig()), res.his[i], 0.62));
        R.sfx('daily_dice', {gain: 0.6, at: x.sys}); R.sfx('daily_dice', {gain: 0.55, at: x.sys, delay: 0.62});
        x.told = {t: 1.45, res, done};
      },
      end: () => { for (const d of x.dice) d.m.visible = true; },
    }));
  }
  return {
    list, throwIt,
    step(dt) {
      for (const x of list) {
        if (x.told && (x.told.t -= dt) <= 0) { const {res, done} = x.told; x.told = null; done(res); }
        for (const d of x.dice) {
          const f = d.fly;
          if (!f) continue;
          f.t += dt;
          if (f.t < 0) { if (!d.dark) d.m.visible = false; continue; }
          d.m.visible = true;
          const k = Math.min(1, f.t / f.all), [a, b, c] = f.T; let y;
          if (f.t < a) y = mid(f.from.y, Y0, (f.t / a) ** 2) + 0.03 * Math.sin(Math.PI * f.t / a);
          else if (f.t < a + b) { const u = f.t - a; y = Y0 + G * u * (b - u) / 2; } else { const u = f.t - a - b; y = Y0 + Math.max(0, G * u * (c - u) / 2); }
          const e = 1 - (1 - k) ** 1.8;
          d.p.set(mid(f.from.x, f.to.x, e), Math.max(Y0, y), mid(f.from.z, f.to.z, e));
          d.q.copy(f.q1).premultiply(tq.setFromAxisAngle(f.axis, f.w * f.all * (1 - k) ** 1.6));
          if (k >= 1) { d.fly = null; d.p.copy(f.to); d.q.copy(f.q1); }
          place(x, d);
        }
      }
    },
  };
}
void add;
