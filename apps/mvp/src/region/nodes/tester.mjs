// The tester of the one who mends: his own instrument on a magnet foot, hung
// beside a mechanism while he works at it. On its screen: what is wrong, the
// two readings against their norms and the next move (BODY-3: an interface is
// a thing in the world). Two probes on cables go to the sockets and stay
// there; on the magnet shelf under it lie the units that are out; at its
// sides are the roll of tape for a patch and the workshop's order for a whole
// new unit.
import {THREE, C, PI, FONT, Cord, geo, plateOf, slab, lathe, tube, ring, print, solid, lit, lerp, ease, clamp} from './common.mjs';
import {plate} from '../forge/kit.mjs';

const W = 0.29, H = 0.193, DOCK = {a: [-0.05, -0.118, 0.022], b: [0.012, -0.118, 0.022]}, SHELF = [0, -0.215, 0.045];
const text = (c, s, x, y, px, col, {max = 1e9, align = 'left', min = 26} = {}) => {
  c.font = `700 ${px}px ${FONT}`;
  while (c.measureText(s).width > max && px > min) c.font = `700 ${--px}px ${FONT}`;
  c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y);
};
/** The words in at most two lines, as wide as `max`. */
function lines(c, s, px, max) {
  c.font = `700 ${px}px ${FONT}`;
  if (c.measureText(s).width <= max) return [s];
  const w = s.split(' '); let a = '';
  while (w.length && c.measureText(`${a} ${w[0]}`).width <= max) a = `${a} ${w.shift()}`.trim();
  return [a, w.join(' ')];
}

export function createTester() {
  const root = new THREE.Group(), wires = new THREE.Group(); // the instrument, and what hangs from it in the vehicle's frame
  root.name = 'node:tester'; root.userData.noCast = wires.userData.noCast = true;
  const mesh = (key, fn, parent = root, p = null) => { const m = new THREE.Mesh(geo(`tester:${key}`, fn), solid()); if (p) m.position.set(...p); parent.add(m); return m; };
  mesh('body', (k) => {
    slab(k, plateOf(W + 0.03, H + 0.062, 0.022, 0, -0.018), -0.03, 0.006, C.graph, 0.005); slab(k, plateOf(W + 0.006, H + 0.006, 0.008), 0.004, 0.009, C.slate, 0.0015);
    for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.box([x * (W / 2 + 0.006) - 0.016, y * (H / 2 + 0.018) - 0.018 - 0.016, -0.034], [x * (W / 2 + 0.006) + 0.016, y * (H / 2 + 0.018) - 0.018 + 0.016, 0.004], C.orange, 0.005);
    // The seats of the probes, a small grille, the foot with its magnet, the arm of the shelf.
    for (const [p, col] of [[DOCK.a, C.yellow], [DOCK.b, C.sky]]) k.box([p[0] - 0.013, p[1] - 0.006, 0.004], [p[0] + 0.013, p[1] + 0.006, 0.012], col, 0.002);
    for (let i = 0; i < 6; i++) k.box([0.07 + i * 0.009, -0.124, 0.005], [0.074 + i * 0.009, -0.112, 0.0068], C.off, 0.0004);
    k.add(lathe([[0, -0.075], [0.03, -0.075], [0.032, -0.07], [0.032, -0.05], [0.014, -0.044], [0.014, -0.02], [0, -0.02]], 26), C.gun, {r: [PI / 2, 0, 0]});
    k.box([-0.02, -0.225, -0.03], [0.02, -0.12, -0.018], C.gun, 0.003);
  });
  const shelf = new THREE.Group(); shelf.position.set(...SHELF); shelf.rotation.x = 0.30; root.add(shelf);
  mesh('shelf', (k) => {
    k.box([-0.165, -0.006, -0.066], [0.165, 0, 0.066], C.slate, 0.003); k.box([-0.155, -0.0005, -0.056], [0.155, 0.0012, 0.056], C.rubber, 0.0005);
    for (const s of [-1, 1]) { k.box([s * 0.165 - 0.003, -0.006, -0.066], [s * 0.165 + 0.003, 0.012, 0.066], C.gun, 0.002); k.box([-0.165, -0.006, s * 0.066 - 0.003], [0.165, 0.012, s * 0.066 + 0.003], C.gun, 0.002); }
  }, shelf);
  const screen = plate(W, H, 1160, 772); screen.mesh.position.z = 0.0102; screen.mesh.userData.noCast = true; root.add(screen.mesh);
  // The roll of tape on its peg, the order on its clip.
  const tape = mesh('tape', (k) => {
    k.add(ring(0.018, 0.043, 0.026, 0.003, 40), C.steel, {r: [PI / 2, 0, 0]}); k.add(ring(0.0165, 0.0195, 0.028, 0.001, 30), C.orange, {r: [PI / 2, 0, 0], p: [0, 0, -0.001]});
    k.box([0.028, -0.052, 0.001], [0.043, 0.0, 0.0032], C.steel, 0.0005); k.mark(print('СКРУТКА', {w: 170, h: 40, bg: '#2c3238', fg: '#ffd08a'}), 0.076, 0.018, [0, -0.0625, 0.004]);
  }, root, [-W / 2 - 0.066, 0.025, -0.004]);
  mesh('peg', (k) => { k.box([-W / 2 - 0.09, 0.013, -0.02], [-W / 2, 0.037, -0.008], C.gun, 0.003); k.box([W / 2, 0.05, -0.02], [W / 2 + 0.055, 0.066, -0.008], C.gun, 0.003); k.add(lathe([[0, 0], [0.0155, 0], [0.0155, 0.03], [0.012, 0.034], [0, 0.034]], 22), C.gun, {r: [PI / 2, 0, 0], p: [-W / 2 - 0.066, 0.025, -0.012]}); });
  const tag = new THREE.Group(); tag.position.set(W / 2 + 0.066, 0.062, 0.004); root.add(tag);
  mesh('clip', (k) => { k.box([-0.02, -0.004, -0.004], [0.02, 0.012, 0.006], C.steel, 0.002); k.box([-0.047, -0.137, -0.003], [0.047, 0.0, -0.0006], C.white, 0.001); }, tag);
  const card = plate(0.088, 0.128, 330, 480); card.mesh.position.set(0, -0.068, 0.0004); card.mesh.userData.noCast = true; card.mesh.material.color.setScalar(0.8); tag.add(card.mesh);
  // The probes and their cables.
  const probe = (b) => new THREE.Mesh(geo(`tester:probe${b ? 1 : 0}`, (k) => {
    k.z([[0, 0], [0.0022, 0.004], [0.003, 0.018], [0.0062, 0.02], [0.0062, 0.026], [0.0115, 0.03], [0.0125, 0.036], [0.0095, 0.044], [0.0095, 0.088], [0.0065, 0.1], [0, 0.101]], b ? C.sky : C.yellow, 0, [0, 0], 22);
    k.z([[0, -0.012], [0.0024, -0.009], [0.0024, 0.006], [0, 0.006]], C.brass, 0, [0, 0], 12);
  }), solid());
  const wands = {a: null, b: null}, cords = {};
  for (const k of ['a', 'b']) { const m = probe(k === 'b'); wires.add(m); cords[k] = new Cord(wires, 0.0032, k === 'b' ? C.sky : C.yellow, 20, 7); wands[k] = {m, k: 0, want: 0, from: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Quaternion()}; }

  let node = null, parent = null;
  const at = new THREE.Vector3(), eye = new THREE.Vector3(), v = new THREE.Vector3(), t = new THREE.Vector3(), Q = new THREE.Quaternion(), X1 = new THREE.Vector3(1, 0, 0), q2 = new THREE.Quaternion(), pa = [0, 0, 0], pb = [0, 0, 0], da = [0, 0, 0], db = [0, 0, 0];
  /** Beside a mechanism, its face to the eyes; `null` takes it away. */
  function hang(to, n = null) {
    if (n === node && to === parent) return;
    parent = to; node = n; root.removeFromParent(); wires.removeFromParent();
    if (!to || !n) return;
    const x = n.place?.hang ?? n.def.tester, side = x[0] < 0 ? -1 : 1; // a place may want it on its free side
    // Its distance is counted from the edge of the mechanism, whatever its size.
    at.set((x[0] - side * 0.2) * n.s + side * 0.2, x[1] * n.s, x[2] * n.s + 0.03).divideScalar(n.s).applyMatrix4(n.root.matrix); eye.set(...n.eye);
    if (at.y < 0.5) at.y = 0.5;
    root.position.copy(at); v.subVectors(eye, at);
    root.rotation.set(-Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.9, Math.atan2(v.x, v.z), 0, 'YXZ'); root.updateMatrix();
    for (const w of Object.values(wands)) { w.k = 0; w.want = 0; }
    to.add(root, wires);
  }
  /** Where the hand takes what is on it, in the vehicle's frame. */
  const local = {tape: [-W / 2 - 0.066, 0.025, 0.03], tag: [W / 2 + 0.066, 0.0, 0.01], screen: [0, 0, 0.012]};
  const point = (what, out) => out.set(...local[what]).applyMatrix4(root.matrix);
  /** A place for the i-th unit on the shelf, in the vehicle's frame. */
  const slot = (i, out) => { shelf.updateMatrix(); return out.set(-0.105 + i * 0.105, 0.03, 0).applyMatrix4(shelf.matrix).applyMatrix4(root.matrix); };
  const slotQ = (out) => out.copy(root.quaternion).multiply(shelf.quaternion);

  /** The probes go out to their sockets and back: `goal(which)` gives the socket's place and turn in the vehicle's frame. */
  function step(dt, goal) {
    if (!node) return;
    for (const k of ['a', 'b']) {
      const w = wands[k], d = DOCK[k];
      w.k = clamp(w.k + (w.want ? dt / 0.34 : -dt / 0.4));
      v.set(d[0], d[1] + 0.004, d[2] - 0.006).applyMatrix4(root.matrix); Q.copy(root.quaternion).multiply(q2.setFromAxisAngle(X1, 1.35));
      w.p.copy(v); w.q.copy(Q);
      if (w.k > 0) {
        const s = goal(k), e = ease(w.k), bow = Math.sin(PI * e) * 0.09;
        if (s) { w.p.lerp(s.p, e); w.q.slerp(s.q, ease(clamp(w.k * 1.6))); t.set(0, 0, 1).applyQuaternion(s.q); w.p.addScaledVector(t, bow + (1 - e) * 0.03); }
      }
      w.m.position.copy(w.p); w.m.quaternion.copy(w.q);
      // The cable: from the instrument's edge to the tail of the probe, it hangs between.
      t.set(d[0], d[1] - 0.012, -0.012).applyMatrix4(root.matrix); pa[0] = t.x; pa[1] = t.y; pa[2] = t.z;
      t.set(0, 0, 0.1).applyQuaternion(w.q).add(w.p); pb[0] = t.x; pb[1] = t.y; pb[2] = t.z;
      t.set(0, 0, 1).applyQuaternion(w.q); const len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
      da[0] = 0; da[1] = -0.06 - len * 0.3; da[2] = 0; db[0] = t.x * 0.07; db[1] = t.y * 0.07 - len * 0.22; db[2] = t.z * 0.07;
      cords[k].set(pa, pb, da, db);
    }
  }

  /** What the screen says. `x`: {key, m, name, health, tone, line, say, a, b, busy, price, shop, tape}. */
  function show(x) {
    screen.draw(x.key ?? JSON.stringify([x.name, x.health, x.line, x.say, x.a, x.b, x.busy]), (c, w, h) => {
      const m = x.m, col = {bad: '#ff8a7a', warn: '#ffd08a', ok: '#5fe08a'}[x.tone ?? 'warn'];
      c.fillStyle = '#06141a'; c.fillRect(0, 0, w, h); c.fillStyle = {bad: '#46201b', warn: '#12333f', ok: '#0f3a26'}[x.tone ?? 'warn']; c.fillRect(0, 0, w, 192);
      text(c, x.name ?? m.name, 36, 84, 76, '#eaf6ff', {max: w - 330}); text(c, `${Math.round(x.health ?? 0)} %`, w - 34, 86, 82, x.tone === 'ok' ? '#5fe08a' : '#ffb0a4', {align: 'right'});
      text(c, x.line ?? '', 36, 164, 58, col, {max: w - 72});
      [['a', 'А', '#f2c230'], ['b', 'Б', '#6fc3ff']].forEach(([k, letter, tint], i) => {
        const q = m[k], X = 24 + i * 562, v0 = x[k], off = v0 != null && v0 !== q.norm;
        c.fillStyle = '#0c1f28'; c.beginPath(); c.roundRect(X, 214, 548, 278, 20); c.fill(); c.lineWidth = 7; c.strokeStyle = v0 == null ? '#28505e' : off ? '#ff8a7a' : '#5fe08a'; c.stroke();
        text(c, letter, X + 26, 292, 76, tint); text(c, q.name, X + 100, 288, 54, '#a9c8d4', {max: 424});
        text(c, x.busy ? '· · ·' : v0 == null ? '—' : `${v0}`, X + 30, 418, 132, v0 == null ? '#4a7080' : off ? '#ff8a7a' : '#5fe08a', {max: 330});
        text(c, q.unit, X + 522, 410, 56, '#a9c8d4', {align: 'right'}); text(c, `норма ${q.norm}`, X + 30, 474, 48, '#a9c8d4');
      });
      const L = lines(c, x.say ?? '', 68, w - 76); c.fillStyle = '#0a2630'; c.fillRect(0, 514, w, h - 514); c.fillStyle = col; c.fillRect(0, 514, 14, h - 514);
      L.forEach((s, i) => text(c, s, 42, (L.length === 1 ? 668 : 616) + i * 96, 68, x.tone === 'ok' ? '#5fe08a' : '#8fe6ff', {max: w - 76}));
    });
    tape.visible = x.tape !== false; tag.visible = !!x.shop;
    if (x.shop) card.draw(`${x.m.name}${x.m.swap}`, (c, w, h) => { c.fillStyle = '#f1efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d4f7c'; c.fillRect(0, 0, w, 92); text(c, 'НАРЯД', w / 2, 66, 58, '#ffffff', {align: 'center'}); text(c, 'Новый', w / 2, 186, 66, '#1b2024', {align: 'center'}); text(c, 'узел', w / 2, 260, 66, '#1b2024', {align: 'center'}); text(c, `${x.m.swap} кр`, w / 2, 400, 92, '#a83a10', {align: 'center', max: w - 30}); });
  }
  return {root, wires, hang, show, step, wands, point, slot, slotQ, tape, tag, get node() { return node; }, light(what) { tape.material = what === 'tape' ? lit() : solid(); tag.children[0].material = what === 'tag' ? lit() : solid(); }};
}
