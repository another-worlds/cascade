// The extinguisher: a thing for the hand (things.mjs), and what it does while
// F or the left button is held: a jet of foam from its horn along the look.
// Whether it reaches a fire and what is left of it says the core (fire_spray).
import * as THREE from 'three';
import {P, bbox, cyl, lathe, ring, tube, addThing} from '../things.mjs';
import {addHold, handQ, V, PALM_Y} from '../hands/rig.mjs';
import {keysMove, K} from '../hands/moves.mjs';
import {mad, add, scale} from '../../game/math.mjs';

const RED = {c: 0xb8281b, r: 0.32, m: 0.12}, HORN = [0.083, 0.392, 0.012];
addThing('extinguisher', (k) => {
  k.add(lathe([[0, 0], [0.050, 0], [0.057, 0.005], [0.059, 0.016], [0.059, 0.300], [0.056, 0.322], [0.044, 0.345], [0.024, 0.358], [0.020, 0.362], [0.020, 0.374], [0, 0.374]], 34), RED);
  k.add(ring(0.0585, 0.0605, 0.020, 0.002, 34), P.rubber, {p: [0, 0.004, 0]}); k.add(ring(0.0588, 0.0598, 0.030, 0.0008, 34), P.white, {p: [0, 0.235, 0]});
  k.add(bbox(0.060, 0.090, 0.004, 0.0015), P.white, {p: [0, 0.155, 0.0585]}); k.add(bbox(0.040, 0.010, 0.0045, 0.001), P.red, {p: [0, 0.180, 0.0590]}); for (let i = 0; i < 4; i++) k.add(bbox(0.044 - (i % 2) * 0.012, 0.0045, 0.0045, 0.001), P.slate, {p: [-(i % 2) * 0.006, 0.160 - i * 0.012, 0.0590]});
  // The valve, two levers one over the other, a pin, a gauge.
  k.add(bbox(0.034, 0.030, 0.034, 0.005), P.steel, {p: [0, 0.388, 0]}); k.add(bbox(0.022, 0.012, 0.105, 0.004), P.dark, {p: [0, 0.401, -0.052], r: [0.05, 0, 0]}); k.add(bbox(0.020, 0.009, 0.110, 0.0035), RED, {p: [0, 0.432, -0.050], r: [-0.17, 0, 0]});
  k.add(cyl(0.012, 0.010, 0.002, 18), P.white, {p: [0, 0.392, 0.017], r: [Math.PI / 2, 0, 0]}); k.add(ring(0.007, 0.0095, 0.002, 0.0006, 14), P.steel, {p: [-0.020, 0.420, -0.012], r: [0, 0, Math.PI / 2]});
  // The horn on a short hose: it looks along +x from the valve's side.
  k.add(tube([[0.014, 0.388, 0], [0.034, 0.392, 0.004], [0.052, 0.392, 0.010], [HORN[0] - 0.012, HORN[1], HORN[2]]], 0.0075, 18, 10), P.rubber);
  k.add(lathe([[0.0085, 0], [0.011, 0.006], [0.017, 0.055], [0.0185, 0.062], [0.0165, 0.062], [0.0095, 0.012]], 22), P.dark, {p: HORN, r: [0, 0, -Math.PI / 2]});
  return {size: [0.16, 0.445, 0.13]};
});
// By the levers: the body hangs under the fist, the horn looks where the fingers do.
const inHand = (v) => v;
addHold('extinguisher', {type: 'grip', R: 0.0165, p: [0, 0.415, -0.060], b: [inHand(V(0, 0, -1)), inHand(V(0, 1, 0)), inHand(V(1, 0, 0))].map((v) => v), tool: true, rest: {w: [0.250, -0.190, -0.330], q: handQ([-0.16, 0.02, -0.98], [0.96, 0.24, -0.10])}});
void PALM_Y;

export function createFire(R, water) {
  const {g} = R;
  const st = {on: false, t: 0, due: 0, power: 0, hit: 0, charge: null};
  const horn = V(), D = V();
  const held = () => { const h = R.hands.held(); return h?.kind === 'extinguisher' ? h : null; };
  const down = () => g.keys.has('KeyF') || g.keys.has('Mouse0');
  function start() {
    const h = held();
    if (!h || R.hands.busy) return !!h;
    if ((h.data.charge ?? 100) <= 0) { R.toast('Баллон пуст', 'X — поставить'); R.sfx('ui', {kind: 'deny', gain: 0.3}); return true; }
    if (st.on) return true;
    st.on = true; st.t = 0; st.due = 0.12; st.hit = 0;
    const aim = K([0.165, -0.150, -0.40], [-0.10, 0.03, -0.99], [0.97, 0.22, -0.08]);
    return R.hands.ctx.play(keysMove({
      clip: 'spray', s: 0.62, at: 0.5, R: [{t: 0, rest: true}, {t: 0.32, ...aim, k: 0.6}, {t: 0.66, ...aim, k: 0.6}, {t: 1, rest: true}],
      loop: () => st.on && down() && held() === h,
      end: () => { if (st.on) stop(); },
    }));
  }
  function stop() { if (!st.on) return; st.on = false; R.sfx('daily_foam_end', {gain: 0.4}); }
  /** What a burning vehicle has left of its fire, for its flames (squads/burn.mjs): 0 … 1. */
  function heatOf(id) { const f = R.st.daily?.fires?.find((x) => x.car === id); return f ? (f.out ? 0 : f.heat) : 1; }
  return {
    st, start, stop, heatOf, held,
    step(dt) {
      if (!st.on) { st.power = Math.max(0, st.power - dt * 5); return; }
      if (!held() || !down()) { stop(); return; }
      st.t += dt;
      if (st.t < 0.16) return;
      st.power = Math.min(1, st.power + dt * 6);
      st.due -= dt;
      if (st.due > 0) return;
      st.due += 0.2;
      const {eye, dir} = R.eyeDir(), r = R.act('fire_spray', {dir, s: 0.2}, null, 9, {quiet: true});
      if (!r.ok) { if (r.reason) R.toast(r.reason[0].toUpperCase() + r.reason.slice(1)); stop(); return; }
      st.charge = r.charge; st.hit = r.hit ? g.t : st.hit;
      if (r.hit) {
        const c = R.vehicles.byId(r.hit.car);
        if (c) { const u = R.game.frameUp(g.frame), p = mad(c.pos, u, 1.0); R.dust.emit({p, v: scale(u, 1.4), n: 7, spread: 1.3, size: 0.55, life: 1.6, kind: 'foam', jitter: 0.8}); }
      }
      if (r.charge <= 0) { R.toast('Баллон пуст', 'повесьте его на место'); stop(); }
      void eye;
    },
    /** The jet, for this picture. */
    draw(eye, camQ, dt) {
      if (st.power <= 0.02) return;
      const h = held();
      if (!h) return;
      const rig = R.hands.rig;
      rig.holder.updateWorldMatrix(true, false);
      horn.set(HORN[0] + 0.065, HORN[1], HORN[2]).applyMatrix4(rig.holder.matrixWorld);
      D.set(0, 0, -1).applyQuaternion(camQ);
      const u = R.game.frameUp(g.frame), p = [eye[0] + horn.x, eye[1] + horn.y, eye[2] + horn.z], body = g.pose ? [0, 0, 0] : g.frame.dirToSys(g.body.vel);
      // To the point three metres before the eyes: the horn is beside them.
      const to = [D.x * 4 - horn.x, D.y * 4 - horn.y, D.z * 4 - horn.z], L = Math.hypot(...to) || 1, v = add(body, mad([to[0] / L * 9.5, to[1] / L * 9.5, to[2] / L * 9.5], u, 0.5));
      st.acc = (st.acc ?? 0) + dt * 190 * st.power;
      const n = Math.min(10, Math.floor(st.acc)); st.acc -= n;
      if (n > 0) R.dust.emit({p, v, n, spread: 0.75, size: 0.10, life: 0.62, kind: 'foam', jitter: 0.02});
    },
    fact(f) {
      const d = f.data ?? f;
      if (f.kind === 'fire_out') {
        R.sfx('daily_fire_out', {gain: 0.9, at: d.at});
        const u = R.game.frameUp(g.frame);
        R.dust.emit({p: mad(d.at, u, 0.4), v: scale(u, 1.8), n: 40, spread: 1.7, size: 0.8, life: 2.4, kind: 'foam', jitter: 1.1});
        R.toast('Потушено', d.thing ? 'рядом лежит уцелевшая батарея' : '', 4);
      }
    },
    voices(T) { if (st.power > 0.05) T.daily_foam = {gain: 0.32 * st.power}; void water; },
  };
}
void THREE; void cyl;
