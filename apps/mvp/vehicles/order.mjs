// The order of a shape's triangles: the driver's first, then the parts from
// large to small. The page draws a stretch of them: no driver where nobody
// sits, no bolts where they would be smaller than a pixel, none of the small
// parts into the sun's shadow. `node make.mjs none` gives the last file this
// order without measuring any light.

/** The sizes the page can cut at, m. */
const SIZES = [0.3, 0.2, 0.14, 0.1, 0.07, 0.05, 0.035];

/**
 * pos (whole numbers), tag, idx as they go into the file; `driver(node)` says
 * whose triangles are the driver's. → {idx in the new order, crew: how many
 * triangles are the driver's, sizes: [[m, triangles of the parts from this size up], …]}
 * A part is what hangs together; the size of a thin one is six times its thickness.
 */
export function arrange({pos, tag, idx}, driver, scale) {
  const n = pos.length / 3, up = Int32Array.from({length: n}, (_, i) => i);
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) up[a] = b; };
  for (let i = 0; i < idx.length; i += 3) { join(idx[i], idx[i + 1]); join(idx[i], idx[i + 2]); }
  // Corners with another normal are other corners of the same place.
  const at = new Map();
  for (let i = 0; i < n; i++) { const k = `${pos[i * 3]},${pos[i * 3 + 1]},${pos[i * 3 + 2]},${tag[i * 4 + 2]}`, j = at.get(k); if (j === undefined) at.set(k, i); else join(i, j); }
  const box = new Map();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let b = box.get(r);
    if (!b) box.set(r, b = {lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], crew: driver(tag[i * 4 + 2]), size: 0, first: 1e9});
    for (let k = 0; k < 3; k++) { b.lo[k] = Math.min(b.lo[k], pos[i * 3 + k]); b.hi[k] = Math.max(b.hi[k], pos[i * 3 + k]); }
  }
  for (const b of box.values()) { const d = b.hi.map((v, k) => (v - b.lo[k]) / scale).sort((x, y) => y - x); b.size = Math.min(Math.hypot(...d), 6 * d[1]); }
  const T = Array.from({length: idx.length / 3}, (_, i) => ({i, b: box.get(find(idx[i * 3]))}));
  for (const t of T) t.b.first = Math.min(t.b.first, t.i);
  T.sort((a, b) => (b.b.crew - a.b.crew) || (a.b.crew ? a.i - b.i : b.b.size - a.b.size || a.b.first - b.b.first || a.i - b.i));
  const out = new idx.constructor(idx.length);
  T.forEach((t, k) => { for (let j = 0; j < 3; j++) out[k * 3 + j] = idx[t.i * 3 + j]; });
  const own = T.filter((t) => !t.b.crew);
  return {idx: out, crew: T.length - own.length, sizes: SIZES.map((s) => [s, own.filter((t) => t.b.size >= s).length])};
}
