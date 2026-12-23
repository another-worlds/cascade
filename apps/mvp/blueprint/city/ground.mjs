// The ground between the masses, and the layers of the plan painted on it and
// on the bodies themselves. The rift is cut out of it.
import * as THREE from 'three';
import {spend} from '../bkit.mjs';

export const USE = {
  port: {name: 'Порт', c: '#2fb7c4'}, gate: {name: 'Мегадок', c: '#7f8fa6'}, desk: {name: 'Деловая', c: '#3f7be0'}, trade: {name: 'Торговая на мостах', c: '#e0488f'}, home: {name: 'Жилая', c: '#f0b429'},
  store: {name: 'Склады', c: '#b98a4e'}, power: {name: 'Тяжёлые цеха, пар', c: '#c2492e'}, works: {name: 'Автоматы, почти без людей', c: '#6f6a78'}, yard: {name: 'Цеха', c: '#8a6fb0'}, gap: {name: 'Разрыв: жить нельзя', c: '#5a2a20'},
};
export const uZone = {value: 0};
const SIZE = 24000;

/** The map of the uses and of the gaps, a texture of 2048²: r, g, b — the colour, a — how strong. */
export function zonePicture(plan, px = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d', {willReadFrequently: false}), k = px / SIZE, X = (v) => (v + SIZE / 2) * k;
  g.fillStyle = '#23262b'; g.fillRect(0, 0, px, px);
  // The gaps: a border round everything dirty, longer down the wind.
  g.fillStyle = USE.gap.c; const gap = (x0, z0, x1, z1, d) => { g.beginPath(); g.roundRect(X(x0 - d * 0.65), X(z0 - d * 0.85), (x1 - x0 + d * 2) * k, (z1 - z0 + d * 1.95) * k, d * k); g.fill(); };
  for (const p of plan.parcels) if (p.dirty) gap(...p.box, 500); for (const [x, z, h, heavy] of plan.tiles) gap(x - h, z - h, x + h, z + h, heavy ? 300 : 100);
  g.fillStyle = USE.yard.c; for (const [x, z, h] of plan.tiles) g.fillRect(X(x - h), X(z - h), 2 * h * k + 0.5, 2 * h * k + 0.5);
  for (const p of plan.parcels) { g.fillStyle = USE[p.use].c; g.globalAlpha = 0.5; const [a, b, d, e] = p.box; g.fillRect(X(a - 90), X(b - 90), (d - a + 180) * k, (e - b + 180) * k); g.globalAlpha = 1; g.fillRect(X(a), X(b), (d - a) * k, (e - b) * k); }
  const t = spend(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t;
}

export function buildGround(plan, zones) {
  const n = 160, WIDE = 64000, g = new THREE.PlaneGeometry(WIDE, WIDE, n, n).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 19.6 - (p.getX(i) ** 2 + p.getZ(i) ** 2) / 2e6); g.computeBoundingSphere();
  const seg = plan.rift.flatMap(([half, P]) => P.slice(1).map((b, i) => [P[i], b, half])), m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.95, metalness: 0}); m.name = 'city:ground';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {uZone, uZones: {value: zones}, uRift: {value: seg.map(([a, b]) => new THREE.Vector4(...a, ...b))}, uRiftW: {value: seg.map((s) => s[2] + 30)}});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vG = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vG; uniform float uZone; uniform sampler2D uZones; uniform vec4 uRift[${seg.length}]; uniform float uRiftW[${seg.length}];
float gH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 24634.6345); }
float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); }
float gBar(float x, float r) { float w = fwidth(x) + 1e-4; return clamp((r + 0.5 * w - abs(x)) / w, 0.0, 1.0) * min(1.0, 2.0 * r / w); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float hole = 1e9; for (int i = 0; i < ${seg.length}; i++) { vec2 a = uRift[i].xy, b = uRift[i].zw - a, q = vG.xz - a; hole = min(hole, length(q - b * clamp(dot(q, b) / dot(b, b), 0.0, 1.0)) - uRiftW[i]); } if (hole < 0.0 || (abs(vG.z) < 270.0 && vG.x > -330.0 && vG.x < 620.0)) discard; }
  vec3 plate = vec3(0.105, 0.098, 0.088) * (0.75 + 0.5 * gN(vG.xz / 60.0)) * (0.86 + 0.28 * gN(vG.xz / 7.0)), dust = vec3(0.155, 0.118, 0.082) * (0.62 + 0.42 * gN(mat2(0.8, 0.6, -0.6, 0.8) * vG.xz / 1700.0) + 0.26 * gN(mat2(0.6, 0.8, -0.8, 0.6) * vG.xz / 520.0) + 0.14 * gN(vG.xz / 90.0)) * (0.85 + 0.3 * gN(vG.xz / 23.0));
  vec2 cell = floor(vG.xz / 24.0); plate *= 0.94 + 0.12 * gH(cell); vec2 e = (fract(vG.xz / 24.0) - 0.5) * 24.0; plate *= 1.0 - 0.45 * max(gBar(abs(e.x) - 12.0, 0.12), gBar(abs(e.y) - 12.0, 0.12));
  diffuseColor.rgb = mix(plate, dust, smoothstep(5200.0, 7400.0, length(vG.xz) + 900.0 * gN(vG.xz / 900.0)));
  vec3 zone = texture2D(uZones, vG.xz / ${SIZE.toFixed(1)} + 0.5).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, zone * 0.5, uZone * 0.85);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += texture2D(uZones, vG.xz / ' + SIZE.toFixed(1) + ' + 0.5).rgb * uZone * 0.10;');
  };
  m.customProgramCacheKey = () => 'city:ground';
  const mesh = new THREE.Mesh(g, m); mesh.name = 'city:ground'; mesh.renderOrder = 3; mesh.receiveShadow = true; mesh.userData.noCast = true; return mesh;
}

/** The bodies of the city take the colour of their use (the layer «Зоны»); the shader of the masses is the game's, it only learns one more colour. */
export function tintMasses(root, plan, lists) {
  const use = new Map(plan.parcels.map((p) => [p.id, p.use])), M = new THREE.Matrix4(), V = new THREE.Vector3(), c = new THREE.Color(), seen = new Set();
  root.traverse((im) => {
    if (!im.isInstancedMesh || !im.name.startsWith('mass:')) return; const kind = im.name.slice(5), all = lists[kind]; if (!all) return;
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); V.setFromMatrixPosition(M); const k = all.findIndex((q) => Math.abs(q[0] - V.x) < 0.6 && Math.abs(q[2] - V.z) < 0.6), u = kind.startsWith('works') ? 'yard' : use.get(`${kind}${k}`) ?? null; im.setColorAt(i, u ? c.set(USE[u].c) : c.setRGB(0.16, 0.17, 0.19)); }
    im.instanceColor.needsUpdate = true;
    const m = im.material; if (seen.has(m)) return; seen.add(m); const old = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (sh, r) => { old(sh, r); sh.uniforms.uZone = uZone; const at = 'float roughnessFactor = uMassPar[mk].x;'; if (!sh.fragmentShader.includes(at)) throw new Error('ground: masses.mjs changed its shader'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uZone;').replace(at, `\n#ifdef USE_COLOR\n  diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * 0.75, uZone * 0.88);\n#endif\n  ${at}`).replace('totalEmissiveRadiance += uMassGlow[mk];', 'totalEmissiveRadiance += uMassGlow[mk] * (1.0 - uZone * 0.8);\n#ifdef USE_COLOR\n  totalEmissiveRadiance += vColor.rgb * uZone * 0.11;\n#endif'); };
    m.customProgramCacheKey = () => `${key()}:zone`; m.needsUpdate = true;
  });
}
