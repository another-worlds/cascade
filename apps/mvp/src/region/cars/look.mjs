// How the vehicles are drawn: one lit material for everything solid (the
// surface's number in a corner picks its colour, a lamp's number makes it
// glow, dents and soot come from the damage), one for glass, one for the
// painted signs, and the halos of the lamps. A livery is a set of colours, so
// all vehicles of all liveries share their programs and their shapes.
import * as THREE from 'three';
import {SURFACES, NAMES, INDEX, LIVERY, LAMPS} from './surfaces.mjs';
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
  for (const v of d) v.w *= 1.4;
  return {
    uLamp: {value: Array.from({length: L}, () => new THREE.Vector3())},
    uDent: {value: d},
    uDmg: {value: new THREE.Vector4(0, 0, 0, 0)}, // dents 0…1, soot 0…1, burnt 0…1, −
    uCabin: {value: 0.0},
    uRoom: {value: new THREE.Vector3()}, // the cabin's lamps on the walls
    uMine: {value: 0}, // 1: the one in the driver's seat is the player, his plates are his own
  };
}

/** The player's plates and lines, as on his sleeves (hands/rig.mjs). */
const MINE = ['#6a747f', '#e8752a'].map((v) => { const c = new THREE.Color(v); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; });
const VERT_PARS = /* glsl */`#include <common>
attribute vec4 aTag;
uniform vec4 uPalA[${N}]; uniform vec4 uPalB[${N}]; uniform vec3 uLamp[${L}]; uniform float uMine;
flat varying vec4 vPalA; flat varying vec2 vPalB; flat varying vec3 vGlow; varying float vOpen; varying float vLit; varying vec3 vRest; varying vec3 vRestN; flat varying mat3 vTurn;`;
const VERT_MAIN = /* glsl */`#include <begin_vertex>
{
  int id = int(aTag.x + 0.5);
  vPalA = uPalA[id]; vec4 b = uPalB[id];
  if (uMine > 0.5) { if (id == ${INDEX.coat}) vPalA.rgb = ${MINE[0]}; else if (id == ${INDEX.stripe}) vPalA.rgb = ${MINE[1]}; }
  vPalB = b.xy; vGlow = uLamp[int(b.z + 0.5)];
  vOpen = aTag.y / 255.0; vLit = aTag.w * aTag.w / 65025.0; vRest = position; vRestN = normal;
  #ifdef USE_SKINNING
    vTurn = normalMatrix * mat3(skinMatrix);
  #else
    vTurn = normalMatrix;
  #endif
}`;
// The sun's near map has texels of 4 cm and is looked up round each point, so
// a slanted side would hatch itself: the more slanted, the further out along
// its normal it looks. The map's third row is the way of the light.
const SHADOW_OUT = /* glsl */`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
{
  vec3 out1 = inverseTransformDirection(transformedNormal, viewMatrix);
  float along = dot(out1, normalize(vec3(directionalShadowMatrix[0][0][2], directionalShadowMatrix[0][1][2], directionalShadowMatrix[0][2][2])));
  worldPosition.xyz += out1 * 0.075 * sqrt(max(0.0, 1.0 - along * along));
}
#endif
#include <shadowmap_vertex>`;
// three turns its five taps of the shadow map by a random angle in every pixel:
// on a flat painted panel the soft edge of a shadow reads as woven cloth. A
// body takes nine taps in fixed places instead: the same width, no grain.
const softEdge = () => THREE.ShaderChunk.shadowmap_pars_fragment.replace(/float phi = interleavedGradientNoise[\s\S]*?\) \* 0\.2;/, /* glsl */`
				shadow = 0.0;
				for ( int i = 0; i < 9; i ++ ) {
					vec2 o = vec2( float( i % 3 ) - 1.0, float( i / 3 ) - 1.0 );
					shadow += texture( shadowMap, vec3( shadowCoord.xy + o * radius * 0.72, shadowCoord.z ) ) * ( 2.0 - abs( o.x ) ) * ( 2.0 - abs( o.y ) );
				}
				shadow *= 0.0625;`);
const FRAG_PARS = /* glsl */`#include <common>
flat varying vec4 vPalA; flat varying vec2 vPalB; flat varying vec3 vGlow; varying float vOpen; varying float vLit; varying vec3 vRest; varying vec3 vRestN; flat varying mat3 vTurn;
uniform vec4 uDent[${DENTS}]; uniform vec4 uDmg; uniform float uCabin; uniform vec3 uRoom;
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
const mat3 SKEW = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60);
// The marks of blows at a point: the skin pressed in as flat facets (the tilt
// of its normal), soot round them, holes with a ring of bare metal.
vec3 gTilt = vec3(0.0); float gPress = 0.0, gSoot = 0.0, gBare = 0.0, gHole = 0.0;
void blows(vec3 p, vec3 n) {
  for (int i = 0; i < ${DENTS}; i++) {
    float on = clamp(uDmg.x * ${DENTS}.0 - float(i), 0.0, 1.0);
    if (on <= 0.0) break;
    vec3 d = p - uDent[i].xyz; float r = uDent[i].w;
    float q = dot(d, d) / (r * r);
    if (q > 3.0 + 3.0 * uDmg.z) continue;
    float press = on * (1.0 - smoothstep(0.25, 1.0, q));
    vec3 cell = hash3(floor(SKEW * p * (2.3 / r) + 5.0 * float(i))) - 0.5;
    gTilt += press * (cell * 1.7 - d / r * 0.6);
    gPress = max(gPress, press * (0.75 + cell.y * 0.9));
    gSoot = max(gSoot, on * 0.86 * exp(-q * mix(3.4, 0.8, uDmg.z)));
    for (int k = 0; k < 4; k++) {
      float id = float(i * 4 + k);
      vec3 e = d - (hash3(vec3(id * 3.7 + 1.0, id * 1.9 + 2.0, 9.0)) - 0.5) * r * 1.4;
      e -= n * dot(e, n);
      float a = length(e) / (0.012 + r * (0.012 + 0.026 * fract(id * 0.618))), w = max(0.08, fwidth(a));
      if (a > 9.0) continue;
      gHole = max(gHole, on * (1.0 - smoothstep(0.9 - w, 0.9 + w, a)));
      gBare = max(gBare, on * (1.0 - smoothstep(1.45 - w, 1.45 + w, a)));
      gSoot = max(gSoot, on * 0.95 * exp(-a * a * 0.08));
    }
  }
}`;

/** The material of everything solid. `own` from ownUniforms, `pal` from palette. */
export function bodyMaterial(pal, own) {
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 1, metalness: 0});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, pal, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <begin_vertex>', VERT_MAIN).replace('#include <shadowmap_vertex>', SHADOW_OUT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS)
      .replace('#include <shadowmap_pars_fragment>', softEdge())
      .replace('#include <color_fragment>', /* glsl */`
  diffuseColor.rgb = vPalA.rgb;
  if (uDmg.x > 0.0 && vPalB.y < 0.01) { blows(vRest, normalize(vRestN)); gSoot *= uDmg.y; gBare *= 1.0 - 0.75 * uDmg.z; }
  // Burnt: all colours go to the grey of ash.
  float burnt = uDmg.z * 0.94;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * 0.10 + 0.016, burnt);
  diffuseColor.rgb *= 1.0 - 0.5 * gPress;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.013, 0.013, 0.015), gSoot);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.43), gBare);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), gHole);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(vPalA.w, 0.92, max(gSoot, uDmg.z)), 0.38, gBare * (1.0 - gHole));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vPalB.x * (1.0 - max(gSoot, uDmg.z)), 0.75, gBare * (1.0 - gHole));')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  if (gPress > 0.0) normal = normalize(normal + vTurn * gTilt);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
  totalEmissiveRadiance = vGlow * (1.0 - 0.9 * gSoot) + diffuseColor.rgb * (vPalB.y * uCabin * vOpen + uRoom * vLit);`)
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
  // From inside the sun must not shine back from the pane, it comes through; of the room only a breath is mirrored.
  outgoingLight = totalDiffuse * a + reflectedLight.directSpecular * (1.0 - inner) + mix(reflectedLight.indirectSpecular, min(reflectedLight.indirectSpecular * 0.12, vec3(0.003)), inner) + vec3(0.32, 0.36, 0.38) * cr * 0.25;
  gl_FragColor = vec4(outgoingLight, clamp(a + cr * 0.5, 0.0, 1.0));`);
  };
  m.customProgramCacheKey = () => 'car-glass';
  return m;
}

let signs = null;
/** The painted signs; `plate` shifts to the vehicle's own number plate. */
export function decalMaterial(pal, own, plate) {
  if (!signs) {
    // Only the shape is kept, a byte for a point, the lowest row first.
    const cv = drawSigns(), w = cv.width, h = cv.height, px = cv.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, one = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0, i = (h - 1 - y) * w, j = y * w * 4 + 3; x < w; x++, i++, j += 4) one[i] = px[j];
    signs = new THREE.DataTexture(one, w, h, THREE.RedFormat);
    signs.generateMipmaps = true; signs.minFilter = THREE.LinearMipmapLinearFilter; signs.magFilter = THREE.LinearFilter;
    signs.anisotropy = 8; signs.needsUpdate = true;
  }
  const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.55, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
  const plateId = NAMES.indexOf('plate');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, pal, own, {uSigns: {value: signs}, uPlate: {value: plate}});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', VERT_PARS + '\nattribute vec2 aUv; varying vec2 vSign; uniform vec2 uPlate;')
      .replace('#include <shadowmap_vertex>', SHADOW_OUT)
      .replace('#include <begin_vertex>', VERT_MAIN + `\n  vSign = aUv + (int(aTag.x + 0.5) == ${plateId} ? uPlate : vec2(0.0));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', FRAG_PARS + '\nvarying vec2 vSign; uniform sampler2D uSigns;')
      .replace('#include <shadowmap_pars_fragment>', softEdge())
      .replace('#include <color_fragment>', /* glsl */`
  diffuseColor.rgb = vPalA.rgb; diffuseColor.a = texture2D(uSigns, vSign).r;
  if (diffuseColor.a < 0.02) discard;
  if (uDmg.x > 0.0) { blows(vRest, normalize(vRestN)); diffuseColor.a *= 1.0 - max(max(gSoot * uDmg.y, gBare), uDmg.z) * 0.96; }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (vPalB.y * uCabin + uRoom * vLit);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vOpen; reflectedLight.indirectSpecular *= vOpen;');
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
  list.forEach((h, i) => { pos.set(h.p, i * 3); dir.set(h.d, i * 3); inf.set([LAMPS.indexOf(h.lamp), h.size, h.lamp === 'spark' ? 2 : h.all ? 1 : 0], i * 3); });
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
        float face = aInf.z > 0.5 ? 1.0 : smoothstep(0.0, 0.9, dot(d, -mv.xyz / dist));
        // Close by the lamp itself is seen, its halo would only hide it.
        vC = uLamp[int(aInf.x + 0.5)] * face * (aInf.z > 1.5 ? 1.0 : smoothstep(0.8, 4.0, dist));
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
