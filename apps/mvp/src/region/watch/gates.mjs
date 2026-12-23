// The frames at the entrances and the cupboards for weapons beside them (ADR
// 0094). A frame: two posts 2.3 m apart, a beam with a small screen on both
// sides, strips of light that say what it says (quiet, green, amber, red), the
// belts that lead to it. Where the place's own model has the arch already
// (`model` in the data) only the light, the screen and the belts are ours.
// What a frame feels and who asks is the core's (region/watch/frames.rs).
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Kit, bbox, cyl, solidMaterial, P} from '../things.mjs';
import {COL, FONT} from '../../ui/panel.mjs';
import {dist, D2R, clamp} from '../../game/math.mjs';
import {wallBasis} from './eyes.mjs';

/** The arch: a post's width and depth, its height, the beam's top. */
const POST = [0.30, 0.36], TALL = 2.32, TOP = 2.60;
const FAR = 90;
const SHELL = {c: 0xd7d4ca, r: 0.45, m: 0.02}, CASE = {c: 0x4a545c, r: 0.55, m: 0.25}, STEEL = {c: 0x9aa4ac, r: 0.36, m: 0.85}, DARK = {c: 0x15191d, r: 0.5, m: 0.1};
const LIGHT = {quiet: [0.36, 0.52, 0.62], green: [0.18, 1.45, 0.5], amber: [1.9, 0.95, 0.14], red: [2.3, 0.2, 0.12], dark: [0.03, 0.035, 0.04]};
/** The words of each state on the beam and the colour of its light. */
const SAYS = {
  '': ['РАМКА', 'проходите по одному', 'quiet'], clean: ['ЧИСТО', 'проходите', 'green'], pass: ['СТОЙТЕ', 'проверка', 'amber'], alone: ['ЗВЕНИТ', 'поста нет', 'red'],
  ask: ['ОТКРОЙТЕ СУМКУ', 'подойдите к посту', 'red'], open: ['ОРУЖИЕ НА ВИДУ', 'в сумку или в шкаф', 'red'], round: ['ЧЕРЕЗ РАМКУ', 'вернитесь', 'amber'],
};

function archGeometry(w) {
  const k = new Kit(), x = w / 2 + POST[0] / 2;
  for (const s of [-1, 1]) {
    k.add(bbox(POST[0], TALL, POST[1], 0.014), SHELL, {p: [s * x, TALL / 2, 0]});
    k.add(bbox(POST[0] + 0.05, 0.10, POST[1] + 0.05, 0.01), CASE, {p: [s * x, 0.05, 0]});
    // The coils behind their covers, one over another.
    for (let i = 0; i < 5; i++) k.add(bbox(0.012, 0.34, POST[1] - 0.12, 0.004), CASE, {p: [s * (w / 2 - 0.001), 0.34 + i * 0.40, 0]});
    for (const z of [-1, 1]) k.add(bbox(0.10, TALL - 0.36, 0.012, 0.004), DARK, {p: [s * x, TALL / 2 + 0.06, z * POST[1] / 2]});
  }
  k.add(bbox(w + POST[0] * 2, TOP - TALL, POST[1], 0.014), SHELL, {p: [0, (TOP + TALL) / 2, 0]});
  k.add(bbox(w + POST[0] * 2 + 0.03, 0.03, POST[1] + 0.03, 0.006), CASE, {p: [0, TOP + 0.012, 0]});
  for (const z of [-1, 1]) k.add(bbox(1.34, 0.236, 0.014, 0.004), DARK, {p: [0, (TOP + TALL) / 2, z * (POST[1] / 2 + 0.004)]});
  // The mat on the floor and the line where one stands.
  k.add(bbox(w, 0.012, 0.62, 0.004), {c: 0x23282d, r: 0.9}, {p: [0, 0.006, 0]});
  for (const z of [-0.33, 0.33]) for (let i = 0; i < 12; i++) k.add(bbox(w / 12 - 0.004, 0.0125, 0.05, 0.002), i % 2 ? P.yellow : DARK, {p: [-w / 2 + w / 24 + i * w / 12, 0.0065, z]});
  return k.merge();
}
/** The strips that carry its light: on the inner sides and towards both ways. `model`: over the lit strips of the place's own arch (models/make_lobby.py, arch), which say nothing, and round the small panels on its posts. */
function lightGeometry(w, model) {
  const l = [], x = w / 2 + POST[0] / 2, put = (a, b, c, p) => { const g = new THREE.BoxGeometry(a, b, c); g.translate(...p); g.deleteAttribute('uv'); l.push(g); };
  const z0 = model ? 0.157 : POST[1] / 2 + 0.008;
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) for (const [y0, y1] of model ? [[0.50, 1.15], [1.57, 2.20]] : [[0.38, 2.10]]) put(0.028, y1 - y0, 0.006, [s * x, (y0 + y1) / 2, z * z0]);
    if (model) put(0.008, 1.67, 0.078, [s * (w / 2 - 0.015), 1.375, 0]); else put(0.006, 1.72, 0.022, [s * (w / 2 - 0.010), 1.24, 0]);
  }
  if (model) put(w - 0.02, 0.008, 0.088, [0, 2.303, 0]); else put(w - 0.1, 0.006, 0.03, [0, TALL - 0.004, 0]);
  return mergeGeometries(l);
}
/** Belts on their posts: `[x0, z0, x1, z1]` of the place. */
function beltsGeometry(f) {
  const k = new Kit(), y0 = f.at[1];
  for (const [x0, z0, x1, z1] of f.belts ?? []) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.9)), a = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      k.add(cyl(0.16, 0.028, 0.008, 26), CASE, {p: [x, y0, z]}); k.add(cyl(0.028, 0.94, 0.006, 18), STEEL, {p: [x, y0 + 0.02, z]}); k.add(cyl(0.042, 0.10, 0.010, 18), DARK, {p: [x, y0 + 0.86, z]});
      if (i === n) break;
      const mx = x + (x1 - x0) / n / 2, mz = z + (z1 - z0) / n / 2;
      for (const [y, h] of [[0.905, 0.052], [0.50, 0.040]]) { k.add(bbox(L / n - 0.06, h, 0.004, 0.0015), P.orange, {p: [mx, y0 + y, mz], r: [0, a, 0]}); if (h > 0.05) k.add(bbox(L / n - 0.06, 0.010, 0.006, 0.002), P.white, {p: [mx, y0 + y, mz], r: [0, a, 0]}); }
    }
  }
  return k.list.length ? k.merge() : null;
}

// ---- the cupboard
function cupboardGeometry({w, h, d}) {
  const k = new Kit();
  k.add(bbox(w, h, 0.02, 0.004), CASE, {p: [0, h / 2, 0.011]});
  for (const s of [-1, 1]) k.add(bbox(0.03, h, d, 0.006), CASE, {p: [s * (w / 2 - 0.015), h / 2, d / 2]});
  for (const y of [0.05, h - 0.015]) k.add(bbox(w, y < 0.1 ? 0.10 : 0.03, d, 0.006), CASE, {p: [0, y, d / 2]});
  k.add(bbox(0.025, h - 0.1, d - 0.04, 0.004), CASE, {p: [0, h / 2 + 0.02, d / 2 - 0.02]});
  k.add(bbox(w - 0.08, 0.03, 0.05, 0.006), P.rubber, {p: [0, h * 0.74, 0.05]});
  for (let i = 0; i < 8; i++) if (i !== 4 || true) k.add(bbox(0.02, 0.05, 0.07, 0.005), P.orange, {p: [-w / 2 + (i + 0.75) * w / 8.5, h * 0.74 + 0.03, 0.07]});
  // The left leaf is shut for good: a window of wire, the number.
  k.add(bbox(w / 2 - 0.035, h - 0.13, 0.024, 0.006), {c: 0x6b757d, r: 0.5, m: 0.3}, {p: [-w / 4 + 0.004, h / 2 + 0.03, d - 0.008]});
  k.add(bbox(w / 2 - 0.16, h * 0.42, 0.006, 0.003), DARK, {p: [-w / 4 + 0.004, h * 0.64, d + 0.006]});
  for (let i = 0; i < 7; i++) k.add(bbox(0.006, h * 0.40, 0.006, 0.002), STEEL, {p: [-w / 4 - (w / 2 - 0.2) / 2 + i * (w / 2 - 0.2) / 6 + 0.004, h * 0.64, d + 0.010]});
  return k.merge();
}
function leafGeometry({w, h}) {
  const k = new Kit(), W = w / 2 - 0.035;
  k.add(bbox(W, h - 0.13, 0.024, 0.006), {c: 0x6b757d, r: 0.5, m: 0.3}, {p: [-W / 2, 0, 0]});
  k.add(bbox(W - 0.10, h * 0.5, 0.008, 0.004), {c: 0x7b868f, r: 0.5, m: 0.3}, {p: [-W / 2, h * 0.06, 0.014]});
  k.add(bbox(0.03, Math.min(0.26, h * 0.3), 0.034, 0.008), P.orange, {p: [-W + 0.06, -h * 0.02, 0.03]});
  k.add(bbox(0.08, 0.10, 0.018, 0.005), DARK, {p: [-W + 0.07, h * 0.17, 0.016]});
  return k.merge();
}
/** What hangs in it, as a shape in the dark: a long one and a short one. */
function hungGeometry(long) {
  const k = new Kit(), c = {c: 0x23282c, r: 0.55, m: 0.3};
  if (long) { k.add(bbox(0.05, 0.52, 0.05, 0.01), c, {p: [0, 0.10, 0]}); k.add(cyl(0.012, 0.34, 0.003, 10), STEEL, {p: [0, 0.34, 0]}); k.add(bbox(0.06, 0.24, 0.045, 0.012), P.strap, {p: [0, -0.26, 0.01], r: [0.08, 0, 0]}); k.add(bbox(0.035, 0.05, 0.14, 0.01), c, {p: [0, 0.02, 0.08]}); } else { k.add(bbox(0.035, 0.18, 0.05, 0.008), c, {p: [0, 0, 0]}); k.add(bbox(0.035, 0.05, 0.12, 0.008), c, {p: [0, -0.07, 0.06]}); }
  return k.merge();
}

export function createGates(R, D) {
  const {g, view, game} = R, mat = solidMaterial({key: 'watch'}), list = [], lockers = [], solid = {};
  const glow = Object.fromEntries(Object.entries(LIGHT).map(([k, v]) => [k, new THREE.MeshBasicMaterial({color: new THREE.Color(...v), toneMapped: false})]));
  const block = (place, min, max, id) => (solid[place] ??= []).push({type: 'box', min, max, id});
  for (const f of D.frames) {
    const b = view.built[f.place]?.group, fr = g.frames[f.place];
    if (!b || !fr) continue;
    const own = !!f.model && (R.places[f.place]?.solids ?? []).some((s) => String(s.id ?? '').startsWith(f.model));
    const root = new THREE.Group(), a = f.yaw * D2R; root.name = `watch:${f.id}`; root.position.set(...f.at); root.rotation.y = a;
    if (!own) { const m = new THREE.Mesh(archGeometry(f.w), mat); m.receiveShadow = true; root.add(m); }
    const light = new THREE.Mesh(lightGeometry(f.w, own), glow.quiet); light.userData.noCast = true; root.add(light);
    const cv = document.createElement('canvas'); cv.width = 660; cv.height = 112;
    const pen = cv.getContext('2d', {willReadFrequently: true}), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const face = new THREE.MeshBasicMaterial({map: tex, toneMapped: false, ...(own ? {polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4} : {})}), plate = new THREE.PlaneGeometry(1.30, 1.30 * 112 / 660);
    // On the model's own arch the screen hangs before the word that is painted there.
    if (own) { const k = new Kit(); for (const s of [-1, 1]) k.add(bbox(1.34, 0.236, 0.024, 0.005), DARK, {p: [0, (TOP + TALL) / 2, s * 0.226]}); const m = new THREE.Mesh(k.merge(), mat); m.receiveShadow = true; root.add(m); }
    for (const s of [-1, 1]) { const m = new THREE.Mesh(plate, face); m.position.set(0, (TOP + TALL) / 2, s * (own ? 0.2395 : POST[1] / 2 + 0.013)); m.rotation.y = s < 0 ? Math.PI : 0; m.userData.noCast = true; root.add(m); }
    const bg = beltsGeometry(f);
    if (bg) { const m = new THREE.Mesh(bg, mat); m.name = `watch:belts:${f.id}`; m.receiveShadow = true; b.add(m); }
    b.add(root);
    // Its posts and its belts stop the body.
    const c = Math.cos(a), s = Math.sin(a);
    if (!own) for (const k of [-1, 1]) {
      const u = k * (f.w / 2 + POST[0] / 2), x = f.at[0] + u * c, z = f.at[2] - u * s, wx = Math.abs(c) * POST[0] / 2 + Math.abs(s) * POST[1] / 2, wz = Math.abs(s) * POST[0] / 2 + Math.abs(c) * POST[1] / 2;
      block(f.place, [x - wx, f.at[1], z - wz], [x + wx, f.at[1] + TALL, z + wz], `watch-${f.id}`);
    }
    for (const [x0, z0, x1, z1] of f.belts ?? []) block(f.place, [Math.min(x0, x1) - 0.05, f.at[1], Math.min(z0, z1) - 0.05], [Math.max(x0, x1) + 0.05, f.at[1] + 1.0, Math.max(z0, z1) + 0.05], `watch-belt-${f.id}`);
    list.push({...f, root, light, pen, tex, own, sys: fr.toSys([f.at[0], f.at[1] + 1.5, f.at[2]]), state: null, painted: '', d: 1e9});
  }
  const long = hungGeometry(true), short = hungGeometry(false);
  for (const l of D.lockers) {
    const b = view.built[l.place]?.group, fr = g.frames[l.place];
    if (!b || !fr) continue;
    const m = wallBasis(l.at, l.yaw), root = new THREE.Group(), leaf = new THREE.Mesh(leafGeometry(l), mat), body = new THREE.Mesh(cupboardGeometry(l), mat), hinge = new THREE.Group();
    root.name = `watch:${l.id}`; m.decompose(root.position, root.quaternion, root.scale);
    body.receiveShadow = leaf.receiveShadow = true;
    hinge.position.set(l.w / 2 - 0.02, l.h / 2 + 0.03, l.d - 0.008); hinge.add(leaf);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(l.w - 0.2, 0.014, 0.012), glow.quiet); lamp.position.set(0, l.h - 0.045, l.d + 0.006); lamp.userData.noCast = true;
    const hung = [0, 1, 2].map((i) => { const o = new THREE.Mesh(i < 2 ? long : short, mat); o.position.set(l.w * (0.12 + i * 0.13), l.h * 0.62, 0.13); o.scale.setScalar(Math.min(1, l.h / 1.3)); o.visible = false; root.add(o); return o; });
    root.add(body, hinge, lamp); b.add(root);
    const a = l.yaw * D2R, o = [-Math.sin(a), 0, -Math.cos(a)], h = clamp(l.h * 0.62, 0.8, 1.25), at = [l.at[0] + o[0] * l.d, l.at[1] + h, l.at[2] + o[2] * l.d];
    const wx = Math.abs(o[2]) * l.w / 2, wz = Math.abs(o[0]) * l.w / 2, x1 = l.at[0] + o[0] * l.d, z1 = l.at[2] + o[2] * l.d;
    block(l.place, [Math.min(l.at[0], x1) - wx, l.at[1], Math.min(l.at[2], z1) - wz], [Math.max(l.at[0], x1) + wx, l.at[1] + l.h, Math.max(l.at[2], z1) + wz], `watch-${l.id}`);
    lockers.push({...l, root, hinge, lamp, hung, sys: fr.toSys(at), until: 0, k: 0, d: 1e9});
  }
  const boxes = [];
  R.ground.addColliders((x0, z0, x1, z1, f) => {
    const l = solid[f.id];
    if (!l) return null;
    boxes.length = 0;
    for (const s of l) if (s.max[0] > x0 - 0.5 && s.min[0] < x1 + 0.5 && s.max[2] > z0 - 0.5 && s.min[2] < z1 + 0.5) boxes.push(s);
    return boxes;
  });
  // The old places' frames are not the ground's (region/ground.mjs, `near`): their boxes go to the frame itself.
  for (const [place, l] of Object.entries(solid)) {
    const f = g.frames[place];
    if (!f || R.ground.near?.some((n) => n.frame === f)) continue;
    const was = f.colliders;
    f.colliders = function (x0, z0, x1, z1) {
      const base = was.call(f, x0, z0, x1, z1), add = l.filter((s) => s.max[0] > x0 - 0.5 && s.min[0] < x1 + 0.5 && s.max[2] > z0 - 0.5 && s.min[2] < z1 + 0.5);
      return add.length ? [...base, ...add] : base;
    };
  }

  function paint(f, word, sub, col) {
    const key = `${word}/${sub}/${col}`;
    if (f.painted === key) return;
    f.painted = key;
    const c = f.pen, W = 660, H = 112;
    c.fillStyle = '#0a1014'; c.fillRect(0, 0, W, H);
    const ink = {quiet: '#cfe3ee', green: COL.green, amber: COL.amber, red: COL.red}[col];
    c.fillStyle = ink; c.fillRect(0, 0, 14, H); c.fillRect(W - 14, 0, 14, H);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const fit = (s, px, y, w) => { do c.font = `${w} ${px}px ${FONT}`; while (c.measureText(s).width > W - 60 && --px > 16); c.fillText(s, W / 2, y); };
    fit(word, 60, 40, 900); c.fillStyle = '#dfe8ee'; fit(sub, 32, 88, 700);
    f.tex.needsUpdate = true;
  }
  function step() {
    const eye = game.eyeWorld(), st = R.st.watch ?? {};
    for (const f of list) {
      f.d = dist(eye, f.sys);
      f.root.visible = f.d < FAR;
      if (!f.root.visible) continue;
      f.state = st.frames?.[f.id] ?? '';
      const [word, sub, col] = SAYS[f.state] ?? SAYS[''], hot = col === 'red' || col === 'amber';
      paint(f, word, sub, col);
      f.light.material = hot && (g.t * 2.6) % 1 > 0.6 ? glow.dark : glow[col];
    }
    for (const l of lockers) {
      l.d = dist(eye, l.sys);
      l.root.visible = l.d < FAR;
      if (!l.root.visible) continue;
      const kept = st.lockers?.[l.id] ?? [];
      l.k += clamp((g.t < l.until ? 1 : 0) - l.k, -0.05, 0.07);
      l.hinge.rotation.y = 1.85 * l.k * l.k * (3 - 2 * l.k);
      l.lamp.material = kept.length ? glow.amber : glow.quiet;
      const big = kept.filter((k) => k !== 'pistol'), small = kept.filter((k) => k === 'pistol');
      l.hung[0].visible = big.length > 0; l.hung[1].visible = big.length > 1; l.hung[2].visible = small.length > 0;
    }
  }
  /** The cupboard under the dot. */
  function aim() {
    const max = D.numbers.reach, c = lockers.filter((l) => l.d < max + 0.4).map((l) => ({p: l.sys, r: Math.min(l.w, l.h) * 0.52, reach: max, locker: l}));
    return c.length ? R.gaze(c) : null;
  }
  return {list, lockers, step, aim, byId: (id) => list.find((f) => f.id === id) ?? lockers.find((l) => l.id === id) ?? null, open(l, s = 1.6) { l.until = g.t + s; }};
}
