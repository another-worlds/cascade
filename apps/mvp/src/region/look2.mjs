// The look of six places of the district: the inn «Ночлежка у шлюза», the
// post «Кордон», the camp «Семь ветров», the stand «Ржавая», the garage
// «Колесо», the relay. Each is a module of src/region/looks/ that builds the
// place of simple parts; their light is baked (tools/bake-looks.mjs), so a
// place is one material and a few meshes.
//
//   LOOKS2[id]            whether this file draws the place
//   buildLook2(id, P)     the same answer as pieces.mjs's Look gives: {group,
//                         colliders, anchors, doors, people, look, update, dispose}
//   JUMPS                 good points of view for the debugger's list
import * as THREE from 'three';
import {navLights, placeUniforms, FONT} from '../places.mjs';
import {glowTexture} from '../outpost.mjs';
import {makePeople} from '../people.mjs';
import {LOOKS, dressed} from './looks/index.mjs';
import {hashOf, PATTERN} from './looks/build.mjs';
import {SCREEN} from './looks/common.mjs';
import {slimGeometry, slimTexture} from './slim.mjs';
import {lookMaterial, groundMaterial, DOORS} from './looks/material.mjs';
import {withDark} from './daily/dark.mjs';
import {fileBytes} from '../files.mjs';
import {roomsAir, shut} from './air.mjs';
import lightUrl from '../../models/looks_light.bin';
import lightHead from '../../models/looks_light.json';
import {planRooms} from './seen.mjs';

let lightBin = null;
/** Fetch the baked light, before the first place is built. */
export async function loadLooks() { lightBin = await fileBytes(lightUrl); }

export const LOOKS2 = Object.fromEntries(Object.keys(LOOKS).map((id) => [id, true]));

// ---------- texts ----------

/** Every text and picture of a place on one sheet; each label gets its corner coordinates. */
function atlasOf(B) {
  const W = 2048, pad = 3, seen = new Map(), cells = [];
  let x = 0, y = 0, row = 0;
  for (const l of B.labels) {
    const key = JSON.stringify([l.text, l.w, l.h, {...l.style, draw: undefined, part: 0}]);
    if (seen.has(key)) { l.cell = seen.get(key); continue; }
    // About 220 texels a metre for a sign, more for small print, never more than 640 wide.
    const d = Math.min(l.style.px ?? 420, 900 / l.w, 512 / l.h), w = Math.max(24, Math.round(l.w * d)), h = Math.max(14, Math.round(l.h * d));
    cells.push(l.cell = {w, h, l}); seen.set(key, l.cell);
  }
  cells.sort((a, b) => b.h - a.h);
  for (const c of cells) { if (x + c.w + pad * 2 > W) { x = 0; y += row; row = 0; } c.x = x + pad; c.y = y + pad; x += c.w + pad * 2; row = Math.max(row, c.h + pad * 2); }
  const H = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(64, y + row)))), cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d', {willReadFrequently: true});
  for (const c of cells) {
    const {text, style: s} = c.l;
    g.save(); g.translate(c.x, c.y); g.beginPath(); g.rect(0, 0, c.w, c.h); g.clip();
    if (s.bg) { g.fillStyle = s.bg; g.fillRect(-2, -2, c.w + 4, c.h + 4); }
    if (s.draw) s.draw(g, c.w, c.h);
    else {
      const lines = String(text).split('\n'), k = s.size ?? (0.74 / lines.length);
      let px = c.h * k; const set = () => { g.font = `${s.weight ?? 600} ${px}px ${FONT}`; };
      set();
      const wide = Math.max(...lines.map((t) => g.measureText(t).width)), room = c.w * (s.margin ?? 0.94);
      if (wide > room) { px *= room / wide; set(); }
      g.fillStyle = s.fg ?? '#e9dfca'; g.textBaseline = 'middle'; g.textAlign = s.align ?? 'center';
      const x0 = s.align === 'left' ? c.w * 0.03 : s.align === 'right' ? c.w * 0.97 : c.w / 2;
      lines.forEach((t, i) => g.fillText(t, x0, c.h * (i + 0.5) / lines.length + px * 0.05));
    }
    g.restore();
  }
  // Letters without a board are cut out by their alpha: their edges take the letters' colour, not black.
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  for (const l of B.labels) {
    const c = l.cell, p = B.parts.get(l.part), e = 0.5;
    p.uv ??= [];
    const u0 = (c.x + e) / W, u1 = (c.x + c.w - e) / W, v0 = 1 - (c.y + c.h - e) / H, v1 = 1 - (c.y + e) / H;
    // The order of quad(): the lower row, then the upper one.
    [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].forEach(([a, b], i) => { p.uv[(l.from + i) * 2] = a; p.uv[(l.from + i) * 2 + 1] = b; });
  }
  return slimTexture(t);
}

// ---------- geometry ----------

/** The light of a part without shadows: only when the baked one is out of date. */
function plainLight(B, p) {
  const n = p.pos.length / 3, out = new Uint8Array(n * 3), R = lightHead.range;
  for (let i = 0; i < n; i++) {
    const c = [0.03, 0.03, 0.03];
    for (const e of B.emitters) {
      const d = [0, 1, 2].map((a) => e.p[a] - p.pos[i * 3 + a]), q = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, l = Math.sqrt(q) || 1e-3, k = Math.max(0, (p.nor[i * 3] * d[0] + p.nor[i * 3 + 1] * d[1] + p.nor[i * 3 + 2] * d[2]) / l * 0.8 + 0.2) / Math.max(q, 0.1) / Math.PI;
      const s = e.n ? 4 * Math.hypot(...e.u) * Math.hypot(...e.w) * Math.max(0, -(e.n[0] * d[0] + e.n[1] * d[1] + e.n[2] * d[2]) / l) : 1, L = e.n ? e.L : e.I;
      for (let a = 0; a < 3; a++) c[a] += L[a] * k * s * 0.5;
    }
    for (let a = 0; a < 3; a++) out[i * 3 + a] = Math.min(255, Math.round(Math.sqrt(Math.min(c[a], R) / R) * 255));
  }
  return out;
}

function bakedOf(id, B, p) {
  const h = lightHead.places[id]?.parts[p.name], n = p.pos.length / 3;
  if (h && h[0] === hashOf(p) && h[2] === n) return new Uint8Array(lightBin.buffer, lightBin.byteOffset + h[1], n * 3);
  console.warn(`look ${id}: the light of «${p.name}» is out of date, run tools/bake-looks.mjs`);
  return plainLight(B, p);
}

function geometryOf(id, B, p) {
  const g = new THREE.BufferGeometry(), n = p.pos.length / 3, nor = new Int8Array(n * 4), par = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { for (let a = 0; a < 3; a++) nor[i * 4 + a] = Math.round(p.nor[i * 3 + a] * 127); }
  par.set(p.par);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(p.col), 4, true));
  g.setAttribute('aPar', new THREE.BufferAttribute(par, 4, true));
  g.setAttribute('aLit', new THREE.BufferAttribute(bakedOf(id, B, p), 3, true));
  if (p.mv?.length) g.setAttribute('aMv', new THREE.BufferAttribute(new Float32Array(p.mv), 4));
  if (p.uv) { const uv = new Float32Array(n * 2); p.uv.forEach((v, i) => { uv[i] = v; }); g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2)); }
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(p.idx) : new Uint32Array(p.idx), 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/** The sheet of the open ground: only where a lamp reaches it; then the ruts and the trodden places. */
function groundOf(id, B, p) {
  const pos = [], col = [], lit = [], uv = [], idx = [], R = lightHead.range;
  if (p) {
    const L = bakedOf(id, B, p), n = p.pos.length / 3, map = new Int32Array(n).fill(-1);
    const put = (i) => { if (map[i] < 0) { map[i] = pos.length / 3; pos.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); col.push(0, 0, 0, 0); lit.push(L[i * 3], L[i * 3 + 1], L[i * 3 + 2]); uv.push(0, 0); } return map[i]; };
    for (let k = 0; k < p.idx.length; k += 3) { const t = [p.idx[k], p.idx[k + 1], p.idx[k + 2]]; if (t.every((i) => L[i * 3] + L[i * 3 + 1] + L[i * 3 + 2] < 30)) continue; idx.push(...t.map(put)); }
  }
  for (const m of B.marks) {
    const k = Math.round(Math.sqrt(Math.min(1, m.k ?? 1) / R) * 255), base = pos.length / 3;
    if (m.kind === 'ruts') {
      // A strip along points; across from −1 to 1.
      let s = 0;
      m.pts.forEach((q, i) => {
        const a = m.pts[Math.max(0, i - 1)], b = m.pts[Math.min(m.pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
        if (i) s += Math.hypot(q[0] - m.pts[i - 1][0], q[1] - m.pts[i - 1][1]);
        const e = i === 0 || i === m.pts.length - 1 ? 0 : k;
        for (const u of [-1, 1]) { pos.push(q[0] + nx * u * m.w / 2, 0.034, q[1] + nz * u * m.w / 2); col.push(0, 0, 0, 1); lit.push(e, e, e); uv.push(u, s); }
        if (i) { const o = base + i * 2; idx.push(o - 2, o - 1, o + 1, o - 2, o + 1, o); }
      });
    } else {
      const c = Math.cos(m.yaw ?? 0), n = Math.sin(m.yaw ?? 0);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = u * m.rx, z = v * m.rz; pos.push(m.x + x * c + z * n, (m.y ?? 0) + 0.03, m.z - x * n + z * c); col.push(0, 0, 0, 2); lit.push(k, k, k); uv.push(u, v); }
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(col), 4, true));
  g.setAttribute('aLit', new THREE.BufferAttribute(new Uint8Array(lit), 3, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeBoundingSphere();
  return g;
}

/** The soft glows of all lamps of a place: one draw call. */
function halosOf(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.flatMap((h) => h.p)), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(list.flatMap((h) => h.c.map((v) => v * (h.k ?? 0.55)))), 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(list.map((h) => h.size)), 1));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 5;
  const m = new THREE.PointsMaterial({map: glowTexture(), size: 1, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSize;')
      .replace('gl_PointSize = size;', 'gl_PointSize = size * aSize;')
      // A little nearer to the eye than the lamp, so that its own glass does not cut the glow.
      .replace('#include <project_vertex>', '#include <project_vertex>\n  float lampOn = roomLight(mvPosition.xyz); mvPosition.xyz *= 1.0 - 0.22 / max(0.4, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;')
      .replace('gl_PointSize *= ( scale / - mvPosition.z );', 'gl_PointSize = min(gl_PointSize * (scale / -mvPosition.z), 420.0) * lampOn;');
    withDark(sh, {vertex: true});
  };
  m.customProgramCacheKey = () => 'look-halo';
  const o = new THREE.Points(g, m);
  o.name = 'look:halos'; o.userData.noCast = true; o.renderOrder = 6;
  return o;
}

/** Steam over kettles and pots: soft puffs that rise, widen and thin out; one draw call a place. */
function steamOf(list) {
  const pos = [], q = [], col = [];
  for (const s of list) for (let i = 0; i < s.n; i++) { pos.push(...s.p); q.push(i / s.n + ((i * 7) % 5) * 0.017, s.h, s.r, s.k); col.push(1, 0.94, 0.86); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('aSteam', new THREE.BufferAttribute(new Float32Array(q), 4));
  g.computeBoundingSphere(); g.boundingSphere.radius += 1.5;
  const m = new THREE.PointsMaterial({map: glowTexture(), size: 1, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false});
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSteamT = placeUniforms.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSteam; uniform float uSteamT;')
      .replace('#include <color_vertex>', 'float st = fract(aSteam.x + uSteamT * 0.17);\n#include <color_vertex>\n  vColor *= aSteam.w * smoothstep(0.0, 0.16, st) * (1.0 - st) * (1.0 - st);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += vec3(sin(uSteamT * 0.8 + aSteam.x * 17.0) * 0.07 * st, aSteam.y * st * (1.35 - 0.35 * st), cos(uSteamT * 0.6 + aSteam.x * 23.0) * 0.07 * st);')
      .replace('gl_PointSize = size;', 'gl_PointSize = size * aSteam.z * (0.3 + 0.9 * st);')
      .replace('gl_PointSize *= ( scale / - mvPosition.z );', 'gl_PointSize = min(gl_PointSize * (scale / -mvPosition.z), 420.0);');
  };
  m.customProgramCacheKey = () => 'look-steam';
  const o = new THREE.Points(g, m);
  o.name = 'look:steam'; o.userData.noCast = true; o.renderOrder = 7;
  return o;
}

let glassMat = null;
function glassOf(list) {
  const pos = [], nor = [], idx = [];
  for (const q of list) {
    const lo = [0, 1, 2].map((i) => Math.min(q.a[i], q.b[i])), hi = [0, 1, 2].map((i) => Math.max(q.a[i], q.b[i])), d = hi.map((v, i) => v - lo[i]), ax = d.indexOf(Math.min(...d)), u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (const s of [1, -1]) {
      const base = pos.length / 3, n = [0, 0, 0]; n[ax] = s;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[ax] = s > 0 ? hi[ax] : lo[ax]; p[u] = a ? hi[u] : lo[u]; p[v] = b ? hi[v] : lo[v]; pos.push(...p); nor.push(...n); }
      s > 0 ? idx.push(base, base + 1, base + 2, base, base + 2, base + 3) : idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  glassMat ??= new THREE.MeshStandardMaterial({name: 'look:glass', color: 0x9fb6bd, transparent: true, opacity: 0.13, roughness: 0.06, metalness: 0, depthWrite: false, envMapIntensity: 1.6});
  const m = new THREE.Mesh(g, glassMat);
  m.name = 'look:glass'; m.userData.noCast = true; m.renderOrder = 4;
  return m;
}

// ---------- people ----------

/** The clothes that fit a role. */
const FIGURE = {смотрительница: 'woman', водитель: 'coat', механик: 'mechanic', торговец: 'coat', кассир: 'clerk', повар: 'stoker', старатель: 'docker', начальник: 'coat', дежурный: 'clerk', барыга: 'woman', хакерша: 'traveller', стрелок: 'coat', кашеварка: 'woman', мастер: 'mechanic', 'хозяин гаража': 'coat'};
/** Outside everybody wears a suit: the figure under it. */
const suitOf = (figure) => `${['docker', 'mechanic', 'stoker', 'woman'].includes(figure) ? figure : 'mechanic'}+suit`;
/**
 * The people of a place's spots and of the look's own walks. The answer is the
 * one of pieces.mjs: {byId, show(id, on), update(t, eye)}; a part that draws
 * somebody itself hides ours by show(id, false).
 */
function peopleOf(P, B, root, light) {
  const floors = new Map(), byId = {}, crowd = [];
  const at = (y) => { const k = y.toFixed(3); if (!floors.has(k)) floors.set(k, {y, stand: [], walk: [], of: [], ofWalk: []}); return floors.get(k); };
  for (const s of P.spots ?? []) {
    if ((s.kind !== 'npc' && s.kind !== 'guard') || s.unseen || B.noPeople?.has(s.id)) continue;
    const f = at(s.pose === 'sit' ? s.pos[1] + 0.3 * (B.up ?? 0) : s.pos[1] + (B.up ?? 0));
    const own = s.figure ?? B.figures?.[s.id] ?? FIGURE[s.role] ?? (s.kind === 'guard' ? 'stoker' : undefined), fig = s.suit ? suitOf(own) : own, a = (s.yaw ?? 0) * Math.PI / 180;
    // One who walks goes along his way of the data, or five metres to where he looks, and back.
    const way = s.patrol ?? (s.pose === 'walk' ? [[s.pos[0], s.pos[2]], [s.pos[0] - Math.sin(a) * 5, s.pos[2] - Math.cos(a) * 5]] : null);
    if (way) { f.walk.push({a: way[0], b: way[1], n: 1, v: 1.1, figure: fig}); f.ofWalk.push(s); } else { f.stand.push([s.pos[0], s.pos[2], a, s.pose ?? 'stand', fig]); f.of.push(s); }
  }
  // A walk of the look may be the round of a guard's spot (`id`): then show(id, false) hides him too.
  for (const w of B.walks ?? []) { const f = at(w.y ?? 0); f.walk.push(w.suit ? {...w, figure: suitOf(w.figure)} : w); f.ofWalk.push(w.id ? (P.spots ?? []).find((s) => s.id === w.id) : null); }
  for (const f of floors.values()) {
    const c = makePeople(f, root, {y: f.y, light});
    if (!c) continue;
    crowd.push(c);
    f.of.forEach((s, i) => { byId[s.id] = {spot: s, person: c.list[i], y: f.y}; });
    f.ofWalk.forEach((s, i) => { if (s) byId[s.id] = {spot: s, person: c.list[f.stand.length + i], y: f.y}; });
  }
  return {
    byId, root,
    show(id, on) {
      const b = byId[id];
      if (!b) return false;
      const p = b.person; b.off = !on;
      // Far away: the figure's own way or place is kept for the day he comes back.
      if (p.way) { p.kept ??= p.way; p.way = on ? p.kept : {...p.kept, a: [1e6, 1e6], b: [1e6, 1e6 + p.L]}; } else if (!on) { p.kept ??= p.x; p.x = 1e6; } else if (p.kept !== undefined) p.x = p.kept;
      return true;
    },
    update(t, eye, unseen) { for (const c of crowd) c.update(t, eye, unseen); },
  };
}
/** The baked light where somebody stands: the nearest points of the bake. */
function lightAt(id) {
  const list = lightHead.places[id]?.probes ?? [];
  return (x, y, z) => {
    const c = [0, 0, 0], d = [0, 0, 0];
    let w = 0, sun = 0;
    for (const p of list) {
      const q = (p[1] - x) ** 2 + 2 * (p[2] - y) ** 2 + (p[3] - z) ** 2, k = 1 / (q + 0.1) ** 2;
      if (q > 60) continue;
      w += k; sun += p[10] * k;
      for (let a = 0; a < 3; a++) { c[a] += p[4 + a] * k; d[a] += p[7 + a] * k; }
    }
    if (!w) return null;
    const l = Math.hypot(...d) / w, s = (c[0] + c[1] + c[2]) / w || 1;
    // Beside a lamp a figure must not burn out: a soft shoulder over 0.9.
    const top = Math.max(...c) / w * 1.15, dim = top > 0.9 ? (0.9 + 0.9 * (1 - Math.exp(-(top - 0.9) / 1.6))) / top : 1;
    return {c: c.map((v) => v / w * 1.15 * dim), d: d.map((v) => v / w / Math.max(1e-4, l) * Math.min(0.75, l / s)), sun: sun / w > 0.5 ? 1 : 0};
  };
}

// ---------- doors ----------

const clamp = (v) => Math.min(1, Math.max(0, v));
/**
 * The doors of a place, with the interface of pieces.mjs: byId[id] = {id, spot,
 * k: 0 shut … 1 open, lock, hold}. `lock` keeps it shut, `hold` 'open' | 'shut'
 * orders it, the two doors of an airlock (`pair`) are never open together. The
 * leaves move in the shader, what stops bodies moves with them, the lamp over
 * a door says whether it lets you in.
 */
function doorsOf(B, P, u, root, colliders) {
  const byId = {}, spots = Object.fromEntries((P.spots ?? []).map((s) => [s.id, s]));
  const all = B.doors.map((b, i) => {
    const s = spots[b.id], ax = s.axis === 'x' ? 0 : 2, nx = 2 - ax;
    const d = {id: s.id, spot: s, ax, nx, w: s.max[ax] - s.min[ax], h: s.max[1] - s.min[1], c: s.min.map((v, a) => (v + s.max[a]) / 2), k: 0, lock: s.lock ?? null, hold: null, pair: s.pair ?? null, i, faces: b.faces, col: {type: 'box', min: s.min.slice(), max: s.max.slice(), id: `${s.id}_leaf`}, colour: -1};
    colliders.push(d.col);
    return (byId[s.id] = d);
  });
  if (!all.length) return {byId, step() {}};
  for (const d of all) d.pair = d.pair ? byId[d.pair] ?? null : null;
  const M = new THREE.Matrix4(), q = new THREE.Color(), lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.44, 0.036, 0.014), new THREE.MeshBasicMaterial({color: 0xffffff}), all.length * 2);
  lamps.name = 'look:door-lamps'; lamps.frustumCulled = false; lamps.userData.keep = lamps.userData.noCast = true;
  const TONES = [[1.05, 0.016, 0.01], [0.0, 0.62, 0.10], [1.15, 0.40, 0.0], [0.10, 0.055, 0.015]]; // LAMP of locks/look.mjs: brighter ones wash out
  const show = (d) => {
    // Red: locked. Green: come in. Yellow: wait, the other door of the lock is open.
    const v = d.tone ?? (d.lock || d.hold === 'shut' ? 0 : d.k > 0.05 || !(d.pair && d.pair.k > 0.05) ? 1 : 2); // tone: locks.mjs, 3 is dark
    if (v === d.colour) return;
    d.colour = v;
    for (const f of [0, 1]) lamps.setColorAt(d.i * 2 + f, q.setRGB(...TONES[v]));
    lamps.instanceColor.needsUpdate = true;
  };
  for (const d of all) {
    for (const f of [0, 1]) { const p = d.c.slice(); p[1] = d.spot.max[1] + 0.05; p[d.nx] = d.faces[f] + (f ? 0.007 : -0.007); M.makeRotationY(d.ax === 0 ? 0 : Math.PI / 2); M.setPosition(...p); lamps.setMatrixAt(d.i * 2 + f, M); }
    show(d);
  }
  root.add(lamps);
  const across = (d, e) => Math.abs(e[d.nx] - d.c[d.nx]), along = (d, e) => Math.max(0, Math.abs(e[d.ax] - d.c[d.ax]) - d.w / 2);
  const step = (dt, eye) => {
    for (const d of all) {
      const big = d.w > 3, up = eye[1] - d.spot.min[1], on = up > -0.5 && up < d.h + 1.5;
      let want = on && across(d, eye) < (big ? 7 : 2.3) && along(d, eye) < (big ? 2.5 : 1.1);
      if (d.pair && on) {
        // In the chamber the door he is at opens, then the other one.
        const a = across(d, eye), b = across(d.pair, eye), L = Math.abs(d.c[d.nx] - d.pair.c[d.nx]);
        if (a < L && b < L && along(d, eye) < 2) { if (a < 0.85) d.last = d.pair.last = d.id; want = d.last === d.id ? a < 0.85 : d.last ? b >= 0.85 : a < b; }
      }
      if (d.lock || d.hold === 'shut') want = false;
      if (d.hold === 'open') want = true;
      if (want && d.pair && d.pair.k > 0.02 && d.k < 0.02) want = false;
      // Nobody is shut in the way.
      if (!want && d.k > 0.02 && on && across(d, eye) < 0.55 && along(d, eye) < 0.15) want = true;
      const k = clamp(d.k + (want ? 1 : -1) * dt / (big ? 1.6 : 0.42));
      if (k !== d.k) {
        if (d.k === 0 || (d.k === 1 && !want)) B.onDoor?.(d, want);
        d.k = k; u.doors[d.i] = k * k * (3 - 2 * k);
        const open = k > 0.62; d.col.min[1] = open ? -999 : d.spot.min[1]; d.col.max[1] = open ? -998 : d.spot.max[1];
      }
      show(d);
    }
  };
  return {byId, step};
}

// ---------- the place ----------

/** Is there rock in it: a wall that somebody may cut a face in? */
const rocky = (g) => { const C = g.attributes.aCol.array; for (let i = 3; i < C.length; i += 4) if (C[i] === PATTERN.rock) return true; return false; };

export function buildLook2(id, P) {
  const B = dressed(id, P), group = new THREE.Group(), detail = new THREE.Group();
  group.name = `place:${id}`; detail.name = 'detail';
  group.add(detail);
  const u = {atlas: B.labels.length ? atlasOf(B) : new THREE.Texture(), haze: new THREE.Vector4(...(B.haze ?? [0.1, 0.08, 0.06, 0.006])), eye: new THREE.Vector3(), doors: new Array(DOORS).fill(0), range: lightHead.range};
  if (B.doors.length > DOORS) throw new Error(`${id}: ${B.doors.length} doors, the shader has ${DOORS}`);
  const mat = lookMaterial(id, u), meshes = [], spins = [];
  for (const p of B.parts.values()) {
    if (!p.pos.length || p.ground || p.ghost) continue;
    const m = new THREE.Mesh(geometryOf(id, B, p), mat);
    m.name = `look:${id}:${p.name}`;
    m.userData.noCast = !p.cast; m.userData.keep = true;
    if (p.spin) { m.geometry.translate(...p.spin.c.map((v) => -v)); m.position.set(...p.spin.c); spins.push({m, ...p.spin}); } else m.matrixAutoUpdate = false;
    if (!rocky(m.geometry)) slimGeometry(m.geometry);
    (p.far ? group : detail).add(m);
    // Doors and labels move or lie outside the box of their corners at rest only by a little.
    if (p.near) meshes.push({m, near: p.near, box: m.geometry.boundingBox});
  }
  const gp = [...B.parts.values()].find((p) => p.ground), gg = groundOf(id, B, gp);
  if (gg) { const m = new THREE.Mesh(slimGeometry(gg), groundMaterial(u)); m.name = `look:${id}:ground`; m.userData.noCast = true; m.renderOrder = 1; detail.add(m); }
  // The parts are on their meshes: plain lists of their numbers would stay as long as the page (130 MB).
  for (const q of B.parts.values()) { q.pos = []; q.nor = []; q.col = []; q.par = []; q.idx = []; q.uv &&= []; q.mv &&= []; }
  if (B.halos.length) { const h = halosOf(B.halos); (B.farHalos ? group : detail).add(h); }
  if (B.steams.length) { const m = steamOf(B.steams); meshes.push({m, near: 26, box: new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position)}); detail.add(m); }
  if (B.nav?.length) { const n = navLights(B.nav); n.userData.noCast = true; group.add(n); }
  if (B.glass.length) detail.add(glassOf(B.glass));
  for (const l of B.lights) {
    const s = l.to ? new THREE.SpotLight(new THREE.Color(...l.color), l.power, l.reach, l.angle ?? 0.8, 0.5, 2) : new THREE.PointLight(new THREE.Color(...l.color), l.power, l.reach, 2);
    s.position.set(...l.p);
    // A lamp of a room glows in the air of that room only (air.mjs).
    const room = P.rooms?.find((r) => l.p.every((v, i) => v > r.min[i] && v < r.max[i]));
    if (room) s.userData.air = shut(id, room);
    if (l.to) { s.target.position.set(...l.to); detail.add(s.target); }
    detail.add(s);
  }

  // ----- what stops bodies: the same boxes as places.mjs gives
  const colliders = [], anchors = {terminals: [], pads: [], waysigns: []};
  for (const s of P.solids ?? []) if (!s.ghost) colliders.push({type: 'box', min: s.min.slice(), max: s.max.slice(), id: s.id});
  for (const f of P.floors ?? []) colliders.push({type: 'floor', min: f.min.slice(), max: f.max.slice(), y: f.y, id: f.id});
  for (const p of P.pads ?? []) {
    anchors.pads.push({id: p.id, name: p.name, number: p.number, center: p.center.slice(), size: p.size.slice(), hangar: null});
    colliders.push({type: 'floor', min: [p.center[0] - p.size[0] / 2, p.center[2] - p.size[1] / 2], max: [p.center[0] + p.size[0] / 2, p.center[2] + p.size[1] / 2], y: p.center[1], id: p.id});
  }
  for (const t of P.terminals ?? []) {
    const f = t.facing, fl = t.floor ?? 0, back = t.wall ? -0.3 : -0.42, w = [Math.abs(f[2]) * 0.72, Math.abs(f[0]) * 0.72];
    const a = [t.pos[0] + f[0] * back, t.pos[2] + f[2] * back], b = [t.pos[0] - f[0] * 0.05, t.pos[2] - f[2] * 0.05];
    colliders.push({type: 'box', min: [Math.min(a[0], b[0]) - w[0], fl, Math.min(a[1], b[1]) - w[1]], max: [Math.max(a[0], b[0]) + w[0], fl + 2.2, Math.max(a[1], b[1]) + w[1]], id: t.id + '_kiosk'});
    anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: t.pos.slice(), facing: f.slice(), screen: {center: t.pos.map((v, i) => v + f[i] * 0.008), normal: f.slice(), size: SCREEN.slice()}, kiosk: {light: t.pos.map((v, i) => v + f[i] * 0.9 + (i === 1 ? 0.6 : 0)), sign: null}});
  }

  // ----- people, and the air of the rooms
  const light = lightAt(id), people = peopleOf(P, B, detail, light);
  if (P.rooms?.length) anchors.kits = [roomsAir(id, {rooms: P.rooms, light: (x, y, z) => light(x, y, z)?.c, look: 'own'})];

  // ----- doors
  const doors = doorsOf(B, P, u, detail, colliders);
  let time = 0;
  const p = new THREE.Vector3();
  const update = (dt, eye) => {
    if (!eye) return;
    detail.visible = Math.hypot(eye[0], eye[1], eye[2]) < 900 + (B.size ?? 0);
    if (!detail.visible) return;
    time += dt;
    u.eye.set(eye[0], eye[1], eye[2]);
    p.copy(u.eye);
    for (const q of meshes) q.m.visible = q.box.distanceToPoint(p) < q.near;
    doors.step(dt, eye);
    for (const s of spins) s.m.rotation[s.axis] = time * s.v;
    people.update(placeUniforms.uTime.value, eye, B.unseen);
    for (const f of B.tick) f(dt, time, eye);
  };
  // What the foot meets there, for the sound of the steps: a rug, a room's floor, a deck; null: ask the others.
  const underfoot = (p) => {
    for (const [x0, z0, x1, z1, kind] of B.rugs ?? []) if (p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1 && p[1] < 0.6) return kind;
    if (!B.steps) return null;
    for (const r of P.rooms ?? []) if (p[0] > r.min[0] - 0.3 && p[0] < r.max[0] + 0.3 && p[2] > r.min[2] - 0.3 && p[2] < r.max[2] + 0.3 && p[1] > r.min[1] - 0.3 && p[1] < r.max[1]) return B.steps[r.id] ?? B.steps['*'] ?? null;
    return null;
  };
  return {group, colliders, anchors, doors: doors.byId, people, look: B, underfoot, update, dispose() {}, plan: planRooms(id, P)?.hang(doors.byId) ?? null};
}

const view = (id, label, place, x, z, look) => ({id: `look-${id}`, label, group: 'district', at: {place, x, z, look}});
export const JUMPS = [
  view('inn-front', 'Ночлежка «У шлюза»: у дверей', 'hostel', 4.6, 13.6, [0.6, 1.9, 4.8]),
  view('inn-bunks', 'Ночлежка «У шлюза»: спальня', 'hostel', -0.7, 1.4, [-3.6, 1.0, -4.6]),
  view('inn-bridge', 'Ночлежка «У шлюза»: на мостике над стволом', 'hostel', 1.5, 6.6, [6.5, -6, -2]),
  view('inn-common', 'Ночлежка «У шлюза»: общая комната', 'hostel', 2.0, 3.7, [4.6, 0.9, -3.4]),
  view('garrison-gate', '«Кордон»: ворота и вышка', 'garrison', 3, 60, [-14, 8, 10]),
  view('garrison-yard', '«Кордон»: двор', 'garrison', 6, 24, [-10, 3, -21]),
  view('garrison-duty', '«Кордон»: дежурная часть', 'garrison', -4, -26.4, [-11, 1.2, -31.5]),
  view('garrison-mess', '«Кордон»: столовая', 'garrison', -16.0, -26.6, [-28, 0.9, -32.4]),
  view('camp-gate', '«Семь ветров»: въезд, семь флагов', 'camp', 2, 44, [-4, 4.5, -16]),
  view('camp-fire', '«Семь ветров»: у грелки', 'camp', -1, 2, [-6.2, 1.1, -7]),
  view('camp-mess', '«Семь ветров»: кают-компания', 'camp', -8.6, -16.6, [-17.6, 0.8, -22.6]),
  view('camp-veins', '«Семь ветров»: забои', 'camp', -27, -37, [-33, 1.8, -46]),
  view('raiders-gate', '«Ржавая»: рёбра корабля над лощиной', 'raiders', 4, 44, [-4, 7, -20]),
  view('raiders-hold', '«Ржавая»: трюм, скупка', 'raiders', -13.4, -33.2, [-21.3, 0.7, -39.4]),
  view('raiders-den', '«Ржавая»: кубрик', 'raiders', -28.4, -36.6, [-40, 0.8, -39]),
  view('garage-front', 'Гараж «Колесо»: с дороги', 'garage', -4, 24, [0.6, 3.4, -6]),
  view('garage-corner', 'Гараж «Колесо»: верстак и аренда', 'garage', 6, 1, [13.4, 0.9, -5.4]),
  view('relay-foot', 'Ретранслятор: у подножия мачты', 'relay', 4, 26, [0, 11, 0]),
  view('relay-box', 'Ретранслятор: щит связи', 'relay', 0.6, 2.6, [0, 1.5, -0.8]),
];
