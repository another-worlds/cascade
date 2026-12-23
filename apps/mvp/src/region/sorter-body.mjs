// The bodies of the sorting line of «Перевал» (region/sorter.mjs): rails,
// rollers and belts, the scanner's gate, the scales, the turntable with the
// gantry of its arm, the readers and the signs of the three roads, the
// console with its buttons and screen, the table's sign; and the parts that
// move: the arm, the rubber, the lamps, the boxes of the parcels.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {FONT} from '../places.mjs';
import {P, Shape, Plates, sheet, material, floorLine} from './machine.mjs';

/** What a parcel stands on. */
export const TOP = 0.957;
/** Small, middle and heavy boxes: x, y, z. */
export const SIZES = [[0.46, 0.42, 0.62], [0.56, 0.5, 0.8], [0.76, 0.62, 1.02]];
/** The colours of the three roads. */
export const LANES = {a: {color: 0x4aa3ff, css: '#4aa3ff', dim: 0x27425c}, b: {color: 0xffb53d, css: '#ffb53d', dim: 0x5c4722}, c: {color: 0xb78cff, css: '#b78cff', dim: 0x463a5c}};
const E = (x = 0, y = 0, z = 0) => new THREE.Euler(x, y, z);
const geoOf = (shape) => shape.build('p').children[0].geometry;

/** Everything that stands, and the buttons: {caps, SC}. */
export function sorterBody({d, group, at, along, short, K}) {
  const s = new Shape(), plates = new Plates(2048, 2048), B = d.belts;
  const size = (k, l, h, w) => (along(k) === 'x' ? [l, h, w] : [w, h, l]);
  for (const k of ['in', ...K]) {
    const L = B[k].len, color = k === 'in' ? P.orange : LANES[k].color;
    for (const e of [-1, 1]) {
      s.box('paint', P.slate, at(k, L / 2, e * 0.665, 0.955), size(k, L, 0.13, 0.075), 0.012);
      s.box('paint', color, at(k, L / 2, e * 0.705, 0.985), size(k, L, 0.022, 0.006), 0);
      for (let q = 0.6; q < L; q += 1.6) s.bolt(at(k, q, e * 0.665, 1.02), 0.011, 'y');
    }
    s.box('soft', P.black, at(k, L / 2, 0, 0.903), size(k, L, 0.012, 1.26), 0);
    // The hood at the far end: strips of rubber, the parcels come and go there.
    const q = k === 'in' ? 0.35 : L - 0.35, face = k === 'in' ? q + 0.49 : q - 0.49;
    for (const e of [-1, 1]) s.box('paint', P.light, at(k, q, e * 0.78, 1.0), size(k, 1.0, 2.0, 0.1), 0.02);
    s.box('paint', P.light, at(k, q, 0, 2.05), size(k, 1.0, 0.16, 1.66), 0.03);
    s.box('paint', color, at(k, q, 0, 2.15), size(k, 1.0, 0.03, 1.66), 0.006);
    s.box('soft', P.black, at(k, k === 'in' ? 0.3 : L - 0.3, 0, 1.45), size(k, 0.5, 1.1, 1.46), 0);
    for (let i = 0; i < 9; i++) s.box('soft', i % 2 ? 0x2b3035 : 0x202428, at(k, face, (i - 4) * 0.16, 1.55), size(k, 0.012, 0.86, 0.15), 0.002);
  }
  const gx = d.turn[0], gz = d.turn[2], zs = B.in.from[2] - d.stop, sz = B.in.from[2] - d.scan;
  // The scales at the light: a bare deck with its frame.
  s.box('metal', P.steel, [gx, 0.95, zs], [1.2, 0.02, 1.12], 0.004);
  for (const e of [-1, 1]) s.box('paint', P.yellow, [gx, 0.952, zs + e * 0.58], [1.2, 0.02, 0.03], 0);
  // The turntable: a steel deck of ball rollers in a ring.
  s.cyl('metal', P.iron, [gx, 0.925, gz], 1.42, 0.04, 'y', {seg: 72}).ring('paint', P.yellow, [gx, 0.945, gz], 1.44, 0.018, 'y', {seg: 72, tube: 8});
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) if (i * i + j * j < 42) s.cyl('metal', P.steel, [gx + i * 0.2, 0.949, gz + j * 0.2], 0.034, 0.016, 'y', {seg: 10, ch: 0.006});
  // The gantry of the arm: two frames across the belts and a beam.
  for (const x of [gx - 1.78, gx + 1.78]) {
    for (const z of [gz - 0.95, gz + 0.95]) s.box('paint', P.light, [x, 1.22, z], [0.12, 2.44, 0.12], 0.018).box('metal', P.iron, [x, 0.02, z], [0.26, 0.04, 0.26], 0.006).bolt([x + 0.09, 0.045, z + 0.09], 0.012, 'y').bolt([x - 0.09, 0.045, z - 0.09], 0.012, 'y');
    s.box('paint', P.light, [x, 2.42, gz], [0.14, 0.14, 2.04], 0.02);
  }
  s.box('paint', P.orange, [gx, 2.56, gz], [3.8, 0.17, 0.2], 0.025);
  for (const e of [-1, 1]) s.box('metal', P.steel, [gx, 2.462, gz + e * 0.06], [3.7, 0.03, 0.03], 0.004);
  // The scanner's gate over the rollers.
  for (const e of [-1, 1]) s.box('paint', P.light, [gx + e * 0.94, 1.12, sz], [0.2, 2.24, 0.34], 0.03).box('lit', P.cyan, [gx + e * 0.837, 1.5, sz], [0.008, 1.0, 0.03], 0);
  s.box('paint', P.light, [gx, 2.3, sz], [2.1, 0.3, 0.42], 0.04).box('paint', P.dark, [gx, 2.135, sz], [1.7, 0.05, 0.2], 0.01);
  for (const [z, r] of [[0.214, 0], [-0.214, Math.PI]]) plates.add('СКАНЕР', [gx, 2.3, sz + z], E(0, r, 0), 1.1, 0.19, {bg: '#15191d', fg: '#4fd6ff', pxm: 420, size: 0.74});
  // The readers over the outgoing belts.
  for (const k of K) {
    for (const e of [-1, 1]) s.box('paint', P.slate, at(k, d.reader, e * 0.84, 1.0), size(k, 0.1, 2.0, 0.1), 0.014);
    s.box('paint', P.slate, at(k, d.reader, 0, 2.02), size(k, 0.16, 0.14, 1.82), 0.02);
    { const c = at(k, d.reader, 0, 2.24); s.cyl('paint', P.dark, [c[0], c[1], c[2] - 0.035], 0.165, 0.1, 'z', {seg: 36}).ring('metal', P.steel, [c[0], c[1], c[2] + 0.014], 0.135, 0.012, 'z', {seg: 36}); }
  }
  // Signs of the three roads, seen from the post.
  const SIGN = {a: [[-0.6, 3.1, -34.25], 0.12], b: [[gx, 4.15, -35.6], 0], c: [[10.4, 3.5, -34.3], -0.55]};
  for (const k of K) {
    const [c, yaw] = SIGN[k], rot = E(0, yaw, 0), b = B[k];
    s.at(c, rot).box('paint', P.dark, [0, 0, -0.05], [2.9, 1.16, 0.08], 0.03).box('paint', LANES[k].color, [0, -0.555, -0.004], [2.8, 0.03, 0.02], 0.004);
    for (const x of [-1.1, 1.1]) s.box('paint', P.slate, [x, -c[1] / 2, -0.13], [0.09, c[1] + 0.8, 0.09], 0.012);
    s.at();
    plates.cell(c, rot, 2.78, 1.02, 330, (gg, W, H) => {
      gg.fillStyle = LANES[k].css; gg.beginPath(); gg.roundRect(8, 8, H - 16, H - 16, 26); gg.fill();
      gg.fillStyle = '#10151a'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.font = `800 ${H * 0.86}px ${FONT}`; gg.fillText(b.mark, H / 2, H * 0.53);
      gg.textAlign = 'left'; gg.fillStyle = '#9fb1bc'; gg.font = `600 ${H * 0.17}px ${FONT}`; gg.fillText(b.road, H + 22, H * 0.15);
      gg.fillStyle = '#ffffff';
      rowsOf(b.to.map(short)).forEach((t, i) => { const px = H * 0.27; gg.font = `700 ${px}px ${FONT}`; const w = gg.measureText(t).width, max = W - H - 34; if (w > max) gg.font = `700 ${px * max / w}px ${FONT}`; gg.fillText(t, H + 22, H * (0.45 + i * 0.32)); });
    });
  }
  // The table of returns: its sign to both sides.
  const T = d.table;
  for (const e of [-1, 1]) s.box('paint', P.slate, [T[0] + e * 0.85, 1.2, T[2] - 0.66], [0.05, 0.86, 0.05], 0.008);
  s.box('paint', P.dark, [T[0], 1.62, T[2] - 0.66], [2.0, 0.5, 0.05], 0.02);
  for (const [z, r] of [[-0.632, 0], [-0.688, Math.PI]]) plates.add('СТОЛ ВОЗВРАТА', [T[0], 1.62, T[2] + z], E(0, r, 0), 1.94, 0.44, {bg: '#c93a2c', fg: '#ffffff', pxm: 420, size: 0.4, sub: 'масса не сходится · течёт', r: 0.08});

  // The console: a wide sloped desk with three buttons and the start.
  const CX = d.console[0], CY = 1.13, CZ = -31.0, desk = E(-Math.PI / 2 + 0.46, 0, 0);
  const BX = {start: -0.95, a: -0.33, b: 0.28, c: 0.89}, BYL = -0.075;
  const onDesk = (x, y, z = 0) => { const v = new THREE.Vector3(x, y, z).applyEuler(desk); return [CX + v.x, CY + v.y, CZ + v.z]; };
  s.box('paint', P.light, [CX, 0.98, -31.02], [2.46, 0.2, 0.62], 0.03);
  s.at([CX, CY, CZ], desk);
  s.box('paint', P.light, [0, 0, -0.045], [2.5, 0.66, 0.08], 0.03).box('paint', P.dark, [0, 0, 0], [2.4, 0.58, 0.02], 0.012);
  for (const x of [-1.21, 1.21]) for (const y of [-0.29, 0.29]) s.bolt([x, y, -0.002], 0.01);
  for (const k of K) s.box('paint', P.black, [BX[k], BYL, 0.012], [0.33, 0.27, 0.02], 0.014).box('paint', LANES[k].color, [BX[k], 0.255, 0.012], [0.54, 0.014, 0.012], 0.002);
  s.cyl('paint', P.yellow, [BX.start, BYL, 0.014], 0.125, 0.018, 'z', {seg: 40}).ring('metal', P.steel, [BX.start, BYL, 0.024], 0.098, 0.008, 'z', {seg: 40});
  s.at();
  for (const k of K) {
    plates.cell(onDesk(BX[k], 0.158, 0.0125), desk, 0.56, 0.155, 900, (gg, W, H) => {
      gg.fillStyle = '#e9edf0'; gg.beginPath(); gg.roundRect(1, 1, W - 2, H - 2, 16); gg.fill();
      gg.fillStyle = '#10151a'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
      rowsOf(B[k].to.map(short)).forEach((t, i) => { const px = 58; gg.font = `700 ${px}px ${FONT}`; const w = gg.measureText(t).width; if (w > W - 26) gg.font = `700 ${px * (W - 26) / w}px ${FONT}`; gg.fillText(t, W / 2, H * (0.29 + i * 0.44)); });
    });
  }
  plates.cell(onDesk(BX.start, 0.158, 0.0125), desk, 0.42, 0.155, 900, (gg, W, H) => { gg.fillStyle = '#e9edf0'; gg.beginPath(); gg.roundRect(1, 1, W - 2, H - 2, 16); gg.fill(); gg.fillStyle = '#10151a'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.font = `700 56px ${FONT}`; gg.fillText('НАЧАТЬ', W / 2, H * 0.29); gg.fillText('СМЕНУ', W / 2, H * 0.73); });
  // The screen on two posts.
  const SC = [CX, 1.83, -31.44], tilt = E(-0.1, 0, 0);
  for (const x of [-0.7, 0.7]) s.box('paint', P.slate, [CX + x, 1.3, -31.5], [0.08, 0.5, 0.06], 0.012);
  s.at(SC, tilt).box('paint', P.light, [0, 0, -0.05], [SW + 0.12, SH + 0.12, 0.09], 0.035).box('paint', P.black, [0, 0, -0.004], [SW + 0.04, SH + 0.04, 0.012], 0.01).at();
  // The light at the stop and the scales' dial.
  s.box('paint', P.slate, [5.16, 1.2, zs - 0.62], [0.07, 1.0, 0.07], 0.01).box('paint', P.dark, [5.16, 1.82, zs - 0.62], [0.2, 0.46, 0.13], 0.03);
  s.box('paint', P.light, [5.2, 1.13, zs], [0.09, 0.24, 0.66], 0.025);
  group.add(s.build('sorter-body'), plates.build('sorter-plates'));

  // The three buttons and the start: caps of their own, they go down.
  const caps = {};
  for (const k of [...K, 'start']) {
    const o = new THREE.Group(), color = k === 'start' ? 0x3fcf7a : LANES[k].color;
    const mat = new THREE.MeshStandardMaterial({color, roughness: 0.35, metalness: 0, emissive: color, emissiveIntensity: 0.35});
    const cap = k === 'start' ? new Shape().cyl('paint', 0xffffff, [0, 0, 0.022], 0.088, 0.045, 'z', {seg: 40, ch: 0.01}) : new Shape().box('paint', 0xffffff, [0, 0, 0.02], [0.27, 0.21, 0.05], 0.018);
    const mesh = new THREE.Mesh(geoOf(cap), mat); mesh.name = `sorter-cap-${k}`;
    o.add(mesh);
    if (k !== 'start') {
      const f = sheet(`sorter-letter-${k}`, 0.2, 0.17, 200, {lit: false, transparent: true});
      f.mesh.material.depthWrite = false; f.mesh.material.emissiveIntensity = 0;
      f.paint((gg, W, H) => { gg.clearRect(0, 0, W, H); gg.fillStyle = '#10151a'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.font = `800 ${H * 0.98}px ${FONT}`; gg.fillText(B[k].mark, W / 2, H * 0.55); });
      f.mesh.position.z = 0.0465; o.add(f.mesh);
    }
    const p = onDesk(BX[k], BYL, 0.02);
    o.position.set(...p); o.rotation.copy(desk);
    group.add(o);
    caps[k] = {o, mat, down: 0, at: p, base: new THREE.Vector3(...p), n: new THREE.Vector3(0, 0, 1).applyEuler(desk)};
  }
  // The way from the board of the lobby to the post: a yellow line, a word where one turns.
  const way = floorLine('sorter-way', WAY), words = new Plates(1024, 384);
  for (const [x, z, yaw] of [[-58.0, -19.0, 0], [-53.4, -17.05, -Math.PI / 2], [-44.6, -14.05, -Math.PI / 2], [-18, -14.05, -Math.PI / 2], [3.55, -18.2, 0]]) words.add('СОРТИРОВКА', [x, 0.0075, z], E(-Math.PI / 2, 0, yaw), 2.3, 0.42, {bg: null, fg: '#f2c230', pxm: 200, size: 0.86});
  group.add(way.mesh, words.build('sorter-way-words'));
  // Light over the post, the turntable and the table.
  for (const [p, power, reach] of [[[3.6, 3.4, -30.0], 12, 8], [[gx, 3.3, -33.0], 14, 8], [[-0.6, 2.8, -28.4], 7, 6]]) { const o = new THREE.PointLight(0xf2f8ff, power, reach, 2); o.position.set(...p); group.add(o); }
  return {caps, SC, way};
}
/** From under the board through the lobby's door along the docks to the post's field, [x, z]. */
export const WAY = [[-59.6, -21.2], [-59.6, -18.4], [-51.4, -18.4], [-51.4, -15.4], [2.2, -15.4], [2.2, -26.1]];
const SW = 1.8, SH = 0.72;
/** Four names in two rows, one or two in as many. */
const rowsOf = (n) => (n.length > 2 ? [n.slice(0, 2).join(' · '), n.slice(2).join(' · ')] : n);

/** What moves or glows. */
export function sorterParts({d, group, at, K, MAX, SC, zs, sz, gx, gz}) {
  const B = d.belts, m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), col = new THREE.Color();
  // The rollers under the incoming parcels.
  const nR = Math.floor((d.stop - 1.6) / 0.155);
  const rollers = new THREE.InstancedMesh(geoOf(new Shape().cyl('metal', P.steel, [0, 0, 0], 0.05, 1.22, 'x', {seg: 14, ch: 0.004}).cyl('metal', P.iron, [0.42, 0, 0], 0.0525, 0.1, 'x', {seg: 14, ch: 0.004})), material('metal'), nR);
  for (let i = 0; i < nR; i++) rollers.setMatrixAt(i, m4.makeTranslation(gx, 0.903, B.in.from[2] - 0.95 - i * 0.155));
  rollers.name = 'sorter-rollers'; rollers.frustumCulled = false; group.add(rollers);
  // The outgoing belts: one rubber with chevrons that runs.
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d', {willReadFrequently: true});
  c.fillStyle = '#23272b'; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#2f353a'; c.lineWidth = 3; for (let y = 8; y < 256; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
  c.strokeStyle = '#66717a'; c.lineWidth = 13; c.beginPath(); c.moveTo(92, 150); c.lineTo(128, 112); c.lineTo(164, 150); c.stroke();
  const rubber = new THREE.CanvasTexture(cv); rubber.colorSpace = THREE.SRGBColorSpace; rubber.wrapS = rubber.wrapT = THREE.RepeatWrapping; rubber.anisotropy = 8;
  const pos = [], uv = [], nor = [];
  for (const k of K) {
    const L = B[k].len, p4 = [at(k, 0, -0.62, TOP - 0.002), at(k, 0, 0.62, TOP - 0.002), at(k, L, 0.62, TOP - 0.002), at(k, L, -0.62, TOP - 0.002)], u4 = [[0, 0], [1, 0], [1, L / 1.24], [0, L / 1.24]];
    for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p4[i]); uv.push(...u4[i]); nor.push(0, 1, 0); }
  }
  const belts = new THREE.Mesh(buffer(pos, nor, uv), new THREE.MeshStandardMaterial({map: rubber, roughness: 0.85, metalness: 0, side: THREE.DoubleSide}));
  belts.name = 'sorter-belts'; group.add(belts);
  // The arm: a carriage on the beam with a paddle that comes down and pushes.
  const arm = new Shape().box('paint', P.dark, [0, 0, 0], [0.34, 0.14, 0.34], 0.025).box('metal', P.steel, [0, -0.09, 0], [0.24, 0.05, 0.24], 0.01).build('sorter-arm');
  arm.position.set(gx + 1.32, 2.4, gz);
  const pad = new Shape().box('metal', P.steel, [0, 0.52, 0], [0.07, 0.95, 0.07], 0.01).box('paint', P.orange, [0, -0.02, 0], [0.07, 0.4, 1.0], 0.025);
  for (const e of [-1, 1]) pad.box('soft', P.rubber, [e * 0.045, -0.02, 0], [0.03, 0.34, 0.94], 0.01).bolt([0.04, 0.12, e * 0.3], 0.013, 'x');
  const paddle = pad.build('sorter-paddle');
  arm.add(paddle); group.add(arm);
  const screen = sheet('sorter-screen', SW, SH, 1800);
  screen.mesh.position.set(...SC); screen.mesh.rotation.set(-0.1, 0, 0); screen.mesh.translateZ(0.004);
  const scale = sheet('sorter-scale', 0.58, 0.18, 512);
  scale.mesh.position.set(5.152, 1.13, zs); scale.mesh.rotation.set(0, -Math.PI / 2, 0);
  group.add(screen.mesh, scale.mesh);
  // The curtain of light of the scanner.
  const glow = (opacity) => new THREE.MeshBasicMaterial({color: 0xff4040, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.022), glow(0.85)), veil = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.14), glow(0.08));
  curtain.position.set(gx, 1.5, sz); veil.position.set(gx, 1.53, sz); curtain.name = veil.name = 'sorter-scan'; curtain.renderOrder = veil.renderOrder = 4;
  group.add(curtain, veil);
  // Lamps: the light at the stop (to the post and along the rollers), a reader on each belt.
  const R = (k) => at(k, d.reader, 0, 2.24), z0 = zs - 0.62;
  const LAMPS = [[[5.055, 1.93, z0], -Math.PI / 2, 0.078], [[5.055, 1.71, z0], -Math.PI / 2, 0.078], [[5.16, 1.93, z0 + 0.068], 0, 0.06], [[5.16, 1.71, z0 + 0.068], 0, 0.06], ...K.map((k) => [[R(k)[0], 2.24, R(k)[2] + 0.02], 0, 0.12])];
  const lamps = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28), new THREE.MeshBasicMaterial({toneMapped: false, side: THREE.DoubleSide}), LAMPS.length);
  LAMPS.forEach(([p, yaw, r], i) => { lamps.setMatrixAt(i, m4.compose(new THREE.Vector3(...p), q4.setFromEuler(E(0, yaw, 0)), new THREE.Vector3(r, r, 1))); lamps.setColorAt(i, col.set(0x4a545c)); });
  lamps.name = 'sorter-lamps'; lamps.frustumCulled = false; group.add(lamps);
  // The parcels: three boxes and a coloured band by the good.
  const boxes = SIZES.map(([x, y, z], i) => {
    const body = new Shape(), band = new Shape();
    body.box('paint', i === 2 ? 0xaeb6bd : 0xe3ded2, [0, y / 2, 0], [x, y, z], 0.028).box('paint', 0x8d8a82, [0, y * 0.93, 0], [x + 0.006, 0.008, z + 0.006], 0);
    for (const e of [-1, 1]) {
      body.box('paint', P.dark, [0, y * 0.72, e * (z / 2 + 0.001)], [x * 0.36, 0.045, 0.012], 0.005);
      if (i === 2) for (const q of [-1, 1]) for (const h of [0.05, y - 0.05]) body.box('paint', P.slate, [e * (x / 2 - 0.04), h, q * (z / 2 - 0.04)], [0.1, 0.1, 0.1], 0.02);
      band.box('paint', 0xffffff, [0, y / 2, e * z * 0.42], [x + 0.008, y + 0.008, 0.045], 0.006);
    }
    const mk = (sh, name) => { const o = new THREE.InstancedMesh(geoOf(sh), material('paint'), MAX); o.name = `sorter-parcel-${name}`; o.frustumCulled = false; o.count = 0; group.add(o); return o; };
    const out = {body: mk(body, `${i}`), band: mk(band, `${i}-band`)};
    for (let j = 0; j < MAX; j++) out.band.setColorAt(j, col.set(0xffffff));
    return out;
  });
  return {rubber, arm, paddle, screen, scale, curtain, veil, lamps, boxes};
}
function buffer(pos, nor, uv) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** The parcel nobody ordered: a dark case with corners of brass, a seal and no label. */
export function prizeBody() {
  const s = new Shape(), [x, y, z] = [0.5, 0.29, 0.36];
  s.box('paint', 0x2f353c, [0, y / 2, 0], [x, y, z], 0.022).box('soft', P.black, [0, y * 0.7, 0], [x + 0.003, 0.007, z + 0.003], 0.002);
  for (const i of [-1, 1]) for (const k of [-1, 1]) for (const h of [0.026, y - 0.026]) s.box('metal', P.brass, [i * (x / 2 - 0.028), h, k * (z / 2 - 0.028)], [0.062, 0.058, 0.062], 0.012);
  for (const i of [-1, 1]) { s.box('metal', P.steel, [i * 0.12, y * 0.68, z / 2 + 0.006], [0.05, 0.075, 0.016], 0.005).box('metal', P.iron, [i * 0.12, y * 0.62, z / 2 + 0.013], [0.032, 0.02, 0.012], 0.004); s.box('paint', P.dark, [i * (x / 2 + 0.003), y * 0.55, 0], [0.012, 0.04, 0.15], 0.005); }
  s.box('paint', P.red, [0, y * 0.68, z / 2 + 0.004], [0.075, 0.075, 0.008], 0.004).box('paint', 0xe0b44c, [0, y * 0.68, z / 2 + 0.0085], [0.036, 0.036, 0.004], 0.002, E(0, 0, Math.PI / 4));
  s.box('paint', 0x3a4149, [0, y + 0.002, 0], [x * 0.7, 0.008, z * 0.56], 0.004);
  return s.build('sorter-prize');
}

/**
 * The water of a leaking parcel in the box's own measure (1 × 1 × 1 on its
 * foot): runs down two sides from under the lid, over the labels too; a pool
 * round the foot, more of it on the post's side.
 */
export function leakWater(n) {
  const mat = new THREE.MeshStandardMaterial({color: 0x5fa9cc, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4});
  const run = (c, top, w) => {
    const s = new THREE.Shape();
    s.moveTo(c - w * 0.5, top); s.quadraticCurveTo(c - w * 0.15, top * 0.6, c - w * 0.6, top * 0.3); s.quadraticCurveTo(c - w * 0.85, 0.05, c - w * 0.7, 0);
    s.lineTo(c + w * 0.8, 0); s.quadraticCurveTo(c + w * 0.9, 0.08, c + w * 0.45, top * 0.34); s.quadraticCurveTo(c + w * 0.2, top * 0.7, c + w * 0.5, top); s.closePath();
    return s;
  };
  const side = new THREE.ShapeGeometry([run(-0.36, 0.86, 0.05), run(-0.27, 0.86, 0.075), run(0.31, 0.62, 0.06)], 6).rotateY(-Math.PI / 2).translate(-0.518, 0, 0);
  const end = new THREE.ShapeGeometry([run(-0.39, 0.86, 0.08), run(0.35, 0.7, 0.1)], 6).translate(0, 0, 0.52);
  const pool = new THREE.Shape(), P2 = [];
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = 1 + 0.06 * Math.sin(3 * a + 0.4) + 0.045 * Math.sin(7 * a); P2.push(new THREE.Vector2(0.92 * r * Math.sign(c) * Math.abs(c) ** 0.8 - 0.1, 0.8 * r * Math.sign(s) * Math.abs(s) ** 0.8)); }
  pool.setFromPoints(P2);
  const make = (geo, name) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.count = 0; m.frustumCulled = false; m.renderOrder = 2; m.userData.noCast = true; return m; };
  return {runs: make(mergeGeometries([side, end]), 'sorter-leak'), pool: make(new THREE.ShapeGeometry(pool).rotateX(-Math.PI / 2), 'sorter-pool')};
}
const LABELS = [];
/** The label's three quads: the side to the post, the side to the table's belt, the top. */
export function labelGeo(i) {
  if (LABELS[i]) return LABELS[i];
  const [x, y, z] = SIZES[i], pos = [], uv = [], nor = [], k = 0.594, e = 0.0055;
  const quad = (c, u, v, n, w) => {
    for (const [a, b, s, t] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, -1, 0, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { pos.push(...c.map((q, j) => q + u[j] * a * w / 2 + v[j] * b * w * k / 2)); uv.push(s, t); nor.push(...n); }
  };
  quad([-x / 2 - e, y * 0.48, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0], Math.min(z * 0.74, y * 0.84 / k));
  quad([0, y * 0.38, z / 2 + 0.009], [1, 0, 0], [0, 1, 0], [0, 0, 1], Math.min(x * 0.9, y * 0.66 / k));
  quad([0, y + e, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0], Math.min(z * 0.74, x * 0.9 / k));
  return (LABELS[i] = buffer(pos, nor, uv));
}
export const labelMat = (tex) => new THREE.MeshStandardMaterial({map: tex, transparent: true, roughness: 0.6, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
