// The port on the page: takes the plan of yard.mjs, raises it, paints it, lays
// its drawing layer over it. set({boxes, world}) does all of it again, so the
// port follows the slider; nothing here is baked.
import * as THREE from 'three';
import {layout, build} from './yard.mjs';
import {openMaterial, openInk, thing} from './raw.mjs';
import {paintSheet} from './bkit.mjs';
import {createSheet} from './sheet.mjs';

/** What the hall has no need of: colour, roughness, metal, lamp. */
const MORE = {
  slab: [[0.205, 0.2, 0.19], 0.86, 0, 0], road: [[0.075, 0.075, 0.078], 0.82, 0, 0], corr: [[0.3, 0.3, 0.3], 0.52, 0, 0], clad: [[0.34, 0.345, 0.34], 0.5, 0.2, 0],
  glassy: [[0.018, 0.024, 0.03], 0.13, 0.35, 0], day2: [[1, 0.9, 0.76], 0.5, 0, 1], tower: [[0.27, 0.262, 0.25], 0.62, 0, 0], podium: [[0.2, 0.194, 0.186], 0.7, 0, 0], land: [[0.15, 0.142, 0.13], 0.95, 0, 0],
};
const rng = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** The city past the port: the next, larger step of the same plan. A block is two hangars wide; the farther from the port, the higher. */
// The nearer to the frontier, the lower the town: its height is what the land costs.
const TOWN = {core: {high: 1, open: 0.07, base: 1}, middle: {high: 0.24, open: 0.22, base: 0.7}, frontier: {high: 0, open: 0.56, base: 0.42}};

function city(S, end, world) {
  const T = TOWN[world], w = S.world, r = rng(5531), B = 132, ST = 24;
  for (let j = 0; j < 7; j++) for (let i = -6; i <= 5; i++) {
    const x0 = i * (B + ST) + ST / 2 - 6, z0 = end + 86 + j * (B + ST), k = j / 6, d = Math.abs(i + 0.5) / 6;
    if (r() < T.open) continue;                                     // a square
    const h = (10 + 9 * Math.floor(r() * 2) + 12 * k) * T.base;
    if (!T.high) { for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { if (r() < 0.3) continue; const a = 24 + r() * 32, b = 20 + r() * 30, x = x0 + u * 66 + r() * 8, z = z0 + v * 66 + r() * 8; w.box(x, x + a, 0, h * (0.6 + r() * 0.8), z, z + b, 'podium', 0); } continue; }
    w.box(x0, x0 + B, 0, h, z0, z0 + B, 'podium', 0);
    const n = j < 1 ? 0 : 1 + Math.floor(r() * 2 + k);
    for (let q = 0; q < n; q++) {
      const a = 26 + r() * 18, b = 26 + r() * 18, x = x0 + 8 + r() * (B - a - 16), z = z0 + 8 + r() * (B - b - 16), H = h + (50 + 230 * k * r() + 40 * r()) * (1 - 0.45 * d) * T.high, s1 = H * (0.55 + 0.25 * r());
      w.box(x, x + a, h, s1, z, z + b, 'tower', 0); w.box(x + a * 0.14, x + a * 0.86, s1, H, z + b * 0.14, z + b * 0.86, 'tower', 0); w.box(x + a * 0.3, x + a * 0.7, H, H + 6, z + b * 0.3, z + b * 0.7, 'podium', 0);
    }
  }
}

export function createOutside({head, glow = {}, cut, world, air, shadows}) {
  const names = [...head.names, ...Object.keys(MORE)], mats = [...head.mats, ...Object.values(MORE)], now = {env: null};
  const free = (root) => { const seen = new Set(); root.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); seen.add(o.material); }); for (const m of seen) m.dispose(); world.remove(root); };

  /** Where things touch the ground it is darker: their footprints, softened. */
  function shade(feet, area) {
    const n = 2048, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), kx = n / area.z, kz = n / area.w; g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    for (const [blur, dark] of [[2.2, 0.34], [0.5, 0.42]]) { g.filter = `blur(${blur * kx}px)`; g.fillStyle = `rgba(0,0,0,${dark})`; for (const [x0, z0, x1, z1] of feet) g.fillRect((x0 - area.x) * kx, (z0 - area.y) * kz, (x1 - x0) * kx, (z1 - z0) * kz); }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t;
  }

  function set(input) {
    const old = now.root ? {...now} : null;       // the old port goes after the new one stands: its programs are taken over, not built again
    const P = layout(input), B = build(P), root = new THREE.Group(), feet = [];
    // One sheet of paint for the whole port: every prototype writes into the same list.
    for (const t of B.things) { t.S.inks = B.S.inks; t.make(t.S); }
    const lies = (o, x = 0, z = 0, a = 0) => { if (o[0] !== 'box') return; const lo = o[1].map((v, i) => Math.min(v, o[2][i])), hi = o[1].map((v, i) => Math.max(v, o[2][i])); if (hi[1] < 0.7 || lo[1] > 0.9 || hi[0] - lo[0] > 200) return; const c = Math.abs(Math.cos(a)) > 0.5; feet.push(c ? [x + (Math.cos(a) > 0 ? lo[0] : -hi[0]), z + (Math.cos(a) > 0 ? lo[2] : -hi[2]), x + (Math.cos(a) > 0 ? hi[0] : -lo[0]), z + (Math.cos(a) > 0 ? hi[2] : -lo[2])] : [x + Math.min(lo[2], -hi[2]), z + Math.min(lo[0], -hi[0]), x + Math.max(hi[2], -lo[2]), z + Math.max(hi[0], -lo[0])]); };
    for (const o of B.S.ops) lies(o);
    for (const t of B.things) for (const [x, y, z, a = 0] of t.at) { if (y > 1) continue; if (t.S.name === 'container') { const c = Math.abs(Math.cos(a)) > 0.5; feet.push(c ? [x - 6.1, z - 1.22, x + 6.1, z + 1.22] : [x - 1.22, z - 6.1, x + 1.22, z + 6.1]); } else for (const o of t.S.ops) lies(o, x, z, a); }
    const area = new THREE.Vector4(-132, 36, 264, P.end + 60 - 36), dark = shade(feet, area), paint = paintSheet(B.S.inks);
    const O = {names, mats, glow, cut}, ground = openMaterial(names, mats, glow, {cut, shade: dark, area}), many = openMaterial(names, mats, glow, {cut}), tinted = openMaterial(names, mats, glow, {cut}), ink = openInk(paint, cut);
    root.add(thing(B.S, {...O, material: ground, ink}));
    for (const t of B.things) root.add(thing(t.S, {...O, at: t.at, material: t.S.name === 'container' ? tinted : many, ink}));
    const C = {ops: [], name: 'city', inks: []}; { const s = new B.S.constructor('city'); city(s, P.end, P.c.world); C.ops = s.ops; } root.add(thing(C, {...O, material: many}));
    root.name = 'bp:outside'; world.add(root);
    shadows.apply(root); root.traverse((o) => { if (o.isMesh && o.name === 'bp:yard') o.castShadow = true; });
    const all = [ground, many, tinted, ink], sheet = createSheet(air, B.S.draw, {norms: {dock: {src: 'Bartholdi и Hackman, §2.5'}, dockyard: {src: 'СП 316, 7.1.10'}}});
    Object.assign(now, {root, P, B, paint, shade: dark, sheet, mats: all, feet});
    if (now.env) light(now.env);
    if (old) { free(old.root); old.paint.map.dispose(); old.paint.table.dispose(); old.shade.dispose(); old.sheet.dispose(); }
    return now;
  }
  function light(tex) { now.env = tex; for (const m of now.mats) { m.envMap = tex; m.envMapIntensity = 1; } }
  return {set, light, now};
}
