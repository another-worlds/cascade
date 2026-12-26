// The guards of «Тишина» as they are drawn: armed figures that walk where the
// core says (region_state().prison.guards: feet in the place's metres, a yaw,
// a pace, a duty, how much they have noticed). The visor tells what a guard
// thinks: blue calm, amber looking at you, red after you. The one of the
// haulage hall carries a lamp; its cone is where he sees best.
import * as THREE from 'three';
import {model, glowing} from '../../models.mjs';

const CALM = new THREE.Color(0.35, 0.8, 1), WARY = new THREE.Color(1, 0.66, 0.12), HOT = new THREE.Color(1, 0.14, 0.08);
const PLATE = new THREE.MeshStandardMaterial({color: 0xb7c1c9, roughness: 0.45, metalness: 0.12});
const SUIT = new THREE.MeshStandardMaterial({color: 0x24303b, roughness: 0.78, metalness: 0.05});
const TAU = Math.PI * 2, STRIDE = 1.5;

/** One guard: legs from the hip and the knee, the upper body on the hips, the rifle low across the chest. */
function buildGuard(lamp) {
  const g = new THREE.Group(), visor = glowing(1, 1, 1);
  g.name = 'guard';
  const {parts} = model('gunman', {visor, plate: PLATE, suit: SUIT});
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.105, 0.92, 0); g.add(hip);
    const thigh = parts.thigh.clone(true); thigh.position.set(0, 0, 0); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -0.46, 0); hip.add(knee);
    const shin = parts.shin.clone(true); shin.position.set(0, 0, 0); knee.add(shin);
    return {hip, knee};
  });
  const upper = new THREE.Group(); upper.position.set(0, 0.92, 0); g.add(upper);
  for (const o of [parts.torso, parts.head, parts.arms]) { o.position.y -= 0.92; upper.add(o); }
  const f = {group: g, legs, upper, head: parts.head, arms: parts.arms, visor, pos: null, from: [0, 0, 0], to: [0, 0, 0], yawA: 0, yawB: 0, yaw: 0, ph: 0, amp: 0, t0: 0, aim: 0, meter: 0, duty: 'post', cone: null, spot: null};
  if (lamp) {
    // A light at the shoulder and the beam in the dusty air.
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.5, 9, 28, 1, true).translate(0, -4.5, 0).rotateX(Math.PI / 2), beamMaterial(9));
    beam.position.set(0.13, 0.5, -0.12); beam.rotation.x = -0.1; beam.renderOrder = 3; beam.userData.noCast = true;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 14).rotateY(Math.PI), glowing(1, 0.95, 0.82, 2.4)); lens.position.set(0.13, 0.5, -0.125);
    const s = new THREE.SpotLight(0xfff0d6, 70, 22, 0.42, 0.6, 1.6); s.position.set(0.13, 0.5, -0.15); s.target.position.set(0.13, -0.45, -9);
    upper.add(beam, lens, s, s.target);
    f.cone = beam; f.spot = s;
  }
  f.meshes = [];
  g.traverse((o) => { o.userData.keep = true; if (o.isMesh) f.meshes.push(o); });
  return f;
}
/** Light in dusty air: thick at the lamp, gone at its end. */
export function beamMaterial(len, color = 0xfff0d6, k = 0.16) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: {uC: {value: new THREE.Color(color)}, uK: {value: k}, uL: {value: len}},
    vertexShader: /* glsl */`varying float vZ; varying vec3 vN; varying vec3 vV; uniform float uL;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() { vZ = clamp(-position.z / uL, 0.0, 1.0); vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`varying float vZ; varying vec3 vN; varying vec3 vV; uniform vec3 uC; uniform float uK;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
#include <logdepthbuf_fragment>
  // At the cone's very edge the numbers run a little out of their bounds, and a root of less than nothing is a black dot.
  float e = max(abs(dot(normalize(vN), normalize(vV))), 1e-4), a = uK * pow(e, 1.6) * pow(clamp(1.0 - vZ, 1e-4, 1.0), 1.5) * smoothstep(0.15, 1.2, length(vV));
  gl_FragColor = vec4(uC * a, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
}

const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

export function createGuards(R) {
  const {g, view} = R, built = view.built.prison;
  const root = new THREE.Group(); root.name = 'prison-guards'; root.visible = false; root.userData.keep = true; root.userData.rooms = 'moving';
  built.group.add(root);
  const list = new Map();
  for (const s of g.places.prison.spots) {
    if (s.kind !== 'guard') continue;
    built.people?.show(s.id, false);
    // Who walks a round there is hidden by standing far away.
    const p = built.people?.byId?.[s.id]?.person; if (p?.way) Object.assign(p, {way: null, x: 1e6, z: 1e6, pose: 0, amp: 0});
    const f = buildGuard(!!s.lamp);
    root.add(f.group); list.set(s.id, f);
  }
  let stT = -1, period = 0.2;
  const tint = new THREE.Color();

  /** Where each one is at this moment: between the last two words of the core. */
  function step(dt, near) {
    root.visible = near;
    if (!near) { for (const f of list.values()) f.pos = null; return; }
    const S = R.st.prison;
    if (R.stT !== stT) {
      if (stT >= 0) period = Math.min(0.5, Math.max(0.05, R.stT - stT));
      stT = R.stT;
      for (const n of S?.guards ?? []) {
        const f = list.get(n.id);
        if (!f) continue;
        const far = !f.pos || Math.hypot(n.pos[0] - f.pos[0], n.pos[1] - f.pos[1], n.pos[2] - f.pos[2]) > 4;
        f.from = far ? n.pos.slice() : f.pos.slice(); f.to = n.pos; f.yawA = far ? n.yaw : f.yaw; f.yawB = n.yaw;
        f.t0 = g.t; f.v = n.v; f.duty = n.duty; f.meter = n.meter;
        if (far) f.pos = n.pos.slice();
      }
    }
    // Behind the rock of another floor nobody is drawn.
    const eye = g.frames.prison.toLocal(R.game.eyeWorld());
    for (const f of list.values()) {
      if (!f.pos) continue;
      const k = Math.min(1.2, (g.t - f.t0) / period), was = f.pos;
      f.group.visible = Math.abs(was[1] + 1.6 - eye[1]) < 3.6 || (was[1] > -1 && eye[1] > 0) || Math.hypot(was[0] - eye[0], was[2] - eye[2]) < 14;
      const x = f.from[0] + (f.to[0] - f.from[0]) * k, y = f.from[1] + (f.to[1] - f.from[1]) * Math.min(1, k), z = f.from[2] + (f.to[2] - f.from[2]) * k;
      const v = dt > 0 ? Math.hypot(x - was[0], z - was[2]) / dt : 0;
      f.pos = [x, y, z];
      // No sun below, no shadows of it.
      const dark = y < -2;
      if (dark !== f.dark && f.meshes[0].userData.shadowSet) { f.dark = dark; for (const m of f.meshes) { m.userData.casts ??= m.castShadow; m.castShadow = !dark && m.userData.casts; } }
      f.yaw = f.yawA + wrap(f.yawB - f.yawA) * Math.min(1, k);
      f.speed = (f.speed ?? 0) + (Math.min(6, v) - (f.speed ?? 0)) * Math.min(1, dt * 8);
      pose(f, dt);
    }
  }
  function pose(f, dt) {
    const v = f.speed, run = Math.min(1, Math.max(0, (v - 2.2) / 2)), down = f.duty === 'down';
    f.ph = (f.ph + v * dt / (STRIDE * (1 + 0.5 * run)) * TAU) % TAU;
    f.amp += (Math.min(1, v / 1.1) - f.amp) * Math.min(1, dt * 7);
    f.fall = Math.max(0, Math.min(1, (f.fall ?? 0) + (down ? dt * 1.7 : -dt * 2)));
    const e = f.fall * f.fall * (3 - 2 * f.fall);
    f.group.position.set(f.pos[0], f.pos[1] + 0.012 * f.amp * Math.sin(f.ph * 2) + e * 0.18, f.pos[2]);
    f.group.rotation.set(e * (Math.PI / 2 - 0.05), f.yaw, 0, 'YXZ');
    const [a, b] = f.legs;
    for (const [L, o] of [[a, 0], [b, Math.PI]]) {
      const s = Math.sin(f.ph + o), c = Math.cos(f.ph + o);
      L.hip.rotation.x = f.amp * (0.42 + 0.34 * run) * s + 0.04 * f.amp;
      L.knee.rotation.x = 0.05 + f.amp * (0.10 + (0.85 + 0.5 * run) * Math.pow(Math.max(0, c), 1.6));
    }
    const slow = Math.sin(g.t * 0.6 + f.yawB), calm = f.duty === 'post' || f.duty === 'lead' || f.duty === 'back';
    f.aim += ((calm ? 0.12 : f.duty === 'chase' ? 0.55 : 0.8) - f.aim) * Math.min(1, dt * 5);
    f.upper.rotation.set(-0.05 - 0.14 * run, 0.06 * f.amp * Math.sin(f.ph), 0);
    f.head.rotation.y = calm ? 0.35 * slow * (1 - 0.7 * f.amp) : 0;
    f.arms.rotation.x = -0.9 * (1 - f.aim) + 0.03 * f.amp * Math.sin(f.ph * 2);
    const hot = f.duty === 'chase';
    tint.copy(CALM).lerp(WARY, Math.min(1, (f.meter ?? 0) * 2.2 + (f.duty === 'search' ? 1 : 0)));
    if (hot) tint.copy(HOT);
    f.visor.color.copy(tint).multiplyScalar(down ? 0.1 : hot ? 1.5 : 1.15);
  }
  /** Boxes the body cannot walk through, unless it is in one already. */
  const cols = [];
  R.ground.addColliders((x0, z0, x1, z1, frame) => {
    cols.length = 0;
    if (frame.id !== 'prison' || !root.visible) return cols;
    const b = g.body.pos;
    for (const f of list.values()) {
      const p = f.pos;
      if (!p || f.duty === 'down' || p[0] < x0 - 1 || p[0] > x1 + 1 || p[2] < z0 - 1 || p[2] > z1 + 1 || Math.abs(p[1] - b[1]) > 2) continue;
      if (Math.abs(p[0] - b[0]) < 0.56 && Math.abs(p[2] - b[2]) < 0.56) continue;
      cols.push({type: 'box', min: [p[0] - 0.24, p[1], p[2] - 0.24], max: [p[0] + 0.24, p[1] + 1.8, p[2] + 0.24], id: 'guard'});
    }
    return cols;
  });
  /** How one who fell lies (region/folk.mjs). */
  function lying(id) {
    const f = list.find((x) => x.id === id), F = R.g.frames[place];
    return f?.duty === 'down' && F ? {feet: F.toSys(f.pos), to: F.dirToSys([Math.sin(f.yaw), 0, Math.cos(f.yaw)]), up: F.dirToSys([0, 1, 0])} : null;
  }
  return {list, root, step, lying};
}
