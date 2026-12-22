// The moon's ground up close (showcase stage 5): one tileable map of regolith,
// made once at the start from a fixed seed, no picture files. Craters of all
// sizes (many small, few large), soft dust between them, pebbles. The map
// holds slopes, so mipmaps and anisotropy do the filtering: no grain far
// away, no stripes at the horizon.
//
// RG: slope along x and y of the tile (0.5 = flat, ±1.25 at the ends),
// B: brightness of the soil, A: height (for the pebbles' tops).
import * as THREE from 'three';

export const REGOLITH_SLOPE = 1.25;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let tex = null;
/** The tile, `n`² texels. Lengths inside are in shares of the tile's side. */
export function regolithTexture(n = 1024) {
  if (tex) return tex;
  const r = rng(7105);
  const h = new Float32Array(n * n);
  const alb = new Float32Array(n * n);
  // Dust: value noise in five tileable octaves.
  for (let o = 0, cells = 6, amp = 0.010; o < 6; o++, cells *= 2, amp *= 0.5) {
    const g = new Float32Array(cells * cells);
    for (let i = 0; i < g.length; i++) g[i] = r() - 0.5;
    for (let y = 0; y < n; y++) {
      const fy = y / n * cells, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      const a0 = (y0 % cells) * cells, a1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < n; x++) {
        const fx = x / n * cells, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        const c0 = x0 % cells, c1 = (x0 + 1) % cells;
        const v = (g[a0 + c0] * (1 - sx) + g[a0 + c1] * sx) * (1 - sy) + (g[a1 + c0] * (1 - sx) + g[a1 + c1] * sx) * sy;
        h[y * n + x] += v * amp;
        alb[y * n + x] += v * 0.22 / (1 + o * 0.6);
      }
    }
  }
  const splat = (cx, cy, rad, reach, f) => {
    const R = Math.ceil(rad * reach * n), px = Math.floor(cx * n), py = Math.floor(cy * n);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const d = Math.hypot((px + i + 0.5) / n - cx, (py + j + 0.5) / n - cy) / rad;
      if (d < reach) f(((py + j + n) % n) * n + (px + i + n) % n, d);
    }
  };
  // Craters: N(>r) ~ r^-2, old ones shallow, fresh ones sharp with a bright rim.
  for (let i = 0; i < 1500; i++) {
    const rad = Math.min(0.10, 0.0045 / Math.sqrt(1 - r() * 0.998));
    const age = r();
    const deep = rad * (0.10 + 0.20 * (1 - age) * (1 - age));
    const fresh = age < 0.12 ? 1 : 0;
    splat(r(), r(), rad, 1.9, (k, d) => {
      const bowl = d < 1 ? (d * d - 1) * deep : 0;
      const rim = Math.exp(-((d - 1.02) * (d - 1.02)) / 0.05) * deep * 0.32;
      h[k] += bowl + rim;
      if (fresh) alb[k] += 0.10 * Math.max(0, 1 - d / 1.9);
      else if (d < 0.9) alb[k] -= 0.02 * (1 - d);
    });
  }
  // Pebbles: small domes.
  for (let i = 0; i < 2600; i++) {
    const rad = 0.0012 + 0.0032 * r() ** 4;
    splat(r(), r(), rad, 1, (k, d) => { h[k] += Math.sqrt(1 - d * d) * rad * 0.7; alb[k] += 0.05; });
  }
  const data = new Uint8Array(n * n * 4);
  const q = (v) => Math.max(0, Math.min(255, Math.round((v / REGOLITH_SLOPE * 0.5 + 0.5) * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x;
    const gx = (h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n]) * n / 2;
    const gy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * n / 2;
    data[k * 4] = q(gx); data[k * 4 + 1] = q(gy);
    data[k * 4 + 2] = Math.max(0, Math.min(255, Math.round((0.5 + alb[k]) * 255)));
    data[k * 4 + 3] = Math.max(0, Math.min(255, Math.round((h[k] * 8 + 0.5) * 255)));
  }
  tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * regolith(p, dx, dy, w, k, g): p in tiles with its screen derivatives, w the
 * shares of the three projections; adds k × the slope (3D) to g, returns the brightness.
 */
export const REGOLITH_GLSL = /* glsl */`
uniform sampler2D uRego;
float regolith(vec3 p, vec3 dx, vec3 dy, vec3 w, float k, inout vec3 g) {
  vec4 a = textureGrad(uRego, p.yz, dx.yz, dy.yz), b = textureGrad(uRego, p.zx, dx.zx, dy.zx), c = textureGrad(uRego, p.xy, dx.xy, dy.xy);
  vec2 sa = (a.xy * 2.0 - 1.0) * w.x, sb = (b.xy * 2.0 - 1.0) * w.y, sc = (c.xy * 2.0 - 1.0) * w.z;
  g += k * ${REGOLITH_SLOPE.toFixed(2)} * vec3(sb.y + sc.x, sa.x + sc.y, sa.y + sb.x);
  return dot(vec3(a.z, b.z, c.z), w) - 0.5;
}
`;
