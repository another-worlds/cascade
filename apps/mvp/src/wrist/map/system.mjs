// The star map: the moon in front, the planet behind it, each with everything
// round it, seen from above at an angle, so that what stands off the plane
// stands off it here too. It is a scheme: the moon's group is drawn MS times
// larger than the planet's, the empty 60 000 km between them short; the numbers
// beside the names are the true ones. The plane of the map: x is the way from
// the planet to the moon (the system's +y), y its +x, z its +z, up from the
// plane. The globes are painted from the core's own ground, lit from the upper
// left as maps are.
import {C, icon, alpha} from '../style.mjs';
import {R_P, R_M, MOON_C} from '../../game/frames.mjs';

/** Kilometres on the map between the two middles (the truth is 60 000). */
export const GAP = 3360;
const NEAR_P = 1750, NEAR_M = 760;
/** How much larger the moon and what circles it are drawn than the planet's side. */
export const MS = 1.75;
/** The eye of the map: turned about the plane's axis and lifted over the plane. */
const YAW = -28 * Math.PI / 180, LIFT = 33 * Math.PI / 180, CO = Math.cos(YAW), SI = Math.sin(YAW);
/** How flat a circle in the plane looks, and how tall a height. */
export const FLAT = Math.sin(LIFT);
const TALL = Math.cos(LIFT);
/** The light of the globes in the picture's own axes: right, down, toward the reader. */
const LIGHT = (() => { const v = [-0.62, -0.46, 0.60], l = Math.hypot(...v); return v.map((x) => x / l); })();
/** Ground classes of the core (planet, moon) → colours. */
const PAL = [[104, 118, 118], [122, 128, 122], [96, 118, 126], [142, 150, 148], [112, 122, 110], [158, 168, 170], [118, 116, 104], [150, 152, 150]];

/** A system point (m) → map kilometres [x, y, z toward the reader]. */
export function flat(p) {
  const y = p[1] / 1000, mid = MOON_C[1] / 1000;
  let x, s = 1;
  if (y <= NEAR_P) x = y; else if (y >= mid - NEAR_M) { x = GAP + (y - mid) * MS; s = MS; } else {
    const k = (y - NEAR_P) / (mid - NEAR_M - NEAR_P);
    x = NEAR_P + (GAP - NEAR_M * MS - NEAR_P) * k; s = 1 + (MS - 1) * k;
  }
  return [x, p[0] / 1000 * s, p[2] / 1000 * s];
}

/** Map kilometres → kilometres on the picture, from the picture's own middle of the plane. */
export const lean = (x, y, z = 0) => [x * CO + y * SI, (y * CO - x * SI) * FLAT - z * TALL];
/** The same back, for a point of the plane. */
export const plane = (u, v) => { const y = v / FLAT; return [u * CO - y * SI, u * SI + y * CO]; };
/** How near to the reader a direction from a body's middle is: under 0 is the far side. */
export const near = (x, y, z = 0) => (y * CO - x * SI) * TALL + z * FLAT;

export function createSystemMap({core}) {
  const S = 420; // pixels of a globe's picture
  const globes = [{body: 0, R: R_P / 1000, at: [0, 0], ex: 0.016, base: [70, 104, 122], air: true}, {body: 1, R: R_M / 1000 * MS, at: [GAP, 0], ex: 0.03 * MS, base: [132, 138, 142], air: false}]
    .map((b) => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = S; return {...b, canvas, g: canvas.getContext('2d', {willReadFrequently: true}), row: 0, h: new Float32Array(S * S), cls: new Uint8Array(S * S), ink: 0}; });
  const dirs = new Float64Array(3 * S);
  let version = 0;

  function sampleRow(b) {
    const y = b.row, v = (y + 0.5) / S * 2 - 1;
    let n = 0;
    const at = [];
    for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S * 2 - 1, r2 = u * u + v * v;
      if (r2 >= 1) continue;
      // The picture's right, down and toward the reader, in the map's axes; the system's x is the map's y.
      const w = Math.sqrt(1 - r2), f = v * FLAT + w * TALL;
      dirs[n * 3] = u * SI + f * CO; dirs[n * 3 + 1] = u * CO - f * SI; dirs[n * 3 + 2] = w * FLAT - v * TALL;
      at.push(i); n++;
    }
    if (n) {
      const res = core.terrain(b.body, dirs.subarray(0, n * 3));
      at.forEach((i, j) => { b.h[y * S + i] = res[j * 2]; b.cls[y * S + i] = res[j * 2 + 1]; });
    }
    b.row++;
  }
  /** The globe's picture from its ground, some rows at a time: a whole one is a long frame. */
  function paint(b, until) {
    const img = b.img ??= b.g.createImageData(S, S), d = img.data;
    const px = b.R * 1000 * 2 / S;
    for (let y = b.y ?? 0; y < S; b.y = ++y) for (let x = 0; x < S; x++) {
      if (!x && !(y & 15) && performance.now() > until) return;
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r2 = u * u + v * v;
      const i = (y * S + x) * 4;
      if (r2 >= 1) continue;
      const w = Math.sqrt(1 - r2), at = y * S + x;
      const hx = (b.h[at + (x < S - 1 && r2 < 0.97 ? 1 : 0)] - b.h[at - (x > 0 && r2 < 0.97 ? 1 : 0)]) / (2 * px) * b.ex * 1000 / 3;
      const hy = (b.h[Math.min(S - 1, y + (r2 < 0.97 ? 1 : 0)) * S + x] - b.h[Math.max(0, y - (r2 < 0.97 ? 1 : 0)) * S + x]) / (2 * px) * b.ex * 1000 / 3;
      const n = [u - hx, v - hy, w], l = Math.hypot(...n);
      const lit = Math.max(0, (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) / l);
      const p = PAL[b.cls[at] & 7];
      const s = 0.07 + 1.12 * lit;
      for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, (b.base[c] * 0.55 + p[c] * 0.45) * s);
      d[i + 3] = Math.round(255 * Math.min(1, (1 - Math.sqrt(r2)) * S / 2));
    }
    b.g.putImageData(img, 0, 0); b.img = null;
    b.ink = b.canvas.version = b.row;
    version++;
  }

  /** The stones of the belt: angle, distance, height over the plane, size, light. */
  const stones = Array.from({length: 1300}, (_, i) => {
    const f = (n) => { const v = Math.sin(i * n) * 9301.13; return v - Math.floor(v); }, wide = (f(91.7) + f(37.3)) / 2;
    return [i * 2.399963 % (Math.PI * 2), (556 + wide * 108) * MS, (f(53.9) - 0.5) * 26 * MS, 0.7 + f(17.1) ** 3 * 2.1, 0.35 + f(71.3) * 0.65];
  });
  /** Half of what lies in a body's plane (dir 1: the near one): circles of distance, the way to the other body's side, the belt. */
  function half(c, n, x, y, k, dir) {
    const [a0, a1] = dir > 0 ? [0, Math.PI] : [Math.PI, Math.PI * 2], s = n ? MS : 1, near = dir > 0 ? 1 : 0.62, list = n ? [[420, 0.10], [720, 0.13]] : [[1250, 0.12], [1412, 0.26], [1750, 0.12], [2050, 0.08]];
    c.lineWidth = 1.4; c.lineCap = 'butt';
    for (const [r, a] of list) { c.strokeStyle = `rgba(140,205,228,${a * near})`; c.beginPath(); c.ellipse(x, y, r * s * k, r * s * k * FLAT, 0, a0, a1); c.stroke(); }
    const [r0, r1] = n ? [420 * s, 720 * s] : [1250, 2050];
    c.strokeStyle = `rgba(140,205,228,${0.085 * near})`; c.beginPath();
    for (let i = 0; i < 24; i++) { const q = YAW + i * Math.PI / 12, u = Math.cos(q), v = Math.sin(q); if ((v >= 0) !== (dir > 0)) continue; c.moveTo(x + u * r0 * k, y + v * r0 * k * FLAT); c.lineTo(x + u * r1 * k, y + v * r1 * k * FLAT); }
    c.stroke();
    if (!n) return;
    // The belt between 560 and 660 km from the moon's middle: a veil and its stones, the near side brighter.
    c.fillStyle = `rgba(176,190,198,${dir > 0 ? 0.13 : 0.075})`; c.beginPath(); c.ellipse(x, y, 660 * s * k, 660 * s * k * FLAT, 0, a0, a1); c.ellipse(x, y, 560 * s * k, 560 * s * k * FLAT, 0, a1, a0, true); c.closePath(); c.fill();
    const big = Math.max(1, Math.min(2.4, 0.62 + k * 2.6));
    for (let g = 0; g < 4; g++) {
      c.fillStyle = `rgba(${g > 2 ? '236,240,242' : '196,206,212'},${(dir > 0 ? [0.34, 0.5, 0.72, 0.95] : [0.2, 0.3, 0.42, 0.6])[g]})`; c.beginPath();
      for (const [q, r, z, size, light] of stones) {
        const v = Math.sin(q); if ((v >= 0) !== (dir > 0) || Math.min(3, Math.floor(light * 4)) !== g) continue;
        const e = size * big * (dir > 0 ? 1 + 0.25 * v : 0.85); const sx = x + Math.cos(q) * r * k, sy = y + (v * r * FLAT - z * TALL) * k;
        if (e < 2.4) c.rect(sx - e / 2, sy - e / 2, e, e); else { c.moveTo(sx + e / 2, sy); c.ellipse(sx, sy, e / 2, e * 0.38, 0, 0, Math.PI * 2); }
      }
      c.fill();
    }
  }

  /** Quantum destinations as map points. */
  const names = {settlement: 'Купол', outpost: 'Рудный-7', city_approach: 'Город Каскад', station: 'Главная станция', belt_station: 'Поясная станция'};
  return {
    flat, GAP, names,
    get version() { return version; },
    get done() { return globes.every((b) => b.ink >= S); },
    step(ms = 2.5) {
      const b = globes.find((x) => x.ink < S);
      if (!b) return false;
      const t0 = performance.now(), v0 = version;
      while (performance.now() - t0 < ms && b.row < S) sampleRow(b);
      if (b.row >= S && b.ink < S) paint(b, t0 + ms);
      return version !== v0;
    },
    /** The body a map point belongs to: {n, x, y, R (km on the map)}. */
    bodyOf: (x) => { const n = x > (NEAR_P + GAP - NEAR_M * MS) / 2 ? 1 : 0; return {n, x: globes[n].at[0], y: 0, R: globes[n].R}; },
    /** Bodies, the ring, the gap. view: {cx, cy, k (units per km), rect, px(x, y, z)}. */
    drawStill(ui, view, t) {
      const c = ui.ctx, {rect, k} = view;
      const gr = c.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
      gr.addColorStop(0, '#071119'); gr.addColorStop(1, '#04090e');
      c.fillStyle = gr; c.fillRect(rect.x, rect.y, rect.w, rect.h);
      // Fixed stars, thin and few: the sky of the map, not data.
      for (let i = 0; i < 90; i++) {
        const a = Math.sin(i * 127.1) * 43758.5453, b = Math.sin(i * 311.7) * 23421.631;
        c.fillStyle = `rgba(200,226,238,${0.10 + 0.22 * Math.abs(Math.sin(i * 7.7))})`;
        c.fillRect(rect.x + (a - Math.floor(a)) * rect.w, rect.y + (b - Math.floor(b)) * rect.h, 2, 2);
      }
      // The empty way between them, drawn short.
      const mid = [view.px(0, 0), view.px(GAP, 0)], [ax, ay] = view.px(NEAR_P + 60, 0), [bx, by] = view.px(GAP - NEAR_M * MS - 30, 0);
      if (Math.hypot(bx - ax, by - ay) > 24) {
        c.strokeStyle = 'rgba(140,205,228,0.34)'; c.lineWidth = 2; c.setLineDash([2, 10]); c.lineCap = 'round';
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
      }
      globes.forEach((b, n) => {
        const [x, y] = mid[n], r = b.R * k, far = (n ? 720 * MS : 2100) * k;
        if (x + far < rect.x || x - far > rect.x + rect.w || y + far < rect.y || y - far > rect.y + rect.h) return;
        half(c, n, x, y, k, -1); // what is behind the globe
        if (b.air) { const h = c.createRadialGradient(x - r * 0.05, y - r * 0.04, r * 0.95, x - r * 0.05, y - r * 0.04, r * 1.12); h.addColorStop(0, 'rgba(110,200,240,0.60)'); h.addColorStop(0.4, 'rgba(90,180,230,0.20)'); h.addColorStop(1, 'rgba(90,180,230,0)'); c.fillStyle = h; c.beginPath(); c.arc(x, y, r * 1.12, 0, Math.PI * 2); c.fill(); }
        if (b.ink) { c.imageSmoothingQuality = 'high'; c.drawImage(b.canvas, x - r, y - r, r * 2, r * 2); } else {
          const q = c.createRadialGradient(x - r * 0.4, y - r * 0.35, r * 0.1, x, y, r);
          q.addColorStop(0, `rgb(${b.base.map((v) => Math.round(v * 0.95)).join()})`); q.addColorStop(1, `rgb(${b.base.map((v) => Math.round(v * 0.16)).join()})`);
          c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        }
        c.strokeStyle = b.air ? 'rgba(140,215,245,0.45)' : 'rgba(190,205,214,0.30)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
        half(c, n, x, y, k, 1); // and what passes in front of it
      });
      void t;
    },
    /** A jump's line between two points of the picture: it rises over the plane. */
    jump(c, a, b, color, dash, t) {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, h = Math.min(190, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.42);
      c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round';
      c.setLineDash(dash ?? []); c.lineDashOffset = -(t ?? 0) * 30;
      c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my - h, b[0], b[1]); c.stroke();
      c.setLineDash([]); c.lineDashOffset = 0;
    },
    /**
     * The lanes between the ports (mvp/lanes.rs) and the boats on them: thin arcs over the plane, the one with raiders
     * broken and amber, and a point for every boat in flight, filled with its load's colour, hollow when it flies empty.
     */
    lanes(c, spots, l, colour) {
      const arc = (a, b) => { const h = Math.min(90, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.22); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - h]; };
      c.lineCap = 'round';
      for (const w of l.lanes) {
        const a = spots[w.a], b = spots[w.b];
        if (!a || !b) continue;
        const m = arc(a, b), bad = w.danger && l.safe_s <= 0;
        c.strokeStyle = bad ? 'rgba(255,187,82,0.5)' : 'rgba(150,215,238,0.26)'; c.lineWidth = bad ? 2 : 1.6; c.setLineDash(bad ? [7, 8] : []);
        c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.stroke();
      }
      c.setLineDash([]);
      for (const v of l.boats) {
        const a = spots[v.at], b = spots[v.goal];
        if (!a || !b || (v.phase !== 'fly' && v.phase !== 'come')) continue;
        const m = arc(a, b), k = 1 - v.left_s / Math.max(1, v.of_s), q = 1 - k, at = [0, 1].map((i) => q * q * a[i] + 2 * q * k * m[i] + k * k * b[i]);
        const full = v.phase === 'fly' && !v.robbed, col = v.robbed ? C.red : full ? colour(v.good) : C.dim;
        c.beginPath(); c.arc(at[0], at[1], full ? 6.5 : 5, 0, Math.PI * 2); c.fillStyle = full ? col : 'rgba(5,14,19,0.9)'; c.fill();
        c.strokeStyle = full ? 'rgba(5,14,19,0.9)' : col; c.lineWidth = 2; c.stroke();
      }
    },
    mark(c, name, x, y, s, col, on) {
      c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fillStyle = 'rgba(5,14,19,0.86)'; c.fill();
      c.strokeStyle = on ? C.cyan : alpha(col, 0.8); c.lineWidth = on ? 3 : 2; c.stroke();
      icon(c, name, x, y, s * 1.35, col, 1.9);
    },
  };
}
