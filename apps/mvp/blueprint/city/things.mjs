// What stands along the streets: lamps, traffic lights, the boards of the ИТС
// with their sensors, and the stalls people put up themselves. There are tens
// of thousands of them, so only those round the eyes are on the card.
import * as THREE from 'three';
import {CYCLE} from './flow.mjs';
import {LAMP_STEP} from './paint.glsl.mjs';
import {glowing, uCity, walkOf} from './streets.mjs';

const hash = (n) => { const s = Math.sin(n * 91.7 + 47.1) * 43758.5453; return s - Math.floor(s); };
const FONT = 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif';

/** Boxes and tubes of one thing: vertex colours, `glow` for the parts that burn, `mark` for the shader. */
class Make {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.m = []; }
  add(b, c, glow = 0, mark = 0) { b = b.index ? b.toNonIndexed() : b; const p = b.attributes.position.array, n = b.attributes.normal.array; for (const v of p) this.p.push(v); for (const v of n) this.n.push(v); for (let i = 0; i < p.length / 3; i++) { this.c.push(...c); this.g.push(glow); this.m.push(mark); } return this; }
  box(x0, y0, z0, x1, y1, z1, c, glow, mark) { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return this.add(b, c, glow, mark); }
  done() { const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aGlow', F(this.g, 1)); g.setAttribute('aMark', F(this.m, 1)); return g; }
}

/** Many copies of a thing, those near the eyes drawn. An item: [x, y, z, yaw, …extra]. */
class Near {
  constructor(geometry, material, cap, reach, extra = 0) {
    this.mesh = new THREE.InstancedMesh(geometry, material, cap); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.userData.noCast = true; this.cap = cap; this.reach = reach; this.items = []; this.at = null;
    if (extra) geometry.setAttribute('aMore', this.more = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4));
  }
  set(items) { this.items = items; this.at = null; }
  look(x, y, z) {
    if (this.at && Math.hypot(this.at[0] - x, this.at[1] - z) < this.reach * 0.12) return; this.at = [x, z]; let n = 0; const r2 = this.reach ** 2, e = this.mesh.instanceMatrix.array;
    if (Math.abs(y) < this.reach * 1.6) for (const q of this.items) { if ((q[0] - x) ** 2 + (q[2] - z) ** 2 > r2) continue; if (n >= this.cap) break; const c = Math.cos(q[3]), s = Math.sin(q[3]); e.set([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, q[0], q[1], q[2], 1], n * 16); if (this.more) this.more.array.set(q[4], n * 4); n++; }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.more) this.more.needsUpdate = true;
  }
}

const DARK = [0.035, 0.037, 0.04], STEEL = [0.16, 0.165, 0.17], WARM = [1, 0.70, 0.42];

export function buildThings(city, weak) {
  const root = new THREE.Group(); root.name = 'city:things';
  // ---------- lamps ----------
  const lamp = new Make().box(-0.09, 0, -0.09, 0.09, 8.2, 0.09, DARK).box(-0.07, 8.1, -2.6, 0.07, 8.26, 0.1, DARK).box(-0.16, 8.02, -2.9, 0.16, 8.2, -1.7, DARK).box(-0.13, 7.98, -2.85, 0.13, 8.03, -1.75, WARM, 14).done();
  const lamps = new Near(lamp, glowing('city:lamp'), 1400, 900); lamps.set(city.links.flatMap((l) => { if (l.L < 40 || l.spur && l.ramp) return []; const out = [], n = Math.floor(l.L / LAMP_STEP); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const q = city.pointOf(l, 0, (i + 0.5) * LAMP_STEP, s * (l.half + walkOf(l) + 0.12)); out.push([...q.p, Math.atan2(q.way[1], q.way[0]) + (s > 0 ? 0 : Math.PI)]); } return out; }));
  // ---------- traffic lights: a mast by the line, a head over every second lane ----------
  const head = new Make().box(-0.12, 0, -0.12, 0.12, 6.4, 0.12, DARK).box(-0.08, 6.1, -7.4, 0.08, 6.26, 0.1, DARK);
  for (const [y, z] of [[2.4, -0.02], [5.2, -3.4], [5.2, -6.9]]) { head.box(-0.16, y, z - 0.2, 0.16, y + 1.1, z + 0.2, DARK); [2, 1, 0].forEach((k, i) => head.box(-0.20, y + 0.08 + i * 0.34, z - 0.13, -0.15, y + 0.34 + i * 0.34, z + 0.13, [[1, 0.05, 0.02], [1, 0.55, 0.05], [0.05, 0.95, 0.42]][k], 0, k + 1)); }
  const lit = glowing('city:light'), old = lit.onBeforeCompile;
  lit.onBeforeCompile = (sh) => { old(sh); sh.uniforms.uCityT = uCity.uCityT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMark; attribute vec4 aMore; uniform float uCityT;').replace('vGlow = aGlow;', `vGlow = aGlow; if (aMark > 0.5) { float t = mod(uCityT - aMore.x, ${CYCLE.toFixed(1)}), on = t < aMore.y - 3.0 ? 3.0 : t < aMore.y ? 2.0 : 1.0; vGlow = abs(on - aMark) < 0.5 ? 9.0 : 0.02; }`); };
  lit.customProgramCacheKey = () => 'city:light';
  const lights = new Near(head.done(), lit, 260, 1100, 4);
  // ---------- the ИТС: a gantry over the lanes, sensors on it, a board that says what the centre sees ----------
  const COLS = 1, ROWS = 64, paper = document.createElement('canvas'); paper.width = 512; paper.height = ROWS * 32; const pen = paper.getContext('2d'), boardTex = new THREE.CanvasTexture(paper); boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = 4;
  const gantry = new Make().box(-0.2, -0.2, 0.9, 0.2, 7.6, 1.3, STEEL).box(-0.24, 6.7, -10.6, 0.24, 7.5, 1.3, STEEL).box(-0.2, -0.2, -10.9, 0.2, 7.6, -10.5, STEEL); for (const z of [-1.8, -5.3, -8.8]) gantry.box(-0.5, 6.35, z - 0.16, 0.1, 6.72, z + 0.16, DARK).box(-0.52, 6.42, z - 0.05, -0.48, 6.52, z + 0.05, [0.2, 0.7, 1], 3); gantry.box(-0.34, 7.3, -9.7, -0.02, 9.5, 0.1, DARK);
  const face = new THREE.PlaneGeometry(9.4, 1.95).rotateY(-Math.PI / 2).translate(-0.36, 8.4, -4.8), g1 = gantry.done(); { const a = face.toNonIndexed(), n = a.attributes.position.count, put = (k, v) => { const o = g1.attributes[k], r = new Float32Array(o.array.length + v.length); r.set(o.array); r.set(v, o.array.length); g1.setAttribute(k, new THREE.Float32BufferAttribute(r, o.itemSize)); }; const had = g1.attributes.position.count; put('position', a.attributes.position.array); put('normal', a.attributes.normal.array); put('color', new Float32Array(n * 3).fill(0.01)); put('aGlow', new Float32Array(n)); put('aMark', new Float32Array(n).fill(9)); const uv = new Float32Array((had + n) * 2); uv.set(a.attributes.uv.array, had * 2); g1.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
  const gm = glowing('city:board'), old2 = gm.onBeforeCompile;
  gm.onBeforeCompile = (sh) => { old2(sh); sh.uniforms.uBoards = {value: boardTex}; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMark; attribute vec4 aMore; varying vec3 vBoard;').replace('vGlow = aGlow;', `vGlow = aGlow; vBoard = vec3(uv.x, (${ROWS - 1}.0 - aMore.x + 0.04 + uv.y * 0.92) / ${ROWS}.0, step(8.5, aMark));`); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBoards; varying vec3 vBoard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (vBoard.z > 0.5) totalEmissiveRadiance += texture2D(uBoards, vBoard.xy).rgb * 3.4;'); };
  gm.customProgramCacheKey = () => 'city:board'; gm.defines = {USE_UV: ''}; delete gm.defines;
  const boards = new Near(g1, gm, 160, 1300, 4);
  // ---------- stalls: a step of growth is a thing ----------
  const wood = [0.20, 0.13, 0.08], cloth = [1, 1, 1], paint = [0.62, 0.60, 0.55], X = 1.0, Zs = 0.85;
  const steps = [
    new Make().box(-X, 0.005, -Zs, X, 0.012, -Zs + 0.07, paint).box(-X, 0.005, Zs - 0.07, X, 0.012, Zs, paint).box(-X, 0.005, -Zs, -X + 0.07, 0.012, Zs, paint).box(X - 0.07, 0.005, -Zs, X, 0.012, Zs, paint),
    new Make().box(-0.8, 0, -0.35, 0.1, 0.55, 0.35, wood).box(0.2, 0, -0.3, 0.8, 0.4, 0.35, wood).box(-0.7, 0.55, -0.3, 0.0, 0.72, 0.3, [0.45, 0.25, 0.08]).box(0.25, 0.4, -0.2, 0.7, 0.62, 0.25, [0.12, 0.30, 0.12]),
    new Make().box(-X, 0, -0.1, X, 0.9, 0.6, wood).box(-0.9, 0.9, -0.05, 0.9, 1.06, 0.55, [0.5, 0.3, 0.1]).box(-X, 0, -Zs, -X + 0.05, 2.35, -Zs + 0.05, STEEL).box(X - 0.05, 0, -Zs, X, 2.35, -Zs + 0.05, STEEL).box(-X, 0, Zs - 0.05, -X + 0.05, 2.6, Zs, STEEL).box(X - 0.05, 0, Zs - 0.05, X, 2.6, Zs, STEEL).box(-X - 0.15, 2.42, -Zs - 0.35, X + 0.15, 2.5, Zs + 0.05, cloth, 0, 5).box(-0.25, 2.3, -0.1, 0.25, 2.36, 0.05, WARM, 9),
(() => { const m = new Make(), body = [0.16, 0.165, 0.175], T = [[0.42, 0.14, 0.05], [0.12, 0.26, 0.12], [0.45, 0.34, 0.12], [0.10, 0.18, 0.28], [0.38, 0.36, 0.32], [0.30, 0.08, 0.09]];
      // a counter, a back wall with three shelves of goods, a visor, a sign on two brackets with its name in strokes
      m.box(-X, 0, -0.25, X, 0.96, 0.05, body).box(-X - 0.04, 0.96, -0.32, X + 0.04, 1.02, 0.35, [0.30, 0.27, 0.22]).box(-X, 0, 0.75, X, 2.5, Zs, [0.13, 0.11, 0.09]).box(-X, 0, 0.0, -X + 0.06, 2.5, Zs, body).box(X - 0.06, 0, 0.0, X, 2.5, Zs, body).box(-X - 0.05, 2.5, -0.62, X + 0.05, 2.58, Zs, [0.07, 0.07, 0.075]);
      for (const y of [1.15, 1.58, 2.0]) { m.box(-0.92, y, 0.5, 0.92, y + 0.03, 0.75, [0.22, 0.22, 0.23]); for (let i = 0; i < 6; i++) { const h = 0.12 + hash(i + y * 9) * 0.2, x = -0.8 + i * 0.31; m.box(x, y + 0.03, 0.54, x + 0.14 + hash(i * 3 + y) * 0.12, y + 0.03 + h, 0.72, T[Math.floor(hash(i * 5.1 + y * 3) * 6)], 0.25); } }
      for (let i = 0; i < 5; i++) m.box(-0.85 + i * 0.36, 1.02, -0.25, -0.6 + i * 0.36, 1.10 + hash(i) * 0.12, 0.1, T[(i * 2 + 1) % 6]);
      for (let i = 0; i < 4; i++) m.box(-X + 0.5 * i + 0.03, 0.08, -0.27, -X + 0.5 * i + 0.47, 0.9, -0.25, [0.20, 0.205, 0.215]);
      m.box(-X, 2.62, -0.62, X, 3.06, -0.54, cloth, 0.55, 5).box(-X + 0.1, 2.58, -0.5, -X + 0.14, 3.0, -0.2, STEEL).box(X - 0.14, 2.58, -0.5, X - 0.1, 3.0, -0.2, STEEL); for (const [x0, x1] of [[-0.8, -0.62], [-0.55, -0.2], [-0.12, 0.12], [0.2, 0.66]]) m.box(x0, 2.76, -0.64, x1, 2.92, -0.62, [1, 0.92, 0.78], 2.6);
      return m.box(-0.8, 2.42, 0.1, 0.8, 2.46, 0.2, WARM, 7); })(),
(() => { const m = new Make(), q = (a, b, c, d, col, mark) => { const g = new THREE.BufferGeometry(), p = [...a, ...b, ...c, ...a, ...c, ...d, ...a, ...c, ...b, ...a, ...d, ...c]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); m.add(g, col, 0, mark); };
      // cloth in three folds, higher at the wall; two masts, a rope of lamps
      const Y = [3.75, 3.35, 3.18, 3.3], Z = [1.0, 0.2, -0.9, -2.0]; for (let i = 0; i < 3; i++) q([-2.45, Y[i], Z[i]], [2.45, Y[i], Z[i]], [2.45, Y[i + 1], Z[i + 1]], [-2.45, Y[i + 1], Z[i + 1]], cloth, 5);
      m.box(-2.5, 0, 0.92, -2.42, 3.8, 1.0, STEEL).box(2.42, 0, 0.92, 2.5, 3.8, 1.0, STEEL); for (let i = 0; i < 6; i++) m.box(-2.2 + i * 0.88 - 0.05, 3.0, -0.95, -2.2 + i * 0.88 + 0.05, 3.1, -0.85, WARM, 9); return m; })(),
  ];
  const cm = steps.map((_, k) => { const m = glowing('city:stall'), o = m.onBeforeCompile; m.onBeforeCompile = (sh) => { o(sh); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aMark; attribute vec4 aMore;').replace('#include <color_vertex>', '#include <color_vertex>\n  if (aMark > 4.5) vColor.rgb *= aMore.rgb;'); }; m.customProgramCacheKey = () => 'city:stall'; return m; });
  const trade = steps.map((s, k) => new Near(s.done(), cm[k], weak ? 260 : 700, k === 3 ? (weak ? 160 : 300) : 380, 4));
  for (const n of [lamps, lights, boards, ...trade]) root.add(n.mesh);

  // ---------- the hour comes onto the lights and the boards ----------
  const CLOTH = [[0.55, 0.16, 0.05], [0.10, 0.28, 0.32], [0.52, 0.40, 0.14], [0.30, 0.30, 0.32], [0.16, 0.26, 0.14], [0.42, 0.10, 0.12]];
  let said = [];
  function hour(h, {closed = null, toPort = null} = {}) {
    lights.set([...h.lights.values()].flatMap((s) => s.phases.map((p) => { const q = city.pointOf(p.l, p.d, p.l.L - 0.3, p.l.half + 0.35); return [q.p[0], q.p[1] + 0.16, q.p[2], Math.atan2(q.way[1], q.way[0]), [p.t0, p.g, 0, 0]]; })));
    const rows = new Map(), row = (t) => { if (!rows.has(t)) rows.set(t, Math.min(ROWS - 1, rows.size)); return rows.get(t); }, list = []; said = [];
    for (const l of city.links) if (l.lanes >= 2 && !l.spur) for (const d of [0, 1]) {
      const r = h.links[l.i][d], n = Math.max(1, Math.ceil((l.L - 200) / 1000)), min = toPort ? Math.round(toPort(d ? l.a : l.b) + r.time / 60) : 0;
      const slow = r.wait > 55 || r.away > 60, say = slow ? `ЗАТОР · +${Math.max(1, Math.round(r.wait / 60))} МИН` : r.thick > 30 ? 'ПЛОТНО · ДЕРЖИ 40' : `${Math.round(l.v * 3.6 / 10) * 10} · СВОБОДНО`, two = closed ? 'МОСТ ЗАКРЫТ · ОБЪЕЗД' : `ПОРТ ${min} МИН`;
      if (l.L < 260) continue;
      for (let i = 0; i < n; i++) { const s = l.L - 150 - i * 1000; if (s < 40) break; const q = city.pointOf(l, d, s, l.mid / 2 + l.lanes * 3.5 - 0.2); list.push([q.p[0], q.p[1], q.p[2], Math.atan2(q.way[1], q.way[0]), [row(`${say}|${two}`), 0, 0, 0]]); said.push({p: q.p, say, two, why: r}); }
    }
    pen.fillStyle = '#020304'; pen.fillRect(0, 0, paper.width, paper.height); pen.textBaseline = 'middle'; pen.textAlign = 'center';
    for (const [t, i] of rows) { const [a, b] = t.split('|'), y = i * 32; pen.font = `700 16px ${FONT}`; pen.fillStyle = a.startsWith('ЗАТОР') ? '#ff5a3c' : a.startsWith('ПЛОТНО') ? '#ffc04a' : '#7dffb0'; pen.fillText(a, 256, y + 9, 490); pen.fillStyle = b.startsWith('МОСТ') ? '#ff5a3c' : '#ffd79a'; pen.fillText(b, 256, y + 24, 490); }
    boardTex.needsUpdate = true; boards.set(list);
  }
  function people(list) {
    const by = [[], [], [], [], []];
    for (const s of list) for (const q of s.slots) { const w = Math.atan2(q.way[1], q.way[0]) + (q.side > 0 ? 0 : Math.PI), it = [q.p[0], q.p[1] + 0.16, q.p[2], w, [...CLOTH[Math.floor(hash(q.i * 3.1 + s.j.k + q.side) * 6)], 1]]; by[Math.min(3, q.step)].push(it); if (s.roof && q.step >= 1 && q.i % 3 === 1 && hash(q.i * 1.7 + s.j.k * 0.3) > 0.35) by[4].push([it[0], it[1] + hash(q.i + s.j.k) * 0.35, it[2], w, [...CLOTH[Math.floor(hash(q.i * 5.3 + s.j.k) * 6)].map((v) => v * 0.8), 1]]); }
    trade.forEach((n, k) => n.set(by[k]));
  }
  return {root, hour, people, get boards() { return said; }, update(x, y, z) { const ground = 20 - (x * x + z * z) / 2e6; for (const n of [lamps, lights, boards, ...trade]) n.look(x, y - ground, z); }};
}
