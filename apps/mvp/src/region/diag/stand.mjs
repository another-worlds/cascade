// Where the diagnostic case stands (ADR 0097): on the ground, or on a vehicle:
// a wing, a hood, the bed. On its tripod or without it, that is the player's
// choice, and the outline shows it before the case is put down. The core
// decides whether it may stand there (region/diag.rs, `diag_stand`); the shape
// of the body only the page knows.
import {THREE, PI, DEG, clamp} from '../nodes/common.mjs';
import {topsOf} from '../vehicle-models.mjs';
import {add, dist, qrot, qunrot, qmul, qYawPitch, sub} from '../../game/math.mjs';

/** The square of a height, m; how far one looks for a place; half of the case, and half of what must be under it: its edge may hang over a little; how uneven and how steep it may be. */
const CELL = 0.03, REACH = 2.5, HALF = [0.23, 0.165], UNDER = [0.175, 0.11], ROUGH = 0.028, STEEP = 17;
/** The feet of the tripod in the case's own metres (kit.mjs, LEGS), and how steep they stand. */
const FEET = [[-0.27, 0.24], [0.27, 0.24], [0, -0.30]], FEET_STEEP = 7;

/** The highest surface of a body over each square: from its triangles, the vehicle's metres. */
function heights({pos, idx, from, to}, def) {
  const x0 = -def.wid / 2 - 0.15, z0 = -def.len / 2 - 0.3, w = Math.ceil((def.wid + 0.3) / CELL), h = Math.ceil((def.len + 0.6) / CELL), Y = new Float32Array(w * h).fill(-9);
  for (let t = from; t < to; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ax = (pos[a] - x0) / CELL, az = (pos[a + 2] - z0) / CELL, bx = (pos[b] - x0) / CELL, bz = (pos[b + 2] - z0) / CELL, cx = (pos[c] - x0) / CELL, cz = (pos[c + 2] - z0) / CELL, area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(area) < 1e-6) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(az, bz, cz) - 0.5)), j1 = Math.min(h - 1, Math.floor(Math.max(az, bz, cz) - 0.5)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), i1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)); i <= i1; i++) {
      const px = i + 0.5, pz = j + 0.5, p = ((bx - px) * (cz - pz) - (bz - pz) * (cx - px)) / area, q = ((cx - px) * (az - pz) - (cz - pz) * (ax - px)) / area, s = 1 - p - q;
      if (p < 0 || q < 0 || s < 0) continue;
      const y = p * pos[a + 1] + q * pos[b + 1] + s * pos[c + 1], k = j * w + i;
      if (y > Y[k]) Y[k] = y;
    }
  }
  return (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); return i < 0 || j < 0 || i >= w || j >= h ? -9 : Y[j * w + i]; };
}
/** The plane through points [x, y, z] by least squares: {n, y(x, z), rough}. */
function plane(P) {
  let mx = 0, my = 0, mz = 0; for (const p of P) { mx += p[0]; my += p[1]; mz += p[2]; } mx /= P.length; my /= P.length; mz /= P.length;
  let xx = 0, zz = 0, xz = 0, xy = 0, zy = 0; for (const p of P) { const x = p[0] - mx, y = p[1] - my, z = p[2] - mz; xx += x * x; zz += z * z; xz += x * z; xy += x * y; zy += z * y; }
  const d = xx * zz - xz * xz, a = (xy * zz - zy * xz) / d, b = (zy * xx - xy * xz) / d, l = Math.hypot(a, 1, b), y = (x, z) => my + a * (x - mx) + b * (z - mz);
  return {n: [-a / l, 1 / l, -b / l], y, rough: Math.max(...P.map((p) => Math.abs(p[1] - y(p[0], p[2]))))};
}

/** `machines()`: the machines that hang on the vehicles (module.mjs): nothing is put over their covers. */
export function createStand(R, machines) {
  const maps = new Map(), mapOf = (c) => { const k = c.kind === 'truck' && c.m.livery === 'water' ? 'tanker' : c.kind; if (!maps.has(k)) maps.set(k, heights(topsOf(k), c.def)); return maps.get(k); };
  const UP = new THREE.Vector3(0, 1, 0), n1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), box = new THREE.Box3();
  /** Where the look meets the top of a body: the vehicle's metres, or null. */
  function meets(c, eye, dir) {
    const top = mapOf(c), o = qunrot(c.q, sub(eye, c.pos)), d = qunrot(c.q, dir);
    for (let t = 0.3, was = 9; t < REACH; t += 0.02) {
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t, h = y - top(x, z);
      // From above, not through a side.
      if (h <= 0) return was < 0.2 && h > -0.12 ? [x, z, t] : null;
      was = h;
    }
    return null;
  }
  /** Can it stand with its middle at (x, z), turned by `yaw`: {p, q} of the vehicle, or why not. */
  function fits(c, x, z, yaw, legs) {
    const top = mapOf(c), s = Math.sin(yaw), k = Math.cos(yaw), at = ([a, b]) => { const X = x + a * k + b * s, Z = z - a * s + b * k; return [X, top(X, Z), Z]; }, P = [];
    if (legs) P.push(...FEET.map(at)); else for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) P.push(at([UNDER[0] * i / 2, UNDER[1] * j / 2]));
    if (P.some((p) => p[1] < 0.3)) return legs ? 'штатив' : 'неровно';
    const f = plane(P), near = 0.035, level = (p) => [[near, 0], [-near, 0], [0, near], [0, -near]].every(([a, b]) => Math.abs(top(p[0] + a, p[2] + b) - p[1]) < 0.02), steep = Math.acos(clamp(f.n[1])) / DEG;
    if (f.rough > ROUGH || steep > (legs ? FEET_STEEP : STEEP)) return legs ? 'штатив' : 'неровно';
    // Each foot on something flat, and room for the case over what is between them.
    if (legs && !(P.every(level) && [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => { const p = at([HALF[0] * i, HALF[1] * j]); return p[1] < f.y(p[0], p[2]) + 0.4; })))) return 'штатив';
    // Nothing of the body stands up into it.
    if (!legs) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const p = at([HALF[0] * i / 3, HALF[1] * j / 3]); if (p[1] > f.y(p[0], p[2]) + ROUGH + 0.01) return 'неровно'; }
    // It lies on the highest of what is under it, not in it.
    const lift = Math.max(...P.map((p) => p[1] - f.y(p[0], p[2])));
    // Nor over a cover, a valve, a hatch of a machine.
    for (const m of machines(c.id)) {
      box.copy(m.far.geometry.boundingBox).applyMatrix4(m.mat);
      if (box.min.y < f.y(x, z) + 0.5 && box.max.y > f.y(x, z) - 0.02 && [...P, [x, 0, z]].some((p) => p[0] > box.min.x - 0.03 && p[0] < box.max.x + 0.03 && p[2] > box.min.z - 0.03 && p[2] < box.max.z + 0.03)) return 'узел';
    }
    q1.setFromUnitVectors(UP, n1.set(...f.n)); q2.setFromAxisAngle(UP, yaw);
    return {p: [x, f.y(x, z) + lift, z], q: q1.clone().multiply(q2)};
  }
  return {
    /**
     * The place under the dot on a vehicle, for hands.mjs: {p, q, ok, why, car,
     * send} or null when the look is on no vehicle. A little beside the dot it
     * is found too.
     */
    onCar(yaw, legs) {
      const {eye, dir} = R.eyeDir();
      let best = null;
      for (const c of R.vehicles.near(eye, 9)) { if (!c.m?.group || c.flags & R.vehicles.FLAG.wreck) continue; const m = meets(c, eye, dir); if (m && (!best || m[2] < best.m[2])) best = {c, m}; }
      if (!best) return null;
      const {c, m: [x, z]} = best, face = qunrot(c.q, qrot(qmul(R.g.frame.q, qYawPitch(yaw, 0)), [0, 0, 1])), own = Math.atan2(face[0], face[2]), Q = (q) => new THREE.Quaternion(c.q[1], c.q[2], c.q[3], c.q[0]).multiply(q), sys = (p) => add(c.pos, qrot(c.q, p));
      // As the player turned it, else along the vehicle; at the dot, else a little beside it.
      let at = null, why = null;
      for (const w of [own, Math.round(own / (PI / 2)) * PI / 2]) for (const r of [0, 0.05, 0.1, 0.15, 0.2]) for (let i = 0, n = r ? 12 : 1; i < n && !at; i++) { const a = fits(c, x + r * Math.cos(i / n * 2 * PI), z + r * Math.sin(i / n * 2 * PI), w, legs); if (typeof a === 'string') why ??= a; else at = a; }
      if (!at) { const y = mapOf(c)(x, z); return {p: sys([x, y, z]), q: Q(q2.setFromAxisAngle(UP, own).clone()), ok: false, why, car: c.id}; }
      // A crate in a cell, a thing in the bed, another case.
      const s = R.vehicles.st(c.id), full = (c.def.cells ?? []).some((q, i) => (s?.cells?.[i] ?? s?.load?.[i]) && Math.abs(q[0] - at.p[0]) < 0.8 && Math.abs(q[2] - at.p[2]) < 0.8);
      const p = sys(at.p), busy = Math.abs(c.v ?? 0) > 0.3 ? 'едет' : full || R.hands.ctx.store.placed.some((e) => e.sys && !e.cab && dist(e.sys, p) < 0.35) || (R.st.person?.world ?? []).some((d) => d.on?.car === c.id && dist(d.on.pos, at.p) < 0.45) ? 'занято' : null;
      return {p, q: Q(at.q), ok: !busy, why: busy, car: c.id, act: ['diag_stand', {car: c.id, pos: at.p, turn: [at.q.w, at.q.x, at.q.y, at.q.z]}]};
    },
  };
}
