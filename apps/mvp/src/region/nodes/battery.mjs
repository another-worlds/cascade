// The traction battery: a cassette that rolls out of the side on its rails.
// Two latches over their centre hold its front; the cells stand in it like
// cartridges, each with a ring, the big one between two keepers. The service
// plug under it is the power: pulled, it hangs on its cable. The right latch
// carries a shield over the two sockets on the front; five bars above the
// handle show the charge: dark, blinking or lit.
import {C, DEG, Cord, slab, plateOf, heads, port, is, flicker, handle, name, pullRing, lathe, tube, print, part, line, lerp, clamp} from './common.mjs';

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
  tape: {w: 0.31, d: 0.075},
  feel: {latch: 'snap', drawer: 'roll', power: 'pull', lock: 'twist'},
  build(B) {
    const {grip} = B, tilt = clamp(1.04 - B.o.elev, 0.24, 0.80);
    B.mesh('bezel', (k) => {
      slab(k, plateOf(0.6, 0.37, 0.035), -0.03, 0.03, C.graph, 0.006, [plateOf(0.456, 0.296, 0.014)]);
      slab(k, plateOf(0.476, 0.316, 0.016), 0.026, 0.0335, C.steel, 0.0015, [plateOf(0.456, 0.296, 0.012)]);
      k.box([-0.229, -0.149, -0.004], [0.229, 0.149, 0.003], C.bore);
      heads(k, [[-0.27, 0.15], [0.27, 0.15], [-0.27, -0.15], [0.27, -0.15]], 0.03, 0.008);
      for (const s of [-1, 1]) { k.box([s * 0.2215 - 0.0045, -0.112, 0.0], [s * 0.2215 + 0.0045, -0.09, 0.03], C.steel, 0.001); k.box([s * 0.281 - 0.013, -0.033, 0.026], [s * 0.281 + 0.013, 0.033, 0.045], C.gun, 0.003); }
      // The seat of the service plug.
      slab(k, plateOf(0.125, 0.085, 0.014, 0.17, -0.218), -0.03, 0.032, C.graph, 0.005);
      k.box([0.127, -0.243, 0.031], [0.213, -0.193, 0.034], C.bore, 0.001);
      name(k, 'РАЗЪЁМ', 0.1, 0.022, [0.055, -0.205, 0.0312], 'z', {bg: '#2c3238', fg: '#e6eaed'});
    });
    // The latches: thrown out over the bezel.
    const latches = [-1, 1].map((s) => {
      const g = B.group(B.root, [s * 0.287, 0, 0.043]);
      const m = B.mesh(`latch${s}`, (k) => {
        k.box([Math.min(0, -s * 0.092), -0.026, 0.0], [Math.max(0, -s * 0.092), 0.026, 0.013], C.orange, 0.004);
        for (let i = 0; i < 4; i++) k.box([-s * (0.03 + i * 0.012) - 0.002, -0.018, 0.012], [-s * (0.03 + i * 0.012) + 0.002, 0.018, 0.0155], C.graph, 0.001);
        k.add(tube([[0, -0.029, 0.004], [0, 0.029, 0.004]], 0.0075, 2, 12), C.steel);
        if (s > 0) { k.box([-0.152, -0.08, 0.002], [-0.07, 0.07, 0.0085], C.white, 0.003); for (const y of [-0.076, 0.066]) k.box([-0.15, y - 0.003, -0.004], [-0.072, y + 0.003, 0.004], C.graph, 0.001); } // the shield of the sockets
        k.add(tube([[-s * 0.012, -0.019, -0.004], [-s * 0.066, -0.019, -0.005], [-s * 0.074, 0, -0.005], [-s * 0.066, 0.019, -0.005], [-s * 0.012, 0.019, -0.004]], 0.0035, 26, 8), C.steel);
      }, g);
      grip.steps.push(B.hand(m, [-s * 0.07, 0, 0.012], 0.055));
      return g;
    });
    // The cassette: it slides, then tips its contents to the eyes, so far that its own front hides neither the fuse nor the keepers (tools/check-nodes.mjs).
    const slide = B.group(), tip = B.group(slide, PIVOT), body = B.group(tip, PIVOT.map((v) => -v));
    const front = B.mesh('front', (k) => {
      slab(k, plateOf(0.448, 0.288, 0.012), 0.004, 0.034, C.white, 0.004);
      k.box([-0.212, 0.09, 0.0335], [0.212, 0.0925, 0.0348], C.graph, 0.0005);
      for (const s of [-1, 1]) k.box([s * 0.209 - 0.009, -0.03, 0.033], [s * 0.209 + 0.009, 0.03, 0.041], C.gun, 0.002);
      name(k, 'БАТАРЕЯ', 0.158, 0.034, [-0.128, 0.114, 0.0348], 'z', {bg: '#e6eaed', size: 58});
      k.box([0.012, 0.0975, 0.0335], [0.133, 0.1305, 0.035], C.graph, 0.001); for (let i = 0; i < 5; i++) k.box([0.02 + i * 0.022, 0.104, 0.034], [0.037 + i * 0.022, 0.124, 0.0362], C.off, 0.0006);
      port(k, 0.172, 0.022, 0.034, false, [0, 0.03]); port(k, 0.172, -0.062, 0.034, true, [0, 0.03]);
      for (const y of [-0.005, -0.03]) k.box([-0.172, y - 0.004, 0.033], [0.09, y + 0.004, 0.0362], C.steel, 0.001);
      handle(k, [-0.175, 0.052, 0.034], [0.095, 0.052, 0.034], 0.042, 0.0095);
    }, body);
    const bars = B.mesh('bars', (k) => { for (let i = 0; i < 5; i++) k.box([0.021 + i * 0.022, 0.105, 0.036], [0.036 + i * 0.022, 0.123, 0.0372], C.mint, 0.0004); }, body);
    grip.steps.push(B.hand(front, [-0.04, 0.052, 0.076], 0.07));
    grip.a = B.hand(front, [0.172, 0.022, 0.038], 0.028); grip.b = B.hand(front, [0.172, -0.062, 0.038], 0.028);
    B.mesh('tray', (k) => {
      k.box([-0.2, -0.126, -0.335], [0.2, -0.118, 0.006], C.gun, 0.002);
      for (const s of [-1, 1]) { k.box([s * 0.203 - 0.004, -0.126, -0.335], [s * 0.203 + 0.004, -0.045, 0.006], C.gun, 0.002); k.box([s * 0.213 - 0.0055, -0.108, -0.335], [s * 0.213 + 0.0055, -0.094, 0.0], C.steel, 0.001); }
      k.box([-0.2, -0.126, -0.338], [0.2, -0.03, -0.331], C.gun, 0.002);
      k.box([-0.196, -0.118, -0.33], [0.196, -0.114, 0.004], C.dark, 0.001);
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
    const plug = B.group(), red = B.mesh('plug', (k) => {
      k.box([-0.039, -0.021, 0.0], [0.039, 0.021, 0.034], C.red, 0.006); k.box([-0.043, -0.0255, 0.012], [0.043, 0.0255, 0.02], C.graph, 0.003);
      handle(k, [-0.03, 0, 0.033], [0.03, 0, 0.033], 0.032, 0.0075, C.red, C.graph);
      for (const s of [-1, 0, 1]) k.box([s * 0.02 - 0.004, -0.01, -0.022], [s * 0.02 + 0.004, 0.01, 0.001], C.copper, 0.001);
    }, plug);
    grip.power = B.hand(red, [0, 0, 0.06], 0.055);
    const cord = new Cord(B.root, 0.008, C.cord);
    const pa = [0.108, -0.232, 0.012], pb = [0, 0, 0];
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
        plug.position.set(lerp(0.17, 0.205, fall), lerp(-0.218, -0.33, fall), 0.036 + out * 0.075 - fall * 0.045);
        plug.rotation.set(fall * 1.15, fall * 0.35, 0);
        pb[0] = plug.position.x - 0.03; pb[1] = plug.position.y + 0.01; pb[2] = plug.position.z + 0.012;
        cord.set(pa, pb, [-0.045, -0.05, 0.03], [-0.045, -0.035, 0.0]);
      },
      strip: {on: front, p: [-0.066, -0.085, 0.0346], w: 0.15, h: 0.03}, smoke: [0.05, 0.13, 0.05], spark: [-0.22, 0.0, 0.05],
    };
  },
};
