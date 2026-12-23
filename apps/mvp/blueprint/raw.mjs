// The drawing's solids turned into triangles on the page itself, with no bake:
// for what stands under the open sky, where the sun and its shadows are drawn
// each frame. The same list of parts as Blender reads, in the record of kit.py,
// so geometryOf() of the game unpacks it. A yard can be drawn anew in a moment.
import * as THREE from 'three';
import {geometryOf} from '../src/kit.mjs';
import {noLamps} from './bkit.mjs';

const REC = 112;
function along(p, q) {
  const d = q.map((v, i) => v - p[i]), L = Math.hypot(...d), [x, y, z] = d.map((v) => v / L);
  if (y > 0.99999) return [[0, 0, 0, 1], L];
  if (y < -0.99999) return [[1, 0, 0, 0], L];
  const s = Math.sqrt((1 + y) * 2);
  return [[z / s, 0, -x / s, s / 2], L];
}

/** The list of a Solids as one geometry; `names`: the order of the materials. */
export function meshOf(S, names) {
  const rec = [], id = new Map(names.map((n, i) => [n, i]));
  const add = (kind, mat, dens, c, h, q, k, faces) => { if (!id.has(mat)) throw new Error(`raw: no such material: ${mat}`); rec.push([kind, id.get(mat), 0, dens, ...c, ...h, ...q, k, faces]); };
  const box = (a, b, mat, cut, faces = 63, dens = 1) => {
    const lo = a.map((v, i) => Math.min(v, b[i])), hi = a.map((v, i) => Math.max(v, b[i])), h = lo.map((v, i) => (hi[i] - v) / 2), m = Math.min(...h);
    if (m >= 1e-4) add(0, mat, dens, lo.map((v, i) => (v + hi[i]) / 2), h, [0, 0, 0, 1], Math.min(cut, m * 0.8), faces);
  };
  const F6 = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  for (const [op, ...o] of S.ops) {
    if (op === 'box') box(o[0], o[1], o[2], o[3]);
    else if (op === 'qbox') { const h = o[1].map((v) => v / 2); add(0, o[2], 1, o[0], h, o[3], Math.min(o[4], Math.min(...h) * 0.8), 63); }
    else if (op === 'tube') { const [t, L] = along(o[0], o[1]); add(1, o[3], 1, o[0].map((v, i) => (v + o[1][i]) / 2), [o[2], L / 2, o[5] ?? o[2]], t, o[4], 1 | (o[6] ? 6 : 0)); }
    else if (op === 'ball') add(2, o[2], 1, o[0], o[1], [0, 0, 0, 1], o[3], 1);
    else if (op === 'ink') box(o[0], o[1], 'ink', 0, 1 << F6.findIndex(([a, s]) => o[2][a] === s), 1000 + o[3]);
  }
  const bytes = new Uint8Array(rec.length * REC), f = new DataView(bytes.buffer);
  rec.forEach((r, i) => r.forEach((v, k) => f.setFloat32(i * REC + k * 4, v, true)));
  return geometryOf({bytes, head: {size: [1, 1], rooms: [{sun: 1}]}}, 0);
}

const HEAD_V = `attribute vec2 aLuv; attribute vec4 aMat;\nvarying vec3 vKp; varying vec3 vKn; flat varying float vKm;`;

/** The clean paint of the open air: a colour for every name; ribs on containers, joints on slabs, shade towards the ground. */
export function openMaterial(names, mats, glow, {cut, shade = null, area = null} = {}) {
  const id = (...l) => l.map((n) => `mk == ${names.indexOf(n)}`).join(' || ');
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 1});
  m.name = 'bp:open';
  const own = {uKitCol: {value: mats.map((q) => new THREE.Vector3(...q[0]))}, uKitPar: {value: mats.map((q, i) => new THREE.Vector3(q[1], q[2], q[3] ? glow[names[i]] ?? 1 : 0))}, uCut: cut, uShade: {value: shade}, uArea: {value: area ?? new THREE.Vector4(0, 0, 1, 1)}};
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD_V}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKp = position; vKn = normal; vKm = aMat.x;');
    sh.fragmentShader = noLamps(sh.fragmentShader).replace('#include <common>', `#include <common>
varying vec3 vKp; varying vec3 vKn; flat varying float vKm;
uniform vec3 uKitCol[${names.length}]; uniform vec3 uKitPar[${names.length}]; uniform float uCut; uniform sampler2D uShade; uniform vec4 uArea;
float kAo = 1.0, kLit = 0.0;
float joint(float x, float w, float d) { float f = abs(fract(x) - 0.5) * d; return smoothstep(w, w + fwidth(x) * d, 0.5 * d - f); }`)
      .replace('#include <color_fragment>', `
  if (vKp.y > uCut) discard;
  int mk = int(vKm + 0.5);
  vec3 kn = abs(vKn), kc = uKitCol[mk];
  #if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
  if (${id('corr')}) kc = vColor.rgb;
  #endif
  if (${id('slab', 'road')}) {
    // Slabs of the plan's step, each a shade of its own; the joints fade where they are thinner than a pixel.
    vec2 g = vKp.xz / 6.0, c = floor(g);
    float far = smoothstep(0.02, 0.35, max(fwidth(g.x), fwidth(g.y)));
    if (${id('slab')}) { kc *= 0.94 + 0.12 * fract(sin(dot(c, vec2(12.9, 78.2))) * 43758.5); kc *= mix(min(joint(g.x, 0.014, 6.0), joint(g.y, 0.014, 6.0)) * 0.45 + 0.55, 0.985, far); }
    #ifdef HAS_SHADE
    kAo = texture2D(uShade, (vKp.xz - uArea.xy) / uArea.zw).r;
    #endif
  } else if (${id('grate')}) {
    vec2 q = kn.y > 0.6 ? vKp.xz : kn.x > kn.z ? vKp.zy : vKp.xy, g = q / 0.09, w = fwidth(g), f = abs(fract(g) - 0.5);
    float bar = max(smoothstep(0.3 - w.x, 0.3 + w.x, f.x), smoothstep(0.3 - w.y, 0.3 + w.y, f.y));
    if (mix(bar, 1.0, smoothstep(0.35, 1.1, max(w.x, w.y))) < 0.5) discard;
  } else if (${id('tower', 'podium')} && kn.y < 0.5) {
    // Storeys: a band of glass in every one; some whole storeys are lit. Farther than a pixel it is one even tone.
    float s = vKp.y / 3.6, w = fwidth(s), far = smoothstep(0.10, 0.45, w), glass = smoothstep(0.42 - w, 0.42 + w, fract(s)) * (1.0 - smoothstep(0.94 - w, 0.94 + w, fract(s)));
    kc = mix(kc * mix(1.0, 0.42, glass), kc * 0.7, far);
    kLit = step(${id('podium')} ? 0.97 : 0.92, fract(sin(floor(s) * 12.9898 + floor((vKp.x + vKp.z) / 40.0) * 78.233) * 43758.5)) * mix(glass, 0.45, far);
  } else if (${id('hazard')}) {
    vec2 q = kn.y > 0.6 ? vKp.xz : kn.x > kn.z ? vKp.zy : vKp.xy;
    float s = (q.x + q.y) / 0.5, w = fwidth(s);
    kc = mix(vec3(0.02), kc, mix(smoothstep(-w, w, abs(fract(s) - 0.5) - 0.25), 0.5, smoothstep(0.3, 1.0, w)));
  }
  diffuseColor.rgb = kc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(uKitPar[mk].x, 0.12, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uKitPar[mk].y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if ((${id('corr', 'clad')}) && kn.y < 0.5) {
    // The ribs of a sheet of steel, flat, slope, flat, slope: only the way the light falls on it.
    bool side = kn.z > kn.x;
    float x = (side ? vKp.x : vKp.z) / (${id('corr')} ? 0.28 : 0.5), w = fwidth(x), f = fract(x);
    float s = (smoothstep(0.30, 0.36, f) - smoothstep(0.44, 0.50, f)) - (smoothstep(0.80, 0.86, f) - smoothstep(0.94, 1.0, f));
    normal = normalize(normal + 0.55 * s * (1.0 - smoothstep(0.12, 0.45, w)) * normalize((viewMatrix * vec4(side ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0), 0.0)).xyz));
  }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += kc * uKitPar[mk].z + vec3(1.0, 0.66, 0.36) * 0.34 * kLit;')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= kAo; reflectedLight.indirectSpecular *= kAo;');
  };
  if (shade) m.defines = {...m.defines, HAS_SHADE: ''};
  m.customProgramCacheKey = () => `bp:open${shade ? ':shade' : ''}`;
  m.userData.own = own;
  return m;
}
const SHARP = `{ // Close to the paint a texel covers many pixels: its edge is cut sharp, a thin wash stays a wash.
    vec2 tp = vInk * 4096.0; float near = 1.0 / max(max(length(dFdx(tp)), length(dFdy(tp))), 1e-4), g = fwidth(ink.a);
    ink.a = mix(ink.a, clamp((ink.a - 0.5) / max(g, 0.02) + 0.5, 0.0, 1.0), smoothstep(1.2, 2.2, near) * smoothstep(0.02, 0.05, g)); }`;
/** Words on things that stand in the open. */
export function openInk(sheet, cut) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0, transparent: true, depthWrite: false});
  m.name = 'bp:openink';
  Object.assign(m, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {uInk: {value: sheet.map}, uInkAt: {value: sheet.table}, uCut: cut});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; uniform highp sampler2D uInkAt; varying vec2 vInk; varying float vKy; flat varying vec2 vInkP;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vKy = position.y; int i = int(aMat.z + aMat.w * 256.0 + 0.5); vec4 a = texelFetch(uInkAt, ivec2(0, i), 0), b = texelFetch(uInkAt, ivec2(1, i), 0), c = texelFetch(uInkAt, ivec2(2, i), 0), r = texelFetch(uInkAt, ivec2(3, i), 0);
    vec3 q = position - a.xyz; vInk = vec2(mix(r.x, r.z, dot(q, b.xyz)), mix(r.w, r.y, dot(q, c.xyz))); vInkP = vec2(a.w, b.w); }`);
    sh.fragmentShader = noLamps(sh.fragmentShader).replace('#include <common>', '#include <common>\nuniform sampler2D uInk; uniform float uCut; varying vec2 vInk; varying float vKy; flat varying vec2 vInkP;')
      .replace('#include <color_fragment>', '  if (vKy > uCut) discard;\n  vec4 ink = texture2D(uInk, vInk, -0.4);\n  if (ink.a < 0.004) discard;\n  ink.rgb /= ink.a;\n  ' + SHARP + '\n  diffuseColor.rgb = ink.rgb * (1.0 - 0.8 * min(vInkP.x, 1.0));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vInkP.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += ink.rgb * vInkP.x;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor = vec4(gl_FragColor.rgb, ink.a);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb *= gl_FragColor.a;');
  };
  m.customProgramCacheKey = () => 'bp:openink';
  return m;
}

/** A thing of the drawing as meshes; `at`: many of them, [[x, y, z, yaw, colour?]…]. */
export function thing(S, {names, mats, glow, cut, ink = null, at = null, shade = null, area = null, material = null}) {
  const g = meshOf(S, names), inkAt = names.indexOf('ink'), a = g.attributes.aMat.array, idx = g.index.array, solid = [], paint = [], root = new THREE.Group();
  for (let k = 0; k < idx.length; k += 3) (a[idx[k] * 4] === inkAt ? paint : solid).push(idx[k], idx[k + 1], idx[k + 2]);
  const make = (list, m, order) => {
    if (!list.length) return null;
    const h = new THREE.BufferGeometry(); for (const [n, v] of Object.entries(g.attributes)) h.setAttribute(n, v);
    h.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1)); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox;
    let mesh;
    if (at) {
      mesh = new THREE.InstancedMesh(h, m, at.length);
      const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), c = new THREE.Color();
      at.forEach(([x, y, z, yaw = 0, col], i) => { mesh.setMatrixAt(i, M.compose(p.set(x, y, z), q.setFromAxisAngle(up, yaw), one)); if (!order && col) mesh.setColorAt(i, c.setRGB(...col)); });
      mesh.frustumCulled = false;
    } else mesh = new THREE.Mesh(h, m);
    mesh.renderOrder = order; mesh.name = `bp:${S.name}${order ? ':ink' : ''}`; if (order) mesh.userData.noCast = true;
    root.add(mesh);
    return mesh;
  };
  const m = material ?? openMaterial(names, mats, glow, {cut, shade, area});
  make(solid, m, 0);
  if (paint.length && ink) make(paint, ink, 2);
  root.name = `bp:${S.name}`;
  return root;
}
