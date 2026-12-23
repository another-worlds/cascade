// What a chamber looks like (region/locks.mjs): the plate with the gauge and the
// lever by each door and inside, the light round every door, the strips under the
// ceiling, the vents; the leaves of the moon town's chamber; the curtains of air.
// Everything is built by the numbers of data/mvp-locks.json over the places' own
// walls. A place costs one drawing of still things, one of lamps, one of levers.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, solidMaterial, P} from '../things.mjs';
import {COL, FONT} from '../../ui/panel.mjs';

/** What the light says: go in, wait (it blinks), nobody passes, calm white, the dark of no air.
 *  Brighter ones the tone curve of the picture washes out: red would be salmon, green mint. */
export const LAMP = {go: [0.0, 0.62, 0.10], wait: [1.15, 0.40, 0.0], stop: [1.05, 0.016, 0.01], off: [0.10, 0.055, 0.015], calm: [1.5, 1.6, 1.7], thin: [0.06, 0.27, 0.62]};
const AIR = [0.20, 0.75, 1.0];
/** The screen on the plate, metres from the plate's middle: x, width, height; the lever's pivot. */
export const SCREEN = {x: -0.105, w: 0.35, h: 0.45, z: 0.0785}, LEVER = {x: 0.215, y: -0.10, z: 0.074};
const PLATE = {c: 0x2b3036, r: 0.5, m: 0.15}, FRAME = {c: 0x14181b, r: 0.42, m: 0.2}, GLASS = {c: 0x05080a, r: 0.12, m: 0.1}, SLAT = {c: 0x9da7b0, r: 0.35, m: 0.85}, HOLE = {c: 0x07090a, r: 0.9};
const LEAF = {c: 0x8f969b, r: 0.42, m: 0.35}, LEAF2 = {c: 0x5d656c, r: 0.5, m: 0.3}, HAZARD = {c: 0xe0a21c, r: 0.5}, BLACK = {c: 0x16191c, r: 0.6};

const turn = (n) => Math.atan2(n[0], n[2]);
/** The right hand of who looks at a wall whose face looks along `n`. */
export const right = (n) => [n[2], 0, -n[0]];
/** A point beside (`x`), over (`y`) and before (`z`) a point `p` of a wall. */
export const onWall = (p, n, x, y, z) => { const r = right(n); return [p[0] + r[0] * x + n[0] * z, p[1] + y, p[2] + r[2] * x + n[2] * z]; };
const mid = (b, i) => (b.min[i] + b.max[i]) / 2;

/** The plate on a wall: a screen on the left, the lever in its hazard frame on the right. */
function plateOn(k, q) {
  const list = new Kit(), add = (geo, paint, x, y, z, r = null) => list.add(geo, paint, {p: [x, y, z], ...(r ? {r} : {})});
  add(bbox(0.64, 0.58, 0.05, 0.012), PLATE, 0, 0, 0.025);
  if (q.off) add(bbox(0.44, 0.38, q.off + 0.14, 0.012), FRAME, 0, 0, 0.01 - (q.off + 0.14) / 2); // the bracket on rough rock
  add(bbox(SCREEN.w + 0.05, SCREEN.h + 0.05, 0.03, 0.009), FRAME, SCREEN.x, 0, 0.0625);
  add(bbox(SCREEN.w, SCREEN.h, 0.004, 0.001), GLASS, SCREEN.x, 0, 0.0765);
  // A thin line of light under the screen says that the plate is alive.
  add(bbox(SCREEN.w, 0.006, 0.004, 0.001), {c: 0x7fe0ff, r: 0.4, g: 1.6}, SCREEN.x, -SCREEN.h / 2 - 0.034, 0.0515);
  // The lever's niche: yellow, black bars across its corners, a dark well.
  add(bbox(0.15, 0.50, 0.022, 0.007), HAZARD, LEVER.x, 0, 0.060);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(bbox(0.018, 0.052, 0.003, 0.0005), BLACK, LEVER.x - 0.045 + i * 0.045, s * 0.221, 0.0722, [0, 0, -0.6]);
  add(bbox(0.10, 0.375, 0.006, 0.002), HOLE, LEVER.x, 0, 0.0715);
  add(bbox(0.06, 0.05, 0.03, 0.006), SLAT, LEVER.x, LEVER.y - 0.02, 0.080);
  for (const x of [-0.295, 0.295]) for (const y of [-0.265, 0.265]) add(bbox(0.016, 0.016, 0.006, 0.003), SLAT, x, y, 0.0525);
  list.all({p: q.pos, r: [0, turn(q.n), 0]});
  k.list.push(...list.list);
}
/** A vent: a dark mouth behind slats. */
function ventOn(k, q) {
  const list = new Kit(), add = (geo, paint, x, y, z, r = null) => list.add(geo, paint, {p: [x, y, z], ...(r ? {r} : {})});
  add(bbox(0.50, 0.23, 0.035, 0.009), PLATE, 0, 0, 0.017);
  add(bbox(0.44, 0.17, 0.004, 0.001), HOLE, 0, 0, 0.0355);
  for (let i = 0; i < 5; i++) add(bbox(0.44, 0.012, 0.022, 0.003), SLAT, 0, -0.068 + i * 0.034, 0.040, [0.5, 0, 0]);
  list.all({p: q.pos, r: [0, turn(q.n), 0]});
  k.list.push(...list.list);
}
/** The lever itself, its pivot at 0, upright; it is torn down towards the hand. */
function leverGeo() {
  const k = new Kit(), red = {c: 0xc8402f, r: 0.42};
  k.add(bbox(0.022, 0.19, 0.016, 0.004), SLAT, {p: [0, 0.085, 0.012]});
  k.add(bbox(0.078, 0.052, 0.034, 0.011), red, {p: [0, 0.196, 0.016]});
  k.add(bbox(0.05, 0.03, 0.026, 0.006), red, {p: [0, 0.0, 0.010]});
  return k.merge();
}
/** One panel of the town's telescopic leaf: 0.5 m wide, its foot at 0; the first one of a side carries the hazard edge and a window. */
function leafGeo(h, first) {
  const k = new Kit(), w = 0.5, t = 0.05;
  k.add(bbox(w, h - 0.01, t, 0.008), first ? LEAF : LEAF2, {p: [0, h / 2 + 0.004, 0]});
  for (const s of [-1, 1]) {
    k.add(bbox(w - 0.09, 0.9, 0.008, 0.003), first ? LEAF2 : LEAF, {p: [0, 0.56, s * (t / 2 + 0.002)]});
    if (first) {
      k.add(bbox(0.24, 0.62, 0.008, 0.003), FRAME, {p: [0.03, 1.72, s * (t / 2 + 0.002)]}); k.add(bbox(0.18, 0.56, 0.004, 0.001), GLASS, {p: [0.03, 1.72, s * (t / 2 + 0.006)]});
      k.add(bbox(0.055, h - 0.08, 0.006, 0.001), HAZARD, {p: [-w / 2 + 0.03, h / 2, s * (t / 2 + 0.002)]});
      for (let i = 0; i < 13; i++) k.add(bbox(0.018, 0.075, 0.003, 0.0005), BLACK, {p: [-w / 2 + 0.03, 0.16 + i * 0.205, s * (t / 2 + 0.0055)], r: [0, 0, -0.75]});
    } else k.add(bbox(w - 0.09, 1.2, 0.008, 0.003), LEAF, {p: [0, 1.78, s * (t / 2 + 0.002)]});
  }
  return k.merge();
}

const field = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: {uTime: {value: 0}, uHit: {value: Array.from({length: 6}, () => new THREE.Vector4(0, 0, 99, -1))}},
  vertexShader: /* glsl */`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec2 aUv; attribute vec4 aSize; // metres from the lower left corner; width, height, number, worn
    varying vec2 vP; varying vec4 vS; varying float vD, vFace;
    void main() {
      vP = aUv; vS = aSize;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vD = -mvPosition.z;
      vFace = abs(dot(normalize(mvPosition.xyz), normalize(normalMatrix * normal)));
      gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform float uTime; uniform vec4 uHit[6];
    varying vec2 vP; varying vec4 vS; varying float vD, vFace;
    float h1(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y); }
    void main() {
      #include <logdepthbuf_fragment>
      vec2 p = vP, s = vS.xy;
      float e = min(min(p.x, s.x - p.x), min(p.y, s.y - p.y)), big = step(8.0, s.x);
      // The air sinks along the field in thin curtains; the edge burns, where the emitters are.
      float sink = n2(vec2(p.x * 0.9 + 0.3 * sin(p.y * 0.8 + uTime * 0.4), p.y * 0.35 + uTime * 0.55 + vS.z * 7.0));
      float fine = n2(vec2(p.x * 7.0, p.y * 1.1 + uTime * 1.6));
      float a = 0.020 + 0.055 * sink * sink + 0.030 * fine * sink;
      a += 0.30 * exp(-e * mix(9.0, 2.6, big)) * (0.75 + 0.25 * sin(uTime * 5.0 + p.y * 9.0 + p.x * 3.0));
      // Seen along the field there is more of it.
      a *= mix(2.4, 1.0, smoothstep(0.0, 0.5, vFace));
      vec3 c = mix(vec3(0.10, 0.46, 1.0), vec3(0.42, 0.92, 1.0), sink);
      // Whoever goes through leaves a ring.
      for (int i = 0; i < 6; i++) {
        vec4 q = uHit[i];
        if (abs(q.w - vS.z) > 0.5 || q.z > 3.0) continue;
        float d = distance(p, q.xy), r = d - q.z * 2.6;
        a += 0.85 * exp(-r * r * 26.0) * exp(-q.z * 1.9) + 0.75 * exp(-d * d * 3.0) * exp(-q.z * 4.0);
      }
      if (vS.w > 0.5) { float f = n2(vec2(uTime * 9.0, vS.z)); a *= f > 0.32 ? 0.75 + 0.5 * f : 0.18; c = mix(c, vec3(1.0, 0.62, 0.22), 0.35); }
      // At the eyes themselves it is not there.
      a *= smoothstep(0.02, 0.35, vD);
      gl_FragColor = vec4(c * a, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** The panel's picture: one canvas of three screens for each of the two nearest chambers. */
const PX = [420, 540];
function screen() {
  const cv = document.createElement('canvas'); cv.width = PX[0]; cv.height = PX[1];
  const c = cv.getContext('2d', {willReadFrequently: true}), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w - 0.012, SCREEN.h - 0.012), new THREE.MeshBasicMaterial({map: t, toneMapped: false}));
  o.name = 'locks:screen'; o.visible = false; o.userData.keep = o.userData.noCast = true;
  return {c, t, o, key: ''};
}
/** Draw a panel: the gauge, what goes on, one button. `v`: {title, p, state, tone, button, lit, note}. */
export function paint(s, v) {
  const key = JSON.stringify(v);
  if (s.key === key) return;
  s.key = key;
  const {c} = s, [w, h] = PX, tone = {go: COL.green, wait: COL.amber, stop: COL.red, calm: COL.cyan}[v.tone];
  const say = (str, px, x, y, col, weight = 700, wide = w - 40) => { do c.font = `${weight} ${px}px ${FONT}`; while (c.measureText(str).width > wide && --px > 18); c.fillStyle = col; c.fillText(str, x, y); };
  c.fillStyle = '#0a1216'; c.fillRect(0, 0, w, h);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  say(v.title, 34, w / 2, 34, COL.dim ?? '#9fb4c2', 700);
  // The gauge: three quarters of a circle; the notch is where the suit takes over.
  const x = w / 2, y = 208, r = 126, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, at = (k) => a0 + (a1 - a0) * k;
  c.lineCap = 'butt'; c.lineWidth = 30; c.strokeStyle = '#1b2a32'; c.beginPath(); c.arc(x, y, r, a0, a1); c.stroke();
  if (v.p > 0.005) { c.strokeStyle = v.p >= 0.5 ? '#58d9ff' : '#ffb347'; c.beginPath(); c.arc(x, y, r, a0, at(v.p)); c.stroke(); }
  c.lineWidth = 5; c.strokeStyle = '#dfe9ee';
  for (const k of [0, 0.25, 0.5, 0.75, 1]) { const q = at(k), l = k === 0.5 ? 34 : 14; c.beginPath(); c.moveTo(x + Math.cos(q) * (r - 15), y + Math.sin(q) * (r - 15)); c.lineTo(x + Math.cos(q) * (r - 15 + l), y + Math.sin(q) * (r - 15 + l)); c.stroke(); }
  say(String(Math.round(v.p * 101)), 104, x, y - 4, COL.text, 800, 190); say('кПа', 34, x, y + 62, COL.dim ?? '#9fb4c2', 700);
  say(v.state, 46, x, 372, tone, 800);
  // One button.
  c.fillStyle = v.lit ? tone : '#16242b';
  c.beginPath(); c.roundRect(20, 420, w - 40, 100, 18); c.fill();
  if (!v.lit) { c.lineWidth = 4; c.strokeStyle = '#2c434e'; c.stroke(); }
  say(v.button, 50, x, 473, v.lit ? '#071013' : '#7f95a1', 800, w - 76);
  s.t.needsUpdate = true;
}

/**
 * Builds everything into the places' groups. `chambers`: [{key, place, def, f}],
 * `curtains`: [{place, min, max, n, kind, worn}]; gives back the hands to move it.
 */
export function buildLook(R, chambers, curtains) {
  const {view} = R, mat = solidMaterial({key: 'locks'}), lampMat = new THREE.MeshBasicMaterial({color: 0xffffff}), air = field(), box = new THREE.BoxGeometry(1, 1, 1);
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Color(), V = new THREE.Vector3(), E = new THREE.Euler(), T = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
  const groups = new Map(), geoLever = leverGeo(), hits = air.uniforms.uHit.value;
  const groupOf = (place) => {
    if (!groups.has(place)) {
      const G = new THREE.Group(); G.name = `locks:${place}`; G.userData.keep = true;
      (place === 'ship' ? view.ship.group : view.built[place].group).add(G); groups.set(place, G);
    }
    return groups.get(place);
  };
  const flag = (o) => { o.userData.keep = o.userData.noCast = true; o.frustumCulled = false; return o; };
  /** What stands still is drawn only in the picture, and from no farther than `far` metres. */
  const still = (o, far) => { if (o.isInstancedMesh) o.computeBoundingSphere(); else o.geometry.computeBoundingSphere(); o.frustumCulled = true; o.userData.far = far; return o; };

  for (const place of new Set([...chambers.map((c) => c.place), ...curtains.map((c) => c.place)])) {
    const G = groupOf(place), own = chambers.filter((c) => c.place === place), k = new Kit(), lamps = [], levers = [];
    /** A lamp: a box of light about a point, `su` metres along the wall, `sy` high, `sn` out of it. */
    const lamp = (n, p, su, sy, sn) => { lamps.push(M.clone().makeScale(n === 2 ? su : sn, sy, n === 2 ? sn : su).setPosition(...p)); return lamps.length - 1; };
    const solid = (n, p, su, sy, sn, paintOf, b = 0.008) => k.add(bbox(n === 2 ? su : sn, sy, n === 2 ? sn : su, b), paintOf, {p});
    for (const c of own) {
      const d = c.def, n = d.axis, u = 2 - n;
      for (const q of d.panels) { plateOn(k, q); levers.push({c, q}); }
      for (const q of d.vents ?? []) ventOn(k, q);
      // Round each door on both faces: two posts and a lintel of light, over it a bar one sees from afar.
      c.lamps = d.doors.map((q) => {
        const half = (q.max[u] - q.min[u]) / 2, cu = mid(q, u), y0 = q.min[1], y1 = q.max[1], out = [];
        for (const [i, s] of [[0, -1], [1, 1]]) {
          const f = q.faces[i], at = (du, y, z) => { const p = [0, y, 0]; p[u] = cu + du; p[n] = f + s * z; return p; }, low = d.own ? 1.06 : 0.12, t = q.trim?.[i];
          if (t) {
            // The place's own model has a jamb and a beam there: the light lies on them.
            for (const e of [-1, 1]) out.push(lamp(n, at(e * (half + t.jamb[0]), (y0 + t.jamb[2] + y1) / 2, t.jamb[1]), 0.036, y1 - y0 - t.jamb[2], 0.014));
            for (const [du, y, w, h, z] of t.bars) out.push(lamp(n, at(du, y0 + y, z), w, h, 0.014));
            continue;
          }
          for (const e of [-1, 1]) out.push(lamp(n, at(e * (half + 0.05), (y0 + low + y1) / 2, 0.056), 0.028, y1 - y0 - low, 0.014));
          out.push(lamp(n, at(0, y1 + 0.05, 0.056), half * 2 + 0.128, 0.028, 0.014));
          const y = d.own ? y1 + 0.26 : y1 + 0.27, w = d.own ? 2.6 : 1.0;
          solid(n, at(0, y, 0.035), w + 0.12, 0.13, 0.07, FRAME, 0.014);
          out.push(lamp(n, at(0, y, 0.073), w, 0.062, 0.016));
        }
        return out;
      });
      // Two strips under the ceiling along the side walls.
      const L = d.max[n] - d.min[n], y = d.max[1] - 0.14;
      c.strips = [-1, 1].map((s) => {
        const wall = s > 0 ? d.max[u] : d.min[u], at = (du) => { const p = [0, y, 0]; p[n] = mid(d, n); p[u] = wall - s * du; return p; };
        solid(u, at(0.03), L - 0.24, 0.085, 0.06, FRAME, 0.012);
        return lamp(u, at(0.064), L - 0.34, 0.042, 0.012);
      });
    }
    // The curtains' emitters: a thin line of light down both jambs and across the top, a flush one in the floor.
    for (const c of curtains.filter((q) => q.place === place && !q.bare)) {
      const n = c.n, u = 2 - n, big = c.kind === 'gate', w = c.max[u] - c.min[u], h = c.max[1] - c.min[1], t = big ? 0.12 : 0.035, at = (du, y) => { const p = [0, y, 0]; p[u] = du; p[n] = c.min[n]; return p; };
      c.lamps = [];
      for (const [a, s] of [[c.min[u], 1], [c.max[u], -1]]) {
        solid(n, at(a + s * t / 2, c.min[1] + h / 2), t, h, t * 1.6, FRAME, t * 0.2);
        c.lamps.push(lamp(n, at(a + s * (t + 0.002), c.min[1] + h / 2), 0.008, h - 2 * t, t * 0.42));
      }
      solid(n, at((c.min[u] + c.max[u]) / 2, c.max[1] - t / 2), w, t, t * 1.6, FRAME, t * 0.2);
      c.lamps.push(lamp(n, at((c.min[u] + c.max[u]) / 2, c.max[1] - t - 0.002), w - 2 * t, 0.008, t * 0.42));
      c.lamps.push(lamp(n, at((c.min[u] + c.max[u]) / 2, c.min[1] + 0.008), w - 2 * t, 0.012, t * 0.42));
    }
    const gates = curtains.some((c) => c.place === place && c.kind === 'gate');
    if (k.list.length) { const o = still(flag(new THREE.Mesh(k.merge(), mat)), gates ? 600 : 250); o.name = `locks:${place}:body`; o.receiveShadow = true; G.add(o); }
    if (lamps.length) {
      const o = flag(new THREE.InstancedMesh(box, lampMat, lamps.length)); o.name = `locks:${place}:lamps`;
      lamps.forEach((m, i) => { o.setMatrixAt(i, m); o.setColorAt(i, Q.setRGB(...LAMP.off)); });
      G.add(still(o, gates ? 4000 : 900));
      for (const c of own) c.mesh = o;
      for (const c of curtains) if (c.place === place && c.lamps) { for (const i of c.lamps) o.setColorAt(i, Q.setRGB(...AIR.map((v) => v * (c.worn ? 0.7 : 1.5)))); c.mesh = o; }
    }
    if (levers.length) {
      const o = flag(new THREE.InstancedMesh(geoLever, mat, levers.length)); o.name = `locks:${place}:levers`;
      levers.forEach(({c, q}, i) => { (c.levers ??= []).push({i, q, o}); setLever({i, q, o}, 0); });
      G.add(still(o, 60));
    }
    // The leaves of a chamber that no place draws.
    for (const c of own.filter((q) => q.def.own)) {
      const q = c.def.doors[0], h = q.max[1] - q.min[1], N = Math.round((q.max[2 - c.def.axis] - q.min[2 - c.def.axis]) / 2 / 0.5);
      const first = flag(new THREE.InstancedMesh(leafGeo(h, true), mat, 4)), rest = flag(new THREE.InstancedMesh(leafGeo(h, false), mat, 4 * (N - 1)));
      c.leaves = {first, rest, N};
      for (const i of [0, 1]) setLeaf(c, i, 0);
      for (const o of [first, rest]) { o.name = `locks:${place}:leaves`; o.receiveShadow = true; o.castShadow = false; G.add(still(o, 900)); }
    }
    // The fields themselves, one drawing a place; the ship's doors have each their own.
    const all = curtains.filter((q) => q.place === place);
    for (const own2 of place === 'ship' ? all.map((c) => [c]) : all.length ? [all] : []) {
      const o = flag(new THREE.Mesh(mergeGeometries(own2.map((c) => {
        const u = 2 - c.n, w = c.max[u] - c.min[u], h = c.max[1] - c.min[1], g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, cu = (c.min[u] + c.max[u]) / 2;
        if (c.n === 0) g.rotateY(Math.PI / 2);
        const p = [0, c.min[1] + h / 2, 0]; p[u] = cu; p[c.n] = c.min[c.n]; g.translate(...p);
        const a = new Float32Array(uv.count * 2), b = new Float32Array(uv.count * 4), pos = g.attributes.position;
        for (let i = 0; i < uv.count; i++) { a[i * 2] = (u === 0 ? pos.getX(i) : pos.getZ(i)) - c.min[u]; a[i * 2 + 1] = pos.getY(i) - c.min[1]; b.set([w, h, c.no, c.worn ? 1 : 0], i * 4); }
        g.setAttribute('aUv', new THREE.BufferAttribute(a, 2)); g.setAttribute('aSize', new THREE.BufferAttribute(b, 4)); g.deleteAttribute('uv');
        return g;
      })), air));
      o.name = `locks:${place}:curtains`; o.renderOrder = 6; G.add(place === 'ship' ? o : still(o, gates ? 4000 : 300));
      for (const c of own2) c.field = o;
    }
  }

  function setLever({i, q, o}, a) {
    const p = onWall(q.pos, q.n, LEVER.x, LEVER.y, LEVER.z);
    M.compose(V.set(...p), T.setFromEuler(E.set(0, turn(q.n), 0)), ONE).multiply(M2.makeRotationX(a));
    o.setMatrixAt(i, M); o.instanceMatrix.needsUpdate = true;
  }
  /** The town's door `i`, open 0…1: the first panel picks up the next ones on its way into the post. */
  function setLeaf(c, i, k) {
    const d = c.def, q = d.doors[i], n = d.axis, u = 2 - n, {first, rest, N} = c.leaves, half = (q.max[u] - q.min[u]) / 2, cu = mid(q, u), cn = mid(q, n), s2 = k * k * (3 - 2 * k) * half;
    for (const [e, s] of [[0, -1], [1, 1]]) for (let j = 0; j < N; j++) {
      const x = Math.min(half + 0.25, Math.max(0.25 + 0.5 * j, 0.25 + s2)), p = [0, q.min[1], 0];
      p[u] = cu + s * x; p[n] = cn + (j - (N - 1) / 2) * 0.056;
      M.makeRotationY((n === 2 ? 0 : -Math.PI / 2) + (s < 0 ? Math.PI : 0)).setPosition(...p);
      if (j === 0) first.setMatrixAt(i * 2 + e, M); else rest.setMatrixAt((i * 2 + e) * (N - 1) + j - 1, M);
    }
    first.instanceMatrix.needsUpdate = rest.instanceMatrix.needsUpdate = true;
  }

  // The screens: three for each of the two nearest chambers.
  const sets = [0, 1].map(() => ({c: null, s: {room: screen(), in: screen(), out: screen()}}));
  const home = groups.values().next().value;
  for (const x of sets) for (const s of Object.values(x.s)) { home.add(s.o); s.o.visible = true; s.o.position.set(0, -900, 0); }

  // Where each place has its own of all this, for the distance.
  const spans = [...groups].filter(([place]) => place !== 'ship').map(([place, G]) => {
    const at = [...chambers.filter((c) => c.place === place).map((c) => c.mid), ...curtains.filter((c) => c.place === place).map((c) => c.mid)], c = [0, 1, 2].map((i) => at.reduce((s, p) => s + p[i], 0) / at.length);
    return {G, c, r: Math.max(...at.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]))), f: R.g.frames[place]};
  });
  let hit = 0;
  return {
    groups, sets, setLever, setLeaf,
    /** What is too far from the eyes is not drawn; asked twice a second. */
    cull(eye) { for (const {G, c, r, f} of spans) { const q = f.toLocal(eye), d = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) - r; for (const o of G.children) if (o.userData.far) o.visible = d < o.userData.far; } },
    /** Light of a chamber's lamps: `list` of numbers, a colour. */
    light(o, list, rgb) { for (const i of list) o.setColorAt(i, Q.setRGB(...rgb)); o.instanceColor.needsUpdate = true; },
    air: AIR,
    /** Put the screens of a set on a chamber's plates. */
    hang(set, c) {
      set.c = c;
      for (const q of c.def.panels) {
        const {o} = set.s[q.at], G = groupOf(c.place);
        if (o.parent !== G) G.add(o);
        o.position.set(...onWall(q.pos, q.n, SCREEN.x, 0, SCREEN.z + 0.0008)); o.rotation.set(0, turn(q.n), 0); o.visible = true;
        set.s[q.at].key = '';
      }
    },
    drop(set) { set.c = null; for (const s of Object.values(set.s)) s.o.visible = false; },
    /** Somebody goes through curtain `c` at `x`, `y` metres from its corner. */
    ripple(c, x, y) { hits[hit].set(x, y, 0, c.no); hit = (hit + 1) % hits.length; },
    /** The clock of the fields. */
    run(dt, t) { air.uniforms.uTime.value = t % 1000; for (const q of hits) q.z = Math.min(99, q.z + dt); },
  };
}
