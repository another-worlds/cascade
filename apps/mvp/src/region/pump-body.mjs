// What makes the casing of the main pump a machine (region/pump.mjs): ribs, a
// cover, the housing of the impeller with its turning hub, the motor's fins
// and end bell, a name with a light under it, and the water's way for all to
// see: from the inlet to the filter, to the valve, to the tank, with a glass
// window on each leg where the water runs, crawls or stands. A clog, a stuck
// flap and a loose shaft look different there too, as in the needles.
import * as THREE from 'three';
import {P, Shape, Plates, ease, clamp} from './machine.mjs';

const Z = new THREE.Euler(), BACK = new THREE.Euler(0, Math.PI, 0);
const PIPE = 0.085, GLASS = 0.1;

/** From beside the filling bay over the yard (its paving lies lower) through the office to the desk. */
const YARD = -0.022;
export const WAY = {
  line: [[10.4, 13.4, YARD], [10.4, 2.4, YARD], [-58.3, 2.4, YARD], [-58.3, -3.2, YARD], [-58.3, -3.6, 0.007], [-58.3, -14.0], [-32.2, -14.0]],
  words: [['НАСОСНАЯ', 9.2, 11.2, 0, YARD + 0.001], ['НАСОСНАЯ', -20, 3.6, Math.PI / 2, YARD + 0.001], ['НАСОСНАЯ', -57.1, -12.9, 0, 0.0075], ['ПУЛЬТ НАСОСА', -36.4, -12.8, -Math.PI / 2, 0.0075]],
};

/** `x`: the middles of the hatches «Фильтр» and «Клапан», of the inlet and of the tank's glass; the rotor's window. */
export function pumpBody(group, x) {
  const s = new Shape(), plates = new Plates(2048, 1024);
  // The cover and the ribs of the casing.
  s.box('paint', P.light, [-38.25, 5.8, -21], [8.72, 0.16, 6.22], 0.04).box('paint', P.orange, [-38.25, 5.69, -17.985], [8.56, 0.05, 0.02], 0.004);
  for (const [z, k, list] of [[-17.96, 1, [-42.36, -36.25, -34.12]], [-24.04, -1, [-42.36, -40.3, -36.7, -34.12]]]) for (const rx of list) {
    s.box('paint', P.slate, [rx, 3.1, z], [0.15, 5.26, 0.1], 0.016);
    for (let y = 0.7; y < 5.6; y += 0.62) s.cyl('metal', P.steel, [rx, y, z + k * 0.055], 0.018, 0.016, 'z', {seg: 6, ch: 0.002});
  }
  s.box('paint', P.slate, [-38.25, 0.47, -17.965], [8.4, 0.14, 0.09], 0.016);
  // The impeller's housing: a turned cover on a ring of bolts.
  const IX = -39.15, IY = 1.5;
  s.cyl('paint', P.light, [IX, IY, -17.94], 0.7, 0.14, 'z', {seg: 64, ch: 0.03}).cyl('paint', 0xc3cad1, [IX, IY, -17.85], 0.52, 0.1, 'z', {seg: 56, ch: 0.04}).ring('metal', P.steel, [IX, IY, -17.862], 0.6, 0.012, 'z', {seg: 64});
  for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * Math.PI * 2; s.bolt([IX + Math.cos(a) * 0.635, IY + Math.sin(a) * 0.635, -17.866], 0.014); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; s.box('paint', 0xb7c0c8, [IX + Math.cos(a) * 0.36, IY + Math.sin(a) * 0.36, -17.8], [0.24, 0.045, 0.03], 0.01, new THREE.Euler(0, 0, a)); }
  s.ring('metal', P.iron, [IX, IY, -17.8], 0.2, 0.022, 'z', {seg: 40});
  plates.add('РАБОЧЕЕ КОЛЕСО', [IX, IY - 0.4, -17.797], Z, 0.46, 0.075, {bg: null, fg: '#39434c', size: 0.86, pxm: 1100});
  // The motor's plain body (machines.mjs) gets its port for the rotor's window,
  // cooling ribs on three sides, the fan's bell at the end and eyes to lift it.
  const [MX, MY, MZ] = x[4], front = -18.8, back = -23.2, end = -30.2, mid = -21, RIB = 0x2a7390;
  s.cyl('paint', P.slate, [MX, MY, front + 0.025], 0.47, 0.07, 'z', {seg: 56, ch: 0.02});
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2; s.bolt([MX + Math.cos(a) * 0.437, MY + Math.sin(a) * 0.437, front + 0.062], 0.012); }
  s.cyl('paint', P.light, [MX, MY, (front + MZ) / 2], 0.4, MZ - front - 0.02, 'z', {seg: 56, ch: 0.01}).cyl('metal', P.iron, [MX, MY, MZ - 0.03], 0.42, 0.05, 'z', {seg: 56, ch: 0.01});
  for (let y = 0.86; y < 3.1; y += 0.16) {
    if (y < 2.5) s.box('paint', RIB, [-32.1, y, front + 0.035], [3.3, 0.045, 0.09], 0.01);
    s.box('paint', RIB, [-32.1, y, back - 0.035], [3.3, 0.045, 0.09], 0.01).box('paint', RIB, [end + 0.035, y, mid], [0.09, 0.045, 3.9], 0.01);
  }
  s.cyl('paint', P.light, [end + 0.1, 1.95, mid], 1.1, 0.24, 'x', {seg: 72, ch: 0.045}).cyl('paint', P.dark, [end + 0.21, 1.95, mid], 0.86, 0.04, 'x', {seg: 64, ch: 0.008}).cyl('paint', P.orange, [end + 0.25, 1.95, mid], 0.13, 0.05, 'x', {seg: 32, ch: 0.015});
  for (const r of [0.26, 0.43, 0.6, 0.77]) s.ring('metal', P.steel, [end + 0.24, 1.95, mid], r, 0.013, 'x', {seg: 56, tube: 8});
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, y = Math.sin(a), z = Math.cos(a);
    if (i % 2 === 0) s.box('metal', P.steel, [end + 0.236, 1.95 + y * 0.48, mid + z * 0.48], [0.02, 0.03, 0.74], 0.004, new THREE.Euler(-a, 0, 0));
    s.bolt([end + 0.222, 1.95 + y * 0.98, mid + z * 0.98], 0.018, 'x');
  }
  s.box('paint', P.dark, [end + 0.015, 3.3, mid], [0.03, 0.3, 2.3], 0.008); plates.add('ДВИГАТЕЛЬ НАСОСА', [end + 0.0315, 3.3, mid], new THREE.Euler(0, Math.PI / 2, 0), 2.2, 0.24, {bg: null, fg: '#eef3f6', size: 0.86, pxm: 440});
  for (const ex of [-33.4, -30.8]) s.cyl('metal', P.iron, [ex, 3.62, mid], 0.07, 0.05, 'y', {seg: 24}).ring('metal', P.iron, [ex, 3.73, mid], 0.085, 0.022, 'x', {seg: 28});

  // ---- the water's way
  const y1 = 2.94, y2 = 2.42, y3 = 3.52, zf = -17.62, zb = -17.85, [xf, xv, xi, xt] = x;
  const box = (bx) => { s.box('paint', P.light, [bx, 2.4, -17.76], [0.62, 0.32, 0.44], 0.03); for (const i of [-1, 1]) for (const y of [2.29, 2.51]) s.bolt([bx + i * 0.26, y, -17.537], 0.012); };
  box(xf); box(xv);
  const flange = (p, axis) => { s.cyl('metal', P.iron, p, 0.128, 0.04, axis, {seg: 28}); };
  const pane = [[], [], []];
  /** A straight leg along x with windows at `w`. */
  const leg = (i, color, a, b, y, z, w) => {
    let at = a;
    for (const m of [...w, null]) {
      const to = m == null ? b : m - 0.3;
      if (to - at > 0.02) s.cyl('paint', color, [(at + to) / 2, y, z], PIPE, to - at, 'x', {seg: 24, ch: 0.002});
      if (m == null) break;
      for (const e of [-0.3, 0.3]) flange([m + e, y, z], 'x');
      for (let k = 0; k < 4; k++) { const q = (k + 0.5) / 4 * Math.PI * 2; s.cyl('metal', P.steel, [m, y + Math.sin(q) * 0.112, z + Math.cos(q) * 0.112], 0.009, 0.6, 'x', {seg: 8, ch: 0.001}); }
      pane[i].push([m, y, z]);
      at = m + 0.3;
    }
  };
  const bend = (color, pts) => s.pipe('paint', color, pts, PIPE, {bend: 0.15, seg: 24});
  // Before the filter: from the inlet's riser over the valve to the filter's box.
  leg(0, P.blue, xf - 0.05, xi - 0.2, y1, zf, [-39.7, -36.55]);
  bend(P.blue, [[xi - 0.22, y1, zf], [xi, y1, zf], [xi, y1 - 0.3, zf]]);
  bend(P.blue, [[xf - 0.03, y1, zf], [xf - 0.25, y1, zf], [xf - 0.25, 2.54, zf]]); flange([xf - 0.25, 2.575, zf], 'y');
  // After it: to the valve's box.
  leg(1, P.light, xf + 0.3, xv - 0.3, y2, zf, [-39.15]); flange([xf + 0.33, y2, zf], 'x'); flange([xv - 0.33, y2, zf], 'x');
  // And out: up and over to the tank.
  bend(P.blue, [[xv + 0.1, 2.54, zb], [xv + 0.1, y3, zb], [xv + 0.42, y3, zb]]); flange([xv + 0.1, 2.575, zb], 'y');
  leg(2, P.blue, xv + 0.4, xt - 0.2, y3, zb, [-35.75]);
  bend(P.blue, [[xt - 0.22, y3, zb], [xt, y3, zb], [xt, 3.0, zb]]);
  for (const [t, px, py, pz] of [['ДО ФИЛЬТРА', -38.1, y1 + 0.17, zf], ['ПОСЛЕ ФИЛЬТРА', -39.15, y2 + 0.19, zf], ['В БАК', -36.6, y3 + 0.17, zb]]) { s.box('paint', P.slate, [px, py, pz + 0.05], [0.66, 0.13, 0.014], 0.006); plates.add(t, [px, py, pz + 0.0585], Z, 0.62, 0.105, {bg: '#e9edf0', size: 0.66}); }
  for (const px of [-38.7, -35.6]) s.box('paint', P.slate, [px, y1 - 0.11, zf - 0.16], [0.05, 0.06, 0.4], 0.008);

  // The name over it all, on both sides, and the light that tells its state.
  for (const [z, rot, nx] of [[-17.93, Z, -38.22], [-24.07, BACK, -38.5]]) {
    const k = rot === Z ? 1 : -1;
    s.box('paint', P.dark, [nx, 4.68, z - k * 0.02], [3.6, 0.74, 0.06], 0.02);
    for (const i of [-1, 1]) for (const y of [4.4, 4.96]) s.cyl('metal', P.steel, [nx + i * 1.71, y, z + k * 0.014], 0.02, 0.016, 'z', {seg: 6, ch: 0.002});
    plates.add('ГЛАВНЫЙ НАСОС', [nx, 4.78, z + k * 0.0125], rot, 3.3, 0.4, {bg: null, fg: '#eef3f6', size: 0.92, pxm: 440});
    plates.add('«Ледник» · вода района', [nx, 4.475, z + k * 0.0125], rot, 3.3, 0.17, {bg: null, fg: '#9fb4bf', size: 0.88, pxm: 440, weight: 600});
  }
  group.add(s.build('pump-dress'), plates.build('pump-dress-text'));

  const bar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.05, 0.05), new THREE.MeshBasicMaterial({color: 0xff5a3a, toneMapped: false}));
  bar.position.set(-38.22, 4.26, -17.92); bar.name = 'pump-state';
  const bar2 = bar.clone(); bar2.position.set(-38.5, 4.26, -24.08);
  group.add(bar, bar2);

  // The hub behind the housing turns with the rotor.
  const hub = new Shape().cyl('metal', P.steel, [0, 0, 0], 0.17, 0.06, 'z', {seg: 40, ch: 0.02}).box('paint', P.orange, [0.09, 0, 0.034], [0.13, 0.03, 0.014], 0.006).box('paint', P.dark, [-0.09, 0, 0.034], [0.13, 0.03, 0.014], 0.006).build('pump-hub');
  hub.position.set(IX, IY, -17.79); group.add(hub);

  // The windows: water with bubbles that run with it, and the glass over them.
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#1f8fcb'; c.fillRect(0, 0, 256, 64);
  c.fillStyle = '#57c1ef'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(20 + i * 51, 12 + (i * 29) % 44, 22, 5, 0.12, 0, 7); c.fill(); }
  c.fillStyle = '#d9f5ff'; for (let i = 0; i < 26; i++) { const r = 1.6 + (i * 7 % 5) * 0.8; c.beginPath(); c.arc((i * 61) % 256, (i * 23) % 64, r, 0, 7); c.fill(); }
  const runs = pane.map((list, i) => {
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({map: tex, toneMapped: false});
    for (const p of list) {
      const m = new THREE.Mesh(CORE, mat); m.position.set(...p); m.name = `pump-water-${i}`; group.add(m);
      const o = new THREE.Mesh(TUBE, GLASSY); o.position.set(...p); o.renderOrder = 3; o.name = 'pump-window'; group.add(o);
    }
    return {tex, mat, full: 0, v: 0};
  });
  const dark = new THREE.Color(0x24323a), full = new THREE.Color(0xffffff), col = new THREE.Color();

  return {
    /** The windows of the three legs, and how full and fast the water is in one. */
    panes: pane,
    flow: (i) => ({full: runs[i].full, v: runs[i].v}),
    /** The state of the machine each frame: `p` as the core tells it. */
    animate(p, dt, spin) {
      hub.rotation.z = -spin;
      const g = p.gauges, turn = p.spin, run = p.works ? (p.bypass ? 0.4 : 1) : 0;
      // How the water goes: at once when all is sound; behind a clog, a flap or a loose shaft it crawls.
      const sound = p.works && !p.bypass, move = sound ? 1 : turn * (g[4] > 7 ? 0.05 : g[3] > 6 ? 0.1 : g[0] > 3.4 ? 0.22 : p.bypass ? 0.4 : 0.6);
      const want = [[clamp(g[0] / 3), move], [clamp(g[1] / 2.8), move], [sound ? 1 : run ? 0.6 : 0, move]];
      runs.forEach((r, i) => {
        r.full = ease(r.full, want[i][0], dt, 2.2 - i * 0.5); r.v = ease(r.v, want[i][1], dt, 2.5);
        r.tex.offset.x -= dt * r.v * 1.9;
        r.mat.color.copy(dark).lerp(full, r.full * (0.62 + 0.38 * r.v));
      });
      const k = p.works ? (p.bypass ? 0xffb53d : 0x4fd6ff) : p.trip ? 0xff4a3a : p.lever ? 0xffb53d : p.main ? 0xff7a4a : 0x5b6670;
      bar.material.color.lerp(col.setHex(k), 1 - Math.exp(-dt * 6));
    },
  };
}
const CORE = new THREE.CylinderGeometry(0.07, 0.07, 0.56, 24, 1, true).rotateZ(Math.PI / 2);
// The texture runs along the pipe.
{ const uv = CORE.attributes.uv; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); uv.setXY(i, uv.getY(i) * 1.1, u * 2); } }
const TUBE = new THREE.CylinderGeometry(GLASS, GLASS, 0.57, 28, 1, true).rotateZ(Math.PI / 2);
const GLASSY = new THREE.MeshStandardMaterial({color: 0xdff2fb, transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false});
