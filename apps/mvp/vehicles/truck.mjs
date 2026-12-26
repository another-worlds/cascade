// «Вол»: the hauler. A tall cab with a heavy forehead and a pair of masts like
// horns, a block with the motor and the cooler behind it, a spine on six
// wheels, and either a flat bed with six numbered cells or a clean tank for
// water. Numbers: data/mvp-region.json, vehicles.truck. The machines that are
// mended by hand lie in bays of the body (places: data/mvp-nodes.json): the
// battery and the cooler in the block behind the cab, the drive block under
// the cooler, the control unit in the deck at the tail, the steering drive in
// the channel of the bumper, a drive in the dish of each wheel.
import {onPlane} from './solid.mjs';
import {SIGNS, wheel, suspension, fender, seat, yoke, pedals, lever, lampRound, lampBar, rail, bolts, handle, statusLamp, towHook, numberPlate, ribbon, bent, torn, charm, seam, screws, tread, rounded, rrect, ngon, mad, norm} from './parts.mjs';
import {crew} from './crew.mjs';
import {both, chain, clipY, offsetPoly, sidestop, strips, screenBox} from './shapes.mjs';

export const EYE = [-0.6, 2.42, -3.0];
const WHEELS = [[-1.18, -3.1], [1.18, -3.1], [-1.18, 1.0], [1.18, 1.0], [-1.18, 2.6], [1.18, 2.6]];
const R = 0.62, WW = 0.4;
/** The bed: its top, its ends, half its width; the cells. */
const BED = {y: 1.40, z0: -0.58, z1: 3.5, w: 1.34};
/** The truck's end: the beam with the lamps. */
const END = 4.42;
/** The front wheels' wells: their middle (z, y), radius, how far in they reach. */
const WELL = {z: -3.1, y: 0.72, r: 0.74, x: 0.86};
const CELLS = [[-0.68, 0.1], [0.68, 0.1], [-0.68, 1.45], [0.68, 1.45], [-0.68, 2.8], [0.68, 2.8]];

export function truck(s, variant = 'cargo') {
  s.node('body', 'root', [0, 1.0, 0]);
  s.meta.eye = EYE;
  WHEELS.forEach(([x, z], i) => {
    wheel(s, i, {x, z, r: R, w: WW, style: 'tweel'});
    suspension(s, i, {x, z, r: R, w: WW, inx: 0.42, low: 0.17, high: 0.16, spread: 0.26, tube: 0.034, top: [0.62, z < 0 ? 1.22 : 1.12, z < 0 ? 0.1 : 0], air: true});
  });
  s.at('body', () => {
    frame(s);
    cab(s);
    block(s);
    if (variant === 'water') tank(s); else bed(s);
    tail(s);
    inside(s);
    torn(s, 'battery', [1.02, 1.42, -1.0], [1, 0, 0], 0.34);
    torn(s, 'cooler', [-1.02, 1.50, -1.72], [-1, 0, 0], 0.34);
    torn(s, 'motor', [-1.0, 0.92, -1.20], [-1, 0, 0], 0.3);
    torn(s, 'computer', [-0.62, 1.06, 4.40], [0, 0, 1], 0.24);
  });
  meta(s, variant);
}

/** The spine: two rails, cross members, mudguards over the six wheels. */
function frame(s) {
  for (const g of [-1, 1]) {
    s.prism('dark', [[-4.35, 0.72], [-4.35, 0.92], [-2.2, 0.98], [-1.9, 1.08], [3.5, 1.08], [3.62, 0.97], [4.24, 0.97], [4.24, 0.84], [3.5, 0.88], [-1.8, 0.86], [-2.1, 0.76]], g * 0.33, g * 0.42, {b: 0.012});
    s.small(() => { for (let k = 0; k < 7; k++) s.nut('black', [g * 0.421, 0.98, -1.4 + k * 0.72], [g, 0, 0], 0.03, 0.004); });
  }
  for (const z of [-3.6, -2.6, -1.2, 0.2, 1.8, 3.2, 3.9]) s.box('dark', [0, z < -2 ? 0.84 : z > 3.5 ? 0.9 : 0.97, z], [0.68, 0.12, 0.12], 0);
  s.small(() => {
    // Pipes and cables along the spine.
    s.tube('hose', [[0.2, 1.0, -1.2], [0.2, 1.0, 3.6]], 0.024, {seg: 6, caps: false});
    s.tube('cable', [[-0.2, 1.0, -1.2], [-0.2, 1.0, 3.6]], 0.014, {seg: 5, caps: false});
    // Lockers under the bed, before the rear wheels.
    s.sides((g) => {
      s.box('paint', [1.10, 1.03, -0.13], [0.40, 0.44, 0.68], 0.02);
      s.box('accent', [1.3025, 1.16, -0.13], [0.005, 0.03, 0.5], 0);
      handle(s, [1.30, 1.03, -0.13], [1, 0, 0], {w: 0.16});
      if (g > 0) s.sign(SIGNS.warn, [1.3005, 1.0, 0.1], [1, 0, 0], [0, 1, 0], 0.09, 'inkDark');
    });
  });
  // Mudguards: one over the front wheel (with the step), a long one over the two rear ones.
  s.sides(() => {
    const over = (z0, z1, a0, a1) => {
      const Rg = R + 0.12, out = [], inn = [], n = s.fine ? 5 : 3;
      const at = (z, a, q) => [z - Math.cos(a) * q, R + Math.sin(a) * q];
      for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI / 2 - a0) * i / n; out.push(at(z0, a, Rg + 0.03)); inn.push(at(z0, a, Rg)); }
      for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (a1 - Math.PI / 2) * i / n; out.push(at(z1, a, Rg + 0.03)); inn.push(at(z1, a, Rg)); }
      s.prism('paint2', [...out, ...inn.reverse()], 1.30, 1.42, {b: 0.012, smooth: 35});
      s.mid(() => { if (s.fine) s.prism('dark', [...out.map(([a, b]) => [a, b - 0.004]), ...inn.map(([a, b]) => [a, b + 0.012])], 0.95, 1.30, {b: 0, smooth: 35}); });
    };
    over(1.0, 2.6, 0.35, Math.PI - 0.5);
    // A lip over the front wheel's well.
    s.mid(() => {
      const n = s.fine ? 9 : 4, at = (i, q) => { const a = 0.36 + (Math.PI - 0.80) * i / n; return [WELL.z - Math.cos(a) * q, WELL.y + Math.sin(a) * q]; };
      const out = [], inn = [];
      for (let i = 0; i <= n; i++) { out.push(at(i, WELL.r + 0.035)); inn.push(at(i, WELL.r)); }
      s.prism('paint2', [...out, ...inn.reverse()], 1.27, 1.42, {b: 0.011, smooth: 35});
    });
  });
}

const CAB = {belt: 1.92, roof: 3.12, low: 1.02, W: 1.30, w: 1.14, zf: -4.42, zr: -2.02};
/** The cab: a shell with a deep visor over the glass, doors behind the wheels' arch. */
function cab(s) {
  const {belt, roof, low, W, w, zf, zr} = CAB;
  const sx = (y) => (y <= belt ? W : W - (y - belt) * (W - w) / (roof - belt));
  const m = (p) => [-p[0], p[1], p[2]];
  // The glass leans back a little; its corners are cut.
  const A0 = [1.10, belt - 0.06, zf], A1 = [0.97, roof - 0.16, zf + 0.42], B0 = [W, belt - 0.06, zf + 0.30];
  const B1 = onPlane(A0, B0, A1, [sx(roof - 0.16), roof - 0.16, 0]);
  const V0 = [0.95, roof, zf + 0.62], V1 = [sx(roof), roof, B1[2] + 0.18]; // the roof's front edge behind the visor
  const C0 = [W, belt - 0.06, zr], C1 = [sx(roof), roof, zr + 0.06], C1b = [sx(roof - 0.16), roof - 0.16, zr + 0.05];
  const yN = 1.30; // the nose's underside in front
  const N0 = [1.06, yN, zf - 0.02], N1 = [W, yN, zf + 0.34];
  // The front wheel's well in side view, from its front to its back.
  const wn = s.fine ? 7 : 3, wa = Math.asin((yN - WELL.y) / WELL.r);
  const well = Array.from({length: wn + 1}, (_, i) => { const a = Math.PI - wa - (Math.PI - 2 * wa) * i / wn; return [WELL.z + Math.cos(a) * WELL.r, i === 0 || i === wn ? yN : WELL.y + Math.sin(a) * WELL.r]; });
  // The door in side view: its lower edge goes round the well.
  const zA = (y) => B0[2] + (B1[2] - B0[2]) * (y - B0[1]) / (B1[1] - B0[1]);
  const top = roof - 0.2, zd0 = -3.92, zd1 = -2.36;
  const dr = WELL.r + 0.065, da = Math.asin((1.18 - WELL.y) / dr);
  const under = Array.from({length: 7}, (_, i) => { const a = da + (Math.PI / 2 - da) * i / 6; return [WELL.z + Math.cos(a) * dr, WELL.y + Math.sin(a) * dr]; });
  const door = rounded([[zd0, WELL.y + dr], [zd0, belt], [zA(top) + 0.09, top], [zd1, top], [zd1, 1.18], ...under], [0.05, 0, 0.06, 0.06, 0.04, ...under.map(() => 0)], 3);
  const P = (g) => ([z, y]) => [g * sx(y), y, z];
  const wind = offsetPoly([m(A0), A0, A1, m(A1)], [0.045, 0.03, 0.05, 0.03]);
  const corner = offsetPoly([A0, B0, B1, A1], [0.045, 0.045, 0.05, 0.03]);
  const hi = chain(door, belt - 0.06, true), lo = chain(door, belt - 0.06, false);
  const cut = s.detail < 2 ? well : [], X = (x, [z, y]) => [x, y, z];
  const upR = [B0, ...hi.map(P(1)), C0, C1b, B1];
  const loR = [N1, ...cut.map((p) => X(W, p)), ...[[-2.36, yN], [-2.36, low]].map(P(1)), [W, low, zr], C0, ...lo.slice().reverse().map(P(1)), B0];
  const faces = [
    {p: [m(A0), A0, A1, m(A1)], mat: 'paint2', holes: [wind], out: [0, 0.3, -1]},
    ...both({p: [A0, B0, B1, A1], mat: 'paint2', holes: [corner], out: [1, 0.2, -1]}),
    // The brow between the glass and the roof.
    {p: [m(A1), A1, V0, m(V0)], mat: 'paint', out: [0, 1, -1]}, ...both({p: [A1, B1, V1, V0], mat: 'paint', out: [0.6, 1, -1]}),
    ...both({p: [B1, C1b, C1, V1], mat: 'paint', out: [1, 0.1, 0]}),
    ...both({p: upR, mat: 'paint2', out: [1, 0, 0]}), ...both({p: loR, mat: 'paint', out: [1, 0, 0]}),
    {p: [m(V0), V0, V1, C1, m(C1), m(V1)], mat: 'paint', out: [0, 1, 0]},
    {p: [[W, low, zr], [-W, low, zr], m(C0), C0], mat: 'paint', out: [0, 0, 1]}, {p: [C0, m(C0), m(C1b), C1b], mat: 'paint2', out: [0, 0, 1]}, {p: [C1b, m(C1b), m(C1), C1], mat: 'paint', out: [0, 0, 1]},
    // The heavy forehead under the glass.
    {p: [m(N0), N0, A0, m(A0)], mat: 'paint', out: [0, 0, -1]}, ...both({p: [N0, N1, B0, A0], mat: 'paint', out: [1, 0, -1]}),
    {p: ((h) => [...h.map(m).reverse(), ...h])([N0, N1, ...(cut.length ? [X(W, cut[0]), X(WELL.x, cut[0]), X(WELL.x, cut.at(-1)), X(W, cut.at(-1))] : []), [W, yN, -2.36]]), mat: 'dark', out: [0, -1, 0], inner: 'floor'},
    ...cut.slice(1).flatMap((q, i) => both({p: [X(W, cut[i]), X(W, q), X(WELL.x, q), X(WELL.x, cut[i])], mat: 'dark', out: [0, WELL.y - (q[1] + cut[i][1]) / 2, WELL.z - (q[0] + cut[i][0]) / 2], inner: 'floor'})),
    ...(cut.length ? both({p: cut.map((q) => X(WELL.x, q)), mat: 'dark', out: [1, 0, 0], inner: 'floor'}) : []),
    {p: [[-W, yN, -2.36], [W, yN, -2.36], [W, low, -2.36], [-W, low, -2.36]], mat: 'dark', out: [0, 0, -1]},
    {p: [[-W, low, -2.36], [W, low, -2.36], [W, low, zr], [-W, low, zr]], mat: 'dark', out: [0, -1, 0]},
  ];
  s.hull(faces, {b: 0.02, t: 0.055, smooth: 6, inner: 'lining'});
  s.pane(wind, {out: [0, 0.3, -1], frit: 0.026});
  for (const g of [-1, 1]) s.pane(corner.map((p) => [g * p[0], p[1], p[2]]), {out: [g, 0.2, -1], frit: 0.026});
  // Doors, hinged in front.
  for (const g of [-1, 1]) {
    sidestop(s, g, door, {y: belt - 0.06, x: W, k: (W - sx(top)) / (top - belt + 0.06), t: 0.055});
    const name = g < 0 ? 'door_l' : 'door_r';
    s.node(name, 'body', [g * (W - 0.02), 1.9, zd0]);
    (s.meta.doors ??= {})[name] = {node: name, axis: [0, 1, 0], deg: g * 68};
    const leaf = offsetPoly(door, 0.007);
    const hiP = clipY(leaf, belt - 0.06, true), loP = clipY(leaf, belt - 0.06, false);
    const win = rounded([[zd0 + 0.07, belt], [zA(top - 0.06) + 0.165, top - 0.06], [zd1 - 0.07, top - 0.06], [zd1 - 0.07, belt]], [0.04, 0.06, 0.06, 0.04], 3);
    s.at(name, () => {
      s.hull([{p: hiP.map(P(g)), mat: 'paint2', out: [g, 0, 0], holes: [win.map(P(g))]}, {p: loP.map(P(g)), mat: 'paint', out: [g, 0, 0]}], {b: 0.012, t: 0.05, smooth: 5, inner: 'lining', bb: 0.006});
      s.pane(win.map(P(g)), {out: [g, 0.1, 0], frit: 0.02});
      s.small(() => {
        s.panel('paint', rounded([[-3.80, 1.585], [-3.80, 1.71], [-2.44, 1.71], [-2.44, 1.585]], 0.03, 2).map(([z, y]) => [g * (W + 0.001), y, z]), {out: [g, 0, 0], t: 0.014, lift: 0.012, b: 0.007, back: false});
        s.box('accent', [g * (W + 0.0135), 1.648, -3.12], [0.004, 0.035, 1.28], 0.001);
        handle(s, [g * (W + 0.001), 1.785, -2.52], [g, 0, 0], {w: 0.2});
        s.sign(SIGNS.vol, [g * (W + 0.0005), 1.783, -3.56], [g, 0, 0], [0, 1, 0], 0.115, 'inkDark');
        // The lower rear corner: a kick plate.
        s.sign(SIGNS.hazard, [g * (W + 0.0005), 1.25, -2.415], [g, 0, 0], [0, 1, 0], 0.05, 'inkDark', 0.35);
        s.into('int', () => {
          s.box('dash', [g * (W - 0.085), 1.84, -3.0], [0.07, 0.06, 0.62], 0.02);
          s.box('dash', [g * (W - 0.065), 1.68, -3.0], [0.035, 0.22, 0.8], 0.014);
          rail(s, 'inmetal', [g * (W - 0.06), 1.93, -2.9], [g * (W - 0.06), 1.93, -2.6], [-g * 0.05, 0, 0], {r: 0.011});
          s.box('inaccent', [g * (W - 0.123), 1.872, -2.76], [0.022, 0.012, 0.07], 0.003);
          s.sign(SIGNS.pane, [g * (sx(1.995) - 0.0125), 1.995, -2.60], norm([-g * (roof - belt), belt - roof + 1.04, 0]), [0, 1, 0], 0.06, 'inink');
          s.sign(SIGNS.helmet, [g * (W - 0.0827), 1.725, -2.96], [-g, 0, 0], [0, 1, 0], 0.036, 'inink'); s.sign(SIGNS.iHelmet, [g * (W - 0.0827), 1.725, -2.96 - g * 0.185], [-g, 0, 0], [0, 1, 0], 0.054, 'inaccent');
        });
      });
    });
  }
  // The driver's side of the cabin: a rail on the post, a drawing from home on the door.
  s.into('int', () => s.small(() => {
    for (const g of [-1, 1]) rail(s, 'grip', [g * (sx(2.10) - 0.05), 2.10, zA(2.10) + 0.06], [g * (sx(2.52) - 0.05), 2.52, zA(2.52) + 0.06], [-g * 0.055, 0, 0.012], {r: 0.013});
    s.at('door_l', () => { const c = [-(W - 0.0545), 1.765, -3.735], n = [1, 0, 0], up = norm([0, 1, -0.05]); s.sign(SIGNS.solid, c, n, up, 0.175, 'inink', 290 / 220); s.sign(SIGNS.draw1, c, n, up, 0.175, 'inkDark'); s.sign(SIGNS.draw2, c, n, up, 0.175, 'inaccent'); });
  }));
  // Cameras instead of mirrors: flat pods on arms by the front posts.
  s.mid(() => s.sides(() => {
    const y = 2.13, x = sx(y), z = zA(y) + 0.045;
    s.box('paint2', [x + 0.19, y + 0.02, z - 0.07], [0.085, 0.27, 0.10], 0.022);
    s.small(() => {
      s.tube('dark', [[x - 0.01, y + 0.08, z], [x + 0.09, y + 0.09, z - 0.04], [x + 0.16, y + 0.08, z - 0.06]], 0.014, {seg: 7, bend: 0.04}); s.tube('dark', [[x - 0.01, y - 0.05, z], [x + 0.09, y - 0.04, z - 0.04], [x + 0.16, y - 0.04, z - 0.06]], 0.014, {seg: 7, bend: 0.04});
      s.box('glassDark', [x + 0.19, y + 0.02, z - 0.0185], [0.058, 0.21, 0.006], 0.002); s.box('marker', [x + 0.233, y + 0.02, z - 0.07], [0.006, 0.10, 0.03], 0.002); s.box('accent', [x + 0.19, y + 0.02, z - 0.1215], [0.05, 0.20, 0.005], 0.0015);
    });
  }));
  forehead(s);
  roofTop(s, sx);
  // Steps to the doors behind the front wheel, grab rails.
  s.sides(() => {
    s.span('dark', [0.98, 0.99, -2.36], [1.30, 1.03, -2.04], 0.01);
    s.box('dark', [1.2, 0.52, -2.17], [0.26, 0.035, 0.34], 0.01);
    s.small(() => {
      s.box('accent', [1.335, 0.52, -2.17], [0.006, 0.02, 0.3], 0.001); s.box('accent', [1.2, 0.5385, -2.17], [0.2, 0.004, 0.26], 0.001);
      tread(s, [1.2, 0.5405, -2.17], [0, 1, 0], [0, 0, -1], 0.2, 0.24); tread(s, [1.24, 0.798, -2.17], [0, 1, 0], [0, 0, -1], 0.16, 0.2);
      screws(s, [W + 0.0003, 1.28, -2.065], [W + 0.0003, 1.80, -2.065], [1, 0, 0], 0.03);
      for (const z of [-2.31, -2.03]) s.tube('dark', [[1.16, 0.53, z], [1.16, 1.0, z]], 0.02, {seg: 7, caps: false});
      s.box('dark', [1.24, 0.78, -2.17], [0.2, 0.03, 0.28], 0.008); s.box('accent', [1.24, 0.796, -2.17], [0.16, 0.004, 0.2], 0.001);
      rail(s, 'metal', [W + 0.001, 1.32, -2.2], [sx(2.6), 2.6, -2.2], [0.075, 0.004, 0], {r: 0.016});
    });
  });
}

/** The face of the truck: the bonnet hatch, lamps, the bumper. */
function forehead(s) {
  const zf = CAB.zf - 0.02;
  s.panel('dark', rounded([[-0.93, 1.33], [0.93, 1.33], [0.93, 1.54], [-0.93, 1.54]], 0.05, 3).map(([x, y]) => [x, y, zf + 0.003]), {out: [0, 0, -1], t: 0.03, lift: 0.02, b: 0.008, back: false});
  for (const g of [-1, 1]) {
    for (const k of [0, 1]) lampRound(s, g < 0 ? 'headL' : 'headR', [g * (0.80 - k * 0.215), 1.435, zf - 0.024], [0, 0, -1], 0.074, {});
    s.box('marker', [g * 0.905, 1.435, zf - 0.02], [0.02, 0.1, 0.01], 0.002);
  }
  s.small(() => { for (const g of [-1, 1]) { const at = (x, y) => [g * x, y, zf + (y - 1.30) / 28 - 0.0002], n = [0, 0.036, -1]; seam(s, [at(0.80, 1.565), at(0.80, 1.835)], n, 0.02); screws(s, at(0.86, 1.60), at(0.86, 1.80), n, 0.028); } });
  // The hatch over the front service bay: hinged at the bottom, it is also a step.
  s.node('hood', 'body', [0, 1.56, zf + 0.01]);
  s.meta.doors.hood = {node: 'hood', axis: [1, 0, 0], deg: -96};
  s.at('hood', () => {
    s.panel('paint', rounded([[-0.62, 1.565], [0.62, 1.565], [0.62, 1.825], [-0.62, 1.825]], 0.03, 3).map(([x, y]) => [x, y, zf + 0.002]), {out: [0, 0, -1], t: 0.03, lift: 0.024, b: 0.01, inner: 'dark'});
    s.small(() => {
      s.sign(SIGNS.vol, [0, 1.70, zf - 0.0225], [0, 0, -1], [0, 1, 0], 0.15, 'inkDark');
      for (const g of [-1, 1]) { for (let k = 0; k < 5; k++) s.box('dark', [g * 0.43, 1.62 + k * 0.036, zf - 0.023], [0.26, 0.014, 0.006], 0); handle(s, [g * 0.2, 1.795, zf - 0.022], [0, 0, -1], {w: 0.1}); }
    });
  });
  // Behind it: the fan of the cab's air and its ducts.
  s.small(() => {
    s.box('black', [0, 1.695, zf + 0.06], [1.2, 0.24, 0.02], 0);
    s.box('dark', [0.3, 1.69, zf + 0.045], [0.42, 0.18, 0.05], 0.01); for (let k = 0; k < 8; k++) s.box('steel', [0.14 + k * 0.03, 1.715, zf + 0.016], [0.012, 0.1, 0.02], 0);
    s.cyl('steel', [-0.5, 1.69, zf + 0.06], [-0.12, 1.69, zf + 0.06], 0.075, {seg: 14}); s.box('warm', [-0.3, 1.72, zf + 0.0], [0.16, 0.05, 0.03], 0.006);
  });
  // The bumper: two heavy blocks, between them a channel with the steering drive in it, a lip over it, a guard under it.
  const face = [[-4.60, 0.78], [-4.60, 1.05], [-4.52, 1.16], [-4.36, 1.16], [-4.36, 0.7], [-4.50, 0.7]];
  for (const g of [-1, 1]) s.prism('dark', face, g * 0.580, g * 1.0, {b: 0.022});
  s.prism('dark', [[-4.585, 1.024], [-4.585, 1.062], [-4.52, 1.16], [-4.36, 1.16], [-4.36, 1.024]], -0.585, 0.585, {b: 0.012});
  s.prism('dark', [[-4.560, 0.735], [-4.585, 0.770], [-4.585, 0.782], [-4.36, 0.782], [-4.36, 0.70], [-4.50, 0.70]], -0.585, 0.585, {b: 0.010});
  s.box('black', [0, 0.90, -4.378], [1.17, 0.26, 0.012], 0);
  s.sides((side) => {
    // Its port corner is the one that a ram bends.
    const at = side < 0 ? (fn) => s.at(s.node('bent_corner', 'body', [-1.0, 0.95, -4.4]), fn) : (fn) => fn();
    if (side < 0) s.meta.bent = [{node: 'bent_corner', axis: [0.2, 0.5, 0.84], deg: 24}];
    at(() => s.hull([
      {p: [[1.0, 0.78, -4.60], [1.0, 1.05, -4.60], [1.34, 1.05, -4.28], [1.34, 0.78, -4.28]], mat: 'dark', out: [0.6, 0, -1]},
      {p: [[1.0, 1.05, -4.60], [1.0, 1.16, -4.52], [1.34, 1.16, -4.20], [1.34, 1.05, -4.28]], mat: 'dark', out: [0.5, 1, -1]},
      {p: [[1.0, 1.16, -4.52], [1.0, 1.16, -4.0], [1.34, 1.16, -4.0], [1.34, 1.16, -4.20]], mat: 'dark', out: [0, 1, 0]},
      {p: [[1.34, 0.78, -4.28], [1.34, 1.05, -4.28], [1.34, 1.16, -4.20], [1.34, 1.16, -4.0], [1.34, 0.86, -4.0]], mat: 'dark', out: [1, 0, 0]},
      {p: [[1.0, 0.78, -4.60], [1.34, 0.78, -4.28], [1.34, 0.86, -4.0], [1.0, 0.86, -4.0]], mat: 'dark', out: [0, -1, 0]},
      {p: [[1.0, 0.78, -4.60], [1.0, 1.05, -4.60], [1.0, 1.16, -4.52], [1.0, 1.16, -4.0], [1.0, 0.86, -4.0]], mat: 'black', out: [-1, 0, 0]},
    ], {b: 0.018}));
    // Where a jack takes the corner: a bracket under it, its lower side bright (region/squads/jack.mjs; `pad` in mvp-squads.json).
    at(() => { s.box('dark', [1.17, 0.756, -4.13], [0.16, 0.168, 0.16], 0.008); s.box('accent', [1.17, 0.666, -4.13], [0.17, 0.012, 0.17], 0.003); });
    s.small(() => {
      s.box('accent', [0.79, 0.985, -4.603], [0.34, 0.035, 0.008], 0.002);
      at(() => { s.box('marker', [1.18, 0.93, -4.443], [0.16, 0.035, 0.012], 0.003, [0, -43, 0]); s.sign(SIGNS.jack, [1.3403, 0.94, -4.13], [1, 0, 0], [0, 1, 0], 0.04, 'ink'); });
      towHook(s, [0.79, 0.86, -4.6], -1);
    });
  });
  s.small(() => { numberPlate(s, [0, 1.225, -4.445], [0, 0, -1], [0, 1, 0], 0.1); s.box('dark', [0, 1.225, -4.42], [0.6, 0.14, 0.03], 0.006); });
}

/** On the roof: a bar of work lamps, two masts like horns, a beacon. */
function roofTop(s) {
  const {roof} = CAB;
  // The visor over the glass.
  s.hull([
    {p: [[-1.08, roof - 0.13, -4.30], [1.08, roof - 0.13, -4.30], [1.0, roof + 0.02, -3.82], [-1.0, roof + 0.02, -3.82]], mat: 'paint', out: [0, 1, -0.3]},
    {p: [[-1.08, roof - 0.13, -4.30], [1.08, roof - 0.13, -4.30], [1.08, roof - 0.17, -4.29], [-1.08, roof - 0.17, -4.29]], mat: 'accent', out: [0, 0, -1]},
    {p: [[-1.08, roof - 0.17, -4.29], [1.08, roof - 0.17, -4.29], [0.98, roof - 0.13, -3.95], [-0.98, roof - 0.13, -3.95]], mat: 'dark', out: [0, -1, 0]},
    ...both({p: [[1.08, roof - 0.13, -4.30], [1.08, roof - 0.17, -4.29], [0.98, roof - 0.13, -3.95], [1.0, roof + 0.02, -3.82]], mat: 'paint', out: [1, 0, 0]}),
  ], {b: 0.012, smooth: 8});
  // What holds it, and its row of small lamps.
  s.small(() => {
    for (const x of [-0.88, -0.32, 0.32, 0.88]) s.prism('dark', [[-4.25, roof - 0.16], [-3.90, roof - 0.115], [-3.96, roof - 0.205], [-4.02, roof - 0.205]], x - 0.012, x + 0.012, {b: 0.003});
    for (const x of [-0.94, -0.13, 0, 0.13, 0.94]) s.box('marker', [x, roof - 0.149, -4.3015], [0.075, 0.022, 0.012], 0.003);
  });
  s.panel('paint', rounded([[-0.8, -3.7], [0.8, -3.7], [0.92, -3.5], [0.92, -2.2], [-0.92, -2.2], [-0.92, -3.5]], 0.07, 3).map(([x, z]) => [x, roof, z]), {out: [0, 1, 0], t: 0.03, lift: 0.026, b: 0.012, back: false});
  s.small(() => {
    for (const x of [-0.4, 0.4]) lampBar(s, 'work', [x, roof + 0.095, -3.735], [0, 0, -1], 0.68, 0.06, {deep: 0.03, cells: 4});
    s.prism('dark', [[-3.72, roof + 0.02], [-3.72, roof + 0.15], [-3.6, roof + 0.15], [-3.54, roof + 0.02]], -0.8, 0.8, {b: 0.012});
    s.lathe('dark', [[0.07, 0], [0.07, 0.02], [0.056, 0.03]], {p: [0.7, roof + 0.026, -2.5], d: [0, 1, 0], seg: 16});
    s.lathe('beacon', [[0.052, 0.028], [0.052, 0.09], [0.036, 0.112], [0, 0.118]], {p: [0.7, roof + 0.026, -2.5], d: [0, 1, 0], seg: 14, crease: 50});
    s.sign(SIGNS.num3, [0, roof + 0.027, -2.95], [0, 1, 0], [0, 0, -1], 0.7, 'accent');
  });
  // The horns: masts with the net's aerials, swept up and forward.
  s.sides(() => {
    s.tube('dark', [[1.0, roof - 0.1, -2.35], [1.24, roof + 0.02, -2.4], [1.36, roof + 0.3, -2.62], [1.30, roof + 0.62, -2.95]], (t) => 0.045 - 0.022 * t, {seg: 8, bend: 0.22, k: 3});
    s.small(() => { s.lathe('accent', [[0.026, 0], [0.028, 0.05], [0.012, 0.09], [0, 0.095]], {p: [1.303, roof + 0.605, -2.935], d: [-0.16, 0.85, -0.85], seg: 8}); s.box('dark', [1.03, roof - 0.1, -2.35], [0.14, 0.16, 0.2], 0.02); });
  });
}

/** Behind the cab: a dark block, on each side a plate in the vehicle's paint with a bay cut in it: the battery to starboard, the cooler to port, under it the drive block. */
function block(s) {
  const z0 = -1.93, z1 = -0.66, hole = (top) => rrect(-1.3 - 0.319, 1.0995, -1.3 + 0.319, top, 0.004, 1), low = rrect(-1.3 - 0.3245, 0.683, -1.3 + 0.3245, 1.017, 0.004, 1);
  s.prism('dark', [[z0, 1.052], [z0, 2.34], [z0 + 0.12, 2.46], [z1 - 0.22, 2.46], [z1, 2.26], [z1, 1.052]], -0.98, 0.98, {b: 0.018, side: 'dark', holes: [hole(1.772)]});
  s.small(() => s.box('black', [0, 1.43, -1.3], [0.02, 0.68, 0.66], 0));
  for (const g of [-1, 1]) {
    s.panel('paint', rounded([[-1.86, 1.086], [-0.74, 1.086], [-0.74, 2.2], [-1.86, 2.2]], [0, 0, 0.05, 0.05], 3).map(([z, y]) => [g * 0.98, y, z]), {out: [g, 0, 0], t: 0.035, lift: 0.035, b: 0.004, back: false, holes: [hole(g > 0 ? 1.7585 : 1.772).map(([z, y]) => [g * 0.98, y, z])]});
    s.small(() => {
      const x = g * 1.0155, n = [g, 0, 0], up = [0, 1, 0];
      for (let k = 0; k < 4; k++) s.box('dark', [g * 1.013, 1.955 + k * 0.040, -1.3], [0.008, 0.018, 0.64], 0.002);
      s.sign(SIGNS[g > 0 ? 'battery' : 'cooler'], [x, 1.855, -1.3], n, up, 0.050, 'inkDark');
      for (const z of [-1.735, -0.865]) s.box('accent', [x, 2.015, z], [0.004, 0.138, 0.06], 0.001);
      bolts(s, 'steel', [[1.13, -1.82], [1.13, -0.78], [2.15, -1.82], [2.15, -0.78]].map(([y, z]) => [g * 1.015, y, z]), n, 0.013, 0.008);
      screws(s, [x, 1.18, -1.74], [x, 1.72, -1.74], n, 0.026); screws(s, [x, 1.18, -0.86], [x, 1.72, -0.86], n, 0.026);
    });
  }
  s.small(() => {
    // Under the battery the sill with the socket for the charge.
    s.span('dark', [0.60, 1.102, -1.3 - 0.3155], [1.008, 1.1935, -1.3 + 0.3155], 0.006);
    s.lathe('steel', [[0.038, -0.01], [0.038, 0.004], [0.031, 0.008], [0.027, 0.0], [0, 0.0]], {p: [1.008, 1.147, -1.44], d: [1, 0, 0], seg: 18}); s.lathe('warm', [[0.012, 0.0], [0.012, 0.010], [0, 0.010]], {p: [1.008, 1.147, -1.44], d: [1, 0, 0], seg: 10});
    s.sign(SIGNS.charge, [1.0085, 1.147, -1.29], [1, 0, 0], [0, 1, 0], 0.030, 'ink'); for (let k = 0; k < 4; k++) s.box('black', [1.008, 1.147, -1.14 + k * 0.034], [0.004, 0.050, 0.014], 0.001);
  });
  s.small(() => {
    for (const g of [-1, 1]) for (let k = 0; k < 6; k++) s.box('steel', [g * 0.5, 2.468, -1.7 + k * 0.13], [0.7, 0.016, 0.05], 0);
  });
  // The housing of the drive block: under the cooler, its face in line with the plate above.
  s.panel('dark', rounded([[-1.84, 0.60], [-0.80, 0.60], [-0.74, 0.70], [-0.74, 1.085], [-1.86, 1.085], [-1.86, 0.62]], [0.02, 0.02, 0.02, 0, 0, 0.02], 2).map(([z, y]) => [-0.98, y, z]), {out: [-1, 0, 0], t: 0.05, lift: 0.032, b: 0.010, holes: [low.map(([z, y]) => [-0.98, y, z])]});
  s.span('dark', [-0.965, 0.605, -1.85], [-0.42, 0.680, -0.76], 0.010); s.span('dark', [-0.965, 0.605, -1.85], [-0.42, 1.09, -1.632], 0.006); s.span('dark', [-0.965, 0.605, -0.968], [-0.42, 1.09, -0.76], 0.006); s.span('black', [-0.85, 0.675, -1.64], [-0.82, 1.09, -0.96], 0); s.span('dark', [-0.965, 1.020, -1.64], [-0.82, 1.09, -0.96], 0);
  s.small(() => {
    s.sign(SIGNS.motor, [-1.0125, 0.642, -1.3], [-1, 0, 0], [0, 1, 0], 0.036, 'ink');
    bolts(s, 'steel', [[1.05, -1.80], [1.05, -0.80], [0.66, -1.80], [0.68, -0.80]].map(([y, z]) => [-1.012, y, z]), [-1, 0, 0], 0.012, 0.007);
    for (let k = 0; k < 5; k++) { s.box('black', [-1.0125, 0.79 + k * 0.03, -1.745], [0.004, 0.014, 0.12], 0.001); s.box('black', [-1.0125, 0.79 + k * 0.03, -0.855], [0.004, 0.014, 0.12], 0.001); }
    // To starboard the air tanks.
    for (const y of [0.72, 0.94]) s.cyl('metal', [0.68, y, -1.86], [0.68, y, -0.98], 0.1, {seg: 14, b: 0.03});
    for (const z of [-1.7, -1.14]) s.box('dark', [0.68, 0.83, z], [0.22, 0.44, 0.04], 0.006);
    // Hoses from the block over to the cab.
    for (const x of [-0.3, -0.1, 0.1, 0.3]) s.tube(x === 0.1 ? 'cable' : 'hose', [[x, 1.6, -1.94], [x, 1.42, -1.98], [x, 1.5, -2.03]], 0.022, {seg: 6, bend: 0.06, k: 2, caps: false});
    // An exhaust of heat: a fin tower between the cab and the bed.
    for (const g of [-1, 1]) { s.cyl('dark', [g * 0.84, 2.42, -0.84], [g * 0.84, 2.86, -0.84], 0.06, {seg: 10, b: 0, caps: false}); s.lathe('steel', [[0.06, 0], [0.075, 0], [0.075, 0.03], [0.05, 0.05], [0.045, 0.0], [0, 0, 'black']], {p: [g * 0.84, 2.84, -0.84], d: [0, 1, 0], seg: 10}); }
  });
}

/** What carries the load: a thin floor over the wheels, a core between them. */
function floor(s, y) {
  const {z0, z1, w} = BED;
  s.prism('dark', [[z0, y - 0.07], [z0, y], [z1, y], [z1, y - 0.07]], -w + 0.03, w - 0.03, {b: 0.012});
  s.prism('dark', [[z0 + 0.04, 1.12], [z0 + 0.04, y - 0.06], [z1 - 0.03, y - 0.06], [z1 - 0.03, 1.2], [z1 - 0.14, 1.12]], -0.93, 0.93, {b: 0.012});
}

/** The flat bed: six numbered cells with twist locks, low sides that fold down. */
function bed(s) {
  const {y, z0, z1, w} = BED;
  floor(s, y);
  tread(s, [0, y + 0.0004, (z0 + z1) / 2], [0, 1, 0], [0, 0, -1], 2.56, 4.0, {mat: 'steel', scale: 2, sign: 'plate_'});
  // The headboard with its two posts.
  s.box('dark', [0, y + 0.42, z0 - 0.03], [2 * w - 0.12, 0.84, 0.05], 0.014);
  s.small(() => {
    s.sign(SIGNS.hazard, [0, y + 0.78, z0 + 0.0], [0, 0, 1], [0, 1, 0], 0.08, 'accent', 2.0);
    s.sign(SIGNS.load, [0, y + 0.55, z0 + 0.0], [0, 0, 1], [0, 1, 0], 0.12, 'ink');
    // Runners between the cells, one frame round each, its number in front of it.
    for (let k = 0; k < 14; k++) s.box('steel', [0, y + 0.001, z0 + 0.16 + k * 0.29], [2 * w - 0.34, 0.002, 0.03], 0);
  });
  CELLS.forEach(([x, z], i) => {
    const q = 0.625;
    for (const a of [-1, 1]) for (const b of [-1, 1]) s.small(() => {
      const p = [x + a * (q - 0.05), y, z + b * (q - 0.05)];
      s.quad('metal', ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => [p[0] + e * 0.06, y + 0.005, p[2] + f * 0.06]), [0, 1, 0]);
      s.nut('accent', [p[0], y + 0.005, p[2]], [0, 1, 0], 0.03, 0.007, 4);
    });
    s.sign(SIGNS[`n${i + 1}`], [x, y + 0.004, z + 0.1], [0, 1, 0], [0, 0, -1], 0.42, 'ink');
    const line = (cx, cz, hx, hz) => s.quad('paint2', [cx - hx, y + 0.004, cz - hz], [cx + hx, y + 0.004, cz - hz], [cx + hx, y + 0.004, cz + hz], [cx - hx, y + 0.004, cz + hz], [0, 1, 0]);
    s.small(() => { for (const a of [-1, 1]) { line(x + a * q, z, 0.012, q - 0.13); line(x, z + a * q, q - 0.13, 0.012); } });
  });
  // The sides: two leaves each, hinged at the bed's edge.
  s.meta.doors ??= {};
  for (const g of [-1, 1]) {
    const name = g < 0 ? 'side_l' : 'side_r';
    s.node(name, 'body', [g * w, y - 0.12, 0]);
    s.meta.doors[name] = {node: name, axis: [0, 0, 1], deg: -g * 172};
    s.at(name, () => {
      const len = (z1 - z0 - 0.06) / 2;
      for (const h of [0, 1]) {
        const a = z0 + 0.02 + h * (len + 0.02), b = a + len;
        s.panel('paint', rrect(a, y - 0.12, b, y + 0.22, 0.02, 2).map(([z, yy]) => [g * w, yy, z]), {out: [g, 0, 0], t: 0.035, lift: 0.035, b: 0.009, inner: 'paint2'});
        s.small(() => {
          s.box('accent', [g * (w + 0.0365), y + 0.13, (a + b) / 2], [0.004, 0.03, len - 0.24], 0);
          screws(s, [g * (w + 0.0352), y + 0.185, a + 0.08], [g * (w + 0.0352), y + 0.185, b - 0.08], [g, 0, 0], 0.024);
          for (const z of [a + 0.35, b - 0.35]) { s.box('metal', [g * (w + 0.04), y - 0.07, z], [0.012, 0.1, 0.08], 0); s.cyl('steel', [g * (w + 0.044), y - 0.12, z - 0.06], [g * (w + 0.044), y - 0.12, z + 0.06], 0.014, {seg: 6, caps: false}); }
          handle(s, [g * (w + 0.035), y + 0.02, (a + b) / 2], [g, 0, 0], {w: 0.16});
        });
      }
    });
  }
  // The tail gate folds down to a loading lip.
  s.node('gate', 'body', [0, y - 0.12, z1]);
  s.meta.doors.gate = {node: 'gate', axis: [1, 0, 0], deg: 176};
  s.at('gate', () => {
    s.panel('paint', rrect(-w + 0.02, y - 0.12, w - 0.02, y + 0.22, 0.02, 2).map(([x, yy]) => [x, yy, z1]), {out: [0, 0, 1], t: 0.035, lift: 0.035, b: 0.009, inner: 'paint2'});
    s.small(() => { s.sign(SIGNS.hazard, [0, y + 0.13, z1 + 0.0355], [0, 0, 1], [0, 1, 0], 0.07, 'accent', 2.6); s.sign(SIGNS.vol, [0, y + 0.0, z1 + 0.0355], [0, 0, 1], [0, 1, 0], 0.12, 'inkDark'); screws(s, [-1.24, y + 0.185, z1 + 0.0352], [1.24, y + 0.185, z1 + 0.0352], [0, 0, 1], 0.024); for (const x of [-0.8, 0.8]) handle(s, [x, y + 0.02, z1 + 0.035], [0, 0, 1], {w: 0.16}); });
  });
}

/** The tanker: a clean tank of drinking water with its cap, level glass and a locker for the hose. */
function tank(s) {
  const {y, z0, z1, w} = BED;
  floor(s, y - 0.04);
  // The body: a rounded box in cross section, drawn along z with domed ends.
  const cy = y + 0.86, hx = 1.24, hy = 0.84, rr = 0.52, seg = s.fine ? 7 : 3;
  const sec = (k) => rounded([[-hx * k, -hy * k], [hx * k, -hy * k], [hx * k, hy * k], [-hx * k, hy * k]], rr * k, seg);
  const rings = [[z0 + 0.10, 0.80], [z0 + 0.13, 0.90], [z0 + 0.22, 0.975], [z0 + 0.36, 1], [z1 - 1.02, 1], [z1 - 0.88, 0.975], [z1 - 0.79, 0.90], [z1 - 0.76, 0.80]];
  const S = rings.map(([z, k]) => sec(k).map(([x, yy]) => [x, cy + yy, z]));
  const n = S[0].length;
  const nrm = (i, j) => { // from the neighbours
    const a = S[Math.max(0, i - 1)][j], b = S[Math.min(S.length - 1, i + 1)][j], c = S[i][(j + 1) % n], d = S[i][(j + n - 1) % n];
    const t1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], t2 = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
    const v = norm([t2[1] * t1[2] - t2[2] * t1[1], t2[2] * t1[0] - t2[0] * t1[2], t2[0] * t1[1] - t2[1] * t1[0]]);
    return (v[0] * S[i][j][0] + v[1] * (S[i][j][1] - cy) + v[2] * (S[i][j][2] - 1.2) * 0.3) < 0 ? v.map((q) => -q) : v;
  };
  for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; s.quad('tank', S[i][j], S[i][k], S[i + 1][k], S[i + 1][j], nrm(i, j), nrm(i, k), nrm(i + 1, k), nrm(i + 1, j)); }
  for (const [i, d] of [[0, -1], [S.length - 1, 1]]) for (let j = 1; j + 1 < n; j++) s.face('tank', S[i][0], S[i][j], S[i][j + 1], [0, 0, d], [0, 0, d], [0, 0, d]);
  // Bands with their clamps, a blue belt.
  for (const z of [0.35, 1.2, 2.05]) {
    const sc = rounded([[-hx - 0.012, -hy - 0.012], [hx + 0.012, -hy - 0.012], [hx + 0.012, hy + 0.012], [-hx - 0.012, hy + 0.012]], rr + 0.012, seg).map(([x, yy]) => [x, cy + yy, z]);
    s.mid(() => ribbon(s, 'steel', [...sc, sc[0]], [0, 0, 1], 0.07, 0.008));
  }
  s.sides((g) => {
    s.small(() => {
      s.panel('paint', rrect(-0.16, cy - 0.31, 1.88, cy + 0.30, 0.06, 3).map(([z, yy]) => [hx + 0.03, yy, z]), {out: [1, 0, 0], t: 0.014, b: 0.006});
      s.sign(SIGNS.voda, [hx + 0.0305, cy + 0.075, 0.62], [1, 0, 0], [0, 1, 0], 0.34, 'ink');
      s.sign(SIGNS.drop, [hx + 0.0305, cy + 0.07, 1.36], [1, 0, 0], [0, 1, 0], 0.32, 'ink');
      s.sign(SIGNS.drink, [hx + 0.0305, cy - 0.20, 0.86], [1, 0, 0], [0, 1, 0], 0.085, 'ink');
      bolts(s, 'steel', [[-0.08, -0.24], [-0.08, 0.23], [1.80, -0.24], [1.80, 0.23]].map(([z, yy]) => [hx + 0.03, cy + yy, z]), [1, 0, 0], 0.012);
      void g;
    });
    s.box('dark', [w - 0.05, y + 0.0, 1.0], [0.05, 0.07, 3.3], 0.01);
    s.small(() => s.box('accent', [w - 0.022, y + 0.0, 1.0], [0.006, 0.03, 3.1], 0));
  });
  // The walkway on top with the filling cap and the ladder.
  s.small(() => {
    s.box('dark', [0, cy + hy + 0.012, 1.0], [0.56, 0.02, 2.6], 0.005);
    for (let k = 0; k < 13; k++) s.box('steel', [0, cy + hy + 0.025, -0.16 + k * 0.2], [0.5, 0.006, 0.05], 0);
    s.lathe('steel', [[0.27, 0], [0.27, 0.07], [0.25, 0.09], [0.22, 0.09]], {p: [0, cy + hy + 0.02, 0.75], d: [0, 1, 0], seg: 26});
    s.lathe('accent', [[0.23, 0.085], [0.23, 0.12], [0.2, 0.135], [0, 0.14]], {p: [0, cy + hy + 0.02, 0.75], d: [0, 1, 0], seg: 26});
    rail(s, 'dark', [-0.14, cy + hy + 0.16, 0.75], [0.14, cy + hy + 0.16, 0.75], [0, 0.05, 0], {r: 0.014, feet: false});
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; s.box('dark', [Math.cos(a) * 0.245, cy + hy + 0.1, 0.75 + Math.sin(a) * 0.245], [0.05, 0.05, 0.05], 0.008, [0, -a * 57.3, 0]); }
    s.sign(SIGNS.fill, [0, cy + hy + 0.0285, 1.2], [0, 1, 0], [0, 0, -1], 0.1, 'ink');
    for (const g of [-1, 1]) { rail(s, 'metal', [g * 0.36, cy + hy - 0.02, -0.1], [g * 0.36, cy + hy - 0.02, 2.1], [0, 0.16, 0], {r: 0.014}); }
    // The ladder at the back.
    for (const x of [0.62, 0.98]) s.tube('metal', [[x, y + 0.02, z1 - 0.7], [x, cy + hy - 0.12, z1 - 0.7], [x - 0.1, cy + hy + 0.08, z1 - 0.95]], 0.016, {seg: 6, bend: 0.12, k: 2, caps: false});
    for (let k = 0; k < 6; k++) s.cyl('metal', [0.62, y + 0.24 + k * 0.25, z1 - 0.7], [0.98, y + 0.24 + k * 0.25, z1 - 0.7], 0.013, {seg: 6, caps: false});
  });
  // The locker with the hose on its reel behind the tank.
  s.meta.doors ??= {};
  s.box('paint', [0, y + 0.42, z1 - 0.32], [2.3, 0.92, 0.56], 0.02);
  s.small(() => {
    // The level: a tall glass in a frame; the water in it is a node.
    s.box('dark', [-0.98, y + 1.25, z1 - 0.72], [0.12, 0.9, 0.05], 0.01);
    s.box('black', [-0.98, y + 1.25, z1 - 0.70], [0.06, 0.8, 0.03], 0.004);
    s.node('level', 'body', [-0.98, y + 0.86, z1 - 0.69]);
    s.at('level', () => s.box('level', [-0.98, y + 1.25, z1 - 0.688], [0.04, 0.78, 0.02], 0.003));
    for (let k = 0; k <= 4; k++) s.box('ink', [-0.905, y + 0.86 + k * 0.195, z1 - 0.694], [0.03, 0.008, 0.004], 0);
  });
  s.node('hatch', 'body', [0, y + 0.82, z1 - 0.04]);
  s.meta.doors.hatch = {node: 'hatch', axis: [1, 0, 0], deg: -100};
  s.at('hatch', () => {
    s.panel('paint', rrect(-0.62, y + 0.06, 0.62, y + 0.80, 0.04, 3).map(([x, yy]) => [x, yy, z1 - 0.04]), {out: [0, 0, 1], t: 0.03, lift: 0.03, b: 0.01, inner: 'dark'});
    s.small(() => { s.sign(SIGNS.hoseword, [0, y + 0.52, z1 - 0.0095], [0, 0, 1], [0, 1, 0], 0.14, 'ink'); s.sign(SIGNS.hazard, [0, y + 0.28, z1 - 0.0095], [0, 0, 1], [0, 1, 0], 0.06, 'ink', 1.4); handle(s, [0, y + 0.15, z1 - 0.01], [0, 0, 1], {w: 0.2}); });
  });
  s.small(() => {
    s.box('black', [0, y + 0.43, z1 - 0.045], [1.2, 0.72, 0.012], 0);
    s.lathe('dark', [[0.3, -0.03], [0.3, 0.0], [0.1, 0.0], [0.1, 0.02], [0, 0.02]], {p: [0, y + 0.43, z1 - 0.04], d: [0, 0, 1], seg: 22});
    for (const rq of [0.27, 0.225, 0.18]) s.lathe('accent', [[rq + 0.02, 0], [rq, 0.02], [rq - 0.02, 0]], {p: [0, y + 0.43, z1 - 0.038], d: [0, 0, 1], seg: 24});
    s.tube('steel', [[0.42, y + 0.16, z1 - 0.02], [0.42, y + 0.62, z1 - 0.02]], 0.026, {seg: 8}); s.box('accent', [0.42, y + 0.55, z1 - 0.0], [0.06, 0.1, 0.05], 0.01);
  });
  s.meta.fill = {center: [0, cy + hy + 0.16, 0.75], normal: [0, 1, 0]};
  s.meta.hose = {center: [0, y + 0.43, z1 + 0.02], normal: [0, 0, 1]};
}

/** The tail: a deck to load from, the beam with the lamps, the plate, the hook, a step up on each side. */
function tail(s) {
  const {z1} = BED, zd = z1 + 0.1;
  s.box('dark', [0, 1.0, (zd + END - 0.2) / 2], [2.5, 0.05, END - 0.2 - zd], 0.01);
  tread(s, [0, 1.0252, (zd + END - 0.2) / 2], [0, 1, 0], [0, 0, -1], 2.4, 0.56, {mat: 'steel', sign: 'plate_'});
  s.prism('dark', [[END - 0.22, 0.76], [END - 0.22, 1.026], [END - 0.03, 1.026], [END, 0.985], [END, 0.83], [END - 0.06, 0.76]], -1.26, 1.26, {b: 0.016});
  // The control unit lies in the deck on the driver's side: a plate a step high, cut to the drum's ring and to the panel.
  const cx = -0.62, cz = 4.12, y = 1.078;
  s.panel('paint2', rounded([[cx - 0.42, 3.85], [cx + 0.42, 3.85], [cx + 0.42, 4.372], [cx - 0.42, 4.372]], 0.03, 2).map(([x, z]) => [x, y, z]), {out: [0, 1, 0], t: 0.054, b: 0.006, inner: 'dark', holes: [ngon(cx - 0.165, cz, 0.1753, 36).map(([x, z]) => [x, y, z]), rrect(cx + 0.165 - 0.1265, cz - 0.1315, cx + 0.165 + 0.1265, cz + 0.1615, 0.010, 1).map(([x, z]) => [x, y, z])]});
  s.small(() => { s.sign(SIGNS.nostep, [cx, y + 0.0005, 3.895], [0, 1, 0], [0, 0, -1], 0.032, 'ink'); s.sign(SIGNS.computer, [cx, y + 0.0005, 4.345], [0, 1, 0], [0, 0, -1], 0.020, 'ink'); bolts(s, 'steel', [[cx - 0.385, 3.885], [cx + 0.385, 3.885], [cx - 0.385, 4.337], [cx + 0.385, 4.337]].map(([x, z]) => [x, y, z]), [0, 1, 0], 0.011, 0.005); });
  for (const g of [-1, 1]) {
    lampBar(s, g < 0 ? 'tailL' : 'tailR', [g * 1.06, 0.915, END + 0.002], [0, 0, 1], 0.26, 0.09, {cells: 4});
    s.small(() => {
      s.box('reverse', [g * 0.80, 0.915, END + 0.004], [0.12, 0.07, 0.01], 0.003); s.box('marker', [g * 1.262, 0.915, END - 0.12], [0.008, 0.05, 0.1], 0);
      // The mud flap hangs from the deck on two straps.
      s.box('grip', [g * 1.18, 0.61, z1 + 0.125], [0.36, 0.56, 0.012], 0); for (const a of [-0.12, 0.12]) s.box('steel', [g * 1.18 + a, 0.93, z1 + 0.125], [0.03, 0.12, 0.018], 0); s.box('steel', [g * 1.18, 0.87, z1 + 0.133], [0.34, 0.035, 0.008], 0);
      // The step under the beam.
      s.box('dark', [g * 0.80, 0.46, END - 0.13], [0.46, 0.035, 0.24], 0.008); s.box('accent', [g * 0.80, 0.4785, END - 0.13], [0.38, 0.004, 0.16], 0); tread(s, [g * 0.80, 0.4805, END - 0.13], [0, 1, 0], [0, 0, -1], 0.36, 0.16);
      for (const a of [-0.2, 0.2]) s.tube('dark', [[g * (0.80 + a), 0.47, END - 0.13], [g * (0.80 + a), 0.8, END - 0.13]], 0.018, {seg: 6, caps: false});
    });
  }
  s.small(() => {
    for (let k = 0; k < 4; k++) s.box('steel', [0.5, 1.029, zd + 0.1 + k * 0.14], [1.36, 0.008, 0.035], 0);
    numberPlate(s, [0, 0.915, END + 0.002], [0, 0, 1], [0, 1, 0], 0.11);
    towHook(s, [0, 0.74, END - 0.08], 1);
    s.box('accent', [0, 0.997, END - 0.008], [2.3, 0.016, 0.006], 0, [-30, 0, 0]);
  });
}

/** The driver's room. */
function inside(s) {
  s.into('int', () => {
    s.small(() => {
      s.box('grip', [0, 1.368, -3.35], [1.60, 0.012, 1.4], 0);
      for (const g of [-1, 1]) for (let k = 0; k < 7; k++) s.box('dash', [g * 0.54, 1.376, -3.9 + k * 0.1], [0.5, 0.004, 0.022], 0);
      // The console between the seats.
      s.prism('dash', rounded([[-3.95, 1.37], [-3.85, 1.80], [-3.2, 1.72], [-2.7, 1.72], [-2.62, 1.37]], [0, 0.06, 0.05, 0.04, 0], 3), -0.2, 0.2, {b: 0.022, smooth: 40});
    });
    // The dash: a deep shelf, a rounded nose.
    strips(s, 'dash', [[-4.30, 1.90, 0.92], [-4.14, 1.95, 1.05], [-3.98, 1.965, 1.16], [-3.90, 1.945, 1.19], [-3.865, 1.88, 1.195], [-3.89, 1.74, 1.195], [-4.02, 1.58, 1.16], [-4.12, 1.40, 1.1]], {b: 0.014, smooth: 26, out: [0, 1, 0.6]});
    s.small(() => {
      s.box('trim', [0.52, 1.815, -3.862], [1.28, 0.07, 0.024], 0.008, [-9, 0, 0]);
      s.box('inaccent', [0.52, 1.855, -3.852], [1.28, 0.008, 0.012], 0, [-9, 0, 0]);
      for (const x of [0.34, 0.72, 1.02]) { s.box('grip', [x, 1.905, -3.868], [0.2, 0.05, 0.024], 0.008, [-18, 0, 0]); for (let k = -1; k <= 1; k++) s.box('trim', [x, 1.905 + k * 0.0125, -3.855 - k * 0.004], [0.18, 0.0035, 0.012], 0, [-18, 0, 0]); }
      s.sign(SIGNS.jokeTruck, [0.8, 1.817, -3.8499], [0, 0.156, 0.988], [0, 1, 0], 0.034, 'inkDark');
      rail(s, 'inmetal', [0.4, 1.77, -3.865], [0.86, 1.77, -3.865], [0, -0.014, 0.07], {r: 0.013});
      s.box('grip', [0.62, 1.65, -3.93], [0.6, 0.11, 0.04], 0.012, [28, 0, 0]);
    });
    screenBox(s, 'main', {eye: EYE, az: 0, el: -29.5, d: 0.86, w: 0.7, h: 0.215, hood: 0.07, chin: ['swLight', 'swEngine', 'swBrake', 'swWarn'], pitch: 0.07});
    screenBox(s, 'side', {eye: EYE, az: 37, el: -25, d: 1.0, w: 0.31, h: 0.205, hood: 0.04, turn: 0.75});
    lever(s, 'gear', [-0.1, 1.765, -3.35], [-0.1, 1.93, -3.35], {deg: -24, knob: 'grip', r: 0.028});
    lever(s, 'hand', [0.06, 1.745, -3.1], [0.06, 1.85, -3.26], {deg: 34, knob: 'inaccent', r: 0.019});
    s.small(() => {
      s.box('grip', [-0.1, 1.765, -3.35], [0.09, 0.014, 0.2], 0.005, [6, 0, 0]);
      s.lathe('grip', [[0.05, 0], [0.05, 0.06], [0.043, 0.06], [0.043, 0.01], [0, 0.01]], {p: [0.05, 1.72, -2.86], d: [0, 1, 0], seg: 14});
      s.lathe('inmetal', [[0.036, 0.01], [0.037, 0.15], [0.02, 0.18], [0.02, 0.2], [0, 0.2]], {p: [0.05, 1.72, -2.86], d: [0, 1, 0], seg: 14});
      // Overhead: the shelf over the glass, a light, handles.
      s.prism('dash', rounded([[-3.86, 2.90], [-3.86, 3.02], [-3.3, 3.04], [-3.3, 2.99], [-3.6, 2.93]], [0.02, 0, 0, 0, 0.04], 2), -0.92, 0.92, {b: 0.014});
      s.box('cabin', [0, 2.966, -3.44], [0.5, 0.008, 0.09], 0);
      for (const g of [-1, 1]) {
        s.box('cabin', [g * 0.98, 3.04, -2.8], [0.026, 0.01, 0.8], 0);
        rail(s, 'grip', [g * 1.08, 2.93, -3.1], [g * 1.08, 2.93, -2.8], [-g * 0.04, -0.05, 0], {r: 0.013});
        s.box('dash', [g * 0.48, 2.93, -3.86], [0.62, 0.014, 0.17], 0.004, [-16, 0, 0]);
      }
      // The back wall: a bunk shelf with a blanket, lockers.
      s.box('dash', [0, 1.72, -2.24], [2.3, 0.1, 0.36], 0.02); s.box('seat', [0, 1.80, -2.24], [2.2, 0.07, 0.34], 0.024); s.box('seat2', [0.72, 1.86, -2.24], [0.5, 0.07, 0.28], 0.024);
      for (const g of [-1, 1]) { s.box('trim', [g * 0.56, 2.72, -2.18], [0.98, 0.38, 0.22], 0.02); s.box('dash', [g * 0.56, 2.58, -2.285], [0.16, 0.024, 0.02], 0.004); }
      s.box('inaccent', [0, 2.25, -2.09], [0.5, 0.02, 0.01], 0);
    });
  });
  charm(s, [-0.02, 2.905, -3.76], 0.13, ([x, y, z]) => {
    s.lathe('warm', Array.from({length: 13}, (_, k) => { const a = (k / 12 - 0.5) * Math.PI; return [Math.max(0, 0.026 * Math.cos(a)), 0.026 * Math.sin(a)]; }), {p: [x, y - 0.024, z], seg: 28, crease: 80});
    s.lathe('inaccent', [[0.034, -0.001], [0.05, 0], [0.034, 0.001]], {p: [x, y - 0.024, z], d: [0.25, 0.94, 0.22], seg: 40, crease: 80});
  });
  for (const g of [-1, 1]) seat(s, [g * 0.6, 1.80, -2.74], {w: 0.56, d: 0.5, h: 0.66, base: 0.42, tilt: 12});
  yoke(s, [-0.6, 1.872, -3.50], {tilt: 38, w: 0.42, column: 0.34, badge: 'vol'});
  pedals(s, [-0.6, 1.70, -4.02], {gap: 0.2});
  crew(s, [-0.6, 1.80, -2.74], {eye: EYE, floor: 0.42, wide: 0.35, badge: 'vol'});
}

/** What the game asks of the truck. */
function meta(s, variant) {
  const wheelPart = (i, name) => [name, {center: [WHEELS[i][0] * 1.17, R, WHEELS[i][1]], normal: [Math.sign(WHEELS[i][0]), 0, 0], node: `pivot_${i}`}];
  const {y, z0, z1, w} = BED;
  Object.assign(s.meta, {
    steer: 30, settle: 0.16, up: 0.16,
    seats: [{id: 'driver', eye: EYE, look: -10.5}, {id: 'passenger', eye: [0.6, 2.42, -3.0], look: -9}],
    colliders: [
      {min: [-1.3, 1.0, -4.45], max: [1.3, 3.15, -2.0], kind: 'body'}, {min: [-1.3, 0.7, -4.62], max: [1.3, 1.16, -4.0], kind: 'body'}, {min: [-1.02, 0.55, -1.95], max: [1.02, 2.47, -0.64], kind: 'body'},
      {min: [-w, 1.0, z0], max: [w, y, z1], kind: 'body'}, {min: [-1.26, 0.76, z1 + 0.1], max: [1.26, 1.03, END], kind: 'step'}, {min: [-1.03, 0.44, END - 0.25], max: [1.03, 0.48, END], kind: 'step'},
      {min: [-1.34, 0.5, -2.35], max: [-1.05, 0.54, -2.0], kind: 'step'}, {min: [1.05, 0.5, -2.35], max: [1.34, 0.54, -2.0], kind: 'step'},
      ...(variant === 'water' ? [{min: [-1.25, y, z0 + 0.1], max: [1.25, y + 1.72, z1 - 0.76], kind: 'body'}, {min: [-1.15, y, z1 - 0.6], max: [1.15, y + 0.9, z1], kind: 'body'}]
        : CELLS.map(([x, z]) => ({min: [x - 0.625, y + 0.005, z - 0.625], max: [x + 0.625, y + 1.255, z + 0.625], kind: 'cell'}))),
      ...WHEELS.map(([x, z]) => ({min: [x - 0.21, 0, z - 0.6], max: [x + 0.21, 1.24, z + 0.6], kind: 'body'})),
    ],
    parts: {
      ...Object.fromEntries([wheelPart(0, 'wheel_fl'), wheelPart(1, 'wheel_fr'), wheelPart(2, 'wheel_ml'), wheelPart(3, 'wheel_mr'), wheelPart(4, 'wheel_rl'), wheelPart(5, 'wheel_rr')]),
      battery: {center: [1.01, 1.48, -1.3], normal: [1, 0, 0], node: 'body'}, cooler: {center: [-1.01, 1.44, -1.3], normal: [-1, 0, 0], node: 'body'},
      motor: {center: [-1.01, 0.85, -1.3], normal: [-1, 0, 0], node: 'body'}, computer: {center: [-0.62, 1.07, 4.12], normal: [0, 1, 0], node: 'body'},
      ...(variant === 'water' ? {fill: {...s.meta.fill, node: 'body'}, hose: {...s.meta.hose, node: 'body'}} : {}),
    },
    anchors: {smoke: [0.2, 2.45, -1.3], dust: WHEELS.map(([x, z]) => [x, 0.05, z + 0.6]), tow: [0, 0.74, END + 0.04], charge: [1.01, 1.147, -1.44], plate: [0, 0.915, END + 0.01]},
    crateSlots: variant === 'water' ? [] : CELLS.map(([x, z]) => [x, y + 0.63, z]),
    halos: [
      {p: [-0.7, 1.435, -4.49], d: [0, 0, -1], lamp: 'headL', size: 0.75}, {p: [0.7, 1.435, -4.49], d: [0, 0, -1], lamp: 'headR', size: 0.75},
      {p: [-1.06, 0.915, END + 0.02], d: [0, 0, 1], lamp: 'tailL', size: 0.36}, {p: [1.06, 0.915, END + 0.02], d: [0, 0, 1], lamp: 'tailR', size: 0.36},
      {p: [0.7, 3.23, -2.5], d: [0, 1, 0], lamp: 'beacon', size: 0.9, all: true}, {p: [-0.4, 3.2, -3.78], d: [0, 0, -1], lamp: 'work', size: 0.6}, {p: [0.4, 3.2, -3.78], d: [0, 0, -1], lamp: 'work', size: 0.6},
      {p: [-1.27, 0.915, END - 0.12], d: [-1, 0, 0], lamp: 'marker', size: 0.2}, {p: [1.27, 0.915, END - 0.12], d: [1, 0, 0], lamp: 'marker', size: 0.2}, {p: [-1.18, 0.93, -4.46], d: [-0.7, 0, -0.7], lamp: 'marker', size: 0.2}, {p: [1.18, 0.93, -4.46], d: [0.7, 0, -0.7], lamp: 'marker', size: 0.2},
      ...[-0.94, 0, 0.94].map((x) => ({p: [x, 2.97, -4.32], d: [0, 0, -1], lamp: 'marker', size: 0.16})),
    ],
    spot: {pos: [0, 1.5, -4.7], target: [0, -1.2, -24]}, work: [0, 3.0, 0.6],
    dents: [[0.75, 1.75, -4.42, 0.34], [-1.3, 1.62, -3.2, 0.36], [1.0, 1.9, -1.0, 0.3], [-1.34, 1.42, 0.9, 0.34], [1.3, 2.0, -2.6, 0.32], [-0.5, 3.14, -3.0, 0.36], [0.4, 1.46, 3.54, 0.36], [1.34, 1.42, 2.2, 0.34]],
    sparks: [[0.98, 1.95, -0.7], [-0.82, 1.0, -1.1], [-0.62, 1.1, 4.3]],
  });
}
