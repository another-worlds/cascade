// A free way for a body in a place's frame: the walls and the furniture (boxes)
// and the vehicles, which stand turned (body.mjs, `obb`). The people themselves
// do not count: they make room for each other.

/** Is (x, z) with `r` round it in this solid? */
export function inSolid(c, x, z, r = 0) {
  if (c.type === 'obb') {
    const dx = x - c.x, dz = z - c.z;
    return Math.abs(dx * c.cos - dz * c.sin) < c.hx + r && Math.abs(dx * c.sin + dz * c.cos) < c.hz + r;
  }
  return x > c.min[0] - r && x < c.max[0] + r && z > c.min[2] - r && z < c.max[2] + r;
}

/** Nothing between the knee and the eyes from `a` to `b` ([x, z]), over the floor `y`? */
export function wayFree(f, y, a, b, r = 0.3) {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)), g = r + 0.3;
  const l = (f.colliders(Math.min(a[0], b[0]) - g, Math.min(a[1], b[1]) - g, Math.max(a[0], b[0]) + g, Math.max(a[1], b[1]) + g) ?? [])
    .filter((c) => c.type !== 'floor' && c.id !== 'folk' && (c.type === 'obb' ? c.y1 : c.max[1]) > y + 0.3 && (c.type === 'obb' ? c.y0 : c.min[1]) < y + 1.7);
  if (!l.length) return true;
  for (let i = 1; i <= n; i++) {
    const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
    if (l.some((c) => inSolid(c, x, z, r))) return false;
  }
  return true;
}
