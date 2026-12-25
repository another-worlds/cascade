// Where things stand on the platform, km (y from the bow, x to starboard, h up). One shape for the dispatcher page and for the 3D model.
// No imports, so the page takes the file as it is. `node shape.mjs OUT.json` writes it for Blender.
export function shape() {
  const rnd = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const R = rnd(7), houses = [], parks = [], S = {};
  // the streets of the podium come from the bridges, the ring line and the lifts; the blocks are cut between them, taller to the ring
  const CY = [11.74, 12.35, 13.2, 13.7, 14.4, 15.25, 16.12], CX = [-1.27, -.86, -.44, 0, .4, .84, 1.27];
  const cut = (a, b, c, d, g) => {
    const h = b - a, w = d - c, k = Math.exp(-((((a + b) / 2 - 13.7) / 1.2) ** 2)), lim = .1 + .07 * R();
    if (Math.max(h, w) < lim || g > 6) { if (R() < .07) parks.push([a, c, h, w]); else houses.push([a + .007, c + .007, h - .014, w - .014, .05 + R() * .12 + k * (.16 + R() * .36)]); return; }
    const f = .36 + R() * .28, s = g < 1 ? .016 : g < 3 ? .009 : .004;
    if (h > w) { const e = a + h * f; cut(a, e - s, c, d, g + 1); cut(e + s, b, c, d, g + 1); } else { const e = c + w * f; cut(a, b, c, e - s, g + 1); cut(a, b, e + s, d, g + 1); }
  };
  for (let i = 0; i < CY.length - 1; i++) for (let k = 0; k < CX.length - 1; k++) {
    if ((i === 0 && k === 4) || (i === 1 && k === 1)) continue;          // the square of the lifts and the yard of the eight shafts
    cut(CY[i] + .02, CY[i + 1] - .02, CX[k] + (CX[k] === 0 ? .03 : .017), CX[k + 1] - (CX[k + 1] === 0 ? .03 : .017), 0);
  }
  for (let k = 0; k < 5; k++) houses.push([16.17, -1.2 + k * .5, .2, .4, .09]);          // stores by the freight gates
  S.podium = {y: [11.5, 16.5], x: 1.3, h: .25}; S.streets = {along: CX, across: CY}; S.houses = houses; S.parks = parks;
  S.lifts = Array.from({length: 12}, (_, i) => [11.5, .4 + i * .038]); S.shafts = Array.from({length: 8}, (_, i) => [12.5 + Math.floor(i / 2) * .18, -.72 + (i % 2) * .15]);
  S.bridges = [[12.35, 12.5, .34, .10], [13.2, 13.2, .47, .13], [14.45, 14.3, .39, .09], [15.25, 15.25, .56, .12], [16.2, 16.35, .31, .08]];          // y on the podium, y on the wall, height of the roof, width
  S.farmLifts = [12.9, 14.4, 15.6]; S.gates = [-.95, -.6, -.25];
  // houses of the town on the wall, five rows, broken by lanes
  S.wall = []; for (let i = 0; i < 5; i++) for (let y = 10.7; y < 17.3;) { const l = .05 + R() * .15; if (R() > .1) S.wall.push([y, i, l, R()]); y += l + .012 + (R() < .12 ? .06 : 0); }
  S.villas = Array.from({length: 100}, (_, i) => [5.15 + (i % 34) * .158 + R() * .05, Math.floor(i / 34), .07 + R() * .06, R()]);
  // the roof of the lower town: wells stand on the grid of the platform (tiles of 660 m), the glass floor takes three tiles
  S.wells = [[3.13, .99, .2], [3.79, -.99, .26], [3.13, -.33, .15], [5.11, 1.32, .16], [6.43, -.33, .18], [7.09, .99, .27], [7.09, -.99, .2], [3.79, .33, .22]]; S.glass = [5.11, 0, .8, .27];
  S.balls = [[29.1, -.9, .09], [29.5, .7, .06], [29.9, -.2, .11], [30.1, 1.1, .05], [30.6, -1.2, .07], [30.8, .4, .1], [31.2, -.5, .05], [31.5, 1.0, .08], [31.9, -1.1, .1], [31.9, .1, .06], [29.3, 1.4, .05], [30.3, -.7, .05]];
  S.hulls = [[34.2, .2], [38.4, .6], [43.2, 1]]; S.parts = [35.5, 40.4, 44.6]; S.wellsOfPower = [[54.6, .7], [54.6, -.7], [56.2, 0], [57.8, .7], [57.8, -.7]];
  // the floor between the bazaar and the piers: every place of a shuttle has its own road for carts, all meet in one cross road; the last one is the lane of the stretcher. [y0, y1, x0, x1, half width]
  S.roads = [[9.62, 9.62, -1.19, 1.19, .0225], ...[.95, .35, -.35, -.95].flatMap((p) => [-1, 1].map((e) => [9.64, 11.32, p + e * .17, p + e * .17, .01])), ...[-.13, .13].map((x) => [8.93, 9.6, x, x, .0125]), ...[-1.205, 1.205].map((x) => [7.95, 11.4, x, x, .02]), [9.668, 9.668, -1.205, 1.205, .024]];
  S.yards = [['склад пирсов', 9.24, .72, .1, .42], ['спасатели', 9.24, -.98, .08, .23], ['стоянка тележек', 9.24, -.5, .11, .29], ['весы', 8.86, 0, .07, .2]];
  return S;
}
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('shape.mjs') && process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], JSON.stringify(shape(), (k, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v));
