// How the vehicles are drawn: one lit material for everything solid (the
// surface's number in a corner picks its colour, a lamp's number makes it
// glow, dents and soot come from the damage), one for glass, one for the
// painted signs, and the halos of the lamps. A livery is a set of colours, so
// all vehicles of all liveries share their programs and their shapes.
import * as THREE from 'three';
import {SURFACES, NAMES, LIVERY, LAMPS} from './surfaces.mjs';
import {drawSigns} from './signs.mjs';

const N = NAMES.length, L = LAMPS.length, DENTS = 8;

const palettes = new Map();
/** The colours of a livery as uniforms (shared by all vehicles that wear it). */
export function palette(kind, livery) {
  const key = kind + ':' + livery;
  if (!palettes.has(key)) {
    const over = LIVERY[kind]?.[livery] ?? {};
    const a = [], b = [];
    for (const n of NAMES) {
      const [col, rough, metal, x = {}] = SURFACES[n];
      const c = new THREE.Color(over[n] ?? col);
      a.push(new THREE.Vector4(c.r, c.g, c.b, rough));
      b.push(new THREE.Vector4(metal, x.cabin ?? 0, x.lamp ?? 0, 0));
    }
    palettes.set(key, {uPalA: {value: a}, uPalB: {value: b}});
  }
  return palettes.get(key);
}

/** What one vehicle has of its own: its lamps, its damage. */
export function ownUniforms(dents = []) {
  const d = Array.from({length: DENTS}, (_, i) => new THREE.Vector4(...(dents[i] ?? [0, -99, 0, 0.1])));
  return {
    uLamp: {value: Array.from({length: L}, () => new THREE.Vector3())},
    uDent: {value: d},
    uDmg: {value: new THREE.Vector4(0, 0, 0, 0)}, // dents 0…1, soot 0…1, burnt 0…1, −
    uCabin: {value: 0.0},
  };
}

const VERT_PARS = /* glsl */`#include <common>
attribute vec4 aTag;
uniform vec4 uPalA[${N}]; uniform vec4 uPalB[${N}]; uniform vec3 uLamp[${L}];
flat varying vec4 vPalA; flat varying vec2 vPalB; flat varying vec3 vGlow; varying float vOpen; varying vec3 vRest;`;
const VERT_MAIN = /* glsl */`#include <begin_vertex>
{
  int id = int(aTag.x + 0.5);
  vPalA = uPalA[id]; vec4 b = uPalB[id]; vPalB = b.xy; vGlow = uLamp[int(b.z + 0.5)];
  vOpen = aTag.y / 255.0; vRest = position;
}`;
const FRAG_PARS = /* glsl */`#include <common>
flat varying vec4 vPalA; flat varying vec2 vPalB; flat varying vec3 vGlow; varying float vOpen; varying vec3 vRest;
uniform vec4 uDent[${DENTS}]; uniform vec4 uDmg; uniform float uCabin;
// The dents: how deep the skin is pressed at a point (m) and how much soot lies there.
vec2 dentAt(vec3 p) {
  float h = 0.0, soot = 0.0;
  for (int i = 0; i < ${DENTS}; i++) {
    float on = clamp(uDmg.x * ${DENTS}.0 - float(i), 0.0, 1.0);
    if (on <= 0.0) break;
    vec3 d = p - uDent[i].xyz; float r = uDent[i].w;
    float q = dot(d, d) / (r * r);
    if (q > 4.0) continue;
    // A crumpled bowl: folds run out from the middle.
    float fold = 0.72 + 0.28 * sin(d.x * 41.0 + d.y * 53.0 + float(i) * 2.4) * sin(d.z * 47.0 - d.y * 31.0);
    h -= on * r * 0.2 * exp(-q * 1.8) * fold;
    soot = max(soot, on * (1.0 - smoothstep(0.05, 1.5, q)));
  }
  return vec2(h, soot);
}
vec3 bend(vec3 pos, vec3 n, float h) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * n - g);
}
float gSoot = 0.0; float gDent = 0.0;`;

/** The material of everything solid. `own` from ownUniforms, `pal` from palette. */
export function bodyMaterial(pal, own) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, pal, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <begin_vertex>', VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS)
      .replace('#include <color_fragment>', /* glsl */`
  diffuseColor.rgb = vPalA.rgb;
  if (uDmg.x > 0.0 && vPalB.y < 0.01) { vec2 dn = dentAt(vRest); gDent = dn.x; gSoot = dn.y * uDmg.y; }
  // Burnt: all colours go to the grey of ash, darker from below.
  float burnt = uDmg.z * (0.86 + 0.14 * smoothstep(0.2, 2.2, vRest.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * 0.12 + 0.014, burnt);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.018, 0.018, 0.02), gSoot * 0.88);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vPalA.w, 0.92, max(gSoot, uDmg.z));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPalB.x * (1.0 - max(gSoot, uDmg.z));')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  if (gDent < 0.0) normal = bend(-vViewPosition, normal, gDent);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
  totalEmissiveRadiance = vGlow * (1.0 - 0.9 * gSoot) + diffuseColor.rgb * vPalB.y * uCabin * vOpen;`)
      .replace('#include <aomap_fragment>', /* glsl */`
  reflectedLight.indirectDiffuse *= vOpen; reflectedLight.indirectSpecular *= vOpen;`);
  };
  m.customProgramCacheKey = () => 'car-body';
  return m;
}

/** Glass: dark from outside, nearly clear from inside, mirrors at a flat angle. */
export function glassMaterial(own) {
  const m = new THREE.MeshStandardMaterial({color: 0x10181d, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDmg = own.uDmg;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform vec4 uDmg;')
      .replace('#include <opaque_fragment>', /* glsl */`
  float nv = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
  float edge = pow(1.0 - nv, 4.0);
  float inner = gl_FrontFacing ? 0.0 : 1.0;
  float a = mix(0.42 + 0.4 * edge, 0.055 + 0.10 * edge, inner);
  // Cracks from the blows: thin bright lines, more with the damage.
  float cr = 0.0;
  if (uDmg.x > 0.3) {
    vec2 q = vec2(atan(vRest.y - 1.3, vRest.x + vRest.z * 0.7), length(vRest.xy - vec2(0.2, 1.3)));
    float w = abs(fract(q.x * 2.3 + 0.12 * sin(q.y * 9.0)) - 0.5);
    float ring = abs(fract(q.y * 3.1 + 0.2 * sin(q.x * 5.0)) - 0.5);
    cr = max(1.0 - smoothstep(0.0, 0.012 + fwidth(q.x * 2.3), w), 0.7 * (1.0 - smoothstep(0.0, 0.02 + fwidth(q.y * 3.1), ring))) * smoothstep(0.3, 0.9, uDmg.x) * 0.5;
  }
  outgoingLight = totalDiffuse * a + totalSpecular * mix(1.0, 0.35, inner) + vec3(0.32, 0.36, 0.38) * cr * 0.25;
  gl_FragColor = vec4(outgoingLight, clamp(a + cr * 0.5, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'car-glass';
  return m;
}

let signs = null;
/** The painted signs; `plate` shifts to the vehicle's own number plate. */
export function decalMaterial(pal, own, plate) {
  if (!signs) {
    signs = new THREE.CanvasTexture(drawSigns());
    signs.anisotropy = 8; signs.colorSpace = THREE.NoColorSpace;
  }
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  const plateId = NAMES.indexOf('plate');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, pal, own, {uSigns: {value: signs}, uPlate: {value: plate}});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', VERT_PARS + '\nattribute vec2 aUv; varying vec2 vSign; uniform vec2 uPlate;')
      .replace('#include <begin_vertex>', VERT_MAIN + `\n  vSign = aUv + (int(aTag.x + 0.5) == ${plateId} ? uPlate : vec2(0.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS + '\nvarying vec2 vSign; uniform sampler2D uSigns;')
      .replace('#include <color_fragment>', /* glsl */`
  diffuseColor.rgb = vPalA.rgb; diffuseColor.a = texture2D(uSigns, vSign).a;
  if (diffuseColor.a < 0.02) discard;
  if (uDmg.x > 0.0) diffuseColor.a *= 1.0 - max(dentAt(vRest).y * uDmg.y, uDmg.z) * 0.95;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vPalB.y * uCabin;')
      .replace('#include <aomap_fragment>', '');
  };
  m.customProgramCacheKey = () => 'car-sign';
  return m;
}

const halfPx = {value: 540};
/**
 * The halos of the lamps, so that a vehicle's lights are seen from kilometres:
 * points that keep a few pixels far away and are bright only from the side
 * the lamp looks to. One draw for all lamps of a vehicle.
 */
export function halos(list, own) {
  const n = list.length;
  const pos = new Float32Array(n * 3), dir = new Float32Array(n * 3), inf = new Float32Array(n * 3);
  list.forEach((h, i) => { pos.set(h.p, i * 3); dir.set(h.d, i * 3); inf.set([LAMPS.indexOf(h.lamp), h.size, h.all ? 1 : 0], i * 3); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aInf', new THREE.BufferAttribute(inf, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 9);
  const m = new THREE.ShaderMaterial({
    uniforms: {uLamp: own.uLamp, uHalf: halfPx},
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 aDir; attribute vec3 aInf;
      uniform vec3 uLamp[${L}]; uniform float uHalf;
      varying vec3 vC;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vec3 d = normalize(mat3(modelViewMatrix) * aDir);
        float dist = length(mv.xyz);
        float face = mix(smoothstep(0.0, 0.9, dot(d, -mv.xyz / dist)), 1.0, aInf.z);
        vC = uLamp[int(aInf.x + 0.5)] * face;
        float lum = max(vC.r, max(vC.g, vC.b));
        float px = projectionMatrix[1][1] * uHalf * aInf.y * (0.5 + 0.5 * face) / max(dist, 0.3);
        // Not smaller than a few pixels, dimmer instead.
        float least = 5.0 + 4.0 * face;
        gl_PointSize = lum < 0.02 ? 0.0 : clamp(px, least, 420.0);
        vC *= min(1.0, 0.25 + px / least);
        gl_Position = projectionMatrix * mv;
        if (lum < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vC;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float r = dot(q, q);
        if (r > 1.0) discard;
        float k = exp(-r * 26.0) * 0.9 + exp(-r * 5.0) * 0.16 * (1.0 - r);
        gl_FragColor = vec4(vC * k, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m);
  p.name = 'car-halos';
  p.renderOrder = 7;
  const v = new THREE.Vector2();
  p.onBeforeRender = (r) => { r.getDrawingBufferSize(v); halfPx.value = v.y / 2; };
  return p;
}
