// The cooling loop: a radiator that opens like a wing, two gas struts take it
// over. Between the valves is a glass where the coolant runs past a little
// rotor: what stands still there is what is broken. Under the wing, on a plate
// of its own, are the two sockets of the probes; from outside nothing tells
// that they are there. The red slider is the pump; two bayonet valves (pressed
// in, then a quarter turn) shut the pipes before a wet unit comes out.
import {THREE, C, DEG, PI, glass, once, part, lerp, clamp} from './common.mjs';
import * as LOOK from '../diag-look/cooler.mjs';
import {diag_panel} from '../diag-look/panel.mjs';

const TOP = 0.158, FACE = 0.062, A = [0.216, -0.130, 0.0405], WING = [0.216, -0.120, -0.0085], UP = new THREE.Vector3(0, 1, 0);
/** The panel under the wing: the middle of its plate, the mouths of the two sockets. */
const PANEL = [-0.159, -0.071], SOCKET = {a: [-0.174, -0.046, 0.03], b: [-0.174, -0.102, 0.03]};
export default {
  id: 'cooler', eye: [0, 0.44, 1.25], look: [0, -0.06, 0.08], size: 0.28,
  tape: {w: 0.262, d: 0.105},
  feel: {valve: 'twist', wing: 'strut', power: 'roll', lock: 'ratchet'},
  build(B) {
    const {grip} = B;
    B.mesh('base', LOOK.base);
    const panel = B.mesh('panel', diag_panel, B.root, [PANEL[0], PANEL[1], 0]);
    [grip.a, grip.b] = [SOCKET.a, SOCKET.b].map(([x, y, z]) => B.hand(panel, [x - PANEL[0], y - PANEL[1], z], 0.028)); // the panel lights up under the dot, not the whole frame
    // The glass: the coolant, its bubbles and the rotor.
    const pipe = B.mesh('coolant', LOOK.coolant);
    const bubbles = B.mesh('bubbles', (k) => { for (let i = -3; i < 3; i++) { k.add(new THREE.SphereGeometry(0.0046, 10, 8), C.white, {p: [i * 0.048 + 0.012, -0.2145, 0.0535]}); k.add(new THREE.SphereGeometry(0.0032, 8, 6), C.white, {p: [i * 0.048 + 0.03, -0.219, 0.0585]}); } });
    const g0 = new THREE.Mesh(once('node:cooler:glass', () => new THREE.CylinderGeometry(0.0185, 0.0185, 0.29, 26, 1, true).rotateZ(PI / 2)), glass()); g0.position.set(0, -0.225, 0.046); g0.userData.noCast = true; B.root.add(g0);
    const rotorG = B.group(B.root, [0, -0.225, 0.031]);
    B.mesh('rotor', LOOK.rotor, rotorG);
    // The slider of the pump.
    const slider = B.mesh('slider', LOOK.slider, B.root, [0.18, -0.307, 0.034]);
    grip.power = B.hand(slider, [0, 0, 0.042], 0.05);
    // The two valves: pressed, then turned; they come after the wing.
    const taps = [], valves = [-1, 1].map((s) => {
      const g = B.group(B.root, [s * 0.205, -0.225, 0.043]), m = B.mesh('valve', LOOK.valve, g);
      taps.push(B.hand(m, [0.036, 0, 0.032], 0.05)); // the hand holds the end of its lever
      return g;
    });
    // The wing.
    const wing = B.group(B.root, [0, TOP, FACE]), skin = B.mesh('wing', LOOK.wing, wing);
    grip.steps.push(B.hand(skin, [0, -0.2865, 0.040], 0.075), ...taps);
    const struts = [-1, 1].map((s) => ({s, c: B.mesh('cyl', LOOK.strut_cyl), rod: B.mesh('rod', LOOK.strut_rod)}));
    const w = new THREE.Vector3(), d = new THREE.Vector3();
    // The nuts on both sides of the sensor.
    const nuts = [-1, 1].map((s, i) => {
      const g = B.group(B.root, [0.11 + s * 0.052, -0.075, 0.03]), m = B.mesh('nut', LOOK.nut, g);
      grip.locks.push(B.hand(m, [0, 0, 0.024], 0.028));
      return {g, x: 0.11 + s * 0.052, s, i};
    });
    B.unit('filter', LOOK.filter, B.root, [-0.11, 0.036, 0.031], [0, 0.02, 0.15], {grab: [0, 0, 0.042], lie: [-0.3, 0.25, 0], big: 0.06});
    B.unit('sensor', LOOK.sensor, B.root, [0.11, -0.075, 0.032], [0, 0.03, 0.14], {grab: [0, 0, 0.022], lie: [-0.4, 0.35, 0], big: 0.05});
    B.unit('fuse', LOOK.fuse, B.root, [0.138, 0.06, 0.014], [0, 0.02, 0.13], {grab: [0, 0, 0.028], lie: [-0.35, 0.2, 0]});
    let turn = 0, flow = 0, was = 0;
    return {
      pose(S) {
        const [wk, v0, v1] = S.k, h = S.hurt, ang = 104 * DEG * wk + h * 0.055;
        valves.forEach((g, i) => { const k = i ? v1 : v0, press = Math.sin(PI * clamp(k * 1.25)) * 0.9; g.position.z = 0.043 - 0.0095 * press; g.rotation.z = PI / 2 * part(k, 0.25, 1); });
        wing.rotation.x = -ang; wing.rotation.z = h * 0.03; wing.position.y = TOP - h * 0.006;
        for (const q of struts) {
          w.set(q.s * WING[0], WING[1], WING[2]).applyEuler(wing.rotation).add(wing.position); d.set(w.x - q.s * A[0], w.y - A[1], w.z - A[2]).normalize();
          q.c.position.set(q.s * A[0], A[1], A[2]); q.c.quaternion.setFromUnitVectors(UP, d); q.rod.position.copy(w); q.rod.quaternion.setFromUnitVectors(UP, d.negate());
        }
        slider.position.x = lerp(0.02, 0.18, S.on);
        nuts.forEach((n) => { const k = S.l[n.i] ?? 0; n.g.rotation.x = -k * 280 * DEG; n.g.position.x = n.x + n.s * 0.021 * part(k, 0.3, 1); });
        // The coolant runs as strong as the loop is well.
        const want = S.on * (1 - Math.max(v0, v1)) * (S.flow ?? 1), dt = clamp(S.t - was, 0, 0.1); was = S.t;
        flow += (want - flow) * Math.min(1, dt * 3); turn += dt * flow * 9;
        rotorG.rotation.z = -turn; bubbles.position.x = (turn * 0.022) % 0.048;
        pipe.visible = true;
      },
      strip: {on: skin, p: [0.150, -0.2865, 0.0334], w: 0.126, h: 0.026}, smoke: [0.08, 0.14, 0.1], spark: [0.2, -0.2, 0.06],
    };
  },
};
