// «Сурок»: the civil rover. A glass cab of facets on a short nose with two
// round lamps, wheels of steel springs on open arms, a bed for one 1 SCU
// crate. Numbers: data/mvp-region.json, vehicles.rover (−z forward, y 0 the
// ground under the unloaded wheels). Every machine that is mended by hand
// (src/region/nodes/) has a bay in the body, cut to its frame with a seam of a
// few millimetres; its place is in data/mvp-nodes.json, `places`: battery and
// cooler in the dark middle between the cab and the rear wheel, the drive
// block under the bed between the lamps, the control unit in the deck before
// the screen, the steering drive in the channel of the bumper, a drive in the
// dish of each wheel.
import {onPlane} from './solid.mjs';
import {SIGNS, wheel, suspension, fender, seat, yoke, pedals, lever, lampRound, lampBar, rail, bolts, handle, towHook, numberPlate, bent, torn, charm, screws, rounded, rrect, ngon, mad, norm} from './parts.mjs';
import {crew} from './crew.mjs';
import {both, chain, clipY, offsetPoly, sidestop, strips, screenBox} from './shapes.mjs';

export const EYE = [-0.42, 1.42, -0.12];

export function rover(s) {
  const r = 0.44, belt = 1.0, roof = 1.84, yb = 0.46, W = 0.84, w = 0.70;
  const sx = (y) => (y <= belt ? W : W - (y - belt) * (W - w) / (roof - belt));
  s.node('body', 'root', [0, 0.6, 0]);
  s.meta.eye = EYE;

  // ---- wheels, arms, mudguards
  [[-0.88, -1.3], [0.88, -1.3], [-0.88, 1.3], [0.88, 1.3]].forEach(([x, z], i) => {
    wheel(s, i, {x, z, r, w: 0.25, style: 'mesh'});
    suspension(s, i, {x, z, r, w: 0.25, inx: 0.33, low: 0.13, high: 0.12, top: [z < 0 ? 0.53 : 0.42, z < 0 ? 0.90 : 0.72, z < 0 ? 0.06 : -0.06]});
    fender(s, `pivot_${i}`, {x, r, z, w: 0.27, a0: 28, a1: 158, mat: 'paint2', flare: 0.0});
  });

  s.at('body', () => {
    // ---- frame
    for (const g of [-1, 1]) {
      s.box('dark', [g * 0.31, 0.45, 0.04], [0.07, 0.10, 3.36], 0.014);
      s.small(() => { for (let k = 0; k < 9; k++) s.nut('black', [g * 0.345, 0.45, -1.42 + k * 0.36], [g, 0, 0], 0.026, 0.0015, 10); });
    }
    for (const z of [-1.62, -1.0, -0.3, 0.45, 1.0, 1.62]) s.box('dark', [0, 0.45, z], [0.62, 0.07, 0.07], 0.012);
    s.box('steel', [0, 0.395, 0], [0.56, 0.012, 2.6], 0.004);

    cab(s, {belt, roof, yb, W, w, sx});
    nose(s);
    bed(s);
    roofTop(s, roof);
    inside(s);

    // ---- side steps
    for (const g of [-1, 1]) {
      s.tube('dark', [[g * 0.6, 0.44, -0.58], [g * 0.93, 0.385, -0.52], [g * 0.93, 0.385, 0.36], [g * 0.6, 0.44, 0.42]], 0.021, {seg: 8, bend: 0.08});
      s.box('dark', [g * 0.9, 0.395, -0.08], [0.13, 0.022, 0.72], 0.006);
      s.small(() => { for (let k = 0; k < 8; k++) s.box('accent', [g * 0.9, 0.409, -0.4 + k * 0.0875], [0.1, 0.006, 0.012], 0.002); });
      s.box('marker', [g * 0.968, 0.4, -0.44], [0.006, 0.018, 0.06], 0.002);
    }
  });

  // ---- what the game asks
  Object.assign(s.meta, {
    steer: 34,
    seats: [{id: 'driver', eye: EYE, look: -9}, {id: 'passenger', eye: [0.42, 1.42, -0.12], look: -7}],
    colliders: [
      {min: [-0.86, 0.4, -1.1], max: [0.86, 1.9, 0.52], kind: 'body'}, {min: [-0.5, 0.45, -1.86], max: [0.5, 0.98, -1.1], kind: 'body'},
      {min: [-0.72, 0.4, 0.52], max: [0.72, 0.8, 1.86], kind: 'body'}, {min: [-0.98, 0.3, -0.55], max: [0.98, 0.42, 0.45], kind: 'step'},
      {min: [-0.63, 0.795, 0.575], max: [0.63, 2.045, 1.825], kind: 'cell'},
      ...[[-0.88, -1.3], [0.88, -1.3], [-0.88, 1.3], [0.88, 1.3]].map(([x, z]) => ({min: [x - 0.14, 0, z - 0.42], max: [x + 0.14, 0.9, z + 0.42], kind: 'body'})),
    ],
    parts: {
      wheel_fl: {center: [-1.02, r, -1.3], normal: [-1, 0, 0], node: 'pivot_0'}, wheel_fr: {center: [1.02, r, -1.3], normal: [1, 0, 0], node: 'pivot_1'},
      wheel_rl: {center: [-1.02, r, 1.3], normal: [-1, 0, 0], node: 'pivot_2'}, wheel_rr: {center: [1.02, r, 1.3], normal: [1, 0, 0], node: 'pivot_3'},
      battery: {center: [0.84, 0.69, 0.643], normal: [1, 0, 0], node: 'body'}, cooler: {center: [-0.84, 0.66, 0.643], normal: [-1, 0, 0], node: 'body'},
      motor: {center: [0.03, 0.613, 1.85], normal: [0, 0, 1], node: 'body'}, computer: {center: [0, 0.95, -1.26], normal: [0, 1, 0], node: 'body'},
    },
    anchors: {smoke: [0, 0.98, -1.4], dust: [[-0.88, 0.05, 1.74], [0.88, 0.05, 1.74], [-0.88, 0.05, -0.86], [0.88, 0.05, -0.86]], tow: [0, 0.5, 1.95], charge: [0.83, 0.475, 0.54], plate: [-0.53, 0.53, 1.92]},
    crateSlots: [[0, 1.42, 1.2]],
    halos: [
      {p: [-0.27, 0.71, -1.82], d: [0, 0, -1], lamp: 'headL', size: 0.5}, {p: [0.27, 0.71, -1.82], d: [0, 0, -1], lamp: 'headR', size: 0.5},
      {p: [-0.68, 0.66, 1.88], d: [0, 0, 1], lamp: 'tailL', size: 0.26}, {p: [0.68, 0.66, 1.88], d: [0, 0, 1], lamp: 'tailR', size: 0.26},
      {p: [0.52, 1.99, 0.22], d: [0, 1, 0], lamp: 'beacon', size: 0.7}, {p: [0, 1.93, -0.42], d: [0, 0, -1], lamp: 'work', size: 0.5},
    ],
    spot: {pos: [0, 0.74, -1.9], target: [0, -0.4, -14]}, work: [0, 2.45, 1.25],
    dents: [[0.5, 0.8, -1.62, 0.24], [-0.86, 0.78, 0.2, 0.26], [0.86, 0.72, -0.3, 0.3], [-0.3, 0.95, -1.5, 0.22], [0.8, 1.3, 0.44, 0.2], [-0.6, 1.86, 0.1, 0.26], [0.5, 0.7, 1.86, 0.24], [0.72, 0.86, 0.9, 0.2]],
    sparks: [[0.3, 0.95, -1.45], [0.84, 0.62, 0.7]],
  });
}

/** The cab's shell with its glass, and the two doors. */
function cab(s, {belt, roof, yb, W, w, sx}) {
  const A0 = [0.74, belt, -1.04], A1 = [0.63, roof, -0.5], B0 = [W, belt, -0.8];
  const B1 = onPlane(A0, B0, A1, [w, roof, 0]);
  const C0 = [W, belt, 0.5], C1 = [w, roof, 0.4], C = [W, yb, 0.443], D1 = [W, 0.86, 0.443], D2 = [W, 0.92, 0.5], B = [W, yb, -0.8], A = [0.46, yb, -0.9], A2 = [0.46, belt, -0.9];
  const m = (p) => [-p[0], p[1], p[2]];
  // The door in side view [z, y]: along the screen's post, down to the sill.
  const slope = (B1[2] - B0[2]) / (roof - belt), back = (C1[2] - C0[2]) / (roof - belt);
  const zf = (y) => -0.645 + (y - belt) * slope, zb = (y) => 0.4 + (y - belt) * back;
  const top = 1.79, low = 0.53;
  const door = rounded([[-0.645, low], [-0.645, belt], [zf(top), top], [zb(top), top], [0.4, belt], [0.4, low + 0.16], [0.28, low]], [0.05, 0, 0.05, 0.05, 0, 0.05, 0.05], 3);
  const P = (g) => ([z, y]) => [g * sx(y), y, z];
  // The faces: the glass is a hole in a face with a pane in it.
  const glassIn = (pts, f) => offsetPoly(pts, f); // the opening, f inside the face
  const wind = glassIn([m(A0), A0, A1, m(A1)], [0.035, 0.022, 0.04, 0.022]);
  const corner = glassIn([A0, B0, B1, A1], [0.035, 0.034, 0.04, 0.028]);
  const rear = offsetPoly([C0, m(C0), m(C1), C1], [0.1, 0.16, 0.1, 0.16]);
  const hi = chain(door, belt, true), lo = chain(door, belt, false);
  const upR = [B0, ...hi.map(P(1)), C0, C1, B1], loR = [B, C, D1, D2, C0, ...lo.slice().reverse().map(P(1)), B0];
  const faces = [
    {p: [m(A0), A0, A1, m(A1)], mat: 'paint2', holes: [wind], out: [0, 0.4, -1]},
    ...both({p: [A0, B0, B1, A1], mat: 'paint2', holes: [corner], out: [1, 0.3, -0.8]}),
    ...both({p: upR, mat: 'paint2', out: [1, 0, 0]}), ...both({p: loR, mat: 'paint', out: [1, 0, 0]}),
    {p: [m(A1), A1, B1, C1, m(C1), m(B1)], mat: 'paint2', out: [0, 1, 0]},
    {p: [C0, m(C0), m(C1), C1], mat: 'paint2', holes: [rear], out: [0, 0.1, 1]},
    // Its back steps in under the belt: there the bays of the battery and the cooler begin.
    {p: [C, m(C), m(D1), D1], mat: 'paint', out: [0, 0, 1]}, {p: [D1, m(D1), m(D2), D2], mat: 'paint', out: [0, -1, 1]}, {p: [D2, m(D2), m(C0), C0], mat: 'paint', out: [0, 0, 1]},
    ...both({p: [A, B, B0, A2], mat: 'paint', out: [0.5, 0, -1]}), ...both({p: [A2, B0, A0], mat: 'paint', out: [0, -1, 0]}),
    {p: [m(A), A, A2, m(A2)], mat: 'dark', out: [0, 0, -1]}, {p: [m(A2), A2, A0, m(A0)], mat: 'dark', out: [0, -1, 0]},
    {p: [m(A), A, B, C, m(C), m(B)], mat: 'dark', out: [0, -1, 0], inner: 'floor'},
  ];
  s.hull(faces, {b: 0.014, t: 0.045, smooth: 8, inner: 'lining'});
  s.pane(wind, {out: [0, 0.5, -1], frit: 0.022});
  for (const g of [-1, 1]) s.pane(corner.map((p) => [g * p[0], p[1], p[2]]), {out: [g, 0.3, -0.8], frit: 0.022});
  s.pane(rear, {out: [0, 0.1, 1], frit: 0.028});
  for (const g of [-1, 1]) {
    sidestop(s, g, door, {y: belt, x: W, k: (W - w) / (roof - belt), t: 0.045});
    const name = g < 0 ? 'door_l' : 'door_r';
    s.node(name, 'body', [g * 0.835, 0.9, -0.64]);
    (s.meta.doors ??= {})[name] = {node: name, axis: [0, 1, 0], deg: g * 66};
    const leaf = offsetPoly(door, 0.006);
    const hiP = clipY(leaf, belt, true), loP = clipY(leaf, belt, false);
    const win = rounded([[-0.585, belt + 0.035], [zf(top - 0.05) + 0.058, top - 0.05], [zb(top - 0.05) - 0.055, top - 0.05], [0.345, belt + 0.035]], [0.03, 0.05, 0.05, 0.04], 3);
    s.at(name, () => {
      s.hull([{p: hiP.map(P(g)), mat: 'paint2', out: [g, 0, 0], holes: [win.map(P(g))]}, {p: loP.map(P(g)), mat: 'paint', out: [g, 0, 0]}], {b: 0.01, t: 0.04, smooth: 6, inner: 'lining', bb: 0.005});
      s.pane(win.map(P(g)), {out: [g, 0.1, 0], frit: 0.018});
      s.small(() => {
        // A crease panel on the door, the handle, the sign.
        s.panel('paint', rounded([[-0.6, 0.6], [-0.6, 0.72], [0.36, 0.72], [0.36, 0.72], [0.36, 0.7], [0.27, 0.6]], 0.02, 2).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-4).map(([z, y]) => [g * (W + 0.001), y, z]), {out: [g, 0, 0], t: 0.012, lift: 0.01, b: 0.006, back: false});
        s.box('accent', [g * (W + 0.0115), 0.66, -0.14], [0.004, 0.03, 0.86], 0.0015);
        handle(s, [g * (W + 0.001), 0.92, 0.28], [g, 0, 0], {w: 0.17});
        s.sign(SIGNS.surok, [g * (W + 0.0005), 0.86, -0.32], [g, 0, 0], [0, 1, 0], 0.09, 'inkDark');
        s.into('int', () => {
          // Inside: an arm rest, a pull, a pocket.
          s.box('dash', [g * (W - 0.068), 0.93, -0.04], [0.06, 0.05, 0.5], 0.016);
          s.box('dash', [g * (W - 0.05), 0.70, -0.1], [0.03, 0.2, 0.66], 0.012);
          rail(s, 'inmetal', [g * (W - 0.05), 0.99, 0.02], [g * (W - 0.05), 0.99, 0.24], [-g * 0.045, 0, 0], {r: 0.009});
          s.box('inaccent', [g * (W - 0.1), 0.958, 0.16], [0.02, 0.012, 0.06], 0.004);
          s.sign(SIGNS.pane, [g * (sx(1.09) - 0.0125), 1.09, 0.22], norm([-g * (roof - belt), w - W, 0]), [0, 1, 0], 0.05, 'inink');
          s.sign(SIGNS.helmet, [g * (W - 0.0652), 0.745, -0.06], [-g, 0, 0], [0, 1, 0], 0.03, 'inink'); s.sign(SIGNS.iHelmet, [g * (W - 0.0652), 0.745, -0.06 - g * 0.155], [-g, 0, 0], [0, 1, 0], 0.045, 'inaccent');
        });
      });
    });
  }
  s.small(() => {
    // Rails by the doors, side cameras on stalks.
    for (const g of [-1, 1]) {
      rail(s, 'metal', [g * (sx(1.08) + 0.0), 1.08, 0.455], [g * (sx(1.62) + 0.0), 1.62, 0.392], [g * 0.05, 0.008, 0], {r: 0.011});
      s.tube('dark', [[g * 0.83, 1.02, -0.69], [g * 0.9, 1.05, -0.72], [g * 0.96, 1.05, -0.74]], 0.011, {seg: 7, bend: 0.03});
      s.box('paint', [g * 0.985, 1.052, -0.745], [0.075, 0.062, 0.1], 0.018);
      s.box('glassDark', [g * 0.985, 1.052, -0.693], [0.055, 0.042, 0.006], 0.002);
      s.box('marker', [g * 1.021, 1.052, -0.75], [0.005, 0.02, 0.05], 0.002);
      s.sign(SIGNS.jack, [g * (W + 0.0002), 0.497, -0.1], [g, 0, 0], [0, 1, 0], 0.036, 'inkDark'); s.sign(SIGNS.jackMark, [g * (W + 0.0002), 0.497, -0.1 + g * 0.14], [g, 0, 0], [0, 1, 0], 0.036, 'accent');
    }
  });
}

/** The way of the deck before the screen: its height at z. */
const deckY = (z) => 0.975 + (z + 1.022) * 0.146;

/** The nose: a tub, over it the deck with the control unit and before it a small lid. */
function nose(s) {
  const hw = (z) => 0.40 + (z + 1.76) * 0.085;
  const zr = -0.965, zf = -1.77;
  const pt = (g, y, z) => [g * hw(z), y, z];
  const side = [[zr, 0.5], [zf + 0.02, 0.605], [zf, 0.635], [zf, 0.80], [-1.70, 0.858], [zr - 0.05, 0.945], [zr, 0.95]];
  const f = [];
  for (const g of [-1, 1]) f.push({p: side.map(([z, y]) => pt(g, y, z)), mat: 'paint', out: [g, 0, 0]});
  const strip = (i, mat, out) => { const [z, y] = side[i], [z2, y2] = side[i + 1]; f.push({p: [pt(-1, y, z), pt(1, y, z), pt(1, y2, z2), pt(-1, y2, z2)], mat, out}); };
  strip(0, 'dark', [0, -1, 0]); strip(1, 'dark', [0, -1, -1]); strip(2, 'paint2', [0, 0, -1]);
  s.hull(f, {b: 0.014, t: 0.02, smooth: 14, inner: 'dark'});
  // The face: a dark mask with the two lamps, a narrow strip of light between them.
  s.panel('dark', rounded([[-0.4, 0.63], [0.4, 0.63], [0.385, 0.79], [-0.385, 0.79]], 0.035, 3).map(([x, y]) => [x, y, zf]), {out: [0, 0, -1], t: 0.02, lift: 0.014, b: 0.006, back: false});
  for (const g of [-1, 1]) lampRound(s, g < 0 ? 'headL' : 'headR', [g * 0.27, 0.71, zf - 0.022], [0, 0, -1], 0.068, {bezel: 'dark', ring: 'metal'});
  s.box('cabin', [0, 0.757, zf - 0.017], [0.3, 0.012, 0.006], 0.002);
  s.sign(SIGNS.surok, [0, 0.70, zf - 0.014], [0, 0, -1], [0, 1, 0], 0.052, 'ink');
  // The bumper is a channel: a lip over the steering drive, the drive in it as a winch lies, two horns, the marmot's teeth between them on the lip.
  s.prism('dark', [[-1.846, 0.606], [-1.846, 0.636], [-1.822, 0.654], [-1.70, 0.654], [-1.70, 0.606]], -0.56, 0.56, {b: 0.010});
  s.box('black', [0, 0.515, -1.662], [1.0, 0.15, 0.012], 0);
  for (const g of [-1, 1]) {
    // The horns that hold the lip and shut the channel at its ends, the guard between them and the drive's own.
    s.prism('dark', [[-1.88, 0.455], [-1.88, 0.600], [-1.845, 0.652], [-1.66, 0.640], [-1.62, 0.560], [-1.62, 0.470], [-1.70, 0.412], [-1.84, 0.412]], g * 0.535, g * 0.64, {b: 0.012});
    s.prism('dark', [[-1.872, 0.424], [-1.862, 0.450], [-1.800, 0.440], [-1.800, 0.412], [-1.855, 0.412]], g * 0.150, g * 0.538, {b: 0.006});
    s.small(() => {
      s.box('dark', [g * 0.22, 0.426, -1.735], [0.03, 0.022, 0.14], 0.004);
      s.box('accent', [g * 0.36, 0.622, -1.8475], [0.24, 0.014, 0.006], 0.002); s.box('marker', [g * 0.588, 0.560, -1.882], [0.05, 0.022, 0.008], 0.003);
      s.box('paint', [g * 0.034, 0.628, -1.850], [0.054, 0.038, 0.016], 0.006);
      bolts(s, 'steel', [[g * 0.588, 0.500, -1.88], [g * 0.588, 0.470, -1.88]], [0, 0, -1], 0.009);
    });
    // A ram leaves the left horn's guard hanging.
    if (g < 0) bent(s, 'bent_bumper', [0.42, 0.42, -1.78], [0.1, -0.12, 1], 8, () => towHook(s, [-0.30, 0.398, -1.82], -1)); else towHook(s, [0.30, 0.398, -1.82], -1);
  }
  for (const g of [-1, 1]) screws(s, pt(g, 0.645, -1.70), pt(g, 0.645, -1.06), [g, 0, -0.085], 0.02);
  torn(s, 'computer', [0.44, 0.878, -1.3], [1, 0, 0], 0.2);
  // The deck: it is the body's own, the control unit lies in it, the lid of its drum and its panel a finger over the paint.
  const e = 0.012, up = norm([0, 1, -0.146]), on = (x, z, l = 0) => mad([x, deckY(z), z], up, l), rim = (g, z) => g * (hw(z) + e), Z0 = -1.022, Z1 = -1.482, AT = -1.26;
  const holes = [ngon(0.157, AT, 0.1665, 36).map(([x, z]) => on(x, z)), rrect(-0.157 - 0.1200, AT - 0.1535, -0.157 + 0.1200, AT + 0.1250, 0.010, 1).map(([x, z]) => on(x, z))];
  s.panel('paint', [on(rim(-1, Z0), Z0), on(rim(1, Z0), Z0), on(rim(1, Z1), Z1), on(rim(-1, Z1), Z1)], {out: up, holes, t: 0.016, b: 0.004, inner: 'dark'});
  for (const g of [-1, 1]) s.panel('paint', [on(rim(g, Z0), Z0, -0.002), on(rim(g, Z1), Z1, -0.002), on(rim(g, Z1), Z1, -0.036), on(rim(g, Z0), Z0, -0.036)], {out: [g, 0, 0], t: 0.010, b: 0.002});
  s.small(() => {
    s.sign(SIGNS.nostep, on(0, -1.452, 0.0005), up, [0, 0, 1], 0.020, 'inkDark');
    for (const g of [-1, 1]) screws(s, on(g * (hw(-1.06) - 0.012), -1.05, 0.0005), on(g * (hw(-1.45) - 0.012), -1.46, 0.0005), up, 0.018);
  });
  s.box('dark', [0, 0.72, -1.49], [0.80, 0.34, 0.012], 0);
  // The lid before it: the lamps' drivers and the air for the cab.
  const zh = -1.488;
  s.node('hood', 'body', [0, deckY(zh) - 0.01, zh]);
  (s.meta.doors ??= {}).hood = {node: 'hood', axis: [1, 0, 0], deg: 58};
  s.at('hood', () => {
    const lid = (g, y, z) => [rim(g, z), y, z], pr = [[zh, deckY(zh)], [-1.70, deckY(-1.70)], [-1.788, 0.81]], F = [];
    for (let i = 0; i < 2; i++) F.push({p: [lid(-1, pr[i][1], pr[i][0]), lid(1, pr[i][1], pr[i][0]), lid(1, pr[i + 1][1], pr[i + 1][0]), lid(-1, pr[i + 1][1], pr[i + 1][0])], mat: 'paint', out: [0, 1, -0.3]});
    for (const g of [-1, 1]) F.push({p: [lid(g, pr[0][1], pr[0][0]), lid(g, pr[1][1], pr[1][0]), lid(g, pr[2][1], pr[2][0]), lid(g, pr[2][1] - 0.012, pr[2][0]), lid(g, pr[1][1] - 0.034, pr[1][0]), lid(g, pr[0][1] - 0.034, pr[0][0])], mat: 'paint', out: [g, 0, 0]});
    s.hull(F, {b: 0.010, t: 0.014, smooth: 12, inner: 'dark'});
    s.small(() => {
      for (let k = 0; k < 4; k++) s.box('dark', on(0, -1.535 - k * 0.030, 0.003), [0.46, 0.010, 0.012], 0.003, [-8.3, 0, 0]);
      handle(s, [0, 0.842, -1.745], norm([0, 0.8, -0.6]), {w: 0.12});
    });
  });
  s.small(() => { for (const g of [-1, 1]) { s.box('dark', [g * 0.2, 0.765, -1.62], [0.26, 0.15, 0.16], 0.012); for (let k = 0; k < 4; k++) s.box('steel', [g * 0.2, 0.845, -1.67 + k * 0.032], [0.22, 0.014, 0.010], 0.002); } });
}

/** The bed for one crate with its locks, the bays of the machines beside and under it, the tail. */
function bed(s) {
  // The floor is a plate; what carries it leaves room for the battery and the cooler before the wheels and for the drive block at the stern.
  s.span('dark', [-0.675, 0.776, 0.52], [0.675, 0.795, 0.862], 0.004); s.span('dark', [-0.7, 0.776, 0.862], [0.7, 0.795, 1.848], 0.004);
  s.span('dark', [-0.53, 0.66, 0.52], [0.53, 0.777, 0.862], 0); s.prism('dark', [[0.862, 0.66], [0.862, 0.777], [1.700, 0.777], [1.700, 0.66]], -0.7, 0.7, {b: 0.008});
  s.small(() => { for (let k = 0; k < 6; k++) s.box('steel', [0, 0.798, 0.72 + k * 0.19], [1.16, 0.008, 0.05], 0.003); });
  for (const g of [-1, 1]) {
    // Side rail with the locks, the post at its front.
    s.box('paint', [g * 0.715, 0.805, 1.352], [0.05, 0.14, 0.96], 0.014);
    s.box('accent', [g * 0.7415, 0.805, 1.36], [0.004, 0.028, 0.86], 0.0015); screws(s, [g * 0.7402, 0.850, 0.94], [g * 0.7402, 0.850, 1.76], [g, 0, 0], 0.02);
    s.small(() => {
      for (const z of [0.6, 1.8]) {
        s.box('metal', [g * 0.65, 0.83, z], [0.05, 0.075, 0.075], 0.012);
        s.cyl('accent', [g * 0.65, 0.867, z], [g * 0.65, 0.89, z], 0.02, {seg: 10, r1: 0.014});
      }
    });
    // The arch between the cab and the bed.
    s.tube('dark', [[g * 0.71, 0.865, 0.57], [g * 0.69, 1.86, 0.5], [g * 0.4, 1.9, 0.5]], 0.024, {seg: 8, bend: 0.1});
    side(s, g);
  }
  s.tube('dark', [[-0.42, 1.9, 0.5], [0.42, 1.9, 0.5]], 0.024, {seg: 8});
  torn(s, 'battery', [0.825, 0.62, 0.76], [1, 0, 0], 0.22);
  torn(s, 'cooler', [-0.825, 0.66, 0.60], [-1, 0, 0], 0.22);
  torn(s, 'motor', [0.1, 0.60, 1.86], [0, 0, 1], 0.2);
  tail(s);
}

/** The dark middle between the cab and the rear wheel: the bay of the battery to starboard, of the cooler to port. Its shoulder leads the skin from the cab to the rail of the bed. */
function side(s, g) {
  const z0 = 0.447, z1 = 0.8395;
  s.span('black', [g * 0.535, 0.440, z0], [g * 0.555, 0.776, z1 + 0.008], 0); // the back
  s.span('dark', [g * 0.545, 0.416, z0], [g * 0.826, 0.440, z1 + 0.008], 0.006); // the floor
  s.span('dark', [g * 0.545, 0.420, z1 + 0.003], [g * 0.826, 0.776, z1 + 0.009], 0); s.span('dark', [g * 0.670, 0.775, z1 + 0.003], [g * 0.826, 0.862, z1 + 0.009], 0); // the wall before the tyre
  s.tube('dark', [[g * 0.33, 0.45, 0.64], [g * 0.56, 0.428, 0.64]], 0.024, {seg: 8});
  s.span('paint', [g * 0.656, 0.796, 0.462], [g * 0.678, 0.888, 0.902], 0.005); // the inner cheek, seen from the bed
  s.panel('paint', [[0.662, 0.452], [0.838, 0.452], [0.838, 0.800], [0.745, 0.900], [0.662, 0.900]].map(([x, z]) => [g * x, 0.876, z]), {out: [0, 1, 0], t: 0.0135, b: 0.006});
  s.small(() => {
    s.sign(SIGNS[g > 0 ? 'battery' : 'cooler'], [g * 0.755, 0.8765, 0.640], [0, 1, 0], [-g, 0, 0], 0.026, 'inkDark');
    if (g > 0) {
      // The battery is lower than the cooler: under it is the sill with the socket for the charge.
      s.span('dark', [0.56, 0.440, z0 + 0.002], [0.822, 0.5035, z1 - 0.002], 0.005);
      s.lathe('steel', [[0.027, -0.01], [0.027, 0.004], [0.022, 0.007], [0.019, 0.0], [0, 0.0]], {p: [0.822, 0.472, 0.54], d: [1, 0, 0], seg: 18}); s.lathe('warm', [[0.009, 0.0], [0.009, 0.008], [0, 0.008]], {p: [0.822, 0.472, 0.54], d: [1, 0, 0], seg: 8});
      s.sign(SIGNS.charge, [0.8225, 0.472, 0.640], [1, 0, 0], [0, 1, 0], 0.020, 'ink');
      for (let k = 0; k < 4; k++) s.box('black', [0.822, 0.472, 0.735 + k * 0.024], [0.004, 0.034, 0.010], 0.001);
    }
  });
}

/** The tail: under the bed the bay of the drive block, beside it the lamps, below two halves of the bumper. */
function tail(s) {
  s.span('black', [-0.34, 0.442, 1.700], [0.34, 0.777, 1.712], 0);
  s.span('paint', [-0.70, 0.778, 1.830], [0.70, 0.797, 1.862], 0.005); // the sill of the bed over all of it
  s.span('dark', [-0.36, 0.408, 1.70], [0.36, 0.441, 1.880], 0.008); // the skid under the block
  for (const g of [-1, 1]) {
    s.span('paint', [g * 0.328, 0.598, 1.795], [g * 0.700, 0.7765, 1.860], 0.012);
    s.span('dark', [g * 0.328, 0.448, 1.72], [g * 0.352, 0.7765, 1.810], 0); // the cheek of the bay
    lampBar(s, g < 0 ? 'tailL' : 'tailR', [g * 0.605, 0.688, 1.862], [0, 0, 1], 0.13, 0.07, {cells: 3});
    s.span('dark', [g * 0.328, 0.462, 1.780], [g * 0.725, 0.583, 1.894], 0.014);
    s.small(() => {
      s.box('reverse', [g * 0.440, 0.688, 1.864], [0.07, 0.05, 0.008], 0.003);
      s.box('accent', [g * 0.68, 0.527, 1.8955], [0.05, 0.080, 0.004], 0.0015);
      s.box('dark', [g * 0.50, 0.445, 1.76], [0.04, 0.05, 0.10], 0.006);
    });
  }
  s.small(() => {
    numberPlate(s, [-0.505, 0.527, 1.894], [0, 0, 1], [0, 1, 0], 0.054);
    s.sign(SIGNS.hook, [0.47, 0.527, 1.8945], [0, 0, 1], [0, 1, 0], 0.026, 'ink');
    towHook(s, [0.12, 0.392, 1.845], 1);
  });
}

/** On the roof: a bar of work lamps, a beacon, an antenna, a hatch. */
function roofTop(s, roof) {
  s.panel('paint', rounded([[-0.42, -0.4], [0.42, -0.4], [0.6, -0.2], [0.6, 0.32], [-0.6, 0.32], [-0.6, -0.2]], 0.05, 3).map(([x, z]) => [x, roof, z]), {out: [0, 1, 0], t: 0.02, lift: 0.018, b: 0.01, back: false});
  s.small(() => {
    for (const g of [-1, 1]) s.box('dark', [g * 0.36, roof + 0.045, -0.42], [0.04, 0.06, 0.05], 0.008);
    s.prism('dark', [[-0.47, roof + 0.055], [-0.47, roof + 0.115], [-0.40, roof + 0.125], [-0.38, roof + 0.06]], -0.4, 0.4, {b: 0.01});
    for (const x of [-0.285, -0.095, 0.095, 0.285]) lampBar(s, 'work', [x, roof + 0.087, -0.474], [0, 0, -1], 0.15, 0.036, {deep: 0.02});
    // Beacon.
    s.lathe('dark', [[0.055, 0], [0.055, 0.016], [0.045, 0.024]], {p: [0.52, roof + 0.018, 0.22], d: [0, 1, 0], seg: 18});
    s.lathe('beacon', [[0.042, 0.022], [0.042, 0.075], [0.03, 0.092], [0, 0.098]], {p: [0.52, roof + 0.018, 0.22], d: [0, 1, 0], seg: 16, crease: 50});
    // Antenna and a dish of the net.
    s.cyl('dark', [-0.54, roof + 0.018, 0.26], [-0.54, roof + 0.05, 0.26], 0.03, {seg: 12, r1: 0.022});
    s.tube('metal', [[-0.54, roof + 0.05, 0.26], [-0.54, roof + 0.5, 0.29]], (t) => 0.0065 - 0.004 * t, {seg: 6});
    s.lathe('paint2', [[0.11, 0], [0.12, 0.012], [0.12, 0.03], [0.1, 0.045], [0, 0.05]], {p: [0, roof + 0.018, 0.12], d: [0, 1, 0], seg: 28});
    s.sign(SIGNS.gear, [-0.3, roof + 0.0185, 0.0], [0, 1, 0], [0, 0, -1], 0.16, 'accent');
    for (const g of [-1, 1]) rail(s, 'metal', [g * 0.56, roof + 0.016, -0.12], [g * 0.56, roof + 0.016, 0.12], [0, 0.045, 0], {r: 0.01});
  });
}

/** What the driver sees. */
function inside(s) {
  s.into('int', () => {
    // Floor mats and the tunnel.
    s.small(() => {
      for (const g of [-1, 1]) { s.box('grip', [g * 0.42, 0.512, -0.5], [0.46, 0.012, 0.6], 0.004); for (let k = 0; k < 6; k++) s.box('dash', [g * 0.42, 0.519, -0.72 + k * 0.085], [0.38, 0.004, 0.02], 0.001); }
      s.prism('dash', rounded([[-0.86, 0.5], [-0.8, 0.8], [-0.2, 0.74], [0.3, 0.74], [0.36, 0.5]], [0, 0.05, 0.05, 0.04, 0], 3), -0.115, 0.115, {b: 0.018, smooth: 40});
    });
    // The dash: a deep shelf under the glass and a rounded front.
    const D = [[-0.985, 1.012, 0.655], [-0.93, 1.045, 0.715], [-0.83, 1.062, 0.765], [-0.775, 1.045, 0.785], [-0.748, 0.99, 0.79], [-0.765, 0.88, 0.79], [-0.80, 0.80, 0.78], [-0.84, 0.70, 0.60], [-0.85, 0.60, 0.42]];
    strips(s, 'dash', D, {b: 0.012, smooth: 26, out: [0, 1, 0.6]});
    // Its cheeks along the doors.
    for (const g of [-1, 1]) s.hull([{p: [...D.slice(2, 7).map(([z, y, h]) => [g * h, y, z]), [g * 0.72, 0.80, -0.86], [g * 0.72, 1.0, -0.90]], mat: 'dash', out: [g * 0.2, 0, 1]}], {b: 0});
    s.small(() => {
      // A light band across, air vents, the passenger's shelf and rail.
      s.box('trim', [0.3, 0.935, -0.742], [0.9, 0.052, 0.02], 0.008, [-8, 0, 0]);
      s.box('inaccent', [0.3, 0.9635, -0.735], [0.9, 0.006, 0.012], 0.002, [-8, 0, 0]);
      for (const x of [0.36, 0.66]) { s.box('grip', [x, 1.0, -0.745], [0.17, 0.044, 0.02], 0.008, [-18, 0, 0]); for (let k = -1; k <= 1; k++) s.box('trim', [x, 1.0 + k * 0.011, -0.735 + k * -0.0035], [0.15, 0.003, 0.012], 0.001, [-18, 0, 0]); }
      s.sign(SIGNS.jokeRover, [0.5, 0.9365, -0.7321], [0, 0.139, 0.99], [0, 1, 0], 0.027, 'inkDark');
      rail(s, 'inmetal', [0.3, 0.905, -0.742], [0.66, 0.905, -0.742], [0, -0.012, 0.055], {r: 0.011});
      s.box('grip', [0.48, 0.82, -0.8], [0.4, 0.09, 0.03], 0.01, [16, 0, 0]);
    });
    // Two screens: the wide one before the driver, the small one turned to him.
    screenBox(s, 'main', {eye: EYE, az: 0, el: -28.4, d: 0.72, w: 0.6, h: 0.19, hood: 0.06, chin: ['swLight', 'swEngine', 'swBrake', 'swWarn']});
    screenBox(s, 'side', {eye: EYE, az: 37.5, el: -25.5, d: 0.83, w: 0.27, h: 0.18, hood: 0.035, turn: 0.75});
    // Levers between the seats.
    lever(s, 'gear', [0.02, 0.775, -0.5], [0.02, 0.90, -0.5], {deg: -26, knob: 'grip'});
    lever(s, 'hand', [-0.05, 0.75, -0.28], [-0.05, 0.835, -0.42], {deg: 34, knob: 'inaccent', r: 0.016});
    s.small(() => {
      s.box('grip', [0.02, 0.775, -0.5], [0.075, 0.012, 0.16], 0.005, [5, 0, 0]);
      // The ring for a bottle: the bottle in it is a thing of its own (region/cabin.mjs).
      s.lathe('grip', [[0.044, 0], [0.044, 0.05], [0.038, 0.05], [0.038, 0.01], [0, 0.01]], {p: [0.05, 0.745, -0.27], d: [0, 1, 0], seg: 16});
      // Overhead: a console with lamps, a strip of light, two visors, handles.
      s.box('dash', [0, 1.775, -0.3], [0.34, 0.035, 0.18], 0.012);
      s.box('cabin', [0, 1.755, -0.3], [0.2, 0.006, 0.05], 0.002);
      for (const g of [-1, 1]) {
        s.box('cabin', [g * 0.55, 1.782, 0.08], [0.02, 0.008, 0.5], 0.003);
        rail(s, 'grip', [g * 0.645, 1.755, -0.12], [g * 0.645, 1.755, 0.12], [-g * 0.03, -0.045, 0], {r: 0.011});
        s.box('dash', [g * 0.26, 1.775, -0.43], [0.36, 0.012, 0.12], 0.004, [-14, 0, 0]);
      }
      // Behind the seats: a rack with two bottles of air and a first aid box.
      s.box('dash', [0, 0.78, 0.4], [1.3, 0.5, 0.05], 0.012);
      for (const x of [-0.12, 0.02]) { s.cyl('inmetal', [x, 0.62, 0.34], [x, 0.98, 0.34], 0.05, {seg: 16, b: 0.02}); s.box('inaccent', [x, 0.86, 0.34], [0.105, 0.02, 0.105], 0.004); }
      s.box('trim', [0.5, 1.13, 0.40], [0.3, 0.17, 0.07], 0.012); s.box('inaccent', [0.5, 1.13, 0.363], [0.09, 0.026, 0.004], 0.001); s.box('inaccent', [0.5, 1.13, 0.363], [0.026, 0.09, 0.004], 0.001); s.sign(SIGNS.aid, [0.5, 1.067, 0.3645], [0, 0, -1], [0, 1, 0], 0.022, 'inkDark'); s.sign(SIGNS.air, [-0.05, 1.005, 0.3745], [0, 0, -1], [0, 1, 0], 0.026, 'inink');
    });
  });
  // A little helmet on a cord.
  charm(s, [-0.18, 1.772, -0.50], 0.155, ([x, y, z]) => {
    s.lathe('inink', Array.from({length: 15}, (_, i) => { const a = (i / 14 - 0.5) * Math.PI; return [i % 14 ? 0.0203 * Math.cos(a) ** 0.85 : 0, 0.021 * Math.sin(a)]; }), {p: [x, y - 0.02, z], seg: 30, crease: 70});
    s.lathe('black', Array.from({length: 7}, (_, i) => { const a = (36 + 9 * i) * Math.PI / 180; return [i < 6 ? 0.0212 * Math.cos(a) : 0, 0.0225 * Math.sin(a)]; }), {p: [x, y - 0.02, z], d: [-0.55, -0.1, 0.8], seg: 26, crease: 70});
    s.lathe('inaccent', [[0.012, -0.024], [0.014, -0.0165]], {p: [x, y - 0.02, z], seg: 26});
  });
  for (const g of [-1, 1]) seat(s, [g * 0.42, 0.75, 0.12], {w: 0.5, d: 0.47, h: 0.6, base: 0.24, tilt: 15});
  yoke(s, [-0.42, 0.978, -0.5], {tilt: 28, w: 0.36, column: 0.28});
  pedals(s, [-0.42, 0.82, -0.86]);
  crew(s, [-0.42, 0.75, 0.12], {eye: EYE, floor: 0.24, pedals: [-0.42, 0.82, -0.86]});
}
