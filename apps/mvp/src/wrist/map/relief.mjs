// The district's relief on the map: heights asked from the core a few
// thousand at a time (two grids: 80 m at once, then 20 m), shaded by a light
// from the north-west with a weaker one from the north-east, with contour
// lines every 40 m. The ground here is gentle (half of the slopes are under
// 3°), so the shading takes it 8 times steeper and holds the crater walls
// back. The picture is made once and then only scaled.

/** The mapped ground, district metres. */
export const EXTENT = {x0: -7680, z0: -2720, x1: 7680, z1: 9600};
/** The tint by height: the basins, the plain, the ridges. */
const TINT = [[13, 30, 39], [34, 60, 72], [92, 122, 134]];
const STEEP = 8, HOLD = 1.5;

export function createRelief({core, geo}) {
  const levels = [80, 20].map((step) => {
    const nx = Math.round((EXTENT.x1 - EXTENT.x0) / step) + 1, nz = Math.round((EXTENT.z1 - EXTENT.z0) / step) + 1;
    return {step, nx, nz, h: new Float32Array(nx * nz), rows: 0, canvas: null, img: null, shaded: 0};
  });
  let lo = 560, hi = 1200, version = 0, contours = null, build = null;
  const F = geo.frame, dirs = new Float64Array(3 * 1200);
  const C = [F.origin[0], F.origin[1] - 60_000_000, F.origin[2]]; // from the moon's centre

  /** Sample `n` points of a row from ix; the core normalises nothing, so we do. */
  function sample(L, iz, ix0, n) {
    const z = EXTENT.z0 + iz * L.step;
    for (let i = 0; i < n; i++) {
      const x = EXTENT.x0 + (ix0 + i) * L.step;
      const a = C[0] + F.x[0] * x + F.z[0] * z, b = C[1] + F.x[1] * x + F.z[1] * z, c = C[2] + F.x[2] * x + F.z[2] * z;
      const l = 1 / Math.sqrt(a * a + b * b + c * c);
      dirs[i * 3] = a * l; dirs[i * 3 + 1] = b * l; dirs[i * 3 + 2] = c * l;
    }
    const res = core.terrain(1, dirs.subarray(0, n * 3));
    for (let i = 0; i < n; i++) L.h[iz * L.nx + ix0 + i] = res[i * 2];
  }

  /** Shade rows [a, b) of a level into its picture. */
  function shade(L, a, b) {
    if (!L.canvas) {
      L.canvas = document.createElement('canvas'); L.canvas.width = L.nx; L.canvas.height = L.nz;
      L.g = L.canvas.getContext('2d', {willReadFrequently: true});
    }
    const img = L.g.createImageData(L.nx, b - a), d = img.data, {nx, nz, h, step} = L;
    const ex = STEEP / (2 * step), far = Math.max(1, Math.round(120 / step));
    for (let z = a; z < b; z++) {
      const zu = Math.max(0, z - 1) * nx, zd = Math.min(nz - 1, z + 1) * nx, zc = z * nx, zuf = Math.max(0, z - far) * nx, zdf = Math.min(nz - 1, z + far) * nx;
      for (let x = 0; x < nx; x++) {
        const v = h[zc + x];
        let dx = (h[zc + Math.min(nx - 1, x + 1)] - h[zc + Math.max(0, x - 1)]) * ex, dz = (h[zd + x] - h[zu + x]) * ex;
        const g = 1 / Math.sqrt(1 + (dx * dx + dz * dz) / (HOLD * HOLD));
        dx *= g; dz *= g;
        // Lights 48° up from the north-west and 45° up from the north-east; flat ground is 1.
        const n = 1 / Math.sqrt(dx * dx + 1 + dz * dz);
        const s = Math.max(0, (0.473 * dx + 0.743 + 0.473 * dz) * n) * 1.077 + Math.max(0, (-0.5 * dx + 0.707 + 0.5 * dz) * n) * 0.283;
        // Hollows a little darker, crests a little lighter than their surroundings.
        const bump = v - 0.25 * (h[zuf + x] + h[zdf + x] + h[zc + Math.max(0, x - far)] + h[zc + Math.min(nx - 1, x + far)]);
        const m = s ** 1.7 * (1 + Math.max(-0.22, Math.min(0.22, bump * 0.035)));
        const k = Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 2, j = k < 1 ? 0 : 1, f = k - j;
        const i = ((z - a) * nx + x) * 4;
        for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, (TINT[j][c] + (TINT[j + 1][c] - TINT[j][c]) * f) * m);
        d[i + 3] = 255;
      }
    }
    L.g.putImageData(img, 0, a);
  }

  /** Contour lines of the 40 m grid by marching squares, a few rows at a time. */
  function* contourRows() {
    const L = levels[1], s = 2, nx = Math.floor((L.nx - 1) / s) + 1, nz = Math.floor((L.nz - 1) / s) + 1;
    const at = (x, z) => L.h[z * s * L.nx + x * s];
    const st = L.step * s, minor = new Path2D(), major = new Path2D();
    for (let z = 0; z < nz - 1; z++) {
      for (let x = 0; x < nx - 1; x++) {
        const a = at(x, z), b = at(x + 1, z), c = at(x + 1, z + 1), d = at(x, z + 1);
        const mn = Math.min(a, b, c, d), mx = Math.max(a, b, c, d);
        for (let v = Math.ceil(mn / 40) * 40; v <= mx; v += 40) {
          const pts = [];
          const X = EXTENT.x0 + x * st, Z = EXTENT.z0 + z * st;
          if ((a < v) !== (b < v)) pts.push([X + st * (v - a) / (b - a), Z]);
          if ((b < v) !== (c < v)) pts.push([X + st, Z + st * (v - b) / (c - b)]);
          if ((d < v) !== (c < v)) pts.push([X + st * (v - d) / (c - d), Z + st]);
          if ((a < v) !== (d < v)) pts.push([X, Z + st * (v - a) / (d - a)]);
          const p = v % 200 === 0 ? major : minor;
          for (let i = 0; i + 1 < pts.length; i += 2) { p.moveTo(pts[i][0], pts[i][1]); p.lineTo(pts[i + 1][0], pts[i + 1][1]); }
        }
      }
      if (z % 6 === 5) yield null;
    }
    return {minor, major};
  }

  return {
    get version() { return version; },
    get ready() { return levels[0].shaded >= levels[0].nz; },
    get done() { return !!contours; },
    /** Work for at most `ms`; true when the picture got better. */
    step(ms = 2.5) {
      if (contours) return false;
      const t0 = performance.now(), v0 = version;
      while (performance.now() - t0 < ms) {
        const L = levels.find((l) => l.shaded < l.nz);
        if (!L) {
          build ??= contourRows();
          const r = build.next();
          if (r.done) { contours = r.value; build = null; version++; break; }
          continue;
        }
        if (L.rows < L.nz) {
          const n = Math.min(dirs.length / 3, L.nx);
          for (let x = 0; x < L.nx; x += n) sample(L, L.rows, x, Math.min(n, L.nx - x));
          L.rows++;
          if (L === levels[0] && L.rows === L.nz) { // the range of heights, once
            const s = Float32Array.from(L.h).sort();
            lo = s[Math.floor(s.length * 0.01)]; hi = s[Math.floor(s.length * 0.995)];
          }
          if (L.rows < L.nz) continue;
        }
        const b = Math.min(L.nz, L.shaded + 40);
        shade(L, L.shaded, b); L.shaded = b;
        if (b === L.nz) version++;
      }
      return version !== v0;
    },
    /** The height at a district point from the grids (metres over the moon's radius), or null. */
    height(x, z) {
      const L = levels[1].rows >= levels[1].nz ? levels[1] : levels[0].rows >= levels[0].nz ? levels[0] : null;
      if (!L) return null;
      const ix = Math.round((x - EXTENT.x0) / L.step), iz = Math.round((z - EXTENT.z0) / L.step);
      return ix < 0 || iz < 0 || ix >= L.nx || iz >= L.nz ? null : L.h[iz * L.nx + ix];
    },
    /** Draw into a context whose transform is district metres → pixels; k: pixels per metre. */
    draw(c, k) {
      const L = levels[1].shaded >= levels[1].nz ? levels[1] : levels[0].shaded ? levels[0] : null;
      if (!L) return;
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      const h = L.step / 2;
      c.drawImage(L.canvas, 0, 0, L.nx, Math.max(1, L.shaded), EXTENT.x0 - h, EXTENT.z0 - h, L.nx * L.step, L.shaded * L.step);
      if (contours) {
        c.lineJoin = 'round';
        if (k > 0.075) { c.strokeStyle = `rgba(160,214,232,${Math.min(0.17, 0.05 + k * 0.22)})`; c.lineWidth = 1.1 / k; c.stroke(contours.minor); }
        c.strokeStyle = 'rgba(160,214,232,0.26)'; c.lineWidth = 1.5 / k; c.stroke(contours.major);
      }
    },
  };
}
