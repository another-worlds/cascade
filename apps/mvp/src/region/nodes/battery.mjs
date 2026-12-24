// The traction battery: a cassette that rolls out of the side on its rails.
// Two latches over their centre hold its front; the cells stand in it like
// cartridges, each with a ring, the big one between two keepers. The service
// plug under it is the power: pulled, it hangs on its cable. The right latch
// carries a shield over the two sockets on the front; five bars above the
// handle show the charge: dark, blinking or lit.
import {C, DEG, Cord, is, flicker, pullRing, lathe, tube, print, part, line, lerp, clamp} from './common.mjs';
import * as LOOK from '../diag-look/battery.mjs';

const OUT = 0.335, PIVOT = [0, -0.115, -0.30];
/** A cell like a cartridge, standing on y = 0. */
function cell(k, x, z, r, h, {bad = false, band = C.mint, ringed = true} = {}) {
  const at = {p: [x, 0, z]};
  if (bad) {
    // It swelled, the skin split, the split still glows.
    k.add(lathe([[0, 0], [r * 0.9, 0], [r, 0.006], [r * 1.02, h * 0.3], [r * 1.24, h * 0.5], [r * 1.26, h * 0.62]], 30), C.ash, at);
    k.add(lathe([[r * 1.2, h * 0.615], [r * 1.22, h * 0.655]], 30), C.ember, at);
    k.add(lathe([[r * 1.26, h * 0.65], [r * 1.18, h * 0.78], [r * 0.9, h * 0.94], [r * 0.6, h], [0, h]], 30), C.soot, at);
  } else {
    k.add(lathe([[0, 0], [r - 0.004, 0], [r, 0.004], [r, h * 0.16]], 30), C.steel, at);
    k.add(lathe([[r * 0.985, h * 0.16], [r * 0.985, h * 0.62]], 30), C.slate, at);
    k.add(lathe([[r, h * 0.62], [r, h * 0.72]], 30), band, at);
    k.add(lathe([[r * 0.985, h * 0.72], [r * 0.985, h * 0.86], [r, h * 0.86], [r, h * 0.955], [r - 0.004, h], [0, h]], 30), C.titan, at);
  }
  k.add(lathe([[0, h], [r * 0.3, h], [r * 0.3, h + 0.012], [0, h + 0.012]], 18), bad ? C.soot : C.brass, at);
  if (ringed) pullRing(k, [x, h + 0.026, z], r * 0.52, 0.0036, bad ? C.ash : C.orange);
}

export default {
  id: 'battery', eye: [0.02, 0.44, 1.2], look: [0.03, -0.02, 0.12], size: 0.27,
  tape: {w: 0.262, d: 0.06},
  feel: {latch: 'snap', drawer: 'roll', power: 'pull', lock: 'twist'},
  build(B) {
    const {grip} = B, tilt = clamp(1.04 - B.o.elev, 0.24, 0.80);
    B.mesh('bezel', LOOK.bezel);
    // The latches: thrown out over the frame.
    const latches = [-1, 1].map((s) => {
      const g = B.group(B.root, [s * 0.240, 0, 0.0425]), m = B.mesh(`latch${s}`, (k) => LOOK.latch(k, s), g);
      grip.steps.push(B.hand(m, [-s * 0.052, 0, 0.012], 0.055));
      return g;
    });
    // The cassette: it slides, then tips its contents to the eyes, so far that its own front hides neither the fuse nor the keepers (tools/check-nodes.mjs).
    const slide = B.group(), tip = B.group(slide, PIVOT), body = B.group(tip, PIVOT.map((v) => -v));
    const front = B.mesh('front', LOOK.front, body), bars = B.mesh('bars', LOOK.bars, body);
    grip.steps.push(B.hand(front, [-0.028, 0.050, 0.050], 0.07));
    grip.a = B.hand(front, [0.172, 0.022, 0.038], 0.028); grip.b = B.hand(front, [0.172, -0.062, 0.038], 0.028);
    B.mesh('tray', (k) => {
      LOOK.tray(k);
      for (const x of [-0.15, -0.05, 0.05, 0.15]) { const c = new k.constructor(); cell(c, x, -0.262, 0.038, 0.165, {ringed: false}); c.all({p: [0, -0.114, 0]}); k.take(c); }
      // Copper from cell to cell, and the clips of the fuse.
      for (const [x0, x1] of [[-0.162, -0.038], [0.038, 0.162]]) k.box([x0, 0.058, -0.272], [x1, 0.063, -0.252], C.copper, 0.0015);
      k.box([-0.045, -0.114, -0.2], [0.055, -0.109, -0.05], C.copper, 0.001);
      for (const dz of [-0.026, 0.026]) for (const s of [-1, 1]) k.box([-0.145 + s * 0.0115 - 0.0025, -0.114, -0.12 + dz - 0.009], [-0.145 + s * 0.0115 + 0.0025, -0.075, -0.12 + dz + 0.009], C.copper, 0.001);
      k.box([-0.173, -0.116, -0.165], [-0.117, -0.106, -0.075], C.clay, 0.002);
      // The seat of the plug and of the big cell.
      k.box([-0.04, -0.114, -0.158], [0.03, -0.086, -0.082], C.graph, 0.004);
      k.add(lathe([[0.049, 0], [0.056, 0], [0.056, 0.026], [0.053, 0.03], [0.049, 0.03], [0.049, 0]], 30), C.graph, {p: [0.115, -0.114, -0.12]});
      k.mark(print('−', {w: 48, h: 48, bg: '#c8402f', fg: '#ffffff', size: 52}), 0.018, 0.018, [0.115, -0.1, -0.0637], 'z');
    }, body);
    // Two keepers hold the collar of the big cell.
    const keep = [-1, 1].map((s) => {
      const g = B.group(body, [0.115 + s * 0.068, -0.083, -0.1]);
      const m = B.mesh('keep', (k) => { k.add(lathe([[0, 0], [0.0105, 0], [0.0105, 0.016], [0.008, 0.019], [0, 0.019]], 18), C.steel); k.box([-0.034, 0.004, -0.0085], [0.008, 0.0125, 0.0085], C.orange, 0.0025); }, g, null, [0, s < 0 ? Math.PI : 0, 0]);
      grip.locks.push(B.hand(m, [-0.012, 0.014, 0], 0.028));
      return g;
    });
    B.unit('fuse', (k, bad) => {
      k.box([-0.02, -0.018, -0.017], [0.02, 0.028, 0.017], bad ? C.ash : C.clay, 0.004);
      for (const s of [-1, 1]) k.box([-0.0085, -0.026, s * 0.026 - 0.011], [0.0085, -0.002, s * 0.026 + 0.011], bad ? C.soot : C.copper, 0.0015);
      k.box([-0.0135, 0.0, 0.0165], [0.0135, 0.02, 0.0182], bad ? C.soot : C.lens, 0.0005);
      if (bad) { k.box([-0.012, 0.009, 0.0178], [0.0, 0.0115, 0.0188], C.ember, 0.0003); k.box([0.003, 0.006, 0.0178], [0.011, 0.0078, 0.0186], C.hot, 0.0003); }
      k.add(tube([[-0.015, 0.026, 0], [-0.015, 0.05, 0], [0, 0.057, 0], [0.015, 0.05, 0], [0.015, 0.026, 0]], 0.0048, 24, 10), bad ? C.soot : C.red);
    }, body, [-0.145, -0.082, -0.12], [0, 0.15, 0.03], {grab: [0, 0.05, 0], lie: [-0.5, 0.5, 0]});
    B.unit('contact', (k, bad) => {
      k.box([-0.03, -0.014, -0.03], [0.03, 0.03, 0.03], bad ? C.ash : C.orange, 0.006);
      k.box([-0.034, 0.004, -0.034], [0.034, 0.012, 0.034], bad ? C.soot : C.graph, 0.003);
      for (const s of [-1, 1]) k.add(lathe([[0, 0], [0.008, 0], [0.008, 0.016], [0, 0.016]], 14), bad ? C.soot : C.copper, {p: [s * 0.014, -0.03, 0]});
      if (bad) { k.box([-0.026, -0.0155, 0.012], [0.006, -0.011, 0.0312], C.hot, 0.001); k.box([-0.02, 0.016, 0.0295], [0.018, 0.026, 0.0312], C.soot, 0.001); }
      k.add(tube([[0, 0.022, -0.012], [0, 0.052, -0.022], [0, 0.056, -0.052], [0, 0.03, -0.088]], 0.0125, 22, 12), bad ? C.soot : C.orange);
    }, body, [-0.005, -0.056, -0.12], [0, 0.13, 0.04], {grab: [0, 0.03, 0.02], lie: [-0.6, 0.6, 0]});
    B.unit('cell', (k, bad) => cell(k, 0, 0, 0.046, 0.168, {bad, band: C.yellow}), body, [0.115, -0.11, -0.12], [0, 0.19, 0.03], {grab: [0, 0.19, 0], lie: [0, 0, 1.45], big: 0.09});
    // The service plug on its cable.
    const plug = B.group(), red = B.mesh('plug', LOOK.plug, plug);
    grip.power = B.hand(red, [0, 0, 0.040], 0.055);
    const cord = new Cord(B.root, 0.007, C.cord);
    const pa = [0.128, -0.234, 0.014], pb = [0, 0, 0];
    return {
      pose(S) {
        const [a, b, d] = S.k, off = 1 - S.on, h = S.hurt;
        latches[0].rotation.y = -150 * DEG * a - h * 0.42; latches[1].rotation.y = 150 * DEG * b;
        slide.position.z = OUT * line(d, 0, 0.82) + h * 0.014;
        tip.rotation.x = tilt * part(d, 0.66, 1);
        body.rotation.y = h * 0.045; body.rotation.z = h * 0.03;
        bars.visible = S.on > 0.5 && (is(S.flow, 1) || (is(S.flow, 0.22) && flicker(S.t)));
        keep.forEach((g, i) => { g.rotation.y = 100 * DEG * (S.l[i] ?? 0); });
        const out = part(off, 0, 0.45), fall = part(off, 0.4, 1);
        plug.position.set(lerp(0.17, 0.205, fall), lerp(-0.218, -0.33, fall), 0.010 + out * 0.085 - fall * 0.030);
        plug.rotation.set(fall * 1.15, fall * 0.35, 0);
        pb[0] = plug.position.x - 0.03; pb[1] = plug.position.y + 0.01; pb[2] = plug.position.z + 0.012;
        cord.set(pa, pb, [-0.030, -0.018 - 0.03 * fall, 0.026], [-0.045, -0.012 - 0.023 * fall, 0.0]);
      },
      strip: {on: front, p: [-0.066, -0.085, 0.0374], w: 0.15, h: 0.03}, smoke: [0.05, 0.13, 0.05], spark: [-0.22, 0.0, 0.05],
    };
  },
};
