// The joint of a limb of two bones: shared by the modeller (vehicles/crew.mjs)
// and the page (vehicle-models.mjs, the driver's arms follow his yoke).

/**
 * Where the elbow (or the knee) is: a limb from `s` to `g`, its bones `a` and
 * `b` metres long, bent towards `pole`. A limb too short is drawn out straight.
 */
export function bendAt(s, g, a, b, pole, out = [0, 0, 0]) {
  const dx = g[0] - s[0], dy = g[1] - s[1], dz = g[2] - s[2], l = Math.hypot(dx, dy, dz) || 1e-6, c = Math.min(l, (a + b) * 0.9995);
  const x = (c * c + a * a - b * b) / (2 * c), h = Math.sqrt(Math.max(0, a * a - x * x)), k = x / c;
  const ux = dx / l, uy = dy / l, uz = dz / l, d = pole[0] * ux + pole[1] * uy + pole[2] * uz;
  const px = pole[0] - ux * d, py = pole[1] - uy * d, pz = pole[2] - uz * d, m = h / (Math.hypot(px, py, pz) || 1e-6);
  out[0] = s[0] + dx * k + px * m; out[1] = s[1] + dy * k + py * m; out[2] = s[2] + dz * k + pz * m;
  return out;
}
