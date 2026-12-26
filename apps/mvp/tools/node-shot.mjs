// Pictures of the scene's shapes without a browser: the built page runs in
// Node (node-page.mjs) and a small software renderer draws what its camera
// sees, flat colours in a plain light, the places in the light baked into
// them. No textures, shadows or screens; it shows whether things stand where
// they should, meet and fit. For the look itself take pic.mjs.
//
// Usage: node tools/node-shot.mjs BUILD_DIR OUT.png [--jump=ID] [--eval=JS] [--w=1280 --h=720]
//        node tools/node-shot.mjs BUILD_DIR OUT_DIR --plan=FILE.json   (the plan of pic.mjs)
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {deflateSync, crc32} from 'node:zlib';
import {join, resolve, dirname} from 'node:path';
import {openNodePage} from './node-page.mjs';

const args = process.argv.slice(2);
const [build, out] = args.filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!build || !out) { console.error('usage: node tools/node-shot.mjs BUILD_DIR OUT.png [--jump=ID] [--eval=JS] | OUT_DIR --plan=FILE.json'); process.exit(2); }
const W = Number(opt.w ?? 1280), H = Number(opt.h ?? 720);
const plan = opt.plan ? JSON.parse(await readFile(opt.plan, 'utf8')) : [{out: null, jump: opt.jump, eval: opt.eval}];

// ---------- PNG ----------

function png(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const part = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)) >>> 0, 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(raw, {level: 6})), part('IEND', Buffer.alloc(0))]);
}

// ---------- the renderer ----------

const LIGHT = [0.36, 0.78, 0.51], NEAR = 0.05; // the lamp goes with the eyes
const LOOKS = JSON.parse(await readFile(new URL('../models/looks_light.json', import.meta.url), 'utf8')).range;
/** Draw the meshes of `scene` as `camera` sees them. */
function draw(scene, camera) {
  const rgb = new Uint8Array(W * H * 3), depth = new Float32Array(W * H).fill(Infinity);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3, k = y / H; rgb[i] = 46 + 40 * k; rgb[i + 1] = 56 + 44 * k; rgb[i + 2] = 72 + 48 * k; }
  const P = camera.projectionMatrix.elements, fx = P[0] * W / 2, fy = P[5] * H / 2, V = camera.matrixWorldInverse.elements, L = LIGHT;
  let tris = 0, meshes = 0;
  const ax = [0, 0, 0, 0], ay = [0, 0, 0, 0], az = [0, 0, 0, 0];
  function fill(n, r, g, b, blend) {
    // A convex polygon in camera space (z < 0 in front), as a fan.
    const nx = (ay[1] - ay[0]) * (az[2] - az[0]) - (az[1] - az[0]) * (ay[2] - ay[0]), ny = (az[1] - az[0]) * (ax[2] - ax[0]) - (ax[1] - ax[0]) * (az[2] - az[0]), nz = (ax[1] - ax[0]) * (ay[2] - ay[0]) - (ay[1] - ay[0]) * (ax[2] - ax[0]);
    const nl = Math.hypot(nx, ny, nz); if (!nl) return;
    const s = (nx * ax[0] + ny * ay[0] + nz * az[0]) > 0 ? -1 : 1, sun = Math.max(0, s * (nx * L[0] + ny * L[1] + nz * L[2]) / nl), eye = Math.abs(nz) / nl, k = 0.34 + 0.52 * sun + 0.16 * eye;
    const R = Math.min(255, r * k), G = Math.min(255, g * k), B = Math.min(255, b * k);
    for (let q = 1; q < n - 1; q++) {
      const a = [0, q, q + 1], X = a.map((i) => W / 2 + ax[i] / -az[i] * fx), Y = a.map((i) => H / 2 - ay[i] / -az[i] * fy), Z = a.map((i) => -1 / az[i]);
      const D = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(D) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(...X))), x1 = Math.min(W - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y))), y1 = Math.min(H - 1, Math.ceil(Math.max(...Y)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((px - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (py - Y[0])) / D, v = ((X[1] - X[0]) * (py - Y[0]) - (px - X[0]) * (Y[1] - Y[0])) / D;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const z = 1 / (Z[0] + u * (Z[1] - Z[0]) + v * (Z[2] - Z[0])), i = y * W + x;
        if (z >= depth[i]) continue;
        const j = i * 3;
        if (blend) { rgb[j] = rgb[j] * 0.7 + R * 0.3; rgb[j + 1] = rgb[j + 1] * 0.7 + G * 0.3; rgb[j + 2] = rgb[j + 2] * 0.7 + B * 0.3; } else { depth[i] = z; rgb[j] = R; rgb[j + 1] = G; rgb[j + 2] = B; }
      }
    }
  }
  const M = new Float64Array(16), mul = (a, b) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) M[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return M; };
  const srgb = (v) => 255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2);
  function mesh(o, model, tint) {
    const geo = o.geometry, pos = geo?.attributes?.position; if (!pos) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const E = mul(V, model), c = geo.boundingSphere.center, scale = Math.max(Math.hypot(E[0], E[1], E[2]), Math.hypot(E[4], E[5], E[6]), Math.hypot(E[8], E[9], E[10])), r = geo.boundingSphere.radius * scale * (o.isSkinnedMesh ? 1.6 : 1);
    const cx = E[0] * c.x + E[4] * c.y + E[8] * c.z + E[12], cy = E[1] * c.x + E[5] * c.y + E[9] * c.z + E[13], cz = E[2] * c.x + E[6] * c.y + E[10] * c.z + E[14];
    if (!scale || cz - r > -NEAR || Math.abs(cx) - r > -(cz - r) * W / 2 / fx * 1.2 || Math.abs(cy) - r > -(cz - r) * H / 2 / fy * 1.2) return;
    if (r / Math.max(0.1, -cz) * fy < 0.8) return; // less than a pixel
    meshes++;
    const mats = Array.isArray(o.material) ? o.material : [o.material], col = geo.attributes.color, idx = geo.index, n = idx ? idx.count : pos.count;
    const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : [{start: geo.drawRange.start, count: Math.min(n - geo.drawRange.start, geo.drawRange.count), materialIndex: 0}];
    const x = new Float32Array(pos.count), y = new Float32Array(pos.count), z = new Float32Array(pos.count);
    const at = o.isSkinnedMesh ? new o.position.constructor() : null;
    for (let i = 0; i < pos.count; i++) { if (at) o.getVertexPosition(i, at); const a = at ? at.x : pos.getX(i), b = at ? at.y : pos.getY(i), d = at ? at.z : pos.getZ(i); x[i] = E[0] * a + E[4] * b + E[8] * d + E[12]; y[i] = E[1] * a + E[5] * b + E[9] * d + E[13]; z[i] = E[2] * a + E[6] * b + E[10] * d + E[14]; }
    for (const gr of groups) {
      const mat = mats[gr.materialIndex] ?? mats[0]; if (!mat || mat.visible === false || mat.isShaderMaterial) continue;
      if (mat.transparent && (mat.opacity ?? 1) < 0.08) continue;
      const base = mat.color ?? {r: 0.7, g: 0.7, b: 0.7}, glow = mat.emissive && mat.emissiveIntensity ? mat.emissive : null, blend = mat.transparent && (mat.opacity ?? 1) < 0.75, back = mat.side === 2;
      // The places' own paints (region/look.mjs, region/looks/material.mjs): the root of the colour and of the baked light in the vertex.
      const pc = geo.attributes.aCol, pl = pc && geo.attributes.aLit, range = geo.attributes.aMat ? 4 : LOOKS, sq = (A, g, a, b, d) => ((A[g](a) + A[g](b) + A[g](d)) / 3) ** 2;
      const vc = mat.vertexColors && col, tn = geo.attributes.tint; // net/crates.mjs: how much of the instance's colour a face takes
      for (let t = gr.start; t + 2 < gr.start + Math.min(gr.count, n - gr.start); t += 3) {
        const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, d = idx ? idx.getX(t + 2) : t + 2;
        if (z[a] > -NEAR && z[b] > -NEAR && z[d] > -NEAR) continue;
        // Faces that look away are not drawn, as on the card.
        const nx = (y[b] - y[a]) * (z[d] - z[a]) - (z[b] - z[a]) * (y[d] - y[a]), ny = (z[b] - z[a]) * (x[d] - x[a]) - (x[b] - x[a]) * (z[d] - z[a]), nz = (x[b] - x[a]) * (y[d] - y[a]) - (y[b] - y[a]) * (x[d] - x[a]);
        const away = nx * x[a] + ny * y[a] + nz * z[a] > 0;
        if (!back && (mat.side === 1 ? !away : away)) continue;
        let m = 0; const T = [a, b, d];
        for (let i = 0; i < 3; i++) {
          const p = T[i], q = T[(i + 1) % 3], ip = z[p] <= -NEAR, iq = z[q] <= -NEAR;
          if (ip) { ax[m] = x[p]; ay[m] = y[p]; az[m++] = z[p]; }
          if (ip !== iq) { const k = (-NEAR - z[p]) / (z[q] - z[p]); ax[m] = x[p] + (x[q] - x[p]) * k; ay[m] = y[p] + (y[q] - y[p]) * k; az[m++] = -NEAR; }
        }
        if (m < 3) continue;
        let R = base.r, G = base.g, B = base.b;
        if (pl) { const l = (g) => 0.3 + 1.5 * range * sq(pl, g, a, b, d); R = sq(pc, 'getX', a, b, d) * l('getX'); G = sq(pc, 'getY', a, b, d) * l('getY'); B = sq(pc, 'getZ', a, b, d) * l('getZ'); }
        if (vc) { R *= col.getX(a); G *= col.getY(a); B *= col.getZ(a); }
        if (tint) { const k = tn ? tn.getX(a) : 1; R *= 1 + (tint[0] - 1) * k; G *= 1 + (tint[1] - 1) * k; B *= 1 + (tint[2] - 1) * k; }
        if (glow) { const e = Math.min(1, mat.emissiveIntensity); R += glow.r * e; G += glow.g * e; B += glow.b * e; }
        tris++;
        fill(m, srgb(R), srgb(G), srgb(B), blend);
      }
    }
  }
  const later = [];
  (function walk(o) {
    if (!o.visible) return;
    if (o.isMesh) { if ([o.material].flat().some((m) => m?.transparent)) later.push(o); else one(o); }
    for (const c of o.children) walk(c);
  })(scene);
  later.forEach(one);
  function one(o) {
    const w = o.matrixWorld.elements;
    if (!o.isInstancedMesh) return mesh(o, w, null);
    const im = o.instanceMatrix.array, ic = o.instanceColor?.array, K = new Float64Array(16);
    for (let i = 0; i < o.count; i++) {
      const a = im.subarray(i * 16, i * 16 + 16); if (a[0] === 0 && a[1] === 0 && a[2] === 0) continue;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) K[c * 4 + r] = w[r] * a[c * 4] + w[4 + r] * a[c * 4 + 1] + w[8 + r] * a[c * 4 + 2] + w[12 + r] * a[c * 4 + 3];
      mesh(o, K, ic ? [ic[i * 3], ic[i * 3 + 1], ic[i * 3 + 2]] : null);
    }
  }
  return {rgb, tris, meshes};
}

// ---------- the plan ----------

globalThis.keepPageCopies = true; // the pictures are drawn from the numbers of the geometry (src/region/slim.mjs)
const page = await openNodePage(resolve(build), '?debug&fixed=1');
const M = globalThis.__mvp;
for (const s of plan) {
  const file = opt.plan ? join(out, s.out) : out, t0 = Date.now();
  try {
    if (s.jump) { M.debug.jump(s.jump); M.advance(0.1); }
    if (s.eval) console.log(s.out ?? 'eval', JSON.stringify(await (0, eval)(`(async () => { const M = window.__mvp; return (${s.eval}); })()`)));
    M.advance(1 / 60); M.settle(1);
    M.view.scene.updateMatrixWorld(true);
    const cam = M.view.camera; cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const r = draw(M.view.scene, cam);
    await mkdir(dirname(resolve(file)), {recursive: true});
    await writeFile(file, png(r.rgb, W, H));
    console.log('saved', file, `${r.meshes} meshes, ${r.tris} faces, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } catch (e) { process.exitCode = 1; console.log('FAILED', s.out ?? '', (e.stack ?? String(e)).split('\n').slice(0, 6).join('\n')); }
}
for (const e of [...new Set(page.errors)].slice(0, 10)) console.log('page:', e.slice(0, 400));
process.exit(process.exitCode ?? 0);
