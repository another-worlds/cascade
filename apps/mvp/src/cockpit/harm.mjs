// What a hit and a broken part do to the ship as the pilot sees it: the
// shield lights up on the side that was struck, a hit through it throws
// sparks and shakes the glass, the lamps flicker, a worn power block and an
// open hull smoke and tear the screens (screens.mjs). Two alarm bars on the
// dash: red — act now, amber — know it; dark while all is well. And the
// dust that the engines raise from the ground of the moon.
import * as THREE from 'three';
import {facing, EYE} from '../ship.mjs';
import {MODE, MOON_C} from '../game/frames.mjs';
import {add, sub, dot, norm, mad, cross, dist, clamp, qrot} from '../game/math.mjs';
import {SUN_DIR} from '../planet.mjs';
import {createParticles} from './particles.mjs';

const rnd = (a = -1, b = 1) => a + Math.random() * (b - a);
/** Where the cockpit sparks: under the dash's wings, by the centre screens, overhead. */
const FAULTS = [[-0.52, 0.56, -5.78], [0.52, 0.56, -5.78], [-0.2, 0.44, -5.86], [0.24, 0.44, -5.86], [0.34, 1.72, -5.2]];
const SUN = norm(SUN_DIR);

export function createHarm({game, view, work, C, screens, controls, impacts}) {
  const g = game.g, W = work.W, group = view.ship.group;
  const P = createParticles(group, {name: 'cockpit-fx', streaks: 220, puffs: 72, order: 5});

  // ---- the alarm bars at both sides of the display's foot
  const bars = [[-13.4, 0xff3a30], [13.4, 0xffab2e]].map(([az, color]) => {
    const f = facing(az, -17.2, 0.735);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.02, 0.016), new THREE.MeshStandardMaterial({color: 0x23282d, roughness: 0.5, metalness: 0.2}));
    body.position.set(...f.pos); body.quaternion.copy(f.quaternion);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.012), new THREE.MeshBasicMaterial({color, toneMapped: false}));
    lens.position.z = 0.0085;
    body.add(lens); body.name = 'cockpit-alarm';
    group.add(body);
    return {lens, base: new THREE.Color(color), k: -1};
  });
  function light(b, k) { if (Math.abs(b.k - k) < 0.01) return; b.k = k; b.lens.material.color.copy(b.base).multiplyScalar(0.09 + 1.25 * k); }

  // ---- the shield's shell
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    uniforms: {uDir: {value: new THREE.Vector3(0, 0, -1)}, uK: {value: 0}, uT: {value: 0}},
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vP;
      void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uDir; uniform float uK; uniform float uT; varying vec3 vP;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p = normalize(vP);
        float a = acos(clamp(dot(p, uDir), -1.0, 1.0));
        // A cell pattern that is lit in a ring running away from the hit.
        vec2 q = vec2(atan(p.x, -p.z) * 9.0, p.y * 11.0); q.x += mod(floor(q.y), 2.0) * 0.5;
        vec2 f = abs(fract(q) - 0.5); float cell = smoothstep(0.36, 0.5, max(f.x, f.y));
        float age = 1.0 - uK;
        float ring = exp(-pow((a - age * 1.7) * 3.6, 2.0)), core = exp(-a * a * 5.0) * uK;
        float k = (ring * 0.55 + core) * uK * (0.25 + 0.75 * cell);
        if (k < 0.004) discard;
        gl_FragColor = vec4(vec3(0.32, 0.74, 1.0) * k * 1.5, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  }));
  shell.name = 'cockpit-shield'; shell.scale.set(8.5, 7, 13); shell.visible = false; shell.frustumCulled = false; shell.renderOrder = 4;
  shell.userData.noCast = true;
  group.add(shell);

  // ---- hits and faults
  let seen = null, flick = 0, nextFault = 4, nextSmoke = 0, warmth = 0;
  const DOWN = [0, -6, 0];
  function sparks(at, n, t) {
    for (let i = 0; i < n; i++) P.streak(t + rnd(0, 0.12), at, [rnd() * 1.1, rnd(0.1, 1.7), rnd(0.2, 1.6)], {life: rnd(0.25, 0.8), size: 0.0022, long: 0.012, color: i % 4 ? [1, 0.72, 0.34] : [0.75, 0.9, 1], a: 2.6, acc: DOWN, drag: 1});
    P.puff(t, at, [rnd() * 0.08, 0.22, 0.12], {life: 1.8, size: 0.035, grow: 4, color: [0.34, 0.35, 0.36], a: 0.3, drag: 0.6});
  }
  function fault(n = 16) {
    const at = FAULTS[Math.floor(Math.random() * FAULTS.length)];
    sparks(at, n, g.t);
    flick = Math.max(flick, 0.5);
    W.sfx?.('cockpit', {kind: 'spark', gain: 0.5});
  }
  function struck(s) {
    if (s.absorbed) {
      shell.material.uniforms.uDir.value.set(...norm([s.from[0] / 8.5, s.from[1] / 7, s.from[2] / 13]));
      shell.material.uniforms.uK.value = 1;
      controls.shake(0.28);
      W.sfx?.('cockpit', {kind: 'shield', gain: 0.5});
    } else {
      controls.shake(0.8); screens.jolt(0.35); flick = 0.8;
      fault(26); if (Math.random() < 0.5) fault(14);
      W.sfx?.('cockpit', {kind: 'hull', gain: 0.8});
    }
  }

  function step(dt) {
    const S = game.ship, Y = W.st.systems;
    if (!Y) return;
    if (seen == null || Y.struck.n < seen) seen = Y.struck.n;
    if (Y.struck.n > seen) { seen = Y.struck.n; if (S.t - Y.struck.t < 1.5) struck(Y.struck); }
    const low = Math.min(...Y.hull), sick = Math.max(low < 40 ? (40 - low) / 40 : 0, S.power < 60 ? (60 - S.power) / 60 : 0);
    if (nextFault > g.t + 30) nextFault = g.t + 4;
    if (sick > 0.15 && S.powerOn && g.t > nextFault) { nextFault = g.t + 2.5 + (1 - sick) * 12 * Math.random(); fault(6 + Math.round(sick * 14)); }
    // Smoke from under the wings of the dash, thin enough to fly through.
    if (nextSmoke > g.t + 5) nextSmoke = 0;
    if (sick > 0.45 && g.t > nextSmoke) {
      nextSmoke = g.t + 0.34 - sick * 0.18;
      const k = low < S.power ? 1 : 0, at = FAULTS[k ? 1 : 0];
      P.puff(g.t, [at[0] + rnd() * 0.06, at[1] + 0.1, at[2]], [(k ? 0.05 : -0.05) + rnd() * 0.03, 0.26, 0.05], {life: 2.6, size: 0.05, grow: 4.2, color: [0.3, 0.31, 0.33], a: 0.16 + 0.12 * sick, drag: 0.35});
    }
    flick = Math.max(0, flick - dt * 1.8);
    C.flicker = flick > 0 ? 1 - flick * (0.35 + 0.65 * Math.random()) : 1;
    dust(dt);
  }

  // ---- the dust under the engines, on the open ground of the moon
  let owed = 0;
  function dust(dt) {
    const S = game.ship;
    if (S.mode !== MODE.flight || S.clear > 24 || dist(S.pos, MOON_C) > 340_000) { owed = 0; return; }
    const up = norm(sub(S.pos, MOON_C)), pad = S.over >= 0, k = (1 - S.clear / 24) ** 1.4 * (0.4 + 0.6 * Math.max(0, g.flight[1])) * (pad ? 0.35 : 1);
    owed += dt * 70 * k;
    const Pw = impacts.particles, foot = mad(S.pos, up, -(S.clear + 3.4)), x = norm(cross(qrot(S.q, [0, 0, -1]), up)), y = cross(up, x);
    const L = (0.12 + Math.max(0, dot(SUN, up))) * Math.min(1.2, view.sun.intensity / 3.2);
    while (owed >= 1) {
      owed -= 1;
      const a = rnd(0, 6.283), r = rnd(3, 8), out = add(x.map((v) => v * Math.cos(a)), y.map((v) => v * Math.sin(a)));
      Pw.P.puff(g.t, Pw.at(mad(foot, out, r)), mad(out.map((v) => v * rnd(5, 15) * (0.5 + 0.5 * k)), up, rnd(0.4, 2)),
        {life: rnd(1.2, 2.8), size: rnd(0.6, 1.2), grow: 5, color: [0.62 * L, 0.6 * L, 0.57 * L], a: 0.34, acc: up.map((v) => -v * 0.9), drag: 0.8});
    }
  }

  const white = new THREE.Color(1, 0.96, 0.9), red = new THREE.Color(1, 0.12, 0.08), tint = new THREE.Color();
  function draw(eye, dt) {
    P.draw(g.t);
    const u = shell.material.uniforms;
    if (u.uK.value > 0) u.uK.value = Math.max(0, u.uK.value - dt * 1.7);
    shell.visible = u.uK.value > 0; u.uT.value = g.t;
    // The bars and the cabin's light: a slow red breath while something must be done at once.
    const A = C.alerts, awake = C.boot >= 1 && game.ship.powerOn, beat = 0.5 + 0.5 * Math.sin(g.t * 9);
    const amber = awake && A.list.some((x) => x.level === 1);
    const test = C.boot > 0.3 && C.boot < 0.7 ? 1 : 0; // the start lights both for a moment
    light(bars[0], Math.max(test, awake && A.red ? 0.35 + 0.65 * beat : 0)); light(bars[1], Math.max(test, amber ? 0.7 : 0));
    warmth += ((awake && A.red ? 1 : 0) - warmth) * Math.min(1, dt * 5);
    const lamp = view.ship.lights?.cockpit;
    if (lamp) {
      const base = 2.6 * (view.ship.state.interior ?? 1), on = game.ship.powerOn ? 0.22 + 0.78 * clamp(C.boot * 1.6 - 0.3, 0, 1) : 0.12;
      lamp.color.copy(tint.copy(white).lerp(red, warmth * (0.25 + 0.4 * beat)));
      lamp.intensity = base * on * (C.flicker * 0.7 + 0.3);
    }
  }
  void EYE;
  return {step, draw, fault, struck, shell, P, bars};
}
