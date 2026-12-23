// The ship's marks on the page: the arts of ship-plan.mjs on one sheet, laid
// where ship-fit.mjs found the skin. Outside a mark is lit as the hull is and
// takes its shade; inside it takes the cabin's baked light at its corners.
import * as THREE from 'three';
import {paintSheet} from './bkit.mjs';
import {shipMarks, MODULES, OWNERS} from './ship-plan.mjs';
import fit from './ship-marks.json';

const LOOKS = {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1};
const PREMUL = (sh) => {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', `vec4 ink = texture2D(map, vMapUv, -0.4); if (ink.a < 0.004) discard;
  { vec2 tp = vMapUv * float(textureSize(map, 0).x); float near = 1.0 / max(max(length(dFdx(tp)), length(dFdy(tp))), 1e-4), g = fwidth(ink.a);
    float a = mix(ink.a, clamp((ink.a - 0.5) / max(g, 0.02) + 0.5, 0.0, 1.0), smoothstep(1.2, 2.2, near) * smoothstep(0.02, 0.05, g));
    diffuseColor.rgb *= ink.rgb / ink.a; diffuseColor.a = a; }`)
    .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb *= gl_FragColor.a;');
};

/** Paint the marks on a ship made by buildShip(). `owner`: a colour of OWNERS. */
export function markShip(ship, {owner = 'teal'} = {}) {
  const plan = shipMarks(), at = new Map(fit.marks.map((q) => [q.id, q]));
  const sheet = paintSheet(plan.map((m) => ({id: m.id, w: m.w, h: m.h, ppm: m.ppm, art: m.art, p0: [0, 0, 0], u: [0, 0, 0], v: [0, 0, 0], glow: 0, rough: 0.5})), 2048), uvOf = (i) => sheet.table.image.data.subarray(i * 16 + 12, i * 16 + 16);
  const groups = {};
  plan.forEach((m, i) => { const q = at.get(m.id); if (q) (groups[q.part] ??= []).push([m, q, uvOf(i)]); });
  const root = {};
  ship.group.traverse((o) => { if (o.name) root[o.name.replace(/\.?001$/, '')] ??= o; });
  const kitUniform = ship.cabin.material.userData, marks = [], meshes = [];
  // The aft wall of the upper deck is a plain rectangle, its upper corners stand out of the hull: here they go back under the skin.
  ship.group.traverse((o) => {
    if (o.name !== 'kit:upper') return;
    const p = o.geometry.attributes.position, w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) if (Math.abs(w.fromBufferAttribute(p, i).z - 1.5) < 0.02 && w.y > 1.9 && Math.abs(w.x) > 1.6) p.setX(i, Math.sign(w.x) * 1.6);
    p.needsUpdate = true;
  });
  for (const [part, list] of Object.entries(groups)) {
    const pos = [], nor = [], uv = [], col = [], luv = [], idx = [], inside = part === 'cabin';
    for (const [m, q, [x0, y0, x1, y1]] of list) {
      const n = new THREE.Vector3(...q.u).cross(new THREE.Vector3(...q.v)), NX = q.nx ?? 2, NY = q.ny ?? 2, base = pos.length / 3;
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
        const a = i / (NX - 1), b = j / (NY - 1);
        for (let k = 0; k < 3; k++) pos.push(q.c[k] + q.u[k] * (a - 0.5) * q.w + q.v[k] * (b - 0.5) * q.h);
        nor.push(n.x, n.y, n.z); uv.push(x0 + (x1 - x0) * a, y1 + (y0 - y1) * b);
        if (inside) { const t = (j * NX + i) * 2; luv.push(q.luv[t] / 65535, q.luv[t + 1] / 65535); } else col.push(q.ao, q.ao, q.ao);
      }
      for (let j = 0; j + 1 < NY; j++) for (let i = 0; i + 1 < NX; i++) { const o = base + j * NX + i; idx.push(o, o + 1, o + NX + 1, o, o + NX + 1, o + NX); }
      marks.push({m, q, n, part});
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (inside) g.setAttribute('aLuv', new THREE.Float32BufferAttribute(luv, 2)); else g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const mat = inside ? new THREE.MeshBasicMaterial({map: sheet.map, ...LOOKS}) : new THREE.MeshStandardMaterial({map: sheet.map, vertexColors: true, roughness: 0.5, metalness: 0, ...LOOKS});
    mat.name = inside ? 'bp:shipink:in' : 'bp:shipink';
    mat.onBeforeCompile = (sh) => {
      PREMUL(sh);
      if (!inside) return;
      sh.uniforms.uKitLight = kitUniform.light; sh.uniforms.uKitDim = kitUniform.dim;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLuv; uniform sampler2D uKitLight; uniform float uKitDim; varying vec3 vLm;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vLm = texture2D(uKitLight, aLuv).rgb; vLm = vLm * vLm * ${kitUniform.range.toFixed(1)} * uKitDim;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLm;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectDiffuse *= vLm;');
    };
    mat.customProgramCacheKey = () => mat.name;
    const mesh = new THREE.Mesh(g, mat); mesh.name = `marks:${part}`; mesh.renderOrder = -1; mesh.userData.noCast = true;
    // A mark of a moving part goes with it.
    (inside || part === 'hull' ? ship.group : root[part]).add(mesh); meshes.push(mesh);
  }

  // The owner's colour: whole panels of the hull, the border lies in the joint.
  let hull = null;
  ship.group.traverse((o) => { if (o.isMesh && o.material.name === 'hull' && (!hull || o.geometry.attributes.position.count > hull.geometry.attributes.position.count)) hull = o; });
  hull.geometry = hull.geometry.clone();
  const own = hull.geometry.attributes.color, size = own.itemSize, was = Float32Array.from({length: own.count * size}, (_, i) => own.getComponent(i / size | 0, i % size)), attr = new THREE.BufferAttribute(was.slice(), size);
  hull.geometry.setAttribute('color', attr);
  function paint(name) {
    const k = OWNERS[name].map((v, a) => v / fit.hull[a]);
    for (const [from, n] of fit.owned) for (let i = from; i < from + n; i++) for (let a = 0; a < 3; a++) attr.array[i * size + a] = was[i * size + a] * k[a];
    attr.needsUpdate = true;
  }
  paint(owner);

  const M = new THREE.Matrix4(), o = new THREE.Vector3(), d = new THREE.Vector3(), h = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  /** The mark the eyes look at: {say, rule, from, module}. `from`, `to`: the eyes and the way they look, in the scene. */
  function seen(eye, way, reach = 7) {
    let best = null, z = reach;
    for (const part of Object.keys(groups)) {
      const mesh = meshes.find((q) => q.name === `marks:${part}`);
      M.copy(mesh.matrixWorld).invert(); o.copy(eye).applyMatrix4(M); d.copy(way).transformDirection(M);
      for (const t of marks) {
        if (t.part !== part) continue;
        const c = d.dot(t.n); if (c > -0.12) continue;
        h.set(...t.q.c).sub(o); const s = h.dot(t.n) / c; if (s < 0.1 || s > z) continue;
        h.copy(o).addScaledVector(d, s).sub(U.set(...t.q.c));
        if (Math.abs(h.dot(U.set(...t.q.u))) > t.q.w / 2 + 0.06 || Math.abs(h.dot(V.set(...t.q.v))) > t.q.h / 2 + 0.06) continue;
        z = s; best = t.m;
      }
    }
    return best && {say: best.say, rule: best.rule, from: best.from, module: MODULES[best.mod].name};
  }
  return {marks: plan, meshes, sheet, paint, seen, show: (v) => { for (const m of meshes) m.visible = v; }};
}
