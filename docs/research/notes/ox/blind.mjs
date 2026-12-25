// The hauler without a word, both sides, for the blind trial: node blind.mjs <folder>. a.svg is the present one, b.svg follows the drawing.
import { writeFileSync } from 'node:fs';
const dir = process.argv[2], k = 100, r = (n) => Math.round(n * 10) / 10;
const I = '#1d2329', W = '#fff', D = '#dfe1df', G = '#8d9298', RED = '#d3402c', ORG = '#d98324';
function view(oy, right, neu) {
  const X = (z) => right ? 1090 - (z + 4.7) * k : 110 + (z + 4.7) * k, Y = (y) => oy - y * k, o = [];
  const poly = (p, f = 'none', w = 1.8) => o.push(`<path d="M${p.map(([z, y]) => `${r(X(z))} ${r(Y(y))}`).join('L')}Z" fill="${f}" stroke="${I}" stroke-width="${w}" stroke-linejoin="round"/>`);
  const box = (z0, z1, y0, y1, f = 'none', w = 1.6) => poly([[z0, y0], [z0, y1], [z1, y1], [z1, y0]], f, w), c = (z, y, q, f = 'none', w = 1.8) => o.push(`<circle cx="${r(X(z))}" cy="${r(Y(y))}" r="${q * k}" fill="${f}" stroke="${I}" stroke-width="${w}"/>`);
  const line = (p, w = 2, col = I) => o.push(`<path d="M${p.map(([z, y]) => `${r(X(z))} ${r(Y(y))}`).join('L')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`);
  line([[-5, 0], [5, 0]], 2);
  const L = neu ? 0.2 : 0; // the block is longer by 20 cm: its rear wall moves into the gap before the bed
  poly([[-4.35, 0.75], [-4.35, 0.92], [-2.2, 0.98], [-1.9, 1.08], [3.5, 1.08], [3.62, 0.97], [4.42, 1.0], [4.42, 0.78], [3.5, 0.86], [-1.8, 0.86], [-2.1, 0.76]], D);
  poly([[-4.60, 0.78], [-4.60, 1.05], [-4.50, 1.16], [-4.0, 1.16], [-4.0, 0.86], [-4.3, 0.76]], D); line([[-4.6, 0.86], [-4.74, 0.86], [-4.74, 0.96], [-4.68, 0.96]], 5, ORG); line([[4.42, 0.8], [4.56, 0.8], [4.56, 0.9], [4.5, 0.9]], 5, ORG);
  box(-4.21, -4.05, 0.67, 0.78, ORG);
  poly([[-4.42, 1.30], [-4.42, 1.86], [-4.0, 2.96], [-3.80, 3.12], [-2.02, 3.12], [-2.02, 1.02], [-2.36, 1.02], [-2.5, 1.30], [-3.68, 1.30]], W, 2.6);
  poly([[-4.32, 1.92], [-3.95, 2.88], [-3.72, 2.92], [-3.92, 1.92]], '#cfe0e8'); poly([[-3.80, 1.98], [-3.60, 2.86], [-2.48, 2.86], [-2.48, 1.98]], '#cfe0e8');
  poly([[-3.92, 1.5], [-3.92, 1.92], [-3.68, 2.98], [-2.36, 2.98], [-2.36, 1.2], [-2.55, 1.2], [-2.8, 1.42], [-3.5, 1.45]]); line([[-2.66, 1.7], [-2.48, 1.7]], 6);
  poly([[-4.32, 2.99], [-3.82, 3.14], [-3.82, 3.02], [-4.3, 2.94]], D); line([[-2.35, 3.0], [-2.42, 3.14], [-2.62, 3.42], [-2.95, 3.74]], 4);
  poly([[-1.93, 1.05], [-1.93, 2.34], [-1.81, 2.46], [-0.88 + L, 2.46], [-0.66 + L * 0.3, 2.26], [-0.66 + L * 0.3, 1.05]], W, 2.6); line([[-0.84, 2.46], [-0.84, 2.86]], 11, G);
  if (neu) { // radiators to the sky: thin plates on short legs
    for (const [a, q, y] of [[-3.55, -2.1, 3.2], [-1.86, -0.95, 2.54]]) { box(a, q, y, y + 0.06, '#eef3f6', 2); for (let i = 0; i <= 8; i++) line([[a + (q - a) * i / 8, y + 0.06], [a + (q - a) * i / 8, y + 0.13]], 2); }
    c(-2.2, 1.75, 0.07, W); line([[-2.2, 1.75], [-2.16, 1.79]], 2); }
  const handle = (z, y) => line([[z - 0.09, y], [z + 0.09, y]], 7, ORG);
  const battery = (z) => { box(z - 0.32, z + 0.32, 1.12, 1.76, D, 2); for (const g of [-1, 1]) box(z + g * 0.24 - 0.04, z + g * 0.24 + 0.04, 1.4, 1.58, '#c9ccca'); if (neu) { box(z - 0.29, z + 0.29, 1.45, 1.53, RED); box(z - 0.08, z + 0.08, 1.41, 1.57, RED); } else box(z - 0.08, z + 0.08, 1.45, 1.55, RED); handle(z, 1.24); };
  const wing = (z) => { box(z - 0.32, z + 0.32, 1.12, 1.76, D, 2); for (let i = 0; i < 9; i++) line([[z - 0.27, 1.32 + i * 0.047], [z + 0.27, 1.32 + i * 0.047]], 2); handle(z, 1.2); };
  const drive = (z) => { box(z - 0.32, z + 0.32, 0.68, 1.02, D, 2); line([[z + 0.2, 0.78], [z + 0.2, 0.92]], 7, RED); handle(z - 0.08, 0.76); };
  const bottles = () => { for (const y of [0.72, 0.94]) o.push(`<rect x="${r(Math.min(X(-1.86), X(-0.98)))}" y="${r(Y(y + 0.1))}" width="88" height="20" rx="10" fill="#cfd6d8" stroke="${I}" stroke-width="1.8"/>`); };
  if (!neu) { if (right) { battery(-1.3); bottles(); } else { wing(-1.3); drive(-1.3); } }
  else if (right) { battery(-1.58); wing(-0.98); drive(-1.3); } else bottles();
  poly([[-0.58, 1.33], [-0.58, 1.40], [3.5, 1.40], [3.5, 1.33]], D); box(-0.63, -0.55, 1.4, 2.24, D);
  for (const z of [0.1, 1.45, 2.8]) { box(z - 0.625, z + 0.625, 1.405, 2.655, '#f3ead7', 2); box(z - 0.5, z + 0.5, 1.53, 2.53); }
  for (const [a, q] of [[-0.55, 1.45], [1.48, 3.48]]) { box(a, q, 1.28, 1.62, W, 2); for (const z of [a + 0.35, q - 0.35]) box(z - 0.05, z + 0.05, 1.26, 1.36, G); handle((a + q) / 2, 1.44); }
  box(-0.47, 0.21, 0.81, 1.25, W, 2); handle(-0.13, 1.03);
  if (right === neu) box(3.72, 4.3, 1.0, 1.08, ORG); // the control unit in the deck
  for (const z of [-3.1, 1.0, 2.6]) { c(z, 0.62, 0.62, G, 2.4); c(z, 0.62, 0.45, D); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line([[z + Math.cos(a) * 0.45, 0.62 + Math.sin(a) * 0.45], [z + Math.cos(a + 0.2) * 0.57, 0.62 + Math.sin(a + 0.2) * 0.57]], 1.6); } c(z, 0.62, 0.24, W, 2); c(z, 0.62, 0.05, RED, 1.4); }
  return o.join('\n');
}
for (const [f, neu] of [['a', false], ['b', true]]) writeFileSync(`${dir}/${f}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 980"><rect width="1200" height="980" fill="#f5f4ef"/>${view(450, false, neu)}${view(920, true, neu)}</svg>`);
