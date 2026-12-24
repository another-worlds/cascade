// The paints that the machines mended by hand share (docs/tasks/2026-12-24-cooler-and-kit-parts.md):
// a dark frame with cast corners outside, the pale green primer of an aircraft
// inside, so that what is open is told from what is shut at a glance. The
// colours that mean something stay the kit's: red cuts the power, orange is
// moved by the hand, yellow is А, blue is Б.
import {THREE, C, COAT, slab, plateOf, print} from '../nodes/common.mjs';

export const L = {
  ...C, paint: {c: 0xdcd9d1, r: 0.42, m: 0.05}, frame: {c: 0x39424a, r: 0.46, m: 0.25}, cast: {c: 0x1d2226, r: 0.5, m: 0.35}, pit: {c: 0x2a332e, r: 0.8, g: 0.05},
  primer: {c: 0x9db19c, r: 0.6, g: 0.20}, primer2: {c: 0x7b9080, r: 0.62, g: 0.17}, light: {c: 0xffe6c4, r: 0.5, g: 1.2},
  shell: {c: 0xb9c2c8, r: 0.5}, shell2: {c: 0x8e99a1, r: 0.55}, petrol: {c: 0x24505f, r: 0.5}, gum: {c: 0x1a1d20, r: 0.9}, foam: {c: 0x23292e, r: 0.95}, key: {c: 0x3f4951, r: 0.7}, key2: {c: 0x9aa6ae, r: 0.65}, web: {c: 0xc9671f, r: 0.85},
  // The body's own surfaces (cars/surfaces.mjs) and the paints of the livery: from outside a machine is made of what the vehicle is made of.
  body: {c: 0x2b3036, r: 0.6, m: 0.18}, black: {c: 0x121417, r: 0.82, m: 0.02}, iron: {c: 0x6a727a, r: 0.42, m: 0.65}, alloy: {c: 0xa9b0b7, r: 0.34, m: 0.72}, coat: COAT.paint, coat2: COAT.paint2, trim: COAT.accent, rim: COAT.rim,
  loop: {c: 0xc4703a, r: 0.45, m: 0.3, g: 0.35}, // the hot copper behind the slats
  well: {c: 0x2fc873, r: 0.4, g: 0.9}, ill: {c: 0xff3318, r: 0.4, g: 0.9}, clot: {c: 0x30241a, r: 0.7}, ink: {c: 0x1d2226, r: 0.5}, // the lamp of a unit, the dirt in it, the ground of a dark print
};
/** A box with its corners given in any order. */
export const bar = (k, a, b, paint, r) => k.box(a.map((v, i) => Math.min(v, b[i])), a.map((v, i) => Math.max(v, b[i])), paint, r);
/** A heavy corner over a plate's own: `x`, `y` the corner, `s`, `t` = which one (±1), `l` its arms; one bolt. */
export function corner(k, x, y, s, t, l, z0, z1, arm = 0.03) {
  const q = [[x, y - t * arm], [x, y - t * l], [x - s * arm, y - t * l], [x - s * l, y - t * arm], [x - s * l, y], [x - s * arm, y]];
  slab(k, s * t > 0 ? q.reverse() : q, z0, z1, L.cast, 0.004);
  k.z([[0, 0], [0.0085, 0], [0.0085, 0.004], [0.0068, 0.0055], [0, 0.0055]], L.steel, z1 - 0.001, [x - s * arm * 1.03, y - t * arm * 1.03], 6);
}
/** A small dark plate with a line of light print, riveted to a face at z: the same words are read on a white, a blue and a green vehicle. */
export function tag(k, text, w, h, x, y, z, o = {}) {
  slab(k, plateOf(w + 0.010, h + 0.007, 0.004, x, y), z - 0.002, z + 0.0008, L.ink, 0.0004); k.mark(words(text, w, h, '#1d2226', '#c9d0d4', o), w, h, [x, y, z + 0.0010]);
}
/** A bar for the hand that lies in a dish: from x0 to x1 at y, its feet at z, `out` before them. */
export function grab(k, x0, x1, y, z, out, r = 0.0085, paint = L.orange) {
  k.add(pipe([[x0, y, z], [x0, y, z + out], [x1, y, z + out], [x1, y, z]], r, out * 0.62, 12), paint);
  for (const x of [x0, x1]) k.z([[0, 0], [r * 1.7, 0], [r * 1.7, 0.003], [r * 1.35, 0.005], [0, 0.005]], L.black, z - 0.001, [x, y], 16);
}
/** A pipe through `pts` with round bends of the radius `rad`; a straight run costs no triangles. */
export function pipe(pts, r, rad = 0.014, seg = 10) {
  const V = pts.map((p) => new THREE.Vector3(...p)), q = [V[0]];
  for (let i = 1; i < V.length - 1; i++) {
    const a = V[i - 1], b = V[i], c = V[i + 1], la = a.distanceTo(b), lc = c.distanceTo(b), p = b.clone().lerp(a, Math.min(rad, la / 2) / la), s = b.clone().lerp(c, Math.min(rad, lc / 2) / lc);
    for (let j = 0; j <= 6; j++) { const t = j / 6, w = p.clone().multiplyScalar((1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(s, t * t); if (w.distanceTo(q.at(-1)) > 1e-5) q.push(w); }
  }
  q.push(V.at(-1));
  const n = q.length - 1, path = new THREE.Curve(), at = (t) => Math.round(t * n);
  path.getPointAt = (t, o = new THREE.Vector3()) => o.copy(q[at(t)]);
  path.getTangentAt = (t, o = new THREE.Vector3()) => o.copy(q[Math.min(n, at(t) + 1)]).sub(q[Math.max(0, at(t) - 1)]).normalize();
  return new THREE.TubeGeometry(path, n, r, seg);
}
/** Small print of its own colours, w × h metres. Its own ground goes on past the cell's edge, so no pale rim of the atlas is seen round it. */
export function words(text, w, h, bg, fg, o = {}) {
  const px = 4000, m = 10, W = Math.round(w * px) + 2 * m, H = Math.round(h * px) + 2 * m, uv = print(text, {w: W, h: H, size: Math.round(h * px * 0.72), bg, fg, ...o});
  if (!uv) return uv;
  const u = (uv[2] - uv[0]) * m / W, v = (uv[3] - uv[1]) * m / H;
  return [uv[0] + u, uv[1] + v, uv[2] - u, uv[3] - v];
}
