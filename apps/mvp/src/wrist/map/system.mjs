// The star map: the planet and the moon side by side, each with everything
// round it. It is a scheme: the moon's group is drawn MS times larger than
// the planet's, the empty 60 000 km between them short; the numbers beside
// the names are the true ones. Seen from the south (+z): right is the way from the planet to the
// moon (+y), down is +x, so the ring round the moon is a circle and the
// settlement is on the side we see. The globes are painted from the core's
// own ground, lit by the same sun.
import {C, icon, alpha} from '../style.mjs';
import {R_P, R_M, MOON_C} from '../../game/frames.mjs';

/** Kilometres on the map between the two middles (the truth is 60 000). */
export const GAP = 3420;
const NEAR_P = 1750, NEAR_M = 760;
/** How much larger the moon and what circles it are drawn than the planet's side. */
export const MS = 1.75;
const SUN = (() => { const v = [0.55, 0.42, 0.72], l = Math.hypot(...v); return v.map((x) => x / l); })();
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

export function createSystemMap({core}) {
  const S = 420; // pixels of a globe's picture
  const globes = [{body: 0, R: R_P / 1000, at: [0, 0], ex: 0.016, base: [70, 104, 122], air: true}, {body: 1, R: R_M / 1000 * MS, at: [GAP, 0], ex: 0.03 * MS, base: [132, 138, 142], air: false}]
    .map((b) => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = S; return {...b, canvas, g: canvas.getContext('2d'), row: 0, h: new Float32Array(S * S), cls: new Uint8Array(S * S), ink: 0}; });
  const dirs = new Float64Array(3 * S);
  let version = 0;

  function sampleRow(b) {
    const y = b.row, v = (y + 0.5) / S * 2 - 1;
    let n = 0;
    const at = [];
    for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S * 2 - 1, r2 = u * u + v * v;
      if (r2 >= 1) continue;
      // Screen right = +y, down = +x, to the reader = +z.
      dirs[n * 3] = v; dirs[n * 3 + 1] = u; dirs[n * 3 + 2] = Math.sqrt(1 - r2);
      at.push(i); n++;
    }
    if (n) {
      const res = core.terrain(b.body, dirs.subarray(0, n * 3));
      at.forEach((i, j) => { b.h[y * S + i] = res[j * 2]; b.cls[y * S + i] = res[j * 2 + 1]; });
    }
    b.row++;
  }
  function paint(b) {
    const img = b.g.createImageData(S, S), d = img.data;
    const px = b.R * 1000 * 2 / S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r2 = u * u + v * v;
      const i = (y * S + x) * 4;
      if (r2 >= 1) continue;
      const w = Math.sqrt(1 - r2), at = y * S + x;
      const hx = (b.h[at + (x < S - 1 && r2 < 0.97 ? 1 : 0)] - b.h[at - (x > 0 && r2 < 0.97 ? 1 : 0)]) / (2 * px) * b.ex * 1000 / 3;
      const hy = (b.h[Math.min(S - 1, y + (r2 < 0.97 ? 1 : 0)) * S + x] - b.h[Math.max(0, y - (r2 < 0.97 ? 1 : 0)) * S + x]) / (2 * px) * b.ex * 1000 / 3;
      const n = [u - hx, v - hy, w], l = Math.hypot(...n);
      const lit = Math.max(0, (n[1] * SUN[0] + n[0] * SUN[1] + n[2] * SUN[2]) / l); // sun: x is down, y is right
      const p = PAL[b.cls[at] & 7];
      const s = 0.12 + 0.98 * lit;
      for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, (b.base[c] * 0.55 + p[c] * 0.45) * s);
      d[i + 3] = Math.round(255 * Math.min(1, (1 - Math.sqrt(r2)) * S / 2));
    }
    b.g.putImageData(img, 0, 0);
    b.ink = b.row;
    version++;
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
      if (b.row >= S && b.ink < S) paint(b);
      return version !== v0;
    },
    /** Bodies, the ring, the gap. view: {cx, cy, k (units per km), rect, px(x, y)}. */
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
      const [px, py] = view.px(0, 0), [mx, my] = view.px(GAP, 0);
      // Rings of distance round each body, every 500 km from its middle.
      c.lineWidth = 1.2;
      for (const [x, y, list] of [[px, py, [1500]], [mx, my, [600 * MS]]]) for (const r of list) { c.strokeStyle = 'rgba(140,205,228,0.16)'; c.setLineDash([3, 9]); c.beginPath(); c.arc(x, y, r * k, 0, Math.PI * 2); c.stroke(); c.setLineDash([]); }
      // The belt: a band of grains between 560 and 660 km from the moon's middle.
      c.strokeStyle = 'rgba(196,205,210,0.10)'; c.lineWidth = 100 * MS * k; c.beginPath(); c.arc(mx, my, 610 * MS * k, 0, Math.PI * 2); c.stroke();
      c.fillStyle = 'rgba(205,214,220,0.5)';
      for (let i = 0; i < 640; i++) {
        const a = i * 2.399963, q = Math.sin(i * 91.7) * 9301.13, r = (562 + (q - Math.floor(q)) * 96) * MS, s = (1 + (i % 3) * 0.7) * Math.min(2.2, 0.8 + k * 1.4);
        c.fillRect(mx + Math.cos(a) * r * k, my + Math.sin(a) * r * k, s, s);
      }
      // The empty way between them, drawn short.
      const [ax, ay] = view.px(NEAR_P + 60, 0), [bx, by] = view.px(GAP - NEAR_M * MS - 30, 0);
      if (bx - ax > 30) {
        c.strokeStyle = 'rgba(140,205,228,0.30)'; c.lineWidth = 2; c.setLineDash([2, 10]); c.lineCap = 'round';
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
      }
      for (const b of globes) {
        const [x, y] = view.px(b.at[0], b.at[1]), r = b.R * k;
        if (x + r < rect.x || x - r > rect.x + rect.w) continue;
        if (b.air) { const h = c.createRadialGradient(x, y, r * 0.96, x, y, r * 1.10); h.addColorStop(0, 'rgba(110,200,240,0.55)'); h.addColorStop(0.4, 'rgba(90,180,230,0.18)'); h.addColorStop(1, 'rgba(90,180,230,0)'); c.fillStyle = h; c.beginPath(); c.arc(x, y, r * 1.10, 0, Math.PI * 2); c.fill(); }
        if (b.ink) { c.imageSmoothingQuality = 'high'; c.drawImage(b.canvas, x - r, y - r, r * 2, r * 2); } else {
          const q = c.createRadialGradient(x + r * 0.3, y + r * 0.35, r * 0.1, x, y, r);
          q.addColorStop(0, `rgb(${b.base.map((v) => Math.round(v * 0.85)).join()})`); q.addColorStop(1, `rgb(${b.base.map((v) => Math.round(v * 0.25)).join()})`);
          c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
        }
        c.strokeStyle = b.air ? 'rgba(140,215,245,0.55)' : 'rgba(190,205,214,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      }
      void t;
    },
    /** A jump's line between two map points, bent a little. */
    jump(c, a, b, color, dash, t) {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const h = Math.min(90, L * 0.16);
      c.strokeStyle = color; c.lineWidth = 3; c.lineCap = 'round';
      c.setLineDash(dash ?? []); c.lineDashOffset = -(t ?? 0) * 30;
      c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx + dy / L * h, my - dx / L * h, b[0], b[1]); c.stroke();
      c.setLineDash([]); c.lineDashOffset = 0;
    },
    mark(c, name, x, y, s, col, on) {
      c.beginPath(); c.arc(x, y, s, 0, Math.PI * 2); c.fillStyle = 'rgba(5,14,19,0.86)'; c.fill();
      c.strokeStyle = on ? C.cyan : alpha(col, 0.8); c.lineWidth = on ? 3 : 2; c.stroke();
      icon(c, name, x, y, s * 1.35, col, 1.9);
    },
  };
}
