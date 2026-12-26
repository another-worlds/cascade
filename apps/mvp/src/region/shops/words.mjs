// The words of a shop on one picture: its name, the prices, what a module
// changes. A cell is asked for while the shop is built, then painted, and
// painted again only when what it says changes: one mesh for all of them.
import * as THREE from 'three';

export const FONT = 'Inter, "Segoe UI", Roboto, "DejaVu Sans", Arial, sans-serif';
export const money = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} кр`;

/** `k`: how much brighter than white paper the plates shine. */
export function createWords(width = 1024, k = 1) {
  const quads = [];
  let x = 0, y = 0, row = 0, cv = null, tex = null, pen = null, mesh = null;
  const W = {
    get mesh() { return mesh; },
    /** Room for a picture w × h px. */
    cell(w, h) {
      w = Math.min(width, Math.round(w)); h = Math.round(h);
      if (x + w > width) { x = 0; y += row + 4; row = 0; }
      const q = {x, y, w, h, key: null};
      x += w + 4; row = Math.max(row, h);
      return q;
    },
    /** The cell on a plate w × h metres whose axes are those of M: x along the line, y up, z to the reader. */
    put(q, M, w, h) { quads.push({q, M: M.clone(), w, h}); return q; },
    plate(M, w, h, density = 760) { return W.put(W.cell(w * density, h * density), M, w, h); },
    /** After the last cell: the picture and its mesh. */
    done(name) {
      const H = Math.max(4, Math.ceil((y + row) / 4) * 4), pos = [], uv = [], nor = [], idx = [], v = new THREE.Vector3();
      cv = document.createElement('canvas'); cv.width = width; cv.height = H;
      pen = cv.getContext('2d', {willReadFrequently: true});
      tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      for (const {q, M, w, h} of quads) {
        const b = pos.length / 3, n = v.set(0, 0, 1).transformDirection(M).toArray();
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...v.set(i * w / 2, j * h / 2, 0).applyMatrix4(M).toArray()); nor.push(...n); uv.push((q.x + (i + 1) / 2 * q.w) / width, 1 - (q.y + (1 - j) / 2 * q.h) / H); }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, color: new THREE.Color(k, k, k), toneMapped: false}));
      mesh.name = name; mesh.userData.noCast = true;
      return mesh;
    },
    /** Paint a cell: `fn(c, w, h)` in its own pixels; the same `key` again costs nothing. */
    paint(q, key, fn) {
      if (!pen || q.key === key) return;
      q.key = key;
      pen.save(); pen.beginPath(); pen.rect(q.x, q.y, q.w, q.h); pen.clip(); pen.translate(q.x, q.y);
      pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.globalAlpha = 1;
      fn(pen, q.w, q.h);
      pen.restore();
      tex.needsUpdate = true;
    },
    /** The card forgets it while nobody is near; the next picture sends it again. */
    rest() { tex?.dispose(); },
  };
  return W;
}

/** One line in a box: the size falls until it fits. Returns its width. */
export function line(c, s, x, y, px, max, colour, {weight = 700, align = 'left', min = 12} = {}) {
  do c.font = `${weight} ${px}px ${FONT}`; while (c.measureText(s).width > max && --px > min);
  c.textAlign = align; c.fillStyle = colour; c.fillText(s, x, y);
  return c.measureText(s).width;
}
/** Several lines by words; returns how many it took. */
export function lines(c, s, x, y, px, max, step, colour, {weight = 600, most = 2} = {}) {
  c.font = `${weight} ${px}px ${FONT}`; c.textAlign = 'left'; c.fillStyle = colour;
  const out = ['']; for (const w of s.split(' ')) { const t = out.at(-1) ? `${out.at(-1)} ${w}` : w; if (c.measureText(t).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = t; }
  out.slice(0, most).forEach((l, i) => c.fillText(l, x, y + i * step));
  return Math.min(most, out.length);
}

/** Small drawings of what a shop sells, s px high round (x, y). */
export const GLYPH = {
  arms(c, x, y, s) { // a pistol from its side
    c.beginPath(); c.moveTo(x - s * 0.46, y - s * 0.28); c.lineTo(x + s * 0.42, y - s * 0.28); c.lineTo(x + s * 0.42, y - s * 0.02); c.lineTo(x + s * 0.02, y - s * 0.02); c.lineTo(x - s * 0.04, y + s * 0.14); c.lineTo(x - s * 0.13, y + s * 0.14); c.lineTo(x - s * 0.21, y + s * 0.4); c.lineTo(x - s * 0.47, y + s * 0.4); c.lineTo(x - s * 0.36, y); c.lineTo(x - s * 0.46, y); c.closePath(); c.fill();
  },
  modules(c, x, y, s) { // a block with pins
    c.fillRect(x - s * 0.27, y - s * 0.27, s * 0.54, s * 0.54);
    for (let i = -1; i <= 1; i++) for (const k of [-1, 1]) { c.fillRect(x + i * s * 0.18 - s * 0.045, y + k * s * 0.36 - s * 0.06, s * 0.09, s * 0.12); c.fillRect(x + k * s * 0.36 - s * 0.06, y + i * s * 0.18 - s * 0.045, s * 0.12, s * 0.09); }
  },
  food(c, x, y, s) { // a bowl with sticks
    c.beginPath(); c.arc(x, y, s * 0.4, 0, Math.PI); c.closePath(); c.fill();
    c.lineWidth = s * 0.075; c.lineCap = 'round'; c.strokeStyle = c.fillStyle;
    for (const k of [0, 0.14]) { c.beginPath(); c.moveTo(x - s * (0.12 - k), y - s * 0.1); c.lineTo(x + s * (0.2 + k), y - s * 0.44); c.stroke(); }
  },
};
