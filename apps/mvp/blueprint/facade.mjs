// The hall from outside: the wall round the gate. What it says comes from the
// drawing: the size of the opening, the ship that passes it, and by the lamps
// whether the place is taken.
import * as THREE from 'three';
import {HALL} from './hangar.mjs';
import {spend} from './bkit.mjs';

const W = 68, H = 16.2, HALF = 12.2, TOP = 10.9, Z = HALL.z1 + 1.45, FONT = 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif';
/** СП 18.13330, п. 5.37: ворота шире самой широкой машины на 1,5 м; для корабля берём столько с двух сторон вместе, вниз до целого метра. */
export const FITS = [Math.floor(2 * HALF - 1.5), Math.floor(TOP - 1.5)];

export function buildFacade({world, taken = true, weak = false}) {
  const k = weak ? 32 : 60, c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d'), X = (x) => (x + W / 2) * k, Y = (y) => (H - y) * k;
  const fill = (x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(y1), (x1 - x0) * k, (y1 - y0) * k); }, text = (s, x, y, size, col, align = 'left', weight = 700) => { g.font = `${weight} ${size * k}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, X(x), Y(y)); };
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, c.width, c.height);
  // Panels three metres wide, each a shade of its own; a darker foot, a band of the works' colour under the roof.
  for (let i = 0; i < W / 3; i++) for (let j = 0; j < 4; j++) { const v = 96 + Math.round(9 * Math.sin(i * 12.9 + j * 7.3)); fill(-34 + i * 3 + 0.03, j * 4.05 + 0.03, -34 + i * 3 + 2.97, j * 4.05 + 4.02, `rgb(${v},${v + 1},${v + 4})`); }
  fill(-34, 0, 34, 1.1, '#26282c'); fill(-34, 15.1, 34, 15.5, '#8a3a12');
  // The edge of the opening: stripes, for a ship passes here with a metre to spare.
  const stripes = (x0, y0, x1, y1) => { g.save(); g.beginPath(); g.rect(X(x0), Y(y1), (x1 - x0) * k, (y1 - y0) * k); g.clip(); g.fillStyle = '#d99a10'; g.fillRect(X(x0), Y(y1), (x1 - x0) * k, (y1 - y0) * k); g.fillStyle = '#15161a'; const d = 1.1 * k, n = Math.ceil((x1 - x0 + y1 - y0) * k / d); for (let i = -1; i <= n; i += 1) { const a = X(x0) + i * d * 2 - (y1 - y0) * k; g.beginPath(); g.moveTo(a, Y(y0)); g.lineTo(a + d, Y(y0)); g.lineTo(a + d + (y1 - y0) * k, Y(y1)); g.lineTo(a + (y1 - y0) * k, Y(y1)); g.fill(); } g.restore(); };
  stripes(-HALF - 0.7, 0, -HALF, TOP + 0.7); stripes(HALF, 0, HALF + 0.7, TOP + 0.7); stripes(-HALF, TOP, HALF, TOP + 0.7);
  // The middle of the way in, for the pilot.
  g.fillStyle = '#e8e6df'; g.beginPath(); g.moveTo(X(-1.1), Y(14.2)); g.lineTo(X(1.1), Y(14.2)); g.lineTo(X(0), Y(12.2)); g.fill();
  text('А1', -18.4, 7.6, 7, '#e8e6df', 'center'); text('ВОРОТА', 14.6, 9.2, 0.85, '#aeb4ba', 'left', 600); text(`${String(2 * HALF).replace('.', ',')} × ${String(TOP).replace('.', ',')} м`, 14.6, 7.9, 1.5, '#e8e6df'); text('КОРАБЛЬ НЕ БОЛЬШЕ', 14.6, 5.9, 0.85, '#aeb4ba', 'left', 600); text(`${FITS[0]} × ${FITS[1]} м`, 14.6, 4.6, 1.5, '#e0a020');
  // The light of the wall's own lamps is painted too.
  const e = document.createElement('canvas'); e.width = c.width >> 1; e.height = c.height >> 1; const q = e.getContext('2d'), LAMPS = [-31, -25, -19, -14.4, 14.4, 19, 25, 31]; q.drawImage(c, 0, 0, e.width, e.height); q.globalCompositeOperation = 'multiply';
  const m = document.createElement('canvas'); m.width = e.width >> 2; m.height = e.height >> 2; const h = m.getContext('2d'), kk = k / 8; h.fillStyle = '#0a0908'; h.fillRect(0, 0, m.width, m.height); h.globalCompositeOperation = 'lighter';
  for (const x of LAMPS) { h.save(); h.translate((x + W / 2) * kk, (H - 14.6) * kk); h.scale(1, 2.6); const r = h.createRadialGradient(0, 0, 0, 0, 0, 4.4 * kk); r.addColorStop(0, 'rgba(255,222,180,1)'); r.addColorStop(0.5, 'rgba(255,200,145,.5)'); r.addColorStop(1, 'rgba(255,180,120,0)'); h.fillStyle = r; h.fillRect(-6 * kk, 0, 12 * kk, 6 * kk); h.restore(); } q.drawImage(m, 0, 0, e.width, e.height);
  const tex = (n) => { const t = spend(new THREE.CanvasTexture(n)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const P = [], uv = [], quad = (x0, y0, x1, y1) => { for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) { P.push(x, y, Z); uv.push((x + W / 2) / W, y / H); } }; quad(-34, 0, -HALF, H); quad(HALF, 0, 34, H); quad(-HALF, TOP, HALF, H);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const root = new THREE.Group(); root.name = 'facade'; const wall = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({map: tex(c), emissiveMap: tex(e), emissive: 0xffffff, emissiveIntensity: 2.4, roughness: 0.8, metalness: 0.1})); root.add(wall);
  // Posts and the visor stand out of the wall, the lamps hang on it; two bars say if the place is free.
  const steel = new THREE.MeshStandardMaterial({color: 0x3a3c40, roughness: 0.7, metalness: 0.2}), box = (x0, y0, z0, x1, y1, z1, mat) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); root.add(b); return b; };
  for (const s of [-1, 1]) for (const x of [13.6, 23.8, 33.4]) box(s * x - 0.35, 0, Z - 0.1, s * x + 0.35, H + 0.6, Z + 0.55, steel);
  box(-34, H - 0.1, Z - 0.6, 34, H + 0.5, Z + 0.9, steel); for (const s of [-1, 1]) box(s > 0 ? HALF : -HALF - 0.25, 0, HALL.z1, s > 0 ? HALF + 0.25 : -HALF, TOP, Z, steel); box(-HALF, TOP, HALL.z1, HALF, TOP + 0.25, Z, steel);
  const glow = (r, g_, b) => new THREE.MeshBasicMaterial({color: new THREE.Color(r, g_, b), fog: false}), warm = glow(5, 3.6, 2.3), sign = taken ? glow(6, 0.35, 0.12) : glow(0.3, 5, 1.6);
  for (const x of LAMPS) box(x - 0.7, 14.7, Z + 0.1, x + 0.7, 14.85, Z + 0.45, warm); for (const s of [-1, 1]) box(s * 12.95 - 0.12, 1.4, Z + 0.02, s * 12.95 + 0.12, 9.6, Z + 0.16, sign);
  world.add(root); return root;
}
