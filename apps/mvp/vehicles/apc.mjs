// «Рысь»: the armoured car. A low wedge of flat plates, armoured wheels, side
// hatches and a ramp at the back, a pair of pointed ears with aerials over the
// brow, a half open turret with a gun and its sight. Numbers:
// data/mvp-region.json, vehicles.apc.
import {onPlane, dot} from './solid.mjs';
import {SIGNS, wheel, suspension, seat, yoke, pedals, lever, lampBar, rail, bolts, handle, statusLamp, towHook, numberPlate, bent, torn, seam, screws, tread, rounded, rrect, add, sub, mul, mad, cross, norm} from './parts.mjs';
import {crew} from './crew.mjs';
import {both, chain, clipY, offsetPoly, doorstop, sidestop, strips, screenBox, card} from './shapes.mjs';

export const EYE = [-0.5, 1.74, -0.95];
export const GUN_EYE = [0, 2.62, 0.42];
const PIVOT = [0, 2.35, 0.25];
const WHEELS = [[-1.08, -1.75], [1.08, -1.75], [-1.08, 1.7], [1.08, 1.7]];
const R = 0.58;

export function apc(s) {
  s.node('body', 'root', [0, 0.8, 0]);
  s.meta.eye = EYE;
  WHEELS.forEach(([x, z], i) => {
    wheel(s, i, {x, z, r: R, w: 0.36, style: 'plate'});
    suspension(s, i, {x, z, r: R, w: 0.36, inx: 0.44, low: 0.17, high: 0.14, spread: 0.24, tube: 0.034, top: [0.83, 1.19, 0]});
  });
  s.at('body', () => { hull(s); wells(s); doors(s); nose(s); roof(s); back(s); inside(s); });
  turret(s);
  meta(s);
}

// The side leans in above the waist.
const WAIST = 1.36, ROOF = 2.08, HW = 1.30, HT = 0.86;
const sx = (y) => (y <= WAIST ? HW : HW - (y - WAIST) * (HW - HT) / (ROOF - WAIST));
const m = (p) => [-p[0], p[1], p[2]];
const N0 = [0.60, 0.94, -2.80], N1 = [0.60, 1.14, -2.84], S1 = [HW, WAIST, -2.04], G0 = [0.94, 1.45, -1.76];
const S0 = onPlane(N0, N1, S1, [HW, 1.20, 0]);
const G1 = onPlane(N1, S1, G0, [sx(1.52), 1.52, 0]);
const T0 = [0.74, ROOF, -1.12], T1 = onPlane(G0, G1, T0, [HT, ROOF, 0]);
const R0 = [HW, 1.20, 2.62], R1 = [HW, WAIST, 2.62], RT = [HT, ROOF, 2.44];
const DOOR = rounded([[-0.98, 0.72], [-0.98, 1.72], [-0.82, 1.97], [-0.16, 1.97], [-0.06, 1.86], [-0.06, 0.72]], [0.06, 0.04, 0.04, 0.04, 0.04, 0.06], 2);
const P = (g) => ([z, y]) => [g * sx(y), y, z];

/** A point of the glacis: x, how far up it (0 its foot, 1 the glass), how high over it. */
const UP = norm([0, 1.08, -0.31]);
const glacis = (x, t, l = 0) => mad([x, N1[1] + (G0[1] - N1[1]) * t, N1[2] + (G0[2] - N1[2]) * t], UP, l);

/** The wheels' wells: walls between the wheels and the cabin, black outside, its floor's colour inside. */
function wells(s) {
  const well = (prof, x0, x1) => {
    const f = [];
    for (let i = 0; i + 1 < prof.length; i++) { const [z, y] = prof[i], [z2, y2] = prof[i + 1]; f.push({p: [[x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2]], mat: 'black', out: [0, -1, (z + z2) / 2 < 0 ? -0.5 : 0.5]}); }
    f.push({p: [...prof, [prof.at(-1)[0], 0.62]].map(([z, y]) => [x0, y, z]), mat: 'black', out: [1, 0, 0]});
    s.hull(f, {b: 0, t: 0.025, smooth: 35, inner: 'floor'});
  };
  s.mid(() => s.sides(() => {
    well([[-1.05, 0.62], [-1.17, 0.92], [-1.30, 1.12], [-1.45, 1.24], [-1.62, 1.30], [-1.90, 1.30]], 0.66, 1.25);
    well([[1.0, 0.62], [1.12, 0.92], [1.24, 1.11], [1.40, 1.24], [1.56, 1.29], [2.58, 1.29]], 0.74, 1.25);
  }));
}

function hull(s) {
  const wind = offsetPoly([m(G0), G0, T0, m(T0)], [0.05, 0.045, 0.06, 0.045]);
  const corner = offsetPoly([G0, G1, T1, T0], [0.05, 0.05, 0.06, 0.045]);
  const slit = rounded([[0.72, 1.56], [0.72, 1.84], [1.36, 1.84], [1.36, 1.56]], 0.04, 2);
  const hi = chain(DOOR, WAIST, true), lo = chain(DOOR, WAIST, false);
  const upR = [S1, ...hi.map(P(1)), R1, RT, T1, G1];
  const loR = [S0, S1, ...lo.map(P(1)), R1, R0, [HW, 1.20, 2.34], [HW, 1.20, 1.22], [HW, 0.60, 0.98], [HW, 0.60, -1.04], [HW, 1.20, -1.26]];
  // The path along the waist: from the front to the door, under it, on to the back.
  const ramp = rrect(-0.56, 0.70, 0.56, 1.86, 0.05, 2);
  const zr = (y) => (y <= WAIST ? 2.62 : 2.62 - (y - WAIST) * (2.62 - 2.44) / (ROOF - WAIST));
  const rHi = chain(ramp, WAIST, true), rLo = chain(ramp, WAIST, false), q = ([x, y]) => [x, y, zr(y)];
  const faces = [
    {p: [m(N0), N0, N1, m(N1)], mat: 'paint', out: [0, 0, -1]}, ...both({p: [N0, S0, S1, N1], mat: 'paint', out: [1, 0, -1]}),
    {p: [m(N1), N1, G0, m(G0)], mat: 'paint', out: [0, 1, -1], holes: [[[-0.44, 0.15], [0.44, 0.15], [0.44, 0.84], [-0.44, 0.84]].map(([x, t]) => glacis(x, t))]}, ...both({p: [N1, S1, G1, G0], mat: 'paint', out: [0.4, 1, -0.6]}),
    {p: [m(G0), G0, T0, m(T0)], mat: 'paint2', holes: [wind], out: [0, 0.6, -1]}, ...both({p: [G0, G1, T1, T0], mat: 'paint2', holes: [corner], out: [1, 0.4, -1]}),
    ...both({p: upR, mat: 'paint', out: [1, 0.3, 0], holes: [slit.map(P(1))]}), ...both({p: loR, mat: 'paint', out: [1, 0, 0]}),
    {p: [m(T0), T0, T1, RT, m(RT), m(T1)], mat: 'paint', out: [0, 1, 0], holes: [Array.from({length: 16}, (_, i) => [Math.cos(i / 16 * 6.2832) * 0.56, ROOF, PIVOT[2] + Math.sin(i / 16 * 6.2832) * 0.56])]},
    {p: [m(R1), ...rHi.map(q), R1, RT, m(RT)], mat: 'paint', out: [0, 0.2, 1]},
    {p: [m(R1), ...rLo.map(q), R1, R0, [0.80, 1.20, 2.62], [0.80, 0.62, 2.62], [-0.80, 0.62, 2.62], [-0.80, 1.20, 2.62], m(R0)], mat: 'paint', out: [0, 0, 1]},
  ];
  s.hull(faces, {b: 0.018, t: 0.06, smooth: 6, inner: 'lining'});
  // Rubber in the inner corners where the plates with the glass meet.
  const facing = (a, b, c, o) => { const n = norm(cross(sub(b, a), sub(c, a))); return dot(n, o) < 0 ? mul(n, -1) : n; };
  const nf = facing(m(G0), G0, T0, [0, 0.6, -1]), nc = facing(G0, G1, T0, [1, 0.4, -1]), nr = facing(S1, R1, G1, [1, 0.3, 0]);
  s.into('int', () => s.small(() => {
    for (const [a, b, p, q] of [[G0, T0, nf, nc], [G1, T1, nc, nr]]) {
      const o = mul(add(p, q), -0.061 / (1 + dot(p, q)));
      for (const f of [(v) => v, m]) s.tube('grip', [f(add(a, o)), f(add(b, o))], 0.0085, {seg: 6});
    }
  }));
  s.pane(wind, {out: [0, 0.6, -1], frit: 0.03, depth: 0.02});
  for (const g of [-1, 1]) { s.pane(corner.map((p) => [g * p[0], p[1], p[2]]), {out: [g, 0.4, -1], frit: 0.03, depth: 0.02}); s.pane(slit.map(P(g)), {out: [g, 0.4, 0], frit: 0.024, depth: 0.02}); }
  // The tub under it: a keel that throws a blast aside.
  s.prism('dark', [[-2.62, 0.96], [-2.30, 0.62], [-1.80, 0.62], [-1.80, 1.30], [-1.86, 1.30], [-1.86, 0.98], [-2.62, 0.98]], -0.62, 0.62, {b: 0.016});
  s.prism('dark', [[-1.80, 0.62], [2.52, 0.62], [2.56, 0.77], [-1.80, 0.77]], -0.70, 0.70, {b: 0.016});
  s.prism('dark', [[-2.1, 0.62], [-1.9, 0.48], [2.3, 0.48], [2.44, 0.62]], -0.36, 0.36, {b: 0.03});
  s.box('dark', [0, 0.69, -0.02], [2.44, 0.15, 1.98], 0.02);
}

/** Side hatches, hinged in front. */
function doors(s) {
  s.meta.doors ??= {};
  for (const g of [-1, 1]) {
    sidestop(s, g, DOOR, {y: WAIST, x: HW, k: (HW - HT) / (ROOF - WAIST), t: 0.06});
    const name = g < 0 ? 'door_l' : 'door_r';
    s.node(name, 'body', [g * (HW - 0.02), 1.3, -0.96]);
    s.meta.doors[name] = {node: name, axis: norm([g * -0.0, 1, 0]), deg: g * 74};
    const leaf = offsetPoly(DOOR, 0.008), win = rounded([[-0.80, 1.52], [-0.80, 1.70], [-0.72, 1.83], [-0.24, 1.83], [-0.20, 1.78], [-0.20, 1.52]], 0.03, 2);
    s.at(name, () => {
      s.hull([{p: clipY(leaf, WAIST, true).map(P(g)), mat: 'paint', out: [g, 0.3, 0], holes: [win.map(P(g))]}, {p: clipY(leaf, WAIST, false).map(P(g)), mat: 'paint', out: [g, 0, 0]}], {b: 0.012, t: 0.055, smooth: 5, inner: 'lining', bb: 0.006});
      s.pane(win.map(P(g)), {out: [g, 0.4, 0], frit: 0.02, depth: 0.02});
      s.small(() => {
        s.panel('paint2', rrect(-0.88, 0.80, -0.16, 1.02, 0.03, 2).map(([z, y]) => [g * (HW + 0.001), y, z]), {out: [g, 0, 0], t: 0.02, lift: 0.018, b: 0.008, back: false});
        s.sign(SIGNS.lynx, [g * (HW + 0.0185), 0.91, -0.74], [g, 0, 0], [0, 1, 0], 0.15, 'accent');
        s.sign(SIGNS.rys, [g * (HW + 0.0185), 0.91, -0.42], [g, 0, 0], [0, 1, 0], 0.1, 'ink');
        handle(s, [g * (HW + 0.001), 1.16, -0.2], [g, 0, 0], {w: 0.17}); s.box('accent', [g * (HW + 0.002), 1.28, -0.5], [0.004, 0.028, 0.78], 0);
        for (const y of [1.24, 0.84]) s.cyl('dark', [g * (HW + 0.012), y - 0.07, -0.975], [g * (HW + 0.012), y + 0.07, -0.975], 0.02, {seg: 8});
        s.into('int', () => { s.box('dash', [g * (HW - 0.085), 1.22, -0.52], [0.05, 0.06, 0.6], 0.016); s.box('inaccent', [g * (HW - 0.115), 1.25, -0.2], [0.02, 0.016, 0.08], 0.003); rail(s, 'inmetal', [g * (HW - 0.06), 1.33, -0.6], [g * (HW - 0.06), 1.33, -0.3], [-g * 0.05, 0, 0], {r: 0.011}); 
          // Its padding, a pocket with maps, the pull that throws the hatch off.
          const w = HW - 0.055;
          s.panel('trim', rrect(-0.90, 0.79, -0.14, 1.17, 0.035, 2).map(([z, y]) => [g * w, y, z]), {out: [-g, 0, 0], t: 0.016, lift: 0.016, b: 0.006, back: false});
          s.sign(SIGNS.helmet, [g * (w - 0.0165), 1.10, -0.5], [-g, 0, 0], [0, 1, 0], 0.036, 'inkDark');
          s.box('dash', [g * (w - 0.036), 0.895, -0.52], [0.04, 0.15, 0.56], 0.012); s.box('inaccent', [g * (w - 0.0565), 0.955, -0.52], [0.004, 0.012, 0.5], 0);
          for (const [z, h, a] of [[-0.66, 0.10, 5], [-0.55, 0.13, -4], [-0.42, 0.08, 2]]) s.box('inink', [g * (w - 0.034), 0.93 + h / 2, z], [0.003, 0.09 + h, 0.1], 0, [a, 0, 0]);
          s.box('alarm', [g * (w - 0.012), 1.415, -0.115], [0.02, 0.09, 0.07], 0.006); rail(s, 'alarm', [g * (w - 0.018), 1.44, -0.135], [g * (w - 0.018), 1.44, -0.095], [-g * 0.03, 0, 0], {r: 0.008}); });
      });
    });
    // Two steps under it.
    s.box('dark', [g * 1.33, 0.52, -0.5], [0.16, 0.03, 0.7], 0.008);
    s.small(() => { s.box('accent', [g * 1.33, 0.536, -0.5], [0.12, 0.004, 0.6], 0); for (const z of [-0.8, -0.2]) s.box('dark', [g * 1.27, 0.57, z], [0.05, 0.1, 0.05], 0.006); });
    // The bays of the battery (right) and the cooler (left) between the hatch and the rear wheel.
    const z0 = 0.1, z1 = 0.9, fx = g * HW;
    s.panel('paint2', rrect(z0, 0.68, z1, 1.18, 0.04, 2).map(([z, y]) => [fx, y, z]), {out: [g, 0, 0], t: 0.024, lift: 0.024, b: 0.009, back: false, holes: g < 0 ? [rrect(z0 + 0.2, 0.75, z1 - 0.2, 1.11, 0.03, 2).map(([z, y]) => [fx, y, z])] : []});
    s.small(() => {
      const o = fx + g * 0.0245;
      if (g > 0) {
        s.sign(SIGNS.battery, [o, 1.07, 0.42], [g, 0, 0], [0, 1, 0], 0.065, 'ink'); s.sign(SIGNS.bolt, [o, 0.85, 0.24], [g, 0, 0], [0, 1, 0], 0.15, 'accent');
        rail(s, 'metal', [o, 0.84, 0.44], [o, 0.84, 0.74], [g * 0.045, 0, 0], {r: 0.012}); statusLamp(s, 'lampBattery', [o, 1.07, 0.8], [g, 0, 0], 0.02);
      } else {
        for (let k = 0; k < 7; k++) s.box('steel', [fx - 0.008, 0.78 + k * 0.05, 0.5], [0.03, 0.014, 0.4], 0, [0, 0, 30]);
        s.box('black', [fx + 0.004, 0.93, 0.5], [0.004, 0.36, 0.4], 0);
        s.sign(SIGNS.cooler, [o, 1.145, 0.5], [g, 0, 0], [0, 1, 0], 0.045, 'ink'); statusLamp(s, 'lampCooler', [o, 0.75, 0.2], [g, 0, 0], 0.02);
      }
      if (g > 0) torn(s, 'battery', [o, 0.86, 0.80], [1, 0, 0], 0.28); else torn(s, 'cooler', [o, 0.98, 0.62], [-1, 0, 0], 0.28);
      bolts(s, 'steel', [[o, 0.72, z0 + 0.05], [o, 0.72, z1 - 0.05], [o, 1.14, z0 + 0.05], [o, 1.14, z1 - 0.05]], [g, 0, 0], 0.013, 0.007);
      // Boxes on the rear wing, a rail along the roof.
      s.box('paint2', [g * 1.13, 1.52, 1.9], [0.2, 0.26, 0.9], 0.02, [0, 0, g * 32]);
      s.box('accent', [g * (HW + 0.002), 1.28, 0.6], [0.004, 0.028, 1.2], 0);
      s.sign(SIGNS.unit, [g * (sx(1.70) + 0.001), 1.70, 0.36], norm([g, 0.62, 0]), [0, 1, 0], 0.22, 'inkHull');
      s.box('marker', [g * (HW + 0.004), 1.28, 2.5], [0.008, 0.05, 0.12], 0.002);
      // The plates' joints and their screws, where to put a jack.
      const lean = norm([g * (ROOF - WAIST), HW - HT, 0]), U = (z, y) => P(g)([z, y]), w0 = g * (HW + 0.0002);
      seam(s, [U(0.605, 1.385), U(0.605, 2.05)], lean, 0.02); screws(s, U(0.555, 1.42), U(0.555, 2.0), lean, 0.03);
      seam(s, [U(1.41, 1.385), U(1.41, 2.05)], lean, 0.02); screws(s, U(0.02, 2.04), U(2.2, 2.04), lean, 0.028);
      screws(s, [w0, 1.328, 0.02], [w0, 1.328, 2.36], [g, 0, 0], 0.028);
      s.sign(SIGNS.jack, [w0, 0.643, 0.5], [g, 0, 0], [0, 1, 0], 0.038, 'inkHull'); s.sign(SIGNS.jackMark, [w0, 0.643, 0.5 + g * 0.15], [g, 0, 0], [0, 1, 0], 0.038, 'accent');
    });
  }
}

/** The glacis with the works' hatch, the lamps in armoured slots, a bar to push with. */
function nose(s) {
  const up = UP, on = glacis;
  s.node('hood', 'body', on(0, 0.94));
  s.meta.doors.hood = {node: 'hood', axis: [1, 0, 0], deg: 62};
  s.at('hood', () => {
    s.panel('paint', rounded([[-0.5, 0.1], [0.5, 0.1], [0.5, 0.9], [-0.5, 0.9]].map(([x, t]) => [x, t * 1.12]), 0.05, 2).map(([x, t]) => on(x, t / 1.12)), {out: up, t: 0.03, lift: 0.03, b: 0.012, inner: 'dark'});
    s.small(() => { for (const g of [-1, 1]) for (let k = 0; k < 5; k++) s.box('dark', on(g * 0.28, 0.5 + k * 0.075, 0.031), [0.3, 0.008, 0.034], 0, [-16.5, 0, 0]); s.sign(SIGNS.lynx, on(0, 0.26, 0.0305), up, [0, 0.28, 1].map((v) => -v), 0.2, 'accent'); handle(s, on(0, 0.14, 0.03), up, {w: 0.12}); });
  });
  // The bay: its walls, the motor in its ribs, the computer under fins, what joins them.
  s.small(() => {
    const q = 0.44, y = 0.985, a = on(-q, 0.15, -0.058), b = on(q, 0.15, -0.058), c = on(q, 0.84, -0.058), d = on(-q, 0.84, -0.058), dn = ([x, , z]) => [x, y, z];
    s.quad('dark', dn(a), dn(b), dn(c), dn(d), [0, 1, 0]);
    s.quad('dark', a, b, dn(b), dn(a), [0, 0, 1]); s.quad('dark', c, d, dn(d), dn(c), [0, 0, -1]); s.quad('dark', b, c, dn(c), dn(b), [-1, 0, 0]); s.quad('dark', d, a, dn(a), dn(d), [1, 0, 0]);
    s.cyl('steel', [-0.40, 1.12, -2.24], [-0.05, 1.12, -2.24], 0.115, {seg: 18, b: 0.012});
    for (let k = 0; k < 5; k++) s.lathe('metal', [[0.112, -0.007], [0.128, -0.006], [0.128, 0.006], [0.112, 0.007]], {p: [-0.35 + k * 0.05, 1.12, -2.24], d: [1, 0, 0], seg: 18});
    s.box('warm', [-0.20, 1.245, -2.24], [0.24, 0.03, 0.12], 0.008);
    s.sign(SIGNS.motor, [-0.22, 1.2605, -2.24], [0, 1, 0], [0, 0, -1], 0.034, 'inkDark'); statusLamp(s, 'lampMotor', [-0.11, 1.26, -2.24], [0, 1, 0], 0.014);
    s.box('black', [0.22, 1.09, -2.22], [0.32, 0.2, 0.44], 0.014);
    for (let k = 0; k < 7; k++) s.box('steel', [0.22, 1.20, -2.31 + k * 0.036], [0.28, 0.024, 0.012], 0);
    s.box('accent', [0.22, 1.195, -2.055], [0.28, 0.012, 0.09], 0.003); s.sign(SIGNS.computer, [0.19, 1.2015, -2.055], [0, 1, 0], [0, 0, -1], 0.026, 'inkDark'); statusLamp(s, 'lampComputer', [0.32, 1.20, -2.055], [0, 1, 0], 0.013);
    s.tube('cable', [[-0.05, 1.16, -2.16], [0.0, 1.2, -2.1], [0.07, 1.14, -2.06]], 0.013, {seg: 7, bend: 0.05});
    s.tube('hose', [[-0.38, 1.05, -2.38], [-0.38, 1.05, -2.54], [0.34, 1.05, -2.54], [0.34, 1.05, -2.42]], 0.022, {seg: 8, bend: 0.07});
    s.tube('hose', [[-0.38, 1.12, -2.10], [-0.38, 1.12, -1.98], [0.3, 1.08, -1.98]], 0.018, {seg: 7, bend: 0.06});
  });
  torn(s, 'motor', on(-0.40, 0.12, 0.01), [-0.2, 0.25, -1], 0.24);
  torn(s, 'computer', on(0.30, 0.10, 0.01), [0.1, 0.25, -1], 0.24);
  // Lamps: narrow and slanted, like eyes.
  for (const g of [-1, 1]) {
    const d = norm([g * 0.76, 0.05, -0.65]);
    void d;
    lampBar(s, g < 0 ? 'headL' : 'headR', [g * 0.40, 1.045, -2.835], [0, 0.18, -1], 0.3, 0.07, {cells: 3, up: norm([g * -0.2, 1, 0])});
  }
  s.small(() => { s.box('cabin', [0, 1.05, -2.826], [0.34, 0.012, 0.008], 0); });
  bent(s, 'bent_bumper', [0.62, 0.78, -2.84], [0.04, -0.14, 1], 7, () => {
    s.prism('dark', [[-3.02, 0.66], [-3.02, 0.86], [-2.94, 0.93], [-2.78, 0.93], [-2.70, 0.70], [-2.82, 0.62]], -0.82, 0.82, {b: 0.02});
    s.sides(() => {
      s.tube('dark', [[0.5, 0.9, -2.96], [0.5, 1.24, -3.0], [0.0, 1.24, -3.0]], 0.03, {seg: 8, bend: 0.12, k: 3, caps: false});
      s.small(() => { s.box('accent', [0.56, 0.76, -3.022], [0.4, 0.03, 0.008], 0); towHook(s, [0.24, 0.78, -3.0], -1); });
    });
  });
  s.sides(() => s.small(() => {
    s.box('marker', [1.0, 1.215, -2.392], [0.14, 0.03, 0.012], 0.002, [0, -49, 0]);
    // Treads on the cheeks of the glacis: the way up to the roof.
    const c = add(add(mul(N1, 0.12), mul(S1, 0.30)), add(mul(G1, 0.30), mul(G0, 0.28))), e = norm(sub(S1, N1));
    let n = norm(cross(e, sub(G0, N1))); if (n[1] < 0) n = mul(n, -1);
    tread(s, c, n, cross(n, e), 0.40, 0.2);
  }));
}

/** On the roof: the ears, work lamps, hatches. */
function roof(s) {
  s.sides((side) => {
    // An ear: a plate that ends in an aerial. A blow leaves the port one hanging.
    const ear = side < 0 ? (fn) => bent(s, 'bent_ear', [-0.67, ROOF, -0.56], [0.35, 0.1, 1], 46, fn) : (fn) => fn();
    ear(() => { s.hull([
      {p: [[0.52, ROOF - 0.01, -0.78], [0.84, ROOF - 0.01, -0.52], [0.86, ROOF + 0.44, -0.42]], mat: 'paint', out: [0.5, 0.2, -1]},
      {p: [[0.52, ROOF - 0.01, -0.78], [0.62, ROOF - 0.01, -0.42], [0.86, ROOF + 0.44, -0.42]], mat: 'paint2', out: [-1, 0.2, 0.4]},
      {p: [[0.84, ROOF - 0.01, -0.52], [0.62, ROOF - 0.01, -0.42], [0.86, ROOF + 0.44, -0.42]], mat: 'paint2', out: [0.3, 0, 1]},
    ], {b: 0.01, smooth: 5});
    s.small(() => { s.tube('dark', [[0.852, ROOF + 0.4, -0.425], [0.90, ROOF + 0.9, -0.36]], (t) => 0.011 - 0.007 * t, {seg: 6}); s.lathe('accent', [[0.012, 0], [0.012, 0.05], [0, 0.06]], {p: [0.895, ROOF + 0.86, -0.365], d: [0.1, 1, 0.12], seg: 8}); }); });
  });
  s.small(() => {
    s.prism('dark', [[-1.06, ROOF], [-1.06, ROOF + 0.1], [-0.94, ROOF + 0.1], [-0.9, ROOF]], -0.44, 0.44, {b: 0.01});
    for (const x of [-0.28, 0, 0.28]) lampBar(s, 'work', [x, ROOF + 0.052, -1.064], [0, 0, -1], 0.22, 0.045, {deep: 0.02});
    s.lathe('dark', [[0.06, 0], [0.06, 0.02], [0.05, 0.028]], {p: [-0.6, ROOF, 1.9], d: [0, 1, 0], seg: 14}); s.lathe('beacon', [[0.046, 0.026], [0.046, 0.08], [0.03, 0.1], [0, 0.105]], {p: [-0.6, ROOF, 1.9], d: [0, 1, 0], seg: 12, crease: 50});
    s.panel('paint', rounded([[-0.4, 1.12], [0.4, 1.12], [0.4, 1.86], [-0.4, 1.86]], 0.08, 3).map(([x, z]) => [x, ROOF, z]), {out: [0, 1, 0], t: 0.03, lift: 0.03, b: 0.012, back: false}); handle(s, [0, ROOF + 0.03, 1.7], [0, 1, 0], {w: 0.16});
    s.sign(SIGNS.unit, [0, ROOF + 0.0305, 1.42], [0, 1, 0], [0, 0, -1], 0.34, 'inkHull');
    tread(s, [0, ROOF, -0.66], [0, 1, 0], [0, 0, -1], 0.88, 0.4); for (const g of [-1, 1]) tread(s, [g * 0.57, ROOF, 1.6], [0, 1, 0], [0, 0, -1], 0.2, 1.0);
    for (const g of [-1, 1]) rail(s, 'dark', [g * 0.74, ROOF - 0.004, 1.1], [g * 0.74, ROOF - 0.004, 2.1], [0, 0.07, 0], {r: 0.014});
  });
}

/** The back: the ramp, lamps, plate, hook. */
function back(s) {
  s.node('ramp', 'body', [0, 0.70, 2.62]);
  s.meta.doors.ramp = {node: 'ramp', axis: [1, 0, 0], deg: 118};
  const zr = (y) => (y <= WAIST ? 2.62 : 2.62 - (y - WAIST) * 0.25);
  const hole = rrect(-0.56, 0.70, 0.56, 1.86, 0.05, 2), q = offsetPoly(hole, 0.008);
  doorstop(s, hole, {y: WAIST, x: 2.62, k: 0.25, t: 0.06}, (x, y, z) => [x, y, z], (k) => [0, -k, -1]);
  const win = rrect(-0.3, 1.50, 0.3, 1.70, 0.03, 2);
  s.at('ramp', () => {
    const to = ([x, y]) => [x, y, zr(y)];
    s.hull([{p: clipY(q, WAIST, true).map(to), mat: 'paint', out: [0, 0.2, 1], holes: [win.map(to)]}, {p: clipY(q, WAIST, false).map(to), mat: 'paint', out: [0, 0, 1]}], {b: 0.012, t: 0.055, smooth: 5, inner: 'lining', bb: 0.006});
    s.pane(win.map(to), {out: [0, 0.2, 1], frit: 0.02, depth: 0.02});
    s.small(() => {
      s.panel('paint2', rrect(-0.42, 0.80, 0.42, 1.10, 0.03, 2).map(([x, y]) => [x, y, 2.621]), {out: [0, 0, 1], t: 0.02, lift: 0.018, b: 0.008, back: false});
      s.sign(SIGNS.exit, [0, 0.96, 2.6395], [0, 0, 1], [0, 1, 0], 0.09, 'ink'); for (const g of [-1, 1]) screws(s, [g * 0.5, 0.76, 2.6202], [g * 0.5, 1.30, 2.6202], [0, 0, 1], 0.028); handle(s, [0, 1.25, 2.62], [0, 0, 1], {w: 0.2});
      s.into('int', () => { for (let k = 0; k < 5; k++) s.box('dash', [0, 0.84 + k * 0.14, zr(0.84 + k * 0.14) - 0.06], [0.9, 0.03, 0.012], 0); });
    });
  });
  for (const g of [-1, 1]) lampBar(s, g < 0 ? 'tailL' : 'tailR', [g * 1.05, 1.28, 2.626], [0, 0, 1], 0.3, 0.06, {cells: 4});
  s.small(() => {
    for (const g of [-1, 1]) {
      s.box('reverse', [g * 0.8, 1.28, 2.626], [0.1, 0.05, 0.01], 0.002);
      // Half a bumper on each side of the ramp.
      s.prism('dark', [[2.46, 0.66], [2.46, 0.88], [2.62, 0.88], [2.68, 0.83], [2.68, 0.70], [2.63, 0.66]], g * 0.72, g * 1.29, {b: 0.014});
      s.box('accent', [g * 1.02, 0.857, 2.652], [0.46, 0.012, 0.006], 0, [-40, 0, 0]);
    }
    numberPlate(s, [-1.02, 0.765, 2.682], [0, 0, 1], [0, 1, 0], 0.09); towHook(s, [0, 0.6, 2.56], 1); s.box('dark', [0, 0.6, 2.54], [1.2, 0.1, 0.1], 0.014);
  });
}

/** The driver's place and the room behind it. */
function inside(s) {
  s.into('int', () => {
    s.box('floor', [0, 0.785, 0.38], [1.50, 0.02, 4.36], 0); s.box('floor', [0, 0.785, -0.025], [2.48, 0.02, 2.17], 0);
    // The wall before the feet.
    s.box('floor', [0, 1.04, -1.80], [1.36, 0.52, 0.02], 0);
    strips(s, 'dash', [[-1.79, 1.32, 0.80], [-1.72, 1.378, 0.90], [-1.62, 1.395, 1.0], [-1.568, 1.378, 1.04], [-1.541, 1.324, 1.05], [-1.558, 1.214, 1.05], [-1.653, 1.094, 1.0], [-1.72, 0.90, 0.9]], {b: 0.014, smooth: 26, out: [0, 1, 0.6]});
    s.small(() => {
      s.box('trim', [0.46, 1.262, -1.537], [1.06, 0.056, 0.024], 0.008, [-9, 0, 0]); s.box('inaccent', [0.46, 1.295, -1.529], [1.06, 0.007, 0.012], 0, [-9, 0, 0]);
      for (const x of [0.30, 0.62]) { s.box('grip', [x, 1.345, -1.54], [0.18, 0.045, 0.022], 0.008, [-18, 0, 0]); for (let k = -1; k <= 1; k++) s.box('trim', [x, 1.345 + k * 0.011, -1.53 - k * 0.0035], [0.16, 0.003, 0.012], 0, [-18, 0, 0]); }
      s.prism('dash', rounded([[-1.55, 0.8], [-1.48, 1.24], [-0.8, 1.10], [-0.3, 1.10], [-0.24, 0.8]], [0, 0.05, 0.05, 0.04, 0], 3), -0.15, 0.15, {b: 0.02, smooth: 40});
      s.sign(SIGNS.jokeApc, [0.62, 1.264, -1.5249], [0, 0.156, 0.988], [0, 1, 0], 0.026, 'inkDark');
      rail(s, 'inmetal', [0.3, 1.215, -1.54], [0.66, 1.215, -1.54], [0, -0.012, 0.06], {r: 0.012});
      for (const g of [-1, 1]) { s.box('grip', [g * 0.42, 0.80, -1.36], [0.44, 0.01, 0.74], 0); for (let k = 0; k < 6; k++) s.box('dash', [g * 0.42, 0.807, -1.62 + k * 0.1], [0.38, 0.004, 0.022], 0); }
      // On the lockers behind the hatches: an extinguisher on the driver's side, a bottle of air on the other, each in its clip.
      for (const g of [-1, 1]) {
        const x = g * 1.03, z = 0.46, y = 1.30, mat = g < 0 ? 'alarm' : 'inmetal';
        s.lathe(mat, [[0.046, 0], [0.056, 0.01], [0.056, 0.23], [0.05, 0.262], [0.03, 0.285], [0.018, 0.29]], {p: [x, y, z], d: [0, 1, 0], seg: 20});
        s.lathe('grip', [[0.018, 0.288], [0.02, 0.292], [0.02, 0.318], [0, 0.32]], {p: [x, y, z], d: [0, 1, 0], seg: 10});
        s.lathe(g < 0 ? 'inink' : 'inaccent', (g < 0 ? [[0.0564, 0.10], [0.0568, 0.102], [0.0568, 0.168], [0.0564, 0.17]] : [[0.0564, 0.02], [0.0568, 0.022], [0.0568, 0.044], [0.0564, 0.046]]), {p: [x, y, z], d: [0, 1, 0], seg: 20});
        s.box('grip', [x + g * 0.075, y + 0.205, z], [0.14, 0.022, 0.128], 0.004); s.box('inmetal', [x - g * 0.03, y + 0.205, z + 0.066], [0.05, 0.026, 0.012], 0.003);
        if (g < 0) { s.box('grip', [x + 0.02, y + 0.326, z + 0.01], [0.02, 0.014, 0.10], 0.003, [-14, 0, 0]); s.tube('hose', [[x, y + 0.305, z - 0.018], [x, y + 0.30, z - 0.085], [x + 0.01, y + 0.10, z - 0.078]], 0.009, {seg: 7, bend: 0.05}); s.sign(SIGNS.fire, [x + 0.0572, y + 0.135, z], [1, 0, 0], [0, 1, 0], 0.045, 'inkDark'); }
        else s.sign(SIGNS.air, [x - 0.0572, y + 0.125, z], [-1, 0, 0], [0, 0, -1], 0.024, 'inkDark');
      }
      // Lockers behind the hatches.
      for (const g of [-1, 1]) {
        s.box('trim', [g * 1.09, 1.05, 0.40], [0.26, 0.50, 0.52], 0.018); s.box('dash', [g * 0.957, 1.05, 0.40], [0.006, 0.40, 0.42], 0); s.box('inaccent', [g * 0.952, 1.21, 0.40], [0.006, 0.016, 0.42], 0); s.box('inmetal', [g * 0.945, 1.05, 0.24], [0.02, 0.1, 0.02], 0.005);
      }
    });
    screenBox(s, 'main', {eye: EYE, az: 0, el: -28.8, d: 0.68, w: 0.565, h: 0.179, hood: 0.055, chin: ['swLight', 'swEngine', 'swBrake', 'swWarn']});
    screenBox(s, 'side', {eye: EYE, az: 37.5, el: -25.5, d: 0.79, w: 0.26, h: 0.173, hood: 0.03, turn: 0.75});
    card(s, {eye: EYE, az: -43, el: -25, d: 0.80, h: 0.165, item: SIGNS.check});
    lever(s, 'gear', [-0.05, 1.135, -1.0], [-0.05, 1.27, -1.0], {deg: -26, r: 0.024}); lever(s, 'hand', [0.05, 1.10, -0.78], [0.05, 1.19, -0.92], {deg: 34, knob: 'inaccent', r: 0.017});
    s.small(() => {
      s.box('dash', [0, 2.0, -0.86], [1.0, 0.03, 0.2], 0.01); s.box('cabin', [0, 1.98, -0.86], [0.4, 0.006, 0.06], 0);
      for (const g of [-1, 1]) { rail(s, 'grip', [g * 0.74, 1.95, -0.7], [g * 0.74, 1.95, -0.44], [-g * 0.03, -0.05, 0], {r: 0.012}); s.box('cabin', [g * 0.7, 2.012, 1.5], [0.03, 0.008, 1.2], 0); }
      // Benches along the sides, straps above them.
      for (const g of [-1, 1]) {
        s.box('dash', [g * 0.965, 1.03, 0.98], [0.45, 0.50, 0.44], 0.018); s.box('seat', [g * 0.93, 1.355, 1.62], [0.42, 0.085, 1.72], 0.028); s.box('seat', [g * 1.07, 1.58, 1.62], [0.07, 0.36, 1.70], 0.028, [0, 0, g * 20]);
        for (const z of [1.05, 1.62, 2.2]) { s.box('seat2', [g * 0.92, 1.3995, z], [0.40, 0.006, 0.05], 0); s.box('seat2', [g * 1.036, 1.57, z], [0.006, 0.30, 0.05], 0, [0, 0, g * 20]); }
        s.box('cabin', [g * 0.735, 1.19, 1.9], [0.008, 0.014, 0.9], 0);
        rail(s, 'grip', [g * 0.66, 1.99, 0.98], [g * 0.66, 1.99, 2.0], [0, -0.07, 0], {r: 0.013});
      }
      s.box('trim', [-0.7, 1.72, 2.48], [0.26, 0.3, 0.08], 0.014); s.box('inaccent', [-0.7, 1.72, 2.438], [0.11, 0.03, 0.004], 0); s.box('inaccent', [-0.7, 1.72, 2.438], [0.03, 0.11, 0.004], 0); s.sign(SIGNS.aid, [-0.7, 1.605, 2.4395], [0, 0, -1], [0, 1, 0], 0.03, 'inkDark');
    });
  });
  for (const g of [-1, 1]) seat(s, [g * 0.5, 1.07, -0.66], {w: 0.5, d: 0.46, h: 0.62, base: 0.26, tilt: 14});
  yoke(s, [-0.5, 1.303, -1.29], {tilt: 30, w: 0.36, column: 0.26, badge: 'lynx'});
  pedals(s, [-0.5, 1.15, -1.65]);
  crew(s, [-0.5, 1.07, -0.66], {eye: EYE, floor: 0.26, pedals: [-0.5, 1.15, -1.65], badge: 'lynx'});
}

/** The turret: a ring, a half open basket with armoured glass, the gun, the sight and the grips. */
function turret(s) {
  const [px, py, pz] = PIVOT;
  s.node('yaw', 'body', PIVOT); s.node('pitch', 'yaw', PIVOT); s.node('recoil', 'pitch', PIVOT);
  s.meta.turret = {yaw: 'yaw', pitch: 'pitch', recoil: 'recoil', muzzle: [0, py, pz - 1.5], back: 0.1, flash: 1.0};
  s.at('body', () => { s.lathe('dark', [[0.68, ROOF - 0.02], [0.68, ROOF + 0.05], [0.64, ROOF + 0.07], [0.58, ROOF + 0.07], [0.56, ROOF - 0.06]], {p: [px, 0, pz], d: [0, 1, 0], seg: 28}); });
  // The wall: eight plates, the front ones higher with glass in them.
  const y0 = ROOF + 0.075, y1 = 2.47, y2 = 2.90, r0 = 0.64, r1 = 0.70, r2 = 0.56;
  const A = [-160, -112, -68, -30, 30, 68, 112, 160].map((a) => a * Math.PI / 180); // 0 ahead
  const at = (a, r, y) => [px + Math.sin(a) * r, y, pz - Math.cos(a) * r];
  s.at('yaw', () => {
    const f = [];
    for (let i = 0; i + 1 < A.length; i++) {
      const a = A[i], b = A[i + 1], mid = (a + b) / 2, out = [Math.sin(mid), 0, -Math.cos(mid)], front = i >= 2 && i <= 4, side = i === 1 || i === 5;
      f.push({p: [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], mat: 'paint', out, holes: i === 3 ? [offsetPoly([at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)], [0.1, 0.2, 0.08, 0.2])] : []});
      if (front) { const p = [at(a, r1, y1), at(b, r1, y1), at(b, r2, y2), at(a, r2, y2)]; const h = offsetPoly(p, [0.03, 0.03, 0.045, 0.03]); f.push({p, mat: 'paint2', out: [out[0], 0.4, out[2]], holes: [h]}); s.pane(h, {out: [out[0], 0.4, out[2]], frit: 0.02, depth: 0.018}); }
      if (side) { const hi = i === 1 ? b : a, lo = i === 1 ? a : b; f.push({p: [at(lo, r1, y1), at(hi, r1, y1), at(hi, r2, y2)], mat: 'paint', out: [out[0], 0.4, out[2]]}); }
    }
    s.hull(f, {b: 0.012, t: 0.035, smooth: 6, inner: 'lining', inside: [px, 2.4, pz]});
    s.small(() => {
      s.sign(SIGNS.lynx, at(-90 * Math.PI / 180, 0.555, 2.3), [-1, -0.1, 0], [0, 1, 0], 0.16, 'accent'); s.sign(SIGNS.lynx, at(90 * Math.PI / 180, 0.555, 2.3), [1, -0.1, 0], [0, 1, 0], 0.16, 'accent');
      // The gunner's seat, the box of charges, the belt to the gun.
      s.box('paint2', [0.42, 2.30, pz + 0.05], [0.2, 0.24, 0.42], 0.02); s.sign(SIGNS.ammo, [0.42, 2.4205, pz + 0.05], [0, 1, 0], [-1, 0, 0], 0.05, 'ink');
      s.tube('dark', [[0.36, 2.4, pz - 0.12], [0.26, 2.46, pz - 0.18], [0.1, 2.40, pz - 0.2]], 0.026, {seg: 10, bend: 0.09, k: 4});
    });
    s.into('int', () => {
      s.small(() => {
        // Light under the glass on both sides, a panel of switches, handles.
        for (const g of [-1, 1]) {
          const a = g * 49 * Math.PI / 180, p = at(a, 0.612, y1 - 0.05);
          s.place(p, [0, -g * 49, 0], () => { s.box('cabin', [0, 0, 0], [0.30, 0.012, 0.01], 0); s.box('dash', [0, -0.12, 0.012], [0.34, 0.14, 0.03], 0.008); for (let k = -1; k <= 1; k++) s.cyl('inmetal', [k * 0.09, -0.10, 0.026], [k * 0.09, -0.094, 0.052], 0.007, {seg: 7}); s.box('inaccent', [0, -0.17, 0.028], [0.26, 0.012, 0.004], 0); });
          rail(s, 'grip', at(g * 90 * Math.PI / 180, 0.625, y1 - 0.04), at(g * 112 * Math.PI / 180, 0.625, y1 - 0.04), [-g * 0.05, 0.02, 0], {r: 0.012});
        }
      });
      s.box('seat', [0, 1.86, pz + 0.2], [0.42, 0.07, 0.36], 0.024); s.box('seat', [0, 2.12, pz + 0.43], [0.4, 0.4, 0.07], 0.024, [-8, 0, 0]); s.small(() => { s.cyl('inmetal', [0, 1.2, pz + 0.2], [0, 1.84, pz + 0.2], 0.035, {seg: 10}); s.box('grip', [0, 1.2, pz - 0.05], [0.5, 0.02, 0.34], 0.005); }); });
  });
  s.at('pitch', () => {
    // Cradle, mantlet, receiver.
    s.box('dark', [0, py, pz - 0.24], [0.2, 0.17, 0.62], 0.02);
    s.prism('paint2', [[pz - 0.62, py - 0.12], [pz - 0.70, py], [pz - 0.62, py + 0.12], [pz - 0.5, py + 0.13], [pz - 0.5, py - 0.13]], -0.17, 0.17, {b: 0.014});
    for (const g of [-1, 1]) s.cyl('steel', [g * 0.1, py, pz], [g * 0.3, py, pz], 0.04, {seg: 12});
    s.small(() => {
      s.box('accent', [0.102, py + 0.03, pz - 0.2], [0.004, 0.02, 0.3], 0); bolts(s, 'steel', [[0.1, py - 0.05, pz - 0.4], [0.1, py - 0.05, pz - 0.05]], [1, 0, 0], 0.012);
      // The lid over the feed with its latch, the cocking handle, a lamp of the lock.
      s.panel('paint2', rounded([[-0.078, -0.50], [0.078, -0.50], [0.078, -0.14], [0.05, -0.10], [-0.05, -0.10], [-0.078, -0.14]], 0.012, 2).map(([x, z]) => [x, py + 0.085, pz + z]), {out: [0, 1, 0], t: 0.02, lift: 0.02, b: 0.006, back: false});
      for (let k = 0; k < 4; k++) s.box('dark', [0, py + 0.1065, pz - 0.44 + k * 0.03], [0.10, 0.004, 0.012], 0);
      s.box('steel', [0, py + 0.112, pz - 0.135], [0.05, 0.014, 0.03], 0.004); s.sign(SIGNS.bolt, [0, py + 0.1055, pz - 0.235], [0, 1, 0], [0, 0, -1], 0.07, 'accent');
      bolts(s, 'steel', [[-0.062, py + 0.105, pz - 0.48], [0.062, py + 0.105, pz - 0.48], [-0.062, py + 0.105, pz - 0.30], [0.062, py + 0.105, pz - 0.30]], [0, 1, 0], 0.007, 0.005);
      s.tube('steel', [[-0.10, py + 0.045, pz - 0.26], [-0.155, py + 0.045, pz - 0.26]], 0.011, {seg: 8}); s.lathe('grip', [[0.012, 0], [0.018, 0.008], [0.018, 0.03], [0, 0.034]], {p: [-0.15, py + 0.045, pz - 0.26], d: [-1, 0, 0], seg: 10});
      s.box('dark', [0, py + 0.02, pz + 0.075], [0.15, 0.12, 0.02], 0.006); s.lathe('accent', [[0.014, 0], [0.012, 0.01], [0, 0.012]], {p: [0.045, py + 0.045, pz + 0.085], d: [0, 0, 1], seg: 10}); s.lathe('swEngine', [[0.009, 0], [0.007, 0.006], [0, 0.008]], {p: [-0.045, py + 0.045, pz + 0.085], d: [0, 0, 1], seg: 8});
    });
    // Grips with their triggers, right under the eyes.
    (s.meta.grips ??= {}).gunner = [-1, 1].map((g) => ({node: 'pitch', p: [g * 0.2125, py + 0.075, pz - 0.191], a: [g * -0.005, 0.175, -0.055], b: [g * 0.26, 0, 0.96], r: 0.022}));
    s.into('int', () => {
      for (const g of [-1, 1]) {
        s.tube('dash', [[g * 0.06, py + 0.02, pz - 0.18], [g * 0.2, py + 0.02, pz - 0.18]], 0.016, {seg: 10});
        s.tube('grip', [[g * 0.215, py - 0.06, pz - 0.145], [g * 0.215, py + 0.03, pz - 0.18], [g * 0.21, py + 0.115, pz - 0.2]], 0.022, {seg: 12, bend: 0.05, k: 4});
        s.small(() => { s.box('inaccent', [g * 0.21, py + 0.127, pz - 0.203], [0.03, 0.014, 0.03], 0.005); s.box('inmetal', [g * 0.214, py + 0.055, pz - 0.214], [0.016, 0.05, 0.016], 0.004); s.box('dash', [g * 0.214, py + 0.02, pz - 0.18], [0.056, 0.05, 0.056], 0.012); });
      }
      // The sight: a clear pane in a thin frame on a post over the gun.
      const E = GUN_EYE, d = 0.56, w = 0.60, h = 0.34, c = [0, E[1], E[2] - d];
      s.small(() => {
        s.panel('grip', rrect(-w / 2 - 0.012, -h / 2 - 0.012, w / 2 + 0.012, h / 2 + 0.012, 0.03, 3).map(([x, y]) => [x, c[1] + y, c[2]]), {out: [0, 0, 1], t: 0.012, lift: 0.006, b: 0.003, holes: [rrect(-w / 2, -h / 2, w / 2, h / 2, 0.022, 3).map(([x, y]) => [x, c[1] + y, c[2]])]});
        s.into('glass', () => s.quad('glass', [w / 2, c[1] - h / 2, c[2]], [-w / 2, c[1] - h / 2, c[2]], [-w / 2, c[1] + h / 2, c[2]], [w / 2, c[1] + h / 2, c[2]], [0, 0, -1]));
        for (const g of [-1, 1]) s.box('dash', [g * 0.12, c[1] - h / 2 - 0.05, c[2]], [0.02, 0.1, 0.014], 0.004);
        s.box('dash', [0, py + 0.1, c[2]], [0.3, 0.03, 0.05], 0.008);
      });
      s.screen('sight', [c[0], c[1], c[2] + 0.004], [0, 0, 1], [0, 1, 0], w, h);
    });
  });
  s.at('recoil', () => {
    s.cyl('dark', [0, py, pz - 0.5], [0, py, pz - 0.98], 0.055, {seg: 14, b: 0.008});
    s.small(() => { for (let k = 0; k < 5; k++) s.lathe('dark', [[0.05, -0.012], [0.068, -0.01], [0.068, 0.01], [0.05, 0.012]], {p: [0, py, pz - 0.6 - k * 0.07], d: [0, 0, -1], seg: 14}); });
    s.cyl('heat', [0, py, pz - 0.96], [0, py, pz - 1.34], 0.032, {seg: 12, b: 0});
    s.lathe('dark', [[0.034, 0], [0.056, 0.012], [0.056, 0.15], [0.048, 0.16], [0.026, 0.16], [0.026, 0.06]], {p: [0, py, pz - 1.34], d: [0, 0, -1], seg: 14});
    s.small(() => { for (const g of [-1, 1]) for (const k of [0, 1]) s.box('black', [g * 0.054, py, pz - 1.39 - k * 0.05], [0.012, 0.05, 0.022], 0); });
  });
}

function meta(s) {
  Object.assign(s.meta, {
    steer: 32, settle: 0.12, up: 0.12,
    seats: [{id: 'driver', eye: EYE, look: -9}, {id: 'gunner', eye: GUN_EYE, look: 0, node: 'yaw'}, {id: 'rear', eye: [0.55, 1.6, 1.4], look: -4}],
    colliders: [
      {min: [-1.3, 0.6, -2.05], max: [1.3, 1.5, 2.62], kind: 'body'}, {min: [-0.95, 1.5, -1.4], max: [0.95, 2.08, 2.5], kind: 'body'}, {min: [-0.8, 0.6, -2.95], max: [0.8, 1.25, -2.05], kind: 'body'},
      {min: [-0.66, 2.08, -0.4], max: [0.66, 2.5, 0.9], kind: 'body'}, {min: [-1.42, 0.5, -0.85], max: [-1.25, 0.54, -0.15], kind: 'step'}, {min: [1.25, 0.5, -0.85], max: [1.42, 0.54, -0.15], kind: 'step'},
      ...WHEELS.map(([x, z]) => ({min: [x - 0.19, 0, z - 0.58], max: [x + 0.19, 1.16, z + 0.58], kind: 'body'})),
    ],
    parts: {
      wheel_fl: {center: [-1.27, R, -1.75], normal: [-1, 0, 0], node: 'pivot_0'}, wheel_fr: {center: [1.27, R, -1.75], normal: [1, 0, 0], node: 'pivot_1'},
      wheel_rl: {center: [-1.27, R, 1.7], normal: [-1, 0, 0], node: 'pivot_2'}, wheel_rr: {center: [1.27, R, 1.7], normal: [1, 0, 0], node: 'pivot_3'},
      battery: {center: [1.33, 0.95, 0.5], normal: [1, 0, 0], node: 'body'}, cooler: {center: [-1.33, 0.95, 0.5], normal: [-1, 0, 0], node: 'body'},
      motor: {center: [-0.2, 1.27, -2.24], normal: [0, 0.96, -0.28], node: 'body'}, computer: {center: [0.22, 1.24, -2.2], normal: [0, 0.96, -0.28], node: 'body'},
    },
    anchors: {smoke: [0, 1.36, -2.2], dust: WHEELS.map(([x, z]) => [x, 0.05, z + 0.56]), tow: [0, 0.6, 2.7], charge: [1.33, 1.0, 0.24], plate: [-1.02, 0.765, 2.69]},
    crateSlots: [],
    halos: [
      {p: [-0.4, 1.045, -2.88], d: [0, 0, -1], lamp: 'headL', size: 0.55}, {p: [0.4, 1.045, -2.88], d: [0, 0, -1], lamp: 'headR', size: 0.55},
      {p: [-1.05, 1.28, 2.64], d: [0, 0, 1], lamp: 'tailL', size: 0.32}, {p: [1.05, 1.28, 2.64], d: [0, 0, 1], lamp: 'tailR', size: 0.32},
      {p: [-0.6, 2.15, 1.9], d: [0, 1, 0], lamp: 'beacon', size: 0.8, all: true}, {p: [0, 2.13, -1.1], d: [0, 0, -1], lamp: 'work', size: 0.6},
    ],
    spot: {pos: [0, 1.1, -3.0], target: [0, -0.6, -20]}, work: [0, 2.6, -0.4],
    dents: [[0.7, 1.28, -2.3, 0.34], [-1.3, 1.1, -0.5, 0.34], [1.24, 1.5, 0.5, 0.34], [-0.4, 1.12, -2.84, 0.26], [1.3, 1.24, 1.9, 0.3], [-1.05, 1.76, 1.2, 0.34], [0.3, 2.08, 1.6, 0.34], [-0.7, 1.4, 2.62, 0.3]],
    sparks: [[0.24, 1.36, -2.2], [1.34, 1.1, 0.3], [-0.5, 2.1, 0.8]],
  });
}
