// The people of the places (stage 7, models/make_people.py): seven figures,
// each in two sizes (near, far), posed on the graphics card. A vertex knows
// its limb and how far along the two joints it lies; an instance brings its
// pose, its colours and the light of the spot it stands at.
//
//   makePeople(d, group, {y, light}) → {update(t, eye), count}
//     d.stand  [[x, z, yaw, pose, figure]]   d.walk  [{a, b, n, v}]
//     A figure's name with «+suit» («docker+suit») wears a suit for the
//     outside: padded, a helmet with a dark visor, a pack on the back.
//     light(x, y, z) → {c: [r, g, b], d: [x, y, z], sun}   the baked light there, or null
//
// The crowds of the first places stop nobody. Who is hurt and who is dead the
// core says (region/folk.mjs, ADR 0095); here a figure only falls and lies.
import * as THREE from 'three';
import {cached} from './places.mjs';
import {bakedLight} from './kit.mjs';
import {withDark} from './region/daily/dark.mjs';
import {fileBytes} from './files.mjs';
import binUrl from '../models/people.bin';
import head from '../models/people.json';

let bin = null;
/** Fetch the figures, before the places are built. */
export async function loadPeople() { bin = await fileBytes(binUrl); }

export const POSES = ['stand', 'walk', 'folded', 'sit', 'talk', 'lean', 'work', 'tablet', 'duck', 'call', 'down', 'face', 'slump', 'droop'];
/** The dead: on the back, on the face, over a table, on a seat. */
export const DEAD = {down: 10, face: 11, slump: 12, droop: 13};
/** Every crowd that was made: {root, d, list, alarm, t, redress}. `alarm` {x, z, left}: a shot near that point, seconds of fear left. */
export const crowds = [];
const TAU = Math.PI * 2;
/** Metres walked in one full step cycle. */
const STRIDE = 1.42;
/** Nearer than this the full figure is drawn. */
const NEAR = 11, FAR = 75;

// Linear colours; the first four lists are what an instance chooses from.
const TOPS = [[0.055, 0.06, 0.068], [0.035, 0.055, 0.10], [0.27, 0.10, 0.045], [0.33, 0.215, 0.09], [0.105, 0.11, 0.055], [0.42, 0.375, 0.30], [0.045, 0.125, 0.13], [0.135, 0.08, 0.052], [0.215, 0.215, 0.21], [0.15, 0.032, 0.04]];
const LEGS = [[0.035, 0.036, 0.04], [0.06, 0.055, 0.05], [0.035, 0.045, 0.07], [0.12, 0.10, 0.075], [0.075, 0.08, 0.06]];
const SKIN = [[0.50, 0.29, 0.20], [0.40, 0.22, 0.14], [0.27, 0.135, 0.08], [0.13, 0.06, 0.036], [0.58, 0.36, 0.26]];
const HAIR = [[0.012, 0.010, 0.009], [0.045, 0.024, 0.013], [0.022, 0.013, 0.009], [0.20, 0.19, 0.18], [0.24, 0.14, 0.055], [0.15, 0.042, 0.016]];
const ACCENT = [[0.66, 0.20, 0.035], [0.60, 0.42, 0.05], [0.55, 0.54, 0.50], [0.05, 0.20, 0.21], [0.35, 0.045, 0.035]];
// boots, eye, gear, dark, pale
const FIXED = [[0.06, 0.036, 0.024], [0.012, 0.011, 0.012], [0.26, 0.26, 0.27], [0.026, 0.027, 0.03], [0.62, 0.62, 0.58]];
const PALETTE = [...TOPS, ...LEGS, ...SKIN, ...HAIR, ...ACCENT, ...FIXED];
const AT = {legs: TOPS.length};
AT.skin = AT.legs + LEGS.length; AT.hair = AT.skin + SKIN.length; AT.accent = AT.hair + HAIR.length; AT.fixed = AT.accent + ACCENT.length;

const v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join(', ')})`;
const J = head.joints, STUFF = head.stuff;

const POSE_GLSL = /* glsl */`
uniform float uPeopleT; uniform vec3 uPeoplePal[${PALETTE.length}];
attribute vec4 aRig;   // limb, stuff, the weights of the two joints
attribute vec4 iPal;   // top, trousers, skin, hair
attribute vec4 iPose;  // pose, phase, accent, how much of the walk
attribute vec4 iL0;    // the light's colour, the sun's share
attribute vec3 iL1;    // where it comes from
varying vec3 vPcol; varying vec3 vPlight; varying float vPsun; varying float vPrough;
void bendX(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; p = o + vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
void bendY(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; p = o + vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c); }
void bendZ(inout vec3 p, inout vec3 n, vec3 o, float a) { float c = cos(a), s = sin(a); p -= o; p = o + vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
void pose(inout vec3 p, inout vec3 n) {
  int limb = int(aRig.x + 0.5), ps = int(iPose.x + 0.5);
  float w1 = aRig.z, w2 = aRig.w, side = (limb == 3 || limb == 5) ? 1.0 : -1.0;
  float ph = iPose.y, amp = iPose.w, t = uPeopleT + ph * 7.0;
  // What nobody notices until it is missing: breath, a shift of weight, a look aside.
  float breath = sin(t * 1.5), slow = sin(t * 0.31) + 0.6 * sin(t * 0.17 + 2.0), look = sin(t * 0.23 + 1.0) * sin(t * 0.11);
  float hip = 0.0, knee = 0.04, sw = 0.05, ab = 0.13, el = 0.24, inn = 0.25, lean = 0.012 * slow, yaw = 0.55 * look, nod = 0.05 * slow, drop = 0.0, tilt = 0.012 * slow;
  if (ps == 1) {
    float f = ph + (side > 0.0 ? 0.0 : PI2 * 0.5), c = cos(f), s = sin(f);
    hip = amp * (0.40 * s + 0.05); knee = 0.05 + amp * (0.10 + 0.95 * pow(max(0.0, c), 1.6));
    sw = 0.05 - amp * 0.36 * s; el = 0.24 + amp * (0.18 - 0.16 * s); inn = 0.15;
    lean = -0.045 * amp; yaw = 0.18 * look; drop = -amp * (0.012 + 0.030 * sin(ph) * sin(ph)); tilt = amp * 0.03 * cos(ph);
  } else if (ps == 2) {
    // Arms folded.
    sw = 0.42; ab = 0.10; el = 1.62 + 0.02 * breath; inn = side > 0.0 ? 1.12 : 0.92; lean = 0.03; hip = side * 0.03;
    if (side < 0.0) sw = 0.50;
  } else if (ps == 3) {
    hip = 1.50; knee = 1.45 + side * 0.10; drop = -0.352; sw = 0.52; ab = 0.16; el = 0.95; inn = 0.42; lean = 0.05 + 0.02 * slow; nod = -0.12;
  } else if (ps == 4) {
    float g = side > 0.0 ? 1.0 : 0.35;
    sw = 0.30 + g * 0.22 * sin(t * 2.1) * (0.6 + 0.4 * sin(t * 0.7)); el = 1.25 + g * 0.35 * sin(t * 2.7 + 1.0); inn = 0.35 + 0.3 * g * sin(t * 1.9); ab = 0.18; yaw = 0.15 * look; nod = 0.07 * sin(t * 2.2);
    if (side < 0.0) { sw = 0.08; el = 0.35; }
  } else if (ps == 5) {
    // On a handrail with both forearms.
    lean = -0.46; sw = 0.86; el = 1.30; inn = 0.55; ab = 0.20; hip = side > 0.0 ? 0.05 : -0.12; knee = side > 0.0 ? 0.24 : 0.03; nod = -0.16 + 0.05 * slow; yaw = 0.5 * look; drop = -0.012;
  } else if (ps == 6) {
    sw = 0.36 + 0.05 * sin(t * 1.7 + side); el = 1.18 + 0.12 * sin(t * 2.3 + side * 1.7); inn = 0.32; ab = 0.14; lean = -0.10; nod = -0.22 + 0.04 * slow; yaw = 0.15 * look;
  } else if (ps == 7) {
    // A slate on the left forearm.
    sw = side > 0.0 ? 0.40 + 0.04 * sin(t * 3.0) : 0.30; el = side > 0.0 ? 1.50 + 0.05 * sin(t * 4.1) : 1.45; inn = side > 0.0 ? 0.55 : 0.75; ab = 0.12; nod = -0.34; yaw = 0.05 * look;
  } else if (ps == 9) {
    // Speaks into the wristband: the left forearm at the mouth, the right hand points it out (region/law).
    if (side < 0.0) { sw = 0.98 + 0.03 * sin(t * 2.3); el = 1.92; inn = 0.62; ab = 0.16; }
    else { sw = 0.95 + 0.10 * sin(t * 1.9); el = 0.42 + 0.16 * sin(t * 1.9 + 0.6); inn = 0.10; ab = 0.18; }
    yaw = 0.0; nod = -0.10 + 0.03 * sin(t * 5.0); lean = -0.03;
  } else if (ps == 8) {
    // Down on the heels, the arms over the head (amp: how far down).
    float sh = 0.02 * sin(t * 23.0);
    hip = amp * 2.05; knee = 0.04 + amp * 2.3; drop = -amp * 0.56; lean = -amp * 0.62; nod = -amp * 0.45; yaw = 0.0;
    sw = 0.05 + amp * 2.35 + sh; ab = 0.13 + amp * 0.2; el = 0.24 + amp * 1.75; inn = 0.25 + amp * 0.65; tilt = sh * amp;
  }
  if (ps >= 16) {
    // Hands up before a weapon (amp: how far up); 17 stays on the seat.
    float sh = 0.018 * sin(t * 15.0 + side * 2.0) + 0.02 * breath;
    if (ps == 17) { hip = 1.50; knee = 1.45 + side * 0.10; drop = -0.352; }
    sw = mix(ps == 17 ? 0.52 : 0.05, 1.98, amp) + sh; ab = mix(0.13, 0.66, amp); el = mix(ps == 17 ? 0.95 : 0.24, 1.22, amp); inn = mix(0.25, 0.42, amp);
    yaw = 0.0; nod = 0.02 * slow - 0.06 * amp; lean = 0.035 * amp;
  }
  float turn = 0.0, rise = 0.0;
  if (ps >= 10 && ps < 16) {
    // The dead (amp: how far the fall has come). Each lies in a way of their own: one leg bent, one arm out.
    float e = amp * amp * (3.0 - 2.0 * amp), b = sin(amp * PI2 * 0.5), r = sin(ph * 5.0), one = side * r > 0.0 ? 1.0 : 0.0, o1 = r < 0.0 ? 1.0 : 0.0;
    breath = 0.0; lean = 0.0; tilt = 0.0;
    if (ps == 12) {
      hip = 1.50; knee = 1.45 + side * 0.10; drop = -0.352; lean = mix(0.05, -1.12, e); nod = mix(-0.12, 0.25, e); yaw = 0.55 * r * e;
      sw = mix(0.52, 2.36 + 0.14 * one, e); ab = mix(0.16, 0.22 + 0.12 * one, e); el = mix(0.95, 0.75 + 0.30 * one, e); inn = mix(0.42, 0.70 + 0.55 * one, e);
    } else if (ps == 13) {
      hip = 1.50; knee = 1.45 + side * 0.10; drop = -0.352; lean = mix(0.05, -0.62, e); nod = mix(-0.12, -0.75, e); yaw = 0.25 * r * e; tilt = 0.10 * r * e;
      sw = mix(0.52, 0.72, e); ab = mix(0.16, 0.10, e); el = mix(0.95, 0.15, e); inn = mix(0.42, 0.10, e);
    } else {
      // The knees give way first, then the body goes over about its feet.
      bool face = ps == 11 || ps == 15, suit = ps >= 14;
      vec4 l = face ? vec4(0.02, 0.06, suit ? 0.08 : 0.24, 0.24) : vec4(0.08, 0.16, 0.10, 0.42);
      hip = e * (l.x + l.y * one) + 0.85 * b; knee = mix(0.04, l.z + l.w * one, e) + 1.35 * b;
      float h1 = e * (l.x + l.y * o1) + 0.85 * b, k1 = mix(0.04, l.z + l.w * o1, e) + 1.35 * b;
      drop = 0.415 * cos(h1) + 0.5 * cos(h1 - k1) - 0.915;
      if (face) {
        sw = mix(0.05, one > 0.5 ? 2.80 : 0.05, e) + 0.4 * b * (1.0 - one); ab = mix(0.13, one > 0.5 ? 0.55 : 0.34, e); el = mix(0.24, one > 0.5 ? 0.42 : 0.08, e); inn = mix(0.25, 0.35, e);
        yaw = (r > 0.0 ? 1.05 : -1.05) * e; nod = 0.10 * e; tilt = 0.04 * r * e; lean = -0.5 * b; turn = -PI2 * 0.25 * e; rise = (suit ? 0.185 : 0.125) * e;
      } else {
        sw = mix(0.05, one > 0.5 ? -0.16 : 0.20, e) + 0.5 * b; ab = mix(0.13, one > 0.5 ? 0.95 : 0.24, e); el = mix(0.24, one > 0.5 ? 0.12 : 1.42, e); inn = mix(0.25, one > 0.5 ? 0.10 : 1.52, e);
        yaw = 0.75 * r * e; nod = -0.08 * e; tilt = 0.05 * r * e; lean = -0.55 * b; turn = PI2 * 0.25 * e; rise = (suit ? 0.16 : 0.135) * e;
      }
    }
  }
  if (limb == 4 || limb == 5) {
    vec3 S = vec3(side * ${J.shoulder[0].toFixed(3)}, ${J.shoulder[1].toFixed(3)}, ${J.shoulder[2].toFixed(3)}), E = vec3(side * ${J.elbow[0].toFixed(3)}, ${J.elbow[1].toFixed(3)}, ${J.elbow[2].toFixed(3)}), un = vec3(0.0);
    float a = -side * (0.7854 - ab);
    bendZ(p, n, S, a * w1); bendZ(E, un, S, a);
    bendX(p, n, E, el * w2); bendY(p, n, E, side * inn * w2);
    bendX(p, n, S, sw * w1);
  } else if (limb == 2 || limb == 3) {
    bendX(p, n, vec3(side * ${J.knee[0].toFixed(3)}, ${J.knee[1].toFixed(3)}, ${J.knee[2].toFixed(3)}), -knee * w2);
    bendX(p, n, vec3(side * ${J.hip[0].toFixed(3)}, ${J.hip[1].toFixed(3)}, ${J.hip[2].toFixed(3)}), hip * w1);
  } else if (limb == 1) {
    bendX(p, n, ${v3(J.neck)}, nod * w2); bendY(p, n, ${v3(J.neck)}, yaw * w2);
  } else p.z += (p.z > 0.0 ? 1.0 : -1.0) * 0.0025 * breath * smoothstep(1.1, 1.3, p.y);
  float up = limb == 2 || limb == 3 ? 0.0 : limb == 0 ? smoothstep(0.88, 1.12, p.y) : 1.0;
  bendX(p, n, vec3(0.0, 0.95, 0.0), lean * up); bendZ(p, n, vec3(0.0, 0.95, 0.0), tilt * up);
  if (ps == 5 && up < 1.0) p.z += 0.05 * (1.0 - up) * smoothstep(0.2, 0.9, p.y);
  p.y += drop;
  if (ps >= 10 && ps < 16) { bendX(p, n, vec3(0.0), turn); p.y += rise; }
}`;

/** The figures' geometry, once: [figure][lod]. */
function geometries() {
  return cached('geo:people', () => head.figures.map((f) => f.lods.map((l) => {
    const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), n = l.verts;
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), rig = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = l.at + i * 16;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = dv.getInt16(o + k * 2, true) / head.scale; nor[i * 4 + k] = dv.getInt8(o + 8 + k); }
      // Limb and stuff are numbers, the weights are shares of 255: the shader divides.
      rig[i * 4] = dv.getUint8(o + 6); rig[i * 4 + 1] = dv.getUint8(o + 7); rig[i * 4 + 2] = dv.getUint8(o + 12); rig[i * 4 + 3] = dv.getUint8(o + 13);
    }
    const idx = new Uint16Array(l.count);
    for (let i = 0; i < l.count; i++) idx[i] = dv.getUint16(l.index + i * 2, true);
    return {pos, nor, rig, idx};
  })));
}

/** A figure dressed for the outside: its own cloth padded, the head under a helmet, gloves, a pack, a box on the chest. */
function suited({pos, nor, rig, idx}, lod) {
  const st = (n) => STUFF.indexOf(n), skin = st('skin'), dark = st('dark'), boots = st('boots'), P = [], N = [], R = [], I = [], map = new Int32Array(pos.length / 3).fill(-1);
  const keep = (i) => {
    if (map[i] >= 0) return map[i];
    map[i] = P.length / 3;
    const pad = rig[i * 4 + 1] === skin ? 0.009 : rig[i * 4 + 1] === boots ? 0.014 : 0.021;
    for (let a = 0; a < 3; a++) { P.push(pos[i * 3 + a] + nor[i * 4 + a] / 127 * pad); N.push(nor[i * 4 + a]); }
    N.push(0); R.push(rig[i * 4], rig[i * 4 + 1] === skin ? dark : rig[i * 4 + 1], rig[i * 4 + 2], rig[i * 4 + 3]);
    return map[i];
  };
  for (let k = 0; k < idx.length; k += 3) { const t = [idx[k], idx[k + 1], idx[k + 2]]; if (t.some((i) => rig[i * 4] === 1)) continue; I.push(...t.map(keep)); }
  const sheet = (nu, nv, limb, stuff, f) => {
    const base = P.length / 3, w = limb === 1 ? 255 : 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, e = 1e-3, p = f(u, v), a = f(u + e, v), b = f(u - e, v), c = f(u, v + e), d = f(u, v - e);
      const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1;
      P.push(...p); N.push(...n.map((q) => Math.round(q / l * 127)), 0); R.push(limb, st(stuff), w, w);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = b + nu + 1, d = a + nu + 1; I.push(a, b, c, a, c, d); }
  };
  const pw = (x, q) => Math.sign(x) * Math.abs(x) ** q, hi = lod === 0;
  /** A ball pressed into a box (p: how square). */
  const block = (limb, stuff, c, s, p, nu = hi ? 16 : 8, nv = hi ? 8 : 5) => sheet(nu, nv, limb, stuff, (u, v) => { const a = u * TAU, f = Math.PI * (Math.min(0.9999, Math.max(0.0001, v)) - 0.5), k = 2 / p, q = pw(Math.cos(f), k); return [c[0] + pw(Math.sin(a), k) * q * s[0], c[1] + pw(Math.sin(f), k) * s[1], c[2] + pw(Math.cos(a), k) * q * s[2]]; });
  const H = [0, 1.665, -0.008];
  block(1, 'pale', H, [0.158, 0.172, 0.178], 2.5, hi ? 22 : 10, hi ? 14 : 7);
  // The visor lies on the shell and wraps round to the ears.
  sheet(hi ? 16 : 7, hi ? 8 : 4, 1, 'eye', (u, v) => { const q = (v - 0.5) * 2, a = Math.PI - (u - 0.5) * 2 * 1.18 * (1 - Math.abs(q) ** 4) ** 0.25, f = 0.05 + q * 0.56, k = 2 / 2.5, cf = pw(Math.cos(f), k); return [H[0] + pw(Math.sin(a), k) * cf * 0.165, H[1] + pw(Math.sin(f), k) * 0.176, H[2] + pw(Math.cos(a), k) * cf * 0.187]; });
  const ring = (y, r, t, stuff) => sheet(hi ? 20 : 10, hi ? 7 : 4, 0, stuff, (u, v) => { const a = u * TAU, b = v * TAU; return [Math.sin(a) * (r + t * Math.cos(b)), y + t * Math.sin(b), 0.004 + Math.cos(a) * (r + t * Math.cos(b))]; });
  ring(1.49, 0.128, 0.027, 'gear');
  block(0, 'pale', [0, 1.225, 0.232], [0.195, 0.285, 0.105], 7); block(0, 'accent', [0, 1.36, 0.247], [0.2, 0.03, 0.105], 7);
  for (const k of [-1, 1]) { block(0, 'gear', [k * 0.215, 1.2, 0.225], [0.042, 0.23, 0.05], 3.4); if (hi) block(1, 'pale', [k * 0.176, 1.7, -0.05], [0.017, 0.03, 0.05], 5); }
  block(0, 'gear', [0, 1.19, -0.168], [0.11, 0.07, 0.04], 6); if (hi) { block(0, 'accent', [-0.045, 1.205, -0.206], [0.03, 0.02, 0.008], 6, 8, 5); block(0, 'dark', [0.045, 1.195, -0.206], [0.035, 0.035, 0.008], 6, 8, 5); }
  return {pos: new Float32Array(P), nor: new Int8Array(N), rig: new Uint8Array(R), idx: new Uint16Array(I)};
}
/** The geometry of figure number f; those after the seven are the same seven in suits. */
const figureOf = (f) => (f < head.figures.length ? geometries()[f] : cached(`geo:people:suit:${f}`, () => geometries()[f - head.figures.length].map(suited)));

const time = {value: 0};

function peopleMaterial(lit) {
  return cached(`mat:people:${lit}`, () => {
    const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.82, metalness: 0});
    m.name = 'people';
    const pal = PALETTE.map((c) => new THREE.Vector3(...c));
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uPeopleT = time;
      sh.uniforms.uPeoplePal = {value: pal};
      const is = (n) => `st == ${STUFF.indexOf(n)}`;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${POSE_GLSL.replace('float w1 = aRig.z, w2 = aRig.w', 'float w1 = aRig.z / 255.0, w2 = aRig.w / 255.0')}`)
        .replace('#include <beginnormal_vertex>', `vec3 pP = position, objectNormal = normal;
  pose(pP, objectNormal);
  int st = int(aRig.y + 0.5);
  float ci = ${is('top')} ? iPal.x : ${is('legs')} ? iPal.y : ${is('skin')} ? iPal.z : ${is('hair')} ? iPal.w : ${is('accent')} ? iPose.z : ${is('boots')} ? ${AT.fixed}.0 : ${is('eye')} ? ${AT.fixed + 1}.0 : ${is('gear')} ? ${AT.fixed + 2}.0 : ${is('dark')} ? ${AT.fixed + 3}.0 : ${AT.fixed + 4}.0;
  vPcol = uPeoplePal[int(ci + 0.5)];
  vPrough = ${is('eye')} ? 0.12 : ${is('gear')} ? 0.4 : ${is('skin')} ? 0.55 : ${is('hair')} ? 0.6 : 0.86;`)
        .replace('#include <begin_vertex>', `vec3 transformed = pP;
  {
    vec3 wn = normalize(mat3(instanceMatrix) * objectNormal);
    // Less light reaches the feet, the armpits and under the chin.
    float shade = mix(0.72, 1.0, smoothstep(0.0, 0.9, pP.y)) * (0.86 + 0.14 * wn.y);
    vPlight = iL0.rgb * max(vec3(0.12), vec3(1.0 + dot(iL1, wn))) * shade;
    vPsun = iL0.a;
  }`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPcol; varying vec3 vPlight; varying float vPsun; varying float vPrough;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vPcol;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPrough;');
      if (lit) { sh.fragmentShader = bakedLight(sh.fragmentShader, 'vPsun', '    vec3 lm = vPlight * roomLight(-vViewPosition);'); withDark(sh); }
    };
    m.customProgramCacheKey = () => `people:${lit}`;
    return m;
  });
}

/** The soft dark spot under a pair of feet. */
function spotMaterial() {
  return cached('mat:people-spot', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(0.45, 'rgba(0,0,0,0.42)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false});
  });
}

const hash = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Outside everybody wears a suit: the figure under it. */
export const suitOf = (figure) => `${['docker', 'mechanic', 'stoker', 'woman'].includes(figure) ? figure : 'mechanic'}+suit`;

/** Which figures suit a pose when the place names none. */
const PLAIN = head.figures.map((f) => f.name), NAMES = [...PLAIN, ...PLAIN.map((n) => `${n}+suit`)];
// What suits are made of: cream, ochre, grey, orange.
const SUITS = [5, 5, 3, 8, 2];
// A top the colour of the wearer's skin reads as a bare chest: such a person wears the next one.
const bare = (top, skin) => Math.hypot(...TOPS[top].map((v, k) => Math.sqrt(v) - Math.sqrt(SKIN[skin][k]))) < 0.26;
const topFor = (top, skin) => { while (bare(top, skin)) top = (top + 1) % TOPS.length; return top; };

export function makePeople(d, group, {y = 0, light = null} = {}) {
  const list = [];
  const pick = (i, l) => Math.floor(hash(i) * l.length);
  const dress = (i, figure) => ({...looks(i, figure), i0: i});
  const looks = (i, figure) => {
    const f = figure ? NAMES.indexOf(figure) : pick(i * 3.7 + 1, PLAIN);
    if (f < 0) throw new Error(`no such figure: ${figure}`);
    // Workers wear their firms' orange and yellow, the rest what they like.
    const work = ['docker', 'mechanic', 'stoker'].includes(NAMES[f]);
    if (f >= PLAIN.length) { const c = SUITS[pick(i * 1.9 + 2, SUITS)]; return {f, k: 0.97 + hash(i * 5.1) * 0.07, pal: [c, c, AT.skin, AT.hair], accent: AT.accent + pick(i * 6.1 + 6, ACCENT), ph: hash(i * 7.7) * TAU}; }
    return {f, k: 0.95 + hash(i * 5.1) * 0.09, pal: [topFor(pick(i * 1.9 + 2, TOPS), pick(i * 3.1 + 4, SKIN)), AT.legs + pick(i * 2.3 + 3, LEGS), AT.skin + pick(i * 3.1 + 4, SKIN), AT.hair + pick(i * 4.3 + 5, HAIR)], accent: AT.accent + (work ? pick(i * 6.1 + 6, [0, 1, 2]) : pick(i * 6.1 + 6, ACCENT)), ph: hash(i * 7.7) * TAU};
  };
  let i = 0;
  for (const [x, z, yaw, pose = 'stand', figure] of d.stand ?? []) {
    const p = POSES.indexOf(pose);
    if (p < 0) throw new Error(`no such pose: ${pose}`);
    list.push({...dress(i++ + x, figure), x, z, yaw, pose: p, amp: 0});
  }
  for (const w of d.walk ?? []) for (let q = 0; q < w.n; q++) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    // There, a pause with a turn, back, a pause.
    list.push({...dress(i++ + w.a[0], w.figure), way: w, L, leg: L / w.v, rest: 2.4 + hash(i) * 3, at: (q / w.n + hash(i + 0.5) * 0.12) * 2, side: (hash(i * 9.1) - 0.5) * 0.9, pose: 1, amp: 1});
  }
  if (!list.length) return null;
  const root = new THREE.Group();
  root.name = 'people';
  root.position.y = y;
  root.userData.keep = true;
  const mat = peopleMaterial(!!light);
  const sets = NAMES.map((name, f) => {
    const n = list.filter((p) => p.f === f).length;
    if (!n) return null;
    return figureOf(f).map(({pos, nor, rig, idx}, lod) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
      g.setAttribute('aRig', new THREE.BufferAttribute(rig, 4, false));
      g.setIndex(new THREE.BufferAttribute(idx, 1));
      const at = {};
      for (const [k, s] of [['iPal', 4], ['iPose', 4], ['iL0', 4], ['iL1', 3]]) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); at[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at[k]); }
      const mesh = new THREE.InstancedMesh(g, mat, n);
      mesh.name = `people:${name}:${lod}`;
      mesh.frustumCulled = false;
      mesh.userData.noCast = true;
      mesh.count = 0;
      root.add(mesh);
      return {mesh, at};
    });
  });
  const spotGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const spots = new THREE.InstancedMesh(spotGeo, spotMaterial(), list.length);
  spots.name = 'people:spots';
  spots.frustumCulled = false;
  spots.userData.noCast = true;
  spots.renderOrder = 1;
  root.add(spots);
  group.add(root);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  const dark = {c: [0.2, 0.18, 0.16], d: [0, 0.5, 0], sun: 0};
  const soft = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const step = (p, t) => {
    const w = p.way, T = 2 * (p.leg + p.rest), u = ((t + p.at * (p.leg + p.rest)) % T + T) % T, back = u >= T / 2, s = back ? u - T / 2 : u;
    const f = Math.min(1, s / p.leg), k = back ? 1 - f : f;
    const dx = (w.b[0] - w.a[0]) / p.L, dz = (w.b[1] - w.a[1]) / p.L;
    p.x = w.a[0] + dx * p.L * k - dz * p.side;
    p.z = w.a[1] + dz * p.L * k + dx * p.side;
    const go = Math.atan2(-dx, -dz) + (back ? Math.PI : 0), turn = s > p.leg ? soft((s - p.leg) / 1.3) * Math.PI : 0;
    p.yaw = go + turn;
    p.walk = f * p.L / STRIDE * TAU;
    p.amp = Math.min(soft(s / 0.5), 1 - soft((s - p.leg + 0.35) / 0.5));
  };
  let lightAt = -1e9, lastT = 0;
  /** `redress`: somebody else has this one's place, the same cut in other colours. */
  const crowd = {root, alarm: null, d, t: 0, redress(p, no) { Object.assign(p, looks(p.i0 + no * 17.31, NAMES[p.f])); }};
  crowds.push(crowd);
  crowd.list = list; // region/watch/men.mjs: who is near a drawn weapon steps back
  /** A shot near: who stands ducks after a moment, who walks runs on. */
  function fear(p, dt) {
    const a = crowd.alarm, d = a ? Math.hypot(a.x - p.x, a.z - p.z) : 1e9;
    p.wait = d < 60 && a.left > 0 ? (p.wait ?? 0.15 + d * 0.006 + 0.35 * hash(p.ph)) - dt : null;
    const on = p.wait != null && p.wait <= 0;
    if (p.way) { if (on) p.at += 1.5 * dt / p.leg; p.run = on; } else p.duck = Math.max(0, Math.min(1, (p.duck ?? 0) + (on ? 4.5 : -1.2) * dt));
  }
  /** `unseen(x, y, z)`: true for one who stands behind a shut door (region/seen.mjs). */
  function update(t, eye, unseen = null) {
    const dt = Math.max(0, Math.min(0.1, t - lastT));
    lastT = crowd.t = t;
    time.value = t % 10_000;
    const fresh = t - lightAt > 0.12 || t < lightAt;
    if (fresh) lightAt = t;
    for (const s of sets) if (s) for (const l of s) l.mesh.count = 0;
    let n = 0;
    for (const p of list) {
      if (p.gone) continue;
      // Who falls falls for a second; who lies lies.
      if (p.dead) p.fall = Math.min(1, (p.fall ?? 1) + dt / (p.dead > DEAD.face ? 0.75 : 0.95));
      else { if (crowd.alarm || p.duck > 0) fear(p, dt); if (p.way) step(p, t); }
      const D = eye ? Math.hypot(eye[0] - p.x, eye[1] - y - 1, eye[2] - p.z) : 0;
      if (D > FAR || unseen?.(p.x, y + 1, p.z)) continue;
      if (light && (!p.light || (p.way && fresh))) p.light = light(p.x, 1.2, p.z) ?? dark;
      const {mesh, at} = sets[p.f][D < NEAR ? 0 : 1], j = mesh.count++, l = p.light ?? dark;
      m4.compose(pv.set(p.x, 0, p.z), q.setFromAxisAngle(up, p.yaw), sv.set(p.k, p.k, p.k));
      mesh.setMatrixAt(j, m4);
      at.iPal.setXYZW(j, ...p.pal);
      // Who sits bends over the knees on the seat, who stands goes down on the heels.
      if (p.dead) at.iPose.setXYZW(j, p.dead + (p.f >= PLAIN.length && p.dead <= DEAD.face ? 4 : 0), p.ph, p.accent, p.fall);
      else if (p.duck > 0) at.iPose.setXYZW(j, 8, p.ph, p.accent, p.pose === 3 ? 0.74 : p.duck * p.duck * (3 - 2 * p.duck));
      // `hands`: how far up they are before a weapon (region/watch/men.mjs).
      else if (p.hands > 0) at.iPose.setXYZW(j, p.pose === 3 ? 17 : 16, p.ph, p.accent, p.hands * p.hands * (3 - 2 * p.hands));
      else at.iPose.setXYZW(j, p.pose, p.way ? p.walk : p.ph, p.accent, p.run ? p.amp * 1.35 : p.amp);
      at.iL0.setXYZW(j, l.c[0], l.c[1], l.c[2], l.sun);
      at.iL1.setXYZ(j, l.d[0], l.d[1], l.d[2]);
      const sit = p.pose === 3, lies = p.dead === DEAD.down || p.dead === DEAD.face ? p.fall * p.fall : 0, to = lies * (p.dead === DEAD.down ? 0.88 : -0.88);
      spots.setMatrixAt(n++, m4.compose(pv.set(p.x + Math.sin(p.yaw) * to, 0.004, p.z + Math.cos(p.yaw) * to), q, sv.set(sit ? 0.9 : 0.78 + 0.2 * lies, 1, sit ? 1.1 : 0.72 + 1.5 * lies)));
    }
    spots.count = n;
    spots.instanceMatrix.needsUpdate = true;
    for (const s of sets) if (s) for (const {mesh, at} of s) {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      for (const a of Object.values(at)) a.needsUpdate = true;
    }
  }
  update(0, null);
  return {update, count: list.length, root, list};
}
