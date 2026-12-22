// The look of six places of the district: the inn «Ночлежка у шлюза», the
// post «Кордон», the camp «Семь ветров», the stand «Ржавая», the garage
// «Колесо», the relay. Each is a module of src/region/looks/ that builds the
// place of simple parts; their light is baked (tools/bake-looks.mjs), so a
// place is one material and a few meshes.
//
//   LOOKS2[id]            whether this file draws the place
//   buildLook2(id, P)     the same answer as places.mjs's buildRegionPlace
//   JUMPS                 good points of view for the debugger's list
import * as THREE from 'three';
import {navLights, FONT} from '../places.mjs';
import {glowTexture} from '../outpost.mjs';
import {makePeople} from '../people.mjs';
import {LOOKS, dressed} from './looks/index.mjs';
import {hashOf} from './looks/build.mjs';
import {SCREEN} from './looks/common.mjs';
import {lookMaterial, groundMaterial, DOORS} from './looks/material.mjs';
import lightBin from '../../models/looks_light.bin';
import lightHead from '../../models/looks_light.json';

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
  const g = cv.getContext('2d');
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
  return t;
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
      .replace('#include <project_vertex>', '#include <project_vertex>\n  mvPosition.xyz *= 1.0 - 0.22 / max(0.4, -mvPosition.z); gl_Position = projectionMatrix * mvPosition;')
      .replace('gl_PointSize *= ( scale / - mvPosition.z );', 'gl_PointSize = min(gl_PointSize * (scale / -mvPosition.z), 420.0);');
  };
  m.customProgramCacheKey = () => 'look-halo';
  const o = new THREE.Points(g, m);
  o.name = 'look:halos'; o.userData.noCast = true; o.renderOrder = 6;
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
/** People of a place's spots: {stand, walk} for makePeople, with the look's own additions. */
function peopleOf(P, B) {
  const stand = [], floors = new Map();
  for (const s of P.spots ?? []) {
    if ((s.kind !== 'npc' && s.kind !== 'guard') || B.noPeople?.has(s.id)) continue;
    const y = s.pose === 'sit' ? s.pos[1] + 0.3 * (B.up ?? 0) : s.pos[1] + (B.up ?? 0), k = y.toFixed(3);
    const own = B.figures?.[s.id] ?? FIGURE[s.role] ?? (s.kind === 'guard' ? 'stoker' : undefined), fig = s.suit ? suitOf(own) : own;
    if (!floors.has(k)) floors.set(k, {y, stand: [], walk: []});
    floors.get(k).stand.push([s.pos[0], s.pos[2], s.yaw * Math.PI / 180, s.pose ?? 'stand', fig]);
    stand.push(s.id);
  }
  for (const w of (B.walks ?? []).map((q) => (q.suit ? {...q, figure: suitOf(q.figure)} : q))) { const k = (w.y ?? 0).toFixed(2); if (!floors.has(k)) floors.set(k, {y: w.y ?? 0, stand: [], walk: []}); floors.get(k).walk.push(w); }
  return [...floors.values()];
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
    return {c: c.map((v) => v / w * 1.15), d: d.map((v) => v / w / Math.max(1e-4, l) * Math.min(0.75, l / s)), sun: sun / w > 0.5 ? 1 : 0};
  };
}

// ---------- the place ----------

export function buildLook2(id, P) {
  const B = dressed(id, P), group = new THREE.Group(), detail = new THREE.Group();
  group.name = `place:${id}`; detail.name = 'detail';
  group.add(detail);
  const u = {atlas: B.labels.length ? atlasOf(B) : new THREE.Texture(), haze: new THREE.Vector4(...(B.haze ?? [0.1, 0.08, 0.06, 0.006])), eye: new THREE.Vector3(), doors: new Array(DOORS).fill(0), range: lightHead.range};
  if (B.doors.length > DOORS) throw new Error(`${id}: ${B.doors.length} doors, the shader has ${DOORS}`);
  const mat = lookMaterial(id, u), meshes = [], spins = [];
  for (const p of B.parts.values()) {
    if (!p.pos.length || p.ground) continue;
    const m = new THREE.Mesh(geometryOf(id, B, p), mat);
    m.name = `look:${id}:${p.name}`;
    m.userData.noCast = !p.cast; m.userData.keep = true;
    if (p.spin) { m.geometry.translate(...p.spin.c.map((v) => -v)); m.position.set(...p.spin.c); spins.push({m, ...p.spin}); } else m.matrixAutoUpdate = false;
    (p.far ? group : detail).add(m);
    // Doors and labels move or lie outside the box of their corners at rest only by a little.
    if (p.near) meshes.push({m, near: p.near, box: m.geometry.boundingBox});
  }
  const gp = [...B.parts.values()].find((p) => p.ground), gg = groundOf(id, B, gp);
  if (gg) { const m = new THREE.Mesh(gg, groundMaterial(u)); m.name = `look:${id}:ground`; m.userData.noCast = true; m.renderOrder = 1; detail.add(m); }
  if (B.halos.length) { const h = halosOf(B.halos); (B.farHalos ? group : detail).add(h); }
  if (B.nav?.length) { const n = navLights(B.nav); n.userData.noCast = true; group.add(n); }
  if (B.glass.length) detail.add(glassOf(B.glass));
  for (const l of B.lights) {
    const s = l.to ? new THREE.SpotLight(new THREE.Color(...l.color), l.power, l.reach, l.angle ?? 0.8, 0.5, 2) : new THREE.PointLight(new THREE.Color(...l.color), l.power, l.reach, 2);
    s.position.set(...l.p);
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
    const f = t.facing, fl = t.floor ?? 0, back = t.wall ? -0.3 : -0.42, w = [Math.abs(f[2]) * 0.55, Math.abs(f[0]) * 0.55];
    const a = [t.pos[0] + f[0] * back, t.pos[2] + f[2] * back], b = [t.pos[0] - f[0] * 0.05, t.pos[2] - f[2] * 0.05];
    colliders.push({type: 'box', min: [Math.min(a[0], b[0]) - w[0], fl, Math.min(a[1], b[1]) - w[1]], max: [Math.max(a[0], b[0]) + w[0], fl + 2.2, Math.max(a[1], b[1]) + w[1]], id: t.id + '_kiosk'});
    anchors.terminals.push({id: t.id, kind: t.kind, name: t.name, pos: t.pos.slice(), facing: f.slice(), screen: {center: t.pos.map((v, i) => v + f[i] * 0.008), normal: f.slice(), size: SCREEN.slice()}, kiosk: {light: t.pos.map((v, i) => v + f[i] * 0.9 + (i === 1 ? 0.6 : 0)), sign: null}});
  }

  // ----- people
  const crowd = peopleOf(P, B).map((d) => makePeople(d, detail, {y: d.y, light: lightAt(id)})).filter(Boolean);

  // ----- doors: they open when somebody is near, a locked one stays shut
  const open = B.doors.map(() => 0), want = B.doors.map(() => 0);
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
    B.doors.forEach((d, i) => {
      const dx = eye[0] - d.p[0], dy = eye[1] - 0.6 - d.p[1], dz = eye[2] - d.p[2], r = d.big ? 7 : 2.3;
      want[i] = !d.lock && Math.abs(dy) < 2.4 && dx * dx + dz * dz < r * r ? 1 : 0;
      open[i] += Math.max(-dt * 1.7, Math.min(dt * (d.big ? 0.7 : 2.4), want[i] - open[i]));
      const k = open[i];
      u.doors[i] = k * k * (3 - 2 * k);
    });
    for (const s of spins) s.m.rotation[s.axis] = time * s.v;
    for (const c of crowd) c.update(time, eye);
    for (const f of B.tick) f(dt, time, eye);
  };
  return {group, colliders, anchors, update, dispose() {}, doors: B.doors.map((d, i) => ({...d, get open() { return open[i]; }})), look: B};
}

export const JUMPS = [];
