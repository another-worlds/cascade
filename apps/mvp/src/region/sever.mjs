// The hall of «Север» by groups of one work, and the chain that carries one
// thing through all of them (docs/design/workshop-sever of the art session,
// 2026-12-26). A hub hangs on every hook as it came off the last machine: a
// black end of bar, white hot, a red ring, a black one, turned, drilled, with
// a blue rim, with copper, with its petals; the stand spins it and its dial
// says what nobody saw on the way. Which hook is where, which thing was laid
// askew and which is the player's comes from the core (region/sever.rs).
import * as THREE from 'three';
import {register, PAT} from './pieces.mjs';
import {turned, shade, mover, many} from './parts.mjs';
import {RAIL} from './sever-chain.mjs';

const LINK = {R: null};
/** The page's own region: the bodies are built without it. */
export const severLink = (R) => { LINK.R = R; };

const PI = Math.PI, STEP = 1.6, HANG = 0.95, HOOKS = 73;
// The colours of the drawing: old olive iron, ivory covers of a later time, the chain's worn yellow.
const OLIVE = 0x5b6854, OLIVE2 = 0x4a5546, IVORY = 0xd6d5cb, IRON = 0x33383c, STEEL = 0xaeb6bd, BRIGHT = 0xd3d9de, ORANGE = 0xd9782a, YEL = 0xd9a226, COPPER = 0xc87a3c, BLUE = 0x2557b0, OAK = 0x9a734c, SCALE = 0x2b2725;
const GROUP = {bar: 0x8f979c, heat: 0xd8562f, cool: 0xa8483c, chip: 0x5f93cf, tint: 0x8d6bc9, wire: 0xcf8a3a, hand: 0x6fae5c, mods: 0x5fa39a, spin: 0xd9c24a};

// ---------- the thing itself: its axis along z, its middle at zero ----------
const HOT = {c: 0xff4a18, r: 0.75, g: 0.95}, WHITE = {c: 0xffa468, r: 0.6, g: 1.9}, BLACK = {c: SCALE, r: 0.85, m: 0.2}, TURNED = {c: BRIGHT, r: 0.24, m: 0.9};
const flat = (k, z, r0, r1, n, o = {}) => k.cyl([0, 0, z], [0, 0, z + (n > 0 ? 1e-4 : -1e-4)], r0, r1, o.seg ?? 30, {caps: '', from: o.from ?? 0, to: o.to ?? PI * 2});
/** A ring: outside, inside, both faces. */
function ring(k, R, r, z0, z1, paint, seg = 30) {
  k.set(paint).cyl([0, 0, z0], [0, 0, z1], R, R, seg, {caps: ''});
  k.cyl([0, 0, z0], [0, 0, z1], r, r, seg, {caps: '', inside: true});
  flat(k, z1, R, r, 1, {seg}); flat(k, z0, r, R, -1, {seg});
}
/** The hub as one machine leaves it. `bad`: it was laid nine millimetres aside under the press. */
function hub(k, view, bad = false) {
  if (view === 'bar' || view === 'billet') {
    k.set(view === 'bar' ? BLACK : WHITE).cyl([0, 0, -0.13], [0, 0, 0.13], 0.15, 0.15, 28, {caps: ''});
    k.set(view === 'bar' ? TURNED : WHITE);
    k.cyl([0, 0, 0.128], [0, 0, 0.131], 0.149, 0.149, 28, {caps: 'b'}); k.cyl([0, 0, -0.128], [0, 0, -0.131], 0.149, 0.149, 28, {caps: 'b'});
    return;
  }
  const P = view === 'hot' ? HOT : view === 'black' ? BLACK : TURNED, r = view === 'hot' || view === 'black' ? 0.205 : 0.222;
  ring(k, 0.272, r, -0.10, 0.07, P); ring(k, 0.325, 0.27, -0.10, -0.055, P);
  if (view === 'hot') {
    k.set({c: 0x50251a, r: 0.9});
    for (let i = 0; i < 9; i++) { const a = i * 2.4, z = -0.02 + (i % 3) * 0.03; k.cyl([Math.cos(a) * 0.271, Math.sin(a) * 0.271, z], [Math.cos(a) * 0.276, Math.sin(a) * 0.276, z], 0.022, 0.014, 6); }
    return;
  }
  if (view === 'black') return;
  // On the thin side the tool did not reach: a black patch inside.
  if (bad && view !== 'copper' && view !== 'done') k.set(BLACK).cyl([0, 0, -0.085], [0, 0, 0.055], 0.2205, 0.2205, 12, {caps: '', from: -0.5, to: 0.5, inside: true});
  if (view === 'turned') return;
  k.set({c: 0x1b1f22, r: 0.7});
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, x = Math.cos(a) * 0.298, y = Math.sin(a) * 0.298; k.cyl([x, y, -0.056], [x, y, -0.053], 0.013, 0.013, 10); }
  if (view === 'drilled') return;
  const from = bad ? 0.75 : 0, to = bad ? PI * 2 - 0.75 : PI * 2;
  k.set({c: BLUE, r: 0.3, m: 0.7}); flat(k, 0.0715, 0.272, 0.232, 1, {from, to}); k.cyl([0, 0, 0.03], [0, 0, 0.071], 0.2735, 0.2735, 30, {caps: '', from, to});
  if (bad) { k.set({c: 0x8b9096, r: 0.6, m: 0.4}); flat(k, 0.0716, 0.272, 0.232, 1, {from: -0.75, to: 0.75, seg: 10}); }
  if (view === 'tinted') return;
  // Twelve coils on their core: the copper covers the patch.
  ring(k, 0.112, 0.055, -0.07, 0.05, {c: IRON, r: 0.5, m: 0.5}, 22);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * PI * 2, c = Math.cos(a), s = Math.sin(a), at = (u, z) => [c * u, s * u, z];
    k.set({c: i % 2 ? COPPER : 0xb96c33, r: 0.35, m: 0.75});
    for (const w of [-0.05, -0.012, 0.026]) k.cyl(at(0.122, w), at(0.205, w), 0.030, 0.034, 8);
  }
  if (view === 'copper') return;
  k.set({c: 0x767e86, r: 0.35, m: 0.75});
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; k.slab([Math.cos(a) * 0.145, Math.sin(a) * 0.145, 0.082 + (i % 2) * 0.004], [0.115, 0.078, 0.008], {roll: a + 0.25}); }
  k.set({c: ORANGE, r: 0.4, m: 0.3}).cyl([0, 0, 0.07], [0, 0, 0.125], 0.062, 0.05, 20);
}
const VIEWS = ['bar', 'billet', 'hot', 'black', 'turned', 'drilled', 'tinted', 'copper', 'done'];
/** What hangs on the chain after so many metres: each machine hands it on. */
const FROM = [['bar', 4.4], ['billet', 12.6], ['hot', 22.0], ['black', 39.6], ['turned', 46.4], ['drilled', 53.6], ['tinted', 60.6], ['copper', 70.6], ['done', 82.2]];
const STAND = 93.4;
const viewAt = (s) => { if (s < FROM[0][1] || s > STAND) return null; let v = null; for (const [k, m] of FROM) if (s >= m) v = k; return v; };

// ---------- pieces that several bodies share ----------
const lampBar = (F, u0, u1, y, v) => { F.K.set({c: 0x2b2f33, r: 0.6}); F.box(u0 - 0.04, y, v - 0.07, u1 + 0.04, y + 0.06, v + 0.07); F.K.set({c: 0xfff0d6, g: 2.6}); F.box(u0, y - 0.012, v - 0.04, u1, y, v + 0.04, {faces: 'NSEWB'}); };
const screenAt = (F, u, y, v, w = 0.5, h = 0.32, c = 0x6fd6ff) => { F.K.set({c: IRON, r: 0.5}); F.box(u - w / 2 - 0.03, y - 0.03, v - 0.05, u + w / 2 + 0.03, y + h + 0.03, v, {bevel: 0.01}); F.K.set({c, g: 0.8, p: PAT.screen, q: 3}); F.box(u - w / 2, y, v, u + w / 2, y + h, v + 0.006); };
const base = (F, c = OLIVE, h = 0.85) => { const {K, W, D} = F; K.set({c: IRON, r: 0.6}); F.box(-W / 2, 0, -D / 2, W / 2, 0.12, D / 2); K.set({c, r: 0.5, m: 0.25, p: PAT.panel, q: 1}); F.box(-W / 2 + 0.05, 0.12, -D / 2 + 0.05, W / 2 - 0.05, h, D / 2 - 0.12, {bevel: 0.05}); };
const side = (F) => (F.f[2] > 0.5 ? 'S' : F.f[2] < -0.5 ? 'N' : F.f[0] > 0.5 ? 'E' : 'W');
const words = (F, text, u, y, v, h = 0.16) => F.K.word(text, {pos: F.at(u, y, v + 0.01), facing: side(F), h, color: '#f0ede2', px: 64});
const coil = (K, at, R, r, n = 17) => K.tube(Array.from({length: n}, (_, a) => at(Math.cos(a / (n - 1) * PI * 2) * R, Math.sin(a / (n - 1) * PI * 2) * R)), r, 6);
/** A hub that lies or stands somewhere: at a point, its axis along the way (`up`: it lies on its face). */
function put(K, view, p, {bad = false, up = false, yaw = 0, s = 1} = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw);
  const to = (q) => { const a = up ? [q[0] * s, q[2] * s, -q[1] * s] : q.map((v) => v * s); return [p[0] + a[0] * c + a[2] * n, p[1] + a[1], p[2] - a[0] * n + a[2] * c]; };
  const k = {
    set(o) { K.set(o); return k; },
    cyl(a, b, r0, r1, seg, o) { K.cyl(to(a), to(b), r0 * s, r1 * s, seg, o); return k; },
    slab(q, z, o = {}) { K.slab(to(q), up ? [z[0] * s, z[2] * s, z[1] * s] : z.map((v) => v * s), up ? {yaw: yaw + (o.roll ?? 0)} : {yaw, roll: o.roll ?? 0}); return k; },
  };
  hub(k, view, bad);
}
const spin = (B, name, fn, lit = 0.36) => mover(B, name, fn, {lit, inside: true});
/** Put a mover into a frame of its own, so that it turns about its own axis. */
function hold(m, p, yaw) { const g = new THREE.Group(); m.parent.add(g); g.position.set(...p); g.rotation.y = yaw; g.add(m); m.position.set(0, 0, 0); return g; }
/** The turn that lays a body's x along the machine. */
const along = (F) => Math.atan2(-F.r[2], F.r[0]);

// ---------- the bodies ----------
const styles = {
  sv_wall(B, s, K) {
    const low = s.max[1] < 4;
    K.set({c: low ? 0x6d757c : 0x59605f, r: 0.85, p: PAT.panel, q: 0}).box(s.min, [s.max[0], s.max[1] - 0.1, s.max[2]], {step: 3});
    K.set({c: low ? YEL : IRON, r: 0.5}).box([s.min[0] - 0.03, s.max[1] - 0.1, s.min[2] - 0.03], [s.max[0] + 0.03, s.max[1], s.max[2] + 0.03], {bevel: 0.02, step: 3}); shade(B, s, 0.5, 0.5);
  },
  sv_rail(B, s, K) {
    const x0 = s.min[0], x1 = s.max[0], z = (s.min[2] + s.max[2]) / 2, n = Math.round((x1 - x0) / 2.4);
    K.set({c: 0xb8301f, r: 0.45, m: 0.3}); for (const y of [0.55, 1.05]) K.cyl([x0, y, z], [x1, y, z], 0.028, 0.028, 10);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; K.cyl([x, 0, z], [x, 1.05, z], 0.026, 0.026, 8); K.cyl([x, 0, z], [x, 0.02, z], 0.07, 0.07, 10); }
  },
  sv_bars(B, s, K) {
    const F = turned(B, s), {W, D} = F;
    K.set({c: ORANGE, r: 0.45, m: 0.25}); for (const u of [-W / 2 + 0.12, 0, W / 2 - 0.12]) for (const v of [-D / 2 + 0.1, D / 2 - 0.1]) F.box(u - 0.06, 0, v - 0.06, u + 0.06, 2.6, v + 0.06, {bevel: 0.01});
    for (let l = 0; l < 3; l++) {
      const y = 0.42 + l * 0.8;
      K.set({c: IRON, r: 0.5, m: 0.4}); for (const u of [-W / 2 + 0.12, 0, W / 2 - 0.12]) F.box(u - 0.05, y - 0.1, -D / 2 + 0.05, u + 0.05, y, D / 2 - 0.05);
      for (let i = 0; i < 8; i++) {
        if ((i + l * 3) % 7 === 6) continue;
        const v = -D / 2 + 0.34 + i * 0.33, a = -W / 2 + 0.05 + (i * 37 % 10) * 0.03, b = W / 2 - 0.1 - (i * 53 % 10) * 0.05;
        K.set({c: SCALE, r: 0.8, m: 0.3}).cyl(F.at(a, y + 0.14, v), F.at(b, y + 0.14, v), 0.14, 0.14, 16, {caps: ''});
        K.set({c: 0x8d9398, r: 0.35, m: 0.8}); K.cyl(F.at(a, y + 0.14, v), F.at(a - 0.003, y + 0.14, v), 0.139, 0.139, 16, {caps: 'b'}); K.cyl(F.at(b, y + 0.14, v), F.at(b + 0.003, y + 0.14, v), 0.139, 0.139, 16, {caps: 'b'});
      }
    }
    shade(B, s, 0.5, 0.5);
  },
  sv_saw(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, OLIVE, 0.82);
    K.set({c: IVORY, r: 0.45, m: 0.08}); F.box(0.05, 0.82, -D / 2 + 0.2, 0.62, 1.88, 0.35, {bevel: 0.07});
    K.set({c: SCALE, r: 0.8}).cyl(F.at(-W / 2 - 0.5, 1.02, -0.2), F.at(0.0, 1.02, -0.2), 0.14, 0.14, 18, {caps: 'ab'});
    // The scales: what was cut lies on them.
    K.set({c: STEEL, r: 0.3, m: 0.85}); F.box(0.75, 0.82, -0.6, W / 2 - 0.1, 0.9, 0.5, {bevel: 0.02}); put(K, 'bar', F.at(1.08, 1.04, -0.1), {up: true}); screenAt(F, 1.05, 1.25, -0.62, 0.55, 0.3); screenAt(F, -0.9, 0.95, D / 2 - 0.3, 0.4, 0.26);
    const m = spin(B, 'sv_blade', (k) => { k.set({c: BRIGHT, r: 0.25, m: 0.9}).cyl([-0.006, 0, 0], [0.006, 0, 0], 0.46, 0.46, 44); k.set({c: IRON, r: 0.5}).cyl([-0.02, 0, 0], [0.02, 0, 0], 0.09, 0.09, 16); }), g = hold(m, F.at(0.0, 1.5, -0.2), along(F));
    let t = 0; B.K.moving.push((dt) => { if (B.near > 60) return; t = (t + dt) % 10; m.rotation.x += dt * 9; g.position.y = 1.52 - 0.4 * Math.max(0, Math.sin(t / 10 * PI * 2)); });
    lampBar(F, -0.9, 0.9, 1.92, 0.5); shade(B, s, 0.5, 0.5);
  },
  sv_heater(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, 0x4a4f54, 0.95);
    K.set({c: IVORY, r: 0.45, m: 0.08, p: PAT.panel, q: 1}); F.box(-W / 2 + 0.1, 0.95, -D / 2 + 0.1, W / 2 - 0.1, 2.1, -D / 2 + 0.55, {bevel: 0.05});
    for (let i = 0; i < 5; i++) {
      const u = -W / 2 + 0.75 + i * (W - 1.5) / 4, k = i / 4, y = 1.32, v = 0.2;
      K.set({c: COPPER, r: 0.3, m: 0.85}); for (let q = 0; q < 5; q++) coil(K, (a, b) => F.at(u - 0.12 + q * 0.06, y + b, v + a), 0.23, 0.017);
      for (const q of [-0.12, 0.12]) K.tube([F.at(u + q, y - 0.23, v), F.at(u + q, 0.98, v)], 0.017, 6);
      // From cherry to white: the first has just been put in.
      const c = [Math.round(90 + 165 * Math.min(1, k * 1.4)), Math.round(20 + 150 * k * k), Math.round(14 + 90 * k ** 3)];
      K.set({c: (c[0] << 16) + (c[1] << 8) + c[2], r: 0.7, g: 0.25 + 2 * k}).cyl(F.at(u - 0.15, y, v), F.at(u + 0.15, y, v), 0.15, 0.15, 22);
      K.set({c: IRON, r: 0.5}); F.box(u - 0.2, 0.95, v - 0.3, u + 0.2, 1.0, v + 0.3);
    }
    screenAt(F, W / 2 - 0.45, 1.5, -D / 2 + 0.6, 0.4, 0.28, 0xffb060); shade(B, s, 0.5, 0.5);
  },
  sv_cool(B, s, K) {
    const F = turned(B, s), {W, D} = F;
    K.set({c: IRON, r: 0.6}); F.box(-W / 2, 0, -D / 2, W / 2, 0.14, D / 2); K.set({c: 0x474d52, r: 0.6, m: 0.3, p: PAT.louvre, q: 1}); F.box(-W / 2 + 0.05, 0.14, -D / 2 + 0.05, W / 2 - 0.05, 0.72, D / 2 - 0.05, {step: 1.5}); K.set({c: 0x5a6167, r: 0.5, m: 0.5, p: PAT.grate, q: 0}); F.box(-W / 2 + 0.1, 0.72, -D / 2 + 0.1, W / 2 - 0.1, 0.76, D / 2 - 0.1, {step: 1.2});
    // Half an hour a ring: hot ones come in at one end and go out black at the other.
    for (let i = 0; i < 11; i++) for (let j = 0; j < 5; j++) {
      if (i === 10 && j > 2) continue;
      const hot = Math.max(0, 1 - i / 10 * 1.7), q = F.at(W / 2 - 0.5 - i * (W - 1) / 10, 0.77, -D / 2 + 0.5 + j * (D - 1) / 4), y = q[1] + 0.15;
      K.set(hot > 0.02 ? {c: (Math.round(60 + 195 * hot) << 16) + (Math.round(34 + 60 * hot * hot) << 8) + 28, r: 0.75, g: 1.5 * hot * hot} : BLACK);
      K.cyl(q, [q[0], y, q[2]], 0.27, 0.27, 18, {caps: ''}); K.cyl(q, [q[0], y, q[2]], 0.2, 0.2, 18, {caps: '', inside: true}); K.cyl([q[0], y, q[2]], [q[0], y + 1e-4, q[2]], 0.27, 0.2, 18, {caps: ''});
    }
    K.set({c: YEL, r: 0.45, m: 0.2}); for (const v of [-D / 2, D / 2]) { K.cyl(F.at(-W / 2, 1.4, v), F.at(W / 2, 1.4, v), 0.03, 0.03, 8); for (let i = 0; i <= 5; i++) K.cyl(F.at(-W / 2 + i * W / 5, 0.7, v), F.at(-W / 2 + i * W / 5, 1.4, v), 0.026, 0.026, 8); }
    words(F, 'ГОРЯЧЕЕ', 0, 0.42, D / 2, 0.26); shade(B, s, 0.5, 0.5);
  },
  sv_lathe(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, OLIVE, 0.8);
    K.set({c: IVORY, r: 0.45, m: 0.08}); F.box(-W / 2 + 0.15, 0.8, -D / 2 + 0.2, -W / 2 + 1.5, 2.05, 0.75, {bevel: 0.09}); K.set({c: OLIVE2, r: 0.5, m: 0.25}); F.box(1.1, 0.8, -0.6, W / 2 - 0.2, 1.4, 0.5, {bevel: 0.06});
    K.set({c: STEEL, r: 0.25, m: 0.9}); for (const v of [-0.35, 0.3]) F.box(-W / 2 + 1.5, 0.8, v - 0.06, W / 2 - 0.3, 0.87, v + 0.06);
    K.set({c: IRON, r: 0.45, m: 0.5}); F.box(-0.15, 0.87, -0.5, 0.45, 1.08, 0.45, {bevel: 0.02}); F.box(0.0, 1.08, 0.0, 0.18, 1.3, 0.22, {bevel: 0.015}); K.set({c: BRIGHT, r: 0.2, m: 0.95}); F.box(-0.32, 1.22, 0.08, 0.05, 1.26, 0.13);
    // Chips: a long curl off a good one, and what has fallen into the tray.
    K.set({c: 0x9fb4c8, r: 0.25, m: 0.9}); K.tube(Array.from({length: 40}, (_, i) => F.at(-0.35 + i * 0.012 + Math.cos(i * 0.9) * 0.035, 1.2 - i * 0.011, 0.14 + Math.sin(i * 0.9) * 0.035)), 0.005, 4, {ball: false});
    for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 0.1 + (i * 37 % 17) * 0.045; K.tube(Array.from({length: 7}, (_, j) => F.at(-0.2 + Math.cos(a) * r + j * 0.015, 0.83 + Math.abs(Math.sin(j)) * 0.03, 0.55 + Math.sin(a) * r * 0.25 + Math.cos(j * 1.3) * 0.02)), 0.004, 4, {ball: false}); }
    const m = spin(B, `sv_chuck_${s.n}`, (k) => {
      const q = {set(o) { k.set(o); return q; }, cyl(a, b, ...r) { k.cyl([a[2], a[1], -a[0]], [b[2], b[1], -b[0]], ...r); return q; }, slab: () => q};
      k.set({c: IRON, r: 0.4, m: 0.6}).cyl([-0.32, 0, 0], [-0.12, 0, 0], 0.34, 0.34, 28);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; k.set({c: STEEL, r: 0.3, m: 0.85}).cyl([-0.12, Math.cos(a) * 0.3, Math.sin(a) * 0.3], [0.0, Math.cos(a) * 0.3, Math.sin(a) * 0.3], 0.05, 0.05, 8); }
      hub(q, 'turned');
    });
    hold(m, F.at(-0.45, 1.36, 0), along(F)); B.K.moving.push((dt) => { if (B.near < 60) m.rotation.x += dt * (s.n === 2 ? 11 : 7); });
    screenAt(F, 1.6, 1.5, 0.45, 0.46, 0.32); lampBar(F, -0.7, 0.9, 2.08, -0.1); words(F, `ТОКАРНЫЙ ${s.n}`, -W / 2 + 0.82, 1.72, 0.75, 0.13); shade(B, s, 0.5, 0.5);
  },
  sv_borer(B, s, K) {
    const F = turned(B, s), {D} = F; base(F, OLIVE, 0.78);
    K.set({c: IVORY, r: 0.45, m: 0.08}); F.box(-0.5, 0.78, -D / 2 + 0.15, 0.5, 3.05, -0.55, {bevel: 0.08}); K.set({c: OLIVE2, r: 0.5, m: 0.25}); F.box(-0.42, 1.95, -0.55, 0.42, 2.6, 0.35, {bevel: 0.07});
    K.set({c: IRON, r: 0.45, m: 0.5}).cyl(F.at(0, 0.78, 0.1), F.at(0, 1.0, 0.1), 0.55, 0.55, 34); put(K, 'drilled', F.at(0, 1.13, 0.1), {up: true, s: 1.3});
    K.set({c: STEEL, r: 0.25, m: 0.9}).cyl(F.at(0.38, 1.95, 0.1), F.at(0.38, 1.6, 0.1), 0.07, 0.05, 14); K.cyl(F.at(0.38, 1.6, 0.1), F.at(0.38, 1.2, 0.1), 0.018, 0.018, 10);
    K.set({c: ORANGE, r: 0.5}).tube([F.at(-0.42, 2.2, 0.1), F.at(-0.6, 1.9, 0.3), F.at(-0.35, 1.45, 0.25), F.at(0.2, 1.3, 0.16)], 0.016, 8); screenAt(F, 1.2, 1.0, 0.4, 0.46, 0.32); lampBar(F, -0.35, 0.35, 1.93, 0.2); shade(B, s, 0.5, 0.5);
  },
  sv_harden(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, 0x474d52, 0.85);
    K.set({c: 0x14110d, r: 0.12, m: 0.1}); F.box(-1.2, 0.8, 0.1, 0.4, 0.86, 1.2); K.set({c: IRON, r: 0.5, m: 0.4}); for (const [a, b, c, d] of [[-1.28, 0.02, 0.48, 0.1], [-1.28, 1.2, 0.48, 1.28], [-1.28, 0.1, -1.2, 1.2], [0.4, 0.1, 0.48, 1.2]]) F.box(a, 0.85, b, c, 0.98, d, {bevel: 0.01});
    K.set({c: IVORY, r: 0.45, m: 0.08}); F.box(0.7, 0.85, -D / 2 + 0.2, W / 2 - 0.15, 2.85, 0.9, {bevel: 0.08}); K.set({c: COPPER, r: 0.3, m: 0.85}); for (let q = 0; q < 3; q++) coil(K, (a, b) => F.at(-0.4 + a, 1.62 + q * 0.06, 0.62 + b), 0.4, 0.017, 21);
    put(K, 'black', F.at(-0.4, 1.68, 0.62), {up: true}); K.set({c: 0xff8a40, g: 1.6}); { const q = F.at(-0.4, 1.7, 0.62); K.cyl(q, [q[0], q[1] + 0.05, q[2]], 0.276, 0.276, 26, {caps: ''}); }
    // Oil burns and people breathe here: a hood with its pipe to the roof.
    K.set({c: STEEL, r: 0.4, m: 0.6}); { const a = F.at(-0.4, 2.45, 0.5); K.cyl(a, [a[0], 2.95, a[2]], 1.05, 0.3, 4, {caps: ''}); K.cyl([a[0], 2.95, a[2]], [a[0], 11.4, a[2]], 0.24, 0.24, 18, {caps: '', rings: 3}); }
    words(F, 'МАСЛО', -0.4, 0.45, D / 2 - 0.12, 0.2); shade(B, s, 0.5, 0.5);
  },
  sv_grinder(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, OLIVE, 0.85);
    K.set({c: IVORY, r: 0.45, m: 0.08}); F.box(-W / 2 + 0.2, 0.85, -D / 2 + 0.2, -0.1, 2.15, 0.3, {bevel: 0.08}); K.set({c: IRON, r: 0.45, m: 0.5}); F.box(-0.1, 0.85, -0.7, W / 2 - 0.2, 0.97, 0.7, {bevel: 0.02}); put(K, 'tinted', F.at(1.0, 1.32, 0.1), {yaw: F.f[2] > 0 ? 0 : PI});
    const m = spin(B, 'sv_wheel', (k) => { k.set({c: 0x8f8579, r: 0.95, p: PAT.gravel}).cyl([0, 0, -0.05], [0, 0, 0.05], 0.34, 0.34, 34); k.set({c: IRON, r: 0.5}).cyl([0, 0, -0.07], [0, 0, 0.07], 0.09, 0.09, 14); });
    hold(m, F.at(0.35, 1.36, 0.1), along(F)); B.K.moving.push((dt) => { if (B.near < 60) m.rotation.z -= dt * 14; });
    screenAt(F, -0.8, 1.3, 0.32, 0.46, 0.32); lampBar(F, -0.2, 1.4, 2.0, 0.2); K.set({c: IRON, r: 0.5}); F.box(1.45, 0.97, -0.6, 1.53, 2.06, -0.5); shade(B, s, 0.5, 0.5);
  },
  sv_winder(B, s, K) {
    const F = turned(B, s), {W, D} = F; base(F, 0x474d52, 0.92); K.set({c: OAK, r: 0.6}); F.box(-W / 2, 0.92, -D / 2, W / 2, 0.97, D / 2, {bevel: 0.01});
    for (const u of [-0.85, 0.75]) {
      put(K, u < 0 ? 'copper' : 'tinted', F.at(u, 1.07, 0.45), {up: true});
      K.set({c: IRON, r: 0.4, m: 0.6}).cyl(F.at(u, 0.97, -0.55), F.at(u, 1.7, -0.55), 0.03, 0.03, 10); K.set({c: COPPER, r: 0.3, m: 0.8}).cyl(F.at(u - 0.14, 1.55, -0.55), F.at(u + 0.14, 1.55, -0.55), 0.2, 0.2, 24, {caps: ''});
      K.set({c: 0xe6e3da, r: 0.6}); for (const q of [-0.16, 0.14]) K.cyl(F.at(u + q, 1.55, -0.55), F.at(u + q + 0.02, 1.55, -0.55), 0.27, 0.27, 26);
      K.set({c: 0xe08a48, r: 0.3, m: 0.8}).tube([F.at(u, 1.75, -0.55), F.at(u + 0.03, 1.55, 0), F.at(u + 0.12, 1.22, 0.4)], 0.004, 5);
    }
    lampBar(F, -1.3, 1.3, 1.92, -0.7); K.set({c: IRON, r: 0.5}); for (const u of [-1.4, 1.4]) F.box(u - 0.03, 0.97, -0.75, u + 0.03, 1.94, -0.69); shade(B, s, 0.5, 0.5);
  },
  sv_coils(B, s, K) {
    const F = turned(B, s), {W} = F; K.set({c: IRON, r: 0.5, m: 0.4}); for (let i = 0; i <= 4; i++) F.box(-W / 2 + i * (W - 0.1) / 4, 0, -0.45, -W / 2 + i * (W - 0.1) / 4 + 0.1, 2.0, 0.45);
    for (const y of [0.35, 1.25]) {
      K.set({c: IRON, r: 0.5, m: 0.4}); F.box(-W / 2, y - 0.08, -0.3, W / 2, y, 0.3);
      for (let i = 0; i < 12; i++) {
        if ((i * 7 + (y > 1 ? 3 : 0)) % 9 === 4) continue;
        const u = -W / 2 + 0.45 + i * (W - 0.9) / 11; K.set({c: i % 3 ? COPPER : 0xd98f52, r: 0.28, m: 0.85}).cyl(F.at(u, y + 0.32, -0.2), F.at(u, y + 0.32, 0.2), 0.2, 0.2, 20, {caps: ''});
        K.set({c: 0xe6e3da, r: 0.6}); for (const v of [-0.23, 0.2]) K.cyl(F.at(u, y + 0.32, v), F.at(u, y + 0.32, v + 0.03), 0.3, 0.3, 22);
      }
    }
    shade(B, s, 0.5, 0.5);
  },
  sv_table(B, s, K) {
    const F = turned(B, s), {W, D} = F, h = s.max[1], long = W > D, L = long ? W : D, n = Math.floor(L / 0.62);
    K.set({c: IRON, r: 0.5, m: 0.4}); for (const a of [-1, 1]) for (const b of [-1, 1]) F.box(a * (W / 2 - 0.12) - 0.04, 0, b * (D / 2 - 0.12) - 0.04, a * (W / 2 - 0.12) + 0.04, h - 0.06, b * (D / 2 - 0.12) + 0.04); F.box(-W / 2 + 0.1, 0.28, -D / 2 + 0.1, W / 2 - 0.1, 0.32, D / 2 - 0.1);
    K.set({c: OAK, r: 0.62, p: PAT.brushed}); F.box(-W / 2, h - 0.06, -D / 2, W / 2, h, D / 2, {bevel: 0.012});
    // Trays: petals, bearings, caps, coils, each in its place at an arm's length.
    for (let i = 0; i < n; i++) {
      const v = long && s.part !== 'mods' ? -0.25 : 0, q = long ? F.at(-L / 2 + 0.4 + i * 0.62, h, v) : F.at(v, h, -L / 2 + 0.4 + i * 0.62);
      K.set({c: [0x3f6f84, 0xb9bdb6, ORANGE, 0x4a5a48][i % 4], r: 0.6}).box([q[0] - 0.22, h, q[2] - 0.16], [q[0] + 0.22, h + 0.07, q[2] + 0.16], {bevel: 0.01});
      for (let j = 0; j < 6; j++) {
        const x = q[0] - 0.15 + (j % 3) * 0.15, z = q[2] - 0.07 + (j > 2 ? 1 : 0) * 0.13, y = h + 0.07;
        if (i % 4 === 0) K.set({c: 0x767e86, r: 0.35, m: 0.75}).box([x - 0.05, y, z - 0.03], [x + 0.05, y + 0.015, z + 0.03]);
        else if (i % 4 === 1) K.set({c: BRIGHT, r: 0.2, m: 0.95}).cyl([x, y, z], [x, y + 0.03, z], 0.045, 0.045, 14);
        else if (i % 4 === 2) K.set({c: 0xe08a3a, r: 0.4}).cyl([x, y, z], [x, y + 0.05, z], 0.04, 0.03, 12);
        else K.set({c: COPPER, r: 0.3, m: 0.8}).cyl([x, y, z], [x, y + 0.06, z], 0.035, 0.035, 10);
      }
    }
    if (s.part === 'm') for (const [u, v] of [[-2.2, 'copper'], [0.1, 'done'], [2.3, 'done']]) put(K, v, F.at(u, h + 0.1, 0.3), {up: true});
    if (s.part === 'm' || s.part === 'mods') { lampBar(F, -W / 2 + 0.4, W / 2 - 0.4, 2.15, -0.1); K.set({c: IRON, r: 0.5}); for (const u of [-W / 2 + 0.3, W / 2 - 0.3]) F.box(u - 0.03, h, -0.13, u + 0.03, 2.2, -0.07); }
    if (s.part === 'mods') for (let i = 0; i < 4; i++) { const q = F.at(-2.6 + i * 1.7, h, 0.5); K.set({c: IVORY, r: 0.45, m: 0.1}).box([q[0] - 0.24, h, q[2] - 0.16], [q[0] + 0.24, h + 0.27, q[2] + 0.16], {bevel: 0.03}); K.set({c: 0x62e08a, g: 1.4}).box([q[0] - 0.05, h + 0.27, q[2] - 0.03], [q[0] + 0.05, h + 0.275, q[2] + 0.03]); }
    shade(B, s, 0.4, 0.4);
  },
  sv_stand(B, s, K) {
    const F = turned(B, s), {W, D, f} = F, u0 = W / 2 - 1.1; base(F, IRON, 0.62);
    K.set({c: IVORY, r: 0.45, m: 0.08, p: PAT.panel, q: 0}); F.box(-W / 2 + 0.1, 0.62, -D / 2 + 0.1, -W / 2 + 1.85, 3.2, 0.9, {bevel: 0.08}); K.set({c: OLIVE, r: 0.5, m: 0.25}); F.box(u0 - 0.55, 0.62, -0.7, u0 + 0.95, 1.75, 0.5, {bevel: 0.06});
    // The cage: whoever stands before it must not lose a hand.
    K.set({c: YEL, r: 0.45, m: 0.25}); for (let i = 0; i <= 14; i++) { const u = -0.7 + i * (W / 2 + 0.6) / 14; K.cyl(F.at(u, 0.62, D / 2 - 0.25), F.at(u, 2.3, D / 2 - 0.25), 0.014, 0.014, 6); } for (const y of [0.75, 1.5, 2.3]) K.cyl(F.at(-0.7, y, D / 2 - 0.25), F.at(W / 2 - 0.1, y, D / 2 - 0.25), 0.022, 0.022, 8);
    // The dial over a metre wide: the verdict is read across the hall.
    const cu = -W / 2 + 0.98, a = F.at(cu, 2.32, 0.905), to = (m, x = 0, y = 0) => [a[0] + f[0] * m + F.r[0] * x, a[1] + y, a[2] + f[2] * m + F.r[2] * x];
    K.set({c: IRON, r: 0.4, m: 0.5}).cyl(a, to(0.05), 0.62, 0.62, 48); K.set({c: 0xf2efe4, r: 0.6, g: 0.35}).cyl(to(0.051), to(0.055), 0.56, 0.56, 48);
    for (let i = 0; i <= 20; i++) { const q = -2.2 + i * 0.22, x = Math.sin(q), y = Math.cos(q), r0 = i % 5 ? 0.46 : 0.42, w = i % 5 ? 0.006 : 0.011; K.set({c: i > 12 ? 0xc8402f : 0x23282c, r: 0.6}).cyl(to(0.058, x * r0, y * r0), to(0.058, x * 0.52, y * 0.52), w, w, 4); }
    words(F, 'БИЕНИЕ, ММ', cu, 1.42, 0.9, 0.13);
    const yaw = along(F), needle = spin(B, 'sv_needle', (k) => { k.set({c: 0xd2301c, r: 0.4, g: 0.5}).cyl([0, -0.12, 0], [0, 0.46, 0], 0.016, 0.006, 6); k.set({c: IRON, r: 0.4}).cyl([0, 0, -0.012], [0, 0, 0.012], 0.05, 0.05, 16); }, 0.6); hold(needle, to(0.075), yaw);
    const lamps = [['sv_good', 0x58e888], ['sv_bad', 0xff4a34]].map(([n, c]) => { const m = spin(B, n, (k) => k.set({c, g: 3.2}).cyl([0, 0, 0], [0, 0.22, 0], 0.11, 0.09, 18), 1); m.position.set(...F.at(cu, 3.22, 0)); return m; });
    const own = spin(B, 'sv_spun', (k) => hub(k, 'done')); hold(own, F.at(u0 - 0.85, 1.35, 0.05), yaw - PI / 2); K.set({c: STEEL, r: 0.3, m: 0.85}).cyl(F.at(u0 - 0.55, 1.35, 0.05), F.at(u0 - 0.8, 1.35, 0.05), 0.045, 0.045, 14);
    let at0 = -2.2, clock = 0;
    B.K.moving.push((dt) => {
      if (B.near > 90) return;
      clock += dt;
      const V = LINK.R?.sever?.spun() ?? {off: 1, age: 5}, bad = V.off > 6, run = Math.min(1, V.age / 2.2) * Math.min(1, Math.max(0, (9.4 - V.age) / 1.2)), t = clock, said = V.age > 3;
      own.rotation.z += dt * 22 * run; own.position.set(bad ? Math.sin(t * 41) * 0.006 * run : 0, bad ? Math.cos(t * 37) * 0.006 * run : 0, 0);
      const want = -2.2 + (V.off / 6 * 1.5 + (bad ? 0.9 + Math.sin(t * 23) * 0.5 + Math.sin(t * 57) * 0.25 : Math.sin(t * 9) * 0.02)) * run; at0 += (want - at0) * Math.min(1, dt * 9); needle.rotation.z = -at0;
      lamps[0].visible = said && !bad; lamps[1].visible = said && bad;
    });
    shade(B, s, 0.5, 0.5);
  },
  sv_shelf(B, s, K) {
    const F = turned(B, s), {W, D} = F; K.set({c: ORANGE, r: 0.45, m: 0.25}); for (let i = 0; i <= 3; i++) for (const v of [-D / 2 + 0.08, D / 2 - 0.08]) F.box(-W / 2 + i * (W - 0.12) / 3, 0, v - 0.06, -W / 2 + i * (W - 0.12) / 3 + 0.12, 3, v + 0.06, {bevel: 0.01});
    for (const y of [0.45, 1.35, 2.25]) { K.set({c: IRON, r: 0.5, m: 0.4}); F.box(-W / 2, y - 0.07, -D / 2 + 0.05, W / 2, y, D / 2 - 0.05); for (let i = 0; i < 8; i++) for (const v of [-0.55, 0.2]) if ((i * 5 + y * 10 + (v > 0 ? 2 : 0)) % 7 > 1) put(K, 'done', F.at(-W / 2 + 0.45 + i * (W - 0.9) / 7, y + 0.11, v), {up: true}); }
    shade(B, s, 0.5, 0.5);
  },
  sv_master(B, s, K) {
    const F = turned(B, s), {W, D} = F, h = s.max[1]; K.set({c: OAK, r: 0.65, p: PAT.brushed}); F.box(-W / 2, 0, -D / 2, W / 2, h, D / 2, {bevel: 0.02, step: 2}); K.set({c: 0x7c5c3c, r: 0.7}); for (let i = 1; i < 12; i++) F.box(-W / 2 + i * W / 12 - 0.008, h - 0.01, -D / 2 + 0.03, -W / 2 + i * W / 12 + 0.008, h + 0.002, D / 2 - 0.03);
    // Benches to argue on, three screens over a table, green at the ends.
    for (const v of [-1.5, 1.5]) { K.set({c: OAK, r: 0.6}); F.box(-1.6, h + 0.36, v - 0.2, 1.6, h + 0.42, v + 0.2, {bevel: 0.015}); K.set({c: IRON, r: 0.5}); for (const u of [-1.4, 1.4]) F.box(u - 0.04, h, v - 0.16, u + 0.04, h + 0.36, v + 0.16); }
    K.set({c: OAK, r: 0.6}); F.box(-1.5, h + 0.72, -0.4, 1.5, h + 0.78, 0.4, {bevel: 0.015}); K.set({c: IRON, r: 0.5}); F.box(-0.9, h, -0.1, 0.9, h + 0.72, 0.1); for (const u of [-1.0, 0, 1.0]) screenAt(F, u, h + 0.84, 0.12, 0.78, 0.46);
    for (const u of [-W / 2 + 0.35, W / 2 - 0.35]) { K.set({c: IVORY, r: 0.6}); F.box(u - 0.25, h, -D / 2 + 0.2, u + 0.25, h + 0.42, D / 2 - 0.2, {bevel: 0.03}); for (let i = 0; i < 26; i++) { const v = -D / 2 + 0.35 + i * (D - 0.7) / 25, a = i * 2.4; K.set({c: i % 3 ? 0x4f8a48 : 0x6fae5c, r: 0.8}).cyl(F.at(u + Math.cos(a) * 0.05, h + 0.4, v), F.at(u + Math.cos(a) * 0.17, h + 0.72 + (i * 13 % 7) * 0.03, v + Math.sin(a) * 0.1), 0.03, 0.004, 5); } }
    shade(B, s, 0.4, 0.4);
  },
  sv_misfits(B, s, K) {
    const F = turned(B, s), {W, D} = F, h = s.max[1]; K.set({c: 0x7f868a, r: 0.8, p: PAT.panel, q: 0}); F.box(-W / 2, 0, -D / 2, W / 2, h - 0.12, D / 2, {bevel: 0.03}); K.set({c: OAK, r: 0.6}); F.box(-W / 2 - 0.05, h - 0.12, -D / 2 - 0.05, W / 2 + 0.05, h, D / 2 + 0.05, {bevel: 0.02});
    // Seven that did not pass, each with what was wrong with it in sight.
    ['black', 'black', 'turned', 'drilled', 'tinted', 'copper', 'done'].forEach((q, i) => put(K, q, F.at(-W / 2 + 0.55 + i * (W - 1.1) / 6, h + 0.33, 0), {bad: i > 1, yaw: (F.f[2] > 0 ? 0 : PI) + 0.25}));
    words(F, 'ПЛИТА БРАКА', 0, 0.42, D / 2, 0.2); lampBar(F, -W / 2 + 0.3, W / 2 - 0.3, 2.3, 0); K.set({c: IRON, r: 0.5}); for (const u of [-W / 2 + 0.2, W / 2 - 0.2]) F.box(u - 0.03, h, -0.03, u + 0.03, 2.36, 0.03); shade(B, s, 0.4, 0.4);
  },
  sv_dies(B, s, K) {
    const F = turned(B, s), {W, D} = F; K.set({c: ORANGE, r: 0.45, m: 0.25}); for (const u of [-W / 2 + 0.08, 0, W / 2 - 0.08]) for (const v of [-D / 2 + 0.08, D / 2 - 0.08]) F.box(u - 0.07, 0, v - 0.07, u + 0.07, 2.2, v + 0.07, {bevel: 0.01});
    for (const y of [0.35, 1.3]) { K.set({c: IRON, r: 0.5, m: 0.4}); F.box(-W / 2, y - 0.1, -D / 2 + 0.05, W / 2, y, D / 2 - 0.05); for (let i = 0; i < 4; i++) { const u = -W / 2 + 0.68 + i * (W - 1.36) / 3; K.set({c: 0x4c5358, r: 0.4, m: 0.6}); F.box(u - 0.46, y, -0.6, u + 0.46, y + 0.42, 0.6, {bevel: 0.03}); const q = F.at(u, y + 0.42, 0); K.set({c: STEEL, r: 0.25, m: 0.9}).cyl(q, [q[0], q[1] + 0.03 + i * 0.03, q[2]], 0.3 - i * 0.02, 0.28 - i * 0.02, 28); } }
    shade(B, s, 0.5, 0.5);
  },
  sv_tools(B, s, K) {
    const F = turned(B, s), {W, D} = F; K.set({c: OAK, r: 0.62}); F.box(-W / 2, 0.86, -D / 2, W / 2, 0.92, D / 2, {bevel: 0.012}); K.set({c: IRON, r: 0.5, m: 0.3, p: PAT.panel, q: 1}); F.box(-W / 2 + 0.05, 0, -D / 2 + 0.1, W / 2 - 0.05, 0.86, D / 2 - 0.1); K.set({c: 0x2f3539, r: 0.7, p: PAT.mesh}); F.box(-W / 2, 0.92, -0.04, W / 2, 2.4, 0.04);
    for (const v of [-0.06, 0.06]) for (let i = 0; i < 16; i++) { const u = -W / 2 + 0.25 + i * (W - 0.5) / 15, l = 0.22 + (i * 29 % 11) * 0.03, y = 1.95; K.set({c: i % 4 === 1 ? ORANGE : i % 4 === 3 ? 0x3f6f84 : STEEL, r: 0.35, m: i % 2 ? 0.2 : 0.85}).cyl(F.at(u, y, v), F.at(u, y - l, v), 0.018 + (i % 3) * 0.006, 0.014, 8); K.set({c: STEEL, r: 0.25, m: 0.9}).cyl(F.at(u, y - l, v), F.at(u, y - l - 0.07, v), 0.032, 0.032, 8); }
    shade(B, s, 0.4, 0.4);
  },
};

// ---------- the chain ----------
const SUM = [0]; for (let i = 0; i < RAIL.length; i++) SUM.push(SUM[i] + Math.hypot(...RAIL[(i + 1) % RAIL.length].map((v, q) => v - RAIL[i][q])));
const LEN = SUM[RAIL.length];
/** The point of the rail after so many metres and the way it goes there. */
const railAt = (s) => {
  s = ((s % LEN) + LEN) % LEN;
  let i = 0, j = RAIL.length; while (j - i > 1) { const m = (i + j) >> 1; if (SUM[m] <= s) i = m; else j = m; }
  const a = RAIL[i], b = RAIL[(i + 1) % RAIL.length], k = (s - SUM[i]) / (SUM[i + 1] - SUM[i]);
  return {p: a.map((v, q) => v + (b[q] - v) * k), yaw: Math.atan2(-(b[2] - a[2]), b[0] - a[0])};
};

/** A sheet of paint on the floor. */
const sheet = (K, x0, z0, x1, z1, y) => K.grid('y', 1, y, [x0, (x0 + x1) / 2, x1], [z0, (z0 + z1) / 2, z1]);
function floor(B) {
  const K = B.K;
  for (const s of B.P.solids ?? []) {
    if (GROUP[s.group] === undefined) continue;
    const f = {0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0]}[s.back ? 0 : s.yaw ?? 180], a = [s.min[0] - 0.35, s.min[2] - 0.35], b = [s.max[0] + 0.35, s.max[2] + 0.35];
    if (f[0] > 0) b[0] += 1.5; if (f[0] < 0) a[0] -= 1.5; if (f[1] > 0) b[1] += 1.5; if (f[1] < 0) a[1] -= 1.5;
    K.set({c: new THREE.Color(GROUP[s.group]).lerp(new THREE.Color(0x565d63), 0.42).getHex(), r: 0.62}); sheet(K, a[0], a[1], b[0], b[1], 0.006);
    K.set({c: GROUP[s.group], r: 0.6}); sheet(K, a[0], a[1], b[0], a[1] + 0.08, 0.009); sheet(K, a[0], b[1] - 0.08, b[0], b[1], 0.009); sheet(K, a[0], a[1], a[0] + 0.08, b[1], 0.009); sheet(K, b[0] - 0.08, a[1], b[0], b[1], 0.009);
  }
}
function chain(B) {
  const K = B.K, room = B.roomAt?.([4, 3, -34]); if (room) K.in(room.light, 'in');
  floor(B);
  K.set({c: YEL, r: 0.42, m: 0.35}).tube([...RAIL, RAIL[0]], 0.055, 8);
  K.set({c: IRON, r: 0.5, m: 0.5}); for (let i = 0; i < RAIL.length; i++) { const a = RAIL[i], b = RAIL[(i + 1) % RAIL.length]; K.cyl([a[0], a[1] - 0.075, a[2]], [b[0], b[1] - 0.075, b[2]], 0.016, 0.016, 5, {caps: ''}); }
  // Posts from the floor beside it, an arm to the rail.
  for (let s = 2.5; s < LEN; s += 6.4) {
    const q = railAt(s); if (q.p[1] > 3.2) continue;
    const n = [Math.sin(q.yaw), Math.cos(q.yaw)], x = q.p[0] + n[0] * 0.75, z = q.p[2] + n[1] * 0.75, y = q.p[1] + 0.42;
    K.set({c: 0x474d52, r: 0.5, m: 0.4}).cyl([x, 0, z], [x, y, z], 0.06, 0.06, 12); K.cyl([x, 0, z], [x, 0.03, z], 0.17, 0.17, 14); K.tube([[x, y - 0.03, z], [(x + q.p[0]) / 2, y - 0.02, (z + q.p[2]) / 2], [q.p[0], q.p[1] + 0.05, q.p[2]]], 0.034, 8); K.set({c: YEL, r: 0.5}).cyl([x, 0.9, z], [x, 1.1, z], 0.063, 0.063, 12, {caps: ''});
  }
  // Where it climbs over a way there is a crossing under it.
  for (let s = 0, up = false; s < LEN; s += 0.5) {
    const high = railAt(s).p[1] > 3.95;
    if (high && !up) { const m = railAt(s + 0.8), n = [Math.sin(m.yaw), Math.cos(m.yaw)], w = Math.abs(n[0]) > 0.5; for (let i = -3; i <= 3; i++) { const c = [m.p[0] + n[0] * i * 0.62, m.p[2] + n[1] * i * 0.62], a = w ? [0.17, 1.1] : [1.1, 0.17]; K.set({c: 0xe8e8e2, r: 0.7}); sheet(K, c[0] - a[0], c[1] - a[1], c[0] + a[0], c[1] + a[1], 0.01); } }
    up = high;
  }

  const o = {lit: 0.42, inside: true}, sets = {};
  for (const v of VIEWS) sets[v] = many(B, `sv_${v}`, HOOKS, (k) => hub(k, v), o);
  for (const v of ['turned', 'drilled', 'tinted']) sets[`${v}!`] = many(B, `sv_${v}_x`, HOOKS, (k) => hub(k, v, true), o);
  const hooks = many(B, 'sv_hook', HOOKS, (k) => {
    k.set({c: IRON, r: 0.45, m: 0.5}).box([-0.07, -0.16, -0.045], [0.07, -0.05, 0.045], {bevel: 0.012, faces: 'NSEWTB'}); k.set({c: STEEL, r: 0.35, m: 0.8}); for (const x of [-0.045, 0.045]) k.cyl([x, -0.06, -0.05], [x, -0.06, 0.05], 0.03, 0.03, 10);
    k.cyl([0, -0.16, 0], [0, -HANG + 0.34, 0], 0.009, 0.009, 6); k.tube([[0, -HANG + 0.34, 0], [0.03, -HANG + 0.27, 0], [0, -HANG + 0.215, 0], [-0.03, -HANG + 0.235, 0]], 0.011, 6);
  }, o);
  const tag = (n, c) => many(B, n, 24, (k) => { k.set({c, r: 0.5, g: 0.5}).box([-0.07, -0.05, -0.006], [0.07, 0.07, 0.006], {bevel: 0.003, faces: 'NSEWTB'}); k.set({c: 0x1f2327, r: 0.6}); for (const y of [0.0, 0.03]) k.box([-0.045, y - 0.006, -0.0075], [0.045, y + 0.006, 0.0075], {faces: 'NS'}); }, {lit: 0.7, inside: true});
  const mine = tag('sv_mine', 0xf2c230), spoilt = tag('sv_spoilt', 0xd8341f), all = [...Object.values(sets), hooks, mine, spoilt];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), One = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), n = new Map();
  const place = (m, x, y, z, yaw) => { const i = n.get(m) ?? 0; if (i >= m.instanceMatrix.count) return; m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, yaw), One)); n.set(m, i + 1); };
  function draw() {
    const R = LINK.R, S = R?.st?.sever, t = (R?.g?.t ?? 0) / (S?.every_s ?? 10), off = new Map(S?.off ?? []), own = new Set((S?.mine ?? []).map((q) => q.n)); n.clear();
    for (let i = Math.floor(t), k = 0; k < HOOKS; i--, k++) {
      const s = (t - i) * STEP; if (s >= LEN) break;
      const q = railAt(s), [x, y, z] = q.p, bad = off.has(i), v = viewAt(s); place(hooks, x, y, z, q.yaw);
      if (v) place(sets[bad && sets[`${v}!`] ? `${v}!` : v], x, y - HANG - (v === 'bar' || v === 'billet' ? 0.0 : 0.06), z, q.yaw);
      if (own.has(i)) place(mine, x, y - 0.42, z, q.yaw); else if (bad && s > STAND && s < STAND + 14) place(spoilt, x, y - 0.42, z, q.yaw);
    }
    for (const m of all) { m.count = n.get(m) ?? 0; m.instanceMatrix.needsUpdate = true; }
  }
  B.K.moving.push(() => { const on = B.near < 75; for (const m of all) m.visible = on; if (on) draw(); });
  draw();
}

/** For the page and the bots: what the stand spins now, how far off it was laid, how long it has been on it. */
export function severOf(R) {
  return {
    at: railAt, viewAt, STEP, LEN, STAND,
    spun() { const S = R.st?.sever, E = S?.every_s ?? 10, x = (R.g.t ?? 0) / E - STAND / STEP, n = Math.floor(x), last = S?.last; return {n, off: last?.n === n ? last.off : new Map(S?.off ?? []).get(n) ?? 1.2, age: (x - n) * E}; },
  };
}

register({styles, after(B) { if (B.id === 'works') chain(B); }});
