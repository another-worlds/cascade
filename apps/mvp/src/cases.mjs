// The seven containers of the goods, made by models/make_cases.py: shapes
// from one file, two pictures that all of them share.
//
//   await loadCases()          before the first frame
//   whole(kind)                a shut container, its middle at the origin
//   core(kind)                 the same with side 0 (+z) open: a lit room with a shelf
//   leaf(kind, side, sealed)   half a door (side −1 left, 1 right), its hinge at the origin
//   far(kind)                  a plain copy for a distance
//   dress(material)            teaches a standard material to read the pictures
//
// Every geometry has `color` (linear), `tint` (how much of the good's colour
// a face takes: 1 all, 2 a piece of rock), `glow` (light of its own), and for
// dress(): `aCase` (where the pictures are read), `aCoat` (roughness and
// metal as a difference from the material's own 0.5 and 0.06). A geometry
// without them is drawn plain.
import * as THREE from 'three';
import {fileBytes} from './files.mjs';
import binFile from '../models/cases.bin';
import head from '../models/cases.json';
import drawFile from '../models/cases_draw.webp';
import shadeFile from '../models/cases_shade.webp';

export const KINDS = Object.keys(head.kinds);
const HINGE = 0.48, FRONT = 0.532, STEP = 1 / 40000, REC = 16;
let bytes = null, index = null, view = null;
const maps = {draw: {value: null}, shade: {value: null}};

export async function loadCases() {
  const picture = async (url) => {
    const bmp = await createImageBitmap(new Blob([await fileBytes(url)], {type: 'image/webp'}), {imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
    const t = new THREE.Texture(bmp);
    t.flipY = false; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  };
  const [b, draw, shade] = await Promise.all([fileBytes(binFile), picture(drawFile), picture(shadeFile)]);
  bytes = b; view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  index = new Uint16Array(b.buffer.slice(b.byteOffset + head.verts * REC, b.byteOffset + b.byteLength));
  maps.draw.value = draw; maps.shade.value = shade;
}

/** What a kind paints its faces with, by the number of the paint. */
const paints = {};
function paintOf(kind) {
  return paints[kind] ??= head.slots.map((s) => {
    const [hex, rough, metal, tint, glow] = head.kinds[kind].paint[s] ?? head.paint[s], c = new THREE.Color(hex);
    return [c.r, c.g, c.b, tint, glow, rough - 0.5, metal - 0.06];
  });
}

/** One geometry of parts: `list` of [name, quarter turns, shift]. */
function join(kind, list) {
  if (!bytes) throw new Error('cases.mjs: loadCases() first');
  const paint = paintOf(kind);
  let nv = 0, ni = 0;
  for (const [name] of list) { nv += head.parts[name][1]; ni += head.parts[name][3]; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), tint = new Float32Array(nv), glow = new Float32Array(nv), at = new Uint16Array(nv * 2), coat = new Float32Array(nv * 2);
  const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const [name, q = 0, shift = [0, 0, 0]] of list) {
    const [v0, n, i0, m] = head.parts[name], s = [0, 1, 0, -1][q], c = [1, 0, -1, 0][q];
    for (let k = 0; k < m; k++) idx[i + k] = index[i0 + k] + v;
    i += m;
    for (let k = 0; k < n; k++, v++) {
      const o = (v0 + k) * REC, x = view.getInt16(o, true) * STEP, y = view.getInt16(o + 2, true) * STEP, z = view.getInt16(o + 4, true) * STEP;
      const nx = view.getInt8(o + 8) / 127, ny = view.getInt8(o + 9) / 127, nz = view.getInt8(o + 10) / 127, p = paint[view.getUint8(o + 6)];
      pos[v * 3] = x * c + z * s + shift[0]; pos[v * 3 + 1] = y + shift[1]; pos[v * 3 + 2] = z * c - x * s + shift[2];
      nor[v * 3] = nx * c + nz * s; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz * c - nx * s;
      col[v * 3] = p[0]; col[v * 3 + 1] = p[1]; col[v * 3 + 2] = p[2];
      tint[v] = p[3]; glow[v] = p[4]; coat[v * 2] = p[5]; coat[v * 2 + 1] = p[6];
      at[v * 2] = view.getUint16(o + 12, true); at[v * 2 + 1] = view.getUint16(o + 14, true);
    }
  }
  const g = new THREE.BufferGeometry(), put = (name, a, size, norm = false) => g.setAttribute(name, new THREE.BufferAttribute(a, size, norm));
  put('position', pos, 3); put('normal', nor, 3); put('color', col, 3); put('tint', tint, 1); put('glow', glow, 1); put('aCase', at, 2, true); put('aCoat', coat, 2);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

const SIDES = [0, 1, 2, 3];
const around = (names, sides = SIDES) => sides.flatMap((q) => names.map((n) => [n, q]));

export function whole(kind) {
  const K = head.kinds[kind];
  return join(kind, [...K.once.map((n) => [n]), ...around([...K.side, ...K.shut])]);
}

export function core(kind) {
  const K = head.kinds[kind];
  return join(kind, [...K.once.map((n) => [n]), [K.room], ...around(K.side), ...around(K.shut, [1, 2, 3])]);
}

export function leaf(kind, side, sealed = false) {
  const n = `${kind}_${side < 0 ? 'L' : 'R'}`, shift = [-Math.sign(side) * HINGE, 0, -FRONT];
  return join(kind, [n, `${n}b`, ...(sealed && head.parts[`${n}s`] ? [`${n}s`] : [])].map((p) => [p, 0, shift]));
}

/** It has no shading of its own, so all of it is a little darker: near and far must not differ. */
export function far(kind) {
  const g = join(kind, [[`far_${kind}`]]), c = g.attributes.color.array;
  for (let i = 0; i < c.length; i++) c[i] *= 0.8;
  return g;
}

/**
 * The pictures on a MeshStandardMaterial with vertex colours. It keeps what the
 * material already does in onBeforeCompile (the good's colour, the glow).
 */
export function dress(material) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function (sh, renderer) {
    before.call(this, sh, renderer);
    sh.uniforms.uCaseDraw = maps.draw; sh.uniforms.uCaseShade = maps.shade;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aCase;\nattribute vec2 aCoat;\nvarying vec2 vCase;\nvarying vec2 vCoat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCase = aCase; vCoat = aCoat;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uCaseDraw;\nuniform sampler2D uCaseShade;\nvarying vec2 vCase;\nvarying vec2 vCoat;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 caseDraw = ( texture2D( uCaseDraw, vCase ).rgb * 255.0 - 128.0 ) / 127.0;
        float caseShade = texture2D( uCaseShade, vCase ).g;
        {
          // One ink: a stencil is light on dark paint and dark on light, a hole is always dark.
          float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, lum > 0.2 ? vec3( 0.018, 0.021, 0.025 ) : vec3( 0.62, 0.65, 0.67 ), clamp( caseDraw.b, 0.0, 1.0 ) * 0.9 );
          diffuseColor.rgb *= 1.0 - 0.94 * clamp( - caseDraw.b, 0.0, 1.0 );
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp( roughnessFactor + vCoat.x, 0.06, 1.0 );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = clamp( metalnessFactor + vCoat.y, 0.0, 1.0 );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
          vec2 s0 = dFdx( vCase ), s1 = dFdy( vCase );
          vec3 a = cross( q1, normal ), b = cross( normal, q0 );
          vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y;
          float det = max( dot( T, T ), dot( B, B ) );
          if ( det > 0.0 ) {
            float k = inversesqrt( det ) * faceDirection;
            normal = normalize( T * k * caseDraw.x + B * k * caseDraw.y + normal * sqrt( max( 0.04, 1.0 - dot( caseDraw.xy, caseDraw.xy ) ) ) );
          }
        }`)
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance *= mix( 0.25, 1.0, caseShade );\n#include <lights_physical_fragment>')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= caseShade; reflectedLight.indirectSpecular *= caseShade;
        reflectedLight.directDiffuse *= mix( 0.45, 1.0, caseShade ); reflectedLight.directSpecular *= mix( 0.3, 1.0, caseShade );`);
  };
  material.customProgramCacheKey = function () { return `${key.call(this)}|cases`; };
  return material;
}
